// The Initiatives Gantt ritual card (P8; "Actions Gantt" until the
// issue review of 2026-12-08). Board org (or explicit gxSite /
// gxDepartment) scopes the initiatives; the window centres on the
// meeting's week. Editing follows the card's readOnly flag — a live
// ritual can reschedule from the wall, a snapshot cannot.
//
// Three settings since report 7 (2026-12-08), each defaulting to what
// the card always did, so a card nobody touched draws as before:
//   gxInitiatives  "" all in the org · "priority" only those under a priority
//   gxGroup        "" none · "priority" a heading row a priority, in the
//                  matrix's order
//   gxRows         "" actions under each initiative · "bars" one bar an
//                  initiative, its stages as bands
// "A priority" is one on the board's own org's matrix this year: its
// own, and those it holds as written. The rule is ganttPriorities.ts.

import type { CardMount } from "../cardRegistry";
import { mountGantt } from "./gantt";
import { listInitiatives } from "../store/initiatives";
import { actionsForInitiatives } from "../store/actions";
import { getBoard } from "../store/boards";
import { appPalettes } from "../store/config";
import { paletteMap } from "../../../shared/palette";
import { statusOf } from "./initiativeModel";
import { statusColour } from "./status";
import { statusMetricsOf } from "./metricValues";
import { todayIso } from "../../../shared/schema/id";
import { currentViewer } from "../runtime";
import { GanttPriority, priorityGroups, underAPriority } from "./ganttPriorities";

function cfg(opts: CardMount, key: string): string {
  const c = opts.settings.config;
  const v = c && typeof c === "object" ? (c as Record<string, unknown>)[key] : "";
  return typeof v === "string" ? v : "";
}

/** The priorities on an org's matrix THIS YEAR, in the matrix's order:
 *  pillar, then sub-pillar, then each priority's place in its column.
 *  Its own, and those it holds as written. */
async function orgPrioritiesInOrder(site: string, department: string): Promise<GanttPriority[]> {
  if (site === "") return [];
  const [{ loadCascade }, { siteCompanies, prioritySettingsJson }, m] = await Promise.all([import("../store/priorities"), import("../store/config"), import("../priorities/model")]);
  const company = (await siteCompanies())[site] ?? "";
  const [data, settingsRaw] = await Promise.all([loadCascade(company), prioritySettingsJson()]);
  const ps = m.parsePrioritySettings(settingsRaw).period;
  const year = m.periodFor(ps, todayIso());
  const org = m.orgRef(company, site, department);
  const { own, adopted } = m.prioritiesForOrg(org, data.priorities, data.assignments);
  const live = [...own, ...adopted].filter((p) => p.status === "active" && m.priorityLiveIn(ps, p, year));
  const columns = m.objectiveColumns(m.pillarsLiveIn(ps, data.pillars, year), null).map((c) => c.id);
  const place = (p: (typeof live)[number]): number => {
    const at = columns.indexOf(m.pillarIdIn(ps, p, year, data.pillars));
    return at < 0 ? columns.length : at; // unplaced this year: after the columns
  };
  return live
    .map((p) => ({ p, col: place(p) }))
    .sort((a, b) => a.col - b.col || a.p.order - b.p.order || a.p.statement.localeCompare(b.p.statement))
    .map(({ p }) => ({ id: p.id, title: p.statement }));
}

export function mountGanttCard(opts: CardMount): () => void {
  let dead = false;
  let teardown: (() => void) | null = null;
  void (async () => {
    let site = cfg(opts, "gxSite");
    let department = cfg(opts, "gxDepartment");
    if (site === "") {
      try {
        const b = await getBoard(opts.boardId);
        site = b?.site ?? "";
        if (department === "") department = b?.department ?? "";
      } catch {
        /* org filter stays open */
      }
    }
    const [initiatives, actions, palettes] = await Promise.all([
      listInitiatives().catch(() => []),
      actionsForInitiatives().catch(() => []),
      appPalettes(),
    ]);
    if (dead) return;
    const palette = paletteMap(palettes.states);
    const inOrg = initiatives.filter(
      (i) =>
        i.status === "active" &&
        !i.confidential &&
        [i.org, ...(i.alsoOrgs ?? [])].some((o) => (site === "" || o.site === site) && (department === "" || o.department === department))
    );
    const onlyUnder = cfg(opts, "gxInitiatives") === "priority";
    const grouped = cfg(opts, "gxGroup") === "priority";
    const bars = cfg(opts, "gxRows") === "bars";
    // the org's priorities, in the matrix's order — read only when a
    // setting asks for them; a failed read falls back to every initiative
    const orgPriorities = onlyUnder || grouped ? await orgPrioritiesInOrder(site, department).catch(() => null) : null;
    if (dead) return;
    const scoped = onlyUnder && orgPriorities ? underAPriority(inOrg, orgPriorities) : inOrg;
    const rawWeeks = cfg(opts, "gxWeeks");
    const weeks = rawWeeks === "all" ? ("all" as const) : Number(rawWeeks) || 4;
    const today = todayIso();
    // the status rule's inputs (metric states, settings) — a failed read
    // leaves the metrics out, never the card
    const { metricState, settings: statusSettings } = await import("./statusLoad").then((m) => m.loadStatusInputs(scoped));
    if (dead) return;
    teardown = mountGantt({
      host: opts.host,
      scopes: [{ key: "org", label: site || "All sites" }],
      initiatives: scoped,
      actions,
      palette,
      // the status rule's colour — the same one the Improvement tab and
      // the Priorities screen paint this initiative with
      edgeColour: (i) => statusColour(statusOf(i, actions, statusMetricsOf(metricState.get(i.id)), statusSettings, today).state, statusSettings, palette),
      canEdit: !opts.readOnly,
      actor: { whoId: currentViewer()?.objectId ?? "", who: currentViewer()?.name ?? "" },
      onChanged: () => {},
      centerIso: opts.instanceWhen !== "" ? opts.instanceWhen.slice(0, 10) : undefined,
      windowWeeks: weeks,
      priorityGroups: grouped && orgPriorities ? priorityGroups(scoped, orgPriorities) : undefined,
      initiativeBars: bars,
    });
  })();
  return () => {
    dead = true;
    teardown?.();
  };
}
