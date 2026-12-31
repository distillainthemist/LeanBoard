// Moving approved documents to a new template (Ben, 2026-12-30): what a
// task and its documents ARE, and what may follow what. Pure; every
// status change goes through `canMove`. The decisions are in
// docs/backlog.md; the files shared with the converter are
// templateContract.ts.
//
// Three parties: a controller sets a task up and checks what comes back,
// a converter LeanBoard never runs makes the new files, and the
// document's OWNER accepts each one, which publishes it.

import type { WordDiff } from "./wordingCheck";

export type TemplateTaskStatus = "preparing" | "open" | "closed" | "cancelled";
export type TemplateDocStatus = "converting" | "toCheck" | "withOwner" | "rejected" | "publishing" | "failed" | "published" | "removed";

export interface TemplateRef {
  /** The template file's unique id: a renamed template is the same one. */
  uid: string;
  itemId: number;
  name: string;
  version: string;
}

export interface TemplateLogLine {
  at: string;
  by: string;
  what: string;
}

export interface TemplateTask {
  rowId: string;
  name: string;
  /** "MOD-000012": the folder's name and the converter's task id. */
  no: string;
  site: string;
  /** The holding library. */
  listId: string;
  folder: string;
  status: TemplateTaskStatus;
  template: TemplateRef;
  /** What DMS Version says in brackets; "" = the number alone. */
  words: string;
  log: TemplateLogLine[];
  createdByEmail: string;
  createdByName: string;
  createdAt: string;
  closedAt: string;
}

export interface Named {
  name: string;
  email: string;
}

/** The converter's categories (the contract's own keys). */
export const COMMENT_KINDS: { key: string; label: string }[] = [
  { key: "missing_content", label: "Missing content" },
  { key: "wrong_section", label: "In the wrong section" },
  { key: "formatting", label: "Formatting" },
  { key: "table_or_image", label: "Table or picture" },
  { key: "numbering_or_reference", label: "Numbering or reference" },
  { key: "metadata_display", label: "Header or footer details" },
  { key: "other", label: "Something else" },
];

export interface TemplateComment {
  id: string;
  round: number;
  kind: string;
  where: string;
  text: string;
  by: string;
  at: string;
  /** The converter's answer to it, from the round that followed. */
  outcome?: string;
  note?: string;
}

export interface ConverterResult {
  ready: boolean;
  checks: { name: string; result: string; detail: string }[];
  exceptions: { code: string; severity: string; message: string; where: string }[];
}

export interface TemplateCheck {
  at: string;
  /** The converted file's words, as a fingerprint: the file that is
   *  published must say what was checked. */
  hash: string;
  diff: WordDiff | null;
  converter: ConverterResult | null;
  /** Why it could not be checked; "" = it was. */
  problem: string;
  /** Somebody changed the converted file in Word before this check. */
  byHand: boolean;
}

export interface TemplateDecision {
  what: "accepted" | "rejected";
  by: string;
  onBehalfOf: string[];
  at: string;
  note: string;
}

export interface TemplateDoc {
  rowId: string;
  /** The document's file name when it was picked. */
  name: string;
  taskNo: string;
  /** "D0001": its name in the task's files. */
  key: string;
  site: string;
  listId: string;
  itemId: number;
  uid: string;
  status: TemplateDocStatus;
  statusAt: string;
  reason: string;
  round: number;
  sourceVersion: string;
  publishedVersion: string;
  owners: Named[];
  check: TemplateCheck | null;
  comments: TemplateComment[];
  decision: TemplateDecision | null;
}

// ---- what may follow what ---------------------------------------------------

const NEXT: Record<TemplateDocStatus, TemplateDocStatus[]> = {
  converting: ["toCheck", "removed"],
  // checked again as well: the file was fixed in Word
  toCheck: ["toCheck", "withOwner", "rejected", "removed"],
  withOwner: ["publishing", "rejected", "toCheck", "removed"],
  rejected: ["converting", "toCheck", "rejected", "removed"],
  // back to the owner = the step failed and the document was not touched
  publishing: ["published", "failed", "withOwner", "toCheck", "removed"],
  // the new content is in, but readers do not see it yet
  failed: ["published", "failed", "withOwner", "removed"],
  published: [],
  removed: [],
};
export const canMove = (from: TemplateDocStatus, to: TemplateDocStatus): boolean => NEXT[from].includes(to);

/** Still in its task: Start revision warns, and no other task takes it. */
export const ACTIVE: TemplateDocStatus[] = ["converting", "toCheck", "withOwner", "rejected", "publishing", "failed"];
export const isActive = (d: { status: TemplateDocStatus }): boolean => ACTIVE.includes(d.status);

export const DOC_WORDS: Record<TemplateDocStatus, { label: string; tone: "amber" | "green" | "red" | "neutral" }> = {
  converting: { label: "◌ With the converter", tone: "neutral" },
  toCheck: { label: "◐ To check", tone: "amber" },
  withOwner: { label: "◐ With the owner", tone: "neutral" },
  rejected: { label: "✕ Rejected", tone: "red" },
  publishing: { label: "◌ Publishing", tone: "neutral" },
  failed: { label: "⚠ Not published", tone: "red" },
  published: { label: "✓ Published", tone: "green" },
  removed: { label: "Removed", tone: "neutral" },
};

/** What waits for a CONTROLLER: the count on their button. */
export const waitsForController = (d: { status: TemplateDocStatus }): boolean => d.status === "toCheck" || d.status === "rejected" || d.status === "failed";

/** A publish that stopped half way (the window was closed) is taken up
 *  again after this long; until then it is somebody's running step. */
export const STALE_PUBLISH_MS = 5 * 60_000;
export const publishStalled = (d: { status: TemplateDocStatus; statusAt: string }, nowMs: number): boolean =>
  d.status === "publishing" && !(nowMs - Date.parse(d.statusAt) < STALE_PUBLISH_MS);

// ---- numbers and paths --------------------------------------------------------

export const nextTaskNo = (taken: string[]): string => {
  const most = taken.reduce((m, no) => Math.max(m, Number(/^MOD-(\d{6})$/.exec(no)?.[1] ?? 0)), 0);
  return `MOD-${String(most + 1).padStart(6, "0")}`;
};
export const docKey = (index: number): string => `D${String(index + 1).padStart(4, "0")}`;
export const nextRound = (docs: { round: number }[]): number => docs.reduce((m, d) => Math.max(m, d.round), 0) + 1;
export const nextCommentId = (comments: { id: string }[]): string =>
  `c-${String(comments.reduce((m, c) => Math.max(m, Number(/^c-(\d+)$/.exec(c.id)?.[1] ?? 0)), 0) + 1).padStart(3, "0")}`;

/** Inside the task's folder. Built from the key, never from a name the
 *  converter supplied. */
export const sourcePath = (key: string): string => `source/${key}.docx`;
export const roundPath = (round: number): string => `rounds/r${round}`;
export const outputPath = (round: number, key: string): string => `${roundPath(round)}/output/${key}.docx`;
export const resultPath = (round: number, key: string): string => `${roundPath(round)}/output/${key}.result.json`;

// ---- which documents can be picked ----------------------------------------------

/** No more in one task: each is a copy, a read of its columns and a row. */
export const TASK_CAP = 50;

export interface Candidate {
  ext: string;
  /** The stage's word, "" where the site maps no statuses. */
  stage: string;
  version: string;
  checkedOutTo: string;
  otherSite: boolean;
  /** The task it is already in, "" = none. */
  inTask: string;
}

/** Said of a document that is past its last published version. */
export const REVISION_WORDS = "A revision is in progress";

/** Why a document cannot be moved now; "" = it can. */
export function notEligible(c: Candidate): string {
  if (c.inTask !== "") return `Already in ${c.inTask}`;
  if (c.ext !== "docx") return c.ext === "doc" ? "An old .doc file: save it as .docx first" : "Not a Word document";
  if (c.otherSite) return "Another site's document";
  if (c.checkedOutTo !== "") return `Checked out to ${c.checkedOutTo}`;
  if (c.stage !== "" && c.stage !== "approved") return "Not approved";
  if (!/^[1-9]\d*\.0$/.test(c.version.trim())) return c.version.trim() === "" ? "Its version could not be read" : REVISION_WORDS;
  return "";
}

// ---- which template a document is on ----------------------------------------------

/** What the three columns say, "" where one is empty or not there. */
export interface TemplateStamp {
  id: string;
  name: string;
  version: string;
}
export type TemplateState = "current" | "older" | "none";

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** On the current version of a template there is now, on an older one (or
 *  on a template that is gone), or none recorded. By the template's ID;
 *  its name only where no id was written. */
export function templateState(s: TemplateStamp, now: TemplateRef[]): TemplateState {
  if (s.id.trim() === "" && s.name.trim() === "") return "none";
  const t = now.find((x) => (s.id.trim() !== "" ? same(x.uid, s.id) : same(x.name, s.name)));
  return t !== undefined && same(t.version, s.version) ? "current" : "older";
}

/** The register's filter: one pick, kept where "has linked documents" is
 *  kept, so a saved view and a shared link carry it. */
export const TEMPLATE_ASKS: { key: string; state: TemplateState; label: string }[] = [
  { key: "__template:older", state: "older", label: "On an older version" },
  { key: "__template:none", state: "none", label: "None recorded" },
  { key: "__template:current", state: "current", label: "On the current version" },
];
export const templateAskOf = (present: string[]): TemplateState | null => TEMPLATE_ASKS.find((a) => present.includes(a.key))?.state ?? null;
/** What the chip and a card say for a pick, "" when it is not one. */
export const templateAskWords = (key: string): string => {
  const a = TEMPLATE_ASKS.find((x) => x.key === key);
  return a === undefined ? "" : `Template: ${a.label.charAt(0).toLowerCase()}${a.label.slice(1)}`;
};

// ---- comments -----------------------------------------------------------------------

export function commentProblem(c: { kind: string; text: string }): string {
  return c.kind === "" ? "What kind of problem it is" : c.text.trim() === "" ? "What is wrong" : "";
}

/** The version's comment in the document's history. */
export function publishComment(o: { template: TemplateRef; taskNo: string; by: string; onBehalfOf: string[]; note: string }): string {
  const listed = o.onBehalfOf.length <= 1 ? (o.onBehalfOf[0] ?? "") : `${o.onBehalfOf.slice(0, -1).join(", ")} and ${o.onBehalfOf[o.onBehalfOf.length - 1]}`;
  const who = `${o.by.trim() || "the owner"}${listed !== "" ? ` on behalf of ${listed}` : ""}`;
  return `Moved to template ${o.template.name} v${o.template.version}, wording unchanged (${o.taskNo}). Accepted by ${who}${o.note.trim() !== "" ? `: ${o.note.trim()}` : "."}`;
}

/** "3 to check, 2 with the owner, 20 published". */
export function countWords(docs: { status: TemplateDocStatus }[]): string {
  const say: [TemplateDocStatus, string][] = [
    ["failed", "not published"],
    ["rejected", "rejected"],
    ["toCheck", "to check"],
    ["withOwner", "with the owner"],
    ["publishing", "publishing"],
    ["converting", "with the converter"],
    ["published", "published"],
    ["removed", "removed"],
  ];
  return say.flatMap(([k, w]) => {
    const n = docs.filter((d) => d.status === k).length;
    return n > 0 ? [`${n} ${w}`] : [];
  }).join(", ");
}

// ---- rows -----------------------------------------------------------------------------

const parse = <T>(raw: string | undefined, fallback: T): T => {
  try {
    const v = JSON.parse(raw ?? "") as T | null;
    return v === null || v === undefined || Array.isArray(v) !== Array.isArray(fallback) ? fallback : v;
  } catch {
    return fallback;
  }
};
const STATUSES = new Set<string>(Object.keys(NEXT));

export interface TaskFields {
  ben_name: string;
  ben_taskno: string;
  ben_siteurl: string;
  ben_listid: string;
  ben_folder: string;
  ben_status: string;
  ben_templatejson: string;
  ben_words: string;
  ben_logjson: string;
  ben_createdbyemail: string;
  ben_createdbyname: string;
  ben_createdat: string;
  ben_closedat: string;
}
export type TaskRow = Partial<TaskFields> & { ben_ltktemplatetaskid: string };

export const taskFields = (t: TemplateTask): TaskFields => ({
  ben_name: t.name,
  ben_taskno: t.no,
  ben_siteurl: t.site,
  ben_listid: t.listId.toLowerCase(),
  ben_folder: t.folder,
  ben_status: t.status,
  ben_templatejson: JSON.stringify(t.template),
  ben_words: t.words,
  ben_logjson: JSON.stringify(t.log.slice(-400)),
  ben_createdbyemail: t.createdByEmail.toLowerCase(),
  ben_createdbyname: t.createdByName,
  ben_createdat: t.createdAt,
  ben_closedat: t.closedAt,
});
export function taskFromRow(r: TaskRow): TemplateTask {
  const status = r.ben_status ?? "";
  return {
    rowId: r.ben_ltktemplatetaskid,
    name: r.ben_name ?? "",
    no: r.ben_taskno ?? "",
    site: r.ben_siteurl ?? "",
    listId: (r.ben_listid ?? "").toLowerCase(),
    folder: r.ben_folder ?? "",
    status: status === "preparing" || status === "closed" || status === "cancelled" ? status : "open",
    template: { uid: "", itemId: 0, name: "", version: "", ...parse<Partial<TemplateRef>>(r.ben_templatejson, {}) },
    words: r.ben_words ?? "",
    log: parse<TemplateLogLine[]>(r.ben_logjson, []),
    createdByEmail: r.ben_createdbyemail ?? "",
    createdByName: r.ben_createdbyname ?? "",
    createdAt: r.ben_createdat ?? "",
    closedAt: r.ben_closedat ?? "",
  };
}

export interface DocFields {
  ben_name: string;
  ben_rowkey: string;
  ben_taskno: string;
  ben_dockey: string;
  ben_siteurl: string;
  ben_listid: string;
  ben_itemid: string;
  ben_uid: string;
  ben_status: string;
  ben_statusat: string;
  ben_reason: string;
  ben_round: string;
  ben_sourceversion: string;
  ben_publishedversion: string;
  ben_ownersjson: string;
  ben_checkjson: string;
  ben_commentsjson: string;
  ben_decisionjson: string;
}
export type DocRowRaw = Partial<DocFields> & { ben_ltktemplatedocid: string };

const cleanUid = (s: string): string => s.replace(/^\{|\}$/g, "").toLowerCase();

/** Only the fields of the given parts, so a save never carries a stale
 *  copy of the rest over somebody else's change. */
export function docFields(d: Partial<TemplateDoc>): Partial<DocFields> {
  const o: Partial<DocFields> = {};
  if (d.name !== undefined) o.ben_name = d.name;
  if (d.taskNo !== undefined && d.key !== undefined) Object.assign(o, { ben_taskno: d.taskNo, ben_dockey: d.key, ben_rowkey: `${d.taskNo}/${d.key}` });
  if (d.site !== undefined) o.ben_siteurl = d.site;
  if (d.listId !== undefined) o.ben_listid = d.listId.toLowerCase();
  if (d.itemId !== undefined) o.ben_itemid = String(d.itemId);
  if (d.uid !== undefined) o.ben_uid = cleanUid(d.uid);
  if (d.status !== undefined) o.ben_status = d.status;
  if (d.statusAt !== undefined) o.ben_statusat = d.statusAt;
  if (d.reason !== undefined) o.ben_reason = d.reason.slice(0, 3900);
  if (d.round !== undefined) o.ben_round = String(d.round);
  if (d.sourceVersion !== undefined) o.ben_sourceversion = d.sourceVersion;
  if (d.publishedVersion !== undefined) o.ben_publishedversion = d.publishedVersion;
  if (d.owners !== undefined) o.ben_ownersjson = JSON.stringify(d.owners);
  if (d.check !== undefined) o.ben_checkjson = d.check === null ? "" : JSON.stringify(d.check);
  if (d.comments !== undefined) o.ben_commentsjson = JSON.stringify(d.comments);
  if (d.decision !== undefined) o.ben_decisionjson = d.decision === null ? "" : JSON.stringify(d.decision);
  return o;
}
export function docFromRow(r: DocRowRaw): TemplateDoc {
  const check = parse<Partial<TemplateCheck>>(r.ben_checkjson, {});
  const decision = parse<Partial<TemplateDecision>>(r.ben_decisionjson, {});
  return {
    rowId: r.ben_ltktemplatedocid,
    name: r.ben_name ?? "",
    taskNo: r.ben_taskno ?? "",
    key: r.ben_dockey ?? "",
    site: r.ben_siteurl ?? "",
    listId: (r.ben_listid ?? "").toLowerCase(),
    itemId: Number(r.ben_itemid ?? 0) || 0,
    uid: cleanUid(r.ben_uid ?? ""),
    // a status this build does not know is never acted on
    status: STATUSES.has(r.ben_status ?? "") ? (r.ben_status as TemplateDocStatus) : "removed",
    statusAt: r.ben_statusat ?? "",
    reason: r.ben_reason ?? "",
    round: Number(r.ben_round ?? 0) || 0,
    sourceVersion: r.ben_sourceversion ?? "",
    publishedVersion: r.ben_publishedversion ?? "",
    owners: parse<Named[]>(r.ben_ownersjson, []),
    check: check.at === undefined ? null : { hash: "", diff: null, converter: null, problem: "", byHand: false, ...check, at: check.at },
    comments: parse<TemplateComment[]>(r.ben_commentsjson, []),
    decision: decision.what === undefined ? null : { by: "", onBehalfOf: [], at: "", note: "", ...decision, what: decision.what },
  };
}

/** What waits for this person to accept: theirs by the owners asked. */
export const waitsForMe = (docs: TemplateDoc[], myEmail: string): TemplateDoc[] =>
  myEmail === "" ? [] : docs.filter((d) => d.status === "withOwner" && d.owners.some((o) => o.email.trim().toLowerCase() === myEmail.trim().toLowerCase()));
