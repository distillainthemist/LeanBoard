// The work on places, run over the real stores and an in-memory Dataverse
// (the harness's): setting up, renaming, moving, archiving, and what an
// old name nobody knows comes to (Ben, 2026-12-29).
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  const g = globalThis as unknown as { window?: unknown; dispatchEvent?: unknown };
  g.window ??= globalThis;
  g.dispatchEvent ??= () => true;
});
vi.mock("@microsoft/power-apps/data", async () => await import("../../harness/dataverseStub"));

vi.mock("../runtime", () => ({ currentViewer: () => null }));

import { dump } from "../../harness/dataverseStub";
import { priorityKey } from "../../../shared/schema/actionLinks";
import { orgRef } from "../../../shared/schema/orgAddress";
import { serializeDepartments } from "../../../shared/schema/meeting";
import { scopeTokens } from "../actions/orgStamp";
import { countUnstamped, restampAllOpen } from "../store/actionOrgs";
import { openActionsInOrg } from "../store/actions";
import { saveMeetingBoard } from "../store/boards";
import { APP_ROW, allSiteOwners, orgJson, userPrefsJson } from "../store/config";
import { readInstance } from "../store/instances";
import { heldAt, itsNow, keepPlaces, keepRetired, levelAll, moveEverything, placesSetUp, previewSetUp, renamePlaces, setArchived, setUp, unplaced } from "../store/placeWork";
import { SiteTree, likeness, parseKept, putBack, takenOut } from "../store/placeTree";
import { dropNames, placesAfresh } from "../store/places";

type Row = Record<string, unknown>;
const T = (name: string) => dump(name) as Row[];
const one = (name: string, id: string) => T(name).find((r) => Object.values(r).includes(id))!;
const json = (v: unknown) => JSON.parse(String(v));
const at = (site: string, department = "", area = "", company = "PacOps"): Row => ({ ben_company: company, ben_site: site, ben_department: department, ben_area: area });

function seed(): void {
  const put = (name: string, rows: Row[]) => T(name).splice(0, T(name).length, ...rows.map((r, i) => ({ [`${name.replace(/(priorit|compan)ies$/, "$1y").replace(/ses$/, "s").replace(/s$/, "")}id`]: `${name}-${i}`, ...r })));
  put("ben_ltkplaces", []);
  put("ben_ltksitesettingses", [
    { ben_ltksitesettingsid: "s0", ben_site: APP_ROW, ben_companies: '["PacOps","Atlantic"]', ben_orgowners: '{"companies":{"PacOps":{"whoId":"u1","who":"A"}}}', ben_orgvisions: '{"companies":{"PacOps":"Best"}}', ben_improvementsettings: '{"methods":["DMAIC"],"standardRoles":[{"key":"lead","people":{"Weipa":[{"whoId":"u1"}]}}]}' },
    {
      ben_ltksitesettingsid: "s1", ben_site: "Weipa", ben_company: "PacOps",
      ben_departments: '[{"department":"Mining","areas":["Bake","Crush"]},{"department":"Port","areas":["Bake"]}]',
      ben_teams: '[{"department":"Mining","area":"Bake","team":"Red","owners":[]}]',
      ben_orgowners: '{"departments":{"Mining":{"whoId":"u2"}},"areas":{"Mining/Bake":{"whoId":"u3"}}}',
      ben_orgvisions: '{"site":"v","departments":{"Mining":"Dig"}}',
      ben_problemorder: '{"PacOps|Weipa|Mining|":{"order":["a"],"backlog":[]}}',
    },
    { ben_ltksitesettingsid: "s2", ben_site: "Gove", ben_company: "PacOps", ben_departments: '[{"department":"Smelter","areas":[]}]' },
  ]);
  put("ben_ltkpriorities", [
    { ben_ltkpriorityid: "g1", ben_priorityid: "pr1", ben_statement: "One", ...at("Weipa", "Mining", "Bake") },
    { ben_ltkpriorityid: "g2", ben_priorityid: "pr2", ben_statement: "Two", ...at("Weipa", "Mnng", "Bake") },
    { ben_ltkpriorityid: "g3", ben_priorityid: "pr3", ben_statement: "Three", ...at("Weipa") },
  ]);
  put("ben_ltkpriorityassignments", [
    { ben_ltkpriorityassignmentid: "a1", _ben_priority_value: "g3", ...at("Weipa", "Mining") },
    { ben_ltkpriorityassignmentid: "a2", _ben_priority_value: "g3", ...at("Weipa", "Port") },
  ]);
  put("ben_ltkinitiatives", [{ ben_ltkinitiativeid: "i1", ben_initiativeid: "in1", ben_name: "I", ...at("Weipa", "Mining", "Bake"), ben_kind: "problem", ben_problemjson: '{"team":"Red"}', ben_alsoorgsjson: '[{"company":"PacOps","site":"Gove","department":"Smelter","area":""}]' }]);
  put("ben_ltkboards", [{ ben_ltkboardid: "b1", ben_boardid: "bd1", ben_name: "Daily", ben_site: "Weipa", ben_department: "Mining", ben_occurrencesettings: '{"title":"Daily","meeting":{"org":{"site":"Weipa","department":"Mining","area":""}}}', ben_manifestjson: JSON.stringify({ slots: [
    { id: "x", type: "PrioritiesCard", settingsJSON: { config: { prSite: "Weipa", prDepartment: "Mining", prArea: "", prView: "simple" } } },
    { id: "y", type: "AdvancedConditions", settingsJSON: JSON.stringify({ advConditions: { site: "Weipa", groups: [{ id: "g", department: "Mining", area: "Bake", name: "", rows: [{ id: "r", kind: "team", team: "Red" }] }] } }) },
  ] }) }]);
  put("ben_ltkpeoples", [{ ben_ltkpeopleid: "u1", ben_whoid: "u1", ben_who: "A", ben_site: "Weipa", ben_department: "Mining", ben_area: "Bake", ben_team: "Red" }]);
  put("ben_ltkmessages", [{ ben_ltkmessageid: "m1", ...at("Weipa", "Mining", "Bake"), ben_team: "Red" }]);
  put("ben_ltkmessagemarks", [{ ben_ltkmessagemarkid: "k1", ...at("Weipa", "Mining"), ben_detailjson: '{"orgs":["PacOps|Weipa|Mining|Bake|Red"]}' }]);
  put("ben_ltkpillars", [{ ben_ltkpillarid: "pl1", ben_company: "PacOps", ben_name: "Safety", ben_sitenamesjson: '{"Weipa":"Zero harm"}' }]);
  put("ben_ltkprocessnodes", [{ ben_ltkprocessnodeid: "n1", ben_nodeid: "n1", ben_site: "Weipa", ben_name: "Weipa", ben_level: "0" }, { ben_ltkprocessnodeid: "n2", ben_nodeid: "n2", ben_site: "Weipa", ben_name: "Mining", ben_level: "1" }]);
  put("ben_ltkvaluedrivers", [{ ben_ltkvaluedriverid: "v1", ben_site: "Weipa", ben_name: "Tonnes" }]);
  put("ben_ltkhealthchecks", [{ ben_ltkhealthcheckid: "h1", ben_site: "Weipa", ben_scopekey: "pillar:p|org:PacOps|Weipa|Mining|" }]);
  put("ben_ltkactions", [{ ben_ltkactionid: "ac1", ben_actionid: "ac1", ben_instanceid: priorityKey("pr3", "PacOps|Weipa|Mining|") }]);
  put("ben_ltkboardinstances", []);
  put("ben_ltkuserprefses", []);
  dropNames();
}
beforeEach(seed);
const place = async (site: string, department = "", area = "") => (await placesAfresh()).named(orgRef("", site, department, area))!;
const wrote = (r: { written: object }) => Object.values(r.written).reduce((a: number, b) => a + (b as number), 0);

describe("setting up", () => {
  it("says what it will do and writes nothing", async () => {
    const r = await previewSetUp();
    expect(r.places).toBe(11);
    expect(r.unplaced.map((u) => [u.at.department, u.counts])).toEqual([["Mnng", { priorities: 1 }]]);
    expect(wrote(r)).toBe(14);
    expect(T("ben_ltkplaces")).toEqual([]);
    expect(one("ben_ltkpriorities", "g1").ben_placeid).toBeUndefined();
    expect(await placesSetUp()).toBe(false);
  });
  it("gives every record its place, leaves an unknown name alone, and run again writes nothing", async () => {
    const r = await setUp();
    expect(r.failed).toBe(0);
    expect(one("ben_ltkpriorities", "g1").ben_placeid).toBe((await place("Weipa", "Mining", "Bake")).id);
    expect(one("ben_ltkpriorities", "g2")).toMatchObject({ ben_department: "Mnng" });
    expect(one("ben_ltkpriorities", "g2").ben_placeid ?? null).toBeNull();
    expect(json(one("ben_ltkinitiatives", "i1").ben_alsoorgsjson)[0].placeId).toBe((await place("Gove", "Smelter")).id);
    expect(await placesSetUp()).toBe(true);
    const again = await setUp();
    expect([again.places, wrote(again)]).toEqual([0, 0]);
  });
});

describe("a rename", () => {
  it("of a department reaches everything that names it", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine" }]);
    // what a store reads is right before a single copy has been brought level
    const { loadCascade } = await import("../store/priorities");
    expect((await loadCascade("")).priorities.find((p) => p.id === "pr1")!.org.department).toBe("Mine");
    expect((await levelAll()).failed).toBe(0);
    const s = one("ben_ltksitesettingses", "s1");
    expect(json(s.ben_departments)[0]).toMatchObject({ department: "Mine", areas: ["Bake", "Crush"] });
    expect(json(s.ben_teams)[0]).toMatchObject({ department: "Mine", team: "Red" });
    expect(json(s.ben_orgowners)).toEqual({ departments: { Mine: { whoId: "u2" } }, areas: { "Mine/Bake": { whoId: "u3" } } });
    expect(json(s.ben_orgvisions).departments).toEqual({ Mine: "Dig" });
    expect(Object.keys(json(s.ben_problemorder))).toEqual(["PacOps|Weipa|Mine|"]);
    for (const [t, id] of [["ben_ltkpriorities", "g1"], ["ben_ltkpriorityassignments", "a1"], ["ben_ltkinitiatives", "i1"], ["ben_ltkboards", "b1"], ["ben_ltkpeoples", "u1"], ["ben_ltkmessages", "m1"], ["ben_ltkmessagemarks", "k1"]]) expect([t, one(t, id).ben_department]).toEqual([t, "Mine"]);
    const b = one("ben_ltkboards", "b1");
    expect(json(b.ben_occurrencesettings).meeting.org.department).toBe("Mine");
    const slots = json(b.ben_manifestjson).slots;
    expect(slots[0].settingsJSON.config).toMatchObject({ prSite: "Weipa", prDepartment: "Mine", prView: "simple" });
    expect(json(slots[1].settingsJSON).advConditions.groups[0]).toMatchObject({ department: "Mine", area: "Bake" });
    expect(json(one("ben_ltkmessagemarks", "k1").ben_detailjson).orgs).toEqual(["PacOps|Weipa|Mine|Bake|Red"]);
    expect(one("ben_ltkhealthchecks", "h1").ben_scopekey).toBe("pillar:p|org:PacOps|Weipa|Mine|");
    // a process of the same name is not the department
    expect(one("ben_ltkprocessnodes", "n2").ben_name).toBe("Mining");
    const { actionsForPriorities } = await import("../store/actions");
    expect((await actionsForPriorities())[0].instanceId).toBe(priorityKey("pr3", "PacOps|Weipa|Mine|"));
    expect(wrote(await levelAll())).toBe(0);
  });
  it("of a site and of a company", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa"), to: "Weipa North" }, { at: orgRef("PacOps"), to: "Pacific" }]);
    await levelAll();
    expect(one("ben_ltksitesettingses", "s1")).toMatchObject({ ben_site: "Weipa North", ben_company: "Pacific" });
    const app = one("ben_ltksitesettingses", "s0");
    expect(app.ben_companies).toBe('["Pacific","Atlantic"]');
    expect(Object.keys(json(app.ben_orgvisions).companies)).toEqual(["Pacific"]);
    expect(Object.keys(json(app.ben_improvementsettings).standardRoles[0].people)).toEqual(["Weipa North"]);
    expect(one("ben_ltkpillars", "pl1")).toMatchObject({ ben_company: "Pacific", ben_sitenamesjson: '{"Weipa North":"Zero harm"}' });
    expect(one("ben_ltkprocessnodes", "n1").ben_name).toBe("Weipa North");
    expect(one("ben_ltkvaluedrivers", "v1").ben_site).toBe("Weipa North");
    expect(one("ben_ltkpriorities", "g3")).toMatchObject({ ben_company: "Pacific", ben_site: "Weipa North" });
    await keepPlaces();
    expect(T("ben_ltkplaces")).toHaveLength(11);
  });
  it("of a site takes along what is lost inside it", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa"), to: "Weipa North" }]);
    const { loadCascade } = await import("../store/priorities");
    expect((await loadCascade("")).priorities.find((p) => p.id === "pr2")!.org).toMatchObject({ site: "Weipa North", department: "Mnng" });
    await levelAll();
    expect(one("ben_ltkpriorities", "g2")).toMatchObject({ ben_site: "Weipa North", ben_department: "Mnng" });
    expect((await unplaced()).list.map((u) => [u.at.site, u.at.department])).toEqual([["Weipa North", "Mnng"]]);
  });
  it("cut off half way is finished by the next pass, and makes no second place", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine" }]);
    await keepPlaces(); // the settings still say Mining
    expect(T("ben_ltkplaces")).toHaveLength(11);
    await setUp();
    expect(json(one("ben_ltksitesettingses", "s1").ben_departments)[0].department).toBe("Mine");
  });
  it("then a new place under the old name keeps nothing of the old", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining", "Bake"), to: "Carbon" }]);
    await levelAll();
    const s = one("ben_ltksitesettingses", "s1");
    s.ben_departments = '[{"department":"Mining","areas":["Carbon","Crush","Bake"]},{"department":"Port","areas":["Bake"]}]';
    await keepPlaces();
    expect(T("ben_ltkplaces")).toHaveLength(12);
    expect(wrote(await levelAll())).toBe(0);
    expect(one("ben_ltkpriorities", "g1").ben_area).toBe("Carbon");
    expect(json(s.ben_departments)[0].areas).toEqual(["Carbon", "Crush", "Bake"]);
  });
});

describe("the ids in the organisation's own tree", () => {
  const tree = () => json(one("ben_ltksitesettingses", "s1").ben_departments) as { department: string; areas: string[]; id?: string; areaIds?: Record<string, string> }[];
  const store = (v: unknown) => (one("ben_ltksitesettingses", "s1").ben_departments = JSON.stringify(v));

  it("the setup puts them beside the names, and the site's own on its row", async () => {
    await setUp();
    const [mining] = tree();
    expect(mining).toEqual({ department: "Mining", areas: ["Bake", "Crush"], id: (await place("Weipa", "Mining")).id, areaIds: { Bake: (await place("Weipa", "Mining", "Bake")).id, Crush: (await place("Weipa", "Mining", "Crush")).id } });
    expect(one("ben_ltksitesettingses", "s1").ben_placeid).toBe((await place("Weipa")).id);
    expect(json(one("ben_ltksitesettingses", "s1").ben_teams)[0].id).toMatch(/^p/);
  });

  it("a page left open since before a rename puts nothing back", async () => {
    await setUp();
    const before = tree();
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine ops" }]);
    await levelAll();
    store(before); // the old page is saved over it
    const many = T("ben_ltkplaces").length;
    await keepPlaces();
    expect(tree().map((d) => d.department)).toEqual(["Mine ops", "Port"]);
    expect(T("ben_ltkplaces")).toHaveLength(many);
  });

  it("a screen shows today's name before the settings row has it", async () => {
    await setUp();
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine ops" }]);
    expect(tree()[0].department).toBe("Mining");
    expect(json(await orgJson()).find((s: { site: string }) => s.site === "Weipa").departments[0].department).toBe("Mine ops");
    expect(Object.keys((await allSiteOwners()).Weipa.areas)).toEqual(["Mine ops/Bake"]);
  });

  it("a department added under a name another has just left is a new one", async () => {
    await setUp();
    const id = (await place("Weipa", "Mining")).id;
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine ops" }]);
    store([{ ...tree()[0], department: "Mine ops" }, { department: "Mining", areas: [] }]);
    await keepPlaces();
    const [old, added] = tree();
    expect([old.department, old.id, added.department]).toEqual(["Mine ops", id, "Mining"]);
    expect(added.id).toBeTruthy();
    expect(added.id).not.toBe(id);
  });

  it("an id left by an area taken out is not kept for the next of that name", () => {
    expect(json(serializeDepartments([{ department: "D", areas: ["A"], id: "d", areaIds: { A: "a", B: "b" } }]))).toEqual([{ department: "D", areas: ["A"], id: "d", areaIds: { A: "a" } }]);
  });
});

describe("the actions' stamps", () => {
  it("are ids: found after a rename that wrote to none of them; and a moved meeting's are made afresh", async () => {
    await setUp();
    T("ben_ltkactions").push({ ben_ltkactionid: "ac2", ben_actionid: "ac2", ben_instanceid: "x", ben_boardid: "bd1", ben_status: "open", ben_assigneesjson: '[{"whoId":"u1"}]' });
    expect(await countUnstamped()).toBeGreaterThan(0);
    await restampAllOpen();
    expect(await countUnstamped()).toBe(0);
    const row = () => one("ben_ltkactions", "ac2");
    const stamped = row().ben_raisedorg;
    expect(stamped).toBe(`|~|${(await place("Weipa")).id}|${(await place("Weipa", "Mining")).id}|`);
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine ops" }]);
    await levelAll();
    expect(row().ben_raisedorg).toBe(stamped);
    expect((await openActionsInOrg(scopeTokens({ site: "Weipa", department: "Mine ops", area: "" }, await placesAfresh()))).raised.map((a) => a.id)).toContain("ac2");
    // the meeting moves
    const blob = json(one("ben_ltkboards", "b1").ben_occurrencesettings);
    await saveMeetingBoard("bd1", JSON.stringify({ ...blob, meeting: { org: { site: "Weipa", department: "Port", area: "" } } }));
    const port = (await place("Weipa", "Port")).id;
    await vi.waitFor(() => expect(row().ben_raisedorg).toContain(`|${port}|`));
  });

  it("one from before the ids is found by its names, and counted as to be made again", async () => {
    await setUp();
    T("ben_ltkactions").push({ ben_ltkactionid: "ac3", ben_actionid: "ac3", ben_status: "open", ben_assigneeorgs: "|Weipa|Weipa>Mining|", ben_raisedorg: "|-|" });
    expect((await openActionsInOrg(scopeTokens({ site: "Weipa", department: "Mining", area: "" }, await placesAfresh()))).assigned.map((a) => a.id)).toContain("ac3");
    expect(await countUnstamped()).toBeGreaterThan(0);
  });
});

describe("what a rename does not write to", () => {
  it("a meeting's own layout, and what a person's hub remembers, are read in the names of today", async () => {
    await setUp();
    T("ben_ltkboardinstances").push({ ben_ltkboardinstanceid: "11111111-2222-3333-4444-555555555555", ben_boardid: "bd1", ben_when: "2026-12-01T00:00:00Z", ben_manifestjson: one("ben_ltkboards", "b1").ben_manifestjson });
    T("ben_ltkuserprefses").push({ ben_ltkuserprefsid: "up1", ben_userid: "u1", ben_preferences: '{"scopeKind":"org","org":{"site":"Weipa","department":"Mining","area":""}}' });
    await renamePlaces([{ at: orgRef("", "Weipa", "Mining"), to: "Mine ops" }]);
    expect((await readInstance("11111111-2222-3333-4444-555555555555"))!.manifestRaw).toContain('"prDepartment":"Mine ops"');
    expect(json(await userPrefsJson("u1")).org.department).toBe("Mine ops");
  });
});

describe("moving everything, and archiving", () => {
  it("counts what is there, moves it, leaves what the other place has, and moves the actions' keys", async () => {
    await setUp();
    const mining = (await heldAt(orgRef("", "Weipa", "Mining")))!;
    expect(mining.counts).toEqual({ priorities: 1, assignments: 1, initiatives: 1, boards: 1, people: 1, messages: 1, marks: 1 });
    const port = await place("Weipa", "Port");
    const r = await moveEverything(mining.place, port);
    expect(r.left).toBe(1);
    expect(one("ben_ltkpriorityassignments", "a1").ben_department).toBe("Mining");
    expect(one("ben_ltkpriorities", "g1")).toMatchObject({ ben_department: "Port", ben_area: "Bake" });
    // Port's Bake has no team Red: the person sits at the area
    expect(one("ben_ltkpeoples", "u1")).toMatchObject({ ben_department: "Port", ben_area: "Bake", ben_team: "" });
    expect(one("ben_ltkactions", "ac1").ben_instanceid).toBe(priorityKey("pr3", "PacOps|Weipa|Port|"));
    // the tree is not touched by a move
    expect(json(one("ben_ltksitesettingses", "s1").ben_departments)).toHaveLength(2);
    await setArchived(mining.place, true, "{}");
    expect((await placesAfresh()).gone(await place("Weipa", "Mining", "Crush"))).toBe(true);
  });
});

describe("a tree with a place taken out and put back", () => {
  const owner = (who: string) => ({ whoId: who, who });
  const tree = (): SiteTree => ({
    departments: [{ department: "Mining", areas: ["Bake", "Crush"] }, { department: "Port", areas: [] }],
    owners: { site: owner("s"), departments: { Mining: owner("m") }, areas: { "Mining/Bake": owner("b") } },
    teams: [{ department: "Mining", area: "Bake", team: "Red", owners: [], pattern: "rp1", place: "A" }],
  });
  it("comes back with its areas, its teams and who owned them", () => {
    const { tree: without, kept } = takenOut(tree(), orgRef("", "Weipa", "Mining"));
    expect(without.departments).toEqual([{ department: "Port", areas: [] }]);
    expect([without.owners.departments, without.owners.areas, without.teams]).toEqual([{}, {}, []]);
    const back = putBack(without, orgRef("", "Weipa", "Mining"), parseKept(JSON.stringify(kept))!) as SiteTree;
    expect(back.departments[1]).toEqual({ department: "Mining", areas: ["Bake", "Crush"] });
    expect([back.owners, back.teams]).toEqual([tree().owners, tree().teams]);
  });
  it("follows a department renamed meanwhile, and is refused where it cannot stand", () => {
    const { tree: without, kept } = takenOut(tree(), orgRef("", "Weipa", "Mining", "Bake"));
    expect(without.owners.departments).toEqual({ Mining: owner("m") });
    const mine: SiteTree = { ...without, departments: [{ department: "Mine", areas: ["Crush"] }] };
    const back = putBack(mine, orgRef("", "Weipa", "Mine", "Bake"), kept) as SiteTree;
    expect([back.owners.areas, back.teams[0].department]).toEqual([{ "Mine/Bake": owner("b") }, "Mine"]);
    expect(putBack(tree(), orgRef("", "Weipa", "Mining", "Bake"), kept)).toContain("another Bake");
    expect(putBack({ ...without, departments: [] }, orgRef("", "Weipa", "Mining", "Bake"), kept)).toContain("not there any more");
  });
  it("puts the likest name first", () => {
    expect(["Processing", "Mining", "Casting"].sort((a, b) => likeness(b, "Mnng") - likeness(a, "Mnng"))[0]).toBe("Mining");
  });
});

describe("an old name nobody knows", () => {
  it("is now a place beside it: everything that spells it so follows", async () => {
    await setUp();
    const [u] = (await unplaced()).list;
    await itsNow(u, await place("Weipa", "Mining"));
    expect(one("ben_ltkpriorities", "g2")).toMatchObject({ ben_department: "Mining", ben_area: "Bake", ben_placeid: (await place("Weipa", "Mining", "Bake")).id });
    expect(await unplaced()).toEqual({ list: [], behind: 0 });
  });
  it("is now a place somewhere else", async () => {
    await setUp();
    const [u] = (await unplaced()).list;
    await itsNow(u, await place("Gove", "Smelter"));
    expect(one("ben_ltkpriorities", "g2")).toMatchObject({ ben_site: "Gove", ben_department: "Smelter", ben_area: "" });
    expect((await unplaced()).list).toEqual([]);
  });
  it("is kept as a retired place", async () => {
    await setUp();
    const [u] = (await unplaced()).list;
    await keepRetired(u);
    expect(one("ben_ltkpriorities", "g2")).toMatchObject({ ben_department: "Mnng", ben_placeid: (await place("Weipa", "Mnng", "Bake")).id });
    expect((await place("Weipa", "Mnng")).archived).toBe(true);
    expect((await unplaced()).list).toEqual([]);
    await keepPlaces();
    expect((await place("Weipa", "Mnng")).archived).toBe(true);
  });
});
