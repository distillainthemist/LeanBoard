// SharePoint for the hub's harness: one library of standards, enough of
// it for the Documents register to open, page and be read again.
import { emptyAppDocsConfig } from "../src/docs/model";
import { saveAppDocsConfig, saveDocLibrary } from "../src/docs/docsStore";
import { appearsAs } from "./hubSharePointRow";

export const DOCS_SITE = "https://example.sharepoint.com/sites/dms";
const LIST = "11111111-aaaa-4aaa-8aaa-111111111111";

// ?org=ms: an Organisation term set of two sites, each of its requests
// held that long; the register then opens on the viewer's own site
const ORG = "22222222-aaaa-4aaa-8aaa-222222222222";
const q = new URLSearchParams(location.search);
const orgHold = q.get("org") === null ? null : Number(q.get("org"));
const orgCol = { internal: "OrgUnit", label: "Organisation", available: true, inDefault: false, role: "orgUnit", termSetId: ORG };

export async function installSharePoint(note: (what: string) => void) {
  await saveAppDocsConfig({ ...emptyAppDocsConfig(), siteUrl: DOCS_SITE, ...(orgHold !== null ? { orgSetId: ORG } : {}) });
  await saveDocLibrary({ listId: LIST, siteUrl: DOCS_SITE, name: "Standards", libType: "record", config: { title: "Standards", columns: orgHold !== null ? [orgCol] : [], statusColors: {}, renditionPath: "" } });
  const minute = 60_000;
  const start = Date.now() - 600 * minute;
  // newest first, as the register's own order is
  const docs = Array.from({ length: 180 }, (_, i) => ({ id: i + 1, name: `Procedure ${String(i + 1).padStart(3, "0")}.docx`, at: start - i * minute }));
  let changed = start;
  let deleted = start - minute;
  (window as unknown as { __harnessExecute: (r: unknown) => unknown }).__harnessExecute = async (req) => {
    const op = (req as { connectorOperation?: { operationName: string; parameters: Record<string, unknown> } }).connectorOperation;
    if (op?.operationName !== "HttpRequest") return { success: true, data: {} };
    const p = op.parameters.parameters as { method: string; uri: string; body?: string };
    const uri = decodeURIComponent(p.uri);
    if (/RenderListDataAsStream/.test(uri)) {
      const xml = String((JSON.parse(p.body ?? "{}") as { parameters?: { ViewXml?: string } }).parameters?.ViewXml ?? "");
      const limit = Number(/<RowLimit[^>]*>(\d+)</.exec(xml)?.[1] ?? 50);
      const from = Number(/from=(\d+)/.exec(uri)?.[1] ?? 0);
      note(`rows ${from}+${limit}`);
      const sorted = [...docs].sort((a, b) => b.at - a.at);
      return { success: true, data: { Row: sorted.slice(from, from + limit).map(appearsAs), ...(from + limit < sorted.length ? { NextHref: `?from=${from + limit}` } : {}) } };
    }
    if (/termStore\/sets\//.test(uri)) {
      note("terms");
      if (orgHold !== null) await new Promise((r) => setTimeout(r, orgHold));
      const top = /\/children/.test(uri) && !/\/terms\//.test(uri);
      return { success: true, data: { value: top ? ["Weipa", "Bell Bay"].map((n, i) => ({ id: `t${i}`, labels: [{ name: n, isDefault: true, languageTag: "en-US" }], childrenCount: 0 })) : [] } };
    }
    if (/_api\/web\/lists\?/.test(uri)) {
      note("libraries?");
      return { success: true, data: { value: [{ Id: LIST, ItemCount: docs.length, LastItemModifiedDate: new Date(changed).toISOString(), LastItemDeletedDate: new Date(deleted).toISOString() }] } };
    }
    if (/\$select=ItemCount$/.test(uri)) return { success: true, data: { ItemCount: docs.length } };
    note(`sp ${uri.replace(/^.*_api/, "").slice(0, 40)}`);
    return { success: true, data: { value: [] } };
  };
  return {
    rename: (from: string, to: string) => {
      const d = docs.find((x) => x.name === from);
      if (!d) return "no such document";
      d.name = to;
      changed = Date.now();
      return "changed";
    },
    add: (name: string) => {
      changed = Date.now();
      docs.push({ id: docs.length + 1000, name, at: changed });
    },
    remove: (name: string) => {
      const i = docs.findIndex((x) => x.name === name);
      if (i >= 0) docs.splice(i, 1);
      deleted = Date.now();
    },
  };
}
