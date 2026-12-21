// A picklist's options as edited (report 5, issue review 2026-12-08):
// a meaning is chosen, never assumed; an option may end the metric.

import { describe, expect, it } from "vitest";
import { labelCap, OPTION_LABEL_MAX, optionsUnset, savedOptions, starterOptions } from "../improvement/optionsModel";
import { numbersFor, parseMetricOptions } from "../improvement/templateModel";
import { parseTracking, stateOf } from "../improvement/vdt/model";
import { trackingDisplay } from "../improvement/metricLocation";

describe("the starter list", () => {
  it("is On track, At risk, Off track and Complete, and Complete ends the metric", () => {
    const s = starterOptions();
    expect(s.map((o) => o.label)).toEqual(["On track", "At risk", "Off track", "Complete"]);
    expect(s[3]).toEqual({ label: "Complete", state: "green", ends: true });
    expect(optionsUnset(s)).toEqual([]);
  });
});

describe("a meaning is required", () => {
  it("names the rows that count as nothing; a row with no name holds nothing up", () => {
    expect(optionsUnset([{ label: "Done", state: "green" }, { label: "Support needed", state: "" }, { label: "  ", state: "" }])).toEqual([1]);
  });
  it("saves named options trimmed, with the tick only when set", () => {
    expect(savedOptions([{ label: " Done ", state: "green", ends: true }, { label: "Late", state: "red", ends: false }, { label: "", state: "amber" }, { label: "Unset", state: "" }])).toEqual([
      { label: "Done", state: "green", ends: true },
      { label: "Late", state: "red" },
    ]);
  });
});

describe("the label limit (report 3)", () => {
  it("is 32, and a longer label saved earlier keeps its length", () => {
    expect(OPTION_LABEL_MAX).toBe(32);
    expect(labelCap("On track")).toBe(32);
    expect(labelCap("Operational Plan in Development")).toBe(32);
    expect(labelCap("Support needed from the group this quarter")).toBe(42);
  });
});

describe("the tick survives a save and a read", () => {
  it("on a metric's options", () => {
    const raw = JSON.parse(JSON.stringify(savedOptions([{ label: "Complete", state: "green", ends: true }, { label: "Late", state: "red" }])));
    expect(parseMetricOptions(raw)).toEqual([{ label: "Complete", state: "green", ends: true }, { label: "Late", state: "red" }]);
  });
  it("on a value driver's tracking", () => {
    const t = parseTracking(JSON.stringify({ kind: "picklist", options: [{ label: "Complete", state: "green", ends: true }, { label: "Late", state: "red" }] }));
    expect(t.options).toEqual([{ label: "Complete", state: "green", ends: true }, { label: "Late", state: "red" }]);
    expect(stateOf(t, "complete").ends).toBe(true);
    expect(stateOf(t, "Late").ends).toBeUndefined();
  });
  it("an option saved before the release has no tick and reads as it did", () => {
    expect(parseMetricOptions([{ label: "On track", state: "green" }])).toEqual([{ label: "On track", state: "green" }]);
    expect(trackingDisplay({ tracking: "picklist", options: [{ label: "On track", state: "green" }] }, "On track")).toEqual({ label: "On track", rag: "green" });
  });
  it("the reading that ends a metric says so", () => {
    expect(trackingDisplay({ tracking: "picklist", options: [{ label: "Complete", state: "green", ends: true }] }, "Complete").ends).toBe(true);
  });
});

describe("the numbers a metric keeps (observed item O2)", () => {
  const typed = { unit: "%", target: 80, lsl: 60, usl: null };
  it("keeps its unit, plan and limits when it is a value against a target", () => {
    expect(numbersFor("value", typed)).toEqual(typed);
  });
  it("keeps none of them as good / bad or a picklist: the form does not show them", () => {
    const none = { unit: "", target: null, lsl: null, usl: null };
    expect(numbersFor("picklist", typed)).toEqual(none);
    expect(numbersFor("goodbad", typed)).toEqual(none);
  });
});
