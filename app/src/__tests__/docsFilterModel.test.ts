// The register's Filters pane — order, featured terms and the tree
// (2026-11-17, issues 7, 8 and 9).
import { describe, expect, it } from "vitest";
import { branchIds, featuredFor, featuredScopeKey, featuredScopeLabel, leadTerms, onlyRowShows, openBranches, orderFilterColumns, parseFeatured, picksOf, pickWords, restAfterLead, termTree, tickStates, ticksOf, toggleTick, treeSearch, vocabularyDepth } from "../docs/filterModel";

const t = (id: string, ...labels: string[]) => ({ id, labels });

describe("the order of the filter groups", () => {
  const roles: Record<string, string> = { St: "status", Ty: "docType", Pa: "processArea", Im: "importance", Mo: "", "": "orgUnit" };
  const roleOf = (c: string) => roles[c] ?? "";
  it("status, document type and process area lead; the rest keep their places", () => {
    expect(orderFilterColumns(["", "Ty", "Im", "Pa", "Mo", "St"], roleOf)).toEqual(["St", "Ty", "Pa", "", "Im", "Mo"]);
  });
  it("is stable when a leading role is absent", () => {
    expect(orderFilterColumns(["Im", "Ty", "Mo"], roleOf)).toEqual(["Ty", "Im", "Mo"]);
    expect(orderFilterColumns([], roleOf)).toEqual([]);
  });
});

describe("featured terms", () => {
  const featured = { "": ["all1"], "site:BSL": ["s1", "s2"], "dept:BSL|Casting": ["c1", "c2", "c3"], "site:Weipa": [] };
  it("scopes by department, then site, then everyone", () => {
    expect(featuredFor(featured, { site: "BSL", department: "Casting" })).toEqual(["c1", "c2", "c3"]);
    expect(featuredFor(featured, { site: "BSL", department: "Potlines" })).toEqual(["s1", "s2"]);
    expect(featuredFor(featured, { site: "Weipa", department: "Mine" })).toEqual(["all1"]); // an empty list is no list
    expect(featuredFor(featured, { site: "", department: "" })).toEqual(["all1"]);
    expect(featuredFor(undefined, { site: "BSL", department: "Casting" })).toEqual([]);
  });
  it("matches a profile's site and department case-blind", () => {
    expect(featuredFor(featured, { site: "bsl", department: "casting" })).toEqual(["c1", "c2", "c3"]);
  });
  it("keys and words a scope", () => {
    expect(featuredScopeKey("", "x")).toBe("");
    expect(featuredScopeKey("BSL")).toBe("site:BSL");
    expect(featuredScopeKey("BSL", "Casting")).toBe("dept:BSL|Casting");
    expect(featuredScopeLabel("")).toBe("Everyone");
    expect(featuredScopeLabel("site:BSL")).toBe("BSL");
    expect(featuredScopeLabel("dept:BSL|Casting")).toBe("BSL › Casting");
  });
  it("parses defensively", () => {
    expect(parseFeatured({ "": ["a", "a", " b ", 3, ""], "site:X": [], bad: "no" })).toEqual({ "": ["a", "b"] });
    expect(parseFeatured(null)).toBeUndefined();
    expect(parseFeatured({})).toBeUndefined();
  });
  const nodes = [t("1", "Procedure"), t("2", "Procedure", "Isolation"), t("3", "Procedure", "Isolation", "Electrical"), t("4", "Form"), t("5", "Procedure", "Lesson", "Single Point Lesson")];
  it("leads with the featured terms, in their order, at any depth", () => {
    expect(leadTerms(nodes, ["5", "2"]).map((n) => n.id)).toEqual(["5", "2"]);
  });
  it("drops a featured term the vocabulary no longer has; with none left, the top two levels lead", () => {
    expect(leadTerms(nodes, ["gone", "4"]).map((n) => n.id)).toEqual(["4"]);
    expect(leadTerms(nodes, ["gone"]).map((n) => n.id)).toEqual(["1", "2", "4"]);
    expect(leadTerms(nodes, []).map((n) => n.id)).toEqual(["1", "2", "4"]);
  });
});

describe("the tree", () => {
  const nodes = [t("b", "BSL"), t("bc", "BSL", "Casting"), t("bcc", "BSL", "Casting", "Casting"), t("bcf", "BSL", "Casting", "Casting", "Furnace Operations"), t("bm", "BSL", "Metal Delivery"), t("w", "Weipa"), t("wm", "Weipa", "Mine"), t("orphan", "Lost", "Child")];
  it("nests by label path, in the walk's order; an orphan hangs from the root", () => {
    const tree = termTree(nodes);
    expect(tree.map((r) => r.node.id)).toEqual(["b", "w", "orphan"]);
    expect(tree[0].children.map((c) => c.node.id)).toEqual(["bc", "bm"]);
    expect(tree[0].children[0].children[0].children.map((c) => c.node.id)).toEqual(["bcf"]);
  });
  it("measures the depth", () => {
    expect(vocabularyDepth(nodes)).toBe(4);
    expect(vocabularyDepth([])).toBe(0);
  });
  it("a search shows the matches and the path down to each", () => {
    expect([...(treeSearch(nodes, "furnace") ?? [])].sort()).toEqual(["b", "bc", "bcc", "bcf"]);
    expect([...(treeSearch(nodes, "MINE") ?? [])].sort()).toEqual(["w", "wm"]);
    expect(treeSearch(nodes, "  ")).toBeNull();
    expect(treeSearch(nodes, "zzz")?.size).toBe(0);
  });
  it("opens at the person's site and department, and down to what is picked", () => {
    const open = openBranches(nodes, { site: "bsl", department: "Casting" }, []);
    // BSL and both Castings are open; Weipa stays closed
    expect([...open].sort()).toEqual(["b", "bc", "bcc"]);
    expect([...openBranches(nodes, { site: "", department: "" }, ["wm"])]).toEqual(["w"]);
    expect(openBranches(nodes, { site: "Nowhere", department: "" }, []).size).toBe(0);
  });
});

describe("a short vocabulary's other terms", () => {
  const terms = [t("a", "Isolation"), t("b", "Response Plan"), t("c", "Single Point Lesson"), t("d", "Type", "Sub", "Deep")];
  it("are the ones the leading pills leave out, in the vocabulary's order", () => {
    expect(restAfterLead(terms, [terms[2], terms[0]]).map((n) => n.id)).toEqual(["b", "d"]);
  });
  it("are none when everything leads", () => {
    expect(restAfterLead(terms, terms)).toEqual([]);
  });
  it("include a third level the default lead leaves out", () => {
    expect(restAfterLead(terms, leadTerms(terms, [])).map((n) => n.id)).toEqual(["d"]);
  });
});


// Issue review 2026-12-02, issue 6: the reported vocabulary — Procedure
// with six sub-types under Controlled Document.
describe("ticks in the tree", () => {
  const nodes = [
    t("cd", "Controlled Document"),
    t("form", "Controlled Document", "Form"),
    t("proc", "Controlled Document", "Procedure"),
    t("csp", "Controlled Document", "Procedure", "Confined Space Procedure"),
    t("cbp", "Controlled Document", "Procedure", "Current Best Practice"),
    t("iso", "Controlled Document", "Procedure", "Isolation Procedure"),
    t("jha", "Controlled Document", "Procedure", "Job Hazard Analysis"),
    t("spl", "Controlled Document", "Procedure", "Single Point Lesson"),
    t("sop", "Controlled Document", "Procedure", "Standard Operating Procedure"),
    t("mr", "Managed Record"),
  ];
  const whole = (id: string) => ({ id, only: false });
  const only = (id: string) => ({ id, only: true });
  const sorted = (s: Iterable<string>) => [...s].sort();

  it("a whole pick ticks the term and everything under it; an only pick ticks the term alone", () => {
    expect(sorted(ticksOf(nodes, [whole("proc")]))).toEqual(["cbp", "csp", "iso", "jha", "proc", "sop", "spl"]);
    expect(sorted(ticksOf(nodes, [only("proc")]))).toEqual(["proc"]);
    expect(branchIds(nodes, "gone")).toEqual(["gone"]);
  });

  it("a ticked parent's sub-types stay live: unticking one leaves the parent part-ticked", () => {
    const ticks = toggleTick(nodes, ticksOf(nodes, [whole("proc")]), "cbp", false);
    const states = tickStates(nodes, ticks);
    expect(states.get("proc")).toBe("part");
    expect(states.get("cd")).toBe("part"); // a part-tick carries upward
    expect(states.get("cbp")).toBe("off");
    expect(states.get("csp")).toBe("on");
    expect(states.get("mr")).toBe("off");
    // the remaining sub-types and "Procedure only", in the vocabulary's order
    expect(picksOf(nodes, ticks)).toEqual([only("proc"), whole("csp"), whole("iso"), whole("jha"), whole("spl"), whole("sop")]);
  });

  it("ticking it again reads as the parent ticked — one pick, as it was always saved", () => {
    const part = toggleTick(nodes, ticksOf(nodes, [whole("proc")]), "cbp", false);
    expect(picksOf(nodes, toggleTick(nodes, part, "cbp", false))).toEqual([whole("proc")]);
  });

  it("the reported wish: three of six sub-types plus plain Procedure", () => {
    let ticks = new Set<string>();
    for (const id of ["csp", "jha", "sop"]) ticks = toggleTick(nodes, ticks, id, false);
    ticks = toggleTick(nodes, ticks, "proc", true);
    expect(tickStates(nodes, ticks).get("proc")).toBe("part");
    expect(sorted(ticks)).toEqual(["csp", "jha", "proc", "sop"]); // the ids the list is asked for
    expect(picksOf(nodes, ticks)).toEqual([only("proc"), whole("csp"), whole("jha"), whole("sop")]);
  });

  it("only \"Procedure only\": the term itself and none of its sub-types", () => {
    const ticks = toggleTick(nodes, new Set(), "proc", true);
    expect(sorted(ticks)).toEqual(["proc"]);
    expect(tickStates(nodes, ticks).get("proc")).toBe("part");
    expect(picksOf(nodes, ticks)).toEqual([only("proc")]);
  });

  it("a click on a part-ticked parent ticks the whole branch; the next click clears it", () => {
    const part = ticksOf(nodes, [whole("csp"), only("proc")]);
    const full = toggleTick(nodes, part, "proc", false);
    expect(picksOf(nodes, full)).toEqual([whole("proc")]);
    expect(picksOf(nodes, toggleTick(nodes, full, "proc", false))).toEqual([]);
  });

  it("two levels of part-ticks; everything ticked is the top term alone", () => {
    const ticks = ticksOf(nodes, [whole("form"), only("proc"), whole("csp")]);
    const states = tickStates(nodes, ticks);
    expect(states.get("cd")).toBe("part");
    expect(states.get("proc")).toBe("part");
    expect(states.get("form")).toBe("on");
    expect(picksOf(nodes, ticksOf(nodes, [only("cd"), whole("form"), whole("proc")]))).toEqual([whole("cd")]);
  });

  it("a state from before the change — parent and three of its sub-types picked — reads as the parent ticked", () => {
    const ticks = ticksOf(nodes, [whole("proc"), whole("csp"), whole("jha"), whole("sop")]);
    expect(tickStates(nodes, ticks).get("proc")).toBe("on");
    expect(picksOf(nodes, ticks)).toEqual([whole("proc")]);
  });

  it("a leaf is never an only pick, and a tick the walk does not hold is kept", () => {
    expect(picksOf(nodes, toggleTick(nodes, new Set(), "mr", true))).toEqual([whole("mr")]);
    expect(picksOf(nodes, new Set(["gone"]))).toEqual([whole("gone")]);
  });

  it("the only row shows in an open branch, and in a search only where the parent's own name matches", () => {
    expect(onlyRowShows("Procedure", "")).toBe(true);
    expect(onlyRowShows("Procedure", "proc")).toBe(true);
    expect(onlyRowShows("Procedure", "confined")).toBe(false);
  });

  it("a chip names up to three picks, then counts the rest", () => {
    const p = (only: boolean, ...labels: string[]) => ({ labels, only });
    expect(pickWords([p(false, "Controlled Document", "Procedure")])).toEqual({ text: "Controlled Document › Procedure", full: "Controlled Document › Procedure" });
    expect(pickWords([p(true, "Controlled Document", "Procedure")])).toEqual({ text: "Procedure only", full: "Controlled Document › Procedure only" });
    expect(pickWords([p(false, "A", "Csp"), p(false, "A", "Jha"), p(false, "A", "Sop"), p(true, "A")]).text).toBe("Csp, Jha, Sop + 1 more");
    expect(pickWords([p(false, "A", "Csp"), p(false, "A", "Jha"), p(false, "A", "Sop"), p(true, "A")]).full).toBe("Csp, Jha, Sop, A only");
    expect(pickWords([p(false, "A", "Csp"), p(true, "A")]).text).toBe("Csp, A only");
  });
});
