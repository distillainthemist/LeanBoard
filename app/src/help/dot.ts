// Help callouts: THE DOT (docs/help-callouts-plan-2026-12-17.md, stage 4)
// — on Help in the top bar, and on a popup's "?", on every screen where
// this person has not opened help yet, and again when a screen gains a
// callout.
//
// Apart from help.ts on purpose: help.ts is in the SHELL, which sits at
// its size ceiling, and none of this is needed to open help. This file
// is carried by the tabs that have help and by the home screen, and it
// paints the dot onto the buttons from outside. Like help.ts it imports
// NOTHING (import gate, rule D).
//
//   helpShapes(json)     a tab tells the dot the shapes of its screens
//   helpSeen(record)     the home screen hands over what this person
//                        has opened, from the preferences it already
//                        reads at start — THE DOT NEVER CAUSES A READ
//   helpOpened(surface)  the engine: help was opened here

/** A surface's shape now: "hash:count" (tools/help-parse.mjs helpShape). */
const shapes: Record<string, string> = {};
/** What this person had seen: surface → the shape it had. null: not known yet. */
let seen: Record<string, string> | null = null;

/** "": nothing new. "first": never opened. "more": it has gained a
 *  callout — the set changed and did not shrink. Pure, for the tests. */
export function helpFresh(was: string | undefined, now: string | undefined): "" | "first" | "more" {
  if (!now) return "";
  if (!was) return "first";
  const [h, n] = was.split(":");
  const [h2, n2] = now.split(":");
  return h !== h2 && Number(n2) >= Number(n) ? "more" : "";
}

function dot(b: HTMLElement, surface: string): void {
  const f = seen === null ? "" : helpFresh(seen[surface], shapes[surface]);
  // the button's own tip, kept the first time the dot touches it
  if (b.dataset.tip === undefined) b.dataset.tip = b.title;
  b.classList.toggle("app-help-new", f !== "");
  b.title = f === "first" ? "You have not opened help on this screen yet" : f === "more" ? "This screen has new help" : b.dataset.tip;
}

/** Look at every help button on show and dot the ones that need it. */
function paint(): void {
  if (typeof document === "undefined") return;
  const bar = document.querySelector<HTMLElement>(".app-link-help");
  if (bar !== null) {
    // the screen on show that has callouts, as help.ts finds it: a board's
    // outer element measures nothing itself, its children do
    const wide = (n: Element): boolean => n.getBoundingClientRect().width > 0;
    const roots = Array.from(document.querySelectorAll<HTMLElement>("[data-help-surface]")).filter((n) => wide(n) || Array.from(n.children).some(wide));
    dot(bar, roots[roots.length - 1]?.getAttribute("data-help-surface") ?? "");
  }
  for (const b of Array.from(document.querySelectorAll<HTMLElement>("[data-help-for]"))) dot(b, b.getAttribute("data-help-for") ?? "");
}
const soon = (): void => void setTimeout(paint, 0);
if (typeof document !== "undefined") {
  // help.ts says when a screen gains or loses its callouts and when a
  // popup's "?" appears; a change of page moves the top bar's screen
  document.addEventListener("ltk-help-surface", soon);
  window.addEventListener("hashchange", soon);
}

/** A tab tells the dot the shapes of its surfaces (help/shapes/*.generated.json). */
export function helpShapes(m: Record<string, string>): void {
  Object.assign(shapes, m);
  soon();
}

/** The home screen hands over what this person has opened (their saved
 *  preferences, already read at start). */
export function helpSeen(m: Record<string, string>): void {
  seen = m;
  paint();
}

/** Whether this person's record has been handed over. */
export const helpKnown = (): boolean => seen !== null;

/** Help was opened on a surface. Returns the mark to SAVE for this
 *  person, or "" when their record already has it. `known`: what the
 *  record says, where the engine had to read it (no home screen yet). */
export function helpOpened(surface: string, known?: Record<string, string>): string {
  if (known) seen = { ...known, ...(seen ?? {}) };
  const now = shapes[surface];
  if (!now) {
    if (known) paint();
    return "";
  }
  if (seen === null) return now;
  const changed = seen[surface] !== now;
  seen[surface] = now;
  if (changed || known) paint();
  return changed ? now : "";
}

const seenOf = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, m] of Object.entries(v)) if (typeof m === "string" && m !== "") out[k] = m;
  return out;
};
const jsonOf = (raw: string): unknown => {
  try {
    return JSON.parse(raw || "{}") as unknown;
  } catch {
    return {};
  }
};

/** A person's record of the screens they have opened help on, as it is
 *  kept: surface → the shape it had. It has a column of its own
 *  (`ben_helpseen`, stage 3); builds on dev before 2026-12-18 kept it as
 *  `help.seen` inside the shared preferences, and what is there is still
 *  read (the column wins). Anything malformed reads as nothing. */
export function seenRecord(prefsRaw: string, columnRaw: string): Record<string, string> {
  const old = jsonOf(prefsRaw) as { help?: { seen?: unknown } } | null;
  return { ...seenOf(old?.help?.seen), ...seenOf(jsonOf(columnRaw)) };
}
