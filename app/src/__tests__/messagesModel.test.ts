import { describe, expect, it } from "vitest";
import { orgRef } from "../../../shared/schema/orgAddress";
import {
  cleanLine,
  dueFollowingStarts,
  fromMark,
  hasStarted,
  isRunning,
  isStale,
  matchesMessageSearch,
  messageErrors,
  newMessage,
  orderMessages,
  parseMessageData,
  pastOf,
  runningSince,
  serializeMessageData,
  wordsChanged,
  writtenAt,
} from "../messages/model";

const site = orgRef("Co", "Weipa");
const area = orgRef("Co", "Weipa", "Operations", "Truckingyall");
const ben = { whoId: "u1", who: "Ben" };

describe("a new message", () => {
  it("starts today and is due a week on", () => {
    const m = newMessage(area, ben, "2026-12-16");
    expect(m.starts).toBe("2026-12-16");
    expect(m.due).toBe("2026-12-23");
    expect(m.data.rev).toBe(0);
  });
  it("is due a week on across a month and a year end", () => {
    expect(newMessage(area, ben, "2026-12-28").due).toBe("2027-01-04");
  });
  it("is due a week on across a daylight-saving change", () => {
    // New Zealand's clocks go forward on 27 September 2026
    expect(newMessage(area, ben, "2026-09-24").due).toBe("2026-10-01");
  });
});

describe("the dates in the form", () => {
  it("Due keeps its distance from Starts when Starts moves", () => {
    expect(dueFollowingStarts("2026-12-16", "2026-12-23", "2027-01-05")).toBe("2027-01-12");
    expect(dueFollowingStarts("2026-12-16", "2026-12-18", "2027-01-05")).toBe("2027-01-07");
  });
  it("Due falls back to a week when it had no sound distance", () => {
    expect(dueFollowingStarts("", "", "2027-01-05")).toBe("2027-01-12");
    expect(dueFollowingStarts("2026-12-16", "2026-12-10", "2027-01-05")).toBe("2027-01-12");
  });
  it("an unreadable Starts leaves Due alone", () => {
    expect(dueFollowingStarts("2026-12-16", "2026-12-23", "")).toBe("2026-12-23");
  });
});

describe("what stops a save", () => {
  it("needs a line, a start and a due date", () => {
    expect(messageErrors({ line: "  ", starts: "", due: "" })).toEqual({ line: "Say what the message is.", starts: "Pick the day it starts.", due: "Pick the day it is due." });
  });
  it("refuses a due date before the start, and takes the same day", () => {
    expect(messageErrors({ line: "x", starts: "2026-12-16", due: "2026-12-15" }).due).toBe("Due cannot be before it starts.");
    expect(messageErrors({ line: "x", starts: "2026-12-16", due: "2026-12-16" })).toEqual({});
  });
  it("a line is one line of 200 at most", () => {
    expect(cleanLine("  GM update\n  competitive   edge ")).toBe("GM update competitive edge");
    expect(cleanLine("x".repeat(300)).length).toBe(200);
  });
});

describe("started, running, stale", () => {
  it("has started on its day and not before", () => {
    expect(hasStarted({ starts: "2026-12-16" }, "2026-12-15")).toBe(false);
    expect(hasStarted({ starts: "2026-12-16" }, "2026-12-16")).toBe(true);
  });
  it("goes stale 90 days past due, and the read's cut-off agrees", () => {
    expect(isStale({ due: "2026-09-17" }, "2026-12-16")).toBe(false); // 90 days
    expect(isStale({ due: "2026-09-16" }, "2026-12-16")).toBe(true); // 91
    expect(runningSince("2026-12-16")).toBe("2026-09-17");
  });
  it("is not running once ended or stale", () => {
    expect(isRunning({ due: "2026-12-20", endedAt: "" }, "2026-12-16")).toBe(true);
    expect(isRunning({ due: "2026-12-20", endedAt: "2026-12-16T01:00:00Z" }, "2026-12-16")).toBe(false);
    expect(isRunning({ due: "2026-01-01", endedAt: "" }, "2026-12-16")).toBe(false);
  });
});

describe("the card's order", () => {
  it("runs what has started by due date, then what has not by its start", () => {
    const list = [
      { line: "later", starts: "2026-12-01", due: "2026-12-30" },
      { line: "loaded far", starts: "2027-02-01", due: "2027-02-08" },
      { line: "sooner", starts: "2026-12-10", due: "2026-12-18" },
      { line: "loaded near", starts: "2027-01-05", due: "2027-01-06" },
    ];
    expect(orderMessages(list, "2026-12-16").map((m) => m.line)).toEqual(["sooner", "later", "loaded near", "loaded far"]);
  });
  it("breaks a tie by the line", () => {
    const list = [
      { line: "b", starts: "2026-12-01", due: "2026-12-20" },
      { line: "a", starts: "2026-12-01", due: "2026-12-20" },
    ];
    expect(orderMessages(list, "2026-12-16").map((m) => m.line)).toEqual(["a", "b"]);
  });
});

describe("a change of words", () => {
  it("is its line or its details, not its spacing", () => {
    expect(wordsChanged({ line: "GM update", details: "x" }, { line: " GM  update ", details: "x\r\n" })).toBe(false);
    expect(wordsChanged({ line: "GM update", details: "x" }, { line: "GM update 2", details: "x" })).toBe(true);
    expect(wordsChanged({ line: "GM update", details: "x" }, { line: "GM update", details: "y" })).toBe(true);
  });
});

describe("past messages, the search and the marks", () => {
  const list = [
    { line: "running", details: "", due: "2026-12-20", endedAt: "", by: ben, org: site },
    { line: "ended early", details: "", due: "2026-12-25", endedAt: "2026-12-10T00:00:00Z", by: ben, org: site },
    { line: "stale", details: "roster change", due: "2026-06-01", endedAt: "", by: { whoId: "u2", who: "Kat" }, org: area },
  ];
  it("past is ended or stale, newest due first", () => {
    expect(pastOf(list, "2026-12-16").map((m) => m.line)).toEqual(["ended early", "stale"]);
  });
  it("searches line, details, writer and organisation, every word", () => {
    expect(matchesMessageSearch(list[2], "roster kat")).toBe(true);
    expect(matchesMessageSearch(list[2], "truckingyall")).toBe(true);
    expect(matchesMessageSearch(list[2], "roster ben")).toBe(false);
    expect(matchesMessageSearch(list[0], "")).toBe(true);
  });
  it("names where it came from only away from home", () => {
    expect(fromMark({ org: site }, site)).toBe("");
    expect(fromMark({ org: site }, area)).toBe("from Weipa");
    expect(writtenAt({ org: site }, site)).toBe(true);
    expect(writtenAt({ org: site }, area)).toBe(false);
  });
});

describe("the row's data", () => {
  it("round-trips, and reads junk as empty", () => {
    expect(parseMessageData(serializeMessageData({ rev: 2, endedBy: ben }))).toEqual({ rev: 2, endedBy: ben });
    expect(serializeMessageData({ rev: 0, endedBy: null })).toBe("{}");
    expect(parseMessageData("not json")).toEqual({ rev: 0, endedBy: null });
    expect(parseMessageData(null)).toEqual({ rev: 0, endedBy: null });
    expect(parseMessageData('{"rev":-3,"endedBy":{"who":""}}')).toEqual({ rev: 0, endedBy: null });
  });
});
