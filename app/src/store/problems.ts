// Problems — the writes (cards proposal 2026-12-15, piece 3). A problem
// is a row of `ben_ltkinitiative` (store/initiatives.ts is its one
// reader and writer); this is what raising, changing and updating one
// means. The shape is problems/model.ts.

import { nowIso, newId, todayIso } from "../../../shared/schema/id";
import { OrgRef, orgKey } from "../../../shared/schema/orgAddress";
import { ActionPdca } from "../../../shared/schema/actions";
import { Initiative, parseSnapshot } from "../improvement/initiativeModel";
import { updatesFrom } from "../improvement/commentaryModel";
import { nextProblemNo, ProblemActionRef, problemNo, problemOrg, stampUpdate, titleOfIssue } from "../problems/model";
import { acknowledged, assignedTo, flagCleared, flaggedUp, nextFlagTarget } from "../problems/flag";
import { orgName } from "../../../shared/schema/orgAddress";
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
  /** The day it was raised (yyyy-mm-dd); "" or a day to come = today
   *  for a new problem, unchanged for one that exists. */
  raisedOn?: string;
}

/** A raised day as given, when it is a real day and not one to come. */
const raisedDay = (given: string | undefined, today: string): string => (given !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(given) && given <= today ? given : "");

/** Raise a problem at an organisation (a team's included). `raisedAt` is
 *  where it was raised when that differs from who owns it — a shared
 *  board's team on shift. */
export async function raiseProblem(o: { org: OrgRef; draft: ProblemDraft; actor: Actor; raisedAt?: OrgRef; firstAction?: string }): Promise<Initiative> {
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
      raisedOn: raisedDay(o.draft.raisedOn, today) || today,
      raisedBy: { whoId: o.actor.whoId, who: o.actor.who },
      raisedAt: orgKey(o.raisedAt ?? o.org),
      team: o.org.area !== "" ? o.org.team : "",
      closedOn: o.draft.pdca === "closed" ? today : "",
      madeInitiativeOn: "",
      updates: 0,
      lastUpdate: null,
      actions: o.firstAction ? [{ id: o.firstAction, under: "containment" }] : [],
      flag: null,
      passedBy: [],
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
      raisedOn: raisedDay(draft.raisedOn, todayIso()) || i.problem.raisedOn,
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

/** Add an update: one line of words, stored as a status update — and
 *  stamped on the problem (its count and its latest line), so a list of
 *  problems shows them without a read a row. Returns the row as saved. */
export async function addProblemUpdate(i: Initiative, text: string, actor: Actor): Promise<Initiative> {
  const t = text.trim();
  if (t === "" || !i.rowId) return i;
  await appendInitiativeEvent(i, "comment", { high: t, low: "", next: "", support: "" }, actor);
  if (!i.problem) return i;
  const next: Initiative = { ...i, problem: stampUpdate(i.problem, { text: t, at: nowIso(), who: actor.who }, i.problem.updates + 1) };
  await saveInitiative(next);
  return next;
}

/** Level a problem's stamp with its trail, where they differ (a problem
 *  updated before the stamp existed, or by the initiative's own
 *  commentary once it is one). Quiet; returns the row as it now stands. */
export async function levelUpdateStamp(i: Initiative, updates: ProblemUpdate[]): Promise<Initiative> {
  if (!i.problem || !i.rowId) return i;
  const latest = updates[0];
  const same = i.problem.updates === updates.length && (i.problem.lastUpdate?.at ?? "") === (latest?.at ?? "");
  if (same) return i;
  const next: Initiative = { ...i, problem: latest ? stampUpdate(i.problem, latest, updates.length) : { ...i.problem, updates: 0, lastUpdate: null } };
  await saveInitiative(next).catch(() => undefined);
  return next;
}

/** Save the list of actions under a problem. The problem is read
 *  afresh first, so two people adding an action at once do not undo
 *  each other, and only the list is replaced. Returns the row as saved. */
export async function saveProblemActions(i: Initiative, change: (refs: ProblemActionRef[]) => ProblemActionRef[]): Promise<Initiative> {
  if (!i.problem) return i;
  const now = (await listProblems().catch(() => [] as Initiative[])).find((x) => x.id === i.id) ?? i;
  if (!now.problem) return i;
  const next: Initiative = { ...now, problem: { ...now.problem, actions: change(now.problem.actions) } };
  await saveInitiative(next);
  return next;
}

// ---- the flag, and assigning down (stage D) ---------------------------------

/** Change a problem from the row as it stands NOW (two people acting on
 *  one problem must not undo each other), with ONE save. `line`, when
 *  given, is written to its updates and stamped as its latest. Returns
 *  the row as saved, or the row unchanged when `change` gives nothing. */
async function changeProblem(i: Initiative, change: (now: Initiative) => Partial<Initiative> | null, line: string, actor: Actor): Promise<Initiative> {
  const now = (await listProblems().catch(() => [] as Initiative[])).find((x) => x.id === i.id) ?? i;
  const patch = change(now);
  if (!patch || !now.problem) return now;
  let next: Initiative = { ...now, ...patch };
  if (line !== "" && next.rowId && next.problem) {
    await appendInitiativeEvent(next, "comment", { high: line, low: "", next: "", support: "" }, actor).catch(() => undefined);
    next = { ...next, problem: stampUpdate(next.problem, { text: line, at: nowIso(), who: actor.who }, next.problem.updates + 1) };
  }
  await saveInitiative(next);
  return next;
}

/** Flag a problem for support, one level up — or onward, when it is
 *  already flagged. The row's own flag is set with it, so the flag is
 *  the initiative's the day the problem is made one. */
export function flagProblem(i: Initiative, note: string, actor: Actor): Promise<Initiative> {
  return changeProblem(
    i,
    (now) => {
      const problem = flaggedUp(now, note, actor, nowIso());
      return problem ? { problem, flag: "flag", flagNote: problem.flag?.note ?? "" } : null;
    },
    (() => {
      const to = nextFlagTarget(i);
      return to ? `\u2691 Flagged to ${orgName(to)}: ${note.trim()}` : "";
    })(),
    actor
  );
}

/** Acknowledge a flag at the level it was flagged to: one tap, no line. */
export function acknowledgeFlag(i: Initiative, org: string, actor: Actor): Promise<Initiative> {
  return changeProblem(i, (now) => (now.problem ? { problem: acknowledged(now.problem, org, actor, nowIso()) } : null), "", actor);
}

/** Clear the flag — by anyone who can use either board. */
export function clearProblemFlag(i: Initiative, actor: Actor): Promise<Initiative> {
  return changeProblem(i, (now) => (now.problem?.flag ? { problem: flagCleared(now.problem), flag: "", flagNote: "" } : null), "\u2691 Flag cleared", actor);
}

/** Assign a problem to an organisation beneath its own. It is theirs at
 *  once: its organisation, its team, its owner (none = "No owner yet").
 *  Any flag is dropped — the level above has acted. */
export function assignProblem(i: Initiative, target: OrgRef, owner: { whoId: string; who: string } | null, note: string, actor: Actor): Promise<Initiative> {
  const from = orgName(problemOrg(i));
  return changeProblem(
    i,
    (now) => {
      const moved = assignedTo(now, target);
      return moved ? { org: moved.org, problem: moved.problem, roles: { ...now.roles, owner: owner ? [owner] : [] }, flag: "", flagNote: "" } : null;
    },
    `Assigned to ${orgName(target)} by ${from}${note.trim() !== "" ? `: ${note.trim()}` : ""}`,
    actor
  );
}

export { nowIso };
