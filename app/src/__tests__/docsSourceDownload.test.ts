// The source file for ticked document types (issue review 2026-12-02,
// issue 4).
import { describe, expect, it } from "vitest";
import { parseSourceTypes, serializeSourceTypes, sourceDownloadVerdict, sourceTypesSummary, typeIsTicked } from "../docs/sourceDownload";

const t = (id: string, ...labels: string[]) => ({ id, labels });
const nodes = [
  t("form", "Form"),
  t("tmpl", "Template"),
  t("tra", "Template", "Risk Assessment"),
  t("tchk", "Template", "Checklist"),
  t("proc", "Procedure"),
];
const whole = (id: string) => ({ id, only: false });
const only = (id: string) => ({ id, only: true });
const ask = (over: Partial<Parameters<typeof sourceDownloadVerdict>[0]> = {}) => ({
  ext: "xlsx",
  allowed: [whole("tmpl")],
  typeNodes: nodes,
  typeIds: ["tra"],
  version: "3.0",
  stage: "approved",
  heldByMe: false,
  viewOnly: false,
  ...over,
});

describe("the source file of a document", () => {
  it("is offered for a ticked type's published, approved copy", () => {
    expect(sourceDownloadVerdict(ask({ typeIds: ["tmpl"] }))).toEqual({ offer: true });
  });
  it("a ticked type covers the types under it", () => {
    expect(sourceDownloadVerdict(ask())).toEqual({ offer: true });
    expect(typeIsTicked([whole("tmpl")], nodes, ["{TRA}"])).toBe(true); // ids compare case-blind, braces or not
  });
  it("a part-ticked parent covers only what is ticked; \"Template only\" is the type itself", () => {
    const part = [only("tmpl"), whole("tchk")];
    expect(sourceDownloadVerdict(ask({ allowed: part, typeIds: ["tra"] }))).toEqual({ offer: false, why: "" });
    expect(sourceDownloadVerdict(ask({ allowed: part, typeIds: ["tchk"] }))).toEqual({ offer: true });
    expect(sourceDownloadVerdict(ask({ allowed: part, typeIds: ["tmpl"] }))).toEqual({ offer: true });
  });
  it("nothing ticked, or another type: nothing is shown — the fresh install", () => {
    expect(sourceDownloadVerdict(ask({ allowed: [] }))).toEqual({ offer: false, why: "" });
    expect(sourceDownloadVerdict(ask({ typeIds: ["proc"] }))).toEqual({ offer: false, why: "" });
    expect(sourceDownloadVerdict(ask({ typeIds: [] }))).toEqual({ offer: false, why: "" });
  });
  it("a PDF's source is what Download already saves", () => {
    expect(sourceDownloadVerdict(ask({ ext: "pdf" }))).toEqual({ offer: false, why: "" });
  });
  it("a draft is not offered, and says why", () => {
    const v = sourceDownloadVerdict(ask({ version: "3.1", stage: "draft" }));
    expect(v.offer).toBe(false);
    expect(v).toMatchObject({ why: expect.stringContaining("revision is in progress") });
    // a major version that is not approved (awaiting sign-off) is not the published copy either
    expect(sourceDownloadVerdict(ask({ version: "4.0", stage: "inApproval" }))).toMatchObject({ offer: false, why: expect.stringContaining("approved") });
  });
  it("a superseded or obsolete document is not offered", () => {
    expect(sourceDownloadVerdict(ask({ stage: "superseded" }))).toMatchObject({ offer: false, why: expect.stringContaining("superseded") });
    expect(sourceDownloadVerdict(ask({ stage: "obsolete" }))).toMatchObject({ offer: false, why: expect.stringContaining("obsolete") });
  });
  it("a working document has no approved stage: never offered", () => {
    expect(sourceDownloadVerdict(ask({ stage: "", version: "2.0" })).offer).toBe(false);
  });
  it("checked out to the person looking: they see their own working copy", () => {
    expect(sourceDownloadVerdict(ask({ heldByMe: true }))).toMatchObject({ offer: false, why: expect.stringContaining("checked out") });
  });
  it("view-only access cannot fetch any file", () => {
    expect(sourceDownloadVerdict(ask({ viewOnly: true }))).toMatchObject({ offer: false, why: expect.stringContaining("view-only") });
  });
});

describe("the ticked types in the configuration", () => {
  it("round-trip, an only pick marked", () => {
    const picks = [whole("tmpl"), only("proc")];
    expect(serializeSourceTypes(picks)).toEqual([{ t: "tmpl" }, { t: "proc", o: 1 }]);
    expect(parseSourceTypes(serializeSourceTypes(picks))).toEqual(picks);
  });
  it("read nothing from nothing, and drop what is broken or twice", () => {
    expect(parseSourceTypes(undefined)).toEqual([]);
    expect(parseSourceTypes("tmpl")).toEqual([]);
    expect(parseSourceTypes([{ t: "" }, null, { t: "a" }, { t: "A", o: 1 }, 7])).toEqual([whole("a")]);
  });
  it("are said in one line", () => {
    const nameOf = (id: string) => ({ tmpl: "Template", proc: "Procedure" })[id] ?? id;
    expect(sourceTypesSummary([], nameOf)).toContain("No document type");
    expect(sourceTypesSummary([whole("tmpl")], nameOf)).toBe("One document type may be downloaded as the source file: Template.");
    expect(sourceTypesSummary([whole("tmpl"), only("proc")], nameOf)).toBe("2 document types may be downloaded as the source file: Template, Procedure only.");
  });
});
