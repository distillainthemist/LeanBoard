// A card's marks are written in order, one word for a cell (2026-12-25).
// Winning conditions cycles none, good, issue: "Issue" is always two
// quick taps, and each used to start its own unordered read-then-write.
import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = new Map<string, { id: string; value: string }>();
const log: string[] = [];
let slow: number[] = [];
let refuse = false;
const wait = () => new Promise((r) => setTimeout(r, slow.shift() ?? 1));

vi.mock("../dv", () => ({
  allWhere: vi.fn(async () => []),
  removeRow: (service: { delete(id: string): Promise<unknown> }, id: string) => service.delete(id),
  odata: (v: string) => v,
  eq: (col: string, val: string) => `${col} eq '${val}'`,
  firstWhere: async (_g: unknown, filter: string) => {
    await wait();
    const r = rows.get(filter);
    return r ? { ben_ltkcardseriesid: r.id, ben_value: r.value } : null;
  },
}));
vi.mock("../../generated/services/Ben_ltkcardseriesesService", () => ({
  Ben_ltkcardseriesesService: {
    getAll: vi.fn(),
    create: async (f: Record<string, string>) => {
      await wait();
      if (refuse) return { success: false, error: { message: "refused" } };
      const k = `ben_boardid eq '${f.ben_boardid}' and ben_cardid eq '${f.ben_cardid}' and ben_serieskey eq '${f.ben_serieskey}' and ben_date eq ${f.ben_date} and ben_shift eq '${f.ben_shift}'`;
      if (rows.has(k)) return { success: false, error: { message: "duplicate key" } };
      rows.set(k, { id: `r${rows.size}`, value: f.ben_value });
      log.push(`create ${f.ben_value}`);
      return { success: true };
    },
    update: async (id: string, f: Record<string, string>) => {
      await wait();
      if (refuse) return { success: false, error: { message: "refused" } };
      for (const r of rows.values()) if (r.id === id) r.value = f.ben_value;
      log.push(`update ${f.ben_value}`);
      return { success: true };
    },
    delete: async (id: string) => {
      await wait();
      for (const [k, r] of rows) if (r.id === id) rows.delete(k);
      log.push("delete");
    },
  },
}));
vi.mock("../../runtime", () => ({ currentViewer: () => ({ objectId: "u1" }) }));

const { applySeries, retrySeries } = await import("../series");
const { inflightCount, whenSettled } = await import("../inflight");
const cell = (value: string, key = "S") => ({ key, date: "2026-12-25", shift: "-", value });
const values = () => [...rows.values()].map((r) => r.value);

beforeEach(async () => {
  await whenSettled();
  rows.clear();
  log.length = 0;
  slow = [];
  refuse = false;
});

describe("quick taps on one mark", () => {
  it("the last tap is what is saved, however slow the first was", async () => {
    slow = [30, 30]; // the first tap's read and create
    await Promise.all([applySeries("b", "fast", [cell("good")]), applySeries("b", "fast", [cell("issue")])]);
    expect(values()).toEqual(["issue"]);
  });
  it("taps made while one travels are written once, as the last of them", async () => {
    const all = ["good", "issue", "good", "issue"].map((v) => applySeries("b", "many", [cell(v)]));
    await Promise.all(all);
    expect(log).toEqual(["create good", "update issue"]);
  });
  it("a third tap that clears the mark leaves none", async () => {
    await Promise.all([applySeries("b", "clear", [cell("good")]), applySeries("b", "clear", [cell("issue")]), applySeries("b", "clear", [], [cell("")])]);
    expect(values()).toEqual([]);
  });
  it("two cards do not wait for each other, and a board opened next waits for both", async () => {
    void applySeries("b", "c1", [cell("good")]);
    void applySeries("b", "c2", [cell("good")]);
    expect(inflightCount()).toBe(2);
    await whenSettled();
    expect(values()).toEqual(["good", "good"]);
  });
});

describe("a write that is refused", () => {
  it("rejects: a refused call resolves, and used to read as saved", async () => {
    refuse = true;
    await expect(applySeries("b", "no", [cell("good")])).rejects.toThrow(/refused/);
    refuse = false;
    await retrySeries("b", "no");
    expect(values()).toEqual(["good"]);
  });
  it("is kept and goes with the card's next write", async () => {
    refuse = true;
    await applySeries("b", "next", [cell("good", "A")]).catch(() => undefined);
    refuse = false;
    await applySeries("b", "next", [cell("issue", "B")]);
    expect(values().sort()).toEqual(["good", "issue"]);
  });
  it("never comes back over a newer mark on the same cell", async () => {
    refuse = true;
    await applySeries("b", "newer", [cell("good")]).catch(() => undefined);
    refuse = false;
    await applySeries("b", "newer", [cell("issue")]);
    await retrySeries("b", "newer");
    expect(values()).toEqual(["issue"]);
  });
  it("nothing kept, nothing done", async () => {
    await retrySeries("b", "none");
    await applySeries("b", "none", []);
    expect(log).toEqual([]);
  });
});
