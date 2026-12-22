// A PROBLEM (cards proposal 2026-12-15, piece 3). The middle rung of the
// ladder: an action that did not resolve the issue is made a problem,
// with a plan; a problem too large for that is made an initiative.
//
// A problem is a light kind of INITIATIVE — the same row
// (`ben_ltkinitiative`), marked `kind: "problem"`, which the initiative
// screens never see until it is made one (the one read,
// `listInitiatives`, leaves it out). Its own fields are FIXED — the same
// at every site, so a flagged problem reads the same to the level above
// — and live in `Initiative.problem`, which stays once it is an
// initiative: the mark that it began as a problem, and its history.
//
// What the row itself carries: the issue (`title`, and `description` in
// full), its organisation down to area (`org`), its owner
// (`roles.owner`), its flag and note, its updates (the event trail) and
// its attachments. Pure: no DOM, no store.

import { ActionPdca, ACTION_PDCA } from "../../../shared/schema/actions";
import { OrgRef, orgFromKey, orgKey, orgRef, orgWithin, sameOrg } from "../../../shared/schema/orgAddress";
import type { Initiative } from "../improvement/initiativeModel";
import { parseFlag, ProblemFlag } from "./flag";

export interface ProblemData {
  /** Its number for life, counted per site; 0 = not numbered yet. */
  no: number;
  /** A category's key (`ProblemCategory.key`). */
  category: string;
  /** What is being done to contain it, in words. */
  containment: string;
  /** What will stop it recurring, in words. */
  countermeasure: string;
  /** When it should be resolved by (yyyy-mm-dd), "" = none. */
  due: string;
  /** Set by hand, by whoever is working it — never worked out from its
   *  actions. The action's six states and the same disc. */
  pdca: ActionPdca;
  /** The day it was raised (yyyy-mm-dd). */
  raisedOn: string;
  raisedBy: { whoId: string; who: string };
  /** The organisation that RAISED it (a key, a team's included) — kept
   *  apart from who owns it now. One idea, four jobs: a team's problem
   *  made an initiative still shows on the team's list; one assigned
   *  down says where it came from; one flagged says whose it is; one
   *  raised on a shared board carries the team on shift. */
  raisedAt: string;
  /** The team that OWNS it ("" = its area, department or site): the
   *  row's own organisation stops at area. */
  team: string;
  /** The day it was closed, "" while open. */
  closedOn: string;
  /** The day it was made an initiative, "" while a problem. */
  madeInitiativeOn: string;
  /** How many updates it has, and the latest — STAMPED on the problem as
   *  an update is added, so a list of problems is one read and not one
   *  read a row (the initiative's `lastUpdateAt` precedent). The trail
   *  itself is the row's events. */
  updates: number;
  lastUpdate: { text: string; at: string; who: string } | null;
  /** The ACTIONS under it (stage C), each under its containment or its
   *  countermeasure. The link is kept HERE and nowhere on the action:
   *  an action stays where it was raised (its card, its people's My
   *  day), and an action already on a meeting's card can be put under a
   *  problem without becoming anything else. (The proposal had the
   *  action's `initiativeId` carry it; the code reads that as "this is
   *  an initiative's action, and no ritual's" — one link at most.) */
  actions: ProblemActionRef[];
  /** Its flag: a request for support that has gone up the tree, a level
   *  at a time (stage D, `flag.ts`). null = not flagged. */
  flag: ProblemFlag | null;
  /** The organisations that assigned it DOWN (keys), oldest first — each
   *  still follows it on its own list. */
  passedBy: string[];
}

export type ProblemPart = "containment" | "countermeasure";
export interface ProblemActionRef {
  /** The action's id. */
  id: string;
  under: ProblemPart;
}

export interface ProblemCategory {
  key: string;
  label: string;
  /** No longer offered for a new problem; still shown on those that
   *  carry it. A category in use is retired, never deleted. */
  retired?: boolean;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const day = (v: unknown): string => (/^\d{4}-\d{2}-\d{2}/.test(str(v)) ? str(v).slice(0, 10) : "");

/** A problem's own fields from their stored JSON; null when the row
 *  holds none (an initiative that never was a problem). Never throws. */
export function parseProblem(raw: string | null | undefined): ProblemData | null {
  const t = (raw ?? "").trim();
  if (t === "") return null;
  let o: Record<string, unknown>;
  try {
    const v = JSON.parse(t) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    o = v as Record<string, unknown>;
  } catch {
    return null;
  }
  const by = (o.raisedBy && typeof o.raisedBy === "object" ? o.raisedBy : {}) as Record<string, unknown>;
  const pdca = str(o.pdca) as ActionPdca;
  const no = Number(o.no);
  return {
    no: Number.isInteger(no) && no > 0 ? no : 0,
    category: str(o.category),
    containment: typeof o.containment === "string" ? o.containment : "",
    countermeasure: typeof o.countermeasure === "string" ? o.countermeasure : "",
    due: day(o.due),
    pdca: ACTION_PDCA.includes(pdca) ? pdca : "plan",
    raisedOn: day(o.raisedOn),
    raisedBy: { whoId: str(by.whoId), who: str(by.who) },
    raisedAt: str(o.raisedAt),
    team: str(o.team),
    closedOn: day(o.closedOn),
    madeInitiativeOn: day(o.madeInitiativeOn),
    updates: Number.isInteger(Number(o.updates)) && Number(o.updates) > 0 ? Number(o.updates) : 0,
    lastUpdate: lastUpdateOf(o.lastUpdate),
    actions: actionRefsOf(o.actions),
    flag: parseFlag(o.flag),
    passedBy: Array.isArray(o.passedBy) ? [...new Set(o.passedBy.filter((x): x is string => typeof x === "string" && x !== ""))] : [],
  };
}

function actionRefsOf(v: unknown): ProblemActionRef[] {
  if (!Array.isArray(v)) return [];
  const out: ProblemActionRef[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const id = str(o.id);
    if (id === "" || out.some((r) => r.id === id)) continue;
    out.push({ id, under: o.under === "countermeasure" ? "countermeasure" : "containment" });
  }
  return out;
}

function lastUpdateOf(v: unknown): ProblemData["lastUpdate"] {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const text = str(o.text);
  return text === "" ? null : { text, at: str(o.at), who: str(o.who) };
}

/** The stamp an update leaves on its problem: the line kept short. */
export function stampUpdate(p: ProblemData, u: { text: string; at: string; who: string }, count: number): ProblemData {
  const t = u.text.trim().replace(/\s+/g, " ");
  return { ...p, updates: count, lastUpdate: { text: t.length > 240 ? `${t.slice(0, 239).trimEnd()}…` : t, at: u.at, who: u.who } };
}

export function serializeProblem(p: ProblemData): string {
  return JSON.stringify(p);
}

/** "P-0142": how a problem is referred to in a meeting. "" unnumbered. */
export function problemNo(no: number): string {
  return no > 0 ? `P-${String(no).padStart(4, "0")}` : "";
}

/** The next number at a site: its highest plus one. Two problems raised
 *  at one site in the same moment can be given the same number — the
 *  table has no column that counts for itself; told to Ben 2026-12-15. */
export function nextProblemNo(all: Pick<Initiative, "org" | "problem">[], site: string): number {
  return all.reduce((hi, i) => (i.org.site === site && i.problem && i.problem.no > hi ? i.problem.no : hi), 0) + 1;
}

/** The title a row carries for an issue: its first line, kept short. */
export function titleOfIssue(issue: string): string {
  const first = issue.trim().split(/\r?\n/)[0].trim();
  return first.length > 120 ? `${first.slice(0, 119).trimEnd()}…` : first;
}

/** Still a problem (not yet made an initiative). */
export const isProblem = (i: Pick<Initiative, "kind">): boolean => i.kind === "problem";
/** Began as a problem — one still, or an initiative now. */
export const beganAsProblem = (i: Pick<Initiative, "problem">): boolean => i.problem !== undefined && i.problem !== null;

/** Open: a problem not closed, or the initiative it became while that
 *  is active. */
export function problemOpen(i: Pick<Initiative, "kind" | "problem" | "status">): boolean {
  if (!i.problem) return false;
  return isProblem(i) ? i.problem.pdca !== "closed" : i.status === "active";
}

/** The organisation that owns it, down to its team. */
export function problemOrg(i: Pick<Initiative, "org" | "problem">): OrgRef {
  return orgRef(i.org.company, i.org.site, i.org.department, i.org.area, i.org.area !== "" ? (i.problem?.team ?? "") : "");
}

/** Where it was raised, or its owner where that was never recorded. */
export function raisedOrg(i: Pick<Initiative, "org" | "problem">): OrgRef {
  const k = i.problem?.raisedAt ?? "";
  return k !== "" ? orgFromKey(k) : problemOrg(i);
}

export interface ProblemView {
  i: Initiative;
  /** Why it is on this organisation's list: it owns it; it was FLAGGED
   *  to it from below; or it raised it, or passed it on, and another
   *  owns it now. */
  why: "own" | "flagged" | "raised";
}

/** An organisation's list: what it OWNS; what is FLAGGED to it from the
 *  level below; and what it RAISED or assigned down that is now
 *  another's — one problem seen from more than one place. */
export function problemsOf(all: Initiative[], org: OrgRef): ProblemView[] {
  const key = orgKey(org);
  const out: ProblemView[] = [];
  for (const i of all) {
    const p = i.problem;
    if (!p) continue;
    if (orgKey(problemOrg(i)) === key) out.push({ i, why: "own" });
    else if ((p.flag?.steps ?? []).some((s) => s.org === key)) out.push({ i, why: "flagged" });
    else if (orgKey(raisedOrg(i)) === key || p.passedBy.includes(key)) out.push({ i, why: "raised" });
  }
  return out;
}

/** What stops a problem being saved; empty = it may be. Category and
 *  issue are required, as Action, Who and Due are on an action. */
export function problemErrors(p: { issue: string; category: string }): string[] {
  const errs: string[] = [];
  if (p.issue.trim() === "") errs.push("Say what the issue is.");
  if (p.category === "") errs.push("Choose a category.");
  return errs;
}

/** The company's categories from their stored list; never throws. */
export function parseCategories(v: unknown): ProblemCategory[] {
  if (!Array.isArray(v)) return [];
  const out: ProblemCategory[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const key = str(o.key);
    const label = str(o.label);
    if (key === "" || label === "" || out.some((c) => c.key === key)) continue;
    out.push(o.retired === true ? { key, label, retired: true } : { key, label });
  }
  return out;
}

/** The categories a NEW choice is made from: the live ones, and the one
 *  the problem already carries even if it has since been retired. */
/** `only` is the set a CARD shows (its category filter; issue review
 *  2026-12-22, issue 2): from such a card the choice is among those,
 *  so a problem raised there cannot be given a category the card then
 *  hides. Empty = every category. Where none of the card's is live any
 *  more, all are offered: a problem must still be raisable. */
export function categoriesOnOffer(all: ProblemCategory[], current: string, only: string[] = []): ProblemCategory[] {
  const live = all.filter((c) => c.retired !== true || c.key === current);
  if (only.length === 0 || !live.some((c) => only.includes(c.key))) return live;
  return live.filter((c) => only.includes(c.key) || c.key === current);
}

/** The category a NEW problem starts with: the one on offer when there
 *  is exactly one (a card set to a single category), else none. */
export function startingCategory(offered: ProblemCategory[]): string {
  return offered.length === 1 ? offered[0].key : "";
}

export const categoryLabel = (all: ProblemCategory[], key: string): string => all.find((c) => c.key === key)?.label ?? key;

/** A key for a new category: its label, slugged, made unique. */
export function categoryKey(label: string, taken: string[]): string {
  const base = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "category";
  let k = base;
  for (let n = 2; taken.includes(k); n++) k = `${base}-${n}`;
  return k;
}

/** The company's categories as stored — or the starters, for a company
 *  that has never set any (absent, not an empty list it chose). */
export function categoriesOf(stored: unknown): ProblemCategory[] {
  return stored === undefined || stored === null ? STARTER_CATEGORIES.map((c) => ({ ...c })) : parseCategories(stored);
}

/** Where the list starts for a company with none set. */
export const STARTER_CATEGORIES: ProblemCategory[] = ["Safety", "Quality", "Delivery", "Cost", "People"].map((label) => ({ key: label.toLowerCase(), label }));

// ---- the card: its filters, its marks, past problems (stage B) -------------

/** What a card is set to show; all empty = everything. Set in the
 *  card's settings, under "Card specific" (walk item 8). */
export interface ProblemFilters {
  /** Category keys; empty = every category. */
  categories: string[];
  /** Owners, by who id; empty = everyone's. */
  owners: string[];
  /** Only what was raised at this organisation or beneath it — leaves
   *  out what was assigned to it from above. */
  raisedHere: boolean;
  /** On a board several teams share: one team's only ("" = all). */
  team: string;
  /** Only what carries a flag. */
  flagged: boolean;
}

export const NO_FILTERS: ProblemFilters = { categories: [], owners: [], raisedHere: false, team: "", flagged: false };

export function parseFilters(v: unknown): ProblemFilters {
  if (!v || typeof v !== "object" || Array.isArray(v)) return { ...NO_FILTERS };
  const o = v as Record<string, unknown>;
  const list = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === "string" && y !== ""))] : []);
  return { categories: list(o.categories), owners: list(o.owners), raisedHere: o.raisedHere === true, team: str(o.team), flagged: o.flagged === true };
}

export const filtersSet = (f: ProblemFilters): boolean => f.categories.length > 0 || f.owners.length > 0 || f.raisedHere || f.team !== "" || f.flagged;

/** The team a problem is MARKED with on an organisation's list: the
 *  team that owns it, or the team on shift where it was raised on a
 *  board several teams share. "" = none, or the list is that team's own. */
export function teamMark(i: Pick<Initiative, "org" | "problem">, at: OrgRef): string {
  if (at.team !== "") return "";
  const own = problemOrg(i).team;
  return own !== "" ? own : raisedOrg(i).team;
}

export function passesFilters(v: ProblemView, f: ProblemFilters, at: OrgRef): boolean {
  const p = v.i.problem;
  if (!p) return false;
  if (f.categories.length > 0 && !f.categories.includes(p.category)) return false;
  if (f.owners.length > 0 && !(v.i.roles.owner ?? []).some((o) => f.owners.includes(o.whoId))) return false;
  if (f.raisedHere && !orgWithin(raisedOrg(v.i), at)) return false;
  if (f.team !== "" && teamMark(v.i, at).toLowerCase() !== f.team.toLowerCase()) return false;
  if (f.flagged && p.flag === null) return false;
  return true;
}

/** "with Bake" — where a problem this organisation raised now sits;
 *  "from Weipa" — where one it owns was raised, when that is ABOVE it
 *  (a team's mark on a shared board is `teamMark`, not this). "" = its
 *  own, raised here. */
export function placeMark(v: ProblemView, at: OrgRef): { kind: "with" | "from"; org: OrgRef } | null {
  if (v.why === "raised") return { kind: "with", org: problemOrg(v.i) };
  // flagged to this level: the ⚑ column says whose it is
  if (v.why === "flagged") return null;
  const raised = raisedOrg(v.i);
  if (sameOrg(raised, problemOrg(v.i)) || orgWithin(raised, at)) return null;
  return { kind: "from", org: raised };
}

/** An organisation's PAST problems: closed, newest first. */
export function pastProblems(all: Initiative[], org: OrgRef): ProblemView[] {
  return problemsOf(all, org)
    .filter((v) => !problemOpen(v.i))
    .sort((a, b) => ((a.i.problem?.closedOn ?? "") < (b.i.problem?.closedOn ?? "") ? 1 : (a.i.problem?.closedOn ?? "") > (b.i.problem?.closedOn ?? "") ? -1 : (b.i.problem?.no ?? 0) - (a.i.problem?.no ?? 0)));
}

/** Does a problem match what was typed? Its number, issue, category,
 *  owner, containment and countermeasure are searched; every word must
 *  be found. */
export function matchesSearch(i: Initiative, categories: ProblemCategory[], query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) return true;
  const p = i.problem;
  const hay = [problemNo(p?.no ?? 0), String(p?.no ?? ""), i.title, i.description, categoryLabel(categories, p?.category ?? ""), ...(i.roles.owner ?? []).map((o) => o.who), p?.containment ?? "", p?.countermeasure ?? ""].join(" \u0001 ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** Late: open, with a due date before today. */
export const problemLate = (i: Pick<Initiative, "kind" | "problem" | "status">, today: string): boolean => problemOpen(i) && (i.problem?.due ?? "") !== "" && (i.problem?.due ?? "") < today;

// ---- the actions under a problem (stage C) ---------------------------------

/** What a list of problems needs of an action: enough to say whether it
 *  is done. (`LtkAction` fits; so does a test's plain object.) */
export interface ActionState {
  id: string;
  status: string;
}

/** Done, for a problem's count and its closing question: finished,
 *  awaiting endorsement, or cancelled — nothing is left to do on it. */
export const actionSettled = (a: ActionState): boolean => a.status === "done" || a.status === "verify" || a.status === "cancelled";

/** The problem's refs with an action put under a part — moved, if it was
 *  already under the other. */
export function withAction(refs: ProblemActionRef[], id: string, under: ProblemPart): ProblemActionRef[] {
  return [...refs.filter((r) => r.id !== id), { id, under }];
}

export function withoutAction(refs: ProblemActionRef[], id: string): ProblemActionRef[] {
  return refs.filter((r) => r.id !== id);
}

/** "2 of 3 done" for one part of a problem, over the actions that could
 *  be read (one that no longer exists, or that the viewer may not see,
 *  is not counted). "" = no actions under it. */
export function partTally(refs: ProblemActionRef[], under: ProblemPart, byId: Map<string, ActionState>): { done: number; of: number; text: string } {
  const mine = refs.filter((r) => r.under === under).flatMap((r) => (byId.has(r.id) ? [byId.get(r.id) as ActionState] : []));
  const done = mine.filter(actionSettled).length;
  return { done, of: mine.length, text: mine.length === 0 ? "" : `${done} of ${mine.length} done` };
}

/** The actions under a problem that are still open — what its closing
 *  question asks about. */
export function openActionsOf<T extends ActionState>(refs: ProblemActionRef[], byId: Map<string, T>): T[] {
  return refs.flatMap((r) => (byId.has(r.id) ? [byId.get(r.id) as T] : [])).filter((a) => !actionSettled(a));
}

/** The problem an action is under, if any — an action is under one at most. */
export function problemOfAction<T extends Pick<Initiative, "problem">>(all: T[], actionId: string): T | null {
  return all.find((i) => (i.problem?.actions ?? []).some((r) => r.id === actionId)) ?? null;
}

/** May an action be made a problem, by what it carries? One on a meeting
 *  board, or one with no board at all — never one that already belongs
 *  to something larger: an initiative's, or one raised on a priority
 *  (walk item 6). Whether it is already UNDER a problem is asked of the
 *  problems themselves (`problemOfAction`). */
export function mayBecomeProblem(a: { instanceId: string; initiativeId?: string; status: string }): boolean {
  if ((a.initiativeId ?? "") !== "") return false;
  if (a.status === "cancelled") return false;
  const k = a.instanceId;
  return !(k.startsWith("init-") || k.startsWith("improvement:") || k.startsWith("priority:"));
}

// ---- a problem made an initiative (stage E) ---------------------------------

/** A problem's own fields on the day it is made an initiative: they are
 *  its HISTORY from then on — the board runs the work. The day is
 *  marked; its team is dropped (an initiative stops at area); the
 *  organisation that owned it until now is remembered, so a team's
 *  problem still shows on the team's list though its area owns the
 *  initiative; and the flag that travelled the tree ends — the row's own
 *  flag, which the initiative keeps, carries it. */
export function madeInitiative(i: Pick<Initiative, "org" | "problem">, org: Initiative["org"], day: string): ProblemData | null {
  const p = i.problem;
  if (!p) return null;
  const was = orgKey(problemOrg(i));
  const now = orgKey(orgRef(org.company, org.site, org.department, org.area));
  return { ...p, madeInitiativeOn: day, team: "", flag: null, passedBy: was !== now && !p.passedBy.includes(was) ? [...p.passedBy, was] : p.passedBy };
}
