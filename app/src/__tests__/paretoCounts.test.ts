import { describe, expect, it } from "vitest";
import { paretoCounts, windowRow } from "../store/paretoCounts";
import { SeriesCell, sumsByKey } from "../store/seriesMap";

const D = "2026-12-29";
const cell = (key: string, value: number, shift = "-", date = D): SeriesCell => ({ key, date, shift, value: String(value) });
/** The store: one row a key, a day and a shift. */
const store = (...cells: SeriesCell[]) => {
  const rows = new Map(cells.map((c) => [`${c.key}|${c.date}|${c.shift}`, c]));
  return { put: (c: SeriesCell) => void rows.set(`${c.key}|${c.date}|${c.shift}`, c), all: () => [...rows.values()], sum: () => sumsByKey([...rows.values()]) };
};

describe("a Pareto several people count on", () => {
  it("every press is counted, whoever made it", () => {
    const s = store(cell("a", 4));
    const [ann, bo] = [paretoCounts(s.all(), D), paretoCounts(s.all(), D)];
    for (let i = 0; i < 3; i++) s.put(ann.press("a"));
    for (let i = 0; i < 2; i++) s.put(bo.press("a"));
    expect(s.sum()).toEqual({ a: 9 });
    expect(ann.totals()).toEqual({ a: 7 });
    expect(paretoCounts(s.all(), D).totals()).toEqual({ a: 9 });
  });
  it("a typed count sets the total this window sees, over presses too", () => {
    const s = store(cell("a", 2), cell("a", 5, "+abc"), cell("a", 10, "-", "2026-12-28"));
    const ann = paretoCounts(s.all(), D);
    s.put(ann.typed("a", -4));
    expect(s.sum()).toEqual({ a: 13 });
    // the day is what it changes, and the day never goes below nothing
    s.put(ann.typed("a", -9));
    expect(s.sum()).toEqual({ a: 10 });
    s.put(ann.press("a"));
    expect(s.sum()).toEqual({ a: 11 });
  });
  it("a press made while another typed is still one more", () => {
    const s = store(cell("a", 5));
    const [ann, bo] = [paretoCounts(s.all(), D), paretoCounts(s.all(), D)];
    s.put(bo.typed("a", 3));
    s.put(ann.press("a"));
    expect(s.sum()).toEqual({ a: 9 });
  });
  it("a new category starts at what was typed", () => {
    const s = store();
    s.put(paretoCounts([], D).typed("n", 6));
    expect(s.sum()).toEqual({ n: 6 });
  });
  it("a window's row name fits the column and is not one in use", () => {
    let k = 0;
    const seq = [0, 0, 0, 0.1, 0.1, 0.1];
    expect(windowRow(["+000"], () => seq[k++])).toBe("+333");
    expect(windowRow()).toMatch(/^\+[0-9a-z]{3}$/);
  });
});
