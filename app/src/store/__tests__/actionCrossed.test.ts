// Two people saving ONE action in the same moment (2026-12-31): the later
// write put back what it had read, and one of two people ticking their
// parts together lost their tick without a word. The real write path, a
// store that answers in 200 ms, and a module of the store for each window.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LtkAction } from "../../../../shared/schema/actions";

type Row = Record<string, unknown> & { ben_actionid: string; ben_ltkactionid: string };
const h = vi.hoisted(() => ({ table: new Map<string, Record<string, unknown>>(), writes: 0, refuse: false, told: [] as string[] }));
const table = h.table as Map<string, Row>;
const travel = () => new Promise((r) => setTimeout(r, 200));

vi.mock("../../generated/services/Ben_ltkactionsService", () => ({
  Ben_ltkactionsService: {
    getAll: async (o?: { filter?: string }) => {
      await travel();
      const ids = [...(o?.filter ?? "").matchAll(/ben_actionid eq '([^']+)'/g)].map((m) => m[1]);
      const data = [...table.values()].filter((r) => ids.length === 0 || ids.includes(r.ben_actionid)).map((r) => ({ ...r }));
      await travel();
      return { success: true, data };
    },
    update: async (guid: string, fields: Record<string, unknown>) => {
      await travel();
      if (h.refuse) return { success: false, error: { message: "refused" } };
      const row = [...table.values()].find((r) => r.ben_ltkactionid === guid)!;
      for (const [k, v] of Object.entries(fields)) if (v !== undefined) row[k] = v;
      h.writes++;
      await travel();
      return { success: true, data: { ...row } };
    },
  },
}));
vi.mock("../../generated/services/Ben_ltkplacesService", () => ({ Ben_ltkplacesService: { getAll: async () => ({ success: true, data: [] }) } }));
vi.mock("../../generated/services/Ben_ltkactionpersonsService", () => ({
  Ben_ltkactionpersonsService: { getAll: async () => ({ success: true, data: [] }), create: async () => ({ success: true, data: {} }), delete: async () => undefined },
}));
vi.mock("../actionOrgs", () => ({ OPEN_ACTIONS: "ben_status ne 'done'", stampsFor: async () => null }));
vi.mock("../../actions/endorsement", () => ({ endorsementAtWrite: async () => null }));
vi.mock("../../prompts", () => ({
  guardSave: (_key: string, what: string, save: Promise<unknown>) => save.then(() => true, () => (h.told.push(what), false)),
}));

type Store = typeof import("../actions");
async function windowOf(who: string): Promise<Store> {
  vi.resetModules();
  vi.doMock("../../runtime", () => ({ currentViewer: () => ({ objectId: who, name: who, email: "" }) }));
  return await import("../actions");
}
const { tickPart } = await import("../../../../shared/schema/actions");
const run = async (ms: number) => void (await vi.advanceTimersByTimeAsync(ms));
const settledIn = async <T>(p: Promise<T>): Promise<T> => {
  let out: { v: T } | null = null;
  void p.then((v) => (out = { v }));
  while (out === null) await run(100);
  return (out as { v: T }).v;
};
const mine = async (s: Store): Promise<LtkAction> => (await settledIn(s.actionsForInstance("bd:c1")))[0];
const row = () => table.get("a1")!;
const done = () => (JSON.parse(String(row().ben_assigneesjson)) as { whoId: string; done: boolean }[]).filter((p) => p.done).map((p) => p.whoId);
const put = (people: string[], over: Record<string, unknown> = {}) =>
  table.set("a1", {
    ben_actionid: "a1", ben_ltkactionid: "g1", ben_instanceid: "bd:c1", ben_boardid: "bd", ben_issue: "", ben_description: "Read the procedure",
    ben_assigneesjson: JSON.stringify(people.map((w) => ({ whoId: w, who: w, done: false }))), ben_commentsjson: "[]", ben_due: "2027-01-10", ben_status: "open", ben_pdca: "plan", ...over,
  });

beforeEach(() => {
  table.clear();
  Object.assign(h, { writes: 0, refuse: false });
  h.told.length = 0;
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { hash: "" } }));
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("two saves of one action that cross", () => {
  it("both ticks stay, and the last closes the action", async () => {
    put(["ann", "bob"]);
    const [a, b] = [await windowOf("ann"), await windowOf("bob")];
    const [x, y] = [await mine(a), await mine(b)];
    tickPart(x, "ann");
    tickPart(y, "bob");
    await settledIn(Promise.all([a.upsertActions([x], "bd", { onlyChanged: true }), b.upsertActions([y], "bd", { onlyChanged: true })]));
    expect(done()).toHaveLength(1); // one was written over…
    await run(6000);
    expect(done().sort()).toEqual(["ann", "bob"]); // …and is made again
    expect(row().ben_status).toBe("done");
  });

  it("a room of twelve who tick at once all stay ticked", async () => {
    const people = Array.from({ length: 12 }, (_, i) => `p${i}`);
    put(people);
    const windows: Store[] = [];
    for (const p of people) windows.push(await windowOf(p));
    const held: LtkAction[] = [];
    for (const w of windows) held.push(await mine(w));
    held.forEach((a, i) => tickPart(a, people[i]));
    await settledIn(Promise.all(windows.map((w, i) => w.upsertActions([held[i]], "bd", { onlyChanged: true }))));
    await run(60_000);
    expect(done()).toHaveLength(12);
    expect(row().ben_status).toBe("done");
  });

  it("a date and a comment that crossed both stay", async () => {
    put(["ann"]);
    const [a, b] = [await windowOf("ann"), await windowOf("bob")];
    const [x, y] = [await mine(a), await mine(b)];
    x.due = "2027-02-01";
    y.comments = [{ id: "c1", whoId: "bob", who: "bob", when: "2026-12-31", at: new Date().toISOString(), text: "Ordered" }];
    await settledIn(Promise.all([a.upsertActions([x]), b.upsertActions([y])]));
    await run(6000);
    expect([row().ben_due, (JSON.parse(String(row().ben_commentsjson)) as unknown[]).length]).toEqual(["2027-02-01", 1]);
  });

  it("a change somebody makes afterwards is theirs, and one that landed is written once", async () => {
    put(["ann"]);
    const a = await windowOf("ann");
    const x = await mine(a);
    x.due = "2027-02-01";
    await settledIn(a.upsertActions([x]));
    row().ben_due = "2027-03-01";
    await run(6000);
    expect([row().ben_due, h.writes]).toEqual(["2027-03-01", 1]);
  });

  it("an Undo pressed while the tick is being looked for is what stands", async () => {
    put(["ann"]);
    const a = await windowOf("ann");
    const x = await mine(a);
    x.assignees[0].done = true;
    x.status = "done";
    x.pdca = "closed";
    await settledIn(a.upsertActions([x]));
    put(["ann"]); // written over
    await run(1000);
    x.assignees[0].done = false;
    delete x.assignees[0].doneAt;
    x.status = "open";
    x.pdca = "plan";
    await settledIn(a.upsertActions([x]));
    await run(20_000);
    expect([done(), row().ben_status]).toEqual([[], "open"]);
  });

  it("one that cannot be made again is said", async () => {
    put(["ann"]);
    const a = await windowOf("ann");
    const x = await mine(a);
    x.due = "2027-02-01";
    await settledIn(a.upsertActions([x]));
    put(["ann"]);
    h.refuse = true;
    await run(6000);
    expect(h.told).toEqual(["“Read the procedure”"]);
  });
});
