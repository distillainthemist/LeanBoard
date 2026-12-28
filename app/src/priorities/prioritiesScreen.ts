// Cascaded priorities — the screen (design spec `leanboard-cascade-
// priorities-design.md`, build item 1 = the Simple-view spine, plus the
// add/edit priority dialog pulled forward from item 2 so the matrix can be
// filled and tested). Rides as a hub tab like Documents (dynamic import).
//
// Screen anatomy top to bottom: org bar (plain crumbs, one ▾ popover on
// the current node: Switch · Descend · Browse all…) → toolbar (period · status · Simple/Dynamic ·
// cascade chip · ＋ Priority · ⋮ view options) → vision band (directly
// over the pillars) → the matrix (rail: "Strategic Pillars" over one
// rectangle per pillar spanning its sub-pillar columns, settings order;
// "Priorities" row; "Objectives" row) → the Other strip.
// Density: ≤4 comfortable · 5–6 compact · 7+ scroll (or group by pillar).
// Phone (<720px): sub-pillar headings with their cards stacked.
//
// P1 renders statuses from a stub resolver (no initiatives yet): every
// priority is grey with "· 0 initiatives" and every objective cell reads
// "No metric set". The detail overlay, cascade review list, close /
// carry-forward flows live in lifecycle.ts (P2); P3 adds the Dynamic
// view — built (P3), persists per user per org via prefs.ts; P4 adds TV
// walk mode + the embedded card.

import { mountOrgCascade } from "./orgCascade";
import { changeStamp, changeVersion } from "../store/changes";
import { keepFresh, sameData } from "../keepFresh";
import type { TableKey } from "../store/whatChanged";
import { PRIORITIES_TOPIC } from "./topics";
import { el, clear } from "../../../shared/ui/dom";
import { paletteMap } from "../../../shared/palette";
import { textOn } from "../../../shared/tokens";
import { prioritiesSnapshotSvg } from "./snapshotSvg";
export { prioritiesSnapshotSvg };
import { todayIso } from "../../../shared/schema/id";
import { showLoading } from "../loading";
import { promptChoice, promptConfirm } from "../prompts";
import { currentViewer } from "../runtime";
import {
  allSitePrioritySettings,
  appPalettes,
  orgJson,
  orgOwnersMap,
  orgVisions,
  prioritySettingsJson,
  saveOrgVision,
  siteCompanies,
} from "../store/config";
import { listPeople, managerOf } from "../store/people";
import { directoryRoad } from "../people/directoryAdd";
import { effectivePerson } from "../viewAs";
import type { RosterPerson } from "../store/mappers";
import {
  appendEvent,
  CascadeData,
  loadCascade,
  newPriority,
  savePriority,
} from "../store/priorities";
import { PHONE_WINDOW_QUERY, isPhoneWindow } from "../phone";
import {
  buildTree,
  childOrgs,
  orgSelectOptions,
  editVision,
  field,
  modal,
  requiredStar,
  OrgTree,
  pickOrg,
  shortPriorityDialog,
  siblingOrgs,
  orgInTree,
} from "./dialogs";
import { loadPriorityPrefs, savePriorityPrefs, ViewMode } from "./prefs";
import { prioritiesView, rememberPriorities, rememberShared, sharedView } from "../sessionView";
import { mountWalk } from "./walk";
import { rememberPopupTab, rememberSummary, summaryView } from "../sessionView";
import { prioritiesViewUrl, takePendingPrioritiesView } from "../links";
import { decodePrioritiesView, encodePrioritiesView } from "./viewLink";
import { LifecycleCtx, openPriorityOverlay, pullFromAbove } from "./lifecycle";
import { Initiative, adminScopeFor, initiativesByPriority, orgsOf, ownersLabel, ownersTitle, statusOf } from "../improvement/initiativeModel";
import { inPart } from "./orgPart";
import { drivenWords, driversOf, otherInitiatives } from "./initiativeProposals";
import { rememberBoardOrigin } from "../improvement/boardOrigin";
import { actionCounts, actionCountsFor, PriorityOwn, PriorityOwnAt, PriorityState, priorityStatus, PriorityStatus, statusColour, StatusResult } from "../improvement/status";
import { ownBelow } from "./ownBelow";
import { priorityKey } from "../../../shared/schema/actionLinks";
import type { LtkAction } from "../../../shared/schema/actions";
import { priorityCounts, statusLegend } from "../improvement/statusUi";
import { objectiveCharts, yearOfPeriod } from "../improvement/initiativeRow";
import { offerStepMessage } from "./stepMessage";
import { OPEN_ADMIN_KEY, REOPEN_PRIORITY_KEY } from "../improvement/boardOrigin";
import { PDCA_TOKENS } from "../improvement/templateModel";
import { buildMetricState, loadMetricLasts, loadOwnMetricLasts, ownMetricValues, statusMetricsOf } from "../improvement/metricValues";
import type { DriverLast, MetricValue } from "../improvement/metricValues";
import { LinkAskCtx, linkAskCard, linkAsksFor } from "./linkAsks";
import { MenuEntry, openMenu, openPopover } from "../menu";
import { helpName, helpNone, helpSurface } from "../help/help";
import { helpShapes } from "../help/dot";
import PRI_SHAPES from "../help/shapes/pri.generated.json";
import { orgMenuEntries } from "../orgMenu";
import { copyText } from "../../../shared/ui/clipboard";
import { LoadMark, loadTimingText, markNote, now as tnow, rowsOf, seconds, slowestFirst } from "./loadTiming";
import {
  canApproveAt,
  canCustomiseAt,
  comparePeriods,
  liveThen,
  moveFrom,
  pillarIdIn,
  pillarVersions,
  placedIn,
  prevPeriod,
  canLinkInitiative,
  countedDescendants,
  canManageOrg,
  densityFor,
  groupByColumn,
  livePrimaryId,
  objectiveValues,
  stalePrimary,
  objectiveColumns,
  periodsOnOffer as periodsOffered,
  pillarsLiveIn,
  priorityLiveIn,
  endsBefore,
  plannedOut,
  reviewDue,
  OrgRef,
  orgKey,
  orgFromKey,
  orgLevel,
  orgName,
  orgParent,
  orgPath,
  orgRef,
  parentClosed,
  parsePrioritySettings,
  parseSiteCascadeSettings,
  pendingCascades,
  PriorityAssignment,
  isPulledProposal,
  orphansOf,
  reviewQueue,
  waitingAt,
  periodFor,
  Pillar,
  headerNames,
  pillarColour,
  pillarSpans,
  Priority,
  prioritiesForOrg,
  PrioritySettings,
  Rag,
  ragPaletteKey,
  healthChipStale,
  sameOrg,
  strategyChips,
  Viewer,
  MEASURE_CAP,
  orgOf,
  canNameSitePillars,
  pillarHover,
  pillarLabel,
} from "./model";

// help callouts: the dot on Help needs to know this tab's screens
helpShapes(PRI_SHAPES);

export interface PrioritiesMountOpts {
  embedded?: boolean;
  /** Embedded ritual card (§8): a fixed org (blank parts fall back to the
   *  viewer's site), optional pillar filter by name, view mode, and the
   *  meeting's period. `mode: "tile"` = compact displayed matrix; "focused"
   *  = opens the walk at step 1 with ⊞ All objectives returning to the
   *  matrix. Card mounts never persist prefs. */
  card?: {
    mode: "tile" | "focused";
    org?: Partial<OrgRef>;
    pillarName?: string;
    /** Rotation focus (P4): pillar / sub-pillar ids in focus for this
     *  occurrence's topic; wins over pillarName. */
    focus?: string[];
    /** The occurrence's rotation topic, shown in the presentation title. */
    topic?: string;
    view?: ViewMode;
    /** The meeting's date (ISO) — the period is derived from it. */
    periodDate?: string;
    /** Receives the tile snapshot SVG after each paint (§8). */
    onSnapshot?: (svg: string) => void;
  };
}



/**
 * Short-lived memo for the screen's boot reads. The board grid re-renders
 * live tiles often and each render remounts the Priorities card; without
 * this every remount refetched seven tables and sat on a spinner. 60s
 * bounds staleness; every write goes through `reload`, which refreshes
 * the cascade entry, so the tab still sees its own changes at once.
 */
const MEMO_TTL_MS = 60_000;
const memoMap = new Map<string, { at: number; ver: number; value: Promise<unknown> }>();
/** The change topic a memo key depends on (a write bumps it — see
 *  store/changes.ts — and the next hit reloads instead of serving stale). */
const MEMO_TOPIC: Record<string, string> = { initiatives: "initiatives", initActions: "initiatives", initBoards: "initiatives", initRows: "initiatives", roster: "people" };
function memo<T>(key: string, load: () => Promise<T>): Promise<T> {
  const topic = MEMO_TOPIC[key] ?? "";
  const ver = topic !== "" ? changeVersion(topic) : 0;
  const hit = memoMap.get(key);
  if (hit && hit.ver === ver && Date.now() - hit.at < MEMO_TTL_MS) return hit.value as Promise<T>;
  const value = load();
  memoMap.set(key, { at: Date.now(), ver, value });
  value.catch(() => memoMap.delete(key));
  return value;
}
/** Whether `memo(key)` would be served from memory right now — the load
 *  readout marks such a read "remembered" (report 16, 2026-12-08). */
function memoFresh(key: string): boolean {
  const topic = MEMO_TOPIC[key] ?? "";
  const ver = topic !== "" ? changeVersion(topic) : 0;
  const hit = memoMap.get(key);
  return hit !== undefined && hit.ver === ver && Date.now() - hit.at < MEMO_TTL_MS;
}
function memoSet<T>(key: string, v: T): void {
  memoMap.set(key, { at: Date.now(), ver: 0, value: Promise.resolve(v) });
}

interface ScreenState {
  org: OrgRef;
  l1: string | null; // pillar filter (chip)
  focus: string[] | null; // rotation focus set (card) — wins over l1
  period: string;
  status: "active" | "completed" | "all";
  showOther: boolean;
  groupByPillar: boolean;
  showHealth: boolean; // health-check score chips on the sub-pillar headers (kebab, default off)
  lastColumn: string; // the sub-pillar last interacted with (＋ Priority preselect)
  view: ViewMode; // Simple (default, TV) | Dynamic — persists per user per org
  /** The Description switch (issue review 2026-12-02, issue 1): do the
   *  tiles carry their short description? On by default, kept per person
   *  per org like `view`; never on an embedded board card. */
  showDescription: boolean;
}

/** The status of every initiative counted under a priority — its own
 *  and those of its counted descendants, each once (the status rule,
 *  improvement/status.ts). Confidential ones count; their rows hide. */
function makeStatusesFor(
  byPriority: Map<string, Initiative[]>,
  allPriorities: () => Priority[],
  statusOfInitiative: (i: Initiative) => StatusResult
): (p: Priority) => StatusResult[] {
  return (p) => {
    const ids = [p, ...countedDescendants(p, allPriorities())].map((x) => x.id);
    const seen = new Set<string>();
    const out: StatusResult[] = [];
    for (const id of ids) {
      for (const i of byPriority.get(id) ?? []) {
        if (seen.has(i.id)) continue;
        seen.add(i.id);
        out.push(statusOfInitiative(i));
      }
    }
    return out;
  };
}

/** The Proposed row: collapsed until the person opens it, for the session. */
/** The decision zone's rows (2026-11-18): open unless the person folds
 *  one, for the session. Proposed was folded by default until then. */
const zoneOpen = { proposed: true, cascaded: true, unplaced: true, plannedOut: false, linkAsks: true };

export function mountPriorities(parent: HTMLElement, opts: PrioritiesMountOpts = {}): () => void {
  const card = opts.card ?? null;
  // NB: "app-cp-cardmount", NOT "app-cp-card" — that class is the matrix's
  // priority card and gave the whole mount a bordered-card look (Ben, 2026-08-31)
  const wrap = el("div", "app-cp-wrap app-cp-tv" + (card ? ` app-cp-cardmount app-cp-cardmount-${card.mode}` : ""));
  parent.appendChild(wrap);
  const stopLoading = showLoading(wrap, false, card !== null);
  let dead = false;
  const cleanups: (() => void)[] = [];

  void (async () => {
    const who = currentViewer();
    // ---- the load (report 16, issue review 2026-12-08) ---------------------
    // Until then six stages ran one after another before anything was
    // drawn: the set-up reads, the manager, five whole tables, the
    // readings, the priorities, their own readings. Each read now starts
    // the moment what it NEEDS has arrived, so the wait is the longest
    // chain, not the sum. What is read has not changed.
    //
    // Every read marks itself for the load readout (loadTiming.ts): its
    // name, how long it took, its rows, and whether the memory served it.
    const loadStart = tnow();
    const readSince = Date.now();
    // a priority written from OUTSIDE this screen (a starred metric
    // added to its measures from the initiative's own form)
    let cascadeStamp = changeStamp([PRIORITIES_TOPIC]);
    const loadMarks: LoadMark[] = [];
    let loadTotalMs: number | null = null;
    const timed = <T>(name: string, memoKey: string | null, run: () => Promise<T>, rows: (v: T) => number | null = rowsOf): Promise<T> => {
      const remembered = memoKey !== null && memoFresh(memoKey);
      const at = tnow();
      const read = run();
      // a handler on BOTH sides: a read that fails is marked, and is
      // never an unhandled rejection while it waits to be collected
      read.then(
        (v) => loadMarks.push({ name, ms: tnow() - at, rows: rows(v), remembered }),
        () => loadMarks.push({ name, ms: tnow() - at, rows: null, remembered, failed: true })
      );
      return read;
    };
    // started at once — none of these needs another.
    // The viewer's directory manager: a direct report of an org's owner
    // manages that org (issue round 2026-11-06); a failed lookup = ""
    const managerP = timed("Your manager", null, () => (who?.objectId ? managerOf(who.objectId) : Promise.resolve("")), () => null).catch(() => "");
    // initiatives + their actions + metric values (P6b/c): the tallies'
    // live inputs. A failure leaves the tallies grey, never blocks the matrix.
    const initiativesP = timed("Initiatives", "initiatives", () => memo("initiatives", () => import("../store/initiatives").then((m) => m.listInitiatives()))).catch(() => [] as Initiative[]);
    const initActionsP = timed("Initiative actions", "initActions", () => memo("initActions", () => import("../store/actions").then((m) => m.actionsForInitiatives()))).catch(() => [] as LtkAction[]);
    const initBoardsP = timed("Boards", "initBoards", () => memo("initBoards", () => import("../store/boards").then((m) => m.listBoards()))).catch(() => []);
    const initRowsP = timed("Saved cards on initiative boards", "initRows", () => memo("initRows", () => import("../store/cards").then((m) => m.rowsForInitiativeBoards()))).catch(() => []);
    // the actions raised directly on priorities (2026-11-18)
    const priActionsP = timed("Priority actions", "priActions", () => memo("priActions", () => import("../store/actions").then((m) => m.actionsForPriorities()))).catch(() => [] as LtkAction[]);
    // the readings need the initiatives and the boards, nothing more
    const readingsP = Promise.all([initiativesP, initBoardsP])
      .then(([list, boards]) => timed("Metric readings", null, () => loadMetricLasts(list, boards)))
      .catch(() => new Map<string, DriverLast>());
    const [rawTree, siteCo, roster, visions, settingsRaw, owners, palettes, prefs, siteCascade] = await Promise.all([
      timed("Organisation", "org", () => memo("org", orgJson)),
      timed("Site companies", "siteCo", () => memo("siteCo", siteCompanies), (v) => Object.keys(v).length),
      timed("People", "roster", () => memo("roster", () => listPeople())),
      timed("Visions", "visions", () => memo("visions", orgVisions), () => null),
      timed("Priority settings", "settings", () => memo("settings", prioritySettingsJson)),
      timed("Organisation owners", "owners", () => memo("owners", orgOwnersMap), () => null),
      timed("Master colours", "palettes", () => memo("palettes", appPalettes), () => null),
      timed("Your preferences", null, () => loadPriorityPrefs(who?.objectId ?? ""), () => null),
      timed("Site priority settings", "siteCascade", () => memo("siteCascade", allSitePrioritySettings), () => null),
    ]);
    const managerId = await managerP;
    if (dead) return;
    const companyList = [...new Set(Object.values(siteCo).filter((c) => c !== ""))];
    const tree = buildTree(rawTree, siteCo, companyList);
    // honour View as (a super admin previewing as a site admin or user)
    const stored = roster.find((p) => p.whoId === (who?.objectId ?? "")) ?? null;
    const me = stored ? effectivePerson(stored) : null;
    const viewer: Viewer = {
      whoId: who?.objectId ?? "",
      role: me?.role === "superadmin" || me?.role === "siteadmin" ? me.role : "user",
      site: me?.site ?? "",
      managerId,
    };
    const settings = parsePrioritySettings(settingsRaw);
    const palette = paletteMap(palettes.states);
    const today = todayIso();
    const currentPeriod = periodFor(settings.period, today);

    // default org = viewer's own site (under its company); else the first site
    // the person's own site, matched without regard to case; a site
    // with no company still resolves (issue 27, 2026-10-18 round)
    const mySite = (() => {
      const s = (me?.site ?? "").trim();
      if (s === "") return null;
      const coKey = Object.keys(siteCo).find((k) => k.toLowerCase() === s.toLowerCase());
      return orgRef(coKey !== undefined ? siteCo[coKey] : "", coKey ?? s);
    })();
    const firstSite = tree.companies.flatMap((c) => c.sites.map((s) => orgRef(c.name, s.name)))[0] ?? orgRef(companyList[0] ?? "");
    // card: the configured org, blank parts falling back to the viewer's
    // site (the board's own org is what the card is normally set to)
    const cardOrg = (): OrgRef | null => {
      if (!card) return null;
      const site = card.org?.site ?? mySite?.site ?? "";
      const company = card.org?.company ?? (site !== "" ? (siteCo[site] ?? "") : (mySite?.company ?? companyList[0] ?? ""));
      return orgRef(company, site, card.org?.department ?? "", card.org?.area ?? "");
    };
    // a shared view link (Ben, 2026-10-07) sets the opening state once
    const linkView = card ? null : decodePrioritiesView(takePendingPrioritiesView());
    const linkOrg = linkView && linkView.org !== "" ? orgFromKey(linkView.org) : null;
    // the person's site at app START (Ben, 2026-10-19: a remembered org
    // used to win across sessions and pinned whatever the screen first
    // opened on) — and, within the session, where they last were (Ben,
    // 2026-11-16, issue 9: going to an initiative and back threw the
    // site and the year away). sessionView.ts holds it; a card mount
    // neither reads nor writes it.
    const session = card ? null : sharedView();
    const sessionOrg = session?.org ? orgFromKey(session.org) : null;
    const sessionPri = card ? null : prioritiesView();
    const startOrg = cardOrg() ?? linkOrg ?? (sessionOrg && orgInTree(tree, sessionOrg) ? sessionOrg : null) ?? mySite ?? firstSite;
    const cardL1 = card?.pillarName ? (data0Pillars: Pillar[]) => data0Pillars.find((x) => x.level === 1 && x.name.toLowerCase() === card.pillarName!.toLowerCase())?.id ?? null : null;
    const state: ScreenState = {
      org: startOrg,
      l1: sessionPri?.l1 ?? null,
      focus: card?.focus && card.focus.length > 0 ? card.focus : null,
      period: session?.period ?? currentPeriod,
      status: sessionPri?.status ?? "active",
      showOther: prefs.showOther,
      groupByPillar: prefs.groupByPillar,
      showHealth: prefs.showHealth,
      lastColumn: "",
      view: card?.view ?? (prefs.viewByOrg[orgKey(startOrg)] ?? "simple"),
      showDescription: card === null && prefs.descOffByOrg[orgKey(startOrg)] !== true,
    };
    /** A pillar's or sub-pillar's name AS THE SITE IN VIEW CALLS IT
     *  (issue review 2026-12-24, issue 13): the one display rule, at the
     *  organisation this screen stands at. Whatever this screen draws,
     *  or hands on to be drawn (the picture, the poster, the summary),
     *  reads a pillar's name through these two. */
    const nm = (x: Pick<Pillar, "name" | "siteNames">): string => pillarLabel(x, state.org.site);
    const nmTitle = (x: Pick<Pillar, "name" | "siteNames">): string => pillarHover(x, state.org.site);
    if (card?.periodDate) state.period = periodFor(settings.period, card.periodDate) || currentPeriod;
    if (linkView) {
      if (linkView.period !== "") state.period = linkView.period;
      if (linkView.status !== "") state.status = linkView.status;
      if (linkView.view !== "") state.view = linkView.view;
      if (linkView.l1 !== "") state.l1 = linkView.l1;
      if (linkView.focus.length > 0) state.focus = linkView.focus;
      if (linkView.showOther !== null) state.showOther = linkView.showOther;
      if (linkView.groupByPillar !== null) state.groupByPillar = linkView.groupByPillar;
      if (linkView.showDescription !== null && card === null) state.showDescription = linkView.showDescription;
    }
    const persist = () => {
      if (card) return; // card mounts never touch the person's prefs
      prefs.showOther = state.showOther;
      prefs.groupByPillar = state.groupByPillar;
      prefs.showHealth = state.showHealth;
      if (state.view === "dynamic") prefs.viewByOrg[orgKey(state.org)] = "dynamic";
      else delete prefs.viewByOrg[orgKey(state.org)];
      if (state.showDescription) delete prefs.descOffByOrg[orgKey(state.org)];
      else prefs.descOffByOrg[orgKey(state.org)] = true;
      savePriorityPrefs(viewer.whoId, prefs);
    };

    // the priorities need only the company in view, known from here: they
    // travel beside the tables instead of after them
    const cascadeP = timed(
      "Pillars, priorities and assignments",
      `cascade|${state.org.company}`,
      () => memo(`cascade|${state.org.company}`, () => loadCascade(state.org.company)),
      (d) => d.pillars.length + d.priorities.length + d.assignments.length
    );
    // eslint-disable-next-line prefer-const
    let [initiativeList, initiativeActions, initBoards, initRows, priorityActions] = await Promise.all([initiativesP, initActionsP, initBoardsP, initRowsP, priActionsP]);
    const metricState = buildMetricState(initiativeList, initBoards, initRows, await readingsP);
    if (dead) return;

    const byPriority = initiativesByPriority(initiativeList);
    /** Does `org` still have live initiatives linked STRAIGHT to the
     *  priority from above (Ben, Q9 of the 2026-12-08 review)? Then that
     *  priority shows there as written, beside the org's own version. */
    const straightAt = (parentId: string, org: OrgRef): boolean => {
      const parent = data.priorities.find((x) => x.id === parentId);
      if (!parent || sameOrg(parent.org, org)) return false;
      return (byPriority.get(parentId) ?? []).some((i) => i.status === "active" && inPart(orgsOf(i).map(orgOf), org, parent.org));
    };
    /** What an org's matrix holds: its own priorities, and the ones from
     *  above it holds as written (the ONE call — report 15). */
    const forOrg = (org: OrgRef) => prioritiesForOrg(org, data.priorities, data.assignments, straightAt);
    // the status rule (2026-11-17): one initiative's status from its
    // flag, its actions, EVERY metric and its two clocks; a priority's
    // from its initiatives. Every painter below asks these two.
    const statusOfInitiative = (i: Initiative): StatusResult => statusOf(i, initiativeActions, statusMetricsOf(metricState.get(i.id)), settings.status, today);
    const statusesFor = makeStatusesFor(byPriority, () => data.priorities, statusOfInitiative);
    /** The key of an action raised on `p` at the org in view: a priority
     *  adopted as-is is one row at several orgs, and an action raised on
     *  it shows only where it was raised (Ben, 2026-11-18). */
    /** Where an action on `p` is raised from this board: the org in view
     *  when it shows here ADOPTED, its own org otherwise. */
    const actionOrgOf = (p: Priority): OrgRef =>
      !sameOrg(p.org, state.org) && forOrg(state.org).adopted.some((x) => x.id === p.id) ? state.org : p.org;
    const priorityActionKey = (p: Priority): string => priorityKey(p.id, orgKey(actionOrgOf(p)));
    const priorityActionsOf = (p: Priority): LtkAction[] => {
      const key = priorityActionKey(p);
      return priorityActions.filter((a) => a.instanceId === key);
    };
    // metrics defined ON a priority (2026-11-18): their last readings,
    // keyed `<priorityId>|<metricKey>`, read once per metric
    const ownLasts = new Map<string, DriverLast>();
    const ownAsked = new Set<string>();
    const loadOwnLasts = async (list: Priority[], again = false): Promise<void> => {
      const items = list
        .map((p) => ({ id: p.id, site: p.org.site, metrics: (p.ownMetrics ?? []).filter((m) => again || !ownAsked.has(`${p.id}|${m.key}`)) }))
        .filter((x) => x.metrics.length > 0);
      if (items.length === 0) return;
      for (const x of items) for (const m of x.metrics) ownAsked.add(`${x.id}|${m.key}`);
      const got = await loadOwnMetricLasts(items).catch(() => new Map<string, DriverLast>());
      for (const x of items) {
        for (const m of x.metrics) {
          const k = `${x.id}|${m.key}`;
          const v = got.get(k);
          if (v) ownLasts.set(k, v);
          else ownLasts.delete(k);
        }
      }
    };
    const ownValuesOf = (p: Priority): MetricValue[] => ownMetricValues(p.id, p.ownMetrics ?? [], ownLasts);
    /** What a priority carries of its own: its actions here and its own
     *  metrics. Both count toward its status. */
    const ownOf = (p: Priority): PriorityOwn => ({ actions: actionCounts(priorityActionsOf(p), today), metrics: ownValuesOf(p).map((v) => ({ name: v.name, rag: v.rag })) });
    /** What counts from BELOW it (programme C1, 2026-11-24): the late
     *  actions and off-plan metrics of the priorities cascaded from it.
     *  They still show only where they were raised. */
    const belowOf = (p: Priority): PriorityOwnAt[] =>
      ownBelow({
        p,
        view: actionOrgOf(p),
        all: data.priorities,
        assignments: data.assignments,
        actions: priorityActions,
        metricsOf: (x) => ownValuesOf(x).map((v) => ({ name: v.name, rag: v.rag })),
        today,
      });
    const pStatus = (p: Priority): PriorityStatus => priorityStatus(statusesFor(p).map((x) => x.state), ownOf(p), belowOf(p));
    /** Org managers only, on an active priority (decision 3). */
    const canRaiseOn = (p: Priority): boolean => p.status === "active" && viewer.whoId !== "" && canManageOrg(viewer, actionOrgOf(p), owners);
    /** Raise an action on `p` from its tile's ⋮. */
    const addActionTo = (p: Priority) => void import("./priorityActions").then((m) => m.raisePriorityAction(ctx, p));
    const stateHex = (st: PriorityState): string => statusColour(st, settings.status, palette);
    /** Re-read what the tiles' metrics are drawn from — the initiatives,
     *  their boards and saved cards, the readings — and refill the SAME
     *  maps, so every closure over them sees the change. Until report 2
     *  (2026-12-08) only the initiative list was re-read: the metric
     *  values were built once at open, so a metric starred or added from
     *  the popup reached the tile only when the app was reopened. One
     *  refresh at a time; a failed read leaves the screen as it was. */
    let refreshing: Promise<void> | null = null;
    /** What the tiles' metrics are drawn from, read and not yet shown. */
    const readMetrics = async () => {
      const [inits, boards, rows] = await Promise.all([
        import("../store/initiatives").then((m) => m.listInitiatives()),
        import("../store/boards").then((m) => m.listBoards()),
        import("../store/cards").then((m) => m.rowsForInitiativeBoards()),
      ]);
      const lasts = await loadMetricLasts(inits, boards).catch(() => new Map<string, DriverLast>());
      return { inits, boards, rows, state: buildMetricState(inits, boards, rows, lasts) };
    };
    const takeMetrics = ({ inits, boards, rows, state: next }: Awaited<ReturnType<typeof readMetrics>>): void => {
      initiativeList = inits;
      initBoards = boards;
      initRows = rows;
      memoSet("initiatives", inits);
      byPriority.clear();
      for (const [k, v] of initiativesByPriority(inits)) byPriority.set(k, v);
      metricState.clear();
      for (const [k, v] of next) metricState.set(k, v);
    };
    const refreshMetrics = (): Promise<void> => {
      if (refreshing) return refreshing;
      const run = (async () => {
        const got = await readMetrics();
        if (!dead) takeMetrics(got);
      })()
        .catch(() => undefined)
        .finally(() => {
          refreshing = null;
        });
      refreshing = run;
      return run;
    };
    /** An initiative write from the popup (issue 32). The edit may also
     *  have put a starred metric on a priority's list (the offer in
     *  tileOffer.ts, saved outside this screen): then the cascade is
     *  re-read too. */
    const reloadInitiatives = async () => {
      await refreshMetrics();
      if (changeStamp([PRIORITIES_TOPIC]) !== cascadeStamp) {
        cascadeStamp = changeStamp([PRIORITIES_TOPIC]);
        await reload(); // re-reads the cascade and repaints
      } else if (!dead) render();
    };
    let data: CascadeData = await cascadeP;
    await timed("Priorities' own readings", null, () => loadOwnLasts(data.priorities), () => null);
    if (dead) return;
    stopLoading();
    if (cardL1) state.l1 = cardL1(data.pillars);
    // a remembered pillar filter from another company's set means nothing here
    else if (state.l1 !== null && !data.pillars.some((x) => x.id === state.l1)) state.l1 = null;

    /** The nearest scrolling ancestor — closing the overlay / repainting
     *  after a write must land where the user was (§13). */
    const scroller = (): Element => {
      let n: HTMLElement | null = wrap.parentElement;
      while (n) {
        const o = getComputedStyle(n).overflowY;
        if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
        n = n.parentElement;
      }
      return document.scrollingElement ?? document.documentElement;
    };
    const reload = async () => {
      const sc = scroller();
      const top = sc.scrollTop;
      data = await loadCascade(state.org.company);
      memoSet(`cascade|${state.org.company}`, data);
      // a metric defined since the last read: its readings
      await loadOwnLasts(data.priorities);
      if (dead) return;
      render();
      sc.scrollTop = top;
    };

    const canManage = () => canManageOrg(viewer, state.org, owners);
    /** May the viewer ACCEPT what lands on this org's board (issue 13)?
     *  Its owner or an admin — not the owner's direct reports, whose own
     *  additions and pulls wait as proposals. */
    const canApprove = (org: OrgRef) => canApproveAt(viewer, org, owners);
    // the year picker is a LENS over spans (2026-10-02): every period from
    // the earliest start to the later of next period and the latest end
    const periodsOnOffer = () =>
      periodsOffered(
        settings.period,
        currentPeriod,
        data.priorities.map((p) => ({ start: p.period, end: p.toPeriod, planned: p.plannedEnd }))
      );
    /** The pillars in force in the viewed period — chips and columns. */
    const livePillars = () => pillarsLiveIn(settings.period, data.pillars, state.period);
    /** The sub-pillar a priority sits under in the YEAR BEING VIEWED
     *  (issue 4, 2026-11-16): its own earlier homes, and the version of
     *  the pillar in force that year. Every column grouping asks this. */
    const colOf = (p: Priority): string => pillarIdIn(settings.period, p, state.period, data.pillars);
    /** A pillar filter or a card's rotation focus names a pillar ROW; in
     *  a year where that row's successor (or predecessor) is the one in
     *  force, the filter follows it. */
    const liveVersion = (id: string): string => {
      const live = livePillars();
      if (live.some((x) => x.id === id)) return id;
      return pillarVersions(id, data.pillars).find((v) => live.some((x) => x.id === v.id))?.id ?? id;
    };
    const focusNow = (): string | string[] | null => (state.focus ? state.focus.map(liveVersion) : state.l1 !== null ? liveVersion(state.l1) : null);
    /** A year before this one is a RECORD: it shows what was live then,
     *  whatever has completed or been archived since. */
    const viewingPast = (): boolean => state.period !== "" && comparePeriods(settings.period, state.period, currentPeriod) < 0;

    /** The org's first owner from organisation settings (an area is
     *  governed by its department) — the default owner of a new
     *  priority there (Ben, 2026-10-02); null when none is set. */
    const ownerFor = (o: OrgRef): { whoId: string; who: string } | null => {
      const govern = orgLevel(o) === "area" ? { ...o, area: "" } : o;
      const first = owners[orgKey(govern)]?.[0];
      return first && first.whoId !== "" ? { whoId: first.whoId, who: first.who } : null;
    };
    const ownerNameFor = (o: OrgRef) => ownerFor(o)?.who ?? "";
    /** The owner picker for a priority at `o` (Ben, 2026-10-02): the
     *  org's owner and its immediate children's owners first, the
     *  roster behind a search, and the directory behind that — a
     *  person found there is added to the app (site and department
     *  from the org) and chosen in one step. */
    // the directory road (adding a person to the app) is for admins
    // only — the Users register's rule (Ben, 2026-10-02)
    const ownerPickerFor = (o: OrgRef) => ({
      suggested: [ownerFor(o), ...childOrgs(tree, o).map(ownerFor)].filter((p): p is { whoId: string; who: string } => p !== null),
      // the ONE directory road (people/directoryAdd.ts, issue 12): admins
      // only, a site admin's add pinned to their own site, nobody on the
      // roster overwritten, a revoked person not quietly restored
      directory: directoryRoad({ role: viewer.role, site: viewer.site ?? "" }, { site: o.site, department: o.department }, roster),
    });
    const actorRef = () => ({ whoId: viewer.whoId, who: me?.who ?? who?.name ?? "" });
    /** Asking to link an initiative to a priority (issue review
     *  2026-12-21, issue 12): what the approver's cards need. The right
     *  to decide is the right to create a priority at that org. */
    const linkAskCtx: LinkAskCtx = {
      initiatives: () => initiativeList,
      canManage: (o) => canManageOrg(viewer, o, owners),
      hidden: (i) => i.confidential && viewer.role === "user" && !Object.values(i.roles).some((list) => list.some((x) => x.whoId === viewer.whoId)),
      actor: actorRef,
      roster,
      period: currentPeriod,
      changed: () => reloadInitiatives(),
    };
    // ---- a priority's primary initiative and its objectives, as they
    // count NOW (issues 1 and 8, 2026-11-16) — the one road every reader
    // takes: the matrix, the walk, the poster, the dynamic card, the popup
    const primaryIdOf = (p: Priority): string => livePrimaryId(p, initiativeList);
    const valuesOf = (initiativeId: string) => metricState.get(initiativeId)?.values ?? [];
    const underPriority = (p: Priority, initiativeId: string): boolean =>
      [p, ...countedDescendants(p, data.priorities)].some((pr) => (byPriority.get(pr.id) ?? []).some((i) => i.id === initiativeId));
    const objectivesOf = (p: Priority) => objectiveValues(p, primaryIdOf(p), valuesOf, (id) => underPriority(p, id), ownValuesOf(p));
    const ctx: LifecycleCtx = {
      host: wrap,
      data: () => data,
      tree,
      roster,
      settings,
      stateColour: stateHex,
      palette,
      actor: actorRef,
      canManage: (o) => canManageOrg(viewer, o, owners),
      canApprove,
      canLink: (p) => canLinkInitiative(viewer, p, owners, data.assignments, data.priorities),
      canCustomise: (o) => canCustomiseAt(o, parseSiteCascadeSettings(siteCascade[o.site] ?? "").customiseLevel),
      ownerNameFor,
      ownerFor,
      ownerPickerFor,
      periodsOnOffer: () => periodsOnOffer(),
      currentPeriod,
      viewYear: () => (state.period !== "" ? state.period : currentPeriod),
      statusesFor,
      statusOf: pStatus,
      own: {
        keyFor: priorityActionKey,
        orgNameFor: (p) => orgName(actionOrgOf(p)),
        all: priorityActions,
        of: priorityActionsOf,
        canRaise: canRaiseOn,
      },
      ownMetrics: {
        valuesOf: ownValuesOf,
        // the OWNING org's managers; an org that adopted it reads them
        canEdit: (p) => (p.status === "active" || p.status === "proposed") && viewer.whoId !== "" && canManageOrg(viewer, p.org, owners),
        refresh: async (p) => {
          await loadOwnLasts([data.priorities.find((x) => x.id === p.id) ?? p], true);
          if (!dead) render();
        },
      },
      primaryOf: (p) => {
        const id = primaryIdOf(p);
        const i = id !== "" ? initiativeList.find((x) => x.id === id) : undefined;
        return i ? { id: i.id, title: i.title, completed: i.status === "completed" } : null;
      },
      stalePrimaryOf: (p) => stalePrimary(p, initiativeList),
      metricChoicesFor: (p) => {
        const out: ReturnType<LifecycleCtx["metricChoicesFor"]> = [];
        const seen = new Set<string>();
        for (const pr of [p, ...countedDescendants(p, data.priorities)]) {
          for (const i of byPriority.get(pr.id) ?? []) {
            if (seen.has(i.id) || i.confidential) continue;
            seen.add(i.id);
            const metrics = valuesOf(i.id).map((v) => ({
              key: v.key,
              name: v.name,
              objective: v.objective,
              plan: v.target !== null ? `${v.target}${v.unit}` : "",
              actual: v.display,
              rag: v.rag,
              stale: v.stale,
            }));
            if (metrics.length > 0) out.push({ initiativeId: i.id, title: i.title, inheritedFrom: pr.id === p.id ? "" : orgName(pr.org), metrics });
          }
        }
        return out;
      },
      ganttFor: (p) => {
        const ids = new Set([p.id, ...countedDescendants(p, data.priorities).map((x) => x.id)]);
        const seen = new Set<string>();
        const inits: Initiative[] = [];
        for (const id of ids) {
          for (const i of byPriority.get(id) ?? []) {
            if (seen.has(i.id) || i.confidential) continue;
            seen.add(i.id);
            inits.push(i);
          }
        }
        const today = todayIso();
        return {
          initiatives: inits,
          actions: initiativeActions,
          stateFor: (i: Initiative) => statusOfInitiative(i).state,
        };
      },
      initiativesFor: (p) => {
        const today = todayIso();
        const ids = [p, ...countedDescendants(p, data.priorities)];
        const seen = new Set<string>();
        const out: ReturnType<LifecycleCtx["initiativesFor"]> = [];
        for (const pr of ids) {
          for (const i of byPriority.get(pr.id) ?? []) {
            if (seen.has(i.id)) continue;
            seen.add(i.id);
            const status = statusOfInitiative(i);
            const counts = actionCountsFor(i, initiativeActions, today);
            const stage = i.snapshot.stages.find((st) => st.id === i.stageId) ?? null;
            const tokens = stage ? PDCA_TOKENS[stage.pdca] : null;
            const visible =
              !i.confidential ||
              viewer.role !== "user" ||
              Object.values(i.roles).some((people) => people.some((x) => x.whoId === viewer.whoId)) ||
              canManageOrg(viewer, orgOf(i.org), owners);
            out.push({
              id: i.id,
              title: i.title,
              stageName: i.singleAction ? "single action" : (stage?.name ?? ""),
              pdcaFg: tokens?.fg ?? "#6d675c",
              pdcaBg: tokens?.bg ?? "#ece8e0",
              stagePdca: i.singleAction ? "" : (stage?.pdca ?? ""),
              // every owner (issue 1, 2026-11-17: the popup's list still
              // read the first of several)
              ownerName: ownersLabel(i),
              ownerTitle: ownersTitle(i),
              // on a page that is not the owner's each row names the org
              // its initiative is filed under (report 22)
              orgName: pr.id === p.id && sameOrg(p.org, state.org) ? "This org" : [i.org.department, i.org.area].filter((x) => x !== "").join(" · ") || i.org.site,
              open: counts.future + counts.late,
              overdue: counts.late,
              counts,
              status,
              flagNote: i.flagNote,
              metrics: valuesOf(i.id),
              boardId: i.boardId,
              inheritedFrom: pr.id === p.id ? "" : orgName(pr.org),
              confidentialHidden: !visible,
              here: inPart(orgsOf(i).map(orgOf), state.org, p.org),
            });
          }
        }
        return out;
      },
      partOrgFor: (p) => (sameOrg(p.org, state.org) ? "" : orgName(state.org)),
      drivers: (p, org) => driversOf(p.id, org, initiativeList),
      viewOrg: () => state.org,
      changed: reload,
      initiativeById: (id) => initiativeList.find((i) => i.id === id) ?? null,
      viewerAdminScope: adminScopeFor(viewer.role, viewer.site),
      initiativesChanged: reloadInitiatives,
      linkAsks: linkAskCtx,
      open: (p) => openOverlay(p),
      // past its planned end in the year in view, and the flag's answer
      reviewDue: (p) => endsBefore(settings.period, p, state.period),
      extend: (p) => extendPriority(p),
      straightAt,
    };
    const openOverlay = (p: Priority) => {
      // shown ADOPTED at the viewed org: its managers get Customise / Drop
      const adopted = !sameOrg(p.org, state.org) && forOrg(state.org).adopted.some((x) => x.id === p.id);
      // …or it WAITS on this org (a cascade, a proposed pull): the answer
      // is given in the popup (2026-11-18 — it was a separate list)
      const waits = reviewQueue(state.org, data.assignments).some((a) => a.priorityId === p.id);
      openPriorityOverlay(ctx, p, adopted ? state.org : null, waits ? state.org : null);
    };

    // ---- the render -------------------------------------------------------

    // the executive summary: open or not, its step and its open cards are
    // the SESSION's (sessionView) — an initiative opened from a row comes
    // Back to the summary as it was left. A card mount keeps its own.
    const sessionSummary = card ? null : summaryView();
    let walkOpen = sessionSummary?.open ?? false;
    let walkStep = sessionSummary?.step ?? 0;
    const walkExpanded = new Set<string>(sessionSummary?.expanded ?? []);
    const rememberWalk = () => {
      if (!card) rememberSummary({ open: walkOpen, step: walkStep, expanded: [...walkExpanded] });
    };
    let closeWalk: (() => void) | null = null;
    // the phone (mobile review M3): the walk IS the view — the matrix
    // gave five pillars 50px each. A card mount keeps its own modes.
    const phone = () => card === null && isPhoneWindow();
    if (card === null && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const mq = window.matchMedia(PHONE_WINDOW_QUERY);
      const onChange = () => {
        if (!dead) render();
      };
      mq.addEventListener("change", onChange);
      cleanups.push(() => mq.removeEventListener("change", onChange));
    }
    /** A repaint keeps the priority popup up (Ben, 2026-10-19: starring
     *  a primary initiative closed it): the overlay's scrim lives in
     *  `wrap`, so it is lifted out before the clear and put back after. */
    const render = () => {
      // where the person is, for the session (sessionView.ts)
      if (!card) {
        rememberShared(orgKey(state.org), state.period);
        rememberPriorities({ status: state.status, l1: state.l1 });
      }
      // what stands OVER the screen stays over it through a repaint: a
      // priority's popup, and the admin table (which repaints the screen
      // under it after every save — it was taken off with the first one)
      const keep = Array.from(wrap.children).filter((c) => c.classList.contains("app-cp-scrim") || c.classList.contains("app-adm"));
      renderBody();
      for (const k of keep) wrap.appendChild(k);
    };
    const renderBody = () => {
      clear(wrap);
      persist();
      wrap.classList.toggle("app-cp-phone", phone());
      // help callouts (docs/help-callouts-plan-2026-12-17.md): the matrix
      // has them, and "Help" in the top bar opens them. Its phone layout
      // and a board's card have none; the executive summary covers the
      // top bar, so it carries a "?" of its own (walk.ts).
      helpNone(wrap);
      if (phone()) {
        renderPhone();
        return;
      }
      if (walkOpen) {
        renderWalk();
        return;
      }
      if (card === null) helpSurface("pri.matrix", wrap);
      // ONE header (Ben, 2026-08-19: the presentation layout IS the view):
      // title with the clickable org chain, the cascade chip, ▶ Walk
      // through, ＋ Priority, ⋮ for everything else; then the vision band
      // directly over the pillars
      wrap.append(renderHeader(), renderVision());
      const columns = objectiveColumns(livePillars(), focusNow());
      if (state.groupByPillar && state.l1 === null && densityFor(columns.length) === "scroll") {
        for (const l1 of strategyChips(livePillars())) {
          const cols = objectiveColumns(livePillars(), l1.id);
          if (cols.length === 0) continue;
          wrap.appendChild(renderMatrix(cols, l1));
        }
      } else {
        wrap.appendChild(renderMatrix(columns, null));
      }
      const unplacedBand = renderUnplaced();
      if (unplacedBand) wrap.appendChild(unplacedBand);
      wrap.appendChild(renderOther());
      if (card?.onSnapshot) {
        const visible = visibleFor(state.org);
        const { byColumn } = groupByColumn(columns, visible, colOf);
        card.onSnapshot(
          prioritiesSnapshotSvg(
            `${orgName(state.org)} · ${state.period}`,
            visions[orgKey(state.org)] ?? "",
            columns.map((c) => ({
              name: nm(c),
              color: pillarColour(data.pillars, c.id),
              pillar: ((top) => (top ? nm(top) : ""))(data.pillars.find((x) => x.id === c.parentId)),
              edges: (byColumn.get(c.id) ?? []).map((p) => stateHex(pStatus(p).state)),
            }))
          )
        );
      }
    };

    /** Presentation / tile bar: the org name at ×1.4, ▶ Walk, Exit presentation. */
    /** The header: "FY26 Cascaded Priorities | Company › Site ▾" (lead in
     *  the accent; ancestors click to go up, the current node's ▾ opens
     *  Switch · Descend · Browse all…), then the cascade chip, ▶ Walk
     *  through, ＋ Priority and ⋮. Cards: a Focus/All toggle instead. */
    /** The year control (issue 37, Ben 2026-10-19): ‹ FY26 ▾ › — the pill
     *  is filled when it IS the current year, tinted otherwise, with
     *  "Back to FY26" beside it; the menu lists every year on offer. */
    const renderYearControl = (): HTMLElement => {
      const ctl = el("span", "app-cp-yearctl");
      const offered = periodsOnOffer();
      const at = offered.indexOf(state.period);
      const step = (dir: -1 | 1, label: string, title: string) => {
        const b = el("button", "app-cp-yearstep", label) as HTMLButtonElement;
        b.type = "button";
        const to = at >= 0 ? (offered[at + dir] ?? "") : "";
        b.disabled = to === "";
        b.title = to === "" ? title : `${title}: ${to}`;
        b.addEventListener("click", () => {
          state.period = to;
          render();
        });
        return b;
      };
      const isCurrent = state.period === currentPeriod;
      const pill = el("button", "app-cp-yearpill" + (isCurrent ? "" : " app-cp-yearpill-off"), `${state.period} ▾`) as HTMLButtonElement;
      pill.type = "button";
      pill.title = isCurrent ? "The current year — pick another" : `Viewing ${state.period} — the current year is ${currentPeriod}`;
      pill.addEventListener("click", () => {
        const m = openMenu(pill, [
          { heading: "Year" },
          ...offered.map((per) => ({
            label: (state.period === per ? "● " : "○ ") + per,
            on: state.period === per,
            badge: per === currentPeriod ? "current" : undefined,
            run: () => {
              state.period = per;
              render();
            },
          })),
        ]);
        cleanups.push(() => m.close());
      });
      ctl.append(step(-1, "‹", "Earlier year"), pill, step(1, "›", "Later year"));
      if (!isCurrent) {
        const back = el("button", "app-link app-cp-yearback", `Back to ${currentPeriod}`) as HTMLButtonElement;
        back.type = "button";
        back.addEventListener("click", () => {
          state.period = currentPeriod;
          render();
        });
        ctl.appendChild(back);
      }
      return helpName("pri.matrix.year", ctl);
    };

    const renderHeader = (): HTMLElement => {
      const bar = el("div", "app-cp-tvbar");
      const title = el("div", "app-cp-tvorg");
      if (card) title.appendChild(el("span", "app-cp-tvorg-lead", `${state.period} Cascaded Priorities`));
      else {
        title.appendChild(renderYearControl());
        title.appendChild(el("span", "app-cp-tvorg-lead", " Cascaded Priorities"));
      }
      title.appendChild(el("span", "app-cp-tvorg-sep", " | "));
      if (card) {
        title.appendChild(el("span", "app-cp-tvorg-chain", orgPath(state.org).map(orgName).join(" › ")));
        if (card.topic) title.appendChild(el("span", "app-cp-tvorg-topic", ` · ${card.topic}`));
      } else {
        const crumbs = el("span", "app-cp-crumbs app-cp-tvorg-chain");
        const path = orgPath(state.org);
        path.forEach((node, i) => {
          if (i > 0) crumbs.appendChild(el("span", "app-cp-crumb-sep", "›"));
          const last = i === path.length - 1;
          const b = el("button", "app-cp-crumb" + (last ? " app-cp-crumb-here" : ""), orgName(node) + (last ? " ▾" : "")) as HTMLButtonElement;
          b.type = "button";
          b.title = last ? "Switch, descend or browse" : `Go up to ${orgName(node)}`;
          b.addEventListener("click", () => {
            if (last) openOrgMenu(b);
            else void goTo(node);
          });
          crumbs.appendChild(b);
        });
        title.appendChild(helpName("pri.matrix.org", crumbs));
      }
      bar.appendChild(title);
      if (card) {
        if (card.mode !== "tile" && card.focus && card.focus.length > 0) {
          const focused = state.focus !== null;
          const toggle = el("button", "app-btn app-cp-tvbtn", focused ? "⊞ All pillars" : "◎ Focus pillars") as HTMLButtonElement;
          toggle.type = "button";
          toggle.title = focused ? "Show every pillar" : card.topic ? `Back to the ${card.topic} focus` : "Back to the focused pillars";
          toggle.addEventListener("click", () => {
            state.focus = focused ? null : (card.focus ?? null);
            render();
          });
          bar.appendChild(toggle);
        }
        return bar;
      }
      // ONE chip for everything waiting on this org (2026-11-18): the
      // proposals raised from below and the cascades sent from above —
      // they were two chips, one opening a row and one a pop-up. It
      // takes the person to the zone at the foot of the page.
      const awaiting = awaitingCount();
      if (awaiting > 0) {
        const chip = el("button", "app-cp-cascadechip", `${awaiting} awaiting a decision`) as HTMLButtonElement;
        chip.type = "button";
        chip.title = "Priorities proposed to this org and cascades sent to it — shown at the foot of the page";
        chip.addEventListener("click", () => {
          zoneOpen.proposed = true;
          zoneOpen.cascaded = true;
          // a pillar filter would hide some of them
          state.l1 = null;
          render();
          wrap.querySelector(".app-cp-zonelabel")?.scrollIntoView({ block: "center", behavior: "smooth" });
        });
        bar.appendChild(helpName("pri.matrix.awaiting", chip));
      }
      // "Objectives": what the tiles carry, in view beside the button it
      // sits left of — a switch that changes what is on screen is never
      // hidden in a menu (it was the kebab's View choice)
      // "Description": the same switch, left of Objectives so the two
      // read in the tile's own order (issue review 2026-12-02, issue 1).
      // Not on an embedded board card, whose tiles never carry one.
      if (card === null) {
        const descTog = el("label", "app-cp-objtoggle");
        const descSw = el("button", "app-tw-toggle" + (state.showDescription ? " app-tw-toggle-on" : "")) as HTMLButtonElement;
        descSw.type = "button";
        descSw.setAttribute("role", "switch");
        descSw.setAttribute("aria-checked", String(state.showDescription));
        descSw.title = state.showDescription ? "Hide the short description on each priority" : "Show each priority's short description under its title";
        descSw.appendChild(el("span", "app-tw-toggle-knob"));
        descSw.addEventListener("click", () => {
          state.showDescription = !state.showDescription;
          render();
        });
        descTog.append(descSw, el("span", undefined, "Description"));
        bar.appendChild(helpName("pri.matrix.description", descTog));
      }
      const objTog = el("label", "app-cp-objtoggle");
      const objSw = el("button", "app-tw-toggle" + (showObjectives() ? " app-tw-toggle-on" : "")) as HTMLButtonElement;
      objSw.type = "button";
      objSw.setAttribute("role", "switch");
      objSw.setAttribute("aria-checked", String(showObjectives()));
      objSw.title = showObjectives() ? "Hide the objectives on each priority" : "Show each priority's objectives as charts";
      objSw.appendChild(el("span", "app-tw-toggle-knob"));
      objSw.addEventListener("click", () => {
        state.view = showObjectives() ? "dynamic" : "simple";
        render();
      });
      objTog.append(objSw, el("span", undefined, "Objectives"));
      bar.appendChild(helpName("pri.matrix.objectives", objTog));
      const walk = el("button", "app-btn app-cp-tvbtn", "▶ Executive summary") as HTMLButtonElement;
      walk.type = "button";
      walk.title = "One pillar at a time: each priority's status, initiatives and key metrics, with a final step for cascades to accept";
      walk.addEventListener("click", () => openWalk(0));
      bar.appendChild(helpName("pri.matrix.summary", walk));
      // the site's customisation floor gates authoring too (Ben, 2026-08-19):
      // below it an org only adopts what cascades down — no ＋ Priority
      if (canManage() && ctx.canCustomise(state.org)) {
        const add = el("button", "app-btn app-btn-primary app-cp-tvbtn", "＋ Priority") as HTMLButtonElement;
        add.type = "button";
        add.addEventListener("click", () => openAddMenu());
        bar.appendChild(helpName("pri.matrix.add", add));
      } else if (canManage()) {
        const note = el("span", "app-cp-floor-note", "Adopts priorities from above");
        note.title = "This site's cascade setting keeps priorities at a higher level — this org accepts what cascades down rather than writing its own (Settings → Organisation → the site's Cascade customisation).";
        bar.appendChild(note);
        bar.appendChild(pullButton("app-btn app-cp-tvbtn"));
      }
      // the health check (decision 9): per SUB-PILLAR at this org, one at a
      // time — a picker of the org's sub-pillars with their last score
      if (canManage() && state.org.site !== "") {
        const hcHost = el("span", "app-cp-hchost");
        bar.appendChild(hcHost);
        void import("../health/entry").then(async ({ healthEnabled, latestFor }) => {
          if (!(await healthEnabled(state.org.site, "priorities")) || !hcHost.isConnected) return;
          const hb = el("button", "app-btn app-cp-tvbtn app-hc-btn", "Health check…") as HTMLButtonElement;
          hb.type = "button";
          hb.title = "A maturity check of one sub-pillar at this organisation";
          hb.addEventListener("click", () => {
            const subs = objectiveColumns(livePillars(), null);
            const m = openMenu(hb, [
              { heading: `Sub-pillars at ${orgName(state.org)}` },
              subs.length === 0 && { heading: "No sub-pillars in this period" },
              ...subs.map((col) => {
                const scope = { type: "priorities" as const, site: state.org.site, pillarId: col.id, org: { ...state.org }, label: `${nm(col)} — ${orgName(state.org)}` };
                return {
                  label: nm(col),
                  cls: "app-cp-menu-item-split",
                  // the last score arrives after the menu is up
                  mount: (b: HTMLButtonElement) =>
                    void latestFor(scope).then(({ today, latest }) => {
                      const s = today ?? latest;
                      if (s !== null && b.isConnected) b.appendChild(el("span", "app-cp-menu-badge", `${s.status === "draft" ? "draft" : s.score.value === null ? "—" : s.score.value.toFixed(1)} · ${s.date.slice(5)}`));
                    }),
                  run: () =>
                    void import("../health/checkDialog").then(({ openHealthCheck }) =>
                      openHealthCheck({ host: wrap, scope, mayRun: canManage(), isAdmin: viewer.role !== "user", onChanged: () => render() })
                    ),
                };
              }),
            ]);
            cleanups.push(() => m.close());
          });
          hcHost.appendChild(helpName("pri.matrix.health", hb));
        });
      }
      const took = loadChip();
      if (took) bar.appendChild(took);
      const more = el("button", "app-btn app-cp-more app-cp-tvbtn", "⋮") as HTMLButtonElement;
      more.type = "button";
      more.title = "Status · view · roll-up rule · more";
      more.addEventListener("click", () => openViewOptions(more));
      bar.appendChild(helpName("pri.matrix.more", more));
      return bar;
    };

    /** The phone (M3): a stacked head — the period lead, then org,
     *  period, status and pillar as native selects, the cascade chip,
     *  ＋ Priority and ⋮ — the vision band, and the walk inline: one
     *  objective per screen, swipe or PREV / NEXT, tap a row for the
     *  overlay. The same state the desktop reads, so a shared link and
     *  the person's prefs mean the same thing on both. */
    const renderPhone = () => {
      const head = el("div", "app-cp-phonehead");
      head.appendChild(el("div", "app-cp-phonehead-lead", `${state.period} Cascaded Priorities`));
      const sel = (label: string, options: { value: string; label: string }[], value: string, onPick: (v: string) => void) => {
        const s = el("select", "app-input app-cp-phonesel") as HTMLSelectElement;
        s.setAttribute("aria-label", label);
        s.title = label;
        for (const o of options) s.appendChild(new Option(o.label, o.value));
        s.value = value;
        s.addEventListener("change", () => onPick(s.value));
        head.appendChild(s);
        return s;
      };
      // the organisation as stacked cascading selects (Ben, 2026-10-12)
      const orgHost = el("div", "app-cp-phoneorg");
      mountOrgCascade(orgHost, { tree, value: state.org, selectClass: "app-input app-cp-phonesel", onChange: (o) => void goTo(o) });
      head.appendChild(orgHost);
      sel("Period", periodsOnOffer().map((p) => ({ value: p, label: p })), state.period, (v) => {
        state.period = v;
        render();
      });
      sel(
        "Status",
        [
          { value: "active", label: "Active priorities" },
          { value: "completed", label: "Completed priorities" },
          { value: "all", label: "All priorities" },
        ],
        state.status,
        (v) => {
          state.status = v as ScreenState["status"];
          render();
        }
      );
      const l1s = strategyChips(livePillars());
      if (l1s.length > 1) {
        sel(
          "Pillar",
          [{ value: "", label: "All pillars" }, ...l1s.map((p) => ({ value: p.id, label: nm(p) }))],
          state.l1 ?? "",
          (v) => {
            state.l1 = v === "" ? null : v;
            walkStep = 0;
            render();
          }
        );
      }
      const acts = el("div", "app-cp-phoneacts");
      // the same ONE chip as the desktop (programme D11): everything
      // waiting on this org, shown in the zone under the walk
      const awaiting = awaitingCount();
      if (awaiting > 0) {
        const chip = el("button", "app-cp-cascadechip", `${awaiting} awaiting a decision`) as HTMLButtonElement;
        chip.type = "button";
        chip.addEventListener("click", () => wrap.querySelector(".app-cp-zonestack")?.scrollIntoView({ block: "start", behavior: "smooth" }));
        acts.appendChild(chip);
      }
      if (canManage() && ctx.canCustomise(state.org)) {
        const add = el("button", "app-btn app-btn-primary", "＋ Priority") as HTMLButtonElement;
        add.type = "button";
        add.addEventListener("click", () => openAddMenu());
        acts.appendChild(add);
      } else if (canManage() && orgLevel(state.org) !== "company") {
        // below the customisation floor a pull adopts as-is only
        acts.appendChild(pullButton("app-btn"));
      }
      const took = loadChip();
      if (took) acts.appendChild(took);
      const more = el("button", "app-btn app-cp-more", "⋮") as HTMLButtonElement;
      more.type = "button";
      more.title = "View · roll-up rule · share";
      more.addEventListener("click", () => openViewOptions(more));
      acts.appendChild(more);
      head.appendChild(acts);
      wrap.append(head, renderVision());
      const columns = objectiveColumns(livePillars(), focusNow());
      const visible = visibleFor(state.org);
      const { byColumn } = groupByColumn(columns, visible, colOf);
      const adoptedIds = new Set(forOrg(state.org).adopted.map((p) => p.id));
      closeWalk?.();
      closeWalk = mountWalk({
        host: wrap,
        ctx,
        org: state.org,
        period: state.period,
        columns,
        pillars: data.pillars,
        byColumn,
        adoptedIds,
        objectives: objectivesOf,
        expanded: walkExpanded,
        onView: rememberWalk,
        startStep: walkStep,
        className: "app-cp-walk-inline",
        inline: true,
        onStep: (i) => {
          walkStep = i;
          rememberWalk();
        },
        onExit: () => undefined,
        onOpen: (p) => openOverlay(p),
      });
      cleanups.push(() => closeWalk?.());
      // the decision zone, stacked under the priorities (programme D11):
      // Proposed, Cascaded to you, Unplaced — a phone had only a chip
      // and the old cascade list, and showed the other two nowhere
      const zone = renderZoneStack();
      if (zone) wrap.appendChild(zone);
    };

    /** The walk (§15): objectives visible under the current filters. */
    const openWalk = (startStep: number) => {
      walkOpen = true;
      walkStep = startStep;
      rememberWalk();
      // the summary no longer takes the browser full screen by itself
      // (Ben, 2026-11-17) — it fills the app's window; full screen is the
      // person's own choice (the browser's key)
      render();
    };
    const renderWalk = () => {
      const columns = objectiveColumns(livePillars(), focusNow());
      const visible = visibleFor(state.org);
      const { byColumn } = groupByColumn(columns, visible, colOf);
      const adoptedIds = new Set(forOrg(state.org).adopted.map((p) => p.id));
      closeWalk?.();
      closeWalk = mountWalk({
        host: wrap,
        ctx,
        org: state.org,
        period: state.period,
        columns,
        pillars: data.pillars,
        byColumn,
        adoptedIds,
        objectives: objectivesOf,
        expanded: walkExpanded,
        onView: rememberWalk,
        onMenu: (anchor, p) => openCardMenu(anchor, p),
        canMenu: () => canManage(),
        startStep: walkStep,
        zone: { any: zoneAny, count: awaitingCount, render: renderZoneStack },
        className: card ? "" : "app-cp-walk-fixed",
        help: card === null,
        onStep: (i) => {
          walkStep = i;
          rememberWalk();
        },
        onExit: () => {
          walkOpen = false;
          rememberWalk();
          closeWalk?.();
          closeWalk = null;
          render();
        },
        onOpen: (p) => openOverlay(p),
      });
      cleanups.push(() => closeWalk?.());
    };

    // One row, one control (Ben, 2026-08-19): plain crumbs — click an
    // ancestor to go up — and a single ▾ on the current node opening a
    // popover with Switch (siblings) · Descend (children, with pending-
    // cascade counts) · Browse all… (the tree picker for far jumps).
    const openOrgMenu = (anchor: HTMLElement) => {
      const row = (o: OrgRef, here: boolean, badge: number): MenuEntry => ({
        label: (here ? "✓ " : "") + orgName(o),
        cls: here ? "app-cp-orgmenu-here" : "",
        badge: badge > 0 ? `⇩ ${badge}` : undefined,
        run: () => {
          if (!here) void goTo(o);
        },
      });
      const sibs = siblingOrgs(tree, state.org);
      const kids = childOrgs(tree, state.org);
      // Descend and Switch side by side, Descend first (orgMenu.ts —
      // the one builder, shared with the Improvement header)
      const m = openMenu(
        anchor,
        orgMenuEntries({
          level: orgLevel(state.org),
          sibs,
          kids,
          isHere: (o) => sameOrg(o, state.org),
          row: (o, here) => row(o, here, pendingCascades(o, data.assignments).length),
          browse: () =>
            void pickOrg(wrap, tree, state.org).then((o) => {
              if (o) void goTo(o);
            }),
        }),
        { cls: "app-cp-orgmenu" }
      );
      cleanups.push(() => m.close());
    };

    const goTo = async (o: OrgRef) => {
      const companyChanged = o.company !== state.org.company;
      state.org = o;
      state.lastColumn = "";
      state.view = prefs.viewByOrg[orgKey(o)] ?? "simple";
      state.showDescription = card === null && prefs.descOffByOrg[orgKey(o)] !== true;
      if (companyChanged) await reload();
      else render();
    };

    const renderVision = (): HTMLElement => {
      const row = el("div", "app-cp-visionrow");
      row.appendChild(el("div", "app-cp-label", "Vision"));
      const band = el("div", "app-cp-vision");
      row.appendChild(band);
      const text = visions[orgKey(state.org)] ?? "";
      band.appendChild(el("div", "app-cp-vision-text", text !== "" ? text : "No vision statement set for this org."));
      if (text === "") band.classList.add("app-cp-vision-empty");
      if (canManage() && orgLevel(state.org) !== "area") {
        const edit = el("button", "app-cp-vision-edit", "⋮") as HTMLButtonElement;
        edit.type = "button";
        edit.title = "Edit vision";
        edit.addEventListener("click", () => {
          void editVision(wrap, state.org, text).then(async (v) => {
            if (v === null) return;
            await saveOrgVision(state.org, v);
            visions[orgKey(state.org)] = v;
            render();
          });
        });
        band.appendChild(edit);
      }
      return row;
    };

    /** Gather this view as a PosterDoc and download the A3 PDF. The
     *  same selectors the matrix paints from, so the poster never shows
     *  a priority the screen would not. */
    const downloadPoster = async () => {
      const [{ layoutPoster, exportDateLabel, A3_W, A3_H }, { buildPagesPdf }] = await Promise.all([
        import("./pdfPoster"),
        import("../issues/pdf"),
      ]);
      const columns = objectiveColumns(livePillars(), focusNow());
      const visible = visibleFor(state.org);
      const { byColumn } = groupByColumn(columns, visible, colOf);
      const ragHex = (r: Rag): string => palette[ragPaletteKey(r)] ?? "";
      const posterColumns = columns.map((col) => {
        const l1 = data.pillars.find((x) => x.id === col.parentId);
        return {
          name: nm(col),
          // a sub-pillar's own colour is retired (report 12): the pillar's paints
          color: "",
          pillarName: l1 ? nm(l1) : "",
          pillarColor: l1?.color ?? "",
          priorities: (byColumn.get(col.id) ?? []).map((p) => {
            const ps = pStatus(p);
            const starred = objectivesOf(p);
            const flags: string[] = [];
            if (parentClosed(p, data.priorities)) flags.push("Parent completed");
            if (p.status !== "active") flags.push(p.status === "completed" ? "Completed" : p.status === "archived" ? "Archived" : "Retired");
            return {
              statement: p.statement,
              // the poster follows the Description switch (Ben's walk,
              // 2026-12-06): it is ONE page scaled to fit, so the length
              // of every description is paid for in the size of the rest
              description: state.showDescription ? p.shortDescription : "",
              owner: p.ownerName,
              color: stateHex(ps.state),
              // on track / flagged / off track — the screen's three counts
              tallies: [
                { glyph: "✓", count: ps.counts.good, color: stateHex("good") },
                { glyph: "⚐", count: ps.counts.flagged, color: stateHex("flagged") },
                { glyph: "✕", count: ps.counts.bad, color: stateHex("bad") },
              ],
              total: ps.total,
              objectives: starred.map((mv) => ({
                name: mv.name,
                objective: mv.objective,
                plan: mv.target !== null ? `${mv.target}${mv.unit}` : "—",
                actual: mv.display !== "" ? mv.display : "—",
                color: mv.rag ? ragHex(mv.rag) : "",
              })),
              flags,
            };
          }),
        };
      });
      // the title carries the org chain as the screen's header does; no
      // status subtitle; the footer is the export date (Ben, 2026-10-08)
      const doc = {
        title: `${state.period} Cascaded Priorities | ${orgPath(state.org).map(orgName).join(" › ")}`,
        subtitle: "",
        vision: visions[orgKey(state.org)] ?? "",
        columns: posterColumns,
        footer: `Export date ${exportDateLabel(new Date())}`,
      };
      const bytes = buildPagesPdf(layoutPoster(doc), { title: doc.title, author: "LeanBoard" }, A3_W, A3_H);
      const buf = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(buf).set(bytes);
      const blob = new Blob([buf], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `priorities-${orgName(state.org).replace(/[^A-Za-z0-9]+/g, "-").toLowerCase()}-${state.period.replace(/[^A-Za-z0-9]+/g, "")}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };

    /** The load readout (report 16, 2026-12-08): one small muted figure,
     *  for super admins only, never on a card mount. A click lists every
     *  read, slowest first, and copies it. It reads marks already made —
     *  it never waits on anything, and holds nothing up. */
    const loadChip = (): HTMLElement | null => {
      if (card || viewer.role !== "superadmin" || loadTotalMs === null) return null;
      const chip = el("button", "app-link app-cp-loadtime", seconds(loadTotalMs)) as HTMLButtonElement;
      chip.type = "button";
      chip.title = "How long Priorities took to open. Super admins only.";
      chip.addEventListener("click", () => {
        const total = loadTotalMs ?? 0;
        const d = new Date();
        const two = (n: number) => String(n).padStart(2, "0");
        const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
        const m = openPopover(
          chip,
          (box) => {
            box.appendChild(el("div", "app-cp-loadpop-head", `Opened in ${seconds(total)}`));
            const grid = el("div", "app-cp-loadpop-grid");
            for (const h of ["Read", "Seconds", "Rows", ""]) grid.appendChild(el("span", "app-cp-loadpop-th", h));
            for (const mark of slowestFirst(loadMarks)) {
              grid.append(
                el("span", "app-cp-loadpop-name", mark.name),
                el("span", "app-cp-loadpop-num", (Math.max(0, mark.ms) / 1000).toFixed(1)),
                el("span", "app-cp-loadpop-num", mark.rows === null ? "" : mark.rows.toLocaleString()),
                el("span", "app-cp-loadpop-note", markNote(mark))
              );
            }
            box.appendChild(grid);
            const foot = el("div", "app-cp-loadpop-foot");
            const copy = el("button", "app-btn", "Copy") as HTMLButtonElement;
            copy.type = "button";
            const said = el("span", "app-cp-muted", "");
            copy.addEventListener("click", () => {
              const version = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "unknown";
              void copyText(loadTimingText({ version, when, totalMs: total }, loadMarks)).then((ok) => (said.textContent = ok ? "Copied" : "Could not copy"));
            });
            foot.append(copy, said);
            box.appendChild(foot);
          },
          { align: "right", cls: "app-cp-loadpop" }
        );
        cleanups.push(() => m.close());
      });
      return chip;
    };

    /** The admin table over this screen (admin/adminTable.ts). It reads
     *  what this screen holds, and after a write everything is read again. */
    let closeAdmin: (() => void) | null = null;
    const openAdmin = () => {
      void import("../admin/adminTable").then(({ openAdminTable }) => {
        if (dead) return;
        closeAdmin?.();
        closeAdmin = openAdminTable({
          host: wrap,
          ctx,
          initiatives: () => initiativeList,
          actions: () => initiativeActions,
          refresh: async () => {
            const { actionsForInitiatives } = await import("../store/actions");
            initiativeActions = await actionsForInitiatives().catch(() => initiativeActions);
            await refreshMetrics();
            await reload();
          },
          viewer: { whoId: viewer.whoId },
          openBoard: (i) => {
            closeAdmin?.();
            rememberBoardOrigin("#/priorities", "");
            window.location.hash = `#/board/${i.boardId}`;
          },
        });
        cleanups.push(() => closeAdmin?.());
      });
    };
    const openViewOptions = (anchor: HTMLElement) => {
      const item = (label: string, on: boolean, run: () => void): MenuEntry => ({ label: (on ? "● " : "○ ") + label, on, run });
      // the period left this menu (Ben, 2026-11-01): the year pill in the
      // header and the phone head's select are its doors
      const m = openMenu(
        anchor,
        [
          { heading: "Status" },
          ...(
            [
              ["active", "Active"],
              ["completed", "Completed"],
              ["all", "All"],
            ] as const
          ).map(([v, l]) =>
            item(l, state.status === v, () => {
              state.status = v;
              render();
            })
          ),
          { heading: "Show" },
          item("Other (unlinked initiatives)", state.showOther, () => {
            state.showOther = !state.showOther;
            render();
          }),
          item("Group by pillar (7+ columns)", state.groupByPillar, () => {
            state.groupByPillar = !state.groupByPillar;
            render();
          }),
          item("Health check scores", state.showHealth, () => {
            state.showHealth = !state.showHealth;
            render();
          }),
          // the admin table (issue review 2026-12-21, issues 2 and 11):
          // a year's priorities and initiatives, for a site or super admin
          ...(adminScopeFor(viewer.role, viewer.site) !== null ? [{ heading: "Admin" } as MenuEntry, { label: "Admin table…", run: () => openAdmin() } as MenuEntry] : []),
          // a site's own names for the pillars (issue review 2026-12-24,
          // issue 13): edited where they are read, as the vision is; for
          // the site's own admin and super admins, with a site in view
          ...(canNameSitePillars(viewer, state.org.site)
            ? [
                {
                  label: "Site names for pillars…",
                  title: `What ${state.org.site} calls each pillar and sub-pillar. The company's names show where it has none.`,
                  run: () => {
                    const site = state.org.site;
                    void Promise.all([import("./siteNames"), import("../store/priorities")]).then(([{ openSiteNames }, { saveSitePillarNames }]) => {
                      if (dead) return;
                      const live = livePillars();
                      openSiteNames({
                        host: wrap,
                        site,
                        year: state.period,
                        tops: strategyChips(live),
                        subs: objectiveColumns(live, null),
                        save: async (labels) => {
                          await saveSitePillarNames(site, labels);
                          await reload();
                        },
                      });
                    });
                  },
                } as MenuEntry,
              ]
            : []),
          // a permalink to THIS view (Ben, 2026-10-07): org, period, status,
          // view, pillar filter, rule, toggles — the player's URL, never the
          // page's own; the menu stays open to say it copied
          { heading: "Share" },
          {
            label: "🔗 Copy link to this view",
            keepOpen: true,
            run: (menu, link) => {
              const url = prioritiesViewUrl(
                encodePrioritiesView({
                  org: orgKey(state.org),
                  period: state.period,
                  status: state.status,
                  view: state.view,
                  l1: state.l1 ?? "",
                  focus: state.focus ?? [],
                  rule: "",
                  showOther: state.showOther,
                  groupByPillar: state.groupByPillar,
                  showDescription: state.showDescription,
                })
              );
              navigator.clipboard.writeText(url).then(
                () => {
                  link.textContent = "✓ Link copied";
                  setTimeout(() => menu.close(), 1200);
                },
                () => {
                  menu.close();
                  void import("../prompts").then(({ promptText }) => promptText({ title: "Copy this link", note: "The host refused the clipboard — copy it from here.", initial: url, confirmLabel: "Done" }));
                }
              );
            },
          },
          // the poster (Ben, 2026-10-08): this view — org, period, filters —
          // as a clean A3 PDF, no controls; the layout is pure (pdfPoster.ts)
          { label: "⬇ Download PDF version", title: "An A3 landscape PDF of this view for a wall or a deck", run: () => void downloadPoster() },
        ],
        { align: "right" }
      );
      cleanups.push(() => m.close());
    };

    /** Do the tiles carry their objectives? The header's switch. Kept in
     *  the old view's words so every saved preference, shared link and
     *  board-card setting still reads: "dynamic" (the retired "Priority
     *  only view") = objectives off. */
    const showObjectives = (): boolean => state.view !== "dynamic";
    /** What a tile's objective charts paint with. */
    const tilePaint = {
      colour: (st: string) => stateHex(st as PriorityState),
      metricColour: (rag: "green" | "amber" | "red") => palette[ragPaletteKey(rag)] ?? "#9a948a",
      // every sparkline is drawn over the year in view (2026-12-22),
      // read when a tile is drawn: the year changes under this object
      get year(): number | undefined {
        return yearOfPeriod(state.period);
      },
    };

    // ---- the matrix -------------------------------------------------------

    const visibleFor = (org: OrgRef): Priority[] => {
      const { own, adopted } = forOrg(org);
      return [...own, ...adopted].filter(
        (p) =>
          // a proposal is not on the board yet, under ANY status filter —
          // so it is out of the rows, the Objectives, the walk, the poster
          // and the tile, which all read this list (issue 13, 2026-11-16)
          p.status !== "proposed" &&
          priorityLiveIn(settings.period, p, state.period) &&
          // a year not yet begun holds only what is planned INTO it: one
          // planned to end before it waits in the band below the matrix
          // (report 3, 2026-12-13). This list feeds the rows, the tallies,
          // the walk and the poster, so they all follow together.
          !plannedOut(settings.period, p, state.period, currentPeriod) &&
          (state.status === "all" ||
            // a past year's "active" = live in that year (liveThen): one
            // completed since still belongs on the year it ran in
            (state.status === "active" ? p.status === "active" || (viewingPast() && liveThen(settings.period, p, state.period)) : p.status === "completed"))
      );
    };
    /** Open priorities planned to end before the year in view, while that
     *  year has not begun: out of the columns until extended into it. */
    const plannedOutFor = (org: OrgRef): Priority[] => {
      if (state.status === "completed") return [];
      const { own, adopted } = forOrg(org);
      return [...own, ...adopted].filter((p) => priorityLiveIn(settings.period, p, state.period) && plannedOut(settings.period, p, state.period, currentPeriod));
    };
    /** The org's own proposals, live in the viewed year. */
    const proposedFor = (org: OrgRef): Priority[] =>
      forOrg(org).own.filter((p) => p.status === "proposed" && priorityLiveIn(settings.period, p, state.period));

    /** The cascades and pulls waiting on the org in view. */
    const waitingHere = () => waitingAt(state.org, data.assignments);
    /** How many await a decision here: the proposals raised from below
     *  and the cascades sent from above (on hold and unplaced are in the
     *  zone but are not "awaiting"). The chip's number, on every screen. */
    const awaitingCount = (): number => {
      const waiting = waitingHere();
      return proposedFor(state.org).length + waiting.fromBelow.filter((a) => a.status === "proposed").length + waiting.fromAbove.filter((a) => a.status === "proposed").length;
    };
    /** Is there anything at all in the decision zone? */
    const zoneAny = (): boolean => {
      const waiting = waitingHere();
      return proposedFor(state.org).length + waiting.fromBelow.length + waiting.fromAbove.length + orphansOf(visibleFor(state.org), colOf, livePillars()).length + plannedOutFor(state.org).length > 0;
    };
    /** The decision zone as a STACK (programme D11, 2026-11-25): the
     *  matrix lays its rows out in the sub-pillar columns; the phone and
     *  the executive summary's last step have no columns, so the same
     *  three groups stand one under another. The same cards: each opens
     *  its priority's popup, where the answer is given. */
    const renderZoneStack = (): HTMLElement | null => {
      const waiting = waitingHere();
      const cardsOf = (list: PriorityAssignment[]) =>
        list.flatMap((a) => {
          const p = data.priorities.find((x) => x.id === a.priorityId);
          return p ? [waitingCard(a, p)] : [];
        });
      const groups: [string, HTMLElement[]][] = [
        ["Proposed", [...proposedFor(state.org).map((p) => proposedCard(p)), ...cardsOf(waiting.fromBelow)]],
        ["Cascaded to you", cardsOf(waiting.fromAbove)],
        ["Asking to link", linkAsksFor(linkAskCtx, visibleFor(state.org)).map((a) => linkAskCard(linkAskCtx, a, () => ctx.open(a.priority)))],
        [`Planned to end before ${state.period}`, plannedOutFor(state.org).map((p) => plannedOutCard(p))],
      ];
      const unplaced = renderUnplaced();
      if (groups.every(([, cards]) => cards.length === 0) && unplaced === null) return null;
      const box = el("div", "app-cp-zonestack");
      for (const [name, cards] of groups) {
        if (cards.length === 0) continue;
        box.appendChild(el("div", "app-cp-ph-h app-cp-zonestack-h", name));
        for (const c of cards) box.appendChild(c);
      }
      if (unplaced) box.appendChild(unplaced);
      return box;
    };

    const renderMatrix = (columns: Pillar[], onlyL1: Pillar | null): HTMLElement => {
      const density = densityFor(columns.length);
      const phone = window.matchMedia("(max-width: 719px)").matches;
      const box = el("div", `app-cp-matrix app-cp-${density}` + (phone ? " app-cp-phone" : ""));
      const visible = visibleFor(state.org);
      const { byColumn, unplaced } = groupByColumn(columns, visible, colOf);
      const adoptedIds = new Set(forOrg(state.org).adopted.map((p) => p.id));

      // ONE tile (2026-11-18): the "Priority only view" and its own card
      // are retired — the Objectives switch decides what a tile carries
      const cardFor = (p: Priority, _col: Pillar) => priorityCard(p, adoptedIds.has(p.id), density);
      if (phone) {
        for (const col of columns) {
          box.appendChild(el("div", "app-cp-ph-h", nm(col)));
          const items = byColumn.get(col.id) ?? [];
          if (items.length === 0) box.appendChild(el("div", "app-cp-empty-cell", "—"));
          for (const p of items) box.appendChild(cardFor(p, col));
        }
        return box;
      }

      const grid = el("div", "app-cp-grid");
      // minmax(0, 1fr): a bare 1fr floors at the content's min width, so a
      // long title or objective stretched its column sideways (Ben,
      // 2026-09-24) — text wraps and the page grows downward instead
      grid.style.gridTemplateColumns = `126px repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))`;
      box.appendChild(grid);

      // row 1: rail "Strategic Pillars" over the pillar spans + column heads.
      // Each pillar is a rectangle stretched over its own sub-pillar
      // columns (settings order); click filters to that pillar, ✕ clears.
      const rail1 = el("div", "app-cp-label", "Strategic pillars");
      grid.appendChild(rail1);
      const spans = columns.length > 0 ? pillarSpans(data.pillars, columns) : [];
      if (spans.length === 0) {
        const none = el("div", "app-cp-l1span app-cp-l1span-none");
        none.appendChild(el("span", "app-cp-muted", "No pillars yet — a super admin sets them in Settings → Priorities."));
        grid.appendChild(none);
      }
      // ONE header (report 12, issue review 2026-12-08): the coloured
      // sub-pillar bar is gone. A pillar with several sub-pillars names
      // them, small and faint, along its lower edge, one over each
      // column; a pillar with one names none (it is the tooltip). The
      // strip is the same block as the pillar's bar — same colour, no
      // gap — placed in the grid so each name sits over its own column.
      const { anyNamed, named } = headerNames(spans);
      rail1.style.gridColumn = "1";
      // (with no sub-pillars at all the "No sub-pillars" cell is row 2)
      rail1.style.gridRow = anyNamed || columns.length === 0 ? "1 / span 2" : "1";
      let at = 2; // the grid column of the span's first sub-pillar
      let ci = 0; // …and that sub-pillar's place in `columns`
      spans.forEach((sp, k) => {
        const l1 = sp.pillar;
        const cols = columns.slice(ci, ci + sp.span);
        const place = `${at} / span ${sp.span}`;
        const on = l1 !== null && state.l1 === l1.id;
        const box = el(l1 ? "button" : "div", "app-cp-l1span" + (on ? " app-cp-l1span-on" : "") + (l1 ? "" : " app-cp-l1span-none") + (named[k] ? " app-cp-l1span-top" : ""));
        box.style.gridColumn = place;
        box.style.gridRow = anyNamed && !named[k] ? "1 / span 2" : "1";
        // the text reads on the pillar's own colour, light or dark
        const fill = l1 && l1.color !== "" ? l1.color : "";
        const ink = fill !== "" ? textOn(fill) : "";
        const filter = () => {
          if (!l1) return;
          state.l1 = on ? null : l1.id;
          render();
        };
        if (l1) {
          const b = box as HTMLButtonElement;
          b.type = "button";
          b.textContent = on ? `${nm(l1)} ✕` : nm(l1);
          const lone = !named[k] && cols[0] ? `${nm(cols[0])}. ` : "";
          // the company's name stays on hover where the site has its own
          b.title = lone + (on ? "Clear the pillar filter" : `Show only ${nm(l1)}`) + (nmTitle(l1) !== "" ? `. ${nmTitle(l1)}` : "");
          if (fill !== "") {
            b.style.background = fill;
            b.style.borderColor = fill;
            b.style.color = ink;
          }
          b.addEventListener("click", filter);
          helpName("pri.matrix.pillar", b);
        } else {
          box.textContent = "—";
          box.title = "Sub-pillars whose pillar is retired";
        }
        grid.appendChild(box);
        if (named[k]) {
          const strip = el("div", "app-cp-substrip" + (l1 ? "" : " app-cp-substrip-none") + (on ? " app-cp-substrip-on" : ""));
          strip.style.gridColumn = place;
          strip.style.gridRow = "2";
          strip.style.gridTemplateColumns = `repeat(${sp.span}, minmax(0, 1fr))`;
          if (fill !== "") {
            strip.style.background = fill;
            strip.style.borderColor = fill;
            strip.style.color = ink;
          }
          for (const col of cols) {
            const name = helpName("pri.matrix.sub", el("span", "app-cp-subname", nm(col)));
            name.title = nmTitle(col) !== "" ? `${nm(col)}. ${nmTitle(col)}` : nm(col);
            strip.appendChild(name);
          }
          // a click on a name filters to the pillar, like its bar
          if (l1) strip.addEventListener("click", filter);
          grid.appendChild(strip);
        }
        // each sub-pillar's latest health score (decision 9) — on request
        // only (the kebab's "Health check scores", Ben 2026-11-01): the
        // score alone, top right of its column inside the header; the
        // date and the scale live in the tooltip; a check older than
        // HEALTH_CHIP_STALE_DAYS reads hollow; the chip opens the check.
        // Its own piece of the grid: a button cannot sit in the bar's.
        if (state.showHealth && state.org.site !== "") {
          cols.forEach((col, j) => {
            const column = at + j;
            void import("../health/entry").then(async ({ healthEnabled, latestFor }) => {
              if (!(await healthEnabled(state.org.site, "priorities")) || !grid.isConnected) return;
              const scope = { type: "priorities" as const, site: state.org.site, pillarId: col.id, org: { ...state.org }, label: `${nm(col)} — ${orgName(state.org)}` };
              const { latest } = await latestFor(scope);
              if (latest === null || !grid.isConnected) return;
              const stale = healthChipStale(latest.date, today);
              const chip = el("button", "app-link app-cp-hcchip app-cp-hcchip-head" + (stale ? " app-cp-hcchip-stale" : "") + (ink === "#ffffff" ? "" : " app-cp-hcchip-onlight"), latest.score.value === null ? "—" : latest.score.value.toFixed(1)) as HTMLButtonElement;
              chip.type = "button";
              chip.style.gridColumn = String(column);
              chip.style.gridRow = "1";
              chip.title = `${nm(col)}. Health check ${latest.date}${stale ? " (more than 90 days ago)" : ""}: ${latest.score.value === null ? "no score" : `${latest.score.value.toFixed(1)} of 5`} — open it`;
              chip.addEventListener("click", (e) => {
                e.stopPropagation();
                void import("../health/checkDialog").then(({ openHealthCheck }) =>
                  openHealthCheck({ host: wrap, scope, mayRun: canManage(), isAdmin: viewer.role !== "user", onChanged: () => render() })
                );
              });
              grid.appendChild(chip);
            });
          });
        }
        at += sp.span;
        ci += sp.span;
      });
      if (columns.length === 0) {
        const none = el("div", "app-cp-colhead app-cp-colhead-empty", "No sub-pillars");
        grid.appendChild(none);
      }

      // row 3: Priorities
      // the row's label carries the key to the cards' three circles (Ben,
      // 2026-11-17: the circles had no legend) — in the rail, beside the
      // cards it explains, where it costs the matrix no room
      const prLabel = el("div", "app-cp-label");
      prLabel.appendChild(el("div", undefined, "Priorities"));
      const key = statusLegend(stateHex, { stack: true });
      key.title = "Each priority's initiatives: on track, support needed, off track";
      prLabel.appendChild(helpName("pri.matrix.key", key));
      grid.appendChild(prLabel);
      for (const col of columns) {
        const cell = el("div", "app-cp-cell");
        cell.addEventListener("click", () => {
          state.lastColumn = col.id;
        });
        const items = byColumn.get(col.id) ?? [];
        for (const p of items) cell.appendChild(cardFor(p, col));
        // empty cells stay blank — the toolbar's ＋ Priority is the one
        // door (Ben, 2026-08-19); clicking a column still preselects it
        if (items.length === 0) cell.appendChild(el("div", "app-cp-empty-cell", ""));
        grid.appendChild(cell);
      }
      if (columns.length === 0) grid.appendChild(el("div", "app-cp-cell"));

      // ---- the decision zone (2026-11-18): what waits on this org, under
      // the priorities and in their columns. "Proposed" is what was
      // raised from below (issue 13, 2026-11-16); "Cascaded to you" is
      // what was sent from above — it used to be a header chip and a
      // pop-up list. Each row is absent when empty and OPEN unless the
      // person folds it. Dashed, no tallies: none of it counts yet.
      const filtered = onlyL1 !== null || focusNow() !== null;
      /** A row of the zone: the label that folds it, a cell per column. */
      const zoneRow = (key: "proposed" | "cascaded" | "plannedOut" | "linkAsks", name: string, tiles: { col: string; card: () => HTMLElement }[]) => {
        // a tile whose sub-pillar is not a column on screen: hidden by a
        // filter like everything else; with no filter it has lost its
        // column and stands in the first one rather than vanish
        const shown = new Set(columns.map((c) => c.id));
        const placed = tiles.filter((t) => shown.has(t.col));
        const loose = filtered ? [] : tiles.filter((t) => !shown.has(t.col));
        if (placed.length + loose.length === 0) return;
        const open = zoneOpen[key];
        const label = el("button", "app-cp-label app-cp-proposedlabel app-cp-zonelabel", `${open ? "▾" : "▸"} ${name}`) as HTMLButtonElement;
        label.type = "button";
        label.title = open ? `Fold “${name}”` : `Show the ${placed.length + loose.length} under “${name}”`;
        label.setAttribute("aria-expanded", String(open));
        helpName("pri.matrix.zone", label);
        label.addEventListener("click", () => {
          zoneOpen[key] = !zoneOpen[key];
          render();
        });
        grid.appendChild(label);
        columns.forEach((col, n) => {
          const cell = el("div", "app-cp-cell app-cp-proposedrow");
          const items = [...placed.filter((t) => t.col === col.id), ...(n === 0 ? loose : [])];
          if (!open) {
            if (items.length > 0) {
              const chip = el("button", "app-cp-proposedcount", String(items.length)) as HTMLButtonElement;
              chip.type = "button";
              chip.title = `Show the ${items.length} here`;
              chip.addEventListener("click", () => {
                zoneOpen[key] = true;
                render();
              });
              cell.appendChild(chip);
            }
          } else {
            for (const t of items) cell.appendChild(t.card());
          }
          grid.appendChild(cell);
        });
        if (columns.length === 0) grid.appendChild(el("div", "app-cp-cell"));
      };
      const waiting = waitingHere();
      const waitingTiles = (list: PriorityAssignment[]) =>
        list.flatMap((a) => {
          const p = data.priorities.find((x) => x.id === a.priorityId);
          return p ? [{ col: colOf(p), card: () => waitingCard(a, p) }] : [];
        });
      zoneRow("proposed", "Proposed", [...proposedFor(state.org).map((p) => ({ col: colOf(p), card: () => proposedCard(p) })), ...waitingTiles(waiting.fromBelow)]);
      zoneRow("cascaded", "Cascaded to you", waitingTiles(waiting.fromAbove));
      // initiatives asking to link to a priority here, for those who may
      // decide (issue 12, 2026-12-21): each under its priority's column
      zoneRow("linkAsks", "Asking to link", linkAsksFor(linkAskCtx, visibleFor(state.org)).map((a) => ({ col: colOf(a.priority), card: () => linkAskCard(linkAskCtx, a, () => ctx.open(a.priority)) })));
      // a year NOT YET BEGUN (report 3, 2026-12-13): open priorities
      // planned to end before it wait here, each under its column, until
      // extended into the year. Folded unless the person opens it.
      zoneRow("plannedOut", `Planned to end before ${state.period}`, plannedOutFor(state.org).map((p) => ({ col: colOf(p), card: () => plannedOutCard(p) })));
      return box;
    };

    /** A proposal in the Proposed row: its statement and who proposed it,
     *  dashed, no tallies — click opens it (Accept / Decline live there). */
    const proposedCard = (p: Priority): HTMLElement => {
      const card = helpName("pri.matrix.waiting", el("button", "app-cp-card app-cp-card-proposed")) as HTMLButtonElement;
      card.type = "button";
      card.appendChild(el("div", "app-cp-statement", p.statement));
      card.appendChild(el("div", "app-cp-proposedmeta", p.ownerName !== "" ? `Proposed · owner ${p.ownerName}` : "Proposed"));
      card.title = canApprove(p.org) ? "Open to accept or decline" : "Waiting for the org's owner or an admin";
      card.addEventListener("click", () => ctx.open(p));
      return card;
    };

    /** A priority waiting for a year NOT YET BEGUN (issue review
     *  2026-12-13, report 3): planned to end before the year in view, so
     *  not in its columns. A simplified card like a proposal's (Ben, in
     *  the test walk: the full tile said too much, and Extend was under
     *  it) — its statement, when it ends, and the one thing to do, in
     *  view. One click EACH (Ben): an "extend all" would be the yearly
     *  carry-forward that 2026-10-02 replaced. */
    const plannedOutCard = (p: Priority): HTMLElement => {
      const adopted = forOrg(state.org).adopted.some((x) => x.id === p.id);
      const card = helpName("pri.matrix.ended", el("div", "app-cp-card app-cp-card-proposed app-cp-card-plannedout"));
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      card.title = "Open the priority";
      card.appendChild(el("div", "app-cp-statement", p.statement));
      const foot = el("div", "app-cp-plannedoutfoot");
      foot.appendChild(el("span", "app-cp-proposedmeta", `Ends ${p.plannedEnd}${p.ownerName !== "" ? ` · ${p.ownerName}` : ""}`));
      if (!adopted && canManageOrg(viewer, p.org, owners)) {
        const extend = helpName("pri.matrix.ended.extend", el("button", "app-btn app-cp-plannedoutbtn", `Extend to ${state.period}`)) as HTMLButtonElement;
        extend.type = "button";
        extend.title = `Carry this priority into ${state.period}: its planned end moves to ${state.period}`;
        extend.addEventListener("click", (e) => {
          e.stopPropagation();
          void extendPriority(p);
        });
        foot.appendChild(extend);
      } else {
        foot.appendChild(el("span", "app-cp-proposedmeta", adopted ? `Extended by ${orgName(p.org)}` : "Extended by its org's owner"));
      }
      card.appendChild(foot);
      const open = () => ctx.open(p);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === card) {
          e.preventDefault();
          open();
        }
      });
      return card;
    };

    /** A cascade sent to this org, or a pull a direct report proposed,
     *  still to be answered: the priority's statement and where it came
     *  from, dashed like a proposal. Click opens the priority itself,
     *  where the answer is given. */
    const waitingCard = (a: PriorityAssignment, p: Priority): HTMLElement => {
      const pulled = isPulledProposal(a);
      const held = a.status === "onhold";
      // raised because an initiative is shown here: the card says which,
      // in place of "pulled from …" (report 4, 2026-12-13)
      const driven = pulled && !held ? drivenWords(driversOf(p.id, state.org, initiativeList), a.decidedByName) : "";
      const card = helpName("pri.matrix.waiting", el("button", "app-cp-card app-cp-card-proposed" + (held ? " app-cp-card-held" : ""))) as HTMLButtonElement;
      if (held) helpName("pri.matrix.held", card);
      card.type = "button";
      card.appendChild(el("div", "app-cp-statement", p.statement));
      card.appendChild(
        el(
          "div",
          "app-cp-proposedmeta",
          pulled && driven !== "" ? `Proposed · ${driven}` : pulled ? `Proposed · pulled from ${orgName(p.org)}${a.decidedByName !== "" ? ` by ${a.decidedByName}` : ""}` : held ? `On hold · from ${orgName(p.org)}` : `From ${orgName(p.org)}${p.ownerName !== "" ? ` · ${p.ownerName}` : ""}`
        )
      );
      const decides = pulled ? canApprove(state.org) : canManage();
      card.title = held && a.reason !== "" ? `On hold — “${a.reason}”` : decides ? "Open to accept or decline" : pulled ? "Waiting for the org's owner or an admin" : "Waiting for someone who manages this org";
      card.addEventListener("click", () => ctx.open(p));
      return card;
    };

    /** The priorities with no column in the year shown (their sub-pillar
     *  ended and nothing follows it): a band of their own under the
     *  matrix, each with the one thing to do about it. It was a line of
     *  links that opened Edit for anyone, and it counted priorities that
     *  were only hidden by a pillar filter. */
    const renderUnplaced = (): HTMLElement | null => {
      const visible = visibleFor(state.org);
      const lost = orphansOf(visible, colOf, livePillars());
      if (lost.length === 0) return null;
      const adoptedIds = new Set(forOrg(state.org).adopted.map((p) => p.id));
      const box = el("div", "app-cp-unplacedband");
      const open = zoneOpen.unplaced;
      const label = helpName("pri.matrix.unplaced", el("button", "app-cp-label app-cp-proposedlabel", `${open ? "▾" : "▸"} Unplaced`)) as HTMLButtonElement;
      label.type = "button";
      label.title = `${lost.length} priorit${lost.length === 1 ? "y" : "ies"} whose sub-pillar is not in use in ${state.period}`;
      label.setAttribute("aria-expanded", String(open));
      label.addEventListener("click", () => {
        zoneOpen.unplaced = !zoneOpen.unplaced;
        render();
      });
      const cell = el("div", "app-cp-cell app-cp-unplacedrow");
      if (!open) {
        cell.appendChild(el("span", "app-cp-muted", `${lost.length} unplaced`));
      } else {
        for (const p of lost) {
          const adopted = adoptedIds.has(p.id);
          const item = el("div", "app-cp-unplaceditem");
          item.appendChild(priorityCard(p, adopted, "comfortable"));
          if (!adopted && canManageOrg(viewer, p.org, owners)) {
            const place = helpName("pri.matrix.placeunder", el("button", "app-link", "Place under…")) as HTMLButtonElement;
            place.type = "button";
            place.addEventListener("click", () => void placeUnder(p));
            item.appendChild(place);
          } else {
            item.appendChild(el("span", "app-cp-muted", adopted ? `Placed by ${orgName(p.org)}` : "Placed by its org's owner"));
          }
          cell.appendChild(item);
        }
      }
      box.append(label, cell);
      return box;
    };

    /** "Place under…": the year's sub-pillars; the priority sits under
     *  the one chosen FROM that year on, its earlier years as they were. */
    const placeUnder = (p: Priority): Promise<void> =>
      new Promise((resolve) => {
        const m = modal(wrap, "Place under a sub-pillar", `“${p.statement.slice(0, 90)}” — from ${state.period}; its earlier years stay as they were.`);
        const sel = el("select", "app-input") as HTMLSelectElement;
        const none = el("option", "", "Choose…") as HTMLOptionElement;
        none.value = "";
        sel.appendChild(none);
        const subs = objectiveColumns(livePillars(), null);
        for (const top of strategyChips(livePillars())) {
          const kids = subs.filter((c) => c.parentId === top.id);
          if (kids.length === 0) continue;
          const group = document.createElement("optgroup");
          group.label = nm(top);
          for (const c of kids) {
            const o = el("option", "", nm(c)) as HTMLOptionElement;
            o.value = c.id;
            group.appendChild(o);
          }
          sel.appendChild(group);
        }
        const f = field("Sub-pillar", sel);
        f.querySelector(".app-field-label")?.appendChild(requiredStar());
        m.body.appendChild(f);
        const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
        cancel.type = "button";
        cancel.addEventListener("click", () => {
          m.close();
          resolve();
        });
        const save = el("button", "app-btn app-btn-primary", "Place") as HTMLButtonElement;
        save.type = "button";
        save.disabled = true;
        sel.addEventListener("change", () => {
          save.disabled = sel.value === "";
        });
        save.addEventListener("click", () => {
          const to = sel.value;
          if (to === "") return;
          m.close();
          void (async () => {
            const moved = moveFrom(settings.period, p, state.period, to);
            const next: Priority = { ...p, pillarId: moved.pillarId, placements: moved.placements };
            await savePriority(next, data);
            Object.assign(p, next);
            await appendEvent(p, "edited", { fields: "sub-pillar", from: state.period }, actor());
            await reload();
            resolve();
          })();
        });
        m.footer.append(cancel, save);
        sel.focus();
      });

    const priorityCard = (p: Priority, adopted: boolean, density: ReturnType<typeof densityFor>): HTMLElement => {
      const ps = pStatus(p);
      // a tile and its parts carry the help callouts' names: where tiles
      // repeat, the engine marks ONE (help/helpEngine.ts)
      const card = helpName("pri.matrix.tile.edge", helpName("pri.matrix.tile", el("div", "app-cp-card")));
      card.style.borderLeftColor = stateHex(ps.state);
      card.appendChild(helpName("pri.matrix.tile.statement", el("div", "app-cp-statement", p.statement)));
      // its short description, WHOLE, in plain weight under the title
      // (Ben's walk, 2026-12-06: no cut and no "…")
      if (state.showDescription && p.shortDescription !== "") card.appendChild(helpName("pri.matrix.tile.desc", el("div", "app-cp-desc", p.shortDescription)));
      // on track / flagged / off track — the three counts every surface
      // carries (the status rule, 2026-11-17)
      const meta = el("div", "app-cp-tallies");
      // …and they ARE the count: no "· n" beside them (Ben, 2026-11-17 —
      // the total only repeated their sum)
      meta.appendChild(helpName("pri.matrix.tile.circles", priorityCounts(ps, stateHex, density === "compact" ? "xs" : "s", false)));
      // its own actions are NOT counted on the tile (Ben, 2026-11-19: the
      // "1 action" beside the circles was distracting) — a late one still
      // turns the edge and is named in the circles' tooltip
      card.appendChild(meta);
      // its objectives, as charts under the circles (Ben, 2026-11-18 —
      // they were a row of their own): titled by the objective's words,
      // no numbers, two to a row
      if (showObjectives()) card.appendChild(helpName("pri.matrix.tile.charts", objectiveCharts(objectivesOf(p), tilePaint, MEASURE_CAP)));
      // cascade lineage and sender flags live in the detail overlay, not
      // on the card (Ben, 2026-08-19)
      if (p.status !== "active") {
        card.appendChild(el("div", "app-cp-flag", p.status === "completed" ? "✓ Completed" : p.status === "archived" ? "▣ Archived" : "▣ Retired"));
      }
      if (parentClosed(p, data.priorities)) card.appendChild(el("div", "app-cp-flag app-cp-flag-amber", "▲ Parent completed — decide"));
      if (reviewDue(settings.period, p, state.period, currentPeriod)) card.appendChild(el("div", "app-cp-flag app-cp-flag-amber", `⟳ Past its planned end (${p.plannedEnd}) — review`));
      // owner actions (⋮): P1 offers Edit + reorder; Cascade to… / Complete arrive with P2
      if ((canManage() && !adopted) || (adopted && canRaiseOn(p))) {
        const kebab = el("button", "app-cp-kebab", "⋮") as HTMLButtonElement;
        kebab.type = "button";
        kebab.title = adopted ? "Add action" : "Edit · cascade · reorder · complete";
        kebab.addEventListener("click", (e) => {
          e.stopPropagation();
          openCardMenu(kebab, p);
        });
        card.appendChild(helpName("pri.matrix.tile.menu", kebab));
      }
      card.addEventListener("click", () => {
        state.lastColumn = p.pillarId;
        openOverlay(p);
      });
      return card;
    };

    const openCardMenu = (anchor: HTMLElement, p: Priority) => {
      const item = (label: string, run: () => void, disabled = false): MenuEntry => ({ label, run, disabled });
      // shown here adopted: the row is its own org's — an action raised
      // on it HERE is all this org may add
      if (!sameOrg(p.org, state.org)) {
        const m = openMenu(anchor, [item("Add action…", () => addActionTo(p), !canRaiseOn(p))]);
        cleanups.push(() => m.close());
        return;
      }
      const siblings = visibleFor(state.org).filter((x) => colOf(x) === colOf(p) && orgKey(x.org) === orgKey(state.org));
      const i = siblings.indexOf(p);
      // SHORTCUTS only (report 11, issue review 2026-12-08): the menu had
      // grown to ten entries, most of them a second road to something
      // the popup does. Edit, Cascade, Complete, Archive, Move back and
      // Reopen are the popup's — its Details and Cascade tabs, its ⋮ and
      // its header — and a click on the tile opens it.
      const m = openMenu(anchor, [
        item("Add action…", () => addActionTo(p), !canRaiseOn(p)),
        item("Move up", () => void reorder(siblings, i, i - 1), i <= 0),
        item("Move down", () => void reorder(siblings, i, i + 1), i < 0 || i >= siblings.length - 1),
        // its planned end is before the year in view: the flag's own
        // answer (report 23, 2026-11-25) — and the way INTO a year not
        // yet begun, from the band (report 3, 2026-12-13)
        endsBefore(settings.period, p, state.period) && item(`Extend to ${state.period}`, () => void extendPriority(p)),
      ]);
      cleanups.push(() => m.close());
    };

    /** "Extend to <the year in view>": the planned end moves to that
     *  year and the review flag goes. Nothing more is asked while its
     *  sub-pillar carries into the year; where it ended with nothing
     *  following, the one question is which of the year's sub-pillars it
     *  sits under from then on (placeUnder — earlier years keep their
     *  home); with no sub-pillars set for the year it is extended and
     *  said to be Unplaced until they are. */
    const extendPriority = async (p: Priority) => {
      const year = state.period;
      if (year === "") return;
      const was = p.plannedEnd;
      const next: Priority = { ...p, plannedEnd: year };
      await savePriority(next, data);
      Object.assign(p, next);
      await appendEvent(p, "edited", { fields: "planned end", from: was, to: year }, actor());
      const subs = objectiveColumns(livePillars(), null);
      const placed = subs.some((c) => c.id === colOf(p));
      await reload();
      if (placed) return;
      if (subs.length === 0) {
        await promptConfirm({
          title: `Extended to ${year}`,
          note: `No sub-pillars are set for ${year} yet, so “${p.statement.slice(0, 90)}” is Unplaced until they are.`,
          confirmLabel: "Close",
          hideCancel: true,
        });
        return;
      }
      await placeUnder(data.priorities.find((x) => x.id === p.id) ?? p);
    };

    const reorder = async (siblings: Priority[], from: number, to: number) => {
      if (to < 0 || to >= siblings.length) return;
      const list = siblings.slice();
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      list.forEach((p, i) => (p.order = i + 1));
      for (const p of list) await savePriority(p, data);
      const actor = { whoId: viewer.whoId, who: me?.who ?? who?.name ?? "" };
      await appendEvent(moved, "reordered", { to: to + 1 }, actor);
      await reload();
    };

    const renderOther = (): HTMLElement => {
      const strip = el("div", "app-cp-other");
      if (!state.showOther) {
        strip.style.display = "none";
        return strip;
      }
      // A REAL count, with the list behind it (issue review 2026-12-13,
      // report 4). It read "0 … initiatives arrive with a later update"
      // from before initiatives existed until now. What it counts: active
      // initiatives listed at this org — filed here, or naming it among
      // their other organisations — under NO priority this page shows. An
      // initiative whose priority this org declined lands here.
      const shown = new Set<string>();
      for (const p of visibleFor(state.org)) {
        shown.add(p.id);
        for (const d of countedDescendants(p, data.priorities)) shown.add(d.id);
      }
      // a confidential one is neither counted nor named here
      const others = otherInitiatives(state.org, initiativeList, shown).filter((i) => !i.confidential);
      const n = others.length;
      strip.appendChild(el("span", undefined, `Other — ${n} initiative${n === 1 ? "" : "s"} not under a priority on this page`));
      if (n > 0) {
        const list = el("button", "app-link app-cp-otherlist", "Show") as HTMLButtonElement;
        list.type = "button";
        list.title = "List them; each opens its board";
        list.addEventListener("click", () => {
          const m = openMenu(
            list,
            others.map((i) => ({
              label: i.title,
              disabled: i.boardId === "",
              title: i.boardId === "" ? "A single-action initiative has no board" : `Open ${i.title}`,
              run: () => {
                rememberBoardOrigin("#/priorities");
                window.location.hash = `#/board/${i.boardId}`;
              },
            }))
          );
          cleanups.push(() => m.close());
        });
        strip.appendChild(list);
      }
      return strip;
    };

    // ---- add / edit -----------------------------------------------------------

    const actor = () => ({ whoId: viewer.whoId, who: me?.who ?? who?.name ?? "" });

    /** ＋ Priority (Ben, 2026-11-06): ONE dialog with a Pull from above /
     *  New priority toggle — pull by default below the company; the
     *  company has nothing above it and goes straight to a new one. */
    const openAddMenu = () => {
      if (orgLevel(state.org) === "company") {
        void addPriority();
        return;
      }
      pullFromAbove(ctx, state.org, { onNew: () => void addPriority(true) });
    };
    const pullButton = (cls: string): HTMLButtonElement => {
      const b = el("button", cls, "＋ Pull from above") as HTMLButtonElement;
      b.type = "button";
      b.title = "Adopt a priority set above this org";
      b.addEventListener("click", () => pullFromAbove(ctx, state.org));
      return b;
    };

    /** ＋ Priority → New (report 11, issue review 2026-12-08): the
     *  STATEMENT and the SUB-PILLAR. The sub-pillar is always there to
     *  choose (Ben, 2026-12-09: taking it from the column last clicked,
     *  unseen, was "too obscure"); that column is offered as the choice
     *  when there is one. Its year and owner take their defaults, said
     *  in one muted line. It saves, and the popup opens on Details,
     *  where everything else about it is set. Cascading is done on the
     *  popup's Cascade tab. */
    const addPriority = async (withToggle = false) => {
      const draft = newPriority(state.org, state.period !== "" ? state.period : currentPeriod);
      // the org's owner by default; the person adding it when none is set
      const defaultOwner = ownerFor(state.org) ?? (me ? { whoId: me.whoId, who: me.who } : null);
      if (defaultOwner) {
        draft.ownerId = defaultOwner.whoId;
        draft.ownerName = defaultOwner.who;
      }
      // the org's owner or an admin adds; anyone else who may add
      // PROPOSES — it waits in the Proposed row (issue 13, 2026-11-16)
      const approves = canApprove(state.org);
      const ok = await shortPriorityDialog({
        host: wrap,
        title: approves ? "Add priority" : "Propose a priority",
        saveLabel: approves ? "Add" : "Propose",
        priority: draft,
        pillars: data.pillars,
        periodSettings: settings.period,
        viewYear: state.period,
        preselectPillarId: state.lastColumn,
        askSubPillar: true,
        periods: periodsOnOffer(),
        roster,
        ownerPicker: ownerPickerFor(state.org),
        onPull: withToggle ? () => openAddMenu() : undefined,
      });
      if (!ok) return;
      // last in the column it landed in
      draft.order = visibleFor(state.org).filter((x) => colOf(x) === colOf(draft)).length + 1;
      if (!approves) draft.status = "proposed";
      draft.rowId = await savePriority(draft, data);
      data.priorities.push(draft);
      await appendEvent(draft, approves ? "created" : "proposed", { statement: draft.statement }, actor());
      if (!approves) {
        zoneOpen.proposed = true; // show the person where it went
        // …and offer to tell the one who decides
        offerStepMessage({ step: "proposed", statement: draft.statement, org: state.org, to: [ownerFor(state.org)?.whoId ?? ""], linkOrg: state.org, period: state.period }, actor(), roster);
      }
      await reload();
      const made = data.priorities.find((x) => x.id === draft.id);
      if (made) {
        rememberPopupTab(made.id, "details");
        openOverlay(made);
      }
    };

    // to first paint: the figure in the toolbar is this, and is set before
    // the screen draws so the first drawing carries it; the drawing's own
    // few milliseconds are added after it
    loadTotalMs = tnow() - loadStart;
    render();
    loadTotalMs = tnow() - loadStart;
    wrap.querySelectorAll<HTMLElement>(".app-cp-loadtime").forEach((n) => (n.textContent = seconds(loadTotalMs ?? 0)));
    // the tab pressed again, or the window returned to (Ben, 2026-12-29):
    // what has moved, by anyone's hand, is read behind the screen as it
    // stands, and the screen is drawn again only if it says something
    // else. (Report 2 of 2026-12-08 did this for this window's own
    // writes alone.) Settings, people and the organisation itself come
    // with the next opening of Home.
    if (!card) {
      const any = (moved: Set<string>, ...keys: TableKey[]) => keys.some((k) => moved.has(k));
      cleanups.push(
        keepFresh({
          tabs: ["priorities"],
          root: wrap,
          tables: ["initiatives", "boards", "cards", "readings", "drivers", "actions", "pillars", "priorities", "assignments"],
          since: readSince,
          busy: () => dead,
          read: async (moved) => {
            const company = state.org.company;
            const [metrics, acts, cascade] = await Promise.all([
              any(moved, "initiatives", "boards", "cards", "readings", "drivers") ? readMetrics() : null,
              any(moved, "actions")
                ? import("../store/actions").then(async (m) => {
                    const [ofInitiatives, ofPriorities] = await Promise.all([m.actionsForInitiatives(), m.actionsForPriorities()]);
                    return { ofInitiatives, ofPriorities };
                  })
                : null,
              any(moved, "pillars", "priorities", "assignments") ? loadCascade(company) : null,
            ]);
            const owned = (cascade ?? data).priorities.filter((p) => (p.ownMetrics ?? []).length > 0);
            const own = any(moved, "readings", "drivers", "priorities")
              ? await loadOwnMetricLasts(owned.map((p) => ({ id: p.id, site: p.org.site, metrics: p.ownMetrics ?? [] }))).catch(() => null)
              : null;
            if (dead || state.org.company !== company) return null;
            const newMetrics = metrics !== null && !(sameData(metrics.inits, initiativeList) && sameData(metrics.state, metricState));
            const newActs = acts !== null && !(sameData(acts.ofInitiatives, initiativeActions) && sameData(acts.ofPriorities, priorityActions));
            const newCascade = cascade !== null && !sameData(cascade, data);
            const newOwn = own !== null && !sameData(own, ownLasts);
            if (!newMetrics && !newActs && !newCascade && !newOwn) return null;
            return () => {
              if (metrics) takeMetrics(metrics);
              if (acts) {
                initiativeActions = acts.ofInitiatives;
                priorityActions = acts.ofPriorities;
                memoSet("priActions", acts.ofPriorities);
              }
              if (own) {
                ownLasts.clear();
                for (const [k, v] of own) ownLasts.set(k, v);
                for (const p of owned) for (const m of p.ownMetrics ?? []) ownAsked.add(`${p.id}|${m.key}`);
              }
              if (cascade) {
                data = cascade;
                memoSet(`cascade|${company}`, cascade);
              }
              render();
            };
          },
        })
      );
    }
    // returned from an initiative board's crumb: reopen the overlay it
    // was opened from (boardOrigin handoff; tab mode only)
    if (!card) {
      // …or sent here from Improvement's ⋮ to open the admin table
      try {
        if (sessionStorage.getItem(OPEN_ADMIN_KEY) !== null) {
          sessionStorage.removeItem(OPEN_ADMIN_KEY);
          if (adminScopeFor(viewer.role, viewer.site) !== null) openAdmin();
        }
      } catch {
        /* the tab itself is the landing */
      }
      try {
        const reopenId = sessionStorage.getItem(REOPEN_PRIORITY_KEY);
        if (reopenId !== null) {
          sessionStorage.removeItem(REOPEN_PRIORITY_KEY);
          const p = data.priorities.find((x) => x.id === reopenId);
          if (p) openOverlay(p);
        }
      } catch {
        /* the tab itself is the landing */
      }
    }
  })().catch((err) => {
    stopLoading();
    wrap.appendChild(
      el("div", "app-board-note", `Priorities could not load: ${err instanceof Error ? err.message : String(err)}`)
    );
  });

  return () => {
    dead = true;
    for (const fn of cleanups) fn();
    wrap.remove();
  };
}

// keep the roster type in play for the dialogs' signatures
export type { RosterPerson };
export type { PrioritySettings };
