// A site's tree when a place is archived and when it comes back
// (2026-12-29), and which place an old name is most like. Pure.
//
// The tree is in the settings row (`ben_departments`, `ben_orgowners`,
// `ben_teams`): an archived place leaves it, and what it had there (its
// areas, its teams, who owned them) is kept on the place's own row, by
// names UNDER the place, so a parent renamed meanwhile changes nothing.

import { nameKey } from "../../../shared/schema/namedIds";
import type { OrgDepartment } from "../../../shared/schema/meeting";
import type { OrgRef } from "../../../shared/schema/orgAddress";
import type { TeamDef } from "../../../shared/schema/teams";
import type { SiteOwners } from "./config";

export interface SiteTree {
  departments: OrgDepartment[];
  owners: SiteOwners;
  teams: TeamDef[];
}

export interface Kept {
  areas: string[];
  owner?: SiteOwners["site"];
  /** A department's areas' owners, by the area's name. */
  areaOwners: Record<string, NonNullable<SiteOwners["site"]>>;
  teams: TeamDef[];
}

const is = (a: string, b: string): boolean => nameKey(a) === nameKey(b);
const teamIn = (t: TeamDef, at: OrgRef): boolean => is(t.department, at.department) && (at.area === "" || is(t.area, at.area)) && (at.team === "" || is(t.team, at.team));

/** The tree without a department, an area or a team, and what it had. */
export function takenOut(tree: SiteTree, at: OrgRef): { tree: SiteTree; kept: Kept } {
  const kept: Kept = { areas: [], areaOwners: {}, teams: tree.teams.filter((t) => teamIn(t, at)) };
  const teams = tree.teams.filter((t) => !teamIn(t, at));
  if (at.team !== "") return { tree: { ...tree, teams }, kept };
  const owners: SiteOwners = { ...tree.owners, departments: {}, areas: {} };
  for (const [d, p] of Object.entries(tree.owners.departments)) {
    if (at.area === "" && is(d, at.department)) kept.owner = p;
    else owners.departments[d] = p;
  }
  for (const [k, p] of Object.entries(tree.owners.areas)) {
    const cut = k.indexOf("/");
    const [d, a] = [k.slice(0, cut), k.slice(cut + 1)];
    if (!is(d, at.department) || (at.area !== "" && !is(a, at.area))) owners.areas[k] = p;
    else if (at.area !== "") kept.owner = p;
    else kept.areaOwners[a] = p;
  }
  const mine = tree.departments.find((d) => is(d.department, at.department));
  if (at.area === "") kept.areas = [...(mine?.areas ?? [])];
  const departments = at.area === "" ? tree.departments.filter((d) => d !== mine) : tree.departments.map((d) => (d === mine ? { ...d, areas: d.areas.filter((a) => !is(a, at.area)) } : d));
  return { tree: { departments, owners, teams }, kept };
}

/** The place back where it was, last in its list; or the reason it cannot
 *  come back. */
export function putBack(tree: SiteTree, at: OrgRef, kept: Kept): SiteTree | string {
  const taken = (what: string, under: string): string => `${under} has another ${what} now. Rename that one first.`;
  const dept = tree.departments.find((d) => is(d.department, at.department));
  const teams = kept.teams.map((t) => ({ ...t, department: at.department, ...(at.area !== "" ? { area: at.area } : {}), ...(at.team !== "" ? { team: at.team } : {}) }));
  if (at.area === "") {
    if (dept) return taken(at.department, at.site);
    const areas = Object.fromEntries(Object.entries(kept.areaOwners).map(([a, p]) => [`${at.department}/${a}`, p]));
    return {
      departments: [...tree.departments, { department: at.department, areas: kept.areas }],
      owners: { ...tree.owners, departments: { ...tree.owners.departments, ...(kept.owner ? { [at.department]: kept.owner } : {}) }, areas: { ...tree.owners.areas, ...areas } },
      teams: [...tree.teams, ...teams],
    };
  }
  if (!dept) return `${at.department} is not there any more. Restore it first.`;
  const area = dept.areas.find((a) => is(a, at.area));
  if (at.team === "") {
    if (area !== undefined) return taken(at.area, at.department);
    return {
      departments: tree.departments.map((d) => (d === dept ? { ...d, areas: [...d.areas, at.area] } : d)),
      owners: { ...tree.owners, areas: { ...tree.owners.areas, ...(kept.owner ? { [`${dept.department}/${at.area}`]: kept.owner } : {}) } },
      teams: [...tree.teams, ...teams],
    };
  }
  if (area === undefined) return `${at.area} is not there any more. Restore it first.`;
  if (tree.teams.some((t) => teamIn(t, at))) return taken(at.team, at.area);
  return { ...tree, teams: [...tree.teams, ...(teams.length > 0 ? teams : [{ department: dept.department, area, team: at.team, owners: [], pattern: "", place: "" }])] };
}

export function parseKept(raw: string): Kept | null {
  try {
    const o = JSON.parse(raw || "null") as Partial<Kept> | null;
    if (!o || !Array.isArray(o.areas)) return null;
    return { areas: o.areas, owner: o.owner, areaOwners: o.areaOwners ?? {}, teams: Array.isArray(o.teams) ? o.teams : [] };
  } catch {
    return null;
  }
}

/** How alike two names are, 0 to 1: the pairs of letters they share. For
 *  the ORDER of a list only; a likeness never links anything. */
export function likeness(a: string, b: string): number {
  const pairs = (s: string): string[] => {
    const t = ` ${nameKey(s)} `;
    return Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2));
  };
  const x = pairs(a);
  const y = pairs(b);
  const left = [...y];
  let same = 0;
  for (const p of x) {
    const i = left.indexOf(p);
    if (i < 0) continue;
    left.splice(i, 1);
    same++;
  }
  return (2 * same) / (x.length + y.length);
}
