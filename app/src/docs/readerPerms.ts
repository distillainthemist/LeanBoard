// What a READER may do on a library, for "View as user" in Documents
// (issue review 2026-12-17, issue 11). The deployment guide gives a
// general user Read on standards, templates and records — with View
// Versions — and write on working libraries; this makes a person's own
// answer from SharePoint into that. Pure: display only, and never a
// grant — it only ever takes rights away.

import type { BasePermissions } from "./model";

/** The kinds of library a general user may write to. */
const READER_WRITES = new Set(["working", "revision"]);

/** Does a new document land PUBLISHED in a library of this kind? A
 *  record does: it is evidence, and review and approval exist for
 *  standards alone (issue review 2026-12-17, issue 12). Everything else
 *  lands a draft. */
export const landsPublished = (libType: string): boolean => libType === "record";

/** May "＋ Add document" offer a library of this kind, given that
 *  SharePoint lets the person add there? Working, revision and records
 *  libraries ride that answer alone; a standards library also needs the
 *  owners pool (decided by the caller); templates and the ingestion
 *  library are never offered. */
export const addRidesSharePoint = (libType: string): boolean => libType === "working" || libType === "revision" || libType === "record";

export function readerPerms(mine: BasePermissions, libType: string): BasePermissions {
  if (READER_WRITES.has(libType)) return mine;
  return { add: false, edit: false, remove: false, open: mine.open, viewVersions: mine.viewVersions };
}

/** Who may edit a RECORD's properties (issue review 2026-12-24, issue 8;
 *  Ben: controllers, then "option 2 as well", the record's owner). A
 *  controller always. The owner only where SharePoint itself lets them
 *  edit the library: the app changes no SharePoint permission, and by
 *  the deployment guide a general user has Read on a records library,
 *  where a check-out would be refused. */
export const mayEditRecordProps = (who: { isAdmin: boolean; isOwner: boolean; spEdit: boolean }): boolean => who.isAdmin || (who.isOwner && who.spEdit);
