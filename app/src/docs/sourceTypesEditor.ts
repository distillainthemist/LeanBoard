// Settings → Documents → Source file download: the document types
// whose SOURCE FILE may be downloaded (issue review 2026-12-02, issue
// 4). The standard tick tree (docs/tickTree.ts): a ticked type covers
// the types under it, a part-ticked parent only what is ticked, and
// "<Type> only" is the type itself.
//
// The editor works on a copy; Done hands the result back and the
// settings' own Save bar persists it.

import { el } from "../../../shared/ui/dom";
import { openBranches, picksOf, TermPick, ticksOf, toggleTick } from "./filterModel";
import { tickTree } from "./tickTree";
import type { TermNode } from "./sp";

export interface SourceTypesEditorOpts {
  columnLabel: string;
  nodes: TermNode[];
  picks: TermPick[];
  onDone: (next: TermPick[]) => void;
}

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export function openSourceTypesEditor(o: SourceTypesEditorOpts): void {
  let draft: TermPick[] = o.picks.map((p) => ({ ...p }));
  let query = "";

  const overlay = el("div", "app-modal-overlay");
  // a tall vocabulary scrolls the BODY; the title and Done stay in view
  const box = el("div", "app-modal app-modal-pinned");
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  // a form never closes on a click outside it (Ben, 2026-10-07)

  box.appendChild(el("div", "app-modal-title", `Source file download — ${o.columnLabel}`));
  const body = el("div", "app-cp-modal-body app-docs-sourcebody");
  box.appendChild(body);
  body.appendChild(
    el(
      "div",
      "app-modal-note",
      "Tick the document types whose own file may be downloaded from the viewer. Only the approved, published copy is offered. Every other type stays PDF only."
    )
  );
  if (o.nodes.length > 14) {
    const find = el("input", "app-input app-docs-fsearch") as HTMLInputElement;
    find.type = "search";
    find.placeholder = `Search ${o.nodes.length} types…`;
    find.setAttribute("aria-label", "Search the document types");
    find.addEventListener("input", () => {
      query = find.value;
      tree.paint();
    });
    body.appendChild(find);
  }
  const treeBox = el("div", "app-docs-ftree");
  body.appendChild(treeBox);

  // open down to what is ticked; a type ticked as itself alone opens
  // too, so its "only" row is in sight
  const open = openBranches(o.nodes, { site: "", department: "" }, draft.map((p) => p.id));
  for (const p of draft) if (p.only) open.add(p.id);
  const tree = tickTree({
    host: treeBox,
    nodes: o.nodes,
    picks: () => draft,
    query: () => query,
    open,
    onTick: (node, onlyRow) => {
      draft = picksOf(o.nodes, toggleTick(o.nodes, ticksOf(o.nodes, draft), node.id, onlyRow));
      tree.paint();
    },
    words: {
      whole: " — ticking it covers every type under it",
      part: " — part of it is ticked; ticking it covers every type under it",
      only: (name) => `Documents typed ${name} itself, and no type under it`,
    },
  });
  tree.paint();

  const footer = el("div", "app-modal-footer");
  const cancel = btn("Cancel", "app-link");
  cancel.addEventListener("click", () => overlay.remove());
  const done = btn("Done", "app-btn app-btn-primary");
  done.title = "Keep these ticks — Save in the settings bar writes them";
  done.addEventListener("click", () => {
    overlay.remove();
    o.onDone(draft);
  });
  footer.append(cancel, done);
  box.appendChild(footer);
}
