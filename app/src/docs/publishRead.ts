// Is a file published now? One direct read (issue review 2026-12-21,
// issue 3). Moved out of publishAgain.ts, which draws.

import { inTime } from "../inTime";
import { itemVersions } from "./data";
import { moderationOfNumber, onlyAccessSince } from "./publishState";
import { fetchFileItemState } from "./sp";

/** Is the file published now, by a direct read? null = the read failed. */
export async function isPublished(site: string, serverUrl: string): Promise<boolean | null> {
  const r = await fetchFileItemState(site, serverUrl).catch(() => null);
  if (r === null || !r.ok) return null;
  const state = moderationOfNumber(((r.data ?? {}) as { OData__ModerationStatus?: unknown }).OData__ModerationStatus);
  return state === "unknown" ? null : state === "published";
}

/** Did only who may edit it change since it was published
 *  (`onlyAccessSince`)? One read of its history, so asked only of a
 *  document that looks unpublished. null = it could not be told. */
export async function onlyAccessChanged(site: string, listId: string, itemId: number): Promise<boolean | null> {
  const h = await inTime(itemVersions(site, listId, itemId, { fillComments: true, fillDrafts: true }), 12_000).catch(() => null);
  return h === null || h.error !== "" ? null : onlyAccessSince(h.versions);
}

/** …of several, six at a time. Gives those of which it is so. */
export async function accessOnlyOf<T extends { listId: string; itemId: number }>(site: string, docs: T[]): Promise<Set<T>> {
  const out = new Set<T>();
  for (let i = 0; i < docs.length; i += 6) {
    await Promise.all(docs.slice(i, i + 6).map(async (d) => void ((await onlyAccessChanged(site, d.listId, d.itemId)) === true && out.add(d))));
  }
  return out;
}
