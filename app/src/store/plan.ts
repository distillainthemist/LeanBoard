// The personal plan's one value (Ben, 2026-12-24): a JSON column of the
// person's own row, `ben_ltkuserprefs.ben_plan`. Its rules are in
// plan/model.ts; this file reads and writes it and nothing else.
//
// A change is laid over the plan AS IT STANDS at the write (the row is
// read first), never over the copy a screen has held: the same person
// may have the app open twice, and a held copy would undo the other
// window's change. Only the column is written, so nothing of any other
// area on the row is touched.

import { Ben_ltkuserprefsesService } from "../generated/services/Ben_ltkuserprefsesService";
import { allWhere, eq, upsertWhere } from "./dv";
import { track } from "./inflight";

/** The person's plan as it is kept ("" = none yet). One narrow read. */
export async function planJsonOf(whoId: string): Promise<string> {
  if (whoId === "") return "";
  const rows = await allWhere(Ben_ltkuserprefsesService.getAll, eq("ben_userid", whoId), ["ben_plan"]);
  return rows[0]?.ben_plan ?? "";
}

/** One person's writes, one after another: two changes made in quick
 *  succession must each see what the one before it saved. */
const queues = new Map<string, Promise<unknown>>();

/**
 * Change the person's plan: read it as it stands, apply, save. Returns
 * what was saved. `apply` returning the same text writes nothing.
 */
export function changePlan(whoId: string, apply: (raw: string) => string): Promise<string> {
  const run = async (): Promise<string> => {
    const was = await planJsonOf(whoId);
    const next = apply(was);
    if (next === was) return was;
    await upsertWhere(
      Ben_ltkuserprefsesService,
      eq("ben_userid", whoId),
      (row) => row.ben_ltkuserprefsid,
      { ben_userid: whoId, ben_name: whoId, ben_plan: next }
    );
    return next;
  };
  const after = (queues.get(whoId) ?? Promise.resolve()).then(run, run);
  queues.set(whoId, after.catch(() => undefined));
  return track(after);
}
