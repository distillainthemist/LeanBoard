// Asking to link an initiative to a priority, and deciding it (issue
// review 2026-12-21, issue 12). The rules are
// improvement/linkRequests.ts (pure); these are the only writers of an
// initiative's `ben_linkrequestsjson`.
//
// Every write here reads the row AS IT STANDS and writes only the
// columns it changes. An initiative is otherwise saved whole from a
// copy in someone's memory, and a request or an approval made by
// another person must not ride on, or be lost to, such a copy.

import { writing } from "./changes";
import { track } from "./inflight";
import { firstWhere, eq } from "./dv";
import { appendInitiativeEvent, LinkRequestsRow } from "./initiatives";
import { Ben_ltkinitiativesService as InitiativesRows } from "../generated/services/Ben_ltkinitiativesService";
import type { Initiative } from "../improvement/initiativeModel";
import { parsePriorityLinks } from "../improvement/initiativeModel";
import { isWaiting, LinkRequest, linksAfterApproval, parseLinkRequests, serializeLinkRequests, withAsk, withDecision, withoutAsk } from "../improvement/linkRequests";
import { nowIso } from "../../../shared/schema/id";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkinitiativesService = placed(InitiativesRows, "initiatives");

type Actor = { whoId: string; who: string };

async function rowOf(initiativeId: string): Promise<LinkRequestsRow> {
  const row = (await firstWhere(Ben_ltkinitiativesService.getAll, eq("ben_initiativeid", initiativeId))) as LinkRequestsRow | null;
  if (row === null) throw new Error("that initiative is no longer there");
  return row;
}

const update = (rowId: string, fields: Record<string, string>): Promise<unknown> =>
  track(
    writing(
      "initiatives",
      Ben_ltkinitiativesService.update(rowId, fields as never).then((r) => {
        if ((r as { success?: boolean }).success === false) throw new Error((r as { error?: { message?: string } }).error?.message ?? "the save was refused");
        return r;
      })
    )
  );

/** Ask to link `i` to each of these priorities. The copy in hand is
 *  brought up to date. Returns the requests now on the initiative. */
export async function askToLink(i: Initiative, priorities: { id: string; statement: string }[], actor: Actor): Promise<LinkRequest[]> {
  if (priorities.length === 0) return i.linkRequests ?? [];
  const row = await rowOf(i.id);
  let list = parseLinkRequests(row.ben_linkrequestsjson ?? "");
  const now = nowIso();
  const asked: { id: string; statement: string }[] = [];
  for (const p of priorities) {
    const next = withAsk(list, p.id, actor, now);
    if (next !== list) asked.push(p);
    list = next;
  }
  if (asked.length > 0) {
    await update(row.ben_ltkinitiativeid, { ben_linkrequestsjson: serializeLinkRequests(list) });
    for (const p of asked) await appendInitiativeEvent({ ...i, rowId: row.ben_ltkinitiativeid }, "edited", { fields: "linked priorities", asked: p.statement.slice(0, 200) }, actor).catch(() => undefined);
  }
  if (list.length > 0) i.linkRequests = list;
  return list;
}

/** Take a waiting request back. */
export async function withdrawAsk(i: Initiative, priorityId: string): Promise<LinkRequest[]> {
  const row = await rowOf(i.id);
  const was = parseLinkRequests(row.ben_linkrequestsjson ?? "");
  const list = withoutAsk(was, priorityId);
  if (list.length !== was.length) await update(row.ben_ltkinitiativeid, { ben_linkrequestsjson: serializeLinkRequests(list) });
  if (list.length > 0) i.linkRequests = list;
  else delete i.linkRequests;
  return list;
}

/** Approve or decline the request waiting on `priority`. Approved: the
 *  link is added in the same write. `done: false`: nothing waited (a
 *  colleague decided it first), and nothing was written. */
export async function decideLink(initiativeId: string, priority: { id: string; statement: string }, approved: boolean, actor: Actor, reason = ""): Promise<{ done: boolean; requests: LinkRequest[] }> {
  const row = await rowOf(initiativeId);
  const was = parseLinkRequests(row.ben_linkrequestsjson ?? "");
  if (!isWaiting(was, priority.id)) return { done: false, requests: was };
  const requests = withDecision(was, priority.id, approved, actor, nowIso(), reason);
  const fields: Record<string, string> = { ben_linkrequestsjson: serializeLinkRequests(requests) };
  if (approved) fields.ben_prioritiesjson = JSON.stringify(linksAfterApproval(parsePriorityLinks(row.ben_prioritiesjson ?? ""), priority.id));
  await update(row.ben_ltkinitiativeid, fields);
  await appendInitiativeEvent(
    { rowId: row.ben_ltkinitiativeid, title: row.ben_name ?? "" } as Initiative,
    "edited",
    { fields: "linked priorities", ...(approved ? { linked: priority.statement.slice(0, 200), approved: true } : { declined: priority.statement.slice(0, 200), ...(reason.trim() !== "" ? { reason: reason.trim().slice(0, 300) } : {}) }) },
    actor
  ).catch(() => undefined);
  return { done: true, requests };
}
