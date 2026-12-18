// A priority's Updates tab (issue review 2026-12-17, issues 6 and 7):
// what has been said lately on each of its initiatives and their
// actions, in one place — the tab used to cover the primary initiative
// alone, and an action's comments were read only inside the action.
// The rules, pure. The reads are `store/initiatives.ts`
// (`latestUpdatesOf`); the screen is `priorities/updatesTab.ts`.

import type { LtkAction } from "../../../shared/schema/actions";

/** One comment made on an action, as the tab lists it. */
export interface ActionSaid {
  actionId: string;
  /** The action's own words (its description, else its issue). */
  action: string;
  who: string;
  /** The moment it was written: ISO where the comment carries one,
   *  else its day. */
  at: string;
  text: string;
}

/** The first day of the window: `days` before today, by calendar
 *  fields (a day is not 86 400 000 ms). `today` and the result are
 *  yyyy-mm-dd. */
export function windowStart(today: string, days: number): string {
  const [y, m, d] = today.split("-").map(Number);
  if (!y || !m || !d) return "";
  const t = new Date(y, m - 1, d - Math.max(0, Math.floor(days)));
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

/** The comments made on these actions on or after `since` (yyyy-mm-dd),
 *  newest first. A cancelled action's are left out; an empty comment is
 *  no comment. */
export function recentComments(actions: LtkAction[], since: string): ActionSaid[] {
  const out: ActionSaid[] = [];
  for (const a of actions) {
    if (a.status === "cancelled") continue;
    for (const c of a.comments) {
      const text = (c.text ?? "").trim();
      const at = (c.at ?? "") !== "" ? (c.at as string) : c.when;
      if (text === "" || at.slice(0, 10) < since) continue;
      out.push({ actionId: a.id, action: (a.description || a.issue).trim(), who: (c.who ?? "").trim(), at, text });
    }
  }
  return out.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
}

/** The actions of one initiative, out of everything the popup holds. */
export function actionsOf(actions: LtkAction[], initiativeId: string): LtkAction[] {
  return actions.filter((a) => (a.initiativeId ?? "") === initiativeId);
}

/** The order the tab lists initiatives in: the primary first, then the
 *  rest as the Initiatives tab has them. */
export function updatesOrder<T extends { id: string }>(initiatives: T[], primaryId: string): T[] {
  return [...initiatives.filter((i) => i.id === primaryId), ...initiatives.filter((i) => i.id !== primaryId)];
}

/** "3 days ago"-free and exact: the day a thing was said, as the tab
 *  shows it beside a name. */
export const saidOn = (at: string): string => at.slice(0, 10);
