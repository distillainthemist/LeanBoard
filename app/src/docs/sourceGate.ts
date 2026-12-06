// The facts the source-download rule needs, gathered once for every
// door into the viewer (issue review 2026-12-02, issue 4; Ben,
// 2026-12-06: all five doors, one rule). The viewer already reads a
// document's details itself — its type, version and status come from
// there, never from the row a door happened to hold. The rule is
// docs/sourceDownload.ts; this file only fetches.
//
// Loaded on demand: a document whose type is not ticked costs one look
// at the configuration the app already holds, and nothing more.

import { docsConfig } from "./docsStore";
import { siteKey, stageOfTerm } from "./model";
import { cachedTermPaths } from "./sp";
import { sourceDownloadVerdict, SourceVerdict } from "./sourceDownload";

const NONE: SourceVerdict = { offer: false, why: "" };

export async function sourceVerdictFor(a: {
  site: string;
  ext: string;
  /** internal → term ids, from the document's details. */
  termIds: Record<string, string[]>;
  /** internal → display text, from the document's details. */
  values: Record<string, string>;
  version: string;
  heldByMe: boolean;
  viewOnly: boolean;
}): Promise<SourceVerdict> {
  if (a.ext === "pdf" || a.ext === "") return NONE;
  const { app } = await docsConfig();
  const dict = app.sites[siteKey(a.site)] ?? app.sites[Object.keys(app.sites)[0] ?? ""];
  if (dict === undefined) return NONE;
  const typeCol = dict.columns.find((c) => c.role === "docType");
  const allowed = typeCol?.sourceTypes ?? [];
  // nothing ticked — every install until an admin ticks a type
  if (typeCol === undefined || allowed.length === 0) return NONE;
  const typeIds = a.termIds[typeCol.internal] ?? [];
  if (typeIds.length === 0) return NONE;

  const typeNodes = typeCol.termSetId !== "" ? (await cachedTermPaths(a.site, typeCol.termSetId, 6, 6000).catch(() => ({ nodes: [] }))).nodes : [];

  // the status by ID; by its name only where the details gave no id
  const statusCol = dict.columns.find((c) => c.role === "status");
  let statusId = statusCol !== undefined ? ((a.termIds[statusCol.internal] ?? [])[0] ?? "") : "";
  if (statusId === "" && statusCol !== undefined && statusCol.termSetId !== "") {
    const label = (a.values[statusCol.internal] ?? "").split(";")[0].trim().toLowerCase();
    if (label !== "") {
      const terms = (await cachedTermPaths(a.site, statusCol.termSetId, 6, 6000).catch(() => ({ nodes: [] }))).nodes;
      statusId = terms.find((n) => n.labels[n.labels.length - 1].toLowerCase() === label)?.id ?? "";
    }
  }
  const stage = statusId !== "" ? stageOfTerm(dict, statusId) : "";

  return sourceDownloadVerdict({
    ext: a.ext,
    allowed,
    typeNodes,
    typeIds,
    version: a.version,
    stage,
    heldByMe: a.heldByMe,
    viewOnly: a.viewOnly,
  });
}
