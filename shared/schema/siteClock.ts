// A site's own clock (Ben, 2027-01-01). A meeting runs by the clock of its
// ritual's site: whether it is past, still to start, locked, or today's is
// asked of THAT clock, never of the device in front of somebody in another
// zone. Everything else that says "today" (a due date, a message, a health
// check, a metric) is the person's own day and does not come here.
//
// Two kinds of value, and no third:
//
//  - a WALL time, "2027-01-01T07:00": what the clock on the wall of the
//    site reads. Meetings are stored so (with a "Z" that means nothing);
//  - a MOMENT, in milliseconds.
//
// `nowAt` gives the present as a Date whose LOCAL fields read as the
// site's clock: the meeting rules (recurrence.ts, meetingTime.ts) build
// their dates from wall times the same way, so the two compare as they are.
//
// A zone is a name from the browser's own list ("Australia/Hobart"). None,
// or words that are no such name, is the person's own clock, as before.
//
// Pure: no DOM, no store.

const clocks = new Map<string, Intl.DateTimeFormat | null>();

/** The zone's clock; null for none. "EST" is refused though a browser takes
 *  it: it is five hours BEHIND London, and somebody in Sydney types it. */
function clockOf(zone: string): Intl.DateTimeFormat | null {
  const name = zone.trim();
  if (!name.includes("/")) return null;
  let c = clocks.get(name);
  if (c === undefined) {
    try {
      c = new Intl.DateTimeFormat("en-US", {
        timeZone: name,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      c = null;
    }
    clocks.set(name, c);
  }
  return c;
}

/** Is this the name of a zone? */
export const isZone = (zone: string): boolean => clockOf(zone) !== null;

/** [year, month 1-12, day, hour, minute, second] on the zone's clock. */
function fieldsAt(c: Intl.DateTimeFormat, ms: number): number[] {
  const at: Record<string, number> = {};
  for (const p of c.formatToParts(new Date(ms))) at[p.type] = Number(p.value);
  return [at.year, at.month, at.day, at.hour, at.minute, at.second];
}

/** The present (or `ms`) as a Date whose local fields read as the zone's
 *  clock. */
export function nowAt(zone: string, ms: number = Date.now()): Date {
  const c = clockOf(zone);
  if (!c) return new Date(ms);
  const [y, mo, d, h, mi, s] = fieldsAt(c, ms);
  return new Date(y, mo - 1, d, h, mi, s);
}

const pad = (v: number): string => String(v).padStart(2, "0");
const wallOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "2027-01-01": the day it is at the zone. */
export const todayAt = (zone: string, ms: number = Date.now()): string => wallOf(nowAt(zone, ms)).slice(0, 10);

/** The moment a wall time names at the zone; NaN when it names none. In the
 *  hour a clock change skips, the moment it skips to. */
export function momentOf(wall: string, zone: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(wall);
  if (!m) return NaN;
  const [y, mo, d, h, mi] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)];
  const c = clockOf(zone);
  if (!c) return new Date(y, mo - 1, d, h, mi).getTime();
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const offset = (ms: number): number => {
    const f = fieldsAt(c, ms);
    return Date.UTC(f[0], f[1] - 1, f[2], f[3], f[4], f[5]) - ms;
  };
  // the offset in force at the moment itself, not at its guess: the two
  // differ for the hours around a change
  return asUtc - offset(asUtc - offset(asUtc));
}

export interface Here {
  /** "2027-01-01" */
  date: string;
  /** "06:00" */
  time: string;
}

/** A site's wall time on the person's own clock; null where the two read
 *  the same then, or the site has no zone. `viewer`: for the tests. */
export function hereOf(wall: string, zone: string, viewer = ""): Here | null {
  if (!isZone(zone) || wall.length < 16) return null;
  const ms = momentOf(wall, zone);
  if (Number.isNaN(ms)) return null;
  const mine = wallOf(nowAt(viewer, ms));
  if (mine === wall.slice(0, 16).replace(" ", "T")) return null;
  return { date: mine.slice(0, 10), time: mine.slice(11, 16) };
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "06:00 yours", and its day where that is another: "Thu 17:00 yours". */
export function yoursWords(wall: string, here: Here): string {
  if (here.date === wall.slice(0, 10)) return `${here.time} yours`;
  const [y, m, d] = here.date.split("-").map(Number);
  return `${DAYS[new Date(y, m - 1, d).getDay()]} ${here.time} yours`;
}

/** What follows a meeting's time where the clocks differ: " Bell Bay ·
 *  06:00 yours"; "" where they do not. */
export function clockWords(wall: string, zone: string, site: string): string {
  const here = hereOf(wall, zone);
  return here ? ` ${site} · ${yoursWords(wall, here)}` : "";
}
