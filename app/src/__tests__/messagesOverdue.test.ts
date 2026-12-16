import { describe, expect, it } from "vitest";
import { hadShift, isOverdue, nextShift, rosterFor } from "../messages/overdue";

// a four-place pattern: four days, four off, four nights, four off —
// A starts its days on the base date
const patterns = [{ id: "p1", pattern: "4D-4O-4N-4O", baseDate: "2026-11-02", crews: ["A", "B", "C", "D"] }];
const A = rosterFor({ pattern: "p1", place: "A" }, patterns);
const msg = (starts: string, due: string) => ({ starts, due });

describe("a team's roster", () => {
  it("is read from its site pattern and its place, whatever the case", () => {
    expect(A).not.toBeNull();
    expect(rosterFor({ pattern: "p1", place: " b " }, patterns)?.index).toBe(1);
  });
  it("is none without a pattern, a place, a base date, or a place the pattern has", () => {
    expect(rosterFor({ pattern: "", place: "A" }, patterns)).toBeNull();
    expect(rosterFor({ pattern: "p1", place: "" }, patterns)).toBeNull();
    expect(rosterFor({ pattern: "p1", place: "Z" }, patterns)).toBeNull();
    expect(rosterFor({ pattern: "gone", place: "A" }, patterns)).toBeNull();
    expect(rosterFor({ pattern: "p1", place: "A" }, [{ ...patterns[0], baseDate: "" }])).toBeNull();
  });
});

describe("on shift between two days", () => {
  if (!A) throw new Error("no roster");
  // A: days 2–5 Nov, off 6–9, nights 10–13, off 14–17, days 18–21 …
  it("finds a day shift and a night shift", () => {
    expect(hadShift(A, "2026-11-02", "2026-11-02")).toBe(true);
    expect(hadShift(A, "2026-11-10", "2026-11-10")).toBe(true); // a night counts
  });
  it("finds none across days off", () => {
    expect(hadShift(A, "2026-11-06", "2026-11-09")).toBe(false);
    expect(hadShift(A, "2026-11-14", "2026-11-17")).toBe(false);
  });
  it("an empty span has none, and a span of a cycle or more always has one", () => {
    expect(hadShift(A, "2026-11-09", "2026-11-08")).toBe(false);
    expect(hadShift(A, "2026-11-06", "2027-03-01")).toBe(true);
  });
  it("says when it is next on", () => {
    expect(nextShift(A, "2026-11-06")).toBe("2026-11-10");
    expect(nextShift(A, "2026-11-03")).toBe("2026-11-03");
  });
});

describe("overdue", () => {
  if (!A) throw new Error("no roster");
  it("with no roster goes by the date", () => {
    expect(isOverdue(msg("2026-11-01", "2026-11-08"), false, "2026-11-08", null)).toBe(false);
    expect(isOverdue(msg("2026-11-01", "2026-11-08"), false, "2026-11-09", null)).toBe(true);
  });
  it("is never overdue once signed, or before the message starts", () => {
    expect(isOverdue(msg("2026-11-01", "2026-11-08"), true, "2026-11-20", null)).toBe(false);
    expect(isOverdue(msg("2026-11-12", "2026-11-12"), false, "2026-11-11", null)).toBe(false);
  });
  it("a team that worked while the message ran is overdue the day after it is due", () => {
    // started 1 Nov, due 8 Nov; A worked 2–5 Nov and is off 6–9
    expect(isOverdue(msg("2026-11-01", "2026-11-08"), false, "2026-11-08", A)).toBe(false);
    expect(isOverdue(msg("2026-11-01", "2026-11-08"), false, "2026-11-09", A)).toBe(true);
  });
  it("a team off from start to due is not overdue until the day after its first shift back", () => {
    // started 6 Nov, due 8 Nov; A is off 6–9 and back on nights from 10 Nov
    const m = msg("2026-11-06", "2026-11-08");
    expect(isOverdue(m, false, "2026-11-09", A)).toBe(false);
    expect(isOverdue(m, false, "2026-11-10", A)).toBe(false); // on shift today: its chance
    expect(isOverdue(m, false, "2026-11-11", A)).toBe(true);
  });
});
