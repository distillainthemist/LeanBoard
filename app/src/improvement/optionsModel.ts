// A picklist's options as they are EDITED (report 5, issue review
// 2026-12-08): what each option counts as is chosen, never assumed, and
// an option may end the metric. Pure — the editor (optionsEditor.ts)
// draws it, the forms ask it whether they may save.

export type OptionMeaning = "green" | "amber" | "red";

/** An option in the editor. `state` "" = no meaning chosen yet: the
 *  option cannot be saved like that. */
export interface EditOption {
  label: string;
  state: OptionMeaning | "";
  /** While the latest reading is this option the metric is finished:
   *  no stale mark asks for another reading. */
  ends?: boolean;
}

/** A saved option: named, and it counts as something. */
export interface SavedOption {
  label: string;
  state: OptionMeaning;
  ends?: boolean;
}

/** What an option can count as, in the order the select offers them. */
export const MEANINGS: [OptionMeaning, string][] = [
  ["green", "On track"],
  ["amber", "At risk"],
  ["red", "Issue"],
];

/** A new or edited label stops here. A longer label saved earlier is
 *  kept as it is. 24 from the 2026-12-08 round (report 3: a long label
 *  was cut at both ends), raised to 32 by Ben on 2026-12-21 (issue 5,
 *  over the recommendation to keep 24): the tile's chip takes a third
 *  line for it and the chart's axis two (`axisLabelLines`). */
export const OPTION_LABEL_MAX = 32;

/** What a new picklist starts with. */
export function starterOptions(): EditOption[] {
  return [
    { label: "On track", state: "green" },
    { label: "At risk", state: "amber" },
    { label: "Off track", state: "red" },
    { label: "Complete", state: "green", ends: true },
  ];
}

/** The rows that are named and count as nothing yet — the form may not
 *  save while there is one. A row with no name is dropped on save, so
 *  it holds nothing up. */
export function optionsUnset(options: EditOption[]): number[] {
  const out: number[] = [];
  options.forEach((o, i) => {
    if (o.label.trim() !== "" && o.state === "") out.push(i);
  });
  return out;
}

/** The options as stored: named ones, trimmed, the tick only when set. */
export function savedOptions(options: EditOption[]): SavedOption[] {
  const out: SavedOption[] = [];
  for (const o of options) {
    const label = o.label.trim();
    if (label === "" || o.state === "") continue;
    out.push({ label, state: o.state, ...(o.ends === true ? { ends: true } : {}) });
  }
  return out;
}

/** How long THIS row's label may be: the limit, or the length it was
 *  saved at when that is longer (it is kept, and may not grow). */
export function labelCap(savedLabel: string): number {
  return Math.max(OPTION_LABEL_MAX, savedLabel.length);
}
