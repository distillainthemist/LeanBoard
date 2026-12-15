// Cascaded priorities — pure model (plan P0): org refs, matrix
// membership (own + adopted), lineage, tallies + roll-up rules,
// initiative RAG, periods, permissions.

import { describe, expect, it } from "vitest";
import {
  CLOSE_REASONS,
  canManageOrg,
  descendantPriorities,
  isDescendant,
  lineageFor,
  nextPeriod,
  objectiveColumns,
  orgFromKey,
  orgKey,
  orgLevel,
  orgName,
  orgParent,
  orgPath,
  orgRef,
  parsePrioritySettings,
  pendingCascades,
  periodFor,
  Priority,
  PriorityAssignment,
  prioritiesForOrg,
  strategyChips,
 groupPrioritiesForPicker , pickerSections , prevPeriod , periodWindow } from "../priorities/model";

const co = orgRef("Pechey");
const site = orgRef("Pechey", "Bendigo");
const dept = orgRef("Pechey", "Bendigo", "Packaging");
const area = orgRef("Pechey", "Bendigo", "Packaging", "Line 2");

function pr(id: string, org = site, over: Partial<Priority> = {}): Priority {
  return {
    id,
    statement: id,
    shortDescription: "",
    org,
    pillarId: "p2",
    ownerId: "",
    ownerName: "",
    period: "FY26",
    toPeriod: "",
    plannedEnd: "",
    status: "active",
    statusReason: "",
    parentId: "",
    primaryInitiativeId: "",
    order: 0,
    notes: "",
    objectives: [],
    placements: [],
    ...over,
  };
}

function asg(
  id: string,
  priorityId: string,
  org: ReturnType<typeof orgRef>,
  status: PriorityAssignment["status"],
  child = ""
): PriorityAssignment {
  return {
    id,
    priorityId,
    org,
    status,
    reason: "",
    decidedById: "",
    decidedByName: "",
    decidedAt: "",
    childPriorityId: child,
  };
}

describe("org refs", () => {
  it("level, name, parent, key round-trip", () => {
    expect(orgLevel(co)).toBe("company");
    expect(orgLevel(area)).toBe("area");
    expect(orgName(dept)).toBe("Packaging");
    expect(orgParent(area)).toEqual(dept);
    expect(orgParent(co)).toBeNull();
    expect(orgFromKey(orgKey(area))).toEqual(area);
    expect(orgPath(area).map(orgName)).toEqual(["Pechey", "Bendigo", "Packaging", "Line 2"]);
  });

  it("descendant is strict and respects branches", () => {
    expect(isDescendant(area, site)).toBe(true);
    expect(isDescendant(site, site)).toBe(false);
    expect(isDescendant(orgRef("Pechey", "Melbourne"), site)).toBe(false);
    expect(isDescendant(dept, co)).toBe(true);
  });
});

describe("pillars", () => {
  const pillars = [
    { id: "s1", name: "Reliable supply", level: 1 as const, parentId: "", color: "", order: 2, active: true, company: "", fromPeriod: "", toPeriod: "" },
    { id: "s0", name: "Safety & people", level: 1 as const, parentId: "", color: "", order: 1, active: true, company: "", fromPeriod: "", toPeriod: "" },
    { id: "o1", name: "Operational excellence", level: 2 as const, parentId: "s1", color: "", order: 2, active: true, company: "", fromPeriod: "", toPeriod: "" },
    { id: "o0", name: "People and safety first", level: 2 as const, parentId: "s0", color: "", order: 1, active: true, company: "", fromPeriod: "", toPeriod: "" },
    { id: "ox", name: "Retired", level: 2 as const, parentId: "s0", color: "", order: 0, active: false, company: "", fromPeriod: "", toPeriod: "" },
  ];
  it("chips and columns in order; inactive hidden; L1 filter narrows", () => {
    expect(strategyChips(pillars).map((p) => p.id)).toEqual(["s0", "s1"]);
    expect(objectiveColumns(pillars, null).map((p) => p.id)).toEqual(["o0", "o1"]);
    expect(objectiveColumns(pillars, "s1").map((p) => p.id)).toEqual(["o1"]);
  });
});

describe("matrix membership (decision 2)", () => {
  const parent = pr("P1", site);
  const childRow = pr("C1", dept, { parentId: "P1", statement: "Improve production – rate" });
  const own = pr("D1", dept, { order: 1 });
  const all = [parent, childRow, own];
  const assignments = [
    asg("a1", "P1", dept, "accepted"), // adopted as-is → parent shows in dept
    asg("a2", "P1", orgRef("Pechey", "Bendigo", "Warehouse"), "proposed"),
    asg("a3", "P1", orgRef("Pechey", "Bendigo", "Maintenance"), "rejected"),
  ];

  it("own rows + adopted parents; customised rows come through own", () => {
    // adopted as written: accepted, and the org has no version of its own
    const asWritten = prioritiesForOrg(dept, [parent, own], assignments);
    expect(asWritten.own.map((p) => p.id)).toEqual(["D1"]);
    expect(asWritten.adopted.map((p) => p.id)).toEqual(["P1"]);
    // once it has its own version the parent's row leaves: the child is
    // the org's. Read from the CHILD (report 15, 2026-12-08), whatever
    // the record names — it named one child, and an org may have several
    const { own: o, adopted } = prioritiesForOrg(dept, all, assignments);
    expect(o.map((p) => p.id)).toEqual(["C1", "D1"]);
    expect(adopted).toEqual([]);
    expect(prioritiesForOrg(dept, all, [asg("a1", "P1", dept, "accepted", "C1")]).adopted).toEqual([]);
    // …unless it still has work linked straight to the parent (Q9)
    expect(prioritiesForOrg(dept, all, assignments, () => true).adopted.map((p) => p.id)).toEqual(["P1"]);
    expect(prioritiesForOrg(dept, all, assignments, () => false).adopted).toEqual([]);
  });

  it("pending cascades count per org; lineage summarises assignments", () => {
    expect(pendingCascades(orgRef("Pechey", "Bendigo", "Warehouse"), assignments).length).toBe(1);
    expect(pendingCascades(dept, assignments).length).toBe(0);
    const l = lineageFor(parent, all, assignments);
    expect(l).toEqual({ from: null, sent: 3, accepted: 1, pending: 1, declined: 1, held: 0 });
    expect(lineageFor(childRow, all, assignments).from).toEqual(site);
  });

  it("descendants walk the whole cascade", () => {
    const grand = pr("G1", area, { parentId: "C1" });
    expect(descendantPriorities(parent, [...all, grand]).map((p) => p.id)).toEqual(["C1", "G1"]);
  });
});

// The tallies, the strict / ratio roll-up and `initiativeRag` were tested
// here until 2026-11-17; the status rule that replaced them is
// improvement/status.ts, tested in status.test.ts.

describe("periods (decision 10)", () => {
  it("settings parse with defaults and clamps", () => {
    const s = parsePrioritySettings("");
    const status = { recencyDays: 35, colours: { good: "good", flagged: "flagged", bad: "issue" } };
    expect(s).toEqual({ status, period: { mode: "calendar" } });
    // a stored ratio percentage (retired 2026-11-17) is simply not read
    expect(parsePrioritySettings('{"ragRatioPct":140,"status":{"recencyDays":21},"period":{"mode":"calendar","startMonth":99,"labels":["H1"," H2 ",""]}}')).toEqual({
      status: { ...status, recencyDays: 21 },
      period: { mode: "calendar" },
    });
    // calendar year is the only period (2026-11-24): a mode an older
    // build stored is read as calendar
    expect(parsePrioritySettings('{"period":{"mode":"fy","startMonth":7,"prefix":"FY"}}').period).toEqual({ mode: "calendar" });
    expect(parsePrioritySettings('{"period":{"mode":"custom","currentPeriod":"H2 2026","labels":["H1 2026","H2 2026"]}}').period).toEqual({ mode: "calendar" });
  });

  it("a period is the calendar year", () => {
    const cal = { mode: "calendar" as const };
    expect(periodFor(cal, "2025-08-15")).toBe("2025");
    expect(periodFor(cal, "2026-01-01")).toBe("2026");
    expect(periodFor(cal, "2026-12-31")).toBe("2026");
    expect(periodFor(cal, "")).toBe("");
    expect(periodFor(cal, "not a date")).toBe("");
    expect(nextPeriod(cal, "2026")).toBe("2027");
    expect(nextPeriod(cal, "2099")).toBe("2100");
    // an older label keeps its own shape when stepped
    expect(nextPeriod(cal, "FY26")).toBe("FY27");
    expect(nextPeriod(cal, "no number")).toBe("");
  });
});

describe("spans (2026-10-02)", () => {
  // "FY26" here is an OLDER label: read by its digits, as 2026
  const fy = { mode: "calendar" as const };
  it("compares labels by their year", async () => {
    const m = await import("../priorities/model");
    expect(m.comparePeriods(fy, "FY26", "FY27")).toBeLessThan(0);
    expect(m.comparePeriods(fy, "FY27", "FY27")).toBe(0);
    expect(m.comparePeriods(fy, "2027", "2026")).toBeGreaterThan(0);
    expect(m.comparePeriods(fy, "FY26", "2026")).toBe(0); // two- and four-digit years agree
    expect(m.comparePeriods(fy, "Alpha", "Beta")).toBeLessThan(0); // no year: text order
  });
  it("an old closed row ends in its start; an open one has no end", async () => {
    const m = await import("../priorities/model");
    expect(m.effectiveEnd(pr("A", site, { status: "completed" }))).toBe("FY26");
    expect(m.effectiveEnd(pr("A", site, { status: "completed", toPeriod: "FY28" }))).toBe("FY28");
    expect(m.effectiveEnd(pr("A"))).toBe("");
  });
  it("live in a year = started by then and not ended before it", async () => {
    const m = await import("../priorities/model");
    const open = pr("A", site, { period: "FY26" });
    expect(m.priorityLiveIn(fy, open, "FY25")).toBe(false);
    expect(m.priorityLiveIn(fy, open, "FY26")).toBe(true);
    expect(m.priorityLiveIn(fy, open, "FY29")).toBe(true);
    expect(m.priorityLiveIn(fy, open, "")).toBe(true);
    const closed = pr("B", site, { period: "FY26", status: "completed", toPeriod: "FY27" });
    expect(m.priorityLiveIn(fy, closed, "FY27")).toBe(true);
    expect(m.priorityLiveIn(fy, closed, "FY28")).toBe(false);
    const future = pr("C", site, { period: "FY28" });
    expect(m.priorityLiveIn(fy, future, "FY27")).toBe(false);
    expect(m.priorityLiveIn(fy, pr("D", site, { period: "" }), "FY20")).toBe(true);
  });
  it("pillars follow their span and their active flag; a sub-pillar needs its pillar", async () => {
    const m = await import("../priorities/model");
    const P = (id: string, level: 1 | 2, parentId: string, fromPeriod: string, toPeriod: string, active = true) =>
      ({ id, name: id, level, parentId, color: "", order: 1, active, company: "", fromPeriod, toPeriod }) as const;
    const pillars = [P("old", 1, "", "", "FY26"), P("old-sub", 2, "old", "", ""), P("new", 1, "", "FY27", ""), P("new-sub", 2, "new", "", ""), P("off", 1, "", "", "", false)];
    expect(m.pillarsLiveIn(fy, pillars, "FY26").map((p) => p.id)).toEqual(["old", "old-sub"]);
    expect(m.pillarsLiveIn(fy, pillars, "FY27").map((p) => p.id)).toEqual(["new", "new-sub"]);
    expect(m.pillarsLiveIn(fy, pillars, "").map((p) => p.id)).toEqual(["old", "old-sub", "new", "new-sub"]);
  });
  it("review is due once the viewed year passes the planned end of an open priority — in a year that has begun", async () => {
    const m = await import("../priorities/model");
    // today is FY28: FY28 and earlier have begun
    expect(m.reviewDue(fy, pr("A", site, { plannedEnd: "FY27" }), "FY27", "FY28")).toBe(false);
    expect(m.reviewDue(fy, pr("A", site, { plannedEnd: "FY27" }), "FY28", "FY28")).toBe(true);
    expect(m.reviewDue(fy, pr("A", site, { plannedEnd: "FY27", status: "completed" }), "FY28", "FY28")).toBe(false);
    expect(m.reviewDue(fy, pr("A"), "FY40", "FY40")).toBe(false);
  });
  it("a year not yet begun holds only what is planned into it (report 3, 2026-12-13)", async () => {
    const m = await import("../priorities/model");
    const ends26 = pr("A", site, { plannedEnd: "2026" });
    // December 2026, looking at 2027: the reporter's case
    expect(m.yearBegun(fy, "2027", "2026")).toBe(false);
    expect(m.endsBefore(fy, ends26, "2027")).toBe(true);
    expect(m.reviewDue(fy, ends26, "2027", "2026")).toBe(false); // nothing is "past" an end that has not come
    expect(m.plannedOut(fy, ends26, "2027", "2026")).toBe(true); // out of the columns, in the band
    // the same priority, the same view, once 2027 has begun: back in its column, flagged
    expect(m.yearBegun(fy, "2027", "2027")).toBe(true);
    expect(m.reviewDue(fy, ends26, "2027", "2027")).toBe(true);
    expect(m.plannedOut(fy, ends26, "2027", "2027")).toBe(false);
    // the current year and a past one are as they always were
    expect(m.plannedOut(fy, ends26, "2026", "2026")).toBe(false);
    expect(m.reviewDue(fy, pr("B", site, { plannedEnd: "2025" }), "2026", "2026")).toBe(true);
    // extended into the year, or with no planned end: in the columns of a future year
    expect(m.plannedOut(fy, pr("C", site, { plannedEnd: "2027" }), "2027", "2026")).toBe(false);
    expect(m.plannedOut(fy, pr("D"), "2031", "2026")).toBe(false);
    // far ahead: planned to end 2029, seen from 2033 in 2026
    expect(m.plannedOut(fy, pr("E", site, { plannedEnd: "2029" }), "2033", "2026")).toBe(true);
    // closed priorities are neither
    expect(m.plannedOut(fy, pr("F", site, { plannedEnd: "2026", status: "completed" }), "2027", "2026")).toBe(false);
    // no year in view, or no today: the older behaviour, never "out"
    expect(m.plannedOut(fy, ends26, "", "2026")).toBe(false);
    expect(m.plannedOut(fy, ends26, "2027", "")).toBe(false);
  });
  it("a list of years runs from the earliest start to ten years ahead, or the latest end if later (report 7, 2026-12-13)", async () => {
    const m = await import("../priorities/model");
    expect(m.YEARS_AHEAD).toBe(10);
    // the reporter's case: every priority ends in 2026, and 2036 is still on offer
    expect(m.periodsOnOffer(fy, "2026", [{ start: "2026", end: "", planned: "2026" }, { start: "2025", end: "2025" }])).toEqual(["2025", "2026", "2027", "2028", "2029", "2030", "2031", "2032", "2033", "2034", "2035", "2036"]);
    expect(m.periodsOnOffer(fy, "FY27", []).slice(-1)).toEqual(["FY37"]);
    // …and one year BACK, though nothing is there (Ben, 2026-12-14): work
    // that began last year can be recorded as such
    expect(m.YEARS_BACK).toBe(1);
    expect(m.periodsOnOffer(fy, "2026", [])[0]).toBe("2025");
    expect(m.periodsOnOffer(fy, "2026", [{ start: "2026", end: "" }])[0]).toBe("2025");
    // an earlier year the data holds still leads
    expect(m.periodsOnOffer(fy, "2026", [{ start: "2023", end: "" }])[0]).toBe("2023");
    // something already planned beyond the ten years stretches the list
    expect(m.periodsOnOffer(fy, "2026", [{ start: "2026", end: "", planned: "2040" }]).slice(-1)).toEqual(["2040"]);
  });
  it("a FILTER over what exists passes 1: this year, next, and what the data holds", async () => {
    const m = await import("../priorities/model");
    expect(m.periodsOnOffer(fy, "FY27", [], 1, 0)).toEqual(["FY27", "FY28"]);
    expect(m.periodsOnOffer(fy, "FY27", [{ start: "FY24", end: "FY25" }, { start: "FY27", end: "", planned: "FY30" }], 1, 0)).toEqual(["FY24", "FY25", "FY26", "FY27", "FY28", "FY29", "FY30"]);
    expect(m.periodsOnOffer(fy, "2026", [{ start: "2024", end: "" }], 1, 0)).toEqual(["2024", "2025", "2026", "2027"]);
  });
  it("close reasons no longer carry forward", () => {
    expect([...CLOSE_REASONS_EXPORT()]).toEqual(["Achieved", "Superseded", "No longer relevant"]);
  });
});

describe("re-parenting (2026-10-02)", () => {
  const company = orgRef("Pechey");
  const otherDept = orgRef("Pechey", "Bendigo", "Warehouse");
  const otherSite = orgRef("Pechey", "Melbourne");
  it("a parent sits above or beside the child's org, is active, and is not beneath the child", async () => {
    const m = await import("../priorities/model");
    const child = pr("C", dept);
    const all = [child, pr("S", site), pr("Co", company), pr("Peer", otherDept), pr("Far", otherSite), pr("Same", dept), pr("Closed", site, { status: "completed" }), pr("Kid", area, { parentId: "C" }), pr("Grandkid", area, { parentId: "Kid" })];
    expect(m.parentCandidates(child, all).map((p) => p.id).sort()).toEqual(["Co", "Peer", "S"]);
    expect(m.canBeParent(child, pr("Grandkid", area, { parentId: "Kid" }), all)).toBe(false);
    expect(m.canBeParent(child, child, all)).toBe(false);
  });
});

const CLOSE_REASONS_EXPORT = () => CLOSE_REASONS;

describe("permissions (decision 7)", () => {
  const owners = {
    [orgKey(site)]: [{ whoId: "gm", who: "GM" }],
    [orgKey(dept)]: [{ whoId: "dm", who: "Dept mgr" }],
  };
  it("owners govern their node and below; areas fall to the department", () => {
    const user = (whoId: string) => ({ whoId, role: "user" as const, site: "" });
    expect(canManageOrg(user("dm"), dept, owners)).toBe(true);
    expect(canManageOrg(user("dm"), area, owners)).toBe(true); // area → its department's owners
    expect(canManageOrg(user("dm"), site, owners)).toBe(false);
    expect(canManageOrg(user("gm"), area, owners)).toBe(true); // site owner governs beneath
    expect(canManageOrg(user("nobody"), dept, owners)).toBe(false);
  });
  it("siteadmins in their site; superadmins everywhere", () => {
    expect(canManageOrg({ whoId: "x", role: "siteadmin", site: "Bendigo" }, dept, {})).toBe(true);
    expect(canManageOrg({ whoId: "x", role: "siteadmin", site: "Melbourne" }, dept, {})).toBe(false);
    expect(canManageOrg({ whoId: "x", role: "siteadmin", site: "Bendigo" }, co, {})).toBe(false);
    expect(canManageOrg({ whoId: "x", role: "superadmin", site: "" }, co, {})).toBe(true);
  });
});

describe("matrix helpers", () => {
  it("groups by column and parks unplaced", async () => {
    const m = await import("../priorities/model");
    const cols = [
      { id: "o1", name: "A", level: 2 as const, parentId: "s", color: "", order: 1, active: true, company: "", fromPeriod: "", toPeriod: "" },
      { id: "o2", name: "B", level: 2 as const, parentId: "s", color: "", order: 2, active: true, company: "", fromPeriod: "", toPeriod: "" },
    ];
    const ps = [pr("x", site, { pillarId: "o1" }), pr("y", site, { pillarId: "o2" }), pr("z", site, { pillarId: "gone" })];
    const { byColumn, unplaced } = m.groupByColumn(cols, ps);
    expect(byColumn.get("o1")?.map((p) => p.id)).toEqual(["x"]);
    expect(unplaced.map((p) => p.id)).toEqual(["z"]);
    expect(m.densityFor(4)).toBe("comfortable");
    expect(m.densityFor(6)).toBe("compact");
    expect(m.densityFor(7)).toBe("scroll");
    expect(m.ragPaletteKey("red")).toBe("issue");
    expect(
      m.lineageWords({ from: site, sent: 3, accepted: 1, pending: 1, declined: 1, held: 0 }, "area")
    ).toEqual(["↑ Bendigo", "↓ 3 areas · 1 pending · 1 declined"]);
  });
});

describe("pillar order and spans", () => {
  const P = (id: string, level: 1 | 2, order: number, parentId = "", active = true) => ({
    id, name: id, level, parentId, color: "", order, active, company: "", fromPeriod: "", toPeriod: "",
  });
  const pillars = [P("s2", 1, 2), P("s1", 1, 1), P("s2b", 2, 1, "s2"), P("s1b", 2, 2, "s1"), P("s1a", 2, 1, "s1"), P("orphan", 2, 1, "gone")];
  it("columns walk pillars in settings order, sub-pillars within; orphans trail", async () => {
    const m = await import("../priorities/model");
    const cols = m.objectiveColumns(pillars, null);
    expect(cols.map((c) => c.id)).toEqual(["s1a", "s1b", "s2b", "orphan"]);
    expect(m.pillarSpans(pillars, cols).map((x) => `${x.pillar?.id ?? "-"}:${x.span}`)).toEqual(["s1:2", "s2:1", "-:1"]);
    expect(m.objectiveColumns(pillars, "s1").map((c) => c.id)).toEqual(["s1a", "s1b"]);
  });
});

describe("lifecycle (P2)", () => {
  it("parent-closed prompt only for active children of closed parents", async () => {
    const m = await import("../priorities/model");
    const parent = pr("P", site, { status: "completed" });
    const child = pr("C", dept, { parentId: "P" });
    expect(m.parentClosed(child, [parent, child])?.id).toBe("P");
    expect(m.parentClosed({ ...child, status: "completed" }, [parent, child])).toBeNull();
    expect(m.parentClosed(child, [{ ...parent, status: "active" }, child])).toBeNull();
  });
  it("sender flags and review queue", async () => {
    const m = await import("../priorities/model");
    const as = [
      { ...asg("1", "P", dept, "rejected"), reason: "no capacity" },
      { ...asg("2", "P", area, "onhold"), reason: "Q3" },
      asg("3", "P", orgRef("Pechey", "Bendigo", "Warehouse"), "proposed"),
    ];
    expect(m.senderFlags(pr("P", site), as).map((f) => `${f.kind}:${f.reason}`)).toEqual(["declined:no capacity", "parked:Q3"]);
    expect(m.reviewQueue(area, as).map((a) => a.status)).toEqual(["onhold"]);
    expect(m.reviewQueue(dept, as).map((a) => a.status)).toEqual(["rejected"].filter(() => false));
  });
});

describe("priority prefs (P3)", () => {
  it("parses the priorities key inside ben_preferences and ignores the hub's keys", async () => {
    const { parsePriorityPrefs } = await import("../priorities/model");
    const raw = JSON.stringify({ scopeKind: "org", priorities: { viewByOrg: { "Pechey|Bendigo||": "dynamic", x: "nope" }, lastOrg: "Pechey|Bendigo||", rule: "ratio", showOther: true } });
    expect(parsePriorityPrefs(raw)).toEqual({ viewByOrg: { "Pechey|Bendigo||": "dynamic" }, descOffByOrg: {}, lastOrg: "Pechey|Bendigo||", rule: "ratio", showOther: true, groupByPillar: false, showHealth: false });
    expect(parsePriorityPrefs("")).toEqual({ viewByOrg: {}, descOffByOrg: {}, lastOrg: "", rule: "strict", showOther: false, groupByPillar: false, showHealth: false });
    expect(parsePriorityPrefs("{bad")).toEqual(parsePriorityPrefs(""));
    expect(parsePriorityPrefs(JSON.stringify({ priorities: { showHealth: true } })).showHealth).toBe(true);
    // the Description switch: only "off here" is stored (issue review 2026-12-02, issue 1)
    expect(parsePriorityPrefs(JSON.stringify({ priorities: { descOffByOrg: { "Pechey|Bendigo||": true, x: false, y: "yes" } } })).descOffByOrg).toEqual({ "Pechey|Bendigo||": true });
    expect(parsePriorityPrefs(JSON.stringify({ priorities: { descOffByOrg: ["a"] } })).descOffByOrg).toEqual({});
  });
  it("a health chip is stale after 90 days, never on rubbish dates", async () => {
    const { healthChipStale } = await import("../priorities/model");
    expect(healthChipStale("2026-10-20", "2026-11-01")).toBe(false);
    expect(healthChipStale("2026-08-03", "2026-11-01")).toBe(false); // day 90
    expect(healthChipStale("2026-08-02", "2026-11-01")).toBe(true);
    expect(healthChipStale("", "2026-11-01")).toBe(false);
  });
});

describe("rotation focus (P4)", () => {
  const P = (id: string, level: 1 | 2, order: number, parentId = "") => ({ id, name: id, level, parentId, color: "", order, active: true, company: "", fromPeriod: "", toPeriod: "" });
  const pillars = [P("s1", 1, 1), P("s2", 1, 2), P("s1a", 2, 1, "s1"), P("s1b", 2, 2, "s1"), P("s2a", 2, 1, "s2")];
  it("a focus set keeps a pillar's sub-pillars and named sub-pillars", async () => {
    const m = await import("../priorities/model");
    expect(m.objectiveColumns(pillars, ["s2"]).map((c) => c.id)).toEqual(["s2a"]);
    expect(m.objectiveColumns(pillars, ["s1b", "s2"]).map((c) => c.id)).toEqual(["s1b", "s2a"]);
    expect(m.objectiveColumns(pillars, "s1").map((c) => c.id)).toEqual(["s1a", "s1b"]);
  });
  it("topic map parses and matches loosely; blank / unknown → no focus", async () => {
    const m = await import("../priorities/model");
    const map = m.parseTopicMap('{"Safety":["s1"],"Ops":["s2","s1b"],"":["s2"],"bad":"x"}');
    expect(map).toEqual({ Safety: ["s1"], Ops: ["s2", "s1b"], "": ["s2"] });
    expect(m.focusForTopic(map, " safety ")).toEqual(["s1"]);
    expect(m.focusForTopic(map, "")).toEqual(["s2"]);
    expect(m.focusForTopic(map, "Quality")).toBeNull();
    expect(m.focusForTopic(m.parseTopicMap("{oops"), "Safety")).toBeNull();
  });
});

describe("site cascade customisation floor", () => {
  it("parses with a safe default, serialises blank for the default, and gates by depth", async () => {
    const m = await import("../priorities/model");
    expect(m.parseSiteCascadeSettings("")).toEqual({ customiseLevel: "area" });
    expect(m.parseSiteCascadeSettings('{"customiseLevel":"site"}').customiseLevel).toBe("site");
    expect(m.parseSiteCascadeSettings('{"customiseLevel":"bogus"}').customiseLevel).toBe("area");
    expect(m.serializeSiteCascadeSettings({ customiseLevel: "area" })).toBe("");
    expect(m.serializeSiteCascadeSettings({ customiseLevel: "department" })).toBe('{"customiseLevel":"department"}');
    expect(m.canCustomiseAt(site, "site")).toBe(true);
    expect(m.canCustomiseAt(dept, "site")).toBe(false);
    expect(m.canCustomiseAt(dept, "department")).toBe(true);
    expect(m.canCustomiseAt(area, "department")).toBe(false);
    expect(m.canCustomiseAt(area, "area")).toBe(true);
    expect(m.canCustomiseAt(co, "site")).toBe(true);
  });
});

describe("groupPrioritiesForPicker (link picker shape)", () => {
  const P = (statement: string, company = "Co", site = "", department = "", area = "") => ({
    org: { company, site, department, area, team: "" },
    statement,
  });
  it("groups top-down along the chain and sorts statements", () => {
    const at = { company: "Co", site: "Mine", department: "Ops", area: "", team: "" };
    const groups = groupPrioritiesForPicker(
      [P("b site", "Co", "Mine"), P("z company"), P("a company"), P("dept one", "Co", "Mine", "Ops")],
      at
    );
    expect(groups.map((g) => g.label)).toEqual(["Co (company)", "Mine", "Ops"]);
    expect(groups[0].items.map((x) => x.statement)).toEqual(["a company", "z company"]);
    expect(groups[2].items.map((x) => x.statement)).toEqual(["dept one"]);
  });
  it("omits empty levels; sibling orgs never appear", () => {
    const at = { company: "Co", site: "Mine", department: "", area: "", team: "" };
    const groups = groupPrioritiesForPicker([P("other site", "Co", "Refinery")], at);
    expect(groups).toEqual([]);
  });
});

describe("period pager helpers (value drivers)", () => {
  const fy = { mode: "calendar" as const };
  const cal = { mode: "calendar" as const };
  it("prevPeriod steps back and stops at zero", () => {
    expect(prevPeriod(fy, "FY26")).toBe("FY25");
    expect(prevPeriod(cal, "2026")).toBe("2025");
    expect(prevPeriod(cal, "no number")).toBe("");
    expect(prevPeriod(cal, "0")).toBe("");
  });
  it("periodWindow spans the calendar year", () => {
    expect(periodWindow(cal, "2026")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    // an older two-digit label is read as its year
    expect(periodWindow(fy, "FY26")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodWindow(cal, "no number")).toBeNull();
  });
});

describe("pickerSections (the link picker's own-org-first, searchable shape)", () => {
  const co = { company: "Co", site: "", department: "", area: "", team: "" };
  const site = { ...co, site: "Bell Bay" };
  const dept = { ...site, department: "Casting" };
  const pri = [
    { id: "1", statement: "Zero harm", org: co },
    { id: "2", statement: "Casthouse recovery", org: site },
    { id: "3", statement: "Dross loss down", org: dept },
    { id: "4", statement: "Cycle time", org: dept },
  ];
  it("puts the initiative's own org first and the parents after, in chain order", () => {
    const r = pickerSections(pri, dept);
    expect(r.here.map((g) => [g.label, g.items.map((p) => p.id)])).toEqual([["Casting", ["4", "3"]]]);
    expect(r.above.map((g) => [g.label, g.items.map((p) => p.id)])).toEqual([["Co (company)", ["1"]], ["Bell Bay", ["2"]]]);
  });
  it("searches both sections, case-blind", () => {
    const r = pickerSections(pri, dept, "RECOV");
    expect(r.here).toEqual([]);
    expect(r.above.map((g) => g.items.map((p) => p.id))).toEqual([["2"]]);
    expect(pickerSections(pri, dept, "zzz")).toEqual({ here: [], above: [] });
  });
  it("at the company the own section is the company's", () => {
    const r = pickerSections(pri, co);
    expect(r.here.map((g) => g.label)).toEqual(["Co (company)"]);
    expect(r.above).toEqual([]);
  });
});

// issue round 2026-11-06 (#2): direct reports, the link rule, pulling
describe("direct reports, the link rule and pulling (2026-11-06)", () => {
  const owners = {
    [orgKey(co)]: [{ whoId: "ceo", who: "CEO" }],
    [orgKey(site)]: [{ whoId: "gm", who: "GM" }],
    [orgKey(dept)]: [{ whoId: "dm", who: "Dept mgr" }],
  };
  const user = (whoId: string, managerId = "") => ({ whoId, role: "user" as const, site: "", managerId });

  it("a direct report of an org's owner manages it, and what lies beneath", async () => {
    expect(canManageOrg(user("ea", "gm"), site, owners)).toBe(true);
    expect(canManageOrg(user("ea", "gm"), area, owners)).toBe(true);
    expect(canManageOrg(user("ea", "gm"), co, owners)).toBe(false);
    // a report once removed (manager is the GM, not the CEO) has no say at the company
    expect(canManageOrg(user("mark", "dm"), co, owners)).toBe(false);
    expect(canManageOrg(user("mark", "dm"), dept, owners)).toBe(true);
    // no manager known = owner-only
    expect(canManageOrg(user("ea"), site, owners)).toBe(false);
    // an empty owner id never matches an empty manager
    expect(canManageOrg(user("x", ""), dept, { [orgKey(dept)]: [{ whoId: "", who: "" }] })).toBe(false);
  });

  it("initiatives link only to priorities at an org the person manages, or adopted at one", async () => {
    const m = await import("../priorities/model");
    const coP = pr("CoP", co);
    const deptP = pr("DeptP", dept);
    const viewer = user("dm");
    expect(m.canLinkInitiative(viewer, deptP, owners, [])).toBe(true);
    expect(m.canLinkInitiative(viewer, coP, owners, [])).toBe(false);
    // adopted as-is at the department: linkable there
    expect(m.canLinkInitiative(viewer, coP, owners, [asg("a1", "CoP", dept, "accepted")])).toBe(true);
    // still pending, or customised into a child row: the parent is not linkable
    expect(m.canLinkInitiative(viewer, coP, owners, [asg("a1", "CoP", dept, "proposed")])).toBe(false);
    expect(m.canLinkInitiative(viewer, coP, owners, [asg("a1", "CoP", dept, "accepted", "Child")], [pr("Child", dept, { parentId: "CoP" })])).toBe(false);
    // read from the child itself: the record need not name it (report 15)
    expect(m.canLinkInitiative(viewer, coP, owners, [asg("a1", "CoP", dept, "accepted")], [pr("Child", dept, { parentId: "CoP" })])).toBe(false);
  });

  it("an edit keeps the links it had and refuses only the new ones", async () => {
    const m = await import("../priorities/model");
    const may = (id: string) => id === "ok";
    expect(m.refusedNewLinks(["up"], ["up", "ok"], may)).toEqual([]);
    expect(m.refusedNewLinks([], ["up", "ok"], may)).toEqual(["up"]);
    expect(m.refusedNewLinks(["up"], [], may)).toEqual([]);
  });

  it("pull candidates: active priorities above, nearest first, not peers, not held as written; one already customised stays on offer", async () => {
    const m = await import("../priorities/model");
    const otherDept = orgRef("Pechey", "Bendigo", "Warehouse");
    const all = [
      pr("CoP", co),
      pr("SiteP", site),
      pr("SiteDone", site, { status: "completed" }),
      pr("Peer", otherDept),
      pr("Own", dept),
      pr("Adopted", site),
      pr("Customised", site),
      pr("Kid", dept, { parentId: "Customised" }),
      pr("Dropped", co),
    ];
    const assignments = [asg("a1", "Adopted", dept, "accepted"), asg("a2", "Dropped", dept, "rejected"), asg("a3", "Customised", dept, "accepted", "Kid")];
    // "Customised" is offered again (report 15, 2026-12-08: a second
    // version of its own could not be made by this road), and says how
    // many the department has
    expect(m.pullCandidates(dept, all, assignments).map((p) => p.id)).toEqual(["Customised", "SiteP", "CoP", "Dropped"]);
    expect(m.versionsHere({ id: "Customised" }, dept, all)).toBe(1);
    expect(m.versionsHere({ id: "SiteP" }, dept, all)).toBe(0);
    // waiting on the department, or put on hold by it: not offered
    expect(m.pullCandidates(dept, all, [asg("a4", "SiteP", dept, "proposed"), asg("a5", "CoP", dept, "onhold")]).map((p) => p.id)).toEqual(["Adopted", "Customised", "Dropped"]);
  });

  it("an org's own versions are read from the children, and the record outlives all but the last (report 15)", async () => {
    const m = await import("../priorities/model");
    const k1 = pr("K1", dept, { parentId: "Top" });
    const k2 = pr("K2", dept, { parentId: "Top" });
    const waiting = pr("K3", dept, { parentId: "Top", status: "proposed" });
    const declined = pr("K4", dept, { parentId: "Top", status: "archived", statusReason: `${m.DECLINED_PREFIX}no` });
    const elsewhere = pr("K5", orgRef("Pechey", "Bendigo", "Warehouse"), { parentId: "Top" });
    const all = [pr("Top", site), k1, k2, waiting, declined, elsewhere];
    // taken on, at that org: a waiting or declined proposal is not a version
    expect(m.ownVersions("Top", dept, all).map((p) => p.id)).toEqual(["K1", "K2"]);
    expect(m.ownVersions("", dept, all)).toEqual([]);
    // two versions: not held as written, whichever one the record names
    expect(m.holdsAsWritten(asg("a1", "Top", dept, "accepted", "K2"), all)).toBe(false);
    expect(m.holdsAsWritten(asg("a1", "Top", dept, "accepted"), all)).toBe(false);
    expect(m.holdsAsWritten(asg("a1", "Top", dept, "accepted"), all, true)).toBe(true);
    expect(m.holdsAsWritten(asg("a1", "Top", dept, "proposed"), [pr("Top", site)])).toBe(false);
    // unlinking the one the record names: the record stays, on the other
    expect(m.recordAfterUnlink(k2, all)).toEqual({ keep: true, pointAt: "K1" });
    expect(m.recordAfterUnlink(k1, all)).toEqual({ keep: true, pointAt: "K2" });
    // …and goes with the last
    expect(m.recordAfterUnlink(k1, [pr("Top", site), k1, waiting])).toEqual({ keep: false });
  });
});

describe("a priority's short description (issue review 2026-12-02, issue 1)", () => {
  it("is one paragraph: line breaks become one space each run", async () => {
    const { oneParagraph } = await import("../priorities/model");
    expect(oneParagraph("Cut changeover time.\nOne line at a time.")).toBe("Cut changeover time. One line at a time.");
    expect(oneParagraph("a\r\n\r\n  b")).toBe("a b");
    expect(oneParagraph("a \n b")).toBe("a b");
    expect(oneParagraph("a\u2028b")).toBe("a b");
    // mid-sentence: the trailing space the person just typed stays
    expect(oneParagraph("Cut changeover ")).toBe("Cut changeover ");
    expect(oneParagraph("two  spaces")).toBe("two  spaces");
  });
  it("takes 300 characters and no more", async () => {
    const { oneParagraph, SHORT_DESCRIPTION_MAX } = await import("../priorities/model");
    expect(SHORT_DESCRIPTION_MAX).toBe(300);
    expect(oneParagraph("x".repeat(301))).toHaveLength(300);
    expect(oneParagraph("x".repeat(300))).toHaveLength(300);
    // a paste whose breaks collapse is cut AFTER they are gone
    expect(oneParagraph("x".repeat(299) + "\n\ny")).toBe("x".repeat(299) + " ");
  });
  it("counts in the label line", async () => {
    const { shortDescriptionCount } = await import("../priorities/model");
    expect(shortDescriptionCount("")).toBe("0/300");
    expect(shortDescriptionCount("x".repeat(42))).toBe("42/300");
    expect(shortDescriptionCount("x".repeat(400))).toBe("300/300");
  });
});
