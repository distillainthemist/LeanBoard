// A health check's saves (2026-12-31). A refused submit was written over
// with "Submitted — 3.4 of 5.", and Close took the answers with it.
import { describe, expect, it } from "vitest";
import { checkSaver } from "../health/checkSaver";
import dialog from "../health/checkDialog.ts?raw";

const setup = () => {
  const state = { refuse: false, wrote: [] as boolean[], said: [] as string[] };
  const s = checkSaver(
    async (submit) => {
      if (state.refuse) throw new Error("No permission");
      state.wrote.push(submit);
    },
    () => void state.said.push(s.why())
  );
  return { s, state };
};

describe("the saves of a health check", () => {
  it("a refusal is kept: it is unsaved, and says why, until a save lands", async () => {
    const { s, state } = setup();
    s.touch();
    state.refuse = true;
    expect(await s.run(true)).toBe(false);
    expect([s.unsaved(), s.why()]).toEqual([true, "No permission"]);
    state.refuse = false;
    expect(await s.run()).toBe(true);
    expect([s.unsaved(), s.why(), state.said]).toEqual([false, "", ["No permission", ""]]);
  });
  it("what is answered while a save travels is still to be saved", async () => {
    const { s } = setup();
    s.touch();
    const going = s.run();
    await Promise.resolve(); // it has begun
    await Promise.resolve();
    s.touch();
    await going;
    expect(s.unsaved()).toBe(true);
  });
  it("the popup says Submitted only of one that was, asks before it closes over a refusal, and says a refused Void and Restore", () => {
    expect(dialog).toMatch(/if \(!\(await flush\(true\)\)\) return paint\(\);\s+say\(`Submitted/);
    expect(dialog).toMatch(/if \(saver\.unsaved\(\) && !\(await promptConfirm\(/);
    for (const f of ["voidCheck", "unvoidCheck", "discardDraft"]) expect(dialog).toMatch(new RegExp(`keep\\(\\s*"[^"]+",\\s*\\(\\) => ${f}\\(`));
  });
});
