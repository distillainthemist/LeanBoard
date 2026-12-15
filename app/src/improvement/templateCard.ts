// A template's card in "Pick how you'll run this" — drawn in ONE place
// (extracted 2026-12-16): the Improvement tab's "＋ Initiative" and a
// problem made an initiative offer the same cards.

import { el } from "../../../shared/ui/dom";
import { InitiativeTemplate, PDCA_TOKENS, stepperChips } from "./templateModel";

/** The card, as a button; the caller adds what a click does. `used` is
 *  how many initiatives run on it (null = not said). */
export function templatePickCard(t: InitiativeTemplate, used: number | null): HTMLButtonElement {
  const card = el("button", "app-im-tplcard") as HTMLButtonElement;
  card.type = "button";
  const head = el("div", "app-im-tplcard-head");
  head.appendChild(el("span", "app-tw-card-name", t.name));
  head.appendChild(el("span", "app-tw-card-method" + (t.singleAction ? " app-tw-card-method-single" : ""), t.singleAction ? `${t.method} · no board` : t.method));
  card.appendChild(head);
  if (t.singleAction) card.appendChild(el("div", "ltk-mw-help", "One action instead — no board, no stages"));
  else {
    const strip = el("div", "app-tw-stepper app-tw-stepper-small");
    for (const c of stepperChips(t)) {
      const chip = el("span", "app-tw-step" + (c.pdca === null ? " app-tw-step-complete" : ""), `${c.gated ? "⚑ " : ""}${c.label}`);
      if (c.pdca !== null) {
        chip.style.color = PDCA_TOKENS[c.pdca].fg;
        chip.style.background = PDCA_TOKENS[c.pdca].bg;
      }
      strip.appendChild(chip);
    }
    card.appendChild(strip);
  }
  if (t.description !== "") card.appendChild(el("div", "ltk-mw-help", t.description));
  if (used !== null) card.appendChild(el("div", "app-cp-muted app-im-tplused", `used ${used} time${used === 1 ? "" : "s"}`));
  return card;
}
