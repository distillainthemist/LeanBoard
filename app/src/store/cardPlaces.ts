// The places a board's CARDS name in their own settings (2026-12-29): the
// Priorities card's organisation, the Gantt's, and the Advanced winning
// conditions card's site, areas and teams. Brought to the names of today
// as a board is read, and given their ids as one is written, so that a
// card needs to know nothing of either. A card's settings stand under
// `settingsJSON` in a STORED manifest (`slotToJson`), an object, or in
// older rows its text.
//
// Pure.

import { nameKey } from "../../../shared/schema/namedIds";
import { OrgLevel, OrgRef, orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook } from "../../../shared/schema/places";

type Obj = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Which place an address means, after any move. */
export type Finder = (o: OrgRef, id: string) => Place | null;

/** The settings of a card that name one place, field by field. */
const ONE_PLACE: { id: string; at: Partial<Record<OrgLevel, string>> }[] = [
  { id: "prPlace", at: { site: "prSite", department: "prDepartment", area: "prArea" } },
  { id: "gxPlace", at: { site: "gxSite", department: "gxDepartment" } },
];
const ADV = "advConditions"; // ADV_SETTINGS_KEY: the card itself is not loaded with a board

function onePlace(config: Obj, book: PlaceBook, find: Finder, site: string): Obj {
  let out = config;
  for (const f of ONE_PLACE) {
    const held = Object.entries(f.at) as [OrgLevel, string][];
    if (!held.some(([, k]) => str(config[k]) !== "") && str(config[f.id]) === "") continue;
    const o = orgRef();
    for (const [l, k] of held) o[l] = str(config[k]);
    // a card with no site of its own is on its board's
    const own = o.site === "";
    if (own) o.site = site;
    const { at: a, place: p } = book.known(o, str(config[f.id]), find);
    if (p === null ? a === o : !(p.level in f.at)) continue;
    const next: Obj = p === null ? {} : { [f.id]: p.id };
    for (const [l, k] of held) next[k] = l === "site" && own && a.site === site ? "" : a[l];
    if (Object.entries(next).some(([k, v]) => v !== (config[k] ?? ""))) out = { ...out, ...next };
  }
  return out;
}

function conditions(cfg: Obj, book: PlaceBook, find: Finder, boardSite: string): Obj {
  const site = str(cfg.site) || boardSite;
  const at = find(orgRef("", site), "");
  let moved = at !== null && str(cfg.site) !== "" && at.name !== str(cfg.site) && at.level === "site";
  const groups = (Array.isArray(cfg.groups) ? cfg.groups : []).map((g: unknown) => {
    if (!isObj(g)) return g;
    const o = orgRef("", site, str(g.department), str(g.area));
    const { at: a } = book.known(o, "", find);
    const rows = (Array.isArray(g.rows) ? g.rows : []).map((r: unknown) => {
      if (!isObj(r) || r.kind !== "team" || str(r.team) === "") return r;
      const t = find({ ...o, team: str(r.team) }, "");
      if (t === null || t.level !== "team" || t.name === str(r.team)) return r;
      moved = true;
      return { ...r, team: t.name };
    });
    if (a.department === str(g.department) && a.area === str(g.area)) return rows.some((r, i) => r !== (g.rows as unknown[])[i]) ? { ...g, rows } : g;
    moved = true;
    return { ...g, department: a.department, area: a.area, rows };
  });
  return moved ? { ...cfg, ...(str(cfg.site) !== "" && at?.level === "site" ? { site: at.name } : {}), groups } : cfg;
}

/** Every card's settings, changed by `f`; the same text when it changes
 *  nothing, or cannot be read. */
function eachCard(raw: string, f: (was: Obj) => Obj): string {
  let manifest: unknown;
  try {
    manifest = JSON.parse(raw);
  } catch {
    return raw;
  }
  if (!isObj(manifest)) return raw;
  let moved = false;
  for (const list of [manifest.slots, manifest.archivedSlots]) {
    if (!Array.isArray(list)) continue;
    for (const slot of list) {
      if (!isObj(slot)) continue;
      const asText = typeof slot.settingsJSON === "string";
      let was: unknown = slot.settingsJSON;
      try {
        if (asText) was = JSON.parse(slot.settingsJSON as string);
      } catch {
        continue;
      }
      if (!isObj(was)) continue;
      const now = f(was);
      if (now === was) continue;
      slot.settingsJSON = asText ? JSON.stringify(now) : now;
      moved = true;
    }
  }
  return moved ? JSON.stringify(manifest) : raw;
}

/** The Priorities card's own pillar, chosen by its words before
 *  2026-12-29: the id of the pillar called that goes beside them. */
export function pillarIdsNow(raw: string, pillars: { id: string; name: string }[]): string {
  if (!raw.includes("prPillar")) return raw;
  return eachCard(raw, (was) => {
    const c = was.config;
    if (!isObj(c) || str(c.prPillar) === "" || str(c.prPillarId) !== "") return was;
    const p = pillars.find((x) => nameKey(x.name) === nameKey(str(c.prPillar)));
    return p === undefined ? was : { ...was, config: { ...c, prPillarId: p.id } };
  });
}

/** A stored manifest with its cards' places as they are called today. The
 *  same text when nothing is behind, or it cannot be read. */
export function manifestNow(raw: string, book: PlaceBook, find: Finder, site: string): string {
  if (!["prSite", "prDepartment", "prArea", "prPlace", "gxSite", "gxDepartment", "gxPlace", ADV].some((k) => raw.includes(k))) return raw;
  return eachCard(raw, (was) => {
    let now = was;
    if (isObj(now.config)) {
      const config = onePlace(now.config, book, find, site);
      if (config !== now.config) now = { ...now, config };
    }
    if (isObj(now[ADV])) {
      const adv = conditions(now[ADV] as Obj, book, find, site);
      if (adv !== now[ADV]) now = { ...now, [ADV]: adv };
    }
    return now;
  });
}
