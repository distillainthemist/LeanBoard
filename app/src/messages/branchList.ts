// The list behind a CELL (cards proposal 2026-12-15, piece 4; walk item
// 5): every organisation of a branch that owes a sign-off on one
// message, in tree order — who signed and when, or that it is still to
// do. A viewer: Escape or Close leaves. (Stage C adds "Sign off for…".)

import { el } from "../../../shared/ui/dom";
import { OrgRef, orgFromKey, orgName, orgPath } from "../../../shared/schema/orgAddress";
import type { SignOff } from "./marks";
import type { Message } from "./model";

export interface BranchListOpts {
  message: Message;
  /** The branch's head: the column's organisation, or the card's own for "All". */
  branch: OrgRef;
  /** What the cell is called on the card ("All", or the column's name). */
  label: string;
  /** The organisations that owe a sign-off, as keys, in tree order. */
  owed: string[];
  signed: ReadonlyMap<string, SignOff>;
}

const shortDay = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export const signedWords = (s: SignOff): string => `Signed off by ${s.by.who || "someone"}${s.forWho !== "" ? ` for ${s.forWho}` : ""}${shortDay(s.at) !== "" ? `, ${shortDay(s.at)}` : ""}`;

export function openBranchList(o: BranchListOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-pb-dialog app-msg-branch");
  const close = () => scrim.remove();
  const done = o.owed.filter((k) => o.signed.has(k)).length;
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", o.message.line), el("div", "app-pb-sub", `${o.label} · ${done} of ${o.owed.length} signed off`));
  const body = el("div", "app-msg-branchlist");
  const base = orgPath(o.branch).length;
  for (const key of o.owed) {
    const org = orgFromKey(key);
    const s = o.signed.get(key);
    const row = el("div", "app-msg-branchrow" + (s ? " app-msg-branchrow-done" : ""));
    const name = el("span", "app-msg-branchname", orgName(org));
    name.style.paddingLeft = `${Math.max(0, orgPath(org).length - base) * 16}px`;
    row.append(el("span", "app-msg-branchtick", s ? "✓" : "○"), name, el("span", "app-msg-branchwords", s ? signedWords(s) : "Not signed off"));
    if (s && s.note !== "") row.appendChild(el("span", "app-msg-branchnote", s.note));
    body.appendChild(row);
  }
  const foot = el("div", "app-modal-footer");
  const shut = el("button", "app-btn", "Close") as HTMLButtonElement;
  shut.type = "button";
  shut.addEventListener("click", close);
  foot.appendChild(shut);
  dlg.append(head, body, foot);
  scrim.appendChild(dlg);
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  scrim.addEventListener("click", (e) => {
    if (e.target === scrim) close();
  });
  document.body.appendChild(scrim);
  shut.focus();
}
