// Cross-screen change signal (2026-09-09): a screen that memoises a read
// (the Priorities screen's 60s boot cache) checks the topic's version at
// hit time; a write anywhere bumps it, so a link made on the Improvement
// tab shows on Priorities at once instead of after a reload.

const versions = new Map<string, number>();

export function changeVersion(topic: string): number {
  return versions.get(topic) ?? 0;
}

export function bumpChange(topic: string): void {
  versions.set(topic, changeVersion(topic) + 1);
  for (const k of [...reads.keys()]) if (k.startsWith(`${topic}|`)) reads.delete(k);
  for (const h of [...hearers]) if (h.topics.includes(topic)) h.then();
}

const hearers = new Set<{ topics: string[]; then: () => void }>();
/** Called when this window has written on one of the topics, whatever part
 *  of the app wrote (a card, its values grid, the Gantt): an open card then
 *  tells the other windows on it (live/liveCard.ts). Returns how to stop. */
export function whenWritten(topics: string[], then: () => void): () => void {
  const h = { topics, then };
  hearers.add(h);
  return () => void hearers.delete(h);
}

/** A short read cache (60s) keyed by topic|key; a bump on the topic drops
 *  its entries, so a screen that opens the same reads in quick succession
 *  (the priority overlay's tabs, the Metrics card's rows) hits the
 *  network once. In-flight promises are shared. */
const READ_TTL_MS = 60_000;
const reads = new Map<string, { at: number; value: Promise<unknown> }>();
/** Writes travelling per topic (see `writing`). */
const writesInFlight = new Map<string, number>();

export function memoRead<T>(topic: string, key: string, load: () => Promise<T>): Promise<T> {
  const k = `${topic}|${key}`;
  const hit = reads.get(k);
  if (hit && Date.now() - hit.at < READ_TTL_MS) return hit.value as Promise<T>;
  const value = load();
  // a read that starts while a write on its topic is travelling may come
  // back with the row as it was BEFORE the write — served, never kept
  // (2026-10-01: a linked charter field read its initiative through such
  // an entry for a minute after the edit)
  const stale = (writesInFlight.get(topic) ?? 0) > 0;
  if (!stale) {
    const startedAt = changeVersion(topic);
    reads.set(k, { at: Date.now(), value });
    value.then(
      () => {
        // a write started while this read was travelling: drop it too
        if (changeVersion(topic) !== startedAt && reads.get(k)?.value === value) reads.delete(k);
      },
      () => reads.delete(k)
    );
  }
  return value;
}

/** A write on a topic: the cache is dropped as it starts AND as it lands,
 *  and no read on the topic is kept while it travels. Every store writer
 *  that bumps a topic goes through here; the same promise is returned. */
export function writing<T>(topic: string, p: Promise<T>): Promise<T> {
  bumpChange(topic);
  writesInFlight.set(topic, (writesInFlight.get(topic) ?? 0) + 1);
  const done = () => {
    writesInFlight.set(topic, Math.max(0, (writesInFlight.get(topic) ?? 1) - 1));
    bumpChange(topic);
  };
  p.then(done, done);
  return p;
}

/** Is a write on any of these topics still travelling? */
export function writesTravelling(topics: string[]): boolean {
  return topics.some((t) => (writesInFlight.get(t) ?? 0) > 0);
}


// ---- a tab fronted again (report 2, issue review 2026-12-08) -----------
// Hub tabs mount once and stay mounted, so a screen never heard that
// something it shows had changed on another tab: a metric starred on
// Improvement was missing from the Priorities tile until the app was
// reopened. The hub says which tab was fronted; a screen that cares
// compares the versions of the topics it shows (`changeStamp`) with the
// ones it loaded at, and re-reads when they differ.

const frontedListeners = new Map<string, Set<() => void>>();

/** Hear `key`'s tab being fronted. Returns the unsubscribe. */
export function onTabFronted(key: string, fn: () => void): () => void {
  let set = frontedListeners.get(key);
  if (!set) {
    set = new Set();
    frontedListeners.set(key, set);
  }
  set.add(fn);
  return () => {
    frontedListeners.get(key)?.delete(fn);
  };
}

/** The hub: this tab was fronted. A listener that throws stops nothing. */
export function tabFronted(key: string): void {
  for (const fn of [...(frontedListeners.get(key) ?? [])]) {
    try {
      fn();
    } catch (e) {
      console.warn("tab-fronted listener failed", e);
    }
  }
}

/** The versions of several topics as one value: equal stamps mean none
 *  of them has been written to in this window in between. */
export function changeStamp(topics: string[]): string {
  return topics.map((t) => `${t}:${changeVersion(t)}`).join("|");
}

/** The topic every write of a READING bumps (a metric's value, a
 *  driver's point, a plan or limit). Nothing is cached under it: it
 *  exists so a mounted screen can tell its charts are behind. */
export const READINGS_TOPIC = "readings";
