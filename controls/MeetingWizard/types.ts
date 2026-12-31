// MeetingWizard draft model — the working copy of a meeting being set up.
// The wizard walks a maker through the meeting's identity (title, purpose,
// owner, organisation), cadence, crews, participants and record columns,
// then emits ONE MeetingScheduler settingsJSON blob (config + meeting
// sections). Parsing is defensive and LOSSLESS: top-level and config keys
// the wizard does not manage (theme, prompts, board, …) are carried
// verbatim and written back, so wizard-editing an existing meeting never
// strips composer-made settings.

import {
  buildMeetingSection,
  MeetingPerson,
  parseMeetingInfo,
} from "../../shared/schema/meeting";
import { firstId, idsOf, NamedThing, nameKey, retypedAt } from "../../shared/schema/namedIds";
import { parseIntervalWeeks, parseTopicThings } from "../../shared/schema/recurrence";
import { TOPIC_PREFIX } from "../../shared/schema/topicFocus";

export const CADENCES = [
  { value: "annually", label: "Annually" },
  { value: "quarterly", label: "Quarterly" },
  { value: "monthly", label: "Monthly" },
  { value: "fortnightly", label: "Fortnightly" },
  { value: "weekly", label: "Weekly" },
  { value: "daily", label: "Daily" },
  { value: "shiftly", label: "Shiftly (day + night)" },
];

/** The wizard's cadence picker: the categories, with "Every … weeks"
 *  beside Fortnightly — stored as fortnightly + intervalWeeks (issue
 *  round 2026-11-06, #1). */
export const NWEEKS = "nweeks";
export const CADENCE_CHOICES = [
  ...CADENCES.slice(0, 4),
  { value: NWEEKS, label: "Every … weeks" },
  ...CADENCES.slice(4),
];

/** The picker's value for a draft: "nweeks" for fortnightly over 2 weeks. */
export function cadenceChoice(category: string, intervalWeeks: number): string {
  return category === "fortnightly" && parseIntervalWeeks(intervalWeeks) > 2 ? NWEEKS : category;
}

/** Cadences that use the crew roster machinery. */
export function isRostered(category: string): boolean {
  return category === "daily" || category === "shiftly";
}

/** Cadences where picking weekdays makes sense. */
export function hasWeekdays(category: string): boolean {
  return (
    category === "weekly" ||
    category === "fortnightly" ||
    category === "daily" ||
    category === "shiftly"
  );
}

/** Cadences that meet on exactly ONE day of the week. */
/** Fortnightly runs on one day. Weekly may run on several (a kickoff /
 *  closeout cycle — Ben, 2026-08-19), each with its own time and topic. */
export function isSingleDay(category: string): boolean {
  return category === "fortnightly";
}

/** Cadences whose days can each carry their own time and topic. */
export function hasDayRows(category: string): boolean {
  return category === "weekly" || category === "daily" || category === "shiftly";
}

/**
 * Cadences whose recurrence projects forward from an anchor date (the
 * scheduler's baseStartDate): fortnightly = every Nth week from the anchor's week;
 * monthly/quarterly/annually = the anchor's nth weekday (e.g. 2nd Tuesday).
 * Rostered cadences anchor via the roster's first day shift instead.
 */
export function isAnchored(category: string): boolean {
  return (
    category === "annually" ||
    category === "quarterly" ||
    category === "monthly" ||
    category === "fortnightly"
  );
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface WizardDraft {
  title: string;
  purpose: string;
  owner: MeetingPerson | null;
  /** `team`: the team whose OWN board this is (2026-12-15), under `area`. */
  org: { site: string; department: string; area: string; team?: string };
  /** Further orgs the ritual is also shown in (Cadence); primary stays `org`. */
  alsoOrgs: { site: string; department: string; area: string }[];
  /** The process the ritual governs (a process node id) — optional. */
  processNodeId: string;
  category: string;
  daysOfWeek: string; // CSV
  timeOfDay: string; // HH:MM
  daysPrior: string; // numeric text; "" = control default
  daysAhead: string; // future days listed; "" = none
  crewList: string; // CSV, roster order
  rosterPattern: string; // e.g. 2D-2N-5O
  /** WHICH of the site's roster patterns the meeting follows ("" = a
   *  roster of its own, from before patterns had an identity). The
   *  pattern, crew list and base date beside it are a copy the store
   *  refreshes from the site's settings as the meeting is read. */
  rosterPatternId: string;
  baseStartDate: string; // yyyy-mm-dd
  /** Fortnightly only: every N weeks, 2–12 (2 = a plain fortnight). */
  intervalWeeks: number;
  columns: string; // CSV of row-column labels
  /** Admin-managed classification (NOT the cadence). */
  meetingCategory: string;
  /** Participants may adjust individual instances (instance composer). */
  instancesAdjustable: boolean;
  /** Only the owner and participants can view the meeting. */
  confidential: boolean;
  /** Weekly topic rotation through the month: [1st..5th week]. */
  weekTopics: string[];
  /** Daily/shiftly/weekly topics keyed by weekday label ("Mon".."Sun"). */
  dayTopics: Record<string, string>;
  /** The topics in those two, each once, with its identity
   *  (2026-12-29): a card's focus stays on a topic that is reworded.
   *  Changed with them, by `topicsTyped`. */
  topics: NamedThing[];
  /** Per-day time overrides keyed by weekday label, HH:MM; absent = default. */
  dayTimes: Record<string, string>;
  /** Weekly per-week-of-month time overrides [1st..5th]; "" = default. */
  weekTimes: string[];
  /** Daily: what the day's own session is called ("Morning huddle"). */
  timeLabel: string;
  /** Daily: further sessions on each day — check-ins on the same board and
   *  the same day's record (Ben, 2026-10-01), each with its label. */
  checkIns: { time: string; label: string }[];
  /** The people added BY HAND; those who attend through their team are
   *  not listed here and never saved. */
  participants: MeetingPerson[];
  /** Every member of the teams the meeting covers attends. */
  teamsAttend: boolean;
  /** Unmanaged top-level keys (theme, prompts, board, …), kept verbatim. */
  extraTop: Record<string, unknown>;
  /** Unmanaged config keys, kept verbatim. */
  extraConfig: Record<string, unknown>;
}

export function emptyDraft(): WizardDraft {
  return {
    title: "",
    purpose: "",
    owner: null,
    org: { site: "", department: "", area: "" },
    alsoOrgs: [],
    processNodeId: "",
    category: "weekly",
    daysOfWeek: "",
    timeOfDay: "07:00",
    daysPrior: "",
    daysAhead: "",
    crewList: "",
    rosterPattern: "",
    rosterPatternId: "",
    baseStartDate: "",
    intervalWeeks: 2,
    columns: "",
    meetingCategory: "",
    instancesAdjustable: false,
    confidential: false,
    weekTopics: [],
    dayTopics: {},
    topics: [],
    dayTimes: {},
    weekTimes: [],
    timeLabel: "",
    checkIns: [],
    participants: [],
    teamsAttend: false,
    extraTop: {},
    extraConfig: {},
  };
}

/** The rotation's words by slot: the weekdays, then the weeks. */
export function topicSlots(d: Pick<WizardDraft, "dayTopics" | "weekTopics">): string[] {
  return [...WEEKDAYS.map((day) => d.dayTopics[day] ?? ""), ...[0, 1, 2, 3, 4].map((i) => d.weekTopics[i] ?? "")];
}

/** The words of `slots`, each once, with what is known of them. */
function topicsOf(slots: readonly string[], known: readonly NamedThing[]): NamedThing[] {
  const out: NamedThing[] = [];
  for (const w of slots) {
    if (w.trim() === "" || out.some((t) => nameKey(t.name) === nameKey(w))) continue;
    out.push({ ...(known.find((k) => nameKey(k.name) === nameKey(w)) ?? {}), name: w.trim() });
  }
  return out;
}

/** One edit of the rotation's words, with the topics' identities kept. */
export function topicsTyped(d: WizardDraft, edit: () => void, mint: () => string): void {
  const stood = topicSlots(d);
  edit();
  d.topics = retypedAt(TOPIC_PREFIX, d.topics, stood, topicSlots(d), mint);
}

/** The topics that were called something else when the settings were
 *  opened. */
export function topicsReworded(atStart: readonly NamedThing[], now: readonly NamedThing[]): { id: string; from: string; to: string }[] {
  const were = idsOf(TOPIC_PREFIX, atStart);
  const ids = idsOf(TOPIC_PREFIX, now);
  return now.flatMap((t, i) => {
    const at = were.indexOf(ids[i]);
    return at < 0 || nameKey(atStart[at].name) === nameKey(t.name) ? [] : [{ id: ids[i], from: atStart[at].name, to: t.name }];
  });
}

const MANAGED_TOP = ["cardType", "title", "config", "meeting", "meetingCategory", "instancesAdjustable", "confidential"];
const MANAGED_CONFIG = [
  "category",
  "daysOfWeek",
  "timeOfDay",
  "daysPrior",
  "daysAhead",
  "crewList",
  "rosterPattern",
  "rosterPatternId",
  "baseStartDate",
  "intervalWeeks",
  "columns",
  "weekTopics",
  "dayTopics",
  "topics",
  "dayTimes",
  "weekTimes",
  "timeLabel",
  "checkIns",
];

function s(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
}

/** Parse an existing settingsJSON into a wizard draft; never throws. */
export function parseWizardDraft(raw: string | null | undefined): WizardDraft {
  const draft = emptyDraft();
  const t = (raw ?? "").trim();
  if (t === "" || !t.startsWith("{")) return draft;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(t) as Record<string, unknown>;
  } catch {
    return draft;
  }
  draft.title = s(o.title);
  draft.meetingCategory = s(o.meetingCategory);
  draft.instancesAdjustable = o.instancesAdjustable === true;
  draft.confidential = o.confidential === true;
  const config = (o.config ?? {}) as Record<string, unknown>;
  if (typeof config === "object" && !Array.isArray(config)) {
    const cat = s(config.category);
    if (CADENCES.some((c) => c.value === cat)) draft.category = cat;
    draft.daysOfWeek = s(config.daysOfWeek);
    if (s(config.timeOfDay) !== "") draft.timeOfDay = s(config.timeOfDay);
    draft.daysPrior = s(config.daysPrior);
    draft.daysAhead = s(config.daysAhead);
    draft.crewList = s(config.crewList);
    draft.rosterPattern = s(config.rosterPattern);
    draft.rosterPatternId = s(config.rosterPatternId);
    draft.baseStartDate = s(config.baseStartDate);
    draft.intervalWeeks = parseIntervalWeeks(config.intervalWeeks);
    draft.columns = s(config.columns);
    if (Array.isArray(config.weekTopics)) {
      draft.weekTopics = config.weekTopics.slice(0, 5).map((v) => s(v));
    } else if (s(config.weekTopics) !== "") {
      draft.weekTopics = s(config.weekTopics).split(",").slice(0, 5).map((v) => v.trim());
    }
    if (config.dayTopics && typeof config.dayTopics === "object" && !Array.isArray(config.dayTopics)) {
      for (const [k, v] of Object.entries(config.dayTopics as Record<string, unknown>)) {
        const day = WEEKDAYS.find((d) => k.trim().toLowerCase().startsWith(d.toLowerCase()));
        if (day && s(v) !== "") draft.dayTopics[day] = s(v);
      }
    }
    draft.topics = topicsOf(topicSlots(draft), parseTopicThings(config.topics));
    draft.timeLabel = s(config.timeLabel).trim();
    if (Array.isArray(config.checkIns)) {
      draft.checkIns = config.checkIns
        .map((v) => (v !== null && typeof v === "object" ? { time: s((v as { time?: unknown }).time), label: s((v as { label?: unknown }).label).trim() } : { time: s(v), label: "" }))
        .filter((v) => /^\d{2}:\d{2}$/.test(v.time));
    }
    if (config.dayTimes && typeof config.dayTimes === "object" && !Array.isArray(config.dayTimes)) {
      for (const [k, v] of Object.entries(config.dayTimes as Record<string, unknown>)) {
        const day = WEEKDAYS.find((d) => k.trim().toLowerCase().startsWith(d.toLowerCase()));
        if (day && s(v) !== "") draft.dayTimes[day] = s(v);
      }
    }
    if (Array.isArray(config.weekTimes)) {
      draft.weekTimes = config.weekTimes.slice(0, 5).map((v) => s(v));
    } else if (s(config.weekTimes) !== "") {
      draft.weekTimes = s(config.weekTimes).split(",").slice(0, 5).map((v) => v.trim());
    }
    for (const key of Object.keys(config)) {
      if (!MANAGED_CONFIG.includes(key)) draft.extraConfig[key] = config[key];
    }
  }
  const info = parseMeetingInfo(t);
  if (info) {
    draft.purpose = info.purpose;
    draft.owner = info.owner;
    draft.org = { ...info.org };
    draft.alsoOrgs = info.alsoOrgs.map((o) => ({ ...o }));
    draft.participants = info.participants.filter((p) => p.viaTeam !== true);
    draft.teamsAttend = info.teamsAttend === true;
    draft.processNodeId = info.processNodeId;
  }
  for (const key of Object.keys(o)) {
    if (!MANAGED_TOP.includes(key)) draft.extraTop[key] = o[key];
  }
  return draft;
}

/**
 * The draft as a complete MeetingScheduler settingsJSON string. SPARSE for
 * everything the maker left empty; roster fields are dropped entirely for
 * unrostered cadences so a cadence change cleans up after itself.
 */
export function serializeWizardDraft(draft: WizardDraft): string {
  const config: Record<string, unknown> = { ...draft.extraConfig };
  config.category = draft.category;
  if (hasWeekdays(draft.category) && draft.daysOfWeek !== "") {
    config.daysOfWeek = draft.daysOfWeek;
  }
  if (draft.timeOfDay !== "") config.timeOfDay = draft.timeOfDay;
  if (draft.category === "daily") {
    if (draft.timeLabel.trim() !== "") config.timeLabel = draft.timeLabel.trim();
    // sorted by time, one per time, never the day's own time
    const seen = new Set<string>();
    const sessions = draft.checkIns
      .map((c) => ({ time: c.time.trim(), label: c.label.trim() }))
      .filter((c) => /^\d{2}:\d{2}$/.test(c.time) && c.time !== draft.timeOfDay && !seen.has(c.time) && seen.add(c.time))
      .sort((a, b) => (a.time < b.time ? -1 : 1));
    if (sessions.length > 0) config.checkIns = sessions;
  }
  if (draft.daysPrior !== "" && Number.isFinite(Number(draft.daysPrior))) {
    config.daysPrior = Math.max(1, Math.round(Number(draft.daysPrior)));
  }
  if (draft.daysAhead !== "" && Number.isFinite(Number(draft.daysAhead))) {
    config.daysAhead = Math.max(0, Math.round(Number(draft.daysAhead)));
  }
  if (isRostered(draft.category)) {
    if (draft.crewList !== "") config.crewList = draft.crewList;
    if (draft.rosterPattern !== "") config.rosterPattern = draft.rosterPattern;
    if (draft.rosterPattern !== "" && draft.rosterPatternId !== "") config.rosterPatternId = draft.rosterPatternId;
  }
  // the recurrence anchor: rostered cadences anchor the roster, anchored
  // cadences project the recurrence (nth weekday / week parity) from it
  if (
    (isRostered(draft.category) || isAnchored(draft.category)) &&
    draft.baseStartDate !== ""
  ) {
    config.baseStartDate = draft.baseStartDate;
  }
  // every N weeks rides the fortnightly cadence; a plain fortnight
  // writes nothing (older readers see what they always saw)
  if (draft.category === "fortnightly" && parseIntervalWeeks(draft.intervalWeeks) !== 2) {
    config.intervalWeeks = parseIntervalWeeks(draft.intervalWeeks);
  }
  if (draft.category === "weekly") {
    const topics = draft.weekTopics.map((t) => t.trim());
    while (topics.length > 0 && topics[topics.length - 1] === "") topics.pop();
    if (topics.some((t) => t !== "")) config.weekTopics = topics;
    const times = draft.weekTimes.map((t) => t.trim());
    while (times.length > 0 && times[times.length - 1] === "") times.pop();
    if (times.some((t) => t !== "")) config.weekTimes = times;
  }
  if (hasDayRows(draft.category)) {
    const days: Record<string, string> = {};
    for (const [day, topic] of Object.entries(draft.dayTopics)) {
      if (topic.trim() !== "") days[day] = topic.trim();
    }
    if (Object.keys(days).length > 0) config.dayTopics = days;
    const times: Record<string, string> = {};
    for (const [day, time] of Object.entries(draft.dayTimes)) {
      // an override equal to the default is noise — drop it
      if (time.trim() !== "" && time.trim() !== draft.timeOfDay) times[day] = time.trim();
    }
    if (Object.keys(times).length > 0) config.dayTimes = times;
  }
  // the topics' identities, only once one says more than its words do
  const used = topicsOf(
    topicSlots({ dayTopics: (config.dayTopics ?? {}) as Record<string, string>, weekTopics: (config.weekTopics ?? []) as string[] }),
    draft.topics
  );
  if (used.some((x) => (x.id ?? firstId(TOPIC_PREFIX, x.name)) !== firstId(TOPIC_PREFIX, x.name) || (x.was ?? []).length > 0)) config.topics = used;
  if (draft.columns !== "") config.columns = draft.columns;

  const out: Record<string, unknown> = { ...draft.extraTop, cardType: "MeetingScheduler" };
  if (draft.title !== "") out.title = draft.title;
  if (draft.meetingCategory !== "") out.meetingCategory = draft.meetingCategory;
  if (draft.instancesAdjustable) out.instancesAdjustable = true;
  if (draft.confidential) out.confidential = true;
  out.config = config;
  const meeting = buildMeetingSection({
    purpose: draft.purpose,
    owner: draft.owner,
    org: draft.org,
    alsoOrgs: draft.alsoOrgs,
    participants: draft.participants,
    ...(draft.teamsAttend ? { teamsAttend: true } : {}),
    processNodeId: draft.processNodeId,
  });
  if (meeting) out.meeting = meeting;
  return JSON.stringify(out);
}

/** Split a CSV field into trimmed, non-empty entries. */
export function csvItems(csv: string): string[] {
  return csv
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");
}

/** Join entries back into the canonical CSV form. */
export function csvJoin(items: string[]): string {
  return items.join(",");
}
