// A priority proposed at another organisation BECAUSE an initiative is
// shown there (issue review 2026-12-13, report 4). Pure rules; the reads
// and writes are in store/initiativeProposals.ts.
//
// An initiative names other organisations ("Other organisations" in its
// details): it is listed in their Improvement tab. On their PRIORITIES
// page it showed only if they already held a version of a priority it
// was linked to — so work two sites share appeared in one site's
// priorities and not the other's. Now, when an organisation is NEWLY
// ADDED to an initiative, the initiative's PRIMARY priority is proposed
// there, by the same waiting record a pull makes, for that
// organisation's owner to accept, customise, hold or decline.
//
// Deliberately narrow (Ben, 2026-12-14):
//   - newly added organisations only: an edit of something else never
//     raises a proposal for links made long before
//   - the primary priority only
//   - nothing where the organisation already holds it, has its own
//     version, has it waiting, IS the priority's organisation, sits
//     ABOVE it (it already sees it rolled up), or is in another company
//   - a decline changes nothing on the initiative; only taking the
//     organisation off and adding it back raises it again
// "Driven by this initiative" is DERIVED each time from the initiative's
// own record — nothing is stored for it.

import { isDescendant, isPulledProposal, orgKey, OrgRef, orgRef, ownVersions, Priority, PriorityAssignment, sameOrg } from "./model";
import { orgWithin } from "./orgPart";

export interface OrgLike {
  company: string;
  site: string;
  department: string;
  area: string;
}
export interface InitiativeLike {
  id: string;
  title: string;
  org: OrgLike;
  alsoOrgs?: OrgLike[];
  priorities: { priorityId: string; primary: boolean }[];
  status?: string;
  boardId?: string;
}

export const refOf = (o: OrgLike): OrgRef => orgRef(o.company, o.site, o.department, o.area);
const keyOf = (o: OrgLike): string => orgKey(refOf(o));

/** The priority an initiative exists to serve: its primary link. */
export function primaryIdOf(i: Pick<InitiativeLike, "priorities">): string {
  return i.priorities.find((l) => l.primary)?.priorityId ?? "";
}

/** The organisations in `after` that `before` did not name. */
export function orgsAdded(before: OrgLike[], after: OrgLike[]): OrgLike[] {
  const had = new Set(before.map(keyOf));
  const seen = new Set<string>();
  return after.filter((o) => {
    const k = keyOf(o);
    if (had.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Should `p` be proposed at `org` when an initiative under it is newly
 *  shown there? */
export function proposalNeeded(org: OrgRef, p: Priority | null | undefined, priorities: Priority[], assignments: PriorityAssignment[]): boolean {
  if (!p || p.status !== "active") return false;
  if (org.company !== p.org.company) return false; // a cascade stays in its company
  if (sameOrg(org, p.org)) return false; // the priority's own organisation
  if (isDescendant(p.org, org)) return false; // above it: it already sees it rolled up
  const a = assignments.find((x) => x.priorityId === p.id && orgKey(x.org) === orgKey(org));
  // waiting, on hold, accepted or completed there: nothing to raise. A
  // decline is the one answer a deliberate re-add may ask again.
  if (a && a.status !== "rejected") return false;
  if (ownVersions(p.id, org, priorities).length > 0) return false; // its own version
  return true;
}

/** The initiatives that DRIVE `priorityId` at `org`: it is their primary
 *  priority, they name `org` (or something within it) among their other
 *  organisations, and they are not filed there themselves. */
export function driversOf<I extends InitiativeLike>(priorityId: string, org: OrgRef, initiatives: I[]): I[] {
  return initiatives.filter(
    (i) => primaryIdOf(i) === priorityId && !orgWithin(refOf(i.org), org) && (i.alsoOrgs ?? []).some((o) => orgWithin(refOf(o), org))
  );
}

/** The waiting card's words: who it is for, and who raised it. */
export function drivenWords(drivers: { title: string }[], by: string): string {
  if (drivers.length === 0) return "";
  const first = `“${drivers[0].title}”`;
  const what = drivers.length === 1 ? `the initiative ${first}` : `${first} and ${drivers.length - 1} more`;
  return `for ${what}${by !== "" ? ` · by ${by}` : ""}`;
}

/** One proposal that an edit of an initiative leaves with nothing
 *  driving it: (priority, organisation). */
export interface Withdrawal {
  priorityId: string;
  org: OrgRef;
}

/**
 * What an edit of an initiative WITHDRAWS: a proposal still waiting,
 * raised by this road (it names who raised it), at an organisation the
 * initiative no longer names — or for a priority that is no longer its
 * primary — provided no other initiative still drives it there.
 * `others`: every OTHER initiative, as it stands.
 */
export function withdrawals(before: InitiativeLike, after: InitiativeLike, others: InitiativeLike[], assignments: PriorityAssignment[]): Withdrawal[] {
  const was = primaryIdOf(before);
  if (was === "") return [];
  const primaryChanged = primaryIdOf(after) !== was;
  const stillNamed = new Set((after.alsoOrgs ?? []).map(keyOf));
  const out: Withdrawal[] = [];
  for (const o of before.alsoOrgs ?? []) {
    if (!primaryChanged && stillNamed.has(keyOf(o))) continue;
    const org = refOf(o);
    const a = assignments.find((x) => x.priorityId === was && orgKey(x.org) === orgKey(org));
    if (!a || a.status !== "proposed" || !isPulledProposal(a)) continue; // answered, or not this road's
    if (driversOf(was, org, others).length > 0) continue; // another initiative still drives it
    out.push({ priorityId: was, org });
  }
  return out;
}

/** The "Other" strip: active initiatives listed at `page` (filed there or
 *  naming it) that sit under NO priority the page shows. `shown` = the
 *  ids of the page's priorities and everything counted under them. */
export function otherInitiatives<I extends InitiativeLike>(page: OrgRef, initiatives: I[], shown: Set<string>): I[] {
  return initiatives.filter(
    (i) => (i.status ?? "active") === "active" && [i.org, ...(i.alsoOrgs ?? [])].some((o) => orgWithin(refOf(o), page)) && !i.priorities.some((l) => shown.has(l.priorityId))
  );
}
