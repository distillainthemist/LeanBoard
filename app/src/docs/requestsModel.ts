// Requests that wait on a person: who may answer one, which wait on a
// document, and how one reads (issue review 2026-12-06, issue 2).
//
// A request could be answered in one place only, its row in Document
// tasks, while the message that announces it links to the document.
// Now the document's popup answers it too — and BOTH places take who
// sees a request and what it says from here, so they cannot drift.
//
// Pure: the request record itself is read and written by
// accessRequests.ts.

import type { AccessRequest } from "./accessRequests";
import { isSelf } from "../identity";

/** Neither granted nor declined: it still waits on someone. */
export const isPending = (e: AccessRequest): boolean => e.declined === undefined && e.granted === undefined;

/** May this person answer the request? The owners named on it when it
 *  was raised — and every document admin, the way out when an owner is
 *  away (request volume is small, unlike approvals). */
export function presidesOver(e: AccessRequest, admin: boolean, myEmail: string): boolean {
  return admin || e.owners.some((o) => isSelf(o, myEmail));
}

/** The column is the record (2026-10-26): an edit request whose
 *  requester already sits in the document's Revision editors is
 *  granted, whatever the request record says — it waits on nobody. A
 *  reviewer's seat writes nothing to that column, so it never is. */
export function alreadyGranted(e: AccessRequest, grantEmails: string[]): boolean {
  if (e.kind === "reviewer") return false;
  const who = e.who.email.trim().toLowerCase();
  return who !== "" && grantEmails.some((m) => m.trim().toLowerCase() === who);
}

/** The requests on ONE document that wait on this person, oldest first:
 *  whoever has waited longest is answered first. `admin` is "a document
 *  admin FOR THIS DOCUMENT" — a controller scoped to a site presides
 *  over that site's documents only, and the caller knows the site.
 *  `grantEmails` is who the document's Revision editors column holds. */
export function requestsWaitingOn(
  ledger: AccessRequest[],
  uniqueId: string,
  admin: boolean,
  myEmail: string,
  grantEmails: string[] = []
): AccessRequest[] {
  const u = uniqueId.trim().toLowerCase();
  if (u === "") return [];
  return ledger
    .filter(
      (e) =>
        e.uniqueId.trim().toLowerCase() === u &&
        isPending(e) &&
        presidesOver(e, admin, myEmail) &&
        !alreadyGranted(e, grantEmails)
    )
    .sort((a, b) => (a.when || "9999").localeCompare(b.when || "9999"));
}

export interface RequestWords {
  /** What kind of request it is — the popup's card heading. */
  heading: string;
  /** Who asked, when, and (in a list across libraries) where. */
  meta: string;
  /** The reason, whole — nothing is read for the first time inside a
   *  decision dialog. */
  reason: string;
}

/** How a request reads. `whenText` is the date as the screen shows
 *  dates ("" = unknown); `libName` only where the library is not
 *  already plain. */
export function requestWords(req: AccessRequest, whenText: string, libName = ""): RequestWords {
  const tail = `${whenText !== "" ? ` · ${whenText}` : ""}${libName !== "" ? ` · ${libName}` : ""}`;
  if (req.kind === "reviewer") {
    return {
      heading: "A reviewer is waiting to be let in",
      meta: `${req.askedBy?.name || "Someone"} named ${req.who.name} as a reviewer${tail}`,
      reason: `${req.who.name} is outside the Owners & Approvers group and cannot open the draft until let in. The access ends when the document is approved or the revision is cancelled.`,
    };
  }
  return {
    heading: "Edit access requested",
    meta: `${req.who.name} asked${tail}`,
    reason: req.reason !== "" ? req.reason : "(no reason given)",
  };
}

/** Why "Approve…" cannot be offered on an edit request. */
export const GRANT_COLUMN_HINT =
  "To approve, this library needs a person column with the Revision editors role — a document controller adds the column to the library and maps the role under Settings → Documents → Columns.";
