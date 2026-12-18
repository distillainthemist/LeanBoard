import { describe, expect, it } from "vitest";
import { duplicateDraft } from "../improvement/duplicate";
import type { Initiative } from "../improvement/initiativeModel";

// Issue review 2026-12-17, issues 3, 4 and 5: "Duplicate…" on an
// initiative opens the create form filled in from the original.

const original = (): Initiative =>
  ({
    id: "in-1",
    rowId: "row-1",
    title: "Amrun Haul Road Performance & Reliability Uplift",
    description: "Improve haul road condition.",
    org: { company: "RTA", site: "Weipa", department: "Amrun", area: "Development" },
    alsoOrgs: [{ company: "RTA", site: "Weipa", department: "Andoom", area: "" }],
    processNodeId: "p-9",
    priorities: [{ priorityId: "pr-1", primary: true }, { priorityId: "pr-2", primary: false }],
    roles: { sponsor: [{ whoId: "s1", who: "Budby, Shiona" }], owner: [{ whoId: "o1", who: "McNeill, Alicia" }], support: [{ whoId: "h1", who: "Hughes, Luke" }] },
    fieldValues: { context: "Wet season", folder: "https://example.com/f" },
    metrics: [{ key: "m1", name: "Cycle time", primary: true }],
    confidential: true,
    endorsement: true,
    period: "2026",
    boardId: "init-abc",
    status: "completed",
    stageId: "s3",
    flag: "flag",
    flagNote: "Needs a grader",
  }) as unknown as Initiative;

describe("the form a copy of an initiative opens with", () => {
  it("carries the form's fields, and titles it a copy", () => {
    const d = duplicateDraft(original(), "2027");
    expect(d.title).toBe("Copy of Amrun Haul Road Performance & Reliability Uplift");
    expect(d.description).toBe("Improve haul road condition.");
    expect(d.org).toEqual({ company: "RTA", site: "Weipa", department: "Amrun", area: "Development" });
    expect(d.alsoOrgs).toEqual([{ company: "RTA", site: "Weipa", department: "Andoom", area: "" }]);
    expect(d.processNodeId).toBe("p-9");
    expect(d.priorities.map((l) => [l.priorityId, l.primary])).toEqual([["pr-1", true], ["pr-2", false]]);
    expect(Object.keys(d.roles)).toEqual(["sponsor", "owner", "support"]);
    expect(d.roles.owner).toEqual([{ whoId: "o1", who: "McNeill, Alicia" }]);
    expect(d.fieldValues).toEqual({ context: "Wet season", folder: "https://example.com/f" });
    expect(d.metrics.map((m) => m.name)).toEqual(["Cycle time"]);
    expect(d.confidential).toBe(true);
    expect(d.endorsement).toBe(true);
  });
  it("starts in the year asked for, not the original's", () => {
    expect(duplicateDraft(original(), "2027").period).toBe("2027");
  });
  it("never locks a linked priority, and carries nothing of the original's progress", () => {
    const d = duplicateDraft(original(), "2027") as unknown as Record<string, unknown>;
    expect(duplicateDraft(original(), "2027").priorities.every((l) => l.locked === undefined)).toBe(true);
    for (const k of ["id", "rowId", "boardId", "status", "stageId", "flag", "flagNote"]) expect(d[k]).toBeUndefined();
  });
  it("is a copy all the way down: editing it never reaches the original", () => {
    const i = original();
    const d = duplicateDraft(i, "2027");
    d.org.site = "Gove";
    d.alsoOrgs.push({ company: "RTA", site: "Gove", department: "", area: "" });
    d.roles.owner!.push({ whoId: "x", who: "Someone" });
    d.roles.owner![0]!.who = "Changed";
    d.fieldValues.context = "Changed";
    d.metrics[0]!.name = "Changed";
    expect(i.org.site).toBe("Weipa");
    expect(i.alsoOrgs).toHaveLength(1);
    expect(i.roles.owner).toEqual([{ whoId: "o1", who: "McNeill, Alicia" }]);
    expect(i.fieldValues.context).toBe("Wet season");
    expect(i.metrics[0]!.name).toBe("Cycle time");
  });
  it("cuts a very long title to fit, and copes with an initiative that has no other organisations", () => {
    const i = original();
    i.title = "x".repeat(400);
    delete (i as { alsoOrgs?: unknown }).alsoOrgs;
    const d = duplicateDraft(i, "2027");
    expect(d.title.length).toBe(200);
    expect(d.alsoOrgs).toEqual([]);
  });
});
