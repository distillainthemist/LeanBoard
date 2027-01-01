// The Advanced winning conditions card (docs/advanced-conditions-plan-
// 2026-12-21.md): areas down the card, a ROW for each roster inside an
// area, each row with its conditions over a narrow run of days and its
// own capture fields for one day or shift.
//
// What is kept, and where:
//
//  - the SETTINGS (`settings.advConditions`): the areas, their rows, the
//    conditions and the fields. Rows, conditions and fields have FIXED
//    ids, so a rename keeps its history (today's card keys a mark by the
//    condition's name);
//  - the DATA: one entry of the dated series (`ben_ltkcardseries`) for
//    each mark and each field value, keyed by row, by condition or
//    field, by date and by shift. The card's document carries nothing
//    but the picture.
//
// Pure: no DOM, no store. The editor draws from these; the app's mount
// (`app/src/conditions/advancedCard.ts`) reads and writes the series.

import { Envelope, ParsedEnvelope, parseEnvelope, serializeEnvelope } from "../../shared/schema/envelope";
import { crewOnShift, DAY_LABELS, MONTH_LABELS, parseLocalDate, parseRosterPattern, RosterBlock } from "../../shared/schema/recurrence";
import { ListOption, parseListOptions } from "../CaptureCard/types";
import type { CanvasValue } from "../CanvasCard/types";
import { NumberRag, ragFor } from "../../shared/schema/rag";

export const SCHEMA_ID = "ltk/advconditions@1";

/** The key a slot's settings keep this card's own setup under (the
 *  studio's `draft.extraTop`). One place, so the card, its builder and
 *  the rename pass agree. */
export const ADV_SETTINGS_KEY = "advConditions";

/** The document: the picture's carrier, nothing else. */
export type AdvEnvelope = Envelope<Record<string, never>>;

export function parseAdvDoc(raw: string | null | undefined): ParsedEnvelope<Record<string, never>> {
  return parseEnvelope(raw, SCHEMA_ID, () => ({}));
}

export function serializeAdvDoc(env: AdvEnvelope): string {
  return serializeEnvelope(env);
}

// ---- the settings -------------------------------------------------------

/** The Canvas field types that fit a row (plan, point 5), and the one
 *  type of this card's own: numbered lines. */
export const ADV_FIELD_TYPES = [
  "text",
  "longtext",
  "lines",
  "number",
  "decimal",
  "percent",
  "choice",
  "multichoice",
  "yesno",
  "status",
  "person",
  "people",
  "date",
  "rating",
  "checklist",
  "url",
] as const;

export type AdvFieldType = (typeof ADV_FIELD_TYPES)[number];

export const ADV_TYPE_LABEL: Record<AdvFieldType, string> = {
  text: "Text",
  longtext: "Long text",
  lines: "Numbered lines",
  number: "Whole number",
  decimal: "Decimal",
  percent: "Percent",
  choice: "Choice",
  multichoice: "Multi choice",
  yesno: "Yes / no",
  status: "Status",
  person: "Person",
  people: "People",
  date: "Date",
  rating: "Rating",
  checklist: "Checklist",
  url: "Link",
};

export interface AdvCondition {
  id: string;
  name: string;
  /** The description shown under the name. */
  prompt: string;
  /** A mark (the card's states), or a number judged against its target
   *  (issue review 2026-12-30). */
  kind: "mark" | "number";
  /** kind "number": what follows the figure ("%", "t"), and what it is
   *  judged by; null = none. */
  unit: string;
  target: number | null;
  low: number | null;
  high: number | null;
}

/** A condition with everything but its name at rest. */
export const newCondition = (id: string, name = ""): AdvCondition => ({ id, name, prompt: "", kind: "mark", unit: "", target: null, low: null, high: null });

export interface AdvField {
  id: string;
  type: AdvFieldType;
  label: string;
  /** Shown grey while the field is empty. */
  hint: string;
  /** choice / multichoice. */
  options: ListOption[];
  /** Numbered lines: how many (1 to 6). */
  lines: number;
  /** Carried until changed (plan, point 6); false = blank each day or
   *  shift. */
  carry: boolean;
}

/** What a row IS (plan, D1): the teams of its area on one roster
 *  pattern, taking turns; one team with no roster; the whole place; or a
 *  row made by hand. */
export type RowKind = "pattern" | "team" | "whole" | "hand";

/** One mark a day, or a day half and a night half. */
export type Grain = "day" | "shift";

/** What one column of the card is (issue review 2026-12-30): a day, a
 *  weekday, or a week, known by its Monday. One for the whole card. */
export type Interval = "day" | "weekday" | "week";
const INTERVALS: Interval[] = ["day", "weekday", "week"];

export interface AdvRow {
  id: string;
  kind: RowKind;
  /** kind "pattern": the site pattern's id. */
  pattern: string;
  /** kind "team": the team's name. */
  team: string;
  /** Its name on the card; "" = the pattern's or the team's own. */
  name: string;
  /** Stored so the card draws right before the site's rosters are read;
   *  a pattern row's is put right from its pattern at each mount. */
  grain: Grain;
  /** Used when the card's conditions are specific. */
  conditions: AdvCondition[];
  /** Used when the card's fields are specific. */
  fields: AdvField[];
}

/** A super-row: a department or an area, or a heading made by hand. */
export interface AdvGroup {
  id: string;
  department: string;
  /** "" = the department itself. */
  area: string;
  /** Its heading; "" = the area's or the department's own name. */
  name: string;
  rows: AdvRow[];
}

export type ListMode = "standard" | "specific";

export interface AdvConfig {
  /** The site the areas are of (the board's own when the card was set up). */
  site: string;
  groups: AdvGroup[];
  /** As chosen; what the card runs by is `intervalOf`. */
  interval: Interval;
  condMode: ListMode;
  /** The standard list. */
  conditions: AdvCondition[];
  fieldMode: ListMode;
  /** The standard set. */
  fields: AdvField[];
}

export const MAX_GROUPS = 24;
export const MAX_ROWS = 8;
export const MAX_CONDITIONS = 12;
export const MAX_FIELDS = 8;
export const MAX_LINES = 6;
const NAME_MAX = 80;
const PROMPT_MAX = 200;
export const UNIT_MAX = 8;

export function emptyAdvConfig(): AdvConfig {
  return { site: "", groups: [], interval: "day", condMode: "standard", conditions: [], fieldMode: "standard", fields: [] };
}

const str = (v: unknown, max = NAME_MAX): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ID_RE = /^[a-z0-9]{1,12}$/;

/** A fresh short id, unlike any in `taken` (which it is added to). */
export function mintId(taken: Set<string>, random: () => number = Math.random): string {
  for (;;) {
    const id = Math.floor(random() * 36 ** 5)
      .toString(36)
      .padStart(5, "0");
    if (!taken.has(id)) {
      taken.add(id);
      return id;
    }
  }
}

/** An id as stored; where it is missing, malformed or already used in
 *  its list, one made from its POSITION (`fallback`). Never a random
 *  one: an id is what the series is keyed by, and settings read twice
 *  must give the same ids, or what was captured is lost at the next
 *  open. (The builder mints its ids when a thing is made, and stores
 *  them; this is for settings that reach the card without.) */
function idOf(raw: unknown, taken: Set<string>, fallback: string): string {
  const id = typeof raw === "string" ? raw.trim() : "";
  if (ID_RE.test(id) && !taken.has(id)) {
    taken.add(id);
    return id;
  }
  let made = fallback.slice(0, 10);
  for (let n = 2; taken.has(made); n++) made = `${fallback.slice(0, 9)}${n.toString(36)}`.slice(0, 12);
  taken.add(made);
  return made;
}

function parseConditionList(raw: unknown): AdvCondition[] {
  const out: AdvCondition[] = [];
  if (!Array.isArray(raw)) return out;
  const taken = new Set<string>();
  for (const item of raw) {
    if (out.length >= MAX_CONDITIONS) break;
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const name = str(o.name);
    if (name === "") continue;
    const figure = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
    out.push({
      id: idOf(o.id, taken, `c${out.length}`),
      name,
      prompt: str(o.prompt, PROMPT_MAX),
      kind: o.kind === "number" ? "number" : "mark",
      unit: str(o.unit, UNIT_MAX),
      target: figure(o.target),
      low: figure(o.low),
      high: figure(o.high),
    });
  }
  return out;
}

function parseFieldList(raw: unknown): AdvField[] {
  const out: AdvField[] = [];
  if (!Array.isArray(raw)) return out;
  const taken = new Set<string>();
  for (const item of raw) {
    if (out.length >= MAX_FIELDS) break;
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const type = (ADV_FIELD_TYPES as readonly string[]).includes(String(o.type)) ? (o.type as AdvFieldType) : "text";
    const label = str(o.label);
    if (label === "") continue;
    const lines = typeof o.lines === "number" && Number.isFinite(o.lines) ? Math.max(1, Math.min(MAX_LINES, Math.round(o.lines))) : 3;
    out.push({
      id: idOf(o.id, taken, `f${out.length}`),
      type,
      label,
      hint: str(o.hint, PROMPT_MAX),
      options: type === "choice" || type === "multichoice" ? parseListOptions(o.options) : [],
      lines,
      carry: o.carry === true,
    });
  }
  return out;
}

const KINDS: RowKind[] = ["pattern", "team", "whole", "hand"];

/** The settings as stored, made safe: never throws, every id present and
 *  unique in its list, every limit kept. */
export function parseAdvConfig(raw: unknown): AdvConfig {
  let o: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw) as unknown;
      if (v && typeof v === "object" && !Array.isArray(v)) o = v as Record<string, unknown>;
    } catch {
      o = null;
    }
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    o = raw as Record<string, unknown>;
  }
  if (!o) return emptyAdvConfig();
  const groups: AdvGroup[] = [];
  const groupIds = new Set<string>();
  const rowIds = new Set<string>();
  for (const g of Array.isArray(o.groups) ? o.groups : []) {
    if (groups.length >= MAX_GROUPS) break;
    if (!g || typeof g !== "object") continue;
    const go = g as Record<string, unknown>;
    const rows: AdvRow[] = [];
    for (const r of Array.isArray(go.rows) ? go.rows : []) {
      if (rows.length >= MAX_ROWS) break;
      if (!r || typeof r !== "object") continue;
      const ro = r as Record<string, unknown>;
      const kind = KINDS.includes(ro.kind as RowKind) ? (ro.kind as RowKind) : "whole";
      rows.push({
        id: idOf(ro.id, rowIds, `r${groups.length}x${rows.length}`),
        kind,
        pattern: kind === "pattern" ? str(ro.pattern) : "",
        team: kind === "team" ? str(ro.team, 100) : "",
        name: str(ro.name),
        grain: ro.grain === "shift" ? "shift" : "day",
        conditions: parseConditionList(ro.conditions),
        fields: parseFieldList(ro.fields),
      });
    }
    // a place always has a row: with none chosen it is one row, one
    // mark a day — its id from the place's position, never minted here
    if (rows.length === 0) rows.push({ ...wholeRow(new Set()), id: idOf(undefined, rowIds, `r${groups.length}x0`) });
    groups.push({ id: idOf(go.id, groupIds, `g${groups.length}`), department: str(go.department, 120), area: str(go.area, 120), name: str(go.name), rows });
  }
  return {
    site: str(o.site, 120),
    groups,
    interval: INTERVALS.includes(o.interval as Interval) ? (o.interval as Interval) : "day",
    condMode: o.condMode === "specific" ? "specific" : "standard",
    conditions: parseConditionList(o.conditions),
    fieldMode: o.fieldMode === "specific" ? "specific" : "standard",
    fields: parseFieldList(o.fields),
  };
}

/** The row of a place with no roster or team chosen. */
export function wholeRow(taken: Set<string>): AdvRow {
  return { id: mintId(taken), kind: "whole", pattern: "", team: "", name: "", grain: "day", conditions: [], fields: [] };
}

/** Every row id of a card's settings (to mint a new one beside). */
export function rowIdsOf(cfg: AdvConfig): Set<string> {
  return new Set(cfg.groups.flatMap((g) => g.rows.map((r) => r.id)));
}

/** Has the card anything to show? */
export function isSetUp(cfg: AdvConfig): boolean {
  return cfg.groups.length > 0;
}

/** Has a row that needs its DAYS: one that follows a roster (whose crew is
 *  on is a matter of the day), or one with a day and a night mark. */
export function needsDays(cfg: AdvConfig): boolean {
  return cfg.groups.some((g) => g.rows.some((r) => r.kind === "pattern" || r.grain === "shift"));
}

/** What one column is: the card's choice, and every day while a row needs
 *  its days. The choice is kept for when none does. */
export function intervalOf(cfg: AdvConfig): Interval {
  return needsDays(cfg) ? "day" : cfg.interval;
}

/** The conditions a row is rated on. */
export function conditionsOf(cfg: AdvConfig, row: AdvRow): AdvCondition[] {
  return cfg.condMode === "standard" ? cfg.conditions : row.conditions;
}

/** The fields a row captures. */
export function fieldsOf(cfg: AdvConfig, row: AdvRow): AdvField[] {
  return cfg.fieldMode === "standard" ? cfg.fields : row.fields;
}

/** Standard to specific, keeping every id: each row starts with a copy of
 *  the standard list, so what was captured under it still shows. A row
 *  that already has its own list keeps it. */
export function conditionsToSpecific(cfg: AdvConfig): AdvConfig {
  return {
    ...cfg,
    condMode: "specific",
    groups: cfg.groups.map((g) => ({ ...g, rows: g.rows.map((r) => (r.conditions.length > 0 ? r : { ...r, conditions: cfg.conditions.map((c) => ({ ...c })) })) })),
  };
}

export function fieldsToSpecific(cfg: AdvConfig): AdvConfig {
  return {
    ...cfg,
    fieldMode: "specific",
    groups: cfg.groups.map((g) => ({ ...g, rows: g.rows.map((r) => (r.fields.length > 0 ? r : { ...r, fields: cfg.fields.map((f) => ({ ...f, options: f.options.map((op) => ({ ...op })) })) })) })),
  };
}

/** Specific to standard: the standard list as it was left; where there
 *  is none, the first row's that has one. The rows keep their own lists,
 *  unused, in case the card is switched back. */
export function conditionsToStandard(cfg: AdvConfig): AdvConfig {
  const first = cfg.groups.flatMap((g) => g.rows).find((r) => r.conditions.length > 0);
  return { ...cfg, condMode: "standard", conditions: cfg.conditions.length > 0 ? cfg.conditions : (first?.conditions ?? []).map((c) => ({ ...c })) };
}

export function fieldsToStandard(cfg: AdvConfig): AdvConfig {
  const first = cfg.groups.flatMap((g) => g.rows).find((r) => r.fields.length > 0);
  return { ...cfg, fieldMode: "standard", fields: cfg.fields.length > 0 ? cfg.fields : (first?.fields ?? []).map((f) => ({ ...f })) };
}

/** A group's heading. */
export function groupTitle(g: AdvGroup): string {
  return g.name !== "" ? g.name : g.area !== "" ? g.area : g.department;
}

/** A row's name: its own; else `fallback` (the pattern's name, as the
 *  site holds it now); else the team's; "" for the whole place. */
export function rowTitle(row: AdvRow, fallback = ""): string {
  if (row.name !== "") return row.name;
  if (row.kind === "team") return row.team;
  return fallback;
}

// ---- days and shifts ----------------------------------------------------

/** A day `n` days from `iso`, by calendar FIELDS: a day is not always
 *  86,400,000 ms, and a run walked in milliseconds loses a day at a
 *  daylight-saving change. */
export function addDaysIso(iso: string, n: number): string {
  const d = parseLocalDate(iso);
  if (!d) return iso;
  const to = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${to.getFullYear()}-${p(to.getMonth() + 1)}-${p(to.getDate())}`;
}

/** Whole days from `a` to `b` (negative when `b` is earlier). */
export function daysApart(a: string, b: string): number {
  const da = parseLocalDate(a);
  const db = parseLocalDate(b);
  if (!da || !db) return 0;
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) - Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
}

export interface DayCol {
  /** A week's Monday. */
  date: string;
  /** "Mon". */
  weekday: string;
  /** "21". */
  day: string;
  /** "Mon 21 Dec"; "Week of 21 Dec". */
  title: string;
  /** Said over the number in place of the weekday's letter: a week's
   *  month, where it is a new one. */
  over?: string;
}

/** "Mon 21 Dec". */
export function dayTitle(iso: string): string {
  const d = parseLocalDate(iso);
  return d ? `${DAY_LABELS[d.getDay()]} ${d.getDate()} ${MONTH_LABELS[d.getMonth()]}` : iso;
}

/** `n` days ending on `end`, oldest first. */
export function dayRun(end: string, n: number): DayCol[] {
  const out: DayCol[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDaysIso(end, -i);
    const d = parseLocalDate(date);
    out.push({ date, weekday: d ? DAY_LABELS[d.getDay()] : "", day: d ? String(d.getDate()) : "", title: dayTitle(date) });
  }
  return out;
}

/** The column a day falls in: itself; the Friday before a weekend; its
 *  week's Monday. */
export function periodOf(interval: Interval, iso: string): string {
  const d = parseLocalDate(iso);
  if (!d || interval === "day") return iso;
  const dow = d.getDay();
  if (interval === "week") return addDaysIso(iso, -((dow + 6) % 7));
  return dow === 6 ? addDaysIso(iso, -1) : dow === 0 ? addDaysIso(iso, -2) : iso;
}

/** `n` columns on from the one `iso` falls in (back, when negative). */
export function addPeriods(interval: Interval, iso: string, n: number): string {
  if (interval === "day") return addDaysIso(iso, n);
  let at = periodOf(interval, iso);
  if (interval === "week") return addDaysIso(at, n * 7);
  for (let left = Math.abs(n); left > 0; left--) {
    at = addDaysIso(at, n < 0 ? -1 : 1);
    while ([0, 6].includes(parseLocalDate(at)?.getDay() ?? 1)) at = addDaysIso(at, n < 0 ? -1 : 1);
  }
  return at;
}

/** "Mon 21 Dec", or "Week of 21 Dec". */
export function periodTitle(interval: Interval, iso: string): string {
  return interval === "week" ? `Week of ${dayTitle(iso).replace(/^\S+ /, "")}` : dayTitle(iso);
}

/** `n` columns ending on the one `end` falls in, oldest first. */
export function periodRun(interval: Interval, end: string, n: number): DayCol[] {
  if (interval === "day") return dayRun(end, n);
  const out: DayCol[] = [];
  let date = addPeriods(interval, end, -(n - 1));
  let month = "";
  for (let i = 0; i < n; i++, date = addPeriods(interval, date, 1)) {
    const [weekday, day, mon] = dayTitle(date).split(" ");
    out.push({ date, weekday, day, title: periodTitle(interval, date), ...(interval === "week" ? { over: mon === month ? "" : mon } : {}) });
    month = mon;
  }
  return out;
}

/** The columns a mark is made over, and the fewest a long run shows. */
export const RUN_DAYS = 7;
/** The most columns of history with the fields hidden: five weeks of
 *  days. */
export const LONG_RUN_MAX = 35;

/** The day and shift the card's fields and wide cells show. A card with
 *  no day-and-night row keeps `shift` at "D" and steps by day. */
export interface Slot {
  date: string;
  shift: "D" | "N";
}

/** The shift a row's entry for a slot is kept under: a day row has one
 *  entry a day ("-"), whichever shift the card is on. */
export type CellShift = "-" | "D" | "N";

export function cellShift(grain: Grain, slot: Slot): CellShift {
  return grain === "shift" ? slot.shift : "-";
}

/** A history cell of a row with a day and a night: the day's colour
 *  above the diagonal, the night's below it, and ALWAYS a line between
 *  them, so the split reads where both halves are one colour or both
 *  are empty (Ben, test 4 of the round, 2026-12-21: "keep a diagonal
 *  line so it is clear for these rows there is a day night split").
 *  Corner to corner whatever the cell's shape, matching the half a
 *  press is read as. */
export const SPLIT_LINE_PX = 1.5;

export function splitFill(day: string, night: string, line: string): string {
  const h = SPLIT_LINE_PX / 2;
  return `linear-gradient(to bottom right, ${day} 0 calc(50% - ${h}px), ${line} calc(50% - ${h}px) calc(50% + ${h}px), ${night} calc(50% + ${h}px) 100%)`;
}

/** What a row says it is marking, under its name: "Night · Bake C on",
 *  "Day". On a card that steps by shift EVERY row says its own day or
 *  night, because one heading over the wide column called a day crew's
 *  mark a night's (Ben, test 3 of the round, 2026-12-21): a row with one
 *  mark a day is marking its DAY whichever shift the card stands on. A
 *  card with no night rows says only who is on. */
export function rowMarking(grain: Grain, slot: Slot, byShift: boolean, crew: string): string {
  const what = !byShift ? "" : cellShift(grain, slot) === "N" ? "Night" : "Day";
  const who = crew !== "" ? `${crew} on` : "";
  return [what, who].filter((w) => w !== "").join(" · ");
}

/** Has the card a row with a day half and a night half? Then the arrows
 *  step by shift (plan, point 7a). */
export function stepsByShift(cfg: AdvConfig): boolean {
  return cfg.groups.some((g) => g.rows.some((r) => r.grain === "shift"));
}

const slotOrder = (s: Slot): string => `${s.date}${s.shift === "N" ? "1" : "0"}`;

/** One step back (-1) or on (+1): day, night, next day where the card
 *  steps by shift; a day at a time otherwise. Never past `last`. */
export function stepSlot(slot: Slot, dir: -1 | 1, byShift: boolean, last: Slot, interval: Interval = "day"): Slot {
  let next: Slot;
  if (!byShift) next = { date: addPeriods(interval, slot.date, dir), shift: "D" };
  else if (dir === 1) next = slot.shift === "D" ? { date: slot.date, shift: "N" } : { date: addDaysIso(slot.date, 1), shift: "D" };
  else next = slot.shift === "N" ? { date: slot.date, shift: "D" } : { date: addDaysIso(slot.date, -1), shift: "N" };
  return slotOrder(next) > slotOrder(last) ? slot : next;
}

/** The last slot the card can be on: the meeting's date, and its night
 *  where the card steps by shift. */
export function lastSlot(anchor: string, byShift: boolean): Slot {
  return { date: anchor, shift: byShift ? "N" : "D" };
}

/** Where the run of days ends once the chosen day has moved: the run
 *  follows when the day passes either edge, and never runs past the
 *  meeting's date. */
export function runEndFor(runEnd: string, chosen: string, anchor: string, days = RUN_DAYS, interval: Interval = "day"): string {
  const start = addPeriods(interval, runEnd, -(days - 1));
  let end = runEnd;
  if (chosen < start) end = addPeriods(interval, chosen, days - 1);
  else if (chosen > runEnd) end = chosen;
  return end > anchor ? anchor : end;
}

/** May a mark or a field of this column be changed? Within the 7 ending
 *  on the meeting's own (plan, point 8). */
export function dayEditable(date: string, anchor: string, interval: Interval = "day"): boolean {
  return date <= anchor && date >= addPeriods(interval, anchor, -(RUN_DAYS - 1));
}

/** "HH:MM" as minutes; null when unreadable. */
function minutesOf(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

export const DEFAULT_DAY_START = "06:00";

/** The slot the card opens on: the shift the meeting falls in, by the
 *  roster's own day start (plan, point 7a). The day shift runs twelve
 *  hours from the day start; before it, the meeting is in the night
 *  that began the day before. `when` is the meeting's date and time as
 *  stored ("2026-12-21T07:00…"); with no time, the day shift. */
export function openingSlot(when: string, dayStart: string, byShift: boolean, today: string): Slot {
  const date = /^\d{4}-\d{2}-\d{2}/.test(when.trim()) ? when.trim().slice(0, 10) : today;
  if (!byShift) return { date, shift: "D" };
  const at = /T(\d{2}:\d{2})/.exec(when);
  const t = at ? minutesOf(at[1]) : null;
  if (t === null) return { date, shift: "D" };
  const start = minutesOf(dayStart) ?? minutesOf(DEFAULT_DAY_START)!;
  if (t < start) return { date: addDaysIso(date, -1), shift: "N" };
  return { date, shift: t < start + 12 * 60 ? "D" : "N" };
}

/** "Mon 21 Dec", and ", day" or ", night" for a row with both. */
export function slotWords(date: string, shift: CellShift, interval: Interval = "day"): string {
  return periodTitle(interval, date) + (shift === "D" ? ", day" : shift === "N" ? ", night" : "");
}

// ---- the crew on shift --------------------------------------------------

/** A pattern row's roster, as the site holds it now. */
export interface RowRoster {
  /** The pattern's name, for a row with none of its own. */
  name: string;
  pattern: string;
  baseDate: string;
  places: string[];
  dayStart: string;
  /** The teams of the row's place on each of the pattern's places, by
   *  the place's name in lower case. */
  teams: Record<string, string[]>;
}

/** A pattern's grain: a day half and a night half once it has a night
 *  block; one mark a day otherwise. */
export function grainOfPattern(pattern: string): Grain {
  return parseRosterPattern(pattern).some((b: RosterBlock) => b.type === "N") ? "shift" : "day";
}

/** Who is on: the team on the place the roster puts on that day or
 *  night, by its own name; the place's name where no team of this area
 *  holds it; "" with no roster, or nobody on. */
export function crewOn(roster: RowRoster | undefined, date: string, shift: CellShift): string {
  if (!roster) return "";
  const base = parseLocalDate(roster.baseDate);
  const day = parseLocalDate(date);
  const blocks = parseRosterPattern(roster.pattern);
  if (!base || !day || blocks.length === 0) return "";
  const place = crewOnShift(blocks, roster.places, base, day, shift === "N" ? "N" : "D");
  if (place === "") return "";
  const teams = roster.teams[place.trim().toLowerCase()] ?? [];
  return teams.length > 0 ? teams.join(" & ") : place;
}

/** The words an action raised from a cell carries (plan, D4): the area,
 *  the roster, the crew on shift, the condition, the day and the shift. */
export function actionWords(groupName: string, rowName: string, crew: string, condition: string, date: string, shift: CellShift, interval: Interval = "day"): string {
  const parts = [groupName, rowName];
  if (crew !== "" && crew.toLowerCase() !== rowName.toLowerCase()) parts.push(crew);
  parts.push(condition, slotWords(date, shift, interval));
  return parts.filter((p) => p.trim() !== "").join(" · ");
}

// ---- marks --------------------------------------------------------------

/** One entry of the dated series, as the card holds it. `long` is the
 *  series' long value column, used when a field's value passes 400
 *  characters. */
export interface AdvCell {
  key: string;
  date: string;
  shift: string;
  value: string;
  long?: string;
}

/** A WEEK's entries have keys of their own: kept under its Monday, they
 *  would otherwise be that Monday's, and a card changed from days to
 *  weeks would show each Monday's mark as its week's. Days and weekdays
 *  are the same entries. */
const ofWeek = (interval: Interval): string => (interval === "week" ? "w" : "");

// org-key-gate: ok — a series' key (kind, row id, condition or field id), not an organisation's key
export const markKey = (rowId: string, conditionId: string, interval: Interval = "day"): string => `${ofWeek(interval)}m|${rowId}|${conditionId}`;

/** A field's key. A carried field's entries sit under their own prefix,
 *  so the look back before the window reads those and nothing else. */
// org-key-gate: ok — a series' key (kind, row id, field id), not an organisation's key
export const fieldKey = (rowId: string, fieldId: string, carry: boolean, interval: Interval = "day"): string => `${ofWeek(interval)}${carry ? "c" : "f"}|${rowId}|${fieldId}`;

/** The prefix every carried field's entries share. */
export const carriedPrefix = (interval: Interval): string => `${ofWeek(interval)}c|`;

/** One entry's place in the card's map of entries. */
export const cellId = (key: string, date: string, shift: string): string => `${key}@${date}@${shift}`;

/** The next state a tap gives: unset, each state in order, unset again.
 *  A state the card no longer has clears. */
export function nextState(current: string | undefined, codes: { code: string }[]): string | undefined {
  if (current === undefined || current === "") return codes[0]?.code;
  const i = codes.findIndex((c) => c.code === current);
  return i >= 0 && i < codes.length - 1 ? codes[i + 1].code : undefined;
}

// ---- numbers ------------------------------------------------------------

/** A number condition's entries, apart from its marks: a condition changed
 *  from one to the other keeps both. */
// org-key-gate: ok — a series' key (kind, row id, condition id), not an organisation's key
export const figureKey = (rowId: string, conditionId: string, interval: Interval = "day"): string => `${ofWeek(interval)}n|${rowId}|${conditionId}`;

/** A figure as the series keeps it; undefined when it is not one. */
export function figureOf(cell: Pick<AdvCell, "value"> | undefined): number | undefined {
  const text = cell?.value.trim() ?? "";
  const n = Number(text);
  return text !== "" && Number.isFinite(n) ? n : undefined;
}

/** "84%", "12.5 t", "7". */
export function figureWords(n: number, unit: string): string {
  return unit === "" ? String(n) : unit === "%" ? `${n}%` : `${n} ${unit}`;
}

/** What a number is judged by: "Target 80% · at least 70%". "" = nothing. */
export function targetWords(c: Pick<AdvCondition, "unit" | "target" | "low" | "high">): string {
  return [
    c.target !== null ? `Target ${figureWords(c.target, c.unit)}` : "",
    c.low !== null ? `at least ${figureWords(c.low, c.unit)}` : "",
    c.high !== null ? `at most ${figureWords(c.high, c.unit)}` : "",
  ]
    .filter((w) => w !== "")
    .join(" · ")
    .replace(/^at/, "At");
}

/** The colour of a figure, by the metrics' own rule (shared/schema/rag.ts). */
export function judge(c: Pick<AdvCondition, "target" | "low" | "high">, n: number): NumberRag | null {
  return ragFor(n, c.target, c.low, c.high);
}

/** Limits no figure could meet; "" = they can be. */
export function limitsProblem(c: Pick<AdvCondition, "target" | "low" | "high">): string {
  if (c.low !== null && c.high !== null && c.low > c.high) return "The lower limit is above the upper one.";
  if (c.target !== null && c.low !== null && c.target < c.low) return "The target is below the lower limit.";
  if (c.target !== null && c.high !== null && c.target > c.high) return "The target is above the upper limit.";
  return "";
}

/** Has any row of the card a condition of this kind? */
export function hasKind(cfg: AdvConfig, kind: AdvCondition["kind"]): boolean {
  return cfg.groups.some((g) => g.rows.some((r) => conditionsOf(cfg, r).some((c) => c.kind === kind)));
}

// ---- field values -------------------------------------------------------

/** A field's value: the Canvas card's shapes; numbered lines are a list
 *  of strings. */
export type AdvValue = CanvasValue | undefined;

export const VALUE_MAX = 400;
export const LONG_MAX = 4000;
const LONG_MARK = "@long";
/** A deliberate blank: what clearing a carried field stores, so later
 *  shifts see an empty field (plan, D5). */
const BLANK = "null";

/** Is there nothing in it? */
export function isEmptyValue(v: AdvValue): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0 || (v as unknown[]).every((x) => typeof x === "string" && x.trim() === "");
  return false;
}

/** A value as the series keeps it; null when it is too long to keep. */
export function encodeValue(v: AdvValue): { value: string; long?: string } | null {
  if (isEmptyValue(v)) return { value: BLANK };
  const json = JSON.stringify(v);
  if (json.length <= VALUE_MAX) return { value: json };
  if (json.length > LONG_MAX) return null;
  return { value: LONG_MARK, long: json };
}

/** An entry's value; `blank` for a deliberate blank or anything
 *  unreadable. */
export function decodeCell(cell: Pick<AdvCell, "value" | "long">): { blank: boolean; value: AdvValue } {
  const text = cell.value === LONG_MARK ? (cell.long ?? "") : cell.value;
  if (text === "" || text === BLANK) return { blank: true, value: undefined };
  try {
    const v = JSON.parse(text) as AdvValue;
    return isEmptyValue(v) ? { blank: true, value: undefined } : { blank: false, value: v };
  } catch {
    return { blank: true, value: undefined };
  }
}

/** The entries of the card, ready to be asked. */
export class CellBook {
  private readonly byId = new Map<string, AdvCell>();
  /** Each key's entries, oldest first: built when first asked, dropped
   *  on a change. */
  private sorted = new Map<string, AdvCell[]>();

  /** Add or replace entries (a later window read, a save). */
  add(cells: AdvCell[]): void {
    for (const c of cells) this.byId.set(cellId(c.key, c.date, c.shift), c);
    if (cells.length > 0) this.sorted = new Map();
  }

  /** These entries and no others. */
  set(cells: AdvCell[]): void {
    this.byId.clear();
    this.sorted = new Map();
    this.add(cells);
  }

  put(cell: AdvCell): void {
    this.byId.set(cellId(cell.key, cell.date, cell.shift), cell);
    this.sorted.delete(cell.key);
  }

  remove(key: string, date: string, shift: string): void {
    if (this.byId.delete(cellId(key, date, shift))) this.sorted.delete(key);
  }

  get(key: string, date: string, shift: string): AdvCell | undefined {
    return this.byId.get(cellId(key, date, shift));
  }

  /** The newest entry of a key before a day and shift. */
  before(key: string, date: string, shift: string): AdvCell | undefined {
    let list = this.sorted.get(key);
    if (!list) {
      list = [...this.byId.values()].filter((c) => c.key === key).sort((a, b) => (orderOf(a.date, a.shift) < orderOf(b.date, b.shift) ? -1 : 1));
      this.sorted.set(key, list);
    }
    const at = orderOf(date, shift);
    for (let i = list.length - 1; i >= 0; i--) {
      if (orderOf(list[i].date, list[i].shift) < at) return list[i];
    }
    return undefined;
  }

  get size(): number {
    return this.byId.size;
  }
}

/** A day's entry and its day half sort together, before its night. */
const orderOf = (date: string, shift: string): string => `${date}${shift === "N" ? "1" : "0"}`;

export interface FieldReading {
  value: AdvValue;
  /** Entered on this day or shift (a deliberate blank included). */
  own: boolean;
  /** A carried value: the day and shift it was entered. */
  since?: { date: string; shift: CellShift };
}

/** What a field shows on a day or shift (plan, points 6 and D5): its own
 *  entry; else, for a carried field, the latest before it — unless that
 *  is a deliberate blank. An entry is found under either key, so a field
 *  switched between blank and carried keeps what it held. */
export function readField(book: CellBook, rowId: string, field: Pick<AdvField, "id" | "carry">, date: string, shift: CellShift, interval: Interval = "day"): FieldReading {
  const keys = [fieldKey(rowId, field.id, true, interval), fieldKey(rowId, field.id, false, interval)];
  for (const key of keys) {
    const own = book.get(key, date, shift);
    if (own) return { value: decodeCell(own).value, own: true };
  }
  if (!field.carry) return { value: undefined, own: false };
  let latest: AdvCell | undefined;
  for (const key of keys) {
    const c = book.before(key, date, shift);
    if (c && (!latest || orderOf(c.date, c.shift) > orderOf(latest.date, latest.shift))) latest = c;
  }
  if (!latest) return { value: undefined, own: false };
  const got = decodeCell(latest);
  if (got.blank) return { value: undefined, own: false };
  return { value: got.value, own: false, since: { date: latest.date, shift: latest.shift === "N" ? "N" : latest.shift === "D" ? "D" : "-" } };
}

/** What saving a field's value writes and removes. A carried field's
 *  blank is KEPT, as a deliberate blank; another field's is removed.
 *  null = the value is too long to keep. */
export function fieldWrite(rowId: string, field: Pick<AdvField, "id" | "carry">, date: string, shift: CellShift, value: AdvValue, interval: Interval = "day"): { put: AdvCell[]; del: AdvCell[] } | null {
  const key = fieldKey(rowId, field.id, field.carry, interval);
  const other = fieldKey(rowId, field.id, !field.carry, interval);
  // an entry left under the other key (the field was switched) goes, or
  // it would be read in place of this one
  const del: AdvCell[] = [{ key: other, date, shift, value: "" }];
  if (isEmptyValue(value) && !field.carry) return { put: [], del: [...del, { key, date, shift, value: "" }] };
  const enc = encodeValue(value);
  if (!enc) return null;
  return { put: [{ key, date, shift, value: enc.value, ...(enc.long !== undefined ? { long: enc.long } : { long: "" }) }], del };
}

// ---- layout arithmetic --------------------------------------------------

/** A history cell's width and the gap beside it, px. */
export const NARROW_W = 22;
export const CELL_GAP = 2;
/** The wide cell a mark is made in (the touch size of the UI standard). */
export const WIDE_W = 44;
export const ROWHEAD_W = 112;
export const COND_W = 150;
/** The least room the fields need beside the table. */
export const FIELDS_MIN_W = 240;

/** The width the table needs with its 7 days, its wide cell and its
 *  fields: below it the card is drawn as blocks (plan, D3). */
export function tableMinWidth(hasFields: boolean): number {
  return 24 + ROWHEAD_W + COND_W + RUN_DAYS * (NARROW_W + CELL_GAP) + WIDE_W + (hasFields ? FIELDS_MIN_W : 0) + 24;
}

/** How many days of history fit across a card with its fields hidden:
 *  whole weeks, 7 to 35. */
export function longRunDays(width: number): number {
  const room = width - 24 - ROWHEAD_W - COND_W - 24;
  const fit = Math.floor(room / (NARROW_W + CELL_GAP));
  const weeks = Math.floor(Math.min(LONG_RUN_MAX, fit) / 7);
  return Math.max(1, weeks) * 7;
}
