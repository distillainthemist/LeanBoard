// What the field interface keeps on the device (docs/fieldUi/cache.ts,
// plan question 9), and who may see and change an interface.

import { describe, expect, it, vi } from "vitest";

vi.mock("../generated/services/Ben_ltkdocinterfacesService", () => ({ Ben_ltkdocinterfacesService: {} }));
vi.mock("../generated/services/Ben_ltkplacesService", () => ({ Ben_ltkplacesService: {} }));

import { LISTS_KEPT, ROWS_KEPT, fetchedWords, forgetInterface, keepDefinition, keepList, keptDefinition, keptList } from "../docs/fieldUi/cache";
import { interfacesFor, mayEditInterface } from "../docs/fieldUi/store";
import { emptyInterface } from "../docs/fieldUi/model";

function memory(): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void; keys: () => string[] } {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), keys: () => [...m.keys()] };
}

describe("what is kept on the device", () => {
  it("keeps a definition and gives it back", () => {
    const s = memory();
    keepDefinition(s, "fi1", '{"name":"x"}');
    expect(keptDefinition(s, "fi1")).toBe('{"name":"x"}');
    expect(keptDefinition(s, "other")).toBe("");
  });

  it("keeps the list seen at a place, with when it was fetched", () => {
    const s = memory();
    keepList(s, "fi1", "carb~gc", { at: "2026-11-29T10:42:00", rows: [{ id: 1 }], more: false });
    expect(keptList(s, "fi1", "carb~gc")).toEqual({ at: "2026-11-29T10:42:00", rows: [{ id: 1 }], more: false });
    expect(keptList(s, "fi1", "cast")).toBeNull();
  });

  it("keeps a first screenful of a long list and says there was more", () => {
    const s = memory();
    keepList(s, "fi1", "p", { at: "2026-11-29T10:42:00", rows: Array.from({ length: ROWS_KEPT + 5 }, (_, i) => i), more: false });
    const got = keptList<number>(s, "fi1", "p");
    expect(got?.rows).toHaveLength(ROWS_KEPT);
    expect(got?.more).toBe(true);
  });

  it("drops the oldest place once more than a dozen are kept", () => {
    const s = memory();
    for (let n = 0; n <= LISTS_KEPT; n++) keepList(s, "fi1", `p${n}`, { at: "2026-11-29T10:42:00", rows: [], more: false });
    expect(keptList(s, "fi1", "p0")).toBeNull();
    expect(keptList(s, "fi1", `p${LISTS_KEPT}`)).not.toBeNull();
  });

  it("forgets everything about an interface", () => {
    const s = memory();
    keepDefinition(s, "fi1", "{}");
    keepList(s, "fi1", "p", { at: "2026-11-29T10:42:00", rows: [], more: false });
    forgetInterface(s, "fi1");
    expect(s.keys()).toEqual([]);
  });

  it("opens with nothing kept when the device refuses storage", () => {
    const refusing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); }, removeItem: () => { throw new Error("denied"); } };
    expect(() => keepDefinition(refusing, "fi1", "{}")).not.toThrow();
    expect(keptDefinition(refusing, "fi1")).toBe("");
    expect(keptList(refusing, "fi1", "p")).toBeNull();
    expect(() => keepList(null, "fi1", "p", { at: "", rows: [], more: false })).not.toThrow();
  });

  it("says when a kept list was fetched", () => {
    const now = new Date(2026, 10, 29, 14, 0);
    expect(fetchedWords(new Date(2026, 10, 29, 10, 42).toISOString(), now)).toBe("Fetched at 10:42");
    expect(fetchedWords(new Date(2026, 10, 28, 16, 5).toISOString(), now)).toBe("Fetched yesterday at 16:05");
    expect(fetchedWords(new Date(2026, 10, 20, 9, 0).toISOString(), now)).toContain("Fetched on");
    expect(fetchedWords("nonsense", now)).toBe("");
  });
});

describe("who sees and who changes an interface", () => {
  const at = (site: string) => ({ ...emptyInterface(), id: site || "co", site });
  const all = [at("Bell Bay"), at("Weipa"), at("")];

  it("offers a person their own site's and the company-wide ones", () => {
    expect(interfacesFor(all, "bell bay").map((d) => d.id)).toEqual(["Bell Bay", "co"]);
    expect(interfacesFor(all, "").map((d) => d.id)).toEqual(["co"]);
  });

  it("lets a super admin change any, a site admin or controller their own site's", () => {
    expect(mayEditInterface({ role: "superadmin", site: "" }, at(""))).toBe(true);
    expect(mayEditInterface({ role: "siteadmin", site: "Bell Bay" }, at("Bell Bay"))).toBe(true);
    // admins only (stage 4, item 1): a controller who is not an admin does not build
    expect(mayEditInterface({ role: "user", site: "Bell Bay" }, at("Bell Bay"))).toBe(false);
    expect(mayEditInterface({ role: "siteadmin", site: "Bell Bay" }, at("Weipa"))).toBe(false);
    expect(mayEditInterface({ role: "siteadmin", site: "Bell Bay" }, at(""))).toBe(false);
    expect(mayEditInterface({ role: "user", site: "Bell Bay" }, at("Bell Bay"))).toBe(false);
  });
});
