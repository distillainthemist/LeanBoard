// Reading a list again when the person comes back to it (Ben, 2026-12-29:
// "the actions tab doesn't readly refresh - you have to reload the whole
// app?"). A press of the tab reads at once; a return to the window reads
// at most once every COME_BACK_GAP_MS, the read put off rather than
// dropped. Nothing is read by a clock while nobody comes or goes.
//
// THE READ NEVER LANDS ON SOMETHING BEING WRITTEN: while `busy` (a dialog
// open, words half typed, a card in the hand) it waits and then reads
// AFRESH, and a read that was overtaken by a change made here is thrown
// away by the caller (`read` answers false) and asked again.

/** A return to the window reads at most this often. */
export const COME_BACK_GAP_MS = 30_000;
/** How long to wait before asking again whether the screen is free. */
export const BUSY_WAIT_MS = 3_000;

export interface ComeBackOptions {
  /** Read and show. False = it could not be shown (overtaken): ask again. */
  read: () => Promise<boolean>;
  /** Something is being written or held on the screen. */
  busy: () => boolean;
  /** The list is on show, in a window that is on show. */
  showing: () => boolean;
}

export interface ComeBack {
  /** The tab was pressed: read now. */
  pressed: () => void;
  /** The window was returned to: read, unless one was made lately. */
  returned: () => void;
  stop: () => void;
}

export function comeBack(o: ComeBackOptions): ComeBack {
  let last = Date.now(); // the screen has just been read
  let wanted: "no" | "soon" | "now" = "no";
  let reading = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const later = (ms: number): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      go();
    }, ms);
  };

  const go = (): void => {
    if (stopped || reading || wanted === "no") return;
    // gone again before it was read: the next return asks
    if (!o.showing()) {
      wanted = "no";
      return;
    }
    const wait = wanted === "now" ? 0 : last + COME_BACK_GAP_MS - Date.now();
    if (wait > 0) return later(wait);
    if (o.busy()) return later(BUSY_WAIT_MS);
    wanted = "no";
    reading = true;
    last = Date.now();
    void o
      .read()
      .catch(() => true) // a read that failed keeps what is shown
      .then((shown) => {
        reading = false;
        if (!shown) {
          wanted = "now";
          later(BUSY_WAIT_MS);
        } else go(); // asked for again while it was reading
      });
  };

  return {
    pressed: () => {
      wanted = "now";
      go();
    },
    returned: () => {
      if (wanted === "no") wanted = "soon";
      go();
    },
    stop: () => {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
    },
  };
}
