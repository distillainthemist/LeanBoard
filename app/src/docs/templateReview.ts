// The approved document beside the converted one (Ben, 2026-12-30): what
// a controller looks at before it goes to its owner, and what the owner
// looks at before accepting it. One screen for both; what differs is the
// buttons at its foot. LeanBoard's own comparison of the wording stands
// beside the pages, with what the converter asked somebody to look at.

import { clear, el } from "../../../shared/ui/dom";
import { markDialog, trapFocus } from "../../../shared/ui/focusTrap";
import { statusChip as tonePill } from "../../../shared/ui/format";
import { promptConfirm } from "../prompts";
import { currentViewer } from "../runtime";
import { BehalfSection, buildBehalf } from "./behalfSection";
import type { DocLibrary } from "./docsStore";
import { stillNeeded } from "./fieldEditors";
import { spErrorText } from "./model";
import { behalfBase } from "./onBehalfModel";
import { wordPdfByUid, wordPdfUrl } from "./templatePreview";
import { converterWarnings } from "./templateContract";
import { cannotSend, checkAgain, publishDoc, rejectDoc, removeDoc, sendBack, sendToOwner } from "./templateRun";
import { getTemplateDoc, getTemplateTask, listTaskDocs, saveTemplateDoc } from "./templateStore";
import { COMMENT_KINDS, DOC_WORDS, Named, TemplateComment, TemplateDoc, TemplateTask, commentProblem, nextCommentId, outputPath } from "./templateTaskModel";
import { diffWords, saysTheSame } from "./wordingCheck";
import { fetchFileUid } from "./sp";
import { tellRejected, tellStoodInFor } from "./templateTell";

// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import DOC_SHAPES from "../help/shapes/doc.generated.json";
export interface ReviewOpts {
  /** The documents to step through, and where to begin. */
  docs: TemplateDoc[];
  at: number;
  libraries: DocLibrary[];
  holding: DocLibrary;
  ownerInternal: string;
  isController: boolean;
  /** A document has moved on, or the screen has closed. */
  onChanged(doc: TemplateDoc): void;
  onClosed(): void;
}

const btn = (text: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, text) as HTMLButtonElement;
  b.type = "button";
  return b;
};
const errText = (e: unknown): string => spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 500);

helpShapes(DOC_SHAPES);

export function openTemplateReview(o: ReviewOpts): void {
  const me: Named = { name: currentViewer()?.name ?? "", email: (currentViewer()?.email ?? "").toLowerCase() };
  const docs = [...o.docs];
  let at = Math.min(Math.max(o.at, 0), docs.length - 1);
  let busy = false;
  let dead = false;
  /** Which opening is on show: a late read of another is dropped. */
  let turn = 0;
  const tasks = new Map<string, TemplateTask | null>();

  const scrim = el("div", "app-docs-scrim app-docs-scrim-right");
  const sheet = el("div", "app-docs-dialog app-docs-viewer app-ing-sheet app-tpl-review");
  markDialog(sheet, "Old and new side by side");
  scrim.appendChild(sheet);
  document.body.appendChild(scrim);
  const untrap = trapFocus(sheet);
  const close = () => {
    if (busy) return;
    dead = true;
    untrap();
    scrim.remove();
    document.removeEventListener("keydown", onKey, true);
    o.onClosed();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || document.querySelector(".app-modal-overlay, .ltk-dialog-overlay") !== null) return;
    e.stopPropagation();
    close();
  };
  document.addEventListener("keydown", onKey, true);

  const head = el("div", "app-docs-viewhead");
  const titles = el("div", "app-docs-viewtitle");
  const titleRow = el("div", "app-ing-titlerow");
  const meta = el("div", "app-ing-meta");
  titles.append(titleRow, meta);
  const prev = btn("‹ Previous");
  const next = btn("Next ›");
  const closeBtn = btn("✕", "app-btn app-docs-viewclose");
  closeBtn.title = "Close";
  closeBtn.setAttribute("aria-label", "Close");
  head.append(titles, prev, next, helpButton("doc.review", sheet), closeBtn);
  const main = el("div", "app-tpl-main");
  const pages = el("div", "app-docs-pair app-tpl-pages");
  const side = el("div", "app-tpl-side");
  main.append(pages, side);
  sheet.append(head, main);
  closeBtn.addEventListener("click", close);
  const go = (to: number) => {
    if (busy || to < 0 || to >= docs.length) return;
    at = to;
    void open();
  };
  prev.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => go(at + 1));

  const wordLink = (uid: string, site: string, edit: boolean): string => `${site}/_layouts/15/Doc.aspx?sourcedoc={${uid}}&action=${edit ? "edit" : "view"}`;
  const pageOf = (title: string): { side: HTMLElement; fill(src: string, uid: string, edit: boolean, site: string): void } => {
    const box = el("div", "app-docs-pairside");
    const top = el("div", "app-tpl-pagehead");
    top.appendChild(el("div", "app-field-label", title));
    const body = el("div", "app-tpl-pagebody", "Loading…");
    box.append(top, body);
    return {
      side: box,
      fill: (src, uid, edit, site) => {
        clear(body);
        if (uid !== "") {
          const a = el("a", "app-btn", edit ? "Edit in Word ↗" : "Open in Word ↗") as HTMLAnchorElement;
          a.href = wordLink(uid, site, edit);
          a.target = "_blank";
          a.rel = "noopener";
          top.appendChild(a);
        }
        if (src === "") {
          body.appendChild(el("div", "app-field-hint", "SharePoint gave no preview. Open it in Word."));
          return;
        }
        const frame = el("iframe", "app-docs-pairframe") as HTMLIFrameElement;
        frame.title = title;
        frame.src = src;
        body.appendChild(frame);
      },
    };
  };

  const open = async (): Promise<void> => {
    const mine = ++turn;
    const shown = docs[at];
    clear(titleRow);
    titleRow.append(el("div", "app-docs-viewdocname", shown.name));
    meta.textContent = "Loading…";
    prev.style.display = next.style.display = docs.length > 1 ? "" : "none";
    prev.disabled = at === 0;
    next.disabled = at === docs.length - 1;
    // a step that is just ending must not put them back as they were
    delete prev.dataset.was;
    delete next.dataset.was;
    clear(pages);
    clear(side);
    let doc: TemplateDoc;
    let task: TemplateTask | null;
    try {
      doc = await getTemplateDoc(shown.rowId);
      task = tasks.get(doc.taskNo) ?? (await getTemplateTask(doc.taskNo));
      tasks.set(doc.taskNo, task);
    } catch (e) {
      if (mine === turn && !dead) meta.textContent = `It could not be read: ${errText(e)}`;
      return;
    }
    if (mine !== turn || dead) return;
    docs[at] = doc;
    if (task === null) {
      meta.textContent = "Its task was not found.";
      return;
    }
    const word = DOC_WORDS[doc.status];
    titleRow.appendChild(tonePill(word.label, word.tone));
    meta.textContent = [docs.length > 1 ? `${at + 1} of ${docs.length}` : "", `to ${task.template.name} v${task.template.version}`, task.no, doc.round > 1 ? `round ${doc.round}` : ""].filter((x) => x !== "").join(" · ");
    const left = pageOf(`Now · v${doc.sourceVersion}`);
    const right = pageOf("On the new template");
    pages.append(helpName("doc.review.now", left.side), helpName("doc.review.new", right.side));
    const { site, folder, listId } = task;
    const output = `${folder}/${outputPath(doc.round, doc.key)}`;
    const mayEdit = o.isController && (doc.status === "toCheck" || doc.status === "rejected");
    void wordPdfByUid(site, doc.listId, doc.uid)
      .catch(() => "")
      .then((src) => {
        if (mine === turn && !dead) left.fill(src, doc.uid, false, site);
      });
    void Promise.all([fetchFileUid(site, output).catch(() => ""), wordPdfUrl(site, listId, output).catch(() => "")]).then(([uid, src]) => {
      if (mine === turn && !dead) right.fill(src, uid, mayEdit && uid !== "", site);
    });
    paintSide(task, doc);
  };

  /** The document has moved on: on to the next one that waits for the
   *  same person, or out. */
  const settled = (doc: TemplateDoc, was: TemplateDoc["status"]) => {
    docs[at] = doc;
    o.onChanged(doc);
    const order = [...docs.keys()].slice(at + 1).concat([...docs.keys()].slice(0, at));
    const to = order.find((i) => docs[i].status === was);
    if (to === undefined) close();
    else go(to);
  };

  const paintSide = (task: TemplateTask, doc: TemplateDoc) => {
    clear(side);
    const facts = el("div", "app-tpl-facts");
    const foot = el("div", "app-tpl-foot");
    side.append(facts, foot);
    const group = (title: string): HTMLElement => {
      const g = el("div", "app-tpl-group");
      g.appendChild(el("div", "app-field-label", title));
      facts.appendChild(g);
      return g;
    };
    if (doc.reason !== "") facts.appendChild(el("div", "app-docs-unseen", doc.reason));

    // ---- the wording ----
    const c = doc.check;
    const wording = helpName("doc.review.wording", group("Wording"));
    const diff = c?.diff ?? null;
    if (c !== null && c.problem !== "") wording.appendChild(el("div", "app-docs-unseen", c.problem));
    if (diff !== null) {
      wording.appendChild(el("div", saysTheSame(diff) ? "app-tpl-same" : "app-tpl-differs", saysTheSame(diff) ? "✓ The same as the document now" : diffWords(diff)));
      const lines = (title: string, list: HTMLElement[], total: number) => {
        if (total === 0) return;
        const d = el("details", "app-tpl-diff") as HTMLDetailsElement;
        d.open = total <= 5;
        d.append(el("summary", "", `${title} (${total})`), ...list);
        if (total > list.length) d.appendChild(el("div", "app-field-hint", `…and ${total - list.length} more`));
        wording.appendChild(d);
      };
      const line = (cls: string, text: string) => el("div", `app-tpl-line ${cls}`, text);
      lines("Missing", diff.missing.map((t) => line("app-tpl-line-gone", t)), diff.counts.missing);
      lines(
        "Changed",
        diff.changed.map((x) => {
          const pair = el("div", "app-tpl-change");
          pair.append(line("app-tpl-line-gone", `Now: ${x.from}`), line("app-tpl-line-new", `New: ${x.to}`));
          return pair;
        }),
        diff.counts.changed
      );
      lines("Added", diff.added.map((t) => line("app-tpl-line-new", t)), diff.counts.added);
      if (diff.moved > 0) wording.appendChild(el("div", "app-field-hint", `${diff.moved} ${diff.moved === 1 ? "paragraph is" : "paragraphs are"} in another place.`));
    } else if (c === null) wording.appendChild(el("div", "app-field-hint", "Not back from the converter yet."));

    const warnings = c?.byHand === true ? converterWarnings(c.converter).filter((w) => !w.blocking) : converterWarnings(c?.converter ?? null);
    if (warnings.length > 0) {
      const g = helpName("doc.review.warnings", group("The converter asks you to look at"));
      for (const w of warnings) g.appendChild(el("div", "app-tpl-warn", `${w.message}${w.where !== "" ? ` (${w.where})` : ""}`));
    }

    // ---- what has been said ----
    const kindOf = (k: string) => COMMENT_KINDS.find((x) => x.key === k)?.label ?? "Comment";
    const commentEl = (x: TemplateComment, onRemove?: () => void): HTMLElement => {
      const box = el("div", "app-tpl-comment");
      const first = el("div", "app-tpl-commenthead");
      first.appendChild(el("b", "", kindOf(x.kind)));
      if (x.where !== "") first.appendChild(el("span", "app-field-hint", x.where));
      if (onRemove !== undefined) {
        const off = btn("Remove", "app-link");
        off.addEventListener("click", onRemove);
        first.appendChild(off);
      }
      box.append(first, el("div", "", x.text), el("div", "app-field-hint", `${x.by}${doc.round > 1 ? ` · round ${x.round}` : ""}`));
      if ((x.outcome ?? "") !== "" || (x.note ?? "") !== "") box.appendChild(el("div", "app-field-hint", `Converter: ${[x.outcome, x.note].filter((s) => (s ?? "") !== "").join(" — ").replace(/_/g, " ")}`));
      return box;
    };
    const canDecide = (doc.status === "withOwner" && (o.isController || doc.owners.some((p) => p.email.toLowerCase() === me.email))) || (doc.status === "toCheck" && o.isController);
    const said = canDecide ? doc.comments.filter((x) => x.round < doc.round) : doc.comments;
    if (said.length > 0) {
      const g = group("Comments");
      for (const x of said) g.appendChild(commentEl(x));
    }

    // ---- the foot ----
    const status = el("div", "app-docs-addstatus");
    const say = (text: string, warn = false) => {
      status.textContent = text;
      status.classList.toggle("app-docs-addstatus-warn", warn);
    };
    const hold = (on: boolean) => {
      busy = on;
      for (const b of Array.from(sheet.querySelectorAll<HTMLButtonElement>("button"))) {
        if (on) {
          b.dataset.was = b.disabled ? "1" : "";
          b.disabled = true;
        } else if (b.dataset.was !== undefined) {
          // a button drawn meanwhile keeps the state it was drawn with
          b.disabled = b.dataset.was === "1";
          delete b.dataset.was;
        }
      }
    };
    /** One step at a time, its refusal in words where the button is. */
    const run = async (work: () => Promise<void>): Promise<void> => {
      if (busy) return;
      hold(true);
      try {
        await work();
      } catch (e) {
        hold(false);
        say(errText(e), true);
        return;
      }
      hold(false);
    };

    if (!canDecide) {
      if (doc.status === "rejected" && o.isController) {
        const again = btn("Fixed in Word: check it again", "app-btn app-btn-primary");
        again.addEventListener("click", () =>
          void run(async () => {
            say("Comparing the wording…");
            const d = await checkAgain(task, doc, o);
            docs[at] = d;
            o.onChanged(d);
            busy = false;
            await open();
          })
        );
        // where the document is read is where it is sent back from too:
        // the task's own button was not found (Ben, 2026-12-30)
        const convert = btn("Send back to the converter");
        convert.title = "It goes in a new round of its own, with its comments";
        convert.addEventListener("click", () =>
          void run(async () => {
            say("Writing the round…");
            const [d] = await sendBack(task, [doc], await listTaskDocs(task.no), me);
            busy = false;
            settled(d, "rejected");
          })
        );
        const acts = el("div", "app-tpl-acts");
        acts.append(helpName("doc.review.fixed", again), helpName("doc.review.convert", convert));
        foot.append(acts, status);
      }
      return;
    }
    paintDecision(task, doc, { foot, status, say, run, commentEl });
  };

  const paintDecision = (
    task: TemplateTask,
    doc: TemplateDoc,
    ui: { foot: HTMLElement; status: HTMLElement; say(text: string, warn?: boolean): void; run(work: () => Promise<void>): Promise<void>; commentEl(x: TemplateComment, onRemove?: () => void): HTMLElement }
  ) => {
    const { foot, status, say, run } = ui;
    const forOwner = doc.status === "withOwner";
    const isOwner = doc.owners.some((p) => p.email.toLowerCase() === me.email);
    clear(foot);

    // ---- rejecting: what is wrong, one comment at a time ----
    const paintReject = () => {
      clear(foot);
      let mine = doc.comments.filter((x) => x.round === doc.round);
      const older = doc.comments.filter((x) => x.round !== doc.round);
      const list = el("div", "app-tpl-comments");
      const kind = el("select", "app-input") as HTMLSelectElement;
      kind.setAttribute("aria-label", "What kind of problem");
      kind.appendChild(new Option("Problem…", ""));
      for (const k of COMMENT_KINDS) kind.appendChild(new Option(k.label, k.key));
      const where = el("input", "app-input") as HTMLInputElement;
      where.placeholder = "Page, section";
      where.maxLength = 200;
      const text = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
      text.rows = 3;
      text.maxLength = 2000;
      text.placeholder = "What is wrong. To change the wording itself, accept this and start a revision.";
      const add = btn("Add comment");
      const back = btn("Back");
      const send = btn("Reject", "app-btn app-btn-danger");
      const draft = (): TemplateComment => ({ id: nextCommentId(doc.comments.concat(mine)), round: doc.round, kind: kind.value, where: where.value.trim(), text: text.value.trim(), by: me.name, at: new Date().toISOString() });
      const typed = () => kind.value !== "" || where.value.trim() !== "" || text.value.trim() !== "";
      const sync = () => {
        const p = commentProblem(draft());
        add.disabled = p !== "";
        // a comment typed and not added yet goes with the rest
        const why = typed() ? p : mine.length === 0 ? "A comment" : "";
        send.disabled = why !== "";
        send.title = why !== "" ? stillNeeded([why]) : "";
        const n = mine.length + (typed() && p === "" ? 1 : 0);
        send.textContent = n > 1 ? `Reject with ${n} comments` : "Reject";
      };
      const keep = async (nextList: TemplateComment[]) => {
        await saveTemplateDoc(doc.rowId, { comments: [...older, ...nextList] });
        mine = nextList;
        doc.comments = [...older, ...nextList];
        say("");
        paintList();
      };
      const paintList = () => {
        clear(list);
        for (const x of mine) list.appendChild(ui.commentEl(x, () => void run(() => keep(mine.filter((y) => y !== x))).then(sync)));
        sync();
      };
      for (const x of [kind, where, text]) x.addEventListener("input", sync);
      const put = async () => {
        await keep([...mine, draft()]);
        kind.value = where.value = text.value = "";
      };
      add.addEventListener("click", () => void run(put).then(sync));
      back.addEventListener("click", () => paintDecision(task, doc, ui));
      send.addEventListener("click", () =>
        void run(async () => {
          if (typed()) await put();
          say("Rejecting…");
          const d = await rejectDoc(doc, doc.comments, me);
          busy = false;
          settled(d, doc.status);
          if (forOwner) await tellRejected(task, d, me);
        })
      );
      const two = el("div", "app-tpl-two");
      helpName("doc.review.problem", two).append(kind, where);
      const acts = el("div", "app-tpl-acts");
      acts.append(send, add, back);
      foot.append(list, two, text, acts, status);
      paintList();
      kind.focus();
    };

    const reject = btn("Reject…");
    reject.addEventListener("click", paintReject);
    const acts = el("div", "app-tpl-acts");

    if (!forOwner) {
      // ---- a controller, before it goes to the owner ----
      const send = btn("Send to the owner", "app-btn app-btn-primary");
      const why = cannotSend(doc);
      send.disabled = why !== "";
      send.title = why;
      const lib = o.libraries.find((l) => l.listId.toLowerCase() === doc.listId);
      send.addEventListener("click", () =>
        void run(async () => {
          if (lib === undefined) throw new Error("The document's library is not exposed.");
          say("Filling in its header details…");
          const r = await sendToOwner(task, doc, { lib, holding: o.holding, ownerInternal: o.ownerInternal });
          busy = false;
          if (r.note !== "") await promptConfirm({ title: "Sent to the owner", note: r.note, confirmLabel: "Close", hideCancel: true });
          settled(r.doc, "toCheck");
        })
      );
      const again = btn("Check again");
      again.title = "After a change in Word: compare the wording once more";
      again.addEventListener("click", () =>
        void run(async () => {
          say("Comparing the wording…");
          const d = await checkAgain(task, doc, o);
          docs[at] = d;
          o.onChanged(d);
          busy = false;
          await open();
        })
      );
      const out = btn("Remove from task");
      out.addEventListener("click", () => {
        void promptConfirm({ title: `Remove “${doc.name}” from the task?`, note: "It stays on its present template. It can go in another task later.", confirmLabel: "Remove" }).then((ok) => {
          if (ok)
            void run(async () => {
              const d = await removeDoc(doc, `Removed by ${me.name}.`, me.name);
              busy = false;
              settled(d, "toCheck");
            });
        });
      });
      acts.append(helpName("doc.review.send", send), helpName("doc.review.reject", reject), helpName("doc.review.again", again), out);
      foot.append(acts, status);
      return;
    }

    // ---- the owner, or a controller for them ----
    const standIn: BehalfSection | null = isOwner ? null : buildBehalf({ people: doc.owners, onChange: () => sync() });
    const seen = helpName("doc.review.seen", el("label", "app-docs-behalfrow"));
    const tick = el("input", "") as HTMLInputElement;
    tick.type = "checkbox";
    const differs = (doc.check?.diff != null && !saysTheSame(doc.check.diff)) || converterWarnings(doc.check?.converter ?? null).length > 0;
    seen.append(tick, el("span", "", "I have looked at what differs"));
    const note = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
    note.rows = 2;
    note.maxLength = 500;
    note.placeholder = "Comment for the version history (optional)";
    const accept = btn("Accept and publish", "app-btn app-btn-primary");
    const sync = () => {
      const still = [...(standIn !== null && standIn.chosen().length === 0 ? ["On behalf of"] : []), ...(differs && !tick.checked ? ["I have looked at what differs"] : [])];
      accept.disabled = still.length > 0;
      accept.title = stillNeeded(still);
    };
    tick.addEventListener("change", sync);
    accept.addEventListener("click", () =>
      void run(async () => {
        const forWhom = standIn?.chosen() ?? [];
        const r = await publishDoc(doc, { libraries: o.libraries, me, onBehalfOf: forWhom.map((p) => p.name.trim() || p.email), note: note.value, onStep: (t) => say(t) });
        const more: string[] = r.words !== "" ? [r.words] : [];
        let saved = 0;
        if (r.label !== "" && standIn !== null && standIn.waiting() > 0) {
          say("Saving the evidence…");
          const s = await standIn.save({ uid: doc.uid, label: r.label, caption: behalfBase("Moved to a new template", me.name, forWhom), whoId: currentViewer()?.objectId ?? "", who: me.name });
          saved = s.saved;
          if (s.failed.length > 0) more.push(`The evidence was not saved: ${s.failed.join("; ")}. Attach it to the document instead.`);
        }
        busy = false;
        if (more.length > 0) await promptConfirm({ title: r.ok ? `Published as version ${r.label}` : "Not published", note: more.join(" "), confirmLabel: "Close", hideCancel: true });
        settled(r.doc, "withOwner");
        if (r.ok && forWhom.length > 0) await tellStoodInFor(task, r.doc, forWhom, me, saved);
      })
    );
    if (standIn !== null) foot.append(...standIn.els);
    if (differs) foot.appendChild(seen);
    acts.append(helpName("doc.review.accept", accept), helpName("doc.review.reject", reject));
    foot.append(note, acts, status);
    sync();
  };

  void open();
}
