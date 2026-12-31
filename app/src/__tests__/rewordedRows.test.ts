// Reword, move or remove a card's own rows, and what was recorded stays
// with the right one (review faults C8 and C5, 2027-01-01).
import { describe, expect, it } from "vitest";
import { conditionAt, foundMarksSay, keyAsReading, lostMarksSay, marksById, marksToStore, writeKeyOf } from "../../../controls/ConditionsCard/marks";
import { parseConditionsInput } from "../../../controls/ConditionsCard/types";
import { parseStateEntries, parseStatusTile, serializeStatusTile, stateAt } from "../../../controls/StatusTile/types";
import { retypedRows } from "../../../shared/schema/namedIds";
import { lostWords, optionsWithIdentity } from "../../../shared/schema/optionReadings";

const cell = (key: string, value = "good", date = "2027-01-01", shift = "-") => ({ key, date, shift, value });
const list = (...rows: object[]) => parseConditionsInput(JSON.stringify(rows));

describe("winning conditions", () => {
  const stored = list({ name: "Staffing" }, { name: "Equipment" });
  // as the settings pane saves a rewording
  const saved = list(...optionsWithIdentity([{ id: stored[0].id, label: "Crewing" }, { id: stored[1].id, label: "Equipment" }], stored.map((c) => ({ id: c.id, label: c.name })), () => "new").map(({ label, ...r }) => ({ ...r, name: label })));

  it("every stored shape has the same ids on every read", () => {
    expect(parseConditionsInput("Staffing, Equipment").map((c) => c.id)).toEqual(stored.map((c) => c.id));
    expect(parseConditionsInput('{"Staffing":"Crew to plan?"}')).toEqual([{ id: "o:staffing", name: "Staffing", prompt: "Crew to plan?" }]);
    expect(parseConditionsInput("").map((c) => c.name)).toEqual(["Staffing", "Equipment", "Materials", "Quality checks"]);
  });

  it("a reworded one keeps its marks, and writes under its words of today", () => {
    expect(marksById(saved, [cell("Staffing", "issue"), cell("Equipment")]).map((c) => [c.key, c.value])).toEqual([["o:staffing", "issue"], ["o:equipment", "good"]]);
    expect(writeKeyOf(saved, "o:staffing")).toBe("Crewing");
    expect(marksToStore(saved, [], [cell("o:staffing")], []).put.map((c) => c.key)).toEqual(["Crewing"]);
  });

  it("a day marked under both names shows the later one, and clearing it clears both", () => {
    const both = [cell("Crewing", "good"), cell("Staffing", "issue")];
    expect(marksById(saved, both).map((c) => c.value)).toEqual(["good"]);
    expect(marksById(saved, [...both].reverse()).map((c) => c.value)).toEqual(["good"]);
    expect(marksToStore(saved, both, [], [cell("o:staffing", "")]).del.map((c) => c.key)).toEqual(["Crewing", "Staffing"]);
    // …that day's and that shift's alone
    expect(marksToStore(saved, [cell("Staffing", "good", "2027-01-02"), cell("Staffing", "good", "2027-01-01", "D")], [], [cell("o:staffing", "")]).del).toHaveLength(1);
  });

  it("a new one given an old one's words does not take its marks", () => {
    const more = list({ id: "o:staffing", name: "Crewing", was: ["Staffing"] }, { id: "onew", name: "Staffing" });
    expect(conditionAt(more, "Staffing")).toBe(0);
    expect(writeKeyOf(more, "onew")).toBe("onew");
    expect(marksById(more, [cell("Staffing", "issue"), cell("onew", "good")]).map((c) => [c.key, c.value])).toEqual([["o:staffing", "issue"], ["onew", "good"]]);
  });

  it("marks left behind by an earlier rewording are counted, and found once answered", () => {
    const now = list({ name: "Crewing" });
    const marks = [cell("Staffing"), cell("Staffing", "issue", "2027-01-02"), cell("Crewing")];
    const lost = lostWords(now.map((c) => ({ id: c.id, label: c.name })), marks.map((m) => keyAsReading(m.key)));
    expect(lost).toEqual([{ word: "Staffing", count: 2 }]);
    expect(lostMarksSay(lost[0])).toBe("2 past marks are under “Staffing”, which is no longer a condition.");
    expect(foundMarksSay(lost[0], "Crewing")).toBe("2 past marks under “Staffing” will show under “Crewing”.");
    expect(marksById(now, marks)).toHaveLength(1);
    expect(marksById(list({ name: "Crewing", was: ["Staffing"] }), marks)).toHaveLength(2);
  });
});

describe("the status tile", () => {
  const states = (...rows: object[]) => parseStateEntries(JSON.stringify(rows));
  const tile = (data: object) => parseStatusTile(JSON.stringify({ schema: "ltk/statustile@1", meta: { title: "", updated: "" }, data })).envelope;
  // as saved the first time the list is edited: each keeps the place it had
  const now = states({ id: "onew", label: "Not started" }, { id: "o:on track", label: "Going well", was: ["On track"], at: 0 }, { id: "o:at risk", label: "At risk", at: 1 }, { id: "o:off track", label: "Off track", at: 2 });
  const says = (list: ReturnType<typeof states>, data: object) => list[stateAt(list, tile(data).data)]?.label ?? "";

  it("a tile set before states had ids stays where it was", () => {
    expect([0, 1, 2].map((stateIndex) => says(now, { stateIndex }))).toEqual(["Going well", "At risk", "Off track"]);
    expect(says(states({ label: "A" }, { label: "B" }), { stateIndex: 7 })).toBe("B");
  });
  it("one set since is found by its id, wherever it moved to and whatever it is called", () => {
    expect(says(now, { stateIndex: 0, state: { id: "o:on track", label: "On track" } })).toBe("Going well");
    expect(says(now, { stateIndex: 0, state: { id: "onew", label: "Not started" } })).toBe("Not started");
  });
  it("one whose state was taken off the list reads as none of the others", () => {
    const less = now.filter((s) => s.id !== "o:off track");
    expect(stateAt(less, tile({ stateIndex: 2 }).data)).toBe(-1);
    expect(stateAt(less, tile({ stateIndex: 3, state: { id: "o:off track", label: "Off track" } }).data)).toBe(-1);
  });
  it("the state is kept through a save and a read", () => {
    const env = tile({ stateIndex: 1, state: { id: "o:at risk", label: "At risk" }, reason: "r" });
    expect(parseStatusTile(serializeStatusTile(env)).envelope.data).toEqual(env.data);
    expect(tile({ stateIndex: 1 }).data).toEqual({ stateIndex: 1, reason: "" });
  });
});

describe("a list typed over", () => {
  const before = ["On track", "At risk", "Off track"].map((name) => ({ name }));
  const is = (...rows: [number, string][]) => retypedRows(before, rows.map(([from, name]) => ({ from, name })));
  it("to put a line at the top: each word is still the same thing", () => {
    expect(is([0, "Not started"], [1, "On track"], [2, "At risk"], [-1, "Off track"])).toEqual([-1, 0, 1, 2]);
    expect(is([0, "At risk"], [1, "On track"], [2, "Off track"])).toEqual([1, 0, 2]);
  });
  it("a plain rewording, a row added, and one taken off", () => {
    expect(is([0, "Going well"], [1, "At risk"], [2, "Off track"], [-1, "Done"])).toEqual([0, 1, 2, -1]);
    expect(is([0, "On track"], [2, "Off track"])).toEqual([0, 2]);
  });
  it("two made one: the row reworded to a word whose own row is gone keeps what it was", () => {
    expect(is([0, "At risk"], [2, "Off track"])).toEqual([0, 2]);
  });
  it("half typed, nothing is taken", () => {
    expect(is([0, "Not started"], [1, "On t"], [2, "Off track"])).toEqual([0, 1, 2]);
  });
});
