// THE tick tree (issue review 2026-12-02, issues 6 and 4; Ben,
// 2026-12-06: the standard tree, drawn once). A vocabulary as a tree of
// boxes: a term under a ticked parent stays live, a parent's box
// reports the ticks under it — all, some (the browser's own dash) or
// none — and the first row of an open branch is the parent's OWN tick,
// "<Parent> only".
//
// The rules are pure and live in filterModel.ts (ticksOf, tickStates,
// toggleTick, picksOf). This file is only the drawing; it holds no
// picks of its own — the caller keeps them, changes them on a tick and
// calls paint() again. The Documents filter pane and Settings →
// Documents → Source file download both draw with it.

import { el, clear } from "../../../shared/ui/dom";
import { onlyRowShows, TermLike, TermPick, termTree, TermTreeNode, tickStates, ticksOf, treeSearch } from "./filterModel";

export interface TickTreeOpts<T extends TermLike & { description?: string }> {
  /** Cleared and filled on every paint. */
  host: HTMLElement;
  nodes: T[];
  /** The picks as they stand NOW — read on every paint. */
  picks: () => TermPick[];
  /** The typed search ("" = none) — read on every paint. */
  query: () => string;
  /** The open branches; the tree adds and removes ids itself. */
  open: Set<string>;
  /** A box was pressed: `onlyRow` = the parent's "only" row. The caller
   *  changes its picks (filterModel.toggleTick) and paints again. */
  onTick: (node: T, onlyRow: boolean) => void;
  /** Hover words. What a tick MEANS differs by place (a filter matches,
   *  a setting covers); the tree's behaviour does not. */
  words?: {
    /** After a parent's path: " — ticking it matches everything under it". */
    whole?: string;
    /** After a part-ticked parent's path. */
    part?: string;
    /** The hover of "<name> only". */
    only?: (name: string) => string;
  };
}

/** Build the tree's painter. Call `paint()` after every change. */
export function tickTree<T extends TermLike & { description?: string }>(o: TickTreeOpts<T>): { paint: () => void } {
  const whole = o.words?.whole ?? " — ticking it matches everything under it";
  const part = o.words?.part ?? " — part of it is ticked; ticking it matches everything under it";
  const onlyWords = o.words?.only ?? ((name: string) => `Documents tagged ${name} itself, and no deeper`);

  const paint = () => {
    // the tree is redrawn on every tick: the cursor goes back to the
    // box that was pressed, so the keyboard keeps its place
    const at = document.activeElement;
    const held = at instanceof HTMLElement && o.host.contains(at) ? (at.dataset.tick ?? "") : "";
    clear(o.host);
    const ticks = ticksOf(o.nodes, o.picks());
    const states = tickStates(o.nodes, ticks);
    const q = o.query();
    const show = treeSearch(o.nodes, q);
    const walk = (list: TermTreeNode<T>[], depth: number) => {
      for (const t of list) {
        if (show !== null && !show.has(t.node.id)) continue;
        const kids = show === null ? t.children : t.children.filter((c) => show.has(c.node.id));
        const isOpen = show !== null || o.open.has(t.node.id);
        const name = t.node.labels[t.node.labels.length - 1];
        const row = el("div", "app-docs-ftree-row");
        row.style.paddingLeft = `${depth * 16}px`;
        const caret = el("button", "app-docs-ftree-caret", kids.length === 0 ? "" : isOpen ? "▾" : "▸") as HTMLButtonElement;
        caret.type = "button";
        if (kids.length === 0) {
          caret.disabled = true;
          caret.setAttribute("aria-hidden", "true");
        } else {
          caret.setAttribute("aria-expanded", String(isOpen));
          caret.setAttribute("aria-label", `${isOpen ? "Close" : "Open"} ${name}`);
          caret.addEventListener("click", () => {
            if (o.open.has(t.node.id)) o.open.delete(t.node.id);
            else o.open.add(t.node.id);
            paint();
          });
        }
        const state = states.get(t.node.id) ?? "off";
        const lab = el("label", "app-docs-ftree-item" + (state === "on" ? " app-docs-ftree-on" : ""));
        const box = el("input") as HTMLInputElement;
        box.type = "checkbox";
        box.dataset.tick = t.node.id;
        box.checked = state === "on";
        // some under it ticked, not all: the browser's own dash
        box.indeterminate = state === "part";
        if (state === "part") box.setAttribute("aria-checked", "mixed");
        box.addEventListener("change", () => o.onTick(t.node, false));
        lab.append(box, el("span", undefined, name));
        lab.title = `${t.node.description ? `${t.node.description}\n` : ""}${t.node.labels.join(" › ")}${t.children.length > 0 ? (state === "part" ? part : whole) : ""}`;
        row.append(caret, lab);
        o.host.appendChild(row);
        // the parent's OWN tick: this level and no deeper (Q8, Q9:
        // under every parent, unasked)
        if (t.children.length > 0 && isOpen && onlyRowShows(name, q)) {
          const own = ticks.has(t.node.id);
          const orow = el("div", "app-docs-ftree-row");
          orow.style.paddingLeft = `${(depth + 1) * 16}px`;
          const gap = el("button", "app-docs-ftree-caret") as HTMLButtonElement;
          gap.type = "button";
          gap.disabled = true;
          gap.setAttribute("aria-hidden", "true");
          const olab = el("label", "app-docs-ftree-item app-docs-ftree-only" + (own ? " app-docs-ftree-on" : ""));
          const obox = el("input") as HTMLInputElement;
          obox.type = "checkbox";
          obox.dataset.tick = `${t.node.id}|only`;
          obox.checked = own;
          obox.addEventListener("change", () => o.onTick(t.node, true));
          olab.append(obox, el("span", undefined, `${name} only`));
          olab.title = onlyWords(name);
          orow.append(gap, olab);
          o.host.appendChild(orow);
        }
        if (isOpen && kids.length > 0) walk(kids, depth + 1);
      }
    };
    walk(termTree(o.nodes), 0);
    if (o.host.childElementCount === 0) o.host.appendChild(el("span", "app-field-hint", "No term matches."));
    if (held !== "") [...o.host.querySelectorAll<HTMLInputElement>("input[data-tick]")].find((b) => b.dataset.tick === held)?.focus();
  };
  return { paint };
}
