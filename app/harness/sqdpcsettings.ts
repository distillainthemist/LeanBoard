// The safety cross and its settings (issue review 2026-12-08, reports 13
// and 9), side by side with stub data: a cross whose codes store master
// colours BY NAME (one of them removed from the site's list, one an older
// colour written in full), and a cross with nothing set, whose defaults
// show as chosen chips and real rows. Changing a setting repaints the
// cross through the app's own reader and resolver.
import "../src/style.css";
import { defaultTheme } from "../../shared/tokens";
import { defaultPalette, defaultTitlePalette, paletteMap } from "../../shared/palette";
import { CardSettingsEditor } from "../../controls/CardSettings/editor";
import { parseDraft } from "../../controls/CardSettings/types";
import { SqdpcEditor } from "../../controls/SqdpcCard/editor";
import { parseDimensions, parseSqdpc, parseStatusCodes, parseSubtitles, resolveStatusCodes } from "../../controls/SqdpcCard/types";

// the site's master colours: Flagged recoloured, a custom Teal, and NO
// "plum" (a custom colour a code below still names)
const palette = [...defaultPalette().map((p) => (p.key === "flagged" ? { ...p, color: "#0e7490" } : p)), { key: "teal", label: "Teal", color: "#14b8a6" }];
const raw = (v: unknown): string => (typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v));

const host = document.getElementById("host")!;
const theme = defaultTheme();
const pair = (title: string, config: Record<string, unknown>, tile = false) => {
  const left = document.createElement("div");
  left.style.cssText = tile
    ? "width:530px;height:284px;background:#fff;border:1px solid #e4dfd6;border-radius:10px;overflow:hidden;position:relative"
    : "height:430px;background:#fff;border:1px solid #e4dfd6;border-radius:10px;overflow:hidden;position:relative";
  // a board overview tile: the app marks it with this class
  if (tile) left.className = "ltk-tile";
  const right = document.createElement("div");
  right.style.cssText = "background:#fff;border:1px solid #e4dfd6;border-radius:10px;padding:10px;min-height:430px";
  host.append(left, right);
  const cross = new SqdpcEditor(left, { onChange: () => undefined, onSnapshot: () => undefined });
  cross.setTheme(theme);
  const env = parseSqdpc("").envelope;
  const month = env.data.month;
  const paint = (cfg: Record<string, unknown>) => {
    const dims = parseDimensions(raw(cfg.dimensions));
    const codes = parseStatusCodes(raw(cfg.statusCodes));
    // a few rated days per panel, cycling the codes, so every colour shows
    env.data.ratings = {};
    for (const d of dims) codes.forEach((c, i) => [3, 4, 5].forEach((n) => (env.data.ratings[`${d}|${month}-${String(n + i * 3).padStart(2, "0")}`] = c.code)));
    cross.setOptions({ granularity: "day", dimensions: dims, subtitles: parseSubtitles(raw(cfg.subtitles), dims), codes: resolveStatusCodes(codes, paletteMap(palette)), disableActions: true });
    cross.setEnvelope(env, []);
  };
  paint(config);
  const settings = new CardSettingsEditor(right, { onChange: (draft) => paint((draft as unknown as { config?: Record<string, unknown> }).config ?? {}) });
  settings.setTheme(theme);
  settings.setPalettes(palette, defaultTitlePalette());
  settings.setDraft(parseDraft(JSON.stringify({ cardType: "SqdpcCard", title, config })), true);
};

pair("Codes by name", {
  dimensions: "+,Q,D",
  statusCodes: [
    { code: "ok", label: "OK", color: "good", icon: "✓" },
    { code: "watch", label: "Watch", color: "flagged", icon: "!" },
    { code: "gone", label: "Gone", color: "plum", icon: "?" },
    { code: "old", label: "Old card", color: "#18cdf2", icon: "•", definition: "A colour written in full before master colours" },
  ],
});
pair("Nothing set", {});
// observed 2026-12-09: long definitions in a board overview tile
const long = "Make sure it is amazing all the time. Make sure it is amazing all the time. Make sure it is amazing all the time.";
pair(
  "In a tile",
  {
    dimensions: "+",
    statusCodes: [
      { code: "ebi", label: "EBI", color: "flagged", definition: long },
      { code: "good", label: "Good", color: "good", definition: long },
      { code: "wazzup", label: "Wazzup", color: "atrisk", definition: long },
    ],
  },
  true
);
