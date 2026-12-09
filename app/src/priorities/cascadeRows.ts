// The Cascade tab's ONE list (issue review 2026-12-08, observed item O7:
// the tab showed the same orgs twice — a list of ticks saying who a
// priority was sent to, and a list of symbols saying what they answered
// — and offered two ways to re-send). Every org the priority can be, or
// has been, cascaded to is one row: whether it is with that org, and
// what the org made of it, in words. Pure; the tab is lifecycle.ts.

import { holdsAsWritten, isPulledProposal, orgKey, OrgRef, ownVersions, Priority, PriorityAssignment } from "./model";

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
  /** The org's OWN priorities made from it — an org may have several
   *  (report 15), each a line in its row. Read from the priorities
   *  themselves, never from the record's one named child. */
  children: { id: string; statement: string }[];
  /** It holds the priority as written: the parent's own row is on its matrix. */
  asWritten: boolean;
  /** It is WITH the org: sent and not turned away (ticked). */
  sent: boolean;
  /** May be ticked to send: never sent, or on hold / declined (a re-send). */
  sendable: boolean;
  /** May be UNTICKED, to take the cascade back (report 8): it is with
   *  the org, and the org has not completed it. */
  takeable: boolean;
}

/** What taking a cascade back does at an org (report 8) — it cuts the
 *  link and removes nothing:
 *    withdraw  the org had not answered: the request goes
 *    release   the org has its own version(s): each stays the org's own,
 *              with no parent
 *    copy      the org holds it as written: it gets a priority of its
 *              own, and its initiatives and actions on it move there
 *              (any version of its own is released as well) */
export type TakeBackOutcome = "withdraw" | "release" | "copy";
export function takeBackOutcome(r: Pick<CascadeRow, "status" | "asWritten" | "children">): TakeBackOutcome {
  if (r.status === "pending" || r.status === "proposed") return "withdraw";
  return r.asWritten ? "copy" : "release";
}

/** The confirmation's line for one org: what follows there. */
export function takeBackWords(org: string, r: Pick<CascadeRow, "status" | "asWritten" | "children">, moved: { initiatives: number; actions: number }): string {
  const n = r.children.length;
  const own = `${n === 1 ? "its own priority stays" : `its ${n} own priorities stay`}, with no parent`;
  switch (takeBackOutcome(r)) {
    case "withdraw":
      return `${org}: the request is withdrawn.`;
    case "release":
      return `${org}: ${own}.`;
    case "copy": {
      const bits = [moved.initiatives > 0 ? `${moved.initiatives} initiative${moved.initiatives === 1 ? "" : "s"}` : "", moved.actions > 0 ? `${moved.actions} action${moved.actions === 1 ? "" : "s"}` : ""].filter((x) => x !== "");
      const one = moved.initiatives + moved.actions === 1;
      return `${org}: it gets a priority of its own with the same wording${bits.length > 0 ? `, and its ${bits.join(" and ")} ${one ? "moves" : "move"} to it` : ""}.${n > 0 ? ` ${own[0].toUpperCase()}${own.slice(1)}.` : ""}`;
    }
  }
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

/** What an org made of the priority, from its record (none = never
 *  sent). `versions`: how many priorities of its own it has made from
 *  it; `asWritten`: whether it holds the parent's own row. An org with
 *  its own version and no record at all still reads Customised (the
 *  record was once lost when one of several children was unlinked). */
export function cascadeStatusOf(a: Pick<PriorityAssignment, "status" | "decidedById"> | undefined, versions = 0, asWritten = versions === 0): CascadeStatus {
  if (!a) return versions > 0 ? "customised" : "none";
  if (a.status === "accepted") return versions > 0 && !asWritten ? "customised" : "accepted";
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
 * `assignments`: this priority's own. `priorityId` and `all`: the
 * priority and every priority, so each org's own versions are read from
 * the versions themselves. `straight`: does the org still have work
 * linked straight to it (Q9)?
 */
export function cascadeRows(
  targets: { org: OrgRef; ownerName: string; kind: "child" | "peer" }[],
  assignments: PriorityAssignment[],
  ownerNameFor: (org: OrgRef) => string,
  priorityId = "",
  all: Pick<Priority, "id" | "statement" | "org" | "parentId" | "status" | "statusReason">[] = [],
  straight: (org: OrgRef) => boolean = () => false
): CascadeRow[] {
  const byOrg = new Map(assignments.map((a) => [orgKey(a.org), a]));
  const row = (org: OrgRef, group: CascadeGroup, ownerName: string): CascadeRow => {
    const a = byOrg.get(orgKey(org));
    const children = ownVersions(priorityId, org, all).map((x) => ({ id: x.id, statement: x.statement }));
    const asWritten = a !== undefined && holdsAsWritten({ ...a, priorityId: priorityId !== "" ? priorityId : a.priorityId }, all, straight(org));
    const status = cascadeStatusOf(a, children.length, asWritten);
    const turnedAway = status === "onhold" || status === "declined";
    const sent = status !== "none" && !turnedAway;
    return {
      org,
      group,
      ownerName,
      status,
      reason: turnedAway ? (a?.reason ?? "") : "",
      by: status === "proposed" ? (a?.decidedByName ?? "") : "",
      children,
      asWritten,
      sent,
      // an org further down pulled it: nothing is sent there from here
      sendable: group !== "pulled" && (status === "none" || turnedAway),
      takeable: sent && status !== "completed",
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
  // an org that has its own version and no record of the parent at all
  // (lost before report 15 was mended): it is listed all the same
  for (const x of all) {
    if (priorityId === "" || x.parentId !== priorityId || seen.has(orgKey(x.org))) continue;
    if (ownVersions(priorityId, x.org, all).length === 0) continue;
    seen.add(orgKey(x.org));
    out.push(row(x.org, "pulled", ownerNameFor(x.org)));
  }
  return out;
}

/** The rows a person who cannot send sees: the orgs that hold it or
 *  answered it — never the ones it was simply not sent to. */
export function cascadeRowsToRead(rows: CascadeRow[]): CascadeRow[] {
  return rows.filter((r) => r.status !== "none");
}
