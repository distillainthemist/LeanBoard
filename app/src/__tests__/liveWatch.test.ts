import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lookEvery, SPEED } from "../live/speeds";
import { Here, OpenRow, peopleOf, stillHere, Watch, watchCard, WatchOptions } from "../live/watch";

const row = (id: string, over: Partial<OpenRow> = {}): OpenRow => ({ id, whoId: id, who: id, idle: false, mark: "", at: 1000, ...over });

describe("how often it looks", () => {
  const n = { others: false, idle: false, sinceChange: Infinity, failed: 0 };
  it("the agreed speeds", () => {
    expect(lookEvery({ ...n, others: true })).toBe(3_000);
    expect(lookEvery(n)).toBe(15_000);
    expect(lookEvery({ ...n, idle: true, others: true })).toBe(10_000);
    expect(lookEvery({ ...n, idle: true })).toBe(60_000);
  });
  it("a change that arrived is quick for half a minute, idle or not", () => {
    expect(lookEvery({ ...n, idle: true, others: true, sinceChange: 29_000 })).toBe(3_000);
    expect(lookEvery({ ...n, idle: true, others: true, sinceChange: 30_000 })).toBe(10_000);
  });
  it("failing looks grow rarer, up to a minute", () => {
    const at = (failed: number) => lookEvery({ ...n, others: true, failed });
    expect([1, 2, 3, 4, 5, 9].map(at)).toEqual([6_000, 12_000, 24_000, 48_000, 60_000, 60_000]);
  });
});

describe("who is here", () => {
  it("a window not heard of for a while has gone, by the store's own times", () => {
    expect(stillHere([row("a", { at: 200_000 }), row("b", { at: 51_000 }), row("c", { at: 50_000 })]).map((r) => r.id)).toEqual(["a", "b"]);
  });
  it("one entry a person, active if any window of theirs is", () => {
    expect(peopleOf([row("1", { whoId: "x", who: "X", idle: true }), row("2", { whoId: "x", who: "X" }), row("3", { whoId: "a", who: "A", idle: true })])).toEqual([
      { whoId: "a", who: "A", idle: true },
      { whoId: "x", who: "X", idle: false },
    ]);
  });
});

/** The table, with the store's own clock, and windows on one card. */
function table() {
  const rows = new Map<string, OpenRow>();
  let n = 0;
  const t = { reads: 0, writes: 0, down: false, refuse: false, rows };
  const open = (who: string, more: Partial<WatchOptions> = {}) => {
    const seen = { people: [] as Here[], looks: 0, late: [] as (number | null)[], unseen: [] as boolean[] };
    const w: Watch = watchCard({
      store: {
        rows: async () => {
          t.reads++;
          if (t.down) throw new Error("down");
          return [...rows.values()].map((r) => ({ ...r }));
        },
        add: async (s) => {
          if (t.down || t.refuse) throw new Error("down");
          const id = `r${++n}`;
          rows.set(id, { ...row(id, { whoId: who, who }), ...s, at: Date.now() });
          return id;
        },
        update: async (id, s) => {
          t.writes++;
          if (t.down || !rows.has(id)) throw new Error("no");
          rows.set(id, { ...rows.get(id)!, ...s, at: Date.now() });
        },
        remove: async (id) => void rows.delete(id),
      },
      onPeople: (h) => (seen.people = h),
      onLook: async () => (seen.looks++, false),
      onLate: (since) => seen.late.push(since),
      onUnseen: (r) => seen.unseen.push(r),
      ...more,
    });
    return { w, seen };
  };
  return { t, open };
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => void vi.useRealTimers());

describe("two windows on a card", () => {
  it("a refused row of one's own is said, while the others' are still read", async () => {
    const { t, open } = table();
    open("Bo");
    await pass(100);
    t.refuse = true;
    const ann = open("Ann");
    await pass(100);
    expect(ann.seen.people.map((p) => p.who)).toEqual(["Bo"]);
    expect(ann.seen.unseen).toEqual([]); // once may be a blink
    await pass(SPEED.alone);
    expect(ann.seen.unseen).toEqual([true]);
    expect(ann.seen.late).toEqual([]);
    t.refuse = false;
    await pass(SPEED.alone);
    expect(ann.seen.unseen).toEqual([true, false]);
  });
  it("each sees the other come, and go", async () => {
    const { t, open } = table();
    const ann = open("Ann");
    await pass(100);
    expect(ann.seen.people).toEqual([]);
    const bo = open("Bo");
    await pass(100);
    expect(bo.seen.people.map((p) => p.who)).toEqual(["Ann"]);
    await pass(SPEED.alone);
    expect(ann.seen.people.map((p) => p.who)).toEqual(["Bo"]);
    bo.w.stop();
    await pass(SPEED.together);
    expect(ann.seen.people).toEqual([]);
    expect(t.rows.size).toBe(1);
  });
  it("a save is seen within three seconds, and read once", async () => {
    const { open } = table();
    const [ann, bo] = [open("Ann"), open("Bo")];
    await pass(16_000);
    const { looks } = ann.seen;
    bo.w.saved();
    await pass(3_100);
    expect(ann.seen.looks).toBe(looks + 1);
    await pass(9_000);
    expect(ann.seen.looks).toBe(looks + 1);
  });
  it("the last save of a window that leaves is not missed", async () => {
    let landed: () => void = () => undefined;
    const { t, open } = table();
    const ann = open("Ann");
    const bo = open("Bo", { settled: () => new Promise<void>((r) => (landed = r)) });
    await pass(16_000);
    const { looks } = ann.seen;
    bo.w.stop();
    await pass(6_000);
    expect(t.rows.size).toBe(2); // its save has not landed yet
    landed();
    await pass(3_100);
    expect(t.rows.size).toBe(1);
    expect(ann.seen.looks).toBe(looks + 1);
  });
  it("idle after a minute, said to the others; the first touch looks at once", async () => {
    const { t, open } = table();
    const [ann, bo] = [open("Ann"), open("Bo")];
    for (let s = 0; s < 80; s += 5) {
      ann.w.active();
      await pass(5_000);
    }
    expect(ann.seen.people).toEqual([{ whoId: "Bo", who: "Bo", idle: true }]);
    const { reads } = t;
    bo.w.active();
    await pass(1);
    expect(t.reads).toBe(reads + 1);
    await pass(3_000);
    expect(ann.seen.people[0].idle).toBe(false);
  });
});

describe("what it costs", () => {
  it("alone and idle: a look a minute, and the card itself every five", async () => {
    const { t, open } = table();
    const { seen } = open("Ann");
    await pass(120_000);
    const [reads, looks] = [t.reads, seen.looks];
    await pass(600_000);
    expect(t.reads - reads).toBeLessThanOrEqual(10);
    expect(seen.looks - looks).toBe(2);
  });
  it("put away: nothing at all, its row gone; on show again: at once", async () => {
    const { t, open } = table();
    const { w, seen } = open("Ann");
    await pass(100);
    w.away(true);
    await pass(100);
    const { reads } = t;
    expect(t.rows.size).toBe(0);
    await pass(600_000);
    expect(t.reads).toBe(reads);
    w.away(false);
    await pass(1);
    expect(t.rows.size).toBe(1);
    expect(seen.looks).toBe(1);
  });
  it("stopped as it opens: no row is left behind", async () => {
    const { t, open } = table();
    open("Ann").w.stop();
    await pass(1_000);
    expect(t.rows.size).toBe(0);
  });
});

describe("when the store does not answer", () => {
  it("says since when, grows rarer, and says when it is well", async () => {
    const { t, open } = table();
    const { seen } = open("Ann");
    await pass(100);
    t.down = true;
    const { reads } = t;
    await pass(180_000);
    expect(seen.late[0]).toBeGreaterThan(0);
    expect(t.reads - reads).toBeLessThan(9);
    t.down = false;
    await pass(61_000);
    expect(seen.late.at(-1)).toBeNull();
    expect(t.rows.size).toBe(1);
  });
  it("a row somebody cleared away is made again, never doubled", async () => {
    const { t, open } = table();
    const { w } = open("Ann");
    await pass(100);
    t.rows.clear();
    for (let i = 0; i < 3; i++) {
      w.active();
      await pass(15_000);
    }
    expect(t.rows.size).toBe(1);
  });
});
