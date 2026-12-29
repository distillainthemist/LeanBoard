// The open card takes in what others changed (two people on one card, Ben,
// 2026-12-29). `look` reads; `settle` shows, and only when it spoils
// nothing: nobody is writing in a box, dragging or in a form, and nothing
// of this window's is still on its way to the store. Until then it waits.

import type { LtkAction } from "../../../shared/schema/actions";
import type { CardScreen } from "../cardRegistry";
import { keepScroll, personIsBusy, sameData, watchPresses } from "../keepFresh";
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
    edits: () => number;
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

export function takeIn(o: TakeInOptions): TakeIn {
  watchPresses();
  let actions: { list: LtkAction[]; at: number } | null = null;
  let again = false;
  let linkWaits = false;
  const free = (): boolean => !personIsBusy(o.host);
  const readLinked = async (): Promise<boolean> => {
    if (!o.linked) return false;
    const moved = await o.linked(free);
    if (moved === null) linkWaits = true;
    else if (moved) again = true;
    return moved !== false;
  };

  const settle = (): void => {
    const s = o.screen();
    if (!s) return;
    if (linkWaits && free()) {
      linkWaits = false;
      readLinked().then(settle, () => (linkWaits = true));
    }
    if (actions && actions.at !== o.actions.edits()) actions = null; // edited here since: the next look reads them
    const doc = o.card?.incoming() ?? null;
    if (doc === null && !actions && !again) return;
    if (s.waiting() || o.actions.unsaved() || !free()) return;
    if (actions) o.actions.list.splice(0, o.actions.list.length, ...actions.list);
    actions = null;
    again = false;
    const owed = doc !== null && o.card !== null && o.card.took(doc);
    keepScroll(o.host, () => s.show(doc ?? o.card?.current() ?? "", o.actions.list, owed));
  };

  return {
    look: async () => {
      if (!o.screen()) return false;
      const at = o.actions.edits();
      const [doc, list, linked] = await Promise.all([o.card?.look() ?? false, o.actions.read(), readLinked()]);
      const moved = !o.actions.unsaved() && at === o.actions.edits() && !sameData(list, o.actions.list);
      if (moved) actions = { list, at };
      settle();
      return doc || moved || linked;
    },
    settle,
    redraw: () => {
      again = true;
      settle();
    },
  };
}
