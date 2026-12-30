// Register cells — the row anatomy of the Documents register, extracted
// from docsScreen (doc-cards plan B1) so the board's Standard-documents
// card renders THE SAME cells as the screen: consistency by
// construction, not imitation. Pure DOM builders over a small context —
// no SDK, no fetches; the context carries what the screen already knew.
//
// Behaviour is the D6-settled rendering, moved verbatim:
// - status chips are glyph + word (colour-vision), QUIET when approved
//   (R8: approved is the register's normal state — outline, not fill);
// - owner cells are initials avatar + full text (Vault V3);
// - name cells are file-type chip + stem (extension lives in the chip),
//   with the checkout lock — and MINE reads differently, matched by
//   EMAIL (display names collide);
// - columns sit in dictionary order whatever is hidden, Modified last
//   among them, and the set narrows with the pane (status drops first,
//   then everything but name + Modified).

import { revisionWords } from "./inForce";
import { el } from "../../../shared/ui/dom";
import { fileTypeChip, withStatusGlyph } from "../../../shared/ui/format";
import { resolvePaletteColor } from "../../../shared/palette";
import { textOn } from "../../../shared/tokens";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import type { ListColumn } from "./listView";
import { DocRow, formatWhen, linkCount, splitNameForEllipsis, FLAGS_FIELD, LIBRARY_SLOT, NAME_SLOT, VERSION_FIELD, versionLabel } from "./rows";
import {
  SiteDictionary,
  paletteEntryFor,
  sortByDictionary,
  stageOfTerm, parseMocRecords } from "./model";

/** What the cells need to know — the screen owns all of it already. */
export interface RegisterCellCtx {
  dict: SiteDictionary;
  /** The app state palette (paletteMap of the branding row). */
  states: Record<string, string>;
  /** Lowercased status label → term GUID. Filled asynchronously by the
   *  status-vocabulary read and captured BY REFERENCE, so a late answer
   *  reaches every chip painted after it — until then (or if it never
   *  answers) matching falls back to the label stored beside each
   *  palette entry, and colours are never withheld on a round trip. */
  labelToId: Map<string, string>;
  /** The status column ("found whether one library is in view or
   *  five" — C3); null = no status role mapped. Structural, so the
   *  screen's SiteColumn and a library's ColumnConfig both fit. */
  statusCol: { internal: string; termSetId: string } | null;
  /** The signed-in viewer's email, "" when unknown — MINE by email. */
  myEmail: string;
  /** Open flags on a row (issue 23): "" for none, else the chip text.
   *  Captured BY REFERENCE — the screen fills its map after the first
   *  paint. Absent = the flags column is never offered. */
  flagsOf?: (row: DocRow) => string;
  /** The approved version a row is the REVISION of, or 0 (docs/
   *  inForce.ts): its status cell then says "revision of v2.0", so a
   *  row reading "In review" in a list of approved documents explains
   *  itself. Absent = never said. */
  revisionOf?: (row: DocRow) => number;
}

/** A row's status as its cell shows it: the chip, and beside it the
 *  approved version it is the revision of, where it is one. */
export function statusCellFor(ctx: RegisterCellCtx, chip: (value: string) => HTMLElement, row: DocRow, value: string): HTMLElement {
  const major = ctx.revisionOf?.(row) ?? 0;
  if (major <= 0) return chip(value);
  const wrap = el("span", "app-docs-statuswrap");
  wrap.append(chip(value), el("span", "app-docs-revof", revisionWords(major)));
  return wrap;
}

/** The palette's verdict on one status value — colour, glyph, and the
 *  R8 quiet/loud call. The chip AND the tile snapshot resolve through
 *  this one function, so they cannot disagree. */
export function statusTone(
  ctx: RegisterCellCtx,
  value: string
): { color: string; glyph: string; quiet: boolean } {
  const col = ctx.statusCol;
  const entry = paletteEntryFor(
    ctx.dict,
    col?.termSetId ?? "",
    col?.internal ?? "",
    value,
    ctx.labelToId
  );
  const color = resolvePaletteColor(ctx.states, entry?.color ?? "", "");
  const termId = ctx.labelToId.get(value.split(";")[0].trim().toLowerCase()) ?? "";
  return {
    color,
    glyph: entry?.glyph ?? "",
    quiet: termId !== "" && stageOfTerm(ctx.dict, termId) === "approved",
  };
}

/**
 * Status pill: glyph + word so status reads under any colour-vision;
 * both come from the site palette, falling back to the built-in
 * vocabulary when a site has not set a glyph of its own.
 * R8, the quiet/loud rule: APPROVED renders as an OUTLINE; only
 * exception states keep the fill. Tiles and cards share this function,
 * so the rule holds in every view by construction.
 */
export function makeStatusChip(ctx: RegisterCellCtx): (value: string) => HTMLElement {
  return (value: string): HTMLElement => {
    const { color, glyph, quiet } = statusTone(ctx, value);
    const chip = el(
      "span",
      "app-docs-chip",
      glyph !== "" ? `${glyph} ${value}` : withStatusGlyph(value)
    );
    if (quiet) {
      chip.classList.add("app-docs-chip-quiet");
      if (color !== "") chip.style.borderColor = color;
    } else if (color !== "") {
      chip.style.background = color;
      chip.style.color = textOn(color);
    }
    return chip;
  };
}

/** Initials avatar + the full owner text (Vault V3 row anatomy). */
export function ownerCell(v: string): HTMLElement {
  const first = v.split(";")[0].trim();
  const initials = first
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const cell = el("span", "app-docs-ownercell");
  cell.title = v;
  cell.append(
    el("span", "app-docs-avatar", initials === "" ? "•" : initials),
    el("span", "app-docs-ownername", v)
  );
  return cell;
}

/** Mine by EMAIL. Display names collide, and two people called Ben
 *  would each be offered the other's check-in. */
const isMine = (ctx: RegisterCellCtx, row: DocRow): boolean =>
  ctx.myEmail !== "" && (row.checkoutEmail ?? "") === ctx.myEmail;

/** The phone's one cell (Tranche D): the Document cell on top; under
 *  it the status chip, the library (when several are in view) and the
 *  modified date — what the desktop's columns said, stacked. */
export function makePhoneCell(
  ctx: RegisterCellCtx,
  libraryLabel?: (row: DocRow) => string
): (row: DocRow) => HTMLElement {
  const nameCell = makeNameCell(ctx);
  const statusChip = makeStatusChip(ctx);
  return (row: DocRow): HTMLElement => {
    const cell = el("div", "app-docs-phonecell");
    cell.appendChild(nameCell(row));
    const meta = el("div", "app-docs-phonemeta");
    const status = ctx.statusCol !== null ? (row.values[ctx.statusCol.internal] ?? "") : "";
    if (status !== "") meta.appendChild(statusCellFor(ctx, statusChip, row, status));
    const when = [libraryLabel?.(row) ?? "", formatWhen(row.modified)].filter((s) => s !== "");
    if (when.length > 0) meta.appendChild(el("span", "app-docs-phonewhen", when.join(" · ")));
    if (meta.childElementCount > 0) cell.appendChild(meta);
    return cell;
  };
}

/** The Document cell: file-type chip + name stem + the checkout lock. */
export function makeNameCell(ctx: RegisterCellCtx): (row: DocRow) => HTMLElement {
  return (row: DocRow): HTMLElement => {
    const cell = el("span", "app-docs-namecell");
    // extension dropped from the display (Ben, 2026-08-02) — the
    // file-type chip carries it; the full filename stays in title
    const { stem } = splitNameForEllipsis(row.name);
    const nm = el("span", "app-docs-name");
    nm.title = row.name;
    nm.append(el("span", "app-docs-namestem", stem));
    cell.append(fileTypeChip(row.ext), nm);
    // checked out is a state worth seeing without opening anything,
    // and MINE is the only actionable case — so it reads differently
    if ((row.checkoutName ?? "") !== "") {
      const mine = isMine(ctx, row);
      const lock = helpName("doc.register.row.lock", el(
        "span",
        `app-docs-lock${mine ? " app-docs-lock-mine" : ""}`,
        mine ? "✎ you" : `🔒 ${row.checkoutName}`
      ));
      lock.title = mine
        ? "You have this checked out"
        : `Checked out by ${row.checkoutName}`;
      cell.append(lock);
    }
    return cell;
  };
}

/** "phone" (Tranche D): the register's whole width is a phone's — one
 *  stacked column, nothing else. */
export type WidthBucket = "full" | "mid" | "narrow" | "phone";

export interface RegisterColumnOpts {
  /** Column internals to show (already availability-filtered by the
   *  caller — which columns is a VIEW question); sorted into dictionary
   *  order here, so two callers never disagree about sequence.
   *  "Modified" is the one non-dictionary passenger and lands last
   *  among them — and ONLY when listed: a view that hides it stays
   *  hidden (Ben, 2026-08-14; defaults list it explicitly). */
  wanted: string[];
  /** The pane-width bucket (Vault V3): the status column drops out
   *  first as the pane narrows, then every configured column — name
   *  and Modified always survive. */
  bucket: WidthBucket;
  /** Renders a "Library" column after the name when set — the screen
   *  shows it when more than one library is in view, so a row says
   *  which one it came from. Suppressed in the narrow bucket. */
  libraryLabel?: (row: DocRow) => string;
  /** False = the Library column is NOT put beside Document by itself
   *  (report 25, 2026-11-27): the person has a chosen set of columns,
   *  and Library shows only where `LIBRARY_SLOT` is in it. The phone's
   *  line under the name still says the library. */
  libraryAuto?: boolean;
  /** The Library cell for `LIBRARY_SLOT` — given even when one library
   *  is in view, because a person who ticked the column asked for it. */
  libraryCell?: (row: DocRow) => string;
  /** Appended after Modified (the screen's kebab; cards pass none). */
  trailing?: ListColumn<DocRow>[];
  /** True when `wanted` carries an order the person SET (the chooser's
   *  drag, a saved view): keep it. Otherwise the dictionary orders. The
   *  chooser promised "drag to set their order" while this re-sorted
   *  every time (feedback round 1, A2). */
  keepOrder?: boolean;
}

/**
 * The register's column set. Which columns to show is the caller's
 * (view) question; what each one means is the dictionary's answer, so
 * this holds for any number of libraries — and for the screen and the
 * board card alike.
 */
export function buildRegisterColumns(
  ctx: RegisterCellCtx,
  opts: RegisterColumnOpts
): ListColumn<DocRow>[] {
  const dictBy = new Map(ctx.dict.columns.map((c) => [c.internal, c]));
  const roleOf = (internal: string): string => dictBy.get(internal)?.role ?? "";
  const labelOf = (internal: string): string => {
    const c = dictBy.get(internal);
    return c && c.label !== "" ? c.label : internal;
  };
  const statusChip = makeStatusChip(ctx);
  const nameCell = makeNameCell(ctx);

  const nameCol: ListColumn<DocRow> = {
    key: "name",
    label: "Document",
    width: "minmax(190px, 3fr)",
    sortKey: "name",
    render: nameCell,
  };
  const modifiedCol: ListColumn<DocRow> = {
    key: "modified",
    label: "Modified",
    width: "124px",
    sortKey: "modified",
    render: (row) => formatWhen(row.modified),
  };
  // the version label (issue 19): "v3.0"; a minor (draft) version reads
  // muted so a published register scans by the majors
  const versionCol: ListColumn<DocRow> = {
    key: VERSION_FIELD,
    label: "Version",
    width: "84px",
    sortKey: VERSION_FIELD,
    render: (row) => {
      const v = versionLabel(row.values[VERSION_FIELD] ?? "");
      if (v === null) return "";
      return helpName("doc.register.row.version", el("span", `app-docs-version${v.minor ? " app-docs-version-minor" : ""}`, v.text));
    },
  };

  // the phone (Tranche D): ONE column, the stacked cell — no library
  // column, no configured columns, no trailing star or kebab; the
  // header still sorts by name
  if (opts.bucket === "phone") {
    return [
      {
        key: "doc",
        label: "Document",
        width: "minmax(0, 1fr)",
        sortKey: "name",
        render: makePhoneCell(ctx, opts.libraryLabel),
      },
    ];
  }

  const columns: ListColumn<DocRow>[] = [];
  // the caller decides WHICH columns show; the dictionary decides their
  // ORDER, so columns sit in the same relative sequence whatever is
  // hidden (Ben, 2026-08-04). Modified is unknown to the dictionary,
  // so it lands last.
  const wanted = opts.keepOrder === true ? [...opts.wanted] : sortByDictionary(opts.wanted, [...dictBy.keys()]);
  const libraryLabel = opts.libraryLabel;
  // the Document column sits where the chosen order puts its slot —
  // first when the order names no slot — and Library rides beside it
  const libraryCol = (render: (row: DocRow) => string): ListColumn<DocRow> => ({ key: "library", label: "Library", width: "minmax(110px, 1fr)", render });
  const pushName = () => {
    columns.push(nameCol);
    if (libraryLabel !== undefined && opts.libraryAuto !== false) columns.push(libraryCol(libraryLabel));
  };
  if (!wanted.includes(NAME_SLOT)) pushName();
  for (const internal of wanted) {
    if (internal === NAME_SLOT) {
      pushName();
      continue;
    }
    if (internal === LIBRARY_SLOT) {
      // the chooser's own Library row (report 25): where it was put
      const cell = opts.libraryCell ?? libraryLabel;
      if (cell !== undefined && !columns.some((c) => c.key === "library")) columns.push(libraryCol(cell));
      continue;
    }
    if (internal === "Modified") {
      columns.push(modifiedCol);
      continue;
    }
    if (internal === VERSION_FIELD) {
      columns.push(versionCol);
      continue;
    }
    if (internal === FLAGS_FIELD) {
      columns.push({
        key: FLAGS_FIELD,
        label: "Flags",
        width: "minmax(90px, 1fr)",
        sortKey: FLAGS_FIELD,
        render: (row) => {
          const t = ctx.flagsOf?.(row) ?? "";
          return t === "" ? "" : helpName("doc.register.row.flags", el("span", "app-docs-flagcell", t));
        },
      });
      continue;
    }
    const role = roleOf(internal);
    // every chosen column shows whatever the pane's width: a narrow
    // pane scrolls the list sideways with the Document column frozen
    // (Ben, 2026-10-19 — the status column used to vanish under 560px)
    columns.push({
      key: internal,
      label: labelOf(internal),
      // B2 (feedback round 1): every column's header sorts — name and
      // Modified server-side, the rest within the loaded documents
      sortKey: internal,
      render: (row) => {
        const v = row.values[internal] ?? "";
        if (v === "") return "";
        if (role === "status") return helpName("doc.register.row.status", statusCellFor(ctx, statusChip, row, v));
        if (role === "owner") return ownerCell(v);
        // change records read as ref chips (issue 10)
        if (role === "managementOfChange") {
          const recs = parseMocRecords(v);
          if (recs === null) return v;
          const cell = el("span", "app-docs-mocchips");
          for (const r of recs.slice(0, 4)) {
            const label = r.ref !== "" ? r.ref : "link";
            if (r.url !== "") {
              const a = el("a", "app-docs-mocchip", label) as HTMLAnchorElement;
              a.href = r.url;
              a.target = "_blank";
              a.rel = "noopener";
              a.title = r.title !== "" ? r.title : r.url;
              a.addEventListener("click", (e) => e.stopPropagation());
              cell.appendChild(a);
            } else cell.appendChild(el("span", "app-docs-mocchip", label));
          }
          if (recs.length > 4) cell.appendChild(el("span", "app-field-hint", `+${recs.length - 4}`));
          return cell;
        }
        // the links column reads as a count, not JSON (issue 3)
        if (role === "linkedDocuments") {
          const n = linkCount(v);
          return n === 0 ? "" : el("span", "app-docs-linkcount", `${n} link${n === 1 ? "" : "s"}`);
        }
        // RLDAS date fields arrive as ISO — humanize them
        return /^\d{4}-\d{2}-\d{2}T/.test(v) ? formatWhen(v) : v;
      },
    });
  }
  for (const t of opts.trailing ?? []) columns.push(t);
  return columns;
}
