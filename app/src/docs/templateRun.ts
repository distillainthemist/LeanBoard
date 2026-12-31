// Moving approved documents to a new template: the work itself (Ben,
// 2026-12-30). Everything here runs as the signed-in person, a step at a
// time; nothing runs in the background. The states are
// templateTaskModel.ts, the converter's files templateContract.ts, the
// rows templateStore.ts.
//
// Measured before it was built (docs/sharepoint-writes.md, "Another Word
// file's content over a document"): the new file's own values go over
// the document's columns, so every column is held first and put back
// inside the same check-out, and one version comes of it.

import { plainRefusal } from "./bracket";
import { Held, applyWrites, changeLine, changedColumns, columnsToHold, putBack, readColumns } from "./columnSnapshot";
import { renderListPage } from "./data";
import type { DocLibrary } from "./docsStore";
import { readTextFile, readWordBytes, readWordFile } from "./docxFile";
import { readDocx, wordsOf } from "./docxText";
import { retryThrottled } from "./ingestionRun";
import { sizeLanded, sizeMismatchWords } from "./landedCheck";
import { loadLibraryFields } from "./libraryFields";
import { SpField, libRoleInternal, spErrorText } from "./model";
import { publishReaderFacing } from "./publish";
import { lockHolder } from "./refusal";
import { buildRenderViewXml } from "./rows";
import {
  SpResult,
  addFile,
  checkOutFile,
  connectorFileIdFor,
  connectorUpdateFile,
  copyFileTo,
  createFolder,
  fetchCheckInComment,
  fetchFileByUid,
  fetchFileInfo,
  fetchFileItemId,
  fetchListRoot,
  fetchListRules,
  fetchVersionLabel,
  recycleFolder,
  undoCheckOut,
} from "./sp";
import { ManifestColumn, ManifestDoc, followingMajor, manifestColumn, manifestDoc, manifestJson, readResult, requestJson, templateFile } from "./templateContract";
import { templateColumns, templateWrites } from "./templateStamp";
import { alreadyWords, createTemplateDoc, createTemplateTask, deleteTemplateDoc, deleteTemplateTask, getTemplateDoc, getTemplateTask, listTaskDocs, listTaskNos, logTemplateTask, moveTemplateDoc, saveTemplateDoc, saveTemplateTask } from "./templateStore";
import {
  Named,
  TemplateCheck,
  TemplateComment,
  TemplateDoc,
  TemplateRef,
  TemplateTask,
  canMove,
  docKey,
  countWords,
  isActive,
  nextRound,
  nextTaskNo,
  outputPath,
  publishComment,
  resultPath,
  roundPath,
  sourcePath,
} from "./templateTaskModel";
import { UNSURE_CHECK_IN, checkInStamped, contentApproval, notStampedWords } from "./versionStamp";
import { stampText, titleOf } from "./versionStampModel";
import { DocWords, compareWords, wordsHash } from "./wordingCheck";
import { browserInflate } from "../../../shared/export/xlsx";

const errText = (e: unknown): string => spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 400);
const now = (): string => new Date().toISOString();

/** A SharePoint call that must land; throttled ones are tried again. */
async function must(what: string, call: () => Promise<SpResult>): Promise<SpResult> {
  const r = await retryThrottled(call);
  if (!r.ok) throw new Error(`${what}: ${spErrorText(r.status).slice(0, 300) || "refused"}`);
  return r;
}

/** `work` over `items`, a few at a time; every one is finished. */
async function eachOf<T>(items: T[], atOnce: number, work: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const i = next++;
      await work(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, lane));
}
const AT_ONCE = 3;

/** The columns of a library that are held, compared and written. */
async function heldFields(site: string, lib: DocLibrary): Promise<SpField[]> {
  const r = await loadLibraryFields(site, lib.listId);
  if (!r.ok) throw new Error(`The columns of ${lib.config.title || lib.name} could not be read: ${spErrorText(r.status)}`);
  return columnsToHold(r.fields, lib.config.columns.map((c) => c.internal));
}

// ---- 1. setting a task up ---------------------------------------------------

export interface PickedDoc {
  listId: string;
  itemId: number;
  uid: string;
  name: string;
  serverUrl: string;
  /** The version it was at when it was picked. */
  version: string;
}
export interface SetUp {
  site: string;
  holding: DocLibrary;
  libraries: DocLibrary[];
  template: TemplateRef;
  templateUrl: string;
  docTypeInternal: string;
  name: string;
  words: string;
  docs: PickedDoc[];
  me: Named;
  onStep(done: number, of: number, what: string): void;
}

/** Make the task: its folder, the copies, the instructions, the rows.
 *  The converter's start signal is written LAST. A document that has
 *  moved since it was picked is left out and named; anything else that
 *  fails takes the half-made task away again. */
export async function setUpTask(o: SetUp): Promise<{ task: TemplateTask; leftOut: { name: string; why: string }[] }> {
  const { site } = o;
  const rootRes = await must("The holding library could not be read", () => fetchListRoot(site, o.holding.listId));
  const root = String(((rootRes.data ?? {}) as { ServerRelativeUrl?: unknown }).ServerRelativeUrl ?? "");
  if (root === "") throw new Error("The holding library's address could not be read.");
  // the number is the row's key: two tasks made at once cannot share one
  let task: TemplateTask | null = null;
  for (let turn = 0; task === null; turn++) {
    const no = nextTaskNo(await listTaskNos());
    try {
      task = await createTemplateTask({
        rowId: "",
        name: o.name.trim() || `${o.template.name} v${o.template.version}`,
        no,
        site,
        listId: o.holding.listId,
        folder: `${root}/${no}`,
        status: "preparing",
        template: o.template,
        words: o.words.replace(/\s+/g, " ").trim(),
        log: [],
        createdByEmail: o.me.email,
        createdByName: o.me.name,
        createdAt: now(),
        closedAt: "",
      });
    } catch (e) {
      if (turn >= 2) throw e;
    }
  }
  const made: TemplateDoc[] = [];
  try {
    const { folder, no } = task;
    for (const f of ["", "/template", "/source", "/rounds", "/rounds/r1", "/rounds/r1/output"]) await must("The task's folder could not be made", () => createFolder(site, `${folder}${f}`));
    await must("The template could not be copied", () => copyFileTo(site, o.templateUrl, `${folder}/${templateFile(o.template)}`));

    const fieldsOf = new Map<string, Promise<SpField[]>>();
    const manifest = new Map<string, ManifestDoc>();
    const leftOut: { name: string; why: string }[] = [];
    let done = 0;
    o.onStep(0, o.docs.length, "Copying documents");
    await eachOf(o.docs, AT_ONCE, async (d, i) => {
      const lib = o.libraries.find((l) => l.listId.toLowerCase() === d.listId.toLowerCase());
      const key = docKey(i);
      try {
        if (lib === undefined) throw new Error("its library is no longer exposed");
        const [label, info] = await Promise.all([fetchVersionLabel(site, d.serverUrl), retryThrottled(() => fetchFileInfo(site, d.serverUrl))]);
        if (label !== d.version) throw new Error(label === "" ? "its version could not be read" : `it moved from version ${d.version} to ${label}`);
        if (Number(((info.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2) throw new Error("it is checked out");
        let fields = fieldsOf.get(lib.listId);
        if (fields === undefined) fieldsOf.set(lib.listId, (fields = heldFields(site, lib)));
        const list = await fields;
        const held = await readColumns(site, lib.listId, d.itemId, list);
        await must("the copy was refused", () => copyFileTo(site, d.serverUrl, `${folder}/${sourcePath(key)}`));
        const columns: Record<string, ManifestColumn> = {};
        for (const f of list) {
          const h = held.get(f.internal);
          const c = h === undefined ? null : manifestColumn(f, h);
          if (c !== null) columns[f.internal] = c;
        }
        manifest.set(
          key,
          manifestDoc({
            key,
            title: titleOf(d.name),
            documentType: held.get(o.docTypeInternal)?.shown ?? "",
            site,
            listId: lib.listId,
            itemId: d.itemId,
            uid: d.uid,
            fileName: d.name,
            serverUrl: d.serverUrl,
            version: d.version,
            words: o.words,
            columns,
          })
        );
      } catch (e) {
        leftOut.push({ name: d.name, why: errText(e) });
      }
      o.onStep(++done, o.docs.length, "Copying documents");
    });
    if (manifest.size === 0) throw new Error(`No document could be taken. ${leftOut.map((l) => `${l.name}: ${l.why}`).join("; ")}`);
    const taken = o.docs.flatMap((d, i) => (manifest.has(docKey(i)) ? [{ d, key: docKey(i) }] : []));
    o.onStep(done, o.docs.length, "Writing the instructions");
    await must("The instructions could not be written", () => addFile(site, folder, "manifest.json", manifestJson({ taskNo: no, at: now(), by: o.me, template: o.template, documents: taken.map((t) => manifest.get(t.key) as ManifestDoc) })));
    await eachOf(taken, AT_ONCE, async ({ d, key }) => {
      made.push(
        await createTemplateDoc({
          rowId: "",
          name: d.name,
          taskNo: no,
          key,
          site,
          listId: d.listId,
          itemId: d.itemId,
          uid: d.uid,
          status: "converting",
          statusAt: now(),
          reason: "",
          round: 1,
          sourceVersion: d.version,
          publishedVersion: "",
          owners: [],
          check: null,
          comments: [],
          decision: null,
        })
      );
    });
    await must("The start signal could not be written", () => addFile(site, `${folder}/${roundPath(1)}`, "request.json", requestJson({ taskNo: no, round: 1, at: now(), by: o.me, documents: taken.map((t) => ({ key: t.key, feedback: [] })) })));
    task.status = "open";
    task.log.push({ at: now(), by: o.me.name, what: `Task made with ${taken.length} ${taken.length === 1 ? "document" : "documents"} for ${o.template.name} v${o.template.version}` });
    await saveTemplateTask(task.rowId, task, ["ben_status", "ben_logjson"]);
    return { task, leftOut };
  } catch (e) {
    await discardSetUp(task, made).catch(() => undefined);
    throw e;
  }
}

/** A task that was never finished being set up: nothing was sent, so
 *  its folder and its rows go. */
export async function discardSetUp(task: TemplateTask, docs: TemplateDoc[]): Promise<void> {
  const gone = await recycleFolder(task.site, task.folder);
  if (!gone.ok && !/not exist|not found|cannot find|404/i.test(gone.status)) throw new Error(`The task's folder could not be removed: ${spErrorText(gone.status)}`);
  for (const d of docs) await deleteTemplateDoc(d.rowId);
  await deleteTemplateTask(task.rowId);
}

// ---- 2. what has come back ----------------------------------------------------

/** Every file under the task's rounds, by its address in lower case. */
async function roundFiles(task: TemplateTask): Promise<Set<string>> {
  const out = new Set<string>();
  const xml = buildRenderViewXml({ scope: "recursive", sortName: true, asc: true, rowLimit: 100 });
  for (let next = ""; ; ) {
    const page = await renderListPage(task.site, task.listId, xml, next, `${task.folder}/rounds`);
    if (page.error !== "") throw new Error(`The task's folder could not be read: ${spErrorText(page.error)}`);
    for (const r of page.rows) out.add(r.serverUrl.toLowerCase());
    next = page.next;
    if (next === "") return out;
  }
}

/** Where a task's documents live, for the steps that read them. */
export interface TaskPlaces {
  libraries: DocLibrary[];
  holding: DocLibrary;
}

/** The waiting file's own columns, as the document's stand now, with the
 *  version it is to become: its header then reads as it will be published.
 *  ONLY what differs is written. SharePoint can keep a file locked for
 *  minutes after Word closes it, so this is done when the file comes back,
 *  before anybody opens it, and there is nothing left to write when it is
 *  sent (Ben, 2026-12-30). `known`: the libraries' columns already read. */
async function fillDetails(task: TemplateTask, doc: TemplateDoc, lib: DocLibrary, holding: DocLibrary, known: Map<string, Promise<SpField[]>> = new Map()): Promise<{ held: Held; refusal: string; note: string }> {
  const { site } = task;
  const once = (key: string, read: () => Promise<SpField[]>): Promise<SpField[]> => {
    const had = known.get(key) ?? read();
    known.set(key, had);
    return had;
  };
  const live = await fetchFileByUid(site, doc.uid);
  if (live.error !== "") throw new Error(`The document could not be found: ${spErrorText(live.error)}`);
  const fields = await once(lib.listId, () => heldFields(site, lib));
  const [held, label] = await Promise.all([readColumns(site, lib.listId, doc.itemId, fields), fetchVersionLabel(site, live.url)]);
  const url = `${task.folder}/${outputPath(doc.round, doc.key)}`;
  const itemId = Number((((await must("The new file could not be found", () => fetchFileItemId(site, url))).data ?? {}) as { Id?: unknown }).Id ?? 0);
  const there = await once(holding.listId, async () => {
    const r = await loadLibraryFields(site, holding.listId);
    if (!r.ok) throw new Error(`The holding library's columns could not be read: ${spErrorText(r.status)}`);
    return r.fields;
  });
  const carried = new Set(there.map((f) => f.internal));
  const stamp = libRoleInternal(lib.config.columns, "dmsVersion");
  const cols = templateColumns(lib.config.columns);
  const skip = new Set([stamp, ...Object.values(cols)]);
  const waiting = await readColumns(site, holding.listId, itemId, fields.filter((f) => carried.has(f.internal)));
  const { writes, cannot } = putBack(changedColumns(held, waiting, [...skip]));
  const ours = [...(stamp !== "" ? [{ internal: stamp, kind: "text" as const, text: stampText(followingMajor(label), task.words) }] : []), ...templateWrites(cols, task.template)].filter(
    (w) => carried.has(w.internal) && waiting.get(w.internal)?.key !== w.text
  );
  const refusal = writes.length + ours.length > 0 ? await applyWrites(site, holding.listId, itemId, [...writes, ...ours]) : "";
  const absent = fields.filter((f) => !carried.has(f.internal) && (held.get(f.internal)?.key ?? "") !== "" && !skip.has(f.internal)).length;
  const note = [refusal, cannot.length > 0 ? `not written: ${cannot.join(", ")}` : "", absent > 0 ? `the holding library lacks ${absent} of the document's columns` : ""].filter((x) => x !== "").join("; ");
  return { held, refusal, note };
}

/** Compare one converted file with the copy it was made from. */
async function checkOne(task: TemplateTask, doc: TemplateDoc, places: TaskPlaces, has: (path: string) => boolean, byHand: boolean, known?: Map<string, Promise<SpField[]>>): Promise<Partial<TemplateDoc>> {
  const check: TemplateCheck = { at: now(), hash: "", diff: null, converter: doc.check?.converter ?? null, problem: "", byHand };
  let comments = doc.comments;
  try {
    if (!byHand) {
      const read = readResult(await readTextFile(task.site, `${task.folder}/${resultPath(doc.round, doc.key)}`), { taskNo: task.no, round: doc.round, key: doc.key });
      check.converter = read.result;
      check.problem = read.problem;
      comments = comments.map((c) => {
        const a = read.answers.get(c.id);
        return a === undefined ? c : { ...c, outcome: a.outcome, note: a.note };
      });
    }
    if (has(outputPath(doc.round, doc.key))) {
      // what this cannot do is tried again, and said, when it is sent
      const lib = places.libraries.find((l) => l.listId.toLowerCase() === doc.listId.toLowerCase());
      if (lib !== undefined) await fillDetails(task, doc, lib, places.holding, known).catch(() => undefined);
      const [before, after] = await Promise.all([
        readWordFile(task.site, `${task.folder}/${sourcePath(doc.key)}`).then(wordsOf),
        readWordFile(task.site, `${task.folder}/${outputPath(doc.round, doc.key)}`).then(wordsOf),
      ]);
      check.diff = compareWords(before, after);
      check.hash = wordsHash(after);
    } else if (check.problem === "") check.problem = "The converter returned no document.";
  } catch (e) {
    check.problem = `It could not be checked: ${errText(e)}`;
  }
  return { check, comments, reason: "" };
}

/** Read the folder: every document whose own files are both there is
 *  checked. A file still on its way in (the folder may be synced from a
 *  computer) is left for the next look. `alone`: a Word file with no
 *  result beside it, which somebody may have made by hand; a person says
 *  so before it is checked. */
export async function lookForResults(task: TemplateTask, docs: TemplateDoc[], places: TaskPlaces, onStep: (done: number, of: number) => void): Promise<{ docs: TemplateDoc[]; arrived: number; alone: string[] }> {
  const waiting = docs.filter((d) => d.status === "converting");
  if (waiting.length === 0) return { docs, arrived: 0, alone: [] };
  const files = await roundFiles(task);
  const has = (path: string) => files.has(`${task.folder}/${path}`.toLowerCase());
  const here = waiting.filter((d) => has(resultPath(d.round, d.key)));
  const fresh = new Map<string, TemplateDoc>();
  let done = 0;
  let arrived = 0;
  if (here.length > 0) onStep(0, here.length);
  const known = new Map<string, Promise<SpField[]>>();
  await eachOf(here, AT_ONCE, async (d) => {
    const change = await checkOne(task, d, places, has, false, known);
    // "ready", but its document has not landed: not here yet
    const early = change.check?.converter?.ready === true && !has(outputPath(d.round, d.key));
    if (!early) {
      arrived++;
      fresh.set(d.rowId, await moveTemplateDoc(d.rowId, "toCheck", change));
    }
    onStep(++done, here.length);
  });
  const alone = waiting.filter((d) => has(outputPath(d.round, d.key)) && !has(resultPath(d.round, d.key))).map((d) => d.rowId);
  return { docs: docs.map((d) => fresh.get(d.rowId) ?? d), arrived, alone };
}

/** The controller changed the converted file in Word: check it again. */
export async function checkAgain(task: TemplateTask, doc: TemplateDoc, places: TaskPlaces): Promise<TemplateDoc> {
  return moveTemplateDoc(doc.rowId, "toCheck", await checkOne(task, doc, places, () => true, true));
}

// ---- 3. to the owners -----------------------------------------------------------

/** Why a checked document cannot go to its owner; "" = it can. */
export function cannotSend(doc: TemplateDoc): string {
  const c = doc.check;
  if (c === null) return "It has not been checked.";
  if (c.problem !== "") return c.problem;
  if (c.diff === null) return "Its wording has not been compared.";
  if (!c.byHand && c.converter !== null && !c.converter.ready) return "The converter could not finish this one. Fix it in Word, or send it back.";
  return "";
}

/** Why a write was refused: a file open in Word in the app's own words
 *  for it, anything else as SharePoint put it. */
const because = async (what: string, status: string): Promise<string> =>
  lockHolder(spErrorText(status)) !== null ? plainRefusal(status) : `${what}: ${spErrorText(status).slice(0, 300)}.`;

/** The waiting file's header brought up to date; then it is the owner's. */
export async function sendToOwner(task: TemplateTask, doc: TemplateDoc, o: { lib: DocLibrary; holding: DocLibrary; ownerInternal: string }): Promise<{ doc: TemplateDoc; note: string }> {
  const { site } = task;
  const why = cannotSend(doc);
  if (why !== "") throw new Error(why);
  const { held, refusal, note } = await fillDetails(task, doc, o.lib, o.holding);
  const owners: Named[] = held.get(o.ownerInternal)?.write?.people ?? [];
  if (owners.length === 0) throw new Error("The document names no owner, or the owner's address could not be read.");
  // open in Word, nothing can be written to it: it went to its owner with
  // a header that was not filled in (Ben, 2026-12-30). It stays here.
  if (lockHolder(refusal) !== null) throw new Error(`${await plainRefusal(refusal)} SharePoint can hold a file for several minutes after Word has closed it.`);
  const url = `${task.folder}/${outputPath(doc.round, doc.key)}`;

  // what the owner is asked about is what was checked
  const words = wordsOf(await readWordFile(site, url));
  if (wordsHash(words) !== doc.check?.hash) throw new Error("The new file has changed since it was checked. Check it again first.");
  return { doc: await moveTemplateDoc(doc.rowId, "withOwner", { owners, decision: null, reason: "" }), note: note === "" ? "" : `Its header may not show every detail: ${note}.` };
}

// ---- 4. rejected --------------------------------------------------------------------

export async function rejectDoc(doc: TemplateDoc, comments: TemplateComment[], by: Named): Promise<TemplateDoc> {
  const next = await moveTemplateDoc(doc.rowId, "rejected", { comments, decision: { what: "rejected", by: by.name, onBehalfOf: [], at: now(), note: "" }, reason: "" });
  await logTemplateTask(doc.taskNo, by.name, `Rejected ${doc.name}`).catch(() => undefined);
  return next;
}

/** A new round with only these documents and what was said of each. */
export async function sendBack(task: TemplateTask, docs: TemplateDoc[], all: TemplateDoc[], me: Named): Promise<TemplateDoc[]> {
  const round = nextRound(all);
  const base = `${task.folder}/${roundPath(round)}`;
  for (const f of [base, `${base}/output`]) await must("The round's folder could not be made", () => createFolder(task.site, f));
  const moved: TemplateDoc[] = [];
  try {
    for (const d of docs) moved.push(await moveTemplateDoc(d.rowId, "converting", { round, check: null, reason: "" }));
    await must("The start signal could not be written", () =>
      addFile(task.site, base, "request.json", requestJson({ taskNo: task.no, round, at: now(), by: me, documents: docs.map((d) => ({ key: d.key, feedback: d.comments.filter((c) => c.round === d.round) })) }))
    );
  } catch (e) {
    // nothing was sent: they are rejected as they were
    for (const d of docs.slice(0, moved.length)) {
      await moveTemplateDoc(d.rowId, "toCheck", { round: d.round, check: d.check });
      await moveTemplateDoc(d.rowId, "rejected", {});
    }
    throw e;
  }
  await logTemplateTask(task.no, me.name, `Round ${round}: ${docs.length} sent back`).catch(() => undefined);
  return moved;
}

/** Out of the task: it stays on its old template. */
export async function removeDoc(doc: TemplateDoc, reason: string, by: string): Promise<TemplateDoc> {
  const next = await moveTemplateDoc(doc.rowId, "removed", { reason });
  await logTemplateTask(doc.taskNo, by, `Removed ${doc.name}: ${reason}`).catch(() => undefined);
  return next;
}

/** Why a task cannot be ended; "" = it can. */
export function cannotEnd(docs: TemplateDoc[]): string {
  const d = docs.find((x) => x.status === "publishing");
  return d === undefined ? "" : `“${d.name}” is being published. Wait for it, or press "Finish publishing" if it has stopped.`;
}

/** A controller ends the task, as an ingestion task is ended; it never
 *  ends by itself (Ben, 2026-12-31). The folder goes to the recycle bin
 *  FIRST: refused, the task is as it was. What is not published stays on
 *  its old template; the rows and the history stay. */
export async function endTask(no: string, me: Named): Promise<void> {
  const [task, docs] = await Promise.all([getTemplateTask(no), listTaskDocs(no)]);
  if (task === null || task.status !== "open") throw new Error("The task has been ended already.");
  const why = cannotEnd(docs);
  if (why !== "") throw new Error(why);
  const gone = await recycleFolder(task.site, task.folder);
  if (!gone.ok && !/not exist|not found|cannot find|404/i.test(gone.status)) throw new Error(await because("The task's folder could not be removed", gone.status));
  for (const d of docs) if (isActive(d)) await moveTemplateDoc(d.rowId, "removed", { reason: `${d.status === "failed" && d.reason !== "" ? `${d.reason} ` : ""}The task was ended by ${me.name}.` });
  task.status = "closed";
  task.closedAt = now();
  await saveTemplateTask(task.rowId, task, ["ben_status", "ben_closedat"]);
  await logTemplateTask(no, me.name, `Task ended: ${countWords(docs)}`).catch(() => undefined);
}

// ---- 5. publishing ---------------------------------------------------------------------

export interface PublishOutcome {
  doc: TemplateDoc;
  /** The document is on the new template and readers see it. */
  ok: boolean;
  /** What to tell the person: why not, or what else to know. */
  words: string;
  /** The version made, "" = none. */
  label: string;
}

const wordsAt = async (site: string, url: string): Promise<DocWords> => wordsOf(await readWordFile(site, url));

/** The owner has accepted: the new content goes over the document, on
 *  the same record, as one new version, with every column as it was. The
 *  dates do not move: the content has not changed. */
export async function publishDoc(
  given: TemplateDoc,
  o: { libraries: DocLibrary[]; me: Named; onBehalfOf: string[]; note: string; onStep(what: string): void }
): Promise<PublishOutcome> {
  o.onStep("Checking the document…");
  const doc = await getTemplateDoc(given.rowId);
  if (!canMove(doc.status, "publishing")) throw new Error(alreadyWords(doc));
  const task = await getTemplateTask(doc.taskNo);
  if (task === null) throw new Error("The document's task was not found.");
  const lib = o.libraries.find((l) => l.listId.toLowerCase() === doc.listId);
  if (lib === undefined) throw new Error("The document's library is not one LeanBoard shows you.");
  const { site } = task;
  const live = await fetchFileByUid(site, doc.uid);
  if (live.error !== "") throw new Error(`The document could not be found: ${spErrorText(live.error)}`);
  const output = `${task.folder}/${outputPath(doc.round, doc.key)}`;
  const [info, before] = await Promise.all([fetchFileInfo(site, live.url), fetchVersionLabel(site, live.url)]);
  if (!info.ok) throw new Error(`The document could not be read: ${spErrorText(info.status)}`);
  if (Number(((info.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2) throw new Error("The document is checked out. It can be accepted once it is checked in.");
  if (!/\.0$/.test(before)) throw new Error("A revision of the document is in progress, so it cannot be moved to the new template now.");

  const [source, liveNow, bytes] = await Promise.all([wordsAt(site, `${task.folder}/${sourcePath(doc.key)}`), wordsAt(site, live.url), readWordBytes(site, output)]);
  if (wordsHash(source) !== wordsHash(liveNow)) {
    const gone = await moveTemplateDoc(doc.rowId, "publishing").then(() => moveTemplateDoc(doc.rowId, "removed", { reason: "The document's wording changed after it was copied. It needs a new task." }));
    return { doc: gone, ok: false, label: "", words: "The document's wording has changed since it was copied for the new template, so the new file is out of date. Nothing was published. A document controller can put it in a new task." };
  }
  if (wordsHash(wordsOf(await readDocx(bytes, browserInflate))) !== doc.check?.hash) {
    const back = await moveTemplateDoc(doc.rowId, "toCheck", { reason: "The new file was changed after it was checked. Check it again." });
    return { doc: back, ok: false, label: "", words: "The new file was changed after it was checked. Nothing was published. A document controller has to check it again." };
  }

  await moveTemplateDoc(doc.rowId, "publishing", { reason: "" });
  let took = false;
  /** What became of the check-in is not known: "Finish publishing" asks
   *  the document itself (settlePublish). */
  const unsure = async (why: string): Promise<PublishOutcome> => ({ doc: await moveTemplateDoc(doc.rowId, "failed", { reason: why }), ok: false, label: "", words: why });
  /** Nothing of it stays: the document is as it was. */
  const stopped = async (why: string, late = false): Promise<PublishOutcome> => {
    let words = `${why} The document was not changed.`;
    if (took) {
      const undo = await undoCheckOut(site, live.url).catch(() => ({ ok: false, status: "no answer", data: null }));
      if (late && /not checked out/i.test(spErrorText(undo.status))) return unsure(UNSURE_CHECK_IN);
      if (!undo.ok && !/not checked out/i.test(spErrorText(undo.status))) words = `${why} The document's content was not published, but it is still checked out to you: discard the check-out from the register.`;
    }
    const back = await moveTemplateDoc(doc.rowId, "withOwner", { reason: words }).catch(() => ({ ...doc, reason: words }));
    return { doc: back, ok: false, label: "", words };
  };
  const comment = publishComment({ template: task.template, taskNo: task.no, by: o.me.name, onBehalfOf: o.onBehalfOf, note: o.note });
  let moderated: boolean;
  let stamp: string;
  let held: Held;
  const templateCols = templateColumns(lib.config.columns);
  const written = [libRoleInternal(lib.config.columns, "dmsVersion"), "Title", ...Object.values(templateCols)];
  try {
    o.onStep("Holding the document's details…");
    const [fields, rules] = await Promise.all([heldFields(site, lib), fetchListRules(site, lib.listId)]);
    if (!rules.ok) return await stopped(`The library's rules could not be read: ${spErrorText(rules.status)}.`);
    moderated = ((rules.data ?? {}) as { EnableModeration?: unknown }).EnableModeration === true;
    held = await readColumns(site, lib.listId, doc.itemId, fields);
    const out = await checkOutFile(site, live.url);
    if (!out.ok) return await stopped(await because("The document could not be checked out", out.status));
    took = true;
    o.onStep("Putting the new content in…");
    const up = await connectorUpdateFile(site, connectorFileIdFor(site, live.url), bytes);
    if (!up.ok) return await stopped(await because("The new content was refused", up.status));
    const landed = Number(((await fetchFileInfo(site, live.url)).data as { Length?: unknown } | null)?.Length ?? -1);
    if (!sizeLanded("docx", bytes.length, landed)) return await stopped(`The new content did not land whole: ${sizeMismatchWords("docx", bytes.length, landed)}.`);
    o.onStep("Putting the document's details back…");
    const { writes, cannot } = putBack(changedColumns(held, await readColumns(site, lib.listId, doc.itemId, fields), written));
    const refusal = await applyWrites(site, lib.listId, doc.itemId, [...writes, ...templateWrites(templateCols, task.template)]);
    const still = changedColumns(held, await readColumns(site, lib.listId, doc.itemId, fields), written);
    if (still.length > 0 || refusal !== "") {
      return await stopped(`The document's details could not all be put back: ${[refusal, cannot.length > 0 ? `${cannot.join(", ")} cannot be written` : "", ...still.map(changeLine)].filter((x) => x !== "").join("; ").slice(0, 500)}.`);
    }
    o.onStep("Checking it in…");
    const cin = await checkInStamped({ site, listId: lib.listId, itemId: doc.itemId, serverUrl: live.url, comment, words: task.words, major: true, publishes: true, quiet: true });
    if (cin.late === "unsure") return await unsure(cin.status);
    if (!cin.ok) return await stopped(await because("The check-in was refused", cin.status), cin.late === "notLanded");
    stamp = cin.stamp;
  } catch (e) {
    return await stopped(`${errText(e)}.`);
  }

  // from here the new version is in: what fails is said, never undone
  const decision = { what: "accepted" as const, by: o.me.name, onBehalfOf: o.onBehalfOf, at: now(), note: o.note.trim() };
  const label = await fetchVersionLabel(site, live.url).catch(() => "");
  if (label === "" || label === before) {
    const why = `SharePoint accepted the check-in, but the document's version ${label === "" ? "could not be read afterwards" : `is still ${before}`}. Look at the document before publishing it again.`;
    return { doc: await moveTemplateDoc(doc.rowId, "failed", { reason: why, decision }), ok: false, label: "", words: why };
  }
  if (moderated) {
    o.onStep("Publishing…");
    const pub = await publishReaderFacing(site, lib.listId, doc.itemId, live.url, comment).catch((e: unknown) => ({ ok: false, status: errText(e) }));
    if (!pub.ok) {
      const why = `Version ${label} is checked in but readers do not see it yet: ${spErrorText(pub.status).slice(0, 300)}`;
      return { doc: await moveTemplateDoc(doc.rowId, "failed", { reason: why, decision, publishedVersion: label }), ok: false, label, words: `${why} A document controller can publish it again from the task.` };
    }
  }
  const notes = stamp !== "" ? notStampedWords(stamp) : "";
  const next = await moveTemplateDoc(doc.rowId, "published", { decision, publishedVersion: label, reason: notes });
  await logTemplateTask(doc.taskNo, o.me.name, `Published ${doc.name} as ${label}${o.onBehalfOf.length > 0 ? ` on behalf of ${o.onBehalfOf.join(", ")}` : ""}`).catch(() => undefined);
  return { doc: next, ok: true, label, words: notes };
}

/** A publish that stopped after the check-in, or whose window was
 *  closed half way: what the document itself says decides. */
export async function settlePublish(given: TemplateDoc, me: Named): Promise<PublishOutcome> {
  const doc = await getTemplateDoc(given.rowId);
  if (doc.status !== "failed" && doc.status !== "publishing") throw new Error(alreadyWords(doc));
  const live = await fetchFileByUid(doc.site, doc.uid);
  if (live.error !== "") throw new Error(`The document could not be found: ${spErrorText(live.error)}`);
  const [said, label, info] = await Promise.all([fetchCheckInComment(doc.site, live.url), fetchVersionLabel(doc.site, live.url), fetchFileInfo(doc.site, live.url)]);
  // a failed one that recorded no version may never have landed
  const landed = said.includes(`(${doc.taskNo})`) || (doc.status === "failed" && doc.publishedVersion !== "");
  if (!landed) {
    const held = Number(((info.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2;
    const words = `Publishing stopped half way and the document was not changed.${held ? " It is still checked out: discard that check-out first." : " Its owner can accept it again."}`;
    return { doc: await moveTemplateDoc(doc.rowId, "withOwner", { reason: words }), ok: false, label: "", words };
  }
  const approval = await contentApproval(doc.site, doc.listId);
  if (approval.on === null) {
    const why = `Version ${label} is checked in, and LeanBoard could not tell whether readers have it yet. Publish it again in a moment.`;
    return { doc: await moveTemplateDoc(doc.rowId, "failed", { reason: why }), ok: false, label, words: why };
  }
  if (approval.on) {
    const pub = await publishReaderFacing(doc.site, doc.listId, doc.itemId, live.url, said || `Moved to a new template (${doc.taskNo})`);
    if (!pub.ok) {
      const why = `Version ${label} is checked in but readers do not see it yet: ${spErrorText(pub.status).slice(0, 300)}`;
      return { doc: await moveTemplateDoc(doc.rowId, "failed", { reason: why }), ok: false, label, words: why };
    }
  }
  const next = await moveTemplateDoc(doc.rowId, "published", { publishedVersion: label, reason: "" });
  await logTemplateTask(doc.taskNo, me.name, `Published ${doc.name} as ${label}, second try`).catch(() => undefined);
  return { doc: next, ok: true, label, words: "" };
}

/** Comments typed before a decision is made. */
export const keepComments = (doc: TemplateDoc, comments: TemplateComment[]): Promise<void> => saveTemplateDoc(doc.rowId, { comments });
