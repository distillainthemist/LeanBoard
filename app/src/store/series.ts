// Card Series IO — the rolling time-keyed data behind the series cards
// (Conditions, SQDPC; later KPI, Pareto, StatusTile). One row per datum,
// windowed reads by date range, cell upserts/deletes keyed by
// (boardId, cardId, seriesKey, date, shift). See
// docs/leanboard-card-series-plan.md and store/seriesMap.ts for the pure
// document-key conversions.

import type { Ben_ltkcardserieses } from "../generated/models/Ben_ltkcardseriesesModel";
import { trackRead } from "./reads";
import { bumpChange, READINGS_TOPIC } from "./changes";
import { Ben_ltkcardseriesesService } from "../generated/services/Ben_ltkcardseriesesService";
import { currentViewer } from "../runtime";
import { allWhere, eq, firstWhere, odata } from "./dv";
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

/** Delete EVERYTHING a location holds: its readings and the plan /
 *  limit rows beside them. For a metric removed for good — never a
 *  value driver's series. Returns how many rows went. */
export async function deleteSeriesAt(boardId: string, cardId: string): Promise<number> {
  if (boardId === "" || cardId === "") return 0;
  const rows = await allWhere(Ben_ltkcardseriesesService.getAll, `${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`, ["ben_ltkcardseriesid"]);
  const CHUNK = 10;
  for (let i = 0; i < rows.length; i += CHUNK) {
    await Promise.all(rows.slice(i, i + CHUNK).map((r) => Ben_ltkcardseriesesService.delete(r.ben_ltkcardseriesid)));
  }
  if (rows.length > 0) bumpChange(READINGS_TOPIC);
  return rows.length;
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
      await Ben_ltkcardseriesesService.update(existing.ben_ltkcardseriesid, {
        ben_value: c.value,
        ...long,
        ben_who: who,
      });
    }
    return;
  }
  await Ben_ltkcardseriesesService.create({
    ben_name: `${cardId} ${c.key} ${c.date}${c.shift === "-" ? "" : " " + c.shift}`,
    ben_boardid: boardId,
    ben_cardid: cardId,
    ben_serieskey: c.key,
    ben_date: c.date,
    ben_shift: c.shift,
    ben_value: c.value,
    ...long,
    ben_who: who,
  } as never);
}

async function deleteCell(boardId: string, cardId: string, c: SeriesCell): Promise<void> {
  const existing = await firstWhere(
    Ben_ltkcardseriesesService.getAll,
    cellFilter(boardId, cardId, c),
    ["ben_ltkcardseriesid"]
  );
  if (existing) await Ben_ltkcardseriesesService.delete(existing.ben_ltkcardseriesid);
}

/** Apply an edit's write set (chunked so a bulk seed doesn't stampede). */
export async function applySeries(
  boardId: string,
  cardId: string,
  put: SeriesCell[],
  del: SeriesCell[] = []
): Promise<void> {
  const CHUNK = 10;
  const ops = [
    ...put.map((c) => () => putCell(boardId, cardId, c)),
    ...del.map((c) => () => deleteCell(boardId, cardId, c)),
  ];
  try {
    for (let i = 0; i < ops.length; i += CHUNK) {
      await Promise.all(ops.slice(i, i + CHUNK).map((f) => f()));
    }
  } finally {
    // a reading changed (even a write that failed part-way may have
    // landed some): a mounted screen's charts are behind (report 2,
    // 2026-12-08 — every reading in the app is written through here)
    if (ops.length > 0) bumpChange(READINGS_TOPIC);
  }
}
