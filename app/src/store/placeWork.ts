// THE WORK ON PLACES (2026-12-29): giving everything its place's id,
// renaming, moving, archiving, and finding what has no place. Settings →
// Organisation alone loads this.
//
// All of it is ONE pass, `pass`: read every row of every table that holds
// a place (the list is `placeRows.ts`), work out what each would have to
// hold to be level with the places, and write what differs. It can be run
// again at any time; run twice, the second writes nothing. So a rename is
// one row of `ben_ltkplace` and this pass, and a pass that was cut off is
// finished by the next.
//
// A row that names a place nobody knows is never changed: it is counted
// and listed (`Unplaced`), and a person says what it is.

import { Ben_ltkactionsService } from "../generated/services/Ben_ltkactionsService";
import { Ben_ltkboardsService } from "../generated/services/Ben_ltkboardsService";
import { Ben_ltkdocinterfacesService } from "../generated/services/Ben_ltkdocinterfacesService";
import { Ben_ltkhealthchecksService } from "../generated/services/Ben_ltkhealthchecksService";
import { Ben_ltkingestiontasksService } from "../generated/services/Ben_ltkingestiontasksService";
import { Ben_ltkinitiativesService } from "../generated/services/Ben_ltkinitiativesService";
import { Ben_ltkinitiativetemplatesService } from "../generated/services/Ben_ltkinitiativetemplatesService";
import { Ben_ltkmessagemarksService } from "../generated/services/Ben_ltkmessagemarksService";
import { Ben_ltkmessagesService } from "../generated/services/Ben_ltkmessagesService";
import { Ben_ltkpeoplesService } from "../generated/services/Ben_ltkpeoplesService";
import { Ben_ltkpillarsService } from "../generated/services/Ben_ltkpillarsService";
import { Ben_ltkprioritiesService } from "../generated/services/Ben_ltkprioritiesService";
import { Ben_ltkpriorityassignmentsService } from "../generated/services/Ben_ltkpriorityassignmentsService";
import { Ben_ltkprocessnodesService } from "../generated/services/Ben_ltkprocessnodesService";
import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { Ben_ltkvaluedriversService } from "../generated/services/Ben_ltkvaluedriversService";
import { Ben_ltkvdtscenariosService } from "../generated/services/Ben_ltkvdtscenariosService";
import { PRIORITY_KEY_PREFIX, orgMark } from "../../../shared/schema/actionLinks";
import { nameKey } from "../../../shared/schema/namedIds";
import { OrgRef, orgKey, orgLevel, orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, movedPlace, placesFor, renamed, restOf, steps } from "../../../shared/schema/places";
import { Finder, pillarIdsNow } from "./cardPlaces";
import { APP_ROW, putSettings } from "./config";
import { allWhere, eachTogether, eq, settle } from "./dv";
import { PLACE_TABLES, PlaceTable, PlaceTableKey, finder, levelling, namesOn } from "./placeRows";
import { TREE_COLUMNS, settingsNowOf, treeOf } from "./placeSettings";
import { dropNames, placesAfresh, savePlaces } from "./places";

type Row = Record<string, unknown>;
interface Raw {
  getAll: Parameters<typeof allWhere<Row>>[0];
  get(id: string, o?: { select?: string[] }): Promise<{ success?: boolean; data?: Row }>;
  update(id: string, fields: Row): Promise<{ success?: boolean }>;
}

const SERVICES: Record<PlaceTableKey, unknown> = {
  priorities: Ben_ltkprioritiesService,
  assignments: Ben_ltkpriorityassignmentsService,
  initiatives: Ben_ltkinitiativesService,
  boards: Ben_ltkboardsService,
  people: Ben_ltkpeoplesService,
  messages: Ben_ltkmessagesService,
  marks: Ben_ltkmessagemarksService,
  pillars: Ben_ltkpillarsService,
  templates: Ben_ltkinitiativetemplatesService,
  drivers: Ben_ltkvaluedriversService,
  scenarios: Ben_ltkvdtscenariosService,
  processes: Ben_ltkprocessnodesService,
  health: Ben_ltkhealthchecksService,
  ingestion: Ben_ltkingestiontasksService,
  interfaces: Ben_ltkdocinterfacesService,
};
const KEYS = Object.keys(PLACE_TABLES) as PlaceTableKey[];
const EXTRA: Partial<Record<PlaceTableKey, string[]>> = { health: ["ben_scopekey"], processes: ["ben_name", "ben_level"], assignments: ["_ben_priority_value"] };

/** How many rows of each table. */
export type Counts = Partial<Record<PlaceTableKey, number>>;

export interface Unplaced {
  /** The address as the rows spell it, down to the part nobody knows. */
  at: OrgRef;
  counts: Counts;
  /** Every address below it that was met, for "keep as a retired place". */
  full: OrgRef[];
}

export interface PassResult {
  /** Rows read, and rows that were (or in a dry run, would be) written. */
  read: number;
  written: Counts;
  failed: number;
  /** Settings rows that were (or would be) brought level. */
  settings: number;
  /** Rows left where they were because the other place has them already. */
  left: number;
  /** Rows at each place, by its id. */
  held: Map<string, Counts>;
  unplaced: Unplaced[];
}

const add = (c: Counts, k: PlaceTableKey): void => void (c[k] = (c[k] ?? 0) + 1);

const selectOf = (k: PlaceTableKey): string[] => {
  const t: PlaceTable = PLACE_TABLES[k];
  return [t.key, ...t.levels.map((l) => `ben_${l}`), "ben_placeid", ...(t.texts ?? []), ...(t.sites ?? []), ...(t.cards ? [t.cards] : []), ...(EXTRA[k] ?? [])];
};

export type Progress = (words: string) => void;

/** THE PASS. `find` says which place an address means (a move and an old
 *  name given a place pass their own); `dry` writes nothing. */
async function pass(book: PlaceBook, o: { dry?: boolean; find?: Finder; onProgress?: Progress } = {}): Promise<PassResult> {
  const find = o.find ?? finder(book);
  const out: PassResult = { read: 0, written: {}, failed: 0, settings: 0, left: 0, held: new Map(), unplaced: [] };
  const lost = new Map<string, Unplaced>();
  o.onProgress?.("Reading what each organisation holds…");
  const tables = await Promise.all(KEYS.map(async (k) => ({ k, rows: await allWhere((SERVICES[k] as Raw).getAll, undefined, selectOf(k)) })));
  const nearest = (o: OrgRef): Place | null => {
    const s = steps(o);
    for (let n = s.length - 1; n > 0; n--) {
      const up = orgRef();
      for (const x of s.slice(0, n)) up[x.level] = x.name;
      const p = find(up, "");
      if (p !== null) return p;
    }
    return null;
  };
  // (a move leaves the tree alone: the place it empties is archived by
  // its own step)
  const settings = o.find ? [] : await settingsAsStored();
  out.settings = settings.filter((r) => Object.keys(settingsNowOf(r, book, find, APP_ROW)).length > 0).length;
  const todo: { k: PlaceTableKey; id: string; fields: Row }[] = [];
  // a priority is held once at a place
  const heldOnce = new Set(tables.find((t) => t.k === "assignments")!.rows.map((r) => `${String(r._ben_priority_value)} ${String(r.ben_placeid ?? "")}`));
  for (const { k, rows } of tables) {
    const t: PlaceTable = PLACE_TABLES[k];
    for (const r of rows) {
      out.read++;
      const met = new Set<string>();
      const look: Finder = (at, id) => {
        const p = find(at, id);
        if (p === null) {
          const top = book.lostAt(at);
          const key = orgKey({ ...top, company: orgLevel(top) === "company" ? top.company : "" });
          const u = lost.get(key) ?? { at: top, counts: {}, full: [] };
          lost.set(key, u);
          if (!met.has(key)) add(u.counts, k);
          met.add(key);
          if (!u.full.some((f) => orgKey(f) === orgKey(at))) u.full.push(at);
        }
        return p;
      };
      const { fields } = levelling(t, r, book, look);
      const own = namesOn(t, r);
      const none = orgKey(own) === orgKey(orgRef());
      const at = none ? null : find(own, String(r.ben_placeid ?? ""));
      // one whose place is not known is held where it is known to be: a
      // department is not empty with something lost in it
      const near = at ?? (none ? null : nearest(own));
      if (near !== null) {
        const c = out.held.get(near.id) ?? {};
        add(c, k);
        out.held.set(near.id, c);
      }
      if (Object.keys(fields).length === 0) continue;
      if (k === "assignments" && o.find && at !== null && at.id !== r.ben_placeid && heldOnce.has(`${String(r._ben_priority_value)} ${at.id}`)) {
        out.left++;
        continue;
      }
      if (k === "assignments" && at !== null) heldOnce.add(`${String(r._ben_priority_value)} ${at.id}`);
      todo.push({ k, id: String(r[t.key]), fields });
    }
  }
  out.unplaced = [...lost.values()].sort((a, b) => orgKey(a.at).localeCompare(orgKey(b.at)));
  for (const x of todo) add(out.written, x.k);
  if (o.dry) return out;
  try {
    // the settings first: what every picker offers
    await levelSettings(book, settings);
    let done = 0;
    await eachTogether(todo, async ({ k, id, fields }) => {
      const t: PlaceTable = PLACE_TABLES[k];
      const raw = SERVICES[k] as Raw;
      try {
        let next = fields;
        // a text holds more than places: from the row as it stands NOW,
        // or somebody's change of the last minute would be undone
        if ([...(t.texts ?? []), ...(t.sites ?? []), ...(t.cards ? [t.cards] : [])].some((c) => c in fields)) {
          const now = settle(await raw.get(id, { select: selectOf(k) }), "read").data;
          next = now ? levelling(t, now, book, find).fields : {};
        }
        if (Object.keys(next).length > 0) settle(await raw.update(id, next), "update");
      } catch (err) {
        console.warn(`places: a row of ${k} could not be written`, err);
        out.failed++;
        out.written[k] = (out.written[k] ?? 1) - 1;
      }
      done++;
      if (done % 20 === 0 || done === todo.length) o.onProgress?.(`${done.toLocaleString()} of ${todo.length.toLocaleString()} items`);
    });
  } finally {
    dropNames();
  }
  return out;
}

// ---- setting up ------------------------------------------------------------------

/** Has the setup run to its end here? Until it has, nothing is renamed,
 *  moved or archived. false too where the table is not there yet. */
export async function placesSetUp(): Promise<boolean> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", APP_ROW), ["ben_ltksitesettingsid", "ben_placessetat"]).catch(() => []);
  return (rows[0]?.ben_placessetat ?? "") !== "";
}

/** An id for a new place. From its address, so that two people who press
 *  Run in the same minute make ONE place between them; another where the
 *  address has been somebody else's. */
const mintFor = (book: PlaceBook) => (key: string): string => {
  const id = `p${orgMark(key)}${orgMark(`${key}#`)}`;
  return book.get(id) === null ? id : `p${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
};

const settingsAsStored = (): Promise<Row[]> => allWhere(Ben_ltksitesettingsesService.getAll as unknown as Raw["getAll"], undefined, TREE_COLUMNS);

/** What the tree has and the places have not. The tree is read by its ids
 *  first, so an entry a rename has not reached is no new place. */
function missing(book: PlaceBook, rows: Row[]): Place[] {
  const { companies, sites } = treeOf(rows.map((r) => ({ ...r, ...settingsNowOf(r, book, finder(book), APP_ROW) })), APP_ROW);
  return placesFor(book, companies, sites, mintFor(book));
}

/** The settings rows brought level: names, and the ids of the tree. */
async function levelSettings(book: PlaceBook, rows: Row[]): Promise<void> {
  await eachTogether(rows, async (row) => {
    const fields = settingsNowOf(row, book, finder(book), APP_ROW);
    if (Object.keys(fields).length > 0) settle(await Ben_ltksitesettingsesService.update(String(row.ben_ltksitesettingsid), fields as never), "update");
  });
}

const withAll = (book: PlaceBook, list: Place[]): PlaceBook => new PlaceBook([...book.list.filter((p) => !list.some((x) => x.id === p.id)), ...list]);

/** What the setup would do. Writes nothing. */
export async function previewSetUp(onProgress?: Progress): Promise<PassResult & { places: number }> {
  const [book, rows] = await Promise.all([placesAfresh(), settingsAsStored()]);
  const add = missing(book, rows);
  return { ...(await pass(withAll(book, add), { dry: true, onProgress })), places: add.length };
}

/** A Priorities card that names its pillar by words alone gets the id. */
async function pillarIds(): Promise<void> {
  const [boards, pillars] = await Promise.all([
    allWhere(Ben_ltkboardsService.getAll, undefined, ["ben_ltkboardid", "ben_manifestjson"]),
    allWhere(Ben_ltkpillarsService.getAll, undefined, ["ben_pillarid", "ben_name", "ben_level"]),
  ]);
  const tops = pillars.filter((p) => Number(p.ben_level) === 1).map((p) => ({ id: p.ben_pillarid ?? "", name: p.ben_name ?? "" }));
  await eachTogether(boards, async (b) => {
    const next = pillarIdsNow(b.ben_manifestjson ?? "", tops);
    if (next !== (b.ben_manifestjson ?? "")) settle(await Ben_ltkboardsService.update(b.ben_ltkboardid, { ben_manifestjson: next } as never), "update");
  });
}

/** Give every place its row and every record its place. Run again, it
 *  carries on; run once more, it changes nothing. The same thing mends a
 *  copy of a name that has fallen behind. */
export async function setUp(onProgress?: Progress): Promise<PassResult & { places: number }> {
  const [before, rows] = await Promise.all([placesAfresh(), settingsAsStored()]);
  const add = missing(before, rows);
  if (add.length > 0) {
    onProgress?.(`${add.length.toLocaleString()} organisations`);
    await savePlaces(add);
  }
  const r = await pass(await placesAfresh(), { onProgress });
  await pillarIds();
  if (r.failed === 0 && !(await placesSetUp())) await putSettings(APP_ROW, { ben_placessetat: new Date().toISOString() });
  return { ...r, places: add.length };
}

// ---- changing the organisation -----------------------------------------------------

/** Rows for places the tree has gained since, and their ids in the tree.
 *  Called at every save. */
export async function keepPlaces(): Promise<void> {
  const [book, rows] = await Promise.all([placesAfresh(), settingsAsStored()]);
  if (book.empty) return;
  const add = missing(book, rows);
  if (add.length > 0) await savePlaces(add);
  await levelSettings(withAll(book, add), rows);
  dropNames();
}

/** RENAMES, in the order they were made; each names the place as it was
 *  called at that moment. All are checked before one is written. The
 *  places first: from then on everyone sees
 *  the new name, and the rest is bringing the copies level. */
export async function renamePlaces(list: { at: OrgRef; to: string }[]): Promise<void> {
  let book = await placesAfresh();
  const wrote = new Map<string, Place>();
  for (const { at, to } of list) {
    const p = book.named(at);
    if (p === null) throw new Error(`${steps(at).map((s) => s.name).join(" › ")} has no id`);
    const next = renamed(p, to);
    if (next === p) continue;
    // two of one name under one parent, and a site's row can no longer be
    // written (its name is its key): refused before anything is
    const other = book.list.find((x) => x.id !== p.id && x.level === p.level && (p.level === "site" || x.parentId === p.parentId) && nameKey(x.name) === nameKey(next.name));
    if (other) throw new Error(`there is already ${other.archived ? "an archived one" : "one"} called “${other.name}”`);
    wrote.set(p.id, next);
    book = withAll(book, [next]);
  }
  if (wrote.size > 0) await savePlaces([...wrote.values()]);
}

/** Bring every copy of a name level (after a rename). */
export async function levelAll(onProgress?: Progress): Promise<PassResult> {
  return pass(await placesAfresh(), { onProgress });
}

/** What sits at a place and under it. */
export async function heldAt(at: OrgRef, onProgress?: Progress): Promise<{ place: Place; counts: Counts } | null> {
  const book = await placesAfresh();
  const place = book.named(at, false);
  if (place === null) return null;
  const { held } = await pass(book, { dry: true, onProgress });
  const counts: Counts = {};
  for (const p of book.subtree(place)) for (const [k, n] of Object.entries(held.get(p.id) ?? {}) as [PlaceTableKey, number][]) counts[k] = (counts[k] ?? 0) + n;
  return { place, counts };
}

/** An action raised on a priority is keyed to the organisation: the keys
 *  of what moved follow. (A RENAME needs none of this: `actionKeyNow`.) */
async function moveActionKeys(to: Map<string, string>): Promise<void> {
  if (to.size === 0) return;
  const rows = await allWhere(Ben_ltkactionsService.getAll, `startswith(ben_instanceid,'${PRIORITY_KEY_PREFIX}')`, ["ben_ltkactionid", "ben_instanceid"]);
  await eachTogether(rows, async (r) => {
    const key = r.ben_instanceid ?? "";
    const at = key.indexOf("@") + 1;
    const next = at > 0 ? to.get(key.slice(at)) : undefined;
    if (next !== undefined) settle(await Ben_ltkactionsService.update(r.ben_ltkactionid, { ben_instanceid: key.slice(0, at) + next } as never), "update");
  });
}

/** "Move everything to…": what sits at `from` and under it, closed things
 *  too, goes to `to`, and to the place of the same name under it where
 *  there is one. */
export async function moveEverything(from: Place, to: Place, onProgress?: Progress): Promise<PassResult> {
  const book = await placesAfresh();
  const under = book.subtree(from);
  const ids = new Set(under.map((p) => p.id));
  const r = await pass(book, {
    onProgress,
    find: (o, id) => {
      const p = book.placeOf(o, id);
      return p !== null && ids.has(p.id) ? movedPlace(book, p, from, to) : p;
    },
  });
  await moveActionKeys(new Map(under.flatMap((p) => book.keysOf(book.address(p)).map((k) => [orgMark(k), orgMark(orgKey(book.address(movedPlace(book, p, from, to))))] as [string, string]))));
  return r;
}

export async function setArchived(p: Place, archived: boolean, kept = ""): Promise<void> {
  await savePlaces([{ ...p, archived, kept }]);
}

/** "It's now…": an old name nobody knows is given a place. Under the same
 *  parent it becomes one of that place's earlier names, and everything
 *  that ever spells it so is found; elsewhere, what is there is moved. */
export async function itsNow(u: Unplaced, to: Place, onProgress?: Progress): Promise<PassResult> {
  const book = await placesAfresh();
  const names = steps(u.at);
  const last = names[names.length - 1];
  const parent = names.length > 1 ? book.named({ ...u.at, [last.level]: "" }) : null;
  if (last.level === to.level && (names.length === 1 || parent?.id === to.parentId)) {
    if (!to.was.some((w) => nameKey(w) === nameKey(last.name))) await savePlaces([{ ...to, was: [...to.was, last.name] }]);
    return pass(await placesAfresh(), { onProgress });
  }
  const find: Finder = (o, id) => {
    const p = book.placeOf(o, id);
    if (p !== null) return p;
    const rest = restOf(o, u.at);
    return rest === null ? null : book.below(to, rest);
  };
  const r = await pass(book, { onProgress, find });
  await moveActionKeys(new Map(u.full.flatMap((o) => {
    const p = find(o, "");
    return p === null ? [] : [[orgMark(orgKey(o)), orgMark(orgKey(book.address(p)))] as [string, string]];
  })));
  return r;
}

/** "Keep as a retired place": the old name gets a row, archived. */
export async function keepRetired(u: Unplaced, onProgress?: Progress): Promise<PassResult> {
  let book = await placesAfresh();
  const add: Place[] = [];
  for (const o of [u.at, ...u.full]) {
    const up = orgRef(orgLevel(o) === "company" ? "" : o.company);
    let parentId = "";
    for (const s of steps(o)) {
      up[s.level] = s.name;
      let p = book.named(up);
      if (p === null) {
        if (s.level === "site") parentId = o.company === "" ? "" : (book.named(orgRef(o.company))?.id ?? "");
        p = { id: mintFor(book)(orgKey(up)), parentId, level: s.level, name: s.name, was: [], archived: true, kept: "" };
        add.push(p);
        book = withAll(book, [p]);
      }
      parentId = p.id;
    }
  }
  await savePlaces(add);
  return pass(await placesAfresh(), { onProgress });
}

/** Everything that names a place nobody knows. Writes nothing. */
export async function unplaced(onProgress?: Progress): Promise<{ list: Unplaced[]; behind: number }> {
  const r = await pass(await placesAfresh(), { dry: true, onProgress });
  return { list: r.unplaced, behind: Object.values(r.written).reduce((n, x) => n + x, r.settings) };
}
