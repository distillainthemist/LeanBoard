// A meeting's row in its board's schedule (2026-12-31): how long one
// nobody started can still be started, and the words typed on it.
import { describe, expect, it, vi } from "vitest";
// the generated services do not load outside the host
vi.mock("../series", () => ({ applySeries: vi.fn(), listSeries: vi.fn() }));
import {
  addColumn,
  generateInstances,
  MeetingInstance,
  parseColumns,
  parseExistingMeetings,
  SchedulerConfig,
  serializeColumns,
  shiftsOfSettings,
  startAt,
  cadenceFromConfig,
} from "../../../../shared/schema/recurrence";
import { movedWords, withWords, wordCell, wordsAt } from "../meetingWords";
import { parseRows } from "../../../../controls/CaptureCard/types";
import { freeRowKey, serializeTitledRows } from "../../../../controls/CardSettings/captureColumns";

const cfg = (config: Record<string, unknown>, until: Date, days = 21): SchedulerConfig => ({
  ...cadenceFromConfig(config, until),
  finalDate: until,
  daysPrior: days,
});
const SHIFTS = shiftsOfSettings('{"config":{"category":"shiftly","timeOfDay":"06:00"}}');
const late = (rows: MeetingInstance[]) => rows.filter((r) => r.late).map((r) => r.iso);
const day = (d: number) => new Date(2026, 11, d); // December 2026: the 7th is a Monday

describe("a meeting nobody started", () => {
  const daily = { category: "daily", daysOfWeek: "Mon,Tue,Wed,Thu,Fri", timeOfDay: "08:00" };
  const weekly = { category: "weekly", daysOfWeek: "Mon", timeOfDay: "08:00" };

  it("stays twelve hours where the ritual is daily", () => {
    expect(late(generateInstances(cfg(daily, day(9)), [], new Date(2026, 11, 9, 8, 5)))).toEqual(["2026-12-09T08:00"]);
    expect(late(generateInstances(cfg(daily, day(9)), [], new Date(2026, 11, 9, 19, 59)))).toEqual(["2026-12-09T08:00"]);
    expect(late(generateInstances(cfg(daily, day(9)), [], new Date(2026, 11, 9, 20, 0)))).toEqual([]);
  });

  it("stays twelve hours where it runs by shift, over midnight too", () => {
    const shiftly = { category: "shiftly", daysOfWeek: "", timeOfDay: "06:00" };
    expect(late(generateInstances(cfg(shiftly, day(9)), [], new Date(2026, 11, 9, 5, 0)))).toEqual(["2026-12-08T18:00"]);
  });

  it("stays up to seven days otherwise, until the next one has its day", () => {
    expect(late(generateInstances(cfg(weekly, day(13)), [], new Date(2026, 11, 13, 23, 0)))).toEqual(["2026-12-07T08:00"]);
    // Monday the 14th, before its own meeting: that one is the one to start
    expect(late(generateInstances(cfg(weekly, day(14)), [], new Date(2026, 11, 14, 7, 0)))).toEqual([]);
    const monthly = { category: "monthly", timeOfDay: "08:00", daysOfWeek: "Mon", baseStartDate: "2026-12-07" };
    const rows = generateInstances(cfg(monthly, day(16)), [], new Date(2026, 11, 16, 9, 0));
    expect(late(rows)).toEqual([]);
  });

  it("is not offered once it has a record, or was moved to another day", () => {
    const held = parseExistingMeetings(JSON.stringify([{ date: "2026-12-07T08:00", recordId: "a" }]));
    expect(late(generateInstances(cfg(weekly, day(9)), held, new Date(2026, 11, 9, 9, 0)))).toEqual([]);
    const moved = parseExistingMeetings(JSON.stringify([{ date: "2026-12-11T10:00", recordId: "a" }]));
    const rows = generateInstances(cfg(weekly, day(12)), moved, new Date(2026, 11, 12, 9, 0));
    expect(late(rows)).toEqual([]);
    expect(rows.some((r) => r.recordId === "a")).toBe(true);
  });

  it("is recorded on the day it is held", () => {
    const inst = { iso: "2026-12-07T08:00", date: "2026-12-07", late: true as const };
    expect(startAt(inst, "weekly", new Date(2026, 11, 7, 9, 5))).toBe("2026-12-07T08:00");
    expect(startAt(inst, "weekly", new Date(2026, 11, 10, 9, 5))).toBe("2026-12-10T09:05");
    expect(startAt(inst, "shiftly", new Date(2026, 11, 8, 1, 0))).toBe("2026-12-07T08:00");
    expect(startAt({ iso: inst.iso, date: inst.date }, "weekly", new Date(2026, 11, 10))).toBe("2026-12-07T08:00");
  });
});

describe("the words on a meeting's row", () => {
  const row = (over: Partial<MeetingInstance>): MeetingInstance => ({
    iso: "2026-12-07T08:00", date: "2026-12-07", day: "Mon", time: "08:00", crew: "", shift: "", adhoc: false, closed: false,
    topic: "", session: 0, label: "", recordId: "", rescheduledTo: "", status: "planned", values: {}, ...over,
  });

  it("have one place, before the meeting is started and after", () => {
    expect(wordsAt({ when: "2026-12-07T08:00:00Z", isAdhoc: false }, null)).toEqual({ date: "2026-12-07", shift: "-" });
    expect(wordCell(row({}), "chair", "Sam", null)).toEqual({ key: "chair", date: "2026-12-07", shift: "-", value: "Sam" });
    expect(wordCell(row({ recordId: "a", status: "existing", time: "08:20" }), "chair", "Sam", null).shift).toBe("-");
  });

  it("are apart for each shift and each ad-hoc meeting", () => {
    expect(wordsAt({ when: "2026-12-07T06:00", isAdhoc: false }, SHIFTS).shift).toBe("D");
    expect(wordsAt({ when: "2026-12-07T18:00", isAdhoc: false }, SHIFTS).shift).toBe("N");
    expect(wordsAt({ when: "2026-12-07T10:15", isAdhoc: true }, null).shift).toBe("1015");
  });

  it("show on their row and no other", () => {
    const rows = withWords([row({}), row({ date: "2026-12-14", iso: "2026-12-14T08:00" })], [{ key: "chair", date: "2026-12-14", shift: "-", value: "Kim" }], null);
    expect(rows.map((r) => r.values.chair ?? "")).toEqual(["", "Kim"]);
  });

  it("go with a meeting that is moved, and moving again changes nothing", () => {
    const a = { date: "2026-12-07", shift: "-" };
    const b = { date: "2026-12-09", shift: "-" };
    const words = [{ key: "chair", ...a, value: "Sam" }, { key: "topic", ...a, value: "" }, { key: "chair", date: "2026-12-14", shift: "-", value: "Kim" }];
    expect(movedWords(words, a, b)).toEqual([{ key: "chair", ...b, value: "Sam" }, { key: "chair", ...a, value: "" }]);
    expect(movedWords([{ key: "chair", ...a, value: "" }], a, b)).toEqual([]);
    expect(movedWords(words, a, a)).toEqual([]);
  });
});

describe("a column renamed keeps its key", () => {
  it("and plain ones are stored as they were", () => {
    const cols = parseColumns("Topic,Chair");
    expect(serializeColumns(cols)).toBe("Topic,Chair");
    const renamed = cols.map((c) => (c.key === "chair" ? { ...c, label: "Led by" } : c));
    expect(parseColumns(serializeColumns(renamed))).toEqual([{ key: "topic", label: "Topic" }, { key: "chair", label: "Led by" }]);
    // the old name can be used again, for a column of its own
    expect(addColumn(renamed, "Chair").map((c) => c.key)).toEqual(["topic", "chair", "chair_2"]);
    expect(addColumn(cols, "topic")).toBe(cols);
  });

  it("and so does a capture card's titled row", () => {
    const rows = parseRows('["Safety","Quality"]').headers;
    expect(serializeTitledRows(rows)).toBe('["Safety","Quality"]');
    rows[0].label = "Safety and health";
    const again = parseRows(serializeTitledRows([...rows, { key: "", label: "Safety" }])).headers;
    expect(again).toEqual([{ key: "Safety", label: "Safety and health" }, { key: "Quality", label: "Quality" }, { key: "Safety (2)", label: "Safety" }]);
    expect(freeRowKey(rows, " Cost ")).toBe("Cost");
  });
});
