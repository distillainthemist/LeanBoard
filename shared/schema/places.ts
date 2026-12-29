// A PLACE IS ITS ID (Ben, 2026-12-29: "We do need to have proper IDs in
// place; but will need a process to transition/recovery orphaned items").
//
// Companies, sites, departments, areas and teams were held by their
// NAMES in some twenty tables, so a rename left whatever it did not
// reach under a place that no longer existed. Each is now a row of
// `ben_ltkplace`: a permanent id, its parent, its name, the names it had
// before, archived or not. What sits at a place holds the place's id
// BESIDE the names it always held.
//
// THE NAMES STAY, for three reasons: older builds and other tools read
// them; a query filters on them; and they are the evidence a lost thing
// is found again by. They are a COPY. What a person sees is always the
// place's name of today.
//
// WHICH PLACE a record means (`placeOf`), in this order:
//   1. its id, while the names beside it are ones that place has or had;
//   2. a place that has exactly those names now (a build from before
//      ids moved the record: it wrote the names and knew of no id);
//   3. its id;
//   4. with no id: the names now, then the names before.
// Nothing found = the record is UNPLACED: shown as it always was, and
// listed for a person to say (`store/placeWork.ts`). Never guessed.
//
// A site's name is unique in the app (it is the key of its settings
// row), so a site is found by its name alone and its company is READ
// from the place: a site moved to another company takes everything.
//
// Pure: no DOM, no store.

import { nameKey, wasAfter } from "./namedIds";
import { ORG_LEVELS, OrgLevel, OrgRef, orgFromKey, orgKey, orgLevel, orgRef } from "./orgAddress";

export interface Place {
  id: string;
  /** "" for a company, and for a site that belongs to none. */
  parentId: string;
  level: OrgLevel;
  name: string;
  /** What it was called before, oldest first. */
  was: string[];
  archived: boolean;
  /** What a restored place needs back that lives outside the places (its
   *  owner, its team's roster): JSON, written when it is archived. */
  kept: string;
}

const partOf = (o: OrgRef, level: OrgLevel): string => o[level] ?? "";
/** The levels an address names, top down, without the company of a site. */
export function steps(o: OrgRef): { level: OrgLevel; name: string }[] {
  const all = ORG_LEVELS.map((level) => ({ level, name: partOf(o, level).trim() })).filter((x) => x.name !== "");
  return all.length > 1 && all[0].level === "company" ? all.slice(1) : all;
}

export class PlaceBook {
  readonly list: readonly Place[];
  private readonly byId = new Map<string, Place>();
  private readonly under = new Map<string, Place[]>();
  /** Every name a place had before: a text that holds none of them has
   *  nothing in it to bring up to date. */
  private readonly before: string[];

  constructor(list: readonly Place[]) {
    this.list = list;
    for (const p of list) this.byId.set(p.id, p);
    for (const p of list) {
      const k = this.shelf(p.level, p.level === "site" ? "" : p.parentId);
      const on = this.under.get(k);
      if (on) on.push(p);
      else this.under.set(k, [p]);
    }
    this.before = [...new Set(list.flatMap((p) => p.was))].filter((w) => w !== "");
  }

  private shelf(level: OrgLevel, parentId: string): string {
    return `${level}:${parentId}`;
  }

  /** No places at all: the setup has not run (or the table is not there
   *  yet). Everything then goes by name, as it did. */
  get empty(): boolean {
    return this.list.length === 0;
  }

  get(id: string | null | undefined): Place | null {
    return id ? (this.byId.get(id) ?? null) : null;
  }

  parent(p: Place): Place | null {
    return this.get(p.parentId);
  }

  /** The places directly under one, archived ones too. */
  children(p: Place): Place[] {
    return this.list.filter((x) => x.parentId === p.id);
  }

  /** The place and everything under it. */
  subtree(p: Place): Place[] {
    const out = [p];
    for (let i = 0; i < out.length; i++) out.push(...this.children(out[i]));
    return out;
  }

  /** The place's address in the names of today. */
  address(p: Place): OrgRef {
    const o = orgRef();
    const seen = new Set<string>();
    for (let at: Place | null = p; at !== null && !seen.has(at.id); at = this.parent(at)) {
      seen.add(at.id);
      o[at.level] = at.name;
    }
    return o;
  }

  /** Archived itself, or under one that is. */
  gone(p: Place): boolean {
    const seen = new Set<string>();
    for (let at: Place | null = p; at !== null && !seen.has(at.id); at = this.parent(at)) {
      if (at.archived) return true;
      seen.add(at.id);
    }
    return false;
  }

  /** One step down: the place of this name under `parent`. In use before
   *  archived; its name now before a name it had. */
  private step(level: OrgLevel, parentId: string, name: string, earlier: boolean): Place | null {
    const on = this.under.get(this.shelf(level, level === "site" ? "" : parentId)) ?? [];
    const k = nameKey(name);
    const now = on.filter((p) => nameKey(p.name) === k);
    const hit = now.find((p) => !p.archived) ?? now[0];
    if (hit || !earlier) return hit ?? null;
    const had = on.filter((p) => p.was.some((w) => nameKey(w) === k));
    return had.find((p) => !p.archived) ?? had[0] ?? null;
  }

  /** The place of an address, by its names now; with `earlier`, by the
   *  names it had too. null = none, or no address. */
  named(o: OrgRef, earlier = true): Place | null {
    let at: Place | null = null;
    for (const s of steps(o)) {
      at = this.step(s.level, at?.id ?? "", s.name, earlier);
      if (at === null) return null;
    }
    return at;
  }

  /** An address no place answers to, cut at the first part that is not
   *  known: what a person is asked about. */
  lostAt(o: OrgRef): OrgRef {
    const upTo = orgRef(orgLevel(o) === "company" ? "" : o.company);
    for (const s of steps(o)) {
      upTo[s.level] = s.name;
      if (this.named(upTo) === null) break;
    }
    return upTo;
  }

  /** The place that names under `top` mean, as far down as there is one. */
  below(top: Place, names: { level: OrgLevel; name: string }[]): Place {
    let at = top;
    for (const n of names) {
      const next = this.step(n.level, at.id, n.name, true);
      if (next === null || next.archived) break;
      at = next;
    }
    return at;
  }

  /** Whether these are names the place has, or had. */
  private fits(p: Place, o: OrgRef): boolean {
    if (orgLevel(o) !== p.level) return false;
    const names = steps(o);
    const chain: Place[] = [];
    const seen = new Set<string>();
    for (let at: Place | null = p; at !== null && !seen.has(at.id); at = this.parent(at)) {
      seen.add(at.id);
      if (at.level !== "company" || p.level === "company") chain.unshift(at);
    }
    return names.length === chain.length && names.every((s, i) => s.level === chain[i].level && [chain[i].name, ...chain[i].was].some((w) => nameKey(w) === nameKey(s.name)));
  }

  /** WHICH PLACE a record means: the rule at the head of this file. */
  placeOf(o: OrgRef, id?: string | null): Place | null {
    const mine = this.get(id);
    if (mine && this.fits(mine, o)) return mine;
    if (mine) return this.named(o, false) ?? mine;
    return this.named(o);
  }

  /** An address in the names of today AS FAR DOWN AS IT IS KNOWN: an item
   *  at a department nobody knows still follows its site when the site is
   *  renamed, or it would leave the site's screens. `place` is null
   *  unless the whole address is known. The same object when nothing is
   *  behind. */
  known(o: OrgRef, id: string, find: (o: OrgRef, id: string) => Place | null = (a, i) => this.placeOf(a, i)): { at: OrgRef; place: Place | null } {
    const as = (a: OrgRef, place: Place | null) => ({ at: orgKey(a) === orgKey(o) ? o : a, place });
    const whole = find(o, id);
    if (whole !== null) return as(this.address(whole), whole);
    const s = steps(o);
    for (let n = s.length - 1; n > 0; n--) {
      const up = orgRef();
      for (const x of s.slice(0, n)) up[x.level] = x.name;
      const head = find(up, "");
      if (head === null) continue;
      const a = this.address(head);
      // moved up a level, there is nothing for the rest to stand under
      if (ORG_LEVELS.indexOf(head.level) < ORG_LEVELS.indexOf(s[n - 1].level)) return as(a, head);
      for (const x of s.slice(n)) if (a[x.level] === "") a[x.level] = x.name;
      return as(a, null);
    }
    return { at: o, place: null };
  }

  now(o: OrgRef, id?: string | null): OrgRef {
    return this.known(o, id ?? "").at;
  }

  /** The same for a stored key ("company|site|…"). */
  keyNow(key: string): string {
    return orgKey(this.now(orgFromKey(key)));
  }

  /** Every key an address has had, today's first: what was filed under
   *  one of them (an action raised on a priority) is the place's still. */
  keysOf(o: OrgRef): string[] {
    const p = this.placeOf(o);
    if (p === null) return [orgKey(o)];
    const chain: Place[] = [];
    const seen = new Set<string>();
    for (let at: Place | null = p; at !== null && !seen.has(at.id); at = this.parent(at)) {
      seen.add(at.id);
      chain.unshift(at);
    }
    // a site may have been under any company
    if (chain.some((c) => c.level === "site")) {
      const firms = this.list.filter((x) => x.level === "company");
      const site = chain.filter((c) => c.level !== "company");
      const under = [...new Set(["", ...firms.flatMap((f) => [f.name, ...f.was])])];
      return this.spelt(site, under.map((c) => orgRef(c)), this.address(p));
    }
    return this.spelt(chain, [orgRef()], this.address(p));
  }

  /** Every way a chain of places has been spelt, today's first. */
  private spelt(chain: Place[], from: OrgRef[], today: OrgRef): string[] {
    let out = from;
    for (const c of chain) out = out.flatMap((a) => [c.name, ...c.was].map((n) => ({ ...a, [c.level]: n }))).slice(0, 500);
    return [...new Set([orgKey(today), ...out.map(orgKey)])];
  }

  /** Whether a stored text could hold a name that has changed. */
  mayBeOld(text: string): boolean {
    return this.before.some((w) => text.includes(w) || text.includes(JSON.stringify(w).slice(1, -1)));
  }

  /** A site's name now, and the ones it had: what a query by site asks
   *  for, so a record whose copy is behind is still found. */
  siteNames(site: string): string[] {
    const p = this.named(orgRef("", site));
    return p === null ? [site] : [...new Set([p.name, ...p.was, site])];
  }

  companyNames(company: string): string[] {
    const p = this.named(orgRef(company));
    return p === null ? [company] : [...new Set([p.name, ...p.was, company])];
  }
}

export const NO_PLACES = new PlaceBook([]);

// ---- places inside a stored text ---------------------------------------------

/** An object that names a place: its parts, its id when it has one. */
export function refIn(o: Record<string, unknown>): OrgRef | null {
  if (typeof o.site !== "string" || !["company", "department", "area", "team"].some((k) => typeof o[k] === "string")) return null;
  const s = (k: string): string => (typeof o[k] === "string" ? (o[k] as string) : "");
  const at = orgRef(s("company"), s("site"), s("department"), s("area"), s("team"));
  return at.company === "" && at.site === "" ? null : at;
}

const KEY_SHAPE = /^[^|]*(\|[^|]*){3,4}$/;

/** Every place inside a parsed value, brought to the names of today with
 *  its id beside them. `each` may answer another place for one (a move):
 *  undefined leaves it to the names. A key of an organisation ("a|b|c|d")
 *  is brought up to date wherever it stands, as a value or as a name in a
 *  map. The same object comes back when nothing changed. */
export function placesIn(value: unknown, book: PlaceBook, each?: (o: OrgRef, id: string) => Place | null | undefined): unknown {
  const placed = (o: OrgRef, id: string): Place | null => each?.(o, id) ?? book.placeOf(o, id);
  const key = (k: string): string => {
    if (!KEY_SHAPE.test(k)) return k;
    const o = orgFromKey(k);
    const { at } = book.known(o, "", placed);
    return at === o ? k : orgKey(at);
  };
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return key(v);
    if (Array.isArray(v)) {
      const next = v.map(walk);
      return next.some((x, i) => x !== v[i]) ? next : v;
    }
    if (!v || typeof v !== "object") return v;
    const o = v as Record<string, unknown>;
    let next: Record<string, unknown> = o;
    const at = refIn(o);
    if (at !== null) {
      const { at: a, place: p } = book.known(at, typeof o.placeId === "string" ? o.placeId : "", placed);
      if (p !== null || a !== at) {
        const over: Record<string, unknown> = p !== null ? { placeId: p.id } : {};
        for (const l of ORG_LEVELS) if (typeof o[l] === "string" || (a[l] !== "" && l !== "company")) over[l] = a[l];
        if (Object.entries(over).some(([k, x]) => o[k] !== x)) next = { ...o, ...over };
      }
    }
    let changed = next !== o;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(next)) {
      const nk = key(k);
      const nx = ORG_LEVELS.includes(k as OrgLevel) || k === "placeId" ? x : walk(x);
      if (nk !== k || nx !== x) changed = true;
      out[nk] = nx;
    }
    return changed ? out : v;
  };
  return walk(value);
}

/** `placesIn` for a stored text. One that cannot be read stands. */
export function placesInText(raw: string, book: PlaceBook, each?: (o: OrgRef, id: string) => Place | null | undefined): string {
  const t = raw.trim();
  if (t === "" || (t[0] !== "{" && t[0] !== "[")) return raw;
  try {
    const v = JSON.parse(t) as unknown;
    const next = placesIn(v, book, each);
    return next === v ? raw : JSON.stringify(next);
  } catch {
    return raw;
  }
}

/** A map by SITE NAME ({"Weipa": …}) or a list of site names, in the
 *  names of today. */
export function sitesInText(raw: string, book: PlaceBook, each?: (site: string) => string | undefined): string {
  const t = raw.trim();
  if (t === "" || (t[0] !== "{" && t[0] !== "[")) return raw;
  const name = (s: string): string => {
    const to = each?.(s);
    if (to !== undefined) return to;
    const p = book.named(orgRef("", s));
    return p === null ? s : p.name;
  };
  try {
    const v = JSON.parse(t) as unknown;
    if (Array.isArray(v)) {
      const next = [...new Set(v.map((x) => (typeof x === "string" ? name(x) : x)))];
      return next.length === v.length && next.every((x, i) => x === v[i]) ? raw : JSON.stringify(next);
    }
    if (!v || typeof v !== "object") return raw;
    const out: Record<string, unknown> = {};
    let changed = false;
    for (const [k, x] of Object.entries(v)) {
      const n = name(k);
      if (n !== k) changed = true;
      // a name both forms are filed under: the one filed under today's stands
      if (!(n in out) || n === k) out[n] = x;
    }
    return changed ? JSON.stringify(out) : raw;
  } catch {
    return raw;
  }
}

// ---- the tree and its places -----------------------------------------------------

export interface TreeSite {
  site: string;
  company: string;
  archived: boolean;
  departments: { department: string; areas: string[] }[];
  teams: { department: string; area: string; team: string }[];
}

/** Every address of the organisation as the settings hold it, parents
 *  first. */
export function addressesOf(companies: readonly string[], sites: readonly TreeSite[]): { at: OrgRef; archived: boolean }[] {
  const out = companies.filter((c) => c.trim() !== "").map((c) => ({ at: orgRef(c), archived: false }));
  for (const s of sites) {
    out.push({ at: orgRef(s.company, s.site), archived: s.archived });
    for (const d of s.departments) {
      out.push({ at: orgRef(s.company, s.site, d.department), archived: false });
      for (const a of d.areas) out.push({ at: orgRef(s.company, s.site, d.department, a), archived: false });
    }
    for (const t of s.teams) if (t.area !== "") out.push({ at: orgRef(s.company, s.site, t.department, t.area, t.team), archived: false });
  }
  return out;
}

/** The rows to write so that every address of the organisation has its
 *  place: new ones, a site whose company is another now, one that was
 *  archived and is in the tree again. A place that is NOT in the tree is
 *  left as it is: archiving is asked for, never inferred. Running it
 *  again writes nothing. */
export function placesFor(book: PlaceBook, companies: readonly string[], sites: readonly TreeSite[], mint: (key: string) => string): Place[] {
  const all = new Map(book.list.map((p) => [p.id, p]));
  const wrote = new Map<string, Place>();
  let now = book;
  const put = (p: Place): void => {
    all.set(p.id, p);
    wrote.set(p.id, p);
    now = new PlaceBook([...all.values()]);
  };
  const wanted = addressesOf(companies, sites);
  const inTree = new Set(wanted.map((x) => orgKey({ ...x.at, company: orgLevel(x.at) === "company" ? x.at.company : "" })));
  for (const { at, archived } of wanted) {
    const level = orgLevel(at);
    const up: OrgRef = { ...at, [level]: "" };
    const parentId = level === "company" ? "" : level === "site" ? (at.company === "" ? "" : (now.named(orgRef(at.company), false)?.id ?? "")) : (now.named(up, false)?.id ?? "");
    const have = now.named(at, false);
    // a rename that was cut off half way: the place has the new name and
    // the settings the old. It is the same place, and is brought level.
    const half = have === null ? now.named(at) : null;
    if (half !== null && !now.gone(half) && !inTree.has(orgKey({ ...now.address(half), company: half.level === "company" ? half.name : "" }))) continue;
    if (have === null) put({ id: mint(orgKey(at)), parentId, level, name: at[level].trim(), was: [], archived, kept: "" });
    else if (have.parentId !== parentId || have.archived !== archived) put({ ...have, parentId, archived, ...(archived ? {} : { kept: "" }) });
  }
  return [...wrote.values()];
}

/** A place under its new name. */
export function renamed(p: Place, to: string): Place {
  const name = to.trim();
  return name === "" || name === p.name ? p : { ...p, name, was: wasAfter(p.was, p.name, name) };
}

/** Where what sits at `from`, or under it, goes when everything of `top`
 *  moves to `to`: the place of the same names under `to`, as far down as
 *  there is one. */
export function movedPlace(book: PlaceBook, from: Place, top: Place, to: Place): Place {
  const way: Place[] = [];
  const seen = new Set<string>();
  for (let at: Place | null = from; at !== null && at.id !== top.id && !seen.has(at.id); at = book.parent(at)) {
    seen.add(at.id);
    way.unshift(at);
  }
  return book.below(to, way);
}

/** What is left of an address beneath `top`; null when it is not there. */
export function restOf(o: OrgRef, top: OrgRef): { level: OrgLevel; name: string }[] | null {
  const a = steps(o);
  const b = steps(top);
  return b.every((x, i) => a[i]?.level === x.level && nameKey(a[i].name) === nameKey(x.name)) ? a.slice(b.length) : null;
}
