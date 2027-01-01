// Card Data IO — the per-instance rows and the shared-policy live rows
// (blank instance + boardId), plus the card save loop (outputJSON +
// tile svg in one update).

import type { Ben_ltkcarddatas } from "../generated/models/Ben_ltkcarddatasModel";
import { whenSettled } from "./inflight";
import { answered } from "./reads";
import { Ben_ltkcarddatasService } from "../generated/services/Ben_ltkcarddatasService";
import { allWhere, eachTogether, eq, firstWhere, settle } from "./dv";
import { rowKey } from "./meetingKey";
import { forCard } from "../../../shared/schema/docMerge";
import { CardRowLite } from "./tiles";

export interface CardRow {
  id: string;
  cardId: string;
  instanceId: string; // "" = live row
  outputJson: string;
  tileSvg: string;
}

function fromRow(row: Ben_ltkcarddatas): CardRow {
  return {
    id: row.ben_ltkcarddataid,
    cardId: row.ben_cardid,
    instanceId: row._ben_instance_value ?? "",
    // the ONE place a stored document is handed out (two people on one
    // card, 2026-12-29): every piece has its id before any card reads it
    outputJson: forCard(row.ben_outputjson ?? ""),
    tileSvg: row.ben_tilesvg ?? "",
  };
}

export function toLite(rows: CardRow[]): CardRowLite[] {
  return rows.map((r) => ({ cardId: r.cardId, instanceId: r.instanceId, tileSvg: r.tileSvg }));
}

// A MEETING READS ITS OWN CARDS (2026-12-29). Until then one read took
// every row of the board: a year of a weekly meeting's documents and
// pictures, to show one of them. The living rows and one meeting's are
// asked for apart; another card's documents without their pictures.
const ROW = ["ben_ltkcarddataid", "ben_cardid", "_ben_instance_value", "ben_outputjson", "ben_tilesvg"];
const DOCUMENT = ROW.filter((c) => c !== "ben_tilesvg");

/** A board's LIVING rows: what belongs to no meeting. */
export async function liveRowsOf(boardId: string): Promise<CardRow[]> {
  await whenSettled(); // a card's save from the screen just left lands first
  const rows = await allWhere(Ben_ltkcarddatasService.getAll, `_ben_instance_value eq null and ${eq("ben_boardid", boardId)}`, ROW);
  return rows.map(fromRow);
}

/** ONE meeting's rows (or one gate snapshot's). */
export async function rowsOfMeeting(instanceGuid: string): Promise<CardRow[]> {
  await whenSettled();
  const rows = await allWhere(Ben_ltkcarddatasService.getAll, `_ben_instance_value eq ${instanceGuid}`, ROW);
  return rows.map(fromRow);
}

/** One card's documents at its NEWEST meetings, newest first: enough of
 *  them to hold `need` that say something. `newestFirst` is the board's
 *  meetings. Two reads at most: a handful of meetings, and the card's
 *  whole past only where those were empty. No pictures come. */
export async function newestDocuments(boardId: string, cardId: string, newestFirst: { id: string; when: string }[], need: number): Promise<(CardRow & { when: string })[]> {
  if (newestFirst.length === 0) return [];
  await whenSettled();
  const when = new Map(newestFirst.map((i) => [i.id, i.when]));
  const read = async (filter: string) =>
    (await allWhere(Ben_ltkcarddatasService.getAll, filter, DOCUMENT))
      .map(fromRow)
      .filter((r) => r.instanceId !== "")
      .map((r) => ({ ...r, when: when.get(r.instanceId) ?? "" }))
      .sort((a, b) => b.when.localeCompare(a.when));
  const first = newestFirst.slice(0, Math.min(20, Math.max(5, need * 2)));
  const rows = await read(`${eq("ben_cardid", cardId)} and (${first.map((i) => `_ben_instance_value eq ${i.id}`).join(" or ")})`);
  if (first.length === newestFirst.length || rows.filter((r) => r.outputJson.trim() !== "").length >= need) return rows;
  return read(`${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)} and _ben_instance_value ne null`);
}

/** Live rows across every initiative board (P6c metric rollup) —
 *  one query; the caller joins them to manifests. */
export async function rowsForInitiativeBoards(): Promise<(CardRow & { boardId: string })[]> {
  await whenSettled();
  // the living rows alone: the gates' snapshots were read and thrown away
  const rows = await allWhere(Ben_ltkcarddatasService.getAll, "_ben_instance_value eq null and startswith(ben_boardid,'init-')", [...ROW, "ben_boardid"]);
  return rows.map((r) => ({ ...fromRow(r), boardId: r.ben_boardid ?? "" }));
}

export async function instanceRow(
  instanceGuid: string,
  cardId: string
): Promise<CardRow | null> {
  await whenSettled();
  const row = await firstWhere(
    Ben_ltkcarddatasService.getAll,
    `_ben_instance_value eq ${instanceGuid} and ${eq("ben_cardid", cardId)}`
  );
  return row ? fromRow(row) : null;
}

export async function liveRow(boardId: string, cardId: string): Promise<CardRow | null> {
  await whenSettled();
  const row = await firstWhere(
    Ben_ltkcarddatasService.getAll,
    `_ben_instance_value eq null and ${eq("ben_boardid", boardId)} and ${eq("ben_cardid", cardId)}`
  );
  return row ? fromRow(row) : null;
}

export async function createInstanceRow(
  instanceGuid: string,
  boardId: string,
  cardId: string,
  cardType: string,
  outputJson: string,
  tileSvg: string
): Promise<void> {
  settle(
    await Ben_ltkcarddatasService.create({
      "ben_Instance@odata.bind": `/ben_ltkboardinstances(${instanceGuid})`,
      ben_boardid: boardId,
      ben_rowkey: rowKey(instanceGuid, cardId),
      ben_cardid: cardId,
      ben_cardtype: cardType,
      ben_name: cardId,
      ben_outputjson: outputJson,
      ben_tilesvg: tileSvg,
    } as never),
    "create"
  );
}

export async function ensureLiveRow(
  boardId: string,
  cardId: string,
  cardType: string
): Promise<void> {
  const existing = await liveRow(boardId, cardId);
  if (existing) return;
  const result = await Ben_ltkcarddatasService.create({
    ben_boardid: boardId,
    ben_rowkey: rowKey("", cardId),
    ben_cardid: cardId,
    ben_cardtype: cardType,
    ben_name: cardId,
  } as never);
  // refused because somebody else's landed a moment ago is no failure:
  // the row is there (the key on ben_rowkey, 2026-12-29)
  if (result.success === false && (await liveRow(boardId, cardId))) return;
  settle(result, "create");
}

/** One row by its GUID — the rollup write-back's fresh read. null = gone. */
export async function cardRowById(rowGuid: string): Promise<CardRow | null> {
  await whenSettled();
  const result = await answered(Ben_ltkcarddatasService.get(rowGuid));
  if (result.success === false) {
    throw new Error(`Dataverse read failed: ${result.error?.message ?? "unknown error"}`);
  }
  return result.data ? fromRow(result.data) : null;
}

/** The document exactly as it is stored, its saves' marks with it: what a
 *  save is laid over (store/openCard.ts). null = the record is gone. It
 *  never waits for writes to settle: it is part of one. */
export async function storedDocument(rowGuid: string): Promise<string | null> {
  const result = await answered(Ben_ltkcarddatasService.get(rowGuid, { select: ["ben_ltkcarddataid", "ben_outputjson"] }));
  if (result.success === false) {
    throw new Error(`Dataverse read failed: ${result.error?.message ?? "unknown error"}`);
  }
  return result.data ? (result.data.ben_outputjson ?? "") : null;
}

/** Write a card's document, its picture, or both; null leaves that one as
 *  it is. ONLY `openCard` calls it: a document written without being laid
 *  over the stored one takes everybody else's work with it. */
export async function saveCard(
  rowGuid: string,
  outputJson: string | null,
  tileSvg: string | null
): Promise<void> {
  const result = await Ben_ltkcarddatasService.update(rowGuid, {
    ...(outputJson !== null ? { ben_outputjson: outputJson } : {}),
    // oversized exports fall back to the default tile rather than failing
    ...(tileSvg !== null ? { ben_tilesvg: tileSvg.length <= 190000 ? tileSvg : "" } : {}),
  });
  // a REFUSED write resolves; until 2026-12-25 nobody looked, and the
  // card said "saved 10:42" over work that was not kept
  if (result.success === false) {
    throw new Error(`Dataverse write failed: ${result.error?.message ?? "unknown error"}`);
  }
}

/** A meeting's row of a card that has just become Shared, whose content is
 *  now the living record's: empty, as a meeting begun while it is Shared
 *  has it (policyMoved.ts). Its picture comes when the meeting closes. */
export async function emptyMeetingRow(rowGuid: string): Promise<void> {
  settle(await Ben_ltkcarddatasService.update(rowGuid, { ben_outputjson: "", ben_tilesvg: "" }), "update");
}

/**
 * A meeting being closed takes the picture of each shared card, and of
 * each linked card's source, as they are now. Two reads for the board's
 * own and one for each other board's card, then the pictures together
 * (2026-12-29: it was up to three requests a card, one card at a time).
 *
 * A picture it already has is KEPT (2026-12-31): correcting a word in an
 * old meeting closed it again with the figures of today. Such a card's row
 * is made empty and only a close writes to it, so what it holds is the
 * picture of the first close. One with a document of its own was made when
 * the card was not shared yet: its first close takes the shared picture.
 */
export async function stampArchive(
  instanceGuid: string,
  boardId: string,
  /** `from`: a linked card's SOURCE; null = this board's living row. */
  stamps: { cardId: string; from: { boardId: string; cardId: string } | null }[],
  /** The meeting was closed before. */
  again = false
): Promise<void> {
  if (stamps.length === 0) return;
  await whenSettled();
  const elsewhere = stamps.filter((x) => x.from !== null && x.from.boardId !== boardId);
  const [targets, living, sources] = await Promise.all([
    allWhere(
      Ben_ltkcarddatasService.getAll,
      `_ben_instance_value eq ${instanceGuid} and (${stamps.map((x) => eq("ben_cardid", x.cardId)).join(" or ")})`,
      ["ben_ltkcarddataid", "ben_cardid", "ben_tilesvg", "ben_outputjson"]
    ),
    stamps.length > elsewhere.length
      ? allWhere(Ben_ltkcarddatasService.getAll, `_ben_instance_value eq null and ${eq("ben_boardid", boardId)}`, ["ben_cardid", "ben_tilesvg"])
      : [],
    Promise.all(elsewhere.map((x) => liveRow(x.from!.boardId, x.from!.cardId))),
  ]);
  const pictures = stamps.flatMap((x) => {
    const target = targets.find((r) => r.ben_cardid === x.cardId);
    const at = elsewhere.indexOf(x);
    const svg = at >= 0 ? (sources[at]?.tileSvg ?? "") : (living.find((r) => r.ben_cardid === (x.from?.cardId ?? x.cardId))?.ben_tilesvg ?? "");
    const has = target !== undefined && (target.ben_tilesvg ?? "") !== "" && (again || (target.ben_outputjson ?? "") === "");
    return target && !has && svg !== "" ? [{ id: target.ben_ltkcarddataid, svg }] : [];
  });
  await eachTogether(pictures, async (x) => settle(await Ben_ltkcarddatasService.update(x.id, { ben_tilesvg: x.svg }), "update"));
}
