// A team's roster (cards proposal 2026-12-15, piece 1, stage 2).
import { describe, expect, it } from "vitest";
import { parseTeams, serializeTeams, TeamDef } from "../../../shared/schema/teams";
import { retyped } from "../../../shared/schema/namedIds";
import { buildMeetingSection, parseMeetingInfo } from "../../../shared/schema/meeting";
import {
  areaKey,
  areasToAdd,
  clearRoster,
  coverByPlace,
  coveredTeams,
  followersOf,
  followSitePattern,
  followSitePatternInBlob,
  LibraryPattern,
  patternIdAt,
  PLACE_PREFIX,
  placeIds,
  placesWithIds,
  teamsOnPlaces,
  placeOnPattern,
  sitePatternFor,
  storedParticipantCrews,
  teamOfBlob,
  withMemberPlaces,
  withTeamMembers,
  withTeamsOwnRoster,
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
    expect(p).toEqual({ id: "rp-first-0", name: "4-crew", pattern: "2D-2N-4O", baseDate: "2026-01-05", places: ["A", "B", "C"], named: [{ name: "A" }, { name: "B" }, { name: "C" }], dayStart: "06:00" });
  });
  it("keeps the identity, and stores the places under the key every build reads", () => {
    const stored = JSON.parse(serializeSitePatterns([{ id: "rp1", name: " Days ", pattern: "5D-2O", baseDate: "", places: ["1", "2"], named: [{ id: "p1", name: "1" }, { id: "p2", name: "2" }], dayStart: "" }]));
    expect(stored).toEqual([{ id: "rp1", name: "Days", pattern: "5D-2O", baseDate: "", crews: ["1", "2"], places: [{ id: "p1", name: "1" }, { id: "p2", name: "2" }], dayStart: "" }]);
    expect(parseSitePatterns(JSON.stringify(stored))[0].id).toBe("rp1");
  });
  it("does not keep a blank card, and never throws on bad text", () => {
    expect(serializeSitePatterns([{ id: "x", name: "", pattern: "", baseDate: "", places: [], named: [], dayStart: "" }])).toBe("[]");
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

describe("a pattern's identity", () => {
  it("is the stored one, or one from its position that every reader agrees on", () => {
    expect(patternIdAt("rp1", 3)).toBe("rp1");
    expect(patternIdAt("", 3)).toBe("rp-first-3");
    expect(patternIdAt(undefined, 0)).toBe("rp-first-0");
    const stored = JSON.stringify([{ name: "a", pattern: "2D" }, { id: "x", name: "b", pattern: "2N" }]);
    expect(parseSitePatterns(stored).map((p) => p.id)).toEqual(["rp-first-0", "x"]);
  });
});

describe("a meeting follows the site's pattern", () => {
  const CONT: LibraryPattern = { id: "cont", name: "Continuous", pattern: "2D-2N-4O", baseDate: "2026-07-13", crews: ["Curtis", "Quion", "Keppel", "Heron"] };
  const DAYS: LibraryPattern = { id: "days", name: "Days", pattern: "5D-2O", baseDate: "", crews: ["1", "2"] };
  const old = { category: "shiftly", rosterPattern: "2D-2N-4O", crewList: "A,B,C,D", baseStartDate: "2026-01-05" };

  it("a meeting saved before identities follows the site's ONLY pattern of that text, and takes its places and base date", () => {
    const { config, link } = followSitePattern(old, [CONT, DAYS], true);
    expect(link).toEqual({ state: "follows", id: "cont", name: "Continuous" });
    expect(config).toMatchObject({ rosterPattern: "2D-2N-4O", crewList: "Curtis,Quion,Keppel,Heron", baseStartDate: "2026-07-13", rosterPatternId: "cont" });
    expect(old.crewList).toBe("A,B,C,D"); // the input is not changed
  });
  it("a meeting that names its pattern follows it through a change of the pattern's text", () => {
    const named = { ...old, rosterPatternId: "cont" };
    const changed = { ...CONT, pattern: "4D-4O" };
    expect(followSitePattern(named, [changed], true).config).toMatchObject({ rosterPattern: "4D-4O", rosterPatternId: "cont" });
  });
  it("comes back unchanged — the same object — when the copy is already the site's", () => {
    const current = { category: "shiftly", rosterPattern: "2D-2N-4O", crewList: "Curtis,Quion,Keppel,Heron", baseStartDate: "2026-07-13", rosterPatternId: "cont" };
    expect(followSitePattern(current, [CONT], true).config).toBe(current);
  });
  it("a pattern with no base date leaves the meeting's own", () => {
    const m = { category: "daily", rosterPattern: "5D-2O", crewList: "1,2", baseStartDate: "2026-03-02" };
    expect(followSitePattern(m, [DAYS], true).config).toMatchObject({ baseStartDate: "2026-03-02", rosterPatternId: "days" });
  });
  it("where two of the site's patterns share the text, only an exact copy of one follows it", () => {
    const twin: LibraryPattern = { ...CONT, id: "cont2", name: "Continuous B", baseDate: "2026-07-20" };
    expect(sitePatternFor(old, [CONT, twin])).toBeNull(); // neither is the meeting's own copy
    const copyOfTwin = { ...old, crewList: "Curtis, Quion, Keppel, Heron", baseStartDate: "2026-07-20" };
    expect(sitePatternFor(copyOfTwin, [CONT, twin])?.id).toBe("cont2");
  });
  it("a meeting whose pattern the site does not have keeps its own, and says so", () => {
    const out = followSitePattern({ ...old, rosterPattern: "7D-7O" }, [CONT], true);
    expect(out.link).toEqual({ state: "own", pattern: "7D-7O" });
    expect(out.config.crewList).toBe("A,B,C,D");
  });
  it("a meeting that named a pattern since removed falls back to its text, then to its own", () => {
    const named = { ...old, rosterPatternId: "gone" };
    expect(followSitePattern(named, [CONT], true).link).toMatchObject({ state: "follows", id: "cont" });
    expect(followSitePattern(named, [DAYS], true).link).toEqual({ state: "own", pattern: "2D-2N-4O" });
  });
  it("a meeting that is not rostered is left alone", () => {
    const weekly = { category: "weekly", rosterPattern: "2D-2N-4O" };
    expect(followSitePattern(weekly, [CONT], false)).toEqual({ config: weekly, link: { state: "none" } });
    expect(followSitePattern({ category: "daily" }, [CONT], true).link).toEqual({ state: "none" });
  });
  it("over a whole settings blob: the rest of the blob is kept, and an unchanged or unreadable one comes back as it was", () => {
    const raw = JSON.stringify({ title: "Start of shift", config: old, org: { site: "Weipa" } });
    const out = followSitePatternInBlob(raw, [CONT]);
    const blob = JSON.parse(out.raw);
    expect(blob.title).toBe("Start of shift");
    expect(blob.org).toEqual({ site: "Weipa" });
    expect(blob.config.crewList).toBe("Curtis,Quion,Keppel,Heron");
    expect(followSitePatternInBlob(out.raw, [CONT]).raw).toBe(out.raw);
    expect(followSitePatternInBlob("{not json", [CONT])).toEqual({ raw: "{not json", link: { state: "none" } });
    const weekly = JSON.stringify({ config: { category: "weekly", rosterPattern: "2D-2N-4O" } });
    expect(followSitePatternInBlob(weekly, [CONT]).raw).toBe(weekly);
  });
});

describe("a participant's place comes from their team", () => {
  const teams = [team("Ops", "Bake", "Red", "cont", "Curtis"), team("Ops", "Bake", "Fitters", "days", "1"), team("Ops", "Bake", "Office")];
  const seat = (name: string) => ({ department: "Ops", area: "Bake", team: name });

  it("their team's place, when the team is on the meeting's pattern", () => {
    expect(placeOnPattern(seat("Red"), teams, "cont")).toBe("Curtis");
    expect(placeOnPattern(seat("red"), teams, "cont")).toBe("Curtis"); // a team is matched case-blind
  });
  it("none — every occurrence is theirs — with no team, a team with no roster, or one on another pattern", () => {
    expect(placeOnPattern(undefined, teams, "cont")).toBe("");
    expect(placeOnPattern(seat(""), teams, "cont")).toBe("");
    expect(placeOnPattern(seat("Office"), teams, "cont")).toBe("");
    expect(placeOnPattern(seat("Fitters"), teams, "cont")).toBe(""); // on the days pattern
    expect(placeOnPattern(seat("Gone"), teams, "cont")).toBe(""); // a team since removed
    expect(placeOnPattern(seat("Red"), teams, "")).toBe(""); // a meeting on a roster of its own
  });

  const blob = (participants: unknown[]) => JSON.stringify({ title: "Start of shift", meeting: { owner: { whoId: "o", who: "Owner" }, participants } });
  const placeOf = (whoId: string) => ({ a: "Curtis", b: "" })[whoId] ?? "";

  it("replaces a crew set by hand with the team's place, and drops it where there is none", () => {
    const out = JSON.parse(withMemberPlaces(blob([{ whoId: "a", who: "Ann", crew: "B" }, { whoId: "b", who: "Bob", crew: "A" }]), placeOf));
    expect(out.meeting.participants).toEqual([{ whoId: "a", who: "Ann", crew: "Curtis" }, { whoId: "b", who: "Bob" }]);
    expect(out.meeting.owner).toEqual({ whoId: "o", who: "Owner" });
    expect(out.title).toBe("Start of shift");
  });
  it("the tick wins: every occurrence, whatever their team's roster", () => {
    const out = JSON.parse(withMemberPlaces(blob([{ whoId: "a", who: "Ann", always: true }]), placeOf));
    expect(out.meeting.participants).toEqual([{ whoId: "a", who: "Ann", always: true }]);
  });
  it("comes back as it was — the same string — when nothing differs, or there is nobody", () => {
    const current = blob([{ whoId: "a", who: "Ann", crew: "Curtis" }, { whoId: "b", who: "Bob" }]);
    expect(withMemberPlaces(current, placeOf)).toBe(current);
    const empty = JSON.stringify({ title: "x", meeting: {} });
    expect(withMemberPlaces(empty, placeOf)).toBe(empty);
    expect(withMemberPlaces("{not json", placeOf)).toBe("{not json");
  });
  it("the crews once set by hand are read from the stored blob, for the list in Settings", () => {
    expect(storedParticipantCrews(blob([{ whoId: "a", who: "Ann", crew: "B" }, { whoId: "b", who: "Bob" }]))).toEqual([{ who: "Ann", crew: "B" }]);
    expect(storedParticipantCrews("{not json")).toEqual([]);
  });
});

describe("a participant as stored (shared/schema/meeting.ts)", () => {
  it("is written with the tick and never with a crew, and read back", () => {
    const info = parseMeetingInfo(
      JSON.stringify({ meeting: { org: { site: "Weipa", department: "", area: "" }, participants: [{ whoId: "a", who: "Ann", crew: "Curtis" }, { whoId: "b", who: "Bob", always: true }] } })
    )!;
    expect(info.participants).toEqual([{ whoId: "a", who: "Ann", crew: "Curtis" }, { whoId: "b", who: "Bob", crew: "", always: true }]);
    const section = buildMeetingSection(info)!;
    expect(section.participants).toEqual([{ whoId: "a", who: "Ann" }, { whoId: "b", who: "Bob", always: true }]);
  });
});

describe("a team's own board takes its roster from the team", () => {
  const CONT: LibraryPattern = { id: "cont", name: "Continuous", pattern: "2D-2N-4O", baseDate: "2026-07-13", crews: ["Curtis", "Quion", "Keppel", "Heron"] };
  const DAYS: LibraryPattern = { id: "days", name: "Days", pattern: "5D-2O", baseDate: "", crews: ["1", "2"] };
  const red = team("Ops", "Bake", "Red", "cont", "Quion");
  const office = team("Ops", "Bake", "Office");

  it("the team's pattern and only its place", () => {
    expect(withTeamsOwnRoster({ category: "shiftly" }, red, true)).toEqual({ category: "shiftly", rosterPatternId: "cont", onlyCrew: "Quion" });
  });
  it("…over whatever roster the board named before, and it follows a team moved to another place", () => {
    const was = { category: "shiftly", rosterPatternId: "days", onlyCrew: "1" };
    expect(withTeamsOwnRoster(was, { ...red, place: "Heron" }, true)).toMatchObject({ rosterPatternId: "cont", onlyCrew: "Heron" });
  });
  it("a board that is no team's — or whose team has no roster — plans every place", () => {
    const shared = { category: "shiftly", rosterPatternId: "cont" };
    expect(withTeamsOwnRoster(shared, undefined, true)).toBe(shared);
    expect(withTeamsOwnRoster({ ...shared, onlyCrew: "Quion" }, undefined, true)).toEqual(shared); // no longer a team's
    expect(withTeamsOwnRoster({ ...shared, onlyCrew: "Quion" }, office, true)).toEqual(shared);
    expect(withTeamsOwnRoster({ category: "weekly" }, red, false)).toEqual({ category: "weekly" }); // not on a roster
  });
  it("finds the blob's team under its department and area, case-blind", () => {
    const blob = { meeting: { org: { site: "Weipa", department: "Ops", area: "Bake", team: "red" } } };
    expect(teamOfBlob(blob, [red, office])?.team).toBe("Red");
    expect(teamOfBlob({ meeting: { org: { site: "Weipa", department: "Ops", area: "Pack", team: "Red" } } }, [red])).toBeUndefined();
    expect(teamOfBlob({ meeting: { org: { site: "Weipa", department: "Ops", area: "Bake" } } }, [red])).toBeUndefined();
  });
  it("over a whole blob: a team's own board with no roster of its own comes out on the team's pattern, places and place", () => {
    const raw = JSON.stringify({ title: "Red huddle", config: { category: "shiftly" }, meeting: { org: { site: "Weipa", department: "Ops", area: "Bake", team: "Red" } } });
    const out = followSitePatternInBlob(raw, [CONT, DAYS], [red, office]);
    expect(out.link).toEqual({ state: "follows", id: "cont", name: "Continuous" });
    expect(JSON.parse(out.raw).config).toEqual({ category: "shiftly", rosterPattern: "2D-2N-4O", crewList: "Curtis,Quion,Keppel,Heron", baseStartDate: "2026-07-13", rosterPatternId: "cont", onlyCrew: "Quion" });
    expect(followSitePatternInBlob(out.raw, [CONT, DAYS], [red, office]).raw).toBe(out.raw); // settled
  });
  it("…and with the team taken off its roster, the board plans every place of the pattern it last had", () => {
    const raw = JSON.stringify({ config: { category: "shiftly", rosterPattern: "2D-2N-4O", crewList: "Curtis,Quion,Keppel,Heron", baseStartDate: "2026-07-13", rosterPatternId: "cont", onlyCrew: "Quion" }, meeting: { org: { site: "Weipa", department: "Ops", area: "Bake", team: "Red" } } });
    expect(JSON.parse(followSitePatternInBlob(raw, [CONT], [{ ...red, pattern: "", place: "" }]).raw).config.onlyCrew).toBeUndefined();
  });
});

describe("the teams a meeting covers, and their people attending (O-4c)", () => {
  // Ben's case: an area with four teams on Continuous and two on day shift
  const teams = [
    team("Ops", "Bake", "Curtis crew", "cont", "Curtis"),
    team("Ops", "Bake", "Quion crew", "cont", "Quion"),
    team("Ops", "Bake", "Keppel crew", "cont", "Keppel"),
    team("Ops", "Bake", "Heron crew", "cont", "Heron"),
    team("Ops", "Bake", "Fitters", "days", "1"),
    team("Ops", "Bake", "Sparkies", "days", "2"),
    team("Ops", "Pack", "Pack Curtis", "cont", "Curtis"),
    team("Maint", "Shop", "Shop Curtis", "cont", "Curtis"),
  ];
  const names = (org: { department: string; area: string; team?: string }, id: string) => coveredTeams(teams, org, id).map((t) => t.team);

  it("an area's board on Continuous covers its four Continuous teams, not its two day-shift teams", () => {
    expect(names({ department: "Ops", area: "Bake" }, "cont")).toEqual(["Curtis crew", "Quion crew", "Keppel crew", "Heron crew"]);
    expect(names({ department: "Ops", area: "Bake" }, "days")).toEqual(["Fitters", "Sparkies"]);
  });
  it("a department's board covers its areas' teams; a site's, every department's; a team's own, that team", () => {
    expect(names({ department: "Ops", area: "" }, "cont")).toHaveLength(5);
    expect(names({ department: "", area: "" }, "cont")).toHaveLength(6);
    expect(names({ department: "Ops", area: "Bake", team: "quion crew" }, "cont")).toEqual(["Quion crew"]);
  });
  it("a meeting on no site pattern covers nobody", () => {
    expect(names({ department: "Ops", area: "Bake" }, "")).toEqual([]);
  });
  it("place by place, in the pattern's order, with a gap where no team is", () => {
    const three = coveredTeams(teams, { department: "Ops", area: "Bake" }, "cont").filter((t) => t.place !== "Heron");
    expect(coverByPlace(three, ["Curtis", "Quion", "Keppel", "Heron"])).toEqual([
      { place: "Curtis", teams: ["Curtis crew"] },
      { place: "Quion", teams: ["Quion crew"] },
      { place: "Keppel", teams: ["Keppel crew"] },
      { place: "Heron", teams: [] },
    ]);
  });

  const blob = (meeting: object) => JSON.stringify({ title: "Start of shift", meeting });
  const members = [
    { whoId: "a", who: "Ann", place: "Curtis" },
    { whoId: "b", who: "Bob", place: "Quion" },
    { whoId: "o", who: "Owner", place: "Curtis" },
    { whoId: "h", who: "Hand", place: "Keppel" },
  ];
  const ORG = { site: "Weipa", department: "Ops", area: "Bake" };

  it("with the tick, the members attend — each on their team's place, marked as coming through a team", () => {
    const raw = blob({ org: ORG, owner: { whoId: "o", who: "Owner" }, teamsAttend: true, participants: [{ whoId: "h", who: "Hand", always: true }] });
    let asked: unknown = null;
    const out = JSON.parse(withTeamMembers(raw, (org) => ((asked = org), members)));
    expect(asked).toEqual({ department: "Ops", area: "Bake" });
    expect(out.meeting.participants).toEqual([
      { whoId: "h", who: "Hand", always: true }, // added by hand: their own row and tick stand
      { whoId: "a", who: "Ann", crew: "Curtis", viaTeam: true },
      { whoId: "b", who: "Bob", crew: "Quion", viaTeam: true },
      // the owner attends everything already and is not listed twice
    ]);
  });
  it("without the tick nobody is added, and the same string comes back", () => {
    const raw = blob({ org: ORG, participants: [{ whoId: "h", who: "Hand" }] });
    expect(withTeamMembers(raw, () => members)).toBe(raw);
    const none = blob({ org: ORG, teamsAttend: true });
    expect(withTeamMembers(none, () => [])).toBe(none);
  });
  it("anything derived that found its way into the stored blob is dropped, never kept", () => {
    const raw = blob({ org: ORG, participants: [{ whoId: "x", who: "Left the team", viaTeam: true }, { whoId: "h", who: "Hand" }] });
    expect(JSON.parse(withTeamMembers(raw, () => members)).meeting.participants).toEqual([{ whoId: "h", who: "Hand" }]);
  });
  it("a team's own board asks for that team's members", () => {
    let asked: unknown = null;
    withTeamMembers(blob({ org: { ...ORG, team: "Quion crew" }, teamsAttend: true }), (org) => ((asked = org), []));
    expect(asked).toEqual({ department: "Ops", area: "Bake", team: "Quion crew" });
  });
  it("as stored: the tick is written, and nobody who came through a team", () => {
    const info = parseMeetingInfo(blob({ org: ORG, teamsAttend: true, participants: [{ whoId: "h", who: "Hand" }, { whoId: "a", who: "Ann", crew: "Curtis", viaTeam: true }] }))!;
    expect(info.teamsAttend).toBe(true);
    expect(info.participants.map((p) => p.who)).toEqual(["Hand", "Ann"]); // every reader sees both
    const section = buildMeetingSection(info)!;
    expect(section.participants).toEqual([{ whoId: "h", who: "Hand" }]);
    expect(section.teamsAttend).toBe(true);
    // a meeting whose only attendees come through its teams is still a meeting with settings
    expect(parseMeetingInfo(blob({ teamsAttend: true }))).not.toBeNull();
  });
});

describe("a place keeps its teams when it is renamed (2026-12-29)", () => {
  const onC = team("Ops", "Bake", "Green", "rot", "C");
  const before = placesWithIds(["A", "B", "C", "D"], undefined);
  const mint = (n: string) => `pl-${n}`;
  const pattern = (named: ReturnType<typeof placesWithIds>) => [{ id: "rot", named }];

  it("a team saved before places had ids follows the rename", () => {
    const now = retyped(PLACE_PREFIX, before, ["A", "B", "Blue", "D"], mint);
    const [t] = teamsOnPlaces([onC], pattern(now));
    expect(t.place).toBe("Blue");
    expect(t.placeId).toBe("p:c");
    expect(rosterGrid("rot", now.map((p) => p.name), [t], AREAS)[0].strays).toEqual([]);
  });
  it("the id is saved with the team and read back", () => {
    const [t] = teamsOnPlaces([onC], pattern(before));
    expect(parseTeams(serializeTeams([t]))[0].placeId).toBe("p:c");
  });
  it("a new place under an old name does not take the team that has an id", () => {
    const renamed = retyped(PLACE_PREFIX, before, ["A", "B", "Blue", "D"], mint);
    const again = retyped(PLACE_PREFIX, renamed, ["A", "B", "Blue", "D", "C"], mint);
    const old = { ...onC, placeId: "p:c" };
    const fresh = { ...team("Ops", "Bake", "New", "rot", "C"), placeId: "pl-C" };
    expect(teamsOnPlaces([old, fresh], pattern(again)).map((t) => t.place)).toEqual(["Blue", "C"]);
    expect(new Set(placeIds(again)).size).toBe(5);
  });
  it("places put in another order move no team", () => {
    const now = retyped(PLACE_PREFIX, before, ["C", "A", "D", "B"], mint);
    expect(teamsOnPlaces([onC], pattern(now))[0].place).toBe("C");
  });
  it("a team on a place that was taken out keeps the name it had", () => {
    const now = retyped(PLACE_PREFIX, before, ["A", "B"], mint);
    expect(teamsOnPlaces([onC], pattern(now))).toEqual([onC]);
  });
  it("a rename made by an older build, which keeps the names alone, is followed", () => {
    const stored = [{ id: "p:a", name: "A" }, { id: "p:b", name: "B" }, { id: "p:c", name: "C" }];
    const now = placesWithIds(["A", "B", "Blue"], stored);
    expect(teamsOnPlaces([onC], pattern(now))[0].place).toBe("Blue");
  });
  it("moving a team, or taking it off, never leaves the old place's id on it", () => {
    const has = { ...onC, placeId: "p:c" };
    expect(setRoster([has], "Ops", "Bake", "Green", "rot", "A", "p:a")[0]).toMatchObject({ place: "A", placeId: "p:a" });
    expect(clearRoster([has], "Ops", "Bake", "Green")[0]).not.toHaveProperty("placeId");
    expect(teamsAfterPatternRemoved([has], "rot")[0]).not.toHaveProperty("placeId");
  });
});
