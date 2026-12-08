// Card settings must survive the trip from CardSettings' stored form into
// the control parsers. List fields are stored as ARRAYS and key-value
// fields as OBJECTS; reading those as plain strings yielded "" and the card
// silently fell back to its defaults (SQDPC status codes/subtitles,
// Winning conditions' conditions, Capture card columns).

import { describe, expect, it } from "vitest";
import { parseDraft, serializeDraft } from "../../../controls/CardSettings/types";
import {
  parseStatusCodes,
  parseSubtitles,
  resolveStatusCodes,
  legendRail,
  DEFAULT_CODES,
} from "../../../controls/SqdpcCard/types";
import { cardSpec } from "../../../controls/CardSettings/registry";
import { defaultPalette, paletteColorRemoved, paletteMap, REMOVED_PALETTE_COLOR } from "../../../shared/palette";
import { parseConditionsInput } from "../../../controls/ConditionsCard/types";
import { parseColumns as parseCaptureColumns } from "../../../controls/CaptureCard/types";

/** The mounters' type-aware read (mirrors cardRegistry's cfgRaw). */
function cfgRaw(config: Record<string, unknown>, key: string): string {
  const v = config[key];
  if (typeof v === "string") return v;
  if (v === undefined || v === null) return "";
  return JSON.stringify(v);
}

/** The old string-only read, kept to prove the difference. */
function cfgStr(config: Record<string, unknown>, key: string): string {
  const v = config[key];
  return typeof v === "string" ? v : "";
}

/** Settings as they come back off a saved board manifest. */
function storedConfig(settings: Record<string, unknown>): Record<string, unknown> {
  const raw = serializeDraft(parseDraft(JSON.stringify(settings)));
  const doc = JSON.parse(raw) as { config?: Record<string, unknown> };
  return doc.config ?? {};
}

describe("SQDPC settings reach the card", () => {
  const config = storedConfig({
    cardType: "SqdpcCard",
    config: {
      dimensions: "S,Q,D",
      subtitles: { S: "Safety", Q: "Quality" },
      statusCodes: [
        { code: "ok", label: "OK", color: "#107c10", icon: "✓" },
        { code: "bad", label: "Bad", color: "#d13438", icon: "✕" },
      ],
    },
  });

  it("status codes are applied, not defaulted", () => {
    const codes = parseStatusCodes(cfgRaw(config, "statusCodes"));
    expect(codes.map((c) => c.code)).toEqual(["ok", "bad"]);
    // the previous read silently produced the built-in defaults
    expect(parseStatusCodes(cfgStr(config, "statusCodes"))).toEqual(DEFAULT_CODES);
  });

  it("a status code's definition is kept, and a blank one dropped", () => {
    const codes = parseStatusCodes(
      JSON.stringify([
        { code: "ok", label: "OK", definition: "  No incident  " },
        { code: "lti", label: "LTI", definition: "   " },
      ])
    );
    expect(codes[0].definition).toBe("No incident");
    expect("definition" in codes[1]).toBe(false);
  });

  // report 13 (issue review 2026-12-08): a master colour picked by NAME
  // was thrown away by the reader and the day painted its slot's colour
  describe("a status code's colour", () => {
    const site: Record<string, string> = { ...paletteMap(defaultPalette()), flagged: "#123456", plum: "#6d28d9" };
    const read = (color: string | undefined, at = 0) => {
      const rows = [
        { code: "a", label: "A", color: "#000001" },
        { code: "b", label: "B", color: "#000002" },
        { code: "c", label: "C", color: "#000003" },
      ].slice(0, at);
      return parseStatusCodes(JSON.stringify([...rows, { code: "x", label: "X", ...(color === undefined ? {} : { color }) }]))[at];
    };

    it("a master colour's name comes through the reader as written", () => {
      expect(read("flagged").color).toBe("flagged");
      // third in the list: the slot's own colour is yellow, and it must not win
      expect(read("flagged", 2).color).toBe("flagged");
    });

    it("the name paints the site's colour, wherever the code sits", () => {
      expect(resolveStatusCodes([read("flagged", 2)], site)[0].color).toBe("#123456");
      expect(resolveStatusCodes([read("plum")], site)[0].color).toBe("#6d28d9");
    });

    it("a colour written in full (an older card) paints as it did", () => {
      expect(resolveStatusCodes([read("#18cdf2")], site)[0].color).toBe("#18cdf2");
    });

    it("a code with no colour takes its slot's own", () => {
      expect(resolveStatusCodes([read(undefined)], site)[0].color).toBe("#107c10");
      expect(resolveStatusCodes([read("  ", 1)], site)[0].color).toBe("#d13438");
    });

    it("a custom colour the site removed paints grey, and is known to be gone", () => {
      const { plum: _gone, ...without } = site;
      expect(resolveStatusCodes([read("plum")], without)[0].color).toBe(REMOVED_PALETTE_COLOR);
      expect(paletteColorRemoved(without, "plum")).toBe(true);
      expect(paletteColorRemoved(site, "plum")).toBe(false);
      expect(paletteColorRemoved(site, "#18cdf2")).toBe(false);
      expect(paletteColorRemoved(site, "")).toBe(false);
    });

    it("one of the app's own state colours keeps a colour when a site's list lacks it", () => {
      const { atrisk: _gone, ...without } = site;
      expect(resolveStatusCodes([read("atrisk")], without)[0].color).toBe(paletteMap(defaultPalette()).atrisk);
      expect(paletteColorRemoved(without, "atrisk")).toBe(false);
    });

    it("a cross with no codes set follows the master colours Good and Issue", () => {
      expect(DEFAULT_CODES.map((c) => c.color)).toEqual(["good", "issue"]);
      const recoloured = { ...site, good: "#0a0a0a", issue: "#0b0b0b" };
      expect(resolveStatusCodes(parseStatusCodes(""), recoloured).map((c) => c.color)).toEqual(["#0a0a0a", "#0b0b0b"]);
      // no site list at all (a tile preview): the toolkit's own
      expect(resolveStatusCodes(parseStatusCodes(""), {}).map((c) => c.color)).toEqual(["#107c10", "#d13438"]);
    });

    it("the settings show those two codes as rows, the same two", () => {
      const spec = cardSpec("SqdpcCard")?.config.find((f) => f.key === "statusCodes");
      expect(spec?.defaultRows).toEqual(DEFAULT_CODES.map((c) => ({ code: c.code, label: c.label, color: c.color, icon: c.icon })));
      // and what the settings store once a row is touched reads back as them
      expect(parseStatusCodes(JSON.stringify(spec?.defaultRows))).toEqual(DEFAULT_CODES);
    });
  });

  // observed 2026-12-09: in a board overview tile three definitions took
  // the height and the cross was a speck
  it("the legend is a rail only with definitions, room, and outside a tile", () => {
    expect(legendRail(true, false, 900)).toBe(true);
    expect(legendRail(true, false, 559)).toBe(false);
    expect(legendRail(false, false, 900)).toBe(false);
    // a tile never rails, however wide: its legend is one line, no definitions
    expect(legendRail(true, true, 530)).toBe(false);
    expect(legendRail(true, true, 900)).toBe(false);
  });

  it("subtitles are applied per dimension", () => {
    expect(parseSubtitles(cfgRaw(config, "subtitles"), ["S", "Q", "D"])).toEqual([
      "Safety",
      "Quality",
      "",
    ]);
    expect(parseSubtitles(cfgStr(config, "subtitles"), ["S", "Q", "D"])).toEqual(["", "", ""]);
  });

  it("chip fields (strings) were always fine and still are", () => {
    expect(cfgRaw(config, "dimensions")).toBe("S,Q,D");
  });
});

describe("Winning conditions settings reach the card", () => {
  const config = storedConfig({
    cardType: "ConditionsCard",
    config: {
      conditions: [
        { name: "Staffing", prompt: "enough people?" },
        { name: "Materials", prompt: "" },
      ],
    },
  });

  it("the configured conditions are used", () => {
    expect(parseConditionsInput(cfgRaw(config, "conditions")).map((c) => c.name)).toEqual([
      "Staffing",
      "Materials",
    ]);
    // defaults leaked through before the fix
    expect(parseConditionsInput(cfgStr(config, "conditions")).map((c) => c.name)).not.toEqual([
      "Staffing",
      "Materials",
    ]);
  });
});

describe("Capture card columns reach the card", () => {
  it("configured columns are used", () => {
    const config = storedConfig({
      cardType: "CaptureCard",
      config: {
        columnsJSON: [
          { key: "issue", label: "Issue", type: "text" },
          { key: "owner", label: "Owner", type: "text" },
        ],
      },
    });
    expect(parseCaptureColumns(cfgRaw(config, "columnsJSON")).map((c) => c.key)).toEqual([
      "issue",
      "owner",
    ]);
  });

  it("a flag column keeps its type; unknown types fall back to text", () => {
    const config = storedConfig({
      cardType: "CaptureCard",
      config: {
        columnsJSON: [
          { key: "issue", label: "Issue", type: "text" },
          { key: "flag", label: "Escalate", type: "flag" },
          { key: "odd", label: "Odd", type: "sparkline" },
        ],
      },
    });
    expect(parseCaptureColumns(cfgRaw(config, "columnsJSON")).map((c) => c.type)).toEqual([
      "text",
      "flag",
      "text",
    ]);
  });
});

describe("retired theme fields survive the narrowed Appearance section", () => {
  // Phase 2 removed background/foreground/accent/legend/font from the
  // editor UI. Blobs that stored them (PCF era) must round-trip untouched —
  // parsing is lossless and serialization emits whatever was set.
  it("legacy theme keys round-trip verbatim", () => {
    const stored = {
      cardType: "StatusTile",
      theme: {
        titlebar: "#8b1e1e",
        legend: "#18cdf2,#f22626",
        font: "Comic Sans MS",
        background: "#fffbe6",
      },
    };
    const raw = serializeDraft(parseDraft(JSON.stringify(stored)));
    expect(JSON.parse(raw).theme).toEqual(stored.theme);
  });
});

describe("phase 5 conformance keys reach their cards", () => {
  it("Pareto unit and BenefitEffort quadrant labels round-trip", () => {
    const config = storedConfig({
      cardType: "ParetoCard",
      config: { unit: "defects", paretoWindowDays: "30" },
    });
    expect(cfgStr(config, "unit")).toBe("defects");

    const be = storedConfig({
      cardType: "BenefitEffort",
      config: { quadTL: "Do now", quadBR: "Park" },
    });
    expect(cfgStr(be, "quadTL")).toBe("Do now");
    expect(cfgStr(be, "quadTR")).toBe(""); // unset corners stay unset
    expect(cfgStr(be, "quadBR")).toBe("Park");
  });
});
