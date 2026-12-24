// A page-level dialog host takes no room (issue review 2026-12-24, issues
// 2, 3 and 9). From 2026-09-16 the page stood twice the window's height:
// the hosts wear .ltk-root, whose stylesheet is injected after the app's
// and gave them a window's height back. Two things keep it mended.
import { describe, expect, it } from "vitest";
import { LTK_BASE_CSS } from "../../../shared/ui/baseCss";

const sources = import.meta.glob<string>("../**/*.ts", { eager: true, query: "?raw", import: "default" });

/** The classes that take a body-level host's size away. */
const ZERO = ["app-quickadd-host", "app-fi-dlghost"];

describe("page-level dialog hosts", () => {
  it("every dialog host that wears .ltk-root also wears a class that takes its size away", () => {
    const bad: string[] = [];
    for (const [f, text] of Object.entries(sources)) {
      if (f.includes("__tests__") || f.includes("/generated/")) continue;
      for (const m of text.matchAll(/"([^"\n]*\bapp-dlghost\b[^"\n]*)"/g)) {
        const classes = m[1].split(/\s+/);
        if (classes.includes("ltk-root") && !ZERO.some((z) => classes.includes(z))) bad.push(`${f}: "${m[1]}"`);
      }
    }
    // the scan reads real files: the five hosts are among them
    expect(Object.keys(sources).some((f) => f.endsWith("actions/quickAdd.ts"))).toBe(true);
    expect(bad).toEqual([]);
  });

  it("the app's rule for each is written with two classes, so the base stylesheet cannot win", async () => {
    // node's fs through a computed specifier, as uatModel.test.ts reads
    // its scripts: the test runner hands back an EMPTY string for a
    // stylesheet imported as text
    const fs = (await import("node" + ":fs")) as { readFileSync: (f: string, e: string) => string };
    const css = fs.readFileSync(new URL("../style.css", import.meta.url).pathname, "utf8");
    expect(css.length).toBeGreaterThan(100000);
    for (const z of ZERO) {
      const rule = new RegExp(`\\.app-dlghost\\.${z} \\{([^}]*)\\}`).exec(css);
      expect(rule, z).not.toBeNull();
      const body = rule![1];
      expect(body).toContain("position: fixed");
      expect(body).toMatch(/width: 0;/);
      expect(body).toMatch(/height: 0;/);
      expect(body).toContain("overflow: visible");
      // and no one-class rule is left to be mistaken for it
      expect(new RegExp(`(^|\\n)\\.${z} \\{[^}]*position`).test(css), `${z}: a one-class size rule`).toBe(false);
    }
  });

  it("the base stylesheet still sizes .ltk-root with ONE class (what the two-class rule relies on)", () => {
    const root = /\n\.ltk-root \{([^}]*)\}/.exec(LTK_BASE_CSS);
    expect(root).not.toBeNull();
    expect(root![1]).toContain("height: 100%");
  });

  it("an option of the shared list never shrinks (issue 5)", () => {
    const opt = /\n\.ltk-who-opt \{([^}]*)\}/.exec(LTK_BASE_CSS);
    expect(opt).not.toBeNull();
    expect(opt![1]).toContain("flex: none");
  });
});
