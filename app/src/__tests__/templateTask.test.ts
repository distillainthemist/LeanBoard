// Moving documents to a new template: the rules (Ben, 2026-12-30).
import { describe, expect, it } from "vitest";
import { paragraphsOf, wordsOf } from "../docs/docxText";
import { converterWarnings, followingMajor, manifestDoc, manifestJson, readResult, requestJson, templateFile } from "../docs/templateContract";
import { ACTIVE, TemplateDoc, TemplateDocStatus, canMove, commentProblem, docFields, docFromRow, nextCommentId, nextRound, nextTaskNo, notEligible, publishComment, publishStalled, taskFields, taskFromRow, templateAskOf, templateAskWords, templateState, waitsForMe } from "../docs/templateTaskModel";
import { compareWords, diffWords, saysTheSame, wordsHash } from "../docs/wordingCheck";
import { buildRenderViewXml } from "../docs/rows";
import { textFromConnector } from "../docs/connectorBytes";

const words = (paragraphs: string[], tables = 0, pictures = 0, tracked = false) => ({ paragraphs, tables, pictures, tracked });
const LONG = "Isolate the furnace at the main breaker before any work begins.";

describe("the wording comparison", () => {
  it("the same words in another order, or retyped quotes and dashes, are the same", () => {
    const d = compareWords(words(["Purpose", LONG, "Scope “A” – all"]), words(["Scope \"A\" - all", "Purpose", LONG]));
    expect(saysTheSame(d)).toBe(true);
    expect(d.moved).toBe(1);
    expect(diffWords(d)).toBe("The wording is the same");
  });
  it("tells missing, added and changed apart", () => {
    const d = compareWords(words(["Purpose", LONG, "Wear gloves"]), words(["Purpose", LONG.replace("before", "after"), "Page header text"]));
    expect(d.changed).toEqual([{ from: LONG, to: LONG.replace("before", "after") }]);
    expect(d.missing).toEqual(["Wear gloves"]);
    expect(d.added).toEqual(["Page header text"]);
    expect(diffWords(d)).toBe("1 paragraph missing, 1 paragraph changed, 1 paragraph added");
  });
  it("a paragraph split in two is still there; one of two copies lost is not", () => {
    expect(saysTheSame(compareWords(words([`${LONG} Then test for dead.`]), words([LONG, "Then test for dead."])))).toBe(true);
    expect(compareWords(words([LONG, LONG]), words([LONG])).counts.missing).toBe(1);
    expect(saysTheSame(compareWords(words(["Lock out and tag"]), words(["Lock out", "and tag", "and tag"])))).toBe(false);
    expect(compareWords(words(["Yes", "Yes"]), words(["Yes"])).missing).toEqual(["Yes"]);
  });
  it("a lost table, a lost picture and tracked changes are differences", () => {
    expect(saysTheSame(compareWords(words(["a"], 2, 1), words(["a"], 1, 1)))).toBe(false);
    expect(diffWords(compareWords(words(["a"], 2, 3), words(["a"], 1, 2, true)))).toBe("Tables 2 → 1, pictures 3 → 2, tracked changes left in the file");
  });
  it("cuts long lists but keeps the count, and the fingerprint follows the words", () => {
    const many = Array.from({ length: 300 }, (_, i) => `x${i}`);
    const d = compareWords(words(many), words([]));
    expect(d.missing).toHaveLength(150);
    expect(d.counts.missing).toBe(300);
    expect(wordsHash(words(["a “b”"]))).toBe(wordsHash(words(['a "b"'])));
    expect(wordsHash(words(["a"]))).not.toBe(wordsHash(words(["b"])));
    expect(wordsHash(words(["a"], 1))).not.toBe(wordsHash(words(["a"], 0)));
  });
  it("reads a text box once, the foot notes, the tables and the pictures", () => {
    const body = '<w:p><mc:AlternateContent><mc:Choice><w:t>Box</w:t></mc:Choice><mc:Fallback><w:t>Box</w:t></mc:Fallback></mc:AlternateContent></w:p><w:tbl><w:tr/></w:tbl><w:p><w:drawing/></w:p><w:ins w:id="1"><w:r/></w:ins>';
    const parts = new Map([["word/document.xml", body], ["word/footnotes.xml", "<w:p><w:t>Note</w:t></w:p>"]]);
    expect(wordsOf({ paragraphs: paragraphsOf(body), parts })).toEqual({ paragraphs: ["Box", "Note"], tables: 1, pictures: 1, tracked: true });
  });
});

describe("a task's documents", () => {
  it("what is published or taken out never moves again, and everything active can be taken out but one being published by somebody", () => {
    const all: TemplateDocStatus[] = [...ACTIVE, "published", "removed"];
    for (const to of all) expect([canMove("published", to), canMove("removed", to)]).toEqual([false, false]);
    for (const from of ACTIVE) expect(canMove(from, "removed")).toBe(true);
    expect(canMove("converting", "withOwner")).toBe(false);
    expect(canMove("toCheck", "publishing")).toBe(false);
    expect(canMove("rejected", "publishing")).toBe(false);
  });
  it("a publish is taken up again only once it has stalled", () => {
    const at = "2026-12-30T10:00:00Z";
    const t = Date.parse(at);
    expect(publishStalled({ status: "publishing", statusAt: at }, t + 60_000)).toBe(false);
    expect(publishStalled({ status: "publishing", statusAt: at }, t + 6 * 60_000)).toBe(true);
    expect(publishStalled({ status: "publishing", statusAt: "" }, t)).toBe(true);
    expect(publishStalled({ status: "withOwner", statusAt: at }, t + 6 * 60_000)).toBe(false);
  });
  it("numbers, rounds and comments follow the highest there is", () => {
    expect(nextTaskNo([])).toBe("MOD-000001");
    expect(nextTaskNo(["MOD-000009", "MOD-000011", "x"])).toBe("MOD-000012");
    expect(nextRound([{ round: 1 }, { round: 3 }])).toBe(4);
    expect(nextCommentId([{ id: "c-009" }])).toBe("c-010");
  });
  it("says why a document cannot be moved", () => {
    const ok = { ext: "docx", stage: "approved", version: "3.0", checkedOutTo: "", otherSite: false, inTask: "" };
    expect(notEligible(ok)).toBe("");
    expect(notEligible({ ...ok, stage: "" })).toBe("");
    expect(notEligible({ ...ok, version: "3.1" })).toBe("A revision is in progress");
    expect(notEligible({ ...ok, version: "0.0" })).toBe("A revision is in progress");
    expect(notEligible({ ...ok, version: "" })).toContain("could not be read");
    expect(notEligible({ ...ok, ext: "doc" })).toContain(".docx");
    expect(notEligible({ ...ok, ext: "pdf" })).toBe("Not a Word document");
    expect(notEligible({ ...ok, stage: "inReview" })).toBe("Not approved");
    expect(notEligible({ ...ok, checkedOutTo: "Ann" })).toBe("Checked out to Ann");
    expect(notEligible({ ...ok, inTask: "MOD-000002" })).toBe("Already in MOD-000002");
    expect(notEligible({ ...ok, otherSite: true })).toBe("Another site's document");
  });
  it("the template is known by its id: renamed it is the same, gone it is an older one", () => {
    const now = [{ uid: "T-1", itemId: 1, name: "Procedure", version: "3.0" }];
    expect(templateState({ id: "t-1", name: "Old name", version: "3.0" }, now)).toBe("current");
    expect(templateState({ id: "t-1", name: "Procedure", version: "2.0" }, now)).toBe("older");
    expect(templateState({ id: "t-9", name: "Procedure", version: "3.0" }, now)).toBe("older");
    expect(templateState({ id: "", name: "Procedure", version: "3.0" }, now)).toBe("current");
    expect(templateState({ id: "", name: "", version: "" }, now)).toBe("none");
  });
  it("the filter asks the library the same three questions", () => {
    const now = [{ uid: "t1", version: "3.0" }, { uid: "t2", version: "1.0" }];
    const ask = (state: "current" | "older" | "none", n = now) => buildRenderViewXml({ template: { state, id: "TID", version: "TV", now: n } });
    expect(ask("none")).toContain('<IsNull><FieldRef Name="TID"/></IsNull>');
    expect(ask("current")).toContain('<Or><And><Eq><FieldRef Name="TID"/><Value Type="Text">t1</Value></Eq>');
    expect(ask("older")).toContain('<IsNotNull><FieldRef Name="TID"/></IsNotNull><Or><Neq>');
    expect(ask("current", [])).toContain('<Value Type="Counter">0</Value>');
    expect(templateAskOf(["Links", "__template:older"])).toBe("older");
    expect(templateAskOf(["Links"])).toBeNull();
    expect(templateAskWords("__template:none")).toBe("Template: none recorded");
    expect(templateAskWords("Links")).toBe("");
  });
  it("a row comes back as it was saved, a save names only what it changes, and an unknown status is never acted on", () => {
    const d: TemplateDoc = { rowId: "r", name: "A.docx", taskNo: "MOD-000001", key: "D0001", site: "https://x.test/s", listId: "l", itemId: 7, uid: "u-1", status: "rejected", statusAt: "2026-12-30T00:00:00Z", reason: "", round: 2, sourceVersion: "3.0", publishedVersion: "", owners: [{ name: "Ann", email: "ann@x.test" }], check: null, comments: [{ id: "c-001", round: 2, kind: "other", where: "", text: "x", by: "Ann", at: "" }], decision: { what: "rejected", by: "Ann", onBehalfOf: [], at: "", note: "" } };
    expect(docFromRow({ ...docFields(d), ben_ltktemplatedocid: "r" })).toEqual(d);
    expect(docFields({ status: "toCheck" })).toEqual({ ben_status: "toCheck" });
    expect(docFromRow({ ben_ltktemplatedocid: "r", ben_status: "later-word" }).status).toBe("removed");
    const t = taskFromRow({ ben_ltktemplatetaskid: "t", ben_templatejson: '{"uid":"u","version":"3.0"}', ben_logjson: "broken" });
    expect(t.template).toEqual({ uid: "u", itemId: 0, name: "", version: "3.0" });
    expect(taskFromRow({ ...taskFields(t), ben_ltktemplatetaskid: "t" })).toEqual(t);
  });
  it("only the owners asked are called, and only while it waits for them", () => {
    const d = { status: "withOwner", owners: [{ name: "Ann", email: "Ann@x.test" }] } as TemplateDoc;
    expect(waitsForMe([d, { ...d, status: "published" }], "ann@x.test")).toEqual([d]);
    expect(waitsForMe([d], "bo@x.test")).toEqual([]);
    expect(waitsForMe([{ ...d, owners: [{ name: "", email: "" }] }], "")).toEqual([]);
  });
  it("the history says what was done, by whom and for whom", () => {
    const o = { template: { uid: "", itemId: 0, name: "Procedure", version: "3.0" }, taskNo: "MOD-000004", by: "Ann", onBehalfOf: [] as string[], note: "" };
    expect(publishComment(o)).toBe("Moved to template Procedure v3.0, wording unchanged (MOD-000004). Accepted by Ann.");
    expect(publishComment({ ...o, onBehalfOf: ["Bo", "Cy"], note: "by email" })).toContain("Accepted by Ann on behalf of Bo and Cy: by email");
    expect(commentProblem({ kind: "", text: "x" })).not.toBe("");
    expect(commentProblem({ kind: "other", text: " " })).not.toBe("");
    expect(commentProblem({ kind: "other", text: "x" })).toBe("");
  });
});

describe("the files shared with the converter", () => {
  const want = { taskNo: "MOD-000001", round: 2, key: "D0001" };
  const result = (over: object = {}) => JSON.stringify({ schemaVersion: "1.1", taskId: "MOD-000001", round: 2, docKey: "D0001", status: "ready", checks: [{ id: "V01", name: "All blocks", result: "pass", detail: "9 of 9" }], exceptions: [], ...over });
  it("reads a result, with its answers to the comments", () => {
    const r = readResult(`\uFEFF${result({ feedbackResponse: [{ commentId: "c-001", outcome: "addressed", note: "Moved." }], exceptions: [{ code: "LAYOUT_RISK", severity: "warning", message: "Wide table", sourceLocation: "Page 2", outputLocation: null }, { code: "HEADING_RENAMED", severity: "info", message: "x" }] })}`, want);
    expect(r.problem).toBe("");
    expect(r.answers.get("c-001")).toEqual({ outcome: "addressed", note: "Moved." });
    expect(converterWarnings(r.result)).toEqual([{ message: "Wide table", where: "Page 2", blocking: false }]);
  });
  it("refuses one that is broken, for another document, or in another version", () => {
    expect(readResult("{", want).problem).toContain("not readable");
    expect(readResult(result({ docKey: "D0002" }), want).problem).toContain("another document");
    expect(readResult(result({ round: 1 }), want).problem).toContain("another document or round");
    expect(readResult(result({ schemaVersion: "9" }), want).problem).toContain("version 9");
    expect(readResult(result({ status: "done" }), want).problem).toContain("whether the document is ready");
    expect(readResult("[]", want).problem).not.toBe("");
  });
  it("a failed check and a blocking exception are for somebody to look at", () => {
    const r = readResult(result({ status: "needs_attention", checks: [{ name: "Tables", result: "fail", detail: "3 of 4" }], exceptions: [{ code: "TRACKED_CHANGES", severity: "blocking" }] }), want);
    expect(r.result?.ready).toBe(false);
    expect(converterWarnings(r.result).map((w) => [w.message, w.blocking])).toEqual([["TRACKED_CHANGES", true], ["Tables: 3 of 4", true]]);
  });
  it("writes the instructions the contract describes, in keys and never in names", () => {
    const template = { uid: "t", itemId: 4, name: "Procedure: A/B", version: "3.0" };
    const doc = manifestDoc({ key: "D0001", title: "Crane", documentType: "Procedure", site: "https://x.test/sites/d", listId: "L", itemId: 7, uid: "u", fileName: "Crane & hoist.docx", serverUrl: "/sites/d/Std/Crane & hoist.docx", version: "7.0", words: "New template", columns: {} });
    expect(doc.source.file).toBe("source/D0001.docx");
    expect(doc.source.webUrl).toBe("https://x.test/sites/d/Std/Crane%20&%20hoist.docx");
    expect([doc.expectedVersion, doc.dmsVersion]).toEqual(["8.0", "8.0 (New template)"]);
    expect(followingMajor("3.0")).toBe("4.0");
    expect(templateFile(template)).toBe("template/Procedure_ A_B.docx");
    const m = JSON.parse(manifestJson({ taskNo: "MOD-000001", at: "2026-12-30T00:00:00Z", by: { name: "Ann", email: "a@x.test" }, template, documents: [doc] }));
    expect(m).toMatchObject({ schemaVersion: "1.1", taskId: "MOD-000001", template: { file: "template/Procedure_ A_B.docx" } });
    const q = JSON.parse(requestJson({ taskNo: "MOD-000001", round: 2, at: "", by: { name: "", email: "" }, documents: [{ key: "D0001", feedback: [{ id: "c-001", round: 1, kind: "other", where: "Page 2", text: "x", by: "Ann", at: "" }] }] }));
    expect(q.documents).toEqual([{ docKey: "D0001", feedback: [{ commentId: "c-001", category: "other", location: "Page 2", comment: "x" }] }]);
  });
  it("reads a text file however the connector hands it over", () => {
    const text = '{"a":"é"}';
    const bytes = new TextEncoder().encode(text);
    const bin = String.fromCharCode(...bytes);
    expect([textFromConnector(bytes), textFromConnector(bin), textFromConnector(btoa(bin)), textFromConnector('{"a":"é"}'), textFromConnector({ a: 1 }), textFromConnector(null)]).toEqual([text, text, text, expect.stringContaining('"a"'), '{"a":1}', ""]);
  });
});
