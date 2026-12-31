// The finance pack pasted on Home → Value drivers: which plan and forecast
// each line gives which driver. Until 2026-12-31 a line was cut at every
// comma, so 2,000 pasted from Excel was stored as 2, "(500)" as 500 and
// "TBC" as 0. A figure that cannot be read is now never stored: it is
// listed, with what was read. Pure.

import { DriverNode, formatValue, isLeaf, isNumeric } from "./model";

/** A line's cells: at tabs where it has one (Excel), else at commas, with
 *  a cell in quotes kept whole. */
export function cellsOf(line: string): string[] {
  const quoted = (c: string): string => (/^"(.*)"$/.exec(c)?.[1] ?? c).replace(/""/g, '"').trim();
  if (line.includes("\t")) return line.split("\t").map((c) => quoted(c.trim()));
  return (line.match(/("(?:[^"]|"")*"|[^,])+|,(?=,|$)|^(?=,)/g) ?? []).map((c) => (c === "," ? "" : quoted(c.trim())));
}

/** A figure as a finance pack writes it: 2,000 · $1,950.50 · (500) · 85%.
 *  null = not a number. */
export function figureOf(text: string): number | null {
  let t = text.replace(/[$\s]/g, "").replace(/\u2212/g, "-");
  const negative = /^\((.+)\)$/.exec(t);
  if (negative) t = negative[1];
  t = t.replace(/%$/, "");
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return !Number.isFinite(n) || (negative && n < 0) ? null : negative ? -n : n;
}

export interface PackRow {
  node: DriverNode;
  /** As STORED; absent = left as it is. */
  plan?: number;
  forecast?: number;
}
export interface PackRead {
  rows: PackRow[];
  /** What is not stored, and why: a line each. */
  problems: string[];
}

export function readPack(text: string, nodes: DriverNode[]): PackRead {
  const out: PackRead = { rows: [], problems: [] };
  for (const line of text.split(/\r?\n/).map((l) => l.replace(/^ +| +$/g, "")).filter((l) => l.trim() !== "")) {
    // 100,200 with no space can be two figures or one, and it is not ours to say
    const either = line.includes("\t") ? null : /(?:^|[,\s$(-])(\d{1,3}(?:,\d{3})+)(?!\d)/.exec(line.replace(/"[^"]*"/g, ""));
    const [name = "", ...given] = cellsOf(line);
    const named = nodes.filter((n) => n.name.trim().toLowerCase() === name.trim().toLowerCase());
    const node = named[0];
    if (!node) out.problems.push(`${name || line}: no driver has this name.`);
    else if (named.length > 1) out.problems.push(`${name}: ${named.length} drivers have this name. Enter it on the driver itself.`);
    else if (!isNumeric(node)) out.problems.push(`${node.name}: it has states, not a number.`);
    else if (!isLeaf(nodes, node)) out.problems.push(`${node.name}: it is worked out from its formula.`);
    else if (either) out.problems.push(`${node.name}: “${either[1]}” can be one figure or two. Paste it from Excel, or put the figure in quotes.`);
    else if (given.slice(2).some((c) => c !== "")) out.problems.push(`${node.name}: more than a plan and a forecast (${given.join(" · ")}).`);
    else {
      const row: PackRow = { node };
      for (const [i, s] of (["plan", "forecast"] as const).entries()) {
        const cell = given[i] ?? "";
        if (cell === "") continue;
        const v = figureOf(cell);
        if (v === null) out.problems.push(`${node.name}, ${s}: “${cell}” is not a number.`);
        // a percent is typed as 85 and kept as 0.85, as the values grid does
        else row[s] = node.format.percent ? v / 100 : v;
      }
      if (row.plan !== undefined || row.forecast !== undefined) out.rows.push(row);
    }
  }
  return out;
}

/** "Saleable volume: plan 2,000 kL, forecast 1,950 kL" */
export function packWords(r: PackRow): string {
  // every decimal it will hold, whatever the driver shows
  const say = (v: number): string => {
    const shown = v * (r.node.format.percent ? 100 : 1);
    const decimals = Math.min(6, (String(Math.round(shown * 1e6) / 1e6).split(".")[1] ?? "").length);
    return formatValue(v, r.node.unit, { ...r.node.format, scale: "", decimals });
  };
  return `${r.node.name}: ${[r.plan !== undefined ? `plan ${say(r.plan)}` : "", r.forecast !== undefined ? `forecast ${say(r.forecast)}` : ""].filter((x) => x !== "").join(", ")}`;
}
