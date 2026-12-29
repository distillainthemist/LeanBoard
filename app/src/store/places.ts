// The places as they stand (2026-12-29): one small table, read once and
// remembered, asked by every read of a record that sits somewhere
// (`placed.ts`). The rule is shared/schema/places.ts.

import type { Ben_ltkplaces } from "../generated/models/Ben_ltkplacesModel";
import { Ben_ltkplacesService } from "../generated/services/Ben_ltkplacesService";
import { NO_PLACES, Place, PlaceBook } from "../../../shared/schema/places";
import { parseWas } from "../../../shared/schema/namedIds";
import { ORG_LEVELS, OrgLevel } from "../../../shared/schema/orgAddress";
import { PRIORITY_KEY_PREFIX, orgMark } from "../../../shared/schema/actionLinks";
import { bumpChange, memoRead } from "./changes";
import { allWhere, eachTogether, eq, upsertWhere } from "./dv";

export const PLACES_TOPIC = "places";

/** What is remembered with names in it: a place that changed drops them
 *  all, or a list read a moment ago would keep the old name a minute. */
const NAMED_TOPICS = ["settings", "orgtree", "teams", "rosters", "boards", "people", "priorities", "initiatives", "templates", "messages", "messageMarks", "drivers", "processes", "health", "problemorder", "actions"];

function fromRow(r: Ben_ltkplaces): Place | null {
  const level = r.ben_level as OrgLevel;
  if (!r.ben_placeid || !ORG_LEVELS.includes(level)) return null;
  let was: string[] = [];
  try {
    was = parseWas(JSON.parse(r.ben_wasjson || "[]"));
  } catch {
    // unreadable: the place stands under its name of today
  }
  return { id: r.ben_placeid, parentId: r.ben_parentid ?? "", level, name: r.ben_name ?? "", was, archived: r.ben_isarchived === true, kept: r.ben_keptjson ?? "" };
}

let latest = NO_PLACES;

/** Every place. A read that fails answers none, and every record then
 *  shows the names it holds, as before there were ids: a screen never
 *  waits on this or fails for it. */
export function places(): Promise<PlaceBook> {
  return memoRead(PLACES_TOPIC, "all", async () => {
    latest = new PlaceBook((await allWhere(Ben_ltkplacesService.getAll)).flatMap((r) => fromRow(r) ?? []));
    return latest;
  }).catch((err) => {
    console.warn("places could not be read; names stand as stored", err);
    return latest;
  });
}

/** The same, read now: before a place is changed. It throws. */
export async function placesAfresh(): Promise<PlaceBook> {
  bumpChange(PLACES_TOPIC);
  latest = new PlaceBook((await allWhere(Ben_ltkplacesService.getAll)).flatMap((r) => fromRow(r) ?? []));
  return latest;
}

/** The places as last read, for a rule that cannot wait. */
export const placesNow = (): PlaceBook => latest;

/** Forget every remembered read with a place's name in it. */
export function dropNames(): void {
  for (const t of [PLACES_TOPIC, ...NAMED_TOPICS]) bumpChange(t);
}

/** Write places, parents before what is under them. */
export async function savePlaces(list: Place[]): Promise<void> {
  try {
    for (const level of ORG_LEVELS)
      await eachTogether(
        list.filter((p) => p.level === level),
        (p) =>
          upsertWhere(Ben_ltkplacesService, eq("ben_placeid", p.id), (r) => r.ben_ltkplaceid, {
            ben_placeid: p.id,
            ben_name: p.name,
            ben_parentid: p.parentId,
            ben_level: p.level,
            ben_wasjson: p.was.length > 0 ? JSON.stringify(p.was) : "",
            ben_isarchived: p.archived,
            ben_keptjson: p.kept,
          })
      );
  } finally {
    dropNames();
  }
}

let marks: { of: PlaceBook; now: Map<string, string> } = { of: NO_PLACES, now: new Map() };

/** The key of an action raised on a priority, as it would be made today.
 *  It holds a MARK of the organisation's names on the day it was raised
 *  (`orgMark`), so a rename would have hidden the action. */
export function actionKeyNow(instanceId: string, book: PlaceBook): string {
  if (!instanceId.startsWith(PRIORITY_KEY_PREFIX) || book.empty) return instanceId;
  if (marks.of !== book) {
    const now = new Map<string, string>();
    const all = book.list.map((p) => book.keysOf(book.address(p)).map(orgMark));
    for (const [today, ...before] of all) for (const m of before) if (!now.has(m)) now.set(m, today);
    // a name in use today is nobody's earlier one
    for (const [today] of all) now.set(today, today);
    marks = { of: book, now };
  }
  const at = instanceId.indexOf("@");
  const to = at < 0 ? undefined : marks.now.get(instanceId.slice(at + 1));
  return to === undefined ? instanceId : instanceId.slice(0, at + 1) + to;
}
