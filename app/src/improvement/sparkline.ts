// A metric's sparkline: its readings over a band that says where GOOD
// is — green where the metric is on plan, red where it is not — from the
// target, the limits and the good direction. Geometry is pure and tested;
// small SVG builders draw it. Colours come from the caller (the state
// palette).
//
// THE CALENDAR YEAR (issue review 2026-12-22, issue 5; Ben: "The
// sparkline time horizon should be fixed to the calendar year across all
// trends; where a metric has a plan value the green/red should trend for
// the plan"). Until then a sparkline drew the latest twelve readings
// evenly spaced over ONE flat band from the target in force now (the
// executive summary, 2026-11-17), so two tiles side by side covered
// different stretches of time and a plan that rose through the year
// showed as one level. Now:
//
//  - the box is one year: its left edge 1 January, its right edge the
//    end of 31 December. Every sparkline on a screen shares that axis;
//  - a reading sits at its own date. The months ahead are empty;
//  - the good / not-good boundary STEPS with the plan's history: each
//    stretch of the year is banded by the spec in force when it began.
//
// This reverses the choice of 2026-12-21 that a tile keeps the latest
// twelve readings; the chart span is for the popup's charts only.

export interface SparkSpec {
  target: number | null;
  usl: number | null;
  lsl: number | null;
  direction: "up" | "down" | "range";
}

/** Where good lies on the value axis: [lo, hi], an open end as ±Infinity;
 *  null when nothing says (no target, no limit). Short of plan and
 *  outside the limits are both NOT good — the status rule's reading. */
export function goodInterval(spec: SparkSpec): { lo: number; hi: number } | null {
  let lo = -Infinity;
  let hi = Infinity;
  if (spec.direction === "up") {
    if (spec.target !== null) lo = spec.target;
    else if (spec.lsl !== null) lo = spec.lsl;
    if (spec.usl !== null) hi = spec.usl;
  } else if (spec.direction === "down") {
    if (spec.target !== null) hi = spec.target;
    else if (spec.usl !== null) hi = spec.usl;
    if (spec.lsl !== null) lo = spec.lsl;
  } else {
    if (spec.lsl !== null) lo = spec.lsl;
    if (spec.usl !== null) hi = spec.usl;
  }
  if (lo === -Infinity && hi === Infinity) return null;
  // a spec that contradicts itself (target above the upper limit) judges nothing
  if (lo > hi) return null;
  return { lo, hi };
}

// ---- the year's axis -------------------------------------------------------

const DAY_MS = 86_400_000;

/** A day as a UTC instant: UTC has no daylight saving, so a year's days
 *  are counted without the hour that a local clock gains or loses. */
function utcDay(date: string): number {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) ? Date.UTC(y, m - 1, d) : NaN;
}

export function daysInYear(year: number): number {
  return Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS);
}

/** Where the START of a day sits across `year`: 0 at 1 January, 1 at
 *  1 January of the next year. Outside the year it is below 0 or above
 *  1; NaN for something that is not a date. */
export function yearFraction(date: string, year: number): number {
  const t = utcDay(date);
  if (!Number.isFinite(t)) return NaN;
  return (t - Date.UTC(year, 0, 1)) / DAY_MS / daysInYear(year);
}

/** The calendar year a period label names ("2027"); undefined for no
 *  year chosen ("" = all years), which a sparkline reads as this year. */
export function yearOfPeriod(period: string): number | undefined {
  return /^\d{4}$/.test(period.trim()) ? Number(period.trim()) : undefined;
}

const inYear = (date: string, year: number): boolean => date.slice(0, 4) === String(year) && Number.isFinite(utcDay(date));

/** A reading's place: the MIDDLE of its day, so 1 January and 31
 *  December both sit inside the box. */
const xOfDay = (date: string, year: number, w: number): number => (yearFraction(date, year) + 0.5 / daysInYear(year)) * w;

// ---- a number metric over its year -----------------------------------------

export interface DatedValue {
  /** yyyy-mm-dd (anything longer is read by its first ten characters). */
  date: string;
  value: number;
}

export interface YearZone {
  x: number;
  w: number;
  y: number;
  h: number;
  good: boolean;
}

export interface YearSparkGeometry {
  /** The line's points: the year's readings, each at its date. */
  points: { x: number; y: number }[];
  /** Good / not-good zones, left to right then top to bottom. Empty
   *  where nothing judges the metric (no target, no limit). */
  zones: YearZone[];
}

/**
 * Lay a number metric's year out in a `w` × `h` box.
 *
 * `readings`: any dates, in any order; those inside `year` are drawn.
 * `specAt`: the spec in force on a date (the plan carries forward).
 * `changes`: the dates on which the spec may change — the plan's and the
 * limits' own history. The year is cut at each one inside it, and each
 * stretch is banded by the spec in force when it begins; stretches with
 * the same band are drawn as one.
 *
 * The value axis spans the year's readings AND every stretch's own
 * numbers, so each band's edge is in the picture.
 */
export function yearSparkGeometry(readings: DatedValue[], specAt: (date: string) => SparkSpec, changes: string[], year: number, w: number, h: number, pad = 3): YearSparkGeometry {
  const first = `${year}-01-01`;
  const starts = [first, ...changes.map((d) => d.slice(0, 10)).filter((d) => inYear(d, year) && d !== first)].sort();
  const stretches: { from: number; good: { lo: number; hi: number } | null }[] = [];
  for (const d of starts) {
    if (stretches.length > 0 && yearFraction(d, year) === stretches[stretches.length - 1].from) continue;
    const good = goodInterval(specAt(d));
    const prev = stretches[stretches.length - 1];
    // the same band as the stretch before it: one stretch
    if (prev && ((prev.good === null && good === null) || (prev.good !== null && good !== null && prev.good.lo === good.lo && prev.good.hi === good.hi))) continue;
    stretches.push({ from: yearFraction(d, year), good });
  }
  const vals = readings
    .map((r) => ({ date: r.date.slice(0, 10), value: r.value }))
    .filter((r) => Number.isFinite(r.value) && inYear(r.date, year))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const marks = vals.map((v) => v.value);
  for (const s of stretches) {
    if (s.good === null) continue;
    if (Number.isFinite(s.good.lo)) marks.push(s.good.lo);
    if (Number.isFinite(s.good.hi)) marks.push(s.good.hi);
  }
  if (marks.length === 0) return { points: [], zones: [] };
  let min = Math.min(...marks);
  let max = Math.max(...marks);
  if (min === max) {
    // a flat line (or one reading on its target): give the axis some room
    const room = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 1;
    min -= room;
    max += room;
  } else {
    const room = (max - min) * 0.12;
    min -= room;
    max += room;
  }
  const yOf = (v: number): number => pad + (1 - (v - min) / (max - min)) * (h - 2 * pad);
  const clampY = (y: number): number => Math.max(0, Math.min(h, y));
  const points = vals.map((v) => ({ x: xOfDay(v.date, year, w), y: yOf(v.value) }));
  const zones: YearZone[] = [];
  stretches.forEach((s, k) => {
    if (s.good === null) return;
    const x = s.from * w;
    const end = k < stretches.length - 1 ? stretches[k + 1].from * w : w;
    const top = Number.isFinite(s.good.hi) ? clampY(yOf(s.good.hi)) : 0;
    const bottom = Number.isFinite(s.good.lo) ? clampY(yOf(s.good.lo)) : h;
    if (top > 0) zones.push({ x, w: end - x, y: 0, h: top, good: false });
    if (bottom > top) zones.push({ x, w: end - x, y: top, h: bottom - top, good: true });
    if (bottom < h) zones.push({ x, w: end - x, y: bottom, h: h - bottom, good: false });
  });
  return { points, zones };
}

/** Is there anything to draw for this year: a reading in it, or a band? */
export function yearSparkEmpty(g: YearSparkGeometry): boolean {
  return g.points.length === 0 && g.zones.length === 0;
}

const NS = "http://www.w3.org/2000/svg";

export interface SparkColours {
  good: string;
  bad: string;
  line: string;
}

function frame(w: number, h: number, cls: string, label: string): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("class", cls);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("role", "img");
  if (label !== "") {
    svg.setAttribute("aria-label", label);
    const t = document.createElementNS(NS, "title");
    t.textContent = label;
    svg.appendChild(t);
  }
  return svg;
}

function plain(svg: SVGSVGElement, w: number, h: number): void {
  const bg = document.createElementNS(NS, "rect");
  bg.setAttribute("width", String(w));
  bg.setAttribute("height", String(h));
  bg.setAttribute("class", "app-spark-plain");
  svg.appendChild(bg);
}

function lineAndDot(svg: SVGSVGElement, pts: { x: number; y: number }[], end: { x: number; y: number } | null, colour: string, w: number): void {
  if (pts.length > 1) {
    const line = document.createElementNS(NS, "polyline");
    line.setAttribute("points", pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "));
    line.setAttribute("fill", "none");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    line.style.stroke = colour;
    line.style.strokeWidth = "1.6";
    line.style.strokeLinejoin = "round";
    svg.appendChild(line);
  }
  if (end) {
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("cx", Math.max(2.5, Math.min(w - 2.5, end.x)).toFixed(2));
    dot.setAttribute("cy", end.y.toFixed(2));
    dot.setAttribute("r", "2.5");
    dot.style.fill = colour;
    svg.appendChild(dot);
  }
}

/** The drawn sparkline of a number metric's year. `w` × `h` are its
 *  natural size; it scales with its box (viewBox). */
export function yearSparklineSvg(g: YearSparkGeometry, colours: SparkColours, w = 120, h = 40, label = ""): SVGSVGElement {
  const svg = frame(w, h, "app-spark", label);
  // the ground under everything: a stretch with nothing to judge by
  // shows it, and so does a year with no band at all
  plain(svg, w, h);
  for (const z of g.zones) {
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("x", z.x.toFixed(2));
    r.setAttribute("y", z.y.toFixed(2));
    r.setAttribute("width", z.w.toFixed(2));
    r.setAttribute("height", z.h.toFixed(2));
    // two stretches meet edge to edge: no soft seam between them
    r.setAttribute("shape-rendering", "crispEdges");
    r.style.fill = z.good ? colours.good : colours.bad;
    r.style.opacity = "0.26";
    svg.appendChild(r);
  }
  lineAndDot(svg, g.points, g.points[g.points.length - 1] ?? null, colours.line, w);
  return svg;
}

// ---- a STATE metric's stepped line (issue review 2026-12-21) ---------------
// A good / bad or picklist metric showed its latest state as a word in a
// chip. Ben chose the Objectives chart in miniature in its place (over
// the recommendation, a strip with the word kept): the options as bands
// in their colours, top to bottom in their listed order, and a line
// stepping through them, reading by reading. Since 2026-12-22 it runs on
// the same year as a number's line: each reading at its date.

export interface DatedState {
  date: string;
  /** The reading's option, by its place in the list (0 = the first). */
  at: number;
}

export interface StateSparkGeometry {
  /** One band an option, top to bottom. */
  rows: { y: number; h: number }[];
  /** The stepped line: each reading held until the next. */
  path: { x: number; y: number }[];
  /** The latest reading's point, or null with none in the year. */
  end: { x: number; y: number } | null;
}

/** Lay a state metric's year out in a `w` × `h` box. `n`: how many
 *  options. A reading whose place is not an option, or whose date is
 *  outside `year`, is left out. */
export function yearStateSparkGeometry(readings: DatedState[], n: number, year: number, w: number, h: number): StateSparkGeometry {
  const count = Math.max(1, n);
  const rowH = h / count;
  const rows = Array.from({ length: count }, (_, i) => ({ y: i * rowH, h: rowH }));
  const vals = readings
    .map((r) => ({ date: r.date.slice(0, 10), at: r.at }))
    .filter((r) => Number.isInteger(r.at) && r.at >= 0 && r.at < count && inYear(r.date, year))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const yOf = (i: number): number => (i + 0.5) * rowH;
  const path: { x: number; y: number }[] = [];
  vals.forEach((v, k) => {
    path.push({ x: xOfDay(v.date, year, w), y: yOf(v.at) });
    // held until the next reading, then the step
    if (k < vals.length - 1 && vals[k + 1].at !== v.at) path.push({ x: xOfDay(vals[k + 1].date, year, w), y: yOf(v.at) });
  });
  const last = vals.length > 0 ? { x: xOfDay(vals[vals.length - 1].date, year, w), y: yOf(vals[vals.length - 1].at) } : null;
  return { rows, path, end: last };
}

/** The drawn stepped line. `fills`: each option's colour, top to bottom
 *  ("" = an option that counts as nothing: plain). */
export function yearStateSparkSvg(readings: DatedState[], fills: string[], year: number, line: string, w = 120, h = 40, label = ""): SVGSVGElement {
  const g = yearStateSparkGeometry(readings, fills.length, year, w, h);
  const svg = frame(w, h, "app-spark app-spark-state", label);
  g.rows.forEach((row, i) => {
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("x", "0");
    r.setAttribute("y", row.y.toFixed(2));
    r.setAttribute("width", String(w));
    r.setAttribute("height", row.h.toFixed(2));
    const fill = fills[i] ?? "";
    if (fill === "") r.setAttribute("class", "app-spark-plain");
    else {
      r.style.fill = fill;
      r.style.opacity = "0.26";
    }
    svg.appendChild(r);
  });
  lineAndDot(svg, g.path, g.end, line, w);
  return svg;
}
