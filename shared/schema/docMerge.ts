// Two people on one card (Ben, 2026-12-29). A card kept in ONE record was
// saved whole: whoever saved last put back everything as THEIR window had
// read it, however long ago, over all that was saved since. This is the
// one rule that lays what a window changed over the document as it stands.
//
// Three documents go in:
//   base    what this window last had in common with the store
//   mine    what it holds now
//   theirs  the document as it is stored at this moment
// and one comes out, by PIECE (a cause, a row, a node: found by its id)
// and by FIELD of a piece:
//   - what only one side changed is kept, whichever side;
//   - what both changed differently: MINE stands (the later save), and the
//     other's words are handed back in `clashes`, to be shown and put back;
//   - a piece one side deleted and the other changed is KEPT: a stray
//     piece is better than lost work. So is a piece something kept still
//     hangs on (a cause under a deleted cause, a line to a deleted shape);
//   - order: the side that moved something decides, and new pieces keep
//     beside their neighbour, after what the other side added there.
//
// Pure: no store, no screen. The document is read as plain JSON, so a new
// card type is merged by it with nothing added; only what HANGS TOGETHER
// in a card is written here (`TOGETHER`, `prepare`, `settle`).

type Obj = Record<string, unknown>;

/** One thing two people both changed. `path` leads to the object it is in
 *  (keys, and `#id` for a piece of a list); `keys` are the fields. */
export interface Clash {
  path: string[];
  keys: string[];
  mine: Obj;
  theirs: Obj;
}

export interface Merged {
  json: string;
  /** What the store holds would change by writing `json`. */
  changesStore: boolean;
  /** `json` holds something this window does not show yet. */
  changesMine: boolean;
  clashes: Clash[];
}

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Alike as stored: the order of keys says nothing, and an absent key is
 *  the same as an undefined one. */
export function alike(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => alike(x, b[i]));
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!alike(a[k], b[k])) return false;
    return true;
  }
  return false;
}

// ---- what is one thing ----------------------------------------------------

/** Fields of a piece that say ONE thing between them, by the list the
 *  piece is in ("" = the document itself): a place is x and y, a person is
 *  the id and the name. Changing one is changing the group. */
const TOGETHER: Record<string, string[][]> = {
  "": [["stateIndex", "reason"]],
  nodes: [["x", "y", "lane"]],
  pins: [["x", "y"]],
  items: [["benefit", "effort"], ["whoId", "who", "people"]],
  prework: [["whoId", "who", "people"]],
  risks: [["likelihood", "consequence"], ["postLikelihood", "postConsequence"]],
  // an initiative's row (app/src/improvement/initiativeMerge.ts)
  initiative: [["flag", "flagNote"]],
  org: [["company", "site", "department", "area"]],
  problem: [["pdca", "closedOn"], ["updates", "lastUpdate"], ["flag", "passedBy"]],
};

/** An object that is one value: a date range, a titled link. */
const whole = (o: Obj): boolean => {
  const k = Object.keys(o).sort().join();
  return k === "end,start" || k === "title,url";
};

/** The lists whose pieces carry ids, for `withIds`. */
const ID_LISTS = new Set(["causes", "items", "risks", "tasks", "categories", "skills", "pins", "links", "rows", "prework", "outputs", "nodes", "edges"]);

/** Give every piece without an id one made from its POSITION. The cards'
 *  own readers make a random one, so two windows opening the same old
 *  document would hold two different sets of pieces, and a merge would
 *  double them all. Asked of every document before a card sees it. */
export function withIds(raw: string): string {
  const t = raw.trim();
  if (t === "" || !t.startsWith("{")) return raw;
  let doc: unknown;
  try {
    doc = JSON.parse(t);
  } catch {
    return raw;
  }
  let gave = false;
  const list = (items: unknown[], name: string): void => {
    const used = new Set(items.map((x) => (isObj(x) ? str(x.id) : "")));
    items.forEach((x, i) => {
      if (!isObj(x)) return;
      if (str(x.id) === "" && (ID_LISTS.has(name) || isObj(x.cells))) {
        let id = `${name}-${i + 1}`;
        while (used.has(id)) id += "x";
        used.add(id);
        x.id = id;
        gave = true;
      }
      if (Array.isArray(x.skills)) list(x.skills, "skills");
    });
  };
  const root = doc as Obj;
  const data = isObj(root.data) ? root.data : root;
  for (const [k, v] of Object.entries(data)) if (Array.isArray(v)) list(v, k);
  if (isObj(data.values)) for (const [k, v] of Object.entries(data.values)) if (Array.isArray(v)) list(v, k);
  return gave ? JSON.stringify(doc) : raw;
}

// ---- lists ----------------------------------------------------------------

/** What was renamed in a list of names: the same length, one name in the
 *  place of another, neither of them elsewhere in the other list. */
export function renamesIn(base: string[], side: string[]): Map<string, string> {
  const out = new Map<string, string>();
  if (base.length !== side.length) return out;
  base.forEach((b, i) => {
    if (b !== side[i] && !side.includes(b) && !base.includes(side[i])) out.set(b, side[i]);
  });
  return out;
}

/** How the pieces of a list are told apart, or null when they cannot be
 *  (then the list is one value). */
function keysOf(b: unknown[], m: unknown[], t: unknown[]): [string[], string[], string[]] | null {
  const all = [...b, ...m, ...t];
  const once = (ks: [string[], string[], string[]]) => (ks.every((k) => new Set(k).size === k.length) ? ks : null);
  const by = (f: (x: unknown) => string): [string[], string[], string[]] | null => once([b.map(f), m.map(f), t.map(f)]);
  // a fixed row of the Capture card is its row key: its id is made on each device
  if (all.every((x) => isObj(x) && (str(x.id) !== "" || str(x.rowKey) !== "")))
    return by((x) => (str((x as Obj).rowKey) !== "" ? `row:${str((x as Obj).rowKey)}` : str((x as Obj).id)));
  // no ids (a check list, a list of names): by the words, and words
  // changed in place are the same piece
  const words = all.every((x) => typeof x === "string") ? (x: unknown) => x as string : all.every((x) => isObj(x) && str(x.text) !== "") ? (x: unknown) => str((x as Obj).text) : null;
  if (!words) return null;
  const names = b.map(words);
  const back = (side: unknown[]): string[] => {
    const was = new Map([...renamesIn(names, side.map(words))].map(([from, to]) => [to, from]));
    return side.map((x) => was.get(words(x)) ?? words(x));
  };
  return once([names, back(m), back(t)]);
}

/** `kept` in order: the side that moved something decides. */
function inOrder(kept: Set<string>, base: string[], mine: string[], theirs: string[]): string[] {
  const moved = (side: string[]): boolean => {
    const a = base.filter((k) => side.includes(k));
    const s = side.filter((k) => base.includes(k));
    return a.some((k, i) => k !== s[i]);
  };
  const [lead, other] = moved(mine) ? [mine, theirs] : [theirs, mine];
  const out = lead.filter((k) => kept.has(k));
  const has = new Set(out);
  other.forEach((k, i) => {
    if (!kept.has(k) || has.has(k)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--)
      if (has.has(other[j])) {
        at = out.indexOf(other[j]) + 1;
        break;
      }
    // after what the lead side added at the same place, never before it
    while (at < out.length && !other.includes(out[at])) at++;
    out.splice(at, 0, k);
    has.add(k);
  });
  return out;
}

// ---- the merge --------------------------------------------------------------

function mergeList(b: unknown[], m: unknown[], t: unknown[], path: string[], name: string, clashes: Clash[]): unknown[] | null {
  const keys = keysOf(b, m, t);
  if (!keys) return null;
  const [kb, km, kt] = keys;
  const at = (ks: string[], items: unknown[]) => new Map(ks.map((k, i) => [k, items[i]]));
  const [ib, im, it] = [at(kb, b), at(km, m), at(kt, t)];
  const out = new Map<string, unknown>();
  for (const k of new Set([...km, ...kt])) {
    const was = ib.get(k);
    if (im.has(k) && it.has(k)) {
      const his = it.get(k);
      let hers = im.get(k);
      // a fixed row made on two devices takes the stored one's id
      if (isObj(hers) && isObj(his) && his.id !== undefined && hers.id !== his.id) hers = { ...hers, id: his.id };
      if (isObj(hers) && isObj(his)) {
        // a line told by its words is found again by the words it ends with
        const step = str(hers.id) !== "" || str(hers.rowKey) !== "" ? k : str(isObj(was) && hers.text === was.text ? his.text : hers.text);
        out.set(k, mergeObj(isObj(was) ? (his.id === undefined ? was : { ...was, id: his.id }) : {}, hers, his, [...path, `#${step}`], name, clashes));
      } else {
        out.set(k, alike(hers, was) ? his : hers);
        if (!alike(hers, his) && !alike(hers, was) && !alike(his, was)) clashes.push({ path: path.slice(0, -1), keys: [name], mine: { [name]: m }, theirs: { [name]: t } });
      }
    } else {
      // on one side only: new there, or deleted on the other. A deleted
      // piece goes only if the side that still has it left it alone
      const here = im.has(k) ? im.get(k) : it.get(k);
      if (!ib.has(k) || !alike(here, was)) out.set(k, here);
    }
  }
  return inOrder(new Set(out.keys()), kb, km, kt).map((k) => out.get(k));
}

function mergeValue(b: unknown, m: unknown, t: unknown, path: string[], key: string, clashes: Clash[]): { value: unknown; clash: boolean } {
  if (alike(m, t) || alike(t, b)) return { value: m, clash: false };
  if (alike(m, b)) return { value: t, clash: false };
  const lists = [b, m, t].every((v) => v === undefined || Array.isArray(v));
  if (lists) {
    const got = mergeList((b as unknown[]) ?? [], (m as unknown[]) ?? [], (t as unknown[]) ?? [], [...path, key], key, clashes);
    if (got) return { value: got, clash: false };
  }
  const objects = [m, t].every((v) => v === undefined || (isObj(v) && !whole(v)));
  if (objects) {
    const got = mergeObj(isObj(b) ? b : {}, (m as Obj) ?? {}, (t as Obj) ?? {}, [...path, key], key, clashes);
    return { value: Object.keys(got).length === 0 && (m === undefined || t === undefined) ? undefined : got, clash: false };
  }
  // emptied by one and changed by the other: kept, as a piece is
  if (m === undefined || t === undefined) return { value: m ?? t, clash: false };
  return { value: m, clash: true };
}

function mergeObj(b: Obj, m: Obj, t: Obj, path: string[], name: string, clashes: Clash[]): Obj {
  const out: Obj = {};
  const held: Clash[] = [];
  const pick = (from: Obj, keys: string[]): Obj => Object.fromEntries(keys.map((k) => [k, from[k]]));
  const groups = (TOGETHER[name] ?? []).filter((g) => g.filter((k) => k in m || k in t).length > 1);
  const grouped = new Map(groups.flatMap((g) => g.map((k) => [k, g] as const)));
  const done = new Set<string>();
  for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
    if (done.has(k)) continue;
    const g = grouped.get(k);
    if (g) {
      for (const x of g) done.add(x);
      const [gb, gm, gt] = [pick(b, g), pick(m, g), pick(t, g)];
      const theirs = alike(gm, gb) && !alike(gt, gb);
      if (!theirs && !alike(gm, gt) && !alike(gt, gb)) held.push({ path, keys: g, mine: gm, theirs: gt });
      for (const x of g) if ((theirs ? gt : gm)[x] !== undefined) out[x] = (theirs ? gt : gm)[x];
      continue;
    }
    const got = mergeValue(b[k], m[k], t[k], path, k, clashes);
    if (got.value !== undefined) out[k] = got.value;
    if (got.clash) held.push({ path, keys: [k], mine: pick(m, [k]), theirs: pick(t, [k]) });
  }
  clashes.push(...held);
  return out;
}

/** The merge of two plain objects, for a record that is no card's document. */
export function mergePieces(base: Record<string, unknown>, mine: Record<string, unknown>, theirs: Record<string, unknown>, name: string): { value: Record<string, unknown>; clashes: Clash[] } {
  const clashes: Clash[] = [];
  return { value: mergeObj(base, mine, theirs, [], name, clashes), clashes };
}

// ---- what hangs together in one card --------------------------------------------

const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const pieces = (d: Obj, list: string): Obj[] => (Array.isArray(d[list]) ? (d[list] as unknown[]).filter(isObj) : []);

/** Call a role, or a bone of the fishbone, by its new name throughout. */
function renamed(d: Obj, list: "roles" | "categories", map: Map<string, string>): Obj {
  if (map.size === 0) return d;
  const now = (n: string): string => map.get(n) ?? n;
  const out: Obj = { ...d, [list]: names(d[list]).map(now) };
  if (list === "categories") out.causes = pieces(d, "causes").map((c) => ({ ...c, category: now(str(c.category)) }));
  else if (isObj(d.assign))
    out.assign = Object.fromEntries(Object.entries(d.assign).map(([task, row]) => [task, isObj(row) ? Object.fromEntries(Object.entries(row).map(([r, v]) => [now(r), v])) : row]));
  return out;
}

/** The height of one swimlane, as the process map draws it. */
export const SWIM_LANE_H = 170;

/** Which lanes of `base` a side took away; null when it cannot be told. */
function lanesGone(base: string[], side: string[]): number[] | null {
  const gone: number[] = [];
  let j = 0;
  base.forEach((n, i) => {
    if (side[j] === n) j++;
    else gone.push(i);
  });
  return j === side.length ? gone : null;
}

/** Take lane `i` away, or put it back: what sits lower moves with it. */
function shiftLanes(d: Obj, i: number, by: 1 | -1, name = ""): Obj {
  const lanes = names(d.lanes);
  if (by === -1) lanes.splice(i, 1);
  else lanes.splice(i, 0, name);
  return {
    ...d,
    lanes,
    nodes: pieces(d, "nodes").map((n) => {
      const lane = Number(n.lane);
      return typeof n.lane === "number" && (by === 1 ? lane >= i : lane > i) ? { ...n, lane: lane + by, y: Number(n.y) + by * SWIM_LANE_H } : n;
    }),
  };
}

/** Before the merge: what one side renamed or took away is said in the
 *  same words on all three sides. */
function prepare(b: Obj, m: Obj, t: Obj): [Obj, Obj, Obj] {
  for (const list of ["roles", "categories"] as const) {
    if (![b, m, t].every((d) => Array.isArray(d[list]) && (d[list] as unknown[]).every((x) => typeof x === "string"))) continue;
    const mine = renamesIn(names(b[list]), names(m[list]));
    const theirs = renamesIn(names(b[list]), names(t[list]));
    // both gave one thing a new name: mine, the later, stands
    const back = new Map([...theirs].map(([from, to]) => [to, mine.get(from) ?? to]));
    t = renamed(t, list, back);
    b = renamed(b, list, new Map([...theirs, ...mine]));
    m = renamed(m, list, new Map([...theirs].filter(([from]) => !mine.has(from))));
    t = renamed(t, list, mine);
  }
  if ([b, m, t].every((d) => Array.isArray(d.lanes) && Array.isArray(d.nodes))) {
    const inLane = (d: Obj, i: number) => pieces(d, "nodes").some((n) => n.lane === i && str(n.kind) !== "note");
    const drop = (side: Obj, other: Obj): [Obj, Obj, Obj] => {
      const gone = lanesGone(names(b.lanes), names(side.lanes));
      if (!gone || names(other.lanes).length < names(b.lanes).length) return [b, side, other];
      let [bb, ss, oo] = [b, side, other];
      for (const i of [...gone].reverse()) {
        // somebody has put a shape in it since: the lane stays
        if (inLane(oo, i)) continue;
        bb = shiftLanes(bb, i, -1);
        oo = shiftLanes(oo, i, -1);
      }
      const left = lanesGone(names(b.lanes), names(bb.lanes)) ?? [];
      for (const i of gone) if (!left.includes(i)) ss = shiftLanes(ss, Math.min(i - left.filter((x) => x < i).length, names(ss.lanes).length), 1, names(b.lanes)[i]);
      return [bb, ss, oo];
    };
    [b, m, t] = drop(m, t);
    const [b2, t2, m2] = drop(t, m);
    [b, m, t] = [b2, m2, t2];
  }
  return [b, m, t];
}

/** Lanes are told by their place, not by their name (two may share one). */
function mergeLanes(b: string[], m: string[], t: string[]): string[] {
  const n = Math.min(b.length, m.length, t.length);
  const out = Array.from({ length: n }, (_, i) => (m[i] === b[i] ? t[i] : m[i]));
  return [...out, ...t.slice(n), ...(alike(m.slice(n), t.slice(n)) ? [] : m.slice(n))].slice(0, 12);
}

/** After the merge: nothing kept may hang on something that went, and
 *  nothing kept may be somewhere the card does not draw. */
function settle(d: Obj, sides: Obj[]): void {
  const find = (list: string, id: string): Obj | undefined => sides.map((s) => pieces(s, list).find((x) => x.id === id)).find((x) => x !== undefined);
  const bring = (list: string, id: string): void => {
    if (id === "" || pieces(d, list).some((x) => x.id === id)) return;
    const was = find(list, id);
    if (!was) return; // it hung on nothing before, too
    (d[list] as unknown[]).push({ ...was });
    if (str(was.parentId) !== "") bring(list, str(was.parentId));
  };
  if (Array.isArray(d.causes)) {
    for (const c of pieces(d, "causes")) bring("causes", str(c.parentId));
    if (Array.isArray(d.categories))
      for (const c of pieces(d, "causes")) if (str(c.category) !== "" && !names(d.categories).includes(str(c.category))) (d.categories as unknown[]).push(c.category);
    // two causes each moved under the other: a ring is drawn nowhere
    const all = pieces(d, "causes");
    for (const c of all) {
      const seen = new Set<unknown>();
      let at: Obj | undefined = c;
      while (at && !seen.has(at.id)) {
        seen.add(at.id);
        at = all.find((x) => x.id === at?.parentId);
      }
      if (at) at.parentId = null;
    }
  }
  if (Array.isArray(d.nodes) && Array.isArray(d.edges)) for (const e of pieces(d, "edges")) for (const end of [str(e.from), str(e.to)]) bring("nodes", end);
  if (Array.isArray(d.tasks) && isObj(d.assign)) {
    for (const [task, row] of Object.entries(d.assign)) {
      if (!isObj(row) || Object.keys(row).length === 0) continue;
      bring("tasks", task);
      if (Array.isArray(d.roles)) for (const r of Object.keys(row)) if (!names(d.roles).includes(r) && sides.some((s) => names(s.roles).includes(r))) (d.roles as unknown[]).push(r);
    }
  }
  if (Array.isArray(d.categories) && isObj(d.levels)) {
    const has = (id: string) => pieces(d, "categories").some((c) => pieces(c, "skills").some((s) => s.id === id));
    for (const [id, row] of Object.entries(d.levels)) {
      if (!isObj(row) || Object.keys(row).length === 0 || has(id)) continue;
      const cat = sides.flatMap((s) => pieces(s, "categories")).find((c) => pieces(c, "skills").some((s) => s.id === id));
      if (!cat) continue;
      const skill = { ...pieces(cat, "skills").find((s) => s.id === id) };
      const home = pieces(d, "categories").find((c) => c.id === cat.id);
      if (home) (home.skills as unknown[]).push(skill);
      else (d.categories as unknown[]).push({ ...cat, skills: [skill] });
    }
  }
}

/** The 5 Whys draws ONE cause under another. Two people who each added the
 *  next why get both, one after the other, in the order they were saved. */
function oneUnderAnother(d: Obj): void {
  const all = pieces(d, "causes");
  const under = (id: unknown) => all.filter((c) => c.parentId === id);
  for (let guard = 0; guard < all.length; guard++) {
    const fork = all.find((c) => under(c.id).length > 1);
    if (!fork) return;
    const [first, second] = under(fork.id);
    let tail = first;
    const seen = new Set<unknown>();
    while (under(tail.id).length > 0 && !seen.has(tail.id)) {
      seen.add(tail.id);
      tail = under(tail.id)[0];
    }
    second.parentId = tail.id;
  }
}

// ---- the document -------------------------------------------------------------

/** The marks each save leaves in the document (`savedMark`), newest last. */
const MARKS = 30;

function read(raw: string): Obj | null {
  try {
    const o = JSON.parse(raw) as unknown;
    return isObj(o) && isObj(o.data) ? o : null;
  } catch {
    return null;
  }
}

/** Lay what this window changed over the document as it stands. `mark`,
 *  when given, is this save's own. */
export function mergeDocs(cardType: string, base: string, mine: string, theirs: string, mark = ""): Merged {
  const [db, dm, dt] = [read(base), read(mine), read(theirs)];
  // nothing readable is stored, or this card keeps something else: mine
  if (!dm) return { json: mine, changesStore: mine !== theirs, changesMine: false, clashes: [] };
  const stamp = (doc: Obj, marks: unknown): string => JSON.stringify({ ...doc, saves: [...names(marks), ...(mark !== "" ? [mark] : [])].slice(-MARKS) });
  if (!dt) return { json: stamp(dm, []), changesStore: true, changesMine: false, clashes: [] };
  const clashes: Clash[] = [];
  const [b, m, t] = prepare((db?.data as Obj) ?? {}, dm.data as Obj, dt.data as Obj);
  const lanes = [b, m, t].every((d) => Array.isArray(d.lanes)) ? mergeLanes(names(b.lanes), names(m.lanes), names(t.lanes)) : null;
  const same = lanes ? { lanes } : {};
  // a copy: what follows puts pieces back in place
  const data = JSON.parse(JSON.stringify(mergeObj({ ...b, ...same }, { ...m, ...same }, { ...t, ...same }, [], "", clashes))) as Obj;
  settle(data, [t, m, b]);
  if (cardType === "FiveWhys") oneUnderAnother(data);
  const title = mergeValue((db?.meta as Obj)?.title, (dm.meta as Obj)?.title, (dt.meta as Obj)?.title, [], "title", []).value;
  const doc: Obj = { ...dm, meta: { ...(dm.meta as Obj), title }, data };
  const changesStore = !alike(data, dt.data) || !alike(title, (dt.meta as Obj)?.title);
  return {
    json: changesStore ? stamp(doc, dt.saves) : theirs,
    changesStore,
    changesMine: !alike(data, dm.data),
    clashes: clashes.filter((c) => !alike(c.mine, c.theirs)),
  };
}

/** A stored document as a card is handed it: every piece with its id, and
 *  without the marks, which are the store's own. */
export function forCard(raw: string): string {
  const fixed = withIds(raw);
  if (!fixed.includes('"saves":')) return fixed;
  const doc = read(fixed);
  if (!doc || !("saves" in doc)) return fixed;
  const { saves: _marks, ...rest } = doc;
  return JSON.stringify(rest);
}

/** The marks of `raw` on another form of the same document. */
export function withMarksOf(raw: string, json: string): string {
  const marks = read(raw)?.saves;
  const doc = read(json);
  return doc && Array.isArray(marks) ? JSON.stringify({ ...doc, saves: marks }) : json;
}

/** Is this save in the stored document? */
export function hasMark(raw: string, mark: string): boolean {
  const o = read(raw);
  return o !== null && names(o.saves).includes(mark);
}

/** Put the other person's words back in a document. Unchanged when the
 *  piece has gone since. */
export function putBack(raw: string, clash: Clash): string {
  const doc = read(raw);
  if (!doc) return raw;
  let at: unknown = doc.data;
  for (const step of clash.path) {
    if (Array.isArray(at)) at = at.find((x) => isObj(x) && (`#${str(x.id)}` === step || `#row:${str(x.rowKey)}` === step || `#${str(x.text)}` === step));
    else at = isObj(at) ? at[step] : undefined;
  }
  if (!isObj(at)) return raw;
  for (const k of clash.keys) {
    if (clash.theirs[k] === undefined) delete at[k];
    else at[k] = clash.theirs[k];
  }
  return JSON.stringify(doc);
}
