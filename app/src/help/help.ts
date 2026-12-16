// Help callouts on the live screen (docs/help-callouts-plan-2026-12-17.md).
// THE ONLY PART OF HELP A SCREEN MAY IMPORT. It is the name on an
// element and the "?" that opens help: a few hundred bytes. The engine
// and the words are fetched the first time "?" is pressed and not
// before — this file must import NOTHING (tools/import-gate.mjs, rule D).
//
//   helpName("pri.matrix.year", pill)        an element a callout points at
//   helpButton("pri.matrix", wrap)           the "?" of a screen or a popup
//
// Both take their name as a plain string FIRST, so the build check
// (tools/help-gate.mjs) can read every name out of the source and hold
// it against the words in docs/help/*.md, both ways.

/** Name an element so a callout can point at it. One element may carry
 *  several names (a tile, and its coloured edge). Returns the element. */
export function helpName<T extends Element>(id: string, node: T): T {
  const was = node.getAttribute("data-help");
  node.setAttribute("data-help", was !== null && was !== "" ? `${was} ${id}` : id);
  return node;
}

const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** In front: nothing (a popup, a scrim) lies over it. */
function inFront(b: HTMLElement): boolean {
  const r = b.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return top !== null && (top === b || b.contains(top));
}

let keyed = false;
/** ONE key listener for the whole app, added with the first "?" (stage
 *  0 walk, item 6): "?" outside a text box presses the "?" in front. It
 *  fetches nothing until then. An open help closes itself. */
function listenForKey(): void {
  if (keyed) return;
  keyed = true;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (document.querySelector(".app-help-layer") !== null) return;
    const front = Array.from(document.querySelectorAll<HTMLElement>(".app-help-btn")).filter(inFront);
    const b = front[front.length - 1];
    if (!b) return;
    e.preventDefault();
    b.click();
  });
}

/** The "?" of a screen or a popup. `root` holds the named elements.
 *  Place it where the screen is built: nothing watches for it. */
export function helpButton(surface: string, root: HTMLElement, cls = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "app-btn app-help-btn" + (cls !== "" ? ` ${cls}` : "");
  b.textContent = "?";
  b.title = "What is on this screen";
  b.setAttribute("aria-label", "Help: what is on this screen");
  b.setAttribute("data-help-for", surface);
  b.addEventListener("click", () => void import("./helpEngine").then((m) => m.toggleHelp({ surface, root })));
  listenForKey();
  return b;
}
