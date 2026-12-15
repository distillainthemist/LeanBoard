// A team's roster (cards proposal 2026-12-15, piece 1, stage 2).
import { describe, expect, it } from "vitest";
import { TeamDef } from "../../../shared/schema/teams";
import {
  areaKey,
  areasToAdd,
  clearRoster,
  followersOf,
  gapsIn,
  parseSitePatterns,
  placesOf,
  rosterGrid,
  rosterWords,
  serializeSitePatterns,
  setRoster,
  teamsAfterPatternRemoved,
  teamsToPlace,
  unrostered,
} from "../../../shared/schema/teamRosters";

const team = (department: string, area: string, name: string, pattern = "", place = ""): TeamDef => ({ department, area, team: name, owners: [], pattern, place });
const AREAS = [
  { department: "Ops", area: "Bake" },
  { department: "Ops", area: "Pack" },
  { department: "Maint", area: "Shop" },
];
const PLACES = ["A", "B", "C", "D"];

describe("a site's patterns", () => {
  it("reads a pattern stored before it had an identity, and its crews as places", () => {
    const [p] = parseSitePatterns(JSON.stringify([{ name: "4-crew", pattern: "2D-2N-4O", baseDate: "2026-01-05", crews: ["A", "B", " C ", "a"], dayStart: "06:00" }]));
    expect(p).toEqual({ id: "", name: "4-crew", pattern: "2D-2N-4O", baseDate: "2026-01-05", places: ["A", "B", "C"], dayStart: "06:00" });
  });
  it("keeps the identity, and stores the places under the key every build reads", () => {
    const stored = JSON.parse(serializeSitePatterns([{ id: "rp1", name: " Days ", pattern: "5D-2O", baseDate: "", places: ["1", "2"], dayStart: "" }]));
    expect(stored).toEqual([{ id: "rp1", name: "Days", pattern: "5D-2O", baseDate: "", crews: ["1", "2"], dayStart: "" }]);
    expect(parseSitePatterns(JSON.stringify(stored))[0].id).toBe("rp1");
  });
  it("does not keep a blank card, and never throws on bad text", () => {
    expect(serializeSitePatterns([{ id: "x", name: "", pattern: "", baseDate: "", places: [], dayStart: "" }])).toBe("[]");
    expect(parseSitePatterns("{not json")).toEqual([]);
    expect(parseSitePatterns(null)).toEqual([]);
  });
  it("reads the older handover time as the day start", () => {
    expect(parseSitePatterns(JSON.stringify([{ name: "x", pattern: "2D", handovers: ["07:00"] }]))[0].dayStart).toBe("07:00");
  });
  it("places: trimmed, no blanks, no second of a name", () => {
    expect(placesOf(" A, B ,,b, C")).toEqual(["A", "B", "C"]);
  });
});

describe("a team takes a pattern and a place", () => {
  const teams = [team("Ops", "Bake", "Red"), team("Ops", "Bake", "Blue"), team("Ops", "Pack", "Red")];
  it("sets, moves and clears one team only", () => {
    const set = setRoster(teams, "Ops", "Bake", "red", "rp1", "A");
    expect(set[0]).toMatchObject({ pattern: "rp1", place: "A" });
    expect(set[2]).toMatchObject({ pattern: "", place: "" }); // Pack's Red is another team
    expect(clearRoster(set, "Ops", "Bake", "Red")[0]).toMatchObject({ pattern: "", place: "" });
  });
  it("counts a pattern's followers", () => {
    const set = setRoster(setRoster(teams, "Ops", "Bake", "Red", "rp1", "A"), "Ops", "Pack", "Red", "rp1", "A");
    expect(followersOf(set, "rp1")).toBe(2);
    expect(followersOf(set, "")).toBe(0);
  });
  it("a pattern removed leaves its teams with no roster", () => {
    const set = setRoster(setRoster(teams, "Ops", "Bake", "Red", "rp1", "A"), "Ops", "Bake", "Blue", "rp2", "1");
    const after = teamsAfterPatternRemoved(set, "rp1");
    expect(after[0]).toMatchObject({ pattern: "", place: "" });
    expect(after[1]).toMatchObject({ pattern: "rp2", place: "1" });
  });
  it("no roster: none chosen, or a pattern the site no longer has", () => {
    const set = [team("Ops", "Bake", "Red", "rp1", "A"), team("Ops", "Bake", "Blue", "gone", "A"), team("Ops", "Bake", "Days")];
    expect(unrostered(set, ["rp1"]).map((t) => t.team)).toEqual(["Blue", "Days"]);
  });
});

describe("a pattern's grid", () => {
  const teams = [
    team("Ops", "Bake", "Red", "rot", "A"),
    team("Ops", "Bake", "Blue", "rot", "b"),
    team("Ops", "Bake", "Green", "rot", "C"),
    team("Ops", "Bake", "Fitters", "days", "1"),
    team("Ops", "Bake", "Sparkies", "days", "2"),
    team("Ops", "Bake", "Office"),
    team("Ops", "Pack", "Days"),
  ];
  it("shows an area only once it has a team on the pattern", () => {
    const rows = rosterGrid("rot", PLACES, teams, AREAS);
    expect(rows.map((r) => r.area)).toEqual(["Bake"]);
  });
  it("one cell a place, a place read case-blind, and a gap where no team is", () => {
    const [bake] = rosterGrid("rot", PLACES, teams, AREAS);
    expect(bake.cells).toEqual([
      { place: "A", teams: ["Red"] },
      { place: "B", teams: ["Blue"] },
      { place: "C", teams: ["Green"] },
      { place: "D", teams: [] },
    ]);
    expect(gapsIn([bake])).toBe(1);
  });
  it("an area with two sets of teams is a row in each pattern's grid", () => {
    const days = rosterGrid("days", ["1", "2"], teams, AREAS);
    expect(days.map((r) => r.area)).toEqual(["Bake"]);
    expect(days[0].cells.map((c) => c.teams)).toEqual([["Fitters"], ["Sparkies"]]);
    expect(gapsIn(days)).toBe(0);
    // and the rotating grid's gap is still its own
    expect(gapsIn(rosterGrid("rot", PLACES, teams, AREAS))).toBe(1);
  });
  it("two teams may share a place", () => {
    const both = [...teams, team("Ops", "Bake", "Red 2", "rot", "A")];
    expect(rosterGrid("rot", PLACES, both, AREAS)[0].cells[0].teams).toEqual(["Red", "Red 2"]);
  });
  it("a team whose place is no longer one of the pattern's is a stray, not lost", () => {
    const [bake] = rosterGrid("rot", ["A", "B"], teams, AREAS);
    expect(bake.strays).toEqual([{ team: "Green", place: "C" }]);
  });
  it("an area just added is a row of gaps, in the tree's order", () => {
    const rows = rosterGrid("rot", PLACES, teams, AREAS, new Set([areaKey({ department: "Ops", area: "Pack" })]));
    expect(rows.map((r) => r.area)).toEqual(["Bake", "Pack"]);
    expect(gapsIn([rows[1]])).toBe(4);
  });
  it("offers a team with no roster, and an area that has one and is not yet a row", () => {
    const ids = ["rot", "days"];
    expect(teamsToPlace(teams, { department: "Ops", area: "Bake" }, ids)).toEqual(["Office"]);
    const rows = rosterGrid("days", ["1", "2"], teams, AREAS);
    expect(areasToAdd(rows, teams, AREAS, ids).map((a) => a.area)).toEqual(["Pack"]);
    // Bake is already a row; Shop has no team at all
  });
  it("a team's roster in words", () => {
    const pats = [{ id: "rot", name: "4-crew rotating" }];
    expect(rosterWords(teams[0], pats)).toBe("4-crew rotating · A");
    expect(rosterWords(teams[5], pats)).toBe("");
    expect(rosterWords(teams[3], pats)).toBe(""); // a pattern this list does not hold
  });
});
