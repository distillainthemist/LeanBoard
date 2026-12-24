// A site's own names for the pillars (issue review 2026-12-24, issue 13;
// Ben: "they don't need different pillars but just a different label for
// visualisation"). The company's name stays the pillar's; a site may give
// each pillar and sub-pillar its own, shown wherever that site is the
// organisation in view, by ONE display rule.
import { describe, expect, it } from "vitest";
import {
  canNameSitePillars,
  ownSiteName,
  parseSiteNames,
  PeriodSettings,
  Pillar,
  pillarHover,
  pillarLabel,
  serializeSiteNames,
  siteNameChanges,
  siteNamesAfterRename,
  withSiteName,
} from "../priorities/model";
import { YearChange, planYearChange } from "../priorities/yearChange";
import screen from "../priorities/prioritiesScreen.ts?raw";
import dialogs from "../priorities/dialogs.ts?raw";
import lifecycle from "../priorities/lifecycle.ts?raw";
import walk from "../priorities/walk.ts?raw";
import admin from "../admin/adminTable.ts?raw";
import store from "../store/priorities.ts?raw";
import editor from "../priorities/siteNames.ts?raw";
import settingsTab from "../priorities/settingsTab.ts?raw";
import orgSettings from "../screens/settingsOrg.ts?raw";

const p = (name: string, siteNames?: Record<string, string>) => ({ id: name, name, ...(siteNames ? { siteNames } : {}) });

describe("the one display rule", () => {
  const safety = p("Safety", { Yarwun: "Zero Harm", Weipa: "  " });
  it("is the site's own name where it has one, and the company's everywhere else", () => {
    expect(pillarLabel(safety, "Yarwun")).toBe("Zero Harm");
    expect(pillarLabel(safety, " yarwun ")).toBe("Zero Harm");
    expect(pillarLabel(safety, "Gove")).toBe("Safety");
    // a blank label is no label
    expect(pillarLabel(safety, "Weipa")).toBe("Safety");
    expect(pillarLabel(p("Cost"), "Yarwun")).toBe("Cost");
  });
  it("is always the company's name at the company's own level", () => {
    expect(pillarLabel(safety, "")).toBe("Safety");
    expect(pillarLabel(p("Safety", { "": "Nonsense" }), "")).toBe("Safety");
  });
  it("keeps the company's name on hover where the site has its own, and says nothing where it has not", () => {
    expect(pillarHover(safety, "Yarwun")).toBe("Safety (the company's name)");
    expect(pillarHover(safety, "Gove")).toBe("");
    expect(pillarHover(safety, "")).toBe("");
  });
});

describe("a pillar's site names, stored", () => {
  it("round-trip, and anything unreadable is none", () => {
    expect(parseSiteNames(serializeSiteNames({ Yarwun: "Zero Harm" }))).toEqual({ Yarwun: "Zero Harm" });
    expect(serializeSiteNames({})).toBe("");
    expect(serializeSiteNames(undefined)).toBe("");
    for (const raw of ["", undefined, null, "[1]", "{not json", '"x"']) expect(parseSiteNames(raw)).toEqual({});
    expect(parseSiteNames('{"Yarwun":" Zero Harm ","Gove":"","":"x","Weipa":7}')).toEqual({ Yarwun: "Zero Harm" });
  });
  it("one site's name is set without touching another's", () => {
    expect(withSiteName({ Gove: "Safe" }, "Yarwun", "Zero Harm", "Safety")).toEqual({ Gove: "Safe", Yarwun: "Zero Harm" });
    expect(withSiteName({ Gove: "Safe", Yarwun: "Old" }, "yarwun", "New", "Safety")).toEqual({ Gove: "Safe", yarwun: "New" });
  });
  it("an emptied box, or the company's own name typed, returns the company's name", () => {
    expect(withSiteName({ Gove: "Safe", Yarwun: "Zero Harm" }, "Yarwun", "  ", "Safety")).toEqual({ Gove: "Safe" });
    expect(withSiteName({ Yarwun: "Zero Harm" }, "Yarwun", "Safety", "Safety")).toEqual({});
    // never a name for no site
    expect(withSiteName({}, "", "Zero Harm", "Safety")).toEqual({});
  });
  it("follows a site renamed in Organisation", () => {
    expect(siteNamesAfterRename({ Yarwun: "Zero Harm", Gove: "Safe" }, "yarwun", "Yarwun Alumina")).toEqual({ "Yarwun Alumina": "Zero Harm", Gove: "Safe" });
    expect(siteNamesAfterRename(undefined, "a", "b")).toEqual({});
  });
});

describe("who names a site's pillars", () => {
  it("the site's own admin, a super admin for any site, and nobody at the company's level", () => {
    expect(canNameSitePillars({ role: "siteadmin", site: "Yarwun" }, "Yarwun")).toBe(true);
    expect(canNameSitePillars({ role: "siteadmin", site: "Yarwun" }, "Gove")).toBe(false);
    expect(canNameSitePillars({ role: "superadmin", site: "" }, "Gove")).toBe(true);
    expect(canNameSitePillars({ role: "user", site: "Yarwun" }, "Yarwun")).toBe(false);
    expect(canNameSitePillars({ role: "superadmin", site: "" }, "")).toBe(false);
  });
});

describe("the boxes of “Site names for pillars…”", () => {
  const pillars = [p("Safety", { Yarwun: "Zero Harm" }), p("Cost"), p("People", { Gove: "Crew" })];
  it("a box holds the site's own name, and is empty where it has none", () => {
    expect(pillars.map((x) => ownSiteName(x, "Yarwun"))).toEqual(["Zero Harm", "", ""]);
  });
  it("only the boxes that now read differently are saved", () => {
    expect(siteNameChanges(pillars, "Yarwun", { Safety: "Zero Harm", Cost: "", People: "" })).toEqual({});
    expect(siteNameChanges(pillars, "Yarwun", { Safety: "Zero Harm ", Cost: "Spend well", People: "" })).toEqual({ Cost: "Spend well" });
    expect(siteNameChanges(pillars, "Yarwun", { Safety: "", Cost: "" })).toEqual({ Safety: "" });
  });
  it("the company's own name typed into a box is the box emptied", () => {
    expect(siteNameChanges(pillars, "Yarwun", { Safety: "Safety", Cost: "Cost" })).toEqual({ Safety: "" });
  });
});

describe("a site's names travel with the pillar at a year change", () => {
  const S: PeriodSettings = { mode: "calendar" };
  const pl = (id: string, level: 1 | 2, parentId: string, over: Partial<Pillar> = {}): Pillar => ({ id, name: id, level, parentId, color: "#111111", order: 0, active: true, company: "Co", fromPeriod: "", toPeriod: "", succeedsId: "", succeedsIds: [], ...over });
  const base = (): Pillar[] => [pl("PS", 1, "", { order: 1, siteNames: { Yarwun: "Our People" } }), pl("safety", 2, "PS", { order: 1, siteNames: { Yarwun: "Zero Harm" } }), pl("OP", 1, "", { order: 2 }), pl("ops", 2, "OP", { order: 1 })];
  const change = (choices: YearChange["choices"], added: YearChange["added"] = []): YearChange => ({ company: "Co", from: "2026", to: "2027", choices, added });
  let n = 0;
  const run = (pillars: Pillar[], c: YearChange) => planYearChange(S, pillars, c, new Set<string>(), () => `new${++n}`);

  it("a pillar that BECOMES a new one hands its site names to it", () => {
    const plan = run(base(), change({ PS: { kind: "becomes", target: "P2" } }, [{ id: "P2", name: "People first", level: 1, color: "#222222" }]));
    const p2 = plan.creates.find((x) => x.id === "P2")!;
    expect(p2.name).toBe("People first");
    expect(p2.siteNames).toEqual({ Yarwun: "Our People" });
    // the row it follows keeps its own for the earlier year
    expect(plan.pillars.find((x) => x.id === "PS")!.siteNames).toEqual({ Yarwun: "Our People" });
  });
  it("a sub-pillar carried under another pillar keeps its site names on the new row", () => {
    const plan = run(base(), change({ safety: { kind: "continues", under: "OP" } }));
    const carry = plan.creates.find((x) => x.level === 2 && x.parentId === "OP")!;
    expect(carry.name).toBe("safety");
    expect(carry.siteNames).toEqual({ Yarwun: "Zero Harm" });
  });
  it("a pillar that becomes one already stored leaves that one's names alone", () => {
    const stored = [...base().filter((x) => x.id !== "OP"), pl("OP", 1, "", { order: 2, siteNames: { Yarwun: "Running well" } })];
    const plan = run(stored, change({ PS: { kind: "becomes", target: "OP" } }));
    expect(plan.pillars.find((x) => x.id === "OP")!.siteNames).toEqual({ Yarwun: "Running well" });
  });
  it("a row with nothing to follow starts with none", () => {
    const plan = run(base(), change({}, [{ id: "N1", name: "New", level: 1, color: "#333333" }]));
    expect(plan.creates.find((x) => x.id === "N1")!.siteNames).toBeUndefined();
  });
});

describe("the store: each site's names are its own to write", () => {
  it("a pillar saved from Settings never writes the names on an update, and a new row carries them", () => {
    const save = store.slice(store.indexOf("export async function savePillar"), store.indexOf("export async function saveSitePillarNames"));
    const fields = save.slice(save.indexOf("const fields = {"), save.indexOf("} as never;"));
    expect(fields).not.toContain("ben_sitenamesjson");
    expect(save).toMatch(/Ben_ltkpillarsService\.update\(p\.rowId, fields\)/);
    expect(save).toMatch(/Ben_ltkpillarsService\.create\(\(carried !== "" \? \{ \.\.\.\(fields as object\), ben_sitenamesjson: carried \} : fields\) as never\)/);
  });
  it("a site's save writes ONE column, from the row as it stands", () => {
    const save = store.slice(store.indexOf("export async function saveSitePillarNames"), store.indexOf("export async function renameSiteInPillarNames"));
    expect(save).toContain("await allWhere(Ben_ltkpillarsService.getAll)");
    expect(save).toContain("const was = parseSiteNames(row.ben_sitenamesjson);");
    expect(save).toContain('Ben_ltkpillarsService.update(row.ben_ltkpillarid, { ben_sitenamesjson: serializeSiteNames(now) } as never)');
    expect(save).not.toContain("ben_name:");
  });
  it("a renamed site takes its names with it", () => {
    expect(orgSettings).toContain("m.renameSiteInPillarNames(site, name)");
  });
});

// The fault this would bring back: one screen drawing the company's name
// beside another drawing the site's. Each of these reads a pillar's name
// for a person to see, and must ask the rule.
describe("every screen that draws a pillar's name asks the rule", () => {
  it("the Priorities screen: the matrix, its chips, its filters, the picture, the poster and the summary", () => {
    expect(screen).toContain('const nm = (x: Pick<Pillar, "name" | "siteNames">): string => pillarLabel(x, state.org.site);');
    for (const direct of ["col.name", "l1.name", "l1?.name", "top.name", "cols[0].name", "label: p.name", ", c.name)", "name: c.name"]) expect(screen, direct).not.toContain(direct);
    // the one read of the company's name that stays: a card's STORED pillar is named by it
    expect(screen.match(/x\.name\.toLowerCase\(\) === card\.pillarName/g)).toHaveLength(1);
  });
  it("the priority's form and its detail rows", () => {
    expect(dialogs).toContain("pillarLabel(x, o.site ?? p.org.site)");
    for (const direct of ["l1.name", "sub.name", "top.name"]) expect(dialogs, direct).not.toContain(direct);
  });
  it("the priority's popup and the executive summary", () => {
    expect(lifecycle).toContain("const hereSite = ctx.viewOrg().site;");
    // the company's names appear once, as the chip's hover
    expect(lifecycle.match(/pillar\.name/g)).toHaveLength(1);
    expect(lifecycle).toContain("(the company's names)`;");
    for (const direct of ["l1.name", "col.name", "columns[i].name"]) expect(walk, direct).not.toContain(direct);
    expect(walk).toContain("pillarLabel(o.columns[i], o.org.site)");
  });
  it("the admin table words a sub-pillar as the priority's own site does", () => {
    expect(admin).toContain("return { id, name: pl ? pillarLabel(pl, p.org.site) : \"\" };");
    expect(admin).not.toContain("x.name]");
  });
  it("the editor shows the company's name beside each box, and the company's own editor is untouched", () => {
    expect(editor).toContain("input.placeholder = p.name;");
    expect(editor).toContain("input.value = ownSiteName(p, o.site);");
    expect(settingsTab).not.toContain("pillarLabel");
    expect(settingsTab).not.toContain("siteNames");
  });
  it("the menu entry is for those who may name the site's pillars, with a site in view", () => {
    expect(screen).toContain("...(canNameSitePillars(viewer, state.org.site)");
    expect(screen).toContain('label: "Site names for pillars…"');
    expect(screen).toMatch(/await saveSitePillarNames\(site, labels\);\s*await reload\(\);/);
  });
});
