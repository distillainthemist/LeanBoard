// The THREAD in a message's popup (cards proposal 2026-12-15, piece 4,
// stage D; walk item 7): questions and feedback, each marked with who
// wrote it and from which organisation's board. One box to write in and
// two buttons — "Ask a question", "Add feedback" — so the kind is
// chosen as it is written. A question is open until someone answers
// it; an answer is a reply under it, from anyone.
//
// It opens on THIS BRANCH (here, above and beneath) with a switch for
// everyone: everyone the message reached may read all of it. Entries
// are added, never edited. No message is sent: an open question shows
// on the cards of its branch.

import { clear, el } from "../../../shared/ui/dom";
import { OrgRef, orgName, sameOrg } from "../../../shared/schema/orgAddress";
import type { MessageMark } from "./marks";
import type { Who } from "./model";
import { branchOf, cleanEntry, isOpenQuestion, MAX_ENTRY, ThreadEntry, threadOf } from "./thread";

export interface ThreadOpts {
  host: HTMLElement;
  messageId: string;
  /** The organisation of the card it was opened from: entries written
   *  here carry its name, and "this branch" is its branch. */
  here: OrgRef;
  actor: Who;
  /** May write: not in a closed meeting. Reading is for everyone. */
  canPost: boolean;
  /** Something was added: the card's counts follow. */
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
  let scope: "branch" | "everyone" = "branch";
  /** The question being answered (its id), or "". */
  let answering = "";
  let failed = "";

  const head = el("div", "app-msg-threadhead");
  const title = el("span", "app-pb-label", "Questions and feedback");
  const scopes = el("div", "app-msg-scopes");
  head.append(title, scopes);
  const compose = el("div", "app-msg-compose");
  const box = el("textarea", "app-input app-pb-text") as HTMLTextAreaElement;
  box.rows = 2;
  box.maxLength = MAX_ENTRY;
  box.placeholder = "Ask a question or add feedback…";
  box.setAttribute("aria-label", "Ask a question or add feedback");
  const ask = el("button", "app-btn", "Ask a question") as HTMLButtonElement;
  ask.type = "button";
  const tell = el("button", "app-btn", "Add feedback") as HTMLButtonElement;
  tell.type = "button";
  const buttons = el("div", "app-msg-composebtns");
  buttons.append(ask, tell);
  compose.append(box, buttons);
  const note = el("div", "app-pb-note app-msg-threadnote");
  const list = el("div", "app-msg-entries");
  list.appendChild(el("div", "app-cp-muted", "Loading…"));
  wrap.appendChild(head);
  if (o.canPost) wrap.appendChild(compose);
  wrap.append(note, list);

  const hold = () => {
    const empty = cleanEntry(box.value) === "";
    ask.disabled = empty;
    tell.disabled = empty;
  };
  box.addEventListener("input", hold);
  hold();

  const load = async () => {
    const { listMarks } = await import("../store/messageMarks");
    const marks: MessageMark[] | null = await listMarks([o.messageId]).catch(() => null);
    if (dead) return;
    if (marks === null) {
      failed = "The questions and feedback could not be read.";
      all = [];
    } else {
      failed = "";
      all = threadOf(o.messageId, marks);
    }
    paint();
  };

  const post = async (kind: "question" | "feedback" | "answer", text: string, replyTo = ""): Promise<boolean> => {
    const words = cleanEntry(text);
    if (words === "") return false;
    note.textContent = "Saving…";
    try {
      const { addMark } = await import("../store/messageMarks");
      await addMark(o.messageId, kind, o.here, { text: words, ...(replyTo !== "" ? { replyTo } : {}) }, o.actor);
      note.textContent = "";
      await load();
      o.onChanged();
      return true;
    } catch {
      note.textContent = "Not saved. Check the connection and try again.";
      return false;
    }
  };
  const send = (kind: "question" | "feedback") => {
    ask.disabled = true;
    tell.disabled = true;
    void post(kind, box.value).then((ok) => {
      if (ok) box.value = "";
      hold();
    });
  };
  ask.addEventListener("click", () => send("question"));
  tell.addEventListener("click", () => send("feedback"));

  const byLine = (by: Who, org: OrgRef, at: string): string => `${by.who || "Someone"} · ${orgName(org)}${when(at) !== "" ? ` · ${when(at)}` : ""}`;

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
    if (shown.length === 0) {
      list.appendChild(el("div", "app-cp-muted", all.length === 0 ? "No questions or feedback yet." : "Nothing from this branch yet."));
      return;
    }
    for (const e of shown) {
      const open = isOpenQuestion(e);
      const row = el("div", "app-msg-entry" + (open ? " app-msg-entry-open" : ""));
      const top = el("div", "app-msg-entryby");
      top.appendChild(el("span", "app-msg-kind app-msg-kind-" + (e.kind === "feedback" ? "feedback" : open ? "open" : "answered"), e.kind === "feedback" ? (e.signoff ? "Feedback, with its sign-off" : "Feedback") : open ? "Open question" : "Answered"));
      top.appendChild(el("span", undefined, byLine(e.by, e.org, e.at)));
      row.append(top, el("div", "app-msg-entrytext", e.text));
      for (const a of e.answers) {
        const ans = el("div", "app-msg-answer");
        ans.append(el("div", "app-msg-entryby", byLine(a.by, a.org, a.at)), el("div", "app-msg-entrytext", a.text));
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
          const reply = el("button", "app-link app-msg-reply", e.answers.length === 0 ? "Answer" : "Add an answer") as HTMLButtonElement;
          reply.type = "button";
          reply.addEventListener("click", () => {
            answering = e.id;
            paint();
          });
          row.appendChild(reply);
        }
      }
      // an entry from this board's own organisation is told apart
      if (sameOrg(e.org, o.here)) row.classList.add("app-msg-entry-here");
      list.appendChild(row);
    }
  };

  void load();
  return () => {
    dead = true;
  };
}
