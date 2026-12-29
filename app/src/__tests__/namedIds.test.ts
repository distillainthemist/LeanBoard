// A named thing keeps its identity when it is reworded (Ben,
// 2026-12-29): the rule, and a picklist's readings under it.

import { describe, expect, it } from "vitest";
import { findNamed, idsOf, retyped, wasAfter } from "../../../shared/schema/namedIds";
import { lostWords, optionAt, optionIds, optionsWithIdentity, readingOf, readingsPerOption, stampOf, takesWord, wordedCells } from "../../../shared/schema/optionReadings";
import { editOptions, EditOption, optionNotes, rewordedSays, savedOptions, SavedOption } from "../improvement/optionsModel";
import { parseMetricOptions } from "../improvement/templateModel";
import { driverDiffStatePoints, parseTracking } from "../improvement/vdt/model";
import { parseCardTracking } from "../../../controls/KpiTrendCard/tracking";
import { partitionSeries } from "../store/seriesMap";

const minter = (): (() => string) => {
  let n = 0;
  return () => `new-${++n}`;
};
const OLD: SavedOption[] = [
  { label: "On track", state: "green" },
  { label: "Delayed", state: "amber" },
  { label: "Off track", state: "red" },
];
const saveAs = (before: SavedOption[], change: (o: EditOption[]) => void): SavedOption[] => {
  const o = editOptions(before);
  change(o);
  return optionsWithIdentity(savedOptions(o), before, minter());
};

describe("ids", () => {
  it("a thing stored without one gets the same id by every reader, whatever the case", () => {
    expect(idsOf("o", [{ name: "On  Track " }])).toEqual(idsOf("o", [{ name: "on track" }]));
  });
  it("one made from words never takes an id another holds", () => {
    const ids = idsOf("o", [{ id: "o:late", name: "Overdue" }, { name: "Late" }, { name: "late" }]);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe("o:late");
  });
  it("a reference is found by its id, then by an earlier word, then by its word", () => {
    const list = [{ id: "a", name: "Blue", was: ["Red"] }, { id: "b", name: "Red" }];
    expect(findNamed("p", list, { id: "b", name: "Red" })).toBe(1);
    expect(findNamed("p", list, { name: "Red" })).toBe(0);
    expect(findNamed("p", list, { id: "gone", name: "blue" })).toBe(0);
    expect(findNamed("p", list, { name: "Green" })).toBe(-1);
    expect(findNamed("p", list, { name: " " })).toBe(-1);
  });
  it("earlier words never hold the word it has now, and none twice", () => {
    expect(wasAfter(["A", "B"], "a", "B")).toEqual(["A"]);
  });
});

describe("words typed over a list", () => {
  const before = [{ id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" }];
  it("one reworded in its place is the same thing", () => {
    expect(retyped("p", before, ["A", "Blue", "C"], minter())).toEqual([{ id: "1", name: "A" }, { id: "2", name: "Blue", was: ["B"] }, { id: "3", name: "C" }]);
  });
  it("moved words are the same things", () => {
    expect(retyped("p", before, ["C", "A", "B"], minter()).map((x) => x.id)).toEqual(["3", "1", "2"]);
  });
  it("one added is new, one taken out is gone", () => {
    expect(retyped("p", before, ["A", "B", "C", "D"], minter()).map((x) => x.id)).toEqual(["1", "2", "3", "new-1"]);
    expect(retyped("p", before, ["A", "C"], minter()).map((x) => x.id)).toEqual(["1", "3"]);
  });
});

describe("a picklist's readings follow their option", () => {
  it("an old reading, with no id, reads in the option's new words", () => {
    const now = saveAs(OLD, (o) => (o[1].label = "At risk"));
    expect(now[1]).toMatchObject({ label: "At risk", was: ["Delayed"] });
    expect(wordedCells({ kind: "picklist", options: now }, [{ value: "Delayed" }, { value: "On track" }]).map((c) => c.value)).toEqual(["At risk", "On track"]);
  });
  it("a new reading follows its id through two rewordings", () => {
    const t0 = { kind: "picklist", options: OLD };
    const made = readingOf(t0, "Delayed");
    expect(made.long).toBeDefined();
    const one = saveAs(OLD, (o) => (o[1].label = "At risk"));
    const two = saveAs(one, (o) => (o[1].label = "Slipping"));
    expect(wordedCells({ kind: "picklist", options: two }, [made])[0].value).toBe("Slipping");
  });
  it("two options that swap words swap nothing under them", () => {
    const now = saveAs(OLD, (o) => {
      o[0].label = "Off track";
      o[2].label = "On track";
    });
    expect(optionAt(now, { value: "On track" })).toBe(0);
    expect(optionAt(now, { value: "Off track" })).toBe(2);
  });
  it("an option removed and one added under the same words is found by the words", () => {
    const now = saveAs(OLD, (o) => {
      o.splice(1, 1);
      o.push({ label: "Delayed", state: "red" });
    });
    expect(now[2].id).toBe("new-1");
    expect(wordedCells({ kind: "picklist", options: now }, [readingOf({ kind: "picklist", options: OLD }, "Delayed")])[0].value).toBe("Delayed");
  });
  it("a stamp an older build left under a new word says nothing", () => {
    const cell = { value: "On track", long: stampOf(optionIds(OLD)[2], "Off track") };
    expect(optionAt(OLD, cell)).toBe(0);
  });
  it("is the same asked twice, and leaves plan rows, numbers and other metrics alone", () => {
    const t = { kind: "picklist", options: saveAs(OLD, (o) => (o[1].label = "At risk")) };
    const once = wordedCells(t, [{ value: "Delayed" }, { value: "12.5" }, { value: "" }]);
    expect(wordedCells(t, once)).toEqual(once);
    expect(once.map((c) => c.value)).toEqual(["At risk", "12.5", ""]);
    const cells = [{ value: "Good" }];
    expect(wordedCells({ kind: "goodbad", options: [] }, cells)).toBe(cells);
  });
  it("a driver's changed point is written with its option's id", () => {
    const t = parseTracking(JSON.stringify({ kind: "picklist", options: OLD }));
    const { put } = driverDiffStatePoints([], [{ id: "x", date: "2026-12-01", value: 1, shift: "-", label: "Delayed" }], t);
    expect(put).toEqual([{ key: "actual", date: "2026-12-01", shift: "-", value: "Delayed", long: stampOf(optionIds(OLD)[1], "Delayed") }]);
  });
});

describe("what was left behind", () => {
  const cells = [{ value: "Late" }, { value: "late" }, { value: "Delayed" }, { value: "7" }, { value: "Good" }];
  it("is listed with counts, a number left out", () => {
    expect(lostWords(OLD, cells)).toEqual([{ word: "Late", count: 2 }, { word: "Good", count: 1 }]);
    expect(readingsPerOption(OLD, cells)).toEqual([0, 1, 0]);
  });
  it("“It's now…” brings every reading of the word back, and writes to none of them", () => {
    const now = saveAs(OLD, (o) => (o[1] = takesWord(o[1], "Late")));
    expect(wordedCells({ kind: "picklist", options: now }, cells).map((c) => c.value)).toEqual(["Delayed", "Delayed", "Delayed", "7", "Good"]);
    expect(lostWords(now, cells).map((l) => l.word)).toEqual(["Good"]);
  });
  it("the editor says what a rewording changes, and what a removal leaves", () => {
    const o = editOptions(OLD);
    expect(optionNotes(o, OLD, [{ value: "Delayed" }])).toEqual({ reworded: [], lost: [] });
    o[1].label = "At risk";
    const said = optionNotes(o, OLD, [{ value: "Delayed" }]);
    expect(said).toEqual({ reworded: [{ from: "Delayed", to: "At risk", count: 1 }], lost: [] });
    expect(rewordedSays(said.reworded[0])).toContain("1 past reading changes from “Delayed” to “At risk”");
    o.splice(1, 1);
    expect(optionNotes(o, OLD, [{ value: "Delayed" }]).lost).toEqual([{ word: "Delayed", count: 1 }]);
  });
});

describe("ids and earlier words survive a save and a read", () => {
  const now = saveAs(OLD, (o) => (o[1].label = "At risk"));
  const raw = JSON.parse(JSON.stringify(now));
  it("on a metric, a value driver and a trend card", () => {
    expect(parseMetricOptions(raw)).toEqual(now);
    expect(parseTracking(JSON.stringify({ kind: "picklist", options: raw })).options).toEqual(now);
    expect(parseCardTracking("picklist", raw)?.options.map((o) => [o.id, o.was])).toEqual(now.map((o) => [o.id, o.was]));
  });
});

describe("a cell's long value reaches the card", () => {
  it("is carried when a board's cells are shared out", () => {
    const row = { cardId: "c", key: "f|x", date: "2026-12-01", shift: "-", value: "~", long: "a long entry" };
    const [cells] = partitionSeries([row], [{ cardId: "c", from: "2026-12-01", to: "2026-12-31" }]);
    expect(cells).toEqual([{ key: "f|x", date: "2026-12-01", shift: "-", value: "~", long: "a long entry" }]);
  });
});
