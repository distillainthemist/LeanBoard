// A date box takes a four-digit year (issue review 2026-12-02, issue 3;
// the test walk of 2026-12-06).
import { describe, expect, it } from "vitest";
import { dateYearLimit } from "../../../shared/ui/dateYear";

describe("the year limit of a date box", () => {
  it("is the last day of year 9999 for a date box", () => {
    expect(dateYearLimit("date")).toBe("9999-12-31");
  });
  it("carries a time for a date-and-time box", () => {
    expect(dateYearLimit("datetime-local")).toBe("9999-12-31T23:59");
  });
  it("leaves every other box alone", () => {
    for (const t of ["text", "number", "month", "time", ""]) expect(dateYearLimit(t)).toBeNull();
  });
});
