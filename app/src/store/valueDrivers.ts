// Value driver tree store (P9a): one row per node, one per saved
// scenario. Values + the change log ride JSON columns on the node.

import { memoRead, writing } from "./changes";
import { Ben_ltkvaluedriversService as ValuedriversRows } from "../generated/services/Ben_ltkvaluedriversService";
import type { Ben_ltkvaluedrivers } from "../generated/models/Ben_ltkvaluedriversModel";
import { Ben_ltkvdtscenariosService as VdtscenariosRows } from "../generated/services/Ben_ltkvdtscenariosService";
import type { Ben_ltkvdtscenarios } from "../generated/models/Ben_ltkvdtscenariosModel";
import { allWhere, eq, firstWhere, removeRow, settle, upsertWhere } from "./dv";
import { alike } from "../../../shared/schema/docMerge";
import { driverCopy, levelDriver, mergeDriver } from "../improvement/vdt/driverMerge";
import {
  AGGREGATES,
  CADENCES,
  DriverNode,
  parseAssumed,
  parseFormat,
  parseHistory,
  parseScenarioToggles,
  parseValues,
  Scenario, parseTracking } from "../improvement/vdt/model";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkvaluedriversService = placed(ValuedriversRows, "drivers");
const Ben_ltkvdtscenariosService = placed(VdtscenariosRows, "scenarios");

/** The row a driver was read from rides on the object, a spread copy's
 *  too: what a save lays over the row as it stands is what changed since. */
const READ_FROM = Symbol("the row it was read from");
type Read = { [READ_FROM]?: Ben_ltkvaluedrivers };

function nodeFromRow(r: Ben_ltkvaluedrivers): DriverNode {
  const cadence = CADENCES.includes(r.ben_cadence as DriverNode["cadence"]) ? (r.ben_cadence as DriverNode["cadence"]) : "monthly";
  const aggregate = AGGREGATES.includes(r.ben_aggregate as DriverNode["aggregate"]) ? (r.ben_aggregate as DriverNode["aggregate"]) : "sum";
  return {
    ...({ [READ_FROM]: r } as Read),
    rowId: r.ben_ltkvaluedriverid,
    id: r.ben_driverid ?? "",
    site: r.ben_site ?? "",
    parentId: r.ben_parentid ?? "",
    name: r.ben_name ?? "",
    definition: r.ben_definition ?? "",
    unit: r.ben_unit ?? "",
    source: r.ben_source ?? "",
    kind: r.ben_kind === "leading" ? "leading" : "driver",
    formula: r.ben_formula ?? "",
    cadence,
    aggregate,
    sourceUrl: r.ben_sourceurl ?? "",
    processNodeId: r.ben_processnodeid ?? "",
    format: parseFormat(r.ben_formatjson ?? ""),
    tracking: parseTracking(r.ben_trackingjson ?? ""),
    order: typeof r.ben_order === "number" ? r.ben_order : 0,
    values: parseValues(r.ben_valuesjson ?? ""),
    history: parseHistory(r.ben_historyjson ?? ""),
  };
}

export async function listDrivers(site: string): Promise<DriverNode[]> {
  return memoRead("drivers", site, () => listDriversUncached(site));
}

async function listDriversUncached(site: string): Promise<DriverNode[]> {
  const rows = await allWhere(Ben_ltkvaluedriversService.getAll, site !== "" ? eq("ben_site", site) : undefined);
  return rows.map(nodeFromRow).filter((n) => n.id !== "");
}

const columnsOf = (n: DriverNode) => ({
  ben_driverid: n.id,
  ben_name: n.name.slice(0, 200),
  ben_site: n.site,
  ben_parentid: n.parentId,
  ben_definition: n.definition,
  ben_unit: n.unit,
  ben_source: n.source,
  ben_sourceurl: n.sourceUrl,
  ben_processnodeid: n.processNodeId,
  ben_kind: n.kind,
  ben_formula: n.formula,
  ben_cadence: n.cadence,
  ben_aggregate: n.aggregate,
  ben_formatjson: JSON.stringify(n.format),
  ben_trackingjson: JSON.stringify(n.tracking),
  ben_order: n.order,
  ben_valuesjson: JSON.stringify(n.values),
  ben_historyjson: JSON.stringify(n.history),
});

const turns = new Map<string, Promise<unknown>>();
/** Saves of one driver, one after another: each lays its change over the
 *  row the one before it left. */
function inTurn<T>(id: string, work: () => Promise<T>): Promise<T> {
  const next = (turns.get(id) ?? Promise.resolve()).then(work, work);
  const done = next.catch(() => undefined).then(() => void (turns.get(id) === done && turns.delete(id)));
  turns.set(id, done);
  return next;
}

/** Save what THIS copy changed over the row as it stands, and only the
 *  columns that then differ (`driverMerge.ts`). The object is brought
 *  level with the result, in place. */
export async function saveDriver(n: DriverNode): Promise<string> {
  return writing("drivers", inTurn(n.id, () => saveOver(n)));
}

async function saveOver(n: DriverNode): Promise<string> {
  const base = (n as Read)[READ_FROM];
  const existing = await firstWhere(Ben_ltkvaluedriversService.getAll, eq("ben_driverid", n.id));
  const sent = driverCopy(n);
  if (!existing) {
    if (base) throw new Error(`“${n.name}” has been removed by somebody else.`);
    const columns = columnsOf(sent);
    const made = settle(await Ben_ltkvaluedriversService.create(columns as never), "create");
    if (!made.data) throw new Error("create returned no row");
    (n as Read)[READ_FROM] = { ...columns, ben_ltkvaluedriverid: made.data.ben_ltkvaluedriverid } as unknown as Ben_ltkvaluedrivers;
    return (n.rowId = made.data.ben_ltkvaluedriverid);
  }
  const theirs = nodeFromRow(existing);
  // a copy that was never read (made by hand) is taken whole, as it was
  const merged = base ? mergeDriver(nodeFromRow(base), sent, theirs) : sent;
  const [was, now] = [columnsOf(theirs) as Record<string, unknown>, columnsOf(merged) as Record<string, unknown>];
  const same = (k: string): boolean => was[k] === now[k] || (k.endsWith("json") && alike(JSON.parse(String(was[k])), JSON.parse(String(now[k]))));
  const changed = Object.fromEntries(Object.entries(now).filter(([k]) => !same(k)));
  if (Object.keys(changed).length > 0) settle(await Ben_ltkvaluedriversService.update(existing.ben_ltkvaluedriverid, changed as never), "update");
  levelDriver(n, sent, merged);
  (n as Read)[READ_FROM] = { ...existing, ...changed } as Ben_ltkvaluedrivers;
  return (n.rowId = existing.ben_ltkvaluedriverid);
}

/** Delete a node AND its subtree (children first — never orphan). */
export async function deleteDriverTree(nodes: DriverNode[], id: string): Promise<void> {
  await writing("drivers", deleteSubtree(nodes, id));
}

async function deleteSubtree(nodes: DriverNode[], id: string): Promise<void> {
  const kids = nodes.filter((n) => n.parentId === id);
  for (const k of kids) await deleteSubtree(nodes, k.id);
  const n = nodes.find((x) => x.id === id);
  if (n?.rowId) await removeRow(Ben_ltkvaluedriversService, n.rowId);
}

// ---- scenarios ----------------------------------------------------------------

function scenarioFromRow(r: Ben_ltkvdtscenarios): Scenario {
  return {
    rowId: r.ben_ltkvdtscenarioid,
    id: r.ben_scenarioid ?? "",
    site: r.ben_site ?? "",
    period: r.ben_period ?? "",
    name: r.ben_name ?? "",
    authorId: r.ben_authorid ?? "",
    author: r.ben_author ?? "",
    at: r.ben_at ?? "",
    toggles: parseScenarioToggles(r.ben_togglesjson ?? ""),
    assumed: parseAssumed(r.ben_assumedjson ?? ""),
  };
}

export async function listScenarios(site: string): Promise<Scenario[]> {
  const rows = await allWhere(Ben_ltkvdtscenariosService.getAll, eq("ben_site", site), undefined, ["ben_at desc"]);
  return rows.map(scenarioFromRow).filter((s) => s.id !== "");
}

export async function saveScenario(s: Scenario): Promise<string> {
  const rowId = await upsertWhere(
    Ben_ltkvdtscenariosService,
    eq("ben_scenarioid", s.id),
    (row: Ben_ltkvdtscenarios) => row.ben_ltkvdtscenarioid,
    {
      ben_scenarioid: s.id,
      ben_name: s.name.slice(0, 200),
      ben_site: s.site,
      ben_period: s.period,
      ben_authorid: s.authorId,
      ben_author: s.author,
      ben_at: s.at,
      ben_togglesjson: JSON.stringify(s.toggles),
      ben_assumedjson: JSON.stringify(s.assumed),
    }
  );
  s.rowId = rowId;
  return rowId;
}

export async function deleteScenario(rowId: string): Promise<void> {
  await removeRow(Ben_ltkvdtscenariosService, rowId);
}
