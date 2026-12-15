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

import { TeamDef } from "./teams";

export interface SitePattern {
  /** Its identity; "" only for a pattern stored before 2026-12-15 that
   *  no build has saved since. */
  id: string;
  name: string;
  pattern: string;
  baseDate: string;
  /** The rotation's places, in order (stored as `crews`). */
  places: string[];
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
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    out.push({
      id: str(o.id),
      name: str(o.name),
      pattern: str(o.pattern),
      baseDate: str(o.baseDate),
      places: Array.isArray(o.crews) ? placesOf(o.crews.map(String).join(",")) : [],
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
      .map((p) => ({ id: p.id, name: p.name.trim(), pattern: p.pattern.trim(), baseDate: p.baseDate, crews: p.places, dayStart: p.dayStart }))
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
export function setRoster(teams: TeamDef[], department: string, area: string, team: string, patternId: string, place: string): TeamDef[] {
  return teams.map((t) => (sameTeam(t, department, area, team) ? { ...t, pattern: patternId, place: patternId === "" ? "" : place } : t));
}

/** Take a team off its roster. */
export function clearRoster(teams: TeamDef[], department: string, area: string, team: string): TeamDef[] {
  return setRoster(teams, department, area, team, "", "");
}

/** A pattern removed: its teams have no roster. */
export function teamsAfterPatternRemoved(teams: TeamDef[], patternId: string): TeamDef[] {
  return teams.map((t) => (onPattern(t, patternId) ? { ...t, pattern: "", place: "" } : t));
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
