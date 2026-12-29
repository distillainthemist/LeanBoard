// Improvement — reading metric values off the initiative boards' KPI
// cards (P6c). The seeded KPI slots carry `settings.metric.key`; the live
// row's KpiTrend doc holds the charted points + target/limits. One boards
// read + one rows read cover every initiative; the result is a map the
// RAG rollups and the tab's metric column both use.

import { GOOD_BAD, optionIndexOf } from "../../../controls/KpiTrendCard/tracking";
import { wordedCells } from "../../../shared/schema/optionReadings";
import type { OptionTracking } from "../../../shared/schema/optionReadings";
import { directionOf } from "./templateModel";
import type { TemplateMetric } from "./templateModel";
import { OWN_SERIES_BOARD, ownSeriesCard } from "../priorities/model";
import { parseKpiTrend } from "../../../controls/KpiTrendCard/types";
import { parseManifest } from "../store/mappers";
import type { BoardSummary } from "../store/mappers";
import type { CardRow } from "../store/cards";
import { Initiative, MetricReading, metricRag, worstMetricRag } from "./initiativeModel";
import { EMPTY_SPEC_SERIES, SPEC_SERIES_PREFIX, specFor, SpecSeries, specSeriesFromCells } from "../../../shared/schema/specSeries";
import { todayIso } from "../../../shared/schema/id";
import { READ_FROM_START, readFrom } from "./readWindow";
import { isReadingOf, metricLocation, trackingDisplay } from "./metricLocation";
import type { MetricLocation } from "./metricLocation";
import type { DatedState, DatedValue } from "./sparkline";
import type { DriverNode } from "./vdt/model";
import { sortPoints } from "../store/seriesMap";
import { StaleCadence, staleWords } from "./staleMetric";

/** A metric's last reading + its spec history (grid entry: per-period
 *  targets carry forward, so the RAG reads the spec in force on the
 *  reading's date). Keyed by `<initiativeId>|<metricKey>` (and, for
 *  driver-linked metrics, by the driver id as well). */
export interface DriverLast {
  last: number | null;
  /** The raw stored value (good/bad and picklist metrics). */
  raw: string;
  date: string;
  spec: SpecSeries;
  /** A good / bad or picklist DRIVER's reading as label + state. */
  display?: { label: string; rag: "green" | "amber" | "red" | null; ends?: boolean };
  /** The last few numeric readings, oldest first — the sparkline
   *  (2026-11-17). The read already carried every point. */
  tail?: number[];
  /** The cadence its readings are kept at — what "stale" is judged by
   *  (staleMetric.ts, 2026-11-25). Absent: the definition's own. */
  cadence?: StaleCadence;
  /** The last few readings as stored, oldest first: a state metric's
   *  stepped line is drawn from them (2026-12-21). */
  rawTail?: string[];
  /** …or, for a good / bad or picklist DRIVER, already as states. */
  states?: StateTail;
  /** EVERY reading the read brought back, as stored, each with its
   *  date, oldest first (issue review 2026-12-22, issue 5): a sparkline
   *  places a reading at its date in the calendar year. The read
   *  already carried them; until then only the last twelve VALUES were
   *  kept and their dates dropped. */
  dated?: { date: string; value: string }[];
  /** …and a good / bad or picklist DRIVER's, already as places in its
   *  option list. */
  statesDated?: DatedState[];
}

/** A state metric's last readings for its tile's stepped line: each
 *  reading's option by its place in the list (0 = the first), oldest
 *  first, and each option's state in listed order. */
export interface StateTail {
  tail: number[];
  rags: ("green" | "amber" | "red" | null)[];
}

/** Stored readings as a state tail. A value that is none of the options
 *  is left out (`optionIndexOf`, the trend card's own rule). */
export function stateTailOf(kind: "goodbad" | "picklist", options: { label: string; state: "green" | "amber" | "red" | null | "" }[], raws: string[]): StateTail {
  const opts = kind === "goodbad" ? GOOD_BAD : options.map((o) => ({ label: o.label, state: (o.state === "" ? null : o.state) as "green" | "amber" | "red" }));
  const tail = raws.map((r) => optionIndexOf({ kind, options: opts }, r)).filter((i) => i >= 0);
  return { tail: tail.slice(-SPARK_POINTS), rags: opts.map((o) => o.state ?? null) };
}

/** Dated readings as places in the option list (0 = the first option);
 *  a value that is none of the options is left out. */
export function statesDatedOf(kind: "goodbad" | "picklist", options: { label: string; state: "green" | "amber" | "red" | null | "" }[], dated: { date: string; value: string }[]): DatedState[] {
  const opts = kind === "goodbad" ? GOOD_BAD : options.map((o) => ({ label: o.label, state: (o.state === "" ? null : o.state) as "green" | "amber" | "red" }));
  return dated.map((r) => ({ date: r.date.slice(0, 10), at: optionIndexOf({ kind, options: opts }, r.value) })).filter((r) => r.at >= 0);
}

/** How many readings a sparkline's `tail` keeps (what "has it ever been
 *  read" and the older tests read; the drawing reads `dated`). */
export const SPARK_POINTS = 12;

export interface MetricValue {
  key: string;
  name: string;
  unit: string;
  last: number | null;
  /** What to show for the last reading (good/bad and picklist metrics
   *  have a label, not a number); "" = nothing recorded. */
  display: string;
  target: number | null;
  rag: "green" | "amber" | "red" | null;
  /** ★ starred (several may be) + the metric's objective sentence. */
  starred: boolean;
  objective: string;
  /** The sparkline's inputs (2026-11-17): the last readings, oldest
   *  first, and the spec in force. Empty tail = nothing to draw (a
   *  good / bad or picklist metric, or no reading yet). */
  tail: number[];
  /** A good / bad or picklist metric's readings, for its stepped line
   *  (2026-12-21). Absent: none, or a number metric. */
  states?: StateTail;
  /** What the calendar-year sparkline draws (issue review 2026-12-22,
   *  issue 5). All optional, so a value built before then still reads:
   *  `tracking` says whether the metric is a number or a state;
   *  `dated` are a number metric's readings with their dates;
   *  `statesDated` a state metric's, as places in its option list;
   *  `plan` the spec's own history and the level under it, from which
   *  the green and red zones step through the year. */
  tracking?: "value" | "state";
  dated?: DatedValue[];
  statesDated?: DatedState[];
  plan?: { series: SpecSeries; level: { target: number | null; usl: number | null; lsl: number | null } };
  usl: number | null;
  lsl: number | null;
  direction: "up" | "down" | "range";
  /** "No reading for 9 weeks" when the metric is STALE (staleMetric.ts,
   *  programme D1): a period ended more than five working days ago with
   *  no reading in it or since. "" otherwise. A mark only — it never
   *  changes `rag` or any status. */
  stale: string;
}

/** An initiative's metrics as the status rule reads them — EVERY metric,
 *  by name and state (a metric with no reading carries null). */
export function statusMetricsOf(state: InitiativeMetricState | undefined): { name: string; rag: "green" | "amber" | "red" | null }[] {
  return (state?.values ?? []).map((v) => ({ name: v.name, rag: v.rag }));
}

export interface InitiativeMetricState {
  values: MetricValue[];
  rag: "green" | "amber" | "red" | null;
}

/** One metric as a value: its last reading against the spec in force.
 *  `ml`: where its readings live (the driver's series or its own
 *  location); `doc`: the seeded single KPI card's in-card document, on
 *  the older boards that have one. Shared by an initiative's metrics and
 *  a priority's own. */
export function metricValueOf(
  def: TemplateMetric,
  ml: DriverLast | null,
  doc: { points: { value: number }[]; target?: number | null; usl?: number | null; lsl?: number | null; unit?: string } | null = null,
  today: string = todayIso()
): MetricValue {
  const key = def.key;
  // stale: judged from the newest reading's date at the cadence the
  // readings are kept at (an older in-card document carries no dates)
  // …unless its latest reading is an option that ENDS it (report 5,
  // 2026-12-08): a finished metric is not asked for another reading
  const ended = ml?.display ? ml.display.ends === true : def.tracking === "picklist" && trackingDisplay(def, ml?.raw ?? "").ends === true;
  const stale = !ended && ml && ml.date !== "" ? staleWords(ml.date, ml.cadence ?? def.cadence ?? "weekly", today) : "";
  if (ml?.display) {
    return { key, name: def.name, unit: "", last: null, display: ml.display.label, target: null, rag: ml.display.rag, starred: def.primary === true, objective: def.objective ?? "", tail: [], tracking: "state", statesDated: ml.statesDated ?? [], ...(ml.states ? { states: ml.states } : {}), usl: null, lsl: null, direction: directionOf(def), stale };
  }
  if (def.tracking !== "value") {
    const disp = trackingDisplay(def, ml?.raw ?? "");
    const states = stateTailOf(def.tracking === "goodbad" ? "goodbad" : "picklist", def.options ?? [], ml?.rawTail ?? (ml && ml.raw !== "" ? [ml.raw] : []));
    const kind = def.tracking === "goodbad" ? "goodbad" : "picklist";
    const statesDated = statesDatedOf(kind, def.options ?? [], ml?.dated ?? []);
    return { key, name: def.name, unit: "", last: null, display: disp.label, target: null, rag: disp.rag, starred: def.primary === true, objective: def.objective ?? "", tail: [], tracking: "state", statesDated, ...(states.tail.length > 0 ? { states } : {}), usl: null, lsl: null, direction: directionOf(def), stale };
  }
  const points = doc?.points ?? [];
  const last = ml ? ml.last : points.length > 0 ? points[points.length - 1].value : null;
  // the in-card target wins (owners tune it there); the definition's
  // target is the fallback — and a per-period spec point in force on
  // the reading's date beats both
  const level = {
    target: doc?.target ?? def.target ?? null,
    usl: doc?.usl ?? def.usl ?? null,
    lsl: doc?.lsl ?? def.lsl ?? null,
  };
  const spec = ml && ml.date !== "" ? specFor(ml.spec, ml.date, level) : specFor(EMPTY_SPEC_SERIES, "", level);
  const reading: MetricReading = {
    last,
    ...spec,
    goodDirection: directionOf(def),
  };
  return {
    key,
    name: def.name,
    unit: def.unit ?? doc?.unit ?? "",
    last,
    display: last === null ? "" : `${last}${def.unit}`,
    target: reading.target,
    rag: metricRag(reading),
    starred: def.primary === true,
    objective: def.objective ?? "",
    tail: ml ? (ml.tail ?? []) : points.slice(-SPARK_POINTS).map((pt) => pt.value),
    tracking: "value",
    // each reading with its date: the series' own, else the older
    // in-card document's points (which carry a date each)
    dated: ml
      ? (ml.dated ?? []).map((r) => ({ date: r.date.slice(0, 10), value: Number(r.value) })).filter((r) => r.value !== null && Number.isFinite(r.value))
      : points.filter((pt): pt is { value: number; date: string } => typeof (pt as { date?: unknown }).date === "string").map((pt) => ({ date: pt.date.slice(0, 10), value: pt.value })),
    plan: { series: ml ? ml.spec : EMPTY_SPEC_SERIES, level },
    usl: reading.usl,
    lsl: reading.lsl,
    direction: reading.goodDirection,
    stale,
  };
}

export function buildMetricState(
  initiatives: Initiative[],
  boards: Pick<BoardSummary, "boardId" | "manifestRaw">[],
  rows: (CardRow & { boardId: string })[],
  /** Last recorded value per DRIVER — a driver-linked metric's points live
   *  on the driver's series, not the card's doc (metric rework). */
  driverLast: Map<string, DriverLast> = new Map()
): Map<string, InitiativeMetricState> {
  const byBoard = new Map(boards.map((b) => [b.boardId, b]));
  const rowByCard = new Map(rows.map((r) => [`${r.boardId}|${r.cardId}`, r]));
  const out = new Map<string, InitiativeMetricState>();
  for (const i of initiatives) {
    if (i.boardId === "") continue;
    const board = byBoard.get(i.boardId);
    if (!board) continue;
    const values: MetricValue[] = [];
    const slots = parseManifest(board.manifestRaw).slots;
    for (const def of i.metrics) {
      const key = def.key;
      // the seeded single card (older boards) still carries the in-card doc
      const slot = slots.find((sl) => sl.cardType === "KpiTrendCard" && String(((sl.settings.metric ?? {}) as Record<string, unknown>).key ?? "") === key) ?? null;
      const row = slot ? rowByCard.get(`${i.boardId}|${slot.cardId}`) : undefined;
      const doc = row ? parseKpiTrend(row.outputJson).envelope.data : null;
      const ml = driverLast.get(`${i.id}|${key}`) ?? (def.driverId && def.driverLink !== "leads" ? driverLast.get(def.driverId) : undefined) ?? null;
      values.push(metricValueOf(def, ml, doc));
    }
    // ★ starred first (definition order within) — the register, tiles and
    // roll-up read values[0]; the Objectives row reads every starred one
    if (!values.some((v) => v.starred) && values.length > 0) values[0].starred = true;
    values.sort((a, b) => (a.starred === b.starred ? 0 : a.starred ? -1 : 1));
    out.set(i.id, { values, rag: worstMetricRag(values.map((v) => v.rag)) });
  }
  return out;
}

/** One metric's last reading and spec history, from its location: a
 *  good / bad or picklist driver's latest label, a driver's series, or
 *  the metric's own cells. */
/** A metric's last reading and sparkline tail from its own cells (a
 *  typed metric: every non-spec key is a reading). Pure. */
export function lastFromCells(
  cells: { key: string; date: string; shift: string; value: string }[],
  isActual: (key: string) => boolean,
  spec: SpecSeries,
  /** Is this stored value a reading of the metric as it is tracked now
   *  (`isReadingOf`)? Absent: every value with something in it. */
  isReading?: (value: string) => boolean
): DriverLast {
  const pts = cells.filter((c) => isActual(c.key) && c.value !== "" && (isReading === undefined || isReading(c.value))).sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1));
  const lastPt = pts.length > 0 ? pts[pts.length - 1] : null;
  const n = lastPt ? Number(lastPt.value) : NaN;
  const tail = pts.slice(-SPARK_POINTS).map((c) => Number(c.value)).filter((x) => Number.isFinite(x));
  return { last: Number.isFinite(n) ? n : null, raw: lastPt ? lastPt.value : "", date: lastPt ? lastPt.date : "", spec, tail, rawTail: pts.slice(-SPARK_POINTS).map((c) => c.value), dated: pts.map((c) => ({ date: c.date.slice(0, 10), value: c.value })) };
}

const FAR = "2999-12-31";

/** One metric to read: where its readings are, and what they are. */
export interface LastWanted {
  loc: MetricLocation;
  d: DriverNode | null;
  m?: Pick<TemplateMetric, "tracking" | "options">;
}

/** The last reading and plan history of MANY metrics, in the order asked
 *  (2026-12-29). Until then each metric was two requests of its own: a
 *  site of sixty initiatives sent over a hundred to open Improvement.
 *  They are gathered twenty places to a request, those with the longest
 *  windows together, so that one yearly metric does not make nineteen
 *  weekly ones read their whole past. null = it could not be read. */
export async function readLasts(wanted: LastWanted[]): Promise<(DriverLast | null)[]> {
  if (wanted.length === 0) return [];
  const { listSeriesAt, listSpecAt, PLACES_A_READ } = await import("../store/series");
  const today = todayIso();
  const at = (p: { boardId: string; cardId: string }) => `${p.boardId}|${p.cardId}`;
  const places = new Map<string, { boardId: string; cardId: string; from: string }>();
  for (const { loc } of wanted) {
    const from = readFrom(today, loc.cadence);
    const had = places.get(at(loc));
    if (!had) places.set(at(loc), { boardId: loc.boardId, cardId: loc.cardId, from });
    else if (from < had.from) had.from = from;
  }
  type Cell = { key: string; date: string; shift: string; value: string; long?: string };
  const found = new Map<string, { cells: Cell[]; spec: Cell[] }>();
  const list = [...places.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  const reads: Promise<void>[] = [];
  for (let i = 0; i < list.length; i += PLACES_A_READ) {
    const some = list.slice(i, i + PLACES_A_READ);
    reads.push(
      Promise.all([listSeriesAt(some, some[0].from, FAR), listSpecAt(some, SPEC_SERIES_PREFIX, FAR).catch(() => [])]).then(
        ([cells, spec]) => {
          for (const p of some) found.set(at(p), { cells: [], spec: [] });
          for (const c of cells) found.get(at(c))?.cells.push(c);
          for (const c of spec) found.get(at(c))?.spec.push(c);
        },
        () => undefined
      )
    );
  }
  await Promise.all(reads);
  return Promise.all(
    wanted.map(async (w) => {
      const got = found.get(at(w.loc));
      if (!got) return null;
      const from = readFrom(today, w.loc.cadence);
      return lastAt(w, got.cells.filter((c) => c.date >= from), got.spec, from !== READ_FROM_START).catch(() => null);
    })
  );
}

/** One metric's last reading and spec history from its cells: a good /
 *  bad or picklist driver's latest label, a driver's series, or the
 *  metric's own cells. Readings are read in a WINDOW by cadence
 *  (readWindow.ts, 2026-11-22); a metric with nothing inside it is
 *  asked for its one latest reading, so it never reads as "no data". */
/** An own metric's options, for putting its readings in their words. */
const optionsOf = (m: Pick<TemplateMetric, "tracking" | "options"> | undefined): OptionTracking | null => (m && m.tracking === "picklist" ? { kind: "picklist", options: m.options ?? [] } : null);

async function lastAt({ loc, d, m }: LastWanted, stored: { key: string; date: string; shift: string; value: string }[], specCells: { key: string; date: string; shift: string; value: string }[], bounded: boolean): Promise<DriverLast> {
  const { latestSeriesCell } = await import("../store/series");
  const spec = specSeriesFromCells(specCells);
  // each reading in its option's words of today, once, here
  const picklist = loc.driverId !== "" ? d?.tracking : optionsOf(m);
  const cells = wordedCells(picklist, stored);
  if (loc.driverId !== "" && d && d.tracking.kind !== "value") {
    // a good / bad or picklist driver: the latest label + its state
    const { stateOf } = await import("./vdt/model");
    const raw = cells.filter((c) => c.key === loc.actualKey && c.value !== "").map((c) => ({ key: c.key, date: c.date.slice(0, 10), shift: c.shift || "-", value: c.value }));
    let lastPt: { date: string; shift: string; value: string } | null = [...raw].sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1)).pop() ?? null;
    if (lastPt === null && bounded) {
      const old = await latestSeriesCell("vdt", loc.driverId, "actual").catch(() => null);
      lastPt = old ? wordedCells(picklist, [old])[0] : null;
    }
    const st = stateOf(d.tracking, lastPt ? lastPt.value : "");
    const sorted = [...raw].filter((c) => c.value !== "").sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1));
    const states = stateTailOf(d.tracking.kind === "goodbad" ? "goodbad" : "picklist", d.tracking.options, sorted.length > 0 ? sorted.map((c) => c.value) : lastPt ? [lastPt.value] : []);
    const asDated = (sorted.length > 0 ? sorted : lastPt ? [lastPt] : []).map((c) => ({ date: c.date.slice(0, 10), value: c.value }));
    return { last: null, raw: lastPt ? lastPt.value : "", date: lastPt ? lastPt.date.slice(0, 10) : "", spec: EMPTY_SPEC_SERIES, display: st, ...(states.tail.length > 0 ? { states } : {}), statesDated: statesDatedOf(d.tracking.kind === "goodbad" ? "goodbad" : "picklist", d.tracking.options, asDated) };
  }
  if (loc.driverId !== "") {
    let pts = sortPoints(cells.filter((c) => c.key === loc.actualKey).map((c) => ({ date: c.date, shift: c.shift || "-", value: Number(c.value) })).filter((p) => Number.isFinite(p.value)));
    if (pts.length === 0 && bounded) {
      const old = await latestSeriesCell("vdt", loc.driverId, "actual").catch(() => null);
      const n = old ? Number(old.value) : NaN;
      if (old && Number.isFinite(n)) pts = [{ date: old.date, shift: old.shift || "-", value: n }];
    }
    const lastPt = pts.length > 0 ? pts[pts.length - 1] : null;
    return { last: lastPt ? lastPt.value : null, raw: lastPt ? String(lastPt.value) : "", date: lastPt ? lastPt.date : "", spec, tail: pts.slice(-SPARK_POINTS).map((pt) => pt.value), dated: pts.map((pt) => ({ date: pt.date.slice(0, 10), value: String(pt.value) })) };
  }
  let mine = cells;
  if (bounded && !mine.some((c) => loc.isActual(c.key) && c.value !== "")) {
    const old = await latestSeriesCell(loc.boardId, loc.cardId).catch(() => null);
    if (old) mine = wordedCells(picklist, [old]);
  }
  return lastFromCells(mine, loc.isActual, spec, m ? (v) => isReadingOf(m, v) : undefined);
}

/** Where a priority's own metric keeps its readings: the driver's series
 *  when it is one from the tree, else the series table at the priority's
 *  own location. */
export function ownMetricLocation(priorityId: string, m: TemplateMetric, driver: DriverNode | null): MetricLocation {
  const loc = metricLocation(m, OWN_SERIES_BOARD, priorityId, [], driver);
  return loc.driverId !== "" ? loc : { ...loc, cardId: ownSeriesCard(priorityId, m.key) };
}

/** The last reading of every metric defined ON these priorities, keyed
 *  `<priorityId>|<metricKey>`. `site`: whose value driver tree a linked
 *  metric reads ("" = none: a company-level priority's are typed). */
export async function loadOwnMetricLasts(items: { id: string; site: string; metrics: TemplateMetric[] }[]): Promise<Map<string, DriverLast>> {
  const out = new Map<string, DriverLast>();
  const withMetrics = items.filter((x) => x.metrics.length > 0);
  if (withMetrics.length === 0) return out;
  const { listDrivers } = await import("../store/valueDrivers");
  const driverCache = new Map<string, Promise<DriverNode[]>>();
  const driversFor = (site: string) => {
    if (!driverCache.has(site)) driverCache.set(site, listDrivers(site).catch(() => []));
    return driverCache.get(site)!;
  };
  // which metrics are TYPED (their readings sit at the priority's own
  // location) and which read a value driver's series
  const typed: { id: string; m: TemplateMetric; loc: MetricLocation }[] = [];
  const linked: { id: string; m: TemplateMetric; loc: MetricLocation; d: DriverNode | null }[] = [];
  await Promise.all(
    withMetrics.map(async (p) => {
      const drivers = p.site !== "" && p.metrics.some((m) => m.driverId) ? await driversFor(p.site) : [];
      for (const m of p.metrics) {
        const d = m.driverId ? (drivers.find((x) => x.id === m.driverId) ?? null) : null;
        const loc = ownMetricLocation(p.id, m, d);
        if (loc.driverId !== "") linked.push({ id: p.id, m, loc, d });
        else typed.push({ id: p.id, m, loc });
      }
    })
  );
  const jobs: Promise<void>[] = [
    readLasts(linked).then((lasts) =>
      lasts.forEach((v, k) => {
        const x = linked[k];
        if (v !== null) out.set(`${x.id}|${x.m.key}`, { ...v, cadence: x.loc.cadence });
      })
    ),
  ];
  if (typed.length > 0) {
    // ONE read for every typed metric's readings and one for their plan
    // history (2026-11-22: it was two reads a metric), sorted out here
    jobs.push(
      (async () => {
        const { listBoardSeries, listBoardSpec, latestSeriesCell } = await import("../store/series");
        const today = todayIso();
        const froms = typed.map((x) => readFrom(today, x.loc.cadence));
        const earliest = froms.reduce((a, b) => (b < a ? b : a));
        const [cells, specCells] = await Promise.all([listBoardSeries(OWN_SERIES_BOARD, earliest, FAR), listBoardSpec(OWN_SERIES_BOARD, SPEC_SERIES_PREFIX, FAR).catch(() => [])]);
        const sorted = sortOwnCells(typed.map((x, k) => ({ card: x.loc.cardId, from: froms[k] })), cells, specCells);
        await Promise.all(
          typed.map(async (x, k) => {
            let mine: { key: string; date: string; shift: string; value: string }[] = wordedCells(optionsOf(x.m), sorted[k].cells);
            if (froms[k] !== READ_FROM_START && !mine.some((c) => x.loc.isActual(c.key) && c.value !== "")) {
              const old = await latestSeriesCell(x.loc.boardId, x.loc.cardId).catch(() => null);
              if (old) mine = wordedCells(optionsOf(x.m), [old]);
            }
            out.set(`${x.id}|${x.m.key}`, { ...lastFromCells(mine, x.loc.isActual, specSeriesFromCells(sorted[k].spec), (v) => isReadingOf(x.m, v)), cadence: x.loc.cadence });
          })
        );
      })().catch(() => undefined)
    );
  }
  await Promise.all(jobs);
  return out;
}

/** A whole board's cells, sorted out by metric: each gets the cells at
 *  ITS card, readings from its own window on, and its own plan history.
 *  Two priorities may carry a metric of the same name — the card is
 *  `<priorityId>/<key>`, so they never mix. Pure. */
export function sortOwnCells<C extends { cardId: string; date: string }>(wants: { card: string; from: string }[], cells: C[], specCells: C[]): { cells: C[]; spec: C[] }[] {
  const byCard = new Map<string, C[]>();
  for (const c of cells) (byCard.get(c.cardId) ?? byCard.set(c.cardId, []).get(c.cardId)!).push(c);
  const specByCard = new Map<string, C[]>();
  for (const c of specCells) (specByCard.get(c.cardId) ?? specByCard.set(c.cardId, []).get(c.cardId)!).push(c);
  return wants.map((w) => ({ cells: (byCard.get(w.card) ?? []).filter((c) => c.date >= w.from), spec: specByCard.get(w.card) ?? [] }));
}

/** A priority's own metrics as values, in definition order. Every one
 *  shows — there is no starring on a priority. */
export function ownMetricValues(priorityId: string, metrics: TemplateMetric[], lasts: Map<string, DriverLast>): MetricValue[] {
  return metrics.map((m) => ({ ...metricValueOf(m, lasts.get(`${priorityId}|${m.key}`) ?? null), starred: true }));
}

/** The last recorded reading per metric, read from wherever it lives
 *  (metricLocation): the driver's series, the seeded single card, or the
 *  Metrics card's sub-location. Read together (`readLasts`). */
export async function loadMetricLasts(
  initiatives: Initiative[],
  boards: Pick<BoardSummary, "boardId" | "manifestRaw">[] = []
): Promise<Map<string, DriverLast>> {
  const out = new Map<string, DriverLast>();
  const { listDrivers } = await import("../store/valueDrivers");
  const byBoard = new Map(boards.map((b) => [b.boardId, b]));
  const driverCache = new Map<string, Promise<DriverNode[]>>();
  const driversFor = (site: string) => {
    if (!driverCache.has(site)) driverCache.set(site, listDrivers(site).catch(() => []));
    return driverCache.get(site)!;
  };
  const wanted: (LastWanted & { key: string })[] = [];
  await Promise.all(
    initiatives.map(async (i) => {
      if (i.boardId === "") return;
      const board = byBoard.get(i.boardId);
      const slots = board ? parseManifest(board.manifestRaw).slots : [];
      const metricsCardId = slots.find((sl) => sl.cardType === "MetricsCard")?.cardId ?? "";
      const drivers = i.metrics.some((m) => m.driverId) ? await driversFor(i.org.site) : [];
      for (const m of i.metrics) {
        const d = m.driverId ? (drivers.find((x) => x.id === m.driverId) ?? null) : null;
        wanted.push({ key: `${i.id}|${m.key}`, loc: metricLocation(m, i.boardId, metricsCardId, slots, d), d, m });
      }
    })
  );
  const lasts = await readLasts(wanted);
  lasts.forEach((read, k) => {
    if (read === null) return;
    const { key, loc } = wanted[k];
    const v: DriverLast = { ...read, cadence: loc.cadence };
    out.set(key, v);
    if (loc.driverId !== "") out.set(loc.driverId, v);
  });
  return out;
}

/** @deprecated use loadMetricLasts — kept for the callers' shape. */
export const loadDriverLasts = loadMetricLasts;
