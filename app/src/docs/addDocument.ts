// Standard Documents — Add a document (Phase 4C).
//
// Template copy only: six probe runs measured every byte carriage
// re-encoding in transit, so content never crosses the wire — the copy
// happens inside SharePoint, and what this dialog adds is the metadata.
// The write recipe is the probe's, verbatim: inherit the check-out the
// library hands a new file (or take one), text and choice through
// ValidateUpdateListItem with bNewDocumentUpdate=false, terms and dates
// through the connector's typed item surface, then check in as a minor
// version with a comment. Loaded on demand — its bytes are in nobody's
// chunk until someone presses Add.

import { publishReaderFacing } from "./publish";
import { landsPublished } from "./readerPerms";
import { clear, el } from "../../../shared/ui/dom";
import { openDialog } from "../../../shared/ui/dialog";
import { DocLibrary } from "./docsStore";
import {
  AddFieldValue,
  SiteColumn,
  fieldsFromResponse,
  isStamped,
  SYSTEM_DATE_ROLES,
  newDocumentWrites,
  todayYmd,
  sanitizeFileName,
  spErrorText,
  validateItemErrors, friendlySpError, isAccessRefusal, isThresholdRefusal } from "./model";
import { DocRow, VERSION_FIELD, buildRenderViewXml, extOf } from "./rows";
import { templateColumns, templateWrites } from "./templateStamp";
import { renderListPage } from "./data";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { helpPopup } from "../../../shared/ui/helpName";
import { BuiltEditor, buildFieldEditors, missingEditors, stillNeeded } from "./fieldEditors";
import { sizeLanded, sizeMismatchWords } from "./landedCheck";
import { loadLibraryFields } from "./libraryFields";
import { buildFilePicker } from "./filePicker";

import {
  checkOutFile,
  connectorCreateFileBinary,
  connectorPatchItem,
  copyFileTo,
  fetchFields,
  fetchFileInfo,
  siteRelativePath,
  fetchListModeration,
  fetchListRoot,
  fetchRegionalSettings,
  recycleFile,
  validateUpdateListItem,
} from "./sp";
import { checkInStamped } from "./versionStamp";

/** Required columns SharePoint fills itself on a new file. */
const ALWAYS_SET = new Set(["FileLeafRef", "LinkFilename", "LinkFilenameNoMenu", "Created", "Modified", "Author", "Editor"]);

/** The duplicate-id question could not be answered for a library — the
 *  caller stops instead of adding (2026-11-18). */
export class DocIdUnchecked extends Error {
  constructor(public readonly lib: string, public readonly why: string) {
    super(`The document ID could not be checked in ${lib} — ${why}`);
    this.name = "DocIdUnchecked";
  }
}

/** What to tell the person when the check itself failed. */
export function docIdUncheckedLine(e: unknown, nothing: string): string {
  const text = e instanceof DocIdUnchecked ? e.message : `The document ID could not be checked — ${e instanceof Error ? e.message : String(e)}`;
  return `${text}. ${nothing}`;
}

/** The document, if any, already carrying this id in one of `libs`
 *  (the column must be carried by the library; `self` excludes the
 *  document being edited).
 *
 *  A lookup that FAILS is not "no clash" (2026-11-18): it used to count
 *  as one — the feed answers a refusal as no rows plus an error — so a
 *  duplicate went through exactly where it matters, on a library past
 *  SharePoint's 5,000-item threshold with the id column unindexed. Now
 *  it throws DocIdUnchecked and the caller stops. The one exception is
 *  a library this person may not read: they cannot check it, and
 *  refusing would stop them adding anything at all. */
export async function documentIdInUse(
  site: string,
  col: string,
  value: string,
  libs: DocLibrary[],
  self: { listId: string; id: number } | null
): Promise<{ name: string; lib: string } | null> {
  const seen = new Set<string>();
  for (const l of libs) {
    const k = l.listId.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    if (!l.config.columns.some((c) => c.internal === col)) continue;
    const page = await renderListPage(site, l.listId, buildRenderViewXml({ textEquals: [{ col, value }], fields: [col], rowLimit: 3 })).catch((e: unknown) => ({
      rows: [] as DocRow[],
      error: e instanceof Error ? e.message : String(e),
    }));
    if (page.error !== "") {
      if (isAccessRefusal(page.error)) continue;
      const libName = l.config.title || l.name;
      throw new DocIdUnchecked(
        libName,
        isThresholdRefusal(page.error)
          ? "the library is past 5,000 items and its Document ID column is not indexed (a document controller indexes it in the library's settings)"
          : spErrorText(page.error).slice(0, 200)
      );
    }
    const hit = page.rows.find((r) => !(self !== null && r.listId.toLowerCase() === self.listId.toLowerCase() && r.id === self.id) && (r.values[col] ?? "").trim().toLowerCase() === value.toLowerCase());
    if (hit !== undefined) return { name: hit.name, lib: l.config.title || l.name };
  }
  return null;
}

export interface AddDocumentOpts {
  site: string;
  /** Writable working/revision libraries the user may add to. */
  targets: DocLibrary[];
  /** Libraries typed template — the only source of content. */
  templates: DocLibrary[];
  /** The site dictionary by internal name (labels, term sets). */
  dictBy: Map<string, SiteColumn>;
  /** The manager's sub-headings per library type (Part II S2) — the
   *  metadata form renders them as sections for the chosen target. */
  sectionsFor?: (libType: string) => { heading: string; columns: string[] }[];
  /** The date model (Ben, 2026-08-10): a picked importance writes the
   *  mapped cadence with the new document. Effective and review dates
   *  wait for the first approval. */
  dateModel?: {
    importanceInternal: string;
    cadenceInternal: string;
    /** importance term id (lowercased) → months. */
    cadence: Record<string, number>;
  };
  /** Styled dialog host (.app-dlghost). */
  host: HTMLElement;
  /** Every standards library — a document id must be unique across
   *  them (2026-10-26 report 13). */
  standards?: DocLibrary[];
  /** The Draft stage's term on the status column: a new document is
   *  written as a draft by the form, never picked (Ben, 2026-10-26).
   *  null = no Draft stage mapped. */
  draftStatus?: { internal: string; label: string; termId: string } | null;
  /** What a document that lands PUBLISHED is written with (a record,
   *  issue review 2026-12-17, issue 12): the Approved stage's term, and
   *  the effective-date column to stamp with today — as the Approve step
   *  does. `status` null = no Approved stage mapped; `effectiveInternal`
   *  "" = no such column. Each is written only where the library
   *  carries the column. */
  published?: { status: { internal: string; label: string; termId: string } | null; effectiveInternal: string };
  /** Called with the created document's row, after check-in. `landed`
   *  says how it stands for readers, where that is not "a draft":
   *  "published" (a record: visible at once) or "pending" (a record
   *  whose publish SharePoint would not take — a controller approves it
   *  there). */
  onCreated: (row: DocRow, landed?: "published" | "pending", pending?: { reason: string; comment: string }) => void;
  /** H2: the staging-folder source — present only for pool members and
   *  controllers with a staging library configured. Since 2026-10-27
   *  bytes DO cross the connector (the write probe: Create file with
   *  the body declared binary lands byte-exact), so the native picker
   *  is the first road and the staging folder the second. */
  upload?: {
    /** The staging library, resolved by title. */
    listId: string;
    /** Open-in-SharePoint URL for the staging library. */
    openUrl: string;
  };
}

export function openAddDocument(opts: AddDocumentOpts): void {
  const { site, host } = opts;

  // (The 4C debugging build marker is retired at Ben's ask, 2026-08-06 —
  // the dialog title is clean. If "stuck" reports return, restore a
  // visible marker FIRST: stale player bundles faked three of them.)
  let creating = false;
  const dlg = openDialog({
    host,
    title: "Add a document",
    help: helpPopup("doc.add"),
    buttons: [
      { label: "Cancel", kind: "secondary", onClick: () => { if (!creating) dlg.close(); } },
      {
        label: "Create",
        kind: "primary",
        // a THROW anywhere in the flow must become a visible failure —
        // an unhandled rejection freezes the dialog on its last status
        // line forever, indistinguishable from a hung call
        onClick: () =>
          void create().catch((e: unknown) => {
            creating = false;
            status(`Unexpected failure: ${String(e).slice(0, 300)}`, true);
            sync();
          }),
      },
    ],
    onClose: () => stopHeartbeat(),
  });
  const createBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;

  const body = dlg.body;
  body.classList.add("app-docs-addbody");

  /** A placeholder option MUST carry an explicit empty value: an
   *  <option> without one returns its TEXT as its value, and the "—"
   *  placeholder fed JSON.parse("—") — the crash behind every "stuck"
   *  create (found via the b7 throw-guard, 2026-08-04). */
  const placeholder = (sel: HTMLSelectElement, label: string) => {
    const o = el("option", "", label) as HTMLOptionElement;
    o.value = "";
    sel.appendChild(o);
  };

  // the forms engine validates dates in the SITE's short format, so the
  // site's locale is read once per dialog; en-US until it answers
  let localeId = 1033;
  void fetchRegionalSettings(site).then((r) => {
    const v = Number(((r.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0);
    if (v > 0) localeId = v;
  });

  // ---- target + template + name ----------------------------------------
  const targetSel = el("select", "app-input") as HTMLSelectElement;
  for (const t of opts.targets) {
    const o = el("option", "", t.config.title !== "" ? t.config.title : t.name) as HTMLOptionElement;
    o.value = t.listId;
    targetSel.appendChild(o);
  }

  const tplSel = el("select", "app-input") as HTMLSelectElement;
  placeholder(tplSel, "Loading templates…");
  tplSel.disabled = true;
  /** template rows by uniqueId, filled by the load below. */
  const tplRows = new Map<string, DocRow>();

  const nameInput = el("input", "app-input") as HTMLInputElement;
  nameInput.placeholder = "Document name (extension comes from the template)";
  const nameExt = el("span", "app-field-hint");

  const fieldRow = (label: string, control: HTMLElement, extra?: HTMLElement) => {
    const wrap = el("div", "app-docs-addfield");
    wrap.appendChild(el("div", "app-field-label", label));
    wrap.appendChild(control);
    if (extra) wrap.appendChild(extra);
    return wrap;
  };
  // always shown, even with one option — WHERE a document lands is
  // information the person adding it should see, not infer (Ben,
  // 2026-08-04)
  body.appendChild(helpName("doc.add.library", fieldRow("Into library", targetSel)));

  // ---- content source (H2): a template copy, or a STAGED upload --------
  let mode: "template" | "upload" | "device" = "template";
  /** The file picked from the device (the native road, 2026-10-27). */
  let deviceFile: File | null = null;
  const tplRow = fieldRow("From template", tplSel);
  body.appendChild(tplRow);
  const stagingRows = new Map<string, DocRow>();
  const stagingSel = el("select", "app-input") as HTMLSelectElement;
  const sourceRow = (): DocRow | undefined =>
    mode === "upload" ? stagingRows.get(stagingSel.value) : mode === "template" ? tplRows.get(tplSel.value) : undefined;
  /** The content is chosen: a template, a staged file, or a device file. */
  const hasSource = (): boolean => (mode === "device" ? deviceFile !== null : sourceRow() !== undefined);
  const sourceExt = (): string => (mode === "device" ? (deviceFile !== null ? extOf(deviceFile.name) : "") : (sourceRow()?.ext ?? ""));
  {
    const seg = el("div", "app-docs-seg");
    const segTpl = el("button", "app-docs-segbtn app-docs-segbtn-on", "From a template") as HTMLButtonElement;
    const segUp = el("button", "app-docs-segbtn", "By upload") as HTMLButtonElement;
    segTpl.type = "button";
    segUp.type = "button";
    seg.append(segTpl, segUp);
    body.insertBefore(helpName("doc.add.source", fieldRow("Content source", seg)), tplRow);

    // the native road (2026-10-27): a file from the device goes straight
    // into the library through the connector's Create file, the body
    // declared binary — measured byte-exact by the write probe
    const picker = buildFilePicker({
      invite: "Drop the file here, or",
      onPick: (f) => {
        deviceFile = f;
        // the connector carries files up to 100 MB (its reference) — a
        // larger one is refused here, the upload folder named
        if (f !== null && f.size > 100 * 1048576) {
          deviceFile = null;
          picker.reset();
          picker.note(`${f.name} is ${Math.round(f.size / 1048576)} MB — the app carries files up to 100 MB. Upload it through the upload folder instead.`, true);
          paintMode();
          return;
        }
        if (f !== null) {
          mode = "device";
          if (nameInput.value.trim() === "") nameInput.value = extOf(f.name) !== "" ? f.name.slice(0, -(extOf(f.name).length + 1)) : f.name;
          picker.note(f.size > 25 * 1048576 ? "A large file — the upload can take a minute or two." : "Goes straight into the library.");
        }
        paintMode();
      },
    });
    const deviceRow = helpName("doc.add.file", fieldRow("File from your device", picker.root));
    deviceRow.style.display = "none";
    body.appendChild(deviceRow);

    // the staging folder stays as the second road where it is configured
    let uploadRow: HTMLElement | null = null;
    const up = opts.upload;
    if (up !== undefined) {
      const openLink = el("a", "app-btn", "Open the upload folder ↗") as HTMLAnchorElement;
      openLink.href = up.openUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener";
      const refreshBtn = el("button", "app-btn", "⟳ Refresh") as HTMLButtonElement;
      refreshBtn.type = "button";
      placeholder(stagingSel, "Refresh to list uploaded files…");
      const upBox = el("div", "app-docs-upbox");
      upBox.append(openLink, refreshBtn, stagingSel);
      uploadRow = helpName("doc.add.folder", fieldRow("Or a file already in the upload folder", upBox));
      uploadRow.style.display = "none";
      body.appendChild(uploadRow);
      const loadStaging = () => {
        refreshBtn.disabled = true;
        void renderListPage(site, up.listId, buildRenderViewXml({ rowLimit: 30 }))
          .then((page) => {
            clear(stagingSel);
            stagingRows.clear();
            placeholder(
              stagingSel,
              page.rows.length === 0
                ? "No files in the upload folder yet — upload, then Refresh"
                : "Choose an uploaded file…"
            );
            for (const r of page.rows) {
              stagingRows.set(r.uniqueId, r);
              const o = el("option", "", r.name) as HTMLOptionElement;
              o.value = r.uniqueId;
              stagingSel.appendChild(o);
            }
            stagingSel.value = "";
          })
          .catch(() => {
            clear(stagingSel);
            placeholder(stagingSel, "Could not read the upload folder — check the staging library");
          })
          .then(() => {
            refreshBtn.disabled = false;
            sync();
          });
      };
      refreshBtn.addEventListener("click", loadStaging);
      stagingSel.addEventListener("change", () => {
        const src = stagingRows.get(stagingSel.value);
        if (src !== undefined) {
          mode = "upload";
          deviceFile = null;
          picker.reset();
          if (nameInput.value.trim() === "") {
            nameInput.value = src.ext !== "" ? src.name.slice(0, -(src.ext.length + 1)) : src.name;
          }
        }
        paintMode();
      });
    }

    const paintMode = () => {
      const uploading = mode === "upload" || mode === "device";
      segTpl.classList.toggle("app-docs-segbtn-on", mode === "template");
      segUp.classList.toggle("app-docs-segbtn-on", uploading);
      tplRow.style.display = mode === "template" ? "" : "none";
      deviceRow.style.display = uploading ? "" : "none";
      if (uploadRow !== null) uploadRow.style.display = uploading ? "" : "none";
      const ext = sourceExt();
      nameExt.textContent = ext !== "" ? `.${ext}` : "";
      sync();
    };
    segTpl.addEventListener("click", () => {
      mode = "template";
      paintMode();
    });
    segUp.addEventListener("click", () => {
      mode = deviceFile !== null ? "device" : stagingRows.get(stagingSel.value) !== undefined ? "upload" : "device";
      paintMode();
    });

  }
  body.appendChild(fieldRow("Name", nameInput, nameExt));

  // ---- metadata editors, rebuilt when the target changes ---------------
  const metaBox = el("div", "app-docs-addmeta");
  body.appendChild(metaBox);
  const statusLine = el("div", "app-docs-addstatus");
  body.appendChild(statusLine);

  let editors: BuiltEditor[] = [];
  /** Columns the LIBRARY requires that this form cannot collect
   *  (2026-10-26 reports 4 and 8): SharePoint would refuse the
   *  check-in after the file was created, leaving a checked-out
   *  orphan — so the form refuses before creating anything. */
  let uncollected: string[] = [];
  const requiredLine = el("div", "app-docs-addstatus app-docs-addstatus-warn app-docs-addrequired");
  requiredLine.hidden = true;

  const currentTarget = (): DocLibrary =>
    opts.targets.find((t) => t.listId === targetSel.value) ?? opts.targets[0];

  const labelOfEditor = (e: BuiltEditor) => opts.dictBy.get(e.field.internal)?.label || e.field.title;
  /** Painted after every change — the date-model hint under Importance. */
  const afterSync: (() => void)[] = [];
  const sync = () => {
    for (const f of afterSync) f();
    // the button waits for every required field, and says which are
    // left when the pointer rests on it (Ben, 2026-11-22)
    const still = missingEditors(editors).map(labelOfEditor);
    createBtn.disabled =
      creating ||
      !hasSource() ||
      sanitizeFileName(nameInput.value) === "" ||
      uncollected.length > 0 ||
      still.length > 0;
    createBtn.title = stillNeeded(still);
  };
  nameInput.addEventListener("input", sync);
  tplSel.addEventListener("change", () => {
    const tpl = tplRows.get(tplSel.value);
    nameExt.textContent = tpl !== undefined ? `.${tpl.ext}` : "";
    sync();
  });

  const buildEditors = async () => {
    const lib = currentTarget();
    editors = [];
    clear(metaBox);
    metaBox.appendChild(el("div", "app-loading-line", "Reading the library's columns…"));
    // both required flags (the field's and the content type's)
    const { fields } = await loadLibraryFields(site, lib.listId);
    // the SHARED editors (fieldEditors.ts, extracted for 5H1's
    // edit-properties form): dictionary order, pool-bound person
    // pickers, the placeholder/value="" lesson — one implementation,
    // verified once
    editors = buildFieldEditors({
      site,
      box: metaBox,
      fields,
      columns: lib.config.columns,
      dictBy: opts.dictBy,
      onChange: sync,
      // the target picks the type, the type picks the sections
      sections: opts.sectionsFor?.(lib.libType),
    });
    // a required column with no editor would be refused at check-in
    // (the system-managed dates stamp themselves, so they never count)
    const collected = new Set(editors.map((e) => e.field.internal));
    const draftCol = opts.draftStatus?.internal ?? "";
    uncollected = fields
      .filter((f) => f.required && !collected.has(f.internal) && !SYSTEM_DATE_ROLES.has(opts.dictBy.get(f.internal)?.role ?? "") && !ALWAYS_SET.has(f.internal) && !isStamped(f.internal, opts.dictBy.get(f.internal)?.role ?? "") && f.internal !== draftCol)
      .map((f) =>
        opts.dictBy.get(f.internal)?.role === "status"
          ? `${opts.dictBy.get(f.internal)?.label || f.title} (map the Draft stage under Settings → Documents → Lifecycle so the form can write it)`
          : opts.dictBy.get(f.internal)?.label || f.title
      );
    requiredLine.hidden = uncollected.length === 0;
    requiredLine.textContent =
      uncollected.length === 0
        ? ""
        : `This library requires ${uncollected.length === 1 ? "a column" : "columns"} this form does not collect: ${uncollected.join(", ")}. SharePoint would refuse the document — a document controller can make ${uncollected.length === 1 ? "it" : "them"} optional in the library settings, or add ${uncollected.length === 1 ? "it" : "them"} to the site dictionary and this library's columns.`;
    metaBox.insertBefore(requiredLine, metaBox.firstChild);
    // the date model, said where it is driven (2026-10-26 report 1)
    afterSync.length = 0;
    const dm = opts.dateModel;
    if (dm !== undefined && dm.importanceInternal !== "") {
      const impEd = editors.find((e) => e.field.internal === dm.importanceInternal);
      const impRow = Array.from(metaBox.querySelectorAll<HTMLElement>(".app-docs-addfield")).find(
        (w) => w.dataset.internal === dm.importanceInternal
      );
      if (impEd !== undefined && impRow !== undefined) {
        const hint = el("div", "app-field-hint app-docs-datehint");
        impRow.appendChild(hint);
        const paintHint = () => {
          const v = impEd.read();
          const months = dm.cadence[(v.termId ?? "").toLowerCase()];
          hint.textContent =
            months !== undefined && months > 0
              ? `Sets the review cadence — ${v.label ?? ""}: every ${months} months. The next review date is counted from the effective date, stamped at approval.`
              : "Sets the review cadence — the next review date is counted from the effective date, stamped at approval, and never typed.";
        };
        paintHint();
        afterSync.push(paintHint);
      }
    }
    sync();
  };
  targetSel.addEventListener("change", () => void buildEditors());
  void buildEditors();

  // ---- templates -------------------------------------------------------
  void (async () => {
    clear(tplSel);
    let any = false;
    for (const lib of opts.templates) {
      const page = await renderListPage(
        site,
        lib.listId,
        buildRenderViewXml({ sortName: true, asc: true, fields: [VERSION_FIELD], rowLimit: 100 })
      );
      const group = el("optgroup", "") as HTMLOptGroupElement;
      group.label = lib.config.title !== "" ? lib.config.title : lib.name;
      for (const row of page.rows) {
        tplRows.set(row.uniqueId, row);
        const o = el("option", "", row.name) as HTMLOptionElement;
        o.value = row.uniqueId;
        group.appendChild(o);
        any = true;
      }
      if (group.childElementCount > 0) tplSel.appendChild(group);
    }
    if (!any) {
      placeholder(tplSel, "No templates — expose a template library first");
      tplSel.value = "";
    } else {
      tplSel.disabled = false;
      // no default pick: choosing the starting document is the point
      const blank = el("option", "", "Choose a template…") as HTMLOptionElement;
      blank.value = "";
      tplSel.insertBefore(blank, tplSel.firstChild);
      tplSel.value = "";
    }
    sync();
  })();

  // ---- create ----------------------------------------------------------
  let statusBase = "";
  let statusStarted = 0;
  const status = (text: string, warn = false) => {
    statusBase = text;
    statusStarted = Date.now();
    statusLine.textContent = text;
    statusLine.classList.toggle("app-docs-addstatus-warn", warn);
  };

  // Heartbeat: while a create runs, the current step's line ticks its
  // elapsed seconds every second. A counter that stops counting is a
  // frozen runtime; a counter that climbs is a slow call — and three
  // "stuck" reports could not tell those apart (2026-08-04).
  const heartbeat = window.setInterval(() => {
    if (!creating || statusBase === "") return;
    const s = Math.round((Date.now() - statusStarted) / 1000);
    if (s >= 2 && !statusLine.classList.contains("app-docs-addstatus-warn")) {
      statusLine.textContent = `${statusBase} (${s}s)`;
    }
  }, 1_000);
  const stopHeartbeat = () => window.clearInterval(heartbeat);

  /** A step that never answers must NAME itself instead of leaving the
   *  dialog on one message forever ("Setting properties…" for a minute,
   *  Ben, 2026-08-04) — the SDK's connector calls hang rather than
   *  reject when something goes sideways, so every await races a clock. */
  const timed = async <T>(p: Promise<T>, ms: number, dead: T): Promise<T> => {
    let clock = 0;
    const timeout = new Promise<T>((resolve) => {
      clock = window.setTimeout(() => resolve(dead), ms);
    });
    const r = await Promise.race([p, timeout]);
    window.clearTimeout(clock);
    return r;
  };

  type Sp = { ok: boolean; status: string; data: unknown };

  /**
   * One call, retried once when it goes silent — run two hung on a GET
   * identical to one that had answered two steps earlier (Ben,
   * 2026-08-04), so the hangs are intermittent and a fresh attempt is
   * the cure. Only steps that repeat safely come through here; the
   * abandoned first call landing late is harmless for all of them
   * (reads, a second check-out, the same values written twice).
   */
  const timedRetry = async (what: string, make: () => Promise<Sp>): Promise<Sp> => {
    const first = await timed<Sp | null>(make(), 12_000, null);
    if (first !== null) return first;
    status(`${statusLine.textContent} (no answer — retrying)`);
    const second = await timed<Sp | null>(make(), 20_000, null);
    return (
      second ?? {
        ok: false,
        status:
          `${what} never answered (two attempts). The document may still exist in the ` +
          "library — check it there before trying again.",
        data: null,
      }
    );
  };

  const create = async () => {
    if (creating) return;
    const src = sourceRow();
    const dev = mode === "device" ? deviceFile : null;
    const lib = currentTarget();
    const clean = sanitizeFileName(nameInput.value);
    if ((mode === "device" ? dev === null : src === undefined) || clean === "") return;
    const srcExt = mode === "device" ? extOf(dev!.name) : src!.ext;
    const srcName = mode === "device" ? dev!.name : src!.name;
    // the button is held until then; this is the backstop
    if (missingEditors(editors).length > 0) return;
    creating = true;
    sync();

    // the document id must be new across the controlled libraries
    // (2026-10-26 report 13: SharePoint polices names, not ids)
    const idEd = editors.find((e) => opts.dictBy.get(e.field.internal)?.role === "documentId");
    const idVal = idEd !== undefined ? (idEd.read().text ?? "").trim() : "";
    if (idEd !== undefined && idVal !== "") {
      status("Checking the document ID…");
      let clash: { name: string; lib: string } | null = null;
      try {
        clash = await documentIdInUse(site, idEd.field.internal, idVal, [lib, ...(opts.standards ?? [])], null);
      } catch (e) {
        // not checked is not "free" — nothing is created
        status(`Not added: ${docIdUncheckedLine(e, "Nothing was created — try again.")}`, true);
        creating = false;
        sync();
        return;
      }
      if (clash !== null) {
        status(`Not added: Document ID “${idVal}” is already used by “${clash.name}” in ${clash.lib} — choose another.`, true);
        creating = false;
        sync();
        return;
      }
    }

    const fail = (what: string, why: string) => {
      // the app's own sentence where it knows the refusal; never cut
      // mid-word (2026-10-26 report 10)
      const text = friendlySpError(why);
      status(`${what}: ${text.length > 600 ? `${text.slice(0, 600).replace(/\s+\S*$/, "")}…` : text}`, true);
      creating = false;
      sync();
    };

    status(mode === "device" ? "Uploading the file…" : mode === "upload" ? "Copying the uploaded file…" : "Copying the template…");
    const rootRes = await timedRetry("Finding the library root", () =>
      fetchListRoot(site, lib.listId)
    );
    const root = String(
      ((rootRes.data ?? {}) as { ServerRelativeUrl?: unknown }).ServerRelativeUrl ?? ""
    );
    if (root === "") return fail("Could not find the library", rootRes.status);
    const fileName = `${clean}.${srcExt}`;
    const newUrl = `${root}/${fileName}`;
    if (mode === "device" && dev !== null) {
      // the native road: a name clash is refused BEFORE the upload (the
      // connector's Create file would overwrite), the bytes go up with
      // the body declared binary, and the landed length is checked
      const taken = await fetchFileInfo(site, newUrl);
      if (taken.ok) return fail("Not added", `A document named “${fileName}” already exists in this library. Rename it and try again.`);
      const bytes = new Uint8Array(await dev.arrayBuffer());
      const made = await connectorCreateFileBinary(site, siteRelativePath(site, root), fileName, bytes);
      if (!made.ok) return fail("Upload refused", made.status);
      const landed = Number(((await fetchFileInfo(site, newUrl)).data as { Length?: unknown })?.Length ?? -1);
      // an Office file is rewritten as it lands, so its size is judged by
      // a tolerance (landedCheck.ts, 2026-11-23 — an exact check deleted
      // a good upload); every other type must match to the byte
      if (!sizeLanded(srcExt, bytes.length, landed)) {
        await recycleFile(site, newUrl).catch(() => null);
        return fail("Not added", `The upload landed wrong: ${sizeMismatchWords(srcExt, bytes.length, landed)} — the file was removed again. Use the upload folder instead.`);
      }
    } else {
      // safe to retry: boverwrite=false means a landed-late first attempt
      // just makes the second one fail "already exists", which is caught
      // by reading the file back rather than trusted blindly
      const copy = await timedRetry("The copy", () => copyFileTo(site, src!.serverUrl, newUrl));
      if (!copy.ok) return fail(/already exists/i.test(spErrorText(copy.status)) ? "Not added" : "Copy refused", copy.status);
    }

    // From here the document EXISTS — a failure below leaves it checked
    // out to its creator, and the message says so instead of pretending
    // nothing happened.
    // The itemId comes from the LIST door, not the file door —
    // GetFileByServerRelativePath/ListItemAllFields stalled on run four
    // exactly like every other file-endpoint call on a fresh copy. The
    // register's own read (Modified desc) puts the newest file first.
    status("Reading the new document back…");
    const idRes = await timedRetry("Reading the new document", async () => {
      const page = await renderListPage(site, lib.listId, buildRenderViewXml({ rowLimit: 25 }));
      const hit = page.rows.find((r) => r.name.toLowerCase() === fileName.toLowerCase());
      return hit !== undefined
        ? { ok: true, status: "", data: hit.id }
        : {
            ok: false,
            status:
              page.error !== ""
                ? page.error
                : "the new document has not appeared in the register yet",
            data: null,
          };
    });
    if (!idRes.ok) return fail("Created, but could not read the new document back", idRes.status);
    const itemId = Number(idRes.data);

    // Probe run six's sequence, exactly — the one path every call of
    // which is PROVEN on this tenant. The copy arrives checked in, and
    // on a require-check-out library every write against it is refused
    // ("not checked out", b9's run) — bNewDocumentUpdate does NOT
    // bypass the rule (the probe write that seemed to prove it rode an
    // addFile auto-check-out). And the check-out call itself never
    // actually hung: the five "hangs" were all the placeholder crash.
    // So: check out → forms engine for text/choice/person/dates →
    // connector term objects → check in with the comment.
    status("Taking the check-out…");
    const out = await timedRetry("Check-out", () => checkOutFile(site, newUrl));
    // "already checked out" on a minute-old name can only be us
    const held = out.ok || /checked out/i.test(spErrorText(out.status));
    if (!held) return fail("Created, but could not check out to set properties", out.status);

    const values = editors.map((e) => e.read());
    // a new document is a DRAFT — the form writes the stage, nobody
    // picks it (Ben, 2026-10-26)
    // …except a RECORD, which lands published: it is written as the
    // Approved stage and effective today, never as a draft (a "Draft"
    // record at version 1.0 would read as the revision of an approved
    // document — docs/inForce.ts)
    const carries = (internal: string): boolean => internal !== "" && lib.config.columns.some((c) => c.internal === internal);
    const ds = landsPublished(lib.libType) ? (opts.published?.status ?? null) : opts.draftStatus;
    if (ds !== undefined && ds !== null && carries(ds.internal)) {
      values.push({ internal: ds.internal, kind: "taxonomy", label: ds.label, termId: ds.termId });
    }
    const effective = landsPublished(lib.libType) ? (opts.published?.effectiveInternal ?? "") : "";
    if (carries(effective) && !values.some((v) => v.internal === effective)) {
      values.push({ internal: effective, kind: "date", text: todayYmd() });
    }
    const writes = newDocumentWrites(values, localeId);
    // the date model: a picked importance carries its cadence in the
    // same write; effective/review stamp at the first approval
    const dm = opts.dateModel;
    if (dm !== undefined && dm.importanceInternal !== "" && dm.cadenceInternal !== "") {
      const picked = editors.find((e) => e.field.internal === dm.importanceInternal)?.read();
      const months = dm.cadence[(picked?.termId ?? "").toLowerCase()];
      if (months !== undefined && months > 0) {
        writes.formValues.push({ FieldName: dm.cadenceInternal, FieldValue: String(months) });
      }
    }
    // which template it came from, by the template's id (2026-12-30)
    if (mode === "template" && src !== undefined) {
      const made = templateWrites(templateColumns(lib.config.columns), { uid: src.uniqueId, itemId: src.id, name: src.name.replace(/\.[^.]+$/, ""), version: (src.values[VERSION_FIELD] ?? "").trim() });
      for (const w of made) if (!writes.formValues.some((f) => f.FieldName === w.internal)) writes.formValues.push({ FieldName: w.internal, FieldValue: w.text ?? "" });
    }
    const vuliValues = writes.formValues.filter(
      (f) => !writes.taxInternals.includes(f.FieldName)
    );
    if (vuliValues.length > 0) {
      status("Writing properties…");
      const res = await timedRetry("Writing properties", () =>
        validateUpdateListItem(site, lib.listId, itemId, vuliValues, false)
      );
      const errs = validateItemErrors(res.data);
      if (!res.ok || errs.length > 0) {
        return fail(
          "Created, but some properties were refused (it stays checked out to you)",
          errs.map((e) => `${e.field}: ${e.message}`).join("; ") || res.status
        );
      }
    }
    if (Object.keys(writes.patch).length > 0) {
      status("Writing the term columns…");
      const res = await timedRetry("Writing the term columns", () =>
        connectorPatchItem(site, lib.listId, itemId, writes.patch)
      );
      if (!res.ok) {
        return fail(
          "Created, but the term columns were refused (it stays checked out to you)",
          res.status
        );
      }
    }

    // A RECORD lands PUBLISHED (issue review 2026-12-17, issue 12; Ben:
    // it is evidence, with no review to wait for, and review / approval
    // exist for standards alone — a record added as a draft minor would
    // be a draft nothing could publish). The recipe is the one Approve
    // uses: a MAJOR check-in, then the publish where the library runs
    // content approval. Every other library lands a draft minor.
    const asRecord = landsPublished(lib.libType);
    const landComment =
      mode === "template"
        ? `Created from template “${srcName}”`
        : `Added by upload — “${srcName}”`;
    status("Checking in…");
    const cin = await timed<Sp | null>(
      checkInStamped({ site, listId: lib.listId, itemId, serverUrl: newUrl, comment: landComment, words: "", major: asRecord }),
      25_000,
      null
    );
    if (cin === null) {
      return fail(
        "Check-in never answered",
        "The document exists and the properties are set — check the library: if it " +
          "still shows checked out to you, check it in from the register."
      );
    }
    if (!cin.ok && !/not checked out/i.test(spErrorText(cin.status))) {
      return fail("Created, but check-in was refused (it stays checked out to you)", cin.status);
    }

    let landed: "published" | "pending" | undefined;
    let pendingInfo: { reason: string; comment: string } | undefined;
    if (asRecord) {
      landed = "published";
      const mod = await timed<Sp>(fetchListModeration(site, lib.listId), 12_000, { ok: false, status: "", data: null });
      if (mod.ok && ((mod.data ?? {}) as { EnableModeration?: unknown }).EnableModeration === true) {
        status("Publishing (content approval)…");
        const pub = await timed(publishReaderFacing(site, lib.listId, itemId, newUrl, landComment), 25_000, { ok: false, status: "The publish did not answer within 25 seconds", data: null, road: "" as const });
        if (!pub.ok) {
          landed = "pending";
          // SharePoint's reason goes with it, so the screen can say why
          // and offer the publish again (issue 3, 2026-12-21)
          pendingInfo = { reason: pub.status, comment: landComment };
        }
      }
    }

    // the staging copy has served its purpose — best effort: the
    // document itself is DONE either way, and a leftover in the upload
    // folder is visible there and harmless
    if (mode === "upload" && src !== undefined) {
      status("Tidying the upload folder…");
      await timed<Sp>(recycleFile(site, src.serverUrl), 10_000, {
        ok: false,
        status: "",
        data: null,
      });
    }

    // hand the finished row back the way the register reads rows — and
    // even if this read stalls, the document is DONE, so close anyway
    status("Opening…");
    const page = await timed(
      renderListPage(
        site,
        lib.listId,
        buildRenderViewXml({
          idIn: [itemId],
          fields: lib.config.columns.filter((c) => c.available).map((c) => c.internal),
          rowLimit: 1,
        })
      ),
      15_000,
      { rows: [] as DocRow[], next: "", error: "timed out" }
    );
    dlg.close();
    const row = page.rows[0];
    opts.onCreated(
      row ?? {
        id: itemId,
        uniqueId: "",
        name: fileName,
        ext: extOf(fileName),
        serverUrl: newUrl,
        listId: lib.listId.toLowerCase(),
        modified: "",
        values: {},
      },
      landed,
      pendingInfo
    );
  };

  sync();
}
