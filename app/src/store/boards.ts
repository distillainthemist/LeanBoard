// Boards IO — list/get, creation from the wizard blob (build-kit §6b),
// manifest/layout persistence (§4), occurrence-settings updates.

import { Ben_ltkboardsService as BoardsRows } from "../generated/services/Ben_ltkboardsService";
import { allWhere, eq, firstWhere, upsertWhere, settle } from "./dv";
import { memoRead, writing } from "./changes";
import { BoardManifest, BoardSummary, boardFromRow, parseManifest, serializeManifest } from "./mappers";
import { allSiteTeams, rosterPatternLibrary } from "./config";
import { teamMembers } from "./people";
import { coveredTeams, followSitePatternInBlob, placeOnPattern, storedParticipantCrews, withMemberPlaces, withTeamMembers } from "../../../shared/schema/teamRosters";
import { PlaceRename, boardAfterRenames } from "../../../shared/schema/teams";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { placeOfOccurrence } from "../../../shared/schema/recurrence";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkboardsService = placed(BoardsRows, "boards");

/** A rostered meeting FOLLOWS its site's roster pattern (2026-12-15,
 *  cards proposal piece 1, stage 4a): its stored copy of the pattern,
 *  the places and the base date is refreshed from the site's settings
 *  HERE, as the board is read — the one read path — so the board pane,
 *  the card editor, the hub, the wizard and Settings all see the site's
 *  roster and none carries the rule. A meeting that matches none of the
 *  site's patterns keeps its own. */
async function followingRoster(b: BoardSummary): Promise<BoardSummary> {
  // nothing to do for a meeting with no roster that is no team's own
  // (a team's own board may hold no pattern yet: it takes its team's)
  if (b.occurrenceSettingsRaw === "" || !(b.occurrenceSettingsRaw.includes("rosterPattern") || b.occurrenceSettingsRaw.includes('"team"'))) return b;
  const [lib, teams] = await Promise.all([rosterPatternLibrary(), allSiteTeams()]);
  const followed = followSitePatternInBlob(b.occurrenceSettingsRaw, lib[b.site] ?? [], teams[b.site] ?? []);
  // …and each participant's place on that roster comes from their TEAM
  // (stage 4b): worked out here, so My day, the scheduler and the
  // expected attendees read membership without knowing it. A meeting on
  // a roster of its own has no pattern a team could be on: every
  // occurrence is everyone's.
  let raw = followed.raw;
  if (raw.includes('"participants"')) {
    const placeOf = followed.link.state === "follows" ? await memberPlaces(b.site, followed.link.id) : () => "";
    raw = withMemberPlaces(raw, placeOf);
  }
  // …and where the meeting says its TEAMS attend, their members are
  // attendees: the teams on its pattern, under its own organisation
  if (raw.includes('"teamsAttend"') || raw.includes('"viaTeam"')) {
    const patternId = followed.link.state === "follows" ? followed.link.id : "";
    const members = patternId === "" ? null : await teamMembers();
    const siteTeams = teams[b.site] ?? [];
    raw = withTeamMembers(raw, (org) => {
      if (members === null) return [];
      const covered = coveredTeams(siteTeams, org, patternId);
      const out: { whoId: string; who: string; place: string }[] = [];
      for (const [whoId, seat] of members) {
        if (seat.site !== b.site) continue;
        const t = covered.find((x) => x.department === seat.department && x.area === seat.area && x.team.toLowerCase() === seat.team.toLowerCase());
        if (t) out.push({ whoId, who: seat.who, place: t.place });
      }
      return out.sort((a, c) => a.who.localeCompare(c.who));
    });
  }
  return raw === b.occurrenceSettingsRaw ? b : { ...b, occurrenceSettingsRaw: raw };
}

/** The teams ON SHIFT for one occurrence of a meeting: the place the
 *  roster gives that occurrence, and the teams under the meeting's own
 *  organisation that hold it (cards proposal 2026-12-15, piece 3: a
 *  problem raised on a board several teams share carries the team on
 *  shift). Decided here, where a board's roster is decided — a screen
 *  never works it out. No roster, or a roster of the meeting's own, has
 *  no teams. */
export async function teamsOnShift(b: BoardSummary, when: string): Promise<{ place: string; teams: { department: string; area: string; team: string }[] }> {
  const none = { place: "", teams: [] };
  if (when === "" || b.occurrenceSettingsRaw === "" || !b.occurrenceSettingsRaw.includes("rosterPattern")) return none;
  const [lib, teams] = await Promise.all([rosterPatternLibrary(), allSiteTeams()]);
  const siteTeams = teams[b.site] ?? [];
  const followed = followSitePatternInBlob(b.occurrenceSettingsRaw, lib[b.site] ?? [], siteTeams);
  if (followed.link.state !== "follows") return none;
  const place = placeOfOccurrence(followed.raw, when).place;
  if (place === "") return none;
  const org = parseMeetingInfo(followed.raw)?.org;
  const covered = coveredTeams(siteTeams, { department: org?.department ?? b.department ?? "", area: org?.area ?? "", team: org?.team ?? "" }, followed.link.id);
  return { place, teams: covered.filter((t) => t.place.trim().toLowerCase() === place.trim().toLowerCase()).map((t) => ({ department: t.department, area: t.area, team: t.team })) };
}

/** A person's place on one of a site's roster patterns, from their team
 *  — "" for no team, a team with no roster, or one on another pattern. */
export async function memberPlaces(site: string, patternId: string): Promise<(whoId: string) => string> {
  if (patternId === "") return () => "";
  const [members, teams] = await Promise.all([teamMembers(), allSiteTeams()]);
  const siteTeams = teams[site] ?? [];
  return (whoId) => {
    const seat = members.get(whoId);
    return seat && seat.site === site ? placeOnPattern(seat, siteTeams, patternId) : "";
  };
}

/** The rostered meetings of a site whose participants were given a crew
 *  BY HAND, as stored (read from the rows, not through the read path
 *  above). The one list in Settings that says whom to put in a team
 *  first; a meeting leaves it when it is next saved. */
export async function handSetCrews(site: string): Promise<{ boardId: string; name: string; people: { who: string; crew: string }[] }[]> {
  const rows = await allWhere(Ben_ltkboardsService.getAll, `ben_istemplate ne true and ben_isarchived ne true and ${eq("ben_site", site)}`);
  return rows
    .map(boardFromRow)
    .map((b) => ({ boardId: b.boardId, name: b.name, people: storedParticipantCrews(b.occurrenceSettingsRaw) }))
    .filter((m) => m.people.length > 0);
}

export async function listBoards(includeArchived = false): Promise<BoardSummary[]> {
  const rows = await allWhere(
    Ben_ltkboardsService.getAll,
    includeArchived ? "ben_istemplate ne true" : "ben_istemplate ne true and ben_isarchived ne true",
    undefined,
    ["ben_name asc"]
  );
  return Promise.all(rows.map((r) => followingRoster(boardFromRow(r))));
}

/** One board's columns written, and the answer looked at: a refused
 *  update RESOLVES, and the board editor said "saved" over it until
 *  2026-12-29. Never call the service's `update` bare. */
async function patchBoard(boardGuid: string, fields: Parameters<typeof Ben_ltkboardsService.update>[1]): Promise<void> {
  settle(await Ben_ltkboardsService.update(boardGuid, fields), "update");
}

/** Archive (or restore) a ritual — archived boards leave every list. */
export async function setBoardArchived(boardGuid: string, archived: boolean): Promise<void> {
  await writing("boards", patchBoard(boardGuid, { ben_isarchived: archived }));
}

export async function getBoard(boardId: string): Promise<BoardSummary | null> {
  // cached 60s; every board write here bumps "boards"
  const row = await memoRead("boards", boardId, () => firstWhere(Ben_ltkboardsService.getAll, eq("ben_boardid", boardId)));
  return row ? followingRoster(boardFromRow(row)) : null;
}

/**
 * Confidential meetings (wizard Basics toggle) are viewable only by their
 * owner and participants. Non-confidential boards are open to everyone;
 * unparseable blobs stay open rather than locking anyone out.
 */
export function canViewBoard(occurrenceSettingsRaw: string, whoId: string): boolean {
  const t = occurrenceSettingsRaw.trim();
  if (!t.startsWith("{")) return true;
  try {
    const o = JSON.parse(t) as {
      confidential?: unknown;
      meeting?: {
        owner?: { whoId?: string };
        participants?: { whoId?: string }[];
      };
    };
    if (o.confidential !== true) return true;
    if (whoId === "") return false;
    if (o.meeting?.owner?.whoId === whoId) return true;
    return (o.meeting?.participants ?? []).some((p) => p.whoId === whoId);
  } catch {
    return true;
  }
}

/** True when the blob marks the meeting confidential. */
export function isConfidentialBoard(occurrenceSettingsRaw: string): boolean {
  const t = occurrenceSettingsRaw.trim();
  if (!t.startsWith("{")) return false;
  try {
    return (JSON.parse(t) as { confidential?: unknown }).confidential === true;
  } catch {
    return false;
  }
}

/** Create (or update) a meeting board from the wizard's outputJSON. */
export async function saveMeetingBoard(
  boardId: string,
  wizardBlobRaw: string
): Promise<void> {
  const blob = JSON.parse(wizardBlobRaw) as Record<string, unknown>;
  const meeting = (blob.meeting ?? {}) as Record<string, unknown>;
  const org = (meeting.org ?? {}) as Record<string, unknown>;
  const participants = Array.isArray(meeting.participants) ? meeting.participants : [];
  await writing("boards", upsertWhere(
    Ben_ltkboardsService,
    eq("ben_boardid", boardId),
    (row) => row.ben_ltkboardid,
    {
      ben_boardid: boardId,
      ben_name: typeof blob.title === "string" ? blob.title : boardId,
      ben_boardkind: "meeting",
      ben_category: typeof blob.meetingCategory === "string" ? blob.meetingCategory : "",
      ben_occurrencesettings: wizardBlobRaw,
      ben_peoplejson: JSON.stringify(participants),
      ben_site: typeof org.site === "string" ? org.site : "",
      ben_department: typeof org.department === "string" ? org.department : "",
      // the area, and the team whose own board it is (2026-12-15)
      ben_area: typeof org.area === "string" ? org.area : "",
      ben_team: typeof org.team === "string" && typeof org.area === "string" && org.area !== "" ? org.team : "",
      // the process the ritual governs (term-store-proposal §6), mirrored
      // from the blob so the column and the Cadence feed agree
      ben_processnodeid: typeof meeting.processNodeId === "string" ? meeting.processNodeId : "",
    }
  ));
  // a fresh meeting board starts double-column with Agenda + Actions —
  // a working ritual even if the maker skips the board-design step
  const board = await getBoard(boardId);
  if (board && board.manifestRaw.trim() === "") {
    const rand = () => Math.random().toString(36).slice(2, 6);
    await writing("boards", patchBoard(board.id, {
      ben_manifestjson: JSON.stringify({
        grid: "2",
        columnTitles: [],
        slots: [
          {
            pos: 1, w: 1, h: 1, nav: 1,
            cardId: `agenda-${rand()}`,
            cardType: "AgendaCard",
            title: "Agenda",
            settingsJSON: {},
          },
          {
            pos: 2, w: 1, h: 1, nav: 2,
            cardId: `actionboard-${rand()}`,
            cardType: "ActionBoard",
            title: "Actions",
            settingsJSON: {},
          },
        ],
      }),
    }));
  }
}

export async function saveManifest(
  boardGuid: string,
  manifest: BoardManifest
): Promise<void> {
  await writing("boards", patchBoard(boardGuid, {
    ben_manifestjson: serializeManifest(manifest),
  }));
}

/** Merge `patch` into one slot's settings (a card writing its own link,
 *  e.g. a KPI card's value driver). Keys set to undefined are removed. */
export async function patchSlotSettings(boardId: string, cardId: string, patch: Record<string, unknown>): Promise<void> {
  const board = await getBoard(boardId);
  if (!board) throw new Error("Board not found");
  const manifest = parseManifest(board.manifestRaw);
  const slot = manifest.slots.find((s) => s.cardId === cardId);
  if (!slot) throw new Error("Card not found on the board");
  const next: Record<string, unknown> = { ...slot.settings };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  slot.settings = next;
  await saveManifest(board.id, manifest);
}

export async function saveOccurrenceSettings(
  boardGuid: string,
  settingsRaw: string
): Promise<void> {
  await writing("boards", patchBoard(boardGuid, { ben_occurrencesettings: settingsRaw }));
}

/** Rename a site across every board's grouping column. */
export async function renameBoardsSite(oldSite: string, newSite: string): Promise<void> {
  const rows = await allWhere(Ben_ltkboardsService.getAll, eq("ben_site", oldSite));
  for (const row of rows) {
    await writing("boards", patchBoard(row.ben_ltkboardid, { ben_site: newSite }));
  }
}

/** Rename a department across the site's boards. */
export async function renameBoardsDepartment(
  site: string,
  oldDept: string,
  newDept: string
): Promise<void> {
  const rows = await allWhere(
    Ben_ltkboardsService.getAll,
    `${eq("ben_site", site)} and ${eq("ben_department", oldDept)}`
  );
  for (const row of rows) {
    await writing("boards", patchBoard(row.ben_ltkboardid, { ben_department: newDept }));
  }
}

/** The site's meeting boards follow a run of renames made in the
 *  Organisation editor — a department, an area or a team — in the order
 *  they were made (2026-12-15). The board's organisation lives in its
 *  settings blob (`meeting.org`, and the organisations it is also shown
 *  in) as well as in its columns, and BOTH move: before this only the
 *  department column did, so a meeting's blob kept the old names and a
 *  team's own board would have lost its team at the first rename. */
export async function moveBoardsWithRenames(site: string, renames: PlaceRename[]): Promise<void> {
  if (renames.length === 0) return;
  const rows = await allWhere(Ben_ltkboardsService.getAll, eq("ben_site", site));
  // an Advanced winning conditions card names places and teams in its own
  // settings, in the board's manifest: they follow too (2026-12-21).
  // Loaded here, where a rename is saved — never on the board path.
  const { manifestAfterRenames } = await import("../conditions/renames");
  for (const row of rows) {
    const was = { raw: row.ben_occurrencesettings ?? "", department: row.ben_department ?? "", area: row.ben_area ?? "", team: row.ben_team ?? "" };
    const now = boardAfterRenames(site, was.raw, was, renames);
    const patch: Record<string, string> = {};
    const manifestWas = row.ben_manifestjson ?? "";
    const manifestNow = manifestAfterRenames(manifestWas, site, renames);
    if (manifestNow !== manifestWas) patch.ben_manifestjson = manifestNow;
    if (now.raw !== was.raw) patch.ben_occurrencesettings = now.raw;
    if (now.department !== was.department) patch.ben_department = now.department;
    if (now.area !== was.area) patch.ben_area = now.area;
    if (now.team !== was.team) patch.ben_team = now.team;
    if (Object.keys(patch).length > 0) await writing("boards", patchBoard(row.ben_ltkboardid, patch));
  }
}

/** Copy a board's design (settings + manifest) under a new board id. */
export async function replicateBoard(
  srcBoardId: string,
  newTitle: string
): Promise<string> {
  const src = await getBoard(srcBoardId);
  if (!src) throw new Error(`unknown board ${srcBoardId}`);
  const slug = newTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const newBoardId = `board-${slug || "meeting"}-${Math.random().toString(36).slice(2, 6)}`;
  let blobRaw = src.occurrenceSettingsRaw;
  try {
    const blob = JSON.parse(blobRaw) as Record<string, unknown>;
    blob.title = newTitle;
    blobRaw = JSON.stringify(blob);
  } catch { /* keep raw */ }
  await saveMeetingBoard(newBoardId, blobRaw);
  const created = await getBoard(newBoardId);
  if (created && src.manifestRaw.trim() !== "") {
    await writing("boards", patchBoard(created.id, { ben_manifestjson: src.manifestRaw }));
  }
  return newBoardId;
}

/** The process migration (features-plan-2026-10-29 §1): a ritual's
 *  process reference moves to the site's clone — the column and the
 *  blob's meeting.processNodeId together, so the Cadence feed and the
 *  wizard agree. */
export async function repointBoardProcess(board: BoardSummary, nodeId: string): Promise<void> {
  let blobRaw = board.occurrenceSettingsRaw;
  try {
    const blob = JSON.parse(blobRaw) as Record<string, unknown>;
    const meeting = (blob.meeting ?? {}) as Record<string, unknown>;
    meeting.processNodeId = nodeId;
    blob.meeting = meeting;
    blobRaw = JSON.stringify(blob);
  } catch {
    /* an unparseable blob keeps its text; the column still moves */
  }
  await writing("boards", patchBoard(board.id, { ben_processnodeid: nodeId, ben_occurrencesettings: blobRaw }));
}
