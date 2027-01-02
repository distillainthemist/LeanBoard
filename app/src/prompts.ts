// App-styled modal prompts shared across screens (Settings, wizard).
// Both replace native dialogs: window.prompt/confirm popups carry the
// browser's "An embedded page says…" chrome inside the Power Apps host.

import { el } from "../../shared/ui/dom";

/** Save / Discard / Cancel prompt for leaving with unsaved edits. */
// Every prompt here is the TOPMOST layer (`.app-modal-top`): a
// confirmation is asked from inside other layers — the card picker, the
// studio, a form's own modal — and must never open behind the one that
// asked (2026-09-29: the picker sat above the plain modal layer).
export function promptUnsaved(): Promise<"save" | "discard" | "cancel"> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.append(
      el("div", "app-modal-title", "Unsaved changes"),
      el(
        "div",
        "app-modal-note",
        "You've made changes here that haven't been saved. Save them before leaving, or discard them?"
      )
    );
    const footer = el("div", "app-modal-footer");
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    const discard = el("button", "app-btn app-btn-danger", "Discard") as HTMLButtonElement;
    const save = el("button", "app-btn app-btn-primary", "Save changes") as HTMLButtonElement;
    footer.append(cancel, discard, save);
    box.appendChild(footer);
    const done = (r: "save" | "discard" | "cancel") => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(r);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done("cancel");
      }
    };
    cancel.addEventListener("click", () => done("cancel"));
    discard.addEventListener("click", () => done("discard"));
    save.addEventListener("click", () => done("save"));
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
  });
}

/**
 * Single-input dialog (replaces window.prompt). Resolves the entered
 * string, or null on cancel/Escape. Enter confirms.
 */
export function promptText(opts: {
  title: string;
  note?: string;
  initial?: string;
  placeholder?: string;
  confirmLabel?: string;
  /** A few lines rather than one (a reason, a comment for the log). */
  multiline?: boolean;
  /** Refuse an empty answer, saying what is needed. */
  required?: string;
  /** The confirm button is a destructive step. */
  danger?: boolean;
}): Promise<string | null> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", opts.title));
    if (opts.note) box.appendChild(el("div", "app-modal-note", opts.note));
    const input = (opts.multiline ? el("textarea", "app-input") : el("input", "app-input")) as HTMLInputElement | HTMLTextAreaElement;
    if (input instanceof HTMLTextAreaElement) input.rows = 3;
    input.value = opts.initial ?? "";
    if (opts.placeholder) input.placeholder = opts.placeholder;
    box.appendChild(input);
    const err = el("div", "app-cp-err", "");
    box.appendChild(err);
    const footer = el("div", "app-modal-footer");
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    cancel.type = "button";
    const ok = el(
      "button",
      "app-btn " + (opts.danger ? "app-btn-danger" : "app-btn-primary"),
      opts.confirmLabel ?? "Save"
    ) as HTMLButtonElement;
    ok.type = "button";
    footer.append(cancel, ok);
    box.appendChild(footer);
    const done = (v: string | null) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const submit = () => {
      if (opts.required !== undefined && input.value.trim() === "") {
        err.textContent = opts.required;
        input.focus();
        return;
      }
      done(input.value);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(null);
      } else if (e.key === "Enter" && document.activeElement === input && !(input instanceof HTMLTextAreaElement)) {
        // Enter saves a one-line answer; in a text area it is a new line
        // …and is spent on it: the popup that opens next has its button in
        // focus, and the same press answered it before it was read
        e.preventDefault();
        e.stopPropagation();
        submit();
      }
    };
    input.addEventListener("input", () => {
      err.textContent = "";
    });
    cancel.addEventListener("click", () => done(null));
    ok.addEventListener("click", submit);
    // typed text is never lost to a click outside (Ben, 2026-10-07)
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    input.focus();
    input.select();
  });
}

/** A yes/no confirmation — centred modal, Esc/click-out = no. */
/** The confirmation every settings delete that WRITES AT ONCE asks
 *  (Ben, 2026-10-08: a standard role went with one click). Draft lists
 *  that save from the bar keep their plain × — Discard is their undo. */
export function confirmRemoval(what: string, note = "This removes it straight away."): Promise<boolean> {
  return promptConfirm({ title: `Remove ${what}?`, note, confirmLabel: "Remove", danger: true });
}

/** A job that takes a while, said while it runs (2026-11-25): a note
 *  with no buttons — it cannot be dismissed, the job closes it. `set`
 *  changes the line under the title ("120 of 900"). */
export function progressNote(title: string, line = ""): { set: (text: string) => void; close: () => void } {
  const overlay = el("div", "app-modal-overlay app-modal-top");
  const box = el("div", "app-modal");
  box.setAttribute("role", "status");
  box.appendChild(el("div", "app-modal-title", title));
  const note = el("div", "app-modal-note", line);
  box.appendChild(note);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  return {
    set: (text) => {
      note.textContent = text;
    },
    close: () => overlay.remove(),
  };
}

/** One of several ways forward, or none (Cancel / Escape → null). For a
 *  change that can be made two ways — "from this year" or "everywhere" —
 *  where neither is the safe default, so neither is the Escape answer. */
export function promptChoice<K extends string>(opts: { title: string; note?: string; choices: { key: K; label: string; primary?: boolean }[] }): Promise<K | null> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", opts.title));
    if (opts.note) box.appendChild(el("div", "app-modal-note", opts.note));
    const footer = el("div", "app-modal-footer");
    const done = (v: K | null) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(null);
      }
    };
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    cancel.type = "button";
    cancel.addEventListener("click", () => done(null));
    footer.appendChild(cancel);
    let first: HTMLButtonElement | null = null;
    for (const c of opts.choices) {
      const b = el("button", "app-btn" + (c.primary ? " app-btn-primary" : ""), c.label) as HTMLButtonElement;
      b.type = "button";
      b.addEventListener("click", () => done(c.key));
      footer.appendChild(b);
      if (c.primary || first === null) first = b;
    }
    box.appendChild(footer);
    // a form: a click outside does not answer it
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    first?.focus();
  });
}

export function promptConfirm(opts: {
  title: string;
  note?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** A notice with one button: nothing to decide, only to read. */
  hideCancel?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", opts.title));
    if (opts.note) box.appendChild(el("div", "app-modal-note", opts.note));
    const footer = el("div", "app-modal-footer");
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    cancel.type = "button";
    const ok = el("button", "app-btn " + (opts.danger ? "app-btn-danger" : "app-btn-primary"), opts.confirmLabel ?? "OK") as HTMLButtonElement;
    ok.type = "button";
    if (opts.hideCancel === true) footer.append(ok);
    else footer.append(cancel, ok);
    box.appendChild(footer);
    const done = (v: boolean) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(false);
      }
    };
    cancel.addEventListener("click", () => done(false));
    ok.addEventListener("click", () => done(true));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) done(false);
    });
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    ok.focus();
  });
}

/** Words too long to keep stand in their box unsaved, and say so there
 *  (`.ltk-cv-toolong`). Whatever takes the card away asks here first
 *  (2027-01-02). True: none, or the person lets them go. */
export async function mayLeaveLongWords(card: ParentNode): Promise<boolean> {
  const note = card.querySelector(".ltk-cv-toolong");
  if (!note) return true;
  return promptConfirm({ title: "These words are not saved", note: `${(note.textContent ?? "").replace(/^Not saved: this/, "The text")} If you leave now, what you changed in it is lost.`, confirmLabel: "Leave without them", danger: true });
}

// ---- work that was not saved (2026-12-25) ------------------------------------
// A refused or failed save used to leave a line in the browser's console
// and nothing on the screen: a card said "saved" and the work was gone.
// Every save a person makes by editing goes through `guardSave`. What
// failed is named in ONE bar at the foot of the window, which stays until
// it is saved or put away, and "Try again" saves all of it. It is here
// and not in a module of its own because a new chunk's name costs the
// shell room it does not have.

const unsaved = new Map<string, { what: string; retry: () => Promise<unknown>; why?: string }>();
/** Saves that have had no answer for a while. With the connection gone the
 *  player can hold one for a minute before it gives up, and until then
 *  nothing was said: the window could be closed on it (2027-01-01). */
const waiting = new Map<Promise<unknown>, string>();
const WAITING_MS = 10_000;
let unsavedBar: HTMLElement | null = null;

const reasonOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** "Winning conditions", "Winning conditions and Actions", "A, B and 2 more". */
export function unsavedWords(what: string[]): string {
  const names = [...new Set(what)];
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

function paintUnsaved(): void {
  unsavedBar?.remove();
  unsavedBar = null;
  if (unsaved.size === 0) {
    if (waiting.size === 0) return;
    const line = el("div", "app-notsaved app-notsaved-waiting");
    line.setAttribute("role", "status");
    line.appendChild(el("span", "app-notsaved-words", `Still saving ${unsavedWords([...waiting.values()])}. Keep this window open until this line goes.`));
    document.body.appendChild(line);
    unsavedBar = line;
    return;
  }
  const bar = el("div", "app-notsaved");
  bar.setAttribute("role", "alert");
  const again = el("button", "app-btn app-btn-primary", "Try again") as HTMLButtonElement;
  again.type = "button";
  const away = el("button", "app-link", "Dismiss") as HTMLButtonElement;
  away.type = "button";
  const all = [...unsaved.values()];
  const why = all.length === 1 ? (all[0].why ?? "").trim() : "";
  bar.append(el("span", "app-notsaved-words", `Not saved: ${unsavedWords(all.map((u) => u.what))}${why !== "" ? `. ${why}${/[.!?]$/.test(why) ? "" : "."}` : ""}`), again, away);
  again.addEventListener("click", () => {
    again.disabled = true;
    again.textContent = "Saving…";
    void Promise.allSettled(
      [...unsaved.entries()].map(async ([key, u]) => {
        await u.retry().catch((e: unknown) => {
          if (u.why !== undefined) u.why = reasonOf(e);
          throw e;
        });
        if (unsaved.get(key) === u) unsaved.delete(key);
      })
    ).then(paintUnsaved);
  });
  away.addEventListener("click", () => {
    unsaved.clear();
    paintUnsaved();
  });
  document.body.appendChild(bar);
  unsavedBar = bar;
}

/** Watch a save. `key` names the thing saved, so a later save of it
 *  clears the bar; `retry` saves it as it stands THEN, never the old
 *  copy. `sayWhy`: the bar gives the reason too, for a setting a person
 *  can do something about. Resolves true when it was saved. */
export function guardSave(key: string, what: string, save: Promise<unknown>, retry: () => Promise<unknown>, sayWhy = false): Promise<boolean> {
  const slow = setTimeout(() => {
    waiting.set(save, what);
    paintUnsaved();
  }, WAITING_MS);
  const answered = (): boolean => (clearTimeout(slow), waiting.delete(save));
  return save.then(
    () => {
      const was = answered();
      if (unsaved.delete(key) || was) paintUnsaved();
      return true;
    },
    (err: unknown) => {
      answered();
      console.warn(`not saved: ${what}`, err);
      unsaved.set(key, { what, retry, ...(sayWhy ? { why: reasonOf(err) } : {}) });
      paintUnsaved();
      return false;
    }
  );
}
