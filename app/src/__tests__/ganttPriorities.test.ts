// The Initiatives Gantt card following the priorities (report 7, issue
// review 2026-12-08).

import { describe, expect, it } from "vitest";
import { initiativeBar, NOT_UNDER_A_PRIORITY, priorityGroups, priorityOf, underAPriority } from "../improvement/ganttPriorities";

const pri = [
  { id: "p-safety", title: "Zero harm" },
  { id: "p-cost", title: "Fixed cost" },
  { id: "p-empty", title: "Nothing under it" },
];
const ids = new Set(pri.map((p) => p.id));
const link = (priorityId: string, primary = false) => ({ priorityId, primary });
const inits = [
  { id: "i1", priorities: [link("p-cost", true)] },
  { id: "i2", priorities: [link("p-cost"), link("p-safety", true)] }, // two: under its primary
  { id: "i3", priorities: [link("p-elsewhere", true), link("p-safety")] }, // its primary is another org's
  { id: "i4", priorities: [] },
  { id: "i5", priorities: [link("p-elsewhere", true)] },
];

describe("the one priority an initiative sits under", () => {
  it("is its primary, when that is one of the org's", () => {
    expect(priorityOf(inits[1], ids)).toBe("p-safety");
  });
  it("is the first of its links that is the org's, when the primary is not", () => {
    expect(priorityOf(inits[2], ids)).toBe("p-safety");
  });
  it("is none for an initiative linked to nothing here", () => {
    expect(priorityOf(inits[3], ids)).toBe("");
    expect(priorityOf(inits[4], ids)).toBe("");
  });
});

describe("only those under a priority", () => {
  it("keeps the initiatives under one of the org's priorities, in their order", () => {
    expect(underAPriority(inits, pri).map((i) => i.id)).toEqual(["i1", "i2", "i3"]);
  });
});

describe("a heading row a priority", () => {
  it("follows the priorities' order, each initiative once, and leaves out a priority with none", () => {
    const groups = priorityGroups(inits, pri);
    expect(groups.map((g) => `${g.title}: ${g.initiativeIds.join(",")}`)).toEqual(["Zero harm: i2,i3", "Fixed cost: i1", `${NOT_UNDER_A_PRIORITY}: i4,i5`]);
    // every initiative appears exactly once
    expect(groups.flatMap((g) => g.initiativeIds).sort()).toEqual(["i1", "i2", "i3", "i4", "i5"]);
  });
  it("has no last group when every initiative is under a priority", () => {
    expect(priorityGroups(underAPriority(inits, pri), pri).map((g) => g.id)).toEqual(["p-safety", "p-cost"]);
  });
});

describe("an initiative as one bar", () => {
  const stages = [
    { id: "plan", name: "Plan" },
    { id: "do", name: "Do" },
    { id: "check", name: "Check" },
  ];
  it("runs from the day it was made to its last target, a segment a stage", () => {
    expect(initiativeBar({ createdAt: "2026-10-05T03:00:00Z", snapshot: { stages }, stageTargets: { plan: "2026-10-31", do: "2026-12-12", check: "2027-01-09" } })).toEqual([
      { stageId: "plan", name: "Plan", from: "2026-10-05", to: "2026-10-31" },
      { stageId: "do", name: "Do", from: "2026-11-01", to: "2026-12-12" }, // the day after, across a month end
      { stageId: "check", name: "Check", from: "2026-12-13", to: "2027-01-09" }, // …and a year end
    ]);
  });
  it("skips a stage with no target, and the next runs on from the one before", () => {
    const bar = initiativeBar({ createdAt: "2026-10-05", snapshot: { stages }, stageTargets: { plan: "2026-10-31", check: "2027-01-09" } });
    expect(bar.map((s) => `${s.name} ${s.from}..${s.to}`)).toEqual(["Plan 2026-10-05..2026-10-31", "Check 2026-11-01..2027-01-09"]);
  });
  it("starts at the first target when the day it was made is unknown or later", () => {
    expect(initiativeBar({ snapshot: { stages }, stageTargets: { plan: "2026-10-31" } })[0]).toMatchObject({ from: "2026-10-31", to: "2026-10-31" });
    expect(initiativeBar({ createdAt: "2026-11-20", snapshot: { stages }, stageTargets: { plan: "2026-10-31" } })[0]).toMatchObject({ from: "2026-10-31", to: "2026-10-31" });
  });
  it("is empty with no stage dates: the row says so", () => {
    expect(initiativeBar({ createdAt: "2026-10-05", snapshot: { stages }, stageTargets: {} })).toEqual([]);
    expect(initiativeBar({ createdAt: "2026-10-05", snapshot: { stages: [] }, stageTargets: {} })).toEqual([]);
  });
  it("steps a day across the daylight-saving change", () => {
    // Auckland's clocks go forward on Sun 27 Sep 2026
    const bar = initiativeBar({ createdAt: "2026-09-01", snapshot: { stages }, stageTargets: { plan: "2026-09-26", do: "2026-10-10" } });
    expect(bar[1].from).toBe("2026-09-27");
  });
});
