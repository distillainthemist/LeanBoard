import { describe, expect, it } from "vitest";
import { seenRecord } from "../help/dot";
import { NO_OWN, countSeen, headingIsOwnLabel, helpOwnJson, isStale, linkFor, mergeOwn, ownFromBoxes, parseHelpOwn, parseSeen, shippedMark, surfaceWithOwn, validLink, withOwn, type HelpOwn } from "../help/overrides";

// Help callouts, stage 3 (docs/help-callouts-plan-2026-12-17.md): the
// app's own words over the shipped ones, its links, and the count of use.

const pillar = { id: "pri.matrix.pillar", title: "A pillar", text: "Each pillar has one header. Press it to show only that pillar." };
const add = { id: "pri.matrix.add", title: "{label}", text: "Press this to add a priority to this organisation." };

describe("the app's own words", () => {
  const own: HelpOwn = { words: { "pri.matrix.pillar": { title: "A theme", text: "Each theme has one header.", was: shippedMark(pillar) } }, links: {} };
  it("replace the shipped heading and sentences where they are given", () => {
    expect(withOwn(pillar, own)).toEqual({ id: "pri.matrix.pillar", title: "A theme", text: "Each theme has one header." });
  });
  it("leave a callout with none as it was shipped", () => {
    expect(withOwn(add, own)).toBe(add);
    expect(withOwn(pillar, NO_OWN)).toBe(pillar);
  });
  it("may give only a heading, or only the sentences", () => {
    expect(withOwn(pillar, { words: { [pillar.id]: { title: "A theme", was: "" } }, links: {} }).text).toBe(pillar.text);
    expect(withOwn(pillar, { words: { [pillar.id]: { text: "Ours.", was: "" } }, links: {} }).title).toBe("A pillar");
  });
  it("never replace a heading that is the control's own label", () => {
    expect(headingIsOwnLabel(add)).toBe(true);
    const o = withOwn(add, { words: { [add.id]: { title: "New priority", text: "Ours.", was: "" } }, links: {} });
    expect(o.title).toBe("{label}");
    expect(o.text).toBe("Ours.");
  });
  it("are applied to every callout of a surface", () => {
    const s = surfaceWithOwn({ id: "pri.matrix", title: "The Priorities matrix", rev: "r", callouts: [pillar, add] }, own);
    expect(s.callouts.map((c) => c.title)).toEqual(["A theme", "{label}"]);
    expect(s.rev).toBe("r");
  });
});

describe("an override written over words that have since changed", () => {
  const o = { text: "Ours.", was: shippedMark(pillar) };
  it("is not stale while the shipped words stand", () => {
    expect(isStale(o, pillar)).toBe(false);
  });
  it("is stale once the shipped heading or sentences are corrected", () => {
    expect(isStale(o, { ...pillar, text: pillar.text + " Press it again to show them all." })).toBe(true);
    expect(isStale(o, { ...pillar, title: "A strategic pillar" })).toBe(true);
  });
  it("is never called stale where there is none, or where the mark is missing", () => {
    expect(isStale(undefined, pillar)).toBe(false);
    expect(isStale({ text: "Ours.", was: "" }, pillar)).toBe(false);
  });
});

describe("what the editor's two boxes save", () => {
  it("nothing when both are empty, or say what is shipped", () => {
    expect(ownFromBoxes(pillar, "", "")).toBeNull();
    expect(ownFromBoxes(pillar, "A pillar", pillar.text)).toBeNull();
    expect(ownFromBoxes(pillar, "  ", "  ")).toBeNull();
  });
  it("only the part that differs, marked with today's shipped words", () => {
    expect(ownFromBoxes(pillar, "A theme", "")).toEqual({ title: "A theme", was: shippedMark(pillar) });
    expect(ownFromBoxes(pillar, "", "Ours.")).toEqual({ text: "Ours.", was: shippedMark(pillar) });
  });
  it("never a heading for a control's own label", () => {
    expect(ownFromBoxes(add, "New priority", "")).toBeNull();
    expect(ownFromBoxes(add, "New priority", "Ours.")).toEqual({ text: "Ours.", was: shippedMark(add) });
  });
  it("keeps the mark of an override that was not touched, so it can still be told the shipped words moved", () => {
    const had = { text: "Ours.", was: "0ld0ld00" };
    expect(ownFromBoxes(pillar, "", "Ours.", had)).toEqual(had);
    // touched: it is now written over today's shipped words
    expect(ownFromBoxes(pillar, "", "Ours, again.", had)!.was).toBe(shippedMark(pillar));
  });
});

describe("the links", () => {
  it("are web addresses that start with https, and nothing else", () => {
    expect(validLink("https://contoso.sharepoint.com/sites/training/help.aspx")).toBe(true);
    expect(validLink("http://example.com")).toBe(false);
    expect(validLink("javascript:alert(1)")).toBe(false);
    expect(validLink("contoso.sharepoint.com")).toBe(false);
    expect(validLink("https://")).toBe(false);
    expect(validLink("https://a b")).toBe(false);
  });
  it("are the screen's own, else the one for every screen, else none", () => {
    const own: HelpOwn = { words: {}, links: { "": "https://x.example/all", "pri.matrix": "https://x.example/matrix" } };
    expect(linkFor("pri.matrix", own)).toBe("https://x.example/matrix");
    expect(linkFor("imp.list", own)).toBe("https://x.example/all");
    expect(linkFor("imp.list", NO_OWN)).toBe("");
  });
  it("never offer one that is not https, falling back past it", () => {
    expect(linkFor("pri.matrix", { words: {}, links: { "": "https://x.example/all", "pri.matrix": "http://x.example/m" } })).toBe("https://x.example/all");
    expect(linkFor("pri.matrix", { words: {}, links: { "": "ftp://x" } })).toBe("");
  });
});

describe("what is kept", () => {
  it("round-trips", () => {
    const own: HelpOwn = { words: { a: { title: "T", text: "X.", was: "12345678" } }, links: { "": "https://x.example" } };
    expect(parseHelpOwn(helpOwnJson(own))).toEqual(own);
  });
  it("forgives anything malformed, and drops an override with no words", () => {
    expect(parseHelpOwn("")).toEqual({ words: {}, links: {} });
    expect(parseHelpOwn("not json")).toEqual({ words: {}, links: {} });
    expect(parseHelpOwn("[1,2]")).toEqual({ words: {}, links: {} });
    expect(parseHelpOwn(JSON.stringify({ words: { a: { title: " ", text: "", was: "x" }, b: 5, c: { text: "Ours." } }, links: { "": " ", p: 3 } }))).toEqual({ words: { c: { text: "Ours.", was: "" } }, links: {} });
  });
});

describe("two super admins saving", () => {
  const base: HelpOwn = { words: { a: { text: "A1", was: "m" } }, links: { "": "https://x.example/1" } };
  it("each keep what they changed: only the changes are laid onto what is kept now", () => {
    // I loaded `base` and changed b; meanwhile someone else changed a and a link
    const mine: HelpOwn = { words: { a: { text: "A1", was: "m" }, b: { text: "B-mine", was: "m" } }, links: { "": "https://x.example/1" } };
    const fresh: HelpOwn = { words: { a: { text: "A-theirs", was: "m" } }, links: { "": "https://x.example/1", "pri.matrix": "https://x.example/theirs" } };
    expect(mergeOwn(fresh, base, mine)).toEqual({ words: { a: { text: "A-theirs", was: "m" }, b: { text: "B-mine", was: "m" } }, links: { "": "https://x.example/1", "pri.matrix": "https://x.example/theirs" } });
  });
  it("a cleared override and a cleared link are changes too", () => {
    const mine: HelpOwn = { words: {}, links: {} };
    expect(mergeOwn(base, base, mine)).toEqual({ words: {}, links: {} });
  });
  it("the same callout changed by both: the later save wins that one", () => {
    const mine: HelpOwn = { words: { a: { text: "A-mine", was: "m" } }, links: base.links };
    const fresh: HelpOwn = { words: { a: { text: "A-theirs", was: "m" } }, links: base.links };
    expect(mergeOwn(fresh, base, mine).words.a!.text).toBe("A-mine");
  });
});

describe("the count of use", () => {
  it("counts a person once a screen, and names nobody", () => {
    const records: Record<string, string>[] = [{ "pri.matrix": "aa:26", "pri.popup": "bb:99" }, { "pri.matrix": "aa:20" }, {}, { "imp.list": "cc:21" }];
    expect(countSeen(records, ["pri.matrix", "pri.popup", "imp.list", "imp.board"])).toEqual({ "pri.matrix": 2, "pri.popup": 1, "imp.list": 1, "imp.board": 0 });
  });
  it("a record kept the old way, inside the shared preferences, is still read; the column wins", () => {
    const prefs = JSON.stringify({ lastTab: "x", help: { seen: { "pri.matrix": "old:20", "pri.add": "dd:9" } } });
    expect(seenRecord(prefs, "")).toEqual({ "pri.matrix": "old:20", "pri.add": "dd:9" });
    expect(seenRecord(prefs, '{"pri.matrix":"new:26"}')).toEqual({ "pri.matrix": "new:26", "pri.add": "dd:9" });
    expect(seenRecord("", "")).toEqual({});
    expect(seenRecord("{", "[")).toEqual({});
  });
  it("reads a person's record, forgiving anything malformed", () => {
    expect(parseSeen('{"pri.matrix":"aa:26","x":5,"y":""}')).toEqual({ "pri.matrix": "aa:26" });
    expect(parseSeen("")).toEqual({});
    expect(parseSeen("nope")).toEqual({});
  });
});
