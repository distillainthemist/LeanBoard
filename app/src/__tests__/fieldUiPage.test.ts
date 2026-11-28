// The field interface's list (docs/fieldUi/page.ts) and its links
// (links.ts) — the pure parts (field-interface plan, stage 2).

import { describe, expect, it } from "vitest";
import { cellText, sortRows, withOwn } from "../docs/fieldUi/page";
import { fieldInterfaceUrl, fieldRouteOf, setAppHost } from "../links";
import { parseFieldHash } from "../docs/fieldUi/model";
import type { DocRow } from "../docs/rows";

const row = (name: string, values: Record<string, string>): DocRow => ({ id: 1, uniqueId: name, name, ext: "pdf", serverUrl: "", listId: "l1", modified: "", values });
const type = { internal: "DocType", label: "Type", kind: "text" as const };
const approved = { internal: "Effective", label: "Approved", kind: "date" as const };
const owner = { internal: "Owner", label: "Owner", kind: "person" as const };

describe("a cell in the list", () => {
  it("shows a date from its ISO twin, not the site's own spelling of it", () => {
    expect(cellText(approved, { Effective: "1/19/2026", "Effective.": "2026-01-19T00:00:00Z" })).toMatch(/^(19|18)-Jan-26$/);
    expect(cellText(approved, { Effective: "19 Jan 2026" })).toBe("19 Jan 2026");
    // the live feed: the value itself is ISO, with no twin (found on dev, 2026-11-29)
    expect(cellText(approved, { Effective: "2026-10-09T07:00:00Z" })).toMatch(/^(09|10)-Oct-26$/);
    expect(cellText(approved, {})).toBe("");
  });

  it("shows the first person of a person column, and text as it is", () => {
    expect(cellText(owner, { Owner: "Sam Lee; Kim Lowe" })).toBe("Sam Lee");
    expect(cellText(type, { DocType: "Procedure" })).toBe("Procedure");
  });
});

describe("Library and Modified as list columns", () => {
  it("fills in what the feed does not put among a row's columns", () => {
    const r = withOwn({ ...row("a.pdf", { DocType: "Form" }), modified: "2026-11-02T03:00:00Z" }, { title: "Standards" });
    expect(cellText({ internal: "__library", label: "Library", kind: "text" }, r.values)).toBe("Standards");
    expect(cellText({ internal: "Modified", label: "Modified", kind: "date" }, r.values)).toMatch(/Nov-26$/);
    // a feed that did bring the date keeps its own
    expect(withOwn({ ...row("a.pdf", { "Modified.": "2026-01-01T00:00:00Z" }), modified: "2026-11-02T03:00:00Z" }, { title: "S" }).values["Modified."]).toBe("2026-01-01T00:00:00Z");
  });
});

describe("the list's order", () => {
  const rows = [
    row("Tapping.pdf", { DocType: "Procedure", "Effective.": "2026-03-01T00:00:00Z" }),
    row("anode change.pdf", { DocType: "Form", "Effective.": "2026-05-01T00:00:00Z" }),
    row("Sampling.pdf", { DocType: "Procedure", "Effective.": "2026-01-01T00:00:00Z" }),
  ];
  const names = (r: DocRow[]) => r.map((x) => x.name);

  it("sorts a date column by the date, twin or not", () => {
    const live = [row("b.pdf", { Effective: "2026-03-01T07:00:00Z" }), row("a.pdf", { Effective: "2026-05-01T07:00:00Z" }), row("c.pdf", { Effective: "2026-01-01T07:00:00Z" })];
    expect(sortRows(live, { key: "Effective", dir: -1 }, [approved]).map((r) => r.name)).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
  });

  it("is by name, whatever the case, unless a column is chosen", () => {
    expect(names(sortRows(rows, { key: "name", dir: 1 }, [type, approved]))).toEqual(["anode change.pdf", "Sampling.pdf", "Tapping.pdf"]);
    expect(names(sortRows(rows, { key: "name", dir: -1 }, [type, approved]))[0]).toBe("Tapping.pdf");
  });

  it("sorts a date column by the date, newest first when turned round", () => {
    expect(names(sortRows(rows, { key: "Effective", dir: -1 }, [type, approved]))).toEqual(["anode change.pdf", "Tapping.pdf", "Sampling.pdf"]);
  });

  it("keeps name order within a column's ties, and does not disturb what it was given", () => {
    expect(names(sortRows(rows, { key: "DocType", dir: 1 }, [type, approved]))).toEqual(["anode change.pdf", "Sampling.pdf", "Tapping.pdf"]);
    expect(names(rows)[0]).toBe("Tapping.pdf");
  });
});

describe("a field interface's link", () => {
  it("carries the interface and the place, and comes back as the app's route", () => {
    setAppHost({ appId: "app", environmentId: "env", tenantId: "ten", queryParams: {} });
    const url = fieldInterfaceUrl("fi1", ["car", "gc", "all"]);
    const payload = new URL(url).searchParams.get("ltkfind") ?? "";
    expect(payload).toBe("fi1~car~gc~all");
    expect(fieldRouteOf(payload)).toBe("#/find/fi1/car/gc/all");
    expect(parseFieldHash(fieldRouteOf(payload))).toEqual({ id: "fi1", picks: ["car", "gc", "all"], query: "" });
  });

  it("opens the interface's first step when the link names no place", () => {
    expect(fieldRouteOf("fi1")).toBe("#/find/fi1");
    expect(fieldRouteOf("  ")).toBe("");
  });
});
