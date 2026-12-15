// A message's own popup (cards proposal 2026-12-15, piece 4, stage A):
// write one, or open one — its line, its details, when it starts and
// when it is due, and (once it exists) its links and files. A NEW
// message can take its link as it is written, because the link is often
// the whole point of it.
//
// A message is OPEN, as a problem is (walk item 1): the popup asks
// nothing of rights beyond `canEdit`, the board's own read-only switch.
// It is CHANGED at the organisation that wrote it (walk item 8): opened
// from any other card its words are read, not edited. An existing
// message is read AFRESH as it opens, so a save never writes back words
// a list read a minute ago.
//
// The form wears the problem dialog's own classes (`app-pb-*`): one
// look for a card's form, written once.

import { el, clear } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName, orgPath } from "../../../shared/schema/orgAddress";
import { dueFollowingStarts, hasStarted, isEnded, isRunning, Message, messageErrors, newMessage, Who, writtenAt } from "./model";

export interface MessageDialogOpts {
  /** The message to open (a list's copy is enough); absent = a new one. */
  message?: Message;
  /** The organisation of the card it was opened from. */
  org: OrgRef;
  actor: Who;
  canEdit: boolean;
  /** Something was saved, ended or deleted: the list behind reads again. */
  onChanged: () => void;
}

const req = (): HTMLElement => {
  const s = el("span", "app-pb-req", "*");
  s.title = "Required";
  return s;
};
const field = (label: string, control: HTMLElement, required = false): HTMLElement => {
  const f = el("label", "app-pb-field");
  const l = el("span", "app-pb-label", label);
  if (required) l.appendChild(req());
  f.append(l, control);
  return f;
};
const niceDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
const localDay = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const linkOf = (raw: string): string => {
  const v = raw.trim();
  if (v === "") return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

export function openMessageDialog(o: MessageDialogOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-wide app-pb-dialog app-msg-dialog");
  scrim.appendChild(dlg);
  let teardown: () => void = () => undefined;
  const close = () => {
    teardown();
    scrim.remove();
  };
  // a form never closes on a click outside it; Escape leaves
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !(e.target instanceof HTMLTextAreaElement && e.target.value !== "")) close();
  });
  document.body.appendChild(scrim);

  if (!o.message) {
    build(newMessage(o.org, o.actor, todayIso()));
    return;
  }
  dlg.appendChild(el("div", "app-cp-muted app-msg-loading", "Loading…"));
  void import("../store/messages")
    .then((m) => m.getMessage((o.message as Message).rowId))
    .catch(() => null)
    .then((full) => {
      if (!scrim.isConnected) return;
      clear(dlg);
      if (full) return build(full);
      dlg.appendChild(el("div", "app-modal-title", "This message is no longer there"));
      const foot = el("div", "app-modal-footer");
      const shut = el("button", "app-btn", "Close") as HTMLButtonElement;
      shut.type = "button";
      shut.addEventListener("click", () => {
        o.onChanged();
        close();
      });
      foot.appendChild(shut);
      dlg.appendChild(foot);
      shut.focus();
    });

  function build(m: Message): void {
    const isNew = m.rowId === "";
    const today = todayIso();
    const home = writtenAt(m, o.org);
    const running = isRunning(m, today);
    /** Its words and dates are changed where it was written, while it runs. */
    const editable = o.canEdit && home && running;

    // ---- head ---------------------------------------------------------------
    const head = el("div", "app-pb-head");
    const title = el("div", "app-modal-title", isNew ? "New message" : m.line || "Message");
    const sub = el("div", "app-pb-sub", orgPath(m.org).slice(1).map(orgName).join(" › "));
    if (!isNew) sub.textContent += ` · written ${niceDay(localDay(m.at))}${m.by.who !== "" ? ` by ${m.by.who}` : ""}`;
    if (!isNew && isEnded(m)) sub.textContent += ` · ended ${niceDay(localDay(m.endedAt))}${m.data.endedBy ? ` by ${m.data.endedBy.who}` : ""}`;
    else if (!isNew && !running) sub.textContent += " · past";
    else if (!isNew && !hasStarted(m, today)) sub.textContent += ` · starts ${niceDay(m.starts)}`;
    const tools = el("div", "app-pb-headtools");
    head.append(title, sub, tools);
    dlg.appendChild(head);

    // ---- the fields, two columns ----------------------------------------------
    const line = el("input", "app-input") as HTMLInputElement;
    line.value = m.line;
    line.maxLength = 200;
    // what the box is FOR, never an example: a made-up message in grey
    // read as one already typed (Ben, stage A walk, 2026-12-16)
    line.placeholder = "What is the message?";
    const details = el("textarea", "app-input app-pb-text") as HTMLTextAreaElement;
    details.value = m.details;
    details.rows = 9;
    details.placeholder = "The words to read out or pass on";
    const starts = el("input", "app-input") as HTMLInputElement;
    starts.type = "date";
    starts.value = m.starts;
    const due = el("input", "app-input") as HTMLInputElement;
    due.type = "date";
    due.value = m.due;
    due.min = m.starts;
    // Due keeps its distance from Starts when Starts is moved
    let wasStarts = m.starts;
    starts.addEventListener("change", () => {
      due.value = dueFollowingStarts(wasStarts, due.value, starts.value);
      if (starts.value !== "") wasStarts = starts.value;
      due.min = starts.value;
      hold();
    });
    // a new message can take its link as it is written
    const link = el("input", "app-input") as HTMLInputElement;
    link.placeholder = "https://…";
    link.inputMode = "url";
    const caption = el("input", "app-input") as HTMLInputElement;
    caption.placeholder = "What the link is";
    caption.maxLength = 300;
    for (const c of [line, details, starts, due]) c.disabled = !editable;

    const cols = el("div", "app-pb-cols");
    const left = el("div", "app-pb-col");
    left.append(field("Message", line, true), field("Details", details));
    const right = el("div", "app-pb-col");
    const dates = el("div", "app-pb-pair");
    dates.append(field("Starts", starts, true), field("Due", due, true));
    right.appendChild(dates);
    const attach = el("div", "app-msg-attach");
    if (isNew) {
      const pair = el("div", "app-pb-pair");
      pair.append(field("Link", link), field("Called", caption));
      right.appendChild(pair);
    } else {
      right.appendChild(attach);
      void import("../attachments/list").then((a) => {
        if (!scrim.isConnected) return;
        const h = a.mountAttachments({ host: attach, parent: { kind: "message", id: m.rowId }, actor: o.actor, canAdd: editable, managesParent: editable, heading: "Links and files" });
        teardown = h.teardown;
      });
    }
    cols.append(left, right);
    dlg.appendChild(cols);

    // ---- foot -----------------------------------------------------------------
    const foot = el("div", "app-modal-footer");
    const note = el("span", "app-pb-note");
    const cancel = el("button", "app-link", editable ? "Cancel" : "Close") as HTMLButtonElement;
    cancel.type = "button";
    cancel.addEventListener("click", close);
    const save = el("button", "app-btn app-btn-primary", isNew ? "Add" : "Save") as HTMLButtonElement;
    save.type = "button";
    const draft = () => ({ line: line.value, details: details.value, starts: starts.value, due: due.value });
    function hold(): void {
      const errs = Object.values(messageErrors(draft()));
      save.disabled = errs.length > 0;
      save.title = errs.join(" ");
    }
    for (const c of [line, due]) c.addEventListener("input", hold);
    hold();
    const failed = (words: string) => {
      note.textContent = words;
      save.disabled = false;
    };
    save.addEventListener("click", () => {
      if (Object.keys(messageErrors(draft())).length > 0) return;
      save.disabled = true;
      note.textContent = "Saving…";
      void import("../store/messages")
        .then(async (s) => {
          if (!isNew) return s.saveMessage(m, draft());
          const made = await s.createMessage(o.org, draft(), o.actor);
          const url = linkOf(link.value);
          if (url !== "") {
            // the message stands whether or not its link was taken
            const { addLinkAttachment } = await import("../store/attachments");
            await addLinkAttachment({ kind: "message", id: made.rowId }, url, caption.value, o.actor).catch(() => undefined);
          }
          return made;
        })
        .then(
          () => {
            o.onChanged();
            close();
          },
          () => failed("Not saved. Check the connection and try again.")
        );
    });
    foot.append(note, cancel);
    if (editable) foot.appendChild(save);
    dlg.appendChild(foot);

    // ---- behind ⋮: ending it, bringing it back, deleting it --------------------
    if (!isNew && o.canEdit && home) {
      const more = el("button", "app-link app-pb-more", "⋮") as HTMLButtonElement;
      more.type = "button";
      more.title = "More";
      more.setAttribute("aria-label", "More about this message");
      const run = (work: () => Promise<unknown>, sorry: string) => {
        note.textContent = "Saving…";
        void work().then(
          () => {
            o.onChanged();
            close();
          },
          () => failed(sorry)
        );
      };
      more.addEventListener("click", () => {
        void import("../menu").then(({ openMenu }) =>
          openMenu(more, [
            isEnded(m)
              ? {
                  label: "Bring it back",
                  run: () => run(() => import("../store/messages").then((s) => s.resumeMessage(m)), "Not brought back. Check the connection and try again."),
                }
              : {
                  label: "End this message…",
                  run: () =>
                    void import("../prompts")
                      .then((p) => p.promptConfirm({ title: `End “${m.line}”?`, note: "It leaves every card, and nothing more is owed on it. Past messages keeps it.", confirmLabel: "End it" }))
                      .then((yes) => {
                        if (yes) run(() => import("../store/messages").then((s) => s.endMessage(m, o.actor)), "Not ended. Check the connection and try again.");
                      }),
                },
            {
              label: "Delete…",
              run: () =>
                void import("../prompts")
                  .then((p) => p.confirmRemoval(`“${m.line}”`, "The message goes, with its links and files. This cannot be undone."))
                  .then((yes) => {
                    if (yes) run(() => import("../store/messages").then((s) => s.deleteMessage(m)), "Not deleted. Check the connection and try again.");
                  }),
            },
          ])
        );
      });
      tools.appendChild(more);
    }
    (isNew ? line : editable ? details : cancel).focus();
  }
}
