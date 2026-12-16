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

/** Name an element so a help callout can point at it. Returns it. */
export function helpName<T extends Element>(id: string, node: T): T {
  const was = node.getAttribute("data-help");
  node.setAttribute("data-help", was !== null && was !== "" ? `${was} ${id}` : id);
  return node;
}
