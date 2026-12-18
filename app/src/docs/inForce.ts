// "Show only approved" means "has an approved version in force" (issue
// review 2026-12-17, issue 15). SharePoint answers each person with the
// newest version they may see: a reader gets the published copy
// (Approved), anyone with draft rights gets the draft of a revision
// (Draft, In review) — so an approved document under revision dropped
// out of the list for the very people managing it. A revision starts
// only from Approved (the lifecycle's `revise`), and a document never
// approved is version 0.x, so the row's own version tells the two apart.
// Pure: read by the register, the documents card and the viewer.

import type { LifecycleStage } from "./model";

/** What a status says, for this rule: in force, being worked on, ended,
 *  or nothing known. */
export type StatusKind = "approved" | "working" | "ended" | "";

/** The stages a document is being worked on in. */
export const WORKING_STAGES: LifecycleStage[] = ["draft", "inReview", "inApproval", "inOwnerApproval"];

export function kindOfStage(stage: LifecycleStage | ""): StatusKind {
  if (stage === "approved") return "approved";
  if (stage === "superseded" || stage === "obsolete") return "ended";
  return stage !== "" && WORKING_STAGES.includes(stage) ? "working" : "";
}

/** The same reading from a status LABEL, where a site has mapped no
 *  stages — the words the status glyphs and `isNonCurrentStatus` go by,
 *  so they cannot disagree. Any other label is the site's word for
 *  current. */
export function kindOfLabel(label: string): StatusKind {
  const l = label.split(";")[0]!.trim();
  if (l === "") return "";
  if (/\b(superseded|obsolete|retired)\b/i.test(l)) return "ended";
  if (/\b(draft|in review|awaiting)\b/i.test(l)) return "working";
  return "approved";
}

/** The whole number of a version label: "2.3" → 2; 0 when there is none
 *  or it cannot be read. */
export function majorOf(version: string): number {
  const m = /^\s*(\d+)(?:\.\d+)?\s*$/.exec(version);
  return m ? Number(m[1]) : 0;
}

/** The approved version a row being worked on is a REVISION of — its
 *  major — or 0: for a document never approved (0.x), and for a row
 *  that is not being worked on. */
export function revisionOf(kind: StatusKind, version: string): number {
  return kind === "working" ? majorOf(version) : 0;
}

/** Has this row an approved version in force? Approved itself, or the
 *  draft of a revision of an approved document. */
export function inForce(kind: StatusKind, version: string): boolean {
  return kind === "approved" || revisionOf(kind, version) > 0;
}

/** The words beside a row's status: "revision of v2.0". */
export const revisionWords = (major: number): string => `revision of v${major}.0`;

/** The words at the head of the viewer for a person shown the draft. */
export const draftOfRevisionWords = (major: number): string => `This is the draft of a revision. v${major}.0 is the approved version in force.`;

/** Where an earlier version of a file opens: SharePoint's history
 *  address (a new tab; an Office file downloads — old versions have no
 *  web viewer). `versionId` is SharePoint's own where known, else it is
 *  major × 512 + minor. "" when it cannot be formed. */
export function historyUrl(site: string, serverUrl: string, versionId: number): string {
  let origin = "";
  try {
    origin = new URL(site).origin;
  } catch {
    return "";
  }
  if (versionId <= 0 || serverUrl === "") return "";
  const webPath = site.replace(origin, "").replace(/\/$/, "");
  const rel = serverUrl.startsWith(webPath) ? serverUrl.slice(webPath.length).replace(/^\//, "") : serverUrl.replace(/^\//, "");
  return `${site.replace(/\/$/, "")}/_vti_history/${versionId}/${rel}`;
}
