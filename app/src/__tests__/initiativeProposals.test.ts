// A priority proposed at another organisation because an initiative is
// shown there (issue review 2026-12-13, report 4). The rules are pure.

import { describe, expect, it } from "vitest";
import { orgRef, Priority, PriorityAssignment } from "../priorities/model";
import { drivenWords, driversOf, InitiativeLike, orgsAdded, otherInitiatives, primaryIdOf, proposalNeeded, refOf, withdrawals } from "../priorities/initiativeProposals";

const O = (site: string, department = "", area = "") => ({ company: "PacOps", site, department, area });
const weipa = refOf(O("Weipa"));
const gove = refOf(O("Gove"));
const pr = (id: string, org = weipa, over: Partial<Priority> = {}): Priority => ({
  id,
  statement: id,
  shortDescription: "",
  org,
  pillarId: "a",
  ownerId: "",
  ownerName: "",
  period: "2026",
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
});
const asg = (priorityId: string, org = gove, status: PriorityAssignment["status"] = "proposed", by = "u1"): PriorityAssignment => ({
  id: `a-${priorityId}-${org.site}`,
  priorityId,
  org,
  status,
  reason: "",
  decidedById: by,
  decidedByName: by !== "" ? "Jane Smith" : "",
  decidedAt: "",
  childPriorityId: "",
});
const init = (id: string, over: Partial<InitiativeLike> = {}): InitiativeLike => ({
  id,
  title: `Initiative ${id}`,
  org: O("Weipa", "Mining"),
  alsoOrgs: [],
  priorities: [{ priorityId: "P", primary: true }],
  status: "active",
  boardId: `init-${id}`,
  ...over,
});

describe("which organisations an edit adds", () => {
  it("only those not named before, each once", () => {
    expect(orgsAdded([O("Gove")], [O("Gove"), O("Yarwun"), O("Yarwun")]).map((o) => o.site)).toEqual(["Yarwun"]);
    expect(orgsAdded([], [O("Gove")]).map((o) => o.site)).toEqual(["Gove"]);
    expect(orgsAdded([O("Gove")], [O("Gove")])).toEqual([]);
    // a department of a site already named is still a different organisation
    expect(orgsAdded([O("Gove")], [O("Gove", "Refinery")]).map((o) => o.department)).toEqual(["Refinery"]);
  });

  it("the priority an initiative serves is its primary link", () => {
    expect(primaryIdOf({ priorities: [{ priorityId: "A", primary: false }, { priorityId: "B", primary: true }] })).toBe("B");
    expect(primaryIdOf({ priorities: [] })).toBe("");
  });
});

describe("should the priority be proposed there?", () => {
  const P = pr("P");
  it("yes: a peer that does not hold it — the reporter's case, Weipa's priority shown at Gove", () => {
    expect(proposalNeeded(gove, P, [P], [])).toBe(true);
  });
  it("yes: an organisation below it", () => {
    expect(proposalNeeded(refOf(O("Weipa", "Mining")), P, [P], [])).toBe(true);
  });
  it("no: it waits there, is on hold there, or is accepted there already", () => {
    for (const status of ["proposed", "onhold", "accepted", "completed"] as const) expect(proposalNeeded(gove, P, [P], [asg("P", gove, status)])).toBe(false);
  });
  it("yes again after a decline: only a deliberate re-add reaches this question", () => {
    expect(proposalNeeded(gove, P, [P], [asg("P", gove, "rejected")])).toBe(true);
  });
  it("no: the organisation has a version of its own", () => {
    const own = pr("G1", gove, { parentId: "P" });
    expect(proposalNeeded(gove, P, [P, own], [])).toBe(false);
  });
  it("no: the priority's own organisation, or one above it", () => {
    const deptP = pr("D", refOf(O("Weipa", "Mining")));
    expect(proposalNeeded(weipa, P, [P], [])).toBe(false);
    expect(proposalNeeded(weipa, deptP, [deptP], [])).toBe(false); // the site already sees its department's priority rolled up
    expect(proposalNeeded(orgRef("PacOps"), deptP, [deptP], [])).toBe(false);
  });
  it("no: another company, a priority that is not active, or none at all", () => {
    expect(proposalNeeded(orgRef("Other Co", "Gove"), P, [P], [])).toBe(false);
    expect(proposalNeeded(gove, pr("X", weipa, { status: "completed" }), [], [])).toBe(false);
    expect(proposalNeeded(gove, pr("X", weipa, { status: "proposed" }), [], [])).toBe(false);
    expect(proposalNeeded(gove, null, [], [])).toBe(false);
  });
});

describe("what drives a proposal at an organisation", () => {
  const shared = init("1", { alsoOrgs: [O("Gove")] });
  const goveDept = init("2", { alsoOrgs: [O("Gove", "Refinery")] });
  const notPrimary = init("3", { alsoOrgs: [O("Gove")], priorities: [{ priorityId: "Q", primary: true }, { priorityId: "P", primary: false }] });
  const filedThere = init("4", { org: O("Gove", "Refinery"), alsoOrgs: [] });
  const elsewhere = init("5", { alsoOrgs: [O("Yarwun")] });
  const all = [shared, goveDept, notPrimary, filedThere, elsewhere];

  it("the initiatives whose PRIMARY it is and that name the organisation, or something within it", () => {
    expect(driversOf("P", gove, all).map((i) => i.id)).toEqual(["1", "2"]);
  });
  it("at a department, only what names that department", () => {
    expect(driversOf("P", refOf(O("Gove", "Refinery")), all).map((i) => i.id)).toEqual(["2"]);
  });
  it("says so on the waiting card", () => {
    expect(drivenWords([shared], "Jane Smith")).toBe("for the initiative “Initiative 1” · by Jane Smith");
    expect(drivenWords([shared, goveDept], "")).toBe("for “Initiative 1” and 1 more");
    expect(drivenWords([], "Jane Smith")).toBe("");
  });
});

describe("what an edit withdraws", () => {
  const before = init("1", { alsoOrgs: [O("Gove"), O("Yarwun")] });
  const waiting = [asg("P", gove), asg("P", refOf(O("Yarwun")))];

  it("a proposal still waiting at an organisation taken off the initiative", () => {
    const after = { ...before, alsoOrgs: [O("Yarwun")] };
    expect(withdrawals(before, after, [], waiting).map((w) => w.org.site)).toEqual(["Gove"]);
  });
  it("nothing while the organisation is still named", () => {
    expect(withdrawals(before, { ...before }, [], waiting)).toEqual([]);
  });
  it("nothing once it has been answered: an accepted priority is the organisation's now", () => {
    const after = { ...before, alsoOrgs: [O("Yarwun")] };
    expect(withdrawals(before, after, [], [asg("P", gove, "accepted")])).toEqual([]);
    expect(withdrawals(before, after, [], [asg("P", gove, "rejected")])).toEqual([]);
  });
  it("nothing that another initiative still drives there", () => {
    const after = { ...before, alsoOrgs: [O("Yarwun")] };
    expect(withdrawals(before, after, [init("9", { alsoOrgs: [O("Gove")] })], waiting)).toEqual([]);
  });
  it("nothing that a cascade SENT from above put there (it names nobody)", () => {
    const after = { ...before, alsoOrgs: [] };
    expect(withdrawals(before, after, [], [asg("P", gove, "proposed", "")])).toEqual([]);
  });
  it("every waiting proposal for the OLD primary when the primary changes", () => {
    const after = { ...before, priorities: [{ priorityId: "Q", primary: true }] };
    expect(withdrawals(before, after, [], waiting).map((w) => w.org.site).sort()).toEqual(["Gove", "Yarwun"]);
  });
});

describe("the Other strip", () => {
  const underShown = init("1", { org: O("Gove"), priorities: [{ priorityId: "G", primary: true }] });
  const declinedHere = init("2", { alsoOrgs: [O("Gove")] }); // Weipa's, shown at Gove, its priority not on Gove's page
  const noPriority = init("3", { org: O("Gove", "Refinery"), priorities: [] });
  const notHere = init("4", { alsoOrgs: [O("Yarwun")] });
  const done = init("5", { org: O("Gove"), priorities: [], status: "completed" });
  const all = [underShown, declinedHere, noPriority, notHere, done];

  it("counts active initiatives listed at the organisation under no priority the page shows", () => {
    expect(otherInitiatives(gove, all, new Set(["G"])).map((i) => i.id)).toEqual(["2", "3"]);
  });
  it("an initiative whose priority the organisation then accepts leaves the strip", () => {
    expect(otherInitiatives(gove, all, new Set(["G", "P"])).map((i) => i.id)).toEqual(["3"]);
  });
});
