// The Advanced winning conditions card
// (docs/advanced-conditions-plan-2026-12-21.md) over the in-memory series
// and Dataverse: the slide's four places, Bake with a continuous roster
// AND a day crew, marks and field values seeded over the last days.
//
//   (none)       the card at a board's width, a meeting at 07:00 on 21 Dec
//   ?night=1     the same meeting at 19:00: it opens on the night shift
//   ?narrow=1    in a 380 px pane: blocks
//   ?tile=1      as a tile on the board's overview
//   ?ro=1        a closed meeting: read-only
//   ?simple=1    one standard list, no rosters, no fields
//   ?specific=1  specific fields for each row
//   ?weekly=1    a weekly site card: no rosters, a mark a week, fields
//   ?weekdays=1  the same, weekdays only
//   ?empty=1     not set up yet
//   ?settings=1  the builder, beside the card it sets up
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { defaultPalette, paletteMap } from "../../shared/palette";
import { seed } from "./prioritiesSeed";
import { seed as seedSeries } from "./seriesStub";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { saveSiteDepartments, saveSiteSettings, saveSiteTeams, siteSettings } from "../src/store/config";
import { mountAdvancedConditions } from "../src/conditions/advancedCard";
import { addDaysIso, addPeriods, encodeValue, fieldKey, figureKey, intervalOf, markKey, parseAdvConfig } from "../../controls/AdvancedConditions/types";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const BOARD = "m-adv";
const CARD = "c-adv";
const DAY = "2026-12-21";
const WHEN = `${DAY}T${q.has("night") ? "19:00" : "07:00"}:00Z`;

const cond = (id: string, name: string, prompt = "") => ({ id, name, prompt });
const top3 = { id: "top3", type: "lines", label: "Top 3 priorities", lines: 3 };
// ?long=1: the carried field is a long text one, to see its popup
const limit = { id: "limit", type: new URLSearchParams(location.search).has("long") ? "longtext" : "text", label: "Standing constraint", carry: true };
const hands = { id: "hands", type: "number", label: "On shift" };

const slide = {
  site: "Weipa",
  condMode: "specific",
  fieldMode: q.has("specific") ? "specific" : "standard",
  fields: [top3, limit, hands],
  groups: [
    {
      id: "bake",
      department: "Carbon",
      area: "Bake",
      rows: [
        { id: "bks", kind: "pattern", pattern: "p1", grain: "shift", conditions: [cond("crew", "Crew strength", "Everyone rostered is here"), cond("tools", "Tools available"), cond("cranes", "Cranes available", "Both cranes running")], fields: [top3, limit] },
        { id: "bkd", kind: "team", team: "Bake day crew", grain: "day", conditions: [cond("crew", "Crew strength"), cond("permits", "Permits ready")], fields: [top3] },
      ],
    },
    { id: "green", department: "Carbon", area: "Green", rows: [{ id: "grn", kind: "pattern", pattern: "p1", grain: "shift", conditions: [cond("crew", "Crew strength"), cond("tools", "Tools available"), cond("raw", "Raw materials")], fields: [top3, hands] }] },
    { id: "rod", department: "Carbon", area: "Rodding Room", rows: [{ id: "rod", kind: "hand", name: "Two shifts", grain: "shift", conditions: [cond("crew", "Crew strength"), cond("tools", "Tools available"), cond("mobile", "Mobile equipment")], fields: [top3] }] },
    { id: "maint", department: "Maintenance", area: "", rows: [{ id: "mnt", kind: "whole", grain: "day", conditions: [cond("crew", "Crew strength"), cond("permits", "Permits ready"), cond("mobile", "Mobile equipment")], fields: [top3] }] },
  ],
};

const simple = {
  site: "Weipa",
  conditions: [cond("staff", "Staffing"), cond("equip", "Equipment"), cond("mat", "Materials"), cond("qual", "Quality checks")],
  groups: [
    { id: "bake", department: "Carbon", area: "Bake", rows: [] },
    { id: "green", department: "Carbon", area: "Green", rows: [] },
    { id: "rod", department: "Carbon", area: "Rodding Room", rows: [] },
  ],
};

const weekly = {
  ...simple,
  conditions: [
    ...simple.conditions.slice(0, 2),
    { id: "plan", name: "Plan attainment", prompt: "Jobs done of jobs planned", kind: "number", unit: "%", target: 80, low: 70 },
    { id: "inj", name: "Spills", kind: "number", target: 1, high: 3 },
    { id: "tonnes", name: "Tonnes moved", kind: "number", unit: "t" },
  ],
  interval: q.has("weekdays") ? "weekday" : "week",
  fields: [{ id: "focus", type: "longtext", label: "Focus" }, limit],
};
const setup = q.has("weekly") || q.has("weekdays") ? weekly : q.has("simple") ? simple : slide;

const codes = [
  { code: "good", label: "Good", color: "good", icon: "✓" },
  { code: "watch", label: "Watch", color: "atrisk", icon: "!" },
  { code: "issue", label: "Issue", color: "issue", icon: "✕" },
];

const panel = (label: string, css: string, cls = ""): HTMLElement => {
  const cell = document.createElement("div");
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.style.cssText = `background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;position:relative;${css}`;
  if (cls !== "") box.className = cls;
  cell.append(cap, box);
  host.appendChild(cell);
  return box;
};

void (async () => {
  await detectHost();
  await seed();
  await Ben_ltkboardsService.create({
    ben_boardid: BOARD,
    ben_name: "Carbon start of shift",
    ben_boardkind: "meeting",
    ben_site: "Weipa",
    ben_department: "Carbon",
    ben_occurrencesettings: JSON.stringify({ title: "Carbon start of shift", meeting: { org: { site: "Weipa", department: "Carbon" }, owner: { whoId: "u1", who: "Ben Pechey" }, participants: [] } }),
  } as never);
  await saveSiteDepartments("Weipa", [{ department: "Carbon", areas: ["Bake", "Green", "Rodding Room"] }, { department: "Maintenance", areas: ["Workshop"] }]);
  await saveSiteTeams("Weipa", [
    { department: "Carbon", area: "Bake", team: "Bake A crew", owners: [], pattern: "p1", place: "A" },
    { department: "Carbon", area: "Bake", team: "Bake B crew", owners: [], pattern: "p1", place: "B" },
    { department: "Carbon", area: "Bake", team: "Bake C crew", owners: [], pattern: "p1", place: "C" },
    { department: "Carbon", area: "Bake", team: "Bake D crew", owners: [], pattern: "p1", place: "D" },
    { department: "Carbon", area: "Bake", team: "Bake day crew", owners: [], pattern: "", place: "" },
    { department: "Carbon", area: "Green", team: "Green A", owners: [], pattern: "p1", place: "A" },
    { department: "Carbon", area: "Green", team: "Green B", owners: [], pattern: "p1", place: "B" },
    { department: "Maintenance", area: "Workshop", team: "Workshop days", owners: [], pattern: "", place: "" },
  ]);
  await saveSiteSettings("Weipa", {
    ...(await siteSettings("Weipa")),
    rosterPatternsJson: JSON.stringify([{ id: "p1", name: "Continuous", pattern: "2D-2N-4O", baseDate: "2026-12-01", crews: ["A", "B", "C", "D"], dayStart: "06:00" }]),
  });

  // ---- entries: marks over ten days, and a few field values ----
  const cfg = parseAdvConfig(setup);
  const interval = intervalOf(cfg);
  const cells: { key: string; date: string; shift: string; value: string; long?: string }[] = [];
  const pick = (n: number) => (n % 7 === 0 ? "issue" : n % 5 === 0 ? "watch" : n % 9 === 8 ? "" : "good");
  let n = 0;
  for (const g of cfg.groups) {
    for (const row of g.rows) {
      const conds = cfg.condMode === "standard" ? cfg.conditions : row.conditions;
      for (const c of conds) {
        for (let back = 0; back < 40; back++) {
          const date = addPeriods(interval, DAY, -back);
          for (const shift of row.grain === "shift" ? ["D", "N"] : ["-"]) {
            // today's night has not happened yet at a morning meeting
            if (back === 0 && shift === "N" && !q.has("night")) continue;
            if (c.kind === "number") {
              const seen = ++n * 7;
              if (back !== 0 || g.id !== "rod")
                cells.push({ key: figureKey(row.id, c.id, interval), date, shift, value: String(c.id === "plan" ? 64 + (seen % 31) + (back % 3 ? 0.5 : 0) : c.id === "inj" ? seen % 5 : 1200 + seen * 13) });
              continue;
            }
            const v = pick(++n + back);
            if (v !== "") cells.push({ key: markKey(row.id, c.id, interval), date, shift, value: v });
          }
        }
      }
    }
  }
  const put = (rowId: string, f: { id: string; carry?: boolean }, date: string, shift: string, v: unknown) => {
    const enc = encodeValue(v as never)!;
    cells.push({ key: fieldKey(rowId, f.id, f.carry === true), date, shift, value: enc.value, ...(enc.long !== undefined ? { long: enc.long } : {}) });
  };
  put("bks", top3, DAY, "D", ["Clear the furnace 3 backlog", "Crane 2 inspection at 10:00", "Handover notes for nights"]);
  put("bks", top3, addDaysIso(DAY, -1), "N", ["Hold the bake curve", "Check the flue dampers", ""]);
  put("bks", limit, addDaysIso(DAY, -3), "N", "Crane 2 limited to 8 tonnes");
  put("bkd", top3, DAY, "-", ["Permit for the roof access", "", ""]);
  put("grn", top3, DAY, "D", ["Mixer changeover", "Raw material delivery 13:00", "Stocktake"]);
  put("grn", hands, DAY, "D", 11);
  put("mnt", top3, addDaysIso(DAY, -1), "-", ["Yesterday's list", "Conveyor guard", ""]);
  // a carried value from before the five weeks the card reads at first
  put("grn", limit, addDaysIso(DAY, -50), "D", "Mixer 1 on reduced speed");
  seedSeries(BOARD, CARD, cells);

  const settings: Record<string, unknown> = { config: { statusCodes: codes } };
  if (!q.has("empty")) settings.advConditions = setup;
  const base = {
    title: "Our winning conditions",
    boardId: BOARD,
    cardId: CARD,
    outputJson: "",
    people: [
      { whoId: "u1", who: "Ben Pechey" },
      { whoId: "u2", who: "Priya Deol" },
    ],
    theme: defaultTheme(),
    readOnly: q.has("ro"),
    settings,
    instanceKey: `${BOARD}:${CARD}`,
    instanceWhen: WHEN,
    actions: [],
    palette: paletteMap(defaultPalette()),
    sources: [],
    viewer: { whoId: "u1", who: "Ben Pechey" },
    onSave: (_json: string, svg: string) => console.log("onSave picture", svg.length),
    onTile: () => undefined,
    onActions: (a: unknown[]) => console.log("onActions", a),
  };

  if (q.has("settings")) {
    host.style.maxWidth = "1500px";
    const pair = document.createElement("div");
    pair.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr) 460px;gap:12px;align-items:start";
    host.appendChild(pair);
    const left = document.createElement("div");
    left.style.cssText = "height:640px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column;position:relative";
    const right = document.createElement("div");
    right.style.cssText = "background:#fff;border:1px solid #d9d3c8;border-radius:10px;padding:12px;min-height:640px";
    pair.append(left, right);
    let unmount = mountAdvancedConditions({ ...base, host: left, designTime: true, readOnly: true } as never);
    const { mountAdvancedSettings } = await import("../src/conditions/advancedSettings");
    const draft = parseAdvConfig(q.has("empty") ? { site: "Weipa" } : setup);
    let timer: ReturnType<typeof setTimeout> | null = null;
    mountAdvancedSettings({
      host: right,
      boardId: BOARD,
      config: draft,
      onChanged: (next) => {
        settings.advConditions = next;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          unmount();
          unmount = mountAdvancedConditions({ ...base, settings: { ...settings }, host: left, designTime: true, readOnly: true } as never);
        }, 400);
      },
    });
    return;
  }

  const box = q.has("narrow")
    ? panel("In a 380 px pane: blocks", "width:380px;height:720px")
    : q.has("tile")
      ? panel("As a tile on the board's overview", "width:760px;height:420px", "ltk-tile")
      : panel(`A meeting at ${WHEN.slice(11, 16)} on 21 Dec${q.has("ro") ? ", closed" : ""}`, "height:660px");
  mountAdvancedConditions({ ...base, host: box } as never);
})();
