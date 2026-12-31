// CardSettings registry — the single source of truth for what a settingsJSON
// blob can contain, per card. Each entry mirrors the keys that card's index.ts
// actually reads via cfg(s, "key"); the convention is: add a cfg() key to a
// control → add its FieldSpec here.
//
// Keys deliberately NOT offered for editing (app-bound at runtime, not
// design-time settings): instanceId (card identity), peopleJSON (live people
// list), existingMeetingsJSON (live meeting records), viewerName/viewerId
// (User() of the person looking). They are recorded in `appBound` for
// maintainers — the properties pane does not show them, since a maker cannot
// act on them.

import { helpId } from "../../shared/ui/helpName";

export type FieldKind =
  | "text" // single-line text
  | "multiline" // textarea
  | "number"
  | "date" // yyyy-mm-dd
  | "time" // HH:MM
  | "enum" // one of `options`
  | "boolean"
  | "csvChips" // string list edited as chips, emitted as CSV text
  | "color" // one CSS colour
  | "titleColor" // a select over the app TITLE-STRIP palette (stores the KEY)
  | "colorList" // list of colours, emitted as CSV text
  | "objectList" // array of flat objects, edited as a small table (`fields`)
  | "kvList" // key→value map, edited as pairs, emitted as an object
  | "captureColumns" // CaptureCard's typed columns (dedicated builder)
  | "captureRows" // CaptureCard's rows: free / fixed count / titled (dedicated builder)
  | "canvasFields" // CanvasCard's layout (dedicated builder)
  | "place" // one place of the organisation, stored by name under the keys of `at` (the board's store puts its id beside them)
  | "pillar" // one pillar: its id under `idKey`, its name under `key`
  | "topicPillars" // PrioritiesCard's rotation focus: meeting topic → pillars (dedicated builder)
  | "json"; // raw JSON fallback (validated before emit)

export interface ObjectField {
  key: string;
  label: string;
  /** paletteColor = a select over the site state palette (stores the KEY);
   *  longtext = a full-width line under the row (a sentence, not a word);
   *  enum = a select over `options` (a new row takes the first). */
  kind: "text" | "color" | "paletteColor" | "longtext" | "enum";
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** A column narrower than its share (an icon: one glyph). */
  narrow?: boolean;
  /** enum: a new row holds NONE of the options until one is chosen — the
   *  cell reads "Choose" and is outlined (report 5, 2026-12-08: a new
   *  picklist option silently counted as On track). */
  blank?: boolean;
  /** text: the most characters the cell takes. A longer value stored
   *  earlier is kept and may not grow. */
  maxLength?: number;
}

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  /** Heading above the control. Booleans need it — their label sits INSIDE
   *  the checkbox, so without this they render under a blank heading. */
  heading?: string;
  help?: string;
  /** The setting's name for the help callouts (docs/help/design.md), put
   *  on the row that is drawn for it. `help` is the words behind its ⓘ. */
  callout?: string;
  placeholder?: string;
  /** boolean: the card does this while nothing is stored, so the tick
   *  SHOWS on, and unticking stores a no (2026-12-31: three rows read as
   *  off while on, and could not be turned off). */
  onByDefault?: true;
  options?: { value: string; label: string }[]; // enum
  /** place: the key each level's name is stored under. A level without
   *  one is not offered. */
  at?: { site: string; department: string; area?: string };
  /** pillar: the key its id is stored under. */
  idKey?: string;
  fields?: ObjectField[]; // objectList columns
  /** objectList: the rows are a picklist's OPTIONS, each with an id its
   *  readings are found by (shared/schema/optionReadings.ts). */
  optionIds?: boolean;
  /** …and the column that holds its words, where that is not "label". */
  wordsKey?: string;
  /** objectList with ids: a row also keeps the place it stood at when it
   *  was first given one (`at`). What was recorded before there were ids
   *  recorded only a place (the status tile). */
  keepsPlace?: boolean;
  /** csvChips: values offered as one-click chips while they are unused
   *  (report 9, 2026-12-08). With these the typing box takes a value of
   *  `otherMaxLength` characters at most, for one that is not offered. */
  suggest?: { value: string; label?: string }[];
  otherMaxLength?: number;
  /** csvChips / objectList: what the card uses while nothing is stored,
   *  SHOWN as chosen (an empty editor over working defaults reads as
   *  "nothing is set"). The last one cannot be removed. */
  defaultItems?: string[];
  defaultRows?: Record<string, string>[];
}

/** A new-instance data policy a card can offer ("link" retired — LinkCard). */
export type DataPolicy = "clear" | "carry" | "shared";

export interface CardSpec {
  /** Canonical id stamped into the blob as `cardType` — the control name. */
  type: string;
  label: string;
  /** Picker group ("Rituals", "Performance", …). */
  group: string;
  /** Never offered in the picker (still resolvable for existing data). */
  hidden?: boolean;
  description: string;
  /** Card-specific config keys (settings config:{...}). May be empty. */
  config: FieldSpec[];
  /** A window onto another card: no Prompts and no Read only to set. */
  viewOnly?: true;
  /** Runtime-bound config keys the app supplies live (not edited here). */
  appBound: string[];
  /**
   * Data policies this card offers in the composer's "New meeting instance"
   * section. Absent for action surfaces (source picker instead), for
   * series-backed cards (no choice — see `seriesBacked`), and for hidden
   * cards that never sit on a board.
   */
  policies?: DataPolicy[];
  /** Stamped into board.policy when a NEW slot of this type is created. */
  defaultPolicy?: DataPolicy;
  /**
   * Data lives in the Card Series table (keyed board+card, windowed by the
   * meeting's date) — every meeting shows its window of the same data, so
   * the card behaves as SHARED regardless of any stored policy: the live
   * row is its document and each close archives the tile image.
   */
  seriesBacked?: boolean;
  /**
   * The card's policy is FIXED — no maker choice, no picker. Unlike
   * seriesBacked (whose data lives in the series table) the card may still
   * own a document; CaptureRollup fixes "shared" so its live row carries
   * the freshest tile and close-meeting archives stamp it.
   */
  fixedPolicy?: DataPolicy;
  /**
   * The card has an ON-CANVAS design mode: in the studio (board mode) it
   * is mounted as THE layout editor (`CardMount.designLayout`) and pushes
   * its own config changes back through `onConfigPatch`; the settings
   * pane becomes the selected field's property panel. Canvas card only.
   */
  designable?: boolean;
  /**
   * What the card studio's left pane is for this card (default "edit"):
   *
   *  - `"edit"` — the card's live row IS its standard content, so the pane
   *    is the real editor and what you leave there is what a new meeting
   *    starts from;
   *  - `"preview"` — the card has no standard content to author (its data
   *    is a dated series, the live actions table, or another board's card),
   *    so the pane renders read-only and says why. This also keeps Cancel
   *    honest: a read-only pane cannot trigger the direct series writes
   *    that would escape the studio's buffer.
   */
  standardContent?: "edit" | "preview";
  /** Why the studio's left pane is read-only (shown with the preview). */
  standardContentNote?: string;
}

/** Picker group display order. */
export const CARD_GROUPS = [
  "Rituals",
  "Action management",
  "Performance",
  "Problem solving",
  "Project management",
  "Reference",
];

/**
 * Card types a LinkCard may NOT use as its source: itself (no chains),
 * EmbedCard (frames have their own lifecycle — use an Embed card with the
 * same URL), the action surfaces (they already have source pickers) and the
 * scheduler (never on a board). Shared between the editor's source picker
 * and the app's runtime guard.
 */
export const LINK_SOURCE_EXCLUDED = new Set([
  "LinkCard",
  "EmbedCard",
  "ActionBoard",
  "EscalationViewer",
  "MeetingScheduler",
  // live SharePoint views — linking a live view of a live view is noise
  "DocsCard",
  "DocHealth",
  "PrioritiesCard",
  "GanttCard",
  // windows onto other boards' cards — no chains, same as LinkCard
  "CaptureRollup",
  "CanvasRollup",
]);

/** Display label for a card type ("ActionBoard" → "Actions"). */
export function cardLabel(type: string): string {
  return cardSpec(type)?.label ?? type;
}

// ---- common section (identical for every card) ------------------------------

export const COMMON_FIELDS: FieldSpec[] = [
  {
    key: "title",
    callout: helpId("design.card.title"),
    label: "Card title",
    kind: "text",
    help: "Shown as the card's title bar. Empty = no chrome.",
    placeholder: "e.g. Daily SQDPC board",
  },
  {
    key: "subtitle",
    callout: helpId("design.card.subtitle"),
    label: "Subtitle",
    kind: "text",
    help: "Optional line under the card title — context the title shouldn't carry (a scope, a cadence, a source).",
    placeholder: "e.g. Night shift · updated weekly",
  },
  {
    key: "prompts",
    callout: helpId("design.card.prompts"),
    label: "Prompts",
    kind: "multiline",
    help:
      "Coaching prompts: empty-state text and the ⓘ popover. One prompt per line.",
    placeholder: "What made today hard?\nRate each dimension before the huddle",
  },
  {
    key: "readOnly",
    callout: helpId("design.card.readonly"),
    label: "Read only",
    heading: "Display mode",
    kind: "boolean",
    // the heading already says "Display mode"; the help explains the effect
    help: "Nobody can change this card in a meeting. Fill it in here, in the board's setup.",
  },
];

/**
 * The Appearance section: the ONE per-card cosmetic. The PCF-era fields
 * (background / foreground / accent / legend / font) were never applied by
 * the code app and are no longer offered — colours come from the app accent
 * and, from the state palette onwards, per-state selections in Configuration.
 * Old blobs that stored those keys keep them verbatim (lossless parse).
 */
export const THEME_FIELDS: FieldSpec[] = [
  {
    key: "titlebar",
    callout: helpId("design.card.strip"),
    label: "Title strip",
    kind: "titleColor",
    help:
      "Fill for just the title bar, from the title-strip palette (Settings → Branding) — use one colour across related cards to associate them on a board. Default = no strip.",
  },
];

// ---- per-card specs ----------------------------------------------------------

/** The states a tap cycles through, on the safety cross and on the
 *  Advanced winning conditions card: one field, so the two are set up
 *  the same way (2026-12-21). */
const STATUS_CODES_FIELD: FieldSpec = {
  key: "statusCodes",
  callout: helpId("design.card.codes"),
  label: "Status codes",
  kind: "objectList",
  help:
    "Up to four tap-cycle states, each with a state-palette colour and glyph (older cards with fixed hex colours keep them).",
  // no hint that reads as a typed value (report 9): the two codes a
  // cross starts with are real rows, so an example is on the screen
  fields: [
    { key: "code", label: "Code", kind: "text" },
    { key: "label", label: "Label", kind: "text", placeholder: "Same as code" },
    { key: "color", label: "Colour", kind: "paletteColor" },
    { key: "icon", label: "Icon", kind: "text", narrow: true },
    { key: "definition", label: "Definition", kind: "longtext", placeholder: "Definition: what this rating means" },
  ],
  // DEFAULT_CODES of controls/SqdpcCard/types.ts, as rows (a test
  // holds the two together)
  defaultRows: [
    { code: "good", label: "Good", color: "good", icon: "✓" },
    { code: "issue", label: "Issue", color: "issue", icon: "✕" },
  ],
};

export const CARDS: CardSpec[] = [
  {
    type: "FiveWhys",
    label: "Five whys",
    group: "Problem solving",
    description: "Linear why-chains from a problem statement, root causes flagged.",
    config: [
      {
        key: "showStatus",
        callout: helpId("design.card.causestatus"),
        label: "Show cause status",
        kind: "boolean",
        help: "Show on the chain whether each cause is a hypothesis, confirmed or rejected.",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "Fishbone",
    label: "Fishbone",
    group: "Problem solving",
    description: "Cause-and-effect diagram — causes on category bones.",
    config: [
      {
        key: "categories",
        callout: helpId("design.card.bones"),
        label: "Cause categories",
        kind: "csvChips",
        help:
          "The bone labels for a NEW fishbone (a diagram that already has bones keeps its own). Empty = the classic 6M set.",
        placeholder: "Measurements, Materials, People, Environment, Methods, Machines",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "FaultTree",
    label: "Fault tree",
    group: "Problem solving",
    description: "Top-down gated cause tree (AND/OR) under one top event.",
    config: [
      {
        key: "showStatus",
        callout: helpId("design.card.causestatus"),
        label: "Show cause status",
        kind: "boolean",
        help: "Show on the tree whether each cause is a hypothesis, confirmed or rejected.",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "ActionBoard",
    standardContent: "preview",
    standardContentNote:
      "This card renders the live actions table — there is no standard content to author.",
    label: "Actions",
    group: "Action management",
    description: "Every action in one place — list, kanban or gantt.",
    config: [
      {
        key: "view",
        callout: helpId("design.card.actions.view"),
        label: "View",
        kind: "enum",
        options: [
          { value: "list", label: "List" },
          { value: "kanban", label: "Kanban" },
          { value: "gantt", label: "Gantt" },
        ],
        help: "How the board lays the actions out.",
      },
      {
        key: "kanbanGroupBy",
        callout: helpId("design.card.actions.group"),
        label: "Kanban grouping",
        kind: "enum",
        options: [
          { value: "status", label: "By status" },
          { value: "pdca", label: "By PDCA state" },
          { value: "issue", label: "By issue" },
          { value: "person", label: "By person" },
        ],
        help: "What each kanban column stands for when the card opens: a status, a PDCA state, an issue, or a person holding actions. Anyone can switch it for themselves on the card; the Gantt groups its rows the same way.",
      },
      {
        key: "verifyColumn",
        callout: helpId("design.card.actions.endorse"),
        label: "Endorse column",
        kind: "boolean",
        heading: "Endorsement",
        help: "Adds an Endorse column between Doing and Done (initiative boards): done work waits there for the owner; moving it to Done stamps who endorsed it.",
      },
      {
        key: "kanbanColumns",
        callout: helpId("design.card.actions.columns"),
        label: "Fixed columns",
        kind: "csvChips",
        help:
          "Name the columns yourself, in the order you want them. They always show, even when empty, and dragging a card into one files it under that name. Empty = build the columns from whatever the actions are already tagged with. Grouped by issue only.",
        placeholder: "Safety, Quality, Delivery",
      },
      {
        key: "recentDoneDays",
        callout: helpId("design.card.actions.done"),
        label: "Show completed for (days)",
        kind: "number",
        heading: "Completed actions",
        help:
          "A completed action stays in view this many days after it closes, struck through, on every view. Older ones show with the card's “Show all completed” switch. Empty = 7 days; 0 = completed actions leave the views at once.",
        placeholder: "7",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
  },
  {
    type: "LinksCard",
    label: "Documentation & links",
    group: "Reference",
    description: "The places this work's documents live — working folders and reference links; an initiative's working folder is pinned first.",
    config: [],
    appBound: [],
    // standing content by default: a documentation list means the same
    // thing at every occurrence; a one-off list can carry or clear
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "shared",
  },
  {
    type: "StatusTile",
    label: "Status tile",
    group: "Performance",
    description: "One big tap-to-cycle state with a reason — a tier roll-up tile.",
    config: [
      {
        key: "states",
        callout: helpId("design.card.states"),
        label: "States",
        kind: "objectList",
        help:
          "The states, in cycle order, each colouring from the app's state palette (Settings → Branding). Colour Default = the toolkit green/amber/red by position. A tile keeps its state when the list is added to, reordered or reworded.",
        optionIds: true,
        keepsPlace: true,
        // nothing stored: the card's own three are what draws
        defaultRows: [{ label: "On track" }, { label: "At risk" }, { label: "Off track" }],
        fields: [
          { key: "label", label: "State", kind: "text", placeholder: "On track" },
          { key: "palette", label: "Colour", kind: "paletteColor" },
        ],
      },
    ],
    appBound: ["instanceId"],
    // clear is not offered: an empty document resets to the FIRST state,
    // which reads as a false "all good" every meeting
    policies: ["carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "ParetoCard",
    standardContent: "preview",
    standardContentNote:
      "This card's data is a dated series — every meeting shows its own window of it. There is nothing to pre-fill; configure the card on the right.",
    label: "Pareto",
    group: "Performance",
    description: "Descending count bars with the cumulative % line.",
    config: [
      {
        key: "paretoWindowDays",
        callout: helpId("design.card.pareto.window"),
        label: "Window (days)",
        kind: "text",
        help:
          "The bars sum each category's daily counts over this many trailing days, ending on the meeting's date. Default 30. ＋1 tallies land on the meeting's day; older days stay stored and reportable.",
        placeholder: "30",
      },
      {
        key: "unit",
        callout: helpId("design.card.pareto.unit"),
        label: "Unit",
        kind: "text",
        help: "What the counts are — shown in bar tooltips and the edit dialog.",
        placeholder: "e.g. defects, stops",
      },
    ],
    appBound: ["instanceId"],
    seriesBacked: true,
  },
  {
    type: "ProblemCard",
    standardContent: "preview",
    standardContentNote:
      "This card lists the organisation's problems as they stand. Which of them it shows is set under Card specific.",
    label: "Problems",
    group: "Problem solving",
    description:
      "The problems this organisation is solving: each with its category, issue, owner, due date and PDCA status. Raise one here, or make an action a problem.",
    config: [],
    appBound: ["instanceId"],
    // its data lives in the problems' own rows, not in a document a meeting carries
    seriesBacked: true,
  },
  {
    type: "MessageCard",
    standardContent: "preview",
    standardContentNote: "This card lists the organisation's messages as they stand. There is nothing to pre-fill.",
    label: "Messages",
    group: "Rituals",
    description:
      "The messages this organisation is passing on: each with its due date, sent to the organisations beneath and signed off as delivered. Write one here.",
    config: [],
    appBound: ["instanceId"],
    // its data lives in the messages' own rows, not in a document a meeting carries
    seriesBacked: true,
  },
  {
    type: "MetricsCard",
    standardContent: "preview",
    standardContentNote:
      "This card lists its metrics from their definition — the initiative's on an initiative board, the card's own on a meeting board. There is nothing to pre-fill.",
    label: "Metrics",
    group: "Performance",
    description:
      "Several KPIs on one card, each with its trend, target and state. On a meeting board the list is set here in the card's settings; on an initiative board it is the initiative's.",
    config: [],
    appBound: ["instanceId"],
    seriesBacked: true,
  },
  {
    type: "KpiTrendCard",
    standardContent: "preview",
    standardContentNote:
      "This card's data is a dated series — every meeting shows its own window of it. There is nothing to pre-fill; configure the card on the right.",
    label: "KPI trend",
    group: "Performance",
    description: "Run chart with target and spec limits (USL/LSL).",
    config: [
      {
        key: "target",
        callout: helpId("design.card.trend.target"),
        label: "Plan (target)",
        kind: "number",
        help: "The plan line drawn across the chart — plan and target are one thing. Per-period plans are entered in the grid; this is the level used where none is set.",
      },
      {
        key: "showPlan",
        callout: helpId("design.card.trend.planrow"),
        label: "Plan row",
        kind: "boolean",
        onByDefault: true,
        help: "The grid has a row for the plan.",
      },
      {
        key: "showForecast",
        callout: helpId("design.card.trend.forecastrow"),
        label: "Forecast row",
        kind: "boolean",
        help: "The grid has a row for the forecast.",
      },
      {
        key: "showLsl",
        callout: helpId("design.card.trend.lowrow"),
        label: "Lower limit row",
        kind: "boolean",
        onByDefault: true,
        help: "The grid has a row for the lower limit.",
      },
      {
        key: "showUsl",
        callout: helpId("design.card.trend.highrow"),
        label: "Upper limit row",
        kind: "boolean",
        onByDefault: true,
        help: "The grid has a row for the upper limit.",
      },
      {
        key: "unit",
        callout: helpId("design.card.trend.unit"),
        label: "Unit",
        kind: "text",
        help: "Shown in the grid, and with the value on an action raised from a point.",
        placeholder: "e.g. %, units/hr",
      },
      {
        key: "usl",
        callout: helpId("design.card.trend.high"),
        label: "Upper spec limit",
        kind: "number",
        help: "A reading above this is flagged out of spec (red). Empty = none.",
      },
      {
        key: "lsl",
        callout: helpId("design.card.trend.low"),
        label: "Lower spec limit",
        kind: "number",
        help: "A reading below this is flagged out of spec (red). Empty = none.",
      },
      {
        key: "tracking",
        callout: helpId("design.card.trend.tracking"),
        label: "Tracking",
        kind: "enum",
        options: [
          { value: "value", label: "Value against target" },
          { value: "goodbad", label: "Good / bad" },
          { value: "picklist", label: "Status picklist" },
        ],
        help: "Good / bad and a status picklist show states, not a chart of numbers. A card linked to a value driver takes the driver's.",
      },
      {
        key: "trackingOptions",
        callout: helpId("design.card.trend.options"),
        label: "Picklist options",
        kind: "objectList",
        help: "For a status picklist: each option and what it counts as.",
        optionIds: true,
        // nothing stored: the card's own four are what draws, so they
        // are real rows (the same four as controls/KpiTrendCard/tracking.ts)
        defaultRows: [
          { label: "On track", state: "green" },
          { label: "At risk", state: "amber" },
          { label: "Off track", state: "red" },
          { label: "Complete", state: "green" },
        ],
        fields: [
          { key: "label", label: "Option", kind: "text", maxLength: 24 },
          {
            key: "state",
            label: "Counts as",
            kind: "enum",
            blank: true,
            options: [
              { value: "green", label: "On track" },
              { value: "amber", label: "At risk" },
              { value: "red", label: "Issue" },
            ],
          },
        ],
      },
      {
        key: "kpiWindowDays",
        callout: helpId("design.card.trend.window"),
        label: "Window (days)",
        kind: "text",
        help:
          "How many trailing days of readings the chart shows, ending on the meeting's date. Default 91 (13 weeks). Older readings stay stored and reportable.",
        placeholder: "91",
      },
      {
        key: "cadence",
        callout: helpId("design.card.trend.cadence"),
        label: "Cadence",
        kind: "enum",
        options: [
          { value: "daily", label: "Daily" },
          { value: "weekly", label: "Weekly" },
          { value: "monthly", label: "Monthly" },
          { value: "quarterly", label: "Quarterly" },
          { value: "annually", label: "Annually" },
        ],
        help: "The period the grid's columns are — one column per day, week, month, quarter or year. A card linked to a value driver takes the driver's cadence instead. Default weekly.",
      },
    ],
    appBound: ["instanceId"],
    seriesBacked: true,
  },
  {
    type: "BenefitEffort",
    label: "Benefit – effort",
    group: "Problem solving",
    description: "2×2 prioritisation canvas — quick wins to thankless.",
    config: [
      {
        key: "quadTL",
        callout: helpId("design.card.quadrants"),
        label: "Top-left quadrant",
        kind: "text",
        help: "High benefit, low effort.",
        placeholder: "Quick wins",
      },
      {
        key: "quadTR",
        callout: helpId("design.card.quadrants"),
        label: "Top-right quadrant",
        kind: "text",
        help: "High benefit, high effort.",
        placeholder: "Major projects",
      },
      {
        key: "quadBL",
        callout: helpId("design.card.quadrants"),
        label: "Bottom-left quadrant",
        kind: "text",
        help: "Low benefit, low effort.",
        placeholder: "Fill-ins",
      },
      {
        key: "quadBR",
        callout: helpId("design.card.quadrants"),
        label: "Bottom-right quadrant",
        kind: "text",
        help: "Low benefit, high effort.",
        placeholder: "Thankless",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "RiskMatrix",
    label: "Risk management",
    group: "Project management",
    description: "5×5 likelihood × consequence register, inherent → residual.",
    config: [],
    appBound: ["instanceId", "peopleJSON"],
    // a register: there is ONE truth. clear would silently empty it each meeting
    policies: ["carry", "shared"],
    defaultPolicy: "shared",
  },
  {
    type: "SqdpcCard",
    standardContent: "preview",
    standardContentNote:
      "This card's data is a dated series — every meeting shows its own window of it. There is nothing to pre-fill; configure the card on the right.",
    label: "SQDPC",
    group: "Performance",
    description: "Letter-shaped month calendars rated per day (S, Q, D, P, C…).",
    config: [
      {
        key: "granularity",
        callout: helpId("design.card.sqdpc.days"),
        label: "Granularity",
        kind: "enum",
        options: [
          { value: "day", label: "Every day" },
          { value: "weekday", label: "Weekdays only" },
          { value: "shift2", label: "Two shifts (day ◤ / night ◢)" },
        ],
      },
      {
        key: "dimensions",
        callout: helpId("design.card.sqdpc.letters"),
        label: "Dimensions",
        kind: "csvChips",
        help: "One letter per panel, drawn in the order shown. S, Q, D, P and C draw as their letter and + draws the safety cross; any other letter is a plain block with its subtitle as caption.",
        // pick chips, never a typing hint that reads as a value (report 9)
        suggest: [
          { value: "S" },
          { value: "Q" },
          { value: "D" },
          { value: "P" },
          { value: "C" },
          { value: "+", label: "+ safety cross" },
        ],
        otherMaxLength: 1,
        defaultItems: ["S", "Q", "D", "P", "C"],
      },
      {
        key: "subtitles",
        callout: helpId("design.card.sqdpc.captions"),
        label: "Subtitles",
        kind: "kvList",
        help: "A caption under each dimension letter, keyed by the letter.",
        placeholder: "S → Safety",
      },
      STATUS_CODES_FIELD,
    ],
    appBound: ["instanceId", "peopleJSON"],
    seriesBacked: true,
  },
  {
    type: "ConditionsCard",
    standardContent: "preview",
    standardContentNote:
      "This card's data is a dated series — every meeting shows its own window of it. There is nothing to pre-fill; configure the card on the right.",
    label: "Winning conditions",
    group: "Performance",
    description: "Conditions rated good/issue over a rolling window ending today.",
    config: [
      {
        key: "granularity",
        callout: helpId("design.card.conditions.days"),
        label: "Granularity",
        kind: "enum",
        options: [
          { value: "day", label: "Every day" },
          { value: "weekday", label: "Weekdays only" },
          { value: "week", label: "Weekly" },
          { value: "shift", label: "Two shifts (diagonal split)" },
        ],
      },
      {
        key: "conditions",
        callout: helpId("design.card.conditions.rows"),
        label: "Conditions",
        kind: "objectList",
        help: "The rows: each condition with an optional prompt shown beneath. Reword one and its marks stay with it.",
        optionIds: true,
        wordsKey: "name",
        // nothing stored: the card's own four are what draws
        defaultRows: [{ name: "Staffing" }, { name: "Equipment" }, { name: "Materials" }, { name: "Quality checks" }],
        fields: [
          {
            key: "name",
            label: "Condition",
            kind: "text",
            placeholder: "5S standard maintained",
          },
          {
            key: "prompt",
            label: "Prompt",
            kind: "text",
            placeholder: "Work areas clean, tools shadow-boarded",
          },
        ],
      },
      {
        key: "asOfDate",
        callout: helpId("design.card.conditions.asof"),
        label: "As-of date",
        kind: "date",
        help:
          "Pin the window to end on a fixed date — overrides the meeting-date window (for pinned reviews). Empty = the meeting's own date, so each meeting shows its own period.",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    seriesBacked: true,
  },
  {
    // docs/advanced-conditions-plan-2026-12-21.md. Its areas, rows,
    // conditions and fields are set under "Card specific" by the app's
    // own builder (`app/src/conditions/advancedSettings.ts`) and kept in
    // the slot's `advConditions`; only the states are a field here.
    type: "AdvancedConditions",
    standardContent: "preview",
    standardContentNote:
      "This card's data is a dated series — every meeting shows its own days of it. There is nothing to pre-fill; choose its areas, conditions and fields on the right.",
    label: "Advanced winning conditions",
    group: "Performance",
    description:
      "Winning conditions for several areas and their rosters on one card, with capture fields for each day or shift.",
    config: [
      {
        ...STATUS_CODES_FIELD,
        label: "States",
        help: "Up to four states a tap cycles through, in order, each with a state-palette colour and a glyph. One set for the whole card.",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    seriesBacked: true,
  },
  {
    type: "AgendaCard",
    label: "Agenda",
    group: "Rituals",
    description:
      "Runs a traditional meeting: checkable pre-work, the agenda running order (who, timing, links, actions per item) and a checkable outputs list.",
    config: [],
    appBound: ["instanceId", "peopleJSON"],
    // the ritual: each meeting starts from the standard agenda; carrying a
    // ticked pre-work list defeats it
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "clear",
  },
  {
    type: "EmbedCard",
    label: "Embed",
    group: "Performance",
    description:
      "An embedded page — a Power BI report or any https embed link — with a refresh button. Never reloads on resize.",
    config: [
      {
        key: "embedUrl",
        callout: helpId("design.card.embed.url"),
        label: "Embed URL",
        kind: "text",
        help:
          "Best: open the item's File > Share > Embed and paste the whole <iframe> code — the url is lifted out for you " +
          "(works for Power BI, Excel/Word/PowerPoint on SharePoint/OneDrive, and Power Apps). A plain https url works too. " +
          "\"This content is blocked\" means the domain isn't in the environment's code-app CSP frame-src — an admin adds it " +
          "(e.g. https://app.powerbi.com, https://*.sharepoint.com). Sites that forbid framing can't embed; use Open in new tab.",
        placeholder: "Paste an <iframe> embed code, or https://app.powerbi.com/reportEmbed?...",
      },
      {
        key: "hideFilterPane",
        callout: helpId("design.card.embed.panes"),
        label: "Hide filter pane",
        kind: "boolean",
        help: "Power BI links only: hides the report filter pane.",
      },
      {
        key: "hidePageNav",
        callout: helpId("design.card.embed.panes"),
        label: "Hide page navigation",
        kind: "boolean",
        help: "Power BI links only: hides the page-navigation pane.",
      },
      {
        key: "presentInWindow",
        callout: helpId("design.card.embed.present"),
        label: "Present in a window",
        kind: "boolean",
        heading: "Display",
        help:
          "The card shows a Present button instead of embedding; the page opens in its own window, outside the app. Use where the embedded sign-in is blocked (Power BI on Windows with browser work-account SSO — see the deployment cookbook). Any embed card also has a ⧉ chip to present on demand.",
      },
      {
        key: "pageName",
        callout: helpId("design.card.embed.page"),
        label: "Page name",
        kind: "text",
        help:
          "Power BI links only: the report PAGE's id, not its display name — the GUID-like token after /ReportSection in the address bar with that page open (e.g. …/ReportSection1a2b3c4d5e). Copy everything from \"ReportSection\" to the next / or ?. Blank = the report's default page.",
        placeholder: "ReportSection1a2b3c4d5e",
      },
      {
        key: "contentWidth",
        callout: helpId("design.card.embed.width"),
        label: "Content width (px)",
        kind: "number",
        help:
          "The width the embedded page is rendered at before being scaled down to fit the card — so wide content fits instead of cropping. Blank = automatic: Power BI reports render at 1280 (the standard canvas) and scale to fit; other pages stay responsive at the card's own width.",
      },
      {
        key: "deferLoad",
        callout: helpId("design.card.embed.defer"),
        label: "Load only when opened",
        kind: "boolean",
        help:
          "By default the board loads this embed with the tile, so opening " +
          "it is instant. Tick this for a heavy or sign-in-protected report " +
          "you do not want loading on every board open.",
      },
      {
        key: "commentaryHeadings",
        callout: helpId("design.card.embed.notes"),
        label: "Commentary headings",
        kind: "multiline",
        help:
          "One heading per line. When set, a commentary pane appears beside the embed with a rich-text note under each heading, plus the card's actions. Leave empty for no pane (actions then live on an Actions chip).",
        placeholder: "Observations\nDecisions",
      },
    ],
    appBound: [],
    // the document is only the commentary; fresh notes each meeting
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "clear",
  },
  {
    type: "CaptureCard",
    label: "Capture card",
    group: "Rituals",
    description: "Typed capture grid — text / number / date / yes-no / list columns, free or fixed rows, sortable headers.",
    config: [
      {
        key: "columnsJSON",
        callout: helpId("design.card.columns"),
        label: "Columns",
        kind: "captureColumns",
        help:
          "The grid's typed columns. Picklist options can carry an icon (an emoji, or an image URL / data URI); a picklist can depend on another picklist so its options filter by the parent's selection. A Flag column (⚑) marks rows for a Capture rollup card on another board.",
      },
      {
        key: "rowsJSON",
        callout: helpId("design.card.rows"),
        label: "Rows",
        kind: "captureRows",
        help: "Free rows (people add as they capture), a fixed count of untitled rows, or one fixed row per title.",
      },
    ],
    appBound: [],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "CaptureList",
    standardContent: "preview",
    standardContentNote:
      "This card's entries are a running list kept one row an entry, the same at every meeting. There is nothing to pre-fill; set its columns on the right.",
    label: "Capture list",
    group: "Rituals",
    description: "A running list, newest first — celebrate success, a log. Each entry is dated; the card shows the newest and finds the rest.",
    config: [
      {
        key: "columnsJSON",
        callout: helpId("design.card.columns"),
        label: "Columns",
        kind: "captureColumns",
        help: "The list's typed columns, as on a Capture card. The day an entry was added shows in a column of its own.",
      },
      {
        key: "shown",
        callout: helpId("design.card.list.shown"),
        label: "Show the newest (entries)",
        kind: "number",
        help: "How many of the newest entries the card and its tile show. “All entries” on the card opens the rest, with a search. Empty shows every entry.",
        placeholder: "10",
      },
    ],
    appBound: ["peopleJSON"],
    seriesBacked: true,
  },
  {
    type: "CaptureRollup",
    label: "Capture rollup",
    group: "Rituals",
    standardContent: "preview",
    standardContentNote:
      "This card merges rows from other boards' capture cards — its content belongs to the sources.",
    description:
      "Rows from Capture cards on other boards, merged into one table — filter to flagged items, act on them at this ritual.",
    config: [
      {
        key: "flaggedOnly",
        callout: helpId("design.card.rollup.flagged"),
        label: "Only show flagged items",
        kind: "boolean",
        heading: "Filter",
        help:
          "Show only rows marked with a ⚑ Flag column. A linked card without a Flag column then contributes nothing.",
      },
      {
        key: "window",
        callout: helpId("design.card.rollup.window"),
        label: "Occurrences",
        kind: "enum",
        options: [
          { value: "current", label: "Current content" },
          { value: "lastN", label: "Last N occurrences" },
        ],
        help:
          "Current content shows what each source card holds now. Last N merges the most recent N meetings' rows (newest wins on carried rows) — for sources that clear between meetings.",
      },
      {
        key: "windowN",
        callout: helpId("design.card.rollup.count"),
        label: "N (occurrences)",
        kind: "number",
        help: "How many recent occurrences Last N sweeps per source (1–50; 3 when blank).",
        placeholder: "3",
      },
      {
        key: "writeMode",
        callout: helpId("design.card.rollup.edit"),
        label: "Editing from this card",
        kind: "enum",
        options: [
          { value: "readonly", label: "Read-only" },
          { value: "unflag", label: "Remove flags only" },
          { value: "full", label: "Full editing" },
        ],
        help:
          "What a row's dialog allows. Changes save straight onto the source board's card.",
      },
    ],
    appBound: [],
    // no policy choice: fixed shared — the live row exists for tiles and
    // close-meeting archives, never as authored content
    policies: [],
    fixedPolicy: "shared",
  },
  {
    type: "CanvasCard",
    label: "Canvas",
    group: "Project management",
    description:
      "A charter / plan-on-a-page: typed, titled fields laid out in a 1–3 column grid — filled in on the card.",
    config: [
      {
        key: "canvasJSON",
        callout: helpId("design.card.canvas"),
        label: "Layout",
        kind: "canvasFields",
        help:
          "The canvas's fields: drag to reorder; each has a type, a title, a width in columns and a height in steps. Field ids key the saved values — restructuring the layout never loses content.",
      },
    ],
    appBound: [],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
    standardContent: "edit",
    designable: true,
  },
  {
    type: "CanvasRollup",
    label: "Canvas rollup",
    group: "Project management",
    standardContent: "preview",
    standardContentNote:
      "This card merges other boards' canvas cards into a portfolio table — its content belongs to the sources.",
    description:
      "The portfolio view: one row per Canvas card on other boards, with the fields you choose as columns.",
    config: [
      {
        key: "writeMode",
        callout: helpId("design.card.portfolio.edit"),
        label: "Editing from this card",
        kind: "enum",
        options: [
          { value: "readonly", label: "Read-only" },
          { value: "full", label: "Full editing" },
        ],
        help:
          "Full editing opens each cell's own field editor; changes save straight onto the source board's canvas. Mini-table fields always edit on their source card.",
      },
    ],
    appBound: [],
    // no policy choice: fixed shared — the live row exists for tiles and
    // close-meeting archives, never as authored content
    policies: [],
    fixedPolicy: "shared",
  },
  {
    type: "HeatmapCard",
    label: "Heatmap",
    group: "Performance",
    description: "Issues pinned onto an image (floor plan, machine photo…).",
    config: [
      {
        key: "image",
        callout: helpId("design.card.heatmap.image"),
        label: "Image",
        kind: "text",
        help: "The background image: a URL or data URI.",
        placeholder: "https://… or data:image/png;base64,…",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["clear", "carry", "shared"],
    defaultPolicy: "carry",
  },
  {
    type: "ProcessMap",
    label: "Process map",
    group: "Problem solving",
    description: "Flowchart, swimlane, SIPOC or value stream map (set by type).",
    config: [
      {
        key: "mapType",
        callout: helpId("design.card.map.type"),
        label: "Map type",
        kind: "enum",
        options: [
          { value: "simple", label: "Simple process map" },
          { value: "swimlane", label: "Swimlane map" },
          { value: "sipoc", label: "SIPOC" },
          { value: "vsm", label: "Value stream map" },
        ],
        help: "A maker setting — there is no in-card selector.",
      },
    ],
    appBound: ["instanceId", "peopleJSON"],
    // a maintained artifact — an empty flowchart each meeting serves nobody
    policies: ["carry", "shared"],
    defaultPolicy: "shared",
  },
  {
    type: "Raci",
    label: "RACI",
    group: "Project management",
    description: "Deliverables × roles responsibility matrix.",
    config: [],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["carry", "shared"],
    defaultPolicy: "shared",
  },
  {
    type: "SkillsMatrix",
    label: "Skills matrix",
    group: "Project management",
    description: "Skills (rows, by category) × people (columns), quadrant discs.",
    config: [],
    appBound: ["instanceId", "peopleJSON"],
    policies: ["carry", "shared"],
    defaultPolicy: "shared",
  },
  {
    type: "MeetingScheduler",
    label: "Meeting scheduler",
    group: "Rituals",
    hidden: true,
    description: "Selectable meeting instances generated from a cadence.",
    config: [
      {
        key: "category",
        label: "Cadence",
        kind: "enum",
        options: [
          { value: "annually", label: "Annually" },
          { value: "quarterly", label: "Quarterly" },
          { value: "monthly", label: "Monthly" },
          { value: "fortnightly", label: "Fortnightly" },
          { value: "weekly", label: "Weekly" },
          { value: "daily", label: "Daily" },
          { value: "shiftly", label: "Shiftly (day + night)" },
        ],
      },
      {
        key: "daysOfWeek",
        label: "Days of week",
        kind: "csvChips",
        help: "Which weekdays the meeting occurs. Empty = every day.",
        placeholder: "Mon, Tue, Wed, Thu, Fri",
      },
      {
        key: "timeOfDay",
        label: "Time",
        kind: "time",
        help: "24h HH:MM — the default. For shiftly, the night meeting is 12 hours later.",
      },
      {
        key: "dayTimes",
        label: "Time by day",
        kind: "kvList",
        help: "Per-weekday times that override the default (weekly, daily, shiftly): Mon → 07:00, Fri → 15:00. The wizard's Cadence step edits the same thing.",
      },
      {
        key: "weekTimes",
        label: "Time by week of month",
        kind: "csvChips",
        help: "Weekly only: 1st..5th occurrence each month, blank = default; a day's own time wins.",
        placeholder: "07:00, , , 15:00",
      },
      {
        key: "daysPrior",
        label: "Days prior",
        kind: "number",
        help: "Window size: how many days before the final date to include.",
        placeholder: "14",
      },
      {
        key: "finalDate",
        label: "Final date",
        kind: "date",
        help: "Latest instance date. Usually bound by the app; empty = today.",
      },
      {
        key: "crewList",
        label: "Places",
        kind: "csvChips",
        help: "Place names in roster order (rostered cadences only).",
        placeholder: "A, B, C, D",
      },
      {
        key: "rosterPattern",
        label: "Roster pattern",
        kind: "text",
        help:
          "Blocks of Days / Nights / Off, cycled, e.g. 2D-2N-5O-2D-3N-4O. Empty = no roster.",
        placeholder: "2D-2N-5O",
      },
      {
        key: "intervalWeeks",
        label: "Every … weeks",
        kind: "number",
        help: "Fortnightly only: the interval in weeks, 2–12 (4 = every four weeks). Empty = 2.",
        placeholder: "2",
      },
      {
        key: "baseStartDate",
        label: "Base start date",
        kind: "date",
        help:
          "Recurrence anchor: the first place's first day shift (rosters), the week an every-N-weeks cadence counts from, or the relative-weekday anchor (monthly+).",
      },
      {
        key: "columns",
        label: "Row columns",
        kind: "csvChips",
        help: "Custom text fields entered per meeting row.",
        placeholder: "Topic, Chair, Notetaker",
      },
    ],
    appBound: ["existingMeetingsJSON", "peopleJSON"],
  },
  {
    type: "LinkCard",
    standardContent: "preview",
    standardContentNote:
      "This card shows another board's card — its content belongs to the source.",
    viewOnly: true,
    label: "Linked card",
    group: "Reference",
    description:
      "Shows a card from another board, read-only — a live window that makes linkages between meetings traceable.",
    config: [
      {
        key: "hideCaption",
        callout: helpId("design.card.link.caption"),
        label: "Hide source caption",
        kind: "boolean",
        help:
          "The card's title names the board and the meeting it comes from. Tick this to leave them out.",
      },
    ],
    appBound: [],
    // no policy choice: the card has no document of its own (policies: []
    // renders an explanatory note instead of the picker)
    policies: [],
  },
  {
    // Standard Documents on the board (docs plan Phase 3) — documents
    // INSIDE the ritual, the part only LeanBoard can do (FR-DI-004).
    type: "DocsCard",
    standardContent: "preview",
    standardContentNote:
      "This card lists live controlled documents from the Documents area — there is no standard content to author.",
    label: "Standard documents",
    group: "Reference",
    description:
      "The area's controlled documents, live from SharePoint — the team's standards on the board they run from.",
    config: [
      {
        // doc-cards plan A: the register's Copy link carries the WHOLE
        // view state (library, organisation and taxonomy filters by
        // term id, search, date windows, columns) — pasting it here is
        // the card's filter UI, and the one source of filter truth.
        key: "docsView",
        callout: helpId("design.card.docs.view"),
        label: "View (paste a Documents link)",
        kind: "text",
        help:
          "In Documents, set the library and filters you want, then ⋮ → Copy link and paste it here — the card shows exactly what the register showed, and keeps working through renames. Blank keeps this card's older text settings working as before.",
        placeholder: "https://apps.powerapps.com/play/…?docview=…",
      },
      {
        key: "docsLibrary",
        callout: helpId("design.card.docs.libraries"),
        label: "Libraries",
        kind: "text",
        help:
          "Display names, comma-separated; blank shows every exposed library. Narrows the pasted view when both are set.",
        placeholder: "Standards, HSEC",
      },
      {
        key: "docsCount",
        callout: helpId("design.card.docs.rows"),
        label: "Rows",
        kind: "number",
        help: "How many documents to show (default 8).",
        placeholder: "8",
      },
    ],
    appBound: [],
    // no policy choice: the card holds no document of its own
    policies: [],
  },
  {
    // Cascaded priorities in the ritual (cascade plan P4, design §8): the
    // org's priority matrix on the board — tile shows vision + objective
    // headings + status edges; focused opens the walk at step 1.
    type: "PrioritiesCard",
    standardContent: "preview",
    standardContentNote:
      "This card shows the org's live priorities from the Priorities area — there is no standard content to author.",
    label: "Priorities",
    group: "Reference",
    description:
      "The org's cascaded priorities — pillars, sub-pillars and each priority's roll-up — walked one objective at a time in the ritual.",
    config: [
      {
        key: "prPlace",
        callout: helpId("design.card.priorities.org"),
        label: "Organisation",
        kind: "place",
        at: { site: "prSite", department: "prDepartment", area: "prArea" },
      },
      {
        // rotation focus (Ben, 2026-08-19): the meeting's rotation topics
        // (from the wizard) each mapped to one or more pillars / sub-pillars
        key: "prTopicMap",
        callout: helpId("design.card.priorities.topics"),
        label: "Rotation focus",
        kind: "topicPillars",
        help:
          "For each meeting topic in this board's rotation, the pillars (or sub-pillars) the card focuses on that week or day. Blank = all pillars. The rotation itself is set in the meeting wizard.",
      },
      {
        key: "prPillar",
        callout: helpId("design.card.priorities.pillar"),
        label: "Pillar filter (no rotation)",
        kind: "pillar",
        idKey: "prPillarId",
        help: "Used only when the meeting has no rotation topic, or the topic has no focus set.",
      },
      {
        key: "prView",
        callout: helpId("design.card.priorities.objectives"),
        label: "Objectives",
        kind: "enum",
        // the stored values are the retired views' names (2026-11-18):
        // "dynamic" was the "Priority only view" = objectives off
        options: [
          { value: "simple", label: "Shown on each priority" },
          { value: "dynamic", label: "Hidden" },
        ],
        help: "Whether each priority carries its objectives as charts when the card is focused.",
      },
    ],
    appBound: [],
    policies: [],
  },
  {
    // Actions Gantt in the ritual (P8, design §2): the org's initiative
    // actions on a timeline, centred on the meeting's week. List | Gantt
    // switch, window presets and filters live inside the card.
    type: "GanttCard",
    standardContent: "preview",
    standardContentNote:
      "This card charts live initiative actions — there is no standard content to author.",
    // renamed from "Actions Gantt" (issue review 2026-12-08, report 7):
    // it can also draw one bar an initiative. A card already on a board
    // keeps the title its board gave it.
    label: "Initiatives Gantt",
    group: "Reference",
    description:
      "The org's initiatives on a timeline: the actions under each, or one bar an initiative across its stages. It can follow the priorities, with a heading for each. Overdue and awaiting-verification states, switchable to a plain list.",
    config: [
      {
        key: "gxInitiatives",
        callout: helpId("design.card.gantt.which"),
        label: "Initiatives",
        kind: "enum",
        options: [
          { value: "all", label: "All in the department" },
          { value: "priority", label: "Only those under a priority" },
        ],
      },
      {
        key: "gxGroup",
        callout: helpId("design.card.gantt.group"),
        label: "Group by",
        kind: "enum",
        options: [
          { value: "none", label: "Not grouped" },
          { value: "priority", label: "Priority" },
        ],
      },
      {
        key: "gxRows",
        callout: helpId("design.card.gantt.rows"),
        label: "Rows",
        kind: "enum",
        options: [
          { value: "actions", label: "Actions under each initiative" },
          { value: "bars", label: "One bar per initiative" },
        ],
      },
      {
        key: "gxPlace",
        callout: helpId("design.card.gantt.org"),
        label: "Organisation",
        kind: "place",
        at: { site: "gxSite", department: "gxDepartment" },
      },
      {
        key: "gxWeeks",
        callout: helpId("design.card.gantt.weeks"),
        label: "Window",
        kind: "enum",
        options: [
          { value: "2", label: "2 weeks" },
          { value: "4", label: "4 weeks" },
          { value: "8", label: "8 weeks" },
          { value: "13", label: "13 weeks" },
          { value: "26", label: "26 weeks" },
          { value: "52", label: "52 weeks" },
          { value: "all", label: "All actions" },
        ],
        help: "Weeks shown, centred on the meeting's week.",
      },
    ],
    appBound: [],
    policies: [],
  },
  {
    // The reminder surface of the flow-free design: overdue and due-soon
    // reviews, derived at read time — never stored (docs plan Phase 3).
    type: "DocHealth",
    standardContent: "preview",
    standardContentNote:
      "This card derives document health live from SharePoint — there is no standard content to author.",
    label: "Document health",
    group: "Reference",
    description:
      "Overdue and due-soon document reviews for this area, derived live — the daily meeting is the reminder.",
    config: [
      {
        key: "docsView",
        callout: helpId("design.card.docs.view"),
        label: "View (paste a Documents link)",
        kind: "text",
        help:
          "In Documents, set the library and filters you want, then ⋮ → Copy link and paste it here — health is judged inside that scope. Blank keeps this card's older text settings working as before.",
        placeholder: "https://apps.powerapps.com/play/…?docview=…",
      },
      {
        key: "docsLibrary",
        callout: helpId("design.card.docs.libraries"),
        label: "Libraries",
        kind: "text",
        help:
          "Display names, comma-separated; blank checks every exposed library. Narrows the pasted view when both are set.",
        placeholder: "Standards, HSEC",
      },
      {
        key: "dueSoonDays",
        callout: helpId("design.card.docs.due"),
        label: "Due-soon window (days)",
        kind: "number",
        help: "Reviews inside this window count as due soon (default 30).",
        placeholder: "30",
      },
    ],
    appBound: [],
    policies: [],
  },
  {
    type: "EscalationViewer",
    standardContent: "preview",
    standardContentNote:
      "This card renders the live actions table — there is no standard content to author.",
    label: "Escalation viewer",
    group: "Action management",
    description: "Actions escalated to this board, grouped by their source card.",
    config: [
      {
        key: "sourcesJSON",
        callout: helpId("design.card.escalation.names"),
        label: "Source boards",
        kind: "objectList",
        help:
          "Friendly names for the source cards, matched by the actions' instance ids.",
        fields: [
          {
            key: "instanceId",
            label: "Instance id",
            kind: "text",
            placeholder: "b-packing",
          },
          {
            key: "label",
            label: "Label",
            kind: "text",
            placeholder: "Packing line board",
          },
        ],
      },
    ],
    appBound: ["peopleJSON", "viewerName", "viewerId"],
  },
];

// Every action-capable card (all but ActionBoard and EscalationViewer, which
// ARE the action surfaces) gains a shared "disable actions" toggle — appended
// last in its Configuration section.
const DISABLE_ACTIONS_FIELD: FieldSpec = {
  key: "disableActions",
  callout: helpId("design.card.noactions"),
  label: "Disable actions",
  kind: "boolean",
  help:
    "Hide the add / raise-action controls so no new actions can be captured on this card. Existing actions stay visible and can still be completed, commented and edited.",
};

const ACTION_CAPABLE = new Set([
  "FiveWhys",
  "Fishbone",
  "FaultTree",
  "SqdpcCard",
  "ConditionsCard",
  "BenefitEffort",
  "RiskMatrix",
  "Raci",
  "SkillsMatrix",
  "ProcessMap",
  "HeatmapCard",
  "AgendaCard",
  "KpiTrendCard",
  "ParetoCard",
  "EmbedCard",
]);
for (const card of CARDS) {
  if (ACTION_CAPABLE.has(card.type)) card.config.push(DISABLE_ACTIONS_FIELD);
}

export function cardSpec(type: string): CardSpec | undefined {
  return CARDS.find((c) => c.type === type);
}

/**
 * The board.policy value a slot should hold after the maker picks (or
 * changes to) `type`: a still-offered current policy is kept; otherwise the
 * type's default is stamped ("" for cards with no policy choice — action
 * surfaces, series-backed cards). Stamping the default explicitly means a
 * per-type default only ever applies to slots created after it existed —
 * existing slots with an unset policy keep the runtime default (carry).
 */
export function policyOnPick(type: string, current: string): string {
  const spec = cardSpec(type);
  if (!spec) return current;
  const offered = spec.policies ?? [];
  if (offered.includes(current as DataPolicy)) return current;
  return spec.defaultPolicy ?? "";
}

/**
 * The registry as JSON — the catalogJSON output. Seeds the board app's card
 * palette and the LTK Card Catalog table, so neither can drift from the
 * installed solution version.
 */
export function buildCatalogJson(): string {
  return JSON.stringify(
    CARDS.map((c) => ({
      type: c.type,
      label: c.label,
      description: c.description,
      actionCapable: ACTION_CAPABLE.has(c.type),
    }))
  );
}
