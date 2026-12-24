import { describe, expect, it } from "vitest";
import board from "../../../controls/ActionBoard/editor.ts?raw";
import card from "../../../shared/ui/actionCard.ts?raw";
import hub from "../../../controls/LeanHub/editor.ts?raw";
import hubScreen from "../screens/hub.ts?raw";
import view from "../plan/planView.ts?raw";
import model from "../plan/model.ts?raw";
import store from "../store/plan.ts?raw";
import css from "../plan/planCss.ts?raw";

// The personal plan (Ben, 2026-12-24) is "a personal view of how they
// are working to get actions done": it must never change an action
// beyond what every card can do, never draw a card or a row of its own,
// and never load before it is asked for. Nothing here can press a
// button; these keep the wiring from drifting.

describe("one card, drawn in one place", () => {
  it("the Actions card draws its kanban card with the shared card", () => {
    expect(board).toContain('import { actionCard } from "../../shared/ui/actionCard"');
    expect(board).toContain("const card = actionCard(a, {");
    // the body that was lifted out is not written here a second time
    expect(board).not.toContain("ltk-ab-card-head");
    expect(board).not.toContain("ltk-ab-card-meta");
  });

  it("the shared card keeps the help name the board's card had", () => {
    expect(card).toContain('helpName("shared.actions.card"');
    // the issue is a heading only over an action's own words
    expect(card).toContain('opts.showIssue && a.issue.trim() !== "" && a.description.trim() !== ""');
  });

  it("the plan draws that card and the shared row, never its own", () => {
    expect(view).toContain("actionCard(a, {");
    expect(view).toContain("actionRow(a, {");
    expect(view).not.toContain("ltk-ab-card-head");
    expect(view).not.toContain("ltk-action-main");
  });
});

describe("the plan never changes an action", () => {
  it("has no road to the actions store", () => {
    for (const src of [view, model, store]) {
      expect(src).not.toContain("upsertActions");
      expect(src).not.toMatch(/from "\.\.\/store\/actions"/);
    }
  });

  it("changes an action only through the circle and the dialog the hub hands it", () => {
    // every write of an action's own fields would be an assignment to one
    expect(view).not.toMatch(/\ba\.(due|start|status|pdca|description|issue|assignees)\s*=[^=]/);
    expect(model).not.toMatch(/\ba\.(due|start|status|pdca|description|issue|assignees)\s*=[^=]/);
    expect(view).toContain("ctx.onChanged(a)");
    expect(view).toContain("ctx.onEdit(a)");
  });

  it("writes one column of the person's own row, from the row as it stands", () => {
    expect(store).toContain("ben_plan: next");
    expect(store).not.toContain("ben_preferences");
    expect(store).not.toContain("ben_helpseen");
    // read, apply, save — never a held copy
    expect(store).toMatch(/const was = await planJsonOf\(whoId\);\s*const next = apply\(was\);/);
  });

  it("lays every change over the plan as it stands, tidied against the whole list", () => {
    expect(view).toContain("source.change((raw) => planJson(tidy(fn(parsePlan(raw)), all, who, day)))");
  });
});

describe("the plan loads only when it is asked for", () => {
  it("is ONE dynamic import in the hub's screen, the view and its store together", () => {
    expect(hubScreen).toContain('import("../plan/entry")');
    // a second import made a second chunk, and the shell carries every
    // chunk's name: it stood 0.1 kB over its ceiling
    expect(hubScreen.match(/import\("\.\.\/(plan|store\/plan)[^"]*"\)/g)).toHaveLength(1);
    // and the view brings none of the Priorities screen's helpers with it
    expect(view).not.toContain("priorities/dialogs");
    expect(hubScreen).not.toMatch(/^import .* from "\.\.\/plan\//m);
    expect(hubScreen).not.toMatch(/^import .* from "\.\.\/store\/plan"/m);
  });

  it("the hub offers it on the viewer's own list only, and keeps its box through a repaint", () => {
    expect(hub).toContain("const planOffered = mineHere && this.planRenderer !== null");
    expect(hub).toContain("this.planMount.update(ctx)");
    // the hub's own code knows nothing of lists or contexts
    expect(hub).not.toContain("Someday");
    expect(hub).not.toContain("Waiting for");
  });
});

describe("the plan's colours", () => {
  it("says a review is due in grey, never a status colour", () => {
    const due = css.slice(css.indexOf(".app-plan-review-due::before"), css.indexOf(".app-plan-note"));
    expect(due).toContain("#6b6b6b");
    for (const colour of ["#d13438", "#107c10", "#f2c811", "#b3261e"]) expect(due).not.toContain(colour);
  });
});

describe("dropping on a context (Ben, 2026-12-24: \"a little hard to drag into the context boxes\")", () => {
  it("opens every context to a target while a card is carried, and closes it at the drop", () => {
    expect(view).toContain('root.classList.add("app-plan-dragon")');
    expect(view).toContain('root.classList.remove("app-plan-dragon")');
    const rule = css.slice(css.indexOf(".app-plan-dragon .app-plan-ctx"));
    expect(rule.slice(0, rule.indexOf("}"))).toMatch(/min-height: (4[4-9]|[5-9]\d)px/);
    // the open look must not win over the outline of the box the card is on
    expect(css.indexOf(".app-plan-dragon .app-plan-ctx")).toBeLessThan(css.indexOf(".app-plan-ctx.app-plan-drop"));
  });
  it("gives a context's box the gap beside it, so a drop between two is never the column's", () => {
    expect(view).toMatch(/slack: 3,\s+holds:/);
    expect(view).toContain("y >= r.top - s && y <= r.bottom + s");
  });
});

describe("the top of the Actions tab (Ben, 2026-12-24: \"the UI layout at the top is kind of janky\")", () => {
  it("keeps the grouping in the scope bar, so it never moves between views and never has a row to itself", () => {
    expect(hub).toContain("bar.appendChild(gb)");
    expect(hub).not.toContain("chipRow.appendChild(gb)");
  });
  it("keeps the plan's own buttons together: no gap pushing one across the tab", () => {
    expect(view).not.toContain("app-plan-gap");
    expect(css).not.toContain("app-plan-gap");
  });
});

describe("a late action and the \"not before\" day (Ben, test 4, 2026-12-24: \"it just stayed in next\")", () => {
  it("is not offered a day: the menu row is greyed with the reason", () => {
    expect(view).toContain("const stays = pressing(a, day);");
    expect(view).toContain("disabled: true, title: STAYS");
  });
  it("is refused at the Not before column, which does not light for it, and the drop says why", () => {
    expect(view).toContain('def.key === "notBefore" ? { why: (a: LtkAction) => (pressing(a, today()) ? STAYS : "") } : {}');
    expect(view).toContain('(target.why?.(a) ?? "") === "" ? target : undefined');
    expect(view).toMatch(/if \(why !== ""\) \{\s+note = why;/);
  });
});
