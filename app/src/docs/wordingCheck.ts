// Did the words survive? (Ben, 2026-12-30, moving documents to new
// templates.) LeanBoard's own comparison of the approved document with
// the converted one, from the two files, whatever the converter says of
// its own work. Pure.
//
// A new template moves sections and redraws headings, so ORDER is not a
// difference (it is counted); a paragraph that is gone, one that is new
// and one that reads differently are. Headers and footers are not
// compared: the template replaces them.

export interface DocWords {
  paragraphs: string[];
  tables: number;
  pictures: number;
  /** Unaccepted tracked changes are in the file. */
  tracked: boolean;
}

export interface WordDiff {
  missing: string[];
  added: string[];
  changed: { from: string; to: string }[];
  /** How many there were before the lists were cut for storing. */
  counts: { missing: number; added: number; changed: number };
  /** Paragraphs that are there, in another order. */
  moved: number;
  tables: [number, number];
  pictures: [number, number];
  tracked: boolean;
}

/** Quotes, dashes and spaces a converter may retype are the same word. */
export const plainText = (s: string): string =>
  s
    .replace(/[\u2018\u2019\u201a\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "")
    .replace(/[\s\u00a0]+/g, " ")
    .trim();

/** A fingerprint of what a file says: equal words, equal hash. */
export function wordsHash(w: DocWords): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const s = `${w.tables}|${w.pictures}|${w.paragraphs.map(plainText).join("\n")}`;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `${s.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

/** The paragraphs of `a` that `b` does not hold as often. */
function notIn(a: string[], b: string[]): string[] {
  const left = new Map<string, number>();
  for (const p of b) left.set(p, (left.get(p) ?? 0) + 1);
  return a.filter((p) => {
    const n = left.get(p) ?? 0;
    if (n > 0) left.set(p, n - 1);
    return n === 0;
  });
}

/** What is left over on each side, less the paragraphs that were only
 *  split or joined: their text stands in what is left over on the other.
 *  Where nothing would be left but the two sides are not equally long,
 *  something was lost or doubled in it, and all of it is shown. */
function leftOver(a: string[], b: string[]): { gone: string[]; fresh: string[] } {
  const gone = notIn(a, b);
  const fresh = notIn(b, a);
  const run = (list: string[]) => ` ${list.join(" ")} `;
  const inOther = (list: string[], other: string) => list.filter((p) => !other.includes(` ${p} `));
  const rest = { gone: inOther(gone, run(fresh)), fresh: inOther(fresh, run(gone)) };
  return rest.gone.length + rest.fresh.length === 0 && run(gone).length !== run(fresh).length ? { gone, fresh } : rest;
}

/** How alike two paragraphs are by their words, 0 to 1. */
export function likeness(a: string, b: string): number {
  const wa = a.toLowerCase().split(" ");
  const wb = b.toLowerCase().split(" ");
  const left = new Map<string, number>();
  for (const w of wb) left.set(w, (left.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of wa) {
    const n = left.get(w) ?? 0;
    if (n > 0) {
      hit++;
      left.set(w, n - 1);
    }
  }
  return (2 * hit) / (wa.length + wb.length);
}

/** Paragraphs that kept their text but not their place: all of them less
 *  the longest run still in order. */
function movedCount(a: string[], b: string[]): number {
  const once = (list: string[]) => {
    const n = new Map<string, number>();
    for (const p of list) n.set(p, (n.get(p) ?? 0) + 1);
    return n;
  };
  const inA = once(a);
  const inB = once(b);
  const at = new Map(b.map((p, i) => [p, i]));
  const seq = a.filter((p) => inA.get(p) === 1 && inB.get(p) === 1).map((p) => at.get(p) as number);
  const tails: number[] = [];
  for (const x of seq) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return seq.length - tails.length;
}

const LIKE = 0.6;
const PAIRS = 400;
const KEEP = 150;
const KEEP_CHARS = 400;

export function compareWords(before: DocWords, after: DocWords): WordDiff {
  const a = before.paragraphs.map(plainText).filter((p) => p !== "");
  const b = after.paragraphs.map(plainText).filter((p) => p !== "");
  const { gone, fresh } = leftOver(a, b);
  const changed: { from: string; to: string }[] = [];
  const missing: string[] = [];
  const spare = new Set(fresh.keys());
  for (const [i, p] of gone.entries()) {
    let best = -1;
    let top = LIKE;
    if (i < PAIRS)
      for (const k of spare) {
        const l = likeness(p, fresh[k]);
        if (l >= top) [best, top] = [k, l];
      }
    if (best < 0) missing.push(p);
    else {
      spare.delete(best);
      changed.push({ from: p, to: fresh[best] });
    }
  }
  const added = fresh.filter((_, k) => spare.has(k));
  const cut = (s: string) => (s.length > KEEP_CHARS ? `${s.slice(0, KEEP_CHARS - 1)}…` : s);
  return {
    missing: missing.slice(0, KEEP).map(cut),
    added: added.slice(0, KEEP).map(cut),
    changed: changed.slice(0, KEEP).map((c) => ({ from: cut(c.from), to: cut(c.to) })),
    counts: { missing: missing.length, added: added.length, changed: changed.length },
    moved: movedCount(a, b),
    tables: [before.tables, after.tables],
    pictures: [before.pictures, after.pictures],
    tracked: after.tracked,
  };
}

/** The document's own words, table and picture counts and all. */
export const saysTheSame = (d: WordDiff): boolean =>
  d.counts.missing + d.counts.added + d.counts.changed === 0 && d.tables[0] === d.tables[1] && d.pictures[0] === d.pictures[1] && !d.tracked;

/** The comparison in a line: "2 paragraphs missing, 1 changed". */
export function diffWords(d: WordDiff): string {
  const parts: string[] = [];
  const say = (n: number, w: string) => {
    if (n > 0) parts.push(`${n} ${n === 1 ? "paragraph" : "paragraphs"} ${w}`);
  };
  say(d.counts.missing, "missing");
  say(d.counts.changed, "changed");
  say(d.counts.added, "added");
  if (d.tables[0] !== d.tables[1]) parts.push(`tables ${d.tables[0]} → ${d.tables[1]}`);
  if (d.pictures[0] !== d.pictures[1]) parts.push(`pictures ${d.pictures[0]} → ${d.pictures[1]}`);
  if (d.tracked) parts.push("tracked changes left in the file");
  return parts.length === 0 ? "The wording is the same" : parts.join(", ").replace(/^./, (c) => c.toUpperCase());
}
