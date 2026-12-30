// The toolkit's one modal dialog — every add/edit interaction in every
// control goes through this, so dialogs look and behave identically
// everywhere (Flat 2.0, keyboard + touch). Dialogs are truly MODAL
// (Ben, 2026-08-08): they take focus and close ONLY via their buttons —
// a stray click on the underlay or an Escape must never throw away a
// half-filled form. Escape is swallowed rather than ignored, so an
// overlay UNDER the dialog (the document viewer) cannot close instead.

import { el, ESCAPE_RELAY } from "./dom";
import { markDialog, trapFocus } from "./focusTrap";

export interface DialogButton {
  label: string;
  kind: "primary" | "secondary" | "danger";
  onClick: () => void; // call close() yourself if the dialog should shut
}

export interface DialogHandle {
  root: HTMLElement;
  body: HTMLElement;
  close: () => void;
  /** Take this dialog off the screen while another stands in its place.
   *  The function it returns puts it back AS IT WAS: what was typed in it,
   *  where it was scrolled (Ben, 2026-12-29: an action opened from a
   *  card's list goes back to the list). `onClose` is not called. */
  setAside: () => () => void;
}

export interface DialogOptions {
  host: HTMLElement; // positioned container the overlay fills
  title: string;
  buttons: DialogButton[];
  onClose?: () => void;
  /** Widest the dialog may grow, px. Default 420 — raise it for content
   *  that is a table or a report rather than a form. */
  maxWidth?: number;
  /** The popup's own help: `helpPopup("…")` (shared/ui/helpName.ts). Its
   *  "?" ends the title row. A popup that asks ONE thing has none. */
  help?: (root: HTMLElement) => HTMLElement | null;
}

/** How to take an overlay's listeners off, for one that is replaced: its
 *  key listener stayed behind and swallowed every Escape from then on. */
const retire = new WeakMap<Element, () => void>();

export function openDialog(opts: DialogOptions): DialogHandle {
  // one dialog at a time per control — a second open replaces the first
  for (const existing of Array.from(
    opts.host.querySelectorAll(".ltk-dialog-overlay")
  )) {
    retire.get(existing)?.();
    existing.remove();
  }
  const overlay = el("div", "ltk-dialog-overlay");
  const box = el("div", "ltk-dialog");
  if (opts.maxWidth !== undefined) {
    box.style.width = `min(${opts.maxWidth}px, calc(100% - 32px))`;
  }
  const heading = el("div", "ltk-dialog-title", opts.title);
  const body = el("div", "ltk-dialog-body");
  const footer = el("div", "ltk-dialog-footer");

  let untrap: () => void = () => {};
  const silence = () => {
    untrap();
    document.removeEventListener("keydown", onKey, true);
  };
  retire.set(overlay, silence);
  const close = () => {
    silence();
    overlay.remove();
    if (opts.onClose) opts.onClose();
  };
  const setAside = () => {
    const at = body.scrollTop;
    const had = document.activeElement;
    silence();
    overlay.remove();
    return () => {
      if (overlay.isConnected) return;
      opts.host.appendChild(overlay);
      document.addEventListener("keydown", onKey, true);
      untrap = trapFocus(overlay);
      body.scrollTop = at;
      if (had instanceof HTMLElement && overlay.contains(had)) had.focus({ preventScroll: true });
      else footer.querySelector<HTMLElement>("button:not([disabled])")?.focus({ preventScroll: true });
    };
  };
  // Escape is SWALLOWED, not honoured: closing is the buttons' job, and
  // letting the key through would close whatever overlay sits beneath
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    // …but the field it was typed in still hears it (a type-ahead closes
    // its list): relayed, since the key itself stops here
    (e.target as EventTarget | null)?.dispatchEvent(new CustomEvent(ESCAPE_RELAY));
    e.stopPropagation();
  };

  for (const b of opts.buttons) {
    const btn = el("button", `ltk-btn ltk-btn-${b.kind}`, b.label);
    btn.type = "button";
    btn.addEventListener("click", b.onClick);
    footer.appendChild(btn);
  }

  // a click on the underlay does nothing — dialogs close only via their
  // buttons (a stray click must never discard a half-filled form)
  document.addEventListener("keydown", onKey, true);

  const help = opts.help?.(box) ?? null;
  if (help !== null) {
    const row = el("div", "ltk-dialog-helprow");
    row.append(heading, help);
    box.append(row, body, footer);
  } else box.append(heading, body, footer);
  overlay.appendChild(box);
  opts.host.appendChild(overlay);
  markDialog(box, opts.title);
  untrap = trapFocus(overlay);
  // initial focus lands INSIDE the dialog — deferred, because callers
  // append their inputs (and often focus one) after openDialog returns
  window.setTimeout(() => {
    if (!overlay.isConnected) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && overlay.contains(active)) return;
    const target =
      body.querySelector<HTMLElement>("input:not([disabled]), textarea:not([disabled]), select:not([disabled])") ??
      footer.querySelector<HTMLElement>("button:not([disabled])");
    target?.focus();
  }, 0);
  return { root: overlay, body, close, setAside };
}

// ---- field builders -------------------------------------------------------

export function fieldRow(label: string, control: HTMLElement): HTMLElement {
  const row = el("div", "ltk-field");
  row.appendChild(el("label", "ltk-field-label", label));
  row.appendChild(control);
  return row;
}

export function textArea(
  value: string,
  opts: { placeholder?: string; maxLength?: number; rows?: number } = {}
): HTMLTextAreaElement {
  const ta = el("textarea", "ltk-input ltk-textarea");
  ta.value = value;
  ta.rows = opts.rows ?? 3;
  if (opts.placeholder) ta.placeholder = opts.placeholder;
  if (opts.maxLength) ta.maxLength = opts.maxLength;
  return ta;
}

export function textInput(
  value: string,
  opts: { placeholder?: string; type?: string } = {}
): HTMLInputElement {
  const input = el("input", "ltk-input");
  input.type = opts.type ?? "text";
  input.value = value;
  if (opts.placeholder) input.placeholder = opts.placeholder;
  return input;
}

export function selectInput(
  value: string,
  options: { value: string; label: string }[]
): HTMLSelectElement {
  const sel = el("select", "ltk-input ltk-select");
  for (const o of options) {
    const opt = el("option", undefined, o.label);
    opt.value = o.value;
    if (o.value === value) opt.selected = true;
    sel.appendChild(opt);
  }
  return sel;
}

/** Uppercase section divider inside a dialog body ("Actions", "Who"…). */
export function sectionLabel(text: string): HTMLElement {
  return el("div", "ltk-section", text);
}

/** A bordered checkbox chip; highlights while ticked. */
export function checkItem(label: string): {
  wrap: HTMLLabelElement;
  box: HTMLInputElement;
} {
  const wrap = el("label", "ltk-check");
  const box = el("input");
  box.type = "checkbox";
  box.addEventListener("change", () => {
    wrap.classList.toggle("ltk-check-on", box.checked);
  });
  wrap.append(box, document.createTextNode(label));
  return { wrap, box };
}

/** Grid container for checkItem chips. */
export function checklist(): HTMLElement {
  return el("div", "ltk-checklist");
}

/** Character counter that live-tracks a textarea (the Fishbone `x/100`). */
export function charCounter(ta: HTMLTextAreaElement, max: number): HTMLElement {
  const counter = el("div", "ltk-char-counter", `${ta.value.length}/${max}`);
  ta.addEventListener("input", () => {
    counter.textContent = `${ta.value.length}/${max}`;
  });
  return counter;
}
