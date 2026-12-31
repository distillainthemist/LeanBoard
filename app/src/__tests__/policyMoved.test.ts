// A card changed between Carry and Shared brings its content along
// (review fault C6; Ben, 2027-01-01), through the real stores.
import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));

import { dump } from "../../harness/dataverseStub";
import { ensureLiveRow, instanceRow, liveRow } from "../store/cards";
import { getBoard, saveManifest, saveMeetingBoard } from "../store/boards";
import { createInstance } from "../store/instances";
import { ManifestSlot, parseManifest } from "../store/mappers";
import { openStored } from "../store/openCard";
import { policyMoved } from "../store/policyMoved";

const doc = (text: string): string => JSON.stringify({ schema: "ltk/statustile@1", meta: { title: "", updated: "" }, data: { stateIndex: 0, reason: text } });
const reason = (json: string | undefined): string => (json ? (JSON.parse(json) as { data: { reason: string } }).data.reason : "");
const slot = (policy: string, more: object = {}): ManifestSlot => ({ pos: 1, w: 1, h: 1, nav: 0, cardId: "st", cardType: "StatusTile", title: "", settings: { board: { policy }, ...more } });

/** A board whose card has this policy, as the studio saves it. */
const save = async (board: string, policy: string, was?: "clear" | "carry" | "shared", more?: object): Promise<boolean> => {
  const b = await getBoard(board);
  if (!b) await saveMeetingBoard(board, JSON.stringify({ title: board, config: {} }));
  await saveManifest((await getBoard(board))!.id, { ...parseManifest(""), slots: [slot(policy, more)] });
  return was ? policyMoved(board, slot(policy, more), was) : false;
};
const write = async (row: Awaited<ReturnType<typeof liveRow>>, text: string) => openStored(row!, "StatusTile", {}).put({ outputJson: doc(text), tileSvg: `<svg>${text}</svg>` });
const meeting = async (board: string, day: string, text?: string) => {
  const i = await createInstance(board, `2027-01-${day}T07:00:00Z`);
  // the stand-in sorts nothing; Dataverse gives the newest first
  (dump("ben_ltkboardinstances") as { ben_when: string }[]).sort((a, b) => b.ben_when.localeCompare(a.ben_when));
  if (text !== undefined) await write(await instanceRow(i.id, "st"), text);
  return i.id;
};
const holds = async (id: string) => reason((await instanceRow(id, "st"))?.outputJson);
const shared = async (board: string) => reason((await liveRow(board, "st"))?.outputJson);

describe("Carry to Shared", () => {
  it("the latest meeting's content becomes the shared one, picture and all, over the standard content", async () => {
    await save("b1", "carry");
    await ensureLiveRow("b1", "st", "StatusTile");
    await write(await liveRow("b1", "st"), "standard");
    await meeting("b1", "04", "Monday");
    await meeting("b1", "05", "Tuesday");
    expect(await save("b1", "shared", "carry")).toBe(true);
    expect(await shared("b1")).toBe("Tuesday");
    expect((await liveRow("b1", "st"))?.tileSvg).toBe("<svg>Tuesday</svg>");
  });
  it("with nothing recorded yet the standard content stands", async () => {
    await save("b2", "carry");
    await ensureLiveRow("b2", "st", "StatusTile");
    await write(await liveRow("b2", "st"), "standard");
    expect(await save("b2", "shared", "carry")).toBe(false);
    expect(await shared("b2")).toBe("standard");
  });
});

describe("…and back to Carry", () => {
  it("the open meeting shows the shared content, and the next starts from it", async () => {
    await save("b3", "carry");
    await meeting("b3", "04", "Monday");
    await save("b3", "shared", "carry");
    const open = await meeting("b3", "05");
    await write(await liveRow("b3", "st"), "worked on together");
    expect(await holds(open)).toBe("");
    await save("b3", "carry", "shared");
    expect(await holds(open)).toBe("worked on together");
    expect(await holds(await meeting("b3", "06"))).toBe("worked on together");
  });
});

describe("a meeting that was open when the card became Shared", () => {
  it("has what was worked on since, and so has the next one", async () => {
    await save("b5", "carry");
    await meeting("b5", "04", "Monday");
    const open = await meeting("b5", "05", "Tuesday, early");
    await save("b5", "shared", "carry");
    expect(await holds(open)).toBe(""); // as a meeting begun while Shared
    await write(await liveRow("b5", "st"), "Tuesday, together");
    await save("b5", "carry", "shared");
    expect(await holds(open)).toBe("Tuesday, together");
    expect(await holds(await meeting("b5", "06"))).toBe("Tuesday, together");
  });
  it("another open meeting keeps words of its own: they were never moved", async () => {
    await save("b6", "carry");
    const older = await meeting("b6", "04", "Monday's own");
    await meeting("b6", "05", "Tuesday");
    await save("b6", "shared", "carry");
    await save("b6", "carry", "shared");
    expect(await holds(older)).toBe("Monday's own");
  });
});

describe("what moves nothing", () => {
  it("a Clear card, a Read only one, and a Save that changed no policy", async () => {
    await save("b4", "carry");
    await meeting("b4", "04", "Monday");
    expect(await save("b4", "shared", "clear")).toBe(false);
    expect(await save("b4", "shared", "shared")).toBe(false);
    expect(await save("b4", "shared", "carry", { readOnly: true })).toBe(false);
    expect(await shared("b4")).toBe("");
  });
});
