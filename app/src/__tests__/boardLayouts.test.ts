// A list of boards comes without the layouts (2027-01-02): each may be a
// megabyte, and every opening of Home brought them all.
import { beforeEach, describe, expect, it, vi } from "vitest";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }), detectHost: async () => true }));
import { Ben_ltkboardsService } from "../generated/services/Ben_ltkboardsService";
import { boardLayouts, listBoards } from "../store/boards";
import hub from "../screens/hub.ts?raw";

const layout = (id: string) => JSON.stringify({ grid: "3", slots: [{ cardId: `${id}-c1`, cardType: "ActionBoard", title: `Card of ${id}` }] });
const put = (id: string, more: object = {}) =>
  Ben_ltkboardsService.create({ ben_boardid: id, ben_name: `Board ${id}`, ben_boardkind: "meeting", ben_site: "Weipa", ben_occurrencesettings: "{}", ben_manifestjson: layout(id), ben_peoplejson: "[]", ...more } as never);

const asked: { filter?: string; select?: string[] }[] = [];
let made = false;
beforeEach(async () => {
  vi.restoreAllMocks();
  if (!made) {
    made = true;
    for (let i = 0; i < 30; i++) await put(`m${i}`);
    await put("init-1", { ben_boardkind: "project" });
    await put("gone", { ben_isarchived: true });
    await put("tpl-1", { ben_istemplate: true, ben_boardkind: "project" });
  }
  asked.length = 0;
  const real = Ben_ltkboardsService.getAll.bind(Ben_ltkboardsService);
  vi.spyOn(Ben_ltkboardsService, "getAll").mockImplementation((o) => (asked.push(o as never), real(o)));
});

describe("a list of boards", () => {
  it("asks for no layout and no people list, and has what a list needs", async () => {
    const all = await listBoards();
    expect(asked[0].select).toBeDefined();
    expect(asked[0].select).not.toContain("ben_manifestjson");
    expect(asked[0].select).not.toContain("ben_peoplejson");
    const m3 = all.find((b) => b.boardId === "m3")!;
    expect(m3).toMatchObject({ name: "Board m3", kind: "meeting", site: "Weipa", occurrenceSettingsRaw: "{}", isArchived: false });
    expect("manifestRaw" in m3).toBe(false);
    expect(all.some((b) => b.boardId === "gone" || b.boardId === "tpl-1")).toBe(false);
  });
  it("brings the archived ones where they are asked for", async () => {
    expect((await listBoards(true)).find((b) => b.boardId === "gone")?.isArchived).toBe(true);
  });
});

describe("the layouts", () => {
  it("of the boards named, each once, and nothing where none is", async () => {
    expect(await boardLayouts([])).toEqual([]);
    expect(asked).toHaveLength(0);
    expect(await boardLayouts(["m3", "m3"])).toEqual([{ boardId: "m3", name: "Board m3", manifestRaw: layout("m3") }]);
    expect(asked).toHaveLength(1);
  });
  it("of many, a few boards a request", async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `m${i}`);
    expect((await boardLayouts(ids)).map((l) => l.boardId).sort()).toEqual([...ids].sort());
    expect(asked).toHaveLength(2);
  });
  it("of the initiatives' boards alone", async () => {
    expect((await boardLayouts("initiatives")).map((l) => l.boardId)).toEqual(["init-1"]);
  });
  it("of all, without templates and archived boards, as the list", async () => {
    expect((await boardLayouts("all")).map((l) => l.boardId).sort()).toEqual((await listBoards()).map((b) => b.boardId).sort());
  });
});

describe("Home names an action's card", () => {
  it("from the boards its actions sit on, and no others", async () => {
    const { boardsOfCards } = await import("../screens/hub");
    const on = (...ids: string[]) => boardsOfCards(ids.map((instanceId) => ({ instanceId })));
    expect(on("m1:c1", "m1:c2", "init-1:c9")).toEqual(["m1", "init-1"]);
    expect(on("hub:u1", "priority:p1", "", "m1:board")).toEqual([]);
  });
  it("in every list it shows", () => {
    for (const list of ["nameCards(mine)", "nameCards(list)", "nameCards([...out.actions, ...out.raisedElsewhere])", "nameCards([...mine, ..."]) expect(hub).toContain(list);
  });
});
