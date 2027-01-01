// The metadata field editors (extracted from the 4C add form for 5H1 —
// the edit-properties dialog builds the SAME form, prefilled). Every
// hard-won rule rides along: placeholders always carry value="" (a
// valueless <option> returns its TEXT — the JSON.parse("—") crash
// behind every "stuck" create, 2026-08-04); taxonomy options carry
// {label, termId} JSON and parse defensively; role-bound person columns
// search the owners & approvers pool (5G1); the dictionary's row order
// decides the form.

import { mountTermCascade } from "../../../shared/ui/termCascade";
import { clear, el } from "../../../shared/ui/dom";
import {
  AddFieldValue,
  isStamped,
  SYSTEM_DATE_ROLES,
  SYSTEM_FIELDS,
  SiteColumn,
  SpField,
  sortByDictionary,
  tagLabelProblems,
} from "./model";
import { POOL_ROLES, PeopleSource, controllerLookupFailed, directoryPeopleSource, poolPeopleSource, reviewerPeopleSource, viewerIsController } from "./accessGates";
import { docPeopleBox } from "./peopleField";
import { currentViewer } from "../runtime";
import { fetchTermPaths } from "./sp";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpId, helpPut } from "../../../shared/ui/helpName";
import { buildMocEditor } from "./mocEditor";

/** Field types the form can edit — VERBATIM from the verified 4C form:
 *  isTaxonomy (not a type-string match) and choices-present decide. */
export const editorKind = (f: SpField): AddFieldValue["kind"] | null => {
  if (SYSTEM_FIELDS.has(f.internal)) return null;
  if (f.isTaxonomy) return "taxonomy";
  if (f.type === "User" || f.type === "UserMulti") return "person";
  if (f.type === "DateTime") return "date";
  if (f.choices.length > 0) return "choice";
  if (f.type === "Text" || f.type === "Note") return "text";
  return null;
};

export interface BuiltEditor {
  field: SpField;
  kind: AddFieldValue["kind"];
  /** Current value; taxonomy holds {label, termId}. */
  read: () => AddFieldValue;
  isEmpty: () => boolean;
}

/** Prefill for one column (5H1's edit mode). */
export interface EditorInitial {
  /** text / choice / date (date as yyyy-mm-dd). */
  text?: string;
  people?: { email: string; name: string }[];
  term?: { label: string; termId: string };
  /** every term of a multi-value taxonomy column (A9) */
  terms?: { label: string; termId: string }[];
}

export interface FieldEditorOpts {
  site: string;
  /** Cleared and repopulated. */
  box: HTMLElement;
  /** The library's live fields. */
  fields: SpField[];
  /** The library's configured columns (only `available` ones render). */
  columns: { internal: string; available: boolean }[];
  /** The site dictionary — labels, roles, term sets, and the ORDER. */
  dictBy: Map<string, SiteColumn>;
  /** Called on every value change (the caller's sync). */
  onChange: () => void;
  /** internal → starting value (absent = empty form, the add mode). */
  initial?: Map<string, EditorInitial>;
  /** Ingestion (2026-10-08, decision 3): the effective date is an INPUT
   *  there, so the system-managed date roles render as editors. */
  includeSystemDates?: boolean;
  /** The columns under their sub-headings (Part II S2). When provided
   *  it REPLACES the per-library `columns` selection: each group
   *  renders as a titled section, in the manager's order; a column
   *  the library does not carry is skipped as always. */
  sections?: { heading: string; columns: string[] }[];
  /** The document this form edits (issue 2): a tag proposal raised
   *  here names it, so approval can tag it. */
  proposalDoc?: { site: string; listId: string; uid: string; name: string };
  /** The approval-status column is the LIFECYCLE's (Ben, 2026-10-26:
   *  "this should come via approval workflows") — never a form field
   *  unless a caller says so. */
  includeStatus?: boolean;
  /** What a pick-list reads before anything is chosen, where an empty
   *  one is no answer (the bulk change); absent = "None", or "—" on a
   *  required field. */
  emptyWord?: string;
  /** internal → a term id: the taxonomy editor for that column offers
   *  only the subtree under it, the root included (an ingestion task
   *  constrained to a site, Ben 2026-10-29). */
  termRoots?: Record<string, string>;
}

/** The nodes of a walk under a root (the root included), their label
 *  paths rebased so the root is the one top-level node; the whole walk
 *  when the root is unknown. */
export function nodesUnderRoot<T extends { id: string; labels: string[] }>(nodes: T[], rootId: string): T[] {
  if (rootId === "") return nodes;
  const root = nodes.find((n) => n.id.toLowerCase() === rootId.toLowerCase());
  if (!root) return nodes;
  const depth = root.labels.length;
  const key = (p: string[]) => p.map((x) => x.trim().toLowerCase()).join("¦");
  const prefix = key(root.labels);
  return nodes.filter((n) => n.labels.length >= depth && key(n.labels.slice(0, depth)) === prefix).map((n) => ({ ...n, labels: n.labels.slice(depth - 1) }));
}

/** The required editors still empty. */
export function missingEditors(editors: BuiltEditor[]): BuiltEditor[] {
  return editors.filter((e) => e.field.required && e.isEmpty());
}

/** The mark on a required field's label: a small red superscript
 *  asterisk, the one every LeanBoard form uses (Ben, 2026-11-22 — the
 *  Documents forms carried a "REQUIRED" word tag since 2026-10-26). The
 *  form's button waits for the field; its tooltip names what is left. */
export function requiredMark(): HTMLElement {
  const star = el("sup", "app-req-star", "*");
  star.title = "Required";
  star.setAttribute("aria-label", "required");
  return star;
}

/** "Still needed: Owner, Document type" — a held button's tooltip; ""
 *  when nothing is. */
export function stillNeeded(labels: string[]): string {
  return labels.length > 0 ? `Still needed: ${labels.join(", ")}` : "";
}

/** Marks every missing row, scrolls the first into view and focuses
 *  its control; hands back their labels for the status line. A click
 *  on Add / Save with something missing lands HERE rather than on a
 *  greyed button (Ben, 2026-10-26: "should scroll to the first missing
 *  one"). */
export function revealMissing(
  box: HTMLElement,
  missing: BuiltEditor[],
  labelOf: (e: BuiltEditor) => string
): string[] {
  for (const w of Array.from(box.querySelectorAll(".app-docs-addfield-missing"))) {
    w.classList.remove("app-docs-addfield-missing");
  }
  let first: HTMLElement | null = null;
  for (const e of missing) {
    const w = Array.from(box.querySelectorAll<HTMLElement>(".app-docs-addfield")).find(
      (x) => x.dataset.internal === e.field.internal
    );
    if (w === undefined) continue;
    w.classList.add("app-docs-addfield-missing");
    first ??= w;
  }
  if (first !== null) {
    first.scrollIntoView({ block: "center", behavior: "smooth" });
    first.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
  }
  return missing.map(labelOf);
}

/** Help: a field's callouts by its role, one name for each popup that
 *  draws these fields (docs/help/documents.md). */
const FIELD_HELP: Record<string, string[]> = {
  documentId: [helpId("doc.add.id"), helpId("doc.properties.id")],
  orgUnit: [helpId("doc.add.org"), helpId("doc.properties.org")],
  importance: [helpId("doc.add.importance"), helpId("doc.properties.importance")],
  owner: [helpId("doc.add.owner"), helpId("doc.properties.owner")],
  approvers: [helpId("doc.add.approvers"), helpId("doc.properties.approvers")],
  reviewers: [helpId("doc.add.reviewers"), helpId("doc.properties.reviewers")],
  tags: [helpId("doc.add.tags"), helpId("doc.properties.tags")],
  managementOfChange: [helpId("doc.add.changes"), helpId("doc.properties.changes")],
};

export function buildFieldEditors(opts: FieldEditorOpts): BuiltEditor[] {
  const { box, dictBy, onChange: sync } = opts;
  const editors: BuiltEditor[] = [];
  clear(box);

  /** A placeholder option MUST carry an explicit empty value (the
   *  JSON.parse("—") lesson). */
  const placeholder = (sel: HTMLSelectElement, label: string) => {
    const o = el("option", "", label) as HTMLOptionElement;
    o.value = "";
    sel.appendChild(o);
  };
  const labelOf = (f: SpField): string => {
    const dictLabel = dictBy.get(f.internal)?.label ?? "";
    return dictLabel !== "" ? dictLabel : f.title;
  };
  // Part II S2: a section heading renders only once its section
  // actually yields an editor — a group whose columns this library
  // does not carry never shows an empty title
  let pendingHeading: string | undefined;
  const emittedHeadings = new Set<string>();
  const fieldRow = (label: string, control: HTMLElement, f?: SpField) => {
    if (pendingHeading !== undefined && !emittedHeadings.has(pendingHeading)) {
      box.appendChild(el("div", "app-docs-addgroup", pendingHeading));
      emittedHeadings.add(pendingHeading);
    }
    pendingHeading = undefined;
    const wrap = el("div", "app-docs-addfield");
    // the row is addressable by its column (revealMissing scrolls to it)
    if (f !== undefined) wrap.dataset.internal = f.internal;
    for (const id of FIELD_HELP[f !== undefined ? (dictBy.get(f.internal)?.role ?? "") : ""] ?? []) helpPut(id, wrap);
    const lab = el("div", "app-field-label", label);
    // the red asterisk (Ben, 2026-11-22), and the form's button waits
    // for the field — it was a word tag and a button that scrolled to
    // the first missing field when pressed (2026-10-26)
    if (f?.required === true) lab.appendChild(requiredMark());
    wrap.appendChild(lab);
    wrap.appendChild(control);
    return wrap;
  };

  const byInternal = new Map(opts.fields.map((f) => [f.internal, f]));
  const available = new Map(
    opts.columns.filter((x) => x.available).map((x) => [x.internal, x])
  );
  // the sections decide membership and order when given (the manager's
  // groups); the legacy per-library ticks otherwise
  const walk: { internal: string; section: string }[] =
    opts.sections !== undefined
      ? opts.sections.flatMap((s) => s.columns.map((internal) => ({ internal, section: s.heading })))
      : sortByDictionary([...available.keys()], [...dictBy.keys()]).map((internal) => ({
          internal,
          section: "",
        }));
  // once any group exists, the ungrouped tail is a section too —
  // "Other" (Ben, 2026-08-10) — never a lone header over a flat form
  const hasNamed = opts.sections?.some((s) => s.heading !== "") === true;
  for (const { internal, section } of walk) {
    pendingHeading = section !== "" ? section : hasNamed ? "Other" : undefined;
    // the date model's columns are SYSTEM-MANAGED (Ben, 2026-08-10):
    // effective date stamps at approve/review, cadence follows
    // importance, review date is always derived — none is a form field
    if (!opts.includeSystemDates && SYSTEM_DATE_ROLES.has(dictBy.get(internal)?.role ?? "")) continue;
    // Title and DMS Version are written at every check-in
    if (isStamped(internal, dictBy.get(internal)?.role ?? "")) continue;
    // linked documents are managed by the links editor (relationships
    // L1) — a raw-JSON textarea would invite corruption
    if (dictBy.get(internal)?.role === "linkedDocuments") continue;
    // the status moves through Submit / Approve / Retire, not here
    if (opts.includeStatus !== true && dictBy.get(internal)?.role === "status") continue;
    const f = byInternal.get(internal);
    if (f === undefined) continue;
    const kind = editorKind(f);
    if (kind === null) continue;
    const init = opts.initial?.get(internal);

    // the management-of-change column: rows of records, not a textarea
    // of JSON (issue 10)
    if (kind === "text" && dictBy.get(internal)?.role === "managementOfChange") {
      const moc = buildMocEditor({ initialRaw: init?.text ?? "", onChange: sync });
      box.appendChild(fieldRow(labelOf(f), moc.root, f));
      editors.push({
        field: f,
        kind,
        read: () => ({ internal: f.internal, kind, text: moc.read() }),
        isEmpty: () => moc.isEmpty(),
      });
      continue;
    }

    if (kind === "taxonomy") {
      const setId = dictBy.get(f.internal)?.termSetId || f.termSetId;
      if (setId === "") continue;
      const sel = el("select", "app-input") as HTMLSelectElement;
      // the empty choice says what it is on a field that may be blank
      // (issue 4, 2026-12-21: "—" did not read as "none")
      const noneWord = opts.emptyWord ?? (f.required ? "—" : "None");
      placeholder(sel, noneWord);
      const rootId = opts.termRoots?.[f.internal] ?? "";
      void fetchTermPaths(opts.site, setId).then((walk) => {
        for (const n of nodesUnderRoot(walk.nodes, rootId)) {
          const o = el(
            "option",
            "",
            `${"  ".repeat(n.labels.length - 1)}${n.labels[n.labels.length - 1]}`
          ) as HTMLOptionElement;
          o.value = JSON.stringify({ label: n.labels[n.labels.length - 1], termId: n.id });
          sel.appendChild(o);
        }
        // prefill lands AFTER the options exist — matched by TERM ID,
        // so a renamed term still preselects
        if (f.type !== "TaxonomyFieldTypeMulti" && init?.term !== undefined && init.term.termId !== "") {
          const want = init.term.termId.toLowerCase();
          for (const o of Array.from(sel.options)) {
            if (o.value === "") continue;
            try {
              const v = JSON.parse(o.value) as { termId?: string };
              if ((v.termId ?? "").toLowerCase() === want) {
                sel.value = o.value;
                break;
              }
            } catch {
              /* not our JSON — skip */
            }
          }
          sync();
        }
      });
      sel.addEventListener("change", sync);
      // a HIERARCHICAL set (the Organisation unit, the Process area) reads
      // as cascading selects (Ben, 2026-10-12); the flat select stays the
      // reader of record (its value is what read() returns), driven by
      // the cascade and hidden once the walk shows depth
      let cascade: ReturnType<typeof mountTermCascade> | null = null;
      const cascadeHost = el("div", "app-docs-termcascade");
      void fetchTermPaths(opts.site, setId).then((walk) => {
        const scoped = nodesUnderRoot(walk.nodes, rootId);
        if (f.type === "TaxonomyFieldTypeMulti" || scoped.every((n) => n.labels.length <= 1)) return;
        cascade = mountTermCascade(cascadeHost, {
          nodes: scoped,
          value: init?.term?.termId ?? "",
          selectClass: "app-input",
          placeholder: (depth) => (depth === 0 ? noneWord : "— any —"),
          onChange: (node) => {
            sel.value = node ? JSON.stringify({ label: node.labels[node.labels.length - 1], termId: node.id }) : "";
            if (node && sel.value === "") {
              // the option is keyed by exact JSON; find it by id
              for (const o of Array.from(sel.options)) {
                try {
                  if (o.value !== "" && (JSON.parse(o.value) as { termId?: string }).termId?.toLowerCase() === node.id.toLowerCase()) sel.value = o.value;
                } catch {
                  /* skip */
                }
              }
            }
            sync();
          },
        });
        sel.style.display = "none";
      });
      // A9 (feedback round 1): a MULTI column (tags) keeps every term —
      // chips for what the document carries, the select ADDS one; the
      // single select used to replace the lot and prefill only the first
      const multi = f.type === "TaxonomyFieldTypeMulti";
      const picked: { label: string; termId: string }[] = multi ? [...(init?.terms ?? [])] : [];
      const chipBox = el("div", "app-docs-termchips");
      const paintChips = () => {
        clear(chipBox);
        for (const t of picked) {
          const chip = el("span", "app-docs-termchip");
          chip.appendChild(el("span", "", t.label));
          const rm = el("button", "app-link app-docs-termchip-x", "✕") as HTMLButtonElement;
          rm.type = "button";
          rm.title = `Remove ${t.label}`;
          rm.addEventListener("click", () => {
            picked.splice(picked.indexOf(t), 1);
            paintChips();
            sync();
          });
          chip.appendChild(rm);
          chipBox.appendChild(chip);
        }
        if (picked.length === 0) chipBox.appendChild(el("span", "app-field-hint", "No tags yet"));
      };
      if (multi) {
        placeholder(sel, "＋ Add a tag…");
        sel.addEventListener("change", () => {
          if (sel.value === "") return;
          try {
            const v = JSON.parse(sel.value) as { label: string; termId: string };
            if (!picked.some((t) => t.termId.toLowerCase() === v.termId.toLowerCase())) picked.push(v);
          } catch {
            /* not our JSON */
          }
          sel.value = "";
          paintChips();
          sync();
        });
        paintChips();
        const stack = el("div", "app-docs-termstack");
        stack.append(chipBox, sel);
        box.appendChild(fieldRow(labelOf(f), stack, f));
      } else {
        const single = el("div", "app-docs-termstack");
        single.append(cascadeHost, sel);
        box.appendChild(fieldRow(labelOf(f), single, f));
      }
      // H1: the hashtags column invites PROPOSALS — the vocabulary is
      // closed (controllers mint terms), but anyone may ask
      if (dictBy.get(f.internal)?.role === "tags") {
        const proposeBtn = el(
          "button",
          "app-docs-tagpropose",
          "Propose a new tag…"
        ) as HTMLButtonElement;
        proposeBtn.type = "button";
        const form = el("div", "app-docs-tagproposeform");
        form.style.display = "none";
        const lbl = el("input", "app-input") as HTMLInputElement;
        lbl.placeholder = "The tag, e.g. Crane Ops";
        const why = el("input", "app-input") as HTMLInputElement;
        why.placeholder = "Why it's needed (helps the reviewer)";
        const send = el("button", "app-btn", "Send proposal") as HTMLButtonElement;
        send.type = "button";
        const st = el("div", "app-field-hint");
        form.append(lbl, why, send, st);
        // C3 (feedback round 1): a document CONTROLLER mints the tag on
        // the spot and it lands on the document — no proposal round
        let mintDirect = false;
        void viewerIsController(currentViewer()?.objectId ?? "").then((isC) => {
          if (!isC) {
            // a failed lookup reads as "not a controller" (fail closed):
            // say so rather than silently offering the propose road
            if (controllerLookupFailed()) st.textContent = "The controllers group could not be read just now — proposing instead of adding.";
            return;
          }
          mintDirect = true;
          proposeBtn.textContent = "Add a new tag…";
          send.textContent = "Add tag";
          why.style.display = "none";
        });
        proposeBtn.addEventListener("click", () => {
          form.style.display = form.style.display === "none" ? "" : "none";
          if (form.style.display === "") lbl.focus();
        });
        lbl.addEventListener("input", () => {
          const bad = tagLabelProblems(lbl.value);
          st.textContent = lbl.value.trim() !== "" && bad.length > 0 ? `⚠ ${bad.join("; ")}` : "";
        });
        send.addEventListener("click", () => {
          void (async () => {
            send.disabled = true;
            if (mintDirect) {
              st.textContent = "Adding…";
              const { mintTag } = await import("./tagProposals");
              const made = await mintTag(opts.site, setId, lbl.value);
              if (made.error !== "") {
                st.textContent = `⚠ ${made.error}`;
              } else {
                const label = lbl.value.trim().replace(/^#/, "");
                const o = el("option", "", label) as HTMLOptionElement;
                o.value = JSON.stringify({ label, termId: made.termId });
                sel.appendChild(o);
                if (multi) {
                  picked.push({ label, termId: made.termId });
                  paintChips();
                } else sel.value = o.value;
                sync();
                st.textContent = `Added “${label}” — it is on this document now.`;
                lbl.value = "";
              }
              send.disabled = false;
              return;
            }
            st.textContent = "Sending…";
            const { submitTagProposal } = await import("./tagProposals");
            const err = await submitTagProposal(lbl.value, why.value, opts.proposalDoc);
            if (err !== "") {
              st.textContent = `⚠ ${err}`;
              send.disabled = false;
            } else {
              st.textContent =
                "Proposed — a document controller reviews it; the tag appears here once approved.";
              lbl.value = "";
              why.value = "";
              send.disabled = false;
            }
          })();
        });
        box.append(proposeBtn, form);
      }
      editors.push({
        field: f,
        kind,
        read: () => {
          if (multi) {
            return {
              internal: f.internal,
              kind: "taxonomy",
              label: picked[0]?.label ?? "",
              termId: picked[0]?.termId ?? "",
              multi: true,
              terms: [...picked],
            };
          }
          let v = { label: "", termId: "" };
          if (sel.value !== "") {
            // defensive twin of the placeholder fix — a value that is
            // not our JSON must read as "nothing picked", never throw
            try {
              v = JSON.parse(sel.value) as { label: string; termId: string };
            } catch {
              v = { label: "", termId: "" };
            }
          }
          return {
            internal: f.internal,
            kind: "taxonomy",
            label: v.label,
            termId: v.termId,
            multi: f.type === "TaxonomyFieldTypeMulti",
          };
        },
        isEmpty: () => (multi ? picked.length === 0 : sel.value === ""),
      });
      continue;
    }

    if (kind === "person") {
      // the app's one people pattern: debounced search with a sequence
      // guard. Role-bound columns (owner/approvers/reviewers) search
      // the OWNERS & APPROVERS pool, falling back to Entra with a hint.
      const multi = f.type === "UserMulti";
      const roleKey = dictBy.get(f.internal)?.role ?? "";
      const poolBound = POOL_ROLES.has(roleKey);
      // C2 (feedback round 1): reviewers may be anyone — the pool first,
      // the directory behind it; owners and approvers stay pool-bound
      const source: Promise<PeopleSource> = poolBound
        ? roleKey === "reviewers"
          ? reviewerPeopleSource()
          : poolPeopleSource()
        : Promise.resolve(directoryPeopleSource());
      const picked: { email: string; name: string }[] = [...(init?.people ?? [])];
      const pbox = el("div", "app-docs-ppl");
      const chips = el("div", "app-docs-pplchips");
      // the standing type-ahead (peopleField.ts, tranche 5): held people
      // at once, the directory under its own heading. An owner or
      // approver field lists the group when clicked into; a field for
      // several people keeps the cursor after a pick
      const search = docPeopleBox({
        placeholder: multi ? "Search people to add…" : "Search for a person…",
        label: `${labelOf(f)}: search people`,
        source,
        listOnFocus: poolBound && roleKey !== "reviewers",
        taken: () => picked.map((p) => p.email.toLowerCase()),
        onPick: (h) => {
          if (!multi) picked.length = 0;
          if (!picked.some((p) => p.email.toLowerCase() === h.mail.toLowerCase())) {
            picked.push({ email: h.mail, name: h.displayName });
          }
          paintChips();
          sync();
        },
      });
      pbox.append(chips, search.el);
      if (poolBound) {
        void source.then((s) => {
          if (s.restricted) search.input.placeholder = "Search the owners & approvers group…";
          else if (s.hint !== "") pbox.appendChild(el("div", "app-field-hint", s.hint));
        });
      }
      const paintChips = () => {
        clear(chips);
        for (const p of picked) {
          const chip = el("span", "app-docs-pplchip");
          chip.appendChild(el("span", "", p.name));
          const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
          off.setAttribute("aria-label", `Remove ${p.name}`);
          off.addEventListener("click", () => {
            picked.splice(picked.indexOf(p), 1);
            paintChips();
            sync();
          });
          chip.appendChild(off);
          chips.appendChild(chip);
        }
        chips.style.display = picked.length > 0 ? "" : "none";
      };
      paintChips();
      box.appendChild(fieldRow(labelOf(f), pbox, f));
      editors.push({
        field: f,
        kind,
        read: () => ({ internal: f.internal, kind: "person", people: [...picked] }),
        isEmpty: () => picked.length === 0,
      });
      continue;
    }

    let control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (kind === "choice") {
      const sel = el("select", "app-input") as HTMLSelectElement;
      // explicit empty value, or "—" itself would be WRITTEN as the
      // chosen value — same defect as the taxonomy placeholder
      placeholder(sel, opts.emptyWord ?? "—");
      for (const choice of f.choices) {
        const o = el("option", "", choice) as HTMLOptionElement;
        o.value = choice;
        sel.appendChild(o);
      }
      if (init?.text !== undefined && f.choices.includes(init.text)) sel.value = init.text;
      control = sel;
    } else if (kind === "date") {
      const inp = el("input", "app-input") as HTMLInputElement;
      inp.type = "date";
      if (init?.text !== undefined) inp.value = init.text;
      control = inp;
    } else if (f.type === "Note") {
      const ta = el("textarea", "app-input") as HTMLTextAreaElement;
      ta.rows = 2;
      if (init?.text !== undefined) ta.value = init.text;
      control = ta;
    } else {
      const inp = el("input", "app-input") as HTMLInputElement;
      if (init?.text !== undefined) inp.value = init.text;
      control = inp;
    }
    control.addEventListener("input", sync);
    control.addEventListener("change", sync);
    box.appendChild(fieldRow(labelOf(f), control, f));
    editors.push({
      field: f,
      kind,
      read: () => ({ internal: f.internal, kind, text: control.value.trim() }),
      isEmpty: () => control.value.trim() === "",
    });
  }
  if (editors.length === 0) {
    box.appendChild(
      el("div", "app-field-hint", "This library has no editable columns configured.")
    );
  }
  sync();
  return editors;
}
