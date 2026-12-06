// The candidate address rules of the 2026-12-06 measuring step: what
// each one sends, and how a result is judged and summarised.

import { describe, expect, it } from "vitest";
import {
  ADDRESS_RULES,
  AWKWARD,
  AWKWARD_COMMENT,
  nameVerdict,
  ruleByKey,
  summariseOutcomes,
} from "../docs/addressRules";

describe("the awkward text", () => {
  it("holds every character under test, and no ? in the name", () => {
    for (const c of ["#", "%", "&", "+", "'", "é", " "]) expect(AWKWARD).toContain(c);
    expect(AWKWARD).not.toContain("?");
    expect(AWKWARD_COMMENT).toContain("?");
  });

  it("holds a percent followed by two hex digits, to show a second decoding", () => {
    expect(AWKWARD).toMatch(/%[0-9A-F]{2}/);
  });
});

describe("the candidate rules", () => {
  it("today's rule doubles apostrophes and nothing else", () => {
    expect(ruleByKey("today").make("it's #1?")).toBe("it''s #1?");
  });

  it("candidate 1 codes every awkward character and keeps the doubled apostrophe", () => {
    const out = ruleByKey("1").make("/a b/it's #1 50%2B R&D + é?");
    expect(out).toBe("%2Fa%20b%2Fit''s%20%231%2050%252B%20R%26D%20%2B%20%C3%A9%3F");
    expect(decodeURIComponent(out)).toBe("/a b/it''s #1 50%2B R&D + é?");
  });

  it("candidate 1b is candidate 1 with the slashes of a path kept", () => {
    expect(ruleByKey("1b").make("/a b/c#d")).toBe("/a%20b/c%23d");
  });

  it("candidate 2 codes only the percent, the hash and the question mark", () => {
    expect(ruleByKey("2").make("it's #1 50%2B R&D + é?")).toBe("it''s %231 50%252B R&D + é%3F");
  });

  it("no candidate leaves a # or a ? in the address; today's rule does", () => {
    for (const r of ADDRESS_RULES) {
      const out = r.make(AWKWARD_COMMENT);
      expect(/[#?]/.test(out)).toBe(r.key === "today");
    }
  });

  it("an unknown rule is a fault, not a silent pass", () => {
    expect(() => ruleByKey("9")).toThrow();
  });
});

describe("judging a name", () => {
  it("passes only the exact name", () => {
    expect(nameVerdict("add-1 #2.txt", "add-1", ["add-1 #2.txt", "plain.txt"])).toEqual({
      ok: true,
      detail: "arrived as typed",
    });
  });

  it("says what arrived when the name was changed on the way", () => {
    const v = nameVerdict("add-1 #2 100%2B.txt", "add-1", ["add-1 #2 100+.txt"]);
    expect(v.ok).toBe(false);
    expect(v.detail).toContain("add-1 #2 100+.txt");
  });

  it("does not credit one attempt with another's file", () => {
    const v = nameVerdict("copy-1 #2.txt", "copy-1", ["copy-1b #2.txt"]);
    expect(v).toEqual({ ok: false, detail: "accepted, but nothing by that name was made" });
  });
});

describe("the summary line", () => {
  it("groups by road in the order run", () => {
    expect(
      summariseOutcomes([
        { road: "add", rule: "today", ok: false },
        { road: "add", rule: "1", ok: true },
        { road: "open", rule: "today", ok: false },
        { road: "add", rule: "2", ok: false },
        { road: "open", rule: "1b", ok: true },
      ])
    ).toBe("add today✗ 1✓ 2✗ | open today✗ 1b✓");
  });

  it("is empty for no outcomes", () => {
    expect(summariseOutcomes([])).toBe("");
  });
});
