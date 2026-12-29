// The notice of a clash, at the foot of the window: one at a time, the
// others behind it. It waits for the person and stops nothing: the card
// goes on being worked on, and goes on taking in what others change.

import type { Clash } from "../../../shared/schema/docMerge";
import { el } from "../../../shared/ui/dom";
import { clashKey, clashSentence, initiativeThing, worthTelling } from "./clashWords";
import type { Initiative } from "../improvement/initiativeModel";

interface Told {
  key: string;
  words: string;
  /** Put the other's words back. */
  theirs: () => void;
}
let waiting: Told[] = [];
let bar: HTMLElement | null = null;

function paint(): void {
  bar?.remove();
  bar = null;
  const t = waiting[0];
  if (!t) return;
  bar = el("div", "app-clash");
  bar.setAttribute("role", "status");
  const button = (label: string, cls: string, then: () => void): HTMLButtonElement => {
    const b = el("button", cls, label) as HTMLButtonElement;
    b.type = "button";
    b.addEventListener("click", () => {
      waiting = waiting.filter((x) => x !== t);
      paint();
      then();
    });
    return b;
  };
  bar.append(
    el("span", "app-clash-words", waiting.length > 1 ? `${t.words} (1 of ${waiting.length})` : t.words),
    button("Use theirs", "app-btn", t.theirs),
    button("Keep mine", "app-btn app-btn-primary", () => undefined)
  );
  document.body.appendChild(bar);
}

/** Tell of what two people both changed. `of` names the card or the
 *  initiative, so that a later clash of one field takes the older's place.
 *  Returns how to take the notices of it away. */
export function tellOfClashes(of: string, clashes: Clash[], who: string, thing: (c: Clash) => string, theirs: (c: Clash) => void): void {
  for (const c of clashes.filter(worthTelling)) {
    const key = `${of}|${clashKey(c)}`;
    waiting = [...waiting.filter((x) => x.key !== key), { key, words: clashSentence(c, who, thing(c)), theirs: () => theirs(c) }];
  }
  paint();
}

/** The card is left: what is on it cannot be put back from elsewhere. */
export function forgetClashes(of: string): void {
  waiting = waiting.filter((x) => !x.key.startsWith(`${of}|`));
  paint();
}

/** An initiative was saved over somebody's change (store/initiatives.ts).
 *  Any of its screens may have saved it, so the shell hears it. */
export function tellOfInitiative(detail: { i: Initiative; clashes: Clash[] }): void {
  tellOfClashes(`initiative:${detail.i.id}`, detail.clashes, "somebody else", initiativeThing, (c) => {
    void (async () => {
      const [{ putBackOn }, { saveInitiative, INITIATIVE_SHOWN_EVENT }, { guardSave }] = await Promise.all([
        import("../improvement/initiativeMerge"),
        import("../store/initiatives"),
        import("../prompts"),
      ]);
      if (!putBackOn(detail.i, c)) return;
      const save = () => saveInitiative(detail.i);
      await guardSave(`initiative|${detail.i.id}`, `“${detail.i.title}”`, save(), save);
      window.dispatchEvent(new CustomEvent(INITIATIVE_SHOWN_EVENT, { detail: { id: detail.i.id } }));
    })();
  });
}
