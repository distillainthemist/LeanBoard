// Standard Documents — the SharePoint transport (plan A, proven by the
// Phase 0 hosted spike). One door for everything: the connector's
// HttpRequest operation ("Send an HTTP request to SharePoint"), which
// pac generates no wrapper for but the SDK executes happily once the
// operation is declared in the client-side apis map — the SDK resolves
// path, method and body from dataSourcesInfo (verified in its source).
//
// The bound "documents" data source carries the CONNECTION; the actual
// target site travels as a per-call dataset override, so configured
// sites need no rebinding. Site-scoped REST covers the whole plan:
// search postquery, list REST, /_api/v2.1 term store, the /_api/v2.0
// drive surface and format=pdf (Phase 0 probes, 6/6).

import { inTime } from "../inTime";
import { answered } from "../store/reads";
import { claimAddresses, rewriteClaims, unknownAddresses } from "../logins";
import { signInNameOf } from "../store/people";
import { getClient } from "@microsoft/power-apps/data";
import { dataSourcesInfo } from "../../.power/schemas/appschemas/dataSourcesInfo";
import { termTreeOrder } from "./rows";
import { bytesToBase64, compactReply } from "./model";
import { spAddr } from "../../../shared/sp/address";
import { kindOfUri, markTiming, now as tnow, TimingMark } from "./timing";

// the import is for side effect typing only — the data source must exist
// in the app for the connection to be present at runtime
import "../generated/services/DocumentsService";

export interface SpResult {
  ok: boolean;
  status: string;
  data: unknown;
  /** This call's timing mark — a caller that learns more (rows kept
   *  of rows returned) appends it to the mark's note. */
  mark?: TimingMark;
}

let declared = false;

/** Declare the connector's HttpRequest op in the local apis map (once). */
function declare(): void {
  if (declared) return;
  declared = true;
  const info = dataSourcesInfo as unknown as {
    documents: { apis: Record<string, unknown> };
  };
  info.documents.apis["HttpRequest"] ??= {
    path: "/{connectionId}/datasets/{dataset}/httprequest",
    method: "POST",
    parameters: [
      { name: "connectionId", in: "path", required: true, type: "string" },
      { name: "dataset", in: "path", required: true, type: "string" },
      { name: "parameters", in: "body", required: true, type: "object" },
    ],
    responseInfo: { "200": { type: "object" } },
  };
}

/**
 * One site-scoped SharePoint REST call as the signed-in user.
 * `uri` is site-relative ("_api/web?$select=Title"). Never throws — a
 * refused or failed call comes back as {ok:false} with what we know.
 */
export async function spRequest(
  site: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  uri: string,
  opts: {
    headers?: Record<string, string>;
    body?: string;
    /** Bytes, sent in Power Platform's binary envelope instead of as a
     *  string body — see bytesToBase64 for why a string cannot work. */
    bytes?: Uint8Array;
    contentType?: string;
  } = {}
): Promise<SpResult> {
  declare();
  const client = getClient(dataSourcesInfo);
  // every round trip marks what it was for and how long it took — the
  // register's status line reads the marks made during its load
  const kind = kindOfUri(uri);
  const t0 = tnow();
  // the note names the call: a list id for feeds and counts, the
  // road's last two path segments for everything else
  const note =
    kind === "feed" || kind === "count"
      ? (uri.match(/guid'([^']+)'/)?.[1] ?? "").slice(0, 8)
      : uri.replace(/\?.*$/, "").split("/").filter((s) => s !== "").slice(-2).join("/").slice(0, 48);
  // a READ that is never answered is given up (store/reads.ts); a write is
  // its caller's to wait for (docs/late.ts), and a file may be long
  const isRead = (method === "GET" && !/\$value/i.test(uri)) || /\/RenderListDataAsStream/.test(uri);
  const inTimeIfRead = <T>(p: Promise<T>): Promise<T> => (isRead ? answered(p) : p);
  try {
    const r = (await inTimeIfRead(client.executeAsync<object, unknown>({
      connectorOperation: {
        tableName: "documents",
        operationName: "HttpRequest",
        parameters: {
          dataset: site.replace(/\/$/, ""),
          parameters: {
            method,
            uri,
            headers: {
              Accept: "application/json;odata=nometadata",
              ...(opts.headers ?? {}),
            },
            ...(opts.bytes !== undefined
              ? {
                  body: {
                    "$content-type": opts.contentType ?? "application/octet-stream",
                    $content: bytesToBase64(opts.bytes),
                  },
                }
              : opts.body !== undefined
                ? { body: opts.body }
                : {}),
          },
        },
      },
    }))) as { success?: boolean; data?: unknown; error?: unknown };
    if (r && r.success === false) {
      // the status line clips long errors — the console keeps the whole
      // thing for diagnosis (connector errors nest the SP odata.error)
      console.error("[docs] SharePoint request failed", method, uri, r.error);
      markTiming(kind, t0, note, true);
      return { ok: false, status: summarizeError(r.error), data: r.error ?? null };
    }
    const mark = markTiming(kind, t0, note);
    return { ok: true, status: "", data: (r as { data?: unknown })?.data ?? null, mark };
  } catch (e) {
    console.error("[docs] SharePoint request threw", method, uri, e);
    markTiming(kind, t0, note, true);
    return { ok: false, status: String(e), data: null };
  }
}

// The reply is read BEFORE it is cut (compactReply, 2026-12-06): a
// refusal that is a whole HTML page used to be cut at 1,500 characters,
// which left half a page nothing could read and the person saw as code.
function summarizeError(err: unknown): string {
  if (err == null) return "request failed";
  if (typeof err === "string") return compactReply(err);
  const o = err as { message?: unknown; code?: unknown };
  const msg = typeof o.message === "string" ? o.message : JSON.stringify(err);
  return compactReply(`${typeof o.code === "string" ? `${o.code}: ` : ""}${msg}`);
}

// ---- site groups (5G3b — instant-effect grant enforcement) -------------
// A SharePoint SITE group's membership is evaluated live per request —
// no Entra claim caching — which is why the editors group moves here:
// Ben's grantee run (2026-08-06) measured the Entra route's propagation
// at "sign out and wait", and a grant that cannot be USED on approval
// is a grant that generates support calls.

/** Resolve a site group by its NAME (the configured handle). */
export function fetchSiteGroupByName(site: string, name: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/sitegroups/getbyname('${spAddr(name)}')?$select=Id,Title,OnlyAllowMembersViewMembership`
  );
}

export function fetchSiteGroupUsers(site: string, groupId: number): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/sitegroups(${groupId})/users?$select=LoginName,Email,Title`
  );
}

/** Add by claims login (i:0#.f|membership|email). Plain-JSON body first;
 *  the verbose flag retries with the __metadata envelope some tenants
 *  demand — the probe measures which lands here. */
export async function addSiteGroupUser(
  site: string,
  groupId: number,
  loginName: string,
  verbose = false
): Promise<SpResult> {
  loginName = (await signInClaims([loginName]))(loginName);
  return spRequest(site, "POST", `_api/web/sitegroups(${groupId})/users`, {
    body: JSON.stringify(
      verbose
        ? { __metadata: { type: "SP.User" }, LoginName: loginName }
        : { LoginName: loginName }
    ),
    ...(verbose
      ? {
          headers: {
            Accept: "application/json;odata=verbose",
            "Content-Type": "application/json;odata=verbose",
          },
        }
      : {}),
  });
}

/** Remove by claims login — body form, so the | and # never need URL
 *  escaping. Removing a non-member is SharePoint's error to report. */
export async function removeSiteGroupUser(
  site: string,
  groupId: number,
  loginName: string
): Promise<SpResult> {
  loginName = (await signInClaims([loginName]))(loginName);
  return spRequest(site, "POST", `_api/web/sitegroups(${groupId})/users/removebyloginname`, {
    body: JSON.stringify({ loginName }),
  });
}

// ---- the specific calls Phase 1 needs ----------------------------------

/** Visible document libraries (BaseTemplate 101) on a site. */
export function fetchLibraries(site: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    "_api/web/lists?$filter=BaseTemplate eq 101 and Hidden eq false&$select=Id,Title,ItemCount&$orderby=Title"
  );
}

/** A library's visible fields (columns). SchemaXml comes along because a
 *  taxonomy column's term set is sometimes reported only in there — it is
 *  what lets LeanBoard find a status column's terms by itself. */
/** The columns a library's content types REQUIRE through their field
 *  links — SharePoint's second required flag (a column made required on
 *  the content type reports `Required: false` on the list field, and the
 *  check-in still refuses the file without it; Ben, 2026-10-26). Folder
 *  and hidden content types do not count. Internal names. */
export async function fetchContentTypeRequired(site: string, listId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const r = await spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')/contenttypes?$select=Name,Hidden,FieldLinks/Name,FieldLinks/Required&$expand=FieldLinks`
  ).catch(() => ({ ok: false, status: "", data: null }) as SpResult);
  if (!r.ok) return out;
  const cts = Array.isArray((r.data as { value?: unknown[] })?.value)
    ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[])
    : [];
  for (const ct of cts) {
    if (ct.Hidden === true || ct.Name === "Folder") continue;
    const raw = ct.FieldLinks as { results?: unknown[] } | unknown[] | undefined;
    const links = Array.isArray(raw) ? raw : Array.isArray(raw?.results) ? raw.results : [];
    for (const l of links as { Name?: unknown; Required?: unknown }[]) {
      if (l.Required === true && typeof l.Name === "string" && l.Name !== "") out.add(l.Name);
    }
  }
  return out;
}

export function fetchFields(site: string, listId: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')/fields?$filter=Hidden eq false` +
      `&$select=InternalName,Title,TypeAsString,Choices,TermSetId,SchemaXml,Required`
  );
}

/** Every term in a set, flattened — the values a managed-metadata column
 *  can hold, which is what colours get attached to. */
export function fetchTermsInSet(site: string, setId: string): Promise<SpResult> {
  return spRequest(site, "GET", `_api/v2.1/termStore/sets/${setId}/terms?$select=id,labels`, {
    headers: { Accept: "application/json" },
  });
}

/** Term store groups (site-scoped v2.1 — Phase 0 probe). */
export function fetchTermGroups(site: string): Promise<SpResult> {
  return spRequest(site, "GET", "_api/v2.1/termStore/groups?$select=id,name", {
    headers: { Accept: "application/json" },
  });
}

/** Term sets under a group. */
export function fetchTermSets(site: string, groupId: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/v2.1/termStore/groups/${groupId}/sets?$select=id,localizedNames`,
    { headers: { Accept: "application/json" } }
  );
}

// ---- writes (Phase 4A) -------------------------------------------------
// Everything below CHANGES a document. Each is one site-scoped REST call
// as the signed-in user, so SharePoint's own permissions are the gate and
// the UI only decides what to offer — a user who should not be able to
// check a document out gets SharePoint's refusal, not ours.
//
// Paths go through GetFileByServerRelativePath(decodedUrl='…') rather
// than the older …ByServerRelativeUrl: it is the one that survives the
// apostrophes, ampersands and accents real document names carry.
//
// And the path goes through spAddr (shared/sp/address.ts, 2026-12-06):
// a `#` in a name used to end the address, so a document renamed to
// "… #2.docx" could not be checked out. Text never goes between the
// quotes of an address any other way — tools/address-gate.mjs.

const filePath = (serverRelativeUrl: string) =>
  `_api/web/GetFileByServerRelativePath(decodedUrl='${spAddr(serverRelativeUrl)}')`;
const folderPath = (serverRelativeUrl: string) =>
  `_api/web/GetFolderByServerRelativePath(decodedUrl='${spAddr(serverRelativeUrl)}')`;

/** A request whose parameters travel in its BODY. */
const JSON_BODY = { "Content-Type": "application/json;odata=nometadata" };

/** What the signed-in user may do in a library, as SharePoint sees it. */
export function fetchListPermissions(site: string, listId: string): Promise<SpResult> {
  return spRequest(site, "GET", `_api/web/lists(guid'${listId}')/EffectiveBasePermissions`);
}

/** A library's root folder — where an added document lands. */
export function fetchListRoot(site: string, listId: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')/RootFolder?$select=ServerRelativeUrl`
  );
}

export function checkOutFile(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "POST", `${filePath(url)}/CheckOut()`);
}

/** NOT called by a step: `checkInStamped` (versionStamp.ts) is the
 *  check-in, and stamps the version first.
 *
 *  `major` writes a 1.0-style version; minor keeps it a draft. The
 *  comment is required by the UI, not by SharePoint — an entry an
 *  auditor reads is worth more than a keystroke saved (Ben).
 *
 *  The comment travels in the BODY (2026-12-06, issue 1): in the
 *  address a `#` cut it short and a `?` is refused by SharePoint
 *  however it is coded ("A potentially dangerous Request.Path value",
 *  measured). An approval whose reason held "#21306853" failed here. */
export function checkInFile(
  site: string,
  url: string,
  comment: string,
  major: boolean
): Promise<SpResult> {
  return spRequest(site, "POST", `${filePath(url)}/CheckIn`, {
    headers: JSON_BODY,
    body: JSON.stringify({ comment, checkInType: major ? 1 : 0 }),
  });
}

/** SharePoint's own approve road for a file under content approval:
 *  the pending version becomes the published one WITH this comment on
 *  it — the forms-engine road (`_ModerationStatus = 0`) records a new
 *  major with no comment at all (2026-10-26, UAT DOC-031). */
export function approveFile(site: string, url: string, comment: string): Promise<SpResult> {
  // the comment in the body, as checkInFile's is and for its reason
  return spRequest(site, "POST", `${filePath(url)}/Approve`, {
    headers: JSON_BODY,
    body: JSON.stringify({ comment }),
  });
}

/** Discards the check-out AND the edits made under it — SharePoint keeps
 *  no copy, so every caller confirms first. */
export function undoCheckOut(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "POST", `${filePath(url)}/UndoCheckOut()`);
}

/** Server-side copy: no bytes cross the wire, which is what makes the
 *  template route certain where upload is not. overwrite=false refuses
 *  a name collision cleanly (the add route).
 *
 *  It is SharePoint's modern copy, with both names in the BODY
 *  (2026-12-06, Ben's choice in the walk): the older
 *  `copyto(strnewurl=…)` decodes the new name a second time, so
 *  "100%2B" arrived as "100+" (measured). The copy is a NEW document —
 *  its Created and Created by are the copier's, not the template's. */
export function copyFileTo(
  site: string,
  url: string,
  newUrl: string,
  overwrite = false
): Promise<SpResult> {
  const origin = new URL(site).origin;
  return copyFileByPath(site, `${origin}${url}`, `${origin}${newUrl}`, overwrite, true);
}

/** Add a file from content the caller holds. Text is certain; bytes are
 *  what 4A's probe exists to settle. `AddUsingPath`, not the older
 *  `Files/add`: that one decodes the name a second time (2026-12-06). */
export function addFile(
  site: string,
  folder: string,
  name: string,
  body: string
): Promise<SpResult> {
  return spRequest(
    site,
    "POST",
    `${folderPath(folder)}/Files/AddUsingPath(decodedurl='${spAddr(name)}',overwrite=true)`,
    { body }
  );
}

/** The same add, carrying real bytes rather than text. */
export function addFileBytes(
  site: string,
  folder: string,
  name: string,
  bytes: Uint8Array
): Promise<SpResult> {
  return spRequest(
    site,
    "POST",
    `${folderPath(folder)}/Files/AddUsingPath(decodedurl='${spAddr(name)}',overwrite=true)`,
    { bytes }
  );
}

/**
 * The connector's own **Create file** operation — a different door from
 * HttpRequest, declared the same way. Worth trying precisely because its
 * body parameter IS a file's content rather than a REST body: Power
 * Platform transmits binary parameters base64-encoded on the wire, so a
 * base64 string handed to a file-typed parameter can land as the bytes
 * it decodes to. Whether this SDK forwards it that way is what 4A's
 * third carriage measures.
 */
export async function connectorCreateFile(
  site: string,
  folder: string,
  name: string,
  content: string
): Promise<SpResult> {
  declare();
  const info = dataSourcesInfo as unknown as { documents: { apis: Record<string, unknown> } };
  info.documents.apis["CreateFile"] ??= {
    path: "/{connectionId}/datasets/{dataset}/files",
    method: "POST",
    parameters: [
      { name: "connectionId", in: "path", required: true, type: "string" },
      { name: "dataset", in: "path", required: true, type: "string" },
      { name: "folderPath", in: "query", required: true, type: "string" },
      { name: "name", in: "query", required: true, type: "string" },
      { name: "body", in: "body", required: true, type: "string" },
    ],
    responseInfo: { "200": { type: "object" } },
  };
  try {
    const r = (await getClient(dataSourcesInfo).executeAsync<object, unknown>({
      connectorOperation: {
        tableName: "documents",
        operationName: "CreateFile",
        parameters: {
          dataset: site.replace(/\/$/, ""),
          folderPath: folder,
          name,
          body: content,
        },
      },
    })) as { success?: boolean; data?: unknown; error?: unknown };
    if (r && r.success === false) {
      return { ok: false, status: summarizeError(r.error), data: r.error ?? null };
    }
    return { ok: true, status: "", data: (r as { data?: unknown })?.data ?? null };
  } catch (e) {
    return { ok: false, status: String(e), data: null };
  }
}

// ---- the connector's FILE operations, declared with format: "binary" ----
// Found 2026-10-27 (Ben: "why are we constrained this way?"): the SDK's
// connector executor — in the installed 1.2.7 and in 1.3.0–1.5.0 —
// decodes a body parameter declared `format: "binary"` from base64 to
// bytes and sends it as application/octet-stream; every OTHER body is
// JSON.stringify'd. The 4A carriages of 2026-08-03 declared the Create
// file body as plain `type: "string"`, so the base64 went up as a JSON
// string and the file arrived re-encoded — the declaration, not the
// wire, was the wall. These operations carry the format; the write
// probe measures them before anything leans on them.
type ConnectorParam = { name: string; in: "path" | "query" | "body"; required: boolean; type: string; format?: string };
const CONN: ConnectorParam[] = [
  { name: "connectionId", in: "path", required: true, type: "string" },
  { name: "dataset", in: "path", required: true, type: "string" },
];
const BINARY_BODY: ConnectorParam = { name: "body", in: "body", required: true, type: "string", format: "binary" };
// the keys are the app's own (the probe's older carriages declare
// "CreateFile" WITHOUT the format first, and a declare-if-absent kept
// theirs — 2026-10-27, first run: 26 bytes for 16 again); the path is
// what reaches the connector
const FILE_OPS: Record<string, { path: string; method: string; parameters: ConnectorParam[]; responseInfo?: object }> = {
  CreateFileBinary: {
    path: "/{connectionId}/datasets/{dataset}/files",
    method: "POST",
    parameters: [...CONN, { name: "folderPath", in: "query", required: true, type: "string" }, { name: "name", in: "query", required: true, type: "string" }, BINARY_BODY],
    responseInfo: { "200": { type: "object" } },
  },
  UpdateFileBinary: {
    path: "/{connectionId}/datasets/{dataset}/files/{id}",
    method: "PUT",
    parameters: [...CONN, { name: "id", in: "path", required: true, type: "string" }, BINARY_BODY],
    responseInfo: { "200": { type: "object" } },
  },
  GetFileContentBytes: {
    path: "/{connectionId}/datasets/{dataset}/files/{id}/content",
    method: "GET",
    parameters: [...CONN, { name: "id", in: "path", required: true, type: "string" }],
  },
  GetFileMetadataById: {
    path: "/{connectionId}/datasets/{dataset}/files/{id}",
    method: "GET",
    parameters: [...CONN, { name: "id", in: "path", required: true, type: "string" }],
    responseInfo: { "200": { type: "object" } },
  },
};

async function connectorFileOp(site: string, op: keyof typeof FILE_OPS, params: Record<string, unknown>): Promise<SpResult> {
  declare();
  const info = dataSourcesInfo as unknown as { documents: { apis: Record<string, unknown> } };
  info.documents.apis[op] = FILE_OPS[op];
  try {
    const r = (await getClient(dataSourcesInfo).executeAsync<object, unknown>({
      connectorOperation: {
        tableName: "documents",
        operationName: op,
        parameters: { dataset: site.replace(/\/$/, ""), ...params },
      },
    })) as { success?: boolean; data?: unknown; error?: unknown };
    if (r && r.success === false) return { ok: false, status: summarizeError(r.error), data: r.error ?? null };
    return { ok: true, status: "", data: (r as { data?: unknown })?.data ?? null };
  } catch (e) {
    return { ok: false, status: String(e), data: null };
  }
}

/** Create a file from bytes through the connector's own door, the body
 *  declared binary. `folder` is site-relative. The response is the
 *  connector's file metadata (its `Id` is the identifier UpdateFile and
 *  GetFileContent take). */
export function connectorCreateFileBinary(site: string, folder: string, name: string, bytes: Uint8Array): Promise<SpResult> {
  return connectorFileOp(site, "CreateFileBinary", { folderPath: folder, name, body: bytesToBase64(bytes) });
}

/** Replace an EXISTING file's content in place — the list item, its id,
 *  its uniqueId and its history all stay; a new version is added. */
export function connectorUpdateFile(site: string, fileId: string, bytes: Uint8Array): Promise<SpResult> {
  return connectorFileOp(site, "UpdateFileBinary", { id: fileId, body: bytesToBase64(bytes) });
}

/** The connector's file metadata by identifier (Id, Name, Size, Path…). */
export function connectorGetFileMetadata(site: string, fileId: string): Promise<SpResult> {
  return connectorFileOp(site, "GetFileMetadataById", { id: fileId });
}

/** A file's bytes (octet-stream → Uint8Array when the SDK carries it so). */
export function connectorGetFileContent(site: string, fileId: string): Promise<SpResult> {
  return connectorFileOp(site, "GetFileContentBytes", { id: fileId });
}

/** The connector's file identifier for a file, as Create file returned
 *  it on 2026-10-27: the path relative to the SITE (the library's url
 *  name first), URL-encoded with spaces as "+", then encoded again,
 *  lowercase hex — "%252fDMSControlledWorkingDocuments%252fa%2bb.pdf". */
export function connectorFileIdFor(site: string, serverRelativeUrl: string): string {
  const lowerHex = (s: string) => s.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase());
  const once = lowerHex(encodeURIComponent(siteRelativePath(site, serverRelativeUrl)).replace(/%20/g, "+"));
  return lowerHex(encodeURIComponent(once));
}

/** A server-relative url as the connector wants it: relative to the
 *  SITE ("/sites/Dev/Lib/a.pdf" → "/Lib/a.pdf"). */
export function siteRelativePath(site: string, serverRelativeUrl: string): string {
  let sitePath = "";
  try {
    sitePath = new URL(site).pathname.replace(/\/$/, "");
  } catch {
    sitePath = "";
  }
  return sitePath !== "" && serverRelativeUrl.toLowerCase().startsWith(sitePath.toLowerCase()) ? serverRelativeUrl.slice(sitePath.length) : serverRelativeUrl;
}

/** The label of a file's current version ("12.0"), "" when unread. */
export async function fetchVersionLabel(site: string, url: string): Promise<string> {
  const r = await spRequest(site, "GET", `${filePath(url)}?$select=UIVersionLabel`);
  const v = ((r.data ?? {}) as { UIVersionLabel?: unknown }).UIVersionLabel;
  return r.ok && typeof v === "string" ? v : "";
}

/** The file's number and its name, in one read: what a version stamp is
 *  made from (versionStamp.ts). */
export async function fetchFileStamp(site: string, url: string): Promise<{ label: string; name: string; error: string }> {
  const r = await spRequest(site, "GET", `${filePath(url)}?$select=UIVersionLabel,Name`);
  const d = (r.data ?? {}) as { UIVersionLabel?: unknown; Name?: unknown };
  if (!r.ok) return { label: "", name: "", error: r.status };
  return { label: typeof d.UIVersionLabel === "string" ? d.UIVersionLabel : "", name: typeof d.Name === "string" ? d.Name : "", error: "" };
}

export function fetchFileInfo(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "GET", `${filePath(url)}?$select=Length,CheckOutType,Name,TimeLastModified`);
}

/** Is the file checked in, and with which words? What a check-in that
 *  gave no answer is judged by (versionStamp.ts). null = unread. */
export async function fetchCheckInState(site: string, url: string): Promise<{ out: boolean; comment: string } | null> {
  const r = await spRequest(site, "GET", `${filePath(url)}?$select=CheckOutType,CheckInComment`);
  const d = (r.data ?? {}) as { CheckOutType?: unknown; CheckInComment?: unknown };
  if (!r.ok || typeof d.CheckOutType !== "number") return null;
  return { out: d.CheckOutType !== 2, comment: typeof d.CheckInComment === "string" ? d.CheckInComment : "" };
}

/** A file's PAST versions (the present one is not among them): what the
 *  write tests count. Cancel revision reads `versionStates` (data.ts). */
export function fetchFileVersions(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "GET", `${filePath(url)}/Versions?$select=VersionLabel,Created`);
}

/** Restore a version by its label ("3.0"). SharePoint records the
 *  restored copy as a NEW version — the abandoned drafts stay in
 *  history, which is exactly what an audit trail wants. */
export function restoreFileVersion(site: string, url: string, label: string): Promise<SpResult> {
  return spRequest(
    site,
    "POST",
    `${filePath(url)}/Versions/RestoreByLabel(versionlabel='${spAddr(label)}')`
  );
}

/** What was said at the file's latest check-in ("" = nothing, or unread). */
export async function fetchCheckInComment(site: string, url: string): Promise<string> {
  const r = await spRequest(site, "GET", `${filePath(url)}?$select=CheckInComment`);
  const v = ((r.data ?? {}) as { CheckInComment?: unknown }).CheckInComment;
  return r.ok && typeof v === "string" ? v : "";
}

/** A file found by its unique id: where it is and what it is called. */
export async function fetchFileByUid(site: string, uid: string): Promise<{ url: string; name: string; error: string }> {
  const r = await spRequest(site, "GET", `_api/web/GetFileById('${uid}')?$select=ServerRelativeUrl,Name`);
  const d = (r.data ?? {}) as { ServerRelativeUrl?: unknown; Name?: unknown };
  if (!r.ok || typeof d.ServerRelativeUrl !== "string") return { url: "", name: "", error: r.status || "The file was not found." };
  return { url: d.ServerRelativeUrl, name: typeof d.Name === "string" ? d.Name : "", error: "" };
}

/** A file's unique id by its path ("" = unread): what its preview asks by. */
export async function fetchFileUid(site: string, url: string): Promise<string> {
  const r = await spRequest(site, "GET", `${filePath(url)}?$select=UniqueId`);
  const v = ((r.data ?? {}) as { UniqueId?: unknown }).UniqueId;
  return r.ok && typeof v === "string" ? v : "";
}

/** The list item behind a file — its id is what metadata writes
 *  address; the GUID rides along so a flag can follow the file (issue 23). */
export function fetchFileItemId(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "GET", `${filePath(url)}/ListItemAllFields?$select=Id,GUID`);
}

/**
 * The modern move / copy roads (`SP.MoveCopyUtil`), the ones SharePoint's
 * own "Move to" uses — probed 2026-10-08 for document ingestion
 * (document-ingestion-proposal-2026-10.md): a file moved between two
 * libraries of one site, what it carries (metadata, version history)
 * and the state it lands in. Both take ABSOLUTE urls. overwrite=false
 * makes a name collision a clean refusal, the ingestion rule.
 */
export function moveFileByPath(
  site: string,
  srcAbsoluteUrl: string,
  destAbsoluteUrl: string
): Promise<SpResult> {
  return spRequest(site, "POST", "_api/SP.MoveCopyUtil.MoveFileByPath(overwrite=@a1)?@a1=false", {
    headers: JSON_BODY,
    body: JSON.stringify({
      srcPath: { DecodedUrl: srcAbsoluteUrl },
      destPath: { DecodedUrl: destAbsoluteUrl },
      options: { KeepBoth: false, ResetAuthorAndCreatedOnCopy: false, ShouldBypassSharedLocks: true, RetainEditorAndModifiedOnMove: true },
    }),
  });
}

/** overwrite=true is the REPLACE road (2026-10-27): the legacy
 *  `copyto(boverwrite=true)` DELETES and recreates the list item ("Item
 *  does not exist" on the next write — new id, new uniqueId, every link
 *  and favourite anchored to it orphaned); the modern road is the one
 *  SharePoint's own "Replace" uses and keeps the item. */
export function copyFileByPath(
  site: string,
  srcAbsoluteUrl: string,
  destAbsoluteUrl: string,
  overwrite = false,
  /** true = the copy is a new document of the copier's (a template
   *  copy); false = it keeps who made the source and when (ingestion). */
  resetAuthor = false
): Promise<SpResult> {
  return spRequest(site, "POST", `_api/SP.MoveCopyUtil.CopyFileByPath(overwrite=@a1)?@a1=${overwrite ? "true" : "false"}`, {
    headers: JSON_BODY,
    body: JSON.stringify({
      srcPath: { DecodedUrl: srcAbsoluteUrl },
      destPath: { DecodedUrl: destAbsoluteUrl },
      options: { KeepBoth: false, ResetAuthorAndCreatedOnCopy: resetAuthor, ShouldBypassSharedLocks: true },
    }),
  });
}

/** The list item behind a file with the probe's fields of interest:
 *  Title, moderation status, the UI version label. Under
 *  odata=nometadata the underscore fields arrive as OData__… */
export function fetchFileItemState(site: string, url: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `${filePath(url)}/ListItemAllFields?$select=Id,Title,OData__ModerationStatus,OData__UIVersionString`
  );
}

/** A library's rules the ingestion run must respect. */
export function fetchListRules(site: string, listId: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')?$select=Title,EnableModeration,ForceCheckout,EnableVersioning,EnableMinorVersions`
  );
}

/** Create a folder by its server-relative path (an ingestion task's
 *  folder, 2026-10-08). Creating one that exists is a clean success.
 *
 *  `AddUsingPath`, not the older `folders/add`: that one decodes the
 *  name a second time (2026-12-06). The older call made "it is already
 *  there" a success by itself and ingestion relies on that, so a
 *  refusal is checked against the folder: if it exists, that is the
 *  answer. */
export async function createFolder(site: string, serverRelativePath: string): Promise<SpResult> {
  const made = await spRequest(site, "POST", `_api/web/Folders/AddUsingPath(decodedurl='${spAddr(serverRelativePath)}')`);
  if (made.ok) return made;
  const there = await spRequest(site, "GET", `${folderPath(serverRelativePath)}?$select=Exists`);
  return there.ok && ((there.data ?? {}) as { Exists?: unknown }).Exists === true
    ? { ok: true, status: "", data: there.data }
    : made;
}

export function recycleFolder(site: string, serverRelativePath: string): Promise<SpResult> {
  return spRequest(site, "POST", `${folderPath(serverRelativePath)}/recycle()`);
}

/** A folder's own item count (files + sub-folders) — "is it empty?". */
export function fetchFolderCounts(site: string, serverRelativePath: string): Promise<SpResult> {
  return spRequest(site, "GET", `${folderPath(serverRelativePath)}?$select=ItemCount,Exists`);
}

export function recycleFile(site: string, url: string): Promise<SpResult> {
  return spRequest(site, "POST", `${filePath(url)}/recycle()`);
}

/**
 * Metadata written the way SharePoint writes it itself. Taxonomy, date,
 * choice and person all arrive as DISPLAY TEXT and SharePoint coerces
 * them — the alternative is a PATCH per field type plus hidden note
 * fields for taxonomy, which is exactly the code that gets a term set
 * subtly wrong. Field-level failures come back per field rather than
 * failing the whole call, so the form can point at the offending row.
 */
/**
 * A taxonomy value written the documented REST way: a typed
 * TaxonomyFieldValue in a verbose MERGE. Needs the list's item entity
 * type, which is why it takes one — SharePoint refuses an untyped body
 * on this route. Kept alongside ValidateUpdateListItem rather than
 * replacing it: form values handle every other column type, and this
 * one only exists because the tagging-UI validator rejected all four
 * documented form-value shapes on this tenant (measured 2026-08-03).
 *
 * Two verbs on purpose. The classic form is POST plus an
 * `X-HTTP-Method: MERGE` header — but the apihub gateway forwards a
 * FILTERED header set, and if it strips the override, SharePoint
 * receives a bare POST to items(id): an attempted CREATE with a verbose
 * body, which dies server-side as a 502. A true PATCH verb needs no
 * override header, so it cannot be broken that way.
 */
/** One item's RAW field values (5H1 prefill): taxonomy arrives as
 *  {Label, TermGuid, WssId} objects (arrays when multi), dates as ISO,
 *  text/choice verbatim — the register's RLDAS strings lose the term
 *  ids this read keeps. Person fields arrive as lookup IDs only; the
 *  caller takes person emails from the RLDAS row instead. */
export function fetchListItem(site: string, listId: string, itemId: number): Promise<SpResult> {
  return spRequest(site, "GET", `_api/web/lists(guid'${listId}')/items(${itemId})`);
}

export function patchTaxonomyField(
  site: string,
  listId: string,
  itemId: number,
  entityType: string,
  field: string,
  label: string,
  termId: string,
  verb: "PATCH" | "MERGE" = "PATCH"
): Promise<SpResult> {
  return spRequest(
    site,
    verb === "PATCH" ? "PATCH" : "POST",
    `_api/web/lists(guid'${listId}')/items(${itemId})`,
    {
      headers: {
        "Content-Type": "application/json;odata=verbose",
        Accept: "application/json;odata=verbose",
        ...(verb === "MERGE" ? { "X-HTTP-Method": "MERGE" } : {}),
        "IF-MATCH": "*",
      },
      body: JSON.stringify({
        __metadata: { type: entityType },
        [field]: {
          __metadata: { type: "SP.Taxonomy.TaxonomyFieldValue" },
          Label: label,
          TermGuid: termId,
          WssId: -1,
        },
      }),
    }
  );
}

/** One field's full schema — the taxonomy column's SchemaXml names its
 *  hidden note field (TextField="{guid}"), which cannot be guessed. */
export function fetchFieldSchema(
  site: string,
  listId: string,
  internal: string
): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')/fields/getbyinternalnameortitle('${spAddr(internal)}')?$select=SchemaXml,InternalName`
  );
}

/** A field by its GUID — how a TextField reference resolves to a name. */
export function fetchFieldByGuid(site: string, listId: string, guid: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')/fields(guid'${guid}')?$select=InternalName`
  );
}

/**
 * The connector's own typed item surface — the operation the flow
 * "Update item" action calls. Untried until now: everything else here
 * tunnels raw REST through HttpRequest, but THIS is the layer Microsoft
 * maintains the taxonomy serialisation for (a term travels as an
 * object, not a magic string), so it is the strongest candidate when
 * the REST routes fail.
 */
export async function connectorPatchItem(
  site: string,
  listId: string,
  itemId: number,
  item: Record<string, unknown>
): Promise<SpResult> {
  declare();
  const info = dataSourcesInfo as unknown as { documents: { apis: Record<string, unknown> } };
  info.documents.apis["PatchItem"] ??= {
    path: "/{connectionId}/datasets/{dataset}/tables/{table}/items/{id}",
    method: "PATCH",
    parameters: [
      { name: "connectionId", in: "path", required: true, type: "string" },
      { name: "dataset", in: "path", required: true, type: "string" },
      { name: "table", in: "path", required: true, type: "string" },
      { name: "id", in: "path", required: true, type: "integer" },
      { name: "item", in: "body", required: true, type: "object" },
    ],
    responseInfo: { "200": { type: "object" } },
  };
  try {
    const r = (await getClient(dataSourcesInfo).executeAsync<object, unknown>({
      connectorOperation: {
        tableName: "documents",
        operationName: "PatchItem",
        parameters: {
          dataset: site.replace(/\/$/, ""),
          table: listId,
          id: itemId,
          item,
        },
      },
    })) as { success?: boolean; data?: unknown; error?: unknown };
    if (r && r.success === false) {
      return { ok: false, status: summarizeError(r.error), data: r.error ?? null };
    }
    return { ok: true, status: "", data: (r as { data?: unknown })?.data ?? null };
  } catch (e) {
    return { ok: false, status: String(e), data: null };
  }
}

/** Graph-style fields PATCH on the site-scoped v2.0 drive surface — a
 *  wholly different write pipeline (no tagging-UI validator, no verbose
 *  CSOM), addressed by file name at the library root. */
export function patchDriveItemFields(
  site: string,
  driveId: string,
  fileName: string,
  fields: Record<string, unknown>
): Promise<SpResult> {
  return spRequest(
    site,
    "PATCH",
    `_api/v2.0/drives/${driveId}/root:/${encodeURIComponent(fileName)}:/listItem/fields`,
    {
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(fields),
    }
  );
}

/** The entity type name a verbose PATCH has to declare. */
export function fetchListEntityType(site: string, listId: string): Promise<SpResult> {
  return spRequest(
    site,
    "GET",
    `_api/web/lists(guid'${listId}')?$select=ListItemEntityTypeFullName`
  );
}

export function validateUpdateListItem(
  site: string,
  listId: string,
  itemId: number,
  values: { FieldName: string; FieldValue: string }[],
  // NOT a harmless default: bNewDocumentUpdate=true means "the write
  // straight after an upload" and SharePoint CHECKS THE FILE IN as part
  // of it. Hardcoded true, it silently released the probe's check-out
  // between the text write and the taxonomy writes, which then all
  // failed "not checked out" — five runs to catch (2026-08-03).
  // Ordinary edits pass false.
  newDocument = false
): Promise<SpResult> {
  // a person field names its people by claims login; each is sent by
  // the login SharePoint knows them by (signInClaims, below)
  return signInClaims(values.map((v) => v.FieldValue)).then((byLogin) =>
    spRequest(
      site,
      "POST",
      `_api/web/lists(guid'${listId}')/items(${itemId})/ValidateUpdateListItem`,
      {
        headers: { "Content-Type": "application/json;odata=nometadata" },
        body: JSON.stringify({ formValues: values.map((v) => ({ ...v, FieldValue: byLogin(v.FieldValue) })), bNewDocumentUpdate: newDocument }),
      }
    )
  );
}

/**
 * THE one rule for writing people into SharePoint (issue review
 * 2026-11-29, O4). The app builds a claims login from the address it
 * holds for a person — their MAIL address. SharePoint's login is their
 * SIGN-IN name. For a person whose two differ, the login named nobody.
 *
 * Every write that names people passes through here: the addresses in
 * its claims are looked up in the directory (once each per session;
 * the signed-in person's own and anyone already picked from a search
 * cost nothing), and the returned function rewrites a text's claims by
 * sign-in name. A lookup that fails, or takes more than six seconds,
 * leaves that address as it was — the write goes as it always did.
 */
async function signInClaims(texts: string[]): Promise<(text: string) => string> {
  const need = unknownAddresses(claimAddresses(texts));
  if (need.length > 0) {
    await Promise.all(need.map((a) => inTime(signInNameOf(a), 6000).catch(() => "")));
  }
  return rewriteClaims;
}

/** The site's regional settings — the forms engine validates dates in
 *  the SITE's short date format, not ISO ("Enter a date like this:
 *  2/23/2012", measured 2026-08-04), so a date write needs to know. */
export function fetchRegionalSettings(site: string): Promise<SpResult> {
  return spRequest(site, "GET", "_api/web/RegionalSettings?$select=LocaleId");
}

/** One term level: children of a set (parentId "") or of a term. */
export function fetchTermChildren(
  site: string,
  setId: string,
  parentId: string,
  /** The term descriptions too (issue 13: "what does High mean?") —
   *  the walk retries without them if the road refuses the select. */
  withDescriptions = true
): Promise<SpResult> {
  const base = parentId === ""
    ? `_api/v2.1/termStore/sets/${setId}/children`
    : `_api/v2.1/termStore/sets/${setId}/terms/${parentId}/children`;
  return spRequest(site, "GET", `${base}?$select=id,labels${withDescriptions ? ",descriptions" : ""}`, {
    headers: { Accept: "application/json" },
  });
}

// ---- term-store writes (5F — org → term set push sync) -----------------
// Same v2.1 door as the reads above; the signed-in user needs term-set
// edit rights (group manager / contributor in the term store), and a
// refusal comes back as an honest {ok:false} the sync log surfaces.

/** The term store's default language — new labels must speak it. */
export function fetchTermStoreLanguage(site: string): Promise<SpResult> {
  return spRequest(site, "GET", "_api/v2.1/termStore?$select=defaultLanguageTag", {
    headers: { Accept: "application/json" },
  });
}

// ---- term manager (2026-10-12, term-store-proposal-2026-10.md §3) ------

/** The store's working languages: the manager offers a row per language
 *  the store is configured with, never one it invents. */
export function fetchTermStoreLanguages(site: string): Promise<SpResult> {
  return spRequest(site, "GET", "_api/v2.1/termStore?$select=defaultLanguageTag,languageTags", {
    headers: { Accept: "application/json" },
  });
}

/** One term with its labels AND descriptions — what the manager edits. */
export function fetchTermDetail(site: string, setId: string, termId: string): Promise<SpResult> {
  return spRequest(site, "GET", `_api/v2.1/termStore/sets/${setId}/terms/${termId}?$select=id,labels,descriptions`, {
    headers: { Accept: "application/json" },
  });
}

/** Replace a term's labels and descriptions in one PATCH (the GUID, and
 *  so every tag, is kept). The caller composes the full collections. */
export function patchTerm(
  site: string,
  setId: string,
  termId: string,
  body: { labels: { languageTag: string; name: string; isDefault: boolean }[]; descriptions?: { languageTag: string; description: string }[] }
): Promise<SpResult> {
  return spRequest(site, "PATCH", `_api/v2.1/termStore/sets/${setId}/terms/${termId}`, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, labels: body.labels.map((l) => ({ ...l, name: storeLabel(l.name) })) }),
  });
}

/** PATCH arbitrary fields on a term — the retire road tries
 *  `isDeprecated` here; a refusal is the caller's signal to fall back. */
export function patchTermFields(site: string, setId: string, termId: string, body: Record<string, unknown>): Promise<SpResult> {
  return spRequest(site, "PATCH", `_api/v2.1/termStore/sets/${setId}/terms/${termId}`, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Delete a term — the manager offers it only for a term with no
 *  children and no tagged document (a search count of zero). */
export function deleteTerm(site: string, setId: string, termId: string): Promise<SpResult> {
  return spRequest(site, "DELETE", `_api/v2.1/termStore/sets/${setId}/terms/${termId}`, {
    headers: { Accept: "application/json" },
  });
}

/** One term with its FULL label collection — read before a rename so
 *  synonyms and other-language labels survive the PATCH (labels is
 *  replaced whole, not merged). */
export function fetchTerm(site: string, setId: string, termId: string): Promise<SpResult> {
  return spRequest(site, "GET", `_api/v2.1/termStore/sets/${setId}/terms/${termId}?$select=id,labels`, {
    headers: { Accept: "application/json" },
  });
}

/** Create a term under a parent (parentId "" = the set root). */
/** The term store refuses "&" in a label through this API (400) and
 *  writes its own fullwidth "＆" from the UI — so every label the app
 *  sends carries "＆"; the comparison reads both as "&" (labelKey). */
export const storeLabel = (name: string): string => name.replace(/&/g, "\uFF06");

export function createTerm(
  site: string,
  setId: string,
  parentId: string,
  name: string,
  languageTag: string
): Promise<SpResult> {
  const uri = parentId === ""
    ? `_api/v2.1/termStore/sets/${setId}/children`
    : `_api/v2.1/termStore/sets/${setId}/terms/${parentId}/children`;
  return spRequest(site, "POST", uri, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ labels: [{ languageTag, name: storeLabel(name), isDefault: true }] }),
  });
}

/** Replace a term's label collection (the in-place rename — the GUID,
 *  and with it every document tag and stage mapping, stays put). */
export function patchTermLabels(
  site: string,
  setId: string,
  termId: string,
  labels: { languageTag: string; name: string; isDefault: boolean }[]
): Promise<SpResult> {
  return spRequest(site, "PATCH", `_api/v2.1/termStore/sets/${setId}/terms/${termId}`, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ labels: labels.map((l) => ({ ...l, name: storeLabel(l.name) })) }),
  });
}

/**
 * The Organisation term set flattened to label paths, walked level by
 * level (v2.1 has no subtree expand). Depth-capped and request-capped —
 * a drift report is an admin surface, not a hot path.
 */
export interface TermNode {
  /** Term id — what search filtering keys on (owstaxId… properties). */
  id: string;
  /** Full label path from the set root, e.g. ["Bell Bay", "Casting"]. */
  labels: string[];
  /** The term's description in the store's language ("" = none) —
   *  shown as a tooltip on filter pills (issue 13). */
  description?: string;
}

export interface TermWalk {
  nodes: TermNode[];
  /** The request budget ran out — the deepest levels are missing. */
  truncated: boolean;
  /** Children requests that failed (a throttle, a refusal): those
   *  parents' subtrees are missing. A SYNC treats any as partial;
   *  a filter pane shows what it got. */
  failed?: number;
  error: string;
}

// Session cache — term sets change rarely, and the walk is the docs
// tab's slowest load (Ben timed it). In the hub tab, every library
// click re-mounts the screen, so without this the walk re-ran on every
// navigation. The settings save invalidates it.
const termCache = new Map<string, Promise<TermWalk>>();

/** Cross-session walk store (localStorage). Cleared with the session
 *  cache — the 5F sync invalidates through here, so a synced tree is
 *  never served stale. */
const WALK_STORE = "ltk-termwalk";

export function invalidateTermPaths(): void {
  termCache.clear();
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(WALK_STORE)) localStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable = nothing was cached there anyway */
  }
}

/**
 * The term walk for SCREEN TREES (browse folders, filter pills): serves
 * the last session's walk from localStorage INSTANTLY when one exists,
 * while the live walk refreshes the store in the background for next
 * time — org structures change rarely, and the tree appearing at once
 * beats being one rename fresher (Ben, 2026-08-08). The drift report
 * and the 5F sync must keep calling fetchTermPaths — a STALE tree fed
 * to the sync executor would recreate terms it cannot see.
 */
/** How a screen tree wants its walk delivered (2026-10-26 report 1):
 *  `onLevel` hands over the nodes so far after every level, so a pane
 *  paints while the deeper levels are still coming; `firstLabel` names
 *  the term (its last label, case-blind) whose subtree is walked FIRST,
 *  the moment it appears — the viewer's own site leads the pane, so it
 *  should lead the walk. */
export interface TermWalkProgress {
  onLevel?: (nodes: TermNode[]) => void;
  firstLabel?: string;
}

export function cachedTermPaths(
  site: string,
  setId: string,
  maxDepth = 4,
  maxRequests = 120,
  progress?: TermWalkProgress
): Promise<TermWalk> {
  // the budget is in the key: a 60-request walk must never serve a
  // 6000-request ask (issue 13 — a truncated walk, cached, left parent
  // terms with no descendants and filters matching nothing)
  const key = `${WALK_STORE}|${site}|${setId}|${maxDepth}|${maxRequests}`;
  let stored: TermWalk | null = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const p = JSON.parse(raw) as { nodes?: TermNode[]; truncated?: boolean };
      if (Array.isArray(p.nodes) && p.nodes.length > 0) {
        stored = { nodes: p.nodes, truncated: p.truncated === true, error: "" };
      }
    }
  } catch {
    /* unreadable = no cache */
  }
  const live = fetchTermPaths(site, setId, maxDepth, maxRequests, progress).then((r) => {
    // only a WHOLE walk is kept: a cut-short or part-failed one would
    // be served again and again
    if (r.error === "" && r.nodes.length > 0 && !r.truncated && (r.failed ?? 0) === 0) {
      try {
        localStorage.setItem(key, JSON.stringify({ nodes: r.nodes, truncated: r.truncated }));
      } catch {
        /* storage full or absent — the session cache still holds it */
      }
    }
    return r;
  });
  return stored !== null ? Promise.resolve(stored) : live;
}

export function fetchTermPaths(
  site: string,
  setId: string,
  maxDepth = 4,
  maxRequests = 120,
  progress?: TermWalkProgress
): Promise<TermWalk> {
  const key = `${site}|${setId}|${maxDepth}|${maxRequests}`;
  let hit = termCache.get(key);
  if (hit === undefined) {
    const t0 = tnow();
    // progress rides only the walk this call starts — a walk already
    // under way answers whole, which is the final paint anyway
    hit = walkTermSet(site, setId, maxDepth, maxRequests, progress).then((r) => {
      // the walk as a whole, on top of its per-level calls
      markTiming("term walk", t0, `${setId.slice(0, 8)} ${r.nodes.length} terms`, r.error !== "");
      return r;
    });
    // a failed or empty walk must not stick as the cached answer
    hit.then(
      (r) => {
        if (r.error !== "" || r.nodes.length === 0) termCache.delete(key);
      },
      () => termCache.delete(key)
    );
    termCache.set(key, hit);
  }
  return hit;
}

/** Breadth-first, one PARALLEL batch per level: wall time is the tree's
 *  depth in round-trips, not its node count — sequential per-node walking
 *  took ~8 gateway round-trips even for a two-branch dev tree. */
async function walkTermSet(
  site: string,
  setId: string,
  maxDepth: number,
  maxRequests: number,
  progress?: TermWalkProgress
): Promise<TermWalk> {
  const nodes: TermNode[] = [];
  let requests = 0;
  let truncated = false;
  let firstError = "";
  const label = (t: Record<string, unknown>): string => {
    const labels = t.labels as { name?: string; isDefault?: boolean }[] | undefined;
    if (!Array.isArray(labels)) return "";
    const def = labels.find((l) => l.isDefault) ?? labels[0];
    return (def?.name ?? "").trim();
  };
  let failed = 0;
  // one level's parents go in CHUNKS of this many concurrent requests:
  // a production organisation set has hundreds of parents per level
  // (Ben, 2026-10-13: the 120-request budget cut the walk short and
  // the sync refused), and the connector throttles a burst past ~600 a
  // minute — so the budget is now large and the burst is bounded
  const CHUNK = 16;
  let describe = true;
  const fetchOnce = async (parentId: string): Promise<SpResult> => {
    const r = await fetchTermChildren(site, setId, parentId, describe);
    if (r.ok) return r;
    // a road that refuses the descriptions select answers 400 at once:
    // drop them for the rest of the walk rather than lose the walk
    if (describe && /400|bad request|property/i.test(r.status)) {
      describe = false;
      const again = await fetchTermChildren(site, setId, parentId, false);
      if (again.ok) return again;
    }
    // one retry after a breath: a throttled request usually lands then
    await new Promise((res) => setTimeout(res, 1500));
    return fetchTermChildren(site, setId, parentId, describe);
  };
  const descriptionOf = (t: Record<string, unknown>): string => {
    const ds = t.descriptions as { description?: string; languageTag?: string }[] | undefined;
    if (!Array.isArray(ds)) return "";
    const hit = ds.find((d) => (d.description ?? "").trim() !== "");
    return (hit?.description ?? "").trim();
  };
  type Parent = { id: string; labels: string[] };
  /** Parents whose children are already in `nodes` — the first-branch
   *  walk reads them ahead of the level walk, which then skips them. */
  const walked = new Set<string>();
  const firstLabelL = (progress?.firstLabel ?? "").trim().toLowerCase();
  let firstDone = firstLabelL === "";
  const emit = () => progress?.onLevel?.(termTreeOrder([...nodes]));
  /** One level of parents → their children appended to `nodes`; hands
   *  back the next level's parents. */
  const expand = async (parents: Parent[]): Promise<Parent[] | null> => {
    if (requests + parents.length > maxRequests) {
      truncated = true;
      return null;
    }
    requests += parents.length;
    const results: SpResult[] = [];
    for (let at = 0; at < parents.length; at += CHUNK) {
      results.push(...(await Promise.all(parents.slice(at, at + CHUNK).map((p) => fetchOnce(p.id)))));
    }
    const next: Parent[] = [];
    for (let i = 0; i < parents.length; i++) {
      walked.add(parents[i].id);
      const r = results[i];
      if (!r.ok) {
        failed++;
        if (firstError === "") firstError = r.status;
        continue; // a partial tree beats none — the error only surfaces if NOTHING loads
      }
      const terms = Array.isArray((r.data as { value?: unknown[] })?.value)
        ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[])
        : [];
      for (const t of terms) {
        const name = label(t);
        const id = typeof t.id === "string" ? t.id : "";
        if (name === "" || id === "") continue;
        const labels = [...parents[i].labels, name];
        const description = descriptionOf(t);
        nodes.push(description !== "" ? { id, labels, description } : { id, labels });
        next.push({ id, labels });
      }
    }
    return next;
  };
  let frontier: Parent[] = [{ id: "", labels: [] }];
  while (frontier.length > 0) {
    const parents = frontier.filter((p) => p.labels.length < maxDepth && !walked.has(p.id));
    if (parents.length === 0) break;
    const next = await expand(parents);
    if (next === null) break;
    // the viewer's own branch, the moment its root appears: walked to
    // the bottom before the rest of this level's siblings go deeper
    if (!firstDone) {
      const root = next.find((p) => p.labels[p.labels.length - 1].toLowerCase() === firstLabelL);
      if (root !== undefined) {
        firstDone = true;
        let sub: Parent[] = [root];
        while (sub.length > 0) {
          const ps = sub.filter((p) => p.labels.length < maxDepth);
          if (ps.length === 0) break;
          const deeper = await expand(ps);
          if (deeper === null) break;
          sub = deeper;
        }
        emit();
        frontier = next;
        continue;
      }
    }
    emit();
    frontier = next;
  }
  return {
    // the walk collects level by level; callers render array order, so
    // hand back depth-first order (children under their parent)
    nodes: termTreeOrder(nodes),
    truncated,
    failed,
    error: nodes.length === 0 ? firstError : "",
  };
}
