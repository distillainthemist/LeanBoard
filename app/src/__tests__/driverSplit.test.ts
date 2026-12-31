// A wide driver tree pushed the driver's editor out of the window: a bare
// 1fr column is never narrower than what it holds (dev walk, 2026-12-31).
import { describe, expect, it } from "vitest";
// vitest hands back an empty stylesheet for ?raw, so it is read from the disk
// by a computed specifier, as pageHosts.test.ts does
const fs = (await import("node" + ":fs")) as { readFileSync: (f: string, e: string) => string };
const css = fs.readFileSync(new URL("../style.css", import.meta.url).pathname, "utf8");

describe("the driver tree beside its editor", () => {
  it.each([".app-vd-split", ".app-vd-simsplit"])("%s gives the tree a column that may shrink", (sel) => {
    const rules = [...css.matchAll(new RegExp(`\\${sel} \\{[^}]*grid-template-columns: ([^;]+);`, "g"))].map((m) => m[1]);
    expect(rules).toHaveLength(2);
    for (const r of rules) expect(r.startsWith("minmax(0, 1fr)")).toBe(true);
  });
});
