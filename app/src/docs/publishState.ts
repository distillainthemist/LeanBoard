// "Approved here, not published in SharePoint" (issue review 2026-12-21,
// issue 3). PURE. On a library under content approval a reader-facing
// step publishes as part of the act; when SharePoint refuses, the
// document reads Approved in the app while readers keep seeing the
// previous version. Until this, that state was said once, in the
// step's own dialog, and then nothing knew of it.

import { HOUSEKEEPING } from "./liveCheckModel";

/** The stages every reader is meant to see. */
export const READER_FACING_STAGES = new Set(["approved", "superseded", "obsolete"]);

export type ModerationRead = "published" | "unpublished" | "unknown";

/** SharePoint's approval state from the text a row carries. The feed
 *  gives the state as its English name; a number is read too. Anything
 *  else is UNKNOWN, never "unpublished": this must be able to miss, and
 *  must never accuse a published document. */
export function moderationOfText(text: string): ModerationRead {
  const t = text.trim().toLowerCase();
  if (t === "approved" || t === "0") return "published";
  if (["pending", "draft", "rejected", "denied", "scheduled", "1", "2", "3", "4"].includes(t)) return "unpublished";
  return "unknown";
}

/** …and from the number a direct read of the file gives (0 = approved,
 *  1 denied, 2 pending, 3 draft, 4 scheduled). */
export function moderationOfNumber(n: unknown): ModerationRead {
  if (typeof n !== "number" || !Number.isFinite(n)) return "unknown";
  return n === 0 ? "published" : "unpublished";
}

/** Does this row say its document is at a reader-facing stage and NOT
 *  published? A candidate: the overlay confirms it with a direct read
 *  before it says so. */
export function unpublishedRow(stage: string, moderationText: string): boolean {
  return READER_FACING_STAGES.has(stage) && moderationOfText(moderationText) === "unpublished";
}

/** Has nothing but WHO MAY EDIT changed since the last published version?
 *  Granting, ending or revoking edit access checks in a minor version, so
 *  an approved document read "not published", and "Publish now" made a
 *  major version of it with nothing new inside. It is not in revision:
 *  readers have every word there is (Ben, 2027-01-01: "Recognise that only
 *  the access changed, no warning"). `versions` newest first; null = it
 *  cannot be told. */
export function onlyAccessSince(versions: { label: string; comment: string; modStatus?: number | null }[]): boolean | null {
  const at = versions.findIndex((v) => /^[1-9]\d*\.0$/.test(v.label.trim()));
  if (at < 0) return null; // never published, or further back than was read
  if (at === 0) return false; // the newest IS a major: whether it published is its own question
  if (!versions.slice(0, at).every((v) => HOUSEKEEPING.test(v.comment.trim()))) return false;
  const state = versions[at].modStatus;
  return state === null || state === undefined || state === 0;
}

/** What every place says of the state. */
export const NOT_PUBLISHED_WORDS = "SharePoint has not published it: readers still see the previous version.";

/** …and what is said where SharePoint would not say (2026-12-31). */
export const MAYBE_PUBLISHED_WORDS = "LeanBoard could not tell whether readers have this version yet.";

/** SharePoint's reason for a refusal, for a person ("" = it gave none). */
export function refusalLine(reason: string): string {
  const t = reason.trim();
  return t === "" ? "SharePoint gave no reason." : `SharePoint said: ${t.length > 300 ? t.slice(0, 299) + "…" : t}`;
}

/** Is this one sentence at most? A step's result line that held only
 *  "Approved." beside the publish warning is no longer a warning once
 *  the publish lands; one that holds another warning still is. */
export function oneSentence(text: string): boolean {
  return /^[^.!?]*[.!?]?$/.test(text.trim());
}

/** Both roads' refusals as one reason: the forms road's, which is the
 *  one that decided it, and the Approve road's where it said something
 *  else (the two fail for different causes, and the first is the clue
 *  to a file that was never pending). */
export function bothReasons(forms: string, approve: string): string {
  const f = forms.trim();
  const a = approve.trim();
  if (a === "" || a === f) return f;
  return f === "" ? a : `${f} (Approve was refused first: ${a})`;
}
