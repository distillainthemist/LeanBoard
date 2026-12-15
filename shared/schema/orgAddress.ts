// An organisation's ADDRESS — the one place that writes it and reads it.
//
// company › site › department › area › team. The fifth part, the TEAM,
// was added on 2026-12-15 (docs/cards-proposal-2026-12-15.md, piece 1):
// a team sits under an area, ALWAYS (a strict tree, no gaps), and holds
// the daily-management set — boards, problems, messages, people.
// Priorities, initiatives and documents stop at area: their address
// simply has an empty team.
//
// The address is also written as TEXT — "company|site|department|area",
// with "|team" on the end when there is one — in the owners list, in
// people's saved preferences and in session memory. TWO RULES keep a
// team from being filed under its area with no error:
//   1. A key is written and read HERE and nowhere else. No code may
//      join an address with "|" or split one by hand:
//      `tools/org-key-gate.mjs` refuses it (its escape is the comment
//      `org-key-gate: ok — <why>`).
//   2. A key with no team is written in FOUR parts, exactly as it always
//      was, so every key stored before teams existed still matches, and
//      a build from before this one reads what this one writes for
//      every organisation it knows about.
// Pure: no DOM, no store.

export interface OrgRef {
  company: string;
  site: string;
  department: string;
  area: string;
  team: string;
}

export type OrgLevel = "company" | "site" | "department" | "area" | "team";

/** The levels, top down. */
export const ORG_LEVELS: OrgLevel[] = ["company", "site", "department", "area", "team"];

export function orgRef(company = "", site = "", department = "", area = "", team = ""): OrgRef {
  return { company, site, department, area, team };
}

/** An address from anything that carries its parts — an initiative's
 *  org, a meeting's, a person's place. A part it does not carry is "". */
export function orgOf(o: { company?: string; site?: string; department?: string; area?: string; team?: string }): OrgRef {
  return orgRef(o.company ?? "", o.site ?? "", o.department ?? "", o.area ?? "", o.team ?? "");
}

/** The level of the deepest part that is set. */
export function orgLevel(o: OrgRef): OrgLevel {
  if (o.team !== "") return "team";
  if (o.area !== "") return "area";
  if (o.department !== "") return "department";
  if (o.site !== "") return "site";
  return "company";
}

/** A stable text key for maps, sets and storage: four parts, or five
 *  when the address has a team (rule 2 above). */
export function orgKey(o: OrgRef): string {
  const parts = [o.company, o.site, o.department, o.area];
  if (o.team !== "") parts.push(o.team);
  return parts.join("|"); // org-key-gate: ok — this IS the one writer
}

/** The address a key names. Reads four parts or five; anything past the
 *  fifth is ignored, and a missing part is "". */
export function orgFromKey(key: string): OrgRef {
  const [company = "", site = "", department = "", area = "", team = ""] = key.split("|"); // org-key-gate: ok — this IS the one reader
  return { company, site, department, area, team };
}

/** A company's key, as the owners list and the visions write it. */
export function companyKey(company: string): string {
  return orgKey(orgRef(company));
}

/** A place WITHIN a company, with no company part: how a meeting and a
 *  person name where they sit ("site|department|area", and "|team"). The
 *  same rule 2: three parts unless there is a team. */
export function placeKey(o: { site: string; department: string; area: string; team?: string }): string {
  const parts = [o.site, o.department, o.area];
  if ((o.team ?? "") !== "") parts.push(o.team as string);
  return parts.join("|"); // org-key-gate: ok — the one writer of a place key
}

/** No organisation at all: every part blank. */
export function isNoOrg(o: OrgRef): boolean {
  return o.company === "" && o.site === "" && o.department === "" && o.area === "" && o.team === "";
}

/** The node's own name: its deepest part. */
export function orgName(o: OrgRef): string {
  return o.team || o.area || o.department || o.site || o.company;
}

/** The node one level up; null for a company. */
export function orgParent(o: OrgRef): OrgRef | null {
  switch (orgLevel(o)) {
    case "team":
      return { ...o, team: "" };
    case "area":
      return { ...o, area: "", team: "" };
    case "department":
      return { ...o, department: "", area: "", team: "" };
    case "site":
      return { ...o, site: "", department: "", area: "", team: "" };
    default:
      return null;
  }
}

export function sameOrg(a: OrgRef, b: OrgRef): boolean {
  return orgKey(a) === orgKey(b);
}

/** True when `node` sits under `ancestor` (strictly). */
export function isDescendant(node: OrgRef, ancestor: OrgRef): boolean {
  if (sameOrg(node, ancestor)) return false;
  const lv = orgLevel(ancestor);
  if (lv === "team") return false; // nothing sits under a team
  if (node.company !== ancestor.company) return false;
  if (lv === "company") return true;
  if (node.site !== ancestor.site) return false;
  if (lv === "site") return true;
  if (node.department !== ancestor.department) return false;
  if (lv === "department") return true;
  return node.area === ancestor.area; // an area's teams
}

/** Breadcrumb path from the company down to the node, itself last. */
export function orgPath(o: OrgRef): OrgRef[] {
  const path: OrgRef[] = [orgRef(o.company)];
  if (o.site !== "") path.push(orgRef(o.company, o.site));
  if (o.department !== "") path.push(orgRef(o.company, o.site, o.department));
  if (o.area !== "") path.push(orgRef(o.company, o.site, o.department, o.area));
  if (o.team !== "") path.push(orgRef(o.company, o.site, o.department, o.area, o.team));
  return path;
}

/** At `scope` or anywhere below it. An empty part of the scope is "any". */
export function orgWithin(o: OrgRef, scope: OrgRef): boolean {
  return (
    (scope.company === "" || o.company === scope.company) &&
    (scope.site === "" || o.site === scope.site) &&
    (scope.department === "" || o.department === scope.department) &&
    (scope.area === "" || o.area === scope.area) &&
    (scope.team === "" || o.team === scope.team)
  );
}

/** The address with its team taken off: where a thing that stops at
 *  area (a priority, an initiative, a document) belongs when it is
 *  raised from a team. */
export function atArea(o: OrgRef): OrgRef {
  return o.team === "" ? o : { ...o, team: "" };
}
