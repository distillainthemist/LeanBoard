// The Problems card's rules (cards proposal 2026-12-15, piece 3, stage B):
// an organisation's order and backlog, the card's filters and marks,
// past problems, and the place on shift for an occurrence.
import { describe, expect, it } from "vitest";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { placeOfOccurrence } from "../../../shared/schema/recurrence";
import type { Initiative } from "../improvement/initiativeModel";
import { arrange, beforeFor, moveProblem, parseProblemOrder, pruneOrder, sameOrder, serializeProblemOrder, withHeld } from "../problems/order";
import { actionSettled, filtersSet, matchesSearch, mayBecomeProblem, NO_FILTERS, openActionsOf, parseFilters, parseProblem, partTally, passesFilters, pastProblems, placeMark, problemLate, problemOfAction, problemsOf, stampUpdate, teamMark, withAction, withoutAction } from "../problems/model";
import { problemsSnapshotSvg } from "../problems/problemSnapshot";

const SITE = orgRef("Co", "Weipa");
const AREA = orgRef("Co", "Weipa", "Ops", "Bake");
const RED = orgRef("Co", "Weipa", "Ops", "Bake", "Red");
const row = (id: string, p: Record<string, unknown> = {}, over: Partial<Initiative> = {}): Initiative =>
  ({
    id,
    title: `Issue ${id}`,
    description: `Issue ${id}`,
    org: { company: "Co", site: "Weipa", department: "Ops", area: "Bake" },
    status: "active",
    kind: "problem",
    roles: {},
    problem: parseProblem(JSON.stringify({ no: 1, category: "safety", pdca: "do", raisedOn: "2026-12-15", ...p })),
    ...over,
  }) as Initiative;
const item = (id: string) => ({ id });

describe("an organisation's order", () => {
  it("parses what is stored and nothing else", () => {
    const o = parseProblemOrder(JSON.stringify({ k1: { order: ["a", "b", "a", 3], backlog: ["b", "c"] }, k2: { order: [], backlog: [] }, k3: "x" }));
    // a problem in the backlog is not also in the working list
    expect(o).toEqual({ k1: { order: ["a"], backlog: ["b", "c"] } });
    expect(parseProblemOrder("not json")).toEqual({});
    expect(parseProblemOrder("")).toEqual({});
    expect(parseProblemOrder(serializeProblemOrder(o))).toEqual(o);
    expect(serializeProblemOrder({ k: { order: [], backlog: [] } })).toBe("{}");
  });

  it("arranges: the order, then what was never placed, then the backlog apart", () => {
    const items = ["a", "b", "c", "d", "e"].map(item);
    const got = arrange(items, { order: ["c", "a", "gone"], backlog: ["d"] });
    expect(got.working.map((x) => x.id)).toEqual(["c", "a", "b", "e"]);
    expect(got.backlog.map((x) => x.id)).toEqual(["d"]);
    // no order yet: as given
    expect(arrange(items, undefined).working.map((x) => x.id)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("moves a problem before another, to an end, and into and out of the backlog", () => {
    const shown = { working: ["a", "b", "c"], backlog: ["d"] };
    expect(moveProblem(shown, "c", { list: "working", before: "a" })).toEqual({ order: ["c", "a", "b"], backlog: ["d"] });
    expect(moveProblem(shown, "a", { list: "working", before: null })).toEqual({ order: ["b", "c", "a"], backlog: ["d"] });
    expect(moveProblem(shown, "b", { list: "backlog", before: "d" })).toEqual({ order: ["a", "c"], backlog: ["b", "d"] });
    expect(moveProblem(shown, "d", { list: "working", before: "b" })).toEqual({ order: ["a", "d", "b", "c"], backlog: [] });
    // dropped on itself: stays where it is, at the end of what is left
    expect(moveProblem(shown, "b", { list: "working", before: "b" }).order).toEqual(["a", "c", "b"]);
  });

  it("up, down and top are worked out over the rows as shown", () => {
    const shown = ["a", "b", "c"];
    expect(beforeFor(shown, "b", "up")).toBe("a");
    expect(beforeFor(shown, "c", "top")).toBe("a");
    expect(beforeFor(shown, "a", "down")).toBe("c"); // lands before c: after b
    expect(beforeFor(shown, "b", "down")).toBeNull(); // to the end
    expect(beforeFor(shown, "a", "up")).toBeUndefined();
    expect(beforeFor(shown, "a", "top")).toBeUndefined();
    expect(beforeFor(shown, "c", "down")).toBeUndefined();
    expect(beforeFor(shown, "x", "up")).toBeUndefined();
    // a hidden row between two shown ones does not swallow a move
    const order = { working: ["a", "hidden", "b", "c"], backlog: [] };
    expect(moveProblem(order, "b", { list: "working", before: beforeFor(["a", "b", "c"], "b", "up") ?? null }).order).toEqual(["b", "a", "hidden", "c"]);
  });

  it("shows a problem on hold in the backlog, and saves nothing to put it there", () => {
    const a = { working: [{ id: "a" }, { id: "h", hold: true }, { id: "b" }], backlog: [{ id: "c" }] };
    const shown = withHeld(a, (x: { id: string; hold?: boolean }) => x.hold === true);
    expect(shown.working.map((x) => x.id)).toEqual(["a", "b"]);
    expect(shown.backlog.map((x) => x.id)).toEqual(["c", "h"]);
    // the order itself is untouched: off hold, it is back between a and b
    expect(a.working.map((x) => x.id)).toEqual(["a", "h", "b"]);
    // nothing on hold: the very same lists
    expect(withHeld(a, () => false)).toBe(a);
  });

  it("prunes what has closed, and knows an unchanged order", () => {
    expect(pruneOrder({ order: ["a", "x", "b"], backlog: ["y", "c"] }, ["a", "b", "c"])).toEqual({ order: ["a", "b"], backlog: ["c"] });
    expect(sameOrder(undefined, { order: [], backlog: [] })).toBe(true);
    expect(sameOrder({ order: ["a"], backlog: [] }, { order: ["a"], backlog: [] })).toBe(true);
    expect(sameOrder({ order: ["a"], backlog: [] }, { order: [], backlog: ["a"] })).toBe(false);
  });
});

describe("the card's filters and marks", () => {
  const own = row("own", { raisedAt: orgKey(AREA) });
  const fromAbove = row("above", { raisedAt: orgKey(SITE), category: "quality" });
  const onShift = row("shift", { raisedAt: orgKey(RED) }); // the area's, raised on Red's shift
  const reds = row("reds", { raisedAt: orgKey(RED), team: "Red" }); // Red's own
  const all = [own, fromAbove, onShift, reds];

  it("parses filters, and knows when none is set", () => {
    expect(parseFilters(undefined)).toEqual(NO_FILTERS);
    expect(parseFilters({ categories: ["a", "a", 1], owners: "x", raisedHere: true, team: " Red " })).toEqual({ categories: ["a"], owners: [], raisedHere: true, team: "Red" });
    expect(filtersSet(NO_FILTERS)).toBe(false);
    expect(filtersSet({ ...NO_FILTERS, team: "Red" })).toBe(true);
  });

  it("the area's list: its own, with the team on shift marked; a team's own problem is not on it", () => {
    const list = problemsOf(all, AREA);
    expect(list.map((v) => v.i.id)).toEqual(["own", "above", "shift"]);
    expect(teamMark(onShift, AREA)).toBe("Red");
    expect(teamMark(own, AREA)).toBe("");
    // on the team's own list nothing is marked with the team
    expect(teamMark(reds, RED)).toBe("");
  });

  it("the team's list: its own, and what it raised on the shared board, now with its area", () => {
    const list = problemsOf(all, RED);
    expect(list.map((v) => `${v.i.id}:${v.why}`)).toEqual(["shift:raised", "reds:own"]);
    expect(placeMark(list[0], RED)).toEqual({ kind: "with", org: AREA });
    expect(placeMark(list[1], RED)).toBeNull();
  });

  it("says where a problem came from only when that is above", () => {
    const list = problemsOf(all, AREA);
    expect(placeMark(list[0], AREA)).toBeNull(); // raised here
    expect(placeMark(list[1], AREA)).toEqual({ kind: "from", org: SITE });
    expect(placeMark(list[2], AREA)).toBeNull(); // raised beneath: the team's mark says it
  });

  it("filters by category, owner, raised here and one team", () => {
    const list = problemsOf(all, AREA);
    const ids = (f: Partial<typeof NO_FILTERS>) => list.filter((v) => passesFilters(v, { ...NO_FILTERS, ...f }, AREA)).map((v) => v.i.id);
    expect(ids({})).toEqual(["own", "above", "shift"]);
    expect(ids({ categories: ["quality"] })).toEqual(["above"]);
    expect(ids({ raisedHere: true })).toEqual(["own", "shift"]);
    expect(ids({ team: "red" })).toEqual(["shift"]);
    const owned = row("owned", { raisedAt: orgKey(AREA) }, { roles: { owner: [{ whoId: "u2", who: "Priya Deol" }] } } as Partial<Initiative>);
    const v = problemsOf([owned, own], AREA);
    expect(v.filter((x) => passesFilters(x, { ...NO_FILTERS, owners: ["u2"] }, AREA)).map((x) => x.i.id)).toEqual(["owned"]);
  });
});

describe("past problems, search, late and the update stamp", () => {
  const a = row("a", { no: 3, pdca: "closed", closedOn: "2026-12-10" }, { status: "completed" } as Partial<Initiative>);
  const b = row("b", { no: 5, pdca: "closed", closedOn: "2026-12-14" }, { status: "completed" } as Partial<Initiative>);
  const open = row("open", { no: 7, due: "2026-12-10" });

  it("lists the closed ones, newest first", () => {
    expect(pastProblems([a, open, b], AREA).map((v) => v.i.id)).toEqual(["b", "a"]);
  });

  it("searches number, issue, category and owner; every word must be found", () => {
    const cats = [{ key: "safety", label: "Safety" }];
    const p = row("p", { no: 142, containment: "guard fitted" }, { title: "Conveyor trips", description: "Conveyor trips on start", roles: { owner: [{ whoId: "u2", who: "Priya Deol" }] } } as Partial<Initiative>);
    expect(matchesSearch(p, cats, "")).toBe(true);
    expect(matchesSearch(p, cats, "p-0142")).toBe(true);
    expect(matchesSearch(p, cats, "conveyor priya")).toBe(true);
    expect(matchesSearch(p, cats, "safety guard")).toBe(true);
    expect(matchesSearch(p, cats, "conveyor quality")).toBe(false);
  });

  it("late is open and past its due date", () => {
    expect(problemLate(open, "2026-12-16")).toBe(true);
    expect(problemLate(open, "2026-12-10")).toBe(false);
    expect(problemLate(a, "2026-12-16")).toBe(false);
  });

  it("stamps an update: the count and the latest line, kept short", () => {
    const p = parseProblem(JSON.stringify({ no: 1, category: "safety" }));
    expect(p?.updates).toBe(0);
    expect(p?.lastUpdate).toBeNull();
    const s = stampUpdate(p!, { text: `  Electrician   booked\nfor Thursday ${"x".repeat(300)}`, at: "2026-12-16T02:00:00Z", who: "Ben" }, 3);
    expect(s.updates).toBe(3);
    expect(s.lastUpdate?.text.startsWith("Electrician booked for Thursday")).toBe(true);
    expect(s.lastUpdate?.text.length).toBe(240);
    expect(parseProblem(JSON.stringify(s))?.lastUpdate).toEqual(s.lastUpdate);
  });
});

describe("the place on shift for an occurrence", () => {
  it("is nothing without a roster, or without a date", () => {
    expect(placeOfOccurrence("", "2026-12-16T06:00")).toEqual({ place: "", shift: "" });
    expect(placeOfOccurrence(JSON.stringify({ config: { category: "weekly", weekday: "Wed", time: "06:00" } }), "")).toEqual({ place: "", shift: "" });
    expect(placeOfOccurrence(JSON.stringify({ config: { category: "weekly", weekday: "Wed", time: "06:00" } }), "2026-12-16T06:00").place).toBe("");
    expect(placeOfOccurrence("{broken", "2026-12-16T06:00")).toEqual({ place: "", shift: "" });
  });

  it("is the roster's place for that day and shift, and turns with the rotation", () => {
    // 2D-2N-4O over four places from 5 January 2026: A works days 5–6 and
    // nights 7–8; each next place follows two days behind
    const blob = JSON.stringify({ config: { category: "shiftly", rosterPattern: "2D-2N-4O", crewList: "Curtis,Quion,Keppel,Heron", baseStartDate: "2026-01-05", dayStart: "06:00", nightStart: "18:00" } });
    const seen = new Set<string>();
    const turn: string[] = [];
    for (let d = 5; d <= 12; d++) {
      const got = placeOfOccurrence(blob, `2026-01-${String(d).padStart(2, "0")}T06:00`);
      expect(got.shift).toBe("day");
      expect(["Curtis", "Quion", "Keppel", "Heron"]).toContain(got.place);
      seen.add(got.place);
      turn.push(got.place);
    }
    // every place takes its turn on days within one eight-day cycle, two days each
    expect(seen.size).toBe(4);
    expect(turn[0]).toBe(turn[1]);
    expect(turn[0]).not.toBe(turn[2]);
    // the same day's night shift is another place's
    const night = placeOfOccurrence(blob, "2026-01-07T18:00");
    expect(night.shift).toBe("night");
    expect(night.place).not.toBe(placeOfOccurrence(blob, "2026-01-07T06:00").place);
  });
});

describe("the card's picture", () => {
  const svg = problemsSnapshotSvg({
    org: "Bake",
    open: 3,
    late: 1,
    backlog: 1,
    rows: [
      { no: "P-0001", issue: "Conveyor 3 trips on start <again> & again", who: "Priya Deol", due: "22 Dec", pdca: "do", late: false },
      { no: "P-0002", issue: "Dust at the transfer point", who: "", due: "", pdca: "plan", late: true },
    ],
  });

  it("is one well-formed svg, with nothing raw in it", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain("&lt;again&gt; &amp; again");
    expect(svg).not.toMatch(/<again>/);
    expect(svg).toContain("P-0001");
    expect(svg).toContain("3 open");
    expect(svg).toContain("1 late");
  });

  it("says so when there are none", () => {
    expect(problemsSnapshotSvg({ org: "Bake", open: 0, late: 0, backlog: 0, rows: [] })).toContain("No open problems");
  });
});

describe("the actions under a problem", () => {
  const refs = parseProblem(JSON.stringify({ no: 1, category: "safety", actions: [{ id: "a1", under: "containment" }, { id: "a2", under: "containment" }, { id: "a3", under: "countermeasure" }, { id: "a1", under: "countermeasure" }, { id: "", under: "containment" }, { id: "a4" }] }))!.actions;
  const byId = new Map([
    ["a1", { id: "a1", status: "done" }],
    ["a2", { id: "a2", status: "open" }],
    ["a3", { id: "a3", status: "verify" }],
    // a4 could not be read: gone, or not the viewer's to see
  ]);

  it("are parsed once each, and a part not named is containment", () => {
    expect(refs).toEqual([
      { id: "a1", under: "containment" },
      { id: "a2", under: "containment" },
      { id: "a3", under: "countermeasure" },
      { id: "a4", under: "containment" },
    ]);
    expect(parseProblem(JSON.stringify({ no: 1 }))!.actions).toEqual([]);
  });

  it("are counted by part, over those that could be read", () => {
    expect(partTally(refs, "containment", byId)).toEqual({ done: 1, of: 2, text: "1 of 2 done" });
    // awaiting endorsement is done, for the count
    expect(partTally(refs, "countermeasure", byId).text).toBe("1 of 1 done");
    expect(partTally([], "containment", byId).text).toBe("");
    expect(partTally(refs, "containment", new Map()).text).toBe("");
  });

  it("settled is done, awaiting endorsement or cancelled; the open ones are what closing asks about", () => {
    expect(["done", "verify", "cancelled"].every((status) => actionSettled({ id: "x", status }))).toBe(true);
    expect(actionSettled({ id: "x", status: "open" })).toBe(false);
    expect(openActionsOf(refs, byId).map((a) => a.id)).toEqual(["a2"]);
  });

  it("move between the parts, and come off, without a second copy", () => {
    expect(withAction(refs, "a2", "countermeasure").filter((r) => r.id === "a2")).toEqual([{ id: "a2", under: "countermeasure" }]);
    expect(withAction(refs, "new", "containment").at(-1)).toEqual({ id: "new", under: "containment" });
    expect(withoutAction(refs, "a1").some((r) => r.id === "a1")).toBe(false);
  });

  it("an action is under one problem at most, found from the problems", () => {
    const p1 = row("p1", { actions: [{ id: "a1", under: "containment" }] });
    const p2 = row("p2", { actions: [{ id: "a9", under: "countermeasure" }] });
    expect(problemOfAction([p1, p2], "a9")?.id).toBe("p2");
    expect(problemOfAction([p1, p2], "zz")).toBeNull();
  });

  it("an action may be made a problem from a meeting's card or from no board, never from something larger", () => {
    expect(mayBecomeProblem({ instanceId: "m-area:ab1", status: "open" })).toBe(true);
    expect(mayBecomeProblem({ instanceId: "m-area:board", status: "open" })).toBe(true);
    expect(mayBecomeProblem({ instanceId: "hub:u1", status: "open" })).toBe(true);
    expect(mayBecomeProblem({ instanceId: "m-area:ab1", status: "done" })).toBe(true); // done, and it still was not resolved
    expect(mayBecomeProblem({ instanceId: "init-in1:c1", status: "open" })).toBe(false);
    expect(mayBecomeProblem({ instanceId: "improvement:in1", status: "open" })).toBe(false);
    expect(mayBecomeProblem({ instanceId: "priority:p1@abcd1234", status: "open" })).toBe(false);
    expect(mayBecomeProblem({ instanceId: "m-area:ab1", initiativeId: "in1", status: "open" })).toBe(false);
    expect(mayBecomeProblem({ instanceId: "m-area:ab1", status: "cancelled" })).toBe(false);
  });
});
