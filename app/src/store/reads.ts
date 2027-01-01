// Reads in flight, and "the first screen has finished loading" (issue
// review 2026-12-08, report 16). The Documents warm-up was written to
// start once the first screen was up and asked the browser to call it
// "when idle" — but a browser is idle while it waits on the network, so
// the term-store walk started DURING the first screen's load (and on an
// iPhone, which has no idle call, a flat two seconds after start).
//
// The signal here is the app's own: nearly every data read travels
// through `allWhere` / `firstWhere` (store/dv.ts), which count
// themselves in and out. The first screen has finished when it has
// mounted, at least one read has come back since, and none has been
// travelling for a moment. Pure bookkeeping, SDK-free; `quietVerdict`
// is the rule and carries the tests. `inflight.ts` is the same idea for
// WRITES.

import { inTime } from "../inTime";

/** A read that has had no answer for this long is given up: the player
 *  keeps no clock of its own, so one whose answer is lost left its screen
 *  behind a spinner for good (issue review 2026-12-30). Long, because a
 *  slow connection is not a lost one. Each PAGE has its own. */
export const READ_MS = 60_000;
export const answered = <T>(p: Promise<T>): Promise<T> => inTime(p, READ_MS);

const clock = (): number => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());

let travelling = 0;
let ended = 0;
let quietSince = clock();

export function readStarted(): void {
  travelling++;
}
export function readEnded(): void {
  travelling = Math.max(0, travelling - 1);
  ended++;
  if (travelling === 0) quietSince = clock();
}
/** Count a read that does not go through store/dv.ts. */
export function trackRead<T>(asked: Promise<T>): Promise<T> {
  const p = answered(asked);
  readStarted();
  p.then(readEnded, readEnded);
  return p;
}
/** How many reads are travelling (tests, diagnostics). */
export function readsInFlight(): number {
  return travelling;
}
/** How many reads have come back since the app started. */
export function readsEnded(): number {
  return ended;
}

export interface QuietRule {
  /** No read travelling for this long = the screen has finished. */
  quietMs: number;
  /** Reads that never go quiet do not hold the warm-up for ever. */
  ceilingMs: number;
  pollMs: number;
}
export const QUIET_RULE: QuietRule = { quietMs: 1500, ceilingMs: 30_000, pollMs: 250 };

export type QuietVerdict = "wait" | "quiet" | "ceiling";

/**
 * Has the screen finished its own loading?
 * - `inFlight`: reads travelling now;
 * - `endedSince`: reads that came back since the question was first asked
 *   (a screen that has read nothing yet has not started, however quiet);
 * - `quietMs`: how long none has been travelling;
 * - `waitedMs`: how long the question has been asked.
 */
export function quietVerdict(s: { inFlight: number; endedSince: number; quietMs: number; waitedMs: number }, rule: QuietRule = QUIET_RULE): QuietVerdict {
  if (s.waitedMs >= rule.ceilingMs) return "ceiling";
  if (s.inFlight === 0 && s.endedSince > 0 && s.quietMs >= rule.quietMs) return "quiet";
  return "wait";
}

/** Resolves once the reads have gone quiet (or the ceiling passed). Never rejects. */
export function whenReadsQuiet(rule: QuietRule = QUIET_RULE): Promise<QuietVerdict> {
  const asked = clock();
  const endedAtAsk = ended;
  return new Promise((resolve) => {
    const look = () => {
      const now = clock();
      const v = quietVerdict({ inFlight: travelling, endedSince: ended - endedAtAsk, quietMs: travelling === 0 ? now - Math.max(quietSince, asked) : 0, waitedMs: now - asked }, rule);
      if (v === "wait") setTimeout(look, rule.pollMs);
      else resolve(v);
    };
    look();
  });
}

// ---- the first screen ------------------------------------------------------

let markMounted: () => void = () => undefined;
const mounted = new Promise<void>((resolve) => {
  markMounted = resolve;
});
/** main.ts, once its first screen has been mounted (a second call is nothing). */
export function firstScreenMounted(): void {
  markMounted();
}
/** The first screen is mounted AND its reads have gone quiet. */
export function whenFirstScreenLoaded(rule: QuietRule = QUIET_RULE): Promise<QuietVerdict> {
  return mounted.then(() => whenReadsQuiet(rule));
}
