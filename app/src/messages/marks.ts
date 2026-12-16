// What HAPPENS to a message at an organisation (cards proposal
// 2026-12-15, piece 4): a MARK, one row of `ben_ltkmessagemark`. Marks
// are only ever ADDED. What stands — where a message has been sent, who
// has signed off — is read here by folding them in time order, so two
// people acting in the same minute at separate meetings never overwrite
// each other.
//
//   to        a SEND: its organisations (keys) in `detail.orgs`; the
//             mark's own organisation is the one it was sent FROM
//   off       organisations taken off a send, the same shape
//   signed    the mark's organisation signed off as delivered, under
//             the asking in `detail.rev` (stage C)
//   unsigned  that sign-off taken back (stage C)
//   question / answer / feedback   the thread (stage D)
//   changed   its words were changed (stage E)
//
// The organisation that WROTE a message is always reached by it: it
// owes a sign-off too (walk item 4), and no send says so.
//
// Pure: no DOM, no store.

import { isDescendant, OrgRef, orgFromKey, orgKey, orgLevel, orgRef, sameOrg } from "../../../shared/schema/orgAddress";
import { hasStarted, isRunning, Message, Who, writtenAt } from "./model";

export type MarkKind = "to" | "off" | "signed" | "unsigned" | "question" | "answer" | "feedback" | "changed";
const KINDS: MarkKind[] = ["to", "off", "signed", "unsigned", "question", "answer", "feedback", "changed"];
export const markKindOf = (v: unknown): MarkKind | null => (KINDS.includes(v as MarkKind) ? (v as MarkKind) : null);

export interface MessageMark {
  rowId: string;
  messageId: string;
  kind: MarkKind;
  org: OrgRef;
  detail: Record<string, unknown>;
  by: Who;
  /** When (ISO): the order marks are folded in. */
  at: string;
}

export function parseMarkDetail(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = raw ? JSON.parse(raw) : {};
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const keysIn = (detail: Record<string, unknown>): string[] => (Array.isArray(detail.orgs) ? detail.orgs.filter((k): k is string => typeof k === "string" && k !== "") : []);
const inOrder = (marks: MessageMark[]): MessageMark[] => marks.slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

/** `key`'s organisation is `scope` itself or beneath it. */
export function keyWithin(key: string, scope: OrgRef): boolean {
  const o = orgFromKey(key);
  return sameOrg(o, scope) || isDescendant(o, scope);
}

/** Where a message stands SENT: each organisation it reaches (a key),
 *  with the organisation that sent it there. Its writer is always
 *  among them, sent by itself. */
export function reachOf(m: Pick<Message, "rowId" | "org">, marks: MessageMark[]): Map<string, string> {
  const home = orgKey(m.org);
  const reach = new Map<string, string>([[home, home]]);
  for (const k of inOrder(marks)) {
    if (k.messageId !== m.rowId) continue;
    if (k.kind === "to") for (const key of keysIn(k.detail)) if (key !== home) reach.set(key, orgKey(k.org));
    if (k.kind === "off") for (const key of keysIn(k.detail)) if (key !== home) reach.delete(key);
  }
  return reach;
}

/** Was it ever sent anywhere? A message that was is ENDED, never
 *  deleted, so what was signed stays on record. */
export const everSent = (m: Pick<Message, "rowId">, marks: MessageMark[]): boolean => marks.some((k) => k.messageId === m.rowId && k.kind === "to" && keysIn(k.detail).length > 0);

/** Is a message `here`'s concern at all — written there, or sent from
 *  above to it or to something beneath it? Messages travel DOWN only:
 *  one written beneath `here` is that organisation's own business, and
 *  a site's card is not a list of every note its teams wrote to
 *  themselves. */
export function concernsAt(m: Pick<Message, "org">, reach: ReadonlyMap<string, string>, here: OrgRef): boolean {
  if (writtenAt(m, here)) return true;
  if (isDescendant(m.org, here)) return false;
  for (const key of reach.keys()) if (keyWithin(key, here)) return true;
  return false;
}

/** Does a card at `here` list it? While it runs: its writer always;
 *  anyone else it concerns once it has STARTED — a level in between
 *  sees what passes through it. */
export function showsAt(m: Message, reach: ReadonlyMap<string, string>, here: OrgRef, today: string): boolean {
  if (!isRunning(m, today) || !concernsAt(m, reach, here)) return false;
  return writtenAt(m, here) || hasStarted(m, today);
}

export interface SiteTree {
  departments: { department: string; areas: string[] }[];
  teams: { department: string; area: string; team: string }[];
}

/** The organisations ONE LEVEL DOWN from `here`: a site's departments,
 *  a department's areas, an area's teams. A team has none. */
export function oneLevelDown(here: OrgRef, tree: SiteTree): OrgRef[] {
  switch (orgLevel(here)) {
    case "site":
      return tree.departments.map((d) => orgRef(here.company, here.site, d.department));
    case "department":
      return (tree.departments.find((d) => d.department === here.department)?.areas ?? []).map((a) => orgRef(here.company, here.site, here.department, a));
    case "area":
      return tree.teams.filter((t) => t.department === here.department && t.area === here.area).map((t) => orgRef(here.company, here.site, t.department, t.area, t.team));
    default:
      return [];
  }
}

/** EVERY organisation beneath `here`, in tree order. */
export function allBeneath(here: OrgRef, tree: SiteTree): OrgRef[] {
  const out: OrgRef[] = [];
  const walk = (o: OrgRef) => {
    for (const c of oneLevelDown(o, tree)) {
      out.push(c);
      walk(c);
    }
  };
  walk(here);
  return out;
}

/** The card's columns at `here`: the organisations one level down that
 *  at least one of the messages shown reaches (into, or beneath). A
 *  card never carries a column nothing was sent to. */
export function columnsFor(here: OrgRef, tree: SiteTree, reaches: ReadonlyMap<string, string>[]): OrgRef[] {
  return oneLevelDown(here, tree).filter((c) => reaches.some((r) => [...r.keys()].some((key) => keyWithin(key, c))));
}

/** The sign-offs OWED in a branch: every organisation the message
 *  reaches that is `branch` or beneath it (keys, in the reach's order). */
export const owedIn = (reach: ReadonlyMap<string, string>, branch: OrgRef): string[] => [...reach.keys()].filter((key) => keyWithin(key, branch));

/** …at `here` ALONE (the card's first column): one, or none. */
export const owedAt = (reach: ReadonlyMap<string, string>, here: OrgRef): string[] => (reach.has(orgKey(here)) ? [orgKey(here)] : []);

export interface SendPlan {
  /** Newly ticked: to be sent to. */
  add: string[];
  /** Unticked, and this organisation's to take off. */
  remove: string[];
}

/** What "Send down…" at `here` may NOT untick: organisations beneath it
 *  that a level ABOVE sent the message to. A level in between adds, and
 *  takes away only what it (or something beneath it) sent (walk item 3). */
export function lockedBeneath(reach: ReadonlyMap<string, string>, here: OrgRef): Set<string> {
  const out = new Set<string>();
  for (const [key, from] of reach) if (key !== orgKey(here) && keyWithin(key, here) && !keyWithin(from, here)) out.add(key);
  return out;
}

/** The ticks "Send down…" opens on at `here`: what the message reaches
 *  beneath it. */
export const ticksBeneath = (reach: ReadonlyMap<string, string>, here: OrgRef): Set<string> => new Set([...reach.keys()].filter((key) => key !== orgKey(here) && keyWithin(key, here)));

/** What saving the ticks does: the organisations to send to, and those
 *  to take off. Only organisations beneath `here` are ever touched, and
 *  nothing a level above sent is taken off. */
export function sendPlan(reach: ReadonlyMap<string, string>, here: OrgRef, ticks: ReadonlySet<string>, beneath: OrgRef[]): SendPlan {
  const allowed = new Set(beneath.map(orgKey));
  const locked = lockedBeneath(reach, here);
  const add = [...ticks].filter((key) => allowed.has(key) && !reach.has(key));
  const remove = [...ticksBeneath(reach, here)].filter((key) => !ticks.has(key) && !locked.has(key));
  return { add, remove };
}

export interface SignOff {
  by: Who;
  at: string;
  /** Who it was signed FOR, when the signer is not one of the
   *  organisation's owners ("Signed off by X for Y"); "" otherwise. */
  forWho: string;
  note: string;
}

/** Who has SIGNED OFF, by organisation key: the latest of each
 *  organisation's sign-offs and take-backs — and only a sign-off given
 *  under the message's CURRENT asking (`data.rev`), so a change of
 *  words that asks again needs nothing deleted (walk item 8). */
export function signedOf(m: Pick<Message, "rowId" | "data">, marks: MessageMark[]): Map<string, SignOff> {
  const out = new Map<string, SignOff>();
  for (const k of inOrder(marks)) {
    if (k.messageId !== m.rowId) continue;
    const key = orgKey(k.org);
    if (k.kind === "unsigned") out.delete(key);
    if (k.kind !== "signed") continue;
    const rev = typeof k.detail.rev === "number" ? k.detail.rev : 0;
    if (rev !== m.data.rev) continue;
    out.set(key, { by: k.by, at: k.at, forWho: typeof k.detail.forWho === "string" ? k.detail.forWho : "", note: typeof k.detail.note === "string" ? k.detail.note : "" });
  }
  return out;
}

/** A cell: the sign-offs owed in it, and how many are given. */
export interface Cell {
  owed: string[];
  signed: number;
}
export const cellOf = (owed: string[], signed: ReadonlyMap<string, SignOff>): Cell => ({ owed, signed: owed.filter((key) => signed.has(key)).length });

/** For whom a sign-off is recorded: the organisation's owners, when the
 *  person signing is not one of them ("Signed off by Kat for Priya");
 *  "" when they are, or when it has none. */
export function forWhoOf(owners: Who[], actor: Who): string {
  const real = owners.filter((o) => o.who !== "");
  if (real.length === 0 || real.some((o) => (o.whoId !== "" && o.whoId === actor.whoId) || o.who === actor.who)) return "";
  return real.length <= 2 ? real.map((o) => o.who).join(" and ") : `${real[0].who} and ${real.length - 1} others`;
}

/** Has everything a card at `here` shows of a message been signed? A
 *  message past its due date leaves that card once it has (walk item
 *  8) — a team's after its own sign-off, a site's when every branch is. */
export const allSignedAt = (reach: ReadonlyMap<string, string>, signed: ReadonlyMap<string, SignOff>, here: OrgRef): boolean => owedIn(reach, here).every((key) => signed.has(key));

/** Who is TOLD of a send (walk item 8): the organisations ONE LEVEL
 *  DOWN from where it was sent that the send reaches — into, or
 *  beneath. The levels below them hear at their own meetings; a site
 *  message must not open a panel addressed to a hundred people. */
export function toTell(added: string[], here: OrgRef, tree: SiteTree): OrgRef[] {
  return oneLevelDown(here, tree).filter((c) => added.some((key) => keyWithin(key, c)));
}

/** How many sign-offs stand on a message, under its current asking:
 *  what a change of its words asks about (walk item 8). */
export const signedCount = (m: Pick<Message, "rowId" | "data">, marks: MessageMark[]): number => signedOf(m, marks).size;
