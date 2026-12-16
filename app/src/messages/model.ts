// A CASCADED MESSAGE (cards proposal 2026-12-15, piece 4; walked
// 2026-12-16). Written at one organisation, sent to chosen
// organisations beneath it, signed off by each as delivered, with one
// thread of questions and feedback.
//
// ONE ROW A MESSAGE (`ben_ltkmessage`), however far it travels; it is
// never copied. The row holds only what its WRITER sets: the line, the
// details, the two dates, where and by whom it was written, and whether
// it was ended. Everything that happens to it at an organisation is a
// MARK (`ben_ltkmessagemark`, `marks.ts`) — rows that are only ever
// added, so two leaders signing off in the same minute at separate
// meetings never overwrite each other.
//
// A message is OPEN, as a problem is (walk item 1): nothing here asks
// who owns an organisation. It is CHANGED at the organisation that
// wrote it (walk item 8) — a rule of place, not of person.
//
// Pure: no DOM, no store.

import { OrgRef, orgKey, orgName, sameOrg } from "../../../shared/schema/orgAddress";
import { addDaysIso } from "../improvement/ganttWindow";

export type Who = { whoId: string; who: string };

export interface Message {
  /** The row's id; "" until it is saved. */
  rowId: string;
  /** One line: what the card's row shows. Required. */
  line: string;
  /** The words to be read out or passed on. Plain text, optional. */
  details: string;
  /** The day it goes out (yyyy-mm-dd). Before it, the message is on
   *  its writer's card only and nothing is owed (Ben, walk item 2: a
   *  message can be loaded ahead). Never written on the day: whether a
   *  message has started is READ from this date. */
  starts: string;
  /** Deliver by (yyyy-mm-dd). Required, on or after `starts`. */
  due: string;
  /** The organisation whose board it was written on. */
  org: OrgRef;
  by: Who;
  /** When it was written (ISO). */
  at: string;
  /** When it was ended by hand (ISO); "" while it runs. */
  endedAt: string;
  data: MessageData;
}

/** What else the row carries, in one JSON column — so a later field
 *  needs no column. */
export interface MessageData {
  /** Which asking this is. A change of words that ASKS AGAIN (walk
   *  item 8) raises it; a sign-off counts only for the asking it was
   *  given under, so nothing is deleted to ask again. */
  rev: number;
  endedBy: Who | null;
}

export const MAX_LINE = 200;
export const MAX_DETAILS = 20000;
/** Due opens this many days after Starts (walk item 2). */
export const DUE_AFTER_DAYS = 7;
/** A message this many days past its due date leaves every card,
 *  signed or not, and is found under Past messages: nobody briefs a
 *  message a season late, and a card's read must not grow for ever. */
export const STALE_AFTER_DAYS = 90;

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const isDay = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v);
export const dayOf = (v: unknown): string => (isDay(str(v).slice(0, 10)) ? str(v).slice(0, 10) : "");

export function parseMessageData(raw: string | null | undefined): MessageData {
  let o: Record<string, unknown> = {};
  try {
    const v: unknown = raw ? JSON.parse(raw) : {};
    if (v && typeof v === "object" && !Array.isArray(v)) o = v as Record<string, unknown>;
  } catch {
    /* an unreadable blob is an empty one */
  }
  const by = o.endedBy as Record<string, unknown> | null | undefined;
  const who = by && typeof by === "object" ? str(by.who).trim() : "";
  return {
    rev: typeof o.rev === "number" && Number.isFinite(o.rev) && o.rev > 0 ? Math.floor(o.rev) : 0,
    endedBy: who !== "" ? { whoId: str((by as Record<string, unknown>).whoId), who } : null,
  };
}

export function serializeMessageData(d: MessageData): string {
  return JSON.stringify({ ...(d.rev > 0 ? { rev: d.rev } : {}), ...(d.endedBy ? { endedBy: d.endedBy } : {}) });
}

/** A new message, as "＋ Message" opens it: it starts today and is due
 *  a week on. */
export function newMessage(org: OrgRef, by: Who, today: string): Message {
  return { rowId: "", line: "", details: "", starts: today, due: addDaysIso(today, DUE_AFTER_DAYS), org, by, at: "", endedAt: "", data: { rev: 0, endedBy: null } };
}

/** Due after Starts was changed in the form: it keeps its DISTANCE from
 *  Starts (a week, unless the person had set another), and never falls
 *  before it. */
export function dueFollowingStarts(wasStarts: string, wasDue: string, starts: string): string {
  if (!isDay(starts)) return wasDue;
  if (!isDay(wasStarts) || !isDay(wasDue) || wasDue < wasStarts) return addDaysIso(starts, DUE_AFTER_DAYS);
  const gap = Math.round((Date.UTC(+wasDue.slice(0, 4), +wasDue.slice(5, 7) - 1, +wasDue.slice(8, 10)) - Date.UTC(+wasStarts.slice(0, 4), +wasStarts.slice(5, 7) - 1, +wasStarts.slice(8, 10))) / 86400000);
  return addDaysIso(starts, gap);
}

export type MessageField = "line" | "starts" | "due";

/** What stops a message being saved, by field. */
export function messageErrors(m: Pick<Message, "line" | "starts" | "due">): Partial<Record<MessageField, string>> {
  const out: Partial<Record<MessageField, string>> = {};
  if (m.line.trim() === "") out.line = "Say what the message is.";
  if (!isDay(m.starts)) out.starts = "Pick the day it starts.";
  if (!isDay(m.due)) out.due = "Pick the day it is due.";
  else if (isDay(m.starts) && m.due < m.starts) out.due = "Due cannot be before it starts.";
  return out;
}

export const cleanLine = (v: string): string => v.replace(/\s+/g, " ").trim().slice(0, MAX_LINE);
export const cleanDetails = (v: string): string => v.replace(/\r\n/g, "\n").trim().slice(0, MAX_DETAILS);

/** Has it gone out? Read from the date, on every paint. */
export const hasStarted = (m: Pick<Message, "starts">, today: string): boolean => m.starts === "" || m.starts <= today;
export const isEnded = (m: Pick<Message, "endedAt">): boolean => m.endedAt !== "";
/** Past its due date. */
export const isPastDue = (m: Pick<Message, "due">, today: string): boolean => m.due !== "" && m.due < today;
/** Too old to brief: it leaves every card (`STALE_AFTER_DAYS`). */
export const isStale = (m: Pick<Message, "due">, today: string): boolean => m.due !== "" && addDaysIso(m.due, STALE_AFTER_DAYS) < today;
/** Still running: not ended by hand, and not gone stale. */
export const isRunning = (m: Pick<Message, "due" | "endedAt">, today: string): boolean => !isEnded(m) && !isStale(m, today);

/** Was it written at this organisation? Where a message is CHANGED,
 *  sent down and ended (walk item 8). */
export const writtenAt = (m: Pick<Message, "org">, org: OrgRef): boolean => sameOrg(m.org, org);

/** The first day a message's due date is read as a card's cut-off: a
 *  read of "what is running" asks for nothing due before this. */
export const runningSince = (today: string): string => addDaysIso(today, -STALE_AFTER_DAYS);

/** The card's order (walk item 8): what has started by its due date,
 *  soonest first; what has not started after it, by its start. */
export function orderMessages<T extends Pick<Message, "line" | "starts" | "due">>(list: T[], today: string): T[] {
  const rank = (m: T): number => (hasStarted(m, today) ? 0 : 1);
  const key = (m: T): string => (hasStarted(m, today) ? m.due : m.starts);
  return list.slice().sort((a, b) => rank(a) - rank(b) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.line.localeCompare(b.line)));
}

/** The words changed (walk item 8): its line or its details. A change
 *  of date is not a change of words. */
export function wordsChanged(before: Pick<Message, "line" | "details">, after: Pick<Message, "line" | "details">): boolean {
  return cleanLine(before.line) !== cleanLine(after.line) || cleanDetails(before.details) !== cleanDetails(after.details);
}

/** Past messages, newest first: ended by hand, or gone stale. (A
 *  message that left a card because everything on it was signed joins
 *  them in stage C, where sign-offs are read.) */
export function pastOf<T extends Pick<Message, "due" | "endedAt">>(list: T[], today: string): T[] {
  return list.filter((m) => !isRunning(m, today)).sort((a, b) => (a.due < b.due ? 1 : a.due > b.due ? -1 : 0));
}

/** Does a message match what was typed? Its line, details, writer and
 *  organisation are searched; every word must be found. */
export function matchesMessageSearch(m: Pick<Message, "line" | "details" | "by" | "org">, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) return true;
  const hay = [m.line, m.details, m.by.who, orgName(m.org)].join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** "from Weipa" on a row that was written elsewhere; "" on the card of
 *  the organisation that wrote it. */
export const fromMark = (m: Pick<Message, "org">, here: OrgRef): string => (sameOrg(m.org, here) ? "" : `from ${orgName(m.org)}`);

/** How far back Past messages reads what was SENT FROM ABOVE: a year
 *  of due dates. What an organisation wrote itself is listed for ever. */
export const PAST_REACH_DAYS = 365;

/** A message's own key for a list (its row, or its place while new). */
export const messageKey = (m: Pick<Message, "rowId" | "org" | "line">): string => m.rowId || `${orgKey(m.org)}|${m.line}`;
