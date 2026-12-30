// A document's columns, held while its content is replaced (Ben,
// 2026-12-30, moving documents to new templates). A Word file carries
// property values of its own, and SharePoint may take them over the
// document's when the file is written over it. So: the columns as they
// were, what differs afterwards, and the writes that put them back
// inside the same check-out. Pure; `readColumns` is the one read.

import { AddFieldValue, SYSTEM_FIELDS, SpField, prefillFromItem, spErrorText, splitAddWrites, taxonomyTermsOf, validateItemErrors } from "./model";
import { savedTerms } from "./ingestionModel";
import { buildRenderViewXml } from "./rows";

export interface HeldColumn {
  internal: string;
  title: string;
  /** What is compared: ids and moments, never a label that may be
   *  reworded. "" = empty. */
  key: string;
  /** What a person reads. */
  shown: string;
  /** The write that puts it back; null = this type cannot be written. */
  write: AddFieldValue | null;
}
export type Held = Map<string, HeldColumn>;

/** The columns to hold: the library's own ones, and Title. Never
 *  SharePoint's: "Checked Out To" changes BECAUSE the document is checked
 *  out for the replacing (measured 2026-12-30). */
export function columnsToHold(fields: SpField[], carried: string[]): SpField[] {
  const ours = new Set([...carried, "Title"]);
  return fields.filter((f) => ours.has(f.internal) && f.internal !== "ID" && !SYSTEM_FIELDS.has(f.internal));
}

export type PeopleOf = Map<string, { email: string; name: string }[]>;
/** A term's NAME by its id, column by column. The item read cannot be
 *  asked: for a single-term column it gives the number of a list entry
 *  ("14") as the label (measured 2026-12-30). */
export type TermNamesOf = Map<string, Map<string, string>>;

const isPerson = (f: SpField): boolean => f.type === "User" || f.type === "UserMulti";
const str = (v: unknown): string => (typeof v === "string" ? v : v === null || v === undefined ? "" : String(v));

/** One item's values, column by column. `people`: the e-mails, which the
 *  item read does not carry (it has ids only). `names`: the same for terms. */
export function holdColumns(item: Record<string, unknown>, fields: SpField[], people: PeopleOf, names: TermNamesOf): Held {
  const pre = prefillFromItem(item, fields);
  const out: Held = new Map();
  for (const f of fields) {
    const raw = item[f.internal];
    const put = (key: string, shown: string, write: AddFieldValue | null) =>
      out.set(f.internal, {
        internal: f.internal,
        title: f.title,
        key,
        shown,
        write: write !== null && key === "" ? { internal: f.internal, kind: write.kind, clear: true } : write,
      });
    if (f.isTaxonomy) {
      const known = names.get(f.internal);
      const terms = (pre.get(f.internal)?.terms ?? []).map((t) => ({ termId: t.termId, label: known?.get(t.termId.toLowerCase()) ?? "" }));
      // a term whose name did not come back is not written: its number
      // would go in as its name
      const named = terms.every((t) => t.label !== "");
      const multi = f.type === "TaxonomyFieldTypeMulti";
      put(
        terms.map((t) => t.termId.toLowerCase()).sort().join(","),
        terms.map((t) => t.label || t.termId).join("; "),
        named ? { internal: f.internal, kind: "taxonomy", multi, terms, label: terms[0]?.label, termId: terms[0]?.termId } : null
      );
    } else if (isPerson(f)) {
      const ids = item[`${f.internal}Id`];
      const list = (Array.isArray(ids) ? ids : [ids]).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      const who = people.get(f.internal) ?? [];
      // somebody whose e-mail did not come back cannot be written again
      const whole = who.length === list.length && who.every((p) => p.email !== "");
      put(list.sort((a, b) => a - b).join(","), who.map((p) => p.name || p.email).join("; "), whole ? { internal: f.internal, kind: "person", people: who } : null);
    } else if (f.type === "DateTime") {
      const t = Date.parse(str(raw));
      const day = pre.get(f.internal)?.text ?? "";
      put(Number.isNaN(t) ? "" : String(t), day, { internal: f.internal, kind: "date", text: day });
    } else if (f.type === "MultiChoice") {
      const list = Array.isArray(raw) ? raw.map(str).filter((x) => x !== "") : [];
      put([...list].sort().join(";#"), list.join("; "), { internal: f.internal, kind: "text", text: `;#${list.join(";#")};#` });
    } else if (f.type === "Boolean") {
      put(raw === true ? "1" : "0", raw === true ? "Yes" : "No", { internal: f.internal, kind: "text", text: raw === true ? "1" : "0" });
    } else if (f.type === "URL") {
      const u = (raw ?? {}) as { Url?: unknown; Description?: unknown };
      const text = str(u.Url) === "" ? "" : `${str(u.Url)}, ${str(u.Description) || str(u.Url)}`;
      put(text, str(u.Url), { internal: f.internal, kind: "text", text });
    } else if (["Text", "Note", "Choice", "Number", "Currency"].includes(f.type)) {
      const text = str(raw).trim();
      put(text, text, { internal: f.internal, kind: "text", text });
    } else {
      const other = item[f.internal] ?? item[`${f.internal}Id`] ?? "";
      put(typeof other === "object" ? JSON.stringify(other) : str(other), typeof other === "object" ? "…" : str(other), null);
    }
  }
  return out;
}

export interface ColumnChange {
  before: HeldColumn;
  after: HeldColumn;
}

/** The columns that no longer hold what they held. */
export function changedColumns(before: Held, after: Held, except: string[] = []): ColumnChange[] {
  const out: ColumnChange[] = [];
  for (const [internal, b] of before) {
    const a = after.get(internal);
    if (a !== undefined && a.key !== b.key && !except.includes(internal)) out.push({ before: b, after: a });
  }
  return out;
}

/** The terms that are the same term but no longer READ the same: what a
 *  write that sent a wrong name would leave behind. */
export function renamedTerms(before: Held, after: Held): ColumnChange[] {
  const out: ColumnChange[] = [];
  const words = (c: HeldColumn) => c.shown.split("; ").sort().join("; ");
  for (const [internal, b] of before) {
    const a = after.get(internal);
    if (b.write?.kind === "taxonomy" && a !== undefined && a.key === b.key && words(a) !== words(b)) out.push({ before: b, after: a });
  }
  return out;
}

/** The writes that put them back, and the ones that cannot be. */
export function putBack(changes: ColumnChange[]): { writes: AddFieldValue[]; cannot: string[] } {
  const writes: AddFieldValue[] = [];
  const cannot: string[] = [];
  for (const { before } of changes) {
    const w = before.write;
    if (w === null || (w.kind === "taxonomy" && w.clear !== true && taxonomyTermsOf(w).length === 0)) cannot.push(before.title);
    else writes.push(w);
  }
  return { writes, cannot };
}

/** Send the writes: "" or SharePoint's reasons. The caller holds the
 *  check-out where the library asks for one. */
export async function applyWrites(site: string, listId: string, itemId: number, writes: AddFieldValue[]): Promise<string> {
  const { connectorPatchItem, validateUpdateListItem } = await import("./sp");
  const { formValues, patch } = splitAddWrites(writes);
  const refusals: string[] = [];
  if (formValues.length > 0) {
    const w = await validateUpdateListItem(site, listId, itemId, formValues, false);
    const errs = validateItemErrors(w.data);
    if (!w.ok || errs.length > 0) refusals.push(errs.map((e) => `${e.field}: ${e.message}`).join("; ") || spErrorText(w.status).slice(0, 300) || "refused");
  }
  if (Object.keys(patch).length > 0) {
    const w = await connectorPatchItem(site, listId, itemId, patch);
    if (!w.ok) refusals.push(spErrorText(w.status).slice(0, 300) || "refused");
  }
  return refusals.join("; ");
}

const cut = (s: string): string => (s === "" ? "empty" : `“${s.length > 60 ? `${s.slice(0, 59)}…` : s}”`);
export const changeLine = (c: ColumnChange): string => `${c.before.title}: ${cut(c.before.shown)} became ${cut(c.after.shown)}`;

/** The columns of one document as they stand now. Throws with
 *  SharePoint's reason: a snapshot that is not whole must stop the step. */
export async function readColumns(site: string, listId: string, itemId: number, fields: SpField[]): Promise<Held> {
  const [{ fetchListItem }, { renderListPage }] = await Promise.all([import("./sp"), import("./data")]);
  const item = await fetchListItem(site, listId, itemId);
  if (!item.ok) throw new Error(item.status);
  const people: PeopleOf = new Map();
  const names: TermNamesOf = new Map();
  const cols = fields.filter((f) => isPerson(f) || f.isTaxonomy).map((f) => f.internal);
  if (cols.length > 0) {
    const page = await renderListPage(site, listId, buildRenderViewXml({ idIn: [itemId], fields: cols, rowLimit: 1 }));
    if (page.error !== "") throw new Error(page.error);
    const values = page.rows[0]?.values ?? {};
    for (const f of fields) {
      const c = f.internal;
      if (f.isTaxonomy) {
        const { terms } = savedTerms(values[c] ?? "", values[`${c}#termid`] ?? "", []);
        names.set(c, new Map(terms.map((t) => [t.termId.toLowerCase(), t.label])));
      } else if (isPerson(f)) {
        const who = (values[c] ?? "").split(";").map((s) => s.trim());
        const mails = (values[`${c}#email`] ?? "").split(";").map((s) => s.trim()).filter((s) => s !== "");
        people.set(c, mails.map((email, i) => ({ email, name: who[i] ?? email })));
      }
    }
  }
  return holdColumns((item.data ?? {}) as Record<string, unknown>, fields, people, names);
}
