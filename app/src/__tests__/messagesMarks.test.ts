import { describe, expect, it } from "vitest";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { allBeneath, allSignedAt, cellOf, columnsFor, everSent, forWhoOf, signedCount, toTell, lockedBeneath, MessageMark, oneLevelDown, owedAt, owedIn, reachOf, sendPlan, showsAt, signedOf, ticksBeneath } from "../messages/marks";
import type { Message } from "../messages/model";

const SITE = orgRef("Co", "Weipa");
const MINING = orgRef("Co", "Weipa", "Mining");
const PROC = orgRef("Co", "Weipa", "Processing");
const BAKE = orgRef("Co", "Weipa", "Mining", "Bake");
const HAUL = orgRef("Co", "Weipa", "Mining", "Haul");
const RED = orgRef("Co", "Weipa", "Mining", "Bake", "Red");
const BLUE = orgRef("Co", "Weipa", "Mining", "Bake", "Blue");
const tree = {
  departments: [
    { department: "Mining", areas: ["Bake", "Haul"] },
    { department: "Processing", areas: [] },
  ],
  teams: [
    { department: "Mining", area: "Bake", team: "Red" },
    { department: "Mining", area: "Bake", team: "Blue" },
  ],
};
const ben = { whoId: "u1", who: "Ben" };
const msg = (org = SITE, over: Partial<Message> = {}): Message => ({ rowId: "m1", line: "x", details: "", starts: "2026-12-10", due: "2026-12-20", org, by: ben, at: "", endedAt: "", data: { rev: 0, endedBy: null }, ...over });
let n = 0;
const mark = (kind: MessageMark["kind"], org: typeof SITE, orgs: (typeof SITE)[], at: string, messageId = "m1"): MessageMark => ({ rowId: `k${++n}`, messageId, kind, org, detail: { orgs: orgs.map(orgKey) }, by: ben, at });
const k = orgKey;

describe("where a message has been sent", () => {
  it("always reaches the organisation that wrote it", () => {
    expect([...reachOf(msg(), []).keys()]).toEqual([k(SITE)]);
  });
  it("folds sends and take-offs in time order, whatever order they arrive in", () => {
    const marks = [mark("off", SITE, [HAUL], "2026-12-11T03:00:00Z"), mark("to", SITE, [MINING, BAKE, HAUL, RED], "2026-12-11T01:00:00Z"), mark("to", SITE, [HAUL], "2026-12-11T05:00:00Z")];
    expect([...reachOf(msg(), marks).keys()].sort()).toEqual([k(SITE), k(MINING), k(BAKE), k(HAUL), k(RED)].sort());
    expect([...reachOf(msg(), marks.slice(0, 2)).keys()]).not.toContain(k(HAUL));
  });
  it("remembers who sent it where, and the latest send wins", () => {
    const marks = [mark("to", SITE, [BAKE], "2026-12-11T01:00:00Z"), mark("to", BAKE, [RED], "2026-12-11T02:00:00Z")];
    const reach = reachOf(msg(), marks);
    expect(reach.get(k(BAKE))).toBe(k(SITE));
    expect(reach.get(k(RED))).toBe(k(BAKE));
  });
  it("never takes the writer off, and ignores another message's marks", () => {
    const marks = [mark("off", SITE, [SITE], "2026-12-11T01:00:00Z"), mark("to", SITE, [BAKE], "2026-12-11T02:00:00Z", "other")];
    expect([...reachOf(msg(), marks).keys()]).toEqual([k(SITE)]);
  });
  it("knows whether it was ever sent", () => {
    expect(everSent(msg(), [])).toBe(false);
    expect(everSent(msg(), [mark("to", SITE, [BAKE], "t"), mark("off", SITE, [BAKE], "u")])).toBe(true);
    expect(everSent(msg(), [mark("to", SITE, [], "t")])).toBe(false);
  });
});

describe("which cards list it", () => {
  const reach = reachOf(msg(), [mark("to", SITE, [BAKE, RED], "t")]);
  it("the writer's, an organisation it reaches, and a level in between", () => {
    expect(showsAt(msg(), reach, SITE, "2026-12-16")).toBe(true);
    expect(showsAt(msg(), reach, BAKE, "2026-12-16")).toBe(true);
    expect(showsAt(msg(), reach, RED, "2026-12-16")).toBe(true);
    expect(showsAt(msg(), reach, MINING, "2026-12-16")).toBe(true); // passes through
  });
  it("not a branch it was not sent into", () => {
    expect(showsAt(msg(), reach, HAUL, "2026-12-16")).toBe(false);
    expect(showsAt(msg(), reach, BLUE, "2026-12-16")).toBe(false);
    expect(showsAt(msg(), reach, PROC, "2026-12-16")).toBe(false);
  });
  it("never a card ABOVE where it was written: messages travel down only", () => {
    const local = msg(BAKE);
    const r = reachOf(local, [mark("to", BAKE, [RED], "t")]);
    expect(showsAt(local, r, BAKE, "2026-12-16")).toBe(true);
    expect(showsAt(local, r, RED, "2026-12-16")).toBe(true);
    expect(showsAt(local, r, MINING, "2026-12-16")).toBe(false);
    expect(showsAt(local, r, SITE, "2026-12-16")).toBe(false);
    expect(showsAt(local, r, BLUE, "2026-12-16")).toBe(false);
  });
  it("only its writer's before it starts, and nobody's once ended", () => {
    const later = msg(SITE, { starts: "2026-12-20", due: "2026-12-27" });
    expect(showsAt(later, reach, SITE, "2026-12-16")).toBe(true);
    expect(showsAt(later, reach, BAKE, "2026-12-16")).toBe(false);
    expect(showsAt(later, reach, BAKE, "2026-12-20")).toBe(true);
    expect(showsAt(msg(SITE, { endedAt: "2026-12-15T00:00:00Z" }), reach, SITE, "2026-12-16")).toBe(false);
  });
});

describe("the tree beneath", () => {
  it("one level down is departments, areas, teams, and nothing under a team", () => {
    expect(oneLevelDown(SITE, tree).map(k)).toEqual([k(MINING), k(PROC)]);
    expect(oneLevelDown(MINING, tree).map(k)).toEqual([k(BAKE), k(HAUL)]);
    expect(oneLevelDown(BAKE, tree).map(k)).toEqual([k(RED), k(BLUE)]);
    expect(oneLevelDown(RED, tree)).toEqual([]);
  });
  it("everything beneath, in tree order", () => {
    expect(allBeneath(SITE, tree).map(k)).toEqual([k(MINING), k(BAKE), k(RED), k(BLUE), k(HAUL), k(PROC)]);
    expect(allBeneath(BAKE, tree).map(k)).toEqual([k(RED), k(BLUE)]);
  });
});

describe("the card's columns and what is owed", () => {
  const reach = reachOf(msg(), [mark("to", SITE, [MINING, BAKE, RED, BLUE], "t")]);
  it("a column for each organisation one level down that something reaches", () => {
    expect(columnsFor(SITE, tree, [reach]).map(k)).toEqual([k(MINING)]);
    expect(columnsFor(MINING, tree, [reach]).map(k)).toEqual([k(BAKE)]);
    expect(columnsFor(BAKE, tree, [reach]).map(k)).toEqual([k(RED), k(BLUE)]);
    expect(columnsFor(SITE, tree, [])).toEqual([]);
  });
  it("a column for a branch reached only beneath its head", () => {
    const deep = reachOf(msg(), [mark("to", SITE, [RED], "t")]);
    expect(columnsFor(SITE, tree, [deep]).map(k)).toEqual([k(MINING)]);
    expect(owedIn(deep, MINING)).toEqual([k(RED)]);
    expect(owedAt(deep, MINING)).toEqual([]);
  });
  it("a branch owes one for each organisation reached in it", () => {
    expect(owedIn(reach, MINING).sort()).toEqual([k(MINING), k(BAKE), k(RED), k(BLUE)].sort());
    expect(owedIn(reach, BAKE).sort()).toEqual([k(BAKE), k(RED), k(BLUE)].sort());
    expect(owedIn(reach, HAUL)).toEqual([]);
    expect(owedAt(reach, SITE)).toEqual([k(SITE)]);
  });
});

describe("sending it down", () => {
  const beneathSite = allBeneath(SITE, tree);
  it("the writer adds what is ticked and takes off what is unticked", () => {
    const reach = reachOf(msg(), [mark("to", SITE, [MINING, BAKE], "t")]);
    expect([...ticksBeneath(reach, SITE)].sort()).toEqual([k(MINING), k(BAKE)].sort());
    const plan = sendPlan(reach, SITE, new Set([k(MINING), k(RED)]), beneathSite);
    expect(plan.add).toEqual([k(RED)]);
    expect(plan.remove).toEqual([k(BAKE)]);
  });
  it("a level in between adds, and cannot take off what the level above sent", () => {
    const reach = reachOf(msg(), [mark("to", SITE, [BAKE, RED], "t1"), mark("to", BAKE, [BLUE], "t2")]);
    expect([...lockedBeneath(reach, BAKE)]).toEqual([k(RED)]);
    // Bake unticks both of its teams: only the one it sent itself goes
    const plan = sendPlan(reach, BAKE, new Set(), allBeneath(BAKE, tree));
    expect(plan.remove).toEqual([k(BLUE)]);
    expect(plan.add).toEqual([]);
  });
  it("the writer can take off what a level in between added", () => {
    const reach = reachOf(msg(), [mark("to", SITE, [BAKE], "t1"), mark("to", BAKE, [BLUE], "t2")]);
    expect([...lockedBeneath(reach, SITE)]).toEqual([]);
    expect(sendPlan(reach, SITE, new Set([k(BAKE)]), beneathSite).remove).toEqual([k(BLUE)]);
  });
  it("never sends outside what is beneath", () => {
    const reach = reachOf(msg(BAKE), []);
    expect(sendPlan(reach, BAKE, new Set([k(RED), k(HAUL), k(SITE)]), allBeneath(BAKE, tree)).add).toEqual([k(RED)]);
  });
});

describe("who has signed off", () => {
  const sign = (org: typeof SITE, at: string, rev = 0, kind: MessageMark["kind"] = "signed"): MessageMark => ({ rowId: `s${at}`, messageId: "m1", kind, org, detail: { rev, forWho: "", note: "" }, by: ben, at });
  it("is the latest of each organisation's sign-offs and take-backs", () => {
    const marks = [sign(RED, "t1"), sign(BLUE, "t2"), sign(RED, "t3", 0, "unsigned")];
    expect([...signedOf(msg(), marks).keys()]).toEqual([k(BLUE)]);
    expect([...signedOf(msg(), [...marks, sign(RED, "t4")]).keys()].sort()).toEqual([k(RED), k(BLUE)].sort());
  });
  it("counts only a sign-off given under the current asking", () => {
    const marks = [sign(RED, "t1", 0), sign(BLUE, "t2", 1)];
    expect([...signedOf(msg(SITE, { data: { rev: 1, endedBy: null } }), marks).keys()]).toEqual([k(BLUE)]);
  });
  it("a cell counts what is given of what is owed", () => {
    const reach = reachOf(msg(), [mark("to", SITE, [BAKE, RED, BLUE], "t0")]);
    const signed = signedOf(msg(), [sign(RED, "t1"), sign(HAUL, "t2")]);
    expect(cellOf(owedIn(reach, BAKE), signed)).toEqual({ owed: [k(BAKE), k(RED), k(BLUE)], signed: 1 });
  });
});

describe("for whom, and when a card is done with a message", () => {
  const priya = { whoId: "u2", who: "Priya" };
  it("names the owners when the signer is not one of them", () => {
    expect(forWhoOf([priya], ben)).toBe("Priya");
    expect(forWhoOf([priya, { whoId: "u3", who: "Sam" }], ben)).toBe("Priya and Sam");
    expect(forWhoOf([priya, { whoId: "u3", who: "Sam" }, { whoId: "u4", who: "Lee" }], ben)).toBe("Priya and 2 others");
  });
  it("names nobody for an owner, or an organisation with none", () => {
    expect(forWhoOf([priya, ben], ben)).toBe("");
    expect(forWhoOf([], ben)).toBe("");
    expect(forWhoOf([{ whoId: "", who: "Ben" }], ben)).toBe("");
  });
  it("a card is done when everything it shows is signed", () => {
    const reach = reachOf(msg(), [mark("to", SITE, [BAKE, RED], "t0")]);
    const sign = (org: typeof SITE, at: string): MessageMark => ({ rowId: `d${at}`, messageId: "m1", kind: "signed", org, detail: { rev: 0 }, by: ben, at });
    const one = signedOf(msg(), [sign(RED, "t1")]);
    expect(allSignedAt(reach, one, RED)).toBe(true); // the team's own card
    expect(allSignedAt(reach, one, BAKE)).toBe(false);
    expect(allSignedAt(reach, signedOf(msg(), [sign(RED, "t1"), sign(BAKE, "t2")]), BAKE)).toBe(true);
    expect(allSignedAt(reach, signedOf(msg(), [sign(RED, "t1"), sign(BAKE, "t2")]), SITE)).toBe(false);
  });
});

describe("who is told of a send, and what a change of words asks about", () => {
  it("tells the organisations one level down that the send reaches, not those below them", () => {
    expect(toTell([k(MINING), k(BAKE), k(RED), k(PROC)], SITE, tree).map(k)).toEqual([k(MINING), k(PROC)]);
    expect(toTell([k(RED)], SITE, tree).map(k)).toEqual([k(MINING)]); // reached beneath its head
    expect(toTell([k(RED), k(BLUE)], BAKE, tree).map(k)).toEqual([k(RED), k(BLUE)]);
    expect(toTell([], SITE, tree)).toEqual([]);
    expect(toTell([k(RED)], RED, tree)).toEqual([]); // nothing under a team
  });
  it("counts the sign-offs standing under the current asking", () => {
    const sign = (org: typeof SITE, at: string, rev: number): MessageMark => ({ rowId: `c${at}`, messageId: "m1", kind: "signed", org, detail: { rev }, by: ben, at });
    const marks = [sign(RED, "t1", 0), sign(BLUE, "t2", 0), sign(BAKE, "t3", 1)];
    expect(signedCount(msg(), marks)).toBe(2);
    expect(signedCount(msg(SITE, { data: { rev: 1, endedBy: null } }), marks)).toBe(1);
  });
});
