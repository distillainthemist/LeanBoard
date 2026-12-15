// A site's TEAMS (2026-12-15, docs/cards-proposal-2026-12-15.md, piece
// 1). A team is the fifth level of the organisation: it sits under an
// AREA, always — a strict tree, no gaps — and holds the daily-management
// set (boards, problems, messages, people). Priorities, initiatives and
// documents stop at area.
//
// Stored BESIDE the tree, not in it: a site's departments and areas keep
// the shape every build reads (`ben_departments`), and its teams are a
// list of their own (`ben_teams`). So a build from before teams sees
// none and is otherwise unaffected; no picker shows a team unless it
// asks for them; and the SharePoint Organisation term set, which is
// built from the tree, never receives one.
//
// A team carries its OWNERS (a leader, and a step-up if there is one)
// and its ROSTER: one of the site's patterns and its place in the
// rotation. A roster is optional — a plain Monday to Friday team has
// none, and that is normal.
// Pure: no DOM, no store.

import { OrgRef, orgRef } from "./orgAddress";

export interface TeamOwner {
  whoId: string;
  who: string;
}

export interface TeamDef {
  department: string;
  area: string;
  team: string;
  owners: TeamOwner[];
  /** The id of one of the site's roster patterns; "" = no roster. */
  pattern: string;
  /** Its place in that pattern's rotation ("A"); "" with no roster. */
  place: string;
}

export const TEAM_NAME_MAX = 100;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A site's teams from their stored JSON; never throws. An entry with no
 *  department, area or name is dropped, and so is a second team of the
 *  same name under one area. */
export function parseTeams(raw: string | null | undefined): TeamDef[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  let arr: unknown;
  try {
    arr = JSON.parse(t);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  const out: TeamDef[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const department = str(o.department);
    const area = str(o.area);
    const team = str(o.team);
    if (department === "" || area === "" || team === "") continue;
    if (out.some((x) => x.department === department && x.area === area && same(x.team, team))) continue;
    const owners: TeamOwner[] = [];
    if (Array.isArray(o.owners)) {
      for (const p of o.owners) {
        if (!p || typeof p !== "object") continue;
        const who = str((p as Record<string, unknown>).who);
        const whoId = str((p as Record<string, unknown>).whoId);
        if (who === "" && whoId === "") continue;
        if (owners.some((x) => (whoId !== "" && x.whoId === whoId) || (whoId === "" && same(x.who, who)))) continue;
        owners.push({ whoId, who });
      }
    }
    const pattern = str(o.pattern);
    out.push({ department, area, team, owners, pattern, place: pattern === "" ? "" : str(o.place) });
  }
  return out;
}

export function serializeTeams(list: TeamDef[]): string {
  return list.length === 0 ? "" : JSON.stringify(list);
}

/** The teams under one area, in their stored order. */
export function teamsOf(list: TeamDef[], department: string, area: string): TeamDef[] {
  return list.filter((t) => t.department === department && t.area === area);
}

/** A team's address. */
export function teamRef(company: string, site: string, t: Pick<TeamDef, "department" | "area" | "team">): OrgRef {
  return orgRef(company, site, t.department, t.area, t.team);
}

/**
 * Why a name cannot be given to a team under this area; "" = it can.
 * `except` is the team being renamed (its own name is not a clash).
 * A "|" is refused: it is what separates the parts of an organisation's
 * key, and a name holding one would be read as two parts.
 */
export function teamNameProblem(list: TeamDef[], department: string, area: string, name: string, except = ""): string {
  const n = name.trim();
  if (n === "") return "A team needs a name.";
  if (n.length > TEAM_NAME_MAX) return `A team's name can be ${TEAM_NAME_MAX} characters at most.`;
  if (n.includes("|")) return "A team's name cannot contain “|”.";
  if (teamsOf(list, department, area).some((t) => same(t.team, n) && !same(t.team, except))) return `${area} already has a team called “${n}”.`;
  return "";
}

/** A new team under an area, last in its list. The caller has asked
 *  `teamNameProblem` first; a name that cannot be given changes nothing. */
export function addTeam(list: TeamDef[], department: string, area: string, name: string): TeamDef[] {
  if (department === "" || area === "" || teamNameProblem(list, department, area, name) !== "") return list;
  return [...list, { department, area, team: name.trim(), owners: [], pattern: "", place: "" }];
}

export function renameTeam(list: TeamDef[], department: string, area: string, from: string, to: string): TeamDef[] {
  if (teamNameProblem(list, department, area, to, from) !== "") return list;
  return list.map((t) => (t.department === department && t.area === area && t.team === from ? { ...t, team: to.trim() } : t));
}

export function removeTeam(list: TeamDef[], department: string, area: string, team: string): TeamDef[] {
  return list.filter((t) => !(t.department === department && t.area === area && t.team === team));
}

/** One team changed in place (its owners, its roster). */
export function updateTeam(list: TeamDef[], department: string, area: string, team: string, change: (t: TeamDef) => TeamDef): TeamDef[] {
  return list.map((t) => (t.department === department && t.area === area && t.team === team ? change({ ...t, owners: [...t.owners] }) : t));
}

// ---- the tree changes above a team: its teams follow ----------------------

/** A department renamed: its teams go with it. */
export function teamsAfterDepartmentRename(list: TeamDef[], from: string, to: string): TeamDef[] {
  return list.map((t) => (t.department === from ? { ...t, department: to } : t));
}

/** An area renamed: its teams go with it. */
export function teamsAfterAreaRename(list: TeamDef[], department: string, from: string, to: string): TeamDef[] {
  return list.map((t) => (t.department === department && t.area === from ? { ...t, area: to } : t));
}

/** An area removed: a team cannot be left without one (a strict tree),
 *  so its teams go too. */
export function teamsAfterAreaRemoved(list: TeamDef[], department: string, area: string): TeamDef[] {
  return list.filter((t) => !(t.department === department && t.area === area));
}

export function teamsAfterDepartmentRemoved(list: TeamDef[], department: string): TeamDef[] {
  return list.filter((t) => t.department !== department);
}

/** Teams whose department or area is no longer in the tree — left by a
 *  save from a build that did not know about teams. Shown, never
 *  silently dropped. */
export function strandedTeams(list: TeamDef[], departments: { department: string; areas: string[] }[]): TeamDef[] {
  return list.filter((t) => !departments.some((d) => d.department === t.department && d.areas.includes(t.area)));
}

/** A rename made in the Organisation editor, in the order it was made:
 *  a department, an area (under `department`), or a team (under
 *  `department` and `area`) — each under the names its parents had AT
 *  THAT MOMENT. */
export interface PlaceRename {
  kind: "dept" | "area" | "team";
  site: string;
  department: string;
  area: string;
  oldName: string;
  newName: string;
}

/** Where a person sits after a run of renames, applied IN ORDER: a team
 *  renamed after its area was renamed was staged under the area's new
 *  name, and one renamed before it under the old — only the order makes
 *  both come out right. Returns the same object when nothing moved. */
export function placeAfterRenames<T extends { site: string; department: string; area: string; team: string }>(p: T, renames: PlaceRename[]): T {
  let { department, area, team } = p;
  for (const rn of renames) {
    if (rn.site !== p.site) continue;
    if (rn.kind === "dept") {
      if (department === rn.oldName) department = rn.newName;
    } else if (rn.kind === "area") {
      if (department === rn.department && area === rn.oldName) area = rn.newName;
    } else if (department === rn.department && area === rn.area && team !== "" && same(team, rn.oldName)) {
      team = rn.newName;
    }
  }
  return department === p.department && area === p.area && team === p.team ? p : { ...p, department, area, team };
}
