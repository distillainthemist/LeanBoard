// Board screen — the meeting board proper: left-pane MeetingScheduler
// (record matching, deep-link pre-selection), instance creation with the
// data policies on first open, the BoardGrid tile wall from the store's
// join, and close-meeting (shared-card SVG archive). Hosted-only; the dev
// server shows a banner.

import { clockWords, nowAt } from "../../../shared/schema/siteClock";
import { markGateSnapshots, snapStateWords } from "../improvement/gateSnapshots";
import { BoardGridView } from "../../../controls/BoardGrid/editor";
import { isPhoneWindow } from "../phone";
import { BoardTile, parseColumns } from "../../../controls/BoardGrid/types";
import { MeetingSchedulerView } from "../../../controls/MeetingScheduler/editor";
import {
  cadenceFromConfig,
  generateInstances,
  MeetingInstance,
  parseColumns as parseMeetingColumns,
  parseCrews,
  shiftsOfSettings,
  startAt,
  startOfDay,
  topicForDate,
  topicThings,
} from "../../../shared/schema/recurrence";
import { addDays } from "../../../shared/schema/id";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { openDialog } from "../../../shared/ui/dialog";
import { clear, el } from "../../../shared/ui/dom";
import { helpName, helpNone, helpSurface } from "../help/help";
import { helpShapes } from "../help/dot";
import BOARD_SHAPES from "../help/shapes/board.generated.json";
import IMP_SHAPES from "../help/shapes/imp.generated.json";
import { statusChip } from "../../../shared/ui/format";
import { boardUrl, LATEST, STARTED } from "../links";
import { existingOf, openingMeeting } from "../store/openingMeeting";
import { bootFail, routeAgain, showLoading } from "../loading";
import { appTheme } from "../cardHost";
import { currentViewer, detectHost } from "../runtime";
import { paletteMap, resolvePaletteColor, titleStripColor } from "../../../shared/palette";
import { canViewBoard, getBoard, memberPlaces } from "../store/boards";
import { appPalettes, meetingCategories } from "../store/config";
import {
  dayPast,
  markReopenedForEdit,
  relockOnLeave,
  reopenedForEditId,
} from "../relock";
import { viewerPerson } from "../store/people";
import { editMeetingHash, ritualStanding } from "./ritualScope";
import { BoardSummary, parseManifest, slotLinkSource } from "../store/mappers";
import { isActionSurface } from "../store/policies";
import { cardLabel } from "../../../controls/CardSettings/registry";
import { catalogSvgByType } from "../store/catalog";
import { liveRowsOf, rowsOfMeeting, toLite } from "../store/cards";
import { effectivePerson } from "../viewAs";
import { LoadClock, loadClock } from "../loadTiming";
import type { CardRow } from "../store/cards";
import { whenSettled } from "../store/inflight";
import { actionsForBoard } from "../store/actions";
import { actionsForTile, otherSurfaceBoards } from "../tileActions";
import { mountTile } from "../cardRegistry";
import { acquireFrame, frameKey, parkAllFrames, placeFrame } from "../embedFrames";
import { embedReload } from "../embedReload";
import { boardHold } from "../powerBiSignIn";
import { LtkAction } from "../../../shared/schema/actions";
import {
  closeInstance,
  createInstance,
  InstanceHead,
  InstanceSummary,
  listMeetings,
  readInstance,
  reopenInstance,
  MeetingTaken,
  rescheduleInstance,
  resetInstance,
} from "../store/instances";
import { meetingAt, meetingOf } from "../store/meetingKey";
import { moveWords, readWords, saveWord, withWords, wordCell, WORDS_CARD } from "../store/meetingWords";
import { retrySeries } from "../store/series";
import type { SeriesCell } from "../store/seriesMap";
import { guardSave } from "../prompts";
import { boundContent, documentRow, embedPreloadEnabled, initiativeBinds, joinTiles, liveTilesEnabled, liveWanted, WORKING_FOLDER } from "../store/tiles";
import { MenuEntry, MenuHandle, menuItem, openMenu } from "../menu";

// help callouts: the dot on Help needs to know this tab's screens
helpShapes(IMP_SHAPES);
helpShapes(BOARD_SHAPES);

/** Remembers the live-tiles comparison toggle per browser. */
const LIVE_TILES_KEY = "ltk.liveTiles";

export function mountBoard(
  parent: HTMLElement,
  boardId: string,
  iso: string
): () => void {
  const cleanups: Array<() => void> = [];
  // registered BEFORE any await: route() drains cleanups synchronously,
  // so a hook pushed after the data loads is skipped when the user
  // navigates away mid-load — the re-lock must never be
  cleanups.push(() => relockOnLeave(boardId));
  void (async () => {
    const clock = loadClock(); // the load readout, for super admins
    // the board + calendar fetches take a moment on cold Dataverse —
    // hold the screen with a spinner and a quote in the meantime
    const stopLoading = showLoading(parent);
    cleanups.push(stopLoading);
    const hosted = await detectHost();
    // a write from the screen just left — a card's save, a charter field's
    // header write — lands before anything here is read (2026-10-01)
    await whenSettled();
    if (!hosted) {
      stopLoading();
      parent.appendChild(
        el(
          "div",
          "app-board-note",
          "The board screen needs the Power Apps host (Dataverse). Open the deployed app."
        )
      );
      return;
    }
    const board = await clock.timed("The board", () => getBoard(boardId), { rows: () => null });
    if (!board) {
      stopLoading();
      parent.appendChild(el("p", "app-missing", `Unknown board: ${boardId}`));
      return;
    }
    if (!canViewBoard(board.occurrenceSettingsRaw, currentViewer()?.objectId ?? "")) {
      stopLoading();
      parent.appendChild(
        el(
          "div",
          "app-board-note",
          "This meeting is confidential — only its owner and participants can view it."
        )
      );
      return;
    }
    await renderBoard(parent, board, iso, cleanups, stopLoading, clock);
  })().catch(bootFail(parent, "The board", routeAgain));
  return () => cleanups.forEach((fn) => fn());
}

async function renderBoard(
  parent: HTMLElement,
  board: BoardSummary,
  deepLinkIso: string,
  cleanups: Array<() => void>,
  stopLoading: () => void,
  clock: LoadClock
): Promise<void> {
  const boardManifest = parseManifest(board.manifestRaw);
  // what the board is drawn from, asked for together
  const [catalogSvg, palettes, heads, firstLive] = await Promise.all([
    clock.timed("Default card pictures", catalogSvgByType),
    clock.timed("Master colours", () => appPalettes(), { rows: () => null }),
    clock.timed("Its meetings", () => listMeetings(board.boardId)),
    clock.timed("Its shared cards", () => liveRowsOf(board.boardId)),
  ]);
  // the app palettes — live tiles resolve state colours through the state
  // palette; title strips resolve through the title palette
  const paletteColors = paletteMap(palettes.states);
  const titleColors = paletteMap(palettes.titles);
  let instances: InstanceHead[] = heads;
  let liveRows = firstLive;
  // meetings auto-close once STALE_MS past — SVGs archive, cards go
  // read-only. A meeting reopened for editing this session is spared so
  // walking its cards and returning doesn't re-lock it mid-edit.
  const reopened = reopenedForEditId();
  const stale = instances.filter(
    (i) =>
      i.status === "open" &&
      dayPast(i.when, board.zone) &&
      i.id !== reopened
  );
  // They close BEHIND the board (2026-12-29; it waited for each, card by
  // card, before it drew) and show as closed from the start: past
  // STALE_MS nothing on one can be edited anyway (`relock.ts`). One that
  // cannot be closed stays open, is said on its own board, and is tried
  // again at the next visit.
  const unclosed = new Set<string>();
  const closing = new Set(stale.map((s) => s.id));
  const seen = <T extends InstanceHead>(i: T): T => (closing.has(i.id) ? { ...i, status: "closed" } : i);
  instances = instances.map(seen);
  const closes = new Map<string, Promise<void>>();
  /** Closed now, or as soon as it can be: what a person does to a meeting
   *  that is still closing waits for this one. */
  const closed = (id: string): Promise<void> => {
    const s = stale.find((x) => x.id === id);
    if (!s) return Promise.resolve();
    let run = closes.get(id);
    if (!run) {
      run = closeInstance(s)
        .catch((err: unknown) => {
          console.warn(`meeting ${s.when} could not be closed`, err);
          unclosed.add(s.id);
        })
        .then(() => void closing.delete(s.id));
      closes.set(id, run);
    }
    return run;
  };
  // "#/board/<id>/latest" — a shared link names no meeting: which one it
  // is, is settled here, at open time (`openingMeeting`), so the link
  // never goes stale. STARTED is the same, and asks nobody to start one
  const selectIso =
    deepLinkIso === LATEST || deepLinkIso === STARTED
      ? openingMeeting(instances, board.occurrenceSettingsRaw, nowAt(board.zone), deepLinkIso === LATEST && board.kind === "meeting" && !board.isTemplate)
      : deepLinkIso;
  // ---- one meeting at a time (2026-12-29) ----
  // A board read every meeting's cards to show one. It reads the living
  // rows, and a meeting's own when it is opened; what was opened is kept
  // while the board is on show.
  let current: InstanceSummary | null = null;
  const opened = new Map<string, { inst: InstanceSummary; rows: CardRow[] }>();
  /** The meeting last asked for: an answer for another comes too late. */
  let wantedId = "";
  let left = false;
  cleanups.push(() => (left = true));
  const cardRows = (): CardRow[] => (current && current.id !== "" ? [...liveRows, ...(opened.get(current.id)?.rows ?? [])] : liveRows);
  const fetchMeeting = async (id: string) => {
    const [inst, rows] = await Promise.all([readInstance(id), rowsOfMeeting(id)]);
    if (!inst) throw new Error("the meeting's record is gone");
    opened.set(id, { inst: seen(inst), rows });
  };
  // the meeting the link names comes with the board, under one spinner
  const linked = meetingOf(instances, selectIso, shiftsOfSettings(board.occurrenceSettingsRaw));
  if (linked) await clock.timed("The meeting and its cards", () => fetchMeeting(linked.id), { rows: () => null }).catch(() => undefined); // asked again, and said, below
  stopLoading(); // data is in — the layout below builds synchronously
  // A project board (initiative boards: "init-…") has no occurrences: it
  // renders its LIVE rows (instanceId "") through a synthetic open
  // instance, hides the scheduler pane, and — for initiative boards —
  // wears the initiative header band (P6a).
  const standalone = board.kind === "project";
  const initBoard = standalone && board.boardId.startsWith("init-");
  if (standalone) {
    current = { id: "", boardId: board.boardId, when: "", status: "open", isAdhoc: false, manifestRaw: "" };
  }
  // gate snapshots (P6e): the closed instances stamped at gate approvals
  let gateSnaps: { inst: InstanceSummary; stage: string; at: string }[] = [];
  /** `mark`: "" · "reverted <date>" · "superseded" (gateSnapshots.ts). */
  let viewingSnap: { stage: string; at: string; mark: string } | null = null;

  // an adjusted meeting renders its own override manifest instead
  const activeManifest = () =>
    current && current.manifestRaw.trim().startsWith("{")
      ? parseManifest(current.manifestRaw)
      : boardManifest;

  // layout: title line + (tile grid | details & schedule pane)
  const bar = el("div", "app-board-toolbar");
  const title = el("span", "app-board-title", board.name);
  const status = helpName("board.meeting.when", el("span", "app-board-status", ""));
  const scheduleBtn = helpName("board.meeting.pane", el("button", "app-btn app-board-schedbtn", "Hide details & schedule") as HTMLButtonElement);
  // the phone (M2): the pane is a bottom sheet opened from one short
  // button; the desktop's long toggle and the initiative handle hide
  const sheetBtn = el("button", "app-btn app-phone-only app-board-sheetbtn", "Details") as HTMLButtonElement;
  sheetBtn.type = "button";
  // standard-board design lives in Settings → Rituals / the wizard's
  // step 2; the operational board only offers per-meeting adjustment
  // (and only when the ritual's toggle allows it)
  // Live vs stored tiles. Live is the default; the toggle stays so a stored
  // wall is one click away if a card ever misbehaves, and so a closed
  // meeting can show that it is rendering its archive.
  const liveBtn = helpName("board.meeting.live", el("button", "app-btn app-btn-mode", "") as HTMLButtonElement);
  const liveDot = el("span", "app-mode-dot");
  const liveLabel = el("span", "app-mode-label");
  liveBtn.append(liveDot, liveLabel);
  const titleBits = el("span", "app-ib-titlebits");
  const paneControls = el("span", "app-ib-controls");
  const paneKebab = el("span", "app-ib-controls"); // ⋮ is the right-most control (Ben, 2026-09-03)
  bar.append(title, titleBits, status, el("span", "app-bar-gap"), paneControls, liveBtn, scheduleBtn, sheetBtn, paneKebab);
  parent.appendChild(bar);
  /** May the viewer change this ritual (`ritualStanding`)? Known a
   *  moment after the board is drawn; the ⋮ reads it when it opens. */
  let mayEditMeeting = false;
  // the health check (health-checks-proposal-2026-10.md, decision 9):
  // a meeting board checks the ritual, an initiative board the
  // initiative — the button sits left of Live board when the type is
  // on for the site; who may run it: the ritual's owner or a
  // participant / a role holder, and site or super admins
  if (!board.isTemplate && (initBoard || board.kind === "meeting")) {
    void (async () => {
      const [{ mountHealthButton }, viewerRow] = await Promise.all([import("../health/entry"), viewerPerson(currentViewer()?.objectId ?? "").catch(() => null)]);
      const whoId = currentViewer()?.objectId ?? "";
      const { adminOver, adminOverSite, adminScopeFor, myRoles } = await import("../improvement/initiativeModel");
      const scope = adminScopeFor(viewerRow?.role, viewerRow?.site);
      const host = el("div", "app-dlghost");
      document.body.appendChild(host);
      cleanups.push(() => host.remove());
      if (initBoard) {
        const { listInitiatives } = await import("../store/initiatives");
        const i = (await listInitiatives().catch(() => [])).find((x) => x.boardId === board.boardId) ?? null;
        if (i === null) return;
        const isAdmin = adminOver(i, scope);
        await mountHealthButton({
          host,
          parent: bar,
          before: liveBtn,
          scope: { type: "initiative", site: i.org.site || board.site, initiativeId: i.id, boardId: board.boardId, label: i.title },
          mayRun: async () => i.status === "active" && (myRoles(i, whoId).length > 0 || isAdmin),
          isAdmin,
          actionBoardId: board.boardId,
        });
      } else {
        const info = parseMeetingInfo(board.occurrenceSettingsRaw);
        const { parsePeople } = await import("../../../shared/schema/people");
        const people = parsePeople(board.peopleRaw);
        const mine = info?.owner?.whoId === whoId || people.some((p) => p.whoId === whoId);
        const isAdmin = adminOverSite(board.site, scope);
        // "Edit meeting" (issue review 2026-12-24, issue 1; Ben: "admins
        // and the rituals owner should have button to take them straight
        // to the rituals with the settings wizard opened"): for whoever
        // may change this ritual by the ONE rule the Rituals list and the
        // wizard ask. It adds no read: the viewer's row and the meeting's
        // owner are already in hand for the health check. Leaving the
        // wizard lands on Settings → Rituals.
        // It is an entry of the board's ⋮ (Ben, at test 4: "move the
        // overall kebab up as a button, and have edit meeting within
        // that"), read when the menu opens.
        mayEditMeeting = ritualStanding({ role: viewerRow?.role ?? "user", site: viewerRow?.site ?? "", whoId }, { site: board.site, ownerId: info?.owner?.whoId ?? "", alsoSites: (info?.alsoOrgs ?? []).map((o) => o.site) }) === "manage";
        await mountHealthButton({
          host,
          parent: bar,
          before: liveBtn,
          scope: { type: "cadence", site: board.site, boardId: board.boardId, instanceId: current?.id ?? "", label: board.name },
          mayRun: async () => mine || isAdmin,
          isAdmin,
          actionBoardId: board.boardId,
        });
        const check = bar.querySelector(".app-hc-btn");
        if (check) helpName("board.meeting.health", check);
      }
    })();
  }

  const showLoadTime = async () => {
    const me = await viewerPerson(currentViewer()?.objectId ?? "").catch(() => null);
    if (left || !me || effectivePerson(me).role !== "superadmin") return;
    const { loadReadout } = await import("../loadReadout");
    if (!left) bar.insertBefore(loadReadout("This board", clock, (close) => cleanups.push(close)), paneControls);
  };

  const split = el("div", "app-board-split");
  parent.appendChild(split);
  const leftHost = el("div", "app-board-left");
  const rightHost = el("div", "app-board-right");
  // board first, the details & schedule pane on the right
  split.append(rightHost, leftHost);
  // the sheet's own head and the scrim behind it — phone only (CSS)
  const sheetHead = el("div", "app-board-sheethead");
  const sheetClose = el("button", "app-btn app-board-sheetclose", "✕ Close") as HTMLButtonElement;
  sheetClose.type = "button";
  sheetHead.append(el("span", "app-board-sheetcap", ""), sheetClose);
  leftHost.appendChild(sheetHead);
  const sheetScrim = el("div", "app-board-sheetscrim");
  split.insertBefore(sheetScrim, leftHost);

  // collapse the scheduler so the board takes the full width. Arriving
  // with a pre-selected occurrence (My day / Cadence deep link) starts
  // collapsed — the meeting is the focus; otherwise it starts visible,
  // as it is the only way to pick an occurrence.
  let scheduleHidden = selectIso !== "";
  // a meeting created because the viewer arrived on a link to it returns
  // them to the board alone — the schedule was only opened to confirm
  let reHideAfterCreate = false;
  // initiative boards open their details pane from a handle on the
  // board's right edge (2026-09-29), not a toolbar button
  let detailsHandle: HTMLButtonElement | null = null;
  const paintDetailsHandle = () => {
    if (!detailsHandle) return;
    detailsHandle.replaceChildren(
      el("span", "app-ib-handle-glyph", scheduleHidden ? "‹" : "›"),
      el("span", "app-ib-handle-cap", "DETAILS")
    );
    const label = scheduleHidden ? "Show the details: people, stages and gates, commentary" : "Hide the details";
    detailsHandle.title = label;
    detailsHandle.setAttribute("aria-label", label);
    detailsHandle.setAttribute("aria-expanded", scheduleHidden ? "false" : "true");
  };
  const setScheduleHidden = (on: boolean) => {
    scheduleHidden = on;
    paintDetailsHandle();
    split.classList.toggle("app-board-solo", on);
    scheduleBtn.textContent = initBoard
      ? on
        ? "Show details"
        : "Hide details"
      : on
        ? "Show details & schedule"
        : "Hide details & schedule";
    const cap = initBoard ? "Details" : "Details & schedule";
    sheetBtn.textContent = cap;
    sheetBtn.setAttribute("aria-expanded", String(!on));
    (sheetHead.firstChild as HTMLElement).textContent = cap;
  };
  setScheduleHidden(scheduleHidden);
  scheduleBtn.addEventListener("click", () => {
    reHideAfterCreate = false; // the viewer is driving the pane now
    setScheduleHidden(!scheduleHidden);
  });
  sheetBtn.addEventListener("click", () => {
    reHideAfterCreate = false;
    setScheduleHidden(!scheduleHidden);
    if (!scheduleHidden) setTimeout(() => paneHandle?.revealActive(), 60);
  });
  // a sheet is a picker: closing it is never a lost edit
  sheetClose.addEventListener("click", () => setScheduleHidden(true));
  sheetScrim.addEventListener("click", () => setScheduleHidden(true));

  const gridView = new BoardGridView(rightHost, {
    onSelect: (e) => {
      if (standalone && current && current.id !== "") return; // gate snapshot — view only
      if (e.action === "open" && current) {
        window.location.hash = `#/edit/${board.boardId}/${standalone ? "live" : current.id}/${e.cardId}`;
      }
    },
    onLayout: () => undefined, // edit mode arrives with the composer slice
  });
  if (board.kind === "project") gridView.setEmptyLineText("Nothing recorded yet");
  // until a meeting is on the board, that is why it is empty
  if (!standalone && !current) gridView.setEmptyBoardText(["No meeting chosen", "Choose one under Details & schedule"]);
  gridView.setTheme(appTheme());
  cleanups.push(() => {
    gridView.destroy();
    // hide, do not destroy: the card editor may be about to adopt one
    parkAllFrames();
  });

  // ---- live tiles (see docs/leanboard-live-tiles-plan.md) ----
  // Mount the real card, display-only, instead of painting its stored svg.
  // Everything it needs comes from data the board already has: the manifest
  // slot for settings, the joined card row for the document. Actions are the
  // one extra read, and only when live is on — phase 3 batches it.
  let boardActions: LtkAction[] = [];
  // boards a surface here is set to roll up instead of its own
  const otherBoardActions = new Map<string, LtkAction[]>();
  const liveRenderer = (host: HTMLElement, tile: BoardTile): (() => void) => {
    const slot = activeManifest().slots.find((s) => s.cardId === tile.cardId);
    if (!slot) return () => undefined;
    const instanceKey = `${board.boardId}:${tile.cardId}`;
    const row = documentRow(slot, current?.id ?? "", cardRows());
    const theme = appTheme();
    const strip = titleStripColor(slot.settings, titleColors);
    if (strip !== "") theme.titleBar = strip;
    const preload = embedPreloadEnabled(slot.settings);
    // BoardGrid re-renders often; each render re-runs this, so the tile's own
    // teardown must drop its observer or they accumulate one per render
    let unwatch: (() => void) | null = null;
    // future-stage cards render a placeholder, never an empty card (2.3)
    if (isFutureStage(slot.settings) && stageInfo) {
      const st = stageInfo.stages.find((x) => x.id === slotStage(slot.settings));
      const ph = el("div", "app-fs-placeholder");
      ph.appendChild(el("div", "app-fs-placeholder-text", `Opens at the ${st?.name ?? "later"} stage`));
      const openAnyway = el("button", "app-link", "Open anyway") as HTMLButtonElement;
      openAnyway.type = "button";
      openAnyway.addEventListener("click", () => {
        window.location.hash = `#/edit/${board.boardId}/live/${tile.cardId}`;
      });
      ph.appendChild(openAnyway);
      host.replaceChildren(ph);
      return () => host.replaceChildren();
    }
    const teardown = mountTile(tile.cardType, {
      host,
      onTitle: (title) => {
        const card = host.closest(".ltk-bg-tile");
        const chip = card?.querySelector(".ltk-bg-chip-title");
        if (chip) chip.textContent = title;
        card?.setAttribute("aria-label", title);
      },
      title: slot.title || cardLabel(tile.cardType),
      boardId: board.boardId,
      cardId: tile.cardId,
      outputJson: row?.outputJson ?? "",
      theme,
      palette: paletteColors,
      settings: slot.settings,
      instanceKey,
      instanceWhen: current?.when ?? "",
      instanceTopic: current ? topicForDate(board.occurrenceSettingsRaw, current.planned ?? current.when) : "",
      rotation: topicThings(board.occurrenceSettingsRaw),
      // the links card's tile pins the working folder too (Ben, 2026-10-08)
      binding: initiativeBinds(tile.cardType, slot.settings) !== null ? charterBinding : undefined,
      // a card shows its own actions; an action surface shows the board's
      // (its job, and what it shows when opened) — tileActions.ts
      actions: actionsForTile(
        { surface: isActionSurface(slot), configuredSource: slotLinkSource(slot).boardId, instanceKey },
        { boardId: board.boardId, boardActions, otherBoards: otherBoardActions }
      ),
      // the escalation viewer names each group by the card it came from
      sources: isActionSurface(slot)
        ? activeManifest()
            .slots.filter((sl) => !isActionSurface(sl))
            .map((sl) => ({ instanceId: `${board.boardId}:${sl.cardId}`, label: sl.title || cardLabel(sl.cardType) }))
        : undefined,
      // an embed tile uses the persistent frame, so opening the card is
      // instant instead of a cold cross-origin load mid-meeting
      embedPreload: preload,
      onEmbedFrame: (slotEl, url) => {
        if (!preload) return; // the card is showing its ghost instead
        unwatch = watchTileForPreload(
          frameKey(board.boardId, tile.cardId),
          slotEl,
          url
        );
      },
    });
    return () => {
      unwatch?.();
      unwatch = null;
      teardown?.();
    };
  };

  // live is the DEFAULT — only an explicit opt-out turns it off
  // Preloading, bounded but GUARANTEED.
  //
  // The first cut loaded an embed only once its tile intersected the
  // viewport. That read well and was wrong in practice: the tile wall
  // scrolls (.ltk-bg-body is overflow:auto), and nobody scrolls a meeting
  // board — they open the card. Any embed below the fold therefore never
  // preloaded at all, which is precisely the cold load this was meant to
  // remove.
  //
  // So: tiles on screen load at once, and the rest are warmed in the
  // background one at a time. A wall of sign-in-protected reports still
  // does not fire every prompt simultaneously on board open, but every
  // embed does end up loaded.
  // Tiles mount only after the board's own data has loaded, so there is
  // nothing left to yield to — waiting merely shortened the head start.
  // Just enough delay to let the wall paint first.
  // Back from a Power BI card for the first time in this sitting: the
  // Power BI frames nobody has opened are reloaded, once, so a sign-in
  // made on that card reaches the others (embedReload.ts; Ben,
  // 2026-12-24). The frames outlive this screen, so they are here now.
  embedReload.backOnBoard();
  /** The deliberate reload, for a board's ⋮ (a meeting's here, an
   *  initiative's through `boardMenu`): a session that lapsed, or a
   *  sign-in made after the one automatic reload was used. Offered only
   *  where a Power BI frame is alive. */
  const reloadEntries = (): MenuEntry[] =>
    embedReload.count() > 0
      ? [{ label: "⟳ Reload Power BI reports", title: "Load every Power BI report on this board again, from its start. Use it after signing in to Power BI.", run: () => void embedReload.reloadAll() }]
      : [];
  const PRELOAD_SETTLE_MS = 150;
  const PRELOAD_GAP_MS = 600;
  const pendingPreloads = new Map<string, () => void>();
  let preloadTimer: ReturnType<typeof setTimeout> | null = null;

  const drainPreloads = (): void => {
    const next = pendingPreloads.keys().next();
    if (next.done) {
      preloadTimer = null;
      return;
    }
    const run = pendingPreloads.get(next.value);
    pendingPreloads.delete(next.value);
    run?.();
    preloadTimer = setTimeout(drainPreloads, PRELOAD_GAP_MS);
  };

  // from a fresh browser the Power BI reports wait for ONE sign-in, made in
  // a panel over the first of them (powerBiSignIn.ts; Ben, 2026-12-31)
  const hold = boardHold(acquireFrame);
  cleanups.push(() => hold.destroy());

  function watchTileForPreload(
    key: string,
    slotEl: HTMLElement,
    url: string
  ): () => void {
    let seen = false;
    const queue = () => {
      pendingPreloads.set(key, load);
      if (preloadTimer === null) preloadTimer = setTimeout(drainPreloads, PRELOAD_SETTLE_MS);
    };
    const release = () => (seen ? load() : queue());
    const load = () => {
      pendingPreloads.delete(key);
      if (hold.hold(key, url, release)) return;
      acquireFrame(key, url);
      placeFrame(key, slotEl, true); // display-only on the wall
    };
    // queued from the start, so an embed the meeting never scrolls to still
    // ends up loaded; intersecting just promotes it to the front
    if (!hold.hold(key, url, release)) queue();

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          seen = entry.isIntersecting;
          if (seen) load();
          // a report that waits is in the panel, or not made yet
          else if (!hold.hold(key, url, release)) placeFrame(key, null);
        }
      },
      { rootMargin: "200px" } // start just before it scrolls into view
    );
    io.observe(slotEl);
    return () => {
      io.disconnect();
      pendingPreloads.delete(key);
      hold.drop(key, release);
    };
  }
  cleanups.push(() => {
    if (preloadTimer !== null) clearTimeout(preloadTimer);
    preloadTimer = null;
    pendingPreloads.clear();
  });

  const loadGateSnaps = async () => {
    if (!initBoard) return;
    const { listInstances, gateMarkerOf } = await import("../store/instances");
    const insts = await listInstances(board.boardId).catch(() => []);
    gateSnaps = insts
      .map((inst) => ({ inst, marker: gateMarkerOf(inst) }))
      .filter((x): x is { inst: InstanceSummary; marker: { id: string; stage: string; at: string } } => x.marker !== null)
      .map((x) => ({ inst: x.inst, stage: x.marker.stage, at: x.marker.at }));
  };
  // an initiative board is always live (its gates alone render stored)
  const liveOn = () => liveWanted(initBoard, localStorage.getItem(LIVE_TILES_KEY));
  const applyLiveMode = () => {
    const wanted = liveOn();
    const on = liveTilesEnabled(wanted, current?.status);
    // a closed meeting always renders its stamped archive, flag or not —
    // saying so on the button, rather than silently ignoring the toggle
    const archived = wanted && current?.status === "closed";
    liveLabel.textContent =
      initBoard && viewingSnap !== null
        ? `Gate — ${viewingSnap.stage}`
        : initBoard
          ? "Live board"
          : on
            ? "Live board"
            : archived
              ? "Archived board"
              : "Stored board";
    liveBtn.classList.toggle("app-mode-on", on);
    liveBtn.title = archived
      ? "This meeting is closed — the board shows the snapshots stamped when it closed"
      : on
        ? "Cards are rendering live. Click to show stored snapshots instead."
        : "Showing stored snapshots. Click to render cards live.";
    gridView.setLiveRenderer(on ? liveRenderer : null);
  };
  /** Snapshot picking (init boards): Live restores the living board; a
   *  gate renders its stamped rows read-only. */
  const showSnapshot = (pick: { inst: InstanceSummary; stage: string; at: string } | null, mark = "") => {
    if (pick !== null && !opened.has(pick.inst.id)) {
      // its cards are read when it is opened
      void openMeeting(pick.inst.id, () => showSnapshot(pick, mark));
      return;
    }
    wantedId = pick?.inst.id ?? "";
    if (pick === null) {
      current = { id: "", boardId: board.boardId, when: "", status: "open", isAdhoc: false, manifestRaw: "" };
      viewingSnap = null;
    } else {
      current = pick.inst;
      viewingSnap = { stage: pick.stage, at: pick.at, mark };
    }
    renderTiles();
    applyLiveMode();
  };
  liveBtn.addEventListener("click", () => {
    if (!initBoard) {
      localStorage.setItem(LIVE_TILES_KEY, liveOn() ? "0" : "1");
      void refreshBoardActions().then(() => {
        applyLiveMode();
        gridView.refreshLive();
      });
      return;
    }
    const entries: MenuEntry[] = [];
    let handle: MenuHandle | null = null;
    const item = (label: string, run: () => void, on: boolean) => {
      entries.push({ label: `${on ? "● " : "○ "}${label}`, on, run });
    };
    item("Live board", () => showSnapshot(null), viewingSnap === null);
    entries.push({ heading: gateSnaps.length === 0 ? "No gate snapshots yet — one is stamped at each gate approval" : "Gate snapshots" });
    // which snapshot stands (programme E17 part 2, 2026-11-24): the
    // newest of a stage leads, marked "reverted" when a later revert
    // undid its gate; earlier ones of the same stage are "superseded"
    // and fold under it. Nothing is deleted.
    const history = paneHandle?.gateHistory() ?? { stages: [], reverts: [] };
    const groups = markGateSnapshots(
      gateSnaps.map((g) => ({ ...g, when: g.inst.when !== "" ? g.inst.when : g.at })),
      history.reverts,
      history.stages
    );
    const isOpen = (g: { inst: InstanceSummary }) => viewingSnap !== null && current?.id === g.inst.id;
    for (const grp of groups) {
      const headMark = snapStateWords(grp.head);
      item(`Gate — ${grp.head.snap.stage} · ${grp.head.snap.at}${headMark !== "" ? ` · ${headMark}` : ""}`, () => showSnapshot(grp.head.snap, headMark), isOpen(grp.head.snap));
      if (grp.older.length === 0) continue;
      // folded: open already when the one being viewed is inside
      const inner = el("div", "app-board-snapolder");
      let open = grp.older.some((o) => isOpen(o.snap));
      const foldWords = () => `${open ? "▾" : "▸"} ${grp.older.length} superseded`;
      inner.style.display = open ? "" : "none";
      entries.push({
        label: foldWords(),
        cls: "app-board-snapfold",
        keepOpen: true,
        mount: (b) => b.setAttribute("aria-expanded", String(open)),
        run: (m, b) => {
          open = !open;
          b.textContent = foldWords();
          b.setAttribute("aria-expanded", String(open));
          inner.style.display = open ? "" : "none";
          m.place(); // the menu changed height
        },
      });
      for (const o of grp.older) {
        inner.appendChild(
          menuItem(
            { label: `${isOpen(o.snap) ? "● " : "○ "}${o.snap.at} · superseded`, on: isOpen(o.snap), cls: "app-board-snapold", run: () => showSnapshot(o.snap, "superseded") },
            () => handle as MenuHandle
          )
        );
      }
      entries.push({ custom: inner });
    }
    handle = openMenu(liveBtn, entries);
  });

  async function refreshBoardActions(): Promise<void> {
    if (!liveOn()) return;
    try {
      boardActions = await actionsForBoard(board.boardId);
    } catch (err) {
      console.warn("live tiles: board actions unavailable", err);
      boardActions = [];
    }
    const others = otherSurfaceBoards(
      activeManifest()
        .slots.filter((sl) => isActionSurface(sl))
        .map((sl) => ({ configuredSource: slotLinkSource(sl).boardId })),
      board.boardId
    );
    await Promise.all(
      others.map(async (b) => {
        otherBoardActions.set(b, await actionsForBoard(b).catch(() => []));
      })
    );
  }

  // BEFORE any tile is drawn: the live renderer reads boardActions as it
  // mounts, and setLiveRenderer is a no-op when the renderer is unchanged —
  // so actions arriving later would not re-render, and every live tile would
  // sit there showing none.
  await refreshBoardActions();

  // initiative boards: the header's Current stage / All stages filter
  // narrows which slots render (slot.settings.template.stage); stageInfo
  // paints stage chips + the current ring on tiles and gates future cards
  let slotFilter: ((settings: Record<string, unknown>) => boolean) | null = null;
  let stageInfo: { currentId: string; stages: { id: string; name: string; fg: string; bg: string }[] } | null = null;
  let charterBinding: import("../../../controls/CanvasCard/types").CanvasBinding | undefined;
  let paneHandle: import("../improvement/boardHeader").InitiativePaneHandle | null = null;
  const slotStage = (settings: Record<string, unknown>): string => {
    const tpl = (settings.template ?? {}) as Record<string, unknown>;
    return typeof tpl.stage === "string" ? tpl.stage : "";
  };
  /** Future = its stage sits after the current one in the walk order. */
  const isFutureStage = (settings: Record<string, unknown>): boolean => {
    if (!stageInfo) return false;
    const st = slotStage(settings);
    if (st === "") return false;
    const idx = stageInfo.stages.findIndex((x) => x.id === st);
    const cur = stageInfo.stages.findIndex((x) => x.id === stageInfo!.currentId);
    return idx > cur && cur >= 0;
  };
  const snapBanner = el("div", "app-ib-snapbanner");
  // an action saved elsewhere (the focused view, the top bar) reaches the
  // live cards without a reload (2026-09-23)
  const onActionsChanged = () => {
    void refreshBoardActions().then(() => {
      renderTiles();
      gridView.refreshLive(); // the tiles read boardActions as they mount
    });
  };
  window.addEventListener("ltk-actions-changed", onActionsChanged);
  cleanups.push(() => window.removeEventListener("ltk-actions-changed", onActionsChanged));

  const renderTiles = () => {
    if (!current) return;
    snapBanner.remove();
    if (initBoard && viewingSnap !== null) {
      snapBanner.replaceChildren();
      snapBanner.append(
        el("span", undefined, `Viewing the ${viewingSnap.stage} gate snapshot · stamped ${viewingSnap.at}${viewingSnap.mark !== "" ? ` · ${viewingSnap.mark}` : ""} — read-only`)
      );
      const back = el("button", "app-link", "Back to live") as HTMLButtonElement;
      back.type = "button";
      back.addEventListener("click", () => showSnapshot(null));
      snapBanner.appendChild(back);
      rightHost.prepend(snapBanner);
    }
    const raw = activeManifest();
    const m = slotFilter === null ? raw : { ...raw, slots: raw.slots.filter((sl) => slotFilter!(sl.settings)) };
    const adjusted = raw !== boardManifest;
    // card title bars carry their theme colour; cards without one fall
    // back to the meeting/app accent (same rule as the walk view's tabs)
    const fallbackBar =
      resolvePaletteColor(
        titleColors,
        String(((blob.theme ?? {}) as Record<string, unknown>).titlebar ?? "").trim(),
        ""
      ) || appTheme().titleBar;
    const tiles = joinTiles(
      m.slots,
      current.id,
      toLite(cardRows()),
      catalogSvg,
      titleColors
    ).map((t) => {
      let out = t.barColor === "" ? { ...t, barColor: fallbackBar } : t;
      // a slot without a title wears the card's label, never its type
      // name ("LinksCard" — Ben, 2026-10-08), as the open card does
      if (out.title === "") out = { ...out, title: cardLabel(t.cardType) };
      // the links card reads as recorded once the initiative's working
      // folder is set: that lives on the header, not in the card's document
      if (t.cardType === "LinksCard" && out.noData && (charterBinding?.get(WORKING_FOLDER) ?? "").trim() !== "") out = { ...out, noData: false };
      // a canvas whose fields read the initiative's header shows that
      // data though it never saved a tile of its own — on the living
      // board only; a gate shows what was stamped
      if (t.cardType === "CanvasCard" && out.noData && charterBinding && viewingSnap === null) {
        const slot = m.slots.find((sl) => sl.cardId === t.cardId);
        if (slot && boundContent(slot.settings, (b) => charterBinding!.get(b))) out = { ...out, noData: false };
      }
      // initiative boards: the tile wears its stage chip in the stage's
      // PDCA colour; current-stage cards get the 2px ring (design 2.3)
      if (stageInfo) {
        const slot = m.slots.find((sl) => sl.cardId === t.cardId);
        const st = slot ? slotStage(slot.settings) : "";
        const stage = stageInfo.stages.find((x) => x.id === st);
        out = {
          ...out,
          ...(stage ? { badge: { text: stage.name, fg: stage.fg, bg: stage.bg } } : {}),
          ring: st !== "" && st === stageInfo.currentId,
        };
      }
      return out;
    });
    gridView.setEmptyBoardText(["No cards on this board yet", "Open board setup to add cards"]);
    gridView.setColumnTitles(m.columnTitles);
    gridView.setTiles(tiles, parseColumns(m.grid, tiles));
    // a friendly date + chips, never "2026-07-31T07:00 — closed"
    // (design review Phase 2.1)
    clear(status);
    if (!standalone) status.appendChild(document.createTextNode(`${friendlyWhen(current.when)}${clockWords(current.when, board.zone, board.site)}`));
    if (current.status === "closed") {
      status.appendChild(statusChip("🔒 Closed — archived snapshots", "neutral"));
    }
    if (unclosed.has(current.id)) status.appendChild(statusChip("Could not be closed: tried again at the next visit", "neutral"));
    if (adjusted) status.appendChild(statusChip("Adjusted layout", "neutral"));
    // whether the RITUAL allows per-meeting divergence; the scheduler adds
    // the per-meeting rule (created, and never for a closed one)
    schedulerView.setCanAdjustLayout(instancesAdjustable);
    // the selected meeting decides live vs archive, so re-evaluate here
    applyLiveMode();
  };

  // ---- scheduler pane ----
  const blobRaw = board.occurrenceSettingsRaw;
  const blob = blobRaw.trim().startsWith("{")
    ? (JSON.parse(blobRaw) as Record<string, unknown>)
    : {};
  const config = (blob.config ?? {}) as Record<string, unknown>;
  const s = (k: string) => String(config[k] ?? "");
  // the day it is where the ritual is held (siteClock.ts)
  const today = startOfDay(nowAt(board.zone));
  // wizard toggle: participants may adjust a single meeting's board
  const instancesAdjustable = blob.instancesAdjustable === true;

  // the words on a meeting's row (2026-12-31)
  const category = cadenceFromConfig(config, today).category;
  const shifts = shiftsOfSettings(blobRaw);
  const rowColumns = standalone ? [] : parseMeetingColumns(s("columns"));
  let words: SeriesCell[] = [];

  /** "Tuesday 21 July at 06:00" from a scheduler iso. */
  const friendlyWhen = (iso: string): string => {
    const day = new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const hhmm = iso.slice(11, 16);
    return hhmm === "" ? day : `${day} at ${hhmm}`;
  };

  // keep the selected occurrence in the URL (replaceState fires no
  // hashchange, so no remount) — card-editor back and browser back both
  // land on a deep link that reselects it
  const rememberSelection = () => {
    if (!current || left) return; // a late answer must not rewrite another screen's address
    const iso = encodeURIComponent(meetingAt(current));
    window.history.replaceState(null, "", `#/board/${board.boardId}/${iso}`);
    // (the menu's copy-link is the RITUAL's, not this occurrence's: Ben,
    // 2026-12-24, "should link to the overall meeting board")
  };

  /** Do it, or say that it was not done and offer it again. */
  const orSay = async (what: string, run: () => Promise<void>): Promise<void> => {
    try {
      await run();
    } catch (err) {
      console.warn(what, err);
      if (left) return;
      const { promptConfirm } = await import("../prompts");
      if (await promptConfirm({ title: what, note: "Check the connection, then try again.", confirmLabel: "Try again" })) await orSay(what, run);
    }
  };

  /** Read a meeting (or a gate's snapshot) not yet read, then show it,
   *  unless another was asked for meanwhile. */
  const openMeeting = async (id: string, show: () => void): Promise<void> => {
    const was = current;
    wantedId = id;
    await orSay("This meeting could not be read", async () => {
      const stop = showLoading(rightHost, true);
      try {
        await fetchMeeting(id);
      } finally {
        stop();
      }
      if (wantedId === id && !left) show();
    });
    // given up on: the schedule goes back to the meeting still on the board
    if (!left && wantedId === id && current === was && was !== null && was.id !== "" && was.id !== id) schedulerView.selectByIso(was.when.slice(0, 16), was.id);
  };

  /** Put an opened meeting on the board. */
  const showMeeting = (id: string) => {
    const got = opened.get(id);
    if (!got) return;
    wantedId = id;
    current = got.inst;
    rememberSelection();
    renderTiles();
  };

  /** The meetings read again after one was changed; the one on show takes
   *  its new time and status and keeps its layout. */
  const rereadMeetings = async () => {
    instances = (await listMeetings(board.boardId)).map(seen);
    for (const [id, got] of opened) {
      const head = instances.find((i) => i.id === id);
      if (head) got.inst = { ...got.inst, ...head };
    }
    if (current && current.id !== "") current = opened.get(current.id)?.inst ?? current;
  };

  /** The meetings a day past, closed behind the board, one after another;
   *  then the schedule and the meeting on show take what closing gave
   *  them (each shared card's picture as it was at the close). */
  const closeStale = async () => {
    for (const s of stale) {
      const now = instances.find((i) => i.id === s.id);
      if (now && now.when === s.when) await closed(s.id);
    }
    if (stale.length === 0 || left) return;
    const onShow = current?.id ?? "";
    // a failed read leaves the board as it stands: nothing here was asked for
    try {
      if (closes.has(onShow)) await fetchMeeting(onShow);
      await rereadMeetings();
    } catch {
      return;
    }
    if (left) return;
    refreshScheduler();
    if (closes.has(onShow) && current?.id === onShow) renderTiles();
  };

  /** `planned`: the time it was planned for, when it is started on a later day. */
  const createAndSelect = async (whenIso: string, adhoc = false, planned = "") => {
    // creating the record (plus its data-policy card rows) takes a
    // moment — overlay the whole split with the spinner + quote
    await orSay("This meeting could not be started", async () => {
      const stop = showLoading(split, true);
      try {
        // one somebody else started meanwhile comes back as it is
        const made = await createInstance(board.boardId, whenIso, adhoc, planned);
        // what was typed on the planned row goes with it
        if (planned !== "" && rowColumns.length > 0) {
          await moveWords(board.boardId, { when: planned, isAdhoc: false }, made, shifts);
          await rereadWords();
        }
        // (a shared card's living row may have been made with it)
        const [live] = await Promise.all([liveRowsOf(board.boardId), fetchMeeting(made.id)]);
        liveRows = live;
        await rereadMeetings();
        if (left) return;
        refreshScheduler();
        // the schedule lights the meeting that was started, too
        schedulerView.selectByIso(whenIso.slice(0, 16), made.id);
        if (current?.id !== made.id) showMeeting(made.id);
        if (reHideAfterCreate) {
          reHideAfterCreate = false;
          setScheduleHidden(true);
        }
      } finally {
        stop();
      }
    });
  };

  const schedulerView = new MeetingSchedulerView(leftHost, {
    onAddAdhoc: (iso) => {
      void createAndSelect(`${iso}:00Z`, true);
    },
    onWords: (inst, key, value) => {
      const cell = wordCell(inst, key, value, shifts);
      words = [...words.filter((w) => !(w.key === cell.key && w.date === cell.date && w.shift === cell.shift)), cell];
      void guardSave(`words|${board.boardId}`, `the row of ${friendlyWhen(inst.iso)}`, saveWord(board.boardId, cell), () => retrySeries(board.boardId, WORDS_CARD));
    },
    // the explicit + on an uncreated row — no confirmation needed
    onCreate: (inst) => {
      if (startAt(inst, category, nowAt(board.zone)) === inst.iso) void createAndSelect(`${inst.iso}:00Z`);
      else askToStart(inst); // it changes the day: said first
    },
    onMenu: (inst, action) => {
      const rec = instances.find((i) => i.id === inst.recordId);
      if (!rec) return;
      if (action === "adjust") {
        // the scheduler only offers this for an open, created meeting
        window.location.hash = `#/adjust/${board.boardId}/${rec.id}`;
        return;
      }
      const dlgHost = (leftHost.querySelector(".ltk-root") as HTMLElement) ?? leftHost;
      if (action === "edit") {
        // a closed meeting reopens for editing; leaving this meeting's
        // screens (Home, Settings, another board) locks it again
        void orSay("This meeting could not be reopened", async () => {
          await closed(rec.id); // or its closing would land on the reopening
          await reopenInstance(rec.id);
          markReopenedForEdit(rec.id);
          await rereadMeetings();
          if (left) return;
          refreshScheduler();
          renderTiles();
        });
      } else if (action === "reset") {
        const dlg = openDialog({
          host: dlgHost,
          title: "Reset this meeting?",
          buttons: [
            { label: "Keep as is", kind: "secondary", onClick: () => dlg.close() },
            {
              label: "Reset meeting",
              kind: "primary",
              onClick: () => {
                dlg.close();
                void orSay("This meeting could not be reset", async () => {
                  const stop = showLoading(split, true);
                  try {
                    await closed(rec.id);
                    await resetInstance(rec);
                    await fetchMeeting(rec.id);
                    await rereadMeetings();
                    if (left) return;
                    refreshScheduler();
                    renderTiles();
                  } finally {
                    stop();
                  }
                });
              },
            },
          ],
        });
        dlg.body.appendChild(
          el(
            "p",
            "",
            "All edits on this meeting's cards go back to the newly created state — standard content and carried items are reseeded."
          )
        );
      } else {
        const when = el("input", "ltk-ms-adhocfield") as HTMLInputElement;
        when.type = "datetime-local";
        when.value = rec.when.slice(0, 16); // the record's own, not the planned time
        const dlg = openDialog({
          host: dlgHost,
          title: "Change date & time",
          buttons: [
            { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
            {
              label: "Move meeting",
              kind: "primary",
              onClick: () => {
                if (when.value === "") return;
                dlg.close();
                void orSay("This meeting could not be moved", async () => {
                  const newIso = when.value.slice(0, 16);
                  try {
                    await closed(rec.id);
                    await rescheduleInstance(rec, `${newIso}:00Z`);
                  } catch (err) {
                    if (!(err instanceof MeetingTaken)) throw err;
                    // trying again would be refused again
                    if (left) return;
                    const said = openDialog({ host: dlgHost, title: "This meeting was not moved", buttons: [{ label: "OK", kind: "primary", onClick: () => said.close() }] });
                    said.body.appendChild(el("p", "", `${err.message} Choose another day.`));
                    return;
                  }
                  await rereadMeetings();
                  await rereadWords(); // they went with it
                  if (left) return;
                  if (current?.id === rec.id) {
                    rememberSelection();
                    renderTiles();
                  }
                  refreshScheduler();
                  // the row it stood in is gone from the schedule: the
                  // highlight goes to the record's new one
                  schedulerView.clearSelection();
                  schedulerView.selectByIso(newIso, rec.id);
                });
              },
            },
          ],
        });
        dlg.body.appendChild(
          el("p", "", "Pick the new date and time for this meeting record.")
        );
        dlg.body.appendChild(when);
      }
    },
    onSelect: (inst) => {
      // the record the scheduler matched (a check-in shares the day's) —
      // by id, so a session at another time never starts a second record
      const existing =
        (inst.recordId !== "" ? instances.find((i) => i.id === inst.recordId) : undefined) ??
        instances.find((i) => i.when.startsWith(inst.iso));
      if (existing) {
        // on a phone the sheet covered the board to pick this: let it go
        if (isPhoneWindow()) setScheduleHidden(true);
        if (opened.has(existing.id)) showMeeting(existing.id);
        else void openMeeting(existing.id, () => showMeeting(existing.id));
        return;
      }
      askToStart(inst);
    },
  });
  schedulerView.setZone(board.zone);
  /** No record yet: confirm before creating (accidental taps were a real
   *  source of stray instances in the pilot). The dialog is hosted inside
   *  the scheduler's themed root so the toolkit styles apply, which must
   *  be visible (a hidden pane would swallow the dialog). */
  function askToStart(inst: MeetingInstance): void {
      const at = startAt(inst, category, nowAt(board.zone));
      const later = at !== inst.iso;
      if (scheduleHidden) {
        setScheduleHidden(false);
        reHideAfterCreate = true; // opened only to confirm the creation
      }
      const dlg = openDialog({
        host: (leftHost.querySelector(".ltk-root") as HTMLElement) ?? leftHost,
        title: "Start this meeting?",
        buttons: [
          {
            label: "Not now",
            kind: "secondary",
            onClick: () => {
              reHideAfterCreate = false; // they stay with the schedule up
              dlg.close();
            },
          },
          {
            label: "Create record",
            kind: "primary",
            onClick: () => {
              dlg.close();
              void createAndSelect(`${at}:00Z`, false, later ? inst.iso : "");
            },
          },
        ],
      });
      dlg.body.appendChild(
        el(
          "p",
          "",
          later
            ? `It was planned for ${friendlyWhen(inst.iso)}. Started now, it is recorded as held today.`
            : `This meeting hasn't been opened yet. Create the record for ` +
                `${friendlyWhen(inst.iso)} and the board will be ready to run.`
        )
      );
  }
  cleanups.push(() => schedulerView.destroy());
  // A MEETING's ⋮ is a button of the board's toolbar, at its right end
  // (Ben, at test 4 of the 2026-12-24 round), where an initiative's
  // board has its own. It holds what the pane's title row held, and
  // "Edit meeting" for whoever may change the ritual. The link it copies
  // is the ritual's: `openingMeeting` says which meeting it opens.
  if (board.kind === "meeting" && !board.isTemplate) {
    schedulerView.setHostMenu(true);
    const more = helpName("board.meeting.more", el("button", "app-btn app-cp-more", "⋮") as HTMLButtonElement);
    more.type = "button";
    more.title = "More for this meeting";
    more.setAttribute("aria-label", "More for this meeting");
    more.addEventListener("click", () => {
      const entries: MenuEntry[] = [];
      if (mayEditMeeting) entries.push({ label: "Edit meeting", title: "Change this meeting: its cadence, people and cards", run: () => void (window.location.hash = editMeetingHash(board.boardId, window.location.hash)) });
      if (schedulerView.canAddAdhoc()) {
        entries.push({
          label: "＋ Ad-hoc meeting",
          run: () => {
            // its form is in the pane: show the pane first
            reHideAfterCreate = false;
            if (scheduleHidden) setScheduleHidden(false);
            schedulerView.startAdhoc();
          },
        });
      }
      // the deliberate reload: a session that lapsed, or a sign-in made
      // after the one automatic reload was used
      entries.push(...reloadEntries());
      const url = boardUrl(board.boardId);
      entries.push({
        label: "🔗 Copy link to this meeting",
        keepOpen: true,
        run: (menu, link) => {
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
      });
      const menu = openMenu(more, entries, { align: "right" });
      cleanups.push(() => menu.close());
    });
    paneKebab.appendChild(more);
  }

  const refreshScheduler = () => {
    // the window runs [today − daysPrior, today + daysAhead]: the engine
    // counts daysPrior back from finalDate, so the span widens by ahead
    const ahead = Math.max(0, Math.round(Number(config.daysAhead ?? 0)) || 0);
    const rows = generateInstances(
      {
        ...cadenceFromConfig(config, today),
        finalDate: addDays(today, ahead),
        daysPrior: Number(config.daysPrior ?? 14) + ahead,
      },
      existingOf(instances),
      nowAt(board.zone)
    );
    schedulerView.setInstances(withWords(rows, words, shifts), parseCrews(s("crewList")));
    return rows;
  };
  /** Read again what the schedule's rows hold; nothing is asked of
   *  Dataverse for a ritual without columns. */
  const rereadWords = async (): Promise<void> => {
    if (rowColumns.length === 0) return;
    const days = refreshScheduler().map((r) => r.date).sort();
    if (days.length > 0) words = await readWords(board.boardId, days[0], days[days.length - 1]);
  };
  const putAway = () => {
    if (document.visibilityState === "hidden") schedulerView.keepWords();
  };
  document.addEventListener("visibilitychange", putAway);
  cleanups.push(() => document.removeEventListener("visibilitychange", putAway));

  // the pane's title bar takes the ritual-category colour; a meeting
  // without a category stays white (the card's own background)
  const cats = await clock.timed("Ritual categories", meetingCategories);
  const catColor = cats.find((c) => c.name === board.category)?.color ?? "";
  // the pane header stays WHITE — the category speaks through a 4px top
  // border and a labelled chip, not a filled strip fighting the board's
  // card titlebars for attention (design review Phase 2.4)
  const schedulerTheme = appTheme();
  schedulerTheme.titleBar = "#ffffff";
  schedulerView.setTheme(schedulerTheme);
  schedulerView.setChrome("Details & schedule", "");
  if (catColor !== "") {
    rightHost.style.borderTop = `4px solid ${catColor}`;
    const catRow = helpName("board.meeting.category", el("div", "app-pane-cat"));
    const dot = el("span", "app-pane-catdot");
    dot.style.background = catColor;
    catRow.append(dot, el("span", "app-pane-catname", board.category));
    rightHost.prepend(catRow);
  }
  if (!initBoard) {
    helpSurface("board.meeting", parent);
    cleanups.push(() => helpNone(parent));
  }
  if (standalone) {
    // no occurrences: the board IS the record. Hide the schedule pane and
    // its toggle; initiative boards mount the header band above the grid.
    setScheduleHidden(true);
    scheduleBtn.style.display = "none";
    if (initBoard) {
      // the details pane takes the schedule pane's column; the title zone
      // hosts the stage pill + Current|All + ⋮ (P6e remake)
      leftHost.replaceChildren();
      const paneHost = el("div", "app-ib-panehost");
      leftHost.appendChild(paneHost);
      // the status band sits above the cards; the details pane opens from
      // the handle on the board's right edge (the toolbar button retires)
      const bandHost = el("div", "app-sb-host");
      rightHost.prepend(bandHost);
      const edge = el("button", "app-ib-handle") as HTMLButtonElement;
      edge.type = "button";
      detailsHandle = edge;
      split.insertBefore(edge, leftHost);
      split.classList.add("app-board-hashandle");
      scheduleBtn.style.display = "none";
      setScheduleHidden(true); // always collapsed on open (Ben)
      // help callouts, opened from Help in the top bar. `parent` outlives
      // this screen, so leaving the board says it has none.
      helpSurface("imp.board", parent);
      cleanups.push(() => helpNone(parent));
      void import("../improvement/boardHeader").then(({ mountInitiativePane }) => {
        const handle = mountInitiativePane({
          paneHost,
          bandHost,
          onOpenPane: () => {
            reHideAfterCreate = false;
            setScheduleHidden(false);
          },
          titleHost: titleBits,
          controlsHost: paneControls,
          kebabHost: paneKebab,
          boardMenu: reloadEntries,
          boardId: board.boardId,
          onStageFilter: (mode, currentStageId, stages) => {
            stageInfo = { currentId: currentStageId, stages };
            slotFilter =
              mode === "all"
                ? null
                : (settings) => {
                    const stage = slotStage(settings);
                    return stage === "" || stage === currentStageId;
                  };
            renderTiles();
          },
          // gate approved: stamp the board as it stands (P6e) — live rows
          // + tile svgs, typed from the manifest slots
          onGateApproved: async (stageName) => {
            const { createGateSnapshot } = await import("../store/instances");
            const slots = activeManifest().slots;
            const rows = liveRows
              .map((r) => ({
                cardId: r.cardId,
                cardType: slots.find((sl) => sl.cardId === r.cardId)?.cardType ?? "",
                outputJson: r.outputJson,
                tileSvg: r.tileSvg,
              }))
              .filter((r) => r.cardType !== "");
            await createGateSnapshot(board.boardId, stageName, board.manifestRaw, rows);
            await loadGateSnaps();
          },
        });
        paneHandle = handle;
        cleanups.push(handle.teardown);
        // opening the pane lands on the active stage
        edge.addEventListener("click", () => {
          reHideAfterCreate = false;
          setScheduleHidden(!scheduleHidden);
          if (!scheduleHidden) setTimeout(() => handle.revealActive(), 60);
        });
      }).catch(bootFail(paneHost, "The initiative's details", routeAgain));
      // the charter's bound fields read/write the initiative header
      // a bound field's write repaints the header pane only — the card
      // re-renders itself (Ben, 2026-09-15: no whole-card reload)
      void import("../improvement/binding").then(async ({ makeInitiativeBinding }) => {
        charterBinding = (await makeInitiativeBinding(board.boardId, () => void paneHandle?.refresh())) ?? undefined;
        // the tiles were mounted before the binding existed: mount them
        // again so bound fields read the header, not the card's own copy
        renderTiles();
        gridView.refreshLive();
      });
      void loadGateSnaps();
    }
    renderTiles();
    applyLiveMode();
    return;
  }
  // the ritual's own link, whatever is selected (Ben, 2026-12-24)
  schedulerView.setMeetingLink(boardUrl(board.boardId));
  schedulerView.setMeetingInfo(parseMeetingInfo(blobRaw));
  schedulerView.setColumns(rowColumns);
  // the viewer's roster crew defaults the schedule to their own meetings
  // …by their TEAM's place on the pattern this meeting follows (2026-12-15)
  const viewerId = currentViewer()?.objectId ?? "";
  schedulerView.setViewerCrew(viewerId === "" ? "" : (await memberPlaces(board.site, String(config.rosterPatternId ?? "")))(viewerId));
  if (rowColumns.length > 0) await clock.timed("The words on its rows", rereadWords, { rows: () => words.length });
  refreshScheduler();
  if (selectIso !== "") {
    schedulerView.selectByIso(selectIso.split("~")[0], linked?.id ?? "");
    // a meeting older than the schedule's days has no row to select: it is
    // opened all the same (2027-01-02; a quarterly ritual's board stood
    // empty from two weeks after its meeting). With none to open, show
    // the schedule rather than an empty board (one being read is on its way)
    if (!current && wantedId === "") {
      if (linked && opened.has(linked.id)) showMeeting(linked.id);
      else if (linked) void openMeeting(linked.id, () => showMeeting(linked.id));
      else setScheduleHidden(false);
    }
  }
  applyLiveMode(); // covers the no-instance-selected case
  clock.drawn();
  void showLoadTime();
  void closeStale();
}
