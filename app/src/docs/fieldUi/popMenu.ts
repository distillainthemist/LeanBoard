// A small menu under a button, for the Settings lists of the Document
// interfaces tab; a click anywhere else closes it.

import { el } from "../../../../shared/ui/dom";

/** A small menu under a button; a click anywhere else closes it. */
export function popMenu(anchor: HTMLElement, items: { label: string; danger?: boolean; run: () => void }[]): void {
  document.querySelectorAll(".app-fb-menu").forEach((m) => m.remove());
  const menu = el("div", "app-cp-menu app-fb-menu");
  const close = () => {
    menu.remove();
    document.removeEventListener("pointerdown", off, true);
  };
  const off = (e: PointerEvent) => {
    if (!menu.contains(e.target as Node)) close();
  };
  for (const it of items) {
    const b = el("button", `app-cp-menu-item${it.danger ? " app-fb-danger" : ""}`, it.label) as HTMLButtonElement;
    b.type = "button";
    b.addEventListener("click", () => {
      close();
      it.run();
    });
    menu.appendChild(b);
  }
  const r = anchor.getBoundingClientRect();
  document.body.appendChild(menu);
  const h = menu.offsetHeight;
  menu.style.top = `${window.innerHeight - r.bottom - 8 >= h || r.top < h ? r.bottom + 4 : Math.max(8, r.top - h - 4)}px`;
  menu.style.left = `${Math.max(8, Math.min(r.right - 220, window.innerWidth - 228))}px`;
  setTimeout(() => document.addEventListener("pointerdown", off, true), 0);
}
