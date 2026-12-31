// The site state palette (card-settings plan, phase 3): parsing is
// defensive, resolution accepts keys / legacy hex / empty, and the
// StatusTile + SQDPC config shapes all reach their controls.

import { describe, expect, it } from "vitest";
import {
  defaultPalette,
  defaultTitlePalette,
  mintPaletteKey,
  paletteMap,
  parsePalette,
  protectedLabel,
  withProtected,
  resolvePaletteColor,
  serializePalette,
  titleStripColor,
} from "../../../shared/palette";
import { parseStateEntries } from "../../../controls/StatusTile/types";

describe("parsePalette", () => {
  it("empty or garbage input yields the defaults", () => {
    expect(parsePalette("")).toEqual(defaultPalette());
    expect(parsePalette("not json")).toEqual(defaultPalette());
    expect(parsePalette("{}")).toEqual(defaultPalette());
    expect(parsePalette("[]")).toEqual(defaultPalette());
  });

  it("keeps stored entries, drops broken ones and duplicate keys", () => {
    const raw = JSON.stringify([
      { key: "good", label: "Great", color: "#0b6a0b" },
      { key: "good", label: "Dup", color: "#000000" },
      { key: "", label: "No key", color: "#111111" },
      { key: "nocolor", label: "x" },
      { key: "brand", color: "#8b1e1e" }, // label falls back to the key
    ]);
    expect(parsePalette(raw)).toEqual([
      { key: "good", label: "Great", color: "#0b6a0b" },
      { key: "brand", label: "brand", color: "#8b1e1e" },
    ]);
  });

  it("round-trips through serialize", () => {
    const entries = parsePalette("");
    expect(parsePalette(serializePalette(entries))).toEqual(entries);
  });
});

describe("resolvePaletteColor", () => {
  const pal = paletteMap(parsePalette(""));

  it("resolves palette keys", () => {
    expect(resolvePaletteColor(pal, "good", "#fff")).toBe("#107c10");
  });

  it("passes legacy freeform colours through", () => {
    expect(resolvePaletteColor(pal, "#18cdf2", "#fff")).toBe("#18cdf2");
    expect(resolvePaletteColor(pal, "orange", "#fff")).toBe("orange");
  });

  it("prefers a site key over a same-named CSS colour", () => {
    expect(resolvePaletteColor({ green: "#0b6a0b" }, "green", "#fff")).toBe("#0b6a0b");
  });

  it("falls back for empty and for deleted keys", () => {
    expect(resolvePaletteColor(pal, "", "#fb1")).toBe("#fb1");
    expect(resolvePaletteColor(pal, "retiredkey", "#fb1")).toBe("#fb1");
  });
});

describe("mintPaletteKey", () => {
  it("slugs and dodges collisions", () => {
    expect(mintPaletteKey("At Risk!", new Set())).toBe("atrisk");
    expect(mintPaletteKey("At Risk!", new Set(["atrisk"]))).toBe("atrisk2");
  });
});

describe("StatusTile state entries — every stored shape", () => {
  const labels = (raw: string) => parseStateEntries(raw).map((s) => s.label);
  it("objectList rows carry label + palette selection", () => {
    const raw = JSON.stringify([
      { label: "On track", palette: "good" },
      { label: "Off track", palette: "issue" },
    ]);
    expect(parseStateEntries(raw)).toEqual([
      { id: "o:on track", label: "On track", palette: "good" },
      { id: "o:off track", label: "Off track", palette: "issue" },
    ]);
  });

  it("legacy CSV and legacy JSON label arrays still parse", () => {
    expect(labels("A, B, C")).toEqual(["A", "B", "C"]);
    expect(labels('["A","B"]')).toEqual(["A", "B"]);
    expect(parseStateEntries("A, B")[0]).toEqual({ id: "o:a", label: "A", palette: "" });
  });

  it("fewer than two usable states falls back to RAG", () => {
    expect(labels('[{"label":"Only"}]')).toEqual([
      "On track",
      "At risk",
      "Off track",
    ]);
  });
});

describe("title-strip palette (phase 7)", () => {
  it("parses with its own defaults, separate from the states", () => {
    const titles = parsePalette("", defaultTitlePalette);
    expect(titles.map((e) => e.key)).toContain("brick");
    expect(titles.map((e) => e.key)).not.toContain("good");
    // stored title palettes parse the same shape
    const stored = serializePalette([{ key: "brand", label: "Brand", color: "#101010" }]);
    expect(parsePalette(stored, defaultTitlePalette)).toEqual([
      { key: "brand", label: "Brand", color: "#101010" },
    ]);
  });

  it("titleStripColor: key resolves, legacy hex passes, empty/deleted = no strip", () => {
    const pal = paletteMap(defaultTitlePalette());
    expect(titleStripColor({ theme: { titlebar: "brick" } }, pal)).toBe("#8b1e1e");
    expect(titleStripColor({ theme: { titlebar: "#123456" } }, pal)).toBe("#123456");
    expect(titleStripColor({}, pal)).toBe("");
    expect(titleStripColor({ theme: { titlebar: "retired" } }, pal)).toBe("");
  });
});

describe("the colours the app paints with are always in the list (report 6, 2026-12-08)", () => {
  const keys = (list: { key: string }[]) => list.map((e) => e.key);
  it("the reported list: At risk removed comes back amber, after Issue", () => {
    const stored = defaultPalette().filter((e) => e.key !== "atrisk");
    const out = withProtected(stored);
    expect(keys(out)).toEqual(["good", "issue", "atrisk", "flagged", "info", "neutral"]);
    expect(out.find((e) => e.key === "atrisk")).toEqual(defaultPalette().find((e) => e.key === "atrisk"));
  });
  it("a list missing two gets both back, and custom colours keep their places", () => {
    const stored = [
      { key: "good", label: "Fine", color: "#00aa00" },
      { key: "plum", label: "Plum", color: "#6d28d9" },
      { key: "issue", label: "Issue", color: "#aa0000" },
      { key: "flagged", label: "Flagged", color: "#7b3fa0" },
    ];
    const out = withProtected(stored);
    expect(keys(out)).toEqual(["good", "plum", "issue", "atrisk", "flagged", "neutral"]);
    // a renamed, recoloured one is left exactly as the site has it
    expect(out[0]).toEqual({ key: "good", label: "Fine", color: "#00aa00" });
  });
  it("a list that lacks Good gets it first", () => {
    const out = withProtected([{ key: "issue", label: "Issue", color: "#aa0000" }]);
    expect(keys(out)).toEqual(["good", "issue", "atrisk", "flagged", "neutral"]);
  });
  it("Info and custom colours stay removable: nothing brings them back", () => {
    const stored = defaultPalette().filter((e) => e.key !== "info");
    expect(withProtected(stored)).toBe(stored);
  });
  it("a whole list is returned as it is, and the starter list is whole", () => {
    const d = defaultPalette();
    expect(withProtected(d)).toBe(d);
  });
  it("an emptied name on one of the five is saved under the toolkit's name", () => {
    expect(protectedLabel("atrisk", "  ")).toBe("At risk");
    expect(protectedLabel("atrisk", " Watch ")).toBe("Watch");
  });
});
