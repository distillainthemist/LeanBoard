// The Problems card on a meeting board (cards proposal 2026-12-15, piece
// 3, stages A and B), over the in-memory Dataverse: a team's own board
// and its area's, with problems seeded so the columns, the order, the
// backlog, the marks and past problems all have something to show. And
// the count of INITIATIVES the app sees, which a problem must never join.
//
//   ?narrow=1   the area's card in a 420 px pane (a block a problem)
//   ?filters=1  the area's card set to one category
//   ?boardscreen=1&doubles=1  the area's real board, its meeting recorded twice
//   ?settings=1 the card's filter settings, by themselves
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { orgRef } from "../../shared/schema/orgAddress";
import { seed } from "./prioritiesSeed";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { mountProblemCard } from "../src/problems/problemCard";
import { mountProblemFilters } from "../src/problems/cardFilterSettings";
import { parseFilters } from "../src/problems/model";
import { listInitiatives, listProblems, saveInitiative } from "../src/store/initiatives";
import { saveSiteDepartments, saveSiteOwners, saveSiteTeams, siteCompanies } from "../src/store/config";
import { saveMeetingBoard } from "../src/store/boards";
import { siteProblemOrder } from "../src/store/problemOrder";
import { addProblemUpdate, raiseProblem, saveProblemActions } from "../src/store/problems";
import { upsertActions } from "../src/store/actions";
import { newAction } from "../../shared/schema/actions";
import { setActionProblemRoad, setActionViewerProvider } from "../../shared/ui/actionLinkProvider";
import { openActionEditor } from "../src/actions/quickAdd";
import { newTemplate } from "../src/improvement/templateModel";
import { ensureTemplateBoard, saveTemplate } from "../src/store/templates";
import { makeProblem, problemStateOf } from "../src/problems/actionRoad";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const panel = (label: string, width = "", height = 380): HTMLElement => {
  const cell = document.createElement("div");
  if (width !== "") cell.style.width = width;
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.style.cssText = `height:${height}px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column`;
  cell.append(cap, box);
  host.appendChild(cell);
  return box;
};

void (async () => {
  await detectHost();
  await seed();
  const board = (id: string, name: string, org: Record<string, string>) =>
    Ben_ltkboardsService.create({
      ben_boardid: id,
      ben_name: name,
      ben_boardkind: "meeting",
      ben_site: org.site,
      ben_department: org.department ?? "",
      ben_occurrencesettings: JSON.stringify({ title: name, meeting: { org, owner: { whoId: "u1", who: "Ben Pechey" }, participants: [{ whoId: "u2", who: "Priya Deol" }, { whoId: "u3", who: "Sam Okafor" }] } }),
    } as never);
  await board("m-team", "Red crew huddle", { site: "Weipa", department: "Mining", area: "Bake", team: "Red" });
  await board("m-area", "Bake start of shift", { site: "Weipa", department: "Mining", area: "Bake" });
  await board("m-dept", "Mining weekly", { site: "Weipa", department: "Mining" });

  // the tree beneath the site, its teams and their owners: what a
  // problem can be assigned down to, and who would be told (stage D)
  await saveSiteDepartments("Weipa", JSON.stringify([{ department: "Mining", areas: ["Bake", "Haul"] }, { department: "Processing", areas: [] }]));
  await saveSiteOwners("Weipa", { site: { whoId: "u1", who: "Ben Pechey" }, departments: { Mining: { whoId: "u2", who: "Priya Deol" } }, areas: { "Mining/Bake": { whoId: "u2", who: "Priya Deol" } } });
  await saveSiteTeams("Weipa", [
    { department: "Mining", area: "Bake", team: "Red", owners: [{ whoId: "u2", who: "Priya Deol" }], pattern: "", place: "" },
    { department: "Mining", area: "Bake", team: "Blue", owners: [], pattern: "", place: "" },
  ]);
  const ben = { whoId: "u1", who: "Ben Pechey" };
  // the company the card will resolve for the site — an address is whole
  const co = (await siteCompanies().catch(() => ({}) as Record<string, string>))["Weipa"] ?? "";
  const AREA = orgRef(co, "Weipa", "Mining", "Bake");
  const RED = orgRef(co, "Weipa", "Mining", "Bake", "Red");
  const SITE = orgRef(co, "Weipa");
  const mk = (org: typeof AREA, issue: string, over: Record<string, unknown> = {}, raisedAt?: typeof AREA) =>
    raiseProblem({ org, raisedAt, actor: ben, draft: { issue, category: "safety", containment: "", countermeasure: "", due: "", pdca: "plan", who: null, ...over } as never });
  const p1 = await mk(AREA, "Conveyor 3 trips on start\nHappens after every wash-down", { containment: "Line stopped and guard fitted. Operators briefed at the start of each shift until the sensor is replaced.", countermeasure: "Replace the proximity sensor with the sealed type", due: "2026-12-22", pdca: "do", who: { whoId: "u2", who: "Priya Deol" } });
  await addProblemUpdate(p1, "Sensor ordered, due Tuesday", ben);
  const p1b = (await listProblems()).find((x) => x.id === p1.id)!;
  await addProblemUpdate(p1b, "Electrician booked for Thursday", ben);
  await mk(AREA, "Dust at the transfer point", { category: "quality", containment: "Sprays on", due: "2026-12-01", pdca: "check", who: { whoId: "u3", who: "Sam Okafor" } });
  await mk(AREA, "Spillage under belt 2 on night shift", { category: "delivery" }, RED);
  await mk(AREA, "Hand rail loose on the west stair", { category: "safety", pdca: "hold" }, SITE);
  await mk(AREA, "Radio dead spot behind the bins", { category: "people", pdca: "plan" });
  await mk(RED, "Torque wrench out of calibration", { category: "quality", pdca: "do", who: { whoId: "u1", who: "Ben Pechey" } });
  await mk(AREA, "Leaking gland on pump 4", { category: "cost", pdca: "closed" });
  await mk(AREA, "Wrong labels on the sample bags", { category: "quality", pdca: "closed", who: { whoId: "u2", who: "Priya Deol" } });

  // stage C: actions under P-0001 — one containment action done, one
  // open, one countermeasure open — and a loose action on the board that
  // is under no problem (the one to be made a problem)
  const act = (id: string, text: string, who: { whoId: string; who: string }, done: boolean, due = "2026-12-20") => {
    const a = newAction({ source: "problem", sourceId: p1.id });
    a.id = id;
    a.instanceId = "m-area:pc1";
    a.issue = "Conveyor 3 trips on start";
    a.description = text;
    a.assignees = [{ whoId: who.whoId, who: who.who, done }];
    a.due = due;
    if (done) {
      a.status = "done";
      a.pdca = "closed";
    }
    return a;
  };
  const loose = act("a-loose", "Check the belt tension each shift", { whoId: "u3", who: "Sam Okafor" }, false, "2026-12-18");
  loose.instanceId = "m-area:ab1";
  loose.issue = "Belt 2 keeps tracking off";
  await upsertActions([act("a-c1", "Fit the guard", { whoId: "u2", who: "Priya Deol" }, true), act("a-c2", "Brief every shift at start", { whoId: "u3", who: "Sam Okafor" }, false, "2026-12-10"), act("a-m1", "Order the sealed sensor", { whoId: "u2", who: "Priya Deol" }, false), loose]);
  await saveProblemActions((await listProblems()).find((x) => x.id === p1.id)!, () => [
    { id: "a-c1", under: "containment" },
    { id: "a-c2", under: "containment" },
    { id: "a-m1", under: "countermeasure" },
  ]);
  // stage E: two templates — one with a board, one a single action
  // (which a problem must never be offered)
  const a3 = { ...newTemplate("t-a3"), name: "A3 problem solving", method: "A3", description: "Plan, do, check, act on one page", active: true };
  a3.boardId = await ensureTemplateBoard(a3);
  await saveTemplate(a3);
  await saveTemplate({ ...newTemplate("t-single"), name: "Just do it", method: "Single action", singleAction: true, active: true });
  // the action dialog's hooks, as main.ts registers them
  setActionViewerProvider(() => ben);
  setActionProblemRoad({ state: problemStateOf, make: (req) => void makeProblem(req) });
  const looseBtn = document.createElement("button");
  looseBtn.className = "app-btn";
  looseBtn.id = "loose";
  looseBtn.textContent = "Open the loose action (on the board, under no problem)";
  looseBtn.addEventListener("click", () => {
    void import("../src/store/actions").then(async (m) => {
      const a = (await m.actionsByIds(["a-loose"]))[0];
      void openActionEditor(a, [ben], () => undefined);
    });
  });
  host.appendChild(looseBtn);

  const tally = document.createElement("div");
  tally.id = "tally";
  tally.style.cssText = "font-size:12.5px;color:#57534a";
  host.appendChild(tally);
  const count = async () => {
    const [inits, probs] = await Promise.all([listInitiatives(), listProblems()]);
    tally.textContent = `The app sees ${inits.length} initiatives and ${probs.length} problems.`;
  };
  (window as unknown as { count: () => Promise<void> }).count = count;
  (window as unknown as { order: () => Promise<string> }).order = async () => JSON.stringify(await siteProblemOrder("Weipa"));
  // complete the initiative a problem became, as its board's last gate would
  (window as unknown as { complete: (no: number) => Promise<void> }).complete = async (no) => {
    const i = (await listProblems()).find((x) => x.problem?.no === no);
    if (i) await saveInitiative({ ...i, status: "completed" });
  };
  // what became of a problem's actions, and of the row, once it is an initiative
  (window as unknown as { rowOf: (no: number) => Promise<string> }).rowOf = async (no) => {
    const i = (await listProblems()).find((x) => x.problem?.no === no);
    if (!i) return "none";
    const { actionsByIds } = await import("../src/store/actions");
    const acts = await actionsByIds((i.problem?.actions ?? []).map((r) => r.id));
    return JSON.stringify({ kind: i.kind ?? "", status: i.status, method: i.method, boardId: i.boardId, stageId: i.stageId, org: i.org, team: i.problem?.team, made: i.problem?.madeInitiativeOn, passedBy: i.problem?.passedBy, flag: i.flag, treeFlag: i.problem?.flag, acts: acts.map((a) => `${a.id}@${a.instanceId}#${a.initiativeId ?? ""}`) });
  };
  await count();

  const saves: string[] = [];
  (window as unknown as { saves: string[] }).saves = saves;
  const mount = (box: HTMLElement, boardId: string, settings: Record<string, unknown> = {}, readOnly = false) =>
    mountProblemCard({
      host: box,
      title: "",
      boardId,
      cardId: "pc1",
      outputJson: "",
      people: [
        { whoId: "u1", who: "Ben Pechey", initials: "BP" },
        { whoId: "u2", who: "Priya Deol", initials: "PD" },
        { whoId: "u3", who: "Sam Okafor", initials: "SO" },
      ],
      theme: defaultTheme(),
      readOnly,
      settings,
      instanceKey: `${boardId}:pc1`,
      instanceWhen: "",
      actions: [],
      palette: {},
      sources: [],
      viewer: ben,
      onSave: (doc, svg) => {
        saves.push(`${boardId} ${doc} svg:${svg.length}`);
        (window as unknown as { lastSvg: string }).lastSvg = svg;
      },
      onTile: (svg) => {
        (window as unknown as { lastSvg: string }).lastSvg = svg;
      },
      onActions: () => undefined,
    });

  // ?studio=1: the REAL card setup over the area's board — the host the
  // filters actually live in. Two faults (a box off the page while it
  // loaded; controls greyed by the studio's own switch) could not show
  // in a made-up host: 2026-12-16.
  // ?boardscreen=1: the area's MEETING board as the app's own screen
  // draws it, toolbar and all (the meeting's ⋮, 2026-12-24)
  if (q.get("boardscreen") === "1") {
    const [{ mountBoard }, { todayIso }] = await Promise.all([import("../src/screens/board"), import("../../shared/schema/id")]);
    host.replaceChildren();
    // ?doubles=1: today's meeting with two records at the same minute, as
    // two people made them before the key (2026-12-29)
    if (q.get("doubles") === "1") {
      const [{ createInstance }, { dump }] = await Promise.all([import("../src/store/instances"), import("./dataverseStub")]);
      const made = await createInstance("m-area", `${todayIso()}T08:00:00Z`, false);
      const rows = dump("ben_ltkboardinstances") as Record<string, unknown>[];
      const first = rows.find((r) => r.ben_ltkboardinstanceid === made.id)!;
      first.ben_meetingkey = null;
      rows.push({ ...first, ben_ltkboardinstanceid: crypto.randomUUID() });
    }
    // ?stale=N: N meetings of past days left open, which the board closes
    // behind itself; &slow=ms holds each write that long, &refuse=1 has
    // Dataverse refuse the closing. `rowsMade()` = cards made, by meeting
    const past = Number(q.get("stale") ?? "0");
    const { createInstance } = await import("../src/store/instances");
    const { dump, getClient } = await import("./dataverseStub");
    const back = (k: number) => {
      const d = new Date();
      const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - k);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    };
    for (let k = past; k > 0; k--) await createInstance("m-area", `${back(k + 1)}T08:00:00Z`, false);
    const c = getClient({}) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    const asked: string[] = [];
    const hold = Number(q.get("slow") ?? "0");
    for (const op of ["retrieveMultipleRecordsAsync", "createRecordAsync", "updateRecordAsync"]) {
      const real = c[op].bind(c);
      c[op] = async (...a: unknown[]) => {
        asked.push(`${Math.round(performance.now())} ${op.slice(0, 6)} ${String(a[0])}`);
        if (hold > 0) await new Promise((r) => setTimeout(r, hold));
        if (q.get("refuse") === "1" && op.startsWith("update") && String(a[0]).includes("instance")) return { success: false, error: { message: "refused" } };
        return real(...a);
      };
    }
    Object.assign(window, { asked, dump });
    mountBoard(host, "m-area", past > 0 ? `${back(2)}` : todayIso());
    return;
  }
  if (q.get("studio") === "1") {
    const { openCardStudio } = await import("../src/screens/cardStudio");
    // ?othersite=1: an Advanced winning conditions card whose areas are
    // ANOTHER site's, as a replicated meeting's is after its site is
    // changed (issue review 2026-12-24, issue 7). Mining › Bake exists
    // at both sites; Mining › Crushing only at the old one.
    let settings: Record<string, unknown> = {};
    if (q.get("othersite") === "1") {
      await saveSiteDepartments("Andoom", JSON.stringify([{ department: "Mining", areas: ["Bake", "Crushing"] }]));
      await saveSiteTeams("Andoom", [{ department: "Mining", area: "Bake", team: "Red", owners: [], pattern: "", place: "" }]);
      const row = (id: string, kind: string, team = "", name = "") => ({ id, kind, pattern: "", team, name, grain: "day", conditions: [], fields: [] });
      settings = {
        advConditions: {
          site: "Andoom",
          groups: [
            { id: "g1", department: "Mining", area: "Bake", name: "", rows: [row("r1", "team", "Red"), row("r2", "hand", "", "Contractors")] },
            { id: "g2", department: "Mining", area: "Crushing", name: "", rows: [row("r3", "whole")] },
          ],
          condMode: "standard",
          conditions: [{ id: "c1", name: "Safe to start", prompt: "" }],
          fieldMode: "standard",
          fields: [],
        },
      };
    }
    // ?topics=1 (type=PrioritiesCard): a card focused by topic, where one
    // topic was reworded since and one has gone (2026-12-29)
    if (q.get("topics") === "1") {
      await saveMeetingBoard("m-area", JSON.stringify({ title: "Bake start of shift", config: { category: "weekly", daysOfWeek: "Mon", weekTopics: ["Safety", "Waste", "Cost"], topics: [{ id: "t:quality", name: "Waste", was: ["Quality"] }] }, meeting: { org: { site: "Weipa", department: "Mining", area: "Bake" }, participants: [] } }));
      settings = { config: { prTopicMap: JSON.stringify({ Safety: ["S1"], Quality: ["S3"], People: ["S2", "L1a"] }) } };
    }
    const slot = { cardId: "pc1", cardType: q.get("type") ?? "ProblemCard", title: "Our problems", pos: { x: 0, y: 0, w: 4, h: 3 }, settings };
    void openCardStudio({ boardId: "m-area", slot: slot as never, boards: [], persist: async () => undefined } as never).then((r) => {
      tally.textContent = `Studio closed: ${JSON.stringify(r)} · slot settings ${JSON.stringify((slot as { settings: unknown }).settings)}`;
    });
    return;
  }
  if (q.get("settings") === "1") {
    const filters = parseFilters({ categories: ["quality"] });
    const box = panel("The card's filters, in its settings (a 340 px pane)", "340px", 420);
    box.style.padding = "12px";
    box.style.overflow = "auto";
    const out = document.createElement("pre");
    out.id = "filters";
    out.style.cssText = "font-size:12px";
    host.appendChild(out);
    // ?detached=1: the box is OFF the page while the filters load, as it
    // is in the card's setup while the Common tab shows
    const inner = document.createElement("div");
    if (q.get("detached") !== "1") box.appendChild(inner);
    else setTimeout(() => box.appendChild(inner), 4000);
    mountProblemFilters({ host: inner, boardId: "m-area", filters, onChanged: () => (out.textContent = JSON.stringify(filters)) });
    return;
  }
  if (q.get("narrow") === "1") {
    mount(panel("The area's board, in a narrow pane", "420px", 520), "m-area");
    return;
  }
  // ?width=880: a pane the table's columns may not fit — it must never scroll sideways
  if (q.get("width")) {
    mount(panel(`The area's board, in a ${q.get("width")} px pane`, `${q.get("width")}px`, 460), "m-area", {}, q.get("ro") === "1");
    return;
  }
  mount(panel("Its area's board (Weipa › Mining › Bake)", "", 460), "m-area", q.get("filters") === "1" ? { problemFilters: { categories: ["quality"] } } : {});
  mount(panel("A team's own board (Weipa › Mining › Bake › Red)", "", 240), "m-team");
  // stage D: the level above the area, where an area's flag is seen
  if (q.get("dept") === "1") mount(panel("The department's board (Weipa › Mining)", "", 260), "m-dept");
  if (q.get("closed") === "1") mount(panel("A closed meeting: read-only", "", 260), "m-area", {}, true);
})();
