// Is a mouse button or a finger down? Two things ask: a screen that would
// draw itself again under the press (keepFresh.ts), and a bar that would
// push the page down (afterPress).

let pressing = false;
let watching = false;
const waiting = new Set<() => void>();

/** Watch presses from now on. Call it where a screen is built. */
export function watchPresses(): void {
  if (watching) return;
  watching = true;
  const up = () => {
    pressing = false;
    if (waiting.size === 0) return;
    // the click of this press comes before the next task
    setTimeout(() => {
      const due = [...waiting];
      waiting.clear();
      for (const paint of due) paint();
    }, 0);
  };
  document.addEventListener("pointerdown", () => (pressing = true), true);
  for (const e of ["pointerup", "pointercancel", "dragend"]) document.addEventListener(e, up, true);
  window.addEventListener("blur", up);
}

/** A button held down is a drag, a selection or a press half made. */
export const isPressing = (): boolean => pressing;

/**
 * Paint what MOVES the page once the press in hand has landed. A box saves
 * its words as the person leaves it, and they leave it by pressing the next
 * thing: a bar that dropped in there and then moved that thing from under
 * the press, which did nothing (dev walk, 2026-12-31). `paint` reads the
 * state as it is when it runs. Needs `watchPresses`.
 */
export function afterPress(paint: () => void): void {
  if (pressing) waiting.add(paint);
  else paint();
}
