// Saving actions (2026-12-25). One tick on the hub re-saved a person's
// whole list, one after another, and laid this screen's old copy of every
// action over whatever a colleague had changed since. These run the REAL
// write path over a small in-memory table.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LtkAction } from "../../../../shared/schema/actions";

type Row = Record<string, unknown> & { ben_actionid: string; ben_ltkactionid: string };
const table = new Map<string, Row>();
const calls: string[] = [];
let refuse = new Set<string>();
let beforeWrite: (() => void) | null = null;

vi.mock("../../generated/services/Ben_ltkactionsService", () => ({
  Ben_ltkactionsService: {
    getAll: async (o?: { filter?: string }) => {
      await Promise.resolve();
      const id = /ben_actionid eq '([^']+)'/.exec(o?.filter ?? "")?.[1];
      calls.push(id ? `read ${id}` : "read all");
      const rows = [...table.values()].filter((r) => !id || r.ben_actionid === id);
      return { success: true, data: rows.map((r) => ({ ...r })) };
    },
    update: async (guid: string, fields: Record<string, unknown>) => {
      beforeWrite?.();
      await Promise.resolve();
      const row = [...table.values()].find((r) => r.ben_ltkactionid === guid)!;
      if (refuse.has(row.ben_actionid)) return { success: false, error: { message: "refused" } };
      calls.push(`write ${row.ben_actionid}`);
      // as the SDK does: undefined is not sent
      for (const [k, v] of Object.entries(fields)) if (v !== undefined) row[k] = v;
      return { success: true, data: { ...row } };
    },
    create: async (fields: Record<string, unknown>) => {
      const row = { ...fields, ben_ltkactionid: `g-${String(fields.ben_actionid)}` } as Row;
      calls.push(`create ${row.ben_actionid}`);
      table.set(row.ben_actionid, row);
      return { success: true, data: { ...row } };
    },
  },
}));
// who is on an action, as rows (2026-12-29): stepTwoStores.test.ts holds
// what is written there
vi.mock("../../generated/services/Ben_ltkplacesService", () => ({ Ben_ltkplacesService: { getAll: async () => ({ success: true, data: [] }) } }));
vi.mock("../../generated/services/Ben_ltkactionpersonsService", () => ({
  Ben_ltkactionpersonsService: { getAll: async () => ({ success: true, data: [] }), create: async () => ({ success: true, data: {} }), delete: async () => undefined },
}));
vi.mock("../../runtime", () => ({ currentViewer: () => ({ objectId: "ben", name: "Ben", email: "" }) }));
vi.mock("../actionOrgs", () => ({ OPEN_ACTIONS: "ben_status ne 'done'", stampsFor: async () => null }));
vi.mock("../../actions/endorsement", () => ({ endorsementAtWrite: async () => null }));

const { actionsForInstance, forgetLooks, upsertActions } = await import("../actions");
const { newAction } = await import("../../../../shared/schema/actions");

const row = (id: string, over: Record<string, unknown> = {}): Row => ({
  ben_actionid: id,
  ben_ltkactionid: `g-${id}`,
  ben_instanceid: "hub:ben",
  ben_issue: "",
  ben_description: `Task ${id}`,
  ben_assigneesjson: JSON.stringify([{ whoId: "ben", who: "Ben", done: false }]),
  ben_commentsjson: "[]",
  ben_start: "",
  ben_due: "2026-12-28",
  ben_status: "open",
  ben_pdca: "plan",
  ben_escalated: false,
  ...over,
});
const tick = (a: LtkAction) => {
  a.assignees[0].done = true;
  a.status = "done";
  a.pdca = "closed";
};

beforeEach(() => {
  table.clear();
  forgetLooks();
  calls.length = 0;
  refuse = new Set();
  beforeWrite = null;
  for (let i = 0; i < 40; i++) table.set(`a${i}`, row(`a${i}`));
});

describe("a card hands over its whole list", () => {
  it("only the action that changed is read and written", async () => {
    const list = await actionsForInstance("hub:ben");
    calls.length = 0;
    tick(list[7]);
    expect(await upsertActions(list, undefined, { onlyChanged: true })).toBe(1);
    expect(calls).toEqual(["read a7", "write a7"]);
    expect(table.get("a7")!.ben_status).toBe("done");
  });
  it("a colleague's change to another action is left alone (the loss seen on 2026-12-25)", async () => {
    const list = await actionsForInstance("hub:ben");
    table.get("a3")!.ben_description = "Task 3 reworded by Jane";
    tick(list[7]);
    await upsertActions(list, undefined, { onlyChanged: true });
    expect(table.get("a3")!.ben_description).toBe("Task 3 reworded by Jane");
  });
  it("a second change, and an Undo back to how it was first read, are both written", async () => {
    const list = await actionsForInstance("hub:ben");
    tick(list[7]);
    await upsertActions(list, undefined, { onlyChanged: true });
    list[7].assignees[0].done = false;
    delete list[7].assignees[0].doneAt;
    list[7].status = "open";
    list[7].pdca = "plan";
    expect(await upsertActions(list, undefined, { onlyChanged: true })).toBe(1);
    expect(table.get("a7")!.ben_status).toBe("open");
  });
  it("an edit made while the write travels is still to be saved", async () => {
    const list = await actionsForInstance("hub:ben");
    list[7].description = "First words";
    beforeWrite = () => {
      list[7].description = "Second words";
      beforeWrite = null;
    };
    await upsertActions(list, undefined, { onlyChanged: true });
    expect(table.get("a7")!.ben_description).toBe("First words");
    expect(await upsertActions(list, undefined, { onlyChanged: true })).toBe(1);
    expect(table.get("a7")!.ben_description).toBe("Second words");
  });
  it("a refused save rejects, and the same call made again saves what was left", async () => {
    const list = await actionsForInstance("hub:ben");
    list[1].description = "One";
    list[2].description = "Two";
    refuse = new Set(["a2"]);
    await expect(upsertActions(list, undefined, { onlyChanged: true })).rejects.toThrow(/refused/);
    expect(table.get("a1")!.ben_description).toBe("One");
    refuse = new Set();
    calls.length = 0;
    expect(await upsertActions(list, undefined, { onlyChanged: true })).toBe(1);
    expect(calls).toEqual(["read a2", "write a2"]);
    expect(table.get("a2")!.ben_description).toBe("Two");
  });
  it("a new action is created; a deliberate list, without the option, is written as it always was", async () => {
    const a = newAction({ source: "hub", sourceId: "" });
    a.instanceId = "hub:ben";
    a.description = "New";
    expect(await upsertActions([a], undefined, { onlyChanged: true })).toBe(1);
    expect(table.has(a.id)).toBe(true);
    const list = await actionsForInstance("hub:ben");
    expect(await upsertActions(list.slice(0, 3))).toBe(3);
  });
});

describe("two people change ONE action", () => {
  it("each keeps what the other did not touch", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    Object.assign(table.get("a0")!, { ben_due: "2027-03-31", ben_issue: "Jane's issue", ben_status: "in-progress", ben_pdca: "do" });
    mine.description = "Ben's words";
    await upsertActions([mine]);
    expect(table.get("a0")).toMatchObject({ ben_description: "Ben's words", ben_due: "2027-03-31", ben_issue: "Jane's issue", ben_status: "in-progress", ben_pdca: "do" });
    // …and this screen now shows what was kept
    expect(mine.due).toBe("2027-03-31");
  });
  it("on the same thing the later save stands, as before", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_due = "2027-03-31";
    mine.due = "2027-01-15";
    await upsertActions([mine]);
    expect(table.get("a0")!.ben_due).toBe("2027-01-15");
  });
  it("a tick closes an action whose date a colleague moved, and the date stays moved", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_due = "2027-03-31";
    tick(mine);
    await upsertActions([mine]);
    expect(table.get("a0")).toMatchObject({ ben_status: "done", ben_due: "2027-03-31" });
  });
  it("two screens holding the action from two moments are each compared with their own", async () => {
    const [early] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_due = "2027-03-31";
    await actionsForInstance("hub:ben"); // another screen reads it later
    early.description = "Words from the early screen";
    await upsertActions([early]);
    expect(table.get("a0")).toMatchObject({ ben_description: "Words from the early screen", ben_due: "2027-03-31" });
  });
  it("a due date removed is removed", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    mine.due = "";
    await upsertActions([mine]);
    expect(table.get("a0")!.ben_due ?? "").toBe("");
  });
  it("both sides' history is kept", async () => {
    const h = (reason: string) => ({ kind: "rescheduled", whoId: "x", who: "X", when: "2026-12-25T00:00:00Z", from: "a", to: "b", reason });
    table.get("a0")!.ben_historyjson = JSON.stringify([h("first")]);
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_historyjson = JSON.stringify([h("first"), h("Jane's")]);
    mine.history = [...(mine.history ?? []), h("Ben's") as never];
    await upsertActions([mine]);
    expect((JSON.parse(String(table.get("a0")!.ben_historyjson)) as { reason: string }[]).map((x) => x.reason)).toEqual(["first", "Jane's", "Ben's"]);
  });
  it("a tick and its Undo pressed at once land in the order they were made", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    tick(mine);
    const one = upsertActions([mine]);
    mine.assignees[0].done = false;
    mine.status = "open";
    mine.pdca = "plan";
    await Promise.all([one, upsertActions([mine])]);
    expect(table.get("a0")!.ben_status).toBe("open");
  });
});

describe("a comment written in the person's other window (2026-12-31)", () => {
  const comment = (id: string, text: string) => ({ id, whoId: "ben", who: "Ben", when: new Date().toISOString().slice(0, 10), at: new Date().toISOString(), text });
  const words = () => (JSON.parse(String(table.get("a0")!.ben_commentsjson)) as { text: string }[]).map((c) => c.text);
  it("stays when this one, which never saw it, saves something else", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_commentsjson = JSON.stringify([comment("c1", "Ordered the part")]);
    mine.due = "2027-01-20";
    await upsertActions([mine]);
    expect(words()).toEqual(["Ordered the part"]);
    expect(mine.comments.map((c) => c.text)).toEqual(["Ordered the part"]);
  });
  it("one deleted here goes, and one deleted there does not come back", async () => {
    table.get("a0")!.ben_commentsjson = JSON.stringify([comment("c1", "One"), comment("c2", "Two")]);
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_commentsjson = JSON.stringify([comment("c1", "One")]); // the other window took "Two" away
    mine.comments = mine.comments.filter((c) => c.id !== "c1");
    await upsertActions([mine]);
    expect(words()).toEqual([]);
  });
  it("a copy that says nothing of what it was handed takes nothing away", async () => {
    const [mine] = await actionsForInstance("hub:ben");
    table.get("a0")!.ben_commentsjson = JSON.stringify([comment("c1", "Kept")]);
    await actionsForInstance("hub:ben"); // another screen reads it
    await upsertActions([{ ...mine, due: "2027-01-20" }]);
    expect(words()).toEqual(["Kept"]);
  });
});
