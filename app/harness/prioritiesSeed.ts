// The seed the Priorities harness pages share (priorities.html,
// prioritysettings.html): written through the stores' own save functions
// onto the in-memory Dataverse.
import { saveCompanies, saveSiteCompany, saveSiteDepartments, saveSiteOwners, saveCompanyOwners, savePrioritySettingsJson } from "../src/store/config";
import { upsertPerson } from "../src/store/people";
import { loadCascade, newPriority, saveAssignment, savePillar, savePriority } from "../src/store/priorities";
import { seed as seedSeries } from "./seriesStub";
import { OWN_SERIES_BOARD, ownSeriesCard } from "../src/priorities/model";
import { orgRef, Pillar, Priority } from "../src/priorities/model";
import { saveInitiative } from "../src/store/initiatives";
import { askToLink } from "../src/store/linkRequests";
import type { Initiative } from "../src/improvement/initiativeModel";
import type { TemplateMetric } from "../src/improvement/templateModel";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";

const person = (whoId: string, who: string, site: string, role = "user") => ({ whoId, who, email: `${whoId}@example.test`, site, department: "", area: "", role, active: true });

export async function seed(): Promise<void> {
  await saveCompanies(["PacOps"]);
  for (const site of ["Weipa", "BSL", "BBA"]) {
    await saveSiteCompany(site, "PacOps");
    await saveSiteDepartments(site, JSON.stringify(site === "Weipa" ? [{ department: "Mining", areas: [] }, { department: "Processing", areas: [] }] : [{ department: "Casting", areas: [] }]));
  }
  await saveCompanyOwners({ PacOps: { whoId: "u5", who: "Vallance, Colin" } });
  await saveSiteOwners("Weipa", { site: { whoId: "u1", who: "O'Brien, Ben" }, departments: { Mining: { whoId: "u2", who: "Smith, Jane" } }, areas: {} });
  await saveSiteOwners("BSL", { site: { whoId: "u6", who: "Black, Ellen" }, departments: {}, areas: {} });
  for (const p of [person("u1", "O'Brien, Ben", "Weipa", "superadmin"), person("u2", "Smith, Jane", "Weipa"), person("u5", "Vallance, Colin", ""), person("u6", "Black, Ellen", "BSL"), person("u9", "Lee, Sam", "Weipa")]) {
    await upsertPerson(p, undefined, { skipAccessSync: true });
  }
  await savePrioritySettingsJson(JSON.stringify({ period: { mode: "calendar" } }));

  const pillars: Pillar[] = [];
  const pillar = async (id: string, name: string, level: 1 | 2, parentId: string, order: number, color = "", fromPeriod = "", toPeriod = "", succeedsId = "") => {
    const p: Pillar = { id, name, level, parentId, color, order, active: true, company: "PacOps", fromPeriod, toPeriod, succeedsId };
    p.rowId = await savePillar(p, pillars);
    pillars.push(p);
  };
  await pillar("L1a", "People and Safety First", 1, "", 1, "#0b3d91");
  await pillar("L1b", "Operational Excellence", 1, "", 2, "#0f5132");
  await pillar("S1", "Continuous Improvement Safety", 2, "L1a", 1);
  await pillar("S2", "Capable & Motivated Workforce", 2, "L1a", 2);
  await pillar("S3", "Continuous Improvement - Operational", 2, "L1b", 1);
  // ends after 2026, nothing follows it: its priorities are unplaced in 2027
  await pillar("S4", "Fixed Cost Discipline", 2, "L1b", 2, "", "", "2026");
  // 2027: a sub-pillar that FOLLOWS one that ended, and a brand-new one
  await pillar("S5old", "Asset Reliability", 2, "L1b", 3, "", "", "2026");
  await pillar("S5", "Asset Health", 2, "L1b", 3, "", "2027", "", "S5old");
  await pillar("S6", "Cost Leadership", 2, "L1b", 4, "", "2027");

  const data = await loadCascade("");
  const weipa = orgRef("PacOps", "Weipa");
  const company = orgRef("PacOps");
  const all: Priority[] = [];
  const pri = async (id: string, org: typeof weipa, statement: string, pillarId: string, over: Partial<Priority> = {}) => {
    const p = { ...newPriority(org, "2026"), id, statement, pillarId, ownerId: "u1", ownerName: "O'Brien, Ben", order: all.length + 1, ...over };
    p.rowId = await savePriority(p, data);
    data.priorities.push(p);
    all.push(p);
    return p;
  };
  await pri("pr-w1", weipa, "Zero Harm - Critical Risk Management (CRM) Maturity Uplift", "S1", {
    // a short description (issue review 2026-12-02, issue 1)
    shortDescription: "Every critical risk has a named owner and verified controls, checked in the field each week by its leaders.",
  });
  // a metric of its own (2026-11-18), with a few weekly readings: the
  // last is short of plan, so the priority reads off track on it alone
  await pri("pr-w2", weipa, "Improve Everyday Respect for Our Teams", "S2", {
    ownMetrics: [{ key: "respect_index", name: "Respect index", objective: "Above 80 by year end", unit: "%", target: 80, lsl: 60, goodDirection: "up", tracking: "value", kind: "own", cadence: "weekly" }],
    // converted to measures, so "Edit objectives" and its chart span show
    // (issue review 2026-12-21, issue 8)
    measures: [{ own: "respect_index" }],
  });
  // (the harness keeps series in seriesStub, not the Dataverse stub)
  seedSeries(OWN_SERIES_BOARD, ownSeriesCard("pr-w2", "respect_index"), [
    { key: "k1", date: "2026-10-26", shift: "-", value: "66" },
    { key: "k2", date: "2026-11-02", shift: "-", value: "71" },
    { key: "k3", date: "2026-11-09", shift: "-", value: "74" },
  ]);
  // a metric last filled in nine weeks ago (the Yield driver's shape on
  // dev, 2026-11-19): eleven weekly readings, 6 July to 14 September —
  // its chart reaches back for them and still ends at today
  // …and a priority from BEFORE the one list of measures (2026-11-27):
  // `measures` undefined, so it reads by the old rule until "Convert
  // measures" is run in prioritysettings.html
  await pri("pr-w3", weipa, "Leadership Capability Uplift", "S2", {
    ownMetrics: [{ key: "yield", name: "Yield", objective: "Lift yield to 90 g/L", unit: "", target: 50, goodDirection: "up", tracking: "value", kind: "own", cadence: "weekly" }],
    measures: undefined,
  });
  seedSeries(
    OWN_SERIES_BOARD,
    ownSeriesCard("pr-w3", "yield"),
    [25, 30, 35, 40, 45, 50, 55, 52, 53, 56, 51].map((v, i) => ({ key: `y${i}`, date: ["2026-07-06", "2026-07-13", "2026-07-20", "2026-07-27", "2026-08-03", "2026-08-10", "2026-08-17", "2026-08-24", "2026-08-31", "2026-09-07", "2026-09-14"][i], shift: "-", value: String(v) }))
  );
  await pri("pr-w4", weipa, "Andoom: Optimise haulage and maintain yield", "S3", {
    // the full 300 characters
    shortDescription: ("Shorten the average haul by re-sequencing the Andoom pits and resurfacing the two worst road sections, while holding washed yield at plan. Cycle time, tyre life and yield are reviewed weekly with the mine planners, and the haul fleet is rebalanced each month so no truck queues at the crusher at all.").slice(0, 300),
  });
  // past its planned end from 2027: "Extend to 2027" asks for a
  // sub-pillar here (S4 ended with nothing following)
  await pri("pr-w5", weipa, "Fixed Cost Improvement Plan", "S4", { plannedEnd: "2026" });
  // …and asks nothing here (S1 carries on)
  await pri("pr-w7", weipa, "Reduce haul road dust", "S1", { plannedEnd: "2026" });
  await pri("pr-w6", weipa, "Conveyor reliability programme", "S5old");
  await pri("pr-wp", weipa, "Uplift and Sustain Quality in Leadership in Field Activities", "S1", { status: "proposed", ownerId: "u2", ownerName: "Smith, Jane" });
  // an initiative with two metrics, one starred (report 2, issue review
  // 2026-12-08): linked to pr-w3, which still reads by the OLD rule (its
  // primary initiative's starred metrics show on the tile), and to pr-w4,
  // which keeps the one list (a star adds nothing; the Initiatives tab
  // says so and offers "Add to measures"). `?star=1` on priorities.html
  // gives the page a way to star the second metric as Edit details would.
  {
    const boardId = "init-in-h1";
    await Ben_ltkboardsService.create({
      ben_boardid: boardId,
      ben_name: "Haul cycle time",
      ben_boardkind: "initiative",
      ben_site: "Weipa",
      ben_manifestjson: JSON.stringify({ grid: "2x2", columnTitles: [], slots: [{ cardId: "mc1", cardType: "MetricsCard", title: "Metrics", settings: {} }] }),
    } as never);
    const metric = (key: string, name: string, primary: boolean): TemplateMetric => ({ key, name, unit: "", target: 50, goodDirection: "up", tracking: "value", kind: "own", cadence: "weekly", ...(primary ? { primary: true } : {}) });
    const i: Initiative = {
      id: "in-h1",
      title: "Haul cycle time",
      templateId: "",
      method: "A3",
      description: "",
      singleAction: false,
      org: { company: "PacOps", site: "Weipa", department: "", area: "" },
      stageId: "st1",
      status: "active",
      confidential: false,
      flag: "none",
      flagNote: "",
      endorsement: false,
      period: "2026",
      toPeriod: "",
      boardId,
      snapshot: { stages: [{ id: "st1", name: "Plan", pdca: "plan", targetWeeks: null, gate: { enabled: false, approverRoles: [] } }], completeGate: { enabled: false, approverRoles: [] }, roleLabels: {}, metrics: [] },
      roles: { owner: [{ whoId: "u1", who: "O'Brien, Ben" }] },
      priorities: [
        { priorityId: "pr-w3", primary: true },
        { priorityId: "pr-w4", primary: false },
      ],
      fieldValues: {},
      metrics: [metric("cycle", "Cycle time", true), metric("tyres", "Tyre life", false)],
      gate: null,
      stageTargets: {},
    } as Initiative;
    await saveInitiative(i);
    // an initiative from elsewhere ASKING to link to pr-w2 (issue review
    // 2026-12-21, issue 12): it waits under "Asking to link" and on the
    // priority's Initiatives tab until someone who manages the org answers
    const asking: Initiative = { ...i, id: "in-ask", title: "Crew huddle refresh", boardId: "", priorities: [], metrics: [], org: { company: "PacOps", site: "Weipa", department: "Mine", area: "" }, roles: { owner: [{ whoId: "u9", who: "Okafor, Sam" }] } };
    await saveInitiative(asking);
    await askToLink(asking, [{ id: "pr-w2", statement: "Improve Everyday Respect for Our Teams" }], { whoId: "u9", who: "Okafor, Sam" });
    const weeks = ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];
    seedSeries(boardId, "mc1/cycle", [44, 47, 52, 55].map((v, k) => ({ key: `c${k}`, date: weeks[k], shift: "-", value: String(v) })));
    seedSeries(boardId, "mc1/tyres", [30, 34, 41, 46].map((v, k) => ({ key: `t${k}`, date: weeks[k], shift: "-", value: String(v) })));
    // pr-w3 headlines it: the old rule's primary initiative
    const w3 = all.find((x) => x.id === "pr-w3");
    if (w3) {
      w3.primaryInitiativeId = "in-h1";
      await savePriority(w3, data);
    }
  }
  const c1 = await pri("pr-c1", company, "Contractor Safety Improvement Strategy", "S1", { ownerId: "u5", ownerName: "Vallance, Colin" });
  const c2 = await pri("pr-c2", company, "Increase local Aboriginal participation across all position levels", "S2", { ownerId: "u5", ownerName: "Vallance, Colin" });
  const c3 = await pri("pr-c3", company, "Absenteeism Improvement Focus", "S2", { ownerId: "u5", ownerName: "Vallance, Colin" });
  const c4 = await pri("pr-c4", company, "Southern Operations Skill Improvement", "S3", { ownerId: "u5", ownerName: "Vallance, Colin" });
  const asg = (p: Priority, status: "proposed" | "onhold" | "accepted", over: Record<string, string> = {}) =>
    saveAssignment({ id: "", priorityId: p.id, org: { ...weipa }, status, reason: "", decidedById: "", decidedByName: "", decidedAt: "", childPriorityId: "", ...over }, data);
  await asg(c1, "proposed"); // a cascade waiting on Weipa
  await asg(c2, "onhold", { reason: "No capacity until Q3" }); // one Weipa put on hold
  await asg(c3, "proposed", { decidedById: "u2", decidedByName: "Smith, Jane", decidedAt: new Date().toISOString() }); // a pull proposed by a direct report
  await asg(c4, "accepted", { decidedById: "u1", decidedByName: "O'Brien, Ben" }); // adopted as-is
}
