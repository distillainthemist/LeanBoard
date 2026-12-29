import type { LtkAction } from "../../../shared/schema/actions";

// WHO IS ON WHICH ACTION: the rules (2026-12-29; the data review's step
// 2, item 2; Ben: "Build the table of who is on which action"). Pure. The
// people of an action are in its own JSON, and that is the truth. A table
// beside it holds one short row for each person and action, so that a
// person's actions are looked up and not searched for in long text; the
// writes and reads are store/actionPeople.ts.

/** Everyone an action's list belongs to: who owes a part of it, and who
 *  supports it (the hub lists those apart). */
export function peopleOn(a: Pick<LtkAction, "assignees" | "supporters">): string[] {
  return [...new Set([...a.assignees, ...(a.supporters ?? [])].map((x) => x.whoId).filter((id) => id !== ""))];
}

/** What a save changed: who joined it and who left it. */
export function peopleChange(was: string[], now: string[]): { add: string[]; drop: string[] } {
  return { add: now.filter((id) => !was.includes(id)), drop: was.filter((id) => !now.includes(id)) };
}

/** The action id a person's own mark is kept under: the day their rows
 *  were last checked against the actions themselves. */
export const CHECKED = "checked";
const CHECK_DAYS = 7;

/** Whether a person's rows are due to be checked: never yet, or a week
 *  ago. A mark that cannot be read as a day counts as due. */
export function checkDue(mark: string, now: Date): boolean {
  const at = Date.parse(mark);
  return !(now.getTime() - at < CHECK_DAYS * 86_400_000);
}

/** What a check puts right. `rows` MUST be read before `found`: an action
 *  given to the person in between then shows only as missing, and its new
 *  row is never taken for one too many. */
export function toMend<R extends { ben_actionid?: string }, F extends { ben_actionid?: string }>(rows: R[], found: F[]): { missing: F[]; extra: R[] } {
  const have = new Set(rows.map((r) => r.ben_actionid));
  const want = new Set(found.map((f) => f.ben_actionid));
  return {
    missing: found.filter((f) => (f.ben_actionid ?? "") !== "" && !have.has(f.ben_actionid)),
    extra: rows.filter((r) => r.ben_actionid !== CHECKED && !want.has(r.ben_actionid)),
  };
}

/** How a person's actions were found the last time, in words, for a
 *  report (issues/viewProbe.ts): the search is the road to fall back on,
 *  and a list that is slow should say it was used. */
let road = "";
export const noteRoad = (words: string): void => void (road = words);
export const roadWords = (): string => road;
