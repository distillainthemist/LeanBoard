// The Metrics card as a board overview tile (report 4, issue review
// 2026-12-08): a tile hides every title strip, and each chart's name
// lived in its strip, so eight charts sat unnamed. One, four and eight
// metrics in a 530 × 284 tile, then the opened card, which is unchanged.
// One metric is quarterly and one a picklist with a long option label
// (reports 1 and 3).
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { mountMetricsCard } from "../src/improvement/metricsCard";
import { ownMetricLocation } from "../src/improvement/metricValues";
import { OWN_SERIES_BOARD, ownSeriesCard } from "../src/priorities/model";
import type { TemplateMetric } from "../src/improvement/templateModel";
import { seed as seedSeries } from "./seriesStub";

const value = (key: string, name: string, over: Partial<TemplateMetric> = {}): TemplateMetric => ({ key, name, unit: "", target: 50, goodDirection: "up", tracking: "value", kind: "own", cadence: "weekly", ...over });
const ALL: TemplateMetric[] = [
  value("cycle", "Cycle time", { primary: true }),
  value("tyres", "Tyre life across the whole Andoom haul fleet, all shifts"),
  value("revenue", "Revenue", { cadence: "quarterly", target: 400 }),
  { key: "stage", name: "Rollout stage", unit: "", target: null, goodDirection: "up", tracking: "picklist", kind: "own", cadence: "weekly", options: [{ label: "On track", state: "green" }, { label: "Support needed from group", state: "amber" }, { label: "Complete", state: "green", ends: true }] },
  value("yield", "Yield"),
  value("dust", "Haul road dust", { primary: true }),
  value("queue", "Crusher queue"),
  value("fuel", "Fuel burn"),
];
const weeks = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"];
const quarters = ["2025-03-10", "2025-06-10", "2025-09-10", "2025-12-10", "2026-03-10", "2026-06-10", "2026-09-10"];

const mount = (parent: HTMLElement, id: string, n: number, tile: boolean, label: string) => {
  const cell = document.createElement("div");
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.className = tile ? "ltk-tile" : "";
  box.style.cssText = `width:530px;height:${tile ? 284 : 420}px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column`;
  cell.append(cap, box);
  parent.appendChild(cell);
  const metrics = ALL.slice(0, n);
  for (const m of metrics) {
    const card = ownSeriesCard(id, m.key);
    if (m.tracking === "picklist") seedSeries(OWN_SERIES_BOARD, card, ["On track", "On track", "Support needed from group"].map((v, k) => ({ key: `s${k}`, date: weeks[k + 3], shift: "-", value: v })));
    else if (m.cadence === "quarterly") seedSeries(OWN_SERIES_BOARD, card, [310, 330, 355, 340, 372, 390, 405].map((v, k) => ({ key: `q${k}`, date: quarters[k], shift: "-", value: String(v) })));
    else seedSeries(OWN_SERIES_BOARD, card, [38, 44, 41, 49, 53, 55].map((v, k) => ({ key: `w${k}`, date: weeks[k], shift: "-", value: String(v + (m.key.length % 5)) })));
  }
  mountMetricsCard({
    host: box,
    title: "",
    boardId: OWN_SERIES_BOARD,
    cardId: id,
    outputJson: "",
    people: [],
    theme: defaultTheme(),
    readOnly: true,
    settings: {},
    instanceKey: "",
    instanceWhen: "",
    actions: [],
    palette: {},
    sources: [],
    viewer: { whoId: "", who: "" },
    onSave: () => undefined,
    onActions: () => undefined,
    source: { metrics, site: "", locate: (m, d) => ownMetricLocation(id, m, d), emptyNote: "" },
  });
};

void (async () => {
  await detectHost();
  const host = document.getElementById("host")!;
  mount(host, "t1", 1, true, "Overview tile, one metric");
  mount(host, "t4", 4, true, "Overview tile, four metrics");
  mount(host, "t8", 8, true, "Overview tile, eight metrics");
  mount(host, "o4", 4, false, "Opened card, four metrics (unchanged)");
})();
