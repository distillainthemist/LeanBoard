// The one rule that places a popup against its button (issue review
// 2026-12-02, issue 2).
import { describe, expect, it } from "vitest";
import { popupPlace } from "../../../shared/ui/placePopup";

const view = { width: 1916, height: 866 }; // the reported window
const btn = (left: number, top: number) => ({ left, top, right: left + 28, bottom: top + 28 });
const menu = { width: 220, height: 330 };

describe("a popup against its button", () => {
  it("opens below when it fits, as it always did", () => {
    expect(popupPlace(btn(400, 100), menu, view)).toEqual({ top: 132, left: 400, side: "below", maxHeight: null });
  });
  it("opens above when it fits there and not below — the last tile of a column", () => {
    // the report: a ⋮ at y 500 of 866 showed three of its ten items
    const a = btn(1340, 500);
    const p = popupPlace(a, menu, { width: 1916, height: 616 });
    expect(p.side).toBe("above");
    expect(p.top).toBe(500 - 4 - 330);
    expect(p.top + menu.height).toBeLessThanOrEqual(a.top);
    expect(p.maxHeight).toBeNull();
  });
  it("stays inside the window and scrolls when it fits on neither side", () => {
    const tall = { width: 220, height: 700 };
    const low = popupPlace(btn(400, 200), tall, view); // more room below
    expect(low).toEqual({ top: 232, left: 400, side: "below", maxHeight: 866 - 228 - 4 - 8 });
    expect(low.top + (low.maxHeight ?? 0)).toBeLessThanOrEqual(view.height - 8);
    const high = popupPlace(btn(400, 600), tall, view); // more room above
    expect(high).toEqual({ top: 8, left: 400, side: "above", maxHeight: 600 - 4 - 8 });
    expect(high.top + (high.maxHeight ?? 0)).toBeLessThanOrEqual(600);
  });
  it("takes the whole window between its margins when neither side is worth opening into", () => {
    // a small phone on its side: 300 high, the button in the middle —
    // 124 pixels either way, too little for a menu
    const p = popupPlace(btn(100, 136), menu, { width: 640, height: 300 });
    expect(p).toEqual({ top: 8, left: 100, side: "below", maxHeight: 284 });
    // a little more room on one side and that side is used
    expect(popupPlace(btn(100, 170), menu, { width: 780, height: 360 })).toEqual({ top: 8, left: 100, side: "above", maxHeight: 158 });
  });
  it("is pulled inside the right edge, and the left", () => {
    expect(popupPlace(btn(1880, 100), menu, view).left).toBe(1916 - 220 - 8);
    expect(popupPlace(btn(-40, 100), menu, view).left).toBe(8);
  });
  it("lines up with the button's right edge when asked", () => {
    const a = btn(900, 100);
    expect(popupPlace(a, menu, view, { align: "right" }).left).toBe(a.right - 220);
    // and still stays inside the window
    expect(popupPlace(btn(60, 100), menu, view, { align: "right" }).left).toBe(8);
  });
  it("honours its gap and margin", () => {
    expect(popupPlace(btn(400, 100), menu, view, { gap: 6 }).top).toBe(134);
    expect(popupPlace(btn(2, 100), menu, view, { margin: 12 }).left).toBe(12);
  });
  it("a popup wider than the window starts at the margin", () => {
    expect(popupPlace(btn(100, 100), { width: 500, height: 100 }, { width: 380, height: 800 }).left).toBe(8);
  });
});
