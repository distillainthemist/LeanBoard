// Rename, and the correction of the effective date — two commands in a
// document's menu for document controllers (2026-11-27, R4 of the
// 2026-11-25 round, report 28). The rules and the history's words are
// controllerCmdsModel.ts (pure, tested); this file is the two dialogs
// and their writes.
//
// RENAME is a move onto the new name in the same folder — the road the
// ingestion grid renames by, and measured against the controlled
// library on 2026-10-08 (sharepoint-writes.md: a move carries the
// item, its versions and its approval). The item, its id and the app's
// links are untouched. A bracket then records it: check out, the
// Title and Prior names where they apply, a minor check-in with the
// comment, and a publish when the document is reader-facing. If the
// bracket is refused the rename has still happened, and the dialog
// says so.
//
// THE DATE is written the way Approve stamps it (the forms engine, in
// the site's own date format), inside the same bracket.

import { publishAgainBlock } from "./publishAgain";
import { READER_FACING_STAGES } from "./publishState";
import { publishForReaders } from "./publishStep";
import { DocAsk, OfferedDoc, stillAsOffered } from "./liveCheck";
import { LiveDoc, NOT_READ_WORDS } from "./liveCheckModel";
import { lookUntil, timed } from "./late";
import { clear, el } from "../../../shared/ui/dom";
import { openDialog } from "../../../shared/ui/dialog";
import { requiredMark, stillNeeded } from "./fieldEditors";
import { LifecycleStage, formatDateForLocale, spErrorText, todayYmd, validateItemErrors } from "./model";
import { DocRow } from "./rows";
import { newBracket, refused, takeCheckOut } from "./bracket";
import { checkInStamped } from "./versionStamp";
import { fetchFileByUid, fetchListItem, fetchRegionalSettings, moveFileByPath, validateUpdateListItem } from "./sp";
import { dateComment, dateOutcome, dateProblem, dayWords, priorNamesAfter, renameComment, renameProblem, splitName } from "./controllerCmdsModel";

const dirOf = (serverUrl: string): string => serverUrl.slice(0, Math.max(0, serverUrl.lastIndexOf("/")));

/** The bracket both commands end in: check out, write, check in with
 *  the comment, publish when reader-facing. `error` "" = landed;
 *  `pub` = what readers have, where that is not this version. */
async function recordVersion(o: {
  ask: DocAsk;
  serverUrl: string;
  formValues: { FieldName: string; FieldValue: string }[];
  comment: string;
  /** The reason the person typed, for the version's stamp. */
  words: string;
  publishes: boolean;
  say: (text: string) => void;
  /** The dialog is up, and nothing runs in it. */
  idle: () => boolean;
}): Promise<{ error: string; unsure: boolean; pub: { words: string; reason: string } }> {
  const { site, listId, itemId } = o.ask;
  const b = newBracket(site, o.serverUrl);
  const none = { words: "", reason: "" };
  const no = async (...a: [string, string, boolean?, (true | "notLanded" | "unsure")?]) => ({ error: await refused(b, ...a), unsure: b.unsure, pub: none });
  o.say("Taking the check-out…");
  const out = await takeCheckOut(b, { ask: o.ask, held: false, idle: o.idle, say: o.say });
  if (!out.ok) return no("Could not check out", out.why, false, out.late);
  if (o.formValues.length > 0) {
    o.say("Writing…");
    const res = await timed(validateUpdateListItem(site, listId, itemId, o.formValues, false), "The write");
    const errs = validateItemErrors(res.data);
    if (!res.ok || errs.length > 0) return no("The write was refused", errs.map((x) => `${x.field}: ${x.message}`).join("; ") || res.status, true, res.late);
  }
  o.say("Checking in…");
  const checkIn = (major: boolean) => checkInStamped({ site, listId, itemId, serverUrl: o.serverUrl, comment: o.comment, words: o.words, major, publishes: o.publishes });
  let cin = await checkIn(false);
  if (!cin.ok && /minor/i.test(spErrorText(cin.status))) cin = await checkIn(true);
  if (!cin.ok && (cin.late !== undefined || !/not checked out/i.test(spErrorText(cin.status)))) return no("Check-in was refused", cin.status, true, cin.late);
  b.took = false;
  if (!o.publishes) return { error: "", unsure: false, pub: none };
  o.say("Publishing (content approval)…");
  return { error: "", unsure: false, pub: await publishForReaders({ site, listId, itemId, serverUrl: o.serverUrl, comment: o.comment }) };
}

/** The document as it is now, still what the command was offered on and
 *  free; or the words that stop it. `over`: this dialog is done with. */
async function freeStill(asked: OfferedDoc): Promise<{ live: LiveDoc } | { words: string; over: boolean }> {
  const still = await stillAsOffered(asked);
  if (!still.ok) return { words: still.words, over: still.words !== NOT_READ_WORDS };
  if (still.live.held === false) return { live: still.live };
  asked.refresh();
  return { words: `Nothing was changed. This document is checked out to ${still.live.held === true ? "you" : still.live.holder}. It has to be checked in first.`, over: true };
}

/** A labelled field with the red asterisk every required field wears. */
function field(label: string, control: HTMLElement): HTMLElement {
  const wrap = el("div", "app-docs-addfield");
  const lab = el("div", "app-field-label", label);
  lab.appendChild(requiredMark());
  wrap.append(lab, control);
  return wrap;
}

export interface RenameOpts {
  host: HTMLElement;
  site: string;
  row: DocRow;
  asked: OfferedDoc;
  actor: string;
  /** Is a change at this stage published for readers? */
  publishes: (stage: LifecycleStage | "") => boolean;
  /** The library's Prior names column ("" = it has none), and whether
   *  it is a single line of text (255 characters). */
  priorNames: { internal: string; singleLine: boolean };
  onDone: (newName: string) => void;
}

export function openRename(opts: RenameOpts): void {
  const { site, row } = opts;
  const { stem, ext } = splitName(row.name);
  let running = false;
  let landed = false;
  const dlg = openDialog({
    host: opts.host,
    title: `Rename “${row.name}”`,
    maxWidth: 480,
    buttons: [
      {
        label: "Cancel",
        kind: "secondary",
        onClick: () => {
          if (running) return;
          dlg.close();
          if (landed) opts.onDone(next());
        },
      },
      { label: "Rename", kind: "primary", onClick: () => void go() },
    ],
  });
  const btn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
  const cancel = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement;
  const nameRow = el("div", "app-ctl-namerow");
  const name = el("input", "app-input") as HTMLInputElement;
  name.value = stem;
  name.maxLength = 250;
  nameRow.append(name, el("span", "app-ctl-ext", ext));
  const reason = el("textarea", "app-input") as HTMLTextAreaElement;
  reason.rows = 2;
  const status = el("div", "app-docs-addstatus");
  dlg.body.append(field("New name", nameRow), field("Reason", reason), status);
  const next = () => `${name.value}${ext}`;
  const problem = () => renameProblem(name.value, row.name) || (reason.value.trim() === "" ? stillNeeded(["Reason"]) : "");
  const sync = () => {
    const p = problem();
    btn.disabled = running || p !== "";
    btn.title = p;
  };
  name.addEventListener("input", sync);
  reason.addEventListener("input", sync);
  sync();
  name.select();
  const say = (text: string, warn = false) => {
    status.textContent = text;
    status.classList.toggle("app-docs-addstatus-warn", warn);
  };
  const done = (text: string, warn: boolean) => {
    landed = true;
    running = false;
    say(text, warn);
    btn.style.display = "none";
    cancel.textContent = "Close";
    name.disabled = reason.disabled = true;
  };

  const go = async () => {
    if (running || problem() !== "") return;
    running = true;
    sync();
    say("Looking at the document as it is now…");
    const free = await freeStill(opts.asked);
    if ("words" in free) {
      running = false;
      sync();
      say(free.words, true);
      if (free.over) btn.style.display = "none";
      return;
    }
    const newName = next();
    const origin = new URL(site).origin;
    const newUrl = `${dirOf(row.serverUrl)}/${newName}`;
    // what the item holds now: its Prior names (its Title is written
    // from the new name by the check-in, versionStamp.ts)
    say("Reading the document…");
    const item = await timed(fetchListItem(site, row.listId, row.id), "The read");
    const data = (item.data ?? {}) as Record<string, unknown>;
    const str = (k: string): string => (typeof data[k] === "string" ? (data[k] as string) : "");
    say("Renaming…");
    const mv = await timed(moveFileByPath(site, `${origin}${row.serverUrl}`, `${origin}${newUrl}`), "The rename");
    // no answer in time: what is the document called now?
    const named = async (): Promise<string | null> => (await fetchFileByUid(site, row.uniqueId)).name || null;
    const moved = mv.ok || (mv.late === true && (await lookUntil(async () => ((await named()) === newName ? true : null))) === true);
    if (!moved && mv.late === true) {
      const now = await named().catch(() => null);
      if (now !== row.name) {
        opts.asked.refresh();
        done(`SharePoint did not answer in time, and LeanBoard could not tell whether the document is now “${newName}”. Close this and look at it before you rename it again.`, true);
        return;
      }
    }
    if (!moved) {
      running = false;
      sync();
      const text = spErrorText(mv.status);
      say(mv.late === true ? "Nothing was changed: SharePoint did not answer in time, and the document still has its old name. Try again in a moment." : /already exists/i.test(text) ? `Nothing was changed. “${newName}” is already in this folder.` : `Nothing was changed. The rename was refused: ${text.slice(0, 300)}`, true);
      return;
    }
    const formValues: { FieldName: string; FieldValue: string }[] = [];
    if (opts.priorNames.internal !== "" && item.ok) {
      formValues.push({ FieldName: opts.priorNames.internal, FieldValue: priorNamesAfter(str(opts.priorNames.internal), row.name, opts.priorNames.singleLine ? 255 : 0) });
    }
    const rec = await recordVersion({
      ask: opts.asked,
      serverUrl: newUrl,
      formValues,
      comment: renameComment(row.name, newName, opts.actor, reason.value),
      words: reason.value,
      publishes: opts.publishes(free.live.stage),
      say,
      idle: () => !running && dlg.root.isConnected,
    });
    if (rec.error !== "") {
      done(`Renamed to “${newName}”. The version that records it was not written: ${rec.error}`, true);
      return;
    }
    if (rec.pub.words !== "") {
      done(`Renamed to “${newName}”. ${rec.pub.words}`, true);
      // the file has its NEW address now
      status.insertAdjacentElement("afterend", publishAgainBlock({ site, listId: row.listId, itemId: row.id, serverUrl: newUrl, comment: renameComment(row.name, newName, opts.actor, reason.value) }, rec.pub.reason));
      return;
    }
    dlg.close();
    opts.onDone(newName);
  };
}

export interface CorrectDateOpts {
  host: HTMLElement;
  site: string;
  row: DocRow;
  asked: OfferedDoc;
  actor: string;
  /** The column's own title, as the library shows it. */
  label: string;
  effectiveInternal: string;
  /** "" = the library carries no review date column. */
  reviewInternal: string;
  /** The date it holds now, yyyy-mm-dd ("" = none). */
  presentYmd: string;
  /** The document's cadence in months. */
  months: number;
  onDone: () => void;
}

export function openCorrectDate(opts: CorrectDateOpts): void {
  const { site, row } = opts;
  const today = todayYmd();
  let running = false;
  let landed = false;
  const lower = opts.label.charAt(0).toLowerCase() + opts.label.slice(1);
  const dlg = openDialog({
    host: opts.host,
    title: `Correct ${lower} — ${row.name}`,
    maxWidth: 480,
    buttons: [
      {
        label: "Cancel",
        kind: "secondary",
        onClick: () => {
          if (running) return;
          dlg.close();
          if (landed) opts.onDone();
        },
      },
      { label: "Correct the date", kind: "primary", onClick: () => void go() },
    ],
  });
  const btn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
  const cancel = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement;
  const present = el("div", "app-ctl-present", `${opts.label} now: ${opts.presentYmd !== "" ? dayWords(opts.presentYmd) : "none"}`);
  const date = el("input", "app-input") as HTMLInputElement;
  date.type = "date";
  date.max = today;
  const outcome = el("div", "app-ctl-outcome");
  const reason = el("textarea", "app-input") as HTMLTextAreaElement;
  reason.rows = 2;
  const status = el("div", "app-docs-addstatus");
  dlg.body.append(present, field(`Correct ${lower}`, date), outcome, field("Reason", reason), status);
  const problem = () => dateProblem(date.value, opts.presentYmd, today) || (reason.value.trim() === "" ? stillNeeded(["Reason"]) : "");
  const sync = () => {
    const p = problem();
    btn.disabled = running || p !== "";
    btn.title = p;
    clear(outcome);
    if (opts.reviewInternal === "" || dateProblem(date.value, opts.presentYmd, today) !== "") return;
    const o = dateOutcome(date.value, opts.months, today);
    outcome.appendChild(el("div", "", `Review date will be ${dayWords(o.review)}.`));
    if (o.due) outcome.appendChild(el("div", "app-ctl-due", "That is already past: the document will be due for review at once."));
  };
  date.addEventListener("input", sync);
  reason.addEventListener("input", sync);
  sync();
  const say = (text: string, warn = false) => {
    status.textContent = text;
    status.classList.toggle("app-docs-addstatus-warn", warn);
  };

  const go = async () => {
    if (running || problem() !== "") return;
    running = true;
    sync();
    const ymd = date.value;
    const review = opts.reviewInternal !== "" ? dateOutcome(ymd, opts.months, today).review : "";
    const stop = (words: string, over: boolean) => {
      running = false;
      sync();
      say(words, true);
      if (!over) return;
      btn.style.display = "none";
      cancel.textContent = "Close";
    };
    say("Looking at the document as it is now…");
    const free = await freeStill(opts.asked);
    if ("words" in free) return stop(free.words, free.over);
    say("Reading the site's date format…");
    const regional = await timed(fetchRegionalSettings(site), "The regional settings read");
    // not read is not "American": the day and the month would change places
    if (!regional.ok) return stop("Nothing was changed. The site's date format could not be read. Try again in a moment.", false);
    const localeId = Number(((regional.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0) || 1033;
    const formValues = [{ FieldName: opts.effectiveInternal, FieldValue: formatDateForLocale(ymd, localeId) }];
    if (review !== "") formValues.push({ FieldName: opts.reviewInternal, FieldValue: formatDateForLocale(review, localeId) });
    const rec = await recordVersion({
      ask: opts.asked,
      serverUrl: row.serverUrl,
      formValues,
      comment: dateComment(opts.label, opts.presentYmd, ymd, review, opts.actor, reason.value),
      words: reason.value,
      // only offered on approved, superseded and obsolete documents
      publishes: READER_FACING_STAGES.has(free.live.stage),
      say,
      idle: () => !running && dlg.root.isConnected,
    });
    running = false;
    if (rec.error !== "") {
      stop(rec.error, rec.unsure);
      if (rec.unsure) opts.asked.refresh();
      return;
    }
    if (rec.pub.words !== "") {
      landed = true;
      say(`Corrected. ${rec.pub.words}`, true);
      status.insertAdjacentElement("afterend", publishAgainBlock({ site, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: dateComment(opts.label, opts.presentYmd, ymd, review, opts.actor, reason.value) }, rec.pub.reason));
      btn.style.display = "none";
      cancel.textContent = "Close";
      return;
    }
    dlg.close();
    opts.onDone();
  };
}
