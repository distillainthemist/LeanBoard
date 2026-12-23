// One action as a CARD: the card of a kanban column. Lifted out of the
// Actions card (`controls/ActionBoard/editor.ts`, `renderKanbanCard`) on
// 2026-12-24, when the hub's personal plan needed the same card in its
// own columns: a second surface draws THIS, never a copy. Its styles are
// the Actions card's (`.ltk-ab-card…` in `controls/ActionBoard/styles.ts`),
// so a surface that draws it loads that stylesheet under the same id.
//
// A row is `actionRow` (actionUi.ts); a card is this. A card's left edge
// means done / overdue / open and nothing else.

import { el } from "./dom";
import { helpName } from "./helpName";
import { commentGlyph, completeCircle, confidentialGlyph, movedGlyph, partsChip, pdcaDisc, supportFlag } from "./actionUi";
import { assigneesLabel, isOverdue, isShared, pdcaOf, supportLabel, type LtkAction } from "../schema/actions";

export interface ActionCardOptions {
  doneColor: string;
  overdueColor: string;
  openColor: string;
  readOnly?: boolean;
  /** Show the issue in the card's top row (a board grouped by issue
   *  says it in the column's heading instead). */
  showIssue: boolean;
  /** Which home the action belongs to, where the surface shows several;
   *  "" = none. */
  tag?: string;
  /** The surface has a column a person: the column names them already,
   *  so a shared action says who ELSE is on it, and whether this
   *  column's person has done their own part. */
  byPerson?: { partDone: boolean };
  /** Fired after the complete circle toggles (commit the action here). */
  onChanged: () => void;
}

export function actionCard(a: LtkAction, opts: ActionCardOptions): HTMLElement {
  const card = helpName("shared.actions.card", el("div", "ltk-ab-card"));
  if (opts.readOnly) card.classList.add("ltk-readonly");
  // left edge colour signals state (inline for Safari)
  const edge = a.status === "done" ? opts.doneColor : isOverdue(a) ? opts.overdueColor : opts.openColor;
  card.style.borderLeftColor = edge;

  // top row: complete circle beside the issue tag (or standing alone)
  const head = el("div", "ltk-ab-card-head");
  const circle = completeCircle(a, opts.doneColor, opts.onChanged, opts.readOnly);
  head.appendChild(circle);
  head.appendChild(pdcaDisc(pdcaOf(a), 16));
  const lock = confidentialGlyph(a);
  if (lock) head.appendChild(lock);
  const moved = movedGlyph(a);
  if (moved) head.appendChild(moved);
  const said = commentGlyph(a);
  if (said) head.appendChild(said);
  // needs support: a chip in the card's top row (issue review
  // 2026-12-17, issue 8); the left edge keeps meaning done / overdue
  if (a.escalated) head.appendChild(supportFlag());
  // the issue only over an action's own words: with no Action the issue
  // IS the card's text below, and it read twice (the row's rule too)
  if (opts.showIssue && a.issue.trim() !== "" && a.description.trim() !== "") {
    head.appendChild(el("div", "ltk-ab-card-issue", a.issue));
  }
  card.appendChild(head);
  // which home it belongs to, when the card shows several
  if (opts.tag !== undefined && opts.tag !== "") {
    const tag = el("div", "ltk-ab-card-tag", opts.tag);
    tag.title = opts.tag;
    card.appendChild(tag);
  }

  const desc = el("div", "ltk-ab-card-desc" + (a.status === "done" ? " ltk-ab-done" : ""), a.description || a.issue);
  card.appendChild(desc);

  const meta = el("div", "ltk-ab-card-meta");
  // by person the column already names them: a shared action says who
  // ELSE is on it and whether this person's own part is done
  const byPerson = opts.byPerson !== undefined;
  const whoEl = el("span", undefined, byPerson ? (isShared(a) ? `with ${a.assignees.length - 1} other${a.assignees.length === 2 ? "" : "s"}` : "") : assigneesLabel(a, "Unassigned"));
  if (byPerson && isShared(a)) whoEl.title = assigneesLabel(a, "Unassigned");
  meta.appendChild(whoEl);
  if (byPerson && isShared(a) && a.status !== "done" && opts.byPerson?.partDone) {
    const mine = el("span", "ltk-ab-partdone", "✓ part done");
    mine.title = "This person has done their part; the action closes when everyone has";
    meta.appendChild(mine);
  }
  // a shared action: how many parts are done, who is still to do it
  const parts = partsChip(a);
  if (parts) meta.appendChild(parts);
  // supporters: a count on the card, the names in its tooltip
  const support = supportLabel(a);
  if (support !== "") {
    const sup = el("span", "ltk-ab-support", `＋${(a.supporters ?? []).length}`);
    sup.title = support;
    meta.appendChild(sup);
  }
  if (a.status === "verify") {
    const verify = el("span", "ltk-ab-verify", "◐");
    verify.title = "Awaiting endorsement";
    verify.appendChild(el("span", "ltk-ab-verify-words", " awaiting endorsement"));
    meta.appendChild(verify);
  }
  if (a.due !== "") {
    const dueEl = el("span", undefined, `Due ${a.due}`);
    if (isOverdue(a)) dueEl.style.color = opts.overdueColor;
    meta.appendChild(dueEl);
  }
  card.appendChild(meta);
  return card;
}
