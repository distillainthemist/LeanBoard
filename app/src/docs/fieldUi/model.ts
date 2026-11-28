// The field document interface — its definition and its rules
// (field-interface-plan-2026-11-29.md, stage 1). Pure: no SDK, no DOM.
//
// A field interface is a page for frontline people: up to three steps
// of tiles, then a list of approved documents. Ben's rules, which shape
// everything here:
//
//  - THE ADMIN TICKS THE VALUES and they are SAVED WITH THE INTERFACE.
//    A tile carries its term's id, its name, and the names and ids of
//    everything beneath it, so the page opens without reading the term
//    store, and reads no document before the list.
//  - A pick includes everything beneath it (the standing filter rule).
//  - Steps on the same column follow each other: department then area
//    shows only the areas inside the department that was tapped.
//  - "All" (skip the step) and "Other" (the documents no tile reaches)
//    are each on or off per step.
//  - Approved documents only.

import { TermAsk, termFilterFields, termFiltersCarried } from "../viewFeed";

export const MAX_STEPS = 3;
/** The picks that are not a tile's id. */
export const PICK_ALL = "all";
export const PICK_OTHER = "other";
/** The first step's "My favourites" — a list of its own, not a filter. */
export const PICK_FAVOURITES = "fav";

export interface FieldTile {
  /** The term's id: the tile's identity, in links too. */
  id: string;
  /** The term's own name on the day the interface was saved. */
  label: string;
  /** What the tile shows; "" = the term's name. */
  short: string;
  /** On a step that FOLLOWS the one before on the same column: the id
   *  of the tile above that this one sits inside. "" = shown whatever
   *  was picked. */
  parent: string;
  /** The names the feed is asked by — the term and all beneath it,
   *  lower-cased. */
  labels: string[];
  /** The ids the exact pass keeps — the term and all beneath it. */
  ids: string[];
}

export interface FieldStep {
  /** The column's internal names (the organisation is several columns
   *  across libraries; most columns are one). */
  cols: string[];
  /** The column's name for the builder and the Check report. */
  colLabel: string;
  /** The level in the term set the tiles come from (1 = top). */
  level: number;
  /** The step's heading; "" = "Choose a <column>". */
  heading: string;
  tiles: FieldTile[];
  all: boolean;
  other: boolean;
}

export interface FieldPrefilter {
  cols: string[];
  colLabel: string;
  /** What was ticked, for the builder to show again. */
  picks: { id: string; label: string }[];
  labels: string[];
  ids: string[];
}

export interface FieldLibrary {
  listId: string;
  title: string;
  /** The column internals this library carries — a library that lacks a
   *  filtered column contributes nothing (the register's rule). */
  carries: string[];
}

export interface FieldColumn {
  internal: string;
  label: string;
  /** What kind of cell to draw. */
  kind: "text" | "date" | "person";
}

export interface FieldInterface {
  id: string;
  name: string;
  /** The LeanBoard site that owns it; "" = the whole company. */
  site: string;
  order: number;
  /** The SharePoint site the libraries are on. */
  siteUrl: string;
  libraries: FieldLibrary[];
  prefilters: FieldPrefilter[];
  steps: FieldStep[];
  /** The list's columns after the document's name. */
  columns: FieldColumn[];
  sort: { key: string; dir: 1 | -1 };
  /** The status column and the values that mean "approved", saved so
   *  the page need not read the vocabulary. */
  status: { col: string; approved: string[] };
  savedAt: string;
  savedBy: string;
  /** When Check last ran over the definition as it then stood; "" =
   *  never. The ONE thing kept of a Check (stage 4, item 8): the list
   *  says "Checked <date>" or "Changed since it was checked". */
  checkedAt: string;
}

export function emptyInterface(): FieldInterface {
  return { id: "", name: "", site: "", order: 0, siteUrl: "", libraries: [], prefilters: [], steps: [], columns: [], sort: { key: "name", dir: 1 }, status: { col: "", approved: [] }, savedAt: "", savedBy: "", checkedAt: "" };
}

// ---- whose an interface is ---------------------------------------------------

/** The interfaces a person at `site` is offered: their site's and the
 *  company-wide ones. Pure. */
export function interfacesFor(all: FieldInterface[], site: string): FieldInterface[] {
  const mine = site.trim().toLowerCase();
  return all.filter((d) => d.site === "" || d.site.trim().toLowerCase() === mine);
}

/** May this person change an interface? A super admin, any; a site
 *  admin, their own site's — never the company-wide ones. ADMINS ONLY
 *  (Ben, 2026-11-29, stage 4 item 1): a document controller who is not
 *  an admin does not build field interfaces. Pure. */
export function mayEditInterface(who: { role: string; site: string }, d: { site: string }): boolean {
  if (who.role === "superadmin") return true;
  if (d.site === "") return false;
  return who.role === "siteadmin" && d.site.trim().toLowerCase() === who.site.trim().toLowerCase();
}

// ---- reading and writing a definition ------------------------------------

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown): string[] => (Array.isArray(v) ? [...new Set((v as unknown[]).map(str).filter((s) => s !== ""))] : []);
const obj = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as unknown[]).map(obj).filter((x): x is Record<string, unknown> => x !== null) : []);

function tileFrom(o: Record<string, unknown>): FieldTile | null {
  const id = str(o.id);
  const label = str(o.label);
  if (id === "" || label === "") return null;
  const labels = strs(o.labels).map((l) => l.toLowerCase());
  const ids = strs(o.ids);
  return {
    id,
    label,
    short: str(o.short),
    parent: str(o.parent),
    // a tile is at least itself
    labels: labels.includes(label.toLowerCase()) ? labels : [label.toLowerCase(), ...labels],
    ids: ids.includes(id) ? ids : [id, ...ids],
  };
}

/** A stored definition, read tolerantly: anything unreadable is left
 *  out, never thrown on — a page for the field must open. Steps past
 *  the third are dropped. */
export function parseInterface(raw: string, row: { id?: string; name?: string; site?: string; order?: number } = {}): FieldInterface {
  const out = emptyInterface();
  let o: Record<string, unknown> | null = null;
  try {
    o = obj(JSON.parse(raw === "" ? "{}" : raw));
  } catch {
    o = null;
  }
  o ??= {};
  // the row's own columns lead: they are what the list and the links use
  out.id = str(row.id) || str(o.id);
  out.name = str(row.name) || str(o.name);
  out.site = row.site !== undefined ? str(row.site) : str(o.site);
  out.order = typeof row.order === "number" && Number.isFinite(row.order) ? row.order : typeof o.order === "number" ? o.order : 0;
  out.siteUrl = str(o.siteUrl);
  for (const l of list(o.libraries)) {
    const listId = str(l.listId).toLowerCase();
    if (listId !== "") out.libraries.push({ listId, title: str(l.title), carries: strs(l.carries) });
  }
  for (const p of list(o.prefilters)) {
    const cols = strs(p.cols);
    const picks = list(p.picks)
      .map((x) => ({ id: str(x.id), label: str(x.label) }))
      .filter((x) => x.id !== "");
    const labels = strs(p.labels).map((l) => l.toLowerCase());
    if (cols.length === 0 || labels.length === 0) continue;
    out.prefilters.push({ cols, colLabel: str(p.colLabel), picks, labels, ids: strs(p.ids) });
  }
  for (const s of list(o.steps).slice(0, MAX_STEPS)) {
    const cols = strs(s.cols);
    if (cols.length === 0) continue;
    const tiles: FieldTile[] = [];
    const seen = new Set<string>();
    for (const t of list(s.tiles)) {
      const tile = tileFrom(t);
      if (tile === null || seen.has(tile.id)) continue;
      seen.add(tile.id);
      tiles.push(tile);
    }
    const level = typeof s.level === "number" && Number.isFinite(s.level) && s.level >= 1 ? Math.floor(s.level) : 1;
    out.steps.push({ cols, colLabel: str(s.colLabel), level, heading: str(s.heading), tiles, all: s.all !== false, other: s.other === true });
  }
  for (const c of list(o.columns)) {
    const internal = str(c.internal);
    if (internal === "") continue;
    const kind = c.kind === "date" || c.kind === "person" ? c.kind : "text";
    out.columns.push({ internal, label: str(c.label) || internal, kind });
  }
  const sort = obj(o.sort);
  if (sort !== null && str(sort.key) !== "") out.sort = { key: str(sort.key), dir: sort.dir === -1 ? -1 : 1 };
  const status = obj(o.status);
  if (status !== null) out.status = { col: str(status.col), approved: strs(status.approved) };
  out.savedAt = str(o.savedAt);
  out.savedBy = str(o.savedBy);
  out.checkedAt = str(o.checkedAt);
  return out;
}

export function serializeInterface(d: FieldInterface): string {
  return JSON.stringify({
    id: d.id,
    name: d.name,
    site: d.site,
    order: d.order,
    siteUrl: d.siteUrl,
    libraries: d.libraries,
    prefilters: d.prefilters,
    steps: d.steps.slice(0, MAX_STEPS),
    columns: d.columns,
    sort: d.sort,
    status: d.status,
    savedAt: d.savedAt,
    savedBy: d.savedBy,
    checkedAt: d.checkedAt,
  });
}

/** What stops an interface being saved, in words for the builder. */
export function interfaceProblems(d: FieldInterface): string[] {
  const out: string[] = [];
  if (d.name.trim() === "") out.push("Give the interface a name.");
  if (d.libraries.length === 0) out.push("Choose at least one library.");
  if (d.steps.length === 0) out.push("Add at least one step.");
  if (d.steps.length > MAX_STEPS) out.push(`An interface has ${MAX_STEPS} steps at most.`);
  d.steps.forEach((s, n) => {
    if (s.tiles.length === 0 && !s.other) out.push(`Step ${n + 1} has no tiles ticked.`);
  });
  if (d.status.col !== "" && d.status.approved.length === 0) out.push("The approved statuses could not be read. Open the builder again when the term store answers.");
  return out;
}

// ---- where a person is ----------------------------------------------------

/** A tile's name on the page. */
export function tileName(t: FieldTile): string {
  return t.short !== "" ? t.short : t.label;
}

/** Does step `n` follow step `n - 1` on the same column? */
export function followsStepBefore(d: FieldInterface, n: number): boolean {
  if (n <= 0 || n >= d.steps.length) return false;
  const a = d.steps[n - 1].cols;
  const b = d.steps[n].cols;
  return a.length === b.length && a.every((c) => b.includes(c));
}

/** The tiles step `n` shows, given the picks made before it: on a step
 *  that follows the one before, only the tiles inside what was tapped;
 *  after "All", every tile. */
export function tilesAt(d: FieldInterface, n: number, picks: string[]): FieldTile[] {
  const step = d.steps[n];
  if (!step) return [];
  if (!followsStepBefore(d, n)) return step.tiles;
  const before = picks[n - 1] ?? "";
  if (before === PICK_ALL || before === "") return step.tiles;
  return step.tiles.filter((t) => t.parent === "" || t.parent === before);
}

/** Picks made valid against the definition: an unknown tile, or a pick
 *  past the last step, ends the path there (an old link must still
 *  open, as far as it can). After "Other" on a step, a step that
 *  follows it on the same column has nothing to offer and is taken as
 *  "All". "My favourites" is only ever the first pick, and ends the
 *  path. */
export function cleanPicks(d: FieldInterface, picks: string[]): string[] {
  const out: string[] = [];
  if (picks[0] === PICK_FAVOURITES) return [PICK_FAVOURITES];
  for (let n = 0; n < d.steps.length && n < picks.length; n++) {
    const step = d.steps[n];
    let p = picks[n] ?? "";
    if (n > 0 && out[n - 1] === PICK_OTHER && followsStepBefore(d, n)) p = PICK_ALL;
    if (p === PICK_ALL) {
      if (!step.all && !(n > 0 && out[n - 1] === PICK_OTHER && followsStepBefore(d, n))) break;
    } else if (p === PICK_OTHER) {
      if (!step.other) break;
    } else if (!tilesAt(d, n, out).some((t) => t.id === p)) break;
    out.push(p);
  }
  return out;
}

/** The picks a tap on `pick` at step `n` leads to — and any steps that
 *  then have nothing to offer are stepped over (a same-column step
 *  after "Other"). */
export function picksAfter(d: FieldInterface, picks: string[], n: number, pick: string): string[] {
  const out = [...picks.slice(0, n), pick];
  while (out.length < d.steps.length && out[out.length - 1] === PICK_OTHER && followsStepBefore(d, out.length)) out.push(PICK_ALL);
  // "All" after "Other" on the same column was stepped over; so is a
  // step with no tile to show and no "Other" (nothing to choose)
  return cleanPicks(d, out);
}

export type Place = { kind: "step"; step: number } | { kind: "list" } | { kind: "favourites" };

/** Where a set of (clean) picks leaves a person. */
export function placeOf(d: FieldInterface, picks: string[]): Place {
  if (picks[0] === PICK_FAVOURITES) return { kind: "favourites" };
  return picks.length >= d.steps.length ? { kind: "list" } : { kind: "step", step: picks.length };
}

export interface Crumb {
  label: string;
  /** The picks a tap on this crumb goes back to. */
  picks: string[];
}

const pickLabel = (d: FieldInterface, n: number, pick: string): string => {
  const step = d.steps[n];
  if (!step) return pick;
  // "All", plainly: a column's name does not pluralise safely ("All
  // document type"), and the crumb before it already says of what
  if (pick === PICK_ALL) return "All";
  if (pick === PICK_OTHER) return "Other";
  const t = step.tiles.find((x) => x.id === pick);
  return t ? tileName(t) : pick;
};

/** The breadcrumb: the interface, then one crumb per pick. A step that
 *  was stepped over (an "All" forced by "Other" above it) has no crumb. */
export function crumbsOf(d: FieldInterface, picks: string[]): Crumb[] {
  const out: Crumb[] = [{ label: d.name, picks: [] }];
  if (picks[0] === PICK_FAVOURITES) return [...out, { label: "My favourites", picks: [PICK_FAVOURITES] }];
  picks.forEach((p, n) => {
    if (p === PICK_ALL && n > 0 && picks[n - 1] === PICK_OTHER && followsStepBefore(d, n)) return;
    out.push({ label: pickLabel(d, n, p), picks: picks.slice(0, n + 1) });
  });
  return out;
}

/** A step's heading: the admin's, or "Choose a <column>". */
export function stepHeading(d: FieldInterface, n: number): string {
  const s = d.steps[n];
  if (!s) return "";
  if (s.heading !== "") return s.heading;
  const name = s.colLabel.trim().toLowerCase();
  return name === "" ? "Choose" : `Choose ${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;
}

// ---- what a place asks of SharePoint --------------------------------------

/** The term filters in force at a place: the pre-filters, each tile
 *  picked, and approved-only. "All" asks nothing of its step. "Other"
 *  asks nothing of the SERVER either — it is applied to the rows by id
 *  (`otherKeeps`), because SharePoint has no "not in these values" and
 *  two terms can share a name. */
export function termsAt(d: FieldInterface, picks: string[]): TermAsk[] {
  const out: TermAsk[] = d.prefilters.map((p) => ({ cols: p.cols, labels: p.labels, ids: p.ids }));
  picks.forEach((p, n) => {
    if (p === PICK_ALL || p === PICK_OTHER || p === PICK_FAVOURITES) return;
    const t = d.steps[n]?.tiles.find((x) => x.id === p);
    if (t) out.push({ cols: d.steps[n].cols, labels: t.labels, ids: t.ids });
  });
  if (d.status.col !== "" && d.status.approved.length > 0) out.push({ cols: [d.status.col], labels: d.status.approved, ids: [] });
  return out;
}

/** The steps whose pick is "Other", each with the ids its tiles cover
 *  at that place (only the tiles the step SHOWS there): a row is kept
 *  when it carries none of them. */
export function othersAt(d: FieldInterface, picks: string[]): { cols: string[]; ids: string[] }[] {
  const out: { cols: string[]; ids: string[] }[] = [];
  picks.forEach((p, n) => {
    if (p !== PICK_OTHER) return;
    const ids = tilesAt(d, n, picks.slice(0, n)).flatMap((t) => t.ids);
    out.push({ cols: d.steps[n].cols, ids: [...new Set(ids.map((x) => x.toLowerCase()))] });
  });
  return out;
}

/** The term ids a row carries on a set of columns. */
export function idsOn(values: Record<string, string>, cols: string[]): string[] {
  const out: string[] = [];
  for (const col of cols) {
    for (const id of (values[`${col}#termid`] ?? "").split(";")) {
      const t = id.trim().toLowerCase();
      if (t !== "") out.push(t);
    }
  }
  return out;
}

/** "Other": does this row carry NONE of the ticked values, on every
 *  step that was answered "Other"? A row with no value at all on the
 *  column is "Other" too — nobody made a tile for nothing. */
export function otherKeeps(values: Record<string, string>, others: { cols: string[]; ids: string[] }[]): boolean {
  for (const o of others) {
    const covered = new Set(o.ids);
    if (idsOn(values, o.cols).some((id) => covered.has(id))) return false;
  }
  return true;
}

export interface LibraryAsk {
  /** The term filters, cut to the columns this library carries. */
  termFilters: { cols: string[]; labels: string[] }[];
  /** Words that must each be in the name or the title. */
  nameWords: string[] | undefined;
  /** The columns to bring back: the list's own, and every column a
   *  filter or an "Other" needs the term ids of. */
  fields: string[];
}

/** What a place asks of ONE library, by the register's own rules
 *  (`viewFeed.ts`); null = the library lacks a filtered column and
 *  contributes nothing. "My favourites" asks no library this way. */
export function libraryAsk(d: FieldInterface, picks: string[], lib: FieldLibrary, search: string): LibraryAsk | null {
  if (picks[0] === PICK_FAVOURITES) return null;
  const carried = new Set(lib.carries);
  const terms = termsAt(d, picks);
  const termFilters = termFiltersCarried(terms, carried);
  if (termFilters === null) return null;
  const others = othersAt(d, picks);
  const fields = new Set<string>(termFilterFields([...terms.filter((t) => t.ids.length > 0), ...others], carried));
  for (const c of d.columns) if (carried.has(c.internal)) fields.add(c.internal);
  const words = search.trim() === "" ? undefined : search.trim().split(/\s+/);
  return { termFilters, nameWords: words, fields: [...fields] };
}

/** Is a row at this place? The exact pass by term id (two terms can
 *  share a name), then "Other". */
export function rowAtPlace(d: FieldInterface, picks: string[], values: Record<string, string>): boolean {
  for (const t of termsAt(d, picks)) {
    if (t.ids.length === 0) continue;
    const carried = idsOn(values, t.cols);
    // a row with no ids on the column is kept — the name is then all
    // there is to go by (the register's rule, `matchesTermFilters`)
    if (carried.length === 0) continue;
    const want = new Set(t.ids.map((x) => x.toLowerCase()));
    if (!carried.some((id) => want.has(id))) return false;
  }
  return otherKeeps(values, othersAt(d, picks));
}

// ---- links ------------------------------------------------------------------

/** A place as the tail of a link: the picks, joined. Tile ids are term
 *  GUIDs, so "~" cannot occur in one. */
export function pathOf(picks: string[]): string {
  return picks.join("~");
}

export function picksOfPath(path: string): string[] {
  return path
    .split("~")
    .map((p) => p.trim())
    .filter((p) => p !== "")
    .slice(0, MAX_STEPS);
}

/** The app's own route for a place. */
export function fieldHash(id: string, picks: string[] = [], query = ""): string {
  const tail = picks.length > 0 ? `/${picks.map(encodeURIComponent).join("/")}` : "";
  return `#/find/${encodeURIComponent(id)}${tail}${query.trim() !== "" ? `?q=${encodeURIComponent(query.trim())}` : ""}`;
}

/** The route's parts back out: the interface, the picks, the search. */
export function parseFieldHash(hash: string): { id: string; picks: string[]; query: string } | null {
  const [path, search = ""] = hash.replace(/^#\/?/, "").split("?");
  const parts = path.split("/").filter((p) => p !== "");
  if (parts[0] !== "find" || !parts[1]) return null;
  const dec = (s: string): string => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  return { id: dec(parts[1]), picks: parts.slice(2, 2 + MAX_STEPS).map(dec), query: new URLSearchParams(search).get("q")?.trim() ?? "" };
}

// ---- Check: what the admin is shown ----------------------------------------

export interface CheckStep {
  /** Documents under each tile, by tile id. */
  counts: Record<string, number>;
  /** Tiles with no document at all. */
  empty: string[];
  /** Documents under none of the step's tiles — what "Other" holds. */
  noTile: number;
}

export interface CheckReport {
  /** Every approved document in the interface's scope. */
  total: number;
  steps: CheckStep[];
  /** Paths of tiles, one per step, that end in an empty list although
   *  every tile on them has documents somewhere — the dead ends an
   *  admin cannot see from the counts. Capped. */
  emptyPaths: string[][];
  emptyPathsMore: number;
  /** Documents no path of TILES reaches, and that neither "Other" nor
   *  "All" would catch on the step that loses them. */
  unreached: number;
}

const EMPTY_PATH_CAP = 30;

/** The Check report over an interface's documents (rows already cut to
 *  its pre-filter and to approved). Pure; the builder draws it. */
export function checkReport(d: FieldInterface, rows: { values: Record<string, string> }[]): CheckReport {
  const steps: CheckStep[] = d.steps.map((s) => ({ counts: Object.fromEntries(s.tiles.map((t) => [t.id, 0])), empty: [], noTile: 0 }));
  const paths = new Map<string, number>();
  let unreached = 0;
  for (const row of rows) {
    // the tiles this row sits under, per step
    const under: string[][] = d.steps.map((s) => {
      const carried = new Set(idsOn(row.values, s.cols));
      return s.tiles.filter((t) => t.ids.some((id) => carried.has(id.toLowerCase()))).map((t) => t.id);
    });
    let lost = false;
    under.forEach((ids, n) => {
      for (const id of ids) steps[n].counts[id] = (steps[n].counts[id] ?? 0) + 1;
      if (ids.length === 0) {
        steps[n].noTile++;
        if (!d.steps[n].other && !d.steps[n].all) lost = true;
      }
    });
    if (lost) unreached++;
    // every path of tiles this row can be reached by
    let combos: string[][] = [[]];
    for (let n = 0; n < d.steps.length; n++) {
      const next: string[][] = [];
      for (const c of combos) {
        for (const id of under[n]) {
          const tile = d.steps[n].tiles.find((t) => t.id === id);
          // on a following step a tile only shows inside its parent
          if (tile && followsStepBefore(d, n) && tile.parent !== "" && c[n - 1] !== tile.parent) continue;
          next.push([...c, id]);
        }
      }
      combos = next;
      if (combos.length === 0) break;
    }
    for (const c of combos) if (c.length === d.steps.length) paths.set(c.join("~"), (paths.get(c.join("~")) ?? 0) + 1);
  }
  d.steps.forEach((s, n) => {
    steps[n].empty = s.tiles.filter((t) => (steps[n].counts[t.id] ?? 0) === 0).map((t) => t.id);
  });
  // the paths a person can walk through tiles that all hold documents,
  // and that end in nothing
  const emptyPaths: string[][] = [];
  let more = 0;
  const walk = (n: number, at: string[]) => {
    if (n === d.steps.length) {
      if ((paths.get(at.join("~")) ?? 0) === 0) {
        if (emptyPaths.length < EMPTY_PATH_CAP) emptyPaths.push(at);
        else more++;
      }
      return;
    }
    for (const t of tilesAt(d, n, at)) {
      if ((steps[n].counts[t.id] ?? 0) === 0) continue; // an empty tile is reported as itself
      walk(n + 1, [...at, t.id]);
    }
  };
  if (d.steps.length > 1) walk(0, []);
  return { total: rows.length, steps, emptyPaths, emptyPathsMore: more, unreached };
}

/** A path of tile ids as words, for the Check report. */
export function pathWords(d: FieldInterface, path: string[]): string {
  return path.map((id, n) => pickLabel(d, n, id)).join(" › ");
}

// ---- building a definition from the term store (the builder's side) ---------

export interface TermLike {
  id: string;
  labels: string[];
}

/** A tile for a term, with everything beneath it gathered from the
 *  set's walk. `parents` are the tiles of the step before, when this
 *  step follows it: the tile is filed under the one it sits inside. */
export function tileFor(term: TermLike, nodes: TermLike[], parents: FieldTile[] = [], short = ""): FieldTile {
  const beneath = nodes.filter((n) => n.id === term.id || (n.labels.length > term.labels.length && term.labels.every((l, i) => n.labels[i] === l)));
  const labels = [...new Set([term, ...beneath].map((n) => (n.labels[n.labels.length - 1] ?? "").toLowerCase()).filter((l) => l !== ""))];
  const ids = [...new Set([term.id, ...beneath.map((n) => n.id)])];
  const parent = parents.find((p) => p.ids.some((id) => id.toLowerCase() === term.id.toLowerCase()) && p.id !== term.id);
  return { id: term.id, label: term.labels[term.labels.length - 1] ?? "", short, parent: parent?.id ?? "", labels, ids };
}

/** The terms at a level of a set (1 = top), optionally only those
 *  inside the given terms — what the builder lists to be ticked. */
export function termsAtLevel<T extends TermLike>(nodes: T[], level: number, inside: TermLike[] = []): T[] {
  return nodes.filter((n) => n.labels.length === level && (inside.length === 0 || inside.some((p) => p.id === n.id || (n.labels.length > p.labels.length && p.labels.every((l, i) => n.labels[i] === l)))));
}
