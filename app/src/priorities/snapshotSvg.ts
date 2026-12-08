// The Priorities card's tile snapshot (§8), in a module of its own so it
// can be tested: prioritiesScreen.ts loads the stores, and a test cannot.

import { textOn } from "../../../shared/tokens";

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Tile snapshot (§8): vision band, objective headings and status edges
 *  only — no metric text, unreadable at tile size. Pure. */
export function prioritiesSnapshotSvg(
  title: string,
  vision: string,
  columns: { name: string; color: string; pillar?: string; edges: string[] }[]
): string {
  const W = 480;
  const H = 320;
  const n = Math.max(1, Math.min(columns.length, 6));
  const gap = 8;
  const left = 16;
  const colW = (W - left * 2 - gap * (n - 1)) / n;
  const parts: string[] = [];
  parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  parts.push(`<text x="16" y="30" font-size="18" font-weight="600" fill="#111" font-family="system-ui, sans-serif">${esc(title.slice(0, 44))}</text>`);
  parts.push(`<rect x="16" y="44" width="${W - 32}" height="34" rx="6" fill="${vision !== "" ? "#26241f" : "#f4f1ea"}"/>`);
  parts.push(
    `<text x="${W / 2}" y="66" text-anchor="middle" font-size="13" font-weight="600" fill="${vision !== "" ? "#fff" : "#8b8478"}" font-family="system-ui, sans-serif">${esc((vision || "No vision statement set").slice(0, 70))}</text>`
  );
  // ONE header a pillar (report 12, 2026-12-08): its bar across its
  // columns, and its sub-pillars named small inside it when it has more
  // than one. `color` is the pillar's.
  const shown = columns.slice(0, 6);
  const groups: { from: number; count: number }[] = [];
  shown.forEach((c, i) => {
    const last = groups[groups.length - 1];
    const prev = last ? shown[last.from] : null;
    if (last && prev && c.pillar !== undefined && prev.pillar === c.pillar && prev.color === c.color) last.count++;
    else groups.push({ from: i, count: 1 });
  });
  const fit = (text: string, width: number, px: number): string => {
    const max = Math.max(3, Math.floor(width / (px * 0.56)));
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  for (const g of groups) {
    const first = shown[g.from];
    const x = left + g.from * (colW + gap);
    const w = g.count * colW + (g.count - 1) * gap;
    const fill = first.color || "#6d675c";
    const ink = textOn(fill);
    const multi = g.count > 1;
    // a column with no pillar named (an older caller) keeps its own name
    const head = first.pillar !== undefined ? first.pillar || "—" : first.name;
    parts.push(`<rect x="${x}" y="92" width="${w}" height="40" rx="5" fill="${esc(fill)}"/>`);
    parts.push(`<text x="${x + w / 2}" y="${multi ? 108 : 116}" text-anchor="middle" font-size="11" font-weight="700" fill="${ink}" font-family="system-ui, sans-serif">${esc(fit(head, w - 10, 11))}</text>`);
    if (multi) {
      for (let k = 0; k < g.count; k++) {
        const cx = x + k * (colW + gap) + colW / 2;
        parts.push(`<text x="${cx}" y="124" text-anchor="middle" font-size="8.5" fill="${ink}" fill-opacity="0.85" font-family="system-ui, sans-serif">${esc(fit(shown[g.from + k].name, colW - 6, 8.5))}</text>`);
      }
    }
  }
  shown.forEach((c, i) => {
    const x = left + i * (colW + gap);
    c.edges.slice(0, 5).forEach((edge, j) => {
      const y = 142 + j * 32;
      parts.push(`<rect x="${x}" y="${y}" width="${colW}" height="26" rx="4" fill="#faf8f4" stroke="#e4dfd6"/>`);
      parts.push(`<rect x="${x}" y="${y}" width="4" height="26" rx="2" fill="${esc(edge || "#9a948a")}"/>`);
    });
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
}
