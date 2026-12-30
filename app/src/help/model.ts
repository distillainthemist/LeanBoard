// Help callouts: the rules, with no screen in them, so they carry tests
// (docs/help-callouts-plan-2026-12-17.md). Loaded with the engine, on
// the first press of "?" — never import this from a screen.

export interface HelpCallout {
  id: string;
  title: string;
  text: string;
  /** The edge its marker sits on: left, right, top, bottom. Absent: the
   *  top-left corner. */
  at?: string;
  /** The callout it is a part of, where its name does not say so (a
   *  screen's own star on a shared row). */
  in?: string;
}
export interface HelpSurface {
  id: string;
  title: string;
  /** Changes when the surface's callouts change (tools/help-parse.mjs). */
  rev: string;
  callouts: HelpCallout[];
}
export interface HelpWords {
  /** Words the standard avoids that these screens use as names. */
  allow?: string[];
  surfaces: HelpSurface[];
}

/** A rectangle in the window, in pixels from its top-left. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A marker's width and height. */
export const MARKER = 22;
/** The list's width, and the room kept between it and the window. */
export const LIST_WIDTH = 340;
export const LIST_GAP = 12;
/** Under this width there is no room for a list: a bubble on a press. */
export const NARROW_BELOW = 900;

/** The callout this one is a PART of: the longest other name it
 *  extends ("…tile.edge" is a part of "…tile"). "" when it stands alone. */
export function parentOf(id: string, ids: string[]): string {
  let best = "";
  for (const other of ids) {
    if (other !== id && id.startsWith(other + ".") && other.length > best.length) best = other;
  }
  return best;
}

/** The callout a callout is a part of: the one it names ("in"), else
 *  the one its own name extends. "" when it stands alone. */
export function partOf(c: { id: string; in?: string }, ids: string[]): string {
  return c.in !== undefined && c.in !== "" && ids.includes(c.in) ? c.in : parentOf(c.id, ids);
}

/** An element's own words, tidied: one line, no menu arrow, not long. */
export function cleanLabel(raw: string): string {
  const s = raw.replace(/\s+/g, " ").replace(/\s*[▾▸ⓘ]\s*$/, "").trim();
  return s.length > 48 ? `${s.slice(0, 47).trimEnd()}…` : s;
}

/** "{label}" becomes the element's own words; with none, "This control". */
export function fillLabel(text: string, label: string): string {
  return text.replace(/\{label\}/g, label !== "" ? label : "This control");
}

export interface Candidate {
  /** Some of it is inside the window. */
  inView: boolean;
  /** The list would lie over it. */
  covered: boolean;
  /** How many of the callout's parts it carries. */
  parts: number;
}

/** Where a thing repeats (a tile, a row), ONE carries the markers
 *  (stage 0 walk, item 2): the first in view with the most parts,
 *  clear of the list before under it, in view before out of it. -1
 *  with none. */
export function pickExample(list: Candidate[]): number {
  const rank = (c: Candidate) => (c.inView ? (c.covered ? 1 : 2) : 0);
  let best = -1;
  list.forEach((c, i) => {
    if (best < 0) {
      best = i;
      return;
    }
    const b = list[best]!;
    if (rank(c) > rank(b) || (rank(c) === rank(b) && c.parts > b.parts)) best = i;
  });
  return best;
}

const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
export const overlaps = (a: Box, b: Box, gap = 0): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** The part of `a` inside `b`, or null. */
export function intersect(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const btm = Math.min(a.y + a.h, b.y + b.h);
  return r - x > 0 && btm - y > 0 ? { x, y, w: r - x, h: btm - y } : null;
}

/** Where the list goes for a side. `top`: where it starts — under
 *  whatever stands at the head of its column (listTop). */
export function listBox(side: "left" | "right", vw: number, vh: number, top = LIST_GAP): Box {
  return { x: side === "right" ? vw - LIST_WIDTH - LIST_GAP : LIST_GAP, y: top, w: LIST_WIDTH, h: Math.max(0, vh - top - LIST_GAP) };
}

/** Where the list starts on a side: under what stands at the HEAD of
 *  its column — the button that opened help, a toolbar's buttons — so
 *  they stay in view. `heads`: the boxes of those things. One that ends
 *  in the top quarter of the window moves the list down; one lower (or
 *  scrolled out above the window) does not. */
export function listTop(side: "left" | "right", heads: Box[], vw: number, vh: number): number {
  const col = listBox(side, vw, vh);
  let top = LIST_GAP;
  for (const b of heads) {
    const inColumn = b.x < col.x + col.w && col.x < b.x + b.w;
    const bottom = b.y + b.h;
    if (inColumn && bottom > 0 && bottom < vh / 4) top = Math.max(top, bottom + 8);
  }
  return top;
}

/** The list takes the side with fewer marked things under it (decision
 *  4), once it has started under the head of each column; level, the
 *  right. `button`: the button that opened help, which is a head too. */
export function listSide(boxes: Box[], vw: number, vh: number, button: Box | null = null): "left" | "right" {
  const heads = button !== null ? [...boxes, button] : boxes;
  const under = (side: "left" | "right") => boxes.filter((b) => overlaps(b, listBox(side, vw, vh, listTop(side, heads, vw, vh)))).length;
  return under("left") < under("right") ? "left" : "right";
}

/** The places a marker may sit against its thing, best first. */
function spots(box: Box, at: string): { x: number; y: number }[] {
  const mid = centre(box);
  const named: Record<string, { x: number; y: number }> = {
    left: { x: box.x, y: mid.y },
    right: { x: box.x + box.w, y: mid.y },
    top: { x: mid.x, y: box.y },
    bottom: { x: mid.x, y: box.y + box.h },
  };
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x, y: box.y + box.h },
    { x: box.x + box.w, y: box.y },
    { x: box.x + box.w, y: box.y + box.h },
  ];
  const rest = [...corners, named.left!, named.right!, named.top!, named.bottom!];
  return named[at] ? [named[at]!, ...rest] : rest;
}

/** Where each marker goes: on its thing's top-left corner (or the edge
 *  the words name), half over it; moved to another corner or edge when
 *  it would lie on a marker already placed; kept inside the window
 *  (stage 0 walk, item 3). `null` in, `null` out: a thing out of view
 *  has no marker. Returns each marker's top-left. */
export function placeMarkers(targets: ({ box: Box; at: string } | null)[], vw: number, vh: number, size = MARKER): ({ x: number; y: number } | null)[] {
  const placed: Box[] = [];
  const clamp = (v: number, max: number) => Math.min(Math.max(2, v), Math.max(2, max - size - 2));
  return targets.map((t) => {
    if (t === null) return null;
    const boxes = spots(t.box, t.at).map((p) => ({ x: clamp(p.x - size / 2, vw), y: clamp(p.y - size / 2, vh), w: size, h: size }));
    let pick = boxes.find((b) => !placed.some((p) => overlaps(b, p, 2)));
    if (!pick) {
      // every corner and edge is taken: step down from the first
      const first = boxes[0]!;
      for (let k = 1; k <= 12 && !pick; k++) {
        const b = { ...first, y: clamp(first.y + k * (size + 2), vh) };
        if (!placed.some((p) => overlaps(b, p, 2))) pick = b;
      }
    }
    const b = pick ?? boxes[0]!;
    placed.push(b);
    return { x: b.x, y: b.y };
  });
}

/** The marked thing under a point: the smallest that holds it (a part
 *  of a tile before the tile). -1 with none. */
export function hitTarget(boxes: (Box | null)[], x: number, y: number): number {
  let best = -1;
  let area = Infinity;
  boxes.forEach((b, i) => {
    if (b === null || x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return;
    if (b.w * b.h < area) {
      area = b.w * b.h;
      best = i;
    }
  });
  return best;
}

/** The next line for an arrow key: it stops at each end. */
export function stepActive(active: number, dir: 1 | -1, count: number): number {
  if (count === 0) return -1;
  if (active < 0) return dir === 1 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, active + dir));
}
