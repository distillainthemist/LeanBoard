import { describe, expect, it } from "vitest";
import { cadenceFromConfig, generateInstances } from "../../../shared/schema/recurrence";
import { existingOf, openingMeeting } from "../store/openingMeeting";

// Ben, 2027-01-02: "if you're opening up the day of an instance, that's
// what you should default to"; weekly and longer, the closest; "Only
// started meetings".
const rec = (when: string, more: Partial<{ id: string; isAdhoc: boolean; planned: string }> = {}) => ({ id: when, when: `${when}:00Z`, isAdhoc: false, ...more });
const at = (when: string) => new Date(`${when}:00`);
const cadence = (config: Record<string, unknown>) => JSON.stringify({ config });
const open = (raw: string, held: ReturnType<typeof rec>[], now: string, mayStart = true) => openingMeeting(held, raw, at(now), mayStart).split("~")[0];

const ALL = "0,1,2,3,4,5,6";
const daily = cadence({ category: "daily", daysOfWeek: ALL, timeOfDay: "07:00" });
const weekdays = cadence({ category: "daily", daysOfWeek: "1,2,3,4,5", timeOfDay: "07:00" });
// 2027-01-04 is a Monday
const weekly = cadence({ category: "weekly", daysOfWeek: "1", timeOfDay: "10:00" });
const shifts = cadence({ category: "shiftly", daysOfWeek: ALL, timeOfDay: "07:00" });

describe("a daily ritual opens on the day's meeting", () => {
  it("started before its time (the fault: the day before's, locked)", () => {
    expect(open(daily, [rec("2026-12-30T07:00"), rec("2027-01-02T07:00")], "2027-01-02T06:42")).toBe("2027-01-02T07:00");
  });
  it("not started: today's, to be asked about, before its time and after it", () => {
    for (const now of ["2027-01-02T06:42", "2027-01-02T12:00"]) expect(open(daily, [rec("2027-01-01T07:00")], now)).toBe("2027-01-02T07:00");
  });
  it("past the twelve hours it can be started in: the closest that was held", () => {
    expect(open(daily, [rec("2027-01-01T07:00")], "2027-01-02T20:00")).toBe("2027-01-01T07:00");
  });
  it("tomorrow's, started ahead, never takes today", () => {
    expect(open(daily, [rec("2027-01-02T07:00"), rec("2027-01-03T07:00")], "2027-01-02T23:00")).toBe("2027-01-02T07:00");
  });
  it("tomorrow's, started ahead, does not hide today's that is still to start", () => {
    // seen on dev: taken for today's, moved to tomorrow
    for (const now of ["2027-01-01T06:30", "2027-01-01T11:03"]) expect(open(daily, [rec("2027-01-02T07:00")], now)).toBe("2027-01-01T07:00");
  });
  it("a day without one: the closest started", () => {
    expect(open(weekdays, [rec("2027-01-01T07:00")], "2027-01-03T20:00")).toBe("2027-01-01T07:00");
    expect(open(weekdays, [rec("2027-01-01T07:00"), rec("2027-01-04T07:00")], "2027-01-03T20:00")).toBe("2027-01-04T07:00");
  });
  it("an ad-hoc meeting held today, when it is the closer", () => {
    const held = [rec("2027-01-02T07:00"), rec("2027-01-02T14:00", { isAdhoc: true })];
    expect(open(daily, held, "2027-01-02T13:50")).toBe("2027-01-02T14:00");
    expect(open(daily, held, "2027-01-02T08:00")).toBe("2027-01-02T07:00");
  });
});

describe("a weekly or longer ritual", () => {
  it("on its day: that day's, started or not", () => {
    expect(open(weekly, [rec("2026-12-28T10:00")], "2027-01-04T09:00")).toBe("2027-01-04T10:00");
    expect(open(weekly, [rec("2026-12-28T10:00"), rec("2027-01-04T10:00")], "2027-01-04T09:00")).toBe("2027-01-04T10:00");
  });
  it("between two: the last, or the next once it is nearer AND started", () => {
    const last = rec("2027-01-04T10:00");
    expect(open(weekly, [last], "2027-01-08T09:00")).toBe("2027-01-04T10:00");
    expect(open(weekly, [last, rec("2027-01-11T10:00")], "2027-01-06T09:00")).toBe("2027-01-04T10:00");
    expect(open(weekly, [last, rec("2027-01-11T10:00")], "2027-01-08T09:00")).toBe("2027-01-11T10:00");
  });
  it("a quarterly one, seven weeks after: the last, however old", () => {
    const quarterly = cadence({ category: "quarterly", baseStartDate: "2026-11-02", timeOfDay: "10:00" });
    expect(open(quarterly, [rec("2026-11-02T10:00")], "2026-12-21T09:00")).toBe("2026-11-02T10:00");
  });
  it("one moved to another day is not offered again where it was", () => {
    expect(open(weekly, [rec("2027-01-05T10:00", { planned: "2027-01-04T10:00" })], "2027-01-04T09:00")).toBe("2027-01-05T10:00");
  });
});

describe("a ritual by shift opens on the shift it is", () => {
  const night = rec("2027-01-01T19:00");
  it("past midnight the night crew keeps its own", () => {
    expect(open(shifts, [rec("2027-01-01T07:00"), night], "2027-01-02T02:00")).toBe("2027-01-01T19:00");
    expect(open(shifts, [night], "2027-01-02T06:42")).toBe("2027-01-01T19:00");
  });
  it("the next shift's once it is started and nearer", () => {
    expect(open(shifts, [night, rec("2027-01-02T07:00")], "2027-01-02T06:42")).toBe("2027-01-02T07:00");
    expect(open(shifts, [rec("2027-01-02T07:00"), rec("2027-01-02T19:00")], "2027-01-02T08:00")).toBe("2027-01-02T07:00");
  });
  it("this shift's not started is the one to start, not the last one held", () => {
    expect(open(shifts, [night], "2027-01-02T07:05")).toBe("2027-01-02T07:00");
    expect(open(shifts, [], "2027-01-02T02:00")).toBe("2027-01-01T19:00");
  });
});

describe("the schedule itself, with no days ahead shown", () => {
  const rows = (held: ReturnType<typeof rec>[]) =>
    generateInstances({ ...cadenceFromConfig({ category: "weekly", daysOfWeek: "1", timeOfDay: "10:00" }, at("2027-01-04T00:00")), finalDate: at("2027-01-05T00:00"), daysPrior: 7 }, existingOf(held), at("2027-01-05T09:00"));
  const monday = (held: ReturnType<typeof rec>[]) => rows(held).find((r) => r.date === "2027-01-04")!;
  it("next week's started ahead leaves this week's to be started late", () => {
    expect(monday([rec("2027-01-11T10:00")]).late).toBe(true);
  });
  it("one on a day the cadence does not name is still this week's, moved", () => {
    expect(monday([rec("2027-01-06T10:00")]).late).toBeUndefined();
  });
});

describe("what it never does", () => {
  it("a door that only shows is never answered with one to start", () => {
    expect(open(daily, [rec("2027-01-01T07:00")], "2027-01-02T07:30", false)).toBe("2027-01-01T07:00");
    expect(open(daily, [], "2027-01-02T07:30", false)).toBe("");
  });
  it("without a cadence nothing is planned (an initiative's board)", () => {
    expect(open("", [], "2027-01-02T07:30")).toBe("");
    expect(open(cadence({}), [rec("2026-07-20T06:00")], "2027-01-02T07:30")).toBe("2026-07-20T06:00");
  });
  it("a record whose time cannot be read does not count", () => {
    expect(open("", [rec("not a date"), rec("2026-07-20T06:00")], "2027-01-02T07:30")).toBe("2026-07-20T06:00");
  });
  it("names the record, since two can share a minute", () => {
    expect(openingMeeting([rec("2027-01-02T07:00", { id: "r1" })], daily, at("2027-01-02T07:30"), true)).toBe("2027-01-02T07:00~r1");
  });
});
