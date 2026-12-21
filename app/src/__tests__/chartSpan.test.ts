// A priority's optional chart span (issue review 2026-12-21, issue 8):
// set by those who manage the priority, seen by everyone on its
// Objectives tab. With none, a chart is the standard view.

import { describe, expect, it } from "vitest";
import { chartSpanOf, spanBuckets, spanTrendWindow, SPAN_MAX_BUCKETS, trendWindow } from "../../../shared/schema/buckets";
import { spanChartWindow } from "../improvement/readWindow";
import { objectivesJson, parseChartSpan, parseMeasures, parseObjectives, parseOwnMetrics } from "../priorities/model";

describe("a span from two date boxes", () => {
  it("is nothing when neither box holds a whole date", () => {
    expect(chartSpanOf("", "")).toBeNull();
    expect(chartSpanOf("202", "12026-01-01")).toBeNull();
  });
  it("takes either end alone, and both", () => {
    expect(chartSpanOf("2027-01-01", "")).toEqual({ from: "2027-01-01", to: "" });
    expect(chartSpanOf("", "2029-12-31")).toEqual({ from: "", to: "2029-12-31" });
    expect(chartSpanOf("2027-01-01", "2029-12-31")).toEqual({ from: "2027-01-01", to: "2029-12-31" });
  });
  it("swaps a From that is after its To", () => {
    expect(chartSpanOf("2029-12-31", "2027-01-01")).toEqual({ from: "2027-01-01", to: "2029-12-31" });
  });
});

describe("the buckets a span covers", () => {
  const natural = { from: "2026-01-01", to: "2026-12-01" };
  it("rounds each end to its period", () => {
    expect(spanBuckets({ from: "2027-03-15", to: "2028-02-10" }, "monthly", natural)).toEqual({ from: "2027-03-01", to: "2028-02-01", cut: false });
    expect(spanBuckets({ from: "2025-06-30", to: "2027-01-02" }, "annually", { from: "2022-01-01", to: "2026-01-01" })).toEqual({ from: "2025-01-01", to: "2027-01-01", cut: false });
  });
  it("leaves an empty end to the standard view", () => {
    expect(spanBuckets({ from: "2026-06-01", to: "" }, "monthly", natural)).toEqual({ from: "2026-06-01", to: "2026-12-01", cut: false });
    expect(spanBuckets({ from: "", to: "2026-06-30" }, "monthly", natural)).toEqual({ from: "2026-01-01", to: "2026-06-01", cut: false });
  });
  it("a span that starts after the standard view ends runs the cadence's floor on from its start", () => {
    expect(spanBuckets({ from: "2028-01-01", to: "" }, "monthly", natural)).toEqual({ from: "2028-01-01", to: "2028-12-01", cut: false });
  });
  it("a span that ends before the standard view starts runs the floor back from its end", () => {
    expect(spanBuckets({ from: "", to: "2024-12-31" }, "monthly", natural)).toEqual({ from: "2024-01-01", to: "2024-12-01", cut: false });
  });
  it("keeps the last periods of a span longer than a chart draws, and says it was cut", () => {
    const b = spanBuckets({ from: "2020-01-01", to: "2026-12-31" }, "daily", { from: "2026-12-01", to: "2026-12-21" });
    expect(b.cut).toBe(true);
    expect(b.to).toBe("2026-12-31");
    expect(spanTrendWindow({ from: "2020-01-01", to: "2026-12-31" }, "daily", trendWindow([], "daily", "2026-12-21")).buckets.length).toBe(SPAN_MAX_BUCKETS);
  });
});

describe("the window a chart draws and reads under a span", () => {
  it("draws every period of the span, whatever the readings are", () => {
    const natural = trendWindow(["2025-06-30", "2026-06-30"], "annually", "2026-12-21");
    const w = spanTrendWindow({ from: "2025-01-01", to: "2028-12-31" }, "annually", natural);
    expect(w.buckets).toEqual(["2025-01-01", "2026-01-01", "2027-01-01", "2028-01-01"]);
    expect(w.from).toBe("2025-01-01");
    expect(w.to).toBe("2028-01-01");
  });
  it("reads whole periods, from the first day of the first to the last day of the last", () => {
    const usual = { from: "2026-01-01", to: "2027-02-28", asOf: "" };
    expect(spanChartWindow({ from: "2027-03-15", to: "2028-02-10" }, "monthly", usual)).toEqual({ from: "2027-03-01", to: "2028-02-29", asOf: "", cut: false });
  });
  it("a stale chart's 'as of' mark goes: the span is the axis", () => {
    const usual = { from: "2024-01-01", to: "2024-12-31", asOf: "2024-12-31" };
    expect(spanChartWindow({ from: "2024-01-01", to: "" }, "monthly", usual).asOf).toBe("");
  });
});

describe("the span in a priority's objectives record", () => {
  const own = { key: "aifr", name: "AIFR", unit: "", target: 2, goodDirection: "down" as const, tracking: "value" as const };
  const pick = { initiativeId: "i1", metricKey: "oee" };
  it("is written and read back, beside the measures", () => {
    const raw = objectivesJson({ objectives: [], ownMetrics: [own], measures: [{ own: "aifr" }, pick], chartSpan: { from: "2027-01-01", to: "2029-12-31" } });
    expect(parseChartSpan(raw)).toEqual({ from: "2027-01-01", to: "2029-12-31" });
    expect(parseMeasures(raw)).toEqual([{ own: "aifr" }, pick]);
    expect(parseOwnMetrics(raw).map((m) => m.key)).toEqual(["aifr"]);
    expect(parseObjectives(raw)).toEqual([pick]);
  });
  it("is written for a priority not yet converted to measures, and for one with nothing else", () => {
    expect(parseChartSpan(objectivesJson({ objectives: [pick], ownMetrics: [], chartSpan: { from: "2027-01-01", to: "" } }))).toEqual({ from: "2027-01-01", to: "" });
    const alone = objectivesJson({ objectives: [], ownMetrics: [], chartSpan: { from: "", to: "2029-12-31" } });
    expect(parseChartSpan(alone)).toEqual({ from: "", to: "2029-12-31" });
    expect(parseMeasures(alone)).toBeNull();
  });
  it("with none set the record is exactly what it was", () => {
    expect(objectivesJson({ objectives: [], ownMetrics: [] })).toBe("");
    expect(objectivesJson({ objectives: [pick], ownMetrics: [] })).toBe(JSON.stringify([pick]));
    expect(parseChartSpan(JSON.stringify([pick]))).toBeUndefined();
    expect(parseChartSpan("")).toBeUndefined();
    expect(parseChartSpan("{broken")).toBeUndefined();
  });
});
