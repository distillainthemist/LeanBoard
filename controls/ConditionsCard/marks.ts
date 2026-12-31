// WHICH CONDITION A MARK IS OF (review fault C8, 2027-01-01). Marks are
// rows keyed by the condition's words, and "Staffing" reworded "Crewing"
// showed an empty row over months of marks. The rule for a thing that can
// be reworded is shared/schema/namedIds.ts: the condition has an id and
// the words it was called before, and a mark is found by any of them.
//
// A mark is still WRITTEN under the condition's words, so the table reads
// as it always did; only where those words already mean another condition
// is it written under the id.
//
// Pure: no DOM, no store.

import { nameKey } from "../../shared/schema/namedIds";
import { optionAt, ReadingCell, stampOf } from "../../shared/schema/optionReadings";
import type { Condition } from "./types";

export interface MarkCell {
  key: string;
  date: string;
  shift: string;
  value: string;
}

const asOptions = (conditions: readonly Condition[]) => conditions.map((c) => ({ id: c.id, label: c.name, was: c.was }));

/** A mark's key as the shared rule reads one: it may be an id or words. */
export const keyAsReading = (key: string): ReadingCell => ({ value: key, long: stampOf(key, key) });

/** Which condition a stored key means; -1 = none of them. */
export const conditionAt = (conditions: readonly Condition[], key: string): number => optionAt(asOptions(conditions), keyAsReading(key));

/** The key a condition's marks are written under. */
export function writeKeyOf(conditions: readonly Condition[], id: string): string {
  const at = conditions.findIndex((c) => c.id === id);
  if (at < 0) return id;
  return conditionAt(conditions, conditions[at].name) === at ? conditions[at].name : id;
}

/** Marks under words no condition has any more, said. */
export const lostMarksSay = (l: { word: string; count: number }): string =>
  `${l.count === 1 ? "1 past mark is" : `${l.count} past marks are`} under \u201C${l.word}\u201D, which is no longer a condition.`;
/** …and once answered. */
export const foundMarksSay = (l: { word: string; count: number }, now: string): string =>
  `${l.count === 1 ? "1 past mark" : `${l.count} past marks`} under \u201C${l.word}\u201D will show under \u201C${now}\u201D.`;

const place = (c: { date: string; shift: string }): string => `${c.date}/${c.shift}`;

/** The stored marks as the card holds them: keyed by the condition's id.
 *  Where one day was marked under two of its names, the later name's
 *  stands. A mark of no condition here is left out, and left alone. */
export function marksById<C extends MarkCell>(conditions: readonly Condition[], cells: readonly C[]): C[] {
  const best = new Map<string, { rank: number; cell: C }>();
  for (const cell of cells) {
    const at = conditionAt(conditions, cell.key);
    if (at < 0) continue;
    const c = conditions[at];
    const rank = nameKey(cell.key) === nameKey(c.name) || cell.key === c.id ? Number.MAX_SAFE_INTEGER : (c.was ?? []).findIndex((w) => nameKey(w) === nameKey(cell.key));
    const k = `${c.id}/${place(cell)}`;
    const had = best.get(k);
    if (!had || rank >= had.rank) best.set(k, { rank, cell: { ...cell, key: c.id } });
  }
  return [...best.values()].map((b) => b.cell);
}

/** What to write for marks set (by id), and what to take off for marks
 *  cleared: a cleared mark goes under EVERY name it was stored by, or the
 *  older one would show through. */
export function marksToStore<C extends MarkCell>(conditions: readonly Condition[], stored: readonly C[], put: readonly C[], del: readonly C[]): { put: C[]; del: C[] } {
  const out = del.flatMap((d) => {
    const key = writeKeyOf(conditions, d.key);
    const others = stored.filter((s) => s.key !== key && place(s) === place(d) && conditions[conditionAt(conditions, s.key)]?.id === d.key);
    return [{ ...d, key }, ...others.map((o) => ({ ...d, key: o.key }))];
  });
  return { put: put.map((p) => ({ ...p, key: writeKeyOf(conditions, p.key) })), del: out };
}
