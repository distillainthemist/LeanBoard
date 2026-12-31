// DMS Version and Title, written before every check-in (Ben,
// 2026-12-30): the rules, the one road, and that nothing goes round it.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ControlDoc, controlHealth, isStamped, suggestRoles } from "../docs/model";
import { nextVersion, stampDiffers, stampText, titleOf, typedWords } from "../docs/versionStampModel";

const h = vi.hoisted(() => ({
  calls: [] as string[],
  writes: [] as { FieldName: string; FieldValue: string }[][],
  label: "3.1",
  refuse: "" as string,
  libType: "standard",
  column: true,
  told: 0,
  minors: true,
  moderated: true,
}));

vi.mock("../docs/docsStore", () => ({
  docsConfig: async () => ({
    libraries: [{ listId: "L1", libType: h.libType, config: { columns: h.column ? [{ internal: "DMSVersion", role: "dmsVersion" }] : [] } }],
  }),
}));
vi.mock("../prompts", () => ({ promptConfirm: async () => ((h.told += 1), true) }));
vi.mock("../docs/sp", () => ({
  fetchFileStamp: async () => ({ label: h.label, name: "Crane.SOP v2.docx", error: "" }),
  fetchListRules: async () => ({ ok: true, status: "", data: { EnableVersioning: true, EnableMinorVersions: h.minors, EnableModeration: h.moderated } }),
  validateUpdateListItem: async (_s: string, _l: string, _i: number, values: { FieldName: string; FieldValue: string }[]) => {
    h.calls.push("write");
    h.writes.push(values);
    const bad = values.find((v) => v.FieldName === h.refuse);
    return { ok: true, status: "", data: { value: bad ? [{ FieldName: bad.FieldName, HasException: true, ErrorMessage: "No." }] : [] } };
  },
  checkInFile: async (_s: string, _u: string, comment: string, major: boolean) => {
    h.calls.push(`in:${comment}:${major}`);
    return { ok: true, status: "", data: null };
  },
}));

const checkInStamped: typeof import("../docs/versionStamp").checkInStamped = async (o) => (await import("../docs/versionStamp")).checkInStamped(o);

const target = { site: "https://x.test/sites/d", listId: "l1", itemId: 7, serverUrl: "/sites/d/L/Crane.SOP v2.docx", comment: "Approved by Ann — Annual review", words: "Annual review" };

describe("the number a check-in will record", () => {
  it("reads the number the file has in its holder's hands", () => {
    expect(nextVersion("3.1", true, false)).toBe("3.1");
    expect(nextVersion("3.1", true, true)).toBe("4.0");
    expect(nextVersion("0.2", true, false)).toBe("0.2");
    expect(nextVersion("0.2", true, true)).toBe("1.0");
  });
  it("takes X.0 as the version before the check-out: no minor check-in records it", () => {
    expect(nextVersion("3.0", true, false)).toBe("3.1");
    expect(nextVersion("3.0", true, true)).toBe("4.0");
  });
  it("a library of major versions only, and a number that cannot be read", () => {
    expect(nextVersion("4.0", false, false)).toBe("4.0");
    // measured on dev, 2026-12-30: 1.0 held and checked in as 1.0, then
    // 2.0 while checked out again
    expect(nextVersion("1.0", false, false)).toBe("1.0");
    expect(nextVersion("2.0", false, false)).toBe("2.0");
    expect(nextVersion("", true, true)).toBe("");
  });
});

describe("what is written", () => {
  it("the number alone, or with the words typed", () => {
    expect(stampText("3.0", "")).toBe("3.0");
    expect(stampText("3.0", " Annual\nreview ")).toBe("3.0 (Annual review)");
  });
  it("never more than the column holds", () => {
    const t = stampText("12.10", "word ".repeat(100));
    expect(t.length).toBeLessThanOrEqual(255);
    expect(t.endsWith("…)")).toBe(true);
    expect(stampText("3.0", "x".repeat(249))).toHaveLength(255);
  });
  it("Title is the name without its extension", () => {
    expect(titleOf("Crane.SOP v2.docx")).toBe("Crane.SOP v2");
    expect(titleOf("README")).toBe("README");
    expect(titleOf(`${"a".repeat(300)}.docx`)).toHaveLength(255);
  });
  it("words of the app's own are not words typed", () => {
    expect(typedWords("Properties updated", "Properties updated")).toBe("");
    expect(typedWords(" New owner ", "Properties updated")).toBe("New owner");
  });
});

describe("the check-in", () => {
  beforeEach(() => {
    Object.assign(h, { calls: [], writes: [], label: "3.1", refuse: "", libType: "standard", column: true, told: 0, minors: true, moderated: true });
  });
  it("writes both, then checks in with the whole comment", async () => {
    const r = await checkInStamped({ ...target, major: true });
    expect(r).toMatchObject({ ok: true, stamp: "" });
    expect(h.calls).toEqual(["write", "in:Approved by Ann — Annual review:true"]);
    expect(h.writes[0]).toEqual([
      { FieldName: "Title", FieldValue: "Crane.SOP v2" },
      { FieldName: "DMSVersion", FieldValue: "4.0 (Annual review)" },
    ]);
  });
  it("a refused column stops neither the other nor the check-in, and is said", async () => {
    h.refuse = "DMSVersion";
    const r = await checkInStamped({ ...target, major: false, quiet: true });
    expect(r.ok).toBe(true);
    expect(r.stamp).toContain("DMSVersion");
    expect(h.calls).toEqual(["write", "write", "write", "in:Approved by Ann — Annual review:false"]);
    expect(h.told).toBe(0);
    await checkInStamped({ ...target, major: false });
    await vi.waitFor(() => expect(h.told).toBe(1));
  });
  it("Title alone where the library has no such column; nothing in an ingestion library", async () => {
    h.column = false;
    await checkInStamped({ ...target, major: false });
    expect(h.writes).toEqual([[{ FieldName: "Title", FieldValue: "Crane.SOP v2" }]]);
    h.libType = "ingestion";
    h.calls = [];
    await checkInStamped({ ...target, major: false });
    expect(h.calls).toEqual(["in:Approved by Ann — Annual review:false"]);
  });
  it("a version published straight after is a major one, where a minor would be a draft", async () => {
    // each library's rules are asked once: a site of its own for each
    const land = async (site: string, over: Partial<typeof h>, publishes: boolean) => {
      Object.assign(h, { minors: true, moderated: true, writes: [], calls: [], label: "2.1" }, over);
      await checkInStamped({ ...target, site, words: "Clearer name", major: false, publishes });
      return [h.writes[0][1].FieldValue, h.calls[h.calls.length - 1].split(":").pop()];
    };
    // Ben's rename: 2.0 published, stamped 2.1, and SharePoint made 3.0
    expect(await land("https://a.test", {}, true)).toEqual(["3.0 (Clearer name)", "true"]);
    expect(await land("https://b.test", {}, false)).toEqual(["2.1 (Clearer name)", "false"]);
    expect(await land("https://c.test", { moderated: false }, true)).toEqual(["2.1 (Clearer name)", "false"]);
    expect(await land("https://d.test", { minors: false, label: "3.0" }, true)).toEqual(["3.0 (Clearer name)", "false"]);
  });
  it("every step that publishes says so at its check-in", () => {
    const files = import.meta.glob("../docs/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const silent = Object.entries(files)
      .filter(([, text]) => /\bcheckInStamped\(/.test(text) && /\b(publishReaderFacing|publishForReaders)\(/.test(text) && !/\bpublishes[:,] /.test(text))
      .map(([f]) => f.split("/").pop());
    // a new record is checked in as a major version already
    expect(silent).toEqual(["addDocument.ts"]);
  });
  it("one place asks whether a library holds versions back: a refusal there is never \"no\"", () => {
    const files = import.meta.glob("../docs/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const readers = Object.entries(files)
      .filter(([p, text]) => !/[pP]robe\.ts$/.test(p) && /\.EnableModeration\b/.test(text))
      .map(([f]) => f.split("/").pop());
    // publishDoc stops when the read is refused, before it changes
    // anything; Settings only words it, and only when it was read
    expect(readers.sort()).toEqual(["settingsTab.ts", "templateRun.ts", "versionStamp.ts"]);
  });
  it("is the only check-in there is", () => {
    const files = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const callers = Object.entries(files)
      .filter(([p, text]) => !p.includes("__tests__") && !/[pP]robe\.ts$/.test(p) && !/\/sp\.ts$/.test(p) && /\bcheckInFile\(/.test(text))
      .map(([p, text]) => `${p.split("/").pop()}:${(text.match(/\bcheckInFile\(/g) ?? []).length}`)
      .sort();
    // ingestionScreen's one is an edit inside the ingestion library
    expect(callers).toEqual(["ingestionScreen.ts:1", "versionStamp.ts:1"]);
  });
});

describe("a stamp that is not the version", () => {
  it("compares the number, and leaves one never stamped alone", () => {
    expect(stampDiffers("3.0 (Annual review)", "3.0")).toBe(false);
    expect(stampDiffers("3.0", "3.1")).toBe(true);
    expect(stampDiffers("3.1", "3.10")).toBe(true);
    expect(stampDiffers("TEST 2", "3.0")).toBe(true);
    expect(stampDiffers("", "3.0")).toBe(false);
    expect(stampDiffers("3.0", "")).toBe(false);
  });
  it("is a finding, except while the document is checked out", () => {
    const doc = (over: Partial<ControlDoc>): ControlDoc => ({ listId: "l1", itemId: 1, name: "A.docx", libName: "Standards", controlled: true, owner: "Ann", stage: "approved", org: "Bake", docType: "Standard", documentId: "S-1", reviewIso: "2099-01-01", people: [], checkedOutTo: "", uniqueId: "u1", links: [], regulatorApproved: false, ...over });
    const roles = { status: true, owner: true, review: true, org: true, docType: true, documentId: true, links: true, regulator: true };
    const docs = [doc({ name: "Wrong.docx", stamp: "3.0", version: "3.1" }), doc({ itemId: 2, name: "Right.docx", stamp: "3.1 (x)", version: "3.1" }), doc({ itemId: 3, name: "Held.docx", stamp: "3.0", version: "3.1", checkedOutTo: "Ann" }), doc({ itemId: 4, name: "None.docx" })];
    expect(controlHealth(docs, roles).issues.find((i) => i.key === "stampDiffers")?.docs.map((d) => d.name)).toEqual(["Wrong.docx"]);
  });
  it("the column is known by its name, and no form offers it or Title", () => {
    const col = { internal: "DMSVersion", label: "", available: true, inDefault: false, role: "" } as Parameters<typeof suggestRoles>[0][number];
    expect(suggestRoles([col])[0].role).toBe("dmsVersion");
    expect(isStamped("DMSVersion", "dmsVersion") && isStamped("Title", "")).toBe(true);
    expect(isStamped("DMSOwner", "owner")).toBe(false);
  });
});
