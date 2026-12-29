// Saving a card that others may have open too (two people on one card,
// Ben, 2026-12-29). A card kept in one record was written whole, over
// whatever had been saved since it was opened. Now a save READS the record
// as it stands, lays only what this window changed over it
// (shared/schema/docMerge.ts) and writes that.
//
// The SDK cannot refuse a late write (no version can be sent with an
// update), so two saves can still cross between one's read and its write.
// Each save therefore leaves its mark in the document, and is LOOKED FOR
// once a moment later: a mark that is not there was written over, and what
// was changed is laid in again. Left open, and said to Ben: a person who
// closes the app within that second.

import { Clash, hasMark, mergeDocs } from "../../../shared/schema/docMerge";
import { newId } from "../../../shared/schema/id";
import { asWritten } from "../cardDocs";
import { lastWins } from "../saver";
import { saveCard, storedDocument } from "./cards";

export interface CardSave {
  outputJson: string;
  /** null: the picture is not this window's to write (a roll-up). */
  tileSvg: string | null;
}

export interface OpenCardOptions {
  cardType: string;
  settings: Record<string, unknown>;
  /** The document and the picture as they were read. */
  outputJson: string;
  tileSvg: string;
  read: () => Promise<string | null>;
  write: (outputJson: string | null, tileSvg: string | null) => Promise<void>;
  /** Somebody else changed the same thing: this window's stands, and these
   *  are the other's words. */
  onClash?: (clashes: Clash[]) => void;
  /** A save that was written over is made again: watch it like any save. */
  again?: (save: Promise<void>, retry: () => Promise<void>) => void;
  /** Tests pass their own. */
  lookAfterMs?: number;
}

/** How soon after the last save its mark is looked for. */
const LOOK_AFTER_MS = 1500;
/** A save is laid in again this many times running, then it stands as it is
 *  (something that never merges is writing the same card). */
const AGAIN_AT_MOST = 5;

export interface OpenCard {
  put: (save: CardSave) => Promise<void>;
  retry: () => Promise<void>;
}

export function openCard(o: OpenCardOptions): OpenCard {
  const form = (raw: string): string => asWritten(o.cardType, o.settings, raw);
  /** What this window last had in common with the store: a save is what
   *  differs from it. */
  let base = form(o.outputJson);
  /** The same, as of the last save SEEN in the store. */
  let seen = base;
  let picture = o.tileSvg;
  let last: { save: CardSave; mark: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let again = 0;
  /** The newest save asked for, written or not. */
  let newest: CardSave | null = null;
  /** The last save was written over: the next is laid in from `seen`. */
  let lost = false;

  const writeOver = async (save: CardSave): Promise<void> => {
    if (timer) clearTimeout(timer);
    timer = null;
    const raw = await o.read();
    if (raw === null) throw new Error("The card's record no longer exists.");
    const mark = newId("s");
    // this read answers for the save before it, without waiting for its look
    if (last && hasMark(raw, last.mark)) {
      seen = last.save.outputJson;
      again = 0;
    } else if (last) lost = true;
    last = null;
    const fromSeen = lost;
    const r = mergeDocs(o.cardType, fromSeen ? seen : base, save.outputJson, form(raw), mark);
    const svg = save.tileSvg !== null && save.tileSvg !== picture ? save.tileSvg : null;
    if (r.changesStore || svg !== null) await o.write(r.changesStore ? r.json : null, svg);
    // only now: a save that failed is still to be made, against the same base
    base = save.outputJson;
    if (svg !== null) picture = svg;
    if (fromSeen) lost = false;
    if (r.changesStore && hasMark(r.json, mark)) last = { save, mark };
    if (!last) seen = base;
    if (r.clashes.length > 0) o.onClash?.(r.clashes);
    if (last) timer = setTimeout(() => void look(), o.lookAfterMs ?? LOOK_AFTER_MS);
  };
  const lane = lastWins(writeOver);

  const look = async (): Promise<void> => {
    timer = null;
    const mine = last;
    if (!mine) return;
    const raw = await o.read().catch(() => null);
    // no answer, or a newer save since: that one looks for itself
    if (raw === null || last !== mine) return;
    if (hasMark(raw, mine.mark) || again >= AGAIN_AT_MOST) {
      seen = mine.save.outputJson;
      last = null;
      again = 0;
      return;
    }
    again++;
    last = null;
    lost = true;
    const save = lane.put(newest ?? mine.save);
    if (o.again) o.again(save, lane.retry);
    else await save.catch(() => undefined);
  };

  return {
    put: (save) => {
      newest = save;
      return lane.put(save);
    },
    retry: lane.retry,
  };
}

/** A card's record in the store, opened for saving. */
export function openStored(
  row: { id: string; outputJson: string; tileSvg: string },
  cardType: string,
  settings: Record<string, unknown>,
  more: Pick<OpenCardOptions, "onClash" | "again"> = {}
): OpenCard {
  return openCard({
    ...more,
    cardType,
    settings,
    outputJson: row.outputJson,
    tileSvg: row.tileSvg,
    read: () => storedDocument(row.id),
    write: (json, svg) => saveCard(row.id, json, svg),
  });
}
