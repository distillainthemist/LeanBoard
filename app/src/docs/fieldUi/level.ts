// Field interfaces kept level with a term the app's own term manager
// has just renamed (field-interface-plan-2026-11-29.md, stage 6, item
// 2 — Ben: renames in the term manager only). A tile is saved with its
// term's name and asked of SharePoint by that name, so a rename would
// otherwise empty it until an admin ran Check and saved.
//
// Reached by dynamic import from the term manager. A rename made by a
// sync, or directly in SharePoint, is NOT levelled here: Check reports
// it and an admin updates the interface.

import { loadBuilderContext, termNodes } from "./builderData";
import { contentKey, levelled, usesColumns } from "./builderModel";
import { listInterfaces, resaveDefinition } from "./store";

/** Level every interface that takes tiles or a pre-filter from a
 *  column of this term set. Resolves to how many were re-saved. It
 *  does nothing when the set could not be read to the end: levelling
 *  from a partial read could strip a tile of what is beneath it. */
export async function levelInterfacesFor(setId: string): Promise<number> {
  const ctx = await loadBuilderContext();
  const cols = ctx.termColumns.filter((c) => c.setId.toLowerCase() === setId.toLowerCase()).flatMap((c) => c.cols);
  if (cols.length === 0) return 0;
  const using = (await listInterfaces()).filter((d) => usesColumns(d, cols));
  if (using.length === 0) return 0;
  const walk = await termNodes(ctx.siteUrl, setId);
  if (walk.partial || walk.nodes.length === 0) return 0;
  let changed = 0;
  for (const d of using) {
    const next = levelled(d, (cs) => (cs.some((c) => cols.includes(c)) ? walk.nodes : []));
    if (contentKey(next) === contentKey(d)) continue;
    await resaveDefinition(next);
    changed++;
  }
  return changed;
}
