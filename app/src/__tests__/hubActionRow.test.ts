import { describe, expect, it } from "vitest";
import hub from "../../../controls/LeanHub/editor.ts?raw";
import hubCss from "../../../controls/LeanHub/styles.ts?raw";
import ui from "../../../shared/ui/actionUi.ts?raw";

// Ben, 2026-12-23: the hub's Actions tab drew its own action row (a
// checkbox with no undo, the support flag as plain words) and its add
// line wrote the typed words to Issue with no Action and no due date.
// The hub now draws the row every card draws, and the line raises an
// Action with a date. Nothing here can press a button: these keep the
// hub from growing a row or a tick of its own again.

describe("the hub draws an action with the shared row", () => {
  it("calls actionRow and has no checkbox tick of its own", () => {
    expect(hub).toContain("actionRow(action, {");
    expect(hub).not.toContain("ltk-lh-tick");
    expect(hub).not.toMatch(/tick\.type = "checkbox"/);
    // the rule the old tick applied by hand lives in the circle
    expect(hub).not.toContain("settleFromParts");
  });

  it("keeps no row styles of its own", () => {
    for (const cls of [".ltk-lh-action {", ".ltk-lh-tick", ".ltk-lh-action-due", ".ltk-lh-esc"]) expect(hubCss).not.toContain(cls);
  });

  it("leaves the circle out of the two lists the viewer holds no part of", () => {
    expect(hub).toContain("box.appendChild(this.renderActionRow(a, true))");
    expect(hub).toContain("for (const action of supportingShown) wrap.appendChild(this.renderActionRow(action, true))");
    expect(ui).toContain("noCircle?: boolean");
  });
});

describe("the hub's add line", () => {
  const start = hub.indexOf("private renderActionComposer()");
  const composer = hub.slice(start, hub.indexOf("private emitFor(", start));

  it("writes the typed words to the Action, never to Issue", () => {
    expect(start).toBeGreaterThan(0);
    expect(composer).toContain("action.description = text");
    expect(composer).not.toMatch(/action\.issue\s*=/);
  });

  it("needs a due date before it adds", () => {
    expect(composer).toContain('if (due.value === "")');
    expect(composer).toContain("add.disabled = !ready()");
  });

  it("uses the personal key the top bar's Add action writes", () => {
    expect(composer).toContain("`hub:${who}`");
    expect(composer).not.toContain("`hub-${who}`");
  });
});

describe("the shared row's issue heading", () => {
  it("shows only over an action's own words, so issue-only words read once", () => {
    expect(ui).toContain('opts.showIssue && a.issue.trim() !== "" && a.description.trim() !== ""');
  });
});
