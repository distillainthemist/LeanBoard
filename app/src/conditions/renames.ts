// A board's Advanced winning conditions cards after a run of renames made
// in Organisation (docs/advanced-conditions-plan-2026-12-21.md, D1): the
// card's settings name departments, areas and teams, and they follow a
// rename as a board's own organisation does (`moveBoardsWithRenames`).
//
// Pure. Loaded only when a rename is saved: the board path does not pay
// for it.

import { ADV_SETTINGS_KEY, configAfterRenames, parseAdvConfig } from "../../../controls/AdvancedConditions/types";
import type { PlaceRename } from "../../../shared/schema/teams";

/** Where a slot keeps its settings in a STORED manifest: `settingsJSON`
 *  (`slotToJson` in `store/mappers.ts`), an object, or in older rows its
 *  text. The first build of this rule read `settings`, the name the
 *  PARSED slot has in memory, so no card on a real board ever followed a
 *  rename (Ben, test 11, 2026-12-21); its test had made up the same
 *  wrong shape. The test now builds its manifest with the store's own
 *  `serializeManifest`. */
const SLOT_SETTINGS = "settingsJSON";

function slotSettings(slot: Record<string, unknown>): { settings: Record<string, unknown>; asText: boolean } | null {
  const held = slot[SLOT_SETTINGS];
  if (held && typeof held === "object" && !Array.isArray(held)) return { settings: held as Record<string, unknown>, asText: false };
  if (typeof held === "string" && held.trim().startsWith("{")) {
    try {
      const o: unknown = JSON.parse(held);
      if (o && typeof o === "object" && !Array.isArray(o)) return { settings: o as Record<string, unknown>, asText: true };
    } catch {
      return null;
    }
  }
  return null;
}

/** A board's manifest with every Advanced winning conditions card's
 *  places and teams renamed. Returns the SAME text when nothing moved,
 *  or when the manifest cannot be read. Only cards of `site` move. */
export function manifestAfterRenames(manifestRaw: string, site: string, renames: PlaceRename[]): string {
  // the key's bare name: where a slot's settings are held as text its
  // quotes are escaped, and a search for the quoted key would miss it
  if (renames.length === 0 || !manifestRaw.includes(ADV_SETTINGS_KEY)) return manifestRaw;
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
      if (!slot || typeof slot !== "object") continue;
      const held = slotSettings(slot as Record<string, unknown>);
      if (held === null) continue;
      const was = held.settings[ADV_SETTINGS_KEY];
      if (was === undefined) continue;
      const cfg = parseAdvConfig(was);
      // a card set up before its site was known is the board's own site's
      const at = cfg.site === "" ? { ...cfg, site } : cfg;
      if (at.site !== site) continue;
      const next = configAfterRenames(at, renames);
      if (next === at) continue;
      held.settings[ADV_SETTINGS_KEY] = next;
      // written back in the form it was held in: an object, or its text
      (slot as Record<string, unknown>)[SLOT_SETTINGS] = held.asText ? JSON.stringify(held.settings) : held.settings;
      moved = true;
    }
  }
  return moved ? JSON.stringify(manifest) : manifestRaw;
}
