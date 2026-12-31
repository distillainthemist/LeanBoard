// A SharePoint call that gives no answer in time (Ben, 2026-12-31, "Fix
// the 35"). It may still have LANDED, so a time-out is never a refusal:
// whoever waited reads the document back and says what is true.

import type { SpResult } from "./sp";

/** `late` = nothing came back in time; what became of it is not known. */
export interface Timed extends SpResult {
  late?: true;
}

export const LATE_MS = 25_000;
/** The waits before each look at the document after a time-out. */
export const LOOKS_MS = [0, 3_000, 6_000];

/** Wait for `p`, but no longer than `ms`. `p` goes on by itself. */
export async function timed(p: Promise<SpResult>, what: string, ms = LATE_MS): Promise<Timed> {
  let clock: ReturnType<typeof setTimeout> | undefined;
  const end = new Promise<Timed>((resolve) => {
    clock = setTimeout(() => resolve({ ok: false, status: `${what} did not answer within ${Math.round(ms / 1000)} seconds`, data: null, late: true }), ms);
  });
  const r = await Promise.race([p, end]);
  clearTimeout(clock);
  return r;
}

/** Look until `read` can tell, a few times: null = still not known. */
export async function lookUntil<T>(read: () => Promise<T | null>, waits: number[] = LOOKS_MS): Promise<T | null> {
  for (const wait of waits) {
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const got = await read().catch(() => null);
    if (got !== null) return got;
  }
  return null;
}
