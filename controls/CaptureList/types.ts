// The Capture list (issue review 2026-12-21, issue 1): a running list,
// newest first, that never fills. PURE.
//
// A Capture card keeps every row in ONE record, about a million
// characters, written whole on every save. A list that grows for years
// outgrows that, and two people adding at the same moment write the
// same record. Here each entry is ONE ROW of the dated series
// (`ben_ltkcardseries`), keyed `e|<id>`, dated the day it was added,
// its cells in the row's long value. So the list has no ceiling, the
// newest are read without the rest, and an entry is its own write.
//
// It is a card type of its own beside the Capture card (Ben's choice):
// the Capture card and its store are not touched. It uses the Capture
// card's column types and cells.

import { CaptureColumn, CellValue, decodePeople } from "../CaptureCard/types";

/** The card's own tiny document: it carries the stored picture; the
 *  entries are in the series. */
export const LIST_SCHEMA_ID = "ltk/capturelist@1";

/** An entry's key in the series: `e|<id>`. */
export const ENTRY_PREFIX = "e|";

/** The most characters one entry's cells may take as JSON: the series
 *  row's long value holds 4,000. */
export const ENTRY_MAX = 3900;

/** How many entries the card shows unless its settings say otherwise. */
export const DEFAULT_SHOWN = 10;

export interface ListEntry {
  id: string;
  /** The day it was added, yyyy-mm-dd: its row's date. */
  added: string;
  cells: Record<string, CellValue>;
}

/** A series cell as this card reads and writes it. */
export interface ListCell {
  key: string;
  date: string;
  shift: string;
  value: string;
  long?: string;
}

/** A new entry's id: the moment it was made, so entries of one day keep
 *  the order they were added in, and a few random letters so two people
 *  adding in the same millisecond do not share one. */
export function newEntryId(now: Date, rand: () => number = Math.random): string {
  const p = (v: number, n = 2) => String(v).padStart(n, "0");
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}${p(now.getMilliseconds(), 3)}`;
  const tail = Math.floor(rand() * 46656).toString(36).padStart(3, "0");
  return `${stamp}${tail}`;
}

/** The day an entry made at `now` is dated: the local calendar day. */
export function dayOf(now: Date): string {
  const p = (v: number) => String(v).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function cleanCells(raw: unknown): Record<string, CellValue> {
  const cells: Record<string, CellValue> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return cells;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") cells[k] = v;
    else if (Array.isArray(v)) cells[k] = v.map((x) => String(x));
  }
  return cells;
}

/** A series cell as an entry; null for a cell that is not one, or whose
 *  long value cannot be read (it is left alone, never shown as blank). */
export function entryFromCell(c: ListCell): ListEntry | null {
  if (!c.key.startsWith(ENTRY_PREFIX) || c.key.length === ENTRY_PREFIX.length) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(c.long ?? "");
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return { id: c.key.slice(ENTRY_PREFIX.length), added: c.date.slice(0, 10), cells: cleanCells(parsed) };
}

/** An entry as its series cell. The short value is a line of its words
 *  (for anyone reading the table), the long value its cells. */
export function cellFromEntry(e: ListEntry, columns: CaptureColumn[]): ListCell {
  return { key: `${ENTRY_PREFIX}${e.id}`, date: e.added, shift: "-", value: entryText(e.cells, columns).slice(0, 380) || "-", long: JSON.stringify(e.cells) };
}

/** How many characters an entry is OVER what one row holds (0 = it fits). */
export function overLength(cells: Record<string, CellValue>): number {
  return Math.max(0, JSON.stringify(cells).length - ENTRY_MAX);
}

/** Newest first: by the day added, then by the moment within it. */
export function sortNewest(entries: ListEntry[]): ListEntry[] {
  return [...entries].sort((a, b) => (a.added !== b.added ? (a.added < b.added ? 1 : -1) : a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/** One cell as words: what a person would read in it. */
export function cellText(col: CaptureColumn, v: CellValue | undefined): string {
  if (v === undefined || v === "") return "";
  if (col.type === "person") return decodePeople(v).map((p) => p.who).join(", ");
  if (col.type === "yesno" || col.type === "flag") return v === true || v === "yes" || v === "true" ? "Yes" : v === false || v === "no" || v === "false" ? "No" : String(v);
  if (col.type === "list") {
    const vals = Array.isArray(v) ? v : [String(v)];
    return vals.map((x) => col.options.find((o) => o.value === x)?.label ?? x).join(", ");
  }
  if (col.type === "date" || col.type === "datetime") {
    // in words a search can find ("21 Dec 2026"); the time kept as typed
    const raw = String(v);
    const day = addedWords(raw.slice(0, 10));
    return day === "" ? raw : `${day}${raw.length > 10 ? ` ${raw.slice(11, 16)}` : ""}`;
  }
  return Array.isArray(v) ? v.join(", ") : String(v);
}

/** An entry's words, column by column. */
export function entryText(cells: Record<string, CellValue>, columns: CaptureColumn[]): string {
  return columns
    .map((c) => cellText(c, cells[c.key]))
    .filter((t) => t !== "")
    .join(" · ");
}

/** The day an entry was added, as the card writes it: "21 Dec 2026". */
export function addedWords(added: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(added);
  if (!m) return "";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}`;
}

/** Does an entry match what was typed? Every word typed must be found,
 *  in its cells' words or in the day it was added ("dec 2026", "21 dec",
 *  "2026-12"). Empty = every entry. */
export function matchesSearch(e: ListEntry, columns: CaptureColumn[], typed: string): boolean {
  const words = typed.trim().toLowerCase().split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) return true;
  const hay = `${entryText(e.cells, columns)} ${addedWords(e.added)} ${e.added}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** "Show the newest n entries": a whole number above zero; anything else
 *  (empty included) is 0 = show them all. */
export function parseShown(raw: unknown): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 1 ? Math.min(500, Math.floor(n)) : 0;
}

/** The entries on show: the newest `limit` (0 = all), or all of them
 *  when the person asked for all, narrowed by what was typed. */
export function shownEntries(entries: ListEntry[], columns: CaptureColumn[], limit: number, all: boolean, typed: string): ListEntry[] {
  const sorted = sortNewest(entries);
  if (all) return sorted.filter((e) => matchesSearch(e, columns, typed));
  return limit > 0 ? sorted.slice(0, limit) : sorted;
}
