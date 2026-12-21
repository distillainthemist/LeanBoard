// A priority proposed at another organisation because an initiative is
// shown there (issue review 2026-12-13, report 4) — the reads and the
// writes. The rules are pure, in priorities/initiativeProposals.ts.
// Loaded on demand by the two places an initiative is saved (New
// initiative, Edit details): neither carries the cascade otherwise.

import { orgOwnersMap } from "./config";
import { appendEvent, CascadeData, deleteAssignment, loadCascade, saveAssignment } from "./priorities";
import { viewerForRules } from "./linkRule";
import { canApproveAt, governingOrg, orgKey, orgName, orgParent, OrgOwnersMap, OrgRef, Priority } from "../priorities/model";
import { InitiativeLike, OrgLike, orgsAdded, primaryIdOf, proposalNeeded, refOf, withdrawals } from "../priorities/initiativeProposals";

export interface ProposalPlan {
  org: OrgRef;
  priority: Priority;
  /** The person saving may accept there: it is accepted at once. */
  approves: boolean;
  /** Who decides, by name ("" = nobody is named as that org's owner). */
  decider: string;
  /** …and their id, for the message offered once it is raised. */
  deciderId: string;
}

/** The first owner named at the org or above it — who a proposal waits on. */
export function deciderOf(org: OrgRef, owners: OrgOwnersMap): { whoId: string; who: string } {
  let node: OrgRef | null = governingOrg(org);
  while (node) {
    const named = (owners[orgKey(node)] ?? []).find((o) => o.who !== "");
    if (named) return { whoId: named.whoId, who: named.who };
    node = orgParent(node);
  }
  return { whoId: "", who: "" };
}

let loaded: CascadeData | null = null;

/** What saving would propose: one plan per NEWLY ADDED organisation that
 *  needs the initiative's primary priority. A failed read plans nothing —
 *  the initiative's own save is never held up by this. */
export async function planProposals(before: OrgLike[], after: Pick<InitiativeLike, "alsoOrgs" | "priorities">): Promise<ProposalPlan[]> {
  const added = orgsAdded(before, after.alsoOrgs ?? []);
  const primary = primaryIdOf(after);
  if (added.length === 0 || primary === "") return [];
  try {
    const [data, owners, viewer] = await Promise.all([loadCascade(""), orgOwnersMap().catch(() => ({}) as OrgOwnersMap), viewerForRules()]);
    loaded = data;
    const p = data.priorities.find((x) => x.id === primary) ?? null;
    if (!p) return [];
    return added
      .map(refOf)
      .filter((org) => proposalNeeded(org, p, data.priorities, data.assignments))
      .map((org) => {
        const d = deciderOf(org, owners);
        return { org, priority: p, approves: canApproveAt(viewer, org, owners), decider: d.who, deciderId: d.whoId };
      });
  } catch {
    return [];
  }
}

/** The question the save asks, before anything is written. */
export function proposalQuestion(plans: ProposalPlan[]): { title: string; note: string; confirmLabel: string } {
  const p = plans[0].priority;
  const statement = `“${p.statement.length > 90 ? p.statement.slice(0, 89) + "…" : p.statement}”`;
  const names = plans.map((x) => orgName(x.org));
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const waiting = plans.filter((x) => !x.approves);
  const mine = plans.filter((x) => x.approves);
  const parts: string[] = [];
  if (waiting.length > 0) {
    const who = [...new Set(waiting.map((x) => (x.decider !== "" ? x.decider : `${orgName(x.org)}’s owner`)))];
    parts.push(`Saving proposes it to ${waiting.map((x) => orgName(x.org)).join(", ")}, for ${who.join(", ")} to decide.`);
  }
  if (mine.length > 0) parts.push(`You manage ${mine.map((x) => orgName(x.org)).join(", ")}, so it is accepted there at once.`);
  return {
    title: `${list} ${names.length === 1 ? "does" : "do"} not hold this initiative’s priority`,
    note: `${statement}. ${parts.join(" ")}`,
    confirmLabel: "Save",
  };
}

/** Raise what was planned, after the initiative has been saved. Returns
 *  the organisations a proposal now WAITS at (for the message offer). */
export async function raiseProposals(plans: ProposalPlan[], initiativeTitle: string, actor: { whoId: string; who: string }): Promise<ProposalPlan[]> {
  const data = loaded ?? (await loadCascade(""));
  const waiting: ProposalPlan[] = [];
  for (const plan of plans) {
    const prior = data.assignments.find((x) => x.priorityId === plan.priority.id && orgKey(x.org) === orgKey(plan.org)) ?? null;
    await saveAssignment(
      {
        id: prior?.id ?? "",
        priorityId: plan.priority.id,
        org: { ...plan.org },
        status: plan.approves ? "accepted" : "proposed",
        reason: "",
        decidedById: actor.whoId,
        decidedByName: actor.who,
        decidedAt: new Date().toISOString(),
        childPriorityId: "",
      },
      data
    );
    await appendEvent(plan.priority, plan.approves ? "pulled" : "proposed", { org: orgName(plan.org), pulled: "yes", initiative: initiativeTitle }, actor).catch(() => undefined);
    if (!plan.approves) waiting.push(plan);
  }
  loaded = null;
  return waiting;
}

/** Withdraw the proposals an edit leaves with nothing driving them.
 *  Returns how many went. Never throws: the edit itself has been saved. */
export async function withdrawProposals(before: InitiativeLike, after: InitiativeLike, others: InitiativeLike[], actor: { whoId: string; who: string }): Promise<number> {
  try {
    if (primaryIdOf(before) === "" || (before.alsoOrgs ?? []).length === 0) return 0;
    const data = await loadCascade("");
    let gone = 0;
    for (const w of withdrawals(before, after, others, data.assignments)) {
      const a = data.assignments.find((x) => x.priorityId === w.priorityId && orgKey(x.org) === orgKey(w.org));
      const p = data.priorities.find((x) => x.id === w.priorityId);
      if (!a || a.id === "") continue;
      await deleteAssignment(a.id);
      if (p) await appendEvent(p, "takenback", { org: orgName(w.org), outcome: "withdraw", initiative: after.title }, actor).catch(() => undefined);
      gone++;
    }
    return gone;
  } catch {
    return 0;
  }
}
