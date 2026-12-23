// The personal plan (Ben, 2026-12-23/24; docs/backlog.md, P1 to P6): how
// ONE person is working through their own actions, GTD's way. "A personal
// view of how they are working to get actions done": nothing on an action
// changes, and nobody else's screen reads a person's plan.
//
// Every rule of the plan is here, pure. The view (planView.ts) draws
// them; the store (store/plan.ts) keeps one JSON value on the person's
// own row (`ben_ltkuserprefs.ben_plan`).
//
// The lists are GTD's own, fixed, the same for everyone (P1): Inbox,
// Next, Waiting for, Someday / Maybe. There is no Today list — GTD has
// no daily list; its calendar is My day and its projects are the "By
// source" groups. The INBOX IS NOT STORED: an action with no entry is in
// it, so an action someone assigns to you arrives there by itself.

import type { LtkAction } from "../../../shared/schema/actions";

/** Where a person has placed an action. "inbox" is stored only when the
 *  entry carries something else (a context, a "not before" day). */
export type PlanList = "inbox" | "next" | "waiting" | "someday";

/** A column of the plan. "notBefore" is not a list: an action put away
 *  keeps the list it came from and returns to it on its day (P3). */
export type PlanColumn = PlanList | "notBefore";

export const PLAN_LISTS: { key: PlanList; label: string }[] = [
  { key: "inbox", label: "Inbox" },
  { key: "next", label: "Next" },
  { key: "waiting", label: "Waiting for" },
  { key: "someday", label: "Someday / Maybe" },
];

/** The columns in the order they stand (P6: Inbox and Next wide, then
 *  three narrow ones). */
export const PLAN_COLUMNS: { key: PlanColumn; label: string; wide: boolean }[] = [
  { key: "inbox", label: "Inbox", wide: true },
  { key: "next", label: "Next", wide: true },
  { key: "waiting", label: "Waiting for", wide: false },
  { key: "notBefore", label: "Not before", wide: false },
  { key: "someday", label: "Someday / Maybe", wide: false },
];

export interface PlanEntry {
  list: PlanList;
  /** A context's id; absent = none. */
  ctx?: string;
  /** yyyy-mm-dd: out of its list until this day. */
  notBefore?: string;
}

export interface PlanContext {
  id: string;
  name: string;
}

export interface Plan {
  /** By action id. */
  entries: Record<string, PlanEntry>;
  /** The person's own contexts, in their order (P2). `null` = never
   *  touched: the suggested set shows until the person changes it. */
  contexts: PlanContext[] | null;
  /** yyyy-mm-dd of the last weekly review; "" = never (P5). */
  reviewed: string;
}

/** The set a person starts from (P2) — theirs to change. The ids are
 *  fixed, so an action given one of these before the set was first saved
 *  keeps it afterwards. */
export const SUGGESTED_CONTEXTS: PlanContext[] = [
  { id: "s-desk", name: "At desk" },
  { id: "s-floor", name: "On the floor" },
  { id: "s-meeting", name: "In a meeting" },
  { id: "s-call", name: "On a call" },
];

export const CONTEXT_NAME_MAX = 24;
export const CONTEXTS_MAX = 12;
/** The column is 100,000 characters; refuse a save well before it. */
export const PLAN_JSON_MAX = 95_000;

export const emptyPlan = (): Plan => ({ entries: {}, contexts: null, reviewed: "" });

const LIST_KEYS: Record<string, PlanList> = { i: "inbox", n: "next", w: "waiting", s: "someday" };
const LIST_LETTER: Record<PlanList, string> = { inbox: "i", next: "n", waiting: "w", someday: "s" };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Read a stored plan. Anything unreadable is left out, never thrown:
 *  a plan that cannot be read is an empty Inbox-only plan, and the
 *  actions themselves are untouched. */
export function parsePlan(raw: string | null | undefined): Plan {
  const plan = emptyPlan();
  if (typeof raw !== "string" || raw.trim() === "") return plan;
  let blob: unknown;
  try {
    blob = JSON.parse(raw);
  } catch {
    return plan;
  }
  if (typeof blob !== "object" || blob === null) return plan;
  const o = blob as Record<string, unknown>;
  if (Array.isArray(o.c)) {
    const seen = new Set<string>();
    plan.contexts = [];
    for (const c of o.c) {
      if (typeof c !== "object" || c === null) continue;
      const id = (c as Record<string, unknown>).id;
      const name = (c as Record<string, unknown>).n;
      if (typeof id !== "string" || id === "" || seen.has(id) || typeof name !== "string" || name.trim() === "") continue;
      seen.add(id);
      plan.contexts.push({ id, name: name.trim().slice(0, CONTEXT_NAME_MAX) });
    }
  }
  if (typeof o.r === "string" && ISO_DAY.test(o.r)) plan.reviewed = o.r;
  if (typeof o.e === "object" && o.e !== null) {
    for (const [id, v] of Object.entries(o.e as Record<string, unknown>)) {
      if (typeof v !== "object" || v === null) continue;
      const e = v as Record<string, unknown>;
      const list = typeof e.l === "string" ? LIST_KEYS[e.l] : undefined;
      if (list === undefined) continue;
      const entry: PlanEntry = { list };
      if (typeof e.c === "string" && e.c !== "") entry.ctx = e.c;
      if (typeof e.b === "string" && ISO_DAY.test(e.b)) entry.notBefore = e.b;
      if (isStored(entry)) plan.entries[id] = entry;
    }
  }
  return plan;
}

/** An Inbox entry with nothing else on it says nothing: it is not kept. */
function isStored(e: PlanEntry): boolean {
  return e.list !== "inbox" || e.ctx !== undefined || e.notBefore !== undefined;
}

/** The plan as it is kept: short keys, since it is one value a person. */
export function planJson(plan: Plan): string {
  const e: Record<string, { l: string; c?: string; b?: string }> = {};
  for (const [id, entry] of Object.entries(plan.entries)) {
    if (!isStored(entry)) continue;
    e[id] = { l: LIST_LETTER[entry.list], ...(entry.ctx !== undefined ? { c: entry.ctx } : {}), ...(entry.notBefore !== undefined ? { b: entry.notBefore } : {}) };
  }
  return JSON.stringify({
    e,
    ...(plan.contexts !== null ? { c: plan.contexts.map((c) => ({ id: c.id, n: c.name })) } : {}),
    ...(plan.reviewed !== "" ? { r: plan.reviewed } : {}),
  });
}

/** The contexts on offer: the person's own, or the suggested set while
 *  they have never changed it. */
export function contextsOf(plan: Plan): PlanContext[] {
  return plan.contexts ?? SUGGESTED_CONTEXTS;
}

/** An action's context, if it is still one of the person's. */
export function contextOf(plan: Plan, actionId: string): PlanContext | null {
  const id = plan.entries[actionId]?.ctx;
  if (id === undefined) return null;
  return contextsOf(plan).find((c) => c.id === id) ?? null;
}

// ---- which actions the plan holds -------------------------------------------

/** The plan holds the open actions ASSIGNED to the person whose own
 *  part is not done — never what they only support, and never an action
 *  already finished and waiting on its endorser. */
export function inPlan(a: LtkAction, whoId: string): boolean {
  if (a.status === "done" || a.status === "cancelled" || a.status === "verify") return false;
  const mine = a.assignees.find((x) => x.whoId === whoId);
  return mine !== undefined && !mine.done;
}

/** Late or due today: such an action ALWAYS shows in its list, whatever
 *  "not before" day was set. A personal day never hides late work (P3). */
export function pressing(a: Pick<LtkAction, "due">, today: string): boolean {
  return a.due !== "" && a.due <= today;
}

/** Is the action put away today? */
export function putAway(a: Pick<LtkAction, "id" | "due">, plan: Plan, today: string): boolean {
  const day = plan.entries[a.id]?.notBefore;
  return day !== undefined && day > today && !pressing(a, today);
}

/** The column an action stands in today. */
export function columnOf(a: Pick<LtkAction, "id" | "due">, plan: Plan, today: string): PlanColumn {
  if (putAway(a, plan, today)) return "notBefore";
  return plan.entries[a.id]?.list ?? "inbox";
}

/** A "not before" day that is still ahead but overruled because the
 *  action is late or due today: the card says so. */
export function overruledDay(a: Pick<LtkAction, "id" | "due">, plan: Plan, today: string): string {
  const day = plan.entries[a.id]?.notBefore;
  return day !== undefined && day > today && pressing(a, today) ? day : "";
}

const byDue = (a: LtkAction, b: LtkAction): number => {
  const ad = a.due === "" ? "9999" : a.due;
  const bd = b.due === "" ? "9999" : b.due;
  return ad < bd ? -1 : ad > bd ? 1 : a.id < b.id ? -1 : 1;
};

/** The person's actions by column, each column in due-date order; "Not
 *  before" in the order the actions come back. */
export function columnsOf(actions: LtkAction[], plan: Plan, today: string): Record<PlanColumn, LtkAction[]> {
  const out: Record<PlanColumn, LtkAction[]> = { inbox: [], next: [], waiting: [], notBefore: [], someday: [] };
  for (const a of actions) out[columnOf(a, plan, today)].push(a);
  for (const key of ["inbox", "next", "waiting", "someday"] as const) out[key].sort(byDue);
  out.notBefore.sort((a, b) => {
    const ad = plan.entries[a.id]?.notBefore ?? "";
    const bd = plan.entries[b.id]?.notBefore ?? "";
    return ad < bd ? -1 : ad > bd ? 1 : byDue(a, b);
  });
  return out;
}

export interface ContextGroup {
  /** "" = no context. */
  id: string;
  name: string;
  actions: LtkAction[];
}

/** Next, under the person's contexts in their order, then "No context"
 *  (P2). A context with nothing in it is still a group: it is somewhere
 *  to drop a card. An action whose context was deleted has none. */
export function nextGroups(next: LtkAction[], plan: Plan): ContextGroup[] {
  const contexts = contextsOf(plan);
  const groups: ContextGroup[] = contexts.map((c) => ({ id: c.id, name: c.name, actions: [] }));
  const none: ContextGroup = { id: "", name: "No context", actions: [] };
  for (const a of next) {
    const id = plan.entries[a.id]?.ctx;
    (groups.find((g) => g.id === id) ?? none).actions.push(a);
  }
  return [...groups, none];
}

// ---- changes (each returns a new plan; the old one is never altered) ---------

function withEntry(plan: Plan, actionId: string, entry: PlanEntry): Plan {
  const entries = { ...plan.entries };
  if (isStored(entry)) entries[actionId] = entry;
  else delete entries[actionId];
  return { ...plan, entries };
}

/** Put an action in a list. It comes out of "Not before": placing is a
 *  decision about now. Its context is kept. */
export function place(plan: Plan, actionId: string, list: PlanList): Plan {
  const was = plan.entries[actionId];
  return withEntry(plan, actionId, { list, ...(was?.ctx !== undefined ? { ctx: was.ctx } : {}) });
}

/** Put an action away until a day. It keeps the list it is in and
 *  returns to it on that day. A day that is not ahead clears it. */
export function setNotBefore(plan: Plan, actionId: string, day: string, today: string): Plan {
  const was = plan.entries[actionId] ?? { list: "inbox" as PlanList };
  const { notBefore: _gone, ...rest } = was;
  return withEntry(plan, actionId, ISO_DAY.test(day) && day > today ? { ...rest, notBefore: day } : rest);
}

/** Give an action a context ("" = none). Giving a context to an action
 *  still in the Inbox does not move it: the person has not yet said it
 *  is next. */
export function setContext(plan: Plan, actionId: string, ctxId: string): Plan {
  const was = plan.entries[actionId] ?? { list: "inbox" as PlanList };
  const { ctx: _gone, ...rest } = was;
  const known = ctxId !== "" && contextsOf(plan).some((c) => c.id === ctxId);
  return withEntry(plan, actionId, known ? { ...rest, ctx: ctxId } : rest);
}

/** Drop a card on a context under Next: it is next, there. */
export function placeInContext(plan: Plan, actionId: string, ctxId: string): Plan {
  return setContext(place(plan, actionId, "next"), actionId, ctxId);
}

export const cleanContextName = (name: string): string => name.replace(/\s+/g, " ").trim().slice(0, CONTEXT_NAME_MAX);

/** Why a context's name cannot be taken, or "". */
export function contextNameRefusal(plan: Plan, name: string, exceptId = ""): string {
  const clean = cleanContextName(name);
  if (clean === "") return "Give the context a name.";
  if (contextsOf(plan).some((c) => c.id !== exceptId && c.name.toLowerCase() === clean.toLowerCase())) return "You already have a context with that name.";
  return "";
}

/** Add a context. `id` is minted by the caller (the view), so this stays
 *  pure. Returns the plan unchanged when the name is refused or the set
 *  is full. */
export function addContext(plan: Plan, name: string, id: string): Plan {
  const contexts = contextsOf(plan);
  if (contextNameRefusal(plan, name) !== "" || contexts.length >= CONTEXTS_MAX || id === "" || contexts.some((c) => c.id === id)) return plan;
  return { ...plan, contexts: [...contexts, { id, name: cleanContextName(name) }] };
}

/** Rename a context. It is stored by its id, so no action is touched. */
export function renameContext(plan: Plan, id: string, name: string): Plan {
  if (contextNameRefusal(plan, name, id) !== "") return plan;
  return { ...plan, contexts: contextsOf(plan).map((c) => (c.id === id ? { ...c, name: cleanContextName(name) } : c)) };
}

/** Delete a context. Its actions go to "No context" — never off the
 *  plan, and never out of their list. */
export function removeContext(plan: Plan, id: string): Plan {
  const entries: Record<string, PlanEntry> = {};
  for (const [actionId, e] of Object.entries(plan.entries)) {
    if (e.ctx !== id) {
      entries[actionId] = e;
      continue;
    }
    const { ctx: _gone, ...rest } = e;
    if (isStored(rest)) entries[actionId] = rest;
  }
  return { ...plan, entries, contexts: contextsOf(plan).filter((c) => c.id !== id) };
}

/** Replace the person's contexts with an edited set (the editor's
 *  Save, laid over the plan as it stands): names cleaned, an empty or
 *  repeated name left out, the set capped. An action whose context is
 *  no longer in the set has none — it stays in its list. */
export function setContexts(plan: Plan, list: PlanContext[]): Plan {
  const contexts: PlanContext[] = [];
  for (const c of list) {
    const name = cleanContextName(c.name);
    if (c.id === "" || name === "" || contexts.length >= CONTEXTS_MAX) continue;
    if (contexts.some((x) => x.id === c.id || x.name.toLowerCase() === name.toLowerCase())) continue;
    contexts.push({ id: c.id, name });
  }
  const known = new Set(contexts.map((c) => c.id));
  const entries: Record<string, PlanEntry> = {};
  for (const [actionId, e] of Object.entries(plan.entries)) {
    if (e.ctx === undefined || known.has(e.ctx)) {
      entries[actionId] = e;
      continue;
    }
    const { ctx: _gone, ...rest } = e;
    if (isStored(rest)) entries[actionId] = rest;
  }
  return { ...plan, entries, contexts };
}

/** How many actions carry each context. */
export function contextUse(plan: Plan): Record<string, number> {
  const n: Record<string, number> = {};
  for (const e of Object.values(plan.entries)) if (e.ctx !== undefined) n[e.ctx] = (n[e.ctx] ?? 0) + 1;
  return n;
}

// ---- the weekly review (P5: a line and a count) ------------------------------

export const REVIEW_EVERY_DAYS = 7;

const dayNumber = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number);
  // calendar fields, never milliseconds added: a day is not 86,400,000 ms
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
};

/** Whole days from one yyyy-mm-dd to another. */
export const daysBetween = (from: string, to: string): number => dayNumber(to) - dayNumber(from);

export function markReviewed(plan: Plan, today: string): Plan {
  return { ...plan, reviewed: today };
}

/** The line on the plan, and whether a review is due. Due is said in
 *  grey on the screen, never a status colour, and never by a message. */
export function reviewLine(plan: Plan, today: string): { words: string; due: boolean } {
  if (plan.reviewed === "" || !ISO_DAY.test(plan.reviewed)) return { words: "Not reviewed yet", due: Object.keys(plan.entries).length > 0 };
  const days = daysBetween(plan.reviewed, today);
  const words = days <= 0 ? "Reviewed today" : days === 1 ? "Last reviewed yesterday" : `Last reviewed ${days} days ago`;
  return { words, due: days >= REVIEW_EVERY_DAYS };
}

// ---- keeping the plan tidy ---------------------------------------------------

/** How long a closed action's entry is kept: a press of the circle can
 *  be undone, and the action must come back where it was. */
export const KEEP_CLOSED_DAYS = 1;

/**
 * Drop what no longer says anything, as part of a save: an entry whose
 * action is no longer the person's, or has been closed for a day; a
 * "not before" day that has passed; a context that is no longer one of
 * theirs. `mine` MUST be the person's whole list of actions (closed ones
 * included, as `actionsForViewer` gives it) — a partial list would drop
 * the entries of everything it lacks.
 */
export function tidy(plan: Plan, mine: LtkAction[], whoId: string, today: string): Plan {
  const byId = new Map(mine.map((a) => [a.id, a]));
  const known = new Set(contextsOf(plan).map((c) => c.id));
  const entries: Record<string, PlanEntry> = {};
  for (const [id, was] of Object.entries(plan.entries)) {
    const a = byId.get(id);
    if (a === undefined) continue;
    if (!a.assignees.some((x) => x.whoId === whoId)) continue;
    if (a.status === "cancelled") continue;
    if (a.status === "done") {
      const closed = typeof a.doneAt === "string" ? a.doneAt.slice(0, 10) : "";
      if (!ISO_DAY.test(closed) || daysBetween(closed, today) > KEEP_CLOSED_DAYS) continue;
    }
    const e: PlanEntry = { list: was.list };
    if (was.ctx !== undefined && known.has(was.ctx)) e.ctx = was.ctx;
    if (was.notBefore !== undefined && was.notBefore > today) e.notBefore = was.notBefore;
    if (isStored(e)) entries[id] = e;
  }
  return { ...plan, entries };
}

/** Why a plan cannot be saved, or "". */
export function saveRefusal(plan: Plan): string {
  return planJson(plan).length > PLAN_JSON_MAX ? "Your plan is too large to save. Close or re-place some actions first." : "";
}

// ---- raised by you, held by others (P4) --------------------------------------

/** Open actions the person raised that someone else holds: found from
 *  who raised each action, nothing stored. An action they hold a part
 *  of is their own and is in their lists already. */
export function heldByOthers(raised: LtkAction[], whoId: string): LtkAction[] {
  return raised
    .filter((a) => a.status !== "done" && a.status !== "cancelled" && a.assignees.length > 0 && !a.assignees.some((x) => x.whoId === whoId))
    .sort(byDue);
}

/** Say a day as "5 Jan", with the year when it is not this one. */
export function dayWords(iso: string, today: string): string {
  if (!ISO_DAY.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const year = today.slice(0, 4) === iso.slice(0, 4) ? "" : ` ${y}`;
  return `${d} ${months[(m ?? 1) - 1]}${year}`;
}
