import { describe, expect, it } from "vitest";
import { inViewWords, pageWords } from "../issues/viewProbe";

// Issue review 2026-12-22, issue 3: what a report says about where the
// app sits in the window. The two lines are what tell "the browser is
// not painting part of the app" from "the page that hosts it moved".
describe("the view probe's words", () => {
  it("the whole app in view reads 100%", () => {
    expect(inViewWords(1, { width: 1912, height: 866 }, { x: 0, y: 0, width: 1912, height: 866 })).toBe("100% · 1912×866 at 0,0 of 1912×866");
  });

  it("an app cut by the page around it says how much is left, and which part", () => {
    expect(inViewWords(0.5404, { width: 1912, height: 866 }, { x: 0, y: 0, width: 1912, height: 468 })).toBe("54% · 1912×468 at 0,0 of 1912×866");
    expect(inViewWords(0.46, { width: 1912, height: 866 }, { x: 0, y: 468, width: 1912, height: 398.4 })).toBe("46% · 1912×398 at 0,468 of 1912×866");
  });

  it("the page's own scroll and height are said against the window", () => {
    expect(pageWords({ scrollX: 0, scrollY: 0, scrollHeight: 866, clientHeight: 866, innerHeight: 866 })).toBe("scrolled 0,0 · 866 high in 866 (window 866)");
    expect(pageWords({ scrollX: 0, scrollY: 398.6, scrollHeight: 1732, clientHeight: 866, innerHeight: 866 })).toBe("scrolled 0,399 · 1732 high in 866 (window 866)");
  });
});
