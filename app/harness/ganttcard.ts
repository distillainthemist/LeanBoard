// The Initiatives Gantt card's three settings (report 7, issue review
// 2026-12-08), on the app's one Gantt with stub data: as it always drew;
// grouped by priority; and one bar an initiative under the priorities —
// one of them with no open action, one with no stage dates. Then the
// initiative board's Gantt grouped the kanban's way (report 14).
import "../src/style.css";
import { mountGantt } from "../src/improvement/gantt";
import { priorityGroups, underAPriority } from "../src/improvement/ganttPriorities";
import type { Initiative } from "../src/improvement/initiativeModel";
import type { LtkAction } from "../../shared/schema/actions";
import { newAction } from "../../shared/schema/actions";

const stages = [
  { id: "plan", name: "Plan", pdca: "plan", targetWeeks: null, gate: { enabled: false, approverRoles: [] } },
  { id: "do", name: "Do", pdca: "do", targetWeeks: null, gate: { enabled: false, approverRoles: [] } },
  { id: "check", name: "Check", pdca: "check", targetWeeks: null, gate: { enabled: false, approverRoles: [] } },
  { id: "act", name: "Act", pdca: "act", targetWeeks: null, gate: { enabled: false, approverRoles: [] } },
];
const init = (id: string, title: string, links: [string, boolean][], targets: Record<string, string>, stageId = "do", createdAt = "2026-10-12"): Initiative =>
  ({
    id,
    title,
    templateId: "",
    method: "A3",
    description: "",
    singleAction: false,
    org: { company: "PacOps", site: "Weipa", department: "Mining", area: "" },
    stageId,
    status: "active",
    confidential: false,
    flag: "none",
    flagNote: "",
    endorsement: false,
    period: "2026",
    toPeriod: "",
    boardId: `init-${id}`,
    snapshot: { stages, completeGate: { enabled: false, approverRoles: [] }, roleLabels: {}, metrics: [] },
    roles: {},
    priorities: links.map(([priorityId, primary]) => ({ priorityId, primary })),
    fieldValues: {},
    metrics: [],
    gate: null,
    stageTargets: targets,
    createdAt,
  }) as unknown as Initiative;
const full = { plan: "2026-11-06", do: "2026-12-18", check: "2027-01-15", act: "2027-02-05" };
const initiatives = [
  init("a", "Haul cycle time", [["p-cost", true]], full),
  init("b", "Critical risk verification", [["p-cost", false], ["p-safety", true]], { plan: "2026-11-20", do: "2027-01-08" }, "plan", "2026-11-02"),
  init("c", "Contractor inductions", [["p-safety", true]], full, "check", "2026-09-28"),
  init("d", "Tyre life (no stage dates)", [["p-cost", true]], {}),
  init("e", "Dust suppression (no priority)", [], { plan: "2026-12-04", do: "2027-01-22" }),
];
const act = (initiativeId: string, description: string, start: string, due: string, issue = ""): LtkAction => {
  const a = newAction({} as never);
  a.instanceId = `init-${initiativeId}/plan`;
  a.initiativeId = initiativeId;
  a.description = description;
  a.issue = issue;
  a.start = start;
  a.due = due;
  return a;
};
const actions = [
  act("a", "Re-sequence the Andoom pits", "2026-11-23", "2026-12-11", "Haul distance"),
  act("a", "Resurface road section 4", "2026-12-07", "2026-12-23", "Road condition"),
  act("a", "Rebalance the fleet", "2026-12-14", "2027-01-09", "Haul distance"),
  act("b", "Field check form, version 2", "2026-11-30", "2026-12-16", ""),
  act("e", "Trial the new sprays", "2026-12-08", "2026-12-19", ""),
  // "c" and "d" have no open action
];
const priorities = [
  { id: "p-safety", title: "Zero Harm - Critical Risk Management (CRM) Maturity Uplift" },
  { id: "p-cost", title: "Fixed Cost Improvement Plan" },
];
const palette = { good: "#107c10", atrisk: "#c19c00", issue: "#d13438", neutral: "#808080", flagged: "#7b3fa0" };
const host = document.getElementById("host")!;
const panel = (title: string, mount: (box: HTMLElement) => void) => {
  const h = document.createElement("h3");
  h.textContent = title;
  h.style.cssText = "margin:0 0 6px;font-size:15px";
  const box = document.createElement("div");
  box.style.cssText = "background:#fff;border:1px solid #e4dfd6;border-radius:10px;padding:10px;min-height:120px";
  const wrap = document.createElement("div");
  wrap.append(h, box);
  host.appendChild(wrap);
  mount(box);
};
const base = (box: HTMLElement, list: Initiative[]) => ({
  host: box,
  scopes: [{ key: "org" as const, label: "Weipa" }],
  initiatives: list,
  actions,
  palette,
  edgeColour: () => palette.good,
  canEdit: false,
  actor: { whoId: "u1", who: "Harness" },
  onChanged: () => undefined,
  centerIso: "2026-12-10",
  windowWeeks: 13 as const,
});
panel("1. As the card always drew (no setting changed)", (box) => mountGantt(base(box, initiatives)));
panel("2. Group by priority, all initiatives", (box) => mountGantt({ ...base(box, initiatives), priorityGroups: priorityGroups(initiatives, priorities) }));
const under = underAPriority(initiatives, priorities);
panel("3. Only those under a priority, grouped, one bar per initiative", (box) => mountGantt({ ...base(box, under), priorityGroups: priorityGroups(under, priorities), initiativeBars: true }));
// report 14: an initiative board's Gantt, grouped by issue
const a = initiatives[0];
const mine = actions.filter((x) => x.initiativeId === "a");
const byIssue = [...new Set(mine.map((x) => x.issue))].map((issue) => ({ key: issue, label: issue, items: mine.filter((x) => x.issue === issue) }));
panel("4. An initiative board's Gantt, grouped by issue (report 14)", (box) =>
  mountGantt({ ...base(box, [a]), scopes: [{ key: "initiative" as const, label: "" }], initiative: a, actions: mine, groups: byIssue, hideViewSwitch: true })
);
