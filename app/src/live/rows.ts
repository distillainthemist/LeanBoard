// A card whose marks or readings are rows of the dated series (SQDPC, both
// Winning conditions cards, the trend chart, the Pareto, the Capture
// list): what others changed in them, for live/takeIn.ts (two people on
// one card, Ben, 2026-12-29). Each window writes its own cells and no
// other's, so nothing is merged; what is read here is only shown.

import { SeriesCell } from "../store/seriesMap";
import { seriesUnsaved } from "../store/series";

export interface RowsOnScreen {
  /** Read them afresh. True: others changed some. null: this window's own
   *  are on their way, so what is read may be older than they are: ask
   *  again. */
  look: () => Promise<boolean | null>;
  /** Something read waits to be shown. */
  waits: () => boolean;
  /** Lay it in the card, to be painted next. True: this window had marked
   *  something too, so the picture it stored has only its own. null: it
   *  has marked something since the read, which is dropped. */
  take: () => boolean | null;
}

export interface LiveRows<T> extends RowsOnScreen {
  /** The person marked something here. */
  edited: () => void;
  /** The card shows this now, by a road of its own (its first read).
   *  null: it does not show what is stored, so the next look lays it. */
  loaded: (now: T | null) => void;
}

/** The same whatever order the rows came in. */
export const cellsMark = (cells: SeriesCell[]): string =>
  JSON.stringify(cells.map((c) => [c.key, c.date, c.shift, c.value, c.long ?? ""].join("\u0001")).sort());

export function liveRows<T>(o: { place: () => { boardId: string; cardId: string }; read: () => Promise<T>; mark: (now: T) => string; lay: (now: T) => void }): LiveRows<T> {
  let ready = false;
  let shown = "";
  let stamp = 0;
  let mine = false;
  let got: { now: T; at: number } | null = null;
  const unsaved = () => seriesUnsaved(o.place().boardId, o.place().cardId);
  return {
    edited: () => {
      stamp++;
      mine = true;
    },
    loaded: (now) => {
      ready = true;
      stamp++;
      got = null;
      shown = now === null ? "" : o.mark(now);
    },
    look: async () => {
      if (!ready || unsaved()) return null;
      const at = stamp;
      const now = await o.read();
      if (at !== stamp || unsaved()) return null;
      if (!mine && o.mark(now) === shown) {
        got = null;
        return false;
      }
      got = { now, at };
      // after a mark of this window's own, what is read differs by that
      // alone, most often: laid, but not told as somebody's change
      return !mine;
    },
    waits: () => got !== null,
    take: () => {
      const g = got;
      got = null;
      if (!g || g.at !== stamp || unsaved()) return null;
      o.lay(g.now);
      shown = o.mark(g.now);
      const owed = mine;
      mine = false;
      return owed;
    },
  };
}
