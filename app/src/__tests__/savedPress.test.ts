// A setting saved by the press that changes it (2026-12-31). Until then a
// refusal said nothing, and the page went on showing the new value: a
// person whose access could not be revoked read Active, and the next press
// "restored" them.
import { beforeEach, describe, expect, it, vi } from "vitest";
const bar: { what: string; why: string; retry: () => Promise<unknown> }[] = [];
vi.mock("../prompts", () => ({
  guardSave: (_key: string, what: string, save: Promise<unknown>, retry: () => Promise<unknown>) =>
    save.then(() => true, (e: Error) => (bar.push({ what, why: e.message, retry }), false)),
}));
import { savedPress } from "../savedPress";

type Person = { role: string; active: boolean; department?: string };
let stored: Person;
let refuse = false;
let drawn: string[] = [];
const setup = (fresh = false) => {
  const held: Person = { ...stored };
  const press = savedPress<Person>({
    key: "p",
    held,
    ...(fresh ? { fresh: async () => ({ ...stored }) } : {}),
    write: async (v) => {
      if (refuse) throw new Error("No permission");
      stored = { ...v };
    },
    paint: () => void drawn.push(held.active ? "Active" : "Revoked"),
  });
  return { held, press };
};
beforeEach(() => {
  stored = { role: "user", active: true, department: "Mining" };
  refuse = false;
  drawn = [];
  bar.length = 0;
});

describe("a setting saved as it is pressed", () => {
  it("what the page holds changes only when the write has landed", async () => {
    const { held, press } = setup();
    const going = press("access", (v) => (v.active = false));
    expect(held.active).toBe(true);
    expect(await going).toBe(true);
    expect([held.active, stored.active, drawn]).toEqual([false, false, ["Revoked"]]);
  });
  it("a refusal leaves it as stored, draws it so, says why, and Try again makes the change", async () => {
    const { held, press } = setup();
    refuse = true;
    expect(await press("access", (v) => (v.active = false))).toBe(false);
    expect([held.active, drawn, bar[0].why]).toEqual([true, ["Active"], "No permission"]);
    refuse = false;
    await bar[0].retry();
    expect([held.active, stored.active, drawn]).toEqual([false, false, ["Active", "Revoked"]]);
  });
  it("two quick changes both land, whatever became of the first", async () => {
    const { press } = setup();
    await Promise.all([press("role", (v) => (v.role = "siteadmin")), press("place", (v) => delete v.department)]);
    expect(stored).toEqual({ role: "siteadmin", active: true });
  });
  it("a change is laid over the record as it stands: another's change is not undone", async () => {
    const { held, press } = setup(true);
    stored = { ...stored, active: false }; // revoked in another window
    await press("place", (v) => (v.department = "Port"));
    expect(stored).toEqual({ role: "user", active: false, department: "Port" });
    expect(held.active).toBe(false);
  });
  it("a control that shows its own value is not drawn again when it lands", async () => {
    const { press } = setup();
    await press("role", (v) => (v.role = "siteadmin"), true);
    expect(drawn).toEqual([]);
  });
});
