// Winning conditions and the status tile beside their real settings, on
// marks and a state recorded BEFORE their rows had ids (review faults C8
// and C5, 2027-01-01). Reword, add, remove and answer "It's now…", and
// what was recorded stays with the right row.
import "../src/style.css";
import { defaultTheme } from "../../shared/tokens";
import { defaultPalette, defaultTitlePalette } from "../../shared/palette";
import { CardSettingsEditor } from "../../controls/CardSettings/editor";
import { parseDraft } from "../../controls/CardSettings/types";
import { ConditionsEditor } from "../../controls/ConditionsCard/editor";
import { foundMarksSay, keyAsReading, lostMarksSay, marksById } from "../../controls/ConditionsCard/marks";
import { buildPeriods, parseConditions, parseConditionsInput } from "../../controls/ConditionsCard/types";
import { StatusTileEditor } from "../../controls/StatusTile/editor";
import { parseStateEntries, parseStatusTile } from "../../controls/StatusTile/types";
import { openMenu } from "../src/menu";
import { ratingsFromCells } from "../src/store/seriesMap";

const host = document.getElementById("host")!;
const theme = defaultTheme();
const raw = (v: unknown): string => (typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v));
const box = (h: string): HTMLElement => {
  const d = document.createElement("div");
  d.style.cssText = `${h};background:#fff;border:1px solid #e4dfd6;border-radius:10px;overflow:auto;position:relative`;
  host.appendChild(d);
  return d;
};
const settingsFor = (cardType: string, config: Record<string, unknown>, paint: (cfg: Record<string, unknown>) => void) => {
  const ed = new CardSettingsEditor(box("min-height:420px;padding:10px"), {
    onChange: (d) => paint(((d as unknown as { config?: Record<string, unknown> }).config ?? {}) as Record<string, unknown>),
  } as never);
  ed.setTheme(theme);
  ed.setPalettes(defaultPalette(), defaultTitlePalette());
  ed.setDraft(parseDraft(JSON.stringify({ cardType, title: cardType, config })), true);
  return ed;
};

// ---- conditions: marks under two names in use and one left behind
const days = buildPeriods("day").map((p) => p.key);
const cells = [
  ...days.map((date, i) => ({ key: "Staffing", date, shift: "-", value: i % 3 === 0 ? "issue" : "good" })),
  ...days.slice(0, 4).map((date) => ({ key: "Equipment", date, shift: "-", value: "good" })),
  ...days.slice(0, 5).map((date) => ({ key: "House keeping", date, shift: "-", value: "issue" })),
];
const cnConfig = { conditions: [{ name: "Staffing" }, { name: "Equipment" }, { name: "5S" }] };
const cn = new ConditionsEditor(box("height:420px"), { onChange: () => undefined });
cn.setTheme(theme);
const paintCn = (cfg: Record<string, unknown>) => {
  const conditions = parseConditionsInput(raw(cfg.conditions));
  cn.setOptions({ granularity: "day", conditions });
  const env = parseConditions("").envelope;
  (env.data as { ratings: Record<string, string> }).ratings = ratingsFromCells(marksById(conditions, cells));
  cn.setEnvelope(env, []);
  (window as unknown as Record<string, unknown>).conditions = cfg.conditions;
};
paintCn(cnConfig);
settingsFor("ConditionsCard", cnConfig, paintCn).setOptionWords({ cells: cells.map((c) => keyAsReading(c.key)), menu: openMenu as never, lost: lostMarksSay, found: foundMarksSay });

// ---- the tile: "Off track" by its place alone
const st = new StatusTileEditor(box("height:420px"), { onChange: (e) => ((window as unknown as Record<string, unknown>).tile = JSON.parse(JSON.stringify(e.data))) });
st.setTheme(theme);
const paintSt = (cfg: Record<string, unknown>) => {
  st.setStates(parseStateEntries(raw(cfg.states)));
  (window as unknown as Record<string, unknown>).states = cfg.states;
};
st.setEnvelope(parseStatusTile(JSON.stringify({ schema: "ltk/statustile@1", meta: { title: "", updated: "2026-12-30" }, data: { stateIndex: 2, reason: "Pump 3 is down" } })).envelope);
paintSt({});
settingsFor("StatusTile", {}, paintSt);
