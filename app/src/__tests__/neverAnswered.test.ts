// A screen never waits for good, and never stands empty (issue review
// 2026-12-30): a read that is not answered is given up, and a tab or card
// whose code does not arrive says so and can be asked again.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allWhere, firstWhere } from "../store/dv";
import { READ_MS, readsInFlight, trackRead } from "../store/reads";

const never = () => new Promise<never>(() => undefined);

describe("a read that is never answered", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it("is refused once its time is up, and is no longer counted as travelling", async () => {
    for (const ask of [() => allWhere(never), () => firstWhere(never, "x eq 1"), () => trackRead(never())]) {
      const got = ask().then(
        () => "answered",
        (e: Error) => e.message
      );
      await vi.advanceTimersByTimeAsync(READ_MS - 1000);
      expect(readsInFlight()).toBe(1);
      await vi.advanceTimersByTimeAsync(2000);
      expect(await got).toBe("no answer in 60 seconds");
      expect(readsInFlight()).toBe(0);
    }
  });
  it("each page has its own time: a long list on a slow line still comes", async () => {
    let page = 0;
    const slow = () => new Promise<{ data: number[]; skipToken?: string }>((r) => setTimeout(() => r(++page < 3 ? { data: [page], skipToken: "more" } : { data: [page] }), 40_000));
    const got = allWhere(slow);
    await vi.advanceTimersByTimeAsync(121_000);
    expect(await got).toEqual([1, 2, 3]);
  });
});

describe("every tab, card and page whose code loads on demand", () => {
  it("is mounted through loadInto, which says when it could not load", async () => {
    const at = async (p: string) => (await import("node" + ":fs")).readFileSync(p, "utf8") as string;
    for (const f of ["src/screens/hub.ts", "src/cardRegistry.ts", "src/priorities/lifecycle.ts"]) {
      const s = await at(f);
      expect(s, f).toContain("loadInto(");
      // a mount behind a bare import leaves its place empty
      expect(s.match(/void import\("[^"]+"\)\.then\(\(?\{? ?(mount|m\) => \{\s*if \((!dead|!host))/g) ?? [], f).toEqual([]);
    }
  });
});
