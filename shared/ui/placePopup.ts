// Where a popup goes against the button that opened it — THE one rule
// (issue review 2026-12-02, issue 2). Until then 29 places set
// `top = button.bottom + 4` by hand and 25 of them never asked whether
// the popup fitted: a menu opened from the last tile of a column ran
// off the bottom of the window, and the items below the edge could not
// be reached at all.
//
// The rule: below the button if it fits; above if it fits there and not
// below; otherwise the side with more room, held inside the window with
// a height limit so the popup scrolls within itself (Ben, 2026-12-06).
//
// `popupPlace` is pure and carries the tests; `placePopup` is the thin
// DOM half. Nothing else in the app may place a popup under a button —
// `app/tools/popup-gate.mjs` refuses it.

export interface PopupBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PopupPlaceOpts {
  /** Which edge of the button the popup lines up with. Default "left". */
  align?: "left" | "right";
  /** Pixels between the button and the popup. Default 4. */
  gap?: number;
  /** Pixels kept clear of every edge of the window. Default 8. */
  margin?: number;
}

export interface PopupPlace {
  top: number;
  left: number;
  side: "below" | "above";
  /** Set only when the popup fits on neither side: its height limit. */
  maxHeight: number | null;
}

/** Below this much room a side is not worth opening into. */
const WORTH = 140;

export function popupPlace(
  anchor: PopupBox,
  size: { width: number; height: number },
  view: { width: number; height: number },
  opts: PopupPlaceOpts = {}
): PopupPlace {
  const gap = opts.gap ?? 4;
  const margin = opts.margin ?? 8;
  const below = view.height - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;

  // across: lined up with the button, then pulled inside the window
  const wanted = opts.align === "right" ? anchor.right - size.width : anchor.left;
  const left = Math.max(margin, Math.min(wanted, view.width - size.width - margin));

  if (size.height <= below) return { top: anchor.bottom + gap, left, side: "below", maxHeight: null };
  if (size.height <= above) return { top: anchor.top - gap - size.height, left, side: "above", maxHeight: null };

  // fits on neither side: the roomier one, with a limit — or, when
  // neither is worth opening into (a phone on its side), the whole
  // window between its margins, over the button
  if (Math.max(below, above) < WORTH) {
    return { top: margin, left, side: "below", maxHeight: Math.max(0, view.height - 2 * margin) };
  }
  if (below >= above) return { top: anchor.bottom + gap, left, side: "below", maxHeight: below };
  return { top: margin, left, side: "above", maxHeight: above };
}

export interface PlacePopupOpts extends PopupPlaceOpts {
  /** The part of the popup that scrolls, when it has one of its own (a
   *  pane with a pinned footer). The height limit then goes on IT — one
   *  scroller, not two — and is always set, to the room on the chosen
   *  side, so content that grows later still stays inside the window. */
  scroller?: HTMLElement;
}

/** Place `pop` against `anchor` by the rule above. The popup is added to
 *  the page first if it is not in it (a size cannot be read otherwise),
 *  and is positioned `fixed`. Call it AFTER the popup has its content;
 *  call it again if the content changes height. */
export function placePopup(pop: HTMLElement, anchor: Element | PopupBox, opts: PlacePopupOpts = {}): PopupPlace {
  if (!pop.isConnected) document.body.appendChild(pop);
  const a = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
  const sc = opts.scroller ?? null;
  const scrolled = sc?.scrollTop ?? 0;
  pop.style.position = "fixed";
  // measure at its natural height: an earlier limit must not shrink it
  pop.style.maxHeight = "";
  if (sc !== null) sc.style.maxHeight = "none";
  pop.style.right = "auto";
  pop.style.bottom = "auto";
  const r = pop.getBoundingClientRect();
  // the width WITHOUT the page's own scrollbar, which lies over a popup
  const view = { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight };
  const place = popupPlace({ left: a.left, top: a.top, right: a.right, bottom: a.bottom }, { width: r.width, height: r.height }, view, opts);
  pop.style.top = `${Math.round(place.top)}px`;
  pop.style.left = `${Math.round(place.left)}px`;
  if (sc !== null) {
    // the room on the side it opened into, less the popup's own chrome
    const gap = opts.gap ?? 4;
    const margin = opts.margin ?? 8;
    const room = place.maxHeight ?? (place.side === "below" ? view.height - a.bottom - gap - margin : a.top - gap - margin);
    const chrome = r.height - sc.getBoundingClientRect().height;
    sc.style.maxHeight = `${Math.max(80, Math.floor(room - chrome))}px`;
    sc.style.overflowY = "auto";
    sc.scrollTop = scrolled;
    // opened above, it must still end at the button once it is limited
    if (place.side === "above" && place.maxHeight === null) {
      pop.style.top = `${Math.round(a.top - gap - pop.getBoundingClientRect().height)}px`;
    }
  } else if (place.maxHeight !== null) {
    pop.style.maxHeight = `${Math.floor(place.maxHeight)}px`;
    pop.style.overflowY = "auto";
  }
  return place;
}
