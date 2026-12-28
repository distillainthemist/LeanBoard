// A hub tab that keeps itself up to date (Ben, 2026-12-29): what counts as
// changed, what is equal, and that every tab goes by the one rule.
import { describe, expect, it } from "vitest";
import { hasMoved, LOAD_MARGIN_MS, marksAtLoad, movedOf, sameData } from "../store/marks";
import { libraryMarksFrom } from "../docs/rows";

const T = Date.parse("2026-12-29T09:00:00Z");

describe("has a table moved", () => {
  it("not when neither the newest change nor the count has", () => {
    expect(hasMoved({ newest: T, rows: 40 }, { newest: T, rows: 40 })).toBe(false);
  });
  it("when a row was added or edited", () => {
    expect(hasMoved({ newest: T, rows: 40 }, { newest: T + 1, rows: 40 })).toBe(true);
  });
  it("when a row was deleted, though nothing is newer", () => {
    expect(hasMoved({ newest: T, rows: 40 }, { newest: T, rows: 39 })).toBe(true);
    // the newest row itself deleted: the newest that is left is older
    expect(hasMoved({ newest: T, rows: 40 }, { newest: T - 5000, rows: 39 })).toBe(true);
  });
  it("a look that failed says yes: reading again is the safe answer", () => {
    expect(hasMoved({ newest: T, rows: 40 }, undefined)).toBe(true);
    expect(hasMoved(undefined, { newest: T, rows: 40 })).toBe(true);
  });
  it("a count that is not known decides nothing", () => {
    expect(hasMoved({ newest: T, rows: null }, { newest: T, rows: 40 })).toBe(false);
  });
});

describe("the first look, after a load", () => {
  const marks = marksAtLoad(["actions", "boards"], T);
  it("a quiet table is not read again", () => {
    expect(movedOf(["actions", "boards"], marks, { actions: { newest: T - 3_600_000, rows: 9 }, boards: { newest: T - LOAD_MARGIN_MS, rows: 3 } }).size).toBe(0);
  });
  it("one changed since the load, or just before it, is", () => {
    expect([...movedOf(["actions", "boards"], marks, { actions: { newest: T + 1000, rows: 9 }, boards: { newest: T - 30_000, rows: 3 } })]).toEqual(["actions", "boards"]);
  });
});

describe("equal as data", () => {
  it("a Map by its entries, whatever their order", () => {
    expect(sameData(new Map([["a", 1], ["b", 2]]), new Map([["b", 2], ["a", 1]]))).toBe(true);
    expect(sameData(new Map([["a", 1]]), new Map([["a", 2]]))).toBe(false);
    expect(sameData({ m: new Map([["a", 1]]) }, { m: new Map() })).toBe(false);
  });
});

describe("a SharePoint library's mark", () => {
  it("is the later of its last change and its last deletion", () => {
    const m = libraryMarksFrom({ value: [{ Id: "ABC", ItemCount: 12, LastItemModifiedDate: "2026-12-29T08:00:00Z", LastItemDeletedDate: "2026-12-29T09:00:00Z" }] });
    expect(m.get("abc")).toEqual({ newest: T, rows: 12 });
  });
  it("is left out where the list says too little, so it reads as moved", () => {
    expect(libraryMarksFrom({ value: [{ Id: "ABC" }, { ItemCount: 3 }] }).size).toBe(0);
    expect(libraryMarksFrom(null).size).toBe(0);
  });
});

// a tab that was given no rule would be the one that needs a reload
const sources = import.meta.glob(["../screens/hub.ts", "../priorities/prioritiesScreen.ts", "../improvement/improvementTab.ts", "../improvement/vdt/valuesTab.ts", "../docs/docsScreen.ts", "../uat/uatTab.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("every tab of the hub", () => {
  const all = Object.values(sources).join("\n");
  it.each(["calendar", "myday", "actions", "documents", "priorities", "improvement", "drivers", "uat"])("%s keeps itself up to date", (tab) => {
    const lists = [...all.matchAll(/keepFresh\(\{\s*tabs: \[([^\]]*)\]/g)].map((m) => m[1]).join(",");
    expect(lists).toContain(`"${tab}"`);
  });
  it("and the hub's own list of tabs has no other", () => {
    const hub = Object.entries(sources).find(([k]) => k.endsWith("hub.ts"))![1];
    const keys = [...hub.matchAll(/\{ key: "([a-z]+)", label: "/g)].map((m) => m[1]);
    expect(keys.sort()).toEqual(["documents", "drivers", "improvement", "priorities", "uat"]);
  });
});
