// The one address rule (shared/sp/address.ts) and the judging of the
// Settings measure that holds the app to it (2026-12-06).

import { describe, expect, it } from "vitest";
import { spAddr } from "../../../shared/sp/address";
import { AWKWARD, AWKWARD_COMMENT, decodedOnceMore, nameVerdict, summariseOutcomes, uploadVerdict } from "../docs/addressMeasure";
import { buildBrowseUri } from "../docs/rows";

describe("spAddr — text made safe in a SharePoint address", () => {
  it("doubles apostrophes, then codes every character that means something in an address", () => {
    const out = spAddr("/sites/Dev/Lib/it's #1 50%2B R&D + é?.docx");
    expect(out).toBe("%2Fsites%2FDev%2FLib%2Fit''s%20%231%2050%252B%20R%26D%20%2B%20%C3%A9%3F.docx");
    // one decoding gives back the quoted value, exactly
    expect(decodeURIComponent(out)).toBe("/sites/Dev/Lib/it''s #1 50%2B R&D + é?.docx");
  });

  it("leaves no # ? & or bare % for an address to trip on", () => {
    const out = spAddr(AWKWARD_COMMENT);
    expect(out).not.toMatch(/[#?&]/);
    expect(out).not.toMatch(/%(?![0-9A-F]{2})/);
  });

  it("the reported reason: a material number after a #", () => {
    expect(spAddr("spring washers #21306853")).toBe("spring%20washers%20%2321306853");
  });

  it("a plain name is still itself once decoded", () => {
    expect(decodeURIComponent(spAddr("Bag Filter Procedure.docx"))).toBe("Bag Filter Procedure.docx");
    expect(spAddr("plain.docx")).toBe("plain.docx");
  });

  it("a typed search word in the browse address goes through the rule", () => {
    const uri = buildBrowseUri("0000", 50, { nameWords: ["R&D", "#2", "it's"] });
    expect(uri).toContain("substringof('R%26D',FileLeafRef)");
    expect(uri).toContain("substringof('%232',Title)");
    expect(uri).toContain("substringof('it''s',FileLeafRef)");
    expect(uri).not.toContain("#");
  });
});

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

describe("judging a name", () => {
  it("passes only the exact name", () => {
    expect(nameVerdict("create #2.txt", "create", ["create #2.txt", "plain.txt"])).toEqual({
      ok: true,
      detail: "arrived as typed",
    });
  });

  it("says what arrived when the name was changed on the way", () => {
    const v = nameVerdict("create #2 100%2B.txt", "create", ["create #2 100+.txt"]);
    expect(v.ok).toBe(false);
    expect(v.detail).toContain("create #2 100+.txt");
  });

  it("does not credit one attempt with another's file", () => {
    const v = nameVerdict("copy #2.txt", "copy", ["copy-old #2.txt"]);
    expect(v).toEqual({ ok: false, detail: "accepted, but nothing by that name was made" });
  });
});

describe("the upload's verdict", () => {
  const wanted = `upload ${AWKWARD}.bin`;

  it("a name decoded once more is what the connector left on 2026-12-06", () => {
    expect(decodedOnceMore(wanted)).toBe("upload #2 100+ R&D + it's café.bin");
    // a percent that is not followed by two hex digits is left alone
    expect(decodedOnceMore("50% off")).toBe("50% off");
  });

  it("the known limit is told as one, and is not a fault", () => {
    const v = uploadVerdict(wanted, "upload", ["upload #2 100+ R&D + it's café.bin"]);
    expect(v.ok).toBe(true);
    expect(v.known).toBe(true);
    expect(v.detail).toContain("known limit");
  });

  it("a name that arrives whole says the limit is gone", () => {
    expect(uploadVerdict(wanted, "upload", [wanted])).toMatchObject({ ok: true, known: false });
  });

  it("anything else spoiled is a fault", () => {
    const v = uploadVerdict(wanted, "upload", ["upload .bin"]);
    expect(v.ok).toBe(false);
    expect(v.known).toBe(false);
    expect(v.detail).toContain("upload .bin");
  });
});

describe("the summary line", () => {
  it("lists the roads in the order run", () => {
    expect(
      summariseOutcomes([
        { road: "create", ok: true },
        { road: "open", ok: false },
        { road: "comment", ok: true },
      ])
    ).toBe("create✓ open✗ comment✓");
  });

  it("is empty for no outcomes", () => {
    expect(summariseOutcomes([])).toBe("");
  });
});
