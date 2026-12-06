// Request cards in the document popup's details pane (issue review
// 2026-12-06, issue 2): one edit request alone, then an edit request, a
// reviewer's seat and a request the library cannot grant, above a
// lifecycle decision that has given up the solid button.
import "../src/style.css";
import { el } from "../../shared/ui/dom";
import { RequestCard, paintRequestCards } from "../src/docs/requestCards";

const edit: RequestCard = {
  key: "a",
  heading: "Edit access requested",
  meta: "Sam Lee asked · 6 Dec 2026",
  reason: "Need to add material number for spring washers #21306853 — is that ok? The drawing was reissued last week and the list on page 4 is out of date.",
  hint: "",
  answer: { label: "Approve…", run: (ui) => ui.note("(the Approve dialog opens)") },
  decline: () => undefined,
};
const seat: RequestCard = {
  key: "b",
  heading: "A reviewer is waiting to be let in",
  meta: "Sam Lee named Kim Park as a reviewer · 6 Dec 2026",
  reason: "Kim Park is outside the Owners & Approvers group and cannot open the draft until let in. The access ends when the document is approved or the revision is cancelled.",
  hint: "",
  answer: {
    label: "Let them in",
    run: (ui) => {
      ui.busy(true);
      ui.note("Letting them in…");
      window.setTimeout(() => ui.note("✓ Kim Park can open the draft, and has been told."), 600);
    },
  },
  decline: () => undefined,
};
const noColumn: RequestCard = {
  key: "c",
  heading: "Edit access requested",
  meta: "Ana Diaz asked · 5 Dec 2026",
  reason: "Averyveryveryveryveryveryveryveryveryveryveryveryverylongunbrokenwordtoseethatitwraps",
  hint: "To approve, this library needs a person column with the Revision editors role — a document controller adds the column to the library and maps the role under Settings → Documents → Columns.",
  answer: null,
  decline: () => undefined,
};

const pane = (id: string, cards: RequestCard[], lifecycle: boolean) => {
  const host = document.getElementById(id)!;
  host.appendChild(el("div", "app-docs-detailtitle", "MP SW 3101 Spring washer maintenance procedure.docx"));
  const box = el("div", "app-docs-reqdecisions");
  paintRequestCards(box, cards);
  host.appendChild(box);
  if (lifecycle) {
    // the lifecycle card below, its button an outline while a request waits
    const decision = el("div", "app-docs-decision");
    decision.append(el("div", "app-docs-decision-head", "Review due"), el("button", "app-btn", "Mark reviewed…"));
    host.appendChild(decision);
  }
  const acts = el("div", "app-docs-detailactions");
  acts.appendChild(el("button", "app-btn", "Check out"));
  host.appendChild(acts);
};
pane("one", [edit], false);
pane("several", [noColumn, edit, seat], true);
