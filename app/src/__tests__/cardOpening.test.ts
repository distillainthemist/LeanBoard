// Opening a card of a meeting (independent review, 2026-12-31): a meeting
// that could not be read is never opened for writing, and a shared card's
// picture on the board is of the document it opens on.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { box, button, FakeEl, fakePage } from "./fakeDom";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }), detectHost: async () => true }));
import { mountCardEditor } from "../screens/cardEditor";
import { mountInstanceComposer } from "../screens/composer";
import boardSrc from "../screens/board.ts?raw";
import composerSrc from "../screens/composer.ts?raw";
import { documentRow } from "../store/tiles";
import { getInstance } from "../store/instances";
import { Ben_ltkboardinstancesService as Meetings } from "../generated/services/Ben_ltkboardinstancesService";
import { Ben_ltkboardsService } from "../generated/services/Ben_ltkboardsService";
import { Ben_ltkcarddatasService } from "../generated/services/Ben_ltkcarddatasService";

beforeEach(() => fakePage());
const el = (x: unknown) => x as HTMLElement;
const settled = () => new Promise((r) => setTimeout(r, 400));

const GUID = "00000000-0000-4000-8000-00000000000";
let n = 0;
async function meeting(status: string) {
  const boardId = `b-${++n}`;
  await Ben_ltkboardsService.create({ ben_boardid: boardId, ben_name: "Huddle", ben_manifestjson: JSON.stringify({ slots: [{ pos: 1, cardId: "c", cardType: "AgendaCard", title: "Agenda", settingsJSON: {} }] }), ben_occurrencesettings: "{}" } as never);
  const made = await Meetings.create({ ben_boardid: boardId, ben_when: "2026-01-05T08:00:00Z", ben_status: status } as never);
  const id = made.data!.ben_ltkboardinstanceid;
  await Ben_ltkcarddatasService.create({ ben_boardid: boardId, ben_cardid: "c", "ben_Instance@odata.bind": `/x(${id})`, ben_outputjson: JSON.stringify({ schema: "ltk/agenda@1", meta: {}, data: { items: [{ id: "g", title: "as it was" }] } }) } as never);
  return { boardId, id };
}
/** Dataverse refuses every read of a meeting until this is undone. */
function refuse() {
  const no = async () => ({ success: false, error: { message: "Too many requests" } }) as never;
  const spies = [vi.spyOn(Meetings, "get").mockImplementation(no), vi.spyOn(Meetings, "getAll").mockImplementation(no)];
  return () => spies.forEach((s) => s.mockRestore());
}

describe("a meeting that could not be read", () => {
  it("is told apart from one that is gone", async () => {
    const m = await meeting("closed");
    expect((await getInstance(m.id))?.status).toBe("closed");
    expect(await getInstance(`${GUID}0`)).toBeNull();
    const undo = refuse();
    await expect(getInstance(m.id)).rejects.toThrow("Too many requests");
    undo();
  });
  const opened = (h: FakeEl) => h.querySelector(".ltk-ag-title") !== null;
  const writable = (h: FakeEl) => h.querySelector(".ltk-ag-add") !== null;
  it("opens no card, says so, and opens it as it is when asked again", async () => {
    const m = await meeting("closed");
    const undo = refuse();
    const h = box();
    const off = mountCardEditor(el(h), m.boardId, m.id, "c");
    await settled();
    expect(opened(h)).toBe(false);
    expect(h.textContent).toContain("could not be read");
    undo();
    button(h, "Try again").click();
    await settled(); // the refusal was not remembered
    expect(opened(h)).toBe(true);
    expect(writable(h)).toBe(false); // closed, as it stands
    off();
  });
  it("opens no card where its record is gone", async () => {
    const m = await meeting("open");
    const h = box();
    const off = mountCardEditor(el(h), m.boardId, `${GUID}0`, "c");
    await settled();
    expect(opened(h)).toBe(false);
    expect(h.textContent).toContain("no longer");
    off();
  });
  it("is not laid out either, and can be asked for again", async () => {
    const m = await meeting("closed");
    const undo = refuse();
    const h = box();
    const off = mountInstanceComposer(el(h), m.boardId, m.id);
    await settled();
    undo();
    button(h, "Try again").click();
    await settled();
    expect(h.textContent).toContain("This meeting is closed");
    expect(h.textContent).not.toContain("Too many requests");
    off();
  });
});

describe("which record a card is drawn from", () => {
  const slot = (cardType: string, policy = "") => ({ pos: 1, w: 1, h: 1, nav: 0, cardId: "c", cardType, title: "", settings: { board: { policy } } });
  const own = { cardId: "c", instanceId: "m1", tileSvg: "", outputJson: "" };
  const living = { cardId: "c", instanceId: "", tileSvg: "", outputJson: "the running document" };
  it("is the living one for a shared card: its meeting's row is empty, kept for the picture at close", () => {
    expect(documentRow(slot("AgendaCard", "shared"), "m1", [own, living])).toBe(living);
    expect(documentRow(slot("SqdpcCard"), "m1", [own, living])).toBe(living); // always shared
    expect(documentRow(slot("AgendaCard", "shared"), "m1", [own])).toBeUndefined();
  });
  it("is the meeting's own for every other card, the standard content where it has none", () => {
    for (const p of ["", "carry", "clear"]) expect(documentRow(slot("AgendaCard", p), "m1", [living, own])).toBe(own);
    expect(documentRow(slot("AgendaCard"), "m1", [living])).toBe(living);
    expect(documentRow(slot("AgendaCard"), "", [living])).toBe(living); // an initiative's board
  });
  it("is asked of the one rule on the board and in the meeting's own layout", () => {
    expect(boardSrc).toContain("documentRow(slot,");
    expect(boardSrc).not.toMatch(/\.find\(\(r\) => r\.cardId === tile\.cardId/);
    expect(composerSrc).toContain("documentRow(slot,");
  });
});
