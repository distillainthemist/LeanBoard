// Help callouts on every screen (2026-12-31): the REAL screens, with Help
// in the bar and the "?" a popup carries, over the in-memory Dataverse.
//   ?card=FaultTree      a card's own screen, with something in it
//   ?card=X&empty=1      …as it is before anybody writes in it
//   ?screen=board&ritual={…}&start=-7   the ritual's cadence, and the day its
//                        one meeting was started (days from today)
//   ?screen=board|wizard|composer|adjust|hub|settings  &tab=<key>
// `helpNow()` opens help on whatever is in front and lists what it marks:
// { surface, shown: [name…], missing: [name…] } — "missing" is written for
// this surface and has nothing on the screen just now.
import "../src/style.css";
import { ensureStylesheet } from "../../shared/ui/dom";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { setPopupHelp } from "../../shared/ui/helpName";
import { serializeEnvelope } from "../../shared/schema/envelope";
import { helpBarButton, helpButton } from "../src/help/help";
import { detectHost } from "../src/runtime";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { saveMeetingBoard } from "../src/store/boards";
import { createInstance } from "../src/store/instances";
import { saveDriver } from "../src/store/valueDrivers";
import { serializeManifest } from "../src/store/mappers";
import { newNode } from "../src/improvement/vdt/model";
import { newAction } from "../../shared/schema/actions";
import { upsertActions } from "../src/store/actions";
import { setActionViewerProvider } from "../../shared/ui/actionLinkProvider";
import { dump } from "./dataverseStub";
import { seed } from "./prioritiesSeed";
import { installSharePoint } from "./hubSharePoint";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const env = (schema: string, data: unknown) => serializeEnvelope({ schema, meta: { created: "", updated: "" }, data } as never);
const DOCS: Record<string, string> = {
  FiveWhys: env("ltk/fivewhys@1", { problem: "The pump stopped twice", chains: [{ id: "a", whys: [{ id: "w1", text: "The seal failed", status: "confirmed", isRoot: false }, { id: "w2", text: "No oil reached it", status: "open", isRoot: false }] }] }),
  Fishbone: env("ltk/fishbone@1", { problem: "Readings drift", categories: ["People", "Method", "Machine", "Material"], causes: [["People", "New operators"], ["Method", "Sampling differs"], ["Machine", "Probe worn"]].map(([category, text], i) => ({ id: `c${i}`, text, status: i === 1 ? "confirmed" : "open", votes: i, isRoot: false, category, parentId: null })) }),
  RiskMatrix: env("ltk/riskmatrix@1", { risks: [{ id: "r1", hazard: "Conveyor nip point", risk: "Entanglement", impact: "Serious injury", controls: "Guarding", likelihood: 4, consequence: 4, postLikelihood: 2, postConsequence: 4 }] }),
  ProcessMap: env("ltk/processmap@1", { mode: "vsm", showTimeline: false, lanes: ["A"], edges: [], nodes: [["p1", "vsmProcess", 120, "Weigh", { ct: "45 s" }], ["i1", "inventory", 300, "Bags", { wait: "2 days" }], ["p2", "vsmProcess", 480, "Mix", { ct: "10 min" }], ["k1", "kaizen", 480, "Cut the wait", undefined]].map(([id, kind, x, label, metrics]) => ({ id, kind, x, y: id === "k1" ? 20 : 160, label, ...(metrics ? { metrics } : {}) })) }),
  Raci: env("ltk/raci@1", { roles: ["Sponsor", "Lead", "Team"], tasks: [{ id: "t1", label: "Define the scope" }, { id: "t2", label: "Approve the budget" }], assign: { t1: { Sponsor: "A", Lead: "R" }, t2: { Sponsor: "R" } } }),
};

/** Every callout written for the surface in front, and which are marked. */
async function helpNow(): Promise<unknown> {
  document.querySelector<HTMLElement>(".app-help-layer .app-help-again")?.click();
  const front = [...document.querySelectorAll<HTMLElement>("[data-help-for]")].filter((b) => {
    const r = b.getBoundingClientRect();
    const top = r.width > 0 ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
    return top !== null && b.contains(top);
  });
  const button = front[front.length - 1] ?? document.querySelector<HTMLElement>(".app-link-help");
  const roots = [...document.querySelectorAll<HTMLElement>("[data-help-surface]")].filter((n) => n.getBoundingClientRect().width > 0);
  const surface = front.length > 0 ? button?.dataset.helpFor : roots[roots.length - 1]?.dataset.helpSurface;
  if (button instanceof HTMLButtonElement && (button.disabled || button.getBoundingClientRect().width === 0)) return { surface, problem: button.disabled ? "Help is greyed" : "Help is hidden" };
  button?.click();
  for (let i = 0; i < 40 && document.querySelector(".app-help-layer") === null; i++) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 200));
  const words = import.meta.glob<{ default: { surfaces: { id: string; callouts: { id: string; title: string }[] }[] } }>("../src/help/words/*.generated.json");
  const file = await words[`../src/help/words/${(surface ?? "").split(".")[0]}.generated.json`]?.();
  const all = file?.default.surfaces.find((s) => s.id === surface)?.callouts ?? [];
  const on = (id: string) => [...document.querySelectorAll(`[data-help~="${id}"]`)].some((n) => { const r = n.getBoundingClientRect(); return r.width > 0 || r.height > 0; });
  return { surface, lines: [...document.querySelectorAll(".app-help-title")].map((n) => n.textContent), shown: all.filter((c) => on(c.id)).map((c) => c.id), missing: all.filter((c) => !on(c.id)).map((c) => c.id) };
}
Object.assign(window, { helpNow, dump });

void (async () => {
  ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
  await detectHost();
  await seed();
  setPopupHelp(helpButton);
  setActionViewerProvider(() => ({ whoId: "u1", who: "O'Brien, Ben" }));
  const nav = document.querySelector<HTMLElement>("#bar .app-nav")!;
  nav.appendChild(helpBarButton(nav));
  const type = q.get("card") ?? "";
  const slots = [type !== "" ? type : "AgendaCard", "RiskMatrix", "ActionBoard"].map((t, i) => ({ pos: i + 1, w: 1, h: 1, nav: i + 1, cardId: `c${i + 1}`, cardType: t, title: t, settings: i === 0 ? JSON.parse(q.get("settings") ?? "{}") : {}, linkSource: null }));
  await saveMeetingBoard("mt-1", JSON.stringify({ cardType: "MeetingScheduler", title: "Morning huddle", config: { category: "daily", daysOfWeek: "Mon,Tue,Wed,Thu,Fri,Sat,Sun", timeOfDay: "08:00", daysPrior: 7, ...JSON.parse(q.get("ritual") ?? "{}") }, meeting: { purpose: "Start the day", org: { site: "Weipa", department: "Mining", area: "" }, owner: { whoId: "u1", who: "O'Brien, Ben" }, participants: [{ whoId: "u2", who: "Smith, Jane" }] } }));
  const row = (dump("ben_ltkboards") as Record<string, unknown>[]).find((r) => r.ben_boardid === "mt-1")!;
  await Ben_ltkboardsService.update(String(row.ben_ltkboardid), { ben_manifestjson: serializeManifest({ grid: "3", columnTitles: [], slots, archivedSlots: [] } as never) } as never);
  const from = new Date(Date.now() + Number(q.get("start") ?? 0) * 86_400_000);
  const made = await createInstance("mt-1", `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}T08:00:00Z`, false);
  const act = (words: string, to: string, days: number) => {
    const a = newAction({ source: "leanhub", sourceId: "" });
    a.instanceId = to;
    a.description = words;
    const d = new Date(Date.now() + days * 86_400_000);
    a.due = d.toISOString().slice(0, 10);
    a.assignees = [{ whoId: "u1", who: "O'Brien, Ben", done: false }];
    return a;
  };
  await upsertActions([act("Order the seal", "hub:u1", -2), act("Check the guard", "hub:u1", 0), act("Fix the probe", "mt-1:c2", 3)]);
  const top = { ...newNode("Weipa", "", "Tonnes"), cadence: "monthly" as const, unit: "t" };
  await saveDriver(top);
  await saveDriver({ ...newNode("Weipa", top.id, "Yield"), cadence: "weekly" as const, unit: "%" });
  if (type !== "") {
    // as the shell does on a card's own screen
    document.getElementById("bar")!.style.display = "none";
    const cards = dump("ben_ltkcarddatas") as Record<string, unknown>[];
    const own = cards.find((r) => r.ben_cardid === "c1" && r._ben_instance_value !== undefined) ?? cards.find((r) => r.ben_cardid === "c1");
    if (own && DOCS[type] && q.get("empty") === null) for (const r of cards) if (r.ben_cardid === "c1") r.ben_outputjson = DOCS[type];
    const { mountCardEditor } = await import("../src/screens/cardEditor");
    mountCardEditor(host, "mt-1", made.id, "c1");
    return;
  }
  const screen = q.get("screen") ?? "board";
  const tab = q.get("tab") ?? "";
  if (screen === "board") (await import("../src/screens/board")).mountBoard(host, "mt-1", made.when);
  else if (screen === "wizard") (await import("../src/screens/wizard")).mountWizard(host, tab);
  else if (screen === "composer") (await import("../src/screens/composer")).mountComposer(host, "mt-1", false);
  else if (screen === "adjust") (await import("../src/screens/composer")).mountInstanceComposer(host, "mt-1", made.id);
  else if (screen === "settings") (await import("../src/screens/settings")).mountSettings(host, tab);
  else {
    await installSharePoint(() => undefined);
    if (tab !== "") history.replaceState(null, "", `${location.pathname}${location.search}#/${tab}`);
    (await import("../src/screens/hub")).mountHub(host);
  }
})();
