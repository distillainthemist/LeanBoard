// An organisation's address, with its fifth part (2026-12-15,
// docs/cards-proposal-2026-12-15.md, piece 1, stage 0). Stage 0 must
// change NOTHING on screen: every key written before teams existed is
// written and read exactly as it was, and a team is never mistaken for
// its area.

import { describe, expect, it } from "vitest";
import {
  atArea,
  companyKey,
  isDescendant,
  isNoOrg,
  orgFromKey,
  orgKey,
  orgLevel,
  orgName,
  orgOf,
  orgParent,
  orgPath,
  orgRef,
  orgWithin,
  placeKey,
  sameOrg,
} from "../../../shared/schema/orgAddress";
import { groupInitiatives, Initiative } from "../improvement/initiativeModel";
import { orgKey as meetingOrgKey } from "../../../shared/schema/meeting";

const co = orgRef("Pechey");
const site = orgRef("Pechey", "Bendigo");
const dept = orgRef("Pechey", "Bendigo", "Packaging");
const area = orgRef("Pechey", "Bendigo", "Packaging", "Line 2");
const team = orgRef("Pechey", "Bendigo", "Packaging", "Line 2", "A shift");
const otherTeam = orgRef("Pechey", "Bendigo", "Packaging", "Line 2", "B shift");

describe("a key, as text", () => {
  it("is written in FOUR parts where there is no team — exactly as before teams existed", () => {
    // the form every stored key has: the owners list, saved preferences, session memory
    const before = (o: { company: string; site: string; department: string; area: string }) => [o.company, o.site, o.department, o.area].join("|");
    for (const o of [co, site, dept, area, orgRef()]) expect(orgKey(o)).toBe(before(o));
    expect(orgKey(co)).toBe("Pechey|||");
    expect(orgKey(site)).toBe("Pechey|Bendigo||");
    expect(orgKey(area)).toBe("Pechey|Bendigo|Packaging|Line 2");
  });

  it("gains a fifth part for a team, and only then", () => {
    expect(orgKey(team)).toBe("Pechey|Bendigo|Packaging|Line 2|A shift");
  });

  it("reads four parts or five", () => {
    expect(orgFromKey("Pechey|Bendigo||")).toEqual(site);
    expect(orgFromKey("Pechey|Bendigo|Packaging|Line 2")).toEqual(area);
    expect(orgFromKey("Pechey|Bendigo|Packaging|Line 2|A shift")).toEqual(team);
    expect(orgFromKey("")).toEqual(orgRef());
  });

  it("round-trips every level", () => {
    for (const o of [co, site, dept, area, team]) expect(orgFromKey(orgKey(o))).toEqual(o);
  });

  it("a team's key is never its area's key", () => {
    expect(orgKey(team)).not.toBe(orgKey(area));
    expect(sameOrg(team, area)).toBe(false);
    expect(sameOrg(team, otherTeam)).toBe(false);
  });

  it("a company's key and a place's key are written the way they always were", () => {
    expect(companyKey("Pechey")).toBe("Pechey|||");
    expect(placeKey({ site: "Bendigo", department: "Packaging", area: "" })).toBe("Bendigo|Packaging|");
    expect(placeKey({ site: "Bendigo", department: "Packaging", area: "Line 2", team: "A shift" })).toBe("Bendigo|Packaging|Line 2|A shift");
    // a meeting's own key goes through the same writer
    expect(meetingOrgKey({ site: "Bendigo", department: "Packaging", area: "Line 2" })).toBe("Bendigo|Packaging|Line 2");
  });
});

describe("the tree, with a team under an area", () => {
  it("names each level by its deepest part", () => {
    expect([co, site, dept, area, team].map(orgLevel)).toEqual(["company", "site", "department", "area", "team"]);
    expect(orgName(team)).toBe("A shift");
    expect(orgName(area)).toBe("Line 2");
  });

  it("a team's parent is its area, and so on up", () => {
    expect(orgParent(team)).toEqual(area);
    expect(orgParent(area)).toEqual(dept);
    expect(orgParent(dept)).toEqual(site);
    expect(orgParent(site)).toEqual(co);
    expect(orgParent(co)).toBeNull();
  });

  it("the path runs from the company down to the team", () => {
    expect(orgPath(team)).toEqual([co, site, dept, area, team]);
    expect(orgPath(area)).toEqual([co, site, dept, area]);
  });

  it("a team sits under its area and everything above it; nothing sits under a team", () => {
    for (const above of [co, site, dept, area]) expect(isDescendant(team, above)).toBe(true);
    expect(isDescendant(team, orgRef("Pechey", "Bendigo", "Packaging", "Line 3"))).toBe(false);
    expect(isDescendant(area, team)).toBe(false);
    expect(isDescendant(otherTeam, team)).toBe(false);
    expect(isDescendant(team, team)).toBe(false);
    // as before teams: an area sits under its department
    expect(isDescendant(area, dept)).toBe(true);
    expect(isDescendant(dept, area)).toBe(false);
  });

  it("at an org or anywhere below it", () => {
    expect(orgWithin(team, area)).toBe(true);
    expect(orgWithin(team, dept)).toBe(true);
    expect(orgWithin(area, team)).toBe(false); // the area is not within one of its teams
    expect(orgWithin(otherTeam, team)).toBe(false);
    expect(orgWithin(team, team)).toBe(true);
  });

  it("a thing that stops at area drops the team", () => {
    expect(atArea(team)).toEqual(area);
    expect(atArea(area)).toBe(area);
  });

  it("an address from anything that carries its parts; a missing part is blank", () => {
    expect(orgOf({ company: "Pechey", site: "Bendigo", department: "", area: "" })).toEqual(site);
    expect(orgOf({ site: "Bendigo" })).toEqual(orgRef("", "Bendigo"));
    expect(isNoOrg(orgRef())).toBe(true);
    expect(isNoOrg(co)).toBe(false);
  });
});

describe("what a person owns", () => {
  const init = (id: string, o: { company: string; site: string; department: string; area: string }): Initiative =>
    ({ id, title: id, org: o, alsoOrgs: [], roles: {}, confidential: false } as unknown as Initiative);
  const inArea = init("in the area", { company: "Pechey", site: "Bendigo", department: "Packaging", area: "Line 2" });
  const inDept = init("in the department", { company: "Pechey", site: "Bendigo", department: "Packaging", area: "" });
  const inOpsNorth = init("in Ops North", { company: "Pechey", site: "Bendigo", department: "Ops North", area: "" });
  const all = [inArea, inDept, inOpsNorth];
  const mine = (ownedOrgKeys: string[]) => groupInitiatives(all, { whoId: "u1", ownedOrgKeys, adminScope: null }).team.map((i) => i.id);

  it("a department's owner owns what is in it and under it, as before", () => {
    expect(mine([orgKey(dept)])).toEqual(["in the area", "in the department"]);
  });

  it("a TEAM's owner owns no initiative: they stop at area, and a team is not its area", () => {
    // the four-part comparison this replaced read the team's key as its area's
    expect(mine([orgKey(team)])).toEqual([]);
  });

  it("owning Ops is not owning Ops North", () => {
    expect(mine([orgKey(orgRef("Pechey", "Bendigo", "Ops"))])).toEqual([]);
  });
});
