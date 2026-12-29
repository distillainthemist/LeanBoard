// Hold, then drag (Ben, 2026-12-29): by touch a swipe scrolls and a card
// lifts only once held; the mouse drags at once. Real fingers are still
// Ben's check: these drive the one function with made pointer events.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS, makeInteractive } from "../../../shared/interact/drag";
import boardCss from "../../../controls/ActionBoard/styles.ts?raw";
import planCss from "../plan/planCss.ts?raw";

const fire = (on: EventTarget, type: string, more: Record<string, unknown> = {}) => {
  const e = Object.assign(new Event(type, { cancelable: true }), { button: 0, pointerId: 1, pointerType: "touch", clientX: 0, clientY: 0, ...more });
  on.dispatchEvent(e);
  return e;
};

const setUp = (cancel = true) => {
  const card = new EventTarget();
  const said: string[] = [];
  makeInteractive(card as unknown as HTMLElement, {
    holdToDrag: true,
    onTap: () => said.push("tap"),
    onStart: () => said.push("start"),
    onMove: () => said.push("move"),
    onEnd: () => said.push("end"),
    ...(cancel ? { onCancel: () => said.push("cancel") } : {}),
  });
  return { card, said };
};

describe("hold, then drag", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("document", new EventTarget());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a swipe never lifts the card, however long it goes on, and is no tap", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown");
    fire(document, "pointermove", { clientY: 20 });
    vi.advanceTimersByTime(HOLD_MS * 3);
    expect(fire(card, "touchmove").defaultPrevented).toBe(false);
    fire(document, "pointerup", { clientY: 60 });
    expect(said).toEqual([]);
  });
  it("held still it lifts, holds the page and drops", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown");
    fire(document, "pointermove", { clientX: 2 });
    vi.advanceTimersByTime(HOLD_MS);
    expect(said).toEqual(["start"]);
    expect(fire(card, "touchmove").defaultPrevented).toBe(true);
    expect(fire(card, "contextmenu").defaultPrevented).toBe(true);
    fire(document, "pointermove", { clientX: 40 });
    fire(document, "pointerup", { clientX: 40 });
    expect(said).toEqual(["start", "move", "end"]);
    expect(fire(card, "touchmove").defaultPrevented).toBe(false);
  });
  it("a quick tap opens", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown");
    fire(document, "pointerup");
    vi.advanceTimersByTime(HOLD_MS * 2);
    expect(said).toEqual(["tap"]);
  });
  it("a second finger does not move or end it", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown");
    fire(document, "pointermove", { pointerId: 2, clientX: 90 });
    vi.advanceTimersByTime(HOLD_MS);
    fire(document, "pointerup", { pointerId: 2 });
    expect(said).toEqual(["start"]);
  });
  it("a drag the browser takes away drops nothing", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown");
    vi.advanceTimersByTime(HOLD_MS);
    fire(document, "pointercancel");
    expect(said).toEqual(["start", "cancel"]);
  });
  it("the mouse drags at once", () => {
    const { card, said } = setUp();
    fire(card, "pointerdown", { pointerType: "mouse" });
    fire(document, "pointermove", { pointerType: "mouse", clientX: 10 });
    fire(document, "pointerup", { pointerType: "mouse", clientX: 10 });
    expect(said).toEqual(["start", "move", "end"]);
  });
  it("both kinds of card let the browser scroll", () => {
    for (const css of [boardCss, planCss]) {
      expect(css).toContain("touch-action: manipulation");
      expect(css).not.toContain("touch-action: none");
    }
  });
});
