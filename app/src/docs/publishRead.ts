// Is a file published now? One direct read (issue review 2026-12-21,
// issue 3). Moved out of publishAgain.ts, which draws.

import { moderationOfNumber } from "./publishState";
import { fetchFileItemState } from "./sp";

/** Is the file published now, by a direct read? null = the read failed. */
export async function isPublished(site: string, serverUrl: string): Promise<boolean | null> {
  const r = await fetchFileItemState(site, serverUrl).catch(() => null);
  if (r === null || !r.ok) return null;
  const state = moderationOfNumber(((r.data ?? {}) as { OData__ModerationStatus?: unknown }).OData__ModerationStatus);
  return state === "unknown" ? null : state === "published";
}
