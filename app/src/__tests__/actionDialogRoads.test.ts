// The three things decided about raising an action on 2026-12-29: quick due
// dates, "Raise and add another", and going back to where it was opened.

import { describe, expect, it } from "vitest";
import { nextPlannedDay } from "../../../shared/schema/recurrence";
import { openMeeting } from "../actions/openBoard";

const cards = import.meta.glob("../../../controls/*/editor.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const app = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const sources = Object.entries({ ...cards, ...app }).filter(([p]) => !p.includes("__tests__"));

const blob = (config: Record<string, unknown>) => JSON.stringify({ config });

describe("the next planned meeting", () => {
  it("is the first after the moment given, today's own included until it begins", () => {
    const daily = blob({ category: "daily", daysOfWeek: "Mon,Tue,Wed,Thu,Fri", timeOfDay: "07:00", baseStartDate: "2026-01-05" });
    expect(nextPlannedDay(daily, new Date(2026, 11, 29, 6, 50))).toBe("2026-12-29");
    expect(nextPlannedDay(daily, new Date(2026, 11, 29, 7, 0))).toBe("2026-12-30");
    // a Friday goes over the weekend
    expect(nextPlannedDay(daily, new Date(2027, 0, 1, 9, 0))).toBe("2027-01-04");
  });
  it("reaches a yearly meeting, and says nothing without a cadence", () => {
    const yearly = blob({ category: "annually", timeOfDay: "09:00", baseStartDate: "2026-02-02" });
    expect(nextPlannedDay(yearly, new Date(2026, 1, 3)).slice(0, 7)).toBe("2027-02");
    expect(nextPlannedDay(blob({}), new Date())).toBe("");
    expect(nextPlannedDay("not json", new Date())).toBe("");
  });
  it("knows the meeting on screen from a board's or a card's address", () => {
    expect(openMeeting("#/board/B1/2026-12-29T07:00~abc")).toEqual({ when: "2026-12-29T07:00", id: "" });
    expect(openMeeting("#/edit/B1/11111111-2222/C1")).toEqual({ when: "", id: "11111111-2222" });
    expect(openMeeting("#/edit/init-1/live/C1")).toEqual({ when: "", id: "" });
    expect(openMeeting("#/priorities")).toEqual({ when: "", id: "" });
  });
});

describe("raising one after another", () => {
  it("whoever takes the saved action uses it, never the one it opened with", () => {
    const bad = sources.filter(([, s]) => /onCommit: \(saved\) =>[^}]*?(push|upsertActions\(\[)\(?action\b/.test(s)).map(([p]) => p);
    expect(bad).toEqual([]);
  });
  it("only a duplicate is raised without it", () => {
    const without = sources.filter(([, s]) => /isNew: true,(?:(?!onCommit)[\s\S])*?onCommit: \(\) =>/.test(s)).map(([p]) => p.replace(/^.*\/(controls|src)\//, "").replace("../", ""));
    expect(without.sort()).toEqual(["ActionBoard/editor.ts", "LeanHub/editor.ts", "actions/quickAdd.ts"]);
  });
});

describe("a card's own list of actions", () => {
  it("is the shared one: no card opens a dialog from its own rows inside a dialog", () => {
    const own = Object.entries(cards).filter(([, s]) => /dlg\.body\.appendChild\(\s*actionRow\(/.test(s)).map(([p]) => p);
    expect(own).toEqual([]);
  });
});
