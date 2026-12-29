// Who else has this card open, in its title line (Ben, 2026-12-29: the
// initials, grey after a minute idle; a count on a phone).

import { initialsFor } from "../../../shared/schema/people";
import { el } from "../../../shared/ui/dom";
import type { Here } from "./watch";

/** As many initials as are drawn; the rest are a number. */
const SHOWN = 4;

/** What the line says, for a hover and a screen reader. */
export function hereWords(p: Here, me: string): string {
  const who = p.whoId !== "" && p.whoId === me ? `${p.who} (another window of yours)` : p.who;
  return `${who} has this card open${p.idle ? ", but has not touched it for a minute" : ""}`;
}

export function hereDiscs(me: string): { box: HTMLElement; show: (here: Here[]) => void; late: (since: number | null) => void; unseen: (refused: boolean) => void } {
  const box = el("span", "app-here");
  const people = el("span", "app-here-people");
  const old = el("span", "app-here-late");
  box.append(old, people);
  box.hidden = true;
  let some = false;
  let since: number | null = null;
  let refused = false;
  const paint = () => {
    // one line at a time: what is shown being old matters more
    old.textContent =
      since !== null ? `not up to date since ${new Date(since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : refused ? "others cannot see you here" : "";
    old.title =
      since !== null
        ? "What others change cannot be read just now. Your own changes are kept and saved."
        : refused
          ? "LeanBoard could not record that you have this card open. Your changes are saved, but others may see them late."
          : "";
    box.hidden = !some && old.textContent === "";
  };
  return {
    box,
    show(here) {
      people.replaceChildren();
      some = here.length > 0;
      for (const p of here.slice(0, SHOWN)) {
        const d = el("span", `app-here-disc${p.idle ? " app-here-idle" : ""}`, initialsFor(p.who));
        d.title = hereWords(p, me);
        d.setAttribute("role", "img");
        d.setAttribute("aria-label", d.title);
        people.appendChild(d);
      }
      if (here.length > SHOWN) {
        const more = el("span", "app-here-disc app-here-idle", `+${here.length - SHOWN}`);
        more.title = here.slice(SHOWN).map((p) => hereWords(p, me)).join("\n");
        people.appendChild(more);
      }
      if (some) {
        const n = el("span", "app-here-count", `${here.length + 1} here`);
        n.title = here.map((p) => hereWords(p, me)).join("\n");
        people.appendChild(n);
      }
      paint();
    },
    late(from) {
      since = from;
      paint();
    },
    unseen(now) {
      refused = now;
      paint();
    },
  };
}
