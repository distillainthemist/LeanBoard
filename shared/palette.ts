// The site state palette (card-settings plan, phase 3): named colours a
// site defines once, which cards SELECT rather than storing freeform hex.
// Stored per site as ben_statepalette JSON; "" = the toolkit defaults.
//
// Resolution accepts three shapes so nothing legacy breaks: a palette key
// ("good"), a freeform colour ("#18cdf2" — PCF-era blobs), or "" (the
// caller's fallback, usually a per-slot toolkit default).

import { parseColor, STATUS_PALETTE } from "./tokens";

export interface PaletteEntry {
  /** Stable slug stored in card settings ("good"). Never renamed. */
  key: string;
  /** Display name, freely editable per site ("Good"). */
  label: string;
  /** CSS colour. */
  color: string;
}

/** The starter STATE set — used whenever no palette is stored. */
export function defaultPalette(): PaletteEntry[] {
  return [
    { key: "good", label: "Good", color: STATUS_PALETTE.done },
    { key: "issue", label: "Issue", color: STATUS_PALETTE.blocked },
    { key: "atrisk", label: "At risk", color: STATUS_PALETTE.open },
    // the status rule's Flagged state (2026-11-17): someone has asked for
    // support — its own colour, never a shade of trouble
    { key: "flagged", label: "Flagged", color: "#7b3fa0" },
    { key: "info", label: "Info", color: STATUS_PALETTE.inProgress },
    { key: "neutral", label: "Neutral", color: "#808080" },
  ];
}

/**
 * The starter TITLE-STRIP set — association/brand colours, deliberately a
 * separate palette from the states: recolouring "Issue" must never repaint
 * title bars, and a strip named after a status would lie the moment the
 * status colour changed.
 */
export function defaultTitlePalette(): PaletteEntry[] {
  return [
    { key: "navy", label: "Navy", color: "#1f3a5f" },
    { key: "brick", label: "Brick", color: "#8b1e1e" },
    { key: "olive", label: "Olive", color: "#5a6b2f" },
    { key: "teal", label: "Teal", color: "#0e7490" },
    { key: "plum", label: "Plum", color: "#6d28d9" },
    { key: "slate", label: "Slate", color: "#475569" },
  ];
}

/** The state colours the app itself paints with (issue review
 *  2026-12-08, reports 6 and 13): a selection naming one of these always
 *  has a colour, the toolkit's own when a site's list lacks it. */
export const PROTECTED_PALETTE_KEYS = ["good", "atrisk", "issue", "flagged", "neutral"] as const;

export function isProtectedPaletteKey(key: string): boolean {
  return (PROTECTED_PALETTE_KEYS as readonly string[]).includes(key);
}

/**
 * A site's state list with every protected colour in it (report 6,
 * 2026-12-08: production removed At risk, and every amber dot painted
 * grey). One the list lacks comes back with the toolkit's name and
 * colour, in its usual place: after the nearest colour that precedes it
 * in the starter set, or first. The rest of the list is untouched, and a
 * list that lacks none is returned as it is.
 */
export function withProtected(entries: PaletteEntry[]): PaletteEntry[] {
  const have = new Set(entries.map((e) => e.key));
  const starter = defaultPalette();
  if (starter.every((d) => !isProtectedPaletteKey(d.key) || have.has(d.key))) return entries;
  const out = entries.slice();
  starter.forEach((d, k) => {
    if (!isProtectedPaletteKey(d.key) || have.has(d.key)) return;
    const before = new Set(starter.slice(0, k).map((x) => x.key));
    let at = -1;
    out.forEach((e, i) => {
      if (before.has(e.key)) at = i;
    });
    out.splice(at + 1, 0, { ...d });
    have.add(d.key);
  });
  return out;
}

/** A protected colour's name as saved: its own, or the toolkit's when
 *  it was emptied (an emptied name used to drop the row on save). */
export function protectedLabel(key: string, label: string): string {
  if (label.trim() !== "") return label.trim();
  return defaultPalette().find((e) => e.key === key)?.label ?? key;
}

/** What a selection paints when the NAME it stores is no longer in the
 *  site's list (a custom colour that was removed). */
export const REMOVED_PALETTE_COLOR = "#9a948a";

/**
 * Whether a stored selection names a colour the site no longer holds:
 * not "", not a colour in its own right, not in `palette`, and not one
 * of the protected names. Card settings say so beside it.
 */
export function paletteColorRemoved(palette: Record<string, string>, value: string | null | undefined): boolean {
  const v = (value ?? "").trim();
  if (v === "" || palette[v] !== undefined || parseColor(v) !== null) return false;
  return !(PROTECTED_PALETTE_KEYS as readonly string[]).includes(v);
}

/**
 * A stored selection → the colour to PAINT, never a name: the site's
 * colour for that name, a colour written out in full (older cards), the
 * toolkit's own for a protected name, grey for a name that was removed,
 * and `fallback` for "".
 */
export function paintPaletteColor(palette: Record<string, string>, value: string | null | undefined, fallback: string): string {
  const v = (value ?? "").trim();
  if (v === "") return fallback;
  if (palette[v] !== undefined) return palette[v];
  if (parseColor(v) !== null) return v;
  if ((PROTECTED_PALETTE_KEYS as readonly string[]).includes(v)) {
    const own = defaultPalette().find((e) => e.key === v);
    if (own) return own.color;
  }
  return REMOVED_PALETTE_COLOR;
}

/** Parse a stored palette; "" or garbage → `defaults`. Never throws. */
export function parsePalette(
  raw: string | null | undefined,
  defaults: () => PaletteEntry[] = defaultPalette
): PaletteEntry[] {
  const t = (raw ?? "").trim();
  if (t === "") return defaults();
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return defaults();
    const out: PaletteEntry[] = [];
    const seen = new Set<string>();
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const key = typeof o.key === "string" ? o.key.trim() : "";
      const color = typeof o.color === "string" ? o.color.trim() : "";
      if (key === "" || color === "" || seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        label: typeof o.label === "string" && o.label.trim() !== "" ? o.label.trim() : key,
        color,
      });
    }
    return out.length > 0 ? out : defaults();
  } catch {
    return defaults();
  }
}

export function serializePalette(entries: PaletteEntry[]): string {
  return JSON.stringify(entries);
}

/** key → colour, the shape mounters resolve against. */
export function paletteMap(entries: PaletteEntry[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const e of entries) map[e.key] = e.color;
  return map;
}

/** Slug a new entry's label into an unused stable key. */
export function mintPaletteKey(label: string, taken: Set<string>): string {
  const stem =
    label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "colour";
  if (!taken.has(stem)) return stem;
  for (let n = 2; ; n++) {
    if (!taken.has(`${stem}${n}`)) return `${stem}${n}`;
  }
}

/**
 * A stored selection → a concrete colour. Palette keys win (so a site key
 * named like a CSS colour still resolves to the site's choice), then any
 * parseable freeform colour passes through (legacy hex), then `fallback`
 * ("" selections and keys deleted from the palette both land there).
 */
export function resolvePaletteColor(
  palette: Record<string, string>,
  value: string | null | undefined,
  fallback: string
): string {
  const v = (value ?? "").trim();
  if (v === "") return fallback;
  if (palette[v] !== undefined) return palette[v];
  if (parseColor(v) !== null) return v;
  return fallback;
}

/**
 * A slot's title-strip fill, resolved through the TITLE palette: stored
 * palette keys resolve to the palette's colour, legacy freeform values pass
 * through, and "" / deleted keys mean no strip.
 */
export function titleStripColor(
  settings: Record<string, unknown>,
  titlePalette: Record<string, string>
): string {
  const theme = (settings.theme ?? {}) as Record<string, unknown>;
  const raw = typeof theme.titlebar === "string" ? theme.titlebar : "";
  return resolvePaletteColor(titlePalette, raw, "");
}
