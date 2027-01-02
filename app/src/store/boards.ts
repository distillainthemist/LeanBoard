// Boards IO — list/get, creation from the wizard blob (build-kit §6b),
// manifest/layout persistence (§4), occurrence-settings updates.

import { Ben_ltkboardsService as BoardsRows } from "../generated/services/Ben_ltkboardsService";
import { allWhere, eq, firstWhere, upsertWhere, settle } from "./dv";
import { memoRead, writing } from "./changes";
import { BoardHead, BoardManifest, BoardSummary, boardFromRow, parseManifest, serializeManifest } from "./mappers";
import { allSiteTeams, rosterPatternLibrary, siteZones } from "./config";
import { teamMembers } from "./people";
import { coveredTeams, followSitePatternInBlob, placeOnPattern, storedParticipantCrews, withMemberPlaces, withTeamMembers } from "../../../shared/schema/teamRosters";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { placeOfOccurrence } from "../../../shared/schema/recurrence";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkboardsService = placed(BoardsRows, "boards");

/** A board as every screen gets it: its roster and its site's clock are
 *  put on here, as it is read. */
async function asRead(b: BoardSummary): Promise<BoardSummary> {
  // settings that cannot be read leave it on the person's own clock
  const [read, zones] = await Promise.all([followingRoster(b), siteZones().catch(() => ({}) as Record<string, string>)]);
  return { ...read, zone: zones[b.site] ?? "" };
}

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
  const rows = await allWhere(Ben_ltkboardsService.getAll, `${LIVING} and ${eq("ben_site", site)}`, HEAD);
  return rows
    .map(boardFromRow)
    .map((b) => ({ boardId: b.boardId, name: b.name, people: storedParticipantCrews(b.occurrenceSettingsRaw) }))
    .filter((m) => m.people.length > 0);
}

/** What a list of boards reads: all but the layout and the old people
 *  list (2027-01-02). Every opening of Home brought every layout. */
const HEAD = [
  "ben_ltkboardid",
  "ben_boardid",
  "ben_name",
  "ben_boardkind",
  "ben_category",
  "ben_site",
  "ben_department",
  "ben_area",
  "ben_team",
  "ben_placeid",
  "ben_istemplate",
  "ben_isarchived",
  "ben_processnodeid",
  "ben_occurrencesettings",
];
const LIVING = "ben_istemplate ne true and ben_isarchived ne true";

export async function listBoards(includeArchived = false): Promise<BoardHead[]> {
  const rows = await allWhere(Ben_ltkboardsService.getAll, includeArchived ? "ben_istemplate ne true" : LIVING, HEAD, ["ben_name asc"]);
  return Promise.all(
    rows.map(async (r) => {
      const { manifestRaw: _layout, peopleRaw: _people, ...head } = await asRead(boardFromRow(r));
      return head;
    })
  );
}

/** One board's layout: what its cards are and how they are set. */
export type BoardLayout = Pick<BoardSummary, "boardId" | "name" | "manifestRaw">;

/** How many boards one request names. */
const LAYOUTS_A_REQUEST = 25;

/** The layouts of the boards named, of the initiatives' boards, or of all
 *  (what is counted across every board, or picked from any of them). Ask
 *  for the fewest that will do. Archived boards and templates are not
 *  among them, as in `listBoards`. */
export async function boardLayouts(which: string[] | "initiatives" | "all"): Promise<BoardLayout[]> {
  const ids = Array.isArray(which) ? [...new Set(which)] : [];
  const asked =
    which === "all"
      ? [LIVING]
      : which === "initiatives"
        ? [`${LIVING} and (ben_boardkind eq 'project' or startswith(ben_boardid,'init-'))`]
        : Array.from({ length: Math.ceil(ids.length / LAYOUTS_A_REQUEST) }, (_, i) => `${LIVING} and (${ids.slice(i * LAYOUTS_A_REQUEST, (i + 1) * LAYOUTS_A_REQUEST).map((id) => eq("ben_boardid", id)).join(" or ")})`);
  const rows = await Promise.all(asked.map((f) => allWhere(Ben_ltkboardsService.getAll, f, ["ben_boardid", "ben_name", "ben_manifestjson"], ["ben_name asc"])));
  return rows.flat().map((r) => ({ boardId: r.ben_boardid, name: r.ben_name ?? r.ben_boardid, manifestRaw: r.ben_manifestjson ?? "" }));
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
  return row ? asRead(boardFromRow(row)) : null;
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
  const before = await getBoard(boardId).catch(() => null);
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
  // it moved: the hub finds what was raised in it by where it was raised
  if (before && board && (before.site !== board.site || before.department !== board.department))
    void import("./actionOrgs").then((m) => m.queueRestamp("board", boardId)).catch((err) => console.warn("action org stamps: restamp failed", err));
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

/** `patch` merged into one card's settings in a layout. Keys set to
 *  undefined are removed. (store/slotSettings.ts saves it.) */
export function patchedSlot(manifest: BoardManifest, cardId: string, patch: Record<string, unknown>): BoardManifest {
  const slot = manifest.slots.find((s) => s.cardId === cardId);
  if (!slot) throw new Error("The card is no longer in this layout");
  const next: Record<string, unknown> = { ...slot.settings };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  slot.settings = next;
  return manifest;
}

export async function saveOccurrenceSettings(
  boardGuid: string,
  settingsRaw: string
): Promise<void> {
  await writing("boards", patchBoard(boardGuid, { ben_occurrencesettings: settingsRaw }));
}

/** The id a copy will have: made once, so that a copy that stopped half
 *  way is finished by the next try and not made twice. */
export function replicaId(newTitle: string): string {
  const slug = newTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `board-${slug || "meeting"}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Copy a board's design (settings + manifest) under a new board id. */
export async function replicateBoard(
  srcBoardId: string,
  newTitle: string,
  newBoardId = replicaId(newTitle)
): Promise<string> {
  const src = await getBoard(srcBoardId);
  if (!src) throw new Error(`unknown board ${srcBoardId}`);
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
export async function repointBoardProcess(board: BoardHead, nodeId: string): Promise<void> {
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
