// The initiative Metrics card (Ben, 2026-09-08): every metric on the
// initiative from its DEFINITION (so a metric added in Edit details is on
// the board at once), ★ first — latest value, this period's target, state
// dot, sparkline over the last page of buckets. A value row expands into
// the KPI chart (readings, per-reading actions, ⊞ Grid); good/bad and
// picklist rows enter directly in a bucket strip. Each row reads/writes
// its own location (metricLocation): the driver's series when linked,
// else the seeded single card's (older boards), else a sub-location under
// this card — so single KPI cards and the drivers tab show the same data.
//
// ON A MEETING BOARD (cards proposal 2026-12-15, piece 2) the same card
// lists the metrics set in ITS OWN settings (`settings.metrics`, up to
// eight; typed, or one from the value driver tree). There it shows a
// PAST meeting as at that meeting's date, as the single KPI card does,
// and it stores a picture of itself for its tile and a closed meeting
// (`metricsSnapshot.ts`). On an initiative's board nothing changes.

import { statePointsFromCells } from "../../../controls/KpiTrendCard/tracking";
import { wordedCells } from "../../../shared/schema/optionReadings";
import type { CardMount } from "../cardRegistry";
import { el, clear } from "../../../shared/ui/dom";
import { paletteMap } from "../../../shared/palette";
import { todayIso } from "../../../shared/schema/id";
import { KpiTrendEditor } from "../../../controls/KpiTrendCard/editor";
import { SCHEMA_ID } from "../../../controls/KpiTrendCard/types";
import { DEFAULT_ROWS_CARD, EMPTY_SPEC_SERIES } from "../../../shared/schema/specSeries";
import { listInitiatives } from "../store/initiatives";
import { getBoard } from "../store/boards";
import { parseManifest } from "../store/mappers";
import { appPalettes } from "../store/config";
import { listDrivers } from "../store/valueDrivers";
import { guardSave } from "../prompts";
import { applySeries, latestSeriesCell, listSeries, retrySeries } from "../store/series";
import { staleWords } from "./staleMetric";
import { staleTag } from "./staleMark";
import { parseDay } from "../../../shared/schema/buckets";
import { chartWindow, ChartWindow, READ_FROM_START, readFrom, spanChartWindow } from "./readWindow";
import { ChartSpan, SPAN_MAX_BUCKETS } from "../../../shared/schema/buckets";
import { listSpecSeries } from "../store/driverSeries";
import { diffPoints, pointsFromCells } from "../store/seriesMap";
import { ragPaletteKey } from "../priorities/model";
import { directionOf, normalizeMetrics, TemplateMetric } from "./templateModel";
import { ledDriver, metricLocation, MetricLocation, seriesDriver, isReadingOf } from "./metricLocation";
import { DriverNode, DriverTracking, driverDiffPoints, driverDiffStatePoints, driverPointsFromCells, driverStatePointsFromCells, stateOf, trackingOptions } from "./vdt/model";
import { GridSource, loadGridCells } from "./vdt/grid";
import { GridCell, pageColumns, pageOriginAround } from "./vdt/gridModel";
import { Initiative, metricRag } from "./initiativeModel";
import { asAtDay, metricsSnapshotSvg, pictureMark, snapshotNumber } from "./metricsSnapshot";
import { saver } from "../saver";
import { helpName } from "../help/help";

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

interface Row {
  m: TemplateMetric;
  loc: MetricLocation;
  driver: DriverNode | null;
  source: GridSource;
  cells: GridCell[];
  /** Raw last value (own non-value metrics keep strings). */
  lastRaw: string;
  /** Non-numeric (good / bad, picklist): the driver's tracking, or the
   *  own metric's; null = a number. */
  tracking: DriverTracking | null;
  /** What the chart reads: the last twelve readings through to today,
   *  or the readings alone when they are too old (readWindow.ts). */
  win: ChartWindow;
  /** The driver this metric LEADS (its name), when the link is an
   *  influence only; "" otherwise. `driver` is null for such a metric. */
  leads: string;
  /** "No reading for 9 weeks" when the metric is stale, else ""
   *  (staleMetric.ts, programme D1). */
  stale: string;
  /** The page around today — where the values grid opens. */
  page: { from: string; to: string };
  /** The chart's window when the host chose a span, else null. */
  openOn: { from: string; to: string } | null;
  /** A chosen span was longer than a chart draws: it shows its last
   *  periods, and says so. */
  spanCut: boolean;
}

/** The tracking a metric row is measured under. */
function trackingFor(m: TemplateMetric, d: DriverNode | null): DriverTracking | null {
  if (d && d.tracking.kind !== "value") return d.tracking;
  if (!d && m.tracking !== "value") return { kind: m.tracking, options: m.options ?? [] };
  return null;
}

/** Metrics from somewhere other than an initiative board (a PRIORITY's
 *  own metrics, 2026-11-19): the same chart grid, the same Update values
 *  road, over the metrics the host hands in. */
export interface MetricsCardSource {
  metrics: TemplateMetric[];
  /** Whose value driver tree a linked metric reads ("" = none). */
  site: string;
  /** Where a metric's readings live. */
  locate: (m: TemplateMetric, driver: DriverNode | null) => MetricLocation;
  /** Shown when there are no metrics ("" = draw nothing). */
  emptyNote: string;
  /** Values were written: the host's own picture is stale. */
  onValuesChanged?: () => void;
  /** Whose readings these are, in the values grid's note ("this
   *  priority's readings"). */
  ownerWords?: string;
  /** More sites whose value driver trees the metrics may read (report
   *  10, 2026-12-08: a priority's measures come from initiatives at
   *  several sites). */
  sites?: string[];
  /** Read-only for THIS metric, whatever the card is (a measure that is
   *  an initiative's is read here and filled in there). */
  readOnlyFor?: (m: TemplateMetric) => boolean;
  /** Words after the cadence under this metric's name (the initiative
   *  a referenced measure comes from). */
  noteFor?: (m: TemplateMetric) => string;
  /** A button in this metric's title strip ("Open initiative"). */
  titleActionFor?: (m: TemplateMetric) => { label: string; title?: string; run: () => void } | null;
  /** A span the host chose for every chart (a priority's optional
   *  chart span, issue review 2026-12-21, issue 8). Absent = each chart
   *  is the standard view. Only a host with NO stored picture hands one
   *  in: an initiative's board and a meeting's card keep the standard
   *  view, because their picture is everyone's. */
  span?: ChartSpan;
}

/** An initiative's board, or an initiative template's: the list there
 *  is the initiative's, never the card's own. */
export const isInitiativeBoard = (boardId: string): boolean => boardId.startsWith("init-") || boardId.startsWith("tpl-");

/** A meeting card's own metrics, from its settings. No star: a
 *  meeting's metrics feed no tile, status or summary. */
export function ownMetrics(settings: Record<string, unknown>): TemplateMetric[] {
  const raw = Array.isArray(settings.metrics) ? (settings.metrics as TemplateMetric[]) : [];
  return normalizeMetrics(raw.map((m) => ({ ...m }))).map((m) => {
    const { primary: _star, ...rest } = m;
    void _star;
    return rest as TemplateMetric;
  });
}

export function mountMetricsCard(opts: CardMount & { source?: MetricsCardSource }): () => void {
  const wrap = el("div", "app-mc");
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-mc-note", "Loading…"));
  let dead = false;
  const editors: KpiTrendEditor[] = [];
  const today = todayIso();
  let ragColor = (rag: "green" | "amber" | "red"): string => (rag === "green" ? "#2e7d32" : rag === "amber" ? "#c77800" : "#c62828");
  let initiative: Initiative | null = null;
  /** A MEETING board's card: the list is the card's own (its settings). */
  let meeting = false;
  /** The day a past meeting is shown as at ("" = today). Meeting only. */
  let asAt = "";
  /** The day everything is read around, and the last day read. */
  const ref = (): string => (asAt !== "" ? asAt : today);
  const until = (): string => (asAt !== "" ? asAt : "2999-12-31");
  const ownerWords = (): string | undefined => opts.source?.ownerWords ?? (meeting ? "this card's readings" : undefined);
  let rows: Row[] = [];
  let slots: { cardType: string; cardId: string; settings: Record<string, unknown> }[] = [];
  let drivers: DriverNode[] = [];

  const level = (m: TemplateMetric) => ({ target: m.target, lsl: m.lsl ?? null, usl: m.usl ?? null });
  const sourceNote = (m: TemplateMetric): string => {
    const words = opts.source?.noteFor?.(m) ?? "";
    return words !== "" ? ` · ${words}` : "";
  };
  /** Read-only for this metric: the card's, or the host's word for it. */
  const readOnlyOf = (m: TemplateMetric): boolean => opts.readOnly || opts.source?.readOnlyFor?.(m) === true;

  const sourceFor = (m: TemplateMetric, loc: MetricLocation, d: DriverNode | null): GridSource => ({
    tracking: trackingFor(m, d) ?? undefined,
    boardId: loc.boardId,
    cardId: loc.cardId,
    cadence: loc.cadence,
    aggregate: loc.aggregate,
    unit: d ? d.unit : m.unit,
    format: d ? d.format : undefined,
    level: level(m),
    rows: d ? d.format.rows : (m.rows ?? DEFAULT_ROWS_CARD),
    isActual: loc.isActual,
    newActual: (col) => (loc.actualKey !== "" ? { key: loc.actualKey, date: col.anchor, shift: col.shift } : { key: `k${Math.random().toString(36).slice(2, 10)}`, date: col.anchor, shift: "-" }),
    readOnly: readOnlyOf(m),
  });

  const loadRow = async (m: TemplateMetric): Promise<Row> => {
    // a metric that only LEADS a driver keeps readings of its own: the
    // driver is an influence, not its series. Treating it as the driver
    // read the driver's key at the metric's own location and drew an
    // empty chart (Ben, 2026-11-25: linked as Leads, "now it is missing").
    const d = seriesDriver(m, drivers);
    const loc = opts.source ? opts.source.locate(m, d) : metricLocation(m, opts.boardId, opts.cardId, slots, d);
    const source = sourceFor(m, loc, d);
    // a chosen span: this page, around the span's end, is what the row
    // READS; the grid opens on the months the chart shows (`openOn`)
    const span = opts.source?.span ?? null;
    const origin = pageOriginAround(span && span.to !== "" ? span.to : ref(), loc.cadence);
    const cols = pageColumns(loc.cadence, origin);
    const tracking = trackingFor(m, d);
    // a past meeting reads no later than its own day
    const pageTo = cols[cols.length - 1].to < until() ? cols[cols.length - 1].to : until();
    // numeric: folded per bucket with spec; non-numeric: one label per bucket
    const cells = await loadGridCells(source, cols[0].from, pageTo).catch(() => []);
    let lastRaw = "";
    if (tracking) {
      const raw = wordedCells(tracking, await listSeries(loc.boardId, loc.cardId, "1900-01-01", until()).catch(() => []));
      // the latest reading that IS a state: an old number is not one
      const last = [...raw.filter((c) => loc.isActual(c.key) && isReadingOf(m, c.value))].sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1)).pop();
      lastRaw = last ? last.value : "";
    }
    // the chart's span: when were this metric's readings? Read in the
    // cadence's window; a metric with nothing inside it is asked for its
    // one latest reading
    const page = { from: cols[0].from, to: pageTo };
    const since = readFrom(ref(), loc.cadence);
    let dates = (await listSeries(loc.boardId, loc.cardId, since, until()).catch(() => [])).filter((c) => loc.isActual(c.key) && c.value !== "").map((c) => c.date);
    if (dates.length === 0 && since !== READ_FROM_START) {
      const old = await latestSeriesCell(loc.boardId, loc.cardId, loc.actualKey).catch(() => null);
      // the one latest reading counts only if the meeting had seen it
      if (old && old.date.slice(0, 10) <= until()) dates = [old.date];
    }
    const newest = dates.reduce((a, b) => (b > a ? b : a), "");
    const usual = chartWindow(ref(), loc.cadence, dates, page);
    const chosen = span ? spanChartWindow(span, loc.cadence, usual) : null;
    return { m, loc, driver: d, leads: ledDriver(m, drivers)?.name ?? "", source, cells, lastRaw, tracking, win: chosen ?? usual, spanCut: chosen?.cut === true, page, openOn: chosen ? { from: chosen.from, to: chosen.to } : null, stale: tracking && stateOf(tracking, lastRaw).ends === true ? "" : staleWords(newest, loc.cadence, ref()) };
  };

  const load = async () => {
    const [inits, board, palettes] = await Promise.all([
      opts.source ? Promise.resolve([] as Initiative[]) : listInitiatives().catch(() => []),
      opts.source ? Promise.resolve(null) : getBoard(opts.boardId).catch(() => null),
      appPalettes().catch(() => ({ states: [], titles: [] })),
    ]);
    if (dead) return;
    const stateColors = paletteMap(palettes.states);
    ragColor = (rag) => stateColors[ragPaletteKey(rag)] ?? "#9a948a";
    if (opts.source) {
      // the host's metrics, as handed in: no initiative, no board slots
      // the trees of every site the metrics come from
      const sites = [...new Set([opts.source.site, ...(opts.source.sites ?? [])].filter((x) => x !== ""))];
      drivers = opts.source.metrics.some((m) => m.driverId) ? (await Promise.all(sites.map((st) => listDrivers(st).catch(() => [])))).flat() : [];
      rows = await Promise.all(opts.source.metrics.map(loadRow));
      if (dead) return;
      paint();
      return;
    }
    initiative = inits.find((i) => i.boardId === opts.boardId) ?? null;
    if (!initiative && !isInitiativeBoard(opts.boardId)) {
      // a MEETING board: the card's own list, from its settings
      meeting = true;
      asAt = asAtDay(opts.instanceWhen, today);
      slots = [];
      const own = ownMetrics(opts.settings);
      drivers = own.some((m) => m.driverId) && board ? await listDrivers(board.site).catch(() => []) : [];
      rows = await Promise.all(own.map(loadRow));
      if (dead) return;
      paint();
      return;
    }
    if (!initiative) {
      clear(wrap);
      wrap.appendChild(el("div", "app-cp-muted app-mc-note", "This card lists an initiative's metrics — it belongs on an initiative board."));
      return;
    }
    slots = board ? parseManifest(board.manifestRaw).slots : [];
    drivers = await listDrivers(initiative.org.site).catch(() => []);
    const metrics = normalizeMetrics(initiative.metrics);
    metrics.sort((a, b) => (a.primary ? -1 : b.primary ? 1 : 0));
    rows = await Promise.all(metrics.map(loadRow));
    if (dead) return;
    paint();
  };

  /** A metric's full trend (the KPI editor) mounted into `host` — a numeric
   *  run chart or, for good / bad and picklist, the category trend. The
   *  grid dialog ("Update values…") is the one place values are entered. */
  const mountChart = (host: HTMLElement, r: Row): KpiTrendEditor => {
    // the chart reads its own span, and the grid opens on it (`openOn`)
    const window = { from: r.win.from, to: r.win.to };
    const prefix = `${r.m.key}:`;
    let lastPoints: { id: string; date: string; value: number; shift?: string; label?: string }[] = [];
    const ed = new KpiTrendEditor(host, {
      onChange: (env2) => {
        // values change only through the grid; this covers a stray edit
        const next = env2.data.points.map((p) => ({ ...p }));
        if (r.driver && r.tracking) {
          const strip = (p: { id: string; date: string; value: number; shift?: string; label?: string }) => ({ ...p, id: p.id.startsWith(prefix) ? p.id.slice(prefix.length) : p.id });
          const { put, del } = driverDiffStatePoints(lastPoints.map(strip), next.map(strip), r.tracking);
          void guardSave(`series|${r.loc.boardId}|${r.loc.cardId}`, `“${r.m.name}”`, applySeries(r.loc.boardId, r.loc.cardId, put, del), () => retrySeries(r.loc.boardId, r.loc.cardId));
        } else if (r.driver) {
          const strip = (p: { id: string; date: string; value: number; shift?: string }) => ({ ...p, id: p.id.startsWith(prefix) ? p.id.slice(prefix.length) : p.id });
          const { put, del } = driverDiffPoints(lastPoints.map(strip), next.map(strip));
          void guardSave(`series|${r.loc.boardId}|${r.loc.cardId}`, `“${r.m.name}”`, applySeries(r.loc.boardId, r.loc.cardId, put, del), () => retrySeries(r.loc.boardId, r.loc.cardId));
        } else if (!r.tracking) {
          const { put, del } = diffPoints(lastPoints, next);
          void guardSave(`series|${r.loc.boardId}|${r.loc.cardId}`, `“${r.m.name}”`, applySeries(r.loc.boardId, r.loc.cardId, put, del), () => retrySeries(r.loc.boardId, r.loc.cardId));
        }
        lastPoints = next;
      },
      onActions: (actions) => opts.onActions(actions.map((a) => (a.instanceId === "" ? { ...a, instanceId: opts.instanceKey } : a))),
      titleAction: opts.source?.titleActionFor?.(r.m) ?? undefined,
      onGrid: () => {
        void (async () => {
          const { openValueGridDialog } = await import("./vdt/gridDialog");
          await openValueGridDialog({
            title: r.m.name,
            location: { boardId: r.loc.boardId, cardId: r.loc.cardId },
            driver: r.driver ? { id: r.driver.id, cadence: r.driver.cadence, aggregate: r.driver.aggregate, unit: r.driver.unit, format: r.driver.format, tracking: r.driver.tracking } : null,
            cadence: r.loc.cadence,
            unit: r.driver ? r.driver.unit : r.m.unit,
            level: level(r.m),
            rows: r.source.rows,
            tracking: r.tracking ?? undefined,
            window: r.page,
            // the grid opens on the months its chart shows (issue review
            // 2026-12-22, issue 4); with no span, on its own rule
            openOn: r.openOn ?? undefined,
            ownerWords: ownerWords(),
            readOnly: readOnlyOf(r.m),
            onClosed: (changed) => {
              if (changed) void reloadRow(r);
            },
          });
        })();
      },
    });
    editors.push(ed);
    ed.setTheme(opts.theme);
    const lastSeen = r.win.asOf !== "" ? ` · last reading ${parseDay(r.win.asOf).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : "";
    const cutNote = r.spanCut ? ` · the last ${SPAN_MAX_BUCKETS} periods of the span` : "";
    ed.setChrome(`${r.m.primary ? "★ " : ""}${r.m.name}${r.driver ? " · VDT" : ""}\n${r.loc.cadence}${r.driver ? ` · from value driver ${r.driver.name}` : r.leads !== "" ? ` · leads ${r.leads}` : ""}${sourceNote(r.m)}${lastSeen}${cutNote}`, "");
    ed.setTrendAsOf(r.win.asOf);
    ed.setTrendSpan(opts.source?.span ?? null);
    ed.setReadOnly(readOnlyOf(r.m));
    ed.setPeople(opts.people);
    ed.setActions(opts.actions);
    // per-reading actions belong to a board's card (not a host's list)
    ed.setCanRaise(opts.designTime !== true && !opts.source);
    ed.setSpec({ target: r.m.target, usl: r.m.usl ?? null, lsl: r.m.lsl ?? null, unit: r.driver ? r.driver.unit : r.m.unit });
    const shifts = r.loc.cadence === "shiftly" ? ["D", "N"] : null;
    ed.setReadingMode({ cadence: r.loc.cadence, shifts });
    if (r.tracking) {
      const t = r.tracking;
      ed.setTracking({ kind: t.kind === "goodbad" ? "goodbad" : "picklist", options: trackingOptions(t), color: (st) => ragColor(st) });
    }
    void (async () => {
      const [stored, spec] = await Promise.all([
        listSeries(r.loc.boardId, r.loc.cardId, window.from, window.to),
        listSpecSeries(r.loc.boardId, r.loc.cardId, window.to).catch(() => EMPTY_SPEC_SERIES),
      ]);
      if (dead || !editors.includes(ed)) return;
      const cells = wordedCells(r.tracking, stored);
      let points: { id: string; date: string; value: number; shift?: string; label?: string }[];
      if (r.tracking && r.driver) points = driverStatePointsFromCells(cells, r.tracking).map((p) => ({ ...p, id: prefix + p.id }));
      else if (r.tracking) {
        // the standalone trend card's own rule: a reading that is none of
        // the states is LEFT OUT. This drew it as the FIRST state, so a
        // metric changed from numbers to good / bad showed each old number
        // as "Good", where the grid showed nothing (Ben, test 1, 2026-12-21)
        const t = r.tracking;
        points = statePointsFromCells(cells, { kind: t.kind === "goodbad" ? "goodbad" : "picklist", options: trackingOptions(t).map((o) => ({ label: o.label, state: o.state })) }, r.loc.isActual).points;
      } else points = r.driver ? driverPointsFromCells(cells).map((p) => ({ ...p, id: prefix + p.id })) : pointsFromCells(cells);
      lastPoints = points.map((p) => ({ ...p }));
      if (shifts) ed.setReadingMode({ cadence: r.loc.cadence, shifts: [...new Set([...shifts, ...points.map((p) => p.shift ?? "").filter((x) => x !== "")])] });
      ed.setSpecSeries(spec);
      ed.setEnvelope({ schema: SCHEMA_ID, meta: { title: "", updated: "" }, data: { points, target: null, usl: null, lsl: null, unit: "" } });
    })();
    return ed;
  };

  const destroyEditors = () => {
    for (const e of editors) e.destroy();
    editors.length = 0;
  };

  /** The card's picture, for its tile and a closed meeting — a MEETING
   *  board's card only. It rides the card's save (`saver`), and a save is
   *  made only when the picture differs from the one this meeting
   *  already holds, so opening the card writes nothing. A read-only
   *  mount (a closed meeting) never writes. */
  const pic = saver(opts);
  const takePicture = () => {
    if (!meeting) return;
    const svg = metricsSnapshotSvg(
      rows.map((r) => {
        const withValue = r.cells.filter((c) => c.actual.value !== null || (c.actual.raw ?? "") !== "");
        const last = withValue[withValue.length - 1];
        const st = r.tracking && r.lastRaw !== "" ? stateOf(r.tracking, r.lastRaw) : null;
        // the state by the ONE rule for a metric's reading (`metricRag`):
        // the plan, limits and direction in force on that reading. The
        // grid's own cell colour knows nothing of "lower is better".
        const target = last ? (last.plan.value ?? r.m.target) : r.m.target;
        const rag = st
          ? st.rag
          : last && last.actual.value !== null
            ? metricRag({ last: last.actual.value, target, usl: last.usl.value ?? r.m.usl ?? null, lsl: last.lsl.value ?? r.m.lsl ?? null, goodDirection: directionOf(r.m) })
            : null;
        return {
          name: r.m.name,
          display: r.tracking ? (st?.label ?? "") : last && last.actual.value !== null ? snapshotNumber(last.actual.value) : "",
          unit: r.tracking ? "" : r.driver ? r.driver.unit : r.m.unit,
          target: r.tracking ? null : target,
          color: rag ? ragColor(rag) : "",
          tail: r.tracking ? [] : withValue.flatMap((c) => (c.actual.value !== null ? [c.actual.value] : [])).slice(-12),
        };
      }),
      asAt
    );
    pic.onSnapshot(svg);
    // the studio buffers a card's document: a picture taken there is its
    // tile only, never an edit to save
    if (opts.readOnly || opts.designTime === true) return;
    // one mark a meeting: the picture's, with the occurrence it is of
    const doc = JSON.stringify({ metricsPicture: pictureMark(svg), of: opts.instanceWhen });
    if (doc !== opts.outputJson) pic.save(doc);
  };

  /** The chart grid (Ben, 2026-09-14): every metric's full trend, 1 / 2 / 3
   *  columns by count (1 · 2–4 · 5+), rows sharing the card's height; a
   *  click on a chart pops it out large. */
  const paint = () => {
    destroyEditors();
    clear(wrap);
    if (rows.length === 0) {
      if (opts.source) {
        if (opts.source.emptyNote !== "") wrap.appendChild(el("div", "app-cp-muted app-mc-note", opts.source.emptyNote));
        return;
      }
      // in a board overview tile nobody can follow the instruction, so
      // its half is not drawn there (report 4, 2026-12-08)
      const note = el("div", "app-cp-muted app-mc-note", meeting ? "No metrics on this card yet" : "No metrics on this initiative yet");
      note.appendChild(el("span", "app-mc-note-more", meeting ? " — add them in the card's settings." : " — add them in Edit details."));
      wrap.appendChild(note);
      takePicture();
      return;
    }
    takePicture();
    const cols = rows.length <= 1 ? 1 : rows.length <= 4 ? 2 : 3;
    const grid = el("div", `app-mc-chartgrid app-mc-cols-${cols}`);
    // a scrolling host (the priority popup's Metrics tab) sizes rows by
    // its own CSS so every chart keeps a readable height (issue 32)
    if (!wrap.closest(".app-cp-ov-chartercard-scroll")) grid.style.gridTemplateRows = `repeat(${Math.ceil(rows.length / cols)}, minmax(0, 1fr))`;
    for (const r of rows) {
      const cell = helpName("card.metrics.chart", el("div", "app-mc-chart" + (r.m.primary ? " app-mc-chart-primary" : "")));
      grid.appendChild(cell);
      // a chart's name lives in its title strip, and a board overview
      // tile hides every strip: there the name is a caption on its own
      // line above the chart, starred for a key metric (report 4,
      // 2026-12-08). Drawn only inside a tile (CSS).
      const cap = el("div", "app-mc-cap");
      if (r.m.primary) cap.appendChild(el("span", "app-mc-star", "★ "));
      cap.appendChild(document.createTextNode(r.m.name));
      cell.appendChild(cap);
      mountChart(cell, r);
      // a stale metric says so on its chart (a mark only — no status)
      if (r.stale !== "") cell.appendChild(helpName("card.metrics.chart.stale", staleTag(r.stale, "app-mc-stale")));
      cell.addEventListener("click", (e) => {
        const t = e.target as HTMLElement;
        if (t.closest("button, .ltk-dialog-overlay, .ltk-kebab, .ltk-menu, circle")) return;
        popOut(r);
      });
    }
    wrap.appendChild(grid);
  };

  /** One metric's trend, large, with the same Update values road. */
  const popOut = (r: Row) => {
    const scrim = el("div", "app-modal-overlay");
    const box = el("div", "app-modal app-modal-wide app-mc-dialog");
    const host = el("div", "app-mc-dialoghost");
    box.appendChild(host);
    scrim.appendChild(box);
    document.body.appendChild(scrim);
    const ed = mountChart(host, r);
    const foot = el("div", "app-modal-footer");
    const done = btn("Done", "app-btn app-btn-primary");
    done.addEventListener("click", () => {
      ed.destroy();
      editors.splice(editors.indexOf(ed), 1);
      scrim.remove();
      void reloadRow(r);
    });
    foot.appendChild(done);
    box.appendChild(foot);
  };

  const reloadRow = async (r: Row) => {
    const fresh = await loadRow(r.m);
    const k = rows.findIndex((x) => x.m.key === r.m.key);
    if (k >= 0) rows[k] = fresh;
    if (!dead) paint();
    opts.source?.onValuesChanged?.();
  };

  void load().catch((err) => {
    clear(wrap);
    wrap.appendChild(el("div", "app-board-note", `Metrics could not load: ${err instanceof Error ? err.message : String(err)}`));
  });
  return () => {
    dead = true;
    destroyEditors();
    wrap.remove();
  };
}
