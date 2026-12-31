// CardSettings typed field editors — one small uncontrolled editor per
// FieldKind. Each reads its current value with get(), writes with set()
// (undefined = unset → the sparse serializer omits the key) and then calls
// host.onChanged() to emit. Editors manage their own inner DOM so typing
// never triggers a full form re-render.

import { newId } from "../../shared/schema/id";
import { identityOf, idsOf, NamedThing, nameKey, retypedRows } from "../../shared/schema/namedIds";
import { foundReadingsSay, lostReadingsSay, lostWords, optionIds, optionsWithIdentity, ReadingCell, takesWord } from "../../shared/schema/optionReadings";
import { draggableRow } from "../../shared/ui/dragList";
import { focusOnTopics, parseTopicFocus, serializeTopicFocus, TOPIC_PREFIX, TopicFocus } from "../../shared/schema/topicFocus";
import { lostWordsList, LostWordsMenu } from "../../shared/ui/lostWords";
import { buildTypeAhead } from "../../shared/ui/typeAhead";
import { OrgChoice, orgOptions, orgPath } from "../../shared/ui/orgOptions";
import { el } from "../../shared/ui/dom";
import { checkItem } from "../../shared/ui/dialog";
import { defaultPalette, paintPaletteColor, paletteColorRemoved, PaletteEntry, paletteMap, resolvePaletteColor } from "../../shared/palette";
import { FieldSpec, ObjectField } from "./registry";
import { captureColumnsEditor, captureRowsEditor } from "./captureColumns";
import { canvasFieldsEditor } from "./canvasFields";

export interface FieldHost {
  readOnly: boolean;
  /** The app state palette — feeds paletteColor selects. */
  palette: PaletteEntry[];
  /** The app title-strip palette — feeds titleColor selects. */
  titlePalette: PaletteEntry[];
  onChanged: () => void;
  /** Layout builders (canvasFields): the currently selected field id, and
   *  the way to change it — the selection bridge's inspector side. */
  selectedField?: string | null;
  onSelectField?: (id: string | null) => void;
  /** Rotation-focus builder (PrioritiesCard): the board's rotation topics
   *  and the org's pillars. Absent = the builder falls back to JSON. */
  rotation?: RotationContext;
  /** The organisation's places, top to bottom (kind "place"). Absent =
   *  not read yet, or they could not be. */
  places?: PlaceChoice[];
  /** The card's other settings: a place and a pillar are more than one. */
  config?: { get: (key: string) => unknown; set: (key: string, v: unknown) => void };
  /** Charter ⛓ binding (CanvasCard on a template / initiative board):
   *  the header fields a canvas field may bind to — the app's standard
   *  fields + the template's own. Absent = the select offers a typed key. */
  bindings?: BindingContext;
  /** A picklist's past readings, and the app's menu to answer "It's
   *  now…" with (the trend card's options, 2026-12-29). Absent = the
   *  options are edited with nothing said of their readings. */
  optionWords?: OptionWordsContext;
}

export interface PlaceChoice {
  site: string;
  department: string;
  area: string;
}

export interface OptionWordsContext {
  cells: ReadingCell[];
  menu: LostWordsMenu;
  /** What is said of a lost word and of one answered, where they are not
   *  a metric's readings (a condition's marks). */
  lost?: (l: { word: string; count: number }) => string;
  found?: (l: { word: string; count: number }, now: string) => string;
}

export interface BindingContext {
  /** Every bindable header target, grouped (2026-09-15) — when given,
   *  the select is built from it alone. */
  targets?: { value: string; label: string; group: string }[];
  fields: { key: string; label: string; group: string }[];
}

export interface RotationContext {
  topics: { key: string; label: string }[];
  /** The same topics with their identities (`topicThings`). */
  things: NamedThing[];
  /** The app's one menu, for "It's now…". */
  menu: LostWordsMenu;
  pillars: { id: string; name: string; sub: boolean; parentName: string }[];
}

type Get = () => unknown;
type Set = (v: unknown) => void;

// ---- shared scaffolding ------------------------------------------------------

/**
 * A field's label, with its explanation behind an ⓘ rather than printed
 * underneath. The helps are long and mostly read once, so inline they made
 * the pane three times taller than the controls it holds.
 */
// ---- field explanations ------------------------------------------------------
//
// A real tooltip rather than the browser's `title`: native tooltips wait about
// a second before appearing, which on a 12px target reads as "nothing
// happens". This one shows on hover or focus straight away.
//
// It is positioned FIXED and parented to <body> on purpose — the properties
// pane scrolls, so a tooltip inside it would clip at the pane's edge.

let openTip: HTMLElement | null = null;
let tipListenersBound = false;

function hideTip(): void {
  openTip?.remove();
  openTip = null;
}

function bindTipListeners(): void {
  if (tipListenersBound) return;
  tipListenersBound = true;
  // any scroll moves the anchor out from under the tip; so does a click
  window.addEventListener("scroll", hideTip, true);
  window.addEventListener("pointerdown", hideTip, true);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideTip();
  }, true);
}

export function infoIcon(help: string): HTMLElement {
  bindTipListeners();
  const info = el("span", "ltk-cs-info", "ⓘ");
  info.setAttribute("aria-label", help);
  info.tabIndex = 0;

  const show = () => {
    hideTip();
    const tip = el("div", "ltk-cs-tip", help);
    document.body.appendChild(tip);
    const anchor = info.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    // below the icon, flipping above when it would fall off the bottom
    let top = anchor.bottom + 6;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, anchor.top - height - 6);
    }
    // start at the icon, pulled back inside the viewport when it would spill
    const left = Math.min(Math.max(8, anchor.left - 6), window.innerWidth - width - 8);
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
    openTip = tip;
  };

  info.addEventListener("mouseenter", show);
  info.addEventListener("focus", show);
  info.addEventListener("mouseleave", hideTip);
  info.addEventListener("blur", hideTip);
  return info;
}

export function labelRow(label: string, help?: string): HTMLElement {
  const row = el("label", "ltk-cs-field-label");
  row.appendChild(el("span", "", label));
  if (help) row.appendChild(infoIcon(help));
  return row;
}

function fieldWrap(spec: FieldSpec, control: HTMLElement, wide = false): HTMLElement {
  const field = el("div", "ltk-cs-field" + (wide ? " ltk-cs-field-wide" : ""));
  field.appendChild(labelRow(spec.label, spec.help));
  field.appendChild(control);
  return field;
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/** A list value may arrive as a JSON array or CSV text; normalise to items. */
function asItems(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x ?? "").trim()).filter((x) => x !== "");
  const t = asString(v).trim();
  if (t === "") return [];
  return t.split(",").map((x) => x.trim()).filter((x) => x !== "");
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

// ---- simple inputs -----------------------------------------------------------

function textEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const input = el("input", "ltk-input") as HTMLInputElement;
  input.type = spec.kind === "date" ? "date" : spec.kind === "time" ? "time" : "text";
  input.value = asString(get());
  if (spec.placeholder) input.placeholder = spec.placeholder;
  input.disabled = host.readOnly;
  input.addEventListener("input", () => {
    set(input.value === "" ? undefined : input.value);
    host.onChanged();
  });
  return fieldWrap(spec, input);
}

function multilineEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const ta = el("textarea", "ltk-input ltk-textarea") as HTMLTextAreaElement;
  ta.rows = 3;
  ta.value = asString(get());
  if (spec.placeholder) ta.placeholder = spec.placeholder;
  ta.disabled = host.readOnly;
  ta.addEventListener("input", () => {
    set(ta.value === "" ? undefined : ta.value);
    host.onChanged();
  });
  return fieldWrap(spec, ta, true);
}

function numberEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const input = el("input", "ltk-input") as HTMLInputElement;
  input.type = "number";
  const cur = get();
  input.value = typeof cur === "number" && Number.isFinite(cur) ? String(cur) : asString(cur);
  if (spec.placeholder) input.placeholder = spec.placeholder;
  input.disabled = host.readOnly;
  input.addEventListener("input", () => {
    const n = Number(input.value);
    set(input.value.trim() !== "" && Number.isFinite(n) ? n : undefined);
    host.onChanged();
  });
  return fieldWrap(spec, input);
}

function enumEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const sel = el("select", "ltk-input ltk-select") as HTMLSelectElement;
  const current = asString(get());
  const opts = [{ value: "", label: "(not set — card default)" }, ...(spec.options ?? [])];
  for (const o of opts) {
    const opt = el("option", undefined, o.label) as HTMLOptionElement;
    opt.value = o.value;
    if (o.value === current) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.disabled = host.readOnly;
  sel.addEventListener("change", () => {
    set(sel.value === "" ? undefined : sel.value);
    host.onChanged();
  });
  return fieldWrap(spec, sel);
}

function booleanEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const item = checkItem(spec.label);
  const usual = spec.onByDefault === true;
  item.box.checked = typeof get() === "boolean" ? get() === true : usual;
  item.wrap.classList.toggle("ltk-check-on", item.box.checked);
  item.box.disabled = host.readOnly;
  item.box.addEventListener("change", () => {
    // what the card does anyway is left out of the sparse blob
    set(item.box.checked === usual ? undefined : item.box.checked);
    host.onChanged();
  });
  // the checkbox carries its own text, so any heading is a separate line
  const field = el("div", "ltk-cs-field");
  if (spec.heading) field.appendChild(labelRow(spec.heading));
  const row = el("div", "ltk-cs-checkrow");
  row.appendChild(item.wrap);
  if (spec.help) row.appendChild(infoIcon(spec.help));
  field.appendChild(row);
  return field;
}

// ---- chips (string list → CSV) ----------------------------------------------

function chipsEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  // nothing stored: what the card uses by default is what draws, so it is
  // SHOWN as chosen (report 9, 2026-12-08 — an empty box over five
  // working panels read as "no dimensions set")
  const stored = asItems(get());
  const defaults = spec.defaultItems ?? [];
  const items = stored.length > 0 ? stored : defaults.slice();
  // with defaults there is always something to draw: the last one stays
  const keepOne = defaults.length > 0;
  const suggest = spec.suggest ?? [];
  const picking = suggest.length > 0;
  const hint = spec.placeholder ?? "Add…";

  const box = el("div", "ltk-cs-chips");
  const input = el("input", "ltk-cs-chipinput") as HTMLInputElement;
  input.type = "text";
  input.disabled = host.readOnly;
  // the offered values, one click each, and a small box for another
  const offers = el("div", "ltk-cs-chipoffers");
  if (picking) {
    input.classList.add("ltk-cs-chipother");
    input.setAttribute("aria-label", spec.otherMaxLength === 1 ? "Another letter" : "Another value");
    if (spec.otherMaxLength) input.maxLength = spec.otherMaxLength;
  }

  const push = () => {
    set(items.length > 0 ? items.join(",") : undefined);
    host.onChanged();
  };
  const add = (value: string) => {
    if (value === "" || items.includes(value)) return;
    items.push(value);
    sync();
    push();
  };
  const sync = () => {
    box.querySelectorAll(".ltk-cs-chip").forEach((c) => c.remove());
    items.forEach((item, i) => {
      const chip = el("span", "ltk-cs-chip");
      chip.appendChild(el("span", undefined, suggest.find((o) => o.value === item)?.label ?? item));
      if (!host.readOnly && !(keepOne && items.length === 1)) {
        const x = el("button", "ltk-cs-chip-x", "×");
        x.type = "button";
        x.title = "Remove";
        x.addEventListener("click", () => {
          items.splice(i, 1);
          sync();
          push();
        });
        chip.appendChild(x);
      }
      if (picking) box.appendChild(chip);
      else box.insertBefore(chip, input);
    });
    // a hint is for an EMPTY box: beside a chip it read as one more value
    // (report 9)
    if (!picking) input.placeholder = items.length === 0 ? hint : "";
    if (picking) {
      while (offers.firstChild) offers.removeChild(offers.firstChild);
      offers.appendChild(el("span", "ltk-cs-chipoffers-label", "Add"));
      for (const o of suggest) {
        if (items.includes(o.value)) continue;
        const b = el("button", "ltk-cs-chip-add", o.label ?? o.value) as HTMLButtonElement;
        b.type = "button";
        b.addEventListener("click", () => add(o.value));
        offers.appendChild(b);
      }
      offers.appendChild(input);
    }
  };
  const addFromInput = () => {
    const parts = input.value.split(",").map((s) => s.trim()).filter((s) => s !== "");
    if (parts.length === 0) return;
    // one character is a panel's letter: capitals, as the offered ones are
    for (const p of parts) {
      const v = spec.otherMaxLength === 1 ? p.toUpperCase() : p;
      if (!items.includes(v)) items.push(v);
    }
    input.value = "";
    sync();
    push();
    if (picking) input.focus();
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addFromInput();
    } else if (!picking && e.key === "Backspace" && input.value === "" && items.length > (keepOne ? 1 : 0)) {
      items.pop();
      sync();
      push();
    }
  });
  input.addEventListener("blur", addFromInput);

  if (!picking) {
    box.appendChild(input);
    sync();
    return fieldWrap(spec, box, true);
  }
  sync();
  const wrap = el("div", "ltk-cs-chipwrap");
  wrap.appendChild(box);
  if (!host.readOnly) wrap.appendChild(offers);
  return fieldWrap(spec, wrap, true);
}

// ---- colours -----------------------------------------------------------------

/** One colour: swatch picker + hex/name readout, optionally clearable (×). */
function colorControl(
  initial: string,
  disabled: boolean,
  onSet: (value: string) => void,
  clearable = true
): HTMLElement {
  const wrap = el("span", "ltk-cs-colorwrap");
  const swatch = el("input", "ltk-cs-color") as HTMLInputElement;
  swatch.type = "color";
  swatch.disabled = disabled;
  const readout = el("span", "ltk-cs-colorhex");
  const clear = el("button", "ltk-cs-colorclear", "×") as HTMLButtonElement;
  clear.type = "button";
  clear.title = "Clear (use the card's default)";
  clear.disabled = disabled;

  const paint = (value: string) => {
    const has = value.trim() !== "";
    swatch.value = HEX_RE.test(value) ? value : "#ffffff";
    swatch.classList.toggle("ltk-cs-color-unset", !has);
    readout.textContent = has ? value : "—";
    clear.style.visibility = clearable && has ? "visible" : "hidden";
  };
  swatch.addEventListener("input", () => {
    paint(swatch.value);
    onSet(swatch.value);
  });
  clear.addEventListener("click", () => {
    paint("");
    onSet("");
  });
  paint(initial);

  wrap.append(swatch, readout);
  if (clearable) wrap.appendChild(clear);
  return wrap;
}

/**
 * A state-palette selection: Default (""), one of the palette's named colours,
 * or — when the stored value is neither — that value as a "(custom)"
 * option, so legacy freeform hex keeps rendering honestly. A swatch beside
 * the select shows the resolved colour.
 */
function paletteControl(
  initial: string,
  entries: PaletteEntry[],
  readOnly: boolean,
  onSet: (v: string) => void,
  /** A STATE colour: the swatch shows what a card paints for it — grey
   *  for a name the site has removed (report 13, 2026-12-08). */
  state = false
): HTMLElement {
  const wrap = el("span", "ltk-cs-palette");
  const sel = el("select", "ltk-input ltk-cs-cell") as HTMLSelectElement;
  sel.setAttribute("aria-label", "Colour");
  const options = [
    { value: "", label: "Default" },
    ...entries.map((p) => ({ value: p.key, label: p.label })),
  ];
  const map = paletteMap(entries);
  if (initial !== "" && !entries.some((p) => p.key === initial)) {
    // a NAME the list no longer holds says so; one of the app's own state
    // colours keeps its name; anything else is a colour written in full
    const own = state ? defaultPalette().find((p) => p.key === initial) : undefined;
    const gone = paletteColorRemoved(map, initial);
    options.push({ value: initial, label: gone ? "Colour removed" : own ? own.label : `${initial} (custom)` });
  }
  for (const o of options) {
    const opt = el("option", "", o.label) as HTMLOptionElement;
    opt.value = o.value;
    sel.appendChild(opt);
  }
  sel.value = initial;
  sel.disabled = readOnly;
  const swatch = el("span", "ltk-cs-palswatch");
  const paint = () => {
    const color = state ? paintPaletteColor(map, sel.value, "") : resolvePaletteColor(map, sel.value, "");
    swatch.style.background = color === "" ? "transparent" : color;
    swatch.classList.toggle("ltk-cs-palswatch-unset", color === "");
  };
  sel.addEventListener("change", () => {
    paint();
    onSet(sel.value);
  });
  paint();
  wrap.append(sel, swatch);
  return wrap;
}

/** Title-strip selection: the same select, over the TITLE palette. */
function titleColorEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const control = paletteControl(asString(get()), host.titlePalette, host.readOnly, (v) => {
    set(v === "" ? undefined : v);
    host.onChanged();
  });
  return fieldWrap(spec, control);
}

function colorEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const control = colorControl(asString(get()), host.readOnly, (v) => {
    set(v === "" ? undefined : v);
    host.onChanged();
  });
  return fieldWrap(spec, control);
}

function colorListEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const items = asItems(get());
  const box = el("div", "ltk-cs-chips");

  const push = () => {
    set(items.length > 0 ? items.join(",") : undefined);
    host.onChanged();
  };
  const sync = () => {
    while (box.firstChild) box.removeChild(box.firstChild);
    items.forEach((item, i) => {
      const slot = el("span", "ltk-cs-colorslot");
      slot.appendChild(
        // slots are positional: the swatch edits in place, the × beside the
        // slot removes it — so the slot's own clear is disabled
        colorControl(
          item,
          host.readOnly,
          (v) => {
            items[i] = v;
            push();
          },
          false
        )
      );
      if (!host.readOnly) {
        const x = el("button", "ltk-cs-chip-x", "×");
        x.type = "button";
        x.title = "Remove this slot";
        x.addEventListener("click", () => {
          items.splice(i, 1);
          sync();
          push();
        });
        slot.appendChild(x);
      }
      box.appendChild(slot);
    });
    if (!host.readOnly) {
      const add = el("button", "ltk-cs-add", "＋ Colour");
      add.type = "button";
      add.addEventListener("click", () => {
        items.push("#141414");
        sync();
        push();
      });
      box.appendChild(add);
    }
  };
  sync();
  return fieldWrap(spec, box, true);
}

// ---- object list (small table) ----------------------------------------------

function cleanRows(rows: Record<string, string>[], fields: ObjectField[]): Record<string, string>[] {
  return rows
    .map((r) => {
      const out: Record<string, string> = {};
      for (const f of fields) {
        const v = (r[f.key] ?? "").trim();
        if (v !== "") out[f.key] = v;
      }
      return out;
    })
    .filter((r) => Object.keys(r).length > 0);
}

function objectListEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const fields = spec.fields ?? [];
  const cur = get();
  // a row that is WHICH option it is, whatever it is called: its id and
  // earlier words ride beside the cells, which alone are typed in
  const ident = new Map<Record<string, string>, { id?: string; was?: string[]; at?: number }>();
  // the column whose words name the row
  const words = spec.wordsKey ?? "label";
  const rows: Record<string, string>[] = Array.isArray(cur)
    ? (cur as unknown[]).filter((r) => r && typeof r === "object").map((r) => {
        const src = r as Record<string, unknown>;
        const out: Record<string, string> = {};
        for (const f of fields) out[f.key] = asString(src[f.key]);
        if (spec.optionIds) ident.set(out, { ...identityOf(src), ...(typeof src.at === "number" ? { at: src.at } : {}) });
        return out;
      })
    : // a field that BECAME an objectList (StatusTile states) may hold a
      // legacy CSV string — adopt each item into the first column so the
      // stored states appear as rows instead of silently vanishing
      typeof cur === "string" && cur.trim() !== "" && fields.length > 0
      ? cur
          .split(",")
          .map((v) => v.trim())
          .filter((v) => v !== "")
          .map((v) => ({ [fields[0].key]: v }))
      : // …or a legacy map of words to a second column (conditions and
        // their prompts)
        cur && typeof cur === "object" && fields.length > 1
        ? Object.entries(cur as Record<string, unknown>).map(([k, v]) => ({ [fields[0].key]: k, [fields[1].key]: asString(v) }))
        : [];
  // nothing stored: the card's own defaults are what draws, so they are
  // real rows (report 9, 2026-12-08). The first edit stores them all.
  const defaultRows = spec.defaultRows ?? [];
  if (rows.length === 0 && defaultRows.length > 0) {
    for (const d of defaultRows) {
      const out: Record<string, string> = {};
      for (const f of fields) out[f.key] = d[f.key] ?? "";
      rows.push(out);
    }
  }
  // with defaults the card always has a row: the last one stays
  const minRows = defaultRows.length > 0 ? 1 : 0;
  const tdClass = (f: ObjectField): string => "ltk-cs-td" + (f.narrow ? " ltk-cs-td-narrow" : f.kind === "paletteColor" ? " ltk-cs-td-pal" : "");

  // the options as they stood when the pane opened: what they are called
  // now is laid over these, never over each letter typed
  const asOption = (r: Record<string, string>) => ({ ...r, label: r[words] ?? "", ...ident.get(r) });
  const before = spec.optionIds ? rows.map(asOption) : [];
  if (spec.optionIds)
    optionIds(before).forEach((id, i) => {
      const held = ident.get(rows[i]);
      const first = spec.keepsPlace === true && !held?.id;
      ident.set(rows[i], { ...held, id, ...(first ? { at: i } : {}) });
    });
  const startedAs = new Map(rows.map((r, i) => [r, i] as const));
  const started = [...rows];
  const fresh = new Map<Record<string, string>, string>();
  /** Who each row is: its own, or, where the list was typed over to make
   *  room for a line, the one whose words it now has. */
  const whoIs = (): ReturnType<typeof ident.get>[] => {
    if (!spec.optionIds) return rows.map(() => undefined);
    const is = retypedRows(before.map((b) => ({ name: b.label })), rows.map((r) => ({ from: startedAs.get(r) ?? -1, name: r[words] ?? "" })));
    return rows.map((r, i) => {
      if (is[i] >= 0) return ident.get(started[is[i]]);
      if (!startedAs.has(r)) return ident.get(r);
      if (!fresh.has(r)) fresh.set(r, newId("o"));
      return { id: fresh.get(r) };
    });
  };
  const withIds = () => {
    const who = whoIs();
    return optionsWithIdentity(
      rows.map((r, i) => ({ ...r, ...cleanRows([r], fields)[0], label: (r[words] ?? "").trim(), ...who[i] })).filter((o) => o.label !== ""),
      before,
      () => newId("o")
    );
  };
  /** As stored: `label` was only the shared rule's name for the words. */
  const toStore = () =>
    withIds().map((o) => {
      if (words === "label") return o;
      const { label, ...rest } = o;
      void label;
      return rest;
    });
  const notes = el("div", "ltk-lost-notes");
  const answered: { word: string; count: number; to: Record<string, string> }[] = [];
  const paintNotes = () => {
    while (notes.firstChild) notes.removeChild(notes.firstChild);
    const ctx = host.optionWords;
    if (!spec.optionIds || !ctx) return;
    const lost = lostWordsList(
      lostWords(withIds(), ctx.cells).map((l) => ({
        says: (ctx.lost ?? lostReadingsSay)(l),
        choices: rows
          .filter((r) => (r[words] ?? "").trim() !== "")
          .map((r) => ({
            label: r[words].trim(),
            run: () => {
              ident.set(r, { ...ident.get(r), was: takesWord(asOption(r), l.word).was });
              answered.push({ ...l, to: r });
              push();
            },
          })),
      })),
      host.readOnly ? null : ctx.menu,
      answered
        .filter((a) => rows.includes(a.to) && (a.to[words] ?? "").trim() !== "")
        .map((a) => ({
          says: (ctx.found ?? foundReadingsSay)(a, a.to[words].trim()),
          undo: () => {
            const held = ident.get(a.to);
            ident.set(a.to, { ...held, was: (held?.was ?? []).filter((w) => nameKey(w) !== nameKey(a.word)) });
            answered.splice(answered.indexOf(a), 1);
            push();
          },
        }))
    );
    if (lost) notes.appendChild(lost);
  };
  const push = () => {
    // a new row is given its id once, and keeps it while it is typed
    if (spec.optionIds) for (const r of rows) if (!ident.get(r)?.id) ident.set(r, { ...ident.get(r), id: newId("o") });
    const cleaned = spec.optionIds ? toStore() : cleanRows(rows, fields);
    set(cleaned.length > 0 ? cleaned : undefined);
    paintNotes();
    host.onChanged();
  };

  const table = el("div", "ltk-cs-table");
  const sync = () => {
    while (table.firstChild) table.removeChild(table.firstChild);
    const head = el("div", "ltk-cs-tr ltk-cs-th");
    // a list whose rows have ids can be put in another order
    const moves = spec.optionIds === true && !host.readOnly && rows.length > 1;
    if (moves) head.appendChild(el("span", "ltk-cs-td ltk-cs-td-x", ""));
    // a longtext column has no header cell: it sits on its own line under
    // the row, labelled by its placeholder (SQDPC definitions, 2026-11-06)
    const short = fields.filter((f) => f.kind !== "longtext");
    const long = fields.filter((f) => f.kind === "longtext");
    for (const f of short) head.appendChild(el("span", tdClass(f), f.label));
    head.appendChild(el("span", "ltk-cs-td ltk-cs-td-x", ""));
    table.appendChild(head);

    rows.forEach((row, i) => {
      const tr = el("div", "ltk-cs-tr");
      if (moves) {
        const handle = el("span", "ltk-cs-td ltk-cs-td-x ltk-cs-drag", "\u2261");
        handle.title = "Drag to reorder";
        tr.appendChild(handle);
        draggableRow(tr, handle, `cs-rows-${spec.key}`, i, rows, () => {
          sync();
          push();
        });
      }
      for (const f of short) {
        const td = el("span", tdClass(f));
        if (f.kind === "color") {
          td.appendChild(
            colorControl(row[f.key] ?? "", host.readOnly, (v) => {
              row[f.key] = v;
              push();
            })
          );
        } else if (f.kind === "paletteColor") {
          td.appendChild(
            paletteControl(
              row[f.key] ?? "",
              host.palette,
              host.readOnly,
              (v) => {
                row[f.key] = v;
                push();
              },
              true
            )
          );
        } else if (f.kind === "enum") {
          // a select over the column's options; a row that holds none of
          // them yet reads as the first, and keeps it once touched
          const sel = el("select", "ltk-input ltk-cs-cell") as HTMLSelectElement;
          sel.setAttribute("aria-label", f.label);
          const options = f.options ?? [];
          const held = options.some((o) => o.value === row[f.key]);
          // a `blank` column: a row that holds none of them says so and
          // is outlined until one is chosen, never given the first
          const unset = f.blank === true && !held;
          if (unset) {
            const none = el("option", undefined, "Choose") as HTMLOptionElement;
            none.value = "";
            sel.appendChild(none);
            sel.classList.add("ltk-cs-cell-unset");
            row[f.key] = "";
          }
          for (const o of options) {
            const op = el("option", undefined, o.label) as HTMLOptionElement;
            op.value = o.value;
            sel.appendChild(op);
          }
          if (!held && !unset && options.length > 0) row[f.key] = options[0].value;
          sel.value = row[f.key] ?? "";
          sel.disabled = host.readOnly;
          sel.addEventListener("change", () => {
            row[f.key] = sel.value;
            if (sel.value !== "") {
              sel.classList.remove("ltk-cs-cell-unset");
              sel.querySelector('option[value=""]')?.remove();
            }
            push();
          });
          td.appendChild(sel);
        } else {
          const input = el("input", "ltk-input ltk-cs-cell") as HTMLInputElement;
          input.type = "text";
          input.value = row[f.key] ?? "";
          input.setAttribute("aria-label", f.label);
          if (f.placeholder) input.placeholder = f.placeholder;
          if (f.maxLength) input.maxLength = Math.max(f.maxLength, input.value.length);
          input.disabled = host.readOnly;
          input.addEventListener("input", () => {
            row[f.key] = input.value;
            push();
          });
          td.appendChild(input);
        }
        tr.appendChild(td);
      }
      const xtd = el("span", "ltk-cs-td ltk-cs-td-x");
      if (!host.readOnly && rows.length > minRows) {
        const x = el("button", "ltk-cs-chip-x", "×");
        x.type = "button";
        x.title = "Remove row";
        x.addEventListener("click", () => {
          rows.splice(i, 1);
          sync();
          push();
        });
        xtd.appendChild(x);
      }
      tr.appendChild(xtd);
      for (const f of long) {
        const td = el("span", "ltk-cs-td ltk-cs-td-long");
        const ta = el("textarea", "ltk-input ltk-cs-cell ltk-cs-cell-long") as HTMLTextAreaElement;
        ta.rows = 3;
        ta.value = row[f.key] ?? "";
        ta.placeholder = f.placeholder ?? f.label;
        ta.setAttribute("aria-label", f.label);
        ta.disabled = host.readOnly;
        ta.addEventListener("input", () => {
          row[f.key] = ta.value;
          push();
        });
        td.appendChild(ta);
        tr.appendChild(td);
      }
      table.appendChild(tr);
    });

    if (!host.readOnly) {
      const add = el("button", "ltk-cs-add", "＋ Add row");
      add.type = "button";
      add.addEventListener("click", () => {
        rows.push({});
        sync();
        const firstInput = table.querySelector<HTMLInputElement>(
          ".ltk-cs-tr:nth-last-child(2) input"
        );
        firstInput?.focus();
      });
      table.appendChild(add);
    }
  };
  sync();
  if (!spec.optionIds) return fieldWrap(spec, table, true);
  const both = el("div");
  both.append(table, notes);
  paintNotes();
  return fieldWrap(spec, both, true);
}

// ---- key → value pairs (object map) -------------------------------------------

function kvListEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const cur = get();
  const pairs: { k: string; v: string }[] = [];
  if (cur && typeof cur === "object" && !Array.isArray(cur)) {
    for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
      pairs.push({ k, v: asString(v) });
    }
  }

  const push = () => {
    const out: Record<string, string> = {};
    for (const p of pairs) {
      if (p.k.trim() !== "") out[p.k.trim()] = p.v;
    }
    set(Object.keys(out).length > 0 ? out : undefined);
    host.onChanged();
  };

  const table = el("div", "ltk-cs-table");
  const sync = () => {
    while (table.firstChild) table.removeChild(table.firstChild);
    pairs.forEach((pair, i) => {
      const tr = el("div", "ltk-cs-tr");
      const kIn = el("input", "ltk-input ltk-cs-cell ltk-cs-cell-key") as HTMLInputElement;
      kIn.type = "text";
      kIn.value = pair.k;
      kIn.placeholder = "Key";
      kIn.disabled = host.readOnly;
      kIn.addEventListener("input", () => {
        pair.k = kIn.value;
        push();
      });
      const vIn = el("input", "ltk-input ltk-cs-cell") as HTMLInputElement;
      vIn.type = "text";
      vIn.value = pair.v;
      vIn.placeholder = "Value";
      vIn.disabled = host.readOnly;
      vIn.addEventListener("input", () => {
        pair.v = vIn.value;
        push();
      });
      const kTd = el("span", "ltk-cs-td ltk-cs-td-key");
      kTd.appendChild(kIn);
      const vTd = el("span", "ltk-cs-td");
      vTd.appendChild(vIn);
      tr.append(kTd, vTd);
      const xtd = el("span", "ltk-cs-td ltk-cs-td-x");
      if (!host.readOnly) {
        const x = el("button", "ltk-cs-chip-x", "×");
        x.type = "button";
        x.title = "Remove";
        x.addEventListener("click", () => {
          pairs.splice(i, 1);
          sync();
          push();
        });
        xtd.appendChild(x);
      }
      tr.appendChild(xtd);
      table.appendChild(tr);
    });
    if (!host.readOnly) {
      const add = el("button", "ltk-cs-add", "＋ Add pair");
      add.type = "button";
      add.addEventListener("click", () => {
        pairs.push({ k: "", v: "" });
        sync();
        table.querySelector<HTMLInputElement>(".ltk-cs-tr:nth-last-child(2) input")?.focus();
      });
      table.appendChild(add);
    }
  };
  sync();
  return fieldWrap(spec, table, true);
}

// ---- raw JSON fallback ---------------------------------------------------------

function jsonEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const ta = el("textarea", "ltk-input ltk-textarea ltk-cs-json") as HTMLTextAreaElement;
  ta.rows = 5;
  const cur = get();
  ta.value = cur === undefined || cur === null ? "" : JSON.stringify(cur, null, 2);
  if (spec.placeholder) ta.placeholder = spec.placeholder;
  ta.disabled = host.readOnly;
  const err = el("div", "ltk-cs-jsonerr");
  err.style.display = "none";

  ta.addEventListener("input", () => {
    const t = ta.value.trim();
    if (t === "") {
      ta.classList.remove("ltk-cs-json-bad");
      err.style.display = "none";
      set(undefined);
      host.onChanged();
      return;
    }
    try {
      const parsed = JSON.parse(t) as unknown;
      ta.classList.remove("ltk-cs-json-bad");
      err.style.display = "none";
      set(parsed);
      host.onChanged();
    } catch (e) {
      ta.classList.add("ltk-cs-json-bad");
      err.textContent = "Not valid JSON yet — the last valid value is kept.";
      err.style.display = "block";
    }
  });

  const field = fieldWrap(spec, ta, true);
  field.appendChild(err);
  return field;
}

// ---- prompts (string | string[] | rich → JSON fallback) ------------------------

export function renderPromptsField(
  spec: FieldSpec,
  get: Get,
  set: Set,
  host: FieldHost
): HTMLElement {
  const cur = get();
  const simple =
    cur === undefined ||
    cur === null ||
    typeof cur === "string" ||
    (Array.isArray(cur) && cur.every((x) => typeof x === "string"));
  if (!simple) {
    // rich prompts ({field,hint} objects) — edit as JSON so nothing is lost
    return jsonEditor({ ...spec, kind: "json", help: (spec.help ?? "") + " (rich prompts — edited as JSON)" }, get, set, host);
  }
  const text =
    typeof cur === "string" ? cur : Array.isArray(cur) ? cur.join("\n") : "";
  const ta = el("textarea", "ltk-input ltk-textarea") as HTMLTextAreaElement;
  ta.rows = 3;
  ta.value = text;
  if (spec.placeholder) ta.placeholder = spec.placeholder;
  ta.disabled = host.readOnly;
  ta.addEventListener("input", () => {
    const lines = ta.value.split("\n").map((l) => l.trim()).filter((l) => l !== "");
    set(lines.length === 0 ? undefined : lines.length === 1 ? lines[0] : lines);
    host.onChanged();
  });
  return fieldWrap(spec, ta, true);
}

// ---- one place, one pillar ---------------------------------------------------------

/** A box that holds ONE of a known list. What is typed only searches:
 *  leaving the box puts back what is chosen. */
function pickOne(spec: FieldSpec, host: FieldHost, o: { none: string; shown: () => string; search: string; list: () => OrgChoice[] | null; clear: () => void; lost: () => string }): HTMLElement {
  const said = el("div", "ltk-cs-help");
  const paint = () => {
    ta.input.value = o.shown();
    const lost = o.lost();
    said.textContent = lost;
    said.style.display = lost === "" ? "none" : "";
  };
  const taken = (take: () => void) => {
    take();
    host.onChanged();
    paint();
  };
  const ta = buildTypeAhead({
    placeholder: o.none,
    label: spec.label,
    listOnFocus: true,
    keepText: true,
    noneWords: o.search,
    maxLocal: Infinity, // a known list, shown whole
    local: (ql) => {
      // the box opens on what is chosen: that is not a search
      const asked = ql === o.shown().toLowerCase() ? "" : ql;
      return [...(asked === "" ? [{ label: o.none, run: () => taken(o.clear) }] : []), ...orgOptions((o.list() ?? []).map((x) => ({ path: x.path, run: () => taken(x.run) })), asked)];
    },
  });
  ta.input.addEventListener("focus", () => ta.input.select());
  ta.input.addEventListener("blur", paint);
  ta.input.disabled = host.readOnly || o.list() === null;
  paint();
  const box = el("div");
  box.append(ta.el, said);
  return fieldWrap(spec, box);
}

function placeEditor(spec: FieldSpec, host: FieldHost): HTMLElement {
  const at = spec.at!;
  const c = host.config!;
  const held = () => ({ site: asString(c.get(at.site)), department: asString(c.get(at.department)), area: at.area ? asString(c.get(at.area)) : "" });
  const parts = (p: PlaceChoice) => [p.site, p.department, p.area].filter((x) => x !== "");
  const path = (p: PlaceChoice) => orgPath(parts(p));
  const put = (p: PlaceChoice) => {
    const or = (v: string) => (v === "" ? undefined : v);
    c.set(at.site, or(p.site));
    c.set(at.department, or(p.department));
    if (at.area) c.set(at.area, or(p.area));
    // the id of the place it was: the store finds the new one's
    c.set(spec.key, undefined);
  };
  const places = host.places?.filter((p) => p.area === "" || at.area !== undefined);
  return pickOne(spec, host, {
    none: "This board's own organisation",
    search: "No organisation matches.",
    shown: () => path(held()),
    list: () => places?.map((p) => ({ path: parts(p), run: () => put(p) })) ?? null,
    clear: () => put({ site: "", department: "", area: "" }),
    lost: () => {
      const h = held();
      // a card with a department alone is on its board's own site
      const known = path(h) === "" || !places || places.some((p) => (h.site === "" || p.site === h.site) && p.department === h.department && p.area === h.area);
      return known ? "" : "There is no such organisation now. Choose one.";
    },
  });
}

function pillarEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const c = host.config!;
  const idKey = spec.idKey!;
  const tops = host.rotation?.pillars.filter((p) => !p.sub);
  const chosen = () => {
    const id = asString(c.get(idKey));
    const name = asString(get());
    return tops?.find((p) => p.id === id) ?? tops?.find((p) => nameKey(p.name) === nameKey(name)) ?? null;
  };
  const put = (id: string | undefined, name: string | undefined) => {
    c.set(idKey, id);
    set(name);
  };
  return pickOne(spec, host, {
    none: "All pillars",
    search: "No pillar matches.",
    shown: () => chosen()?.name ?? asString(get()),
    list: () => tops?.map((p) => ({ path: [p.name], run: () => put(p.id, p.name) })) ?? null,
    clear: () => put(undefined, undefined),
    lost: () => (tops && asString(get()) !== "" && chosen() === null ? "There is no such pillar now. Choose one." : ""),
  });
}

// ---- rotation focus: topic → pillars (PrioritiesCard) ------------------------------

/** One row per rotation topic (plus "No topic / ad hoc"), each a chip list
 *  of chosen pillars with an "Add…" select. Stored as JSON
 *  {topic: [ids]}. Topics in the stored map that the current rotation no
 *  longer names are kept, flagged, and removable. */
function topicPillarsEditor(spec: FieldSpec, get: Get, set: Set, host: FieldHost): HTMLElement {
  const rot = host.rotation;
  if (!rot) {
    return jsonEditor({ ...spec, kind: "json", help: (spec.help ?? "") + " (the board's rotation was not available here — edited as JSON)" }, get, set, host);
  }
  // the focuses under today's topics, and those whose topic has gone
  // from the rotation (topicFocus.ts)
  let { now, lost } = focusOnTopics(parseTopicFocus(get()), rot.things);
  const ids0 = idsOf(TOPIC_PREFIX, rot.things);
  const at = (topic: string): TopicFocus => {
    let f = now.find((x) => nameKey(x.topic) === nameKey(topic));
    if (!f) {
      const i = rot.things.findIndex((t) => nameKey(t.name) === nameKey(topic));
      f = { topic, ...(i >= 0 ? { id: ids0[i] } : {}), pillars: [] };
      now.push(f);
    }
    return f;
  };
  const push = () => {
    const raw = serializeTopicFocus([...now, ...lost]);
    set(raw === "" ? undefined : raw);
    host.onChanged();
  };
  const nameOf = (id: string) => {
    const p = rot.pillars.find((x) => x.id === id);
    return p ? (p.sub ? `${p.parentName} › ${p.name}` : p.name) : `(retired ${id.slice(0, 6)})`;
  };
  const box = el("div", "ltk-cs-topics");
  const rows = [...rot.topics, { key: "", label: "No topic / ad hoc" }];
  const paint = () => {
    box.replaceChildren();
    if (rot.topics.length === 0) {
      box.appendChild(el("div", "ltk-cs-help", "This meeting has no rotation topics yet — set them in the meeting wizard (weekly: 1st–5th week; daily: by weekday). Until then only the \"No topic\" row applies."));
    }
    for (const r of rows) {
      const row = el("div", "ltk-cs-topic-row");
      const lab = el("div", "ltk-cs-topic-label", r.label);
      row.appendChild(lab);
      const chips = el("div", "ltk-cs-chips");
      const ids = at(r.key).pillars;
      for (const id of ids) {
        const chip = el("span", "ltk-cs-chip");
        chip.appendChild(el("span", undefined, nameOf(id)));
        if (!host.readOnly) {
          const x = el("button", "ltk-cs-chip-x", "×");
          x.type = "button";
          x.title = "Remove";
          x.addEventListener("click", () => {
            at(r.key).pillars = at(r.key).pillars.filter((v) => v !== id);
            paint();
            push();
          });
          chip.appendChild(x);
        }
        chips.appendChild(chip);
      }
      if (ids.length === 0) chips.appendChild(el("span", "ltk-cs-help", "All pillars"));
      if (!host.readOnly) {
        const sel = el("select", "ltk-input ltk-cs-topic-add") as HTMLSelectElement;
        const first = el("option", undefined, "Add pillar…") as HTMLOptionElement;
        first.value = "";
        sel.appendChild(first);
        const tops = rot.pillars.filter((p) => !p.sub);
        const grpTop = el("optgroup") as HTMLOptGroupElement;
        grpTop.label = "Pillars";
        for (const p of tops) {
          if (ids.includes(p.id)) continue;
          const o = el("option", undefined, p.name) as HTMLOptionElement;
          o.value = p.id;
          grpTop.appendChild(o);
        }
        if (grpTop.childElementCount > 0) sel.appendChild(grpTop);
        const grpSub = el("optgroup") as HTMLOptGroupElement;
        grpSub.label = "Sub-pillars";
        for (const p of rot.pillars.filter((x) => x.sub)) {
          if (ids.includes(p.id)) continue;
          const o = el("option", undefined, `${p.parentName} › ${p.name}`) as HTMLOptionElement;
          o.value = p.id;
          grpSub.appendChild(o);
        }
        if (grpSub.childElementCount > 0) sel.appendChild(grpSub);
        sel.addEventListener("change", () => {
          if (sel.value === "") return;
          at(r.key).pillars = [...at(r.key).pillars, sel.value];
          paint();
          push();
        });
        chips.appendChild(sel);
      }
      row.appendChild(chips);
      box.appendChild(row);
    }
    const gone = (f: TopicFocus) => (lost = lost.filter((x) => x !== f));
    const list = lostWordsList(
      lost.map((f) => ({
        says: `\u201C${f.topic}\u201D is no longer a topic. The card showed ${f.pillars.map((id) => rot.pillars.find((p) => p.id === id)?.name ?? nameOf(id)).join(", ")}.`,
        choices: [
          ...rot.things.map((t) => ({
            label: t.name,
            run: () => {
              at(t.name).pillars = [...new Set([...at(t.name).pillars, ...f.pillars])];
              gone(f);
              paint();
              push();
            },
          })),
          {
            label: "Forget it",
            run: () => {
              gone(f);
              paint();
              push();
            },
          },
        ],
      })),
      host.readOnly ? null : rot.menu
    );
    if (list) box.appendChild(list);
  };
  paint();
  return fieldWrap(spec, box, true);
}

// ---- dispatcher -----------------------------------------------------------------

export function renderField(
  spec: FieldSpec,
  get: Get,
  set: Set,
  host: FieldHost
): HTMLElement {
  switch (spec.kind) {
    case "multiline":
      return multilineEditor(spec, get, set, host);
    case "number":
      return numberEditor(spec, get, set, host);
    case "enum":
      return enumEditor(spec, get, set, host);
    case "boolean":
      return booleanEditor(spec, get, set, host);
    case "csvChips":
      return chipsEditor(spec, get, set, host);
    case "color":
      return colorEditor(spec, get, set, host);
    case "titleColor":
      return titleColorEditor(spec, get, set, host);
    case "colorList":
      return colorListEditor(spec, get, set, host);
    case "objectList":
      return objectListEditor(spec, get, set, host);
    case "kvList":
      return kvListEditor(spec, get, set, host);
    case "captureColumns":
      return captureColumnsEditor(spec, get, set, host);
    case "captureRows":
      return captureRowsEditor(spec, get, set, host);
    case "canvasFields":
      return canvasFieldsEditor(spec, get, set, host);
    case "place":
      return placeEditor(spec, host);
    case "pillar":
      return pillarEditor(spec, get, set, host);
    case "topicPillars":
      return topicPillarsEditor(spec, get, set, host);
    case "json":
      return jsonEditor(spec, get, set, host);
    case "text":
    case "date":
    case "time":
    default:
      return textEditor(spec, get, set, host);
  }
}
