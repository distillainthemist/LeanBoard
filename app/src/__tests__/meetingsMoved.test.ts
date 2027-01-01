import { afterEach, describe, expect, it, vi } from "vitest";

// Meetings, the independent review's faults (2026-12-31), through the
// REAL stores over the harness's in-memory Dataverse: when one locks, a
// day shift that starts before six, a meeting moved or started late, and
// an old one closed a second time.
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));

import { dump } from "../../harness/dataverseStub";
import { cadenceFromConfig, generateInstances, MeetingInstance, parseExistingMeetings, shiftsOfSettings, startAt, startOfDay } from "../../../shared/schema/recurrence";
import { effectivelyClosed } from "../relock";
import { getBoard, saveManifest, saveMeetingBoard } from "../store/boards";
import { liveRow, saveCard } from "../store/cards";
import { closeInstance, createInstance, InstanceHead, listMeetings, readInstance, reopenInstance, rescheduleInstance } from "../store/instances";
import { meetingOf } from "../store/meetingKey";

type Row = Record<string, unknown>;
const TABLE = "ben_ltkboardinstances";
const records = (board: string): Row[] => (dump(TABLE) as Row[]).filter((r) => r.ben_boardid === board);
const ritual = (board: string, config: Record<string, unknown>): Promise<void> => saveMeetingBoard(board, JSON.stringify({ title: board, config }));

/** The schedule as the board draws it (`refreshScheduler`). */
function schedule(config: Record<string, unknown>, meetings: InstanceHead[], now: Date): MeetingInstance[] {
  const today = startOfDay(now);
  const existing = meetings.map((i) => ({ date: i.when, recordId: i.id, planned: i.planned ?? "", adhoc: i.isAdhoc, closed: i.status === "closed" }));
  return generateInstances({ ...cadenceFromConfig(config, today), finalDate: today, daysPrior: 14 }, parseExistingMeetings(JSON.stringify(existing)), now);
}
/** What a person can press Start on. */
const offered = (rows: MeetingInstance[]) => rows.filter((r) => r.recordId === "" && (r.status === "planned" || r.late)).map((r) => r.iso);
afterEach(() => vi.useRealTimers());

describe("a meeting locks a day after its time", () => {
  const locked = (when: string, now: Date) => {
    vi.useFakeTimers({ now });
    return effectivelyClosed({ id: "a", status: "open", when }, "");
  };
  it("by the clock on the wall where it is held", () => {
    expect(locked("2027-01-04T07:00:00Z", new Date(2027, 0, 5, 6, 59))).toBe(false);
    expect(locked("2027-01-04T07:00:00Z", new Date(2027, 0, 5, 7, 1))).toBe(true);
  });
  it("and one started late is never locked as it is made", () => {
    // at the last minute each can still be started
    const cases: [Record<string, unknown>, Date][] = [
      [{ category: "daily", timeOfDay: "07:00" }, new Date(2027, 0, 4, 18, 59)],
      [{ category: "shiftly", timeOfDay: "05:45" }, new Date(2027, 0, 5, 5, 44)],
      [{ category: "weekly", daysOfWeek: "Mon", timeOfDay: "09:00" }, new Date(2027, 0, 10, 23, 59)],
      [{ category: "monthly", baseStartDate: "2026-12-07", timeOfDay: "09:00" }, new Date(2027, 0, 11, 8, 59)],
    ];
    for (const [config, now] of cases) {
      const row = schedule(config, [], now).find((r) => r.late)!;
      const at = startAt(row, String(config.category), now);
      expect([config.category, locked(`${at}:00Z`, new Date(now.getTime() + 11 * 3_600_000))]).toEqual([config.category, false]);
    }
  });
});

describe("a day shift that starts before six", () => {
  const config = { category: "shiftly", timeOfDay: "05:45", rosterPattern: "2D-2N-4O", crewList: "A,B,C,D", baseStartDate: "2027-01-01" };
  const of = (rows: MeetingInstance[]) => rows.filter((r) => r.date === "2027-01-04").map((r) => `${r.shift} ${r.recordId}`);

  it("has the morning's record on its own row, and the night's can be started", async () => {
    await ritual("early", config);
    const morning = await createInstance("early", "2027-01-04T05:45:00Z");
    let rows = schedule(config, await listMeetings("early"), new Date(2027, 0, 4, 17, 50));
    expect(of(rows)).toEqual(["night ", `day ${morning.id}`]);
    expect(offered(rows)).toEqual(["2027-01-04T17:45"]);
    const night = await createInstance("early", "2027-01-04T17:45:00Z");
    expect(night.id).not.toBe(morning.id);
    rows = schedule(config, await listMeetings("early"), new Date(2027, 0, 4, 18, 0));
    expect(of(rows)).toEqual([`night ${night.id}`, `day ${morning.id}`]);
  });

  it("a record kept under the wrong shift's key opens, and stands in nobody's way", async () => {
    await ritual("before", config);
    const morning = await createInstance("before", "2027-01-04T05:45:00Z");
    records("before")[0].ben_meetingkey = "2027-01-04|N"; // as it was kept until 2026-12-31
    expect(of(schedule(config, await listMeetings("before"), new Date(2027, 0, 4, 6, 0)))).toEqual(["night ", `day ${morning.id}`]);
    await createInstance("before", "2027-01-04T17:45:00Z");
    expect(records("before").map((r) => r.ben_meetingkey)).toEqual(["2027-01-04|D", "2027-01-04|N"]);
  });

  it("from six on, day is six to eighteen as ever, each day by its own start", () => {
    const at = (time: string, dayTimes = {}) => shiftsOfSettings(JSON.stringify({ config: { category: "shiftly", timeOfDay: time, dayTimes } }))!;
    expect(["06:00", "07:00", "13:00", "19:00"].map((t) => at(t)("2027-01-04"))).toEqual([360, 360, 360, 360]);
    expect(at("05:30")("2027-01-04")).toBe(330);
    expect([at("07:00", { Mon: "05:00" })("2027-01-04"), at("07:00", { Mon: "05:00" })("2027-01-05")]).toEqual([300, 360]);
  });
});

describe("a meeting moved to another day", () => {
  const monday = { category: "weekly", daysOfWeek: "Mon", timeOfDay: "09:00", weekTopics: ["Cost"] };

  it("has its row at once, and the day it left is not offered", async () => {
    await ritual("weekly", monday);
    const m = await createInstance("weekly", "2027-01-04T09:00:00Z");
    await rescheduleInstance(m, "2027-01-13T10:00:00Z");
    for (const d of [4, 5, 10]) {
      const rows = schedule(monday, await listMeetings("weekly"), new Date(2027, 0, d, 10, 0));
      expect(rows.filter((r) => r.recordId === m.id).map((r) => `${r.date} ${r.time} ${r.topic}`)).toEqual(["2027-01-13 10:00 Cost"]);
      expect(offered(rows)).toEqual([]);
    }
  });

  it("a board opened before the move is given the meeting, and so is Home's link to that day", async () => {
    const all = await listMeetings("weekly");
    expect((await createInstance("weekly", "2027-01-04T09:00:00Z")).id).toBe(all[0].id);
    expect((await createInstance("weekly", "2027-01-05T08:00:00Z", false, "2027-01-04T09:00")).id).toBe(all[0].id);
    expect(records("weekly")).toHaveLength(1);
    expect(meetingOf(all, "2027-01-04T09:00", null)?.id).toBe(all[0].id);
  });

  it("moved again it is still the first day's, and put back it is where it was planned", async () => {
    const [m] = await listMeetings("weekly");
    await rescheduleInstance(m, "2027-01-14T10:00:00Z");
    expect((await listMeetings("weekly"))[0].planned).toBe("2027-01-04T09:00");
    expect((await readInstance(m.id))!.planned).toBe("2027-01-04T09:00");
    await rescheduleInstance((await listMeetings("weekly"))[0], "2027-01-04T09:30:00Z");
    expect((await listMeetings("weekly"))[0].planned).toBeUndefined();
    expect(JSON.parse(String(records("weekly")[0].ben_settingsjson)).config.category).toBe("weekly");
  });

  it("a daily one put off to the next day leaves nothing to start", async () => {
    const config = { category: "daily", timeOfDay: "07:00" };
    await ritual("daily", config);
    const m = await createInstance("daily", "2027-01-04T07:00:00Z");
    await rescheduleInstance(m, "2027-01-05T07:00:00Z");
    expect(offered(schedule(config, await listMeetings("daily"), new Date(2027, 0, 4, 10, 0)))).toEqual([]);
  });

  it("one moved before this was kept has its row too, and clears the day before it", () => {
    const old: InstanceHead = { id: "old", boardId: "x", when: "2027-01-06T09:00:00Z", status: "open", isAdhoc: false };
    const rows = schedule(monday, [old], new Date(2027, 0, 4, 10, 0));
    expect(rows.some((r) => r.recordId === "old")).toBe(true);
    expect(offered(rows)).toEqual([]);
  });
});

describe("a weekly meeting started late", () => {
  it("keeps its week's topic on the day it is held", async () => {
    const config = { category: "weekly", daysOfWeek: "Mon", timeOfDay: "09:00", weekTopics: ["Cost"] };
    await ritual("late", config);
    const now = new Date(2027, 0, 7, 14, 0);
    const row = schedule(config, [], now).find((r) => r.late)!;
    const made = await createInstance("late", `${startAt(row, "weekly", now)}:00Z`, false, row.iso);
    expect([made.when, made.planned]).toEqual(["2027-01-07T14:00:00Z", "2027-01-04T09:00"]);
    const rows = schedule(config, await listMeetings("late"), now);
    expect(rows.filter((r) => r.recordId !== "").map((r) => r.topic)).toEqual(["Cost"]);
    expect(offered(rows)).toEqual([]);
  });
});

describe("an old meeting closed again", () => {
  it("keeps the pictures of its first close, and takes only those missing", async () => {
    const slot = (cardId: string, pos: number) => ({ pos, w: 1, h: 1, nav: pos, cardId, cardType: "SqdpcCard", title: cardId, settings: {} });
    await ritual("old", { category: "weekly", timeOfDay: "09:00" });
    await saveManifest((await getBoard("old"))!.id, { grid: "2", columnTitles: [], archivedSlots: [], slots: [slot("a", 1), slot("b", 2)] });
    const m = await createInstance("old", "2026-12-07T09:00:00Z");
    const picture = (cardId: string) => (dump("ben_ltkcarddatas") as Row[]).find((r) => r._ben_instance_value === m.id && r.ben_cardid === cardId)?.ben_tilesvg;
    const draw = async (cardId: string, svg: string) => saveCard((await liveRow("old", cardId))!.id, null, svg);
    await draw("a", "<svg>7 December</svg>");
    await closeInstance(m);
    expect([picture("a"), picture("b")]).toEqual(["<svg>7 December</svg>", ""]);
    await draw("a", "<svg>31 December</svg>");
    await draw("b", "<svg>31 December</svg>");
    await reopenInstance(m.id);
    await closeInstance(m);
    expect([picture("a"), picture("b")]).toEqual(["<svg>7 December</svg>", "<svg>31 December</svg>"]);
  });
});

