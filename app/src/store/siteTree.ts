// ONE SITE'S TREE BENEATH IT — its departments, their areas, and the
// teams beside them — asked narrowly and cached (topic "orgtree"), for
// the cards that are a window onto an organisation and what is under
// it. `orgJson()` reads every site's settings row on each call; a card
// on a board must not.

import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { parseOrgTree } from "../../../shared/schema/meeting";
import type { SiteTree } from "../messages/marks";
import { memoRead } from "./changes";
import { allSiteTeams } from "./config";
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
