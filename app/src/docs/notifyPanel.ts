// The "Let the next step know" panel (N2/N3) — one builder for every
// done-state that offers it: lifecycle commands and the 5G access
// dialogs. Pure DOM here; the connector transport loads by dynamic
// import only when a send button is clicked, so notification bytes
// stay out of every dialog that never sends one.

import { clear, el } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { spErrorText } from "./model";
import { NotifyContext, NotifyRecipient, withoutSelf } from "./notifyModel";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { currentViewer } from "../runtime";

/**
 * Appends the panel to `body`. Returns false (and appends nothing)
 * when nobody is left to notify — the caller then closes its dialog
 * as it always did. The caller owns its own button relabelling.
 */
export function attachNotifyPanel(opts: {
  body: HTMLElement;
  context: NotifyContext;
  /** Extra recipients the dialog itself collected (added reviewers). */
  extra?: NotifyRecipient[];
  /** The typed reason — appended to the editable message, because the
   *  dialog is the only party that has it. */
  reason?: string;
  /** A HAND-OVER: someone now has work to do, so the person must
   *  ANSWER — "Send on Teams", "Send by email" or "Don't tell them"
   *  (issue review 2026-12-17, issue 17: the app never messages by
   *  itself; and the fault of 2026-11-26, a review nobody heard of, must
   *  not come back by someone simply closing the dialog). The caller
   *  holds its Close until `onChosen` is called. `noTellWords` is what
   *  the panel then says. Absent: a notice nobody waits on, offered and
   *  free to be left. */
  mustChoose?: { noTellWords: string; onChosen: (told: boolean) => void };
  /** The panel's heading, where a dialog offers more than one message
   *  (default "Let the next step know"). */
  heading?: string;
  /** The outcome line, for the caller's own status. */
  onSent?: (line: string, ok: boolean) => void;
  /** What the typed words are called in the message ("Reason given",
   *  or "Comment" where the step did not ask for a reason). */
  reasonLabel?: string;
  /** Emails left out (lower case): reviewers still waiting to be let
   *  in to the draft are told when they are, not before. */
  exclude?: string[];
}): boolean {
  const n = opts.context;
  const out = new Set((opts.exclude ?? []).map((e) => e.trim().toLowerCase()));
  // never the person sending, nobody twice — people added in the dialog
  // included (Ben added himself as a reviewer, 2026-11-26)
  const me = currentViewer()?.email ?? "";
  let recips: NotifyRecipient[] = withoutSelf([...n.recipients, ...(opts.extra ?? [])], me).filter((p) => !out.has(p.email.trim().toLowerCase()));
  if (recips.length === 0) return false;

  const box = helpName("doc.flag.tell", helpName("doc.step.tell", el("div", "app-docs-notifybox")));
  opts.body.appendChild(box);
  box.appendChild(el("div", "app-field-label", opts.heading ?? "Let the next step know"));
  // the words below are a DRAFT (UAT DOC-042, 2026-10-26: "reads as if
  // the request is sent prior to pressing the button") — true of every
  // panel now: nothing is ever sent before a button is pressed
  box.appendChild(el("div", "app-field-hint app-docs-notifynote", "Nothing has been sent yet — check who hears, edit the words, then send."));
  const chips = el("div", "app-docs-pplchips");
  const paintChips = () => {
    clear(chips);
    for (const p of recips) {
      const chip = el("span", "app-docs-pplchip");
      chip.appendChild(el("span", "", p.name));
      const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
      off.addEventListener("click", () => {
        recips = recips.filter((x) => x !== p);
        paintChips();
      });
      chip.appendChild(off);
      chips.appendChild(chip);
    }
    chips.style.display = recips.length > 0 ? "" : "none";
  };
  paintChips();
  // a person back in, or one more (DOC-042: "unable to add another
  // recipient after removing one")
  // the standing type-ahead (tranche 5, F5): ↑ ↓ Enter Escape, and the
  // cursor stays for the next person
  const addWrap = el("div", "app-docs-notifyadd");
  const addBox = buildTypeAhead({
    placeholder: "Add a person…",
    label: "Add a person to notify",
    inputClass: "app-input app-docs-notifyaddin",
    noneWords: "No one found.",
    remote: {
      failed: "The people search failed. Check the connection and type again.",
      search: async (q) => {
        const { searchEntra } = await import("../store/people");
        const have = new Set([...recips.map((p) => p.email.toLowerCase()), me.trim().toLowerCase()]);
        return (await searchEntra(q))
          .filter((h) => h.mail !== "" && !have.has(h.mail.toLowerCase()))
          .map((h) => ({
            label: h.displayName,
            sub: [h.mail, h.department].filter((x) => x !== "").join(" · "),
            run: () => {
              recips = [...recips, { name: h.displayName, email: h.mail }];
              paintChips();
            },
          }));
      },
    },
  });
  addWrap.appendChild(addBox.el);
  const msg = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
  msg.rows = 4;
  const typed = (opts.reason ?? "").trim();
  msg.value = n.message + (typed !== "" ? `\n\n${opts.reasonLabel ?? "Reason given"}: ${typed}` : "");
  const outLine = el("div", "app-field-hint");
  const teamsBtn = el(
    "button",
    "app-btn app-btn-primary",
    "Send on Teams"
  ) as HTMLButtonElement;
  const mailBtn = el("button", "app-btn", "Send by email") as HTMLButtonElement;
  const btnRow = el("div", "app-docs-siterow");
  btnRow.append(teamsBtn, mailBtn);
  // a hand-over: not telling is a press of its own
  let answered = false;
  const answer = (told: boolean): void => {
    if (answered) return;
    answered = true;
    opts.mustChoose?.onChosen(told);
  };
  if (opts.mustChoose !== undefined) {
    const none = el("button", "app-btn", "Don't tell them") as HTMLButtonElement;
    none.addEventListener("click", () => {
      btnRow.remove();
      msg.disabled = true;
      outLine.textContent = opts.mustChoose?.noTellWords ?? "Nobody was told.";
      opts.onSent?.(outLine.textContent, true);
      answer(false);
    });
    btnRow.appendChild(none);
  }
  const send = (kind: "teams" | "email") => {
    void (async () => {
      if (recips.length === 0) {
        outLine.textContent = "Nobody left to notify.";
        return;
      }
      teamsBtn.disabled = true;
      mailBtn.disabled = true;
      outLine.textContent = "Sending…";
      try {
        const { sendNotifyEmail, sendNotifyTeams } = await import("./notify");
        const r =
          kind === "teams"
            ? await sendNotifyTeams(recips, n.subject, msg.value, n.link)
            : await sendNotifyEmail(recips, n.subject, msg.value, n.link);
        if (r.error === "") {
          const label =
            r.how === "card" ? "Teams card" : r.how === "message" ? "Teams message" : "email";
          outLine.textContent = `✓ Sent by ${label} to ${recips.length} ${
            recips.length === 1 ? "person" : "people"
          }.`;
          opts.onSent?.(outLine.textContent, true);
          btnRow.remove();
          msg.disabled = true;
          answer(true);
          return;
        }
        // the ACTION already succeeded — a send failure must never read
        // as its failure, so it reports here, in its own line
        outLine.textContent = `Not sent: ${spErrorText(r.error).slice(0, 250)} — the change itself is done.`;
        opts.onSent?.(outLine.textContent, false);
      } catch (e) {
        outLine.textContent = `Not sent: ${spErrorText(
          e instanceof Error ? e.message : String(e)
        ).slice(0, 250)} — the change itself is done.`;
        opts.onSent?.(outLine.textContent, false);
      }
      teamsBtn.disabled = false;
      mailBtn.disabled = false;
    })();
  };
  teamsBtn.addEventListener("click", () => send("teams"));
  mailBtn.addEventListener("click", () => send("email"));
  box.append(
    chips,
    addWrap,
    msg,
    el("div", "app-field-hint", "Sent as you, with a link that opens the document in LeanBoard."),
    btnRow,
    outLine
  );
  return true;
}
