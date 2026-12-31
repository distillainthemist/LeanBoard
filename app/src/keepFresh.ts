// A hub tab that keeps itself up to date (Ben, 2026-12-29: "any tab
// change does refresh, but in a way that looks for changes in background
// then updates vs full reload"). WHEN is `comeBack` (actions/comeBack.ts):
// the tab pressed, or the window returned to. WHAT is `whatChanged`
// (store/): only the tables that moved are read again. The screen is
// drawn again only where what was read is different, and stays scrolled
// where it was. There is no spinner and nothing is emptied first.

import { comeBack } from "./actions/comeBack";
import { bumpChange, changeStamp, onTabFronted, writesTravelling } from "./store/changes";
import { Marks, marksAtLoad, movedOf } from "./store/marks";
import { lookAtTables, TableKey, topicsOf } from "./store/whatChanged";

export { sameData } from "./store/marks";

/** What stands over a screen, or holds words not yet saved: a repaint
 *  under it would take it away. */
export const HELD_OPEN =
  ".app-modal-overlay, .ltk-dialog-overlay, .app-cp-menu, .app-cp-scrim, .app-cp-walk-fixed, .app-adm, .app-docs-tasksscrim, .app-docs-overlay, .app-docs-scrim, .app-docs-filterpop, .app-docs-fpop, .app-docs-searchpop, .ltk-undo-line, .app-notsaved, .app-help-layer, .ltk-cv-toolong, .ltk-kebab-menu[style*=\"block\"], .ltk-info-pop[style*=\"block\"]";

/** The person is in the middle of something on the page. */
export function personIsBusy(root: Node): boolean {
  if (pressing || document.querySelector(HELD_OPEN) !== null) return true;
  const at = document.activeElement;
  return at !== null && root.contains(at) && at.matches("textarea, select, [contenteditable=true], input:not([type=checkbox]):not([type=radio])");
}

// a button held down is a drag, a selection or a press half made
let pressing = false;
let watching = false;
export function watchPresses(): void {
  if (watching) return;
  watching = true;
  document.addEventListener("pointerdown", () => (pressing = true), true);
  for (const e of ["pointerup", "pointercancel", "dragend"]) document.addEventListener(e, () => (pressing = false), true);
  window.addEventListener("blur", () => (pressing = false));
}

/** Paint, and leave every box scrolled where it was. */
export function keepScroll(root: HTMLElement, paint: () => void): void {
  const boxes = Array.from(root.querySelectorAll<HTMLElement>("*"))
    .filter((n) => (n.scrollTop > 0 || n.scrollLeft > 0) && n.classList.length > 0)
    .map((n) => {
      const sel = `.${CSS.escape(n.classList[0])}`;
      return { sel, i: Array.from(root.querySelectorAll(sel)).indexOf(n), top: n.scrollTop, left: n.scrollLeft };
    });
  const above: { n: Element; top: number }[] = [];
  for (let n: Element | null = root; n; n = n.parentElement) if (n.scrollTop > 0) above.push({ n, top: n.scrollTop });
  paint();
  const back = () => {
    for (const { sel, i, top, left } of boxes) {
      const n = root.querySelectorAll(sel)[i];
      if (n) {
        n.scrollTop = top;
        n.scrollLeft = left;
      }
    }
    for (const { n, top } of above) n.scrollTop = top;
  };
  back();
}

export interface KeepFreshOptions {
  /** The hub tabs this screen is. */
  tabs: string[];
  /** The box the screen is drawn in. */
  root: HTMLElement;
  /** What it is drawn from. */
  tables: TableKey[];
  /** Things that are no Dataverse table (a SharePoint library): their
   *  names, and a look at them all. One left out of the answer reads as
   *  moved. */
  also?: { keys: string[]; look: () => Promise<Marks> };
  /** When its load began (`Date.now()`). */
  since: number;
  /** Read what `moved` names WITHOUT touching the screen. Answers how to
   *  show it, null where nothing on the screen would change, or "again"
   *  where the screen moved on while it read. */
  read: (moved: Set<string>) => Promise<(() => void) | "again" | null>;
  /** The screen's own reasons to wait. */
  busy?: () => boolean;
  /** On show? Default: its box is on the page, in a window on show. */
  showing?: () => boolean;
}

/** Returns the teardown. */
export function keepFresh(o: KeepFreshOptions): () => void {
  watchPresses();
  const keys = [...o.tables, ...(o.also?.keys ?? [])];
  let marks: Marks = marksAtLoad(keys, o.since);
  const topics = topicsOf(o.tables);
  const busy = () => personIsBusy(o.root) || writesTravelling(topics) || (o.busy?.() ?? false);
  const coming = comeBack({
    busy,
    showing: () => document.visibilityState === "visible" && (o.showing?.() ?? (o.root.isConnected && o.root.getClientRects().length > 0)),
    read: async () => {
      const [tables, also] = await Promise.all([lookAtTables(o.tables), o.also?.look() ?? {}]);
      const now: Marks = { ...tables, ...also };
      const moved = movedOf(keys, marks, now);
      if (moved.size === 0) return true;
      // the reads remembered for a minute would answer with the old rows
      for (const t of topicsOf(moved)) bumpChange(t);
      const at = changeStamp(topics);
      const show = await o.read(moved);
      // changed here, or being changed, since the read began: what was
      // read is already old
      if (show === "again" || changeStamp(topics) !== at || busy()) return false;
      marks = { ...marks, ...now };
      if (show !== null) keepScroll(o.root, show);
      return true;
    },
  });
  // the hub says a tab is fronted BEFORE it puts the tab on the page
  const onPressed = () => void setTimeout(coming.pressed, 0);
  const onReturned = () => {
    if (document.visibilityState === "visible") coming.returned();
  };
  const offs = o.tabs.map((t) => onTabFronted(t, onPressed));
  document.addEventListener("visibilitychange", onReturned);
  window.addEventListener("focus", onReturned); // two windows side by side
  return () => {
    coming.stop();
    for (const off of offs) off();
    document.removeEventListener("visibilitychange", onReturned);
    window.removeEventListener("focus", onReturned);
  };
}
