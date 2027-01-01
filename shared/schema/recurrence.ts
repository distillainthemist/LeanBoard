// The meeting recurrence engine — shared by MeetingScheduler (the selection
// card) and LeanHub (the calendar). Given a cadence config it generates the
// meeting instances inside the [finalDate − daysPrior, finalDate] window,
// matches them against existing meeting records, flags past instances with
// no record, and stamps each occurrence's rotation topic and on-shift crew.
//
// Roster pattern grammar: "2D-2N-5O-2D-3N-4O" — blocks of Days worked,
// Nights worked, and days Off, cycled. BaseStartDate is the date the FIRST
// listed crew started the pattern's first day shift; each next crew starts
// its days when the previous crew moves onto nights (stagger = length of the
// first D block). For unrostered anchored cadences baseStart is the
// recurrence anchor: fortnightly week parity, monthly+ nth weekday.
//
// Calendar note: generateInstances hides record-less PAST instances older
// than STALE_MISS_DAYS (they are assumed not to have happened). A calendar
// projecting historical weeks should pass now = new Date(0) so every
// occurrence renders as planned instead of being staleness-filtered.

export type Category =
  | "annually"
  | "quarterly"
  | "monthly"
  | "fortnightly"
  | "weekly"
  | "daily"
  | "shiftly";

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export interface RosterBlock {
  len: number;
  type: "D" | "N" | "O";
}

export interface SchedulerConfig {
  finalDate: Date;
  daysPrior: number;
  category: Category;
  daysOfWeek: number[]; // 0=Sun .. 6=Sat
  timeOfDay: string; // "HH:MM"
  crews: string[];
  roster: RosterBlock[]; // empty = no roster
  baseStart: Date;
  /** A TEAM's own board (2026-12-15): only the occurrences when this
   *  place of the roster is on shift are planned. "" / absent = every
   *  place, as a board shared by several teams. An occurrence that was
   *  HELD is kept whatever its place — history is not rewritten. */
  onlyCrew?: string;
  /** Weekly topic rotation by week-of-month: [1st, 2nd, 3rd, 4th, 5th]. */
  weekTopics: string[];
  /** Daily/shiftly topics by weekday (0=Sun .. 6=Sat). */
  dayTopics: Record<number, string>;
  /** Per-day time overrides (0=Sun .. 6=Sat), HH:MM — any multi-day
   *  cadence (daily, shiftly, weekly). Optional; blank = timeOfDay. */
  dayTimes?: Record<number, string>;
  /** Per-week-of-month time overrides [1st..5th], HH:MM — weekly.
   *  Optional; "" = timeOfDay. A per-day override wins over a per-week one
   *  (Ben, 2026-08-19). */
  weekTimes?: string[];
  /** FURTHER sessions on each day (Ben, 2026-10-01): a core meeting in
   *  the morning and a check-in on the SAME board in the afternoon, each
   *  with its own label. Every session on a day shares the day's one
   *  record. Daily only; not shiftly (its two sessions are the two
   *  shifts). */
  checkIns?: DaySession[];
  /** What the day's own (first) session is called, "" = nothing. */
  timeLabel?: string;
  /** Fortnightly only: the interval in weeks, 2–12 (issue round
   *  2026-11-06, #1 — "every 4 weeks"). Absent = 2, a plain fortnight. */
  intervalWeeks?: number;
}

/** A further session on a day: when, and what it is called. */
export interface DaySession {
  time: string; // HH:MM
  label: string; // "" = none
}

/** A per-meeting text column (topic, chair, notetaker…), maker-configured. */
export interface MeetingColumn {
  key: string;
  label: string;
}

export interface ExistingMeeting {
  date: string; // yyyy-mm-dd of the scheduled instance
  hour: number; // scheduled hour (locates the shift for shiftly)
  minute: number; // scheduled minute (-1 when the record has no time)
  recordId: string;
  rescheduledTo: string; // "" when not rescheduled
  /** The time it was PLANNED for (yyyy-mm-ddTHH:MM), when it is held at
   *  another meeting's place in the schedule: moved to another day, or
   *  started late. "" = it is where it was planned (2026-12-31). */
  planned?: string;
  /** Created outside the cadence — rendered as its own flagged row. */
  adhoc: boolean;
  /** The record is closed (read-only; the meeting has been held). */
  closed: boolean;
  values: Record<string, string>; // stored custom-column values, by key
}

export type InstanceStatus = "existing" | "missing" | "planned";

export interface MeetingInstance {
  iso: string; // yyyy-mm-ddTHH:MM
  date: string; // yyyy-mm-dd
  day: string; // "Mon"
  time: string; // "HH:MM"
  crew: string; // "" when no roster applies
  shift: "" | "day" | "night";
  /** A record created outside the cadence (slice 5). */
  adhoc: boolean;
  /** The record is closed — held and archived, read-only. */
  closed: boolean;
  /** The rotation topic for this occurrence ("" = none configured). */
  topic: string;
  /** Which of the day's sessions: 0 = the meeting, 1.. = a check-in at a
   *  further time (checkIns). Sessions share the day's record. */
  session: number;
  /** The session's label ("Morning huddle", "Afternoon check-in"); "" =
   *  none. The calendar says "meeting: label". */
  label: string;
  recordId: string; // "" when no record exists yet
  /** A SECOND record of a meeting whose first has the row above it
   *  (2026-12-29): made before Dataverse refused one. Nobody could open
   *  it; it has a row of its own now (Ben). */
  second?: true;
  /** Its time has passed, nobody started it, and it can still be started
   *  from the schedule (`lateFor`; Ben, 2026-12-31). */
  late?: true;
  rescheduledTo: string;
  status: InstanceStatus;
  values: Record<string, string>; // custom-column values from the record
}

/** Hide a missing (assumed didn't-happen) instance once it is this old. */
export const STALE_MISS_DAYS = 7;

/** How long after its time a meeting nobody started stays in the board's
 *  schedule, with its Start button (Ben, 2026-12-31: "Keep it based on
 *  interval - daily or shiftly 12 hours - others - up to 7 days. This
 *  allows for rescheduled/pushed meetings"). In milliseconds. */
export function lateFor(category: string): number {
  return category === "daily" || category === "shiftly" ? 12 * 60 * 60 * 1000 : STALE_MISS_DAYS * 24 * 60 * 60 * 1000;
}

/** The time a meeting's record is given when it is started. The planned
 *  one; but a weekly or longer ritual started on a LATER day is held that
 *  day, and is recorded then (Ben's "pushed meetings", 2026-12-31): a
 *  meeting locks a day after its time, so one started three days late
 *  under its planned time was locked as it was made. */
export function startAt(inst: { iso: string; date: string; late?: true }, category: string, now: Date): string {
  if (inst.late !== true || category === "daily" || category === "shiftly" || inst.date === isoLocal(now)) return inst.iso;
  const p = (v: number) => String(v).padStart(2, "0");
  return `${isoLocal(now)}T${p(now.getHours())}:${p(now.getMinutes())}`;
}

// ---- date helpers (all local time) ----

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export function isoLocal(d: Date): string {
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function parseLocalDate(raw: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw ?? "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : startOfDay(d);
}
function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

// ---- input parsing ----

export function parseCategory(raw: string | null | undefined): Category {
  const t = String(raw ?? "").trim().toLowerCase();
  const all: Category[] = [
    "annually", "quarterly", "monthly", "fortnightly", "weekly", "daily", "shiftly",
  ];
  return (all as string[]).includes(t) ? (t as Category) : "daily";
}

/** A fortnightly cadence's interval in weeks: a whole number 2–12,
 *  anything else (absent, blank, out of range) = 2. */
export function parseIntervalWeeks(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  if (!Number.isFinite(n) || String(raw ?? "").trim() === "") return 2;
  return Math.max(2, Math.min(12, Math.round(n)));
}

/** A cadence's name for people: "Fortnightly", "Every 4 weeks", "Weekly". */
export function cadenceLabel(category: string, intervalWeeks?: unknown): string {
  if (category === "fortnightly") {
    const n = parseIntervalWeeks(intervalWeeks);
    return n === 2 ? "Fortnightly" : `Every ${n} weeks`;
  }
  if (category === "shiftly") return "Shiftly";
  return category === "" ? "" : category.charAt(0).toUpperCase() + category.slice(1);
}

/** "Mon,Tue" / "1,2" / JSON array → sorted unique day indices (0=Sun). */
export function parseDaysOfWeek(raw: string | null | undefined): number[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [0, 1, 2, 3, 4, 5, 6];
  let items: string[];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      items = Array.isArray(arr) ? arr.map((v) => String(v)) : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  const names = DAY_LABELS.map((d) => d.toLowerCase());
  const out = new Set<number>();
  for (const item of items) {
    const s = item.trim().toLowerCase();
    if (s === "") continue;
    const n = Number(s);
    if (Number.isInteger(n) && n >= 0 && n <= 6) {
      out.add(n);
      continue;
    }
    const idx = names.findIndex((d) => s.startsWith(d));
    if (idx >= 0) out.add(idx);
  }
  return out.size > 0 ? [...out].sort() : [0, 1, 2, 3, 4, 5, 6];
}

export function parseTimeOfDay(raw: string | null | undefined): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(raw ?? "").trim());
  if (!m) return "07:00";
  const h = Math.max(0, Math.min(23, Number(m[1])));
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

export function parseCrews(raw: string | null | undefined): string[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  let items: string[];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      items = Array.isArray(arr) ? arr.map((v) => String(v ?? "")) : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  return items.map((v) => v.trim()).filter((v) => v !== "").slice(0, 8);
}

/** "2D-2N-5O-2D-3N-4O" → blocks; anything unparseable → [] (no roster). */
export function parseRosterPattern(raw: string | null | undefined): RosterBlock[] {
  const t = String(raw ?? "").trim().toUpperCase();
  if (t === "") return [];
  const out: RosterBlock[] = [];
  for (const seg of t.split(/[-,\s]+/)) {
    if (seg === "") continue;
    const m = /^(\d+)([DNO])$/.exec(seg);
    if (!m) return [];
    const len = Number(m[1]);
    if (len < 1 || len > 60) return [];
    out.push({ len, type: m[2] as RosterBlock["type"] });
  }
  return out.length > 0 ? out : [];
}

/**
 * weekTopics input — the weekly meeting's topic rotation through the month:
 * a JSON array or CSV of up to five entries ([1st, 2nd, 3rd, 4th, 5th
 * week]). Blank entries leave that week untopiced.
 */
export function parseWeekTopics(raw: string | null | undefined): string[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  let items: string[];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      items = Array.isArray(arr) ? arr.map((v) => String(v ?? "")) : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  const out = items.slice(0, 5).map((v) => v.trim());
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

/**
 * dayTopics input — daily/shiftly topics keyed by weekday: a JSON object
 * ({"Mon": "Safety", "2": "Quality"}) or CSV pairs ("Mon:Safety,Tue:Quality").
 * Keys are day names or indices (0=Sun).
 */
export function parseDayTopics(raw: string | null | undefined): Record<number, string> {
  const t = String(raw ?? "").trim();
  if (t === "") return {};
  const names = DAY_LABELS.map((d) => d.toLowerCase());
  const dayIndex = (key: string): number => {
    const s = key.trim().toLowerCase();
    const n = Number(s);
    if (Number.isInteger(n) && n >= 0 && n <= 6) return n;
    return names.findIndex((d) => s.startsWith(d));
  };
  const out: Record<number, string> = {};
  if (t.startsWith("{")) {
    try {
      const obj = JSON.parse(t) as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        const idx = dayIndex(k);
        const topic = String(v ?? "").trim();
        if (idx >= 0 && topic !== "") out[idx] = topic;
      }
      return out;
    } catch {
      return {};
    }
  }
  for (const pair of t.split(",")) {
    const sep = pair.indexOf(":");
    if (sep < 0) continue;
    const idx = dayIndex(pair.slice(0, sep));
    const topic = pair.slice(sep + 1).trim();
    if (idx >= 0 && topic !== "") out[idx] = topic;
  }
  return out;
}

/** Validate one HH:MM; "" when malformed. */
function cleanTime(v: unknown): string {
  const t = String(v ?? "").trim();
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(t) ? t.padStart(5, "0") : "";
}

/** dayTimes input — per-weekday times: JSON object ({"Mon":"07:00"}) or
 *  CSV pairs ("Mon:07:00,Fri:15:00"); keys as for dayTopics. */
export function parseDayTimes(raw: string | null | undefined): Record<number, string> {
  const t = String(raw ?? "").trim();
  if (t === "") return {};
  const names = DAY_LABELS.map((d) => d.toLowerCase());
  const dayIndex = (key: string): number => {
    const k = key.trim().toLowerCase();
    const n = Number(k);
    if (Number.isInteger(n) && n >= 0 && n <= 6) return n;
    return names.findIndex((d) => k.startsWith(d));
  };
  const out: Record<number, string> = {};
  if (t.startsWith("{")) {
    try {
      const obj = JSON.parse(t) as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        const idx = dayIndex(k);
        const time = cleanTime(v);
        if (idx >= 0 && time !== "") out[idx] = time;
      }
      return out;
    } catch {
      return {};
    }
  }
  for (const pair of t.split(",")) {
    const sep = pair.indexOf(":");
    if (sep < 0) continue;
    const idx = dayIndex(pair.slice(0, sep));
    const time = cleanTime(pair.slice(sep + 1));
    if (idx >= 0 && time !== "") out[idx] = time;
  }
  return out;
}

/** checkIns input — further sessions on each day: a JSON array of
 *  {time, label} (or bare "HH:MM" strings), or a CSV of times. Cleaned,
 *  deduplicated by time (the first label wins), sorted by time; a session
 *  at the day's own time is dropped when applied (see generateInstances). */
export function parseCheckIns(raw: string | null | undefined): DaySession[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  let parts: unknown[] = [];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      parts = Array.isArray(arr) ? arr : [];
    } catch {
      parts = [];
    }
  } else parts = t.split(",");
  const out = new Map<string, string>();
  for (const v of parts) {
    const o = v !== null && typeof v === "object" ? (v as { time?: unknown; label?: unknown }) : null;
    const time = cleanTime(o ? o.time : v);
    if (time === "" || out.has(time)) continue;
    out.set(time, o && typeof o.label === "string" ? o.label.trim() : "");
  }
  return [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([time, label]) => ({ time, label }));
}

/** weekTimes input — per-week-of-month times [1st..5th]: JSON array or CSV;
 *  blank entries = the default time. */
export function parseWeekTimes(raw: string | null | undefined): string[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  let items: unknown[];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      items = Array.isArray(arr) ? arr : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  const out = items.slice(0, 5).map(cleanTime);
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

/** The rotation topic for a date: weekly = the day's topic (multi-day
 *  weekly rituals name their days — kickoff / closeout) else the
 *  week-of-month topic; daily/shiftly = the day's topic. */
export function topicForCfg(
  cfg: Pick<SchedulerConfig, "category" | "weekTopics" | "dayTopics">,
  date: Date
): string {
  if (cfg.category === "weekly") {
    return cfg.dayTopics[date.getDay()] ?? cfg.weekTopics[Math.ceil(date.getDate() / 7) - 1] ?? "";
  }
  if (cfg.category === "daily" || cfg.category === "shiftly") return cfg.dayTopics[date.getDay()] ?? "";
  return "";
}

/** The time an occurrence runs: per-day override, else per-week-of-month
 *  override (weekly), else the default. Pure; the engine and every summary
 *  must agree, so they all call this. */
export function timeFor(cfg: Pick<SchedulerConfig, "category" | "timeOfDay" | "dayTimes" | "weekTimes">, date: Date): string {
  const byDay = cfg.dayTimes?.[date.getDay()];
  if (byDay) return byDay;
  if (cfg.category === "weekly") {
    const byWeek = cfg.weekTimes?.[Math.ceil(date.getDate() / 7) - 1];
    if (byWeek) return byWeek;
  }
  return cfg.timeOfDay;
}

/** True when any override differs from the default (summaries say "varies"). */
export function timeVaries(cfg: Pick<SchedulerConfig, "category" | "timeOfDay" | "dayTimes" | "weekTimes">): boolean {
  const d = Object.values(cfg.dayTimes ?? {}).some((t) => t !== "" && t !== cfg.timeOfDay);
  const w = cfg.category === "weekly" && (cfg.weekTimes ?? []).some((t) => t !== "" && t !== cfg.timeOfDay);
  return d || w;
}

// ---- the two shifts of a day ----

/** The minute of a day (yyyy-mm-dd) its DAY shift begins; it runs twelve
 *  hours, and the rest is the night's. */
export type Shifts = (day: string) => number;

/** Where a ritual's days divide into two shifts; null = it does not run
 *  by shift. Day is 06:00 to 18:00, as it has always been; a ritual whose
 *  first shift starts BEFORE six has its day from that start (2026-12-31:
 *  a 05:45 meeting was taken for the night's, so the night's row opened
 *  the morning's record and the night's own could not be started). THE
 *  one rule of day or night: meeting keys, row words and the schedule. */
export function shiftsOf(cfg: Pick<SchedulerConfig, "category" | "timeOfDay" | "dayTimes" | "weekTimes">): Shifts | null {
  if (cfg.category !== "shiftly") return null;
  return (day) => {
    const date = parseLocalDate(day);
    const [h, m] = (date ? timeFor(cfg, date) : cfg.timeOfDay).split(":").map(Number);
    return Math.min(6 * 60, h * 60 + m);
  };
}

/** The same, from a ritual's stored settings. */
export function shiftsOfSettings(occurrenceSettingsRaw: string): Shifts | null {
  try {
    const config = (JSON.parse(occurrenceSettingsRaw || "{}") as { config?: Record<string, unknown> } | null)?.config ?? {};
    return shiftsOf(cadenceFromConfig(config, new Date(0)));
  } catch {
    return null;
  }
}

/** Which shift a time of a day falls in. */
export function shiftAt(shifts: Shifts, day: string, hour: number, minute: number): "day" | "night" {
  const at = hour * 60 + minute - shifts(day);
  return at >= 0 && at < 12 * 60 ? "day" : "night";
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * columns input: CSV of labels ("Topic,Chair,Notetaker"), or a JSON array of
 * strings / {key,label} objects. Keys default to a slug of the label.
 */
export function parseColumns(raw: string | null | undefined): MeetingColumn[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  let items: unknown[];
  if (t.startsWith("[")) {
    try {
      const a = JSON.parse(t);
      items = Array.isArray(a) ? a : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  const out: MeetingColumn[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    let label = "";
    let key = "";
    if (it && typeof it === "object") {
      const o = it as Record<string, unknown>;
      label = String(o.label ?? o.name ?? o.key ?? "").trim();
      key = String(o.key ?? "").trim();
    } else {
      label = String(it ?? "").trim();
    }
    if (label === "" && key === "") continue;
    if (label === "") label = key;
    if (key === "") key = slug(label);
    if (key === "" || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, label });
    if (out.length >= MAX_COLUMNS) break;
  }
  return out;
}

/** The most columns a meeting's row has room for. */
export const MAX_COLUMNS = 8;

/** The columns as they are stored: plain labels, as ever, until one is
 *  renamed. A renamed one keeps its key, and so the words under it. */
export function serializeColumns(cols: MeetingColumn[]): string {
  return cols.every((c) => c.key === slug(c.label)) ? cols.map((c) => c.label).join(",") : JSON.stringify(cols);
}

/** One more column: a key of its own, whatever a renamed one still holds. */
export function addColumn(cols: MeetingColumn[], label: string): MeetingColumn[] {
  const name = label.replace(/,/g, " ").trim();
  if (name === "" || cols.length >= MAX_COLUMNS || cols.some((c) => c.label.toLowerCase() === name.toLowerCase())) return cols;
  const base = slug(name) || "column";
  let key = base;
  for (let n = 2; cols.some((c) => c.key === key); n++) key = `${base}_${n}`;
  return [...cols, { key, label: name }];
}

/**
 * existingMeetingsJSON: [{date|datetime|when, rescheduledDate|rescheduledTo,
 * recordId|id, values:{colKey: text}}] — datetimes may be "yyyy-mm-dd", ISO,
 * or "yyyy-mm-dd HH:MM".
 */
export function parseExistingMeetings(raw: string | null | undefined): ExistingMeeting[] {
  const t = String(raw ?? "").trim();
  if (t === "") return [];
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: ExistingMeeting[] = [];
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const whenRaw = String(o.date ?? o.datetime ?? o.when ?? "").trim();
      const date = parseLocalDate(whenRaw);
      if (!date) continue;
      const hm = /[T ](\d{1,2}):(\d{2})/.exec(whenRaw);
      const values: Record<string, string> = {};
      if (o.values && typeof o.values === "object") {
        for (const [k, v] of Object.entries(o.values as Record<string, unknown>)) {
          values[k] = String(v ?? "");
        }
      }
      out.push({
        date: isoLocal(date),
        hour: hm ? Math.max(0, Math.min(23, Number(hm[1]))) : -1,
        minute: hm ? Math.max(0, Math.min(59, Number(hm[2]))) : -1,
        adhoc: o.adhoc === true,
        closed: o.closed === true,
        recordId: String(o.recordId ?? o.id ?? "").trim(),
        rescheduledTo: String(o.rescheduledDate ?? o.rescheduledTo ?? "").trim(),
        planned: String(o.planned ?? "").trim(),
        values,
      });
    }
    return out;
  } catch {
    return [];
  }
}

// ---- roster engine ----

function cycleLength(roster: RosterBlock[]): number {
  return roster.reduce((a, b) => a + b.len, 0);
}

/** Block type at position `p` of the written cycle. */
function stateAtPos(roster: RosterBlock[], p: number): "D" | "N" | "O" {
  for (const block of roster) {
    if (p < block.len) return block.type;
    p -= block.len;
  }
  return "O";
}

/**
 * When each crew joins the roster. The offsets are spread evenly through
 * the cycle (cycle ÷ crews apart — the standard continuous-roster
 * construction, so a well-formed pattern has exactly one crew on days and
 * one on nights every day). They are then assigned to the LISTED crews in
 * the order each offset first takes the day shift after the base date:
 * crew 1 starts the sequence on the base date, crew 2 picks up days when
 * crew 1's first day block ends, and so on — whatever the internal block
 * structure. With the crew count unknown (0), fall back to the
 * single-block classic: stagger by the first day-block's length.
 */
function crewOffsets(roster: RosterBlock[], crewCount: number): number[] {
  const cycle = cycleLength(roster);
  const offs = Array.from(
    { length: crewCount },
    (_, i) => Math.round((i * cycle) / crewCount) % cycle
  );
  const firstDayShift = (o: number): number => {
    for (let t = 0; t < cycle; t++) {
      if (stateAtPos(roster, mod(t - o, cycle)) === "D") return t;
    }
    return cycle;
  };
  return offs.sort((a, b) => firstDayShift(a) - firstDayShift(b));
}

/** What crew `idx` (of `crewCount`) is doing on `date` under the roster. */
export function crewStateOn(
  roster: RosterBlock[],
  baseStart: Date,
  idx: number,
  date: Date,
  crewCount = 0
): "D" | "N" | "O" {
  const cycle = cycleLength(roster);
  if (cycle === 0) return "O";
  let offset: number;
  if (crewCount > 0) {
    const offs = crewOffsets(roster, crewCount);
    offset = offs[Math.min(idx, offs.length - 1)] ?? 0;
  } else {
    const firstD = roster.find((b) => b.type === "D");
    offset = idx * (firstD ? firstD.len : roster[0]?.len ?? 1);
  }
  return stateAtPos(roster, mod(daysBetween(baseStart, date) - offset, cycle));
}

/** The first-listed crew on day / night shift on `date` (or ""). */
export function crewOnShift(
  roster: RosterBlock[],
  crews: string[],
  baseStart: Date,
  date: Date,
  shift: "D" | "N"
): string {
  if (roster.length === 0 || crews.length === 0) return "";
  for (let i = 0; i < crews.length; i++) {
    if (crewStateOn(roster, baseStart, i, date, crews.length) === shift) {
      return crews[i];
    }
  }
  return "";
}

// ---- recurrence engine ----

/** nth occurrence (1-based) of `weekday` in the month; past-the-end → last. */
function nthWeekdayOfMonth(year: number, month: number, nth: number, weekday: number): Date {
  const first = new Date(year, month, 1);
  const firstHit = 1 + mod(weekday - first.getDay(), 7);
  let day = firstHit + (nth - 1) * 7;
  const lastDay = new Date(year, month + 1, 0).getDate();
  while (day > lastDay) day -= 7;
  return new Date(year, month, day);
}

function addHours(time: string, hours: number): string {
  const [h, m] = time.split(":").map(Number);
  const nh = mod(h + hours, 24);
  return `${String(nh).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** The dates (no times yet) the meeting recurs on, inside the window. */
function recurrenceDates(cfg: SchedulerConfig, from: Date, to: Date): Date[] {
  const out: Date[] = [];
  const base = cfg.baseStart;

  if (cfg.category === "daily" || cfg.category === "shiftly" || cfg.category === "weekly") {
    for (let d = new Date(from.getTime()); d <= to; d = addDays(d, 1)) {
      if (cfg.daysOfWeek.includes(d.getDay())) out.push(new Date(d.getTime()));
    }
    return out;
  }

  if (cfg.category === "fortnightly") {
    // every Nth week counted from the base date's week (N = 2: the same
    // parity — a plain fortnight)
    const every = parseIntervalWeeks(cfg.intervalWeeks);
    for (let d = new Date(from.getTime()); d <= to; d = addDays(d, 1)) {
      if (!cfg.daysOfWeek.includes(d.getDay())) continue;
      const weeks = Math.floor(daysBetween(base, d) / 7);
      if (mod(weeks, every) === 0) out.push(new Date(d.getTime()));
    }
    return out;
  }

  // monthly / quarterly / annually: the base date's relative weekday
  // (e.g. "1st Monday") repeated at the cadence.
  const nth = Math.ceil(base.getDate() / 7);
  const weekday = base.getDay();
  const stepMonths = cfg.category === "monthly" ? 1 : cfg.category === "quarterly" ? 3 : 12;
  // walk months from base to the window end
  const cursor = new Date(base.getFullYear(), base.getMonth(), 1);
  const endGate = new Date(to.getFullYear(), to.getMonth() + 1, 1);
  while (cursor < endGate) {
    const hit = nthWeekdayOfMonth(cursor.getFullYear(), cursor.getMonth(), nth, weekday);
    if (hit >= from && hit <= to) out.push(hit);
    cursor.setMonth(cursor.getMonth() + stepMonths);
  }
  return out;
}

// ---- instance generation + record matching ----

function matchRecord(
  existing: ExistingMeeting[],
  date: string,
  shift: "" | "day" | "night",
  shifts: Shifts | null
): ExistingMeeting | undefined {
  return existing.find((e) => {
    if (e.date !== date) return false;
    if (shift === "" || shifts === null) return true;
    if (e.hour < 0) return true; // record has no time — accept on date
    return shift === shiftAt(shifts, date, e.hour, Math.max(0, e.minute));
  });
}

/**
 * Generate the selectable meeting instances in the window, newest first,
 * matched against the existing records. `now` decides past-vs-planned.
 */
export function generateInstances(
  cfg: SchedulerConfig,
  existing: ExistingMeeting[],
  now: Date
): MeetingInstance[] {
  const to = startOfDay(cfg.finalDate);
  const from = addDays(to, -Math.max(0, cfg.daysPrior));
  const dates = recurrenceDates(cfg, from, to);
  const hasRoster = cfg.roster.length > 0 && cfg.crews.length > 0;
  const only = (cfg.onlyCrew ?? "").trim().toLowerCase();

  // the occurrence's rotation topic: weekly rotates through the month
  // (1st..5th occurrence of the weekday), daily/shiftly follows the weekday
  const topicFor = (date: Date): string => topicForCfg(cfg, date);

  const shifts = shiftsOf(cfg);
  /** A meeting's place in the schedule: its day, and its shift. */
  const placeOf = (day: string, hour: number, minute: number): string =>
    `${day}|${shifts === null || hour < 0 ? "" : shiftAt(shifts, day, hour, Math.max(0, minute))}`;
  // the places meetings LEFT, moved to another or started late: such a
  // meeting has its record, elsewhere, and is not planned here any more
  const left = new Set<string>();
  for (const e of existing) {
    const m = /^(\S{10})T(\d{2}):(\d{2})/.exec(e.planned ?? "");
    if (!m || e.adhoc || e.recordId === "") continue;
    const from = placeOf(m[1], Number(m[2]), Number(m[3]));
    if (from !== placeOf(e.date, e.hour, e.minute)) left.add(from);
  }
  /** What a meeting is about goes with it: the topic of the day it was
   *  planned for, when it is held on another. */
  const topicOf = (e: ExistingMeeting | undefined, date: Date | null): string => {
    const day = parseLocalDate(e?.planned) ?? date;
    return day ? topicFor(day) : "";
  };

  const hasCheckIns = cfg.category === "daily" && (cfg.checkIns ?? []).length > 0;
  const out: MeetingInstance[] = [];
  const push = (date: Date, time: string, shift: "" | "day" | "night", crew: string, session = 0, label = "") => {
    const dIso = isoLocal(date);
    const rec = matchRecord(existing.filter((e) => !e.adhoc), dIso, shift, shifts);
    if (left.has(`${dIso}|${shift}`) && !(rec && rec.recordId !== "")) return;
    // a team's own board: not this place's shift, and nothing was held
    if (only !== "" && hasRoster && crew.toLowerCase() !== only && !(rec && rec.recordId !== "")) return;
    const iso = `${dIso}T${time}`;
    // a meeting held or moved to another minute shows ITS time (Ben,
    // 2026-12-29); `iso` stays the planned one, which the hub's links
    // name. A day's check-ins share one record, so they keep their own.
    const own = rec && rec.recordId !== "" && rec.hour >= 0 && !hasCheckIns;
    const past = new Date(`${dIso}T${time}:00`) < now;
    out.push({
      iso,
      date: dIso,
      day: DAY_LABELS[date.getDay()],
      time: own ? `${String(rec.hour).padStart(2, "0")}:${String(Math.max(0, rec.minute)).padStart(2, "0")}` : time,
      crew,
      shift,
      topic: topicOf(rec, date),
      session,
      label,
      adhoc: false,
      closed: rec?.closed ?? false,
      recordId: rec?.recordId ?? "",
      rescheduledTo: rec?.rescheduledTo ?? "",
      status: rec && rec.recordId !== "" ? "existing" : past ? "missing" : "planned",
      values: rec?.values ?? {},
    });
  };

  for (const date of dates) {
    const time = timeFor(cfg, date);
    if (cfg.category === "shiftly") {
      push(date, time, "day",
        hasRoster ? crewOnShift(cfg.roster, cfg.crews, cfg.baseStart, date, "D") : "");
      push(date, addHours(time, 12), "night",
        hasRoster ? crewOnShift(cfg.roster, cfg.crews, cfg.baseStart, date, "N") : "");
    } else {
      const crew =
        hasRoster && (cfg.category === "daily")
          ? crewOnShift(cfg.roster, cfg.crews, cfg.baseStart, date, "D")
          : "";
      push(date, time, "", crew, 0, cfg.category === "daily" ? (cfg.timeLabel ?? "") : "");
      // the day's further sessions — the same record, another time
      if (cfg.category === "daily") {
        let session = 0;
        for (const extra of cfg.checkIns ?? []) {
          if (extra.time === time) continue;
          push(date, extra.time, "", crew, ++session, extra.label);
        }
      }
    }
  }

  // hide missing instances more than STALE_MISS_DAYS old — assume they simply
  // didn't happen (a recent miss stays, so its record can still be created)
  const staleCutoff = now.getTime() - STALE_MISS_DAYS * DAY_MS;
  const visible = out.filter(
    (inst) =>
      inst.status !== "missing" ||
      new Date(`${inst.date}T${inst.time}:00`).getTime() >= staleCutoff
  );

  const startOf = (r: { date: string; time: string }): number => new Date(`${r.date}T${r.time}:00`).getTime();
  const limit = lateFor(cfg.category);
  const todayIs = isoLocal(now);
  const interval = cfg.category !== "daily" && cfg.category !== "shiftly";
  for (const r of visible) {
    if (r.status !== "missing" || now.getTime() - startOf(r) >= limit) continue;
    // the ritual's next one has its day: that is the one to start
    if (interval && out.some((n) => n.date > r.date && n.date <= todayIs)) continue;
    r.late = true;
  }

  // a record is never without a row (2026-12-29). Two of one meeting: the
  // cadence's row took the first, and the second was out of reach. A
  // record on a day the cadence does not name (moved there, or the
  // cadence changed since) had no row at all.
  const shown = new Set(out.map((r) => r.recordId));
  // One moved past the last day listed has its row too (2026-12-31): with
  // no days ahead shown, a meeting put off to Wednesday was nowhere until
  // Wednesday.
  const strays = existing.filter((e) => {
    if (e.adhoc || e.recordId === "" || shown.has(e.recordId)) return false;
    const d = parseLocalDate(e.date);
    return d !== null && d >= from;
  });

  // a meeting MOVED off its day before that was kept on its record
  // (`planned`): the day nearest before it was held, elsewhere, and is
  // not offered as one to start late.
  for (const e of strays) {
    if ((e.planned ?? "") !== "") continue;
    const day = parseLocalDate(e.date)!;
    // past the last day listed, on a day of the ritual's own: that day's
    // meeting, started ahead, and nothing was moved (2027-01-02)
    if (day > to && recurrenceDates(cfg, day, day).length > 0) continue;
    const at = day.getTime();
    const apart = (r: MeetingInstance) => Math.abs(parseLocalDate(r.date)!.getTime() - at);
    const from = out
      .filter((r) => r.recordId === "" && apart(r) <= STALE_MISS_DAYS * DAY_MS)
      // pushed back is the common case: the day before it, then the day after
      .sort((a, b) => Number(a.date > e.date) - Number(b.date > e.date) || apart(a) - apart(b))[0];
    if (from) delete from.late;
  }

  // ad-hoc records render as their own rows, outside the cadence
  for (const e of [...existing.filter((x) => x.adhoc && x.recordId !== ""), ...strays]) {
    const sameShift = (r: MeetingInstance): boolean =>
      shifts === null || e.hour < 0 || (r.shift || shiftAt(shifts, r.date, Number(r.time.slice(0, 2)), Number(r.time.slice(3, 5)))) === shiftAt(shifts, e.date, e.hour, Math.max(0, e.minute));
    const second = !e.adhoc && visible.some((r) => !r.adhoc && r.recordId !== "" && r.date === e.date && sameShift(r));
    const hh = e.hour >= 0 ? String(e.hour).padStart(2, "0") : "00";
    const mm = e.minute >= 0 ? String(e.minute).padStart(2, "0") : "00";
    const d = parseLocalDate(e.date);
    visible.push({
      iso: `${e.date}T${hh}:${mm}`,
      date: e.date,
      day: d ? DAY_LABELS[d.getDay()] : "",
      time: `${hh}:${mm}`,
      crew: "",
      shift: "",
      topic: e.adhoc ? "" : topicOf(e, null),
      session: 0,
      label: "",
      adhoc: e.adhoc,
      ...(second ? { second: true as const } : {}),
      closed: e.closed,
      recordId: e.recordId,
      rescheduledTo: e.rescheduledTo,
      status: "existing",
      values: e.values,
    });
  }

  visible.sort((a, b) => (a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0)); // newest first
  return visible;
}

// ---- attendees ----

import { addDays } from "./id";
import { identityOf, NamedThing, nameKey } from "./namedIds";
import { Person } from "./people";

/**
 * Expected attendees for an instance's on-shift crew: people whose crew
 * matches, plus everyone without a crew (they always attend). No crew on
 * the instance (no roster) = everyone.
 */
export function attendeesFor(people: Person[], instanceCrew: string): Person[] {
  const crew = instanceCrew.trim().toLowerCase();
  if (crew === "") return people;
  return people.filter(
    (p) => p.crew === undefined || p.crew.toLowerCase() === crew
  );
}

// ---- the rotation as a list, and the topic for one date --------------------

/** The rotation topics a wizard blob defines, in rotation order, as
 *  the card settings pane lists them ("Week 2 · Ops", "Tuesday · Cost").
 *  Weekly → week-of-month entries; daily/shiftly → weekday entries; other
 *  categories have no rotation. Blank entries are skipped. */
export function rotationTopics(occurrenceSettingsRaw: string): { key: string; label: string }[] {
  const cfg = rotationConfig(occurrenceSettingsRaw);
  if (!cfg) return [];
  const out: { key: string; label: string }[] = [];
  const seen = new Set<string>();
  const push = (key: string, label: string) => {
    if (key === "" || seen.has(key)) return;
    seen.add(key);
    out.push({ key, label });
  };
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  if (cfg.category === "weekly" || cfg.category === "daily" || cfg.category === "shiftly") {
    for (const d of [1, 2, 3, 4, 5, 6, 0]) {
      const t = cfg.dayTopics[d] ?? "";
      push(t, `${names[d]} · ${t}`);
    }
  }
  if (cfg.category === "weekly") {
    const ord = ["1st", "2nd", "3rd", "4th", "5th"];
    cfg.weekTopics.forEach((t, i) => push(t, `${ord[i] ?? `${i + 1}th`} week · ${t}`));
  }
  return out;
}

/** The rotation's topics as NAMED THINGS (2026-12-29): each once, under
 *  its words of now, with the id and the earlier words the wizard kept
 *  for it (`config.topics`). What a card holds of a topic is found
 *  against these (topicFocus.ts). */
export function topicThings(occurrenceSettingsRaw: string): NamedThing[] {
  const kept = rotationConfig(occurrenceSettingsRaw)?.topics ?? [];
  return rotationTopics(occurrenceSettingsRaw)
    .filter((t, i, all) => all.findIndex((x) => nameKey(x.key) === nameKey(t.key)) === i)
    .map((t) => ({ ...(kept.find((k) => nameKey(k.name) === nameKey(t.key)) ?? {}), name: t.key }));
}

/** Stored topics, read defensively. */
export function parseTopicThings(raw: unknown): NamedThing[] {
  return (Array.isArray(raw) ? raw : []).flatMap((x) => {
    const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
    const name = typeof o.name === "string" ? o.name.trim() : "";
    return name === "" ? [] : [{ ...identityOf(o), name }];
  });
}

/** The rotation topic for one occurrence date ("" = none). Same rule the
 *  engine stamps on instances (weekly by week-of-month, daily by weekday). */
export function topicForDate(occurrenceSettingsRaw: string, whenIso: string): string {
  const cfg = rotationConfig(occurrenceSettingsRaw);
  if (!cfg || whenIso.length < 10) return "";
  const date = new Date(`${whenIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return topicForCfg(cfg, date);
}

/**
 * The cadence part of a SchedulerConfig from a wizard/scheduler blob's
 * `config` object — ONE reader for the board pane, the card editor, the
 * hub and the topic helpers (they used to carry four copies). `finalDate`,
 * `daysPrior` and `baseStart` fallback are the caller's.
 */
export function cadenceFromConfig(
  config: Record<string, unknown>,
  baseFallback: Date
): Omit<SchedulerConfig, "finalDate" | "daysPrior"> {
  const s = (k: string) => String(config[k] ?? "");
  return {
    category: parseCategory(s("category")),
    daysOfWeek: parseDaysOfWeek(s("daysOfWeek")),
    timeOfDay: parseTimeOfDay(s("timeOfDay")),
    crews: parseCrews(s("crewList")),
    onlyCrew: s("onlyCrew").trim(),
    roster: parseRosterPattern(s("rosterPattern")),
    baseStart: parseLocalDate(s("baseStartDate")) ?? baseFallback,
    weekTopics: parseWeekTopics(Array.isArray(config.weekTopics) ? JSON.stringify(config.weekTopics) : s("weekTopics")),
    dayTopics: parseDayTopics(
      config.dayTopics && typeof config.dayTopics === "object" ? JSON.stringify(config.dayTopics) : s("dayTopics")
    ),
    dayTimes: parseDayTimes(
      config.dayTimes && typeof config.dayTimes === "object" ? JSON.stringify(config.dayTimes) : s("dayTimes")
    ),
    weekTimes: parseWeekTimes(Array.isArray(config.weekTimes) ? JSON.stringify(config.weekTimes) : s("weekTimes")),
    checkIns: parseCheckIns(Array.isArray(config.checkIns) ? JSON.stringify(config.checkIns) : s("checkIns")),
    timeLabel: s("timeLabel").trim(),
    intervalWeeks: parseIntervalWeeks(config.intervalWeeks),
  };
}

/** The day of a ritual's first planned meeting after `after`
 *  (yyyy-mm-dd), "" when its cadence names none within fourteen months. */
export function nextPlannedDay(occurrenceSettingsRaw: string, after: Date): string {
  let config: Record<string, unknown>;
  try {
    config = ((JSON.parse(occurrenceSettingsRaw) as { config?: unknown } | null)?.config ?? {}) as Record<string, unknown>;
  } catch {
    return "";
  }
  // no cadence set: `parseCategory` would call it daily
  if (String(config.category ?? "").trim() === "") return "";
  const from = startOfDay(after);
  const days = 430;
  const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  const gone = `${isoLocal(after)}T${String(after.getHours()).padStart(2, "0")}:${String(after.getMinutes()).padStart(2, "0")}`;
  const ahead = generateInstances({ ...cadenceFromConfig(config, from), finalDate: to, daysPrior: days }, [], new Date(0)).filter((r) => r.iso > gone);
  // newest first: the last is the next
  return ahead.length > 0 ? ahead[ahead.length - 1].date : "";
}

/** What the calendar calls an occurrence: "meeting: label", or the
 *  meeting alone when the session has no label. */
export function occurrenceTitle(meetingTitle: string, label: string): string {
  return label.trim() !== "" ? `${meetingTitle}: ${label.trim()}` : meetingTitle;
}

function rotationConfig(
  occurrenceSettingsRaw: string
): { category: Category; weekTopics: string[]; dayTopics: Record<number, string>; topics: NamedThing[] } | null {
  try {
    const raw = String(occurrenceSettingsRaw ?? "").trim();
    if (!raw.startsWith("{")) return null;
    const blob = JSON.parse(raw) as Record<string, unknown>;
    const config = (blob.config ?? {}) as Record<string, unknown>;
    const s = (k: string) => String(config[k] ?? "");
    return {
      category: parseCategory(s("category")),
      weekTopics: parseWeekTopics(Array.isArray(config.weekTopics) ? JSON.stringify(config.weekTopics) : s("weekTopics")),
      dayTopics: parseDayTopics(
        config.dayTopics && typeof config.dayTopics === "object" ? JSON.stringify(config.dayTopics) : s("dayTopics")
      ),
      topics: parseTopicThings(config.topics),
    };
  } catch {
    return null;
  }
}

/** The PLACE on shift for one occurrence of a meeting, from the
 *  meeting's settings blob — the recurrence engine run over just that
 *  day ("" = no roster, or none on shift then). The card walk's header
 *  and a problem raised on a shared board (cards proposal 2026-12-15,
 *  piece 3) both ask; pure, never throws. */
export function placeOfOccurrence(blobRaw: string, when: string): { place: string; shift: "" | "day" | "night" } {
  const none = { place: "", shift: "" as const };
  if (when === "" || !blobRaw.trim().startsWith("{")) return none;
  try {
    const blob = JSON.parse(blobRaw) as Record<string, unknown>;
    const config = (blob.config ?? {}) as Record<string, unknown>;
    const anchor = startOfDay(new Date(`${when.slice(0, 10)}T00:00:00`));
    const rows = generateInstances({ ...cadenceFromConfig(config, anchor), finalDate: anchor, daysPrior: 1 }, parseExistingMeetings(JSON.stringify([{ date: when, recordId: "occurrence" }])), new Date());
    const mine = rows.find((r) => r.recordId === "occurrence");
    return mine ? { place: mine.crew, shift: mine.shift } : none;
  } catch {
    return none;
  }
}
