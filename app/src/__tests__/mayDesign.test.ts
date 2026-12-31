// Who may open a board's design on a typed address, and what a save that
// has no answer says of itself (2027-01-01).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePage } from "./docFakeDom";
const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "" } });
  return { me: null as { role: string; site: string } | null, down: false };
});
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "me" }) }));
vi.mock("../viewAs", () => ({ effectivePerson: (p: unknown) => p }));
vi.mock("../store/people", () => ({
  viewerPerson: async () => {
    if (h.down) throw new Error("no answer");
    return h.me;
  },
}));
import { guardSave } from "../prompts";
import { mayDesignBoard } from "../screens/mayDesign";

const board = (over: object = {}, meeting: object = {}) => ({ site: "Bell Bay", kind: "meeting" as const, occurrenceSettingsRaw: JSON.stringify({ meeting: { purpose: "p", org: { site: "Bell Bay" }, ...meeting } }), ...over });

describe("a board's design, on a typed address", () => {
  beforeEach(() => Object.assign(h, { me: { role: "user", site: "Bell Bay" }, down: false }));
  it("is for the ritual's owner, its site's admin and a super admin", async () => {
    expect(await mayDesignBoard(board())).toBe(false);
    expect(await mayDesignBoard(board({}, { owner: { whoId: "me", who: "Me" } }))).toBe(true);
    h.me = { role: "siteadmin", site: "Bell Bay" };
    expect(await mayDesignBoard(board())).toBe(true);
    expect(await mayDesignBoard(board({ site: "Weipa" }))).toBe(false);
    h.me = { role: "superadmin", site: "" };
    expect(await mayDesignBoard(board({ site: "Weipa" }))).toBe(true);
  });
  it("an initiative's board is changed from the initiative; someone who cannot be looked up is refused", async () => {
    h.me = { role: "siteadmin", site: "Bell Bay" };
    expect(await mayDesignBoard(board({ kind: "project" }))).toBe(false);
    h.down = true;
    expect(await mayDesignBoard(board())).toBe(false);
  });
});

describe("a save with no answer yet", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const later = () => {
    let yes = () => undefined as void;
    let no = (_e: Error) => undefined as void;
    const p = new Promise<void>((resolve, reject) => ((yes = resolve as never), (no = reject)));
    return { p, yes: () => yes(), no: (e: Error) => no(e) };
  };
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it("says so after ten seconds, and goes when it lands", async () => {
    fakePage();
    const page = document.body as unknown as { textContent: string };
    const [a, b] = [later(), later()];
    void guardSave("a", "“Agenda”", a.p, async () => undefined);
    void guardSave("b", "“Actions”", b.p, async () => undefined);
    await pass(9_000);
    expect(page.textContent).not.toContain("Still saving");
    await pass(2_000);
    expect(page.textContent).toContain("Still saving “Agenda” and “Actions”. Keep this window open until this line goes.");
    a.yes();
    await pass(1);
    expect(page.textContent).toContain("Still saving “Actions”.");
    b.yes();
    await pass(1);
    expect(page.textContent).not.toContain("Still saving");
  });
  it("gives way to Not saved where it is refused; a quick one says nothing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    fakePage();
    const page = document.body as unknown as { textContent: string };
    const a = later();
    const told = guardSave("a", "“Agenda”", a.p, async () => undefined);
    await pass(11_000);
    a.no(new Error("offline"));
    expect(await told).toBe(false);
    expect(page.textContent).toContain("Not saved: “Agenda”");
    expect(page.textContent).not.toContain("Still saving");
    await guardSave("a", "“Agenda”", Promise.resolve(), async () => undefined);
    await pass(20_000);
    expect(page.textContent).not.toMatch(/Still saving|Not saved/);
  });
});
