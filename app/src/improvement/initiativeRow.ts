// ONE initiative row (Ben, 2026-11-17: the priority popup, the
// Improvement list and the executive summary each drew an initiative
// their own way — three formats for one thing). Built once here and used
// by all three, under one header row:
//
//   Initiative | [extra columns] | Stage | Actions | Key metrics | [Support needed] | [tools]
//
//   · Initiative: a small-caps tag line — "PRIMARY INITIATIVE ·" when it
//     is the priority's primary, then the STATUS in its colour ("⚑ Support
//     needed", "Off track", "On track") and a small i that says why —
//     then the title, then one grey line (owner · context).
//   · Stage: the PDCA-tinted pill, a small PDCA disc leading it.
//   · Actions: three circles in a FIXED column, Done / Future / Late — the
//     header carries the captions directly over them.
//   · Key metrics: sparkline tiles.
//   · The primary wears a heavy border; its star (where a screen has one)
//     is the star alone.
// A screen adds only what it alone needs: the Improvement list its Org
// and Your role(s) columns, the popup its ★ and ⋮, the summary its
// Support needed column and a larger size. DOM only — the status is
// status.ts, the counts actionCounts, the metrics metricValues.

import { staleMark } from "./staleMark";
import { el } from "../../../shared/ui/dom";
import { pdcaQuadrant } from "../../../shared/ui/actionUi";
import type { MetricValue } from "./metricValues";
import { SparkSpec, yearSparkEmpty, yearSparkGeometry, yearSparklineSvg, yearStateSparkSvg } from "./sparkline";
import { EMPTY_SPEC_SERIES, specFor } from "../../../shared/schema/specSeries";
// the screens that draw rows and tiles turn their year in view into a number here
export { yearOfPeriod } from "./sparkline";
import { ActionCounts, PriorityState, StatusResult, statusTag, whyLines } from "./status";
import { PDCA_TOKENS } from "./templateModel";
// help callouts: this row is drawn on three screens, so it names its own
// parts under "shared." and its words are written once (docs/help/shared.md)
import { helpName } from "../help/help";

export type InitiativeRowLayout = "popup" | "register" | "summary";

export interface InitiativeRowData {
  title: string;
  /** The grey line under the title: owner · context. */
  sub: string;
  /** The grey line's tooltip (every owner, the org chain…). */
  subTitle?: string;
  /** On track / flagged / off track; null = not an active initiative
   *  (`statusText` says what it is instead: "completed", "archived"). */
  status: StatusResult | null;
  statusText?: string;
  /** What a flagged initiative has asked for. */
  flagNote: string;
  /** The priority's primary initiative: the tag and the heavy border. */
  primary: boolean;
  /** Extra small-caps tags after the status ("Confidential"). */
  tags?: string[];
  stageName: string;
  /** plan | do | check | act; "" = no stage to draw (a single action). */
  stagePdca: string;
  /** A line under the pill: who a gate waits on, the next gate's date. */
  stageNote?: { text: string; tone: "muted" | "mine" | "late"; title?: string };
  /** Done / future / late; null = not shown (not active). */
  counts: ActionCounts | null;
  metrics: MetricValue[];
}

export interface InitiativeRowOpts {
  layout: InitiativeRowLayout;
  /** A status state's colour (the site palette through the settings). */
  colour: (s: PriorityState) => string;
  /** A metric light's colour, for a good / bad or picklist metric. */
  metricColour: (rag: "green" | "amber" | "red") => string;
  /** The register's Org and Your role(s) cells, in the header's order. */
  extra?: HTMLElement[];
  /** The fixed cells at the right: the popup's ★ and ⋮, the register's ⋮. */
  tools?: HTMLElement[];
  onOpen?: () => void;
  openTitle?: string;
  /** The calendar year every sparkline here is drawn over (issue review
   *  2026-12-22, issue 5): the year in view. Absent = this year, where
   *  no year is chosen. */
  year?: number;
}

/** How many metric tiles a row shows before "+n". */
export const ROW_METRIC_CAP: Record<InitiativeRowLayout, number> = { popup: 2, register: 2, summary: 3 };

const PDCA_INDEX: Record<string, number> = { plan: 0, do: 1, check: 2, act: 3 };
const PDCA_WORD: Record<string, string> = { plan: "Plan", do: "Do", check: "Check", act: "Act" };

/** A state chip's label that will not fit one line at the chip's size:
 *  it is drawn on two smaller lines (report 3, 2026-12-08). */
export const CHIP_ONE_LINE = 12;
export function chipLabelLong(label: string): boolean {
  return label.trim().length > CHIP_ONE_LINE;
}

/** The header: the columns' names, the action captions over the circles. */
export function initiativeRowHead(layout: InitiativeRowLayout, extra: string[] = [], tools = 0): HTMLElement {
  const h = el("div", `app-ir-head app-ir-${layout}`);
  h.appendChild(el("span", undefined, "Initiative"));
  for (const x of extra) h.appendChild(el("span", "app-ir-extra", x));
  h.appendChild(el("span", undefined, "Stage"));
  const acts = el("span", "app-ir-actshead");
  acts.append(el("span", undefined, "Actions"), actionCaptions());
  h.appendChild(acts);
  h.appendChild(el("span", "app-ir-metricscol", "Key metrics"));
  if (layout === "summary") h.appendChild(el("span", "app-ir-supportcol", "Support needed"));
  for (let i = 0; i < tools; i++) h.appendChild(el("span", "app-ir-tool"));
  return helpName("shared.inithead", h);
}

/** "Done  Future  Late", each over its circle. */
function actionCaptions(): HTMLElement {
  const c = el("span", "app-ir-actcap");
  for (const w of ["Done", "Future", "Late"]) c.appendChild(el("span", undefined, w));
  return c;
}

/** The stage: its PDCA-tinted pill with a small disc leading it. */
export function stagePill(name: string, pdca: string, size = 13): HTMLElement {
  const pill = el("span", "app-ir-pill");
  const tokens = PDCA_TOKENS[pdca as keyof typeof PDCA_TOKENS];
  if (tokens) {
    pill.style.color = tokens.fg;
    pill.style.background = tokens.bg;
    pill.appendChild(pdcaQuadrant(PDCA_INDEX[pdca] ?? 0, size, tokens.fg, PDCA_WORD[pdca] ?? ""));
  }
  pill.appendChild(el("span", undefined, name));
  pill.title = PDCA_WORD[pdca] ? `${name} — ${PDCA_WORD[pdca]}` : name;
  return pill;
}

/** What a metric tile says on hover — the numbers it no longer prints. */
export function metricTileTitle(mv: MetricValue): string {
  const head = mv.objective !== "" ? `${mv.name}: ${mv.objective}` : mv.name;
  const reading = mv.display !== "" ? mv.display : "No data";
  const plan = mv.target !== null ? ` · plan ${mv.target}${mv.unit}` : "";
  // a stale metric says so (programme D1) — the reading is an old one
  return `${head} — ${reading}${plan}${mv.stale !== "" ? ` · ${mv.stale}` : ""}`;
}

/** A number metric's year, laid out: its readings at their dates over
 *  zones that step with the plan (`sparkline.ts`). Pure but for nothing. */
function yearOf(mv: MetricValue, year: number, h: number): ReturnType<typeof yearSparkGeometry> {
  const plan = mv.plan ?? { series: EMPTY_SPEC_SERIES, level: { target: mv.target, usl: mv.usl, lsl: mv.lsl } };
  const specAt = (date: string): SparkSpec => {
    const sp = specFor(plan.series, date, plan.level);
    return { target: sp.target, usl: sp.usl, lsl: sp.lsl, direction: mv.direction };
  };
  const changes = [...plan.series.plan, ...plan.series.lsl, ...plan.series.usl].map((p) => p.date);
  return yearSparkGeometry(mv.dated ?? [], specAt, changes, year, 92, h);
}

/** The line of figures under a chart on a PRIORITY'S tile (issue review
 *  2026-12-22, issue 1; Sue: "clearly display the unit of measurement,
 *  current result, target and performance status … without opening
 *  individual priorities"): a dot in the metric's status colour, the
 *  result with its unit, and the plan. A state metric shows its current
 *  option. This puts back, on the tile alone, the line taken off on
 *  2026-11-18, and for a state metric the word left off on 2026-12-21:
 *  Ben's decision, both reversals said to him. `chipShown`: a chip is
 *  drawn above in place of a chart, and it already says the reading
 *  (its word in its colour, or "No data"), so the line does not say it
 *  twice. The line is ALWAYS there, even empty, so the charts of a row
 *  stay level. */
export function metricFigures(mv: MetricValue, o: Pick<InitiativeRowOpts, "metricColour">, chipShown = false): HTMLElement {
  const line = el("div", "app-ir-metric-fig");
  const plan = mv.target !== null ? `plan ${mv.target}${mv.unit}` : "";
  const reading = chipShown ? "" : mv.display !== "" ? mv.display : "No data";
  const words = [reading, plan].filter((w) => w !== "").join(" · ");
  if (reading !== "") {
    const dot = el("span", "app-ir-metric-figdot");
    if (mv.rag) dot.style.background = o.metricColour(mv.rag);
    line.appendChild(dot);
  }
  // a line with nothing to say still takes its height
  line.appendChild(el("span", "app-ir-metric-figtext", words !== "" ? words : "\u00a0"));
  if (words !== "") line.title = words;
  return line;
}

/** One metric as a tile: its caption, then the sparkline of its year
 *  over its good band (or its state as a chip where there is nothing to
 *  draw). On an initiative's row it carries NO numbers (Ben,
 *  2026-11-18): the line that read "92% · plan 100%" gave its height to
 *  the chart, and the reading, the plan and the limits are the tooltip.
 *  A priority's tile asks for `figures` (2026-12-22). `caption` defaults
 *  to the metric's name. */
export function metricTile(mv: MetricValue, o: Pick<InitiativeRowOpts, "colour" | "metricColour" | "year">, h = 36, caption = "", figures = false): HTMLElement {
  const tile = el("div", "app-ir-metric");
  const title = metricTileTitle(mv);
  tile.title = title;
  const name = el("div", "app-ir-metric-name");
  // stale (programme D1): a mark, no words — the tile carries no numbers.
  // The chart fades and a clock (staleMark.ts) LEADS the caption (a long caption
  // is cut at its end); the tooltip says "No reading for 9 weeks".
  if (mv.stale !== "") {
    tile.classList.add("app-ir-metric-stale");
    name.appendChild(staleMark(mv.stale));
  }
  name.appendChild(document.createTextNode(caption !== "" ? caption : mv.name));
  tile.appendChild(name);
  const year = o.year ?? new Date().getFullYear();
  // a value built before 2026-12-22 says nothing of its tracking: a
  // tail of numbers is a number metric
  const isNumber = mv.tracking === "value" || (mv.tracking === undefined && mv.tail.length > 0);
  const g = isNumber ? yearOf(mv, year, h) : null;
  let chipShown = false;
  if (g !== null && !(mv.display === "" && yearSparkEmpty(g))) {
    // read at some time, or planned: its year. A metric last read in an
    // earlier year draws its zones and no line; its status still shows
    tile.appendChild(yearSparklineSvg(g, { good: o.colour("good"), bad: o.colour("bad"), line: "#26241f" }, 92, h, title));
  } else if (mv.states && mv.states.tail.length > 0) {
    // a good / bad or picklist metric: its readings as a stepped line
    // through the options' bands, the Objectives chart in miniature
    // (Ben, 2026-12-21, over the recommendation to keep the word in a
    // chip). The word is the tooltip; the chip stays for no reading
    tile.appendChild(yearStateSparkSvg(mv.statesDated ?? [], mv.states.rags.map((r) => (r ? o.metricColour(r) : "")), year, "#26241f", 92, h, title));
  } else {
    // the label reads from its first letter (report 3, 2026-12-08: the
    // chip centred one line and cut it at BOTH ends). A long one takes
    // two smaller lines; the whole label is on hover either way.
    const chip = el("div", "app-ir-metric-state" + (mv.display === "" ? " app-ir-metric-none" : "") + (chipLabelLong(mv.display) ? " app-ir-metric-state-long" : ""));
    chip.appendChild(el("span", "app-ir-metric-state-text", mv.display !== "" ? mv.display : "No data"));
    if (mv.display !== "") chip.title = mv.display;
    if (mv.rag) {
      chip.style.background = o.metricColour(mv.rag);
      chip.classList.add("app-ir-metric-state-on");
    }
    tile.appendChild(chip);
    chipShown = true;
  }
  if (figures) tile.appendChild(metricFigures(mv, o, chipShown));
  return tile;
}

/** A priority's objectives inside its tile (Ben, 2026-11-18 — they were
 *  a row of their own under the priorities): two charts to a row, as
 *  many rows as it takes, each titled by the objective's own words, or
 *  the metric's name where none were written. */
export function objectiveCharts(list: MetricValue[], o: Pick<InitiativeRowOpts, "colour" | "metricColour" | "year">, cap = 0): HTMLElement {
  const box = el("div", "app-cp-objcharts");
  // a priority shows at most four measures (Ben, 2026-11-27); one
  // carried in with more shows the first four and "+n"
  const shown = cap > 0 ? list.slice(0, cap) : list;
  // a priority's tile says each measure's figures under its chart (2026-12-22)
  for (const mv of shown) box.appendChild(metricTile(mv, o, 28, mv.objective !== "" ? mv.objective : mv.name, true));
  if (list.length > shown.length) {
    const more = el("div", "app-ir-metric-more", `+${list.length - shown.length}`);
    more.title = list.slice(shown.length).map((m) => m.name).join("\n");
    box.appendChild(more);
  }
  return box;
}

/** A row's (or a priority card's) metric tiles: `cap`, then "+n". */
export function metricTiles(list: MetricValue[], cap: number, o: Pick<InitiativeRowOpts, "colour" | "metricColour" | "year">, h = 36, none = ""): HTMLElement {
  const box = el("div", "app-ir-metrics");
  for (const mv of list.slice(0, cap)) box.appendChild(metricTile(mv, o, h));
  if (list.length > cap) {
    const more = el("div", "app-ir-metric-more", `+${list.length - cap}`);
    more.title = list.slice(cap).map((m) => m.name).join("\n");
    box.appendChild(more);
  }
  if (list.length === 0 && none !== "") box.appendChild(el("span", "app-ir-none", none));
  return box;
}

export function initiativeRow(d: InitiativeRowData, o: InitiativeRowOpts): HTMLElement {
  const row = helpName("shared.initrow", el("div", `app-ir-row app-ir-${o.layout}` + (d.primary ? " app-ir-primary" : "")));
  row.style.borderLeftColor = o.colour(d.status ? d.status.state : "none");

  // ---- the name: tag line, title, one grey line ---------------------------
  const name = el("div", "app-ir-name");
  const tagline = el("div", "app-ir-tagline");
  const tag = (text: string, cls = ""): HTMLElement => el("span", "app-ir-tag" + (cls !== "" ? ` ${cls}` : ""), text);
  if (d.primary) tagline.append(tag("Primary initiative"), tag("·", "app-ir-tagsep"));
  let why: HTMLElement | null = null;
  if (d.status) {
    const st = tag((d.status.state === "flagged" ? "⚑ " : "") + statusTag(d.status), "app-ir-status");
    st.style.color = o.colour(d.status.state);
    tagline.appendChild(helpName("shared.initrow.status", st));
    const lines = whyLines(d.status, d.flagNote);
    if (lines.length > 0) {
      // the small i: the reasons on hover, and on a tap for a wall
      // screen or a phone where nothing hovers
      const info = el("button", "app-ir-info", "i") as HTMLButtonElement;
      info.type = "button";
      info.title = lines.join("\n");
      info.setAttribute("aria-label", `Why: ${lines.join("; ")}`);
      info.setAttribute("aria-expanded", "false");
      const box = el("div", "app-ir-why");
      for (const l of lines) box.appendChild(el("div", undefined, l));
      box.style.display = "none";
      info.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = box.style.display === "none";
        box.style.display = open ? "" : "none";
        info.setAttribute("aria-expanded", String(open));
      });
      tagline.appendChild(helpName("shared.initrow.why", info));
      why = box;
    }
  } else if ((d.statusText ?? "") !== "") {
    tagline.appendChild(tag(d.statusText ?? ""));
  }
  for (const t of d.tags ?? []) tagline.append(tag("·", "app-ir-tagsep"), tag(t));
  if (tagline.childElementCount > 0) name.appendChild(tagline);
  name.appendChild(el("div", "app-ir-title", d.title));
  if (d.sub !== "") {
    const sub = el("div", "app-ir-sub", d.sub);
    if (d.subTitle) sub.title = d.subTitle;
    name.appendChild(helpName("shared.initrow.owner", sub));
  }
  if (why) name.appendChild(why);
  row.appendChild(name);

  for (const x of o.extra ?? []) {
    x.classList.add("app-ir-extra");
    row.appendChild(x);
  }

  // ---- stage ----------------------------------------------------------------
  const stage = el("div", "app-ir-stage");
  if (d.stagePdca !== "") stage.appendChild(helpName("shared.initrow.stage", stagePill(d.stageName, d.stagePdca, o.layout === "summary" ? 17 : 13)));
  else if (d.stageName !== "") stage.appendChild(el("span", "app-ir-none", d.stageName));
  if (d.stageNote) {
    const note = el("div", `app-ir-stagenote app-ir-stagenote-${d.stageNote.tone}`, d.stageNote.text);
    if (d.stageNote.title) note.title = d.stageNote.title;
    if (d.stageNote.tone === "late") note.style.color = o.colour("bad");
    stage.appendChild(note);
  }
  row.appendChild(stage);

  // ---- actions: three circles, a fixed column ------------------------------------
  const acts = el("div", "app-ir-actions");
  if (d.counts && d.counts.total > 0) {
    // the captions again, for the widths where the header has gone
    acts.appendChild(actionCaptions());
    const dots = el("div", "app-ir-dots");
    dots.title = `${d.counts.done} done · ${d.counts.future} future · ${d.counts.late} late`;
    const dot = (n: number, colour: string, word: string) => {
      const c = el("span", "app-st-dot app-ir-dot" + (n === 0 ? " app-ir-dot-zero" : ""), String(n));
      c.style.background = colour;
      c.setAttribute("aria-label", `${n} ${word}`);
      dots.appendChild(c);
    };
    dot(d.counts.done, o.colour("good"), "done");
    dot(d.counts.future, o.colour("none"), "future");
    dot(d.counts.late, o.colour("bad"), "late");
    acts.appendChild(helpName("shared.initrow.actions", dots));
    if (d.counts.support > 0) acts.appendChild(el("div", "app-ir-actsupport", `⚑ ${d.counts.support} need${d.counts.support === 1 ? "s" : ""} support`));
  } else if (d.counts) {
    acts.appendChild(el("span", "app-ir-none", "No actions"));
  }
  row.appendChild(acts);

  // ---- key metrics ----------------------------------------------------------------
  const metrics = metricTiles(d.metrics, ROW_METRIC_CAP[o.layout], o, o.layout === "summary" ? 52 : 36, "No metric set");
  metrics.classList.add("app-ir-metricscol");
  row.appendChild(helpName("shared.initrow.metrics", metrics));

  // ---- support needed (the summary's last column) ----------------------------------
  if (o.layout === "summary") {
    const sup = el("div", "app-ir-supportcol app-ir-support");
    if (d.status?.state === "flagged") sup.textContent = d.flagNote.trim() !== "" ? d.flagNote : "No note written";
    row.appendChild(helpName("shared.initrow.support", sup));
  }

  for (const t of o.tools ?? []) {
    t.classList.add("app-ir-tool");
    row.appendChild(t);
  }

  if (o.onOpen) {
    const open = o.onOpen;
    row.classList.add("app-ir-link");
    row.tabIndex = 0;
    row.setAttribute("role", "link");
    if (o.openTitle) row.title = o.openTitle;
    row.addEventListener("click", open);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target === row) open();
    });
  }
  return row;
}

/** The order rows stand in under a priority: its primary first, then
 *  what needs attention — support needed, off track, on track. */
export function rowRank(state: "good" | "flagged" | "bad", primary: boolean): number {
  if (primary) return -1;
  return state === "flagged" ? 0 : state === "bad" ? 1 : 2;
}
