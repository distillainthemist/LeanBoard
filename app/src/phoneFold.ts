// A phone's filters folded into one line (Ben, 2026-12-29: "Fold them all
// into one line"). The line says what is on show, "Weipa · 2026 · Active ·
// All pillars"; a press opens the selects under it and a press folds them
// again. The screen keeps whether it is open, so a choice, which redraws
// the screen, leaves it open for the next one; arriving finds it folded.

import { el } from "../../shared/ui/dom";

/** What the line says: the empty ones left out. */
export const foldWords = (parts: string[]): string => parts.map((p) => p.trim()).filter((p) => p !== "").join(" · ");

export interface PhoneFold {
  line: HTMLButtonElement;
  /** The selects go in here. */
  body: HTMLElement;
}

export function phoneFold(o: { words: string; open: boolean; onToggle: (open: boolean) => void }): PhoneFold {
  const line = el("button", "app-btn app-phonefold") as HTMLButtonElement;
  line.type = "button";
  line.title = "Choose what is shown";
  const words = el("span", "app-phonefold-words", o.words);
  const mark = el("span", "app-phonefold-mark");
  mark.setAttribute("aria-hidden", "true");
  line.append(words, mark);
  const body = el("div", "app-phonefold-body");
  let open = o.open;
  const paint = () => {
    line.setAttribute("aria-expanded", String(open));
    mark.textContent = open ? "▴" : "▾";
    body.style.display = open ? "" : "none";
  };
  line.addEventListener("click", () => {
    open = !open;
    o.onToggle(open);
    paint();
  });
  paint();
  return { line, body };
}
