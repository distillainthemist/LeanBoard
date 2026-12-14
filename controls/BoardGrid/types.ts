// BoardGrid — the master-leanboard tile grid. Renders each card's stored
// svgExport INLINE in the DOM (never inside an <img>), which sidesteps the
// WebKit bug where foreignObject SVGs render unscaled in image contexts
// (the Phase 0 spike's zoomed-to-a-corner tiles), and keeps tile storage at
// SVG size (~15KB) instead of PNG (~50-250KB).
//
// This control has no document: the tiles are pure input, taps and drags
// are pure output. No envelope, no actions channel, no snapshots.

import { repairPictureMarkup } from "../../shared/export/styleText";

export interface BoardTile {
  pos: number; // 1-based anchor cell, row-major; 0 = take the next free spot
  cardId: string;
  cardType: string;
  title: string;
  /** Raw svg markup (rendered inline) or a data: image URI (rendered <img>). */
  svg: string;
  /** Column span (stretched cards). Clamped to the grid width at layout. */
  w: number;
  /** Row span. */
  h: number;
  /** Title-strip fill for the tile chip ("" = board default). */
  barColor: string;
  /** Meeting navigation order (distinct from layout pos); 0 = unset. */
  nav: number;
  /** Initiative boards (P6d): the stage chip on the title bar. */
  badge?: { text: string; fg: string; bg: string };
  /** Current-stage cards get a 2px accent ring (design 2.3). */
  ring?: boolean;
  /**
   * Nothing was ever saved for this card in this meeting — the tile is the
   * card type's generic empty state, not a record of what was there. Shown
   * as a badge so an empty card on a past board cannot be mistaken for one
   * that was filled in and happened to look sparse.
   */
  noData?: boolean;
}

/**
 * The size a LIVE tile is first mounted at, before the first fit. Until
 * 2026-10-30 every live tile was laid out on this one fixed stage and
 * scaled to its slot — 3–7 px text on a laptop, letterbox bands on a
 * wall, and no card could tell (card-responsiveness-review-2026-10-30).
 * The stage now FOLLOWS THE SLOT (`liveStageFor`); these remain the
 * initial size and the stored-snapshot path's viewBox.
 */
export const LIVE_TILE_W = 640;
export const LIVE_TILE_H = 420;

/** The narrowest stage a live tile is laid out on: a slot narrower than
 *  this is drawn on a 480 px stage and shrunk, so a card's narrow rule
 *  (its "phone" tier) is what a tight slot shows, not a thumbnail. */
export const LIVE_STAGE_MIN_W = 480;
/** The widest: past this a huge slot magnifies modestly rather than
 *  laying the card out across the whole wall. */
export const LIVE_STAGE_MAX_W = 1120;
/** The shortest stage a live tile is laid out on: a slot shorter in
 *  proportion (a five-by-four wall gives 370 × 150 px slots) is drawn on
 *  a 300 px-tall stage and scaled down, centred, so a matrix or a
 *  fishbone shows whole rather than its top rows (Ben, 2026-10-30). */
export const LIVE_STAGE_MIN_H = 300;
/** Under this effective scale the wall flips to the list — a 1366
 *  laptop with the details pane open and three rows would otherwise
 *  show thumbnails. */
export const LIVE_MIN_SCALE = 0.6;

export interface LiveStage {
  w: number;
  h: number;
  /** The transform scale that fits the stage into the slot. */
  k: number;
  /** The horizontal offset that centres a height-bound stage. */
  left: number;
}

/** The stage for a slot: the slot's own shape, its width clamped to
 *  [LIVE_STAGE_MIN_W, LIVE_STAGE_MAX_W] and its height at least
 *  LIVE_STAGE_MIN_H; a slot inside the clamps renders at natural size
 *  (k = 1), a narrower one shrinks, a wider one grows, a very short one
 *  is scaled down to its height and centred. */
export function liveStageFor(slotW: number, slotH: number): LiveStage {
  if (!(slotW > 0) || !(slotH > 0)) return { w: LIVE_TILE_W, h: LIVE_TILE_H, k: 1, left: 0 };
  const w = Math.min(LIVE_STAGE_MAX_W, Math.max(LIVE_STAGE_MIN_W, Math.round(slotW)));
  const h = Math.max(LIVE_STAGE_MIN_H, Math.round((w * slotH) / slotW));
  const k = Math.min(slotW / w, slotH / h);
  return { w, h, k, left: Math.max(0, Math.round(((slotW - w * k) / 2) * 100) / 100) };
}

/** Does the wall list? Under LIST_MAX_WIDTH of its own width (the phone
 *  rule), or when a column's slot would scale below LIVE_MIN_SCALE. */
export function wantsList(gridW: number, cols: number): boolean {
  if (!(gridW > 0)) return false;
  if (gridW < LIST_MAX_WIDTH) return true;
  const slotW = gridW / Math.max(1, cols);
  return slotW / LIVE_STAGE_MIN_W < LIVE_MIN_SCALE;
}

/**
 * Mounts a display-only card into `host` (sized LIVE_TILE_W × LIVE_TILE_H
 * at mount, then resized to the slot's shape by the fit — the card's own
 * layout reflows) and returns its teardown. Supplied by the host app —
 * see BoardGridEditor.setLiveRenderer.
 */
export type LiveTileRenderer = (host: HTMLElement, tile: BoardTile) => () => void;

/** One tile resolved onto the grid: 0-based anchor cell + effective span. */
export interface PlacedTile {
  tile: BoardTile;
  col: number;
  row: number;
  w: number;
  h: number;
}

/** Below this many CSS pixels of the grid's OWN width (the pane, not the
 *  window) the wall renders as a LIST: one tile per row in reading
 *  order, each at full width (mobile review M2, 2026-10-07). */
export const LIST_MAX_WIDTH = 600;

/** The wall's tiles in reading order — row by row, left to right — the
 *  order the phone list shows them in. */
export function listOrder(placed: PlacedTile[]): PlacedTile[] {
  return [...placed].sort((a, b) => a.row - b.row || a.col - b.col);
}

export interface BoardLayout {
  cols: number;
  rows: number;
  placed: PlacedTile[];
  /** 0-based cells covered by no tile — each is an add / drop target. */
  free: { col: number; row: number }[];
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function asSpan(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 ? Math.min(6, Math.round(n)) : 1;
}

function asNav(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 ? Math.min(99, Math.round(n)) : 0;
}

/**
 * Parse the columnTitles input: JSON array preferred, CSV accepted (the
 * parseLegend contract). Never throws; empty/invalid = no header row.
 */
export function parseColumnTitles(raw: string | null | undefined): string[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      if (Array.isArray(arr)) return arr.map((v) => String(v ?? "").trim());
    } catch {
      /* fall through to CSV */
    }
  }
  return t.split(",").map((v) => v.trim());
}

/**
 * Parse tilesJSON: [{pos, cardId, cardType, title, svg, w, h, barColor,
 * nav}]. Tiles without a cardId are dropped; a missing/invalid pos gets the
 * next free spot when the grid is laid out; w/h default to a single cell.
 * Defensive; never throws.
 */
export function parseTiles(raw: string | null | undefined): BoardTile[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: BoardTile[] = [];
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const cardId = asStr(o.cardId).trim();
      if (cardId === "") continue;
      const pos = Number(o.pos);
      out.push({
        pos: Number.isFinite(pos) && pos >= 1 ? Math.round(pos) : 0,
        cardId,
        cardType: asStr(o.cardType).trim(),
        title: asStr(o.title).trim(),
        svg: asStr(o.svg),
        w: asSpan(o.w),
        h: asSpan(o.h),
        barColor: asStr(o.barColor).trim(),
        nav: asNav(o.nav),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Column count from the gridSize input: a bare number 1..6. Rows are never
 * specified — they derive from the content. Legacy "CxR" values still parse
 * (the column count is kept, the row count ignored). Empty/invalid = auto:
 * a near-square column count for the tiles' total cell area.
 */
export function parseColumns(
  raw: string | null | undefined,
  tiles: BoardTile[]
): number {
  const t = (raw ?? "").trim().toLowerCase();
  const m = /^(\d{1,2})\s*[x×]\s*\d{1,2}$/.exec(t);
  if (m) return Math.max(1, Math.min(6, Number(m[1])));
  const n = Number(t);
  if (t !== "" && Number.isInteger(n) && n >= 1 && n <= 6) return n;
  const area = Math.max(
    1,
    tiles.reduce((sum, tile) => sum + tile.w * tile.h, 0)
  );
  return Math.max(1, Math.min(6, Math.ceil(Math.sqrt(area))));
}

/** Layout can never run away past this many rows, whatever the input says. */
const MAX_ROWS = 24;

/** 1-based row-major pos of a 0-based cell. */
export function cellPos(cols: number, col: number, row: number): number {
  return row * cols + col + 1;
}

/**
 * Place every tile on a cols-wide grid. A tile anchors at its pos and covers
 * w×h cells; when its area collides with an earlier (lower-pos) tile, or its
 * span no longer fits its column, it scans forward to the first area that
 * fits. Rows are exactly what the content needs; `spareRow` (edit mode)
 * appends a blank row when the final row has no free cell, so there is
 * always somewhere to add or drop a card — the row disappears outside edit
 * mode because rows are derived, never stored.
 */
export function layoutBoard(
  tiles: BoardTile[],
  cols: number,
  spareRow: boolean
): BoardLayout {
  const occ: boolean[][] = [];
  const rowAt = (r: number): boolean[] => {
    while (occ.length <= r) occ.push(new Array<boolean>(cols).fill(false));
    return occ[r];
  };
  const fits = (col: number, row: number, w: number, h: number): boolean => {
    if (row + h > MAX_ROWS) return false;
    for (let r = row; r < row + h; r++) {
      for (let c = col; c < col + w; c++) {
        if (rowAt(r)[c]) return false;
      }
    }
    return true;
  };

  // anchor in pos order so the lower pos wins a contested area
  const ordered = tiles
    .map((tile, i) => ({ tile, i }))
    .sort(
      (a, b) =>
        (a.tile.pos || Number.MAX_SAFE_INTEGER) -
          (b.tile.pos || Number.MAX_SAFE_INTEGER) || a.i - b.i
    );

  const placed: PlacedTile[] = [];
  for (const { tile } of ordered) {
    const w = Math.max(1, Math.min(tile.w, cols));
    const h = Math.max(1, Math.min(tile.h, MAX_ROWS));
    const start = tile.pos >= 1 ? tile.pos - 1 : 0;
    for (let idx = start; idx < cols * MAX_ROWS; idx++) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      if (col + w > cols) continue;
      if (!fits(col, row, w, h)) continue;
      for (let r = row; r < row + h; r++) {
        for (let c = col; c < col + w; c++) rowAt(r)[c] = true;
      }
      placed.push({ tile, col, row, w, h });
      break;
    }
  }

  let rows = Math.max(1, ...placed.map((p) => p.row + p.h));
  const lastRowFull =
    placed.length > 0 && rowAt(rows - 1).every((cell) => cell);
  if (spareRow && lastRowFull && rows < MAX_ROWS) rows++;

  const free: { col: number; row: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!rowAt(r)[c]) free.push({ col: c, row: r });
    }
  }
  return { cols, rows, placed, free };
}

const URI_PREFIX = /^data:image\//i;

/** True when the tile's `svg` value is a data: image URI, not raw markup. */
export function isImageUri(svg: string): boolean {
  return URI_PREFIX.test(svg.trim());
}

/**
 * Parse + sanitise raw svg markup for inline rendering: drops script and
 * animation-timing elements, event-handler attributes and javascript: hrefs.
 * The markup comes from our own controls' exports, but the grid renders
 * whatever the table holds — so it cleans regardless. Returns null when the
 * markup does not parse as SVG.
 */
export function sanitizeSvg(markup: string): SVGSVGElement | null {
  const t = markup.trim();
  if (!t.startsWith("<svg")) return null;
  const read = (text: string): Document | null => {
    try {
      const d = new DOMParser().parseFromString(text, "image/svg+xml");
      return d.getElementsByTagName("parsererror").length > 0 ? null : d;
    } catch {
      return null;
    }
  };
  // a picture stored between v0.85.0 and v0.104.0 carries its CSS raw and
  // does not read as XML (report 9, 2026-12-13): its style text is made
  // safe on the way in and it is read again. Nothing stored is rewritten.
  const doc = read(t) ?? read(repairPictureMarkup(t));
  if (doc === null) return null;
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== "svg") return null;

  const banned = ["script", "animate", "set", "iframe", "embed", "object"];
  for (const tag of banned) {
    for (const node of Array.from(doc.getElementsByTagName(tag))) {
      node.parentNode?.removeChild(node);
    }
  }
  const walk = (el: Element) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (
        name.startsWith("on") ||
        ((name === "href" || name === "xlink:href" || name === "src") &&
          value.startsWith("javascript:"))
      ) {
        el.removeAttribute(attr.name);
      }
    }
    for (const child of Array.from(el.children)) walk(child);
  };
  walk(root);
  return root as unknown as SVGSVGElement;
}
