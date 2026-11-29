// A person's favourites WITH their column values (Ben, 2026-11-30: in
// Documents and in the field interface a favourite showed its name and
// nothing else). A favourite is kept as the file alone — its unique id,
// name, path and library — so it can be listed without asking
// SharePoint; the columns have to be read.
//
// One question per library, by the files' unique ids (a rename or a
// move inside the library keeps the id). Whatever that does not bring
// back is asked for again by path; whatever is still missing — a
// deleted file, a library the person can no longer read — is listed
// as it was kept, by its name, so a favourite never silently vanishes.
// The reader is handed in, so the rule is tested without SharePoint.

import { DocRow, buildRenderViewXml } from "./rows";
import type { FavDoc } from "./views";

export type FavRead = (listId: string, viewXml: string) => Promise<{ rows: DocRow[]; error: string }>;

/** A favourite as a row with nothing known of it but what was kept. */
export function bareFavourite(f: FavDoc): DocRow {
  return { id: 0, uniqueId: f.uniqueId, name: f.name, ext: f.ext, serverUrl: f.serverUrl, listId: f.listId, modified: "", values: {} };
}

const low = (s: string): string => s.trim().toLowerCase();
const uid = (s: string): string => low(s).replace(/^\{|\}$/g, "");
/** In-clauses are kept short: a long one is refused. */
const CHUNK = 60;

/** The favourites as rows, in the order they were kept. `fieldsFor`
 *  names the columns to bring back for a library (only ones it
 *  carries; few — SharePoint throttles a query over many lookup
 *  columns). */
export async function favouriteRows(favs: FavDoc[], fieldsFor: (listId: string) => string[], read: FavRead): Promise<DocRow[]> {
  const found = new Map<string, DocRow>();
  const byLib = new Map<string, FavDoc[]>();
  for (const f of favs) byLib.set(low(f.listId), [...(byLib.get(low(f.listId)) ?? []), f]);
  await Promise.all(
    [...byLib.entries()].map(async ([listId, mine]) => {
      if (listId === "") return;
      const fields = fieldsFor(listId);
      const ask = async (how: "uniqueIdIn" | "fileRefIn", some: FavDoc[]): Promise<DocRow[]> => {
        const out: DocRow[] = [];
        for (let i = 0; i < some.length; i += CHUNK) {
          const part = some.slice(i, i + CHUNK);
          const values = how === "uniqueIdIn" ? part.map((f) => f.uniqueId) : part.map((f) => f.serverUrl).filter((r) => r !== "");
          if (values.length === 0) continue;
          const page = await read(listId, buildRenderViewXml({ [how]: values, fields, rowLimit: values.length + 5, scope: "recursive" })).catch(() => ({ rows: [] as DocRow[], error: "failed" }));
          if (page.error === "") out.push(...page.rows);
        }
        return out;
      };
      for (const r of await ask("uniqueIdIn", mine)) {
        const f = mine.find((x) => uid(x.uniqueId) === uid(r.uniqueId));
        if (f) found.set(uid(f.uniqueId), r);
      }
      const missing = mine.filter((f) => !found.has(uid(f.uniqueId)));
      if (missing.length === 0) return;
      for (const r of await ask("fileRefIn", missing)) {
        const f = missing.find((x) => x.serverUrl !== "" && low(x.serverUrl) === low(r.serverUrl));
        if (f) found.set(uid(f.uniqueId), r);
      }
    })
  );
  // the row keeps the favourite's own unique id, so "is this starred"
  // and "unstar it" go on matching whatever spelling the feed gave
  return favs.map((f) => {
    const r = found.get(uid(f.uniqueId));
    return r ? { ...r, uniqueId: f.uniqueId, listId: f.listId } : bareFavourite(f);
  });
}
