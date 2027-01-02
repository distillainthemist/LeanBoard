// Actions IO — the central table on the standard channel: rollups for
// cards, boards and the viewer; upsert by action id (the alternate key's
// purpose, emulated through the generated client).

import { actionBelongsTo, actionSnapshot, actionVisibleTo, holdOpenUntilAllParts, keepOthersChanges, LtkAction, sameAction, mergeComments, mergeParts, stampCompletion, visibleSetFor, settleFromParts, writtenOver } from "../../../shared/schema/actions";
import { applyEndorsementRule } from "../../../shared/schema/actionEndorsement";
import { ACTION_RULED_EVENT, ACTION_SAVED_EVENT } from "../../../shared/ui/actionLinkProvider";
import { boardWhenUnstamped, homeBoardOf, homeCardOf, homeForStamp, PRIORITY_KEY_PREFIX } from "../../../shared/schema/actionLinks";
import { bumpChange } from "./changes";
import { track, whenSettled } from "./inflight";
import { answered } from "./reads";
import { Ben_ltkactionsService } from "../generated/services/Ben_ltkactionsService";
import { allWhere, eq, firstWhere, odata, upsertWhere, writeKnown } from "./dv";
import { actionFromRow as mapActionRow, actionToRow, parseManifest, slotLinkSource } from "./mappers";
import type { Ben_ltkactions } from "../generated/models/Ben_ltkactionsModel";

/** Each action AS IT WAS READ, or last written, here (parts since
 *  2026-11-17, everything since 2026-12-25): the write lays only what
 *  this screen changed over the row as it stands, so nobody's change is
 *  undone by a screen that never touched it. Every read below goes
 *  through `actionFromRow`.
 *  Kept by OBJECT first: two screens can hold the same action read at two
 *  moments, and each must be compared with its own. A copy a screen made
 *  for itself has no entry and falls back to the id's latest. */
const readObjects = new WeakMap<LtkAction, LtkAction>();
const readIds = new Map<string, LtkAction>();
function rememberRead(a: LtkAction, as: LtkAction = actionSnapshot(a)): void {
  readObjects.set(a, as);
  readIds.set(a.id, as);
}
/** A copy a screen makes to change, which goes on being compared with what
 *  the ORIGINAL was read as. */
export function copyOfRead(a: LtkAction, change: Partial<LtkAction>): LtkAction {
  const copy = { ...a, ...change };
  const was = readObjects.get(a);
  if (was) readObjects.set(copy, was);
  return copy;
}
const asRead = (a: LtkAction): LtkAction | undefined => readObjects.get(a) ?? readIds.get(a.id);
function actionFromRow(row: Ben_ltkactions): LtkAction {
  const a = mapActionRow(row);
  rememberRead(a);
  return a;
}

/** One write at a time for ONE action: a tick and its Undo, pressed in
 *  quick succession, land in the order they were made. */
const actionLanes = new Map<string, Promise<unknown>>();
function inLane<T>(id: string, work: () => Promise<T>): Promise<T> {
  const p = (actionLanes.get(id) ?? Promise.resolve()).then(work, work);
  actionLanes.set(id, p);
  const done = () => {
    if (actionLanes.get(id) === p) actionLanes.delete(id);
  };
  p.then(done, done);
  return p;
}

/** Run `work` over `items`, `size` at a time (a confidential shared
 *  action asks the directory for every assignee's manager). */
async function inBatches<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(work));
}
import { currentViewer } from "../runtime";
import { memoRead } from "./changes";
import { actionKeyNow, places } from "./places";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { stampNeedle } from "../actions/orgStamp";
import { OPEN_ACTIONS, stampsFor } from "./actionOrgs";
import { rowsOfPerson, writePeople } from "./actionPeople";
import { peopleOn } from "../actions/onAction";

// ---- confidential actions (2026-09-16): ONE choke point for every read ----
//
// A confidential action is seen by its creator, its assignees, their direct
// managers and super admins, and where its initiative asks for endorsement
// by that initiative's owner and sponsor (2027-01-01). Every read below passes through `visible`, so
// every surface — boards, badges, the hub, the Gantt, roll-ups, tiles —
// inherits it without knowing. App-level confidentiality, like initiatives:
// the row stays readable through Dataverse itself.

async function viewerContext(): Promise<{ whoId: string; superAdmin: boolean }> {
  const whoId = currentViewer()?.objectId ?? "";
  if (whoId === "") return { whoId, superAdmin: false };
  const role = await memoRead("people", `role|${whoId}`, () => import("./people").then((m) => m.viewerRole(whoId))).catch(() => "user");
  return { whoId, superAdmin: role === "superadmin" };
}

async function visible(rows: LtkAction[]): Promise<LtkAction[]> {
  // …and through here an action raised on a priority is keyed to the
  // organisation as it is called TODAY (store/places.ts)
  const book = rows.some((a) => a.instanceId.startsWith(PRIORITY_KEY_PREFIX)) ? await places() : null;
  const actions = book === null ? rows : rows.map((a) => (actionKeyNow(a.instanceId, book) === a.instanceId ? a : copyOfRead(a, { instanceId: actionKeyNow(a.instanceId, book) })));
  if (!actions.some((a) => a.confidential === true)) return actions;
  const v = await viewerContext();
  const seen = (a: LtkAction): boolean => actionVisibleTo(a, v.whoId, v.superAdmin);
  // asked only when there is one to ask about: most reads hold none
  const asks = (a: LtkAction): boolean => !seen(a) && (!!a.initiativeId || a.instanceId.startsWith("init-"));
  if (v.whoId === "" || !actions.some(asks)) return actions.filter(seen);
  const { waitsForViewer } = await import("../actions/endorsement");
  const waits = await waitsForViewer();
  return actions.filter((a) => seen(a) || (asks(a) && waits(a)));
}

export async function actionsForInstance(instanceId: string): Promise<LtkAction[]> {
  await whenSettled();
  const rows = await allWhere(Ben_ltkactionsService.getAll, eq("ben_instanceid", instanceId));
  return visible(rows.map(actionFromRow));
}

/** A board's actions: by the board column — and (2026-12-22, issue 2)
 *  the rows KEYED to the board that were saved before the store stamped
 *  them, found by their key and stamped once, as initiative ids are
 *  (`healInitiativeIds`). The second half of the filter matches only
 *  rows with no board at all, so it never takes another board's. */
export async function actionsForBoard(boardId: string): Promise<LtkAction[]> {
  await whenSettled();
  const key = odata(`${boardId}:`);
  const rows = await allWhere(Ben_ltkactionsService.getAll, `${eq("ben_boardid", boardId)} or (startswith(ben_instanceid,'${key}') and (ben_boardid eq null or ben_boardid eq ''))`);
  void healBoardIds(boardId, rows.filter((r) => (r.ben_boardid ?? "") === "")).catch(() => undefined);
  return visible(rows.map(actionFromRow));
}

const boardHealed = new Set<string>();
async function healBoardIds(boardId: string, rows: Ben_ltkactions[]): Promise<void> {
  const todo = rows.filter((r) => !boardHealed.has(r.ben_actionid));
  for (const r of todo) boardHealed.add(r.ben_actionid);
  for (let i = 0; i < todo.length; i += 10) {
    await Promise.all(todo.slice(i, i + 10).map((r) => upsertWhere(Ben_ltkactionsService, eq("ben_actionid", r.ben_actionid), (row) => row.ben_ltkactionid, { ben_boardid: boardId }).catch(() => undefined)));
  }
}

/** The initiative an action belongs to, from the board it lives on
 *  (`init-<initiativeId>` boards). "" when it isn't an initiative board. */
async function initiativeIdForBoard(boardId: string): Promise<string> {
  if (!boardId.startsWith("init-")) return "";
  const { listInitiatives } = await import("./initiatives");
  const i = (await listInitiatives().catch(() => [])).find((x) => x.boardId === boardId);
  return i?.id ?? "";
}

/** The board an action lives on: the stamped one, else the instance key's
 *  prefix ("board:card"; the hub's personal keys don't count). */
function boardOf(action: LtkAction, boardId?: string): string {
  if (boardId) return boardId;
  const k = action.instanceId;
  // a priority's key names no board (2026-11-18)
  if (k.includes(":") && !k.startsWith("hub") && !k.startsWith(PRIORITY_KEY_PREFIX)) return k.split(":")[0];
  return "";
}

/** The board column for a write. A channel key is authoritative: a
 *  board's channel ("<board>:board") lives on that board and a personal
 *  key on none. A card key takes the caller's board (an action surface
 *  may roll up another board), and keeps the stamped one when the caller
 *  gives none (hub edits across boards). */
function stampedBoard(instanceId: string, boardId?: string): string | undefined {
  // a personal key and a priority's key live on no board
  if (instanceId.startsWith("hub") || instanceId.startsWith(PRIORITY_KEY_PREFIX)) return "";
  if (homeCardOf(instanceId) === "" && homeBoardOf(instanceId) !== "") return homeBoardOf(instanceId);
  return boardId;
}

/** Rows written before the initiative id was stamped at the write: heal
 *  them once per session (fire-and-forget, chunked). */
const healed = new Set<string>();
async function healInitiativeIds(actions: LtkAction[]): Promise<void> {
  const fixed = actions.filter((a) => a.initiativeId && !healed.has(a.id));
  for (const a of fixed) healed.add(a.id);
  for (let i = 0; i < fixed.length; i += 10) {
    await Promise.all(fixed.slice(i, i + 10).map((a) => upsertWhere(Ben_ltkactionsService, eq("ben_actionid", a.id), (row) => row.ben_ltkactionid, { ben_initiativeid: a.initiativeId ?? "" }).catch(() => undefined)));
  }
}

/** The actions with these ids — a problem's (cards proposal 2026-12-15,
 *  piece 3): its actions live wherever they were raised, and the problem
 *  holds their ids. Asked twelve ids a request, so the address stays
 *  short; an id that names nothing is simply not answered. */
export async function actionsByIds(ids: string[]): Promise<LtkAction[]> {
  const want = [...new Set(ids.filter((id) => id !== ""))];
  if (want.length === 0) return [];
  await whenSettled();
  const chunks: string[][] = [];
  for (let n = 0; n < want.length; n += 12) chunks.push(want.slice(n, n + 12));
  const rows = (await Promise.all(chunks.map((c) => allWhere(Ben_ltkactionsService.getAll, c.map((id) => eq("ben_actionid", id)).join(" or "))))).flat();
  return visible(rows.map(actionFromRow));
}

/** Every action linked to ANY initiative — one query for the cascade's
 *  R/A/G rollups and the Improvement rows (P6b). Reads the stamped id AND
 *  (2026-09-23) anything living on an initiative board, healing the id
 *  onto rows that predate the stamp. */
export async function actionsForInitiatives(): Promise<LtkAction[]> {
  await whenSettled();
  const rows = await allWhere(
    Ben_ltkactionsService.getAll,
    "(ben_initiativeid ne null and ben_initiativeid ne '') or startswith(ben_boardid,'init-') or startswith(ben_instanceid,'init-')"
  );
  const actions = rows.map(actionFromRow);
  // in-memory first (this read sees them right), then the rows
  for (const a of actions) if (!a.initiativeId && boardOf(a).startsWith("init-")) a.initiativeId = await initiativeIdForBoard(boardOf(a));
  // rows that lacked the id but resolved to one: write it back once
  void healInitiativeIds(actions.filter((a) => a.initiativeId && !rows.find((r) => r.ben_actionid === a.id)?.ben_initiativeid)).catch(() => undefined);
  return visible(actions);
}

/** The actions WAITING FOR ENDORSEMENT, on every initiative (2026-12-29):
 *  the hub's queue read all of them, closed ones included, to keep these
 *  few. The rule of whose they are is the caller's. */
export async function actionsAwaitingEndorsement(): Promise<LtkAction[]> {
  await whenSettled();
  const rows = await allWhere(
    Ben_ltkactionsService.getAll,
    "ben_status eq 'verify' and ((ben_initiativeid ne null and ben_initiativeid ne '') or startswith(ben_boardid,'init-') or startswith(ben_instanceid,'init-'))"
  );
  return visible(rows.map(actionFromRow));
}

/** Every action raised directly on a PRIORITY (2026-11-18): one small
 *  read for the Priorities page — its status rule and its Actions tabs.
 *  Each is keyed to the priority and the org it was raised at. */
export async function actionsForPriorities(): Promise<LtkAction[]> {
  await whenSettled();
  const rows = await allWhere(Ben_ltkactionsService.getAll, `startswith(ben_instanceid,'${PRIORITY_KEY_PREFIX}')`);
  return visible(rows.map(actionFromRow));
}

/** The viewer's rollup for LeanHub — their whoId appears in assignees,
 *  or among the supporters (2026-11-16: the hub lists those apart, under
 *  "Supporting"; every to-do count still reads assignees alone). The
 *  OPEN ones, and those closed in the last week (2026-12-29): every
 *  action a person ever closed came at each read, and none was drawn. */
export async function actionsForViewer(whoId: string): Promise<LtkAction[]> {
  await whenSettled();
  return visible((await rowsOfPerson(whoId)).map(actionFromRow));
}

/** The actions raised from ONE thing (a health check), closed or not. */
export async function actionsFromSource(source: string, sourceId: string): Promise<LtkAction[]> {
  await whenSettled();
  return visible((await allWhere(Ben_ltkactionsService.getAll, `${eq("ben_source", source)} and ${eq("ben_sourceid", sourceId)}`)).map(actionFromRow));
}

/** Every open action (not done / cancelled) — the whole-company scope,
 *  which no filter makes smaller. `onPage`: each page as it arrives, so
 *  the list paints while the rest loads (programme E13). */
export async function openActions(onPage?: (soFar: LtkAction[]) => void): Promise<LtkAction[]> {
  await whenSettled();
  if (!onPage) return await visible((await allWhere(Ben_ltkactionsService.getAll, OPEN_ACTIONS)).map(actionFromRow));
  const out: LtkAction[] = [];
  let skipToken: string | undefined;
  for (;;) {
    const result = await answered(Ben_ltkactionsService.getAll({ filter: OPEN_ACTIONS, maxPageSize: SCOPE_PAGE, ...(skipToken ? { skipToken } : {}) }));
    if (result.success === false) throw new Error(result.error?.message ?? "the actions could not be read");
    const page = result.data ?? [];
    out.push(...(await visible(page.map(actionFromRow))));
    onPage(out);
    const next = (result as { skipToken?: string }).skipToken;
    if (!next || page.length === 0 || out.length >= 50_000) return out;
    skipToken = next;
  }
}

/** How many rows the whole-company scope asks for at a time. */
const SCOPE_PAGE = 500;

/** Open actions this person RAISED (the personal plan's "Raised by you,
 *  held by others", 2026-12-24), from who raised each action
 *  (`ben_createdby`, stamped at the first save). Read only when that
 *  line is opened; whose they are is the plan's rule (`heldByOthers`). */
export async function actionsRaisedBy(whoId: string): Promise<LtkAction[]> {
  if (whoId === "") return [];
  await whenSettled();
  const rows = await allWhere(Ben_ltkactionsService.getAll, `${OPEN_ACTIONS} and ${eq("ben_createdby", whoId)}`);
  return visible(rows.map(actionFromRow));
}

/** The organisation scope, filtered BY THE SERVER (programme E13,
 *  2026-11-25): the open actions whose assignees sit at the org of
 *  `tokens` (actions/orgStamp.ts `scopeTokens`), and those RAISED there. Until
 *  2026-11-25 the scope read every open action in the environment and
 *  matched assignees to the roster in the browser. */
export async function openActionsInOrg(tokens: string[]): Promise<{ assigned: LtkAction[]; raised: LtkAction[]; unstamped: LtkAction[] }> {
  await whenSettled();
  const holds = (col: string) => `(${tokens.map((t) => `contains(${col}, '${odata(stampNeedle(t))}')`).join(" or ")})`;
  const [assigned, raised, unstamped] = await Promise.all([
    allWhere(Ben_ltkactionsService.getAll, `${OPEN_ACTIONS} and ${holds("ben_assigneeorgs")}`),
    allWhere(Ben_ltkactionsService.getAll, `${OPEN_ACTIONS} and ${holds("ben_raisedorg")}`),
    // rows from before the stamp: read whole and matched the old way by
    // the caller, until "Re-stamp actions" has emptied this set
    allWhere(Ben_ltkactionsService.getAll, `${OPEN_ACTIONS} and (ben_assigneeorgs eq null or ben_assigneeorgs eq '')`),
  ]);
  const [a, r, u] = await Promise.all([visible(assigned.map(actionFromRow)), visible(raised.map(actionFromRow)), visible(unstamped.map(actionFromRow))]);
  return { assigned: a, raised: r, unstamped: u };
}

/** The owners of boards whose Escalation viewer sources `boardId` — an
 *  escalated confidential action extends its visibility to them (Ben's
 *  decision 4, 2026-09-16). */
async function escalationTargetOwners(boardId: string): Promise<string[]> {
  if (boardId === "") return [];
  const [boards, layouts] = await memoRead("boards", "all", () => import("./boards").then((m) => Promise.all([m.listBoards(), m.boardLayouts("all")]))).catch(() => [[], []]);
  const layoutOf = new Map(layouts.map((l) => [l.boardId, l.manifestRaw]));
  const out: string[] = [];
  for (const b of boards) {
    const slots = parseManifest(layoutOf.get(b.boardId) ?? "").slots;
    // the board it reads (the pane's "Source"), or one it names
    const sources = slots.filter((s) => s.cardType === "EscalationViewer").some((s) => slotLinkSource(s).boardId === boardId || JSON.stringify((s.settings.config ?? {}) as Record<string, unknown>).includes(boardId));
    if (!sources) continue;
    const owner = parseMeetingInfo(b.occurrenceSettingsRaw)?.owner?.whoId ?? "";
    if (owner !== "") out.push(owner);
  }
  return out;
}

/** Stamp the creator and, for a confidential action, its visible set
 *  (creator + assignees + their managers + escalation targets). */
async function stampVisibility(action: LtkAction, boardId?: string): Promise<void> {
  const me = currentViewer()?.objectId ?? "";
  if (!action.createdBy && me !== "") action.createdBy = me;
  if (action.confidential !== true) {
    delete action.visibleTo;
    return;
  }
  const { managerOf } = await import("./people");
  const managers = new Map<string, string>();
  await inBatches(action.assignees, 4, async (x) => {
    managers.set(x.whoId, await managerOf(x.whoId).catch(() => ""));
  });
  const extra = action.escalated ? await escalationTargetOwners(boardId ?? "").catch(() => []) : [];
  action.visibleTo = visibleSetFor(action, (id) => managers.get(id) ?? "", extra);
}

let travelling = 0;
/** An action this window changed is on its way to the store. */
export const actionsTravelling = (): boolean => travelling > 0;

/** What one call of the write told. */
interface Told {
  wrote: number;
  ruled: boolean;
}

/** What a save asks others for (where each assignee sits, their managers,
 *  the initiative's endorsers), asked BEFORE the row is read and kept a
 *  minute: asked between the read and the write, a shared action of
 *  thirty people was open to being written over for more than a second. */
async function askFirst(action: LtkAction, boardId?: string): Promise<void> {
  await Promise.allSettled([
    stampsFor(action, boardId ?? "", false),
    action.status === "done" ? import("../actions/endorsement").then((m) => m.endorsementAtWrite(action)) : null,
    action.confidential === true ? import("./people").then((m) => inBatches(action.assignees, 4, async (x) => void (await m.managerOf(x.whoId)))) : null,
  ]);
}

/** One action written over its row as it stands. `base`: the action as
 *  the screen was handed it (absent = this screen's word stands). `seen`:
 *  the comments it was handed. */
async function writeOne(action: LtkAction, base: LtkAction | undefined, seen: LtkAction["comments"], boardId: string | undefined, told: Told, tries = 0): Promise<void> {
  const who = currentViewer();
  await askFirst(action, boardId);
  const read = () => firstWhere(Ben_ltkactionsService.getAll, eq("ben_actionid", action.id));
  // the row as it stands NOW — read once: what others wrote since this
  // screen loaded is merged in (comments since 2026-11-16, parts since
  // 2026-11-17, everything this screen did not touch since 2026-12-25),
  // and the endorsement backstop needs its status
  let existing = await read();
  // this read answers for the save before it, without waiting for its look
  const last = looks.get(action.id);
  looks.delete(action.id);
  if (last && existing && Date.now() < last.until && last.tries < AGAIN_AT_MOST && writtenOver(last.before, last.wrote, mapActionRow(existing))) {
    const redo: Told = { wrote: 0, ruled: false }; // no save of the caller's
    await writeOne(actionSnapshot(last.wrote), last.before, last.before.comments, last.boardId, redo, last.tries + 1);
    looks.delete(action.id);
    existing = await read();
  }
  const rowNow = existing ? mapActionRow(existing) : null;
  const before = rowNow ? actionSnapshot(rowNow) : null;
  const was = rowNow ? peopleOn(rowNow) : [];
  if (rowNow && base) keepOthersChanges(base, action, rowNow);
  // ANY action raised on an initiative board belongs to that initiative
  // (Ben, 2026-09-23) — stamped here, at the one write path, FROM THE
  // ACTION'S OWN KEY: a personal key is never re-linked from the
  // caller's board (action-link-review-2026-10-30, finding 6)
  const home = homeForStamp(action.instanceId, boardId);
  if (!action.initiativeId && home.startsWith("init-")) action.initiativeId = await initiativeIdForBoard(home);
  // the key decides when it names a channel (a link made in the dialog
  // moved the action — even from a card editor that passes ITS board)
  const asked = stampedBoard(action.instanceId, boardId);
  // …and a save that names no board, on a row with none, takes the
  // board its own key names (2026-12-22, issue 2): a problem's dialog
  // saved its actions with an empty board column, and the board never
  // listed them
  const stamped = boardWhenUnstamped(action.instanceId, asked, existing?.ben_boardid);
  if (rowNow) {
    // shared actions: lay only the parts THIS screen changed over the
    // row's — two people ticking their own parts must not undo each other
    action.assignees = mergeParts(rowNow.assignees, action.assignees, base?.assignees);
    // comments are everyone's: this screen's over the row's own, so a
    // save never drops what someone else wrote since it loaded
    action.comments = mergeComments(rowNow.comments, action.comments, who?.objectId ?? "", undefined, undefined, seen);
  }
  // a shared action closes only when EVERY part is done (2026-11-17),
  // the BACKSTOP — a road that closed it over outstanding parts is
  // put back open, against the parts as they stand now
  holdOpenUntilAllParts(action);
  // every part done = done, the BACKSTOP (2026-10-06) — a road that
  // marks parts without the rule still writes a closed action
  settleFromParts(action, { reopen: false });
  // endorsement, the BACKSTOP (2026-09-30): the dialog and the tick
  // apply the rule themselves; a road that could not (a kanban drop, a
  // screen opened before the rule was known, the last part of a shared
  // action ticked from a stale screen) is put right here, against the
  // status the row actually holds
  if (who && who.objectId !== "" && (action.status === "done" || action.verified !== undefined)) {
    const { endorsementAtWrite } = await import("../actions/endorsement");
    const ctx = await endorsementAtWrite(action);
    if (ctx?.on) {
      const prior = rowNow ? rowNow.status : null;
      if (applyEndorsementRule(action, prior, ctx, { whoId: who.objectId, who: who.name }, new Date().toISOString())) told.ruled = true;
    }
  }
  // when it was completed, and each part (issues 2 and 10): stamped at
  // the ONE write path, cleared on a reopen
  stampCompletion(action);
  // a save that names no board (the hub's) leaves the row's own standing:
  // without it, the owner of the board above dropped out of the set
  await stampVisibility(action, stamped ?? existing?.ben_boardid ?? home);
  // where its assignees sit and where it was raised (programme E13,
  // 2026-11-25): stamped at the ONE write path, so the organisation
  // scope is the server's filter. A stamp that cannot be worked out
  // (the roster did not answer) leaves the row's own as it was — a new
  // row then reads as unstamped and is found the old way.
  const orgs = await stampsFor(action, stamped ?? existing?.ben_boardid ?? home, existing === null).catch(() => null);
  // taken as the row is built: an edit made while the write travels
  // differs from it, and so is still to be saved
  const written = actionSnapshot(action);
  const fields = { ...actionToRow(action, stamped), ...(orgs ?? {}) };
  const guid = await writeKnown(Ben_ltkactionsService, existing, (row) => row.ben_ltkactionid, fields);
  // who is on it, as rows (2026-12-29): before the action counts as
  // saved, so one that failed here is written again by "Try again"
  await writePeople(action.id, guid, was, peopleOn(action));
  rememberRead(action, written);
  told.wrote += 1;
  if (before) lookFor(action.id, { before, wrote: mapActionRow(fields as Ben_ltkactions), boardId, tries });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(ACTION_SAVED_EVENT, { detail: written }));
}

/** Upsert the emitted set — one row per action, keyed by action id.
 *  `onlyChanged`: the caller hands over its whole list because one of
 *  them changed (a card emits its set). Those it did not change since it
 *  read them are neither read nor written: until 2026-12-25 one tick on
 *  a list of forty cost eighty calls, and laid forty old copies over
 *  whatever others had changed. A failure leaves the rest unsaved and
 *  still counted as changed, so the same call made again finishes.
 *  Returns how many rows were written. */
export async function upsertActions(
  actions: LtkAction[],
  boardId?: string,
  opts: { onlyChanged?: boolean } = {}
): Promise<number> {
  return await landing(async (told) => {
    for (const action of actions) {
      await inLane(action.id, async () => {
        const base = asRead(action);
        if (opts.onlyChanged === true && base !== undefined && sameAction(base, action)) return;
        // an object with no reading of its own cannot say what it was
        // handed: it takes no comment away
        await writeOne(action, base, readObjects.get(action)?.comments ?? [], boardId, told);
      });
    }
  });
}

/** Run writes of actions, and tell the rest of the app what they did. */
async function landing(work: (told: Told) => Promise<void>): Promise<number> {
  const told: Told = { wrote: 0, ruled: false };
  travelling++;
  try {
    await work(told);
  } finally {
    travelling--;
    if (told.wrote > 0) bumpChange("actions");
  }
  // the rule changed what the screen believes: open lists refresh
  if (told.ruled && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ACTION_RULED_EVENT));
    window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
  }
  return told.wrote;
}

// ---- a save that was written over (2026-12-31) -------------------------------
//
// The SDK cannot refuse a late write, so two people's saves can cross
// between one's read of the row and its write, and the later one puts back
// what it read. As a card's save is (store/openCard.ts), each save of an
// action is LOOKED FOR a moment later, all of them in one read; one that is
// not there is made again over the row as it then stands. Left open, as
// there: a person who closes the app within that moment.

interface Look {
  /** The row as the save read it. */
  before: LtkAction;
  /** What it wrote, as it is read back. */
  wrote: LtkAction;
  boardId: string | undefined;
  tries: number;
  /** When it is looked for: not before a save that crossed it can land. */
  at: number;
  /** From then on what the row holds is somebody's later change, and no
   *  save that crossed this one. */
  until: number;
}
const looks = new Map<string, Look>();
let lookTimer: ReturnType<typeof setTimeout> | null = null;
/** How soon after a save it is looked for; the rest is chance, so that a
 *  room of people whose saves crossed do not cross again. */
const LOOK_AFTER_MS = 1200;
const LOOK_SPREAD_MS = 1200;
const LOOK_UNTIL_MS = 20_000;
/** A save is made again this many times running. */
const AGAIN_AT_MOST = 8;

function lookFor(id: string, look: Omit<Look, "at" | "until">): void {
  looks.set(id, { ...look, at: Date.now() + LOOK_AFTER_MS + Math.random() * LOOK_SPREAD_MS, until: Date.now() + LOOK_UNTIL_MS });
  nextLook();
}

/** Tests only: a table put back as it was looks like a save written over. */
export function forgetLooks(): void {
  looks.clear();
}

/** One timer, for the first that is due. */
function nextLook(): void {
  if (lookTimer !== null) return;
  const next = Math.min(...[...looks.values()].map((l) => l.at));
  if (next !== Infinity) lookTimer = setTimeout(() => void lookNow(), Math.max(50, next - Date.now()));
}

async function lookNow(): Promise<void> {
  const due = [...looks].filter(([, l]) => l.at <= Date.now() + 100);
  for (let i = 0; i < due.length; i += 12) {
    const some = due.slice(i, i + 12);
    const rows = await allWhere(Ben_ltkactionsService.getAll, some.map(([id]) => eq("ben_actionid", id)).join(" or ")).catch(() => null);
    for (const [id, look] of some) {
      if (looks.get(id) !== look) continue; // saved again since: that save looked
      if (rows === null && Date.now() + 5000 < look.until) {
        look.at = Date.now() + 5000; // no answer: asked again
        continue;
      }
      const row = rows?.find((r) => r.ben_actionid === id);
      if (!row || look.tries >= AGAIN_AT_MOST || !writtenOver(look.before, look.wrote, mapActionRow(row))) {
        looks.delete(id);
        continue;
      }
      look.at = Infinity; // in hand
      const again = async () => {
        await landing((told) =>
          inLane(id, async () => {
            // a save made here meanwhile has looked, and put it right
            if (looks.get(id) !== look) return;
            looks.delete(id);
            await writeOne(actionSnapshot(look.wrote), look.before, look.before.comments, look.boardId, told, look.tries + 1).catch((err: unknown) => {
              looks.set(id, look); // for "Try again"
              throw err;
            });
          })
        );
        window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
      };
      // the person was told it was saved: if it cannot be, that is said
      void import("../prompts").then(({ guardSave }) => guardSave(`action|${id}`, `“${(look.wrote.description || look.wrote.issue || "an action").slice(0, 60)}”`, track(again()), () => track(again())));
    }
  }
  lookTimer = null;
  nextLook();
}

/** An initiative is CLOSED from the admin table (issue review
 *  2026-12-21, issue 2): every action of it still open, or waiting for
 *  an endorser, closes with it. Cancelled and done ones are left as they
 *  are. Each is read fresh by the write, as any action save is. Returns
 *  how many closed. */
export async function closeOpenActionsOf(i: { id: string; boardId: string }): Promise<number> {
  const open = (await actionsForInitiatives()).filter((a) => a.status !== "done" && a.status !== "cancelled" && actionBelongsTo(i, a));
  for (const a of open) await closeAsDone(a);
  if (open.length > 0) {
    bumpChange("actions");
    window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
  }
  return open.length;
}

/** The ONE way an action is closed for its owner by an administrator:
 *  done, PDCA closed, every person's part done, completion stamped. */
async function closeAsDone(a: LtkAction): Promise<void> {
  a.status = "done";
  a.pdca = "closed";
  for (const x of a.assignees) x.done = true;
  stampCompletion(a);
  await upsertWhere(Ben_ltkactionsService, eq("ben_actionid", a.id), (row) => row.ben_ltkactionid, actionToRow(a, undefined));
}

/** A NAMED set of actions is closed from the admin table (issue review
 *  2026-12-24, issues 4 and 16), as an initiative's are when it is
 *  closed. Only one that reads Open there closes: done, waiting for its
 *  endorser, or cancelled, it is left as it is. Each is read fresh, and
 *  `comment` adds one comment as it closes (where the work goes on).
 *  Returns the actions closed, as they were just before. */
export async function closeActionsById(ids: string[], comment?: (a: LtkAction) => LtkAction["comments"][number]): Promise<LtkAction[]> {
  const want = new Set(ids);
  const open = (await actionsForInitiatives()).filter((a) => want.has(a.id) && a.status !== "done" && a.status !== "verify" && a.status !== "cancelled");
  const before = open.map((a) => ({ ...a, assignees: a.assignees.map((x) => ({ ...x })), comments: [...a.comments] }));
  for (const a of open) {
    if (comment) a.comments = [...a.comments, comment(a)];
    await closeAsDone(a);
  }
  if (open.length > 0) {
    bumpChange("actions");
    window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
  }
  return before;
}

/** Endorsement was switched OFF on an initiative: what was waiting for an
 *  endorser closes (Ben, 2026-09-30). Returns how many closed. */
export async function closeAwaitingEndorsement(i: { id: string; boardId: string }): Promise<number> {
  // every one of them, those this person may not see too: the switch
  // closes what waits, and one passed over would wait for nobody
  await whenSettled();
  const rows = await allWhere(Ben_ltkactionsService.getAll, `ben_status eq 'verify' and (${eq("ben_initiativeid", i.id)}${i.boardId === "" ? "" : ` or startswith(ben_instanceid,'${odata(i.boardId)}:')`})`);
  const waiting = rows.map(actionFromRow).filter((a) => a.status === "verify" && actionBelongsTo(i, a));
  for (const a of waiting) {
    a.status = "done";
    a.pdca = "closed";
    for (const x of a.assignees) x.done = true;
    stampCompletion(a);
    await upsertWhere(Ben_ltkactionsService, eq("ben_actionid", a.id), (row) => row.ben_ltkactionid, actionToRow(a, undefined));
  }
  if (waiting.length > 0) bumpChange("actions");
  return waiting.length;
}
