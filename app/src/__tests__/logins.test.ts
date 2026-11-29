// The login SharePoint knows a person by (logins.ts) — issue review
// 2026-11-29, O4: a person is written by sign-in name, not mail address.

import { beforeEach, describe, expect, it } from "vitest";
import { setIdentity } from "../identity";
import { claimAddresses, loginFor, noteLogin, resetLogins, rewriteClaims, unknownAddresses } from "../logins";

const people = (...a: string[]) => JSON.stringify(a.map((e) => ({ Key: `i:0#.f|membership|${e}` })));

beforeEach(() => {
  resetLogins();
  setIdentity("");
});

describe("a person's login", () => {
  it("is their address until the directory says otherwise", () => {
    expect(loginFor(" Kim.Lowe@Example.com ")).toBe("kim.lowe@example.com");
    noteLogin("Morgan.Short@example.com", "MShort@example.com");
    expect(loginFor("morgan.short@example.com")).toBe("mshort@example.com");
    // asked, and the directory knows nobody: the address goes as it is
    noteLogin("ghost@example.com", "");
    expect(loginFor("ghost@example.com")).toBe("ghost@example.com");
  });

  it("the signed-in person's own needs no lookup", () => {
    setIdentity("mshort@example.com", ["morgan.short@example.com"]);
    expect(loginFor("Morgan.Short@example.com")).toBe("mshort@example.com");
    expect(unknownAddresses(["morgan.short@example.com", "kim.lowe@example.com"])).toEqual(["kim.lowe@example.com"]);
  });

  it("each address is asked about once", () => {
    expect(unknownAddresses(["A@x.com", "a@x.com", "", "b@x.com"])).toEqual(["a@x.com", "b@x.com"]);
    noteLogin("a@x.com", "a@x.com");
    noteLogin("b@x.com", "");
    expect(unknownAddresses(["a@x.com", "b@x.com", "c@x.com"])).toEqual(["c@x.com"]);
  });
});

describe("a write that names people", () => {
  it("finds every address a field value names", () => {
    expect(claimAddresses([people("Morgan.Short@example.com", "kim.lowe@example.com"), "plain text", "i:0#.f|membership|solo@example.com"])).toEqual(["morgan.short@example.com", "kim.lowe@example.com", "solo@example.com"]);
    expect(claimAddresses(["[]", ""])).toEqual([]);
  });

  it("names each by sign-in name, and leaves everything else as it was", () => {
    noteLogin("morgan.short@example.com", "mshort@example.com");
    expect(rewriteClaims(people("morgan.short@example.com", "kim.lowe@example.com"))).toBe(people("mshort@example.com", "kim.lowe@example.com"));
    expect(rewriteClaims("i:0#.f|membership|Morgan.Short@example.com")).toBe("i:0#.f|membership|mshort@example.com");
    expect(rewriteClaims("[]")).toBe("[]");
    expect(rewriteClaims("Procedure")).toBe("Procedure");
    // the value is still the JSON it was
    expect(JSON.parse(rewriteClaims(people("morgan.short@example.com")))).toEqual([{ Key: "i:0#.f|membership|mshort@example.com" }]);
  });
});
