// How much of a metric's history is read, and what a trend chart shows
// (the backlog programme, tranche 1, 2026-11-22). Pure.
//
//  - `readFrom`: the app read every reading a metric had ever had to
//    find its latest value and the sparkline's twelve points. It now
//    reads a window sized to the cadence, generous enough that the last
//    twelve readings are almost always inside it. A metric with nothing
//    in its window gets one small request for its latest reading, so an
//    old metric still shows its value and state.
//  - `chartWindow`: the Metrics card's chart showed the page around
//    today; a metric last filled in weeks ago opened nearly empty beside
//    a sparkline that showed its whole climb. The chart now reads the
//    last twelve readings THROUGH TO TODAY (the gap is drawn), unless
//    the last reading is too old for that to be readable.

import { addBuckets, bucketSpan, BucketCadence, ChartSpan, isoDate, parseDay, spanBuckets } from "../../../shared/schema/buckets";

/** "Everything": the read is not bounded. */
export const READ_FROM_START = "1900-01-01";

/** The first date read for a metric at this cadence (Ben, 2026-11-22):
 *  shift or daily six months, weekly two years, monthly five years,
 *  quarterly ten years,
 *  annually everything. By calendar fields, never milliseconds. */
export function readFrom(today: string, cadence: BucketCadence): string {
  const d = parseDay(today);
  if (cadence === "annually") return READ_FROM_START;
  if (cadence === "quarterly") return isoDate(new Date(d.getFullYear() - 10, d.getMonth(), d.getDate()));
  if (cadence === "monthly") return isoDate(new Date(d.getFullYear() - 5, d.getMonth(), d.getDate()));
  if (cadence === "weekly") return isoDate(new Date(d.getFullYear() - 2, d.getMonth(), d.getDate()));
  return isoDate(new Date(d.getFullYear(), d.getMonth() - 6, d.getDate()));
}

/** How many readings a trend chart reaches back for. */
export const CHART_READINGS = 12;
/** A last reading more than this many periods old is "stale": drawing
 *  through to today would be mostly empty space. */
export const STALE_PERIODS = 13;

export interface ChartWindow {
  /** The dates the chart's readings are read between (inclusive). */
  from: string;
  to: string;
  /** "" = the chart's axis ends at today, as always. Otherwise the date
   *  of the last reading: the axis ends there, and the chart says so. */
  asOf: string;
}

/** What the chart reads. `readingDates`: the metric's reading dates in
 *  any order. `page`: the page around today (the window it had).
 *   - no readings: the page;
 *   - last reading within STALE_PERIODS of today: from the twelfth-last
 *     reading's period (or the page's start, whichever is earlier)
 *     through to the page's end — the trend AND the gap;
 *   - older: the twelfth-last reading's period to the last reading's,
 *     with `asOf` set. */
export function chartWindow(today: string, cadence: BucketCadence, readingDates: string[], page: { from: string; to: string }): ChartWindow {
  const dates = readingDates.filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d)).map((d) => d.slice(0, 10)).sort();
  if (dates.length === 0) return { from: page.from, to: page.to, asOf: "" };
  const last = dates[dates.length - 1];
  const twelfth = bucketSpan(dates[Math.max(0, dates.length - CHART_READINGS)], cadence).from;
  const stale = addBuckets(last, cadence, STALE_PERIODS) < bucketSpan(today, cadence).from;
  if (stale) return { from: twelfth, to: bucketSpan(last, cadence).to, asOf: last };
  return { from: twelfth < page.from ? twelfth : page.from, to: page.to, asOf: "" };
}

/** What a chart reads under a span someone chose (a priority's optional
 *  chart span, issue review 2026-12-21, issue 8): whole buckets, from
 *  the span's first to its last; an end left empty is `usual`'s. `cut`:
 *  the span was longer than a chart draws. */
export function spanChartWindow(span: ChartSpan, cadence: BucketCadence, usual: ChartWindow): ChartWindow & { cut: boolean } {
  const b = spanBuckets(span, cadence, { from: bucketSpan(usual.from, cadence).from, to: bucketSpan(usual.to, cadence).from });
  return { from: b.from, to: bucketSpan(b.to, cadence).to, asOf: "", cut: b.cut };
}
