// The field document interface's rules (docs/fieldUi/model.ts,
// field-interface-plan-2026-11-29.md, stage 1).

import { describe, expect, it } from "vitest";
import {
  FieldInterface,
  PICK_ALL,
  PICK_FAVOURITES,
  PICK_OTHER,
  checkReport,
  cleanPicks,
  crumbsOf,
  emptyInterface,
  fieldHash,
  interfaceProblems,
  libraryAsk,
  rowAtPlace,
  othersAt,
  otherKeeps,
  parseFieldHash,
  parseInterface,
  pathWords,
  picksAfter,
  placeOf,
  serializeInterface,
  stepHeading,
  termsAt,
  termsAtLevel,
  tileFor,
  tilesAt,
} from "../docs/fieldUi/model";

// a small organisation: two departments, areas beneath them
const org = [
  { id: "site", labels: ["Bell Bay"] },
  { id: "cast", labels: ["Bell Bay", "Casting"] },
  { id: "carb", labels: ["Bell Bay", "Carbon"] },
  { id: "ch", labels: ["Bell Bay", "Casting", "Casthouse"] },
  { id: "mq", labels: ["Bell Bay", "Casting", "Metal quality"] },
  { id: "gc", labels: ["Bell Bay", "Carbon", "Green carbon"] },
  { id: "bo", labels: ["Bell Bay", "Carbon", "Bake ovens"] },
];
const types = [
  { id: "sop", labels: ["Procedure"] },
  { id: "frm", labels: ["Form"] },
];

function build(over: Partial<FieldInterface> = {}): FieldInterface {
  const depts = termsAtLevel(org, 2).map((t) => tileFor(t, org));
  const areas = termsAtLevel(org, 3).map((t) => tileFor(t, org, depts));
  const kinds = types.map((t) => tileFor(t, types));
  return {
    ...emptyInterface(),
    id: "fi1",
    name: "Bell Bay documents",
    site: "Bell Bay",
    siteUrl: "https://x/sites/dms",
    libraries: [{ listId: "l1", title: "Standards", carries: ["Org", "DocType", "Status"] }],
    prefilters: [{ cols: ["Org"], colLabel: "Organisation", picks: [{ id: "site", label: "Bell Bay" }], labels: ["bell bay"], ids: ["site", "cast", "carb", "ch", "mq", "gc", "bo"] }],
    steps: [
      { cols: ["Org"], colLabel: "Department", level: 2, heading: "", tiles: depts, all: true, other: false },
      { cols: ["Org"], colLabel: "Area", level: 3, heading: "", tiles: areas, all: true, other: true },
      { cols: ["DocType"], colLabel: "Document type", level: 1, heading: "What are you after?", tiles: kinds, all: true, other: true },
    ],
    status: { col: "Status", approved: ["Approved"] },
    ...over,
  };
}

describe("a tile, built from the term store", () => {
  it("carries its term and everything beneath it, by name and by id", () => {
    const t = tileFor(org[1], org);
    expect(t.label).toBe("Casting");
    expect(t.labels).toEqual(["casting", "casthouse", "metal quality"]);
    expect(t.ids).toEqual(["cast", "ch", "mq"]);
  });

  it("is filed under the tile above it on a step that follows", () => {
    const depts = termsAtLevel(org, 2).map((t) => tileFor(t, org));
    expect(tileFor(org[5], org, depts).parent).toBe("carb");
    expect(tileFor(org[5], org).parent).toBe("");
  });

  it("lists a level's terms, or only those inside what was ticked above", () => {
    expect(termsAtLevel(org, 3).map((t) => t.id)).toEqual(["ch", "mq", "gc", "bo"]);
    expect(termsAtLevel(org, 3, [org[1]]).map((t) => t.id)).toEqual(["ch", "mq"]);
  });
});

describe("a stored definition", () => {
  it("round-trips", () => {
    const d = build();
    expect(parseInterface(serializeInterface(d))).toEqual(d);
  });

  it("opens whatever it is given, and never more than three steps", () => {
    expect(parseInterface("not json").steps).toEqual([]);
    const four = build();
    four.steps = [...four.steps, four.steps[2]];
    expect(parseInterface(JSON.stringify(four)).steps).toHaveLength(3);
  });

  it("drops a tile with no id, a step with no column and a second copy of a tile", () => {
    const raw = JSON.stringify({ steps: [{ cols: ["Org"], tiles: [{ id: "a", label: "A" }, { id: "a", label: "A again" }, { label: "no id" }] }, { cols: [], tiles: [{ id: "b", label: "B" }] }] });
    const d = parseInterface(raw);
    expect(d.steps).toHaveLength(1);
    expect(d.steps[0].tiles.map((t) => t.id)).toEqual(["a"]);
    // a tile is at least itself
    expect(d.steps[0].tiles[0].labels).toEqual(["a"]);
    expect(d.steps[0].tiles[0].ids).toEqual(["a"]);
  });

  it("takes its id, name and site from the row when the row has them", () => {
    const d = parseInterface(serializeInterface(build()), { id: "row-id", name: "Renamed", site: "" });
    expect([d.id, d.name, d.site]).toEqual(["row-id", "Renamed", ""]);
  });

  it("has All on and Other off unless said otherwise", () => {
    const d = parseInterface(JSON.stringify({ steps: [{ cols: ["Org"], tiles: [{ id: "a", label: "A" }] }] }));
    expect([d.steps[0].all, d.steps[0].other]).toEqual([true, false]);
  });

  it("says what stops it being saved", () => {
    expect(interfaceProblems(build())).toEqual([]);
    const bad = build({ name: " ", libraries: [] });
    bad.steps[0].tiles = [];
    expect(interfaceProblems(bad)).toEqual(["Give the interface a name.", "Choose at least one library.", "Step 1 has no tiles ticked."]);
    expect(interfaceProblems(build({ steps: [] }))).toContain("Add at least one step.");
  });
});

describe("where a person is", () => {
  const d = build();

  it("shows every tile on the first step, and only the areas inside the department tapped", () => {
    expect(tilesAt(d, 0, []).map((t) => t.id)).toEqual(["cast", "carb"]);
    expect(tilesAt(d, 1, ["carb"]).map((t) => t.id)).toEqual(["gc", "bo"]);
    expect(tilesAt(d, 1, [PICK_ALL]).map((t) => t.id)).toEqual(["ch", "mq", "gc", "bo"]);
  });

  it("shows a step on another column the same whatever was picked", () => {
    expect(tilesAt(d, 2, ["carb", "gc"]).map((t) => t.id)).toEqual(["sop", "frm"]);
  });

  it("is on a step until every step is answered, then on the list", () => {
    expect(placeOf(d, [])).toEqual({ kind: "step", step: 0 });
    expect(placeOf(d, ["carb", "gc"])).toEqual({ kind: "step", step: 2 });
    expect(placeOf(d, ["carb", "gc", "sop"])).toEqual({ kind: "list" });
    expect(placeOf(d, [PICK_FAVOURITES])).toEqual({ kind: "favourites" });
  });

  it("ends an old link's path where it stops making sense", () => {
    expect(cleanPicks(d, ["carb", "ch"])).toEqual(["carb"]); // Casthouse is not in Carbon
    expect(cleanPicks(d, ["gone"])).toEqual([]);
    expect(cleanPicks(d, ["carb", "gc", "sop", "extra"])).toEqual(["carb", "gc", "sop"]);
    expect(cleanPicks(d, [PICK_OTHER])).toEqual([]); // Other is off on step 1
    expect(cleanPicks(d, [PICK_FAVOURITES, "carb"])).toEqual([PICK_FAVOURITES]);
  });

  it("refuses All where the admin switched it off", () => {
    const off = build();
    off.steps[0].all = false;
    expect(cleanPicks(off, [PICK_ALL])).toEqual([]);
  });

  it("steps over a following step after Other, since it has nothing to offer", () => {
    const o = build();
    o.steps[0].other = true;
    expect(picksAfter(o, [], 0, PICK_OTHER)).toEqual([PICK_OTHER, PICK_ALL]);
    expect(placeOf(o, picksAfter(o, [], 0, PICK_OTHER))).toEqual({ kind: "step", step: 2 });
    // …even where All is switched off on the step stepped over
    o.steps[1].all = false;
    expect(picksAfter(o, [], 0, PICK_OTHER)).toEqual([PICK_OTHER, PICK_ALL]);
  });

  it("goes back up when a tile is tapped on an earlier step", () => {
    expect(picksAfter(d, ["carb", "gc", "sop"], 0, "cast")).toEqual(["cast"]);
  });

  it("draws the breadcrumb, with no crumb for a step that was stepped over", () => {
    expect(crumbsOf(d, ["carb", "gc"]).map((c) => c.label)).toEqual(["Bell Bay documents", "Carbon", "Green carbon"]);
    expect(crumbsOf(d, ["carb", PICK_ALL]).map((c) => c.label)).toEqual(["Bell Bay documents", "Carbon", "All"]);
    const o = build();
    o.steps[0].other = true;
    expect(crumbsOf(o, [PICK_OTHER, PICK_ALL, "sop"]).map((c) => c.label)).toEqual(["Bell Bay documents", "Other", "Procedure"]);
    expect(crumbsOf(d, ["carb", "gc"])[1].picks).toEqual(["carb"]);
  });

  it("uses a tile's short name, and a step's own heading", () => {
    const s = build();
    s.steps[0].tiles[1].short = "Carbon plant";
    expect(crumbsOf(s, ["carb"])[1].label).toBe("Carbon plant");
    expect(stepHeading(s, 0)).toBe("Choose a department");
    expect(stepHeading(s, 1)).toBe("Choose an area");
    expect(stepHeading(s, 2)).toBe("What are you after?");
  });
});

describe("what a place asks of SharePoint", () => {
  const d = build();

  it("asks for the pre-filter, each tile picked, and approved only", () => {
    const t = termsAt(d, ["carb", "gc", "sop"]);
    expect(t.map((x) => [x.cols[0], x.labels[0]])).toEqual([
      ["Org", "bell bay"],
      ["Org", "carbon"],
      ["Org", "green carbon"],
      ["DocType", "procedure"],
      ["Status", "Approved"],
    ]);
    expect(t[1].ids).toEqual(["carb", "gc", "bo"]);
  });

  it("asks nothing of a step answered All or Other", () => {
    expect(termsAt(d, ["carb", PICK_ALL, PICK_OTHER]).map((x) => x.labels[0])).toEqual(["bell bay", "carbon", "Approved"]);
  });

  it("keeps for Other the rows that carry none of the tiles the step shows there", () => {
    const others = othersAt(d, ["carb", PICK_OTHER]);
    // in Carbon the step shows Green carbon and Bake ovens only
    expect(others).toEqual([{ cols: ["Org"], ids: ["gc", "bo"] }]);
    expect(otherKeeps({ "Org#termid": "carb" }, others)).toBe(true); // filed at the department itself
    expect(otherKeeps({ "Org#termid": "gc" }, others)).toBe(false);
    expect(otherKeeps({}, others)).toBe(true); // no value at all is Other too
    expect(otherKeeps({ "Org#termid": "CARB; GC" }, others)).toBe(false);
  });
});

describe("what a place asks of one library", () => {
  const d = build({ columns: [{ internal: "DocType", label: "Type", kind: "text" }, { internal: "Effective", label: "Approved", kind: "date" }] });
  const lib = d.libraries[0];

  it("asks by name, and brings back the columns the exact pass and the list need", () => {
    const a = libraryAsk(d, ["carb", "gc", "sop"], lib, "  anode   change ");
    expect(a?.termFilters).toHaveLength(5);
    expect(a?.nameWords).toEqual(["anode", "change"]);
    // Effective is not carried by this library, so it is not asked for
    expect(a?.fields.sort()).toEqual(["DocType", "Org"]);
  });

  it("brings back the column an Other needs, though it filters nothing on the server", () => {
    const a = libraryAsk(d, ["carb", "gc", "other"], lib, "");
    expect(a?.termFilters.map((t) => t.cols[0])).toEqual(["Org", "Org", "Org", "Status"]);
    expect(a?.fields).toContain("DocType");
    expect(a?.nameWords).toBeUndefined();
  });

  it("is nothing for a library that lacks a filtered column, and for My favourites", () => {
    expect(libraryAsk(d, ["carb"], { listId: "l2", title: "Forms", carries: ["DocType", "Status"] }, "")).toBeNull();
    expect(libraryAsk(d, ["fav"], lib, "")).toBeNull();
  });

  it("keeps a row by its term ids, so a same-named term elsewhere is left out", () => {
    // "Green carbon" exists in another branch under another id
    expect(rowAtPlace(d, ["carb", "gc"], { "Org#termid": "gc" })).toBe(true);
    expect(rowAtPlace(d, ["carb", "gc"], { "Org#termid": "gc-elsewhere" })).toBe(false);
    // no ids on the row: the name is all there is, so it stays
    expect(rowAtPlace(d, ["carb", "gc"], {})).toBe(true);
    expect(rowAtPlace(d, ["carb", "gc", "other"], { "Org#termid": "gc", "DocType#termid": "sop" })).toBe(false);
    expect(rowAtPlace(d, ["carb", "gc", "other"], { "Org#termid": "gc", "DocType#termid": "policy" })).toBe(true);
  });
});

describe("a place in a link", () => {
  it("round-trips through the app's route", () => {
    const h = fieldHash("fi1", ["carb", "gc", PICK_ALL], "tapping");
    expect(h).toBe("#/find/fi1/carb/gc/all?q=tapping");
    expect(parseFieldHash(h)).toEqual({ id: "fi1", picks: ["carb", "gc", "all"], query: "tapping" });
  });

  it("reads the bare interface, and is nothing for another route", () => {
    expect(parseFieldHash("#/find/fi1")).toEqual({ id: "fi1", picks: [], query: "" });
    expect(parseFieldHash("#/settings")).toBeNull();
    expect(parseFieldHash("#/find")).toBeNull();
  });
});

describe("Check", () => {
  const d = build();
  const row = (org: string, type: string) => ({ values: { "Org#termid": org, "DocType#termid": type } });

  it("counts the documents under every tile, a pick counting all beneath it", () => {
    const r = checkReport(d, [row("gc", "sop"), row("gc", "frm"), row("ch", "sop"), row("carb", "sop")]);
    expect(r.total).toBe(4);
    expect(r.steps[0].counts).toEqual({ cast: 1, carb: 3 });
    expect(r.steps[1].counts).toEqual({ ch: 1, mq: 0, gc: 2, bo: 0 });
    expect(r.steps[1].empty).toEqual(["mq", "bo"]);
    // filed at the department itself: under no area tile
    expect(r.steps[1].noTile).toBe(1);
  });

  it("finds the path that ends empty though each of its tiles holds documents", () => {
    // Casthouse has a procedure only; Green carbon a form only
    const r = checkReport(d, [row("ch", "sop"), row("gc", "frm")]);
    expect(r.emptyPaths.map((p) => pathWords(d, p))).toEqual(["Casting › Casthouse › Form", "Carbon › Green carbon › Procedure"]);
  });

  it("counts a document no tile reaches where neither Other nor All would catch it", () => {
    const strict = build();
    strict.steps[2].all = false;
    strict.steps[2].other = false;
    // a document of a type nobody made a tile for
    expect(checkReport(strict, [row("gc", "policy")]).unreached).toBe(1);
    // with Other on, it is reached
    expect(checkReport(d, [row("gc", "policy")]).unreached).toBe(0);
    expect(checkReport(d, [row("gc", "policy")]).steps[2].noTile).toBe(1);
  });

  it("reports nothing for an interface with no documents", () => {
    const r = checkReport(d, []);
    expect([r.total, r.unreached, r.emptyPaths.length]).toEqual([0, 0, 0]);
  });
});
