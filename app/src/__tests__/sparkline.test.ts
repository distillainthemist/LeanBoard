// The sparkline's geometry: where good lies (2026-11-17), and how a
// year's readings and its zones sit in the box (issue review
// 2026-12-22, issue 5: the calendar year, zones that follow the plan).
import { describe, expect, it } from "vitest";
import { daysInYear, goodInterval, yearFraction, yearOfPeriod, yearSparkEmpty, yearSparkGeometry, yearStateSparkGeometry } from "../improvement/sparkline";
import { lastFromCells, metricValueOf, statesDatedOf, stateTailOf } from "../improvement/metricValues";
import { EMPTY_SPEC_SERIES } from "../../../shared/schema/specSeries";
import type { TemplateMetric } from "../improvement/templateModel";

const spec = (over: Record<string, unknown> = {}) => ({ target: null, usl: null, lsl: null, direction: "up" as const, ...over });

describe("where good lies", () => {
  it("higher is better: at or above the target, up to the upper limit", () => {
    expect(goodInterval(spec({ target: 80 }))).toEqual({ lo: 80, hi: Infinity });
    expect(goodInterval(spec({ target: 80, usl: 100, lsl: 50 }))).toEqual({ lo: 80, hi: 100 });
    expect(goodInterval(spec({ lsl: 50 }))).toEqual({ lo: 50, hi: Infinity });
  });
  it("lower is better: at or below the target, down to the lower limit", () => {
    expect(goodInterval(spec({ direction: "down", target: 5 }))).toEqual({ lo: -Infinity, hi: 5 });
    expect(goodInterval(spec({ direction: "down", usl: 9 }))).toEqual({ lo: -Infinity, hi: 9 });
  });
  it("a range: inside the limits", () => {
    expect(goodInterval(spec({ direction: "range", lsl: 2, usl: 8, target: 5 }))).toEqual({ lo: 2, hi: 8 });
  });
  it("judges nothing without a target or a limit, or with a spec that contradicts itself", () => {
    expect(goodInterval(spec())).toBeNull();
    expect(goodInterval(spec({ target: 120, usl: 100 }))).toBeNull();
  });
});

describe("the year's axis", () => {
  it("runs from 1 January to the end of 31 December, by calendar days", () => {
    expect(yearFraction("2026-01-01", 2026)).toBe(0);
    expect(yearFraction("2027-01-01", 2026)).toBe(1);
    expect(yearFraction("2026-07-02", 2026)).toBeCloseTo(182 / 365, 10);
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2028)).toBe(366);
  });
  it("is the same on both sides of a daylight-saving change (run under TZ=Pacific/Auckland)", () => {
    // 2026-04-05 and 2026-09-27 are New Zealand's clock changes
    expect(yearFraction("2026-04-06", 2026) - yearFraction("2026-04-05", 2026)).toBeCloseTo(1 / 365, 12);
    expect(yearFraction("2026-09-28", 2026) - yearFraction("2026-09-27", 2026)).toBeCloseTo(1 / 365, 12);
  });
  it("says when a date is outside the year, and when it is no date", () => {
    expect(yearFraction("2025-12-31", 2026)).toBeLessThan(0);
    expect(yearFraction("2027-03-01", 2026)).toBeGreaterThan(1);
    expect(Number.isNaN(yearFraction("soon", 2026))).toBe(true);
  });
  it("a period label is its year; no year chosen is none", () => {
    expect(yearOfPeriod("2027")).toBe(2027);
    expect(yearOfPeriod("")).toBeUndefined();
    expect(yearOfPeriod("FY27")).toBeUndefined();
  });
});

describe("a number metric over its year", () => {
  const flat = (over: Record<string, unknown> = {}) => () => spec(over);
  const at = (date: string, value: number) => ({ date, value });

  it("puts each reading at its own date: two metrics read in different months share one axis", () => {
    const a = yearSparkGeometry([at("2026-02-15", 1), at("2026-03-15", 2)], flat(), [], 2026, 365, 40);
    const b = yearSparkGeometry([at("2026-10-15", 1), at("2026-11-15", 2)], flat(), [], 2026, 365, 40);
    // the box is 365 wide, so x is the day of the year (the middle of the day)
    const xs = (g: { points: { x: number }[] }) => g.points.map((p) => Math.round(p.x * 10) / 10);
    expect(xs(a)).toEqual([45.5, 73.5]);
    expect(xs(b)).toEqual([287.5, 318.5]);
    expect(Math.max(...a.points.map((p) => p.x))).toBeLessThan(Math.min(...b.points.map((p) => p.x)));
  });

  it("draws only the year's readings, in date order whatever order they came in", () => {
    const g = yearSparkGeometry([at("2026-06-01", 3), at("2025-12-01", 9), at("2026-02-01", 1), at("2027-01-05", 9), at("2026-04-01", NaN)], flat(), [], 2026, 100, 40);
    expect(g.points.length).toBe(2);
    expect(g.points[0].x).toBeLessThan(g.points[1].x);
    // higher values nearer the top
    expect(g.points[0].y).toBeGreaterThan(g.points[1].y);
  });

  it("with one plan all year: green above the target and red below, the whole width", () => {
    const g = yearSparkGeometry([at("2026-03-01", 60), at("2026-06-01", 90)], flat({ target: 80 }), [], 2026, 100, 40);
    expect(g.zones.map((z) => [z.x, z.w, z.good])).toEqual([
      [0, 100, true],
      [0, 100, false],
    ]);
    expect(g.zones[0].h + g.zones[1].h).toBeCloseTo(40);
    // 90 sits in the green, 60 in the red
    expect(g.points[1].y).toBeLessThan(g.zones[0].h);
    expect(g.points[0].y).toBeGreaterThan(g.zones[0].h);
  });

  it("the boundary STEPS where the plan changes: a plan that rises in July", () => {
    // 60 from January, 80 from 1 July
    const specAt = (date: string) => spec({ target: date < "2026-07-01" ? 60 : 80 });
    const g = yearSparkGeometry([at("2026-03-01", 70), at("2026-09-01", 70)], specAt, ["2026-07-01"], 2026, 365, 40);
    const good = g.zones.filter((z) => z.good);
    expect(good.length).toBe(2);
    // the first stretch ends where the second begins: 1 July is day 181
    expect(good[0].x).toBe(0);
    expect(good[0].w).toBeCloseTo(181, 6);
    expect(good[1].x).toBeCloseTo(181, 6);
    expect(good[1].x + good[1].w).toBeCloseTo(365, 6);
    // the green is deeper before July (it starts at 60) than after (80)
    expect(good[0].h).toBeGreaterThan(good[1].h);
    // the same reading, 70, is in the green in March and in the red in September
    expect(g.points[0].y).toBeLessThan(good[0].h);
    expect(g.points[1].y).toBeGreaterThan(good[1].h);
  });

  it("stretches with the same band are one, and a change outside the year is not a cut", () => {
    const specAt = () => spec({ target: 80 });
    const g = yearSparkGeometry([], specAt, ["2026-03-01", "2026-06-01", "2025-06-01", "2027-02-01"], 2026, 100, 40);
    expect(g.zones.filter((z) => z.good).length).toBe(1);
    expect(g.zones.every((z) => z.x === 0 && z.w === 100)).toBe(true);
  });

  it("a plan carried in from an earlier year bands the year from 1 January", () => {
    // set in 2025, never changed: `specAt` answers it for any date
    const g = yearSparkGeometry([], () => spec({ target: 5, direction: "down" }), ["2025-02-01"], 2026, 100, 40);
    expect(g.zones.map((z) => z.good)).toEqual([false, true]);
    expect(g.zones[0].x).toBe(0);
  });

  it("a year not begun shows its zones and no line", () => {
    const g = yearSparkGeometry([at("2026-11-01", 70)], flat({ target: 80 }), [], 2027, 100, 40);
    expect(g.points).toEqual([]);
    expect(g.zones.length).toBe(2);
    expect(yearSparkEmpty(g)).toBe(false);
  });

  it("a stretch with nothing to judge by has no zone: a plan first set in April", () => {
    const specAt = (date: string) => (date < "2026-04-01" ? spec() : spec({ target: 80 }));
    const g = yearSparkGeometry([at("2026-02-01", 70)], specAt, ["2026-04-01"], 2026, 365, 40);
    expect(g.zones.length).toBe(2);
    expect(g.zones[0].x).toBeCloseTo(90, 6); // 1 April is day 90
  });

  it("red, green, red for a range", () => {
    const g = yearSparkGeometry([at("2026-01-10", 1), at("2026-02-10", 5), at("2026-03-10", 9)], flat({ direction: "range", lsl: 3, usl: 7 }), [], 2026, 100, 40);
    expect(g.zones.map((z) => z.good)).toEqual([false, true, false]);
  });

  it("keeps the band edge in the picture when every reading is on one side", () => {
    const g = yearSparkGeometry([at("2026-01-10", 10), at("2026-02-10", 12)], flat({ target: 80 }), [], 2026, 100, 40);
    expect(g.zones.map((z) => z.good)).toEqual([true, false]);
    expect(g.zones[0].h).toBeGreaterThan(0);
  });

  it("is empty with no reading in the year and nothing to judge by", () => {
    expect(yearSparkEmpty(yearSparkGeometry([], flat(), [], 2026, 100, 40))).toBe(true);
    expect(yearSparkEmpty(yearSparkGeometry([at("2025-05-01", 4)], flat(), [], 2026, 100, 40))).toBe(true);
    // one reading: one point, in the middle of the value axis
    const one = yearSparkGeometry([at("2026-07-02", 5)], flat(), [], 2026, 365, 40);
    expect(one.points).toEqual([{ x: 182.5, y: 20 }]);
  });
});

// A state metric's stepped line (Ben, 2026-12-21: a good / bad or
// picklist metric's tile is the Objectives chart in miniature), on the
// year since 2026-12-22.
describe("a state metric's stepped line over its year", () => {
  const st = (date: string, at: number) => ({ date, at });
  it("gives each option a band, top to bottom in listed order", () => {
    const g = yearStateSparkGeometry([st("2026-03-01", 0)], 4, 2026, 92, 36);
    expect(g.rows.map((r) => [r.y, r.h])).toEqual([[0, 9], [9, 9], [18, 9], [27, 9]]);
  });
  it("puts a reading at its date, in its option's band", () => {
    const g = yearStateSparkGeometry([st("2026-07-02", 2)], 4, 2026, 365, 36);
    expect(g.path).toEqual([{ x: 182.5, y: 22.5 }]);
    expect(g.end).toEqual({ x: 182.5, y: 22.5 });
  });
  it("holds each reading until the next one's date, then steps", () => {
    // Good in January and April, Bad in July, on a good / bad metric
    const g = yearStateSparkGeometry([st("2026-07-01", 1), st("2026-01-01", 0), st("2026-04-01", 0)], 2, 2026, 365, 40);
    expect(g.path).toEqual([
      { x: 0.5, y: 10 },
      { x: 90.5, y: 10 },
      { x: 181.5, y: 10 },
      { x: 181.5, y: 30 },
    ]);
    expect(g.end).toEqual({ x: 181.5, y: 30 });
  });
  it("leaves out a place that is no option and a reading of another year, and draws nothing with none", () => {
    expect(yearStateSparkGeometry([st("2026-01-05", 0), st("2026-02-05", 7), st("2026-03-05", -1), st("2025-12-05", 1), st("2026-04-05", 1)], 2, 2026, 100, 40).path.length).toBe(3);
    const none = yearStateSparkGeometry([], 3, 2026, 100, 40);
    expect(none.path).toEqual([]);
    expect(none.end).toBeNull();
    expect(none.rows.length).toBe(3);
  });
});

describe("the readings behind it", () => {
  const options = [
    { label: "Not started", state: "amber" as const },
    { label: "In development", state: "amber" as const },
    { label: "Complete", state: "green" as const },
  ];
  it("are each reading's place among the options, oldest first; an old number is left out", () => {
    const t = stateTailOf("picklist", options, ["Not started", "75", "In development", "complete"]);
    expect(t.tail).toEqual([0, 1, 2]);
    expect(t.rags).toEqual(["amber", "amber", "green"]);
  });
  it("read good / bad in both stored forms: Good first, at the top", () => {
    const t = stateTailOf("goodbad", [], ["Good", "0", "1", "Bad"]);
    expect(t.tail).toEqual([0, 1, 0, 1]);
    expect(t.rags).toEqual(["green", "red"]);
  });
  it("reach a tile through the metric's value, and are absent for a number or with no reading", () => {
    const actual = (k: string) => !k.startsWith("spec:");
    const cells = ["Not started", "In development", "In development", "Complete"].map((value, k) => ({ key: `k${k}`, date: `2026-12-0${k + 1}`, shift: "-", value }));
    const def = { key: "plan", name: "Operational plan", unit: "", target: null, goodDirection: "up", tracking: "picklist", options } as unknown as TemplateMetric;
    const v = metricValueOf(def, lastFromCells(cells, actual, EMPTY_SPEC_SERIES), null, "2026-12-05");
    expect(v.display).toBe("Complete");
    expect(v.states).toEqual({ tail: [0, 1, 1, 2], rags: ["amber", "amber", "green"] });
    expect(metricValueOf(def, lastFromCells([], actual, EMPTY_SPEC_SERIES), null, "2026-12-05").states).toBeUndefined();
    const num = { key: "oee", name: "OEE", unit: "%", target: 60, goodDirection: "up", tracking: "value" } as unknown as TemplateMetric;
    expect(metricValueOf(num, lastFromCells([{ key: "k", date: "2026-12-01", shift: "-", value: "61" }], actual, EMPTY_SPEC_SERIES), null, "2026-12-05").states).toBeUndefined();
  });
});

// Issue review 2026-12-22, issue 5: a tile is handed each reading WITH
// its date, and the plan's own history.
describe("what a tile is handed for the year", () => {
  const actual = (k: string) => !k.startsWith("spec:");
  const cell = (date: string, value: string, k = date) => ({ key: `k${k}`, date, shift: "-", value });

  it("a number metric: every reading read, dated, oldest first, and the plan's history", () => {
    const num = { key: "oee", name: "OEE", unit: "%", target: 60, goodDirection: "up", tracking: "value" } as unknown as TemplateMetric;
    const series = { ...EMPTY_SPEC_SERIES, plan: [{ date: "2026-01-01", value: 60 }, { date: "2026-07-01", value: 80 }] };
    const v = metricValueOf(num, lastFromCells([cell("2026-09-01", "70"), cell("2026-03-01", "65"), cell("2025-11-01", "50")], actual, series), null, "2026-09-05");
    expect(v.tracking).toBe("value");
    expect(v.dated).toEqual([
      { date: "2025-11-01", value: 50 },
      { date: "2026-03-01", value: 65 },
      { date: "2026-09-01", value: 70 },
    ]);
    expect(v.plan?.series.plan.map((p) => p.value)).toEqual([60, 80]);
    expect(v.plan?.level.target).toBe(60);
    // the figure a tile prints: the reading with its unit, and the plan in force on its date
    expect(v.display).toBe("70%");
    expect(v.target).toBe(80);
  });

  it("a number metric with no reading keeps its plan, so its year can still be banded", () => {
    const num = { key: "oee", name: "OEE", unit: "%", target: 60, goodDirection: "up", tracking: "value" } as unknown as TemplateMetric;
    const v = metricValueOf(num, lastFromCells([], actual, EMPTY_SPEC_SERIES), null, "2026-09-05");
    expect(v.dated).toEqual([]);
    expect(v.display).toBe("");
    expect(v.plan?.level.target).toBe(60);
  });

  it("a state metric: each reading's place among the options, with its date", () => {
    const options = [
      { label: "Not started", state: "amber" as const },
      { label: "Complete", state: "green" as const },
    ];
    expect(statesDatedOf("picklist", options, [{ date: "2026-02-01", value: "Not started" }, { date: "2026-03-01", value: "75" }, { date: "2026-05-01T00:00:00Z", value: "complete" }])).toEqual([
      { date: "2026-02-01", at: 0 },
      { date: "2026-05-01", at: 1 },
    ]);
    const def = { key: "plan", name: "Plan", unit: "", target: null, goodDirection: "up", tracking: "picklist", options } as unknown as TemplateMetric;
    const v = metricValueOf(def, lastFromCells([cell("2026-02-01", "Not started"), cell("2026-05-01", "Complete")], actual, EMPTY_SPEC_SERIES), null, "2026-05-05");
    expect(v.tracking).toBe("state");
    expect(v.statesDated).toEqual([
      { date: "2026-02-01", at: 0 },
      { date: "2026-05-01", at: 1 },
    ]);
    expect(statesDatedOf("goodbad", [], [{ date: "2026-01-05", value: "Good" }, { date: "2026-02-05", value: "0" }])).toEqual([
      { date: "2026-01-05", at: 0 },
      { date: "2026-02-05", at: 1 },
    ]);
  });
});
