// Edit properties (5H1) — the 4C metadata form, prefilled, in two
// modes settled with Ben (2026-08-06):
//
//   - checked out to the acting user → the writes RIDE the check-out
//     and publish with their next check-in (the visibility constraint
//     keeps them private until then);
//   - not checked out (working/revision writers; standards owner or
//     controllers) → an auto bracket: check-out → writes → MINOR
//     check-in, comment REQUIRED (prefilled "Properties updated").
//
// Writes are the cookbook's, via splitAddWrites: text/choice/person
// through ValidateUpdateListItem (bNewDocumentUpdate=false), terms and
// dates through the connector's typed item surface. Only what the person
// changed since the form opened is written (clearFields.ts).

import { clearedFields, hadValue, touchedField } from "./clearFields";
import { newBracket, refused, takeCheckOut } from "./bracket";
import { timed } from "./late";
import { OfferedDoc, stillAsOffered } from "./liveCheck";
import { NOT_READ_WORDS } from "./liveCheckModel";
import { publishForReaders } from "./publishStep";
import { unmailedIn, unmailedWords } from "./unmailed";
import { clear, el } from "../../../shared/ui/dom";
import { openDialog } from "../../../shared/ui/dialog";
import { DocLibrary } from "./docsStore";
import {
  LifecycleStage,
  SiteColumn,
  SpField,
  addMonthsYmd,
  isYesValue,
  prefillFromItem,
  spErrorText,
  splitAddWrites,
  validateItemErrors,
} from "./model";
import { DocRow, buildRenderViewXml, formatDayMonthYear } from "./rows";
import { renderListPage } from "./data";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { helpPopup } from "../../../shared/ui/helpName";
import { BuiltEditor, EditorInitial, buildFieldEditors, editorKind, missingEditors, stillNeeded } from "./fieldEditors";
import { loadLibraryFields } from "./libraryFields";
import { connectorPatchItem, fetchListItem, validateUpdateListItem } from "./sp";
import { checkInStamped } from "./versionStamp";
import { typedWords } from "./versionStampModel";

/** What the check-in comment opens with: words nobody typed. */
const PREFILLED = "Properties updated";

export interface EditPropertiesOpts {
  site: string;
  row: DocRow;
  lib: DocLibrary;
  dictBy: Map<string, SiteColumn>;
  host: HTMLElement;
  /** true = ride the held check-out (no check-in); false = bracket. */
  heldByMe: boolean;
  /** What the person was offered the form on. */
  asked: OfferedDoc;
  /** Is a change at this stage published: approved, superseded or
   *  obsolete, by the document's stage as it is NOW. On a moderated library the bracket's check-in then
   *  PUBLISHES too (Ben, 2026-08-09: a property edit is not a separate
   *  approval process) — but never on a mid-circulation draft, whose
   *  moderation wall must hold. */
  publishes: (stage: LifecycleStage | "") => boolean;
  /** The manager's sub-headings for this library's type (Part II S2) —
   *  the form renders them as sections. */
  sections?: { heading: string; columns: string[] }[];
  /** Every standards library — a changed document id must be unique
   *  across them (2026-10-26 report 13). */
  standards?: DocLibrary[];
  /** Document linking (relationships L1, Ben 2026-08-13): linking IS a
   *  properties edit — the links editor renders in this form and its
   *  value rides the same save. Absent = no links section. */
  links?: {
    internal: string;
    /** Picker search targets (templates already filtered out). */
    libraries: DocLibrary[];
    docIdInternal: string;
  };
  /** The date model (Ben, 2026-08-10): a CHANGED importance rewrites
   *  the cadence from the mapping, and the review date follows from
   *  the stored effective date. Internals "" = unmapped, skipped. */
  dateModel?: {
    importanceInternal: string;
    effectiveInternal: string;
    reviewInternal: string;
    cadenceInternal: string;
    /** importance term id (lowercased) → months. */
    cadence: Record<string, number>;
  };
  onDone: () => void;
  /** Ingestion (2026-10-08): the effective date is typed here, and the
   *  library has no check-out rule and major versions only — a minor
   *  check-in it refuses is retried as a major. */
  ingestion?: boolean;
}

export function openEditProperties(opts: EditPropertiesOpts): void {
  const { site, row, heldByMe } = opts;
  let running = false;

  const dlg = openDialog({
    host: opts.host,
    title: `Edit properties — ${row.name}`,
    help: helpPopup("doc.properties"),
    buttons: [
      { label: "Cancel", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
      { label: "Save properties", kind: "primary", onClick: () => void save() },
    ],
  });
  const saveBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
  dlg.body.classList.add("app-docs-addbody");
  dlg.body.appendChild(
    el(
      "div",
      "app-field-hint",
      heldByMe
        ? "Changes ride your check-out — they publish with your next check-in. A field you empty is cleared."
        : "Saves as a minor version (check-out → properties → check-in). A field you empty is cleared."
    )
  );

  const metaBox = el("div", "app-docs-addmeta");
  dlg.body.appendChild(metaBox);
  metaBox.appendChild(el("div", "app-loading-line", "Reading the document's properties…"));

  // the bracket's check-in demands its comment — the auditor rule
  let comment: HTMLTextAreaElement | null = null;
  if (!heldByMe) {
    comment = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
    comment.rows = 2;
    comment.value = PREFILLED;
    dlg.body.append(el("div", "app-field-label", "Check-in comment"), helpName("doc.properties.comment", comment));
    comment.addEventListener("input", () => sync());
  }
  const status = el("div", "app-docs-addstatus");
  dlg.body.appendChild(status);

  let editors: BuiltEditor[] = [];
  /** Why a list of people cannot be saved, by its column. */
  const cannotSave = new Map<string, string>();
  let linksEd: import("./linksEditor").LinksEditor | null = null;
  /** The prefill, kept for save(): the date model reads the STORED
   *  effective date and the ORIGINAL importance from here. */
  let initialMap: Map<string, EditorInitial> = new Map();
  /** The library's live columns, both required flags folded in —
   *  save() reads the links column's type from here. */
  let libFields: SpField[] = [];
  const labelOfEditor = (e: BuiltEditor) => opts.dictBy.get(e.field.internal)?.label || e.field.title;
  /** Painted after every change — the date-model hint under Importance. */
  const afterSync: (() => void)[] = [];
  /** The fields seen holding a value in this sitting (issue 4,
   *  2026-12-21): a field is cleared only when its saved value ARRIVED
   *  and the person then emptied it. Noted on every change and before
   *  every press or key in the form, so a value is seen before the act
   *  that empties it. */
  const seenFilled = new Set<string>();
  const noteFilled = () => {
    for (const e of editors) if (!e.isEmpty()) seenFilled.add(e.field.internal);
  };
  dlg.body.addEventListener("pointerdown", noteFilled, true);
  dlg.body.addEventListener("keydown", noteFilled, true);
  /** Required and empty; not a list whose people could only not be shown. */
  const missing = () => missingEditors(editors).filter((e) => !cannotSave.has(e.field.internal));
  const sync = () => {
    noteFilled();
    for (const f of afterSync) f();
    // Save waits for every required field (and the comment, where one
    // is asked for), and says which are left (Ben, 2026-11-22)
    const still = [...missing().map(labelOfEditor), ...(comment !== null && comment.value.trim() === "" ? ["Comment"] : [])];
    saveBtn.disabled = running || editors.length === 0 || still.length > 0;
    saveBtn.title = stillNeeded(still);
  };
  sync();

  const fail = (what: string, why: string) => {
    status.textContent = `${what}: ${spErrorText(why).slice(0, 300)}`;
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    sync();
  };
  // a refusal inside the check-out THIS save took gives it back; the
  // form keeps what was typed (bracket.ts)
  const bracket = newBracket(site, row.serverUrl);
  /** This form is done with: the document has to be looked at again. */
  const over = () => {
    const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
    if (closeBtn !== null) closeBtn.textContent = "Close";
    saveBtn.style.display = "none";
    running = false;
  };
  const failIn = async (what: string, why: string, inBracket = true, late?: true | "notLanded" | "unsure") => {
    status.textContent = "Putting it back as it was…";
    status.textContent = await refused(bracket, what, why, inBracket, late);
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    sync();
    if (bracket.unsure) {
      over();
      opts.asked.refresh();
    }
  };


  // ---- load + prefill ---------------------------------------------------
  void (async () => {
    const [fieldsRes, itemRes] = await Promise.all([
      loadLibraryFields(site, row.listId),
      fetchListItem(site, row.listId, row.id),
    ]);
    if (!fieldsRes.ok) return fail("Could not read the library's columns", fieldsRes.status);
    const fields = fieldsRes.fields;
    libFields = fields;
    const initial = new Map<string, EditorInitial>();
    // not read is not "empty": what the person typed would be laid over
    // values they were never shown
    if (!itemRes.ok) return fail("Could not read the document's properties", itemRes.status);
    {
      for (const [k, v] of prefillFromItem(
        (itemRes.data ?? {}) as Record<string, unknown>,
        fields
      )) {
        initial.set(k, v);
      }
    }
    // person emails ride an RLDAS row — the item read carries ids only
    const carried = new Set(opts.lib.config.columns.map((c) => c.internal));
    const personCols = fields
      .filter((f) => editorKind(f) === "person" && carried.has(f.internal))
      .map((f) => f.internal);
    if (personCols.length > 0) {
      try {
        const page = await renderListPage(
          site,
          row.listId,
          buildRenderViewXml({ idIn: [row.id], fields: personCols, rowLimit: 1 })
        );
        const fresh = page.rows[0];
        if (page.error !== "" || fresh === undefined) throw new Error(page.error);
        {
          for (const internal of personCols) {
            const names = (fresh.values[internal] ?? "")
              .split(";")
              .map((s) => s.trim())
              .filter((s) => s !== "");
            const mails = (fresh.values[`${internal}#email`] ?? "")
              .split(";")
              .filter((s) => s !== "");
            const bare = unmailedIn(fresh.values, internal);
            if (bare.length > 0) {
              for (const n of bare) if (names.includes(n)) names.splice(names.indexOf(n), 1);
              cannotSave.set(internal, unmailedWords(opts.dictBy.get(internal)?.label || (fields.find((f) => f.internal === internal)?.title ?? internal), bare));
            }
            if (mails.length > 0) {
              initial.set(internal, {
                people: mails.map((email, i) => ({ email, name: names[i] ?? email })),
              });
            }
          }
        }
      } catch {
        // unread, so shown empty: what is picked would replace people the
        // form never showed
        for (const internal of personCols) cannotSave.set(internal, `${opts.dictBy.get(internal)?.label || internal}: the people named here could not be read, so they cannot be changed now. Close this and open it again.`);
      }
    }
    if (!dlg.root.isConnected) return;
    initialMap = initial;
    editors = buildFieldEditors({
      site,
      box: metaBox,
      fields,
      columns: opts.lib.config.columns,
      dictBy: opts.dictBy,
      onChange: sync,
      initial,
      sections: opts.sections,
      includeSystemDates: opts.ingestion === true,
      // a tag proposed from this form names this document (issue 2)
      proposalDoc: { site, listId: row.listId, uid: row.uniqueId, name: row.name },
    });
    for (const [internal, words] of cannotSave) {
      const at = Array.from(metaBox.querySelectorAll<HTMLElement>(".app-docs-addfield")).find((w) => w.dataset.internal === internal);
      at?.appendChild(el("div", "app-field-hint", words));
    }
    // the date model explained where it is driven (2026-10-26 report 1):
    // Importance sets the cadence, the review date follows from the
    // effective date — and the derived date itself shows, read-only
    const dm = opts.dateModel;
    if (dm !== undefined && dm.importanceInternal !== "" && opts.ingestion !== true) {
      const impEd = editors.find((e) => e.field.internal === dm.importanceInternal);
      const impRow = Array.from(metaBox.querySelectorAll<HTMLElement>(".app-docs-addfield")).find(
        (w) => w.dataset.internal === dm.importanceInternal
      );
      if (impEd !== undefined && impRow !== undefined) {
        const effYmd = (initial.get(dm.effectiveInternal)?.text ?? "").trim().slice(0, 10);
        const hasEff = /^\d{4}-\d{2}-\d{2}$/.test(effYmd);
        const hint = el("div", "app-field-hint app-docs-datehint");
        impRow.appendChild(hint);
        const paintHint = () => {
          const v = impEd.read();
          const months = dm.cadence[(v.termId ?? "").toLowerCase()];
          if (months === undefined || months <= 0) {
            hint.textContent = "Sets the review cadence — the next review date is counted from the effective date and never typed.";
            return;
          }
          hint.textContent =
            `Sets the review cadence — ${v.label ?? ""}: every ${months} months. ` +
            (hasEff
              ? `Next review ${formatDayMonthYear(`${addMonthsYmd(effYmd, months)}T00:00:00`)}, counted from the effective date ${formatDayMonthYear(`${effYmd}T00:00:00`)}.`
              : "The next review date is counted from the effective date, stamped at approval.");
        };
        paintHint();
        afterSync.push(paintHint);
        const storedReview = (initial.get(dm.reviewInternal)?.text ?? "").trim().slice(0, 10);
        if (dm.reviewInternal !== "" && /^\d{4}-\d{2}-\d{2}$/.test(storedReview)) {
          const roRow = helpName("doc.properties.review", el("div", "app-docs-addfield app-docs-addfield-ro"));
          const lab = el("div", "app-field-label", opts.dictBy.get(dm.reviewInternal)?.label || "Next review date");
          lab.appendChild(el("span", "app-field-req app-field-derived", "Derived"));
          roRow.appendChild(lab);
          roRow.appendChild(el("div", "app-docs-rovalue", formatDayMonthYear(`${storedReview}T00:00:00`)));
          roRow.appendChild(el("div", "app-field-hint", "Counted from the effective date by the cadence above — it moves when Importance changes."));
          impRow.insertAdjacentElement("afterend", roRow);
        }
      }
    }
    // the links editor (L1): part of THIS form, saved with it
    if (opts.links !== undefined && opts.links.internal !== "") {
      const { buildLinksEditor } = await import("./linksEditor");
      const regInternal =
        [...opts.dictBy.values()].find((c) => c.role === "regulatorApproved")?.internal ?? "";
      linksEd = buildLinksEditor({
        site,
        libraries: opts.links.libraries,
        selfUniqueId: row.uniqueId,
        docIdInternal: opts.links.docIdInternal,
        initialRaw: initial.get(opts.links.internal)?.text ?? "",
        // read from the STORED value — Yes/No columns are not form
        // fields, so the flag cannot change inside this dialog
        offerRegulatorCopy:
          regInternal !== "" && isYesValue(initial.get(regInternal)?.text ?? ""),
      });
      metaBox.appendChild(linksEd.root);
      const lf = fields.find((f) => f.internal === opts.links?.internal);
      if (lf?.type === "Text") {
        metaBox.appendChild(
          el(
            "div",
            "app-docs-addstatus app-docs-addstatus-warn",
            "This library's Linked documents column is a single line of text (255 characters) — one link fits, two do not. A document controller changes it to multiple lines of text in the library's settings."
          )
        );
      }
    }
  })().catch((e: unknown) => fail("Could not load the form", String(e)));

  // ---- save -------------------------------------------------------------
  const save = async () => {
    if (running || saveBtn.disabled) return;
    // the button is held until then; this is the backstop
    if (missing().length > 0) return;
    running = true;
    sync();
    status.classList.remove("app-docs-addstatus-warn");

    const reads = editors.map((e) => e.read());
    const touched = new Set(reads.filter((v) => touchedField(v, initialMap.get(v.internal))).map((v) => v.internal));
    for (const [internal, words] of cannotSave) {
      if (touched.has(internal)) return fail("Nothing was changed", words);
    }

    // a CHANGED document id must be new across the controlled libraries
    const idEd = editors.find((e) => opts.dictBy.get(e.field.internal)?.role === "documentId");
    if (idEd !== undefined) {
      const idVal = (idEd.read().text ?? "").trim();
      const was = (initialMap.get(idEd.field.internal)?.text ?? "").trim();
      if (idVal !== "" && idVal.toLowerCase() !== was.toLowerCase()) {
        status.textContent = "Checking the document ID…";
        const { documentIdInUse, docIdUncheckedLine } = await import("./addDocument");
        let clash: { name: string; lib: string } | null = null;
        try {
          clash = await documentIdInUse(site, idEd.field.internal, idVal, [opts.lib, ...(opts.standards ?? [])], { listId: row.listId, id: row.id });
        } catch (e) {
          return fail("Not saved", docIdUncheckedLine(e, "Nothing was changed — try again."));
        }
        if (clash !== null) return fail("Not saved", `Document ID “${idVal}” is already used by “${clash.name}” in ${clash.lib} — choose another.`);
      }
    }

    status.textContent = "Looking at the document as it is now…";
    const still = await stillAsOffered(opts.asked);
    if (!still.ok) {
      status.textContent = still.words;
      status.classList.add("app-docs-addstatus-warn");
      running = false;
      sync();
      if (still.words !== NOT_READ_WORDS) over();
      return;
    }
    const publishes = opts.publishes(still.live.stage);

    if (!heldByMe) {
      status.textContent = "Taking the check-out…";
      const out = await takeCheckOut(bracket, { ask: opts.asked, held: still.live.held, idle: () => !running && dlg.root.isConnected, say: (w) => (status.textContent = w), refresh: opts.asked.refresh });
      if (!out.ok) return failIn("Could not check out", out.why, false, out.late);
    }

    // a field that had a value and was emptied is CLEARED (issue 4,
    // 2026-12-21: the form never wrote an empty field). Never a required
    // field, the document id or Importance, which have rules of their own.
    const managedInternals = new Set([opts.dateModel?.importanceInternal ?? "", ...editors.filter((e) => opts.dictBy.get(e.field.internal)?.role === "documentId").map((e) => e.field.internal)]);
    const cleared = clearedFields(
      editors.map((e, k) => ({
        internal: e.field.internal,
        kind: e.kind,
        multi: reads[k].multi,
        required: e.field.required === true,
        empty: e.isEmpty(),
        hadValue: hadValue(initialMap.get(e.field.internal)),
        seenFilled: seenFilled.has(e.field.internal),
        managed: managedInternals.has(e.field.internal),
      }))
    );
    const clearing = new Set(cleared.map((c) => c.internal));
    const { formValues, patch } = splitAddWrites([...reads.filter((r) => touched.has(r.internal) && !clearing.has(r.internal)), ...cleared]);
    // links ride the same save — untouched writes nothing
    const linksValue = linksEd?.read() ?? null;
    if (opts.links !== undefined && linksValue !== null) {
      // a single-line text column holds 255 characters — one link, not
      // two; SharePoint's refusal arrives AFTER the check-out (UAT
      // DOC-030, 2026-10-26), so the form says so first
      const linksField = libFields.find((f) => f.internal === opts.links?.internal);
      if (linksField?.type === "Text" && linksValue.length > 255) {
        return failIn(
          "Not saved",
          `This library's Linked documents column (${linksField.title}) is a single line of text, which holds 255 characters — one link at most. A document controller changes it to multiple lines of text in the library's settings; every link fits then.`
        );
      }
      formValues.push({ FieldName: opts.links.internal, FieldValue: linksValue });
    }
    // the date model (Ben, 2026-08-10): importance CHANGED → cadence
    // rewritten from the mapping, review date recomputed from the
    // stored effective date. Unchanged importance writes nothing.
    const dm = opts.dateModel;
    if (dm !== undefined && dm.importanceInternal !== "") {
      const imp = editors.find((e) => e.field.internal === dm.importanceInternal);
      const picked = imp?.read();
      const termId = (picked?.termId ?? "").toLowerCase();
      const wasId = (initialMap.get(dm.importanceInternal)?.term?.termId ?? "").toLowerCase();
      if (termId !== "" && termId !== wasId) {
        const months = dm.cadence[termId];
        if (months !== undefined && months > 0) {
          if (dm.cadenceInternal !== "") {
            formValues.push({ FieldName: dm.cadenceInternal, FieldValue: String(months) });
          }
          const effYmd = (initialMap.get(dm.effectiveInternal)?.text ?? "").trim();
          if (dm.reviewInternal !== "" && /^\d{4}-\d{2}-\d{2}$/.test(effYmd)) {
            patch[dm.reviewInternal] = addMonthsYmd(effYmd, months);
          }
        }
      }
    }
    if (formValues.length > 0) {
      status.textContent = "Writing properties…";
      const res = await timed(
        validateUpdateListItem(site, row.listId, row.id, formValues, false),
        "The property write"
      );
      const errs = validateItemErrors(res.data);
      if (!res.ok || errs.length > 0) {
        return failIn(
          heldByMe
            ? "Some properties were refused"
            : "Some properties were refused",
          errs.map((x) => `${x.field}: ${x.message}`).join("; ") || res.status,
          true,
          res.late
        );
      }
    }
    if (Object.keys(patch).length > 0) {
      status.textContent = "Writing terms and dates…";
      const res = await timed(
        connectorPatchItem(site, row.listId, row.id, patch),
        "The term write"
      );
      if (!res.ok) {
        return failIn(
          heldByMe
            ? "The term write was refused"
            : "The term write was refused",
          res.status,
          true,
          res.late
        );
      }
    }

    if (!heldByMe && comment !== null) {
      status.textContent = "Checking in…";
      const text = comment.value.trim();
      const checkIn = (major: boolean) =>
        checkInStamped({ site, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: text, words: typedWords(text, PREFILLED), major, publishes });
      let cin = await checkIn(false);
      // a major-only library (the ingestion library) may refuse a minor
      // check-in; the same check-in as a major is what it means there
      if (!cin.ok && opts.ingestion === true && /minor/i.test(spErrorText(cin.status))) cin = await checkIn(true);
      if (!cin.ok && (cin.late !== undefined || !/not checked out/i.test(spErrorText(cin.status)))) {
        return failIn("Check-in was refused", cin.status, true, cin.late);
      }
      bracket.took = false;
      // CA1 (Ben, 2026-08-09): on a moderated library the bracket's
      // minor check-in lands PENDING, hiding the metadata fix from
      // readers behind an approval process nobody meant to start. A
      // quick edit on a READER-FACING document publishes as part of
      // the save — the same road the lifecycle commands ride. Never on
      // a mid-circulation draft: its moderation wall must hold.
      if (publishes) {
        status.textContent = "Publishing (content approval)…";
        const target = { site, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: text !== "" ? text : "Properties updated" };
        const pub = await publishForReaders(target);
        if (pub.words !== "") {
          // the edit LANDED — the pending state is a warning, and the
          // dialog stays open so it is read
          status.textContent = `Saved. ${pub.words}`;
          status.classList.add("app-docs-addstatus-warn");
          const { publishAgainBlock } = await import("./publishAgain");
          status.insertAdjacentElement("afterend", publishAgainBlock(target, pub.reason, opts.onDone));
          over();
          opts.onDone();
          return;
        }
      }
    }
    dlg.close();
    opts.onDone();
  };
}
