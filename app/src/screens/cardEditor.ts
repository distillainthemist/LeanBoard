// Card editor screen — one card mounted full-screen by type from the
// registry, bound to its policy's row (shared → the live document,
// otherwise this instance's row), with the save loop patching document +
// freshest tile svg. Actions ride the standard channel: the card's set
// feeds in from the central table, emitted sets upsert back (keyed
// boardId:cardId). Action surfaces (ActionBoard / EscalationViewer) have
// no document row — the actions table IS their data.

import { clockWords, nowAt } from "../../../shared/schema/siteClock";
import { cardLabel } from "../../../controls/CardSettings/registry";
import { cardHelp } from "../cardHelp";
import { helpName } from "../help/help";
import { paletteMap, titleStripColor } from "../../../shared/palette";
import { assigneePeople } from "../../../shared/schema/people";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import {
  cadenceFromConfig,
  generateInstances,
  parseExistingMeetings,
  startOfDay,
  topicForDate,
  topicThings,
} from "../../../shared/schema/recurrence";
import { readableShade, textOn } from "../../../shared/tokens";
import { openActionManager } from "../../../shared/ui/actionUi";
import { ACTION_MOVED_EVENT, ACTION_RULED_EVENT } from "../../../shared/ui/actionLinkProvider";
import { setTitleBarExtras } from "../../../shared/ui/chrome";
import { el } from "../../../shared/ui/dom";
import { statusChip } from "../../../shared/ui/format";
import { cardMounter, supportedCardTypes } from "../cardRegistry";
import { MenuEntry, MenuHandle, openMenu } from "../menu";
import { getLeaveGuard, setHashShown, setLeaveGuard } from "../navGuard";
import { guardSave, mayLeaveLongWords } from "../prompts";
import { appLeaving, onLeaving } from "../../../shared/ui/leaving";
import { track } from "../store/inflight";
import { appTheme, editorHost } from "../cardHost";
import { currentViewer, detectHost } from "../runtime";
import { actionsForBoard, actionsForInstance, actionsTravelling, upsertActions } from "../store/actions";
import { canViewBoard, getBoard } from "../store/boards";
import { appPalettes } from "../store/config";
import { effectivelyClosed, relockOnLeave } from "../relock";
import {
  createInstanceRow,
  ensureLiveRow,
  instanceRow,
  liveRow,
} from "../store/cards";
import { openStored } from "../store/openCard";
import { mayDesignBoard, NOT_YOUR_DESIGN } from "./mayDesign";
import { liveCard, liveKey } from "../live/liveCard";
import { TakeIn, takeIn } from "../live/takeIn";
import type { CardScreen } from "../cardRegistry";
import type { InitiativeContext } from "../improvement/binding";
import { flushPendingSaves } from "../saver";
import { getInstance } from "../store/instances";
import { meetingAt } from "../store/meetingKey";
import { parseManifest, slotLinkSource, slotPolicy } from "../store/mappers";
import { initiativeBinds } from "../store/tiles";
import { listPeople } from "../store/people";
import { isActionSurface, lockedCard } from "../store/policies";
import { showLoading, tryAgain } from "../loading";
import { acquireFrame, frameKey, placeFrame } from "../embedFrames";
import { embedReload } from "../embedReload";
import { changeStamp, changeVersion, READINGS_TOPIC, whenWritten } from "../store/changes";

/**
 * "Tuesday 21 July · 06:00 · Day shift · Curtis" for the walk header —
 * the shift and the place on shift come from running the recurrence engine over just this
 * occurrence. Decorative: any parse failure returns what it has.
 */
function occurrenceMeta(
  board: { occurrenceSettingsRaw: string; zone: string; site: string },
  instance: { id: string; when: string; isAdhoc: boolean } | null
): string {
  if (!instance || instance.when === "") return "";
  const parts: string[] = [];
  const day = new Date(`${instance.when.slice(0, 10)}T00:00:00`);
  parts.push(
    `${day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · ${instance.when.slice(11, 16)}${clockWords(instance.when, board.zone, board.site)}`
  );
  try {
    const blobRaw = board.occurrenceSettingsRaw;
    const blob = blobRaw.trim().startsWith("{")
      ? (JSON.parse(blobRaw) as Record<string, unknown>)
      : {};
    const config = (blob.config ?? {}) as Record<string, unknown>;
    const anchor = startOfDay(day);
    const rows = generateInstances(
      { ...cadenceFromConfig(config, anchor), finalDate: anchor, daysPrior: 1 },
      parseExistingMeetings(
        JSON.stringify([{ date: instance.when, recordId: instance.id, adhoc: instance.isAdhoc }])
      ),
      nowAt(board.zone)
    );
    const mine = rows.find((r) => r.recordId === instance.id);
    if (mine) {
      if (mine.shift !== "") parts.push(mine.shift === "day" ? "Day shift" : "Night shift");
      // the place on shift, by its own name (2026-12-15): a place is not a team
      if (mine.crew !== "") parts.push(mine.crew);
    }
  } catch {
    /* meta is decorative */
  }
  if (instance.isAdhoc) parts.push("ad hoc");
  return parts.join(" · ");
}


/**
 * Short-lived memo for the meeting walk (design review follow-up): a
 * card-to-card hop is a full route remount, and refetching the SAME
 * board, instance, roster and palettes on every hop is what blanked the
 * screen between cards. 60s bounds staleness; the card's own row and
 * actions are always fetched fresh — they are the live data being
 * edited, the memo covers only the walk's chrome.
 */
const WALK_TTL_MS = 60_000;
const walkMemo = new Map<string, { at: number; value: Promise<unknown> }>();
function memo<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = walkMemo.get(key);
  if (hit && Date.now() - hit.at < WALK_TTL_MS) return hit.value as Promise<T>;
  const value = fn();
  walkMemo.set(key, { at: Date.now(), value });
  value.catch(() => walkMemo.delete(key)); // a failure must not stick
  return value;
}

export function mountCardEditor(
  parent: HTMLElement,
  boardId: string,
  instanceGuid: string,
  initialCardId: string,
  onClose?: () => void
): () => void {
  const routeCleanups: Array<() => void> = [];
  // before any await — route() drains cleanups synchronously, so a
  // mid-load departure must still re-lock a reopened meeting
  if (instanceGuid !== "live") routeCleanups.push(() => relockOnLeave(boardId));
  // the CURRENT card's teardown + DOM — swapped on every in-place hop
  // (a walk hop never routes: the old card holds the screen under a
  // light overlay until the next one is built, then they swap — Ben's
  // "hold until the new one is ready")
  let innerCleanups: Array<() => void> = [];
  routeCleanups.push(() => {
    for (const fn of innerCleanups) fn();
  });
  // words too long to keep: leaving the screen asks first. Only while they
  // stand there, because the update notice waits for a guard (release/gate)
  const askFirst = () => mayLeaveLongWords(parent);
  const heldByWords = () => {
    const long = parent.querySelector(".ltk-cv-toolong") !== null;
    if (long && getLeaveGuard() === null) setLeaveGuard(askFirst);
    else if (!long && getLeaveGuard() === askFirst) setLeaveGuard(null);
  };
  for (const e of ["input", "focusout"]) parent.addEventListener(e, heldByWords);
  let currentWrap: HTMLElement | null = null;
  // two quick hops can resolve out of order (a memo-warm target beats a
  // cold one) — only the LATEST show may take the screen
  let showGen = 0;

  const show = (cardId: string, initial: boolean): void => {
    const gen = ++showGen;
    const cleanups: Array<() => void> = [];
    let pendingFlush: (() => Promise<void>) | null = null;
    const wrap = el("div", "app-screen-root"); // layout-transparent wrapper
    if (!initial) wrap.style.display = "none"; // built offstage, swapped when ready
    parent.appendChild(wrap);
    // hops: a small spinner OVER the old card, not a fresh quote screen
    let holdOverlay: HTMLElement | null = null;
    if (!initial && currentWrap) {
      const oldRow = currentWrap.querySelector<HTMLElement>(".app-card-row");
      if (oldRow) {
        oldRow.style.position = "relative";
        holdOverlay = el("div", "app-hold-overlay");
        holdOverlay.appendChild(el("div", "app-loading-spinner"));
        oldRow.appendChild(holdOverlay);
      }
    }
    /** Reveal this card: tear down + remove the previous one, take over. */
    const finish = () => {
      holdOverlay?.remove();
      if (gen !== showGen) {
        // superseded by a newer hop — discard quietly, touch nothing live
        for (const fn of cleanups) fn();
        wrap.remove();
        return;
      }
      if (!initial) {
        for (const fn of innerCleanups) fn();
        currentWrap?.remove();
        wrap.style.display = "";
      }
      currentWrap = wrap;
      innerCleanups = cleanups;
    };
    /** In-place hop to another card of the SAME walk: URL updates via
     *  pushState (Back still walks history through the router), no
     *  route remount, no flash. Modified clicks keep browser behaviour. */
    const hop = (targetCardId: string, href: string) => (e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      void mayLeaveLongWords(wrap).then((ok) => {
        if (!ok) return;
        window.history.pushState(null, "", href);
        setHashShown();
        show(targetCardId, false);
      });
    };
  // first entry paints the standard loading state; hops keep the old
  // card visible instead
  let stopLoading: () => void = () => undefined;
  void (async () => {
    if (initial) stopLoading = showLoading(wrap);
    const hosted = await detectHost();
    if (!hosted) {
      stopLoading();
      wrap.appendChild(
        el("div", "app-board-note", "The card editor needs the Power Apps host.")
      );
      finish();
      return;
    }
    // "live" = the card's standard content (template document), edited
    // from the board designer rather than a meeting record
    const isLive = instanceGuid === "live";
    // initiative charters read/write the header through the binding (P6d)
    let charterBinding: import("../../../controls/CanvasCard/types").CanvasBinding | undefined;
    const [board, instance] = await Promise.all([
      memo(`board|${boardId}`, () => getBoard(boardId)),
      isLive
        ? Promise.resolve(null)
        : memo(`inst|${instanceGuid}`, () => getInstance(instanceGuid)).catch((err: unknown) => {
            throw new Error(`its meeting could not be read (${err instanceof Error ? err.message : String(err)})`);
          }),
    ]);
    // whether a meeting is open or closed is on its record: with none, its
    // card is never opened as if it were open
    if (!isLive && !instance) {
      stopLoading();
      wrap.appendChild(el("p", "app-missing", "This meeting's record is no longer there."));
      finish();
      return;
    }
    // initiative boards: the role-holders front the assignee picker,
    // like a meeting's participants (the roster stays behind the search)
    let initiativePeople: { whoId: string; who: string; role?: string }[] = [];
    // an adjusted meeting's cards live in its override manifest, not
    // (necessarily) the board's own
    const manifest = board
      ? instance && instance.manifestRaw.trim().startsWith("{")
        ? parseManifest(instance.manifestRaw)
        : parseManifest(board.manifestRaw)
      : null;
    const slot = manifest?.slots.find((x) => x.cardId === cardId);
    if (!board || !manifest || !slot) {
      stopLoading();
      wrap.appendChild(el("p", "app-missing", `Unknown card ${cardId} on ${boardId}`));
      finish();
      return;
    }
    // a confidential meeting's cards are for its owner and participants
    // only: its records, and its living ones too, which for a shared card
    // are the same words (an initiative's board is held by the initiative)
    if (
      !(isLive && board.kind === "project") &&
      !canViewBoard(board.occurrenceSettingsRaw, currentViewer()?.objectId ?? "")
    ) {
      stopLoading();
      wrap.appendChild(
        el(
          "div",
          "app-board-note",
          "This meeting is confidential — only its owner and participants can view it."
        )
      );
      finish();
      return;
    }

    // …and a ritual's living card is its design: whoever may change that
    if (isLive && board.kind !== "project" && !(await mayDesignBoard(board))) {
      stopLoading();
      wrap.appendChild(el("div", "app-board-note", NOT_YOUR_DESIGN));
      finish();
      return;
    }

    // ---- meeting walk: rails to the top, tabs + Back inline ----
    // the sequence follows the board's nav order (unset cards trail in
    // layout order), so the tabs read as the meeting's running order
    const sequence = [...manifest.slots].sort((a, b) => {
      const ka = a.nav > 0 ? a.nav : 1000 + a.pos;
      const kb = b.nav > 0 ? b.nav : 1000 + b.pos;
      return ka - kb;
    });
    const seqIdx = sequence.findIndex((s) => s.cardId === cardId);
    // an initiative board's cards open on the live row (no occurrences);
    // they walk like a meeting's (Ben, 2026-10-08 — "back to the board to
    // reach the next card"). `isLive` alone means a TEMPLATE row only on
    // a meeting board.
    const projectBoard = board.kind === "project";
    const templateRow = isLive && !projectBoard;
    const walk = sequence.length > 1 && !templateRow;
    const slotBar = (s: (typeof sequence)[number]): string =>
      titleStripColor(s.settings, titleColors) || appTheme().titleBar;
    const editHref = (s: (typeof sequence)[number]) =>
      `#/edit/${boardId}/${instanceGuid}/${s.cardId}`;

    const saved = el("span", "app-board-status", "");
    const backHref =
      instance && instance.when !== ""
        ? `#/board/${boardId}/${encodeURIComponent(meetingAt(instance))}`
        : `#/board/${boardId}`;

    // the top bar is not on show here, so the card carries its own "?"
    const helpMark = cardHelp(slot.cardType, wrap);
    const helpOwn = helpMark !== null ? [helpMark] : [];

    // non-walk flavours (standard content, overlay, single-card board)
    // keep the classic toolbar; the walk view has no redundant top bar
    if (!walk) {
      const bar = el("div", "app-board-toolbar");
      const back = el("a", "app-btn", onClose ? "‹ Done" : "‹ Back") as HTMLAnchorElement;
      back.href = backHref;
      const heading =
        (slot.title || cardLabel(slot.cardType)) + (isLive && board.kind !== "project" ? " — standard content" : "");
      bar.append(back, el("span", "app-board-title", heading), saved);
      if (isLive) {
        // the standing-content hint is a MEETING notion; an initiative board
        // has no occurrences (2026-09-23)
        if (board.kind !== "project") {
          bar.appendChild(
            el(
              "span",
              "app-settings-note",
              "New meetings start from this unless they carry a previous meeting."
            )
          );
        }
        back.addEventListener("click", (e) => {
          e.preventDefault();
          // the pending action save lands BEFORE the board mounts and reads
          void (pendingFlush ? pendingFlush() : Promise.resolve()).then(() => {
            // overlay host closes in place; the route flavour walks back
            if (onClose) onClose();
            else window.history.back();
          });
        });
      }
      bar.append(...helpOwn);
      wrap.appendChild(bar);
    }

    // an initiative board's own reads START here and travel beside the
    // card's row and actions; they used to finish first, ten reads in a
    // row, on every card switch (Ben, 2026-11-17). The initiative's row,
    // settings and template are kept for the walk — any write to an
    // initiative drops them; the binding is built only for a card that
    // takes it — `initiativeBinds`, the rule the overview reads too
    // (the card re-renders itself after a bound write, 2026-09-15).
    /** Tell the others' windows of a save (set once the card is mounted). */
    let liveSaved: () => void = () => undefined;
    let initiativeCtx: InitiativeContext | null = null;
    const initiativeSide = board.boardId.startsWith("init-")
      ? import("../improvement/binding").then(async ({ initiativeContext, initiativeCardSide }) => {
          initiativeCtx = await memo(`initctx|${board.boardId}|${changeVersion("initiatives")}`, () => initiativeContext(board.boardId));
          return initiativeCardSide(board.boardId, {
            context: initiativeCtx,
            binds: initiativeBinds(slot.cardType, slot.settings),
            roster: () => memo("roster", () => listPeople()),
            onSaved: () => liveSaved(),
          });
        })
      : Promise.resolve(null);
    // awaited further down: a failure there must not surface here first
    initiativeSide.catch(() => undefined);
    const surface = isActionSurface(slot);
    // rollup scope: an action surface reads its configured source board
    // (empty = the board it sits on); a normal card reads its own actions
    const sourceBoardId = surface
      ? slotLinkSource(slot).boardId || boardId
      : boardId;
    const instanceKey = `${boardId}:${cardId}`;

    let row = null;
    if (!surface) {
      const policy = slotPolicy(slot);
      // live mode and shared cards both bind the instance-less row
      const bindLive = isLive || policy === "shared";
      row = bindLive
        ? await liveRow(boardId, cardId)
        : await instanceRow(instanceGuid, cardId);
      if (!row) {
        // no row yet (template never authored, or a card added to just
        // this meeting) — create its blank document on first open
        if (bindLive) {
          await ensureLiveRow(boardId, cardId, slot.cardType);
          row = await liveRow(boardId, cardId);
        } else {
          await createInstanceRow(instanceGuid, boardId, cardId, slot.cardType, "", "");
          row = await instanceRow(instanceGuid, cardId);
        }
      }
      if (!row) {
        stopLoading();
        wrap.appendChild(
          el("p", "app-missing", "No data row for this card yet — open the meeting first.")
        );
        finish();
        return;
      }
    }

    const mounter = cardMounter(slot.cardType);
    if (!mounter) {
      stopLoading();
      wrap.appendChild(
        el(
          "div",
          "app-board-note",
          `The ${slot.cardType} editor is not registered in the app yet ` +
            `(currently: ${supportedCardTypes().join(", ")}).`
        )
      );
      return;
    }

    const [roster, actions, palettes, side] = await Promise.all([
      memo("roster", () => listPeople()),
      surface ? actionsForBoard(sourceBoardId) : actionsForInstance(instanceKey),
      memo("palettes", () => appPalettes()),
      initiativeSide.catch(() => null),
    ]);
    charterBinding = side?.binding;
    initiativePeople = side?.assignees ?? [];
    stopLoading(); // everything below builds synchronously
    const viewer = currentViewer();
    const palette = paletteMap(palettes.states);
    const titleColors = paletteMap(palettes.titles);

    const theme = appTheme();
    const strip = titleStripColor(slot.settings, titleColors);
    if (strip !== "") theme.titleBar = strip;

    // action upserts are debounced per emitted set; the LAST set wins
    // (controls emit the full set every time, upsert is by action id)
    let actionsTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingSet: typeof actions | null = null;
    /** The last set handed over: what a retry saves. */
    let latestSet: typeof actions = actions;
    let queue: Promise<unknown> = Promise.resolve();
    // the card hands over its WHOLE list; the store writes only what
    // changed on it (2026-12-25: one tick re-saved every action on the
    // board, over whatever others had changed since this card opened)
    let actionEdits = 0;
    let sending = 0;
    const sendActions = async (): Promise<void> => {
      const wrote = await track(upsertActions(latestSet, sourceBoardId, { onlyChanged: true }));
      if (wrote === 0) return;
      saved.textContent = `saved ${new Date().toLocaleTimeString()}`;
      window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
    };
    const flushActions = (): Promise<void> => {
      if (actionsTimer !== null) {
        clearTimeout(actionsTimer);
        actionsTimer = null;
      }
      const set = pendingSet;
      pendingSet = null;
      if (set) {
        latestSet = set;
        sending++;
        // a failure is shown and never ends the queue: until 2026-12-25
        // one failed save stopped every later one on the open card
        queue = queue.then(async () => {
          const ok = await guardSave(`actions|${instanceKey}`, `actions on “${slot.title || cardLabel(slot.cardType)}”`, sendActions(), sendActions);
          if (!ok) saved.textContent = "not saved";
        }).finally(() => sending--);
      }
      return queue.then(() => undefined);
    };
    // leaving the view FLUSHES a pending save (it used to cancel it —
    // the last edit was lost, and the board mounted before the write).
    // The DOCUMENT's debounced save too (2026-10-01): every card type
    // saves through the shared saver, and the overview read its rows
    // while that save was still on its timer — a card one edit behind
    // `appLeaving` is the one list of what waits (2026-12-29), the words
    // still being typed in the card before the document they go into
    cleanups.push(() => {
      // a box being typed in writes as it is left, and a card taken away
      // (the browser's Back) never left it (2027-01-02)
      const at = document.activeElement;
      if (at instanceof HTMLElement && wrap.contains(at)) at.blur();
      appLeaving();
      void flushActions();
    });
    // and the app put away on a phone: the actions are on that list
    cleanups.push(onLeaving(() => void flushActions()));
    // an action linked elsewhere in the dialog has left this card: save,
    // then re-mount in place so the list it left no longer shows it
    const onMoved = () => {
      window.setTimeout(() => void flushActions().then(() => window.dispatchEvent(new Event("hashchange"))), 0);
    };
    window.addEventListener(ACTION_MOVED_EVENT, onMoved);
    cleanups.push(() => window.removeEventListener(ACTION_MOVED_EVENT, onMoved));
    // the endorsement rule changed an action at the write (a kanban drop
    // cannot apply it itself): show the card as the store now holds it
    window.addEventListener(ACTION_RULED_EVENT, onMoved);
    cleanups.push(() => window.removeEventListener(ACTION_RULED_EVENT, onMoved));
    pendingFlush = flushActions;
    const pushActions = (set: typeof actions) => {
      pendingSet = set;
      actionEdits++;
      if (actionsTimer !== null) clearTimeout(actionsTimer);
      actionsTimer = setTimeout(() => void flushActions(), 500);
    };

    // full-height rails either side (stretching past the tabs to the
    // top); between them a column of [tabs … saved · Back] + the editor
    let host: HTMLElement;
    if (walk) {
      const walkRow = el("div", "app-card-row");
      wrap.appendChild(walkRow);
      const rail = (slot: (typeof sequence)[number] | null, dir: "prev" | "next") => {
        // glyph + caption + aria — never a bare chevron (review Phase 3.5)
        const arrow = el("a", `app-card-arrow`) as HTMLAnchorElement;
        if (slot) helpName("shared.cardframe.step", arrow);
        arrow.appendChild(el("span", "app-card-arrow-glyph", dir === "prev" ? "‹" : "›"));
        arrow.appendChild(el("span", "app-card-arrow-cap", dir === "prev" ? "PREV" : "NEXT"));
        if (slot) {
          const label = slot.title || cardLabel(slot.cardType);
          arrow.href = editHref(slot);
          arrow.title = label;
          // the phone stacks the rails above and below the card (M2) and
          // has room to say where each one goes; desktop hides this
          arrow.appendChild(el("span", "app-card-arrow-name", label));
          arrow.setAttribute(
            "aria-label",
            `${dir === "prev" ? "Previous" : "Next"} card: ${label}`
          );
          arrow.addEventListener("click", hop(slot.cardId, editHref(slot)));
        } else {
          arrow.classList.add("app-card-arrow-off");
          arrow.setAttribute("aria-hidden", "true");
        }
        return arrow;
      };
      const head = el("div", "app-card-head");
      const strip = helpName("shared.cardframe.tabs", el("div", "app-card-tabs"));
      // windowed, never scrolling: on big boards the cards around the
      // current one (± 3) show their titles; the rest compress to their
      // order number (still clickable, full title on hover)
      const WINDOW = 3;
      let start = 0;
      let end = sequence.length;
      if (sequence.length > 2 * WINDOW + 1) {
        start = Math.max(0, seqIdx - WINDOW);
        end = Math.min(sequence.length, start + 2 * WINDOW + 1);
        start = Math.max(0, end - (2 * WINDOW + 1));
      }
      // in-window tabs by name; the remainder behind ONE labelled menu
      // (review Phase 3.1/3.2 — no number stubs, no opacity-as-selection)
      sequence.forEach((s, i) => {
        if (i < start || i >= end) return;
        const label = `${i + 1} · ${s.title || cardLabel(s.cardType)}`;
        const tab = el("a", "app-card-tab", label) as HTMLAnchorElement;
        const bg = slotBar(s);
        if (s.cardId === cardId) {
          tab.style.background = bg;
          tab.style.color = textOn(bg);
          tab.classList.add("app-card-tab-on");
        } else {
          // inactive = a tint of its own strip colour, readable text
          tab.style.background = `color-mix(in srgb, ${bg} 13%, #fff)`;
          tab.style.color = readableShade(bg);
        }
        tab.href = editHref(s);
        tab.title = label;
        if (s.cardId !== cardId) {
          tab.addEventListener("click", hop(s.cardId, editHref(s)));
        }
        strip.appendChild(tab);
      });
      const hiddenSlots = sequence
        .map((s, i) => ({ s, i }))
        .filter(({ i }) => i < start || i >= end);
      if (hiddenSlots.length > 0) {
        const more = el(
          "button",
          "app-btn app-card-tabmore",
          `＋ ${hiddenSlots.length} more ▾`
        ) as HTMLButtonElement;
        more.type = "button";
        helpName("shared.cardframe.hidden", more);
        more.setAttribute("aria-haspopup", "menu");
        more.setAttribute("aria-expanded", "false");
        // the shared menu (issue review 2026-12-02, issue 2): placed by
        // the one rule on document.body — the tabs strip clips its own
        // overflow (that is the windowing). Its rows stay LINKS, so a
        // middle click still opens a card in a new tab.
        let menu: MenuHandle | null = null;
        more.addEventListener("click", (e) => {
          e.stopPropagation();
          const entries: MenuEntry[] = hiddenSlots.map(({ s, i }) => {
            const item = el("a", "app-cp-menu-item", `${i + 1} · ${s.title || cardLabel(s.cardType)}`) as HTMLAnchorElement;
            item.href = editHref(s);
            item.setAttribute("role", "menuitem");
            item.tabIndex = -1;
            const go = hop(s.cardId, editHref(s));
            item.addEventListener("click", (ev) => {
              menu?.close();
              go(ev);
            });
            return { custom: item };
          });
          menu = openMenu(more, entries);
        });
        cleanups.push(() => menu?.close());
        strip.appendChild(more);
      }
      const backBtn = el("a", "app-btn app-card-back", "‹ Back to board") as HTMLAnchorElement;
      backBtn.href = backHref;
      helpName("shared.cardframe.back", backBtn);
      backBtn.title = "Back to the board";

      // title line above the tabs: meeting name + occurrence details on
      // the left (closed = a chip with the word, review Phase 3.3),
      // walk position, then saved status and Back on the right
      const titleRow = el("div", "app-card-titlerow");
      const nameEl = el("span", "app-card-meeting", board.name);
      nameEl.title = board.name;
      titleRow.appendChild(nameEl);
      const meta = occurrenceMeta(board, instance);
      if (meta !== "") {
        const metaEl = el("span", "app-card-meta", meta);
        metaEl.title = meta;
        titleRow.appendChild(metaEl);
      }
      if (projectBoard) {
        // the initiative's stage pill where a meeting shows its occurrence
        // — loaded lazily, the walk never waits on it
        void Promise.all([import("../store/initiatives"), import("../improvement/templateModel")]).then(([inits, tm]) =>
          inits.listInitiatives().then((all) => {
            const i = all.find((x) => x.boardId === boardId);
            const st = i ? i.snapshot.stages.find((s) => s.id === i.stageId) : undefined;
            if (!st || !nameEl.isConnected) return;
            const chip = el("span", "app-card-stagechip", st.name);
            const tok = tm.PDCA_TOKENS[st.pdca];
            chip.style.background = tok.bg;
            chip.style.color = tok.fg;
            nameEl.after(chip);
          })
        ).catch(() => undefined);
      }
      if (instance && effectivelyClosed(instance, board.zone)) {
        titleRow.appendChild(statusChip("🔒 Closed", "neutral"));
      } else if (!templateRow && lockedCard(slot.settings)) {
        const chip = statusChip("🔒 Read only", "neutral");
        chip.title = "This card is changed in the board's setup, not in a meeting.";
        titleRow.appendChild(chip);
      }
      if (seqIdx >= 0 && sequence.length > 1) {
        titleRow.appendChild(statusChip(`Card ${seqIdx + 1} of ${sequence.length}`, "neutral"));
      }
      // ▶ Present (Ben, 2026-08-26): browser fullscreen for the meeting
      // walk, same as the Priorities tab — a card hop remounts this
      // chrome, so the label reads the live fullscreen state each time.
      // The hosted player's iframe may refuse; the rejection is swallowed
      // and the walk carries on windowed.
      const present = el(
        "button",
        "app-btn app-card-present",
        document.fullscreenElement !== null ? "✕ Exit present" : "▶ Present"
      ) as HTMLButtonElement;
      present.type = "button";
      helpName("shared.cardframe.present", present);
      present.title = "Full screen for the meeting";
      const paintPresent = () => {
        present.textContent = document.fullscreenElement !== null ? "✕ Exit present" : "▶ Present";
      };
      present.addEventListener("click", () => {
        if (document.fullscreenElement !== null) void document.exitFullscreen().catch(() => {});
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      });
      document.addEventListener("fullscreenchange", paintPresent);
      cleanups.push(() => document.removeEventListener("fullscreenchange", paintPresent));
      // what comes and goes (who else is here, when it was saved) stands
      // left of the buttons, which never move from under a press
      titleRow.append(el("span", "app-bar-gap"), saved, ...helpOwn, present, backBtn);
      wrap.insertBefore(titleRow, walkRow);

      head.appendChild(strip);
      // header above the rails; padding keeps it aligned with the editor
      wrap.insertBefore(head, walkRow);
      walkRow.appendChild(rail(seqIdx > 0 ? sequence[seqIdx - 1] : null, "prev"));
      host = editorHost(walkRow, { capped: true });
      walkRow.appendChild(
        rail(seqIdx >= 0 && seqIdx < sequence.length - 1 ? sequence[seqIdx + 1] : null, "next")
      );
    } else {
      host = editorHost(wrap, { capped: true });
    }
    const rowGuid = row?.id ?? "";
    const saveName = `“${slot.title || cardLabel(slot.cardType)}”`;
    /** A save of the document is watched: said when made, and when refused. */
    const watchSave = (save: Promise<void>, retry: () => Promise<void>): void => {
      // tracked: the board mounting after this view waits for it
      void guardSave(`card|${rowGuid}`, saveName, track(save), () => track(retry())).then((ok) => {
        saved.textContent = ok ? `saved ${new Date().toLocaleTimeString()}` : "not saved";
        if (ok) liveSaved();
      });
    };
    // who else has it open, and what they change (two people on one card).
    // Not for a closed meeting, which nobody can change
    const live =
      instance && effectivelyClosed(instance, board.zone)
        ? null
        : liveCard({
            key: liveKey(slot.cardType, boardId, cardId, rowGuid),
            host,
            me: { whoId: viewer?.objectId ?? "", who: viewer?.name ?? "" },
            onLook: () => take?.look() ?? Promise.resolve(false),
            settle: () => take?.settle(),
          });
    if (live) {
      liveSaved = live.saved;
      // marks and readings, and actions, wherever this window wrote them
      cleanups.push(whenWritten([READINGS_TOPIC, "actions"], live.saved));
      saved.before(helpName("shared.cardframe.here", live.box));
      cleanups.push(live.stop);
    }
    // one save of the document at a time, the newest always the last, and
    // each laid over the record as it stands (two people on one card)
    let cardScreen: CardScreen | null = null;
    let take: TakeIn | null = null;
    const cardDoc = row
      ? openStored(row, slot.cardType, slot.settings, {
          again: watchSave,
          // the same thing changed by two: this window's stands, and the
          // other's words are shown, to put back if they were better
          onClash: (clashes) =>
            void import("../live/clashNotice").then((m) => {
              if (gone) return;
              m.tellOfClashes(rowGuid, clashes, live?.other() ?? "somebody else", () => "", (c) => {
                if (!cardDoc || !cardScreen) return;
                flushPendingSaves(); // what is on the screen, all of it
                const json = cardDoc.withTheirs(c);
                cardScreen.show(json, actions, true);
                watchSave(cardDoc.put({ outputJson: json, tileSvg: null }), cardDoc.retry);
              });
            }),
        })
      : null;
    let gone = false;
    cleanups.push(() => {
      gone = true;
      if (row) void import("../live/clashNotice").then((m) => m.forgetClashes(rowGuid));
    });

    // The universal "＋ Action" button — a card-LEVEL linked action from
    // every card's title bar (in addition to whatever a card raises from
    // its own elements). Registered as a title-bar extra so it survives
    // the editors' re-renders. Not on action surfaces (they ARE the
    // actions), not on the template's live row (a template must not
    // accumulate meeting actions), not when the card disables actions.
    const actionsDisabled =
      ((slot.settings.config ?? {}) as Record<string, unknown>).disableActions === true;
    const closedNow = instance ? effectivelyClosed(instance, board.zone) : false;
    // the card's own "Read only" (Common settings; a tick nothing read until
    // 2026-12-31): in a meeting it stands as a closed meeting's card does.
    // Its content is written in the board's setup
    const locked = closedNow || (!templateRow && lockedCard(slot.settings));
    // not on a template row (a template must not accumulate meeting
    // actions) — an initiative's live row raises actions like any card
    if (!surface && !templateRow && !actionsDisabled) {
      const dlgHost = el("div", "app-dlghost");
      host.appendChild(dlgHost);
      setTitleBarExtras(host, () => {
        const btn = el("button", "ltk-titlebar-btn", "＋ Action") as HTMLButtonElement;
        btn.type = "button";
        btn.title = "Raise or manage an action linked to this card";
        helpName("shared.cardframe.action", btn);
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          openActionManager({
            host: dlgHost,
            actions,
            source: "card",
            sourceId: cardId,
            // the discussion often reveals the action belongs to another
            // card — every non-action-surface slot is offered (Ben, 2026-08-31)
            linkTargets: manifest.slots
              .filter((sl) => !isActionSurface(sl))
              .map((sl) => ({ key: `${boardId}:${sl.cardId}`, label: sl.title || cardLabel(sl.cardType) })),
            linkTarget: instanceKey,
            seedIssue: slot.title || cardLabel(slot.cardType),
            people: assigneePeople(
              (() => {
                const info = parseMeetingInfo(board.occurrenceSettingsRaw);
                return [...(info?.owner ? [info.owner] : []), ...(info?.participants ?? []), ...initiativePeople];
              })(),
              roster
            ),
            doneColor: theme.legend[1] ?? "#107c10",
            readOnly: locked,
            canRaise: !locked,
            onChanged: () =>
              pushActions(
                actions.map((a) => (a.instanceId === "" ? { ...a, instanceId: instanceKey } : a))
              ),
          });
        });
        return [btn];
      });
      cleanups.push(() => setTitleBarExtras(host, null));
    }

    const mounted = mounter({
        host,
        title: slot.title || cardLabel(slot.cardType),
        boardId,
        cardId,
        outputJson: row?.outputJson ?? "",
        // assignee chips: the meeting's own people (owner + participants),
        // or an initiative board's role-holders, up front — the rest of
        // the roster behind the search box. A board with neither keeps
        // the full roster as chips.
        people: assigneePeople(
          (() => {
            const info = parseMeetingInfo(board.occurrenceSettingsRaw);
            return [
              ...(info?.owner ? [info.owner] : []),
              ...(info?.participants ?? []),
              ...initiativePeople,
            ];
          })(),
          roster
        ),
        theme,
        palette,
        // a closed meeting presents its saved state — every card
        // read-only. Effective-closed also covers a >24h meeting whose
        // board nobody has visited (status still "open", never swept).
        readOnly: locked,
        settings: slot.settings,
        patchSettings: async (patch) => {
          const { patchCardSettings } = await import("../store/slotSettings");
          await patchCardSettings(instanceGuid, boardId, cardId, patch);
          for (const k of [`board|${boardId}`, `inst|${instanceGuid}`]) walkMemo.delete(k);
        },
        instanceKey,
        instanceWhen: instance?.when ?? "",
        instanceTopic: instance ? topicForDate(board.occurrenceSettingsRaw, instance.planned ?? instance.when) : "",
        rotation: topicThings(board.occurrenceSettingsRaw),
        binding: charterBinding,
        actions,
        sources: manifest.slots
          .filter((s) => !isActionSurface(s))
          .map((s) => ({
            instanceId: `${boardId}:${s.cardId}`,
            label: s.title || cardLabel(s.cardType),
          })),
        viewer: {
          whoId: viewer?.objectId ?? "",
          who: viewer?.name ?? "",
        },
        onSave: (outputJson, tileSvg) => {
          if (!cardDoc) return; // action surfaces have no document row
          watchSave(cardDoc.put({ outputJson, tileSvg }), cardDoc.retry);
        },
        onActions: pushActions,
        // Adopt the frame the board already loaded rather than building our
        // own: the same element keeps its document, so opening an embed
        // costs nothing — no reload, and no repeat of the Power BI autoAuth
        // handshake. If the board never loaded one (a deep link straight to
        // the card), acquireFrame creates it here instead.
        onEmbedFrame: (slot, url) => {
          const key = frameKey(boardId, cardId);
          // a Power BI card is being opened (embedReload.ts): told BEFORE
          // the frame is acquired, so one made now is not loaded twice
          embedReload.cardOpened(key, url);
          acquireFrame(key, url);
          placeFrame(key, slot);
        },
        onScreen: (s) => (cardScreen = s),
      });
    cleanups.push(mounted);
    // what others change comes in on the open card. A closed meeting has no
    // `live`, and so never looks
    const initiative = charterBinding ? (initiativeCtx as InitiativeContext | null) : null;
    take = takeIn({
      host,
      card: cardDoc,
      screen: () => cardScreen,
      actions: {
        list: actions,
        read: () => (surface ? actionsForBoard(sourceBoardId) : actionsForInstance(instanceKey)),
        // the Gantt writes a date by itself, past `sendActions`
        edits: () => `${actionEdits}|${changeStamp(["actions"])}`,
        unsaved: () => pendingSet !== null || sending > 0 || actionsTravelling(),
      },
      linked: initiative ? (free) => import("../store/initiatives").then((m) => m.freshenInitiative(initiative.i, free)) : undefined,
    });
    if (initiative) {
      const onShown = (e: Event) => {
        if ((e as CustomEvent).detail?.id !== initiative.i.id) return;
        take?.redraw();
        liveSaved();
      };
      window.addEventListener("ltk-initiative-shown", onShown);
      cleanups.push(() => window.removeEventListener("ltk-initiative-shown", onShown));
    }
    // Park THIS card's frame on teardown — not every frame. A walk hop
    // mounts the next card BEFORE tearing the old one down (hold-until-
    // ready), so parkAllFrames() here hid the frame the incoming Embed
    // card had just placed: hop away from a Power BI embed and back, and
    // it stayed blank (Ben, 2026-08-17). Only the current card's frame is
    // ever placed in the editor, so its own key is the whole job.
    cleanups.push(() => placeFrame(frameKey(boardId, cardId), null));
    stopLoading();
    finish();
  })().catch((err) => {
    // a failed load must never strand the hold overlay or a hidden wrap
    stopLoading();
    wrap.appendChild(
      el(
        "div",
        "app-board-note",
        `The card could not load: ${err instanceof Error ? err.message : String(err)}`
      )
    );
    wrap.appendChild(tryAgain(() => show(cardId, false)));
    finish();
  });
  };

  show(initialCardId, true);
  return () => routeCleanups.forEach((fn) => fn());
}
