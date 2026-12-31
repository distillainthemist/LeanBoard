// Standard Documents — the #/docs area (plan Phase 2): title bar with
// search, left navigation (All documents / per-library / the org tree
// from the term store), right document list. Browse mode reads list
// REST pages; any search text (and the All view) rides permission-
// trimmed site search. The viewer and properties overlays hang off rows.
//
// Org-tree nodes render from the term store but stay selection-disabled
// until a deployment maps crawled → managed properties (spike 3's
// lead-time item) — filtering that silently applied to loaded rows only
// would lie about the corpus.

import { todayIso } from "../../../shared/schema/id";
import { WORKING_STAGES, inForce, kindOfLabel, kindOfStage, revisionOf, type StatusKind } from "./inForce";
import { viewAsRole } from "../viewAs";
import { addRidesSharePoint, landsPublished, mayEditRecordProps, readerPerms } from "./readerPerms";
import { orgRef } from "../../../shared/schema/orgAddress";
import { mountTermCascade } from "../../../shared/ui/termCascade";
import { requiredMark } from "./fieldEditors";
import { el, clear } from "../../../shared/ui/dom";
import { placePopup } from "../../../shared/ui/placePopup";
import { MenuEntry, MenuHandle, MenuItem, closeMenus, openMenu, openPopover } from "../menu";
import { statusChip as tonePill } from "../../../shared/ui/format";
import { draggableRow } from "../../../shared/ui/dragList";
import { showLoading } from "../loading";
import { detectHost } from "../runtime";
import { paletteMap } from "../../../shared/palette";
import { appPalettes } from "../store/config";
import { RegisterCellCtx, WidthBucket, buildRegisterColumns, makeStatusChip } from "./registerCells";
import { PHONE_ALL_LIBRARIES, PHONE_SEVERAL, isPhoneWidth, phoneLibraryState, phoneOptions, phoneSelectState } from "./phoneRegister";
import {
  driveIdFor,
  libraryMarks,
  listItemCount,
  renderListPage,
  searchPage,
  tileThumbFor, itemDetails, itemVersions } from "./data";
import { markTiming, now as tnow, summarizeTimings, timingsSince } from "./timing";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { DocList, ListColumn, mountDocList } from "./listView";
import { keepFresh, sameData } from "../keepFresh";
import { mountDocTiles } from "./docsTiles";
import {
  DocRow,
  browseComparator,
  buildRenderViewXml,
  clampRowLimit,
  formatDayMonthYear,
  formatWhen,
  isNonCurrentStatus,
  pdfViewUrlFor,
  pickBrowseHead,
  taxonomySearchProperty, FLAGS_FIELD, KEPT_SYSTEM_FIELDS, LIBRARY_SLOT, NAME_SLOT, VERSION_FIELD, termTreeOrder, viewerPageUrl } from "./rows";
import { DocFlag, flagAudience, flagChipText, flagKey, flagOwners, flagsByDoc, flagsForTasks, reviewLevelsOf } from "./docFlagsModel";
import { DocLibrary, docsConfig } from "./docsStore";
import { groupTitle, lossWords, mayManageShared, saveTargets, takeSharedOpen, viewsFor, withRemoved, withRenamed, withSaved } from "./sharedViews";
import { changeSharedViews } from "./sharedViewsStore";
import { askSite } from "./siteChoice";
import { openFailureWords, rowFieldsToOpen } from "./openWords";
import { foldWords, phoneFold } from "../phoneFold";
import { identityReady, isSelf } from "../identity";
import type { AccessRequest } from "./accessRequests";
import { GRANT_COLUMN_HINT, alreadyGranted, isPending, presidesOver, requestWords, requestsWaitingOn } from "./requestsModel";
import { READER_FACING_STAGES, unpublishedRow } from "./publishState";
import type { OfferedDoc } from "./liveCheck";
import { unmailedIn } from "./unmailed";
import { bareFavourite, favouriteRows } from "./favouriteRows";
import {
  BasePermissions,
  DocLink,
  LifecycleCommandDef,
  LifecycleStage,
  isYesValue,
  parseDocLinks,
  cadenceForImportance,
  DEFAULT_CADENCE_MONTHS,
  columnOffered,
  defaultColumnsFor,
  deriveTypeStates,
  dialogSections,
  emptySiteDictionary,
  isDateColumn,
  lifecycleCommandsFor,
  parseBasePermissions,
  parseSiteDate,
  siteKey,
  hasOutsideApprovers,
  sortByDictionary,
  sortLibrariesForDisplay,
  spErrorText,
  stageOfTerm,
  termForStage,
  termsForStage, isRegisterLibrary, libRoleInternal, SiteColumn, reviewsOutstanding, reviewProgress, orgTreePaths, orgTreePathsWithCompany, pathKey, paneLabels } from "./model";
import { controllerLookupFailed, reviewerPeopleSource, viewerInPool, viewerIsController } from "./accessGates";
import { docPeopleBox } from "./peopleField";
import { modifiedBounds, termFiltersCarried } from "./viewFeed";
import { tickTree } from "./tickTree";
import {
  TermNode,
  TermWalk,
  checkOutFile,
  fetchFileInfo,
  fetchLibraries,
  fetchListItem,
  fetchListPermissions,
  fetchListRoot,
  cachedTermPaths,
  fetchTermsInSet,
  fetchRegionalSettings,
  undoCheckOut,
} from "./sp";
import { openDialog } from "../../../shared/ui/dialog";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpButton, helpName, helpNone, helpSurface } from "../help/help";
import { helpShapes } from "../help/dot";
import DOC_SHAPES from "../help/shapes/doc.generated.json";
import { helpId, helpPopup, helpPut } from "../../../shared/ui/helpName";
import { currentViewer } from "../runtime";
import { viewerPerson } from "../store/people";
import { places } from "../store/places";
import { dateRangeToApply, modifiedRangeToApply, defaultBranchRoots, featuredFor, firstVisitFolds, leadTerms, restAfterLead, openBranches, orderFilterColumns, picksOf, pickWords, tickStates, ticksOf, toggleTick, TREE_FILTER_MIN_DEPTH, matchesTermFilters, vocabularyDepth } from "./filterModel";
import {
  docLinkUrl,
  docLinkUrlMobile,
  docLinkUrlWork,
  docsViewUrl,
  takePendingDocView,
  settlePendingWorkDoc,
  takePendingWorkDoc,
} from "../links";
import { rememberTaskCount } from "../taskBadge";
import { TaskAction, taskGroupHeader, taskRowEl } from "./taskRows";
import { TEMPLATE_ASKS, TemplateDoc, templateAskOf, templateAskWords, waitsForController, waitsForMe } from "./templateTaskModel";
import type { RenderQueryOpts } from "./rows";
import { CLOSED_SHOWN, closedTasksForPanel, savedTerm, splitOwnTasks, tasksForPanel, IngestionTask } from "./ingestionModel";
import { isUatHidden } from "./uatLibraries";
import { SiteBranch, SiteVerdict, docSiteVerdict, scopedSite, siteBranchOf, taskInSite } from "./siteScope";
import { approvalStep, behalfCandidates } from "./onBehalfModel";
import { readsRunning, runStamp } from "./ingestionRun";
import { accessRequestPlan, notifyPlanFor } from "./notifyModel";
import {
  DocUiPrefs,
  DocView,
  FavDoc,
  decodeDocView,
  emptyDocUiPrefs,
  emptyDocView,
  libsToOpen,
  libsToSave,
  orgPicksToSave,
  viewOrgPicks,
  columnsToShow,
  encodeDocView,
  parseSharedViews,
  serializeSharedViews,
  SharedView,
  toCsv,
} from "./views";
import { promptConfirm, promptText } from "../prompts";
import {
  deleteDocView,
  docPrefs,
  saveDocUi,
  saveDocView,
  toggleFavorite, renameDocView } from "./prefs";

// Applied by the next mount: saved-view clicks, the Favourites entry and
// library ticks re-mount the screen in place (the embedded pattern), and
// the state rides here rather than in the hash.
let pendingView: DocView | null = null;
/** The SHARED view the register is open as, kept across the screen's
 *  own remounts (a column change remounts and keeps the view): two
 *  sites may each have a view of one name, so the name alone does not
 *  say which is open. null = not a shared view. */
let keptShared: { name: string; site: string } | null = null;
let pendingFav = false;
let pendingLibs: string[] | null = null;
/** Carried across a remount with the view (reports 4 and 26,
 *  2026-11-27): the sort is not part of a view; "Reset to default"
 *  pressed on a NAMED view (the screen shows the default, the person's
 *  own columns are left alone); and the view that was on screen when
 *  Favourites was entered, put back on leaving. */
let pendingSort: { key: string; asc: boolean } | null = null;
let pendingDefaultCols = false;
let viewBeforeFav: DocView | null = null;
import { openDocViewer } from "./viewer";

// help callouts: the dot on Help needs to know these screens
helpShapes(DOC_SHAPES);

const PAGE = 50;
/** The very first batch on a reset (slow-wifi work, Ben 2026-08-14):
 *  smaller, so time-to-first-row beats completeness - normal paging
 *  resumes at PAGE from the cursor. */
const FIRST_PAGE = 20;

/**
 * How many rows the header's match total may read per library. Core
 * fields only, so this is a small payload — but a library past the cap
 * would report a floor as if it were a total, and the header says
 * "so far" instead of overstating.
 */
const COUNT_CAP = 2000;

/**
 * How many content matches the index may contribute to one search.
 * CAML's `In` operator carries at most 500 values, and postquery returns
 * at most 500 rows a page — so 500 is both engines' natural ceiling.
 * Ranked by relevance, so a truncated set is the BEST content matches,
 * and the status line says when it truncated rather than implying the
 * answer was complete.
 */
const CONTENT_HITS = 500;

export interface DocsMountOpts {
  /** A line for the status area on open (a failed view's fallback). */
  bootNote?: string;
  /** Inside the hub's Documents tab: no page title, and navigation
   *  re-mounts in place instead of writing the hash (a hash write would
   *  route away to the standalone #/docs screen). */
  embedded?: boolean;
  /** How many things await this viewer in Documents — reported whenever
   *  the tasks badge repaints, so the hub can carry the same number on
   *  its tab label. ONE selector feeds both, which is the R7 rule: two
   *  counters drift, and a badge nobody believes is worse than none. */
  onTaskCount?: (n: number) => void;
}

/** The longest the first list waits for the filters it opens with. */
const OPENING_WAIT_MS = 1500;

export function mountDocs(
  parent: HTMLElement,
  selected: string,
  opts: DocsMountOpts = {}
): () => void {
  const wrap = el("div", "app-docs-wrap");
  parent.appendChild(wrap);
  const stopLoading = showLoading(wrap);
  let dead = false;
  // the visit's first load reads its clock from here (timing readout)
  const openedAt = tnow();
  let firstLoadTimed = false;
  /** The first load's wall time from opening — stays on the status
   *  line for the visit, since a second load on open (the approved
   *  default, a view's term filters) would otherwise overwrite it
   *  (Ben, 2026-10-12: "appears but disappears"). */
  let openedIn = "";
  /** Every load of the visit, line + calls, for the tooltip: how many
   *  loads an open costs is itself part of the answer. */
  const visitLoads: string[] = [];
  // document-level listeners this mount registers (Cmd/K, menu close) —
  // run on the returned cleanup AND on in-place remounts, or every
  // library click would stack another global listener
  const innerCleanups: (() => void)[] = [];
  /** The view this mount booted into, if any — a mount that throws
   *  with one falls back to the plain register (2026-10-26 report 6:
   *  "clicking it gave a blank screen"). */
  let bootedView: DocView | null = null;

  void (async () => {
    // a bare dev server has no host — SDK calls would HANG, not reject
    if (!(await detectHost())) {
      stopLoading();
      if (dead) return;
      if (!opts.embedded) wrap.appendChild(el("h2", "app-docs-title", "Documents"));
      wrap.appendChild(
        el(
          "div",
          "app-settings-note",
          "Standard documents run in the hosted app (SharePoint and Dataverse live host-side)."
        )
      );
      return;
    }
    let cfg: Awaited<ReturnType<typeof docsConfig>>;
    let palettes: Awaited<ReturnType<typeof appPalettes>>;
    try {
      const tCfg = tnow();
      // …and who the signed-in person is by every address (identity.ts):
      // the rows read below name people by mail address, and "is this
      // me" must already know theirs. Settled at once on a device that
      // remembers it; never longer than a few seconds
      const known = identityReady();
      [cfg, palettes] = await Promise.all([docsConfig(), appPalettes()]);
      await known;
      markTiming("app", tCfg, "documents config");
    } catch (e) {
      stopLoading();
      if (dead) return;
      wrap.appendChild(
        el(
          "div",
          "app-settings-note",
          `Standard documents need the hosted app. ${String(e).slice(0, 160)}`
        )
      );
      return;
    }
    stopLoading();
    if (dead) return;

    const { app } = cfg;
    // display order everywhere libraries are listed: standards, working,
    // revision, records, templates — then by name (Ben, 2026-08-04)
    // the ingestion library is never a register library (its folders are
    // ingestion tasks): filtered here, the one choke point every list,
    // feed, filter, view, export and phone select below reads from
    const libraries = sortLibrariesForDisplay(cfg.libraries.filter(isRegisterLibrary));
    /** The site's bulk-drop library — ingestion tasks live in its folders. */
    const ingestionLib = cfg.libraries.find((l) => l.libType === "ingestion") ?? null;
    /** Where documents on a new template wait for their owners. */
    const holdingLib = cfg.libraries.find((l) => l.libType === "holding") ?? null;
    if (app.siteUrl === "" || libraries.length === 0) {
      if (!opts.embedded) wrap.appendChild(el("h2", "app-docs-title", "Documents"));
      wrap.appendChild(
        el(
          "div",
          "app-settings-note",
          "Standard documents haven't been set up yet — a super admin connects SharePoint " +
            "and picks the libraries under Settings → Documents."
        )
      );
      return;
    }

    const states = paletteMap(palettes.states);
    const byListId = new Map(libraries.map((l) => [l.listId.toLowerCase(), l]));
    /** The whole corpus LeanBoard can see — every exposed library, and
     *  the widest any query here is ever allowed to reach. */
    const allListIds = libraries.map((l) => l.listId);

    // a view to boot into: a saved-view click (module stash) or a shared
    // link's payload (launch param, consumed once)
    const bootRaw = takePendingDocView();
    const bootView: DocView | null =
      pendingView ?? (bootRaw !== "" ? decodeDocView(bootRaw) : null);
    pendingView = null;
    bootedView = bootView;
    const favMode = pendingFav;
    pendingFav = false;

    const stashedLibs = pendingLibs;
    pendingLibs = null;
    const stashedSort = pendingSort;
    pendingSort = null;
    const defaultColsOnPurpose = pendingDefaultCols;
    pendingDefaultCols = false;

    const whoId = currentViewer()?.objectId ?? "";
    /** Who I am to SharePoint. Email, because that is what a person
     *  field carries back and what makes "checked out by me" reliable. */
    const myEmail = (currentViewer()?.email ?? "").toLowerCase();

    // ---- document control state (Phase 4B/4C) ---------------------------
    // Declared up here because the toolbar reads it synchronously while
    // it is being built; the commands themselves live further down.

    /** listId → what SharePoint says this user may do. Primed for the
     *  writable libraries at mount, so the kebab can answer instantly. */
    const permsByLib = new Map<string, BasePermissions>();
    /** "View as user" (issue review 2026-12-17, issue 11): Documents
     *  decides by SharePoint standing, which View as never touched, so a
     *  super admin "viewing as a user" kept every controller and owner
     *  tool. While it holds, the screen shows what a READER gets:
     *  no controller, pool, owner, approver, reviewer or editor
     *  standing, and a reader's rights on a library (`readerPerms`).
     *  Display only, like View as everywhere: SharePoint still answers
     *  with this person's own rights, so the LIST can hold drafts a real
     *  reader would not be sent. Read live — it changes under the screen. */
    const asUser = (): boolean => viewAsRole() === "user";
    const permsOf = (listId: string): BasePermissions | undefined => {
      const mine = permsByLib.get(listId);
      return mine !== undefined && asUser() ? readerPerms(mine, byListId.get(listId)?.libType ?? "") : mine;
    };
    /** The site's date order — a review column without an ISO twin is
     *  read from its display text (residual issue 3, 2026-10-20). */
    let siteLocaleId = 1033;
    void fetchRegionalSettings(app.siteUrl).then((r) => {
      const id = Number(((r.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0);
      if (id > 0) siteLocaleId = id;
    }).catch(() => undefined);
    /** A date column's value as ISO: the twin, else the locale parse. */
    const dateIsoOf = (row: DocRow, col: string): string => {
      const twin = row.values[`${col}.`] ?? "";
      return twin !== "" ? twin : parseSiteDate(row.values[col] ?? "", siteLocaleId);
    };

    const permsReady = Promise.all(
      libraries
        // EVERY register library since the 2026-10-18 round: the viewer
        // reads Open Items and View Versions to choose a reader's roads
        .map(async (l) => {
          const r = await fetchListPermissions(app.siteUrl, l.listId);
          if (r.ok) permsByLib.set(l.listId.toLowerCase(), parseBasePermissions(r.data));
        })
    );

    /** One host for every command dialog, carrying the toolkit's colour
     *  variables — see .app-dlghost. Created once, reused, so nothing
     *  accumulates on the body. */
    const dialogHost = el("div", "app-dlghost");
    document.body.appendChild(dialogHost);
    innerCleanups.push(() => dialogHost.remove());

    /** Open document flags on this site (issue 23), keyed list:item —
     *  the overlay chip, the register column, the tasks group and the
     *  health report all read this one map. Re-read after any flag
     *  write; an unreadable table reads as "no flags", never a broken
     *  register. */
    let openFlags = new Map<string, DocFlag[]>();
    const reloadFlags = async (): Promise<void> => {
      try {
        const { listOpenFlags } = await import("./docFlags");
        // a flag on a document in a library this viewer is not shown
        // (UAT only) is not shown either
        openFlags = flagsByDoc((await listOpenFlags(app.siteUrl)).filter((f) => !isUatHidden(f.listId)));
        // which of them are another site's (a scoped controller): judged
        // behind the paint — the flags themselves never wait for it
        void judgeFlags().catch(() => undefined);
      } catch {
        /* the flags table unreadable = no flags shown */
      }
    };
    const flagsOnRow = (row: DocRow): DocFlag[] => openFlags.get(flagKey(row.listId, row.id)) ?? [];

    /** The open document overlay's repaints, while one is open. A
     *  command run from the overlay changes state the overlay is
     *  showing, so it has to hear about it — discarding a check-out
     *  left "Check in…" sitting there otherwise (Ben, 2026-08-03). A
     *  SET since 5B: the control row and the lifecycle row each
     *  register their own. */
    const viewerRepaints = new Set<() => void>();

    const canWriteIn = (lib: DocLibrary | null | undefined): boolean =>
      lib != null &&
      (lib.libType === "working" || lib.libType === "revision") &&
      (permsOf(lib.listId.toLowerCase())?.edit ?? false);

    /** Where check-out/check-in/discard are offered. Working and
     *  revision libraries always (4B); a STANDARD joins them while it is
     *  in a CONTENT stage — draft or in review — which is how a version
     *  update gets edited (Ben, 2026-08-04). Approved and
     *  awaiting-approval standards change only through lifecycle
     *  commands. */
    const canEditContent = (lib: DocLibrary | null | undefined, row: DocRow): boolean => {
      if (canWriteIn(lib)) return true;
      if (lib?.libType !== "standard") return false;
      if (!(permsOf(lib.listId.toLowerCase())?.edit ?? false)) return false;
      const stage = stageOfRow(row);
      return stage === "draft" || stage === "inReview";
    };

    /** Mine by EMAIL. Display names collide, and two people called Ben
     *  would each be offered the other's check-in. */
    const isMine = (row: DocRow): boolean =>
      myEmail !== "" && (row.checkoutEmail ?? "") === myEmail;
    let favs: FavDoc[] = [];
    let savedViews: DocView[] = [];

    // ---- library selection (Vault V1: a ticked set, minimum one) -------
    // Presentation prefs ride the person's userprefs row (Ben's call:
    // Dataverse, so state follows them across devices). The read is the
    // same cached promise the favourites/views block awaits below — the
    // first Documents open of a session pays it once.
    let uiState: DocUiPrefs = emptyDocUiPrefs();
    if (whoId !== "") {
      uiState = await docPrefs(whoId).then(
        (p) => p.ui,
        () => emptyDocUiPrefs()
      );
      if (dead) return;
    }
    const validIds = new Set(allListIds.map((id) => id.toLowerCase()));
    // the ticks carried across a library change lead (the view that
    // rides with them names no library of its own); else a view's
    // library, or all; else the person's last ticks
    // a view opens with its one library, its SET of libraries, or all
    // (`libsToOpen`); `lost` = it named libraries and none is here now
    const viewLibs0 = bootView !== null ? libsToOpen(bootView, allListIds) : { ids: allListIds, lost: false };
    const viewLibsLost = stashedLibs === null && viewLibs0.lost;
    const wantedIds: string[] =
      stashedLibs ??
      (bootView !== null
        ? viewLibs0.ids
        : selected !== ""
          ? [selected]
          : uiState.libraries.length > 0
            ? uiState.libraries
            : allListIds);
    let selectedIds = wantedIds.filter((id) => validIds.has(id.toLowerCase()));
    if (selectedIds.length === 0) selectedIds = allListIds;
    const isSelected = (listId: string): boolean =>
      selectedIds.some((id) => id.toLowerCase() === listId.toLowerCase());
    const allSelected = selectedIds.length === allListIds.length;

    const current: DocLibrary | null =
      favMode || selectedIds.length !== 1
        ? null
        : (byListId.get(selectedIds[0].toLowerCase()) ?? null);

    // ---- what a column MEANS (C3) ---------------------------------------
    // Every question below used to be asked of `current`, which is null
    // the moment two libraries are ticked — so the union register lost
    // its status, owner and type columns entirely, and the data layer
    // stopped even requesting them (the plan's finding F2). A column's
    // meaning belongs to the site, so it is answered by the dictionary
    // and holds however many libraries are in view.
    // Part II (S2): the dictionary answers DERIVED — columns that
    // predate the type cells get them from the per-library past, read-
    // time and pure (nothing is written until an admin saves settings)
    const siteDict = deriveTypeStates(
      app.sites[siteKey(app.siteUrl)] ?? emptySiteDictionary(),
      libraries
    );
    const dictBy = new Map(siteDict.columns.map((c) => [c.internal, c]));
    /** The libraries whose rows can appear right now. */
    // T1 (Ben, 2026-08-14): template libraries are the CONTROLLERS'
    // tooling — for everyone else they leave every selectable surface.
    // The add-document template picker is untouched (it reads the
    // template library server-side and never needed the nav).
    const canSeeLib = (l: DocLibrary): boolean => l.libType !== "template" || docAdmin();
    const viewLibs = (): DocLibrary[] =>
      (scopeAll ? libraries : libraries.filter((l) => isSelected(l.listId))).filter(canSeeLib);
    const roleOf = (internal: string): string => dictBy.get(internal)?.role ?? "";
    const labelOf = (internal: string): string => {
      if (internal === VERSION_FIELD) return "Version";
      if (internal === NAME_SLOT) return "Document";
      if (internal === LIBRARY_SLOT) return "Library";
      const c = dictBy.get(internal);
      return c && c.label !== "" ? c.label : internal;
    };
    const internalForRole = (role: string): string =>
      siteDict.columns.find((c) => c.role === role)?.internal ?? "";
    /** The column a LIBRARY maps to a role: its own mapping first, else
     *  the site column when the library carries it, else "" (issue 1,
     *  2026-10-19: a library whose review column has another internal
     *  name read as undated everywhere the site column alone was used). */
    const libInternal = (lib: DocLibrary | null | undefined, role: string, siteInternal: string): string => {
      if (!lib) return siteInternal;
      const own = libRoleInternal(lib.config.columns, role, "");
      if (own !== "") return own;
      return siteInternal !== "" && lib.config.columns.some((c) => c.internal === siteInternal) ? siteInternal : "";
    };
    const statusInternal = internalForRole("status");
    const ownerInternal = internalForRole("owner");
    const reviewInternal = internalForRole("nextReviewDate");
    const approversInternal = internalForRole("approvers");
    const reviewersInternal = internalForRole("reviewers");
    /** The edit-access GRANT column (5G3) — "" until the site maps one,
     *  and approve-request is withheld until it does. */
    const revEditorsInternal = internalForRole("revisionEditors");
    // ---- the date model (Ben, 2026-08-10) ------------------------------
    const importanceInternal = internalForRole("importance");
    const effectiveInternal = internalForRole("effectiveDate");
    const cadenceInternal = internalForRole("reviewCadence");
    /** The stamps bundle for a command: the mapped internals this
     *  library carries, and the cadence months from the row's CURRENT
     *  importance via the settings mapping — falling back to the row's
     *  own cadence column; null lets the command apply the 12-month
     *  default. undefined = nothing mapped, nothing stamped. */
    const resolveDatesFor = async (
      row: DocRow,
      lib: DocLibrary
    ): Promise<
      | {
          effectiveInternal: string;
          reviewInternal: string;
          cadenceInternal: string;
          cadenceMonths: number | null;
        }
      | undefined
    > => {
      const eff = libInternal(lib, "effectiveDate", effectiveInternal);
      const rev = libInternal(lib, "nextReviewDate", reviewInternal);
      const cad = libInternal(lib, "reviewCadence", cadenceInternal);
      if (eff === "" && rev === "" && cad === "") return undefined;
      let months: number | null = null;
      const impLabel = (row.values[importanceInternal] ?? "").split(";")[0].trim();
      const impSet =
        importanceInternal !== "" ? (dictBy.get(importanceInternal)?.termSetId ?? "") : "";
      if (impLabel !== "" && impSet !== "") {
        try {
          const walk = await cachedTermPaths(app.siteUrl, impSet);
          // by the item's own term id; by name only when one term has it
          const term = savedTerm(impLabel, row.values[`${importanceInternal}#termid`] ?? "", walk.nodes);
          if (term !== null) months = cadenceForImportance(siteDict, term.termId);
        } catch {
          /* mapping unreachable = fall through to the row's own value */
        }
      }
      if (months === null) {
        const own = Number(row.values[cadenceInternal] ?? "");
        if (Number.isFinite(own) && own > 0) months = Math.floor(own);
      }
      return { effectiveInternal: eff, reviewInternal: rev, cadenceInternal: cad, cadenceMonths: months };
    };

    // ---- lifecycle commands (Phase 5B) ---------------------------------
    // Standards move between stages; everything here derives from the
    // row the register already holds. Stage: status label → term id →
    // mapped stage. Gates: person-column EMAILS (names collide), admin
    // standing fetched once.
    /** Controllers-group membership (5G1) — the ONE admin standing in
     *  the Documents domain (Ben, 2026-08-28: app site/super admins are
     *  NOT in the documents circle; Document Controllers is a distinct
     *  security group). viewerIsController fails CLOSED, so an
     *  unreadable group never elevates anyone. */
    let meIsController = false;
    /** Pool membership (5G1): null = unknown (unlinked group or a
     *  failed lookup) — gates that hide affordances stay OPEN on
     *  unknown, SharePoint being the hard gate. */
    let meInPool: boolean | null = null;
    /** Resolves when the admin/controller answers are in — surfaces
     *  that differ by standing (T1: template library rows) reveal off
     *  this rather than guessing at paint time. */
    let adminReady: Promise<unknown> = Promise.resolve();
    /** Surfaces that paint by standing register here: they run once
     *  when an answer is in (remembered or live) and again if the live
     *  answer moves it. */
    const standingWatchers: (() => void)[] = [];
    const whenStanding = (fn: () => void): void => {
      standingWatchers.push(fn);
      void adminReady.then(() => {
        if (!dead) fn();
      });
    };
    if (whoId !== "") {
      // The last visit's answer (2026-11-01, Ben: "it can take a while
      // for document controller functions to become visible"): paint
      // from it at once, confirm live in the background, and record the
      // live answer for the next open. A remembered yes cannot grant
      // anything real — SharePoint is the hard gate — and a revocation
      // lags by at most one visit.
      const remembered = uiState.standing;
      if (remembered !== null) {
        meIsController = remembered.controller;
        meInPool = remembered.pool;
      }
      const live = Promise.all([
        viewerIsController(whoId).catch(() => false),
        viewerInPool(whoId).catch(() => null as boolean | null),
      ]).then(([c, p]) => {
        if (dead) return;
        // the controller lookup fails CLOSED (false) — but a remembered
        // yes is not an elevation, so an OUTAGE keeps it; a live no
        // replaces it. controllerLookupFailed tells the two apart.
        const controller = c || (remembered?.controller === true && controllerLookupFailed());
        const moved = controller !== meIsController || p !== meInPool;
        meIsController = controller;
        meInPool = p;
        if (remembered === null || moved) {
          uiState = { ...uiState, standing: { controller, pool: p, at: new Date().toISOString() } };
          saveDocUi(whoId, uiState);
        }
        // with a remembered answer the watchers already ran — run them
        // again only if the live answer moved it (no answer remembered:
        // adminReady IS this promise and runs them once, below)
        if (moved && remembered !== null) for (const fn of standingWatchers) fn();
      });
      adminReady = remembered !== null ? Promise.resolve() : live;
    }
    const docAdmin = () => meIsController && !asUser();
    /** Pool standing, the super admin's diagnostics and the app role, as
     *  the screen should treat them (a reader's while viewing as a user). */
    const inPool = (): boolean | null => (asUser() ? false : meInPool);
    const superHere = (): boolean => meIsSuper && !asUser();
    const roleHere = (): string => (asUser() ? "user" : myRole);
    /** The timing readout on the status line is a diagnostic for super
     *  admins (Ben, 2026-10-12) — everyone else reads the plain count. */
    let meIsSuper = false;
    /** The viewer's LeanBoard role: a site admin manages their site's
     *  shared views beside its controllers (stage 5). */
    let myRole = "";
    /** The viewer's own site and department (their profile): which
     *  featured terms lead a filter and where a vocabulary's tree opens
     *  (issues 7 and 8, 2026-11-17). */
    let myProfile = { site: "", department: "" };
    /** Settled once the profile has been read (or could not be): the
     *  Filters pane waits for it, since a pane opened first painted the
     *  Everyone list for a person whose department has its own
     *  (2026-11-18). */
    const myProfileReady: Promise<void> =
      whoId !== ""
        ? viewerPerson(whoId).then(
            (p) => {
              meIsSuper = p?.role === "superadmin";
              myRole = p?.role ?? "";
              myProfile = { site: p?.site ?? "", department: p?.department ?? "" };
            },
            () => {}
          )
        : Promise.resolve();
    // ---- a controller's own site (2026-11-23, report 4) ----------------
    // Flags, ingestion tasks, access requests and the health report show
    // a controller their own site's work (docs/siteScope.ts). `site` ""
    // = sees everything; `branch` null = the Organisation set cannot
    // place the site (or could not be read), so no DOCUMENT is hidden.
    let scopeP: Promise<{ site: string; branch: SiteBranch | null }> | null = null;
    const controllerScope = (): Promise<{ site: string; branch: SiteBranch | null }> => {
      scopeP ??= (async () => {
        await Promise.all([myProfileReady, adminReady]);
        const site = scopedSite({ isController: docAdmin(), isSuper: superHere(), site: myProfile.site });
        if (site === "" || app.orgSetId === "") return { site, branch: null };
        const walk = await cachedTermPaths(app.siteUrl, app.orgSetId, 6, 6000).catch(() => null);
        return { site, branch: walk === null ? null : siteBranchOf(site, walk.nodes) };
      })();
      return scopeP;
    };
    /** The library's own Organisation unit column ("" = none carried). */
    const orgFieldFor = (l: DocLibrary | undefined): string => l?.config.columns.find((c) => c.role === "orgUnit")?.internal ?? "";
    /** Whose a fetched row is — "none" when it could not be read or its
     *  library carries no Organisation unit: never hidden on a guess. */
    const rowSite = (row: DocRow | undefined, branch: SiteBranch): SiteVerdict => {
      if (row === undefined) return "none";
      const col = orgFieldFor(byListId.get(row.listId.toLowerCase()));
      if (col === "") return "none";
      return docSiteVerdict(row.values[col] ?? "", (row.values[`${col}#termid`] ?? "").split(";"), branch);
    };
    /** The flagged documents that belong to ANOTHER site, for a scoped
     *  controller (empty for everyone else): kept out of the controllers'
     *  queue, its count and the flagged scope. Re-judged after every
     *  flag read, behind the paint. */
    let otherSiteFlagDocs = new Set<string>();
    const judgeFlags = async (): Promise<void> => {
      const { branch } = await controllerScope();
      const out = new Set<string>();
      if (branch !== null) {
        const byList = new Map<string, number[]>();
        for (const k of openFlags.keys()) {
          const [listId, id] = k.split(":");
          if (Number(id) > 0) byList.set(listId, [...(byList.get(listId) ?? []), Number(id)]);
        }
        for (const [listId, ids] of byList) {
          const l = byListId.get(listId);
          const col = orgFieldFor(l);
          if (l === undefined || col === "") continue;
          const page = await renderListPage(app.siteUrl, l.listId, buildRenderViewXml({ idIn: ids, fields: [col], rowLimit: 50 })).catch(() => ({ rows: [] as DocRow[] }));
          for (const r of page.rows) if (rowSite(r, branch) === "other") out.add(flagKey(listId, r.id));
        }
      }
      otherSiteFlagDocs = out;
    };
    /** The open flags a controller's queue counts: all, less another
     *  site's. */
    const queueFlagKeys = (): string[] => [...openFlags.keys()].filter((k) => !otherSiteFlagDocs.has(k));

    /** The status set's terms, id + real-cased label — filled by
     *  readStatusTerms; what termForStage resolves a write against. */
    const statusTermList: { id: string; label: string }[] = [];

    /** The stage of a status term: by its id, which never changes; by
     *  its name only where the row carries no id (2026-12-31). */
    const stageOfStatus = (termId: string, label: string): LifecycleStage | "" => {
      const id = termId !== "" ? termId : labelToId.get(label.trim().toLowerCase());
      return id !== undefined ? stageOfTerm(siteDict, id) : "";
    };
    const stageOfRow = (row: DocRow): LifecycleStage | "" => {
      if (statusInternal === "") return "";
      const label = (row.values[statusInternal] ?? "").split(";")[0].trim();
      if (label === "") return "";
      return stageOfStatus((row.values[`${statusInternal}#termid`] ?? "").split(";")[0].trim(), label);
    };
    /** What a step is offered on, taken the moment it is chosen: the step
     *  asks SharePoint again just before it writes (liveCheck.ts). */
    const askedOf = (row: DocRow): OfferedDoc => ({
      site: app.siteUrl,
      listId: row.listId,
      itemId: row.id,
      statusInternal: statusInternal !== "" && (byListId.get(row.listId)?.config.columns ?? []).some((c) => c.internal === statusInternal) ? statusInternal : "",
      stageOfTerm: stageOfStatus,
      offered: { stage: (row.values[statusInternal] ?? "").trim() === "" ? null : stageOfRow(row), version: (row.values[VERSION_FIELD] ?? "").trim(), held: isMine(row) },
      refresh: () => void refreshRow(row),
    });
    // ---- where a review round stands (2026-11-23) -----------------------
    // Read from the version history once the document's panel opens: a
    // reviewer who has finished is not offered "Review complete" again,
    // and the submit turns solid once every review is in. Unknown until
    // read — the buttons are then as they always were.
    const reviewStates = new Map<string, { outstanding: string[]; mineDone: boolean; mineAt: string }>();
    /** Documents whose review record could not be read: said on the
     *  card, never guessed (report 13, 2026-11-25). */
    const reviewUnread = new Set<string>();
    /** Every place the words may be: the history's own read. */
    const reviewVersions = (row: DocRow) =>
      itemVersions(app.siteUrl, row.listId, row.id, { fillComments: true, fillDrafts: true }).catch(() => ({ versions: [], error: "unreadable" }));
    /** The row's reviewers as the column names them, and the viewer's
     *  own name among them ("" = not a reviewer). */
    const reviewersOf = (row: DocRow): { names: string[]; mine: string } => {
      if (reviewersInternal === "") return { names: [], mine: "" };
      const names = (row.values[reviewersInternal] ?? "").split(";").map((x) => x.trim()).filter((x) => x !== "");
      const mails = (row.values[`${reviewersInternal}#email`] ?? "").split(";").map((x) => x.trim().toLowerCase());
      const at = myEmail !== "" ? mails.indexOf(myEmail) : -1;
      return { names, mine: at >= 0 ? (names[at] ?? "") : "" };
    };
    const loadReviewState = async (row: DocRow): Promise<void> => {
      const { names, mine } = reviewersOf(row);
      if (stageOfRow(row) !== "inReview" || names.length === 0) {
        const had = reviewStates.delete(row.uniqueId);
        if (reviewUnread.delete(row.uniqueId) || had) for (const rp of viewerRepaints) rp();
        return;
      }
      const vres = await reviewVersions(row);
      if (dead) return;
      if (vres.error !== "") {
        // unknown stays unknown — and the card says it could not read
        reviewStates.delete(row.uniqueId);
        reviewUnread.add(row.uniqueId);
        for (const rp of viewerRepaints) rp();
        return;
      }
      reviewUnread.delete(row.uniqueId);
      reviewStates.set(row.uniqueId, reviewProgress(vres.versions, names, mine));
      for (const rp of viewerRepaints) rp();
    };
    /** The decision card's lines for a document in review. */
    const reviewNotes = (row: DocRow): string[] => {
      const inReview = stageOfRow(row) === "inReview";
      if (inReview && reviewUnread.has(row.uniqueId)) return ["Who has completed their review could not be read."];
      const st = inReview ? reviewStates.get(row.uniqueId) : undefined;
      if (st === undefined) return [];
      const lines: string[] = [];
      if (st.mineDone) lines.push(`✓ You completed your review${st.mineAt !== "" ? ` on ${formatWhen(st.mineAt)}` : ""}`);
      if (st.outstanding.length > 0) lines.push(`Waiting on ${st.outstanding.join(", ")}`);
      else lines.push("Every review is complete.");
      return lines;
    };

    const lifecycleGatesFor = (row: DocRow) => {
      const emails = (col: string): string[] =>
        col === "" ? [] : (row.values[`${col}#email`] ?? "").split(";").filter((s) => s !== "");
      /** Display names — the fallback identity when a person column's
       *  email projection did not arrive (see hasOutsideApprovers). */
      const names = (col: string): string[] =>
        col === "" ? [] : (row.values[col] ?? "").split(";");
      const approvers = emails(approversInternal);
      const owners = emails(ownerInternal);
      // an owner named as their own (sole) approver adds no second
      // step — their sign-off is already the mandatory finale, so only
      // approvers OUTSIDE the owner list create the endorse round and
      // submission otherwise goes straight to the owner's stage
      const outsideApprovers = hasOutsideApprovers(
        { emails: owners, names: names(ownerInternal) },
        { emails: approvers, names: names(approversInternal) }
      );
      // reviewers named = the review round is mandatory; display text is
      // the fallback signal when the email projection is absent
      const hasReviewers =
        reviewersInternal !== "" &&
        (emails(reviewersInternal).length > 0 ||
          (row.values[reviewersInternal] ?? "").trim() !== "");
      return {
        isApprover: !asUser() && myEmail !== "" && approvers.includes(myEmail),
        hasApprovers: outsideApprovers,
        hasReviewers,
        isOwner: !asUser() && myEmail !== "" && owners.includes(myEmail),
        isReviewer: !asUser() && myEmail !== "" && emails(reviewersInternal).includes(myEmail),
        // known once the panel has read the history (reviewStates)
        reviewDone: reviewStates.get(row.uniqueId)?.mineDone,
        reviewsOpen: reviewStates.get(row.uniqueId)?.outstanding.length,
        // named owner, not in the group (issue 8): Approve would fail at
        // check-out — the overlay explains instead (unknown pool = open)
        ownerOutsidePool: myEmail !== "" && owners.includes(myEmail) && inPool() === false && !docAdmin() && !asUser(),
        isAdmin: docAdmin(),
        // a granted revision editor (5G3) — may drive THIS document's
        // next cycle, never sign anything off
        isEditor: !asUser() && myEmail !== "" && emails(revEditorsInternal).includes(myEmail),
      };
    };
    /** The commands this row offers this user — only ever for standards,
     *  and only commands whose target stage has a mapped, existing term. */
    const lifecycleActionsFor = (row: DocRow, lib: DocLibrary | null | undefined) => {
      if (lib?.libType !== "standard" || statusInternal === "") return [];
      // a document checked out to someone ELSE is theirs to move
      if ((row.checkoutName ?? "") !== "" && !isMine(row)) return [];
      return lifecycleCommandsFor(stageOfRow(row), lifecycleGatesFor(row)).filter(
        (c) => termForStage(siteDict, c.to, statusTermList) !== null
      );
    };
    const runLifecycle = (row: DocRow, cmd: LifecycleCommandDef, fromTasks?: { unseen: boolean; onDone: () => void }) => {
      const target = termForStage(siteDict, cmd.to, statusTermList);
      if (target === null) return;
      const asked = askedOf(row);
      // submit-for-review carries the reviewers picker: the submitter
      // may widen the circle, and the column is written before the move
      let reviewersPicker: { internal: string; existing: { email: string; name: string }[]; unmailed: string[] } | undefined;
      if (cmd.key === "submitReview" && reviewersInternal !== "") {
        const names = (row.values[reviewersInternal] ?? "")
          .split(";")
          .map((s) => s.trim())
          .filter((s) => s !== "");
        const mails = (row.values[`${reviewersInternal}#email`] ?? "")
          .split(";")
          .filter((s) => s !== "");
        reviewersPicker = {
          internal: reviewersInternal,
          existing: mails.map((email, i) => ({ email, name: names[i] ?? email })),
          unmailed: unmailedIn(row.values, reviewersInternal),
        };
      }
      void import("./lifecycleCmds").then(async ({ openLifecycleCommand }) => {
        // a document on its way to a new template: a revision may start,
        // and takes it out of that task (Ben, 2026-12-30)
        let leaves: TemplateDoc | null = null;
        if (cmd.key === "revise" && holdingLib !== null) {
          const { activeDocByUid } = await import("./templateStore");
          leaves = await activeDocByUid(row.uniqueId).catch(() => null);
          if (leaves !== null) {
            const go = await promptConfirm({
              title: "This document is moving to a new template",
              note: `It is in ${leaves.taskNo}. Starting a revision now takes it out of that task, and it stays on its present template until it goes in another.`,
              confirmLabel: "Start revision anyway",
            });
            if (!go) return;
          }
        }
        // a review already recorded this round is not recorded twice:
        // asked of SharePoint now, before anything is written (report
        // 13 — four presses had made four versions)
        if (cmd.key === "reviewComplete" && stageOfRow(row) === "inReview") {
          const { names, mine } = reviewersOf(row);
          if (mine !== "" && names.length > 0) {
            const vres = await reviewVersions(row);
            if (vres.error === "") {
              const st = reviewProgress(vres.versions, names, mine);
              reviewUnread.delete(row.uniqueId);
              reviewStates.set(row.uniqueId, st);
              for (const rp of viewerRepaints) rp();
              if (st.mineDone) {
                await promptConfirm({
                  title: "Your review is already recorded",
                  note: `You completed your review${st.mineAt !== "" ? ` on ${formatWhen(st.mineAt)}` : ""}.${st.outstanding.length > 0 ? ` Waiting on ${st.outstanding.join(", ")}.` : " Every review is complete."}`,
                  confirmLabel: "Close",
                  hideCancel: true,
                });
                return;
              }
            }
          }
        }
        // the review gate (issue 4, warn-and-confirm): submitting for
        // approval while a named reviewer has not recorded "Review
        // complete" asks first — the version comments are the record
        if (cmd.key === "submitApproval" && stageOfRow(row) === "inReview" && reviewersInternal !== "") {
          const names = (row.values[reviewersInternal] ?? "").split(";").map((s) => s.trim()).filter((s) => s !== "");
          if (names.length > 0) {
            const vres = await reviewVersions(row);
            const outstanding = vres.error === "" ? reviewsOutstanding(vres.versions, names) : names;
            if (outstanding.length > 0) {
              const ok = await promptConfirm({
                title: "Reviews outstanding",
                note: `${outstanding.join(", ")} ${outstanding.length === 1 ? "has" : "have"} not marked their review complete${vres.error !== "" ? " (the version history could not be read)" : ""}. Submit for approval anyway?`,
                confirmLabel: "Submit anyway",
                danger: true,
              });
              if (!ok) return;
            }
          }
        }
        // the date model stamps ride the owner's Approve alone
        const lib = byListId.get(row.listId);
        const dates =
          cmd.key === "approve" && cmd.to === "approved" && lib !== undefined
            ? await resolveDatesFor(row, lib)
            : undefined;
        // the regulator gate (Ben, 2026-08-14, warn-and-confirm): a
        // document FLAGGED regulator-approved should carry the
        // regulator's stamped copy as a link — approving without it is
        // allowed (publish first, sign-off follows) but never silent.
        // Full REST read: the feed clips multiline columns.
        let regulatorGap = false;
        const regInternal = internalForRole("regulatorApproved");
        if (
          cmd.key === "approve" &&
          regInternal !== "" &&
          isYesValue(row.values[regInternal] ?? "") &&
          linksInternalOf() !== ""
        ) {
          const item = await fetchListItem(app.siteUrl, row.listId, row.id);
          const raw = String(
            ((item.data ?? {}) as Record<string, unknown>)[linksInternalOf()] ?? ""
          );
          const links = parseDocLinks(raw) ?? [];
          regulatorGap = !links.some((l) => l.rel === "regulatorCopy");
        }
        openLifecycleCommand({
          site: app.siteUrl,
          listId: row.listId,
          row,
          asked: { ...asked, refresh: () => { asked.refresh(); fromTasks?.onDone(); } },
          command: cmd,
          targetTerm: target,
          statusInternal,
          dates,
          regulatorGap,
          actorName: currentViewer()?.name ?? "",
          actingAsEditor: lifecycleGatesFor(row).isEditor,
          host: dialogHost,
          reviewersPicker,
          // Supersede names its successor as a LINK (UAT DOC-041)
          successor:
            cmd.key === "markSuperseded" && linksInternalOf() !== ""
              ? { libraries: libraries.filter((l) => l.libType === "standard"), linksInternal: linksInternalOf(), docIdInternal: internalForRole("documentId") }
              : undefined,
          // the owner's Approve ends every grant on the document (5G3)
          grantRelease:
            revEditorsInternal !== ""
              ? { internal: revEditorsInternal, emails: grantEmails(row) }
              : undefined,
          // N2: who the next step is and what to say — the dialog's
          // done-state offers it; null = no panel at all
          notify:
            notifyPlanFor({
              commandKey: cmd.key,
              to: cmd.to,
              docName: row.name,
              actorName: currentViewer()?.name ?? "",
              roles: {
                owners: rolePeople(row, ownerInternal),
                approvers: rolePeople(row, approversInternal),
                reviewers: rolePeople(row, reviewersInternal),
                editors: rolePeople(row, revEditorsInternal),
              },
              myEmail,
              link: docLinkUrlWork(row.listId, row.id),
            }) ?? undefined,
          seatCtx:
            cmd.key === "submitReview"
              ? { owners: rolePeople(row, ownerInternal), by: { name: currentViewer()?.name ?? "", email: myEmail } }
              : undefined,
          // a controller not named at this step says for whom (report 12)
          onBehalf: (() => {
            const step = cmd.key === "approve" && docAdmin() ? approvalStep(cmd.to) : null;
            if (step === null) return undefined;
            const people = behalfCandidates(step, { owners: rolePeople(row, ownerInternal), approvers: rolePeople(row, approversInternal) }, myEmail);
            return people.length > 0 ? { step, people, actorId: whoId, link: docLinkUrlWork(row.listId, row.id) } : undefined;
          })(),
          // from the task list the document has not been looked at (report 10)
          unseen:
            fromTasks?.unseen === true
              ? { open: () => onRowOpen(row, { details: true }), wordUrl: ["docx", "doc", "docm"].includes(row.ext) ? viewerPageUrl(app.siteUrl, row) : "" }
              : undefined,
          onDone: () => {
            const moving = leaves;
            if (moving !== null) void import("./templateScreen").then(({ leaveForRevision }) => leaveForRevision(moving)).then(() => refreshTasksBadge(), () => undefined);
            void refreshRow(row);
            fromTasks?.onDone();
          },
        });
      });
    };
    /** A person column's people — RLDAS keeps display names in the value
     *  and emails under "<col>#email", paired by position. */
    const rolePeople = (row: DocRow, internal: string): { name: string; email: string }[] => {
      if (internal === "") return [];
      const names = (row.values[internal] ?? "")
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s !== "");
      const mails = (row.values[`${internal}#email`] ?? "").split(";").filter((s) => s !== "");
      return mails.map((email, i) => ({ email, name: names[i] ?? email }));
    };
    /** Current grantee emails from the Revision editors column. */
    const grantEmails = (row: DocRow): string[] =>
      revEditorsInternal === ""
        ? []
        : (row.values[`${revEditorsInternal}#email`] ?? "").split(";").filter((s) => s !== "");

    /** Mark reviewed, offered on the ROW (overlay + kebab, Ben
     *  2026-08-04): an APPROVED standard with a review column, for its
     *  owner or an admin — due or not, an early review is still a
     *  review. The queue's button is the same dialog. */
    const canMarkReviewedRow = (row: DocRow, lib: DocLibrary | null | undefined): boolean => {
      if (lib?.libType !== "standard") return false;
      if (libInternal(lib, "nextReviewDate", reviewInternal) === "") return false;
      if (stageOfRow(row) !== "approved") return false;
      const g = lifecycleGatesFor(row);
      return g.isOwner || g.isAdmin;
    };
    /** Is the next review inside the task horizon (or past)? Decides
     *  whether Mark reviewed is the overlay's DECISION (R5) or just an
     *  overflow item — an early review is offered quietly, a due one
     *  loudly. */
    const reviewDue = (row: DocRow): boolean => {
      const rev = libInternal(byListId.get(row.listId), "nextReviewDate", reviewInternal);
      if (rev === "") return false;
      const t = Date.parse(dateIsoOf(row, rev));
      return !Number.isNaN(t) && t <= Date.now() + REVIEW_HORIZON_DAYS * 86_400_000;
    };
    // ---- two commands for document controllers (report 28, R4) ----------
    /** A stage the lifecycle is part-way through: nothing renames or
     *  re-dates a document under its reviewers. */
    const inCirculation = (row: DocRow): boolean => ["inReview", "inApproval", "inOwnerApproval"].includes(stageOfRow(row));
    const readerFacingRow = (row: DocRow): boolean => ["approved", "superseded", "obsolete"].includes(stageOfRow(row));
    /** Another site's document, to a site's controller. */
    const otherSites = async (row: DocRow): Promise<boolean> => {
      const scope = await controllerScope();
      return scope.branch !== null && rowSite(row, scope.branch) === "other";
    };
    const canRenameRow = (row: DocRow, lib: DocLibrary | null | undefined): boolean =>
      docAdmin() && lib != null && (lib.libType === "standard" || lib.libType === "working") && (row.checkoutName ?? "") === "" && !(lib.libType === "standard" && inCirculation(row));
    const openRenameRow = (row: DocRow) => {
      const asked = askedOf(row);
      void (async () => {
        const lib = byListId.get(row.listId);
        if (lib === undefined) return;
        if (await otherSites(row)) {
          status.textContent = `“${row.name}” belongs to another site. Its own site's controller renames it.`;
          return;
        }
        const prior = libInternal(lib, "priorNames", internalForRole("priorNames"));
        let singleLine = false;
        if (prior !== "") {
          const { loadLibraryFields } = await import("./libraryFields");
          const fields = await loadLibraryFields(app.siteUrl, lib.listId).catch(() => null);
          singleLine = fields?.fields.find((f) => f.internal === prior)?.type === "Text";
        }
        const { openRename } = await import("./controllerCmds");
        openRename({
          host: dialogHost,
          site: app.siteUrl,
          row,
          asked,
          actor: currentViewer()?.name ?? "",
          publishes: (stage) => lib.libType === "standard" && READER_FACING_STAGES.has(stage),
          priorNames: { internal: prior, singleLine },
          onDone: (newName) => {
            status.textContent = `Renamed to “${newName}”.`;
            void load(true);
          },
        });
      })();
    };
    /** The library's effective-date column, where this document may
     *  have it corrected: approved, superseded or obsolete, and free. */
    const correctDateCol = (row: DocRow, lib: DocLibrary | null | undefined): string => {
      if (!docAdmin() || lib == null || lib.libType !== "standard" || (row.checkoutName ?? "") !== "" || !readerFacingRow(row)) return "";
      return libInternal(lib, "effectiveDate", effectiveInternal);
    };
    const openCorrectDateRow = (row: DocRow) => {
      const asked = askedOf(row);
      void (async () => {
        const lib = byListId.get(row.listId);
        const eff = correctDateCol(row, lib);
        if (lib === undefined || eff === "") return;
        if (await otherSites(row)) {
          status.textContent = `“${row.name}” belongs to another site. Its own site's controller corrects it.`;
          return;
        }
        const rev = libInternal(lib, "nextReviewDate", reviewInternal);
        // the dates and the importance as they stand NOW — the register
        // row carries them only when the view shows those columns
        const page = await renderListPage(app.siteUrl, row.listId, buildRenderViewXml({ idIn: [row.id], fields: [eff, rev, importanceInternal, libInternal(lib, "reviewCadence", cadenceInternal)].filter((f) => f !== ""), rowLimit: 1 })).catch(() => ({ rows: [] as DocRow[] }));
        const fresh = page.rows[0] ?? row;
        const iso = fresh.values[`${eff}.`] ?? "";
        const t = Date.parse(iso);
        const d = iso === "" || Number.isNaN(t) ? null : new Date(t);
        const two = (n: number) => String(n).padStart(2, "0");
        const dates = await resolveDatesFor(fresh, lib);
        const { openCorrectDate } = await import("./controllerCmds");
        openCorrectDate({
          host: dialogHost,
          site: app.siteUrl,
          row,
          asked,
          actor: currentViewer()?.name ?? "",
          label: labelOf(eff),
          effectiveInternal: eff,
          reviewInternal: rev,
          presentYmd: d === null ? "" : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
          months: dates?.cadenceMonths ?? DEFAULT_CADENCE_MONTHS,
          onDone: () => {
            status.textContent = `${labelOf(eff)} corrected on “${row.name}”.`;
            void refreshRow(row);
            refreshTasksBadge();
          },
        });
      })();
    };
    const openMarkReviewedRow = (row: DocRow) => {
      const asked = askedOf(row);
      void import("./lifecycleCmds").then(async ({ openMarkReviewed }) => {
        const lib = byListId.get(row.listId);
        openMarkReviewed({
          site: app.siteUrl,
          listId: row.listId,
          row,
          asked,
          reviewInternal,
          // a review re-affirms: effective refreshes, cadence follows
          // the importance mapping (Ben, 2026-08-10)
          dates: lib !== undefined ? await resolveDatesFor(row, lib) : undefined,
          host: dialogHost,
          onDone: () => {
            void refreshRow(row);
            // a review answers the open flags (issue 23) — offer to close them
            const open = flagsOnRow(row);
            if (open.length === 0) return;
            void promptConfirm({
              title: `Close ${open.length === 1 ? "the open flag" : `${open.length} open flags`} on “${row.name}”?`,
              note: `${open.map((f) => `${f.level} — ${f.flaggerName || f.flaggerEmail}`).join("\n")}\n\nThe review you just recorded becomes each flag's closing note.`,
              confirmLabel: "Close flags",
            }).then(async (ok) => {
              if (!ok) return;
              const { closeFlag } = await import("./docFlags");
              for (const f of open) await closeFlag(f.id, "Closed at Mark reviewed");
              await reloadFlags();
              void refreshRow(row);
              refreshTasksBadge();
              viewerRepaints.forEach((fn) => fn());
            });
          },
        });
      });
    };

    /** Cancel revision (Ben, 2026-08-04): a mid-cycle standard the owner
     *  or an admin abandons — the last approved major is restored,
     *  content and status together. Offered even while someone ELSE
     *  holds the check-out: the command refuses with their name (UAT
     *  DOC-040, 2026-10-26), which beats a door that is not there. */
    const canCancelRevision = (row: DocRow, lib: DocLibrary | null | undefined): boolean => {
      if (lib?.libType !== "standard") return false;
      const stage = stageOfRow(row);
      if (
        stage !== "draft" &&
        stage !== "inReview" &&
        stage !== "inApproval" &&
        stage !== "inOwnerApproval"
      ) {
        return false;
      }
      const g = lifecycleGatesFor(row);
      return g.isOwner || g.isAdmin;
    };
    const openCancelRevisionRow = (row: DocRow) => {
      const asked = askedOf(row);
      void import("./lifecycleCmds").then(({ openCancelRevision }) => {
        openCancelRevision({
          site: app.siteUrl,
          row,
          host: dialogHost,
          listId: row.listId,
          asked,
          // the restore reverts the grant column; seats/ledger follow
          grantRelease: { emails: grantEmails(row) },
          onDone: () => void refreshRow(row),
        });
      });
    };

    /** Request edit access (5G2): the road onto an approved standard
     *  for someone NOT named on it — the overlay offers it exactly
     *  where the lifecycle offers them nothing. State is fetched when
     *  such an overlay opens and repainted through viewerRepaints. */
    const myRequests = new Map<string, import("./accessRequests").AccessRequest | null>();
    const reqKey = (row: DocRow) => row.uniqueId.trim().toLowerCase();
    const canRequestAccess = (row: DocRow, lib: DocLibrary | null | undefined): boolean =>
      lib?.libType === "standard" &&
      whoId !== "" &&
      row.uniqueId !== "" &&
      stageOfRow(row) === "approved" &&
      lifecycleActionsFor(row, lib).length === 0;
    const requestAccessLabel = (row: DocRow): string => {
      const req = myRequests.get(reqKey(row));
      if (req == null) return "Request edit access…";
      if (req.granted !== undefined) return "Edit access granted ✓";
      return req.declined !== undefined ? "Edit access declined…" : "Edit access requested…";
    };
    const refreshRequestState = async (row: DocRow) => {
      const { myRequestFor } = await import("./accessRequests");
      const req = await myRequestFor(row.uniqueId, whoId).catch(() => null);
      myRequests.set(reqKey(row), req);
      for (const rp of viewerRepaints) rp();
    };
    // ---- a waiting request's answers (2026-12-06, issue 2) -----------
    // ONE implementation, used by the row in Document tasks and by the
    // card in the document's popup: a request is answered the same way
    // wherever it is met.
    type RequestUi = { note: (text: string) => void; busy: (on: boolean) => void };
    /** A reviewer's seat: one press lets them in, and they are told at
     *  once (R1 walk item 1, 2026-11-26). */
    const letReviewerIn = async (req: AccessRequest, ui: RequestUi, done: () => void): Promise<void> => {
      ui.busy(true);
      ui.note("Letting them in…");
      try {
        const { seatFromRequest } = await import("./reviewerSeats");
        const why = await seatFromRequest(req, currentViewer()?.name ?? "");
        if (why !== "") {
          ui.note(`Not let in: ${why}`);
          ui.busy(false);
          return;
        }
        // they are let in; telling them is offered, never sent by itself
        // (issue review 2026-12-17, issue 17 — until then one press did
        // both, R1 walk item 1)
        ui.note(`✓ ${req.who.name} can open the draft.`);
        const { offerToTell } = await import("../tell");
        const offered = await offerToTell({
          title: `${req.who.name} is let in. Tell them?`,
          to: [{ name: req.who.name, email: req.who.email }],
          subject: `Review requested — ${req.name}`,
          body: `Hi — ${req.askedBy?.name || "A colleague"} has submitted “${req.name}” for review in LeanBoard. Please review it when you have a moment.`,
          link: docLinkUrlWork(req.listId, req.itemId),
        });
        window.setTimeout(done, offered ? 300 : 900);
      } catch (err) {
        ui.note(`Not let in: ${err instanceof Error ? err.message : String(err)}`);
        ui.busy(false);
      }
    };
    /** Approve an edit request: needs the live row (the check-out door)
     *  and a mapped grant column — the caller offers it only then. */
    const openApproveFor = (req: AccessRequest, liveRow: DocRow, done: () => void): void => {
      void import("./accessRequests").then(({ openApproveRequest }) => {
        openApproveRequest({
          site: app.siteUrl,
          request: req,
          row: liveRow,
          revEditorsInternal,
          existingEditors: (liveRow.values[`${revEditorsInternal}#email`] ?? "")
            .split(";")
            .filter((s) => s !== ""),
          actorName: currentViewer()?.name ?? "",
          host: dialogHost,
          onDone: done,
          // N3: the requester hears the good news — the work link
          // lands them on the overlay with Start revision live (the
          // seat is instant)
          notify:
            accessRequestPlan({
              kind: "granted",
              docName: req.name,
              actorName: currentViewer()?.name ?? "",
              targets: [{ name: req.who.name, email: req.who.email }],
              myEmail,
              link: docLinkUrlWork(req.listId, req.itemId),
            }) ?? undefined,
        });
      });
    };
    const openDeclineFor = (req: AccessRequest, done: () => void): void => {
      const seat = req.kind === "reviewer";
      void import("./accessRequests").then(({ openDeclineRequest }) => {
        openDeclineRequest({
          request: req,
          actorName: currentViewer()?.name ?? "",
          host: dialogHost,
          onDone: done,
          // N3: the outcome reaches the requester directly — the typed
          // reason rides into the message
          notify:
            accessRequestPlan({
              kind: "declined",
              docName: req.name,
              actorName: currentViewer()?.name ?? "",
              // a reviewer's seat declined: whoever NAMED them hears
              targets: seat && req.askedBy ? [{ name: req.askedBy.name, email: req.askedBy.email }] : [{ name: req.who.name, email: req.who.email }],
              myEmail,
              link: docLinkUrlWork(req.listId, req.itemId),
            }) ?? undefined,
        });
      });
    };
    /** The requests on an open document that wait on THIS viewer — what
     *  its popup offers to answer. Read when the document opens, for
     *  the people who could answer only (walk item 1): its owners and
     *  document admins. One small read of the one request record; the
     *  popup paints first and the cards arrive with the read. */
    const waitingRequests = new Map<string, AccessRequest[]>();
    const mayAnswerRequests = (row: DocRow, lib: DocLibrary | null | undefined): boolean =>
      lib?.libType === "standard" && row.uniqueId !== "" && (docAdmin() || lifecycleGatesFor(row).isOwner);
    const refreshWaitingRequests = async (row: DocRow): Promise<void> => {
      const { readLedger } = await import("./accessRequests");
      const ledger = await readLedger().catch(() => [] as AccessRequest[]);
      // the same people as Document tasks, by the same two rules: a
      // controller scoped to a site presides over that site's
      // documents (2026-11-23), and a requester already in the
      // Revision editors column is not waiting (2026-10-26)
      const { branch } = await controllerScope();
      const adminHere = docAdmin() && (branch === null || rowSite(row, branch) !== "other");
      waitingRequests.set(reqKey(row), requestsWaitingOn(ledger, row.uniqueId, adminHere, myEmail, grantEmails(row)));
      for (const rp of viewerRepaints) rp();
    };

    /** Revoke edit access (5G3): the owner's early exit from a grant —
     *  offered wherever a grant is live and the viewer may end it. */
    const canRevokeAccess = (row: DocRow, lib: DocLibrary | null | undefined): boolean => {
      if (lib?.libType !== "standard" || revEditorsInternal === "") return false;
      if (grantEmails(row).length === 0) return false;
      const g = lifecycleGatesFor(row);
      return g.isOwner || g.isAdmin;
    };
    const openRevokeAccessRow = (row: DocRow, only?: { email: string; name: string }) => {
      const names = (row.values[revEditorsInternal] ?? "")
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s !== "");
      const mails = grantEmails(row);
      const all = mails.map((email, i) => ({ email, name: names[i] ?? email }));
      // a one-person revoke keeps every other grantee's access intact
      const revoked = only === undefined ? all : [only];
      const revokedSet = new Set(revoked.map((e) => e.email.toLowerCase()));
      void import("./accessRequests").then(({ openRevokeAccess }) => {
        openRevokeAccess({
          site: app.siteUrl,
          row,
          revEditorsInternal,
          editors: revoked,
          remaining: mails.filter((e) => !revokedSet.has(e.toLowerCase())),
          actorName: currentViewer()?.name ?? "",
          host: dialogHost,
          onDone: () => void refreshRow(row),
        });
      });
    };
    /** A grantee ending access they never used (Ben, 2026-08-06) — the
     *  relinquish half of the discard-releases rule. Confirmed, then the
     *  same self-release the discard path runs, with its own comment. */
    const openEndMyAccess = (row: DocRow) => {
      const dlg = openDialog({
        host: dialogHost,
        title: `End your edit access — ${row.name}?`,
        buttons: [
          { label: "Keep access", kind: "secondary", onClick: () => dlg.close() },
          {
            label: "End my access",
            kind: "danger",
            onClick: () => {
              dlg.close();
              void (async () => {
                const { endOwnGrant } = await import("./accessRequests");
                const warn = await endOwnGrant({
                  site: app.siteUrl,
                  row,
                  revEditorsInternal,
                  myEmail,
                  myName: currentViewer()?.name ?? "",
                  current: grantEmails(row),
                  comment: `Edit access relinquished by ${currentViewer()?.name ?? "the grantee"}`,
                }).catch((e) => `Your edit access was not ended: ${String(e).slice(0, 200)}`);
                if (warn !== "") commandFailed("Ending edit access", warn);
                await refreshRow(row);
                void refreshRequestState(row);
              })();
            },
          },
        ],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-field-hint",
          "Releases the grant without a revision — you can request again later."
        )
      );
    };
    const openRequestAccessRow = (row: DocRow) => {
      const existing = myRequests.get(reqKey(row)) ?? null;
      void import("./accessRequests").then(({ openRequestAccess }) => {
        openRequestAccess({
          doc: { listId: row.listId, itemId: row.id, uniqueId: row.uniqueId, name: row.name },
          owners: (row.values[`${ownerInternal}#email`] ?? "")
            .split(";")
            .filter((s) => s !== ""),
          viewer: { id: whoId, name: currentViewer()?.name ?? "", email: myEmail },
          host: dialogHost,
          existing,
          // ending unused access only makes sense while it is UNUSED —
          // once revising, the road out is Discard check-out
          onEndAccess:
            existing?.granted !== undefined && !isMine(row)
              ? () => openEndMyAccess(row)
              : undefined,
          onChanged: () => void refreshRequestState(row),
          // N3: the owners hear about the request straight away
          notify:
            accessRequestPlan({
              kind: "requested",
              docName: row.name,
              actorName: currentViewer()?.name ?? "",
              targets: rolePeople(row, ownerInternal),
              myEmail,
              link: docLinkUrlWork(row.listId, row.id),
            }) ?? undefined,
        });
      });
    };

    /** Edit properties (5H1): checked out to me → the writes ride the
     *  check-out; free → an auto bracket (working/revision writers;
     *  standards owner/controllers); held by someone else → not
     *  offered. */
    const canEditProps = (row: DocRow, lib: DocLibrary | null | undefined): boolean => {
      if (
        lib == null ||
        (lib.libType !== "working" && lib.libType !== "revision" && lib.libType !== "standard" && lib.libType !== "record")
      ) {
        return false;
      }
      if ((row.checkoutName ?? "") !== "") return isMine(row);
      if (lib.libType === "standard") {
        const g = lifecycleGatesFor(row);
        return g.isOwner || g.isAdmin;
      }
      // a RECORD (issue review 2026-12-24, issue 8): a controller, to
      // correct where it is filed; and its owner, but only where
      // SharePoint itself lets them edit that library, so the entry never
      // ends in a refusal. The file is not touched by this.
      if (lib.libType === "record") {
        const g = lifecycleGatesFor(row);
        return mayEditRecordProps({ isAdmin: g.isAdmin, isOwner: g.isOwner, spEdit: permsOf(row.listId.toLowerCase())?.edit ?? false });
      }
      return permsOf(row.listId.toLowerCase())?.edit ?? false;
    };
    /** The tags column with a term set, when the site maps one. */
    const tagsColOf = (): SiteColumn | null => siteDict.columns.find((c) => c.role === "tags" && c.termSetId !== "" && columnOffered(c)) ?? null;
    /** A reader's tag proposal for one document (issue 2). */
    const openSuggestTag = (row: DocRow) => {
      const dlg = openDialog({
        host: dialogHost,
        title: `Suggest a tag for “${row.name}”`,
        maxWidth: 460,
        buttons: [
          { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
          { label: "Send proposal", kind: "primary", onClick: () => void send() },
        ],
      });
      const lbl = el("input", "app-input") as HTMLInputElement;
      lbl.placeholder = "The tag, e.g. Crane Ops";
      const why = el("input", "app-input") as HTMLInputElement;
      why.placeholder = "Why it's needed (helps the reviewer)";
      const st = el("div", "app-field-hint", "A document controller decides; you hear back on Teams either way.");
      dlg.body.append(lbl, why, st);
      lbl.focus();
      const send = async () => {
        const { submitTagProposal } = await import("./tagProposals");
        st.textContent = "Sending…";
        const err = await submitTagProposal(lbl.value, why.value, { site: app.siteUrl, listId: row.listId, uid: row.uniqueId, name: row.name });
        if (err !== "") {
          st.textContent = `⚠ ${err}`;
          return;
        }
        dlg.close();
        status.textContent = `Tag “${lbl.value.trim().replace(/^#/, "")}” proposed for “${row.name}” — a document controller decides.`;
      };
    };

    /** Flag this document (issue 23): the owners hear, else the
     *  controllers; the flag lands in the map and on the row. */
    const openFlagRow = (row: DocRow) => {
      void (async () => {
        const [{ openFlagDialog }, { controllerMembers }] = await Promise.all([import("./flagDialog"), import("./accessGates")]);
        const ownerCol = libInternal(byListId.get(row.listId), "owner", ownerInternal);
        // the register row carries the owner's email only when the view
        // fetched that column — read it fresh otherwise (Ben, 2026-10-19:
        // the card went to a controller because the owner was unread)
        let src = row;
        if (ownerCol !== "" && (row.values[`${ownerCol}#email`] ?? "") === "") {
          const page = await renderListPage(app.siteUrl, row.listId, buildRenderViewXml({ idIn: [row.id], fields: [ownerCol], rowLimit: 1 })).catch(() => ({ rows: [] as DocRow[] }));
          if (page.rows.length > 0) src = page.rows[0];
        }
        // who hears, by the one rule the field interface shares
        // (docFlagsModel.ts): the owners, else the controllers
        const named = rolePeople(src, ownerCol);
        const ctl = flagOwners(named, myEmail).length === 0 ? (await controllerMembers().catch(() => [])).map((m) => ({ name: m.name, email: m.email })) : [];
        const { recipients, label: recipientsLabel } = flagAudience(named, ctl, myEmail);
        openFlagDialog({
          host: dialogHost,
          doc: { site: app.siteUrl, listId: row.listId, itemId: row.id, uid: row.uniqueId, name: row.name, version: row.values[VERSION_FIELD] ?? "" },
          levels: reviewLevelsOf(app),
          source: "register",
          recipients,
          recipientsLabel,
          link: docLinkUrlWork(row.listId, row.id),
          onRaised: () => {
            status.textContent = `“${row.name}” flagged for review.`;
            void reloadFlags().then(() => {
              void refreshRow(row);
              viewerRepaints.forEach((fn) => fn());
            });
          },
        });
      })();
    };
    /** The flags on one document — open and closed. */
    const openFlagsForRow = (row: DocRow) => {
      void import("./flagQueue").then(({ openFlagQueue }) => {
        const g = lifecycleGatesFor(row);
        openFlagQueue({
          host: dialogHost,
          title: `Flags — ${row.name}`,
          flags: () => import("./docFlags").then((m) => m.listFlagsForDoc(app.siteUrl, row.listId, row.id)),
          canClose: () => g.isOwner || g.isAdmin,
          onChanged: () => {
            void reloadFlags().then(() => {
              void refreshRow(row);
              viewerRepaints.forEach((fn) => fn());
            });
          },
        });
      });
    };
    /** Every open flag on the site — the controllers' queue (and a
     *  super admin's, from Settings). */
    const openFlagQueueAll = () => {
      void import("./flagQueue").then(({ openFlagQueue }) => {
        openFlagQueue({
          host: dialogHost,
          title: "Document flags",
          // a controller's own site (2026-11-23): another site's flags
          // stay out of the queue
          flags: async () => {
            const all = await import("./docFlags").then((m) => m.listOpenFlags(app.siteUrl));
            await judgeFlags().catch(() => undefined);
            return all.filter((f) => !isUatHidden(f.listId) && !otherSiteFlagDocs.has(flagKey(f.listId, f.itemId)));
          },
          canClose: () => docAdmin(),
          onOpenDoc: (f) => {
            void (async () => {
              const lib = byListId.get(f.listId);
              if (lib === undefined) return;
              const page = await renderListPage(app.siteUrl, lib.listId, buildRenderViewXml({ idIn: [f.itemId], fields: [], rowLimit: 1 })).catch(() => ({ rows: [] as DocRow[] }));
              if (page.rows.length > 0) onRowOpen(page.rows[0], { details: true });
              else status.textContent = `“${f.docName}” could not be read — it may have moved or been deleted.`;
            })();
          },
          onChanged: () => {
            void reloadFlags().then(() => {
              refreshTasksBadge();
              void load(true);
            });
          },
        });
      });
    };
    /** The register scoped to the flagged documents (issue 23). */
    const scopeToFlags = () => {
      const map = new Map<string, number[]>();
      const keys = queueFlagKeys();
      for (const k of keys) {
        const [listId, id] = k.split(":");
        map.set(listId, [...(map.get(listId) ?? []), Number(id)]);
      }
      clearNarrowing();
      taskFilter = map;
      taskFilterN = keys.length;
      scopeLabel = `Flagged for review · ${keys.length}`;
      paintChips();
      paintTreeSelection();
      void load(true);
    };

    const openEditPropertiesRow = (row: DocRow) => {
      const asked = askedOf(row);
      const lib = byListId.get(row.listId);
      if (lib === undefined) return;
      void import("./editProperties").then(({ openEditProperties }) => {
        openEditProperties({
          site: app.siteUrl,
          row,
          lib,
          dictBy,
          host: dialogHost,
          heldByMe: asked.offered.held,
          asked,
          standards: libraries.filter((l) => l.libType === "standard"),
          // a quick edit on a reader-facing document publishes under
          // moderation (CA1) — a mid-circulation draft never does
          // …and a record lands published, whatever its status reads: an
          // edit left pending would hide it from readers (2026-12-24)
          publishes: (stage) => landsPublished(lib.libType) || READER_FACING_STAGES.has(stage),
          // Part II S2: the manager's sub-headings section the form
          sections:
            siteDict.columns.length > 0 ? dialogSections(siteDict, lib.libType) : undefined,
          // the date model: importance changes rewrite cadence + review
          dateModel: {
            importanceInternal,
            effectiveInternal,
            reviewInternal,
            cadenceInternal,
            cadence: siteDict.cadence ?? {},
          },
          // L1 (rev): linking IS a properties edit — the links editor
          // renders in this form and saves with it
          links:
            linksInternalOf() !== ""
              ? {
                  internal: linksInternalOf(),
                  libraries: libraries.filter((l) => l.libType !== "template"),
                  docIdInternal: docIdInternalOf(),
                }
              : undefined,
          onDone: () => {
            // links may have changed — the reverse index re-sweeps on
            // its next ask
            void import("./linksIndex").then(({ invalidateLinksIndex }) =>
              invalidateLinksIndex()
            );
            void refreshRow(row);
          },
        });
      });
    };

    /** The staging library resolved by TITLE (H2/H3) — undefined when
     *  unset or unresolvable; failures just withhold the option. */
    const resolveStaging = async (): Promise<
      { listId: string; openUrl: string } | undefined
    > => {
      if (app.stagingLibrary === "") return undefined;
      try {
        const libsRes = await fetchLibraries(app.siteUrl);
        const all =
          ((libsRes.data ?? {}) as { value?: { Id?: string; Title?: string }[] }).value ?? [];
        const hit = all.find(
          (l) => (l.Title ?? "").toLowerCase() === app.stagingLibrary.toLowerCase()
        );
        if (hit?.Id === undefined || hit.Id === "") return undefined;
        const rootRes = await fetchListRoot(app.siteUrl, hit.Id);
        const root = String(
          ((rootRes.data ?? {}) as { ServerRelativeUrl?: unknown }).ServerRelativeUrl ?? ""
        );
        if (root === "") return undefined;
        return { listId: hit.Id, openUrl: `${new URL(app.siteUrl).origin}${root}` };
      } catch {
        return undefined;
      }
    };
    /** Replace content (5H3): whoever HOLDS the check-out may swap the
     *  file — same rule as editing in Office; the check-in/discard
     *  discipline audits and reverts it. */
    // the in-place road (2026-10-27) needs no staging library
    const canReplaceContent = (row: DocRow, lib: DocLibrary | null | undefined): boolean =>
      lib != null &&
      (lib.libType === "working" || lib.libType === "revision" || lib.libType === "standard") &&
      isMine(row);
    const openReplaceContentRow = (row: DocRow) => {
      void (async () => {
        const { openReplaceContent } = await import("./replaceContent");
        openReplaceContent({
          site: app.siteUrl,
          row,
          host: dialogHost,
          // the viewer reopens on the fresh row: the preview is a
          // presigned rendering fetched per open, so a reopen shows the
          // new content (Ben, 2026-10-27: "the preview pane does not update")
          onDone: () => {
            void (async () => {
              await refreshRow(row);
              const lib = byListId.get(row.listId);
              const page = await renderListPage(
                app.siteUrl,
                row.listId,
                buildRenderViewXml({ idIn: [row.id], fields: lib ? fieldsToOpen(lib).full : [], rowLimit: 1 })
              ).catch(() => ({ rows: [] as DocRow[] }));
              if (dead) return;
              closeViewer?.();
              onRowOpen(page.rows[0] ?? row, { details: true });
            })();
          },
        });
      })();
    };

    /** The SOURCE document's Office editor — as distinct from the PDF
     *  (Ben, 2026-08-04). Only Office formats have one. */
    const editSourceUrl = (row: DocRow): string => {
      const office = new Set(["docx", "doc", "xlsx", "xls", "pptx", "ppt"]);
      if (!office.has(row.ext) || row.uniqueId === "") return "";
      return `${app.siteUrl}/_layouts/15/Doc.aspx?sourcedoc={${row.uniqueId}}&action=edit`;
    };
    /** The library types the current scope spans — what the Part II
     *  cross-filter rules resolve against. */
    const viewTypes = (): string[] => viewLibs().map((l) => l.libType);
    /**
     * The register's columns: the view's own choice when there is one,
     * otherwise the site's DEFAULT cells for the types in view (Part II
     * S2: union for mixed views, dictionary-ordered — one source, the
     * same function the docs card resolves through). A site with no
     * dictionary yet falls back to the per-library ticks, so an
     * unconfigured site still browses.
     */
    /** The columns asked for when ONE document's row is read to open
     *  it (`openWords.ts` `rowFieldsToOpen`): the register's own
     *  columns and the ones the commands are decided by. */
    const fieldsToOpen = (lib: DocLibrary): { full: string[]; gate: string[] } =>
      rowFieldsToOpen(
        new Set(lib.config.columns.map((c) => c.internal)),
        chosenColumns.length > 0 ? chosenColumns : defaultInternals(),
        [statusInternal, ownerInternal, approversInternal, reviewersInternal, revEditorsInternal, ...["status", "owner", "approvers", "reviewers", "revisionEditors"].map((role) => libRoleInternal(lib.config.columns, role, ""))]
      );
    const defaultInternals = (): string[] => {
      if (siteDict.columns.length > 0) return defaultColumnsFor(siteDict, viewTypes());
      const wanted = new Set<string>();
      for (const lib of viewLibs()) {
        for (const c of lib.config.columns) if (c.inDefault) wanted.add(c.internal);
      }
      return [...wanted];
    };

    const persistUi = (patch: Partial<DocUiPrefs>) => {
      if (whoId === "") return;
      uiState = { ...uiState, ...patch };
      saveDocUi(whoId, uiState);
    };

    // ---- chrome: title, search, controls -------------------------------
    const top = el("div", "app-docs-top");
    if (!opts.embedded) top.appendChild(el("h2", "app-docs-title", "Documents"));
    const search = el("input", "app-input app-docs-search") as HTMLInputElement;
    search.type = "search";
    search.placeholder = favMode
      ? "Favourites"
      : current
        ? `Search ${current.config.title || current.name}…`
        : allSelected
          ? "Search all documents…"
          : `Search ${selectedIds.length} libraries…`;
    search.disabled = favMode;
    if (bootView) search.value = bootView.query;
    // (the Cmd/K shortcut and keycap badge were cut — Ben, 2026-08-01)
    const searchWrap = el("div", "app-docs-searchwrap");
    searchWrap.appendChild(helpName("doc.register.search", search));

    // ---- scope + depth: one dropdown (Vault V2, finding 4) -------------
    // Scope picks the corpus — the ticked set or every exposed library,
    // NEVER the wider SharePoint (the app's standing corpus rule; the
    // Vault's "Everything (all sites)" option is deliberately not built).
    // Depth widens matching from names/titles to contents & every field.
    const scopeAll = false;
    let searchContents = bootView?.contents ?? false;
    // the scope dropdown is gone (Ben, 2026-10-07): the left pane picks
    // the libraries and the toggle beside the box picks the depth;
    // `scopeAll` stays false — the ticked set IS the scope

    // ---- My tasks (Phase 4D) -------------------------------------------
    // The V2 "Action needed" placeholder, live. A QUERY, not a store:
    // documents checked out to me (any exposed library) and documents I
    // own whose review date is due — both answered by SharePoint's own
    // columns via CAML <UserID/>, so there is no state to go stale and
    // nothing to sweep. Checking a document in makes it leave the list
    // because the list never existed anywhere else.
    const actionNeeded = el("button", "app-btn app-docs-actionneeded app-docs-actionneeded-pending", "Document tasks · …") as HTMLButtonElement;
    // the count arrives after the first load — the button says it is
    // still counting rather than looking final (2026-10-26 report 7)
    actionNeeded.title = "Counting your document tasks…";
    // Ingestion tasks (Ben, 2026-10-09): their OWN button, shown only
    // while the viewer has active tasks to see — assignees theirs,
    // controllers all — never folded into Document tasks
    const ingestBtn = el("button", "app-btn app-docs-actionneeded app-docs-ingestbtn", "Ingestion tasks") as HTMLButtonElement;
    ingestBtn.title = "Bulk-drop tasks you prepare or oversee";
    ingestBtn.style.display = "none";
    let ingestionTasks: IngestionTask[] = [];
    let closedTasks: IngestionTask[] = [];
    // the count is the OPEN tasks; the button also stays while there is
    // a closed task to re-read (its log), without a count
    // …and the count is the viewer's OWN open tasks (issue review
    // 2026-12-24, issue 11): a controller sees every task, and the count
    // of all of them called her to work that was not hers. The button
    // stays on show while there is anything to open.
    const paintIngestBtn = (tasks: IngestionTask[], closed: IngestionTask[] = []) => {
      ingestionTasks = tasks;
      closedTasks = closed;
      const own = splitOwnTasks(tasks, myEmail).own.length;
      ingestBtn.textContent = own > 0 ? `Ingestion tasks · ${own}` : "Ingestion tasks";
      ingestBtn.style.display = tasks.length > 0 || closed.length > 0 ? "" : "none";
      ingestBtn.classList.toggle("app-docs-actionneeded-hot", own > 0);
    };
    // documents moving to a new template (2026-12-30): a controller's own
    // button, on show while any is under way, counting what waits for
    // them: a task with nothing left waits to be ended (Ben, 2026-12-31)
    const templateBtn = el("button", "app-btn app-docs-actionneeded app-docs-ingestbtn", "Template tasks") as HTMLButtonElement;
    templateBtn.title = "Documents being moved to a new template";
    templateBtn.style.display = "none";
    const paintTemplateBtn = (docs: TemplateDoc[], toEnd: number) => {
      const n = docs.filter(waitsForController).length + toEnd;
      templateBtn.textContent = n > 0 ? `Template tasks · ${n}` : "Template tasks";
      templateBtn.style.display = docs.length + toEnd > 0 ? "" : "none";
      templateBtn.classList.toggle("app-docs-actionneeded-hot", n > 0);
    };
    const templateCtx = (holding: DocLibrary) => ({
      site: app.siteUrl,
      libraries,
      holding,
      ownerInternal,
      docTypeInternal: internalForRole("docType"),
      isController: docAdmin(),
      onChanged: () => refreshTasksBadge(),
    });
    const openTemplateTasks = () => {
      if (holdingLib === null) return;
      void import("./templateTaskList").then(({ openTemplateTaskList }) => openTemplateTaskList(templateCtx(holdingLib)));
    };
    templateBtn.addEventListener("click", openTemplateTasks);
    ingestBtn.addEventListener("click", () => {
      const scrim = el("div", "app-docs-tasksscrim");
      const panel = el("div", "app-docs-taskspanel");
      const closePanel = () => {
        scrim.remove();
        document.removeEventListener("keydown", onKey, true);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          closePanel();
        }
      };
      document.addEventListener("keydown", onKey, true);
      scrim.addEventListener("pointerdown", (e) => {
        if (e.target === scrim) closePanel();
      });
      // one large centred panel since 2026-11-27: the stylesheet places
      // it. The top it was still given from its button pushed its foot
      // off a short window (issue review 2026-12-02, issue 2).
      const bodyEl = el("div", "app-docs-tasksbody");
      panel.append(el("div", "app-docs-taskshead", "Ingestion tasks"), bodyEl);
      scrim.appendChild(panel);
      document.body.appendChild(scrim);
      const destName = (task: IngestionTask): string => {
        const dest = cfg.libraries.find((l) => l.listId.toLowerCase() === task.destListId);
        return dest ? dest.config.title || dest.name : "(library)";
      };
      const openTask = (task: IngestionTask) => {
        closePanel();
        void import("./ingestionScreen").then(({ openIngestionTask }) => openIngestionTask({ task, isController: docAdmin(), onChanged: refreshTasksBadge }));
      };
      const { own, others } = splitOwnTasks(ingestionTasks, myEmail);
      bodyEl.appendChild(taskGroupHeader("Open tasks", own.length));
      const openRow = (task: IngestionTask, by = false): HTMLElement =>
        taskRowEl({
          // Running only while the run's heartbeat keeps the row fresh
          // (an interrupted run left the word on the row for ever)
          pill: tonePill(readsRunning(task.status, runStamp(task.modifiedOn, task.log)) ? "◐ Running" : "⇪ Ingest", "amber"),
          name: task.name,
          meta: `→ ${destName(task)} · ${task.assignees.length} assignee${task.assignees.length === 1 ? "" : "s"}${by && task.createdByName !== "" ? ` · made by ${task.createdByName}` : ""}`,
          onOpen: () => openTask(task),
        });
      /** A group under a heading that opens it on a press. */
      const fold = (label: string, count: number, fill: (list: HTMLElement) => void) => {
        const head = el("button", "app-docs-tasksgroup app-docs-tasksgroup-fold", `▸ ${label} (${count})`) as HTMLButtonElement;
        head.type = "button";
        head.setAttribute("aria-expanded", "false");
        const list = el("div");
        list.style.display = "none";
        head.addEventListener("click", () => {
          const open = list.style.display === "none";
          list.style.display = open ? "" : "none";
          head.textContent = `${open ? "▾" : "▸"} ${label} (${count})`;
          head.setAttribute("aria-expanded", String(open));
          if (open && list.childElementCount === 0) fill(list);
        });
        bodyEl.append(head, list);
      };
      for (const task of own) bodyEl.appendChild(openRow(task));
      // a controller's view of everyone else's open tasks: one press
      // away, so a colleague's stalled run can still be found and ended
      if (others.length > 0) {
        fold("Other controllers' tasks", others.length, (list) => {
          for (const task of others) list.appendChild(openRow(task, true));
        });
      }
      // closed tasks, under a heading that opens them: the run logs stay
      // reachable after End task (2026-11-22)
      if (closedTasks.length > 0) {
        let all = false;
        const fillClosed = (list: HTMLElement) => {
          clear(list);
          for (const task of all ? closedTasks : closedTasks.slice(0, CLOSED_SHOWN)) {
            list.appendChild(
              taskRowEl({
                pill: tonePill("✓ Closed", "green"),
                name: task.name,
                meta: `→ ${destName(task)}${task.closedAt !== "" ? ` · ended ${formatWhen(task.closedAt)}` : ""}`,
                onOpen: () => openTask(task),
              })
            );
          }
          if (!all && closedTasks.length > CLOSED_SHOWN) {
            const more = el("button", "app-link", `Show all ${closedTasks.length}`) as HTMLButtonElement;
            more.type = "button";
            more.addEventListener("click", () => {
              all = true;
              fillClosed(list);
            });
            list.appendChild(more);
          }
        };
        fold("Closed tasks", closedTasks.length, fillClosed);
      }
    });

    interface TaskRow {
      row: DocRow;
      libName: string;
      why: string;
      overdue: boolean;
    }
    /** Edit-access requests awaiting this user's decision (5G2) — the
     *  row is fetched live so a click opens the overlay armed; null row
     *  = the document has gone (the request row still offers Decline). */
    interface RequestTaskRow {
      req: import("./accessRequests").AccessRequest;
      row: DocRow | null;
      libName: string;
    }
    interface MyTasks {
      toApprove: TaskRow[];
      toReview: TaskRow[];
      held: TaskRow[];
      review: TaskRow[];
      requests: RequestTaskRow[];
      /** The viewer's OWN requests, every state — an outcome the
       *  requester never sees teaches nothing, and a granted row OPENS
       *  the document it granted (Ben, 2026-08-06). */
      outgoing: RequestTaskRow[];
      /** Grants THIS user presides over (owner emails, admins see all)
       *  — standing visibility with one-click revoke (Ben,
       *  2026-08-06): access nobody remembers granting is how an audit
       *  goes wrong. Info only, never counted on the badge. */
      grantedByMe: RequestTaskRow[];
      /** Open ingestion tasks the viewer prepares (assignees, the
       *  creator) or oversees (controllers see all) — 2026-10-08. */
      ingestion: IngestionTask[];
      /** …and the closed ones they may re-read, newest first. */
      ingestionClosed: IngestionTask[];
      /** Open document flags (issue 23): every one for a controller,
       *  the flags on documents they own for anyone else — the row
       *  fetched live so a click opens the overlay armed. */
      flagged: { flag: DocFlag; row: DocRow | null; libName: string }[];
      /** The viewer's documents that wait on a new template to be
       *  accepted, and, for a controller, every one under way. */
      newTemplate: TemplateDoc[];
      moving: TemplateDoc[];
      /** Template tasks with nothing left but to be ended. */
      movedToEnd: number;
    }
    /** "Near" for a review date: due within this many days counts. */
    const REVIEW_HORIZON_DAYS = 30;

    const fetchMyTasks = async (): Promise<MyTasks> => {
      const out: MyTasks = {
        toApprove: [],
        toReview: [],
        held: [],
        review: [],
        requests: [],
        outgoing: [],
        grantedByMe: [],
        ingestion: [],
        ingestionClosed: [],
        flagged: [],
        newTemplate: [],
        moving: [],
        movedToEnd: 0,
      };
      const nameOf = (l: DocLibrary) => l.config.title || l.name;
      /** every column the opened overlay's gates and chips lean on — a
       *  task row is one click from Approve, so it must arrive armed */
      const gateFields = [
        statusInternal,
        ownerInternal,
        approversInternal,
        reviewersInternal,
        revEditorsInternal,
      ].filter((f) => f !== "");
      /** …but ONLY the ones each library actually carries — an uncarried
       *  column is a guaranteed RLDAS 400 (the refreshRow lesson), and
       *  the grant column may exist on standards alone. */
      const gateFieldsFor = (l: DocLibrary): string[] => {
        const carried = new Set(l.config.columns.map((c) => c.internal));
        // the version too: a step chosen here is checked against it
        return [...gateFields.filter((f) => carried.has(f)), VERSION_FIELD];
      };
      const labelsForStage = (stage: LifecycleStage): string[] => {
        const ids = new Set(termsForStage(siteDict, stage));
        return statusTermList
          .filter((t) => ids.has(t.id.trim().toLowerCase()))
          .map((t) => t.label);
      };
      const standards = libraries.filter((l) => l.libType === "standard");
      const carrying = (libs: DocLibrary[], ...cols: string[]) =>
        libs.filter((l) => {
          const set = new Set(l.config.columns.map((c) => c.internal));
          return cols.every((c) => set.has(c));
        });
      const jobs: Promise<void>[] = [];
      // flagged documents (issue 23): the rows behind the open flags,
      // then the owner test — a controller keeps every one
      jobs.push(
        (async () => {
          try {
            await reloadFlags();
            await adminReady;
            const all = [...openFlags.values()].flat();
            if (all.length === 0) return;
            const rowFor = new Map<string, DocRow>();
            const byList = new Map<string, DocFlag[]>();
            for (const f of all) byList.set(f.listId, [...(byList.get(f.listId) ?? []), f]);
            for (const [k, fl] of byList) {
              const l = byListId.get(k);
              if (l === undefined) continue;
              const ids = [...new Set(fl.map((f) => f.itemId).filter((n) => n > 0))];
              const page = await renderListPage(app.siteUrl, l.listId, buildRenderViewXml({ idIn: ids, fields: gateFieldsFor(l), rowLimit: 50 })).catch(() => ({ rows: [] as DocRow[] }));
              for (const r of page.rows) rowFor.set(flagKey(k, r.id), r);
            }
            const ownerCol = (f: DocFlag) => libInternal(byListId.get(f.listId), "owner", ownerInternal);
            const ownerEmailsOf = (f: DocFlag) => {
              const r = rowFor.get(flagKey(f.listId, f.itemId));
              return r === undefined ? null : rolePeople(r, ownerCol(f)).map((p) => p.email);
            };
            // a controller keeps every flag of their OWN site (and those
            // on documents with no Organisation unit); what they own
            // stays theirs whatever the site (2026-11-23)
            await judgeFlags().catch(() => undefined);
            const owned = new Set(flagsForTasks(all, { myEmail, isController: false, ownerEmailsOf }));
            const keep = flagsForTasks(all, { myEmail, isController: docAdmin(), ownerEmailsOf }).filter(
              (f) => owned.has(f) || !otherSiteFlagDocs.has(flagKey(f.listId, f.itemId))
            );
            out.flagged = keep.map((f) => ({ flag: f, row: rowFor.get(flagKey(f.listId, f.itemId)) ?? null, libName: byListId.has(f.listId) ? nameOf(byListId.get(f.listId)!) : "" }));
          } catch {
            /* the flags unreadable = no flagged rows, never a broken panel */
          }
        })()
      );
      if (ingestionLib !== null) {
        jobs.push(
          (async () => {
            try {
              const { listIngestionTasks } = await import("./ingestionStore");
              const every = await listIngestionTasks();
              await adminReady;
              // a controller's own site: another site's tasks stay out,
              // unless they made them or were assigned (2026-11-23)
              const { site: mySite } = await controllerScope();
              const all = (mySite === "" ? every : every.filter((t) => taskInSite(t, mySite, myEmail))).filter((t) => !isUatHidden(t.destListId));
              out.ingestion = tasksForPanel(all, myEmail, docAdmin());
              out.ingestionClosed = closedTasksForPanel(all, myEmail, docAdmin());
            } catch {
              /* the table unreadable = no ingestion rows, never a broken panel */
            }
          })()
        );
      }

      if (holdingLib !== null) {
        jobs.push(
          (async () => {
            try {
              const { listActiveDocs, listOpenTaskNos } = await import("./templateStore");
              const every = await listActiveDocs(app.siteUrl);
              const all = every.filter((d) => !isUatHidden(d.listId));
              await adminReady;
              out.newTemplate = asUser() ? [] : waitsForMe(all, myEmail);
              out.moving = docAdmin() ? all : [];
              if (docAdmin()) out.movedToEnd = (await listOpenTaskNos(app.siteUrl)).filter((no) => !every.some((d) => d.taskNo === no)).length;
            } catch {
              /* the table unreadable = no rows, never a broken panel */
            }
          })()
        );
      }

      // checked out to me — any exposed library
      for (const l of libraries) {
        jobs.push(
          (async () => {
            const page = await renderListPage(
              app.siteUrl,
              l.listId,
              buildRenderViewXml({
                checkedOutToMe: true,
                fields: ["CheckoutUser", ...gateFieldsFor(l)],
                rowLimit: 30,
              })
            );
            for (const row of page.rows) {
              // the group title + pill say WHAT; why carries only extras
              out.held.push({ row, libName: nameOf(l), why: "", overdue: false });
            }
          })()
        );
      }

      // the two circulations (5C) — symmetric, standards only. Approval
      // matches approvers OR owner (two queries, deduped): the queue
      // must agree with the gate, and the owner always retains sign-off.
      const inReviewLabels = statusInternal !== "" ? labelsForStage("inReview") : [];
      const inApprovalLabels = statusInternal !== "" ? labelsForStage("inApproval") : [];
      if (reviewersInternal !== "" && inReviewLabels.length > 0) {
        for (const l of carrying(standards, reviewersInternal, statusInternal)) {
          jobs.push(
            (async () => {
              const page = await renderListPage(
                app.siteUrl,
                l.listId,
                buildRenderViewXml({
                  personIsMe: reviewersInternal,
                  termFilters: [{ cols: [statusInternal], labels: inReviewLabels }],
                  fields: gateFieldsFor(l),
                  rowLimit: 30,
                })
              );
              for (const row of page.rows) {
                out.toReview.push({ row, libName: nameOf(l), why: "", overdue: false });
              }
            })()
          );
        }
      }
      // approval is TWO steps (Ben, 2026-08-04): approvers see the
      // endorsement stage, the owner sees the final-word stage — each
      // queue keys on its own stage, so the sequence enforces itself
      const inOwnerLabels = statusInternal !== "" ? labelsForStage("inOwnerApproval") : [];
      const seen = new Set<string>();
      const approvalQueue = (col: string, labels: string[]) => {
        if (col === "" || labels.length === 0) return;
        for (const l of carrying(standards, col, statusInternal)) {
          jobs.push(
            (async () => {
              const page = await renderListPage(
                app.siteUrl,
                l.listId,
                buildRenderViewXml({
                  personIsMe: col,
                  termFilters: [{ cols: [statusInternal], labels }],
                  fields: gateFieldsFor(l),
                  rowLimit: 30,
                })
              );
              for (const row of page.rows) {
                const key = row.uniqueId !== "" ? row.uniqueId : `${row.listId}:${row.id}`;
                if (seen.has(key)) continue;
                seen.add(key);
                out.toApprove.push({ row, libName: nameOf(l), why: "", overdue: false });
              }
            })()
          );
        }
      };
      approvalQueue(approversInternal, inApprovalLabels);
      approvalQueue(ownerInternal, inOwnerLabels);
      // admins stand in at either step, but a queue of everyone else's
      // approvals would drown them — admins act from the register

      // edit-access requests (5G2): entries whose OWNER emails include
      // me — plus everything for doc admins, the deadlock breaker when
      // an owner is away (request volume is small, unlike approvals)
      jobs.push(
        (async () => {
          const { readLedger, repairGranted } = await import("./accessRequests");
          const ledger = (await readLedger()).filter((e) => !isUatHidden(e.listId));
          const outgoingEntries = ledger.filter((e) => e.kind !== "reviewer" && e.who.id === whoId);
          const iPreside = (e: (typeof ledger)[number]) => presidesOver(e, docAdmin(), myEmail);
          const mine = ledger.filter((e) => isPending(e) && iPreside(e));
          // live grants this user presides over — standing visibility
          // with one-click revoke (their own grants stay in `outgoing`)
          // (a reviewer's seat is not an edit grant: it ends with the
          // cycle, and is not listed for revoking)
          const presided = ledger.filter(
            (e) => e.granted !== undefined && e.kind !== "reviewer" && e.who.id !== whoId && iPreside(e)
          );
          // one live-row fetch covers EVERY queue — a request row (any
          // side) opens the document overlay armed
          type Entry = (typeof ledger)[number];
          const need = [...mine, ...outgoingEntries, ...presided];
          const byList = new Map<string, Entry[]>();
          for (const e of need) {
            const k = e.listId.toLowerCase();
            byList.set(k, [...(byList.get(k) ?? []), e]);
          }
          const rowFor = new Map<string, DocRow>(); // listIdLower:itemId
          const libFor = new Map<string, DocLibrary>();
          for (const [k, entries] of byList) {
            const l = byListId.get(k);
            if (l === undefined) continue;
            libFor.set(k, l);
            const ids = [...new Set(entries.map((e) => e.itemId).filter((n) => n > 0))];
            if (ids.length === 0) continue;
            const page = await renderListPage(
              app.siteUrl,
              l.listId,
              buildRenderViewXml({ idIn: ids, fields: [...new Set([...gateFieldsFor(l), orgFieldFor(l)])].filter((f) => f !== ""), rowLimit: 30 })
            ).catch(() => ({ rows: [] as DocRow[] }));
            for (const r of page.rows) rowFor.set(`${k}:${r.id}`, r);
          }
          // a controller presides over their OWN site's requests (and
          // those on documents with no Organisation unit); an owner's
          // requests are theirs whatever the site (2026-11-23)
          const { branch: myBranch } = await controllerScope();
          const inMySite = (e: Entry): boolean =>
            myBranch === null ||
            e.owners.some((o) => isSelf(o, myEmail)) ||
            rowSite(rowFor.get(`${e.listId.toLowerCase()}:${e.itemId}`), myBranch) !== "other";
          const taskRowOf = (e: Entry): RequestTaskRow => {
            const k = e.listId.toLowerCase();
            return {
              req: e,
              row: rowFor.get(`${k}:${e.itemId}`) ?? null,
              libName: libFor.has(k) ? nameOf(libFor.get(k)!) : "",
            };
          };
          // the column is the record (2026-10-26, Kat): a request whose
          // grantee already sits in Revision editors is granted whatever
          // the ledger says — it leaves the queue, and the ledger is
          // repaired in the background
          const stillMine = mine.filter(inMySite).filter((e) => {
            const r = rowFor.get(`${e.listId.toLowerCase()}:${e.itemId}`);
            // a seat is never granted by the column: it says nothing about one
            const granted = r !== undefined && alreadyGranted(e, grantEmails(r));
            if (granted) void repairGranted(e.id, "the Revision editors column").catch(() => undefined);
            return !granted;
          });
          out.requests = stillMine.map(taskRowOf);
          out.outgoing = outgoingEntries.map(taskRowOf);
          out.grantedByMe = presided.filter(inMySite).map(taskRowOf);
        })()
      );

      // review due — my standards, date within the horizon. Scoped to
      // the APPROVED stage where the site maps one (5D): a retired or
      // mid-revision standard has no periodic review to chase.
      {
        const approvedLabels = statusInternal !== "" ? labelsForStage("approved") : [];
        // per library: ITS review and owner columns (issue 1, 2026-10-19)
        for (const l of standards) {
          const rev = libInternal(l, "nextReviewDate", reviewInternal);
          const own = libInternal(l, "owner", ownerInternal);
          if (rev === "" || own === "") continue;
          const scoped =
            approvedLabels.length > 0 &&
            l.config.columns.some((c) => c.internal === statusInternal);
          jobs.push(
            (async () => {
              const page = await renderListPage(
                app.siteUrl,
                l.listId,
                buildRenderViewXml({
                  personIsMe: own,
                  dueWithinDays: { col: rev, days: REVIEW_HORIZON_DAYS },
                  termFilters: scoped
                    ? [{ cols: [statusInternal], labels: approvedLabels }]
                    : undefined,
                  fields: [rev, ...gateFieldsFor(l)],
                  rowLimit: 30,
                })
              );
              for (const row of page.rows) {
                // the ISO twin ("Column.") is the real value; the display
                // text is a site-locale guess we only fall back to
                const disp = row.values[rev] ?? "";
                const t = Date.parse(dateIsoOf(row, rev));
                const when = Number.isNaN(t)
                  ? disp
                  : formatDayMonthYear(new Date(t).toISOString());
                const overdue = !Number.isNaN(t) && t < Date.now();
                // the pill says overdue-or-due (R6); why carries the
                // date alone, in the app's one format ("7 Aug 2026")
                out.review.push({ row, libName: nameOf(l), why: when, overdue });
              }
            })()
          );
        }
      }

      await Promise.all(jobs);
      return out;
    };

    /** ONE selector for the badge AND the panel (R7, design review
     *  2026-08-08): the count is exactly the rows the panel paints —
     *  the earlier badge filtered outgoing news by seen-state while the
     *  panel painted everything, and the two drifted (11 vs 13). One
     *  number, one meaning: "items in your Document tasks". */
    const taskCount = (t: MyTasks) =>
      t.toApprove.length +
      t.toReview.length +
      t.held.length +
      t.review.length +
      t.requests.length +
      t.outgoing.length +
      t.grantedByMe.length +
      t.flagged.length +
      t.newTemplate.length;
    const taskVisible = (t: MyTasks) => taskCount(t) > 0;

    let tasksBadgeGen = 0;
    /** The last answer to "what needs me", for the panel to open on. */
    let tasksHeld: MyTasks | null = null;
    const paintTasksBadge = (n: number) => {
      actionNeeded.classList.remove("app-docs-actionneeded-pending");
      actionNeeded.title = "Documents checked out to you, and your documents due for review";
      actionNeeded.textContent = n > 0 ? `Document tasks · ${n}` : "Document tasks";
      actionNeeded.classList.toggle("app-docs-actionneeded-hot", n > 0);
      // the hub's tab label carries the same number, live while the app
      // is open and from the remembered value on the next launch
      opts.onTaskCount?.(n);
      rememberTaskCount(whoId, n);
    };
    /** Recounted in the background — at mount, and after every command
     *  that can change the answer (check-out/in/discard, add, lifecycle). */
    /** The open task panel's own re-read — a command that lands while
     *  it is open re-reads the list, which repaints the badge too. */
    let tasksPanelReload: (() => void) | null = null;
    const refreshTasksBadge = () => {
      if (tasksPanelReload !== null) tasksPanelReload();
      else recountTasksBadge();
    };
    /** The count alone — never the open panel's list (the list's own
     *  paint calls this once it has marked grants seen: a re-read from
     *  there could chase its own tail). */
    const recountTasksBadge = () => {
      const gen = ++tasksBadgeGen;
      void fetchMyTasks().then((t) => {
        if (dead || gen !== tasksBadgeGen) return;
        tasksHeld = t;
        paintTasksBadge(taskCount(t));
        paintIngestBtn(t.ingestion, t.ingestionClosed);
        paintTemplateBtn(t.moving, t.movedToEnd);
      });
    };
    // (the first count is fired from the mount tail, once the status
    // vocabulary has arrived — see the note there)

    actionNeeded.addEventListener("click", () => {
      const scrim = el("div", "app-docs-tasksscrim");
      const panel = el("div", "app-docs-taskspanel");
      const closePanel = () => {
        scrim.remove();
        tasksPanelReload = null;
        document.removeEventListener("keydown", onTasksKey, true);
      };
      const onTasksKey = (e: KeyboardEvent) => {
        // a command's dialog is open over the list: the key is its own
        if (document.querySelector(".ltk-dialog-overlay") !== null) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          closePanel();
        }
      };
      document.addEventListener("keydown", onTasksKey, true);
      scrim.addEventListener("pointerdown", (e) => {
        if (e.target === scrim) closePanel();
      });
      // one large panel over Documents (report 10, Ben's choice on R4's
      // walk) — it was a 380 px drop-down under the button
      const bodyEl = el("div", "app-docs-tasksbody");
      const head = el("div", "app-docs-taskshead", "Document tasks");
      // a decision made elsewhere (another person, another tab) shows
      // up without closing and reopening the panel (Ben, 2026-08-06)
      const refreshBtn = el("button", "app-docs-tasksrefresh", "Refresh") as HTMLButtonElement;
      refreshBtn.setAttribute("aria-label", "Refresh tasks");
      refreshBtn.addEventListener("click", () => reload());
      const closeBtn = el("button", "app-docs-tasksrefresh", "Close") as HTMLButtonElement;
      closeBtn.addEventListener("click", () => closePanel());
      const headBtns = el("span", "app-docs-tasksheadbtns");
      headBtns.append(refreshBtn, helpButton("doc.tasks", panel), closeBtn);
      head.appendChild(headBtns);
      panel.append(head, bodyEl);
      scrim.appendChild(panel);
      document.body.appendChild(scrim);

      const reload = () => {
        // the rows stay up while the fresh ones are read: an emptied
        // list would jump under a dialog that has just closed
        if (bodyEl.childElementCount === 0) bodyEl.appendChild(el("div", "app-loading-line", "Asking SharePoint…"));
        else head.classList.add("app-docs-taskshead-busy");
        const mine = ++reads;
        void fetchMyTasks().then((t) => {
          tasksHeld = t;
          if (!scrim.isConnected || mine !== reads) return;
          head.classList.remove("app-docs-taskshead-busy");
          paintTasksBadge(taskCount(t));
          // nothing moved: the rows stay as they are, under the finger
          if (JSON.stringify(t) !== shown) paint(t);
        });
      };
      /** The rows on show, as text; and which read is the newest. */
      let shown = "";
      let reads = 0;
      const paint = (t: MyTasks) => {
        shown = JSON.stringify(t);
        const at = bodyEl.scrollTop;
        clear(bodyEl);
        if (!taskVisible(t)) {
          bodyEl.appendChild(el("div", "app-field-hint", "Nothing needs you."));
          return;
        }
        // R5/R6 anatomy lives in taskRows.ts since B3 of the doc-cards
        // plan — the Document-health board card renders the same rows
        const group = (
          title: string,
          rows: TaskRow[],
          pill: (tr: TaskRow) => HTMLElement,
          actions: (tr: TaskRow) => TaskAction[] = () => [],
          help = ""
        ) => {
          if (rows.length === 0) return;
          bodyEl.appendChild(helpPut(help, taskGroupHeader(title, rows.length)));
          for (const tr of rows) {
            bodyEl.appendChild(
              taskRowEl({
                pill: pill(tr),
                name: tr.row.name,
                meta: [tr.why !== "" ? `Due ${tr.why}` : "", tr.libName].filter((x) => x !== "").join(" · "),
                onOpen: () => {
                  closePanel();
                  onRowOpen(tr.row, { details: true }); // a task open arrives with work to do
                },
                actions: actions(tr),
              })
            );
          }
        };
        // quick actions (report 10): each opens THE SAME dialog the
        // command has on the document, over this list; the list reads
        // again when the step lands. One document at a time.
        const fromList = { unseen: true, onDone: () => reload() };
        const stepActions = (tr: TaskRow, keys: { key: string; primary?: boolean }[]): TaskAction[] => {
          const cmds = lifecycleActionsFor(tr.row, byListId.get(tr.row.listId));
          return keys.flatMap(({ key, primary }) => {
            const cmd = cmds.find((c) => c.key === key);
            return cmd === undefined ? [] : [{ label: cmd.label, primary, onClick: () => runLifecycle(tr.row, cmd, fromList) }];
          });
        };
        // edit-access requests (5G2): decisions about PEOPLE lead —
        // someone is blocked until the owner answers
        if (t.requests.length > 0) {
          // the panel widens while it holds requests (Ellen, 2026-10-28:
          // the reason was only readable inside the Approve dialog)
          panel.classList.add("app-docs-taskspanel-wide");
          bodyEl.appendChild(
            helpName("doc.tasks.requests", el("div", "app-docs-tasksgroup", `Access requests (${t.requests.length})`))
          );
          for (const rt of t.requests) {
            // a request is a small CARD, not a one-line row: the
            // document name in full, who asked and when, the whole
            // reason, then the decision buttons — nothing is read for
            // the first time inside a decision dialog
            const rowEl = el("div", "app-docs-reqcard");
            const seat = rt.req.kind === "reviewer";
            // the words come from the one rule the popup's card uses
            const words = requestWords(rt.req, rt.req.when !== "" ? formatWhen(rt.req.when) : "", rt.libName);
            rowEl.append(
              el("div", "app-docs-reqname", rt.req.name),
              el("div", "app-field-hint", words.meta),
              el("div", "app-docs-reqreason", words.reason)
            );
            const acts = el("div", "app-docs-reqacts");
            rowEl.appendChild(acts);
            if (rt.row !== null) {
              const liveRow = rt.row;
              const openLink = el("button", "app-link", "Open document") as HTMLButtonElement;
              openLink.addEventListener("click", () => {
                closePanel();
                onRowOpen(liveRow, { details: true });
              });
              acts.appendChild(openLink);
            }
            const decided = () => {
              refreshTasksBadge();
              reload();
            };
            if (seat) {
              const note = el("div", "app-field-hint");
              const letIn = el("button", "app-btn app-btn-primary app-docs-taskact", "Let them in") as HTMLButtonElement;
              letIn.addEventListener("click", (e) => {
                e.stopPropagation();
                void letReviewerIn(rt.req, { note: (t2) => (note.textContent = t2), busy: (on) => (letIn.disabled = on) }, decided);
              });
              acts.appendChild(letIn);
              rowEl.appendChild(note);
            } else
            // approve needs the live row (the check-out door) AND a
            // mapped grant column — without one, the hint says which
            if (rt.row !== null && revEditorsInternal !== "") {
              const liveRow = rt.row;
              const app2 = el("button", "app-btn app-btn-primary app-docs-taskact", "Approve…") as HTMLButtonElement;
              app2.addEventListener("click", (e) => {
                e.stopPropagation();
                openApproveFor(rt.req, liveRow, decided);
              });
              acts.appendChild(app2);
            } else {
              rowEl.appendChild(
                el("div", "app-field-hint", rt.row === null ? "Document not found — decline to clear." : GRANT_COLUMN_HINT)
              );
            }
            const dec = el("button", "app-btn app-docs-taskact", "Decline…") as HTMLButtonElement;
            dec.addEventListener("click", (e) => {
              e.stopPropagation();
              openDeclineFor(rt.req, decided);
            });
            acts.appendChild(dec);
            bodyEl.appendChild(rowEl);
          }
        }
        // most actionable first: sign-off, then review work, then
        // your own held documents, then the review cadence
        group("Awaiting your approval", t.toApprove, () => tonePill("◐ Approve", "amber"), (tr) => stepActions(tr, [{ key: "approve", primary: true }, { key: "requestRevision" }]));
        if (t.newTemplate.length > 0 && holdingLib !== null) {
          bodyEl.appendChild(helpName("doc.tasks.accept", taskGroupHeader("On a new template, for you to accept", t.newTemplate.length)));
          for (const d of t.newTemplate) {
            bodyEl.appendChild(
              taskRowEl({
                pill: tonePill("◐ Accept", "amber"),
                name: d.name,
                meta: "Compare the old and the new side by side",
                onOpen: () => {
                  closePanel();
                  void import("./templateReview").then(({ openTemplateReview }) =>
                    openTemplateReview({ ...templateCtx(holdingLib), docs: t.newTemplate, at: t.newTemplate.indexOf(d), onChanged: (x) => { if (x.status === "published") void load(true); }, onClosed: () => refreshTasksBadge() })
                  );
                },
              })
            );
          }
        }
        group("Awaiting your review", t.toReview, () => tonePill("◐ Review", "amber"), (tr) => stepActions(tr, [{ key: "reviewComplete", primary: true }]));
        group("Checked out to you", t.held, () => tonePill("🔒 Checked out", "neutral"), (tr) => [
          { label: "Check in…", primary: true, onClick: () => openCheckIn(tr.row) },
          { label: "Discard", onClick: () => openDiscard(tr.row) },
        ]);
        group(
          "Review due",
          t.review,
          (tr) => (tr.overdue ? tonePill("⚑ Overdue", "red") : tonePill("● Due soon", "amber")),
          (tr) => (canMarkReviewedRow(tr.row, byListId.get(tr.row.listId)) ? [{ label: "Mark reviewed…", primary: true, onClick: () => openMarkReviewedRow(tr.row) }] : []),
          helpId("doc.tasks.due")
        );
        // flagged for review (issue 23): someone asked; the owner (or
        // a controller) answers from the overlay's flag chip
        if (t.flagged.length > 0) {
          bodyEl.appendChild(helpName("doc.tasks.flagged", taskGroupHeader("Flagged for review", t.flagged.length)));
          for (const ft of t.flagged) {
            const liveRow = ft.row;
            bodyEl.appendChild(
              taskRowEl({
                pill: tonePill(`⚑ ${ft.flag.level}`, "amber"),
                name: ft.flag.docName,
                meta: `${ft.flag.flaggerName || ft.flag.flaggerEmail}${ft.flag.comment !== "" ? ` — ${ft.flag.comment.slice(0, 80)}` : ""}`,
                onOpen: () => {
                  closePanel();
                  if (liveRow !== null) onRowOpen(liveRow, { details: true });
                  else openFlagQueueAll();
                },
              })
            );
          }
        }
        // your OWN requests, every state — the outcome reaches you
        // here, not only buried in the document overlay
        if (t.outgoing.length > 0) {
          bodyEl.appendChild(
            helpName("doc.tasks.mine", el("div", "app-docs-tasksgroup", `Your access requests (${t.outgoing.length})`))
          );
          for (const rt of t.outgoing) {
            const req = rt.req;
            const rowEl = el("div", "app-docs-taskrow");
            // the row OPENS the document it is about — a granted row
            // is one click from Start revision (Ben, 2026-08-06)
            if (rt.row !== null) {
              const liveRow = rt.row;
              rowEl.setAttribute("role", "button");
              rowEl.tabIndex = 0;
              const open = () => {
                closePanel();
                onRowOpen(liveRow, { details: true });
              };
              rowEl.addEventListener("click", open);
              rowEl.addEventListener("keydown", (e) => {
                if (e.key === "Enter") open();
              });
            }
            const state =
              req.granted !== undefined
                ? `Granted by ${req.granted.by} — open and Start revision`
                : req.declined !== undefined
                  ? `Declined by ${req.declined.by} — ${req.declined.reason}`
                  : "Waiting on the document owner";
            rowEl.append(
              el("span", "app-docs-taskname", req.name),
              el("span", "app-field-hint", state)
            );
            if (req.granted === undefined) {
              const act = el(
                "button",
                "app-btn app-docs-taskact",
                req.declined !== undefined ? "Dismiss" : "Withdraw"
              ) as HTMLButtonElement;
              act.addEventListener("click", (e) => {
                e.stopPropagation();
                void import("./accessRequests").then(({ removeRequest }) =>
                  removeRequest(req.id).then(() => {
                    refreshTasksBadge();
                    reload();
                  })
                );
              });
              rowEl.appendChild(act);
            } else if (
              rt.row !== null &&
              revEditorsInternal !== "" &&
              !isMine(rt.row)
            ) {
              // unused grant: the grantee's own exit (once revising,
              // Discard check-out is the road out)
              const liveRow = rt.row;
              const act = el("button", "app-btn app-docs-taskact", "End access…") as HTMLButtonElement;
              act.addEventListener("click", (e) => {
                e.stopPropagation();
                closePanel();
                openEndMyAccess(liveRow);
              });
              rowEl.appendChild(act);
            }
            bodyEl.appendChild(rowEl);
          }
          // painted = seen: the grant stops counting on the badge
          // (the entry itself lives on for the whole cycle)
          const unseen = t.outgoing
            .filter((e) => e.req.granted !== undefined && e.req.seen !== true)
            .map((e) => e.req.id);
          if (unseen.length > 0) {
            void import("./accessRequests").then(({ markSeen }) =>
              markSeen(unseen).then(
                () => recountTasksBadge(),
                () => {}
              )
            );
          }
        }
        // standing grants this user presides over — the easy road to
        // revoke, and the answer to "who can edit what right now"
        if (t.grantedByMe.length > 0) {
          bodyEl.appendChild(
            helpName("doc.tasks.granted", el("div", "app-docs-tasksgroup", `Edit access you granted (${t.grantedByMe.length})`))
          );
          for (const rt of t.grantedByMe) {
            const req = rt.req;
            const rowEl = el("div", "app-docs-taskrow");
            if (rt.row !== null) {
              const liveRow = rt.row;
              rowEl.setAttribute("role", "button");
              rowEl.tabIndex = 0;
              const open = () => {
                closePanel();
                onRowOpen(liveRow, { details: true });
              };
              rowEl.addEventListener("click", open);
              rowEl.addEventListener("keydown", (e) => {
                if (e.key === "Enter") open();
              });
            }
            rowEl.append(
              el("span", "app-docs-taskname", req.name),
              el(
                "span",
                "app-field-hint",
                `${req.who.name} · granted ${formatDayMonthYear(req.granted?.when ?? "")}`
              )
            );
            if (rt.row !== null && revEditorsInternal !== "") {
              const liveRow = rt.row;
              const rev = el("button", "app-btn app-docs-taskact", "Revoke…") as HTMLButtonElement;
              rev.addEventListener("click", (e) => {
                e.stopPropagation();
                closePanel();
                // one-person revoke: everyone else's grant survives
                openRevokeAccessRow(liveRow, { email: req.who.email, name: req.who.name });
              });
              rowEl.appendChild(rev);
            }
            bodyEl.appendChild(rowEl);
          }
        }
        // R5 footer: the panel's DOCUMENTS as a register scope — one
        // click from triage to the full list, filter removable as a
        // chip like any other
        const uniq = new Map<string, DocRow>();
        for (const tr of [...t.toApprove, ...t.toReview, ...t.held, ...t.review]) {
          uniq.set(`${tr.row.listId.toLowerCase()}:${tr.row.id}`, tr.row);
        }
        if (uniq.size > 0) {
          const foot = el(
            "button",
            "app-docs-tasksfoot",
            `Show all ${uniq.size} in register`
          ) as HTMLButtonElement;
          foot.addEventListener("click", () => {
            const map = new Map<string, number[]>();
            for (const r of uniq.values()) {
              const k = r.listId.toLowerCase();
              map.set(k, [...(map.get(k) ?? []), r.id]);
            }
            // task documents are mid-workflow by nature — the status
            // filter (the approved default included) steps aside
            // "show ALL my tasks" means all of them: any standing
            // query, column filter, folder pick or date window would
            // intersect tasks away (Ben, 2026-08-08)
            clearNarrowing();
            taskFilter = map;
            taskFilterN = uniq.size;
            closePanel();
            paintChips();
            paintTreeSelection();
            void load(true);
          });
          bodyEl.appendChild(helpName("doc.tasks.show", foot));
        }
        bodyEl.scrollTop = at;
      };
      tasksPanelReload = reload;
      // what is already known, at once; what has changed since, behind it
      if (tasksHeld !== null) paint(tasksHeld);
      reload();
    });
    // toggles that used to be toolbar checkboxes ride the register
    // kebab from V3 — state only here
    /**
     * "Show only Approved" — ON by default (Ben, 2026-08-03). A
     * controlled-document register is asked for the approved copy;
     * everything else is noise until someone says otherwise. Stored as
     * its inverse so links and saved views written before this keep
     * meaning what they meant.
     */
    // "Show only approved" is a kebab toggle again (Ben, 2026-10-19,
    // issue 22), ticked by default for everyone: ticked = the register
    // assumes approved only, with no status chip and no status pills;
    // unticked = the status filter is back. A view or link carries it
    // as `nonCurrent`, as the old flag did; a view with its own status
    // filter opens unticked.
    let onlyApproved =
      !(bootView?.nonCurrent ?? false) &&
      statusInternal !== "" &&
      !(bootView?.filters ?? []).some((f) => f.col === statusInternal);
    let modifiedDays = bootView?.modifiedDays ?? 0;
    /** A custom Modified range (2026-10-26 report 5): ISO dates, local
     *  day bounds; set, it replaces the preset days. */
    let modifiedFrom = bootView?.modifiedFrom ?? "";
    let modifiedTo = bootView?.modifiedTo ?? "";
    /** R5 footer filter: the task panel's documents shown AS a register
     *  scope (listId → item ids, CAML idIn). "Show only Approved" is
     *  suspended while it holds — task documents are mid-workflow by
     *  nature — and restored when the chip clears. */
    let taskFilter: Map<string, number[]> | null = null;
    let taskFilterN = 0;
    /** What the id scope is, when it is not the task list ("Linked to:
     *  X", issue 3); "" = the Document tasks chip. */
    let scopeLabel = "";
    // declared HERE, not in the data-flow section: the register's empty
    // state reads it during the initial mount, and a later `let` would be
    // a temporal-dead-zone crash that kills the whole screen
    let query = bootView?.query ?? "";
    // the Modified window by the rule the board's doc cards share
    // (viewFeed.ts, tranche 6)
    const modifiedIso = (): string | undefined => modifiedBounds({ modifiedDays, modifiedFrom, modifiedTo }, Date.now()).afterIso;
    const modifiedBeforeIso = (): string | undefined => modifiedBounds({ modifiedDays, modifiedFrom, modifiedTo }, Date.now()).beforeIso;

    // secondary actions (share the current filter as a player link,
    // export the register) live behind one kebab — the app's convention
    const topKebab = el("button", "app-kebab app-docs-topkebab", "⋮") as HTMLButtonElement;
    topKebab.title = "More actions";
    // A6 (feedback round 1): three testers never found "Match contents"
    // in the scope menu — it is a labelled toggle beside the box too
    const depthToggle = el("label", "app-docs-check app-docs-depthtoggle") as HTMLLabelElement;
    const depthBox = el("input", "") as HTMLInputElement;
    depthBox.type = "checkbox";
    depthBox.checked = searchContents;
    depthBox.disabled = favMode;
    depthToggle.append(depthBox, document.createTextNode(" Match contents & every field"));
    depthToggle.title = "Off, search matches document names and titles. On, it also matches what the index reads inside each document — more results, never fewer.";
    depthBox.addEventListener("change", () => {
      searchContents = depthBox.checked;
      void load(true);
    });
    top.append(
      searchWrap,
      helpName("doc.register.depth", depthToggle),
      helpName("doc.register.template", templateBtn),
      helpName("doc.register.ingest", ingestBtn),
      helpName("doc.register.tasks", actionNeeded)
    );
    if (favMode) {
      actionNeeded.style.display = "none";
    }
    // the toolbar rides the REGISTER pane, not the whole screen (Ben,
    // 2026-08-01): appended into `main` below, above the title row

    const bodyRow = el("div", "app-docs-body");
    wrap.appendChild(bodyRow);

    // ---- left nav ------------------------------------------------------
    const nav = el("nav", "app-docs-nav");
    // the pane's width is the person's (issue 17): dragged by its edge,
    // remembered; a deep hierarchy no longer ellipses at 276px
    if (uiState.navWidth > 0) nav.style.width = `${uiState.navWidth}px`;
    const navGrip = el("div", "app-docs-navgrip");
    navGrip.title = "Drag to resize the panel";
    navGrip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = nav.getBoundingClientRect().width;
      let w = startW;
      const move = (ev: PointerEvent) => {
        w = Math.max(220, Math.min(640, startW + (ev.clientX - startX)));
        nav.style.width = `${w}px`;
      };
      const up = () => {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        persistUi({ navWidth: Math.round(w) });
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
    });
    nav.appendChild(navGrip);
    bodyRow.appendChild(nav);
    // B5 (feedback round 1): the panel hides and comes back, remembered
    // per person — a slim rail stands in for it while hidden
    let navHidden = uiState.navHidden;
    const navRail = el("button", "app-docs-navrail") as HTMLButtonElement;
    navRail.type = "button";
    navRail.append(el("span", "app-docs-navrail-glyph", "»"), el("span", "app-docs-navrail-cap", "Libraries & folders"));
    navRail.title = "Show the libraries and folders panel";
    bodyRow.appendChild(navRail);
    const navHideBtn = el("button", "app-link app-docs-navhide", "« Hide panel") as HTMLButtonElement;
    navHideBtn.type = "button";
    navHideBtn.title = "Hide the libraries and folders panel";
    nav.appendChild(navHideBtn);
    const paintNav = () => {
      nav.style.display = navHidden ? "none" : "";
      navRail.style.display = navHidden ? "" : "none";
    };
    navHideBtn.addEventListener("click", () => {
      navHidden = true;
      paintNav();
      persistUi({ navHidden });
    });
    navRail.addEventListener("click", () => {
      navHidden = false;
      paintNav();
      persistUi({ navHidden });
    });
    paintNav();

    /** Re-mount in place with a stashed boot state (both modes — the
     *  embedded pattern; the hash stays put). */
    const remount = () => {
      dead = true;
      for (const f of innerCleanups) f();
      innerCleanups.length = 0;
      wrap.remove();
      mountDocs(parent, "", opts);
    };

    /** Into Favourites the columns and the sort ride along (filters are
     *  hidden there, so none is applied unseen); out of it the view that
     *  was on screen before comes back. */
    const favCarry = (entering: boolean) => {
      pendingLibs = selectedIds;
      pendingSort = { ...sort };
      pendingDefaultCols = defaultColsOnPurpose;
      if (entering) {
        viewBeforeFav = { ...currentView(), listId: "", libs: [] };
        pendingView = { ...emptyDocView(), columns: chosenColumns };
      } else {
        pendingView = viewBeforeFav ?? { ...emptyDocView(), columns: chosenColumns };
        viewBeforeFav = null;
      }
    };

    const navCard = (label: string): { card: HTMLElement; head: HTMLElement } => {
      const card = el("section", "app-docs-navcard");
      const head = el("div", "app-docs-navhead");
      head.appendChild(el("span", "app-docs-navheadlabel", label));
      card.appendChild(head);
      nav.appendChild(card);
      return { card, head };
    };

    // ---- FAVOURITES (Ben, 2026-08-08) ----------------------------------
    // The star has been settable since Vault V1 with nowhere to go — the
    // entry point was cut in the flat-2.0 pass and the favMode machinery
    // left waiting for a home. This is it: one row above the libraries,
    // a scope of its own (filled accent = a location, the app's rule 1).
    const favNav = el(
      "button",
      `app-docs-favnav${favMode ? " app-docs-favnav-on" : ""}`
    ) as HTMLButtonElement;
    const favNavCount = el("span", "app-docs-favnavcount", "");
    favNav.append(
      el("span", "app-docs-favnavstar", favMode ? "★" : "☆"),
      el("span", "app-docs-favnavlabel", "Favourites"),
      favNavCount
    );
    favNav.title = favMode ? "Back to the libraries" : "The documents you have starred, across every library";
    favNav.setAttribute("aria-pressed", String(favMode));
    favNav.addEventListener("click", () => {
      // a second click leaves favourites (feedback round 1, A7 — three
      // testers expected the button to toggle)
      pendingFav = !favMode;
      favCarry(!favMode);
      remount();
    });
    if (whoId !== "") nav.appendChild(helpName("doc.register.favourites", favNav));

    // ---- LIBRARIES card (Vault V1) -------------------------------------
    // Checkbox = include toggle (minimum one stays ticked); the name and
    // the hover/focus "Only" affordance solo-select (finding 3). One
    // ticked library keeps the fast browse path; two or more ride search.
    /** What is on screen, carried across a remount: the columns, the
     *  filters, the search and the sort (reports 4 and 26 — a library
     *  change used to drop all four). */
    const carryView = (ids: string[]) => {
      pendingLibs = ids;
      pendingView = { ...currentView(), listId: "", libs: [] };
      pendingSort = { ...sort };
      pendingDefaultCols = defaultColsOnPurpose;
    };
    const switchTo = (ids: string[]) => {
      persistUi({ libraries: ids });
      carryView(ids);
      remount();
    };
    const libCard = navCard("Libraries");
    helpName("doc.register.libraries", libCard.card);
    // the card folds to one line, remembered for the person (report 9,
    // 2026-11-27): on a laptop it took room from the browse tree
    let libsFolded = uiState.libsFolded;
    const libLabel = libCard.head.querySelector(".app-docs-navheadlabel") as HTMLElement;
    const libFold = el("button", "app-docs-navfold") as HTMLButtonElement;
    libFold.type = "button";
    libCard.head.replaceChild(libFold, libLabel);
    const paintLibFold = () => {
      const ticked = favMode ? [] : libraries.filter((l) => isSelected(l.listId));
      libFold.textContent = `${libsFolded ? "▸" : "▾"} ${libsFolded ? `Libraries · ${ticked.length} of ${libraries.length}` : "Libraries"}`;
      libFold.setAttribute("aria-expanded", String(!libsFolded));
      libFold.title = libsFolded ? `Show the libraries. Ticked: ${ticked.map((l) => l.config.title || l.name).join(", ") || "none"}` : "Fold the libraries to one line";
      libCard.card.classList.toggle("app-docs-navcard-folded", libsFolded);
    };
    libFold.addEventListener("click", () => {
      libsFolded = !libsFolded;
      persistUi({ libsFolded });
      paintLibFold();
    });
    const selectAll = el(
      "button",
      "app-linklike app-docs-navheadaction",
      "Select all"
    ) as HTMLButtonElement;
    selectAll.title = "Include every library";
    selectAll.disabled = allSelected && !favMode;
    selectAll.addEventListener("click", () => switchTo(allListIds));
    libCard.head.appendChild(selectAll);
    for (const lib of libraries) {
      const on = !favMode && isSelected(lib.listId);
      const row = el("div", `app-docs-librow2${on ? " app-docs-librow2-on" : ""}`);
      if (lib.libType === "template") {
        // hidden until the admin answer lands — an admin's row appears,
        // everyone else never sees it (and it follows a moved answer)
        row.style.display = "none";
        whenStanding(() => {
          row.style.display = docAdmin() ? "" : "none";
        });
      }
      const box = el("input", "app-docs-libcheck") as HTMLInputElement;
      box.type = "checkbox";
      box.checked = on;
      box.setAttribute("aria-label", `Include ${lib.config.title || lib.name}`);
      box.addEventListener("change", () => {
        const next = box.checked
          ? [...selectedIds.filter((id) => id.toLowerCase() !== lib.listId.toLowerCase()), lib.listId]
          : selectedIds.filter((id) => id.toLowerCase() !== lib.listId.toLowerCase());
        if (next.length === 0) {
          box.checked = true; // the last library cannot be unticked
          return;
        }
        switchTo(next);
      });
      const name = el(
        "button",
        "app-docs-libname2",
        lib.config.title || lib.name
      ) as HTMLButtonElement;
      name.title = "Show only this library";
      name.addEventListener("click", () => switchTo([lib.listId]));
      const only = el("button", "app-docs-only", "Only") as HTMLButtonElement;
      only.setAttribute("aria-label", `Only ${lib.config.title || lib.name}`);
      only.addEventListener("click", () => switchTo([lib.listId]));
      row.append(box, name, only);
      libCard.card.appendChild(row);
    }
    paintLibFold();
    // (the ★ Favourites row and the libType subtitles were cut — Ben,
    // 2026-08-02; favourite toggles remain in the kebab and overlay, and
    // the favMode machinery stays for a future entry point)


    // saved views moved OUT of this pane (Ben, 2026-08-01) — they live
    // in the register kebab now; the nav is libraries + browse-by only
    if (whoId !== "") {
      void docPrefs(whoId).then((p) => {
        if (dead) return;
        favs = p.favorites;
        savedViews = p.views;
        favNavCount.textContent = favs.length > 0 ? String(favs.length) : "";
        if (favMode) void load(true); // favourites arrived — paint them
      });
    }
    // ---- taxonomy filters + the group-by tree (Phase 3a) ---------------
    // Filtering keys on the auto-created owstaxId<Column> property with
    // term GUIDs (verified 2026-07-28: no admin mapping needed on the dev
    // tenant). A GUID matches only its exact term, so picking a node ORs
    // the node with its whole subtree — the walk yields it anyway. The
    // organisation filter of Phase 2 is now one entry in a general list:
    // any taxonomy column with a known term set can filter, and any of
    // them can drive the tree.
    const orgCols = new Set<string>();
    for (const lib of libraries) {
      for (const c of lib.config.columns) if (c.role === "orgUnit") orgCols.add(c.internal);
    }
    const orgProps = [...orgCols].map(taxonomySearchProperty);

    /** Taxonomy columns beyond the organisation — from the DICTIONARY
     *  (Part II S2: the manager's cells decide what is offered), the
     *  per-library union only when a site has no dictionary yet. */
    const taxCols = new Map<string, { label: string; setId: string }>();
    if (siteDict.columns.length > 0) {
      for (const c of siteDict.columns) {
        if (!columnOffered(c) || c.termSetId === "" || c.role === "orgUnit") continue;
        taxCols.set(c.internal, { label: c.label || c.internal, setId: c.termSetId });
      }
    } else {
      for (const lib of libraries) {
        for (const c of lib.config.columns) {
          if (!c.available || c.termSetId === "" || c.role === "orgUnit") continue;
          if (!taxCols.has(c.internal)) {
            taxCols.set(c.internal, { label: c.label || c.internal, setId: c.termSetId });
          }
        }
      }
    }
    /** Date columns the site left filterable — the from/to rows in the
     *  Filters pane (Ben, 2026-08-03). */
    const dateCols = (): { internal: string; label: string }[] =>
      siteDict.columns
        .filter((c) => columnOffered(c) && c.filterable && isDateColumn(c))
        .map((c) => ({ internal: c.internal, label: c.label !== "" ? c.label : c.internal }));

    /** col "" = the organisation (its own slot in links). */
    const colLabel = (col: string): string =>
      col === "" ? "Organisation" : (taxCols.get(col)?.label ?? dictBy.get(col)?.label ?? col);
    const setFor = (col: string): string =>
      col === "" ? app.orgSetId : (taxCols.get(col)?.setId ?? "");
    const propsFor = (col: string): string[] =>
      col === "" ? orgProps : [taxonomySearchProperty(col)];

    interface ActiveFilter {
      col: string;
      node: TermNode;
      ids: string[];
      /** Lowercased subtree labels — the REST-path label match. */
      labels: Set<string>;
      /** F2: a DEFAULT filter unions several branches — every root id,
       *  so the tree highlights all of them (absent = [node.id]). */
      roots?: string[];
      /** B1 (feedback round 1): the terms PICKED on this column — several
       *  at once, OR'd; `node` is the first, kept for the tree and for
       *  callers that read one. */
      nodes: TermNode[];
      /** Which of `nodes` are picked as THEMSELVES ALONE — the term and
       *  no deeper (issue review 2026-12-02, issue 6). Every other pick
       *  is the term and everything under it. */
      only: Set<string>;
    }
    let filters: ActiveFilter[] = [];
    const filterFor = (col: string): ActiveFilter | null =>
      filters.find((f) => f.col === col) ?? null;

    /** From/to bounds per date column (Ben, 2026-08-03). Either end may
     *  be blank; an entry with both blank is dropped rather than kept as
     *  a filter that filters nothing. */
    interface DateFilter {
      col: string;
      from: string;
      to: string;
    }
    let dateFilters: DateFilter[] = (bootView?.dates ?? []).map((d) => ({ ...d }));
    // B6 (feedback round 1): "the documents Sam owns" and "has linked
    // documents / has tags" — server-side, so paging and counts hold
    let personFilters: { col: string; text: string }[] = (bootView?.people ?? []).map((p) => ({ ...p }));
    // a saved view from before issue 33 may still carry "has tags"
    let presentCols: string[] = [...(bootView?.present ?? [])].filter((c) => dictBy.get(c)?.role !== "tags");
    /** Everything that narrows the register, off: the ONE list of them.
     *  "Clear all filters" and "Show all in register" each had their own,
     *  and left the ones added since on (2026-12-31). */
    const clearNarrowing = () => {
      query = "";
      search.value = "";
      filters = [];
      dateFilters = [];
      personFilters = [];
      presentCols = [];
      modifiedDays = 0;
      modifiedFrom = "";
      modifiedTo = "";
      taskFilter = null;
      taskFilterN = 0;
      scopeLabel = "";
    };
    const narrowed = (): boolean =>
      query.trim() !== "" ||
      filters.length > 0 ||
      dateFilters.length > 0 ||
      personFilters.length > 0 ||
      presentCols.length > 0 ||
      modifiedDays > 0 ||
      modifiedFrom !== "" ||
      modifiedTo !== "" ||
      taskFilter !== null;
    const setPersonFilter = (col: string, text: string) => {
      personFilters = personFilters.filter((p) => p.col !== col);
      if (text.trim() !== "") personFilters.push({ col, text: text.trim() });
      paintChips();
      void load(true);
    };
    const togglePresent = (col: string) => {
      presentCols = presentCols.includes(col) ? presentCols.filter((c) => c !== col) : [...presentCols, col];
      paintChips();
      void load(true);
    };
    /** The templates there are now, read when somebody filters by them;
     *  null = not read, or not readable. */
    let templatesNow: { uid: string; version: string }[] | null = null;
    const readTemplatesNow = async (): Promise<void> => {
      if (templatesNow !== null) return;
      const { readTemplates } = await import("./templateScreen");
      templatesNow = await readTemplates(app.siteUrl, libraries).then((l) => l.map((t) => ({ uid: t.ref.uid, version: t.ref.version })), () => null);
    };
    const pickTemplateState = (key: string) => {
      const on = presentCols.includes(key);
      presentCols = presentCols.filter((c) => templateAskWords(c) === "");
      if (!on) presentCols.push(key);
      paintChips();
      void (on ? Promise.resolve() : readTemplatesNow()).then(() => load(true));
    };
    /** The template filter as a library takes it. */
    const templateQuery = (carried: ReadonlySet<string>): RenderQueryOpts["template"] => {
      const state = templateAskOf(presentCols);
      const id = internalForRole("templateId");
      const version = internalForRole("templateVersion");
      return state === null || !carried.has(id) || !carried.has(version) ? undefined : { state, id, version, now: templatesNow ?? [] };
    };
    // B4: the saved view this register was opened as ("" = none)
    let activeViewName = bootView?.name ?? "";
    /** Whose the open view is: a site's name, "" for a company view,
     *  null for the person's own (or none). Asked of the screen that
     *  opened it — the views menu, or Settings — never guessed. */
    let activeShared: string | null = null;
    if (activeViewName !== "") {
      const asked = takeSharedOpen(activeViewName);
      activeShared = asked !== null ? asked : keptShared !== null && keptShared.name === activeViewName ? keptShared.site : null;
    }
    const setActive = (name: string, site: string | null) => {
      activeViewName = name;
      activeShared = name === "" ? null : site;
      keptShared = activeShared === null ? null : { name, site: activeShared };
    };
    setActive(activeViewName, activeShared);
    const dateFor = (col: string): DateFilter | null =>
      dateFilters.find((d) => d.col === col) ?? null;
    const setDateFilter = (col: string, from: string, to: string) => {
      dateFilters = dateFilters.filter((d) => d.col !== col);
      if (from !== "" || to !== "") dateFilters.push({ col, from, to });
      paintChips();
      void load(true);
    };

    const subtreeIn = (nodes: TermNode[], node: TermNode): TermNode[] =>
      nodes.filter(
        (n) =>
          n.id === node.id ||
          (n.labels.length > node.labels.length &&
            node.labels.every((l, i) => n.labels[i] === l))
      );
    /** One column's filter from the terms picked on it: every pick's
     *  subtree, ids and labels unioned (OR within the column). A pick in
     *  `only` is the term itself — its id and its name, nothing under. */
    const filterFromPicks = (col: string, picked: TermNode[], nodes: TermNode[], only: ReadonlySet<string> = new Set()): ActiveFilter => {
      const ids = new Set<string>();
      const labels = new Set<string>();
      for (const pick of picked) {
        if (only.has(pick.id)) {
          ids.add(pick.id);
          labels.add(pick.labels[pick.labels.length - 1].toLowerCase());
          continue;
        }
        const subtree = subtreeIn(nodes, pick);
        for (const n of subtree) ids.add(n.id);
        ids.add(pick.id);
        // the picked node itself even when the walk missed it
        for (const n of [pick, ...subtree]) labels.add(n.labels[n.labels.length - 1].toLowerCase());
      }
      return { col, node: picked[0], nodes: picked, ids: [...ids], labels, roots: picked.map((n) => n.id), only: new Set(picked.filter((n) => only.has(n.id)).map((n) => n.id)) };
    };
    /** Replace one column's picks ([] clears it), repaint, reload. */
    const setPicks = (col: string, picked: TermNode[], only: ReadonlySet<string>, nodes: TermNode[]) => {
      filters = filters.filter((f) => f.col !== col);
      if (picked.length > 0) filters.push(filterFromPicks(col, picked, nodes, only));
      paintTreeSelection();
      paintChips();
      void load(true);
    };
    /** Set/replace (node) or clear (null) the filter on one column. */
    const applyFilter = (col: string, node: TermNode | null, nodes: TermNode[]) => setPicks(col, node !== null ? [node] : [], new Set(), nodes);
    /** B1: add a term to the column's filter, or take it off again —
     *  the PILLS' rule: each pick stands for itself and its branch. A
     *  term held as an "only" pick becomes the whole branch. */
    const toggleFilter = (col: string, node: TermNode, nodes: TermNode[]) => {
      const cur = filterFor(col);
      const wasOn = cur !== null && cur.nodes.some((n) => n.id === node.id && !cur.only.has(n.id));
      const kept = (cur?.nodes ?? []).filter((n) => n.id !== node.id);
      const only = new Set([...(cur?.only ?? [])].filter((id) => id !== node.id));
      setPicks(col, wasOn ? kept : [...kept, node], only, nodes);
    };
    /** Take one pick off a column (the pill of an "only" pick). */
    const dropPick = (col: string, id: string, nodes: TermNode[]) => {
      const cur = filterFor(col);
      if (cur === null) return;
      setPicks(col, cur.nodes.filter((n) => n.id !== id), new Set([...cur.only].filter((x) => x !== id)), nodes);
    };
    /** The TREE's rule (issue review 2026-12-02, issue 6): a click on a
     *  term's box fills or clears its branch, a click on its "only" row
     *  flips the term's own tick; the picks are then the fewest that say
     *  it (filterModel.picksOf). */
    const tickFilter = (col: string, node: TermNode, onlyRow: boolean, nodes: TermNode[]) => {
      const cur = filterFor(col);
      const picks = (cur?.nodes ?? []).map((n) => ({ id: n.id, only: cur!.only.has(n.id) }));
      const next = picksOf(nodes, toggleTick(nodes, ticksOf(nodes, picks), node.id, onlyRow));
      const byId = new Map<string, TermNode>();
      for (const n of cur?.nodes ?? []) byId.set(n.id, n);
      for (const n of nodes) byId.set(n.id, n);
      const picked = next.map((p) => byId.get(p.id)).filter((n): n is TermNode => n !== undefined);
      setPicks(col, picked, new Set(next.filter((p) => p.only).map((p) => p.id)), nodes);
    };

    /** F2: the viewer's mapped org branches — the configured per-site
     *  term-id mapping first, the site NAME match (F1) as fallback.
     *  Resolved against the walked nodes so a stale id simply drops. */
    const viewerBranchRoots = async (nodes: TermNode[]): Promise<TermNode[]> => {
      const viewer = currentViewer();
      if (!viewer) return [];
      const me = await viewerPerson(viewer.objectId).catch(() => null);
      const siteKeyL = (me?.site ?? "").trim().toLowerCase();
      if (siteKeyL === "") return [];
      // the site's own org term — the RENAME-PROOF mapping key (the
      // sync renames in place, so the id outlives any label), and the
      // branch that leads the pane
      const siteTerm =
        nodes.find((n) => n.labels[n.labels.length - 1].toLowerCase() === siteKeyL) ?? null;
      const mapped =
        (siteTerm !== null
          ? app.defaultOrgFilter[siteTerm.id.toLowerCase()]
          : undefined) ??
        // older entries are keyed by the site's name, or one it had
        (await places()).siteNames(me?.site ?? "").map((n) => app.defaultOrgFilter[n.trim().toLowerCase()]).find((x) => x !== undefined) ??
        [];
      if (mapped.length > 0) {
        // the user's own site first (Ben, 2026-08-14) — ticked or not
        // (2026-11-18) — the mapped branches after
        const roots = defaultBranchRoots(nodes, siteTerm, mapped);
        if (roots.length > 0) return roots;
      }
      const single = await viewerNode();
      return single !== null ? [single] : [];
    };

    /** Apply the DEFAULT filter: one org filter whose subtree is the
     *  UNION of the mapped branches — one entry, so the branches OR
     *  (several entries on one column would AND to nothing). */
    const applyDefaultFilter = (roots: TermNode[], nodes: TermNode[]) => {
      if (roots.length === 0) return;
      filters = filters.filter((f) => f.col !== "");
      const ids: string[] = [];
      const labels = new Set<string>();
      for (const r of roots) {
        const subtree = subtreeIn(nodes, r);
        ids.push(...subtree.map((n) => n.id));
        for (const n of [r, ...subtree]) labels.add(n.labels[n.labels.length - 1].toLowerCase());
      }
      filters.push({ col: "", node: roots[0], nodes: roots, ids, labels, roots: roots.map((r) => r.id), only: new Set() });
      paintTreeSelection();
      paintChips();
      void load(true);
    };

    // ---- the tree ------------------------------------------------------
    // the tree is FIXED to the organisation hierarchy (Ben, 2026-08-02:
    // with the Filters popover covering every column, a configurable
    // group-by was redundant) — saved views' groupBy is ignored
    const groupBy = "";
    let treeNodes: TermNode[] = [];
    /** The opening list waits for the filters it opens with (2026-12-29:
     *  the site's own branch arrived a moment after the list was asked
     *  for, so every opening read the list twice). */
    let orgFilterSettled = (): void => {};
    const openingFilters: Promise<unknown>[] = [new Promise<void>((done) => (orgFilterSettled = done))];
    const treeButtons = new Map<string, HTMLElement>();
    let allBtn: HTMLButtonElement | null = null;
    let collapsed = new Set<string>();
    /** F2: other sites' branches sit behind a toggle — session-scoped,
     *  the default view returns on the next open. */
    let showOtherSites = false;

    const paintTreeSelection = () => {
      const active = filterFor(groupBy);
      allBtn?.classList.toggle("app-docs-navterm-on", active === null);
      const activeIds = new Set(active?.roots ?? (active ? [active.node.id] : []));
      for (const [id, btn] of treeButtons) {
        btn.classList.toggle("app-docs-navterm-on", activeIds.has(id));
      }
    };

    // Folder counts REMOVED (Ben, 2026-08-08, UI design review): the
    // numbers cost one id-and-org query per library in scope after
    // EVERY register reload — bandwidth spent exactly when the rows are
    // loading — and same-named departments merged their counts (the
    // grouped RLDAS placeholder-TermID limitation). The tree is pure
    // navigation now; the register itself says what a folder holds.

    /** Deepest term whose label path matches the viewer's own site /
     *  department / area (offset 1 tolerates a company-rooted set). */
    const viewerNode = async (): Promise<TermNode | null> => {
      const viewer = currentViewer();
      if (!viewer) return null;
      const me = await viewerPerson(viewer.objectId).catch(() => null);
      if (!me) return null;
      // SITE level only (Ben, 2026-08-14): the default filter is the
      // site's whole subtree — departments come along as children,
      // and the earlier deepest-corner default over-narrowed
      const want = [me.site].map((s) => (s ?? "").trim().toLowerCase()).filter((s) => s !== "");
      if (want.length === 0) return null;
      let best: TermNode | null = null;
      for (const n of treeNodes) {
        for (const offset of [0, 1]) {
          const labels = n.labels.slice(offset).map((l) => l.toLowerCase());
          if (labels.length === 0 || labels.length > want.length) continue;
          if (labels.every((l, i) => l === want[i])) {
            if (!best || n.labels.length > best.labels.length) best = n;
          }
        }
      }
      return best;
    };

    // the browse-by card fills the pane to the bottom (Ben, 2026-08-01:
    // full-height left column per the Vault design), its tree scrolling.
    // In favourites mode it is HIDDEN rather than inert: favourites are
    // local rows carrying no field values, so a folder click would look
    // like a filter and do nothing.
    const treeCard = helpName("doc.register.folders", el("section", "app-docs-navcard app-docs-navcard-fill"));
    if (favMode) treeCard.style.display = "none";
    const treeHead = el("div", "app-docs-navhead");
    treeHead.appendChild(el("span", "app-docs-navheadlabel", "Folders"));
    treeCard.appendChild(treeHead);

    /** Persisted collapse state per term set (Vault V1). */
    const persistCollapse = (setId: string) => {
      persistUi({ collapsed: { ...uiState.collapsed, [setId]: [...collapsed] } });
    };
    const treeBox = el("div", "app-docs-navorgbox");

    /** The organisation's own order (Settings → Organisation: company,
     *  site order, the departments and areas as dragged), as a sibling
     *  comparator over term nodes — by binding first, then by label
     *  path; unranked terms trail, alphabetical (issue 12). */
    let orgRankCache: Promise<Map<string, number>> | null = null;
    const orgTermCompare = async (): Promise<(a: TermNode, b: TermNode) => number> => {
      orgRankCache ??= (async () => {
        const rank = new Map<string, number>();
        try {
          const { orgJson, siteCompanies } = await import("../store/config");
          const tree = parseOrgTree(await orgJson());
          const siteCo = app.orgSetCompanyLevel ? await siteCompanies() : {};
          const paths = app.orgSetCompanyLevel ? orgTreePathsWithCompany(tree, siteCo) : orgTreePaths(tree);
          const bindings = app.termBindings[app.orgSetId] ?? {};
          paths.forEach((p, i) => {
            const key = pathKey(p);
            rank.set(`k:${key}`, i);
            const id = bindings[key];
            if (id) rank.set(`id:${id.toLowerCase()}`, i);
          });
        } catch {
          /* no order known: the store's order stands */
        }
        return rank;
      })();
      const rank = await orgRankCache;
      const of = (n: TermNode) => rank.get(`id:${n.id.toLowerCase()}`) ?? rank.get(`k:${pathKey(n.labels)}`) ?? Number.MAX_SAFE_INTEGER;
      return (a, b) => of(a) - of(b) || a.labels[a.labels.length - 1].localeCompare(b.labels[b.labels.length - 1]);
    };

    let treePaintSeq = 0;
    const paintTree = () => {
      clear(treeBox);
      treeButtons.clear();
      allBtn = null;
      const setId = setFor(groupBy);
      if (setId === "") {
        treeBox.appendChild(el("div", "app-field-hint", "No term set for this column."));
        return;
      }
      collapsed = new Set(uiState.collapsed[setId] ?? []);
      treeBox.appendChild(el("div", "app-field-hint", "Loading…"));
      // the pane paints LEVEL BY LEVEL while a first walk is still
      // running (2026-10-26 report 1: production's organisation set
      // holds 119 other sites) — the viewer's own branch is walked
      // first, so it is whole from its first paint; a later paint
      // always wins over an earlier one still awaiting its order
      const paintSeq = ++treePaintSeq;
      let renderSeq = 0;
      let firstLabelL = "";
      const render = async (walk: TermWalk, final: boolean) => {
        const mine = ++renderSeq;
        if (dead || setFor(groupBy) !== setId || paintSeq !== treePaintSeq) return;
        const { error } = walk;
        // the organisation pane follows the app's order (issue 12)
        const nodes = groupBy === "" ? termTreeOrder(walk.nodes, await orgTermCompare()) : walk.nodes;
        if (dead || setFor(groupBy) !== setId || paintSeq !== treePaintSeq || mine !== renderSeq) return;
        if (!final && nodes.length === 0) return;
        // the viewer's own branch is complete once its root is present
        // (the walk finishes that subtree before handing a level over)
        const ownBranchReady =
          final || (firstLabelL !== "" && nodes.some((n) => n.labels[n.labels.length - 1].toLowerCase() === firstLabelL));
        clear(treeBox);
        if (error !== "" || nodes.length === 0) {
          treeBox.appendChild(el("div", "app-field-hint", "No terms yet."));
          return;
        }
        if (!final) treeBox.appendChild(el("div", "app-field-hint app-docs-treeloading", "Loading the rest of the organisation…"));
        else if (walk.truncated || (walk.failed ?? 0) > 0) treeBox.appendChild(el("div", "app-field-hint", "Deepest levels not loaded — the term store was slow; reopen Documents in a minute."));
        treeNodes = nodes;
        // F2 (Ben, 2026-08-14): the pane shows the viewer's mapped
        // branches (their site + configured functional branches) plus
        // the path down to them; everything else waits behind the
        // "Show other sites" row. No mapping/site = the full tree.
        const myRoots = groupBy === "" ? await viewerBranchRoots(nodes) : [];
        // a newer paint has begun: two went on, and the tree stood twice
        if (dead || setFor(groupBy) !== setId || paintSeq !== treePaintSeq || mine !== renderSeq) return;
        const isPrefix = (a: string[], b: string[]) =>
          a.length <= b.length && a.every((l, i) => l.toLowerCase() === b[i].toLowerCase());
        const inScope = (n: TermNode): boolean =>
          myRoots.length === 0 ||
          showOtherSites ||
          myRoots.some((r) => isPrefix(n.labels, r.labels) || isPrefix(r.labels, n.labels));
        // my-site-first ordering (Ben, 2026-08-14): each branch renders
        // contiguously, the viewer's own site leading; unrelated
        // branches (Show other sites) trail. Stable within a branch,
        // so the walk's depth-first order keeps the hierarchy readable.
        const branchRank = (n: TermNode): number => {
          for (let i = 0; i < myRoots.length; i++) {
            const r = myRoots[i];
            if (isPrefix(n.labels, r.labels) || isPrefix(r.labels, n.labels)) return i;
          }
          return myRoots.length;
        };
        const ordered =
          myRoots.length === 0
            ? nodes
            : nodes
                .map((n, i) => ({ n, i }))
                .sort((a, b) => branchRank(a.n) - branchRank(b.n) || a.i - b.i)
                .map((x) => x.n);
        const disabled = groupBy === "" && orgProps.length === 0;
        const SEP = "\u0000";
        const key = (labels: string[]) => labels.join(SEP);
        const hasChildren = new Set<string>();
        for (const n of nodes) {
          if (n.labels.length > 1) hasChildren.add(key(n.labels.slice(0, -1)));
        }
        // the misclick recovery row: one click back to the unfiltered
        // register (the Vault's "All folders" anatomy)
        const allRow = el("div", "app-docs-treerow");
        allRow.appendChild(el("span", "app-docs-caret app-docs-caret-none", ""));
        allBtn = el("button", "app-docs-navterm", "All (no filter)") as HTMLButtonElement;
        allBtn.title = `Clear the ${colLabel(groupBy)} filter`;
        if (!(groupBy === "" && orgProps.length === 0)) {
          allBtn.addEventListener("click", () => applyFilter(groupBy, null, []));
        }
        allRow.appendChild(allBtn);
        treeBox.appendChild(allRow);
        const rows = new Map<string, HTMLElement>();
        const paintCollapse = () => {
          for (const n of nodes) {
            const row = rows.get(n.id);
            if (!row) continue;
            let hidden = false;
            for (let d = 1; d < n.labels.length && !hidden; d++) {
              if (collapsed.has(key(n.labels.slice(0, d)))) hidden = true;
            }
            row.style.display = hidden ? "none" : "";
          }
        };
        for (const n of ordered) {
          if (!inScope(n)) continue;
          const row = el("div", "app-docs-treerow");
          row.style.paddingLeft = `${(n.labels.length - 1) * 14}px`;
          const k = key(n.labels);
          if (hasChildren.has(k)) {
            const caret = el("button", "app-docs-caret", collapsed.has(k) ? "▸" : "▾") as HTMLButtonElement;
            caret.setAttribute("aria-expanded", String(!collapsed.has(k)));
            caret.addEventListener("click", () => {
              if (collapsed.has(k)) collapsed.delete(k);
              else collapsed.add(k);
              caret.textContent = collapsed.has(k) ? "▸" : "▾";
              caret.setAttribute("aria-expanded", String(!collapsed.has(k)));
              paintCollapse();
              persistCollapse(setId);
            });
            row.appendChild(caret);
          } else {
            row.appendChild(el("span", "app-docs-caret app-docs-caret-none", ""));
          }
          const btn = el("button", "app-docs-navterm", n.labels[n.labels.length - 1]) as HTMLButtonElement;
          if (disabled) {
            btn.disabled = true;
            btn.title =
              "Map a column to the Organisation unit role in Settings → Documents to filter by organisation.";
          } else {
            btn.title = n.labels.join(" › ");
            btn.addEventListener("click", () =>
              applyFilter(groupBy, filterFor(groupBy)?.node.id === n.id ? null : n, nodes)
            );
          }
          row.appendChild(btn);
          treeButtons.set(n.id, btn);
          rows.set(n.id, row);
          treeBox.appendChild(row);
        }
        if (myRoots.length > 0) {
          const hiddenN = nodes.filter(
            (n) => !myRoots.some((r) => isPrefix(n.labels, r.labels) || isPrefix(r.labels, n.labels))
          ).length;
          if (showOtherSites || hiddenN > 0) {
            const tog = el(
              "button",
              "app-linklike app-docs-showsites",
              showOtherSites ? "Show my sites only" : `Show other sites (${hiddenN})`
            ) as HTMLButtonElement;
            tog.addEventListener("click", () => {
              showOtherSites = !showOtherSites;
              paintTree();
            });
            treeBox.appendChild(tog);
          }
        }
        // first visit (no saved collapse state): the pane opens with
        // the OTHER mapped sites folded, MY site open to its
        // departments, and MY OWN department opened one level more
        // (Ben, 2026-08-14). A user's saved carets always win.
        if (groupBy === "" && uiState.collapsed[setId] === undefined && myRoots.length > 0) {
          const meP = await viewerPerson(currentViewer()?.objectId ?? "").catch(() => null);
          // a mapped company that holds my site is not folded itself —
          // the sites beside mine are (filterModel.firstVisitFolds)
          collapsed = new Set(firstVisitFolds(nodes, myRoots, meP?.department ?? "").map((labels) => key(labels)));
        }
        paintCollapse();
        paintTreeSelection();
        // boot: a shared/saved view's org filter first; otherwise land on
        // the viewer's own corner of the organisation (chip makes either
        // one-click removable). Organisation tree only.
        // a filter built from a part-walked tree would miss descendants,
        // so a view's term waits for the whole walk and the default
        // for the viewer's own branch
        if (groupBy === "" && filterFor("") === null) {
          // EVERY organisation pick the view holds, each as it was
          // saved — the branch, or the term alone (until 2026-12-06 a
          // view brought back its first pick only)
          const wantOrg = bootView !== null ? viewOrgPicks(bootView) : [];
          if (wantOrg.length > 0) {
            const found = final ? wantOrg.flatMap((w) => {
              const node = nodes.find((x) => x.id === w.termId);
              return node !== undefined ? [{ node, only: w.only === true }] : [];
            }) : [];
            if (found.length > 0) setPicks("", found.map((x) => x.node), new Set(found.filter((x) => x.only).map((x) => x.node.id)), nodes);
          } else if (orgProps.length > 0 && bootView === null && !favMode && ownBranchReady) {
            const roots = await viewerBranchRoots(nodes);
            if (!dead && roots.length > 0 && filterFor("") === null) {
              // the DEFAULT is the user's OWN site alone (Ben,
              // 2026-08-14) — the other mapped sites sit in the pane
              // collapsed, one click away, never pre-selected
              applyDefaultFilter(roots.slice(0, 1), nodes);
            }
            orgFilterSettled();
          }
        }
      };
      void (async () => {
        const firstLabel = groupBy === "" ? ((await viewerPerson(currentViewer()?.objectId ?? "").catch(() => null))?.site ?? "").trim() : "";
        if (dead || setFor(groupBy) !== setId || paintSeq !== treePaintSeq) return;
        firstLabelL = firstLabel.toLowerCase();
        const walk = await cachedTermPaths(app.siteUrl, setId, 6, 6000, {
          firstLabel,
          onLevel: (nodes) => void render({ nodes, truncated: false, failed: 0, error: "" }, false),
        });
        await render(walk, true);
      })().finally(() => orgFilterSettled());
    };

    // keyboard: Up/Down walk the visible rows, Left/Right drive the
    // focused row's caret (Vault V1 accept criterion)
    treeBox.addEventListener("keydown", (e) => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLElement)) return;
      const rowEls = [...treeBox.querySelectorAll<HTMLElement>(".app-docs-treerow")].filter(
        (r) => r.style.display !== "none"
      );
      const rowOf = rowEls.find((r) => r.contains(focused));
      if (!rowOf) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const i = rowEls.indexOf(rowOf) + (e.key === "ArrowDown" ? 1 : -1);
        const next = rowEls[i]?.querySelector<HTMLButtonElement>("button.app-docs-navterm");
        next?.focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const caret = rowOf.querySelector<HTMLButtonElement>("button.app-docs-caret");
        if (!caret) return;
        const expanded = caret.getAttribute("aria-expanded") === "true";
        if ((e.key === "ArrowLeft" && expanded) || (e.key === "ArrowRight" && !expanded)) {
          e.preventDefault();
          caret.click();
        }
      }
    });

    if (app.orgSetId !== "") {
      treeCard.appendChild(treeBox);
      nav.appendChild(treeCard);
      paintTree();
    }
    if (app.orgSetId === "" || favMode || groupBy !== "") orgFilterSettled();

    // boot: filters a shared/saved view carries beyond the organisation —
    // each needs its own set's walk for subtree ids
    // B1: a view may carry several terms per column — one walk per
    // column, every pick applied at once
    const bootByCol = new Map<string, { termId: string; only: boolean }[]>();
    for (const f of bootView?.filters ?? []) bootByCol.set(f.col, [...(bootByCol.get(f.col) ?? []), { termId: f.termId, only: f.only === true }]);
    for (const [col, asked] of bootByCol) {
      const setId = setFor(col);
      if (setId === "" || filterFor(col) !== null) continue;
      const walked = cachedTermPaths(app.siteUrl, setId, 6, 6000).then(({ nodes }) => {
        if (dead) return;
        const found = asked.flatMap((a) => {
          const node = nodes.find((n) => n.id === a.termId);
          return node !== undefined ? [{ node, only: a.only }] : [];
        });
        const picks = found.map((x) => x.node);
        if (picks.length > 0 && filterFor(col) === null) {
          filters.push(filterFromPicks(col, picks, nodes, new Set(found.filter((x) => x.only).map((x) => x.node.id))));
          paintTreeSelection();
          paintChips();
          void load(true, "view term filter");
        }
      });
      openingFilters.push(walked.catch(() => undefined));
    }

    // ---- the register pane ---------------------------------------------
    const main = el("div", "app-docs-main");
    bodyRow.appendChild(main);
    main.appendChild(top); // search + scope + Action needed, full width

    // title row (Vault V3): what you are looking at + the register's own
    // controls — Filters (badged), List/Tiles, the kebab
    const titleRow = el("div", "app-docs-titlerow");
    const titleBlock = helpName("doc.register.title", el("div", "app-docs-titleblock"));
    const h1 = el("h2", "app-docs-h1", "");
    const crumb = el("div", "app-docs-crumb", "");
    // B4 (feedback round 1): which saved view this is — a chip after the
    // crumb, cleared with ×; "Update" in the views menu saves over it
    const viewChip = el("span", "app-docs-viewchip");
    const paintViewChip = () => {
      // the view's name is the TITLE now (paintTitle); nothing to chip
      clear(viewChip);
      viewChip.style.display = "none";
      paintTitle();
    };
    titleBlock.append(h1, crumb, viewChip);
    const filtersBtn = el("button", "app-btn app-docs-filtersbtn", "Filters") as HTMLButtonElement;
    filtersBtn.title = "Filter the register by its configured columns";
    const seg = el("div", "app-docs-seg");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "Register view");
    const segList = el("button", "app-docs-segbtn", "List") as HTMLButtonElement;
    const segTiles = el("button", "app-docs-segbtn", "Tiles") as HTMLButtonElement;
    seg.append(segList, segTiles);
    // Add a document (Phase 4C) — appears once SharePoint's permission
    // answers arrive and only if somewhere writable exists to add to
    const addBtn = el("button", "app-btn app-btn-primary app-docs-addbtn", "＋ Add document") as HTMLButtonElement;
    addBtn.style.display = "none";
    /** May this user add to this library? Working/revision ride the
     *  SharePoint permission answer alone; STANDARDS additionally need
     *  the pool (5G1) — once general users are read-only, SharePoint
     *  would refuse them late, so the target hides up front. A pool
     *  answer of "unknown" gates OPEN: SharePoint stays the hard gate,
     *  and a Graph hiccup must not strand a legitimate author. */
    const canAddTo = (l: DocLibrary): boolean => {
      if (!(permsOf(l.listId.toLowerCase())?.add ?? false)) return false;
      // …and RECORDS (issue review 2026-12-17, issue 12): a record could
      // be added through ingestion alone
      if (addRidesSharePoint(l.libType)) return true;
      if (l.libType !== "standard") return false;
      return inPool() !== false || docAdmin();
    };
    void permsReady.then(() => {
      if (libraries.some(canAddTo) && !favMode) addBtn.style.display = "";
    });
    addBtn.addEventListener("click", () => {
      void (async () => {
        const { openAddDocument } = await import("./addDocument");
        // H2: the upload source, offered to pool members and controllers
        // when a staging library is configured. Unknown pool gates OPEN
        // (the staging library's own permissions are the hard gate).
        const upload =
          inPool() !== false || docAdmin() ? await resolveStaging() : undefined;
        openAddDocument({
          site: app.siteUrl,
          upload,
          targets: libraries.filter(canAddTo),
          templates: libraries.filter((l) => l.libType === "template"),
          dictBy,
          // Part II S2: the chosen target's type picks the sections
          sectionsFor:
            siteDict.columns.length > 0
              ? (libType) => dialogSections(siteDict, libType)
              : undefined,
          // the date model: a picked importance carries its cadence
          dateModel: {
            importanceInternal,
            cadenceInternal,
            cadence: siteDict.cadence ?? {},
          },
          host: dialogHost,
          standards: libraries.filter((l) => l.libType === "standard"),
          // a record lands published: Approved, and effective today
          published: {
            status: (() => {
              if (statusInternal === "") return null;
              const t = termForStage(siteDict, "approved", statusTermList);
              return t === null ? null : { internal: statusInternal, label: t.label, termId: t.id };
            })(),
            effectiveInternal,
          },
          draftStatus: (() => {
            if (statusInternal === "") return null;
            const t = termForStage(siteDict, "draft", statusTermList);
            return t === null ? null : { internal: statusInternal, label: t.label, termId: t.id };
          })(),
          onCreated: (row, landed, pending) => {
            void load(true);
            refreshTasksBadge();
            onRowOpen(row);
            // what an added document IS (2026-10-26 report 8: "it won't
            // appear and nobody was told")
            const lib = byListId.get(row.listId);
            status.textContent =
              landed === "published"
                ? `“${row.name}” was added and published — readers can see it now.`
                : landed === "pending"
                  ? `“${row.name}” was added. SharePoint has not published it: readers will not see it yet.`
                  : landed === "unsure"
                  ? `“${row.name}” was added. LeanBoard could not tell whether readers can see it yet.`
                  : lib?.libType === "standard" && onlyApproved
                    ? `“${row.name}” was added as a draft — it shows in the register when “Show only approved” is unticked; Submit for review from its ⋯ menu when it is ready.`
                    : `“${row.name}” was added.`;
            // a refused publish: SharePoint's reason and a way to try
            // again, beside the line that says so (issue 3, 2026-12-21)
            if (landed === "pending" || landed === "unsure") {
              void import("./publishAgain").then(({ publishAgainBlock }) => {
                status.appendChild(publishAgainBlock({ site: app.siteUrl, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: pending?.comment ?? "Published" }, pending?.reason ?? "", () => void load(true)));
              });
            }
          },
        });
      })();
    });
    // favourites: the way back, where eyes land (issue 21, 2026-10-18
    // round — the nav row's second click was the only exit)
    titleRow.append(
      titleBlock,
      el("div", "app-docs-titlegap"),
      helpName("doc.register.add", addBtn),
      helpName("doc.register.filters", filtersBtn),
      helpName("doc.register.views", seg),
      helpName("doc.register.more", topKebab)
    );
    if (favMode) {
      // at the far right, where the toolbar sits (Ben, 2026-10-19)
      const back = el("button", "app-btn app-docs-favback", "← Back to libraries") as HTMLButtonElement;
      back.addEventListener("click", () => {
        pendingFav = false;
        favCarry(false);
        remount();
      });
      titleRow.appendChild(back);
    }
    if (favMode) {
      filtersBtn.style.display = "none";
      seg.style.display = "none";
      topKebab.style.display = "none";
    }
    main.appendChild(titleRow);
    // "View as user" is display only: say what it cannot change
    const viewAsNote = el("div", "app-settings-note app-docs-viewasnote", "Viewing as a user. Documents still lists what your own SharePoint rights show.");
    viewAsNote.style.display = asUser() ? "" : "none";
    main.appendChild(viewAsNote);
    {
      let was = asUser();
      const onViewAs = (): void => {
        if (dead || asUser() === was) return;
        was = asUser();
        viewAsNote.style.display = was ? "" : "none";
        // what the screen shows by standing is painted again, and the
        // list is drawn afresh (its rows carry their own commands)
        scopeP = null;
        addBtn.style.display = libraries.some(canAddTo) && !favMode ? "" : "none";
        for (const fn of standingWatchers) fn();
        void load(false);
      };
      window.addEventListener("leanboard:viewas", onViewAs);
      window.addEventListener("hashchange", onViewAs);
      innerCleanups.push(() => {
        window.removeEventListener("leanboard:viewas", onViewAs);
        window.removeEventListener("hashchange", onViewAs);
      });
    }

    const libNames = favMode
      ? "Favourites"
      : current
        ? current.config.title || current.name
        : allSelected
          ? "All libraries"
          : selectedIds
              .map((id) => byListId.get(id.toLowerCase()))
              .filter((l): l is DocLibrary => l !== undefined)
              .map((l) => l.config.title || l.name)
              .join(" & ");
    /** Shared views (issue 5; by site since stage 5 of the field-
     *  interface plan): one list on the documents config, each view a
     *  site's or the whole company's. `docs/sharedViews.ts` says who
     *  sees and who manages which. */
    let shared: SharedView[] = parseSharedViews(app.sharedViewsJson);
    const viewsWho = () => ({ role: roleHere(), site: myProfile.site, isController: docAdmin() });
    const sharedIs = (v: SharedView, site: string, name: string): boolean => v.name === name && v.site.trim().toLowerCase() === site.trim().toLowerCase();
    const activeSaved = (): DocView | null => {
      if (activeShared !== null) return shared.find((v) => sharedIs(v, activeShared ?? "", activeViewName)) ?? null;
      // a view opened by name alone (an older stash): the person's own
      // first, then their site's, then the company's
      const offered = viewsFor(shared, myProfile.site);
      return savedViews.find((v) => v.name === activeViewName) ?? offered.site.find((v) => v.name === activeViewName) ?? offered.company.find((v) => v.name === activeViewName) ?? null;
    };
    /** Has the register moved away from the active view's saved state? */
    const viewDrifted = (): boolean => {
      const v = activeSaved();
      if (v === null) return false;
      try {
        return encodeDocView({ ...currentView(), name: "" }) !== encodeDocView({ ...v, name: "" });
      } catch {
        return false; // a paint must never die on the drift question
      }
    };
    /** One change to the shared list, made on the list as it stands in
     *  the row now. null = refused (the name is taken). */
    const changeShared = async (op: (all: SharedView[]) => SharedView[] | null): Promise<SharedView[] | null> => {
      const next = await changeSharedViews(op);
      if (next !== null) {
        shared = next;
        app.sharedViewsJson = serializeSharedViews(next);
      }
      return next;
    };

    const paintTitle = () => {
      const f = filterFor(groupBy) ?? filters[0] ?? null;
      const scopeTitle = f
        ? `${f.node.labels[f.node.labels.length - 1]} — ${libNames}`
        : libNames;
      // B4 (Ben, 2026-10-06): a saved view IS the title; the scope it
      // sits on becomes the crumb. Leaving the view is in the Views menu.
      // the view names the title ONLY while the register still matches
      // it (Ben, 2026-10-27, UAT DOC-014); once a filter or folder
      // drifts, the scope is the title again and the crumb remembers
      // the view — Update / Close stay in the Views menu
      const drifted = activeViewName !== "" && viewDrifted();
      if (activeViewName !== "" && !drifted) {
        h1.textContent = `View · ${activeViewName}`;
        crumb.textContent = `${scopeTitle}${f ? ` · ${f.node.labels.join(" › ")}` : ""}`;
        crumb.style.display = "";
      } else if (drifted) {
        h1.textContent = scopeTitle;
        crumb.textContent = `${f ? `${f.node.labels.join(" › ")} · ` : ""}from the view “${activeViewName}” · edited — Update or Close it from Views`;
        crumb.style.display = "";
      } else {
        h1.textContent = scopeTitle;
        crumb.textContent = f ? f.node.labels.join(" › ") : "";
        crumb.style.display = f ? "" : "none";
      }
      // the organisation is not counted: the Folders pane IS that
      // selection and shows it, so "Filters · 1" for a picked folder
      // pointed at a pane that had nothing set in it (Ben, 2026-08-03)
      const active =
        filters.filter((f) => f.col !== "").length +
        dateFilters.length +
        personFilters.length +
        presentCols.length +
        (modifiedDays > 0 || modifiedFrom !== "" || modifiedTo !== "" ? 1 : 0);
      filtersBtn.textContent = active > 0 ? `Filters · ${active}` : "Filters";
      filtersBtn.classList.toggle("app-docs-filtersbtn-on", active > 0);
    };

    // ---- the phone's basic filters (feedback round 1, Tranche D) --------
    // Under PHONE_MAX_WIDTH of register width the pane is a phone's:
    // the folders pane, the Filters popover, tiles, Add, the kebab and
    // the row actions all hide (CSS on .app-docs-phone), and three
    // native selects stand in for the basic filters — organisation,
    // type, status. Each is one pick on its column through the SAME
    // applyFilter the popover uses, so the chips, the query and a saved
    // view read it exactly as a desktop pick. A filter the select cannot
    // express (several picks — the approved default — or a deeper term)
    // shows as a named option rather than lying "Any".
    let phone = false;
    /** The columns the site lets the register filter by: the
     *  organisation (when it has a set and the site left it filterable)
     *  then every taxonomy column ticked filterable — the popover's
     *  groups and the phone's selects read ONE list. */
    const filterColumns = (): string[] => {
      // the site says which columns filter (Ben, 2026-08-03)
      const filterable = new Set(
        siteDict.columns.filter((c) => columnOffered(c) && c.filterable).map((c) => c.internal)
      );
      // …and the organisation obeys that too. It used to be exempt
      // because the Folders pane drives it, which meant unticking it
      // in Settings changed nothing (Ben's screenshot). Unknown to the
      // dictionary = still shown, so a site that has never opened the
      // new settings keeps the pane it had.
      const orgCol = siteDict.columns.find((c) => orgCols.has(c.internal));
      const orgFilterable = orgCol === undefined || (orgCol.available && orgCol.filterable);
      const cols: string[] = [];
      if (app.orgSetId !== "" && orgProps.length > 0 && orgFilterable) cols.push("");
      // while "Show only approved" holds, the status column is not a
      // filter — the toggle IS the status filter (issue 22)
      cols.push(...[...taxCols.keys()].filter((c) => filterable.has(c) && !(onlyApproved && c === statusInternal)));
      // status, document type and process area lead (issue 9, 2026-11-17:
      // importance sat above process area); the rest keep their places
      return orderFilterColumns(cols, (c) => (c === "" ? "orgUnit" : (dictBy.get(c)?.role ?? "")));
    };
    /** "Field interfaces": the list of the person's site's interfaces
     *  and the company's — from the ⋮ menu, and on a phone (which has no
     *  ⋮ menu) from its own button under the filters. */
    const openFieldList = () => {
      void Promise.all([import("./fieldUi/entry"), import("./fieldUi/store")]).then(([{ openFieldInterfacesList }, { listInterfaces }]) =>
        openFieldInterfacesList({
          who: { role: roleHere(), site: myProfile.site },
          list: listInterfaces,
          go: (hash) => {
            window.location.hash = hash;
          },
        })
      );
    };
    const phoneFilters = el("div", "app-docs-phonefilters");
    main.appendChild(phoneFilters);
    /** The vocabularies behind the selects, read once per column (the
     *  same cached walk the tree and the popover use). */
    const phoneNodes = new Map<string, TermNode[]>();
    /** The selects are folded into one line (Ben, 2026-12-29); the search
     *  box and "Field interfaces" stay in view. */
    let phoneFoldOpen = false;
    const paintPhoneFilters = () => {
      clear(phoneFilters);
      if (!phone) return;
      const says: string[] = [];
      const picks = el("div", "app-docs-phonepicks");
      // the library first (Ben, 2026-10-07): the folders pane's
      // Libraries card, as one pick — "All libraries" or one of them
      // (templates for controllers only, as the card); the desktop's
      // ticked subset shows by name until a pick replaces it
      if (!favMode) {
        const offered = libraries.filter((l) => l.libType !== "template" || docAdmin());
        const sel = el("select", "app-input app-docs-phonesel") as HTMLSelectElement;
        sel.setAttribute("aria-label", "Library");
        sel.title = "Which library to show";
        const chosen = offered.filter((l) => isSelected(l.listId)).map((l) => ({ id: l.listId, label: l.config.title || l.name }));
        const state = phoneLibraryState(chosen, offered.length);
        says.push(state.value === PHONE_SEVERAL ? state.severalLabel : state.value === PHONE_ALL_LIBRARIES ? "All libraries" : (chosen[0]?.label ?? ""));
        sel.appendChild(new Option("All libraries", PHONE_ALL_LIBRARIES));
        if (state.value === PHONE_SEVERAL) sel.appendChild(new Option(state.severalLabel, PHONE_SEVERAL));
        for (const l of offered) sel.appendChild(new Option(l.config.title || l.name, l.listId));
        sel.value = state.value;
        sel.addEventListener("change", () => {
          if (sel.value === PHONE_SEVERAL) return;
          switchTo(sel.value === PHONE_ALL_LIBRARIES ? allListIds : [sel.value]);
        });
        picks.appendChild(sel);
      }
      const typeCol = internalForRole("docType");
      const want = filterColumns().filter((c) => c === "" || c === typeCol || c === statusInternal);
      for (const col of want) {
        if (!phoneNodes.has(col)) {
          phoneNodes.set(col, []);
          void cachedTermPaths(app.siteUrl, setFor(col), 6, 6000).then(({ nodes }) => {
            if (dead || nodes.length === 0) return;
            phoneNodes.set(col, nodes);
            paintPhoneFilters();
          });
        }
        const nodes = phoneNodes.get(col) ?? [];
        const on = filterFor(col);
        if (on !== null) says.push(on.nodes.map((n) => n.labels[n.labels.length - 1] + (on.only.has(n.id) ? " only" : "")).join(", "));
        // a HIERARCHICAL set (the organisation) as stacked cascading
        // selects (Ben, 2026-10-12); flat sets keep the one select
        if (col === "" && nodes.some((n) => n.labels.length > 1)) {
          const picked = filterFor(col)?.nodes ?? [];
          // a term picked as itself alone is not something a select can
          // say: it is named beneath, as several picks are
          const onlyPicked = filterFor(col)?.only ?? new Set<string>();
          const host = el("div", "app-docs-phonecascade");
          host.setAttribute("aria-label", colLabel(col));
          mountTermCascade(host, {
            nodes,
            value: picked.length === 1 && onlyPicked.size === 0 ? picked[0].id : "",
            selectClass: "app-input app-docs-phonesel",
            placeholder: (depth) => (depth === 0 ? `Any ${colLabel(col).toLowerCase()}` : "— any —"),
            onChange: (node) => applyFilter(col, node ? (nodes.find((n) => n.id === node.id) ?? null) : null, nodes),
          });
          if (picked.length > 1) host.appendChild(el("div", "app-field-hint", `${picked.length} picked on the desktop — choose one here to replace them`));
          else if (onlyPicked.size > 0) host.appendChild(el("div", "app-field-hint", `“${picked[0].labels[picked[0].labels.length - 1]} only” picked on the desktop — choose one here to replace it`));
          picks.appendChild(host);
          continue;
        }
        const sel = el("select", "app-input app-docs-phonesel") as HTMLSelectElement;
        sel.setAttribute("aria-label", colLabel(col));
        sel.title = `Filter by ${colLabel(col).toLowerCase()}`;
        const options = phoneOptions(nodes);
        const state = phoneSelectState(filterFor(col)?.nodes ?? [], options, filterFor(col)?.only);
        const anyLabel = `Any ${colLabel(col).toLowerCase()}`;
        sel.appendChild(new Option(anyLabel, ""));
        if (state.value === PHONE_SEVERAL) sel.appendChild(new Option(state.severalLabel, PHONE_SEVERAL));
        for (const o of options) sel.appendChild(new Option(o.label, o.id));
        sel.value = state.value;
        // the vocabulary has not answered yet: the select shows what is
        // on (Any, or the named picks) and waits
        sel.disabled = nodes.length === 0;
        sel.addEventListener("change", () => {
          if (sel.value === PHONE_SEVERAL) return;
          const node = nodes.find((n) => n.id === sel.value) ?? null;
          applyFilter(col, node, nodes);
        });
        picks.appendChild(sel);
      }
      if (picks.childElementCount > 0) {
        const fold = phoneFold({ words: foldWords(says) || "Filters", open: phoneFoldOpen, onToggle: (open) => (phoneFoldOpen = open) });
        fold.body.appendChild(picks);
        phoneFilters.append(fold.line, fold.body);
      }
      // a phone has no ⋮ menu: the way into the field interfaces is here
      // (Ben, 2026-11-29 — the phone is where they are most wanted)
      const field = el("button", "app-btn app-docs-phonefield", "Field interfaces") as HTMLButtonElement;
      field.type = "button";
      field.title = "Pages that lead to approved documents in a few taps";
      field.addEventListener("click", openFieldList);
      phoneFilters.appendChild(field);
    };

    // a controller's template libraries join the Library select once the
    // admin answer lands (the card does the same)
    whenStanding(() => {
      if (phone) paintPhoneFilters();
    });

    const filterBar = el("div", "app-docs-filterbar");
    main.appendChild(filterBar);
    const status = helpName("doc.register.count", el("div", "app-docs-status"));
    main.appendChild(status);
    if (opts.bootNote !== undefined && opts.bootNote !== "") status.textContent = opts.bootNote;

    const paintChips = () => {
      paintTitle();
      clear(filterBar);
      if (taskFilter !== null) {
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        chip.appendChild(document.createTextNode(scopeLabel !== "" ? scopeLabel : `Document tasks · ${taskFilterN}`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = "Show the whole register again";
        x.addEventListener("click", () => {
          taskFilter = null;
          scopeLabel = "";
          paintChips();
          // the approved toggle applies again with the whole register
          void load(true);
        });
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      if (modifiedFrom !== "" || modifiedTo !== "") {
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        chip.appendChild(document.createTextNode(`Modified: ${modifiedFrom !== "" ? formatDayMonthYear(modifiedFrom) : "…"} – ${modifiedTo !== "" ? formatDayMonthYear(modifiedTo) : "…"}`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = "Any time";
        x.addEventListener("click", () => {
          modifiedFrom = "";
          modifiedTo = "";
          paintChips();
          void load(true);
        });
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      if (modifiedDays > 0) {
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        chip.appendChild(document.createTextNode(`Modified: last ${modifiedDays} days`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = "Clear the modified filter";
        x.addEventListener("click", () => {
          modifiedDays = 0;
          modifiedFrom = "";
          modifiedTo = "";
          paintChips();
          void load(true);
        });
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      for (const f of filters) {
        // the organisation has no chip: the Folders pane is that filter,
        // shows the selection and clears it, so a chip said it twice
        // (Ben, 2026-08-03)
        // …except when a pick is a term ITSELF ALONE: the pane can
        // highlight Casthouse, it cannot say "Casthouse only" (Ben,
        // 2026-12-06 — a narrow exception to the rule above)
        if (f.col === "" && f.only.size === 0) continue;
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        // three names, then "+ n more"; the whole list on hover
        const words = pickWords(f.nodes.map((n) => ({ labels: n.labels, only: f.only.has(n.id) })));
        chip.appendChild(document.createTextNode(`${colLabel(f.col)}: ${words.text}`));
        chip.title = words.full;
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = `Clear the ${colLabel(f.col)} filter`;
        x.addEventListener("click", () => applyFilter(f.col, null, []));
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      for (const d of dateFilters) {
        const name = siteDict.columns.find((c) => c.internal === d.col);
        const label = name && name.label !== "" ? name.label : d.col;
        const when =
          d.from !== "" && d.to !== ""
            ? `${d.from} to ${d.to}`
            : d.from !== ""
              ? `from ${d.from}`
              : `up to ${d.to}`;
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        chip.appendChild(document.createTextNode(`${label}: ${when}`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = `Clear the ${label} filter`;
        x.addEventListener("click", () => setDateFilter(d.col, "", ""));
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      for (const pf of personFilters) {
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        chip.appendChild(document.createTextNode(`${colLabel(pf.col)}: ${pf.text}`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = `Clear the ${colLabel(pf.col)} filter`;
        x.addEventListener("click", () => setPersonFilter(pf.col, ""));
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      for (const col of presentCols) {
        const chip = helpName("doc.register.chip", el("span", "app-docs-orgchip"));
        const asked = templateAskWords(col);
        chip.appendChild(document.createTextNode(asked !== "" ? asked : `Has ${(dictBy.get(col)?.label || colLabel(col)).toLowerCase()}`));
        const x = el("button", "app-docs-orgchip-x", "×") as HTMLButtonElement;
        x.title = "Clear this filter";
        x.addEventListener("click", () => (asked !== "" ? pickTemplateState(col) : togglePresent(col)));
        chip.appendChild(x);
        filterBar.appendChild(chip);
      }
      paintViewChip();
      // the phone's selects show the same picks (Tranche D)
      paintPhoneFilters();
      // adding filters lives in the Filters popover (Vault V3); the chip
      // row only shows what is applied
    };
    paintChips();

    // ---- Filters popover (Vault V3) ------------------------------------
    // The popover is the EDITOR; applied state keeps painting as the chip
    // row. Pills are the app's filter-chip treatment; one term per column
    // (a pick includes its subtree — the shipped semantics), AND across
    // columns. Counts stay honest: they ride the chips/tree, loaded-rows
    // only.
    /** The typed text per filter column (tags, big sets) — lives while
     *  the popover is open. */
    const termQuery = new Map<string, string>();
    /** Short vocabularies showing every term ("Show all n"), by column. */
    const allTerms = new Set<string>();
    filtersBtn.addEventListener("click", () => {
      if (menu) {
        closeMenu();
        return;
      }
      termQuery.clear();
      menu = el("div", "app-docs-filterpop");
      const body = el("div", "app-docs-filterpop-body");
      menu.appendChild(body);
      const paintPop = () => {
        clear(body);
        const group = (label: string): HTMLElement => {
          const g = el("div", "app-docs-fgroup");
          g.appendChild(el("div", "app-docs-fgroup-label", label));
          body.appendChild(g);
          return g;
        };
        // while "Show only approved" holds, Status is not a filter — say
        // so here, with the way out (2026-10-26 report 3: a tester saw no
        // Status at all and never found the ⋮ toggle)
        if (onlyApproved && statusInternal !== "" && taskFilter === null) {
          const g = group(colLabel(statusInternal));
          g.appendChild(el("div", "app-field-hint", "Showing approved documents only."));
          const all = el("button", "app-btn", "Show every status") as HTMLButtonElement;
          all.title = "Untick “Show only approved” — drafts, superseded and obsolete documents show, and Status becomes a filter here";
          all.addEventListener("click", () => {
            onlyApproved = false;
            paintChips();
            void load(true);
            paintPop();
          });
          g.appendChild(helpName("doc.filters.every", all));
        }
        // the columns the site lets the register filter by — the one
        // list the phone's selects read too (Tranche D)
        const cols = filterColumns();
        for (const col of cols) {
          const g = helpName("doc.filters.terms", group(colLabel(col)));
          const pills = el("div", "app-docs-fpills");
          g.appendChild(pills);
          pills.appendChild(el("span", "app-field-hint", "Loading…"));
          const setId = setFor(col);
          void cachedTermPaths(app.siteUrl, setId, 6, 6000).then(async (walk) => {
            if (dead || !menu || !menu.contains(pills)) return;
            const { error } = walk;
            // the organisation's terms in the app's order (issue 12)
            const nodes = col === "" ? termTreeOrder(walk.nodes, await orgTermCompare()) : walk.nodes;
            // whose featured terms lead depends on who is looking
            await myProfileReady;
            if (dead || !menu || !menu.contains(pills)) return;
            clear(pills);
            if (error !== "" || nodes.length === 0) {
              pills.appendChild(el("span", "app-field-hint", "No terms."));
              return;
            }
            if (walk.truncated || (walk.failed ?? 0) > 0) {
              pills.before(el("div", "app-field-hint", "The vocabulary loaded only partly (the term store was slow) — deeper terms may be missing; reopen Filters in a minute."));
            }
            // the Process area column compares ACROSS SITES through the
            // central hierarchy (features-plan-2026-10-29 §1): a central
            // pick expands to every linked site node's term, OR'd
            if (dictBy.get(col)?.role === "processArea") {
              void Promise.all([import("../store/processes"), import("../processes/model"), import("../../../shared/ui/processPicker")]).then(([{ listProcessNodes }, { buildProcessTree, siteNodesUnderCentral }, { mountCentralPicker }]) =>
                listProcessNodes().then((pnodes) => {
                  if (dead || !menu || !menu.contains(pills)) return;
                  const ptree = buildProcessTree(pnodes);
                  if (!ptree.types.some((t) => !t.archived)) return;
                  const box = helpName("doc.filters.central", el("div", "app-docs-fcentral"));
                  box.appendChild(el("div", "app-field-hint", "Compare across sites — a central process matches every site's own process linked to it:"));
                  mountCentralPicker(box, {
                    tree: ptree,
                    value: "",
                    selectClass: "app-input",
                    onChange: (central) => {
                      const termIds = new Set(siteNodesUnderCentral(ptree, central).map((n) => n.termId.toLowerCase()).filter((id) => id !== ""));
                      const picks = nodes.filter((n) => termIds.has(n.id.toLowerCase()));
                      filters = filters.filter((f) => f.col !== col);
                      if (central !== "" && picks.length > 0) filters.push(filterFromPicks(col, picks, nodes));
                      paintTreeSelection();
                      paintChips();
                      void load(true);
                      paintPills();
                    },
                  });
                  pills.before(box);
                })
              ).catch(() => undefined);
            }
            // WHICH terms lead (issue 7, 2026-11-17): the column's featured
            // terms for this person — their department's list, else their
            // site's, else everyone's (Settings → Documents) — and, with
            // none set, the top two levels as before
            const lead = leadTerms(nodes, featuredFor(dictBy.get(col)?.featured, myProfile));
            const hasFeatured = featuredFor(dictBy.get(col)?.featured, myProfile).some((id) => nodes.some((n) => n.id.toLowerCase() === id.toLowerCase()));
            const CAP = 14;
            // a big vocabulary (tags, or any set past the cap) is SEARCHED,
            // not scrolled (Ben, 2026-10-06): the picked terms stay as
            // pills, the typed text narrows what else shows
            const isTags = dictBy.get(col)?.role === "tags";
            const searched = isTags || nodes.length > CAP;
            // a DEEP vocabulary past the cap is a TREE (issue 8,
            // 2026-11-17): drill into a branch, tick at any level, several
            // at once — a ticked parent matches everything under it, the
            // terms under it stay live, and each parent has an "only" row
            // (issue review 2026-12-02, issue 6). The pills above it are
            // then only the quick picks: what is picked and what is
            // featured.
            const asTree = !isTags && nodes.length > CAP && vocabularyDepth(nodes) >= TREE_FILTER_MIN_DEPTH;
            const treeBox = helpName("doc.filters.tree", el("div", "app-docs-ftree"));
            const open = asTree ? openBranches(nodes, myProfile, (filterFor(col)?.nodes ?? []).map((n) => n.id)) : new Set<string>();
            // a term picked as itself alone opens, so its "only" row is in sight
            for (const id of filterFor(col)?.only ?? []) open.add(id);
            // the standard tick tree, drawn by the one piece Settings
            // draws with too (docs/tickTree.ts): every term has a tick of
            // its own, a parent's box reports the ticks under it (issue
            // review 2026-12-02, issue 6: the terms under a ticked parent
            // were drawn ticked and LOCKED)
            const tree = tickTree({
              host: treeBox,
              nodes,
              picks: () => {
                const active = filterFor(col);
                return (active?.nodes ?? []).map((n) => ({ id: n.id, only: active!.only.has(n.id) }));
              },
              query: () => termQuery.get(col) ?? "",
              open,
              onTick: (node, onlyRow) => {
                tickFilter(col, node, onlyRow, nodes);
                paintPills();
              },
            });
            const paintTree = () => {
              if (asTree) tree.paint();
              else clear(treeBox);
            };
            // ONLY this column's pills repaint on a keystroke or a pick —
            // the whole-popover repaint destroyed the search box under
            // the typist's cursor (issue 35, 2026-10-18 round)
            const paintPills = () => {
              clear(pills);
              const active = filterFor(col);
              const q = (termQuery.get(col) ?? "").trim().toLowerCase();
              const leadIds = new Set(lead.map((n) => n.id));
              // a pick of a term ITSELF ALONE has a pill of its own, first:
              // "Procedure only" (issue review 2026-12-02, issue 6)
              const onlyPicks = (active?.nodes ?? []).filter((p) => active!.only.has(p.id));
              const wholePicks = (active?.nodes ?? []).filter((p) => !active!.only.has(p.id));
              // picks that are not among the leading terms stay in sight, first
              const offLead = wholePicks.filter((p) => !leadIds.has(p.id));
              const pickedIds = new Set(wholePicks.map((n) => n.id));
              // in a tree a pill reads as the term's box does: on when
              // everything under it is ticked
              const states = asTree ? tickStates(nodes, ticksOf(nodes, (active?.nodes ?? []).map((n) => ({ id: n.id, only: active!.only.has(n.id) })))) : null;
              const matches = (n: TermNode) => n.labels.some((l) => l.toLowerCase().includes(q));
              // a SHORT vocabulary has no search box and no tree, so the
              // terms that do not lead (the rest behind a featured list,
              // or a third level) had no way in at all: "Show all n"
              // brings every term out, the leading ones still first
              const rest = !searched ? restAfterLead(nodes, [...offLead, ...lead]) : [];
              const showingAll = rest.length > 0 && allTerms.has(col);
              let shown = asTree
                ? // the tree carries the vocabulary: pills are the picks and the featured
                  [...offLead, ...(hasFeatured ? lead : lead.filter((n) => pickedIds.has(n.id)))]
                : q !== ""
                  ? [...wholePicks, ...nodes.filter((n) => !pickedIds.has(n.id) && matches(n))]
                  : showingAll
                    ? [...offLead, ...lead, ...rest]
                    : [...offLead, ...lead];
              // every term of a short vocabulary fits: the cap is for the searched ones
              const capped = !showingAll && shown.length > CAP;
              if (capped) shown = shown.slice(0, CAP);
              for (const n of onlyPicks) {
                const name = n.labels[n.labels.length - 1];
                const pb = el("button", "app-docs-fpill app-docs-fpill-on app-docs-fpill-only", `${name} only`) as HTMLButtonElement;
                pb.title = `${n.labels.join(" › ")} — documents tagged ${name} itself, and no deeper. Press to take it off`;
                pb.setAttribute("aria-pressed", "true");
                pb.addEventListener("click", () => {
                  dropPick(col, n.id, nodes);
                  paintPills();
                });
                pills.appendChild(pb);
              }
              for (const n of shown) {
                const on = states !== null ? states.get(n.id) === "on" : wholePicks.some((p) => p.id === n.id);
                const pb = el(
                  "button",
                  `app-docs-fpill${on ? " app-docs-fpill-on" : ""}`,
                  n.labels[n.labels.length - 1]
                ) as HTMLButtonElement;
                pb.title = `${n.description ? `${n.description}\n` : ""}${n.labels.join(" › ")} — tick several to match any of them`;
                pb.setAttribute("aria-pressed", String(on));
                pb.addEventListener("click", () => {
                  // B1: several per column, OR'd — a second pick adds;
                  // in a tree the pill is the term's box
                  if (asTree) tickFilter(col, n, false, nodes);
                  else toggleFilter(col, n, nodes);
                  paintPills();
                });
                pills.appendChild(pb);
              }
              if (capped && !asTree) pills.appendChild(el("span", "app-field-hint", "Type to find the rest"));
              if (rest.length > 0) {
                const all = el("button", "app-link app-docs-fpill-all", showingAll ? "Show fewer" : `Show all ${nodes.length}`) as HTMLButtonElement;
                all.type = "button";
                all.addEventListener("click", () => {
                  if (allTerms.has(col)) allTerms.delete(col);
                  else allTerms.add(col);
                  paintPills();
                });
                pills.appendChild(all);
              }
              pills.style.display = shown.length > 0 || onlyPicks.length > 0 ? "" : "none";
              paintTree();
            };
            if (searched) {
              const find = el("input", "app-input app-docs-fsearch") as HTMLInputElement;
              find.type = "search";
              find.placeholder = `Search ${nodes.length} ${isTags ? "tags" : "terms"}…`;
              find.value = termQuery.get(col) ?? "";
              find.setAttribute("aria-label", `Search ${colLabel(col)}`);
              find.addEventListener("input", () => {
                termQuery.set(col, find.value);
                paintPills();
              });
              pills.before(find);
            }
            if (asTree) pills.after(treeBox);
            paintPills();
          });
        }
        // date columns: a from/to pair each (Ben, 2026-08-03). Native
        // date inputs, so the platform's own picker and keyboard entry
        // come for free — and blank means unbounded at that end.
        for (const dc of dateCols()) {
          const g = helpName("doc.filters.dates", group(dc.label));
          const row = el("div", "app-docs-fdates");
          const cur = dateFor(dc.internal);
          const from = el("input", "app-input app-docs-fdate") as HTMLInputElement;
          from.type = "date";
          from.value = cur?.from ?? "";
          from.setAttribute("aria-label", `${dc.label} from`);
          const to = el("input", "app-input app-docs-fdate") as HTMLInputElement;
          to.type = "date";
          to.value = cur?.to ?? "";
          to.setAttribute("aria-label", `${dc.label} to`);
          // Clear is always in the row and shown only while a range is
          // set: a change must NOT redraw the pane — the redraw threw
          // away the box being typed in, after the first digit of the
          // year (issue review 2026-12-02, issue 3)
          const clearBtn = el("button", "app-docs-fpill", "Clear") as HTMLButtonElement;
          clearBtn.type = "button";
          clearBtn.style.display = cur ? "" : "none";
          const boxOf = (inp: HTMLInputElement) => ({ value: inp.value.trim(), partial: inp.validity.badInput });
          const push = () => {
            const next = dateRangeToApply(boxOf(from), boxOf(to), dateFor(dc.internal));
            if (next === null) return; // mid-typing, or nothing changed: the last good filter holds
            setDateFilter(dc.internal, next.from, next.to);
            clearBtn.style.display = next.from !== "" || next.to !== "" ? "" : "none";
          };
          from.addEventListener("change", push);
          to.addEventListener("change", push);
          clearBtn.addEventListener("click", () => {
            from.value = "";
            to.value = "";
            setDateFilter(dc.internal, "", "");
            clearBtn.style.display = "none";
          });
          row.append(
            el("span", "app-field-hint", "from"),
            from,
            el("span", "app-field-hint", "to"),
            to,
            clearBtn
          );
          g.appendChild(row);
        }

        // B6: people — a name fragment per person-role column the site
        // offers to filter (owner, reviewers, approvers)
        const PEOPLE_ROLES = new Set(["owner", "reviewers", "approvers"]);
        // one read of the people source for every person filter in the pane
        const filterPeople = reviewerPeopleSource();
        const peopleCols = siteDict.columns.filter(
          (c) => PEOPLE_ROLES.has(c.role) && columnOffered(c) && c.filterable
        );
        for (const pc of peopleCols) {
          const g = helpName("doc.filters.person", group(pc.label !== "" ? pc.label : pc.internal));
          const cur = personFilters.find((p) => p.col === pc.internal)?.text ?? "";
          if (cur !== "") {
            // the picked person as a pill; × clears
            const row = el("div", "app-docs-fpills");
            const on = el("button", "app-docs-fpill app-docs-fpill-on", cur) as HTMLButtonElement;
            on.title = "Clear this person";
            on.addEventListener("click", () => {
              setPersonFilter(pc.internal, "");
              paintPop();
            });
            row.appendChild(on);
            g.appendChild(row);
            continue;
          }
          // a directory search, not free text (Ben, 2026-10-06): the
          // owners & approvers group lists first, Office 365 users behind
          // the standing type-ahead (peopleField.ts, tranche 5)
          const box = el("div", "app-docs-ppl");
          const ta = docPeopleBox({
            placeholder: "Search people…",
            label: `${pc.label || pc.internal}: search people`,
            source: filterPeople,
            onPick: (h) => {
              setPersonFilter(pc.internal, h.displayName);
              paintPop();
            },
          });
          ta.input.classList.add("app-docs-fperson");
          box.appendChild(ta.el);
          g.appendChild(box);
        }
        // B6: presence — linked documents (report 17's "how do I see
        // what is linked"); "Has tags" went (issue 33, 2026-10-18 round:
        // tags are filtered by value above)
        const presenceCols = siteDict.columns.filter(
          (c) => c.role === "linkedDocuments" && columnOffered(c)
        );
        if (presenceCols.length > 0) {
          const hg = group("Linked documents");
          const hp = el("div", "app-docs-fpills");
          hg.appendChild(hp);
          for (const pc of presenceCols) {
            const on = presentCols.includes(pc.internal);
            const pb = el("button", `app-docs-fpill${on ? " app-docs-fpill-on" : ""}`, "Has linked documents") as HTMLButtonElement;
            pb.title = "Only documents that name other documents";
            pb.setAttribute("aria-pressed", String(on));
            pb.addEventListener("click", () => {
              togglePresent(pc.internal);
              paintPop();
            });
            hp.appendChild(pb);
          }
        }

        // which template a document is on: for the people who move them
        if (docAdmin() && internalForRole("templateId") !== "" && internalForRole("templateVersion") !== "") {
          const tp = el("div", "app-docs-fpills");
          group("Template").appendChild(tp);
          for (const a of TEMPLATE_ASKS) {
            const on = presentCols.includes(a.key);
            const pb = el("button", `app-docs-fpill${on ? " app-docs-fpill-on" : ""}`, a.label) as HTMLButtonElement;
            pb.type = "button";
            pb.setAttribute("aria-pressed", String(on));
            pb.addEventListener("click", () => {
              pickTemplateState(a.key);
              paintPop();
            });
            tp.appendChild(pb);
          }
        }

        const mg = group("Modified");
        const mp = el("div", "app-docs-fpills");
        mg.appendChild(mp);
        for (const [days, label] of [
          [0, "Any time"],
          [7, "Last 7 days"],
          [30, "Last 30 days"],
          [90, "Last 90 days"],
        ] as const) {
          const on = modifiedDays === days && modifiedFrom === "" && modifiedTo === "";
          const pb = el(
            "button",
            `app-docs-fpill${on ? " app-docs-fpill-on" : ""}`,
            label
          ) as HTMLButtonElement;
          pb.setAttribute("aria-pressed", String(on));
          pb.addEventListener("click", () => {
            modifiedDays = days;
            modifiedFrom = "";
            modifiedTo = "";
            paintChips();
            void load(true);
            paintPop();
          });
          mp.appendChild(pb);
        }
        // a custom range (2026-10-26 report 5): from / to, either side open
        const range = el("div", "app-docs-frange");
        const from = el("input", "app-input app-docs-frangein") as HTMLInputElement;
        from.type = "date";
        from.value = modifiedFrom;
        from.setAttribute("aria-label", "Modified from");
        const to = el("input", "app-input app-docs-frangein") as HTMLInputElement;
        to.type = "date";
        to.value = modifiedTo;
        to.setAttribute("aria-label", "Modified to");
        const apply = el("button", "app-btn", "Apply range") as HTMLButtonElement;
        apply.addEventListener("click", () => {
          const next = modifiedRangeToApply(from.value, to.value);
          if (next === null) return;
          ({ modifiedDays, modifiedFrom, modifiedTo } = next);
          paintChips();
          void load(true);
          paintPop();
        });
        range.append(el("span", "app-field-hint", "Custom range"), from, el("span", "app-field-hint", "to"), to, apply);
        mg.appendChild(range);
        const foot = el("div", "app-docs-fpop-foot");
        const clearAll = el("button", "app-btn", "Clear all") as HTMLButtonElement;
        clearAll.addEventListener("click", () => {
          filters = [];
          dateFilters = [];
          personFilters = [];
          presentCols = [];
          modifiedDays = 0;
          modifiedFrom = "";
          modifiedTo = "";
          paintTreeSelection();
          paintChips();
          void load(true);
          paintPop();
        });
        const doneB = el("button", "app-btn app-btn-primary", "Done") as HTMLButtonElement;
        doneB.addEventListener("click", () => closeMenu());
        foot.append(helpName("doc.filters.clear", clearAll), helpButton("doc.filters", menu ?? body), doneB);
        body.appendChild(foot);
        // placed by the one rule (issue review 2026-12-02): under the
        // button to the bottom of the window (reports 8 and 6,
        // 2026-11-27), above it where that is the roomier side — the
        // body is the pane's one scroller
        if (menu !== null) placePopup(menu, filtersBtn, { scroller: body });
      };
      paintPop();
    });

    /** The status column, from the dictionary — so it is found whether
     *  one library is in view or five (C3). */
    const statusCol = statusInternal !== "" ? (dictBy.get(statusInternal) ?? null) : null;
    /** Lowercased term label → GUID for the status set. The palette is
     *  keyed by GUID, and this is what lets a RENAMED term keep its
     *  colour: the row paints the new label, which resolves here to the
     *  id the palette already holds. Until it answers (or if it never
     *  does), matching falls back to the label stored beside each entry,
     *  so colours are never withheld waiting on a round trip. */
    const labelToId = new Map<string, string>();
    /** Read the status vocabulary once: it gives the palette its ids AND
     *  tells "Show only Approved" which values count as approved. */
    const applyStatusTerms = (list: { id: string; label: string }[]) => {
      statusTermList.length = 0;
      for (const t of list) {
        labelToId.set(t.label.toLowerCase(), t.id);
        statusTermList.push({ id: t.id, label: t.label });
      }
      // "approved" is what the lifecycle mapping says is approved; with
      // no mapping, every label that is not draft / in review /
      // superseded / obsolete — the same reading the status glyphs use,
      // so ✓ and "Show only approved" can never disagree
      const mapped = new Set(termsForStage(siteDict, "approved").map((id) => id.toLowerCase()));
      approvedLabels =
        mapped.size > 0
          ? list.filter((t) => mapped.has(t.id.toLowerCase())).map((t) => t.label)
          : list.map((t) => t.label).filter((l) => !isNonCurrentStatus(l));
      // …and the statuses a document is WORKED ON in: "Show only
      // approved" asks for those too, and keeps the rows that are the
      // revision of an approved document (docs/inForce.ts, issue 15)
      const working = new Set(WORKING_STAGES.flatMap((st) => termsForStage(siteDict, st)).map((id) => id.toLowerCase()));
      workingLabels =
        mapped.size > 0
          ? list.filter((t) => working.has(t.id.toLowerCase())).map((t) => t.label)
          : list.map((t) => t.label).filter((l) => kindOfLabel(l) === "working");
    };
    const parseStatusTerms = (r: { data: unknown }): { id: string; label: string }[] => {
      const rows = Array.isArray((r.data as { value?: unknown[] })?.value)
        ? ((r.data as { value: unknown[] }).value as Record<string, unknown>[])
        : [];
      const out: { id: string; label: string }[] = [];
      for (const t of rows) {
        const names = t.labels as { name?: string; isDefault?: boolean }[] | undefined;
        const def = Array.isArray(names) ? (names.find((l) => l.isDefault) ?? names[0]) : undefined;
        const name = (def?.name ?? "").trim();
        if (name !== "" && typeof t.id === "string") out.push({ id: t.id, label: name });
      }
      return out;
    };
    // The first load waits for the status vocabulary (the approved
    // default rides it), and in production that read took 2.1 s before
    // any row could be asked for (Ben, 2026-10-12). The first-page
    // pattern applies: LAST visit's vocabulary opens the register at
    // once while the live read refreshes it behind. The CAML filters by
    // label, so a term re-id'd since is harmless; a term renamed since
    // catches up on the next open.
    const readStatusTerms = async (): Promise<void> => {
      if (statusCol === null || statusCol.termSetId === "") return;
      const key = `ltk-docsstatus|${siteKey(app.siteUrl)}|${statusCol.termSetId}`;
      const live = fetchTermsInSet(app.siteUrl, statusCol.termSetId).then((r) => {
        const list = parseStatusTerms(r);
        if (list.length === 0) return false;
        if (!dead) applyStatusTerms(list);
        try {
          localStorage.setItem(key, JSON.stringify(list));
        } catch {
          /* storage full or absent — the next open reads live again */
        }
        return true;
      });
      try {
        const raw = localStorage.getItem(key);
        const cached = raw !== null ? (JSON.parse(raw) as { id: string; label: string }[]) : null;
        if (Array.isArray(cached) && cached.length > 0 && cached.every((t) => typeof t.id === "string" && typeof t.label === "string")) {
          applyStatusTerms(cached);
          return;
        }
      } catch {
        /* an unreadable cache waits for the live read, as before */
      }
      const ok = await live;
      if (!ok) statusTermList.length = 0;
    };

    // The row anatomy (status chip, owner avatar, name cell, column
    // set) lives in registerCells.ts since B1 of the doc-cards plan —
    // the board's documents card renders THE SAME cells, so the look
    // cannot drift between the screen and a card. labelToId is captured
    // by reference: the status-vocabulary read fills it later and every
    // chip painted after that resolves ids.
    const cellCtx: RegisterCellCtx = {
      dict: siteDict,
      states,
      labelToId,
      statusCol,
      myEmail,
      flagsOf: (row) => flagChipText(flagsOnRow(row)),
      revisionOf: (row) => revisionOfRow(row),
    };
    const statusChip = makeStatusChip(cellCtx);

    const kebabCol: ListColumn<DocRow> = {
      key: "kebab",
      label: "",
      width: "34px",
      render: (row) => {
        const b = helpName("doc.register.row.menu", el("button", "app-kebab app-docs-kebab", "⋮") as HTMLButtonElement);
        b.setAttribute("aria-label", "Document actions");
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          openKebab(b, row);
        });
        return b;
      },
    };

    // A7 (feedback round 1): a star on every row — one click to
    // favourite, no kebab; signed-in only (favourites are per person)
    const starCol: ListColumn<DocRow> = {
      key: "star",
      label: "",
      width: "30px",
      render: (row) => {
        const isFav = () => favs.some((f) => f.uniqueId === row.uniqueId);
        const b = helpName("doc.register.row.star", el("button", "app-link app-docs-rowstar", isFav() ? "★" : "☆") as HTMLButtonElement);
        b.type = "button";
        const paint = () => {
          b.textContent = isFav() ? "★" : "☆";
          b.classList.toggle("app-docs-rowstar-on", isFav());
          b.title = isFav() ? "Favourited — click to remove" : "Add to favourites";
          b.setAttribute("aria-label", b.title);
          b.setAttribute("aria-pressed", String(isFav()));
        };
        paint();
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          b.disabled = true;
          void favToggleFor(row)().then(() => {
            b.disabled = false;
            paint();
          });
        });
        return b;
      },
    };

    // the view's own column set beats the library default (Phase 3a —
    // carried by saved views and shared links; [] = default)
    // a view that names columns shows its own; else the person's own
    // set, saved since 2026-11-27; [] = the library default
    const chosenColumns = columnsToShow(bootView, uiState.columns, defaultColsOnPurpose);
    /** Column set for the current width bucket (Vault V3): which
     *  columns is the VIEW's question (the chooser, or what the
     *  libraries in view open with); order, meaning and narrowing are
     *  registerCells' answer. */
    const buildColumns = (): ListColumn<DocRow>[] =>
      buildRegisterColumns(cellCtx, {
        wanted:
          chosenColumns.length > 0
            ? chosenColumns.filter((i) => {
                  if (i === "Modified" || i === VERSION_FIELD || i === NAME_SLOT || i === FLAGS_FIELD || i === LIBRARY_SLOT) return true;
                  const c = dictBy.get(i);
                  return c !== undefined && columnOffered(c);
                })
            : defaultInternals().concat(
                // Modified is appended by NAME only where the
                // DICTIONARY does not govern it — a site that manages
                // Modified as a column (hide/default cells) is obeyed
                // (Ben, 2026-08-14: "it's still appearing")
                dictBy.has("Modified") ? [] : ["Modified"]
              ),
        bucket,
        // a chosen column set carries its own order (the chooser's drag)
        keepOrder: chosenColumns.length > 0,
        // more than one library in view: say which one each row came from
        libraryLabel:
          viewLibs().length > 1
            ? (row) => {
                const lib = byListId.get(row.listId);
                return lib ? lib.config.title || lib.name : "";
              }
            : undefined,
        // …by itself with the DEFAULT columns; with a chosen set Library
        // is a column like any other, shown where it was ticked (report 25)
        libraryAuto: chosenColumns.length === 0,
        libraryCell: (row) => {
          const lib = byListId.get(row.listId);
          return lib ? lib.config.title || lib.name : "";
        },
        trailing: whoId !== "" ? [starCol, kebabCol] : [kebabCol],
      });

    /** Favourite wiring shared by the overlay and the row kebab. */
    const favToggleFor = (row: DocRow) => async (): Promise<boolean> => {
      const next = await toggleFavorite(whoId, {
        uniqueId: row.uniqueId,
        name: row.name,
        ext: row.ext,
        serverUrl: row.serverUrl,
        listId: row.listId,
      });
      if (!dead) {
        favs = next;
        if (favMode) void load(true);
      }
      return next.some((f) => f.uniqueId === row.uniqueId);
    };

    /** Share one document (5I): the permalink opens the app on this
     *  document alone — preview up, details collapsed (the default) —
     *  plus a QR of the same link for print or a wall poster. */
    const openShareDoc = (row: DocRow) => {
      const url = docLinkUrl(row.listId, row.id);
      const dlg = openDialog({
        host: dialogHost,
        title: `Share — ${row.name}`,
        buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-field-hint",
          "Opens JUST this document — full-screen, no navigation: made for reading " +
            "a procedure in the field. Anyone with app access can follow it."
        )
      );
      const linkRow = el("div", "app-docs-sharelink");
      const input = el("input", "app-input") as HTMLInputElement;
      input.readOnly = true;
      input.value = url;
      input.addEventListener("focus", () => input.select());
      const copyBtn = el("button", "app-btn app-btn-primary", "Copy link") as HTMLButtonElement;
      copyBtn.addEventListener("click", () => {
        void navigator.clipboard.writeText(url).then(() => {
          copyBtn.textContent = "Copied ✓";
          window.setTimeout(() => (copyBtn.textContent = "Copy link"), 1500);
        });
      });
      linkRow.append(input, copyBtn);
      dlg.body.appendChild(linkRow);
      // the QR: a scan happens on a PHONE, so it carries the ms-apps
      // deep link that opens Power Apps MOBILE directly (browser users
      // take the text link above — no toggle needed, Ben 2026-08-07)
      const mobileUrl = docLinkUrlMobile(row.listId, row.id);
      const qrLabel = el("div", "app-field-hint", "");
      const qrHost = el("div", "app-docs-shareqr");
      // the copied image IS the displayed canvas: title band + code,
      // ready for a job pack or a laminated poster
      const copyQrBtn = el("button", "app-btn", "Copy QR image") as HTMLButtonElement;
      copyQrBtn.style.display = "none";
      const qrActions = el("div", "app-docs-shareqractions");
      qrActions.appendChild(copyQrBtn);
      dlg.body.append(qrHost, qrActions, qrLabel);
      const stem = row.ext !== "" ? row.name.slice(0, -(row.ext.length + 1)) : row.name;
      copyQrBtn.addEventListener("click", () => {
        const canvas = qrHost.querySelector("canvas");
        if (canvas === null) return;
        canvas.toBlob((blob) => {
          if (blob === null) return;
          void navigator.clipboard
            .write([new ClipboardItem({ "image/png": blob })])
            .then(
              () => {
                copyQrBtn.textContent = "Copied ✓";
                window.setTimeout(() => (copyQrBtn.textContent = "Copy QR image"), 1500);
              },
              () => {
                copyQrBtn.textContent = "Copy not supported here";
              }
            );
        }, "image/png");
      });
      qrLabel.textContent =
        "Scanning opens Power Apps mobile (the app must be installed). If " +
        "LeanBoard is already running, close it first — a scan cannot redirect " +
        "a running app.";
      // the encoder loads on demand — nobody pays its bytes until the
      // first Share
      void import("../../../shared/ui/qr").then(({ qrCanvas }) => {
        if (!qrHost.isConnected) return;
        clear(qrHost);
        const canvas = qrCanvas(mobileUrl !== "" ? mobileUrl : url, stem);
        if (canvas !== null) {
          qrHost.appendChild(canvas);
          copyQrBtn.style.display = "";
        } else {
          copyQrBtn.style.display = "none";
          qrHost.appendChild(
            el("div", "app-field-hint", "The link is too long for a QR code — copy it instead.")
          );
        }
      });
    };

    /** Does this document await an ACTIVITY from the viewer? Opens the
     *  details pane unprompted (Ben, 2026-08-08) — a pending decision
     *  hidden behind a collapsed pane is a prompt nobody hears. Same
     *  pending definition as the overlay's decision zone. */
    const needsMyActivity = (row: DocRow, lib: DocLibrary | null | undefined): boolean => {
      if (isMine(row)) return true; // checked out to me = mid-activity
      if (lifecycleActionsFor(row, lib).some((a) => a.primary)) return true;
      return canMarkReviewedRow(row, lib) && reviewDue(row);
    };
    // ---- document linking (relationships plan L1, rev 2026-08-13) ------
    // The pane only PROVIDES links (editing lives in Edit properties);
    // a click SWITCHES the overlay to the target — same-site targets
    // reopen in their own register, cross-site falls back to the file.
    const linksInternalOf = () =>
      siteDict.columns.find((c) => c.role === "linkedDocuments")?.internal ?? "";
    const docIdInternalOf = () =>
      siteDict.columns.find((c) => c.role === "documentId")?.internal ?? "";

    /** The documents opened THROUGH links, oldest first — "‹ Back to"
     *  walks it (2026-10-26 report 5). A plain open empties it. */
    const viewTrail: DocRow[] = [];
    const backFor = (): { name: string; go: () => void } | undefined =>
      viewTrail.length === 0
        ? undefined
        : {
            name: viewTrail[viewTrail.length - 1].name,
            go: () => {
              const prev = viewTrail.pop();
              if (prev === undefined) return;
              closeViewer?.();
              onRowOpen(prev, { details: true, back: backFor() });
            },
          };
    const switchToLink = (l: DocLink, from: DocRow) => {
      void (async () => {
        const { resolveLinkTarget, resolveLinkUrl } = await import("./docLinks");
        const sameSite = l.site === "" || l.site.toLowerCase() === app.siteUrl.toLowerCase();
        if (sameSite) {
          const t = await resolveLinkTarget(app.siteUrl, l.uid);
          const lib = t !== null ? byListId.get(t.listId.toLowerCase()) : undefined;
          if (t !== null && lib !== undefined) {
            const page = await renderListPage(
              app.siteUrl,
              t.listId,
              buildRenderViewXml({
                idIn: [t.itemId],
                fields: lib.config.columns.filter((c) => c.available).map((c) => c.internal),
                rowLimit: 1,
              })
            );
            const target = page.rows[0];
            if (target !== undefined) {
              closeViewer?.(); // SWITCH, never stack — the trail remembers
              viewTrail.push(from);
              if (viewTrail.length > 10) viewTrail.shift();
              onRowOpen(target, { details: true, back: backFor() });
              return;
            }
          }
        }
        const url = await resolveLinkUrl(l);
        if (url !== "") {
          window.open(url, "_blank", "noopener");
          return;
        }
        const dlg = openDialog({
          host: dialogHost,
          title: "Linked document not found",
          buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }],
        });
        dlg.body.appendChild(
          el(
            "div",
            "app-field-hint",
            `"${l.name || l.uid}" no longer resolves — it may have been deleted or ` +
              "moved between sites. Document Control Health lists dangling links."
          )
        );
      })();
    };

    /** The whole path of a taxonomy value, from the set's cached walk —
     *  null when the column is not a term column, the walk has not
     *  loaded, or the label is ambiguous (two terms of that name). */
    const termPathOf = async (internal: string, value: string): Promise<string[] | null> => {
      const role = dictBy.get(internal)?.role ?? "";
      const setId = role === "orgUnit" ? app.orgSetId : (taxCols.get(internal)?.setId ?? "");
      if (setId === "") return null;
      const walk = await cachedTermPaths(app.siteUrl, setId, 6, 6000);
      const v = value.trim().toLowerCase();
      const hits = walk.nodes.filter((n) => n.labels[n.labels.length - 1].toLowerCase() === v);
      return hits.length === 1 && hits[0].labels.length > 1 ? hits[0].labels : null;
    };

    const linksCtlFor = (row: DocRow) => ({
      internal: linksInternalOf(),
      open: (l: DocLink) => switchToLink(l, row),
      // issue 3: the register scoped to this document's links — the
      // task scope's road (ids per library), with its own chip
      showInRegister: (links: DocLink[]) => void scopeToLinks(row, links),
      // L2: who names this document — the hybrid index/search road
      derived: async () => {
        const internal = linksInternalOf();
        if (internal === "") return { links: [], lagging: false };
        const { inboundFor, inboundAsLink } = await import("./linksIndex");
        const r = await inboundFor(
          app.siteUrl,
          libraries.filter((l) => l.libType !== "template"),
          internal,
          docIdInternalOf(),
          row.uniqueId
        );
        return {
          links: r.entries
            .filter((e) => e.fromUid.toLowerCase() !== row.uniqueId.toLowerCase())
            .map(inboundAsLink),
          lagging: r.road === "search",
        };
      },
    });

    /** The register scoped to a document's links (issue 3): each link's
     *  uid resolves to its item id (the id scope is per library, as the
     *  task scope is); the overlay closes and the chip names the
     *  document. Links to documents this app cannot see are left out
     *  and counted on the status line. */
    const pool = async <T,>(items: T[], limit: number, work: (item: T) => Promise<void>): Promise<void> => {
      let at = 0;
      const worker = async () => {
        while (at < items.length) await work(items[at++]);
      };
      await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    };
    const scopeToLinks = async (from: DocRow, links: DocLink[]): Promise<void> => {
      const map = new Map<string, number[]>();
      let unresolved = 0;
      const seen = new Set<string>();
      await pool(
        links.filter((l) => l.uid !== "" && !seen.has(l.uid.toLowerCase()) && seen.add(l.uid.toLowerCase())),
        6,
        async (l) => {
          const listId = (l.listId || "").toLowerCase();
          if (listId === "" || !byListId.has(listId)) {
            unresolved++;
            return;
          }
          const d = await itemDetails(l.site || app.siteUrl, { id: 0, uniqueId: l.uid, name: l.name, ext: "", serverUrl: "", listId, modified: "", values: {} }).catch(() => null);
          if (!d || d.id <= 0) {
            unresolved++;
            return;
          }
          map.set(listId, [...(map.get(listId) ?? []), d.id]);
        }
      );
      if (dead) return;
      if (map.size === 0) {
        status.textContent = unresolved > 0 ? `None of the ${unresolved} linked document${unresolved === 1 ? "" : "s"} is in a library this register shows.` : "No linked documents to show.";
        return;
      }
      closeViewer?.();
      // the scope IS the question: every standing filter steps aside
      clearNarrowing();
      taskFilter = map;
      taskFilterN = [...map.values()].reduce((a, b) => a + b.length, 0);
      scopeLabel = `Linked to: ${from.name}`;
      paintChips();
      paintTreeSelection();
      void load(true, "linked documents");
      if (unresolved > 0) status.textContent = `${unresolved} linked document${unresolved === 1 ? "" : "s"} not shown — outside the libraries this register sees.`;
    };

    /** The open overlay's close handle — a link click SWITCHES the
     *  overlay, so the incumbent must close first (the docSolo
     *  stacking lesson). */
    let closeViewer: (() => void) | null = null;

    const onRowOpen = (row: DocRow, openOpts?: { details?: boolean; back?: { name: string; go: () => void } }) => {
      if (openOpts?.back === undefined) viewTrail.length = 0;
      const lib = byListId.get(row.listId) ?? current;
      // the drive is per LIBRARY, and the PDF routes need it — resolve
      // before opening (cached, so only the first open of a library pays)
      void driveIdFor(app.siteUrl, row.listId || lib?.listId || "").then((driveId) => {
        if (dead) return;
        const libStatusCol = lib?.config.columns.find((c) => c.role === "status") ?? null;
        // a previous overlay's repaint must not outlive it
        viewerRepaints.clear();
        // where its review round stands, read behind the open panel
        void loadReviewState(row);
        // A5 (feedback round 1): closing the preview sent the register
        // back to the top — remember every scroll offset in play and put
        // it back once the overlay is gone
        const scrolled: { el: Element | Window; top: number }[] = [{ el: window, top: window.scrollY }];
        for (const e of Array.from(wrap.querySelectorAll<HTMLElement>("*"))) if (e.scrollTop > 0) scrolled.push({ el: e, top: e.scrollTop });
        closeViewer = openDocViewer({
          previewReadout: superHere(),
          onClose: () => {
            requestAnimationFrame(() => {
              for (const s of scrolled) {
                if (s.el === window) window.scrollTo({ top: s.top });
                else (s.el as HTMLElement).scrollTop = s.top;
              }
            });
          },
          site: app.siteUrl,
          row,
          driveId,
          libraryName: lib ? lib.config.title || lib.name : "",
          // what SharePoint lets this person do in the library — a
          // view-only reader (Restricted View) gets SharePoint's own
          // viewer, no download, and the current version in place of
          // a history that would be refused (issues 7, 14, 15)
          perms: permsOf((lib?.listId ?? row.listId).toLowerCase()) ?? null,
          // collapsed is the default (5I) — a task-list open, or a
          // document this user holds, arrives with work to do
          detailsOpen: openOpts?.details ?? needsMyActivity(row, lib),
          back: openOpts?.back,
          // the full term path for the organisation and process columns
          // (2026-10-26 report 2: "the site as well as the department")
          pathOf: termPathOf,
          share: () => openShareDoc(row),
          // a reader proposes a tag from here (issue 2)
          suggestTag: tagsColOf() !== null ? () => openSuggestTag(row) : undefined,
          // …or flags the document for review (issue 23)
          flags: { chip: () => flagChipText(flagsOnRow(row)), raise: () => openFlagRow(row), show: () => openFlagsForRow(row) },
          askToWork: lib?.libType === "working",
          // details pane (Vault V4): the register's fields, never
          // SharePoint's plumbing — exactly the available-ticked columns
          // labels from the DICTIONARY first (2026-11-11): the pane's
          // column list comes from it, and a library whose stored
          // column list was short named its columns raw
          labels: paneLabels(lib?.config.columns ?? [], siteDict),
          linkColumns: (lib?.config.columns ?? [])
            .filter((c) => c.role === "linkedDocuments")
            .map((c) => c.internal),
          // R6: date columns render in the one app format, from raw ISO
          dateColumns: siteDict.columns.filter((c) => isDateColumn(c)).map((c) => c.internal),
          // Part II S2: the type's non-hidden columns, under their
          // sub-headings — same sections the add and edit dialogs show
          sections: lib && siteDict.columns.length > 0 ? dialogSections(siteDict, lib.libType) : undefined,
          // O2: the mapped roles — the pane's identity line, the
          // owner/approver collapse, the review hint, the flag chips
          roles: Object.fromEntries(
            siteDict.columns.filter((c) => c.role !== "").map((c) => [c.internal, c.role])
          ),
          // L1: link clicks switch the overlay (editing lives in
          // Edit properties); L2 adds the derived inbound view
          links: linksCtlFor(row),
          // version OPEN links are owner/controller-only (Ben,
          // 2026-08-13) — read per paint, a command can change either
          versionLinks: () => {
            const g = lifecycleGatesFor(row);
            return g.isOwner || g.isAdmin;
          },
          // shown the draft of a revision: say which version is in force
          revisionOf: () => revisionOfRow(row),
          // approved here, not published in SharePoint (issue 3,
          // 2026-12-21): the row's word is a candidate, a direct read of
          // the file confirms it, and its owner, its approvers and a
          // controller may publish it from here
          unpublished: () => {
            if (!unpublishedRow(stageOfRow(row), row.values["_ModerationStatus"] ?? "")) return null;
            const g = lifecycleGatesFor(row);
            return {
              confirm: async () => {
                const m = await import("./publishRead");
                return (await m.isPublished(app.siteUrl, row.serverUrl)) === false && (await m.onlyAccessChanged(app.siteUrl, row.listId, row.id)) === false;
              },
              mayPublish: g.isOwner || g.isApprover || g.isAdmin,
              publish: async () => {
                const r = await (await import("./publishAgain")).publishAgain({ site: app.siteUrl, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: "Published" });
                if (r.ok) {
                  row.values["_ModerationStatus"] = "Approved";
                  void load(true);
                }
                return r;
              },
            };
          },
          // dictionary order — the same order the add form uses,
          // adjustable under Settings → Documents → Document columns
          columns: lib
            ? siteDict.columns.length > 0
              ? dialogSections(siteDict, lib.libType).flatMap((s) => s.columns)
              : sortByDictionary(
                  lib.config.columns.filter((c) => c.available).map((c) => c.internal),
                  [...dictBy.keys()]
                )
            : undefined,
          // a getter, read on every details repaint: a lifecycle command
          // rewrites the status while the overlay is open, and the chip
          // must follow the buttons (Ben, 2026-08-04)
          statusValue: libStatusCol
            ? () => row.values[libStatusCol.internal] ?? ""
            : "",
          statusChipFor: statusChip,
          // the details pane's own repaint (chip + properties + version
          // history) — fired by refreshRow alongside the button repaints
          register: (repaint) => {
            viewerRepaints.add(repaint);
          },
          favorite:
            whoId === ""
              ? null
              : {
                  isFav: () => favs.some((f) => f.uniqueId === row.uniqueId),
                  toggle: favToggleFor(row),
                },
          // passed for every library that could EVER edit — a standard
          // opened as Approved grows its check-out buttons the moment
          // Start revision puts it in a content stage, without a reopen
          control:
            lib != null &&
            (lib.libType === "working" ||
              lib.libType === "revision" ||
              lib.libType === "standard")
              ? {
                // read live: a command run behind the overlay has to
                // move these buttons too
                state: () => ({
                  checkedOut: (row.checkoutName ?? "") !== "",
                  mine: isMine(row),
                  by: row.checkoutName ?? "",
                  canEdit: canEditContent(lib, row),
                  canProps: canEditProps(row, lib),
                  canReplace: canReplaceContent(row, lib),
                }),
                register: (repaint) => {
                  viewerRepaints.add(repaint);
                },
                checkOut: () => runCommand("out", row),
                checkIn: () => openCheckIn(row),
                discard: () => openDiscard(row),
                editProps: () => openEditPropertiesRow(row),
                replace: () => openReplaceContentRow(row),
                editUrl: editSourceUrl(row),
              }
            : null,
          lifecycle:
            lib?.libType === "standard"
              ? {
                  // why no decision is offered, when there is a reason
                  // worth saying (issue 8)
                  blocked: () => {
                    const g = lifecycleGatesFor(row);
                    return stageOfRow(row) === "inOwnerApproval" && g.ownerOutsidePool === true
                      ? "You are the named owner but not in the owners & approvers group, so SharePoint would refuse your approval — ask a document controller to add you to the group."
                      : "";
                  },
                  notes: () => reviewNotes(row),
                  // requests on this document that wait on the viewer
                  // (2026-12-06, issue 2): answered here, where the
                  // message's link lands, with the answers Document
                  // tasks gives
                  requests: () =>
                    (waitingRequests.get(reqKey(row)) ?? []).map((req) => {
                      const seat = req.kind === "reviewer";
                      // the document follows (its grant changed), then
                      // the cards and the tasks count
                      const done = () => void refreshRow(row).then(() => refreshWaitingRequests(row));
                      return {
                        key: req.id,
                        ...requestWords(req, req.when !== "" ? formatWhen(req.when) : ""),
                        hint: !seat && revEditorsInternal === "" ? GRANT_COLUMN_HINT : "",
                        answer: seat
                          ? { label: "Let them in", run: (ui: RequestUi) => void letReviewerIn(req, ui, done) }
                          : revEditorsInternal !== ""
                            ? { label: "Approve…", run: () => openApproveFor(req, row, done) }
                            : null,
                        decline: () => openDeclineFor(req, done),
                      };
                    }),
                  // Word's own view of the document: where tracked
                  // changes can be seen (report 17) — view, never edit
                  wordUrl: () =>
                    new Set(["docx", "docm", "doc"]).has(row.ext) && row.uniqueId !== ""
                      ? `${app.siteUrl}/_layouts/15/Doc.aspx?sourcedoc={${row.uniqueId}}&action=view`
                      : "",
                  actions: () => [
                    ...lifecycleActionsFor(row, lib).map((c) => ({
                      key: c.key,
                      label: c.label,
                      primary: c.primary,
                      card: c.card,
                    })),
                    // primary exactly when due (R5): the task-panel row
                    // lands here and the decision zone must offer the
                    // job the row promised
                    ...(canMarkReviewedRow(row, lib)
                      ? [{ key: "markReviewed", label: "Mark reviewed…", primary: reviewDue(row) }]
                      : []),
                    ...(canCancelRevision(row, lib)
                      ? [{ key: "cancelRevision", label: "Cancel revision…", primary: false }]
                      : []),
                    // the not-named user's one door (5G2) — offered
                    // exactly where the lifecycle offers nothing
                    ...(canRequestAccess(row, lib)
                      ? [{ key: "requestAccess", label: requestAccessLabel(row), primary: false }]
                      : []),
                    // a live grant the viewer may end early (5G3)
                    ...(canRevokeAccess(row, lib)
                      ? [{ key: "revokeAccess", label: "Revoke edit access…", primary: false }]
                      : []),
                    // the grantee's own exit while the grant is UNUSED —
                    // once revising, Discard check-out is the road out
                    ...(discardEndsMyGrant(row) && !isMine(row)
                      ? [{ key: "endMyAccess", label: "End my edit access…", primary: false }]
                      : []),
                  ],
                  run: (key) => {
                    if (key === "markReviewed") {
                      openMarkReviewedRow(row);
                      return;
                    }
                    if (key === "cancelRevision") {
                      openCancelRevisionRow(row);
                      return;
                    }
                    if (key === "requestAccess") {
                      openRequestAccessRow(row);
                      return;
                    }
                    if (key === "revokeAccess") {
                      openRevokeAccessRow(row);
                      return;
                    }
                    if (key === "endMyAccess") {
                      openEndMyAccess(row);
                      return;
                    }
                    const cmd = lifecycleActionsFor(row, lib).find((c) => c.key === key);
                    if (cmd !== undefined) runLifecycle(row, cmd);
                  },
                  register: (repaint) => {
                    viewerRepaints.add(repaint);
                  },
                }
              : null,
        });
        // arm the request-access button with this user's live request
        // state — the repaint set was just cleared and re-registered
        if (canRequestAccess(row, lib)) void refreshRequestState(row);
        // …and an owner's or admin's popup shows the requests waiting
        // on them (walk item 1: a fresh read, never the tasks count's)
        if (mayAnswerRequests(row, lib)) void refreshWaitingRequests(row);
        // standards: one arming read so gates see EVERY gate column —
        // the register feed deliberately carries only some of them (the
        // grant column would be lookup thirteen); no badge churn
        if (lib?.libType === "standard") void refreshRow(row, false);
      });
    };

    // ---- the register: one host, two views (Vault V3) ------------------
    // Sort and the Modified window are server-side; switching view or
    // density rebuilds the component and re-seats the loaded rows.
    const listHost = el("div", "app-docs-registerhost");
    main.appendChild(listHost);
    // every row is rendered by the browse feed, so the chosen sort always
    // applies — there is no relevance order left to preserve
    let sort: { key: string; asc: boolean } = stashedSort ?? { key: "modified", asc: false };
    const serverSorted = () => sort.key === "name" || sort.key === "modified";
    /** B2: order the loaded rows by a dictionary column — the ISO twin
     *  for dates, the display text otherwise; blanks last. */
    const clientSorted = (rows: DocRow[]): DocRow[] => {
      if (serverSorted()) return rows;
      const key = sort.key;
      const val = (r: DocRow) => (r.values[`${key}.`] ?? r.values[key] ?? "").trim();
      const dir = sort.asc ? 1 : -1;
      return [...rows].sort((a, b) => {
        const va = val(a);
        const vb = val(b);
        if (va === "" && vb === "") return 0;
        if (va === "") return 1;
        if (vb === "") return -1;
        return va.localeCompare(vb, undefined, { numeric: true, sensitivity: "base" }) * dir;
      });
    };
    let lastTotal: number | null = null;
    /** The last load's timing readout (Ben, 2026-10-12): where the
     *  seconds went, on the status line; call-by-call in its tooltip. */
    let loadNote = "";
    let loadDetail = "";
    let viewMode: "list" | "tiles" = uiState.viewMode === "tiles" ? "tiles" : "list";
    let density: "comfortable" | "compact" =
      uiState.density === "compact" ? "compact" : "comfortable";
    let bucket: WidthBucket = "full";

    const emptyExtra = (): HTMLElement | null => {
      if (!narrowed()) return null;
      const b = el("button", "app-btn app-docs-clearfilters", "Clear all filters") as HTMLButtonElement;
      b.addEventListener("click", () => {
        clearNarrowing();
        paintTreeSelection();
        paintChips();
        void load(true);
      });
      return b;
    };

    let list: DocList<DocRow>;
    const buildRegister = () => {
      const prev: DocRow[] = list !== undefined ? list.rows() : [];
      list?.destroy();
      // a phone is always the list (Tranche D): tiles need width
      list =
        viewMode === "tiles" && bucket !== "phone"
          ? mountDocTiles(listHost, {
              onRow: onRowOpen,
              onNearEnd: () => void loadMore(),
              emptyText: favMode
                ? "No favourites yet — open a document's ⋮ menu and choose ☆ Add to favourites."
                : "No documents here yet.",
              emptyExtra,
              statusChip: statusCol ? statusChip : null,
              statusColumn: statusCol?.internal ?? "",
              typeColumn: internalForRole("docType"),
              thumbUrlFor: (row) => tileThumbFor(app.siteUrl, row),
            })
          : mountDocList<DocRow>(listHost, {
              columns: buildColumns(),
              onRow: onRowOpen,
              onNearEnd: () => void loadMore(),
              emptyText: favMode
                ? "No favourites yet — open a document's ⋮ menu and choose ☆ Add to favourites."
                : "No documents here yet.",
              emptyExtra,
              sort,
              onSort: (key) => {
                sort = sort.key === key ? { key, asc: !sort.asc } : { key, asc: key !== "modified" };
                buildRegister();
                // B2: name and Modified sort on the server (a reload);
                // any other column sorts what is loaded, in place
                if (serverSorted()) void load(true, "sort");
                else {
                  list.setRows(clientSorted(list.rows()));
                  paintStatus(lastTotal, "");
                }
              },
              density,
              // every column keeps a floor at EVERY width: a wide pane with
              // few columns never reaches it, a narrower pane with many
              // scrolls sideways instead of squeezing (issue 25)
              minColumnPx: 120,
            });
      if (prev.length > 0) list.setRows(prev);
    };
    buildRegister();
    /** The register has callouts; its phone layout has none. */
    const sayHelp = (): void => (phone ? helpNone(wrap) : helpSurface("doc.register", wrap));
    sayHelp();
    const loadedRows = (): DocRow[] => list.rows();

    const paintSeg = () => {
      segList.classList.toggle("app-docs-segbtn-on", viewMode === "list");
      segTiles.classList.toggle("app-docs-segbtn-on", viewMode === "tiles");
      segList.setAttribute("aria-pressed", String(viewMode === "list"));
      segTiles.setAttribute("aria-pressed", String(viewMode === "tiles"));
    };
    paintSeg();
    segList.addEventListener("click", () => {
      if (viewMode === "list") return;
      viewMode = "list";
      persistUi({ viewMode });
      paintSeg();
      buildRegister();
    });
    segTiles.addEventListener("click", () => {
      if (viewMode === "tiles") return;
      viewMode = "tiles";
      persistUi({ viewMode });
      paintSeg();
      buildRegister();
    });

    // width buckets: the pane, not the window — the hub splits the screen.
    // The PHONE call reads the whole register (wrap); the column buckets
    // read the list pane (main), which the folders pane narrows. One
    // relayout reads both: hiding the folders pane on the phone call
    // changes main's width, and a pane that was already hidden (the B5
    // pref) would otherwise never re-fire for main.
    const bucketFor = (w: number): WidthBucket =>
      w < 380 ? "narrow" : w < 560 ? "mid" : "full";
    const relayout = () => {
      const ww = wrap.clientWidth;
      const mw = main.clientWidth;
      if (ww === 0 && mw === 0) return;
      const p = isPhoneWidth(ww);
      if (p !== phone) {
        phone = p;
        wrap.classList.toggle("app-docs-phone", phone);
        sayHelp();
        paintPhoneFilters();
      }
      const b: WidthBucket = phone ? "phone" : bucketFor(mw);
      if (b !== bucket) {
        const wasPhone = bucket === "phone";
        bucket = b;
        // tiles ignore the column buckets — but the phone forces the list
        if (viewMode === "list" || wasPhone || phone) buildRegister();
      }
    };
    const ro = new ResizeObserver(() => relayout());
    ro.observe(wrap);
    ro.observe(main);
    innerCleanups.push(() => ro.disconnect());

    // ---- document control (Phase 4B): the commands -----------------------
    // Check-out, check-in and discard. Three rules hold the whole thing
    // together: only libraries meant to be worked on offer them; only
    // SharePoint decides whether the write lands; and afterwards the row
    // is re-read from list REST, never from the index, because the index
    // lags and a command's own result must not be a guess.
    // (The shared state — permsByLib, permsReady, dialogHost — lives up
    // near the top of the mount: the toolbar's Add button reads it
    // synchronously long before this section runs.)

    /** Re-read one document's live state — check-out, status, the gate
     *  columns — and repaint just it. A full reload would lose the
     *  scroll position and re-ask for everything, to answer a question
     *  about one row. One list-door call since 5B: lifecycle commands
     *  change status and version, not only the check-out. */
    const refreshRow = async (row: DocRow, withBadge = true) => {
      // ONLY columns this library carries — an uncarried field is a
      // guaranteed RLDAS 400, and a silently failed refresh left the
      // overlay painting the old stage (Ben, 2026-08-04)
      const carried = new Set(
        (byListId.get(row.listId)?.config.columns ?? []).map((c) => c.internal)
      );
      const fields = [
        statusInternal,
        ownerInternal,
        approversInternal,
        reviewersInternal,
        revEditorsInternal,
      ].filter((f) => f !== "" && carried.has(f));
      fields.push("CheckoutUser");
      // the version tells a revision of an approved document from a draft
      // never approved (docs/inForce.ts)
      fields.push(VERSION_FIELD);
      // a freshly created grant column may exist on the LIST before the
      // library CONFIG learns it — for standards, ask for it anyway and
      // fall back to carried-only if the optimistic guess 400s (a stale
      // config must not hide a live grant from its grantee)
      const lib = byListId.get(row.listId);
      const optimistic =
        lib?.libType === "standard" &&
        revEditorsInternal !== "" &&
        !fields.includes(revEditorsInternal)
          ? [...fields, revEditorsInternal]
          : fields;
      let page: Awaited<ReturnType<typeof renderListPage>>;
      try {
        page = await renderListPage(
          app.siteUrl,
          row.listId,
          buildRenderViewXml({ idIn: [row.id], fields: optimistic, rowLimit: 1 })
        );
        // a refused feed answers with its reason, it does not throw: the
        // screen stayed on the old stage (2026-12-31)
        if (page.error !== "") throw new Error(page.error);
        if (optimistic !== fields) fields.push(revEditorsInternal);
      } catch (e) {
        // unread after all: the row stays as it was painted
        page =
          optimistic === fields
            ? { rows: [], next: "", error: String(e) }
            : await renderListPage(app.siteUrl, row.listId, buildRenderViewXml({ idIn: [row.id], fields, rowLimit: 1 }));
      }
      const fresh = page.rows[0];
      if (fresh !== undefined) {
        row.checkoutName = fresh.checkoutName ?? "";
        row.checkoutEmail = fresh.checkoutEmail ?? "";
        for (const f of fields) {
          if (f === "CheckoutUser") continue;
          row.values[f] = fresh.values[f] ?? "";
          const emailKey = `${f}#email`;
          for (const key of [emailKey, `${f}#termid`, `${f}#nomail`]) {
            if (fresh.values[key] !== undefined) row.values[key] = fresh.values[key];
            else delete row.values[key];
          }
        }
      }
      // superseded / obsolete / draft while "Show only approved" holds:
      // the row leaves the list, as a refresh would do (2026-10-26
      // report 7) — unless a task or link scope is showing it on purpose
      const stage = stageOfRow(row);
      // …by the ONE rule (`applyNonCurrent`, docs/inForce.ts). Until
      // 2026-12-25 this asked for "approved" by name, so opening the
      // draft of a revision, which the list keeps on purpose, dropped it
      // from the list and called it "no longer approved"
      if (lib?.libType === "standard" && stage !== "" && applyNonCurrent([row]).length === 0 && list !== null && list.rows().includes(row)) {
        list.setRows(list.rows().filter((r) => r !== row));
        status.textContent = `“${row.name}” is now ${stage === "superseded" ? "superseded" : stage === "obsolete" ? "obsolete" : "no longer approved"} — untick “Show only approved” in ⋮ to see it.`;
      } else list?.setRows(list.rows());
      for (const rp of viewerRepaints) rp();
      // a command just ran: where the review round stands may have moved
      // (the reviewer's own "Review complete" above all)
      if (withBadge) void loadReviewState(row);
      // a command that changes checkout state changes the My tasks count
      // (skipped for the overlay-open arming read, which changed nothing)
      if (withBadge) refreshTasksBadge();
    };

    const commandFailed = (what: string, why: string) => {
      const dlg = openDialog({
        host: dialogHost,
        title: `${what} did not go through`,
        buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }],
      });
      // SharePoint's own sentence, not the JSON-inside-JSON it travels in
      // — and Word's lock in plain words (report 14, 2026-11-25)
      const line = el("div", "app-field-hint", why !== "" ? spErrorText(why) : "SharePoint refused it without saying why.");
      dlg.body.appendChild(line);
      if (why !== "") {
        void import("./bracket").then(({ plainRefusal }) => plainRefusal(why)).then((words) => {
          if (line.isConnected) line.textContent = words;
        }).catch(() => undefined);
      }
    };

    /**
     * What SharePoint says about this file RIGHT NOW. The register's row
     * is a snapshot: the document may have been checked in from Office,
     * or the check-out discarded in SharePoint, since it was painted —
     * and acting on the snapshot is what produced "the file is not
     * checked out" against a button that offered to check it in (Ben,
     * 2026-08-03). Every command asks first.
     */
    const liveCheckout = async (row: DocRow): Promise<"none" | "held" | "unknown"> => {
      const info = await fetchFileInfo(app.siteUrl, row.serverUrl);
      if (!info.ok) return "unknown";
      const t = Number(((info.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2);
      return t === 2 ? "none" : "held";
    };

    const staleNotice = async (row: DocRow, what: string) => {
      await refreshRow(row);
      const dlg = openDialog({
        host: dialogHost,
        title: `${what} is no longer available`,
        buttons: [{ label: "OK", kind: "secondary", onClick: () => dlg.close() }],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-field-hint",
          "SharePoint says this document is not checked out any more — someone may have " +
            "checked it in, or it was done from Office. The register has been brought up to date."
        )
      );
    };

    /** Someone else holds the document: who, and what can be done. */
    const heldNotice = (row: DocRow) => {
      const who = (row.checkoutName ?? "") !== "" ? (row.checkoutName ?? "") : (row.checkoutEmail ?? "");
      const dlg = openDialog({
        host: dialogHost,
        title: who !== "" ? `Checked out to ${who}` : "Checked out to someone else",
        buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }],
      });
      dlg.body.appendChild(
        el("div", "app-field-hint", "Ask them to check it in. A document controller can discard their check-out.")
      );
    };

    const runCommand = async (
      kind: "out" | "undo",
      row: DocRow
    ): Promise<void> => {
      // ask SharePoint what is true before acting on a painted row
      const live = await liveCheckout(row);
      if (kind === "undo" && live === "none") {
        await staleNotice(row, "Discard");
        return;
      }
      if (kind === "out" && live === "held") {
        // the panel and the row repaint with the lock and the name, so
        // the button that failed is gone (2026-11-23 report 8)
        await refreshRow(row);
        if (isMine(row)) return; // already mine: the repaint says it all
        heldNotice(row);
        return;
      }
      const res =
        kind === "out"
          ? await checkOutFile(app.siteUrl, row.serverUrl)
          : await undoCheckOut(app.siteUrl, row.serverUrl);
      if (!res.ok) {
        commandFailed(kind === "out" ? "Check-out" : "Discard", res.status);
        return;
      }
      await refreshRow(row);
      // a GRANTEE's discard ends their own grant with it (Ben,
      // 2026-08-06): self out of the column, seat released unless
      // another live grant needs it. The discard already landed, so a
      // failure here warns rather than undoes anything.
      if (kind === "undo" && discardEndsMyGrant(row)) {
        const { endOwnGrant } = await import("./accessRequests");
        const warn = await endOwnGrant({
          site: app.siteUrl,
          row,
          revEditorsInternal,
          myEmail,
          myName: currentViewer()?.name ?? "",
          current: grantEmails(row),
        }).catch((e) => `Your edit access was not ended: ${String(e).slice(0, 200)}`);
        if (warn !== "") commandFailed("Ending edit access", warn);
        await refreshRow(row);
      }
    };
    /** Discarding on a granted standard where I am a grantee (but not
     *  the owner/an admin — their check-outs are ordinary work). */
    const discardEndsMyGrant = (row: DocRow): boolean => {
      const lib = byListId.get(row.listId);
      if (lib?.libType !== "standard" || revEditorsInternal === "" || myEmail === "") return false;
      if (!grantEmails(row).includes(myEmail)) return false;
      const g = lifecycleGatesFor(row);
      return !g.isOwner && !g.isAdmin && !g.isApprover;
    };

    /** Check-in asks for a comment and REQUIRES it (Ben, 2026-08-03):
     *  the entry an auditor reads is worth more than a keystroke saved,
     *  so the button stays disabled until there is something to read. */
    const openCheckIn = (row: DocRow) => {
      let major = false;
      const comment = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
      comment.rows = 3;
      comment.placeholder = "What changed?";
      // a draft standard checks in and goes straight to Submit for
      // review in one flow (issue 4: fewer draft versions, one road)
      const ciLib = byListId.get(row.listId);
      const submitReviewCmd = lifecycleActionsFor(row, ciLib).find((c) => c.key === "submitReview") ?? null;
      const checkIn = async (thenSubmit: boolean) => {
        const text = comment.value.trim();
        if (text === "") return;
        dlg.close();
        if ((await liveCheckout(row)) === "none") {
          await staleNotice(row, "Check-in");
          return;
        }
        const { checkInStamped } = await import("./versionStamp");
        const res = await checkInStamped({ site: app.siteUrl, listId: row.listId, itemId: row.id, serverUrl: row.serverUrl, comment: text, words: text, major });
        if (!res.ok) {
          commandFailed("Check-in", res.status);
          if (res.late !== undefined) await refreshRow(row);
          return;
        }
        await refreshRow(row);
        if (thenSubmit && submitReviewCmd !== null) runLifecycle(row, submitReviewCmd);
      };
      const dlg = openDialog({
        host: dialogHost,
        title: `Check in ${row.name}`,
        help: helpPopup("doc.checkin"),
        buttons: [
          { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
          ...(submitReviewCmd !== null
            ? [{ label: "Check in & submit for review", kind: "secondary" as const, onClick: () => void checkIn(true) }]
            : []),
          {
            label: "Check in",
            kind: "primary",
            onClick: () => void checkIn(false),
          },
        ],
      });
      // both check-in buttons wait for the comment (2026-11-22: the
      // "& submit" one did nothing when pressed without it)
      const waits = Array.from(dlg.root.querySelectorAll<HTMLButtonElement>(".ltk-dialog-footer .ltk-btn")).filter((b) => /^Check in/.test(b.textContent ?? ""));
      const sync = () => {
        const empty = comment.value.trim() === "";
        for (const b of waits) {
          b.disabled = empty;
          b.title = empty ? "Still needed: Comment" : "";
        }
      };
      comment.addEventListener("input", sync);
      sync();
      helpName("doc.checkin.comment", comment);
      if (submitReviewCmd !== null && waits.length > 1) helpName("doc.checkin.submit", waits[0]);
      const kinds = helpName("doc.checkin.kind", el("div", "app-docs-cikinds"));
      for (const opt of [
        { label: "Minor version — still a draft", value: false },
        { label: "Major version", value: true },
      ]) {
        const wrap = el("label", "app-docs-check");
        const radio = el("input", "") as HTMLInputElement;
        radio.type = "radio";
        radio.name = "ltk-checkin-kind";
        radio.checked = opt.value === major;
        radio.addEventListener("change", () => {
          major = opt.value;
        });
        wrap.append(radio, document.createTextNode(` ${opt.label}`));
        kinds.appendChild(wrap);
      }
      const ciLabel = el("div", "app-field-label", "Comment");
      ciLabel.title = "The comment is the version's audit entry.";
      ciLabel.appendChild(requiredMark());
      dlg.body.append(ciLabel, comment, kinds);
      if (submitReviewCmd === null && ciLib?.libType === "standard") {
        // UAT DOC-034 (2026-10-26): the one-flow button is for a DRAFT
        // standard you own — say why it is missing instead of nothing
        const stage = stageOfRow(row);
        const words: Record<string, string> = {
          draft: "a draft",
          inReview: "in review",
          inApproval: "in approval",
          inOwnerApproval: "in owner approval",
          approved: "approved",
          superseded: "superseded",
          obsolete: "obsolete",
        };
        const why =
          stage === ""
            ? "the status column is not mapped for this library"
            : stage === "draft"
              ? "it is offered to the document's named owner, and you are not named"
              : `the document is ${words[stage] ?? stage} — Submit for review belongs to a draft`;
        dlg.body.appendChild(el("div", "app-field-hint", `"Check in & submit for review" is not offered here: ${why}.`));
      }
      comment.focus();
    };

    /** Discarding destroys the edits made under the check-out and
     *  SharePoint keeps no copy — so it confirms, and says that. */
    const openDiscard = (row: DocRow) => {
      const dlg = openDialog({
        host: dialogHost,
        title: `Discard your check-out of ${row.name}?`,
        buttons: [
          { label: "Keep it checked out", kind: "secondary", onClick: () => dlg.close() },
          {
            label: "Discard",
            kind: "danger",
            onClick: () => {
              dlg.close();
              void runCommand("undo", row);
            },
          },
        ],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-field-hint",
          "Everything changed since the check-out is lost. SharePoint keeps no copy of it."
        )
      );
      if (discardEndsMyGrant(row)) {
        dlg.body.appendChild(
          el(
            "div",
            "app-field-hint",
            "This also ENDS your edit access on this document — request again if you need another go."
          )
        );
      }
    };

    // ---- kebab menu ----------------------------------------------------
    // the row ⋮, the register ⋮ and the saved views are the shared menu
    // (app/src/menu.ts — issue review 2026-12-02, issue 2). `menu` here
    // is the FILTER PANE alone: a pane, not a menu, placed by the rule.
    innerCleanups.push(() => closeMenus());
    let menu: HTMLElement | null = null;
    const closeMenu = () => {
      menu?.remove();
      menu = null;
    };
    const onMenuPointer = (e: PointerEvent) => {
      if (menu && !menu.contains(e.target as Node)) closeMenu();
    };
    document.addEventListener("pointerdown", onMenuPointer);
    innerCleanups.push(() => document.removeEventListener("pointerdown", onMenuPointer));
    // Escape cascade (Vault V5): an open menu/popover eats Escape before
    // any overlay behind it — capture phase, so it runs first
    const onMenuKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menu) {
        e.stopPropagation();
        closeMenu();
      }
    };
    document.addEventListener("keydown", onMenuKey, true);
    innerCleanups.push(() => document.removeEventListener("keydown", onMenuKey, true));
    const openKebab = (anchor: HTMLElement, row: DocRow) => {
      closeMenu(); // the filter pane, if it is open
      const entries: MenuEntry[] = [];
      let handle: MenuHandle | null = null;
      // a divider only lands between non-empty groups
      let afterSep = true;
      const item = (label: string, onPick: (() => void) | null, hint = "") => {
        entries.push({ label, run: () => onPick?.(), disabled: onPick === null, title: hint });
        afterSep = false;
      };
      const lib = byListId.get(row.listId) ?? current;
      // R10 (design review 2026-08-08): grouped, not flat — Open PDF
      // first, then (link/share), (work-on-it + favourites), (review),
      // and the lifecycle transitions LAST behind their own separator.
      // A divider only lands between non-empty groups.
      const divider = () => {
        if (afterSep) return;
        entries.push({ sep: true });
        afterSep = true;
      };
      // readers get the PDF rendering, never the editable source.
      // A LINK, not a button running window.open: `window.open("",
      // "_blank", "noopener")` returns null — that is what noopener
      // means — so the old handler had nothing to point at, and the
      // retry that fired when the drive resolved was no longer a user
      // gesture, so the popup blocker ate it and the item did nothing
      // (Ben, 2026-08-02). The link carries the site-scoped viewer URL
      // immediately and upgrades to the converted-PDF one when the drive
      // resolves — a cached lookup, so normally before the click.
      const rowPerms = permsOf((lib?.listId ?? row.listId).toLowerCase()) ?? null;
      const viewOnly = rowPerms !== null && !rowPerms.open;
      let bestPdf = viewOnly && row.ext !== "pdf" ? viewerPageUrl(app.siteUrl, row) : pdfViewUrlFor(app.siteUrl, "", row);
      const openPdf = el("a", "app-cp-menu-item", viewOnly ? "Open in viewer ↗" : "Open PDF ↗") as HTMLAnchorElement;
      openPdf.href = bestPdf;
      openPdf.target = "_blank";
      openPdf.rel = "noopener";
      openPdf.setAttribute("role", "menuitem");
      openPdf.tabIndex = -1;
      openPdf.addEventListener("click", () => handle?.close());
      entries.push({ custom: openPdf });
      afterSep = false;
      void driveIdFor(app.siteUrl, row.listId || lib?.listId || "").then((d) => {
        if (viewOnly && row.ext !== "pdf") return; // the viewer page stays
        bestPdf = pdfViewUrlFor(app.siteUrl, d, row);
        openPdf.href = bestPdf;
      });
      divider();
      item("Copy link", () => {
        void navigator.clipboard.writeText(bestPdf);
      });
      item("Share document…", () => openShareDoc(row));
      divider();
      // work-on-it group — properties, content, check-out, favourites
      if (canEditProps(row, lib)) {
        item("Edit properties…", () => openEditPropertiesRow(row));
      }
      // controllers only (report 28): the name and the one typed date
      if (canRenameRow(row, lib)) item("Rename…", () => openRenameRow(row));
      {
        const dateCol = correctDateCol(row, lib);
        if (dateCol !== "") {
          const title = labelOf(dateCol);
          item(`Correct ${title.charAt(0).toLowerCase()}${title.slice(1)}…`, () => openCorrectDateRow(row));
        }
      }
      if (canReplaceContent(row, lib)) {
        item("Replace content…", () => openReplaceContentRow(row));
      }
      const lcCmds = lifecycleActionsFor(row, lib);
      const revise = lcCmds.find((c) => c.key === "revise");
      if (revise !== undefined) {
        item(`${revise.label}…`, () => runLifecycle(row, revise));
      }
      if (canEditContent(lib, row)) {
        const held = (row.checkoutName ?? "") !== "";
        if (!held) {
          item("Check out", () => void runCommand("out", row));
        } else if (isMine(row)) {
          item("Check in…", () => openCheckIn(row));
          item("Discard check-out", () => openDiscard(row));
        } else {
          item(`Checked out by ${row.checkoutName}`, null, "Only they can check it in");
        }
      }
      if (whoId !== "") {
        const isFav = favs.some((f) => f.uniqueId === row.uniqueId);
        item(isFav ? "★ Remove favourite" : "☆ Add to favourites", () => {
          void favToggleFor(row)();
        });
      }
      divider();
      if (canMarkReviewedRow(row, lib)) {
        item("Mark reviewed…", () => openMarkReviewedRow(row));
      }
      divider();
      // lifecycle TRANSITIONS last, behind their own line — a stage
      // move must never sit shoulder to shoulder with Copy link
      for (const cmd of lcCmds.filter((c) => c.key !== "revise")) {
        item(`${cmd.label}…`, () => runLifecycle(row, cmd));
      }
      if (canCancelRevision(row, lib)) {
        item("Cancel revision…", () => openCancelRevisionRow(row));
      }
      if (afterSep) entries.pop();
      handle = openMenu(anchor, entries, { align: "right" });
    };

    // ---- data flow -----------------------------------------------------
    let generation = 0;
    let inFlight = false;
    let done = false;
    /** A reset asked for while a load was in flight (typing during a
     *  page): replayed when the load finishes, or the keystroke that
     *  landed mid-flight would silently never be queried. */
    let pendingReset = false;
    /** False until the opening load: what is asked before it only sets
     *  what that load will ask for. */
    let opened = false;
    /** Per-library feed state for the browse union (RenderListDataAsStream). */
    interface BrowseFeed {
      listId: string;
      viewXml: string;
      buf: DocRow[];
      next: string;
      done: boolean;
      /** The first (FIRST_PAGE-sized) request has been made. */
      primed?: boolean;
    }
    let feeds: BrowseFeed[] = [];
    /** Library-total for plain browsing ("50 of 150"); null = unknown. */
    let knownTotal: number | null = null;
    /** How many documents match the CURRENT question — null until it
     *  answers, or when the answer would be a floor dressed as a total. */
    let matchTotal: number | null = null;
    /** listId (lowercase) → item ids the index matched inside documents,
     *  resolved once per reset and OR'd into every page's CAML. */
    let contentIds = new Map<string, number[]>();
    /** Honesty about the content half: "" fine, "capped" the index had
     *  more matches than one CAML In can carry, "failed" the index did
     *  not answer (name matching still stands). */
    let contentsNote: "" | "capped" | "failed" = "";

    /**
     * Status values meaning "this is the approved copy", read from the
     * status column's own term set — never typed here. Empty when the
     * set cannot be read, and the register then falls back to hiding
     * non-current rows client-side, which is what it did before.
     */
    let approvedLabels: string[] = [];
    let workingLabels: string[] = [];
    /**
     * The silent status clause ([] when the toggle is off or the status
     * vocabulary could not be read). It applies to EVERY library,
     * working ones included (Ben, 2026-08-03): "only Approved" that
     * quietly excused a library would be answering a different question
     * there — a working library simply shows nothing until its drafts
     * are approved, which is the honest answer.
     */
    /** The term filters as a LIBRARY can take them: each filter's
     *  columns cut to the ones it carries. null = this library cannot
     *  match (a filtered column it lacks — SharePoint would refuse a
     *  query naming it, and the honest answer is no rows; issue 13). */
    const termFiltersFor = (carried: Set<string>): { cols: string[]; labels: string[] }[] | null =>
      // nor can one that does not say which template a document is on
      templateAskOf(presentCols) !== null && templateQuery(carried) === undefined
        ? null
        : termFiltersCarried(
            [
              ...filters.map((f) => ({ cols: f.col === "" ? [...orgCols] : [f.col], labels: [...f.labels] })),
              ...approvedFilterFor(),
            ],
            carried
          );
    // suspended while the task scope holds: task documents are
    // mid-workflow by nature
    const approvedFilterFor = (): { cols: string[]; labels: string[] }[] =>
      onlyApproved && taskFilter === null && statusInternal !== "" && approvedLabels.length > 0
        ? [{ cols: [statusInternal], labels: [...approvedLabels, ...workingLabels] }]
        : [];
    /** What a row's status says (docs/inForce.ts): by its mapped stage,
     *  else by the label's own words. */
    const statusKindOf = (r: DocRow): StatusKind => {
      const stage = stageOfRow(r);
      return stage !== "" ? kindOfStage(stage) : kindOfLabel(statusInternal !== "" ? (r.values[statusInternal] ?? "") : "");
    };
    /** The approved version a row is the revision of, or 0. */
    const revisionOfRow = (r: DocRow): number => revisionOf(statusKindOf(r), r.values[VERSION_FIELD] ?? "");

    /** A term filter keeps only the rows whose term IDS it picked — the
     *  feed was asked by name, and two terms can share one (report 5). */
    const keepsByTerm = (r: DocRow): boolean =>
      filters.length === 0 || matchesTermFilters(r.values, filters.map((f) => ({ cols: f.col === "" ? [...orgCols] : [f.col], ids: f.ids })));
    /** What `applyNonCurrent` reads off a row: a query whose rows go
     *  through it asks for these, or every row reads as having no status. */
    const nonCurrentFields = (carried: Set<string>): string[] => (statusInternal !== "" && carried.has(statusInternal) ? [statusInternal, VERSION_FIELD] : [VERSION_FIELD]);
    const applyNonCurrent = (rows: DocRow[]): DocRow[] => {
      if (!onlyApproved || taskFilter !== null || !statusCol) return rows;
      // "Show only approved" = has an approved version in force
      // (docs/inForce.ts, issue review 2026-12-17, issue 15). The CAML
      // filter asks for the approved AND the working statuses; a working
      // row is kept only where it is the revision of an approved
      // document (version 1.0 or above) — the server cannot tell that
      // from a draft never approved, so it is told apart here, on every
      // road rows arrive by, the count included.
      const vocabulary = approvedLabels.length > 0;
      return rows.filter((r) => {
        const kind = statusKindOf(r);
        // the term set could not be read: every library answered, the
        // working ones too, and a row with no status stays, as before
        if (!vocabulary && kind === "") return true;
        return inForce(kind, r.values[VERSION_FIELD] ?? "");
      });
    };

    let bootNoteShown = opts.bootNote !== undefined && opts.bootNote !== "";
    const paintStatus = (total: number | null, error: string) => {
      lastTotal = total;
      if (bootNoteShown) {
        // the fallback's reason outlives the first load (report 6)
        bootNoteShown = false;
        return;
      }
      const timed = loadNote === "" || !superHere() ? "" : ` · ${loadNote}`;
      status.title = superHere() ? loadDetail : "";
      if (error !== "") {
        status.textContent = `Something refused: ${error}${timed}`;
        return;
      }
      const n = list.count();
      if (n === 0) {
        // an empty answer names the way out rather than dead-ending
        status.textContent =
          (narrowed()
            ? "No documents match — clear filters or change the search."
            : "No documents here yet.") + timed;
        return;
      }
      const docs = (k: number) => `${k} document${k === 1 ? "" : "s"}`;
      // plain browsing shows the LIBRARY total up front (ItemCount), so
      // the number does not creep up as pages load (Ben, 2026-08-02)
      const plainBrowse =
        query.trim() === "" && filters.length === 0 && dateFilters.length === 0 && personFilters.length === 0 && presentCols.length === 0;
      // B2: a client-side sort orders only what has loaded
      const sortNote = !serverSorted() && !done ? ` · sorted by ${colLabel(sort.key)} within the loaded documents` : "";
      const note =
        contentsNote === "capped"
          ? ` · top ${CONTENT_HITS} content matches`
          : contentsNote === "failed"
            ? " · contents search unavailable"
            : "";
      // the counted total wins where it is known: a library's raw
      // ItemCount knows nothing of "Show only Approved"
      const shown = matchTotal ?? total;
      const suffix = plainBrowse ? "" : " matching";
      status.textContent =
        (shown !== null
          ? shown > n
            ? `${docs(n)} of ${shown}${suffix}`
            : `${docs(shown)}${suffix}`
          : // no total known: say what this IS — a running count — rather
            // than dressing "what has loaded" as "what there is" (Ben,
            // 2026-08-08: the header climbed as you scrolled)
            done
            ? `${docs(n)}${suffix}`
            : `${docs(n)} so far`) +
        note +
        timed;
    };

    /**
     * How many documents match the register's current question.
     *
     * RLDAS cannot answer "how many" without returning them, and our
     * filters are CAML (taxonomy labels, date windows), so no OData
     * $count can stand in. This asks the same Where a SECOND time for
     * the CORE fields only — a small payload — which is what makes a
     * header total possible without the reader scrolling to earn it.
     *
     * This is the folder-count query's honest half: one request per
     * library, no per-term tally. The tally was the part that lied
     * (same-named departments merged) and the part that multiplied.
     */
    const refreshMatchTotal = (gen: number) => {
      const libs =
        taskFilter === null
          ? viewLibs()
          : libraries.filter((l) => (taskFilter?.get(l.listId.toLowerCase())?.length ?? 0) > 0);
      if (favMode || libs.length === 0) {
        matchTotal = null;
        return;
      }
      const words = query.trim() === "" ? undefined : query.trim().split(/\s+/);
      void Promise.all(
        libs.filter((lib) => termFiltersFor(new Set(lib.config.columns.map((c) => c.internal))) !== null).map((lib) => {
          const carried = new Set(lib.config.columns.map((c) => c.internal));
          return renderListPage(
            app.siteUrl,
            lib.listId,
            buildRenderViewXml({
              modifiedAfterIso: modifiedIso(),
              modifiedBeforeIso: modifiedBeforeIso(),
              nameWords: words,
              idIn:
                taskFilter?.get(lib.listId.toLowerCase()) ??
                contentIds.get(lib.listId.toLowerCase()) ??
                [],
              termFilters: termFiltersFor(carried) ?? [],
              dateRanges: dateFilters.filter((d) => carried.has(d.col)),
              personFilters: personFilters.filter((p) => carried.has(p.col)),
              presentCols: presentCols.filter((c) => carried.has(c)),
              template: templateQuery(carried),
              // the status column only, and only to feed applyNonCurrent's
              // fallback — everything else the count needs is core
              // …and the version, which the same rule reads
              fields:
                statusInternal !== "" && carried.has(statusInternal) ? [statusInternal, VERSION_FIELD] : [],
              rowLimit: COUNT_CAP,
            })
          );
        })
      ).then((pages) => {
        if (dead || gen !== generation) return;
        // a library past the cap (or one that refused) would report a
        // floor as if it were a total — the running count is honester
        matchTotal =
          pages.some((p) => p.next !== "" || p.error !== "")
            ? null
            : applyNonCurrent(pages.flatMap((p) => p.rows)).length;
        paintStatus(knownTotal, "");
      });
    };

    /** End of a load: drop the lock, then replay a reset that arrived
     *  mid-flight (the caller was turned away to keep one loader). */
    const finish = () => {
      inFlight = false;
      if (pendingReset && !dead) {
        pendingReset = false;
        void load(true, "replayed reset");
      }
    };

    /** What the register asks of each library in view. */
    const buildFeeds = (): BrowseFeed[] => {
      const browseIds = scopeAll ? allListIds : selectedIds;
      const words = query.trim() === "" ? undefined : query.trim().split(/\s+/);
      // under the task filter, the TASK documents' libraries define
      // the scope — whatever was ticked in the nav (a task in an
      // unticked library must still show), and a library holding
      // none contributes no feed (an empty idIn would mean "no
      // constraint" and flood the scope back in)
      const feedIds =
        taskFilter === null
          ? browseIds
          : allListIds.filter((id) => (taskFilter?.get(id.toLowerCase())?.length ?? 0) > 0);
      const canMatch = (id: string): boolean => {
        const lib = byListId.get(id.toLowerCase());
        return termFiltersFor(new Set((lib?.config.columns ?? []).map((c) => c.internal))) !== null;
      };
      return feedIds.filter(canMatch).map((id) => {
        const lib = byListId.get(id.toLowerCase());
        // ONLY the fields the register renders: SharePoint throttles
        // any query touching >12 lookup-type columns (taxonomy and
        // person columns all count — Ben's SPQueryThrottledException,
        // 2026-08-02), so "every available column" is not requestable
        const carried = new Set((lib?.config.columns ?? []).map((c) => c.internal));
        const fieldsFor = (): string[] => {
          const out = new Set<string>();
          // EVERY library in view gets the register's columns, not
          // just the one that happened to be "current" — that test
          // is why a multi-library browse fetched no DMS fields at
          // all and rendered three bare columns (C3).
          const shown =
            chosenColumns.length > 0 ? chosenColumns : defaultInternals();
          for (const internal of shown) {
            // asking a library for a column it does not carry is a
            // guaranteed 400 from RLDAS, so each feed asks only for
            // what its own list actually has
            if (internal !== "Modified" && carried.has(internal)) out.add(internal);
          }
          for (const internal of [statusInternal, ownerInternal]) {
            if (internal !== "" && carried.has(internal)) out.add(internal);
          }
          for (const c of groupBy === "" ? [...orgCols] : [groupBy]) out.add(c);
          // a FILTERED column is fetched even when it is not shown:
          // its term ids are what make the filter exact (report 5)
          for (const f of filters) for (const c of f.col === "" ? [...orgCols] : [f.col]) if (carried.has(c)) out.add(c);
          // the version label, moderation text and check-in comment:
          // every library has them, none is a lookup (issues 7, 19)
          for (const f of KEPT_SYSTEM_FIELDS) out.add(f);
          // who holds it checked out — asked for ONLY where documents
          // can be worked on. It is a person field, so it is a lookup,
          // and this tenant throttles a view past twelve of those
          // (Phase 0). A read-only register pays nothing for 4B.
          const feedLib = byListId.get(id.toLowerCase());
          if (
            feedLib?.libType === "working" ||
            feedLib?.libType === "revision" ||
            // standards too since 5C+: content edits ride check-out
            // while a standard is in a content stage
            feedLib?.libType === "standard"
          ) {
            out.add("CheckoutUser");
          }
          // the approve gate reads the approvers column's EMAILS, so
          // standards feeds carry it (another lookup — scoped to the
          // one library type that needs it, same throttle logic)
          if (
            feedLib?.libType === "standard" &&
            approversInternal !== "" &&
            carried.has(approversInternal)
          ) {
            out.add(approversInternal);
          }
          // the overlay's "Review due" decision (R5) judges the next
          // review date FROM THE ROW — a feed that omits the column
          // leaves reviewDue blind and the prompt silent (Ben's
          // Ship Loader repro, 2026-08-08). A date, not a lookup, so
          // it costs nothing against the throttle.
          if (
            feedLib?.libType === "standard" &&
            reviewInternal !== "" &&
            carried.has(reviewInternal)
          ) {
            out.add(reviewInternal);
          }
          return [...out];
        };
        const viewXml = buildRenderViewXml({
          sortName: sort.key === "name",
          asc: sort.asc,
          modifiedAfterIso: modifiedIso(),
          modifiedBeforeIso: modifiedBeforeIso(),
          nameWords: words,
          idIn: taskFilter?.get(id.toLowerCase()) ?? contentIds.get(id.toLowerCase()) ?? [],
          // the toggle's filter rides silently (Ben, 2026-08-03);
          // a library lacking a filtered column was excluded above
          termFilters: termFiltersFor(carried) ?? [],
          // only bind a date column the library actually carries
          dateRanges: dateFilters.filter((d) => carried.has(d.col)),
          personFilters: personFilters.filter((p) => carried.has(p.col)),
          presentCols: presentCols.filter((c) => carried.has(c)),
              template: templateQuery(carried),
          fields: fieldsFor(),
          rowLimit: PAGE,
        });
        return { listId: id, viewXml, buf: [], next: "", done: false };
      });
    };
    /** The next `target` rows of these feeds, merged in the register's
     *  order. Null = no longer wanted (`still`). */
    const drain = async (from: BrowseFeed[], target: number, still: () => boolean): Promise<{ rows: DocRow[]; error: string } | null> => {
      let error = "";
      const fill = async (f: BrowseFeed) => {
        if (f.done || f.buf.length > 0) return;
        // the opening request is FIRST_PAGE-sized — the cursor
        // resumes normal paging from wherever it stopped
        const xml = f.primed === true ? f.viewXml : clampRowLimit(f.viewXml, FIRST_PAGE);
        f.primed = true;
        const page = await renderListPage(app.siteUrl, f.listId, xml, f.next);
        f.buf.push(...page.rows);
        f.next = page.next;
        if (page.error !== "") {
          error = page.error;
          f.done = true;
        } else if (page.next === "") {
          f.done = true;
        }
      };
      const cmp = browseComparator(sort.key === "name" ? "name" : "modified", sort.asc);
      const rows: DocRow[] = [];
      while (rows.length < target) {
        await Promise.all(from.map(fill));
        if (!still()) return null;
        const i = pickBrowseHead(from.map((f) => f.buf), cmp);
        if (i < 0) break;
        // a row the name matched and the id does not is dropped HERE,
        // so a page still fills with rows that belong
        const head = from[i].buf.shift()!;
        if (keepsByTerm(head)) rows.push(head);
      }
      return { rows, error };
    };
    const drained = (from: BrowseFeed[]) => from.every((f) => f.done && f.buf.length === 0);
    /** The rows on show read again behind the list (Ben, 2026-12-29): as
     *  many as it holds, so nobody is taken back to the first page.
     *  Null = nothing differs, or it could not be read whole. */
    const readRowsAgain = async (): Promise<(() => void) | "again" | null> => {
      const gen = generation;
      const had = [...list.rows()];
      const from = buildFeeds();
      const kept: DocRow[] = [];
      do {
        const got = await drain(from, Math.max(FIRST_PAGE, had.length - kept.length), () => !dead && gen === generation);
        if (got === null || got.error !== "") return null;
        kept.push(...applyNonCurrent(got.rows));
      } while (kept.length < had.length && !drained(from));
      if (list.count() !== had.length) return "again"; // scrolled on meanwhile
      const rows = clientSorted(kept);
      if (sameData(rows, had)) return null;
      return () => {
        feeds = from;
        done = drained(from);
        list.setRows(rows);
        refreshMatchTotal(gen);
        if (knownTotal === null) return paintStatus(null, "");
        void Promise.all((scopeAll ? allListIds : selectedIds).map((id) => listItemCount(app.siteUrl, id))).then((counts) => {
          if (dead || gen !== generation || counts.some((c) => c < 0)) return;
          knownTotal = counts.reduce((x, y) => x + y, 0);
          paintStatus(knownTotal, "");
        });
      };
    };

    /** `why` names the caller on the timing readout (Ben, 2026-10-12:
     *  a second load on every open — which one?). */
    const load = async (reset: boolean, why = ""): Promise<void> => {
      // the list's near-end sentinel is visible on an EMPTY list, so it
      // asked for a page a tenth of a second after opening — a full,
      // unfiltered page across every library, with the real first load
      // waiting behind it (Ben's production tooltip, 2026-10-12: 4.2 s
      // to rows, 10 s of feed). Paging only ever follows a reset.
      if (!opened) return;
      if (inFlight) {
        // a load that is no longer wanted stops at its next page
        // (2026-12-29; it was read to its end first)
        if (reset) {
          pendingReset = true;
          generation++;
        }
        return;
      }
      if (done && !reset) return;
      // favourites are local rows — no query, no paging
      if (favMode) {
        // the names at once, from what was kept; then the columns, read
        // from each favourite's library (Ben, 2026-11-30: a favourite
        // showed its title and nothing else)
        list.setRows(favs.map(bareFavourite));
        done = true;
        status.textContent =
          favs.length === 0
            ? "No favourites yet"
            : `${favs.length} favourite${favs.length === 1 ? "" : "s"}`;
        if (favs.length > 0) {
          const gen = ++generation;
          const shown = chosenColumns.length > 0 ? chosenColumns : defaultInternals();
          const fieldsOf = (listId: string): string[] => {
            const carried = new Set((byListId.get(listId.toLowerCase())?.config.columns ?? []).map((c) => c.internal));
            // only what the register shows, and only what the library
            // carries (an uncarried column is a refused query)
            return [...new Set([...shown, statusInternal, ownerInternal])].filter((c) => c !== "" && c !== "Modified" && carried.has(c));
          };
          void favouriteRows(favs, fieldsOf, (listId, xml) => renderListPage(app.siteUrl, listId, xml)).then(
            (rows) => {
              if (!dead && gen === generation && favMode) list.setRows(rows);
            },
            () => undefined // the names stay: a failed read takes nothing away
          );
        }
        return;
      }
      inFlight = true;
      const gen = reset ? ++generation : generation;
      const t0 = tnow();
      // ---- the instant first paint (slow-wifi work, 2026-08-14) --------
      // The org tree's own pattern applied to rows: the LAST session's
      // first page paints immediately while the live rows refresh in the
      // background. Plain browsing only — search, tasks and favourites
      // always fetch live — and the state key means a changed selection,
      // sort or filter never shows someone else's view.
      const FIRST_CACHE = `ltk-docsfirst|${siteKey(app.siteUrl)}`;
      const cacheEligible = () =>
        query.trim() === "" &&
        taskFilter === null &&
        !favMode &&
        dateFilters.length === 0 &&
        modifiedDays === 0;
      const cacheStateKey = () =>
        JSON.stringify({
          libs: [...(scopeAll ? allListIds : selectedIds)].sort(),
          sort,
          approved: onlyApproved,
          cols: chosenColumns,
          f: filters.map((f) => `${f.col}:${(f.roots ?? [f.node.id]).map((id) => (f.only.has(id) ? `${id}!` : id)).sort().join("+")}`).sort(),
          pp: personFilters.map((p) => `${p.col}:${p.text}`).sort(),
          pr: [...presentCols].sort(),
        });
      let paintedFromCache = false;
      if (reset) {
        done = false;
        feeds = [];
        list.setRows([]);
        if (cacheEligible()) {
          try {
            const raw = localStorage.getItem(FIRST_CACHE);
            const hit = raw !== null ? (JSON.parse(raw) as { k: string; rows: DocRow[] }) : null;
            if (hit !== null && hit.k === cacheStateKey() && hit.rows.length > 0) {
              list.append(applyNonCurrent(hit.rows));
              paintedFromCache = true;
              status.textContent = "Refreshing…";
            }
          } catch {
            /* an unreadable cache paints nothing — the live rows come */
          }
        }
      }
      list.setLoading(!paintedFromCache);
      // RenderListDataAsStream renders EVERYTHING: it is the modern-view
      // engine, returns display-ready labels, and CAMLs name search, the
      // Modified window and taxonomy label filters server-side per
      // library. The search index's one irreplaceable job is reading
      // INSIDE documents, and its rows carry no field text — so it feeds
      // item ids into the CAML rather than rendering rows of its own
      // (routing rows through it blanked the register's columns —
      // Ben, 2026-08-02).
      const browseIds = scopeAll ? allListIds : selectedIds;
      const words = query.trim() === "" ? undefined : query.trim().split(/\s+/);
      const wantContents = words !== undefined && searchContents;
      // the up-front total for plain browsing (library ItemCounts) —
      // withheld while "Show only Approved" filters the list: ItemCount
      // knows nothing of status, and with the folder-count query gone
      // (2026-08-08) there is no counted total to correct it, so "12 of
      // 100" would describe a longer list than the one on screen
      if (reset) {
        knownTotal = null;
        matchTotal = null;
        if (
          words === undefined &&
          modifiedDays === 0 &&
          filters.length === 0 &&
          dateFilters.length === 0 &&
          personFilters.length === 0 &&
          presentCols.length === 0 &&
          taskFilter === null &&
          (!onlyApproved || statusInternal === "")
        ) {
          void Promise.all(browseIds.map((id) => listItemCount(app.siteUrl, id))).then(
            (counts) => {
              if (dead || gen !== generation) return;
              if (!counts.some((c) => c < 0)) {
                knownTotal = counts.reduce((a, b) => a + b, 0);
                paintStatus(knownTotal, "");
              }
            }
          );
        }
      }
      // "Match contents & every field" resolves to a set of item ids the
      // index matched inside the documents; those ids ride every page's
      // CAML alongside the name match, so the depth toggle can only ever
      // ADD documents to the name-only answer. Resolved once per reset —
      // the ids are baked into each feed's ViewXml.
      if (reset) {
        contentIds = new Map();
        contentsNote = "";
        if (wantContents) {
          const hits = await searchPage(app.siteUrl, query, {
            listIds: browseIds,
            rowLimit: CONTENT_HITS,
            startRow: 0,
            searchContents: true,
            modifiedAfterIso: modifiedIso(),
            modifiedBeforeIso: modifiedBeforeIso(),
            termFilters: filters.map((f) => ({ properties: propsFor(f.col), termIds: f.ids })),
          });
          if (dead || gen !== generation) return finish();
          if (hits.error !== "") {
            contentsNote = "failed";
          } else {
            for (const r of hits.rows) {
              if (r.id <= 0 || r.listId === "") continue;
              const bucket = contentIds.get(r.listId) ?? [];
              bucket.push(r.id);
              contentIds.set(r.listId, bucket);
            }
            if (hits.total > hits.rows.length) contentsNote = "capped";
          }
        }
      }
      {
        // browse via RenderListDataAsStream (single library or union):
        // display-ready values for every field type, with name search,
        // the Modified window and taxonomy label filters all CAML'd
        // SERVER-side per library; feeds k-way merge client-side and a
        // drained buffer refills mid-page so the merge never skips rows
        if (feeds.length === 0) feeds = buildFeeds();
        // a reset paints as soon as the SMALL first batch merges —
        // time-to-first-row is the whole point; paging tops it up
        const got = await drain(feeds, reset ? FIRST_PAGE : PAGE, () => !dead && gen === generation);
        if (got === null) return finish();
        const { rows: rowsOut, error: feedError } = got;
        if (paintedFromCache) list.setRows(clientSorted(applyNonCurrent(rowsOut)));
        else {
          list.append(applyNonCurrent(rowsOut));
          if (!serverSorted()) list.setRows(clientSorted(list.rows()));
        }
        done = feeds.every((f) => f.done && f.buf.length === 0);
        // the readout: this load's calls (feed pages, counts, the search
        // index, any term walk) and the wall time to these rows
        {
          const sinceOpen = !firstLoadTimed;
          const since = sinceOpen ? openedAt : t0;
          const sum = summarizeTimings(timingsSince(since), tnow() - since, { paintedFromCache, sinceOpen });
          firstLoadTimed = true;
          if (sinceOpen) openedIn = sum.total;
          const startedAt = `${reset ? "reset" : "next page"}${why !== "" ? `, ${why}` : ""}, started ${((t0 - openedAt) / 1000).toFixed(1)} s after opening, ${list.count()} rows after`;
          visitLoads.push(`Load ${visitLoads.length + 1} (${startedAt}): ${sum.line}\n${sum.detail}`);
          if (visitLoads.length > 8) visitLoads.shift();
          loadNote = sinceOpen ? sum.line : `${sum.line} · opened in ${openedIn}`;
          loadDetail = visitLoads.join("\n\n");
        }
        paintStatus(knownTotal, feedError);
        if (reset) {
          // the count follows the rows, never competes with them (A)
          refreshMatchTotal(gen);
          if (cacheEligible() && feedError === "") {
            try {
              localStorage.setItem(
                FIRST_CACHE,
                JSON.stringify({ k: cacheStateKey(), rows: rowsOut.slice(0, FIRST_PAGE) })
              );
            } catch {
              /* storage full/unavailable — next open just loads live */
            }
          }
        }
      }
      list.setLoading(false);
      finish();
    };
    const loadMore = () => load(false, "scroll");

    let debounce: ReturnType<typeof setTimeout> | null = null;
    search.addEventListener("input", () => {
      query = search.value;
      if (debounce !== null) clearTimeout(debounce);
      debounce = setTimeout(() => void load(true, "search"), 300);
    });

    // ---- share + register export ---------------------------------------
    // a FUNCTION, hoisted: the title painter asks viewDrifted() on the
    // first paint of a booted view, before this line has run — a const
    // arrow was a dead zone there ("Cannot access … before
    // initialization", UAT DOC-014, 2026-10-26)
    function currentView(): DocView {
      const org = filterFor("");
      return {
        ...emptyDocView(),
        // one library, a SET of them, or all (issue review 2026-11-30:
        // a view saved with three of four ticked reopened with all four)
        ...libsToSave(favMode ? [] : selectedIds, allListIds),
        query: query.trim(),
        contents: searchContents,
        // the toggle rides the view and the link (issue 22): ticked =
        // approved only; a view with its own status filter is unticked
        nonCurrent: !onlyApproved,
        modifiedDays,
        modifiedFrom,
        modifiedTo,
        // the organisation keeps its own slot so pre-3a links stay valid;
        // every pick beyond one whole branch rides beside it
        ...orgPicksToSave((org?.nodes ?? []).map((n) => ({ col: "", termId: n.id, path: n.labels, ...(org!.only.has(n.id) ? { only: true } : {}) }))),
        filters: filters
          .filter((f) => f.col !== "")
          .flatMap((f) => f.nodes.map((n) => ({ col: f.col, termId: n.id, path: n.labels, ...(f.only.has(n.id) ? { only: true } : {}) }))),
        people: personFilters.map((p) => ({ ...p })),
        present: [...presentCols],
        name: activeViewName,
        columns: chosenColumns,
        groupBy,
        dates: dateFilters.map((d) => ({ ...d })),
      };
    }
    const copyViewLink = () => {
      void navigator.clipboard
        .writeText(docsViewUrl(encodeDocView(currentView())))
        .then(() => {
          status.textContent = "Link copied ✓ — it opens Documents exactly as you see it now.";
        });
    };

    // saved views (relocated from the nav, Ben 2026-08-01): one menu —
    // save the current state on top, the saved list beneath, delete per
    // row. Opening a view remounts in place, same as always.
    const openViewsMenu = () => {
      closeMenu(); // the filter pane, if it is open
      // a popup with controls of its own (the name box, the row buttons):
      // the shared shell — placed, closed and Escaped like a menu
      openPopover(
        topKebab,
        (box, handle) => {
        const paint = () => {
          clear(box);
          const saveRow = el("div", "app-docs-saverow");
          const nameIn = el("input", "app-input app-docs-viewname") as HTMLInputElement;
          nameIn.placeholder = "Save current view as…";
          const saveB = el("button", "app-btn app-btn-primary", "Save") as HTMLButtonElement;
          const commit = () => {
            const name = nameIn.value.trim();
            if (name === "") return;
            void saveDocView(whoId, { ...currentView(), name }).then((list) => {
              if (dead) return;
              savedViews = list;
              // the view just saved IS the active one — the chip shows it and
              // Update becomes available at once (Ben, 2026-10-06)
              setActive(name, null);
              paintViewChip();
              nameIn.value = "";
              paint();
            });
          };
          saveB.addEventListener("click", commit);
          nameIn.addEventListener("keydown", (e) => {
            if (e.key === "Enter") commit();
          });
          saveRow.append(nameIn, saveB);
          // a shared view is saved FOR A SITE (issue 5; stage 5): by that
          // site's controllers and its site admin, for their own site — the
          // button names it — and by a super admin for any site or for the
          // whole company, asked each time
          const who = viewsWho();
          const saveFor = (site: string, name: string) => {
            void changeShared((all) => withSaved(all, site, { ...currentView(), name })).then(() => {
              if (dead) return;
              setActive(name, site);
              paintViewChip();
              nameIn.value = "";
              status.textContent = `Saved “${name}” for ${site === "" ? "the whole company" : site} ✓`;
              if (handle().isOpen) paint();
            });
          };
          if (roleHere() === "superadmin") {
            const sharedB = el("button", "app-btn", "Save for…") as HTMLButtonElement;
            sharedB.title = "A view everyone at a site sees, or everyone in the company";
            sharedB.addEventListener("click", () => {
              const name = nameIn.value.trim();
              if (name === "") return;
              handle().close();
              void (async () => {
                const { orgJson } = await import("../store/config");
                const sites = parseOrgTree(await orgJson().catch(() => "")).map((x) => x.site);
                const site = await askSite({ title: `Save “${name}” for…`, label: "For", sites: saveTargets(who, sites), mine: myProfile.site, confirm: "Save" });
                if (site !== null && !dead) saveFor(site, name);
              })();
            });
            saveRow.appendChild(sharedB);
          } else {
            const [site] = saveTargets(who, []);
            if (site !== undefined) {
              const siteB = el("button", "app-btn", `Save for ${site}`) as HTMLButtonElement;
              siteB.title = `A view everyone at ${site} sees, kept by its document controllers and site admin`;
              siteB.addEventListener("click", () => {
                const name = nameIn.value.trim();
                if (name !== "") saveFor(site, name);
              });
              saveRow.appendChild(siteB);
            }
          }
          box.appendChild(saveRow);
          if (activeViewName !== "" && activeShared !== null && mayManageShared(who, activeShared) && shared.some((v) => sharedIs(v, activeShared ?? "", activeViewName))) {
            const site = activeShared;
            const upd = el("button", "app-cp-menu-item", `Update the ${site === "" ? "company" : site} view “${activeViewName}” with the current view`) as HTMLButtonElement;
            upd.addEventListener("click", () => {
              void changeShared((all) => withSaved(all, site, { ...currentView(), name: activeViewName })).then(() => {
                if (dead) return;
                status.textContent = `${site === "" ? "Company" : site} view “${activeViewName}” updated ✓`;
                paintTitle();
                handle().close();
              });
            });
            box.appendChild(upd);
          }
          if (activeViewName !== "" && activeShared === null && savedViews.some((v) => v.name === activeViewName)) {
            const upd = el("button", "app-cp-menu-item", `Update “${activeViewName}” with the current view`) as HTMLButtonElement;
            upd.title = "Save what you see now over the saved view of that name";
            upd.addEventListener("click", () => {
              void saveDocView(whoId, { ...currentView(), name: activeViewName }).then((list) => {
                if (dead) return;
                savedViews = list;
                status.textContent = `View “${activeViewName}” updated ✓`;
                paintTitle();
                handle().close();
              });
            });
            box.appendChild(upd);
            const leave = el("button", "app-cp-menu-item", `Close “${activeViewName}”`) as HTMLButtonElement;
            leave.title = "Back to the plain register title — the filters stay, your own columns return, nothing is deleted";
            leave.addEventListener("click", () => {
              setActive("", null);
              handle().close();
              // the view's columns go with it: the person's own set comes
              // back (reports 4 and 26, 2026-11-27). The filters, the
              // search, the sort and the libraries stay as they are.
              const mine = uiState.columns;
              if (chosenColumns.length !== mine.length || chosenColumns.some((c, i) => c !== mine[i])) {
                pendingLibs = selectedIds;
                pendingSort = { ...sort };
                pendingView = { ...currentView(), name: "", columns: [] };
                remount();
                return;
              }
              paintTitle();
            });
            box.appendChild(leave);
          }
          // one row shape for every list: ✓ marks the active view (issue 6),
          // ✎ renames (issue 5), × deletes — a shared view for whoever may
          // manage its site's. `site` null = the person's own view.
          const viewRow = (v: DocView, site: string | null) => {
            const row = el("div", "app-docs-viewrow");
            const active = v.name === activeViewName && (site === null ? activeShared === null : activeShared !== null && activeShared.trim().toLowerCase() === site.trim().toLowerCase());
            const open = el("button", `app-cp-menu-item${active ? " app-cp-menu-item-on" : ""}`, `${active ? "✓ " : ""}${v.name}`) as HTMLButtonElement;
            open.title = active ? "The view you are in" : "Open this view";
            open.addEventListener("click", () => {
              handle().close();
              pendingView = v;
              // which view of that name: the remount reads it
              keptShared = site === null ? null : { name: v.name, site };
              remount();
            });
            row.appendChild(open);
            const mayEdit = site === null || mayManageShared(who, site);
            if (mayEdit) {
              const ren = el("button", "app-docs-viewbtn", "✎ Rename") as HTMLButtonElement;
              ren.title = `Rename “${v.name}”`;
              ren.setAttribute("aria-label", `Rename the view ${v.name}`);
              ren.addEventListener("click", () => {
                handle().close();
                void promptText({ title: "Rename view", initial: v.name, required: "A name is needed.", confirmLabel: "Rename" }).then(async (to) => {
                  if (to === null || to.trim() === "" || to.trim() === v.name || dead) return;
                  const name = to.trim();
                  if (site === null) savedViews = await renameDocView(whoId, v.name, name);
                  else if ((await changeShared((all) => withRenamed(all, site, v.name, name))) === null) {
                    // never over another view: say so and change nothing
                    status.textContent = `There is already a view called “${name}” for ${site === "" ? "the company" : site}. Nothing was renamed.`;
                    return;
                  }
                  if (active) setActive(name, site);
                  paintTitle();
                });
              });
              row.appendChild(ren);
              const del = el("button", "app-docs-viewbtn app-docs-viewbtn-del", "× Delete") as HTMLButtonElement;
              del.title = `Delete “${v.name}”`;
              del.setAttribute("aria-label", `Delete the view ${v.name}`);
              del.addEventListener("click", () => {
                handle().close();
                void promptConfirm({
                  title: `Delete the ${site === null ? "" : site === "" ? "company " : `${site} `}view “${v.name}”?`,
                  note: site === null ? "The documents are untouched." : lossWords(site),
                  confirmLabel: "Delete",
                  danger: true,
                }).then(async (ok) => {
                  if (!ok || dead) return;
                  if (site === null) savedViews = await deleteDocView(whoId, v.name);
                  else await changeShared((all) => withRemoved(all, site, v.name));
                  if (dead) return;
                  if (active) setActive("", null);
                  paintTitle();
                  status.textContent = `View “${v.name}” deleted`;
                });
              });
              row.appendChild(del);
            }
            return row;
          };
          if (savedViews.length > 0) {
            box.appendChild(el("div", "app-cp-menu-sep"));
            box.appendChild(el("div", "app-cp-menu-h", "My views"));
            for (const v of savedViews) box.appendChild(viewRow(v, null));
          }
          // the person's own site's views, then the company's (stage 5)
          const offered = viewsFor(shared, myProfile.site);
          if (offered.site.length > 0) {
            box.appendChild(el("div", "app-cp-menu-sep"));
            box.appendChild(el("div", "app-cp-menu-h", groupTitle(myProfile.site)));
            for (const v of offered.site) box.appendChild(viewRow(v, v.site));
          }
          if (offered.company.length > 0) {
            box.appendChild(el("div", "app-cp-menu-sep"));
            box.appendChild(el("div", "app-cp-menu-h", groupTitle("")));
            for (const v of offered.company) box.appendChild(viewRow(v, ""));
          }
          // its height has changed: place it again
          handle().place();
        };
          paint();
        },
        { align: "right", cls: "app-docs-viewsmenu" }
      );
    };
    /** Every document the current filters match in the given
     *  libraries — the question the register and its export answer —
     *  with the given columns on each row (bulk change, 2026-11-27). */
    const gatherFiltered = async (
      libs: DocLibrary[],
      fields: string[],
      cap: number,
      onCount: (n: number) => void
    ): Promise<{ rows: { row: DocRow; lib: DocLibrary }[]; capped: boolean; error: string }> => {
      const rows: { row: DocRow; lib: DocLibrary }[] = [];
      for (const lib of libs) {
        const carried = new Set(lib.config.columns.map((c) => c.internal));
        if (termFiltersFor(carried) === null) continue; // it cannot match
        const viewXml = buildRenderViewXml({
          sortName: true,
          asc: true,
          modifiedAfterIso: modifiedIso(),
          modifiedBeforeIso: modifiedBeforeIso(),
          nameWords: query.trim() === "" ? undefined : query.trim().split(/\s+/),
          idIn: taskFilter?.get(lib.listId.toLowerCase()) ?? [],
          termFilters: termFiltersFor(carried) ?? [],
          dateRanges: dateFilters.filter((d) => carried.has(d.col)),
          personFilters: personFilters.filter((p) => carried.has(p.col)),
          presentCols: presentCols.filter((c) => carried.has(c)),
              template: templateQuery(carried),
          fields: [
            ...new Set([
              ...fields.filter((i) => carried.has(i) || KEPT_SYSTEM_FIELDS.has(i) || i === "CheckoutUser"),
              ...nonCurrentFields(carried),
              // filtered columns ride along for their term ids
              ...filters.flatMap((f) => (f.col === "" ? [...orgCols] : [f.col])).filter((i) => carried.has(i)),
            ]),
          ],
          rowLimit: 100,
        });
        let next = "";
        for (;;) {
          const page = await renderListPage(app.siteUrl, lib.listId, viewXml, next);
          if (page.error !== "") return { rows, capped: false, error: page.error };
          // "Show only approved" as the screen applies it: a draft never
          // approved is not in this set (2026-12-25)
          for (const r of applyNonCurrent(page.rows)) {
            if (!keepsByTerm(r)) continue; // the name matched, the term did not
            if (rows.length >= cap) return { rows, capped: true, error: "" };
            rows.push({ row: r, lib });
          }
          onCount(rows.length);
          next = page.next;
          if (next === "") break;
        }
      }
      return { rows, capped: false, error: "" };
    };
    /** "Change properties…" (N3): a controller changes one or more
     *  properties on everything the filters match. */
    const openBulkChangeMenu = () => {
      // records too (issue review 2026-12-24, issue 8): filed under the
      // wrong area, they are corrected by the standards' own road
      const libs = viewLibs().filter((l) => l.libType === "standard" || l.libType === "working" || l.libType === "record");
      if (libs.length === 0) {
        status.textContent = "Change properties works on Controlled standards, Records and Working documents. None is in view.";
        return;
      }
      void Promise.all([import("./bulkChange"), controllerScope()]).then(([{ openBulkChange }, scope]) => {
        openBulkChange({
          host: dialogHost,
          site: app.siteUrl,
          actor: currentViewer()?.name ?? "",
          libs,
          dictBy,
          gather: (fields, cap, onCount) => gatherFiltered(libs, fields, cap, onCount),
          stageOf: stageOfRow,
          stageOfTerm: stageOfStatus,
          isMine,
          siteOf: (row) => (scope.branch === null ? "none" : rowSite(row, scope.branch)),
          importanceInternal,
          cadence: siteDict.cadence ?? {},
          datesOf: (lib) => ({
            effective: libInternal(lib, "effectiveDate", effectiveInternal),
            review: libInternal(lib, "nextReviewDate", reviewInternal),
            cadence: libInternal(lib, "reviewCadence", cadenceInternal),
            org: orgFieldFor(lib),
            status: statusInternal,
          }),
          offeredFor: (lib) => (siteDict.columns.length > 0 ? new Set(dialogSections(siteDict, lib.libType).flatMap((g) => g.columns)) : null),
          onDone: () => void load(true),
        });
      });
    };
    const EXPORT_CAP = 2000;
    let exporting = false;
    const exportRegister = () => {
      if (exporting) return;
      void (async () => {
        exporting = true;
        status.textContent = "Exporting…";
        const scopeLibs = viewLibs();
        // the register's own columns, named as the site names them and
        // in the same dictionary order — an export that disagreed with
        // the screen it came from would be its own small lie
        const wanted = sortByDictionary(
          chosenColumns.length > 0 ? chosenColumns : defaultInternals(),
          [...dictBy.keys()]
        );
        const cols = wanted
          .filter((i) => i !== "Modified" && i !== NAME_SLOT && i !== LIBRARY_SLOT)
          .map((i) => ({ internal: i, label: labelOf(i) }));
        const rows: string[][] = [];
        let truncated = false;
        const refused: string[] = [];
        // RLDAS, like the register (C3b): FieldValuesAsText renders
        // taxonomy as WssIds and drops whole columns depending on the
        // projection, so the old export could differ from the screen
        for (const lib of scopeLibs) {
          const carried = new Set(lib.config.columns.map((c) => c.internal));
          if (termFiltersFor(carried) === null) continue; // it cannot match
          // the export answers the SAME question the register shows
          // (Ben, 2026-10-06: it had ignored every filter) — search
          // words, the status / term filters, dates, people, presence,
          // the modified window; the task scope's ids too
          const viewXml = buildRenderViewXml({
            sortName: sort.key === "name",
            asc: sort.asc,
            modifiedAfterIso: modifiedIso(),
            modifiedBeforeIso: modifiedBeforeIso(),
            nameWords: query.trim() === "" ? undefined : query.trim().split(/\s+/),
            idIn: taskFilter?.get(lib.listId.toLowerCase()) ?? [],
            termFilters: termFiltersFor(carried) ?? [],
            dateRanges: dateFilters.filter((d) => carried.has(d.col)),
            personFilters: personFilters.filter((p) => carried.has(p.col)),
            presentCols: presentCols.filter((c) => carried.has(c)),
              template: templateQuery(carried),
            fields: [
              ...new Set([
                ...cols.map((c) => c.internal).filter((i) => carried.has(i) || KEPT_SYSTEM_FIELDS.has(i)),
                ...nonCurrentFields(carried),
                // filtered columns ride along for their term ids
                ...filters.flatMap((f) => (f.col === "" ? [...orgCols] : [f.col])).filter((i) => carried.has(i)),
              ]),
            ],
            rowLimit: 100,
          });
          let next = "";
          for (;;) {
            const page = await renderListPage(app.siteUrl, lib.listId, viewXml, next);
            // a refused page used to end this library in silence, and the
            // short list was reported as the whole one (2026-12-25)
            if (page.error !== "") refused.push(lib.config.title || lib.name);
            // "Show only approved" as the screen applies it: until
            // 2026-12-25 drafts never approved reached the file
            for (const r of applyNonCurrent(page.rows)) {
              if (!keepsByTerm(r)) continue; // the name matched, the term did not
              if (rows.length >= EXPORT_CAP) {
                truncated = true;
                break;
              }
              rows.push([
                r.name,
                lib.config.title || lib.name,
                formatWhen(r.modified),
                ...cols.map((c) => r.values[c.internal] ?? ""),
              ]);
            }
            next = page.next;
            if (next === "" || truncated || page.error !== "") break;
          }
          if (truncated) break;
        }
        const csv = toCsv(
          ["Document", "Library", "Modified", ...cols.map((c) => c.label)],
          rows
        );
        const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
        const a = el("a", "") as HTMLAnchorElement;
        a.href = URL.createObjectURL(blob);
        a.download = `documents-register-${todayIso()}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        exporting = false;
        status.textContent = `${rows.length} row(s) exported${truncated ? ` — capped at ${EXPORT_CAP}` : ""}${refused.length > 0 ? `. INCOMPLETE: SharePoint did not return all of ${refused.join(", ")}. Export again before relying on this file` : ""}`;
      })();
    };
    /** Pick the view's columns from the library's available set — the
     *  choice rides the view state, so saved views and shared links
     *  carry it (spec: "users can add/remove available columns"). */
    const chooseColumns = () => {
      const scrim = el("div", "app-docs-scrim");
      const dialog = el("div", "app-docs-dialog app-docs-chooser");
      scrim.appendChild(dialog);
      const head = el("div", "app-docs-viewhead");
      head.appendChild(el("span", "app-docs-viewname", "Choose columns"));
      const x = el("button", "app-btn app-docs-viewclose", "✕") as HTMLButtonElement;
      x.addEventListener("click", () => scrim.remove());
      head.appendChild(x);
      dialog.appendChild(head);
      const body = el("div", "app-docs-propsbody");
      dialog.appendChild(body);
      // with the default columns Library shows by itself beside Document
      // when several libraries are ticked: the chooser says so, so that
      // Apply keeps it unless it is unticked
      const effective =
        chosenColumns.length > 0
          ? chosenColumns
          : [NAME_SLOT, ...(viewLibs().length > 1 ? [LIBRARY_SLOT] : []), ...defaultInternals().concat(dictBy.has("Modified") ? [] : ["Modified"])];
      // offerable = what the site says is available AND some library in
      // view actually carries; the chooser opens whatever the scope
      const carried = new Set(viewLibs().flatMap((l) => l.config.columns.map((c) => c.internal)));
      const entries = [
        // the Document column's own row: always on, draggable (issue 20)
        { internal: NAME_SLOT, label: "Document" },
        // which library a row came from: a column like any other (report 25)
        { internal: LIBRARY_SLOT, label: "Library" },
        ...siteDict.columns
          .filter((c) => columnOffered(c) && carried.has(c.internal))
          .map((c) => ({ internal: c.internal, label: c.label !== "" ? c.label : c.internal })),
        { internal: "Modified", label: "Modified" },
        { internal: VERSION_FIELD, label: "Version" },
        { internal: FLAGS_FIELD, label: "Flags" },
      ];
      // ordered model: the shown columns first in their current order,
      // the rest after — ticks choose, drag sets the order (Ben,
      // 2026-07-30), and Apply reads the ticked rows top to bottom
      const rows: { internal: string; label: string; on: boolean }[] = [];
      for (const key of effective.includes(NAME_SLOT) ? effective : [NAME_SLOT, ...effective]) {
        const e = entries.find((x) => x.internal === key);
        if (e) rows.push({ ...e, on: true });
      }
      for (const e of entries) {
        if (!rows.some((r) => r.internal === e.internal)) rows.push({ ...e, on: false });
      }
      body.appendChild(
        el("div", "app-field-hint", "Tick the columns to show; drag ⠿ to set their order.")
      );
      const listBox = el("div", "app-docs-colslist");
      body.appendChild(listBox);
      const paintRows = () => {
        clear(listBox);
        rows.forEach((r, i) => {
          const row = el("div", "app-docs-colorderrow");
          const handle = el("span", "app-drag-handle", "⠿");
          handle.title = "Drag to reorder";
          const pick = el("label", "app-docs-check");
          const box = el("input", "") as HTMLInputElement;
          box.type = "checkbox";
          box.checked = r.on;
          if (r.internal === NAME_SLOT) {
            box.disabled = true; // the Document column always shows; only its place moves
            box.title = "Always shown — drag it to set where it sits";
          }
          box.addEventListener("change", () => {
            r.on = box.checked;
          });
          pick.append(box, document.createTextNode(` ${r.label}`));
          row.append(handle, pick);
          draggableRow(row, handle, "docs-cols", i, rows, paintRows);
          listBox.appendChild(row);
        });
      };
      paintRows();
      const actions = el("div", "app-docs-viewactions");
      const apply = el("button", "app-btn app-btn-primary", "Apply") as HTMLButtonElement;
      apply.addEventListener("click", () => {
        const picked = rows.filter((r) => r.on).map((r) => r.internal);
        scrim.remove();
        // the columns are the PERSON's (reports 4 and 26): saved for
        // every visit — unless a named view is open, when they change
        // the screen only and "Update view" changes the view
        if (activeViewName === "") persistUi({ columns: picked });
        pendingLibs = selectedIds;
        pendingSort = { ...sort };
        pendingView = { ...currentView(), columns: picked };
        remount();
      });
      const reset = el("button", "app-btn", "Reset to default") as HTMLButtonElement;
      reset.addEventListener("click", () => {
        scrim.remove();
        // the person's own set is cleared — or, on a named view, left
        // alone while the screen shows the default
        if (activeViewName === "") persistUi({ columns: [] });
        else pendingDefaultCols = true;
        pendingLibs = selectedIds;
        pendingSort = { ...sort };
        pendingView = { ...currentView(), columns: [] };
        remount();
      });
      const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
      cancel.addEventListener("click", () => scrim.remove());
      actions.append(apply, reset, cancel);
      dialog.appendChild(actions);
      // ticks and a dragged order are never lost to a click outside
      // (Ben, 2026-10-07): Apply or Reset is the way out — and Escape
      document.body.appendChild(scrim);
    };

    topKebab.addEventListener("click", () => {
      closeMenu(); // the filter pane, if it is open
      const entries: MenuEntry[] = [];
      const item = (label: string, title: string, onPick: (() => void) | null): MenuItem => {
        const e: MenuItem = { label, title, run: () => onPick?.(), disabled: onPick === null };
        entries.push(e);
        return e;
      };
      // document controllers decide tag proposals here (issue 2): the
      // Settings block is super-admin only, so this is their queue
      if (docAdmin() && tagsColOf() !== null) {
        const tc = tagsColOf()!;
        const b = item("Tag proposals…", "Approve or decline the tags people have proposed.", () => {
          void Promise.all([import("./tagQueue"), import("./tagProposals")]).then(([{ openTagQueue }, { docInRevision }]) =>
            openTagQueue({
              host: dialogHost,
              site: app.siteUrl,
              setId: tc.termSetId,
              tagsInternal: tc.internal,
              // a tag is written only on a document in revision (Ben, 2026-10-19)
              inRevision: (p) =>
                docInRevision(p, statusInternal, (label, termId) => stageOfStatus(termId ?? "", label)),
              onChanged: () => void load(true),
            })
          );
        });
        // the count arrives after the menu has opened
        b.mount = (btn) => {
          void import("./tagProposals").then(({ listProposals }) => listProposals("pending")).then((pending) => {
            if (btn.isConnected && pending.length > 0) btn.textContent = `Tag proposals (${pending.length})…`;
          }).catch(() => undefined);
        };
      }
      // document flags (issue 23): controllers triage every open flag;
      // anyone scopes the register to the flagged documents
      if (docAdmin()) {
        const n = queueFlagKeys().length;
        item(n > 0 ? `Document flags (${n})…` : "Document flags…", "Open flags on this site's documents — read, open the document, close with a note.", () => openFlagQueueAll());
      }
      if (queueFlagKeys().length > 0) {
        item("Show flagged documents", "The register scoped to the documents carrying an open flag.", () => scopeToFlags());
      }
      // "Show only approved" (Ben, 2026-10-19): ticked, the register
      // assumes approved and the status filter is out of the way;
      // unticked, the status filter is available again
      if (statusInternal !== "") {
        item(
          `${onlyApproved ? "✓ " : ""}Show only approved`,
          onlyApproved
            ? "Untick to see every status and filter by it."
            : "Tick to show approved documents only — the status filter steps aside.",
          () => {
            onlyApproved = !onlyApproved;
            if (onlyApproved) filters = filters.filter((f) => f.col !== statusInternal);
            paintTreeSelection();
            paintChips();
            void load(true, "approved toggle");
          }
        );
      }
      // offered whatever the scope now: the columns come from the site's
      // mapping, so the chooser works across libraries too (C3)
      item(
        "Choose columns…",
        "Add or remove this view's columns from the site's available set.",
        chooseColumns
      );
      // presentation toggles relocated from the toolbar (Vault V3)
      if (viewMode === "list") {
        item(
          `${density === "compact" ? "✓ " : ""}Compact rows`,
          "Denser rows — more of the register on screen.",
          () => {
            density = density === "compact" ? "comfortable" : "compact";
            persistUi({ density });
            buildRegister();
          }
        );
      }
      if (whoId !== "") {
        item(
          "Saved views…",
          "Save the current filter as a view, or open a saved one.",
          openViewsMenu
        );
      }
      // the field interfaces of the person's site and the company's
      // (field-interface plan, stage 6): read only when asked for, and
      // opened in this window
      item("Field interfaces…", "Pages that lead to approved documents in a few taps, made for people in the field.", openFieldList);
      item(
        "Copy link to this view",
        "A link that opens Documents exactly as you see it now.",
        copyViewLink
      );
      item(
        "Export register (CSV)",
        "Every document this view shows, with its columns. The search and the filters apply.",
        exportRegister
      );
      if (docAdmin() || superHere()) {
        item(
          "Change properties…",
          "Change one or more properties on every document the current filters match. A preview comes first.",
          openBulkChangeMenu
        );
      }
      // the CONTROLLERS' report: document controllers cannot open
      // Settings (documents settings is super-admin only), so their
      // corpus check lives here, with the register they work in.
      // Scope: every library EXCEPT templates (Ben, 2026-08-08) —
      // templates are stationery, not documents under control — and
      // except the upload staging library, whose contents are files
      // mid-handoff that are meant to be transient.
      const healthLibs = libraries.filter(
        (l) =>
          l.libType !== "template" &&
          (app.stagingLibrary === "" ||
            l.name.trim().toLowerCase() !== app.stagingLibrary.trim().toLowerCase())
      );
      // ingestion (2026-10-09, Ben: "put it in the main page kebab"):
      // controllers start a bulk-drop task from here; everyone reaches
      // open tasks through Ingestion tasks
      if (docAdmin() && ingestionLib !== null) {
        item(
          "New ingestion task…",
          `A bulk drop: a folder in ${ingestionLib.config.title || ingestionLib.name}, a destination library and the people who prepare the files. Open tasks are under Ingestion tasks.`,
          () => {
            void import("./ingestionScreen").then(({ openIngestionTaskEditor, openIngestionTask }) =>
              openIngestionTaskEditor({
                onSaved: (task, notice) => {
                  refreshTasksBadge();
                  // the new task opens at once, the Teams outcome on its status line
                  openIngestionTask({ task, isController: docAdmin(), onChanged: refreshTasksBadge, notice });
                },
              })
            );
          }
        );
      }
      if (docAdmin() && holdingLib !== null) {
        item("Move to a new template…", "Put approved Word documents the current filters match on a new template, their wording unchanged.", () => {
          void Promise.all([import("./templateScreen"), controllerScope()]).then(([{ openNewTemplateTask }, scope]) => {
            const libs = viewLibs().filter((l) => l.libType === "standard");
            if (libs.length === 0) {
              status.textContent = "Moving to a new template works on Controlled standards. None is in view.";
              return;
            }
            openNewTemplateTask({
              ...templateCtx(holdingLib),
              host: dialogHost,
              gather: (fields, cap, onCount) => gatherFiltered(libs, fields, cap, onCount),
              stageOf: stageOfRow,
              otherSite: (row) => scope.branch !== null && rowSite(row, scope.branch) === "other",
            });
          });
        });
        item("Template tasks…", "Every task that moves documents to a new template, finished ones too.", openTemplateTasks);
      }
      // the documents health CHECK (health-checks-proposal-2026-10.md):
      // a maturity assessment of an organisational level — distinct from
      // Document control health, which is a scan
      if (docAdmin()) {
        item("Health check…", "A maturity check of this site's document control — a level of the organisation, scored against the criteria under Settings → Health checks.", () => {
          void (async () => {
            const [{ healthEnabled }, { openHealthCheck }, me, { orgJson, siteCompanies }] = await Promise.all([
              import("../health/entry"),
              import("../health/checkDialog"),
              viewerPerson(whoId).catch(() => null),
              import("../store/config"),
            ]);
            const site = me?.site ?? "";
            if (site === "" || !(await healthEnabled(site, "documents"))) {
              status.textContent = site === "" ? "Your profile names no site — set it under Settings → My profile." : `Documents health checks are not enabled for ${site} — Settings → Health checks.`;
              return;
            }
            // the org level: the person's site by default, any level below
            // through the app's cascading selects in a compact dialog
            // (Ben, 2026-10-21: the Priorities picker read as clunky here)
            const [{ buildTree }, { orgName }, { mountOrgCascade }] = await Promise.all([import("../priorities/dialogs"), import("../priorities/model"), import("../priorities/orgCascade")]);
            const siteCo = await siteCompanies().catch(() => ({}) as Record<string, string>);
            const tree = buildTree(await orgJson(), siteCo, [...new Set(Object.values(siteCo).filter((c) => c !== ""))]);
            const start = orgRef(siteCo[site] ?? "", site);
            const isAdmin = me?.role === "superadmin" || me?.role === "siteadmin";
            const dlg = openDialog({
              host: dialogHost,
              title: "Document health check — which organisation?",
              maxWidth: 440,
              buttons: [
                { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
                {
                  label: "Continue",
                  kind: "primary",
                  onClick: () => {
                    const org = cascade.value();
                    dlg.close();
                    openHealthCheck({ host: dialogHost, scope: { type: "documents", site, org, label: orgName(org) }, mayRun: true, isAdmin });
                  },
                },
              ],
            });
            dlg.body.appendChild(el("div", "app-field-hint", "The site, or a department or area beneath it — each level keeps its own checks and trend."));
            const box = el("div", "app-hc-orgpick");
            dlg.body.appendChild(box);
            const cascade = mountOrgCascade(box, { tree, value: start, selectClass: "app-input app-hc-orgsel", hideSingleCompany: true, onChange: () => undefined });
          })();
        });
      }
      if (docAdmin() && healthLibs.length > 0) {
        item(
          "Document control health…",
          "Documents missing what the control system needs — no owner, no " +
            "status, reviews overdue or absent, untagged. Every library " +
            "except templates, whatever this view shows.",
          () => {
            void Promise.all([import("./healthReport"), controllerScope()]).then(([{ openControlHealth }, scope]) => {
              const branch = scope.branch;
              openControlHealth({
                site: app.siteUrl,
                libraries: healthLibs,
                // a controller's own site (2026-11-23): another site's
                // documents are not scanned into their report
                ...(branch !== null
                  ? {
                      keepRow: (row: DocRow) => rowSite(row, branch) !== "other",
                      scopeNote: `Showing ${branch.site}'s documents, and those with no Organisation unit.`,
                    }
                  : {}),
                // C1 (feedback round 1): the document admin may replace a
                // person across the scanned documents from the report
                canReassign: docAdmin(),
                onReassigned: () => void load(true),
                roles: {
                  owner: ownerInternal,
                  status: statusInternal,
                  org: [...orgCols],
                  docType: internalForRole("docType"),
                  documentId: internalForRole("documentId"),
                  review: reviewInternal,
                  links: linksInternalOf(),
                  regulator: internalForRole("regulatorApproved"),
                },
                stageOf: stageOfRow,
                stageOfTerm: stageOfStatus,
                host: dialogHost,
                onOpenDoc: (row) => onRowOpen(row, { details: true }),
                // open flags (issue 23) are a finding too
                flagsOf: (listId, itemId) => (openFlags.get(flagKey(listId, itemId)) ?? []).length,
              });
            });
          }
        );
      }
      // the owners & approvers group managed from the register (2026-10-28
      // report 3): controllers own it (a super admin's add makes them so)
      if (docAdmin() && app.ownersGroupId !== "") {
        item(
          "Owners & approvers group…",
          "Who may be named owner or approver — add people from the directory or remove them. You must own the group in Entra.",
          () => {
            void import("./groupMembers").then(({ openGroupMembers }) =>
              openGroupMembers({
                host: dialogHost,
                kind: "pool",
                group: { id: app.ownersGroupId, name: app.ownersGroupName || "Owners & approvers" },
                pool: null,
                viewer: { objectId: currentViewer()?.objectId ?? "", name: currentViewer()?.name ?? "" },
              })
            );
          }
        );
      }
      openMenu(topKebab, entries, { align: "right" });
    });

    // a notification's WORK link (N1): the recipient arrived to DO
    // their step — resolve the named document and open the overlay
    // with details expanded and the commands live. (A kiosk link never
    // lands here — "#/doc" renders chrome-free; see docSolo.ts.)
    const openWorkDoc = async (payload: string): Promise<void> => {
      const sep = payload.lastIndexOf(":");
      const listId = payload.slice(0, sep);
      const itemId = Number(payload.slice(sep + 1));
      const lib = byListId.get(listId.toLowerCase());
      if (lib === undefined || !Number.isFinite(itemId) || itemId <= 0) {
        status.textContent = "The linked document's library is not available to you.";
        return;
      }
      // what a register row carries, not "every available column" — a
      // query over many person and term columns is slow, and past
      // twelve it is throttled; and if even that fails, the few columns
      // the commands are decided by (issue review 2026-11-30, O2)
      const ask = fieldsToOpen(lib);
      const read = (fields: string[]) => renderListPage(app.siteUrl, lib.listId, buildRenderViewXml({ idIn: [itemId], fields, rowLimit: 1 }));
      let page = await read(ask.full);
      if (page.error !== "" && !dead) page = await read(ask.gate);
      if (dead) return;
      const row = page.rows[0];
      if (row === undefined) {
        // soft errors are named, not painted as "gone" (the docSolo lesson)
        status.textContent =
          page.error !== ""
            ? `The linked document did not open. ${openFailureWords(page.error)}`
            : "The linked document no longer exists (or you cannot see it).";
        return;
      }
      onRowOpen(row, { details: true });
      // it has opened: a later remount of this screen must not open it
      // again (the payload is otherwise readable for twenty seconds)
      settlePendingWorkDoc();
    };

    // the tab pressed again, or the window returned to (Ben, 2026-12-29):
    // one call says which libraries have moved. The rows on show and the
    // count of tasks follow, behind the screen as it stands.
    const libKey = (id: string) => `library:${id.toLowerCase()}`;
    innerCleanups.push(
      keepFresh({
        tabs: ["documents"],
        root: wrap,
        tables: ["docflags", "ingestion", "templatedocs"],
        also: { keys: allListIds.map(libKey), look: async () => Object.fromEntries([...(await libraryMarks(app.siteUrl))].map(([id, mark]) => [libKey(id), mark])) },
        since: Date.now(),
        busy: () => dead || inFlight,
        read: async (moved) => {
          // the count is of every library's tasks, and paints itself
          recountTasksBadge();
          const inView = scopeAll ? allListIds : selectedIds;
          return !favMode && inView.some((id) => moved.has(libKey(id))) ? readRowsAgain() : null;
        },
      })
    );

    // the status vocabulary first: "Show only Approved" is on by default,
    // so the very first page should already be filtered rather than
    // arrive unfiltered and blink — and the work link waits for it too,
    // so the overlay's lifecycle commands see the mapped terms
    const workDoc = takePendingWorkDoc();
    void Promise.all([readStatusTerms(), reloadFlags(), templateAskOf(presentCols) !== null ? readTemplatesNow() : null]).finally(() => {
      // …and the task count waits for it too. The queues ask their
      // questions IN that vocabulary — which labels mean approved, in
      // review, awaiting approval — so counting before it lands asks a
      // different question and answers a different number: the
      // review-due sweep runs unscoped and drags in drafts, superseded
      // and obsolete standards (Ben, 2026-08-08: 13 at launch, 9 on
      // opening the panel). One vocabulary, one number.
      refreshTasksBadge();
      // controllers and super admins land on every status (2026-10-26
      // report 10) — the approved-only default is for readers; a view,
      // a task scope or Favourites keep their own answer
      whenStanding(() => {
        const wider = bootView === null && !favMode && taskFilter === null && statusInternal !== "" && onlyApproved && (docAdmin() || superHere());
        if (wider) {
          onlyApproved = false;
          paintChips();
        }
        // a standing that changed nothing the list asks for reads nothing
        if (opened && !wider) return;
        // a slow walk of the terms does not hold the list back for long
        const filtersIn = opened ? Promise.resolve() : Promise.race([Promise.all(openingFilters), new Promise((r) => window.setTimeout(r, OPENING_WAIT_MS))]);
        void filtersIn.then(() => {
          if (dead) return;
          opened = true;
          return load(true, "open");
        }).then(() => {
          // said once the list is up, so the count does not wipe it
          if (viewLibsLost && !dead) status.textContent = `${status.textContent ?? ""} · This view's libraries are no longer in Documents, so it opened on all libraries.`;
        });
      });
      if (workDoc !== "") void openWorkDoc(workDoc);
    });
  })().catch((e: unknown) => {
    stopLoading();
    if (dead) return;
    const why = String(e instanceof Error ? e.message : e).slice(0, 200);
    if (bootedView !== null) {
      // the plain register, with a line saying why — never a blank
      const failed = bootedView;
      dead = true;
      for (const f of innerCleanups) f();
      innerCleanups.length = 0;
      wrap.remove();
      pendingView = null;
      mountDocs(parent, "", { ...opts, bootNote: `The view “${failed.name || "shared view"}” could not be applied (${why}) — showing the plain register.` });
      return;
    }
    wrap.appendChild(el("div", "app-settings-note", `Documents could not open: ${why}`));
  });

  return () => {
    dead = true;
    for (const f of innerCleanups) f();
    innerCleanups.length = 0;
    wrap.remove();
  };
}
