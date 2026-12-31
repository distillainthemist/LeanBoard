// Is the document still as it was when the step was offered? (Ben,
// 2026-12-31, "Fix the 35".) PURE. Every step was decided by the row on
// the screen: an owner who had a document open while it was sent back and
// rewritten approved, and published, the half-written rework. The stage
// and the version are now asked of SharePoint just before the check-out.

import type { LifecycleStage } from "./model";
import { nameKey } from "./model";

/** What the person was looking at when they chose the step. */
export interface Offered {
  /** null = the list on the screen carried no status for it. */
  stage: LifecycleStage | "" | null;
  /** The version ("" = the screen had not read it). */
  version: string;
  /** It was checked out to them. */
  held: boolean;
}

/** The document as SharePoint has it now. */
export interface LiveDoc {
  stage: LifecycleStage | "";
  /** The status in the site's own word ("" = none). */
  status: string;
  version: string;
  /** Checked out to the person acting: null = somebody holds it and
   *  SharePoint did not say by which address, so it cannot be told. */
  held: boolean | null;
  /** Who holds it ("" = nobody). */
  holder: string;
  name: string;
  serverUrl: string;
  /** The person acting made the last change. */
  lastByMe: boolean;
}

const parts = (v: string): [number, number] | null => {
  const m = /^\s*(\d+)\.(\d+)\s*$/.exec(v);
  return m === null ? null : [Number(m[1]), Number(m[2])];
};

/** Is `now` the number a check-out alone gives `then`? The number a file
 *  reads in its holder's hands already counts the check-out: 3.1 reads
 *  3.2, and 1.0 reads 2.0 where only major versions are kept. */
export function checkedOutFrom(then: string, now: string): boolean {
  const a = parts(then);
  const b = parts(now);
  if (a === null || b === null) return false;
  return (b[0] === a[0] && b[1] === a[1] + 1) || (a[1] === 0 && b[1] === 0 && b[0] === a[0] + 1);
}

export type Compared = "same" | "changed" | "look";

/** `look`: the stage stands and the version moved on, so the versions
 *  since decide (`quietSince`). */
export function compareLive(offered: Offered, live: LiveDoc): Compared {
  if (offered.stage !== null && live.stage !== offered.stage) return "changed";
  // a check-out the step was to ride on is gone
  if (offered.held && live.held === false) return "changed";
  if (offered.version === "" || offered.version.trim() === live.version.trim()) return "same";
  // the person's own check-out, taken since (in Word, say)
  if (live.held === true && !offered.held && checkedOutFrom(offered.version, live.version)) return "same";
  return "look";
}

/** Versions LeanBoard makes that change none of the document's words:
 *  who may edit it, and a reviewer's "Review complete". */
export const HOUSEKEEPING = /^edit access (granted to|revoked by|relinquished by|ended)\b/i;
const REVIEWED = /^review complete\b/i;

/** Did only quiet things happen since `version`: the app's own
 *  housekeeping, or changes the person acting made themself? `versions`
 *  newest first. `reviewing`: the step is "Review complete", which other
 *  reviewers' records do not disturb. False when it cannot be told. */
export function quietSince(versions: { label: string; comment: string; author: string }[], version: string, me: { name: string; lastByMe: boolean }, reviewing = false): boolean {
  const at = versions.findIndex((v) => v.label.trim() === version.trim());
  if (at <= 0) return false;
  const quiet = (c: string): boolean => HOUSEKEEPING.test(c.trim()) || (reviewing && REVIEWED.test(c.trim()));
  const mine = nameKey(me.name);
  return versions.slice(0, at).every((v, i) => {
    if (quiet(v.comment)) return true;
    // two people can share a name: the last change is known by address
    return mine !== "" && nameKey(v.author) === mine && (i > 0 || me.lastByMe);
  });
}

/** What the person is told. The whole line. */
export function changedWords(live: LiveDoc, offered?: Offered): string {
  const again = "Close this and open it again.";
  if (offered?.held === true && live.held === false) {
    return `This document is no longer checked out to you. ${nowWords(live)} ${again}`;
  }
  return `This document has changed since you opened this. ${nowWords(live)} ${again}`;
}
function nowWords(live: LiveDoc): string {
  const what = [live.status, live.version !== "" ? `version ${live.version}` : ""].filter((x) => x !== "").join(", ");
  return what === "" ? "" : `It is now ${what}.`;
}

export const NOT_READ_WORDS = "SharePoint did not say what this document is now, so nothing was changed. Try again in a moment.";
