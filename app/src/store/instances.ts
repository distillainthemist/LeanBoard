// Board Instance IO — instance creation with the four data policies and
// close-meeting with the shared-card SVG archive (master-leanboard.md
// recipes as tested TypeScript).

import type { Ben_ltkboardinstances } from "../generated/models/Ben_ltkboardinstancesModel";
import { Ben_ltkboardinstancesService } from "../generated/services/Ben_ltkboardinstancesService";
import { Ben_ltkcarddatasService } from "../generated/services/Ben_ltkcarddatasService";
import { getBoard } from "./boards";
import {
  CardRow,
  createInstanceRow,
  ensureLiveRow,
  liveRowsOf,
  rowsOfMeeting,
  stampArchive,
} from "./cards";
import { allWhere, eachTogether, eq, firstWhere, removeRow, settle } from "./dv";
import { shiftsOfSettings } from "../../../shared/schema/recurrence";
import { meetingKey, meetingThatLeft, sameMeeting } from "./meetingKey";
import { moveWords } from "./meetingWords";
import { parseManifest, serializeManifest } from "./mappers";
import { manifestNow } from "./cardPlaces";
import { finder } from "./placeRows";
import { places } from "./places";
import { PLANNED_FOR, plannedFor, withPlannedFor } from "./plannedFor";
import { archiveSlots, isActionSurface, isLinkCard, lockedCard, seedPlan } from "./policies";

export interface InstanceSummary {
  id: string; // GUID
  boardId: string;
  when: string; // ISO datetime
  status: "open" | "closed";
  isAdhoc: boolean;
  /** The time it was planned for, where it is held at another
   *  (plannedFor.ts). A list has it only from `listMeetings`. */
  planned?: string;
  /** Per-instance board override manifest ("" = use the board's own). */
  manifestRaw: string;
}

/** A meeting in a LIST of them: without its layout, which is as large as
 *  the board's own and is read when the meeting is opened
 *  (`readInstance`). A type of its own, so that nothing can take "not
 *  read" for "has none" and write over a layout. */
export type InstanceHead = Omit<InstanceSummary, "manifestRaw">;

const HEAD = ["ben_ltkboardinstanceid", "ben_boardid", "ben_when", "ben_status", "ben_isadhoc"];

function fromRow(row: Ben_ltkboardinstances): InstanceSummary {
  const planned = plannedFor(row.ben_settingsjson ?? "");
  return {
    id: row.ben_ltkboardinstanceid,
    boardId: row.ben_boardid ?? "",
    when: row.ben_when ?? "",
    status: row.ben_status === "closed" ? "closed" : "open",
    isAdhoc: row.ben_isadhoc === true,
    ...(planned !== "" ? { planned } : {}),
    manifestRaw: row.ben_manifestjson ?? "",
  };
}

/** A meeting's own layout (an adjusted meeting's, or the one kept as it
 *  closed) names organisations in its cards' settings as a board's does,
 *  and is brought to the names of today, with their ids, as a board's is
 *  (2026-12-30): a rename does not write to meetings. */
async function layoutNow(raw: string, boardId: string): Promise<string> {
  if (raw.trim() === "") return raw;
  const [book, board] = await Promise.all([places(), getBoard(boardId).catch(() => null)]);
  return book.empty ? raw : manifestNow(raw, book, finder(book), board?.site ?? "");
}
const withLayout = async (row: Ben_ltkboardinstances): Promise<InstanceSummary> => {
  const i = fromRow(row);
  return { ...i, manifestRaw: await layoutNow(i.manifestRaw, i.boardId) };
};

/** One meeting. null = its record is gone, and nothing else: a refused read
 *  throws. It used to come back as null too, and the card editor opened a
 *  closed meeting's card for writing, as if there were no meeting. */
export async function getInstance(id: string): Promise<InstanceSummary | null> {
  return readInstance(id);
}

/** A board's meetings, newest first, without their layouts. */
export async function listInstanceHeads(boardId: string): Promise<InstanceHead[]> {
  const rows = await allWhere(Ben_ltkboardinstancesService.getAll, eq("ben_boardid", boardId), HEAD, ["ben_when desc", "createdon asc"]);
  return rows.map((row) => {
    const { manifestRaw: _unread, ...head } = fromRow(row);
    return head;
  });
}

/** A board's meetings for its SCHEDULE: each that was moved, or started
 *  late, with the time it was planned for. That is in the meeting's copy
 *  of its settings, too large to bring for every meeting, so the few that
 *  hold it are asked for beside the list. Without that answer the list
 *  stands as it did before it was kept. */
export async function listMeetings(boardId: string): Promise<InstanceHead[]> {
  const [heads, moved] = await Promise.all([
    listInstanceHeads(boardId),
    allWhere(Ben_ltkboardinstancesService.getAll, `${eq("ben_boardid", boardId)} and contains(ben_settingsjson,'"${PLANNED_FOR}"')`, ["ben_ltkboardinstanceid", "ben_settingsjson"]).catch((err: unknown) => {
      console.warn("the meetings that were moved could not be read", err);
      return [];
    }),
  ]);
  const at = new Map(moved.map((r) => [r.ben_ltkboardinstanceid, plannedFor(r.ben_settingsjson ?? "")]));
  return heads.map((i) => ((at.get(i.id) ?? "") !== "" ? { ...i, planned: at.get(i.id) } : i));
}

/** One meeting with its layout, read now. null = it is gone; a refused
 *  read throws, so it is never taken for a meeting with no layout. */
export async function readInstance(id: string): Promise<InstanceSummary | null> {
  const row = await firstWhere(Ben_ltkboardinstancesService.getAll, `ben_ltkboardinstanceid eq ${id}`, [...HEAD, "ben_settingsjson", "ben_manifestjson"]);
  return row ? withLayout(row) : null;
}

/** A board's instances WITH their layouts: the gate snapshots, whose
 *  marker is kept in there. A meeting's board asks for the heads. */
export async function listInstances(boardId: string): Promise<InstanceSummary[]> {
  const rows = await allWhere(Ben_ltkboardinstancesService.getAll, eq("ben_boardid", boardId), [...HEAD, "ben_manifestjson"], ["ben_when desc"]);
  return Promise.all(rows.map(withLayout));
}

/**
 * Create a meeting instance and seed every slot's Card Data row per its
 * policy. "Previous" is the latest instance by scheduled datetime — the
 * carry chain follows the meeting, never the crew.
 *
 * A meeting somebody else started since this board was opened is
 * ANSWERED, not made twice (2026-12-29): two people with the board open
 * each got a record, and each wrote in their own. Two presses in the same
 * second are settled by Dataverse's key on `ben_meetingkey`: the second is
 * refused, looks again, and is given the first one's.
 *
 * `planned`: the time it was planned for, when it is started on a later
 * day. A place in the schedule whose meeting was moved is answered with
 * that meeting: the board that asked was opened before the move.
 */
export async function createInstance(
  boardId: string,
  whenIso: string,
  adhoc = false,
  planned = ""
): Promise<InstanceHead> {
  const [heads, board] = await Promise.all([listMeetings(boardId), getBoard(boardId)]);
  if (!board) throw new Error(`unknown board ${boardId}`);
  const manifest = parseManifest(board.manifestRaw);
  const meeting = { when: whenIso, isAdhoc: adhoc };
  const shifts = shiftsOfSettings(board.occurrenceSettingsRaw);
  const already = sameMeeting(heads, meeting, shifts) ?? meetingThatLeft(heads, planned !== "" ? { when: planned, isAdhoc: false } : meeting, shifts);
  if (already) return await seeded(already, manifest.slots);

  // the carry chain follows the scheduled cadence — ad-hoc records are
  // neither carry sources nor influenced by being newest
  const previous = heads.find((i) => i.when < whenIso && !i.isAdhoc) ?? null;

  // what its cards start from is read while the record is made
  const sources = seedSources(boardId, manifest.slots, previous);
  sources.catch(() => undefined); // said below, where it is waited for

  const away = planned !== "" && meetingKey({ when: planned, isAdhoc: false }, shifts) !== meetingKey(meeting, shifts);
  const record = {
    ben_name: `${board.name} — ${whenIso.slice(0, 16).replace("T", " ")}`,
    ben_boardid: boardId,
    ben_meetingkey: meetingKey(meeting, shifts),
    ben_when: whenIso,
    ben_status: "open",
    ben_isadhoc: adhoc,
    ben_settingsjson: withPlannedFor(board.occurrenceSettingsRaw, away ? planned : ""),
    "ben_Board@odata.bind": `/ben_ltkboards(${board.id})`,
  };
  let result = await Ben_ltkboardinstancesService.create(record as never);
  if (result.success === false) {
    // refused: somebody's press landed between our look and our write,
    // or something else is wrong, and only looking again tells which
    const theirs = sameMeeting(await listInstanceHeads(boardId), meeting, shifts);
    if (theirs) return await seeded(theirs, manifest.slots);
    if (await keyPutRight(boardId, meeting, shifts)) result = await Ben_ltkboardinstancesService.create(record as never);
  }
  const created = settle(result, "create");
  const instance = created.data ? fromRow(created.data) : null;
  if (!instance) throw new Error("instance create returned no row");
  try {
    await seedInstanceRows(boardId, manifest.slots, instance, await sources);
  } catch (err) {
    await dropHalfMade(instance.id);
    throw err;
  }
  return instance;
}

/** A ritual whose first shift starts before six kept its morning meetings
 *  under the NIGHT's key until 2026-12-31, and its evening ones under the
 *  day's: such a record stands in the way of the other shift's. It is
 *  given its own key, and the write it refused can be made again. */
async function keyPutRight(boardId: string, meeting: { when: string; isAdhoc: boolean }, shifts: ReturnType<typeof shiftsOfSettings>): Promise<boolean> {
  const wanted = meetingKey(meeting, shifts);
  const row = await firstWhere(Ben_ltkboardinstancesService.getAll, `${eq("ben_boardid", boardId)} and ${eq("ben_meetingkey", wanted)}`, HEAD);
  const own = row ? meetingKey(fromRow(row), shifts) : wanted;
  if (!row || own === wanted) return false;
  settle(await Ben_ltkboardinstancesService.update(row.ben_ltkboardinstanceid, { ben_meetingkey: own }), "update");
  return true;
}

/** A colleague's meeting, once its cards are there: the record is made
 *  first and its cards after it, so one opened in those seconds showed
 *  some of them missing. Waited for only while the record is new; what
 *  is still not there after a few looks is opened as it stands. */
async function seeded(head: InstanceHead, slots: ReturnType<typeof parseManifest>["slots"]): Promise<InstanceHead> {
  const row = await firstWhere(Ben_ltkboardinstancesService.getAll, `ben_ltkboardinstanceid eq ${head.id}`, ["createdon"]);
  const age = Date.now() - new Date(row?.createdon ?? "").getTime();
  if (!(Math.abs(age) < 60_000)) return head;
  const wanted = slots.filter((s) => !isActionSurface(s)).map((s) => s.cardId);
  for (let look = 0; look < 8; look++) {
    const there = new Set((await allWhere(Ben_ltkcarddatasService.getAll, `_ben_instance_value eq ${head.id}`, ["ben_cardid"])).map((r) => r.ben_cardid));
    if (wanted.every((id) => there.has(id))) break;
    await new Promise((r) => setTimeout(r, 700));
  }
  return head;
}

/** Half a meeting (or a gate's snapshot) is taken away again, so that
 *  trying again starts clean: left there, it would be found and opened
 *  with cards missing. As far as it can be: the connection that failed
 *  may refuse this too, and "Reset this meeting" then puts it right. */
async function dropHalfMade(instanceGuid: string): Promise<void> {
  await clearRows(instanceGuid).catch(() => undefined);
  await removeRow(Ben_ltkboardinstancesService, instanceGuid).catch(() => undefined);
}

/** Every card row of one meeting, deleted. */
async function clearRows(instanceGuid: string): Promise<void> {
  const rows = await allWhere(Ben_ltkcarddatasService.getAll, `_ben_instance_value eq ${instanceGuid}`, ["ben_ltkcarddataid"]);
  await eachTogether(rows, (row) => removeRow(Ben_ltkcarddatasService, row.ben_ltkcarddataid));
}

/** What a meeting's cards start from: the board's living rows and the
 *  meeting before it. */
interface SeedSources {
  living: CardRow[];
  before: CardRow[];
}

/** Two reads, together (2026-12-29: it was up to two a card). */
async function seedSources(boardId: string, slots: ReturnType<typeof parseManifest>["slots"], previous: { id: string } | null): Promise<SeedSources> {
  const carries = previous !== null && slots.some((s) => !isActionSurface(s) && !isLinkCard(s) && seedPlan(s).copyFromPrevious);
  const [living, before] = await Promise.all([liveRowsOf(boardId), carries && previous ? rowsOfMeeting(previous.id) : []]);
  return { living, before };
}

/** Seed every slot's Card Data row per its policy (create + reset), the
 *  cards made together. */
async function seedInstanceRows(
  boardId: string,
  slots: ReturnType<typeof parseManifest>["slots"],
  instance: { id: string },
  from: SeedSources
): Promise<void> {
  await eachTogether(
    slots.filter((slot) => !isActionSurface(slot)), // live actions table, no document
    async (slot) => {
      if (isLinkCard(slot)) {
        // no document of its own — the empty instance row is purely the
        // close-meeting archive target (the source's svg is stamped onto it)
        await createInstanceRow(instance.id, boardId, slot.cardId, slot.cardType, "", "");
        return;
      }
      const plan = seedPlan(slot);
      const template = from.living.find((r) => r.cardId === plan.cardId);
      if (plan.ensureLiveRow) {
        if (!template) await ensureLiveRow(boardId, plan.cardId, plan.cardType);
        // the per-instance row exists purely as the SVG archive target
        await createInstanceRow(instance.id, boardId, plan.cardId, plan.cardType, "", "");
        return;
      }
      // a Read only card is changed in the setup and nowhere else, so each
      // meeting takes it from there, never from the meeting before
      const standard = lockedCard(slot.settings) && (template?.outputJson ?? "") !== "";
      const carried = plan.copyFromPrevious && !standard ? from.before.find((r) => r.cardId === plan.cardId) : undefined;
      let outputJson = carried?.outputJson ?? "";
      let tileSvg = carried?.tileSvg ?? "";
      // standard content: the card's live (instance-less) row is its
      // design-time template — the standard agenda etc. It seeds clear
      // cards every meeting and carry cards that have nothing to carry.
      if (outputJson === "") {
        outputJson = template?.outputJson ?? "";
        if (tileSvg === "") tileSvg = template?.tileSvg ?? "";
      }
      await createInstanceRow(instance.id, boardId, plan.cardId, plan.cardType, outputJson, tileSvg);
    }
  );
}

/** Save (or clear, with "") the instance's board-override manifest. */
export async function saveInstanceManifest(
  instanceGuid: string,
  manifestRaw: string,
  boardId = ""
): Promise<void> {
  settle(await Ben_ltkboardinstancesService.update(instanceGuid, { ben_manifestjson: await layoutNow(manifestRaw, boardId) }), "update");
}

/**
 * Close the meeting: stamp the shared-card SVG archive, and FREEZE the board
 * composition onto the instance.
 *
 * A closed meeting with no override of its own re-renders from the board's
 * CURRENT manifest, so taking a card off the board (archiving it, or moving
 * it) silently rewrote what every past meeting appeared to have shown — the
 * tile images survived in their rows with nothing left to display them. That
 * contradicts the rule the rest of the archive keeps: a closed meeting shows
 * what it showed. Snapshotting the manifest at close costs a few KB per
 * instance and makes the record whole. (The archive list itself is a
 * design-time concept, so it is not part of the snapshot.)
 *
 * "Closed" and the layout are ONE write, and the last (2026-12-29). The
 * meeting used to be marked closed first: a layout Dataverse refused was
 * lost, nobody was told, and it was never tried again. Refused now, the
 * meeting stays open and the next visit to its board closes it.
 */
export async function closeInstance(head: InstanceHead): Promise<void> {
  // as it stands: a colleague's board may have closed it a moment ago,
  // and its pictures are the ones of that moment
  const [instance, board] = await Promise.all([readInstance(head.id), getBoard(head.boardId)]);
  if (!instance || instance.status === "closed") return;
  if (!board) {
    settle(await Ben_ltkboardinstancesService.update(instance.id, { ben_status: "closed" }), "update");
    return;
  }
  const manifest = parseManifest(board.manifestRaw);
  // closed before (it has the layout kept then), it keeps every picture
  // it has: a meeting put right weeks later took those of today
  await stampArchive(instance.id, instance.boardId, archiveSlots(manifest.slots), instance.manifestRaw.trim() !== "");
  settle(
    await Ben_ltkboardinstancesService.update(instance.id, {
      ben_status: "closed",
      ...(instance.manifestRaw.trim() === "" ? { ben_manifestjson: serializeManifest({ ...manifest, archivedSlots: [] }) } : {}),
    }),
    "update"
  );
}

/** Reopen a closed meeting so its cards can be edited again. */
export async function reopenInstance(instanceGuid: string): Promise<void> {
  settle(await Ben_ltkboardinstancesService.update(instanceGuid, { ben_status: "open" }), "update");
}

/**
 * Reset a meeting back to its newly created state: delete the instance's
 * Card Data rows and reseed them per the data policies (carry, standard
 * content, links), exactly as createInstance would.
 */
export async function resetInstance(instance: InstanceHead): Promise<void> {
  const [board, heads] = await Promise.all([getBoard(instance.boardId), listInstanceHeads(instance.boardId)]);
  if (!board) throw new Error(`unknown board ${instance.boardId}`);
  const previous = heads.find((i) => i.when < instance.when && !i.isAdhoc && i.id !== instance.id) ?? null;
  const slots = parseManifest(board.manifestRaw).slots;
  // read BEFORE anything is cleared: a read that fails leaves the meeting
  const sources = await seedSources(instance.boardId, slots, previous);
  await clearRows(instance.id);
  await seedInstanceRows(instance.boardId, slots, instance, sources);
  // a per-meeting adjusted layout resets along with the content
  await saveInstanceManifest(instance.id, "");
}

/** A move onto a meeting that has its own record. `message` is for the
 *  person. */
export class MeetingTaken extends Error {}

/** Move a meeting record to a new scheduled datetime. A day that has its
 *  own record already is refused: the schedule shows one record a
 *  meeting, so the other would be out of reach. */
export async function rescheduleInstance(
  instance: InstanceHead,
  whenIso: string
): Promise<void> {
  const [board, heads, row] = await Promise.all([
    getBoard(instance.boardId),
    listInstanceHeads(instance.boardId),
    firstWhere(Ben_ltkboardinstancesService.getAll, `ben_ltkboardinstanceid eq ${instance.id}`, ["ben_ltkboardinstanceid", "ben_settingsjson"]),
  ]);
  const shifts = shiftsOfSettings(board?.occurrenceSettingsRaw ?? "");
  const to = { when: whenIso, isAdhoc: instance.isAdhoc };
  if (sameMeeting(heads, to, shifts, instance.id)) throw new MeetingTaken("That day already has a meeting with its own record.");
  // the time it was FIRST planned for stays with it, however often it is
  // moved; put back in its place, it is where it was planned
  const had = row?.ben_settingsjson ?? "";
  const first = plannedFor(had) || instance.when.slice(0, 16);
  const away = !instance.isAdhoc && meetingKey({ when: first, isAdhoc: false }, shifts) !== meetingKey(to, shifts);
  const settings = withPlannedFor(had, away ? first : "");
  const fields = {
    ben_when: whenIso,
    ben_meetingkey: meetingKey(to, shifts),
    ben_name: `${board?.name ?? instance.boardId} — ${whenIso.slice(0, 16).replace("T", " ")}`,
    ...(settings !== had ? { ben_settingsjson: settings } : {}),
  };
  const moved = await Ben_ltkboardinstancesService.update(instance.id, fields);
  if (moved.success === false && (await keyPutRight(instance.boardId, to, shifts))) settle(await Ben_ltkboardinstancesService.update(instance.id, fields), "update");
  else settle(moved, "update");
  // the words typed on its row go with it (2026-12-31)
  await moveWords(instance.boardId, instance, to, shifts);
}

// ---- gate snapshots (initiative boards, P6e) --------------------------------
// Approving a gate stamps a CLOSED instance carrying a copy of the live
// rows (output + tile svg) and a gate marker in its manifest JSON — the
// board can then be viewed as it stood at each gate. Forward-only.

export interface GateSnapshot {
  id: string;
  stage: string;
  at: string; // yyyy-mm-dd
}

export async function createGateSnapshot(
  boardId: string,
  stageName: string,
  manifestRaw: string,
  rows: { cardId: string; cardType: string; outputJson: string; tileSvg: string }[]
): Promise<void> {
  const board = await getBoard(boardId);
  if (!board) return;
  let manifest: Record<string, unknown> = {};
  try {
    manifest = JSON.parse(manifestRaw || "{}") as Record<string, unknown>;
  } catch {
    /* the marker still rides an otherwise empty manifest */
  }
  const at = new Date().toISOString();
  const created = settle(await Ben_ltkboardinstancesService.create({
    ben_name: `Gate — ${stageName} · ${at.slice(0, 10)}`,
    ben_boardid: boardId,
    ben_when: at,
    ben_status: "closed",
    ben_isadhoc: true,
    ben_manifestjson: JSON.stringify({ ...manifest, gate: { stage: stageName, at: at.slice(0, 10) } }),
    "ben_Board@odata.bind": `/ben_ltkboards(${board.id})`,
  } as never), "create");
  const instance = created.data ? fromRow(created.data) : null;
  if (!instance) throw new Error("snapshot create returned no row");
  try {
    await eachTogether(rows, (r) => createInstanceRow(instance.id, boardId, r.cardId, r.cardType, r.outputJson, r.tileSvg));
  } catch (err) {
    await dropHalfMade(instance.id);
    throw err;
  }
}

/** The gate marker, when an instance is a snapshot ("" stage = not one). */
export function gateMarkerOf(inst: InstanceSummary): GateSnapshot | null {
  try {
    const m = JSON.parse(inst.manifestRaw || "{}") as { gate?: { stage?: unknown; at?: unknown } };
    if (m.gate && typeof m.gate.stage === "string" && m.gate.stage !== "") {
      return { id: inst.id, stage: m.gate.stage, at: typeof m.gate.at === "string" ? m.gate.at : inst.when.slice(0, 10) };
    }
  } catch {
    /* not a snapshot */
  }
  return null;
}
