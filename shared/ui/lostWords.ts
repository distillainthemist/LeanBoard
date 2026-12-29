// WHAT A REWORDING LEFT BEHIND, and the way back (Ben, 2026-12-29: "a
// process to transition/recovery orphaned items"). One line for each
// word nothing has any more, and "It's now…", a menu of the things it
// could be. ONE piece for a picklist's options, a roster's places and a
// rotation's topics; the rule under it is shared/schema/namedIds.ts.
//
// Nothing is chosen for the person and nothing is suggested first: a
// word nobody answers stays as it is.

import { el } from "./dom";

/** The app's one menu (`openMenu`), handed in: a control cannot import
 *  the app. */
export type LostWordsMenu = (anchor: HTMLElement, entries: { label: string; run: () => void }[]) => void;

export interface LostWord {
  /** The whole sentence: "5 past readings say “Delayed”, which is no
   *  longer an option." */
  says: string;
  /** What it can be, in the list's order. */
  choices: { label: string; run: () => void }[];
}

/** One answered in this sitting: what it now says, and Undo. */
export interface AnsweredWord {
  says: string;
  undo: () => void;
  /** What taking it back is called; "Undo". */
  undoLabel?: string;
}

/** The lines, or null with none. */
export function lostWordsList(words: LostWord[], menu: LostWordsMenu | null, answered: AnsweredWord[] = []): HTMLElement | null {
  if (words.length + answered.length === 0) return null;
  const box = el("div", "ltk-lost");
  for (const a of answered) {
    const row = el("div", "ltk-lost-row");
    const undo = el("button", "app-link ltk-lost-now", a.undoLabel ?? "Undo") as HTMLButtonElement;
    undo.type = "button";
    undo.addEventListener("click", a.undo);
    row.append(el("span", "ltk-lost-says", a.says), undo);
    box.appendChild(row);
  }
  for (const w of words) {
    const row = el("div", "ltk-lost-row");
    row.appendChild(el("span", "ltk-lost-says", w.says));
    if (menu && w.choices.length > 0) {
      const b = el("button", "app-btn ltk-lost-now", "It\u2019s now\u2026 \u25BE") as HTMLButtonElement;
      b.type = "button";
      b.addEventListener("click", () => menu(b, w.choices));
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  return box;
}
