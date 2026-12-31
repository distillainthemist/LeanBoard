// Standard Documents — transport for the read experience (plan Phase 2).
// Thin: every function is spRequest + a pure parser from rows.ts, so the
// logic stays tested and this file stays boring.

import { spRequest } from "./sp";
import { fillVersionComments } from "./model";
import {
  BrowseOpts,
  DocRow,
  ItemsPage,
  PresignedUrls,
  SearchOpts,
  SearchPage,
  buildBrowseUri,
  libraryMarksFrom,
  buildSearchBody,
  clampRowLimit,
  looksTruncatedResponse,
  parseItemsPage,
  parseRenderPage,
  presignedFromItem,
  rowLimitOf,
  termIdsOf,
  rowsFromSearch,
} from "./rows";

const VERBOSE = {
  "Content-Type": "application/json;odata=verbose",
  Accept: "application/json;odata=verbose",
};

/**
 * listId → drive id, cached for the session (a library's drive id never
 * changes). Every PDF URL needs it: addressing an item through the
 * site's default drive answers `itemNotFound` for any library that is
 * not the default one — which is every purpose-made document library.
 *
 * Returns "" when it cannot be resolved; callers fall back to the
 * site-scoped viewer rather than showing an error.
 */
const drives = new Map<string, Promise<string>>();

export function driveIdFor(site: string, listId: string): Promise<string> {
  const key = `${site}|${listId.toLowerCase()}`;
  let hit = drives.get(key);
  if (hit === undefined) {
    hit = spRequest(site, "GET", `_api/v2.0/sites/root/lists/${listId}/drive`).then((r) => {
      const id = (r.data as { id?: unknown } | null)?.id;
      return r.ok && typeof id === "string" ? id : "";
    });
    // a failed lookup must not stick as the cached answer
    hit.catch(() => drives.delete(key));
    drives.set(key, hit);
  }
  return hit;
}

/** A library's total item count (session-cached) — the up-front "N
 *  documents" total for plain browsing. -1 = unavailable, caller skips
 *  the total rather than guessing. Includes items in folders, so it is
 *  an honest LIBRARY total, not a strict row count. */
const itemCounts = new Map<string, Promise<number>>();

export function listItemCount(site: string, listId: string): Promise<number> {
  const key = `${site}|${listId.toLowerCase()}`;
  let hit = itemCounts.get(key);
  if (hit === undefined) {
    hit = spRequest(site, "GET", `_api/web/lists(guid'${listId}')?$select=ItemCount`).then(
      (r) => {
        const n = (r.data as { ItemCount?: unknown } | null)?.ItemCount;
        return r.ok && typeof n === "number" ? n : -1;
      }
    );
    hit.catch(() => itemCounts.delete(key));
    itemCounts.set(key, hit);
  }
  return hit;
}

/** Every library of the site, by its id in small letters: when something
 *  in it last changed or was deleted, and how many items it holds. ONE
 *  call, and the totals above follow it. Empty = could not be asked. */
export async function libraryMarks(site: string): Promise<Map<string, { newest: number; rows: number }>> {
  const r = await spRequest(site, "GET", "_api/web/lists?$select=Id,ItemCount,LastItemModifiedDate,LastItemDeletedDate&$top=1000");
  const out = libraryMarksFrom(r.ok ? r.data : null);
  for (const [id, m] of out) itemCounts.set(`${site}|${id}`, Promise.resolve(m.rows));
  return out;
}

/** First (or next: pass the previous page's `next`) browse page. */
export async function browsePage(
  site: string,
  listId: string,
  next = "",
  opts: BrowseOpts = {}
): Promise<ItemsPage & { error: string }> {
  const uri = next === "" ? buildBrowseUri(listId, 50, opts) : next;
  const r = await spRequest(site, "GET", uri);
  if (!r.ok) return { rows: [], next: "", error: r.status };
  return { ...parseItemsPage(r.data, site, listId), error: "" };
}

/** One RenderListDataAsStream page — the register's browse feed (Vault,
 *  2026-08-02): display-ready values for every field type, CAML-driven
 *  server-side search/filter/sort. `next` is the response's opaque
 *  NextHref query string, appended to the endpoint on the next call. */
/** Once the phone's bridge truncates a page, every later page this
 *  session pre-shrinks to the size that survived — one failed probe
 *  teaches the whole register, instead of every page failing first. */
let learnedRowCap = Number.POSITIVE_INFINITY;

export async function renderListPage(
  site: string,
  listId: string,
  viewXml: string,
  next = "",
  /** A folder's server-relative url: the feed lists THAT folder's files
   *  (ingestion tasks, 2026-10-08); "" = the library root as always. */
  folder = ""
): Promise<import("./rows").RenderPage & { error: string }> {
  let xml =
    rowLimitOf(viewXml) > learnedRowCap ? clampRowLimit(viewXml, learnedRowCap) : viewXml;
  for (;;) {
    const r = await spRequest(
      site,
      "POST",
      `_api/web/lists(guid'${listId}')/RenderListDataAsStream${next}`,
      {
        headers: {
          "Content-Type": "application/json;odata=nometadata",
          Accept: "application/json;odata=nometadata",
        },
        body: JSON.stringify({
          parameters: { RenderOptions: 2, ViewXml: xml, DatesInUtc: true, ...(folder !== "" ? { FolderServerRelativeUrl: folder } : {}) },
        }),
      }
    );
    if (r.ok) {
      const page = parseRenderPage(r.data, listId);
      // the readout learns how much of the page was documents: a page
      // of folders (dropped client-side) costs a round trip for nothing
      if (r.mark) {
        const raw = Array.isArray((r.data as { Row?: unknown[] } | null)?.Row) ? (r.data as { Row: unknown[] }).Row.length : page.rows.length;
        r.mark.note += ` ${page.rows.length}/${raw} rows of ${rowLimitOf(xml)} asked${page.next === "" ? ", last page" : ""}`;
      }
      return { ...page, error: "" };
    }
    // a cut-off body (mobile bridge) is retried at half the page size —
    // the floor gives up and reports, everything else reports at once
    const rows = rowLimitOf(xml);
    if (!looksTruncatedResponse(r.status) || rows <= 5) {
      return { rows: [], next: "", error: r.status };
    }
    learnedRowCap = Math.min(learnedRowCap, Math.max(5, Math.floor(rows / 2)));
    xml = clampRowLimit(xml, learnedRowCap);
  }
}

/** One search page (permission-trimmed, bounded to the given libraries).
 *  No libraries in scope means no corpus — answering with the whole
 *  tenant index would be worse than answering with nothing. */
export async function searchPage(
  site: string,
  text: string,
  opts: SearchOpts
): Promise<SearchPage & { error: string }> {
  if (opts.listIds.filter((id) => id.trim() !== "").length === 0) {
    return { rows: [], total: 0, error: "" };
  }
  const r = await spRequest(site, "POST", "_api/search/postquery", {
    headers: VERBOSE,
    body: buildSearchBody(text, opts),
  });
  if (!r.ok) return { rows: [], total: 0, error: r.status };
  return { ...rowsFromSearch(r.data), error: "" };
}

/** Cookie-free preview URLs for one item (see PresignedUrls in rows.ts
 *  for why the frame cannot use the cookie-authenticated URLs). One
 *  round trip: the item with its thumbnails expanded. */
export async function presignedUrls(
  site: string,
  driveId: string,
  row: DocRow
): Promise<PresignedUrls & { error: string }> {
  if (driveId === "")
    return { downloadUrl: "", thumbUrl: "", tileThumbUrl: "", error: "drive unknown" };
  const r = await spRequest(
    site,
    "GET",
    `_api/v2.0/drives/${driveId}/items/${row.uniqueId}?expand=thumbnails`
  );
  if (!r.ok) return { downloadUrl: "", thumbUrl: "", tileThumbUrl: "", error: r.status };
  return { ...presignedFromItem(r.data), error: "" };
}

/**
 * Tile thumbnails (Ben, 2026-08-02: real page-one images in the tiles
 * view) — the presigned page-one URL, which the tile paints in a frame
 * rather than an <img>; see docsTiles for why the player leaves that the
 * only door open.
 *
 * Two costs are managed here rather than in the view: it is one request
 * per document, so results are cached for the session (a tile that
 * scrolls back into view never asks again), and at most four are in
 * flight at once, so a page of tiles cannot starve the register's own
 * paging of connector capacity. "" means no thumbnail — the caller keeps
 * its file-type placeholder rather than showing a broken image.
 */
const tileThumbs = new Map<string, Promise<string>>();
const THUMB_PARALLEL = 4;
let thumbsInFlight = 0;
const thumbQueue: (() => void)[] = [];

function takeThumbSlot(): Promise<void> {
  if (thumbsInFlight < THUMB_PARALLEL) {
    thumbsInFlight++;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    thumbQueue.push(() => {
      thumbsInFlight++;
      resolve();
    });
  });
}

function releaseThumbSlot(): void {
  thumbsInFlight--;
  thumbQueue.shift()?.();
}

/** Consecutive empty answers before the register stops asking: a host
 *  that refuses one thumbnail refuses them all, and a page of tiles must
 *  not spend fifty round trips proving it. Reset by any success. */
const THUMB_GIVE_UP = 3;
let thumbMisses = 0;

export function tileThumbFor(site: string, row: DocRow): Promise<string> {
  if (thumbMisses >= THUMB_GIVE_UP) return Promise.resolve("");
  const key = `${site}|${row.uniqueId}`;
  let hit = tileThumbs.get(key);
  if (hit === undefined) {
    hit = (async () => {
      await takeThumbSlot();
      try {
        const url = await presignedThumb(site, row);
        if (url === "") thumbMisses++;
        else thumbMisses = 0;
        return url;
      } finally {
        releaseThumbSlot();
      }
    })();
    hit.catch(() => tileThumbs.delete(key));
    tileThumbs.set(key, hit);
  }
  return hit;
}

/**
 * A page-one rendering at a CHOSEN size — the drive API's custom
 * `c{w}x{h}` thumbnail (probed 2026-08-02: `large` caps at 800px, while
 * c1600x1600 comes back at 1600). The overlay asks for twice the size it
 * will display at, because a framed image renders at its natural size
 * with no shrink-to-fit: two device pixels per CSS pixel is what makes
 * the preview sharp. "" when the document has no rendering.
 */
export async function pagePreviewUrl(
  site: string,
  driveId: string,
  row: DocRow,
  width: number,
  height: number
): Promise<string> {
  if (driveId === "") return "";
  const box = `c${Math.round(width)}x${Math.round(height)}`;
  const r = await spRequest(
    site,
    "GET",
    `_api/v2.0/drives/${driveId}/items/${row.uniqueId}/thumbnails/0/${box}`
  );
  const u = (r.data as { url?: unknown } | null)?.url;
  return r.ok && typeof u === "string" ? u : "";
}

/** One document's presigned page-one image URL ("" when it has none).
 *  The TILE size: a frame shows an image at its natural size (no
 *  shrink-to-fit inside a frame), so the full-size rendering would fill
 *  a tile with two lines of text. */
async function presignedThumb(site: string, row: DocRow): Promise<string> {
  const driveId = await driveIdFor(site, row.listId);
  if (driveId === "") return "";
  const p = await presignedUrls(site, driveId, row);
  return p.tileThumbUrl;
}

/** Full text projection of one document's fields (properties pane) —
 *  by unique id, so search rows (no list item id) work too. Returns the
 *  values plus the item id for the versions call. */
export async function itemDetails(
  site: string,
  row: DocRow
): Promise<{
  id: number;
  values: Record<string, string>;
  iso: Record<string, string>;
  /** internal → the term ids of a taxonomy value (issue review
   *  2026-12-02, issue 4: the source-download rule reads the document's
   *  type and status by ID, whichever door opened the viewer). */
  termIds: Record<string, string[]>;
  /** The version this person is shown ("3.0"); "" unknown. */
  version: string;
  error: string;
}> {
  // the RAW item fields ride along (no $select): FieldValuesAsText
  // renders dates in the SITE's locale ("5/10/2025" — ambiguous to a
  // reader and unparseable without guessing), while the raw field
  // carries ISO — the only honest source for reformatting (R6)
  const r = await spRequest(
    site,
    "GET",
    `_api/web/GetFileById('${row.uniqueId}')/ListItemAllFields?$expand=FieldValuesAsText`
  );
  if (!r.ok) return { id: 0, values: {}, iso: {}, termIds: {}, version: "", error: r.status };
  const o = (r.data ?? {}) as Record<string, unknown>;
  const fv =
    o.FieldValuesAsText && typeof o.FieldValuesAsText === "object"
      ? (o.FieldValuesAsText as Record<string, unknown>)
      : {};
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(fv)) {
    if (typeof v === "string" && !k.startsWith("odata")) values[k] = v;
  }
  const iso: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}/.test(v)) iso[k] = v;
  }
  // a taxonomy value arrives raw as { Label, TermGuid } — an array of
  // them, or { results: [...] }, for a multi-value column
  const termIds: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === null || typeof v !== "object") continue;
    const many = (v as { results?: unknown }).results;
    const ids = termIdsOf(Array.isArray(many) ? many : v);
    if (ids.length > 0) termIds[k] = ids;
  }
  const version = typeof o.OData__UIVersionString === "string" ? o.OData__UIVersionString : "";
  return { id: typeof o.Id === "number" ? o.Id : 0, values, iso, termIds, version, error: "" };
}

export interface DocVersion {
  label: string;
  when: string;
  comment: string;
  current: boolean;
  /** Who made the version ("" when the expand was refused — the
   *  history still renders, just unattributed). */
  author: string;
  /** SharePoint's numeric version id (major*512 + minor) — what the
   *  _vti_history URL addresses. 0 = unknown. */
  versionId: number;
  /** Content-approval status of THIS version (0 approved, 1 rejected,
   *  2 pending, 3 draft, 4 scheduled); null = the library is not
   *  moderated (or the column was withheld). Under moderation a
   *  PUBLISHED minor is reader-facing content, not an open draft —
   *  the history must know the difference. */
  modStatus: number | null;
  /** The approval comment on this version ("" = none, or the column
   *  was withheld) — where an Approve's words can land instead of the
   *  check-in comment. */
  modComment?: string;
}

let modCommentsRefused = false;

/** Content approval's columns as a VERSION names them. In an item's version
 *  history SharePoint codes the underscores inside a column's name, so
 *  `_ModerationStatus` is not where it is on the item: asked for by the
 *  item's name it is left out of the answer without a word, and every
 *  version read as having no approval at all (seen on dev 2026-12-31: the
 *  version readers had was called Superseded, and Cancel revision found
 *  nothing to bring back). Both names are asked for. */
const VERSION_MOD = ["OData__x005f_ModerationStatus", "OData__ModerationStatus"];
const VERSION_MOD_WORDS = ["OData__x005f_ModerationComments", "OData__ModerationComments"];
/** 0 approved · 1 rejected · 2 pending · 3 draft; null = it does not say. */
export function versionApproval(v: Record<string, unknown>): number | null {
  for (const k of VERSION_MOD) {
    const n = v[k];
    if (typeof n === "number") return n;
    if (typeof n === "string" && /^\d+$/.test(n.trim())) return Number(n);
  }
  return null;
}
const versionWords = (v: Record<string, unknown>): string => {
  for (const k of VERSION_MOD_WORDS) if (typeof v[k] === "string" && v[k] !== "") return v[k] as string;
  return "";
};

/** SharePoint version history for one item (newest first). O3 asks for
 *  the editor too; a tenant refusing the expand falls back to the
 *  plain read rather than losing the history. */
export async function itemVersions(
  site: string,
  listId: string,
  itemId: number,
  /** The history CARDS ask for every comment SharePoint holds (report 5,
   *  2026-11-23): a major whose own comment is empty is read again from
   *  the file's versions and the approval comment. Callers that only
   *  look for a step's words on the version itself leave it off. */
  o: { fillComments?: boolean; fillDrafts?: boolean } = {}
): Promise<{ versions: DocVersion[]; error: string }> {
  const query = (expand: boolean, modComments: boolean) =>
    `_api/web/lists(guid'${listId}')/items(${itemId})/versions` +
    `?$select=VersionLabel,VersionId,Created,CheckInComment,IsCurrentVersion,${VERSION_MOD.join(",")}` +
    (modComments ? `,${VERSION_MOD_WORDS.join(",")}` : "") +
    (expand ? `,Editor/LookupValue&$expand=Editor` : "") +
    `&$top=50`;
  // each refusal drops one thing: the approval comments, then the editor
  // (a site that refused the approval comments once is not asked again
  // this session)
  const askMod = o.fillComments === true && !modCommentsRefused;
  let r = await spRequest(site, "GET", query(true, askMod));
  if (!r.ok && askMod) {
    r = await spRequest(site, "GET", query(true, false));
    if (r.ok) modCommentsRefused = true;
  }
  if (!r.ok) r = await spRequest(site, "GET", query(false, false));
  if (!r.ok) return { versions: [], error: r.status };
  const rows = Array.isArray((r.data as { value?: unknown[] })?.value)
    ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[])
    : [];
  const versions: DocVersion[] = rows.map((v) => ({
      label: typeof v.VersionLabel === "string" ? v.VersionLabel : "",
      when: typeof v.Created === "string" ? v.Created : "",
      comment: typeof v.CheckInComment === "string" ? v.CheckInComment : "",
      current: v.IsCurrentVersion === true,
      author:
        typeof (v.Editor as { LookupValue?: unknown } | undefined)?.LookupValue === "string"
          ? ((v.Editor as { LookupValue: string }).LookupValue)
          : "",
      versionId: typeof v.VersionId === "number" ? v.VersionId : 0,
      modStatus: versionApproval(v),
      modComment: versionWords(v),
    }));
  if (o.fillComments !== true) return { versions, error: "" };
  // a major with no words of its own: the FILE's versions may hold them
  // (two reads, only when some major is bare; a refusal changes nothing)
  // `fillDrafts` (the review check, 2026-11-25 report 13): a DRAFT's
  // words count too — "Review complete by …" is a minor check-in, and
  // the history found it where the plain read did not
  const bare = versions.some((v) => (o.fillDrafts === true || /^\d+\.0$/.test(v.label)) && v.comment.trim() === "");
  const fileComments = new Map<string, string>();
  if (bare) {
    const base = `_api/web/lists(guid'${listId}')/items(${itemId})/File`;
    const [now, old] = await Promise.all([
      spRequest(site, "GET", `${base}?$select=UIVersionLabel,CheckInComment`).catch(() => null),
      spRequest(site, "GET", `${base}/Versions?$select=VersionLabel,CheckInComment&$top=100`).catch(() => null),
    ]);
    const put = (label: unknown, comment: unknown) => {
      if (typeof label === "string" && typeof comment === "string" && comment.trim() !== "") fileComments.set(label, comment);
    };
    if (now !== null && now.ok) {
      const d = (now.data ?? {}) as { UIVersionLabel?: unknown; CheckInComment?: unknown };
      put(d.UIVersionLabel, d.CheckInComment);
    }
    if (old !== null && old.ok) {
      const list = (old.data as { value?: unknown[] } | null)?.value;
      for (const v of Array.isArray(list) ? (list as Record<string, unknown>[]) : []) put(v.VersionLabel, v.CheckInComment);
    }
  }
  return { versions: fillVersionComments(versions, fileComments), error: "" };
}

/** Every version with what content approval and its own status say of
 *  it, newest first: what Cancel revision chooses by
 *  (cancelRevisionModel.ts). The status of a version is asked for by its
 *  column; a site that refuses it leaves `term` null. */
export async function versionStates(
  site: string,
  listId: string,
  itemId: number,
  statusInternal: string
): Promise<{ versions: { label: string; current: boolean; modStatus: number | null; term: { id: string; label: string } | null }[]; error: string }> {
  // a version names a column with its underscores coded
  const col = statusInternal.replace(/_/g, "_x005f_");
  const ask = (withStatus: boolean) =>
    spRequest(site, "GET", `_api/web/lists(guid'${listId}')/items(${itemId})/versions?$select=VersionLabel,IsCurrentVersion,${VERSION_MOD.join(",")}${withStatus ? `,${col}` : ""}&$top=500`);
  let r = await ask(col !== "");
  if (!r.ok && col !== "") r = await ask(false);
  if (!r.ok) return { versions: [], error: r.status !== "" ? r.status : "unread" };
  const rows = Array.isArray((r.data as { value?: unknown[] } | null)?.value) ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[]) : [];
  const termOf = (v: unknown): { id: string; label: string } | null => {
    if (typeof v === "string" && v.trim() !== "") {
      // "14;#Approved|<id>", or the name alone
      const m = /^(?:\d+;#)?([^|]*)(?:\|([0-9a-f-]{36}))?$/i.exec(v.trim());
      return m === null ? null : { id: (m[2] ?? "").toLowerCase(), label: m[1].trim() };
    }
    if (v === null || typeof v !== "object") return null;
    const id = termIdsOf(v)[0] ?? "";
    // a single term's label can be the number of a list entry: only its
    // id is believed (docs/sharepoint-writes.md, 2026-12-30)
    return id === "" ? null : { id, label: "" };
  };
  return {
    versions: rows.map((v) => ({
      label: typeof v.VersionLabel === "string" ? v.VersionLabel : "",
      current: v.IsCurrentVersion === true,
      modStatus: versionApproval(v),
      term: termOf(v[col] ?? v[statusInternal] ?? null),
    })),
    error: "",
  };
}
