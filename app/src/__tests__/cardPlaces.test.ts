// The places and the pillar a board's CARDS name in their own settings.
//
// The manifest is built by the STORE's own writer and read by its own
// reader: a test that made up a slot with `settings` (the store writes
// `settingsJSON`) passed while no card on a real board followed a rename
// (Ben, 2026-12-21).

import { describe, expect, it } from "vitest";
import { ADV_SETTINGS_KEY, parseAdvConfig } from "../../../controls/AdvancedConditions/types";
import { Place, PlaceBook } from "../../../shared/schema/places";
import { manifestNow, pillarIdsNow } from "../store/cardPlaces";
import { parseManifest, serializeManifest } from "../store/mappers";
import { finder } from "../store/placeRows";

const place = (id: string, parentId: string, level: Place["level"], name: string, was: string[] = []): Place => ({ id, parentId, level, name, was, archived: false, kept: "" });
const book = new PlaceBook([
  place("co", "", "company", "PacOps"),
  place("bb", "co", "site", "Bell Bay"),
  place("ca", "bb", "department", "Carbon", ["Anodes"]),
  place("bk", "ca", "area", "Baking", ["Bake"]),
  place("tm", "bk", "team", "Baking days", ["Bake day crew"]),
  place("we", "co", "site", "Weipa"),
]);
const now = (raw: string, site = "Bell Bay") => manifestNow(raw, book, finder(book), site);

type Settings = Record<string, unknown>;
const slot = (pos: number, cardId: string, cardType: string, settings: Settings) => ({ pos, w: 1, h: 1, nav: pos, cardId, cardType, title: cardId, settings });
const board = (settings: Settings, archived = false) =>
  serializeManifest({
    grid: "3",
    columnTitles: [],
    slots: [slot(1, "c1", "CaptureCard", { config: { columnsJSON: "[]" } }), ...(archived ? [] : [slot(2, "c2", "X", settings)])],
    archivedSlots: archived ? [slot(2, "c2", "X", settings)] : [],
  });
const card = (raw: string) => parseManifest(raw).slots[1].settings as { config: Settings } & Settings;

describe("the Advanced winning conditions card", () => {
  const adv = (site: string, area = "Bake") => ({ config: {}, advConditions: { site, groups: [{ id: "bake", department: "Carbon", area, rows: [{ id: "bkd", kind: "team", team: "Bake day crew" }] }] } });
  const cfgOf = (s: Settings) => parseAdvConfig(s[ADV_SETTINGS_KEY]);

  it("is read in the names of today, its ids and so its history untouched", () => {
    const raw = board(adv("Bell Bay"));
    const g = cfgOf(card(now(raw))).groups[0];
    expect([g.area, g.id, g.rows[0].team, g.rows[0].id]).toEqual(["Baking", "bake", "Baking days", "bkd"]);
    expect(parseManifest(now(raw)).slots[0]).toEqual(parseManifest(raw).slots[0]);
  });
  it("follows on an archived slot, held as text, and with no site of its own", () => {
    expect(cfgOf(parseManifest(now(board(adv("Bell Bay"), true))).archivedSlots[0].settings).groups[0].area).toBe("Baking");
    const o = JSON.parse(board(adv("Bell Bay"))) as { slots: { settingsJSON: unknown }[] };
    o.slots[1].settingsJSON = JSON.stringify(o.slots[1].settingsJSON);
    const out = now(JSON.stringify(o));
    expect(typeof (JSON.parse(out) as typeof o).slots[1].settingsJSON).toBe("string");
    expect(cfgOf(card(out)).groups[0].area).toBe("Baking");
    expect(cfgOf(card(now(board(adv(""))))).groups[0].area).toBe("Baking");
  });
  it("is the same text when nothing is behind, at another site, or unreadable", () => {
    for (const raw of [board(adv("Weipa")), '{"slots":[]}', "{broken advConditions"]) expect(now(raw)).toBe(raw);
  });
});

describe("the Priorities and Gantt cards", () => {
  it("have the id of their place beside its names, which are today's", () => {
    expect(card(now(board({ config: { prSite: "Bell Bay", prDepartment: "Anodes", prArea: "Bake", prView: "simple" } }))).config).toEqual({ prSite: "Bell Bay", prDepartment: "Carbon", prArea: "Baking", prPlace: "bk", prView: "simple" });
    expect(card(now(board({ config: { gxSite: "Weipa" } }))).config).toMatchObject({ gxSite: "Weipa", gxPlace: "we" });
  });
  it("with a department alone are on their board's site, and stay so", () => {
    expect(card(now(board({ config: { gxDepartment: "Anodes" } }))).config).toMatchObject({ gxDepartment: "Carbon", gxPlace: "ca" });
    expect(card(now(board({ config: { gxDepartment: "Anodes" } }))).config.gxSite ?? "").toBe("");
  });
  it("that name a place nobody knows are left as they are", () => {
    const raw = board({ config: { prSite: "Gove", prDepartment: "Mine" } });
    expect(now(raw)).toBe(raw);
  });
  it("a pillar chosen by its words gets its id, once", () => {
    const pillars = [{ id: "L1a", name: "Safety First" }];
    const out = pillarIdsNow(board({ config: { prPillar: "safety first" } }), pillars);
    expect(card(out).config).toEqual({ prPillar: "safety first", prPillarId: "L1a" });
    expect(pillarIdsNow(out, [{ id: "other", name: "Safety First" }])).toBe(out);
    const lost = board({ config: { prPillar: "Gone" } });
    expect(pillarIdsNow(lost, pillars)).toBe(lost);
  });
});
