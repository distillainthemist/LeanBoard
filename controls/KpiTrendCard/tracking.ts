// A standalone KPI card's TRACKING (backlog programme tranche 7, E15,
// 2026-11-27): value against target (the default), good / bad, or a
// status picklist. A card linked to a value driver takes its tracking
// from the driver; this is for the card that stands alone. Pure, and
// free of the improvement chunk — the board path mounts the card.

import { identityOf } from "../../shared/schema/namedIds";

export type OptionState = "green" | "amber" | "red";

export interface TrackingOptionDef {
  label: string;
  state: OptionState;
  /** Its identity and earlier words (shared/schema/optionReadings.ts). */
  id?: string;
  was?: string[];
}

/** Same shape as a value driver's tracking, so the values grid takes
 *  either. */
export interface CardTracking {
  kind: "goodbad" | "picklist";
  options: TrackingOptionDef[];
}

export const GOOD_BAD: TrackingOptionDef[] = [
  { label: "Good", state: "green" },
  { label: "Bad", state: "red" },
];

/** What a new picklist starts with — and what a card with no options
 *  stored draws. Complete joined on 2026-12-08 (report 5): it counts as
 *  on track. The card has no stale mark, so nothing "ends" here. */
export const DEFAULT_OPTIONS: TrackingOptionDef[] = [
  { label: "On track", state: "green" },
  { label: "At risk", state: "amber" },
  { label: "Off track", state: "red" },
  { label: "Complete", state: "green" },
];

const STATES: OptionState[] = ["green", "amber", "red"];

/** The card's own tracking from its settings; null = a number card.
 *  A picklist with no usable option falls back to the defaults, and two
 *  options of one name are one. An option that counts as NOTHING yet (a
 *  new row whose "Counts as" is still blank) is not offered: card
 *  settings save as they are typed and cannot refuse, so the card
 *  leaves it out until it has a meaning (report 5, 2026-12-08). */
export function parseCardTracking(kindRaw: unknown, optionsRaw: unknown): CardTracking | null {
  if (kindRaw === "goodbad") return { kind: "goodbad", options: GOOD_BAD.map((o) => ({ ...o })) };
  if (kindRaw !== "picklist") return null;
  const seen = new Set<string>();
  const options: TrackingOptionDef[] = [];
  for (const r of Array.isArray(optionsRaw) ? optionsRaw : []) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const label = typeof o.label === "string" ? o.label.trim() : "";
    if (label === "" || seen.has(label.toLowerCase())) continue;
    // "" = no meaning chosen yet: left out. Anything else unknown reads
    // as on track, as it always has.
    const meant = typeof o.state === "string" ? o.state.trim() : "";
    if (meant === "") continue;
    seen.add(label.toLowerCase());
    options.push({ label, state: STATES.includes(meant as OptionState) ? (meant as OptionState) : "green", ...identityOf(o) });
  }
  return { kind: "picklist", options: options.length > 0 ? options : DEFAULT_OPTIONS.map((o) => ({ ...o })) };
}

/** Which option a stored reading is: by its label, and for good / bad
 *  also "1" and "0" (the initiative form's way). -1 = none of them — a
 *  number left from when the card took numbers, or an option since
 *  removed. */
export function optionIndexOf(t: CardTracking, raw: string): number {
  const v = raw.trim().toLowerCase();
  if (v === "") return -1;
  if (t.kind === "goodbad") {
    if (v === "1" || v === "good") return 0;
    if (v === "0" || v === "bad") return 1;
    return -1;
  }
  return t.options.findIndex((o) => o.label.toLowerCase() === v);
}

export interface StatePoint {
  /** A shift reading's shift ("D" / "N"); absent for a whole day. */
  shift?: string;
  id: string;
  date: string;
  /** The option's place in the list — what the state trend plots. */
  value: number;
  label: string;
}

/** The card's readings as state points, date order. A reading that is
 *  none of the options is LEFT OUT, not drawn as the first option: a
 *  card switched from numbers keeps its numbers stored and shows only
 *  its states (`hidden` counts what was left out). */
export function statePointsFromCells(cells: { key: string; date: string; value: string; shift?: string }[], t: CardTracking, isActual: (key: string) => boolean): { points: StatePoint[]; hidden: number } {
  const points: StatePoint[] = [];
  let hidden = 0;
  for (const c of cells) {
    if (!isActual(c.key) || c.value === "") continue;
    const idx = optionIndexOf(t, c.value);
    if (idx < 0) {
      hidden++;
      continue;
    }
    points.push({ id: c.key, date: c.date, value: idx, label: t.options[idx].label, ...(c.shift && c.shift !== "-" ? { shift: c.shift } : {}) });
  }
  points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { points, hidden };
}

/** The write set after the CARD changed its state points: only removals.
 *  States are entered in the values grid; the card itself never writes
 *  one, and must never write a point's plotted number (an option's place
 *  in the list) over the reading's label. */
export function removedStatePoints(prev: { id: string; date: string }[], next: { id: string }[]): { key: string; date: string; shift: string; value: string }[] {
  const kept = new Set(next.map((p) => p.id));
  return prev.filter((p) => p.id !== "" && !kept.has(p.id)).map((p) => ({ key: p.id, date: p.date, shift: "-", value: "" }));
}

/** How many characters of an option fit one line of the state chart's
 *  axis (10 px type in the 88 px left of the plot). */
export const AXIS_LINE_CHARS = 16;

/** An option's label for the state chart's axis: one line when it
 *  fits, else two, broken between words; what still does not fit is cut
 *  with "…" (issue review 2026-12-21, issue 5: the axis cut every label
 *  at 13 characters, so "Not Yet Commenced" read "Not Yet Comme…").
 *  `lines`: how many the row has room for. Pure. */
export function axisLabelLines(label: string, lines: 1 | 2 = 2, max = AXIS_LINE_CHARS): string[] {
  const text = label.trim().replace(/\s+/g, " ");
  const cut = (s: string): string => (s.length > max ? s.slice(0, max - 1) + "…" : s);
  if (text.length <= max || lines === 1) return [cut(text)];
  const words = text.split(" ");
  let first = "";
  let k = 0;
  while (k < words.length && (first === "" ? words[k].length : first.length + 1 + words[k].length) <= max) {
    first = first === "" ? words[k] : `${first} ${words[k]}`;
    k++;
  }
  // a first word too long for a line: break inside it
  if (first === "") return [text.slice(0, max), cut(text.slice(max))];
  return [first, cut(words.slice(k).join(" "))];
}
