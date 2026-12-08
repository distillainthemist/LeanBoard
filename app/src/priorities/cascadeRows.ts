// The Cascade tab's ONE list (issue review 2026-12-08, observed item O7:
// the tab showed the same orgs twice — a list of ticks saying who a
// priority was sent to, and a list of symbols saying what they answered
// — and offered two ways to re-send). Every org the priority can be, or
// has been, cascaded to is one row: whether it is with that org, and
// what the org made of it, in words. Pure; the tab is lifecycle.ts.

import { isPulledProposal, orgKey, OrgRef, PriorityAssignment } from "./model";

export type CascadeGroup = "child" | "peer" | "pulled";
export type CascadeStatus = "none" | "pending" | "proposed" | "accepted" | "customised" | "onhold" | "declined" | "completed";

export interface CascadeRow {
  org: OrgRef;
  /** A child org, a peer — or an org further down that PULLED it. */
  group: CascadeGroup;
  ownerName: string;
  status: CascadeStatus;
  /** Why it was put on hold or declined. */
  reason: string;
  /** Who proposed the pull, for a "proposed" row. */
  by: string;
  /** The org's own customised priority made from it ("" = none). */
  childId: string;
  /** It is WITH the org: sent and not turned away (ticked). */
  sent: boolean;
  /** May be ticked to send: never sent, or on hold / declined (a re-send). */
  sendable: boolean;
}

/** The status in words, as the row says it. */
export const CASCADE_STATUS_WORDS: Record<CascadeStatus, string> = {
  none: "Not sent",
  pending: "Pending",
  proposed: "Proposed",
  accepted: "Accepted",
  customised: "Customised",
  onhold: "On hold",
  declined: "Declined",
  completed: "Completed",
};

/** What an org made of the priority, from its assignment (none = never sent). */
export function cascadeStatusOf(a: Pick<PriorityAssignment, "status" | "childPriorityId" | "decidedById"> | undefined): CascadeStatus {
  if (!a) return "none";
  if (a.status === "accepted") return a.childPriorityId !== "" ? "customised" : "accepted";
  if (a.status === "onhold") return "onhold";
  if (a.status === "rejected") return "declined";
  if (a.status === "completed") return "completed";
  // waiting: sent from above, or pulled from below by someone who may not approve
  return isPulledProposal(a) ? "proposed" : "pending";
}

/**
 * The rows, in order: the child orgs, the peers, then any org that holds
 * the priority without being either (a pull from further down — the old
 * status list showed these and the list of ticks never did).
 * `targets`: the orgs it can be sent to from here, with their owners.
 * `assignments`: this priority's own.
 */
export function cascadeRows(
  targets: { org: OrgRef; ownerName: string; kind: "child" | "peer" }[],
  assignments: PriorityAssignment[],
  ownerNameFor: (org: OrgRef) => string
): CascadeRow[] {
  const byOrg = new Map(assignments.map((a) => [orgKey(a.org), a]));
  const row = (org: OrgRef, group: CascadeGroup, ownerName: string): CascadeRow => {
    const a = byOrg.get(orgKey(org));
    const status = cascadeStatusOf(a);
    const turnedAway = status === "onhold" || status === "declined";
    return {
      org,
      group,
      ownerName,
      status,
      reason: turnedAway ? (a?.reason ?? "") : "",
      by: status === "proposed" ? (a?.decidedByName ?? "") : "",
      childId: a?.childPriorityId ?? "",
      sent: status !== "none" && !turnedAway,
      // an org further down pulled it: nothing is sent there from here
      sendable: group !== "pulled" && (status === "none" || turnedAway),
    };
  };
  const out: CascadeRow[] = [];
  const seen = new Set<string>();
  for (const kind of ["child", "peer"] as const) {
    for (const t of targets.filter((x) => x.kind === kind)) {
      if (seen.has(orgKey(t.org))) continue;
      seen.add(orgKey(t.org));
      out.push(row(t.org, kind, t.ownerName));
    }
  }
  for (const a of assignments) {
    if (seen.has(orgKey(a.org))) continue;
    seen.add(orgKey(a.org));
    out.push(row(a.org, "pulled", ownerNameFor(a.org)));
  }
  return out;
}

/** The rows a person who cannot send sees: the orgs that hold it or
 *  answered it — never the ones it was simply not sent to. */
export function cascadeRowsToRead(rows: CascadeRow[]): CascadeRow[] {
  return rows.filter((r) => r.status !== "none");
}
