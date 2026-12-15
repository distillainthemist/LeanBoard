// Problems — the writes (cards proposal 2026-12-15, piece 3). A problem
// is a row of `ben_ltkinitiative` (store/initiatives.ts is its one
// reader and writer); this is what raising, changing and updating one
// means. The shape is problems/model.ts.

import { nowIso, newId, todayIso } from "../../../shared/schema/id";
import { OrgRef, orgKey } from "../../../shared/schema/orgAddress";
import { ActionPdca } from "../../../shared/schema/actions";
import { Initiative, parseSnapshot } from "../improvement/initiativeModel";
import { updatesFrom } from "../improvement/commentaryModel";
import { nextProblemNo, problemNo, titleOfIssue } from "../problems/model";
import { appendInitiativeEvent, listInitiativeEvents, listProblems, saveInitiative } from "./initiatives";

type Actor = { whoId: string; who: string };

/** What a person fills in for a problem. */
export interface ProblemDraft {
  issue: string;
  category: string;
  containment: string;
  countermeasure: string;
  due: string;
  pdca: ActionPdca;
  who: { whoId: string; who: string } | null;
}

/** Raise a problem at an organisation (a team's included). `raisedAt` is
 *  where it was raised when that differs from who owns it — a shared
 *  board's team on shift. */
export async function raiseProblem(o: { org: OrgRef; draft: ProblemDraft; actor: Actor; raisedAt?: OrgRef }): Promise<Initiative> {
  const all = await listProblems().catch(() => [] as Initiative[]);
  const today = todayIso();
  const i: Initiative = {
    id: newId("in"),
    title: titleOfIssue(o.draft.issue),
    description: o.draft.issue.trim(),
    templateId: "",
    method: "Problem",
    singleAction: true, // no board, no stages — until it is made an initiative
    org: { company: o.org.company, site: o.org.site, department: o.org.department, area: o.org.area },
    alsoOrgs: [],
    stageId: "",
    status: "active",
    confidential: false,
    flag: "",
    flagNote: "",
    endorsement: false,
    period: today.slice(0, 4),
    toPeriod: "",
    boardId: "",
    snapshot: parseSnapshot(""),
    roles: o.draft.who ? { owner: [o.draft.who] } : {},
    priorities: [],
    fieldValues: {},
    metrics: [],
    gate: null,
    stageTargets: {},
    kind: "problem",
    problem: {
      no: nextProblemNo(all, o.org.site),
      category: o.draft.category,
      containment: o.draft.containment.trim(),
      countermeasure: o.draft.countermeasure.trim(),
      due: o.draft.due,
      pdca: o.draft.pdca,
      raisedOn: today,
      raisedBy: { whoId: o.actor.whoId, who: o.actor.who },
      raisedAt: orgKey(o.raisedAt ?? o.org),
      team: o.org.area !== "" ? o.org.team : "",
      closedOn: o.draft.pdca === "closed" ? today : "",
      madeInitiativeOn: "",
    },
  };
  if (i.problem && i.problem.pdca === "closed") i.status = "completed";
  i.rowId = await saveInitiative(i);
  await appendInitiativeEvent(i, "problem-raised", { no: problemNo(i.problem?.no ?? 0), at: i.problem?.raisedAt ?? "" }, o.actor).catch(() => undefined);
  return i;
}

/** Save a change to a problem's own fields. Closed is a state like any
 *  other: it stamps the day and completes the row; any other state
 *  reopens it. Returns the row as saved. */
export async function saveProblem(i: Initiative, draft: ProblemDraft, actor: Actor): Promise<Initiative> {
  if (!i.problem) return i;
  const was = i.problem.pdca;
  const next: Initiative = {
    ...i,
    // once it is an initiative its title and description are the initiative's
    ...(i.kind === "problem" ? { title: titleOfIssue(draft.issue), description: draft.issue.trim() } : {}),
    roles: { ...i.roles, owner: draft.who ? [draft.who] : [] },
    problem: {
      ...i.problem,
      category: draft.category,
      containment: draft.containment.trim(),
      countermeasure: draft.countermeasure.trim(),
      due: draft.due,
      pdca: draft.pdca,
      closedOn: draft.pdca === "closed" ? i.problem.closedOn || todayIso() : "",
    },
  };
  if (i.kind === "problem") next.status = draft.pdca === "closed" ? "completed" : "active";
  await saveInitiative(next);
  if (was !== draft.pdca && (was === "closed" || draft.pdca === "closed")) {
    await appendInitiativeEvent(next, draft.pdca === "closed" ? "problem-closed" : "problem-reopened", {}, actor).catch(() => undefined);
  }
  return next;
}

export interface ProblemUpdate {
  who: string;
  at: string;
  text: string;
}

/** A problem's updates, newest first. They are the row's status
 *  updates, so they are the initiative's once it is made one. */
export async function listProblemUpdates(i: Initiative): Promise<ProblemUpdate[]> {
  const events = await listInitiativeEvents(i);
  return updatesFrom(events)
    .map((u) => ({ who: u.who, at: u.at, text: [u.high, u.low, u.next, u.support].filter((x) => x.trim() !== "").join(" · ") }))
    .filter((u) => u.text !== "")
    .sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** Add an update: one line of words, stored as a status update. */
export async function addProblemUpdate(i: Initiative, text: string, actor: Actor): Promise<void> {
  const t = text.trim();
  if (t === "" || !i.rowId) return;
  await appendInitiativeEvent(i, "comment", { high: t, low: "", next: "", support: "" }, actor);
}

export { nowIso };
