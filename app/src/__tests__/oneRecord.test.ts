import { describe, expect, it } from "vitest";
import { generateInstances, cadenceFromConfig, parseExistingMeetings } from "../../../shared/schema/recurrence";
import { isShiftly, meetingAt, meetingKey, meetingOf, rowKey, sameMeeting } from "../store/meetingKey";

// One record of a meeting (the data review's step 2, item 1; Ben,
// 2026-12-29: records already doubled are shown "as a second record").
const day = (d: string, h: string, id = "a", isAdhoc = false) => ({ id, when: `${d}T${h}:00Z`, isAdhoc });

describe("which meeting a record is", () => {
  it("a planned meeting is its day, so a check-in is the same one", () => {
    expect(meetingKey(day("2026-12-29", "08:00"), false)).toBe(meetingKey(day("2026-12-29", "15:00"), false));
    expect(meetingKey(day("2026-12-29", "08:00"), false)).not.toBe(meetingKey(day("2026-12-30", "08:00"), false));
  });
  it("two shifts have a record each, day being 06:00 to 18:00", () => {
    expect(meetingKey(day("2026-12-29", "06:00"), true)).toBe("2026-12-29|D");
    expect(meetingKey(day("2026-12-29", "17:59"), true)).toBe("2026-12-29|D");
    expect(meetingKey(day("2026-12-29", "18:00"), true)).toBe("2026-12-29|N");
  });
  it("an ad-hoc meeting is its own minute, beside the day's", () => {
    expect(sameMeeting([day("2026-12-29", "08:00")], day("2026-12-29", "08:00", "", true), false)).toBeNull();
    expect(sameMeeting([day("2026-12-29", "08:00", "x", true)], day("2026-12-29", "08:00", "", true), false)?.id).toBe("x");
  });
  it("the record being moved does not stand in its own way", () => {
    const all = [day("2026-12-29", "08:00", "a"), day("2026-12-28", "08:00", "b")];
    expect(sameMeeting(all, day("2026-12-29", "10:00"), false, "a")).toBeNull();
    expect(sameMeeting(all, day("2026-12-28", "10:00"), false, "a")?.id).toBe("b");
  });
  it("reads the shifts from the ritual's settings, and survives none", () => {
    expect(isShiftly('{"config":{"category":"Shiftly"}}')).toBe(true);
    expect(isShiftly('{"config":{"category":"daily"}}')).toBe(false);
    expect(isShiftly("not json")).toBe(false);
  });
  it("fits the columns it is kept in", () => {
    expect(meetingKey(day("2026-12-29", "08:00", "", true), false).length).toBeLessThanOrEqual(60);
    expect(rowKey("", "c1")).toBe("live|c1");
  });
});

describe("a meeting's address", () => {
  const all = [day("2026-12-29", "08:00", "a"), day("2026-12-29", "08:00", "b")];
  it("goes back to the record it left, though two share the minute", () => {
    expect(meetingOf(all, meetingAt(all[1]))?.id).toBe("b");
  });
  it("still takes a time alone, and one whose record is gone", () => {
    expect(meetingOf(all, "2026-12-29T08:00")?.id).toBe("a");
    expect(meetingOf(all, "2026-12-29T08:00~gone")?.id).toBe("a");
    expect(meetingOf(all, "")).toBeUndefined();
  });
});

describe("the schedule has a row for every record", () => {
  const now = new Date(2026, 11, 29, 9, 0);
  const rows = (category: string, records: { date: string; recordId: string; adhoc?: boolean }[]) =>
    generateInstances({ ...cadenceFromConfig({ category, timeOfDay: "08:00" }, now), finalDate: now, daysPrior: 3 }, parseExistingMeetings(JSON.stringify(records)), now);
  it("the second of one meeting is marked, the first is not", () => {
    const got = rows("daily", [
      { date: "2026-12-29T08:00:00Z", recordId: "a" },
      { date: "2026-12-29T08:00:00Z", recordId: "b" },
    ]);
    expect(got.filter((r) => r.recordId === "a").every((r) => r.second === undefined)).toBe(true);
    expect(got.filter((r) => r.recordId === "b").map((r) => r.second)).toEqual([true]);
  });
  it("one record a day adds no row and no mark", () => {
    const got = rows("daily", [{ date: "2026-12-29T08:00:00Z", recordId: "a" }]);
    expect(got.filter((r) => r.recordId === "a")).toHaveLength(1);
    expect(got.some((r) => r.second)).toBe(false);
  });
  it("a record on a day the cadence does not name is shown, unmarked", () => {
    // the 27th is a Sunday; the ritual is a Tuesday's
    const got = rows("weekly", [{ date: "2026-12-27T08:00:00Z", recordId: "m" }]);
    expect(got.filter((r) => r.recordId === "m").map((r) => r.second)).toEqual([undefined]);
  });
  it("two shifts' records are not each other's second", () => {
    const got = rows("shiftly", [
      { date: "2026-12-28T06:00:00Z", recordId: "d" },
      { date: "2026-12-28T18:00:00Z", recordId: "n" },
    ]);
    expect(got.some((r) => r.second)).toBe(false);
  });
});
