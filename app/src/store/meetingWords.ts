// The words typed on a meeting's row in the schedule (its topic, chair,
// notetaker: the ritual's "Row columns"). They were asked for and kept
// nowhere until 2026-12-31 (Ben: "Make them save").
//
// Each word is ONE dated entry (ben_ltkcardseries) of the board: the
// column, the meeting's day, and its shift. So a PLANNED meeting has them
// before it has a record, two people never write over each other's, and no
// table was added. A meeting that is moved takes its words with it.

import { type MeetingInstance, shiftAt, type Shifts } from "../../../shared/schema/recurrence";
import { whenSettled } from "./inflight";
import { applySeries, listSeries } from "./series";
import type { SeriesCell } from "./seriesMap";

/** Not a card: the place a board's row words are kept under. */
export const WORDS_CARD = "meeting-rows";
/** What an entry holds (`ben_value`). */
export const WORD_MAX = 400;

interface Meeting {
  when: string; // yyyy-mm-ddTHH:MM…
  isAdhoc: boolean;
}

/** Where a meeting's words stand: its day; the shift where the ritual runs
 *  two; an ad-hoc meeting by its own minute. The rule of `meetingKey`, so
 *  a meeting has the same place before and after it is started. */
export function wordsAt(m: Meeting, shifts: Shifts | null): { date: string; shift: string } {
  const date = m.when.slice(0, 10);
  if (m.isAdhoc) return { date, shift: m.when.slice(11, 16).replace(":", "") || "-" };
  if (shifts === null) return { date, shift: "-" };
  return { date, shift: shiftAt(shifts, date, Number(m.when.slice(11, 13)), Number(m.when.slice(14, 16))) === "day" ? "D" : "N" };
}

const ofRow = (i: MeetingInstance, shifts: Shifts | null) => wordsAt({ when: `${i.date}T${i.time}`, isAdhoc: i.adhoc }, shifts);

/** The rows with their words on them. */
export function withWords(rows: MeetingInstance[], words: SeriesCell[], shifts: Shifts | null): MeetingInstance[] {
  if (words.length === 0) return rows;
  return rows.map((i) => {
    const at = ofRow(i, shifts);
    const mine = words.filter((w) => w.date === at.date && w.shift === at.shift);
    return mine.length === 0 ? i : { ...i, values: { ...i.values, ...Object.fromEntries(mine.map((w) => [w.key, w.value])) } };
  });
}

/** The entry one box of a row writes. */
export function wordCell(i: MeetingInstance, key: string, value: string, shifts: Shifts | null): SeriesCell {
  return { key, ...ofRow(i, shifts), value: value.slice(0, WORD_MAX) };
}

export async function readWords(boardId: string, from: string, to: string): Promise<SeriesCell[]> {
  await whenSettled(); // a word typed a moment ago lands first
  return listSeries(boardId, WORDS_CARD, from, to);
}

export const saveWord = (boardId: string, cell: SeriesCell): Promise<void> => applySeries(boardId, WORDS_CARD, [cell]);

/** What moving a meeting does to its words: they are written at its new
 *  place and cleared at the old one. Cleared and not deleted, so a move
 *  tried again after a failure finds the same thing to do. */
export function movedWords(all: SeriesCell[], from: { date: string; shift: string }, to: { date: string; shift: string }): SeriesCell[] {
  if (from.date === to.date && from.shift === to.shift) return [];
  return all
    .filter((w) => w.date === from.date && w.shift === from.shift && w.value !== "")
    .flatMap((w) => [{ ...w, ...to }, { ...w, value: "" }]);
}

export async function moveWords(boardId: string, from: Meeting, to: Meeting, shifts: Shifts | null): Promise<void> {
  const a = wordsAt(from, shifts);
  const cells = movedWords(await readWords(boardId, a.date, a.date), a, wordsAt(to, shifts));
  // the new place first: a failure between the two leaves both, not neither
  const isNew = (c: SeriesCell) => c.value !== "";
  if (cells.length === 0) return;
  await applySeries(boardId, WORDS_CARD, cells.filter(isNew));
  await applySeries(boardId, WORDS_CARD, cells.filter((c) => !isNew(c)));
}
