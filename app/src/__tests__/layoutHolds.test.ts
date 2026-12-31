// Layouts that hid a thing or moved it from under a press. A wide driver
// tree pushed the driver's editor out of the window: a bare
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

describe("the bar over an open card", () => {
  // the first "saved 09:41" wrapped it, and the card fell 66 px from under
  // the next press (dev walk, 2026-12-31)
  it("is one row, and the saved time stands before the buttons", () => {
    const bar = css.slice(css.indexOf(".app-card-titlerow {"), css.indexOf("}", css.indexOf(".app-card-titlerow {")));
    expect(bar).toContain("flex-wrap: nowrap");
    const src = fs.readFileSync(new URL("../screens/cardEditor.ts", import.meta.url).pathname, "utf8");
    expect(src).toContain('titleRow.append(el("span", "app-bar-gap"), saved, ...helpOwn, present, backBtn)');
  });
});

it("a card's settings, stacked on a narrow window: the preview may shrink, so it never covers Save", () => {
  const at = css.indexOf(".app-studio-body { flex-direction: column; }");
  expect(css.slice(at, at + 420)).toMatch(/\.app-studio-left \{ flex: 1 1 0; min-height: 0; \}/);
});
