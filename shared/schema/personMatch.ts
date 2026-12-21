// Does what was typed find this person? ONE rule, for every people
// picker in the app and in the cards (2026-12-22, Ben: "you have to be
// excessively careful about first name and last name entry … I often
// have to type the suspect email"). Until now each picker carried its
// own copy of `who.toLowerCase().includes(q)`: the text had to appear
// in the name as one unbroken run, so "ben ob", "obrien" and
// "obrien ben" all missed "O'Brien, Ben (RTA)", and only three pickers
// looked at the email at all.
//
// The rule: each word typed must START a word of the name or of the
// email's own part. Order, case, commas, dots, brackets, apostrophes
// and accents do not matter. A word used for one typed word is not
// used for another. Nothing that the old rule found is lost: a plain
// run of characters inside the name or the email still matches, last.
//
// Pure, and UI-free: the cards, the app's screens and the directory
// search (store/people.ts) all read it. Never write a second copy.

/** How well a person matches: 3 = by the name's words, 2 = with the
 *  email's help, 1 = only as a run of characters (the old rule),
 *  0 = not at all. */
export type PersonTier = 0 | 1 | 2 | 3;

const APOSTROPHES = /['’‘`´ʼ]/g;

/** Lower case, accents off, every apostrophe one character. */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(APOSTROPHES, "'");
}

/** The words typed: "Ben.Ob", "o'brien, ben" → ["ben","ob"], ["obrien","ben"]. */
export function typedWords(q: string): string[] {
  return fold(q)
    .replace(/'/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== "")
    .slice(0, 8);
}

interface Slot {
  text: string;
  /** What it uses up: a whole word uses every part of itself. */
  atoms: string[];
  email: boolean;
}

function slotsOf(text: string, tag: string, email: boolean): Slot[] {
  const out: Slot[] = [];
  const words = fold(text)
    .split(/[^\p{L}\p{N}']+/u)
    .filter((w) => w.replace(/'/g, "") !== "");
  words.forEach((w, i) => {
    const parts = w.split("'").filter((x) => x !== "");
    if (parts.length <= 1) {
      out.push({ text: parts[0] ?? "", atoms: [`${tag}${i}`], email });
      return;
    }
    // "o'brien" is found as "obrien" and as "o" + "brien"
    const atoms = parts.map((_, k) => `${tag}${i}:${k}`);
    out.push({ text: parts.join(""), atoms, email });
    parts.forEach((part, k) => out.push({ text: part, atoms: [atoms[k]], email }));
  });
  return out;
}

/** Give every typed word a slot it starts, no slot's part used twice. */
function assign(words: string[], slots: Slot[], at = 0, used: Set<string> = new Set()): boolean {
  if (at === words.length) return true;
  const w = words[at];
  for (const s of slots) {
    if (!s.text.startsWith(w) || s.atoms.some((a) => used.has(a))) continue;
    for (const a of s.atoms) used.add(a);
    if (assign(words, slots, at + 1, used)) return true;
    for (const a of s.atoms) used.delete(a);
  }
  return false;
}

/** The email's own part, before the "@". */
const localPart = (email: string): string => email.split("@")[0] ?? "";

export function personTier(q: string, name: string, email = ""): PersonTier {
  const typed = q.trim();
  if (typed === "") return 3;
  const mail = email.trim().toLowerCase();
  let wordsFrom = typed;
  if (typed.includes("@")) {
    // an address being typed: it must be THIS person's, where one is known
    if (mail !== "") return mail.startsWith(typed.toLowerCase()) ? 3 : 0;
    wordsFrom = localPart(typed);
  }
  const words = typedWords(wordsFrom);
  if (words.length > 0) {
    const nameSlots = slotsOf(name, "n", false);
    if (assign(words, nameSlots)) return 3;
    if (mail !== "" && assign(words, [...nameSlots, ...slotsOf(localPart(mail), "e", true)])) return 2;
  }
  // the old rule, kept so nothing found before is lost
  const run = typed.toLowerCase();
  if (name.toLowerCase().includes(run) || (mail !== "" && mail.includes(run))) return 1;
  return 0;
}

export function personMatches(q: string, name: string, email = ""): boolean {
  return personTier(q, name, email) > 0;
}

/** An id that is an address can stand in for one (a card's people
 *  carry no email of their own). */
export const emailLike = (id: string | undefined): string => (id !== undefined && id.includes("@") ? id : "");

/** The people `q` finds, the better matches first and otherwise in the
 *  order given (a caller's order means something: the people nearest
 *  the work come first). */
export function findPeople<T>(q: string, list: readonly T[], nameOf: (x: T) => string, emailOf: (x: T) => string = () => ""): T[] {
  if (q.trim() === "") return [...list];
  const tiers: [T[], T[], T[]] = [[], [], []];
  for (const x of list) {
    const t = personTier(q, nameOf(x), emailOf(x));
    if (t > 0) tiers[3 - t].push(x);
  }
  return [...tiers[0], ...tiers[1], ...tiers[2]];
}

// ---- the directory -----------------------------------------------------------
// Microsoft's "Search for users" takes ONE term and its matching is its
// own. Measured by Ben in the app, 2026-12-22: "ben ob", "ob ben" and
// "o brien b" find nobody; "ben.ob", "ben.obrien" and "obrien" do. So
// several words are asked for more than once, and what comes back for
// a looser term is kept only if it passes the rule above.

export interface DirectoryAsk {
  term: string;
  top: number;
  /** "all": trust the directory, as before. "matching": keep a hit
   *  only if `personMatches` the whole of what was typed. */
  keep: "all" | "matching";
}

/** What to ask the directory for `q`: one ask for a single word or an
 *  address (as before), up to three for several words. */
export function directoryAsks(q: string): DirectoryAsk[] {
  const typed = q.trim();
  if (typed === "") return [];
  const asks: DirectoryAsk[] = [{ term: typed, top: 15, keep: "all" }];
  const add = (term: string, top: number, keep: DirectoryAsk["keep"]) => {
    if (term !== "" && !asks.some((a) => a.term.toLowerCase() === term.toLowerCase())) asks.push({ term, top, keep });
  };
  if (typed.includes("@")) return asks;
  if (!/[\s,]/.test(typed)) {
    // one word: also without its apostrophe ("o'brien" → "obrien")
    const plain = typed.replace(APOSTROPHES, "");
    if (plain !== typed) add(plain, 15, "all");
    return asks;
  }
  const words = typedWords(typed);
  if (words.length < 2) return asks;
  // as an address would have it: "ben ob" → "ben.ob"
  add(words.join("."), 25, "matching");
  // …and the longest word by itself (the later one on a tie)
  let longest = "";
  for (const w of words) if (w.length >= longest.length) longest = w;
  if (longest.length >= 3) add(longest, 25, "matching");
  return asks;
}

/** One list from the answers, in the order asked, nobody twice. */
export function mergeDirectoryHits<T>(q: string, asks: DirectoryAsk[], answers: T[][], idOf: (x: T) => string, nameOf: (x: T) => string, mailOf: (x: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  asks.forEach((ask, i) => {
    for (const hit of answers[i] ?? []) {
      const id = idOf(hit);
      if (id === "" || seen.has(id)) continue;
      if (ask.keep === "matching" && !personMatches(q, nameOf(hit), mailOf(hit))) continue;
      seen.add(id);
      out.push(hit);
    }
  });
  return out;
}

// ---- a person as the app and the cards hold one --------------------------------

/** A person with a name, and an email or an id that may be one. */
export interface Matchable {
  who: string;
  whoId?: string;
  email?: string;
}

const mailOf = (p: Matchable): string => (p.email !== undefined && p.email !== "" ? p.email : emailLike(p.whoId));

/** Does `q` find this person? What every picker asks. */
export function matchesWho(q: string, p: Matchable): boolean {
  return personMatches(q, p.who, mailOf(p));
}

/** The people `q` finds, better matches first (`findPeople`). */
export function findWho<T extends Matchable>(q: string, list: readonly T[]): T[] {
  return findPeople(q, list, (p) => p.who, mailOf);
}
