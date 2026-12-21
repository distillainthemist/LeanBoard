// Asking to link an initiative to a priority (issue review 2026-12-21,
// issue 12). PURE.
//
// A link is allowed only to a priority at an organisation the person
// manages (`canLinkInitiative`, 2026-11-06). Until now anyone else was
// simply refused, so their initiative stayed unlinked. Now they ASK:
// the request waits on the initiative, apart from its links, and those
// who manage the priority's organisation approve or decline it.
//
// The requests are their own column (`ben_linkrequestsjson`), never
// inside the links: a build that does not know them would read a
// request as a link and save it as one.

import type { PriorityLink } from "./initiativeModel";

export interface LinkRequest {
  priorityId: string;
  /** Who asked, and when (ISO). */
  by: string;
  byName: string;
  at: string;
  /** Absent while it waits. */
  decided?: { by: string; byName: string; at: string; approved: boolean; reason?: string };
}

/** What a waiting request is called wherever it shows. */
export const WAITING_WORDS = "Waiting for approval";

/** How many DECIDED requests an initiative keeps as its record; every
 *  waiting one is kept. The column holds 4,000 characters. */
export const DECIDED_KEPT = 10;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

export function parseLinkRequests(raw: unknown): LinkRequest[] {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v || "[]");
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  const out: LinkRequest[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const priorityId = str(o.priorityId);
    if (priorityId === "") continue;
    const d = o.decided && typeof o.decided === "object" ? (o.decided as Record<string, unknown>) : null;
    out.push({
      priorityId,
      by: str(o.by),
      byName: str(o.byName),
      at: str(o.at),
      ...(d ? { decided: { by: str(d.by), byName: str(d.byName), at: str(d.at), approved: d.approved === true, ...(str(d.reason) !== "" ? { reason: str(d.reason) } : {}) } } : {}),
    });
  }
  return out;
}

/** The column as written: every waiting request, and the newest decided
 *  ones. "" when there is nothing. */
export function serializeLinkRequests(list: LinkRequest[]): string {
  const waiting = list.filter((r) => r.decided === undefined);
  const decided = list
    .filter((r) => r.decided !== undefined)
    .sort((a, b) => ((a.decided?.at ?? "") < (b.decided?.at ?? "") ? 1 : -1))
    .slice(0, DECIDED_KEPT);
  const kept = [...waiting, ...decided];
  return kept.length > 0 ? JSON.stringify(kept) : "";
}

export const waitingRequests = (list: LinkRequest[]): LinkRequest[] => list.filter((r) => r.decided === undefined);

export const isWaiting = (list: LinkRequest[], priorityId: string): boolean => list.some((r) => r.priorityId === priorityId && r.decided === undefined);

/** Ask for a link. One already waiting is left as it is; one declined
 *  before may be asked again, as a new request. */
export function withAsk(list: LinkRequest[], priorityId: string, by: { whoId: string; who: string }, now: string): LinkRequest[] {
  if (priorityId === "" || isWaiting(list, priorityId)) return list;
  return [...list, { priorityId, by: by.whoId, byName: by.who, at: now }];
}

/** Take a waiting request back (the requester changed their mind). */
export function withoutAsk(list: LinkRequest[], priorityId: string): LinkRequest[] {
  return list.filter((r) => !(r.priorityId === priorityId && r.decided === undefined));
}

/** Decide the WAITING request for a priority. The same list when none
 *  waits (someone else decided it first). */
export function withDecision(list: LinkRequest[], priorityId: string, approved: boolean, by: { whoId: string; who: string }, now: string, reason = ""): LinkRequest[] {
  if (!isWaiting(list, priorityId)) return list;
  return list.map((r) =>
    r.priorityId === priorityId && r.decided === undefined ? { ...r, decided: { by: by.whoId, byName: by.who, at: now, approved, ...(reason.trim() !== "" ? { reason: reason.trim().slice(0, 300) } : {}) } } : r
  );
}

/** The links once a request is approved: the priority added, as the
 *  primary where the initiative had none. */
export function linksAfterApproval(links: PriorityLink[], priorityId: string): PriorityLink[] {
  if (links.some((l) => l.priorityId === priorityId)) return links;
  return [...links, { priorityId, primary: links.length === 0 }];
}

/** The links a SAVE must write, given the row as it stands now.
 *
 *  An initiative is saved whole from a copy in someone's memory. A copy
 *  read before an approval does not have the approved link, and saving
 *  it would silently take the link off again. So: a link that an
 *  approval added, that the stored row holds, and that the saving copy
 *  lacks, is KEPT where the saving copy does not know of that approval.
 *  A copy that knows the approval and has no link is a deliberate
 *  unlink, and stands. */
export function linksToSave(existing: { links: PriorityLink[]; requests: LinkRequest[] }, saving: { links: PriorityLink[]; requests: LinkRequest[] }): PriorityLink[] {
  const knows = (r: LinkRequest): boolean => saving.requests.some((x) => x.priorityId === r.priorityId && x.at === r.at && x.decided !== undefined);
  let links = saving.links;
  for (const r of existing.requests) {
    if (r.decided?.approved !== true) continue;
    if (!existing.links.some((l) => l.priorityId === r.priorityId)) continue; // unlinked since, by someone who knew
    if (links.some((l) => l.priorityId === r.priorityId)) continue;
    if (knows(r)) continue;
    links = [...links, { priorityId: r.priorityId, primary: links.length === 0 }];
  }
  return links;
}

/** The priorities a person may ASK for: active, not linked, not already
 *  waiting, and not ones they may link outright. */
export function askCandidates<P extends { id: string; status: string }>(all: P[], linked: string[], requests: LinkRequest[], mayLink: (p: P) => boolean): P[] {
  const have = new Set(linked);
  return all.filter((p) => p.status === "active" && !have.has(p.id) && !isWaiting(requests, p.id) && !mayLink(p));
}

/** Every request waiting on these priorities, with its initiative. */
export function requestsWaitingOn<I extends { id: string; title: string; linkRequests?: LinkRequest[] }>(priorityIds: Set<string>, initiatives: I[]): { initiative: I; request: LinkRequest }[] {
  const out: { initiative: I; request: LinkRequest }[] = [];
  for (const i of initiatives) for (const r of waitingRequests(i.linkRequests ?? [])) if (priorityIds.has(r.priorityId)) out.push({ initiative: i, request: r });
  return out.sort((a, b) => (a.request.at < b.request.at ? -1 : 1));
}

/** "2 initiatives ask to link" for a tally. */
export function waitingWords(n: number): string {
  return n === 1 ? "1 initiative asks to link" : `${n} initiatives ask to link`;
}
