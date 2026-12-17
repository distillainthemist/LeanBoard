import { describe, expect, it } from "vitest";
import {
  LIST_GAP,
  LIST_WIDTH,
  MARKER,
  cleanLabel,
  fillLabel,
  hitTarget,
  intersect,
  listBox,
  listSide,
  listTop,
  overlaps,
  parentOf,
  partOf,
  pickExample,
  placeMarkers,
  stepActive,
  type Box,
} from "../help/model";

// Help callouts (docs/help-callouts-plan-2026-12-17.md): the rules the
// engine draws by, with no screen in them.
import { helpFresh } from "../help/help";

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

describe("a part of a callout", () => {
  const ids = ["pri.matrix.tile", "pri.matrix.tile.edge", "pri.matrix.tile.circles", "pri.matrix.year", "pri.matrix.tiles"];
  it("is known by its name alone: it extends its parent's", () => {
    expect(parentOf("pri.matrix.tile.edge", ids)).toBe("pri.matrix.tile");
    expect(parentOf("pri.matrix.tile", ids)).toBe("");
    expect(parentOf("pri.matrix.year", ids)).toBe("");
  });
  it("is not fooled by a name that merely begins the same", () => {
    expect(parentOf("pri.matrix.tiles", ids)).toBe("");
  });
  it("takes the nearest parent", () => {
    expect(parentOf("a.b.c.d", ["a.b", "a.b.c", "a.b.c.d"])).toBe("a.b.c");
  });
  it("may say whose part it is where its name does not: a screen's star on a shared row", () => {
    const all = ["shared.initrow", "pri.popup.init.star", "pri.popup.tabs"];
    expect(partOf({ id: "pri.popup.init.star", in: "shared.initrow" }, all)).toBe("shared.initrow");
    expect(partOf({ id: "pri.popup.tabs" }, all)).toBe("");
    // (named a parent that is not on this screen: it stands alone)
    expect(partOf({ id: "pri.popup.tabs", in: "shared.gone" }, all)).toBe("");
  });
});

describe("a control's own words", () => {
  it("are read tidy: one line, no menu arrow, not long", () => {
    expect(cleanLabel("  ▶ Executive\n   summary ")).toBe("▶ Executive summary");
    expect(cleanLabel("Weipa ▾")).toBe("Weipa");
    expect(cleanLabel("x".repeat(80)).length).toBe(48);
  });
  it("fill {label}, so a renamed button cannot make the words wrong", () => {
    expect(fillLabel("{label}", "＋ Priority")).toBe("＋ Priority");
    expect(fillLabel("Press {label} to add one.", "＋ Priority")).toBe("Press ＋ Priority to add one.");
    expect(fillLabel("{label}", "")).toBe("This control");
  });
});

describe("one example where a thing repeats", () => {
  const c = (inView: boolean, covered: boolean, parts: number) => ({ inView, covered, parts });
  it("is the first in view with the most parts", () => {
    expect(pickExample([c(true, false, 3), c(true, false, 5), c(true, false, 5)])).toBe(1);
  });
  it("is one clear of the list before one under it", () => {
    expect(pickExample([c(true, true, 6), c(true, false, 2)])).toBe(1);
  });
  it("is one in view before one out of it", () => {
    expect(pickExample([c(false, false, 6), c(true, true, 1)])).toBe(1);
  });
  it("is the first when nothing tells them apart, and none of none", () => {
    expect(pickExample([c(true, false, 2), c(true, false, 2)])).toBe(0);
    expect(pickExample([])).toBe(-1);
  });
});

describe("the list's side", () => {
  const vw = 1440;
  const vh = 900;
  it("is the side with fewer marked things under it; level, the right", () => {
    expect(listSide([box(1300, 100, 50, 30), box(1350, 200, 50, 30), box(20, 100, 50, 30)], vw, vh)).toBe("left");
    expect(listSide([box(20, 100, 50, 30), box(30, 300, 50, 30), box(1300, 100, 50, 30)], vw, vh)).toBe("right");
    expect(listSide([], vw, vh)).toBe("right");
  });
  it("starts under what stands at the head of its column: Help in the top bar, a toolbar's buttons", () => {
    const help = box(1300, 8, 80, 40);
    const toolbar = box(1200, 60, 120, 44);
    expect(listTop("right", [help], vw, vh)).toBe(56);
    expect(listTop("right", [help, toolbar], vw, vh)).toBe(112);
    expect(listTop("left", [help, toolbar], vw, vh)).toBe(LIST_GAP);
    expect(listBox("right", vw, vh, 112)).toEqual({ x: vw - LIST_WIDTH - LIST_GAP, y: 112, w: LIST_WIDTH, h: vh - 112 - LIST_GAP });
  });
  it("is not moved down by a thing lower than the top quarter, or scrolled out above the window", () => {
    expect(listTop("right", [box(1380, 500, 44, 44)], vw, vh)).toBe(LIST_GAP);
    expect(listTop("right", [box(1380, -200, 44, 44)], vw, vh)).toBe(LIST_GAP);
    expect(listTop("right", [], vw, vh)).toBe(LIST_GAP);
  });
  it("counts a toolbar at the head of a column as clear of the list", () => {
    // three buttons at the top right, a year at the top left and a key lower down on the left
    const things = [box(1200, 60, 80, 44), box(1290, 60, 80, 44), box(1150, 60, 40, 44), box(20, 60, 80, 44), box(20, 300, 50, 30)];
    expect(listSide(things, vw, vh)).toBe("right");
    // …where a list starting at the very top would have had three under it
    expect(things.filter((b) => overlaps(b, listBox("right", vw, vh))).length).toBe(3);
  });
});

describe("where the markers sit", () => {
  const vw = 1000;
  const vh = 800;
  it("on the thing's top-left corner, half over it", () => {
    const [p] = placeMarkers([{ box: box(100, 200, 80, 40), at: "" }], vw, vh);
    expect(p).toEqual({ x: 100 - MARKER / 2, y: 200 - MARKER / 2 });
  });
  it("on the edge the words name", () => {
    const [p] = placeMarkers([{ box: box(100, 200, 80, 40), at: "left" }], vw, vh);
    expect(p).toEqual({ x: 100 - MARKER / 2, y: 220 - MARKER / 2 });
  });
  it("moved to another corner when a marker is already there", () => {
    const same = { box: box(100, 200, 80, 40), at: "" };
    const [a, b, c] = placeMarkers([same, same, same], vw, vh);
    const boxes = [a, b, c].map((p) => box(p!.x, p!.y, MARKER, MARKER));
    expect(overlaps(boxes[0]!, boxes[1]!)).toBe(false);
    expect(overlaps(boxes[0]!, boxes[2]!)).toBe(false);
    expect(overlaps(boxes[1]!, boxes[2]!)).toBe(false);
  });
  it("seven on one small thing: every one has a place of its own", () => {
    const tile = { box: box(100, 200, 60, 30), at: "" };
    const all = placeMarkers(Array.from({ length: 12 }, () => tile), vw, vh).map((p) => box(p!.x, p!.y, MARKER, MARKER));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlaps(all[i]!, all[j]!)).toBe(false);
  });
  it("kept inside the window", () => {
    const [p, q] = placeMarkers(
      [
        { box: box(0, 0, 80, 40), at: "" },
        { box: box(960, 780, 40, 20), at: "right" },
      ],
      vw,
      vh
    );
    expect(p).toEqual({ x: 2, y: 2 });
    expect(q!.x).toBeLessThanOrEqual(vw - MARKER - 2);
    expect(q!.y).toBeLessThanOrEqual(vh - MARKER - 2);
  });
  it("none for a thing that is out of view", () => {
    expect(placeMarkers([null, { box: box(10, 10, 10, 10), at: "" }], vw, vh)[0]).toBeNull();
  });
});

describe("the thing under a point", () => {
  const tile = box(100, 100, 200, 150);
  const circles = box(110, 200, 60, 16);
  it("is the smallest that holds it: a part before its tile", () => {
    expect(hitTarget([tile, circles], 120, 205)).toBe(1);
    expect(hitTarget([tile, circles], 250, 120)).toBe(0);
  });
  it("is none on the bare screen, and never a thing out of view", () => {
    expect(hitTarget([tile, circles], 10, 10)).toBe(-1);
    expect(hitTarget([null, null], 120, 205)).toBe(-1);
  });
});

describe("boxes", () => {
  it("meet or do not", () => {
    expect(intersect(box(0, 0, 10, 10), box(5, 5, 10, 10))).toEqual(box(5, 5, 5, 5));
    expect(intersect(box(0, 0, 10, 10), box(10, 0, 10, 10))).toBeNull();
    expect(overlaps(box(0, 0, 10, 10), box(11, 0, 10, 10))).toBe(false);
    expect(overlaps(box(0, 0, 10, 10), box(11, 0, 10, 10), 2)).toBe(true);
  });
});

describe("the dot on Help (stage 4)", () => {
  it("shows where the person has never opened help", () => {
    expect(helpFresh(undefined, "ab12cd34:20")).toBe("first");
  });
  it("is gone once they have, while the screen's callouts stay the same set", () => {
    expect(helpFresh("ab12cd34:20", "ab12cd34:20")).toBe("");
  });
  it("comes back when the screen gains a callout", () => {
    expect(helpFresh("ab12cd34:20", "ffee0011:21")).toBe("more");
    // one added and one removed: the set changed and did not shrink
    expect(helpFresh("ab12cd34:20", "99887766:20")).toBe("more");
  });
  it("does not come back for a callout that is only removed", () => {
    expect(helpFresh("ab12cd34:20", "55443322:19")).toBe("");
  });
  it("is never shown for a screen whose shape is not known", () => {
    expect(helpFresh(undefined, undefined)).toBe("");
    expect(helpFresh("ab12cd34:20", "")).toBe("");
  });
});

describe("the arrow keys", () => {
  it("start at an end and stop at each end", () => {
    expect(stepActive(-1, 1, 5)).toBe(0);
    expect(stepActive(-1, -1, 5)).toBe(4);
    expect(stepActive(4, 1, 5)).toBe(4);
    expect(stepActive(0, -1, 5)).toBe(0);
    expect(stepActive(2, 1, 5)).toBe(3);
    expect(stepActive(-1, 1, 0)).toBe(-1);
  });
});
