// Shared card-save plumbing: latest svg from onSnapshot rides every save.
// Editors snapshot AFTER they emit the change, so a fresh svg arriving
// once the debounced save has fired would otherwise be lost (the tile
// stayed one edit behind) — it reschedules a save with the latest
// document instead. Since 2026-12-29 a save on its timer draws the waiting
// picture first, so one edit is ONE save: it had been two, half a second
// apart, the first with the old picture. Lives in its own module (not cardRegistry) so tests
// can import it without dragging the Power Apps SDK into node.

import { flushPendingSnapshots } from "../../shared/export/png";
import { onLeaving } from "../../shared/ui/leaving";

/** Savers with a save waiting on their debounce. The focused card view
 *  flushes them all as it is left, so the last edit is written at once
 *  rather than after the timer — and the board mounting next waits for
 *  that write (store/inflight.ts) before it reads. */
const pending = new Set<() => void>();

/** Fire every waiting save now — with the card's picture drawn first
 *  (2026-11-25, programme E8): a picture still on its delay is drawn
 *  there and then, so the save carries the edit just made and not the
 *  one before. Drawing is synchronous; nothing waits. */
export function flushPendingSaves(): void {
  flushPendingSnapshots();
  for (const fire of [...pending]) fire();
}

onLeaving(flushPendingSaves);

export function saver(opts: {
  onSave: (outputJson: string, tileSvg: string) => void;
  /** Every fresh snapshot, even without an edit — the board editor uses
   *  this to regenerate a card's tile after its SETTINGS change (no
   *  document edit occurs, so onSave alone would never fire). */
  onTile?: (tileSvg: string) => void;
}) {
  let svg = "";
  let latestJson: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** The document the screen took in, whose picture is owed (`taken`). */
  let owed: string | null = null;
  const fire = () => {
    // the picture of this edit, drawn now if it still waits. It hands over
    // through `onSnapshot`, whose own save is the one being made here
    flushPendingSnapshots();
    if (timer) clearTimeout(timer);
    timer = null;
    pending.delete(fire);
    if (latestJson !== null) opts.onSave(latestJson, svg);
  };
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(fire, 400);
    pending.add(fire);
  };
  return {
    onSnapshot: (svgMarkup: string) => {
      if (svgMarkup && svgMarkup !== svg) {
        svg = svgMarkup;
        opts.onTile?.(svg);
        if (owed !== null) [latestJson, owed] = [owed, null];
        if (latestJson !== null) schedule(); // freshest snapshot always lands
      }
    },
    save: (outputJson: string) => {
      latestJson = outputJson;
      owed = null;
      schedule();
    },
    /** An edit is still on its way out. */
    waiting: () => pending.has(fire),
    /** The screen now shows what is STORED (two people on one card): there
     *  is nothing of this window's to save, and the picture it draws next
     *  is not an edit. `json`: that picture is owed, because the save that
     *  brought two people's work together carried only one's. */
    taken: (json: string | null) => {
      if (timer) clearTimeout(timer);
      timer = null;
      pending.delete(fire);
      latestJson = null;
      owed = json;
    },
    /** Write now if a save is waiting. */
    flush: fire,
  };
}

/** One write at a time, and always the NEWEST value (2026-12-25). Two
 *  saves of one card could travel together and land the wrong way round;
 *  now what is asked for while one travels waits, and only the last of
 *  it is written. A value that fails is kept, unless a newer one has
 *  come, for the next `put` or for `retry`. */
export function lastWins<T>(write: (value: T) => Promise<unknown>): { put: (value: T) => Promise<void>; retry: () => Promise<void> } {
  let waiting: { value: T } | null = null;
  let running: Promise<void> | null = null;
  const run = async (): Promise<void> => {
    while (waiting) {
      const taken: { value: T } = waiting;
      waiting = null;
      try {
        await write(taken.value);
      } catch (err) {
        waiting ??= taken;
        throw err;
      }
    }
  };
  const start = (): Promise<void> => {
    if (!running) {
      running = run().finally(() => {
        running = null;
      });
    }
    return running;
  };
  return {
    put: (value) => {
      waiting = { value };
      return start();
    },
    retry: () => (waiting || running ? start() : Promise.resolve()),
  };
}
