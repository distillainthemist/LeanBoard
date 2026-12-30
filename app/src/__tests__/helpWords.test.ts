import { describe, expect, it } from "vitest";
import { parseHelpMarkdown, resolveHelp, helpRev, helpShape, styleFaults, styleReport, isInstruction, sentencesOf, LIMITS, type ParsedHelpCallout } from "../../../tools/help-parse.mjs";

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

/** The callouts a surface writes itself (no "use" lines). */
const own = (list: unknown[]): ParsedHelpCallout[] => list.filter((c): c is ParsedHelpCallout => typeof (c as ParsedHelpCallout).id === "string");

describe("the words file", () => {
  const parsed = parseHelpMarkdown(FILE, "docs/help/priorities.md");
  it("reads surfaces and their callouts, in the order written", () => {
    expect(parsed.errors).toEqual([]);
    expect(parsed.prefix).toBe("pri");
    expect(parsed.surfaces.map((s) => s.id)).toEqual(["pri.matrix"]);
    expect(parsed.surfaces[0]!.title).toBe("The Priorities matrix");
    expect(parsed.surfaces[0]!.covers).toEqual(["priorities/prioritiesScreen.ts"]);
    expect(own(parsed.surfaces[0]!.callouts).map((c) => c.id)).toEqual(["pri.matrix.year", "pri.matrix.tile", "pri.matrix.tile.edge"]);
  });
  it("joins a callout's lines into its words, and keeps where its marker sits", () => {
    const [year, , edge] = own(parsed.surfaces[0]!.callouts);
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
    const s = { ...parsed.surfaces[0]!, callouts: own(parsed.surfaces[0]!.callouts) };
    const rev = helpRev(s);
    expect(rev).toMatch(/^[0-9a-f]{8}$/);
    expect(helpRev({ ...s })).toBe(rev);
    expect(helpRev({ ...s, callouts: s.callouts.slice(0, 2) })).not.toBe(rev);
    expect(helpRev({ ...s, callouts: [s.callouts[1]!, s.callouts[0]!, s.callouts[2]!] })).not.toBe(rev);
    expect(helpRev({ ...s, callouts: s.callouts.map((c, i) => (i === 0 ? { ...c, text: c.text + " Now." } : c)) })).not.toBe(rev);
  });
});

describe("a surface's shape, for the dot", () => {
  const s = { callouts: [{ id: "pri.matrix.year" }, { id: "pri.matrix.tile" }, { id: "pri.matrix.tile.edge" }] };
  it("is which callouts it has and how many", () => {
    expect(helpShape(s)).toMatch(/^[0-9a-f]{8}:3$/);
  });
  it("does not change when callouts are reworded or reordered", () => {
    expect(helpShape({ callouts: [s.callouts[2]!, s.callouts[0]!, s.callouts[1]!] })).toBe(helpShape(s));
  });
  it("changes when one is added, removed or renamed", () => {
    const added = helpShape({ callouts: [...s.callouts, { id: "pri.matrix.new" }] });
    expect(added).not.toBe(helpShape(s));
    expect(added.endsWith(":4")).toBe(true);
    expect(helpShape({ callouts: s.callouts.slice(0, 2) }).endsWith(":2")).toBe(true);
    expect(helpShape({ callouts: [s.callouts[0]!, s.callouts[1]!, { id: "pri.matrix.tile.rim" }] })).not.toBe(helpShape(s));
  });
});

describe("words written once", () => {
  const SHARED_FILE = `# Help — pieces
prefix: shared

## shared.rows — Rows

### shared.initrow — An initiative
Each row is one initiative.

### shared.initrow.stage — The stage
This shows the stage.

### shared.other — Something else
This is another piece.
`;
  const PRI = `# Help — Priorities
prefix: pri

## pri.matrix — The matrix

### pri.matrix.circles — The three circles
The circles count its initiatives.

## pri.popup — A priority

> The Initiatives tab.

### pri.popup.tabs — The tabs
Each tab shows one part.

> A note between two callouts is not part of either.

### use shared.initrow

### pri.popup.star — The star
in: shared.initrow
The star marks the primary initiative.

### pri.popup.circles
same: pri.matrix.circles
`;
  const shared = parseHelpMarkdown(SHARED_FILE, "docs/help/shared.md");
  const pri = parseHelpMarkdown(PRI, "docs/help/priorities.md");
  it("reads the shared file's pieces, a “use” line, “in”, “same”, and leaves a note out of the words", () => {
    expect(shared.errors).toEqual([]);
    expect(pri.errors).toEqual([]);
    const popup = pri.surfaces[1]!;
    expect(popup.callouts.map((c) => ("use" in c && c.use ? `use ${c.use}` : (c as ParsedHelpCallout).id))).toEqual(["pri.popup.tabs", "use shared.initrow", "pri.popup.star", "pri.popup.circles"]);
    const [tabs, star, circles] = own(popup.callouts);
    expect(tabs!.text).toBe("Each tab shows one part.");
    expect(star!.in).toBe("shared.initrow");
    expect(circles!.same).toBe("pri.matrix.circles");
    expect(circles!.title).toBe("");
  });
  it("gives a surface the shared callout and every part of it, in its place, and another's words", () => {
    const r = resolveHelp([shared, pri]);
    // (shared.other is used by nothing: said, not swallowed)
    expect(r.errors).toEqual(["shared.other  is written in the shared file and used by no surface"]);
    expect(r.files.map((f) => f.prefix)).toEqual(["pri"]);
    const popup = r.files[0]!.surfaces[1]!;
    expect(popup.callouts.map((c) => c.id)).toEqual(["pri.popup.tabs", "shared.initrow", "shared.initrow.stage", "pri.popup.star", "pri.popup.circles"]);
    expect(popup.callouts[1]!.text).toBe("Each row is one initiative.");
    expect(popup.callouts[3]!.in).toBe("shared.initrow");
    expect(popup.callouts[4]).toEqual({ id: "pri.popup.circles", title: "The three circles", text: "The circles count its initiatives.", at: "", in: "" });
  });
  it("counts a shared callout's words once in the writing figure, and a borrowed callout's not at all", () => {
    const report = styleReport([...shared.surfaces, ...pri.surfaces]);
    // shared 3 + the matrix's 1 + the popup's tabs and star
    expect(report.total).toBe(6);
  });
  it("refuses a “use” of nothing, words borrowed from nothing, an “in” that is not on the surface and a borrower with words of its own", () => {
    const bad = parseHelpMarkdown(`# H\nprefix: pri\n\n## pri.a — A\n\n### use shared.none\n\n### pri.a.x\nsame: pri.none.y\n\n### pri.a.z — Z\nin: pri.none.q\nWords.\n`);
    expect(bad.errors).toEqual([]);
    const r = resolveHelp([bad]);
    expect(r.errors.some((e) => /uses shared\.none, which the shared file does not write/.test(e))).toBe(true);
    expect(r.errors.some((e) => /pri\.a\.x {2}takes its words from pri\.none\.y, which is not written/.test(e))).toBe(true);
    expect(r.errors.some((e) => /pri\.a\.z {2}is “in” pri\.none\.q, which is not on pri\.a/.test(e))).toBe(true);
    const own2 = parseHelpMarkdown(`# H\nprefix: pri\n\n## pri.a — A\n\n### pri.a.x — Title\nsame: pri.a.y\nWords.\n\n### pri.a.y — Y\nWords.\n`);
    expect(own2.errors.some((e) => /pri\.a\.x takes its words from pri\.a\.y: it writes none of its own/.test(e))).toBe(true);
    // …but it may keep a title of its own over the borrowed words
    const titled = parseHelpMarkdown(`# H\nprefix: pri\n\n## pri.a — A\n\n### pri.a.x — The card's menu\nsame: pri.a.y\n\n### pri.a.y — A tile's menu\nThis menu adds an action.\n`);
    expect(titled.errors).toEqual([]);
    expect(resolveHelp([titled]).files[0]!.surfaces[0]!.callouts[0]).toEqual({ id: "pri.a.x", title: "The card's menu", text: "This menu adds an action.", at: "", in: "" });
    expect(parseHelpMarkdown(`# H\nprefix: pri\n\n## pri.a — A\n\n### use pri.b.c\n\n### pri.a.y — Y\nWords.\n`).errors.some((e) => /“use” takes a shared piece/.test(e))).toBe(true);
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
  it("lets a file use an avoided word that its screens have as a name, and no other", () => {
    const file = parseHelpMarkdown(`# H\nprefix: doc\nallow: task tasks\n\n## doc.a — A\n\n### doc.a.x — Document tasks\nThis counts your tasks. It is not a goal.\n`);
    expect(file.errors).toEqual([]);
    expect(file.allow).toEqual(["task", "tasks"]);
    expect(styleReport(file.surfaces).faults.map((f) => f.detail)).toEqual(["“goal” — the app's word is “priority”"]);
    // Settings → Help tells a super admin the same
    expect(styleFaults(c("This counts your tasks."), ["tasks"])).toEqual([]);
    expect(parseHelpMarkdown(`# H\nprefix: doc\nallow: widget\n\n## doc.a — A\n\n### doc.a.x — X\nWords.\n`).errors.some((e) => /not a word the standard avoids/.test(e))).toBe(true);
  });
  it("gives the figure: the share of callouts that break nothing", () => {
    const surfaces = [
      {
        id: "pri.matrix",
        title: "M",
        covers: [],
        callouts: [
          { id: "pri.matrix.a", title: "A", text: "Each tile is one priority.", at: "", in: "", same: "" },
          { id: "pri.matrix.b", title: "B", text: "The priorities are shown here.", at: "", in: "", same: "" },
          { id: "pri.matrix.c", title: "C", text: "Press it to open it.", at: "", in: "", same: "" },
          { id: "pri.matrix.d", title: "D", text: "Press it to open it.", at: "", in: "", same: "" },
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
