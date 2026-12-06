// A small menu under a button, for the Settings lists of the Document
// interfaces tab. Since the issue review of 2026-12-02 it is the app's
// one shared menu (app/src/menu.ts) under its old name.

import { openMenu } from "../../menu";

/** A small menu under a button; a click anywhere else closes it. */
export function popMenu(anchor: HTMLElement, items: { label: string; danger?: boolean; run: () => void }[]): void {
  openMenu(
    anchor,
    items.map((it) => ({ label: it.label, danger: it.danger, run: () => it.run() })),
    { align: "right", cls: "app-fb-menu" }
  );
}
