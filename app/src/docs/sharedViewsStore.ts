// Shared Documents views, stored: one list on the Documents
// configuration row (`sharedViewsJson`), as before stage 5. Every change
// is applied to the list AS IT STANDS IN THE ROW at that moment, never
// to a copy a screen has been holding — two people changing the list at
// once must not undo each other.

import { appDocsConfig, invalidateDocsCache, saveAppDocsConfig } from "./docsStore";
import { SharedView, parseSharedViews, serializeSharedViews } from "./views";

export async function sharedViews(): Promise<SharedView[]> {
  return parseSharedViews((await appDocsConfig()).sharedViewsJson);
}

/** One change to the list. `op` returns the new list, or null to
 *  refuse (a name already taken): then nothing is written and null
 *  comes back. */
export async function changeSharedViews(op: (all: SharedView[]) => SharedView[] | null): Promise<SharedView[] | null> {
  const fresh = await appDocsConfig();
  const next = op(parseSharedViews(fresh.sharedViewsJson));
  if (next === null) return null;
  fresh.sharedViewsJson = serializeSharedViews(next);
  await saveAppDocsConfig(fresh);
  invalidateDocsCache();
  return next;
}
