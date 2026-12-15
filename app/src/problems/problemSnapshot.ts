// The Problems card's PICTURE (cards proposal 2026-12-15, piece 3, stage
// B): how many are open, how many are late, and the first few issues
// with their status — for the card's tile and for a closed meeting. The
// opened card is always the LIVE list (walk item 8); the picture is the
// record of the day. Pure; hand-built SVG, so no page stylesheet has to
// travel with it (the Metrics card's precedent, `metricsSnapshot.ts`).

import type { ActionPdca } from "../../../shared/schema/actions";

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fit = (text: string, max: number): string => (text.length > max ? `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…` : text);

export interface SnapshotProblem {
  no: string;
  issue: string;
  who: string;
  due: string;
  pdca: ActionPdca;
  late: boolean;
  /** It carries a flag: ⚑ before its number. */
  flagged?: boolean;
}

export interface ProblemsSnapshot {
  org: string;
  open: number;
  late: number;
  /** How many carry a flag (0 or absent = none said). */
  flagged?: number;
  backlog: number;
  /** The working list's first rows, in its order. */
  rows: SnapshotProblem[];
}

/** The most rows a picture holds. */
export const SNAPSHOT_PROBLEMS = 6;

/** A PDCA disc, drawn: plan an empty ring, do a quarter, check a half,
 *  act three quarters, closed full, on hold a ring with a bar. */
function disc(cx: number, cy: number, pdca: ActionPdca): string {
  const r = 7;
  const ring = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" stroke="#26241f" stroke-width="1.4"/>`;
  if (pdca === "hold") return `${ring}<rect x="${cx - 3.5}" y="${cy - 1.2}" width="7" height="2.4" fill="#26241f"/>`;
  const quarters = pdca === "plan" ? 0 : pdca === "do" ? 1 : pdca === "check" ? 2 : pdca === "act" ? 3 : 4;
  if (quarters === 0) return ring;
  if (quarters === 4) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#26241f"/>`;
  const a = (quarters / 4) * 2 * Math.PI;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  return `${ring}<path d="M${cx} ${cy} L${cx} ${cy - r} A${r} ${r} 0 ${quarters > 2 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z" fill="#26241f"/>`;
}

/** The picture: 480 × 320, as the other cards' tiles. */
export function problemsSnapshotSvg(s: ProblemsSnapshot): string {
  const W = 480;
  const H = 320;
  const font = 'font-family="system-ui, sans-serif"';
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#ffffff"/>`];
  const counts = [`${s.open} open`, ...(s.late > 0 ? [`${s.late} late`] : []), ...((s.flagged ?? 0) > 0 ? [`⚑ ${s.flagged}`] : []), ...(s.backlog > 0 ? [`${s.backlog} in backlog`] : [])].join(" · ");
  parts.push(`<text x="16" y="28" font-size="17" font-weight="700" fill="#26241f" ${font}>${esc(fit(s.org, 22))}</text>`);
  parts.push(`<text x="${W - 16}" y="28" text-anchor="end" font-size="13" fill="${s.late > 0 ? "#a4262c" : "#6d675c"}" ${font}>${esc(counts)}</text>`);
  parts.push(`<line x1="16" y1="40" x2="${W - 16}" y2="40" stroke="#d9d3c8"/>`);
  if (s.rows.length === 0) {
    parts.push(`<text x="${W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-size="15" fill="#8b8478" ${font}>No open problems</text>`);
  } else {
    const shown = s.rows.slice(0, SNAPSHOT_PROBLEMS);
    const rowH = 44;
    shown.forEach((r, n) => {
      const y = 44 + n * rowH;
      if (n > 0) parts.push(`<line x1="16" y1="${y}" x2="${W - 16}" y2="${y}" stroke="#eceae5"/>`);
      parts.push(disc(27, y + 22, r.pdca));
      parts.push(`<text x="44" y="${y + 19}" font-size="14" font-weight="600" fill="#26241f" ${font}>${esc(fit(r.issue, 50))}</text>`);
      const sub = [`${r.flagged === true ? "⚑ " : ""}${r.no}`, ...(r.who !== "" ? [r.who] : []), ...(r.due !== "" ? [`due ${r.due}`] : [])].join(" · ");
      parts.push(`<text x="44" y="${y + 35}" font-size="11.5" fill="${r.late ? "#a4262c" : "#6d675c"}" ${font}>${esc(fit(sub, 62))}</text>`);
    });
    const more = s.open - s.backlog - shown.length;
    if (more > 0) parts.push(`<text x="16" y="${H - 8}" font-size="11.5" fill="#8b8478" ${font}>and ${more} more</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join("")}</svg>`;
}

/** A short mark of a picture: the card saves only when it has changed. */
export function pictureMark(svg: string): string {
  let h = 5381;
  for (let i = 0; i < svg.length; i++) h = ((h << 5) + h + svg.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
