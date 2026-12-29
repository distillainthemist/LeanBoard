// Harness stand-in for src/store/series (no Dataverse): an in-memory cell
// store with the same surface the grid uses.
import { bumpChange, READINGS_TOPIC } from "../src/store/changes";
export interface SeriesCell { key: string; date: string; shift: string; value: string; long?: string }
type Kept = Map<string, SeriesCell & { boardId: string; cardId: string }>;
/** One store for the two windows of twopeople.html (dataverseStub.ts). */
const held = (globalThis as unknown as { window?: { parent?: { __harnessSeries?: Kept } } }).window?.parent?.__harnessSeries;
const cells: Kept = held ?? new Map();
const k = (b: string, c: string, x: { key: string; date: string; shift: string }) => `${b}|${c}|${x.key}|${x.date}|${x.shift}`;
export function seed(boardId: string, cardId: string, list: SeriesCell[]): void {
  for (const c of list) cells.set(k(boardId, cardId, c), { ...c, boardId, cardId });
}
export async function listSeries(boardId: string, cardId: string, from: string, to: string): Promise<SeriesCell[]> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && c.date >= from && c.date <= to);
}
export async function listSeriesByPrefix(boardId: string, cardId: string, prefix: string, to: string): Promise<SeriesCell[]> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && c.key.startsWith(prefix) && c.date <= to);
}
export async function hasAnySeries(): Promise<boolean> { return true; }
export async function countReadings(boardId: string, cardId: string): Promise<number> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && !c.key.startsWith("spec:") && c.value !== "").length;
}
export async function allReadings(boardId: string, cardId: string): Promise<SeriesCell[]> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && !c.key.startsWith("spec:") && c.value !== "");
}
export async function deleteSeriesAt(boardId: string, cardId: string): Promise<number> {
  const mine = [...cells.entries()].filter(([, c]) => c.boardId === boardId && c.cardId === cardId);
  for (const [key] of mine) cells.delete(key);
  console.log("deleteSeriesAt", boardId, cardId, mine.length);
  return mine.length;
}
const travelling = new Map<string, number>();
export const seriesUnsaved = (boardId: string, cardId: string): boolean => (travelling.get(`${boardId}|${cardId}`) ?? 0) > 0;
export async function applySeries(boardId: string, cardId: string, put: SeriesCell[], del: SeriesCell[] = []): Promise<void> {
  const at = `${boardId}|${cardId}`;
  travelling.set(at, (travelling.get(at) ?? 0) + 1);
  await new Promise((r) => setTimeout(r, 150));
  travelling.set(at, (travelling.get(at) ?? 1) - 1);
  for (const c of put) cells.set(k(boardId, cardId, c), { ...c, boardId, cardId });
  for (const c of del) cells.delete(k(boardId, cardId, c));
  bumpChange(READINGS_TOPIC);
  console.log("applySeries", boardId, cardId, put, del);
}
export async function retrySeries(): Promise<void> {
  /* nothing fails here */
}
export async function latestSeriesCell(boardId: string, cardId: string, key = ""): Promise<SeriesCell | null> {
  const mine = [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && c.value !== "" && (key !== "" ? c.key === key : !c.key.startsWith("spec:")));
  mine.sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1));
  return mine.pop() ?? null;
}
export async function listBoardSeries(boardId: string, from: string, to: string): Promise<(SeriesCell & { cardId: string })[]> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.date >= from && c.date <= to);
}
export async function listBoardSpec(boardId: string, prefix: string, to: string): Promise<(SeriesCell & { cardId: string })[]> {
  return [...cells.values()].filter((c) => c.boardId === boardId && c.key.startsWith(prefix) && c.date <= to);
}
export async function listNewestByPrefix(boardId: string, cardId: string, prefix: string, to: string, top: number): Promise<SeriesCell[]> {
  const mine = [...cells.values()].filter((c) => c.boardId === boardId && c.cardId === cardId && c.key.startsWith(prefix) && c.date <= to);
  mine.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.key < b.key ? 1 : -1));
  return mine.slice(0, top);
}
export const PLACES_A_READ = 20;
export async function listSeriesAt(places: { boardId: string; cardId: string }[], from: string, to: string): Promise<(SeriesCell & { boardId: string; cardId: string })[]> {
  return [...cells.values()].filter((c) => places.some((p) => p.boardId === c.boardId && p.cardId === c.cardId) && c.date >= from && c.date <= to);
}
export async function listSpecAt(places: { boardId: string; cardId: string }[], prefix: string, to: string): Promise<(SeriesCell & { boardId: string; cardId: string })[]> {
  return (await listSeriesAt(places, "", to)).filter((c) => c.key.startsWith(prefix));
}
