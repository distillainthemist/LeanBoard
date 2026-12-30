// "Has anything changed?", asked cheaply (Ben, 2026-12-29: "any tab
// change does refresh, but in a way that looks for changes in background
// then updates vs full reload"). For each table a screen shows, ONE small
// request: the newest row's change time, and how many rows there are. A
// table neither has moved for is not read again; one that has is.
//
// - A row added or edited moves the newest time; a row DELETED moves the
//   count. Dataverse counts to 5,000 and no further, so past that a
//   deletion alone is not seen.
// - The first look costs nothing at load: it is compared with the moment
//   the screen began to load, ten minutes early, for clocks that differ
//   and for reads served from the 60-second memory.
// - Marks are taken BEFORE the tables are read, so a change made while
//   they are read is found at the next look.
// - A look that fails says "changed": reading again is the safe answer.

import { Ben_ltkactionsService } from "../generated/services/Ben_ltkactionsService";
import { Ben_ltkboardsService } from "../generated/services/Ben_ltkboardsService";
import { Ben_ltkcarddatasService } from "../generated/services/Ben_ltkcarddatasService";
import { Ben_ltkcardseriesesService } from "../generated/services/Ben_ltkcardseriesesService";
import { Ben_ltkinitiativesService } from "../generated/services/Ben_ltkinitiativesService";
import { Ben_ltkpeoplesService } from "../generated/services/Ben_ltkpeoplesService";
import { Ben_ltkpillarsService } from "../generated/services/Ben_ltkpillarsService";
import { Ben_ltkprioritiesService } from "../generated/services/Ben_ltkprioritiesService";
import { Ben_ltkpriorityassignmentsService } from "../generated/services/Ben_ltkpriorityassignmentsService";
import { Ben_ltkprocessnodesService } from "../generated/services/Ben_ltkprocessnodesService";
import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { Ben_ltkvaluedriversService } from "../generated/services/Ben_ltkvaluedriversService";
import { Ben_ltkdocflagsService } from "../generated/services/Ben_ltkdocflagsService";
import { Ben_ltkingestiontasksService } from "../generated/services/Ben_ltkingestiontasksService";
import { Ben_ltktemplatedocsService } from "../generated/services/Ben_ltktemplatedocsService";
import { Ben_ltkuatresultsService } from "../generated/services/Ben_ltkuatresultsService";
import { Ben_ltkuatrunsService } from "../generated/services/Ben_ltkuatrunsService";
import { READINGS_TOPIC } from "./changes";
import { SETTINGS_TOPIC } from "./config";
import { Marks, TableMark } from "./marks";

type Look = (o: { filter?: string; select?: string[]; orderBy?: string[]; top?: number; count?: boolean }) => Promise<{
  success?: boolean;
  data?: { modifiedon?: string }[];
  count?: number;
}>;

/** What a screen can ask after: the table, the rows of it that a hub tab
 *  draws from, and the topics whose remembered reads it empties. */
const TABLES = {
  actions: { look: Ben_ltkactionsService.getAll as Look, topics: ["actions"] },
  boards: { look: Ben_ltkboardsService.getAll as Look, topics: ["boards"] },
  // the cards saved on initiatives' boards; a meeting's are its own
  cards: { look: Ben_ltkcarddatasService.getAll as Look, topics: [], filter: "startswith(ben_boardid,'init-')" },
  // the readings of metrics and drivers; the marks made on a meeting's
  // cards are in the same table and are nothing to a hub tab
  readings: { look: Ben_ltkcardseriesesService.getAll as Look, topics: [READINGS_TOPIC], filter: "startswith(ben_boardid,'init-') or ben_boardid eq 'priority' or ben_boardid eq 'vdt'" },
  initiatives: { look: Ben_ltkinitiativesService.getAll as Look, topics: ["initiatives"] },
  drivers: { look: Ben_ltkvaluedriversService.getAll as Look, topics: ["drivers"] },
  pillars: { look: Ben_ltkpillarsService.getAll as Look, topics: ["priorities"] },
  priorities: { look: Ben_ltkprioritiesService.getAll as Look, topics: ["priorities"] },
  assignments: { look: Ben_ltkpriorityassignmentsService.getAll as Look, topics: ["priorities"] },
  people: { look: Ben_ltkpeoplesService.getAll as Look, topics: ["people"] },
  settings: { look: Ben_ltksitesettingsesService.getAll as Look, topics: [SETTINGS_TOPIC, "orgtree", "places"] },
  processes: { look: Ben_ltkprocessnodesService.getAll as Look, topics: ["processes"] },
  docflags: { look: Ben_ltkdocflagsService.getAll as Look, topics: [] },
  ingestion: { look: Ben_ltkingestiontasksService.getAll as Look, topics: [] },
  templatedocs: { look: Ben_ltktemplatedocsService.getAll as Look, topics: [] },
  uatruns: { look: Ben_ltkuatrunsService.getAll as Look, topics: [] },
  uatresults: { look: Ben_ltkuatresultsService.getAll as Look, topics: [] },
} satisfies Record<string, { look: Look; topics: string[]; filter?: string }>;

export type TableKey = keyof typeof TABLES;

/** Every topic the tables' reads are remembered under. */
export function topicsOf(keys: Iterable<string>): string[] {
  return [...new Set([...keys].flatMap((k) => (k in TABLES ? (TABLES[k as TableKey].topics as string[]) : [])))];
}

async function lookAt(key: TableKey): Promise<TableMark | undefined> {
  const t: { look: Look; filter?: string } = TABLES[key];
  const ask = { select: ["modifiedon"], orderBy: ["modifiedon desc"], top: 1, count: true, ...(t.filter !== undefined ? { filter: t.filter } : {}) };
  const r = await t.look(ask).catch(() => null);
  if (r === null || r.success === false) return undefined;
  const newest = r.data?.[0]?.modifiedon;
  const at = newest !== undefined ? Date.parse(newest) : 0;
  return Number.isNaN(at) ? undefined : { newest: at, rows: typeof r.count === "number" ? r.count : null };
}

/** One look at each table, all at once. */
export async function lookAtTables(keys: TableKey[]): Promise<Marks> {
  const marks = await Promise.all(keys.map(lookAt));
  return Object.fromEntries(keys.flatMap((k, i) => (marks[i] ? [[k, marks[i]]] : [])));
}
