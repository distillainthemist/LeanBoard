// Cadence buckets (grid entry, 2026-09-08) — shared so the KPI card
// (controls/) and the app agree on what "this week" means: ISO weeks
// Monday→Sunday, calendar months, calendar quarters, calendar years;
// shiftly and daily are single days.
//
// Quarterly (report 1, issue review 2026-12-08): the three-month spans
// from January, April, July and October. A financial year that starts on
// any of those has the SAME four spans and only numbers them otherwise,
// so a quarter is named by its months ("Oct–Dec 26"), never "Q4".

export type BucketCadence = "shiftly" | "daily" | "weekly" | "monthly" | "quarterly" | "annually";

const pad = (n: number) => String(n).padStart(2, "0");
/** `n` calendar days on from a local date — by calendar FIELDS, never
 *  milliseconds: a day is not 86 400 000 ms across a daylight-saving
 *  change, and ms arithmetic landed a bucket start a day early once
 *  the machine's zone had DST (2026-11-06: two tests green in
 *  Brisbane, red in Auckland). */
const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const isoDate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string): Date => new Date(`${s.slice(0, 10)}T00:00:00`);

/** The bucket a date falls in at a cadence: its span (inclusive). */
export function bucketSpan(date: string, cadence: BucketCadence): { from: string; to: string } {
  const d = parseDay(date);
  if (cadence === "shiftly" || cadence === "daily") return { from: isoDate(d), to: isoDate(d) };
  if (cadence === "weekly") {
    const day = (d.getDay() + 6) % 7; // Mon=0
    const from = addDays(d, -day);
    return { from: isoDate(from), to: isoDate(addDays(from, 6)) };
  }
  if (cadence === "monthly") {
    return { from: isoDate(new Date(d.getFullYear(), d.getMonth(), 1)), to: isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
  }
  if (cadence === "quarterly") {
    const first = d.getMonth() - (d.getMonth() % 3);
    return { from: isoDate(new Date(d.getFullYear(), first, 1)), to: isoDate(new Date(d.getFullYear(), first + 3, 0)) };
  }
  return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
}

/** The anchor `n` buckets on from a date's bucket (negative = back). */
export function addBuckets(anchor: string, cadence: BucketCadence, n: number): string {
  const d = parseDay(bucketSpan(anchor, cadence).from);
  if (cadence === "shiftly" || cadence === "daily") return isoDate(addDays(d, n));
  if (cadence === "weekly") return isoDate(addDays(d, n * 7));
  if (cadence === "monthly") return isoDate(new Date(d.getFullYear(), d.getMonth() + n, 1));
  if (cadence === "quarterly") return isoDate(new Date(d.getFullYear(), d.getMonth() + n * 3, 1));
  return `${d.getFullYear() + n}-01-01`;
}

/** The reading date to offer by default (Ben, 2026-09-08): the current
 *  bucket's start, or the next bucket's when the current one already
 *  holds a reading (on that shift, when shifts apply). */
export function defaultReadingDate(today: string, cadence: BucketCadence, taken: (date: string) => boolean): string {
  const cur = bucketSpan(today, cadence).from;
  return taken(cur) ? addBuckets(cur, cadence, 1) : cur;
}

/** The trend chart's floor per cadence (Ben, 2026-10-28): the window is
 *  never shorter than this many buckets — a monthly card shows twelve
 *  months with two readings on it; more history shows in full. */
export const TREND_FLOOR: Record<BucketCadence, number> = { shiftly: 28, daily: 28, weekly: 13, monthly: 12, quarterly: 8, annually: 5 };

export interface TrendWindow {
  /** The first bucket's start. */
  from: string;
  /** The last bucket's start. */
  to: string;
  /** Every bucket start from `from` to `to`. */
  buckets: string[];
  /** Label every nth bucket (the first always). */
  labelEvery: number;
}

/** The window a trend draws: ending at the later of the last reading
 *  and today's bucket, starting at the earlier of the first reading
 *  and the floor — so the current period is always in view and a
 *  missed period shows as a gap. */
export function trendWindow(dates: string[], cadence: BucketCadence, today: string): TrendWindow {
  const starts = dates.filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d)).map((d) => bucketSpan(d, cadence).from);
  const todayStart = bucketSpan(today, cadence).from;
  let to = todayStart;
  let from = todayStart;
  for (const st of starts) {
    if (st > to) to = st;
    if (st < from) from = st;
  }
  const floorFrom = addBuckets(to, cadence, -(TREND_FLOOR[cadence] - 1));
  if (floorFrom < from) from = floorFrom;
  const buckets: string[] = [];
  let cur = from;
  // a bounded walk: an absurd first reading (a typo'd year) cannot
  // make the chart walk thousands of buckets
  while (cur <= to && buckets.length < 400) {
    buckets.push(cur);
    cur = addBuckets(cur, cadence, 1);
  }
  return { from, to, buckets, labelEvery: labelEveryFor(cadence, buckets.length) };
}

/** Label every nth bucket. A quarter's label is its months ("Jan–Mar
 *  26"), twice a month's width: every other one is named. */
function labelEveryFor(cadence: BucketCadence, count: number): number {
  const base = cadence === "shiftly" || cadence === "daily" ? 7 : cadence === "weekly" || cadence === "quarterly" ? 2 : 1;
  return Math.max(base, Math.ceil(count / 13));
}

// ---- a span someone chose (issue review 2026-12-21, issue 8) --------------
// A priority may carry a chart span for its Objectives tab: a From and a
// To, either left empty. With none, a chart is the standard view above.

/** A chosen span. "" = that end is left to the chart. */
export interface ChartSpan {
  from: string;
  to: string;
}

/** The most buckets a chart draws; a longer span keeps its LAST ones. */
export const SPAN_MAX_BUCKETS = 400;

const isDay = (d: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** A span from two date boxes: null when neither holds a whole date (a
 *  year still being typed is not a date); the two swapped when the
 *  From is after the To. */
export function chartSpanOf(from: string, to: string): ChartSpan | null {
  const f = isDay(from) ? from : "";
  const t = isDay(to) ? to : "";
  if (f === "" && t === "") return null;
  return f !== "" && t !== "" && f > t ? { from: t, to: f } : { from: f, to: t };
}

/** The first and last bucket STARTS a span covers at a cadence. An end
 *  left empty is the standard view's (`natural`, bucket starts); a span
 *  that then starts after its end, or ends before its start, runs the
 *  cadence's floor from the end it has. `cut`: it was longer than a
 *  chart draws and lost its earliest buckets. Pure. */
export function spanBuckets(span: ChartSpan, cadence: BucketCadence, natural: { from: string; to: string }): { from: string; to: string; cut: boolean } {
  let from = span.from !== "" ? bucketSpan(span.from, cadence).from : natural.from;
  let to = span.to !== "" ? bucketSpan(span.to, cadence).from : natural.to;
  const floor = TREND_FLOOR[cadence] - 1;
  if (span.to === "" && to < from) to = addBuckets(from, cadence, floor);
  if (span.from === "" && from > to) from = addBuckets(to, cadence, -floor);
  if (from > to) from = to;
  const earliest = addBuckets(to, cadence, -(SPAN_MAX_BUCKETS - 1));
  const cut = from < earliest;
  return { from: cut ? earliest : from, to, cut };
}

/** The window a trend draws under a chosen span. */
export function spanTrendWindow(span: ChartSpan, cadence: BucketCadence, natural: TrendWindow): TrendWindow {
  const { from, to } = spanBuckets(span, cadence, natural);
  const buckets: string[] = [];
  let cur = from;
  while (cur <= to && buckets.length < SPAN_MAX_BUCKETS) {
    buckets.push(cur);
    cur = addBuckets(cur, cadence, 1);
  }
  return { from, to, buckets, labelEvery: labelEveryFor(cadence, buckets.length) };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A quarter by its months: "Oct–Dec", and "Oct–Dec 26" with the year. */
export function quarterLabel(bucketStart: string, withYear = true): string {
  const d = parseDay(bucketStart);
  const first = d.getMonth() - (d.getMonth() % 3);
  const months = `${MONTHS[first]}–${MONTHS[first + 2]}`;
  return withYear ? `${months} ${String(d.getFullYear()).slice(2)}` : months;
}
/** An axis label for a bucket start: day-month for days and weeks, the
 *  month's name (with the year at January), a quarter's months (with the
 *  year at the first quarter), the year for annual. */
export function trendTickLabel(bucketStart: string, cadence: BucketCadence): string {
  const d = parseDay(bucketStart);
  if (cadence === "annually") return String(d.getFullYear());
  if (cadence === "quarterly") return quarterLabel(bucketStart, d.getMonth() < 3);
  if (cadence === "monthly") return d.getMonth() === 0 ? `${MONTHS[0]} ${String(d.getFullYear()).slice(2)}` : MONTHS[d.getMonth()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
