// A site's teams (2026-12-15, cards proposal piece 1, stage 1): under an
// area, always; stored beside the tree; each with its owners and,
// optionally, its roster.

import { describe, expect, it } from "vitest";
import {
  addTeam,
  parseTeams,
  removeTeam,
  renameTeam,
  serializeTeams,
  strandedTeams,
  TeamDef,
  teamNameProblem,
  teamRef,
  teamsAfterAreaRemoved,
  teamsAfterAreaRename,
  teamsAfterDepartmentRemoved,
  teamsAfterDepartmentRename,
  teamsOf,
  updateTeam,
  boardAfterRenames,
  placeAfterRenames,
  PlaceRename,
} from "../../../shared/schema/teams";
import { orgKey, orgLevel, orgParent, orgRef } from "../../../shared/schema/orgAddress";

const T = (department: string, area: string, team: string, over: Partial<TeamDef> = {}): TeamDef => ({ department, area, team, owners: [], pattern: "", place: "", ...over });
const list = [T("Carbon", "Bake", "A"), T("Carbon", "Bake", "B"), T("Carbon", "Green", "A"), T("Casting", "Furnace", "Days")];

describe("a site's teams, as stored", () => {
  it("reads what it wrote", () => {
    const full = [T("Carbon", "Bake", "A", { owners: [{ whoId: "u1", who: "Jo Hughes" }, { whoId: "u2", who: "Sam Patel" }], pattern: "p1", place: "A" })];
    expect(parseTeams(serializeTeams(full))).toEqual(full);
    expect(serializeTeams([])).toBe("");
  });

  it("never throws, and drops what is not a team under an area", () => {
    expect(parseTeams("")).toEqual([]);
    expect(parseTeams("not json")).toEqual([]);
    expect(parseTeams("{}")).toEqual([]);
    const raw = JSON.stringify([
      { department: "Carbon", area: "Bake", team: "A" },
      { department: "Carbon", area: "", team: "No area" }, // a team sits under an area, always
      { department: "", area: "Bake", team: "No department" },
      { department: "Carbon", area: "Bake", team: "  " },
      { department: "Carbon", area: "Bake", team: "a" }, // the same name again, case-blind
      null,
      "x",
    ]);
    expect(parseTeams(raw).map((t) => t.team)).toEqual(["A"]);
  });

  it("a place means nothing without a pattern", () => {
    expect(parseTeams(JSON.stringify([{ department: "Carbon", area: "Bake", team: "A", pattern: "", place: "A" }]))[0].place).toBe("");
  });

  it("keeps each owner once", () => {
    const raw = JSON.stringify([{ department: "Carbon", area: "Bake", team: "A", owners: [{ whoId: "u1", who: "Jo" }, { whoId: "u1", who: "Jo Hughes" }, {}, { whoId: "", who: "Sam" }] }]);
    expect(parseTeams(raw)[0].owners).toEqual([{ whoId: "u1", who: "Jo" }, { whoId: "", who: "Sam" }]);
  });
});

describe("a team's name", () => {
  it("is unique within its area, and only there", () => {
    expect(teamNameProblem(list, "Carbon", "Bake", "a")).toContain("already has a team");
    expect(teamNameProblem(list, "Carbon", "Rod", "A")).toBe(""); // another area may have its own A
    expect(teamNameProblem(list, "Carbon", "Bake", "A", "A")).toBe(""); // renamed to itself
  });
  it("cannot be blank, too long, or hold the character that separates a key's parts", () => {
    expect(teamNameProblem(list, "Carbon", "Bake", "  ")).not.toBe("");
    expect(teamNameProblem(list, "Carbon", "Bake", "x".repeat(101))).not.toBe("");
    expect(teamNameProblem(list, "Carbon", "Bake", "Day|Night")).toContain("|");
  });
});

describe("adding, renaming, removing", () => {
  it("a new team is last under its area, with no owners and no roster", () => {
    const next = addTeam(list, "Carbon", "Bake", " C ");
    expect(teamsOf(next, "Carbon", "Bake").map((t) => t.team)).toEqual(["A", "B", "C"]);
    expect(next[next.length - 1]).toEqual(T("Carbon", "Bake", "C"));
  });
  it("a name that cannot be given changes nothing", () => {
    expect(addTeam(list, "Carbon", "Bake", "A")).toBe(list);
    expect(addTeam(list, "Carbon", "", "X")).toBe(list);
    expect(renameTeam(list, "Carbon", "Bake", "A", "B")).toBe(list);
  });
  it("a rename keeps the team's owners and roster", () => {
    const owned = updateTeam(list, "Carbon", "Bake", "A", (t) => ({ ...t, owners: [{ whoId: "u1", who: "Jo" }], pattern: "p1", place: "A" }));
    const renamed = renameTeam(owned, "Carbon", "Bake", "A", "Red");
    expect(teamsOf(renamed, "Carbon", "Bake")[0]).toEqual(T("Carbon", "Bake", "Red", { owners: [{ whoId: "u1", who: "Jo" }], pattern: "p1", place: "A" }));
    // Green's A is another team and is untouched
    expect(teamsOf(renamed, "Carbon", "Green")[0].team).toBe("A");
  });
  it("removes one team only", () => {
    expect(removeTeam(list, "Carbon", "Bake", "A").map((t) => `${t.area}/${t.team}`)).toEqual(["Bake/B", "Green/A", "Furnace/Days"]);
  });
});

describe("the tree changes above a team", () => {
  it("a department renamed takes its teams with it", () => {
    expect(teamsAfterDepartmentRename(list, "Carbon", "Carbon Plant").filter((t) => t.department === "Carbon Plant")).toHaveLength(3);
  });
  it("an area renamed takes its teams with it", () => {
    const next = teamsAfterAreaRename(list, "Carbon", "Bake", "Baking");
    expect(teamsOf(next, "Carbon", "Baking").map((t) => t.team)).toEqual(["A", "B"]);
    expect(teamsOf(next, "Carbon", "Bake")).toEqual([]);
  });
  it("an area removed takes its teams: a team is never left without an area", () => {
    expect(teamsAfterAreaRemoved(list, "Carbon", "Bake").map((t) => t.area)).toEqual(["Green", "Furnace"]);
    expect(teamsAfterDepartmentRemoved(list, "Carbon").map((t) => t.area)).toEqual(["Furnace"]);
  });
  it("teams whose area has gone from the tree are found, not dropped", () => {
    const tree = [{ department: "Carbon", areas: ["Bake"] }];
    expect(strandedTeams(list, tree).map((t) => `${t.department}/${t.area}/${t.team}`)).toEqual(["Carbon/Green/A", "Casting/Furnace/Days"]);
  });
});

describe("a team's address", () => {
  it("is five parts, under its area", () => {
    const ref = teamRef("Pechey", "Bendigo", list[0]);
    expect(orgLevel(ref)).toBe("team");
    expect(orgKey(ref)).toBe("Pechey|Bendigo|Carbon|Bake|A");
    expect(orgParent(ref)).toEqual(orgRef("Pechey", "Bendigo", "Carbon", "Bake"));
  });
});

describe("the tree itself never carries a team", () => {
  it("what the pickers, the priorities screen and the SharePoint term set are built from stops at area", async () => {
    // Teams are stored BESIDE the tree. Even a tree that had been handed
    // team-shaped entries reads as sites, departments and area NAMES.
    const { parseOrgTree } = await import("../../../shared/schema/meeting");
    const raw = JSON.stringify([
      { site: "Bendigo", teams: [{ department: "Carbon", area: "Bake", team: "A" }], departments: [{ department: "Carbon", areas: ["Bake", { area: "Green", teams: ["A"] }], teams: ["A"] }] },
    ]);
    const tree = parseOrgTree(raw);
    expect(tree).toEqual([{ site: "Bendigo", departments: [{ department: "Carbon", areas: ["Bake"] }] }]);
  });
});

describe("the people in a renamed place follow it, in the order the renames were made", () => {
  const sits = (department: string, area: string, team: string) => ({ site: "Weipa", department, area, team, who: "x" });
  const dept = (oldName: string, newName: string): PlaceRename => ({ kind: "dept", site: "Weipa", department: "", area: "", oldName, newName });
  const area = (department: string, oldName: string, newName: string): PlaceRename => ({ kind: "area", site: "Weipa", department, area: "", oldName, newName });
  const team = (department: string, a: string, oldName: string, newName: string): PlaceRename => ({ kind: "team", site: "Weipa", department, area: a, oldName, newName });

  it("a team renamed: its people follow, and nobody else", () => {
    const rn = [team("Ops", "Bake", "red", "Scarlet")];
    expect(placeAfterRenames(sits("Ops", "Bake", "Red"), rn).team).toBe("Scarlet");
    expect(placeAfterRenames(sits("Ops", "Pack", "Red"), rn).team).toBe("Red"); // another area's Red
    const other = sits("Ops", "Bake", "Blue");
    expect(placeAfterRenames(other, rn)).toBe(other); // the same object: nothing to write
  });
  it("a team renamed AFTER its area was renamed", () => {
    const rn = [area("Ops", "Bake", "Baking"), team("Ops", "Baking", "Red", "Scarlet")];
    expect(placeAfterRenames(sits("Ops", "Bake", "Red"), rn)).toMatchObject({ area: "Baking", team: "Scarlet" });
  });
  it("a team renamed BEFORE its area was renamed", () => {
    const rn = [team("Ops", "Bake", "Red", "Scarlet"), area("Ops", "Bake", "Baking")];
    expect(placeAfterRenames(sits("Ops", "Bake", "Red"), rn)).toMatchObject({ area: "Baking", team: "Scarlet" });
  });
  it("a department, then its area, then its team", () => {
    const rn = [dept("Ops", "Operations"), area("Operations", "Bake", "Baking"), team("Operations", "Baking", "Red", "Scarlet")];
    expect(placeAfterRenames(sits("Ops", "Bake", "Red"), rn)).toMatchObject({ department: "Operations", area: "Baking", team: "Scarlet" });
  });
  it("another site is not touched, and a person with no team stays without one", () => {
    const rn = [team("Ops", "Bake", "Red", "Scarlet")];
    const elsewhere = { ...sits("Ops", "Bake", "Red"), site: "Gove" };
    expect(placeAfterRenames(elsewhere, rn)).toBe(elsewhere);
    expect(placeAfterRenames(sits("Ops", "Bake", ""), rn).team).toBe("");
  });
});

describe("a meeting board follows renames, in its settings and its columns", () => {
  const dept = (oldName: string, newName: string): PlaceRename => ({ kind: "dept", site: "Weipa", department: "", area: "", oldName, newName });
  const area = (department: string, oldName: string, newName: string): PlaceRename => ({ kind: "area", site: "Weipa", department, area: "", oldName, newName });
  const team = (department: string, a: string, oldName: string, newName: string): PlaceRename => ({ kind: "team", site: "Weipa", department, area: a, oldName, newName });
  const raw = (org: object, alsoOrgs?: object[]) => JSON.stringify({ title: "Huddle", meeting: { purpose: "p", org, ...(alsoOrgs ? { alsoOrgs } : {}) } });

  it("a team's own board keeps its team through a rename of the team and of its area", () => {
    const was = raw({ site: "Weipa", department: "Ops", area: "Bake", team: "Red" });
    const out = boardAfterRenames("Weipa", was, { department: "Ops", area: "Bake", team: "Red" }, [team("Ops", "Bake", "Red", "Scarlet"), area("Ops", "Bake", "Baking")]);
    expect(JSON.parse(out.raw).meeting).toEqual({ purpose: "p", org: { site: "Weipa", department: "Ops", area: "Baking", team: "Scarlet" } });
    expect(out).toMatchObject({ department: "Ops", area: "Baking", team: "Scarlet" });
  });
  it("a department renamed reaches the settings, not only the column", () => {
    const out = boardAfterRenames("Weipa", raw({ site: "Weipa", department: "Ops", area: "" }), { department: "Ops", area: "", team: "" }, [dept("Ops", "Operations")]);
    expect(JSON.parse(out.raw).meeting.org).toEqual({ site: "Weipa", department: "Operations", area: "" });
    expect(out.department).toBe("Operations");
  });
  it("the organisations it is also shown in move too, and another site's are left", () => {
    const was = raw({ site: "Weipa", department: "Maint", area: "" }, [{ site: "Weipa", department: "Ops", area: "Bake" }, { site: "Gove", department: "Ops", area: "Bake" }]);
    const out = JSON.parse(boardAfterRenames("Weipa", was, { department: "Maint", area: "", team: "" }, [area("Ops", "Bake", "Baking")]).raw);
    expect(out.meeting.alsoOrgs).toEqual([{ site: "Weipa", department: "Ops", area: "Baking" }, { site: "Gove", department: "Ops", area: "Bake" }]);
  });
  it("nothing moved: the same string, and the columns as they were — an old board's empty columns are not filled in", () => {
    const was = raw({ site: "Weipa", department: "Ops", area: "Bake" });
    const cols = { department: "Ops", area: "", team: "" };
    const out = boardAfterRenames("Weipa", was, cols, [area("Ops", "Pack", "Packing")]);
    expect(out.raw).toBe(was);
    expect(out).toMatchObject(cols);
  });
  it("settings that cannot be read: the columns still move", () => {
    expect(boardAfterRenames("Weipa", "{not json", { department: "Ops", area: "Bake", team: "" }, [dept("Ops", "Operations")])).toEqual({ raw: "{not json", department: "Operations", area: "Bake", team: "" });
  });
});
