// The org drill-down in two columns (issue review 2026-12-13, report 6):
// Descend beside Switch, Descend first — it used to be one column with
// Descend below eighteen sibling sites. One builder for the Priorities
// header and the Improvement header.

import { describe, expect, it } from "vitest";
import type { MenuEntry } from "../menu";
import { orgMenuEntries } from "../orgMenu";

const build = (sibs: string[], kids: string[], here = "Weipa") =>
  orgMenuEntries<string>({
    level: "site",
    sibs,
    kids,
    isHere: (o) => o === here,
    row: (o, isHere) => ({ label: (isHere ? "✓ " : "") + o, run: () => undefined }),
    browse: () => undefined,
  });
const labels = (rows: MenuEntry[]): string[] => rows.flatMap((r) => (!r ? [] : "heading" in r ? [`[${r.heading}]`] : "label" in r ? [r.label] : []));
const columnsOf = (rows: MenuEntry[]): MenuEntry[][] | null => {
  const c = rows.find((r) => r && "columns" in r);
  return c && "columns" in c ? c.columns : null;
};

describe("the org drill-down's rows", () => {
  it("puts Descend and Switch side by side, Descend first", () => {
    const rows = build(["Weipa", "Gove", "Yarwun"], ["Amrun", "Andoom"]);
    const cols = columnsOf(rows)!;
    expect(cols).toHaveLength(2);
    expect(labels(cols[0])).toEqual(["[Descend]", "Amrun", "Andoom"]);
    expect(labels(cols[1])).toEqual(["[Switch site]", "✓ Weipa", "Gove", "Yarwun"]);
    // "Browse all…" is under both, not in a column
    expect(labels(rows)).toEqual(["Browse all…"]);
  });

  it("is one column where there is nothing to descend to", () => {
    const rows = build(["Weipa", "Gove"], []);
    expect(columnsOf(rows)).toBeNull();
    expect(labels(rows)).toEqual(["[Switch site]", "✓ Weipa", "Gove", "Browse all…"]);
  });

  it("is one column where there is nobody to switch to", () => {
    // a company, or an only child: itself alone is not a list
    const rows = build(["Weipa"], ["Amrun", "Andoom"]);
    expect(columnsOf(rows)).toBeNull();
    expect(labels(rows)).toEqual(["[Descend]", "Amrun", "Andoom", "Browse all…"]);
  });

  it("with neither list still offers the tree", () => {
    expect(labels(build(["Weipa"], []))).toEqual(["Browse all…"]);
  });
});
