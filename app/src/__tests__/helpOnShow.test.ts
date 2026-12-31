import { describe, expect, it } from "vitest";
import { screenShown } from "../help/help";

const box = (width: number, height: number, children: unknown[] = []): Element =>
  ({ getBoundingClientRect: () => ({ width, height }), children }) as unknown as Element;

describe("a screen that has callouts is on show", () => {
  it("when it has a size", () => expect(screenShown(box(800, 600))).toBe(true));
  // a board and the board designer name the page's outer element, which is
  // display: contents: Help was greyed on both
  it("when it measures nothing and a child of it has a size", () => expect(screenShown(box(0, 0, [box(0, 0), box(800, 40)]))).toBe(true));
  it("not when it is hidden", () => expect(screenShown(box(0, 0, [box(0, 0)]))).toBe(false));
  it("not when it is empty", () => expect(screenShown(box(0, 0))).toBe(false));
});
