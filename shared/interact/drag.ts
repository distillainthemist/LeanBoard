// Unified pointer interaction: one code path for mouse, touch and pen via
// Pointer Events. Drag starts only after a small movement threshold so taps
// stay taps; long-press is exposed for touch context menus.
//
// A card in a list that scrolls passes `holdToDrag` (Ben, 2026-12-29:
// "Hold, then drag"): by touch or pen the card lifts only after it has
// been held still for HOLD_MS, and a plain swipe is left to the browser,
// which scrolls. The mouse is as it was. Such a card's CSS says
// `touch-action: manipulation`, never `none`, or nothing can scroll.

export interface DragCallbacks {
  /** Fired once the movement threshold is crossed. */
  onStart?: (e: PointerEvent) => void;
  onMove?: (e: PointerEvent, dx: number, dy: number) => void;
  /** Fired on release after a drag started. */
  onEnd?: (e: PointerEvent, dx: number, dy: number) => void;
  /** Fired on release when the threshold was never crossed (a tap/click). */
  onTap?: (e: PointerEvent) => void;
  /** Fired when the pointer stays down without moving for `longPressMs`. */
  onLongPress?: (e: PointerEvent) => void;
  threshold?: number; // px, default 6
  longPressMs?: number; // default 500
  /** By touch: a swipe scrolls, and the drag starts after a hold. */
  holdToDrag?: boolean;
  /** The browser took the pointer away in the middle of a drag: put
   *  things back, drop nothing. Without it `onEnd` is called. */
  onCancel?: () => void;
}

/** How long a card is held before it lifts. Under the half second at
 *  which phones open their own long-press menu. */
export const HOLD_MS = 330;

export function makeInteractive(el: HTMLElement | SVGElement, cb: DragCallbacks): void {
  const threshold = cb.threshold ?? 6;
  const longPressMs = cb.longPressMs ?? 500;
  // the union of element types defeats the typed addEventListener overloads
  const target = el as HTMLElement;
  /** A held card is up: the page must not scroll and no menu may open. */
  let lifted = false;
  if (cb.holdToDrag) {
    // on the card from the start and not passive: a listener added once
    // the finger is down is too late to stop the browser's own scroll
    target.addEventListener("touchmove", (e) => lifted && e.cancelable && e.preventDefault(), { passive: false });
    target.addEventListener("contextmenu", (e) => lifted && e.preventDefault());
  }

  target.addEventListener("pointerdown", (down: PointerEvent) => {
    if (down.button !== 0 && down.pointerType === "mouse") return;
    // Ignore presses that start on an embedded control (a button, link, form
    // field, or an element opting out via [data-ltk-stop]) inside the target:
    // those handle their own clicks, so the tap/drag must not also fire.
    const origin = down.target as Element | null;
    const inner =
      origin && origin.closest
        ? origin.closest("button, a, input, select, textarea, [data-ltk-stop]")
        : null;
    if (inner && inner !== target && target.contains(inner)) return;
    let dragging = false;
    let longPressed = false;
    const startX = down.clientX;
    const startY = down.clientY;

    const timer = cb.onLongPress
      ? setTimeout(() => {
          if (!dragging) {
            longPressed = true;
            cb.onLongPress!(down);
          }
        }, longPressMs)
      : null;

    const hold = cb.holdToDrag === true && down.pointerType !== "mouse";
    const lift = hold
      ? setTimeout(() => {
          dragging = true;
          lifted = true;
          if (cb.onStart) cb.onStart(down);
        }, HOLD_MS)
      : null;

    const done = () => {
      if (timer) clearTimeout(timer);
      if (lift) clearTimeout(lift);
      lifted = false;
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) >= threshold) {
        // moved before it lifted: a swipe, and the browser's to scroll
        if (hold) return done();
        dragging = true;
        if (timer) clearTimeout(timer);
        try {
          target.setPointerCapture(down.pointerId);
        } catch {
          /* capture unavailable — drag still works via document listeners */
        }
        if (cb.onStart) cb.onStart(e);
      }
      if (dragging && cb.onMove) cb.onMove(e, dx, dy);
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      done();
      if (dragging) {
        if (e.type === "pointercancel" && cb.onCancel) cb.onCancel();
        else if (cb.onEnd) cb.onEnd(e, e.clientX - startX, e.clientY - startY);
      } else if (!longPressed && cb.onTap && e.type === "pointerup") {
        cb.onTap(e);
      }
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  });
}
