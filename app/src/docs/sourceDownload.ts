// The source file of a document, for the document types an admin ticks
// (issue review 2026-12-02, issue 4).
//
// Since 2026-10-06 the viewer saves a document's PDF version and
// nothing else (FR-DI-006/007: readers get a rendition, never the
// editable source). A TEMPLATE is a working file — a risk assessment is
// filled in, somewhere outside LeanBoard — so the rule failed for it.
// This is the recorded exception: Settings → Documents → Source file
// download ticks the document types whose source may be downloaded;
// none is ticked by default; and only the PUBLISHED copy is offered.
//
// Pure: one verdict for every door into the viewer.

import { TermLike, TermPick, ticksOf } from "./filterModel";

/** The ticked types as the Documents configuration holds them:
 *  `[{ t: termId, o?: 1 }]` — `o` = the type itself and no sub-type. */
export function parseSourceTypes(raw: unknown): TermPick[] {
  if (!Array.isArray(raw)) return [];
  const out: TermPick[] = [];
  const seen = new Set<string>();
  for (const item of raw as unknown[]) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const id = typeof o.t === "string" ? o.t.trim() : "";
    if (id === "" || seen.has(id.toLowerCase())) continue;
    seen.add(id.toLowerCase());
    out.push({ id, only: o.o === 1 || o.o === true });
  }
  return out;
}

export function serializeSourceTypes(picks: TermPick[]): { t: string; o?: 1 }[] {
  return picks.map((p) => (p.only ? { t: p.id, o: 1 } : { t: p.id }));
}

export interface SourceAsk {
  /** The file's extension, lower-case ("xlsx"). */
  ext: string;
  /** The types ticked in Settings. */
  allowed: TermPick[];
  /** The Document type vocabulary, as walked — a ticked type covers the
   *  types under it. */
  typeNodes: TermLike[];
  /** The document's own type (term ids). */
  typeIds: string[];
  /** The version this person sees ("3.0"). */
  version: string;
  /** The lifecycle stage of its status ("approved", "draft", …; "" =
   *  none, as for a working document). */
  stage: string;
  /** Checked out to this person: they see their own working copy. */
  heldByMe: boolean;
  /** SharePoint lets this person view, not download. */
  viewOnly: boolean;
}

export type SourceVerdict =
  /** "Download file" saves the source. */
  | { offer: true }
  /** Not offered. `why` = said on a greyed item; "" = nothing shown
   *  (the type is not ticked, or the source is already what Download
   *  saves). */
  | { offer: false; why: string };

const idKey = (id: string): string => id.trim().replace(/^\{|\}$/g, "").toLowerCase();

/** Is this document's type among those ticked — itself, or under a
 *  ticked parent? */
export function typeIsTicked(allowed: TermPick[], typeNodes: TermLike[], typeIds: string[]): boolean {
  if (allowed.length === 0 || typeIds.length === 0) return false;
  const ticks = new Set([...ticksOf(typeNodes, allowed)].map(idKey));
  return typeIds.some((id) => ticks.has(idKey(id)));
}

/** May this person download the document's source file, and if not,
 *  what are they told? Only the PUBLISHED copy is offered (Q3): the
 *  copy they see is a major version whose status is an approved one. */
export function sourceDownloadVerdict(a: SourceAsk): SourceVerdict {
  // a PDF's source IS what Download saves
  if (a.ext === "pdf" || a.ext === "") return { offer: false, why: "" };
  if (!typeIsTicked(a.allowed, a.typeNodes, a.typeIds)) return { offer: false, why: "" };
  if (a.viewOnly) return { offer: false, why: "Your access to this library is view-only, so the file cannot be downloaded." };
  if (a.heldByMe) return { offer: false, why: "You have this document checked out. The file can be downloaded once it is published." };
  if (a.stage === "superseded" || a.stage === "obsolete") return { offer: false, why: `This document is ${a.stage}. Its file is no longer offered.` };
  // approved, and past its published version by no words of anybody's
  // (who may edit it changed, or a publish was refused): not a revision
  if (!/^\d+\.0$/.test(a.version.trim()) && a.stage === "approved") return { offer: false, why: "Its latest version is not a published one. The file can be downloaded once it is published." };
  if (!/^\d+\.0$/.test(a.version.trim())) return { offer: false, why: "A revision is in progress. The file can be downloaded once it is published." };
  if (a.stage !== "approved") return { offer: false, why: "Only an approved, published document's file can be downloaded." };
  return { offer: true };
}

/** What the Settings line says of the ticked types. */
export function sourceTypesSummary(picks: TermPick[], nameOf: (id: string) => string): string {
  if (picks.length === 0) return "No document type may be downloaded as its source file. Every download is the PDF version.";
  const names = picks.map((p) => `${nameOf(p.id)}${p.only ? " only" : ""}`);
  const shown = names.length > 4 ? `${names.slice(0, 4).join(", ")} + ${names.length - 4} more` : names.join(", ");
  return `${picks.length === 1 ? "One document type" : `${picks.length} document types`} may be downloaded as the source file: ${shown}.`;
}
