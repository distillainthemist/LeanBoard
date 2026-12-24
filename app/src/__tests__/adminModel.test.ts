// The admin table (issue review 2026-12-21, issues 2 and 11): what one
// year lists, how it is narrowed, ordered and counted.

import { describe, expect, it } from "vitest";
import {
  actionInState,
  AdminAction,
  buildAdminTable,
  closable,
  closedWords,
  closeSetWords,
  closeWords,
  continuedCopy,
  continuedInComment,
  filterAdminTable,
  initiativeInYear,
  initiativeSub,
  NO_FILTER,
  orgChoices,
  orgLine,
  priorityInYear,
  rolesLine,
  sortAdminTable,
  tallyWords,
  tickedWords,
} from "../admin/adminModel";
import { newAction } from "../../../shared/schema/actions";
import table_src from "../admin/adminTable.ts?raw";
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
    const got = filterAdminTable(table, { ...NO_FILTER, actions: "noOpen" }, roles);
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

// ---- issue review 2026-12-24 -------------------------------------------------

describe("the Actions filter (issue 15)", () => {
  const roles = (i: Initiative) => rolesLine(i.roles, (k) => k);
  const a = (id: string, over: Partial<AdminAction>): AdminAction => ({ id, what: id, who: "Bob", due: "", state: "open", late: false, hold: false, ...over });
  const inits = [init("j1", "Crane audit", ["p1"]), init("j2", "Haul roads", ["p1"]), init("j3", "Quiet one", ["p1"]), init("j4", "All done", [])];
  const acts: Record<string, AdminAction[]> = {
    j1: [a("fix guard", { late: true, due: "2026-01-05", who: "Dana Field" }), a("order parts", { who: "Bob" }), a("old job", { state: "done" })],
    j2: [a("paused", { hold: true, who: "Dana Field", due: "2026-03-01" }), a("grade road", { who: "Cara", due: "2026-02-01" })],
    j3: [],
    j4: [a("finished", { state: "done" })],
  };
  const t = buildAdminTable({ year: "2026", priorities: [pri("p1", "Zero harm")], initiatives: inits, actionsOf: (i) => acts[i.id] ?? [], pillarOf });
  const listed = (got: ReturnType<typeof filterAdminTable>) => [...got.priorities.flatMap((r) => r.initiatives), ...got.unlinked].map((r) => [r.initiative.id, r.shown?.map((x) => x.id) ?? "all"]);

  it("words an action's state as the table does: late and on hold are open", () => {
    expect(actionInState(a("x", { late: true }), "open")).toBe(true);
    expect(actionInState(a("x", { hold: true }), "open")).toBe(true);
    expect(actionInState(a("x", { hold: true }), "late")).toBe(false);
    expect(actionInState(a("x", { state: "done" }), "open")).toBe(false);
    expect(actionInState(a("x", { state: "cancelled" }), "done")).toBe(false);
  });
  it("a state keeps the initiatives that have such an action, and lists only those actions", () => {
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "late" }, roles))).toEqual([["j1", ["fix guard"]]]);
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "hold" }, roles))).toEqual([["j2", ["paused"]]]);
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "done" }, roles))).toEqual([
      ["j1", ["old job"]],
      ["j4", ["finished"]],
    ]);
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "open" }, roles))).toEqual([
      ["j1", ["fix guard", "order parts"]],
      ["j2", ["grade road", "paused"]],
    ]);
  });
  it("the count is still read from every action: a filter never changes it", () => {
    const got = filterAdminTable(t, { ...NO_FILTER, actions: "late" }, roles);
    const j1 = got.priorities[0].initiatives[0];
    expect(j1.openActions).toBe(2);
    expect(j1.actions.length).toBe(3);
  });
  it("'no open actions' and 'no actions' ask about the initiative, and list all it has", () => {
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "noOpen" }, roles))).toEqual([
      ["j3", "all"],
      ["j4", "all"],
    ]);
    expect(listed(filterAdminTable(t, { ...NO_FILTER, actions: "none" }, roles))).toEqual([["j3", "all"]]);
  });
  it("a priority with no such initiative goes", () => {
    const two = buildAdminTable({ year: "2026", priorities: [pri("p1", "Zero harm"), pri("p2", "Cut cost")], initiatives: inits, actionsOf: (i) => acts[i.id] ?? [], pillarOf });
    expect(filterAdminTable(two, { ...NO_FILTER, actions: "late" }, roles).priorities.map((r) => r.priority.id)).toEqual(["p1"]);
  });
  it("typed words find an action by what it is and by who holds it, and list what they found", () => {
    expect(listed(filterAdminTable(t, { ...NO_FILTER, typed: "dana" }, roles))).toEqual([
      ["j1", ["fix guard"]],
      ["j2", ["paused"]],
    ]);
    expect(listed(filterAdminTable(t, { ...NO_FILTER, typed: "grade road" }, roles))).toEqual([["j2", ["grade road"]]]);
  });
  it("a person's name with a state: that person's actions in that state", () => {
    expect(listed(filterAdminTable(t, { ...NO_FILTER, typed: "dana", actions: "late" }, roles))).toEqual([["j1", ["fix guard"]]]);
  });
  it("words that find the initiative alone leave its list as it was", () => {
    expect(listed(filterAdminTable(t, { ...NO_FILTER, typed: "quiet" }, roles))).toEqual([["j3", "all"]]);
    // the initiative by its title, narrowed by the state
    expect(listed(filterAdminTable(t, { ...NO_FILTER, typed: "crane", actions: "open" }, roles))).toEqual([["j1", ["fix guard", "order parts"]]]);
  });
  it("a priority the words find keeps its initiatives, and shows what they found in one", () => {
    const got = filterAdminTable(t, { ...NO_FILTER, typed: "zero" }, roles);
    expect(listed(got).slice(0, 3)).toEqual([
      ["j1", "all"],
      ["j2", "all"],
      ["j3", "all"],
    ]);
  });
  it("under the People heading an initiative's actions stand by who holds them", () => {
    const got = sortAdminTable(t, { key: "owner", dir: 1 });
    expect(got.priorities[0].initiatives.find((r) => r.initiative.id === "j1")!.actions.map((x) => x.who)).toEqual(["Bob", "Bob", "Dana Field"]);
    const filtered = sortAdminTable(filterAdminTable(t, { ...NO_FILTER, actions: "open" }, roles), { key: "owner", dir: -1 });
    expect(filtered.priorities[0].initiatives.find((r) => r.initiative.id === "j1")!.shown!.map((x) => x.who)).toEqual(["Dana Field", "Bob"]);
    // any other heading leaves them open first, then by due date
    expect(sortAdminTable(t, { key: "title", dir: 1 }).priorities[0].initiatives.find((r) => r.initiative.id === "j1")!.actions.map((x) => x.id)).toEqual(["fix guard", "order parts", "old job"]);
  });
});

describe("a ticked set of actions (issues 16, 4 and 6)", () => {
  const by = { whoId: "admin", who: "Sam Admin" };
  it("the button says what is ticked, in full", () => {
    expect(tickedWords(1)).toBe("1 action ticked ▾");
    expect(tickedWords(3)).toBe("3 actions ticked ▾");
    expect(tickedWords(3)).not.toContain("…");
  });
  it("only an action that reads Open can be closed or copied", () => {
    expect(closable({ status: "open" })).toBe(true);
    expect(closable({ status: "done" })).toBe(false);
    expect(closable({ status: "verify" })).toBe(false);
    expect(closable({ status: "cancelled" })).toBe(false);
  });
  it("the question names the count and what is left alone", () => {
    expect(closeSetWords(4, 0).title).toBe("Close these 4 actions?");
    expect(closeSetWords(4, 0).confirmLabel).toBe("Close 4 actions");
    expect(closeSetWords(1, 0).title).toBe("Close this action?");
    expect(closeSetWords(2, 1).note).toContain("One is already done or cancelled and is left as it is.");
    expect(closeSetWords(2, 3).note).toContain("3 are already done or cancelled and are left as they are.");
  });
  it("what was done is said afterwards", () => {
    expect(closedWords(4, 0)).toBe("4 actions closed.");
    expect(closedWords(2, 1, "Haul roads 2027")).toBe("2 actions closed and copied to “Haul roads 2027”. 1 already done or cancelled: untouched.");
  });
  it("an initiative's second line carries the year it starts", () => {
    expect(initiativeSub({ org: org("Weipa", "Mine"), period: "2027" })).toBe("Weipa · Mine · 2027");
  });

  const src = () => {
    const a = newAction({ source: "initiative", sourceId: "i1", hint: "" });
    a.issue = "Guard missing";
    a.description = "Fit the guard";
    a.assignees = [
      { whoId: "u1", who: "Ann", done: true, doneAt: "2026-11-01T00:00:00.000Z" },
      { whoId: "u2", who: "Bob", done: false },
    ];
    a.supporters = [{ whoId: "u3", who: "Cara" }] as never;
    a.start = "2026-10-01";
    a.due = "2026-12-20";
    a.pdca = "do";
    a.confidential = true;
    a.createdBy = "u9";
    a.escalated = true;
    a.initiativeId = "i1";
    a.comments = [{ whoId: "u2", who: "Bob", when: "2026-11-02", text: "Parts ordered", id: "c-1", at: "2026-11-02T03:00:00.000Z", told: { how: "teams", to: ["u1"] } as never }];
    a.history = [{ at: "2026-11-03", by: "u1", from: "2026-11-30", to: "2026-12-20" } as never];
    return a;
  };
  it("the copy is the action as a person reads it, with every part as it stands", () => {
    const from = { title: "Guarding", period: "2026" };
    const copy = continuedCopy(src(), by, from, "2026-12-24", "2026-12-24T01:00:00.000Z");
    const o = src();
    expect(copy.id).not.toBe(o.id);
    expect([copy.issue, copy.description, copy.start, copy.due, copy.pdca, copy.confidential, copy.createdBy]).toEqual(["Guard missing", "Fit the guard", "2026-10-01", "2026-12-20", "do", true, "u9"]);
    // in Do, so in progress: the one rule that levels status with PDCA
    expect(copy.status).toBe("in-progress");
    expect(closable(copy)).toBe(true);
    expect(copy.assignees).toEqual(o.assignees);
    expect(copy.supporters?.map((x) => x.who)).toEqual(["Cara"]);
  });
  it("it carries every comment with its author and day, then says where it came from", () => {
    const copy = continuedCopy(src(), by, { title: "Guarding", period: "2026" }, "2026-12-24", "2026-12-24T01:00:00.000Z");
    expect(copy.comments.map((c) => [c.who, c.when, c.text])).toEqual([
      ["Bob", "2026-11-02", "Parts ordered"],
      ["Sam Admin", "2026-12-24", "Continued from “Guarding” (2026)."],
    ]);
    // a comment's id is its own action's, and who was told stays behind
    expect(copy.comments[0].id).not.toBe("c-1");
    expect(copy.comments[0].told).toBeUndefined();
    expect(copy.comments[0].at).toBe("2026-11-02T03:00:00.000Z");
  });
  it("the reschedule history and the escalation stay on the original, which is not changed", () => {
    const o = src();
    const copy = continuedCopy(o, by, null, "2026-12-24", "2026-12-24T01:00:00.000Z");
    expect(copy.history).toBeUndefined();
    expect(copy.escalated).toBe(false);
    expect(o.comments.length).toBe(1);
    expect(o.comments[0].told).toBeDefined();
    expect(o.assignees[0].done).toBe(true);
    expect(copy.comments[1].text).toBe("Continued from an earlier action.");
  });
  it("the original's comment names where the work goes on", () => {
    const c = continuedInComment(by, { title: "Guarding", period: "2027" }, "2026-12-24", "2026-12-24T01:00:00.000Z");
    expect([c.who, c.whoId, c.when, c.text]).toEqual(["Sam Admin", "admin", "2026-12-24", "Closed here. Continued in “Guarding” (2027)."]);
    expect(c.id).toBeTruthy();
  });
});

describe("the table has no write of its own (2026-12-24)", () => {
  it("a ticked set is closed by the store and copied by the one link, the copy first", () => {
    expect(table_src).toContain("closeActionsById");
    expect(table_src).toContain("applyLink(copy, targetOf(to), d.viewer.whoId)");
    expect(table_src.indexOf("await upsertActions(copies)")).toBeGreaterThan(0);
    expect(table_src.indexOf("await upsertActions(copies)")).toBeLessThan(table_src.indexOf("const closed = await closeActionsById(\n          openOnes"));
    expect(table_src).not.toContain("upsertWhere");
    expect(table_src).not.toContain("Service.");
  });
  it("the ticked set's button opens the shared menu, and its words are the model's", () => {
    expect(table_src).toContain("moveBtn.textContent = tickedWords(ticked.size)");
    expect(table_src).toContain('{ label: "Move to another initiative…", run: moveTicked }');
    expect(table_src).toContain('{ label: "Close and copy to another initiative…", run: closeAndCopyTicked }');
    expect(table_src).toContain('{ label: "Close", run: () => void closeTicked() }');
  });
});
