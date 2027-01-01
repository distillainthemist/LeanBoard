// A site's own clock (Ben, 2027-01-01). Every check names its zones, so it
// reads the same wherever the tests are run.
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "u1", name: "One" }) }));

import { hoursShown, parseHubMeetings, projectInstances } from "../../../controls/LeanHub/types";
import { clockWords, hereOf, isZone, momentOf, nowAt, todayAt, yoursWords } from "../../../shared/schema/siteClock";
import { isoLocal } from "../../../shared/schema/recurrence";
import { whenLabel } from "../linkTitle";
import { openingMeeting } from "../store/openingMeeting";
import { dayPast, effectivelyClosed } from "../relock";
import { zoneLine, zonesFor } from "../screens/zoneBox";

const HOBART = "Australia/Hobart"; // +11 in January, +10 in July
const BRISBANE = "Australia/Brisbane"; // +10 always
const AUCKLAND = "Pacific/Auckland";
const at = (iso: string) => Date.parse(iso);

describe("the clock of a zone", () => {
  it("reads as the wall clock there", () => {
    const d = nowAt(HOBART, at("2027-01-01T08:05:00Z"));
    expect([isoLocal(d), d.getHours(), d.getMinutes()]).toEqual(["2027-01-01", 19, 5]);
    expect(todayAt(HOBART, at("2027-01-01T13:30:00Z"))).toBe("2027-01-02");
    expect(todayAt(BRISBANE, at("2027-01-01T13:30:00Z"))).toBe("2027-01-01");
  });
  it("names the moment of a wall time, through the year and across a change", () => {
    expect(momentOf("2027-01-01T07:00", HOBART)).toBe(at("2026-12-31T20:00:00Z"));
    expect(momentOf("2027-07-01T07:00:00Z", HOBART)).toBe(at("2027-06-30T21:00:00Z"));
    // Hobart's clocks go back at 3 am on 4 April 2027, and on on 3 October
    expect(momentOf("2027-04-04T07:00", HOBART)).toBe(at("2027-04-03T21:00:00Z"));
    expect(momentOf("2027-04-03T23:00", HOBART)).toBe(at("2027-04-03T12:00:00Z"));
    expect(momentOf("2027-10-03T07:00", HOBART)).toBe(at("2027-10-02T20:00:00Z"));
    expect(momentOf("2027-10-03T01:30", HOBART)).toBe(at("2027-10-02T15:30:00Z"));
    expect(momentOf("no time", HOBART)).toBeNaN();
  });
  it("none, or words that name none, is the person's own clock", () => {
    for (const z of ["", "EST", "Hobart", "Australia/Nowhere"]) {
      expect(isZone(z), z).toBe(false);
      expect(nowAt(z, 1_800_000_000_000).getTime()).toBe(1_800_000_000_000);
      expect(momentOf("2027-01-01T07:00", z)).toBe(new Date(2027, 0, 1, 7).getTime());
      expect(clockWords("2027-01-01T07:00", z, "Bell Bay")).toBe("");
    }
  });
});

describe("the person's own time beside it", () => {
  it("only where the two differ then", () => {
    expect(hereOf("2027-01-01T07:00:00Z", HOBART, BRISBANE)).toEqual({ date: "2027-01-01", time: "06:00" });
    expect(hereOf("2027-07-01T07:00", HOBART, BRISBANE)).toBeNull();
    expect(hereOf("2027-01-01T07:00", HOBART, "Australia/Sydney")).toBeNull();
    expect(hereOf("2027-01-01", HOBART, BRISBANE)).toBeNull();
  });
  it("names the day where that is another", () => {
    expect(yoursWords("2027-01-01T07:00", { date: "2027-01-01", time: "06:00" })).toBe("06:00 yours");
    expect(yoursWords("2027-01-01T01:00", hereOf("2027-01-01T01:00", AUCKLAND, BRISBANE)!)).toBe("Thu 22:00 yours");
  });
});

describe("a meeting goes by its site's clock", () => {
  // 07:00 in Hobart on 2 January is 20:00Z on the 1st
  it("locks a day after its time there", () => {
    expect(dayPast("2027-01-01T07:00:00Z", HOBART, at("2027-01-01T19:59:00Z"))).toBe(false);
    expect(dayPast("2027-01-01T07:00:00Z", HOBART, at("2027-01-01T20:01:00Z"))).toBe(true);
    expect(dayPast("2027-01-01T07:00:00Z", BRISBANE, at("2027-01-01T20:01:00Z"))).toBe(false);
  });
  it("is the one a board opens on through its day there", () => {
    const held = [
      { id: "fri", when: "2027-01-01T07:00:00Z", isAdhoc: false },
      { id: "sat", when: "2027-01-02T07:00:00Z", isAdhoc: false },
    ];
    // 13:30Z on the 1st: half past midnight in Hobart, 23:30 in Brisbane
    expect(openingMeeting(held, "", nowAt(HOBART, at("2027-01-01T13:30:00Z")), true)).toBe("2027-01-02T07:00~sat");
    expect(openingMeeting(held, "", nowAt(BRISBANE, at("2027-01-01T13:30:00Z")), true)).toBe("2027-01-01T07:00~fri");
  });
  it("closed in the record is closed on any clock", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => null });
    expect(effectivelyClosed({ id: "a", status: "closed", when: "2999-01-01T07:00:00Z" }, HOBART)).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe("Home", () => {
  const daily = (zone: string, timeOfDay = "07:00") =>
    parseHubMeetings(JSON.stringify([{ boardId: "b", site: "Far", zone, settingsJSON: { title: "Huddle", config: { category: "daily", timeOfDay, daysOfWeek: "0,1,2,3,4,5,6" } } }]));
  const from = new Date(2027, 0, 4);
  const to = new Date(2027, 0, 10);
  // no clock the tests could be run on is the same as both of these
  for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"])
    it(`puts a meeting in ${zone} when it is for the person, and keeps the site's own time`, () => {
      const rows = projectInstances(daily(zone), from, to);
      expect(rows.length).toBe(7);
      expect(new Set(rows.map((r) => r.here.date)).size).toBe(7);
      for (const r of rows) {
        expect(r.time).toBe("07:00");
        expect(r.iso).toBe(`${r.date}T07:00`);
        const own = hereOf(r.iso, zone);
        expect(r.here).toEqual(own ?? { date: r.date, time: "07:00" });
        expect(r.clock?.site).toBe(own ? "Far" : undefined);
        // when it is for the person is the same moment
        expect(new Date(`${r.here.date}T${r.here.time}:00`).getTime()).toBe(momentOf(r.iso, zone));
        expect(r.here.date >= "2027-01-04" && r.here.date <= "2027-01-10").toBe(true);
      }
    });
  it("draws the hours a moved meeting falls in, and stretches for no other", () => {
    const own = { dayStart: 6, dayEnd: 18 };
    const row = (time: string, moved: boolean) => ({ ...projectInstances(daily(""), from, from)[0], here: { date: "2027-01-04", time }, ...(moved ? { clock: { site: "Far", yours: "" } } : {}) });
    expect(hoursShown([row("04:30", true), row("09:00", true)], own)).toEqual({ dayStart: 4, dayEnd: 18 });
    expect(hoursShown([row("23:30", true)], own)).toEqual({ dayStart: 6, dayEnd: 24 });
    expect(hoursShown([row("04:30", false), row("19:00", false)], own)).toEqual(own);
    expect(hoursShown([], own)).toEqual(own);
  });
  it("moves nothing for a site with no zone", () => {
    const rows = projectInstances(daily(""), from, to);
    expect(rows.length).toBe(7);
    expect(rows.every((r) => r.here.date === r.date && r.here.time === "07:00" && r.clock === undefined)).toBe(true);
  });
});

describe("what is said", () => {
  it("a linked card's time is the one it is stored under", () => {
    expect(whenLabel("2027-01-01T07:30:00Z")).toMatch(/7:30/);
    expect(whenLabel("2027-01-01T07:30:00Z")).toBe(whenLabel("2027-01-01T07:30"));
  });
  it("Settings finds a zone by any of its words, and says when there is none", () => {
    const all = [HOBART, BRISBANE, "America/New_York"];
    expect(zonesFor("hob", all)).toEqual([HOBART]);
    expect(zonesFor("new york", all)).toEqual(["America/New_York"]);
    expect(zonesFor("aust", all)).toEqual([HOBART, BRISBANE]);
    expect(zoneLine(HOBART)).toMatch(/^Now \d\d:\d\d /);
    expect(zoneLine("AEST")).toContain("not in the list");
    expect(zoneLine("")).toContain("None chosen");
  });
});

describe("the one read", () => {
  it("puts its site's zone on a board, and none for a site without one", async () => {
    const { saveSiteSettings } = await import("../store/config");
    const { getBoard, listBoards } = await import("../store/boards");
    const { Ben_ltkboardsService } = await import("../generated/services/Ben_ltkboardsService");
    await saveSiteSettings("Bell Bay", { timezone: HOBART, accent: "", rosterPatternsJson: "[]" });
    await Ben_ltkboardsService.create({ ben_boardid: "there", ben_name: "There", ben_site: "Bell Bay" } as never);
    await Ben_ltkboardsService.create({ ben_boardid: "none", ben_name: "None", ben_site: "Weipa" } as never);
    expect((await getBoard("there"))?.zone).toBe(HOBART);
    expect((await getBoard("none"))?.zone).toBe("");
    expect((await listBoards()).map((b) => b.zone).sort()).toEqual(["", HOBART]);
  });
});
