import { describe, expect, it } from "vitest";
import { newAction } from "../../../shared/schema/actions";
import { actionsOf, recentComments, updatesOrder, windowStart } from "../priorities/updatesModel";

// Issue review 2026-12-17, issues 6 and 7: a priority's Updates tab.

const act = (id: string, initiativeId: string, comments: { who: string; when: string; at?: string; text: string }[], status: "open" | "cancelled" = "open") => {
  const a = newAction({ source: "card", sourceId: "" });
  a.id = id;
  a.description = `Action ${id}`;
  a.initiativeId = initiativeId;
  a.status = status;
  a.comments = comments.map((c) => ({ whoId: "u", ...c }));
  return a;
};

describe("the window for recent comments", () => {
  it("starts so many days before today, by the calendar", () => {
    expect(windowStart("2026-12-18", 14)).toBe("2026-12-04");
    expect(windowStart("2027-01-05", 14)).toBe("2026-12-22");
    expect(windowStart("2026-03-01", 1)).toBe("2026-02-28");
    expect(windowStart("2026-12-18", 0)).toBe("2026-12-18");
  });
  it("crosses a daylight-saving change without slipping a day", () => {
    // New Zealand's clocks go forward on 2026-09-27
    expect(windowStart("2026-09-28", 2)).toBe("2026-09-26");
    // …and back on 2027-04-04
    expect(windowStart("2027-04-05", 2)).toBe("2027-04-03");
  });
  it("is nothing for a date it cannot read", () => {
    expect(windowStart("", 14)).toBe("");
  });
});

describe("what has been said on a set of actions", () => {
  const actions = [
    act("a1", "i1", [
      { who: "Sue", when: "2026-12-17", at: "2026-12-17T03:20:00.000Z", text: "Install an additional water point at MC06" },
      { who: "Sue", when: "2026-11-01", text: "Old news" },
    ]),
    act("a2", "i1", [{ who: "Luke", when: "2026-12-17", at: "2026-12-17T05:00:00.000Z", text: "Pipe alignment not endorsed yet" }]),
    act("a3", "i2", [{ who: "Alicia", when: "2026-12-10", text: "  " }, { who: "Alicia", when: "2026-12-10", text: "Sourcing ironstone" }]),
    act("a4", "i1", [{ who: "Sue", when: "2026-12-17", text: "On a cancelled action" }], "cancelled"),
  ];
  it("is the comments inside the window, newest first, each with its action", () => {
    const said = recentComments(actions, "2026-12-04");
    expect(said.map((s) => [s.actionId, s.who, s.text])).toEqual([
      ["a2", "Luke", "Pipe alignment not endorsed yet"],
      ["a1", "Sue", "Install an additional water point at MC06"],
      ["a3", "Alicia", "Sourcing ironstone"],
    ]);
    expect(said[0]!.action).toBe("Action a2");
  });
  it("leaves out an empty comment, an older one and a cancelled action's", () => {
    const texts = recentComments(actions, "2026-12-04").map((s) => s.text);
    expect(texts).not.toContain("Old news");
    expect(texts).not.toContain("On a cancelled action");
    expect(texts).not.toContain("");
  });
  it("a comment that carries only its day is placed by the day", () => {
    expect(recentComments(actions, "2026-12-10").map((s) => s.actionId)).toContain("a3");
    expect(recentComments(actions, "2026-12-11").map((s) => s.actionId)).not.toContain("a3");
  });
  it("is taken one initiative at a time", () => {
    expect(actionsOf(actions, "i1").map((a) => a.id)).toEqual(["a1", "a2", "a4"]);
    expect(recentComments(actionsOf(actions, "i2"), "2026-12-04").map((s) => s.text)).toEqual(["Sourcing ironstone"]);
    expect(actionsOf(actions, "nobody")).toEqual([]);
  });
});

describe("the order of the tab", () => {
  it("is the primary initiative first, then the others as the Initiatives tab has them", () => {
    const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(updatesOrder(list, "b").map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(updatesOrder(list, "").map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(updatesOrder(list, "gone").map((i) => i.id)).toEqual(["a", "b", "c"]);
  });
});
