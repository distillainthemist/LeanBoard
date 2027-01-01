import { describe, expect, it } from "vitest";
import { homeHashOf } from "../actions/actionLink";

// Where an action link lands (Ben, 2026-12-22): the action's own home,
// read from the action — never from the link.
describe("homeHashOf", () => {
  it("an action on a card opens its board at the latest meeting", () => {
    expect(homeHashOf("ritual-7:card-3")).toBe("#/board/ritual-7/started");
  });

  it("an action raised for the board as a whole opens that board", () => {
    expect(homeHashOf("ritual-7:board")).toBe("#/board/ritual-7/started");
  });

  it("an action on an initiative opens the initiative's board", () => {
    expect(homeHashOf("init-in-h1:board")).toBe("#/board/init-in-h1/started");
  });

  it("an action on a priority opens the Priorities tab", () => {
    expect(homeHashOf("priority:p-2026-1")).toBe("#/priorities");
  });

  it("a personal action, and the keys that name no board, open the hub", () => {
    expect(homeHashOf("hub:me")).toBe("#/");
    expect(homeHashOf("improvement:in-1")).toBe("#/");
    expect(homeHashOf("")).toBe("#/");
  });
});
