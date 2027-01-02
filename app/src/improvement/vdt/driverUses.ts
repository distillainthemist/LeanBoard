// What is linked to a value driver, before it is removed (review fault
// S15, 2027-01-01). Removing one deletes its row for good; a trend card or
// a metric linked to it then went back to readings of its own, often none,
// and nothing had said so.

import { listInitiatives } from "../../store/initiatives";
import { boardLayouts } from "../../store/boards";
import { loadCascade } from "../../store/priorities";
import { parseManifest } from "../../store/mappers";

export interface DriverUses {
  cards: number;
  initiatives: number;
  priorities: number;
}

/** Does anything in this settings blob name one of the drivers? A trend
 *  card holds its link, a Metrics card one for each metric. */
export function namesDriver(settings: unknown, ids: ReadonlySet<string>): boolean {
  if (Array.isArray(settings)) return settings.some((x) => namesDriver(x, ids));
  if (settings === null || typeof settings !== "object") return false;
  return Object.entries(settings).some(([k, v]) => (k === "driverId" ? typeof v === "string" && ids.has(v) : namesDriver(v, ids)));
}

export async function usesOfDrivers(driverIds: string[]): Promise<DriverUses> {
  const ids = new Set(driverIds.filter((x) => x !== ""));
  const [boards, initiatives, cascade] = await Promise.all([boardLayouts("all"), listInitiatives(), loadCascade("")]);
  return {
    cards: boards.flatMap((b) => parseManifest(b.manifestRaw).slots).filter((s) => namesDriver(s.settings, ids)).length,
    initiatives: initiatives.filter((i) => namesDriver(i.metrics, ids)).length,
    priorities: cascade.priorities.filter((p) => namesDriver(p, ids)).length,
  };
}

/** …said, "" = nothing is. null = it could not be read. */
export function usesWords(u: DriverUses | null): string {
  if (u === null) return "LeanBoard could not check what is linked to it.";
  const n = (count: number, one: string, many: string): string => (count === 0 ? "" : `${count} ${count === 1 ? one : many}`);
  const parts = [n(u.cards, "card", "cards"), n(u.initiatives, "initiative", "initiatives"), n(u.priorities, "priority", "priorities")].filter((x) => x !== "");
  if (parts.length === 0) return "";
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  const one = u.cards + u.initiatives + u.priorities === 1;
  return `${list} ${one ? "takes" : "take"} readings from it. ${one ? "It" : "They"} will go back to ${one ? "its" : "their"} own, which may be empty.`;
}
