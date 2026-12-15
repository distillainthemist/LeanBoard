// A problem's FLAG, and assigning one DOWN (cards proposal 2026-12-15,
// piece 3, stage D; walk items 4 and 5).
//
// THE FLAG is a request for support that travels UP THE ORGANISATION
// TREE, one level at a time: a team's flag is seen by its area; the area
// presses "Flag onward" if it needs the department. Each level it has
// reached sees the problem on its own list, and acknowledges it in one
// tap. It is cleared from either side. No message is sent — the level
// above sees it at its next meeting, which is what the cadence is for.
//
// ASSIGNING DOWN is the reverse case, and need not mirror it: the level
// above has already decided where the work belongs, so it goes to any
// organisation beneath in one step. It is that organisation's at once —
// there is no declining; the receiver flags it if it needs help. Every
// organisation that passed it on can still follow it.
//
// Pure: no DOM, no store.

import { OrgRef, orgFromKey, orgKey, orgName, orgParent, orgRef } from "../../../shared/schema/orgAddress";
import type { Initiative } from "../improvement/initiativeModel";
import { ProblemData, problemOrg } from "./model";

type Who = { whoId: string; who: string };

export interface ProblemFlagStep {
  /** The organisation it was flagged TO (a key). */
  org: string;
  by: Who;
  at: string;
  /** Who acknowledged it there, and when; null until someone does. */
  ack: { whoId: string; who: string; at: string } | null;
}

export interface ProblemFlag {
  /** What support is needed: one line, required. */
  note: string;
  /** Each level it has reached, nearest first. Never empty. */
  steps: ProblemFlagStep[];
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const who = (v: unknown): Who => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { whoId: str(o.whoId), who: str(o.who) };
};

/** A flag from its stored shape; null when there is none. Never throws. */
export function parseFlag(v: unknown): ProblemFlag | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const steps: ProblemFlagStep[] = [];
  for (const s of Array.isArray(o.steps) ? o.steps : []) {
    if (!s || typeof s !== "object") continue;
    const x = s as Record<string, unknown>;
    const org = str(x.org);
    if (org === "" || steps.some((y) => y.org === org)) continue;
    const a = x.ack && typeof x.ack === "object" ? (x.ack as Record<string, unknown>) : null;
    steps.push({ org, by: who(x.by), at: str(x.at), ack: a ? { ...who(a), at: str(a.at) } : null });
  }
  return steps.length === 0 ? null : { note: str(o.note), steps };
}

/** The level a problem at `org` is flagged to: the one above — and only
 *  where that level has boards of its own. A SITE is the top: a company
 *  holds no meeting, so nothing above a site could ever show the flag. */
export function levelAbove(org: OrgRef): OrgRef | null {
  const up = orgParent(org);
  return up && up.site !== "" ? up : null;
}

/** Where pressing the flag (or "Flag onward") would send it next; null
 *  when it has reached the top. */
export function nextFlagTarget(i: Pick<Initiative, "org" | "problem">): OrgRef | null {
  const steps = i.problem?.flag?.steps ?? [];
  return levelAbove(steps.length === 0 ? problemOrg(i) : orgFromKey(steps[steps.length - 1].org));
}

/** The problem's fields with the flag raised one level — a first flag,
 *  or onward. The same fields when there is nowhere higher. */
export function flaggedUp(i: Pick<Initiative, "org" | "problem">, note: string, by: Who, at: string): ProblemData | null {
  const p = i.problem;
  const target = nextFlagTarget(i);
  if (!p || !target || note.trim() === "") return null;
  const step: ProblemFlagStep = { org: orgKey(target), by, at, ack: null };
  return { ...p, flag: { note: note.trim(), steps: [...(p.flag?.steps ?? []), step] } };
}

/** …acknowledged at one of the levels it has reached. */
export function acknowledged(p: ProblemData, org: string, by: Who, at: string): ProblemData {
  if (!p.flag) return p;
  return { ...p, flag: { ...p.flag, steps: p.flag.steps.map((s) => (s.org === org && s.ack === null ? { ...s, ack: { ...by, at } } : s)) } };
}

export const flagCleared = (p: ProblemData): ProblemData => ({ ...p, flag: null });

/** Has it been flagged to this organisation? */
export const flaggedTo = (i: Pick<Initiative, "problem">, org: string): boolean => (i.problem?.flag?.steps ?? []).some((s) => s.org === org);

/** What the ⚑ column says, seen from `at`: on a level it was flagged to,
 *  whose it is and whether THIS level has acknowledged; on its own
 *  list, how far it has gone and whether that level has. */
export function flagWords(i: Pick<Initiative, "org" | "problem">, at: OrgRef): { text: string; ack: string; mine: boolean; canAck: boolean; title: string } | null {
  const f = i.problem?.flag;
  if (!f) return null;
  const here = f.steps.find((s) => s.org === orgKey(at));
  const last = f.steps[f.steps.length - 1];
  const step = here ?? last;
  return {
    text: here ? `from ${orgName(problemOrg(i))}` : `to ${orgName(orgFromKey(last.org))}`,
    ack: step.ack ? `acknowledged by ${step.ack.who || "someone"}` : "",
    mine: here !== undefined,
    canAck: here !== undefined && here.ack === null,
    title: f.note,
  };
}

// ---- assigning down ----------------------------------------------------------

/** May `target` be given a problem that is `from`'s? Only an
 *  organisation BENEATH it: never itself, never above, never beside. */
export function isBeneath(target: OrgRef, from: OrgRef): boolean {
  if (orgKey(target) === orgKey(from)) return false;
  for (let up = orgParent(target); up; up = orgParent(up)) if (orgKey(up) === orgKey(from)) return true;
  return false;
}

/** A site's tree as stored (departments and their areas) with its teams,
 *  as the organisations beneath `from`, in tree order. */
export function orgsBeneath(from: OrgRef, departments: { department: string; areas: string[] }[], teams: { department: string; area: string; team: string }[]): OrgRef[] {
  const out: OrgRef[] = [];
  for (const d of departments) {
    out.push(orgRef(from.company, from.site, d.department));
    for (const a of d.areas) {
      out.push(orgRef(from.company, from.site, d.department, a));
      for (const t of teams) if (t.department === d.department && t.area === a) out.push(orgRef(from.company, from.site, d.department, a, t.team));
    }
  }
  return out.filter((o) => isBeneath(o, from));
}

/** The row's own organisation and its problem fields once assigned to
 *  `target`: it is theirs at once; the flag is dropped (the level above
 *  has acted); the organisation that passed it on is remembered, so it
 *  can still follow it. */
export function assignedTo(i: Pick<Initiative, "org" | "problem">, target: OrgRef): { org: Initiative["org"]; problem: ProblemData } | null {
  const p = i.problem;
  if (!p || !isBeneath(target, problemOrg(i))) return null;
  const was = orgKey(problemOrg(i));
  return {
    org: { company: target.company, site: target.site, department: target.department, area: target.area },
    problem: { ...p, team: target.area !== "" ? target.team : "", flag: null, passedBy: p.passedBy.includes(was) ? p.passedBy : [...p.passedBy, was] },
  };
}
