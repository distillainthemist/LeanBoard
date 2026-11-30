// Why a document did not open, in words a person can act on (issue
// review 2026-11-30, O1: the field interface showed the connector's raw
// reply — brackets, a gateway's name and a request id). Pure.

import { spErrorText } from "./model";

/** A sentence for a failed open. The raw reply is never shown; the
 *  caller may log it. */
export function openFailureWords(raw: string): string {
  const text = `${raw ?? ""} ${spErrorText(raw ?? "")}`;
  if (/\b404\b|not ?found|does not exist|no longer exists|FileNotFound/i.test(text)) return "This document is no longer there.";
  if (/\b40[13]\b|access ?denied|unauthori[sz]ed|forbidden|do not have access/i.test(text)) return "You do not have access to this document.";
  if (/\b429\b|too many requests|throttl/i.test(text)) return "SharePoint is busy. Try again in a moment.";
  if (/\b50[234]\b|bad ?gateway|gateway ?timeout|service ?unavailable|timed? ?out|failed to fetch|network|could not be sent|no answer/i.test(text)) return "SharePoint did not answer. Try again in a moment.";
  return "The document could not be opened. Try again in a moment.";
}

/** The columns to ask for when ONE document's row is read to open it
 *  in Documents (a message's link, the re-open after Replace content):
 *  what a register row carries — the columns on show, and the few the
 *  commands are decided by — and only those the library has. Never
 *  "every available column": a query touching many person and term
 *  columns is slow, and past twelve it is throttled (Ben's
 *  SPQueryThrottledException, 2026-08-02). `gate` alone is the
 *  fallback when even that read fails. */
export function rowFieldsToOpen(carried: ReadonlySet<string>, shown: string[], gate: string[]): { full: string[]; gate: string[] } {
  const has = (c: string): boolean => c !== "" && c !== "Modified" && !c.startsWith("__") && carried.has(c);
  const g = [...new Set(gate.filter(has))];
  return { full: [...new Set([...shown.filter(has), ...g])], gate: g };
}
