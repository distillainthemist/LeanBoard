// What the Advanced winning conditions card's settings builder DOES to
// the settings (docs/advanced-conditions-plan-2026-12-21.md, D1) — the
// places chosen in the site's tree, a place's rows, a row made by hand.
// Pure; the builder (`app/src/conditions/advancedSettings.ts`) only
// draws and calls these.
//
// A row's id is its history. So nothing here mints a new id where an old
// one can be kept: a place that had one plain row and gains its first
// roster KEEPS that row, id and all.

import { AdvConfig, AdvGroup, AdvRow, Grain, MAX_GROUPS, MAX_ROWS, mintId, rowIdsOf, wholeRow } from "./types";
import { RowChoice } from "./rosters";

export interface PlaceRef {
  department: string;
  area: string;
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
export const samePlace = (a: PlaceRef, b: PlaceRef): boolean => same(a.department, b.department) && same(a.area, b.area);

/** A heading made by hand: it names no place of the site's tree. */
export const isHandGroup = (g: AdvGroup): boolean => g.department === "" && g.area === "";

/** The card's places after the tree's ticks changed: a place still
 *  ticked keeps its group — rows, names and ids; one newly ticked is
 *  added after them, in the tree's order; one unticked goes. Headings
 *  made by hand are never touched. */
export function groupsFromTicks(cfg: AdvConfig, ticked: PlaceRef[]): AdvConfig {
  const groupIds = new Set(cfg.groups.map((g) => g.id));
  const rowIds = rowIdsOf(cfg);
  const kept = cfg.groups.filter((g) => isHandGroup(g) || ticked.some((t) => samePlace(t, g)));
  const added: AdvGroup[] = [];
  for (const t of ticked) {
    if (kept.length + added.length >= MAX_GROUPS) break;
    if (cfg.groups.some((g) => !isHandGroup(g) && samePlace(t, g))) continue;
    added.push({ id: mintId(groupIds), department: t.department, area: t.area, name: "", rows: [wholeRow(rowIds)] });
  }
  return { ...cfg, groups: [...kept, ...added] };
}

/** A heading made by hand, with its one row. */
export function addHandGroup(cfg: AdvConfig, name: string): AdvConfig {
  if (cfg.groups.length >= MAX_GROUPS) return cfg;
  const groupIds = new Set(cfg.groups.map((g) => g.id));
  return { ...cfg, groups: [...cfg.groups, { id: mintId(groupIds), department: "", area: "", name, rows: [wholeRow(rowIdsOf(cfg))] }] };
}

export function removeGroup(cfg: AdvConfig, groupId: string): AdvConfig {
  return { ...cfg, groups: cfg.groups.filter((g) => g.id !== groupId) };
}

const inGroup = (cfg: AdvConfig, groupId: string, change: (g: AdvGroup) => AdvGroup): AdvConfig => ({ ...cfg, groups: cfg.groups.map((g) => (g.id === groupId ? change(g) : g)) });

/** Does a place have the row a choice stands for? */
export function hasChoice(g: AdvGroup, c: RowChoice): boolean {
  return g.rows.some((r) => (c.kind === "pattern" ? r.kind === "pattern" && r.pattern === c.pattern : r.kind === "team" && same(r.team, c.team)));
}

/** Tick or untick one of the rows Organisation offers for a place. The
 *  first row ticked TAKES OVER the place's plain row, keeping its id and
 *  so its history; unticking the last leaves the plain row again, with
 *  that same id. */
export function setChoice(cfg: AdvConfig, groupId: string, c: RowChoice, on: boolean): AdvConfig {
  return inGroup(cfg, groupId, (g) => {
    if (on === hasChoice(g, c)) return g;
    if (on) {
      const made = (base: AdvRow): AdvRow => ({ ...base, kind: c.kind, pattern: c.kind === "pattern" ? c.pattern : "", team: c.kind === "team" ? c.team : "", grain: c.grain });
      const whole = g.rows.find((r) => r.kind === "whole");
      if (whole) return { ...g, rows: g.rows.map((r) => (r === whole ? made(whole) : r)) };
      if (g.rows.length >= MAX_ROWS) return g;
      return { ...g, rows: [...g.rows, made(wholeRow(rowIdsOf(cfg)))] };
    }
    const gone = g.rows.find((r) => (c.kind === "pattern" ? r.kind === "pattern" && r.pattern === c.pattern : r.kind === "team" && same(r.team, c.team)))!;
    return withoutRow(g, gone);
  });
}

/** A place without one of its rows; its last row becomes the plain row,
 *  keeping the id. */
function withoutRow(g: AdvGroup, gone: AdvRow): AdvGroup {
  if (g.rows.length > 1) return { ...g, rows: g.rows.filter((r) => r !== gone) };
  return { ...g, rows: [{ ...gone, kind: "whole", pattern: "", team: "", name: "", grain: "day" }] };
}

/** A row made by hand: a name, and one mark a day or day and night. It
 *  too takes over the place's plain row. */
export function addHandRow(cfg: AdvConfig, groupId: string, name: string, grain: Grain): AdvConfig {
  return inGroup(cfg, groupId, (g) => {
    const whole = g.rows.find((r) => r.kind === "whole");
    if (whole) return { ...g, rows: g.rows.map((r) => (r === whole ? { ...whole, kind: "hand", name, grain } : r)) };
    if (g.rows.length >= MAX_ROWS) return g;
    return { ...g, rows: [...g.rows, { ...wholeRow(rowIdsOf(cfg)), kind: "hand", name, grain }] };
  });
}

export function removeRow(cfg: AdvConfig, groupId: string, rowId: string): AdvConfig {
  return inGroup(cfg, groupId, (g) => {
    const gone = g.rows.find((r) => r.id === rowId);
    return gone ? withoutRow(g, gone) : g;
  });
}

export function patchGroup(cfg: AdvConfig, groupId: string, patch: Partial<Pick<AdvGroup, "name">>): AdvConfig {
  return inGroup(cfg, groupId, (g) => ({ ...g, ...patch }));
}

export function patchRow(cfg: AdvConfig, groupId: string, rowId: string, patch: Partial<Pick<AdvRow, "name" | "grain" | "conditions" | "fields">>): AdvConfig {
  return inGroup(cfg, groupId, (g) => ({ ...g, rows: g.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }));
}

/** Is a place still in the site's tree? A hand-made heading always is. */
export function inOrganisation(g: AdvGroup, tree: { department: string; areas: string[] }[]): boolean {
  if (isHandGroup(g)) return true;
  const d = tree.find((x) => same(x.department, g.department));
  if (!d) return false;
  return g.area === "" || d.areas.some((a) => same(a, g.area));
}

/** Is a row's roster or team still what Organisation offers there? */
export function rowStillOffered(row: AdvRow, choices: RowChoice[]): boolean {
  if (row.kind === "pattern") return choices.some((c) => c.kind === "pattern" && c.pattern === row.pattern);
  if (row.kind === "team") return choices.some((c) => c.kind === "team" && same(c.team, row.team));
  return true;
}
