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

// Issue review 2026-12-17, issue 12: a record can be added from the
// register, and lands published.
import { addRidesSharePoint, landsPublished } from "../docs/readerPerms";

describe("adding a document, by the kind of library", () => {
  it("working, revision and records libraries are offered to whoever SharePoint lets add", () => {
    expect(addRidesSharePoint("working")).toBe(true);
    expect(addRidesSharePoint("revision")).toBe(true);
    expect(addRidesSharePoint("record")).toBe(true);
  });
  it("a standards library is not decided by that alone, and templates and ingestion are never offered", () => {
    for (const kind of ["standard", "template", "ingestion", ""]) expect(addRidesSharePoint(kind)).toBe(false);
  });
  it("only a record lands published; everything else lands a draft", () => {
    expect(landsPublished("record")).toBe(true);
    for (const kind of ["standard", "working", "revision", "template", "ingestion", ""]) expect(landsPublished(kind)).toBe(false);
  });
});
