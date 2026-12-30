// The SqdpcCard editor: the classic letter-shaped month calendars — each
// dimension's days tile its own big letter (S, Q, D, P, C; unknown
// dimensions fall back to a captioned block). Tap a tile to cycle through
// the configured status codes; hold to raise an action (source "sqdpc").
// Two-shift granularity splits each tile diagonally (day ◤ / night ◢).

import { applyThemeVars, defaultTheme, textOn, Theme, tint } from "../../shared/tokens";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { clear, el, ensureStylesheet } from "../../shared/ui/dom";
import { openActionDialog } from "../../shared/ui/actionUi";
import { parsePrompts, Prompts, renderTitleBar } from "../../shared/ui/chrome";
import { renderKebab } from "../../shared/ui/menu";
import { makeInteractive } from "../../shared/interact/drag";
import { htmlToPng, htmlToSvg, saveSvg, SnapshotScheduler } from "../../shared/export/png";
import { LtkAction, newAction } from "../../shared/schema/actions";
import { nowIso } from "../../shared/schema/id";
import { Person } from "../../shared/schema/people";
import {
  currentMonth,
  DEFAULT_CODES,
  resolveStatusCodes,
  legendRail,
  DEFAULT_DIMENSIONS,
  Granularity,
  isLetterShaped,
  monthDays,
  SqdpcEnvelope,
  StatusCode,
  SCHEMA_ID,
  templateFor,
  WEEKDAY_INITIALS,
} from "./types";
import { SQDPC_CSS } from "./styles";
import { helpName } from "../../shared/ui/helpName";

export interface SqdpcOptions {
  granularity: Granularity;
  dimensions: string[];
  subtitles: string[];
  codes: StatusCode[];
  disableActions: boolean;
}

export interface SqdpcEditorCallbacks {
  onChange: (env: SqdpcEnvelope, actions: LtkAction[]) => void;
  onSnapshot?: (svgMarkup: string) => void;
}

/** The legend rail's width when definitions are shown (matches the CSS). */
const RAIL_W = 200;

export class SqdpcEditor {
  private readonly root: HTMLElement;
  private env: SqdpcEnvelope;
  private actions: LtkAction[] = [];
  private theme: Theme = defaultTheme();
  private people: Person[] = [];
  private cardTitle = "";
  private prompts: Prompts = { general: [], fields: {} };
  private lastPromptsRaw: string | null = null;
  private readOnly = false;
  private disableActions = false; // hide the add/raise-action affordances
  private granularity: Granularity = "day";
  private dimensions: string[] = DEFAULT_DIMENSIONS.slice();
  private subtitles: string[] = [];
  private codes: StatusCode[] = resolveStatusCodes(DEFAULT_CODES, {});
  private legendEl: HTMLElement | null = null;
  private bodyEl: HTMLElement | null = null;
  private readonly snapshots: SnapshotScheduler;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    host: HTMLElement,
    private readonly cb: SqdpcEditorCallbacks
  ) {
    ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
    ensureStylesheet("ltk-sqdpc-css", SQDPC_CSS);
    this.root = el("div", "ltk-root");
    host.appendChild(this.root);
    this.env = {
      schema: SCHEMA_ID,
      meta: { title: "", updated: "" },
      data: { month: currentMonth(), ratings: {} },
    };
    this.snapshots = new SnapshotScheduler(() => this.generateSnapshot());
    // scale the letters to fill the box whenever it resizes
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.applyTileSize());
      this.resizeObserver.observe(this.root);
    }
    this.render();
  }

  // ---- host-facing API (setters no-op when unchanged) ----

  setEnvelope(env: SqdpcEnvelope, actions: LtkAction[]): void {
    this.env = env;
    this.actions = actions;
    this.render();
    this.snapshots.schedule();
  }

  setOptions(opts: SqdpcOptions): void {
    if (
      opts.granularity === this.granularity &&
      JSON.stringify(opts.dimensions) === JSON.stringify(this.dimensions) &&
      JSON.stringify(opts.subtitles) === JSON.stringify(this.subtitles) &&
      JSON.stringify(opts.codes) === JSON.stringify(this.codes) &&
      opts.disableActions === this.disableActions
    ) {
      return;
    }
    this.granularity = opts.granularity;
    this.dimensions = opts.dimensions;
    this.subtitles = opts.subtitles;
    this.codes = opts.codes;
    this.disableActions = opts.disableActions;
    this.render();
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
    if (cardTitle === this.cardTitle && promptsRaw === this.lastPromptsRaw) {
      return;
    }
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

  destroy(): void {
    this.snapshots.cancel();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.root.remove();
  }

  // ---- helpers ----

  private codeFor(code: string | undefined): StatusCode | null {
    if (code === undefined) return null;
    return this.codes.find((c) => c.code === code) ?? null;
  }

  private unratedTint(): string {
    return tint(this.theme.foreground, 0.97);
  }

  /** unset → codes[0] → codes[1] → … → unset */
  private cycle(key: string): void {
    const current = this.env.data.ratings[key];
    const idx = this.codes.findIndex((c) => c.code === current);
    if (current === undefined || idx === -1) {
      this.env.data.ratings[key] = this.codes[0].code;
    } else if (idx + 1 < this.codes.length) {
      this.env.data.ratings[key] = this.codes[idx + 1].code;
    } else {
      delete this.env.data.ratings[key];
    }
    this.commit();
  }

  // ---- rendering ----

  private render(): void {
    const overlays = Array.from(this.root.children).filter((c) =>
      c.classList.contains("ltk-dialog-overlay")
    );
    this.renderBody();
    for (const o of overlays) this.root.appendChild(o);
  }

  private renderBody(): void {
    clear(this.root);
    applyThemeVars(this.root, this.theme);
    renderTitleBar(this.root, this.cardTitle, this.prompts);
    if (!this.readOnly) {
      renderKebab(this.root, [
        { label: "Download PNG", onClick: () => this.downloadPng() },
        { label: "Download SVG", onClick: () => this.downloadSvg() },
      ]);
    }

    const body = el("div", "ltk-sq-body");
    this.root.appendChild(body);
    // with definitions written the legend becomes a rail down the LEFT of
    // the letters — swatch and label on one line, the definition under it —
    // so the sentences never steal height from the cross (Ben, 2026-11-06)
    const defined = this.codes.some((c) => (c.definition ?? "") !== "");
    if (defined) body.classList.add("ltk-sq-body-rail"); // applyTileSize stacks it again in a narrow box
    this.bodyEl = body;

    // one letter panel per configured dimension (month is input-driven, no nav)
    const panels = el("div", "ltk-sq-panels");
    this.dimensions.forEach((dim, i) => {
      panels.appendChild(this.renderLetter(dim, this.subtitles[i] ?? ""));
    });
    body.appendChild(panels);

    // legend: the configured codes with their icons AND this month's
    // counts — the legend answers "how has the month gone" at a glance
    // (design review Phase 3.4)
    const counts = this.monthCounts();
    const legend = helpName("card.sqdpc.key", el("div", "ltk-sq-legend"));
    // a rating's definition, when written, sits under its entry — always
    // shown, so the board reads what each colour means (issue round
    // 2026-11-06, #4: the HSE cross)
    if (defined) legend.classList.add("ltk-sq-legend-defs");
    for (const code of this.codes) {
      const item = el("span", "ltk-sq-legend-item");
      const swatch = el("span", "ltk-sq-swatch");
      swatch.style.background = code.color;
      item.appendChild(swatch);
      const label = code.icon !== "" ? `${code.icon} ${code.label}` : code.label;
      item.appendChild(el("span", undefined, `${label} · ${counts.byCode[code.code] ?? 0}`));
      if (defined) {
        const entry = el("span", "ltk-sq-legend-entry");
        entry.appendChild(item);
        if ((code.definition ?? "") !== "") entry.appendChild(el("span", "ltk-sq-legend-def", code.definition));
        legend.appendChild(entry);
      } else legend.appendChild(item);
    }
    if (counts.unrated > 0) {
      const none = el("span", "ltk-sq-legend-item ltk-sq-legend-none");
      none.appendChild(el("span", undefined, `No entry yet · ${counts.unrated}`));
      legend.appendChild(none);
    }
    if (!this.readOnly) {
      const raiseHint = this.disableActions ? "" : " · hold to raise an action";
      legend.appendChild(
        el(
          "span",
          "ltk-sq-legend-hint",
          this.granularity === "shift2"
            ? `Tap a half to cycle (day ◤ / night ◢)${raiseHint}`
            : `Tap to cycle${raiseHint}`
        )
      );
    }
    if (defined) body.insertBefore(legend, panels);
    else body.appendChild(legend);
    this.legendEl = legend;

    this.applyTileSize();
  }

  /** One dimension's month as its letter shape, with an optional subtitle. */
  private renderLetter(dim: string, subtitle: string): HTMLElement {
    const panel = helpName("card.sqdpc.letter", el("div", "ltk-sq-panel"));
    const template = templateFor(dim);
    const cols = template[0].length;
    const days = monthDays(this.env.data.month, this.granularity === "weekday");

    // subtitle sits ABOVE the element; a shared band keeps every subtitle at
    // the same height (an empty spacer when this element has no subtitle, so
    // the letters below still align)
    const caption = subtitle !== "" ? subtitle : isLetterShaped(dim) ? "" : dim;
    const anyCaption =
      this.subtitles.some((s) => s !== "") ||
      this.dimensions.some((d) => !isLetterShaped(d));
    if (anyCaption) {
      panel.appendChild(el("div", "ltk-sq-caption", caption));
    }

    // grid wrapper centres the element vertically, so a shorter shape (the
    // cross) sits level with the taller letters
    const wrap = el("div", "ltk-sq-gridwrap");
    const grid = el("div", "ltk-sq-letter");
    grid.style.gridTemplateColumns = `repeat(${cols}, var(--sq-tile, 30px))`;

    let slot = 0;
    for (const row of template) {
      for (const ch of row) {
        if (ch !== "#") {
          grid.appendChild(el("div"));
          continue;
        }
        if (slot < days.length) {
          grid.appendChild(this.renderTile(dim, days[slot]));
        } else {
          // filler completes the letter shape past the month's last day
          grid.appendChild(helpName("card.sqdpc.letter.spare", el("div", "ltk-sq-tile ltk-sq-filler")));
        }
        slot++;
      }
    }
    wrap.appendChild(grid);
    panel.appendChild(wrap);
    return panel;
  }

  /**
   * Scale the tiles so the whole set of letters fills the box (limited by
   * width or height, whichever binds first). Sets a --sq-tile CSS var that
   * every grid and tile reads.
   */
  private applyTileSize(): void {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (w <= 0 || h <= 0) return;

    const GAP = 3;
    const PANEL_GAP = 20; // = .ltk-sq-body gap (it read 24 while the CSS said 20)
    const colsArr = this.dimensions.map((d) => templateFor(d)[0].length);
    const rowsArr = this.dimensions.map((d) => templateFor(d).length);
    const n = this.dimensions.length;
    const maxRows = Math.max(...rowsArr, 1);
    const hasCaption = this.subtitles.some((s) => s !== "");

    // the legend rail (definitions written) takes width from the letters,
    // not height; the one-line legend takes height
    const defined = this.legendEl?.classList.contains("ltk-sq-legend-defs") === true;
    const tile0 = this.root.closest(".ltk-tile") !== null; // a tile hides the title bar — and the definitions (styles.ts)
    const rail = legendRail(defined, tile0, w); // a narrow box, and any tile, stacks the legend instead
    this.bodyEl?.classList.toggle("ltk-sq-body-rail", rail);
    const availW = w - 24 - (rail ? RAIL_W + 16 : 0); // body horizontal padding (+ rail and its gap)
    const chromeH =
      (this.cardTitle.trim() !== "" && !tile0 ? 36 : 6) + // titlebar
      // the legend: nothing beside a rail, one line, or its real height once definitions stack
      (rail ? 0 : Math.max(42, (this.legendEl?.offsetHeight ?? 0) + 16)) +
      (hasCaption ? 26 : 0) + // subtitle band + margin
      18; // body padding + gaps
    const availH = h - chromeH;

    // the panels WRAP (flex-wrap): try one, two and three rows of panels
    // and keep the largest tile — a narrow box gets two or three rows of
    // big letters instead of one row of specks (card-responsiveness-
    // review-2026-10-30, R3)
    let tile = 0;
    for (let wrapRows = 1; wrapRows <= Math.min(3, n || 1); wrapRows++) {
      const perRow = Math.ceil((n || 1) / wrapRows);
      let widest = 1;
      for (let r = 0; r < wrapRows; r++) {
        const cols = colsArr.slice(r * perRow, (r + 1) * perRow);
        if (cols.length === 0) continue;
        const sumCols = cols.reduce((a, b) => a + b, 0);
        const sumColGaps = cols.reduce((a, c) => a + (c - 1), 0);
        const needPer = (availW - GAP * sumColGaps - PANEL_GAP * (cols.length - 1)) / Math.max(1, sumCols);
        // the tightest row of this arrangement decides its tile width
        widest = r === 0 ? needPer : Math.min(widest, needPer);
      }
      const rowH = (availH - PANEL_GAP * (wrapRows - 1)) / wrapRows;
      const tileH = (rowH - GAP * (maxRows - 1)) / maxRows;
      tile = Math.max(tile, Math.floor(Math.min(widest, tileH)));
    }
    // a TILE never grows past its box: the old floor of 12 px made five
    // letters wrap to a second row that a phone's list slot cut in half,
    // with the legend drawn over them (seen at 341 × 227, tranche 6 G1).
    // Under 18 px the digits are already hidden and the colour carries
    tile = Math.max(tile0 ? 5 : 12, Math.min(88, tile));
    if (this.root.style.getPropertyValue("--sq-tile") !== `${tile}px`) {
      this.root.style.setProperty("--sq-tile", `${tile}px`);
    }
    // digits and sub-labels under 18 px are noise: the colour carries
    this.root.classList.toggle("ltk-sq-small", tile < 18);
  }

  /** Local yyyy-mm-dd — the ring must follow the wall clock, not UTC. */
  private localToday(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /** This month's entry counts per code + the not-yet-rated slots up to
   *  today (a future day owes nothing). shift2 counts halves. */
  private monthCounts(): { byCode: Record<string, number>; unrated: number } {
    const byCode: Record<string, number> = {};
    let unrated = 0;
    const today = this.localToday();
    const days = monthDays(this.env.data.month, this.granularity === "weekday");
    const slots = this.granularity === "shift2" ? ["|D", "|N"] : [""];
    for (const dim of this.dimensions) {
      for (const day of days) {
        for (const s of slots) {
          const v = this.env.data.ratings[`${dim}|${day}${s}`];
          if (v !== undefined) byCode[v] = (byCode[v] ?? 0) + 1;
          else if (day <= today) unrated++;
        }
      }
    }
    return { byCode, unrated };
  }

  private renderTile(dim: string, day: string): HTMLElement {
    const tile = el("div", "ltk-sq-tile");
    if (this.readOnly) tile.classList.add("ltk-readonly");
    const dayNum = String(Number(day.slice(8)));
    const weekday = WEEKDAY_INITIALS[new Date(day + "T00:00:00Z").getUTCDay()];
    // today wears a ring in live AND snapshot render — the class styles it
    // from the stylesheet, which snapshots inline (review Phase 3.4)
    if (day === this.localToday()) helpName("card.sqdpc.letter.today", tile).classList.add("ltk-sq-todaytile");
    if (this.granularity === "shift2") helpName("card.sqdpc.letter.shift", tile);
    else helpName("card.sqdpc.letter.day", tile);

    if (this.granularity === "shift2") {
      return this.renderShiftTile(tile, dim, day, dayNum, weekday);
    }

    const key = `${dim}|${day}`;
    const rated = this.codeFor(this.env.data.ratings[key]);
    const unknown =
      this.env.data.ratings[key] !== undefined && rated === null;
    const bg = rated ? rated.color : unknown ? "#9b9b9b" : this.unratedTint();
    tile.style.background = bg;
    const fg = rated || unknown ? textOn(bg) : this.theme.foreground;

    const num = el("div", "ltk-sq-num", dayNum);
    num.style.color = fg;
    tile.appendChild(num);
    const sub = el(
      "div",
      "ltk-sq-sub",
      rated
        ? rated.icon !== ""
          ? rated.icon
          : weekday
        : unknown
          ? "?"
          : day === this.localToday()
            ? "TODAY"
            : weekday
    );
    sub.style.color = fg;
    tile.appendChild(sub);

    tile.title =
      `${dim} · ${weekday} ${day}` +
      (rated ? ` — ${rated.label}` : unknown ? ` — ${this.env.data.ratings[key]}` : "");

    if (!this.readOnly) {
      makeInteractive(tile, {
        onTap: () => this.cycle(key),
        onLongPress: () => this.raiseAction(dim, day, ""),
      });
    }
    return tile;
  }

  /** Two-shift tile: diagonal split, day shift ◤ top-left, night ◢ bottom-right. */
  private renderShiftTile(
    tile: HTMLElement,
    dim: string,
    day: string,
    dayNum: string,
    weekday: string
  ): HTMLElement {
    const keyD = `${dim}|${day}|D`;
    const keyN = `${dim}|${day}|N`;
    const ratedD = this.codeFor(this.env.data.ratings[keyD]);
    const ratedN = this.codeFor(this.env.data.ratings[keyN]);
    const cD = ratedD ? ratedD.color : this.unratedTint();
    const cN = ratedN ? ratedN.color : this.unratedTint();
    tile.style.background = `linear-gradient(135deg, ${cD} 0%, ${cD} 50%, ${cN} 50%, ${cN} 100%)`;

    const anyRated = ratedD !== null || ratedN !== null;
    const num = el("div", "ltk-sq-num", dayNum);
    const sub = el("div", "ltk-sq-sub", weekday);
    if (anyRated) {
      num.classList.add("ltk-sq-halo");
      sub.classList.add("ltk-sq-halo");
      num.style.color = "#ffffff";
      sub.style.color = "#ffffff";
    } else {
      num.style.color = this.theme.foreground;
      sub.style.color = this.theme.foreground;
    }
    tile.append(num, sub);

    tile.title =
      `${dim} · ${weekday} ${day}\n` +
      `Day ◤: ${ratedD ? ratedD.label : "—"} · Night ◢: ${ratedN ? ratedN.label : "—"}`;

    const halfOf = (e: PointerEvent): "D" | "N" => {
      const r = tile.getBoundingClientRect();
      const rel =
        (e.clientX - r.left) / Math.max(1, r.width) +
        (e.clientY - r.top) / Math.max(1, r.height);
      return rel < 1 ? "D" : "N";
    };
    if (!this.readOnly) {
      makeInteractive(tile, {
        onTap: (e) => this.cycle(halfOf(e) === "D" ? keyD : keyN),
        onLongPress: (e) => this.raiseAction(dim, day, halfOf(e)),
      });
    }
    return tile;
  }

  // ---- mutations ----

  private raiseAction(dim: string, day: string, shift: string): void {
    if (this.disableActions) return;
    const action = newAction({
      source: "sqdpc",
      sourceId: shift === "" ? `${dim}|${day}` : `${dim}|${day}|${shift}`,
      hint: dim,
    });
    action.issue = `${dim} — ${day}${shift !== "" ? ` (${shift === "D" ? "Day" : "Night"} shift)` : ""}`;
    openActionDialog({
      host: this.root,
      action,
      people: this.people,
      isNew: true,
      onCommit: (saved) => {
        this.actions.push(saved);
        this.commitActions();
      },
    });
  }

  private commit(): void {
    this.env.meta.updated = nowIso();
    this.emit();
  }

  private commitActions(): void {
    this.emit();
  }

  private emit(): void {
    this.render();
    this.cb.onChange(this.env, this.actions);
    this.snapshots.schedule();
  }

  // ---- snapshot + downloads ----

  private generateSnapshot(): void {
    if (!this.cb.onSnapshot) return;
    htmlToSvg(this.root, LTK_BASE_CSS + SQDPC_CSS, this.theme.background, (svg) =>
      this.cb.onSnapshot!(svg)
    );
  }

    private downloadSvg(): void {
    htmlToSvg(this.root, LTK_BASE_CSS + SQDPC_CSS, this.theme.background, (svg) =>
      saveSvg(svg, "sqdpc.svg")
    );
  }

private downloadPng(): void {
    htmlToPng(this.root, LTK_BASE_CSS + SQDPC_CSS, this.theme.background, (uri) => {
      const link = document.createElement("a");
      link.href = uri;
      link.download = "sqdpc.png";
      link.click();
    });
  }
}
