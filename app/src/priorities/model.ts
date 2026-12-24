// Cascaded priorities — the PURE model (docs/leanboard-cascade-improvement-
// plan.md, P0). Org references, pillars, priorities, assignments, events,
// the period model, the R/A/G tally + roll-up rules, and the permission
// checks. No IO here (store/priorities.ts executes); everything is unit
// tested. Screens (P1+) read through these types only.

// ---- org references (the boards' org dictionary, by NAME) ----------------

/** An org node: company → site → department → area, blank levels = a
 *  higher node. Names, not ids — the app's org dictionary is name-keyed
 *  (site settings rows), and renames cascade by name. */
import { DEFAULT_STATUS_SETTINGS, parseStatusSettings, StatusSettings } from "../improvement/status";
import type { TemplateMetric } from "../improvement/templateModel";
import { orgMark } from "../../../shared/schema/actionLinks";

// An organisation's address lives in ONE module (2026-12-15, the team
// level): shared/schema/orgAddress.ts writes and reads it, and nothing
// else may. Re-exported here because every priorities file imports it
// from this model.
export { atArea, companyKey, isDescendant, isNoOrg, ORG_LEVELS, orgFromKey, orgKey, orgLevel, orgName, orgOf, orgParent, orgPath, orgRef, orgWithin, placeKey, sameOrg } from "../../../shared/schema/orgAddress";
export type { OrgLevel, OrgRef } from "../../../shared/schema/orgAddress";
import { isDescendant, orgKey, orgLevel, orgName, orgParent, orgPath, orgRef, sameOrg } from "../../../shared/schema/orgAddress";
import type { OrgLevel, OrgRef } from "../../../shared/schema/orgAddress";
import { ChartSpan, chartSpanOf } from "../../../shared/schema/buckets";

/** The link picker's shape (Ben, 2026-08-29): priorities grouped by the
 *  org level they belong to, ordered top-down (company → the
 *  initiative's own org), statements sorted within each group. */
export function groupPrioritiesForPicker<T extends { org: OrgRef; statement: string }>(
  priorities: T[],
  at: OrgRef
): { label: string; items: T[] }[] {
  const chain = orgPath(at);
  const out: { label: string; items: T[] }[] = [];
  for (const node of chain) {
    const items = priorities
      .filter((p) => sameOrg(p.org, node))
      .sort((a, b) => a.statement.localeCompare(b.statement));
    if (items.length > 0) {
      out.push({ label: orgName(node) + (orgLevel(node) === "company" ? " (company)" : ""), items });
    }
  }
  return out;
}

/**
 * The link picker's two sections (Ben, 2026-10-31: "it is listing all
 * priorities for the current org and its parents — default to the
 * current organisational context, and make it searchable"): `here` is
 * the priorities AT the initiative's org, `above` the parents' in chain
 * order. `query` narrows both by statement, case-blind.
 */
export function pickerSections<T extends { org: OrgRef; statement: string }>(
  priorities: T[],
  at: OrgRef,
  query = ""
): { here: { label: string; items: T[] }[]; above: { label: string; items: T[] }[] } {
  const q = query.trim().toLowerCase();
  const hit = (p: T) => q === "" || p.statement.toLowerCase().includes(q);
  const groups = groupPrioritiesForPicker(priorities.filter(hit), at);
  const hereLabel = orgName(at) + (orgLevel(at) === "company" ? " (company)" : "");
  return {
    here: groups.filter((g) => g.label === hereLabel),
    above: groups.filter((g) => g.label !== hereLabel),
  };
}

// ---- pillars -----------------------------------------------------------------

export interface Pillar {
  /** Dataverse row GUID — set by the store, absent on fresh objects. */
  rowId?: string;
  id: string;
  name: string;
  /** 1 = pillar (filter chips above the matrix), 2 = sub-pillar (the
   *  matrix columns). The wall template calls these "medium-term
   *  strategy" and "strategic objectives"; the app says pillar /
   *  sub-pillar (Ben, 2026-08-19). */
  level: 1 | 2;
  parentId: string; // "" for level 1
  color: string;
  order: number;
  active: boolean;
  company: string;
  /** The span the pillar is in force (2026-10-02): "" = open at that end.
   *  The year picker shows the pillars live in the viewed year. */
  fromPeriod: string;
  toPeriod: string;
  /** The pillar row this one FOLLOWS (issue 4, 2026-11-16): a pillar
   *  renamed or re-parented "from a year" ends, and a successor starts
   *  that names it. "" = none. Priorities follow the chain into the year
   *  being viewed, so nothing is rewritten per priority. */
  succeedsId?: string;
  /** EVERY row this one follows (issue review 2026-11-25, report 1):
   *  two sub-pillars that merge into one are both followed by it, which
   *  one id could not say. `succeedsId` stays the first of them, for a
   *  build that reads only that. Absent = [succeedsId] when it is set. */
  succeedsIds?: string[];
  /** A SITE'S OWN NAME for the pillar, site → label (issue review
   *  2026-12-24, issue 13; Ben: "they don't need different pillars but
   *  just a different label"). `name` stays the company's, which every
   *  site shows until it gives its own. Read for display through
   *  `pillarLabel` and nowhere else. Absent = none. */
  siteNames?: Record<string, string>;
}

// ---- a site's own names for the pillars (issue 13, 2026-12-24) -----------------

const siteKey = (site: string): string => site.trim().toLowerCase();

/** THE display rule for a pillar or sub-pillar: the name the site in
 *  view gives it, or the company's. `site` is the site of the
 *  organisation in view; "" (the company's own level) is always the
 *  company's name. Whatever DRAWS a pillar's name for a person asks
 *  this. What edits, compares or sorts the company's pillars (Settings →
 *  Priorities, the year-change panel, a card's stored pillar) keeps
 *  `name`. */
export function pillarLabel(p: Pick<Pillar, "name" | "siteNames">, site: string): string {
  const k = siteKey(site);
  if (k === "" || !p.siteNames) return p.name;
  for (const [s, label] of Object.entries(p.siteNames)) if (siteKey(s) === k && label.trim() !== "") return label.trim();
  return p.name;
}

/** The name a site has GIVEN a pillar, or "" where it has none (the
 *  box of "Site names for pillars…": empty means the company's name). */
export function ownSiteName(p: Pick<Pillar, "name" | "siteNames">, site: string): string {
  const label = pillarLabel({ name: "", siteNames: p.siteNames }, site);
  return label === p.name ? "" : label;
}

/** What "Site names for pillars…" has to save: pillar id → the label
 *  typed, for each box that now reads differently from what the site
 *  holds. A box typed back to the company's own name counts as emptied. */
export function siteNameChanges(pillars: Pick<Pillar, "id" | "name" | "siteNames">[], site: string, typed: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of pillars) {
    if (!(p.id in typed)) continue;
    const want = typed[p.id].trim() === p.name.trim() ? "" : typed[p.id].trim();
    if (want !== ownSiteName(p, site)) out[p.id] = want;
  }
  return out;
}

/** The hover text where a site's own name shows: the company's name, so
 *  the two are never lost from each other. "" where they are the same. */
export function pillarHover(p: Pick<Pillar, "name" | "siteNames">, site: string): string {
  return pillarLabel(p, site) !== p.name ? `${p.name} (the company's name)` : "";
}

/** A pillar's site names as stored: a JSON object, site → label. */
export function parseSiteNames(raw: string | null | undefined): Record<string, string> {
  const t = (raw ?? "").trim();
  if (t === "" || !t.startsWith("{")) return {};
  try {
    const o = JSON.parse(t) as unknown;
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const out: Record<string, string> = {};
    for (const [site, label] of Object.entries(o as Record<string, unknown>)) {
      if (site.trim() !== "" && typeof label === "string" && label.trim() !== "") out[site.trim()] = label.trim().slice(0, 200);
    }
    return out;
  } catch {
    return {};
  }
}
export function serializeSiteNames(names: Record<string, string> | undefined): string {
  const o = names ?? {};
  return Object.keys(o).length > 0 ? JSON.stringify(o) : "";
}

/** A pillar's site names with one site's set, or cleared when the label
 *  is empty or is the company's own name (an emptied box returns the
 *  company's name; a copy of it would go stale when the company renames
 *  the pillar). */
export function withSiteName(names: Record<string, string> | undefined, site: string, label: string, companyName = ""): Record<string, string> {
  const k = siteKey(site);
  const out: Record<string, string> = {};
  for (const [s, l] of Object.entries(names ?? {})) if (siteKey(s) !== k) out[s] = l;
  const clean = label.trim().slice(0, 200);
  if (k !== "" && clean !== "" && clean !== companyName.trim()) out[site.trim()] = clean;
  return out;
}

/** A pillar's site names after a site was renamed in Organisation. */
export function siteNamesAfterRename(names: Record<string, string> | undefined, from: string, to: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [s, l] of Object.entries(names ?? {})) out[siteKey(s) === siteKey(from) ? to.trim() : s] = l;
  return out;
}

/** Who may name a site's pillars (Ben, 2026-12-24, "Option 1"): the
 *  site's own admin, and a super admin for any site. Never at the
 *  company's level, which has only the company's names. */
export function canNameSitePillars(viewer: Pick<Viewer, "role" | "site">, site: string): boolean {
  if (site.trim() === "") return false;
  if (viewer.role === "superadmin") return true;
  return viewer.role === "siteadmin" && siteKey(viewer.site) === siteKey(site);
}

/** The rows a pillar follows: the list, else the single id of old. */
export function followsOf(p: Pick<Pillar, "succeedsId" | "succeedsIds">): string[] {
  const out: string[] = [];
  for (const id of [...(p.succeedsIds ?? []), p.succeedsId ?? ""]) if (id !== "" && !out.includes(id)) out.push(id);
  return out;
}

/** `p` with its follow links set to `ids` (both fields kept in step). */
export function withFollows<P extends Pick<Pillar, "succeedsId" | "succeedsIds">>(p: P, ids: string[]): P {
  const clean = [...new Set(ids.filter((x) => x !== ""))];
  return { ...p, succeedsIds: clean, succeedsId: clean[0] ?? "" };
}

/** Level-2 pillars in display order, optionally under one L1. */
/** Sub-pillar columns in the order Settings shows them: pillar by pillar,
 *  then each pillar's sub-pillars by their own order. Sub-pillars whose
 *  pillar is retired or missing trail at the end (still columns — their
 *  priorities must not vanish). */
export function objectiveColumns(pillars: Pillar[], l1: string | string[] | null): Pillar[] {
  const byOrder = (a: Pillar, b: Pillar) => a.order - b.order || a.name.localeCompare(b.name);
  // a focus SET (rotation focus, P4): pillar ids keep all their sub-pillars,
  // sub-pillar ids keep just themselves
  const focus = Array.isArray(l1) ? new Set(l1) : null;
  const inFocus = (p: Pillar) =>
    focus === null ? l1 === null || p.parentId === l1 : focus.has(p.parentId) || focus.has(p.id);
  const subs = pillars.filter((p) => p.level === 2 && p.active && inFocus(p));
  const out: Pillar[] = [];
  for (const top of strategyChips(pillars)) {
    out.push(...subs.filter((s) => s.parentId === top.id).sort(byOrder));
  }
  const placed = new Set(out.map((s) => s.id));
  out.push(...subs.filter((s) => !placed.has(s.id)).sort(byOrder));
  return out;
}

/** The pillar row over the columns: one span per pillar covering its
 *  consecutive sub-pillar columns; orphan sub-pillars share a "—" span. */
export function pillarSpans(pillars: Pillar[], columns: Pillar[]): { pillar: Pillar | null; span: number }[] {
  const out: { pillar: Pillar | null; span: number }[] = [];
  const tops = new Map(strategyChips(pillars).map((p) => [p.id, p]));
  for (const col of columns) {
    const top = tops.get(col.parentId) ?? null;
    const last = out[out.length - 1];
    if (last && last.pillar?.id === top?.id && (last.pillar !== null || top === null)) last.span += 1;
    else out.push({ pillar: top, span: 1 });
  }
  return out;
}

/** The colour a pillar OR sub-pillar paints with: the PILLAR's (report
 *  12, issue review 2026-12-08). A sub-pillar's own colour is retired:
 *  it stays in the data and paints nowhere, so the matrix, the popup's
 *  chip, the executive summary, the poster and the picture agree.
 *  "" = no colour set. */
export function pillarColour(pillars: Pick<Pillar, "id" | "level" | "parentId" | "color">[], pillarId: string): string {
  const p = pillars.find((x) => x.id === pillarId);
  if (!p) return "";
  if (p.level === 1) return p.color;
  return pillars.find((x) => x.id === p.parentId && x.level === 1)?.color ?? "";
}

/** The matrix header (report 12): a pillar's sub-pillars are NAMED
 *  inside its header only when it has more than one; a lone sub-pillar
 *  is not named (its name is the header's tooltip). */
export function headerNames(spans: { span: number }[]): { anyNamed: boolean; named: boolean[] } {
  const named = spans.map((s) => s.span > 1);
  return { anyNamed: named.some(Boolean), named };
}

export function strategyChips(pillars: Pillar[]): Pillar[] {
  return pillars
    .filter((p) => p.level === 1 && p.active)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

// ---- priorities ---------------------------------------------------------------

/** "proposed" (issue 13, 2026-11-16): added by someone who may add but
 *  not approve — it waits, off the board's rows and out of every tally,
 *  for the org's owner or an admin to accept or decline. */
export type PriorityStatus = "active" | "completed" | "archived" | "retired" | "proposed";

export interface Priority {
  rowId?: string;
  id: string;
  statement: string;
  /** One paragraph under the title on a tile (issue review 2026-12-02,
   *  issue 1): at most `SHORT_DESCRIPTION_MAX` characters, no line
   *  breaks. "" = none, and the tile is as it was. Notes stays the long,
   *  laid-out text of the overview. */
  shortDescription: string;
  org: OrgRef;
  pillarId: string;
  ownerId: string;
  ownerName: string;
  /** The span's START (2026-10-02; was the one period a priority belonged to). */
  period: string;
  /** Stamped at close from the closing date; "" while it runs. Old closed
   *  rows have none — `effectiveEnd` reads them as ending in their start. */
  toPeriod: string;
  /** Optional: past it while still open = the review flag. */
  plannedEnd: string;
  status: PriorityStatus;
  statusReason: string;
  parentId: string; // "" = originated here
  primaryInitiativeId: string;
  order: number;
  notes: string;
  /** With no primary initiative: the metrics picked from the linked
   *  initiatives as this priority's objectives (issue 8, 2026-11-16). */
  objectives: PriorityObjective[];
  /** An optional span for the charts of its Objectives tab (issue review
   *  2026-12-21, issue 8): set by those who manage the priority, seen by
   *  everyone. Absent = each chart is the standard view. Kept in the one
   *  objectives column as a `{ span }` entry. */
  chartSpan?: ChartSpan;
  /** Metrics defined ON the priority (2026-11-18): its own objectives,
   *  shown ahead of its initiatives'. Stored beside the picks in the one
   *  objectives column; their readings live in the series table at
   *  `OWN_SERIES_BOARD` / `ownSeriesCard`. Absent = none. */
  ownMetrics?: TemplateMetric[];
  /** ONE list of measures (report 20, 2026-11-27): what the tile shows
   *  and what the Objectives tab lists, in order — the priority's own
   *  metrics and references to its initiatives' metrics, never copies.
   *  UNDEFINED = this priority has not been converted yet and still
   *  reads by the three-source rule (`objectiveValues`); the column
   *  carries a `{ list: 1 }` entry once it has. `ownMetrics` keeps the
   *  definitions of the own entries; `objectives` mirrors the references. */
  measures?: Measure[];
  /** The sub-pillars it sat under in EARLIER years (issue 4, 2026-11-16);
   *  `pillarId` stays its current home. Oldest first. */
  placements: PriorityPlacement[];
}

/** A priority's short description holds this many characters and no
 *  more (Ben, issue review 2026-12-02 Q10) — the column's own length. */
export const SHORT_DESCRIPTION_MAX = 300;

/** A short description is ONE paragraph (Ben's walk, 2026-12-06): every
 *  run of line breaks becomes a single space, and the text is cut at the
 *  limit. Not trimmed — it runs on each keystroke, and a trailing space
 *  is the person mid-sentence; the save trims. */
export function oneParagraph(raw: string, max = SHORT_DESCRIPTION_MAX): string {
  return (raw ?? "").replace(/[ \t]*[\r\n\u2028\u2029]+[ \t]*/g, " ").slice(0, max);
}

/** The count in the box's label line: "42/300". */
export function shortDescriptionCount(value: string, max = SHORT_DESCRIPTION_MAX): string {
  return `${Math.min(value.length, max)}/${max}`;
}

/** One entry of a priority's measures: its own metric (by key), or a
 *  reference to a metric of an initiative under it. */
export type Measure = { own: string } | PriorityObjective;
export const isOwnMeasure = (m: Measure): m is { own: string } => typeof (m as { own?: unknown }).own === "string";

/** A priority holds at most FOUR measures, own and referenced together
 *  (Ben's rule on R5's walk — the list IS what is featured); the tile
 *  and the executive summary show four, then "+n" for a priority
 *  carried in with more. */
export const MEASURE_CAP = 4;

/** One picked objective: a metric of a linked initiative. */
export interface PriorityObjective {
  initiativeId: string;
  metricKey: string;
}

/** "Up to and including `to`, it sat under `pillarId`." */
export interface PriorityPlacement {
  pillarId: string;
  to: string;
}

export function parseObjectives(raw: unknown): PriorityObjective[] {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: PriorityObjective[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    if (typeof o.initiativeId !== "string" || typeof o.metricKey !== "string" || o.initiativeId === "" || o.metricKey === "") continue;
    if (out.some((y) => y.initiativeId === o.initiativeId && y.metricKey === o.metricKey)) continue;
    out.push({ initiativeId: o.initiativeId, metricKey: o.metricKey });
  }
  return out;
}

/** How many metrics a priority may carry of its own — the objectives
 *  column holds them all, with the picks, in one 4,000-character note. */
export const OWN_METRIC_CAP = 8;
/** The longest the objectives column may be written. */
export const OBJECTIVES_JSON_MAX = 3900;

/** The metrics defined on the priority itself: the `{ own: … }` entries
 *  of the objectives column. A build older than 2026-11-18 reads only
 *  the picks and drops these when it saves — lock older builds. */
export function parseOwnMetrics(raw: unknown): TemplateMetric[] {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: TemplateMetric[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const m = (x as Record<string, unknown>).own as Record<string, unknown> | undefined;
    if (!m || typeof m !== "object" || typeof m.key !== "string" || m.key === "" || typeof m.name !== "string" || m.name === "") continue;
    if (out.some((y) => y.key === m.key)) continue;
    const tracking = m.tracking === "goodbad" || m.tracking === "picklist" ? m.tracking : "value";
    out.push({
      ...(m as unknown as TemplateMetric),
      unit: typeof m.unit === "string" ? m.unit : "",
      target: typeof m.target === "number" ? m.target : null,
      goodDirection: m.goodDirection === "down" || m.goodDirection === "range" ? m.goodDirection : "up",
      tracking,
      kind: m.driverId ? "driver" : "own",
    });
    if (out.length >= OWN_METRIC_CAP) break;
  }
  // every own metric shows: none is "the starred one"
  for (const m of out) delete m.primary;
  return out;
}

/** A converted priority's measures, in order, from the objectives
 *  column — null when the column carries no `{ list: 1 }` entry (the
 *  priority still reads by the three-source rule). Entries the column
 *  holds that the order does not name are appended, so nothing typed is
 *  ever lost to a bad write. */
export function parseMeasures(raw: unknown): Measure[] | null {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return null;
    }
  }
  if (!Array.isArray(v) || !v.some((x) => x && typeof x === "object" && (x as Record<string, unknown>).list === 1)) return null;
  const own = new Set(parseOwnMetrics(v).map((m) => m.key));
  const out: Measure[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const m = o.own as Record<string, unknown> | undefined;
    if (m && typeof m === "object" && typeof m.key === "string" && own.has(m.key)) {
      if (!out.some((y) => isOwnMeasure(y) && y.own === m.key)) out.push({ own: m.key });
    } else if (typeof o.initiativeId === "string" && typeof o.metricKey === "string" && o.initiativeId !== "" && o.metricKey !== "") {
      if (!out.some((y) => !isOwnMeasure(y) && y.initiativeId === o.initiativeId && y.metricKey === o.metricKey)) out.push({ initiativeId: o.initiativeId, metricKey: o.metricKey });
    }
  }
  return out;
}

/** The objectives column as written. A converted priority: the list
 *  mark, then its measures IN ORDER (an own entry carries its
 *  definition). Otherwise, as before: the priority's own metrics first,
 *  then the picks. "" when it has nothing and is not converted. A build
 *  older than 2026-11-27 reads the entries, drops the mark when it
 *  saves, and the priority is back on the old rule — lock older builds. */
export function objectivesJson(p: Pick<Priority, "objectives" | "ownMetrics" | "measures" | "chartSpan">): string {
  const span: unknown[] = p.chartSpan && (p.chartSpan.from !== "" || p.chartSpan.to !== "") ? [{ span: { from: p.chartSpan.from, to: p.chartSpan.to } }] : [];
  const defs = (p.ownMetrics ?? []).slice(0, OWN_METRIC_CAP).map((m) => {
    const { primary: _starred, ...rest } = m;
    return rest;
  });
  if (p.measures !== undefined) {
    const written = new Set<string>();
    const entries: unknown[] = [{ list: 1 }];
    for (const m of p.measures) {
      if (isOwnMeasure(m)) {
        const def = defs.find((d) => d.key === m.own);
        if (def && !written.has(def.key)) {
          written.add(def.key);
          entries.push({ own: def });
        }
      } else entries.push({ initiativeId: m.initiativeId, metricKey: m.metricKey });
    }
    for (const d of defs) if (!written.has(d.key)) entries.push({ own: d });
    return JSON.stringify([...entries, ...span]);
  }
  const own = defs.map((d) => ({ own: d }));
  return own.length + p.objectives.length + span.length > 0 ? JSON.stringify([...own, ...p.objectives, ...span]) : "";
}

/** A priority's chart span: the `{ span: { from, to } }` entry of the
 *  objectives column, or undefined. A build older than 2026-12-21 reads
 *  the other entries, drops this one when it saves, and the charts are
 *  the standard view again — lock older builds. */
export function parseChartSpan(raw: unknown): ChartSpan | undefined {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return undefined;
    }
  }
  if (!Array.isArray(v)) return undefined;
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const sp = (x as Record<string, unknown>).span as Record<string, unknown> | undefined;
    if (!sp || typeof sp !== "object") continue;
    return chartSpanOf(typeof sp.from === "string" ? sp.from : "", typeof sp.to === "string" ? sp.to : "") ?? undefined;
  }
  return undefined;
}

/** The series table's "board" for a priority's own readings (the value
 *  driver tree uses "vdt" the same way). */
export const OWN_SERIES_BOARD = "priority";

/** …and the "card": `<priorityId>/<metricKey>`, as the Metrics card keys
 *  an initiative's (`<cardId>/<metricKey>`). The column holds 80
 *  characters: a longer pair keeps a readable head and a mark of the key. */
export function ownSeriesCard(priorityId: string, metricKey: string): string {
  const full = `${priorityId}/${metricKey}`;
  if (full.length <= 80) return full;
  return `${full.slice(0, 71)}~${orgMark(metricKey)}`;
}

export function parsePlacements(raw: unknown): PriorityPlacement[] {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: PriorityPlacement[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    if (typeof o.pillarId !== "string" || typeof o.to !== "string" || o.pillarId === "" || o.to === "") continue;
    out.push({ pillarId: o.pillarId, to: o.to });
  }
  return out;
}

// ---- the primary initiative, as it counts now (issues 1 and 8) ---------------

/** What the rule needs to know of an initiative. */
export interface PrimaryCandidate {
  id: string;
  title: string;
  status: string;
  priorities: { priorityId: string }[];
}

/** The priority's primary initiative AS IT COUNTS NOW. The stored id
 *  counts only while that initiative is still linked to the priority and
 *  is active or completed — a completed primary keeps headlining (its
 *  metrics are the result), an archived, unlinked or deleted one does
 *  not (Ben, 2026-11-16: an archived primary kept driving the
 *  priority's key details). "" = none. ONE rule: every reader of the
 *  primary's charter, metrics and commentary asks it. */
export function livePrimaryId(p: Pick<Priority, "id" | "primaryInitiativeId">, initiatives: PrimaryCandidate[]): string {
  if (p.primaryInitiativeId === "") return "";
  const i = initiatives.find((x) => x.id === p.primaryInitiativeId);
  if (!i) return "";
  if (i.status !== "active" && i.status !== "completed") return "";
  return i.priorities.some((l) => l.priorityId === p.id) ? i.id : "";
}

/** A stored primary that no longer counts, and why — the popup says so
 *  and offers to clear it. null = there is none, or it is live. */
export function stalePrimary(p: Pick<Priority, "id" | "primaryInitiativeId">, initiatives: PrimaryCandidate[]): { id: string; title: string; why: "archived" | "unlinked" | "gone" } | null {
  if (p.primaryInitiativeId === "" || livePrimaryId(p, initiatives) !== "") return null;
  const i = initiatives.find((x) => x.id === p.primaryInitiativeId);
  if (!i) return { id: p.primaryInitiativeId, title: "", why: "gone" };
  return { id: i.id, title: i.title, why: i.status !== "active" && i.status !== "completed" ? "archived" : "unlinked" };
}

/** A priority's objectives. With a live primary: its ★ starred metrics
 *  (as always). Without one: the metrics its owner picked from the
 *  linked initiatives, dropping any whose initiative is no longer under
 *  the priority. */
export function objectiveValues<V extends { key: string; starred: boolean }>(
  p: Pick<Priority, "objectives">,
  livePrimary: string,
  valuesOf: (initiativeId: string) => V[],
  linked: (initiativeId: string) => boolean,
  /** The priority's OWN metrics, as values: always first (2026-11-18 —
   *  they add to its initiatives' objectives, they do not replace them). */
  own: V[] = []
): V[] {
  // a converted priority: its ONE list, in its order (report 20). A
  // reference whose metric or initiative has gone is not drawn — the
  // Objectives tab says why.
  const listed = (p as Pick<Priority, "measures">).measures;
  if (listed !== undefined) {
    const out: V[] = [];
    for (const m of listed) {
      const v = isOwnMeasure(m) ? own.find((x) => x.key === m.own) : linked(m.initiativeId) ? valuesOf(m.initiativeId).find((x) => x.key === m.metricKey) : undefined;
      if (v) out.push(v);
    }
    return out;
  }
  if (livePrimary !== "") return [...own, ...valuesOf(livePrimary).filter((v) => v.starred)];
  const out: V[] = [...own];
  for (const o of p.objectives) {
    if (!linked(o.initiativeId)) continue;
    const v = valuesOf(o.initiativeId).find((x) => x.key === o.metricKey);
    if (v) out.push(v);
  }
  return out;
}

export type AssignmentStatus = "proposed" | "accepted" | "rejected" | "onhold" | "completed";

/** priority × receiving org (decision 2). */
export interface PriorityAssignment {
  /** Assignments have no business id — `id` IS the row GUID ("" when new). */
  id: string;
  priorityId: string;
  org: OrgRef;
  status: AssignmentStatus;
  reason: string;
  decidedById: string;
  decidedByName: string;
  decidedAt: string; // ISO or ""
  /** The customised child row this org made from it ("" = adopted as-is). */
  childPriorityId: string;
}

export type PriorityEventKind =
  | "created"
  | "edited"
  | "cascaded"
  | "accepted"
  | "customised"
  | "held"
  | "rejected"
  | "completed"
  | "archived"
  | "retired"
  | "carriedForward"
  | "linked"
  | "unlinked"
  | "reopened"
  | "reordered"
  | "pulled"
  | "dropped"
  | "proposed"
  | "approved"
  | "declined"
  /** a cascade taken back from an org by its sender (report 8, 2026-12-08) */
  | "takenback";

export interface PriorityEvent {
  /** Row GUID ("" when new). */
  id: string;
  priorityId: string;
  kind: PriorityEventKind;
  detail: Record<string, unknown>;
  actorId: string;
  actorName: string;
  at: string;
}

export function isPriorityStatus(v: unknown): v is PriorityStatus {
  return v === "active" || v === "completed" || v === "archived" || v === "retired" || v === "proposed";
}

export function isAssignmentStatus(v: unknown): v is AssignmentStatus {
  return (
    v === "proposed" || v === "accepted" || v === "rejected" || v === "onhold" || v === "completed"
  );
}

// ---- an org's own versions of a priority from above (report 15) ---------------
// Until the issue review of 2026-12-08 the record of a priority at an org
// (the assignment) named ONE customised child, and "adopted as written"
// was read everywhere as "accepted, and no child named". An org may have
// SEVERAL priorities of its own under one parent: linking a second
// overwrote the name, and unlinking the named one deleted the org's whole
// record while another child still sat there. Whether an org has its own
// version is now read from the children themselves, and these two
// functions are the ONE rule every reader asks. `childPriorityId` is
// still written (the latest), and decides nothing.

type VersionLike = Pick<Priority, "org" | "parentId" | "status" | "statusReason">;

/** The org's own priorities made from `parentId`: taken on, so never a
 *  proposal that is still waiting, nor one that was declined. */
export function ownVersions<P extends VersionLike>(parentId: string, org: OrgRef, all: P[]): P[] {
  if (parentId === "") return [];
  const key = orgKey(org);
  return all.filter((x) => x.parentId === parentId && orgKey(x.org) === key && x.status !== "proposed" && !isDeclined(x));
}

/** Does the org hold the priority AS WRITTEN — the parent's own row on
 *  its matrix? It accepted it and has no version of its own; or (Ben,
 *  Q9) it still has work linked straight to the parent (`straight`). */
export function holdsAsWritten(a: Pick<PriorityAssignment, "priorityId" | "org" | "status">, all: VersionLike[], straight = false): boolean {
  return a.status === "accepted" && (straight || ownVersions(a.priorityId, a.org, all).length === 0);
}

/**
 * What an org's matrix shows in a column: its OWN priorities plus the
 * parent-org priorities it holds AS WRITTEN (`holdsAsWritten`) —
 * decision 2. Customised ones are the org's own child rows and come
 * through the first set. Sorted by order then statement.
 * `straight`: does the org still have initiatives linked straight to
 * that parent? (Q9: then the parent shows as written beside the org's
 * own version.)
 */
export function prioritiesForOrg(
  org: OrgRef,
  all: Priority[],
  assignments: PriorityAssignment[],
  straight?: (parentId: string, org: OrgRef) => boolean
): { own: Priority[]; adopted: Priority[] } {
  const key = orgKey(org);
  const own = all.filter((p) => orgKey(p.org) === key);
  const adoptedIds = new Set(
    assignments
      .filter((a) => orgKey(a.org) === key && holdsAsWritten(a, all, straight ? straight(a.priorityId, org) : false))
      .map((a) => a.priorityId)
  );
  const adopted = all.filter((p) => adoptedIds.has(p.id));
  const byOrder = (a: Priority, b: Priority) =>
    a.order - b.order || a.statement.localeCompare(b.statement);
  return { own: own.sort(byOrder), adopted: adopted.sort(byOrder) };
}

/** Assignments awaiting this org's decision — the toolbar chip's count. */
export function pendingCascades(org: OrgRef, assignments: PriorityAssignment[]): PriorityAssignment[] {
  const key = orgKey(org);
  return assignments.filter((a) => orgKey(a.org) === key && a.status === "proposed");
}

/** Lineage summary for a priority card: what came in, what went out. */
export interface LineageSummary {
  /** The parent's org (received/adopted from), or null. */
  from: OrgRef | null;
  sent: number;
  accepted: number;
  pending: number;
  declined: number;
  held: number;
}

export function lineageFor(
  p: Priority,
  all: Priority[],
  assignments: PriorityAssignment[]
): LineageSummary {
  const parent = p.parentId !== "" ? all.find((x) => x.id === p.parentId) : undefined;
  const mine = assignments.filter((a) => a.priorityId === p.id);
  return {
    from: parent ? parent.org : null,
    sent: mine.length,
    accepted: mine.filter((a) => a.status === "accepted" || a.status === "completed").length,
    pending: mine.filter((a) => a.status === "proposed").length,
    declined: mine.filter((a) => a.status === "rejected").length,
    held: mine.filter((a) => a.status === "onhold").length,
  };
}

/** Every priority beneath `p` in the cascade (children of children…). */
export function descendantPriorities(p: Priority, all: Priority[]): Priority[] {
  const out: Priority[] = [];
  const walk = (id: string) => {
    for (const c of all) {
      if (c.parentId === id) {
        out.push(c);
        walk(c.id);
      }
    }
  };
  walk(p.id);
  return out;
}

/** The descendants that COUNT toward a priority's tallies, objectives
 *  and actions: a proposed priority, and everything under it, does not —
 *  it is not on the board yet (issue 13). */
export function countedDescendants(p: Priority, all: Priority[]): Priority[] {
  const out: Priority[] = [];
  const walk = (id: string) => {
    for (const c of all) {
      if (c.parentId !== id || c.status === "proposed") continue;
      out.push(c);
      walk(c.id);
    }
  };
  walk(p.id);
  return out;
}

// ---- a metric's light --------------------------------------------------------
// The R/A/G tallies, the strict / ratio roll-up and `initiativeRag` lived
// here until 2026-11-17. An initiative's and a priority's status is now
// ONE rule in improvement/status.ts (on track / flagged / off track).
// `Rag` stays for what is still a light: a metric's reading.

export type Rag = "green" | "amber" | "red" | "grey";

// ---- periods (decision 10) --------------------------------------------------

/** Calendar year is the ONLY period (Ben, 2026-11-24: "simplify to just
 *  calendar year as the only option"). Financial years and custom
 *  labels are gone, with the start month, the prefix and the label
 *  list. The type stays so no caller's signature moved; it carries
 *  nothing to choose. A label is the year, "2026". Older labels with a
 *  prefix or two digits ("FY26") are still READ by their digits. */
export interface PeriodSettings {
  mode: "calendar";
}

export interface PrioritySettings {
  /** The status rule's settings (2026-11-17) — the recency window and the
   *  three state colours. Replaces the ratio roll-up's percentage. */
  status: StatusSettings;
  period: PeriodSettings;
}

export const DEFAULT_PRIORITY_SETTINGS: PrioritySettings = {
  status: DEFAULT_STATUS_SETTINGS,
  period: { mode: "calendar" },
};

export function parsePrioritySettings(raw: string | null | undefined): PrioritySettings {
  const d = DEFAULT_PRIORITY_SETTINGS;
  const t = (raw ?? "").trim();
  if (t === "") return { status: parseStatusSettings(undefined), period: { ...d.period } };
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    // whatever mode an older build stored is read as calendar
    return { status: parseStatusSettings(o.status), period: { ...d.period } };
  } catch {
    return { status: parseStatusSettings(undefined), period: { ...d.period } };
  }
}

export function serializePrioritySettings(s: PrioritySettings): string {
  return JSON.stringify(s);
}

/** A label's year: its digits, two of them read as 20xx. NaN for none. */
function yearOf(period: string): number {
  const digits = period.replace(/\D/g, "");
  if (digits === "") return Number.NaN;
  const n = Number(digits);
  return digits.length <= 2 ? 2000 + n : n;
}

/** Step a label's own number, keeping its shape ("2026" → "2027", and an
 *  older "FY26" → "FY27"). "" for a label with no number. */
function stepLabel(period: string, by: number): string {
  const m = /\d+/.exec(period);
  if (m === null) return "";
  const n = Number(m[0]) + by;
  if (n < 0) return "";
  const width = m[0].length;
  return period.slice(0, m.index) + String(n).padStart(width, "0").slice(-width) + period.slice(m.index + width);
}

/** The period label for a date: its calendar year, "2026". */
export function periodFor(_settings: PeriodSettings, dateIso: string): string {
  const y = Number(dateIso.slice(0, 4));
  return Number.isFinite(y) && y > 0 && /^\d{4}/.test(dateIso) ? String(y) : "";
}

/** The label after `period`. */
export function nextPeriod(_settings: PeriodSettings, period: string): string {
  return stepLabel(period, 1);
}

/** The label before `period`. */
export function prevPeriod(_settings: PeriodSettings, period: string): string {
  const y = yearOf(period);
  if (Number.isNaN(y) || y <= 0) return "";
  return stepLabel(period, -1);
}

/** The inclusive yyyy-mm-dd window a period spans: January to December
 *  of its year. null for a label with no year. */
export function periodWindow(_settings: PeriodSettings, period: string): { from: string; to: string } | null {
  const year = yearOf(period);
  if (Number.isNaN(year)) return null;
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

// ---- spans (2026-10-02) ---------------------------------------------------------
// A priority runs from a START period to an END; the year picker is a lens
// over what was live in that year, not a container. Pillars carry the same
// two fields. "" at either end = open. Nothing is copied at a boundary.

/** Compare two period labels by their year (a label with no year falls
 *  back to text order). */
export function comparePeriods(_settings: PeriodSettings, a: string, b: string): number {
  const ya = yearOf(a);
  const yb = yearOf(b);
  if (Number.isNaN(ya) || Number.isNaN(yb)) return a.localeCompare(b);
  return ya - yb;
}

/** The period something ended in: its stamped end, else — for a row closed
 *  before ends were stamped — the period it started in. "" = still open. */
export function effectiveEnd(x: { status: string; period: string; toPeriod: string }): string {
  if (x.toPeriod !== "") return x.toPeriod;
  // a proposal has not ended: it has not begun
  return x.status === "active" || x.status === "proposed" ? "" : x.period;
}

/** Live in `year`: started by then (or no start) and not ended before it. */
export function spanLiveIn(settings: PeriodSettings, span: { start: string; end: string }, year: string): boolean {
  if (year === "") return true;
  if (span.start !== "" && comparePeriods(settings, span.start, year) > 0) return false;
  if (span.end !== "" && comparePeriods(settings, span.end, year) < 0) return false;
  return true;
}

export function priorityLiveIn(settings: PeriodSettings, p: Priority, year: string): boolean {
  return spanLiveIn(settings, { start: p.period, end: effectiveEnd(p) }, year);
}

export function pillarLiveIn(settings: PeriodSettings, pillar: Pillar, year: string): boolean {
  return pillar.active && spanLiveIn(settings, { start: pillar.fromPeriod, end: pillar.toPeriod }, year);
}

/** The pillars in force in `year` — what the chips and columns are built
 *  from. A sub-pillar also needs its pillar live (a retired pillar takes
 *  its columns with it, as `objectiveColumns` already assumes). */
export function pillarsLiveIn(settings: PeriodSettings, pillars: Pillar[], year: string): Pillar[] {
  const live = pillars.filter((p) => pillarLiveIn(settings, p, year));
  const tops = new Set(live.filter((p) => p.level === 1).map((p) => p.id));
  return live.filter((p) => p.level === 1 || p.parentId === "" || tops.has(p.parentId));
}

// ---- a year not yet begun (issue review 2026-12-13, report 3) ----------------
// The year in view used to be compared only with itself: a priority still
// open was shown in every later year, and from next year it was called
// "past its planned end" although that end had not come. The rules below
// take TODAY's year as well. Three questions, kept apart:
//   endsBefore  its planned end is before the year in view — "Extend to
//               <year>" is offered
//   reviewDue   …and that year has begun: it stays in its column, flagged
//   plannedOut  …and that year has NOT begun: it is out of the columns,
//               in the band "Planned to end before <year>"
// A planned end still never closes a priority (2026-10-02): when a year
// begins, whatever is in its band and still open is back in its column,
// flagged. A priority with no planned end is in every later year.

/** Has `year` begun, as seen from `current` (today's year)? A label with
 *  no year, or no `current`, counts as begun — the older behaviour. */
export function yearBegun(settings: PeriodSettings, year: string, current: string): boolean {
  if (year === "" || current === "") return true;
  return comparePeriods(settings, year, current) <= 0;
}

/** Open, with a planned end before `year`. */
export function endsBefore(settings: PeriodSettings, p: Pick<Priority, "status" | "plannedEnd">, year: string): boolean {
  if (p.status !== "active" || p.plannedEnd === "" || year === "") return false;
  return comparePeriods(settings, p.plannedEnd, year) < 0;
}

/** Still open past its planned end, as seen from a year that HAS begun —
 *  the review flag that replaces the yearly carry-forward. */
export function reviewDue(settings: PeriodSettings, p: Pick<Priority, "status" | "plannedEnd">, year: string, current: string): boolean {
  return endsBefore(settings, p, year) && yearBegun(settings, year, current);
}

/** Planned to end before a year that has NOT begun: not in that year's
 *  columns until it is extended into it. */
export function plannedOut(settings: PeriodSettings, p: Pick<Priority, "status" | "plannedEnd">, year: string, current: string): boolean {
  return endsBefore(settings, p, year) && !yearBegun(settings, year, current);
}

/** How many years past the current one a list of years offers (issue
 *  review 2026-12-13, report 7; Ben: "we plan up to 10 years ahead"). A
 *  later year used to appear only once something already ran to it —
 *  and nothing could, since Start period and Planned end drew on the
 *  same list. */
export const YEARS_AHEAD = 10;

/** How many years BEFORE the current one a chooser offers when the data
 *  holds nothing that early (Ben, 2026-12-14, in the tranche 2 test
 *  walk): work that began last year must be recordable as such. Looking
 *  back, the list used to offer only years that already held something —
 *  a new initiative could not start before this year at all. */
export const YEARS_BACK = 1;

/** Every period a list of years offers: from the earlier of `back`
 *  periods before the current one and the earliest start in the data, to
 *  the later of `ahead` periods past it and the latest end or planned
 *  end, stepping through the years. A CHOOSER takes the defaults
 *  (YEARS_BACK, YEARS_AHEAD); a FILTER over what exists passes 1 and 0
 *  (this year and next, plus what the data holds). */
export function periodsOnOffer(
  settings: PeriodSettings,
  current: string,
  spans: { start: string; end: string; planned?: string }[],
  ahead: number = YEARS_AHEAD,
  back: number = YEARS_BACK
): string[] {
  const seen = new Set<string>();
  for (const sp of spans) for (const l of [sp.start, sp.end, sp.planned ?? ""]) if (l !== "") seen.add(l);
  if (current !== "") seen.add(current);
  let early = current;
  for (let n = 0; n < back && early !== ""; n++) early = prevPeriod(settings, early);
  if (early !== "") seen.add(early);
  let far = current;
  for (let n = 0; n < Math.max(1, ahead) && far !== ""; n++) far = nextPeriod(settings, far);
  const next = far;
  if (next !== "") seen.add(next);
  const cmp = (a: string, b: string) => comparePeriods(settings, a, b);
  const sorted = [...seen].sort(cmp);
  if (sorted.length === 0) return [];
  const out: string[] = [];
  let cur = sorted[0];
  const last = sorted[sorted.length - 1];
  for (let n = 0; n < 40 && cur !== ""; n++) {
    out.push(cur);
    if (cmp(cur, last) >= 0) break;
    cur = nextPeriod(settings, cur);
  }
  for (const l of sorted) if (!out.includes(l)) out.push(l);
  return out.sort(cmp);
}

// ---- re-parenting (2026-10-02) -------------------------------------------------------
// A priority set at a junior org that turns out to serve a senior one gets
// linked after the fact. The parent must sit above the child's org or
// beside it (a peer), be active, and not already hang beneath the child.

export function canBeParent(child: Priority, candidate: Priority, all: Priority[]): boolean {
  if (candidate.id === child.id || candidate.status !== "active") return false;
  if (sameOrg(candidate.org, child.org)) return false;
  const above = isDescendant(child.org, candidate.org);
  const pc = orgParent(child.org);
  const pp = orgParent(candidate.org);
  const peer = pc !== null && pp !== null && sameOrg(pc, pp);
  if (!above && !peer) return false;
  return !descendantPriorities(child, all).some((d) => d.id === candidate.id);
}

export function parentCandidates(child: Priority, all: Priority[]): Priority[] {
  return all.filter((c) => canBeParent(child, c, all));
}

// ---- permissions (decision 7) ---------------------------------------------

export interface OwnerRef {
  whoId: string;
  who: string;
}

/** Owners per org key ("company|site|department|area"), site + department
 *  levels only (areas are managed by their department's owners). */
export type OrgOwnersMap = Record<string, OwnerRef[]>;

export interface Viewer {
  whoId: string;
  role: "user" | "siteadmin" | "superadmin";
  site: string;
  /** The viewer's manager in the directory ("" = none / unknown): a
   *  direct report of an org's owner manages that org too (issue round
   *  2026-11-06, #2). A failed lookup leaves it "" — owner-only rights. */
  managerId?: string;
}

/** The org node whose owners govern `org`: itself for site/department,
 *  the department for an area, the company for the company. */
export function governingOrg(org: OrgRef): OrgRef {
  return orgLevel(org) === "area" ? { ...org, area: "" } : org;
}

/**
 * Can this viewer create/edit priorities, accept cascades, set the
 * vision and hang initiatives under priorities for `org`? Superadmins:
 * yes. Siteadmins: anything in their site. Otherwise: an owner of the
 * governing node or of any node above it (a site owner governs its
 * departments) — or a DIRECT REPORT of such an owner (Ben, 2026-11-06:
 * "the owner of an organisation level, and their direct reports").
 */
export function canManageOrg(viewer: Viewer, org: OrgRef, owners: OrgOwnersMap): boolean {
  if (viewer.role === "superadmin") return true;
  if (viewer.role === "siteadmin" && org.site !== "" && org.site === viewer.site) return true;
  const manager = viewer.managerId ?? "";
  let node: OrgRef | null = governingOrg(org);
  while (node) {
    const list = owners[orgKey(node)] ?? [];
    if (list.some((o) => o.whoId !== "" && (o.whoId === viewer.whoId || o.whoId === manager))) return true;
    node = orgParent(node);
  }
  return false;
}

/**
 * May this viewer ACCEPT what lands on an org's board (issue 13,
 * 2026-11-16)? `canManageOrg` without its direct-report clause: a super
 * admin, the site's own admin, or an owner of the governing node or any
 * node above it. An owner's direct reports still manage the org's
 * accepted priorities; what they ADD or PULL waits for one of these.
 */
export function canApproveAt(viewer: Viewer, org: OrgRef, owners: OrgOwnersMap): boolean {
  if (viewer.role === "superadmin") return true;
  if (viewer.role === "siteadmin" && org.site !== "" && org.site === viewer.site) return true;
  let node: OrgRef | null = governingOrg(org);
  while (node) {
    const list = owners[orgKey(node)] ?? [];
    if (list.some((o) => o.whoId !== "" && o.whoId === viewer.whoId)) return true;
    node = orgParent(node);
  }
  return false;
}

/** A pull from above made by someone who may not approve: the assignment
 *  waits as "proposed" and names who pulled it. A cascade SENT from above
 *  is "proposed" too, with nobody named — that one any manager accepts. */
export function isPulledProposal(a: Pick<PriorityAssignment, "status" | "decidedById">): boolean {
  return a.status === "proposed" && a.decidedById !== "";
}

/** What an accepted priority has spread to below — said in the question
 *  before it is moved back to proposed (Ben, 2026-11-16): the orgs that
 *  adopted it as-is (it leaves their boards while proposed), the
 *  customised copies made from it (they stay — each is that org's own),
 *  and the cascades still waiting on an org's decision. */
export function spreadOf(
  p: Pick<Priority, "id">,
  priorities: Pick<Priority, "org" | "parentId" | "status" | "statusReason">[],
  assignments: Pick<PriorityAssignment, "priorityId" | "org" | "status">[]
): { adopted: number; customised: number; waiting: number } {
  const mine = assignments.filter((a) => a.priorityId === p.id);
  return {
    adopted: mine.filter((a) => holdsAsWritten(a, priorities)).length,
    customised: priorities.filter((x) => x.parentId === p.id).length,
    waiting: mine.filter((a) => a.status === "proposed" || a.status === "onhold").length,
  };
}

/** How a declined proposal is kept: archived, with the reason marked. */
export const DECLINED_PREFIX = "Declined — ";
export function isDeclined(p: Pick<Priority, "status" | "statusReason">): boolean {
  return p.status === "archived" && p.statusReason.startsWith(DECLINED_PREFIX);
}

/**
 * May this viewer link an initiative to priority `p`? Only to a priority
 * at an org they manage, or one ADOPTED as-is at an org they manage (the
 * parent's row shown there). Upward linking ended 2026-11-06 — a priority
 * from above is pulled to the org first (issue round 2026-11-06, #2).
 * The ONE rule: the overlay's Add initiative, the form's picker and the
 * store's write all ask it.
 */
export function canLinkInitiative(
  viewer: Viewer,
  p: { id: string; org: OrgRef },
  owners: OrgOwnersMap,
  assignments: PriorityAssignment[],
  /** Every priority: whether an org holds `p` as written is read from
   *  its own versions of it (report 15, 2026-12-08). */
  all: Pick<Priority, "org" | "parentId" | "status" | "statusReason">[] = []
): boolean {
  if (canManageOrg(viewer, p.org, owners)) return true;
  return assignments.some((a) => a.priorityId === p.id && holdsAsWritten(a, all) && canManageOrg(viewer, a.org, owners));
}

/** The links an edit ADDS that the rule refuses — links already on the
 *  initiative stay whatever the rule says (Ben, 2026-11-06: keep the
 *  existing upward links, block new ones). */
export function refusedNewLinks(before: string[], after: string[], may: (priorityId: string) => boolean): string[] {
  const had = new Set(before);
  return [...new Set(after)].filter((id) => !had.has(id) && !may(id));
}

/**
 * What an org may PULL from above (issue round 2026-11-06, #2): active
 * priorities at an org strictly above it (not peers), nearest org first.
 * Left out: one it already holds AS WRITTEN, one that is waiting on it
 * or that it put on hold, and one it completed. A priority it has
 * ALREADY customised stays on offer (report 15, issue review 2026-12-08:
 * a second version of its own could not be made by this road) —
 * `versionsHere` says how many it has.
 */
export function pullCandidates(org: OrgRef, all: Priority[], assignments: PriorityAssignment[]): Priority[] {
  const key = orgKey(org);
  const have = new Set<string>();
  for (const a of assignments) {
    if (orgKey(a.org) !== key) continue;
    if (a.status === "proposed" || a.status === "onhold" || a.status === "completed" || holdsAsWritten(a, all)) have.add(a.priorityId);
  }
  const depth = (o: OrgRef) => LEVEL_DEPTH[orgLevel(o)];
  return all
    .filter((p) => p.status === "active" && isDescendant(org, p.org) && !have.has(p.id))
    .sort((a, b) => depth(b.org) - depth(a.org) || a.order - b.order || a.statement.localeCompare(b.statement));
}

/** How many versions of its own the org already has under `p` — the
 *  pull list marks such a parent "1 here already". */
export function versionsHere(p: Pick<Priority, "id">, org: OrgRef, all: VersionLike[]): number {
  return ownVersions(p.id, org, all).length;
}

/**
 * Unlinking `child` from its parent (or deleting it): what becomes of
 * the org's record of that parent? While the org has ANOTHER version of
 * its own under it the record stays, pointing at one of them; with none
 * left it goes, as it always did. (Report 15: it used to go whenever the
 * child it named was unlinked, whatever else the org had.)
 */
export function recordAfterUnlink(
  child: Pick<Priority, "id" | "org" | "parentId">,
  all: (VersionLike & Pick<Priority, "id">)[]
): { keep: false } | { keep: true; pointAt: string } {
  const rest = ownVersions(child.parentId, child.org, all).filter((x) => x.id !== child.id);
  return rest.length > 0 ? { keep: true, pointAt: rest[0].id } : { keep: false };
}

export function canEditPillars(viewer: Viewer): boolean {
  return viewer.role === "superadmin";
}

// ---- the matrix (screen-shaped, still pure) ---------------------------------

// ---- pillars per year (issue 4, 2026-11-16) ------------------------------------

/** Every version of a pillar: the rows linked to `id` through
 *  `succeedsId`, in either direction, itself included. */
export function pillarVersions(id: string, pillars: Pillar[]): Pillar[] {
  const byId = new Map(pillars.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const out: Pillar[] = [];
  const visit = (pid: string) => {
    if (pid === "" || seen.has(pid)) return;
    seen.add(pid);
    const p = byId.get(pid);
    if (!p) return;
    out.push(p);
    for (const before of followsOf(p)) visit(before);
    for (const q of pillars) if (followsOf(q).includes(pid)) visit(q.id);
  };
  visit(id);
  return out;
}

/** The sub-pillar a priority's OWN history puts it under in `year`: an
 *  earlier home recorded in `placements` ("up to and including `to` it
 *  sat under X") for the years it covers, otherwise its current home. */
export function placedIn(settings: PeriodSettings, p: Pick<Priority, "pillarId" | "placements">, year: string): string {
  if (year === "") return p.pillarId;
  const earlier = [...p.placements].sort((a, b) => comparePeriods(settings, a.to, b.to));
  for (const pl of earlier) if (comparePeriods(settings, year, pl.to) <= 0) return pl.pillarId;
  return p.pillarId;
}

/** The sub-pillar a priority sits under AS OF `year`.
 *  1. Its own history (`placedIn`).
 *  2. The pillar's history: when that row is not in force in the year,
 *     the version of it that is (a pillar renamed from a year is two
 *     rows; the priority follows whichever was live).
 *  The stored id is returned when no version is live — the caller's
 *  "unplaced" note then says so, and nothing silently disappears. */
export function pillarIdIn(settings: PeriodSettings, p: Pick<Priority, "pillarId" | "placements">, year: string, pillars: Pillar[]): string {
  const id = placedIn(settings, p, year);
  const own = pillars.find((x) => x.id === id);
  if (!own || year === "") return id;
  // "in force" means A COLUMN in the year — its own years AND its
  // pillar's (issue review 2026-12-13, report 3b). Asking only about its
  // own years left a sub-pillar that was never ended, under a pillar
  // that was, looking in force: its priorities went to Unplaced although
  // a follower was there to take them.
  const inForce = new Set(pillarsLiveIn(settings, pillars, year).map((x) => x.id));
  if (inForce.has(id)) return id;
  const live = pillarVersions(id, pillars).find((v) => inForce.has(v.id));
  return live ? live.id : id;
}

/** Move a priority to `toPillarId` FROM `year`: that year and every later
 *  one sit under the new sub-pillar; the years before keep the home they
 *  had. With no earlier year to keep it is a plain change of home. */
export function moveFrom(
  settings: PeriodSettings,
  p: Pick<Priority, "pillarId" | "placements">,
  year: string,
  toPillarId: string
): { pillarId: string; placements: PriorityPlacement[] } {
  const before = prevPeriod(settings, year);
  if (before === "") return { pillarId: toPillarId, placements: [] };
  const home = placedIn(settings, p, before);
  // what was recorded for the years before `before` stands; anything for
  // `year` onward is replaced by the new home
  const kept = p.placements.filter((pl) => comparePeriods(settings, pl.to, before) < 0).sort((a, b) => comparePeriods(settings, a.to, b.to));
  return { pillarId: toPillarId, placements: home === toPillarId ? kept : [...kept, { pillarId: home, to: before }] };
}

/** How many priorities sit under a pillar row in ANY year — its current
 *  home or an earlier one. A row that is referenced is ended, not deleted. */
export function pillarUse(pillarId: string, priorities: Pick<Priority, "pillarId" | "placements">[]): number {
  return priorities.filter((p) => p.pillarId === pillarId || p.placements.some((pl) => pl.pillarId === pillarId)).length;
}

/** Was this priority live in `year` as the year saw it — whatever has
 *  happened to it since? A past year is a record: a priority completed
 *  later still belongs on it. Proposals and declined proposals never. */
export function liveThen(settings: PeriodSettings, p: Priority, year: string): boolean {
  if (p.status === "proposed" || isDeclined(p)) return false;
  return priorityLiveIn(settings, p, year);
}

/** Priorities of an org's matrix grouped under each sub-pillar column;
 *  a priority whose pillar is not a shown column goes to `unplaced`
 *  (retired pillar / no pillar) so nothing silently disappears.
 *  `pillarOf` says which sub-pillar a priority sits under in the year
 *  being viewed (`pillarIdIn`); absent, its current home. */
export function groupByColumn(
  columns: Pillar[],
  priorities: Priority[],
  pillarOf: (p: Priority) => string = (p) => p.pillarId
): { byColumn: Map<string, Priority[]>; unplaced: Priority[] } {
  const byColumn = new Map<string, Priority[]>(columns.map((c) => [c.id, []]));
  const unplaced: Priority[] = [];
  for (const p of priorities) {
    const list = byColumn.get(pillarOf(p));
    if (list) list.push(p);
    else unplaced.push(p);
  }
  return { byColumn, unplaced };
}

export type Density = "comfortable" | "compact" | "scroll";

/** Design spec §14: ≤4 columns comfortable, 5–6 compact, 7+ scroll. */
export function densityFor(columns: number): Density {
  if (columns <= 4) return "comfortable";
  if (columns <= 6) return "compact";
  return "scroll";
}

/** The site palette KEY a RAG state paints with (defaults: good / atrisk
 *  / issue / neutral). Palettes are site-configured; never a hex here. */
export function ragPaletteKey(rag: Rag): string {
  switch (rag) {
    case "green":
      return "good";
    case "amber":
      return "atrisk";
    case "red":
      return "issue";
    default:
      return "neutral";
  }
}

/** Lineage glyph line copy (design spec §3): "↑ Pacific" · "↓ 3 areas" ·
 *  "↓ 2 areas · 1 pending" · "↓ 3 areas · 1 declined". */
export function lineageWords(l: LineageSummary, unit = "org"): string[] {
  const out: string[] = [];
  if (l.from) out.push(`↑ ${orgName(l.from)}`);
  if (l.sent > 0) {
    const noun = l.sent === 1 ? unit : `${unit}s`;
    let s = `↓ ${l.sent} ${noun}`;
    const tails: string[] = [];
    if (l.pending > 0) tails.push(`${l.pending} pending`);
    if (l.declined > 0) tails.push(`${l.declined} declined`);
    if (l.held > 0) tails.push(`${l.held} on hold`);
    if (tails.length > 0) s += ` · ${tails.join(" · ")}`;
    out.push(s);
  }
  return out;
}

// ---- lifecycle (P2) ----------------------------------------------------------------

/** "Why is this closing?" — the design's fixed picklist (§10). "Carried to
 *  next period" left with the carry-forward copies (2026-10-02): a
 *  priority now spans years instead. */
export const CLOSE_REASONS = ["Achieved", "Superseded", "No longer relevant"] as const;
export type CloseReason = (typeof CLOSE_REASONS)[number];

/** Children still active under a parent that has closed — the ones the
 *  "parent completed" prompt is for (§10). */
export function parentClosed(p: Priority, all: Priority[]): Priority | null {
  if (p.parentId === "" || p.status !== "active") return null;
  const parent = all.find((x) => x.id === p.parentId);
  // a proposed parent is not a closed one
  return parent && parent.status !== "active" && parent.status !== "proposed" ? parent : null;
}

/** Sender's-view flags for a priority: who declined or parked it, with
 *  their reason (§10 copy). */
export function senderFlags(
  p: Priority,
  assignments: PriorityAssignment[]
): { kind: "declined" | "parked"; org: OrgRef; reason: string }[] {
  return assignments
    .filter((a) => a.priorityId === p.id && (a.status === "rejected" || a.status === "onhold"))
    .map((a) => ({ kind: a.status === "rejected" ? ("declined" as const) : ("parked" as const), org: a.org, reason: a.reason }));
}

/** Everything waiting on an org's decision: proposed first, then parked. */
export function reviewQueue(org: OrgRef, assignments: PriorityAssignment[]): PriorityAssignment[] {
  const key = orgKey(org);
  const mine = assignments.filter((a) => orgKey(a.org) === key);
  return [...mine.filter((a) => a.status === "proposed"), ...mine.filter((a) => a.status === "onhold")];
}

// ---- a priority's sub-pillar, asked year by year (2026-11-18) ---------------------
// The priority form asks for the sub-pillar of the START year, and again
// only for a later year in which that choice cannot carry: its sub-pillar
// ended and no one sub-pillar follows it. A year where the same row is
// still in force, or exactly one row that follows it is, asks nothing.
// (The form used to offer one sub-pillar from the year in view and never
// looked at the years the priority runs through: one that ran into a
// year without its sub-pillar dropped out of its column, unannounced.)

/** One row of the form's sub-pillar block. */
export interface SubPillarRow {
  /** The row decides the sub-pillar FROM this year on. */
  year: string;
  /** The choice; "" = still to choose. */
  pillarId: string;
  /** That year's sub-pillars. */
  options: Pillar[];
  /** Asked because the earlier choice cannot carry into this year — as
   *  against the start year's row, or a move the person chose to make. */
  forced: boolean;
}

/** The latest year in which the set of pillars CHANGES: one starts, or
 *  the year after one ends. "" = none ever does. The form looks no
 *  further ahead than this — the years beyond are as the last one. */
export function lastSetUpYear(settings: PeriodSettings, pillars: Pillar[]): string {
  let last = "";
  const consider = (y: string) => {
    if (y !== "" && (last === "" || comparePeriods(settings, y, last) > 0)) last = y;
  };
  for (const p of pillars) {
    consider(p.fromPeriod);
    if (p.toPeriod !== "") consider(nextPeriod(settings, p.toPeriod));
  }
  return last;
}

/** The sub-pillars in force in `year`, in column order. */
function liveSubPillars(settings: PeriodSettings, pillars: Pillar[], year: string): Pillar[] {
  return objectiveColumns(pillarsLiveIn(settings, pillars, year), null);
}

/**
 * The rows the form shows, given what has been picked so far. `picks`:
 * year → the sub-pillar chosen from that year on (the start year, and any
 * later year the person was asked about or chose to move it from).
 * `until`: the last year to look at ("" = no further than the pillars'
 * own last change). The walk stops at the first row left unanswered —
 * the years after it depend on the answer.
 */
export function subPillarPlan(settings: PeriodSettings, pillars: Pillar[], start: string, until: string, picks: Record<string, string>): { rows: SubPillarRow[]; complete: boolean } {
  const rows: SubPillarRow[] = [];
  if (start === "") return { rows, complete: false };
  const liveIn = (y: string) => liveSubPillars(settings, pillars, y);
  const pickedIn = (y: string, live: Pillar[]) => (live.some((x) => x.id === (picks[y] ?? "")) ? picks[y] : "");
  const first = liveIn(start);
  let cur = pickedIn(start, first);
  rows.push({ year: start, pillarId: cur, options: first, forced: false });
  let y = start;
  for (let guard = 0; guard < 60 && cur !== ""; guard++) {
    y = nextPeriod(settings, y);
    if (y === "" || (until !== "" && comparePeriods(settings, y, until) > 0)) break;
    const live = liveIn(y);
    const carried = pillarVersions(cur, pillars).filter((v) => live.some((x) => x.id === v.id));
    if (y in picks) {
      // a row of its own for this year: forced, or a move the person made
      cur = pickedIn(y, live);
      rows.push({ year: y, pillarId: cur, options: live, forced: carried.length !== 1 });
    } else if (carried.length === 1) {
      cur = carried[0].id;
    } else {
      rows.push({ year: y, pillarId: "", options: live, forced: true });
      cur = "";
    }
  }
  return { rows, complete: rows.every((r) => r.pillarId !== "") };
}

/** The rows as the record keeps them: the LAST row's sub-pillar is the
 *  priority's home, and each earlier row a placement "up to and
 *  including" the year before the next row's. Rows that change nothing
 *  are dropped. */
export function placementsFromRows(settings: PeriodSettings, rows: Pick<SubPillarRow, "year" | "pillarId">[]): { pillarId: string; placements: PriorityPlacement[] } {
  const chosen = rows.filter((r) => r.pillarId !== "");
  if (chosen.length === 0) return { pillarId: "", placements: [] };
  const placements: PriorityPlacement[] = [];
  for (let i = 0; i + 1 < chosen.length; i++) {
    const to = prevPeriod(settings, chosen[i + 1].year);
    if (to === "" || chosen[i].pillarId === chosen[i + 1].pillarId) continue;
    placements.push({ pillarId: chosen[i].pillarId, to });
  }
  return { pillarId: chosen[chosen.length - 1].pillarId, placements };
}

/** The picks a saved priority opens the form with: its home in its
 *  start year, and one for each year its recorded home changes. */
export function picksOf(settings: PeriodSettings, p: Pick<Priority, "pillarId" | "placements" | "period">, pillars: Pillar[]): Record<string, string> {
  const picks: Record<string, string> = {};
  if (p.period === "") return picks;
  if (p.pillarId !== "" || p.placements.length > 0) picks[p.period] = pillarIdIn(settings, p, p.period, pillars);
  for (const pl of p.placements) {
    const from = nextPeriod(settings, pl.to);
    if (from !== "" && comparePeriods(settings, from, p.period) > 0) picks[from] = pillarIdIn(settings, p, from, pillars);
  }
  return picks;
}

// ---- the decision zone (2026-11-18) ------------------------------------------------
// One place at the foot of the page for what waits on this org: what was
// PROPOSED to it from below, what was CASCADED to it from above, and the
// priorities that have lost their column ("Other").

/** What waits at an org among its assignments, by where it came from. A
 *  direct report's as-is pull is a proposal — raised from below, decided
 *  by the owner or an admin — though it is stored as an assignment; a
 *  cascade is sent from above and any manager of the org may answer it.
 *  Each list: awaiting first, then on hold. */
export function waitingAt<A extends Pick<PriorityAssignment, "org" | "status" | "decidedById">>(org: OrgRef, assignments: A[]): { fromBelow: A[]; fromAbove: A[] } {
  const key = orgKey(org);
  const mine = assignments.filter((a) => orgKey(a.org) === key);
  const queue = [...mine.filter((a) => a.status === "proposed"), ...mine.filter((a) => a.status === "onhold")];
  return { fromBelow: queue.filter((a) => isPulledProposal(a)), fromAbove: queue.filter((a) => !isPulledProposal(a)) };
}

/** The priorities with NO column in the year shown: their sub-pillar is
 *  not among the year's live sub-pillars. Asked of the WHOLE year, never
 *  of the columns on screen — a pillar filter hides priorities, it does
 *  not orphan them (the old line counted both). */
export function orphansOf<P>(priorities: P[], colOf: (p: P) => string, liveInYear: Pick<Pillar, "id" | "level" | "active">[]): P[] {
  const columns = new Set(liveInYear.filter((x) => x.level === 2 && x.active).map((x) => x.id));
  return priorities.filter((p) => !columns.has(colOf(p)));
}

// ---- per-user presentation prefs (P3) -----------------------------------------------

export type ViewMode = "simple" | "dynamic";

export interface PriorityPrefs {
  /** orgKey → view mode (absent = simple). */
  viewByOrg: Record<string, ViewMode>;
  /** orgKey → the Description switch is OFF there (issue review
   *  2026-12-02, issue 1). Absent = on, the default: only the exception
   *  is stored, the way `viewByOrg` holds only "dynamic". */
  descOffByOrg: Record<string, true>;
  /** Last org visited (orgKey), restored on next open. */
  lastOrg: string;
  /** Retired 2026-11-17 with the strict / ratio roll-up; still parsed so
   *  an older stored pref reads cleanly. Nothing consults it. */
  rule: "strict" | "ratio";
  showOther: boolean;
  groupByPillar: boolean;
  /** Health-check score chips on the sub-pillar headers (off by default —
   *  Ben, 2026-11-01: the wall stays a wall unless asked). */
  showHealth: boolean;
}

/** A health chip older than this reads as stale (hollow): the score is
 *  history, not a current picture. */
export const HEALTH_CHIP_STALE_DAYS = 90;

export function healthChipStale(checkDate: string, todayIso: string): boolean {
  const a = Date.parse(checkDate);
  const b = Date.parse(todayIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return b - a > HEALTH_CHIP_STALE_DAYS * 86_400_000;
}

/** Reads the `priorities` key of the person's ben_preferences JSON (the
 *  hub's own keys ride at the top level and are ignored here). */
export function parsePriorityPrefs(raw: string): PriorityPrefs {
  const d: PriorityPrefs = { viewByOrg: {}, descOffByOrg: {}, lastOrg: "", rule: "strict", showOther: false, groupByPillar: false, showHealth: false };
  try {
    const o = JSON.parse(raw || "{}") as { priorities?: unknown };
    const p = o && typeof o === "object" ? (o.priorities as Record<string, unknown> | undefined) : undefined;
    if (!p || typeof p !== "object") return d;
    const v = p.viewByOrg;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k, m] of Object.entries(v as Record<string, unknown>)) {
        if (m === "simple" || m === "dynamic") d.viewByOrg[k] = m;
      }
    }
    const off = p.descOffByOrg;
    if (off && typeof off === "object" && !Array.isArray(off)) {
      for (const [k, m] of Object.entries(off as Record<string, unknown>)) {
        if (m === true) d.descOffByOrg[k] = true;
      }
    }
    if (typeof p.lastOrg === "string") d.lastOrg = p.lastOrg;
    if (p.rule === "ratio") d.rule = "ratio";
    d.showOther = p.showOther === true;
    d.groupByPillar = p.groupByPillar === true;
    d.showHealth = p.showHealth === true;
  } catch {
    /* defaults */
  }
  return d;
}

// ---- rotation focus (P4): meeting topic → pillars ------------------------------

/** `prTopicMap` — topic text → pillar / sub-pillar ids; "" = no topic. */
export type TopicMap = Record<string, string[]>;

export function parseTopicMap(raw: string): TopicMap {
  try {
    const o = JSON.parse(raw || "{}") as unknown;
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const out: TopicMap = {};
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === "string" && x !== "");
    }
    return out;
  } catch {
    return {};
  }
}

/** The pillar ids in focus for a topic (case/space-insensitive lookup;
 *  "" for occurrences without a topic). null = no focus → all pillars. */
export function focusForTopic(map: TopicMap, topic: string): string[] | null {
  const want = topic.trim().toLowerCase();
  for (const [k, ids] of Object.entries(map)) {
    if (k.trim().toLowerCase() === want) return ids.length > 0 ? ids : null;
  }
  return null;
}

// ---- per-site cascade settings: how far down customisation is allowed ---------

/** Customisation floor for a site: the deepest org level that may "Accept
 *  & customise" a cascaded priority. Below it, cascades are accepted as-is
 *  (adopted) only. Stored per site in the site row's ben_prioritysettings
 *  JSON as {customiseLevel}. Default = area (no restriction). */
export type CustomiseLevel = "site" | "department" | "area";

export interface SiteCascadeSettings {
  customiseLevel: CustomiseLevel;
}

export const DEFAULT_SITE_CASCADE: SiteCascadeSettings = { customiseLevel: "area" };

export function parseSiteCascadeSettings(raw: string): SiteCascadeSettings {
  try {
    const o = JSON.parse(raw || "{}") as { customiseLevel?: unknown };
    const v = o.customiseLevel;
    return { customiseLevel: v === "site" || v === "department" || v === "area" ? v : "area" };
  } catch {
    return { ...DEFAULT_SITE_CASCADE };
  }
}

export function serializeSiteCascadeSettings(s: SiteCascadeSettings): string {
  return s.customiseLevel === "area" ? "" : JSON.stringify({ customiseLevel: s.customiseLevel });
}

// a team is deeper than any floor: it never customises a cascade (a
// priority does not reach a team at all — 2026-12-15)
const LEVEL_DEPTH: Record<OrgLevel, number> = { company: 0, site: 1, department: 2, area: 3, team: 4 };

/** May this org customise a cascade it receives, under its site's floor?
 *  Company and site always may; departments need a floor of department or
 *  area; areas need area. */
export function canCustomiseAt(org: OrgRef, floor: CustomiseLevel): boolean {
  return LEVEL_DEPTH[orgLevel(org)] <= LEVEL_DEPTH[floor];
}
