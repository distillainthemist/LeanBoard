// One open card, watched (two people on one card, Ben, 2026-12-29). Each
// window with the card open has a small row saying so, with a mark that
// every one of its saves changes. ONE read of a card's rows answers both
// questions: who else is here, and has anything changed. Only when it has
// is the card itself read.
//
// The signal is never trusted alone: a slow look reads the card anyway,
// and every save merges with the record as it stands (store/openCard.ts).
// The store is handed in (store/cardOpen.ts), so this runs in the tests.

import { BEAT, fullLookEvery, GONE_AFTER, IDLE_AFTER, lookEvery } from "./speeds";

/** A row as read. `at` is the store's own time of its last write. */
export interface OpenRow {
  id: string;
  whoId: string;
  who: string;
  idle: boolean;
  mark: string;
  at: number;
}

export interface OpenState {
  idle: boolean;
  mark: string;
}

export interface WatchStore {
  /** Every row of this card. */
  rows: () => Promise<OpenRow[]>;
  /** Make this window's row; its id. */
  add: (s: OpenState) => Promise<string>;
  update: (id: string, s: OpenState) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export interface Here {
  whoId: string;
  who: string;
  idle: boolean;
}

export interface WatchOptions {
  store: WatchStore;
  /** Who else has the card open: one entry a person. */
  onPeople: (here: Here[]) => void;
  /** Read the card itself. Answers whether somebody's change arrived. */
  onLook: () => Promise<boolean>;
  /** Looks are failing: since when what is shown may be old; null = well. */
  onLate: (since: number | null) => void;
  /** This window's own row is refused though the others' can be read:
   *  nobody sees this person here, and nothing else would say so. */
  onUnseen?: (refused: boolean) => void;
  /** Ends when this window's saves have landed: its row goes only then, or
   *  the others would look at its going and miss the last of them. */
  settled?: () => Promise<unknown>;
  /** Tests pass their own. */
  now?: () => number;
}

export interface Watch {
  /** The person touched or typed something. */
  active: () => void;
  /** Look now: a form is being opened, the window came back. */
  look: () => void;
  /** This window saved something the card shows. */
  saved: () => void;
  /** The app is put away, or on show again. */
  away: (hidden: boolean) => void;
  stop: () => void;
}

/** Rows whose window is still there: judged against the newest row, never
 *  by this device's own clock. */
export function stillHere(rows: OpenRow[]): OpenRow[] {
  const newest = Math.max(0, ...rows.map((r) => r.at));
  return rows.filter((r) => newest - r.at < GONE_AFTER);
}

/** One entry a person, by name; idle only when every window of theirs is. */
export function peopleOf(rows: OpenRow[]): Here[] {
  const by = new Map<string, Here>();
  for (const r of rows) {
    const k = r.whoId || r.who;
    const had = by.get(k);
    by.set(k, { whoId: r.whoId, who: r.who, idle: r.idle && (had?.idle ?? true) });
  }
  return [...by.values()].sort((a, b) => a.who.localeCompare(b.who));
}

export function watchCard(o: WatchOptions): Watch {
  const now = o.now ?? Date.now;
  let stopped = false;
  let hidden = false;
  let myId = "";
  let state: OpenState = { idle: false, mark: "" };
  let marks = 0;
  let wroteAt = -Infinity;
  let touchedAt = now();
  let changeAt = -Infinity;
  let failed = 0;
  let refused = 0;
  let goodAt = now();
  let fullAt = now();
  let others: OpenRow[] = [];
  let first = true;
  let shown = "";
  let timer: ReturnType<typeof setTimeout> | null = null;
  let looking = false;
  let again = false;

  const off = () => stopped || hidden;
  const idle = () => now() - touchedAt >= IDLE_AFTER;

  // this window's own row: one write at a time, the newest state last
  let wanted = false;
  let writing: Promise<void> | null = null;
  const write = (): Promise<void> => {
    wanted = true;
    writing ??= (async () => {
      try {
        while (wanted && !off()) {
          wanted = false;
          const s = { ...state };
          if (myId === "") myId = await o.store.add(s);
          else await o.store.update(myId, s);
          wroteAt = now();
          if (refused > 1) o.onUnseen?.(false);
          refused = 0;
        }
      } catch {
        // tried again by the next look, and said when that is refused too
        // (a look alone cannot say it: the read may well succeed)
        wanted = false;
        wroteAt = -Infinity;
        if (++refused === 2 && !off()) o.onUnseen?.(true);
      } finally {
        writing = null;
      }
    })();
    return writing;
  };
  /** Take the row away, once any write of it has ended. */
  const leave = async (): Promise<void> => {
    // the words still in a box are saved as the card is left: let that begin
    await new Promise((done) => setTimeout(done));
    await o.settled?.().catch(() => undefined);
    await writing;
    if (!off()) return; // back already
    const id = myId;
    myId = "";
    wroteAt = -Infinity;
    if (id !== "") await o.store.remove(id).catch(() => undefined);
  };

  const show = (rows: OpenRow[]): void => {
    others = rows;
    const here = peopleOf(rows);
    const key = JSON.stringify(here);
    if (key === shown) return;
    shown = key;
    o.onPeople(here);
  };

  const plan = (): void => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (off()) return;
    timer = setTimeout(() => void lookOnce(), lookEvery({ others: others.length > 0, idle: idle(), sinceChange: now() - changeAt, failed }));
  };

  const lookOnce = async (): Promise<void> => {
    if (off()) return;
    if (looking) {
      again = true;
      return;
    }
    looking = true;
    if (timer) clearTimeout(timer);
    timer = null;
    try {
      const due = myId === "" || now() - wroteAt >= BEAT || state.idle !== idle();
      state = { ...state, idle: idle() };
      // the first look waits for this window's row: its time is what the
      // others' are judged by
      if (due) {
        const w = write();
        if (myId === "") await w;
      }
      const rows = await o.store.rows();
      if (off()) return;
      const was = new Map(others.map((r) => [r.id, r.mark]));
      const here = stillHere(rows).filter((r) => r.id !== myId);
      if (myId !== "" && !rows.some((r) => r.id === myId) && !writing) myId = ""; // cleared away: made again at the next look
      // a new mark, or a window that left (its last save may have been made
      // since the last look), or anybody at all at the first look
      const left = [...was.keys()].some((id) => !here.some((r) => r.id === id));
      const signal = left || here.some((r) => (was.has(r.id) ? was.get(r.id) !== r.mark : first || r.mark !== ""));
      show(here);
      first = false;
      if (signal || now() - fullAt >= fullLookEvery({ others: here.length > 0, idle: idle() })) {
        const at = now();
        if (await o.onLook()) changeAt = now();
        fullAt = at;
      }
      goodAt = now();
      if (failed > 1) o.onLate(null);
      failed = 0;
    } catch {
      failed++;
      if (failed > 1 && !off()) o.onLate(goodAt);
    } finally {
      looking = false;
      if (again) {
        again = false;
        void lookOnce();
      } else plan();
    }
  };

  void lookOnce();
  return {
    active() {
      const was = idle();
      touchedAt = now();
      if (was) void lookOnce();
    },
    look: () => void lookOnce(),
    saved() {
      state = { ...state, mark: String(++marks) };
      void write();
    },
    away(h) {
      if (h === hidden || stopped) return;
      hidden = h;
      if (h) {
        if (timer) clearTimeout(timer);
        timer = null;
        void leave();
      } else {
        touchedAt = now();
        fullAt = -Infinity; // whatever was signalled while away was missed
        void lookOnce();
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      if (timer) clearTimeout(timer);
      void leave();
    },
  };
}
