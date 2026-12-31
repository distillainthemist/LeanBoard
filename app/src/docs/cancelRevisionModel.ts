// What Cancel revision brings back (Ben, 2026-12-31, "Fix the 35"). PURE.
// It took the highest X.0, which is not the same thing as an approved
// version: a draft checked in as a major version came back, and was
// published; and for a revision only started, whose present version IS
// the approved one, the version before it did. Now only a version that
// readers were actually given comes back.

import type { LifecycleStage } from "./model";
import { READER_FACING_STAGES } from "./publishState";

export interface VersionState {
  label: string;
  /** The version the document is at. */
  current: boolean;
  /** Content approval's word for it (0 = approved); null = none. */
  modStatus: number | null;
  /** Its own status; null = it could not be read, "" = a term this site
   *  maps to no stage. */
  stage: LifecycleStage | "" | null;
}

/** Were readers given this version? With content approval, approved is
 *  the test, and one whose own status reads as work in progress was
 *  published by mistake. Without it, its status alone can say. */
export function readersHad(v: VersionState, moderated: boolean): boolean {
  const known = v.stage !== null && v.stage !== "";
  if (known && !READER_FACING_STAGES.has(v.stage as string)) return false;
  return moderated ? v.modStatus === 0 : known;
}

export type CancelPlan =
  | { kind: "restore"; label: string }
  /** The version the document is at is the one readers have. */
  | { kind: "nothing"; label: string }
  | { kind: "none" };

/** `versions` newest first. `held`: the first is what the person has
 *  checked out, and goes when the check-out is discarded. */
export function cancelPlan(versions: VersionState[], moderated: boolean, held: boolean): CancelPlan {
  const at = versions.findIndex((v) => readersHad(v, moderated));
  if (at < 0) return { kind: "none" };
  const label = versions[at].label;
  const since = versions.slice(0, at).filter((v) => !(held && v.current));
  return since.length === 0 ? { kind: "nothing", label } : { kind: "restore", label };
}

export const NOTHING_TO_BRING_BACK = "LeanBoard cannot show that readers were ever given a version of this document, so there is nothing to bring back. Nothing was changed.";

/** What the dialog says before the person confirms. */
export function planWords(p: CancelPlan, held: boolean): string {
  if (p.kind === "none") return NOTHING_TO_BRING_BACK;
  if (p.kind === "restore") {
    return `Version ${p.label} comes back, its content and its status together: it is the last one readers were given. The drafts after it stay in the version history.${held ? " Your check-out is discarded first, and what you changed in it is lost." : ""}`;
  }
  return held
    ? `Version ${p.label} is the one readers have, and nothing has been checked in since. Your check-out is discarded, and what you changed in it is lost.`
    : `Version ${p.label} is the one readers have, and nothing has been checked in since.`;
}
