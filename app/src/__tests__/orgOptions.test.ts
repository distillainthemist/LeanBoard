// The list an organisation is chosen from (Ben, 2026-12-30).
import { describe, expect, it } from "vitest";
import { byPath, orgOptions } from "../../../shared/ui/orgOptions";

const run = () => undefined;
const list = [["Weipa"], ["Weipa", "Mining"], ["Weipa", "Mining", "Bake"], ["Weipa", "Port"], ["Gove"]].map((path) => ({ path, run }));

describe("the organisations on offer", () => {
  it("are the tree when nothing is typed, each under what it is in", () => {
    expect(orgOptions(list, "").map((o) => [o.label, o.indent])).toEqual([["Weipa", 0], ["Mining", 1], ["Bake", 2], ["Port", 1], ["Gove", 0]]);
  });
  it("say their whole path when searched, by words of any part of it", () => {
    expect(orgOptions(list, "weipa bake").map((o) => o.sub)).toEqual(["Weipa › Mining › Bake"]);
    expect(orgOptions(list, "gove")).toEqual([{ label: "Gove", run }]);
  });
  it("sort level by level, so an area stays under its department", () => {
    expect([["W", "Mine-2"], ["W", "Mine", "Z"], ["W", "Mine"], ["A"]].sort(byPath)).toEqual([["A"], ["W", "Mine"], ["W", "Mine", "Z"], ["W", "Mine-2"]]);
  });
});
