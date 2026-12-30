// Moving a document to a new template (Ben, 2026-12-30): the columns held
// and put back, the words of a Word file, and the measurement's own run
// on a SharePoint that takes the new file's values over the document's.
import { describe, expect, it, vi } from "vitest";
import { writeZip } from "../../../shared/export/xlsx";
import { changedColumns, columnsToHold, holdColumns, putBack, renamedTerms } from "../docs/columnSnapshot";
import { paragraphsOf, readDocx, valuesInside } from "../docs/docxText";
import { SpField, splitAddWrites } from "../docs/model";

const field = (internal: string, type: string): SpField => ({ internal, title: internal, type, choices: [], isTaxonomy: type.startsWith("Taxonomy"), termSetId: "", required: false });
const FIELDS = [field("Title", "Text"), field("Area", "TaxonomyFieldTypeMulti"), field("Imp", "TaxonomyFieldType"), field("Owner", "UserMulti"), field("Review", "DateTime"), field("Flag", "Boolean"), field("Kinds", "MultiChoice"), field("Notes", "Note"), field("Link", "URL"), field("Ref", "Lookup")];
const T1 = { Label: "Ovens", TermGuid: "T-1", WssId: 4 };
const T2 = { Label: "Packing", TermGuid: "T-2", WssId: 5 };
const ITEM = { Title: "Crane", Area: [T1, T2], Imp: { ...T1, Label: "4" }, OwnerId: [7, 3], Review: "2027-03-01T14:00:00Z", Flag: true, Kinds: ["A", "B"], Notes: null, Link: { Url: "https://x.test/a", Description: "A" }, RefId: 9 };
const PEOPLE = new Map([["Owner", [{ email: "Ann@x.test", name: "Ann" }, { email: "bo@x.test", name: "Bo" }]]]);
const NAMES = new Map([["Area", new Map([["t-1", "Ovens"], ["t-2", "Packing"]])], ["Imp", new Map([["t-1", "Ovens"]])]]);

describe("the columns held while the content is replaced", () => {
  const held = holdColumns(ITEM, FIELDS, PEOPLE, NAMES);
  it("a term reworded, or people in another order, is no change", () => {
    const again = holdColumns({ ...ITEM, Area: [{ ...T2, Label: "Packing hall", WssId: 9 }, T1], OwnerId: [3, 7] }, FIELDS, PEOPLE, NAMES);
    expect(changedColumns(held, again)).toEqual([]);
  });
  it("names what changed, and an emptied column is one", () => {
    const after = holdColumns({ ...ITEM, Area: [T1], Review: null, Notes: "from the file" }, FIELDS, PEOPLE, NAMES);
    expect(changedColumns(held, after).map((c) => c.before.internal)).toEqual(["Area", "Review", "Notes"]);
    expect(changedColumns(held, after, ["Notes"]).map((c) => c.before.internal)).toEqual(["Area", "Review"]);
  });
  it("puts every type back in the shape SharePoint takes, and empties what was empty", () => {
    const blank = holdColumns({ Notes: "from the file" }, FIELDS, new Map(), NAMES);
    const { writes, cannot } = putBack(changedColumns(held, blank));
    expect(cannot).toEqual(["Ref"]);
    const { formValues, patch } = splitAddWrites(writes);
    expect(Object.fromEntries(formValues.map((f) => [f.FieldName, f.FieldValue]))).toEqual({
      Title: "Crane",
      Owner: '[{"Key":"i:0#.f|membership|ann@x.test"},{"Key":"i:0#.f|membership|bo@x.test"}]',
      Flag: "1",
      Kinds: ";#A;#B;#",
      Notes: "",
      Link: "https://x.test/a, A",
    });
    expect(patch.Area).toEqual([{ Value: "Ovens", TermGuid: "T-1", WssId: -1 }, { Value: "Packing", TermGuid: "T-2", WssId: -1 }]);
    expect(patch.Imp).toEqual({ Value: "Ovens", TermGuid: "T-1", WssId: -1 });
    expect(patch.Review).toMatch(/^2027-03-0[12]$/);
  });
  it("a term is written by its name, never the number SharePoint sends for it", () => {
    expect(held.get("Imp")?.shown).toBe("Ovens");
    const nameless = holdColumns(ITEM, FIELDS, PEOPLE, new Map());
    expect(putBack(changedColumns(nameless, holdColumns({ ...ITEM, Imp: T2 }, FIELDS, PEOPLE, NAMES))).cannot).toEqual(["Imp"]);
  });
  it("tells the same term under another name", () => {
    const wrong = holdColumns(ITEM, FIELDS, PEOPLE, new Map([...NAMES, ["Imp", new Map([["t-1", "4"]])]]));
    expect(changedColumns(held, wrong)).toEqual([]);
    expect(renamedTerms(held, wrong).map((c) => c.after.shown)).toEqual(["4"]);
    expect(renamedTerms(held, held)).toEqual([]);
  });
  it("holds the library's columns and Title, never who has it checked out", () => {
    const all = [...FIELDS, field("CheckoutUser", "User"), field("ID", "Counter"), field("Modified", "DateTime")];
    expect(columnsToHold(all, ["Owner", "CheckoutUser", "ID", "Modified"]).map((f) => f.internal)).toEqual(["Title", "Owner"]);
  });
  it("a person whose e-mail is unknown is said, never dropped", () => {
    const some = holdColumns(ITEM, FIELDS, new Map([["Owner", [{ email: "ann@x.test", name: "Ann" }]]]), NAMES);
    expect(putBack(changedColumns(some, holdColumns({ ...ITEM, OwnerId: [] }, FIELDS, new Map(), NAMES))).cannot).toEqual(["Owner"]);
  });
});

const docx = (body: string, extra = "") =>
  writeZip([
    { name: "word/document.xml", data: new TextEncoder().encode(`<w:document><w:body>${body}</w:body></w:document>`) },
    { name: "customXml/item1.xml", data: new TextEncoder().encode(extra) },
  ]);
const noInflate = async (d: Uint8Array) => d;

describe("what a Word file says", () => {
  it("joins the pieces of a paragraph; deleted text and field codes are not words", () => {
    expect(
      paragraphsOf(
        '<w:p><w:r><w:t xml:space="preserve">Lock </w:t></w:r><w:r><w:t>out &amp; tag</w:t></w:r></w:p><w:p></w:p><w:p><w:del><w:r><w:delText>old</w:delText></w:r></w:del><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:t>Step</w:t><w:tab/><w:t>1</w:t></w:r></w:p>'
      )
    ).toEqual(["Lock out & tag", "Step 1"]);
  });
  it("reads it out of the file, and refuses one that is not Word", async () => {
    expect((await readDocx(docx("<w:p><w:t>Hello</w:t></w:p>"), noInflate)).paragraphs).toEqual(["Hello"]);
    await expect(readDocx(writeZip([{ name: "a.xml", data: new Uint8Array([60]) }]), noInflate)).rejects.toThrow("not a Word document");
  });
});

const CARRIED = '<p:properties><documentManagement><Notes xmlns="n">the other\'s</Notes><Review xmlns="n" xsi:nil="true"/><Owner xmlns="n"><UserInfo><DisplayName></DisplayName></UserInfo></Owner><i0f xmlns="n"><Terms><TermInfo><TermName>Ovens</TermName><TermId>t-1</TermId></TermInfo></Terms></i0f></documentManagement></p:properties>';
describe("the values a Word file carries", () => {
  it("names the filled columns, counts the terms, and leaves the empty ones out", () => {
    expect(valuesInside(new Map([["customXml/item3.xml", CARRIED]]), ["Notes", "Review", "Owner"])).toEqual({ columns: ["Notes"], terms: 1 });
    // the column list Word keeps beside them is not values
    expect(valuesInside(new Map([["customXml/item1.xml", "<xsd:schema><Notes>x</Notes></xsd:schema>"]]), ["Notes"])).toEqual({ columns: [], terms: 0 });
  });
});

// ---- the run, on a SharePoint of its own ----------------------------------
const h = vi.hoisted(() => ({ item: {} as Record<string, unknown>, version: 0, history: 0, out: false, bytes: new Uint8Array() as Uint8Array, recycled: [] as string[], calls: [] as string[], theirs: new Uint8Array() as Uint8Array, stubborn: false }));
const good = (data: unknown = {}) => ({ ok: true, status: "", data });
vi.mock("../../../shared/export/xlsx", async (orig) => ({ ...(await orig<object>()), browserInflate: async (d: Uint8Array) => d }));
vi.mock("../docs/libraryFields", () => ({ loadLibraryFields: async () => ({ ok: true, status: "", fields: [field("Title", "Text"), field("Notes", "Note"), field("DMSVersion", "Text")] }) }));
vi.mock("../docs/data", () => ({ driveIdFor: async () => "d", presignedUrls: async (_s: string, _d: string, r: { uniqueId: string }) => ({ thumbUrl: `https://m.test/transform/thumbnail?u=${r.uniqueId}` }), renderListPage: async () => ({ rows: [], error: "" }) }));
vi.mock("../docs/publish", () => ({ publishReaderFacing: async () => (h.calls.push("publish"), good()) }));
vi.mock("../docs/versionStamp", () => ({
  checkInStamped: async (o: { words: string }) => {
    h.version++;
    h.history++;
    h.out = false;
    h.item.DMSVersion = `${h.version}.0 (${o.words})`;
    h.bytes = docx("<w:p><w:t>New words</w:t></w:p>", String(h.item.DMSVersion));
    h.calls.push("in");
    return { ...good(), stamp: "" };
  },
}));
vi.mock("../docs/sp", () => ({
  fetchFileByUid: async (_s: string, uid: string) => ({ url: `/L/${uid}.docx`, name: `${uid}.docx`, error: "" }),
  fetchListRoot: async () => good({ ServerRelativeUrl: "/L" }),
  fetchListRules: async () => good({ EnableModeration: true, EnableMinorVersions: true }),
  copyFileTo: async () => good(),
  fetchFileItemId: async () => good({ Id: 5, GUID: "g" }),
  checkOutFile: async () => ((h.out = true), h.calls.push("out"), good()),
  undoCheckOut: async () => good(),
  fetchVersionLabel: async () => `${h.version}.0`,
  fetchListItem: async () => good({ ...h.item }),
  fetchFileVersions: async () => good({ value: Array.from({ length: h.history }) }),
  connectorFileIdFor: (_s: string, u: string) => u,
  connectorGetFileContent: async (_s: string, id: string) => good(id === "/L/other.docx" ? h.theirs : h.bytes),
  connectorUpdateFile: async (_s: string, _i: string, bytes: Uint8Array) => {
    h.calls.push("replace");
    h.bytes = bytes;
    Object.assign(h.item, { Notes: "the other's", ContentTypeId: h.item.ContentTypeId });
    return good();
  },
  fetchFileInfo: async () => good({ Length: h.bytes.length }),
  validateUpdateListItem: async (_s: string, _l: string, _i: number, v: { FieldName: string; FieldValue: string }[]) => {
    h.calls.push(h.out ? "write held" : "write LOOSE");
    if (!h.stubborn) for (const f of v) h.item[f.FieldName] = f.FieldValue;
    return good({ value: [] });
  },
  connectorPatchItem: async () => good(),
  connectorCreateFileBinary: async () => good(),
  siteRelativePath: (_s: string, u: string) => u,
  fetchFileUid: async (_s: string, u: string) => u,
  recycleFile: async (_s: string, u: string) => (h.recycled.push(u), good()),
}));

const runIt = async (stubborn: boolean, carries = CARRIED) => {
  Object.assign(h, { item: { Title: "Crane", Notes: "ours", ContentTypeId: "0x1" }, version: 0, history: 0, recycled: [], calls: [], theirs: docx("<w:p><w:t>New words</w:t></w:p>", carries), stubborn });
  const { runTemplateProbe } = await import("../docs/templateProbe");
  const lib = (listId: string, libType: string) => ({ listId, libType, name: listId, config: { title: "", columns: ["Title", "Notes", "DMSVersion"].map((internal) => ({ internal, role: internal === "DMSVersion" ? "dmsVersion" : "" })) } }) as never;
  const steps: { name: string; ok: boolean; detail: string }[] = [];
  const r = await runTemplateProbe({ site: "https://x.test/sites/d", doc: { uniqueId: "doc", lib: lib("L", "standard") }, other: { uniqueId: "other", lib: lib("L", "standard") }, holding: lib("H", "ingestion") }, (s) => steps.push(s));
  return { r, steps, of: (n: string) => steps.find((s) => s.name === n) };
};

describe("the measurement", () => {
  it("says what the file changed, puts it back held, and makes one version", async () => {
    const { r, steps, of } = await runIt(false);
    expect(steps.filter((s) => !s.ok)).toEqual([]);
    expect(of("Values the other file carries")?.detail).toBe("Notes; 1 term");
    expect(of("Columns the new file changed")?.detail).toBe("1. Notes: “ours” became “the other's”");
    expect(of("Check in and publish")?.detail).toBe("from 1.0 to 2.0, one new version");
    expect(of("The number inside the file")?.detail).toContain("customXml/item1.xml");
    expect(h.calls).toEqual(["out", "in", "publish", "out", "replace", "write held", "in", "publish"]);
    expect(r.waiting).toContain("/transform/pdf");
    expect(r.after).toContain("/transform/pdf");
    // nothing is removed until it is asked for; then both, and no original
    expect(h.recycled).toEqual([]);
    expect(await r.remove()).toBe("");
    expect(h.recycled).toHaveLength(2);
    expect(h.recycled.every((u) => u.includes("LeanBoard template test"))).toBe(true);
  });
  it("a blank second file is said to prove nothing about people, dates and terms", async () => {
    const { of } = await runIt(false, "");
    expect(of("Values the other file carries")).toMatchObject({ ok: false });
  });
  it("a column that will not go back is a failure, in words", async () => {
    const { of } = await runIt(true);
    expect(of("Put them back")).toMatchObject({ ok: false });
    expect(of("Put them back")?.detail).toContain("still wrong: Notes");
  });
});
