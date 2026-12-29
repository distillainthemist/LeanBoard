// A picklist's options as they are EDITED (report 5, issue review
// 2026-12-08): what each option counts as is chosen, never assumed, and
// an option may end the metric. Pure — the editor (optionsEditor.ts)
// draws it, the forms ask it whether they may save.

import { lostWords, optionIds, optionsWithIdentity, ReadingCell, readingsPerOption } from "../../../shared/schema/optionReadings";

export type OptionMeaning = "green" | "amber" | "red";

/** An option in the editor. `state` "" = no meaning chosen yet: the
 *  option cannot be saved like that. */
export interface EditOption {
  label: string;
  state: OptionMeaning | "";
  /** While the latest reading is this option the metric is finished:
   *  no stale mark asks for another reading. */
  ends?: boolean;
  /** Which option it is, whatever it is called now; none = it is new.
   *  And what it was called before (shared/schema/optionReadings.ts). */
  id?: string;
  was?: string[];
}

/** A saved option: named, and it counts as something. */
export interface SavedOption {
  label: string;
  state: OptionMeaning;
  ends?: boolean;
  id?: string;
  was?: string[];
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
    out.push({ label, state: o.state, ...(o.ends === true ? { ends: true } : {}), ...(o.id ? { id: o.id } : {}), ...(o.was && o.was.length > 0 ? { was: o.was } : {}) });
  }
  return out;
}

/** How long THIS row's label may be: the limit, or the length it was
 *  saved at when that is longer (it is kept, and may not grow). */
export function labelCap(savedLabel: string): number {
  return Math.max(OPTION_LABEL_MAX, savedLabel.length);
}

/** Stored options as the editor takes them: each knows which it is. */
export function editOptions(stored: readonly SavedOption[]): EditOption[] {
  const ids = optionIds(stored);
  return stored.map((o, i) => ({ ...o, id: ids[i] }));
}

/** What the editor says about the readings already entered, for the
 *  options as they stand in it. `before`: as they are stored. */
export interface OptionNotes {
  /** Options worded differently from what is stored, that have readings. */
  reworded: { from: string; to: string; count: number }[];
  /** Words that readings have and no option does. */
  lost: { word: string; count: number }[];
}

export function optionNotes(options: EditOption[], before: readonly SavedOption[], cells: ReadingCell[]): OptionNotes {
  let n = 0;
  const now = optionsWithIdentity(
    options.filter((o) => o.label.trim() !== "").map((o) => ({ ...o, label: o.label.trim() })),
    before,
    () => `new~${n++}`
  );
  const counts = readingsPerOption(now, cells);
  const ids = optionIds(before);
  const reworded: OptionNotes["reworded"] = [];
  now.forEach((o, i) => {
    const at = ids.indexOf(o.id ?? "");
    if (at >= 0 && counts[i] > 0 && before[at].label !== o.label) reworded.push({ from: before[at].label, to: o.label, count: counts[i] });
  });
  return { reworded, lost: lostWords(now, cells) };
}

const many = (n: number, one: string, more: string): string => (n === 1 ? `1 past reading ${one}` : `${n} past readings ${more}`);

export const rewordedSays = (r: OptionNotes["reworded"][number]): string =>
  `${many(r.count, "changes", "change")} from “${r.from}” to “${r.to}”. If it means something different, remove the option and add a new one.`;
