// The org on the action row (Ben, 2026-11-25, programme E13: "we need to
// assume there are going to be 1000s of actions"). The hub's organisation
// scope read EVERY open action and matched assignees to the roster in the
// browser, because neither half of "assigned to people who sit here" was
// a column the server could filter on. Two stamps put it on the row:
//
//   ben_assigneeorgs — where the action's assignees sit. For each: the
//     site, its department and its area. An action shared across orgs
//     carries each org once.
//   ben_raisedorg — where it was raised: the org of its board, its
//     initiative or its priority, the same three.
//
// A stamp is "|~|token|token|", so `contains(col,'|p1a2…|')` can never
// match half a token. A TOKEN IS THE PLACE'S ID (Ben, 2026-12-30: "why
// wouldn't the stamps use IDs rather than names?"): a rename writes to no
// action. Only a level nobody knows stands by its names ("Weipa>Old
// shed"), until somebody says what it is now. "~" marks a stamp made this
// way; one without it is from before the ids, all names, and is found by
// the names until "Re-stamp actions" has run. "|~|" = stamped, nobody
// placed. EMPTY = never stamped.
//
// PURE. The store (store/actionOrgs.ts, store/actions.ts) writes and
// reads with these.

import { orgRef } from "../../../shared/schema/orgAddress";
import type { PlaceBook } from "../../../shared/schema/places";

export interface OrgPlace {
  site: string;
  department: string;
  area: string;
}

/** The mark of a stamp made of ids. */
export const ID_STAMP = "|~|";
/** Nobody placed / no home: stamped, with nothing to find. */
export const NO_ORG_STAMP = ID_STAMP;
export const ASSIGNEE_STAMP_MAX = 4000;
export const RAISED_STAMP_MAX = 1000;

/** A name as a token part: the two separators can never be in it. */
const part = (s: string): string => s.replace(/[|>]/g, " ").replace(/\s+/g, " ").trim();

/** One org as names, widest first: site · site>department ·
 *  site>department>area. Nothing for a place with no site. */
export function nameTokens(p: Partial<OrgPlace> | null | undefined): string[] {
  const out: string[] = [];
  for (const name of [p?.site, p?.department, p?.area]) {
    const x = part(name ?? "");
    if (x === "") break;
    out.push(out.length === 0 ? x : `${out[out.length - 1]}>${x}`);
  }
  return out;
}

/** One org's tokens, widest first: each level's id, or its names where
 *  nobody knows it. */
export function orgTokens(p: Partial<OrgPlace> | null | undefined, book: PlaceBook): string[] {
  const at = [p?.site ?? "", p?.department ?? "", p?.area ?? ""];
  return nameTokens(p).map((names, i) => book.placeOf(orgRef("", at[0], i > 0 ? at[1] : "", i > 1 ? at[2] : ""))?.id ?? names);
}

/** Every org's tokens → the stored stamp: each once, every org's site
 *  first, so a stamp cut to its column always keeps what the site scope
 *  needs. */
export function makeStamp(orgs: string[][], max: number): string {
  const ordered = [0, 1, 2].flatMap((level) => orgs.flatMap((o) => (o[level] ?? "" ? [o[level]] : [])));
  let out = ID_STAMP;
  for (const t of new Set(ordered)) {
    if (out.length + t.length + 1 > max) break;
    out += `${t}|`;
  }
  return out;
}

/** Where an action's assignees sit. `placeOf`: the roster's placement of
 *  a person, or null (not on the roster, no site, a typed name). */
export function assigneeStamp(assignees: { whoId: string }[], placeOf: (whoId: string) => Partial<OrgPlace> | null, book: PlaceBook): string {
  return makeStamp(
    assignees.map((a) => (a.whoId !== "" ? orgTokens(placeOf(a.whoId), book) : [])),
    ASSIGNEE_STAMP_MAX
  );
}

/** Where an action was raised: its home org, or none. */
export function raisedStamp(home: Partial<OrgPlace> | null, book: PlaceBook): string {
  return makeStamp([orgTokens(home, book)], RAISED_STAMP_MAX);
}

/** What an organisation scope looks for, at its narrowest level: the id,
 *  and the names for a stamp from before the ids. None for the whole
 *  company (no site: every action, nothing to filter on). */
export function scopeTokens(scope: Partial<OrgPlace>, book: PlaceBook): string[] {
  return [...new Set([orgTokens(scope, book).pop(), nameTokens(scope).pop()].filter((t): t is string => t !== undefined))];
}

/** What a filter searches a stamp for. */
export function stampNeedle(token: string): string {
  return `|${token}|`;
}

/** Has this row ever been stamped? */
export function isStamped(stamp: string | null | undefined): boolean {
  return (stamp ?? "").trim() !== "";
}
