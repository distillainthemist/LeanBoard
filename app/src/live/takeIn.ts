// The open card takes in what others changed (two people on one card, Ben,
// 2026-12-29). `look` reads; `settle` shows, and only when it spoils
// nothing: nobody is writing in a box, dragging or in a form, and nothing
// of this window's is still on its way to the store. Until then it waits.

import type { LtkAction } from "../../../shared/schema/actions";
import type { CardScreen } from "../cardRegistry";
import { keepScroll, personIsBusy, sameData } from "../keepFresh";
import { watchPresses } from "../press";
import type { OpenCard } from "../store/openCard";

export interface TakeInOptions {
  host: HTMLElement;
  /** null: the card has no record of its own (it shows the actions). */
  card: OpenCard | null;
  /** The mounted card, once it says how it is shown. */
  screen: () => CardScreen | null;
  actions: {
    /** The list every part of the open card shares; filled in place. */
    list: LtkAction[];
    read: () => Promise<LtkAction[]>;
    /** Changes with every edit of them here. */
    edits: () => string;
    unsaved: () => boolean;
  };
  /** The initiative the card is linked to: read afresh, true if it moved.
   *  null: it did, but the person is in a form over it (`free`), so it
   *  is left as it is and asked for again. */
  linked?: (free: () => boolean) => Promise<boolean | null>;
}

export interface TakeIn {
  /** Read what is stored. True: something somebody else changed. */
  look: () => Promise<boolean>;
  /** Show what waits, if it can be shown now. */
  settle: () => void;
  /** Something the card shows changed under it: draw it again. */
  redraw: () => void;
}

/** Something waits: tried again this often, whatever else happens. */
export const TRY_AGAIN = 1_000;
const AFTER_A_FAILURE = 10_000;

export function takeIn(o: TakeInOptions): TakeIn {
  watchPresses();
  let actions: { list: LtkAction[]; at: string } | null = null;
  let again = false;
  // to be read again: the first try came at the wrong moment
  let linkWaits = false;
  let rowsWait = false;
  const free = (): boolean => !personIsBusy(o.host);
  const readLinked = async (): Promise<boolean> => {
    if (!o.linked) return false;
    const moved = await o.linked(free);
    if (moved === null) linkWaits = true;
    else if (moved) again = true;
    return moved === true;
  };
  const readRows = async (): Promise<boolean> => {
    const moved = (await o.screen()?.rows?.look()) ?? null;
    if (moved === null) rowsWait = o.screen()?.rows !== undefined;
    return moved === true || o.screen()?.rows?.waits() === true;
  };
  /** Read again what waits for it. What must wait once more is left to the
   *  next tick, and a read that failed to one well after it. */
  const reread = (read: () => Promise<boolean>, wait: () => void): void => {
    // only a read that found something goes on at once: one that must wait
    // again, settled from here, would ask for ever without a pause
    read().then(
      (moved) => moved && settle(),
      () => void setTimeout(wait, AFTER_A_FAILURE)
    );
  };

  const settle = (): void => {
    const s = o.screen();
    if (!s) return;
    if (linkWaits && free()) {
      linkWaits = false;
      reread(readLinked, () => (linkWaits = true));
    }
    if (rowsWait && free() && !s.waiting()) {
      rowsWait = false;
      reread(readRows, () => (rowsWait = true));
    }
    if (actions && actions.at !== o.actions.edits()) actions = null; // edited here since: the next look reads them
    const doc = o.card?.incoming() ?? null;
    if (doc === null && !actions && !again && s.rows?.waits() !== true) return;
    if (s.waiting() || o.actions.unsaved() || !free()) return;
    const rows = s.rows?.waits() === true ? s.rows.take() : false;
    if (rows === null) {
      rowsWait = true;
      if (doc === null && !actions && !again) return;
    }
    if (actions) o.actions.list.splice(0, o.actions.list.length, ...actions.list);
    actions = null;
    again = false;
    const owed = (doc !== null && o.card !== null && o.card.took(doc)) || rows === true;
    keepScroll(o.host, () => s.show(doc ?? o.card?.current() ?? "", o.actions.list, owed));
  };

  return {
    look: async () => {
      if (!o.screen()) return false;
      const at = o.actions.edits();
      const [doc, list, linked, rows] = await Promise.all([o.card?.look() ?? false, o.actions.read(), readLinked(), readRows()]);
      const moved = !o.actions.unsaved() && at === o.actions.edits() && !sameData(list, o.actions.list);
      if (moved) actions = { list, at };
      settle();
      return doc || moved || linked || rows;
    },
    settle,
    redraw: () => {
      again = true;
      settle();
    },
  };
}
