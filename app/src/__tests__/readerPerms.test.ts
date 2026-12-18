import { describe, expect, it } from "vitest";
import { readerPerms } from "../docs/readerPerms";

// Issue review 2026-12-17, issue 11: "View as user" in Documents shows a
// reader's rights on each kind of library.
const all = { add: true, edit: true, remove: true, open: true, viewVersions: true };

describe("a reader's rights on a library", () => {
  it("are read-only on standards, records and templates, keeping what a reader has", () => {
    for (const kind of ["standard", "record", "template", "ingestion", ""]) {
      expect(readerPerms(all, kind)).toEqual({ add: false, edit: false, remove: false, open: true, viewVersions: true });
    }
  });
  it("are the person's own on a working or revision library, where a general user may write", () => {
    expect(readerPerms(all, "working")).toBe(all);
    expect(readerPerms(all, "revision")).toBe(all);
  });
  it("never add a right the person does not hold", () => {
    const less = { add: false, edit: false, remove: false, open: false, viewVersions: false };
    expect(readerPerms(less, "standard")).toEqual(less);
    expect(readerPerms(less, "working")).toBe(less);
  });
});
