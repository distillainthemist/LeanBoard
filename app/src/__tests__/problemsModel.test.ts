// A problem's model (cards proposal 2026-12-15, piece 3).
import { describe, expect, it } from "vitest";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import type { Initiative } from "../improvement/initiativeModel";
import {
  beganAsProblem,
  categoriesOnOffer,
  startingCategory,
  categoryKey,
  categoryLabel,
  isProblem,
  nextProblemNo,
  parseCategories,
  parseProblem,
  problemErrors,
  problemNo,
  problemOpen,
  problemOrg,
  problemsOf,
  raisedOrg,
  serializeProblem,
  STARTER_CATEGORIES,
  titleOfIssue,
} from "../problems/model";

const TEAM = orgRef("Co", "Weipa", "Ops", "Bake", "Red");
const AREA = orgRef("Co", "Weipa", "Ops", "Bake");
const row = (id: string, over: Partial<Initiative> = {}, p: Record<string, unknown> = {}): Initiative =>
  ({
    id,
    title: id,
    org: { company: "Co", site: "Weipa", department: "Ops", area: "Bake" },
    status: "active",
    kind: "problem",
    problem: parseProblem(JSON.stringify({ no: 1, category: "safety", pdca: "do", raisedOn: "2026-12-15", ...p })),
    ...over,
  }) as Initiative;

describe("a problem's own fields", () => {
  it("round-trip, with safe values for anything missing or wrong", () => {
    const p = parseProblem(JSON.stringify({ no: 142, category: "quality", containment: "line stopped", due: "2026-12-20T00:00", pdca: "nonsense", raisedBy: { whoId: "u1", who: "Ann" }, team: "Red" }))!;
    expect(p).toMatchObject({ no: 142, category: "quality", containment: "line stopped", countermeasure: "", due: "2026-12-20", pdca: "plan", raisedBy: { whoId: "u1", who: "Ann" }, team: "Red", closedOn: "", madeInitiativeOn: "" });
    expect(parseProblem(serializeProblem(p))).toEqual(p);
  });
  it("a row with none is not a problem, and bad text never throws", () => {
    expect(parseProblem("")).toBeNull();
    expect(parseProblem(null)).toBeNull();
    expect(parseProblem("{not json")).toBeNull();
    expect(parseProblem("[]")).toBeNull();
  });
  it("its number reads P-0142, and the next at a site is its highest plus one", () => {
    expect(problemNo(142)).toBe("P-0142");
    expect(problemNo(0)).toBe("");
    const all = [row("a", {}, { no: 7 }), row("b", {}, { no: 3 }), row("c", { org: { company: "Co", site: "Gove", department: "", area: "" } }, { no: 90 })];
    expect(nextProblemNo(all, "Weipa")).toBe(8);
    expect(nextProblemNo(all, "Gove")).toBe(91);
    expect(nextProblemNo(all, "Elsewhere")).toBe(1);
  });
  it("the row's title is the issue's first line, kept short", () => {
    expect(titleOfIssue("  Conveyor trips on start\nsecond line ")).toBe("Conveyor trips on start");
    expect(titleOfIssue("x".repeat(200)).length).toBe(120);
  });
  it("issue and category are required", () => {
    expect(problemErrors({ issue: " ", category: "" })).toHaveLength(2);
    expect(problemErrors({ issue: "Trips", category: "safety" })).toEqual([]);
  });
});

describe("a problem, and what it becomes", () => {
  it("is a problem until it is made an initiative, and began as one for good", () => {
    const p = row("a");
    const made = row("b", { kind: undefined }, { madeInitiativeOn: "2026-12-16" });
    const never = { id: "c", status: "active" } as Initiative;
    expect([isProblem(p), isProblem(made), isProblem(never)]).toEqual([true, false, false]);
    expect([beganAsProblem(p), beganAsProblem(made), beganAsProblem(never)]).toEqual([true, true, false]);
  });
  it("open: a problem not closed; an initiative it became, while that is active", () => {
    expect(problemOpen(row("a"))).toBe(true);
    expect(problemOpen(row("a", {}, { pdca: "closed" }))).toBe(false);
    expect(problemOpen(row("a", {}, { pdca: "hold" }))).toBe(true);
    expect(problemOpen(row("b", { kind: undefined, status: "active" }, { pdca: "closed" }))).toBe(true); // the initiative decides now
    expect(problemOpen(row("b", { kind: undefined, status: "completed" }))).toBe(false);
  });
});

describe("whose list a problem is on", () => {
  const teams = row("t", {}, { team: "Red", raisedAt: orgKey(TEAM) });
  const areas = row("a");
  // a team's problem made an initiative: owned by the area, raised by the team
  const grown = row("g", { kind: undefined }, { team: "", raisedAt: orgKey(TEAM), madeInitiativeOn: "2026-12-16" });
  const all = [teams, areas, grown, { id: "x", org: { company: "Co", site: "Weipa", department: "Ops", area: "Bake" } } as Initiative];

  it("its owner goes down to its team; where it was raised is kept apart", () => {
    expect(orgKey(problemOrg(teams))).toBe(orgKey(TEAM));
    expect(orgKey(problemOrg(areas))).toBe(orgKey(AREA));
    expect(orgKey(problemOrg(grown))).toBe(orgKey(AREA));
    expect(orgKey(raisedOrg(grown))).toBe(orgKey(TEAM));
    expect(orgKey(raisedOrg(areas))).toBe(orgKey(AREA)); // never recorded: its owner
  });
  it("a team's list: what it owns, and what it raised that is now its area's", () => {
    expect(problemsOf(all, TEAM).map((v) => `${v.i.id}:${v.why}`)).toEqual(["t:own", "g:raised"]);
  });
  it("an area's list: its own — not its teams' (those reach it by a flag), and never an initiative that was no problem", () => {
    expect(problemsOf(all, AREA).map((v) => `${v.i.id}:${v.why}`)).toEqual(["a:own", "g:own"]);
  });
});

describe("the company's categories", () => {
  it("are read safely, each key once", () => {
    expect(parseCategories([{ key: "a", label: "A" }, { key: "a", label: "Again" }, { key: "", label: "x" }, { key: "b", label: "B", retired: true }, 5])).toEqual([{ key: "a", label: "A" }, { key: "b", label: "B", retired: true }]);
    expect(parseCategories("nope")).toEqual([]);
  });
  it("a retired one is not offered — except to the problem that carries it", () => {
    const all = [{ key: "a", label: "A" }, { key: "b", label: "B", retired: true }];
    expect(categoriesOnOffer(all, "").map((c) => c.key)).toEqual(["a"]);
    expect(categoriesOnOffer(all, "b").map((c) => c.key)).toEqual(["a", "b"]);
    expect(categoryLabel(all, "b")).toBe("B");
    expect(categoryLabel(all, "gone")).toBe("gone");
  });
  // issue review 2026-12-22, issue 2: a card set to some categories
  it("from a card that shows some categories, only those are offered", () => {
    const all = [{ key: "a", label: "A" }, { key: "b", label: "B" }, { key: "c", label: "C" }, { key: "d", label: "D", retired: true }];
    expect(categoriesOnOffer(all, "", ["b", "c"]).map((c) => c.key)).toEqual(["b", "c"]);
    // the company's order, not the order the card's ticks were made in
    expect(categoriesOnOffer(all, "", ["c", "a"]).map((c) => c.key)).toEqual(["a", "c"]);
    // a card that names none offers them all, as before
    expect(categoriesOnOffer(all, "", []).map((c) => c.key)).toEqual(["a", "b", "c"]);
    // the one a problem already carries stays on offer, though the card hides it
    expect(categoriesOnOffer(all, "a", ["b"]).map((c) => c.key)).toEqual(["a", "b"]);
    expect(categoriesOnOffer(all, "d", ["b"]).map((c) => c.key)).toEqual(["b", "d"]);
  });
  it("a card whose categories have all been retired offers every live one: a problem can still be raised", () => {
    const all = [{ key: "a", label: "A" }, { key: "d", label: "D", retired: true }];
    expect(categoriesOnOffer(all, "", ["d"]).map((c) => c.key)).toEqual(["a"]);
    expect(categoriesOnOffer(all, "", ["gone"]).map((c) => c.key)).toEqual(["a"]);
  });
  it("a new problem starts with the category when there is exactly one to choose", () => {
    const all = [{ key: "a", label: "A" }, { key: "b", label: "B" }];
    expect(startingCategory(categoriesOnOffer(all, "", ["b"]))).toBe("b");
    expect(startingCategory(categoriesOnOffer(all, "", ["a", "b"]))).toBe("");
    expect(startingCategory(categoriesOnOffer(all, "", []))).toBe("");
    expect(startingCategory([])).toBe("");
  });
  it("a new one gets a key from its label, unique", () => {
    expect(categoryKey("Food Safety!", [])).toBe("food-safety");
    expect(categoryKey("Safety", ["safety"])).toBe("safety-2");
    expect(STARTER_CATEGORIES.map((c) => c.label)).toEqual(["Safety", "Quality", "Delivery", "Cost", "People"]);
  });
});
