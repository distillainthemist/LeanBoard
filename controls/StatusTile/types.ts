// StatusTile document — one big tap-to-cycle state with a reason. The state
// list comes from the `states` input (labels) + legendColors (colours), so a
// tier-2 board can show one tile per tier-1 board.

import {
  Envelope,
  ParsedEnvelope,
  parseEnvelope,
  serializeEnvelope,
} from "../../shared/schema/envelope";
import { identityOf } from "../../shared/schema/namedIds";
import { optionAt, optionIds, stampOf } from "../../shared/schema/optionReadings";

export const SCHEMA_ID = "ltk/statustile@1";

export interface StatusTileData {
  /** Its place in the list on the day. Only a tile set before
   *  2027-01-01 is read by it; `state` says which state it is. */
  stateIndex: number;
  /** The state's id, and its words on the day. */
  state?: { id: string; label: string };
  reason: string;
}

export type StatusTileEnvelope = Envelope<StatusTileData>;

function parseData(data: unknown): StatusTileData {
  if (!data || typeof data !== "object") {
    return { stateIndex: 0, reason: "" };
  }
  const d = data as { stateIndex?: unknown; reason?: unknown; state?: { id?: unknown; label?: unknown } };
  const label = typeof d.state?.label === "string" ? d.state.label : "";
  const idx = Number(d.stateIndex);
  return {
    stateIndex: Number.isFinite(idx) ? Math.max(0, Math.round(idx)) : 0,
    ...(label !== "" ? { state: { id: typeof d.state?.id === "string" ? d.state.id : "", label } } : {}),
    reason: typeof d.reason === "string" ? d.reason : "",
  };
}

export function parseStatusTile(
  raw: string | null | undefined
): ParsedEnvelope<StatusTileData> {
  return parseEnvelope(raw, SCHEMA_ID, parseData);
}

export function serializeStatusTile(env: StatusTileEnvelope): string {
  return serializeEnvelope(env);
}

/** One configured state: the label plus its state-palette selection ("" =
 *  the positional toolkit default — green/amber/red repeating). */
export interface StateEntry {
  /** WHICH state it is, whatever it is called (shared/schema/namedIds.ts). */
  id: string;
  label: string;
  palette: string;
  /** What it was called before. */
  was?: string[];
  /** Where it stood in the list when it was first given an id. */
  at?: number;
}

type Typed = Omit<StateEntry, "id"> & { id?: string };
const withIds = (list: Typed[]): StateEntry[] => {
  const ids = optionIds(list);
  return list.map((s, i) => ({ ...s, id: ids[i] }));
};

const defaultStates = (): StateEntry[] => withIds(["On track", "At risk", "Off track"].map((label) => ({ label, palette: "" })));

/** Where the tile's state stands in the list now; -1 = it has been taken
 *  off the list. By its id, then its words; a tile set before there were
 *  ids says only a place, which is the place of THAT day (`at`). */
export function stateAt(states: readonly StateEntry[], data: Pick<StatusTileData, "stateIndex" | "state">): number {
  if (data.state) return optionAt(states, { value: data.state.label, long: stampOf(data.state.id, data.state.label) });
  const stood = states.findIndex((s) => s.at === data.stateIndex);
  // a place that no state on the list held then: the one there was removed
  if (stood < 0 && states.some((s) => s.at !== undefined)) return data.stateIndex === 0 ? 0 : -1;
  return stood >= 0 ? stood : Math.min(data.stateIndex, states.length - 1);
}

/**
 * Parse the states input in any of its stored shapes: the objectList form
 * [{label, palette}], the legacy JSON array of labels, or legacy CSV.
 * Fewer than two usable states → the default RAG set.
 */
export function parseStateEntries(raw: string | null | undefined): StateEntry[] {
  const t = (raw ?? "").trim();
  if (t === "") return defaultStates();
  let items: unknown[];
  if (t.startsWith("[")) {
    try {
      const arr = JSON.parse(t) as unknown;
      items = Array.isArray(arr) ? arr : [];
    } catch {
      items = t.split(",");
    }
  } else {
    items = t.split(",");
  }
  const clean: Typed[] = [];
  for (const item of items) {
    if (typeof item === "string") {
      const label = item.trim();
      if (label !== "") clean.push({ label, palette: "" });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const label = typeof o.label === "string" ? o.label.trim() : "";
    if (label === "") continue;
    clean.push({
      ...identityOf(o),
      ...(typeof o.at === "number" ? { at: o.at } : {}),
      label,
      palette: typeof o.palette === "string" ? o.palette.trim() : "",
    });
  }
  return clean.length >= 2 ? withIds(clean) : defaultStates();
}
