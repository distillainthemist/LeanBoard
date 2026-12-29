// The one door to every table whose rows sit at a place (2026-12-29).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { NO_PLACES, Place, PlaceBook, placesFor, renamed } from "../../../shared/schema/places";
import { priorityKey } from "../../../shared/schema/actionLinks";

const table: Record<string, unknown>[] = [];
vi.mock("../generated/services/Ben_ltkplacesService", () => ({ Ben_ltkplacesService: { getAll: async () => ({ success: true, data: table.map((r) => ({ ...r })) }) } }));

import { bumpChange } from "../store/changes";
import { PLACES_TOPIC, actionKeyNow } from "../store/places";
import { placed } from "../store/placed";
import { PLACE_TABLES, askedNow, levelling, rowNow, toWrite } from "../store/placeRows";
import { movedPlace } from "../../../shared/schema/places";

let n = 0;
const start = () => placesFor(NO_PLACES, ["PacOps"], [{ site: "Weipa", company: "PacOps", archived: false, departments: [{ department: "Mining", areas: ["Bake"] }, { department: "Port", areas: ["Bake"] }], teams: [{ department: "Mining", area: "Bake", team: "Red" }] }], () => `p${++n}`);
const put = (list: Place[]) => {
  table.splice(0, table.length, ...list.map((p) => ({ ben_placeid: p.id, ben_parentid: p.parentId, ben_level: p.level, ben_name: p.name, ben_wasjson: JSON.stringify(p.was), ben_isarchived: p.archived })));
  bumpChange(PLACES_TOPIC);
  return new PlaceBook(list);
};
const idOf = (b: PlaceBook, ...parts: string[]) => b.named(orgRef(...(parts as [string])))!.id;
/** Weipa renamed, and its Mining. */
const later = (list: Place[]) => list.map((p) => (p.name === "Weipa" ? renamed(p, "Weipa North") : p.name === "Mining" ? renamed(p, "Mine") : p));

const wrote: Record<string, unknown>[] = [];
const asked: { filter?: string; select?: string[] }[] = [];
let rows: Record<string, unknown>[] = [];
const service = placed(
  {
    getAll: async (o: { filter?: string; select?: string[] }) => (asked.push(o), { success: true, data: rows }),
    get: async () => ({ success: true, data: rows[0] }),
    create: async (r: Record<string, unknown>) => (wrote.push(r), { success: true, data: r }),
    update: async (_: string, r: Record<string, unknown>) => (wrote.push(r), { success: true, data: r }),
    delete: async () => undefined,
  },
  "priorities"
);
const old = { ben_company: "PacOps", ben_site: "Weipa", ben_department: "Mining", ben_area: "Bake" };
beforeEach(() => {
  wrote.length = asked.length = 0;
  rows = [{ ben_ltkpriorityid: "1", ben_statement: "x", ...old }];
});

describe("a read", () => {
  it("shows the names of today, by the id or by the names it had", async () => {
    put(later(start()));
    const r = await service.getAll({});
    expect(r.data[0]).toMatchObject({ ben_site: "Weipa North", ben_department: "Mine", ben_area: "Bake", ben_statement: "x" });
    expect((await service.get()).data).toMatchObject({ ben_site: "Weipa North" });
  });
  it("asks for the names a site had as well, and for what places a row", async () => {
    put(later(start()));
    await service.getAll({ filter: "ben_active ne false and ben_site eq 'Weipa North'", select: ["ben_site"] });
    expect(asked[0].filter).toBe("ben_active ne false and (ben_site eq 'Weipa North' or ben_site eq 'Weipa')");
    expect(asked[0].select).toEqual(expect.arrayContaining(["ben_department", "ben_placeid"]));
  });
  it("does nothing at all before the setup has run", async () => {
    put([]);
    const r = await service.getAll({ filter: "ben_site eq 'Weipa'", select: ["ben_site"] });
    expect(r.data).toBe(rows);
    expect(asked[0]).toEqual({ filter: "ben_site eq 'Weipa'", select: ["ben_site"] });
    await service.create(old);
    expect(wrote[0]).toEqual(old);
  });
  it("a quote in a name stays quoted", () => {
    const b = new PlaceBook([{ id: "a", parentId: "", level: "site", name: "O'Neil", was: ["O'Neill"], archived: false, kept: "" }]);
    expect(askedNow("ben_site eq 'O''Neil'", b)).toBe("(ben_site eq 'O''Neil' or ben_site eq 'O''Neill')");
  });
});

describe("a write", () => {
  it("puts the place's id beside the names, which are today's", async () => {
    const b = put(later(start()));
    await service.create({ ...old, ben_statement: "y" });
    expect(wrote[0]).toEqual({ ben_company: "PacOps", ben_site: "Weipa North", ben_department: "Mine", ben_area: "Bake", ben_statement: "y", ben_placeid: idOf(b, "", "Weipa North", "Mine", "Bake") });
  });
  it("of ONE of the names moves the row: the rest come from the row", async () => {
    const b = put(later(start()));
    rows = [{ ...old, ben_placeid: idOf(b, "", "Weipa North", "Mine", "Bake") }];
    await service.update("1", { ben_department: "Port" });
    expect(wrote[0]).toMatchObject({ ben_site: "Weipa North", ben_department: "Port", ben_area: "Bake", ben_placeid: idOf(b, "", "Weipa North", "Port", "Bake") });
  });
  it("that names no place reads nothing and adds nothing", async () => {
    put(start());
    await service.update("1", { ben_statement: "z" });
    expect(wrote[0]).toEqual({ ben_statement: "z" });
  });
  it("at a place nobody knows is written as it came, and unplaced", async () => {
    put(start());
    await service.create({ ...old, ben_department: "Mnng" });
    expect(wrote[0]).toEqual({ ...old, ben_department: "Mnng", ben_placeid: null });
  });
});

describe("the other things a row holds", () => {
  const b = new PlaceBook(later(start()));
  it("a meeting's settings, a pillar's site names, a health check's scope, a problem's team", () => {
    const board = rowNow(PLACE_TABLES.boards, { ben_site: "Weipa", ben_department: "Mining", ben_area: "", ben_team: "", ben_occurrencesettings: JSON.stringify({ meeting: { org: { site: "Weipa", department: "Mining", area: "" } } }) }, b);
    expect(JSON.parse(board.ben_occurrencesettings).meeting.org).toMatchObject({ site: "Weipa North", department: "Mine" });
    expect(rowNow(PLACE_TABLES.pillars, { ben_company: "PacOps", ben_sitenamesjson: '{"Weipa":"Zero harm"}' }, b).ben_sitenamesjson).toBe('{"Weipa North":"Zero harm"}');
    expect(rowNow(PLACE_TABLES.templates, { ben_company: "PacOps", ben_sitesjson: '["Weipa","Gove"]' }, b).ben_sitesjson).toBe('["Weipa North","Gove"]');
    expect(rowNow(PLACE_TABLES.health, { ben_site: "Weipa", ben_scopekey: "pillar:abc|org:PacOps|Weipa|Mining|" }, b).ben_scopekey).toBe("pillar:abc|org:PacOps|Weipa North|Mine|");
    const after = new PlaceBook(b.list.map((p) => (p.level === "team" ? renamed(p, "Crimson") : p)));
    expect(rowNow(PLACE_TABLES.initiatives, { ...old, ben_problemjson: '{"team":"Red","actions":[]}' }, after).ben_problemjson).toBe('{"team":"Crimson","actions":[]}');
  });
  it("a row that is level has nothing to write; one that is not, only what differs", () => {
    const done = toWrite(PLACE_TABLES.priorities, old, b).row;
    expect(levelling(PLACE_TABLES.priorities, done, b)).toEqual({ fields: {}, unknown: false });
    expect(Object.keys(levelling(PLACE_TABLES.priorities, old, b).fields).sort()).toEqual(["ben_department", "ben_placeid", "ben_site"]);
  });
  it("everything of a place moved to another", () => {
    const mine = b.named(orgRef("", "Weipa North", "Mine"))!;
    const port = b.named(orgRef("", "Weipa North", "Port"))!;
    const { fields } = levelling(PLACE_TABLES.priorities, old, b, (o, id) => { const p = b.placeOf(o, id); return p && movedPlace(b, p, mine, port); });
    expect(fields).toMatchObject({ ben_department: "Port", ben_placeid: idOf(b, "", "Weipa North", "Port", "Bake") });
  });
  it("an action raised on a priority is found under the organisation's new name", () => {
    const now = orgKey(orgRef("PacOps", "Weipa North", "Mine"));
    expect(actionKeyNow(priorityKey("pr1", "PacOps|Weipa|Mining|"), b)).toBe(priorityKey("pr1", now));
    expect(actionKeyNow(priorityKey("pr1", now), b)).toBe(priorityKey("pr1", now));
    expect(actionKeyNow("board-1:x", b)).toBe("board-1:x");
  });
});

describe("nobody goes round it", () => {
  const files = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  const services = Object.values(PLACE_TABLES).map((t) => t.key.replace(/^ben_ltk|id$/g, ""));
  it("a store takes a table that holds a place only through `placed`", () => {
    const wrong: string[] = [];
    let seen = 0;
    for (const [f, src] of Object.entries(files)) {
      if (/generated\/|__tests__|^\.\//.test(f)) continue;
      // a change time is all the one reads; the other sets the ids
      if (f.endsWith("store/whatChanged.ts") || f.endsWith("store/placeWork.ts")) continue;
      for (const m of src.matchAll(/import \{ (Ben_ltk(\w+)Service)(?: as (\w+))? \} from "[^"]*generated\/services/g)) {
        if (!services.some((s) => m[2] === s || m[2] === `${s}s` || m[2] === `${s}es` || (s.endsWith("y") && m[2] === `${s.slice(0, -1)}ies`))) continue;
        seen++;
        const uses = m[3] ? src.split(m[3]).length - 1 : 9;
        if (uses !== 2 || !src.includes(`placed(${m[3]}, `)) wrong.push(`${f}: ${m[1]}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(15);
  });
});
