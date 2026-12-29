// A Pareto's counts with several people pressing ＋ at once (two people on
// one card, Ben, 2026-12-29: "＋1 presses ADD UP"). The day's count was ONE
// row, written as the total this window knew: two people pressing at once
// lost one of the presses. Now a day's count is the SUM of its rows:
//   "-"     what was typed in the box, as before
//   "+xyz"  one row a window, holding the presses made in that window
// Only its own window writes a "+" row, so no press can cover another. A
// typed count moves the "-" row by what makes the day's total right, so
// that row alone may go below nothing. Every reader sums (`sumsByKey`).
// Pure: no store, no screen.

import { sumsByKey } from "./seriesMap";
import type { SeriesCell } from "./seriesMap";

const TYPED = "-";
const LETTERS = "0123456789abcdefghijklmnopqrstuvwxyz";

/** A window's own row name: four characters, all `ben_shift` holds. */
export function windowRow(taken: Iterable<string> = [], random: () => number = Math.random): string {
  const used = new Set(taken);
  for (;;) {
    const name = `+${Array.from({ length: 3 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("")}`;
    if (!used.has(name)) return name;
  }
}

export interface ParetoCounts {
  /** What each category stands at over the whole window. */
  totals(): Record<string, number>;
  /** ＋ pressed: the row to write. */
  press(id: string): SeriesCell;
  /** A total typed (or a category added with one): the row to write. */
  typed(id: string, delta: number): SeriesCell;
  /** The rows read afresh, with everything of this window's in them: the
   *  others' presses come in, and this window keeps its own row. */
  reread(cells: SeriesCell[]): ParetoCounts;
}

export function paretoCounts(cells: SeriesCell[], day: string, random?: () => number, was?: { row: string; presses: Record<string, number> }): ParetoCounts {
  const today = cells.filter((c) => c.date === day);
  const mine = was?.row ?? windowRow(today.map((c) => c.shift), random);
  const all = sumsByKey(cells);
  const dayTotal = sumsByKey(today);
  const typedRow = sumsByKey(today.filter((c) => c.shift === TYPED));
  const presses: Record<string, number> = was?.presses ?? {};
  const move = (id: string, by: number) => {
    all[id] = (all[id] ?? 0) + by;
    dayTotal[id] = (dayTotal[id] ?? 0) + by;
  };
  return {
    totals: () => ({ ...all }),
    reread: (now) => paretoCounts(now, day, random, { row: mine, presses }),
    press(id) {
      presses[id] = (presses[id] ?? 0) + 1;
      move(id, 1);
      return { key: id, date: day, shift: mine, value: String(presses[id]) };
    },
    typed(id, delta) {
      // a change here is the meeting day's alone: it never goes below 0
      const by = Math.max(delta, -(dayTotal[id] ?? 0));
      typedRow[id] = (typedRow[id] ?? 0) + by;
      move(id, by);
      return { key: id, date: day, shift: TYPED, value: String(typedRow[id]) };
    },
  };
}
