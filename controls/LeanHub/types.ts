// LeanHub — the person's home: a tabbed shell (Calendar / Actions /
// Settings). The calendar projects every supplied meeting's cadence onto a
// day/week grid via the shared recurrence engine, scoped to a person, area,
// department or site; site-level protected time zones render as coloured
// background bands. Tapping an occurrence emits it (with boardId) so the
// app can navigate to that board's MeetingScheduler pre-selected
// (selectIso). Actions ride the standard actions channel; preferences and
// protected-time edits are emitted for the app to persist.

import {
  cadenceFromConfig,
  generateInstances,
  isoLocal,
  MeetingInstance,
  parseDaysOfWeek,
  SchedulerConfig,
  startOfDay,
} from "../../shared/schema/recurrence";
import { MeetingInfo, OrgSite, parseMeetingInfo, meetingInOrg } from "../../shared/schema/meeting";
import { addDays } from "../../shared/schema/id";
import { Here, hereOf, isZone, yoursWords } from "../../shared/schema/siteClock";

/** One meeting definition on the calendar: a board + its scheduler blob. */
export interface HubMeeting {
  boardId: string;
  title: string;
  /** The card's title-strip colour — colours the calendar chip. */
  barColor: string;
  info: MeetingInfo | null;
  /** Its own site, and that site's zone, "" = none (siteClock.ts). */
  site: string;
  zone: string;
  /** Cadence pieces (window-independent); finalDate/daysPrior set per view. */
  cadence: Omit<SchedulerConfig, "finalDate" | "daysPrior">;
}

/** A projected occurrence, tagged with its source meeting. */
export interface HubInstance extends MeetingInstance {
  boardId: string;
  title: string;
  barColor: string;
  /** When it is for the PERSON, who sees it there on Home (Ben,
   *  2027-01-01). `date`, `time` and `iso` stay the site's: they are what
   *  opens the meeting, and the time it is called by. */
  here: Here;
  /** Where the two clocks differ then: whose time `time` is, and the
   *  person's own in words ("06:00 yours"). Else absent. */
  clock?: { site: string; yours: string };
}

export interface ProtectedTime {
  label: string;
  color: string;
  days: number[]; // 0=Sun .. 6=Sat
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

export type ScopeKind = "person" | "org";

/** A cascading organisation scope; "" at any level means all below it. */
export interface OrgScope {
  site: string;
  department: string;
  area: string;
}

/** The Actions tab's own scope (Ben, 2026-09-23): a person (default the
 *  viewer) or an organisation (default the viewer's placement) — kept
 *  apart from the Cadence tab's. */
export interface ActionsScope {
  kind: ScopeKind;
  /** whoId; "" = the viewer. */
  person: string;
  org: OrgScope;
}

// ---- the personal plan (Ben, 2026-12-24) --------------------------------------
// "My plan" on the Actions tab is drawn by the HOST (the app: plan/
// planView.ts, a chunk of its own): the hub hands it a box and what it
// needs, and keeps the box through its own repaints.

/** What the hub hands the plan each time it paints. */
export interface PlanHostContext {
  /** The viewer's WHOLE list of actions, closed ones included: the plan
   *  tidies itself against it, and a partial list would drop entries. */
  actions: import("../../shared/schema/actions").LtkAction[];
  viewerId: string;
  readOnly: boolean;
  colors: { done: string; overdue: string; open: string };
  /** An action changed (its circle was pressed): save it, repaint. */
  onChanged: (a: import("../../shared/schema/actions").LtkAction) => void;
  /** Open the action in the dialog every card uses. */
  onEdit: (a: import("../../shared/schema/actions").LtkAction) => void;
}

export interface PlanMount {
  update: (ctx: PlanHostContext) => void;
  destroy: () => void;
}

export type PlanRenderer = (host: HTMLElement, ctx: PlanHostContext) => PlanMount;

export interface HubPrefs {
  /** (2026-09-23: no longer written — the Actions tab always opens on me;
   *  still parsed so older blobs load.) */
  actions?: ActionsScope;
  scopeKind: ScopeKind;
  /** Person scope: a whoId; "" = the viewer. */
  person: string;
  /** The viewer's default site / department / area (cascading). */
  org: OrgScope;
  /** How the viewer's own Actions tab is grouped, as last chosen
   *  (2026-12-24); absent = by source. */
  actionsGroup?: "source" | "person" | "plan";
  view: "day" | "week";
  weekStart: 0 | 1; // Sun | Mon
  dayStart: number; // first visible hour
  dayEnd: number; // last visible hour (exclusive)
}

export function defaultPrefs(): HubPrefs {
  return {
    scopeKind: "person",
    person: "",
    org: { site: "", department: "", area: "" },
    view: "week",
    weekStart: 1,
    dayStart: 6,
    dayEnd: 18,
  };
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** meetingsJSON: [{boardId, settingsJSON, site, zone}] — settingsJSON string or object. */
/**
 * The group label for an action's source (design review Phase 1.4): the
 * host-supplied label map first; then Personal/Other semantics; then a
 * board-title fallback by instanceId prefix (`boardId:cardId` — actions
 * minted on embed cards can carry a card id the label map never saw).
 * A raw id must never reach the screen.
 */
export function sourceLabel(
  instanceId: string,
  source: string,
  labels: Record<string, string>,
  boardTitle: (boardId: string) => string | undefined
): string {
  const exact = labels[instanceId];
  if (exact !== undefined) return exact;
  if (source === "leanhub" || instanceId.startsWith("hub")) return "Personal";
  // raised on a priority (2026-11-18): the host names it in the label
  // map; without that, the kind alone — never the key
  if (instanceId.startsWith("priority:")) return "Priority";
  if (instanceId === "") return "Other";
  const title = boardTitle(instanceId.split(":")[0]);
  return title !== undefined ? `${title} · card` : "Unknown board · card";
}

export function parseHubMeetings(raw: string | null | undefined): HubMeeting[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  let arr: unknown;
  try {
    arr = JSON.parse(t);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  const out: HubMeeting[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const boardId = asStr(o.boardId);
    if (boardId === "") continue;
    const blobRaw =
      typeof o.settingsJSON === "string"
        ? o.settingsJSON
        : o.settingsJSON && typeof o.settingsJSON === "object"
          ? JSON.stringify(o.settingsJSON)
          : "";
    if (blobRaw.trim() === "") continue;
    let blob: Record<string, unknown>;
    try {
      blob = JSON.parse(blobRaw) as Record<string, unknown>;
    } catch {
      continue;
    }
    const config = (blob.config ?? {}) as Record<string, unknown>;
    const theme = (blob.theme ?? {}) as Record<string, unknown>;
    const today = startOfDay(new Date());
    out.push({
      boardId,
      title: asStr(blob.title) !== "" ? asStr(blob.title) : boardId,
      barColor: asStr(theme.titlebar),
      info: parseMeetingInfo(blobRaw),
      site: asStr(o.site),
      zone: asStr(o.zone),
      cadence: cadenceFromConfig(config, today),
    });
  }
  return out;
}

/**
 * Project every meeting's occurrences inside [from, to]. now = epoch so
 * history renders as planned (no record matching, no staleness filter).
 */
export function projectInstances(
  meetings: HubMeeting[],
  from: Date,
  to: Date
): HubInstance[] {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const days = Math.max(0, Math.round((to.getTime() - from.getTime()) / DAY_MS));
  const [first, last] = [isoLocal(from), isoLocal(to)];
  const out: HubInstance[] = [];
  for (const m of meetings) {
    // a site's Monday can be the person's Sunday: a day more each way is
    // asked for, and what falls outside on THEIR clock is left out
    const more = isZone(m.zone) ? 1 : 0;
    const cfg: SchedulerConfig = { ...m.cadence, finalDate: addDays(to, more), daysPrior: days + 2 * more };
    for (const inst of generateInstances(cfg, [], new Date(0))) {
      const moved = hereOf(inst.iso, m.zone);
      const here = moved ?? { date: inst.date, time: inst.time };
      if (here.date < first || here.date > last) continue;
      out.push({ ...inst, boardId: m.boardId, title: m.title, barColor: m.barColor, here, ...(moved ? { clock: { site: m.site, yours: yoursWords(inst.iso, moved) } } : {}) });
    }
  }
  return out;
}

/**
 * The hours the calendar draws: the person's own (`dayStart`, `dayEnd`),
 * stretched to take in a meeting their clock has moved out of them. At 07:00
 * in Auckland it is 04:00 in Brisbane, and the meeting left the week without
 * a word (found on dev, 2027-01-01). A meeting on the person's own clock
 * stretches nothing, as before.
 */
export function hoursShown(instances: HubInstance[], prefs: { dayStart: number; dayEnd: number }): { dayStart: number; dayEnd: number } {
  const hours = instances.filter((i) => i.clock).map((i) => Number(i.here.time.slice(0, 2)));
  return { dayStart: Math.min(prefs.dayStart, ...hours), dayEnd: Math.max(prefs.dayEnd, ...hours.map((h) => h + 1)) };
}

/**
 * Person scope: the owner (attends everything) or a participant —
 * crew-linked participants only when their crew is on shift.
 */
export function instanceForPerson(
  meeting: HubMeeting,
  inst: HubInstance,
  whoId: string
): boolean {
  if (whoId === "") return true;
  if (meeting.info?.owner?.whoId === whoId) return true;
  const p = meeting.info?.participants.find((x) => x.whoId === whoId);
  if (!p) return false;
  if (p.crew === "" || inst.crew === "") return true;
  return p.crew.toLowerCase() === inst.crew.toLowerCase();
}

/**
 * Person scope at the meeting level (the rituals directory): the owner or
 * any participant, crew regardless — a directory row is not an occurrence.
 */
export function meetingForPerson(meeting: HubMeeting, whoId: string): boolean {
  if (whoId === "") return true;
  if (meeting.info?.owner?.whoId === whoId) return true;
  return meeting.info?.participants.some((x) => x.whoId === whoId) ?? false;
}

/**
 * Cascading org scope: each set level narrows — site alone shows the whole
 * site (department- and area-level meetings included); site + department
 * narrows to that department; area narrows further. All empty = everything.
 */
export function meetingMatchesOrg(meeting: HubMeeting, scope: OrgScope): boolean {
  // the primary org, or any org the ritual is ALSO shown in (2026-09-08)
  return meetingInOrg(meeting.info, scope);
}

/**
 * A remembered place as the organisation is NOW: a site that is not there
 * any more (renamed, archived) is none, and so is a department or an area
 * below it. The box of a place that is no option reads "All sites", while
 * the list went on filtering by the name remembered: an empty one, with
 * nothing to say why (issue review 2026-12-30). A tree not read yet says
 * nothing about any place.
 */
export function placeInTree(org: OrgScope, tree: OrgSite[]): OrgScope {
  if (tree.length === 0) return org;
  const site = tree.find((s) => s.site === org.site);
  if (!site) return { site: "", department: "", area: "" };
  const dept = site.departments.find((d) => d.department === org.department);
  if (!dept) return { site: site.site, department: "", area: "" };
  return { site: site.site, department: dept.department, area: dept.areas.includes(org.area) ? org.area : "" };
}

/**
 * An org tree derived from the meetings themselves — the fallback when no
 * orgJSON is supplied. Sites → their departments → their areas, as seen in
 * the meeting identities.
 */
export function deriveOrgTree(meetings: HubMeeting[]): OrgSite[] {
  const sites = new Map<string, Map<string, Set<string>>>();
  for (const m of meetings) {
    for (const org of [m.info?.org, ...(m.info?.alsoOrgs ?? [])]) {
      if (!org || org.site === "") continue;
      const depts = sites.get(org.site) ?? new Map<string, Set<string>>();
      if (org.department !== "") {
        const areas = depts.get(org.department) ?? new Set<string>();
        if (org.area !== "") areas.add(org.area);
        depts.set(org.department, areas);
      }
      sites.set(org.site, depts);
    }
  }
  return [...sites.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([site, depts]) => ({
      site,
      departments: [...depts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([department, areas]) => ({ department, areas: [...areas].sort() })),
    }));
}

// ---- protected time zones ----

const TIME_RE = /^(\d{1,2}):(\d{2})$/;

export function timeToMinutes(t: string): number {
  const m = TIME_RE.exec(t.trim());
  if (!m) return -1;
  return Math.max(0, Math.min(23, Number(m[1]))) * 60 + Math.min(59, Number(m[2]));
}

/** [{label, color, days (names/indices CSV or array), start, end}] */
export function parseProtectedTimes(raw: string | null | undefined): ProtectedTime[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  let arr: unknown;
  try {
    arr = JSON.parse(t);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  const out: ProtectedTime[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const start = asStr(o.start);
    const end = asStr(o.end);
    if (timeToMinutes(start) < 0 || timeToMinutes(end) < 0) continue;
    if (timeToMinutes(end) <= timeToMinutes(start)) continue;
    out.push({
      label: asStr(o.label),
      color: asStr(o.color) !== "" ? asStr(o.color) : "#f2c811",
      days: parseDaysOfWeek(
        Array.isArray(o.days) ? JSON.stringify(o.days) : asStr(o.days)
      ),
      start,
      end,
    });
  }
  return out;
}

export function serializeProtectedTimes(times: ProtectedTime[]): string {
  return JSON.stringify(
    times.map((z) => ({
      label: z.label,
      color: z.color,
      days: z.days,
      start: z.start,
      end: z.end,
    }))
  );
}

// ---- preferences ----

export function parsePrefs(raw: string | null | undefined): HubPrefs {
  const d = defaultPrefs();
  const t = (raw ?? "").trim();
  if (t === "" || !t.startsWith("{")) return d;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    const kind = asStr(o.scopeKind);
    if (kind === "person" || kind === "org") d.scopeKind = kind;
    d.person = asStr(o.person);
    const org = (o.org ?? {}) as Record<string, unknown>;
    d.org = {
      site: asStr(org.site),
      department: asStr(org.department),
      area: asStr(org.area),
    };
    // pre-cascade blobs: {scopeKind: site|department|area, scopeValue}
    if (["site", "department", "area"].includes(kind)) {
      d.scopeKind = "org";
      const value = asStr(o.scopeValue);
      if (kind === "site") d.org.site = value;
      if (kind === "department") d.org.department = value;
      if (kind === "area") d.org.area = value;
    }
    const group = asStr(o.actionsGroup);
    if (group === "source" || group === "person" || group === "plan") d.actionsGroup = group;
    const act = (o.actions ?? null) as Record<string, unknown> | null;
    if (act && typeof act === "object") {
      const ak = asStr(act.kind);
      const aorg = (act.org ?? {}) as Record<string, unknown>;
      d.actions = {
        kind: ak === "org" ? "org" : "person",
        person: asStr(act.person),
        org: { site: asStr(aorg.site), department: asStr(aorg.department), area: asStr(aorg.area) },
      };
    }
    if (asStr(o.view) === "day") d.view = "day";
    if (o.weekStart === 0) d.weekStart = 0;
    const start = Number(o.dayStart);
    const end = Number(o.dayEnd);
    if (Number.isInteger(start) && start >= 0 && start <= 22) d.dayStart = start;
    if (Number.isInteger(end) && end > d.dayStart && end <= 24) d.dayEnd = end;
  } catch {
    /* defaults */
  }
  return d;
}

export function serializePrefs(p: HubPrefs): string {
  return JSON.stringify(p);
}
