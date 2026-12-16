import { describe, expect, it } from "vitest";
import { parseHelpMarkdown, helpRev, styleFaults, styleReport, isInstruction, sentencesOf, LIMITS } from "../../../tools/help-parse.mjs";

// Help callouts (docs/help-callouts-plan-2026-12-17.md): reading the
// words file, and the writing standard the build measures.

const FILE = `# Help — Priorities
prefix: pri

Words about the file, which are not a callout.

## pri.matrix — The Priorities matrix
covers: priorities/prioritiesScreen.ts

### pri.matrix.year — The year
This is the year on screen.
Press it to choose another year.

### pri.matrix.tile — A priority
Each tile is one priority. Press it to open it.

### pri.matrix.tile.edge — The coloured edge
at: left
The edge shows how the priority is going.
`;

describe("the words file", () => {
  const parsed = parseHelpMarkdown(FILE, "docs/help/priorities.md");
  it("reads surfaces and their callouts, in the order written", () => {
    expect(parsed.errors).toEqual([]);
    expect(parsed.prefix).toBe("pri");
    expect(parsed.surfaces.map((s) => s.id)).toEqual(["pri.matrix"]);
    expect(parsed.surfaces[0]!.title).toBe("The Priorities matrix");
    expect(parsed.surfaces[0]!.covers).toEqual(["priorities/prioritiesScreen.ts"]);
    expect(parsed.surfaces[0]!.callouts.map((c) => c.id)).toEqual(["pri.matrix.year", "pri.matrix.tile", "pri.matrix.tile.edge"]);
  });
  it("joins a callout's lines into its words, and keeps where its marker sits", () => {
    const [year, , edge] = parsed.surfaces[0]!.callouts;
    expect(year!.text).toBe("This is the year on screen. Press it to choose another year.");
    expect(year!.at).toBe("");
    expect(edge!.at).toBe("left");
    expect(edge!.text).toBe("The edge shows how the priority is going.");
  });
  it("refuses a name written twice, a name outside its surface or prefix, and a callout with no words", () => {
    const bad = parseHelpMarkdown(`# H\nprefix: pri\n\n## pri.matrix — M\n\n### pri.matrix.year — A\nWords.\n\n### pri.matrix.year — B\nWords.\n\n### pri.popup.x — C\nWords.\n\n### imp.matrix.y — D\nWords.\n\n### pri.matrix.empty — E\n`);
    expect(bad.errors.some((e) => /pri\.matrix\.year is written twice/.test(e))).toBe(true);
    expect(bad.errors.some((e) => /pri\.popup\.x is not under its surface/.test(e))).toBe(true);
    expect(bad.errors.some((e) => /imp\.matrix\.y does not begin with this file's prefix/.test(e))).toBe(true);
    expect(bad.errors.some((e) => /pri\.matrix\.empty has no words/.test(e))).toBe(true);
  });
  it("refuses a file with no prefix, a surface with no callouts and an edge that is not one", () => {
    expect(parseHelpMarkdown("# H\n\n## pri.matrix — M\n\n### pri.matrix.a — A\nWords.\n").errors.some((e) => /names no prefix/.test(e))).toBe(true);
    expect(parseHelpMarkdown("# H\nprefix: pri\n\n## pri.matrix — M\n").errors.some((e) => /pri\.matrix has no callouts/.test(e))).toBe(true);
    expect(parseHelpMarkdown("# H\nprefix: pri\n\n## pri.matrix — M\n\n### pri.matrix.a — A\nat: middle\nWords.\n").errors.some((e) => /“at” is one of/.test(e))).toBe(true);
  });
  it("marks a surface so a change to its callouts shows: reworded, added, reordered", () => {
    const s = parsed.surfaces[0]!;
    const rev = helpRev(s);
    expect(rev).toMatch(/^[0-9a-f]{8}$/);
    expect(helpRev({ ...s })).toBe(rev);
    expect(helpRev({ ...s, callouts: s.callouts.slice(0, 2) })).not.toBe(rev);
    expect(helpRev({ ...s, callouts: [s.callouts[1]!, s.callouts[0]!, s.callouts[2]!] })).not.toBe(rev);
    expect(helpRev({ ...s, callouts: s.callouts.map((c, i) => (i === 0 ? { ...c, text: c.text + " Now." } : c)) })).not.toBe(rev);
  });
});

describe("the writing standard", () => {
  const c = (text: string, title = "A thing") => ({ title, text });
  const rules = (text: string, title?: string) => styleFaults(c(text, title)).map((f) => f.rule);
  it("passes a short description and a short instruction", () => {
    expect(rules("Each tile is one priority. Press it to open it.")).toEqual([]);
  });
  it("knows an instruction by the word it opens with", () => {
    expect(isInstruction("Press it to open it.")).toBe(true);
    expect(isInstruction("Each tile is one priority.")).toBe(false);
    expect(sentencesOf("One. Two! Three?")).toEqual(["One.", "Two!", "Three?"]);
  });
  it("holds an instruction to 20 words and a description to 25", () => {
    const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
    expect(rules(`Press ${words(19)}.`)).toEqual([]);
    expect(rules(`Press ${words(20)}.`)).toEqual(["an instruction of 20 words at most"]);
    expect(rules(`This ${words(24)}.`)).toEqual([]);
    expect(rules(`This ${words(25)}.`)).toEqual(["a description of 25 words at most"]);
  });
  it("wants one instruction to a sentence", () => {
    expect(rules("Press the tile, then choose a tab.")).toEqual(["one instruction to a sentence"]);
    expect(rules("Press one to go up, or the last one to switch.")).toEqual([]);
  });
  it("wants the active voice", () => {
    expect(rules("The status is set by the app.")).toEqual(["the active voice"]);
    expect(rules("The priorities are shown here.")).toEqual(["the active voice"]);
    expect(rules("Priorities sent to this organisation wait here.")).toEqual([]);
  });
  it("wants a title of four words at most, counting {label} as one", () => {
    expect(rules("Words.", "One two three four")).toEqual([]);
    expect(rules("Words.", "One two three four five")).toEqual(["a title of four words at most"]);
    expect(rules("Words.", "{label}")).toEqual([]);
  });
  it("is FIRM on two sentences and on the app's own word for a thing", () => {
    const three = styleFaults(c("One. Two. Three."));
    expect(three).toEqual([{ rule: "two sentences at most", firm: true, detail: "3 sentences" }]);
    const goal = styleFaults(c("Each tile is one goal. Click it."));
    expect(goal.every((f) => f.firm)).toBe(true);
    expect(goal.map((f) => f.detail)).toEqual(["“goal” — the app's word is “priority”", "“click” — the app's word is “press”"]);
  });
  it("gives the figure: the share of callouts that break nothing", () => {
    const surfaces = [
      {
        id: "pri.matrix",
        title: "M",
        covers: [],
        callouts: [
          { id: "pri.matrix.a", title: "A", text: "Each tile is one priority.", at: "" },
          { id: "pri.matrix.b", title: "B", text: "The priorities are shown here.", at: "" },
          { id: "pri.matrix.c", title: "C", text: "Press it to open it.", at: "" },
          { id: "pri.matrix.d", title: "D", text: "Press it to open it.", at: "" },
        ],
      },
    ];
    const r = styleReport(surfaces);
    expect(r.total).toBe(4);
    expect(r.passing).toBe(3);
    expect(r.share).toBe(0.75);
    expect(r.share < LIMITS.share).toBe(true);
    expect(r.faults.map((f) => f.id)).toEqual(["pri.matrix.b"]);
  });
});
