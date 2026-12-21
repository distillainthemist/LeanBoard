// The sparkline's geometry (2026-11-17): where good lies, and how the
// readings and the band sit in the box.
import { describe, expect, it } from "vitest";
import { goodInterval, sparkGeometry, stateSparkGeometry } from "../improvement/sparkline";
import { lastFromCells, metricValueOf, stateTailOf } from "../improvement/metricValues";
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

describe("the geometry", () => {
  it("spreads the readings across the box, higher values nearer the top", () => {
    const g = sparkGeometry([1, 2, 3], spec(), 100, 40);
    expect(g.points.map((p) => p.x)).toEqual([0, 50, 100]);
    expect(g.points[0].y).toBeGreaterThan(g.points[2].y);
    expect(g.bands).toEqual([]);
  });
  it("puts a green band above the target and a red one below (higher is better)", () => {
    const g = sparkGeometry([60, 70, 90], spec({ target: 80 }), 100, 40);
    expect(g.bands.map((b) => b.good)).toEqual([true, false]);
    expect(g.bands[0].y).toBe(0);
    expect(g.bands[0].h + g.bands[1].h).toBeCloseTo(40);
    // the last reading (90) sits in the green band, the first (60) in the red
    expect(g.points[2].y).toBeLessThan(g.bands[0].h);
    expect(g.points[0].y).toBeGreaterThan(g.bands[0].h);
  });
  it("red, green, red for a range", () => {
    const g = sparkGeometry([1, 5, 9], spec({ direction: "range", lsl: 3, usl: 7 }), 100, 40);
    expect(g.bands.map((b) => b.good)).toEqual([false, true, false]);
  });
  it("keeps the band edge in the picture when every reading is on one side", () => {
    const g = sparkGeometry([10, 12], spec({ target: 80 }), 100, 40);
    expect(g.bands.map((b) => b.good)).toEqual([true, false]);
    expect(g.bands[0].h).toBeGreaterThan(0);
  });
  it("draws one reading as one point, and nothing for none", () => {
    expect(sparkGeometry([5], spec(), 100, 40).points).toEqual([{ x: 50, y: 20 }]);
    expect(sparkGeometry([], spec(), 100, 40)).toEqual({ points: [], bands: [] });
    expect(sparkGeometry([NaN], spec(), 100, 40).points).toEqual([]);
  });
});

// A state metric's stepped line (Ben, 2026-12-21: a good / bad or
// picklist metric's tile is the Objectives chart in miniature).
describe("a state metric's stepped line", () => {
  it("gives each option a band, top to bottom in listed order", () => {
    const g = stateSparkGeometry([0], 4, 92, 36);
    expect(g.rows.map((r) => [r.y, r.h])).toEqual([[0, 9], [9, 9], [18, 9], [27, 9]]);
  });
  it("puts one reading in the middle, in its option's band", () => {
    const g = stateSparkGeometry([2], 4, 92, 36);
    expect(g.path).toEqual([{ x: 46, y: 22.5 }]);
    expect(g.end).toEqual({ x: 46, y: 22.5 });
  });
  it("holds each reading until the next, then steps", () => {
    // Good, Good, Bad on a good / bad metric
    const g = stateSparkGeometry([0, 0, 1], 2, 100, 40);
    expect(g.path).toEqual([
      { x: 0, y: 10 },
      { x: 50, y: 10 },
      { x: 100, y: 10 },
      { x: 100, y: 30 },
    ]);
    expect(g.end).toEqual({ x: 100, y: 30 });
  });
  it("leaves out a place that is no option, and draws nothing with no reading", () => {
    expect(stateSparkGeometry([0, 7, -1, 1], 2, 100, 40).path.length).toBe(3);
    const none = stateSparkGeometry([], 3, 100, 40);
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
