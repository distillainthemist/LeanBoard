// A CELL of the Messages card (cards proposal 2026-12-15, piece 4; walk
// item 5): how much of a branch has been told. ONE drawing at every
// level — "3 of 5" with a bar, a segment an organisation up to eight
// and a plain bar above that; a cell for one organisation reads Signed
// or To do. Used by the card's table, its blocks and the branch list.

import { el } from "../../../shared/ui/dom";
import type { Cell } from "./marks";

export type CellState = "none" | "todo" | "late" | "done";
/** A segment an organisation up to this many; a plain bar above it. */
export const SEGMENTS_UP_TO = 8;

/** The state of a cell: nothing owed, everything signed, or still to
 *  do (`late` arrives with stage C, where overdue is worked out). */
export const stateOf = (c: Cell, late = false): CellState => (c.owed.length === 0 ? "none" : c.signed >= c.owed.length ? "done" : late ? "late" : "todo");

export const cellWords = (c: Cell, state: CellState): string => (c.owed.length === 1 ? (state === "done" ? "Signed" : state === "late" ? "Overdue" : "To do") : `${c.signed} of ${c.owed.length}`);

/** The cell's inside: its words and, for more than one organisation,
 *  its bar. */
export function cellBody(c: Cell, state: CellState): HTMLElement {
  const box = el("span", `app-msg-cell app-msg-cell-${state}`);
  if (state === "none") return box;
  box.appendChild(el("span", "app-msg-cellwords", cellWords(c, state)));
  if (c.owed.length > 1) {
    const bar = el("span", "app-msg-bar");
    if (c.owed.length <= SEGMENTS_UP_TO) {
      for (let i = 0; i < c.owed.length; i++) bar.appendChild(el("span", "app-msg-seg" + (i < c.signed ? " app-msg-seg-on" : "")));
    } else {
      const on = el("span", "app-msg-seg app-msg-seg-on");
      on.style.flex = String(c.signed);
      const off = el("span", "app-msg-seg");
      off.style.flex = String(c.owed.length - c.signed);
      if (c.signed > 0) bar.appendChild(on);
      if (c.signed < c.owed.length) bar.appendChild(off);
    }
    box.appendChild(bar);
  }
  return box;
}
