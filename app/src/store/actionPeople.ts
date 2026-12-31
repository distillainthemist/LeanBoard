// Who is on which action, as rows (2026-12-29). Written with the action
// at the one write path (`upsertActions`), read by the hub's list of a
// person's actions, and put right against the actions themselves: the
// first time a person's list is asked for, and once a week after. An
// older build, or anything beside the app that gave an action to someone,
// wrote no row; the check finds it. The rules are actions/onAction.ts.

import { Ben_ltkactionpersonsService } from "../generated/services/Ben_ltkactionpersonsService";
import { Ben_ltkactionsService } from "../generated/services/Ben_ltkactionsService";
import type { Ben_ltkactions } from "../generated/models/Ben_ltkactionsModel";
import { CHECKED, checkDue, noteRoad, peopleChange, toMend } from "../actions/onAction";
import { OPEN_ACTIONS } from "./actionOrgs";
import { bumpChange } from "./changes";
import { allWhere, eq, firstWhere, odata, settle, removeRow } from "./dv";

/** How long a closed action still comes with a person's list. Nothing
 *  draws one there; the personal plan keeps its place for a day. */
const CLOSED_DAYS = 7;

async function addRow(whoId: string, actionId: string, actionGuid: string): Promise<void> {
  const result = await Ben_ltkactionpersonsService.create({
    ben_name: `${actionId} ${whoId}`.slice(0, 200),
    ben_whoid: whoId,
    ben_actionid: actionId,
    "ben_Action@odata.bind": `/ben_ltkactions(${actionGuid})`,
  } as never);
  // refused because it is already there is what was wanted
  if (result.success === false && (await firstWhere(Ben_ltkactionpersonsService.getAll, `${eq("ben_whoid", whoId)} and ${eq("ben_actionid", actionId)}`, ["ben_actionid"]))) return;
  settle(result, "create");
}

/** Actions whose rows did not all land: the next save of one looks at
 *  what is there, because the action itself no longer shows a change. */
const owed = new Set<string>();

/** The people of an action just written. Costs nothing where the save
 *  did not change who is on it. */
export async function writePeople(actionId: string, actionGuid: string, was: string[], now: string[]): Promise<void> {
  let from = was;
  const rowsNow = () => allWhere(Ben_ltkactionpersonsService.getAll, eq("ben_actionid", actionId), ["ben_whoid", "ben_ltkactionpersonid"]);
  if (owed.has(actionId)) from = (await rowsNow()).map((r) => r.ben_whoid ?? "");
  const { add, drop } = peopleChange(from, now);
  if (add.length > 0 || drop.length > 0) {
    owed.add(actionId);
    await Promise.all(add.map((id) => addRow(id, actionId, actionGuid)));
    if (drop.length > 0) {
      const gone = (await rowsNow()).filter((r) => drop.includes(r.ben_whoid ?? ""));
      await Promise.all(gone.map((r) => removeRow(Ben_ltkactionpersonsService, r.ben_ltkactionpersonid)));
    }
  }
  owed.delete(actionId);
}

/** The road until 2026-12-29, and still the check's: the person's id
 *  looked for in the long text of EVERY action. */
function searched(whoId: string, select?: string[]): Promise<Ben_ltkactions[]> {
  const needle = odata(`"whoId":"${whoId}"`);
  return allWhere(Ben_ltkactionsService.getAll, `contains(ben_assigneesjson, '${needle}') or contains(ben_supportersjson, '${needle}')`, select);
}

/** People whose rows this sitting knows to be whole. */
const whole = new Set<string>();
const checking = new Set<string>();

async function check(whoId: string, first: boolean): Promise<void> {
  if (checking.has(whoId)) return;
  checking.add(whoId);
  try {
    // the rows first (see `toMend`)
    const rows = await allWhere(Ben_ltkactionpersonsService.getAll, eq("ben_whoid", whoId), ["ben_actionid", "ben_ltkactionpersonid"]);
    const { missing, extra } = toMend(rows, await searched(whoId, ["ben_actionid", "ben_ltkactionid"]));
    for (let i = 0; i < missing.length; i += 8) await Promise.all(missing.slice(i, i + 8).map((a) => addRow(whoId, a.ben_actionid ?? "", a.ben_ltkactionid)));
    for (let i = 0; i < extra.length; i += 8) await Promise.all(extra.slice(i, i + 8).map((r) => removeRow(Ben_ltkactionpersonsService, r.ben_ltkactionpersonid)));
    const mark = { ben_name: new Date().toISOString(), ben_whoid: whoId, ben_actionid: CHECKED };
    const was = rows.find((r) => r.ben_actionid === CHECKED);
    if (was) settle(await Ben_ltkactionpersonsService.update(was.ben_ltkactionpersonid, { ben_name: mark.ben_name }), "update");
    else {
      const made = await Ben_ltkactionpersonsService.create(mark as never);
      // another window of the same person got there first
      if (made.success === false && !(await markOf(whoId))) settle(made, "create");
    }
    whole.add(whoId);
    if (!first && missing.length + extra.length > 0) {
      // a list on show was short of these
      console.warn(`actions: ${missing.length} rows added and ${extra.length} taken away for one person`);
      bumpChange("actions");
      window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
    }
  } finally {
    checking.delete(whoId);
  }
}

const markOf = async (whoId: string): Promise<string | null> =>
  (await firstWhere(Ben_ltkactionpersonsService.getAll, `${eq("ben_whoid", whoId)} and ${eq("ben_actionid", CHECKED)}`, ["ben_name"]))?.ben_name ?? null;

/** A person's actions: the open ones, and those closed in the last week.
 *  By their rows; by the search until their rows are known to be whole,
 *  and wherever the look-up is refused, so that nobody's list is ever
 *  short for want of a row. */
export async function rowsOfPerson(whoId: string): Promise<Ben_ltkactions[]> {
  if (whoId === "") return [];
  const since = new Date(Date.now() - CLOSED_DAYS * 86_400_000).toISOString();
  try {
    const [rows, mark] = await Promise.all([
      allWhere(Ben_ltkactionsService.getAll, `ben_ltkaction_people/any(p:p/${eq("ben_whoid", whoId)}) and ((${OPEN_ACTIONS}) or modifiedon ge ${since})`),
      whole.has(whoId) ? null : markOf(whoId),
    ]);
    if (whole.has(whoId) || mark !== null) {
      if (!whole.has(whoId)) {
        whole.add(whoId);
        if (checkDue(mark ?? "", new Date())) void check(whoId, false).catch((err) => console.warn("actions: the weekly check did not finish", err));
      }
      noteRoad("looked up");
      return rows;
    }
    noteRoad("searched, the first visit");
    void check(whoId, true).catch((err) => console.warn("actions: a person's rows were not all made", err));
  } catch (err) {
    noteRoad(`searched, the look-up was refused: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`);
    console.warn("actions: found by the search", err);
  }
  return await searched(whoId);
}
