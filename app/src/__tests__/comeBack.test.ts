import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUSY_WAIT_MS, COME_BACK_GAP_MS, comeBack } from "../actions/comeBack";
import hub from "../screens/hub.ts?raw";
import view from "../../../controls/LeanHub/editor.ts?raw";

// Ben, 2026-12-29: "the actions tab doesn't readly refresh - you have to
// reload the whole app?" The list is read again when the person comes
// back to it, and never over something being written.

const rig = () => {
  const s = { reads: 0, busy: false, showing: true, shown: true };
  const c = comeBack({
    read: async () => {
      s.reads += 1;
      return s.shown;
    },
    busy: () => s.busy,
    showing: () => s.showing,
  });
  return { s, c };
};
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("coming back to a list", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("a press of the tab reads at once", async () => {
    const { s, c } = rig();
    c.pressed();
    expect(s.reads).toBe(1);
  });
  it("a return to the window reads when the gap has passed, and is put off, not dropped, inside it", async () => {
    const { s, c } = rig();
    await pass(10_000);
    c.returned();
    c.returned();
    expect(s.reads).toBe(0);
    await pass(COME_BACK_GAP_MS - 10_000);
    expect(s.reads).toBe(1);
    await pass(COME_BACK_GAP_MS + 1);
    c.returned();
    expect(s.reads).toBe(2);
  });
  it("reads nothing by a clock", async () => {
    const { s } = rig();
    await pass(3_600_000);
    expect(s.reads).toBe(0);
  });
  it("waits while something is being written, then reads", async () => {
    const { s, c } = rig();
    s.busy = true;
    c.pressed();
    await pass(BUSY_WAIT_MS * 4);
    expect(s.reads).toBe(0);
    s.busy = false;
    await pass(BUSY_WAIT_MS);
    expect(s.reads).toBe(1);
  });
  it("a read overtaken by a change made here is asked again", async () => {
    const { s, c } = rig();
    s.shown = false;
    c.pressed();
    await pass(0);
    s.shown = true;
    await pass(BUSY_WAIT_MS);
    expect(s.reads).toBe(2);
    await pass(COME_BACK_GAP_MS * 2);
    expect(s.reads).toBe(2);
  });
  it("a list no longer on show is not read, and stop ends it", async () => {
    const { s, c } = rig();
    c.returned();
    s.showing = false;
    await pass(COME_BACK_GAP_MS);
    expect(s.reads).toBe(0);
    s.showing = true;
    s.busy = true;
    c.pressed();
    c.stop();
    s.busy = false;
    await pass(COME_BACK_GAP_MS * 2);
    expect(s.reads).toBe(0);
  });
  it("a read that fails keeps what is shown and does not go round", async () => {
    let reads = 0;
    const c = comeBack({ read: () => (reads++, Promise.reject(new Error("no"))), busy: () => false, showing: () => true });
    c.pressed();
    await pass(COME_BACK_GAP_MS * 3);
    expect(reads).toBe(1);
  });
});

describe("the hub comes back", () => {
  it("throws away a read that a change made here overtook", () => {
    expect(hub).toMatch(/onActions: \(changed\) => \{\s*touched \+= 1;/);
    expect(hub).toContain("if (touched !== at || held() || view.scopeToRead() !== scope) return false;");
  });
  it("holds for a dialog, typed words, a dragged card, an open menu, Undo and a failed save", () => {
    for (const x of [".ltk-dialog-overlay", ".app-plan-dragon", ".ltk-lh-compose input"]) expect(view).toContain(x);
    for (const x of [".app-cp-menu", ".ltk-undo-line", ".app-notsaved"]) expect(hub).toContain(x);
  });
  it("reads the person's rows, never the hub's whole round", () => {
    const again = hub.slice(hub.indexOf("const readAgain ="), hub.indexOf("const held ="));
    expect(again).toContain("actionsForViewer(v.objectId)");
    expect(again).not.toContain("fetchHubData");
  });
});
