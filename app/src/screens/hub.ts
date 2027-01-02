// Home screen — LeanHub. Hosted: everything from the Dataverse store
// (meetings join, viewer action rollup, org tree, prefs, protected
// times), with the viewer self-registering into LTK People on first
// visit. Dev server (no host): demo data, writes logged.

import { cardLabel } from "../../../controls/CardSettings/registry";
import { LeanHubView } from "../../../controls/LeanHub/editor";
import {
  parseHubMeetings,
  parsePrefs,
  parseProtectedTimes,
} from "../../../controls/LeanHub/types";
import type { PlanMount } from "../../../controls/LeanHub/types";
import { boardChannelKey, LtkAction, parseActionsJson } from "../../../shared/schema/actions";
import { priorityOfKey } from "../../../shared/schema/actionLinks";
import { ACTION_SAVED_EVENT } from "../../../shared/ui/actionLinkProvider";
import { effectiveTabs } from "../../../shared/schema/hubTabs";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { parsePeople } from "../../../shared/schema/people";
import { appTheme, editorHost } from "../cardHost";
import { boardHash, boardUrl, hasPendingDocView, hasPendingPrioritiesView, hasPendingWorkDoc, takePendingAction } from "../links";
import { currentViewer, detectHost } from "../runtime";
import { readTaskCount } from "../taskBadge";
import { onTabFronted, tabFronted } from "../store/changes";
import { keepFresh } from "../keepFresh";
import { comeBack } from "../actions/comeBack";
import { LoadClock, loadClock } from "../loadTiming";
import { effectivePerson } from "../viewAs";
import { actionsAwaitingEndorsement, actionsForViewer, actionsRaisedBy, openActions, openActionsInOrg, upsertActions } from "../store/actions";
import { track } from "../store/inflight";
import { guardSave } from "../prompts";
import { scopeTokens } from "../actions/orgStamp";
import { boardLayouts, canViewBoard, listBoards } from "../store/boards";
import { places } from "../store/places";
import { selfHealCatalog } from "../store/catalog";
import {
  meetingCategories,
  protectedTimesJson,
  orgJson,
  mergeUserPrefs,
  archivedSites,
  siteHubTabs,
  userPrefsAndHelp,
} from "../store/config";
import { parseManifest } from "../store/mappers";
import { allSiteProcessRoots, listProcessNodes } from "../store/processes";
import { listPeople, upsertPerson, viewerPerson } from "../store/people";
import {
  ACTIONS,
  ACTION_SOURCES,
  BOARDS,
  ORG_TREE,
  PEOPLE,
  PROTECTED_TIMES,
  VIEWER_ID,
} from "../demoData";
import { el } from "../../../shared/ui/dom";
import { helpSeen, helpShapes } from "../help/dot";
import { helpNone, helpSurface } from "../help/help";
import actShapes from "../help/shapes/act.generated.json";
import homeShapes from "../help/shapes/home.generated.json";
import { bootFail, loadInto, routeAgain, showLoading } from "../loading";

/** Everything one hub paint needs — the result of one boot round. */
interface HubData {
  viewerId: string;
  site: string;
  meetingsRaw: string;
  peopleRaw: string;
  orgRaw: string;
  protectedRaw: string;
  prefsRaw: string;
  /** The screens this person has opened help on (the dot). */
  helpSeen: Record<string, string>;
  actions: LtkAction[];
  sourceLabels: Record<string, string>;
  visibleBoards: Awaited<ReturnType<typeof listBoards>>;
  processNodes: Awaited<ReturnType<typeof listProcessNodes>>;
  siteRoots: Record<string, string>;
  categories: Awaited<ReturnType<typeof meetingCategories>>;
  me: Awaited<ReturnType<typeof viewerPerson>>;
}

/** The last boot round, kept for the session. Returning to the hub
 *  paints from this INSTANTLY (the "coming back from a board feels
 *  slow" complaint was a full ~8-query round on every return); a fresh
 *  round always runs in the background and re-feeds the view's setters
 *  — stale for a beat, never wrong for long. */
let hubCache: HubData | null = null;
// a profile save (My profile) drops the cached round: the site drives
// the tabs, meetings and protected times (issue 31)
window.addEventListener("ltk-profile-changed", () => {
  hubCache = null;
});

/** How the hub was last opened, for the load readout; a paint from the
 *  round kept for the session reads nothing and is not timed. */
let hubLoad: LoadClock | null = null;

/** The boards whose cards this sitting has named: a round read again
 *  names them again. */
const cardsNamed = new Set<string>();

/** The boards whose cards these actions were raised on. */
export function boardsOfCards(actions: Pick<LtkAction, "instanceId">[]): string[] {
  const out = new Set<string>();
  for (const a of actions) {
    const [board, card] = a.instanceId.split(":");
    if (card !== undefined && a.instanceId !== boardChannelKey(board) && !/^(hub|priority)$/.test(board)) out.add(board);
  }
  return [...out];
}

/** The layouts of the boards these actions sit on, and of those named
 *  before: a layout is read for its cards' names alone (2027-01-02). One
 *  that cannot be read leaves the board's name to stand for the card. */
async function layoutsFor(actions: LtkAction[]): Promise<Map<string, string>> {
  for (const id of boardsOfCards(actions)) cardsNamed.add(id);
  const read = cardsNamed.size === 0 ? [] : await boardLayouts([...cardsNamed]).catch(() => []);
  return new Map(read.map((l) => [l.boardId, l.manifestRaw]));
}

/** What each action's home is called: the board and the card, or the
 *  board's own channel. */
function labelsFor(boards: HubData["visibleBoards"], layouts: Map<string, string>): Record<string, string> {
  const sourceLabels: Record<string, string> = {};
  for (const b of boards) {
    // the board's own channel (quick add, a relink onto an initiative)
    sourceLabels[boardChannelKey(b.boardId)] = b.name;
    for (const slot of parseManifest(layouts.get(b.boardId) ?? "").slots) {
      // actions carry instanceId = boardId:cardId (the app's action key)
      sourceLabels[`${b.boardId}:${slot.cardId}`] = `${b.name} · ${slot.title || cardLabel(slot.cardType)}`;
    }
  }
  return sourceLabels;
}

/** Actions raised on a priority: named by its statement, one row each. */
async function priorityLabels(actions: LtkAction[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const priorityIds = [...new Set(actions.map((a) => priorityOfKey(a.instanceId)).filter((id) => id !== ""))];
  if (priorityIds.length === 0) return out;
  const { priorityStatement } = await import("../store/priorities");
  const named = await Promise.all(priorityIds.map((id) => priorityStatement(id).catch(() => "")));
  for (const a of actions) {
    const at = priorityIds.indexOf(priorityOfKey(a.instanceId));
    if (at >= 0 && named[at] !== "") out[a.instanceId] = `Priority · ${named[at]}`;
  }
  return out;
}

/** The boards that are RITUALS: an initiative's board is a board too, and
 *  the Rituals view listed every one (issue review 2026-12-30). */
export const ritualsOf = <B extends { kind: string }>(boards: B[]): B[] => boards.filter((b) => b.kind === "meeting");

async function fetchHubData(
  viewer: {
    objectId: string;
    name: string;
    email: string;
  },
  clock: LoadClock = loadClock()
): Promise<HubData> {
  const viewerId = viewer.objectId;
  const { timed } = clock;
  // ONE parallel round for every read. Until 2026-12-29 the priorities'
  // names, the processes, the sites' process roots and the protected
  // times waited for the round and then for each other; what needs
  // another read now follows THAT read alone.
  const meP = timed("You", () => viewerPerson(viewerId), { rows: () => null });
  const actionsP = timed("Your actions", () => actionsForViewer(viewerId));
  const nodesP = timed("Processes", listProcessNodes).catch(() => []);
  const [meFirst, allBoards, roster, myActions, org, prefs, cats, archived, processNodes, siteRoots, protectedFirst, named, layouts] = await Promise.all([
    meP,
    timed("Boards", () => listBoards()),
    timed("People", () => listPeople()),
    actionsP,
    timed("Organisation", () => orgJson(), { rows: () => null }),
    timed("Your preferences", () => userPrefsAndHelp(viewerId), { rows: () => null }),
    timed("Ritual categories", meetingCategories),
    archivedSites().catch(() => [] as string[]),
    nodesP,
    nodesP.then(() => allSiteProcessRoots()).catch(() => ({}) as Record<string, string>),
    meP.then((p) => (p && p.site !== "" ? protectedTimesJson(p.site) : "[]")),
    actionsP.then((list) => (list.some((a) => priorityOfKey(a.instanceId) !== "") ? timed("Names of priorities", () => priorityLabels(list), { rows: (v) => Object.keys(v).length }) : {})),
    actionsP.then((list) => timed("Names of cards", () => layoutsFor(list), { rows: (v) => v.size })),
  ]);
  // self-register the viewer into the roster on first visit
  let me = meFirst;
  if (!me) {
    me = {
      whoId: viewerId,
      who: viewer.name,
      email: viewer.email,
      site: "",
      department: "",
      area: "",
      team: "",
      role: "user",
      active: true,
    };
    // upsertPerson also fire-and-forgets the access-group sync (the
    // viewer is rarely a group owner; admins reconcile via Sync now)
    await upsertPerson(me);
  }
  const site = me.site;

  // confidential meetings exist only for their owner + participants; an
  // archived site's boards leave the hub with the site (Ben, 2026-08-19)
  const boards = allBoards.filter(
    (b) => canViewBoard(b.occurrenceSettingsRaw, viewerId) && !(b.site !== "" && archived.includes(b.site))
  );
  // cards named for another list while this round was read stay named
  const before = hubCache?.viewerId === viewerId ? hubCache.sourceLabels : {};
  const sourceLabels = { ...before, ...labelsFor(boards, layouts), ...named };
  return {
    viewerId,
    site,
    meetingsRaw: JSON.stringify(
      ritualsOf(boards)
        .filter((b) => b.occurrenceSettingsRaw.trim() !== "")
        .map((b) => ({ boardId: b.boardId, settingsJSON: b.occurrenceSettingsRaw, site: b.site, zone: b.zone }))
    ),
    peopleRaw: JSON.stringify(
      // the viewer's SITE is the working circle (Ben, 2026-09-01): its
      // people are the assignee chips, the rest of the org rides behind
      // the dialog's "Search everyone…" (secondary). Ordered by
      // closeness — self · my team · my site (alpha) · everyone else —
      // because the chip grid caps at 20 and keeps the FRONT of the
      // list. No site on the viewer = no scoping.
      [...roster]
        .sort((a, b) => {
          const rank = (p: typeof a) =>
            p.whoId === viewerId ? 0 : p.site === me?.site && p.team !== "" && p.team === me?.team && p.area === me?.area && p.department === me?.department ? 1 : p.site === me?.site ? 2 : 3;
          const ra = rank(a);
          const rb = rank(b);
          return ra !== rb ? ra - rb : a.who.localeCompare(b.who);
        })
        .map((p) => ({
          whoId: p.whoId,
          who: p.who,
          ...((me?.site ?? "") !== "" && p.site !== me?.site && p.whoId !== viewerId
            ? { secondary: true }
            : {}),
        }))
    ),
    orgRaw: org,
    processNodes,
    siteRoots,
    protectedRaw: protectedFirst,
    prefsRaw: prefs.prefs,
    helpSeen: prefs.helpSeen,
    actions: myActions,
    sourceLabels,
    visibleBoards: boards,
    categories: cats,
    me,
  };
}

// help callouts: Home's own three tabs. A tab that brings its own screen
// (Documents, Priorities…) says which help it has itself
helpShapes(actShapes);
helpShapes(homeShapes);
function homeHelp(tab: string, root: HTMLElement): void {
  if (tab === "myday") helpSurface("home.myday", root);
  else if (tab === "calendar") helpSurface("home.cadence", root);
  else if (tab === "actions") helpSurface("home.actions", root);
  else helpNone(root);
}

export function mountHub(parent: HTMLElement): () => void {
  const host = editorHost(parent);
  // an action link launched the app (2026-12-22): the opener reads
  // the action, goes to its home and opens it. It is not this mount's
  // work and outlives it, so it is taken here, once, before any wait.
  const linked = takePendingAction();
  if (linked !== "") void import("../actions/actionLink").then((m) => m.openLinkedAction(linked));
  // the My-day rollup pulls boards, roster, actions, org and prefs —
  // hold the card with the spinner + quote until it's all in
  const stopLoading = showLoading(host);
  let view: LeanHubView | null = null;
  let dead = false;
  /** Counts the changes made to an action here (see `readAgain`). */
  let touched = 0;
  /** The first round has painted: a tab fronted before that has just
   *  been read. */
  let booted = false;
  // extra-tab content (the Documents area) registers its teardown here
  const cleanups: (() => void)[] = [];

  const boot = async () => {
    const hosted = await detectHost();

    let meetingsRaw: string;
    let peopleRaw: string;
    let orgRaw: string;
    let protectedRaw: string;
    let prefsRaw = "";
    let helpRecord: Record<string, string> = {};
    let actions: LtkAction[];
    let sourceLabels: Record<string, string> = {};
    let viewerId: string;
    let me: Awaited<ReturnType<typeof viewerPerson>> = null;
    let visibleBoards: Awaited<ReturnType<typeof listBoards>> = [];
    let categories: Awaited<ReturnType<typeof meetingCategories>> = [];
    /** Set when this paint came from the session cache — a fresh round
     *  is then already running to re-feed the view. */
    let paintedFromCache = false;

    if (hosted) {
      const viewer = currentViewer()!;
      let data: HubData;
      if (hubCache !== null && hubCache.viewerId === viewer.objectId) {
        data = hubCache;
        paintedFromCache = true;
      } else {
        hubLoad = loadClock();
        data = await fetchHubData(viewer, hubLoad);
        hubCache = data;
      }
      ({
        viewerId,
        meetingsRaw,
        peopleRaw,
        orgRaw,
        protectedRaw,
        prefsRaw,
        actions,
        sourceLabels,
        visibleBoards,
        categories,
        me,
      } = data);
      helpRecord = data.helpSeen;
    } else {
      viewerId = VIEWER_ID;
      meetingsRaw = JSON.stringify(BOARDS);
      peopleRaw = JSON.stringify(PEOPLE);
      orgRaw = JSON.stringify(ORG_TREE);
      protectedRaw = JSON.stringify(PROTECTED_TIMES);
      actions = parseActionsJson(JSON.stringify(ACTIONS));
      sourceLabels = Object.fromEntries(ACTION_SOURCES.map((s) => [s.instanceId, s.label]));
      parent.prepend(
        el(
          "div",
          "app-board-note",
          "Demo mode — no Power Apps host; writes are logged, not saved."
        )
      );
    }
    stopLoading();

    view = new LeanHubView(host, {
      // the URL mirrors the fronted tab (replaceState fires no
      // hashchange, so the router never remounts the hub) — refresh
      // keeps the tab, and the Report dialog's area prefill reads it
      onTabChange: (key) => {
        // a mounted tab hears it was fronted again (report 2, 2026-12-08)
        tabFronted(key);
        homeHelp(key, host);
        const hash = key === "myday" ? "#/" : `#/${key}`;
        try {
          window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
        } catch {
          /* the tab still fronts */
        }
      },
      onSelectMeeting: (inst) => {
        window.location.hash = `#/board/${inst.boardId}/${encodeURIComponent(inst.iso)}`;
      },
      // the ONE action a person touched (2026-12-25); a save that fails is
      // said, with a way to try it again
      onActions: (changed) => {
        touched += 1; // a read travelling now is behind this change
        if (!hosted) {
          console.log("demo: actions", changed);
          // nothing is written: what waits for the write is said at once
          setTimeout(() => changed.forEach((a) => window.dispatchEvent(new CustomEvent(ACTION_SAVED_EVENT, { detail: a }))), 0);
          return;
        }
        const send = () => track(upsertActions(changed));
        const words = (changed[0]?.description || changed[0]?.issue || "your action").slice(0, 60);
        void guardSave(`action|${changed.map((a) => a.id).join(",")}`, `“${words}”`, send(), send);
      },
      // the Actions tab scoped to another person or an organisation
      // (Ben, 2026-09-23): a person = their assigned actions; an org =
      // every open action assigned to anyone PLACED there (site →
      // department → area cascade); the store's confidentiality filter
      // applies to both
      onActionsScope: (scope) => {
        lastActionsScope = scope;
        void loadScopedActions(scope);
      },
      // merge, not overwrite: other areas (Priorities view prefs) keep
      // their own keys in the same ben_preferences JSON
      onPrefs: (prefs) => {
        // the sitting's own copy too (2026-12-24): coming back to the hub
        // paints from it first, and without this a grouping chosen a
        // moment ago ("My plan") showed as the one before until the
        // fresh read landed
        if (hubCache !== null) {
          let held: Record<string, unknown> = {};
          try {
            const o = JSON.parse(hubCache.prefsRaw || "{}") as unknown;
            if (o && typeof o === "object" && !Array.isArray(o)) held = o as Record<string, unknown>;
          } catch {
            held = {};
          }
          hubCache.prefsRaw = JSON.stringify({ ...held, ...(prefs as unknown as Record<string, unknown>) });
        }
        if (hosted) void mergeUserPrefs(viewerId, prefs as unknown as Record<string, unknown>);
        else console.log("demo: prefs", prefs);
      },
    });
    // "My plan" (2026-12-24): the viewer's own GTD view of their
    // actions. The view and its store are a chunk of their own, loaded
    // when the grouping is first chosen; with no host the plan is kept
    // in memory, so the demo and a harness can show it.
    let demoPlan = "";
    const planParts = () => import("../plan/entry");
    const planSource = {
      load: () => (hosted ? planParts().then((m) => m.planJsonOf(viewerId)) : Promise.resolve(demoPlan)),
      change: (apply: (raw: string) => string) =>
        hosted
          ? planParts().then((m) => m.changePlan(viewerId, apply))
          : Promise.resolve((demoPlan = apply(demoPlan))),
      // the demo's actions are all the viewer's own, so one is shown as
      // if raised for someone else: the line then has a row to show
      raised: () =>
        hosted
          ? actionsRaisedBy(viewerId).then(async (list) => (await nameCards(list), list))
          : Promise.resolve(
              parseActionsJson(JSON.stringify(ACTIONS)).map((a, k) =>
                k === 0 ? { ...a, id: `${a.id}-held`, assignees: [{ whoId: "demo-other", who: "Sam Patel", done: false }] } : a
              )
            ),
    };
    view.setPlanRenderer((box, ctx) => {
      let mount: PlanMount | null = null;
      let latest = ctx;
      let gone = false;
      void planParts().then((m) => {
        if (!gone) mount = m.mountPlan(box, latest, planSource);
      });
      return {
        update: (c) => {
          latest = c;
          mount?.update(c);
        },
        destroy: () => {
          gone = true;
          mount?.destroy();
        },
      };
    });
    view.setTheme(appTheme());
    // no title bar — the tabs are the hub's top edge
    view.setChrome("", "");
    view.setMeetings(parseHubMeetings(meetingsRaw));
    view.setOrgTree(parseOrgTree(orgRaw));
    view.setProcesses(hubCache?.processNodes ?? [], hubCache?.siteRoots ?? {});
    view.setPeople(parsePeople(peopleRaw), viewerId);
    view.setProtectedTimes(parseProtectedTimes(protectedRaw));
    view.setActions(actions);
    view.setSourceLabels(sourceLabels);
    void feedEndorseQueue();
    view.setPrefs(parsePrefs(prefsRaw));
    // help callouts (stage 4): what this person has opened help on came
    // with the preferences just read — the dot on Help costs no read of
    // its own
    helpSeen(helpRecord);
    homeHelp(view.openTab(), host);
    // Standard Documents rides as a hub tab. DYNAMIC import only — the
    // import gate fails the build if the hub (a board-path entry) ever
    // reaches src/docs/ statically; the area loads on first tab open.
    // …and the tab carries what is waiting for you there ("Documents ·
    // 3"), from the number the Documents screen itself last published —
    // never a second count of its own (R7: two counters drift).
    const whoId = currentViewer()?.objectId ?? "";
    let docsTaskCount = readTaskCount(whoId);
    // Priorities (the cascade) rides the same way — dynamic import, so
    // the priorities screen never enters the hub's chunk.
    const mountPrioritiesTab = (tabHost: HTMLElement) => {
      loadInto(tabHost, "Priorities", () => import("../priorities/prioritiesScreen"), ({ mountPriorities }) => void (dead || cleanups.push(mountPriorities(tabHost, { embedded: true }))));
    };
    const mountImprovementTab = (tabHost: HTMLElement) => {
      loadInto(tabHost, "Improvement", () => import("../improvement/improvementTab"), ({ mountImprovement }) => void (dead || cleanups.push(mountImprovement(tabHost, { embedded: true }))));
    };
    // the value driver tree's values / simulation (P9c) — same lazy road
    const mountDriversTab = (tabHost: HTMLElement) => {
      loadInto(tabHost, "Value drivers", () => import("../improvement/vdt/valuesTab"), ({ mountValueDrivers }) => void (dead || cleanups.push(mountValueDrivers(tabHost))));
    };
    // the UAT tab (uat-proposal-2026-10.md §4) rides as an extra tab for
    // people assigned to an open run — looked up after the hub paints
    let uatOn = false;
    const extraTabs = (docsCount: number) => [
      { key: "documents", label: "Documents", count: docsCount },
      { key: "priorities", label: "Priorities" },
      { key: "improvement", label: "Improvement" },
      { key: "drivers", label: "Value drivers" },
      ...(uatOn ? [{ key: "uat", label: "UAT" }] : []),
    ];
    const mountDocsTab = (key: string, tabHost: HTMLElement) => {
      if (key === "uat") {
        loadInto(tabHost, "UAT", () => import("../uat/uatTab"), ({ mountUat }) => void (dead || cleanups.push(mountUat(tabHost))));
        return;
      }
      if (key === "priorities") {
        mountPrioritiesTab(tabHost);
        return;
      }
      if (key === "improvement") {
        mountImprovementTab(tabHost);
        return;
      }
      if (key === "drivers") {
        mountDriversTab(tabHost);
        return;
      }
      loadInto(tabHost, "Documents", () => import("../docs/docsScreen"), ({ mountDocs }) => {
        if (dead) return;
        cleanups.push(
          mountDocs(tabHost, "", {
            embedded: true,
            onTaskCount: (n) => {
              if (n === docsTaskCount || view === null) return;
              docsTaskCount = n;
              // re-labels in place: the control keeps its extra-tab host,
              // so the mounted register is NOT torn down (verified in
              // LeanHub.render — a cached host only mounts once)
              view.setExtraTabs(extraTabs(n), mountDocsTab);
            },
          })
        );
      });
    };
    view.setExtraTabs(extraTabs(docsTaskCount), mountDocsTab);
    // main-tab layout: the default order (Priorities before Actions and
    // Documents) narrowed by the viewer's site enablement (Organisation
    // settings) — applied before any deep link fronts a tab; the UAT
    // tab, when on, always rides at the end
    let tabKeys = effectiveTabs(null);
    const applyLayout = () => {
      if (view) view.setTabLayout(uatOn ? [...tabKeys, "uat"] : tabKeys);
    };
    applyLayout();
    void siteHubTabs(me?.site ?? "")
      .then((enabled: string[] | null) => {
        if (enabled !== null) tabKeys = effectiveTabs(enabled);
        applyLayout();
      })
      .catch(() => undefined);
    void import("../uat/store")
      .then(({ myOpenRuns }) => myOpenRuns(currentViewer()?.email ?? ""))
      .then((runs) => {
        if (!view || runs.length === 0) return;
        uatOn = true;
        view.setExtraTabs(extraTabs(docsTaskCount), mountDocsTab);
        applyLayout();
        if (window.location.hash.startsWith("#/uat")) view.selectTab("uat");
      })
      .catch(() => undefined);
    // a shared Documents link launched the app (or an old #/docs
    // bookmark landed here), or a notification's WORK link named a
    // document (N1): front the tab — its mount consumes any pending
    // payload
    if (
      hasPendingDocView() ||
      hasPendingWorkDoc() ||
      window.location.hash.startsWith("#/docs")
    ) {
      view.selectTab("documents");
    } else if (hasPendingPrioritiesView()) {
      view.selectTab("priorities"); // a shared Priorities view (2026-10-07)
    } else {
      // any "#/<tab>" fronts its tab (priorities, improvement,
      // calendar, actions) — selectTab ignores unknown keys
      const head = window.location.hash.replace(/^#\//, "").split("/")[0] ?? "";
      if (head !== "") view.selectTab(head);
    }
    booted = true;
    if (!paintedFromCache) hubLoad?.drawn();
    // the card catalogue's upkeep, once a sitting and behind the paint:
    // nothing here shows it, and every round of the hub waited for it
    if (hosted && !paintedFromCache) void selfHealCatalog().catch((err: unknown) => console.warn("card catalogue", err));
    if (hosted) {
      const load = hubLoad;
      if (load !== null && load.total() !== null && me !== null && effectivePerson(me).role === "superadmin") {
        void import("../loadReadout").then(({ loadReadout }) => {
          if (!dead) view?.setTabsEnd(loadReadout("Home", load, (close) => cleanups.push(close)));
        });
      }
      // categories and boards came in with the boot round — no re-query
      const colorByCategory = Object.fromEntries(
        categories.filter((c) => c.color !== "").map((c) => [c.name, c.color])
      );
      const allBoards = ritualsOf(visibleBoards);
      const dir = allBoards.map((b) => ({
        boardId: b.boardId,
        name: b.name,
        meta: [b.category, b.site, b.department].filter(Boolean).join(" \u00b7 "),
      }));
      view.setBoards(
        dir,
        (boardId) => {
          window.location.hash = boardHash(boardId);
        },
        "Rituals"
      );
      // each ritual carries a shareable link (openingMeeting says which meeting opens)
      view.setBoardLink((boardId) => boardUrl(boardId));
      // ritual-category colours code the calendar chips + directory rows
      view.setBoardColors(
        Object.fromEntries(
          allBoards
            .filter((b) => (colorByCategory[b.category] ?? "") !== "")
            .map((b) => [b.boardId, colorByCategory[b.category]])
        )
      );
      if (paintedFromCache) {
        // the instant paint showed the LAST round's data — always refresh
        // in the background and re-feed the setters (they diff, so an
        // unchanged round repaints nothing)
        void fetchHubData(currentViewer()!)
          .then((fresh) => {
            hubCache = fresh;
            if (dead || view === null) return;
            view.setActions(fresh.actions);
            view.setPrefs(parsePrefs(fresh.prefsRaw));
            feedRound(fresh);
          })
          .catch(() => undefined); // a failed refresh keeps the stale paint
      }
      // first access: prompt the viewer to place themselves in the org
      // (site drives meetings, actions and protected times). Modal on
      // first visit; a lighter banner remains if they skip. `me` is the
      // boot-round person (self-registered above if new).
      const meNow = me;
      if (meNow && meNow.site === "") {
        const { promptForSite } = await import("./sitePrompt");
        const saved = await promptForSite(meNow);
        if (saved) {
          // the cached round still has the empty site — drop it, or the
          // remount would repaint stale and prompt again
          hubCache = null;
          // re-run the router so meetings/protected times pick up the site
          window.dispatchEvent(new Event("hashchange"));
          return;
        }
        const note = el("div", "app-board-note");
        note.append(
          "Set your site and department in ",
          Object.assign(el("a", "", "Settings \u2192 My profile"), { href: "#/settings" }),
          " so your meetings and actions find you."
        );
        parent.prepend(note);
      }
    }
  };
  // a refused Dataverse call now surfaces as an error (dv.ts settle) —
  // without this catch it would strand the loading spinner forever
  void boot().catch(bootFail(host, "Home", routeAgain));

  // an action captured from the top bar (or saved anywhere else) lands in
  // My actions without a reload
  // the endorser's queue: actions waiting on THIS viewer, whoever they
  // are assigned to (2026-09-30). On this viewer as the initiative's OWNER
  // or SPONSOR: an administrator may endorse any of them, and was listed
  // every one of them until 2027-01-01 (issue review 2026-12-30). They do
  // it from the initiative's board
  const endorseQueue = async (): Promise<LtkAction[]> => {
    const [waiting, { waitsForViewer }] = await Promise.all([actionsAwaitingEndorsement(), import("../actions/endorsement")]);
    return waiting.filter(await waitsForViewer());
  };
  /** Name the cards of a list that may sit on boards not named yet (the
   *  endorsement queue, an organisation's actions). Until they are, and
   *  where they cannot be read, the board's name stands for the card. */
  const nameCards = async (actions: LtkAction[]): Promise<void> => {
    const fresh = boardsOfCards(actions).filter((id) => !cardsNamed.has(id));
    if (fresh.length === 0 || hubCache === null) return;
    for (const id of fresh) cardsNamed.add(id);
    const read = await boardLayouts(fresh).catch(() => null);
    if (read === null) for (const id of fresh) cardsNamed.delete(id);
    if (read === null || dead || view === null || hubCache === null) return;
    const layouts = new Map(read.map((l) => [l.boardId, l.manifestRaw]));
    hubCache.sourceLabels = { ...hubCache.sourceLabels, ...labelsFor(hubCache.visibleBoards.filter((b) => layouts.has(b.boardId)), layouts) };
    view.setSourceLabels(hubCache.sourceLabels);
  };
  const feedEndorseQueue = async () => {
    try {
      const mine = await endorseQueue();
      await nameCards(mine);
      if (!dead && view) view.setEndorseQueue(mine);
    } catch {
      /* the queue is a convenience — the board's band and column show it too */
    }
  };
  // (the first queue is read once the hub has painted, in `boot`)
  const onActionsChanged = () => {
    const v = currentViewer();
    if (dead || !v) return;
    void feedEndorseQueue();
    // the person's actions and their homes, nothing else of the round:
    // saving one action asked for everything the hub shows (2026-12-29).
    // A new board is made elsewhere; `keepFresh` sees to it.
    void actionsForViewer(v.objectId)
      .then(async (mine) => {
        const [names] = await Promise.all([priorityLabels(mine), nameCards(mine)]);
        const labels = { ...(hubCache?.sourceLabels ?? {}), ...names };
        if (dead || view === null) return;
        if (hubCache !== null) Object.assign(hubCache, { actions: mine, sourceLabels: labels });
        view.setActions(mine);
        view.setSourceLabels(labels);
      })
      .catch(() => undefined);
  };
  /** A whole round shown, but for the person's own actions and
   *  preferences: the setters compare, so what is the same repaints
   *  nothing. */
  const feedRound = (fresh: HubData): void => {
    if (view === null) return;
    view.setMeetings(parseHubMeetings(fresh.meetingsRaw));
    view.setOrgTree(parseOrgTree(fresh.orgRaw));
    view.setProcesses(fresh.processNodes, fresh.siteRoots);
    view.setPeople(parsePeople(fresh.peopleRaw), fresh.viewerId);
    view.setProtectedTimes(parseProtectedTimes(fresh.protectedRaw));
    view.setSourceLabels(fresh.sourceLabels);
    const colors = Object.fromEntries(fresh.categories.filter((c) => c.color !== "").map((c) => [c.name, c.color]));
    const rituals = ritualsOf(fresh.visibleBoards);
    view.setBoards(
      rituals.map((b) => ({
        boardId: b.boardId,
        name: b.name,
        meta: [b.category, b.site, b.department].filter(Boolean).join(" · "),
      })),
      (boardId) => {
        window.location.hash = boardHash(boardId);
      },
      "Rituals"
    );
    view.setBoardColors(
      Object.fromEntries(
        rituals.filter((b) => (colors[b.category] ?? "") !== "").map((b) => [b.boardId, colors[b.category]])
      )
    );
  };
  // Cadence and My day's meetings (Ben, 2026-12-29: "any tab change does
  // refresh"): the rituals, the organisation and its people. The actions
  // have their own rule below, and "Awaiting your endorsement" goes with
  // them.
  // with no host (the demo) there is no viewer, and nothing to ask
  const signedIn = () => !dead && view !== null && currentViewer() !== null;
  cleanups.push(
    keepFresh({
      tabs: ["calendar", "myday"],
      root: host,
      tables: ["boards", "people", "settings", "processes"],
      since: Date.now(),
      busy: () => !booted || held(),
      showing: () => signedIn() && ["calendar", "myday"].includes(view!.openTab()),
      read: async () => {
        const v = currentViewer();
        if (dead || !v) return null;
        const fresh = await fetchHubData(v);
        return () => {
          if (dead || view === null) return;
          hubCache = { ...fresh, actions: hubCache?.actions ?? fresh.actions };
          feedRound(fresh);
        };
      },
    })
  );
  cleanups.push(
    keepFresh({
      tabs: ["actions", "myday"],
      root: host,
      tables: ["actions"],
      since: Date.now(),
      busy: () => !booted || held(),
      showing: () => signedIn() && view!.showsActions(),
      read: async () => {
        const mine = await endorseQueue();
        await nameCards(mine);
        return () => {
          if (!dead) view?.setEndorseQueue(mine);
        };
      },
    })
  );
  // the actions are read again when the person comes back to them: the
  // tab pressed, or the window returned to (Ben, 2026-12-29). The
  // person's own rows, and the list in view when it is someone else's;
  // never the hub's whole round.
  const readAgain = async (): Promise<boolean> => {
    const v = currentViewer();
    if (dead || view === null || !v) return true;
    const at = touched;
    const scope = view.scopeToRead();
    const [mine, scoped] = await Promise.all([actionsForViewer(v.objectId), scope !== null ? readScope(scope) : null]);
    await nameCards([...mine, ...(scoped?.actions ?? []), ...(scoped?.raisedElsewhere ?? [])]);
    if (dead || view === null) return true;
    // changed or being changed here since the read began: it would put
    // the old words back on the screen
    if (touched !== at || held() || view.scopeToRead() !== scope) return false;
    if (hubCache !== null) hubCache.actions = mine;
    view.refreshActions(mine, scoped);
    return true;
  };
  /** Anything a repaint would spoil: in the hub, a menu over it, the
   *  "Completed. Undo" line, a save that is said to have failed. */
  const held = () => view !== null && (view.isBusy() || document.querySelector(".app-cp-menu, .ltk-undo-line, .app-notsaved") !== null);
  const coming = comeBack({
    read: readAgain,
    busy: held,
    showing: () => !dead && view !== null && view.showsActions() && document.visibilityState === "visible",
  });
  const onPressed = () => {
    if (booted) coming.pressed();
  };
  cleanups.push(coming.stop, onTabFronted("actions", onPressed), onTabFronted("myday", onPressed));
  const onVisible = () => {
    if (booted && document.visibilityState === "visible") coming.returned();
  };
  document.addEventListener("visibilitychange", onVisible);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisible));
  // two windows side by side: neither is ever hidden
  window.addEventListener("focus", onVisible);
  cleanups.push(() => window.removeEventListener("focus", onVisible));

  let lastActionsScope: Scope | null = null;
  type Scope = import("../../../controls/LeanHub/types").ActionsScope;
  /** What a scope other than the viewer's own holds. `onPart`: the
   *  whole-company list as its pages arrive (a first look only: a read
   *  made again shows nothing until it is whole). */
  const readScope = async (
    scope: Scope,
    onPart?: (soFar: LtkAction[], read: number) => void
  ): Promise<{ actions: LtkAction[]; raisedElsewhere: LtkAction[] }> => {
    if (scope.kind === "person") {
      return { actions: await actionsForViewer(scope.person !== "" ? scope.person : (currentViewer()?.objectId ?? "")), raisedElsewhere: [] };
    }
    // the organisation scope (programme E13, 2026-11-25): filtered by
    // the SERVER on the stamp each action carries — it used to read
    // every open action and match assignees to the roster here
    const tokens = scopeTokens(scope.org, await places());
    /** The people placed in the scope — for the rows that carry no
     *  stamp yet, and for the whole-company scope. */
    const membersNow = async (): Promise<Set<string>> => {
      const roster = await listPeople();
      return new Set(
        roster
          .filter((p) => p.active !== false && p.site !== "" && (scope.org.site === "" || p.site === scope.org.site) && (scope.org.department === "" || p.department === scope.org.department) && (scope.org.area === "" || p.area === scope.org.area))
          .map((p) => p.whoId)
      );
    };
    if (tokens.length === 0) {
      // the whole company: every open action whatever the filter, so
      // the list paints as the pages arrive
      const members = await membersNow();
      const pick = (list: LtkAction[]) => list.filter((a) => a.assignees.some((x) => members.has(x.whoId)));
      const all = await openActions(onPart ? (soFar) => onPart(pick(soFar), soFar.length) : undefined);
      return { actions: pick(all), raisedElsewhere: [] };
    }
    const got = await openActionsInOrg(tokens);
    let old: LtkAction[] = [];
    if (got.unstamped.length > 0) {
      // rows from before the stamp: matched the old way, until
      // "Re-stamp actions" (Settings → Organisation) has run
      const members = await membersNow();
      old = got.unstamped.filter((a) => a.assignees.some((x) => members.has(x.whoId)));
    }
    const seen = new Set<string>();
    const actions = [...got.assigned, ...old].filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
    return { actions, raisedElsewhere: got.raised.filter((a) => !seen.has(a.id)) };
  };
  const loadScopedActions = async (scope: Scope) => {
    const stale = () => dead || view === null || lastActionsScope !== scope;
    try {
      const out = await readScope(scope, (soFar, read) => {
        if (!stale()) view?.setScopedActions(soFar, { loading: `Loading… ${read.toLocaleString()} actions read so far` });
      });
      await nameCards([...out.actions, ...out.raisedElsewhere]);
      if (!stale()) view?.setScopedActions(out.actions, { raisedElsewhere: out.raisedElsewhere });
    } catch {
      if (!stale()) view?.setScopedActions([]);
    }
  };
  const refreshScoped = () => {
    if (lastActionsScope) void loadScopedActions(lastActionsScope);
  };
  window.addEventListener("ltk-actions-changed", refreshScoped);
  cleanups.push(() => window.removeEventListener("ltk-actions-changed", refreshScoped));
  window.addEventListener("ltk-actions-changed", onActionsChanged);
  cleanups.push(() => window.removeEventListener("ltk-actions-changed", onActionsChanged));

  return () => {
    dead = true;
    for (const fn of cleanups.splice(0)) fn();
    view?.destroy();
  };
}
