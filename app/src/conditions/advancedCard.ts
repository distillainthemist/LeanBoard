// The Advanced winning conditions card on a board
// (docs/advanced-conditions-plan-2026-12-21.md): the control
// (`controls/AdvancedConditions`) over the dated series and the site's
// rosters. Its own lazy chunk — the board pays only for the wrapper in
// `cardRegistry.ts`.
//
// What is read, and when:
//
//  - the marks and field values of the 35 columns ending on the
//    meeting's (five weeks of days; 35 weeks on a weekly card), in the board's ONE coalesced series read;
//  - every carried field's entries before that (one read, by their key
//    prefix; only where a field is carried);
//  - the site's roster patterns and teams, both cached, for the crew on
//    shift;
//  - earlier weeks only when the person steps back to them.
//
// Nothing is written at design time (the card studio): its preview is
// read-only, and this guards the write as well.

import { takesIn, type CardMount } from "../cardRegistry";
import { cellsMark, liveRows } from "../live/rows";
import { AdvancedConditionsEditor } from "../../../controls/AdvancedConditions/editor";
import { cardDayStart, hasCarried, rowRosters, withLiveGrains } from "../../../controls/AdvancedConditions/rosters";
import { addDaysIso, addPeriods, ADV_SETTINGS_KEY, AdvCell, AdvConfig, carriedPrefix, intervalOf, LONG_RUN_MAX, openingSlot, parseAdvConfig, parseAdvDoc, RowRoster, serializeAdvDoc, stepsByShift } from "../../../controls/AdvancedConditions/types";
import { parseStatusCodes, resolveStatusCodes } from "../../../controls/SqdpcCard/types";
import { defaultPalette, paletteMap } from "../../../shared/palette";
import { nowIso, todayIso } from "../../../shared/schema/id";
import { saver } from "../saver";
import { getBoard } from "../store/boards";
import { allSiteTeams, rosterPatternLibrary } from "../store/config";
import { guardSave } from "../prompts";
import { applySeries, listSeries, listSeriesByPrefix, retrySeries } from "../store/series";
import { instanceDay } from "../store/seriesMap";


const rawOf = (v: unknown): string => (typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v));

export function mountAdvancedConditions(opts: CardMount): () => void {
  let dead = false;
  const s = saver(opts);
  const live = opts.designTime !== true;
  const config = (opts.settings.config ?? {}) as Record<string, unknown>;
  const palette = opts.palette ?? paletteMap(defaultPalette());
  const codes = resolveStatusCodes(parseStatusCodes(rawOf(config.statusCodes)), palette);
  const anchor = instanceDay(opts.instanceWhen);
  const doc = parseAdvDoc("").envelope;
  let cfg: AdvConfig = parseAdvConfig(opts.settings[ADV_SETTINGS_KEY]);
  /** What one column is: days, weekdays or weeks. A card that follows a
   *  roster is always days, so the rosters' read never changes it. */
  const interval = intervalOf(cfg);
  /** The earliest day handed to the card: the longest run it can show. */
  let loadedFrom = addPeriods(interval, anchor, -(LONG_RUN_MAX - 1));
  let reading: Promise<void> = Promise.resolve();

  const windowCells = async (from: string, to: string): Promise<AdvCell[]> => (await listSeries(opts.boardId, opts.cardId, from, to)) as AdvCell[];

  const editor = new AdvancedConditionsEditor(opts.host, {
    onCells: (put, del) => {
      if (live) void guardSave(`series|${opts.boardId}|${opts.cardId}`, opts.title !== "" ? `“${opts.title}”` : "a mark", applySeries(opts.boardId, opts.cardId, put, del), () => retrySeries(opts.boardId, opts.cardId));
      // a tiny document save carries the fresh picture; the data stays in rows
      rows.edited();
      s.save(serializeAdvDoc({ ...doc, meta: { ...doc.meta, updated: nowIso() } }));
    },
    onActions: (actions) => opts.onActions(actions.map((a) => (a.instanceId === "" ? { ...a, instanceId: opts.instanceKey } : a))),
    onSnapshot: s.onSnapshot,
    onNeedHistory: (from) => {
      // one read at a time, each for the weeks not yet handed in
      reading = reading.then(async () => {
        if (dead || from >= loadedFrom) return;
        const newFrom = addPeriods(interval, from, -(LONG_RUN_MAX - 8));
        try {
          const cells = await windowCells(newFrom, addDaysIso(loadedFrom, -1));
          loadedFrom = newFrom;
          rows.loaded(null);
          if (!dead) editor.addCells(cells, newFrom);
        } catch (err) {
          console.warn("advanced conditions history load failed", err);
        }
      });
    },
  });
  const show = (rosters: Record<string, RowRoster>) =>
    editor.setOptions({
      config: cfg,
      codes,
      palette,
      anchor,
      opening: openingSlot(opts.instanceWhen, cardDayStart(cfg, rosters), stepsByShift(cfg), todayIso()),
      rosters,
    });
  editor.setTheme(opts.theme);
  editor.setChrome(opts.title, rawOf(opts.settings.prompts));
  editor.setPeople(opts.people); // the action assignee roster
  editor.setReadOnly(opts.readOnly);
  editor.setDisableActions(opts.designTime === true || config.disableActions === true);
  editor.setActions(opts.actions); // the open card's own list, never a copy
  show({});

  const readCells = async (): Promise<AdvCell[]> => {
    const from = loadedFrom;
    const [cells, carried] = await Promise.all([
      windowCells(from, anchor),
      hasCarried(cfg) ? (listSeriesByPrefix(opts.boardId, opts.cardId, carriedPrefix(interval), addDaysIso(from, -1)) as Promise<AdvCell[]>) : Promise.resolve([] as AdvCell[]),
    ]);
    return [...carried, ...cells];
  };
  // what others mark while it is open (two people on one card, 2026-12-29)
  let fresh: AdvCell[] | null = null;
  const rows = liveRows<AdvCell[]>({ place: () => opts, read: readCells, mark: cellsMark, lay: (cells) => (fresh = cells) });
  takesIn(
    opts,
    s,
    (_raw, actions) => {
      editor.takeIn(fresh, actions);
      fresh = null;
    },
    { rows }
  );

  // the crew on shift: the site's patterns and teams as they are now
  void (async () => {
    try {
      const site = cfg.site !== "" ? cfg.site : ((await getBoard(opts.boardId))?.site ?? "");
      if (site === "" || !cfg.groups.some((g) => g.rows.some((r) => r.kind === "pattern"))) return;
      const [lib, teams] = await Promise.all([rosterPatternLibrary(), allSiteTeams()]);
      if (dead) return;
      const rosters = rowRosters(cfg, lib[site] ?? [], teams[site] ?? []);
      cfg = withLiveGrains(cfg, rosters);
      show(rosters);
    } catch (err) {
      console.warn("advanced conditions rosters load failed", err);
    }
  })();

  // the entries: five weeks, and every carried field's before them
  void (async () => {
    try {
      const cells = await readCells();
      if (!dead) editor.addCells(cells, loadedFrom);
      rows.loaded(cells);
    } catch (err) {
      console.warn("advanced conditions series load failed", err);
      rows.loaded(null);
    }
  })();

  return () => {
    dead = true;
    editor.destroy();
    opts.host.replaceChildren();
  };
}
