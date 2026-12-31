// A whole task against a SharePoint held in memory, which does what the
// real one was measured to do (docs/sharepoint-writes.md): a file's own
// values go over the record when it is written, and a check-out can be
// given back.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeZip } from "../../../shared/export/xlsx";
import type { SpField } from "../docs/model";
import type { TemplateDoc, TemplateTask } from "../docs/templateTaskModel";

const enc = (s: string) => new TextEncoder().encode(s);
const docx = (...paras: string[]) => writeZip([{ name: "word/document.xml", data: enc(`<w:document><w:body>${paras.map((p) => `<w:p><w:t>${p}</w:t></w:p>`).join("")}</w:body></w:document>`) }]);
interface File { bytes: Uint8Array; item: Record<string, unknown>; id: number; uid: string; label: string; out: boolean; comment: string; held?: { bytes: Uint8Array; item: Record<string, unknown> }; pending: boolean }
const h = vi.hoisted(() => ({
  files: new Map<string, unknown>(),
  folders: new Set<string>(),
  calls: [] as string[],
  refuse: new Set<string>(),
  tasks: new Map<string, unknown>(),
  docs: new Map<string, unknown>(),
  n: 0,
}));
const files = h.files as Map<string, File>;
const at = (url: string): File | undefined => files.get(url.toLowerCase());
const add = (url: string, bytes: Uint8Array, item: Record<string, unknown> = {}, label = "1.0"): File => {
  const f: File = { bytes, item, id: ++h.n, uid: `u${h.n}`, label, out: false, comment: "", pending: false };
  files.set(url.toLowerCase(), f);
  return f;
};
const ok = (data: unknown = {}) => ({ ok: true, status: "", data });
const no = (status: string) => ({ ok: false, status, data: null });
const can = (what: string) => (h.calls.push(what), !h.refuse.has(what));
/** What SharePoint says of a file that Word holds. */
const LOCK = 'The file "https://x.test/s/hold/MOD-000001/rounds/r1/output/D0001.docx" is locked for shared use by ann@x.test.';
const field = (internal: string, type = "Text"): SpField => ({ internal, title: internal, type, choices: [], isTaxonomy: false, termSetId: "", required: false });
const COLS = ["Title", "Notes", "Review", "DMSVersion", "TID", "TName", "TVer"];

vi.mock("../../../shared/export/xlsx", async (orig) => ({ ...(await orig<object>()), browserInflate: async (d: Uint8Array) => d }));
vi.mock("../docs/libraryFields", () => ({ loadLibraryFields: async () => ({ ok: true, status: "", fields: [...COLS.map((c) => field(c)), field("Owner", "User")] }) }));
vi.mock("../docs/data", () => ({
  renderListPage: async (_s: string, listId: string, xml: string, _n: string, folder = "") => {
    const id = /<Value Type="Counter">(\d+)<\/Value>/.exec(xml)?.[1];
    const rows = [...files].filter(([url, f]) => (folder !== "" ? url.startsWith(folder.toLowerCase()) : String(f.id) === id)).map(([url, f]) => ({ serverUrl: url, values: { Owner: "Ann", "Owner#email": f.item.OwnerId ? "ann@x.test" : "" } }));
    return { rows: listId === "" ? [] : rows, next: "", error: "" };
  },
}));
vi.mock("../docs/publish", () => ({
  publishReaderFacing: async (_s: string, _l: string, _i: number, url: string) => {
    if (!can("publish")) return no("no right to approve");
    at(url)!.pending = false;
    return ok();
  },
}));
vi.mock("../docs/versionStamp", () => ({
  notStampedWords: (w: string) => w,
  UNSURE_CHECK_IN: "could not tell",
  contentApproval: async () => (h.refuse.has("approval") ? { on: null, why: "429" } : { on: true, why: "" }),
  checkInStamped: async (o: { serverUrl: string; words: string; comment: string }) => {
    if (h.refuse.has("lost")) return { ...no("could not tell"), stamp: "", late: "unsure" };
    if (!can("in")) return { ...no("check-in refused"), stamp: "" };
    const f = at(o.serverUrl)!;
    if (!h.refuse.has("version")) f.label = `${Math.floor(Number(f.label)) + 1}.0`;
    f.item.DMSVersion = `${f.label} (${o.words})`;
    f.item.Title = "Crane";
    Object.assign(f, { out: false, held: undefined, comment: o.comment, pending: true });
    return { ...ok(), stamp: "" };
  },
}));
vi.mock("../docs/sp", () => ({
  fetchListRoot: async () => ok({ ServerRelativeUrl: "/s/Hold" }),
  fetchListRules: async () => ok({ EnableModeration: true, EnableMinorVersions: true }),
  createFolder: async (_s: string, p: string) => (can("folder") ? (h.folders.add(p), ok()) : no("no folder")),
  recycleFolder: async (_s: string, p: string) => {
    if (h.refuse.has("lock")) return no(LOCK);
    for (const k of [...files.keys()]) if (k.startsWith(p.toLowerCase())) files.delete(k);
    h.folders = new Set([...h.folders].filter((f) => !f.startsWith(p)));
    return ok();
  },
  addFile: async (_s: string, folder: string, name: string, body: string) => (can(name) ? (add(`${folder}/${name}`, enc(body)), ok()) : no("refused")),
  copyFileTo: async (_s: string, from: string, to: string) => {
    const f = at(from);
    if (f === undefined || !can("copy")) return no("copy refused");
    add(to, f.bytes, { ...f.item });
    return ok();
  },
  fetchFileByUid: async (_s: string, uid: string) => {
    const hit = [...files].find(([, f]) => f.uid === uid);
    return hit === undefined ? { url: "", name: "", error: "not found" } : { url: hit[0], name: "Crane.docx", error: "" };
  },
  fetchVersionLabel: async (_s: string, url: string) => at(url)?.label ?? "",
  fetchFileInfo: async (_s: string, url: string) => ok({ CheckOutType: at(url)?.out ? 0 : 2, Length: at(url)?.bytes.length ?? 0 }),
  fetchFileItemId: async (_s: string, url: string) => ok({ Id: at(url)?.id ?? 0 }),
  fetchCheckInComment: async (_s: string, url: string) => at(url)?.comment ?? "",
  fetchListItem: async (_s: string, _l: string, id: number) => ok({ ...[...files.values()].find((f) => f.id === id)!.item }),
  connectorFileIdFor: (_s: string, u: string) => u,
  connectorGetFileContent: async (_s: string, u: string) => (at(u) === undefined ? no("404") : ok(at(u)!.bytes)),
  checkOutFile: async (_s: string, url: string) => {
    const f = at(url)!;
    if (!can("out") || f.out) return no("checked out by somebody");
    f.held = { bytes: f.bytes, item: { ...f.item } };
    f.out = true;
    return ok();
  },
  undoCheckOut: async (_s: string, url: string) => {
    const f = at(url)!;
    h.calls.push("undo");
    Object.assign(f, f.held, { out: false, held: undefined });
    return ok();
  },
  connectorUpdateFile: async (_s: string, url: string, bytes: Uint8Array) => {
    if (!can("replace")) return no("locked");
    const f = at(url)!;
    f.bytes = bytes;
    Object.assign(f.item, { Title: "", Notes: "the new file's", Review: "", TID: "wrong", OwnerId: 9 });
    return ok();
  },
  validateUpdateListItem: async (_s: string, _l: string, id: number, v: { FieldName: string; FieldValue: string }[]) => {
    if (h.refuse.has("lock")) return no(LOCK);
    if (!can("write")) return no("write refused");
    const f = [...files.values()].find((x) => x.id === id)!;
    for (const x of v) {
      if (x.FieldName === "Owner") f.item.OwnerId = 3;
      else f.item[x.FieldName] = x.FieldValue;
    }
    return ok({ value: [] });
  },
  connectorPatchItem: async () => ok(),
}));
vi.mock("../runtime", () => ({ currentViewer: () => ({ name: "Ann Lee", email: "ann@x.test" }) }));
vi.mock("../docs/templateStore", async () => {
  const { canMove } = await vi.importActual<typeof import("../docs/templateTaskModel")>("../docs/templateTaskModel");
  const docs = h.docs as Map<string, TemplateDoc>;
  const tasks = h.tasks as Map<string, TemplateTask>;
  const get = async (id: string) => structuredClone(docs.get(id)!);
  return {
    alreadyWords: (d: TemplateDoc) => `already ${d.status}`,
    listTaskNos: async () => [...tasks.values()].map((t) => t.no),
    createTemplateTask: async (t: TemplateTask) => {
      if ([...tasks.values()].some((x) => x.no === t.no)) throw new Error("duplicate key");
      const row = { ...t, rowId: `t${++h.n}` };
      tasks.set(row.rowId, structuredClone(row));
      return row;
    },
    saveTemplateTask: async (id: string, t: TemplateTask) => void tasks.set(id, structuredClone(t)),
    deleteTemplateTask: async (id: string) => void tasks.delete(id),
    getTemplateTask: async (n: string) => structuredClone([...tasks.values()].find((t) => t.no === n) ?? null),
    logTemplateTask: async (n: string, by: string, what: string) => void [...tasks.values()].find((t) => t.no === n)?.log.push({ at: "", by, what }),
    listTaskDocs: async (n: string) => structuredClone([...docs.values()].filter((d) => d.taskNo === n)),
    createTemplateDoc: async (d: TemplateDoc) => {
      const row = { ...d, rowId: `d${++h.n}` };
      docs.set(row.rowId, structuredClone(row));
      return row;
    },
    deleteTemplateDoc: async (id: string) => void docs.delete(id),
    getTemplateDoc: get,
    saveTemplateDoc: async (id: string, c: object) => void Object.assign(docs.get(id)!, c),
    moveTemplateDoc: async (id: string, to: TemplateDoc["status"], c: object = {}) => {
      const d = docs.get(id)!;
      if (!canMove(d.status, to)) throw new Error(`already ${d.status}`);
      Object.assign(d, structuredClone(c), { status: to, statusAt: new Date().toISOString() });
      return get(id);
    },
  };
});

const SITE = "https://x.test/s";
const lib = (listId: string, libType: string) =>
  ({ listId, libType, name: listId, siteUrl: SITE, rowId: "", config: { title: "", statusColors: {}, renditionPath: "", columns: [...COLS, "Owner"].map((internal) => ({ internal, role: { DMSVersion: "dmsVersion", TID: "templateId", TName: "template", TVer: "templateVersion", Owner: "owner" }[internal] ?? "" })) } }) as never;
const STD = lib("std", "standard");
const HOLD = lib("hold", "holding");
const AT = { libraries: [STD], holding: HOLD };
const ANN = { name: "Ann", email: "ann@x.test" };
const CON = { name: "Con", email: "con@x.test" };
const TEXT = ["Purpose", "Isolate the crane before work."];
const run = () => import("../docs/templateRun");
const row = (id: string) => (h.docs as Map<string, TemplateDoc>).get(id)!;
const task1 = () => [...(h.tasks as Map<string, TemplateTask>).values()][0];

/** One approved document, its task made and one round out. */
async function start(): Promise<{ task: TemplateTask; doc: TemplateDoc; live: File }> {
  const live = add("/s/std/crane.docx", docx(...TEXT), { Title: "Crane", Notes: "ours", Review: "2027", DMSVersion: "3.0", OwnerId: 3 }, "3.0");
  add("/s/tpl/procedure.docx", docx("Template"), {}, "2.0");
  const { setUpTask } = await run();
  const r = await setUpTask({
    site: SITE, holding: HOLD, libraries: [STD], template: { uid: "tpl-1", itemId: 1, name: "Procedure", version: "2.0" }, templateUrl: "/s/tpl/procedure.docx",
    docTypeInternal: "", name: "", words: "New template", me: CON, onStep: () => undefined,
    docs: [{ listId: "std", itemId: live.id, uid: live.uid, name: "Crane.docx", serverUrl: "/s/std/crane.docx", version: "3.0" }],
  });
  expect(r.leftOut).toEqual([]);
  return { task: r.task, doc: [...(h.docs as Map<string, TemplateDoc>).values()][0], live };
}
/** The converter leaves its two files. */
function convert(task: TemplateTask, round = 1, paras = TEXT, over: object = {}): void {
  add(`${task.folder}/rounds/r${round}/output/D0001.docx`, docx(...paras), { Notes: "x" });
  add(`${task.folder}/rounds/r${round}/output/D0001.result.json`, enc(JSON.stringify({ schemaVersion: "1.1", taskId: task.no, round, docKey: "D0001", status: "ready", checks: [], exceptions: [], ...over })));
}
/** …checked and sent to the owner. */
async function toOwner() {
  const s = await start();
  convert(s.task);
  const { lookForResults, sendToOwner } = await run();
  const back = await lookForResults(s.task, [s.doc], AT, () => undefined);
  const sent = await sendToOwner(s.task, back.docs[0], { lib: STD, holding: HOLD, ownerInternal: "Owner" });
  return { ...s, sent: sent.doc, note: sent.note };
}
const accept = async (d: TemplateDoc) => (await run()).publishDoc(d, { libraries: [STD], me: ANN, onBehalfOf: [], note: "", onStep: () => undefined });

beforeEach(() => {
  files.clear();
  h.folders.clear();
  h.refuse.clear();
  h.tasks.clear();
  h.docs.clear();
  h.calls.length = 0;
});

describe("setting a task up", () => {
  it("copies, writes the instructions, and signals the converter last", async () => {
    const { task, doc } = await start();
    expect(task.no).toBe("MOD-000001");
    expect(task1().status).toBe("open");
    expect(doc).toMatchObject({ key: "D0001", status: "converting", round: 1, sourceVersion: "3.0" });
    expect(h.calls[h.calls.length - 1]).toBe("request.json");
    expect([...files.keys()].filter((k) => k.includes("mod-000001")).sort()).toEqual(["/s/hold/mod-000001/manifest.json", "/s/hold/mod-000001/rounds/r1/request.json", "/s/hold/mod-000001/source/d0001.docx", "/s/hold/mod-000001/template/procedure.docx"]);
    const m = JSON.parse(new TextDecoder().decode(at(`${task.folder}/manifest.json`)!.bytes));
    expect(m.documents[0]).toMatchObject({ expectedVersion: "4.0", dmsVersion: "4.0 (New template)", columns: { Notes: { value: "ours" }, Owner: { type: "person", value: { email: "ann@x.test" } } } });
  });
  it("leaves nothing behind when the signal cannot be written", async () => {
    h.refuse.add("request.json");
    await expect(start()).rejects.toThrow("start signal");
    expect([h.tasks.size, h.docs.size, [...files.keys()].filter((k) => k.includes("mod-")).length, h.folders.size]).toEqual([0, 0, 0, 0]);
  });
});

describe("a file open in Word", () => {
  const O = { lib: STD, holding: HOLD, ownerInternal: "Owner" };
  const out = (t: TemplateTask) => at(`${t.folder}/rounds/r1/output/D0001.docx`)!;
  it("has its header from the moment it came back, so a lock does not stop it", async () => {
    const s = await start();
    convert(s.task);
    const { checkAgain, lookForResults, sendToOwner } = await run();
    const back = (await lookForResults(s.task, [s.doc], AT, () => undefined)).docs[0];
    expect(out(s.task).item).toMatchObject({ Title: "Crane", Notes: "ours", DMSVersion: "4.0 (New template)", TID: "tpl-1" });
    h.refuse.add("lock");
    const again = await checkAgain(s.task, back, AT);
    expect((await sendToOwner(s.task, again, O)).doc.status).toBe("withOwner");
  });
  it("with something still to write it stays, and says so; let go, it goes", async () => {
    const s = await start();
    convert(s.task);
    const { lookForResults, sendToOwner } = await run();
    h.refuse.add("lock");
    const back = (await lookForResults(s.task, [s.doc], AT, () => undefined)).docs[0];
    expect(back.check?.problem).toBe("");
    await expect(sendToOwner(s.task, back, O)).rejects.toThrow("open in Word");
    expect(row(back.rowId).status).toBe("toCheck");
    h.refuse.clear();
    expect((await sendToOwner(s.task, back, O)).doc.status).toBe("withOwner");
  });
});

describe("what comes back", () => {
  it("waits for the document's own two files, then compares", async () => {
    const { task, doc } = await start();
    const { lookForResults } = await run();
    expect((await lookForResults(task, [doc], AT, () => undefined)).arrived).toBe(0);
    convert(task);
    const file = at(`${task.folder}/rounds/r1/output/D0001.docx`)!;
    files.delete(`${task.folder}/rounds/r1/output/D0001.docx`.toLowerCase());
    expect((await lookForResults(task, [doc], AT, () => undefined)).arrived).toBe(0); // still syncing
    files.set(`${task.folder}/rounds/r1/output/D0001.docx`.toLowerCase(), file);
    const r = await lookForResults(task, [doc], AT, () => undefined);
    expect(r.arrived).toBe(1);
    expect(r.docs[0].status).toBe("toCheck");
    expect(r.docs[0].check?.diff?.counts).toEqual({ missing: 0, added: 0, changed: 0 });
  });
  it("a Word file with no result is checked only when somebody says so", async () => {
    const { task, doc } = await start();
    add(`${task.folder}/rounds/r1/output/D0001.docx`, docx(...TEXT));
    const { lookForResults, checkAgain, cannotSend } = await run();
    const r = await lookForResults(task, [doc], AT, () => undefined);
    expect([r.arrived, r.alone]).toEqual([0, [doc.rowId]]);
    const done = await checkAgain(task, doc, AT);
    expect([done.status, cannotSend(done)]).toEqual(["toCheck", ""]);
  });
  it("one the converter could not do, and one it got wrong, cannot go to the owner", async () => {
    const { task, doc } = await start();
    add(`${task.folder}/rounds/r1/output/D0001.result.json`, enc(JSON.stringify({ schemaVersion: "1.1", taskId: task.no, round: 1, docKey: "D0001", status: "needs_attention", exceptions: [] })));
    const { cannotSend, lookForResults, sendToOwner, checkAgain } = await run();
    const back = (await lookForResults(task, [doc], AT, () => undefined)).docs[0];
    expect(cannotSend(back)).toBe("The converter returned no document.");
    await expect(sendToOwner(task, back, { lib: STD, holding: HOLD, ownerInternal: "Owner" })).rejects.toThrow("no document");
    // the controller makes the file in Word: that is what is checked now
    add(`${task.folder}/rounds/r1/output/D0001.docx`, docx(...TEXT));
    const again = await checkAgain(task, back, AT);
    expect([cannotSend(again), again.check?.byHand]).toEqual(["", true]);
  });
});

describe("to the owner and out", () => {
  it("the waiting file is given the document's details, the coming version and the template", async () => {
    const { task, sent, note } = await toOwner();
    expect(at(`${task.folder}/rounds/r1/output/D0001.docx`)!.item).toMatchObject({ Title: "Crane", Notes: "ours", Review: "2027", DMSVersion: "4.0 (New template)", TID: "tpl-1", TVer: "2.0" });
    expect(sent).toMatchObject({ status: "withOwner", owners: [ANN] });
    expect(note).toBe("");
  });
  it("accepted: the same record, every detail as it was, one version, the template recorded; the task waits to be ended", async () => {
    const { sent, live } = await toOwner();
    const { id, uid } = live;
    const r = await accept(sent);
    expect(r).toMatchObject({ ok: true, label: "4.0", words: "" });
    expect([live.id, live.uid, live.out, live.pending]).toEqual([id, uid, false, false]);
    expect(live.item).toMatchObject({ Title: "Crane", Notes: "ours", Review: "2027", OwnerId: 3, DMSVersion: "4.0 (New template)", TID: "tpl-1", TName: "Procedure", TVer: "2.0" });
    expect(live.comment).toContain("(MOD-000001). Accepted by Ann.");
    expect(task1().status).toBe("open");
    // a second press finds it done
    await expect(accept(sent)).rejects.toThrow("already published");
  });
  it("a document whose wording moved is not touched, and leaves the task", async () => {
    const { sent, live } = await toOwner();
    live.bytes = docx(...TEXT, "A new step");
    const r = await accept(sent);
    expect(r.ok).toBe(false);
    expect(row(sent.rowId)).toMatchObject({ status: "removed", reason: expect.stringContaining("wording changed") });
    expect(h.calls).not.toContain("out");
  });
  it("a property changed meanwhile is no reason to stop, and is kept", async () => {
    const { sent, live } = await toOwner();
    live.item.Notes = "changed since";
    live.label = "4.0";
    expect(await accept(sent)).toMatchObject({ ok: true, label: "5.0" });
    expect(live.item.Notes).toBe("changed since");
  });
  it("a new file changed after its check goes back to the controller", async () => {
    const { task, sent } = await toOwner();
    at(`${task.folder}/rounds/r1/output/D0001.docx`)!.bytes = docx("Something else");
    expect((await accept(sent)).words).toContain("changed after it was checked");
    expect(row(sent.rowId).status).toBe("toCheck");
    expect(h.calls).not.toContain("out");
  });
  it("a document in revision or checked out is left alone", async () => {
    const { sent, live } = await toOwner();
    live.label = "3.1";
    await expect(accept(sent)).rejects.toThrow("revision");
    Object.assign(live, { label: "3.0", out: true });
    await expect(accept(sent)).rejects.toThrow("checked out");
    expect(row(sent.rowId).status).toBe("withOwner");
  });
  it.each(["out", "replace", "write", "in"])("refused at “%s”: the document is as it was, and still waits for its owner", async (at1) => {
    const { sent, live } = await toOwner();
    const was = { bytes: live.bytes, item: { ...live.item }, label: live.label };
    h.refuse.add(at1);
    const r = await accept(sent);
    expect(r.ok).toBe(false);
    expect(r.words).toContain("The document was not changed.");
    expect({ bytes: live.bytes, item: live.item, label: live.label }).toEqual(was);
    expect(live.out).toBe(false);
    expect(row(sent.rowId).status).toBe("withOwner");
    h.refuse.clear();
    expect((await accept(sent)).ok).toBe(true);
  });
  it("checked in but not published: said, and published on a second try without another version", async () => {
    const { sent, live } = await toOwner();
    h.refuse.add("publish");
    const r = await accept(sent);
    expect(r).toMatchObject({ ok: false, label: "4.0" });
    expect(row(sent.rowId).status).toBe("failed");
    h.refuse.clear();
    const { settlePublish } = await run();
    expect(await settlePublish(row(sent.rowId), CON)).toMatchObject({ ok: true, label: "4.0" });
    expect([live.label, live.pending]).toEqual(["4.0", false]);
  });
  it("SharePoint does not say whether versions wait for approval: never called published", async () => {
    const { sent, live } = await toOwner();
    h.refuse.add("publish");
    await accept(sent);
    h.refuse = new Set(["approval"]);
    const { settlePublish } = await run();
    expect(await settlePublish(row(sent.rowId), CON)).toMatchObject({ ok: false, label: "4.0" });
    expect([row(sent.rowId).status, live.pending]).toEqual(["failed", true]);
  });
  it("a check-in that gave no answer is not undone, and the document decides afterwards", async () => {
    const { sent } = await toOwner();
    h.refuse.add("lost");
    h.calls = [];
    const r = await accept(sent);
    expect(r).toMatchObject({ ok: false, label: "" });
    expect(h.calls).not.toContain("undo");
    expect(row(sent.rowId).status).toBe("failed");
  });
  it("a check-in that made no version is never called published", async () => {
    const { sent, live } = await toOwner();
    h.refuse.add("version");
    const r = await accept(sent);
    expect(r).toMatchObject({ ok: false, label: "" });
    expect(r.words).toContain("is still 3.0");
    expect([row(sent.rowId).status, live.label]).toEqual(["failed", "3.0"]);
    // nothing landed: the second look gives it back to its owner
    live.comment = "";
    const { settlePublish } = await run();
    expect((await settlePublish(row(sent.rowId), CON)).ok).toBe(false);
    expect(row(sent.rowId).status).toBe("withOwner");
  });
  it("a publish cut off half way: what the document says decides", async () => {
    const { sent, live } = await toOwner();
    row(sent.rowId).status = "publishing";
    const { settlePublish } = await run();
    expect((await settlePublish(row(sent.rowId), CON)).ok).toBe(false);
    expect(row(sent.rowId).status).toBe("withOwner");
    row(sent.rowId).status = "publishing";
    Object.assign(live, { label: "4.0", comment: "Moved to template Procedure (MOD-000001). Accepted by Ann." });
    expect((await settlePublish(row(sent.rowId), CON)).ok).toBe(true);
  });
});

describe("rejected", () => {
  it("goes back with this round's comments, in a round of its own, and comes back with the answers", async () => {
    const { task, sent } = await toOwner();
    const { rejectDoc, sendBack, lookForResults } = await run();
    const no1 = await rejectDoc(sent, [{ id: "c-001", round: 1, kind: "formatting", where: "Page 2", text: "Table cut off", by: "Ann", at: "" }], ANN);
    const [again] = await sendBack(task, [no1], [no1], CON);
    expect(again).toMatchObject({ status: "converting", round: 2, check: null });
    const q = JSON.parse(new TextDecoder().decode(at(`${task.folder}/rounds/r2/request.json`)!.bytes));
    expect(q).toMatchObject({ round: 2, documents: [{ docKey: "D0001", feedback: [{ commentId: "c-001", category: "formatting" }] }] });
    convert(task, 2, TEXT, { feedbackResponse: [{ commentId: "c-001", outcome: "addressed", note: "Wider" }] });
    const back = (await lookForResults(task, [again], AT, () => undefined)).docs[0];
    expect(back.comments[0]).toMatchObject({ outcome: "addressed", note: "Wider" });
  });
  it("a round that cannot be written leaves them rejected", async () => {
    const { task, sent } = await toOwner();
    const { rejectDoc, sendBack } = await run();
    const no1 = await rejectDoc(sent, [], ANN);
    h.refuse.add("request.json");
    await expect(sendBack(task, [no1], [no1], CON)).rejects.toThrow("start signal");
    expect(row(no1.rowId)).toMatchObject({ status: "rejected", round: 1 });
  });
});

describe("ending a task", () => {
  it("frees what is not published, clears the folder and keeps the history", async () => {
    const { task, sent } = await toOwner();
    const { endTask } = await run();
    await endTask(task.no, CON);
    expect([row(sent.rowId).status, row(sent.rowId).reason, task1().status]).toEqual(["removed", "The task was ended by Con.", "closed"]);
    expect([...files.keys()].some((k) => k.includes("mod-000001"))).toBe(false);
    expect(task1().log[task1().log.length - 1]).toMatchObject({ by: "Con", what: "Task ended: 1 with the owner" });
    await expect(endTask(task.no, CON)).rejects.toThrow("ended already");
  });
  it("not while a document is being published, and not when the folder will not go", async () => {
    const { task, sent } = await toOwner();
    const { endTask } = await run();
    row(sent.rowId).status = "publishing";
    await expect(endTask(task.no, CON)).rejects.toThrow("being published");
    row(sent.rowId).status = "withOwner";
    h.refuse.add("lock");
    await expect(endTask(task.no, CON)).rejects.toThrow("open in Word");
    expect([row(sent.rowId).status, task1().status]).toEqual(["withOwner", "open"]);
  });
});
