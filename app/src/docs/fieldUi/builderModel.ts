// The field-interface BUILDER's rules (field-interface-plan-2026-11-29.md,
// stage 4). Pure: no SDK, no DOM. The draft the admin edits is a whole
// `FieldInterface`; every edit is a function here that returns the next
// draft, so the form, the preview and the tests all see one thing.
//
// Ben's decisions from the stage 4 walk that live here:
//  - the template ticks only the values that hold approved documents;
//  - one value per tile;
//  - up to four columns after Document;
//  - the admin's own order for the list of interfaces;
//  - ONE date kept of a Check ("Checked <date>" / "Changed since it was
//    checked").

import { LIBRARY_SLOT, formatDayMonthYear } from "../rows";
import {
  CheckReport,
  FieldColumn,
  FieldInterface,
  FieldLibrary,
  FieldPrefilter,
  FieldStep,
  FieldTile,
  MAX_STEPS,
  TermLike,
  crumbsOf,
  emptyInterface,
  followsStepBefore,
  idsOn,
  serializeInterface,
  termsAtLevel,
  tileFor,
  tileName,
} from "./model";

/** Columns after Document, at most (stage 4, item 7). */
export const LIST_COLUMN_CAP = 4;

/** A term column that can be a pre-filter or a step. The organisation
 *  is ONE such column although libraries may carry it under several
 *  internal names. */
export interface BuilderColumn {
  key: string;
  label: string;
  cols: string[];
  setId: string;
}

export interface BuilderLibrary {
  listId: string;
  title: string;
  uatOnly: boolean;
  carries: string[];
}

/** What the builder knows of the Documents configuration. */
export interface BuilderContext {
  siteUrl: string;
  libraries: BuilderLibrary[];
  termColumns: BuilderColumn[];
  /** Every column a list could show (Document itself is not one). */
  listColumns: FieldColumn[];
  status: { col: string; approved: string[] };
  /** The keys of the Organisation and Document type columns; "" = the
   *  site has none. */
  orgKey: string;
  typeKey: string;
  /** The list's default columns: Type, Approved date (question 7). */
  defaultColumns: string[];
}

const low = (s: string): string => s.trim().toLowerCase();
const leaf = (t: TermLike): string => t.labels[t.labels.length - 1] ?? "";
const within = (t: TermLike, p: TermLike): boolean => t.id === p.id || (t.labels.length > p.labels.length && p.labels.every((l, i) => t.labels[i] === l));

/** The builder's column for a step's or a pre-filter's stored columns.
 *  By overlap, not equality: a library exposed since the save may carry
 *  the organisation under one more name. */
export function columnOf(ctx: BuilderContext, cols: string[]): BuilderColumn | undefined {
  return ctx.termColumns.find((c) => c.cols.some((x) => cols.includes(x)));
}

export function termById<T extends TermLike>(nodes: T[], id: string): T | undefined {
  const want = low(id);
  return nodes.find((n) => low(n.id) === want);
}

/** The pre-filter on a column, if there is one. */
export function prefilterOn(d: FieldInterface, col: BuilderColumn): FieldPrefilter | undefined {
  return d.prefilters.find((p) => p.cols.some((c) => col.cols.includes(c)));
}

/** The terms a column's pre-filter ticked — what its steps are cut to. */
export function insideOf(d: FieldInterface, col: BuilderColumn, nodes: TermLike[]): TermLike[] {
  const p = prefilterOn(d, col);
  if (!p) return [];
  return p.picks.map((x) => termById(nodes, x.id)).filter((x): x is TermLike => x !== undefined);
}

export interface LevelChoice {
  level: number;
  count: number;
  /** A few names from the level: a term set's levels have no names of
   *  their own, so the choice is shown by example. */
  examples: string[];
}

/** The levels a step may take its tiles from: those with values inside
 *  the pre-filter, deeper than `after` (the level of the step before on
 *  the same column; 0 = any). */
export function levelsFor(nodes: TermLike[], inside: TermLike[], after = 0): LevelChoice[] {
  const out: LevelChoice[] = [];
  const deepest = nodes.reduce((m, n) => Math.max(m, n.labels.length), 0);
  for (let level = after + 1; level <= deepest; level++) {
    const at = termsAtLevel(nodes, level, inside);
    if (at.length === 0) continue;
    out.push({ level, count: at.length, examples: at.slice(0, 3).map(leaf) });
  }
  return out;
}

export function levelWords(l: LevelChoice): string {
  return `Level ${l.level}: ${l.examples.join(", ")}${l.count > l.examples.length ? `, … (${l.count})` : ""}`;
}

export interface ValueGroup {
  /** The tile of the step before that these values sit inside; null on
   *  a step that stands alone. */
  parent: FieldTile | null;
  terms: TermLike[];
}

/** The values a step offers to be ticked: every term at its level,
 *  inside the pre-filter; on a step that follows the one before, grouped
 *  under that step's tiles (a value under no ticked tile is not
 *  offered — nobody could reach it). */
export function stepValues(d: FieldInterface, n: number, nodes: TermLike[], col: BuilderColumn): ValueGroup[] {
  const step = d.steps[n];
  if (!step) return [];
  const at = termsAtLevel(nodes, step.level, insideOf(d, col, nodes));
  if (!followsStepBefore(d, n)) return [{ parent: null, terms: at }];
  return d.steps[n - 1].tiles
    .map((p) => {
      const ids = new Set(p.ids.map(low));
      return { parent: p, terms: at.filter((t) => t.id !== p.id && ids.has(low(t.id))) };
    })
    .filter((g) => g.terms.length > 0);
}

const parentAmong = (t: FieldTile, parents: FieldTile[]): string => parents.find((p) => p.id !== t.id && p.ids.some((id) => low(id) === low(t.id)))?.id ?? "";

/** After a change at or above step `from`: each later step that follows
 *  the one before keeps only the tiles still inside a ticked tile, filed
 *  under it; a step that stands alone files its tiles under nothing. */
export function tidy(d: FieldInterface, from = 0): FieldInterface {
  const steps = d.steps.map((s) => ({ ...s, tiles: [...s.tiles] }));
  const next: FieldInterface = { ...d, steps };
  for (let n = Math.max(1, from); n < steps.length; n++) {
    if (followsStepBefore(next, n)) {
      const parents = steps[n - 1].tiles;
      steps[n].tiles = steps[n].tiles.map((t) => ({ ...t, parent: parentAmong(t, parents) })).filter((t) => t.parent !== "");
    } else {
      steps[n].tiles = steps[n].tiles.map((t) => (t.parent === "" ? t : { ...t, parent: "" }));
    }
  }
  if (steps[0]) steps[0].tiles = steps[0].tiles.map((t) => (t.parent === "" ? t : { ...t, parent: "" }));
  return next;
}

const withStep = (d: FieldInterface, n: number, change: (s: FieldStep) => FieldStep): FieldInterface => ({ ...d, steps: d.steps.map((s, i) => (i === n ? change(s) : s)) });

/** Step `n`'s tiles become exactly these terms, in this order. A tile
 *  already there keeps its short name. */
export function withTiles(d: FieldInterface, n: number, terms: TermLike[], nodes: TermLike[]): FieldInterface {
  const step = d.steps[n];
  if (!step) return d;
  const was = new Map(step.tiles.map((t) => [low(t.id), t]));
  const parents = followsStepBefore(d, n) ? d.steps[n - 1].tiles : [];
  const tiles = terms.map((t) => tileFor(t, nodes, parents, was.get(low(t.id))?.short ?? ""));
  return tidy(
    withStep(d, n, (s) => ({ ...s, tiles })),
    n
  );
}

/** Tick or untick one value. A newly ticked value joins at the end (of
 *  its group, on a step that follows). */
export function tick(d: FieldInterface, n: number, term: TermLike, on: boolean, nodes: TermLike[]): FieldInterface {
  const step = d.steps[n];
  if (!step) return d;
  const has = step.tiles.some((t) => low(t.id) === low(term.id));
  if (on === has) return d;
  if (!on)
    return tidy(
      withStep(d, n, (s) => ({ ...s, tiles: s.tiles.filter((t) => low(t.id) !== low(term.id)) })),
      n
    );
  const parents = followsStepBefore(d, n) ? d.steps[n - 1].tiles : [];
  return withStep(d, n, (s) => ({ ...s, tiles: [...s.tiles, tileFor(term, nodes, parents)] }));
}

/** Move a tile one place among the tiles it is shown with (its group). */
export function moveTile(d: FieldInterface, n: number, id: string, dir: -1 | 1): FieldInterface {
  const step = d.steps[n];
  const i = step?.tiles.findIndex((t) => t.id === id) ?? -1;
  if (!step || i < 0) return d;
  let j = i + dir;
  while (j >= 0 && j < step.tiles.length && step.tiles[j].parent !== step.tiles[i].parent) j += dir;
  if (j < 0 || j >= step.tiles.length) return d;
  const tiles = [...step.tiles];
  [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  return withStep(d, n, (s) => ({ ...s, tiles }));
}

export function sortTiles(d: FieldInterface, n: number): FieldInterface {
  return withStep(d, n, (s) => ({ ...s, tiles: [...s.tiles].sort((a, b) => tileName(a).localeCompare(tileName(b), undefined, { sensitivity: "base" })) }));
}

export function setShort(d: FieldInterface, n: number, id: string, short: string): FieldInterface {
  const clean = short.trim();
  return withStep(d, n, (s) => ({ ...s, tiles: s.tiles.map((t) => (t.id === id ? { ...t, short: clean === t.label ? "" : clean } : t)) }));
}

export function setStepFields(d: FieldInterface, n: number, f: Partial<Pick<FieldStep, "heading" | "all" | "other">>): FieldInterface {
  return withStep(d, n, (s) => ({ ...s, ...f }));
}

/** A step takes another column or level: its ticks are for the old one,
 *  so they go. */
export function setStepColumn(d: FieldInterface, n: number, col: BuilderColumn, level: number): FieldInterface {
  return tidy(
    withStep(d, n, (s) => ({ ...s, cols: col.cols, colLabel: col.label, level, tiles: [] })),
    n
  );
}

export function addStep(d: FieldInterface, col: BuilderColumn, level: number): FieldInterface {
  if (d.steps.length >= MAX_STEPS) return d;
  return { ...d, steps: [...d.steps, { cols: col.cols, colLabel: col.label, level, heading: "", tiles: [], all: true, other: false }] };
}

export function removeStep(d: FieldInterface, n: number): FieldInterface {
  return tidy({ ...d, steps: d.steps.filter((_, i) => i !== n) }, n);
}

/** A pre-filter on a column: the ticked terms, each with everything
 *  beneath it. No terms = no pre-filter on that column. The column's
 *  steps keep only the tiles still inside it. */
export function setPrefilter(d: FieldInterface, col: BuilderColumn, terms: TermLike[], nodes: TermLike[]): FieldInterface {
  const others = d.prefilters.filter((p) => !p.cols.some((c) => col.cols.includes(c)));
  if (terms.length === 0) return { ...d, prefilters: others };
  const parts = terms.map((t) => tileFor(t, nodes));
  const p: FieldPrefilter = {
    cols: col.cols,
    colLabel: col.label,
    picks: terms.map((t) => ({ id: t.id, label: leaf(t) })),
    labels: [...new Set(parts.flatMap((x) => x.labels))],
    ids: [...new Set(parts.flatMap((x) => x.ids))],
  };
  const inside = new Set(p.ids.map(low));
  const steps = d.steps.map((s) => (s.cols.some((c) => col.cols.includes(c)) ? { ...s, tiles: s.tiles.filter((t) => inside.has(low(t.id))) } : s));
  return tidy({ ...d, prefilters: [...others, p], steps });
}

export function withLibraries(d: FieldInterface, ctx: BuilderContext, listIds: string[]): FieldInterface {
  const want = new Set(listIds.map(low));
  const libraries: FieldLibrary[] = ctx.libraries.filter((l) => want.has(low(l.listId))).map((l) => ({ listId: low(l.listId), title: l.title, carries: l.carries }));
  const offered = new Set(libraries.flatMap((l) => l.carries));
  return { ...d, libraries, columns: d.columns.filter((c) => c.internal === LIBRARY_SLOT || offered.has(c.internal)) };
}

/** A saved interface's libraries as Documents has them NOW: a library
 *  may have gained a column since the save. One that Documents no
 *  longer offers is kept as it was saved (the form says so). */
export function withFreshLibraries(d: FieldInterface, ctx: BuilderContext): FieldInterface {
  return {
    ...d,
    libraries: d.libraries.map((l) => {
      const now = ctx.libraries.find((x) => low(x.listId) === low(l.listId));
      return now ? { listId: l.listId, title: now.title, carries: now.carries } : l;
    }),
  };
}

/** A library that lacks a column the interface filters by contributes
 *  NOTHING to that filter (the register's rule) — the form says so. */
export function libraryGaps(d: FieldInterface): { listId: string; title: string; missing: string[] }[] {
  const asked = [...d.prefilters.map((p) => ({ cols: p.cols, label: p.colLabel })), ...d.steps.map((s) => ({ cols: s.cols, label: s.colLabel })), ...(d.status.col !== "" ? [{ cols: [d.status.col], label: "Status" }] : [])];
  const out: { listId: string; title: string; missing: string[] }[] = [];
  for (const l of d.libraries) {
    const missing = [...new Set(asked.filter((a) => !a.cols.some((c) => l.carries.includes(c))).map((a) => a.label))];
    if (missing.length > 0) out.push({ listId: l.listId, title: l.title, missing });
  }
  return out;
}

/** The columns the list may show: those a chosen library carries, and
 *  "Library" itself (it is no SharePoint column: the page fills it in). */
export function listChoices(d: FieldInterface, ctx: BuilderContext): FieldColumn[] {
  const carried = new Set(d.libraries.flatMap((l) => l.carries));
  return ctx.listColumns.filter((c) => c.internal === LIBRARY_SLOT || carried.has(c.internal));
}

/** Tick or untick a list column; a fifth is refused (the cap). */
export function setListColumn(d: FieldInterface, col: FieldColumn, on: boolean): FieldInterface {
  const has = d.columns.some((c) => c.internal === col.internal);
  if (on === has) return d;
  if (!on) return { ...d, columns: d.columns.filter((c) => c.internal !== col.internal), sort: d.sort.key === col.internal ? { key: "name", dir: 1 } : d.sort };
  if (d.columns.length >= LIST_COLUMN_CAP) return d;
  return { ...d, columns: [...d.columns, col] };
}

/** Move an item one place in a list; out of range = unchanged. */
export function moved<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= list.length || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// ---- the template -----------------------------------------------------------

/** A site's own term in the Organisation set: the SHALLOWEST term of
 *  that name, so a department named like the site never wins. */
export function siteTermOf(site: string, orgNodes: TermLike[]): TermLike | undefined {
  const want = low(site);
  if (want === "") return undefined;
  return orgNodes.filter((n) => low(leaf(n)) === want).sort((a, b) => a.labels.length - b.labels.length)[0];
}

export interface TemplateAsk {
  id: string;
  /** The LeanBoard site; "" = the whole company. */
  site: string;
  /** Every LeanBoard site's name — where the whole-company template
   *  finds the level the sites sit at. */
  sites: string[];
  ctx: BuilderContext;
  orgNodes: TermLike[];
  typeNodes: TermLike[];
}

/** "New interface": department, then area, then document type for a
 *  site; site, then department, then document type for the whole
 *  company. EVERY value ticked — the caller then keeps the ones that
 *  hold approved documents (`withoutEmptyTiles`). `siteKnown` false =
 *  the Organisation set does not know the site, so there is no
 *  pre-filter and the steps start at the top of the set. */
export function templateFor(a: TemplateAsk): { draft: FieldInterface; siteKnown: boolean } {
  const { ctx } = a;
  let d: FieldInterface = { ...emptyInterface(), id: a.id, name: a.site !== "" ? `${a.site} documents` : "Company documents", site: a.site, siteUrl: ctx.siteUrl, status: ctx.status };
  d = withLibraries(
    d,
    ctx,
    ctx.libraries.filter((l) => !l.uatOnly).map((l) => l.listId)
  );
  const org = ctx.termColumns.find((c) => c.key === ctx.orgKey);
  const type = ctx.termColumns.find((c) => c.key === ctx.typeKey);
  let siteKnown = true;
  if (org && a.orgNodes.length > 0) {
    let first = 1;
    const words = ["site", "department", "area"];
    let offset = 0;
    if (a.site !== "") {
      const term = siteTermOf(a.site, a.orgNodes);
      siteKnown = term !== undefined;
      if (term) {
        d = setPrefilter(d, org, [term], a.orgNodes);
        first = term.labels.length + 1;
        offset = 1;
      }
    } else {
      // the level the sites sit at: under a company term where the set
      // has that level
      const known = a.sites.map((s) => siteTermOf(s, a.orgNodes)).filter((t): t is TermLike => t !== undefined);
      if (known.length > 0) first = Math.min(...known.map((t) => t.labels.length));
    }
    const heading = (i: number): string => {
      const w = siteKnown ? words[i + offset] : undefined;
      return w === undefined ? "" : `Choose ${/^[aeiou]/.test(w) ? "an" : "a"} ${w}`;
    };
    const levels = levelsFor(a.orgNodes, insideOf(d, org, a.orgNodes)).map((l) => l.level);
    [first, first + 1].forEach((level, i) => {
      if (!levels.includes(level)) return;
      d = addStep(d, org, level);
      const n = d.steps.length - 1;
      d = setStepFields(d, n, { heading: heading(i), other: i === 1 });
      d = withTiles(d, n, stepValues(d, n, a.orgNodes, org).flatMap((g) => g.terms), a.orgNodes);
    });
  } else if (a.site !== "") siteKnown = false;
  if (type && a.typeNodes.length > 0) {
    d = addStep(d, type, 1);
    const n = d.steps.length - 1;
    d = withTiles(d, n, termsAtLevel(a.typeNodes, 1), a.typeNodes);
  }
  const offered = listChoices(d, ctx);
  d = { ...d, columns: ctx.defaultColumns.map((i) => offered.find((c) => c.internal === i)).filter((c): c is FieldColumn => c !== undefined) };
  return { draft: d, siteKnown };
}

// ---- Check, applied -----------------------------------------------------------

/** Untick every tile Check found no document under. */
export function withoutEmptyTiles(d: FieldInterface, report: CheckReport, only?: number): FieldInterface {
  const steps = d.steps.map((s, n) => {
    if (only !== undefined && only !== n) return s;
    const empty = new Set(report.steps[n]?.empty ?? []);
    return empty.size === 0 ? s : { ...s, tiles: s.tiles.filter((t) => !empty.has(t.id)) };
  });
  return tidy({ ...d, steps });
}

/** The draft with EVERY value of step `n` ticked — what "Tick only
 *  values with documents" counts over before it keeps the ones with
 *  any. Tiles already ticked keep their place and short name. */
export function allTicked(d: FieldInterface, n: number, nodes: TermLike[], col: BuilderColumn): FieldInterface {
  const step = d.steps[n];
  if (!step) return d;
  const every = stepValues(d, n, nodes, col).flatMap((g) => g.terms);
  const have = new Set(step.tiles.map((t) => low(t.id)));
  const kept = step.tiles.map((t) => termById(every, t.id)).filter((t): t is TermLike => t !== undefined);
  return withTiles(d, n, [...kept, ...every.filter((t) => !have.has(low(t.id)))], nodes);
}

export interface Unreached {
  name: string;
  /** The step that loses it, and what the document carries there. */
  step: number;
  value: string;
}

/** The documents no tile reaches — Check's count, as rows: on some
 *  step the document sits under no tile and the step has neither
 *  "Other" nor "All". Capped. */
export function unreachedRows(d: FieldInterface, rows: { name: string; values: Record<string, string> }[], cap = 200): Unreached[] {
  const out: Unreached[] = [];
  for (const row of rows) {
    for (let n = 0; n < d.steps.length; n++) {
      const s = d.steps[n];
      if (s.other || s.all) continue;
      const carried = new Set(idsOn(row.values, s.cols));
      if (s.tiles.some((t) => t.ids.some((id) => carried.has(low(id))))) continue;
      const value = s.cols.map((c) => (row.values[c] ?? "").trim()).filter((v) => v !== "").join("; ");
      out.push({ name: row.name, step: n, value: value !== "" ? value : "(nothing)" });
      break;
    }
    if (out.length >= cap) break;
  }
  return out;
}

export interface StaleTile {
  /** -1 = a pre-filter. */
  step: number;
  id: string;
  was: string;
  /** The term's name now; "" = the term is no longer in the set. */
  now: string;
}

const sameSet = (a: string[], b: string[]): boolean => a.length === b.length && new Set([...a.map(low), ...b.map(low)]).size === new Set(a.map(low)).size;

/** Tiles and pre-filter picks out of step with the term store: renamed
 *  there, gone from it, or with terms added or removed beneath them.
 *  `nodesFor` gives a column's walk ([] = not read, so nothing is said
 *  about it). */
export function staleTiles(d: FieldInterface, nodesFor: (cols: string[]) => TermLike[]): StaleTile[] {
  const out: StaleTile[] = [];
  d.steps.forEach((s, n) => {
    const nodes = nodesFor(s.cols);
    if (nodes.length === 0) return;
    for (const t of s.tiles) {
      const term = termById(nodes, t.id);
      if (!term) out.push({ step: n, id: t.id, was: t.label, now: "" });
      else {
        const fresh = tileFor(term, nodes);
        if (fresh.label !== t.label || !sameSet(fresh.ids, t.ids) || !sameSet(fresh.labels, t.labels)) out.push({ step: n, id: t.id, was: t.label, now: fresh.label });
      }
    }
  });
  for (const p of d.prefilters) {
    const nodes = nodesFor(p.cols);
    if (nodes.length === 0) continue;
    for (const x of p.picks) {
      const term = termById(nodes, x.id);
      if (!term) out.push({ step: -1, id: x.id, was: x.label, now: "" });
      else if (leaf(term) !== x.label) out.push({ step: -1, id: x.id, was: x.label, now: leaf(term) });
    }
    const parts = p.picks.map((x) => termById(nodes, x.id)).filter((t): t is TermLike => t !== undefined).map((t) => tileFor(t, nodes));
    const ids = [...new Set(parts.flatMap((x) => x.ids))];
    if (parts.length === p.picks.length && !sameSet(ids, p.ids) && !out.some((o) => o.step === -1 && p.picks.some((x) => x.id === o.id))) out.push({ step: -1, id: p.picks[0]?.id ?? "", was: p.colLabel, now: p.colLabel });
  }
  return out;
}

/** Every tile and pre-filter rebuilt from the term store as it stands:
 *  names, and the names and ids beneath. A term that is gone is dropped
 *  (its tile could match nothing by id). Order and short names stay. */
export function refreshed(d: FieldInterface, nodesFor: (cols: string[]) => TermLike[]): FieldInterface {
  const prefilters = d.prefilters.map((p) => {
    const nodes = nodesFor(p.cols);
    if (nodes.length === 0) return p;
    const terms = p.picks.map((x) => termById(nodes, x.id)).filter((t): t is TermLike => t !== undefined);
    const parts = terms.map((t) => tileFor(t, nodes));
    return { ...p, picks: terms.map((t) => ({ id: t.id, label: leaf(t) })), labels: [...new Set(parts.flatMap((x) => x.labels))], ids: [...new Set(parts.flatMap((x) => x.ids))] };
  });
  let next: FieldInterface = { ...d, prefilters: prefilters.filter((p) => p.picks.length > 0) };
  next.steps.forEach((s, n) => {
    const nodes = nodesFor(s.cols);
    if (nodes.length === 0) return;
    next = withTiles(next, n, s.tiles.map((t) => termById(nodes, t.id)).filter((t): t is TermLike => t !== undefined), nodes);
  });
  return next;
}

/** An interface brought level with a term set WITHOUT anyone at the
 *  form (stage 6: a rename in the app's term manager): each tile and
 *  pre-filter takes its term's name as it is now, and the names and ids
 *  now beneath it. Upkeep, not an edit — so it never adds or removes a
 *  tile: a term that is gone keeps its tile exactly as saved (Check
 *  reports it, an admin decides), and a pre-filter with a term gone is
 *  left wholly as saved. Order, short names and where each tile is
 *  filed stay. `nodesFor` gives [] for a column that was not read. */
export function levelled(d: FieldInterface, nodesFor: (cols: string[]) => TermLike[]): FieldInterface {
  const steps = d.steps.map((s) => {
    const nodes = nodesFor(s.cols);
    if (nodes.length === 0) return s;
    return {
      ...s,
      tiles: s.tiles.map((t) => {
        const term = termById(nodes, t.id);
        return term ? { ...tileFor(term, nodes, [], t.short), parent: t.parent } : t;
      }),
    };
  });
  const prefilters = d.prefilters.map((p) => {
    const nodes = nodesFor(p.cols);
    if (nodes.length === 0) return p;
    const terms = p.picks.map((x) => termById(nodes, x.id));
    if (terms.some((t) => t === undefined)) return p;
    const parts = (terms as TermLike[]).map((t) => tileFor(t, nodes));
    return { ...p, picks: (terms as TermLike[]).map((t) => ({ id: t.id, label: leaf(t) })), labels: [...new Set(parts.flatMap((x) => x.labels))], ids: [...new Set(parts.flatMap((x) => x.ids))] };
  });
  return { ...d, steps, prefilters };
}

/** Does an interface take tiles or a pre-filter from any of these
 *  columns? */
export function usesColumns(d: FieldInterface, cols: string[]): boolean {
  return [...d.steps.map((s) => s.cols), ...d.prefilters.map((p) => p.cols)].some((cs) => cs.some((c) => cols.includes(c)));
}

// ---- the list of interfaces ------------------------------------------------

/** What an interface IS, less who saved it and when, its place in the
 *  list and its Check date — two drafts with one key are the same
 *  interface to a frontline person. */
export function contentKey(d: FieldInterface): string {
  return serializeInterface({ ...d, order: 0, savedAt: "", savedBy: "", checkedAt: "" });
}

export type Freshness = "never" | "fresh" | "stale";

/** How fresh an interface's Check is (stage 4, item 8). */
export function freshness(d: Pick<FieldInterface, "savedAt" | "checkedAt">): { kind: Freshness; words: string } {
  if (d.checkedAt === "") return { kind: "never", words: "Not checked" };
  if (d.savedAt !== "" && d.checkedAt < d.savedAt) return { kind: "stale", words: "Changed since it was checked" };
  return { kind: "fresh", words: `Checked ${formatDayMonthYear(d.checkedAt)}` };
}

/** The Check date a save carries: now, when the draft being saved is
 *  the one Check last ran over; otherwise the old date, which then
 *  reads as "Changed since it was checked". */
export function checkedAtOnSave(d: FieldInterface, checkedKey: string, nowIso: string): string {
  return checkedKey !== "" && checkedKey === contentKey(d) ? nowIso : d.checkedAt;
}

/** An interface's steps in words: "Department, Area, Document type". */
export function stepsInWords(d: FieldInterface): string {
  const word = (s: FieldStep): string => {
    const h = s.heading.replace(/^choose\s+(an?|the)\s+/i, "").trim();
    const w = h !== "" ? h : s.colLabel;
    return w.charAt(0).toUpperCase() + w.slice(1);
  };
  return d.steps.map(word).join(", ");
}

/** A place in words for a printed code: "Carbon, Green carbon". */
export function placeWords(d: FieldInterface, picks: string[]): string {
  return crumbsOf(d, picks)
    .slice(1)
    .map((c) => c.label)
    .join(", ");
}

/** A new interface's id: short, safe in a link, and never reused — an
 *  interface keeps it for life, so codes on a wall keep working. */
export function newInterfaceId(rand: () => number = Math.random): string {
  let s = "";
  while (s.length < 10) s += Math.floor(rand() * 36).toString(36);
  return `fi${s}`;
}

/** The list in the admin's order after one move: the ids of the group
 *  the interface is shown with, renumbered 1, 2, 3 … Only the rows whose
 *  number changed are returned to be written. */
export function reordered(group: FieldInterface[], id: string, dir: -1 | 1): { id: string; order: number }[] {
  const i = group.findIndex((d) => d.id === id);
  const next = moved(group, i, dir);
  if (next === group) return [];
  return next.map((d, n) => ({ id: d.id, order: n + 1, was: d.order })).filter((x) => x.order !== x.was).map(({ id: x, order }) => ({ id: x, order }));
}

/** What saving would do to codes already on a wall: the saved tiles
 *  this draft no longer has. A code for one opens a step higher. */
export function tilesDropped(saved: FieldInterface | null, draft: FieldInterface): string[] {
  if (saved === null) return [];
  const out: string[] = [];
  saved.steps.forEach((s, n) => {
    const now = new Set((draft.steps[n]?.tiles ?? []).map((t) => t.id));
    const sameColumn = draft.steps[n] !== undefined && draft.steps[n].cols.some((c) => s.cols.includes(c));
    for (const t of s.tiles) if (!sameColumn || !now.has(t.id)) out.push(tileName(t));
  });
  return out;
}
