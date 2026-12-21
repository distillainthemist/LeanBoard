// The admin table (issue review 2026-12-21, issues 2 and 11): what one
// year lists, how it is narrowed, ordered and counted.

import { describe, expect, it } from "vitest";
import { AdminAction, buildAdminTable, closeWords, filterAdminTable, initiativeInYear, NO_FILTER, orgChoices, orgLine, priorityInYear, rolesLine, sortAdminTable, tallyWords } from "../admin/adminModel";
import type { Initiative } from "../improvement/initiativeModel";
import type { Priority } from "../priorities/model";

const org = (site: string, department = "", area = "") => ({ company: "PacOps", site, department, area, team: "" });
const pri = (id: string, statement: string, over: Partial<Priority> = {}): Priority =>
  ({ id, statement, shortDescription: "", org: org("Weipa"), pillarId: "s1", ownerId: "u1", ownerName: "Ann", period: "2026", toPeriod: "", plannedEnd: "", status: "active", statusReason: "", parentId: "", primaryInitiativeId: "", order: 1, notes: "", objectives: [], placements: [], ...over }) as Priority;
const init = (id: string, title: string, links: string[], over: Partial<Initiative> = {}): Initiative =>
  ({ id, title, org: org("Weipa", "Mine"), alsoOrgs: [], status: "active", period: "2026", toPeriod: "", boardId: `init-${id}`, roles: { owner: [{ whoId: "u2", who: "Bob" }] }, priorities: links.map((priorityId, k) => ({ priorityId, primary: k === 0 })), ...over }) as Initiative;
const act = (id: string, state: AdminAction["state"], due = ""): AdminAction => ({ id, what: id, who: "Bob", due, state, late: false, hold: false });
const pillarOf = (p: Priority) => ({ id: p.pillarId, name: p.pillarId === "s1" ? "Safety" : "Cost" });

describe("what belongs to a year", () => {
  it("a priority begun in or before it and still open; a completed one that ended in or after it", () => {
    expect(priorityInYear({ period: "2026", toPeriod: "", status: "active" }, "2026")).toBe(true);
    expect(priorityInYear({ period: "2025", toPeriod: "", status: "active" }, "2026")).toBe(true);
    expect(priorityInYear({ period: "2027", toPeriod: "", status: "active" }, "2026")).toBe(false);
    expect(priorityInYear({ period: "2024", toPeriod: "2025", status: "completed" }, "2026")).toBe(false);
    expect(priorityInYear({ period: "2024", toPeriod: "2026", status: "completed" }, "2026")).toBe(true);
    expect(priorityInYear({ period: "2026", toPeriod: "", status: "proposed" }, "2026")).toBe(true);
  });
  it("never an archived or retired priority, nor an archived initiative", () => {
    expect(priorityInYear({ period: "2026", toPeriod: "2026", status: "archived" }, "2026")).toBe(false);
    expect(priorityInYear({ period: "2026", toPeriod: "", status: "retired" }, "2026")).toBe(false);
    expect(initiativeInYear({ period: "2026", toPeriod: "", status: "archived" }, "2026")).toBe(false);
  });
  it("an initiative from its start year on, and a completed one until the year it closed", () => {
    expect(initiativeInYear({ period: "2025", toPeriod: "", status: "active" }, "2026")).toBe(true);
    expect(initiativeInYear({ period: "2027", toPeriod: "", status: "active" }, "2026")).toBe(false);
    expect(initiativeInYear({ period: "2025", toPeriod: "2025", status: "completed" }, "2026")).toBe(false);
    expect(initiativeInYear({ period: "2025", toPeriod: "2026", status: "completed" }, "2026")).toBe(true);
  });
});

const priorities = [pri("p1", "Zero harm"), pri("p2", "Cut cost", { pillarId: "s2", ownerName: "Cara", org: org("Weipa", "Mine") }), pri("p3", "Next year's", { period: "2027" })];
const initiatives = [init("i1", "Crane audit", ["p1"]), init("i2", "Haul roads", ["p1", "p2"], { org: org("Weipa", "Port") }), init("i3", "Loose end", []), init("i4", "Linked to next year", ["p3"]), init("i5", "Archived", ["p1"], { status: "archived" })];
const actionsOf = (i: Initiative): AdminAction[] => (i.id === "i1" ? [act("a-done", "done"), act("a-late", "open", "2026-01-05"), act("a-soon", "open", "2026-12-30")] : i.id === "i2" ? [act("b-done", "done")] : []);
const table = buildAdminTable({ year: "2026", priorities, initiatives, actionsOf, pillarOf });

describe("the year's table", () => {
  it("lists each priority of the year with its initiatives; one linked to two shows under both", () => {
    expect(table.priorities.map((r) => r.priority.id)).toEqual(["p1", "p2"]);
    expect(table.priorities[0].initiatives.map((r) => r.initiative.id)).toEqual(["i1", "i2"]);
    expect(table.priorities[1].initiatives.map((r) => r.initiative.id)).toEqual(["i2"]);
    expect(table.priorities[0].pillarName).toBe("Safety");
  });
  it("puts initiatives linked to no listed priority at the end: none at all, or one outside the year", () => {
    expect(table.unlinked.map((r) => r.initiative.id)).toEqual(["i3", "i4"]);
  });
  it("counts an initiative's open actions and lists them first, soonest due first", () => {
    const i1 = table.priorities[0].initiatives[0];
    expect(i1.openActions).toBe(2);
    expect(i1.actions.map((a) => a.id)).toEqual(["a-late", "a-soon", "a-done"]);
    expect(table.priorities[0].initiatives[1].openActions).toBe(0);
  });
  it("says what it holds", () => {
    expect(tallyWords(table)).toBe("2 priorities · 4 initiatives · 2 with no priority");
  });
});

describe("narrowing the table", () => {
  const roles = (i: Initiative) => rolesLine(i.roles, (k) => k);
  it("nothing chosen is the whole table", () => {
    expect(filterAdminTable(table, NO_FILTER, roles)).toEqual(table);
  });
  it("words find a priority by its statement or owner, and keep its initiatives", () => {
    const got = filterAdminTable(table, { ...NO_FILTER, typed: "cara" }, roles);
    expect(got.priorities.map((r) => r.priority.id)).toEqual(["p2"]);
    expect(got.priorities[0].initiatives.map((r) => r.initiative.id)).toEqual(["i2"]);
  });
  it("words find an initiative, and show it under its priority alone", () => {
    const got = filterAdminTable(table, { ...NO_FILTER, typed: "crane" }, roles);
    expect(got.priorities.map((r) => r.priority.id)).toEqual(["p1"]);
    expect(got.priorities[0].initiatives.map((r) => r.initiative.id)).toEqual(["i1"]);
    expect(got.unlinked).toEqual([]);
  });
  it("an organisation keeps what stands there", () => {
    const got = filterAdminTable(table, { ...NO_FILTER, org: "Weipa · Port" }, roles);
    expect(got.priorities.flatMap((r) => r.initiatives.map((x) => x.initiative.id))).toEqual(["i2", "i2"]);
  });
  it("a sub-pillar keeps its priorities and drops the unlinked group", () => {
    const got = filterAdminTable(table, { ...NO_FILTER, pillarId: "s2" }, roles);
    expect(got.priorities.map((r) => r.priority.id)).toEqual(["p2"]);
    expect(got.unlinked).toEqual([]);
  });
  it("'no open actions' keeps only such initiatives, and the priorities that have one", () => {
    const got = filterAdminTable(table, { ...NO_FILTER, noOpenActions: true }, roles);
    expect(got.priorities.map((r) => [r.priority.id, r.initiatives.map((x) => x.initiative.id)])).toEqual([
      ["p1", ["i2"]],
      ["p2", ["i2"]],
    ]);
    expect(got.unlinked.map((r) => r.initiative.id)).toEqual(["i3", "i4"]);
  });
});

describe("the order", () => {
  it("is by the chosen column, both ways, the initiatives under each by the same where they have it", () => {
    expect(sortAdminTable(table, { key: "title", dir: 1 }).priorities.map((r) => r.priority.statement)).toEqual(["Cut cost", "Zero harm"]);
    expect(sortAdminTable(table, { key: "title", dir: -1 }).priorities.map((r) => r.priority.statement)).toEqual(["Zero harm", "Cut cost"]);
    expect(sortAdminTable(table, { key: "count", dir: -1 }).priorities.map((r) => r.priority.id)).toEqual(["p1", "p2"]);
    expect(sortAdminTable(table, { key: "count", dir: -1 }).priorities[0].initiatives.map((r) => r.initiative.id)).toEqual(["i1", "i2"]);
    expect(sortAdminTable(table, { key: "owner", dir: 1 }).priorities.map((r) => r.priority.ownerName)).toEqual(["Ann", "Cara"]);
  });
  it("is the table's own when none is chosen", () => {
    expect(sortAdminTable(table, null)).toBe(table);
  });
});

describe("the words", () => {
  it("write an organisation, and an initiative's people, as one line", () => {
    expect(orgLine(org("Weipa", "Mine", "Pit 2"))).toBe("Weipa · Mine · Pit 2");
    expect(orgLine({ company: "PacOps", site: "", department: "", area: "" })).toBe("PacOps");
    expect(rolesLine({ owner: [{ whoId: "u1", who: "Ann" }], sponsor: [], team: [{ whoId: "u2", who: "Bob" }, { whoId: "u3", who: "Cy" }] }, (k) => k[0].toUpperCase() + k.slice(1))).toBe("Owner: Ann · Team: Bob, Cy");
  });
  it("offer the organisations that rows stand at", () => {
    expect(orgChoices(table)).toEqual(["Weipa", "Weipa · Mine", "Weipa · Port"]);
  });
  it("say what closing an initiative does, with its open actions counted", () => {
    expect(closeWords("Crane audit", 2).note).toContain("its 2 open actions are closed with it");
    expect(closeWords("Crane audit", 1).note).toContain("its one open action is closed with it");
    expect(closeWords("Crane audit", 0).note).toContain("It has no open action.");
  });
});

// The table is a second SURFACE, never a second rule: it must reach the
// stores only through the editors and saves that already exist.
import tableSrc from "../admin/adminTable.ts?raw";
import lifecycleSrc from "../priorities/lifecycle.ts?raw";
import screenSrc from "../priorities/prioritiesScreen.ts?raw";

describe("the admin table has no write of its own", () => {
  it("changes a priority by the popup's own fields and the one save", () => {
    expect(tableSrc).toContain("mountPriorityFields(");
    expect(tableSrc).toContain("applyPriorityFields(");
    expect(tableSrc).not.toContain("savePriority(");
    // …and the popup's Details saves through the same function
    expect(lifecycleSrc.match(/applyPriorityFields\(/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("changes an initiative by the one form", () => {
    expect(tableSrc).toContain("openEditDetails(");
  });
  it("moves actions by the action dialog's own link, and archives by each thing's own archive", () => {
    expect(tableSrc).toContain("applyLink(");
    expect(tableSrc).toContain("closePriority(");
    expect(tableSrc).toContain("openInitiativeRowMenu(");
  });
  it("closes an initiative's open actions before it is completed", () => {
    const at = tableSrc.indexOf("closeOpenActionsOf(i)");
    expect(at).toBeGreaterThan(0);
    expect(tableSrc.indexOf('i.status = "completed"')).toBeGreaterThan(at);
  });
  it("stays over the screen when the screen repaints under it", () => {
    expect(screenSrc).toContain('c.classList.contains("app-adm")');
  });
});
