// Help callouts (docs/help-callouts-plan-2026-12-17.md): the name on an
// element a callout points at, for code that cannot import the app's
// own help file — the controls, and anything else under shared/ or
// controls/. A piece of the screen that is drawn in several places (the
// action card) names its own parts with this, under the "shared."
// prefix, and its words are written once in docs/help/shared.md.
//
// The name is a plain string FIRST in the call: the build check
// (app/tools/help-gate.mjs) reads every name out of the source.
// app/src/help/help.ts carries the same four lines for the app's
// screens, because that file may import nothing.

/** The "?" for a popup's title row, made by the app (app/src/help/help.ts
 *  helpButton), or nothing where there is no app: a control may not
 *  import the app. The shell hands it over once. */
export type PopupHelp = (surface: string, root: HTMLElement) => HTMLElement;
let popupHelp: PopupHelp | null = null;
export function setPopupHelp(make: PopupHelp): void {
  popupHelp = make;
}

/** A popup's help, for `openDialog({ help: helpPopup("tool.why.cause") })`:
 *  the surface's name is a plain string FIRST in the call, as every name
 *  is. Called with the popup's box, it gives the "?" or null. */
export function helpPopup(surface: string): (root: HTMLElement) => HTMLElement | null {
  return (root) => popupHelp?.(surface, root) ?? null;
}

/** Name an element so a help callout can point at it. Returns it. */
export function helpName<T extends Element>(id: string, node: T): T {
  const was = node.getAttribute("data-help");
  node.setAttribute("data-help", was !== null && was !== "" ? `${was} ${id}` : id);
  return node;
}

/** A name kept in a TABLE (a list of fields drawn by one loop), as
 *  `help: helpId("design.trend.target")`: the build check reads it there,
 *  and the loop that draws the row puts it on with `helpPut`. */
export const helpId = (id: string): string => id;
export function helpPut<T extends Element>(id: string | undefined, node: T): T {
  return id === undefined || id === "" ? node : helpName(id, node);
}
