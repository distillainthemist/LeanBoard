// Two people on one value driver: an admin on its structure in Settings,
// somebody else on its numbers on Home. A save used to write the WHOLE
// row from the copy a screen held, so a plan figure put back the name an
// admin had just changed, and the admin's save the old figures. A save
// lays only what its own copy changed over the row as it stands.
// Pure: no store, no screen.

import { alike } from "../../../../shared/schema/docMerge";
import { DriverNode, HISTORY_CAP, SERIES, ValueChange } from "./model";

/** Each is one value: the one who changed it wins. */
const FIELDS = [
  "site", "parentId", "name", "definition", "unit", "source", "sourceUrl", "processNodeId", "kind", "tracking", "formula", "cadence", "aggregate", "order",
] as const satisfies readonly (keyof DriverNode)[];
const ROWS = ["plan", "forecast", "lsl", "usl"] as const;

/** What `mine` changed since `base`, over `theirs`. */
export function mergeDriver(base: DriverNode, mine: DriverNode, theirs: DriverNode): DriverNode {
  const pick = <T>(b: T, m: T, t: T): T => (alike(b, m) ? t : m);
  const out: DriverNode = { ...mine };
  for (const k of FIELDS) (out as unknown as Record<string, unknown>)[k] = pick<unknown>(base[k], mine[k], theirs[k]);
  const [b, m, t] = [base.format, mine.format, theirs.format];
  // the scale and the percent are one choice on the screen
  const shown = pick({ scale: b.scale, percent: b.percent }, { scale: m.scale, percent: m.percent }, { scale: t.scale, percent: t.percent });
  const rows = { ...m.rows };
  for (const r of ROWS) rows[r] = pick(b.rows[r], m.rows[r], t.rows[r]);
  out.format = { ...m, decimals: pick(b.decimals, m.decimals, t.decimals), ...shown, rows };
  out.values = {};
  for (const period of new Set([...Object.keys(theirs.values), ...Object.keys(mine.values)])) {
    const row: DriverNode["values"][string] = {};
    for (const s of SERIES) {
      const v = pick(base.values[period]?.[s], mine.values[period]?.[s], theirs.values[period]?.[s]);
      if (v !== undefined) row[s] = v;
    }
    out.values[period] = row;
  }
  const has = (list: ValueChange[], h: ValueChange): boolean => list.some((x) => alike(x, h));
  out.history = [...mine.history.filter((h) => !has(base.history, h) && !has(theirs.history, h)), ...theirs.history].slice(0, HISTORY_CAP);
  return out;
}

/** A copy that later changes cannot reach. */
export const driverCopy = (n: DriverNode): DriverNode => JSON.parse(JSON.stringify(n)) as DriverNode;

/** Bring `n` level with `to`, IN PLACE: the screens hold the object. What
 *  was changed on it since `from` stays. */
export function levelDriver(n: DriverNode, from: DriverNode, to: DriverNode): void {
  const next = mergeDriver(from, n, to);
  for (const k of [...FIELDS, "format", "values", "history"] as const) (n as unknown as Record<string, unknown>)[k] = next[k];
}
