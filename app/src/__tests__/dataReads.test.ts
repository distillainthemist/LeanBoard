// What the app asks Dataverse for, and what it does with the answer
// (the data review, step 1, 2026-12-29): one meeting's cards and not the
// year's, one read of the settings, metrics read together, and no write
// whose refusal goes unseen.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface Asked {
  table: string;
  filter: string;
  select?: string[];
}
type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  asked: [] as { table: string; filter: string; select?: string[] }[],
  wrote: [] as { table: string; kind: string; id: string; fields: Record<string, unknown> }[],
  rows: {} as Record<string, Record<string, unknown>[]>,
  refuse: new Set<string>(),
  manifest: JSON.stringify({ grid: "2", slots: [{ pos: 1, cardId: "c1", cardType: "CanvasCard", title: "One" }], archivedSlots: [] }),
}));
const manifest = h.manifest;

/** A stand-in service: answers with the rows its filter names, by the few
 *  shapes these stores send. A refusal RESOLVES, as the SDK's does. */
function service(table: string, idKey: string) {
  const no = { success: false, error: { message: "refused" } };
  return {
    getAll: async (o: { filter?: string; select?: string[] } = {}) => {
      const f = o.filter ?? "";
      h.asked.push({ table, filter: f, select: o.select });
      if (h.refuse.has(`${table}.read`)) return no;
      const of = (col: string) => [...f.matchAll(new RegExp(`${col} eq '?([^' )]+)'?`, "g"))].map((m) => m[1]);
      const inst = of("_ben_instance_value");
      const cards = of("ben_cardid");
      const boards = of("ben_boardid");
      const ids = of(idKey);
      const sites = of("ben_site");
      const from = /ben_date ge (\S+)/.exec(f)?.[1] ?? "";
      const spec = f.includes("startswith(ben_serieskey");
      const data = (h.rows[table] ?? []).filter(
        (r) =>
          (inst.length === 0 || inst.includes(String(r._ben_instance_value ?? "null"))) &&
          (!f.includes("_ben_instance_value ne null") || r._ben_instance_value != null) &&
          (cards.length === 0 || cards.includes(String(r.ben_cardid))) &&
          (boards.length === 0 || boards.includes(String(r.ben_boardid))) &&
          (ids.length === 0 || ids.includes(String(r[idKey]))) &&
          (sites.length === 0 || sites.includes(String(r.ben_site))) &&
          (from === "" || String(r.ben_date) >= from) &&
          (!spec || String(r.ben_serieskey).startsWith("spec:"))
      );
      return { success: true, data };
    },
    create: async (fields: Row) => {
      h.wrote.push({ table, kind: "create", id: "", fields });
      if (h.refuse.has(`${table}.create`)) return no;
      const row = { ...fields, [idKey]: `new-${h.wrote.length}` };
      (h.rows[table] ??= []).push(row);
      return { success: true, data: row };
    },
    update: async (id: string, fields: Row) => {
      h.wrote.push({ table, kind: "update", id, fields });
      if (h.refuse.has(`${table}.update`)) return no;
      Object.assign((h.rows[table] ?? []).find((r) => r[idKey] === id) ?? {}, fields);
      return { success: true, data: {} };
    },
    delete: async (id: string) => {
      h.wrote.push({ table, kind: "delete", id, fields: {} });
      h.rows[table] = (h.rows[table] ?? []).filter((r) => r[idKey] !== id);
    },
  };
}
vi.mock("@microsoft/power-apps/data", () => ({ getClient: () => ({}) }));
vi.mock("../runtime", () => ({ currentViewer: () => null }));
vi.mock("../generated/services/Ben_ltkboardinstancesService", () => ({ Ben_ltkboardinstancesService: service("instances", "ben_ltkboardinstanceid") }));
vi.mock("../generated/services/Ben_ltkcarddatasService", () => ({ Ben_ltkcarddatasService: service("cards", "ben_ltkcarddataid") }));
vi.mock("../generated/services/Ben_ltksitesettingsesService", () => ({ Ben_ltksitesettingsesService: service("settings", "ben_ltksitesettingsid") }));
vi.mock("../generated/services/Ben_ltkcardseriesesService", () => ({ Ben_ltkcardseriesesService: service("series", "ben_ltkcardseriesid") }));
vi.mock("../store/boards", () => ({ getBoard: async () => ({ id: "B", boardId: "mt-1", name: "Daily", manifestRaw: h.manifest, occurrenceSettingsRaw: "" }) }));

import { bumpChange } from "../store/changes";
import { eachTogether } from "../store/dv";
import { closeInstance, createInstance, listInstanceHeads, resetInstance, saveInstanceManifest } from "../store/instances";
import { liveRowsOf, newestDocuments, rowsOfMeeting } from "../store/cards";
import { companies, improvementSettingsJson, prioritySettingsJson, saveCompanies, siteCompanies, SETTINGS_TOPIC } from "../store/config";
import { readLasts } from "../improvement/metricValues";
import type { MetricLocation } from "../improvement/metricLocation";
import { todayIso } from "../../../shared/schema/id";

const meeting = (id: string, when: string, status = "open", manifestRaw = ""): Row => ({ ben_ltkboardinstanceid: id, ben_boardid: "mt-1", ben_when: when, ben_status: status, ben_isadhoc: false, ben_manifestjson: manifestRaw });
const card = (id: string, inst: string | null, cardId: string, doc: string): Row => ({ ben_ltkcarddataid: id, _ben_instance_value: inst, ben_boardid: "mt-1", ben_cardid: cardId, ben_outputjson: doc, ben_tilesvg: "<svg/>" });
const asksOf = (table: string): Asked[] => h.asked.filter((a) => a.table === table);

beforeEach(() => {
  h.asked.length = 0;
  h.wrote.length = 0;
  h.refuse.clear();
  for (const k of Object.keys(h.rows)) delete h.rows[k];
  bumpChange(SETTINGS_TOPIC);
});

describe("a meeting's board reads one meeting", () => {
  it("lists its meetings without their layouts", async () => {
    h.rows.instances = [meeting("i1", "2026-12-21T07:00:00Z", "closed", manifest)];
    const [head] = await listInstanceHeads("mt-1");
    expect(asksOf("instances")[0].select).not.toContain("ben_manifestjson");
    expect(head).not.toHaveProperty("manifestRaw");
  });
  it("asks for the living rows and one meeting's apart", async () => {
    h.rows.cards = [card("a", null, "c1", "live"), card("b", "i1", "c1", "one"), card("c", "i2", "c1", "two")];
    expect((await liveRowsOf("mt-1")).map((r) => r.outputJson)).toEqual(["live"]);
    expect((await rowsOfMeeting("i2")).map((r) => r.outputJson)).toEqual(["two"]);
  });
});

describe("another card's newest documents", () => {
  const heads = Array.from({ length: 30 }, (_, i) => ({ id: `i${i}`, when: `2026-${String(12 - Math.floor(i / 3)).padStart(2, "0")}-${String(28 - (i % 3)).padStart(2, "0")}T07:00:00Z` }));
  it("come from a handful of meetings, without pictures", async () => {
    h.rows.cards = heads.map((x) => card(x.id, x.id, "c1", `doc ${x.id}`));
    const got = await newestDocuments("mt-1", "c1", heads, 1);
    expect([got[0].outputJson, got[0].when]).toEqual(["doc i0", heads[0].when]);
    expect(asksOf("cards")).toHaveLength(1);
    expect(asksOf("cards")[0].select).not.toContain("ben_tilesvg");
    expect(got).toHaveLength(5);
  });
  it("go further back only where those were empty", async () => {
    h.rows.cards = heads.map((x, i) => card(x.id, x.id, "c1", i === 12 ? "the last one written" : ""));
    const got = await newestDocuments("mt-1", "c1", heads, 1);
    expect(got.find((r) => r.outputJson !== "")?.outputJson).toBe("the last one written");
    expect(asksOf("cards")).toHaveLength(2);
  });
});

describe("starting a meeting", () => {
  it("opens the one a colleague started since the board was opened", async () => {
    h.rows.instances = [meeting("theirs", "2026-12-29T07:00:00.000Z")];
    const got = await createInstance("mt-1", "2026-12-29T07:00:00Z", false);
    expect(got.id).toBe("theirs");
    expect(h.wrote).toEqual([]);
  });
  it("makes a new one at another time", async () => {
    h.rows.instances = [meeting("theirs", "2026-12-28T07:00:00Z")];
    expect((await createInstance("mt-1", "2026-12-29T07:00:00Z", false)).id).not.toBe("theirs");
    expect(h.wrote.map((w) => `${w.table}.${w.kind}`)).toEqual(["instances.create", "cards.create"]);
  });
  it("leaves nothing half made when a card is refused", async () => {
    h.refuse.add("cards.create");
    await expect(createInstance("mt-1", "2026-12-29T07:00:00Z", false)).rejects.toThrow();
    expect(h.rows.instances).toEqual([]);
  });
});

describe("a meeting's cards are made and closed together (2026-12-29)", () => {
  const slot = (cardId: string, cardType: string, policy: string, more: Record<string, string> = {}) => ({ cardId, cardType, title: cardId, pos: 1, settingsJSON: { board: { policy }, config: more } });
  const many = JSON.stringify({
    slots: [
      ...Array.from({ length: 6 }, (_, i) => slot(`c${i}`, "Capture", "carry")),
      ...Array.from({ length: 3 }, (_, i) => slot(`s${i}`, "Capture", "shared")),
      slot("link", "LinkCard", "carry", { sourceBoardId: "other", sourceCardId: "x1" }),
      slot("acts", "ActionBoard", "carry"),
    ],
  });
  const was = h.manifest;
  beforeEach(() => void (h.manifest = many));
  afterEach(() => void (h.manifest = was));

  it("two reads for what they start from, whatever the number of cards", async () => {
    h.rows.instances = [meeting("before", "2026-12-28T07:00:00Z", "closed")];
    h.rows.cards = [
      card("p0", "before", "c0", "carried"),
      card("t0", null, "c0", "standard"),
      card("t1", null, "c1", "standard one"),
      card("l0", null, "s0", "living"),
    ];
    const made = await createInstance("mt-1", "2026-12-29T07:00:00Z", false);
    // (and one look for each shared card with no living row yet)
    expect(asksOf("cards")).toHaveLength(4);
    const rows = h.rows.cards.filter((r) => r["ben_Instance@odata.bind"] === `/ben_ltkboardinstances(${made.id})`);
    expect(rows.map((r) => r.ben_cardid).sort()).toEqual(["c0", "c1", "c2", "c3", "c4", "c5", "link", "s0", "s1", "s2"]);
    const doc = (id: string) => rows.find((r) => r.ben_cardid === id)?.ben_outputjson;
    expect([doc("c0"), doc("c1"), doc("c2"), doc("s0")]).toEqual(["carried", "standard one", "", ""]);
  });

  it("a reset that cannot read what it starts from clears nothing", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z")];
    h.rows.cards = [card("a", "i1", "c0", "kept")];
    h.refuse.add("cards.read");
    await expect(resetInstance({ id: "i1", boardId: "mt-1", when: "2026-12-20T07:00:00Z", status: "open", isAdhoc: false })).rejects.toThrow();
    expect(h.rows.cards).toHaveLength(1);
  });

  it("closing takes each shared card's picture, and a linked card's from its source", async () => {
    const pic = (r: Row, svg: string): Row => ({ ...r, ben_tilesvg: svg });
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z")];
    h.rows.cards = [
      ...["s0", "s1", "s2", "link", "c0"].map((id) => pic(card(`i-${id}`, "i1", id, ""), "")),
      pic(card("l0", null, "s0", ""), "<svg>s0</svg>"),
      pic(card("l1", null, "s1", ""), "<svg>s1</svg>"),
      { ...pic(card("x", null, "x1", ""), "<svg>source</svg>"), ben_boardid: "other" },
    ];
    await closeInstance({ id: "i1", boardId: "mt-1", when: "", status: "open", isAdhoc: false });
    const svg = (id: string) => h.rows.cards.find((r) => r.ben_ltkcarddataid === `i-${id}`)?.ben_tilesvg;
    expect(["s0", "s1", "s2", "link", "c0"].map(svg)).toEqual(["<svg>s0</svg>", "<svg>s1</svg>", "", "<svg>source</svg>", ""]);
    expect(asksOf("cards")).toHaveLength(3);
    expect(h.wrote[h.wrote.length - 1].table).toBe("instances"); // closed last
  });
});

describe("writes made together", () => {
  it("end only when every one has, and the first failure is thrown", async () => {
    const done: number[] = [];
    const run = eachTogether([1, 2, 3], async (n) => {
      if (n === 1) throw new Error("one");
      await new Promise((r) => setTimeout(r, 10));
      done.push(n);
    });
    await expect(run).rejects.toThrow("one");
    expect(done).toEqual([2, 3]);
  });
});

describe("closing a meeting", () => {
  it("writes closed and the layout together", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z")];
    await closeInstance({ id: "i1", boardId: "mt-1", when: "", status: "open", isAdhoc: false });
    const w = h.wrote.filter((x) => x.table === "instances");
    expect(w).toHaveLength(1);
    expect(w[0].fields.ben_status).toBe("closed");
    expect(String(w[0].fields.ben_manifestjson)).toContain("c1");
  });
  it("refused, says so and stays open", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z")];
    h.refuse.add("instances.update");
    await expect(closeInstance({ id: "i1", boardId: "mt-1", when: "", status: "open", isAdhoc: false })).rejects.toThrow();
    expect(h.rows.instances[0].ben_status).toBe("open");
  });
  it("keeps an adjusted meeting's own layout, read from the row", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z", "open", '{"slots":[]}')];
    await closeInstance({ id: "i1", boardId: "mt-1", when: "", status: "open", isAdhoc: false });
    expect(h.rows.instances[0].ben_manifestjson).toBe('{"slots":[]}');
  });
  it("leaves alone one a colleague has just closed", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z", "closed", manifest)];
    await closeInstance({ id: "i1", boardId: "mt-1", when: "", status: "open", isAdhoc: false });
    expect(h.wrote).toEqual([]);
  });
  it("a refused layout or reset is not taken for done", async () => {
    h.rows.instances = [meeting("i1", "2026-12-20T07:00:00Z")];
    h.refuse.add("instances.update");
    await expect(saveInstanceManifest("i1", "{}")).rejects.toThrow();
    await expect(resetInstance({ id: "i1", boardId: "mt-1", when: "2026-12-20T07:00:00Z", status: "open", isAdhoc: false })).rejects.toThrow();
  });
});

describe("the settings rows", () => {
  beforeEach(() => {
    h.rows.settings = [
      { ben_ltksitesettingsid: "app", ben_site: "__app__", ben_companies: '["Pechey"]', ben_improvementsettings: "imp", ben_prioritysettings: "pri" },
      { ben_ltksitesettingsid: "s1", ben_site: "Warwick", ben_company: "Pechey" },
    ];
  });
  it("are read once for all who ask, without the big columns", async () => {
    await Promise.all([companies(), siteCompanies(), improvementSettingsJson(), prioritySettingsJson()]);
    await companies();
    const asks = asksOf("settings");
    expect(asks).toHaveLength(1);
    for (const big of ["ben_logo", "ben_healthchecks", "ben_helpwords", "ben_problemorder"]) expect(asks[0].select).not.toContain(big);
  });
  it("are read again after a save", async () => {
    await companies();
    await saveCompanies(["Pechey", "Second"]);
    expect(await companies()).toEqual(["Pechey", "Second"]);
  });
});

describe("many metrics' last readings", () => {
  const place = (cardId: string, cadence: MetricLocation["cadence"] = "weekly"): MetricLocation =>
    ({ boardId: "vdt", cardId, driverId: "", actualKey: "", isActual: (k: string) => k !== "" && !k.startsWith("spec:"), cadence }) as unknown as MetricLocation;
  const cell = (cardId: string, key: string, date: string, value: string): Row => ({ ben_boardid: "vdt", ben_cardid: cardId, ben_serieskey: key, ben_date: date, ben_shift: "-", ben_value: value });
  it("are asked for together, and each gets its own", async () => {
    const today = todayIso();
    h.rows.series = Array.from({ length: 45 }, (_, i) => cell(`m${i}`, "k", today, String(i)));
    h.rows.series.push(cell("m7", "spec:plan", "2026-01-01", "99"));
    const got = await readLasts(Array.from({ length: 45 }, (_, i) => ({ loc: place(`m${i}`), d: null })));
    expect(got.map((v) => v?.last)).toEqual(Array.from({ length: 45 }, (_, i) => i));
    expect(got[7]?.spec.plan).toHaveLength(1);
    expect(got[8]?.spec.plan).toHaveLength(0);
    // twenty places a request, readings and plans: six, where it was ninety
    expect(asksOf("series")).toHaveLength(6);
  });
  it("a longer window beside it does not lend a weekly metric old readings to its tail", async () => {
    h.rows.series = [cell("week", "k", "1999-01-04", "1"), cell("week", "k2", todayIso(), "5"), cell("year", "k", "1999-01-01", "7")];
    const [week, year] = await readLasts([
      { loc: place("week"), d: null },
      { loc: place("year", "annually" as MetricLocation["cadence"]), d: null },
    ]);
    expect(week?.tail).toEqual([5]);
    expect(year?.last).toBe(7);
  });
});

describe("no write goes unseen", () => {
  const src = import.meta.glob("../store/{boards,instances,cards,config}.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  it("in the stores of boards, meetings, cards and settings", () => {
    expect(Object.keys(src)).toHaveLength(4);
    for (const [file, text] of Object.entries(src)) {
      const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      for (const m of code.matchAll(/sService\.(update|create)\(/g)) {
        const near = code.slice(Math.max(0, m.index - 160), m.index + 400);
        expect(/settle\(|result\.success === false|\.create\)?>/.test(near), `${file}: ${code.slice(m.index - 40, m.index + 60)}`).toBe(true);
      }
    }
  });
  it("and the board editor writes 'saved' from one place", () => {
    const text = (import.meta.glob("../screens/composer.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>)["../screens/composer.ts"];
    expect(text.match(/target\.persist\(manifest\)/g)).toHaveLength(2); // the save and its Try again
  });
});
