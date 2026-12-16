// The Messages card's PICTURE (cards proposal 2026-12-15, piece 4, stage
// E): how many messages are running, how many are overdue, and the
// first few with how much of their branch has signed — for the card's
// tile and for a closed meeting. The opened card is always the LIVE
// list (walk item 8); the picture is the record of the day. Pure;
// hand-built SVG, so no page stylesheet has to travel with it (the
// Problems card's precedent, `problemSnapshot.ts`).

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fit = (text: string, max: number): string => (text.length > max ? `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…` : text);

export interface SnapshotMessage {
  due: string;
  line: string;
  /** Everything this card shows of it: signed, of owed. */
  signed: number;
  owed: number;
  late: boolean;
  /** Not started yet: its start day, "" once it has. */
  starts: string;
}

export interface MessagesSnapshot {
  org: string;
  /** Started and running. */
  count: number;
  overdue: number;
  waiting: number;
  rows: SnapshotMessage[];
  colours: { good: string; issue: string; neutral: string };
}

/** The most rows a picture holds. */
export const SNAPSHOT_MESSAGES = 6;

/** The picture: 480 × 320, as the other cards' tiles. */
export function messagesSnapshotSvg(s: MessagesSnapshot): string {
  const W = 480;
  const H = 320;
  const font = 'font-family="system-ui, sans-serif"';
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#ffffff"/>`];
  const counts = [`${s.count} ${s.count === 1 ? "message" : "messages"}`, ...(s.overdue > 0 ? [`${s.overdue} overdue`] : []), ...(s.waiting > 0 ? [`${s.waiting} not started`] : [])].join(" · ");
  parts.push(`<text x="16" y="28" font-size="17" font-weight="700" fill="#26241f" ${font}>${esc(fit(s.org, 22))}</text>`);
  parts.push(`<text x="${W - 16}" y="28" text-anchor="end" font-size="13" fill="${s.overdue > 0 ? s.colours.issue : "#6d675c"}" ${font}>${esc(counts)}</text>`);
  parts.push(`<line x1="16" y1="40" x2="${W - 16}" y2="40" stroke="#d9d3c8"/>`);
  if (s.rows.length === 0) {
    parts.push(`<text x="${W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-size="15" fill="#8b8478" ${font}>No messages</text>`);
  } else {
    const shown = s.rows.slice(0, SNAPSHOT_MESSAGES);
    const rowH = 44;
    const barW = 96;
    shown.forEach((r, n) => {
      const y = 44 + n * rowH;
      const waiting = r.starts !== "";
      if (n > 0) parts.push(`<line x1="16" y1="${y}" x2="${W - 16}" y2="${y}" stroke="#eceae5"/>`);
      parts.push(`<text x="16" y="${y + 19}" font-size="14" font-weight="${waiting ? 400 : 600}" fill="${waiting ? "#8b8478" : "#26241f"}" ${font}>${esc(fit(r.line, 40))}</text>`);
      parts.push(`<text x="16" y="${y + 35}" font-size="11.5" fill="${r.late ? s.colours.issue : "#6d675c"}" ${font}>${esc(waiting ? `starts ${r.starts} · due ${r.due}` : `due ${r.due}${r.late ? " · overdue" : ""}`)}</text>`);
      if (r.owed > 0) {
        const x = W - 16 - barW;
        const done = r.signed >= r.owed;
        const tone = done ? s.colours.good : r.late ? s.colours.issue : "#26241f";
        parts.push(`<text x="${W - 16}" y="${y + 19}" text-anchor="end" font-size="12.5" font-weight="600" fill="${tone}" ${font}>${r.signed} of ${r.owed}</text>`);
        parts.push(`<rect x="${x}" y="${y + 27}" width="${barW}" height="5" rx="2.5" fill="#e6e2da"/>`);
        const w = Math.round((barW * Math.min(r.signed, r.owed)) / r.owed);
        if (w > 0) parts.push(`<rect x="${x}" y="${y + 27}" width="${w}" height="5" rx="2.5" fill="${s.colours.good}"/>`);
      }
    });
    const more = s.count + s.waiting - shown.length;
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
