// Moving a document to a new template: the measurement before the build
// (Ben, 2026-12-30; docs/backlog.md, "moving approved documents to new
// templates"). What a design cannot guess: when ANOTHER Word file's
// content is written over a document, which of the document's columns
// change, can they be put back inside the same check-out, and is the
// result ONE new version that reads the right number?
//
// It works on a COPY of a real document, so the columns, the terms, the
// people and the quick parts are the site's own; both documents picked
// are only read. One question a step (sharepoint-writes.md).

import { clear, el } from "../../../shared/ui/dom";
import { browserInflate } from "../../../shared/export/xlsx";
import { changeLine, changedColumns, columnsToHold, putBack, readColumns, renamedTerms } from "./columnSnapshot";
import { bytesFromConnector, describeAnswer } from "./connectorBytes";
import { driveIdFor, presignedUrls } from "./data";
import { buildDocSearch, DocHit } from "./docSearch";
import type { DocLibrary } from "./docsStore";
import { readDocx, valuesInside } from "./docxText";
import { sizeLanded, sizeMismatchWords } from "./landedCheck";
import { loadLibraryFields } from "./libraryFields";
import { libRoleInternal, spErrorText, splitAddWrites, validateItemErrors } from "./model";
import { publishReaderFacing } from "./publish";
import { DocRow, transformPdfUrl } from "./rows";
import {
  checkOutFile,
  connectorCreateFileBinary,
  connectorFileIdFor,
  connectorGetFileContent,
  connectorPatchItem,
  connectorUpdateFile,
  copyFileTo,
  fetchFileByUid,
  fetchFileInfo,
  fetchFileItemId,
  fetchFileUid,
  fetchFileVersions,
  fetchListItem,
  fetchListRoot,
  fetchListRules,
  fetchVersionLabel,
  recycleFile,
  siteRelativePath,
  SpResult,
  undoCheckOut,
  validateUpdateListItem,
} from "./sp";
import { checkInStamped } from "./versionStamp";
import type { ProbeStep } from "./writeProbe";

export interface TemplateProbeInput {
  site: string;
  /** The document to stand in for one being moved: a copy is made. */
  doc: { uniqueId: string; lib: DocLibrary };
  /** The Word file whose content goes over the copy: one on the new
   *  template, with other people, dates and terms than the first. */
  other: { uniqueId: string; lib: DocLibrary };
  /** An ingestion library, to see what a file waiting there shows. */
  holding: DocLibrary | null;
}

export interface TemplateProbeResult {
  /** The PDFs SharePoint makes, side by side: "" = none. */
  waiting: string;
  after: string;
  /** Recycle what the test made. "" = all gone, else what is left. */
  remove(): Promise<string>;
}

const why = (r: SpResult): string => validateItemErrors(r.data).map((e) => `${e.field}: ${e.message}`).join("; ") || spErrorText(r.status).slice(0, 300) || "refused";

export async function runTemplateProbe(input: TemplateProbeInput, onStep: (s: ProbeStep) => void): Promise<TemplateProbeResult> {
  const { site } = input;
  const made: string[] = [];
  const step = (name: string, ok: boolean, detail: string): boolean => {
    onStep({ name, ok, detail });
    return ok;
  };
  const out: TemplateProbeResult = {
    waiting: "",
    after: "",
    remove: async () => {
      const left: string[] = [];
      for (const url of [...made]) {
        await undoCheckOut(site, url).catch(() => undefined);
        const r = await recycleFile(site, url);
        if (r.ok || /not exist|not found|404/i.test(r.status)) made.splice(made.indexOf(url), 1);
        else left.push(url.slice(url.lastIndexOf("/") + 1));
      }
      return left.join(", ");
    },
  };
  const read = async (url: string): Promise<Uint8Array> => {
    const r = await connectorGetFileContent(site, connectorFileIdFor(site, url));
    if (!r.ok) throw new Error(spErrorText(r.status));
    const bytes = bytesFromConnector(r.data, "PK");
    if (bytes === null) throw new Error(`the answer was ${describeAnswer(r.data)}, not a Word file`);
    return bytes;
  };
  const pdfOf = async (listId: string, url: string): Promise<string> => {
    const [drive, uid] = await Promise.all([driveIdFor(site, listId), fetchFileUid(site, url)]);
    if (drive === "" || uid === "") return "";
    const p = await presignedUrls(site, drive, { uniqueId: uid } as DocRow);
    return transformPdfUrl(p.thumbUrl, "docx");
  };

  try {
    // ---- the two files ----------------------------------------------------
    const listId = input.doc.lib.listId;
    const [a, b, root, rules, fieldsRes] = await Promise.all([
      fetchFileByUid(site, input.doc.uniqueId),
      fetchFileByUid(site, input.other.uniqueId),
      fetchListRoot(site, listId),
      fetchListRules(site, listId),
      loadLibraryFields(site, listId),
    ]);
    const rule = (rules.data ?? {}) as { EnableModeration?: unknown; EnableMinorVersions?: unknown };
    const folder = String(((root.data ?? {}) as { ServerRelativeUrl?: unknown }).ServerRelativeUrl ?? "");
    const word = (n: string) => /\.docx$/i.test(n);
    if (!step("The two documents", a.error === "" && b.error === "" && word(a.name) && word(b.name), a.error !== "" || b.error !== "" ? spErrorText(a.error || b.error) : !word(a.name) || !word(b.name) ? "both must be .docx files" : `“${a.name}” is copied; the content of “${b.name}” goes over the copy`)) return out;
    if (!step("The library", folder !== "" && rules.ok && fieldsRes.ok, folder !== "" && rules.ok && fieldsRes.ok ? `content approval ${rule.EnableModeration === true ? "on" : "off"}, ${rule.EnableMinorVersions === true ? "major and minor versions" : "major versions only"}` : spErrorText(root.ok ? (rules.ok ? fieldsRes.status : rules.status) : root.status))) return out;
    const fields = columnsToHold(fieldsRes.fields, input.doc.lib.config.columns.map((c) => c.internal));
    const stampCol = libRoleInternal(input.doc.lib.config.columns, "dmsVersion");

    // ---- a copy, published, to stand in for the document --------------------
    const stamp = Date.now();
    const url = `${folder}/LeanBoard template test ${stamp}.docx`;
    const cp = await copyFileTo(site, a.url, url);
    if (cp.ok) made.push(url);
    if (!step("Copy the document", cp.ok, cp.ok ? "the original is not touched" : why(cp))) return out;
    const idOf = async () => ((await fetchFileItemId(site, url)).data ?? {}) as { Id?: unknown; GUID?: unknown };
    const item = await idOf();
    const itemId = Number(item.Id ?? 0);
    if (itemId === 0) return step("The copy's record", false, "its id could not be read"), out;
    const publish = async (words: string, major: boolean): Promise<string> => {
      const cin = await checkInStamped({ site, listId, itemId, serverUrl: url, comment: `LeanBoard template test: ${words}`, words, major, publishes: true, quiet: true });
      if (!cin.ok) return `the check-in was refused: ${why(cin)}`;
      if (rule.EnableModeration === true) {
        const pub = await publishReaderFacing(site, listId, itemId, url, `LeanBoard template test: ${words}`);
        if (!pub.ok) return `the publish was refused: ${spErrorText(pub.status).slice(0, 200)}`;
      }
      return cin.stamp !== "" ? `DMS Version or Title was refused: ${cin.stamp}` : "";
    };
    const out1 = await checkOutFile(site, url);
    if (!out1.ok && !/already checked out/i.test(spErrorText(out1.status))) return step("Check out the copy", false, why(out1)), out;
    const first = await publish("before", true);
    const before = await fetchVersionLabel(site, url);
    if (!step("Publish the copy", first === "", first === "" ? `it is at ${before}` : first)) return out;
    const typeOf = async () => String((((await fetchListItem(site, listId, itemId)).data ?? {}) as { ContentTypeId?: unknown }).ContentTypeId ?? "");
    const [held, heldType] = [await readColumns(site, listId, itemId, fields), await typeOf()];
    const filled = [...held.values()].filter((c) => c.key !== "");
    step("Columns to keep", filled.length > 0, `${filled.length} of ${held.size} hold a value: ${filled.map((c) => c.title).join(", ")}`);

    // ---- the other file's content over it -----------------------------------
    const bytes = await read(b.url);
    const theirs = await readDocx(bytes, browserInflate);
    // a file that carries nothing overwrites nothing, and proves nothing
    // about people, dates and terms: said, not left to be noticed
    const inFile = valuesInside(theirs.parts, fields.map((f) => f.internal));
    const some = inFile.columns.length + inFile.terms > 0;
    step(
      "Values the other file carries",
      some,
      some
        ? [fields.filter((f) => inFile.columns.includes(f.internal)).map((f) => f.title).join(", "), inFile.terms > 0 ? `${inFile.terms} ${inFile.terms === 1 ? "term" : "terms"}` : ""].filter((x) => x !== "").join("; ")
        : "none, so this run cannot show what happens to people, dates and terms. Pick a file whose own are filled in"
    );
    const versionsBefore = (((await fetchFileVersions(site, url)).data ?? {}) as { value?: unknown[] }).value?.length ?? -1;
    const co = await checkOutFile(site, url);
    if (!step("Check out", co.ok, co.ok ? "checked out" : why(co))) return out;
    const up = await connectorUpdateFile(site, connectorFileIdFor(site, url), bytes);
    const landed = Number(((await fetchFileInfo(site, url)).data as { Length?: unknown } | null)?.Length ?? -1);
    const same = await idOf();
    const kept = Number(same.Id ?? 0) === itemId && String(same.GUID ?? "") === String(item.GUID ?? "");
    if (!step("Replace the content", up.ok && kept && sizeLanded("docx", bytes.length, landed), !up.ok ? why(up) : !kept ? "the record was NOT kept" : sizeLanded("docx", bytes.length, landed) ? `${Math.round(bytes.length / 1024)} KB, the same record` : sizeMismatchWords("docx", bytes.length, landed))) return out;

    const changes = changedColumns(held, await readColumns(site, listId, itemId, fields));
    step("Columns the new file changed", true, changes.length === 0 ? "none" : `${changes.length}. ${changes.map(changeLine).join("; ")}`);
    const newType = await typeOf();
    step("Content type", newType === heldType, newType === heldType ? "unchanged" : `CHANGED from ${heldType} to ${newType}`);

    // ---- put back, in the same check-out --------------------------------------
    if (changes.length > 0) {
      const { writes, cannot } = putBack(changes);
      const { formValues, patch } = splitAddWrites(writes);
      const refusals: string[] = cannot.map((t) => `${t}: this type of column cannot be written`);
      if (formValues.length > 0) {
        const w = await validateUpdateListItem(site, listId, itemId, formValues, false);
        if (!w.ok || validateItemErrors(w.data).length > 0) refusals.push(why(w));
      }
      if (Object.keys(patch).length > 0) {
        const w = await connectorPatchItem(site, listId, itemId, patch);
        if (!w.ok) refusals.push(why(w));
      }
      const still = changedColumns(held, await readColumns(site, listId, itemId, fields));
      step("Put them back", still.length === 0 && refusals.length === 0, still.length === 0 && refusals.length === 0 ? "every column holds what it held" : [...refusals, ...still.map((c) => `still wrong: ${changeLine(c)}`)].join("; "));
    }

    // ---- one version, the right number -----------------------------------------
    const second = await publish("after", true);
    const now = await fetchVersionLabel(site, url);
    const versionsAfter = (((await fetchFileVersions(site, url)).data ?? {}) as { value?: unknown[] }).value?.length ?? -1;
    const end = await readColumns(site, listId, itemId, fields);
    const one = versionsBefore >= 0 && versionsAfter === versionsBefore + 1;
    step("Check in and publish", second === "" && one, second !== "" ? second : `from ${before} to ${now}, ${one ? "one new version" : `${versionsAfter - versionsBefore} new versions`}`);
    if (stampCol !== "") step("DMS Version", (end.get(stampCol)?.shown ?? "") === `${now} (after)`, `reads “${end.get(stampCol)?.shown ?? ""}” at ${now}`);
    const late = changedColumns(held, end, [stampCol, "Title"]);
    step("Columns after publishing", late.length === 0, late.length === 0 ? "every column holds what it held" : late.map(changeLine).join("; "));

    const misnamed = renamedTerms(held, end);
    step("The terms' names", misnamed.length === 0, misnamed.length === 0 ? "every term reads as it did" : misnamed.map(changeLine).join("; "));

    // ---- the words, and what SharePoint wrote inside the file --------------------
    const mine = await readDocx(await read(url), browserInflate);
    const words = mine.paragraphs.join("\n") === theirs.paragraphs.join("\n");
    step("The words", words, words ? `${mine.paragraphs.length} paragraphs, the same as the other file's` : `they differ: ${mine.paragraphs.length} paragraphs against ${theirs.paragraphs.length} (a title or number shown in the body counts)`);
    const inside = [...mine.parts].filter(([, x]) => x.includes(`${now} (after)`)).map(([n]) => n);
    step("The number inside the file", stampCol === "" || inside.length > 0, stampCol === "" ? "this library has no DMS Version column" : inside.length > 0 ? `found in ${inside.join(", ")}` : "not in the file SharePoint gave back");

    // ---- what a file waiting to be accepted shows ----------------------------------
    if (input.holding !== null) {
      const hr = await fetchListRoot(site, input.holding.listId);
      const hold = String(((hr.data ?? {}) as { ServerRelativeUrl?: unknown }).ServerRelativeUrl ?? "");
      const name = `LeanBoard template test ${stamp} (waiting).docx`;
      const mk = hold !== "" ? await connectorCreateFileBinary(site, siteRelativePath(site, hold), name, bytes) : hr;
      if (mk.ok) made.push(`${hold}/${name}`);
      step("A copy waiting in the ingestion library", mk.ok, mk.ok ? "its preview is on the left below" : why(mk));
      if (mk.ok) out.waiting = await pdfOf(input.holding.listId, `${hold}/${name}`).catch(() => "");
    }
    if (out.waiting === "") out.waiting = await pdfOf(input.other.lib.listId, b.url).catch(() => "");
    out.after = await pdfOf(listId, url).catch(() => "");
    step("Two previews", out.waiting !== "" && out.after !== "", out.waiting !== "" && out.after !== "" ? "below, side by side" : "SharePoint returned no PDF for one of them");
  } catch (e) {
    step("Stopped", false, spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 300));
  }
  return out;
}

export interface TemplateProbeUi {
  site: string;
  libraries: DocLibrary[];
  docIdInternal: string;
  /** A test page gives its own. */
  run?: typeof runTemplateProbe;
  find?: Parameters<typeof buildDocSearch>[0]["find"];
}

/** The two searches, the button and what came back. */
export function mountTemplateProbe(box: HTMLElement, o: TemplateProbeUi): void {
  clear(box);
  const picked: { doc: DocHit | null; other: DocHit | null } = { doc: null, other: null };
  const go = el("button", "app-btn", "Test template change") as HTMLButtonElement;
  go.type = "button";
  let running = false;
  const sync = () => {
    const left = [picked.doc === null ? "a document to copy" : "", picked.other === null ? "a document on the new template" : ""].filter((x) => x !== "");
    go.disabled = running || left.length > 0;
    go.title = left.length > 0 ? `Still needed: ${left.join(", ")}` : "";
  };
  const field = (label: string, key: "doc" | "other", libraries: DocLibrary[]) => {
    const wrap = el("div", "app-docs-pairside");
    const said = el("div", "app-field-hint", "Nothing picked");
    const search = buildDocSearch({
      site: o.site,
      libraries,
      docIdInternal: o.docIdInternal,
      excludeUniqueId: "",
      placeholder: "Search by name…",
      noneWords: "No documents match",
      ...(o.find !== undefined ? { find: o.find } : {}),
      onPick: (hit) => {
        picked[key] = hit;
        said.textContent = `Picked: ${hit.name}`;
        sync();
      },
    });
    wrap.append(el("div", "app-field-label", label), search.el, said);
    return wrap;
  };
  const controlled = o.libraries.filter((l) => l.libType === "standard" || l.libType === "revision" || l.libType === "working");
  const results = el("div", "");
  const row = el("div", "app-docs-siterow");
  row.appendChild(go);
  const fields = el("div", "app-docs-pair");
  fields.append(field("Document to copy", "doc", controlled), field("Word file on the new template", "other", o.libraries.filter((l) => l.libType !== "ingestion")));
  box.append(fields, row, results);
  sync();

  go.addEventListener("click", () => {
    const { doc, other } = picked;
    if (running || doc === null || other === null) return;
    running = true;
    sync();
    go.textContent = "Testing…";
    clear(results);
    const list = el("div", "app-dept-list");
    results.appendChild(list);
    const lines: string[] = [];
    void (o.run ?? runTemplateProbe)({ site: o.site, doc, other, holding: o.libraries.find((l) => l.libType === "ingestion") ?? null }, (s) => {
      lines.push(`${s.ok ? "✓" : "⚠"} ${s.name}: ${s.detail}`);
      const line = el("div", `app-docs-health app-docs-health-${s.ok ? "info" : "warn"}`);
      line.append(el("span", "app-docs-healthmark", s.ok ? "✓" : "⚠"), el("span", "app-docs-healthtitle", s.name), el("span", "app-field-hint", s.detail));
      list.appendChild(line);
    }).then((r) => {
      running = false;
      go.textContent = "Test template change";
      sync();
      if (r.waiting !== "" || r.after !== "") {
        const pair = el("div", "app-docs-pair");
        for (const [title, src] of [["The new file, waiting", r.waiting], ["The document after the change", r.after]]) {
          const side = el("div", "app-docs-pairside");
          side.appendChild(el("div", "app-field-label", title));
          if (src === "") side.appendChild(el("div", "app-field-hint", "No preview"));
          else {
            const frame = el("iframe", "app-docs-pairframe") as HTMLIFrameElement;
            frame.title = title;
            frame.src = `${src}#page=1`;
            side.appendChild(frame);
          }
          pair.appendChild(side);
        }
        results.appendChild(pair);
      }
      const foot = el("div", "app-docs-siterow");
      const copy = el("button", "app-btn", "Copy results") as HTMLButtonElement;
      copy.type = "button";
      copy.addEventListener("click", () => {
        void import("../../../shared/ui/clipboard").then(({ copyText }) => copyText(lines.join("\n"))).then((ok) => {
          copy.textContent = ok ? "Copied" : "Could not copy";
        });
      });
      const remove = el("button", "app-btn", "Remove the test files") as HTMLButtonElement;
      remove.type = "button";
      const said = el("span", "app-field-hint");
      remove.addEventListener("click", () => {
        remove.disabled = true;
        said.textContent = "Removing…";
        void r.remove().then((left) => {
          remove.disabled = left === "";
          said.textContent = left === "" ? "Removed to the recycle bin." : `Not removed: ${left}. Try again, or delete it in SharePoint.`;
        });
      });
      foot.append(copy, remove, said);
      results.appendChild(foot);
    });
  });
}
