// The CanvasCard editor — display-first: every field renders its VALUE as
// styled content; interacting swaps in an inline editor (typing types),
// acts directly (yes/no, rating, checklist ticks) or opens a picker
// (C3 — openPicker is the seam). Display-first is what keeps the tile
// snapshots true: htmlToSvg serialises the DOM, and live input state
// would vanish from it.

import { applyThemeVars, defaultTheme, Theme } from "../../shared/tokens";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { clear, el, ensureStylesheet } from "../../shared/ui/dom";
import { hintFor, parsePrompts, Prompts, renderTitleBar } from "../../shared/ui/chrome";
import { renderKebab } from "../../shared/ui/menu";
import { openDialog } from "../../shared/ui/dialog";
import { helpName } from "../../shared/ui/helpName";
import { onLeaving } from "../../shared/ui/leaving";
import { htmlToPng, htmlToSvg, PICTURE_ONLY, saveSvg, SCREEN_ONLY, SnapshotScheduler } from "../../shared/export/png";
import { newId, nowIso } from "../../shared/schema/id";
import { Person } from "../../shared/schema/people";
import { buildCaptureField, changedCells, optionChip, readFields } from "../CaptureCard/fields";
import { CaptureRow } from "../CaptureCard/types";
import { buildRichTextEditor, canvasFieldDialog } from "./fieldDialog";
import type { CanvasBinding } from "./types";
import { paintCanvasValue } from "./display";
import { CAPTURE_CSS } from "../CaptureCard/styles";
import {
  CANVAS_TYPE_GLYPH,
  CANVAS_TYPE_LABEL,
  CanvasConfig,
  CanvasEnvelope,
  CanvasField,
  CanvasValue,
  clampPercent,
  DEFAULT_H,
  isEmptyValue,
  missingRequired,
  GridLayout,
  Placement,
  placeFields,
  SCHEMA_ID,
  vBool,
  vNumber,
  vRange,
  vRows,
  vString,
} from "./types";
import { CANVAS_CSS, CANVAS_STEP } from "./styles";
import { fitScale } from "./fit";
import { newFieldId } from "./draft";

/** What ends a press. A right press may never report its own release. */
const RELEASES = ["mouseup", "dragend", "contextmenu"] as const;

export interface CanvasEditorCallbacks {
  onChange: (env: CanvasEnvelope) => void;
  onSnapshot?: (svgMarkup: string) => void;
  /**
   * Design mode (studio only): the layout changed on the canvas — the
   * mounter forwards it as a config patch (canvasJSON) to the studio's
   * draft. Never fires outside design mode.
   */
  onLayoutChange?: (config: CanvasConfig) => void;
  /** Design mode: the selected field changed (null = cleared) — the
   *  selection bridge, card → inspector. */
  onSelectField?: (id: string | null) => void;
}

/** Types whose value area swaps to an inline editor on click. */
const INLINE_TYPES = new Set([
  "text",
  "longtext",
  "richtext",
  "number",
  "decimal",
  "date",
  "daterange",
  "percent",
  "url",
]);

/** Where a field's value is read and written: the card's own document,
 *  or — for a bound field — whatever it is bound to. */
interface ValuePort {
  get: () => CanvasValue | undefined;
  set: (next: CanvasValue | undefined) => void;
}

export class CanvasEditor {
  private readonly root: HTMLElement;
  private env: CanvasEnvelope;
  private config: CanvasConfig = { cols: 2, fields: [] };
  private theme: Theme = defaultTheme();
  private cardTitle = "";
  private prompts: Prompts = { general: [], fields: {} };
  private lastPromptsRaw: string | null = null;
  private readOnly = false;
  private palette: Record<string, string> = {};
  private people: Person[] = [];
  /** Studio-only: the card is THE layout editor (canvas plan D0–D2). */
  private designMode = false;
  private selectedField: string | null = null;
  private binding: CanvasBinding | null = null;
  /** Design mode: temporarily show the runtime look. */
  private previewing = false;
  /** Design mode: gridlines + empty cells. */
  private gridOn = true;
  /** The last render's placement + grid element (gesture geometry). */
  private layout: GridLayout = { placements: [], rows: 0, empty: [] };
  private gridEl: HTMLElement | null = null;
  private readonly snapshots: SnapshotScheduler;
  private resizeObserver: ResizeObserver | null = null;
  /** Fields whose box no longer shows what is held (see `repaint`). */
  private readonly stale = new Set<string>();
  /** The mouse is down: a press is half made. */
  private pressing = false;

  constructor(
    host: HTMLElement,
    private readonly cb: CanvasEditorCallbacks
  ) {
    ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
    ensureStylesheet("ltk-capture-css", CAPTURE_CSS);
    ensureStylesheet("ltk-canvas-css", CANVAS_CSS);
    this.root = el("div", "ltk-root");
    host.appendChild(this.root);
    this.env = {
      schema: SCHEMA_ID,
      meta: { title: "", updated: "" },
      data: { values: {} },
    };
    this.snapshots = new SnapshotScheduler(() => this.generateSnapshot());
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.applyNarrow());
      this.resizeObserver.observe(this.root);
    }
    // the mouse, not the pointer: a finger's blur comes between the mouse
    // events a browser makes for it, after the finger itself has lifted
    document.addEventListener("mousedown", this.pressed, true);
    for (const e of RELEASES) document.addEventListener(e, this.released, true);
    window.addEventListener("blur", this.released);
    this.render();
  }

  private readonly pressed = (): void => {
    this.pressing = true;
  };
  /** After the click that a release makes. */
  private readonly released = (): void => {
    if (!this.pressing) return;
    this.pressing = false;
    setTimeout(() => this.repaint(), 0);
  };

  setEnvelope(env: CanvasEnvelope): void {
    this.env = env;
    this.render();
    this.snapshots.schedule();
  }

  /** Bound-field data source (design 2.5) — initiative boards provide it;
   *  null renders bound fields as free fields with a grey ⛓. */
  setBinding(binding: CanvasBinding | null): void {
    this.binding = binding;
    this.render();
  }

  setConfig(config: CanvasConfig): void {
    if (JSON.stringify(config) === JSON.stringify(this.config)) return;
    this.config = config;
    this.render();
  }

  setTheme(theme: Theme): void {
    if (JSON.stringify(theme) === JSON.stringify(this.theme)) return;
    this.theme = theme;
    this.render();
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

  /** The app state palette (key → colour) — status fields render from it. */
  setPalette(palette: Record<string, string>): void {
    if (JSON.stringify(palette) === JSON.stringify(this.palette)) return;
    this.palette = palette;
    this.render();
  }

  /** Person-picker roster: board people up front, `secondary` people
   *  behind the search box (the action form's own convention). */
  setPeople(people: Person[]): void {
    if (JSON.stringify(people) === JSON.stringify(this.people)) return;
    this.people = people;
    // no render — people only feed the picker dialog
  }

  /**
   * Studio-only design mode: the canvas becomes the layout editor (grid
   * affordance, type-true skeletons, selection, drag/resize — D1/D2) and
   * layout edits flow back through onLayoutChange. Runtime never sets it.
   */
  setDesignMode(on: boolean): void {
    if (this.designMode === on) return;
    this.designMode = on;
    if (!on) {
      this.selectedField = null;
      this.previewing = false;
    }
    this.render();
  }

  /** Selection bridge, inspector → card. */
  selectField(id: string | null): void {
    if (id === this.selectedField) return;
    this.selectedField = id;
    if (this.designMode) this.render();
  }

  /** The card's own selection changes go out through the bridge. */
  private setSelected(id: string | null): void {
    if (id === this.selectedField) return;
    this.selectedField = id;
    this.render();
    this.cb.onSelectField?.(id);
  }

  /** Design mode: apply a layout change locally, repaint, push it up. */
  private commitLayout(next: CanvasConfig): void {
    this.config = next;
    this.render();
    this.cb.onLayoutChange?.(next);
  }

  destroy(): void {
    this.snapshots.cancel();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    document.removeEventListener("mousedown", this.pressed, true);
    for (const e of RELEASES) document.removeEventListener(e, this.released, true);
    window.removeEventListener("blur", this.released);
    this.root.remove();
  }

  // ---- rendering ----

  private applyNarrow(): void {
    const narrow = this.root.clientWidth > 0 && this.root.clientWidth < 480;
    this.root.classList.toggle("ltk-cv-narrow", narrow);
    this.fitTile();
  }

  /** A TILE shows the whole charter: when the grid is taller than the
   *  body it is scaled down to fit (the BoardGrid's own trick), never
   *  below TILE_SCALE_FLOOR (card-responsiveness-review-2026-10-30, R4;
   *  the floor and the search, 2026-11-18 — fit.ts). The focused view
   *  scrolls instead. */
  private fitTile(): void {
    const body = this.root.querySelector<HTMLElement>(".ltk-cv-body");
    const grid = this.root.querySelector<HTMLElement>(".ltk-cv-grid");
    if (!body || !grid) return;
    grid.style.transform = "";
    grid.style.width = "";
    if (this.root.closest(".ltk-tile") === null || this.designing()) return;
    const banner = body.querySelector<HTMLElement>(".ltk-cv-banner");
    const avail = body.clientHeight - (banner?.offsetHeight ?? 0) - 26;
    const widthFor = (k: number) => (k >= 1 ? "" : `${Math.round(10000 / k) / 100}%`);
    // the grid's height at the width a scale implies (a forced layout
    // per ask; a charter is a handful of fields)
    const k = fitScale(avail, (at) => {
      grid.style.width = widthFor(at);
      return grid.scrollHeight;
    });
    grid.style.width = widthFor(k);
    if (k < 1) grid.style.transform = `scale(${k})`;
  }

  private render(): void {
    const overlays = Array.from(this.root.children).filter((c) =>
      c.classList.contains("ltk-dialog-overlay")
    );
    this.renderBody();
    for (const o of overlays) this.root.appendChild(o);
  }

  /**
   * Show again only what changed (2026-12-29). A field left, or a linked
   * one's save landing, used to draw the whole card: whoever had gone on to
   * the next field lost the cursor, and the press that left a field was
   * lost with the box it was made on. So a box with somebody typing in it
   * is never touched, and nothing moves while a press is half made.
   */
  private repaint(...ids: string[]): void {
    for (const id of ids) this.stale.add(id);
    if (this.pressing || this.stale.size === 0) return;
    if (this.designing() || !this.gridEl) return this.render();
    const at = new Map(this.layout.placements.map((p) => [p.id, p]));
    for (const box of Array.from(this.gridEl.querySelectorAll<HTMLElement>(":scope > [data-field-id]"))) {
      const field = this.config.fields.find((f) => f.id === box.dataset.fieldId);
      if (!field || !this.stale.has(field.id) || box.querySelector("[data-editing]") !== null) continue;
      this.stale.delete(field.id);
      box.replaceWith(this.renderField(field, at.get(field.id)));
    }
    this.paintBanner();
    this.applyNarrow();
  }

  /** What is still to be filled in, over the grid. */
  private paintBanner(): void {
    const body = this.gridEl?.parentElement;
    if (!body) return;
    body.querySelector(":scope > .ltk-cv-banner")?.remove();
    if (this.designing()) return;
    const missing = missingRequired(this.config.fields, this.env.data.values);
    if (missing.length === 0) return;
    const banner = helpName("card.canvas.missing", el("div", "ltk-cv-banner"));
    banner.appendChild(el("b", undefined, `${missing.length} to complete`));
    banner.appendChild(document.createTextNode(` — ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "…" : ""}`));
    body.prepend(banner);
  }

  /** A linked field was written: shown now, for the value is held at once,
   *  and again when the save has ended, for a refused one is put back. Two
   *  fields may show one thing, so every linked field is. */
  private linkedSave(save: Promise<void>): void {
    const linked = this.config.fields.filter((f) => f.bound !== "").map((f) => f.id);
    this.repaint(...linked);
    void save.then(() => this.repaint(...linked));
  }

  /** Design mode without preview = the layout editor's own rendering. */
  private designing(): boolean {
    return this.designMode && !this.previewing;
  }

  private renderBody(): void {
    clear(this.root);
    this.stale.clear();
    applyThemeVars(this.root, this.theme);
    if (this.readOnly) this.root.classList.add("ltk-readonly");
    else this.root.classList.remove("ltk-readonly");
    renderTitleBar(this.root, this.cardTitle, this.prompts);
    if (this.designMode) {
      this.renderToolbar();
    } else if (!this.readOnly) {
      // no "Actions…" here: the focused editor's universal ＋ Action button
      // in the title bar is the card-level road (Ben, 2026-08-17)
      renderKebab(this.root, [
        { label: "Download PNG", onClick: () => this.downloadPng() },
        { label: "Download SVG", onClick: () => this.downloadSvg() },
      ]);
    }

    const body = el("div", "ltk-cv-body");
    this.root.appendChild(body);

    const grid = el("div", "ltk-cv-grid");
    grid.style.gridTemplateColumns = `repeat(${this.config.cols}, 1fr)`;
    if (this.designing() && this.gridOn) grid.classList.add("ltk-cv-gridon");
    // a reading canvas grows its rows to the host; the designer keeps the step
    if (!this.designing()) body.classList.add("ltk-cv-grow");
    body.appendChild(grid);
    if (this.designing()) {
      // clicking empty canvas clears the selection
      body.addEventListener("click", () => this.setSelected(null));
    }

    if (this.config.fields.length === 0 && !this.designing()) {
      grid.style.gridTemplateColumns = "1fr";
      const ghost = el(
        "div",
        "ltk-cv-empty",
        "No fields yet — design the layout in this card's settings."
      );
      ghost.style.gridColumn = "1 / -1";
      grid.appendChild(ghost);
    }

    // explicit placement in BOTH modes — design and run agree by construction
    const layout = placeFields(this.config.cols, this.config.fields);
    const at = new Map(layout.placements.map((p) => [p.id, p]));
    this.layout = layout;
    this.gridEl = grid;
    for (const field of this.config.fields) {
      grid.appendChild(this.renderField(field, at.get(field.id)));
    }
    if (this.designing()) {
      if (this.gridOn) {
        for (const cell of layout.empty) {
          const e = el("div", "ltk-cv-emptycell");
          e.style.gridRow = `${cell.r + 1} / span 1`;
          e.style.gridColumn = `${cell.c + 1} / span 1`;
          grid.appendChild(e);
        }
      }
      // the permanent last row: the drop target + Add field
      const zone = helpName("design.card.canvasadd", el("div", "ltk-cv-dropzone"));
      zone.style.gridRow = `${layout.rows + 1} / span 1`;
      zone.appendChild(el("span", undefined, "Drop a field here"));
      zone.appendChild(el("span", "ltk-cv-toolbar-label", "·"));
      const add = el("button", "ltk-cv-dropzone-add", "＋ Add field") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", (e) => {
        e.stopPropagation();
        this.addField();
      });
      zone.appendChild(add);
      zone.addEventListener("click", (e) => {
        e.stopPropagation();
        this.addField();
      });
      grid.appendChild(zone);
    }
    this.paintBanner();
    this.applyNarrow();
  }

  /** The design-mode toolbar (replaces the kebab): columns, grid, preview.
   *  Undo/redo live in the studio head beside the pane — the studio owns
   *  the stack. */
  private renderToolbar(): void {
    const bar = el("div", "ltk-cv-toolbar");
    bar.appendChild(el("span", "ltk-cv-toolbar-label", "Columns"));
    const seg = helpName("design.card.canvascols", el("div", "ltk-cv-seg"));
    for (const n of [1, 2, 3] as const) {
      const b = el(
        "button",
        "ltk-cv-seg-btn" + (this.config.cols === n ? " ltk-cv-seg-on" : ""),
        String(n)
      ) as HTMLButtonElement;
      b.type = "button";
      b.disabled = this.previewing;
      b.addEventListener("click", () => {
        if (this.config.cols === n) return;
        this.commitLayout({
          cols: n,
          fields: this.config.fields.map((f) => ({ ...f, w: Math.min(f.w, n) })),
        });
      });
      seg.appendChild(b);
    }
    bar.appendChild(seg);

    const grid = el("button", "ltk-cv-toolbtn" + (this.gridOn ? " ltk-cv-toolbtn-on" : ""), "⊞ Grid") as HTMLButtonElement;
    grid.type = "button";
    grid.title = "Show gridlines and empty cells";
    grid.disabled = this.previewing;
    grid.addEventListener("click", () => {
      this.gridOn = !this.gridOn;
      this.render();
    });
    bar.appendChild(grid);

    bar.appendChild(el("span", "ltk-cv-toolbar-spacer"));
    const preview = el("button", "ltk-cv-toolbtn" + (this.previewing ? " ltk-cv-toolbtn-on" : ""), this.previewing ? "✎ Design" : "▷ Preview") as HTMLButtonElement;
    preview.type = "button";
    helpName("design.card.canvaspreview", preview);
    preview.title = this.previewing ? "Back to designing the layout" : "See the card as people will fill it in";
    preview.addEventListener("click", () => {
      this.previewing = !this.previewing;
      this.render();
    });
    bar.appendChild(preview);
    this.root.appendChild(bar);
  }

  /** Design mode: append a new text field, select it (the inspector's
   *  bridge scrolls to — and focuses — its block). */
  private addField(): void {
    const id = newFieldId();
    const field: CanvasField = {
      id,
      type: "text",
      label: "",
      w: 1,
      h: DEFAULT_H.text,
      hint: "",
      required: false,
      options: [],
      columns: [],
      bound: "",
    };
    this.commitLayout({ ...this.config, fields: [...this.config.fields, field] });
    this.setSelected(id);
  }

  private renderField(field: CanvasField, place: Placement | undefined): HTMLElement {
    const box = helpName("card.canvas.field", el("div", "ltk-cv-field"));
    const w = Math.min(field.w, this.config.cols);
    if (place) {
      box.style.gridColumn = `${place.c + 1} / span ${w}`;
      box.style.gridRow = `${place.r + 1} / span ${field.h}`;
    } else {
      box.style.gridColumn = `span ${w}`;
      box.style.gridRow = `span ${field.h}`;
    }
    box.style.setProperty("--h", String(field.h));
    box.style.setProperty("--hn", String(Math.min(field.h, 2))); // the narrow cap
    if (field.h === 1) box.classList.add("ltk-cv-h1");
    box.dataset.fieldId = field.id;

    const designing = this.designing();
    // design mode: the field is a selectable layout object (D2 adds the
    // drag/resize handles on top of this)
    if (designing) {
      helpName("design.card.canvasbox", box);
      box.classList.add("ltk-cv-designable");
      if (field.id === this.selectedField) {
        box.classList.add("ltk-cv-selected");
        const readout = el("span", "ltk-cv-readout", `${w} × ${field.h}`);
        box.appendChild(readout);
        // direct manipulation (D2): ⋮⋮ moves, edges/corner resize
        const drag = helpName("design.card.canvasbox.move", el("span", "ltk-cv-drag", "⋮⋮"));
        drag.title = "Drag to move";
        box.appendChild(drag);
        this.attachMove(drag, box, field);
        if (place) {
          for (const dir of ["e", "s", "se"] as const) {
            const hnd = el("span", `ltk-cv-rs ltk-cv-rs-${dir}`);
            if (dir === "se") helpName("design.card.canvasbox.size", hnd);
            hnd.title = dir === "e" ? "Drag to change width" : dir === "s" ? "Drag to change height" : "Drag to resize";
            box.appendChild(hnd);
            this.attachResize(hnd, box, field, place, dir, readout);
          }
        }
      }
      box.addEventListener("click", (e) => {
        e.stopPropagation();
        this.setSelected(field.id);
      });
    }

    if (field.type === "heading") {
      box.classList.add("ltk-cv-field-heading");
      const text = el("div", "ltk-cv-heading-text");
      if (designing) text.appendChild(el("span", "ltk-cv-glyph", CANVAS_TYPE_GLYPH.heading));
      text.appendChild(el("span", undefined, field.label !== "" ? field.label : designing ? "Heading" : ""));
      box.appendChild(text);
      return box;
    }

    // a bound field whose target has its OWN type is shown and edited as
    // that type (2026-09-29): the target's value in, the target's write out
    const typed = !designing ? this.typedBound(field) : null;
    const free: ValuePort = {
      get: () => this.env.data.values[field.id],
      set: (next) => this.commitValue(field, next),
    };
    const value = typed ? typed.port.get() : free.get();
    const label = el("div", "ltk-cv-label");
    if (designing) label.appendChild(el("span", "ltk-cv-glyph", CANVAS_TYPE_GLYPH[field.type]));
    label.appendChild(
      el("span", undefined, field.label !== "" ? field.label : designing ? "Untitled field" : "")
    );
    // required renders at BOTH times — the one property with real consequence
    if (field.required) label.appendChild(helpName("card.canvas.field.required", el("span", "ltk-cv-req", "✱")));
    if (!designing && field.required && isEmptyValue(typed ? typed.field.type : field.type, value)) {
      label.appendChild(el("span", "ltk-cv-needed", "· needed"));
    }
    // ⛓ bound fields (design 2.5): a sunken dashed slot holding header
    // data — the glyph rides the label, edit writes the header
    if (field.bound !== "") {
      box.classList.add("ltk-cv-boundfield");
      const glyph = helpName("card.canvas.field.linked", el("span", "ltk-cv-boundglyph" + (this.binding ? " ltk-cv-boundglyph-live" : ""), "⛓"));
      glyph.title = this.binding ? "Shown in the header — edit here or there, same data." : "Binds to the initiative header when this card runs on an initiative.";
      label.appendChild(glyph);
    }
    box.appendChild(label);

    const area = el("div", "ltk-cv-value");
    box.appendChild(area);

    if (designing) {
      // build mode: a field advertises its TYPE, not its emptiness
      this.paintSkeleton(area, field);
      return box;
    }

    if (typed && this.binding) {
      const editable = !this.readOnly && this.binding.canEdit(field.bound);
      this.paintDisplay(area, typed.field, value, editable ? typed.port : null);
      if (editable) this.wireEditing(area, typed.field, typed.port);
      return box;
    }

    if (field.bound !== "" && this.binding) {
      const b = this.binding;
      const v = b.get(field.bound);
      area.appendChild(el("span", v === "" ? "ltk-cv-empty" : "", v === "" ? (field.hint || "—") : v));
      if (!this.readOnly && b.canEdit(field.bound)) {
        area.classList.add("ltk-cv-editable");
        const kind = b.kind ? b.kind(field.bound) : "text";
        // text targets edit INLINE like any field (Ben, 2026-09-15); people
        // targets open their picker; read-only ones just show
        if (kind === "text" && b.set && INLINE_TYPES.has(field.type)) {
          area.addEventListener("click", () =>
            this.beginInlineEdit(field, area, {
              get: () => (v === "" ? undefined : v),
              set: (next) => {
                const text = next === undefined ? "" : typeof next === "string" ? next : typeof next === "number" ? String(next) : typeof next === "object" && next !== null && "start" in next ? `${(next as { start: string }).start}` : String(next);
                this.linkedSave(b.set!(field.bound, text));
              },
            })
          );
        } else if (kind !== "readonly") area.addEventListener("click", () => b.edit(field.bound));
        if (kind !== "readonly") this.signpost(area);
      }
      return box;
    }

    this.paintDisplay(area, field, value, free);
    if (!this.readOnly) this.wireEditing(area, field, free);
    return box;
  }

  /** A bound field's target as a typed field + its port; null when the
   *  field is free, or its target carries no typed value. */
  private typedBound(field: CanvasField): { field: CanvasField; port: ValuePort } | null {
    const b = this.binding;
    if (field.bound === "" || !b || !b.typeOf || !b.value || !b.setValue) return null;
    const t = b.typeOf(field.bound);
    if (!t) return null;
    return {
      field: { ...field, type: t.type, options: t.options },
      port: {
        get: () => b.value!(field.bound),
        set: (next) => this.linkedSave(b.setValue!(field.bound, next)),
      },
    };
  }

  /** The tap that starts an edit — the same for a free field and a bound
   *  one: typing types edit in place, the rest open their picker. */
  private wireEditing(area: HTMLElement, field: CanvasField, port: ValuePort): void {
    if (field.type === "rating") helpName("card.canvas.stars", area);
    else if (field.type === "checklist") helpName("card.canvas.ticks", area);
    else if (field.type === "minitable") helpName("card.canvas.rows", area);
    if (INLINE_TYPES.has(field.type)) {
      helpName("card.canvas.field.type", area);
      area.classList.add("ltk-cv-editable");
      area.addEventListener("click", () => this.beginInlineEdit(field, area, port));
    } else if (field.type === "yesno") {
      area.classList.add("ltk-cv-editable");
      area.addEventListener("click", () => port.set(!vBool(port.get())));
    } else if (
      field.type === "choice" ||
      field.type === "multichoice" ||
      field.type === "person" ||
      field.type === "people" ||
      field.type === "status" ||
      field.type === "checklist" ||
      field.type === "minitable" ||
      field.type === "image"
    ) {
      // rating handles its own star clicks; checklist ticks are inline
      // but item management is a picker (C3)
      area.classList.add("ltk-cv-editable");
      area.addEventListener("click", (e) => {
        // a checklist tick already handled the click
        if ((e.target as HTMLElement).closest(".ltk-cv-check-item")) return;
        this.openPicker(field, port);
      });
    }
    if (area.classList.contains("ltk-cv-editable")) this.signpost(area);
  }

  /**
   * The sign that a field takes a click (issue review 2026-12-13, report
   * 2: a charter could be edited and nothing said so — the only sign was
   * the pointer). An EMPTY field reads "✎ Click to add", or ✎ and its own
   * hint; a filled one shows a faint ✎ on hover. Both are SCREEN ONLY: a
   * stored picture and a download keep the dash or the hint they always
   * showed (`shared/export/png.ts`).
   */
  private signpost(area: HTMLElement): void {
    if (area.querySelector(`:scope > [${SCREEN_ONLY}]`)) return;
    const empty = Array.from(area.children).find((c) => c.classList.contains("ltk-cv-empty")) as HTMLElement | undefined;
    if (empty) {
      const said = (empty.textContent ?? "").trim();
      // the picture's copy: exactly what was there
      const picture = empty.cloneNode(true) as HTMLElement;
      picture.setAttribute(PICTURE_ONLY, "");
      picture.hidden = true;
      empty.textContent = `✎ ${said === "" || said === "—" ? "Click to add" : said}`;
      empty.setAttribute(SCREEN_ONLY, "");
      empty.after(picture);
      return;
    }
    const pencil = el("span", "ltk-cv-pencil", "✎");
    pencil.setAttribute(SCREEN_ONLY, "");
    pencil.setAttribute("aria-hidden", "true");
    area.appendChild(pencil);
  }

  // ---- direct manipulation (design mode, D2) ----

  /** The grid's cell geometry: column pitch and row pitch in px, from the
   *  live element (the gap is CANVAS_STEP's sibling: 8px). */
  private cellGeometry(): { left: number; top: number; colPitch: number; rowPitch: number } | null {
    if (!this.gridEl) return null;
    const rect = this.gridEl.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const gap = 8;
    return {
      left: rect.left,
      top: rect.top,
      colPitch: (rect.width + gap) / this.config.cols,
      rowPitch: CANVAS_STEP + gap,
    };
  }

  /** ⋮⋮: pointer-drag reorders (the model is a flow grid — a move IS a
   *  reorder). An insertion marker shows where the field will land. */
  private attachMove(handle: HTMLElement, box: HTMLElement, field: CanvasField): void {
    handle.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return;
      down.preventDefault();
      down.stopPropagation();
      handle.setPointerCapture(down.pointerId);
      const others = this.config.fields.filter((f) => f.id !== field.id);
      let target: { index: number; markEl: HTMLElement | null; side: "before" | "after" | "zone" } | null = null;
      let cancelled = false;
      box.classList.add("ltk-cv-dragging");

      const clearMarks = () => {
        this.gridEl
          ?.querySelectorAll(".ltk-cv-drop-before, .ltk-cv-drop-after, .ltk-cv-dropzone-on")
          .forEach((e) => e.classList.remove("ltk-cv-drop-before", "ltk-cv-drop-after", "ltk-cv-dropzone-on"));
      };

      const onMove = (ev: PointerEvent) => {
        const g = this.cellGeometry();
        if (!g || !this.gridEl) return;
        clearMarks();
        const c = Math.max(0, Math.min(this.config.cols - 1, Math.floor((ev.clientX - g.left) / g.colPitch)));
        const r = Math.floor((ev.clientY - g.top) / g.rowPitch);
        const zone = this.gridEl.querySelector<HTMLElement>(".ltk-cv-dropzone");
        // past the last row (or on the drop zone itself) → the end
        if (r >= this.layout.rows) {
          target = { index: others.length, markEl: zone, side: "zone" };
          zone?.classList.add("ltk-cv-dropzone-on");
          return;
        }
        const covering = this.layout.placements.find(
          (p) => p.id !== field.id && r >= p.r && r < p.r + p.h && c >= p.c && c < p.c + p.w
        );
        if (covering) {
          const el2 = this.gridEl.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(covering.id)}"]`);
          const rect = el2?.getBoundingClientRect();
          const before = rect ? ev.clientX < rect.left + rect.width / 2 : true;
          const idx = others.findIndex((f) => f.id === covering.id);
          target = { index: idx + (before ? 0 : 1), markEl: el2, side: before ? "before" : "after" };
          el2?.classList.add(before ? "ltk-cv-drop-before" : "ltk-cv-drop-after");
          return;
        }
        // an empty cell: after the last field that sits row-major before it
        let last: Placement | null = null;
        for (const p of this.layout.placements) {
          if (p.id === field.id) continue;
          if (p.r < r || (p.r === r && p.c < c)) {
            if (!last || p.r > last.r || (p.r === last.r && p.c > last.c)) last = p;
          }
        }
        if (!last) {
          target = { index: 0, markEl: null, side: "before" };
          const first = this.gridEl.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(others[0]?.id ?? "")}"]`);
          first?.classList.add("ltk-cv-drop-before");
          return;
        }
        const el2 = this.gridEl.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(last.id)}"]`);
        const idx = others.findIndex((f) => f.id === last!.id);
        target = { index: idx + 1, markEl: el2, side: "after" };
        el2?.classList.add("ltk-cv-drop-after");
      };
      const finish = () => {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onKey, true);
        clearMarks();
        box.classList.remove("ltk-cv-dragging");
      };
      const onUp = () => {
        finish();
        if (cancelled || !target) return;
        const next = others.slice();
        next.splice(Math.max(0, Math.min(next.length, target.index)), 0, field);
        if (next.map((f) => f.id).join("|") === this.config.fields.map((f) => f.id).join("|")) return;
        this.commitLayout({ ...this.config, fields: next });
      };
      const onCancel = () => {
        cancelled = true;
        finish();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey, true);
    });
  }

  /** Edge/corner handles: width snaps to column boundaries, height to
   *  steps; the readout follows live; the change commits on release. */
  private attachResize(
    handle: HTMLElement,
    box: HTMLElement,
    field: CanvasField,
    place: Placement,
    dir: "e" | "s" | "se",
    readout: HTMLElement
  ): void {
    handle.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return;
      down.preventDefault();
      down.stopPropagation();
      handle.setPointerCapture(down.pointerId);
      const startW = Math.min(field.w, this.config.cols);
      const startH = field.h;
      let w = startW;
      let h = startH;
      let cancelled = false;
      const boxRect = box.getBoundingClientRect();
      const g = this.cellGeometry();
      box.classList.add("ltk-cv-resizing");

      const onMove = (ev: PointerEvent) => {
        if (!g) return;
        if (dir !== "s") {
          const raw = Math.round((ev.clientX - boxRect.left + 4) / g.colPitch);
          w = Math.max(1, Math.min(this.config.cols - place.c, raw));
        }
        if (dir !== "e") {
          const raw = Math.round((ev.clientY - boxRect.top + 4) / g.rowPitch);
          h = Math.max(1, Math.min(8, raw));
        }
        box.style.gridColumn = `${place.c + 1} / span ${w}`;
        box.style.gridRow = `${place.r + 1} / span ${h}`;
        readout.textContent = `${w} × ${h}`;
      };
      const finish = () => {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onKey, true);
        box.classList.remove("ltk-cv-resizing");
      };
      const onUp = () => {
        finish();
        if (cancelled) {
          this.render();
          return;
        }
        if (w === startW && h === startH) return;
        this.commitLayout({
          ...this.config,
          fields: this.config.fields.map((f) => (f.id === field.id ? { ...f, w, h } : f)),
        });
      };
      const onCancel = () => {
        cancelled = true;
        finish();
        this.render();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey, true);
    });
  }

  /** The type-true skeleton a field wears in build mode: what KIND of
   *  thing goes here, at its honest height. */
  private paintSkeleton(area: HTMLElement, field: CanvasField): void {
    const caption = (text: string) => {
      const hint = field.hint.trim();
      return hint !== "" ? `${text} · “${hint}”` : text;
    };
    switch (field.type) {
      case "choice":
      case "multichoice": {
        const box = el("div", "ltk-cv-skel");
        if (field.options.length === 0) {
          box.appendChild(el("span", undefined, caption(`${CANVAS_TYPE_LABEL[field.type]} · no options yet`)));
        } else {
          for (const o of field.options.slice(0, 6)) {
            box.appendChild(optionChip(o, o.value));
          }
          if (field.options.length > 6) box.appendChild(el("span", undefined, `+${field.options.length - 6}`));
        }
        area.appendChild(box);
        return;
      }
      case "status": {
        const box = el("div", "ltk-cv-skel ltk-cv-skel-line");
        const chip = el("span", "ltk-cv-status", "Status");
        chip.style.background = "var(--ltk-hairline)";
        box.appendChild(chip);
        box.appendChild(el("span", undefined, "from the app palette"));
        area.appendChild(box);
        return;
      }
      case "rating": {
        const box = el("div", "ltk-cv-skel ltk-cv-skel-line");
        box.appendChild(el("span", "ltk-cv-stars", "☆☆☆☆☆"));
        area.appendChild(box);
        return;
      }
      case "yesno": {
        area.appendChild(el("div", "ltk-cv-skel ltk-cv-skel-line", caption("☐ Yes / no")));
        return;
      }
      case "checklist": {
        const box = el("div", "ltk-cv-skel");
        box.appendChild(el("span", undefined, caption("☐ Checklist")));
        area.appendChild(box);
        return;
      }
      case "minitable": {
        // the configured column headers with — cells: the layout preview
        // CAN show layout
        const wrap = el("div", "ltk-cv-mini ltk-cv-skel");
        const table = el("table", "ltk-cc-table");
        const thead = el("thead");
        const hr = el("tr");
        for (const col of field.columns) hr.appendChild(el("th", undefined, col.label));
        thead.appendChild(hr);
        table.appendChild(thead);
        const tbody = el("tbody");
        const tr = el("tr");
        for (const _ of field.columns) tr.appendChild(el("td", "ltk-cc-empty", "—"));
        tbody.appendChild(tr);
        table.appendChild(tbody);
        wrap.appendChild(table);
        area.appendChild(wrap);
        return;
      }
      case "person":
      case "people":
        area.appendChild(el("div", "ltk-cv-skel ltk-cv-skel-line", caption(field.type === "person" ? "Person picker" : "People picker")));
        return;
      case "percent": {
        const box = el("div", "ltk-cv-skel ltk-cv-skel-line");
        const bar = el("div", "ltk-cv-bar");
        bar.style.width = "100%";
        const track = el("div", "ltk-cv-bar-track");
        track.appendChild(el("div", "ltk-cv-bar-fill"));
        bar.appendChild(track);
        bar.appendChild(el("span", undefined, "%"));
        box.appendChild(bar);
        area.appendChild(box);
        return;
      }
      case "image":
        area.appendChild(el("div", "ltk-cv-skel", caption("▣ Image")));
        return;
      case "longtext":
      case "richtext":
        area.appendChild(el("div", "ltk-cv-skel", caption(CANVAS_TYPE_LABEL[field.type])));
        return;
      default:
        area.appendChild(el("div", "ltk-cv-skel ltk-cv-skel-line", caption(CANVAS_TYPE_LABEL[field.type])));
        return;
    }
  }

  /** Render a field's DISPLAY state (display.ts paints — shared with the
   *  canvas rollup's cells; the hooks are this card's tap-set layer). */
  private paintDisplay(
    area: HTMLElement,
    field: CanvasField,
    value: CanvasValue | undefined,
    /** Where taps write; null = display only (a bound target the viewer
     *  may not edit). */
    port: ValuePort | null
  ): void {
    paintCanvasValue(area, field, value, {
      palette: this.palette,
      hint: hintFor(this.prompts, field.id, field.hint),
      readOnly: this.readOnly || port === null,
      onRatingSet: port ? (n) => port.set(n) : undefined,
      onCheckToggle: port ? (items) => port.set(items) : undefined,
      onMiniRowClick: (row) => this.openMiniRow(field, row),
    });
  }

  // ---- inline editing (typing types) ----

  private beginInlineEdit(field: CanvasField, area: HTMLElement, port: ValuePort): void {
    if (this.readOnly) return;
    // already editing: a click inside the editor must not restart it
    if (area.dataset.editing === "1") return;
    area.dataset.editing = "1";
    clear(area);
    area.classList.remove("ltk-cv-editable");
    const value = port.get();

    let done = false;
    const finish = (commit: boolean, next: CanvasValue | undefined) => {
      // once: Enter saves, and taking the box off the page then blurs it
      if (done) return;
      done = true;
      stopLeaving();
      delete area.dataset.editing;
      if (commit) port.set(next); // shows it again
      else this.repaint(field.id);
    };
    let stopLeaving: () => void = () => undefined;
    /** A picture made while somebody types shows what is held, not a box.
     *  The card can go while the words are still in the box (2027-01-02):
     *  they are handed over then, where they `fit`, and not on a timer
     *  that runs once the card is gone. */
    const place = (editor: HTMLElement, read: () => CanvasValue | undefined, fits: () => boolean = () => true) => {
      stopLeaving = onLeaving(() => {
        if (!editor.isConnected) stopLeaving();
        else if (fits()) finish(true, read());
      });
      editor.setAttribute(SCREEN_ONLY, "");
      const picture = el("div");
      picture.setAttribute(PICTURE_ONLY, "");
      picture.hidden = true;
      this.paintDisplay(picture, field, value, null);
      area.append(editor, picture);
    };

    const wireKeys = (input: HTMLElement, read: () => CanvasValue | undefined) => {
      input.addEventListener("keydown", (e) => {
        const k = (e as KeyboardEvent).key;
        if (k === "Enter" && input.tagName !== "TEXTAREA") {
          e.preventDefault();
          finish(true, read());
        } else if (k === "Escape") {
          e.preventDefault();
          cancelled = true;
          finish(false, undefined);
        }
      });
    };
    let cancelled = false;

    if (field.type === "richtext") {
      // rich text edits IN PLACE (2026-09-29): the toolbar over the
      // surface; leaving the editor saves (words too long to keep
      // stay where they are), Escape abandons
      const ed = buildRichTextEditor(value);
      const wrap = el("div", "ltk-cv-richinline");
      wrap.append(ed.bar, ed.surface);
      wrap.addEventListener("focusout", () => {
        setTimeout(() => {
          if (cancelled || !wrap.isConnected) return;
          if (!wrap.contains(document.activeElement) && !ed.tooLong()) finish(true, ed.read());
        }, 0);
      });
      wrap.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        cancelled = true;
        finish(false, undefined);
      });
      place(wrap, ed.read, () => !ed.tooLong());
      ed.surface.focus();
      return;
    }

    if (field.type === "longtext") {
      const ta = el("textarea") as HTMLTextAreaElement;
      ta.value = vString(value);
      const read = () => (ta.value.trim() === "" ? undefined : ta.value);
      ta.addEventListener("blur", () => {
        if (!cancelled) finish(true, read());
      });
      wireKeys(ta, read);
      place(ta, read);
      ta.focus();
      return;
    }

    if (field.type === "daterange") {
      const row = el("div", "ltk-cv-rangeedit");
      const start = el("input") as HTMLInputElement;
      start.type = "date";
      const end = el("input") as HTMLInputElement;
      end.type = "date";
      const cur = vRange(value);
      start.value = cur.start;
      end.value = cur.end;
      const read = (): CanvasValue | undefined =>
        start.value === "" && end.value === ""
          ? undefined
          : { start: start.value, end: end.value };
      const maybeFinish = () => {
        // commit when focus leaves BOTH inputs
        setTimeout(() => {
          if (cancelled) return;
          if (document.activeElement !== start && document.activeElement !== end) {
            finish(true, read());
          }
        }, 0);
      };
      start.addEventListener("blur", maybeFinish);
      end.addEventListener("blur", maybeFinish);
      wireKeys(start, read);
      wireKeys(end, read);
      row.append(start, end);
      place(row, read);
      start.focus();
      return;
    }

    const input = el("input") as HTMLInputElement;
    if (field.type === "number" || field.type === "decimal" || field.type === "percent") {
      input.type = "number";
      if (field.type !== "decimal") input.step = "1";
      const n = vNumber(value);
      input.value = n === undefined ? "" : String(n);
    } else if (field.type === "date") {
      input.type = "date";
      input.value = vString(value);
    } else {
      input.type = "text";
      input.value = vString(value);
      input.placeholder = hintFor(this.prompts, field.id, field.hint);
    }
    const read = (): CanvasValue | undefined => {
      const t = input.value.trim();
      if (t === "") return undefined;
      if (field.type === "number") return Math.round(Number(t));
      if (field.type === "decimal") {
        const n = Number(t);
        return Number.isFinite(n) ? n : undefined;
      }
      if (field.type === "percent") {
        const n = Number(t);
        return Number.isFinite(n) ? clampPercent(n) : undefined;
      }
      return t;
    };
    input.addEventListener("blur", () => {
      if (!cancelled) finish(true, read());
    });
    wireKeys(input, read);
    place(input, read);
    input.focus();
  }

  // ---- pickers & heavy types (the hybrid's dialog half) ----

  private openPicker(field: CanvasField, port: ValuePort): void {
    if (this.readOnly) return;
    // mini-tables have their own add/edit-row flow; everything else is the
    // shared field dialog (fieldDialog.ts — the canvas ROLLUP uses the same)
    if (field.type === "minitable") return this.openMiniRow(field, null);
    canvasFieldDialog({
      host: this.root,
      field,
      value: port.get(),
      palette: this.palette,
      people: this.people,
      onSave: (v) => port.set(v),
    });
  }

  /** Mini-table rows: the CAPTURE row dialog over the field's columns.
   *  row = null adds; an existing row edits and can delete. */
  private openMiniRow(field: CanvasField, row: CaptureRow | null): void {
    const fields = field.columns.map((col) =>
      buildCaptureField(col, row?.cells[col.key], "", this.people)
    );
    const buttons = [];
    if (row) {
      buttons.push({
        label: "Delete",
        kind: "danger" as const,
        onClick: () => {
          dlg.close();
          const rows = vRows(this.env.data.values[field.id]).filter((r) => r.id !== row.id);
          this.commitValue(field, rows.length === 0 ? undefined : rows);
        },
      });
    }
    buttons.push({ label: "Cancel", kind: "secondary" as const, onClick: () => dlg.close() });
    buttons.push({
      label: row ? "Save" : "Add",
      kind: "primary" as const,
      onClick: () => {
        dlg.close();
        const rows = vRows(this.env.data.values[field.id]).map((r) => ({ ...r }));
        if (row) {
          const target = rows.find((r) => r.id === row.id);
          if (target) target.cells = changedCells(target.cells, fields);
        } else {
          rows.push({ id: newId("row"), rowKey: "", cells: readFields(fields) });
        }
        this.commitValue(field, rows);
      },
    });
    const dlg = openDialog({
      host: this.root,
      title: row ? `${field.label} — edit row` : `${field.label} — add row`,
      buttons,
    });
    for (const fe of fields) dlg.body.appendChild(fe.el);
    const firstInput = dlg.body.querySelector<HTMLElement>("input, textarea");
    if (firstInput) firstInput.focus();
  }

  // ---- mutations ----

  private commitValue(field: CanvasField, next: CanvasValue | undefined): void {
    if (next === undefined) delete this.env.data.values[field.id];
    else this.env.data.values[field.id] = next;
    this.env.meta.updated = nowIso();
    this.repaint(field.id);
    this.cb.onChange(this.env);
    this.snapshots.schedule();
  }

  // ---- snapshot + downloads ----

  private generateSnapshot(): void {
    if (!this.cb.onSnapshot) return;
    htmlToSvg(this.root, LTK_BASE_CSS + CAPTURE_CSS + CANVAS_CSS, this.theme.background, (svg) =>
      this.cb.onSnapshot!(svg)
    );
  }

  private downloadSvg(): void {
    htmlToSvg(this.root, LTK_BASE_CSS + CAPTURE_CSS + CANVAS_CSS, this.theme.background, (svg) =>
      saveSvg(svg, "canvas.svg")
    );
  }

  private downloadPng(): void {
    htmlToPng(this.root, LTK_BASE_CSS + CAPTURE_CSS + CANVAS_CSS, this.theme.background, (uri) => {
      const link = document.createElement("a");
      link.href = uri;
      link.download = "canvas.png";
      link.click();
    });
  }
}
