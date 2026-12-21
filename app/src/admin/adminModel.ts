// The admin table's rules (issue review 2026-12-21, issues 2 and 11):
// one year's priorities, each with its initiatives under it, for a site
// or super admin putting a year in order. PURE.
//
// The table is a second SURFACE for what the priority's popup and the
// initiative's one form change; it has no write of its own. These rules
// only decide what is listed, in what order, and what is counted.

import type { Initiative } from "../improvement/initiativeModel";
import type { Priority } from "../priorities/model";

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
  /** Its actions, open ones first. */
  actions: AdminAction[];
  openActions: number;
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
  /** Only initiatives with no open action. */
  noOpenActions: boolean;
}

export const NO_FILTER: AdminFilter = { typed: "", org: "", pillarId: "", noOpenActions: false };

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

/** The table narrowed. A priority stays when it matches, or when one of
 *  its initiatives does (then only those show under it); with nothing
 *  typed and "no open actions" ticked, a priority with no such
 *  initiative goes. */
export function filterAdminTable(t: AdminTable, f: AdminFilter, rolesOf: (i: Initiative) => string): AdminTable {
  const words = f.typed.trim().toLowerCase().split(/\s+/).filter((w) => w !== "");
  const initOk = (r: AdminInitiativeRow): boolean => {
    const i = r.initiative;
    if (f.noOpenActions && r.openActions > 0) return false;
    if (f.org !== "" && orgLine(i.org) !== f.org && !(i.alsoOrgs ?? []).some((o) => orgLine(o) === f.org)) return false;
    return words.length === 0 || has(`${i.title} ${orgLine(i.org)} ${rolesOf(i)}`, words);
  };
  const priorities: AdminPriorityRow[] = [];
  for (const row of t.priorities) {
    const p = row.priority;
    if (f.pillarId !== "" && row.pillarId !== f.pillarId) continue;
    const ownOrg = f.org === "" || orgLine(p.org) === f.org;
    const ownWords = words.length === 0 || has(`${p.statement} ${p.ownerName} ${orgLine(p.org)} ${row.pillarName}`, words);
    const inits = row.initiatives.filter(initOk);
    // the priority's own match keeps all of its initiatives the other filters allow
    const kept = ownOrg && ownWords ? row.initiatives.filter((r) => !f.noOpenActions || r.openActions === 0) : inits;
    const narrowed = words.length > 0 || f.org !== "" || f.noOpenActions;
    if (ownOrg && ownWords && !f.noOpenActions) priorities.push({ ...row, initiatives: kept });
    else if (kept.length > 0 || (!narrowed && ownOrg)) priorities.push({ ...row, initiatives: kept });
  }
  return { priorities, unlinked: f.pillarId !== "" ? [] : t.unlinked.filter(initOk) };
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
  const inits = (list: AdminInitiativeRow[]) => [...list].sort((a, b) => cmp(iKey(a), iKey(b)) * s.dir || cmp(a.initiative.title, b.initiative.title));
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
