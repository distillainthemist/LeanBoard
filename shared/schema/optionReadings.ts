// A PICKLIST'S READINGS FOLLOW THEIR OPTION (Ben, 2026-12-29). A reading
// is stored as its option's words, and beside them (the row's long
// value) a STAMP: the option's id, and the words it was stamped with. A
// reading is turned into the option's words of TODAY once, where it is
// read (`wordedCells`); every screen after that compares words, as they
// always did. The rule for ids is namedIds.ts.
//
// The stamp says the words it was made with because a build from before
// it writes a new word over the row and leaves the stamp as it was: a
// stamp whose words are not the row's own says nothing.
//
// Pure: no DOM, no store.

import { findNamed, idsOf, nameKey, NamedThing, wasAfter } from "./namedIds";

export const OPTION_PREFIX = "o";

export interface OptionLike {
  id?: string;
  label: string;
  was?: string[];
}
/** How a metric is tracked, as far as its readings go. */
export interface OptionTracking {
  kind: string;
  options: OptionLike[];
}
export interface ReadingCell {
  value: string;
  long?: string;
}

const things = (options: readonly OptionLike[]): NamedThing[] => options.map((o) => ({ id: o.id, name: o.label, was: o.was }));

/** Each option's id, stored or made from its words. */
export const optionIds = (options: readonly OptionLike[]): string[] => idsOf(OPTION_PREFIX, things(options));

export const stampOf = (id: string, label: string): string => JSON.stringify({ opt: id, as: label });

/** The option id a cell carries; "" with none, or one that was made for
 *  other words than the cell's. */
export function stampedId(c: ReadingCell): string {
  if (!c.long || !c.long.startsWith("{")) return "";
  try {
    const o = JSON.parse(c.long) as Record<string, unknown>;
    return typeof o.opt === "string" && o.as === c.value ? o.opt : "";
  } catch {
    return "";
  }
}

/** Which option a stored reading is; -1 = none of them. */
export function optionAt(options: readonly OptionLike[], c: ReadingCell): number {
  return findNamed(OPTION_PREFIX, things(options), { id: stampedId(c), name: c.value });
}

/** An option as a reading is written: its words and its stamp. A word
 *  that is no option is written as it is, with no stamp. */
export function readingOf(t: OptionTracking | null | undefined, label: string): { value: string; long?: string } {
  if (!t || t.kind !== "picklist") return { value: label };
  const at = t.options.findIndex((o) => nameKey(o.label) === nameKey(label));
  return at < 0 ? { value: label } : { value: t.options[at].label, long: stampOf(optionIds(t.options)[at], t.options[at].label) };
}

/** The cells with each reading in its option's words of today. What is
 *  none of the options, a plan row and a metric that is no picklist come
 *  back as they are; asked twice, the answer is the same. */
export function wordedCells<C extends ReadingCell>(t: OptionTracking | null | undefined, cells: C[]): C[] {
  if (!t || t.kind !== "picklist" || t.options.length === 0) return cells;
  const ids = optionIds(t.options);
  return cells.map((c) => {
    if (c.value === "") return c;
    const at = optionAt(t.options, c);
    if (at < 0) return c;
    const label = t.options[at].label;
    return { ...c, value: label, long: stampOf(ids[at], label) };
  });
}

/** The words among a metric's readings that are none of its options,
 *  with how many readings each has: most first. A number is not a word
 *  (a metric that was once a value keeps its old numbers stored). */
export function lostWords(options: readonly OptionLike[], cells: ReadingCell[]): { word: string; count: number }[] {
  const out = new Map<string, { word: string; count: number }>();
  for (const c of cells) {
    const word = c.value.trim();
    if (word === "" || Number.isFinite(Number(word)) || optionAt(options, c) >= 0) continue;
    const had = out.get(nameKey(word));
    if (had) had.count++;
    else out.set(nameKey(word), { word, count: 1 });
  }
  return [...out.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

/** Those words, said. */
export const lostReadingsSay = (l: { word: string; count: number }): string =>
  `${l.count === 1 ? "1 past reading says" : `${l.count} past readings say`} \u201C${l.word}\u201D, which is no longer an option.`;

/** …and once answered. */
export const foundReadingsSay = (l: { word: string; count: number }, now: string): string =>
  `${l.count === 1 ? "1 past reading that said" : `${l.count} past readings that said`} \u201C${l.word}\u201D will read \u201C${now}\u201D.`;

/** How many readings each option has, in the list's order. */
export function readingsPerOption(options: readonly OptionLike[], cells: ReadingCell[]): number[] {
  const out = options.map(() => 0);
  for (const c of cells) {
    const at = c.value === "" ? -1 : optionAt(options, c);
    if (at >= 0) out[at]++;
  }
  return out;
}

/** "It's now…": the option was once called this word. */
export function takesWord<O extends OptionLike>(o: O, word: string): O {
  return { ...o, was: wasAfter(o.was, word, o.label) };
}

/** The options as saved, each with its id and the words it had before.
 *  `before`: the options as they were stored; `mint` makes the id of one
 *  that is new. An edited option that carries no id is new. */
export function optionsWithIdentity<O extends OptionLike>(edited: O[], before: readonly OptionLike[], mint: () => string): O[] {
  const ids = optionIds(before);
  return edited.map((o) => {
    const { was: _was, ...rest } = o;
    void _was;
    const at = o.id ? ids.indexOf(o.id) : -1;
    const was = at >= 0 ? wasAfter([...(before[at].was ?? []), ...(o.was ?? [])], before[at].label, o.label) : wasAfter(o.was, "", o.label);
    return { ...(rest as O), id: o.id || mint(), ...(was.length > 0 ? { was } : {}) };
  });
}
