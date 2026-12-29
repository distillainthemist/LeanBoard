// How often an open card looks for what others did (two people on one
// card; the speeds agreed by Ben, 2026-12-29). Pure.

export const SPEED = {
  /** Another person here, and you active. */
  together: 3_000,
  /** Alone here, and active. */
  alone: 15_000,
  /** Idle, with another here. */
  idleTogether: 10_000,
  /** Idle and alone. */
  idleAlone: 60_000,
} as const;

/** No touch, key or movement for this long is idle. */
export const IDLE_AFTER = 60_000;
/** A change that arrived brings the quick speed for this long, idle or
 *  not: a screen on a meeting-room wall is never touched. */
export const QUICK_AFTER_CHANGE = 30_000;
/** Looks that fail grow rarer, up to this far apart. */
export const FAILED_AT_MOST = 60_000;
/** What does not signal is caught by reading the real rows this often. */
export const FULL_LOOK = 60_000;
export const FULL_LOOK_IDLE_ALONE = 300_000;
/** A window writes its own row at least this often; one not written for
 *  `GONE_AFTER` has been left (a crash, a phone put away). */
export const BEAT = 60_000;
export const GONE_AFTER = 150_000;

export interface Now {
  others: boolean;
  idle: boolean;
  /** Since the last change arrived; Infinity = none has. */
  sinceChange: number;
  /** Looks failed in a row. */
  failed: number;
}

export function lookEvery(n: Now): number {
  const base =
    n.sinceChange < QUICK_AFTER_CHANGE ? SPEED.together : n.idle ? (n.others ? SPEED.idleTogether : SPEED.idleAlone) : n.others ? SPEED.together : SPEED.alone;
  return n.failed === 0 ? base : Math.max(base, Math.min(FAILED_AT_MOST, SPEED.together * 2 ** n.failed));
}

export const fullLookEvery = (n: Pick<Now, "others" | "idle">): number => (n.idle && !n.others ? FULL_LOOK_IDLE_ALONE : FULL_LOOK);
