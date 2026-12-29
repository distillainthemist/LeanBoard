// Two people on one card (2026-12-29): the app's REAL focused card in two
// frames, each signed in as somebody else, over one in-memory Dataverse
// held by this page. ?card=FiveWhys (any card type); ?closed=1.
import "../src/style.css";

const q = new URLSearchParams(location.search);
const type = q.get("card") ?? "FiveWhys";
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
    const slots = [slot("c1", type, 0, JSON.parse(q.get("settings") ?? "{}")), slot("c2", "RiskMatrix", 1)];
    await Ben_ltkboardsService.create({
      ben_boardid: "m-1",
      ben_name: "Area huddle",
      ben_boardkind: "meeting",
      ben_manifestjson: serializeManifest({ grid: "3", columnTitles: [], slots, archivedSlots: [] } as never),
      ben_occurrencesettings: JSON.stringify({ title: "Area huddle", config: { category: "daily", timeOfDay: "08:00" } }),
    } as never);
    const made = await createInstance("m-1", `${todayIso()}T08:00:00Z`, false);
    Object.assign(w, { dump });
    const two = document.createElement("div");
    two.id = "two";
    for (const who of ["Ann Lee", "Bo Hall"]) {
      const f = document.createElement("iframe");
      f.src = `?as=${encodeURIComponent(who)}&card=${type}&inst=${made.id}`;
      f.title = who;
      two.appendChild(f);
    }
    host.replaceWith(two);
  })();
} else {
  void (async () => {
    const { mountCardEditor } = await import("../src/screens/cardEditor");
    mountCardEditor(host, "m-1", q.get("inst") ?? "", "c1");
  })();
}
