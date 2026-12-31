// A bar that pushes the page down waits for the press in hand: a box saves
// its words as it is left, and it is left by pressing the next thing. The
// bar then moved that thing away and the press did nothing (dev walk,
// 2026-12-31: the template wizard's close button).

import { beforeEach, describe, expect, it, vi } from "vitest";

const on = new Map<string, () => void>();
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  on.clear();
  const add = (e: string, f: () => void) => void on.set(e, f);
  vi.stubGlobal("document", { addEventListener: add });
  vi.stubGlobal("window", { addEventListener: add });
});
const fresh = async () => {
  const p = await import("../press");
  p.watchPresses();
  return p;
};

describe("a paint that moves the page", () => {
  it("is made at once with nothing pressed", async () => {
    const { afterPress } = await fresh();
    const paint = vi.fn();
    afterPress(paint);
    expect(paint).toHaveBeenCalledTimes(1);
  });
  it("waits for the press in hand and its click, and is made once", async () => {
    const { afterPress, isPressing } = await fresh();
    const paint = vi.fn();
    on.get("pointerdown")!();
    expect(isPressing()).toBe(true);
    afterPress(paint);
    afterPress(paint);
    on.get("pointerup")!();
    expect(paint).not.toHaveBeenCalled(); // the click is still to come
    vi.runAllTimers();
    expect(paint).toHaveBeenCalledTimes(1);
  });
  it("is made though the button is let go outside the window", async () => {
    const { afterPress } = await fresh();
    const paint = vi.fn();
    on.get("pointerdown")!();
    afterPress(paint);
    on.get("blur")!();
    vi.runAllTimers();
    expect(paint).toHaveBeenCalledTimes(1);
  });
  it("is how every bar of unsaved changes comes in", () => {
    const src = import.meta.glob<string>("../**/*.ts", { eager: true, query: "?raw", import: "default" });
    const bars = Object.entries(src).filter(([f, s]) => !f.includes("__tests__") && s.includes('toggle("app-save-bar-on"'));
    expect(bars.map(([f]) => f.split("/").pop()).sort()).toEqual(["settings.ts", "templateWizard.ts", "wizard.ts"]);
    for (const [f, s] of bars) expect(s, f).toMatch(/afterPress\(show(Save)?Bar\)/);
  });
});
