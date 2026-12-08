// A subtler sub-pillar (report 12, issue review 2026-12-08): one header
// a pillar, its sub-pillars named inside it only when it has several,
// and ONE colour rule — the pillar's — wherever a sub-pillar painted.

import { describe, expect, it } from "vitest";
import { headerNames, pillarColour } from "../priorities/model";
import { posterInk, rgb } from "../priorities/pdfPoster";
import { prioritiesSnapshotSvg } from "../priorities/snapshotSvg";

const pillars = [
  { id: "L1a", level: 1 as const, parentId: "", color: "#0b3d91" },
  { id: "L1b", level: 1 as const, parentId: "", color: "" },
  { id: "S1", level: 2 as const, parentId: "L1a", color: "#ff00ff" }, // its own colour, given before the release
  { id: "S2", level: 2 as const, parentId: "L1a", color: "" },
  { id: "S3", level: 2 as const, parentId: "L1b", color: "#00ff00" },
  { id: "S9", level: 2 as const, parentId: "gone", color: "#123456" },
];

describe("the colour a sub-pillar paints with", () => {
  it("is its pillar's, never its own", () => {
    expect(pillarColour(pillars, "S1")).toBe("#0b3d91");
    expect(pillarColour(pillars, "S2")).toBe("#0b3d91");
  });
  it("is none when the pillar has none, whatever the sub-pillar was given", () => {
    expect(pillarColour(pillars, "S3")).toBe("");
  });
  it("is none for a sub-pillar whose pillar is retired, and for nothing", () => {
    expect(pillarColour(pillars, "S9")).toBe("");
    expect(pillarColour(pillars, "nope")).toBe("");
  });
  it("is a pillar's own for a pillar", () => {
    expect(pillarColour(pillars, "L1a")).toBe("#0b3d91");
  });
});

describe("which pillars name their sub-pillars", () => {
  it("names them only where there are several", () => {
    expect(headerNames([{ span: 2 }, { span: 1 }, { span: 3 }])).toEqual({ anyNamed: true, named: [true, false, true] });
  });
  it("draws one row when every pillar has one sub-pillar", () => {
    expect(headerNames([{ span: 1 }, { span: 1 }])).toEqual({ anyNamed: false, named: [false, false] });
    expect(headerNames([]).anyNamed).toBe(false);
  });
});

describe("text on a pillar's colour", () => {
  it("is white on a dark fill and near-black on a light one, on the poster too", () => {
    expect(posterInk("#0b3d91")).toBe("1 1 1");
    expect(posterInk("#ffe066")).toBe(rgb("#141414"));
  });
});

describe("the shared picture of the matrix", () => {
  const cols = [
    { name: "Continuous Improvement Safety", color: "#0b3d91", pillar: "People", edges: [] },
    { name: "Capable Workforce", color: "#0b3d91", pillar: "People", edges: [] },
    { name: "Cost", color: "#ffe066", pillar: "Money", edges: [] },
  ];
  const svg = prioritiesSnapshotSvg("Weipa · 2026", "", cols);
  it("draws one header a pillar, across its columns", () => {
    // three columns, two header blocks (the vision band is rx 6, cards rx 4)
    expect(svg.match(/rx="5"/g)?.length).toBe(2);
    expect(svg).toContain(">People<");
    expect(svg).toContain(">Money<");
  });
  it("names the sub-pillars of a pillar with several, and not a lone one", () => {
    expect(svg).toContain("Capable Workforce");
    expect(svg).not.toContain(">Cost<");
  });
  it("reads dark on a light pillar colour", () => {
    expect(svg).toContain('fill="#141414"');
  });
});
