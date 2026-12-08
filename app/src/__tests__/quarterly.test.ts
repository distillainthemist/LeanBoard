// A quarterly cadence (report 1, issue review 2026-12-08): calendar
// quarters, named by their months because a financial year that starts
// in January, April, July or October has the same four spans and only
// numbers them otherwise. Date math by calendar fields.

import { describe, expect, it } from "vitest";
import { addBuckets, bucketSpan, quarterLabel, TREND_FLOOR, trendTickLabel, trendWindow } from "../../../shared/schema/buckets";
import { bucketKey, CADENCE_LABELS, CADENCE_RANK, CADENCES, windowDaysForCadence } from "../improvement/vdt/model";
import { gridColumns, hasDateRow, PAGE_BUCKETS, pageColumns, pageOriginAround } from "../improvement/vdt/gridModel";
import { isStale, overduePeriod } from "../improvement/staleMetric";
import { readFrom } from "../improvement/readWindow";
import { OWN_CADENCES } from "../improvement/templateModel";

describe("a quarter's span", () => {
  it("is three calendar months from January, April, July or October", () => {
    expect(bucketSpan("2026-01-01", "quarterly")).toEqual({ from: "2026-01-01", to: "2026-03-31" });
    expect(bucketSpan("2026-05-17", "quarterly")).toEqual({ from: "2026-04-01", to: "2026-06-30" });
    expect(bucketSpan("2026-09-30", "quarterly")).toEqual({ from: "2026-07-01", to: "2026-09-30" });
    expect(bucketSpan("2026-12-31", "quarterly")).toEqual({ from: "2026-10-01", to: "2026-12-31" });
    // a leap year's first quarter ends on the 31st all the same
    expect(bucketSpan("2028-02-29", "quarterly")).toEqual({ from: "2028-01-01", to: "2028-03-31" });
  });
  it("steps across the year change in both directions", () => {
    expect(addBuckets("2026-11-15", "quarterly", 1)).toBe("2027-01-01");
    expect(addBuckets("2027-02-01", "quarterly", -1)).toBe("2026-10-01");
    expect(addBuckets("2026-10-01", "quarterly", -7)).toBe("2025-01-01");
  });
});

describe("what a quarter is called", () => {
  it("is its months, never a number", () => {
    expect(quarterLabel("2026-10-01")).toBe("Oct–Dec 26");
    expect(quarterLabel("2026-08-20")).toBe("Jul–Sep 26");
    expect(quarterLabel("2026-10-01", false)).toBe("Oct–Dec");
  });
  it("heads the grid's columns, eight to a page", () => {
    expect(PAGE_BUCKETS.quarterly).toBe(8);
    const cols = pageColumns("quarterly", "2026-01-01");
    expect(cols.map((c) => c.label)).toEqual(["Jan–Mar 26", "Apr–Jun 26", "Jul–Sep 26", "Oct–Dec 26", "Jan–Mar 27", "Apr–Jun 27", "Jul–Sep 27", "Oct–Dec 27"]);
    expect(cols[3]).toMatchObject({ from: "2026-10-01", to: "2026-12-31", anchor: "2026-10-01" });
    // today's quarter sits third from the right
    expect(pageOriginAround("2026-12-09", "quarterly")).toBe("2025-07-01");
  });
  it("carries the year on the chart's axis at the first quarter only", () => {
    expect(trendTickLabel("2026-01-01", "quarterly")).toBe("Jan–Mar 26");
    expect(trendTickLabel("2026-10-01", "quarterly")).toBe("Oct–Dec");
  });
});

describe("a reading is stored against its quarter and charted once", () => {
  it("keys every day of a quarter alike, and the next quarter otherwise", () => {
    const k = (date: string) => bucketKey({ date, shift: "-" }, "quarterly");
    expect(k("2026-10-01")).toBe(k("2026-12-31"));
    expect(k("2026-11-15")).toBe(k("2026-10-01"));
    expect(k("2026-09-30")).not.toBe(k("2026-10-01"));
    expect(k("2027-10-01")).not.toBe(k("2026-10-01"));
    // keys sort in time order
    expect([k("2026-10-01"), k("2026-01-01"), k("2027-01-01"), k("2026-07-01")].sort()).toEqual([k("2026-01-01"), k("2026-07-01"), k("2026-10-01"), k("2027-01-01")]);
  });
  it("gives one column to a quarter that straddles nothing: Oct to Dec 26 is one", () => {
    expect(gridColumns("quarterly", "2026-10-15", "2027-01-10").map((c) => c.label)).toEqual(["Oct–Dec 26", "Jan–Mar 27"]);
  });
});

describe("where quarterly sits", () => {
  it("is offered between monthly and annually, on drivers and own metrics", () => {
    expect(CADENCES.slice(-3)).toEqual(["monthly", "quarterly", "annually"]);
    expect(OWN_CADENCES.slice(-3)).toEqual(["monthly", "quarterly", "annually"]);
    expect(CADENCE_LABELS.quarterly).toBe("Quarterly");
    expect(CADENCE_RANK.monthly).toBeLessThan(CADENCE_RANK.quarterly);
    expect(CADENCE_RANK.quarterly).toBeLessThan(CADENCE_RANK.annually);
  });
  it("shows at least eight quarters on a chart and reads ten years back", () => {
    expect(TREND_FLOOR.quarterly).toBe(8);
    const w = trendWindow(["2026-11-02"], "quarterly", "2026-12-09");
    expect(w.buckets.length).toBe(8);
    expect([w.from, w.to]).toEqual(["2025-01-01", "2026-10-01"]);
    // a quarter's label is wide: every other one is named
    expect(w.labelEvery).toBe(2);
    expect(readFrom("2026-12-09", "quarterly")).toBe("2016-12-09");
    expect(windowDaysForCadence("quarterly")).toBe(730);
  });
});

describe("the stale mark, five working days after a quarter ends", () => {
  it("fires on the sixth working day", () => {
    // Jul–Sep 26 ends Wed 30 Sep: due by Wed 7 Oct, overdue on Thu 8 Oct
    expect(overduePeriod("quarterly", "2026-10-07")).toEqual({ from: "2026-04-01", to: "2026-06-30" });
    expect(overduePeriod("quarterly", "2026-10-08")).toEqual({ from: "2026-07-01", to: "2026-09-30" });
    expect(isStale("2026-06-12", "quarterly", "2026-10-07")).toBe(false);
    expect(isStale("2026-06-12", "quarterly", "2026-10-08")).toBe(true);
    // a reading anywhere in the quarter is enough
    expect(isStale("2026-07-01", "quarterly", "2026-10-08")).toBe(false);
  });
});

describe("the Date row (report 1)", () => {
  it("is drawn only where it adds to the Period row", () => {
    expect(CADENCES.filter(hasDateRow)).toEqual(["shiftly", "daily", "weekly"]);
  });
});
