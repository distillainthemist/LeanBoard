// The admin table's rules (issue review 2026-12-21, issues 2 and 11):
// one year's priorities, each with its initiatives under it, for a site
// or super admin putting a year in order. PURE.
//
// The table is a second SURFACE for what the priority's popup and the
// initiative's one form change; it has no write of its own. These rules
// only decide what is listed, in what order, and what is counted.

import type { Initiative } from "../improvement/initiativeModel";
import type { Priority } from "../priorities/model";
import { duplicateAction, type ActionComment, type LtkAction } from "../../../shared/schema/actions";
import { newId } from "../../../shared/schema/id";

export interface AdminAction {
  id: string;
  /** What is to be done. */
  what: string;
  who: string;
  due: string;
  /** "open", "done" or "cancelled", for the list's state word. */
  state: "open" | "done" | "cancelled";
  late: boolean;
  hold: boolean;
}

export interface AdminInitiativeRow {
  initiative: Initiative;
  /** Its actions, open ones first. ALL of them, whatever is filtered:
   *  the count cell is read from this. */
  actions: AdminAction[];
  openActions: number;
  /** The actions a filter left to LIST (issue 15, 2026-12-24): set when
   *  the "Actions" filter names a state, or typed words found actions.
   *  The initiative then stands open and lists only these. Absent: all
   *  of them, and the row is opened by hand. */
  shown?: AdminAction[];
}

export interface AdminPriorityRow {
  priority: Priority;
  /** The sub-pillar it stands under in the year ("" = none). */
  pillarId: string;
  pillarName: string;
  initiatives: AdminInitiativeRow[];
}

export interface AdminTable {
  priorities: AdminPriorityRow[];
  /** Initiatives of the year linked to no priority listed. */
  unlinked: AdminInitiativeRow[];
}

const yearNo = (period: string): number => {
  const m = /\d{4}/.exec(period);
  return m ? Number(m[0]) : NaN;
};

/** Does a priority belong to the year's list? It began in or before the
 *  year and is still open, or it ended in or after it. Archived and
 *  retired ones are not an administrator's year. */
export function priorityInYear(p: Pick<Priority, "period" | "toPeriod" | "status">, year: string): boolean {
  if (p.status === "archived" || p.status === "retired") return false;
  const y = yearNo(year);
  const from = yearNo(p.period);
  if (!Number.isFinite(y)) return true;
  if (Number.isFinite(from) && from > y) return false;
  if (p.status === "completed") {
    const end = yearNo(p.toPeriod !== "" ? p.toPeriod : p.period);
    return !Number.isFinite(end) || end >= y;
  }
  return true;
}

/** …and an initiative: active from its start year on, or completed in
 *  or after the year. Archived ones are left out. */
export function initiativeInYear(i: Pick<Initiative, "period" | "toPeriod" | "status">, year: string): boolean {
  if (i.status === "archived") return false;
  const y = yearNo(year);
  const from = yearNo(i.period);
  if (!Number.isFinite(y)) return true;
  if (Number.isFinite(from) && from > y) return false;
  if (i.status === "completed") {
    const end = yearNo(i.toPeriod !== "" ? i.toPeriod : i.period);
    return !Number.isFinite(end) || end >= y;
  }
  return true;
}

export interface AdminInput {
  year: string;
  priorities: Priority[];
  initiatives: Initiative[];
  /** An initiative's actions, already worded for the list. */
  actionsOf: (i: Initiative) => AdminAction[];
  /** A priority's sub-pillar in the year: its id and its name. */
  pillarOf: (p: Priority) => { id: string; name: string };
}

const initRow = (i: Initiative, actionsOf: AdminInput["actionsOf"]): AdminInitiativeRow => {
  const actions = [...actionsOf(i)].sort((a, b) => (a.state === b.state ? (a.due || "9999") < (b.due || "9999") ? -1 : 1 : a.state === "open" ? -1 : b.state === "open" ? 1 : 0));
  return { initiative: i, actions, openActions: actions.filter((a) => a.state === "open").length };
};

/** The year's table: each priority with the initiatives linked to it
 *  (an initiative linked to two shows under both), then the initiatives
 *  linked to none of the priorities listed. */
export function buildAdminTable(inp: AdminInput): AdminTable {
  const priorities = inp.priorities.filter((p) => priorityInYear(p, inp.year));
  const inits = inp.initiatives.filter((i) => initiativeInYear(i, inp.year));
  const listed = new Set(priorities.map((p) => p.id));
  const rows = new Map(inits.map((i) => [i.id, initRow(i, inp.actionsOf)]));
  return {
    priorities: priorities.map((p) => {
      const pl = inp.pillarOf(p);
      return { priority: p, pillarId: pl.id, pillarName: pl.name, initiatives: inits.filter((i) => i.priorities.some((l) => l.priorityId === p.id)).map((i) => rows.get(i.id)!) };
    }),
    unlinked: inits.filter((i) => !i.priorities.some((l) => listed.has(l.priorityId))).map((i) => rows.get(i.id)!),
  };
}

export interface AdminFilter {
  /** Words typed: every one must be found. */
  typed: string;
  /** An organisation's name as the table writes it ("" = any). */
  org: string;
  /** A sub-pillar id ("" = any). */
  pillarId: string;
  /** What the "Actions" filter asks (issue 15, 2026-12-24; it replaced
   *  the "No open actions" tick): "" = all. A STATE keeps the initiatives
   *  that have such an action; the last two ask about the initiative. */
  actions: ActionsFilter;
}

export type ActionsFilter = "" | "open" | "late" | "hold" | "done" | "noOpen" | "none";

/** The filter's choices, in the order they are offered. The table keeps
 *  its own words for an action's state: there is no "In progress" or
 *  "Not started" (said to Ben, 2026-12-24). */
export const ACTIONS_FILTERS: [ActionsFilter, string][] = [
  ["", "All actions"],
  ["open", "Open"],
  ["late", "Late"],
  ["hold", "On hold"],
  ["done", "Done"],
  ["noOpen", "No open actions"],
  ["none", "No actions"],
];

/** Does an action answer a STATE of the filter? Open is every action
 *  not yet done, a late one and one on hold included, as the count cell
 *  counts them. */
export function actionInState(a: AdminAction, f: ActionsFilter): boolean {
  switch (f) {
    case "open":
      return a.state === "open";
    case "late":
      return a.late;
    case "hold":
      return a.state === "open" && a.hold;
    case "done":
      return a.state === "done";
    default:
      return true;
  }
}

const isState = (f: ActionsFilter): boolean => f === "open" || f === "late" || f === "hold" || f === "done";

export const NO_FILTER: AdminFilter = { typed: "", org: "", pillarId: "", actions: "" };

/** An organisation as one line: "Weipa · Mine · Pit 2". */
export function orgLine(o: { company?: string; site: string; department: string; area: string }): string {
  const parts = [o.site, o.department, o.area].filter((x) => x !== "");
  return parts.length > 0 ? parts.join(" · ") : (o.company ?? "");
}

/** An initiative's people, role by role: "Owner: Ann · Sponsor: Bob". */
export function rolesLine(roles: Initiative["roles"], label: (roleKey: string) => string): string {
  return Object.entries(roles)
    .filter(([, people]) => people.length > 0)
    .map(([key, people]) => `${label(key)}: ${people.map((p) => p.who).join(", ")}`)
    .join(" · ");
}

const has = (hay: string, words: string[]): boolean => {
  const h = hay.toLowerCase();
  return words.every((w) => h.includes(w));
};

/** One initiative against the filter: null = it goes; otherwise the row
 *  as it is listed. `useWords` false leaves the typed words out (under a
 *  priority that matched them itself).
 *
 *  Typed words are looked for in the initiative AND in each action (what
 *  is to be done, and who holds it). Where they find actions, those are
 *  what is listed, so a person's name shows that person's actions and
 *  not the nine others of the same initiative. */
function narrowInitiative(r: AdminInitiativeRow, f: AdminFilter, words: string[], rolesOf: (i: Initiative) => string, useWords: boolean): AdminInitiativeRow | null {
  const i = r.initiative;
  if (f.org !== "" && orgLine(i.org) !== f.org && !(i.alsoOrgs ?? []).some((o) => orgLine(o) === f.org)) return null;
  if (f.actions === "noOpen" && r.openActions > 0) return null;
  if (f.actions === "none" && r.actions.length > 0) return null;
  const state = isState(f.actions);
  const inState = state ? r.actions.filter((a) => actionInState(a, f.actions)) : r.actions;
  if (state && inState.length === 0) return null;
  if (!useWords || words.length === 0) return state ? { ...r, shown: inState } : r;
  const byWords = inState.filter((a) => has(`${a.what} ${a.who}`, words));
  if (byWords.length > 0) return { ...r, shown: byWords };
  if (!has(`${i.title} ${orgLine(i.org)} ${rolesOf(i)}`, words)) return null;
  return state ? { ...r, shown: inState } : r;
}

/** The table narrowed. A priority stays when it matches, or when one of
 *  its initiatives does (then only those show under it); with the
 *  "Actions" filter set, a priority with no such initiative goes. */
export function filterAdminTable(t: AdminTable, f: AdminFilter, rolesOf: (i: Initiative) => string): AdminTable {
  const words = f.typed.trim().toLowerCase().split(/\s+/).filter((w) => w !== "");
  const narrow = (list: AdminInitiativeRow[], useWords: boolean): AdminInitiativeRow[] => list.map((r) => narrowInitiative(r, f, words, rolesOf, useWords)).filter((r): r is AdminInitiativeRow => r !== null);
  const priorities: AdminPriorityRow[] = [];
  for (const row of t.priorities) {
    const p = row.priority;
    if (f.pillarId !== "" && row.pillarId !== f.pillarId) continue;
    const ownOrg = f.org === "" || orgLine(p.org) === f.org;
    const ownWords = words.length === 0 || has(`${p.statement} ${p.ownerName} ${orgLine(p.org)} ${row.pillarName}`, words);
    const own = ownOrg && ownWords;
    // the priority's own match keeps every initiative the other filters
    // allow; one the words find by themselves is still listed as found
    const kept = own
      ? row.initiatives.map((r) => narrowInitiative(r, f, words, rolesOf, true) ?? narrowInitiative(r, f, words, rolesOf, false)).filter((r): r is AdminInitiativeRow => r !== null)
      : narrow(row.initiatives, true);
    const narrowed = words.length > 0 || f.org !== "" || f.actions !== "";
    if (own && f.actions === "") priorities.push({ ...row, initiatives: kept });
    else if (kept.length > 0 || (!narrowed && ownOrg)) priorities.push({ ...row, initiatives: kept });
  }
  return { priorities, unlinked: f.pillarId !== "" ? [] : narrow(t.unlinked, true) };
}

export type AdminSortKey = "title" | "owner" | "pillar" | "start" | "end" | "org" | "count";
export interface AdminSort {
  key: AdminSortKey;
  dir: 1 | -1;
}

const cmp = (a: string | number, b: string | number): number => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { sensitivity: "base", numeric: true }));

/** The table in order: the priorities by the chosen column, and each
 *  priority's initiatives by the same column where they have it (title,
 *  start, organisation, count; otherwise by title). */
export function sortAdminTable(t: AdminTable, s: AdminSort | null): AdminTable {
  if (s === null) return t;
  const pKey = (r: AdminPriorityRow): string | number => {
    const p = r.priority;
    switch (s.key) {
      case "owner":
        return p.ownerName;
      case "pillar":
        return r.pillarName;
      case "start":
        return p.period;
      case "end":
        return p.plannedEnd !== "" ? p.plannedEnd : p.toPeriod;
      case "org":
        return orgLine(p.org);
      case "count":
        return r.initiatives.length;
      default:
        return p.statement;
    }
  };
  const iKey = (r: AdminInitiativeRow): string | number => {
    const i = r.initiative;
    switch (s.key) {
      case "start":
        return i.period;
      case "org":
        return orgLine(i.org);
      case "count":
        return r.openActions;
      default:
        return i.title;
    }
  };
  // under the People heading an initiative's actions stand by who holds
  // them (issue 15): nobody last, then by due date
  const byWho = (list: AdminAction[]): AdminAction[] => [...list].sort((a, b) => (a.who === "" ? 1 : b.who === "" ? -1 : cmp(a.who, b.who) * s.dir) || cmp(a.due || "9999", b.due || "9999"));
  const acts = (r: AdminInitiativeRow): AdminInitiativeRow => (s.key !== "owner" ? r : { ...r, actions: byWho(r.actions), ...(r.shown ? { shown: byWho(r.shown) } : {}) });
  const inits = (list: AdminInitiativeRow[]) => [...list].sort((a, b) => cmp(iKey(a), iKey(b)) * s.dir || cmp(a.initiative.title, b.initiative.title)).map(acts);
  return {
    priorities: [...t.priorities].sort((a, b) => cmp(pKey(a), pKey(b)) * s.dir || cmp(a.priority.statement, b.priority.statement)).map((r) => ({ ...r, initiatives: inits(r.initiatives) })),
    unlinked: inits(t.unlinked),
  };
}

/** The organisations the table can be narrowed to: every one a row
 *  stands at, in name order. */
export function orgChoices(t: AdminTable): string[] {
  const set = new Set<string>();
  for (const r of t.priorities) {
    set.add(orgLine(r.priority.org));
    for (const x of r.initiatives) set.add(orgLine(x.initiative.org));
  }
  for (const x of t.unlinked) set.add(orgLine(x.initiative.org));
  set.delete("");
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** "12 priorities · 31 initiatives · 4 with no priority". */
export function tallyWords(t: AdminTable): string {
  const inits = new Set<string>();
  for (const r of t.priorities) for (const x of r.initiatives) inits.add(x.initiative.id);
  for (const x of t.unlinked) inits.add(x.initiative.id);
  const n = t.priorities.length;
  return [`${n} priorit${n === 1 ? "y" : "ies"}`, `${inits.size} initiative${inits.size === 1 ? "" : "s"}`, ...(t.unlinked.length > 0 ? [`${t.unlinked.length} with no priority`] : [])].join(" · ");
}

/** Close an initiative from the table: what the confirmation says. */
export function closeWords(title: string, openActions: number): { title: string; note: string; confirmLabel: string } {
  return {
    title: "Close this initiative?",
    note:
      openActions > 0
        ? `“${title}” moves to Completed, and its ${openActions === 1 ? "one open action is" : `${openActions} open actions are`} closed with it. It can be reopened from its board; the actions stay closed.`
        : `“${title}” moves to Completed. It has no open action. It can be reopened from its board.`,
    confirmLabel: "Close initiative",
  };
}

// ---- a ticked set of actions (issue review 2026-12-24, issues 16, 4, 6) ------

/** The one button over a ticked set. It says what is ticked and opens a
 *  menu; "Move 3 actions to…" read as cut-off text (issue 6). */
export function tickedWords(n: number): string {
  return `${n} action${n === 1 ? "" : "s"} ticked ▾`;
}

/** Can a ticked action be closed, or closed and copied? In the table's
 *  own words: it reads Open, Late or On hold. One that reads Done (done,
 *  or finished and waiting for its endorser) or Cancelled is left. */
export function closable(a: Pick<LtkAction, "status">): boolean {
  return a.status !== "done" && a.status !== "verify" && a.status !== "cancelled";
}

/** "Close" over a ticked set: what the one question says. */
export function closeSetWords(open: number, left: number): { title: string; note: string; confirmLabel: string } {
  const leftWords = left > 0 ? ` ${left === 1 ? "One is" : `${left} are`} already done or cancelled and ${left === 1 ? "is" : "are"} left as ${left === 1 ? "it is" : "they are"}.` : "";
  return {
    title: open === 1 ? "Close this action?" : `Close these ${open} actions?`,
    note: `${open === 1 ? "It is" : "Each is"} marked done, with every person's part.${leftWords} An action can be reopened from its own dialog.`,
    confirmLabel: open === 1 ? "Close action" : `Close ${open} actions`,
  };
}

/** What is said after a close, or a close and copy. */
export function closedWords(closed: number, left: number, copiedTo = ""): string {
  const n = `${closed} action${closed === 1 ? "" : "s"}`;
  const first = copiedTo !== "" ? `${n} closed and copied to “${copiedTo}”.` : `${n} closed.`;
  return left > 0 ? `${first} ${left} already done or cancelled: untouched.` : first;
}

/** An initiative as the comments name it: its title and its start year. */
export function initiativeWithYear(i: Pick<Initiative, "title" | "period">): string {
  return i.period !== "" ? `“${i.title}” (${i.period})` : `“${i.title}”`;
}

/** The second line of an initiative in "which initiative?": where it
 *  stands and the year it starts, so that next year's can be told from
 *  this year's of the same name. */
export function initiativeSub(i: Pick<Initiative, "org" | "period">): string {
  return [orgLine(i.org), i.period].filter((x) => x !== "").join(" · ");
}

const comment = (by: { whoId: string; who: string }, text: string, today: string, nowIso: string): ActionComment => ({ whoId: by.whoId, who: by.who, when: today, at: nowIso, id: newId("c"), text });

/** The comment left on an action closed because its work goes on under
 *  another initiative. */
export function continuedInComment(by: { whoId: string; who: string }, to: Pick<Initiative, "title" | "period">, today: string, nowIso: string): ActionComment {
  return comment(by, `Closed here. Continued in ${initiativeWithYear(to)}.`, today, nowIso);
}

/** The COPY of an action that goes on under another initiative (Ben,
 *  2026-12-24: "a close and copy function"; what it carries, "Option 1").
 *  Built on the dialog's own Duplicate, with what this adds: every
 *  person's part AS IT STANDS, every comment with its author and day,
 *  who raised it, and one new comment saying where it came from. Left on
 *  the original: attachments, the reschedule history, any escalation,
 *  and who was told of a comment. The LINK is not set here: the caller
 *  applies `applyLink`, the one rule. */
export function continuedCopy(src: LtkAction, by: { whoId: string; who: string }, from: Pick<Initiative, "title" | "period"> | null, today: string, nowIso: string): LtkAction {
  const copy = duplicateAction(src);
  copy.assignees = src.assignees.map((x) => ({ ...x }));
  copy.comments = src.comments.map((c) => {
    const { told: _told, ...rest } = c;
    return { ...rest, id: newId("c") };
  });
  copy.comments.push(comment(by, from ? `Continued from ${initiativeWithYear(from)}.` : "Continued from an earlier action.", today, nowIso));
  copy.escalated = false;
  if (src.createdBy !== undefined && src.createdBy !== "") copy.createdBy = src.createdBy;
  return copy;
}
