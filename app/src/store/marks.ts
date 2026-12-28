// What a cheap look at a table says, and whether it has moved since the
// last (whatChanged.ts does the looking). Pure: imports nothing.

export interface TableMark {
  /** When the newest row changed, in ms; 0 = no rows. */
  newest: number;
  /** How many rows; null = not known. */
  rows: number | null;
}
/** By table, and by whatever else a screen has a look of its own for
 *  (a SharePoint library). */
export type Marks = Record<string, TableMark | undefined>;

/** How far before a screen began to load a change still counts as new:
 *  the server's clock and the computer's are compared here and nowhere
 *  else, and too wide a margin costs one read behind the screen. */
export const LOAD_MARGIN_MS = 600_000;

/** What is assumed of tables that were read from `since` (ms) on. */
export function marksAtLoad(keys: string[], since: number): Marks {
  return Object.fromEntries(keys.map((k) => [k, { newest: since - LOAD_MARGIN_MS, rows: null }]));
}

/** Has the table moved between two looks? Not known = yes. */
export function hasMoved(before: TableMark | undefined, now: TableMark | undefined): boolean {
  if (!before || !now) return true;
  return now.newest > before.newest || (before.rows !== null && now.rows !== null && before.rows !== now.rows);
}

/** The tables that have moved. */
export function movedOf(keys: string[], before: Marks, now: Marks): Set<string> {
  return new Set(keys.filter((k) => hasMoved(before[k], now[k])));
}

/** Equal as data (a Map by its entries, in whatever order). */
export function sameData(a: unknown, b: unknown): boolean {
  const flat = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x instanceof Map ? [...x.entries()].sort((p, q) => (String(p[0]) < String(q[0]) ? -1 : 1)) : x)) ?? "";
  return flat(a) === flat(b);
}
