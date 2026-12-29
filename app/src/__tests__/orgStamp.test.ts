// The org on the action row (programme E13, 2026-11-25), as ids
// (2026-12-30).

import { describe, expect, it } from "vitest";
import { orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, renamed } from "../../../shared/schema/places";
import { ID_STAMP, assigneeStamp, isStamped, makeStamp, nameTokens, NO_ORG_STAMP, orgTokens, raisedStamp, scopeTokens, stampNeedle } from "../actions/orgStamp";

const p = (id: string, parentId: string, level: Place["level"], name: string): Place => ({ id, parentId, level, name, was: [], archived: false, kept: "" });
const list = [p("w", "", "site", "Weipa"), p("wm", "w", "department", "Mine"), p("wa", "wm", "area", "Crew A"), p("b", "", "site", "Bell Bay"), p("bc", "b", "department", "Casting")];
const book = new PlaceBook(list);
const none = new PlaceBook([]);
const roster: Record<string, { site: string; department: string; area: string }> = {
  ana: { site: "Weipa", department: "Mine", area: "Crew A" },
  bo: { site: "Weipa", department: "Mine", area: "" },
  cy: { site: "Bell Bay", department: "Casting", area: "" },
  dee: { site: "", department: "", area: "" },
};
const placeOf = (id: string) => roster[id] ?? null;
const has = (stamp: string, token: string) => stamp.includes(stampNeedle(token));

describe("an org's tokens", () => {
  it("are the ids of its site, department and area, widest first", () => {
    expect(orgTokens(roster.ana, book)).toEqual(["w", "wm", "wa"]);
    // an area with no department is not a place
    expect(orgTokens({ site: "Weipa", department: "", area: "Crew A" }, book)).toEqual(["w"]);
    expect(orgTokens({ site: "", department: "Mine" }, book)).toEqual([]);
    expect(orgTokens(null, book)).toEqual([]);
  });
  it("a level nobody knows stands by its names, what is above it by its id", () => {
    expect(orgTokens({ site: "Weipa", department: "Old shed", area: "" }, book)).toEqual(["w", "Weipa>Old shed"]);
    expect(orgTokens(roster.bo, none)).toEqual(["Weipa", "Weipa>Mine"]);
  });
  it("names never carry a separator", () => {
    expect(nameTokens({ site: "A|B", department: "C > D", area: "" })).toEqual(["A B", "A B>C D"]);
  });
});

describe("where an action's assignees sit", () => {
  it("each org once, sites first", () => {
    expect(assigneeStamp([{ whoId: "ana" }, { whoId: "bo" }], placeOf, book)).toBe("|~|w|wm|wa|");
    expect(assigneeStamp([{ whoId: "ana" }, { whoId: "cy" }], placeOf, book)).toBe("|~|w|b|wm|bc|wa|");
  });
  it("nobody placed is stamped, with nothing to find", () => {
    expect(assigneeStamp([{ whoId: "dee" }, { whoId: "" }, { whoId: "stranger" }], placeOf, book)).toBe(NO_ORG_STAMP);
    expect(isStamped(NO_ORG_STAMP)).toBe(true);
    expect(isStamped("")).toBe(false);
    expect(isStamped(null)).toBe(false);
  });
});

describe("a scope's filter", () => {
  it("looks for its narrowest level: the id, and the names a stamp from before the ids has", () => {
    expect(scopeTokens({ site: "Weipa", department: "Mine", area: "" }, book)).toEqual(["wm", "Weipa>Mine"]);
    expect(scopeTokens({ site: "Weipa", department: "Mine", area: "" }, none)).toEqual(["Weipa>Mine"]);
    expect(scopeTokens({ site: "", department: "", area: "" }, book)).toEqual([]);
  });
  it("finds an action after a rename nobody wrote to it for", () => {
    const stamp = raisedStamp(roster.ana, book);
    const after = new PlaceBook(list.map((x) => (x.id === "wm" ? renamed(x, "Mining") : x)));
    expect(scopeTokens({ site: "Weipa", department: "Mining", area: "" }, after).some((t) => has(stamp, t))).toBe(true);
    expect(after.named(orgRef("", "Weipa", "Mining", "Crew A"))?.id).toBe("wa");
    // and a new department under the old name finds none of them
    const both = new PlaceBook([...after.list, p("wn", "w", "department", "Mine")]);
    expect(scopeTokens({ site: "Weipa", department: "Mine", area: "" }, both).some((t) => has(stamp, t))).toBe(false);
  });
});

describe("a stamp cut to its column", () => {
  it("keeps the site tokens first", () => {
    const s = makeStamp(Array.from({ length: 40 }, (_, i) => [`s${i}`, `department-${i}`, `area-${i}`]), 400);
    expect(s.length).toBeLessThanOrEqual(400);
    expect(s.startsWith(ID_STAMP)).toBe(true);
    for (let i = 0; i < 40; i++) expect(has(s, `s${i}`)).toBe(true);
    expect(s.endsWith("|")).toBe(true);
  });
});
