// A day is a calendar day, not 24 hours (review fault M7, 2027-01-01).
// Sydney's clocks go forward on Sunday 4 October 2026 and back on Sunday
// 5 April 2026. The zone is set before any Date is made.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildPeriods } from "../../../controls/ConditionsCard/types";
import { addDays, dayOf } from "../../../shared/schema/id";
import { cadenceFromConfig, generateInstances, isoLocal } from "../../../shared/schema/recurrence";
import { stageTargetsFrom } from "../improvement/initiativeModel";
import { trailingWindow } from "../store/seriesMap";

const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const was = env.TZ;
beforeAll(() => void (env.TZ = "Australia/Sydney"));
afterAll(() => {
  if (was === undefined) delete env.TZ;
  else env.TZ = was;
});

const days = (from: Date, n: number): string[] => Array.from({ length: n }, (_, i) => isoLocal(addDays(from, i)));

describe("days across a change of clocks", () => {
  it("the zone is the one these dates are about", () => {
    expect(new Date(2026, 9, 5).getTime() - new Date(2026, 9, 4).getTime()).toBe(23 * 3_600_000);
  });

  it("steps onto each Sunday once, forward and back", () => {
    expect(isoLocal(addDays(new Date(2026, 9, 5), -1))).toBe("2026-10-04");
    expect(days(new Date(2026, 3, 4), 4)).toEqual(["2026-04-04", "2026-04-05", "2026-04-06", "2026-04-07"]);
  });

  it("a daily meeting has every day once, the last day too", () => {
    for (const [end, want] of [
      [new Date(2026, 9, 6), ["2026-10-03", "2026-10-04", "2026-10-05", "2026-10-06"]],
      [new Date(2026, 3, 7), ["2026-04-04", "2026-04-05", "2026-04-06", "2026-04-07"]],
    ] as const) {
      const cfg = { ...cadenceFromConfig({ category: "daily", daysOfWeek: "0,1,2,3,4,5,6" }, end), daysOfWeek: [0, 1, 2, 3, 4, 5, 6], finalDate: end, daysPrior: 3 };
      const got = generateInstances(cfg, [], new Date(0)).map((r) => r.date).sort();
      expect(got).toEqual(want);
    }
  });

  it("the day a moment fell on is the person's own", () => {
    expect([dayOf("2026-12-31T22:30:00.000Z"), dayOf("2026-12-31"), dayOf("")]).toEqual(["2027-01-01", "2026-12-31", ""]);
  });

  it("a conditions card's seven days, a trailing window and a stage's target", () => {
    expect(buildPeriods("day", new Date(2026, 9, 7)).map((p) => p.key)).toEqual(["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05", "2026-10-06", "2026-10-07"]);
    expect(trailingWindow("2026-10-05", 2)).toEqual({ from: "2026-10-04", to: "2026-10-05" });
    // two weeks over the change in April landed a day early
    expect(stageTargetsFrom([{ id: "s1", targetWeeks: 2 }] as never, "2026-03-30")).toEqual({ s1: "2026-04-13" });
  });
});
