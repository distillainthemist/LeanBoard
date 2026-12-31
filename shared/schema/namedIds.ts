// A NAMED THING KEEPS ITS IDENTITY WHEN IT IS REWORDED (Ben, 2026-12-29:
// "We do need to have proper IDs in place; but will need a process to
// transition/recovery orphaned items").
//
// Three lists were held by their words alone: a picklist metric's
// options, a roster pattern's places, a meeting's rotation topics.
// Reword one and whatever pointed at it was left behind: past readings
// dropped off the chart, teams fell off the roster, a card's focus was
// forgotten. ONE rule for all three, here and nowhere else:
//
//  - each thing has an ID and the words it was called BEFORE (`was`);
//  - what points at it holds the id beside the words of that day;
//  - it is found by its id; with no id that is known, by a word it was
//    called before, then by its word now.
//
// THE TRANSITION writes nothing. A thing stored before it had an id is
// given one made from its words (`firstId`), the same one by every
// reader, and the next save keeps it. RECOVERY writes nothing to what
// was left behind either: "Delayed is now At risk" adds "Delayed" to
// the words At risk was called before, and everything under that word
// is found again.
//
// Pure: no DOM, no store.

export interface NamedThing {
  id?: string;
  name: string;
  /** What it was called before, oldest first. Never its name now. */
  was?: string[];
}

/** Words as compared: case, and the spaces round and between them, say
 *  nothing. */
export const nameKey = (s: string): string => s.trim().replace(/\s+/g, " ").toLowerCase();

/** The id of a thing stored before it had one: made from its words, so
 *  every reader makes the same one. */
export const firstId = (prefix: string, name: string): string => `${prefix}:${nameKey(name)}`;

/** The id of each thing of a list. A stored id stands; one made from
 *  words never takes an id that another holds. */
export function idsOf(prefix: string, list: readonly NamedThing[]): string[] {
  const taken = new Set(list.map((x) => x.id ?? "").filter((x) => x !== ""));
  return list.map((x) => {
    if (x.id) return x.id;
    const first = firstId(prefix, x.name);
    let id = first;
    for (let n = 2; taken.has(id); n++) id = `${first}~${n}`;
    taken.add(id);
    return id;
  });
}

/** Which of the list a reference means; -1 = none of them. A word that
 *  one thing had BEFORE and another has now means the first: a
 *  reference with no id was written before there were ids. */
export function findNamed(prefix: string, list: readonly NamedThing[], ref: { id?: string; name: string }): number {
  if (ref.id) {
    const at = idsOf(prefix, list).indexOf(ref.id);
    if (at >= 0) return at;
  }
  const k = nameKey(ref.name);
  if (k === "") return -1;
  const before = list.findIndex((x) => (x.was ?? []).some((w) => nameKey(w) === k));
  return before >= 0 ? before : list.findIndex((x) => nameKey(x.name) === k);
}

/** What a thing was called before, once `from` has become `to`. */
export function wasAfter(was: readonly string[] | undefined, from: string, to: string): string[] {
  const out: string[] = [];
  for (const w of [...(was ?? []), from]) {
    const k = nameKey(w);
    if (k === "" || k === nameKey(to) || out.some((x) => nameKey(x) === k)) continue;
    out.push(w.trim());
  }
  return out;
}

/** A thing as stored: `was` only when there is something in it. */
export function named(id: string, name: string, was: readonly string[] = []): Required<Pick<NamedThing, "id" | "name">> & { was?: string[] } {
  return { id, name, ...(was.length > 0 ? { was: [...was] } : {}) };
}

/** A list of words TYPED OVER an older one ("A, B, C" to "A, Blue, C"):
 *  which are the same things. The same word is the same thing wherever
 *  it moved to; of what is left, a word standing where an old one stood
 *  is that one reworded; anything else is new. */
export function retyped(prefix: string, before: readonly NamedThing[], names: readonly string[], mint: (name: string) => string): NamedThing[] {
  const ids = idsOf(prefix, before);
  const used = new Set<number>();
  const from = names.map((n) => {
    const at = before.findIndex((b, i) => !used.has(i) && nameKey(b.name) === nameKey(n));
    if (at >= 0) used.add(at);
    return at;
  });
  return names.map((n, i) => {
    let at = from[i];
    if (at < 0 && i < before.length && !used.has(i)) {
      at = i;
      used.add(i);
    }
    return at < 0 ? named(mint(n.trim()), n.trim()) : named(ids[at], n.trim(), wasAfter(before[at].was, before[at].name, n));
  });
}

/** WHICH THING EACH ROW OF AN EDITED LIST IS, where a row keeps its place
 *  in the hand as it is typed in (2027-01-01). Its own, reworded, but for
 *  one case: to put a line at the top people type every row over ("On
 *  track, At risk" to "Not started, On track, At risk"), and there each
 *  word is still the same thing one row down. So a row that now has the
 *  words another row STARTED with, while that row has gone on to others,
 *  is that thing. `rows`: the index in `before` a row came from (-1 = it
 *  was added), and its words now. Gives the index each row IS, -1 = new. */
export function retypedRows(before: readonly NamedThing[], rows: readonly { from: number; name: string }[]): number[] {
  const nowOf = (at: number) => rows.find((r) => r.from === at);
  const took = new Set<number>();
  const is = rows.map((r) => {
    const k = nameKey(r.name);
    if (k === "" || (r.from >= 0 && nameKey(before[r.from].name) === k)) return -2;
    const at = before.findIndex((b, i) => i !== r.from && !took.has(i) && nameKey(b.name) === k);
    const left = at < 0 ? undefined : nowOf(at);
    if (!left || nameKey(left.name) === k) return -2;
    took.add(at);
    return at;
  });
  return rows.map((r, i) => (is[i] !== -2 ? is[i] : r.from >= 0 && !took.has(r.from) ? r.from : -1));
}

/** The same for words that stand in SLOTS (a rotation's topics: a word a
 *  weekday, a word a week of the month), where one word may stand in
 *  several. `stood` and `now` are the slots before and after ONE edit.
 *  A word that is new, in a slot whose old word stands nowhere any more,
 *  is that thing reworded. */
export function retypedAt(prefix: string, before: readonly NamedThing[], stood: readonly string[], now: readonly string[], mint: (name: string) => string): NamedThing[] {
  const ids = idsOf(prefix, before);
  const names: string[] = [];
  for (const w of now) if (nameKey(w) !== "" && !names.some((n) => nameKey(n) === nameKey(w))) names.push(w.trim());
  const used = new Set<number>();
  const at = (word: string): number => before.findIndex((b) => nameKey(b.name) === nameKey(word));
  const from = names.map((n) => {
    const i = at(n);
    if (i >= 0) used.add(i);
    return i;
  });
  return names.map((n, k) => {
    let i = from[k];
    if (i < 0) {
      i = now.reduce((hit, w, slot) => {
        if (hit >= 0 || nameKey(w) !== nameKey(n)) return hit;
        const old = at(stood[slot] ?? "");
        return old >= 0 && !used.has(old) ? old : -1;
      }, -1);
      if (i >= 0) used.add(i);
    }
    return i < 0 ? named(mint(n), n) : named(ids[i], n, wasAfter(before[i].was, before[i].name, n));
  });
}

/** Stored `was` words, read defensively. */
export function parseWas(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((w): w is string => typeof w === "string" && w.trim() !== "").map((w) => w.trim()) : [];
}

/** An id and earlier words as they ride on a stored thing: only what is
 *  there, so what was stored without them reads as it always did. */
export function identityOf(o: Record<string, unknown>): { id?: string; was?: string[] } {
  const id = typeof o.id === "string" ? o.id.trim() : "";
  const was = parseWas(o.was);
  return { ...(id !== "" ? { id } : {}), ...(was.length > 0 ? { was } : {}) };
}
