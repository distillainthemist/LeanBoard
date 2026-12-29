// The Capture list on a board (issue review 2026-12-21, issue 1): the
// control (`controls/CaptureList`) over the dated series. Its own lazy
// chunk: the board pays only for the wrapper in `cardRegistry.ts`.
//
// What is read, and when:
//
//  - the newest entries, one more than the card shows, in ONE read
//    (newest first, limited): the extra one says whether there are more;
//  - every entry, only when the person presses "All entries" (or where
//    the card is set to show them all).
//
// What is written: one series row for an entry added or changed, one
// removed for an entry deleted. Never the whole list: two people adding
// at the same moment write two rows, and neither replaces the other.
// Nothing is written at design time (the card studio).

import { takesIn, type CardMount } from "../cardRegistry";
import { cellsMark, liveRows } from "../live/rows";
import { CaptureListEditor } from "../../../controls/CaptureList/editor";
import { cellFromEntry, ENTRY_PREFIX, entryFromCell, LIST_SCHEMA_ID, ListEntry, parseShown } from "../../../controls/CaptureList/types";
import { parseColumns } from "../../../controls/CaptureCard/types";
import { serializeEnvelope } from "../../../shared/schema/envelope";
import { nowIso } from "../../../shared/schema/id";
import { saver } from "../saver";
import { applySeries, listNewestByPrefix, listSeriesByPrefix } from "../store/series";
import { instanceDay, SeriesCell } from "../store/seriesMap";

const rawOf = (v: unknown): string => (typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v));

export function mountCaptureList(opts: CardMount): () => void {
  let dead = false;
  const s = saver(opts);
  const live = opts.designTime !== true;
  const config = (opts.settings.config ?? {}) as Record<string, unknown>;
  const columns = parseColumns(rawOf(config.columnsJSON));
  const limit = parseShown(config.shown);
  // a past meeting sees the list as it stood on its day
  const until = instanceDay(opts.instanceWhen);
  const entriesOf = (cells: { key: string; date: string; shift: string; value: string; long?: string }[]): ListEntry[] => cells.map(entryFromCell).filter((e): e is ListEntry => e !== null);

  /** One entry's write. The tiny document save carries the fresh
   *  picture; the entries stay in their rows. */
  const write = (put: ListEntry[], del: ListEntry[]) => {
    if (live) {
      void applySeries(opts.boardId, opts.cardId, put.map((e) => cellFromEntry(e, columns)), del.map((e) => cellFromEntry(e, columns))).catch((err: unknown) => {
        console.warn("capture list save failed", err);
        if (!dead) editor.setWarning(`That change was not saved: ${err instanceof Error ? err.message : String(err)}`);
      });
    }
    rows.edited();
    s.save(serializeEnvelope({ schema: LIST_SCHEMA_ID, meta: { title: "", updated: nowIso() }, data: {} }));
  };

  /** Every entry is asked for, and not the newest alone. */
  let whole = limit === 0;
  const readCells = (): Promise<SeriesCell[]> =>
    whole ? listSeriesByPrefix(opts.boardId, opts.cardId, ENTRY_PREFIX, until) : listNewestByPrefix(opts.boardId, opts.cardId, ENTRY_PREFIX, until, limit + 1);

  const loadAll = async () => {
    try {
      whole = true;
      const cells = await readCells();
      if (!dead) editor.setEntries(entriesOf(cells), true);
      rows.loaded(cells);
    } catch (err) {
      console.warn("capture list: reading every entry failed", err);
      whole = limit === 0;
      rows.loaded(null);
      if (!dead) editor.setWarning("The earlier entries could not be read just now.");
    }
  };

  const editor = new CaptureListEditor(opts.host, {
    onAdd: (e) => write([e], []),
    onEdit: (e) => write([e], []),
    onDelete: (e) => write([], [e]),
    onNeedAll: () => void loadAll(),
    onSnapshot: s.onSnapshot,
  });
  editor.setTheme(opts.theme);
  editor.setChrome(opts.title, rawOf(opts.settings.prompts));
  editor.setPeople(opts.people);
  editor.setReadOnly(opts.readOnly);
  editor.setColumns(columns);
  editor.setShown(limit);

  // what others add while it is open (two people on one card, 2026-12-29)
  let fresh: ListEntry[] | null = null;
  const rows = liveRows<SeriesCell[]>({ place: () => opts, read: readCells, mark: cellsMark, lay: (cells) => (fresh = entriesOf(cells)) });
  takesIn(
    opts,
    s,
    () => {
      if (fresh) editor.setEntries(fresh, whole || fresh.length <= limit);
      fresh = null;
    },
    { rows }
  );

  if (limit === 0) void loadAll();
  else {
    void (async () => {
      try {
        const cells = await readCells();
        const newest = entriesOf(cells);
        // one more than is shown came back: there are others
        if (!dead) editor.setEntries(newest, newest.length <= limit);
        rows.loaded(cells);
      } catch (err) {
        console.warn("capture list load failed", err);
        rows.loaded(null);
        if (!dead) editor.setWarning("The entries could not be read just now.");
      }
    })();
  }

  return () => {
    dead = true;
    editor.destroy();
    opts.host.replaceChildren();
  };
}
