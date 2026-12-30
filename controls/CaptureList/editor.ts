// The Capture list's editor (issue review 2026-12-21, issue 1): the
// Capture card's table, newest first. A new entry is typed in the row
// at the TOP; each entry carries the day it was added in a grey column;
// the card shows the newest few and, on a press, every entry with a
// search. The entries themselves are the host's: this draws what it is
// handed and says what the person did (add, edit, delete, "all").
//
// Its column types, its cells, its add row and its row dialog are the
// Capture card's own pieces (CaptureCard/fields.ts, addRow.ts).

import { applyThemeVars, defaultTheme, Theme } from "../../shared/tokens";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { clear, el, ensureStylesheet } from "../../shared/ui/dom";
import { openDialog } from "../../shared/ui/dialog";
import { hintFor, parsePrompts, Prompts, renderGhost, renderTitleBar } from "../../shared/ui/chrome";
import { renderKebab } from "../../shared/ui/menu";
import { htmlToPng, htmlToSvg, saveSvg, SCREEN_ONLY, SnapshotScheduler } from "../../shared/export/png";
import type { Person } from "../../shared/schema/people";
import { CaptureColumn, CellValue, DEFAULT_COLUMNS } from "../CaptureCard/types";
import { buildInlineCell, hasContent, InlineCell } from "../CaptureCard/addRow";
import { buildCaptureField, FieldEditor, readFields, renderCaptureCellInto, wireDependentFields } from "../CaptureCard/fields";
import { CAPTURE_CSS } from "../CaptureCard/styles";
import { CAPTURE_LIST_CSS } from "./styles";
import { helpName } from "../../shared/ui/helpName";
import { addedWords, dayOf, ENTRY_MAX, ListEntry, newEntryId, overLength, shownEntries } from "./types";

export interface CaptureListCallbacks {
  onAdd: (e: ListEntry) => void;
  onEdit: (e: ListEntry) => void;
  onDelete: (e: ListEntry) => void;
  /** The person asked for every entry: the host reads the rest and
   *  hands them in with `setEntries(…, true)`. */
  onNeedAll: () => void;
  onSnapshot?: (svgMarkup: string) => void;
}

const PICTURE_CSS = LTK_BASE_CSS + CAPTURE_CSS + CAPTURE_LIST_CSS;

/** What an entry too long for one row is told. */
export function tooLongWords(over: number): string {
  return `This entry is ${over} character${over === 1 ? "" : "s"} too long. One entry holds about ${ENTRY_MAX.toLocaleString()}: shorten it, or split it in two.`;
}

export class CaptureListEditor {
  private readonly root: HTMLElement;
  private columns: CaptureColumn[] = DEFAULT_COLUMNS;
  private entries: ListEntry[] = [];
  /** Every entry is in hand (false: only the newest were read). */
  private complete = false;
  private limit = 0;
  /** The person asked for all entries, and what they typed to find one. */
  private all = false;
  private typed = "";
  private loadingAll = false;
  private theme: Theme = defaultTheme();
  private cardTitle = "";
  private prompts: Prompts = { general: [], fields: {} };
  private lastPromptsRaw: string | null = null;
  private readOnly = false;
  private people: Person[] = [];
  private addRow: { sig: string; tr: HTMLTableRowElement; cells: InlineCell[] } | null = null;
  private focusAdd = false;
  private focusSearch = false;
  private addNote = "";
  private tbody: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private readonly snapshots: SnapshotScheduler;

  constructor(
    host: HTMLElement,
    private readonly cb: CaptureListCallbacks
  ) {
    ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
    ensureStylesheet("ltk-capture-css", CAPTURE_CSS);
    ensureStylesheet("ltk-capturelist-css", CAPTURE_LIST_CSS);
    this.root = el("div", "ltk-root");
    host.appendChild(this.root);
    this.snapshots = new SnapshotScheduler(() => this.generateSnapshot());
    this.render();
  }

  setColumns(columns: CaptureColumn[]): void {
    if (JSON.stringify(columns) === JSON.stringify(this.columns)) return;
    this.columns = columns;
    this.addRow = null;
    this.render();
  }

  /** How many of the newest show (0 = all of them). */
  setShown(limit: number): void {
    if (limit === this.limit) return;
    this.limit = limit;
    this.render();
  }

  /** The entries in hand. `complete`: there are no others. */
  setEntries(entries: ListEntry[], complete: boolean): void {
    this.entries = entries.map((e) => ({ ...e, cells: { ...e.cells } }));
    this.complete = complete;
    if (complete) this.loadingAll = false;
    this.render();
    this.snapshots.schedule();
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
    this.addRow = null;
    this.render();
  }

  setPeople(people: Person[]): void {
    this.people = people;
  }

  setReadOnly(ro: boolean): void {
    if (this.readOnly === ro) return;
    this.readOnly = ro;
    this.render();
  }

  /** Something the host must say under the list (a write that failed,
   *  a read that did). "" clears it. */
  setWarning(text: string): void {
    this.addNote = text;
    this.loadingAll = false;
    this.render();
  }

  destroy(): void {
    this.snapshots.cancel();
    this.root.remove();
  }

  // ---- drawing ------------------------------------------------------------

  private render(): void {
    const overlays = Array.from(this.root.children).filter((c) => c.classList.contains("ltk-dialog-overlay"));
    clear(this.root);
    applyThemeVars(this.root, this.theme);
    renderTitleBar(this.root, this.cardTitle, this.prompts);
    if (!this.readOnly) {
      renderKebab(this.root, [
        { label: "Download PNG", onClick: () => this.downloadPng() },
        { label: "Download SVG", onClick: () => this.downloadSvg() },
      ]);
    }
    const body = el("div", "ltk-cc-body");
    this.root.appendChild(body);
    this.tbody = null;
    this.countEl = null;

    if (this.entries.length === 0 && this.readOnly) {
      renderGhost(body, [(this.prompts.general.length ? this.prompts.general : ["Nothing captured yet"])[0]]);
      for (const o of overlays) this.root.appendChild(o);
      return;
    }

    const table = el("table", "ltk-cc-table ltk-cl-table");
    if (this.columns.some((c) => c.width !== undefined)) table.style.tableLayout = "fixed";
    const thead = el("thead");
    const headRow = el("tr");
    for (const col of this.columns) {
      const th = el("th", undefined, col.label);
      if (col.width !== undefined && col.width > 0) th.style.width = `${col.width}px`;
      headRow.appendChild(th);
    }
    headRow.appendChild(el("th", "ltk-cl-addedhead", "Added"));
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = el("tbody");
    this.tbody = tbody;
    table.appendChild(tbody);
    const wrap = helpName("card.list.table", el("div", "ltk-cc-tablewrap"));
    wrap.appendChild(table);
    body.appendChild(wrap);
    this.paintRows();
    // the add row sticks under the head, whatever height the head takes
    table.style.setProperty("--cl-head", `${Math.max(20, thead.offsetHeight)}px`);

    const foot = this.footEl();
    if (foot) body.appendChild(foot);
    for (const o of overlays) this.root.appendChild(o);
    if (this.focusAdd) {
      this.focusAdd = false;
      this.addRow?.cells[0]?.focus();
    }
    if (this.focusSearch && this.all) {
      (this.root.querySelector(".ltk-cl-search") as HTMLInputElement | null)?.focus();
      if (!this.loadingAll) this.focusSearch = false;
    }
  }

  /** The body's rows alone: a search repaints these and keeps its box. */
  private paintRows(): void {
    const tbody = this.tbody;
    if (!tbody) return;
    clear(tbody);
    if (!this.readOnly) tbody.appendChild(this.addRowEl());
    const shown = shownEntries(this.entries, this.columns, this.limit, this.all, this.typed);
    for (const e of shown) {
      const tr = helpName("card.list.row", el("tr", "ltk-cc-row"));
      if (this.readOnly) tr.classList.add("ltk-readonly");
      for (const col of this.columns) {
        const td = el("td");
        renderCaptureCellInto(td, col, e.cells[col.key]);
        tr.appendChild(td);
      }
      tr.appendChild(el("td", "ltk-cl-added", addedWords(e.added)));
      if (!this.readOnly) tr.addEventListener("click", () => this.editEntry(e));
      tbody.appendChild(tr);
    }
    if (this.all && shown.length === 0 && !this.loadingAll) {
      const tr = el("tr");
      const td = el("td", "ltk-cl-note", this.typed.trim() !== "" ? "No entry matches." : "No entries yet.");
      (td as HTMLTableCellElement).colSpan = this.columns.length + 1;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    if (this.countEl) this.countEl.textContent = this.loadingAll ? "Loading…" : this.typed.trim() !== "" ? `${shown.length} of ${this.entries.length}` : `${this.entries.length} entr${this.entries.length === 1 ? "y" : "ies"}`;
  }

  /** Under the table: "All entries", or the search over all of them.
   *  For the person at the card only: never in its picture. */
  private footEl(): HTMLElement | null {
    const more = this.limit > 0 && (this.entries.length > this.limit || !this.complete);
    if (!this.all && !more && this.addNote === "") return null;
    const foot = el("div", "ltk-cl-foot");
    foot.setAttribute(SCREEN_ONLY, "");
    if (this.addNote !== "") foot.appendChild(el("span", "ltk-cl-warn", this.addNote));
    if (this.all) {
      const search = helpName("card.list.search", el("input", "ltk-input ltk-cl-search") as HTMLInputElement);
      search.type = "search";
      search.placeholder = "Search entries";
      search.value = this.typed;
      search.setAttribute("aria-label", "Search entries");
      search.addEventListener("input", () => {
        this.typed = search.value;
        this.paintRows();
      });
      const count = el("span", "ltk-cl-count");
      this.countEl = count;
      const back = helpName("card.list.newest", el("button", "ltk-btn", "Newest only") as HTMLButtonElement);
      back.type = "button";
      back.addEventListener("click", () => {
        this.all = false;
        this.typed = "";
        this.render();
        this.snapshots.schedule();
      });
      foot.append(search, count, back);
      this.paintRows();
    } else if (more) {
      const allBtn = helpName("card.list.all", el("button", "ltk-btn", this.complete ? `All entries (${this.entries.length})` : "All entries") as HTMLButtonElement);
      allBtn.type = "button";
      allBtn.addEventListener("click", () => {
        this.all = true;
        if (!this.complete) {
          this.loadingAll = true;
          this.cb.onNeedAll();
        }
        // the cursor goes to the search, now and when the rest arrive
        this.focusSearch = true;
        this.render();
      });
      foot.appendChild(allBtn);
    }
    return foot;
  }

  /** The row a new entry is typed in, kept between paints so a line
   *  half typed survives a refresh that lands under it. */
  private addRowEl(): HTMLTableRowElement {
    const sig = JSON.stringify([this.columns, this.people.length, this.lastPromptsRaw]);
    if (this.addRow !== null && this.addRow.sig === sig) return this.addRow.tr;
    const tr = helpName("card.list.add", el("tr", "ltk-cc-addrow ltk-cl-addrow") as HTMLTableRowElement);
    tr.setAttribute(SCREEN_ONLY, "");
    const cells = this.columns.map((col) => buildInlineCell(col, this.people, hintFor(this.prompts, col.key, "")));
    wireDependentFields(cells);
    const go = el("button", "ltk-cc-addgo", "＋") as HTMLButtonElement;
    go.type = "button";
    go.title = "Add this entry (Enter)";
    go.setAttribute("aria-label", "Add this entry");
    cells.forEach((cell) => {
      const td = el("td");
      td.appendChild(cell.el);
      tr.appendChild(td);
    });
    const last = el("td", "ltk-cl-added");
    last.appendChild(go);
    tr.appendChild(last);
    const add = () => {
      const row = readFields(cells);
      if (!hasContent(row)) {
        cells[0]?.focus();
        return;
      }
      const over = overLength(row);
      if (over > 0) {
        // kept in the row: nothing typed is lost to a refusal
        this.addNote = tooLongWords(over);
        this.render();
        return;
      }
      this.addNote = "";
      const now = new Date();
      const entry: ListEntry = { id: newEntryId(now), added: dayOf(now), cells: row };
      this.entries.unshift(entry);
      this.addRow = null;
      this.focusAdd = true;
      this.cb.onAdd(entry);
      this.render();
      this.snapshots.schedule();
    };
    go.addEventListener("click", add);
    tr.addEventListener("keydown", (e) => {
      const t = e.target as HTMLElement;
      if (e.key === "Enter") {
        if (e.defaultPrevented || t.tagName === "BUTTON") return;
        e.preventDefault();
        add();
      } else if (e.key === "Escape") {
        if (e.defaultPrevented || !hasContent(readFields(cells))) return;
        e.preventDefault();
        e.stopPropagation();
        this.addRow = null;
        this.addNote = "";
        this.focusAdd = true;
        this.render();
      }
    });
    this.addRow = { sig, tr, cells };
    return tr;
  }

  /** An entry's own dialog: its fields, Save, Delete. */
  private editEntry(entry: ListEntry): void {
    const fields: FieldEditor[] = this.columns.map((col) => buildCaptureField(col, entry.cells[col.key], hintFor(this.prompts, col.key, ""), this.people));
    wireDependentFields(fields);
    const note = el("div", "ltk-cl-warn");
    const dlg = openDialog({
      host: this.root,
      title: `Entry of ${addedWords(entry.added)}`,
      buttons: [
        {
          label: "Delete",
          kind: "danger" as const,
          onClick: () => {
            this.entries = this.entries.filter((e) => e.id !== entry.id);
            dlg.close();
            this.cb.onDelete(entry);
            this.render();
            this.snapshots.schedule();
          },
        },
        { label: "Cancel", kind: "secondary" as const, onClick: () => dlg.close() },
        {
          label: "Save",
          kind: "primary" as const,
          onClick: () => {
            // a cell this card does not draw (a column since removed) is kept
            const cells: Record<string, CellValue> = { ...entry.cells, ...readFields(fields) };
            const over = overLength(cells);
            if (over > 0) {
              note.textContent = tooLongWords(over);
              return;
            }
            const next: ListEntry = { ...entry, cells };
            this.entries = this.entries.map((e) => (e.id === entry.id ? next : e));
            dlg.close();
            this.cb.onEdit(next);
            this.render();
            this.snapshots.schedule();
          },
        },
      ],
    });
    for (const field of fields) dlg.body.appendChild(field.el);
    dlg.body.appendChild(note);
    dlg.body.querySelector<HTMLElement>("input, textarea")?.focus();
  }

  // ---- the picture ---------------------------------------------------------

  /** The stored picture is the NEWEST entries: nothing is stored while
   *  the person is looking through all of them. */
  private generateSnapshot(): void {
    if (!this.cb.onSnapshot || this.all) return;
    htmlToSvg(this.root, PICTURE_CSS, this.theme.background, (svg) => this.cb.onSnapshot!(svg));
  }

  private downloadSvg(): void {
    htmlToSvg(this.root, PICTURE_CSS, this.theme.background, (svg) => saveSvg(svg, "capture-list.svg"));
  }

  private downloadPng(): void {
    htmlToPng(this.root, PICTURE_CSS, this.theme.background, (uri) => {
      const link = document.createElement("a");
      link.href = uri;
      link.download = "capture-list.png";
      link.click();
    });
  }
}
