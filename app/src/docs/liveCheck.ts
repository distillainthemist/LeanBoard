// Asking SharePoint what a document is, just before a step takes its
// check-out. The rules are liveCheckModel.ts (pure).

import { currentViewer } from "../runtime";
import { inTime } from "../inTime";
import { isSelf } from "../identity";
import { itemVersions, renderListPage } from "./data";
import { LiveDoc, NOT_READ_WORDS, Offered, changedWords, compareLive, quietSince } from "./liveCheckModel";
import type { LifecycleStage } from "./model";
import { DocRow, VERSION_FIELD, buildRenderViewXml } from "./rows";

/** Where a document is, and how the site reads its status. */
export interface DocAsk {
  site: string;
  listId: string;
  itemId: number;
  /** The status column ("" = this library has none). */
  statusInternal: string;
  /** The stage of a term, by its id; by its name only where no id came. */
  stageOfTerm: (termId: string, label: string) => LifecycleStage | "";
}
/** …with what the person was offered the step on. */
export interface OfferedDoc extends DocAsk {
  offered: Offered;
  /** The screen reads the document again. */
  refresh: () => void;
}

const READ_MS = 12_000;

/** A row as `LiveDoc`. */
export function liveOf(row: DocRow, a: Pick<DocAsk, "statusInternal" | "stageOfTerm">, me: { email: string; name: string }): LiveDoc {
  const status = a.statusInternal === "" ? "" : (row.values[a.statusInternal] ?? "").split(";")[0].trim();
  const termId = (row.values[`${a.statusInternal}#termid`] ?? "").split(";")[0].trim();
  const holder = (row.checkoutName ?? "") !== "" ? (row.checkoutName ?? "") : (row.checkoutEmail ?? "");
  const email = row.checkoutEmail ?? "";
  const editor = (row.values["Editor#email"] ?? "").split(";")[0].trim();
  return {
    stage: status === "" && termId === "" ? "" : a.stageOfTerm(termId, status),
    status,
    version: (row.values[VERSION_FIELD] ?? "").trim(),
    held: holder === "" ? false : email === "" ? null : isSelf(email, me.email),
    holder,
    name: row.name,
    serverUrl: row.serverUrl,
    lastByMe: editor !== "" && isSelf(editor, me.email),
  };
}

/** The document now, or why it could not be read. Asked twice at most. */
export async function readLive(a: DocAsk): Promise<{ live: LiveDoc | null; why: string }> {
  const xml = buildRenderViewXml({ idIn: [a.itemId], fields: [...(a.statusInternal !== "" ? [a.statusInternal] : []), "CheckoutUser", VERSION_FIELD, "Editor"], rowLimit: 1 });
  let why = "";
  for (let turn = 0; turn < 2; turn++) {
    const page = await inTime(renderListPage(a.site, a.listId, xml), READ_MS).catch((e: unknown) => ({ rows: [] as DocRow[], error: e instanceof Error ? e.message : String(e) }));
    const v = currentViewer();
    if (page.error === "" && page.rows.length > 0) return { live: liveOf(page.rows[0], a, { email: v?.email ?? "", name: v?.name ?? "" }), why: "" };
    why = page.error !== "" ? page.error : "the document was not found";
  }
  return { live: null, why };
}

/** `why`: SharePoint's reason where the document could not be read. */
export type StillOffered = { ok: true; live: LiveDoc } | { ok: false; words: string; why: string };

/** Is it still what the step was offered on? A document that has moved
 *  on, or cannot be read, is refused with nothing changed, and the
 *  screen reads it again.
 *   - `reviewing`: the step is "Review complete";
 *   - `anyVersion`: only the stage matters (Start revision: whatever
 *     approved version there is now is the one to start from). */
export async function stillAsOffered(o: OfferedDoc, how: { reviewing?: boolean; anyVersion?: boolean } = {}): Promise<StillOffered> {
  const { live, why } = await readLive(o);
  if (live === null) return { ok: false, words: NOT_READ_WORDS, why };
  let is = compareLive(o.offered, live);
  if (is === "look") {
    if (how.anyVersion === true) is = "same";
    else {
      const h = await inTime(itemVersions(o.site, o.listId, o.itemId, { fillComments: true, fillDrafts: true }), READ_MS).catch(() => ({ versions: [], error: "unread" }));
      const me = { name: currentViewer()?.name ?? "", lastByMe: live.lastByMe };
      is = h.error === "" && quietSince(h.versions, o.offered.version, me, how.reviewing === true) ? "same" : "changed";
    }
  }
  if (is === "same") return { ok: true, live };
  o.refresh();
  return { ok: false, words: changedWords(live, o.offered), why: "" };
}
