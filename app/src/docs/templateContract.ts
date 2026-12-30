// The files LeanBoard and the converter share, version 1.1
// (docs/template-change-contract.md): what LeanBoard writes into a task's
// folder, and the reading of what the converter leaves there. Pure. What
// comes back is DATA: read field by field, shown as text, and no path in
// it is ever followed.

import type { HeldColumn } from "./columnSnapshot";
import type { SpField } from "./model";
import { ConverterResult, Named, TemplateComment, TemplateRef, sourcePath } from "./templateTaskModel";
import { stampText } from "./versionStampModel";

export const CONTRACT_VERSION = "1.1";
/** A result has the same shape in both. */
const READS = new Set(["1.0", "1.1"]);

export interface ManifestColumn {
  label: string;
  /** The contract's own words for a SharePoint column type. */
  type: string;
  value: unknown;
  /** What a reader would see on the page. */
  text: string;
}

export interface ManifestDoc {
  docKey: string;
  title: string;
  documentType: string;
  source: { siteUrl: string; libraryId: string; itemId: number; uniqueId: string; fileName: string; webUrl: string; version: string; file: string };
  /** The version it is expected to be published as, and what DMS Version
   *  will then say. */
  expectedVersion: string;
  dmsVersion: string;
  columns: Record<string, ManifestColumn>;
}

const PLAIN: Record<string, string> = { Text: "text", Note: "note", Number: "number", Currency: "number", Choice: "choice", MultiChoice: "multichoice", URL: "url" };

/** One column as the converter reads it; null = it holds nothing. */
export function manifestColumn(f: SpField, h: HeldColumn): ManifestColumn | null {
  if (h.key === "") return null;
  const label = h.title;
  const text = h.shown;
  const w = h.write;
  if (f.isTaxonomy) {
    const terms = (w?.terms ?? []).map((t) => ({ id: t.termId, label: t.label }));
    const multi = f.type === "TaxonomyFieldTypeMulti";
    return { label, type: multi ? "multimanagedmetadata" : "managedmetadata", value: multi ? terms : (terms[0] ?? null), text };
  }
  if (f.type === "User" || f.type === "UserMulti") {
    const people = (w?.people ?? []).map((p) => ({ name: p.name, email: p.email }));
    return { label, type: f.type === "UserMulti" ? "multiperson" : "person", value: f.type === "UserMulti" ? people : (people[0] ?? null), text };
  }
  if (f.type === "DateTime") return { label, type: "date", value: w?.text ?? "", text };
  if (f.type === "Boolean") return { label, type: "boolean", value: h.key === "1", text };
  return { label, type: PLAIN[f.type] ?? "other", value: text, text };
}

/** An approved document at 3.0 is published as 4.0: it is at rest, not
 *  checked out, so this is not `nextVersion`'s question. */
export const followingMajor = (version: string): string => `${Math.floor(Number(version) || 0) + 1}.0`;

export function manifestDoc(o: {
  key: string;
  title: string;
  documentType: string;
  site: string;
  listId: string;
  itemId: number;
  uid: string;
  fileName: string;
  serverUrl: string;
  version: string;
  words: string;
  columns: Record<string, ManifestColumn>;
}): ManifestDoc {
  const expected = followingMajor(o.version);
  return {
    docKey: o.key,
    title: o.title,
    documentType: o.documentType,
    source: {
      siteUrl: o.site,
      libraryId: o.listId.toLowerCase(),
      itemId: o.itemId,
      uniqueId: o.uid,
      fileName: o.fileName,
      webUrl: `${new URL(o.site).origin}${encodeURI(o.serverUrl)}`,
      version: o.version,
      file: sourcePath(o.key),
    },
    expectedVersion: expected,
    dmsVersion: stampText(expected, o.words),
    columns: o.columns,
  };
}

/** The file a template is copied to: its own name, cut to what every
 *  file system takes. */
export const templateFile = (t: TemplateRef): string => `template/${t.name.replace(/[^\w .()&+-]/g, "_").slice(0, 120)}.docx`;

export const manifestJson = (o: { taskNo: string; at: string; by: Named; template: TemplateRef; documents: ManifestDoc[] }): string =>
  JSON.stringify(
    {
      schemaVersion: CONTRACT_VERSION,
      taskId: o.taskNo,
      createdUtc: o.at,
      createdBy: { name: o.by.name, email: o.by.email },
      template: { itemId: o.template.itemId, uniqueId: o.template.uid, name: o.template.name, version: o.template.version, file: templateFile(o.template) },
      documents: o.documents,
    },
    null,
    2
  );

/** A round: which documents, and what was said about each. */
export const requestJson = (o: { taskNo: string; round: number; at: string; by: Named; documents: { key: string; feedback: TemplateComment[] }[] }): string =>
  JSON.stringify(
    {
      schemaVersion: CONTRACT_VERSION,
      taskId: o.taskNo,
      round: o.round,
      createdUtc: o.at,
      requestedBy: { name: o.by.name, email: o.by.email },
      documents: o.documents.map((d) => ({
        docKey: d.key,
        feedback: d.feedback.map((c) => ({ commentId: c.id, category: c.kind, location: c.where, comment: c.text })),
      })),
    },
    null,
    2
  );

export const cancelledJson = (o: { taskNo: string; at: string; by: Named }): string =>
  JSON.stringify({ schemaVersion: CONTRACT_VERSION, taskId: o.taskNo, cancelledUtc: o.at, cancelledBy: { name: o.by.name, email: o.by.email } }, null, 2);

export interface ReadResult {
  result: ConverterResult | null;
  /** Its answers to the comments it was sent, by comment id. */
  answers: Map<string, { outcome: string; note: string }>;
  /** Why the file cannot be used; "" = it can. */
  problem: string;
}

const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.slice(0, 200).map(obj) : []);
const text = (v: unknown, most = 600): string => (typeof v === "string" ? v.slice(0, most) : "");

/** `<docKey>.result.json`, held to the task, round and document it lies
 *  under. */
export function readResult(raw: string, want: { taskNo: string; round: number; key: string }): ReadResult {
  const bad = (problem: string): ReadResult => ({ result: null, answers: new Map(), problem });
  let o: Record<string, unknown>;
  try {
    o = obj(JSON.parse(raw.replace(/^\uFEFF/, "")));
  } catch {
    return bad("The converter's result file is not readable JSON.");
  }
  if (!READS.has(String(o.schemaVersion))) return bad(`The converter's result is written to version ${text(o.schemaVersion, 20) || "?"} of the shared format. LeanBoard reads ${CONTRACT_VERSION}.`);
  if (o.taskId !== want.taskNo || o.docKey !== want.key || Number(o.round) !== want.round)
    return bad(`The converter's result is for another document or round (${text(o.taskId, 20)} ${text(o.docKey, 10)}, round ${String(o.round ?? "?").slice(0, 4)}).`);
  if (o.status !== "ready" && o.status !== "needs_attention") return bad("The converter's result does not say whether the document is ready.");
  const answers = new Map(list(o.feedbackResponse).map((f) => [text(f.commentId, 20), { outcome: text(f.outcome, 60), note: text(f.note) }]));
  return {
    problem: "",
    answers,
    result: {
      ready: o.status === "ready",
      checks: list(o.checks).map((c) => ({ name: text(c.name, 200) || text(c.id, 40), result: text(c.result, 20), detail: text(c.detail) })),
      exceptions: list(o.exceptions).map((x) => ({
        code: text(x.code, 60),
        severity: text(x.severity, 20),
        message: text(x.message),
        where: text(x.outputLocation, 200) || text(x.sourceLocation, 200),
      })),
    },
  };
}

/** What the converter wants a person to look at. */
export const converterWarnings = (r: ConverterResult | null): { message: string; where: string; blocking: boolean }[] =>
  r === null
    ? []
    : [
        ...r.exceptions.filter((x) => x.severity !== "info").map((x) => ({ message: x.message || x.code, where: x.where, blocking: x.severity === "blocking" })),
        ...r.checks.filter((c) => c.result === "fail" || c.result === "warn").map((c) => ({ message: c.detail !== "" ? `${c.name}: ${c.detail}` : c.name, where: "", blocking: c.result === "fail" })),
      ];
