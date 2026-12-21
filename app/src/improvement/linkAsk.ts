// The requester's side of asking to link (issue review 2026-12-21,
// issue 12): once an initiative is saved, make the requests its form
// holds and take back the ones it dropped, then offer to tell those who
// decide. Used by Edit details and by a new initiative alike. The rules
// are linkRequests.ts; the writes are store/linkRequests.ts.

import type { Initiative } from "./initiativeModel";
import { waitingRequests } from "./linkRequests";
import type { RosterPerson } from "../store/mappers";

/** A request as the form holds it: a chip. */
export interface AskDraft {
  priorityId: string;
  label: string;
}

/** The requests an initiative has waiting, as the form's chips. */
export function asksOf(i: Pick<Initiative, "linkRequests">): AskDraft[] {
  return waitingRequests(i.linkRequests ?? []).map((r) => ({ priorityId: r.priorityId, label: r.priorityId }));
}

/** What a save must do to the requests: ask for these, take these back. */
export function asksDiff(waiting: string[], wanted: string[]): { ask: string[]; withdraw: string[] } {
  const have = new Set(waiting);
  const want = new Set(wanted);
  return { ask: [...want].filter((id) => !have.has(id)), withdraw: [...have].filter((id) => !want.has(id)) };
}

/** Bring a saved initiative's requests in line with its form, and offer
 *  the message. Never throws: the initiative is saved already, and a
 *  request that failed is said, not lost in an error. Returns what to
 *  tell the person ("" = nothing). */
export async function settleAsks(i: Initiative, wanted: AskDraft[], actor: { whoId: string; who: string }, roster: RosterPerson[], period: string): Promise<string> {
  const { ask, withdraw } = asksDiff(waitingRequests(i.linkRequests ?? []).map((r) => r.priorityId), wanted.map((w) => w.priorityId));
  if (ask.length === 0 && withdraw.length === 0) return "";
  try {
    const [{ askToLink, withdrawAsk }, { loadCascade }, { orgOwnersMap }, { deciderOf }] = await Promise.all([import("../store/linkRequests"), import("../store/priorities"), import("../store/config"), import("../store/initiativeProposals")]);
    for (const id of withdraw) await withdrawAsk(i, id);
    if (ask.length === 0) return "";
    const [data, owners] = await Promise.all([loadCascade(""), orgOwnersMap().catch(() => ({}))]);
    const asked = ask.flatMap((id) => {
      const p = data.priorities.find((x) => x.id === id);
      return p && p.status === "active" ? [p] : [];
    });
    if (asked.length === 0) return "The priority asked for is no longer open.";
    await askToLink(i, asked.map((p) => ({ id: p.id, statement: p.statement })), actor);
    // those who decide hear, if the requester chooses: offered, never sent
    const first = asked[0];
    const to = [...new Set(asked.map((p) => deciderOf(p.org, owners).whoId).filter((id) => id !== ""))];
    if (to.length > 0) {
      const { offerStepMessage } = await import("../priorities/stepMessage");
      offerStepMessage({ step: "link-asked", statement: asked.length === 1 ? first.statement : `${first.statement} (and ${asked.length - 1} more)`, initiative: i.title, org: first.org, to, linkOrg: first.org, period }, actor, roster);
    }
    return "";
  } catch (e) {
    return `The request to link was not made: ${e instanceof Error ? e.message : String(e)}`;
  }
}
