// The approver's side of asking to link (issue review 2026-12-21, issue
// 12): the cards that show a request waiting on a priority, in the
// decision zone and on the priority's Initiatives tab, and the one road
// both take to approve or decline it. The rules are
// improvement/linkRequests.ts; the writes are store/linkRequests.ts.

import { el } from "../../../shared/ui/dom";
import type { RosterPerson } from "../store/mappers";
import type { Initiative } from "../improvement/initiativeModel";
import { LinkRequest, requestsWaitingOn } from "../improvement/linkRequests";
import { promptText } from "../prompts";
import { helpName } from "../help/help";
import { OrgRef, Priority } from "./model";

export interface LinkAskCtx {
  /** Every initiative, as the screen holds them. */
  initiatives: () => Initiative[];
  /** The right to create a priority at an org is the right to decide
   *  what links to one there (`canManageOrg`). */
  canManage: (org: OrgRef) => boolean;
  /** An initiative the viewer may not read (confidential): its title is
   *  not shown. */
  hidden: (i: Initiative) => boolean;
  actor: () => { whoId: string; who: string };
  roster: RosterPerson[];
  period: string;
  /** A decision was written: read the initiatives again and repaint. */
  changed: () => Promise<void>;
}

export interface LinkAsk {
  initiative: Initiative;
  request: LinkRequest;
  priority: Priority;
}

/** The requests this viewer may decide, on these priorities. */
export function linkAsksFor(ctx: LinkAskCtx, priorities: Priority[]): LinkAsk[] {
  const mine = priorities.filter((p) => ctx.canManage(p.org));
  if (mine.length === 0) return [];
  const byId = new Map(mine.map((p) => [p.id, p]));
  return requestsWaitingOn(new Set(byId.keys()), ctx.initiatives()).flatMap(({ initiative, request }) => {
    const priority = byId.get(request.priorityId);
    return priority ? [{ initiative, request, priority }] : [];
  });
}

const short = (s: string, n = 60): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

async function decide(ctx: LinkAskCtx, ask: LinkAsk, approved: boolean, say: (text: string) => void): Promise<void> {
  let reason = "";
  if (!approved) {
    const typed = await promptText({ title: "Decline the link?", note: `“${short(ask.initiative.title, 80)}” will not be linked to this priority. The person who asked sees your reason.`, placeholder: "Why not", confirmLabel: "Decline", multiline: true });
    if (typed === null) return;
    reason = typed.trim();
  }
  say(approved ? "Approving…" : "Declining…");
  const p = { id: ask.priority.id, statement: ask.priority.statement };
  try {
    const { decideLink } = await import("../store/linkRequests");
    const r = await decideLink(ask.initiative.id, p, approved, ctx.actor(), reason);
    if (!r.done) say("Someone else has already answered this.");
  } catch (e) {
    say(`Not saved: ${e instanceof Error ? e.message : String(e)}`);
    return;
  }
  await ctx.changed();
  // the person who asked hears, if the approver chooses: offered, never sent
  const { offerStepMessage } = await import("./stepMessage");
  offerStepMessage({ step: approved ? "link-approved" : "link-declined", statement: ask.priority.statement, initiative: ask.initiative.title, org: ask.priority.org, reason, to: [ask.request.by], linkOrg: ask.priority.org, period: ctx.period }, ctx.actor(), ctx.roster);
}

/** One request as a card: what asks, of which priority, who asked, and
 *  the two answers. `open`: a press on the card itself (the zone opens
 *  the priority). */
export function linkAskCard(ctx: LinkAskCtx, ask: LinkAsk, open?: () => void): HTMLElement {
  const card = helpName("pri.matrix.linkask", el("div", "app-cp-card app-cp-card-proposed app-cp-card-linkask"));
  const title = ctx.hidden(ask.initiative) ? "A confidential initiative" : ask.initiative.title;
  card.appendChild(el("div", "app-cp-statement", title));
  const who = ask.request.byName !== "" ? ask.request.byName : "Someone";
  card.appendChild(el("div", "app-cp-proposedmeta", `${who} asks to link it to “${short(ask.priority.statement)}”`));
  const foot = el("div", "app-cp-plannedoutfoot");
  const line = el("span", "app-cp-proposedmeta");
  const yes = helpName("pri.matrix.linkask.approve", el("button", "app-btn app-btn-primary app-cp-plannedoutbtn", "Approve")) as HTMLButtonElement;
  const no = helpName("pri.matrix.linkask.decline", el("button", "app-btn app-cp-plannedoutbtn", "Decline")) as HTMLButtonElement;
  for (const b of [yes, no]) b.type = "button";
  const run = (approved: boolean) => (e: Event) => {
    e.stopPropagation();
    yes.disabled = no.disabled = true;
    void decide(ctx, ask, approved, (text) => (line.textContent = text)).finally(() => {
      if (card.isConnected) yes.disabled = no.disabled = false;
    });
  };
  yes.addEventListener("click", run(true));
  no.addEventListener("click", run(false));
  const btns = el("span", "app-cp-linkaskbtns");
  btns.append(yes, no);
  foot.append(line, btns);
  card.appendChild(foot);
  if (open) {
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.title = "Open the priority";
    card.addEventListener("click", open);
  }
  return card;
}

/** A priority's waiting requests as a block for its Initiatives tab;
 *  null when none waits on this viewer. */
export function linkAskSection(ctx: LinkAskCtx, p: Priority): HTMLElement | null {
  const asks = linkAsksFor(ctx, [p]);
  if (asks.length === 0) return null;
  const box = el("div", "app-cp-linkasks");
  box.appendChild(el("div", "app-cp-ov-group", "Waiting for your approval"));
  for (const a of asks) box.appendChild(linkAskCard(ctx, a));
  return box;
}
