// The Filters pane's date boxes (issue review 2026-12-02, issue 3) and
// the Modified filter's custom range (its observed item O1).
import { describe, expect, it } from "vitest";
import { dateBoxReady, dateRangeToApply, modifiedRangeToApply } from "../docs/filterModel";

const box = (value: string, partial = false) => ({ value, partial });

describe("a date box is ready to filter by", () => {
  it("when it is empty, or holds a date whose year has four digits", () => {
    expect(dateBoxReady(box(""))).toBe(true);
    expect(dateBoxReady(box("2026-01-01"))).toBe(true);
    expect(dateBoxReady(box("1999-12-31"))).toBe(true);
  });
  it("but not at the first digits of a year — the reported fault: 01/01/0002", () => {
    expect(dateBoxReady(box("0002-01-01"))).toBe(false);
    expect(dateBoxReady(box("0020-01-01"))).toBe(false);
    expect(dateBoxReady(box("0202-01-01"))).toBe(false);
  });
  it("nor while some of its parts are still blank, though its value reads empty", () => {
    expect(dateBoxReady(box("", true))).toBe(false);
  });
  it("nor with a year of five digits or more", () => {
    expect(dateBoxReady(box("20260-01-01"))).toBe(false);
  });
});

describe("the range a change applies", () => {
  it("typing 01/01/2026 filters once, at the last digit", () => {
    const steps = ["0002-01-01", "0020-01-01", "0202-01-01", "2026-01-01"];
    const applied = steps.map((v) => dateRangeToApply(box(v), box(""), null));
    expect(applied).toEqual([null, null, null, { from: "2026-01-01", to: "" }]);
  });
  it("the last good filter holds while a new date is typed over it", () => {
    const current = { from: "2026-01-01", to: "" };
    expect(dateRangeToApply(box("0002-03-01"), box(""), current)).toBeNull();
    expect(dateRangeToApply(box("", true), box(""), current)).toBeNull();
    expect(dateRangeToApply(box("2027-03-01"), box(""), current)).toEqual({ from: "2027-03-01", to: "" });
  });
  it("a box truly emptied opens that end at once", () => {
    expect(dateRangeToApply(box(""), box("2026-06-30"), { from: "2026-01-01", to: "2026-06-30" })).toEqual({ from: "", to: "2026-06-30" });
    expect(dateRangeToApply(box(""), box(""), { from: "2026-01-01", to: "" })).toEqual({ from: "", to: "" });
  });
  it("one box mid-typing holds the other's change too", () => {
    expect(dateRangeToApply(box("2026-01-01"), box("0002-06-30"), null)).toBeNull();
  });
  it("nothing changed asks for nothing", () => {
    expect(dateRangeToApply(box("2026-01-01"), box(""), { from: "2026-01-01", to: "" })).toBeNull();
    expect(dateRangeToApply(box(""), box(""), null)).toBeNull();
  });
});

describe("the Modified filter's custom range", () => {
  it("is kept when applied — it was stored and blanked in one click until 2026-12-06", () => {
    expect(modifiedRangeToApply("2026-10-01", "2026-10-15")).toEqual({ modifiedDays: 0, modifiedFrom: "2026-10-01", modifiedTo: "2026-10-15" });
  });
  it("takes either end open", () => {
    expect(modifiedRangeToApply("2026-10-01", "")).toEqual({ modifiedDays: 0, modifiedFrom: "2026-10-01", modifiedTo: "" });
    expect(modifiedRangeToApply("", "2026-10-15")).toEqual({ modifiedDays: 0, modifiedFrom: "", modifiedTo: "2026-10-15" });
  });
  it("is nothing with both boxes empty", () => {
    expect(modifiedRangeToApply("", "")).toBeNull();
  });
});
