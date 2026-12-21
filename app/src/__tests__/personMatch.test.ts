// The one rule by which typed text finds a person (2026-12-22), and
// what the directory is asked. Ben's own examples are the first cases.
import { describe, expect, it } from "vitest";
import { directoryAsks, emailLike, findPeople, mergeDirectoryHits, personMatches, personTier, typedWords } from "../../../shared/schema/personMatch";

const BEN = "O'Brien, Ben (RTA)";
const MAIL = "ben.obrien@example.com";

describe("a person is found by the words of their name", () => {
  it("finds Ben's own examples, which the old rule missed", () => {
    for (const q of ["ben ob", "ob ben", "obrien", "o brien b", "Ben O'Brien", "o'brien ben", "OBRIEN, BEN", "ben  obrien "]) {
      expect(personMatches(q, BEN), q).toBe(true);
    }
  });
  it("still finds the name as it is written", () => {
    expect(personTier("o'brien, b", BEN)).toBe(3);
    expect(personTier("O'Brien, Ben (RTA)", BEN)).toBe(3);
  });
  it("reads a name written first name first the same way", () => {
    for (const q of ["obrien john", "john ob", "o'b", "j o"]) expect(personMatches(q, "John O'Brien"), q).toBe(true);
  });
  it("takes a curly apostrophe, an accent and a hyphen in its stride", () => {
    expect(personMatches("obrien", "O’Brien, Ben")).toBe(true);
    expect(personMatches("jose garcia", "García, José")).toBe(true);
    expect(personMatches("jones", "Smith-Jones, Ana")).toBe(true);
    expect(personMatches("smith jones ana", "Smith-Jones, Ana")).toBe(true);
  });
  it("does not use one word of the name for two typed words", () => {
    expect(personMatches("ben ben", BEN)).toBe(false);
    expect(personMatches("ben b", "Smith, Ben")).toBe(false);
    expect(personMatches("ben b", "Brown, Ben")).toBe(true);
    // "obrien" used whole leaves no "o" or "brien" over
    expect(personMatches("obrien brien", BEN)).toBe(false);
  });
  it("wants every typed word", () => {
    expect(personMatches("ben smith", BEN)).toBe(false);
    expect(personMatches("sue ob", BEN)).toBe(false);
  });
  it("matches everyone for nothing typed", () => {
    expect(personTier("", BEN)).toBe(3);
    expect(personTier("   ", BEN)).toBe(3);
  });
});

describe("…and by their email", () => {
  it("finds a person by the words of the address when the name does not say it", () => {
    expect(personTier("ben.ob", "Pechey Distilling Partnership", MAIL)).toBe(2);
    expect(personTier("obrien", "B. O. (contractor)", MAIL)).toBe(2);
  });
  it("ranks a match by name above one by email", () => {
    expect(personTier("ben.ob", BEN, MAIL)).toBe(3);
  });
  it("takes a typed address as THIS person's address or nobody's", () => {
    expect(personTier("ben.obrien@", BEN, MAIL)).toBe(3);
    expect(personTier("ben.obrien@example.com", BEN, MAIL)).toBe(3);
    expect(personTier("ben.obrien@other.org", BEN, MAIL)).toBe(0);
    // a card's person has no address: the words before the @ decide
    expect(personTier("ben.obrien@example.com", BEN)).toBe(3);
  });
  it("does not match on the address's domain", () => {
    expect(personMatches("example", "Smith, Ana", "ana.smith@example.com")).toBe(true); // the old rule: a run inside the address
    expect(personTier("example", "Smith, Ana", "ana.smith@example.com")).toBe(1);
  });
  it("reads an id that is an address as one", () => {
    expect(emailLike("ben.obrien@example.com")).toBe("ben.obrien@example.com");
    expect(emailLike("3f2a6c10-0000-4000-8000-000000000042")).toBe("");
    expect(emailLike(undefined)).toBe("");
  });
});

describe("nothing the old rule found is lost", () => {
  it("still finds a run of characters inside a name, last", () => {
    expect(personTier("rien", BEN)).toBe(1);
    expect(personTier("donald", "MacDonald, Flora")).toBe(1);
    expect(personTier("n, b", BEN)).toBe(1);
  });
  it("puts the better matches first and keeps the given order within each", () => {
    const people = [
      { who: "Rubens, Carla", email: "" },
      { who: "Smith, Ben", email: "" },
      { who: "Partnership", email: "ben.obrien@example.com" },
      { who: "Benson, Ali", email: "" },
      { who: "Vallance, Sue", email: "" },
    ];
    const got = findPeople("ben", people, (p) => p.who, (p) => p.email).map((p) => p.who);
    expect(got).toEqual(["Smith, Ben", "Benson, Ali", "Partnership", "Rubens, Carla"]);
    expect(findPeople("", people, (p) => p.who).length).toBe(5);
  });
});

describe("the words typed", () => {
  it("are split on anything that is not a letter or a digit, apostrophes dropped", () => {
    expect(typedWords("Ben.Ob")).toEqual(["ben", "ob"]);
    expect(typedWords(" O'Brien,  Ben (RTA) ")).toEqual(["obrien", "ben", "rta"]);
    expect(typedWords("")).toEqual([]);
  });
});

describe("what the directory is asked", () => {
  it("asks once for one word or an address, as before", () => {
    expect(directoryAsks("obrien")).toEqual([{ term: "obrien", top: 15, keep: "all" }]);
    expect(directoryAsks("ben.ob")).toEqual([{ term: "ben.ob", top: 15, keep: "all" }]);
    expect(directoryAsks("ben.obrien@example.com")).toEqual([{ term: "ben.obrien@example.com", top: 15, keep: "all" }]);
    expect(directoryAsks("  ")).toEqual([]);
  });
  it("asks for one word with an apostrophe without it as well", () => {
    expect(directoryAsks("o'brien").map((a) => a.term)).toEqual(["o'brien", "obrien"]);
  });
  it("asks three times for several words: as typed, as an address, and the longest word", () => {
    expect(directoryAsks("ben ob")).toEqual([
      { term: "ben ob", top: 15, keep: "all" },
      { term: "ben.ob", top: 25, keep: "matching" },
      { term: "ben", top: 25, keep: "matching" },
    ]);
    expect(directoryAsks("O'Brien, Ben").map((a) => a.term)).toEqual(["O'Brien, Ben", "obrien.ben", "obrien"]);
    // the later word on a tie; a word under three letters is not asked alone
    expect(directoryAsks("sue val").map((a) => a.term)).toEqual(["sue val", "sue.val", "val"]);
    expect(directoryAsks("jo li").map((a) => a.term)).toEqual(["jo li", "jo.li"]);
  });
  it("keeps a looser ask's hit only if it passes the rule, and nobody twice", () => {
    type H = { id: string; name: string; mail: string };
    const asks = directoryAsks("ben ob");
    const answers: H[][] = [
      [],
      [{ id: "1", name: "O'Brien, Ben (RTA)", mail: "ben.obrien@example.com" }],
      [
        { id: "2", name: "Smith, Ben", mail: "ben.smith@example.com" },
        { id: "1", name: "O'Brien, Ben (RTA)", mail: "ben.obrien@example.com" },
        { id: "3", name: "Obuya, Ben", mail: "" },
        { id: "", name: "Ben Ob", mail: "" },
      ],
    ];
    const got = mergeDirectoryHits("ben ob", asks, answers, (h) => h.id, (h) => h.name, (h) => h.mail);
    expect(got.map((h) => h.id)).toEqual(["1", "3"]);
  });
  it("trusts what the directory gives for the text as typed", () => {
    const asks = directoryAsks("ben ob");
    const got = mergeDirectoryHits("ben ob", asks, [[{ id: "9", name: "Somebody Else", mail: "" }], [], []], (h) => h.id, (h) => h.name, (h) => h.mail);
    expect(got.map((h) => h.id)).toEqual(["9"]);
  });
});

// The copies must not come back: a people picker asks the one rule.
describe("no picker carries its own copy of the old rule", () => {
  const sources = {
    ...import.meta.glob<string>("../**/*.ts", { eager: true, query: "?raw", import: "default" }),
    ...import.meta.glob<string>("../../../shared/**/*.ts", { eager: true, query: "?raw", import: "default" }),
    ...import.meta.glob<string>("../../../controls/**/*.ts", { eager: true, query: "?raw", import: "default" }),
  };
  it("in the app, the shared code or the cards", () => {
    const files = Object.entries(sources).filter(([f]) => !f.includes("__tests__") && !f.includes("/generated/") && !f.includes("node_modules"));
    // the glob found the code it is meant to guard
    expect(files.length).toBeGreaterThan(300);
    const old = /\.(who|displayName)\.toLowerCase\(\)\.(includes|startsWith)\(/;
    expect(files.filter(([, text]) => old.test(text)).map(([f]) => f)).toEqual([]);
  });
});
