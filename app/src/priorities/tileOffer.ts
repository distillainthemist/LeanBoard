// Starring a metric on an initiative offers, once, to show it on its
// priority's tile (report 2, issue review 2026-12-08). Since the one
// list of measures (2026-11-27) a star marks a KEY metric and no longer
// puts it on a tile; the reporter starred one and waited for it. The
// offer is made where the star is saved, for each priority the
// initiative is linked to that keeps one list, has room, and that the
// person may change. The rule is `tileOffers` in measures.ts.

import { promptConfirm } from "../prompts";
import { bumpChange } from "../store/changes";
import { orgOwnersMap } from "../store/config";
import { viewerForRules } from "../store/linkRule";
import { loadCascade, savePriority } from "../store/priorities";
import { addReference, setMeasures, tileOffers } from "./measures";
import { canManageOrg, Priority } from "./model";
import { PRIORITIES_TOPIC } from "./topics";

/** Ask, for each newly starred metric, whether it goes on the tile of a
 *  priority the initiative is under. Returns how many were added. A
 *  failed read offers nothing: the star is saved either way. */
export async function offerStarredOnTile(i: { id: string; priorities: { priorityId: string }[] }, starred: { key: string; name: string }[]): Promise<number> {
  if (starred.length === 0 || i.priorities.length === 0) return 0;
  let added = 0;
  try {
    const [data, viewer, owners] = await Promise.all([loadCascade(""), viewerForRules(), orgOwnersMap()]);
    const linked = i.priorities
      .map((l) => data.priorities.find((p) => p.id === l.priorityId))
      .filter((p): p is Priority => p !== undefined && p.status === "active");
    for (const o of tileOffers(i.id, starred, linked, (p) => canManageOrg(viewer, p.org, owners))) {
      const yes = await promptConfirm({
        title: "Show it on the priority's tile too?",
        note: `“${o.metric.name}” is now a key metric of this initiative. The tile of “${o.priority.statement.slice(0, 80)}” shows only the measures chosen for it.`,
        confirmLabel: "Add to measures",
      });
      if (!yes) continue;
      setMeasures(o.priority, addReference(o.priority.measures ?? [], { initiativeId: i.id, metricKey: o.metric.key }));
      await savePriority(o.priority, data);
      added++;
    }
  } catch (e) {
    console.warn("the tile offer failed", e);
  }
  if (added > 0) bumpChange(PRIORITIES_TOPIC);
  return added;
}
