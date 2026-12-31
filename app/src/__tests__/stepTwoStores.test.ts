import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// The data review's step 2 through the REAL stores, over the harness's
// in-memory Dataverse, which refuses a second row of a key as dev does.
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.CustomEvent ??= class extends Event {};
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));

import { dump, getClient } from "../../harness/dataverseStub";
import { newAction, type LtkAction } from "../../../shared/schema/actions";
import { roadWords } from "../actions/onAction";
import { actionsForViewer, upsertActions } from "../store/actions";
import { saveMeetingBoard } from "../store/boards";
import { createInstance, listInstanceHeads, MeetingTaken, rescheduleInstance } from "../store/instances";

type Row = Record<string, unknown>;
const rows = (t: string): Row[] => dump(t) as Row[];
const PEOPLE = "ben_ltkactionpersons";
const rowsOf = (whoId: string) => rows(PEOPLE).filter((r) => r.ben_whoid === whoId && r.ben_actionid !== "checked").map((r) => r.ben_actionid);
const client = getClient({}) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
const settled = async (until: () => boolean) => {
  for (let i = 0; i < 100 && !until(); i++) await new Promise((r) => setTimeout(r, 20));
  expect(until()).toBe(true);
};
const action = (words: string, ...who: string[]): LtkAction => {
  const a = newAction({ source: "leanhub", sourceId: "" });
  a.instanceId = "hub:u1";
  a.description = words;
  a.due = "2027-01-10";
  a.assignees = who.map((w) => ({ whoId: w, who: w, done: false }));
  return a;
};
const marked = (whoId: string) => rows(PEOPLE).find((r) => r.ben_whoid === whoId && r.ben_actionid === "checked");
afterEach(() => vi.restoreAllMocks());

describe("who is on which action", () => {
  it("a save writes a row for each person, and changes them with the people", async () => {
    const a = action("shared", "p1", "p2");
    await upsertActions([a]);
    expect([rowsOf("p1"), rowsOf("p2")]).toEqual([[a.id], [a.id]]);
    a.assignees = [{ whoId: "p2", who: "p2", done: false }, { whoId: "p3", who: "p3", done: false }];
    await upsertActions([a]);
    expect([rowsOf("p1"), rowsOf("p2"), rowsOf("p3")]).toEqual([[], [a.id], [a.id]]);
  });

  it("a save that changes nobody asks nothing of the table", async () => {
    const a = action("words", "p4");
    await upsertActions([a]);
    const made = vi.spyOn(client, "createRecordAsync");
    const read = vi.spyOn(client, "retrieveMultipleRecordsAsync");
    a.description = "other words";
    await upsertActions([a]);
    expect([...made.mock.calls, ...read.mock.calls].filter((c) => c[0] === PEOPLE)).toEqual([]);
  });

  it("the first visit searches and makes the rows; after it they are looked up", async () => {
    const a = action("from before", "p5");
    await upsertActions([a]);
    // as an action of before the table: no row
    const t = rows(PEOPLE);
    t.splice(t.findIndex((r) => r.ben_whoid === "p5"), 1);
    expect((await actionsForViewer("p5")).map((x) => x.id)).toEqual([a.id]);
    expect(roadWords()).toContain("searched");
    await settled(() => marked("p5") !== undefined);
    expect(rowsOf("p5")).toEqual([a.id]);
    expect((await actionsForViewer("p5")).map((x) => x.id)).toEqual([a.id]);
    expect(roadWords()).toBe("looked up");
  });

  it("a week on, a row that was never written is found and one too many goes", async () => {
    const a = action("given by an older build", "p6");
    await upsertActions([a]);
    const t = rows(PEOPLE);
    t.splice(t.findIndex((r) => r.ben_whoid === "p6"), 1);
    await client.createRecordAsync(PEOPLE, { ben_whoid: "p6", ben_actionid: "gone" });
    await client.createRecordAsync(PEOPLE, { ben_whoid: "p6", ben_actionid: "checked", ben_name: "2026-01-01T00:00:00Z" });
    const told = vi.fn();
    window.addEventListener("ltk-actions-changed", told);
    expect(await actionsForViewer("p6")).toEqual([]);
    await settled(() => told.mock.calls.length > 0);
    expect(rowsOf("p6")).toEqual([a.id]);
    expect((await actionsForViewer("p6")).map((x) => x.id)).toEqual([a.id]);
  });

  it("a row that was refused makes the save fail, and saving again writes it", async () => {
    const a = action("refused once", "p7");
    const real = client.createRecordAsync.bind(client);
    vi.spyOn(client, "createRecordAsync").mockImplementation(async (name, record) =>
      name === PEOPLE ? { success: false, error: { message: "no" } } : real(name, record)
    );
    await expect(upsertActions([a], undefined, { onlyChanged: true })).rejects.toThrow("no");
    vi.restoreAllMocks();
    expect(rowsOf("p7")).toEqual([]);
    await upsertActions([a], undefined, { onlyChanged: true });
    expect(rowsOf("p7")).toEqual([a.id]);
  });

  it("a look-up that is refused falls back on the search", async () => {
    const a = action("still found", "p8");
    await upsertActions([a]);
    const real = client.retrieveMultipleRecordsAsync.bind(client);
    vi.spyOn(client, "retrieveMultipleRecordsAsync").mockImplementation(async (name, o) =>
      String((o as { filter?: string })?.filter).includes("/any(") ? { success: false, error: { message: "not supported" } } : real(name, o)
    );
    expect((await actionsForViewer("p8")).map((x) => x.id)).toEqual([a.id]);
    expect(roadWords()).toContain("not supported");
  });
});

describe("one record of a meeting", () => {
  beforeAll(async () => {
    await saveMeetingBoard("mt-x", JSON.stringify({ title: "Huddle", config: { category: "daily", timeOfDay: "08:00" } }) as never);
  });
  it("two people pressing Start at once get the same one", async () => {
    const [a, b] = await Promise.all([createInstance("mt-x", "2027-01-04T08:00:00Z", false), createInstance("mt-x", "2027-01-04T08:00:00Z", false)]);
    expect(a.id).toBe(b.id);
    expect(await listInstanceHeads("mt-x")).toHaveLength(1);
  });
  it("a check-in later the same day opens the day's", async () => {
    const [first] = await listInstanceHeads("mt-x");
    expect((await createInstance("mt-x", "2027-01-04T15:00:00Z", false)).id).toBe(first.id);
  });
  it("a move onto a day that has its own is refused, and a meeting can be moved onto the day left", async () => {
    const other = await createInstance("mt-x", "2027-01-05T08:00:00Z", false);
    await expect(rescheduleInstance(other, "2027-01-04T10:00:00Z")).rejects.toBeInstanceOf(MeetingTaken);
    await rescheduleInstance(other, "2027-01-06T08:00:00Z");
    const next = await createInstance("mt-x", "2027-01-07T08:00:00Z", false);
    await rescheduleInstance(next, "2027-01-05T08:00:00Z");
    expect((await createInstance("mt-x", "2027-01-05T08:00:00Z", false)).id).toBe(next.id);
  });
});
