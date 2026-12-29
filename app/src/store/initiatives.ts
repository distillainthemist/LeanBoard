// Improvement — initiatives (ben_ltkinitiative) + their event history
// (ben_ltkinitiativeevent). Pure shape in improvement/initiativeModel.ts.
// createInitiative clones EVERY template slot (issue 29) into a fresh
// project board (design 1.3: "lands on the new board with the first stage
// current and its mandatory cards created"); optional cards are offered
// later from the template (P6's ＋ Add card from template).

import { bumpChange, memoRead, writing } from "./changes";
import { track } from "./inflight";
import { firstFreePos, metricsCardSlot, slotsFromTemplate } from "../improvement/boardLayout";
export { firstFreePos, metricsCardSlot, slotsFromTemplate };
import { Ben_ltkinitiativesService as InitiativesRows } from "../generated/services/Ben_ltkinitiativesService";
import type { Ben_ltkinitiatives } from "../generated/models/Ben_ltkinitiativesModel";
import { Ben_ltkinitiativeeventsService } from "../generated/services/Ben_ltkinitiativeeventsService";
import { Ben_ltkboardsService as BoardsRows } from "../generated/services/Ben_ltkboardsService";
import { allWhere, eq, firstWhere, settle, upsertWhere } from "./dv";
import { alike } from "../../../shared/schema/docMerge";
import { initiativeCopy, levelInitiative, mergeInitiative } from "../improvement/initiativeMerge";
import { linksToSave, parseLinkRequests } from "../improvement/linkRequests";
import { getBoard } from "./boards";
import { parseManifest } from "./mappers";
import { newId, nowIso, todayIso } from "../../../shared/schema/id";
import {
  Initiative,
  parsePendingGate,
  parsePriorityLinks,
  parseRolesJson,
  parseSnapshot,
  parseStringMap,
  snapshotOf,
  stageTargetsFrom, parseAlsoOrgs } from "../improvement/initiativeModel";
import { TemplateMetric, InitiativeTemplate, parseMetrics, slotFlags } from "../improvement/templateModel";
import { madeInitiative, parseProblem, problemNo, serializeProblem } from "../problems/model";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkinitiativesService = placed(InitiativesRows, "initiatives");
const Ben_ltkboardsService = placed(BoardsRows, "boards");

/** The row an initiative was read from: what a save compares with, to
 *  know what THIS copy changed. On a symbol, so that a copy made by
 *  `{ ...i }` carries it and no JSON does. */
const READ_FROM = Symbol("the row it was read from");
type Read = { [READ_FROM]?: Ben_ltkinitiatives };
const rowReadFrom = (i: Initiative): Ben_ltkinitiatives | undefined => (i as Read)[READ_FROM];
const readFrom = (i: Initiative, row: Ben_ltkinitiatives): void => void ((i as Read)[READ_FROM] = row);

function fromRow(r: Ben_ltkinitiatives): Initiative {
  const snapshot = parseSnapshot(r.ben_snapshotjson ?? "");
  return {
    ...({ [READ_FROM]: r } as Read),
    rowId: r.ben_ltkinitiativeid,
    id: r.ben_initiativeid ?? "",
    title: r.ben_name ?? "",
    templateId: r.ben_templateid ?? "",
    method: r.ben_method ?? "",
    description: r.ben_description ?? "",
    singleAction: r.ben_singleaction === true,
    org: {
      company: r.ben_company ?? "",
      site: r.ben_site ?? "",
      department: r.ben_department ?? "",
      area: r.ben_area ?? "",
    },
    stageId: r.ben_stage ?? "",
    status: r.ben_status === "completed" || r.ben_status === "archived" ? r.ben_status : "active",
    confidential: r.ben_confidential === true,
    // "escalated" was a second level until 2026-11-17 — one flag now
    flag: r.ben_flag === "flag" || r.ben_flag === "escalated" ? "flag" : "",
    flagNote: r.ben_flagnote ?? "",
    endorsement: r.ben_endorsement === true,
    period: r.ben_period ?? "",
    toPeriod: r.ben_toperiod ?? "",
    boardId: r.ben_boardid ?? "",
    snapshot,
    roles: parseRolesJson(r.ben_rolesjson ?? ""),
    priorities: parsePriorityLinks(r.ben_prioritiesjson ?? ""),
    ...(() => {
      const linkRequests = parseLinkRequests((r as LinkRequestsRow).ben_linkrequestsjson ?? "");
      return linkRequests.length > 0 ? { linkRequests } : {};
    })(),
    fieldValues: parseStringMap(r.ben_fieldsjson ?? ""),
    metrics: parseMetrics(r.ben_metricsjson ?? ""),
    gate: parsePendingGate(r.ben_gatejson ?? ""),
    stageTargets: parseStringMap(r.ben_stagetargetsjson ?? ""),
    alsoOrgs: parseAlsoOrgs(r.ben_alsoorgsjson ?? ""),
    processNodeId: r.ben_processnodeid ?? "",
    createdAt: r.createdon ?? "",
    ...updateStampOf(r.ben_lastupdateat),
    // a PROBLEM, or an initiative that began as one (piece 3)
    ...(r.ben_kind === "problem" ? { kind: "problem" as const } : {}),
    ...(() => {
      const problem = parseProblem(r.ben_problemjson);
      return problem ? { problem } : {};
    })(),
  };
}

/** The row's stamp: an ISO moment, NO_UPDATE_YET ("-": known, none
 *  yet), or empty on a row written before the stamp existed. */
export const NO_UPDATE_YET = "-";
function updateStampOf(raw: string | undefined): { lastUpdateAt: string; updateStampKnown: boolean } {
  const v = (raw ?? "").trim();
  if (v === "") return { lastUpdateAt: "", updateStampKnown: false };
  return { lastUpdateAt: v === NO_UPDATE_YET ? "" : v, updateStampKnown: true };
}

/**
 * The latest status update of every initiative whose row carries no
 * stamp yet (rows from before 2026-11-17): ONE read of the comment
 * events, newest first, laid over the list in place — and written back
 * to the rows, a few per load, so the read stops being needed. A list
 * whose every row is stamped costs nothing.
 */
const BACKFILL_PER_LOAD = 25;
/** Rows this session has already written a stamp to (the list is served
 *  from a 60 s cache, so the same unstamped rows come round again). */
const backfilled = new Set<string>();
export async function fillUpdateStamps(list: Initiative[]): Promise<void> {
  const need = list.filter((i) => i.updateStampKnown !== true && i.rowId);
  if (need.length === 0) return;
  let rows: { _ben_initiative_value?: string; ben_at?: string }[];
  try {
    rows = await memoRead("initiatives", "comment-stamps", () =>
      allWhere(Ben_ltkinitiativeeventsService.getAll, "ben_kind eq 'comment'", ["_ben_initiative_value", "ben_at"], ["ben_at desc"])
    );
  } catch {
    return; // the clock stays unknown: creation date stands in
  }
  const latest = new Map<string, string>();
  for (const r of rows) {
    const id = (r._ben_initiative_value ?? "").toLowerCase();
    if (id !== "" && !latest.has(id) && (r.ben_at ?? "") !== "") latest.set(id, r.ben_at ?? "");
  }
  let written = 0;
  for (const i of need) {
    const at = latest.get((i.rowId ?? "").toLowerCase()) ?? "";
    i.lastUpdateAt = at;
    i.updateStampKnown = true;
    if (written < BACKFILL_PER_LOAD && !backfilled.has(i.rowId as string)) {
      written++;
      backfilled.add(i.rowId as string);
      // quiet: no cache bump — the value just read is the value written
      void Ben_ltkinitiativesService.update(i.rowId as string, { ben_lastupdateat: at !== "" ? at : NO_UPDATE_YET } as never).catch(() => undefined);
    }
  }
}

/** A row with the link requests column (issue 12, 2026-12-21). Named
 *  here so the store reads it whether or not the generated model has
 *  been refreshed since the column was added. */
export type LinkRequestsRow = Ben_ltkinitiatives & { ben_linkrequestsjson?: string };

export async function listInitiatives(): Promise<Initiative[]> {
  // cached 60s; every write bumps "initiatives" (and callers mutate copies)
  const rows = await memoRead("initiatives", "all", () => allWhere(Ben_ltkinitiativesService.getAll));
  // A row that is still a PROBLEM is not an initiative yet (cards
  // proposal 2026-12-15, piece 3): it is left out HERE, the one read
  // every list, tally, Gantt and summary of initiatives goes through —
  // so none of them has to know. `listProblems` is its own read.
  const list = rows.map(fromRow).filter((i) => i.id !== "" && i.kind !== "problem");
  await fillUpdateStamps(list);
  return list;
}

/** Every row that is a problem, or began as one — the same cached read
 *  as `listInitiatives`, so the two never disagree. An initiative that
 *  began as a problem is in BOTH lists. */
export async function listProblems(): Promise<Initiative[]> {
  const rows = await memoRead("initiatives", "all", () => allWhere(Ben_ltkinitiativesService.getAll));
  return rows.map(fromRow).filter((i) => i.id !== "" && i.problem);
}

/** Remove a deleted priority's links from every initiative carrying it;
 *  a removed primary promotes the first remaining link. */
export async function unlinkPriorityEverywhere(priorityId: string): Promise<number> {
  const all = await listInitiatives();
  let n = 0;
  for (const i of all) {
    if (!i.priorities.some((l) => l.priorityId === priorityId)) continue;
    const wasPrimary = i.priorities.find((l) => l.priorityId === priorityId)?.primary === true;
    i.priorities = i.priorities.filter((l) => l.priorityId !== priorityId);
    if (wasPrimary && i.priorities.length > 0) i.priorities[0].primary = true;
    await saveInitiative(i);
    n++;
  }
  return n;
}

/** The row's columns a save of an initiative writes. */
function columnsOf(i: Initiative) {
  return {
    ben_initiativeid: i.id,
    ben_name: i.title.slice(0, 300),
    ben_templateid: i.templateId,
    ben_method: i.method,
    ben_description: i.description,
    ben_singleaction: i.singleAction,
    ben_company: i.org.company,
    ben_site: i.org.site,
    ben_department: i.org.department,
    ben_area: i.org.area,
    ben_stage: i.stageId,
    ben_status: i.status,
    ben_confidential: i.confidential,
    ben_flag: i.flag,
    ben_flagnote: i.flagNote.slice(0, 400),
    ben_endorsement: i.endorsement,
    ben_period: i.period,
    ben_toperiod: i.toPeriod,
    ben_boardid: i.boardId,
    ben_snapshotjson: JSON.stringify(i.snapshot),
    ben_rolesjson: JSON.stringify(i.roles),
    ben_prioritiesjson: JSON.stringify(i.priorities),
    ben_fieldsjson: JSON.stringify(i.fieldValues),
    ben_metricsjson: JSON.stringify(i.metrics),
    ben_gatejson: i.gate ? JSON.stringify(i.gate) : "",
    ben_stagetargetsjson: JSON.stringify(i.stageTargets),
    ben_alsoorgsjson: JSON.stringify(i.alsoOrgs ?? []),
    ben_processnodeid: i.processNodeId ?? "",
    // the problem it is, or began as: written ONLY for such a row, so
    // an initiative that never was one sends neither column
    ...(i.problem ? { ben_kind: i.kind === "problem" ? "problem" : "", ben_problemjson: serializeProblem(i.problem) } : {}),
  };
}
type Columns = Record<string, unknown>;

/** The columns whose value is not the row's already. An absent column and
 *  an empty one are the same; JSON is compared as what it says. */
function columnsChanged(row: Ben_ltkinitiatives, next: Columns): Columns {
  const said = (v: unknown): unknown => {
    if (v === undefined || v === null || v === false) return "";
    if (typeof v !== "string" || !/^[[{]/.test(v)) return v;
    try {
      return JSON.parse(v) as unknown;
    } catch {
      return v;
    }
  };
  const was = { ...(columnsOf(fromRow(row)) as Columns) };
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => !alike(said(v), said((row as unknown as Columns)[k])) && !alike(said(v), said(was[k]))));
}

/** Saves of ONE initiative go one after another: the second starts from
 *  what the first left, or it would take the first's merge back off. */
const turns = new Map<string, Promise<unknown>>();
function inTurn<T>(id: string, work: () => Promise<T>): Promise<T> {
  const before = turns.get(id);
  // after a refused save, let its caller put the change back first
  const mine = before ? before.then(work, () => new Promise((r) => setTimeout(r)).then(work)) : work();
  turns.set(id, mine);
  const done = () => void (turns.get(id) === mine && turns.delete(id));
  mine.then(done, done);
  return mine;
}

/** NB the link rule (store/linkRule.ts) is checked by the two writers
 *  that set links — createInitiative below and Edit details — before
 *  anything is written; a plain save never adds a link.
 *
 *  Only what THIS COPY changed since it was read is laid over the row as
 *  it stands (improvement/initiativeMerge.ts), and only the columns that
 *  then differ are written. The object is brought level with the result,
 *  in place, so the screen that holds it shows what others changed. */
export async function saveInitiative(i: Initiative): Promise<string> {
  // tracked: a screen mounting next waits for it (store/inflight.ts)
  return track(writing("initiatives", inTurn(i.id, () => saveOver(i))));
}

async function saveOver(i: Initiative): Promise<string> {
  const existing = await firstWhere(Ben_ltkinitiativesService.getAll, eq("ben_initiativeid", i.id));
  const sent = initiativeCopy(i);
  if (!existing) {
    // a NEW row is stamped "known, none yet"; an update never writes the
    // stamp: it belongs to the comment write alone
    const created = settle(await Ben_ltkinitiativesService.create({ ...columnsOf(sent), ben_lastupdateat: NO_UPDATE_YET } as never), "create");
    if (!created.data) throw new Error("create returned no row");
    readFrom(i, { ...columnsOf(sent), ben_ltkinitiativeid: created.data.ben_ltkinitiativeid } as Ben_ltkinitiatives);
    return created.data.ben_ltkinitiativeid;
  }
  // with what the save before this one may have lost to a crossing
  const theirs = fromRow({ ...existing, ...takeLost(i.id, existing) } as Ben_ltkinitiatives);
  const base = rowReadFrom(i);
  // a copy that was never read (made by hand) is taken whole, as it was
  const { merged, clashes } = base ? mergeInitiative(fromRow(base), sent, theirs) : { merged: sent, clashes: [] };
  // a link an APPROVAL added is not taken off by a copy read before it
  // (issue 12, 2026-12-21). The requests column itself is never written
  // here: it belongs to store/linkRequests.ts alone.
  merged.priorities = linksToSave({ links: theirs.priorities, requests: theirs.linkRequests ?? [] }, { links: merged.priorities, requests: i.linkRequests ?? [] });
  const changed = columnsChanged(existing, columnsOf(merged));
  const rowId = existing.ben_ltkinitiativeid;
  if (Object.keys(changed).length > 0) settle(await Ben_ltkinitiativesService.update(rowId, changed as never), "update");
  const now = { ...existing, ...changed } as Ben_ltkinitiatives;
  // it moved: the hub finds what was raised on it by where it was raised
  if (["ben_site", "ben_department", "ben_area"].some((k) => k in changed))
    void import("./actionOrgs").then((m) => m.queueRestamp("initiative", i.id)).catch((err) => console.warn("action org stamps: restamp failed", err));
  levelInitiative(i, sent, merged);
  readFrom(i, now);
  if (clashes.length > 0) window.dispatchEvent(new CustomEvent(INITIATIVE_CLASH_EVENT, { detail: { id: i.id, i, clashes } }));
  // columns that hold several things can be crossed by another's save
  if (Object.keys(changed).some((k) => k.endsWith("json"))) lookLater(i.id, existing, now);
  return rowId;
}

/** Read an initiative's row afresh and bring this copy level with it, in
 *  place; what the copy changed and has not saved stays. True when
 *  something a save would write is different. One row, for an open charter
 *  (two people on one card): never the whole list.
 *
 *  `free`: nobody is in a form over it. A person picker holds the list it
 *  opened with; levelled under it, its save would take away whoever the
 *  other person had just added, and tell nobody. null: not levelled for
 *  that reason, or a save of this window's is still to be seen: ask
 *  again. */
export async function freshenInitiative(i: Initiative, free: () => boolean = () => true): Promise<boolean | null> {
  return inTurn(i.id, async () => {
    // a save still to be seen looks for itself first
    if (unseen.has(i.id)) return null;
    const base = rowReadFrom(i);
    const row = await firstWhere(Ben_ltkinitiativesService.getAll, eq("ben_initiativeid", i.id));
    if (unseen.has(i.id)) return null;
    if (!base || !row) return false;
    const now = fromRow(row);
    if (Object.keys(columnsChanged(base, columnsOf(now))).length === 0) return false;
    if (!free()) return null;
    levelInitiative(i, fromRow(base), now);
    readFrom(i, row);
    return true;
  });
}

/** Two people changed one thing: this window's stands, and `detail` has
 *  the other's words (`{ id, i, clashes }`; `i` is the copy that was
 *  saved). The shell hears it and tells (live/clashNotice.ts). */
export const INITIATIVE_CLASH_EVENT = "ltk-initiative-clash";
/** An initiative's copy was changed from outside its screen: draw it. */
export const INITIATIVE_SHOWN_EVENT = "ltk-initiative-shown";

/** Two saves can cross between one's read and its write (the SDK cannot
 *  refuse a late one). So a save is looked for a moment later, or by the
 *  next save if that comes first, and what is not there is laid in
 *  again. Something changed SINCE to a third value is somebody's newer
 *  change, and stands. */
const LOOK_AFTER_MS = 1500;
const LOOKS_AT_MOST = 3;
interface Unseen {
  before: Ben_ltkinitiatives;
  after: Ben_ltkinitiatives;
  timer: ReturnType<typeof setTimeout>;
}
const unseen = new Map<string, Unseen>();

function lookLater(id: string, before: Ben_ltkinitiatives, after: Ben_ltkinitiatives, look = 1): void {
  if (look > LOOKS_AT_MOST) return;
  const timer = setTimeout(
    () =>
      void inTurn(id, async () => {
        if (unseen.get(id)?.timer !== timer) return; // a newer save looks for itself
        const row = await firstWhere(Ben_ltkinitiativesService.getAll, eq("ben_initiativeid", id));
        if (!row) return;
        const lost = takeLost(id, row);
        if (Object.keys(lost).length === 0) return;
        await track(writing("initiatives", Ben_ltkinitiativesService.update(row.ben_ltkinitiativeid, lost as never).then((r) => settle(r, "update"))));
        lookLater(id, row, { ...row, ...lost } as Ben_ltkinitiatives, look + 1);
      }).catch(() => undefined),
    LOOK_AFTER_MS
  );
  unseen.set(id, { before, after, timer });
}

/** The columns of the last save that `row` does not have; asked once. */
function takeLost(id: string, row: Ben_ltkinitiatives): Columns {
  const u = unseen.get(id);
  if (!u) return {};
  clearTimeout(u.timer);
  unseen.delete(id);
  return columnsChanged(row, columnsOf(mergeInitiative(fromRow(u.before), fromRow(row), fromRow(u.after)).merged));
}

export async function appendInitiativeEvent(
  i: Initiative,
  kind: string,
  detail: Record<string, unknown>,
  actor: { whoId: string; who: string }
): Promise<void> {
  if (!i.rowId) return;
  await Ben_ltkinitiativeeventsService.create({
    ben_name: `${kind} · ${i.title.slice(0, 120)}`.slice(0, 400),
    ben_kind: kind,
    ben_detailjson: JSON.stringify(detail),
    ben_actorid: actor.whoId,
    ben_actorname: actor.who,
    ben_at: nowIso(),
    "ben_Initiative@odata.bind": `/ben_ltkinitiatives(${i.rowId})`,
  } as never);
  // a status update moves the initiative's recency clock (the status
  // rule): the row carries the moment, so no screen reads the trail
  if (kind === "comment") {
    const at = nowIso();
    i.lastUpdateAt = at;
    i.updateStampKnown = true;
    await writing("initiatives", Ben_ltkinitiativesService.update(i.rowId, { ben_lastupdateat: at } as never)).catch(() => undefined);
  }
}

export interface InitiativeEvent {
  /** The row's GUID — what an edit writes back to. */
  id: string;
  kind: string;
  detail: Record<string, unknown>;
  actorId: string;
  actorName: string;
  at: string;
}

/** Rewrite one event's detail (an edited commentary update — the detail
 *  itself carries who edited, when, and the earlier wording). */
export async function updateInitiativeEventDetail(eventId: string, detail: Record<string, unknown>): Promise<void> {
  if (eventId === "") return;
  await Ben_ltkinitiativeeventsService.update(eventId, { ben_detailjson: JSON.stringify(detail) } as never);
}

type EventRow = { ben_ltkinitiativeeventid?: string; ben_kind?: string; ben_detailjson?: string; ben_actorid?: string; ben_actorname?: string; ben_at?: string; _ben_initiative_value?: string };
function eventOf(r: EventRow): InitiativeEvent {
  let detail: Record<string, unknown> = {};
  try {
    const o = JSON.parse(r.ben_detailjson ?? "{}") as unknown;
    if (o && typeof o === "object" && !Array.isArray(o)) detail = o as Record<string, unknown>;
  } catch {
    detail = {};
  }
  return { id: r.ben_ltkinitiativeeventid ?? "", kind: r.ben_kind ?? "", detail, actorId: r.ben_actorid ?? "", actorName: r.ben_actorname ?? "", at: r.ben_at ?? "" };
}

export async function listInitiativeEvents(i: Initiative): Promise<InitiativeEvent[]> {
  if (!i.rowId) return [];
  const rows = await allWhere(Ben_ltkinitiativeeventsService.getAll, `_ben_initiative_value eq ${i.rowId}`, undefined, ["ben_at desc"]);
  return rows.map(eventOf);
}

/** How many initiatives one question about updates names: the filter
 *  goes in the request's address, which has a length. */
const UPDATES_CHUNK = 12;

/** The LATEST status update of each of these initiatives, by initiative
 *  id (issue review 2026-12-17, issues 6 and 7: a priority's Updates
 *  tab). One read for a dozen initiatives, asked only when that tab is
 *  opened — never for a list. An initiative with no update has no
 *  entry. */
export async function latestUpdatesOf(list: Initiative[]): Promise<Map<string, InitiativeEvent>> {
  const byRow = new Map(list.filter((i) => i.rowId).map((i) => [(i.rowId as string).toLowerCase(), i.id]));
  const rowIds = [...byRow.keys()];
  const out = new Map<string, InitiativeEvent>();
  const chunks: string[][] = [];
  for (let at = 0; at < rowIds.length; at += UPDATES_CHUNK) chunks.push(rowIds.slice(at, at + UPDATES_CHUNK));
  const pages = await Promise.all(
    chunks.map((ids) =>
      allWhere(Ben_ltkinitiativeeventsService.getAll, `ben_kind eq 'comment' and (${ids.map((id) => `_ben_initiative_value eq ${id}`).join(" or ")})`, undefined, ["ben_at desc"])
    )
  );
  // each page is newest first: the first row met for an initiative is its latest
  for (const rows of pages) {
    for (const r of rows as EventRow[]) {
      const id = byRow.get((r._ben_initiative_value ?? "").toLowerCase());
      if (id !== undefined && !out.has(id)) out.set(id, eventOf(r));
    }
  }
  return out;
}

/** Create an initiative from a template: snapshot, stage targets, and —
 *  unless single-action — a fresh project board holding the template's
 *  cards (stage tags kept for P6's current-stage filter). */
export async function createInitiative(
  t: InitiativeTemplate,
  header: Omit<
    Initiative,
    "rowId" | "id" | "templateId" | "method" | "singleAction" | "snapshot" | "stageId" | "boardId" | "gate" | "stageTargets" | "status"
  >,
  actor: { whoId: string; who: string },
  /** A PROBLEM being made an initiative (cards proposal 2026-12-15,
   *  piece 3, stage E): the row it already is takes the template. Its
   *  id, its number, its updates and attachments are the same row's; its
   *  own plan stays in `problem`, as its history. Nothing is copied. */
  adopt?: Initiative
): Promise<Initiative> {
  // the link rule BEFORE anything is written — the board included
  const { assertNewLinksAllowed } = await import("./linkRule");
  await assertNewLinksAllowed([], header.priorities.map((l) => l.priorityId));
  const created = nowIso();
  const i: Initiative = {
    ...header,
    id: adopt ? adopt.id : newId("in"),
    ...(adopt?.rowId ? { rowId: adopt.rowId } : {}),
    // no longer a problem — and marked with the day it stopped being one
    ...(adopt?.problem ? { problem: madeInitiative(adopt, header.org, todayIso()) ?? adopt.problem } : {}),
    templateId: t.id,
    method: t.method,
    singleAction: t.singleAction,
    status: "active",
    stageId: t.stages[0]?.id ?? "",
    boardId: "",
    snapshot: snapshotOf(t),
    gate: null,
    stageTargets: stageTargetsFrom(t.stages, created),
  };
  if (!t.singleAction && t.boardId !== "") {
    const tplBoard = await getBoard(t.boardId);
    if (tplBoard) {
      const manifest = parseManifest(tplBoard.manifestRaw);
      const boardId = `init-${i.id}`;
      const slots = slotsFromTemplate(manifest);
      await writing("boards", upsertWhere(
        Ben_ltkboardsService,
        eq("ben_boardid", boardId),
        (row) => row.ben_ltkboardid,
        {
          ben_boardid: boardId,
          ben_name: i.title !== "" ? i.title : boardId,
          ben_boardkind: "project",
          ben_site: i.org.site,
          ben_department: i.org.department,
          ben_manifestjson: JSON.stringify({
            grid: String(manifest.grid ?? "2"),
            columnTitles: manifest.columnTitles,
            slots,
          }),
        }
      ));
      i.boardId = boardId;
    }
  }
  i.rowId = await saveInitiative(i);
  await appendInitiativeEvent(i, "created", { template: t.name, method: t.method, ...(adopt?.problem ? { fromProblem: problemNo(adopt.problem.no) } : {}) }, actor);
  return i;
}


/** What a reset would do to an initiative board: the cards it drops
 *  (not on the template board) and the ones it adds back. Card
 *  DATA is never deleted — a dropped card's rows stay, so re-adding it
 *  from the template revives them. */
export async function previewBoardReset(i: Initiative): Promise<{ drops: string[]; adds: string[]; ok: boolean } | null> {
  if (i.boardId === "" || i.templateId === "") return null;
  const [{ getTemplate }, { getBoard }, { parseManifest }] = await Promise.all([import("./templates"), import("./boards"), import("./mappers")]);
  const t = await getTemplate(i.templateId);
  if (!t || t.boardId === "") return null;
  const [tplBoard, myBoard] = await Promise.all([getBoard(t.boardId), getBoard(i.boardId)]);
  if (!tplBoard || !myBoard) return null;
  const mine = parseManifest(myBoard.manifestRaw).slots;
  const mc = mine.find((s) => s.cardType === "MetricsCard")?.cardId ?? "";
  const next = slotsFromTemplate(parseManifest(tplBoard.manifestRaw), mc);
  const nextIds = new Set(next.map((s) => s.cardId));
  const mineIds = new Set(mine.map((s) => s.cardId));
  return {
    drops: mine.filter((s) => !nextIds.has(s.cardId)).map((s) => s.title || s.cardType),
    adds: next.filter((s) => !mineIds.has(s.cardId)).map((s) => s.title || s.cardType),
    ok: true,
  };
}

/** Reset the initiative board's cards to the template (Ben, 2026-09-14):
 *  layout, card set and card settings come from the template; cards that
 *  keep their id keep their content; hand-added cards leave the board
 *  (their data stays in the tables). */
export async function resetBoardToTemplate(i: Initiative, actor: { whoId: string; who: string }): Promise<boolean> {
  if (i.boardId === "" || i.templateId === "") return false;
  const [{ getTemplate }, { getBoard, saveManifest }, { parseManifest }] = await Promise.all([import("./templates"), import("./boards"), import("./mappers")]);
  const t = await getTemplate(i.templateId);
  if (!t || t.boardId === "") return false;
  const [tplBoard, myBoard] = await Promise.all([getBoard(t.boardId), getBoard(i.boardId)]);
  if (!tplBoard || !myBoard) return false;
  const tpl = parseManifest(tplBoard.manifestRaw);
  const mine = parseManifest(myBoard.manifestRaw);
  const mc = mine.slots.find((s) => s.cardType === "MetricsCard")?.cardId ?? "";
  const slots = slotsFromTemplate(tpl, mc);
  await saveManifest(myBoard.id, {
    ...mine,
    grid: String(tpl.grid ?? mine.grid ?? "2"),
    columnTitles: tpl.columnTitles,
    slots: slots.map((s) => ({ pos: s.pos, w: s.w, h: s.h, nav: s.nav, cardId: s.cardId, cardType: s.cardType, title: s.title, settings: s.settingsJSON })) as typeof mine.slots,
  });
  await appendInitiativeEvent(i, "edited", { fields: "board reset to template" }, actor);
  return true;
}


/** The KPI-trend slot a metric gets on the initiative board — titled with
 *  the metric and its target; `metric.key` ties the card to its
 *  definition (the RAG roll-up and the register read it back). */
export function metricCardSlot(m: TemplateMetric, index: number): { pos: number; w: number; h: number; nav: number; cardId: string; cardType: string; title: string; settingsJSON: Record<string, unknown> } {
  const rand = Math.random().toString(36).slice(2, 6);
  return {
    pos: index + 1,
    w: 1,
    h: 1,
    nav: index + 1,
    cardId: `kpi-${rand}`,
    cardType: "KpiTrendCard",
    title: `${m.name}${m.unit !== "" ? ` (${m.unit})` : ""}${m.target !== null ? ` → ${m.target}` : ""}`,
    settingsJSON: {
      template: { stage: "", mandatory: true },
      metric: { key: m.key },
      // the card's own spec starts as the metric's (owners may tune it there)
      config: {
        ...(m.target !== null ? { target: m.target } : {}),
        ...(typeof m.usl === "number" ? { usl: m.usl } : {}),
        ...(typeof m.lsl === "number" ? { lsl: m.lsl } : {}),
        ...(m.unit !== "" ? { unit: m.unit } : {}),
        ...(m.cadence ? { cadence: m.cadence } : {}),
        ...(m.rows ? { showPlan: m.rows.plan, showForecast: m.rows.forecast, showLsl: m.rows.lsl, showUsl: m.rows.usl } : {}),
      },
    },
  };
}

/** After editing an initiative's metrics (rework 2026-09-03): a card for
 *  every metric that lacks one; a removed metric's card goes only when
 *  it has no series points. Returns what was kept for the dialog. */
export async function ensureMetricCards(i: Initiative): Promise<{ added: number; removed: number; kept: string[] }> {
  if (i.boardId === "") return { added: 0, removed: 0, kept: [] };
  const [{ getBoard, saveManifest }, { parseManifest }, { hasAnySeries }] = await Promise.all([
    import("./boards"),
    import("./mappers"),
    import("./series"),
  ]);
  const board = await getBoard(i.boardId);
  if (!board) return { added: 0, removed: 0, kept: [] };
  const manifest = parseManifest(board.manifestRaw);
  // the Metrics card reads the definition, so the board needs exactly one
  // of it and no per-metric cards (2026-09-08); single KPI cards that
  // already exist stay (the Metrics card adopts their series)
  if (!manifest.slots.some((sl) => sl.cardType === "MetricsCard")) {
    // the first free cell — the board's layout is never renumbered
    const slot = metricsCardSlot();
    slot.pos = firstFreePos(manifest.slots, Number(manifest.grid) || 2);
    slot.nav = Math.max(0, ...manifest.slots.map((s) => s.nav || 0)) + 1;
    manifest.slots.push({ pos: slot.pos, w: slot.w, h: slot.h, nav: slot.nav, cardId: slot.cardId, cardType: slot.cardType, title: slot.title, settings: slot.settingsJSON } as (typeof manifest.slots)[number]);
    await saveManifest(board.id, manifest);
    return { added: 1, removed: 0, kept: [] };
  }
  void hasAnySeries;
  return { added: 0, removed: 0, kept: [] };
}
