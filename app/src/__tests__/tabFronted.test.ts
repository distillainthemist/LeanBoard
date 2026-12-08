// A mounted tab hears that it was fronted again, and can tell whether
// what it shows was written to in between (report 2, issue review
// 2026-12-08: hub tabs stay mounted, so a metric starred on another tab
// was missing from the Priorities tile until the app was reopened).

import { describe, expect, it } from "vitest";
import { bumpChange, changeStamp, onTabFronted, READINGS_TOPIC, tabFronted } from "../store/changes";

describe("a tab fronted", () => {
  it("tells the listeners of that tab only, until they unsubscribe", () => {
    const heard: string[] = [];
    const off = onTabFronted("priorities", () => heard.push("p"));
    onTabFronted("improvement", () => heard.push("i"));
    tabFronted("priorities");
    tabFronted("documents");
    expect(heard).toEqual(["p"]);
    off();
    tabFronted("priorities");
    expect(heard).toEqual(["p"]);
  });
  it("a listener that throws stops nothing", () => {
    let later = 0;
    onTabFronted("drivers", () => {
      throw new Error("no");
    });
    onTabFronted("drivers", () => later++);
    tabFronted("drivers");
    expect(later).toBe(1);
  });
});

describe("the stamp of what a screen shows", () => {
  it("is the same until one of its topics is written to", () => {
    const topics = ["t-initiatives", "t-boards", READINGS_TOPIC];
    const at = changeStamp(topics);
    bumpChange("t-something-else");
    expect(changeStamp(topics)).toBe(at);
    bumpChange(READINGS_TOPIC);
    expect(changeStamp(topics)).not.toBe(at);
    const then = changeStamp(topics);
    bumpChange("t-initiatives");
    expect(changeStamp(topics)).not.toBe(then);
  });
});
