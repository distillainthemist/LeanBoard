// A trend card linked to a value driver from a meeting whose layout was
// adjusted (2026-12-31). Its readings went into the company's driver, the
// person was told "Linked", and then the card was looked for on the board,
// where it was not: no link, and nothing said.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { body: {}, addEventListener: () => undefined };
  g.addEventListener ??= () => undefined;
});
const told: string[] = [];
const refused: { what: string; retry: () => Promise<unknown> }[] = [];
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => null }));
vi.mock("../prompts", () => ({
  promptConfirm: async (o: { title: string }) => (told.push(o.title), true),
  guardSave: (_k: string, what: string, save: Promise<unknown>, retry: () => Promise<unknown>) => save.then(() => true, () => (refused.push({ what, retry }), false)),
}));
vi.mock("../improvement/vdt/linkPicker", () => ({ openDriverLinkPicker: async () => ({ driverId: "d1" }) }));
import { dump } from "../../harness/dataverseStub";
import { Ben_ltkboardinstancesService } from "../generated/services/Ben_ltkboardinstancesService";
import { linkCardToDriver, unlinkCardFromDriver } from "../improvement/vdt/cardDriverLink";
import { bumpChange } from "../store/changes";
import { patchCardSettings } from "../store/slotSettings";

const M1 = "00000000-0000-4000-8000-000000000001";
const M2 = "00000000-0000-4000-8000-000000000002";
const T = (n: string) => dump(n) as Record<string, unknown>[];
const layout = (...ids: string[]) => JSON.stringify({ grid: "2", columnTitles: [], slots: ids.map((cardId, i) => ({ pos: i + 1, w: 1, h: 1, nav: 0, cardId, cardType: "KpiTrendCard", title: cardId, settingsJSON: { config: { unit: "t" } } })) });
const driverOf = (raw: unknown, id: string) => (JSON.parse(String(raw)) as { slots: { cardId: string; settingsJSON: { driver?: { driverId: string } } }[] }).slots.find((s) => s.cardId === id)!.settingsJSON.driver?.driverId;
const inDriver = () => T("ben_ltkcardserieses").filter((r) => r.ben_boardid === "vdt").length;
const link = (cardId: string, meeting: string, linked = async () => undefined as void) =>
  linkCardToDriver({ boardId: "b1", cardId, title: cardId, unit: "t", level: { target: null, lsl: null, usl: null }, save: (p) => patchCardSettings(meeting, "b1", cardId, p), linked });
beforeEach(() => {
  told.length = refused.length = 0;
  T("ben_ltkboards").splice(0, 9, { ben_ltkboardid: "g1", ben_boardid: "b1", ben_name: "Daily", ben_site: "Weipa", ben_manifestjson: layout("trend") });
  T("ben_ltkboardinstances").splice(0, 9, { ben_ltkboardinstanceid: M1, ben_boardid: "b1", ben_manifestjson: layout("trend", "extra") }, { ben_ltkboardinstanceid: M2, ben_boardid: "b1" });
  T("ben_ltkvaluedrivers").splice(0, 9, { ben_ltkvaluedriverid: "v1", ben_driverid: "d1", ben_site: "Weipa", ben_name: "Tonnes", ben_kind: "driver", ben_formula: "" });
  T("ben_ltkcardserieses").splice(0, 99, { ben_ltkcardseriesid: "s1", ben_boardid: "b1", ben_cardid: "extra", ben_serieskey: "k1", ben_date: "2026-12-01", ben_shift: "-", ben_value: "5" });
  for (const t of ["boards", "drivers"]) bumpChange(t);
});

describe("a card linked to a driver", () => {
  it("that is only in this meeting's own layout is linked there, and its readings copied", async () => {
    let shown: unknown = null;
    await linkCardToDriver({ boardId: "b1", cardId: "extra", title: "extra", unit: "t", level: { target: null, lsl: null, usl: null }, save: (p) => patchCardSettings(M1, "b1", "extra", p), linked: async (l) => void (shown = l) });
    expect(driverOf(T("ben_ltkboardinstances")[0].ben_manifestjson, "extra")).toBe("d1");
    expect(driverOf(T("ben_ltkboards")[0].ben_manifestjson, "trend")).toBeUndefined();
    expect([inDriver(), told, shown]).toEqual([1, ["Linked to Tonnes"], { site: "Weipa", driverId: "d1" }]);
  });
  it("in a meeting with no layout of its own is linked on the board", async () => {
    await link("trend", M2);
    expect(driverOf(T("ben_ltkboards")[0].ben_manifestjson, "trend")).toBe("d1");
  });
  it("whose link is refused leaves the driver alone, says so, and can be tried again", async () => {
    const no = vi.spyOn(Ben_ltkboardinstancesService, "update").mockResolvedValue({ success: false, error: { message: "No permission" } } as never);
    await link("extra", M1);
    expect([inDriver(), told, refused.map((r) => r.what)]).toEqual([0, [], ["the link of “extra” to Tonnes"]]);
    no.mockRestore();
    await refused[0].retry();
    expect([inDriver(), told]).toEqual([1, ["Linked to Tonnes"]]);
  });
  it("is unlinked where it stands", async () => {
    await link("extra", M1);
    await unlinkCardFromDriver({ driverName: "Tonnes", save: (p) => patchCardSettings(M1, "b1", "extra", p), unlinked: async () => undefined });
    expect(driverOf(T("ben_ltkboardinstances")[0].ben_manifestjson, "extra")).toBeUndefined();
  });
});
