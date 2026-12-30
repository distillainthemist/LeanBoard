// The cards for requests that wait on the viewer, as the document's
// popup shows them above its decision card (issue review 2026-12-06,
// issue 2). Its own file so the harness can show them without a
// document behind.

// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { el, clear } from "../../../shared/ui/dom";

export interface RequestCard {
  key: string;
  heading: string;
  meta: string;
  reason: string;
  /** Why the main answer cannot be offered ("" = it can). */
  hint: string;
  /** null = only a decline is offered. The card's own line and busy
   *  state are handed over, for an answer that works without a dialog
   *  ("Let them in"). */
  answer: { label: string; run: (ui: { note: (text: string) => void; busy: (on: boolean) => void }) => void } | null;
  decline: () => void;
}

/** One card each, in the order given. Only the FIRST answer is solid:
 *  the popup keeps one solid button, and it marks what to do next. (The
 *  first ANSWER, not the first card — a card that can only be declined
 *  has none to give.) An empty list hides the box. */
export function paintRequestCards(box: HTMLElement, waiting: RequestCard[]): void {
  clear(box);
  box.style.display = waiting.length > 0 ? "" : "none";
  let solidGiven = false;
  for (const rq of waiting) {
    const card = helpName("doc.viewer.request", el("div", "app-docs-decision app-docs-reqdecision"));
    card.append(
      el("div", "app-docs-decision-head", rq.heading),
      el("div", "app-field-hint", rq.meta),
      el("div", "app-docs-reqreason", rq.reason)
    );
    if (rq.hint !== "") card.appendChild(el("div", "app-field-hint app-docs-decision-why", rq.hint));
    const note = el("div", "app-field-hint app-docs-decision-why");
    note.style.display = "none";
    const answer = rq.answer;
    if (answer !== null) {
      const go = el("button", solidGiven ? "app-btn" : "app-btn app-btn-primary", answer.label) as HTMLButtonElement;
      solidGiven = true;
      go.addEventListener("click", () =>
        answer.run({
          note: (text) => {
            note.textContent = text;
            note.style.display = text === "" ? "none" : "";
          },
          busy: (on) => (go.disabled = on),
        })
      );
      card.appendChild(go);
    }
    const no = el("button", "app-btn", "Decline…") as HTMLButtonElement;
    no.addEventListener("click", () => rq.decline());
    card.append(no, note);
    box.appendChild(card);
  }
}
