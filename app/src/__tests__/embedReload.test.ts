// One Power BI sign-in for a board (Ben, 2026-12-24, "Option 3": reload,
// no panel). Whether Power BI is signed in cannot be read, so nothing
// here asks: the frames nobody has opened are reloaded once when a person
// first leaves a Power BI card, and everything else is a deliberate press.
import { describe, expect, it } from "vitest";
import { createReloader, FrameLike } from "../embedReload";
import reloadSrc from "../embedReload.ts?raw";
import framesSrc from "../embedFrames.ts?raw";
import boardSrc from "../screens/board.ts?raw";
import editorSrc from "../screens/cardEditor.ts?raw";
import registrySrc from "../cardRegistry.ts?raw";
import headerSrc from "../improvement/boardHeader.ts?raw";
import embedSrc from "../../../controls/EmbedCard/editor.ts?raw";
import mainSrc from "../main.ts?raw";

const PBI = "https://app.powerbi.com/reportEmbed?reportId=";
const world = (urls: Record<string, string>) => {
  const reloads: string[] = [];
  const live = new Map(Object.entries(urls));
  const frames = (): FrameLike[] => [...live.entries()].map(([key, url]) => ({ key, url, reload: () => reloads.push(key) }));
  return { reloads, live, r: createReloader(frames) };
};

describe("the one automatic reload", () => {
  it("nothing is reloaded when a board is first drawn, or before any Power BI card was opened", () => {
    const w = world({ a: PBI + "1", b: PBI + "2" });
    expect(w.r.backOnBoard()).toBe(0);
    expect(w.reloads).toEqual([]);
  });
  it("back from the first Power BI card: the Power BI frames nobody opened are reloaded, and never the one that was", () => {
    const w = world({ a: PBI + "1", b: PBI + "2", c: PBI + "3", web: "https://example.com/page" });
    w.r.cardOpened("a", PBI + "1");
    expect(w.reloads).toEqual([]);
    expect(w.r.backOnBoard()).toBe(2);
    expect(w.reloads).toEqual(["b", "c"]);
  });
  it("it happens ONCE in a sitting", () => {
    const w = world({ a: PBI + "1", b: PBI + "2", c: PBI + "3" });
    w.r.cardOpened("a", PBI + "1");
    w.r.backOnBoard();
    w.r.cardOpened("b", PBI + "2");
    expect(w.r.backOnBoard()).toBe(0);
    expect(w.reloads).toEqual(["b", "c"]);
  });
  it("going on to a second Power BI card counts as leaving the first: that card's own stale frame is reloaded as it opens", () => {
    const w = world({ a: PBI + "1", b: PBI + "2", c: PBI + "3" });
    w.r.cardOpened("a", PBI + "1");
    expect(w.r.cardOpened("b", PBI + "2")).toBe(2);
    expect(w.reloads).toEqual(["b", "c"]);
    // and the board, reached later, has nothing left to do
    expect(w.r.backOnBoard()).toBe(0);
  });
  it("a frame not yet made when its card opens loads fresh, and is not reloaded", () => {
    const w = world({ a: PBI + "1" });
    w.r.cardOpened("a", PBI + "1");
    // card b is opened by a link before the board ever loaded its frame
    expect(w.r.cardOpened("b", PBI + "2")).toBe(0);
    expect(w.reloads).toEqual([]);
  });
  it("a card opened by its link first, then the board: nothing to reload, the board's frames load after the sign-in", () => {
    const w = world({ a: PBI + "1" });
    w.r.cardOpened("a", PBI + "1");
    expect(w.r.backOnBoard()).toBe(0);
    w.live.set("b", PBI + "2");
    expect(w.r.backOnBoard()).toBe(0);
    expect(w.reloads).toEqual([]);
  });
  it("an embed that is not Power BI is never reloaded by itself, and opening one starts nothing", () => {
    const w = world({ web: "https://example.com/page", b: PBI + "2" });
    expect(w.r.cardOpened("web", "https://example.com/page")).toBe(0);
    expect(w.r.backOnBoard()).toBe(0);
    expect(w.reloads).toEqual([]);
  });
});

describe("the deliberate presses", () => {
  it("“Reload Power BI reports” reloads every Power BI frame, opened or not, and no other embed", () => {
    const w = world({ a: PBI + "1", b: PBI + "2", web: "https://example.com/page" });
    w.r.cardOpened("a", PBI + "1");
    expect(w.r.count()).toBe(2);
    expect(w.r.reloadAll()).toBe(2);
    expect(w.reloads).toEqual(["a", "b"]);
  });
  it("a card's own ⟳ reloads that card's frame, whatever it embeds", () => {
    const w = world({ a: PBI + "1", web: "https://example.com/page" });
    expect(w.r.reloadOne("web")).toBe(true);
    expect(w.r.reloadOne("gone")).toBe(false);
    expect(w.reloads).toEqual(["web"]);
  });
});

describe("the wiring", () => {
  it("the focus view tells the reloader BEFORE it acquires the frame", () => {
    const at = editorSrc.indexOf("embedReload.cardOpened(key, url);");
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(editorSrc.indexOf("acquireFrame(key, url);", at));
  });
  it("the board asks once as it is drawn, and both kinds of board offer the deliberate reload only where there is a Power BI frame", () => {
    expect(boardSrc).toContain("embedReload.backOnBoard();");
    expect(boardSrc).toMatch(/embedReload\.count\(\) > 0\s*\? \[\{ label: "⟳ Reload Power BI reports"/);
    expect(boardSrc).toContain("entries.push(...reloadEntries());");
    expect(boardSrc).toContain("boardMenu: reloadEntries,");
    // an initiative's board takes the entry from its board: importing the
    // reloader there made one more chunk, and its name cost the shell 44 bytes
    expect(headerSrc).toContain("for (const e of o.boardMenu?.() ?? []) entries.push(e);");
    expect(headerSrc).not.toContain("embedReload\"");
  });
  it("⟳ on a card whose frame the host owns reloads that frame (it did nothing)", () => {
    expect(embedSrc).toMatch(/if \(this\.externalFrame\) \{\s*this\.externalRefresh\?\.\(\);\s*return;\s*\}/);
    expect(registrySrc).toContain("view.setExternalRefresh(() => void embedReload.reloadOne(frameKey(opts.boardId, opts.cardId)));");
  });
  it("the frame pool is untouched: it is in the shell, and still never reloads an unchanged address", () => {
    expect(framesSrc).not.toMatch(/export function reload|embedReload/);
    expect(framesSrc).toContain("if (entry.url === url) return;");
    // the reloader finds the frames by the key each host already carries
    expect(framesSrc).toContain("host.dataset.frameKey = key;");
    expect(reloadSrc).toContain('document.querySelectorAll<HTMLElement>(".app-embed-frame-host")');
    expect(mainSrc).not.toContain("embedReload");
  });
  it("nothing guesses whether Power BI is signed in", () => {
    for (const signal of ["hasFocus", "activeElement", "sessionStorage", "addEventListener(\"load\"", "postMessage"]) expect(reloadSrc, signal).not.toContain(signal);
  });
});
