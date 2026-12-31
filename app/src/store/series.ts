// Card Series IO — the rolling time-keyed data behind the series cards
// (Conditions, SQDPC; later KPI, Pareto, StatusTile). One row per datum,
// windowed reads by date range, cell upserts/deletes keyed by
// (boardId, cardId, seriesKey, date, shift). See
// docs/leanboard-card-series-plan.md and store/seriesMap.ts for the pure
// document-key conversions.

import type { Ben_ltkcardserieses } from "../generated/models/Ben_ltkcardseriesesModel";
import { trackRead } from "./reads";
import { bumpChange, READINGS_TOPIC } from "./changes";
import { track } from "./inflight";
import { Ben_ltkcardseriesesService } from "../generated/services/Ben_ltkcardseriesesService";
import { currentViewer } from "../runtime";
import { allWhere, eq, firstWhere, odata, removeRow } from "./dv";
import {
  KeyedCell,
  latestReading,
  partitionSeries,
  SeriesCell,
  SeriesWindowReq,
  unionWindow,
} from "./seriesMap";

/** The plan / limit rows' key prefix (shared/schema/specSeries.ts). */
const SPEC_PREFIX = "spec:";

function fromRow(row: Ben_ltkcardserieses): SeriesCell {
  return {
    key: row.ben_serieskey ?? "",
    date: (row.ben_date ?? "").slice(0, 10),
    shift: row.ben_shift ?? "-",
    value: row.ben_value ?? "",
    ...((row.ben_valuejson ?? "") !== "" ? { long: row.ben_valuejson as string } : {}),
  };
}

function cellFilter(boardId: string, cardId: string, c: SeriesCell): string {
  return [
    eq("ben_boardid", boardId),
    eq("ben_cardid", cardId),
    eq("ben_serieskey", c.key),
    `ben_date eq ${c.date}`,
    eq("ben_shift", c.shift),
  ].join(" and ");
}

// ---- batched reads ----
//
// A board opens every series card at once — five of them on a full board,
// each asking for its own window — so the reads arrive together and used to
// cost one round trip each. They are coalesced here rather than at the call
// sites: the mounters stay unchanged, and the card editor gets the same
// benefit for free.
//
// Requests that land in the same microtask are merged into ONE query over
// the union of their windows, filtered to just the cards asked for, then
// split back up by partitionSeries. Each caller sees exactly the rows it
// would have seen alone.

interface PendingRead extends SeriesWindowReq {
  resolve: (cells: SeriesCell[]) => void;
  reject: (err: unknown) => void;
}

const pendingReads = new Map<string, PendingRead[]>();

async function flushReads(boardId: string): Promise<void> {
  const batch = pendingReads.get(boardId) ?? [];
  pendingReads.delete(boardId);
  if (batch.length === 0) return;
  const window = unionWindow(batch);
  if (!window) return;
  try {
    const cardIds = [...new Set(batch.map((r) => r.cardId))];
    const cardFilter = cardIds.map((id) => eq("ben_cardid", id)).join(" or ");
    const rows = await allWhere(
      Ben_ltkcardseriesesService.getAll,
      `${eq("ben_boardid", boardId)} and (${cardFilter}) ` +
        `and ben_date ge ${window.from} and ben_date le ${window.to}`
    );
    const keyed: KeyedCell[] = rows.map((row) => ({
      ...fromRow(row),
      cardId: row.ben_cardid ?? "",
    }));
    const split = partitionSeries(keyed, batch);
    batch.forEach((req, i) => req.resolve(split[i]));
  } catch (err) {
    for (const req of batch) req.reject(err);
  }
}

/** The window's cells (dates inclusive). Coalesced — see above. */
export function listSeries(
  boardId: string,
  cardId: string,
  from: string,
  to: string
): Promise<SeriesCell[]> {
  return new Promise<SeriesCell[]>((resolve, reject) => {
    const batch = pendingReads.get(boardId);
    if (batch) {
      batch.push({ cardId, from, to, resolve, reject });
      return;
    }
    pendingReads.set(boardId, [{ cardId, from, to, resolve, reject }]);
    // microtask, not a timer: every card on a board mounts in one
    // synchronous render pass, so they are all queued by the time this runs
    queueMicrotask(() => {
      void flushReads(boardId);
    });
  });
}

/** The cells whose key starts with `prefix`, dated ≤ `to` — the spec
 *  history (grid entry): sparse points that carry forward, so the read
 *  runs from the beginning of time rather than a window. */
export async function listSeriesByPrefix(boardId: string, cardId: string, prefix: string, to: string): Promise<SeriesCell[]> {
  const rows = await allWhere(
    Ben_ltkcardseriesesService.getAll,
    `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)} and startswith(ben_serieskey,'${odata(prefix)}') and ben_date le ${to}`
  );
  return rows.map(fromRow);
}

/** The NEWEST cells whose key starts with `prefix`, dated ≤ `to`, at
 *  most `top` of them, newest first (the Capture list, issue review
 *  2026-12-21: a list that grows for years is read from its newest end,
 *  never whole). Two cells of one day come in key order, newest key
 *  first: the list's keys carry the moment they were made. */
export async function listNewestByPrefix(boardId: string, cardId: string, prefix: string, to: string, top: number): Promise<SeriesCell[]> {
  const where = `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)} and startswith(ben_serieskey,'${odata(prefix)}') and ben_date le ${to}`;
  // a read off the common road: counted by hand (store/reads.ts)
  const r = await trackRead(Ben_ltkcardseriesesService.getAll({ filter: where, orderBy: ["ben_date desc", "ben_serieskey desc"], top: Math.max(1, Math.min(500, top)) }));
  if (r.success === false) throw new Error(typeof (r as { error?: { message?: string } }).error?.message === "string" ? (r as { error: { message: string } }).error.message : "the list could not be read");
  return ((r.data ?? []) as Ben_ltkcardserieses[]).map(fromRow);
}

/** The newest READING at a location — its latest non-spec cell with a
 *  value — or null when it has none (2026-11-22: readings are read in a
 *  window now, and a metric with nothing inside it still shows its last
 *  value). `key`: the one key readings are stored under (a driver's
 *  "actual"); without it, the newest fifty cells are looked through,
 *  because an own metric's readings carry ids of their own and the plan
 *  rows beside them may be dated later. */
export async function latestSeriesCell(boardId: string, cardId: string, key = ""): Promise<SeriesCell | null> {
  const where = `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}${key !== "" ? ` and ${eq("ben_serieskey", key)}` : ""}`;
  // a read off the common road: counted by hand (store/reads.ts)
  const r = await trackRead(Ben_ltkcardseriesesService.getAll({ filter: where, orderBy: ["ben_date desc"], top: key !== "" ? 5 : 50 }));
  if (r.success === false) return null;
  const cells = ((r.data ?? []) as Ben_ltkcardserieses[]).map(fromRow);
  return latestReading(cells, key);
}

/** Every cell of a "board" between two dates, each with its card — ONE
 *  read where a read per card was made (a priority's own metrics all
 *  live at board "priority"). Spec rows inside the window come too. */
export async function listBoardSeries(boardId: string, from: string, to: string): Promise<KeyedCell[]> {
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and ben_date ge ${from} and ben_date le ${to}`);
  return rows.map((row) => ({ ...fromRow(row), cardId: row.ben_cardid ?? "" }));
}

/** Every spec row (plan, forecast, limits) of a "board" up to a date,
 *  each with its card: the sparse history that carries forward, so it is
 *  read from the beginning. */
export async function listBoardSpec(boardId: string, prefix: string, to: string): Promise<KeyedCell[]> {
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and startswith(ben_serieskey,'${odata(prefix)}') and ben_date le ${to}`);
  return rows.map((row) => ({ ...fromRow(row), cardId: row.ben_cardid ?? "" }));
}

/** Where readings are kept: a board (or "vdt", "priority") and a card. */
export interface SeriesPlace {
  boardId: string;
  cardId: string;
}

/** The most places one request names: its address must stay short. */
export const PLACES_A_READ = 20;

async function readPlaces(places: SeriesPlace[], and: string): Promise<(KeyedCell & SeriesPlace)[]> {
  if (places.length === 0) return [];
  const where = places.map((p) => `(${eq("ben_boardid", p.boardId)} and ${eq("ben_cardid", p.cardId)})`).join(" or ");
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `(${where}) and ${and}`, ["ben_boardid", "ben_cardid", "ben_serieskey", "ben_date", "ben_shift", "ben_value", "ben_valuejson"]);
  return rows.map((row) => ({ ...fromRow(row), boardId: row.ben_boardid ?? "", cardId: row.ben_cardid ?? "" }));
}

/** The cells of SEVERAL places between two dates, in one read: at most
 *  `PLACES_A_READ` of them. */
export function listSeriesAt(places: SeriesPlace[], from: string, to: string): Promise<(KeyedCell & SeriesPlace)[]> {
  return readPlaces(places, `ben_date ge ${from} and ben_date le ${to}`);
}

/** The plan and limit rows of several places up to a date, in one read. */
export function listSpecAt(places: SeriesPlace[], prefix: string, to: string): Promise<(KeyedCell & SeriesPlace)[]> {
  return readPlaces(places, `startswith(ben_serieskey,'${odata(prefix)}') and ben_date le ${to}`);
}

/** True when the card has ANY series rows (migration guard). */
export async function hasAnySeries(boardId: string, cardId: string): Promise<boolean> {
  const row = await firstWhere(
    Ben_ltkcardseriesesService.getAll,
    `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`,
    ["ben_ltkcardseriesid"]
  );
  return row !== null;
}

/** How many READINGS a location holds — its cells with a value, the
 *  plan / limit rows beside them (`spec:` keys) not counted. Asked
 *  before a metric is removed (programme C8, 2026-11-24). */
export async function countReadings(boardId: string, cardId: string): Promise<number> {
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`, ["ben_ltkcardseriesid", "ben_serieskey", "ben_value"]);
  return rows.filter((r) => !(r.ben_serieskey ?? "").startsWith(SPEC_PREFIX) && (r.ben_value ?? "") !== "").length;
}

/** Every reading a location holds, as stored: which words a picklist's
 *  readings have (its editor asks, 2026-12-29). */
export async function allReadings(boardId: string, cardId: string): Promise<SeriesCell[]> {
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`, ["ben_ltkcardseriesid", "ben_serieskey", "ben_date", "ben_shift", "ben_value", "ben_valuejson"]);
  return rows.map(fromRow).filter((c) => !c.key.startsWith(SPEC_PREFIX) && c.value !== "");
}

/** Delete EVERYTHING a location holds: its readings and the plan /
 *  limit rows beside them. For a metric removed for good — never a
 *  value driver's series. Returns how many rows went. */
export async function deleteSeriesAt(boardId: string, cardId: string): Promise<number> {
  if (boardId === "" || cardId === "") return 0;
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`, ["ben_ltkcardseriesid"]);
  const CHUNK = 10;
  try {
    for (let i = 0; i < rows.length; i += CHUNK) {
      await Promise.all(rows.slice(i, i + CHUNK).map((r) => removeRow(Ben_ltkcardseriesesService, r.ben_ltkcardseriesid)));
    }
  } finally {
    // some may have gone before one was refused
    if (rows.length > 0) bumpChange(READINGS_TOPIC);
  }
  return rows.length;
}

/** A REFUSED write resolves with success:false; it does not reject. Until
 *  2026-12-25 nothing here looked, and a refused mark read as saved. */
function landed(result: unknown): void {
  const r = result as { success?: boolean; error?: { message?: string } } | null | undefined;
  if (r && r.success === false) throw new Error(`Dataverse write failed: ${r.error?.message ?? "unknown error"}`);
}

/** Upsert one cell (find by the key tuple, update or create). */
async function putCell(boardId: string, cardId: string, c: SeriesCell): Promise<void> {
  const who = currentViewer()?.objectId ?? "";
  const existing = await firstWhere(
    Ben_ltkcardseriesesService.getAll,
    cellFilter(boardId, cardId, c),
    ["ben_ltkcardseriesid", "ben_value", ...(c.long !== undefined ? ["ben_valuejson"] : [])]
  );
  // the long column is written only by a cell that carries one
  const long = c.long !== undefined ? { ben_valuejson: c.long } : {};
  if (existing) {
    if ((existing.ben_value ?? "") !== c.value || (c.long !== undefined && (existing.ben_valuejson ?? "") !== c.long)) {
      landed(
        await Ben_ltkcardseriesesService.update(existing.ben_ltkcardseriesid, {
          ben_value: c.value,
          ...long,
          ben_who: who,
        })
      );
    }
    return;
  }
  landed(await Ben_ltkcardseriesesService.create({
    ben_name: `${cardId} ${c.key} ${c.date}${c.shift === "-" ? "" : " " + c.shift}`,
    ben_boardid: boardId,
    ben_cardid: cardId,
    ben_serieskey: c.key,
    ben_date: c.date,
    ben_shift: c.shift,
    ben_value: c.value,
    ...long,
    ben_who: who,
  } as never));
}

async function deleteCell(boardId: string, cardId: string, c: SeriesCell): Promise<void> {
  const existing = await firstWhere(
    Ben_ltkcardseriesesService.getAll,
    cellFilter(boardId, cardId, c),
    ["ben_ltkcardseriesid"]
  );
  if (existing) await removeRow(Ben_ltkcardseriesesService, existing.ben_ltkcardseriesid);
}

/** What waits to be written for one card, by cell: the LAST word on a
 *  cell is the only one kept. */
interface Lane {
  waiting: Map<string, { c: SeriesCell; del: boolean }>;
  /** The batch that has not begun: whatever is added now goes with it. */
  next: Promise<void> | null;
  /** The last batch asked for, begun or not. */
  tail: Promise<void> | null;
}
const lanes = new Map<string, Lane>();
/** A mark or reading of this card is not in the store yet. */
export const seriesUnsaved = (boardId: string, cardId: string): boolean => lanes.has(`${boardId}|${cardId}`);
const CHUNK = 10;

async function runBatch(boardId: string, cardId: string, lane: Lane): Promise<void> {
  lane.next = null; // from here on, a new edit is the NEXT batch's
  const batch = [...lane.waiting];
  lane.waiting = new Map();
  if (batch.length === 0) return;
  let failure: unknown = null;
  /** Kept for the next write or `retrySeries`, unless the person has
   *  changed that cell again since. */
  const keep = (k: string, op: { c: SeriesCell; del: boolean }) => {
    if (!lane.waiting.has(k)) lane.waiting.set(k, op);
  };
  try {
    for (let i = 0; i < batch.length; i += CHUNK) {
      const part = batch.slice(i, i + CHUNK);
      const done = await Promise.allSettled(part.map(([, op]) => (op.del ? deleteCell(boardId, cardId, op.c) : putCell(boardId, cardId, op.c))));
      done.forEach((r, n) => {
        if (r.status === "fulfilled") return;
        failure ??= r.reason;
        keep(part[n][0], part[n][1]);
      });
      // nothing in the chunk landed: the connection is gone, not one cell
      if (done.every((r) => r.status === "rejected")) {
        for (const [k, op] of batch.slice(i + CHUNK)) keep(k, op);
        break;
      }
    }
  } finally {
    // a reading changed (even a write that failed part-way may have
    // landed some): a mounted screen's charts are behind (report 2,
    // 2026-12-08 — every reading in the app is written through here)
    bumpChange(READINGS_TOPIC);
  }
  if (failure !== null) throw failure instanceof Error ? failure : new Error(String(failure));
}

function runLane(boardId: string, cardId: string, lane: Lane): Promise<void> {
  if (lane.next) return lane.next;
  const run = () => runBatch(boardId, cardId, lane);
  const p: Promise<void> = lane.tail ? lane.tail.then(run, run) : run();
  // a batch that has already begun cleared `next` itself
  if (lane.tail) lane.next = p;
  lane.tail = p;
  const over = () => {
    if (lane.tail !== p) return;
    lane.tail = null;
    if (lane.waiting.size === 0) lanes.delete(`${boardId}|${cardId}`);
  };
  p.then(over, over);
  // tracked: a board opened next waits for the last mark to land
  return track(p);
}

/**
 * Apply an edit's write set (chunked so a bulk seed doesn't stampede).
 *
 * ONE BATCH AT A TIME FOR A CARD, and one word for a cell (2026-12-25).
 * Each tap used to start its own read-then-write, unordered: two quick
 * taps on a mark (none, good, issue) could both find no row and both
 * create one, or land the wrong way round, and the next person saw the
 * first tap. What is tapped while a batch travels waits for it, and only
 * the last value of each cell is then written. Cells that fail are kept
 * and go with the card's next write, or with `retrySeries`.
 */
export async function applySeries(
  boardId: string,
  cardId: string,
  put: SeriesCell[],
  del: SeriesCell[] = []
): Promise<void> {
  // nothing new to write: what failed before still goes
  if (put.length + del.length === 0) return retrySeries(boardId, cardId);
  const id = `${boardId}|${cardId}`;
  let lane = lanes.get(id);
  if (!lane) lanes.set(id, (lane = { waiting: new Map(), next: null, tail: null }));
  const cell = (c: SeriesCell) => `${c.key}|${c.date}|${c.shift}`;
  for (const c of put) {
    const was = lane.waiting.get(cell(c));
    // a value with no long part says nothing about the long part waiting
    const long = c.long ?? (was && !was.del ? was.c.long : undefined);
    lane.waiting.set(cell(c), { c: long !== undefined ? { ...c, long } : c, del: false });
  }
  for (const c of del) lane.waiting.set(cell(c), { c, del: true });
  return runLane(boardId, cardId, lane);
}

/** Write again what failed for a card. Nothing kept: nothing done. */
export async function retrySeries(boardId: string, cardId: string): Promise<void> {
  const lane = lanes.get(`${boardId}|${cardId}`);
  if (lane && lane.waiting.size > 0) await runLane(boardId, cardId, lane);
}
