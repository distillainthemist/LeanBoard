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
// SENDING (stage B, walk item 3): "Send down…" stands in the title row
// of a message that exists, at any organisation it shows at that has
// something beneath; a new message can be added and sent in one go.
// Away from where it was written a message is READ, not shown as a
// greyed form: its words as text, its dates in a line.
//
// The form wears the problem dialog's own classes (`app-pb-*`): one
// look for a card's form, written once.

import { el, clear } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName, orgPath } from "../../../shared/schema/orgAddress";
import { allBeneath, everSent, keyWithin, reachOf, signedCount, SiteTree } from "./marks";
import { dueFollowingStarts, hasStarted, isEnded, isRunning, Message, messageErrors, newMessage, Who, wordsChanged, writtenAt } from "./model";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

export interface MessageDialogOpts {
  /** The message to open (a list's copy is enough); absent = a new one. */
  message?: Message;
  /** The organisation of the card it was opened from. */
  org: OrgRef;
  actor: Who;
  canEdit: boolean;
  /** Something was saved, ended or deleted: the list behind reads again. */
  onChanged: () => void;
  /** The sign-offs this board gives in one tap, still owed on this
   *  message (stage C): its own organisation's, and on a board teams
   *  share the team on shift's. Read it, then sign for it, in one place. */
  signAs?: { label: string; run: () => Promise<void> }[];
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
  // the app's pinned footer (`.app-modal-pinned`): the BODY scrolls, the
  // title and the Cancel / Save row stay in view (Ben's picture, stage E
  // walk: Save was below the fold with nothing to say so)
  const dlg = el("div", "app-modal app-modal-wide app-modal-pinned app-pb-dialog app-msg-dialog");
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
    head.append(title, sub, tools, helpButton("card.messages.edit", dlg));
    dlg.appendChild(head);
    const body = el("div", "app-cp-modal-body app-pb-body");
    dlg.appendChild(body);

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
    const right = el("div", "app-pb-col");
    const dates = el("div", "app-pb-pair");
    if (editable) {
      left.append(field("Message", line, true), field("Details", details));
      dates.append(helpName("card.messages.edit.starts", field("Starts", starts, true)), helpName("card.messages.edit.due", field("Due", due, true)));
    } else {
      // read, not edited: the words as words
      const words = el("div", "app-msg-words" + (m.details === "" ? " app-cp-muted" : ""), m.details === "" ? "No details." : m.details);
      left.appendChild(field("Details", words));
      dates.append(helpName("card.messages.edit.starts", field("Starts", el("div", "app-msg-read", niceDay(m.starts)))), helpName("card.messages.edit.due", field("Due", el("div", "app-msg-read", niceDay(m.due)))));
    }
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
        const was = teardown;
        teardown = () => {
          was();
          h.teardown();
        };
      });
    }
    cols.append(left, right);
    body.appendChild(cols);

    // ---- the thread: questions and feedback (stage D) --------------------------
    // for a message that exists — read by everyone it reached, written
    // to wherever the board is not read-only, a past message included
    if (!isNew) {
      const threadHost = el("div", "app-msg-threadhost");
      body.appendChild(threadHost);
      void import("./threadPanel").then((t) => {
        if (!scrim.isConnected) return;
        const stop = t.mountThread({ host: threadHost, messageId: m.rowId, messageOrg: m.org, here: o.org, actor: o.actor, canPost: o.canEdit, onChanged: o.onChanged });
        const was = teardown;
        teardown = () => {
          was();
          stop();
        };
      });
    }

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
    const STAYED = Symbol("stayed");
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
          if (!isNew) {
            const d = draft();
            if (!wordsChanged(m, d)) return s.saveMessage(m, d);
            // its WORDS are changing (walk item 8): where organisations
            // have signed off, the person changing it says whether that
            // still stands — a typing fix keeps them, a change of
            // substance asks again. Either way the thread records it.
            const k = await import("../store/messageMarks");
            const marks = await k.listMarks([m.rowId]);
            const n = signedCount(m, marks);
            let again = false;
            if (n > 0) {
              const { promptChoice } = await import("../prompts");
              const answer = await promptChoice({
                title: `${n} ${n === 1 ? "organisation has" : "organisations have"} signed off`,
                note: "The words of this message are changing. Keep their sign-offs, or ask them again?",
                choices: [
                  { key: "again", label: "Ask them again" },
                  { key: "keep", label: "Keep their sign-offs", primary: true },
                ],
              });
              if (answer === null) throw STAYED;
              again = answer === "again";
            }
            const saved = await s.saveMessage(m, d, again ? { ...m.data, rev: m.data.rev + 1 } : undefined);
            await k.addMark(m.rowId, "changed", o.org, { asked: again, signed: n }, o.actor).catch(() => undefined);
            return saved;
          }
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
          (saved) => {
            o.onChanged();
            close();
            if (thenSend && tree) {
              const made = saved;
              const t = tree;
              void import("./sendDialog").then((d) => d.openSendDialog({ message: made, here: o.org, reach: reachOf(made, []), tree: t, actor: o.actor, onSent: o.onChanged }));
            }
          },
          (why) => {
            if (why === STAYED) {
              // the question was cancelled: the form stands as typed
              note.textContent = "";
              save.disabled = false;
              return;
            }
            failed("Not saved. Check the connection and try again.");
          }
        );
    });
    foot.append(note, cancel);
    // sign off from the popup: the one primary button for a reader, a
    // plain one beside Save where the message can be changed
    for (const who of o.signAs ?? []) {
      const b = el("button", editable ? "app-btn" : "app-btn app-btn-primary", `Sign off for ${who.label}`) as HTMLButtonElement;
      helpName("card.messages.edit.sign", b);
      b.type = "button";
      b.title = "Delivered to our people";
      b.addEventListener("click", () => {
        b.disabled = true;
        note.textContent = "Saving…";
        void who.run().then(close, () => {
          b.disabled = false;
          note.textContent = "Not signed off. Check the connection and try again.";
        });
      });
      foot.appendChild(b);
    }
    if (editable) foot.appendChild(save);
    dlg.appendChild(foot);

    // ---- sending it down ---------------------------------------------------------
    /** Add, then go on to "Send down…" (a new message). */
    let thenSend = false;
    let tree: SiteTree | null = null;
    /** Not until its marks are read and show it was never sent. */
    let deletable = false;
    if (o.canEdit && running) {
      void Promise.all([import("../store/siteTree"), import("../store/messageMarks")])
        .then(async ([t, k]) => [await t.siteTree(o.org.site), isNew ? [] : await k.listMarks([m.rowId])] as const)
        .then(([t, marks]) => {
          if (!scrim.isConnected) return;
          tree = t;
          const reach = reachOf(m, marks);
          deletable = !everSent(m, marks);
          const sentTo = reach.size - 1;
          if (sentTo > 0) sub.textContent += ` · sent to ${sentTo}`;
          const beneath = allBeneath(o.org, t).length > 0;
          // it shows here: written here, or it reaches this organisation or something under it
          const here = home || [...reach.keys()].some((key) => keyWithin(key, o.org));
          if (!beneath || !here) return;
          if (isNew) {
            const both = helpName("card.messages.edit.both", el("button", "app-btn", "Add and send down…") as HTMLButtonElement);
            both.type = "button";
            both.disabled = save.disabled;
            const follow = () => (both.disabled = save.disabled);
            for (const c of [line, due, starts]) c.addEventListener("input", follow);
            starts.addEventListener("change", follow);
            both.addEventListener("click", () => {
              thenSend = true;
              save.click();
            });
            foot.insertBefore(both, save);
            return;
          }
          const send = helpName("card.messages.edit.send", el("button", "app-btn app-msg-sendbtn", "Send down…") as HTMLButtonElement);
          send.type = "button";
          send.title = `Send it to organisations beneath ${orgName(o.org)}`;
          send.addEventListener("click", () => {
            void import("./sendDialog").then((d) =>
              d.openSendDialog({
                message: m,
                here: o.org,
                reach,
                tree: t,
                actor: o.actor,
                onSent: () => {
                  o.onChanged();
                  close();
                },
              })
            );
          });
          tools.insertBefore(send, tools.firstChild);
        })
        .catch(() => undefined);
    }

    // ---- behind ⋮: ending it, bringing it back, deleting it --------------------
    if (!isNew && o.canEdit && home) {
      const more = helpName("card.messages.edit.more", el("button", "app-link app-pb-more", "⋮") as HTMLButtonElement);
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
            // a message that was ever sent is ENDED, never deleted: what was
            // signed stays on record
            !deletable
              ? null
              : {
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
