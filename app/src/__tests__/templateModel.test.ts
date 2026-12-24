import { describe, expect, it } from "vitest";
import tabSrc from "../improvement/improvementTab.ts?raw";
import makeSrc from "../problems/makeInitiative.ts?raw";
import orgSrc from "../screens/settingsOrg.ts?raw";
import storeSrc from "../store/templates.ts?raw";
import {
  keyFor,
  newTemplate,
  parseTemplateSites,
  serializeTemplateSites,
  sitesKept,
  sitesOnOffer,
  templateOffered,
  templateSitesAfterRename,
  templateSitesWords,
  parseFields,
  parseMetrics,
  parseRoles,
  parseStages,
  propagationNote,
  serializeStages,
  slotFlags,
  stepperChips,
  validateTemplate,
  withSlotFlags,
} from "../improvement/templateModel";

describe("initiative templates — model", () => {
  it("a new template is a usable PDCA skeleton bar the board", () => {
    const t = newTemplate("tpl-1");
    t.name = "A3";
    expect(t.stages.map((s) => s.pdca)).toEqual(["plan", "do", "check", "act"]);
    expect(t.roles.map((r) => r.key)).toEqual(["sponsor", "owner", "lead", "team", "support"]);
    expect(validateTemplate(t)).toEqual(["The initiative board has not been laid out yet (step 6)."]);
    t.singleAction = true;
    t.stages = [];
    expect(validateTemplate(t)).toEqual([]);
  });
  it("stages round-trip with gates; bad pdca falls to plan; complete gate default", () => {
    const t = newTemplate("x");
    t.stages[0].gate = { enabled: true, approverRoles: ["sponsor", "finance"] };
    const back = parseStages(serializeStages(t.stages, { enabled: false, approverRoles: [] }));
    expect(back.stages[0].gate).toEqual({ enabled: true, approverRoles: ["sponsor", "finance"] });
    expect(back.completeGate).toEqual({ enabled: false, approverRoles: [] });
    expect(parseStages('{"stages":[{"name":"Odd","pdca":"weird"}]}').stages[0].pdca).toBe("plan");
    expect(parseStages("garbage").completeGate).toEqual({ enabled: true, approverRoles: ["sponsor"] });
  });
  it("a stage description round-trips and a blank one is dropped (issue 36)", () => {
    const t = newTemplate("x");
    t.stages[0].description = "Walk the process with the crew";
    t.stages[1].description = "   ";
    const back = parseStages(serializeStages(t.stages, t.completeGate));
    expect(back.stages[0].description).toBe("Walk the process with the crew");
    expect("description" in back.stages[1]).toBe(false);
  });
  it("roles always include the five standard ones; fields/metrics parse defensively", () => {
    const roles = parseRoles('[{"key":"finance","label":"Finance lead","standard":false,"multi":false,"timeCommitment":false}]');
    expect(roles.map((r) => r.key)).toEqual(["finance", "sponsor", "owner", "lead", "team", "support"]);
    expect(parseFields('[{"key":"site_cost","label":"Cost centre","kind":"picklist","options":["A","B"],"required":true},{"label":"nokey"}]')).toEqual([
      { key: "site_cost", label: "Cost centre", kind: "picklist", options: ["A", "B"], required: true },
    ]);
    expect(parseFields('[{"key":"notes","label":"Notes","kind":"longtext"}]')[0].kind).toBe("longtext");
    expect(parseMetrics('[{"key":"oee","name":"OEE","unit":"%","target":75,"goodDirection":"up","tracking":"value"}]')[0].target).toBe(75);
    expect(parseMetrics("nope")).toEqual([]);
  });
  it("validation catches gates without approvers, unknown roles, duplicate names", () => {
    const t = newTemplate("v");
    t.name = "DMAIC";
    t.boardId = "b1";
    t.stages[1].gate = { enabled: true, approverRoles: [] };
    t.completeGate = { enabled: true, approverRoles: ["ghost"] };
    t.stages[2].name = "Understand";
    expect(validateTemplate(t)).toEqual([
      "Every gate that is on needs at least one approver role.",
      'Gate approver "ghost" is not a role on this template.',
      "Stage names must be unique.",
    ]);
  });
  it("stepper chips: ⚑ on the chip entered through a gate; Complete always last", () => {
    const t = newTemplate("s");
    t.stages[0].gate = { enabled: true, approverRoles: ["sponsor"] };
    t.completeGate = { enabled: true, approverRoles: ["sponsor"] };
    const chips = stepperChips(t);
    expect(chips.map((c) => `${c.label}${c.gated ? "⚑" : ""}`)).toEqual(["Understand", "Trial⚑", "Confirm", "Embed", "Complete⚑"]);
    expect(chips[4].pdca).toBeNull();
  });
  it("keys, propagation words, slot flags", () => {
    expect(keyFor("Finance lead", ["sponsor"])).toBe("finance_lead");
    expect(keyFor("Finance lead", ["finance_lead"])).toBe("finance_lead_2");
    expect(propagationNote(3).headline).toBe("3 initiatives are running on this template.");
    expect(propagationNote(0).headline).toMatch(/No initiatives/);
    const s = withSlotFlags({ title: "x" }, { stage: "st-plan", mandatory: true });
    expect(slotFlags(s)).toEqual({ stage: "st-plan", mandatory: true });
    expect(withSlotFlags(s, { stage: "", mandatory: false })).toEqual({ title: "x" });
  });
});

describe("improvement settings (methods + standard roles)", () => {
  it("defaults, round-trips, and forces standard/multi flags", async () => {
    const m = await import("../improvement/templateModel");
    const d = m.parseImprovementSettings("");
    expect(d.methods).toEqual(m.METHODS);
    expect(d.standardRoles).toEqual([]);
    const s = m.parseImprovementSettings('{"methods":["A3","Just do it"],"standardRoles":[{"key":"finance","label":"Finance lead","multi":false,"timeCommitment":true},{"label":"nokey"}]}');
    expect(s.methods).toEqual(["A3", "Just do it"]);
    expect(s.standardRoles).toEqual([{ key: "finance", label: "Finance lead", standard: true, multi: false, timeCommitment: true, people: {} }]);
    const back = m.parseImprovementSettings(m.serializeImprovementSettings(s));
    expect(back).toEqual(s);
    expect(m.parseImprovementSettings("{oops").methods).toEqual(m.METHODS);
  });
});

describe("standard roles: people per site", () => {
  it("round-trips per-site people and resolves fillers", async () => {
    const m = await import("../improvement/templateModel");
    const raw = '{"standardRoles":[{"key":"finance","label":"Finance lead","people":{"Mine":[{"whoId":"p1","who":"A"},{"whoId":"p2","who":"B"}],"Refinery":[{"whoId":"","who":"bad"}]}}]}';
    const s = m.parseImprovementSettings(raw);
    expect(s.standardRoles[0].people).toEqual({ Mine: [{ whoId: "p1", who: "A" }, { whoId: "p2", who: "B" }] });
    expect(m.roleFillersAt(s.standardRoles[0], "Mine").map((p) => p.whoId)).toEqual(["p1", "p2"]);
    expect(m.roleFillersAt(s.standardRoles[0], "Elsewhere")).toEqual([]);
    const back = m.parseImprovementSettings(m.serializeImprovementSettings(s));
    expect(back.standardRoles[0].people).toEqual(s.standardRoles[0].people);
  });
});

describe("standard fields", () => {
  it("parse/serialize alongside methods and roles", async () => {
    const m = await import("../improvement/templateModel");
    const s = m.parseImprovementSettings('{"standardFields":[{"key":"cost_centre","label":"Cost centre","kind":"picklist","options":["A"],"required":true}]}');
    // the built-in Working folder leads every site's list (2026-10-08)
    expect(s.standardFields).toEqual([
      { key: "workingFolder", label: "Working folder", kind: "url", options: [], required: false },
      { key: "cost_centre", label: "Cost centre", kind: "picklist", options: ["A"], required: true },
    ]);
    expect(m.parseImprovementSettings(m.serializeImprovementSettings(s)).standardFields).toEqual(s.standardFields);
    // the built-in Working folder is seeded on read (2026-10-08) and is
    // not written back; a removal is remembered in hiddenBuiltins
    expect(m.parseImprovementSettings("").standardFields.map((f) => f.key)).toEqual(["workingFolder"]);
    expect(m.parseImprovementSettings('{"hiddenBuiltins":["workingFolder"]}').standardFields).toEqual([]);
    const round = m.parseImprovementSettings(m.serializeImprovementSettings(m.parseImprovementSettings("")));
    expect(round.standardFields.map((f) => f.key)).toEqual(["workingFolder"]);
    expect(JSON.parse(m.serializeImprovementSettings(m.parseImprovementSettings(""))).standardFields).toEqual([]);
  });
});

describe("hidden standard roles (2026-09-13)", () => {
  it("parse keeps the hidden flag; activeRoles leaves hidden ones out", async () => {
    const { activeRoles } = await import("../improvement/templateModel");
    const roles = parseRoles(JSON.stringify([{ key: "support", label: "Support", standard: true, multi: true, timeCommitment: false, hidden: true }]));
    expect(roles.find((r) => r.key === "support")?.hidden).toBe(true);
    expect(roles.find((r) => r.key === "owner")?.hidden).toBeUndefined();
    expect(activeRoles({ roles }).map((r) => r.key)).not.toContain("support");
  });
  it("validation refuses a hidden owner and a gate naming a hidden role", () => {
    const t = newTemplate("tpl-x");
    t.boardId = "tpl-x";
    t.roles.find((r) => r.key === "owner")!.hidden = true;
    expect(validateTemplate(t).join(" ")).toMatch(/Owner role can't be hidden/);
    delete t.roles.find((r) => r.key === "owner")!.hidden;
    t.roles.find((r) => r.key === "sponsor")!.hidden = true; // the complete gate names sponsor
    expect(validateTemplate(t).join(" ")).toMatch(/"sponsor" is not a role/);
  });
});

describe("several starred metrics + objective (2026-09-23)", () => {
  it("normalizeMetrics keeps every star; stars the first when none", async () => {
    const { normalizeMetrics, starredMetrics, parseMetrics } = await import("../improvement/templateModel");
    const base = (key: string, primary?: boolean) => ({ key, name: key, unit: "", target: null, goodDirection: "up" as const, tracking: "value" as const, ...(primary ? { primary: true } : {}) });
    const out = normalizeMetrics([base("a"), base("b", true), base("c", true)]);
    expect(out.filter((m) => m.primary).map((m) => m.key)).toEqual(["b", "c"]);
    expect(normalizeMetrics([base("a"), base("b")]).filter((m) => m.primary).map((m) => m.key)).toEqual(["a"]);
    expect(starredMetrics(out).map((m) => m.key)).toEqual(["b", "c"]);
    const parsed = parseMetrics(JSON.stringify([{ key: "y", name: "Yield", objective: "lift to 95%", primary: true }, { key: "z", name: "Z", objective: "" }]));
    expect(parsed[0].objective).toBe("lift to 95%");
    expect(parsed[1].objective).toBeUndefined();
  });
});

// Issue review 2026-12-24, issue 10: a template offered at some sites.
describe("a template's sites", () => {
  const t = (over: { active?: boolean; company?: string; sites?: string[] } = {}) => ({ active: true, company: "", sites: [] as string[], ...over });
  it("a new template is offered at every site", () => {
    expect(newTemplate("tpl-1").sites).toEqual([]);
    expect(templateOffered(newTemplate("tpl-1"), { company: "PacOps", site: "Weipa" })).toBe(true);
  });
  it("is offered where its company and its sites allow, and never when retired", () => {
    expect(templateOffered(t(), { company: "", site: "" })).toBe(true);
    expect(templateOffered(t({ company: "PacOps" }), { company: "PacOps", site: "Weipa" })).toBe(true);
    expect(templateOffered(t({ company: "PacOps" }), { company: "Other", site: "Weipa" })).toBe(false);
    expect(templateOffered(t({ sites: ["Weipa"] }), { company: "PacOps", site: "Weipa" })).toBe(true);
    expect(templateOffered(t({ sites: ["Weipa"] }), { company: "PacOps", site: "Yarwun" })).toBe(false);
    expect(templateOffered(t({ sites: ["Weipa", "Yarwun"] }), { company: "PacOps", site: " yarwun " })).toBe(true);
    expect(templateOffered(t({ active: false }), { company: "", site: "" })).toBe(false);
  });
  it("a template limited to sites is not offered to someone with no site in scope and none of their own", () => {
    expect(templateOffered(t({ sites: ["Weipa"] }), { company: "PacOps", site: "" })).toBe(false);
  });
  it("is stored as a list of names, and blank is every site", () => {
    expect(serializeTemplateSites([])).toBe("");
    expect(parseTemplateSites(serializeTemplateSites(["Weipa", "Yarwun"]))).toEqual(["Weipa", "Yarwun"]);
    expect(parseTemplateSites("")).toEqual([]);
    expect(parseTemplateSites(undefined)).toEqual([]);
    expect(parseTemplateSites("{not json")).toEqual([]);
    expect(parseTemplateSites('["Weipa", "weipa ", 7, ""]')).toEqual(["Weipa"]);
  });
  it("follows a site renamed in Organisation, and leaves the others", () => {
    expect(templateSitesAfterRename(["Weipa", "Yarwun"], "weipa", "Weipa Operations")).toEqual(["Weipa Operations", "Yarwun"]);
    expect(templateSitesAfterRename(["Yarwun"], "Weipa", "X")).toEqual(["Yarwun"]);
  });
  it("the wizard offers its company's sites, and a company change drops another company's ticks", () => {
    const co = { Weipa: "PacOps", Yarwun: "PacOps", "Bell Bay": "Atlantic" };
    expect(sitesOnOffer("PacOps", co)).toEqual(["Weipa", "Yarwun"]);
    expect(sitesOnOffer("", co)).toEqual(["Bell Bay", "Weipa", "Yarwun"]);
    expect(sitesKept(["Weipa", "Bell Bay"], sitesOnOffer("PacOps", co))).toEqual(["Weipa"]);
    expect(templateSitesWords([])).toBe("all sites");
    expect(templateSitesWords(["Weipa", "Yarwun"])).toBe("Weipa, Yarwun");
  });
  it("BOTH places that offer a template ask the one rule, and neither keeps a copy of it", () => {
    expect(tabSrc).toContain('templates.filter((t) => templateOffered(t, { company: scope.company || siteCo[me?.site ?? ""] || "", site: scope.site || (me?.site ?? "") }))');
    expect(makeSrc).toContain("templates.filter((t) => !t.singleAction && templateOffered(t, { company, site: p.org.site }))");
    for (const src of [tabSrc, makeSrc]) expect(src).not.toMatch(/t\.company === "" \|\| t\.company ===/);
  });
  it("a rename of a site reaches the templates, one column from the row as it stands", () => {
    expect(orgSrc).toContain("m.renameSiteInTemplates(site, name)");
    expect(storeSrc).toMatch(/Ben_ltkinitiativetemplatesService\.update\(r\.ben_ltkinitiativetemplateid, \{ ben_sitesjson: serializeTemplateSites\(now\) \}/);
  });
});
