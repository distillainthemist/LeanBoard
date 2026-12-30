// The THREAD in a message's popup (cards proposal 2026-12-15, piece 4,
// stage D; walk item 7): questions and feedback, each marked with who
// wrote it and from which organisation's board. One box, a SELECTION of
// what it is — Question or Feedback — and one Add button (Ben, stage D
// walk: the kind is picked, not pressed). A question is open until
// someone answers it; an answer is a reply under it, from anyone.
//
// It opens on THIS BRANCH (here, above and beneath) with a switch for
// everyone: everyone the message reached may read all of it. No message
// is sent: an open question shows on the cards of its branch.
//
// An entry is its WRITER's (`thread.ts`): behind its ⋮ they edit it in
// place and delete it; the board of the organisation that wrote the
// message may delete any. A question that has answers is deleted with
// them, and can no longer be edited.

import { clear, el } from "../../../shared/ui/dom";
import { OrgRef, orgName, sameOrg } from "../../../shared/schema/orgAddress";
import type { MessageMark } from "./marks";
import type { Who } from "./model";
import { branchOf, changesOf, changeWords, cleanEntry, isOpenQuestion, MAX_ENTRY, mayDeleteEntry, mayEditEntry, ThreadEntry, threadOf, WordsChange } from "./thread";
import { helpName } from "../help/help";

export interface ThreadOpts {
  host: HTMLElement;
  messageId: string;
  /** The organisation that WROTE the message: its board may delete any entry. */
  messageOrg: OrgRef;
  /** The organisation of the card it was opened from: entries written
   *  here carry its name, and "this branch" is its branch. */
  here: OrgRef;
  actor: Who;
  /** May write: not in a closed meeting. Reading is for everyone. */
  canPost: boolean;
  /** Something was added, changed or deleted: the card's counts follow. */
  onChanged: () => void;
}

const when = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export function mountThread(o: ThreadOpts): () => void {
  const wrap = el("div", "app-msg-thread");
  o.host.appendChild(wrap);
  let dead = false;
  let all: ThreadEntry[] = [];
  /** Each change of the message's words: a line of the thread, seen in
   *  either view (stage E). */
  let changes: WordsChange[] = [];
  /** Each mark as read: an edit writes its whole detail back. */
  let byId = new Map<string, MessageMark>();
  let scope: "branch" | "everyone" = "branch";
  /** The question being answered (its id), or "". */
  let answering = "";
  /** The entry or answer whose words are being changed (its id), or "". */
  let editing = "";
  let failed = "";

  const head = el("div", "app-msg-threadhead");
  const title = el("span", "app-pb-label", "Questions and feedback");
  const scopes = helpName("card.messages.edit.scope", el("div", "app-msg-scopes"));
  head.append(title, scopes);
  const compose = helpName("card.messages.edit.ask", el("div", "app-msg-compose"));
  const kind = el("select", "app-input app-msg-kindpick") as HTMLSelectElement;
  kind.setAttribute("aria-label", "What this is");
  for (const [v, label] of [
    ["question", "Question"],
    ["feedback", "Feedback"],
  ]) {
    const opt = el("option", undefined, label) as HTMLOptionElement;
    opt.value = v;
    kind.appendChild(opt);
  }
  const box = el("textarea", "app-input app-pb-text") as HTMLTextAreaElement;
  // one line, the height of the selection and of Add beside it; it can
  // be pulled taller for a long entry
  box.rows = 1;
  box.maxLength = MAX_ENTRY;
  const hint = () => {
    box.placeholder = kind.value === "question" ? "What do you want to ask?" : "What are you hearing?";
    box.setAttribute("aria-label", kind.value === "question" ? "Your question" : "Your feedback");
  };
  hint();
  const add = el("button", "app-btn", "Add") as HTMLButtonElement;
  add.type = "button";
  compose.append(kind, box, add);
  const note = el("div", "app-pb-note app-msg-threadnote");
  const list = el("div", "app-msg-entries");
  list.appendChild(el("div", "app-cp-muted", "Loading…"));
  wrap.appendChild(head);
  if (o.canPost) wrap.appendChild(compose);
  wrap.append(note, list);

  const hold = () => {
    add.disabled = cleanEntry(box.value) === "";
  };
  box.addEventListener("input", hold);
  kind.addEventListener("change", hint);
  hold();

  const load = async () => {
    const { listMarks } = await import("../store/messageMarks");
    const marks: MessageMark[] | null = await listMarks([o.messageId]).catch(() => null);
    if (dead) return;
    if (marks === null) {
      failed = "The questions and feedback could not be read.";
      all = [];
      changes = [];
      byId = new Map();
    } else {
      failed = "";
      all = threadOf(o.messageId, marks);
      changes = changesOf(o.messageId, marks);
      byId = new Map(marks.map((k) => [k.rowId, k]));
    }
    paint();
  };

  /** One write, then the list read again and the card told. */
  const save = async (work: () => Promise<void>): Promise<boolean> => {
    note.textContent = "Saving…";
    try {
      await work();
      note.textContent = "";
      await load();
      o.onChanged();
      return true;
    } catch {
      note.textContent = "Not saved. Check the connection and try again.";
      return false;
    }
  };
  const post = (what: "question" | "feedback" | "answer", text: string, replyTo = ""): Promise<boolean> => {
    const words = cleanEntry(text);
    if (words === "") return Promise.resolve(false);
    return save(async () => {
      const { addMark } = await import("../store/messageMarks");
      await addMark(o.messageId, what, o.here, { text: words, ...(replyTo !== "" ? { replyTo } : {}) }, o.actor);
    });
  };
  add.addEventListener("click", () => {
    add.disabled = true;
    void post(kind.value === "feedback" ? "feedback" : "question", box.value).then((ok) => {
      if (ok) box.value = "";
      hold();
    });
  });

  const byLine = (by: Who, org: OrgRef, at: string, edited: boolean): string => `${by.who || "Someone"} · ${orgName(org)}${when(at) !== "" ? ` · ${when(at)}` : ""}${edited ? " · edited" : ""}`;

  /** The words of an entry, or — while it is being changed — a box with
   *  Save and Cancel in their place. */
  const words = (id: string, text: string): HTMLElement => {
    if (editing !== id) return el("div", "app-msg-entrytext", text);
    const line = el("div", "app-msg-editbox");
    const input = el("textarea", "app-input app-pb-text") as HTMLTextAreaElement;
    input.rows = 2;
    input.maxLength = MAX_ENTRY;
    input.value = text;
    input.setAttribute("aria-label", "Its words");
    const ok = el("button", "app-btn", "Save") as HTMLButtonElement;
    ok.type = "button";
    const stop = el("button", "app-link", "Cancel") as HTMLButtonElement;
    stop.type = "button";
    const leave = () => {
      editing = "";
      paint();
    };
    ok.addEventListener("click", () => {
      const next = cleanEntry(input.value);
      const mark = byId.get(id);
      if (next === "" || !mark) return;
      if (next === text) return leave();
      ok.disabled = true;
      void save(async () => {
        const { editEntry } = await import("../store/messageMarks");
        await editEntry(mark, next);
      }).then((done) => {
        if (done) editing = "";
        if (done) paint();
        else ok.disabled = false;
      });
    });
    stop.addEventListener("click", leave);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        leave();
      }
    });
    const btns = el("div", "app-msg-editbtns");
    btns.append(ok, stop);
    line.append(input, btns);
    queueMicrotask(() => input.focus());
    return line;
  };

  /** ⋮ on an entry or an answer, for whoever may use it; null otherwise. */
  const more = (e: { id: string; by: Who; text: string }, answers: { id: string }[], canEdit: boolean, what: string): HTMLElement | null => {
    const mayEdit = o.canPost && canEdit;
    const mayDelete = o.canPost && mayDeleteEntry(e, o.actor, o.here, o.messageOrg);
    if (!mayEdit && !mayDelete) return null;
    const b = el("button", "app-link app-pb-more app-msg-entrymore", "⋮") as HTMLButtonElement;
    b.type = "button";
    b.title = "More";
    b.setAttribute("aria-label", `More about this ${what}`);
    b.addEventListener("click", () => {
      void import("../menu").then(({ openMenu }) =>
        openMenu(b, [
          mayEdit
            ? {
                label: "Edit",
                run: () => {
                  editing = e.id;
                  answering = "";
                  paint();
                },
              }
            : null,
          mayDelete
            ? {
                label: "Delete…",
                run: () =>
                  void import("../prompts")
                    .then((p) => p.confirmRemoval(`this ${what}`, answers.length > 0 ? `Its ${answers.length === 1 ? "answer goes" : `${answers.length} answers go`} with it. This cannot be undone.` : "This cannot be undone."))
                    .then((yes) => {
                      if (!yes) return;
                      void save(async () => {
                        const { deleteEntries } = await import("../store/messageMarks");
                        // the answers first: a question never goes leaving them behind
                        await deleteEntries([...answers.map((a) => a.id), e.id]);
                      });
                    }),
              }
            : null,
        ])
      );
    });
    return b;
  };

  const paint = () => {
    const mine = branchOf(all, o.here);
    // the switch earns its place only when the branch hides something
    clear(scopes);
    if (mine.length !== all.length) {
      for (const s of ["branch", "everyone"] as const) {
        const b = el("button", "app-link app-msg-scope" + (scope === s ? " app-msg-scope-on" : ""), s === "branch" ? `This branch (${mine.length})` : `Everyone (${all.length})`) as HTMLButtonElement;
        b.type = "button";
        b.setAttribute("aria-pressed", String(scope === s));
        b.addEventListener("click", () => {
          scope = s;
          paint();
        });
        scopes.appendChild(b);
      }
    } else scope = "branch";
    const shown = scope === "branch" ? mine : all;
    clear(list);
    if (failed !== "") {
      list.appendChild(el("div", "app-cp-muted", failed));
      return;
    }
    if (shown.length === 0 && changes.length === 0) {
      list.appendChild(el("div", "app-cp-muted", all.length === 0 ? "No questions or feedback yet." : "Nothing from this branch yet."));
      return;
    }
    // a change of the words stands in the thread at its own moment
    const pending = changes.slice();
    const changeLine = (c: WordsChange) => list.appendChild(el("div", "app-msg-changeline", `${changeWords(c)}${when(c.at) !== "" ? ` · ${when(c.at)}` : ""}`));
    for (const e of shown) {
      while (pending.length > 0 && pending[0].at >= e.at) changeLine(pending.shift() as WordsChange);
      const open = isOpenQuestion(e);
      const row = helpName("card.messages.edit.entry", el("div", "app-msg-entry" + (open ? " app-msg-entry-open" : "")));
      const top = el("div", "app-msg-entryby");
      top.appendChild(el("span", "app-msg-kind app-msg-kind-" + (e.kind === "feedback" ? "feedback" : open ? "open" : "answered"), e.kind === "feedback" ? (e.signoff ? "Feedback, with its sign-off" : "Feedback") : open ? "Open question" : "Answered"));
      top.appendChild(el("span", undefined, byLine(e.by, e.org, e.at, e.edited)));
      const m = more(e, e.answers, mayEditEntry(e, o.actor), e.kind === "question" ? "question" : "feedback");
      if (m) top.appendChild(m);
      row.append(top, words(e.id, e.text));
      for (const a of e.answers) {
        const ans = el("div", "app-msg-answer");
        const by = el("div", "app-msg-entryby");
        by.appendChild(el("span", undefined, byLine(a.by, a.org, a.at, a.edited)));
        const am = more(a, [], mayEditEntry(a, o.actor), "answer");
        if (am) by.appendChild(am);
        ans.append(by, words(a.id, a.text));
        row.appendChild(ans);
      }
      if (e.kind === "question" && o.canPost) {
        if (answering === e.id) {
          const line = el("div", "app-msg-answerbox");
          const input = el("input", "app-input") as HTMLInputElement;
          input.maxLength = MAX_ENTRY;
          input.placeholder = "Your answer";
          input.setAttribute("aria-label", "Your answer");
          const go = el("button", "app-btn", "Answer") as HTMLButtonElement;
          go.type = "button";
          const stop = el("button", "app-link", "Cancel") as HTMLButtonElement;
          stop.type = "button";
          const run = () => {
            if (cleanEntry(input.value) === "") return;
            go.disabled = true;
            void post("answer", input.value, e.id).then((ok) => {
              if (ok) answering = "";
              else go.disabled = false;
              if (ok) paint();
            });
          };
          go.addEventListener("click", run);
          input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter") run();
            if (ev.key === "Escape") {
              ev.stopPropagation();
              answering = "";
              paint();
            }
          });
          stop.addEventListener("click", () => {
            answering = "";
            paint();
          });
          line.append(input, go, stop);
          row.appendChild(line);
          queueMicrotask(() => input.focus());
        } else {
          const reply = helpName("card.messages.edit.entry.answer", el("button", "app-link app-msg-reply", e.answers.length === 0 ? "Answer" : "Add an answer") as HTMLButtonElement);
          reply.type = "button";
          reply.addEventListener("click", () => {
            answering = e.id;
            editing = "";
            paint();
          });
          row.appendChild(reply);
        }
      }
      // an entry from this board's own organisation is told apart
      if (sameOrg(e.org, o.here)) row.classList.add("app-msg-entry-here");
      list.appendChild(row);
    }
    for (const c of pending) changeLine(c);
  };

  void load();
  return () => {
    dead = true;
  };
}
