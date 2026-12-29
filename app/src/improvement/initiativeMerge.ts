// Two people on one initiative (Ben, 2026-12-29). An initiative was saved
// WHOLE from whatever copy a screen held, by nineteen callers: changing
// the owner in one window put back the description another had just
// written. A save now lays only what the copy CHANGED over the row as it
// stands, by the cards' own merge (shared/schema/docMerge.ts): a field, a
// role's person, a metric, a linked priority, each on its own.
// Pure: no store, no screen.

import { alike, Clash, mergePieces } from "../../../shared/schema/docMerge";
import { Initiative, orgKeyOf } from "./initiativeModel";
import type { RolePerson } from "./templateModel";

type Obj = Record<string, unknown>;

/** Every field a save of the initiative may write. NOT the requests to
 *  link (store/linkRequests.ts) and not the clock of the last update. */
const FIELDS = [
  "title", "templateId", "method", "description", "singleAction", "org", "stageId", "status", "confidential", "flag", "flagNote",
  "endorsement", "period", "toPeriod", "boardId", "snapshot", "roles", "priorities", "fieldValues", "metrics", "gate", "stageTargets",
  "alsoOrgs", "processNodeId", "kind", "problem",
] as const satisfies readonly (keyof Initiative)[];

/** A role held by one person is one value: two people each naming a new
 *  owner must not leave two. */
const oneHolder = (key: string, sides: Initiative[]): boolean => key === "owner" || sides.every((i) => (i.roles[key] ?? []).length === 1);

/** The initiative as the merge reads it: each piece of a list with an id. */
function toPieces(i: Initiative, sides: Initiative[]): Obj {
  const person = (p: RolePerson) => ({ id: p.whoId || p.who, whoId: p.whoId, who: p.who });
  const out: Obj = {};
  for (const k of FIELDS) out[k] = i[k];
  return JSON.parse(
    JSON.stringify({
      ...out,
      // the template's copy is replaced or left, never worked on
      snapshot: JSON.stringify(i.snapshot),
      roles: Object.fromEntries(Object.entries(i.roles).map(([k, ps]) => [k, oneHolder(k, sides) ? JSON.stringify(ps) : ps.map(person)])),
      priorities: i.priorities.map((l) => ({ ...l, id: l.priorityId })),
      metrics: i.metrics.map((m) => ({ ...m, id: m.key })),
      alsoOrgs: (i.alsoOrgs ?? []).map((o) => ({ id: orgKeyOf(o), org: o })),
      // an emptied field is one that is not there: it gives way to words
      fieldValues: Object.fromEntries(Object.entries(i.fieldValues).filter(([, v]) => v !== "")),
      processNodeId: i.processNodeId ?? "",
      problem: i.problem ?? undefined,
    })
  ) as Obj;
}

const bare = (list: unknown): Obj[] => ((list as Obj[]) ?? []).map(({ id: _id, ...rest }) => rest);

/** What `mine` changed since `base`, over `theirs`. A new object, `mine`'s
 *  own for everything a save does not write. */
export function mergeInitiative(base: Initiative, mine: Initiative, theirs: Initiative): { merged: Initiative; clashes: Clash[] } {
  const sides = [base, mine, theirs];
  const [b, m, t] = sides.map((i) => toPieces(i, sides));
  const got = mergePieces(b, m, t, "initiative");
  const o = got.value;
  // a decision given at a gate somebody has since been through is not a
  // gate still waiting: the gate goes with the stage it stands at
  const moved = (x: Obj): boolean => x.stageId !== b.stageId || x.status !== b.status;
  if (moved(m)) o.gate = m.gate;
  else if (moved(t)) o.gate = t.gate;
  const priorities = bare(o.priorities) as unknown as Initiative["priorities"];
  const first = priorities.filter((l) => l.primary);
  if (first.length !== 1 && priorities.length > 0) {
    // one primary, always: the one this copy chose, else the first
    const was = base.priorities.find((l) => l.primary)?.priorityId;
    const chosen = mine.priorities.find((l) => l.primary)?.priorityId;
    const keep = first.find((l) => l.priorityId === chosen && chosen !== was) ?? first.find((l) => l.priorityId !== was) ?? first[0] ?? priorities[0];
    for (const l of priorities) l.primary = l === keep;
  }
  const merged = {
    ...mine,
    ...o,
    snapshot: JSON.parse(o.snapshot as string),
    roles: Object.fromEntries(
      Object.entries((o.roles as Obj) ?? {}).map(([k, v]) => [k, typeof v === "string" ? JSON.parse(v) : bare(v)])
    ),
    priorities,
    metrics: bare(o.metrics),
    alsoOrgs: ((o.alsoOrgs as { org: Initiative["org"] }[]) ?? []).map((x) => x.org),
    fieldValues: o.fieldValues ?? {},
    stageTargets: o.stageTargets ?? {},
    gate: o.gate ?? null,
  } as unknown as Initiative;
  for (const k of ["kind", "problem"] as const) if (o[k] === undefined) delete merged[k];
  return { merged, clashes: got.clashes.filter((c) => !alike(c.mine, c.theirs)) };
}

/** Put the other person's value back on `i`. False when what it was on has
 *  gone since. */
export function putBackOn(i: Initiative, c: Clash): boolean {
  const o = i as unknown as Record<string, Obj>;
  const value = (k: string, v: unknown): unknown =>
    c.path[0] === "roles" ? (typeof v === "string" ? JSON.parse(v) : bare(v)) : k === "snapshot" ? JSON.parse(v as string) : v;
  let at: Obj | undefined;
  if (c.path.length === 0) at = i as unknown as Obj;
  else if (c.path.length === 1) at = o[c.path[0]];
  else if (c.path.length === 2 && Array.isArray(o[c.path[0]])) {
    const id = c.path[1].slice(1);
    at = (o[c.path[0]] as unknown as Obj[]).find((x) => x.key === id || x.priorityId === id);
  }
  if (!at) return false;
  for (const k of c.keys) {
    if (c.theirs[k] === undefined) delete at[k];
    else at[k] = value(k, c.theirs[k]);
  }
  return true;
}

/** Bring `i` level with `to`, IN PLACE: the screens hold the object. What
 *  was changed on it since `from` stays. */
export function levelInitiative(i: Initiative, from: Initiative, to: Initiative): void {
  const { merged } = mergeInitiative(from, i, to);
  const [now, next] = [i as unknown as Obj, merged as unknown as Obj];
  for (const k of FIELDS) {
    if (alike(now[k], next[k])) continue;
    if (next[k] === undefined) delete now[k];
    else now[k] = next[k];
  }
}

/** A copy that later changes cannot reach. */
export const initiativeCopy = (i: Initiative): Initiative => ({ ...i, ...(JSON.parse(JSON.stringify(Object.fromEntries(FIELDS.map((k) => [k, i[k]])))) as Partial<Initiative>) });
