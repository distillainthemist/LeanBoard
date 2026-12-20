// A board's Advanced winning conditions cards after a run of renames made
// in Organisation (docs/advanced-conditions-plan-2026-12-21.md, D1): the
// card's settings name departments, areas and teams, and they follow a
// rename as a board's own organisation does (`moveBoardsWithRenames`).
//
// Pure. Loaded only when a rename is saved: the board path does not pay
// for it.

import { configAfterRenames, parseAdvConfig } from "../../../controls/AdvancedConditions/types";
import type { PlaceRename } from "../../../shared/schema/teams";
import { ADV_SETTINGS_KEY } from "./settingsKey";

/** A board's manifest with every Advanced winning conditions card's
 *  places and teams renamed. Returns the SAME text when nothing moved,
 *  or when the manifest cannot be read. Only cards of `site` move. */
export function manifestAfterRenames(manifestRaw: string, site: string, renames: PlaceRename[]): string {
  if (renames.length === 0 || !manifestRaw.includes(`"${ADV_SETTINGS_KEY}"`)) return manifestRaw;
  let manifest: unknown;
  try {
    manifest = JSON.parse(manifestRaw);
  } catch {
    return manifestRaw;
  }
  if (!manifest || typeof manifest !== "object") return manifestRaw;
  let moved = false;
  const m = manifest as Record<string, unknown>;
  for (const list of [m.slots, m.archivedSlots]) {
    if (!Array.isArray(list)) continue;
    for (const slot of list) {
      const settings = slot && typeof slot === "object" ? (slot as Record<string, unknown>).settings : null;
      if (!settings || typeof settings !== "object") continue;
      const held = (settings as Record<string, unknown>)[ADV_SETTINGS_KEY];
      if (held === undefined) continue;
      const cfg = parseAdvConfig(held);
      // a card set up before its site was known is the board's own site's
      const at = cfg.site === "" ? { ...cfg, site } : cfg;
      if (at.site !== site) continue;
      const next = configAfterRenames(at, renames);
      if (next === at) continue;
      (settings as Record<string, unknown>)[ADV_SETTINGS_KEY] = next;
      moved = true;
    }
  }
  return moved ? JSON.stringify(manifest) : manifestRaw;
}
