// Improvement — initiatives, the pure model (P5; design spec
// `leanboard-cascade-initiative-board-design.md` §1). An initiative is a
// header row: template SNAPSHOT (its resolved stages/gates/mandatory sets
// at creation — design 1.7's rule: only propagating fields read live),
// org by name, roles as {roleKey: people}, linked priorities with one
// primary, field values, metrics, the pending gate, stage target dates.
// History lives in ben_ltkinitiativeevent. Everything here is pure.

import type { LinkRequest } from "./linkRequests";
import { actionCountsFor, initiativeStatus, StatusInput, StatusMetric, StatusResult, StatusSettings } from "./status";
import { addDays } from "../../../shared/schema/id";
import { orgFromKey, orgKey, orgOf, orgWithin } from "../../../shared/schema/orgAddress";
import { MetricRule, InitiativeTemplate, RolePerson, TemplateMetric, TemplateStage, Gate, activeRoles } from "./templateModel";

export type InitiativeStatus = "active" | "completed" | "archived";
/** One flag (2026-11-17 — "needs support" and "escalated to sponsor"
 *  merged: flagging is one act, telling the sponsor is a tick on it). A
 *  row still carrying "escalated" reads as flagged. */
export type FlagLevel = "" | "flag";

export interface InitiativeSnapshot {
  stages: TemplateStage[];
  completeGate: Gate;
  /** Role keys → labels as they read at creation (labels propagate live
   *  from the template when it still exists; these are the fallback). */
  roleLabels: Record<string, string>;
  metrics: TemplateMetric[];
}

export interface PriorityLink {
  priorityId: string;
  primary: boolean;
}

export interface PendingGate {
  /** Stage ids either side of the boundary ("" → the complete gate). */
  from: string;
  to: string;
  requestedById: string;
  requestedByName: string;
  requestedAt: string;
  /** Role key → decision. */
  decisions: Record<string, { by: string; byName: string; at: string; approved: boolean; comment: string }>;
  approverRoles: string[];
}

export interface Initiative {
  rowId?: string;
  id: string;
  title: string;
  templateId: string;
  method: string;
  description: string;
  singleAction: boolean;
  org: { company: string; site: string; department: string; area: string };
  /** Further orgs the initiative is ALSO listed under (2026-09-17: work
   *  that spans departments); `org` stays the primary, owning org. */
  alsoOrgs?: { company: string; site: string; department: string; area: string }[];
  /** The process the initiative improves (a process node id) — optional
   *  (term-store-proposal §6, 2026-10-12). */
  processNodeId?: string;
  stageId: string;
  status: InitiativeStatus;
  confidential: boolean;
  flag: FlagLevel;
  flagNote: string;
  endorsement: boolean;
  period: string;
  /** Stamped when the initiative completes (2026-10-02); "" while it runs. */
  toPeriod: string;
  boardId: string;
  snapshot: InitiativeSnapshot;
  roles: Record<string, RolePerson[]>;
  priorities: PriorityLink[];
  /** Requests to link to a priority the person does not manage, and
   *  the record of those decided (improvement/linkRequests.ts; issue
   *  12, 2026-12-21). Written ONLY by store/linkRequests.ts, never by a
   *  save of the initiative. Absent = none. */
  linkRequests?: LinkRequest[];
  fieldValues: Record<string, string>;
  metrics: TemplateMetric[];
  gate: PendingGate | null;
  /** stage id → target date (ISO), derived from target weeks at creation. */
  stageTargets: Record<string, string>;
  /** The row's created-on (ISO); "" on a row not yet read back. The
   *  status rule's grace runs from it. */
  createdAt?: string;
  /** The latest status update's moment (ISO), stamped on the row as the
   *  comment event is written; "" = none yet. */
  lastUpdateAt?: string;
  /** False on a row written before the stamp existed: its latest update
   *  is not known from the row and is read from the event trail once. */
  updateStampKnown?: boolean;
  /** "problem" while the row is a PROBLEM and not yet an initiative
   *  (cards proposal 2026-12-15, piece 3; `problems/model.ts`). The one
   *  read of initiatives leaves such a row out. */
  kind?: "problem";
  /** Its own fixed fields as a problem. KEPT once it is an initiative:
   *  the mark that it began as a problem, and its history. */
  problem?: import("../problems/model").ProblemData | null;
}

/** The resolved copy an initiative keeps of its template (design 1.7). */
export function snapshotOf(t: InitiativeTemplate): InitiativeSnapshot {
  return {
    stages: t.stages.map((s) => ({ ...s, gate: { ...s.gate, approverRoles: [...s.gate.approverRoles] } })),
    completeGate: { ...t.completeGate, approverRoles: [...t.completeGate.approverRoles] },
    roleLabels: Object.fromEntries(activeRoles(t).map((r) => [r.key, r.label])),
    metrics: t.metrics.map((m) => ({ ...m })),
  };
}

/** Stage target dates from the template's target-week hints, cumulative
 *  from the creation date; stages without a hint get no date. */
export function stageTargetsFrom(stages: TemplateStage[], createdIso: string): Record<string, string> {
  const out: Record<string, string> = {};
  const base = new Date(`${createdIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) return out;
  let weeks = 0;
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  for (const s of stages) {
    if (s.targetWeeks === null) continue;
    weeks += s.targetWeeks;
    // local date arithmetic — toISOString would shift across the UTC line
    out[s.id] = iso(addDays(base, weeks * 7));
  }
  return out;
}

/** "Do → Check, 28 Aug" — the next boundary and its target ("" parts when
 *  unknown). null when the initiative is done or has no stages. */
export function nextGateFor(i: Pick<Initiative, "snapshot" | "stageId" | "stageTargets" | "status">): {
  fromName: string;
  toName: string;
  gated: boolean;
  approverRoles: string[];
  target: string;
} | null {
  if (i.status !== "active") return null;
  const stages = i.snapshot.stages;
  if (stages.length === 0) return null;
  const idx = Math.max(0, stages.findIndex((s) => s.id === i.stageId));
  const cur = stages[idx];
  const next = stages[idx + 1] ?? null;
  const gate = cur.gate.enabled ? cur.gate : next === null && i.snapshot.completeGate.enabled ? i.snapshot.completeGate : null;
  return {
    fromName: cur.name,
    toName: next ? next.name : "Complete",
    gated: gate !== null,
    approverRoles: gate?.approverRoles ?? [],
    target: i.stageTargets[cur.id] ?? "",
  };
}

// ---- the Improvement tab's three groups (design 1.1) --------------------------------

export interface ImprovementViewer {
  whoId: string;
  /** Org keys (company|site|department|area, blanks for depth) the viewer OWNS. */
  ownedOrgKeys: string[];
  adminScope: AdminScope;
}

/** How far a person's admin role reaches over initiatives (Ben,
 *  2026-11-01): a super admin everywhere, a site admin over the
 *  initiatives at THEIR site (including ones that also span it), anyone
 *  else nowhere. ONE rule — every edit door, the confidential view and
 *  the health / endorsement / stage gates ask it. */
export type AdminScope = "all" | { site: string } | null;

export function adminScopeFor(role: string | undefined, site: string | undefined): AdminScope {
  if (role === "superadmin") return "all";
  if (role === "siteadmin") return (site ?? "").trim() === "" ? null : { site: site as string };
  return null;
}

const siteKey = (s: string): string => s.trim().toLowerCase();

/** Admin over a SITE (a ritual board, a site-level check). */
export function adminOverSite(site: string, scope: AdminScope): boolean {
  if (scope === "all") return true;
  if (scope === null) return false;
  return siteKey(site) !== "" && siteKey(site) === siteKey(scope.site);
}

/** Admin over an INITIATIVE: its org's site or any site it also spans. */
export function adminOver(i: Pick<Initiative, "org" | "alsoOrgs">, scope: AdminScope): boolean {
  if (scope === "all") return true;
  if (scope === null) return false;
  return orgsOf(i).some((o) => adminOverSite(o.site, scope));
}

export function orgKeyOf(o: Initiative["org"]): string {
  // the address module is the one writer of an organisation's key
  return orgKey(orgOf(o));
}

/** Every org an initiative is listed under: its own, then the also-orgs. */
export function orgsOf(i: Pick<Initiative, "org" | "alsoOrgs">): Initiative["org"][] {
  return [i.org, ...(i.alsoOrgs ?? [])];
}

export function parseAlsoOrgs(raw: string): Initiative["org"][] {
  try {
    const a = JSON.parse(raw || "[]") as unknown;
    if (!Array.isArray(a)) return [];
    return a
      .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
      .map((x) => ({ company: str(x.company), site: str(x.site), department: str(x.department), area: str(x.area) }))
      .filter((x) => x.site !== "");
  } catch {
    return [];
  }
}

/** Is `org` at or under an owned key ("Pechey|Mine||" owns "Pechey|Mine|Ops|").
 *  Asked of the address module, part by part, ALL FIVE: this used to
 *  compare the first four by hand, which would have let a TEAM's owner
 *  (a key with a fifth part) own everything in the team's area
 *  (2026-12-15). An owned team owns no initiative: they stop at area. */
function underKey(key: string, ownedKey: string): boolean {
  return orgWithin(orgFromKey(key), orgFromKey(ownedKey));
}

/** The role keys the viewer holds on an initiative. */
export function myRoles(i: Initiative, whoId: string): string[] {
  return Object.entries(i.roles)
    .filter(([, people]) => people.some((p) => p.whoId === whoId))
    .map(([key]) => key);
}

/** Confidentiality (§5 decision 11): role-holders + org owners + admins. */
export function canSee(i: Initiative, v: ImprovementViewer): boolean {
  if (!i.confidential) return true;
  if (adminOver(i, v.adminScope)) return true;
  if (myRoles(i, v.whoId).length > 0) return true;
  return v.ownedOrgKeys.some((k) => orgsOf(i).some((o) => underKey(orgKeyOf(o), k)));
}

export interface ImprovementGroups {
  mine: Initiative[];
  team: Initiative[];
  all: Initiative[];
  hiddenConfidential: number;
}

export function groupInitiatives(list: Initiative[], v: ImprovementViewer): ImprovementGroups {
  const visible = list.filter((i) => canSee(i, v));
  return {
    mine: visible.filter((i) => myRoles(i, v.whoId).length > 0),
    team: visible.filter((i) => v.ownedOrgKeys.some((k) => orgsOf(i).some((o) => underKey(orgKeyOf(o), k)))),
    all: visible,
    hiddenConfidential: list.length - visible.length,
  };
}

// ---- parse / serialize ------------------------------------------------------------

const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const bool = (v: unknown): boolean => v === true;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseSnapshot(raw: string): InitiativeSnapshot {
  try {
    const o = obj(JSON.parse(raw || "{}"));
    const stages = arr(o.stages)
      .map((x) => obj(x))
      .map((x, i) => ({
        id: str(x.id) || `st-${i + 1}`,
        name: str(x.name),
        pdca: (["plan", "do", "check", "act"].includes(str(x.pdca)) ? str(x.pdca) : "plan") as TemplateStage["pdca"],
        targetWeeks: typeof x.targetWeeks === "number" ? x.targetWeeks : null,
        gate: { enabled: bool(obj(x.gate).enabled), approverRoles: arr(obj(x.gate).approverRoles).map((r) => str(r)).filter((r) => r !== "") },
        ...(str(x.description).trim() !== "" ? { description: str(x.description).trim() } : {}),
      }))
      .filter((s) => s.name !== "");
    const cg = obj(o.completeGate);
    const roleLabels: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj(o.roleLabels))) if (typeof v === "string") roleLabels[k] = v;
    return {
      stages,
      completeGate: { enabled: bool(cg.enabled), approverRoles: arr(cg.approverRoles).map((r) => str(r)).filter((r) => r !== "") },
      roleLabels,
      metrics: arr(o.metrics)
        .map((x) => obj(x))
        .map((x) => ({
          key: str(x.key),
          name: str(x.name),
          unit: str(x.unit),
          target: typeof x.target === "number" ? x.target : null,
          goodDirection: (["up", "down", "range"].includes(str(x.goodDirection)) ? str(x.goodDirection) : "up") as TemplateMetric["goodDirection"],
          tracking: (["value", "goodbad", "picklist"].includes(str(x.tracking)) ? str(x.tracking) : "value") as TemplateMetric["tracking"],
        }))
        .filter((m) => m.key !== ""),
    };
  } catch {
    return { stages: [], completeGate: { enabled: false, approverRoles: [] }, roleLabels: {}, metrics: [] };
  }
}

export function parseRolesJson(raw: string): Record<string, RolePerson[]> {
  try {
    const out: Record<string, RolePerson[]> = {};
    for (const [k, v] of Object.entries(obj(JSON.parse(raw || "{}")))) {
      const people = arr(v)
        .map((p) => obj(p))
        .map((p) => ({ whoId: str(p.whoId), who: str(p.who) }))
        .filter((p) => p.whoId !== "" && p.who !== "");
      if (people.length > 0) out[k] = people;
    }
    return out;
  } catch {
    return {};
  }
}

export function parsePriorityLinks(raw: string): PriorityLink[] {
  try {
    return arr(JSON.parse(raw || "[]"))
      .map((x) => obj(x))
      .map((x) => ({ priorityId: str(x.priorityId), primary: bool(x.primary) }))
      .filter((x) => x.priorityId !== "");
  } catch {
    return [];
  }
}

export function parseStringMap(raw: string): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj(JSON.parse(raw || "{}")))) if (typeof v === "string") out[k] = v;
    return out;
  } catch {
    return {};
  }
}

export function parsePendingGate(raw: string): PendingGate | null {
  try {
    const o = obj(JSON.parse(raw || "null"));
    if (str(o.to) === "" && str(o.from) === "") return null;
    const decisions: PendingGate["decisions"] = {};
    for (const [k, v] of Object.entries(obj(o.decisions))) {
      const d = obj(v);
      decisions[k] = { by: str(d.by), byName: str(d.byName), at: str(d.at), approved: bool(d.approved), comment: str(d.comment) };
    }
    return {
      from: str(o.from),
      to: str(o.to),
      requestedById: str(o.requestedById),
      requestedByName: str(o.requestedByName),
      requestedAt: str(o.requestedAt),
      decisions,
      approverRoles: arr(o.approverRoles).map((r) => str(r)).filter((r) => r !== ""),
    };
  } catch {
    return null;
  }
}

/** What blocks creating an initiative from a header form. */
export function validateNewInitiative(
  i: Pick<Initiative, "title" | "org" | "metrics" | "singleAction" | "roles">,
  metricRule: MetricRule = "none"
): string[] {
  const errs: string[] = [];
  if (i.title.trim() === "") errs.push("A title is needed.");
  if (i.org.site === "" && i.org.company === "") errs.push("Pick the org this initiative belongs to.");
  if (!(i.roles.owner ?? []).length) errs.push("An owner is needed.");
  for (const m of i.metrics) if (m.tracking === "value" && m.target === null) errs.push(`Metric "${m.name}" needs a target.`);
  for (const m of i.metrics) if (m.name.trim() === "") errs.push("A metric needs a name.");
  if (!i.singleAction) {
    if (metricRule !== "none" && i.metrics.length === 0) errs.push("This template asks for at least one metric.");
    if (metricRule === "fromTree") {
      for (const m of i.metrics) if (!m.driverId) errs.push(`Metric "${m.name}" must come from the value driver tree (this template's rule).`);
    }
  }
  if (i.metrics.length > 1 && !i.metrics.some((m) => m.primary === true)) errs.push("Star at least one metric.");
  return errs;
}

// ---- the status rule's inputs (2026-11-17; the rule is status.ts) ----------------

type StatusAction = { initiativeId?: string; instanceId?: string; status: string; pdca?: string; due: string; escalated?: boolean };

/** One initiative's inputs to the status rule: its flag, its two clocks,
 *  its own actions counted, and every metric's state. */
export function statusInputFor(i: Initiative, actions: StatusAction[], metrics: StatusMetric[], today: string): StatusInput {
  return {
    flagged: i.flag !== "",
    createdAt: i.createdAt ?? "",
    lastUpdateAt: i.lastUpdateAt ?? "",
    actions: actionCountsFor(i, actions, today),
    metrics,
  };
}

/** The status of one initiative — what every surface calls. */
export function statusOf(i: Initiative, actions: StatusAction[], metrics: StatusMetric[], settings: StatusSettings, today: string): StatusResult {
  return initiativeStatus(statusInputFor(i, actions, metrics, today), settings, today);
}

/** priorityId → the initiatives linked to it (active ones only). */
/** An initiative's owners as one label (issue 6, 2026-11-16: only the
 *  first of several showed). Names here are "Last, First", so they join
 *  with " & " — a comma join reads as twice the people. Up to `max`
 *  names, then "+N". "" with no owner. */
export function ownersLabel(i: Pick<Initiative, "roles">, max = 2): string {
  const names = (i.roles.owner ?? []).map((p) => p.who).filter((n) => n !== "");
  if (names.length <= max) return names.join(" & ");
  return `${names.slice(0, max).join(" & ")} +${names.length - max}`;
}

/** Every owner's name, for a tooltip. */
export function ownersTitle(i: Pick<Initiative, "roles">): string {
  return (i.roles.owner ?? []).map((p) => p.who).filter((n) => n !== "").join("; ");
}

export function initiativesByPriority(list: Initiative[]): Map<string, Initiative[]> {
  const map = new Map<string, Initiative[]>();
  for (const i of list) {
    if (i.status !== "active") continue;
    for (const l of i.priorities) {
      const arr = map.get(l.priorityId) ?? [];
      arr.push(i);
      map.set(l.priorityId, arr);
    }
  }
  return map;
}

// ---- metric-value RAG (P6c) ---------------------------------------------------------

export interface MetricReading {
  /** The metric's last charted value, or null when nothing charted. */
  last: number | null;
  target: number | null;
  usl: number | null;
  lsl: number | null;
  goodDirection: "up" | "down" | "range";
}

/** One metric's RAG from its last reading: outside spec limits → red;
 *  short of target (in the good direction) → amber; meeting it → green;
 *  nothing charted / no target → null (the flags decide alone). */
export function metricRag(r: MetricReading): "green" | "amber" | "red" | null {
  if (r.last === null) return null;
  if ((r.usl !== null && r.last > r.usl) || (r.lsl !== null && r.last < r.lsl)) return "red";
  if (r.target === null) return null;
  if (r.goodDirection === "down") return r.last <= r.target ? "green" : "amber";
  if (r.goodDirection === "range") return "green"; // inside limits (checked above)
  return r.last >= r.target ? "green" : "amber";
}

/** The worst of an initiative's metric RAGs (red > amber > green > null). */
export function worstMetricRag(rags: ("green" | "amber" | "red" | null)[]): "green" | "amber" | "red" | null {
  if (rags.includes("red")) return "red";
  if (rags.includes("amber")) return "amber";
  if (rags.includes("green")) return "green";
  return null;
}
