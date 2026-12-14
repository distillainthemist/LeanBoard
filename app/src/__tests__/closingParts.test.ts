// Closing a shared action from its dialog (issue review 2026-12-13,
// report 5): Closed asks, and a yes does the parts. The reporter chose
// Closed on an action with nobody on it and then ticked the four people
// who did the work — the state fell back to Do and Closed went grey.

import { describe, expect, it } from "vitest";
import { closeAllQuestion, closeParts, handPressed, leaveClosing, newClosingParts } from "../../../shared/ui/closingParts";

/** A dialog's parts: what arrived on the action, and what is staged. */
const dialog = (arrived: Record<string, boolean>) => {
  const staged = new Map<string, boolean>();
  const isDone = (k: string) => staged.get(k) ?? arrived[k] ?? false;
  return { staged, isDone, done: (keys: string[]) => keys.filter(isDone) };
};

describe("Closed chosen on a shared action", () => {
  it("does every outstanding part, and leaves a part already done alone", () => {
    const d = dialog({ a: true, b: false, c: false });
    const st = newClosingParts();
    closeParts(st, d.staged, ["a", "b", "c"], d.isDone);
    expect(d.done(["a", "b", "c"])).toEqual(["a", "b", "c"]);
    expect([...d.staged.keys()].sort()).toEqual(["b", "c"]); // a was done as it arrived: untouched
    expect(st.closing).toBe(true);
  });

  it("the reporter's sequence: Closed first, then the people — each arrives done", () => {
    const d = dialog({});
    const st = newClosingParts();
    closeParts(st, d.staged, [], d.isDone); // Closed chosen with nobody on the action
    for (const picked of [["a"], ["a", "b"], ["a", "b", "c"], ["a", "b", "c", "e"]]) closeParts(st, d.staged, picked, d.isDone); // ticked one by one
    expect(d.done(["a", "b", "c", "e"])).toEqual(["a", "b", "c", "e"]);
    expect(st.closing).toBe(true);
  });
});

describe("leaving Closed for another state", () => {
  it("puts back exactly what closing did", () => {
    const d = dialog({ a: true, b: false, c: false });
    d.staged.set("c", false); // un-ticked by hand before Closed was pressed
    const st = newClosingParts();
    closeParts(st, d.staged, ["a", "b", "c"], d.isDone);
    leaveClosing(st, d.staged);
    expect(d.done(["a", "b", "c"])).toEqual(["a"]);
    expect(d.staged.has("b")).toBe(false); // it was never staged: it reads from the action again
    expect(d.staged.get("c")).toBe(false); // what the person had set stands
    expect(st.closing).toBe(false);
  });

  it("keeps a part the person ticked by hand before closing", () => {
    const d = dialog({ a: false, b: false });
    d.staged.set("a", true); // ticked by hand
    const st = newClosingParts();
    closeParts(st, d.staged, ["a", "b"], d.isDone);
    leaveClosing(st, d.staged);
    expect(d.done(["a", "b"])).toEqual(["a"]);
  });

  it("closing again after leaving works from where things stand", () => {
    const d = dialog({ a: false, b: false });
    const st = newClosingParts();
    closeParts(st, d.staged, ["a", "b"], d.isDone);
    leaveClosing(st, d.staged);
    closeParts(st, d.staged, ["a", "b"], d.isDone);
    expect(d.done(["a", "b"])).toEqual(["a", "b"]);
    leaveClosing(st, d.staged);
    expect(d.done(["a", "b"])).toEqual([]);
  });
});

describe("a circle pressed by hand while Closed is chosen", () => {
  it("ends closing, and what closing completed stands", () => {
    const d = dialog({ a: false, b: false, c: false });
    const st = newClosingParts();
    closeParts(st, d.staged, ["a", "b", "c"], d.isDone);
    handPressed(st);
    d.staged.set("b", false); // "this one is not done"
    expect(d.done(["a", "b", "c"])).toEqual(["a", "c"]);
    expect(st.closing).toBe(false);
    // a state pressed afterwards has nothing left to put back
    leaveClosing(st, d.staged);
    expect(d.done(["a", "b", "c"])).toEqual(["a", "c"]);
  });
});

describe("the question", () => {
  it("names how many, in plain words", () => {
    expect(closeAllQuestion(4, false)).toBe("4 people have not completed their part. Complete all 4 and close?");
    expect(closeAllQuestion(1, false)).toBe("1 person has not completed their part. Complete it and close?");
    expect(closeAllQuestion(3, true)).toBe("This raises the action as closed for all 3 people. Close it for everyone?");
  });
});
