// The session's working view (issue 9, 2026-11-16).

import { beforeEach, describe, expect, it } from "vitest";
import { clearSessionView, improvementView, popupTabFor, prioritiesView, rememberImprovement, rememberPopupTab, rememberPriorities, rememberShared, rememberSharedOrg, sharedView } from "../sessionView";

describe("the session's working view", () => {
  beforeEach(() => clearSessionView());

  it("starts with nothing chosen: the screens fall back to home and this year", () => {
    expect(sharedView()).toEqual({ org: null, period: null });
    expect(prioritiesView()).toBeNull();
    expect(improvementView()).toBeNull();
  });

  it("shares the site and the year between the two screens", () => {
    rememberShared("Pechey|Bendigo||", "FY27");
    expect(sharedView()).toEqual({ org: "Pechey|Bendigo||", period: "FY27" });
  });

  it("keeps each screen's own filters apart", () => {
    rememberPriorities({ status: "all", l1: "p1" });
    rememberImprovement({ period: "", pdca: "do", status: "completed", flagOnly: true, method: "A3", teamScope: "", process: "", viewMode: "gantt", search: "valve" });
    expect(prioritiesView()).toEqual({ status: "all", l1: "p1" });
    expect(improvementView()?.viewMode).toBe("gantt");
    expect(improvementView()?.search).toBe("valve");
  });

  it("Improvement shares its site with Priorities, and keeps its year to itself (2026-12-13, O1)", () => {
    rememberShared("Pechey|Bendigo||", "2027"); // the matrix, stepped to 2027
    // Improvement moves to another site, on "all years"
    rememberSharedOrg("Pechey|Melbourne||");
    rememberImprovement({ period: "", pdca: "", status: "active", flagOnly: false, method: "", teamScope: "", process: "", viewMode: "list", search: "" });
    // the matrix follows the site and keeps ITS year: it is never handed "no year"
    expect(sharedView()).toEqual({ org: "Pechey|Melbourne||", period: "2027" });
    expect(improvementView()?.period).toBe("");
    // a year picked on Improvement stays there
    rememberImprovement({ period: "2028", pdca: "", status: "active", flagOnly: false, method: "", teamScope: "", process: "", viewMode: "list", search: "" });
    rememberSharedOrg("Pechey|Melbourne||");
    expect(sharedView().period).toBe("2027");
    expect(improvementView()?.period).toBe("2028");
  });

  it("hands back copies: a caller cannot change the memory by accident", () => {
    rememberPriorities({ status: "active", l1: null });
    const v = prioritiesView()!;
    v.status = "all";
    expect(prioritiesView()?.status).toBe("active");
  });

  it("remembers the popup's tab per priority", () => {
    rememberPopupTab("pr-1", "actions");
    expect(popupTabFor("pr-1")).toBe("actions");
    expect(popupTabFor("pr-2")).toBeNull();
  });

  it("forgets everything when home changes", () => {
    rememberShared("Pechey|Bendigo||", "FY27");
    rememberPriorities({ status: "all", l1: null });
    rememberPopupTab("pr-1", "actions");
    clearSessionView();
    expect(sharedView()).toEqual({ org: null, period: null });
    expect(prioritiesView()).toBeNull();
    expect(popupTabFor("pr-1")).toBeNull();
  });
});
