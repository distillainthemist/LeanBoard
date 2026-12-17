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
//   helpShapes(json)                      a tab tells the dot its screens
//   helpSeen(record)                      the home screen hands over what
//                                         this person has opened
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
  if (!root.hasAttribute(SURFACE)) return;
  root.removeAttribute(SURFACE);
  document.dispatchEvent(new Event(CHANGED));
}

// ---- the dot (stage 4): on Help, and on a popup's "?", wherever this
// person has not opened help yet, or the screen has gained a callout
// since they did. It never causes a read: the home screen hands over
// the person's record when it has it; until then there is no dot.
/** A surface's shape now: "hash:count" (tools/help-parse.mjs helpShape). */
const shapes: Record<string, string> = {};
/** What this person had seen: surface → the shape it had. null: not known yet. */
let seen: Record<string, string> | null = null;
const NEW = "app-help-new";

/** A tab tells help the shapes of its surfaces (help/shapes/*.generated.json). */
export function helpShapes(m: Record<string, string>): void {
  Object.assign(shapes, m);
}

/** "": nothing new. "first": never opened. "more": it has gained a
 *  callout — the set changed and did not shrink. Pure, for the tests. */
export function helpFresh(was: string | undefined, now: string | undefined): "" | "first" | "more" {
  if (!now) return "";
  if (!was) return "first";
  const [h, n] = was.split(":");
  const [h2, n2] = now.split(":");
  return h !== h2 && Number(n2) >= Number(n) ? "more" : "";
}

function dot(b: HTMLElement, surface: string, tip: string): void {
  const f = seen === null ? "" : helpFresh(seen[surface], shapes[surface]);
  b.classList.toggle(NEW, f !== "");
  b.title = f === "first" ? "You have not opened help on this screen yet" : f === "more" ? "This screen has new help" : tip;
}
const dots = (): void => {
  refreshBar();
  for (const b of Array.from(document.querySelectorAll<HTMLElement>("[data-help-for]"))) dot(b, b.getAttribute("data-help-for") ?? "", POPUP_TIP);
};

/** The home screen hands over what this person has opened (their saved
 *  preferences, already read at start). */
export function helpSeen(m: Record<string, string>): void {
  seen = m;
  dots();
}

/** Help was opened on a surface. Returns the mark to SAVE for this
 *  person, or "" when their record already has it. `known`: what the
 *  record says, where the engine had to read it (no home screen yet). */
export function helpOpened(surface: string, known?: Record<string, string>): string {
  if (known) seen = { ...known, ...(seen ?? {}) };
  const now = shapes[surface];
  if (!now) {
    if (known) dots();
    return "";
  }
  if (seen === null) return now;
  const changed = seen[surface] !== now;
  seen[surface] = now;
  if (changed || known) dots();
  return changed ? now : "";
}
/** Whether this person's record has been handed over. */
export const helpKnown = (): boolean => seen !== null;

const BAR_TIP = "What is on this screen";
const POPUP_TIP = "What is in this popup";

const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const shown = (n: Element): boolean => {
  const r = n.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
/** In front: nothing (a popup, a scrim) lies over it. */
function inFront(b: HTMLElement): boolean {
  if (!shown(b)) return false;
  const r = b.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return top !== null && (top === b || b.contains(top));
}

/** The screen on show that has callouts, or null. */
function screenSurface(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[${SURFACE}]`)).filter(shown);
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
  if (bar === null) return;
  const root = screenSurface();
  bar.disabled = root === null;
  dot(bar, root?.getAttribute(SURFACE) ?? "", BAR_TIP);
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
  b.title = BAR_TIP;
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
  b.setAttribute("aria-label", "Help: what is in this popup");
  b.setAttribute("data-help-for", surface);
  dot(b, surface, POPUP_TIP);
  b.addEventListener("click", () => open(surface, root, () => (b.isConnected ? b : root.querySelector<HTMLElement>(`[data-help-for="${surface}"]`))));
  listenForKey();
  return b;
}
