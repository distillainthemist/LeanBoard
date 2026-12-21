// Edit properties clears a field the person emptied (issue review
// 2026-12-21, issue 4). Until then it never wrote an empty field.

import { describe, expect, it } from "vitest";
import { clearedFields, FieldAtSave, hadValue } from "../docs/clearFields";
import { splitAddWrites } from "../docs/model";

const f = (over: Partial<FieldAtSave>): FieldAtSave => ({ internal: "MOSArea", kind: "taxonomy", required: false, empty: true, hadValue: true, seenFilled: true, ...over });

describe("which emptied fields a save clears", () => {
  it("clears a field that had a value and was emptied in this sitting", () => {
    expect(clearedFields([f({})])).toEqual([{ internal: "MOSArea", kind: "taxonomy", clear: true }]);
  });
  it("leaves a field whose saved value never arrived: Save pressed before the terms loaded", () => {
    expect(clearedFields([f({ seenFilled: false })])).toEqual([]);
  });
  it("leaves a field that was blank to begin with, and one that still holds a value", () => {
    expect(clearedFields([f({ hadValue: false })])).toEqual([]);
    expect(clearedFields([f({ empty: false })])).toEqual([]);
  });
  it("never clears a required field, the document id or Importance", () => {
    expect(clearedFields([f({ required: true })])).toEqual([]);
    expect(clearedFields([f({ managed: true })])).toEqual([]);
  });
  it("clears every kind: the last tag, a person, a date, a line of text", () => {
    const got = clearedFields([f({ internal: "Tags", multi: true }), f({ internal: "Reviewers", kind: "person" }), f({ internal: "Due", kind: "date" }), f({ internal: "Note", kind: "text" })]);
    expect(got.map((g) => g.internal)).toEqual(["Tags", "Reviewers", "Due", "Note"]);
    expect(got[0]).toEqual({ internal: "Tags", kind: "taxonomy", clear: true, multi: true });
  });
});

describe("a field's saved value", () => {
  it("is any of the forms the form is prefilled with", () => {
    expect(hadValue(undefined)).toBe(false);
    expect(hadValue({})).toBe(false);
    expect(hadValue({ text: "  " })).toBe(false);
    expect(hadValue({ text: "x" })).toBe(true);
    expect(hadValue({ people: [{ email: "a@b" }] })).toBe(true);
    expect(hadValue({ term: { termId: "t1" } })).toBe(true);
    expect(hadValue({ term: { termId: "" } })).toBe(false);
    expect(hadValue({ terms: [{ termId: "t1" }] })).toBe(true);
  });
});

describe("a clear, as it is written to SharePoint", () => {
  it("is a blank for a term, a text and a choice, an empty list for a person and null for a date", () => {
    const w = splitAddWrites(clearedFields([f({}), f({ internal: "Reviewers", kind: "person" }), f({ internal: "Due", kind: "date" }), f({ internal: "Note", kind: "text" })]));
    expect(w.formValues).toEqual([
      { FieldName: "MOSArea", FieldValue: "" },
      { FieldName: "Reviewers", FieldValue: "[]" },
      { FieldName: "Note", FieldValue: "" },
    ]);
    expect(w.patch).toEqual({ Due: null });
  });
});
