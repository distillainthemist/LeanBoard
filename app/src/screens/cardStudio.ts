// The card studio (docs/leanboard-card-studio-plan.md) — one overlay per
// card, replacing the composer's side pane AND the separate standard-content
// screen: the live card fills the left pane and is directly editable (that IS
// setting standard content), its properties sit on the right, and Cancel /
// Save complete the edit.
//
// Everything is BUFFERED so Cancel means something. Today's composer autosaves
// settings (600ms) and the card's own saver autosaves its document (400ms);
// here both are held in memory and written once, on Save:
//
//   settings → the draft, applied to the slot only on save
//   document → onSave captured to `pendingDoc`, written to the live row on save
//   tile svg → the freshest onTile snapshot, saved with the document (so the
//              composer no longer needs its offscreen re-render)
//
// Writes that would ESCAPE that buffer are prevented rather than undone:
// `designTime: true` stops mounters writing to the store themselves (series
// rows, the StatusTile status log) and hides action raising, and cards with no
// authorable standard content render read-only (CardSpec.standardContent).

import { CardSettingsEditor } from "../../../controls/CardSettings/editor";
import { cardLabel, cardSpec } from "../../../controls/CardSettings/registry";
import {
  BoardRef,
  parseDraft,
  SettingsDraft,
  serializeDraft,
} from "../../../controls/CardSettings/types";
import { paletteMap, titleStripColor } from "../../../shared/palette";
import { assigneePeople } from "../../../shared/schema/people";
import { appLeaving } from "../../../shared/ui/leaving";
import { clear, el } from "../../../shared/ui/dom";
import { cardMounter } from "../cardRegistry";
import { appTheme } from "../cardHost";
import { markDialog, trapFocus } from "../focusTrap";
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import DESIGN_SHAPES from "../help/shapes/design.generated.json";
import { mayLeaveLongWords, promptConfirm, promptUnsaved } from "../prompts";
import { ensureLiveRow, liveRow } from "../store/cards";
import { openStored } from "../store/openCard";
import { appPalettes } from "../store/config";
import { ManifestSlot, slotPolicy } from "../store/mappers";
import { policyMoved } from "../store/policyMoved";
import { listPeople } from "../store/people";
import { getBoard } from "../store/boards";
import { parseMeetingInfo } from "../../../shared/schema/meeting";

helpShapes(DESIGN_SHAPES);

export type StudioResult = "saved" | "cancelled" | "archived" | "duplicated";

export interface StudioOptions {
  boardId: string;
  /** The slot being edited. Mutated ONLY on save. */
  slot: ManifestSlot;
  /** Boards offered to the source pickers (LinkCard, action surfaces). */
  boards: BoardRef[];
  /** Just added: Cancel then drops the slot, since nothing was committed. */
  isNew?: boolean;
  /**
   * "board" edits the board template (standard content editable, Archive
   * offered). "instance" adjusts one meeting: the left pane previews THAT
   * meeting's content read-only — standard content is a template concept —
   * and there is no Archive.
   */
  mode?: "board" | "instance";
  /** Instance mode: that meeting's stored document, for the preview. */
  instanceDoc?: string;
  /**
   * The card's standard-content document, when the caller already has it —
   * the composer does, for every card, to draw its previews. Supplying it
   * skips a read and lets the pane open editable immediately; without it
   * the studio fetches, and the pane stays READ-ONLY until it arrives so an
   * edit can never be saved over content that had not loaded yet.
   */
  standardDoc?: string;
  /**
   * `standardDoc` is NEW content that has never been stored — a copied card's
   * starting point. It must be written on Save even if the maker never
   * touches the card, so it counts as pending from the outset.
   */
  seedDoc?: boolean;
  /** Persist the manifest. Called after the slot is updated, before close. */
  persist: (slot: ManifestSlot) => Promise<void>;
  /** Board mode only: move this card to the manifest's archive. */
  onArchive?: () => Promise<void>;
  /** Board mode only: offer "Duplicate" (the caller makes the copy). */
  canDuplicate?: boolean;
}

/** How long the settings pane must be quiet before the preview re-mounts.
 *  Longer than the card saver's 400ms debounce, so an in-card edit made just
 *  before a settings change has already landed in `pendingDoc`. */
const REMOUNT_QUIET_MS = 600;

/** The slot's settings as a draft (title/type folded in, as CardSettings wants). */
function draftFromSlot(slot: ManifestSlot): SettingsDraft {
  return parseDraft(
    JSON.stringify({ ...slot.settings, cardType: slot.cardType, title: slot.title })
  );
}

/** Fold an edited draft back into a slot (settings stay sparse). */
function applyDraft(slot: ManifestSlot, draft: SettingsDraft): void {
  slot.title = draft.title.trim();
  const raw = serializeDraft(draft);
  slot.settings = raw === "" ? {} : (JSON.parse(raw) as Record<string, unknown>);
}

/**
 * Open the studio. Resolves once the overlay closes, with what happened —
 * the composer repaints on "saved" and drops a new slot on "cancelled".
 */
export function openCardStudio(opts: StudioOptions): Promise<StudioResult> {
  return new Promise<StudioResult>((resolve) => {
    const mode = opts.mode ?? "board";
    const spec = cardSpec(opts.slot.cardType);
    /** Does this card have standard content a maker can author at all? */
    const authorable = mode === "board" && (spec?.standardContent ?? "edit") === "edit";
    /** …and has that content actually loaded? Editing before it lands could
     *  save an empty document over the real one. */
    let docReady = opts.standardDoc !== undefined || mode === "instance";
    const editable = () => authorable && docReady;

    // ---- buffers (nothing here reaches the store until Save) ----
    const draft = draftFromSlot(opts.slot);
    let policyBefore = slotPolicy(opts.slot);
    // null = the document was never edited, so Save leaves the row alone
    let pendingDoc: string | null = opts.seedDoc ? (opts.standardDoc ?? "") : null;
    let pendingSvg = "";
    let dirty = false;
    let saving = false;

    /** What the card has not handed over yet, now: the words in a box being
     *  typed in, and an edit still on the saver's delay (as cardEditor does
     *  on leaving). Before anything decides by `dirty` or `pendingDoc`. */
    const takeEdits = () => {
      const at = document.activeElement;
      if (at instanceof HTMLElement && cardHost.contains(at)) at.blur();
      appLeaving();
    };

    // ---- chrome ----
    const overlay = el("div", "app-studio-overlay");
    const panel = el("div", "app-studio-panel");
    overlay.appendChild(panel);

    const typeLabel = cardLabel(opts.slot.cardType);
    const head = el("div", "app-studio-head");
    const titleWrap = el("div", "app-studio-titlewrap");
    const titleEl = el("span", "app-studio-title", opts.slot.title || typeLabel);
    const dot = el("span", "app-studio-dot", "•");
    dot.title = "Unsaved changes";
    dot.style.visibility = "hidden";
    // the type is only worth showing when it is not already the title — an
    // untitled Embed card read "Embed  Embed"
    const typeEl = el("span", "app-studio-type", "");
    const paintType = () => {
      const t = titleEl.textContent ?? "";
      typeEl.textContent = t === typeLabel ? "" : typeLabel;
    };
    paintType();
    titleWrap.append(titleEl, dot, typeEl);
    head.appendChild(titleWrap);

    const headActions = el("div", "app-studio-headactions");
    if (mode === "board" && opts.canDuplicate) {
      const dup = helpName("design.card.duplicate", el("button", "app-btn", "Duplicate")) as HTMLButtonElement;
      dup.title = "Add another card set up like this one, with its standard content";
      dup.addEventListener("click", () => {
        void (async () => {
          // duplicating copies what is SAVED, so settle the edit first
          takeEdits();
          if (!(await mayLeaveLongWords(cardHost))) return;
          if (dirty) {
            const choice = await promptUnsaved();
            if (choice === "cancel") return;
            if (choice === "save") return void doSave("duplicated");
          }
          close("duplicated");
        })();
      });
      headActions.appendChild(dup);
    }
    if (mode === "board" && opts.onArchive) {
      const archive = helpName("design.card.archive", el("button", "app-btn", "Archive card")) as HTMLButtonElement;
      archive.title = "Take this card off the board, keeping it (and its data) to restore later";
      archive.addEventListener("click", () => {
        void (async () => {
          const named = draft.title.trim();
          const ok = await promptConfirm({
            title: named !== "" ? `Archive "${named}"?` : `Archive this ${typeLabel} card?`,
            note: "It comes off the board but keeps its settings and saved content — add it back any time from ＋ Add card → Archived.",
            confirmLabel: "Archive card",
          });
          if (!ok) return;
          // it is kept as it was last SAVED, so settle the edit first
          takeEdits();
          if (!(await mayLeaveLongWords(cardHost))) return;
          if (dirty) {
            const choice = await promptUnsaved();
            if (choice === "cancel") return;
            if (choice === "save") return void doSave("archived", opts.onArchive);
          }
          await opts.onArchive!();
          close("archived");
        })();
      });
      headActions.appendChild(archive);
    }
    // undo/redo for on-canvas layout edits (designable cards only); wired
    // once the reverse channel below exists
    const undoBtn = helpName("design.card.undo", el("button", "app-btn app-studio-undo", "↶ Undo")) as HTMLButtonElement;
    const redoBtn = el("button", "app-btn app-studio-undo", "↷ Redo") as HTMLButtonElement;
    undoBtn.title = "Undo the last layout change";
    redoBtn.title = "Redo";
    if (mode === "board" && spec?.designable === true) {
      headActions.prepend(undoBtn, redoBtn);
    }
    // the studio lies over the top bar, so its help is its own "?"
    headActions.appendChild(helpButton("design.card", panel));
    head.appendChild(headActions);
    panel.appendChild(head);

    const body = el("div", "app-studio-body");
    const leftWrap = el("div", "app-studio-left");
    const leftLabel = el("div", "app-studio-panelabel");
    const leftTitle = el("span", "app-studio-panelabel-t", authorable ? "Standard content" : "Preview");
    const leftSub = el("span", "app-studio-panelabel-s", "");
    const paintLeftLabel = () => {
      leftSub.textContent = authorable
        ? docReady
          ? "what a new meeting starts from"
          : "loading…"
        : mode === "instance"
          ? "this meeting's content — edit it on the board"
          : (spec?.standardContentNote ?? "read-only");
    };
    paintLeftLabel();
    leftLabel.append(leftTitle, leftSub);
    if (authorable) helpName("design.card.standard", leftLabel);
    else helpName("design.card.preview", leftLabel);
    const cardHost = el("div", "app-studio-card");
    leftWrap.append(leftLabel, cardHost);

    const rightWrap = el("div", "app-studio-right");
    const rightLabel = el("div", "app-studio-panelabel");
    rightLabel.append(el("span", "app-studio-panelabel-t", "Properties"));
    const settingsHost = el("div", "app-studio-props");
    rightWrap.append(rightLabel, settingsHost);

    body.append(leftWrap, rightWrap);
    panel.appendChild(body);

    const foot = el("div", "app-studio-foot");
    const status = el("span", "app-studio-status", "");
    const cancelBtn = el("button", "app-btn", "Cancel") as HTMLButtonElement;
    const saveBtn = helpName("design.card.save", el("button", "app-btn app-btn-primary", "Save")) as HTMLButtonElement;
    foot.append(status, el("span", "app-bar-gap"), cancelBtn, saveBtn);
    panel.appendChild(foot);

    document.body.appendChild(overlay);
    markDialog(panel, `${opts.slot.title || cardLabel(opts.slot.cardType)} — card setup`);
    const untrap = trapFocus(panel);

    // ---- lifecycle ----
    let unmountCard: () => void = () => undefined;
    let settings: CardSettingsEditor | null = null;
    let remountTimer: ReturnType<typeof setTimeout> | null = null;
    /** Work a card's own settings pane defers to the studio's Save. */
    const afterSave: (() => Promise<void>)[] = [];

    const close = (result: StudioResult) => {
      if (remountTimer !== null) clearTimeout(remountTimer);
      unmountCard();
      settings?.destroy();
      document.removeEventListener("keydown", onKey, true);
      untrap();
      overlay.remove();
      resolve(result);
    };

    const markDirty = () => {
      dirty = true;
      dot.style.visibility = "visible";
    };

    // ---- the reverse channel (canvas plan D0) ----
    // A card with an on-canvas design mode edits its OWN config and pushes
    // the change back here. The draft takes it, the settings pane repaints
    // to match, and the card is NOT remounted — it already reflects itself.
    // Undo/redo is a studio-session stack of those config keys' values.
    const designLayout =
      mode === "board" && (spec?.designable ?? false) === true;
    /** Card → inspector selection, set by the mounter's registerSelectField. */
    let selectOnCard: ((id: string | null) => void) | null = null;
    interface PatchSnapshot {
      key: string;
      value: unknown;
    }
    const undoStack: PatchSnapshot[] = [];
    const redoStack: PatchSnapshot[] = [];
    const cfgValue = (key: string): unknown => draft.config[key];
    const applyConfig = (key: string, value: unknown) => {
      if (value === undefined) delete draft.config[key];
      else draft.config[key] = value;
      markDirty();
      settings?.setDraft(draft, true); // repaint the pane; no card remount
    };
    const onConfigPatch = (key: string, value: unknown) => {
      undoStack.push({ key, value: cfgValue(key) });
      if (undoStack.length > 50) undoStack.shift();
      redoStack.length = 0;
      applyConfig(key, value);
      paintUndo();
    };
    const undo = () => {
      const s = undoStack.pop();
      if (!s) return;
      redoStack.push({ key: s.key, value: cfgValue(s.key) });
      applyConfig(s.key, s.value);
      mountCard(); // the card must now show the reverted layout
      paintUndo();
    };
    const redo = () => {
      const s = redoStack.pop();
      if (!s) return;
      undoStack.push({ key: s.key, value: cfgValue(s.key) });
      applyConfig(s.key, s.value);
      mountCard();
      paintUndo();
    };
    const paintUndo = () => {
      undoBtn.disabled = undoStack.length === 0;
      redoBtn.disabled = redoStack.length === 0;
    };
    undoBtn.addEventListener("click", undo);
    redoBtn.addEventListener("click", redo);
    paintUndo();

    const tryCancel = () => {
      void (async () => {
        takeEdits();
        if (!(await mayLeaveLongWords(cardHost))) return;
        if (!dirty) return close("cancelled");
        const choice = await promptUnsaved();
        if (choice === "cancel") return;
        if (choice === "save") return void doSave();
        close("cancelled");
      })();
    };

    /** `last` is done once all of it is saved, before the studio closes. */
    const doSave = async (then: StudioResult = "saved", last?: () => Promise<void>) => {
      if (saving) return;
      takeEdits();
      if (!(await mayLeaveLongWords(cardHost)) || saving) return;
      saving = true;
      saveBtn.disabled = true;
      cancelBtn.disabled = true;
      saveBtn.textContent = "Saving…";
      try {
        applyDraft(opts.slot, draft);
        await opts.persist(opts.slot);
        // what a card's own settings pane left to do once it is written
        for (const fn of afterSave) await fn();
        // Carry and Shared keep their content in different records: changed
        // from one to the other, it goes along. It replaces the standard
        // content, typed in this sitting or not (the pane says so)
        if (mode === "board" && !opts.isNew && (await policyMoved(opts.boardId, opts.slot, policyBefore))) pendingDoc = null;
        policyBefore = slotPolicy(opts.slot); // done: a Save tried again does not move it twice
        // the document is written only when this card HAS standard content
        // and the maker actually touched it (a read-only pane never emits)
        if (authorable && pendingDoc !== null) {
          await ensureLiveRow(opts.boardId, opts.slot.cardId, opts.slot.cardType);
          const row = await liveRow(opts.boardId, opts.slot.cardId);
          // over the record as it stands, from the document the studio opened
          if (row)
            await openStored({ ...row, outputJson: baseDoc }, opts.slot.cardType, opts.slot.settings).put({ outputJson: pendingDoc, tileSvg: pendingSvg || null });
        }
        await last?.();
        close(then);
      } catch (err) {
        console.warn("card studio save failed", err);
        status.textContent = "Save failed — check the connection and try again.";
        saving = false;
        saveBtn.disabled = false;
        cancelBtn.disabled = false;
        saveBtn.textContent = "Save";
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".app-modal-top")) return; // a question is open: the keys are its own
      if (e.key === "Escape") {
        e.stopPropagation();
        tryCancel();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        e.stopPropagation();
        void doSave();
      }
    };
    document.addEventListener("keydown", onKey, true);
    overlay.addEventListener("mousedown", (e) => {
      if (e.target === overlay) tryCancel();
    });
    cancelBtn.addEventListener("click", tryCancel);
    saveBtn.addEventListener("click", () => void doSave());

    // ---- the two panes ----
    // Painted SYNCHRONOUSLY with defaults, then upgraded as data lands, so
    // the studio opens instantly instead of staring at a blank overlay while
    // Dataverse answers — and still opens at all if it never does.
    let people = assigneePeople([], []);
    let stateColors: Record<string, string> = {};
    let titleColors: Record<string, string> = {};
    let baseDoc = opts.standardDoc ?? opts.instanceDoc ?? "";

    /** (Re)mount the card with the CURRENT draft settings + buffered doc. */
    const mountCard = () => {
      takeEdits(); // the roster and the colours can land while somebody types
      // words too long to keep are not taken away: it is drawn once they fit
      if (cardHost.querySelector(".ltk-cv-toolong")) {
        if (remountTimer !== null) clearTimeout(remountTimer);
        remountTimer = setTimeout(mountCard, 1000);
        return;
      }
      unmountCard();
      unmountCard = () => undefined;
      selectOnCard = null; // the mounter re-registers if it can
      clear(cardHost);
      const mounter = cardMounter(opts.slot.cardType);
      if (!mounter) {
        cardHost.appendChild(el("p", "app-missing", `No renderer for ${opts.slot.cardType}.`));
        return;
      }
      // the draft's settings, not the slot's — the pane shows the edit in
      // progress, which is the point of having it beside the properties
      const rawDraft = serializeDraft(draft);
      const pending = rawDraft === "" ? {} : (JSON.parse(rawDraft) as Record<string, unknown>);
      const theme = appTheme();
      const strip = titleStripColor(pending, titleColors);
      if (strip !== "") theme.titleBar = strip;
      unmountCard = mounter({
        host: cardHost,
        title: draft.title.trim() || cardLabel(opts.slot.cardType),
        boardId: opts.boardId,
        cardId: opts.slot.cardId,
        outputJson: pendingDoc ?? baseDoc,
        people,
        theme,
        palette: stateColors,
        readOnly: !editable(),
        settings: pending,
        instanceKey: `${opts.boardId}:${opts.slot.cardId}`,
        instanceWhen: "",
        actions: [],
        sources: [],
        viewer: { whoId: "", who: "" },
        designTime: true,
        // an embed must not fire a report load while its card is being
        // designed (the composer's grid preview already refuses to)
        embedPreload: false,
        onSave: (json, svg) => {
          pendingDoc = json;
          if (svg !== "") pendingSvg = svg;
          markDirty();
        },
        onTile: (svg) => {
          if (svg !== "") pendingSvg = svg;
        },
        onActions: () => undefined,
        // the reverse channel + selection bridge (designable cards only)
        ...(designLayout
          ? {
              designLayout: true,
              onConfigPatch,
              onSelectField: (id: string | null) => settings?.setSelection(id),
              registerSelectField: (fn: (id: string | null) => void) => {
                selectOnCard = fn;
              },
            }
          : {}),
      });
    };

    const settingsEditor = new CardSettingsEditor(settingsHost, {
      // inspector → card: the maker picked a field block in the pane
      onSelectField: (id) => selectOnCard?.(id),
      onChange: () => {
        markDirty();
        titleEl.textContent = draft.title.trim() || typeLabel;
        paintType();
        // re-render the card against the new settings once the pane is quiet
        // — instant feedback that the old "Save card, then look at the tile"
        // loop never gave. The quiet window outlasts the card saver's 400ms
        // debounce, so an in-card edit has landed in pendingDoc by then.
        if (remountTimer !== null) clearTimeout(remountTimer);
        remountTimer = setTimeout(() => {
          remountTimer = null;
          mountCard();
        }, REMOUNT_QUIET_MS);
      },
    });
    settingsEditor.setTheme(appTheme());
    settingsEditor.setChrome("", "");
    settingsEditor.setBoards(opts.boards);
    settingsEditor.setMeetings(mode === "instance" ? "one" : opts.isNew ? "none" : "all");
    if (opts.slot.cardType === "KpiTrendCard") {
      // the readings a status picklist already has: its options editor
      // says which of them have a word that is no option (2026-12-29)
      void (async () => {
        try {
          const [{ allReadings }, { openMenu }] = await Promise.all([import("../store/series"), import("../menu")]);
          const cells = await allReadings(opts.boardId, opts.slot.cardId);
          if (overlay.isConnected && cells.length > 0) settingsEditor.setOptionWords({ cells, menu: openMenu });
        } catch (e) {
          console.warn("trend card settings: past readings not read", e);
        }
      })();
    }
    if (opts.slot.cardType === "ConditionsCard") {
      // …and the marks under words that are no condition (2027-01-01)
      void (async () => {
        try {
          const [{ allReadings }, { openMenu }, m] = await Promise.all([import("../store/series"), import("../menu"), import("../../../controls/ConditionsCard/marks")]);
          const cells = (await allReadings(opts.boardId, opts.slot.cardId)).map((c) => m.keyAsReading(c.key));
          if (overlay.isConnected && cells.length > 0) settingsEditor.setOptionWords({ cells, menu: openMenu, lost: m.lostMarksSay, found: m.foundMarksSay });
        } catch (e) {
          console.warn("winning conditions settings: past marks not read", e);
        }
      })();
    }
    if (opts.slot.cardType === "PrioritiesCard" || opts.slot.cardType === "GanttCard") {
      void (async () => {
        try {
          const [{ orgJson }, { parseOrgTree }] = await Promise.all([import("../store/config"), import("../../../shared/schema/meeting")]);
          const sites = parseOrgTree(await orgJson());
          if (!overlay.isConnected) return;
          settingsEditor.setPlaces(sites.flatMap((s) => [
            { site: s.site, department: "", area: "" },
            ...s.departments.flatMap((d) => [{ site: s.site, department: d.department, area: "" }, ...d.areas.map((area) => ({ site: s.site, department: d.department, area }))]),
          ]));
        } catch (e) {
          console.warn("card settings: the organisation was not read", e);
        }
      })();
    }
    if (opts.slot.cardType === "PrioritiesCard") {
      // rotation focus (cascade plan P4): the board's rotation topics + the
      // org's pillars feed the builder — loaded lazily, never on the board path
      void (async () => {
        try {
          const [{ openMenu }, { getBoard }, { listPillars }, rec] = await Promise.all([
            import("../menu"),
            import("../store/boards"),
            import("../store/priorities"),
            import("../../../shared/schema/recurrence"),
          ]);
          const [board, pillars] = await Promise.all([getBoard(opts.boardId), listPillars()]);
          if (!overlay.isConnected) return;
          const tops = pillars.filter((p) => p.level === 1 && p.active);
          settingsEditor.setRotationContext({
            topics: rec.rotationTopics(board?.occurrenceSettingsRaw ?? ""),
            things: rec.topicThings(board?.occurrenceSettingsRaw ?? ""),
            menu: openMenu,
            pillars: [
              ...tops.map((p) => ({ id: p.id, name: p.name, sub: false, parentName: "" })),
              ...pillars
                .filter((p) => p.level === 2 && p.active)
                .map((p) => ({ id: p.id, name: p.name, sub: true, parentName: tops.find((t) => t.id === p.parentId)?.name ?? "" })),
            ],
          });
        } catch {
          /* the builder falls back to JSON */
        }
      })();
    }
    if (opts.slot.cardType === "CanvasCard" && (opts.boardId.startsWith("tpl-") || opts.boardId.startsWith("init-"))) {
      // charter ⛓ binding (design 2.5): the header fields this template
      // defines — the app's standard fields + the template's own — feed
      // the inspector's select, so nobody types a key by hand
      void (async () => {
        try {
          const { headerFieldsForBoard, bindingTargetsForBoard } = await import("../improvement/binding");
          const [fields, targets] = await Promise.all([headerFieldsForBoard(opts.boardId), bindingTargetsForBoard(opts.boardId)]);
          if (!overlay.isConnected) return;
          settingsEditor.setBindingContext({ fields, targets });
        } catch {
          /* the select falls back to a typed key */
        }
      })();
    }
    if (opts.slot.cardType === "MetricsCard") {
      // a meeting card's own metrics (cards proposal piece 2): the list
      // editor over the draft, loaded lazily. It is the card's OWN
      // setting, so it stands under "Card specific" and nowhere else
      // (Ben, 2026-12-15: it showed under Common too) — the properties
      // editor is handed the box and places it in that tab.
      const list = Array.isArray(draft.extraTop.metrics) ? (draft.extraTop.metrics as import("../improvement/templateModel").TemplateMetric[]).map((m) => ({ ...m })) : [];
      const metricsHost = el("div");
      settingsEditor.setCardSpecificSlot(metricsHost);
      void import("../improvement/cardMetricsSettings")
        .then((m) =>
          m.mountCardMetrics({
            host: metricsHost,
            boardId: opts.boardId,
            cardId: opts.slot.cardId,
            metrics: list,
            onChanged: () => {
              if (list.length > 0) draft.extraTop.metrics = list.map((x) => ({ ...x }));
              else delete draft.extraTop.metrics;
              markDirty();
              if (remountTimer !== null) clearTimeout(remountTimer);
              remountTimer = setTimeout(() => {
                remountTimer = null;
                mountCard();
              }, REMOUNT_QUIET_MS);
            },
          })
        )
        .then((h) => afterSave.push(h.afterSave))
        .catch((err) => console.warn("card metrics settings failed to load", err));
    }
    if (opts.slot.cardType === "ProblemCard") {
      // which of the organisation's problems this card shows (cards
      // proposal piece 3, walk item 8): the card's OWN setting, so it
      // stands under "Card specific", as the Metrics card's list does
      const filtersHost = el("div");
      settingsEditor.setCardSpecificSlot(filtersHost);
      void import("../problems/cardFilterSettings")
        .then(async (m) => {
          const { parseFilters, filtersSet } = await import("../problems/model");
          const filters = parseFilters(draft.extraTop.problemFilters);
          m.mountProblemFilters({
            host: filtersHost,
            boardId: opts.boardId,
            filters,
            onChanged: () => {
              if (filtersSet(filters)) draft.extraTop.problemFilters = { ...filters, categories: [...filters.categories], owners: [...filters.owners] };
              else delete draft.extraTop.problemFilters;
              markDirty();
              if (remountTimer !== null) clearTimeout(remountTimer);
              remountTimer = setTimeout(() => {
                remountTimer = null;
                mountCard();
              }, REMOUNT_QUIET_MS);
            },
          });
        })
        .catch((err) => console.warn("problem card settings failed to load", err));
    }
    if (opts.slot.cardType === "AdvancedConditions") {
      // the card's areas, rows, conditions and fields
      // (docs/advanced-conditions-plan-2026-12-21.md, D1): its OWN
      // settings, so they stand under "Card specific"; the builder is
      // loaded with the card that needs it
      const advHost = el("div");
      settingsEditor.setCardSpecificSlot(advHost);
      void Promise.all([import("../conditions/advancedSettings"), import("../../../controls/AdvancedConditions/types")])
        .then(([m, t]) =>
          m.mountAdvancedSettings({
            host: advHost,
            boardId: opts.boardId,
            config: t.parseAdvConfig(draft.extraTop[t.ADV_SETTINGS_KEY]),
            onChanged: (next) => {
              if (t.isSetUp(next) || next.conditions.length > 0 || next.fields.length > 0) draft.extraTop[t.ADV_SETTINGS_KEY] = next;
              else delete draft.extraTop[t.ADV_SETTINGS_KEY];
              markDirty();
              if (remountTimer !== null) clearTimeout(remountTimer);
              remountTimer = setTimeout(() => {
                remountTimer = null;
                mountCard();
              }, REMOUNT_QUIET_MS);
            },
          })
        )
        .catch((err) => console.warn("advanced conditions settings failed to load", err));
    }
    settingsEditor.setDraft(draft, true); // type is fixed: chosen at add time
    settings = settingsEditor;
    mountCard();
    // a brand-new card opens ready to be named; an existing one must not have
    // its focus stolen from whatever the maker came to change
    if (opts.isNew) {
      settingsHost.querySelector<HTMLInputElement>("input")?.focus();
    }

    void (async () => {
      // roster + palettes are cosmetic (assignee chips, skills columns,
      // state/strip colours): a failure must not stop the card configuring
      const [roster, palettes] = await Promise.all([
        listPeople().catch(() => []),
        appPalettes(),
      ]);
      // the people this board draws on: a ritual's owner and participants,
      // an initiative's role-holders. Everyone else is behind the search;
      // a board with nobody of its own (a template) is search only — a
      // design surface must not open on a list of every user
      let own: { whoId: string; who: string }[] = [];
      try {
        const b = await getBoard(opts.boardId);
        const info = b ? parseMeetingInfo(b.occurrenceSettingsRaw) : null;
        own = [...(info?.owner ? [info.owner] : []), ...(info?.participants ?? [])];
        if (opts.boardId.startsWith("init-")) {
          const { initiativeAssignees } = await import("../improvement/binding");
          own = [...own, ...(await initiativeAssignees(opts.boardId))];
        }
      } catch {
        own = [];
      }
      people = assigneePeople(own, roster, "search");
      stateColors = paletteMap(palettes.states);
      titleColors = paletteMap(palettes.titles);
      settings?.setPalettes(palettes.states, palettes.titles);

      // the standard-content document, when the caller did not supply it
      if (opts.standardDoc === undefined && mode === "board") {
        const row = await liveRow(opts.boardId, opts.slot.cardId).catch(() => null);
        if (row) {
          baseDoc = row.outputJson;
          docReady = true;
        } else {
          // never loaded: the pane stays read-only, so nothing can be typed
          // and then written over content that may well exist
          leftSub.textContent = "couldn't load — properties can still be edited";
        }
      }
      if (docReady) paintLeftLabel();
      if (overlay.isConnected) mountCard();
    })();
  });
}
