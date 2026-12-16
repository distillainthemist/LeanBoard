// ONE SITE'S TREE BENEATH IT — its departments, their areas, and the
// teams beside them — asked narrowly and cached (topic "orgtree"), for
// the cards that are a window onto an organisation and what is under
// it. `orgJson()` reads every site's settings row on each call; a card
// on a board must not.

import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { OrgRef, orgKey, orgRef } from "../../../shared/schema/orgAddress";
import type { SiteTree } from "../messages/marks";
import { rosterFor, TeamRoster } from "../messages/overdue";
import { memoRead } from "./changes";
import { allSiteTeams, rosterPatternLibrary, siteOwners } from "./config";
import { eq, firstWhere } from "./dv";

export const ORG_TREE_TOPIC = "orgtree";

export async function siteTree(site: string): Promise<SiteTree> {
  if (site === "") return { departments: [], teams: [] };
  const [departments, teams] = await Promise.all([
    memoRead(ORG_TREE_TOPIC, site, async () => {
      const row = await firstWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", site), ["ben_site", "ben_departments"]);
      const parsed = parseOrgTree(JSON.stringify([{ site, departments: JSON.parse(row?.ben_departments || "[]") as unknown }]));
      return (parsed[0]?.departments ?? []).map((d) => ({ department: d.department, areas: d.areas.slice() }));
    }).catch(() => [] as SiteTree["departments"]),
    allSiteTeams().catch(() => ({}) as Awaited<ReturnType<typeof allSiteTeams>>),
  ]);
  return { departments, teams: (teams[site] ?? []).map((t) => ({ department: t.department, area: t.area, team: t.team })) };
}

/** Each rostered team's place on its site pattern, by the team's key —
 *  what "overdue" asks (`messages/overdue.ts`). Both reads are cached. */
export async function siteRosters(company: string, site: string): Promise<Map<string, TeamRoster>> {
  const out = new Map<string, TeamRoster>();
  if (site === "") return out;
  const [lib, teams] = await Promise.all([rosterPatternLibrary().catch(() => ({}) as Awaited<ReturnType<typeof rosterPatternLibrary>>), allSiteTeams().catch(() => ({}) as Awaited<ReturnType<typeof allSiteTeams>>)]);
  for (const t of teams[site] ?? []) {
    const r = rosterFor(t, lib[site] ?? []);
    if (r) out.set(orgKey(orgRef(company, site, t.department, t.area, t.team)), r);
  }
  return out;
}

/** Who OWNS each organisation of a site, by its key: the site's, its
 *  departments', its areas' and its teams' owners. Asked so a sign-off
 *  made by someone else can say for whom. Cached with the tree. */
export async function siteOwnersByKey(company: string, site: string): Promise<Map<string, { whoId: string; who: string }[]>> {
  const out = new Map<string, { whoId: string; who: string }[]>();
  if (site === "") return out;
  const [owners, teams] = await Promise.all([memoRead(ORG_TREE_TOPIC, `owners ${site}`, () => siteOwners(site)).catch(() => null), allSiteTeams().catch(() => ({}) as Awaited<ReturnType<typeof allSiteTeams>>)]);
  const put = (o: OrgRef, list: ({ whoId: string; who: string } | undefined)[]) => {
    const real = list.filter((x): x is { whoId: string; who: string } => !!x && x.who !== "").map((x) => ({ whoId: x.whoId, who: x.who }));
    if (real.length > 0) out.set(orgKey(o), real);
  };
  if (owners) {
    put(orgRef(company, site), [owners.site]);
    for (const [d, ref] of Object.entries(owners.departments)) put(orgRef(company, site, d), [ref]);
    for (const [path, ref] of Object.entries(owners.areas)) {
      const cut = path.indexOf("/");
      if (cut > 0) put(orgRef(company, site, path.slice(0, cut), path.slice(cut + 1)), [ref]);
    }
  }
  for (const t of teams[site] ?? []) put(orgRef(company, site, t.department, t.area, t.team), t.owners);
  return out;
}
