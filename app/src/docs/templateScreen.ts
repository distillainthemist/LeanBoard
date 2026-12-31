// Moving approved documents to a new template: the controller's two
// screens (Ben, 2026-12-30). "New template task" picks the template and
// the documents the register's filters match; the task screen shows where
// each document stands and does what is a controller's to do. Looking at
// one document is templateReview.ts; the work is templateRun.ts.

import { clear, el } from "../../../shared/ui/dom";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import DOC_SHAPES from "../help/shapes/doc.generated.json";
import { helpId, helpPopup, helpPut } from "../../../shared/ui/helpName";
import { openDialog } from "../../../shared/ui/dialog";
import { markDialog, trapFocus } from "../../../shared/ui/focusTrap";
import { statusChip as tonePill } from "../../../shared/ui/format";
import { renderKebab } from "../../../shared/ui/menu";
import { promptConfirm } from "../prompts";
import { currentViewer } from "../runtime";
import { columnsToHold } from "./columnSnapshot";
import { renderListPage } from "./data";
import type { DocLibrary } from "./docsStore";
import { loadLibraryFields } from "./libraryFields";
import { spErrorText } from "./model";
import { accessOnlyOf } from "./publishRead";
import { DocRow, VERSION_FIELD, buildRenderViewXml, formatWhen } from "./rows";
import { TaskAction, taskGroupHeader, taskRowEl } from "./taskRows";
import { converterWarnings } from "./templateContract";
import { cannotEnd, cannotSend, checkAgain, discardSetUp, endTask, lookForResults, removeDoc, sendBack, sendToOwner, setUpTask, settlePublish } from "./templateRun";
import { templateColumns } from "./templateStamp";
import { getTemplateTask, listActiveDocs, listTaskDocs } from "./templateStore";
import { DOC_WORDS, Named, REVISION_WORDS, TASK_CAP, TemplateDoc, TemplateRef, TemplateTask, countWords, isActive, notEligible, publishStalled, templateState } from "./templateTaskModel";
import { diffWords, saysTheSame } from "./wordingCheck";

/** What the register knows and these screens need. */
export interface TemplateCtx {
  site: string;
  /** Every library the person is shown. */
  libraries: DocLibrary[];
  holding: DocLibrary;
  ownerInternal: string;
  docTypeInternal: string;
  isController: boolean;
  /** Something changed: the counts are read again. */
  onChanged(): void;
}

const me = (): Named => ({ name: currentViewer()?.name ?? "", email: (currentViewer()?.email ?? "").toLowerCase() });
const errText = (e: unknown): string => spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 500);
const btn = (text: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, text) as HTMLButtonElement;
  b.type = "button";
  return b;
};
const libName = (l: DocLibrary): string => l.config.title || l.name;
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

/** The templates there are now, with their published version. One whose
 *  next version is still a draft is offered at none. */
export async function readTemplates(site: string, libraries: DocLibrary[]): Promise<{ ref: TemplateRef; url: string; library: string; draft: boolean }[]> {
  const out: { ref: TemplateRef; url: string; library: string; draft: boolean }[] = [];
  for (const lib of libraries.filter((l) => l.libType === "template")) {
    for (let next = ""; ; ) {
      const page = await renderListPage(site, lib.listId, buildRenderViewXml({ scope: "recursive", sortName: true, asc: true, fields: [VERSION_FIELD], rowLimit: 100 }), next);
      if (page.error !== "") throw new Error(`The templates could not be read: ${spErrorText(page.error)}`);
      for (const r of page.rows) {
        if (r.ext !== "docx") continue;
        const version = (r.values[VERSION_FIELD] ?? "").trim();
        out.push({ ref: { uid: r.uniqueId, itemId: r.id, name: r.name.replace(/\.docx$/i, ""), version }, url: r.serverUrl, library: libName(lib), draft: !/\.0$/.test(version) });
      }
      next = page.next;
      if (next === "") break;
    }
  }
  return out;
}

helpShapes(DOC_SHAPES);

// ---- a new task -----------------------------------------------------------------

export interface NewTaskOpts extends TemplateCtx {
  host: HTMLElement;
  /** Every document the register's filters match, with these columns. */
  gather(fields: string[], cap: number, onCount: (n: number) => void): Promise<{ rows: { row: DocRow; lib: DocLibrary }[]; capped: boolean; error: string }>;
  /** The lifecycle stage's key, "" where the site maps none. */
  stageOf(row: DocRow): string;
  otherSite(row: DocRow): boolean;
}
const READ_CAP = 1000;

export function openNewTemplateTask(o: NewTaskOpts): void {
  type Row = { row: DocRow; lib: DocLibrary; why: string };
  let running = false;
  let rows: Row[] = [];
  let templates: Awaited<ReturnType<typeof readTemplates>> = [];
  const ticked = new Set<Row>();

  const dlg = openDialog({
    host: o.host,
    title: "Move to a new template",
    help: helpPopup("doc.newtemplate"),
    maxWidth: 860,
    buttons: [
      { label: "Close", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
      { label: "Create task", kind: "primary", onClick: () => void create() },
    ],
  });
  dlg.body.classList.add("app-bulk-body");
  const go = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
  const cancel = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement;

  const pick = el("select", "app-input") as HTMLSelectElement;
  pick.appendChild(new Option("Loading templates…", ""));
  pick.disabled = true;
  const name = el("input", "app-input") as HTMLInputElement;
  name.maxLength = 150;
  name.placeholder = "The template's name";
  const words = el("input", "app-input") as HTMLInputElement;
  words.maxLength = 150;
  words.placeholder = "e.g. New template";
  const field = (label: string, control: HTMLElement, title = ""): HTMLElement => {
    const f = el("label", "app-tpl-field");
    f.title = title;
    f.append(el("span", "app-field-label", label), control);
    return f;
  };
  const top = el("div", "app-tpl-fields");
  top.append(
    helpName("doc.newtemplate.template", field("Template", pick)),
    field("Task name (optional)", name),
    helpName("doc.newtemplate.words", field("Words in DMS Version (optional)", words, "Every document in the task shows them after its new number: 4.0 (New template)"))
  );
  const lacks = helpName("doc.newtemplate.lacks", el("div", "app-docs-unseen"));
  lacks.style.display = "none";
  const tally = el("div", "app-bulk-tally");
  const list = el("div", "app-bulk-list");
  const status = el("div", "app-docs-addstatus");
  dlg.body.append(top, lacks, tally, list, status);
  const say = (text: string, warn = false) => {
    status.textContent = text;
    status.classList.toggle("app-docs-addstatus-warn", warn);
  };

  const chosen = () => templates.find((t) => t.ref.uid === pick.value);
  const sync = () => {
    const n = ticked.size;
    go.disabled = running || chosen() === undefined || n === 0 || n > TASK_CAP;
    go.title = running ? "" : chosen() === undefined ? "Choose a template" : n === 0 ? "Tick a document" : n > TASK_CAP ? `No more than ${TASK_CAP} documents in one task` : "";
    go.textContent = n > 0 ? `Create task with ${plural(n, "document")}` : "Create task";
    const can = rows.filter((r) => r.why === "").length;
    tally.textContent = rows.length === 0 ? "" : `${n} of ${can} ticked${n > TASK_CAP ? `. ${TASK_CAP} at most in one task` : can > TASK_CAP ? `. A task takes ${TASK_CAP}; make another for the rest` : ""}`;
  };

  const stampOf = (r: Row) => {
    const c = templateColumns(r.lib.config.columns);
    const v = (i: string) => (i === "" ? "" : (r.row.values[i] ?? ""));
    return { id: v(c.id), name: v(c.name), version: v(c.version) };
  };
  const rowEl = (r: Row, there: boolean): HTMLElement => {
    const line = el("label", `app-tpl-pick${r.why !== "" ? " app-bulk-row-skip" : ""}`);
    const tick = el("input", "app-bulk-check") as HTMLInputElement;
    tick.type = "checkbox";
    tick.disabled = r.why !== "";
    tick.checked = ticked.has(r);
    tick.addEventListener("change", () => {
      if (tick.checked) ticked.add(r);
      else ticked.delete(r);
      sync();
    });
    const what = el("div", "app-bulk-what");
    const on = stampOf(r);
    const now = there ? "already on this template" : on.name !== "" ? `on ${on.name}${on.version !== "" ? ` v${on.version}` : ""}` : "";
    what.append(el("div", "app-bulk-name", r.row.name), el("div", "app-bulk-meta", [libName(r.lib), `v${(r.row.values[VERSION_FIELD] ?? "").trim()}`, now].filter((x) => x !== "" && x !== "v").join(" · ")));
    line.append(tick, what, el("div", "app-bulk-note", r.why));
    return r.why === "" ? helpName("doc.newtemplate.row", line) : line;
  };
  /** Ticked to begin with: what can go and is not there already, the
   *  first of them where they are too many for one task. */
  const paint = () => {
    const t = chosen();
    const there = (r: Row) => t !== undefined && templateState(stampOf(r), [t.ref]) === "current";
    ticked.clear();
    for (const r of rows) if (r.why === "" && !there(r) && ticked.size < TASK_CAP) ticked.add(r);
    clear(list);
    const can = rows.filter((r) => r.why === "");
    for (const r of [...can.filter((x) => !there(x)), ...can.filter(there)]) list.appendChild(rowEl(r, there(r)));
    const not = rows.filter((r) => r.why !== "");
    if (not.length > 0) {
      const d = helpName("doc.newtemplate.skipped", el("details", "app-bulk-skipped"));
      d.append(el("summary", "", `Cannot be moved now (${not.length})`), ...not.map((r) => rowEl(r, false)));
      list.appendChild(d);
    }
    sync();
  };
  pick.addEventListener("change", () => {
    name.placeholder = chosen() === undefined ? "The template's name" : `${chosen()?.ref.name} v${chosen()?.ref.version}`;
    paint();
  });

  void (async () => {
    sync();
    say("Reading the documents the filters match…");
    try {
      const cols = [...new Set(o.libraries.flatMap((l) => Object.values(templateColumns(l.config.columns))))].filter((c) => c !== "");
      const [got, tpl, active, there] = await Promise.all([
        o.gather(["CheckoutUser", VERSION_FIELD, ...cols], READ_CAP, (n) => say(`Reading the documents the filters match… ${n}`)),
        readTemplates(o.site, o.libraries),
        listActiveDocs(o.site),
        loadLibraryFields(o.site, o.holding.listId),
      ]);
      if (!dlg.root.isConnected) return;
      if (got.error !== "") throw new Error(got.error);
      templates = tpl;
      const inTask = new Map(active.map((d) => [d.uid, d.taskNo]));
      rows = got.rows.map(({ row, lib }) => ({
        row,
        lib,
        why: notEligible({ ext: row.ext, stage: o.stageOf(row), version: row.values[VERSION_FIELD] ?? "", checkedOutTo: row.checkoutName ?? "", otherSite: o.otherSite(row), inTask: inTask.get(row.uniqueId) ?? "" }),
      }));
      // "in revision" by its number alone: where only who may edit it has
      // changed since it was published, there is no revision
      const minor = rows.filter((r) => r.why === REVISION_WORDS).map((r) => ({ r, listId: r.row.listId, itemId: r.row.id }));
      if (minor.length > 0) for (const x of await accessOnlyOf(o.site, minor)) x.r.why = "";
      if (!dlg.root.isConnected) return;
      clear(pick);
      pick.appendChild(new Option(tpl.length === 0 ? "No Word templates in the template library" : "Choose a template…", ""));
      for (const t of tpl) {
        const op = new Option(`${t.ref.name}${t.ref.version !== "" ? ` · v${t.ref.version}` : ""}${t.draft ? " (publish it first)" : ""}`, t.ref.uid);
        op.disabled = t.draft;
        pick.appendChild(op);
      }
      pick.disabled = tpl.length === 0;
      // a header can only show what the waiting file's library can hold
      if (there.ok) {
        const has = new Set(there.fields.map((f) => f.internal));
        const missing = new Set<string>();
        for (const lib of new Set(rows.map((r) => r.lib))) {
          const f = await loadLibraryFields(o.site, lib.listId);
          for (const x of columnsToHold(f.fields, lib.config.columns.map((c) => c.internal))) if (!has.has(x.internal)) missing.add(x.title);
        }
        if (missing.size > 0) {
          lacks.textContent = `${libName(o.holding)} has no column for ${[...missing].join(", ")}. A waiting file's header stays blank there until the column is added.`;
          lacks.style.display = "";
        }
      }
      say(got.capped ? `Only the first ${READ_CAP} documents are listed. Narrow the filters to reach the others.` : rows.length === 0 ? "The filters match no approved standards." : "", got.capped);
      paint();
    } catch (e) {
      say(`The documents could not be read: ${errText(e)}`, true);
    }
  })();

  const create = async (): Promise<void> => {
    const t = chosen();
    if (running || t === undefined || ticked.size === 0) return;
    running = true;
    cancel.disabled = true;
    for (const x of [pick, name, words]) x.disabled = true;
    for (const x of Array.from(list.querySelectorAll("input"))) x.disabled = true;
    sync();
    say("Making the task…");
    try {
      const r = await setUpTask({
        site: o.site,
        holding: o.holding,
        libraries: o.libraries,
        template: t.ref,
        templateUrl: t.url,
        docTypeInternal: o.docTypeInternal,
        name: name.value,
        words: words.value,
        docs: rows.filter((x) => ticked.has(x)).map(({ row }) => ({ listId: row.listId, itemId: row.id, uid: row.uniqueId, name: row.name, serverUrl: row.serverUrl, version: (row.values[VERSION_FIELD] ?? "").trim() })),
        me: me(),
        onStep: (done, of, what) => say(`${what}: ${done} of ${of}`),
      });
      dlg.close();
      o.onChanged();
      openTemplateTask(o, r.task, { leftOut: r.leftOut.length > 0 ? ` ${plural(r.leftOut.length, "document")} left out. ${r.leftOut.map((l) => `${l.name}: ${l.why}`).join("; ")}` : "" });
    } catch (e) {
      running = false;
      cancel.disabled = false;
      for (const x of [pick, name, words]) x.disabled = false;
      paint();
      say(`The task was not made, and nothing was sent. ${errText(e)}`, true);
    }
  };
}

// ---- one task ---------------------------------------------------------------------

const GROUPS: { title: string; of: TemplateDoc["status"][]; fold?: boolean }[] = [
  { title: "Not published", of: ["failed"] },
  { title: "To check", of: ["toCheck"] },
  { title: "Rejected", of: ["rejected"] },
  { title: "With their owners", of: ["withOwner", "publishing"] },
  { title: "With the converter", of: ["converting"] },
  { title: "Published", of: ["published"], fold: true },
  { title: "Removed", of: ["removed"], fold: true },
];
/** Checked, the same wording, nothing the converter wants looked at. */
const clean = (d: TemplateDoc): boolean => d.status === "toCheck" && cannotSend(d) === "" && d.check?.diff != null && saysTheSame(d.check.diff) && converterWarnings(d.check.converter).length === 0;

/** `made`: the task has just been set up; what was left out of it. */
export function openTemplateTask(ctx: TemplateCtx, given: TemplateTask, made?: { leftOut: string }): void {
  let task = given;
  let docs: TemplateDoc[] = [];
  let busy = false;
  let dead = false;
  /** Rejected ones that go back in the next round; all, to begin with. */
  const keepBack = new Set<string>();
  /** With the converter, but a Word file lies there with no result: of
   *  one ROUND, so a document sent back starts clean. */
  let alone = new Set<string>();
  const roundOf = (d: TemplateDoc) => `${d.rowId}/${d.round}`;

  const scrim = el("div", "app-docs-scrim app-docs-scrim-right");
  const sheet = el("div", "app-docs-dialog app-docs-viewer app-tpl-task");
  markDialog(sheet, `Template task ${task.no}`);
  scrim.appendChild(sheet);
  document.body.appendChild(scrim);
  const untrap = trapFocus(sheet);
  const close = () => {
    if (busy) return;
    dead = true;
    untrap();
    scrim.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && document.querySelector(".app-tpl-review, .app-modal-overlay, .ltk-dialog-overlay") === null) close();
  };
  document.addEventListener("keydown", onKey);

  const head = el("div", "app-docs-viewhead");
  const titles = el("div", "app-docs-viewtitle");
  const titleRow = el("div", "app-ing-titlerow");
  const meta = el("div", "app-ing-meta");
  titles.append(titleRow, meta);
  const menuAt = el("div", "app-tpl-menu");
  const closeBtn = btn("✕", "app-btn app-docs-viewclose");
  closeBtn.title = "Close this window. The task stays open";
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.addEventListener("click", close);
  head.append(titles, menuAt, helpButton("doc.templatetask", sheet), closeBtn);
  const bar = el("div", "app-tpl-bar");
  const status = el("div", "app-docs-addstatus");
  const tellAt = el("div");
  const body = el("div", "app-tpl-body");
  sheet.append(head, bar, status, tellAt, body);
  const say = (text: string, warn = false) => {
    status.textContent = text;
    status.classList.toggle("app-docs-addstatus-warn", warn);
  };

  const put = (d: TemplateDoc) => {
    docs = docs.map((x) => (x.rowId === d.rowId ? d : x));
  };
  /** One step at a time; what it did, or why not, is said under the
   *  buttons, and the rows are read again. */
  const run = async (what: string, work: () => Promise<string>): Promise<void> => {
    if (busy) return;
    busy = true;
    paint();
    say(what);
    let line = "";
    let warn = false;
    try {
      line = await work();
    } catch (e) {
      line = errText(e);
      warn = true;
    }
    busy = false;
    if (dead) return;
    await reload().catch(() => undefined);
    say(line, warn);
    ctx.onChanged();
  };
  const reload = async (): Promise<void> => {
    const [t, d] = await Promise.all([getTemplateTask(task.no), listTaskDocs(task.no)]);
    if (t !== null) task = t;
    docs = d;
    if (!dead) paint();
  };

  /** `pressed`: somebody asked. A Word file with no result beside it may
   *  still be on its way, so it is checked only on their word, all of
   *  them in one answer (Ben, 2026-12-30). */
  const look = async (pressed: boolean): Promise<void> => {
    await run("Reading the task's folder…", async () => {
      const before = docs.filter((d) => d.status === "converting").length;
      const r = await lookForResults(task, docs, ctx, (done, of) => say(`Comparing the wording: ${done} of ${of}`));
      docs = r.docs;
      alone = new Set(docs.filter((d) => r.alone.includes(d.rowId)).map(roundOf));
      if (before === 0) return "";
      return r.arrived > 0 ? `${plural(r.arrived, "document")} back from the converter.` : `Nothing new from the converter. ${plural(before, "document")} still with it.`;
    });
    if (!pressed || dead) return;
    const list = docs.filter((d) => d.status === "converting" && alone.has(roundOf(d)));
    if (list.length === 0) return;
    const ok = await promptConfirm({
      title: `Check ${plural(list.length, "file")} with no result?`,
      note: `${list.length === 1 ? "A Word file is" : `${list.length} Word files are`} in the folder with no result from the converter. Check ${list.length === 1 ? "it" : "them"} if you made ${list.length === 1 ? "it" : "them"} yourself. If the converter is still working, wait for it.`,
      confirmLabel: list.length === 1 ? "Check it" : `Check all ${list.length}`,
    });
    if (!ok || dead) return;
    await run("Comparing the wording…", async () => {
      const wrong: string[] = [];
      for (const [i, d] of list.entries()) {
        say(`Comparing the wording: ${i} of ${list.length}`);
        await checkAgain(task, d, ctx).catch((e: unknown) => wrong.push(`${d.name}: ${errText(e)}`));
      }
      if (wrong.length > 0) throw new Error(`${list.length - wrong.length} checked. Not checked: ${wrong.join(" ")}`);
      return `${plural(list.length, "document")} checked.`;
    });
  };

  const offerOwners = (sent: TemplateDoc[]) => {
    if (sent.length === 0) return;
    void Promise.all([import("../tell"), import("./templateTell")]).then(([{ tellChoice }, { byOwner, tellOwners }]) => {
      const mine = me();
      const others = sent.map((d) => ({ ...d, owners: d.owners.filter((p) => p.email.toLowerCase() !== mine.email) }));
      const count = byOwner(others).length;
      if (count === 0 || dead) return;
      clear(tellAt);
      const box = el("div", "app-tpl-tell");
      box.append(el("span", "", count === 1 ? "Tell the owner?" : `Tell the ${count} owners?`), tellChoice({ count, send: (kind) => tellOwners(task, others, mine.name, kind), onDone: () => clear(tellAt) }));
      tellAt.appendChild(box);
    });
  };
  const sendAll = (list: TemplateDoc[]) =>
    run("Sending to their owners…", async () => {
      const sent: TemplateDoc[] = [];
      const wrong: string[] = [];
      for (const [i, d] of list.entries()) {
        say(`Sending to their owners: ${i} of ${list.length}`);
        const lib = ctx.libraries.find((l) => l.listId.toLowerCase() === d.listId);
        try {
          if (lib === undefined) throw new Error("its library is not exposed");
          const r = await sendToOwner(task, d, { lib, holding: ctx.holding, ownerInternal: ctx.ownerInternal });
          sent.push(r.doc);
          if (r.note !== "") wrong.push(`${d.name}: ${r.note}`);
        } catch (e) {
          wrong.push(`${d.name}: not sent. ${errText(e)}`);
        }
      }
      offerOwners(sent);
      if (wrong.length > 0) throw new Error(`${sent.length} sent. ${wrong.join(" ")}`);
      return `${plural(sent.length, "document")} sent to ${sent.length === 1 ? "its owner" : "their owners"}.`;
    });

  const review = (list: TemplateDoc[], d: TemplateDoc) => {
    const sent: TemplateDoc[] = [];
    void import("./templateReview").then(({ openTemplateReview }) =>
      openTemplateReview({
        docs: list,
        at: Math.max(0, list.findIndex((x) => x.rowId === d.rowId)),
        libraries: ctx.libraries,
        holding: ctx.holding,
        ownerInternal: ctx.ownerInternal,
        isController: ctx.isController,
        onChanged: (x) => {
          if (x.status === "withOwner" && docs.find((y) => y.rowId === x.rowId)?.status === "toCheck") sent.push(x);
          put(x);
          paint();
          ctx.onChanged();
        },
        onClosed: () => {
          void reload().catch(() => undefined);
          offerOwners(sent);
        },
      })
    );
  };

  const metaOf = (d: TemplateDoc): string => {
    if (d.reason !== "" && d.status !== "published") return d.reason;
    switch (d.status) {
      case "toCheck":
        return d.check === null ? "" : cannotSend(d) || [d.check.diff !== null ? diffWords(d.check.diff) : "", converterWarnings(d.check.converter).length > 0 ? `${converterWarnings(d.check.converter).length} for you to look at` : ""].filter((x) => x !== "").join(" · ");
      case "withOwner":
        return d.owners.map((p) => p.name || p.email).join(", ");
      case "rejected":
        return [d.decision?.by ?? "", d.comments.filter((c) => c.round === d.round).map((c) => c.text).join(" · ").slice(0, 160)].filter((x) => x !== "").join(": ");
      case "converting":
        return [d.key, d.round > 1 ? `Round ${d.round}` : "", alone.has(roundOf(d)) ? "Its Word file is there, with no result from the converter" : ""].filter((x) => x !== "").join(" · ");
      case "published":
        return [`v${d.publishedVersion}`, d.decision !== null ? `accepted by ${d.decision.by}${d.decision.onBehalfOf.length > 0 ? ` on behalf of ${d.decision.onBehalfOf.join(", ")}` : ""}` : "", d.reason].filter((x) => x !== "" && x !== "v").join(" · ");
      default:
        return "";
    }
  };
  const actionsOf = (d: TemplateDoc): TaskAction[] => {
    if (task.status !== "open" || busy) return [];
    if (d.status === "rejected") return [{ label: "Fixed in Word: check it again", onClick: () => void run("Comparing the wording…", async () => { await checkAgain(task, d, ctx); return `${d.name} is checked again.`; }) }];
    if (d.status === "converting" && alone.has(roundOf(d))) return [{ label: "Check its file", onClick: () => void run("Comparing the wording…", async () => { await checkAgain(task, d, ctx); return `${d.name} is checked.`; }) }];
    if (d.status === "failed" || publishStalled(d, Date.now()))
      return [{ label: d.status === "failed" ? "Publish again" : "Finish publishing", primary: true, onClick: () => void run("Publishing…", async () => { const r = await settlePublish(d, me()); if (!r.ok) throw new Error(r.words); return `${d.name} is published as version ${r.label}.`; }) }];
    return [];
  };

  const askToEnd = async (): Promise<void> => {
    const why = cannotEnd(docs);
    if (why !== "") return say(why, true);
    const left = docs.filter(isActive);
    const half = left.filter((d) => d.status === "failed").length;
    const ok = await promptConfirm({
      title: `End the task “${task.name}”?`,
      note: [
        left.length > half ? `${plural(left.length - half, "document")} not published ${left.length - half === 1 ? "stays" : "stay"} on the present template.` : "",
        half > 0 ? `${plural(half, "document")} ${half === 1 ? "is" : "are"} checked in but not published to readers: publish ${half === 1 ? "it" : "them"} from here first, or from the register afterwards.` : "",
        `The folder ${task.no}, with the copies and the converter's files, goes to SharePoint's recycle bin. Published documents stay as they are, and the task keeps its history.`,
      ].filter((x) => x !== "").join(" "),
      confirmLabel: "End task",
      danger: left.length > 0,
    });
    if (ok && !dead) await run("Ending the task…", async () => { await endTask(task.no, me()); return "The task is ended."; });
  };

  const paint = () => {
    const at = body.scrollTop;
    clear(titleRow);
    const chip = { preparing: ["◌ Not finished", "amber"], open: [docs.length > 0 && !docs.some(isActive) ? "◐ Ready to end" : "● Open", "amber"], closed: ["✓ Ended", "green"], cancelled: ["Cancelled", "neutral"] } as const;
    titleRow.append(el("div", "app-docs-viewdocname", task.name), tonePill(chip[task.status][0], chip[task.status][1]));
    meta.textContent = [task.no, `to ${task.template.name} v${task.template.version}`, `made by ${task.createdByName || task.createdByEmail} ${formatWhen(task.createdAt)}`, countWords(docs)].filter((x) => x !== "").join(" · ");
    clear(bar);
    clear(menuAt);
    const active = docs.filter(isActive);
    if (task.status === "open") {
      const ready = docs.filter(clean);
      const back = docs.filter((d) => d.status === "rejected" && !keepBack.has(d.rowId));
      const withIt = docs.some((d) => d.status === "converting");
      const add = (help: string, label: string, primary: boolean, onClick: () => void, title = "") => {
        const b = helpPut(help, btn(label, primary ? "app-btn app-btn-primary" : "app-btn"));
        b.disabled = busy;
        b.title = title;
        b.addEventListener("click", onClick);
        bar.appendChild(b);
      };
      if (ready.length > 0) add(helpId("doc.templatetask.send"), ready.length === 1 ? "Send 1 to its owner" : `Send ${ready.length} to their owners`, true, () => void sendAll(ready), "The ones whose wording is the same, with nothing to look at. Open the others one by one");
      if (back.length > 0)
        add(helpId("doc.templatetask.back"), `Send ${back.length} back to the converter`, ready.length === 0, () => {
          void promptConfirm({ title: `Send ${plural(back.length, "document")} back to the converter?`, note: "They go in a new round with their comments. Untick any you are fixing in Word yourself.", confirmLabel: "Send back" }).then((ok) => {
            if (ok) void run("Writing the round…", async () => { await sendBack(task, back, docs, me()); return `${plural(back.length, "document")} sent back.`; });
          });
        });
      if (withIt) add(helpId("doc.templatetask.check"), "Check for results", ready.length === 0 && back.length === 0, () => void look(true));
    }
    const link = el("a", "app-btn", "Open the task's folder ↗") as HTMLAnchorElement;
    link.href = `${new URL(task.site).origin}${encodeURI(task.folder)}`;
    link.target = "_blank";
    link.rel = "noopener";
    if (task.status === "open") {
      bar.appendChild(link);
      // a button on show, the main one once nothing is left to do
      const end = btn("End task…", active.length === 0 ? "app-btn app-btn-primary" : "app-btn");
      end.disabled = busy;
      end.title = "The folder goes to the recycle bin, and the task keeps its history";
      end.addEventListener("click", () => void askToEnd());
      bar.appendChild(helpName("doc.templatetask.end", end));
    }

    const items: { label: string; onClick: () => void }[] = [];
    if (task.log.length > 0) items.push({ label: "History", onClick: () => showLog() });
    if (items.length > 0 && !busy) renderKebab(menuAt, items);

    clear(body);
    if (task.status === "preparing") {
      body.appendChild(el("div", "app-docs-unseen", "Setting this task up was never finished, so nothing was sent to the converter."));
      const drop = btn("Discard it", "app-btn app-btn-danger");
      drop.disabled = busy;
      drop.addEventListener("click", () => {
        busy = true;
        paint();
        void discardSetUp(task, docs).then(
          () => {
            busy = false;
            close();
            ctx.onChanged();
          },
          (e: unknown) => {
            busy = false;
            paint();
            say(errText(e), true);
          }
        );
      });
      body.appendChild(drop);
      return;
    }
    for (const g of GROUPS) {
      const list = docs.filter((d) => g.of.includes(d.status));
      if (list.length === 0) continue;
      const into = g.fold === true && active.length > 0 ? el("details", "app-tpl-fold") : el("div");
      if (into instanceof HTMLDetailsElement) into.appendChild(el("summary", "app-docs-tasksgroup", `${g.title} (${list.length})`));
      else into.appendChild(taskGroupHeader(g.title, list.length));
      for (const d of list) {
        const w = DOC_WORDS[d.status];
        const line = helpName("doc.templatetask.row", taskRowEl({ pill: tonePill(w.label, w.tone), name: d.name, meta: metaOf(d), onOpen: () => review(list, d), actions: actionsOf(d) }));
        if (d.status === "rejected" && task.status === "open") {
          const tick = el("input", "") as HTMLInputElement;
          tick.type = "checkbox";
          tick.checked = !keepBack.has(d.rowId);
          tick.disabled = busy;
          tick.title = "Send it back to the converter in the next round";
          tick.setAttribute("aria-label", `Send ${d.name} back to the converter`);
          tick.addEventListener("click", (e) => e.stopPropagation());
          tick.addEventListener("change", () => {
            if (tick.checked) keepBack.delete(d.rowId);
            else keepBack.add(d.rowId);
            paint();
          });
          line.prepend(helpName("doc.templatetask.row.tick", tick));
        }
        into.appendChild(line);
      }
      body.appendChild(into);
    }
    body.scrollTop = at;
  };

  const showLog = () => {
    const host = el("div", "app-dlghost");
    document.body.appendChild(host);
    const dlg = openDialog({ host, title: `${task.no}: history`, maxWidth: 560, buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }], onClose: () => host.remove() });
    for (const l of [...task.log].reverse()) dlg.body.appendChild(el("div", "app-tpl-log", `${formatWhen(l.at)} · ${l.by !== "" ? `${l.by}: ` : ""}${l.what}`));
  };

  meta.textContent = "Loading…";
  titleRow.appendChild(el("div", "app-docs-viewdocname", task.name));
  void reload().then(
    async () => {
      if (dead) return;
      // opening the task is the look: nothing runs in the background
      if (made !== undefined) say(`${plural(docs.length, "document")} copied to ${task.no}. Give the converter that folder.${made.leftOut}`, made.leftOut !== "");
      else if (task.status === "open" && docs.some((d) => d.status === "converting")) await look(false);
    },
    (e: unknown) => {
      meta.textContent = `The task could not be read: ${errText(e)}`;
    }
  );
}

/** A document's row action from outside: taken out because somebody
 *  started a revision of it. */
export async function leaveForRevision(doc: TemplateDoc): Promise<void> {
  await removeDoc(doc, `${me().name || "Somebody"} started a revision.`, me().name);
}
