// WHEN A SIGN-OFF IS OVERDUE (cards proposal 2026-12-15, piece 4; walk
// item 6, Ben's choice 1): the due date has passed — and, for a team on
// a roster, the team has BEEN ON SHIFT on at least one day from the
// message's start up to yesterday. A team off for the whole of Starts
// to Due is overdue the day after its first shift back; nobody is
// marked late for being rostered off. Anything with no roster — a team
// with no pattern, every area, department and site — goes by the date.
//
// The roster is the site's own (`crewStateOn`, the one engine). Pure.

import { crewStateOn, parseLocalDate, parseRosterPattern, RosterBlock } from "../../../shared/schema/recurrence";
import { addDaysIso } from "../improvement/ganttWindow";
import { hasStarted, isPastDue, Message } from "./model";

/** A team's place on a pattern, ready to be asked about a day. */
export interface TeamRoster {
  blocks: RosterBlock[];
  base: Date;
  /** Its place's position in the pattern's rotation. */
  index: number;
  /** How many places the pattern has. */
  places: number;
}

/** A team's roster from its site pattern and its place; null when the
 *  team has none that can be read (no pattern, no base date, a place
 *  the pattern does not have): it then goes by the date. */
export function rosterFor(team: { pattern: string; place: string }, patterns: { id: string; pattern: string; baseDate: string; crews: string[] }[]): TeamRoster | null {
  if (team.pattern === "" || team.place.trim() === "") return null;
  const p = patterns.find((x) => x.id === team.pattern);
  if (!p) return null;
  const blocks = parseRosterPattern(p.pattern);
  const base = parseLocalDate(p.baseDate);
  const index = p.crews.findIndex((c) => c.trim().toLowerCase() === team.place.trim().toLowerCase());
  if (blocks.length === 0 || base === null || index < 0) return null;
  return { blocks, base, index, places: p.crews.length };
}

const dateOf = (iso: string): Date => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const cycleOf = (r: TeamRoster): number => r.blocks.reduce((a, b) => a + b.len, 0);

/** Was the team on shift (day or night) on any day from `from` to `to`,
 *  both included? A span of a whole cycle or more is answered from one
 *  cycle: the pattern repeats. */
export function hadShift(r: TeamRoster, from: string, to: string): boolean {
  if (to < from) return false;
  const cycle = cycleOf(r);
  if (cycle === 0) return false;
  for (let i = 0, day = from; i < cycle && day <= to; i++, day = addDaysIso(day, 1)) {
    if (crewStateOn(r.blocks, r.base, r.index, dateOf(day), r.places) !== "O") return true;
  }
  return false;
}

/** Is one organisation's sign-off overdue today? Never once signed, and
 *  never before the message has started. */
export function isOverdue(m: Pick<Message, "starts" | "due">, signed: boolean, today: string, roster: TeamRoster | null): boolean {
  if (signed || !hasStarted(m, today) || !isPastDue(m, today)) return false;
  if (roster === null) return true;
  return hadShift(roster, m.starts, addDaysIso(today, -1));
}

/** The team's next day on shift from `from` on, "" when none within a
 *  cycle: "Back on shift 6 Nov", for a team that is not overdue yet. */
export function nextShift(r: TeamRoster, from: string): string {
  const cycle = cycleOf(r);
  for (let i = 0, day = from; i < cycle; i++, day = addDaysIso(day, 1)) {
    if (crewStateOn(r.blocks, r.base, r.index, dateOf(day), r.places) !== "O") return day;
  }
  return "";
}
