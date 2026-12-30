// The rows behind moving documents to a new template (Ben, 2026-12-30):
// ben_ltktemplatetask, one a task, and ben_ltktemplatedoc, one a
// document in it. A save names only the fields it changes, so two people
// in one task do not write over each other.

import { Ben_ltktemplatedocsService as Docs } from "../generated/services/Ben_ltktemplatedocsService";
import { Ben_ltktemplatetasksService as Tasks } from "../generated/services/Ben_ltktemplatetasksService";
import { allWhere, eq, firstWhere, settle } from "../store/dv";
import { DocFields, DocRowRaw, TemplateDoc, TemplateTask, TaskRow, docFields, docFromRow, taskFields, taskFromRow, ACTIVE, TemplateDocStatus, canMove } from "./templateTaskModel";

type GetTasks = Parameters<typeof allWhere<TaskRow>>[0];
type GetDocs = Parameters<typeof allWhere<DocRowRaw>>[0];
const getTasks = ((o) => Tasks.getAll(o)) as GetTasks;
const getDocs = ((o) => Docs.getAll(o)) as GetDocs;
const anyOf = (states: TemplateDocStatus[]): string => `(${states.map((s) => eq("ben_status", s)).join(" or ")})`;

export async function listTemplateTasks(site: string): Promise<TemplateTask[]> {
  return (await allWhere(getTasks, eq("ben_siteurl", site), undefined, ["ben_taskno desc"])).map(taskFromRow);
}
/** The tasks nobody has ended yet, by number: for the count only. */
export async function listOpenTaskNos(site: string): Promise<string[]> {
  return (await allWhere(getTasks, `${eq("ben_siteurl", site)} and ${eq("ben_status", "open")}`, ["ben_taskno"])).map((r) => r.ben_taskno ?? "");
}
/** Every number ever given, whatever the site: a number is never used twice. */
export async function listTaskNos(): Promise<string[]> {
  return (await allWhere(getTasks, undefined, ["ben_taskno"])).map((r) => r.ben_taskno ?? "");
}
export async function getTemplateTask(no: string): Promise<TemplateTask | null> {
  const r = await firstWhere(getTasks, eq("ben_taskno", no));
  return r === null ? null : taskFromRow(r);
}
export async function createTemplateTask(t: TemplateTask): Promise<TemplateTask> {
  const r = settle(await Tasks.create(taskFields(t) as Parameters<typeof Tasks.create>[0]), "create");
  const id = String((r.data as { ben_ltktemplatetaskid?: unknown } | undefined)?.ben_ltktemplatetaskid ?? "");
  if (id === "") throw new Error("The task was created but its id did not come back.");
  return { ...t, rowId: id };
}
export async function saveTemplateTask(rowId: string, t: TemplateTask, keys: (keyof ReturnType<typeof taskFields>)[]): Promise<void> {
  const all = taskFields(t);
  const fields = Object.fromEntries(keys.map((k) => [k, all[k]]));
  settle(await Tasks.update(rowId, fields as Parameters<typeof Tasks.update>[1]), "update");
}
export async function deleteTemplateTask(rowId: string): Promise<void> {
  await Tasks.delete(rowId);
}

/** One line on the task's log, laid over the log as it stands now. */
export async function logTemplateTask(no: string, by: string, what: string): Promise<void> {
  const now = await getTemplateTask(no);
  if (now === null) return;
  now.log.push({ at: new Date().toISOString(), by, what });
  await saveTemplateTask(now.rowId, now, ["ben_logjson"]);
}

export async function listTaskDocs(no: string): Promise<TemplateDoc[]> {
  return (await allWhere(getDocs, eq("ben_taskno", no), undefined, ["ben_dockey asc"])).map(docFromRow);
}
/** The documents still in a task on this site, without their checks:
 *  the counts, the picker and the owner's list read these. */
export async function listActiveDocs(site: string): Promise<TemplateDoc[]> {
  const light: (keyof DocFields)[] = ["ben_name", "ben_taskno", "ben_dockey", "ben_listid", "ben_itemid", "ben_uid", "ben_status", "ben_statusat", "ben_ownersjson", "ben_round"];
  return (await allWhere(getDocs, `${eq("ben_siteurl", site)} and ${anyOf(ACTIVE)}`, ["ben_ltktemplatedocid", ...light], ["ben_rowkey asc"])).map((r) => ({ ...docFromRow(r), site }));
}
/** The task a document is in now, null = none. */
export async function activeDocByUid(uid: string): Promise<TemplateDoc | null> {
  const r = await firstWhere(getDocs, `${eq("ben_uid", uid.replace(/^\{|\}$/g, "").toLowerCase())} and ${anyOf(ACTIVE)}`);
  return r === null ? null : docFromRow(r);
}
export async function getTemplateDoc(rowId: string): Promise<TemplateDoc> {
  const r = settle(await Docs.get(rowId), "read");
  if (!r.data) throw new Error("The document's row in the task was not found.");
  return docFromRow(r.data as DocRowRaw);
}
export async function createTemplateDoc(d: TemplateDoc): Promise<TemplateDoc> {
  const r = settle(await Docs.create(docFields(d) as Parameters<typeof Docs.create>[0]), "create");
  const id = String((r.data as { ben_ltktemplatedocid?: unknown } | undefined)?.ben_ltktemplatedocid ?? "");
  if (id === "") throw new Error("A document's row was created but its id did not come back.");
  return { ...d, rowId: id };
}
export async function deleteTemplateDoc(rowId: string): Promise<void> {
  await Docs.delete(rowId);
}

/** Save fields that do not move the document on. */
export async function saveTemplateDoc(rowId: string, change: Partial<Omit<TemplateDoc, "status">>): Promise<void> {
  settle(await Docs.update(rowId, docFields(change) as Parameters<typeof Docs.update>[1]), "update");
}

/** Move a document on: asked of the row as it stands NOW, so a step
 *  somebody else has already taken is refused in words. Gives the row
 *  back with the change laid on it. */
export async function moveTemplateDoc(rowId: string, to: TemplateDocStatus, change: Partial<Omit<TemplateDoc, "status" | "statusAt">> = {}): Promise<TemplateDoc> {
  const now = await getTemplateDoc(rowId);
  if (!canMove(now.status, to)) throw new Error(alreadyWords(now));
  const next = { ...change, status: to, statusAt: new Date().toISOString() };
  settle(await Docs.update(rowId, docFields(next) as Parameters<typeof Docs.update>[1]), "update");
  return { ...now, ...next };
}

export function alreadyWords(d: TemplateDoc): string {
  const who = d.decision !== null && d.decision.by !== "" ? ` by ${d.decision.by}` : "";
  switch (d.status) {
    case "published":
      return `It is already published on the new template${who}.`;
    case "publishing":
      return "It is being published now.";
    case "removed":
      return `It has been removed from the task${d.reason !== "" ? `: ${d.reason}` : "."}`;
    case "rejected":
      return `It has been rejected${who}.`;
    case "converting":
      return "It is with the converter.";
    default:
      return "It has moved on in the meantime. Refresh and look again.";
  }
}
