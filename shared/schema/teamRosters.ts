// A team's ROSTER (2026-12-15, docs/cards-proposal-2026-12-15.md, piece
// 1, stage 2). The site's roster patterns already exist (Settings →
// Site cadence; the engine is shared/schema/recurrence.ts). What this
// adds:
//
//  - a pattern has an IDENTITY (`id`), so renaming it breaks nothing
//    that points at it;
//  - the names a pattern lists in rotation order are its PLACES ("A, B,
//    C, D"). They were labelled "Crews"; they are stored under the same
//    key (`crews`), so every build reads them;
//  - a TEAM takes one pattern and one place in it — or none. A plain
//    Monday to Friday team has no roster, and that is normal;
//  - each pattern is shown as a GRID, areas down and places across. An
//    area is a row only once it has a team on the pattern (an area may
//    have a second set of teams on another pattern, and is then a row
//    in that grid too). A gap is a place, of a pattern the area USES,
//    with no team on it. Two teams may share a place.
//
// Pure: no DOM, no store.

import { findNamed, firstId, identityOf, idsOf, NamedThing, retyped } from "./namedIds";
import { TeamDef } from "./teams";

/** A pattern's identity: the one stored with it, or — for a pattern
 *  stored before 2026-12-15 that no build has saved since — one made
 *  from its position in the site's list. EVERY reader makes the same
 *  one (the Site cadence editor, the library, this parser), so a team
 *  or a meeting can follow such a pattern before the site's cadence is
 *  next saved; the save then stores it for good. */
export function patternIdAt(stored: unknown, index: number): string {
  return typeof stored === "string" && stored.trim() !== "" ? stored.trim() : `rp-first-${index}`;
}

export interface SitePattern {
  /** Its identity (`patternIdAt`). */
  id: string;
  name: string;
  pattern: string;
  baseDate: string;
  /** The rotation's places, in order (stored as `crews`). */
  places: string[];
  /** The same places, each with its identity (stored beside `crews` as
   *  `places`, 2026-12-29): a team stays on its place when it is
   *  renamed. */
  named: NamedThing[];
  dayStart: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const key = (s: string): string => s.trim().toLowerCase();

/** A typed list of places ("A, B, C, D") as the places themselves:
 *  trimmed, blanks dropped, a second of the same name dropped. */
export function placesOf(csv: string): string[] {
  const out: string[] = [];
  for (const part of csv.split(",")) {
    const p = part.trim();
    if (p !== "" && !out.some((x) => key(x) === key(p))) out.push(p);
  }
  return out;
}

export const PLACE_PREFIX = "p";

/** A pattern's places with their identities. `crews` are the names, and
 *  they decide: a build from before 2026-12-29 saves those alone, and
 *  drops the identities or leaves them behind the names. */
export function placesWithIds(crews: readonly string[], stored: unknown): NamedThing[] {
  const kept: NamedThing[] = (Array.isArray(stored) ? stored : []).flatMap((x) => {
    const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
    return str(o.name) === "" ? [] : [{ ...identityOf(o), name: str(o.name) }];
  });
  if (kept.length === crews.length && kept.every((k, i) => k.name === crews[i])) return kept;
  // laid over nothing, a name has no id of its own yet: `placeIds` makes it
  return kept.length === 0 ? crews.map((name) => ({ name })) : retyped(PLACE_PREFIX, kept, crews, (name) => firstId(PLACE_PREFIX, name));
}

/** Each place's id, stored or made from its name. */
export const placeIds = (places: readonly NamedThing[]): string[] => idsOf(PLACE_PREFIX, places);

/** A site's teams, each on its place under the name the place has TODAY.
 *  Applied where the teams are read (store/config.ts `allSiteTeams`), so
 *  every reader after it compares names, as it always did. A team whose
 *  place its pattern does not have keeps the name it had: a stray. */
export function teamsOnPlaces(teams: TeamDef[], patterns: readonly { id: string; named: NamedThing[] }[]): TeamDef[] {
  return teams.map((t) => {
    if (t.pattern === "") return t;
    const p = patterns.find((x) => x.id === t.pattern);
    if (!p) return t;
    const at = findNamed(PLACE_PREFIX, p.named, { id: t.placeId, name: t.place });
    return at < 0 ? t : { ...t, place: p.named[at].name, placeId: placeIds(p.named)[at] };
  });
}

/** A site's patterns from their stored JSON; never throws. */
export function parseSitePatterns(raw: string | null | undefined): SitePattern[] {
  let arr: unknown;
  try {
    arr = JSON.parse((raw ?? "").trim() || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  const out: SitePattern[] = [];
  for (const [index, item] of arr.entries()) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const places = Array.isArray(o.crews) ? placesOf(o.crews.map(String).join(",")) : [];
    out.push({
      id: patternIdAt(o.id, index),
      name: str(o.name),
      pattern: str(o.pattern),
      baseDate: str(o.baseDate),
      places,
      named: placesWithIds(places, o.places),
      dayStart: str(o.dayStart) || (Array.isArray(o.handovers) ? str(o.handovers[0]) : ""),
    });
  }
  return out;
}

/** The same patterns as stored. A row with neither a name nor a pattern
 *  is a blank card and is not kept. */
export function serializeSitePatterns(list: SitePattern[]): string {
  return JSON.stringify(
    list
      .filter((p) => p.name.trim() !== "" || p.pattern.trim() !== "")
      .map((p) => ({ id: p.id, name: p.name.trim(), pattern: p.pattern.trim(), baseDate: p.baseDate, crews: p.places, places: p.named, dayStart: p.dayStart }))
  );
}

/** Whether a team is on this pattern. */
const onPattern = (t: TeamDef, patternId: string): boolean => patternId !== "" && t.pattern === patternId;
const sameTeam = (t: TeamDef, department: string, area: string, team: string): boolean =>
  t.department === department && t.area === area && key(t.team) === key(team);

/** How many teams follow a pattern. */
export function followersOf(teams: TeamDef[], patternId: string): number {
  return teams.filter((t) => onPattern(t, patternId)).length;
}

/** The teams with no roster: none chosen, or a pattern that is no
 *  longer one of the site's. */
export function unrostered(teams: TeamDef[], patternIds: string[]): TeamDef[] {
  return teams.filter((t) => t.pattern === "" || !patternIds.includes(t.pattern));
}

/** Put a team on a pattern's place (or move it there). */
export function setRoster(teams: TeamDef[], department: string, area: string, team: string, patternId: string, place: string, placeId = ""): TeamDef[] {
  return teams.map((t) => (sameTeam(t, department, area, team) ? onPlace(t, patternId, place, placeId) : t));
}

const onPlace = (t: TeamDef, pattern: string, place: string, placeId: string): TeamDef => {
  const { placeId: _was, ...rest } = t;
  void _was;
  return { ...rest, pattern, place: pattern === "" ? "" : place, ...(pattern !== "" && placeId !== "" ? { placeId } : {}) };
};

/** Take a team off its roster. */
export function clearRoster(teams: TeamDef[], department: string, area: string, team: string): TeamDef[] {
  return setRoster(teams, department, area, team, "", "");
}

/** A pattern removed: its teams have no roster. */
export function teamsAfterPatternRemoved(teams: TeamDef[], patternId: string): TeamDef[] {
  return teams.map((t) => (onPattern(t, patternId) ? onPlace(t, "", "", "") : t));
}

export interface AreaRef {
  department: string;
  area: string;
}
export const areaKey = (a: AreaRef): string => `${a.department}\u0000${a.area}`;

export interface RosterGridRow extends AreaRef {
  /** One cell a place, in the pattern's order; a cell with no team is a
   *  GAP. */
  cells: { place: string; teams: string[] }[];
  /** Teams on the pattern whose place is not one of its places (the
   *  places were edited after they were set). */
  strays: { team: string; place: string }[];
}

/** A pattern's grid: the areas with a team on it — and any the editor
 *  has just added (`shown`) — in the tree's order. */
export function rosterGrid(patternId: string, places: string[], teams: TeamDef[], areas: AreaRef[], shown: ReadonlySet<string> = new Set()): RosterGridRow[] {
  const rows: RosterGridRow[] = [];
  for (const a of areas) {
    const mine = teams.filter((t) => t.department === a.department && t.area === a.area && onPattern(t, patternId));
    if (mine.length === 0 && !shown.has(areaKey(a))) continue;
    rows.push({
      department: a.department,
      area: a.area,
      cells: places.map((place) => ({ place, teams: mine.filter((t) => key(t.place) === key(place)).map((t) => t.team) })),
      strays: mine.filter((t) => !places.some((p) => key(p) === key(t.place))).map((t) => ({ team: t.team, place: t.place })),
    });
  }
  return rows;
}

/** The gaps in a grid: places with no team, over the areas that use
 *  the pattern. */
export function gapsIn(rows: RosterGridRow[]): number {
  return rows.reduce((n, r) => n + r.cells.filter((c) => c.teams.length === 0).length, 0);
}

/** The teams of an area that could be put on a roster: those with
 *  none. A team is on ONE pattern, so one already rostered is moved
 *  only by taking it off first. */
export function teamsToPlace(teams: TeamDef[], a: AreaRef, patternIds: string[]): string[] {
  return unrostered(teams, patternIds)
    .filter((t) => t.department === a.department && t.area === a.area)
    .map((t) => t.team);
}

/** The areas "Add an area" offers under a pattern: those with a team
 *  still to place, not already a row of its grid. */
export function areasToAdd(rows: RosterGridRow[], teams: TeamDef[], areas: AreaRef[], patternIds: string[]): AreaRef[] {
  return areas.filter((a) => !rows.some((r) => areaKey(r) === areaKey(a)) && teamsToPlace(teams, a, patternIds).length > 0);
}

/** A team's roster in words, for where the team is defined: "4-crew
 *  rotating · A", or "" with none. */
export function rosterWords(t: TeamDef, patterns: { id?: string; name: string }[]): string {
  if (t.pattern === "") return "";
  const p = patterns.find((x) => (x.id ?? "") === t.pattern);
  if (!p) return "";
  return t.place === "" ? p.name : `${p.name} · ${t.place}`;
}

// ---- a MEETING follows the site's pattern (stage 4a) ------------------------
//
// A rostered meeting used to COPY the pattern, the crew list and the base
// date into its own settings: a base date corrected in Settings reached
// no meeting. Now the copy is refreshed from the site's pattern every
// time the meeting is read (`followSitePattern`, applied in
// store/boards.ts — the one read path), so every reader of a meeting's
// cadence sees the site's roster and none of them had to change.

/** A site pattern as the store's library gives it. */
export interface LibraryPattern {
  id: string;
  name: string;
  pattern: string;
  baseDate: string;
  crews: string[];
}

const csvKey = (csv: string): string => placesOf(csv).map(key).join("\u0001");

/** Which of the site's patterns a meeting's roster IS, or null: the one
 *  it names (`rosterPatternId`, written when a roster is picked); else,
 *  for a meeting from before patterns had an identity, the site's ONLY
 *  pattern with the same pattern text; and where several share that
 *  text, the one whose places and base date are the meeting's own. A
 *  meeting that matches none keeps its own copy. */
export function sitePatternFor(config: Record<string, unknown>, patterns: LibraryPattern[]): LibraryPattern | null {
  const text = str(config.rosterPattern);
  const id = str(config.rosterPatternId);
  if (id !== "") {
    const named = patterns.find((p) => p.id === id);
    if (named) return named;
  }
  if (text === "") return null;
  const same = patterns.filter((p) => p.pattern.trim() === text);
  if (same.length === 1) return same[0];
  return (
    same.find((p) => csvKey(p.crews.join(",")) === csvKey(str(config.crewList)) && (p.baseDate === "" || p.baseDate === str(config.baseStartDate))) ?? null
  );
}

/** The cadences that run on a roster (the wizard's `isRostered`). */
const ROSTERED = ["daily", "shiftly"];

export type RosterLink =
  /** Not on a roster. */
  | { state: "none" }
  /** Follows one of the site's patterns. */
  | { state: "follows"; id: string; name: string }
  /** On a roster of its own: a pattern the site does not have. */
  | { state: "own"; pattern: string };

/** A meeting's roster settings as they stand TODAY: the site's pattern,
 *  places and base date where it follows one, its own otherwise. The
 *  config comes back unchanged (the same object) when nothing differs. */
export function followSitePattern(
  config: Record<string, unknown>,
  patterns: LibraryPattern[],
  rostered: boolean
): { config: Record<string, unknown>; link: RosterLink } {
  if (!rostered || (str(config.rosterPattern) === "" && str(config.rosterPatternId) === "")) return { config, link: { state: "none" } };
  const sp = sitePatternFor(config, patterns);
  if (sp === null) return { config, link: { state: "own", pattern: str(config.rosterPattern) } };
  const link: RosterLink = { state: "follows", id: sp.id, name: sp.name };
  const crewList = sp.crews.join(",");
  const baseStartDate = sp.baseDate !== "" ? sp.baseDate : str(config.baseStartDate);
  if (
    str(config.rosterPattern) === sp.pattern &&
    csvKey(str(config.crewList)) === csvKey(crewList) &&
    str(config.crewList).split(",").length === sp.crews.length &&
    str(config.baseStartDate) === baseStartDate &&
    str(config.rosterPatternId) === sp.id
  ) {
    return { config, link };
  }
  return { config: { ...config, rosterPattern: sp.pattern, crewList, baseStartDate, rosterPatternId: sp.id }, link };
}

/** A TEAM's own board (stage 4c) takes its roster from the team: the
 *  pattern the team is on, and ONLY the occurrences of the team's place
 *  (`onlyCrew`, read by the engine). Nobody picks a roster for such a
 *  board, and a team moved to another place takes its board with it. A
 *  board that is not a team's — or whose team has no roster — plans
 *  every place, as a board shared by several teams does. Returns the
 *  same object when nothing differs. */
export function withTeamsOwnRoster(config: Record<string, unknown>, team: TeamDef | undefined, rostered: boolean): Record<string, unknown> {
  const own = rostered && team !== undefined && team.pattern !== "";
  const wantId = own ? team.pattern : str(config.rosterPatternId);
  const wantOnly = own ? team.place : "";
  if (str(config.rosterPatternId) === wantId && str(config.onlyCrew) === wantOnly) return config;
  const { onlyCrew: _was, ...rest } = config;
  void _was;
  return { ...rest, ...(wantId !== "" ? { rosterPatternId: wantId } : {}), ...(wantOnly !== "" ? { onlyCrew: wantOnly } : {}) };
}

/** The team a meeting's blob names as its own, among the site's. */
export function teamOfBlob(blob: Record<string, unknown>, teams: TeamDef[]): TeamDef | undefined {
  const meeting = blob.meeting;
  if (!meeting || typeof meeting !== "object" || Array.isArray(meeting)) return undefined;
  const org = (meeting as Record<string, unknown>).org;
  if (!org || typeof org !== "object" || Array.isArray(org)) return undefined;
  const o = org as Record<string, unknown>;
  const name = str(o.team);
  return name === "" ? undefined : teams.find((t) => sameTeam(t, str(o.department), str(o.area), name));
}

/** The same, over a meeting's whole settings blob (the board row's
 *  occurrence settings): a team's own board first takes its team's
 *  roster, then the roster is the site's pattern. Returns the SAME
 *  string when nothing differs, or the blob cannot be read. */
export function followSitePatternInBlob(raw: string, patterns: LibraryPattern[], teams: TeamDef[] = []): { raw: string; link: RosterLink } {
  let blob: unknown;
  try {
    blob = JSON.parse(raw || "{}");
  } catch {
    return { raw, link: { state: "none" } };
  }
  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return { raw, link: { state: "none" } };
  const o = blob as Record<string, unknown>;
  const config = o.config && typeof o.config === "object" && !Array.isArray(o.config) ? (o.config as Record<string, unknown>) : null;
  if (config === null) return { raw, link: { state: "none" } };
  const rostered = ROSTERED.includes(str(config.category));
  const out = followSitePattern(withTeamsOwnRoster(config, teamOfBlob(o, teams), rostered), patterns, rostered);
  return out.config === config ? { raw, link: out.link } : { raw: JSON.stringify({ ...o, config: out.config }), link: out.link };
}

// ---- MEMBERSHIP decides who a rostered occurrence is for (stage 4b) ---------
//
// A participant used to carry a crew picked by hand in each meeting, so
// moving someone between crews meant editing every meeting they attend.
// Now a person's TEAM is the fact, set once: a participant's place on a
// meeting's roster is their team's place — when their team is on the
// pattern the meeting follows — and it is worked out as the meeting is
// read (`withMemberPlaces`, applied in store/boards.ts beside
// `followSitePatternInBlob`). The readers of `participant.crew` (My day,
// the scheduler, the expected attendees) are untouched. A crew stored by
// hand is ignored from here on, never rewritten by a read.

/** Where a person sits, as the roster of people gives it. */
export interface MemberSeat {
  department: string;
  area: string;
  team: string;
}

/** A person's place on a pattern: their team's, when their team is on
 *  THAT pattern. "" otherwise — no team, a team with no roster (a plain
 *  Monday to Friday team), or a team on another pattern — and "" means
 *  every occurrence is theirs. */
export function placeOnPattern(seat: MemberSeat | undefined, teams: TeamDef[], patternId: string): string {
  if (!seat || seat.team === "" || patternId === "") return "";
  const t = teams.find((x) => sameTeam(x, seat.department, seat.area, seat.team));
  return t && t.pattern === patternId ? t.place : "";
}

const participantsOf = (blob: Record<string, unknown>): Record<string, unknown>[] | null => {
  const meeting = blob.meeting;
  if (!meeting || typeof meeting !== "object" || Array.isArray(meeting)) return null;
  const list = (meeting as Record<string, unknown>).participants;
  return Array.isArray(list) ? (list.filter((p) => p && typeof p === "object") as Record<string, unknown>[]) : null;
};

/** A meeting's settings blob with each participant's place worked out
 *  from their team: "" for one who attends every occurrence (the tick),
 *  else `placeOf(whoId)`. A crew stored by hand is replaced. Returns the
 *  SAME string when nothing differs. */
export function withMemberPlaces(raw: string, placeOf: (whoId: string) => string): string {
  let blob: unknown;
  try {
    blob = JSON.parse(raw || "{}");
  } catch {
    return raw;
  }
  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return raw;
  const o = blob as Record<string, unknown>;
  const list = participantsOf(o);
  if (list === null || list.length === 0) return raw;
  let changed = false;
  const next = list.map((p) => {
    const place = p.always === true ? "" : placeOf(str(p.whoId));
    if (str(p.crew) === place) return p;
    changed = true;
    const { crew: _was, ...rest } = p;
    void _was;
    return place === "" ? rest : { ...rest, crew: place };
  });
  if (!changed) return raw;
  return JSON.stringify({ ...o, meeting: { ...(o.meeting as Record<string, unknown>), participants: next } });
}

/** The crews a meeting's participants were given BY HAND, as stored —
 *  read from the row, before `withMemberPlaces`. For the one list in
 *  Settings that says whom to put in a team first. */
export function storedParticipantCrews(raw: string): { who: string; crew: string }[] {
  let blob: unknown;
  try {
    blob = JSON.parse(raw || "{}");
  } catch {
    return [];
  }
  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return [];
  return (participantsOf(blob as Record<string, unknown>) ?? []).flatMap((p) => (str(p.crew) !== "" && str(p.who) !== "" ? [{ who: str(p.who), crew: str(p.crew) }] : []));
}

// ---- THE TEAMS ATTEND (O-4c, Ben 2026-12-15) --------------------------------
//
// "Within an area there might be four teams on continuous, two on
// dayshift — how do I explicitly link to all crews in the continuous
// roster?" The roster pick already says WHICH roster; what was missing
// is the teams' people. One tick on a meeting (`meeting.teamsAttend`)
// makes every member of the teams the meeting COVERS an attendee: the
// teams on the meeting's pattern, under the meeting's own organisation.
// They are worked out as the meeting is read and marked `viaTeam`, so
// they are never saved as people added by hand, and a person who joins
// or leaves a team is picked up with nothing done to the meeting.

/** What a covered team needs to be: where it sits and its roster. */
export interface RosteredTeam {
  department: string;
  area: string;
  team: string;
  pattern: string;
  place: string;
}

/** The teams a meeting covers: those on its pattern, under its own
 *  organisation — the one team of a team's own board, an area's teams,
 *  a department's, or (no department) the whole site's. */
export function coveredTeams<T extends RosteredTeam>(teams: T[], org: { department: string; area: string; team?: string }, patternId: string): T[] {
  if (patternId === "") return [];
  const name = key(org.team ?? "");
  return teams.filter(
    (t) =>
      t.pattern === patternId &&
      (org.department === "" || t.department === org.department) &&
      (org.area === "" || t.area === org.area) &&
      (name === "" || key(t.team) === name)
  );
}

/** The covered teams by place, in the pattern's order — for the line
 *  that says what a meeting covers, and where a place has no team. */
export function coverByPlace<T extends RosteredTeam>(covered: T[], places: string[]): { place: string; teams: string[] }[] {
  return places.map((place) => ({ place, teams: covered.filter((t) => key(t.place) === key(place)).map((t) => t.team) }));
}

/** A meeting's settings blob with the members of its covered teams as
 *  attendees, when the meeting says its teams attend. `membersOf` is
 *  given the meeting's own organisation. A person already added by hand
 *  keeps their own row (and their tick); anything marked `viaTeam` in
 *  the stored blob is dropped first, so nothing derived is ever kept.
 *  Returns the SAME string when nothing differs. */
export function withTeamMembers(
  raw: string,
  membersOf: (org: { department: string; area: string; team?: string }) => { whoId: string; who: string; place: string }[]
): string {
  let blob: unknown;
  try {
    blob = JSON.parse(raw || "{}");
  } catch {
    return raw;
  }
  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return raw;
  const o = blob as Record<string, unknown>;
  const meeting = o.meeting && typeof o.meeting === "object" && !Array.isArray(o.meeting) ? (o.meeting as Record<string, unknown>) : null;
  if (meeting === null) return raw;
  const stored = participantsOf(o) ?? [];
  const byHand = stored.filter((p) => p.viaTeam !== true);
  let derived: Record<string, unknown>[] = [];
  if (meeting.teamsAttend === true) {
    const orgRaw = meeting.org && typeof meeting.org === "object" && !Array.isArray(meeting.org) ? (meeting.org as Record<string, unknown>) : {};
    const team = str(orgRaw.team);
    const members = membersOf({ department: str(orgRaw.department), area: str(orgRaw.area), ...(team !== "" ? { team } : {}) });
    const taken = new Set(byHand.map((p) => str(p.whoId)));
    const ownerId = meeting.owner && typeof meeting.owner === "object" ? str((meeting.owner as Record<string, unknown>).whoId) : "";
    derived = members
      .filter((m) => m.whoId !== "" && !taken.has(m.whoId) && m.whoId !== ownerId)
      .map((m) => ({ whoId: m.whoId, who: m.who, ...(m.place !== "" ? { crew: m.place } : {}), viaTeam: true }));
  }
  if (derived.length === 0 && byHand.length === stored.length) return raw;
  return JSON.stringify({ ...o, meeting: { ...meeting, participants: [...byHand, ...derived] } });
}
