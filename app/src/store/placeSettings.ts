// The settings rows brought level with the places (2026-12-29): the
// organisation's own tree, owners, visions, teams, order of problems, and
// the people of the standard roles. Pure; `placeWork.ts` reads and writes.

import { nameKey } from "../../../shared/schema/namedIds";
import { orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, TreeSite, placesInText, sitesInText } from "../../../shared/schema/places";
import type { Finder } from "./cardPlaces";

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const read = (raw: unknown): unknown => {
  try {
    return JSON.parse(str(raw) || "null") as unknown;
  } catch {
    return null;
  }
};
const obj = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const TREE_COLUMNS = ["ben_ltksitesettingsid", "ben_site", "ben_company", "ben_placeid", "ben_isarchived", "ben_departments", "ben_teams", "ben_companies", "ben_orgowners", "ben_orgvisions", "ben_problemorder", "ben_improvementsettings"];

/** The organisation the settings hold: companies, and each site's tree. */
export function treeOf(rows: Row[], appRow: string): { companies: string[]; sites: TreeSite[] } {
  const sites = rows
    .filter((r) => str(r.ben_site) !== "" && r.ben_site !== appRow)
    .map((r) => ({
      site: str(r.ben_site),
      company: str(r.ben_company).trim(),
      archived: r.ben_isarchived === true,
      departments: list(read(r.ben_departments)).flatMap((d) => (typeof obj(d)?.department === "string" ? [{ department: str(obj(d)!.department), areas: list(obj(d)!.areas).filter((a): a is string => typeof a === "string" && a.trim() !== "") }] : [])),
      teams: list(read(r.ben_teams)).flatMap((t) => (str(obj(t)?.team) !== "" ? [{ department: str(obj(t)!.department), area: str(obj(t)!.area), team: str(obj(t)!.team) }] : [])),
    }));
  const named = list(read(rows.find((r) => r.ben_site === appRow)?.ben_companies)).filter((c): c is string => typeof c === "string" && c.trim() !== "");
  // a site may name a company the list has lost
  return { companies: [...new Set([...named, ...sites.map((s) => s.company).filter((c) => c !== "")])], sites };
}

/** Keys of a map renamed; where both forms are there, today's stands. */
function keysNow(v: unknown, now: (k: string) => string): Row | null {
  const o = obj(v);
  if (o === null) return null;
  const out: Row = {};
  for (const [k, x] of Object.entries(o)) {
    const n = now(k);
    if (!(n in out) || n === k) out[n] = x;
  }
  return out;
}

/** Which place each entry of a list in the tree is: by its id first, then
 *  by its name now, then by a name it had. No place is given to two: a
 *  department added under a name another has just left is a new one, not
 *  the other's earlier name. */
function each<T>(entries: T[], nameOf: (e: T) => string, idOf: (e: T) => string, find: (e: T, id: string) => Place | null): (Place | null)[] {
  const met = entries.map((e) => find(e, idOf(e)));
  const sure = entries.map((e, i) => met[i] !== null && (met[i].id === idOf(e) || nameKey(met[i].name) === nameKey(nameOf(e))));
  const taken = new Set<string>();
  const take = (p: Place | null): Place | null => (p === null || taken.has(p.id) ? null : (taken.add(p.id), p));
  const first = met.map((p, i) => (sure[i] ? take(p) : null));
  return met.map((p, i) => (sure[i] ? first[i] : take(p)));
}

/** The columns of one settings row that are behind the places: names
 *  brought to today's, and the ids of the tree beside them. */
export function settingsNowOf(row: Row, book: PlaceBook, find: Finder, appRow: string): Row {
  const out: Row = {};
  const put = (c: string, next: unknown): void => {
    const raw = str(row[c]);
    if (raw === "" || next === null || JSON.stringify(read(raw)) === JSON.stringify(next)) return;
    out[c] = JSON.stringify(next);
  };
  const company = (c: string): string => (c === "" ? c : (find(orgRef(c), "")?.name ?? c));
  if (row.ben_site === appRow) {
    put("ben_companies", Array.isArray(read(row.ben_companies)) ? [...new Set(list(read(row.ben_companies)).map((c) => (typeof c === "string" ? company(c) : c)))] : null);
    for (const c of ["ben_orgowners", "ben_orgvisions"]) {
      const o = obj(read(row[c]));
      const inner = keysNow(o?.companies, company);
      if (o && inner) put(c, { ...o, companies: inner });
    }
    const imp = obj(read(row.ben_improvementsettings));
    if (imp && Array.isArray(imp.standardRoles))
      put("ben_improvementsettings", {
        ...imp,
        standardRoles: imp.standardRoles.map((r) => (obj(obj(r)?.people) ? { ...(r as Row), people: JSON.parse(sitesInText(JSON.stringify((r as Row).people), book, (s) => find(orgRef("", s), "")?.name)) as unknown } : r)),
      });
    return out;
  }
  const site = str(row.ben_site);
  // the tree says which place each name on this row is; what else is held
  // by a name here (owners, visions) follows it
  const names = new Map<string, string>();
  const keyOf = (d: string, a: string): string => JSON.stringify([nameKey(d), nameKey(a)]);
  const at = (d: string, a = ""): string => names.get(keyOf(d, a)) ?? find(orgRef("", site, d, a), "")?.name ?? (a !== "" ? a : d);
  const place = find(orgRef("", site), str(row.ben_placeid));
  if (place !== null && place.level === "site" && place.id !== str(row.ben_placeid)) out.ben_placeid = place.id;
  if (place !== null && place.level === "site" && place.name !== site) Object.assign(out, { ben_site: place.name, ben_name: place.name });
  const firm = str(row.ben_company).trim();
  if (company(firm) !== firm) out.ben_company = company(firm);
  const tree = read(row.ben_departments);
  if (Array.isArray(tree)) {
    const depts = tree.map((d) => (str(obj(d)?.department) !== "" ? obj(d) : null));
    const found = each(depts, (d) => str(d?.department), (d) => str(d?.id), (d, id) => (d === null ? null : find(orgRef("", site, str(d.department)), id)));
    put("ben_departments", tree.map((raw, i) => {
      const d = depts[i];
      if (d === null) return raw;
      const was = str(d.department);
      names.set(keyOf(was, ""), found[i]?.name ?? was);
      const areas = list(d.areas);
      const ids = obj(d.areaIds) ?? {};
      const inside = each(areas, str, (a) => str(ids[str(a)]), (a, id) => (str(a) === "" ? null : find(orgRef("", site, was, str(a)), id)));
      areas.forEach((a, n) => names.set(keyOf(was, str(a)), inside[n]?.name ?? str(a)));
      const areaIds = Object.fromEntries(inside.flatMap((p) => (p === null ? [] : [[p.name, p.id]])));
      const { id: _id, areaIds: _ids, ...rest } = d;
      return { ...rest, department: found[i]?.name ?? was, areas: areas.map((a, n) => inside[n]?.name ?? a), ...(found[i] ? { id: found[i].id } : {}), ...(Object.keys(areaIds).length > 0 ? { areaIds } : {}) };
    }));
  }
  const teams = read(row.ben_teams);
  if (Array.isArray(teams)) {
    const real = teams.map((t) => (str(obj(t)?.team) !== "" && str(obj(t)?.area) !== "" ? obj(t) : null));
    const found = each(real, (o) => str(o?.team), (o) => str(o?.id), (o, id) => (o === null ? null : find(orgRef("", site, str(o.department), str(o.area), str(o.team)), id)));
    put("ben_teams", teams.map((t, i) => {
      const o = real[i];
      if (o === null) return t;
      const { id: _id, ...rest } = o;
      return { ...rest, department: at(str(o.department)), area: at(str(o.department), str(o.area)), team: found[i]?.name ?? str(o.team), ...(found[i] ? { id: found[i].id } : {}) };
    }));
  }
  const owners = obj(read(row.ben_orgowners));
  if (owners) {
    const areas = keysNow(owners.areas, (k) => {
      const cut = k.indexOf("/");
      return cut < 1 ? k : `${at(k.slice(0, cut))}/${at(k.slice(0, cut), k.slice(cut + 1))}`;
    });
    const departments = keysNow(owners.departments, (d) => at(d));
    put("ben_orgowners", { ...owners, ...(departments ? { departments } : {}), ...(areas ? { areas } : {}) });
  }
  const visions = obj(read(row.ben_orgvisions));
  const departments = keysNow(visions?.departments, (d) => at(d));
  if (visions && departments) put("ben_orgvisions", { ...visions, departments });
  const order = str(row.ben_problemorder);
  const orderNow = placesInText(order, book, find);
  if (orderNow !== order) out.ben_problemorder = orderNow;
  return out;
}
