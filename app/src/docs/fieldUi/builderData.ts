// The field-interface builder's LIVE reads: the Documents configuration
// as the builder needs it, a term set's walk, and the one read of an
// interface's approved documents that Check, the template and "Tick
// only values with documents" all share. Settings only — the frontline
// page reads none of this (field-interface-plan-2026-11-29.md, stage 4).

import { parseOrgTree } from "../../../../shared/schema/meeting";
import { orgJson } from "../../store/config";
import { renderListPage } from "../data";
import { docsConfig } from "../docsStore";
import { columnOffered, deriveTypeStates, emptySiteDictionary, isDateColumn, isRegisterLibrary, siteKey, termsForStage } from "../model";
import { LIBRARY_SLOT, VERSION_FIELD, buildRenderViewXml, isNonCurrentStatus } from "../rows";
import { cachedTermPaths, fetchTermsInSet } from "../sp";
import { termFilterFields } from "../viewFeed";
import type { BuilderColumn, BuilderContext } from "./builderModel";
import { FieldColumn, FieldInterface, TermLike, libraryAsk, rowAtPlace } from "./model";
import { OTHER_CAP } from "./page";

const PERSON_ROLES = new Set(["owner", "approvers", "reviewers"]);
/** The list's own words for two columns (question 7: "the document,
 *  type and approved date"). */
const LIST_LABELS: Record<string, string> = { docType: "Type", effectiveDate: "Approved" };

/** The status values that mean "approved": what the lifecycle mapping
 *  says; with no mapping, every value that is not draft / in review /
 *  superseded / obsolete — the Documents register's own reading. */
async function approvedStatuses(siteUrl: string, setId: string, mapped: Set<string>): Promise<string[]> {
  if (setId === "") return [];
  const r = await fetchTermsInSet(siteUrl, setId);
  const rows = Array.isArray((r.data as { value?: unknown[] } | null)?.value) ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[]) : [];
  const list: { id: string; label: string }[] = [];
  for (const t of rows) {
    const names = t.labels as { name?: string; isDefault?: boolean }[] | undefined;
    const def = Array.isArray(names) ? (names.find((l) => l.isDefault) ?? names[0]) : undefined;
    const name = (def?.name ?? "").trim();
    if (name !== "" && typeof t.id === "string") list.push({ id: t.id, label: name });
  }
  return mapped.size > 0 ? list.filter((t) => mapped.has(t.id.toLowerCase())).map((t) => t.label) : list.map((t) => t.label).filter((l) => !isNonCurrentStatus(l));
}

export async function loadBuilderContext(): Promise<BuilderContext> {
  const { app, libraries } = await docsConfig();
  const dict = deriveTypeStates(app.sites[siteKey(app.siteUrl)] ?? emptySiteDictionary(), libraries);
  const libs = libraries
    .filter(isRegisterLibrary)
    .map((l) => ({
      listId: l.listId.toLowerCase(),
      title: l.config.title !== "" ? l.config.title : l.name,
      uatOnly: l.config.uatOnly === true,
      // every library has a version and a modified date, whatever its columns
      carries: [...new Set([...l.config.columns.map((c) => c.internal), "Modified", VERSION_FIELD])],
    }));
  const orgCols = [...new Set(libraries.flatMap((l) => l.config.columns.filter((c) => c.role === "orgUnit").map((c) => c.internal)))];
  const termColumns: BuilderColumn[] = [];
  if (orgCols.length > 0 && app.orgSetId !== "") termColumns.push({ key: "org", label: "Organisation", cols: orgCols, setId: app.orgSetId });
  const statusCol = dict.columns.find((c) => c.role === "status");
  for (const c of dict.columns) {
    if (!columnOffered(c) || c.termSetId === "" || c.role === "orgUnit" || c.role === "status") continue;
    termColumns.push({ key: c.internal, label: c.label !== "" ? c.label : c.internal, cols: [c.internal], setId: c.termSetId });
  }
  const typeCol = dict.columns.find((c) => c.role === "docType" && c.termSetId !== "");
  const listColumns: FieldColumn[] = dict.columns
    .filter((c) => columnOffered(c) && c.role !== "status" && c.role !== "linkedDocuments")
    .map((c) => ({ internal: c.internal, label: LIST_LABELS[c.role] ?? (c.label !== "" ? c.label : c.internal), kind: isDateColumn(c) ? ("date" as const) : PERSON_ROLES.has(c.role) ? ("person" as const) : ("text" as const) }));
  listColumns.push({ internal: VERSION_FIELD, label: "Version", kind: "text" }, { internal: LIBRARY_SLOT, label: "Library", kind: "text" }, { internal: "Modified", label: "Modified", kind: "date" });
  const approved = statusCol ? await approvedStatuses(app.siteUrl, statusCol.termSetId, new Set(termsForStage(dict, "approved").map((id) => id.toLowerCase()))) : [];
  const role = (r: string): string => dict.columns.find((c) => c.role === r)?.internal ?? "";
  return {
    siteUrl: app.siteUrl,
    libraries: libs,
    termColumns,
    listColumns,
    status: { col: statusCol?.internal ?? "", approved },
    orgKey: termColumns.some((c) => c.key === "org") ? "org" : "",
    typeKey: typeCol?.internal ?? "",
    defaultColumns: [role("docType"), role("effectiveDate")].filter((i) => i !== ""),
  };
}

/** A term set's walk. A partial walk is still returned — the builder
 *  shows what it got — with `partial` saying so. */
export async function termNodes(siteUrl: string, setId: string): Promise<{ nodes: TermLike[]; partial: boolean }> {
  if (setId === "") return { nodes: [], partial: false };
  const walk = await cachedTermPaths(siteUrl, setId, 6, 6000);
  return { nodes: walk.nodes, partial: walk.truncated || (walk.failed ?? 0) > 0 };
}

export interface ScopeRead {
  rows: { name: string; values: Record<string, string> }[];
  /** More than the cap: nothing can be said of the whole scope. */
  tooLarge: boolean;
}

/** Every approved document an interface covers — its libraries, its
 *  pre-filters, approved only — each with the term ids of every step's
 *  column. Read in pages; past `OTHER_CAP` it stops and says the scope
 *  is too large. */
export async function readScope(d: FieldInterface, onCount: (n: number) => void): Promise<ScopeRead> {
  const rows: ScopeRead["rows"] = [];
  let read = 0;
  for (const lib of d.libraries) {
    const ask = libraryAsk(d, [], lib, "");
    if (ask === null) continue;
    const carried = new Set(lib.carries);
    const fields = [...new Set([...ask.fields, ...termFilterFields(d.steps, carried)])];
    let next = "";
    do {
      const xml = buildRenderViewXml({ termFilters: ask.termFilters, fields, rowLimit: 500, sortName: true, asc: true });
      const p = await renderListPage(d.siteUrl, lib.listId, xml, next);
      if (p.error !== "") throw new Error(p.error);
      read += p.rows.length;
      for (const r of p.rows) if (rowAtPlace(d, [], r.values)) rows.push({ name: r.name, values: r.values });
      onCount(rows.length);
      if (read > OTHER_CAP) return { rows: [], tooLarge: true };
      next = p.next;
    } while (next !== "");
  }
  return { rows, tooLarge: false };
}

/** The LeanBoard sites, for a super admin choosing whose interface a
 *  new one is. */
export async function leanBoardSites(): Promise<string[]> {
  return parseOrgTree(await orgJson()).map((s) => s.site);
}
