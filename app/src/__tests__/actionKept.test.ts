// An action raised or changed in a dialog is saved, or the person is told
// (2026-12-31): the dialog closes as Save is pressed, and several roads
// left a refused write in the browser's console or nowhere at all.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "" } });
  return { down: false, wrote: [] as string[], bar: [] as { what: string; retry: () => Promise<unknown> }[] };
});
vi.mock("../store/actions", () => ({
  upsertActions: async (list: { description: string }[], board?: string) => {
    if (h.down) throw new Error("refused");
    h.wrote.push(...list.map((a) => `${a.description}${board ? ` on ${board}` : ""}`));
    return list.length;
  },
}));
vi.mock("../prompts", () => ({
  guardSave: (_key: string, what: string, save: Promise<unknown>, retry: () => Promise<unknown>) => save.then(() => true, () => (h.bar.push({ what, retry }), false)),
}));
import { keepActions } from "../actions/keepActions";
import { newAction } from "../../../shared/schema/actions";
import { ACTION_SAVED_EVENT } from "../../../shared/ui/actionLinkProvider";
import { sayWhenSaved } from "../../../shared/ui/actionUi";

const action = (description: string) => Object.assign(newAction({ source: "card", sourceId: "" }), { description });
beforeEach(() => {
  Object.assign(h, { down: false });
  h.wrote.length = h.bar.length = 0;
});

describe("saving what a dialog handed over", () => {
  it("a refused one is named, and Try again saves it as it then stands", async () => {
    h.down = true;
    const a = action("Order the part");
    const after = vi.fn();
    expect(await keepActions([a], after, "bd")).toBe(false);
    expect([h.bar.map((b) => b.what), after.mock.calls.length]).toEqual([["“Order the part”"], 0]);
    h.down = false;
    a.description = "Order two";
    await h.bar[0].retry();
    expect([h.wrote, after.mock.calls.length]).toEqual([["Order two on bd"], 1]);
  });
  it("a screen that stumbles afterwards does not make it unsaved", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await keepActions([action("One")], () => Promise.reject(new Error("the list could not be read")))).toBe(true);
    expect(h.bar).toEqual([]);
  });
  it("nobody writes an action where a refusal goes unsaid", () => {
    const app = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const callers = Object.entries(app)
      .filter(([p, s]) => !p.endsWith(".test.ts") && !p.includes("/store/actions.ts") && /\bupsertActions\(/.test(s))
      .map(([p]) => p.replace("../", ""));
    // each of these says it: the bar, its own words in the popup, or both
    expect(callers.sort()).toEqual([
      "actions/keepActions.ts", "actions/message.ts", "admin/adminTable.ts", "improvement/boardHeader.ts", "priorities/lifecycle.ts",
      "problems/problemActions.ts", "problems/problemDialog.ts", "screens/cardEditor.ts", "screens/hub.ts",
    ]);
  });
});

describe("what a press of the circle did", () => {
  const landed = (a: ReturnType<typeof action>) => window.dispatchEvent(Object.assign(new Event(ACTION_SAVED_EVENT), { detail: a }));
  it("is said when its own write has landed, once, and not before", () => {
    const [a, other] = [action("A"), action("B")];
    const said = vi.fn();
    sayWhenSaved(a.id, (w) => w.status === "done", said);
    landed(Object.assign(other, { status: "done" as const }));
    landed(a); // an earlier save of it, without the tick
    expect(said).not.toHaveBeenCalled();
    a.status = "done";
    landed(a);
    landed(a);
    expect(said).toHaveBeenCalledTimes(1);
  });
});
