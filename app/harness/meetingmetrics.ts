// The Metrics card on a MEETING board (cards proposal 2026-12-15, piece
// 2): its own list from its settings; today's meeting beside a past one
// (as at that meeting's date); the picture each stores; and the list in
// the card's settings, as the card studio hosts it.
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { seed } from "./prioritiesSeed";
import { seed as seedSeries } from "./seriesStub";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { mountMetricsCard } from "../src/improvement/metricsCard";
import { mountCardMetrics, cardMetricSeries } from "../src/improvement/cardMetricsSettings";
import type { TemplateMetric } from "../src/improvement/templateModel";
import { saveDriver } from "../src/store/valueDrivers";
import { newNode } from "../src/improvement/vdt/model";
import { CardSettingsEditor } from "../../controls/CardSettings/editor";
import { parseDraft } from "../../controls/CardSettings/types";

const BOARD = "m-sos";
const CARD = "mc1";
const metric = (key: string, name: string, over: Partial<TemplateMetric> = {}): TemplateMetric => ({ key, name, unit: "t", target: 50, goodDirection: "up", tracking: "value", kind: "own", cadence: "weekly", ...over });
const METRICS: TemplateMetric[] = [
  metric("tonnes", "Tonnes hauled"),
  metric("delays", "Delay minutes", { unit: "min", target: 30, goodDirection: "down" }),
  { key: "start", name: "Safe start", unit: "", target: null, goodDirection: "up", tracking: "goodbad", kind: "own", cadence: "weekly" },
  // options stored before they had ids; five readings say "Delayed", which
  // none of them does (Ben, 2026-12-29)
  {
    key: "plan", name: "Shutdown plan", unit: "", target: null, goodDirection: "up", tracking: "picklist", kind: "own", cadence: "weekly",
    options: [{ label: "On track", state: "green" }, { label: "At risk", state: "amber" }, { label: "Off track", state: "red" }],
  },
];
// eight weekly readings up to the week of 2026-12-14; the past meeting is 2026-11-24
const weeks = ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"];

const host = document.getElementById("host")!;
const panel = (label: string, h = 380): { box: HTMLElement; pic: HTMLElement; note: HTMLElement } => {
  const cell = document.createElement("div");
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.style.cssText = `height:${h}px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column`;
  const note = document.createElement("div");
  note.className = "saved";
  note.style.cssText = "font-size:12px;color:#57534a;margin:6px 0";
  const pic = document.createElement("div");
  pic.className = "picture";
  pic.style.cssText = "width:240px;border:1px solid #d9d3c8;border-radius:8px;overflow:hidden;background:#fff";
  cell.append(cap, box, note, pic);
  host.appendChild(cell);
  return { box, pic, note };
};

void (async () => {
  await detectHost();
  await seed();
  await Ben_ltkboardsService.create({ ben_boardid: BOARD, ben_name: "Start of shift", ben_boardkind: "meeting", ben_site: "Weipa", ben_occurrencesettings: "{}" } as never);
  // a small value driver tree at the site: a computed driver over two leaves
  const top = { ...newNode("Weipa", "", "Production"), cadence: "weekly" as const };
  await saveDriver(top);
  await saveDriver({ ...newNode("Weipa", top.id, "Yield"), cadence: "weekly" as const, unit: "%" });
  await saveDriver({ ...newNode("Weipa", top.id, "Flow"), cadence: "monthly" as const, unit: "kL" });
  METRICS.forEach((m, mi) => {
    seedSeries(
      BOARD,
      cardMetricSeries(CARD, m),
      weeks.map((d, k) => ({ key: `w${k}`, date: d, shift: "-", value: m.tracking === "picklist" ? (k < 5 ? "Delayed" : k === 5 ? "Off track" : "On track") : m.tracking === "goodbad" ? (k === 6 ? "0" : "1") : String(40 + k * 2 + mi * 3) }))
    );
  });
  const mount = (label: string, when: string, readOnly: boolean, settings: Record<string, unknown>) => {
    const p = panel(label);
    let saves = 0;
    mountMetricsCard({
      host: p.box,
      title: "",
      boardId: BOARD,
      cardId: CARD,
      outputJson: "",
      people: [],
      theme: defaultTheme(),
      readOnly,
      settings,
      instanceKey: `${BOARD}:${CARD}`,
      instanceWhen: when,
      actions: [],
      palette: {},
      sources: [],
      viewer: { whoId: "", who: "" },
      onSave: (json, svg) => {
        saves++;
        p.note.textContent = `saved ${saves}× — ${json}`;
        if (svg !== "") p.pic.innerHTML = svg.replace(/width="480" height="320"/, 'width="240" height="160"');
      },
      onTile: (svg) => {
        if (svg !== "") p.pic.innerHTML = svg.replace(/width="480" height="320"/, 'width="240" height="160"');
      },
      onActions: () => undefined,
    });
  };
  mount("Today's meeting (2026-12-15)", "2026-12-15T06:00", false, { metrics: METRICS });
  mount("A past meeting (2026-11-24): as at that day", "2026-11-24T06:00", false, { metrics: METRICS });
  mount("A closed past meeting: read-only, nothing saved", "2026-11-24T06:00", true, { metrics: METRICS });
  mount("A card with no metrics yet", "2026-12-15T06:00", false, {});

  // the list, as the card studio hosts it under the card's properties
  const s = panel("The card's settings: its metrics", 420);
  s.box.style.overflow = "auto";
  s.box.style.padding = "10px";
  s.box.style.width = "360px"; // the card studio's properties pane
  const draft = METRICS.map((m) => ({ ...m }));
  // inside the REAL properties editor, as the studio hosts it: the list
  // is handed over as the card's own section, under "Card specific"
  const settings = new CardSettingsEditor(s.box, { onChange: () => undefined });
  settings.setTheme(defaultTheme());
  settings.setChrome("", "");
  const slot = document.createElement("div");
  settings.setCardSpecificSlot(slot);
  settings.setDraft(parseDraft(JSON.stringify({ cardType: "MetricsCard", title: "Metrics" })), true);
  const h = await mountCardMetrics({ host: slot, boardId: BOARD, cardId: CARD, metrics: draft, onChanged: () => (s.note.textContent = `draft: ${draft.map((m) => m.name).join(", ") || "(none)"}`) });
  (window as unknown as { afterSave: () => Promise<void>; draft: TemplateMetric[] }).afterSave = h.afterSave;
  (window as unknown as { draft: TemplateMetric[] }).draft = draft;
  // the card drawn from the draft as it stands, once its options are saved
  (window as unknown as { drawDraft: () => void }).drawDraft = () => mount("From the settings as they stand", "2026-12-15T06:00", false, { metrics: draft });
  const i = panel("On an initiative's board: nothing to set", 120);
  await mountCardMetrics({ host: i.box, boardId: "init-in-h1", cardId: "mc1", metrics: [], onChanged: () => undefined });
})();
