// A step that must answer in time (inTime.ts) — the access diagnostic
// always finishes (issue review 2026-11-29, O3).

import { describe, expect, it } from "vitest";
import { inTime } from "../inTime";

describe("a step with a deadline", () => {
  it("passes an answer through, and a refusal as an Error", async () => {
    expect(await inTime(Promise.resolve(7), 1000)).toBe(7);
    await expect(inTime(Promise.reject("refused"), 1000)).rejects.toThrow("refused");
  });

  it("says so when no answer comes, and the run can go on", async () => {
    const never = new Promise<number>(() => undefined);
    await expect(inTime(never, 20)).rejects.toThrow("no answer in 0 seconds");
    await expect(inTime(never, 1200)).rejects.toThrow("no answer in 1 seconds");
  });
});
