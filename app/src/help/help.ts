// Help callouts on the live screen (docs/help-callouts-plan-2026-12-17.md).
// THE ONLY PART OF HELP A SCREEN (OR THE SHELL) MAY IMPORT. It is the
// name on an element, a screen's word that it has callouts, and the two
// buttons that open help: about a kilobyte. The engine and the words
// are fetched the first time help is opened and not before — this file
// must import NOTHING (tools/import-gate.mjs, rule D).
//
//   helpName("pri.matrix.year", pill)     an element a callout points at
//   helpSurface("pri.matrix", wrap)       a SCREEN that has callouts
//   helpNone(wrap)                        …and when it is showing none
//   helpButton("pri.popup", box)          the "?" in a POPUP's own header
//   helpBarButton()                       "Help" in the app's top bar
//
// The dot on these buttons is NOT here: help/dot.ts, which the shell
// never loads (this file is in the shell, and the shell is at its
// ceiling).
//
// A screen is opened from the top bar (Ben, 2026-12-17: one place, left
// of Add action). A popup covers the top bar, so it carries its own "?"
// beside its ✕. The "?" key opens whichever is in front.
//
// A name is a plain string FIRST in the call, so the build check
// (tools/help-gate.mjs) can read every name out of the source and hold
// it against the words in docs/help/*.md, both ways.

const SURFACE = "data-help-surface";
/** Told to the top bar when a screen gains or loses its callouts. */
const CHANGED = "ltk-help-surface";

/** Name an element so a callout can point at it. One element may carry
 *  several names (a tile, and its coloured edge). Returns the element. */
export function helpName<T extends Element>(id: string, node: T): T {
  const was = node.getAttribute("data-help");
  node.setAttribute("data-help", was !== null && was !== "" ? `${was} ${id}` : id);
  return node;
}

/** A screen says it has callouts: `root` holds its named elements. Call
 *  it where the screen is drawn; nothing watches for it. */
export function helpSurface(surface: string, root: HTMLElement): void {
  root.setAttribute(SURFACE, surface);
  document.dispatchEvent(new Event(CHANGED));
}

/** …and says it has none in what it is showing now (its phone layout,
 *  a view of it that has no callouts). */
export function helpNone(root: HTMLElement): void {
  // told every time: going back to a tab that is already open changes
  // which screen is on show, and nothing else says so (a phone has no
  // pointer to come near the bar)
  root.removeAttribute(SURFACE);
  document.dispatchEvent(new Event(CHANGED));
}

const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const shown = (n: Element): boolean => {
  const r = n.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
/** A screen is on show when it has a size, or a child of it has: a board
 *  names the page's outer element, which is `display: contents` and so
 *  always measures nothing (Help was greyed on every board, 2026-12-31). */
export const screenShown = (n: Element): boolean => shown(n) || Array.from(n.children).some(shown);
/** In front: nothing (a popup, a scrim) lies over it. */
function inFront(b: HTMLElement): boolean {
  if (!shown(b)) return false;
  const r = b.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return top !== null && (top === b || b.contains(top));
}

/** The screen on show that has callouts, or null. */
function screenSurface(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[${SURFACE}]`)).filter(screenShown);
  return all[all.length - 1] ?? null;
}

const open = (surface: string, root: HTMLElement, button: () => HTMLElement | null): void =>
  void import("./helpEngine").then((m) => m.toggleHelp({ surface, root, button }));

let bar: HTMLButtonElement | null = null;
/** Open help for the screen on show, from the top bar. */
function openScreen(): void {
  const root = screenSurface();
  if (root === null || bar === null) {
    refreshBar();
    return;
  }
  open(root.getAttribute(SURFACE) ?? "", root, () => bar);
}
/** "Help" is greyed on a screen with no callouts: it stays in the bar,
 *  so its neighbours do not shift from tab to tab. */
function refreshBar(): void {
  if (bar !== null) bar.disabled = screenSurface() === null;
}

let keyed = false;
/** ONE key listener for the whole app (stage 0 walk, item 6): "?"
 *  outside a text box opens the help in front — a popup's own "?" when
 *  one is, else the screen's, when nothing lies over the top bar. It
 *  fetches nothing until then. An open help closes itself. */
function listenForKey(): void {
  if (keyed) return;
  keyed = true;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (document.querySelector(".app-help-layer") !== null) return;
    const front = Array.from(document.querySelectorAll<HTMLElement>("[data-help-for]")).filter(inFront);
    const b = front[front.length - 1];
    if (b) {
      e.preventDefault();
      b.click();
      return;
    }
    if (bar !== null && inFront(bar) && screenSurface() !== null) {
      e.preventDefault();
      openScreen();
    }
  });
}

/** "Help" in the app's top bar: built once, by the shell. `nav` is the
 *  bar's row of buttons. */
export function helpBarButton(nav: HTMLElement): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "app-btn app-btn-bar app-link-help";
  const icon = document.createElement("span");
  icon.className = "app-mode-icon";
  icon.textContent = "?";
  const word = document.createElement("span");
  word.textContent = "Help";
  b.append(icon, word);
  b.title = "What is on this screen";
  b.setAttribute("aria-label", "Help: what is on this screen");
  b.disabled = true;
  b.addEventListener("click", openScreen);
  bar = b;
  // a screen tells the bar when it gains or loses callouts; a change of
  // page and the pointer nearing the bar catch a screen that simply went
  const soon = (): void => void setTimeout(refreshBar, 0);
  document.addEventListener(CHANGED, soon);
  window.addEventListener("hashchange", soon);
  nav.addEventListener("pointerenter", refreshBar);
  listenForKey();
  return b;
}

/** The "?" in a popup's own header, beside its ✕. `root` holds the
 *  popup's named elements. */
export function helpButton(surface: string, root: HTMLElement, cls = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "app-btn app-help-btn" + (cls !== "" ? ` ${cls}` : "");
  b.textContent = "?";
  b.title = "What is in this popup";
  b.setAttribute("aria-label", "Help: what is in this popup");
  b.setAttribute("data-help-for", surface);
  // (the dot — help/dot.ts — looks again when a "?" appears)
  document.dispatchEvent(new Event(CHANGED));
  b.addEventListener("click", () => open(surface, root, () => (b.isConnected ? b : root.querySelector<HTMLElement>(`[data-help-for="${surface}"]`))));
  listenForKey();
  return b;
}
