// CaptureCard — a config-driven capture grid. Columns come from the
// columnsJSON input: typed text / number / decimal / yesno / flag / list, with
// list options optionally multi-select, icon-carrying (emoji or data URI),
// and two-layer dependent (a child column declares `parent` and its options
// carry `when` values matched against the parent's selection). Rows are
// free (add/delete) or fixed via rowsJSON headers. The simple capture card
// is just the default single-text-column config.

import { newId } from "../../shared/schema/id";
import {
  Envelope,
  ParsedEnvelope,
  parseEnvelope,
  serializeEnvelope,
} from "../../shared/schema/envelope";

export const SCHEMA_ID = "ltk/capture@1";

export type ColumnType = "text" | "number" | "decimal" | "date" | "datetime" | "yesno" | "flag" | "list" | "person";

export interface ListOption {
  value: string;
  label: string;
  icon: string; // emoji/short glyph, or a data URI rendered as an image
  when: string; // for dependent lists: parent value this option belongs to ("" = always)
}

export interface CaptureColumn {
  key: string;
  label: string;
  type: ColumnType;
  multi: boolean; // list and person columns: allow several
  parent: string; // key of the parent column for dependent lists ("" = none)
  options: ListOption[];
  /** Fixed column width in px (0 / absent = auto). */
  width?: number;
}

export interface RowHeader {
  key: string;
  label: string;
}

export type CellValue = string | number | boolean | string[];

// ---- a PERSON column's cell (Alicia, 2026-11-06; built 2026-11-18) ----------
// The people are kept WITH their identity — "<whoId>|<name>" each — so
// they can later be notified or reported on, not only read. The cell is
// a string[] on purpose: that is a shape every build already carries, so
// an older build saving the row keeps the people it cannot draw (an
// object-valued cell would be DROPPED by its parser and lost on save).

export interface CellPerson {
  /** "" = a typed name with no account behind it. */
  whoId: string;
  who: string;
}

export function encodePeople(people: CellPerson[]): string[] {
  return people.filter((p) => p.who.trim() !== "" || p.whoId !== "").map((p) => `${p.whoId}|${p.who.trim()}`);
}

/** The people in a cell. A bare string (no "|") reads as a name — a
 *  column changed from text to person keeps what was typed. */
export function decodePeople(value: CellValue | undefined): CellPerson[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" && value.trim() !== "" ? [value] : [];
  const out: CellPerson[] = [];
  for (const s of raw) {
    const at = s.indexOf("|");
    const person = at < 0 ? { whoId: "", who: s.trim() } : { whoId: s.slice(0, at).trim(), who: s.slice(at + 1).trim() };
    if (person.who === "" && person.whoId === "") continue;
    if (out.some((x) => (x.whoId !== "" && x.whoId === person.whoId) || (x.whoId === "" && person.whoId === "" && x.who.toLowerCase() === person.who.toLowerCase()))) continue;
    out.push(person);
  }
  return out;
}

/** The names in a person cell, as one line. */
export function peopleText(value: CellValue | undefined): string {
  return decodePeople(value).map((p) => p.who).join(", ");
}

export interface CaptureRow {
  id: string;
  rowKey: string; // matches a RowHeader key when rows are fixed ("" = free row)
  cells: Record<string, CellValue>;
}

export interface CaptureData {
  rows: CaptureRow[];
}

export type CaptureEnvelope = Envelope<CaptureData>;

export const DEFAULT_COLUMNS: CaptureColumn[] = [
  { key: "entry", label: "Entry", type: "text", multi: false, parent: "", options: [] },
];

/** Parse a raw options array into ListOptions (shared with CanvasCard's
 *  choice fields — the option shape is the capture card's). */
export function parseListOptions(raw: unknown): ListOption[] {
  const options: ListOption[] = [];
  if (!Array.isArray(raw)) return options;
  for (const op of raw) {
    if (op === null || op === undefined) continue;
    if (typeof op === "string") {
      options.push({ value: op, label: op, icon: "", when: "" });
      continue;
    }
    if (typeof op !== "object") continue;
    const oo = op as Partial<ListOption>;
    const value =
      typeof oo.value === "string" && oo.value !== ""
        ? oo.value
        : typeof oo.label === "string"
          ? oo.label
          : "";
    if (value === "") continue;
    options.push({
      value,
      label: typeof oo.label === "string" && oo.label !== "" ? oo.label : value,
      icon: typeof oo.icon === "string" ? oo.icon : "",
      when: typeof oo.when === "string" ? oo.when : "",
    });
  }
  return options;
}

/** Parse the columnsJSON input defensively; falls back to the simple card. */
export function parseColumns(raw: string | null | undefined): CaptureColumn[] {
  const t = (raw ?? "").trim();
  if (t === "") return DEFAULT_COLUMNS;
  try {
    const data = JSON.parse(t) as unknown;
    if (!Array.isArray(data)) return DEFAULT_COLUMNS;
    const out: CaptureColumn[] = [];
    for (const raw2 of data) {
      if (!raw2 || typeof raw2 !== "object") continue;
      const o = raw2 as Partial<CaptureColumn> & { options?: unknown };
      const key = typeof o.key === "string" ? o.key.trim() : "";
      if (key === "") continue;
      const type: ColumnType =
        o.type === "number" ||
        o.type === "decimal" ||
        o.type === "date" ||
        o.type === "datetime" ||
        o.type === "yesno" ||
        o.type === "flag" ||
        o.type === "list" ||
        o.type === "person"
          ? o.type
          : "text";
      const options = parseListOptions(o.options);
      const width = typeof o.width === "number" && Number.isFinite(o.width) && o.width > 0 ? Math.round(o.width) : undefined;
      out.push({
        key,
        label: typeof o.label === "string" && o.label !== "" ? o.label : key,
        type,
        multi: o.multi === true,
        parent: typeof o.parent === "string" ? o.parent : "",
        options,
        ...(width !== undefined ? { width } : {}),
      });
    }
    return out.length > 0 ? out : DEFAULT_COLUMNS;
  } catch {
    return DEFAULT_COLUMNS;
  }
}

/** The parsed rows input: fixed row headers, and whether they carry titles. */
export interface RowConfig {
  headers: RowHeader[];
  titled: boolean; // false = a fixed count of untitled rows (no row-head column)
}

/**
 * Parse the rowsJSON input into a row configuration:
 *   • "" (empty)                → free rows (add/delete)
 *   • a single number, e.g. "5" → 5 fixed, untitled rows (no row-head column)
 *   • [{key,label}] / [labels]  → fixed rows with titles (row-head column)
 */
export function parseRows(raw: string | null | undefined): RowConfig {
  const t = (raw ?? "").trim();
  if (t === "") return { headers: [], titled: true };

  if (/^\d+$/.test(t)) {
    const n = Math.max(1, Math.min(200, parseInt(t, 10)));
    const headers: RowHeader[] = [];
    for (let i = 1; i <= n; i++) headers.push({ key: `r${i}`, label: "" });
    return { headers, titled: false };
  }

  try {
    const data = JSON.parse(t) as unknown;
    if (!Array.isArray(data)) return { headers: [], titled: true };
    const headers: RowHeader[] = [];
    for (const raw2 of data) {
      if (typeof raw2 === "string" && raw2.trim() !== "") {
        headers.push({ key: raw2.trim(), label: raw2.trim() });
      } else if (raw2 && typeof raw2 === "object") {
        const o = raw2 as Partial<RowHeader>;
        const key = typeof o.key === "string" ? o.key.trim() : "";
        if (key === "") continue;
        headers.push({
          key,
          label: typeof o.label === "string" && o.label !== "" ? o.label : key,
        });
      }
    }
    return { headers, titled: true };
  } catch {
    return { headers: [], titled: true };
  }
}

/** Is there anything in a row worth keeping? An unticked box, an empty
 *  text and an empty list are nothing; a number — zero included — and a
 *  ticked box are something. Pure. */
export function hasContent(cells: Record<string, CellValue | undefined>): boolean {
  return Object.values(cells).some((v) => {
    if (v === undefined || v === false) return false;
    if (typeof v === "string") return v.trim() !== "";
    if (Array.isArray(v)) return v.length > 0;
    return true;
  });
}

/** The row each fixed place holds (a key twice over: the last one). */
function placed(rows: CaptureRow[], headers: RowHeader[]): (CaptureRow | undefined)[] {
  const byKey = new Map(rows.map((r) => [r.rowKey, r]));
  return headers.map((h) => byKey.get(h.key));
}

/** The document's rows with one for every fixed place, in order. A row
 *  with no place under the Rows setting as it is now is KEPT after them,
 *  undrawn: until 2026-12-31 it was dropped, and the next edit saved the
 *  card without it. It shows again when the setting has its place. */
export function withPlaces(rows: CaptureRow[], headers: RowHeader[]): CaptureRow[] {
  if (headers.length === 0) return rows;
  const mine = placed(rows, headers).map((r, i) => r ?? { id: newId("row"), rowKey: headers[i].key, cells: {} });
  return [...mine, ...rows.filter((r) => !mine.includes(r))];
}

/** The rows the setting shows. Free rows: every row, but for a fixed place
 *  nobody filled in. */
export function drawnRows(rows: CaptureRow[], headers: RowHeader[]): CaptureRow[] {
  if (headers.length === 0) return rows.filter((r) => r.rowKey === "" || hasContent(r.cells));
  return placed(rows, headers).filter((r): r is CaptureRow => r !== undefined);
}

/** Parse a raw row array into CaptureRows (shared with CanvasCard's
 *  mini-table fields, whose values are capture rows). */
export function parseRowList(raw: unknown): CaptureRow[] {
  const rows: CaptureRow[] = [];
  if (!Array.isArray(raw)) return rows;
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Partial<CaptureRow> & { cells?: unknown };
    const cells: Record<string, CellValue> = {};
    if (o.cells && typeof o.cells === "object") {
      for (const [k, v] of Object.entries(o.cells as Record<string, unknown>)) {
        if (
          typeof v === "string" ||
          typeof v === "number" ||
          typeof v === "boolean"
        ) {
          cells[k] = v;
        } else if (Array.isArray(v)) {
          cells[k] = v.map((x) => String(x));
        }
      }
    }
    rows.push({
      id: typeof o.id === "string" && o.id !== "" ? o.id : newId("row"),
      rowKey: typeof o.rowKey === "string" ? o.rowKey : "",
      cells,
    });
  }
  return rows;
}

function parseData(data: unknown): CaptureData {
  if (!data || typeof data !== "object") return { rows: [] };
  const d = data as { rows?: unknown };
  return { rows: parseRowList(d.rows) };
}

export function parseCapture(
  raw: string | null | undefined
): ParsedEnvelope<CaptureData> {
  return parseEnvelope(raw, SCHEMA_ID, parseData);
}

export function serializeCapture(env: CaptureEnvelope): string {
  return serializeEnvelope(env);
}
