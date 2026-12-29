// WHERE EACH TABLE HOLDS A PLACE, and a row brought to the names of
// today (2026-12-29). ONE list, read by the door every store goes
// through (`placed.ts`) and by the work that sets the ids, renames,
// moves and counts (`placeWork.ts`): a new table or column that holds a
// place is added here and nowhere else.
//
// Pure: no service, no DOM.

import { nameKey } from "../../../shared/schema/namedIds";
import { ORG_LEVELS, OrgLevel, OrgRef, orgFromKey, orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, placesInText, sitesInText } from "../../../shared/schema/places";
import { Finder, manifestNow } from "./cardPlaces";

export interface PlaceTable {
  /** The row's own id column. */
  key: string;
  /** What a person calls one of its rows, and several. */
  one: string;
  many: string;
  /** The columns `ben_<level>` it has. */
  levels: readonly OrgLevel[];
  /** Texts with places inside them, by names and ids. */
  texts?: readonly string[];
  /** Lists of sites, and maps by site. */
  sites?: readonly string[];
  /** A board's cards, whose settings name places (cardPlaces.ts). */
  cards?: string;
}

const FOUR = ["company", "site", "department", "area"] as const;
const FIVE = ORG_LEVELS;
const SITE = ["site"] as const;

export const PLACE_TABLES = {
  priorities: { key: "ben_ltkpriorityid", one: "priority", many: "priorities", levels: FOUR },
  assignments: { key: "ben_ltkpriorityassignmentid", one: "cascaded priority", many: "cascaded priorities", levels: FOUR },
  initiatives: { key: "ben_ltkinitiativeid", one: "initiative or problem", many: "initiatives and problems", levels: FOUR, texts: ["ben_alsoorgsjson", "ben_problemjson"] },
  boards: { key: "ben_ltkboardid", one: "meeting", many: "meetings", levels: ["site", "department", "area", "team"], texts: ["ben_occurrencesettings"], cards: "ben_manifestjson" },
  people: { key: "ben_ltkpeopleid", one: "person", many: "people", levels: ["site", "department", "area", "team"] },
  messages: { key: "ben_ltkmessageid", one: "message", many: "messages", levels: FIVE },
  marks: { key: "ben_ltkmessagemarkid", one: "message receipt", many: "message receipts", levels: FIVE, texts: ["ben_detailjson"] },
  pillars: { key: "ben_ltkpillarid", one: "pillar", many: "pillars", levels: ["company"], sites: ["ben_sitenamesjson"] },
  templates: { key: "ben_ltkinitiativetemplateid", one: "initiative template", many: "initiative templates", levels: ["company"], sites: ["ben_sitesjson"] },
  drivers: { key: "ben_ltkvaluedriverid", one: "value driver", many: "value drivers", levels: SITE },
  scenarios: { key: "ben_ltkvdtscenarioid", one: "value scenario", many: "value scenarios", levels: SITE },
  processes: { key: "ben_ltkprocessnodeid", one: "process", many: "processes", levels: SITE },
  health: { key: "ben_ltkhealthcheckid", one: "health check", many: "health checks", levels: SITE, texts: ["ben_scopejson"] },
  ingestion: { key: "ben_ltkingestiontaskid", one: "document import", many: "document imports", levels: SITE },
  interfaces: { key: "ben_ltkdocinterfaceid", one: "document finder", many: "document finders", levels: SITE },
} as const satisfies Record<string, PlaceTable>;
export type PlaceTableKey = keyof typeof PLACE_TABLES;

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The names a row holds. */
export function namesOn(t: PlaceTable, row: Row): OrgRef {
  const o = orgRef();
  for (const l of t.levels) o[l] = str(row[`ben_${l}`]);
  return o;
}

/** Whether these fields name a place at all. */
export const isPlaced = (t: PlaceTable, fields: Row): boolean => t.levels.some((l) => `ben_${l}` in fields);

/** How an address is found: its place, or while everything of a place is
 *  moved, or an old name is given a place, another. */
export const finder = (book: PlaceBook): Finder => (o, id) => book.placeOf(o, id);

/** A health check's scope as a key ("pillar:x|org:a|b|c|d"). */
const scopeNow = (key: string, book: PlaceBook, find: Finder): string => {
  const cut = key.indexOf("org:");
  if (cut < 0) return key;
  const o = orgFromKey(key.slice(cut + 4));
  const { at } = book.known(o, "", find);
  return at === o ? key : key.slice(0, cut + 4) + orgKey(at);
};

/** A problem's own team stands apart from the rest of its place. */
function problemTeam(raw: string, at: OrgRef, find: Finder): string {
  try {
    const o = JSON.parse(raw) as Row;
    if (typeof o.team !== "string" || o.team === "" || at.area === "") return raw;
    const p = find({ ...at, team: o.team }, "");
    if (p === null) return raw;
    const team = p.level === "team" ? p.name : "";
    return team === o.team ? raw : JSON.stringify({ ...o, team });
  } catch {
    return raw;
  }
}

/** The texts of a row, brought to the names of today with their ids. */
function textsNow(t: PlaceTable, row: Row, book: PlaceBook, always: boolean, find: Finder): Row {
  const out: Row = {};
  const old = (raw: string): boolean => raw !== "" && (always || book.mayBeOld(raw));
  const put = (c: string, now: (raw: string) => string): void => {
    const raw = str(row[c]);
    if (!old(raw)) return;
    const next = now(raw);
    if (next !== raw) out[c] = next;
  };
  for (const c of t.texts ?? []) put(c, (raw) => (c === "ben_problemjson" ? problemTeam(placesInText(raw, book, find), namesOn(t, row), find) : placesInText(raw, book, find)));
  for (const c of t.sites ?? []) put(c, (raw) => sitesInText(raw, book, (s) => find(orgRef("", s), "")?.name));
  if (t.cards) put(t.cards, (raw) => manifestNow(raw, book, find, str(row.ben_site)));
  put("ben_scopekey", (raw) => scopeNow(raw, book, find));
  return out;
}

const namesOf = (t: PlaceTable, a: OrgRef): Row => Object.fromEntries(t.levels.map((l) => [`ben_${l}`, a[l]]));

/** A site's process tree has the site's name at its root. */
const rootName = (t: PlaceTable, row: Row, was: string, now: string): Row =>
  t.one === "process" && String(row.ben_level ?? "") === "0" && nameKey(str(row.ben_name)) === nameKey(was) ? { ben_name: now } : {};

/** Whether an address can be written in a table's columns. */
const holds = (t: PlaceTable, p: Place): boolean => t.levels.includes(p.level);

/** A ROW READ, in the names of today. The same object when nothing is
 *  behind. A row read without all its names is left as it is. */
export function rowNow<T extends Row>(t: PlaceTable, row: T, book: PlaceBook): T {
  const texts = textsNow(t, row, book, false, finder(book));
  let names: Row = {};
  // a column with nothing in it is not on the answer at all
  const o = namesOn(t, row);
  if (t.levels.some((l) => o[l] !== "")) {
    const { at, place: p } = book.known(o, str(row.ben_placeid));
    if (p === null || holds(t, p)) {
      const a = namesOf(t, at);
      // a company is read from the site; one a table has no column for says nothing
      if (Object.entries(a).some(([k, v]) => v !== str(row[k]))) names = { ...a, ...rootName(t, row, o.site, str(a.ben_site)) };
    }
  }
  return Object.keys(texts).length + Object.keys(names).length === 0 ? row : { ...row, ...names, ...texts };
}

/** A ROW TO WRITE: the names of today, and the id beside them. `unknown`
 *  = it names a place there is no place for; it is then written unplaced,
 *  under the names it came with. */
export function toWrite(t: PlaceTable, row: Row, book: PlaceBook, find: Finder = finder(book)): { row: Row; unknown: boolean } {
  const o = namesOn(t, row);
  const texts = textsNow(t, row, book, true, find);
  const none = !t.levels.some((l) => o[l] !== "");
  const { at, place } = none ? { at: o, place: null } : book.known(o, str(row.ben_placeid), find);
  const p = place !== null && holds(t, place) ? place : null;
  // the part of it that is known follows all the same
  const names = at === o || (place !== null && p === null) ? {} : { ...namesOf(t, at), ...rootName(t, row, o.site, at.site) };
  return { row: { ...row, ...names, ...texts, ben_placeid: p?.id ?? null }, unknown: p === null && !none };
}

/** What a row would have to be written with to be level: only the columns
 *  that differ. {} = it is level. */
export function levelling(t: PlaceTable, row: Row, book: PlaceBook, find: Finder = finder(book)): { fields: Row; unknown: boolean } {
  const { row: next, unknown } = toWrite(t, row, book, find);
  const fields = Object.fromEntries(Object.entries(next).filter(([k, v]) => (v ?? "") !== (row[k] ?? "")));
  return { fields, unknown };
}

/** The columns a read must ask for so that its row can be placed. */
export function selectNow(t: PlaceTable, select: string[], book: PlaceBook | null): string[] {
  if (!book || book.empty || !t.levels.some((l) => select.includes(`ben_${l}`))) return select;
  return [...new Set([...select, ...t.levels.map((l) => `ben_${l}`), "ben_placeid"])];
}

const quoted = (s: string): string => s.replace(/'/g, "''");

/** A query by a site's or a company's name, asking for its earlier names
 *  as well. */
export function askedNow(filter: string, book: PlaceBook): string {
  return filter.replace(/ben_(site|company) eq '((?:[^']|'')*)'/g, (whole, level: string, v: string) => {
    const name = v.replace(/''/g, "'");
    if (name === "") return whole;
    const all = level === "site" ? book.siteNames(name) : book.companyNames(name);
    const one = [...new Map(all.map((n) => [nameKey(n), n])).values()];
    return one.length < 2 ? whole : `(${one.map((n) => `ben_${level} eq '${quoted(n)}'`).join(" or ")})`;
  });
}
