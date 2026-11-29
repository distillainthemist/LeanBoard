// The field-interface builder's rules (docs/fieldUi/builderModel.ts) —
// field-interface plan, stage 4.

import { describe, expect, it } from "vitest";
import {
  BuilderColumn,
  BuilderContext,
  LIST_COLUMN_CAP,
  addStep,
  allTicked,
  checkedAtOnSave,
  columnOf,
  contentKey,
  freshness,
  levelled,
  levelsFor,
  libraryGaps,
  moveTile,
  newInterfaceId,
  placeWords,
  refreshed,
  removeStep,
  reordered,
  setListColumn,
  setPrefilter,
  setShort,
  setStepColumn,
  siteTermOf,
  sortTiles,
  staleTiles,
  stepValues,
  stepsInWords,
  templateFor,
  tick,
  tilesDropped,
  unreachedRows,
  usesColumns,
  withFreshLibraries,
  withLibraries,
  withTiles,
  withoutEmptyTiles,
} from "../docs/fieldUi/builderModel";
import { FieldInterface, TermLike, checkReport, emptyInterface, tilesAt } from "../docs/fieldUi/model";

const t = (id: string, ...labels: string[]): TermLike => ({ id, labels });
// Company → site → department → area
const ORG: TermLike[] = [
  t("co", "Pechey"),
  t("bb", "Pechey", "Bell Bay"),
  t("car", "Pechey", "Bell Bay", "Carbon"),
  t("green", "Pechey", "Bell Bay", "Carbon", "Green carbon"),
  t("bake", "Pechey", "Bell Bay", "Carbon", "Bake"),
  t("cast", "Pechey", "Bell Bay", "Casting"),
  t("ingot", "Pechey", "Bell Bay", "Casting", "Ingot"),
  t("hse", "Pechey", "Bell Bay", "HSE"),
  t("we", "Pechey", "Weipa"),
  t("mine", "Pechey", "Weipa", "Mining"),
];
const TYPES: TermLike[] = [t("proc", "Procedure"), t("form", "Form"), t("pol", "Policy")];
const org: BuilderColumn = { key: "org", label: "Organisation", cols: ["OrgUnit", "OrgUnit2"], setId: "s-org" };
const type: BuilderColumn = { key: "type", label: "Document type", cols: ["DocType"], setId: "s-type" };
const ctx: BuilderContext = {
  siteUrl: "https://x/sites/dms",
  libraries: [
    { listId: "L1", title: "Standards", uatOnly: false, carries: ["OrgUnit", "DocType", "Status", "Effective", "Owner"] },
    { listId: "L2", title: "Records", uatOnly: false, carries: ["OrgUnit2", "Status"] },
    { listId: "L3", title: "UAT standards", uatOnly: true, carries: ["OrgUnit", "DocType", "Status"] },
  ],
  termColumns: [org, type],
  listColumns: [
    { internal: "DocType", label: "Type", kind: "text" },
    { internal: "Effective", label: "Approved", kind: "date" },
    { internal: "Owner", label: "Owner", kind: "person" },
    { internal: "Version", label: "Version", kind: "text" },
  ],
  status: { col: "Status", approved: ["approved"] },
  orgKey: "org",
  typeKey: "type",
  defaultColumns: ["DocType", "Effective"],
};
const tpl = (site: string): FieldInterface => templateFor({ id: "fi1", site, sites: ["Bell Bay", "Weipa"], ctx, orgNodes: ORG, typeNodes: TYPES }).draft;
const ids = (d: FieldInterface, n: number): string[] => d.steps[n].tiles.map((x) => x.id);
const doc = (name: string, orgId: string, typeId: string) => ({ name, values: { OrgUnit: "x", "OrgUnit#termid": orgId, DocType: "y", "DocType#termid": typeId } });

describe("the template", () => {
  it("a site's: pre-filtered to the site; departments, areas with Other, document types", () => {
    const { draft: d, siteKnown } = templateFor({ id: "fi1", site: "Bell Bay", sites: ["Bell Bay", "Weipa"], ctx, orgNodes: ORG, typeNodes: TYPES });
    expect(siteKnown).toBe(true);
    expect(d.name).toBe("Bell Bay documents");
    expect(d.libraries.map((l) => l.listId)).toEqual(["l1", "l2"]); // not the UAT-only one
    expect(d.prefilters[0].picks).toEqual([{ id: "bb", label: "Bell Bay" }]);
    expect(d.prefilters[0].ids).toContain("green");
    expect(d.steps.map((s) => [s.level, s.heading, s.all, s.other])).toEqual([
      [3, "Choose a department", true, false],
      [4, "Choose an area", true, true],
      [1, "", true, false],
    ]);
    expect(ids(d, 0)).toEqual(["car", "cast", "hse"]);
    expect(ids(d, 1)).toEqual(["green", "bake", "ingot"]);
    expect(d.steps[1].tiles.map((x) => x.parent)).toEqual(["car", "car", "cast"]);
    expect(ids(d, 2)).toEqual(["proc", "form", "pol"]);
    expect(d.columns.map((c) => c.internal)).toEqual(["DocType", "Effective"]);
    expect(d.status).toEqual(ctx.status);
    expect(stepsInWords(d)).toBe("Department, Area, Document type");
  });

  it("the whole company's starts at the level the sites sit at", () => {
    const d = tpl("");
    expect(d.name).toBe("Company documents");
    expect(d.prefilters).toEqual([]);
    expect(ids(d, 0)).toEqual(["bb", "we"]);
    expect(d.steps[0].heading).toBe("Choose a site");
    expect(ids(d, 1)).toEqual(["car", "cast", "hse", "mine"]);
  });

  it("a site the Organisation set does not know: no pre-filter, and it says so", () => {
    const r = templateFor({ id: "fi1", site: "Gove", sites: ["Gove"], ctx, orgNodes: ORG, typeNodes: TYPES });
    expect(r.siteKnown).toBe(false);
    expect(r.draft.prefilters).toEqual([]);
    expect(r.draft.steps[0].level).toBe(1);
    expect(r.draft.steps[0].heading).toBe("");
  });

  it("finds a site by the SHALLOWEST term of its name", () => {
    expect(siteTermOf("bell bay", [...ORG, t("dup", "Pechey", "Weipa", "Bell Bay")])?.id).toBe("bb");
    expect(siteTermOf("", ORG)).toBeUndefined();
  });

  it("keeps only the values that hold approved documents", () => {
    const d = tpl("Bell Bay");
    const rows = [doc("a", "green", "proc"), doc("b", "car", "form"), doc("c", "ingot", "proc")];
    const lean = withoutEmptyTiles(d, checkReport(d, rows));
    expect(ids(lean, 0)).toEqual(["car", "cast"]); // HSE holds nothing
    expect(ids(lean, 1)).toEqual(["green", "ingot"]); // Bake holds nothing
    expect(ids(lean, 2)).toEqual(["proc", "form"]);
  });
});

describe("a step's values and tiles", () => {
  it("offers the levels with values inside the pre-filter, by example", () => {
    const d = tpl("Bell Bay");
    const inside = [ORG[1]];
    expect(levelsFor(ORG, inside).map((l) => l.level)).toEqual([2, 3, 4]);
    expect(levelsFor(ORG, inside, 3).map((l) => l.level)).toEqual([4]);
    expect(levelsFor(ORG, inside)[1]).toEqual({ level: 3, count: 3, examples: ["Carbon", "Casting", "HSE"] });
    expect(columnOf(ctx, d.steps[0].cols)).toBe(org);
    expect(columnOf(ctx, ["OrgUnit2"])).toBe(org); // by overlap
  });

  it("groups a following step's values under the tiles of the step before", () => {
    const d = tpl("Bell Bay");
    const g = stepValues(d, 1, ORG, org);
    expect(g.map((x) => [x.parent?.id, x.terms.map((y) => y.id)])).toEqual([
      ["car", ["green", "bake"]],
      ["cast", ["ingot"]],
    ]);
    expect(stepValues(d, 2, TYPES, type)[0].parent).toBeNull();
  });

  it("unticking a department takes its areas with it", () => {
    const d = tick(tpl("Bell Bay"), 0, ORG[2], false, ORG);
    expect(ids(d, 0)).toEqual(["cast", "hse"]);
    expect(ids(d, 1)).toEqual(["ingot"]);
    // and ticking it again does not bring them back by itself
    const again = tick(d, 0, ORG[2], true, ORG);
    expect(ids(again, 0)).toEqual(["cast", "hse", "car"]);
    expect(ids(again, 1)).toEqual(["ingot"]);
    expect(tick(again, 0, ORG[2], true, ORG)).toBe(again);
  });

  it("a tile keeps its short name and moves only within its group", () => {
    let d = setShort(tpl("Bell Bay"), 1, "green", "Green");
    d = withTiles(d, 1, [ORG[4], ORG[3], ORG[6]], ORG);
    expect(d.steps[1].tiles.map((x) => [x.id, x.short])).toEqual([["bake", ""], ["green", "Green"], ["ingot", ""]]);
    expect(setShort(d, 1, "green", "Green carbon").steps[1].tiles[1].short).toBe(""); // its own name is no short name
    expect(ids(moveTile(d, 1, "green", -1), 1)).toEqual(["green", "bake", "ingot"]);
    expect(moveTile(d, 1, "ingot", -1)).toBe(d); // alone under Casting
    expect(moveTile(d, 1, "bake", -1)).toBe(d);
    expect(ids(sortTiles(tpl("Bell Bay"), 2), 2)).toEqual(["form", "pol", "proc"]);
  });

  it("another column or level clears a step's ticks; removing a step re-files the next", () => {
    const d = setStepColumn(tpl("Bell Bay"), 0, type, 1);
    expect(d.steps[0].tiles).toEqual([]);
    // step 2 no longer follows step 1: its tiles stand alone
    expect(d.steps[1].tiles.every((x) => x.parent === "")).toBe(true);
    const r = removeStep(tpl("Bell Bay"), 0);
    expect(r.steps.length).toBe(2);
    expect(r.steps[0].tiles.every((x) => x.parent === "")).toBe(true);
    expect(tilesAt(r, 0, []).length).toBe(3);
    expect(addStep(tpl("Bell Bay"), type, 1).steps.length).toBe(3); // three at most
  });

  it("a narrower pre-filter drops the tiles outside it; none removes it", () => {
    const d = setPrefilter(tpl("Bell Bay"), org, [ORG[2]], ORG); // Carbon only
    expect(d.prefilters[0].picks).toEqual([{ id: "car", label: "Carbon" }]);
    expect(ids(d, 0)).toEqual(["car"]);
    expect(ids(d, 1)).toEqual(["green", "bake"]);
    expect(ids(d, 2)).toEqual(["proc", "form", "pol"]); // another column: untouched
    expect(setPrefilter(d, org, [], ORG).prefilters).toEqual([]);
  });

  it("ticks every value for a count, keeping what was ticked first", () => {
    let d = withTiles(tpl("Bell Bay"), 0, [ORG[7], ORG[2]], ORG);
    d = allTicked(d, 0, ORG, org);
    expect(ids(d, 0)).toEqual(["hse", "car", "cast"]);
  });
});

describe("libraries and the list", () => {
  it("says which library lacks a column the interface filters by", () => {
    const d = tpl("Bell Bay");
    expect(libraryGaps(d)).toEqual([{ listId: "l2", title: "Records", missing: ["Document type"] }]);
  });

  it("levels a saved interface's libraries with Documents as it is now", () => {
    const d = { ...tpl("Bell Bay"), libraries: [{ listId: "l1", title: "Old name", carries: ["OrgUnit"] }, { listId: "gone", title: "Gone", carries: ["X"] }] };
    const f = withFreshLibraries(d, ctx);
    expect(f.libraries[0]).toEqual({ listId: "l1", title: "Standards", carries: ctx.libraries[0].carries });
    expect(f.libraries[1]).toEqual({ listId: "gone", title: "Gone", carries: ["X"] }); // kept as saved; the form says so
  });

  it("offers only columns a chosen library carries, four at most", () => {
    let d = withLibraries(tpl("Bell Bay"), ctx, ["L2"]);
    expect(d.columns).toEqual([]); // Records carries neither default
    d = withLibraries(d, ctx, ["L1"]);
    const [typeC, eff, owner] = ctx.listColumns;
    d = setListColumn(setListColumn(setListColumn(d, typeC, true), eff, true), owner, true);
    expect(d.columns.map((c) => c.internal)).toEqual(["DocType", "Effective", "Owner"]);
    const full = { ...d, columns: [typeC, eff, owner, { internal: "X", label: "X", kind: "text" as const }] };
    expect(full.columns.length).toBe(LIST_COLUMN_CAP);
    expect(setListColumn(full, { internal: "Y", label: "Y", kind: "text" }, true)).toBe(full);
    // unticking the sorted column falls back to the name
    const sorted = { ...d, sort: { key: "Effective", dir: -1 as const } };
    expect(setListColumn(sorted, eff, false).sort).toEqual({ key: "name", dir: 1 });
  });
});

describe("Check, applied", () => {
  it("lists the documents no tile reaches, with what they carry", () => {
    let d = tpl("Bell Bay");
    d = { ...d, steps: d.steps.map((s) => ({ ...s, all: false, other: false })) };
    d = tick(d, 2, TYPES[2], false, TYPES); // no Policy tile
    const rows = [doc("Reached", "green", "proc"), { name: "Lost", values: { OrgUnit: "Carbon", "OrgUnit#termid": "green", DocType: "Policy", "DocType#termid": "pol" } }];
    expect(checkReport(d, rows).unreached).toBe(1);
    expect(unreachedRows(d, rows)).toEqual([{ name: "Lost", step: 2, value: "Policy" }]);
    // with "Other" on that step it is reachable
    expect(unreachedRows({ ...d, steps: d.steps.map((s, n) => (n === 2 ? { ...s, other: true } : s)) }, rows)).toEqual([]);
  });

  it("sees a rename, a term gone and a term added beneath; refreshing takes them in", () => {
    const d = tpl("Bell Bay");
    const now = ORG.filter((n) => n.id !== "bake")
      .map((n) => (n.id === "cast" ? t("cast", "Pechey", "Bell Bay", "Cast house") : n.id === "ingot" ? t("ingot", "Pechey", "Bell Bay", "Cast house", "Ingot") : n))
      .concat([t("rod", "Pechey", "Bell Bay", "Carbon", "Rodding")]);
    const nodesFor = (cols: string[]) => (cols.includes("OrgUnit") ? now : TYPES);
    const stale = staleTiles(d, nodesFor);
    expect(stale.find((s) => s.id === "cast")).toEqual({ step: 0, id: "cast", was: "Casting", now: "Cast house" });
    expect(stale.find((s) => s.id === "bake")).toEqual({ step: 1, id: "bake", was: "Bake", now: "" });
    expect(stale.some((s) => s.id === "car" && s.step === 0)).toBe(true); // Rodding added beneath it
    expect(stale.some((s) => s.step === 2)).toBe(false);
    const r = refreshed(setShort(d, 0, "cast", "Cast"), nodesFor);
    expect(r.steps[0].tiles.map((x) => [x.id, x.label, x.short])).toEqual([["car", "Carbon", ""], ["cast", "Cast house", "Cast"], ["hse", "HSE", ""]]);
    expect(r.steps[0].tiles[0].ids).toContain("rod");
    expect(ids(r, 1)).toEqual(["green", "ingot"]);
    expect(r.prefilters[0].ids).toContain("rod");
    expect(staleTiles(r, nodesFor)).toEqual([]);
    // a walk that was not read says nothing
    expect(staleTiles(d, () => [])).toEqual([]);
  });
});

describe("levelling after a rename in the term manager", () => {
  const now = ORG.filter((n) => n.id !== "bake")
    .map((n) => (n.id === "cast" ? t("cast", "Pechey", "Bell Bay", "Cast house") : n.id === "ingot" ? t("ingot", "Pechey", "Bell Bay", "Cast house", "Ingot") : n))
    .concat([t("rod", "Pechey", "Bell Bay", "Carbon", "Rodding")]);
  const nodesFor = (cols: string[]) => (cols.includes("OrgUnit") ? now : []);

  it("takes the new name and what is now beneath, and never adds or removes a tile", () => {
    const d = setShort(tpl("Bell Bay"), 0, "cast", "Cast");
    const l = levelled(d, nodesFor);
    expect(l.steps[0].tiles.map((x) => [x.id, x.label, x.short])).toEqual([["car", "Carbon", ""], ["cast", "Cast house", "Cast"], ["hse", "HSE", ""]]);
    expect(l.steps[0].tiles[1].labels).toContain("cast house");
    expect(l.steps[0].tiles[0].ids).toContain("rod"); // a term added beneath Carbon
    // the tile whose term is gone stays exactly as it was saved
    expect(ids(l, 1)).toEqual(["green", "bake", "ingot"]);
    expect(l.steps[1].tiles[1]).toEqual(d.steps[1].tiles[1]);
    expect(l.steps[1].tiles.map((x) => x.parent)).toEqual(["car", "car", "cast"]);
    // a column that was not read is left alone
    expect(l.steps[2]).toBe(d.steps[2]);
    expect(l.prefilters[0].ids).toContain("rod");
    expect(contentKey(levelled(l, nodesFor))).toBe(contentKey(l));
  });

  it("leaves a pre-filter wholly as saved when one of its terms is gone", () => {
    const d = setPrefilter(tpl("Bell Bay"), org, [ORG[2], ORG[5]], ORG); // Carbon and Casting
    const without = now.filter((n) => n.id !== "car");
    expect(levelled(d, () => without).prefilters[0]).toBe(d.prefilters[0]);
  });

  it("knows which interfaces a term set touches", () => {
    const d = tpl("Bell Bay");
    expect(usesColumns(d, ["OrgUnit2"])).toBe(true);
    expect(usesColumns(d, ["DocType"])).toBe(true);
    expect(usesColumns(d, ["Tags"])).toBe(false);
    expect(usesColumns({ ...d, steps: d.steps.slice(2) }, ["OrgUnit"])).toBe(true); // by its pre-filter
  });
});

describe("the list of interfaces", () => {
  it("says how fresh a Check is from the one date kept", () => {
    expect(freshness({ savedAt: "2026-11-29T01:00:00Z", checkedAt: "" })).toEqual({ kind: "never", words: "Not checked" });
    expect(freshness({ savedAt: "2026-11-29T01:00:00Z", checkedAt: "2026-11-28T01:00:00Z" }).kind).toBe("stale");
    const f = freshness({ savedAt: "2026-11-29T01:00:00Z", checkedAt: "2026-11-29T01:00:00Z" });
    expect(f.kind).toBe("fresh");
    expect(f.words).toMatch(/^Checked \d{1,2}-Nov-2026$/);
  });

  it("a save carries today's Check date only for the draft Check ran over", () => {
    const d = { ...tpl("Bell Bay"), checkedAt: "2026-11-01T00:00:00Z" };
    const key = contentKey(d);
    expect(checkedAtOnSave(d, key, "2026-11-29T00:00:00Z")).toBe("2026-11-29T00:00:00Z");
    expect(checkedAtOnSave(setShort(d, 0, "car", "C"), key, "2026-11-29T00:00:00Z")).toBe("2026-11-01T00:00:00Z");
    expect(checkedAtOnSave(d, "", "2026-11-29T00:00:00Z")).toBe("2026-11-01T00:00:00Z");
    // who saved it, when, where it sits and when it was checked are not content
    expect(contentKey({ ...d, order: 9, savedAt: "x", savedBy: "y", checkedAt: "z" })).toBe(key);
    expect(contentKey({ ...d, name: "Other" })).not.toBe(key);
  });

  it("writes only the rows a move renumbered", () => {
    const g = ["a", "b", "c"].map((id, n) => ({ ...emptyInterface(), id, order: n + 1 }));
    expect(reordered(g, "c", -1)).toEqual([{ id: "c", order: 2 }, { id: "b", order: 3 }]);
    expect(reordered(g, "a", -1)).toEqual([]);
    // never ordered before: every row gets its number
    const fresh = ["a", "b"].map((id) => ({ ...emptyInterface(), id }));
    expect(reordered(fresh, "b", -1)).toEqual([{ id: "b", order: 1 }, { id: "a", order: 2 }]);
  });

  it("names a place for a printed code, and the tiles a save would drop", () => {
    const d = tpl("Bell Bay");
    expect(placeWords(d, ["car", "green"])).toBe("Carbon, Green carbon");
    expect(placeWords(d, [])).toBe("");
    expect(tilesDropped(d, tick(d, 0, ORG[7], false, ORG))).toEqual(["HSE"]);
    expect(tilesDropped(null, d)).toEqual([]);
    expect(tilesDropped(d, d)).toEqual([]);
  });

  it("mints an id that is safe in a link", () => {
    expect(newInterfaceId()).toMatch(/^fi[a-z0-9]{10}$/);
    expect(newInterfaceId()).not.toBe(newInterfaceId());
  });
});
