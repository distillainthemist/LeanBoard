// What a READER may do on a library, for "View as user" in Documents
// (issue review 2026-12-17, issue 11). The deployment guide gives a
// general user Read on standards, templates and records — with View
// Versions — and write on working libraries; this makes a person's own
// answer from SharePoint into that. Pure: display only, and never a
// grant — it only ever takes rights away.

import type { BasePermissions } from "./model";

/** The kinds of library a general user may write to. */
const READER_WRITES = new Set(["working", "revision"]);

export function readerPerms(mine: BasePermissions, libType: string): BasePermissions {
  if (READER_WRITES.has(libType)) return mine;
  return { add: false, edit: false, remove: false, open: mine.open, viewVersions: mine.viewVersions };
}
