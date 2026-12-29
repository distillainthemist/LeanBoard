import { describe, expect, it } from "vitest";
import { loadClock, LoadMark, loadTimingText, markNote, rowsOf, seconds, slowestFirst } from "../loadTiming";
import { QUIET_RULE, quietVerdict } from "../store/reads";

// issue review 2026-12-08, report 16: Priorities took 6 to 12 seconds and
// the browser's tools could not name the slow read

describe("the Priorities load readout", () => {
  const marks: LoadMark[] = [
    { name: "People", ms: 12, rows: 312, remembered: true },
    { name: "Saved cards on initiative boards", ms: 3940, rows: 2140, remembered: false },
    { name: "Initiative actions", ms: 1210, rows: 860, remembered: false },
    { name: "Organisation", ms: 1210, rows: null, remembered: false },
    { name: "Boards", ms: 800, rows: null, remembered: false, failed: true },
  ];

  it("lists the slowest read first, and equal times in the order asked", () => {
    expect(slowestFirst(marks).map((m) => m.name)).toEqual(["Saved cards on initiative boards", "Initiative actions", "Organisation", "Boards", "People"]);
  });

  it("says a figure in seconds to one decimal", () => {
    expect(seconds(6249)).toBe("6.2 s");
    expect(seconds(0)).toBe("0.0 s");
    expect(seconds(-5)).toBe("0.0 s");
  });

  it("counts rows where a count means something", () => {
    expect(rowsOf([1, 2, 3])).toBe(3);
    expect(rowsOf(new Map([["a", 1]]))).toBe(1);
    expect(rowsOf("{}")).toBeNull();
    expect(rowsOf({ a: 1 })).toBeNull();
  });

  it("marks a read the memory served, and one that failed", () => {
    expect(markNote(marks[0])).toBe("remembered");
    expect(markNote(marks[1])).toBe("");
    expect(markNote(marks[4])).toBe("failed");
  });

  it("copies as a head line and one tab-separated line a read", () => {
    const text = loadTimingText({ screen: "Priorities", version: "v0.104.0", when: "2026-12-09 14:02", totalMs: 6249 }, marks).split("\n");
    expect(text[0]).toBe("LeanBoard v0.104.0 · Priorities load · 2026-12-09 14:02 · 6.2 s to first paint");
    expect(text[1]).toBe("Read\tSeconds\tRows\t");
    expect(text[2]).toBe("Saved cards on initiative boards\t3.9\t2140\t");
    expect(text[4]).toBe("Organisation\t1.2\t\t");
    expect(text[6]).toBe("People\t0.0\t312\tremembered");
    expect(text).toHaveLength(7);
  });
});

describe("a screen being timed (the hub and the boards, 2026-12-29)", () => {
  it("marks each read, one that fails too, and has no total until it is drawn", async () => {
    const clock = loadClock();
    expect(await clock.timed("People", async () => [1, 2])).toEqual([1, 2]);
    await clock.timed("Boards", async () => Promise.reject(new Error("no"))).catch(() => undefined);
    await clock.timed("Prefs", async () => ({}), { remembered: true });
    expect(clock.marks.map((m) => [m.name, m.rows, m.remembered, m.failed ?? false])).toEqual([
      ["People", 2, false, false],
      ["Boards", null, false, true],
      ["Prefs", null, true, false],
    ]);
    expect(clock.total()).toBeNull();
    clock.drawn();
    expect(clock.total()).toBeGreaterThanOrEqual(0);
  });
});

describe("the first screen has finished loading", () => {
  const base = { inFlight: 0, endedSince: 3, quietMs: QUIET_RULE.quietMs, waitedMs: 4000 };

  it("when no read has travelled for the quiet time", () => {
    expect(quietVerdict(base)).toBe("quiet");
  });

  it("not while a read is travelling, however long the last gap was", () => {
    expect(quietVerdict({ ...base, inFlight: 1 })).toBe("wait");
  });

  it("not in the gap between two bursts", () => {
    expect(quietVerdict({ ...base, quietMs: QUIET_RULE.quietMs - 1 })).toBe("wait");
  });

  it("not before the screen has read anything: quiet then means not started", () => {
    expect(quietVerdict({ ...base, endedSince: 0, quietMs: 20_000 })).toBe("wait");
  });

  it("and the warm-up is not held for ever by reads that never go quiet", () => {
    expect(quietVerdict({ inFlight: 4, endedSince: 90, quietMs: 0, waitedMs: QUIET_RULE.ceilingMs })).toBe("ceiling");
    expect(quietVerdict({ inFlight: 0, endedSince: 0, quietMs: 0, waitedMs: QUIET_RULE.ceilingMs })).toBe("ceiling");
  });
});
