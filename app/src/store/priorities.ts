// Cascaded priorities IO (plan P0): pillars, priorities, assignments and
// events over the generated services. Rows carry lookups as GUIDs while
// the model keys by business id (ben_pillarid / ben_priorityid), so this
// module bridges the two: reads resolve GUID → id through the loaded
// sets, writes bind by row GUID. Everything the screens need for one
// company arrives in ONE `loadCascade` call (a few hundred rows at most).

import { newId, nowIso } from "../../../shared/schema/id";
import type { Ben_ltkpillars } from "../generated/models/Ben_ltkpillarsModel";
import type { Ben_ltkpriorities } from "../generated/models/Ben_ltkprioritiesModel";
import type { Ben_ltkpriorityassignments } from "../generated/models/Ben_ltkpriorityassignmentsModel";
import type { Ben_ltkpriorityevents } from "../generated/models/Ben_ltkpriorityeventsModel";
import { Ben_ltkpillarsService as PillarsRows } from "../generated/services/Ben_ltkpillarsService";
import { Ben_ltkprioritiesService as PrioritiesRows } from "../generated/services/Ben_ltkprioritiesService";
import { Ben_ltkpriorityassignmentsService as PriorityassignmentsRows } from "../generated/services/Ben_ltkpriorityassignmentsService";
import { Ben_ltkpriorityeventsService } from "../generated/services/Ben_ltkpriorityeventsService";
import {
  AssignmentStatus,
  isAssignmentStatus,
  isPriorityStatus,
  parseObjectives, parseOwnMetrics, parseMeasures, parseChartSpan, objectivesJson,
  parsePlacements,
  OrgRef,
  Pillar,
  Priority,
  PriorityAssignment,
  PriorityEvent,
  PriorityEventKind,
  orgKey,
  recordAfterUnlink,
  orgName,
  parsePrioritySettings,
  periodFor,
  followsOf,
  parseSiteNames,
  serializeSiteNames,
  siteNamesAfterRename,
  withSiteName,
} from "../priorities/model";
import { allWhere, eq } from "./dv";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkpillarsService = placed(PillarsRows, "pillars");
const Ben_ltkprioritiesService = placed(PrioritiesRows, "priorities");
const Ben_ltkpriorityassignmentsService = placed(PriorityassignmentsRows, "assignments");

function settle<R extends { success?: boolean; error?: { message?: string } }>(r: R, what: string): R {
  if (r.success === false) {
    throw new Error(`Dataverse ${what} failed: ${r.error?.message ?? "unknown error"}`);
  }
  return r;
}

const orgOf = (r: {
  ben_company?: string;
  ben_site?: string;
  ben_department?: string;
  ben_area?: string;
}): OrgRef => ({
  company: r.ben_company ?? "",
  site: r.ben_site ?? "",
  department: r.ben_department ?? "",
  area: r.ben_area ?? "",
  // a priority and its assignments stop at area (2026-12-15): no team
  team: "",
});

const orgCols = (o: OrgRef) => ({
  ben_company: o.company,
  ben_site: o.site,
  ben_department: o.department,
  ben_area: o.area,
});

// ---- pillars ----------------------------------------------------------------

function pillarFromRow(row: Ben_ltkpillars, guidToId: Map<string, string>): Pillar {
  const siteNames = parseSiteNames(row.ben_sitenamesjson);
  return {
    rowId: row.ben_ltkpillarid,
    id: row.ben_pillarid,
    name: row.ben_name ?? row.ben_pillarid,
    level: row.ben_level === 1 ? 1 : 2,
    parentId: guidToId.get(row._ben_parentpillar_value ?? "") ?? "",
    color: row.ben_color ?? "",
    order: typeof row.ben_order === "number" ? row.ben_order : 0,
    active: row.ben_active !== false,
    company: row.ben_company ?? "",
    fromPeriod: row.ben_fromperiod ?? "",
    toPeriod: row.ben_toperiod ?? "",
    succeedsId: row.ben_succeedsid ?? "",
    succeedsIds: parseFollows(row.ben_succeedsjson, row.ben_succeedsid ?? ""),
    ...(Object.keys(siteNames).length > 0 ? { siteNames } : {}),
  };
}

/** The follow list as stored: a JSON array of pillar ids; a row from
 *  before the list existed has only the single id. */
function parseFollows(raw: string | undefined, single: string): string[] {
  try {
    const v = JSON.parse(raw ?? "") as unknown;
    if (Array.isArray(v)) {
      const ids = v.filter((x): x is string => typeof x === "string" && x !== "");
      if (ids.length > 0) return [...new Set(ids)];
    }
  } catch {
    /* not a list: the single id is all there is */
  }
  return single !== "" ? [single] : [];
}

export async function listPillars(): Promise<Pillar[]> {
  const rows = await allWhere(Ben_ltkpillarsService.getAll);
  const guidToId = new Map(rows.map((r) => [r.ben_ltkpillarid, r.ben_pillarid]));
  return rows.map((r) => pillarFromRow(r, guidToId));
}

/** Create or update a pillar; the parent binds by the parent's row GUID
 *  (looked up from the current list). Returns the row GUID. */
export async function savePillar(p: Pillar, all: Pillar[]): Promise<string> {
  const parent = p.parentId !== "" ? all.find((x) => x.id === p.parentId) : undefined;
  const fields = {
    ben_pillarid: p.id,
    ben_name: p.name.slice(0, 200),
    ben_level: p.level,
    ben_color: p.color,
    ben_order: p.order,
    ben_active: p.active,
    ben_company: p.company,
    ben_fromperiod: p.fromPeriod,
    ben_toperiod: p.toPeriod,
    // the list is the record; the single id stays its first, for a
    // build that reads only that (report 1, 2026-11-25)
    ben_succeedsid: followsOf(p)[0] ?? "",
    ben_succeedsjson: JSON.stringify(followsOf(p)),
    "ben_ParentPillar@odata.bind": parent?.rowId ? `/ben_ltkpillars(${parent.rowId})` : undefined,
  } as never;
  if (p.rowId) {
    // NEVER the site names on an update: they are each site's to write
    // (`saveSitePillarNames`), and a pillar saved from Settings by a
    // copy read earlier would undo a site's change made since
    settle(await Ben_ltkpillarsService.update(p.rowId, fields), "pillar update");
    return p.rowId;
  }
  // a NEW row carries them: a successor made at a year change takes the
  // names of the row it follows (`planYearChange`)
  const carried = serializeSiteNames(p.siteNames);
  const r = settle(await Ben_ltkpillarsService.create((carried !== "" ? { ...(fields as object), ben_sitenamesjson: carried } : fields) as never), "pillar create");
  return r.data?.ben_ltkpillarid ?? "";
}

/** A site's own names for the pillars are saved (issue review
 *  2026-12-24, issue 13): `labels` is pillar id → the site's label, ""
 *  to go back to the company's name. ONE column is written, a row at a
 *  time, from the row AS IT STANDS: another site's names, and whatever
 *  the company changed since this screen read the pillars, are kept.
 *  Returns how many rows changed. */
export async function saveSitePillarNames(site: string, labels: Record<string, string>): Promise<number> {
  const rows = await allWhere(Ben_ltkpillarsService.getAll);
  let n = 0;
  for (const row of rows) {
    if (!(row.ben_pillarid in labels)) continue;
    const was = parseSiteNames(row.ben_sitenamesjson);
    const now = withSiteName(was, site, labels[row.ben_pillarid], row.ben_name ?? "");
    if (serializeSiteNames(now) === serializeSiteNames(was)) continue;
    settle(await Ben_ltkpillarsService.update(row.ben_ltkpillarid, { ben_sitenamesjson: serializeSiteNames(now) } as never), "pillar site names");
    n += 1;
  }
  return n;
}

/** A site was renamed in Organisation: its names for the pillars follow. */
export async function renameSiteInPillarNames(from: string, to: string): Promise<number> {
  const rows = await allWhere(Ben_ltkpillarsService.getAll);
  let n = 0;
  for (const row of rows) {
    const was = parseSiteNames(row.ben_sitenamesjson);
    const now = siteNamesAfterRename(was, from, to);
    if (serializeSiteNames(now) === serializeSiteNames(was)) continue;
    settle(await Ben_ltkpillarsService.update(row.ben_ltkpillarid, { ben_sitenamesjson: serializeSiteNames(now) } as never), "pillar site names");
    n += 1;
  }
  return n;
}

export async function deletePillar(rowId: string): Promise<void> {
  await Ben_ltkpillarsService.delete(rowId); // the generated delete resolves void
}

// ---- the cascade (priorities + assignments) --------------------------------

function priorityFromRow(
  row: Ben_ltkpriorities,
  priorityGuidToId: Map<string, string>,
  pillarGuidToId: Map<string, string>
): Priority {
  return {
    rowId: row.ben_ltkpriorityid,
    id: row.ben_priorityid,
    statement: row.ben_statement ?? row.ben_name ?? "",
    shortDescription: row.ben_shortdescription ?? "",
    org: orgOf(row),
    pillarId: pillarGuidToId.get(row._ben_pillar_value ?? "") ?? "",
    ownerId: row.ben_ownerid ?? "",
    ownerName: row.ben_ownername ?? "",
    period: row.ben_period ?? "",
    toPeriod: row.ben_toperiod ?? "",
    plannedEnd: row.ben_plannedend ?? "",
    status: isPriorityStatus(row.ben_status) ? row.ben_status : "active",
    statusReason: row.ben_statusreason ?? "",
    parentId: priorityGuidToId.get(row._ben_parentpriority_value ?? "") ?? "",
    primaryInitiativeId: row.ben_primaryinitiativeid ?? "",
    order: typeof row.ben_order === "number" ? row.ben_order : 0,
    notes: row.ben_notes ?? "",
    objectives: parseObjectives(row.ben_objectivesjson),
    ownMetrics: parseOwnMetrics(row.ben_objectivesjson),
    // undefined until "Convert measures" has run on it (report 20)
    measures: parseMeasures(row.ben_objectivesjson) ?? undefined,
    chartSpan: parseChartSpan(row.ben_objectivesjson),
    placements: parsePlacements(row.ben_placementsjson),
  };
}

function assignmentFromRow(
  row: Ben_ltkpriorityassignments,
  priorityGuidToId: Map<string, string>
): PriorityAssignment {
  return {
    id: row.ben_ltkpriorityassignmentid,
    priorityId: priorityGuidToId.get(row._ben_priority_value ?? "") ?? "",
    org: orgOf(row),
    status: isAssignmentStatus(row.ben_status) ? row.ben_status : "proposed",
    reason: row.ben_reason ?? "",
    decidedById: row.ben_decidedbyid ?? "",
    decidedByName: row.ben_decidedbyname ?? "",
    decidedAt: row.ben_decidedat ?? "",
    childPriorityId: row.ben_childpriorityid ?? "",
  };
}

export interface CascadeData {
  pillars: Pillar[];
  priorities: Priority[];
  assignments: PriorityAssignment[];
}

/** Everything the priorities screens need for one company, in one go
 *  (three reads, run together). Company "" = all rows. */
export async function loadCascade(company: string): Promise<CascadeData> {
  const filter = company !== "" ? eq("ben_company", company) : undefined;
  const [pillarRows, priorityRows, assignmentRows] = await Promise.all([
    allWhere(Ben_ltkpillarsService.getAll, filter),
    allWhere(Ben_ltkprioritiesService.getAll, filter),
    allWhere(Ben_ltkpriorityassignmentsService.getAll, filter),
  ]);
  const pillarGuidToId = new Map(pillarRows.map((r) => [r.ben_ltkpillarid, r.ben_pillarid]));
  const priorityGuidToId = new Map(
    priorityRows.map((r) => [r.ben_ltkpriorityid, r.ben_priorityid])
  );
  return {
    pillars: pillarRows.map((r) => pillarFromRow(r, pillarGuidToId)),
    priorities: priorityRows.map((r) => priorityFromRow(r, priorityGuidToId, pillarGuidToId)),
    assignments: assignmentRows.map((r) => assignmentFromRow(r, priorityGuidToId)),
  };
}

/** One priority's statement, by its id — a single row. A charter field
 *  that shows the primary priority used to load the whole cascade (every
 *  pillar, priority and assignment of every company) for this one line. */
export async function priorityStatement(priorityId: string): Promise<string> {
  if (priorityId === "") return "";
  const rows = await allWhere(Ben_ltkprioritiesService.getAll, eq("ben_priorityid", priorityId));
  return rows[0] ? (rows[0].ben_statement ?? rows[0].ben_name ?? "") : "";
}

/** Create or update a priority. Lookups bind by the referenced rows'
 *  GUIDs, resolved from `data` (which must include them). Returns the
 *  row GUID. */
export async function savePriority(p: Priority, data: CascadeData): Promise<string> {
  const pillar = p.pillarId !== "" ? data.pillars.find((x) => x.id === p.pillarId) : undefined;
  const parent = p.parentId !== "" ? data.priorities.find((x) => x.id === p.parentId) : undefined;
  const fields = {
    ben_priorityid: p.id,
    ben_name: p.statement.slice(0, 400),
    ben_statement: p.statement,
    ben_shortdescription: p.shortDescription,
    ...orgCols(p.org),
    ben_ownerid: p.ownerId,
    ben_ownername: p.ownerName,
    ben_period: p.period,
    ben_toperiod: p.toPeriod,
    ben_plannedend: p.plannedEnd,
    ben_status: p.status,
    ben_statusreason: p.statusReason,
    ben_order: p.order,
    ben_primaryinitiativeid: p.primaryInitiativeId,
    ben_notes: p.notes,
    ben_objectivesjson: objectivesJson(p),
    ben_placementsjson: p.placements.length > 0 ? JSON.stringify(p.placements) : "",
    "ben_Pillar@odata.bind": pillar?.rowId ? `/ben_ltkpillars(${pillar.rowId})` : undefined,
    // an UPDATE without a parent sends null — that is how the Web API
    // clears a lookup; undefined would be stripped and the old parent kept
    "ben_ParentPriority@odata.bind": parent?.rowId ? `/ben_ltkpriorities(${parent.rowId})` : p.rowId ? null : undefined,
  } as never;
  if (p.rowId) {
    settle(await Ben_ltkprioritiesService.update(p.rowId, fields), "priority update");
    return p.rowId;
  }
  const r = settle(await Ben_ltkprioritiesService.create(fields), "priority create");
  return r.data?.ben_ltkpriorityid ?? "";
}

/**
 * Re-parent a priority after the fact (2026-10-02): a junior org's own
 * priority now serves a senior (or peer) one. ONE write path so lineage,
 * roll-ups and both Cascade tabs agree: the child's parent id; an
 * accepted assignment on the new parent for the child's org naming the
 * child as its customised row; the old parent's record for this child
 * removed; an event on both rows. `parent` null = unlink.
 */
export async function relinkParent(
  child: Priority,
  parent: Priority | null,
  data: CascadeData,
  actor: { whoId: string; who: string }
): Promise<void> {
  const from = child.parentId !== "" ? data.priorities.find((x) => x.id === child.parentId) : undefined;
  // the org's record of the OLD parent (report 15, issue review
  // 2026-12-08): it stays while the org has another version of its own
  // under that parent, and goes only with the last one. It used to go
  // whenever the child it named was unlinked — the parent then read the
  // org as never sent while a child of it still sat there.
  await releaseRecord(child, data);
  child.parentId = parent?.id ?? "";
  await savePriority(child, data);
  if (parent) {
    const existing = data.assignments.find((a) => a.priorityId === parent.id && orgKey(a.org) === orgKey(child.org));
    const a: PriorityAssignment = existing ?? {
      id: "",
      priorityId: parent.id,
      org: { ...child.org },
      status: "accepted",
      reason: "",
      decidedById: "",
      decidedByName: "",
      decidedAt: "",
      childPriorityId: "",
    };
    a.status = "accepted";
    a.childPriorityId = child.id;
    a.reason = "Linked after the fact";
    a.decidedById = actor.whoId;
    a.decidedByName = actor.who;
    a.decidedAt = nowIso();
    a.id = await saveAssignment(a, data);
    if (!existing) data.assignments.push(a);
    await appendEvent(child, "linked", { to: parent.id, org: orgName(parent.org), statement: parent.statement, from: from?.id ?? "" }, actor);
    await appendEvent(parent, "linked", { child: child.id, org: orgName(child.org), statement: child.statement }, actor);
  } else {
    await appendEvent(child, "unlinked", { from: from?.id ?? "", org: from ? orgName(from.org) : "" }, actor);
    if (from) await appendEvent(from, "unlinked", { child: child.id, org: orgName(child.org) }, actor);
  }
}

/** Today's period under the site's period settings — what a close
 *  stamps as the END of a priority's or an initiative's span. */
export async function currentPeriodNow(): Promise<string> {
  const { prioritySettingsJson } = await import("./config");
  const { todayIso } = await import("../../../shared/schema/id");
  const s = parsePrioritySettings(await prioritySettingsJson());
  return periodFor(s.period, todayIso());
}

/** A fresh priority object (id minted here; rowId assigned on save). */
export function newPriority(org: OrgRef, period: string): Priority {
  return {
    id: newId("pr"),
    statement: "",
    shortDescription: "",
    org,
    pillarId: "",
    ownerId: "",
    ownerName: "",
    period,
    toPeriod: "",
    plannedEnd: "",
    status: "active",
    statusReason: "",
    parentId: "",
    primaryInitiativeId: "",
    order: 0,
    notes: "",
    objectives: [],
    // a priority made from 2026-11-27 has its one list from the start
    measures: [],
    placements: [],
  };
}

/** Create or update an assignment (the priority binds by its row GUID). */
export async function saveAssignment(a: PriorityAssignment, data: CascadeData): Promise<string> {
  const priority = data.priorities.find((x) => x.id === a.priorityId);
  if (!priority?.rowId) throw new Error("Assignment for an unsaved priority.");
  const fields = {
    ben_name: `${priority.statement.slice(0, 200)} → ${a.org.area || a.org.department || a.org.site || a.org.company}`.slice(0, 400),
    ...orgCols(a.org),
    ben_status: a.status,
    ben_reason: a.reason,
    ben_decidedbyid: a.decidedById,
    ben_decidedbyname: a.decidedByName,
    // null clears it (proposed again); undefined left the old decision's date
    ben_decidedat: (a.decidedAt !== "" ? a.decidedAt : null) as unknown as string | undefined,
    ben_childpriorityid: a.childPriorityId,
    "ben_Priority@odata.bind": `/ben_ltkpriorities(${priority.rowId})`,
  } as never;
  if (a.id !== "") {
    settle(await Ben_ltkpriorityassignmentsService.update(a.id, fields), "assignment update");
    return a.id;
  }
  const r = settle(await Ben_ltkpriorityassignmentsService.create(fields), "assignment create");
  return r.data?.ben_ltkpriorityassignmentid ?? "";
}

/** The receiving org's decision on a cascade. */
export async function decideAssignment(
  a: PriorityAssignment,
  status: AssignmentStatus,
  reason: string,
  by: { whoId: string; who: string },
  childPriorityId: string,
  data: CascadeData
): Promise<void> {
  await saveAssignment(
    {
      ...a,
      status,
      reason,
      decidedById: by.whoId,
      decidedByName: by.who,
      decidedAt: nowIso(),
      childPriorityId,
    },
    data
  );
}

export async function deleteAssignment(rowId: string): Promise<void> {
  await Ben_ltkpriorityassignmentsService.delete(rowId);
}

/** `child` is leaving its parent (unlinked, re-parented or deleted): the
 *  org's record of that parent is kept, re-pointed at another of the
 *  org's own versions, or — with none left — removed. The rule is
 *  `recordAfterUnlink` (priorities/model.ts). `data` is kept in step. */
async function releaseRecord(child: Priority, data: CascadeData): Promise<void> {
  if (child.parentId === "") return;
  const key = orgKey(child.org);
  const after = recordAfterUnlink(child, data.priorities);
  for (const a of data.assignments.filter((x) => x.priorityId === child.parentId && orgKey(x.org) === key)) {
    if (after.keep) {
      if (a.childPriorityId === child.id) {
        a.childPriorityId = after.pointAt;
        a.id = await saveAssignment(a, data);
      }
      continue;
    }
    // …only a record that stands for a version of its own: one the org
    // holds for another reason (a cascade still waiting) is not this child's
    if (a.status !== "accepted") continue;
    if (a.id !== "") await deleteAssignment(a.id);
    data.assignments.splice(data.assignments.indexOf(a), 1);
  }
}

/** Delete a priority outright (Ben, 2026-08-29): its cascade records go
 *  in BOTH directions (sent by it, and the one that created it as a
 *  child), customised children stand alone (parentId cleared), and the
 *  row is removed. Linked initiatives are unlinked by the CALLER (the
 *  improvement store owns that shape). Events stay — history is
 *  history. */
export async function deletePriority(p: Priority, data: CascadeData): Promise<void> {
  // what it SENT goes; the record that it was made under a parent goes
  // only when the org has no other version of its own there (report 15)
  for (const a of data.assignments.filter((x) => x.priorityId === p.id)) {
    if (a.id !== "") await deleteAssignment(a.id);
  }
  await releaseRecord(p, data);
  for (const child of data.priorities.filter((x) => x.parentId === p.id && x.id !== p.id)) {
    child.parentId = "";
    await savePriority(child, data);
  }
  if (p.rowId) await Ben_ltkprioritiesService.delete(p.rowId);
  // its attachments go with it (2026-12-13, report 1) — after the row,
  // so a delete that is refused leaves them where they were
  await import("./attachments").then((m) => m.removeAttachmentsOf({ kind: "priority", id: p.id })).catch(() => 0);
}

// ---- events -----------------------------------------------------------------

function eventFromRow(row: Ben_ltkpriorityevents, priorityId: string): PriorityEvent {
  let detail: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(row.ben_detailjson ?? "") as unknown;
    if (parsed && typeof parsed === "object") detail = parsed as Record<string, unknown>;
  } catch {
    /* empty detail */
  }
  return {
    id: row.ben_ltkpriorityeventid,
    priorityId,
    kind: (row.ben_kind ?? "edited") as PriorityEventKind,
    detail,
    actorId: row.ben_actorid ?? "",
    actorName: row.ben_actorname ?? "",
    at: row.ben_at ?? "",
  };
}

export async function listEvents(priority: Priority): Promise<PriorityEvent[]> {
  if (!priority.rowId) return [];
  const rows = await allWhere(
    Ben_ltkpriorityeventsService.getAll,
    `_ben_priority_value eq ${priority.rowId}`,
    undefined,
    ["ben_at desc"]
  );
  return rows.map((r) => eventFromRow(r, priority.id));
}

export async function appendEvent(
  priority: Priority,
  kind: PriorityEventKind,
  detail: Record<string, unknown>,
  actor: { whoId: string; who: string }
): Promise<void> {
  if (!priority.rowId) return;
  settle(
    await Ben_ltkpriorityeventsService.create({
      ben_name: `${kind} · ${priority.statement.slice(0, 120)}`.slice(0, 400),
      ben_kind: kind,
      ben_detailjson: JSON.stringify(detail),
      ben_actorid: actor.whoId,
      ben_actorname: actor.who,
      ben_at: nowIso(),
      "ben_Priority@odata.bind": `/ben_ltkpriorities(${priority.rowId})`,
    } as never),
    "event create"
  );
}
