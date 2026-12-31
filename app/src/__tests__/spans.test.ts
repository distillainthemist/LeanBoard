// The value stream map's lead time (2026-12-31): 45 s and 2 days were 47.
import { describe, expect, it } from "vitest";
import { parseSpan, spanWords } from "../../../controls/ProcessMap/spans";
import { sanitizeModel } from "../../../controls/ProcessMap/types";

describe("a time as people write it", () => {
  it("is read with its unit", () => {
    expect(["45 s", "45s", "10 min", "1.5 h", "1,5 h", "2 days", "1 week", "1 h 30 min", "~3 hrs", "1,200 s"].map(parseSpan)).toEqual([
      45, 45, 600, 5400, 5400, 172_800, 604_800, 5400, 10_800, 1200,
    ]);
    expect(["45 s/pc", "45 sec per box", "2 days (200 pcs)"].map(parseSpan)).toEqual([45, 45, 172_800]);
  });
  it("is not guessed where it is not one", () => {
    expect(["45", "200 pcs", "2-3 days", "2 days 200 pcs", "soon", "", undefined].map(parseSpan)).toEqual(Array(7).fill(null));
  });
  it("is said in the two largest units", () => {
    expect([0, 45, 12.34, 90, 3600, 5400, 172_845, 90_061].map(spanWords)).toEqual(["0 s", "45 s", "12.3 s", "1 min 30 s", "1 h", "1 h 30 min", "2 days 45 s", "1 day 1 h"]);
  });
});

it("the timeline is on for a map from before, and off only where it was hidden", () => {
  expect(sanitizeModel({ mode: "vsm", nodes: [], edges: [], showTimeline: false }).hideTimeline).toBeUndefined();
  expect(sanitizeModel({ mode: "vsm", nodes: [], edges: [], hideTimeline: true }).hideTimeline).toBe(true);
});
