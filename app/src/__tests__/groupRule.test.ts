import { describe, expect, it } from "vitest";
import { LOCKED_HOVER, LOCKED_REFUSAL, PAIRED_NOTE, UNPAIRED_NOTE, mayLeavePool, poolBox } from "../docs/groupRule";

// Issue review 2026-12-17, issue 14: a document controller is always an
// owner/approver, and the Owner/approver box says so by being locked.

describe("a person's Owner/approver box", () => {
  it("is ticked and locked for a controller", () => {
    expect(poolBox(true, true)).toEqual({ ticked: true, locked: true, note: "" });
  });
  it("is unticked, free and said to be wrong for a controller left outside the owners group", () => {
    expect(poolBox(true, false)).toEqual({ ticked: false, locked: false, note: UNPAIRED_NOTE });
  });
  it("is an ordinary box for anyone else", () => {
    expect(poolBox(false, true)).toEqual({ ticked: true, locked: false, note: "" });
    expect(poolBox(false, false)).toEqual({ ticked: false, locked: false, note: "" });
  });
});

describe("leaving the owners group", () => {
  it("is refused while the person is a controller, and free otherwise", () => {
    expect(mayLeavePool(true)).toBe(false);
    expect(mayLeavePool(false)).toBe(true);
  });
  it("is refused in words that name the way out, in both places", () => {
    expect(LOCKED_HOVER).toContain("Untick Controller first");
    expect(LOCKED_REFUSAL).toContain("Remove them from Document controllers first");
    expect(PAIRED_NOTE).toBe("Also an owner/approver, as every controller is.");
  });
});
