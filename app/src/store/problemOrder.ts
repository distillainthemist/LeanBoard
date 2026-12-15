// An organisation's order of its problems and its backlog — the reads
// and the write (cards proposal 2026-12-15, piece 3, stage B). Kept a
// SITE at a time on its settings row (`ben_problemorder`), keyed by the
// organisation's key; the shape is problems/order.ts.

import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { allWhere, eq, upsertWhere } from "./dv";
import { memoRead, writing } from "./changes";
import { OrgProblemOrder, SiteProblemOrder, parseProblemOrder, serializeProblemOrder } from "../problems/order";

async function readSite(site: string): Promise<SiteProblemOrder> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", site), ["ben_site", "ben_problemorder"]);
  return parseProblemOrder(rows[0]?.ben_problemorder ?? "");
}

/** A site's orders, every organisation's. Cached (60 s, topic
 *  "problemorder"). */
export function siteProblemOrder(site: string): Promise<SiteProblemOrder> {
  return site === "" ? Promise.resolve({}) : memoRead("problemorder", site, () => readSite(site));
}

/** Save ONE organisation's order. The row holds every organisation of
 *  the site, so the row is read afresh and only this organisation's
 *  entry replaced — two boards reordering at once do not undo each
 *  other. */
export async function saveOrgProblemOrder(site: string, org: string, entry: OrgProblemOrder): Promise<void> {
  if (site === "" || org === "") return;
  await writing(
    "problemorder",
    (async () => {
      const all = await readSite(site);
      all[org] = entry;
      await upsertWhere(Ben_ltksitesettingsesService, eq("ben_site", site), (row) => row.ben_ltksitesettingsid, { ben_site: site, ben_name: site, ben_problemorder: serializeProblemOrder(all) });
    })()
  );
}
