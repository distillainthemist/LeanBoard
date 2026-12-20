// The Advanced winning conditions card and the site's rosters
// (docs/advanced-conditions-plan-2026-12-21.md, D1). What a place's rows
// CAN be, from what Organisation holds — each roster pattern its teams
// follow, and each team with no roster — and, for the card as it is set
// up, each pattern row's roster as the site holds it NOW.
//
// Pure: the app's mount and the settings builder hand in the site's
// patterns and teams (`rosterPatternLibrary`, `allSiteTeams`).

import { coveredTeams } from "../../shared/schema/teamRosters";
import { AdvConfig, AdvGroup, DEFAULT_DAY_START, Grain, grainOfPattern, RowRoster } from "./types";

/** A site roster pattern, as the library holds it. */
export interface SitePatternLike {
  id: string;
  name: string;
  pattern: string;
  baseDate: string;
  /** Its places, in rotation order. */
  crews: string[];
  dayStart: string;
}

/** A team beside the site's tree. */
export interface SiteTeamLike {
  department: string;
  area: string;
  team: string;
  pattern: string;
  place: string;
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The teams under a place: an area's own, or — for a department — those
 *  of all its areas. */
export function teamsUnder<T extends SiteTeamLike>(teams: T[], place: Pick<AdvGroup, "department" | "area">): T[] {
  return teams.filter((t) => same(t.department, place.department) && (place.area === "" || same(t.area, place.area)));
}

/** One row a place could have. */
export interface RowChoice {
  kind: "pattern" | "team";
  /** The pattern's id, or "". */
  pattern: string;
  /** The team's name, or "". */
  team: string;
  /** The pattern's name, or the team's. */
  name: string;
  /** A pattern's teams here, by place, as words: "A: Bake A crew · B: …". */
  detail: string;
  grain: Grain;
}

/** What Organisation offers as rows for a place: each roster pattern its
 *  teams follow, in the site's order, then each team with no roster, by
 *  name. A plain Monday to Friday team has no pattern, and is a row by
 *  its own name. */
export function rowChoices(place: Pick<AdvGroup, "department" | "area">, patterns: SitePatternLike[], teams: SiteTeamLike[]): RowChoice[] {
  const mine = teamsUnder(teams, place);
  const out: RowChoice[] = [];
  for (const p of patterns) {
    const on = mine.filter((t) => t.pattern === p.id);
    if (on.length === 0) continue;
    const detail = p.crews
      .map((place2) => {
        const names = on.filter((t) => same(t.place, place2)).map((t) => t.team);
        return names.length > 0 ? `${place2}: ${names.join(" & ")}` : "";
      })
      .filter((x) => x !== "")
      .join(" · ");
    out.push({ kind: "pattern", pattern: p.id, team: "", name: p.name, detail, grain: grainOfPattern(p.pattern) });
  }
  const ids = new Set(patterns.map((p) => p.id));
  const loose = mine.filter((t) => t.pattern === "" || !ids.has(t.pattern)).sort((a, b) => a.team.localeCompare(b.team));
  for (const t of loose) out.push({ kind: "team", pattern: "", team: t.team, name: t.team, detail: place.area === "" ? t.area : "", grain: "day" });
  return out;
}

/** Each pattern row's roster as the site holds it now, by row id. A row
 *  whose pattern the site no longer has gets none: it shows no crew. */
export function rowRosters(cfg: AdvConfig, patterns: SitePatternLike[], teams: SiteTeamLike[]): Record<string, RowRoster> {
  const out: Record<string, RowRoster> = {};
  for (const g of cfg.groups) {
    for (const row of g.rows) {
      if (row.kind !== "pattern") continue;
      const p = patterns.find((x) => x.id === row.pattern);
      if (!p) continue;
      const byPlace: Record<string, string[]> = {};
      for (const t of coveredTeams(teamsUnder(teams, g), { department: g.department, area: g.area }, p.id)) {
        const k = t.place.trim().toLowerCase();
        if (k === "") continue;
        (byPlace[k] ??= []).push(t.team);
      }
      out[row.id] = { name: p.name, pattern: p.pattern, baseDate: p.baseDate, places: p.crews.slice(), dayStart: p.dayStart, teams: byPlace };
    }
  }
  return out;
}

/** The settings with each pattern row's grain put right from its pattern
 *  as it is now. The SAME object when nothing differs. */
export function withLiveGrains(cfg: AdvConfig, rosters: Record<string, RowRoster>): AdvConfig {
  let changed = false;
  const groups = cfg.groups.map((g) => {
    let rowsChanged = false;
    const rows = g.rows.map((r) => {
      const roster = r.kind === "pattern" ? rosters[r.id] : undefined;
      if (!roster) return r;
      const grain = grainOfPattern(roster.pattern);
      if (grain === r.grain) return r;
      rowsChanged = true;
      return { ...r, grain };
    });
    if (!rowsChanged) return g;
    changed = true;
    return { ...g, rows };
  });
  return changed ? { ...cfg, groups } : cfg;
}

/** The day start the card opens by: the first day-and-night row's own
 *  roster's; six o'clock where none says. */
export function cardDayStart(cfg: AdvConfig, rosters: Record<string, RowRoster>): string {
  for (const g of cfg.groups) {
    for (const r of g.rows) {
      if (r.grain !== "shift") continue;
      const start = rosters[r.id]?.dayStart ?? "";
      if (/^\d{1,2}:\d{2}/.test(start.trim())) return start.trim();
    }
  }
  return DEFAULT_DAY_START;
}

/** Does any field in use carry its value until changed? Then the look
 *  back before the window is read. */
export function hasCarried(cfg: AdvConfig): boolean {
  if (cfg.fieldMode === "standard") return cfg.fields.some((f) => f.carry);
  return cfg.groups.some((g) => g.rows.some((r) => r.fields.some((f) => f.carry)));
}
