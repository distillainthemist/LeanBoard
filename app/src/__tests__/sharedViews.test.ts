// Shared Documents views by site (docs/sharedViews.ts, docs/views.ts) —
// field-interface plan, stage 5.

import { describe, expect, it } from "vitest";
import { groupTitle, lossWords, mayManageShared, saveTargets, stashSharedOpen, takeSharedOpen, viewsFor, withMoved, withOrder, withRemoved, withRenamed, withSaved } from "../docs/sharedViews";
import { SharedView, emptyDocView, encodeNamedView, parseDocViews, parseSharedViews, serializeDocViews, serializeSharedViews } from "../docs/views";

const v = (name: string, site = "", query = ""): SharedView => ({ ...emptyDocView(), name, query, site });
const names = (l: SharedView[]) => l.map((x) => `${x.site || "co"}:${x.name}`);
const ALL = [v("Policies"), v("Procedures", "Bell Bay"), v("Forms", "Bell Bay"), v("Procedures", "Weipa"), v("Registers")];

describe("a shared view's site, stored", () => {
  it("round-trips, and a view saved before sites existed is a company view", () => {
    const old = serializeDocViews([{ ...emptyDocView(), name: "Old one", query: "pump" }]);
    expect(parseSharedViews(old)).toEqual([{ ...emptyDocView(), name: "Old one", query: "pump", site: "" }]);
    expect(parseSharedViews(serializeSharedViews(ALL))).toEqual(ALL);
    // a company view is written exactly as it always was
    expect(serializeSharedViews([v("Policies")])).toBe(serializeDocViews([{ ...emptyDocView(), name: "Policies" }]));
    // an older build's reader still reads the views (and drops the site)
    expect(parseDocViews(serializeSharedViews(ALL)).map((x) => x.name)).toEqual(["Policies", "Procedures", "Forms", "Procedures", "Registers"]);
    expect(parseSharedViews("not json")).toEqual([]);
  });

  it("a payload that keeps the name, for opening a view by name", () => {
    expect(JSON.parse(encodeNamedView(v("Forms", "Bell Bay", "tag")))).toEqual({ n: "Forms", q: "tag" });
  });
});

describe("what a person sees and may manage", () => {
  it("their site's views and the company's, in the stored order", () => {
    const mine = viewsFor(ALL, "bell bay");
    expect(names(mine.site)).toEqual(["Bell Bay:Procedures", "Bell Bay:Forms"]);
    expect(names(mine.company)).toEqual(["co:Policies", "co:Registers"]);
    expect(viewsFor(ALL, "").site).toEqual([]);
  });

  it("a site's views: its controllers, its site admin, super admins; company views: super admins only", () => {
    const ctl = { role: "user", site: "Bell Bay", isController: true };
    const admin = { role: "siteadmin", site: "Bell Bay", isController: false };
    const sup = { role: "superadmin", site: "", isController: false };
    const noSite = { role: "user", site: "", isController: true };
    expect(mayManageShared(ctl, "Bell Bay")).toBe(true);
    expect(mayManageShared(admin, "bell bay")).toBe(true);
    expect(mayManageShared(ctl, "Weipa")).toBe(false);
    expect(mayManageShared(ctl, "")).toBe(false);
    expect(mayManageShared(admin, "")).toBe(false);
    expect(mayManageShared(sup, "")).toBe(true);
    expect(mayManageShared(sup, "Weipa")).toBe(true);
    // a controller with no site manages nothing shared (Ben, item 2)
    expect(mayManageShared(noSite, "")).toBe(false);
    expect(mayManageShared(noSite, "Bell Bay")).toBe(false);
    expect(mayManageShared({ role: "user", site: "Bell Bay", isController: false }, "Bell Bay")).toBe(false);
    expect(saveTargets(ctl, ["Bell Bay", "Weipa"])).toEqual(["Bell Bay"]);
    expect(saveTargets(sup, ["Bell Bay", "Weipa"])).toEqual(["Bell Bay", "Weipa", ""]);
    expect(saveTargets(noSite, ["Bell Bay"])).toEqual([]);
  });
});

describe("changing the list", () => {
  it("saves over the same name in the same site only, and adds a new one last among its site's", () => {
    const over = withSaved(ALL, "Bell Bay", { ...emptyDocView(), name: "Procedures", query: "new" });
    expect(names(over)).toEqual(names(ALL));
    expect(over[1].query).toBe("new");
    expect(over[3].query).toBe(""); // Weipa's Procedures is another view
    expect(names(withSaved(ALL, "Bell Bay", { ...emptyDocView(), name: "Checklists" }))).toEqual(["co:Policies", "Bell Bay:Procedures", "Bell Bay:Forms", "Bell Bay:Checklists", "Weipa:Procedures", "co:Registers"]);
    expect(names(withSaved(ALL, "Gove", { ...emptyDocView(), name: "First" })).pop()).toBe("Gove:First");
  });

  it("renames and moves without ever overwriting", () => {
    expect(withRenamed(ALL, "Bell Bay", "Forms", "Procedures")).toBeNull();
    expect(names(withRenamed(ALL, "Bell Bay", "Forms", " Checklists ")!)[2]).toBe("Bell Bay:Checklists");
    expect(withRenamed(ALL, "Bell Bay", "Forms", "Forms")).toBe(ALL);
    expect(withMoved(ALL, "Bell Bay", "Procedures", "Weipa")).toBeNull();
    expect(names(withMoved(ALL, "Bell Bay", "Procedures", "Weipa", "BB procedures")!)).toEqual(["co:Policies", "Bell Bay:Forms", "Weipa:Procedures", "Weipa:BB procedures", "co:Registers"]);
    // a company view to a site: how today's views reach the sites they belong to
    expect(names(withMoved(ALL, "", "Registers", "Bell Bay")!)).toEqual(["co:Policies", "Bell Bay:Procedures", "Bell Bay:Forms", "Bell Bay:Registers", "Weipa:Procedures"]);
    expect(names(withRemoved(ALL, "Weipa", "Procedures"))).toEqual(["co:Policies", "Bell Bay:Procedures", "Bell Bay:Forms", "co:Registers"]);
  });

  it("orders a view among its own site's, stepping over the others'", () => {
    expect(names(withOrder(ALL, "", "Registers", -1))).toEqual(["co:Registers", "Bell Bay:Procedures", "Bell Bay:Forms", "Weipa:Procedures", "co:Policies"]);
    expect(names(withOrder(ALL, "Bell Bay", "Forms", -1)).slice(1, 3)).toEqual(["Bell Bay:Forms", "Bell Bay:Procedures"]);
    expect(withOrder(ALL, "Bell Bay", "Procedures", -1)).toBe(ALL);
    expect(withOrder(ALL, "Weipa", "Procedures", 1)).toBe(ALL);
  });

  it("says whose a group is and who loses a view", () => {
    expect(groupTitle("")).toBe("Company views");
    expect(groupTitle("Bell Bay")).toBe("Bell Bay views");
    expect(lossWords("Bell Bay")).toContain("Everyone at Bell Bay loses it");
    expect(lossWords("")).toContain("Everyone loses it");
  });
});

describe("which shared view opens next", () => {
  it("is read once, by name, within twenty seconds", () => {
    stashSharedOpen("Bell Bay", "Forms", 1000);
    expect(takeSharedOpen("Forms", 2000)).toBe("Bell Bay");
    expect(takeSharedOpen("Forms", 2000)).toBeNull();
    stashSharedOpen("", "Policies", 1000);
    expect(takeSharedOpen("Policies", 1500)).toBe("");
    stashSharedOpen("Bell Bay", "Forms", 1000);
    expect(takeSharedOpen("Other", 1500)).toBeNull();
    stashSharedOpen("Bell Bay", "Forms", 1000);
    expect(takeSharedOpen("Forms", 30_000)).toBeNull();
  });
});
