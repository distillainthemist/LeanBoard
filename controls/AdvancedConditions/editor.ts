// The Advanced winning conditions card (docs/advanced-conditions-plan-
// 2026-12-21.md). Areas down the card, a row for each roster inside an
// area. Each row has its conditions over a narrow run of days — history —
// and, for the ONE day or shift the card is on, a wide cell a condition
// to make the mark in and the row's capture fields beside it.
//
//  - the arrows step through time, by shift where a row has a day and a
//    night; pressing a narrow cell or a day's heading chooses that day;
//  - "Hide fields" takes the fields away and stretches the history
//    across the card, up to five weeks;
//  - a mark or a field can be changed within the 7 days ending on the
//    meeting's date, and read before that;
//  - hold a cell to raise an action.
//
// Where the table does not fit, measured on the card itself, each row is
// a block. The card keeps no data of its own: every mark and value is an
// entry of the dated series, handed in by `addCells` and handed back by
// `onCells`.

import { paintPaletteColor } from "../../shared/palette";
import { NumberRag, RAG_PALETTE } from "../../shared/schema/rag";
import { applyThemeVars, defaultTheme, textOn, Theme, tint } from "../../shared/tokens";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { clear, el, ensureStylesheet } from "../../shared/ui/dom";
import { openActionDialog } from "../../shared/ui/actionUi";
import { openDialog } from "../../shared/ui/dialog";
import { parsePrompts, Prompts, renderTitleBar } from "../../shared/ui/chrome";
import { renderKebab } from "../../shared/ui/menu";
import { makeInteractive } from "../../shared/interact/drag";
import { htmlToPng, htmlToSvg, saveSvg, SCREEN_ONLY, SnapshotScheduler } from "../../shared/export/png";
import { LtkAction, newAction } from "../../shared/schema/actions";
import { todayIso } from "../../shared/schema/id";
import { Person } from "../../shared/schema/people";
import { CANVAS_CSS } from "../CanvasCard/styles";
import { CAPTURE_CSS } from "../CaptureCard/styles";
import { paintCanvasValue } from "../CanvasCard/display";
import { canvasFieldDialog } from "../CanvasCard/fieldDialog";
import type { CanvasField, CanvasFieldType, CanvasValue } from "../CanvasCard/types";
import type { StatusCode } from "../SqdpcCard/types";
import { ADV_CONDITIONS_CSS } from "./styles";
import { helpName } from "../../shared/ui/helpName";
import {
  actionWords,
  addPeriods,
  AdvCell,
  AdvCondition,
  AdvConfig,
  AdvField,
  AdvGroup,
  AdvRow,
  AdvValue,
  CellBook,
  cellId,
  cellShift,
  figureKey,
  figureOf,
  figureWords,
  hasKind,
  judge,
  targetWords,
  CellShift,
  COND_W,
  conditionsOf,
  crewOn,
  DayCol,
  dayEditable,
  Interval,
  intervalOf,
  periodOf,
  periodRun,
  periodTitle,
  emptyAdvConfig,
  fieldsOf,
  fieldWrite,
  groupTitle,
  isSetUp,
  lastSlot,
  LONG_RUN_MAX,
  longRunDays,
  markKey,
  NARROW_W,
  nextState,
  readField,
  ROWHEAD_W,
  RowRoster,
  rowTitle,
  RUN_DAYS,
  runEndFor,
  Slot,
  rowMarking,
  slotWords,
  splitFill,
  stepsByShift,
  stepSlot,
  tableMinWidth,
  WIDE_W,
} from "./types";

/** What a figure's colour says, in a sign and in words: a colour never
 *  stands alone. */
const RAG_ICON: Record<NumberRag, string> = { green: "✓", amber: "!", red: "✕" };
const RAG_WORDS: Record<NumberRag, string> = { green: "Target met", amber: "Target missed", red: "Past a limit" };
const RAG_FALLBACK: Record<NumberRag, string> = { green: "#2e7d32", amber: "#c77800", red: "#c62828" };

export interface AdvOptions {
  config: AdvConfig;
  /** The states a tap cycles through, their colours already resolved. */
  codes: StatusCode[];
  /** The site's state colours (a status field's chips). */
  palette: Record<string, string>;
  /** The meeting's date: where the run of days ends, and the last of the
   *  7 days a mark may be changed in. */
  anchor: string;
  /** The day and shift the card opens on. */
  opening: Slot;
  /** Each pattern row's roster as the site holds it now, by row id. */
  rosters: Record<string, RowRoster>;
}

export interface AdvEditorCallbacks {
  /** Entries to write and to remove. */
  onCells: (put: AdvCell[], del: AdvCell[]) => void;
  onActions: (actions: LtkAction[]) => void;
  onSnapshot?: (svgMarkup: string) => void;
  /** The card is showing days before `from`, which it has not been given. */
  onNeedHistory?: (from: string) => void;
}

/** A field's share of the fields' room: sentences take most, a few
 *  words less, a number or a chip least. */
const ROOM: Record<string, number> = { lines: 3, longtext: 3, text: 2, multichoice: 2, people: 2, checklist: 2, url: 2 };
const sameSlot = (a: Slot, b: Slot): boolean => a.date === b.date && a.shift === b.shift;

export class AdvancedConditionsEditor {
  private readonly root: HTMLElement;
  private theme: Theme = defaultTheme();
  private people: Person[] = [];
  private cardTitle = "";
  private prompts: Prompts = { general: [], fields: {} };
  private lastPromptsRaw: string | null = null;
  private readOnly = false;
  private disableActions = false;
  private cfg: AdvConfig = emptyAdvConfig();
  private codes: StatusCode[] = [];
  private palette: Record<string, string> = {};
  private anchor = todayIso();
  private opening: Slot = { date: todayIso(), shift: "D" };
  private rosters: Record<string, RowRoster> = {};
  private optionsKey = "";
  private readonly book = new CellBook();
  private actions: LtkAction[] = [];

  /** The day and shift the wide cells and the fields show. */
  private chosen: Slot = { date: todayIso(), shift: "D" };
  /** The last day of the run of history. */
  private runEnd = todayIso();
  /** What one column is. */
  private interval: Interval = "day";
  private fieldsHidden = false;
  /** Blocks: the run of 7 shown in place of the fields. */
  private historyShown = false;
  private blocks = false;
  /** A tile too narrow for the fields beside the table: they are left out. */
  private tileNoFields = false;
  private longDays = RUN_DAYS;
  /** The earliest day the card has been given; "" = nothing yet. */
  private loadedFrom = "";
  private askedFrom = "";
  /** Entries changed at this card in this sitting: a read that lands
   *  after the change never puts the stored value back over it. */
  private readonly touched = new Set<string>();

  private readonly snapshots: SnapshotScheduler;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    host: HTMLElement,
    private readonly cb: AdvEditorCallbacks
  ) {
    ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
    ensureStylesheet("ltk-capture-css", CAPTURE_CSS);
    ensureStylesheet("ltk-canvas-css", CANVAS_CSS);
    ensureStylesheet("ltk-advconditions-css", ADV_CONDITIONS_CSS);
    this.root = el("div", "ltk-root");
    host.appendChild(this.root);
    this.snapshots = new SnapshotScheduler(() => this.generateSnapshot());
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(this.root);
    }
    this.render();
  }

  // ---- host-facing API (setters no-op when unchanged) ----

  setOptions(o: AdvOptions): void {
    const key = JSON.stringify([o.config, o.codes, o.palette, o.anchor, o.opening, o.rosters]);
    if (key === this.optionsKey) return;
    const interval = intervalOf(o.config);
    const moved =
      this.optionsKey === "" ||
      interval !== this.interval ||
      periodOf(interval, o.anchor) !== this.anchor ||
      !sameSlot({ ...o.opening, date: periodOf(interval, o.opening.date) }, this.opening);
    this.optionsKey = key;
    this.cfg = o.config;
    this.codes = o.codes;
    this.palette = o.palette;
    this.interval = interval;
    // a meeting on a Saturday is its Friday's, on a card of weekdays
    this.anchor = periodOf(this.interval, o.anchor);
    this.opening = { ...o.opening, date: periodOf(this.interval, o.opening.date) };
    this.rosters = o.rosters;
    if (moved) {
      // a new meeting date, or the first options: open on the meeting's shift
      this.chosen = { ...this.opening };
      this.runEnd = this.anchor;
      this.fieldsHidden = false;
      this.historyShown = false;
    } else if (!stepsByShift(this.cfg)) {
      this.chosen = { date: this.chosen.date, shift: "D" };
    }
    this.measure(true);
    this.snapshots.schedule();
  }

  /** Entries read from the series: the window from `from` on, and any
   *  carried values before it. */
  addCells(cells: AdvCell[], from: string): void {
    this.book.add(this.touched.size === 0 ? cells : cells.filter((c) => !this.touched.has(cellId(c.key, c.date, c.shift))));
    if (from !== "" && (this.loadedFrom === "" || from < this.loadedFrom)) this.loadedFrom = from;
    this.render();
    this.snapshots.schedule();
  }

  setActions(actions: LtkAction[]): void {
    this.actions = actions;
  }

  /** What others changed while the card is open (two people on one card,
   *  2026-12-29): every entry as it is stored, one they took away gone,
   *  where the entries were read again; and the actions. The person stays
   *  at the day they chose. */
  takeIn(cells: AdvCell[] | null, actions: LtkAction[]): void {
    if (cells) {
      this.book.set(cells);
      this.touched.clear();
    }
    this.actions = actions;
    this.render();
    this.snapshots.schedule();
  }

  setTheme(theme: Theme): void {
    if (JSON.stringify(theme) === JSON.stringify(this.theme)) return;
    this.theme = theme;
    this.render();
  }

  setPeople(people: Person[]): void {
    this.people = people;
  }

  setChrome(cardTitle: string, promptsRaw: string): void {
    if (cardTitle === this.cardTitle && promptsRaw === this.lastPromptsRaw) return;
    this.cardTitle = cardTitle;
    this.lastPromptsRaw = promptsRaw;
    this.prompts = parsePrompts(promptsRaw);
    this.render();
  }

  setReadOnly(ro: boolean): void {
    if (this.readOnly !== ro) {
      this.readOnly = ro;
      this.render();
    }
  }

  setDisableActions(on: boolean): void {
    this.disableActions = on;
  }

  destroy(): void {
    this.snapshots.cancel();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.root.remove();
  }

  // ---- what is in view ----

  private byShift(): boolean {
    return stepsByShift(this.cfg);
  }

  /** The line under a row's name: its own day or night, and who is on. */
  private markingOf(row: AdvRow): string {
    return rowMarking(row.grain, this.chosen, this.byShift(), this.crewOf(row, this.chosen.date, cellShift(row.grain, this.chosen)));
  }

  private unit(): "day" | "week" {
    return this.interval === "week" ? "week" : "day";
  }

  private oldWords(): string {
    return `Older than 7 ${this.interval === "weekday" ? "weekdays" : `${this.unit()}s`}`;
  }

  private hasFields(): boolean {
    return this.cfg.groups.some((g) => g.rows.some((r) => fieldsOf(this.cfg, r).length > 0));
  }

  /** On the board's overview the card is looked at, not worked: no bar,
   *  no presses (a press there opens the card). */
  private inTile(): boolean {
    return this.root.closest(".ltk-tile") !== null;
  }

  /** The table as the long run of history, its fields hidden. */
  private longRun(): boolean {
    return this.fieldsHidden && !this.blocks;
  }

  private run(): DayCol[] {
    return periodRun(this.interval, this.runEnd, this.longRun() ? this.longDays : RUN_DAYS);
  }

  /** May the chosen day's marks and fields be changed? */
  private editable(): boolean {
    return !this.readOnly && !this.inTile() && dayEditable(this.chosen.date, this.anchor, this.interval);
  }

  private atOpening(): boolean {
    return sameSlot(this.chosen, this.opening) && this.runEnd === this.anchor && !this.fieldsHidden && !this.historyShown;
  }

  private rowName(row: AdvRow): string {
    return rowTitle(row, this.rosters[row.id]?.name ?? "");
  }

  private crewOf(row: AdvRow, date: string, shift: CellShift): string {
    return row.kind === "pattern" ? crewOn(this.rosters[row.id], date, shift) : "";
  }

  private figureAt(row: AdvRow, cond: AdvCondition, date: string, shift: CellShift): number | undefined {
    return figureOf(this.book.get(figureKey(row.id, cond.id, this.interval), date, shift));
  }

  /** What a cell shows: the state marked, or a figure's own colour with
   *  the sign that goes with it. */
  private stateOf(row: AdvRow, cond: AdvCondition, date: string, shift: CellShift): Pick<StatusCode, "color" | "label" | "icon"> | undefined {
    if (cond.kind === "number") {
      const n = this.figureAt(row, cond, date, shift);
      if (n === undefined) return undefined;
      const rag = judge(cond, n);
      const target = cond.target !== null ? ` (target ${figureWords(cond.target, cond.unit)})` : "";
      return { color: rag ? this.ragColour(rag) : tint(this.theme.foreground, 0.85), label: `${figureWords(n, cond.unit)}${target}`, icon: rag ? RAG_ICON[rag] : "•" };
    }
    const v = this.book.get(markKey(row.id, cond.id, this.interval), date, shift)?.value;
    return v ? this.codes.find((c) => c.code === v) : undefined;
  }

  private ragColour(rag: NumberRag): string {
    return paintPaletteColor(this.palette, RAG_PALETTE[rag], RAG_FALLBACK[rag]);
  }

  private unratedTint(): string {
    return tint(this.theme.foreground, 0.97);
  }

  // ---- moving about ----

  private choose(slot: Slot): void {
    const last = lastSlot(this.anchor, this.byShift());
    if (slot.date > last.date) return;
    this.chosen = this.byShift() ? slot : { date: slot.date, shift: "D" };
    // a day pressed in the long run opens that day, its fields with it
    this.fieldsHidden = false;
    this.runEnd = runEndFor(this.runEnd, this.chosen.date, this.anchor, RUN_DAYS, this.interval);
    this.afterMove();
  }

  private step(dir: -1 | 1): void {
    if (this.longRun()) {
      // the long run moves a week of days at a time, or seven weeks
      const to = addPeriods(this.interval, this.runEnd, dir * (this.interval === "weekday" ? 5 : 7));
      this.runEnd = to > this.anchor ? this.anchor : to;
    } else {
      this.chosen = stepSlot(this.chosen, dir, this.byShift(), lastSlot(this.anchor, this.byShift()), this.interval);
      this.runEnd = runEndFor(this.runEnd, this.chosen.date, this.anchor, RUN_DAYS, this.interval);
    }
    this.afterMove();
  }

  private toOpening(): void {
    this.chosen = { ...this.opening };
    this.runEnd = this.anchor;
    this.afterMove();
  }

  private setFieldsHidden(on: boolean): void {
    this.fieldsHidden = on;
    if (!on) {
      // back to the 7 days where the long run was left
      const start = addPeriods(this.interval, this.runEnd, -(RUN_DAYS - 1));
      if (this.chosen.date < start || this.chosen.date > this.runEnd) this.chosen = { date: this.runEnd, shift: this.chosen.shift };
    }
    this.afterMove();
  }

  private afterMove(): void {
    this.render();
    // the stored picture is the meeting's own view: taken again once the
    // card is back on it
    if (this.atOpening()) this.snapshots.schedule();
  }

  /** Ask for the days in view that have not been handed in. */
  private wantHistory(): void {
    if (!this.cb.onNeedHistory || this.loadedFrom === "") return;
    const first = this.run()[0]?.date ?? this.runEnd;
    // a carried value is looked for before the chosen day too, but those
    // are read whole at the start: only the run itself can fall short
    if (first < this.loadedFrom && (this.askedFrom === "" || first < this.askedFrom)) {
      this.askedFrom = first;
      this.cb.onNeedHistory(first);
    }
  }

  // ---- rendering ----

  private measure(force = false): void {
    const w = this.root.clientWidth;
    // on the board's overview the card is looked at, not filled in: where
    // the whole table does not fit, the conditions and their days are
    // shown without the fields, before falling back to blocks
    const tile = this.inTile();
    const tileNoFields = tile && w > 0 && w < tableMinWidth(this.hasFields()) && w >= tableMinWidth(false);
    const blocks = w > 0 && w < tableMinWidth(tile ? false : this.hasFields());
    const longDays = w > 0 ? longRunDays(w) : RUN_DAYS;
    if (!force && blocks === this.blocks && longDays === this.longDays && tileNoFields === this.tileNoFields) return;
    this.tileNoFields = tileNoFields;
    this.blocks = blocks;
    this.longDays = Math.min(LONG_RUN_MAX, longDays);
    this.render();
  }

  private render(): void {
    const overlays = Array.from(this.root.children).filter((c) => c.classList.contains("ltk-dialog-overlay"));
    clear(this.root);
    applyThemeVars(this.root, this.theme);
    renderTitleBar(this.root, this.cardTitle, this.prompts);
    const tile = this.inTile();
    if (!this.readOnly && !tile) {
      renderKebab(this.root, [
        { label: "Download PNG", onClick: () => this.downloadPng() },
        { label: "Download SVG", onClick: () => this.downloadSvg() },
      ]);
    }
    const body = el("div", "ltk-ac-body");
    this.root.appendChild(body);
    if (!isSetUp(this.cfg)) {
      body.appendChild(el("div", "ltk-ac-empty", "No areas are set up yet. Choose them in this card's settings."));
    } else {
      body.appendChild(this.renderBar(tile));
      const scroll = el("div", "ltk-ac-scroll");
      scroll.appendChild(this.blocks ? this.renderBlocks(tile) : this.renderTable(tile));
      body.appendChild(scroll);
      body.appendChild(this.renderLegend(tile));
      this.wantHistory();
    }
    for (const o of overlays) this.root.appendChild(o);
  }

  private button(label: string, title: string, onClick: () => void, extra = ""): HTMLButtonElement {
    const b = el("button", `ltk-btn${extra !== "" ? " " + extra : ""}`, label) as HTMLButtonElement;
    b.type = "button";
    b.title = title;
    // an arrow has no words of its own; a button that has is named by them
    if (extra.includes("ltk-ac-step")) b.setAttribute("aria-label", title);
    // a control for the person at the card: left out of its picture
    b.setAttribute(SCREEN_ONLY, "");
    b.addEventListener("click", onClick);
    return b;
  }

  /** The day and shift in view, the arrows, and the two switches. */
  private renderBar(tile: boolean): HTMLElement {
    const bar = el("div", "ltk-ac-bar");
    const byShift = this.byShift();
    const long = this.longRun();
    const run = this.run();
    const weeks = this.interval === "week";
    const words = long
      ? `${run[0].title} to ${run[run.length - 1].title.replace(/^Week of /, "")}`
      : `${periodTitle(this.interval, this.chosen.date)}${byShift ? (this.chosen.shift === "N" ? " · Night" : " · Day") : ""}`;
    if (!tile) {
      const back = this.button("◀", long ? (weeks ? "Seven weeks earlier" : "A week earlier") : byShift ? "The shift before" : `The ${this.unit()} before`, () => this.step(-1), "ltk-ac-step");
      bar.appendChild(helpName("card.advanced.step", back));
    }
    bar.appendChild(el("span", "ltk-ac-when", words));
    if (tile) return bar;
    const on = this.button("▶", long ? (weeks ? "Seven weeks later" : "A week later") : byShift ? "The next shift" : `The next ${this.unit()}`, () => this.step(1), "ltk-ac-step");
    const last = lastSlot(this.anchor, byShift);
    on.disabled = long ? this.runEnd >= this.anchor : sameSlot(this.chosen, last);
    bar.appendChild(helpName("card.advanced.step", on));
    if (!long && (!sameSlot(this.chosen, this.opening) || this.runEnd !== this.anchor)) {
      bar.appendChild(helpName("card.advanced.back", this.button("This meeting", byShift ? "Back to this meeting's day and shift" : `Back to this meeting's ${this.unit()}`, () => this.toOpening())));
    }
    if (!long && !this.readOnly && !dayEditable(this.chosen.date, this.anchor, this.interval)) {
      bar.appendChild(helpName("card.advanced.old", el("span", "ltk-ac-note", `${this.oldWords()}: read only`)));
    }
    bar.appendChild(el("span", "ltk-ac-spacer"));
    if (this.blocks) {
      bar.appendChild(
        helpName(
          "card.advanced.history",
          this.button(this.historyShown ? "Show fields" : "Show history", this.historyShown ? "Show the fields again" : `Show the last 7 ${this.unit()}s`, () => {
            this.historyShown = !this.historyShown;
            this.afterMove();
          })
        )
      );
    } else if (this.hasFields() || this.fieldsHidden) {
      bar.appendChild(
        helpName(
          "card.advanced.fields",
          this.button(this.fieldsHidden ? "Show fields" : "Hide fields", this.fieldsHidden ? "Show the fields of one day or shift" : `Hide the fields and show a longer run of ${this.unit()}s`, () =>
            this.setFieldsHidden(!this.fieldsHidden)
          )
        )
      );
    }
    return bar;
  }

  /** The fields' column template: the same for the heading and every row
   *  of a standard set, so the values line up. */
  private fieldTemplate(fields: AdvField[]): string {
    return fields.map((f) => `minmax(0, ${ROOM[f.type] ?? 1}fr)`).join(" ");
  }

  private renderTable(tile: boolean): HTMLElement {
    const long = this.longRun();
    const run = this.run();
    const showFields = !long && this.hasFields() && !this.tileNoFields;
    const grid = el("div", "ltk-ac-grid");
    const narrow = `repeat(${run.length}, ${NARROW_W}px)`;
    grid.style.gridTemplateColumns = long
      ? `${ROWHEAD_W}px minmax(110px, ${COND_W}px) ${narrow} minmax(0, 1fr)`
      : `${ROWHEAD_W}px minmax(110px, ${COND_W}px) ${narrow} ${WIDE_W}px${showFields ? " minmax(0, 1fr)" : ""}`;
    // one heading a group only where some group has several rows; else
    // the place's name stands in the row's own head
    const banded = this.cfg.groups.some((g) => g.rows.length > 1);

    // ---- the heading row ----
    grid.appendChild(el("div", "ltk-ac-hd"));
    grid.appendChild(el("div", "ltk-ac-hd"));
    run.forEach((d, i) => grid.appendChild(this.dayHead(d, tile, i === 0)));
    if (!long) {
      // a plain heading: each row says its own day or night (rowMarking)
      grid.appendChild(el("div", "ltk-ac-hd ltk-ac-widehead", "Mark"));
    }
    if (long) grid.appendChild(el("div", "ltk-ac-hd"));
    else if (showFields) {
      const head = el("div", "ltk-ac-hd ltk-ac-fhead");
      if (this.cfg.fieldMode === "standard") {
        head.style.gridTemplateColumns = this.fieldTemplate(this.cfg.fields);
        for (const f of this.cfg.fields) {
          const s = el("span", undefined, f.label);
          s.title = f.label;
          head.appendChild(s);
        }
      }
      grid.appendChild(head);
    }

    // ---- the rows ----
    for (const g of this.cfg.groups) {
      if (banded) grid.appendChild(el("div", "ltk-ac-group", groupTitle(g)));
      for (const row of g.rows) {
        const conds = conditionsOf(this.cfg, row);
        // as tall as its conditions, or as its numbered lines where those
        // are more: every line keeps its height, the spare ones stand empty
        const need = showFields ? Math.max(0, ...fieldsOf(this.cfg, row).map((f) => (f.type === "lines" ? f.lines : 1))) : 0;
        const lines = Math.max(1, conds.length, need);
        const spare = lines - Math.max(1, conds.length);
        const head = this.rowHead(g, row, !banded);
        head.style.gridRow = `span ${lines}`;
        grid.appendChild(head);
        const fieldsCell = showFields ? this.fieldsCell(g, row, tile) : null;
        if (conds.length === 0) {
          const none = el("div", "ltk-ac-cond");
          none.appendChild(el("span", "ltk-ac-nocond", "No conditions"));
          grid.appendChild(none);
          const gap = el("div");
          // the run, and the wide cell or (in the long run) the spare column
          gap.style.gridColumn = `span ${run.length + 1}`;
          grid.appendChild(gap);
          if (fieldsCell) {
            fieldsCell.style.gridRow = `span ${lines}`;
            grid.appendChild(fieldsCell);
          }
          this.spareLines(grid, spare, run.length);
          continue;
        }
        conds.forEach((cond, i) => {
          grid.appendChild(this.condCell(cond));
          for (const d of run) grid.appendChild(this.narrowCell(g, row, cond, d, tile));
          if (!long) grid.appendChild(this.wideCell(g, row, cond, tile));
          if (long) grid.appendChild(el("div"));
          if (i === 0 && fieldsCell) {
            fieldsCell.style.gridRow = `span ${lines}`;
            grid.appendChild(fieldsCell);
          }
        });
        this.spareLines(grid, spare, run.length);
      }
    }
    return grid;
  }

  /** Empty lines under a row's conditions, where its numbered lines are
   *  more: the condition's column, the run and the wide cell. */
  private spareLines(grid: HTMLElement, count: number, runLength: number): void {
    for (let i = 0; i < count; i++) {
      const gap = el("div", "ltk-ac-spare");
      gap.style.gridColumn = `span ${runLength + 2}`;
      grid.appendChild(gap);
    }
  }

  private dayHead(d: DayCol, tile: boolean, first = false): HTMLElement {
    const head = helpName("card.advanced.day", el("div", "ltk-ac-hd ltk-ac-dayhead"));
    // in the long run a month's first day, and the run's first, say the
    // month: a run of five weeks crosses one
    const month = d.over ?? (this.longRun() && (d.day === "1" || first) ? d.title.split(" ")[2] ?? "" : "");
    // a week has no weekday: nothing stands over it but a new month
    const over = month !== "" || d.over !== undefined ? month : d.weekday.slice(0, 1);
    head.appendChild(el("span", month !== "" ? "ltk-ac-month" : undefined, over !== "" ? over : "\u00a0"));
    head.appendChild(el("span", "ltk-ac-daynum", d.day));
    head.title = d.title;
    if (!this.longRun() && d.date === this.chosen.date) head.classList.add("ltk-ac-chosen");
    if (!tile) head.addEventListener("click", () => this.choose({ date: d.date, shift: this.chosen.shift }));
    return head;
  }

  private rowHead(g: AdvGroup, row: AdvRow, withGroup: boolean): HTMLElement {
    const head = el("div", "ltk-ac-rowhead");
    const name = this.rowName(row);
    if (withGroup) {
      head.appendChild(el("div", "ltk-ac-rowname", groupTitle(g)));
      if (name !== "") head.appendChild(el("div", "ltk-ac-rowsub", name));
    } else if (name !== "") {
      head.appendChild(el("div", "ltk-ac-rowname", name));
    }
    if (!this.longRun()) {
      const marking = this.markingOf(row);
      if (marking !== "") head.appendChild(helpName("card.advanced.crew", el("div", "ltk-ac-crew", marking)));
    }
    return head;
  }

  private condCell(cond: AdvCondition): HTMLElement {
    const cell = el("div", "ltk-ac-cond");
    cell.appendChild(el("div", "ltk-ac-condname", cond.name));
    const under = [cond.kind === "number" ? targetWords(cond) : "", cond.prompt].filter((w) => w !== "").join(" · ");
    if (under !== "") cell.appendChild(el("div", "ltk-ac-condprompt", under));
    cell.title = under !== "" ? `${cond.name}: ${under}` : cond.name;
    return cell;
  }

  /** Which half of a day and night cell a press is on: the day is the
   *  top-left half, the night the bottom-right (today's card's rule). */
  private halfOf(cell: HTMLElement, e: PointerEvent): "D" | "N" {
    const r = cell.getBoundingClientRect();
    const rel = (e.clientX - r.left) / Math.max(1, r.width) + (e.clientY - r.top) / Math.max(1, r.height);
    return rel < 1 ? "D" : "N";
  }

  /** A cell of history. Pressing it chooses its day or shift; holding it
   *  raises an action. */
  private narrowCell(g: AdvGroup, row: AdvRow, cond: AdvCondition, d: DayCol, tile: boolean): HTMLElement {
    const cell = helpName("card.advanced.cell", el("div", "ltk-ac-cell"));
    const chosenDay = !this.longRun() && d.date === this.chosen.date;
    if (row.grain === "shift") {
      helpName("card.advanced.split", cell);
      const sd = this.stateOf(row, cond, d.date, "D");
      const sn = this.stateOf(row, cond, d.date, "N");
      const cD = sd?.color ?? this.unratedTint();
      const cN = sn?.color ?? this.unratedTint();
      // the line is the card's own background where a half has a mark,
      // and a grey one where both are empty and the background would
      // not show against them
      cell.style.background = splitFill(cD, cN, sd || sn ? this.theme.background : tint(this.theme.foreground, 0.72));
      cell.title = `${cond.name} · ${d.title}\nDay: ${sd?.label ?? "—"} · Night: ${sn?.label ?? "—"}`;
      if (chosenDay) cell.classList.add(this.chosen.shift === "N" ? "ltk-ac-chosen-n" : "ltk-ac-chosen-d");
    } else {
      const s = this.stateOf(row, cond, d.date, "-");
      cell.style.background = s?.color ?? this.unratedTint();
      if (s) {
        cell.style.color = textOn(s.color);
        cell.textContent = s.icon;
      }
      cell.title = `${cond.name} · ${d.title}${s ? ` — ${s.label}` : ""}`;
      if (chosenDay) cell.classList.add("ltk-ac-chosen");
    }
    if (tile) {
      cell.classList.add("ltk-ac-still");
      return cell;
    }
    makeInteractive(cell, {
      onTap: (e) => this.choose({ date: d.date, shift: row.grain === "shift" ? this.halfOf(cell, e) : this.chosen.shift }),
      onLongPress: (e) => this.raiseAction(g, row, cond, d.date, row.grain === "shift" ? this.halfOf(cell, e) : "-"),
    });
    return cell;
  }

  /** The cell a mark is made in: the chosen day's, or the chosen shift's
   *  whole — never a half. */
  private wideCell(g: AdvGroup, row: AdvRow, cond: AdvCondition, tile: boolean): HTMLElement {
    const shift = cellShift(row.grain, this.chosen);
    const s = this.stateOf(row, cond, this.chosen.date, shift);
    const cell = helpName("card.advanced.mark", el("div", "ltk-ac-cell ltk-ac-wide"));
    cell.style.background = s?.color ?? this.unratedTint();
    if (s) {
      cell.style.color = textOn(s.color);
      cell.textContent = s.icon;
    } else {
      cell.classList.add("ltk-ac-unset");
    }
    if (cond.kind === "number") {
      // the figure itself; empty, a sign that a figure goes here
      const n = this.figureAt(row, cond, this.chosen.date, shift);
      const text = n === undefined ? cond.unit || "#" : cond.unit === "%" ? `${n}%` : String(n);
      cell.textContent = text;
      cell.classList.add("ltk-ac-figure");
      if (text.length > 4) cell.classList.add(text.length > 6 ? "ltk-ac-figure-longer" : "ltk-ac-figure-long");
    }
    const when = slotWords(this.chosen.date, shift, this.interval);
    const can = this.editable();
    cell.title = `${cond.name} · ${when}${s ? ` — ${s.label}` : ""}${can ? "" : this.readOnly || tile ? "" : `\n${this.oldWords()}: read only`}`;
    if (!can) cell.classList.add("ltk-ac-still");
    if (tile) return cell;
    makeInteractive(cell, {
      onTap: () => {
        if (!can) return;
        if (cond.kind === "number") this.figureDialog(g, row, cond, shift);
        else this.cycle(row, cond, shift);
      },
      onLongPress: () => this.raiseAction(g, row, cond, this.chosen.date, shift),
    });
    return cell;
  }

  // ---- the capture fields ----

  private fieldsCell(g: AdvGroup, row: AdvRow, tile: boolean): HTMLElement {
    const fields = fieldsOf(this.cfg, row);
    const cell = el("div", "ltk-ac-fields");
    cell.style.gridTemplateColumns = this.fieldTemplate(fields);
    for (const f of fields) cell.appendChild(this.fieldBox(g, row, f, this.cfg.fieldMode === "specific", tile));
    return cell;
  }

  private fieldBox(g: AdvGroup, row: AdvRow, f: AdvField, labelled: boolean, tile: boolean): HTMLElement {
    const shift = cellShift(row.grain, this.chosen);
    const got = readField(this.book, row.id, f, this.chosen.date, shift, this.interval);
    const can = this.editable();
    const box = helpName("card.advanced.field", el("div", "ltk-ac-field"));
    if (!can) box.classList.add("ltk-ac-still");
    if (got.since) box.classList.add("ltk-ac-carried");
    if (labelled) box.appendChild(el("div", "ltk-ac-flabel", f.label));
    if (f.type === "lines") {
      box.classList.add("ltk-ac-haslines");
      const lines = Array.isArray(got.value) ? (got.value as unknown[]).map((x) => (typeof x === "string" ? x : "")) : [];
      for (let i = 0; i < f.lines; i++) {
        const line = el("div", "ltk-ac-line");
        line.appendChild(el("span", "ltk-ac-lineno", `#${i + 1}`));
        const text = el("span", "ltk-ac-linetext", lines[i] ?? "");
        text.title = lines[i] ?? "";
        line.appendChild(text);
        box.appendChild(line);
      }
    } else {
      const val = el("div", "ltk-ac-fval");
      paintCanvasValue(val, this.asCanvas(f), got.value as CanvasValue | undefined, { palette: this.palette, hint: f.hint, readOnly: true });
      if (typeof got.value === "string") val.title = got.value;
      box.appendChild(val);
    }
    if (got.since) box.appendChild(helpName("card.advanced.field.since", el("div", "ltk-ac-since", `since ${slotWords(got.since.date, got.since.shift, this.interval).replace(/^Week/, "week")}`)));
    if (can && !tile) {
      box.addEventListener("click", () => this.editField(g, row, f, got.value));
    } else if (!tile && !this.readOnly) {
      box.title = `${this.oldWords()}: read only`;
    }
    return box;
  }

  /** A field of this card as the Canvas card's own, to be drawn and
   *  edited by its code. */
  private asCanvas(f: AdvField): CanvasField {
    return { id: f.id, type: f.type as CanvasFieldType, label: f.label, w: 1, h: 1, hint: f.hint, required: false, options: f.options, columns: [], bound: "" };
  }

  private editField(g: AdvGroup, row: AdvRow, f: AdvField, value: AdvValue): void {
    const save = (v: AdvValue) => this.saveField(row, f, v);
    if (f.type === "lines") {
      this.linesDialog(g, row, f, value, save);
      return;
    }
    canvasFieldDialog({ host: this.root, field: this.asCanvas(f), value: value as CanvasValue | undefined, palette: this.palette, people: this.people, onSave: save });
  }

  private linesDialog(g: AdvGroup, row: AdvRow, f: AdvField, value: AdvValue, save: (v: AdvValue) => void): void {
    const cur = Array.isArray(value) ? (value as unknown[]).map((x) => (typeof x === "string" ? x : "")) : [];
    const inputs: HTMLInputElement[] = [];
    const commit = () => {
      const lines = inputs.map((i) => i.value.trim());
      save(lines.every((l) => l === "") ? undefined : lines);
      dlg.close();
    };
    const name = [groupTitle(g), this.rowName(row)].filter((x) => x !== "").join(" · ");
    const dlg = openDialog({
      host: this.root,
      title: name !== "" ? `${f.label} · ${name}` : f.label,
      buttons: [
        { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
        { label: "Save", kind: "primary", onClick: commit },
      ],
    });
    for (let i = 0; i < f.lines; i++) {
      const line = el("div", "ltk-ac-lineedit");
      line.appendChild(el("span", "ltk-ac-lineno", `#${i + 1}`));
      const input = el("input", "ltk-input") as HTMLInputElement;
      input.type = "text";
      input.maxLength = 300;
      input.value = cur[i] ?? "";
      input.setAttribute("aria-label", `${f.label} ${i + 1}`);
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (i < f.lines - 1) inputs[i + 1].focus();
        else commit();
      });
      inputs.push(input);
      line.appendChild(input);
      dlg.body.appendChild(line);
    }
    inputs[0]?.focus();
  }

  private saveField(row: AdvRow, f: AdvField, value: AdvValue): void {
    if (!this.editable()) return;
    const shift = cellShift(row.grain, this.chosen);
    const w = fieldWrite(row.id, f, this.chosen.date, shift, value, this.interval);
    if (!w) {
      const dlg = openDialog({
        host: this.root,
        title: "Too long to keep",
        buttons: [{ label: "OK", kind: "primary", onClick: () => dlg.close() }],
      });
      dlg.body.appendChild(el("div", undefined, "A field holds about 4,000 characters. Shorten it and save again."));
      return;
    }
    // only what is there is removed: a removal costs the store a read
    const del = w.del.filter((d) => this.book.get(d.key, d.date, d.shift) !== undefined);
    for (const d of del) this.book.remove(d.key, d.date, d.shift);
    for (const p of w.put) this.book.put(p);
    this.emit(w.put, del);
  }

  // ---- marks and actions ----

  private cycle(row: AdvRow, cond: AdvCondition, shift: CellShift): void {
    const key = markKey(row.id, cond.id, this.interval);
    const date = this.chosen.date;
    const next = nextState(this.book.get(key, date, shift)?.value, this.codes);
    if (next === undefined) {
      this.book.remove(key, date, shift);
      this.emit([], [{ key, date, shift, value: "" }]);
    } else {
      const cell: AdvCell = { key, date, shift, value: next };
      this.book.put(cell);
      this.emit([cell], []);
    }
  }

  /** A figure is typed: Enter saves, and an empty box takes it away. */
  private figureDialog(g: AdvGroup, row: AdvRow, cond: AdvCondition, shift: CellShift): void {
    const date = this.chosen.date;
    const input = el("input", "ltk-input") as HTMLInputElement;
    input.type = "number";
    input.step = "any";
    input.inputMode = "decimal";
    input.value = String(this.figureAt(row, cond, date, shift) ?? "");
    input.setAttribute("aria-label", cond.unit !== "" ? `${cond.name}, ${cond.unit}` : cond.name);
    const commit = () => {
      // what is not a number reads as "" too: it is no wish to clear
      if (input.validity?.badInput) return input.focus();
      dlg.close();
      this.saveFigure(row, cond, date, shift, input.value.trim() === "" ? undefined : Number(input.value));
    };
    const dlg = openDialog({
      host: this.root,
      title: [cond.name, groupTitle(g), this.rowName(row)].filter((x) => x !== "").join(" · "),
      buttons: [
        { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
        { label: "Save", kind: "primary", onClick: commit },
      ],
    });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      commit();
    });
    const line = el("div", "ltk-ac-lineedit");
    line.appendChild(input);
    if (cond.unit !== "") line.appendChild(el("span", undefined, cond.unit));
    const about = [slotWords(date, shift, this.interval), targetWords(cond)].filter((w) => w !== "").join(" · ");
    dlg.body.append(el("div", "ltk-ac-condprompt", about), line);
    input.focus();
    input.select();
  }

  private saveFigure(row: AdvRow, cond: AdvCondition, date: string, shift: CellShift, n: number | undefined): void {
    const key = figureKey(row.id, cond.id, this.interval);
    if (n === this.figureAt(row, cond, date, shift)) return;
    if (n === undefined) {
      this.book.remove(key, date, shift);
      this.emit([], [{ key, date, shift, value: "" }]);
      return;
    }
    const cell: AdvCell = { key, date, shift, value: String(n) };
    this.book.put(cell);
    this.emit([cell], []);
  }

  private emit(put: AdvCell[], del: AdvCell[]): void {
    for (const c of [...put, ...del]) this.touched.add(cellId(c.key, c.date, c.shift));
    this.render();
    if (put.length > 0 || del.length > 0) this.cb.onCells(put, del);
    if (this.atOpening()) this.snapshots.schedule();
  }

  private raiseAction(g: AdvGroup, row: AdvRow, cond: AdvCondition, date: string, shift: CellShift): void {
    if (this.disableActions || this.readOnly) return;
    const number = cond.kind === "number";
    const key = number ? figureKey(row.id, cond.id, this.interval) : markKey(row.id, cond.id, this.interval);
    // a number says what it was, and what it should have been
    const figure = number ? this.stateOf(row, cond, date, shift)?.label : undefined;
    const action = newAction({ source: "advconditions", sourceId: cellId(key, date, shift) });
    action.issue = actionWords(groupTitle(g), this.rowName(row), this.crewOf(row, date, shift), figure ? `${cond.name} ${figure}` : cond.name, date, shift, this.interval);
    openActionDialog({
      host: this.root,
      action,
      people: this.people,
      isNew: true,
      onCommit: (saved) => {
        this.actions.push(saved);
        this.cb.onActions(this.actions);
      },
    });
  }

  // ---- the legend ----

  private renderLegend(tile: boolean): HTMLElement {
    const legend = helpName("card.advanced.key", el("div", "ltk-ac-legend"));
    const numbers = hasKind(this.cfg, "number");
    const marks = hasKind(this.cfg, "mark") || !numbers;
    const figures = (Object.keys(RAG_ICON) as NumberRag[]).map((rag) => ({ color: this.ragColour(rag), icon: RAG_ICON[rag], label: RAG_WORDS[rag], definition: undefined }));
    for (const c of [...(marks ? this.codes : []), ...(numbers ? figures : [])]) {
      const item = el("span", "ltk-ac-legend-item");
      const sw = el("span", "ltk-ac-swatch", c.icon);
      sw.style.background = c.color;
      sw.style.color = textOn(c.color);
      item.appendChild(sw);
      item.appendChild(document.createTextNode(c.label));
      if (c.definition) item.title = c.definition;
      legend.appendChild(item);
    }
    if (!this.readOnly && !tile) {
      const hint = el("span", "ltk-ac-hint", this.longRun() ? `Press a ${this.unit()} to open it` : `Tap the wide cell to ${numbers ? (marks ? "mark or type a figure" : "type a figure") : "mark"} · press a ${this.unit()} to choose it${this.disableActions ? "" : " · hold a cell to raise an action"}`);
      hint.setAttribute(SCREEN_ONLY, "");
      legend.appendChild(hint);
    }
    return legend;
  }

  // ---- blocks: the card where its table does not fit ----

  private renderBlocks(tile: boolean): HTMLElement {
    const wrap = el("div", "ltk-ac-blocks");
    const run = periodRun(this.interval, this.runEnd, RUN_DAYS);
    for (const g of this.cfg.groups) {
      for (const row of g.rows) {
        const block = el("div", "ltk-ac-block");
        const head = el("div", "ltk-ac-blockhead");
        const name = this.rowName(row);
        head.appendChild(el("div", "ltk-ac-rowname", name !== "" ? `${groupTitle(g)} · ${name}` : groupTitle(g)));
        const marking = this.markingOf(row);
        if (marking !== "") head.appendChild(helpName("card.advanced.crew", el("div", "ltk-ac-crew", marking)));
        block.appendChild(head);
        const conds = conditionsOf(this.cfg, row);
        if (conds.length === 0) block.appendChild(el("div", "ltk-ac-nocond", "No conditions"));
        if (this.historyShown && conds.length > 0) {
          // the days over the run, as the table's heading has them
          const days = el("div", "ltk-ac-blockline ltk-ac-blockdays");
          days.style.gridTemplateColumns = `minmax(0, 1fr) repeat(${RUN_DAYS}, ${NARROW_W}px) ${WIDE_W}px`;
          days.appendChild(el("div"));
          for (const d of run) days.appendChild(this.dayHead(d, tile));
          days.appendChild(el("div"));
          block.appendChild(days);
        }
        for (const cond of conds) {
          const line = el("div", "ltk-ac-blockline");
          line.style.gridTemplateColumns = this.historyShown ? `minmax(0, 1fr) repeat(${RUN_DAYS}, ${NARROW_W}px) ${WIDE_W}px` : `minmax(0, 1fr) ${WIDE_W}px`;
          line.appendChild(this.condCell(cond));
          if (this.historyShown) for (const d of run) line.appendChild(this.narrowCell(g, row, cond, d, tile));
          line.appendChild(this.wideCell(g, row, cond, tile));
          block.appendChild(line);
        }
        const fields = fieldsOf(this.cfg, row);
        if (!this.historyShown && fields.length > 0) {
          const box = el("div", "ltk-ac-blockfields");
          // every field wears its label here: there is no heading row
          for (const f of fields) box.appendChild(this.fieldBox(g, row, f, true, tile));
          block.appendChild(box);
        }
        wrap.appendChild(block);
      }
    }
    return wrap;
  }

  // ---- snapshot + downloads ----

  private css(): string {
    return LTK_BASE_CSS + CAPTURE_CSS + CANVAS_CSS + ADV_CONDITIONS_CSS;
  }

  private generateSnapshot(): void {
    if (!this.cb.onSnapshot) return;
    // the picture is the meeting's own view, never a day stepped to
    if (!this.atOpening()) return;
    htmlToSvg(this.root, this.css(), this.theme.background, (svg) => this.cb.onSnapshot!(svg));
  }

  private downloadSvg(): void {
    htmlToSvg(this.root, this.css(), this.theme.background, (svg) => saveSvg(svg, "winning-conditions.svg"));
  }

  private downloadPng(): void {
    htmlToPng(this.root, this.css(), this.theme.background, (uri) => {
      const link = document.createElement("a");
      link.href = uri;
      link.download = "winning-conditions.png";
      link.click();
    });
  }
}
