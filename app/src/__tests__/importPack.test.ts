// What a pasted finance pack stores (2026-12-31). Before: 2,000 from Excel
// was stored as plan 2, forecast 0; (500) as 500; TBC as 0; 85 on a
// percent driver as 8500%.
import { describe, expect, it } from "vitest";
import { cellsOf, figureOf, packWords, readPack } from "../improvement/vdt/importPack";
import { newNode, type DriverNode } from "../improvement/vdt/model";
import valuesTab from "../improvement/vdt/valuesTab.ts?raw";

const node = (name: string, over: Partial<DriverNode> = {}): DriverNode => ({ ...newNode("Weipa", "", name), unit: "", ...over });
const yieldPct = node("Yield", { unit: "%" });
yieldPct.format = { ...yieldPct.format, percent: true };
const parent = node("Margin", { formula: "{x}" });
const nodes = [node("Volume", { unit: "kL" }), node("Unit margin"), yieldPct, parent, { ...node("Child"), parentId: parent.id }, node("Twin"), node("Twin"), node("Mood", { tracking: { kind: "goodbad", options: [] } })];
const read = (text: string) => {
  const r = readPack(text, nodes);
  return { rows: r.rows.map((x) => [x.node.name, x.plan, x.forecast]), problems: r.problems };
};

describe("a pasted finance pack", () => {
  it("from Excel is cut at tabs only", () => {
    expect(read("Volume\t2,000\t1,950").rows).toEqual([["Volume", 2000, 1950]]);
    expect(read("Volume\t\t1,950").rows).toEqual([["Volume", undefined, 1950]]);
    expect(read('Volume\t"2,000"\t').rows).toEqual([["Volume", 2000, undefined]]);
  });
  it("typed with commas takes a figure in quotes", () => {
    expect(cellsOf('Volume, "2,000", 1950')).toEqual(["Volume", "2,000", "1950"]);
    expect(cellsOf("Volume,,5")).toEqual(["Volume", "", "5"]);
    expect(cellsOf("Volume, 5450,")).toEqual(["Volume", "5450", ""]);
    expect(read('Volume, "2,000", 1950\nUnit margin, 5450,').rows).toEqual([["Volume", 2000, 1950], ["Unit margin", 5450, undefined]]);
  });
  it("never stores a figure that can be read two ways", () => {
    for (const line of ["Volume, 2,000, 1,950", "Volume, $2,000", "Volume,100,200"]) {
      const r = read(line);
      expect(r.rows).toEqual([]);
      expect(r.problems[0]).toContain("one figure or two");
    }
    expect(read("Volume, 100, 200").rows).toEqual([["Volume", 100, 200]]);
    expect(read("Volume,2000,1950").rows).toEqual([["Volume", 2000, 1950]]);
  });
  it("reads money, brackets and percents, and nothing that is not a number", () => {
    expect(["$2,000", "$ 1,950.50", "(500)", "(1,200)", "-5", "\u22125", "85%", ".5", "1.5e3"].map(figureOf)).toEqual([2000, 1950.5, -500, -1200, -5, -5, 85, 0.5, 1500]);
    expect(["TBC", "n/a", "-", "1,95", "12 apples", "(-5)", ""].map(figureOf)).toEqual([null, null, null, null, null, null, null]);
    const r = read("Unit margin\t(500)\tn/a");
    expect(r).toEqual({ rows: [["Unit margin", -500, undefined]], problems: ["Unit margin, forecast: “n/a” is not a number."] });
  });
  it("keeps a percent as the values grid does", () => {
    expect(read("Yield\t85\t85%").rows).toEqual([["Yield", 0.85, 0.85]]);
    expect(packWords(readPack("Yield\t85.5\t", nodes).rows[0])).toBe("Yield: plan 85.5%");
  });
  it("names each line that is not stored", () => {
    expect(read("Nobody\t1\nMargin\t1\nTwin\t1\nMood\t1\nVolume\t1\t2\t3").problems).toHaveLength(5);
  });
  it("says what will be stored, and the hover names the columns there are", () => {
    expect(packWords(readPack("Volume\t2,000\t1,950.5", nodes).rows[0])).toBe("Volume: plan 2,000 kL, forecast 1,950.5 kL");
    expect(valuesTab).not.toMatch(/driver name, baseline/);
  });
});
