// Writes in flight (2026-10-01). A screen that reads what another screen
// just wrote must not read before the write lands: the focused card view
// saves on a debounce and the board mounted and read its rows while the
// save was still travelling, so the overview showed the card one edit
// behind. Writers `track` their promise; a mounting screen awaits
// `whenSettled` before it reads. Pure bookkeeping.

/** Each write on its way, and when it set out. */
const inflight = new Map<Promise<unknown>, number>();

/** How long a write holds up the reads, counted from when IT set out.
 *  The player keeps no clock: a write whose answer is lost is never
 *  answered, and until 2027-01-01 every later screen then waited behind
 *  its spinner until the app was reloaded (issue review 2026-12-30). By
 *  now the foot of the window says "Still saving" (prompts.ts). */
export const WRITE_HOLDS_MS = 15_000;

/** Register a write; the same promise is returned. */
export function track<T>(p: Promise<T>): Promise<T> {
  inflight.set(p, Date.now());
  const done = () => inflight.delete(p);
  p.then(done, done);
  return p;
}

/** Resolves once every write registered so far has settled (a write that
 *  starts while waiting is waited for too), or has had its time. Never
 *  rejects. */
export async function whenSettled(holdsMs = WRITE_HOLDS_MS): Promise<void> {
  for (;;) {
    const now = Date.now();
    const fresh = [...inflight].filter(([, since]) => now - since < holdsMs);
    if (fresh.length === 0) return;
    const left = Math.max(...fresh.map(([, since]) => since + holdsMs - now));
    let clock: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([Promise.allSettled(fresh.map(([p]) => p)), new Promise((r) => (clock = setTimeout(r, left)))]);
    clearTimeout(clock);
  }
}

/** How many writes are travelling (tests, diagnostics). */
export function inflightCount(): number {
  return inflight.size;
}
