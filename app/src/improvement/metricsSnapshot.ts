// The Metrics card's PICTURE (cards proposal 2026-12-15, piece 2). On an
// initiative's board the card is always live and never needed one. On a
// MEETING board its tile and a closed meeting show a stored picture, as
// every other card's do — so this card draws one: each metric as a row,
// its state, its name, its latest value against the target, and the tail
// of its trend. Pure, so it can be tested; hand-built SVG, so no page
// stylesheet has to travel with it (the Priorities card's precedent,
// `priorities/snapshotSvg.ts`).

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface SnapshotMetric {
  name: string;
  /** What to show for the latest reading ("" = none yet). */
  display: string;
  unit: string;
  target: number | null;
  /** The state's colour, or "" for none. */
  color: string;
  /** The last readings, oldest first (numbers only; may be empty). */
  tail: number[];
}

/** The most rows a picture holds — the card's own limit. */
export const SNAPSHOT_ROWS = 8;

const fit = (text: string, max: number): string => (text.length > max ? `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…` : text);

const num = (n: number): string => {
  const a = Math.abs(n);
  return a >= 1000 ? Math.round(n).toLocaleString("en") : a >= 100 ? n.toFixed(0) : a >= 10 ? n.toFixed(1).replace(/\.0$/, "") : n.toFixed(2).replace(/\.?0+$/, "");
};

/** The picture: 480 × 320, as the other cards' tiles. `asOf` is the
 *  meeting's date when the card shows a past meeting ("" = today). */
export function metricsSnapshotSvg(metrics: SnapshotMetric[], asOf = ""): string {
  const W = 480;
  const H = 320;
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#ffffff"/>`];
  const font = 'font-family="system-ui, sans-serif"';
  if (metrics.length === 0) {
    parts.push(`<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="15" fill="#8b8478" ${font}>No metrics on this card yet</text>`);
  } else {
    const shown = metrics.slice(0, SNAPSHOT_ROWS);
    const top = asOf !== "" ? 34 : 14;
    if (asOf !== "") parts.push(`<text x="16" y="22" font-size="12" fill="#8b8478" ${font}>As at ${esc(asOf)}</text>`);
    const rowH = Math.min(58, (H - top - 10) / shown.length);
    const big = rowH >= 44;
    shown.forEach((m, i) => {
      const y = top + i * rowH;
      const mid = y + rowH / 2;
      if (i > 0) parts.push(`<line x1="16" y1="${y.toFixed(1)}" x2="${W - 16}" y2="${y.toFixed(1)}" stroke="#eceae5"/>`);
      parts.push(`<circle cx="26" cy="${mid.toFixed(1)}" r="6" fill="${m.color !== "" ? esc(m.color) : "#d8d3c8"}"/>`);
      parts.push(`<text x="42" y="${(mid + 5).toFixed(1)}" font-size="${big ? 15 : 13}" font-weight="600" fill="#26241f" ${font}>${esc(fit(m.name, big ? 24 : 26))}</text>`);
      // the tail of the trend, between the name and the value
      const sx = 250;
      const sw = 96;
      const sh = Math.min(26, rowH - 14);
      if (m.tail.length >= 2) {
        const lo = Math.min(...m.tail);
        const hi = Math.max(...m.tail);
        const span = hi - lo || 1;
        const pts = m.tail.map((v, k) => `${(sx + (k / (m.tail.length - 1)) * sw).toFixed(1)},${(mid + sh / 2 - ((v - lo) / span) * sh).toFixed(1)}`);
        parts.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="#6d675c" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`);
        const last = pts[pts.length - 1].split(",");
        parts.push(`<circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${m.color !== "" ? esc(m.color) : "#6d675c"}"/>`);
      }
      const value = m.display !== "" ? `${m.display}${m.unit !== "" && /\d$/.test(m.display) ? ` ${m.unit}` : ""}` : "—";
      parts.push(`<text x="${W - 16}" y="${(mid + (m.target !== null && big ? -1 : 5)).toFixed(1)}" text-anchor="end" font-size="${big ? 16 : 13}" font-weight="600" fill="#26241f" ${font}>${esc(fit(value, 14))}</text>`);
      if (m.target !== null && big) {
        parts.push(`<text x="${W - 16}" y="${(mid + 15).toFixed(1)}" text-anchor="end" font-size="11" fill="#8b8478" ${font}>target ${esc(num(m.target))}</text>`);
      }
    });
    if (metrics.length > shown.length) {
      parts.push(`<text x="${W - 16}" y="${H - 6}" text-anchor="end" font-size="11" fill="#8b8478" ${font}>+${metrics.length - shown.length} more</text>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join("")}</svg>`;
}

/** A value for the picture's right-hand column. */
export const snapshotNumber = num;

/** The day a card shows: a PAST meeting's own date, or "" for today —
 *  today's meeting and one not yet held read up to today, since there is
 *  nothing later to show. `when` is the occurrence's scheduled datetime
 *  ("" = no meeting: an initiative's board, a template). */
export function asAtDay(when: string, today: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.test(when) ? when.slice(0, 10) : "";
  return day !== "" && day < today ? day : "";
}

/** A short mark of a picture, to tell whether it changed (not security). */
export function pictureMark(svg: string): string {
  let h = 5381;
  for (let i = 0; i < svg.length; i++) h = ((h << 5) + h + svg.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
