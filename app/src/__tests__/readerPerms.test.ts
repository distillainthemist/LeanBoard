import { describe, expect, it } from "vitest";
import { mayEditRecordProps, readerPerms } from "../docs/readerPerms";
import docsScreen from "../docs/docsScreen.ts?raw";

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

// Issue review 2026-12-24, issue 8: records filed under the wrong area
// could not be corrected. Ben: controllers, and the record's owner too.
describe("who may edit a record's properties", () => {
  it("a controller always; the owner only where SharePoint lets them edit the library", () => {
    expect(mayEditRecordProps({ isAdmin: true, isOwner: false, spEdit: false })).toBe(true);
    expect(mayEditRecordProps({ isAdmin: false, isOwner: true, spEdit: true })).toBe(true);
    // a general user has Read on a records library: no entry that ends in a refusal
    expect(mayEditRecordProps({ isAdmin: false, isOwner: true, spEdit: false })).toBe(false);
    expect(mayEditRecordProps({ isAdmin: false, isOwner: false, spEdit: true })).toBe(false);
  });
  it("the screen asks that rule for a record, through the gates that follow View as", () => {
    expect(docsScreen).toContain('if (lib.libType === "record") {\n        const g = lifecycleGatesFor(row);\n        return mayEditRecordProps({ isAdmin: g.isAdmin, isOwner: g.isOwner, spEdit: permsOf(row.listId.toLowerCase())?.edit ?? false });');
  });
  it("an edit on a record publishes, as a new record lands published", () => {
    expect(landsPublished("record")).toBe(true);
    expect(docsScreen).toContain("publishes: (stage) => landsPublished(lib.libType) || ");
  });
  it("bulk change takes a records library, and renaming a record stays as it was", () => {
    expect(docsScreen).toContain('viewLibs().filter((l) => l.libType === "standard" || l.libType === "working" || l.libType === "record")');
    const rename = /const canRenameRow = [\s\S]*?;\n/.exec(docsScreen)?.[0] ?? "";
    expect(rename).not.toBe("");
    expect(rename).not.toContain('"record"');
  });
});
