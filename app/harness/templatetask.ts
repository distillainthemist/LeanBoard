// Moving documents to a new template (2026-12-30): the REAL screens, run
// and store over a SharePoint held in this page. "New task" makes a task
// of eight documents; "Convert" plays the converter (one paragraph lost,
// one picture lost, one it cannot do); "As the owner" opens what an owner
// gets in Document tasks. ?hold=<ms> slows every
// call; ?as=ann signs in as the documents' owner; window.refuse = "CheckIn" refuses the calls that match.
import "../src/style.css";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { writeZip } from "../../shared/export/xlsx";
import type { DocLibrary } from "../src/docs/docsStore";
import type { DocRow } from "../src/docs/rows";

const SITE = "https://example.sharepoint.com/sites/dms";
const ROOT = "/sites/dms";
const LISTS: Record<string, string> = { "11111111-aaaa-4aaa-8aaa-111111111111": "Standards", "22222222-aaaa-4aaa-8aaa-222222222222": "Holding", "33333333-aaaa-4aaa-8aaa-333333333333": "Templates" };
const [STD, HOLD, TPL] = Object.keys(LISTS);
const q = new URLSearchParams(location.search);
const wait = Number(q.get("hold") ?? 60);
const enc = (s: string) => new TextEncoder().encode(s);
const docx = (paras: string[], pictures = 0) =>
  writeZip([{ name: "word/document.xml", data: enc(`<w:document><w:body>${paras.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join("")}${"<w:p><w:drawing></w:drawing></w:p>".repeat(pictures)}</w:body></w:document>`) }]);
const COLS = [["Title", "Text"], ["DMSVersion", "Text"], ["DMSTemplate", "Text"], ["DMSTemplateVersion", "Text"], ["DMSTemplateID", "Text"], ["Owner", "User"], ["DocType", "Text"]] as const;
const ROLES: Record<string, string> = { DMSVersion: "dmsVersion", DMSTemplate: "template", DMSTemplateVersion: "templateVersion", DMSTemplateID: "templateId", Owner: "owner", DocType: "docType" };

interface F { url: string; list: string; id: number; uid: string; bytes: Uint8Array; item: Record<string, unknown>; label: string; out: boolean; comment: string; was?: Partial<F> }
const files: F[] = [];
let n = 0;
const listOf = (url: string) => Object.keys(LISTS).find((l) => url.startsWith(`${ROOT}/${LISTS[l]}/`)) ?? "";
const put = (url: string, bytes: Uint8Array, item: Record<string, unknown> = {}, label = "1.0"): F => {
  const f: F = { url, list: listOf(url), id: ++n, uid: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, bytes, item, label, out: false, comment: "" };
  files.splice(0, files.length, ...files.filter((x) => x.url !== url), f);
  return f;
};
const find = (url: string) => files.find((f) => f.url.toLowerCase() === decodeURIComponent(url).toLowerCase());
const W = window as unknown as { refuse?: string; __harnessExecute: (r: unknown) => unknown; __files: F[] };
W.__files = files;
const ok = (data: unknown = {}) => ({ success: true, data });
const no = (message: string) => ({ success: false, error: { message } });

const row = (f: F) => ({
  ID: String(f.id), FSObjType: "0", FileLeafRef: f.url.split("/").pop(), FileRef: f.url, UniqueId: `{${f.uid}}`, "Modified.": "2026-12-01T00:00:00Z", _UIVersionString: f.label,
  ...f.item, CheckoutUser: f.out ? [{ title: "Ann Lee", email: "ann@example.test" }] : "", Owner: f.item.OwnerId ? [{ title: "Ann Lee", email: "ann@example.test" }] : "",
});
const page = (title: string, f: F | undefined) => `data:text/html,${encodeURIComponent(`<body style="font:14px sans-serif;padding:20px"><h3>${title}</h3><p>${f?.url.split("/").pop() ?? "nothing"}</p><p>Version ${f?.item.DMSVersion ?? "-"}</p>`)}`;

W.__harnessExecute = async (req) => {
  await new Promise((r) => setTimeout(r, wait));
  const op = (req as { connectorOperation: { operationName: string; parameters: Record<string, unknown> } }).connectorOperation;
  const p = op.parameters;
  const refused = (what: string) => (W.refuse ?? "") !== "" && what.includes(W.refuse as string);
  const byId = (id: unknown) => find(`${ROOT}${decodeURIComponent(decodeURIComponent(String(id))).replace(/\+/g, " ")}`);
  if (refused(op.operationName)) return no("Refused by the harness");
  if (/GetFileContent/.test(op.operationName)) return byId(p.id) ? ok(byId(p.id)!.bytes) : no("404 not found");
  if (/UpdateFile/.test(op.operationName)) {
    const f = byId(p.id)!;
    f.bytes = Uint8Array.from(atob(String(p.body)), (c) => c.charCodeAt(0));
    Object.assign(f.item, { Title: "", DocType: "", DMSVersion: "" });
    return ok();
  }
  if (op.operationName === "PatchItem") return ok();
  if (op.operationName !== "HttpRequest") return ok();
  const r = p.parameters as { method: string; uri: string; body?: string };
  const uri = decodeURIComponent(r.uri);
  if (refused(uri)) return no("Refused by the harness");
  const quoted = /decodedurl='([^']*)'/i.exec(uri)?.[1] ?? "";
  const list = /lists\(guid'([^']+)'\)/.exec(uri)?.[1] ?? "";
  if (/RenderListDataAsStream/.test(uri)) {
    const q2 = JSON.parse(r.body ?? "{}").parameters as { ViewXml: string; FolderServerRelativeUrl?: string };
    const ids = [...q2.ViewXml.matchAll(/<Value Type="Counter">(\d+)</g)].map((m) => Number(m[1]));
    return ok({ Row: files.filter((f) => f.list === list && (ids.length === 0 || ids.includes(f.id)) && f.url.startsWith(q2.FolderServerRelativeUrl ?? "")).map(row) });
  }
  if (/CopyFileByPath/.test(uri)) {
    const b = JSON.parse(r.body ?? "{}") as { srcPath: { DecodedUrl: string }; destPath: { DecodedUrl: string } };
    const from = find(new URL(b.srcPath.DecodedUrl).pathname)!;
    put(decodeURIComponent(new URL(b.destPath.DecodedUrl).pathname), from.bytes, { ...from.item });
    return ok();
  }
  if (/Folders\/AddUsingPath/i.test(uri)) return ok({ Exists: true });
  if (/Files\/AddUsingPath/i.test(uri)) {
    const folder = /GetFolderByServerRelativePath\(decodedurl='([^']*)'/i.exec(uri)?.[1] ?? "";
    const name = /Files\/AddUsingPath\(decodedurl='([^']*)'/i.exec(uri)?.[1] ?? "";
    put(`${folder}/${name}`, enc(r.body ?? ""));
    return ok();
  }
  if (/recycle/i.test(uri)) {
    files.splice(0, files.length, ...files.filter((f) => !f.url.startsWith(quoted)));
    return ok();
  }
  if (/v2\.0\/drives|drives\//.test(uri)) {
    const f = files.find((x) => uri.includes(x.uid));
    return ok({ thumbnails: [{ large: { url: `${page(f?.list === HOLD ? "On the new template" : "As it is now", f)}#/transform/thumbnail` } }] });
  }
  if (/validateupdatelistitem/i.test(uri)) {
    const f = files.find((x) => x.list === list && x.id === Number(/items\((\d+)\)/i.exec(uri)?.[1]))!;
    for (const v of (JSON.parse(r.body ?? "{}").formValues ?? []) as { FieldName: string; FieldValue: string }[]) if (v.FieldName !== "_ModerationStatus") f.item[v.FieldName] = v.FieldValue;
    return ok({ value: [] });
  }
  const item = /items\((\d+)\)/i.exec(uri);
  if (item) return ok({ ...files.find((x) => x.list === list && x.id === Number(item[1]))?.item });
  if (/\/fields/i.test(uri)) return ok({ value: COLS.map(([i, t]) => ({ InternalName: i, Title: i, TypeAsString: t, Hidden: false, ReadOnlyField: false })) });
  if (/RootFolder/i.test(uri)) return ok({ ServerRelativeUrl: `${ROOT}/${LISTS[list]}` });
  if (list !== "") return ok({ Id: list, EnableModeration: list === STD, EnableMinorVersions: list === STD, EnableVersioning: true, ForceCheckout: list === STD, ParentWebUrl: ROOT });
  const f = /GetFileById\('([^']+)'\)/i.test(uri) ? files.find((x) => x.uid === /GetFileById\('([^']+)'\)/i.exec(uri)![1]) : find(quoted);
  if (f === undefined) return uri.includes("GetFile") ? no("404 not found") : ok({ value: [], id: "d1" });
  if (/CheckOut\(/i.test(uri)) {
    f.was = { bytes: f.bytes, item: { ...f.item } };
    f.out = true;
    return ok();
  }
  if (/UndoCheckOut/i.test(uri)) return Object.assign(f, f.was, { out: false }), ok();
  if (/\/CheckIn$/i.test(uri)) {
    Object.assign(f, { out: false, label: `${Math.floor(Number(f.label)) + 1}.0`, comment: (JSON.parse(r.body ?? "{}") as { comment?: string }).comment ?? "" });
    return ok();
  }
  if (/\/Approve$/i.test(uri)) return ok();
  if (/ListItemAllFields/i.test(uri)) return ok({ Id: f.id, GUID: f.uid, ...f.item });
  return ok({ ServerRelativeUrl: f.url, Name: f.url.split("/").pop(), UniqueId: f.uid, UIVersionLabel: f.label, Length: f.bytes.length, CheckOutType: f.out ? 0 : 2, CheckInComment: f.comment });
};

const TEXT = ["Purpose", "Keep people clear of the crane while a load is moving.", "Isolate the crane at the main breaker before any work begins.", "Wear gloves", "Records are kept for seven years in the maintenance system."];
put(`${ROOT}/Templates/Standard procedure.docx`, docx(["Template"]), {}, "3.0");
put(`${ROOT}/Templates/Work instruction.docx`, docx(["Template"]), {}, "1.2");
const NAMES = ["Crane operation", "Furnace charging work standard", "Potline KPI definitions manual", "Metal despatch procedure with a rather long name for its row", "Ladle preheating", "Confined space entry", "Hot work permit", "Forklift pre-start check"];
for (const [i, name] of NAMES.entries())
  put(`${ROOT}/Standards/${name}.docx`, docx(TEXT, 2), { Title: name, OwnerId: 3, DocType: "Procedure", DMSVersion: "3.0", ...(i === 7 ? { DMSTemplate: "Standard procedure", DMSTemplateVersion: "3.0", DMSTemplateID: files[0].uid } : i === 6 ? { DMSTemplate: "Standard procedure", DMSTemplateVersion: "2.0", DMSTemplateID: files[0].uid } : {}) }, i === 5 ? "3.1" : "3.0");
put(`${ROOT}/Standards/Old form.doc`, enc("x"), {}, "1.0");

const lib = (listId: string, libType: string): DocLibrary =>
  ({ rowId: "", listId, siteUrl: SITE, name: LISTS[listId], libType, config: { title: "", statusColors: {}, renditionPath: "", columns: COLS.map(([internal]) => ({ internal, label: "", available: true, inDefault: true, role: ROLES[internal] ?? "", termSetId: "" })) } }) as unknown as DocLibrary;
const libs = [lib(STD, "standard"), lib(TPL, "template")];
const host = document.getElementById("host")!;
const line = document.createElement("div");
line.style.cssText = "flex-basis:100%;font-size:12px";

document.head.appendChild(Object.assign(document.createElement("style"), { textContent: LTK_BASE_CSS }));
void (async () => {
  const { saveAppDocsConfig, saveDocLibrary } = await import("../src/docs/docsStore");
  const { emptyAppDocsConfig } = await import("../src/docs/model");
  await saveAppDocsConfig({ ...emptyAppDocsConfig(), siteUrl: SITE });
  for (const l of [...libs, lib(HOLD, "holding")]) await saveDocLibrary(l as never);
  const { currentViewer, detectHost } = await import("../src/runtime");
  await detectHost();
  const { openNewTemplateTask } = await import("../src/docs/templateScreen");
  const { openTemplateTaskList } = await import("../src/docs/templateTaskList");
  const { listActiveDocs } = await import("../src/docs/templateStore");
  const ctx = () => ({ site: SITE, libraries: libs, holding: lib(HOLD, "holding"), ownerInternal: "Owner", docTypeInternal: "DocType", isController: true, onChanged: () => void say() });
  const say = async () => {
    line.textContent = `${currentViewer()?.name ?? "nobody"} · ${(await listActiveDocs(SITE)).map((d) => `${d.key} ${d.status}`).join(", ")}`;
  };
  const button = (label: string, onClick: () => void) => {
    const b = document.createElement("button");
    b.className = "app-btn";
    b.textContent = label;
    b.addEventListener("click", onClick);
    host.appendChild(b);
  };
  const gather = async (_f: string[], _c: number, onCount: (k: number) => void) => {
    const { parseRenderPage } = await import("../src/docs/rows");
    const rows = parseRenderPage({ Row: files.filter((f) => f.list === STD).map(row) }, STD).rows as DocRow[];
    onCount(rows.length);
    return { rows: rows.map((r) => ({ row: r, lib: libs[0] })), capped: false, error: "" };
  };
  const dlg = document.createElement("div");
  dlg.className = "app-dlghost";
  document.body.appendChild(dlg);
  button("New task", () => openNewTemplateTask({ ...ctx(), host: dlg, gather, stageOf: () => "approved", otherSite: () => false }));
  button("Tasks", () => openTemplateTaskList(ctx()));
  button("Convert", () => {
    for (const s of files.filter((f) => /\/request\.json$/.test(f.url))) {
      const o = JSON.parse(new TextDecoder().decode(s.bytes)) as { taskId: string; round: number; documents: { docKey: string; feedback: { commentId: string }[] }[] };
      const base = s.url.replace(/request\.json$/, "output/");
      for (const [i, d] of o.documents.entries()) {
        if (find(`${base}${d.docKey}.result.json`)) continue;
        const bad = o.round === 1;
        const stuck = bad && i === 3;
        const paras = bad && i === 1 ? TEXT.filter((t) => t !== "Wear gloves").map((t) => t.replace("seven", "five")) : [TEXT[2], ...TEXT.filter((_, k) => k !== 2)];
        if (!stuck) put(`${base}${d.docKey}.docx`, docx(paras, bad && i === 2 ? 1 : 2));
        put(`${base}${d.docKey}.result.json`, enc(JSON.stringify({ schemaVersion: "1.1", taskId: o.taskId, round: o.round, docKey: d.docKey, status: stuck ? "needs_attention" : "ready", checks: [], exceptions: stuck ? [{ code: "TRACKED_CHANGES", severity: "blocking", message: "The document has tracked changes that nobody has accepted." }] : i === 2 ? [{ code: "LAYOUT_RISK", severity: "warning", message: "A wide table may be cut off.", sourceLocation: "Page 4" }] : [], feedbackResponse: d.feedback.map((c) => ({ commentId: c.commentId, outcome: "addressed", note: "Put right." })) })));
      }
    }
    line.textContent = "The converter has answered.";
  });
  button("As the owner", () => {
    void Promise.all([import("../src/docs/templateReview"), listActiveDocs(SITE)]).then(([{ openTemplateReview }, all]) => {
      const mine = all.filter((d) => d.status === "withOwner");
      if (mine.length === 0) line.textContent = "Nothing waits for the owner.";
      else openTemplateReview({ ...ctx(), isController: q.get("as") !== "ann", docs: mine, at: 0, onClosed: () => void say() });
    });
  });
  host.appendChild(line);
  // ?go=1: a task already made and answered; ?go=2: …checked, and all
  // that can go with its owner
  const go = Number(q.get("go") ?? 0);
  if (go > 0) {
    const run = await import("../src/docs/templateRun");
    const { listTaskDocs } = await import("../src/docs/templateStore");
    const tpl = files[0];
    const { task } = await run.setUpTask({ site: SITE, holding: lib(HOLD, "holding"), libraries: libs, template: { uid: tpl.uid, itemId: tpl.id, name: "Standard procedure", version: "3.0" }, templateUrl: tpl.url, docTypeInternal: "DocType", name: "", words: "New template", me: { name: currentViewer()?.name ?? "", email: currentViewer()?.email ?? "" }, onStep: () => undefined, docs: files.filter((f) => f.list === STD && f.label === "3.0").map((f) => ({ listId: STD, itemId: f.id, uid: f.uid, name: f.url.split("/").pop() ?? "", serverUrl: f.url, version: "3.0" })) });
    [...host.querySelectorAll("button")].find((b) => b.textContent === "Convert")?.click();
    if (go > 1) {
      const back = await run.lookForResults(task, await listTaskDocs(task.no), { libraries: libs, holding: lib(HOLD, "holding") }, () => undefined);
      for (const d of back.docs) if (run.cannotSend(d) === "") await run.sendToOwner(task, d, { lib: libs[0], holding: lib(HOLD, "holding"), ownerInternal: "Owner" });
    }
  }
  await say();
})();
