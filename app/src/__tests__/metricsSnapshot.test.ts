// The Metrics card's picture and its as-at day (cards proposal
// 2026-12-15, piece 2).
import { describe, expect, it } from "vitest";
import { asAtDay, metricsSnapshotSvg, pictureMark, SNAPSHOT_ROWS, SnapshotMetric } from "../improvement/metricsSnapshot";

const m = (name: string, over: Partial<SnapshotMetric> = {}): SnapshotMetric => ({ name, display: "42", unit: "t", target: 50, color: "#2e7d32", tail: [38, 40, 39, 42], ...over });

describe("the day a card shows", () => {
  it("a past meeting's own date", () => {
    expect(asAtDay("2026-12-08T06:00", "2026-12-15")).toBe("2026-12-08");
  });
  it("today's meeting, a future one and no meeting at all read up to today", () => {
    expect(asAtDay("2026-12-15T06:00", "2026-12-15")).toBe("");
    expect(asAtDay("2026-12-22T06:00", "2026-12-15")).toBe("");
    expect(asAtDay("", "2026-12-15")).toBe("");
    expect(asAtDay("not a date", "2026-12-15")).toBe("");
  });
});

describe("the card's picture", () => {
  it("is a well-formed SVG file: one root, no raw < or & from a name", () => {
    const svg = metricsSnapshotSvg([m('Yield <A&B> "x"')]);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain("Yield &lt;A&amp;B&gt; &quot;x&quot;");
    expect(svg).not.toMatch(/<A&B>/);
  });
  it("carries each metric's name, latest value with its unit, target and state colour", () => {
    const svg = metricsSnapshotSvg([m("Tonnes"), m("Safe start", { display: "Good", unit: "", target: null, color: "#c62828", tail: [] })]);
    expect(svg).toContain(">Tonnes<");
    expect(svg).toContain(">42 t<");
    expect(svg).toContain("target 50");
    expect(svg).toContain(">Good<"); // a label takes no unit
    expect(svg).toContain('fill="#c62828"');
    expect((svg.match(/<polyline/g) ?? []).length).toBe(1); // a label metric has no trend to draw
  });
  it("a metric with no reading shows a dash and a grey dot", () => {
    const svg = metricsSnapshotSvg([m("New", { display: "", color: "", tail: [] })]);
    expect(svg).toContain(">—<");
    expect(svg).toContain('fill="#d8d3c8"');
  });
  it("says so when the card has no metrics, and when it shows a past meeting", () => {
    expect(metricsSnapshotSvg([])).toContain("No metrics on this card yet");
    expect(metricsSnapshotSvg([m("Tonnes")], "2026-12-08")).toContain("As at 2026-12-08");
    expect(metricsSnapshotSvg([m("Tonnes")])).not.toContain("As at");
  });
  it("holds eight rows and counts the rest", () => {
    const many = Array.from({ length: 10 }, (_, i) => m(`Metric ${i + 1}`));
    const svg = metricsSnapshotSvg(many);
    expect(SNAPSHOT_ROWS).toBe(8);
    expect(svg).toContain(">Metric 8<");
    expect(svg).not.toContain(">Metric 9<");
    expect(svg).toContain("+2 more");
  });
  it("a flat trend does not divide by zero", () => {
    expect(metricsSnapshotSvg([m("Flat", { tail: [5, 5, 5] })])).not.toContain("NaN");
  });
  it("the same picture has the same mark, a changed one a different mark", () => {
    const a = metricsSnapshotSvg([m("Tonnes")]);
    expect(pictureMark(a)).toBe(pictureMark(metricsSnapshotSvg([m("Tonnes")])));
    expect(pictureMark(a)).not.toBe(pictureMark(metricsSnapshotSvg([m("Tonnes", { display: "43" })])));
  });
});
