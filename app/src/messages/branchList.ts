// The list behind a CELL (cards proposal 2026-12-15, piece 4; walk item
// 5): every organisation of a branch that owes a sign-off on one
// message, in tree order — who signed and when, that it is still to do,
// or that it is overdue.
//
// The CIRCLE beside an organisation is the control (Ben pressed it in
// the stage B walk, before it did anything): a press signs off for that
// organisation, recorded with who did it and for whom; a press on a
// tick takes the sign-off back, after asking. The list is LIVE: it is
// drawn again from what was read back after each press.
//
// The tick is DRAWN AS THE ACTION CARD'S COMPLETION CIRCLE (Ben, stage C
// walk, 2026-12-16): empty and outlined while it is owed, filled with
// the palette's good colour and a tick once signed — one look for "this
// is done" across the app (`.ltk-action-circle`, `shared/ui/baseCss.ts`;
// `.app-msg-tick` carries the same measurements, since a popup opened
// from a card is not always under the toolkit's stylesheet).

import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgFromKey, orgName, orgPath } from "../../../shared/schema/orgAddress";
import { textOn } from "../../../shared/tokens";
import type { SignOff } from "./marks";
import type { Message } from "./model";
import { nextShift, TeamRoster } from "./overdue";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

export interface BranchListOpts {
  message: Message;
  /** The branch's head: the column's organisation, or the card's own. */
  branch: OrgRef;
  /** What the cell is called on the card ("All", or the column's name). */
  label: string;
  /** The branch as it stands NOW — read on every paint. */
  get: () => { owed: string[]; signed: ReadonlyMap<string, SignOff>; late: ReadonlySet<string>; starts: string; notes: ReadonlyMap<string, string> };
  /** A note given with an organisation's sign-off (stage D): one line,
   *  which joins the message's thread as that organisation's feedback. */
  onNote: (key: string, text: string) => Promise<void>;
  rosters: ReadonlyMap<string, TeamRoster>;
  /** May a sign-off be given or taken back from here? */
  canSign: boolean;
  onSign: (key: string) => Promise<void>;
  onUnsign: (key: string) => Promise<void>;
  colours: { good: string; issue: string; neutral: string };
}

const shortIso = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};
const shortDay = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export const signedWords = (s: SignOff): string => `Signed off by ${s.by.who || "someone"}${s.forWho !== "" ? ` for ${s.forWho}` : ""}${shortDay(s.at) !== "" ? `, ${shortDay(s.at)}` : ""}`;

export function openBranchList(o: BranchListOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-pinned app-pb-dialog app-msg-branch");
  dlg.style.setProperty("--msg-good", o.colours.good);
  dlg.style.setProperty("--msg-issue", o.colours.issue);
  dlg.style.setProperty("--msg-neutral", o.colours.neutral);
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  const sub = el("div", "app-pb-sub");
  const helpAt = el("div", "app-pb-headtools");
  helpAt.appendChild(helpButton("card.messages.signed", dlg));
  head.append(el("div", "app-modal-title", o.message.line), sub, helpAt);
  const body = el("div", "app-cp-modal-body app-msg-branchlist");
  const foot = el("div", "app-modal-footer");
  const note = el("span", "app-pb-note");
  const shut = el("button", "app-btn", "Close") as HTMLButtonElement;
  shut.type = "button";
  shut.addEventListener("click", close);
  foot.append(note, shut);
  dlg.append(head, body, foot);
  scrim.appendChild(dlg);
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  scrim.addEventListener("click", (e) => {
    if (e.target === scrim) close();
  });
  document.body.appendChild(scrim);

  const base = orgPath(o.branch).length;
  let busy = "";
  const paint = () => {
    const now = o.get();
    const today = todayIso();
    const done = now.owed.filter((k) => now.signed.has(k)).length;
    sub.textContent = `${o.label} · ${done} of ${now.owed.length} signed off`;
    // the box that was pressed keeps the keyboard's place
    const at = document.activeElement;
    const held = at instanceof HTMLElement && body.contains(at) ? (at.dataset.key ?? "") : "";
    clear(body);
    for (const key of now.owed) {
      const org = orgFromKey(key);
      const s = now.signed.get(key);
      const late = now.late.has(key);
      const row = helpName("card.messages.signed.row", el("div", "app-msg-branchrow" + (s ? " app-msg-branchrow-done" : late ? " app-msg-branchrow-late" : "")));
      const tick = helpName("card.messages.signed.row.tick", el("button", "app-link app-msg-tick", s ? "✓" : "") as HTMLButtonElement);
      tick.type = "button";
      // the action card's circle: filled with the good colour when done
      if (s) {
        tick.style.background = o.colours.good;
        tick.style.borderColor = o.colours.good;
        tick.style.color = textOn(o.colours.good);
      } else if (late) tick.style.borderColor = o.colours.issue;
      tick.dataset.key = key;
      tick.setAttribute("role", "checkbox");
      tick.setAttribute("aria-checked", String(!!s));
      tick.setAttribute("aria-label", `${orgName(org)}: ${s ? "signed off" : "not signed off"}`);
      tick.disabled = !o.canSign || busy !== "";
      tick.title = !o.canSign ? "" : s ? `Take back ${orgName(org)}’s sign-off` : `Sign off for ${orgName(org)}`;
      tick.addEventListener("click", () => {
        busy = key;
        note.textContent = "Saving…";
        paint();
        void (s ? o.onUnsign(key) : o.onSign(key)).then(
          () => {
            busy = "";
            note.textContent = "";
            if (scrim.isConnected) paint();
          },
          () => {
            busy = "";
            note.textContent = "Not saved. Check the connection and try again.";
            if (scrim.isConnected) paint();
          }
        );
      });
      const name = el("span", "app-msg-branchname", orgName(org));
      name.style.paddingLeft = `${Math.max(0, orgPath(org).length - base) * 16}px`;
      // why a rostered team past the due date is not overdue yet
      const roster = o.rosters.get(key);
      const back = !s && !late && roster && o.message.due < today ? nextShift(roster, today) : "";
      const words = s ? signedWords(s) : late ? "Overdue" : back !== "" ? (back === today ? "On shift today" : `Back on shift ${shortIso(back)}`) : "Not signed off";
      row.append(tick, name, helpName("card.messages.signed.row.words", el("span", "app-msg-branchwords", words)));
      const said = now.notes.get(key) ?? "";
      if (s && said !== "") row.appendChild(el("span", "app-msg-branchnote", said));
      else if (s && o.canSign) {
        // a note with the sign-off: what the crew said when it was told
        const add = helpName("card.messages.signed.row.note", el("button", "app-link app-msg-addnote", "Add a note") as HTMLButtonElement);
        add.type = "button";
        add.disabled = busy !== "";
        add.title = `What ${orgName(org)} said. It joins the message’s feedback.`;
        add.addEventListener("click", () => {
          void import("../prompts")
            .then((p) => p.promptText({ title: `A note with ${orgName(org)}’s sign-off`, placeholder: "What was said when it was delivered", confirmLabel: "Add", required: "Say what the note is." }))
            .then((text) => {
              if (text === null || text.trim() === "") return;
              busy = key;
              note.textContent = "Saving…";
              paint();
              return o.onNote(key, text.trim().slice(0, 500)).then(
                () => {
                  busy = "";
                  note.textContent = "";
                  if (scrim.isConnected) paint();
                },
                () => {
                  busy = "";
                  note.textContent = "Not saved. Check the connection and try again.";
                  if (scrim.isConnected) paint();
                }
              );
            });
        });
        row.appendChild(add);
      }
      body.appendChild(row);
    }
    if (held !== "") [...body.querySelectorAll<HTMLButtonElement>("button[data-key]")].find((b) => b.dataset.key === held)?.focus();
  };
  paint();
  shut.focus();
}
