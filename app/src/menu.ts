// THE menu (issue review 2026-12-02, issue 2; Ben, 2026-12-06: one
// shared menu for the whole app, one look). Every ⋮ menu, row menu and
// pick-one list under a button is built here — a list of entries in,
// a placed, closing, keyboard-driven menu out. Before this, 22 places
// each hand-built the box, placed it under the button without asking
// whether it fitted, and wrote their own "close on a click elsewhere";
// none took Escape or the arrow keys.
//
//   openMenu(button, [ { label, run }, { heading }, { sep: true }, … ])
//
// A popup with CONTROLS inside it (a name box, a search box) is not a
// menu: `openPopover` gives it the same placing, closing, Escape and
// look, and leaves the arrow keys to the controls.
//
// The look is the UI standard's ⋮ menu (`.app-cp-menu`,
// docs/ui-standard.md). Placing is `shared/ui/placePopup.ts`. Nothing
// else may build a menu or place a popup — `tools/popup-gate.mjs`.

import { el } from "../../shared/ui/dom";
import { placePopup } from "../../shared/ui/placePopup";

export interface MenuHandle {
  /** The menu's element (to add a late row, or read it in a test). */
  el: HTMLElement;
  /** Close it. `refocus` puts the cursor back on the button. */
  close: (refocus?: boolean) => void;
  /** Place it again — after its content has changed height. */
  place: () => void;
  readonly isOpen: boolean;
}

export interface MenuItem {
  label: string;
  /** Runs AFTER the menu has closed (unless `keepOpen`). */
  run: (menu: MenuHandle, button: HTMLButtonElement) => void;
  /** The current choice of a pick-one list: highlighted and announced. */
  on?: boolean;
  /** A destructive action: red. */
  danger?: boolean;
  disabled?: boolean;
  /** Hover text — for a disabled item, the reason. */
  title?: string;
  /** A small muted label at the right of the row. */
  badge?: string;
  /** Extra classes for a row the standard look does not cover. */
  cls?: string;
  /** Leave the menu open when chosen; `run` closes it when ready. */
  keepOpen?: boolean;
  /** After the row is built — to add a badge that arrives later. */
  mount?: (button: HTMLButtonElement) => void;
}

/** One row of a menu. Falsy rows are skipped, so a caller can write
 *  `can && { label, run }`. */
export type MenuEntry =
  | MenuItem
  | { heading: string }
  | { sep: true }
  /** A row the list above cannot express. Its own buttons are not on
   *  the arrow keys unless they carry `role="menuitem"`. */
  | { custom: HTMLElement }
  /** Lists SIDE BY SIDE (2026-12-13, report 6): each column is rows of
   *  its own — a heading, then items — with its own scroll, so a long
   *  list does not push a short one out of sight. Up and Down run
   *  through a column and on into the next; Left and Right jump across
   *  at the same row. On a narrow screen the columns stack, first one
   *  first. One level only: a column holds no columns. */
  | { columns: MenuEntry[][] }
  | null
  | undefined
  | false;

export interface MenuOpts {
  /** Which edge of the button the menu lines up with. Default "left". */
  align?: "left" | "right";
  /** Extra classes on the box (a wider minimum, a height limit). */
  cls?: string;
  onClose?: () => void;
}

/** The one menu that may be open, and the button whose press just
 *  closed one — so a second press of the same button closes the menu
 *  instead of opening it again. */
let current: { close: () => void } | null = null;
let shut: { anchor: Element; at: number } | null = null;
const TOGGLE_MS = 400;

/** A handle that is already closed (made on demand: no DOM at import,
 *  so a test may import a module that imports this one). */
const dead = (): MenuHandle => ({ el: document.createElement("div"), close: () => undefined, place: () => undefined, isOpen: false });

const inField = (n: Element | null): boolean =>
  n instanceof HTMLInputElement || n instanceof HTMLTextAreaElement || n instanceof HTMLSelectElement || (n instanceof HTMLElement && n.isContentEditable);

/** The shared half of a menu and a popover: one at a time, placed by
 *  the rule, closed by a click elsewhere or Escape (a menu by Tab or a
 *  resize as well). */
function show(anchor: HTMLElement, pop: HTMLElement, opts: MenuOpts, arrows: boolean): MenuHandle {
  // the press that closed this button's menu must not reopen it
  if (shut !== null && shut.anchor === anchor && performance.now() - shut.at < TOGGLE_MS) {
    shut = null;
    return dead();
  }
  shut = null;
  current?.close();

  let open = true;
  const items = (): HTMLElement[] =>
    [...pop.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')].filter((b) => !(b as HTMLButtonElement).disabled);
  const close = (refocus = false) => {
    if (!open) return;
    open = false;
    pop.remove();
    document.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    anchor.removeAttribute("aria-expanded");
    if (current === entry) current = null;
    opts.onClose?.();
    if (refocus && anchor.isConnected) anchor.focus();
  };
  const onDown = (e: PointerEvent) => {
    const t = e.target as Node | null;
    if (t !== null && pop.contains(t)) return;
    if (t !== null && anchor.contains(t)) shut = { anchor, at: performance.now() };
    close();
  };
  // on the WINDOW, capturing: a dialog swallows Escape at the document
  // (shared/ui/dialog.ts) and a prompt closes on it — the menu must
  // hear the key first, and spend it
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      close(true);
      return;
    }
    // a popover's own controls keep Tab and the arrow keys
    if (!arrows) return;
    if (e.key === "Tab") {
      close();
      return;
    }
    if (inField(document.activeElement)) return;
    // side by side columns: Left and Right jump across, at the same row
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const cols = [...pop.querySelectorAll<HTMLElement>(".app-cp-menu-col")];
      if (cols.length < 2) return;
      const inCol = (c: HTMLElement) => items().filter((b) => c.contains(b));
      const active = document.activeElement as HTMLElement | null;
      const at = cols.findIndex((c) => active !== null && c.contains(active));
      const to = at < 0 ? (e.key === "ArrowRight" ? 0 : cols.length - 1) : at + (e.key === "ArrowRight" ? 1 : -1);
      if (to < 0 || to >= cols.length) return;
      const there = inCol(cols[to]);
      if (there.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const row = at < 0 ? 0 : inCol(cols[at]).indexOf(active as HTMLElement);
      there[Math.min(Math.max(row, 0), there.length - 1)].focus();
      return;
    }
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step === 0 && e.key !== "Home" && e.key !== "End") return;
    const list = items();
    if (list.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const to =
      e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length;
    list[to].focus();
  };
  // a menu closes when the window changes; a popover is placed again —
  // on a phone the keyboard coming up for its text box IS a resize
  const onResize = () => (arrows ? close() : handle.place());
  const handle: MenuHandle = {
    el: pop,
    close,
    place: () => {
      if (open) placePopup(pop, anchor, { align: opts.align });
    },
    get isOpen() {
      return open;
    },
  };
  const entry = { close: () => close() };
  current = entry;

  anchor.setAttribute("aria-expanded", "true");
  placePopup(pop, anchor, { align: opts.align });
  // opened from the keyboard: the cursor goes to the first item
  if (arrows && anchor.matches(":focus-visible")) items()[0]?.focus();
  setTimeout(() => {
    if (open) document.addEventListener("pointerdown", onDown, true);
  }, 0);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", onResize);
  return handle;
}

/** Build one row. Exported for a caller that fills a custom row with
 *  items of the standard look (a folded group, a scrolling list). */
export function menuItem(it: MenuItem, menu: () => MenuHandle): HTMLButtonElement {
  const b = el(
    "button",
    "app-cp-menu-item" + (it.on === true ? " app-cp-menu-item-on" : "") + (it.danger === true ? " app-cp-menu-danger" : "") + (it.badge !== undefined ? " app-cp-menu-item-split" : "") + (it.cls ? ` ${it.cls}` : ""),
    it.label
  ) as HTMLButtonElement;
  b.type = "button";
  b.tabIndex = -1;
  if (it.on !== undefined) {
    b.setAttribute("role", "menuitemradio");
    b.setAttribute("aria-checked", String(it.on));
  } else b.setAttribute("role", "menuitem");
  if (it.disabled === true) b.disabled = true;
  if (it.title !== undefined && it.title !== "") b.title = it.title;
  if (it.badge !== undefined && it.badge !== "") b.appendChild(el("span", "app-cp-menu-badge", it.badge));
  b.addEventListener("click", () => {
    const m = menu();
    if (it.keepOpen !== true) m.close();
    it.run(m, b);
  });
  it.mount?.(b);
  return b;
}

/** Open a menu under (or, where it does not fit, above) `anchor`.
 *  Returns its handle; a second press of the same button returns a
 *  handle that is already closed. */
export function openMenu(anchor: HTMLElement, entries: MenuEntry[], opts: MenuOpts = {}): MenuHandle {
  const box = el("div", "app-cp-menu" + (opts.cls ? ` ${opts.cls}` : ""));
  box.setAttribute("role", "menu");
  let handle: MenuHandle = dead();
  const fill = (host: HTMLElement, rows: MenuEntry[]) => {
    for (const e of rows) {
      if (!e) continue;
      if ("heading" in e) host.appendChild(el("div", "app-cp-menu-h", e.heading));
      else if ("sep" in e) host.appendChild(el("div", "app-cp-menu-sep"));
      else if ("custom" in e) host.appendChild(e.custom);
      else if ("columns" in e) {
        const cols = el("div", "app-cp-menu-cols");
        for (const rowsOfOne of e.columns) {
          const col = el("div", "app-cp-menu-col");
          fill(col, rowsOfOne.filter((r) => !(r && "columns" in r)));
          if (col.childElementCount > 0) cols.appendChild(col);
        }
        if (cols.childElementCount > 1) box.classList.add("app-cp-menu-wide");
        if (cols.childElementCount > 0) host.appendChild(cols);
      } else host.appendChild(menuItem(e, () => handle));
    }
  };
  fill(box, entries);
  if (box.childElementCount === 0) box.appendChild(el("div", "app-cp-menu-h", "Nothing to do here"));
  handle = show(anchor, box, opts, true);
  return handle;
}

/** A popup with controls of its own inside it (a name box, a search
 *  box): the menu's placing, closing, Escape and look — no arrow keys,
 *  which belong to the controls. `fill` builds the inside and may call
 *  `handle.place()` again whenever it repaints. */
export function openPopover(anchor: HTMLElement, fill: (box: HTMLElement, handle: () => MenuHandle) => void, opts: MenuOpts = {}): MenuHandle {
  const box = el("div", "app-cp-menu" + (opts.cls ? ` ${opts.cls}` : ""));
  let handle: MenuHandle = dead();
  fill(box, () => handle);
  handle = show(anchor, box, opts, false);
  return handle;
}

/** Close whatever menu is open (a screen leaving). */
export function closeMenus(): void {
  current?.close();
}
