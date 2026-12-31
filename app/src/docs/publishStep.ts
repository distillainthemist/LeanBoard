// The publish a step ends on, in one place (Ben, 2026-12-31, "Fix the
// 35"): whether the library holds versions back from readers, the
// publish itself, and what became of one that gave no answer. A step
// never says it is done while readers may still have the old version.

import { lookUntil, timed } from "./late";
import { spErrorText } from "./model";
import { publishReaderFacing } from "./publish";
import { isPublished } from "./publishRead";
import { MAYBE_PUBLISHED_WORDS, NOT_PUBLISHED_WORDS } from "./publishState";
import { contentApproval } from "./versionStamp";

export interface PublishTarget {
  site: string;
  listId: string;
  itemId: number;
  serverUrl: string;
  comment: string;
}

/** `words` "" = readers have it. Anything else is said, with `reason`
 *  (SharePoint's) and a way to publish again. */
export interface PublishResult {
  words: string;
  reason: string;
}
const DONE: PublishResult = { words: "", reason: "" };

export async function publishForReaders(t: PublishTarget): Promise<PublishResult> {
  const approval = await contentApproval(t.site, t.listId);
  if (approval.on === null) return { words: MAYBE_PUBLISHED_WORDS, reason: approval.why };
  if (!approval.on) return DONE;
  const pub = await timed(publishReaderFacing(t.site, t.listId, t.itemId, t.serverUrl, t.comment), "The publish");
  if (pub.ok) return DONE;
  if (pub.late === true) {
    const now = await lookUntil(async () => ((await isPublished(t.site, t.serverUrl)) === true ? true : null));
    if (now === true) return DONE;
    if ((await isPublished(t.site, t.serverUrl)) === null) return { words: MAYBE_PUBLISHED_WORDS, reason: pub.status };
  }
  return { words: NOT_PUBLISHED_WORDS, reason: spErrorText(pub.status) };
}

/** Can a run over many documents publish at all? "" = yes, or the line
 *  that stops it before its first document. */
export async function cannotPublishYet(site: string, libraries: { listId: string; name: string }[]): Promise<string> {
  for (const l of libraries) {
    const a = await contentApproval(site, l.listId);
    if (a.on === null) return `SharePoint did not say whether ${l.name} holds versions back until they are approved, so nothing was changed. Try again in a moment.`;
  }
  return "";
}
