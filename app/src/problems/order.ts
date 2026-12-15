// An organisation's ORDER of its problems, and its backlog (cards
// proposal 2026-12-15, piece 3, stage B). One order and one backlog for
// each organisation — a problem seen from two places takes its own place
// in each — so they are kept beside the problems, a site at a time, keyed
// by the organisation's key, and never on the problem itself.
//
// Anyone who can use the board reorders (Ben, 2026-12-16). Pure.

export interface OrgProblemOrder {
  /** The working list, in order, by a problem's id. */
  order: string[];
  /** Open and not being worked this week, in order. */
  backlog: string[];
}

export type SiteProblemOrder = Record<string, OrgProblemOrder>;

const ids = (v: unknown): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string" && x !== "" && !out.includes(x)) out.push(x);
  return out;
};

/** A site's orders from their stored JSON; never throws. */
export function parseProblemOrder(raw: string | null | undefined): SiteProblemOrder {
  const t = (raw ?? "").trim();
  if (t === "") return {};
  try {
    const v = JSON.parse(t) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: SiteProblemOrder = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      if (!e || typeof e !== "object" || Array.isArray(e)) continue;
      const o = e as Record<string, unknown>;
      const backlog = ids(o.backlog);
      const order = ids(o.order).filter((id) => !backlog.includes(id));
      if (order.length > 0 || backlog.length > 0) out[k] = { order, backlog };
    }
    return out;
  } catch {
    return {};
  }
}

export function serializeProblemOrder(all: SiteProblemOrder): string {
  const out: SiteProblemOrder = {};
  for (const [k, e] of Object.entries(all)) if (e.order.length > 0 || e.backlog.length > 0) out[k] = e;
  return JSON.stringify(out);
}

/** The list as an organisation sees it: the working list in its order,
 *  then the backlog in its. A problem the order has never placed joins
 *  the END of the working list, in the order given (oldest number
 *  first, where the caller sorts so) — a new problem never jumps the
 *  queue. */
export function arrange<T extends { id: string }>(items: T[], o: OrgProblemOrder | undefined): { working: T[]; backlog: T[] } {
  const by = new Map(items.map((x) => [x.id, x]));
  const order = o?.order ?? [];
  const back = o?.backlog ?? [];
  const backlog = back.flatMap((id) => (by.has(id) ? [by.get(id) as T] : []));
  const placed = order.flatMap((id) => (by.has(id) && !back.includes(id) ? [by.get(id) as T] : []));
  const rest = items.filter((x) => !order.includes(x.id) && !back.includes(x.id));
  return { working: [...placed, ...rest], backlog };
}

/** Move one problem: into `list`, before `before` (null = to its end).
 *  `shown` is the two lists as they stand on screen, so a problem the
 *  order had never placed is placed as it was seen. */
export function moveProblem(shown: { working: string[]; backlog: string[] }, id: string, to: { list: "working" | "backlog"; before: string | null }): OrgProblemOrder {
  const working = shown.working.filter((x) => x !== id);
  const backlog = shown.backlog.filter((x) => x !== id);
  const target = to.list === "working" ? working : backlog;
  const at = to.before !== null && to.before !== id ? target.indexOf(to.before) : -1;
  if (at >= 0) target.splice(at, 0, id);
  else target.push(id);
  return { order: working, backlog };
}

/** The lists as they are SHOWN: a problem ON HOLD stands in the backlog
 *  (Ben, 2026-12-16), after what was put there by hand, whatever the
 *  order holds for it. Nothing is saved by this — so a problem taken
 *  off hold is back where the order had it. */
export function withHeld<T>(a: { working: T[]; backlog: T[] }, held: (x: T) => boolean): { working: T[]; backlog: T[] } {
  const onHold = a.working.filter(held);
  return onHold.length === 0 ? a : { working: a.working.filter((x) => !held(x)), backlog: [...a.backlog, ...onHold] };
}

/** Where a row goes for "up", "down" and "top", as a `before` for
 *  `moveProblem` — worked out over the rows as SHOWN (filters and
 *  problems on hold leave gaps in the order itself). `undefined` = it
 *  cannot move that way. */
export function beforeFor(shown: string[], id: string, move: "up" | "down" | "top"): string | null | undefined {
  const at = shown.indexOf(id);
  if (at < 0) return undefined;
  if (move === "down") return at >= shown.length - 1 ? undefined : (shown[at + 2] ?? null);
  if (at === 0) return undefined;
  return move === "up" ? shown[at - 1] : shown[0];
}

/** The order with what no longer exists taken out — a closed problem
 *  leaves the list, and its place with it. */
export function pruneOrder(o: OrgProblemOrder, live: string[]): OrgProblemOrder {
  return { order: o.order.filter((id) => live.includes(id)), backlog: o.backlog.filter((id) => live.includes(id)) };
}

export const sameOrder = (a: OrgProblemOrder | undefined, b: OrgProblemOrder): boolean =>
  JSON.stringify({ order: a?.order ?? [], backlog: a?.backlog ?? [] }) === JSON.stringify(b);
