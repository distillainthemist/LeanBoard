// The Capture list (issue review 2026-12-21, issue 1): a running list,
// one row of the dated series for each entry, newest first.

import { describe, expect, it } from "vitest";
import {
  addedWords,
  cellFromEntry,
  cellText,
  dayOf,
  ENTRY_MAX,
  ENTRY_PREFIX,
  entryFromCell,
  entryText,
  ListEntry,
  matchesSearch,
  newEntryId,
  overLength,
  parseShown,
  shownEntries,
  sortNewest,
} from "../../../controls/CaptureList/types";
import type { CaptureColumn } from "../../../controls/CaptureCard/types";
import { cardSpec } from "../../../controls/CardSettings/registry";
import { slotPolicy } from "../store/mappers";
import mountSrc from "../capture/listCard.ts?raw";
import editorSrc from "../../../controls/CaptureList/editor.ts?raw";
import registrySrc from "../cardRegistry.ts?raw";

const col = (key: string, type: CaptureColumn["type"], over: Partial<CaptureColumn> = {}): CaptureColumn => ({ key, label: key, type, multi: false, parent: "", options: [], ...over });
const columns: CaptureColumn[] = [
  col("what", "text"),
  col("who", "person", { multi: true }),
  col("area", "list", { options: [{ value: "bake", label: "Carbon bake", icon: "", when: "" }, { value: "cast", label: "Casthouse", icon: "", when: "" }] }),
  col("done", "yesno"),
  col("when", "date"),
];
const entry = (id: string, added: string, cells: ListEntry["cells"] = { what: id }): ListEntry => ({ id, added, cells });

describe("an entry's id and day", () => {
  it("is the moment it was made, so one day's entries keep their order", () => {
    const a = newEntryId(new Date(2026, 11, 21, 9, 15, 0, 7), () => 0);
    const b = newEntryId(new Date(2026, 11, 21, 9, 15, 0, 8), () => 0.99);
    expect(a).toBe("20261221091500007000");
    expect(b > a).toBe(true);
    expect(newEntryId(new Date(2026, 0, 5, 7, 4, 3, 2), () => 0).startsWith("20260105070403002")).toBe(true);
  });
  it("two people in the same millisecond do not share one", () => {
    const now = new Date(2026, 11, 21, 9, 15, 0, 7);
    expect(newEntryId(now, () => 0.1)).not.toBe(newEntryId(now, () => 0.9));
  });
  it("is dated the local calendar day", () => {
    expect(dayOf(new Date(2026, 11, 21, 23, 59))).toBe("2026-12-21");
    expect(dayOf(new Date(2026, 0, 1, 0, 0))).toBe("2026-01-01");
  });
});

describe("an entry as a series row, and back", () => {
  const e = entry("20261221091500007abc", "2026-12-21", { what: "Relight a day early", who: ["u1|Emily Jukes"], area: "bake", done: true });
  it("is keyed e|<id>, dated the day it was added, its cells in the long value", () => {
    const c = cellFromEntry(e, columns);
    expect(c.key).toBe(`${ENTRY_PREFIX}20261221091500007abc`);
    expect(c.date).toBe("2026-12-21");
    expect(c.shift).toBe("-");
    expect(JSON.parse(c.long ?? "")).toEqual(e.cells);
    expect(c.value).toBe("Relight a day early · Emily Jukes · Carbon bake · Yes");
  });
  it("reads back exactly", () => {
    expect(entryFromCell(cellFromEntry(e, columns))).toEqual(e);
  });
  it("never writes an empty short value: an empty one would read as no row", () => {
    expect(cellFromEntry(entry("x", "2026-12-21", {}), columns).value).toBe("-");
  });
  it("leaves alone a row that is not an entry, or whose cells cannot be read", () => {
    expect(entryFromCell({ key: "m|row|cond", date: "2026-12-21", shift: "-", value: "1" })).toBeNull();
    expect(entryFromCell({ key: "e|", date: "2026-12-21", shift: "-", value: "x", long: "{}" })).toBeNull();
    expect(entryFromCell({ key: "e|a", date: "2026-12-21", shift: "-", value: "x" })).toBeNull();
    expect(entryFromCell({ key: "e|a", date: "2026-12-21", shift: "-", value: "x", long: "{broken" })).toBeNull();
    expect(entryFromCell({ key: "e|a", date: "2026-12-21", shift: "-", value: "x", long: "[1]" })).toBeNull();
  });
  it("keeps a cell of a column since removed, and drops a value of no known shape", () => {
    const got = entryFromCell({ key: "e|a", date: "2026-12-21", shift: "-", value: "x", long: JSON.stringify({ what: "A", old: "kept", bad: { x: 1 } }) });
    expect(got?.cells).toEqual({ what: "A", old: "kept" });
  });
});

describe("how long an entry may be", () => {
  it("fits when its cells take no more than one row holds", () => {
    expect(overLength({ what: "short" })).toBe(0);
    const big = { what: "x".repeat(ENTRY_MAX) };
    expect(overLength(big)).toBe(JSON.stringify(big).length - ENTRY_MAX);
  });
});

describe("newest first", () => {
  it("orders by the day added, then by the moment within it", () => {
    const got = sortNewest([entry("20261219", "2026-12-19"), entry("20261221a", "2026-12-21"), entry("20261221b", "2026-12-21"), entry("20261002", "2026-10-02")]);
    expect(got.map((e) => e.id)).toEqual(["20261221b", "20261221a", "20261219", "20261002"]);
  });
  it("shows the newest n, or every one where n is 0", () => {
    const list = [entry("1", "2026-12-01"), entry("2", "2026-12-02"), entry("3", "2026-12-03")];
    expect(shownEntries(list, columns, 2, false, "").map((e) => e.id)).toEqual(["3", "2"]);
    expect(shownEntries(list, columns, 0, false, "").map((e) => e.id)).toEqual(["3", "2", "1"]);
  });
  it("shows all of them, narrowed by what was typed, once the person asks for all", () => {
    const list = [entry("1", "2026-12-01", { what: "Crane audit" }), entry("2", "2026-12-02", { what: "Relight" }), entry("3", "2026-11-03", { what: "Crane signed off" })];
    expect(shownEntries(list, columns, 1, true, "").length).toBe(3);
    expect(shownEntries(list, columns, 1, true, "crane").map((e) => e.id)).toEqual(["1", "3"]);
    // the limit and what was typed are the "all" view's only: the newest view ignores a search
    expect(shownEntries(list, columns, 1, false, "crane").map((e) => e.id)).toEqual(["2"]);
  });
});

describe("an entry's words, and the search over them", () => {
  const e = entry("a", "2026-12-21", { what: "Relight a day early", who: ["u1|Emily Jukes", "|Tom"], area: "bake", done: false, when: "2026-12-16" });
  it("reads each cell as a person would", () => {
    expect(cellText(columns[1], e.cells.who)).toBe("Emily Jukes, Tom");
    expect(cellText(columns[2], e.cells.area)).toBe("Carbon bake");
    expect(cellText(columns[3], e.cells.done)).toBe("No");
    expect(cellText(columns[4], e.cells.when)).toBe("16 Dec 2026");
    expect(cellText(columns[0], undefined)).toBe("");
    expect(entryText(e.cells, columns)).toBe("Relight a day early · Emily Jukes, Tom · Carbon bake · No · 16 Dec 2026");
  });
  it("finds by a word, by a person, by an option's label and by the day added", () => {
    for (const typed of ["relight", "EMILY", "carbon", "21 dec", "dec 2026", "2026-12", "relight emily"]) expect(matchesSearch(e, columns, typed)).toBe(true);
    for (const typed of ["casthouse", "relight november"]) expect(matchesSearch(e, columns, typed)).toBe(false);
    expect(matchesSearch(e, columns, "  ")).toBe(true);
  });
  it("writes the day added in words", () => {
    expect(addedWords("2026-12-05")).toBe("5 Dec 2026");
    expect(addedWords("")).toBe("");
  });
});

describe("the card's setting for how many show", () => {
  it("is a whole number above zero; anything else shows them all", () => {
    expect(parseShown("10")).toBe(10);
    expect(parseShown(4)).toBe(4);
    expect(parseShown("4.9")).toBe(4);
    for (const raw of ["", "  ", "0", "-3", "ten", undefined, null]) expect(parseShown(raw)).toBe(0);
    expect(parseShown("100000")).toBe(500);
  });
});

describe("the card type", () => {
  it("is in the picker, beside the Capture card and apart from it", () => {
    const spec = cardSpec("CaptureList");
    expect(spec?.label).toBe("Capture list");
    expect(spec?.seriesBacked).toBe(true);
    expect(spec?.config.map((c) => c.key)).toEqual(["columnsJSON", "shown"]);
    expect(cardSpec("CaptureCard")?.seriesBacked).not.toBe(true);
  });
  it("is the same list at every meeting, whatever a slot's settings say", () => {
    const slot = { pos: 1, w: 1, h: 1, nav: 1, cardId: "c1", cardType: "CaptureList", title: "", settings: { board: { policy: "clear" } } };
    expect(slotPolicy(slot)).toBe("shared");
  });
  it("has a mounter in the board's registry, loaded only when it is used", () => {
    expect(registrySrc).toContain("CaptureList: captureListMounter()");
    expect(registrySrc).toContain('import("./capture/listCard")');
    expect(registrySrc).not.toMatch(/^import .*capture\/listCard/m);
  });
});

// The card is mounted from its own lazy module, so the audit of the
// inline mounters (mounterWiring.test.ts) does not see it: the same
// check, here.
describe("the list's mount applies what its editor supports", () => {
  for (const setter of ["setPeople", "setReadOnly", "setTheme", "setChrome", "setColumns", "setShown", "setEntries", "setWarning"]) {
    it(`calls ${setter}`, () => {
      expect(editorSrc).toMatch(new RegExp(`\\b${setter}\\s*\\(`));
      expect(mountSrc).toContain(`.${setter}(`);
    });
  }
  it("writes one row for an entry, never the list", () => {
    expect(mountSrc).toContain("applySeries(");
    expect(mountSrc).not.toContain("serializeCapture");
  });
  it("writes nothing at design time", () => {
    expect(mountSrc).toMatch(/if \(live\) \{\s*void applySeries/);
  });
});
