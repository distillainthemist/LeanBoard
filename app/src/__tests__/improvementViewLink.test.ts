// A link to a view of the Improvement tab (issue review 2026-12-24,
// issue 12), and the two buttons of the same tranche (issues 1 and 18).
import { describe, expect, it } from "vitest";
import { decodeImprovementView, encodeImprovementView, fitImprovementView, PLAIN_IMPROVEMENT_VIEW } from "../improvement/viewLink";
import { launchHolder } from "../links";
import { ritualStanding } from "../screens/ritualScope";
import type { ImprovementView } from "../sessionView";
import links from "../links.ts?raw";
import tab from "../improvement/improvementTab.ts?raw";
import board from "../screens/board.ts?raw";
import lifecycle from "../priorities/lifecycle.ts?raw";

const view = (over: Partial<ImprovementView> = {}): ImprovementView => ({ ...PLAIN_IMPROVEMENT_VIEW, ...over });

describe("an Improvement view as a link", () => {
  it("carries the organisation and all nine parts of the view, and reads them back", () => {
    const v = view({ period: "2026", pdca: "do", status: "all", flagOnly: true, method: "A3", teamScope: "PacOps|Weipa|Mine|", process: "n-12", viewMode: "gantt", search: "haul road" });
    expect(decodeImprovementView(encodeImprovementView("PacOps|Weipa||", v))).toEqual({ org: "PacOps|Weipa||", view: v });
  });
  it("is short: the plain tab is an empty link, and only what differs travels", () => {
    expect(encodeImprovementView("", view())).toBe("{}");
    expect(encodeImprovementView("PacOps|Weipa||", view({ viewMode: "gantt" }))).toBe('{"o":"PacOps|Weipa||","v":"gantt"}');
    expect(decodeImprovementView("{}")).toEqual({ org: "", view: view() });
  });
  it("a mangled link is no link: the plain tab", () => {
    expect(decodeImprovementView("")).toBeNull();
    expect(decodeImprovementView("{not json")).toBeNull();
    expect(decodeImprovementView("[1,2]")).toBeNull();
    expect(decodeImprovementView("7")).toBeNull();
  });
  it("a part that is not one of the tab's own values is the plain tab's", () => {
    const got = decodeImprovementView(JSON.stringify({ c: "sideways", s: "deleted", v: "kanban", f: "yes", p: 2026, q: 5 }))!;
    expect(got.view).toEqual(view());
  });
  it("a method the site no longer offers, or a process not in the tree, is dropped for the opener", () => {
    const v = view({ method: "Kaizen", process: "gone", period: "2026" });
    expect(fitImprovementView(v, { methods: ["A3"], hasProcess: () => false })).toEqual(view({ period: "2026" }));
    expect(fitImprovementView(v, { methods: ["Kaizen"], hasProcess: (id) => id === "gone" })).toEqual(v);
  });
  it("is held for every mount inside the window, as every launch link is", () => {
    const h = launchHolder(20_000);
    h.put('{"v":"gantt"}', 1_000);
    expect(h.read(2_000)).toBe('{"v":"gantt"}');
    expect(h.read(15_000)).toBe('{"v":"gantt"}');
    expect(h.read(30_000)).toBe("");
  });
  it("the launch holds it and fronts the Improvement tab; the tab lays it into its own memory first", () => {
    expect(links).toContain('export const IMPVIEW_PARAM = "impview";');
    expect(links).toMatch(/const iv = param\(IMPVIEW_PARAM\);\s*if \(iv !== ""\) \{\s*impViewHeld\.put\(iv\);\s*return "#\/improvement";/);
    // read, never settled: the hub mounts a tab twice during a launch
    expect(links).toMatch(/export function takePendingImprovementView\(\): string \{\s*return impViewHeld\.read\(\);\s*\}/);
    const at = tab.indexOf("const linked = decodeImprovementView(takePendingImprovementView());");
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(tab.indexOf("const sessionImp = improvementView();"));
    expect(tab).toContain('label: "🔗 Copy link to this view"');
    expect(tab).toContain("improvementViewUrl(encodeImprovementView(orgKey(scope), {");
  });
});

describe("“Edit meeting” on a meeting's board (issue 1)", () => {
  const place = { site: "Weipa", ownerId: "u-owner", alsoSites: ["Yarwun"] };
  it("is for whoever may manage the ritual, by the Rituals list's own rule", () => {
    expect(ritualStanding({ role: "superadmin", site: "", whoId: "x" }, place)).toBe("manage");
    expect(ritualStanding({ role: "siteadmin", site: "Weipa", whoId: "x" }, place)).toBe("manage");
    expect(ritualStanding({ role: "user", site: "Weipa", whoId: "u-owner" }, place)).toBe("manage");
    // a participant, and the admin of a site it is also shown in
    expect(ritualStanding({ role: "user", site: "Weipa", whoId: "u-other" }, place)).toBe("none");
    expect(ritualStanding({ role: "siteadmin", site: "Yarwun", whoId: "x" }, place)).toBe("view");
  });
  it("the board asks that rule, opens the wizard for this meeting, and adds no read", () => {
    expect(board).toMatch(/if \(ritualStanding\(\{ role: viewerRow\?\.role \?\? "user", site: viewerRow\?\.site \?\? "", whoId \}, \{ site: board\.site, ownerId: info\?\.owner\?\.whoId \?\? "", alsoSites: [^\n]*\) === "manage"\) \{/);
    expect(board).toContain('edit.href = `#/wizard/${board.boardId}`;');
    // it sits in the meeting's branch, never an initiative board's
    const initBranch = board.slice(board.indexOf("if (initBoard) {"), board.indexOf("const info = parseMeetingInfo(board.occurrenceSettingsRaw);"));
    expect(initBranch).not.toContain("Edit meeting");
  });
});

describe("“Complete…” in a priority's header (issue 18)", () => {
  it("is a header button for those who manage an active priority, and leaves the menu", () => {
    expect(lifecycle).toContain('const completeInHead = can && live.status === "active" && !(waiting !== null && decideAt !== null) && !phone;');
    expect(lifecycle).toContain('const complete = helpName("pri.popup.complete", btn("Complete…", "app-btn"));');
    // unsaved Details are asked about first, as the menu's entries are
    expect(lifecycle).toContain('complete.addEventListener("click", guarded(() => void doClose(live, "complete")));');
    expect(lifecycle).toContain('if (!completeInHead) item("Complete…", () => void doClose(live, "complete"));');
    // after "Add initiative", before the menu
    expect(lifecycle.indexOf("headBtns.appendChild(add);")).toBeLessThan(lifecycle.indexOf("headBtns.appendChild(complete);"));
    expect(lifecycle.indexOf("headBtns.appendChild(complete);")).toBeLessThan(lifecycle.indexOf('helpName("pri.popup.more", more);'));
  });
});
