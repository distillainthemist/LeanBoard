// Two people on one card (2026-12-29): the app's REAL focused card in two
// frames, each signed in as somebody else, over one in-memory Dataverse
// held by this page. ?card=FiveWhys (any card type); ?init=1 puts it on an
// initiative's board, the canvas's two fields linked to the initiative.
import "../src/style.css";

const q = new URLSearchParams(location.search);
const type = q.get("card") ?? "FiveWhys";
const board = q.get("init") === null ? "m-1" : "init-1";
const LINKED = { config: { canvasJSON: { cols: 1, fields: [{ id: "f1", label: "Title", type: "text", bound: "title" }, { id: "f2", label: "Description", type: "text", bound: "description" }, { id: "f3", label: "Own", type: "text" }] } } };
const host = document.getElementById("host")!;

if (q.get("as") === null) {
  const w = window as unknown as Record<string, unknown>;
  w.__harnessData = new Map();
  w.__harnessSeries = new Map();
  void (async () => {
    // imported after the data is put there: the stand-ins look for it as they load
    const { Ben_ltkboardsService } = await import("../src/generated/services/Ben_ltkboardsService");
    const { createInstance } = await import("../src/store/instances");
    const { todayIso } = await import("../../shared/schema/id");
    const { dump } = await import("./dataverseStub");
    const { serializeManifest } = await import("../src/store/mappers");
    const slot = (cardId: string, cardType: string, col: number, settings: object = {}) => ({ pos: col, w: 1, h: 1, nav: col, cardId, cardType, title: cardType, settings });
    const slots = [slot("c1", type, 0, q.get("init") !== null ? LINKED : JSON.parse(q.get("settings") ?? "{}")), slot("c2", "RiskMatrix", 1)];
    await Ben_ltkboardsService.create({
      ben_boardid: board,
      ben_name: "Area huddle",
      ben_boardkind: "meeting",
      ben_manifestjson: serializeManifest({ grid: "3", columnTitles: [], slots, archivedSlots: [] } as never),
      ben_occurrencesettings: JSON.stringify({ title: "Area huddle", config: { category: "daily", timeOfDay: "08:00" } }),
    } as never);
    const made = await createInstance(board, `${todayIso()}T08:00:00Z`, false);
    if (q.get("init") !== null) {
      const { saveInitiative } = await import("../src/store/initiatives");
      await saveInitiative({
        id: "i-1", templateId: "", method: "", singleAction: false, org: { company: "C", site: "S", department: "", area: "" }, stageId: "plan", status: "active",
        confidential: false, flag: "", flagNote: "", endorsement: false, period: "", toPeriod: "", snapshot: { stages: [], completeGate: { approverRoles: [] }, roleLabels: {}, metrics: [] },
        priorities: [], fieldValues: {}, metrics: [], gate: null, stageTargets: {}, alsoOrgs: [], processNodeId: "",
        title: "Less scrap", description: "Line 2", boardId: board, roles: { owner: [{ whoId: "ann", who: "Ann Lee" }, { whoId: "bo", who: "Bo Hall" }] } } as never);
    }
    /** A third person's save, straight into the store; then what the two
     *  open cards show of `word`, and the errors they made. */
    const otherSaves = async (data: object, word: string, more: object = {}): Promise<string> => {
      const row = (dump("ben_ltkcarddatas") as Record<string, unknown>[]).find((r) => r.ben_cardid === "c1")!;
      const doc = JSON.parse((row.ben_outputjson as string) || "{}");
      row.ben_outputjson = JSON.stringify({ schema: "x", meta: { title: "", updated: "" }, ...doc, data: { ...doc.data, ...data }, ...more });
      row.modifiedon = new Date().toISOString();
      (dump("ben_ltkcardopens") as Record<string, unknown>[]).push({ ben_ltkcardopenid: `cy${Date.now()}`, ben_cardkey: row.ben_ltkcarddataid, ben_whoid: "cy", ben_name: "Cy Ng", ben_mark: "1", modifiedon: new Date().toISOString() });
      const before = JSON.stringify(row);
      const frames = [...document.querySelectorAll("iframe")].map((f) => f.contentWindow!);
      const errors: string[] = [];
      for (const f of frames) f.addEventListener("error", (e) => errors.push(e.message));
      frames.forEach((f) => f.dispatchEvent(new Event("focus")));
      await new Promise((r) => setTimeout(r, 5000));
      const shows = frames.map((f) => {
        const h = f.document.getElementById("host")!;
        return `${h.innerText} ${[...h.querySelectorAll("input,textarea,text")].map((x) => (x as HTMLInputElement).value ?? x.textContent).join(" ")}`.includes(word);
      });
      return `${type}: shown ${shows.join()}; record rewritten ${JSON.stringify(row) !== before}; errors ${errors.join() || "none"}`;
    };
    Object.assign(w, { dump, otherSaves });
    const two = document.createElement("div");
    two.id = "two";
    for (const who of ["Ann Lee", "Bo Hall"]) {
      const f = document.createElement("iframe");
      f.src = `?as=${encodeURIComponent(who)}&card=${type}${q.get("init") !== null ? "&init=1" : ""}&inst=${made.id}`;
      f.title = who;
      two.appendChild(f);
    }
    host.replaceWith(two);
  })();
} else {
  void (async () => {
    const { mountCardEditor } = await import("../src/screens/cardEditor");
    // the shell's own line (main.ts), which this page does not load
    window.addEventListener("ltk-initiative-clash", (e) => void import("../src/live/clashNotice").then((m) => m.tellOfInitiative((e as CustomEvent).detail)));
    mountCardEditor(host, board, q.get("inst") ?? "", "c1");
  })();
}
