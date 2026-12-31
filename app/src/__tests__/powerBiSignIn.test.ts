// One Power BI sign-in for a board, asked for as it opens (Ben,
// 2026-12-31). The reports wait, one is shown in a panel, and a press
// lets the rest load: whether Power BI is signed in cannot be read.
import { describe, expect, it, vi } from "vitest";
import { createHold } from "../powerBiSignIn";
import { createReloader } from "../embedReload";
import boardSrc from "../screens/board.ts?raw";
import panelSrc from "../powerBiSignIn.ts?raw";

const PBI = "https://app.powerbi.com/reportEmbed?reportId=";
const world = (settled = false) => {
  let gather: (() => void) | null = null;
  let answer: ((signedIn: boolean) => void) | null = null;
  const log: string[] = [];
  const settle = vi.fn();
  const closed = vi.fn();
  const h = createHold({
    settled: () => settled,
    settle,
    loadFrame: (key) => log.push(`frame ${key}`),
    ask: (key, done) => {
      log.push(`ask ${key}`);
      answer = done;
      return closed;
    },
    later: (fn) => {
      gather = fn;
      return () => (gather = null);
    },
  });
  const tile = (key: string, url = PBI + key) => {
    const release = () => log.push(`load ${key}`);
    return { release, waits: h.hold(key, url, release) };
  };
  return { h, log, settle, closed, tile, gathered: () => gather?.(), answer: (v: boolean) => answer?.(v), asked: () => answer !== null };
};

describe("a board with two or more Power BI reports, from a fresh browser", () => {
  it("holds them all, loads the first for the panel, and loads the rest once on the press", () => {
    const w = world();
    expect(["a", "b", "c"].map((k) => w.tile(k).waits)).toEqual([true, true, true]);
    expect(w.log).toEqual([]);
    w.gathered();
    expect(w.log).toEqual(["frame a", "ask a"]);
    w.answer(true);
    expect(w.settle).toHaveBeenCalledWith(true);
    expect(w.log.slice(2)).toEqual(["load a", "load b", "load c"]);
    expect(w.tile("a").waits).toBe(false); // drawn again: nothing waits now
  });
  it("Not now loads them too, each with its own sign-in as before", () => {
    const w = world();
    w.tile("a");
    w.tile("b");
    w.gathered();
    w.answer(false);
    expect(w.settle).toHaveBeenCalledWith(false);
    expect(w.log.slice(2)).toEqual(["load a", "load b"]);
  });
  it("a tile drawn again under the panel keeps its place, and its old self is not loaded", () => {
    const w = world();
    const old = w.tile("a");
    w.tile("b");
    w.gathered();
    const loads = vi.fn();
    expect(w.h.hold("a", PBI + "a", loads)).toBe(true);
    w.h.drop("a", old.release);
    w.answer(true);
    expect(loads).toHaveBeenCalledTimes(1);
    expect(w.log).not.toContain("load a");
  });
  it("leaving the board takes the panel away and answers nothing", () => {
    const w = world();
    w.tile("a");
    w.tile("b");
    w.gathered();
    w.h.destroy();
    expect(w.closed).toHaveBeenCalledTimes(1);
    expect(w.settle).not.toHaveBeenCalled();
    expect(w.log.filter((l) => l.startsWith("load"))).toEqual([]);
  });
});

describe("nothing is asked", () => {
  it("of one report: it loads after the tiles have gathered", () => {
    const w = world();
    w.tile("a");
    w.gathered();
    expect(w.asked()).toBe(false);
    expect(w.settle).not.toHaveBeenCalled();
    expect(w.log).toEqual(["load a"]);
  });
  it("in a sitting that has answered, or of a page that is not Power BI", () => {
    expect(world(true).tile("a").waits).toBe(false);
    expect(world().tile("web", "https://example.com/page").waits).toBe(false);
  });
});

it("after the panel's sign-in no automatic reload is owed; after Not now it still is", () => {
  const go = (signed: boolean) => {
    const reload = vi.fn();
    const r = createReloader(() => [{ key: "b", url: PBI + "b", reload }]);
    expect(r.touched()).toBe(false);
    if (signed) r.signedIn();
    r.cardOpened("a", PBI + "a");
    expect(r.touched()).toBe(true);
    r.backOnBoard();
    return reload.mock.calls.length;
  };
  expect([go(true), go(false)]).toEqual([0, 1]);
});

it("the board asks the hold on every road that loads or hides a tile's frame", () => {
  const watch = boardSrc.slice(boardSrc.indexOf("function watchTileForPreload"), boardSrc.indexOf("const loadGateSnaps"));
  expect(watch).toContain("if (hold.hold(key, url, release)) return;");
  expect(watch).toContain("if (!hold.hold(key, url, release)) queue();");
  expect(watch).toContain("else if (!hold.hold(key, url, release)) placeFrame(key, null);");
  expect(watch).toContain("hold.drop(key, release);");
  expect(boardSrc).toContain("cleanups.push(() => hold.destroy());");
});

it("the report in the panel is at its natural size, and has its own width back after", () => {
  const at = (t: string) => panelSrc.indexOf(t);
  expect(at("const width = frameContentWidth(key);")).toBeGreaterThan(0);
  expect(at("setFrameContentWidth(key, 0);")).toBeGreaterThan(at("const width = frameContentWidth(key);"));
  expect(at("setFrameContentWidth(key, width);")).toBeGreaterThan(at("const close = () => {"));
});
