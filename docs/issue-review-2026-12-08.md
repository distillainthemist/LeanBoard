# LeanBoard Issue Review — 2026-12-08

**The plan document (phase 3), written 2026-12-09.** Source:
`leanboard-issues-2026-12-08.pdf` and `.csv`, 17 reports filed against
production on v0.103.1 (one on v0.102.1), with thirteen screenshots.
Reviewed by `issue-review-prompt.md`, one cluster at a time. The
decisions are Ben's, made on 2026-12-08 and 2026-12-09. **APPROVED by
Ben on 2026-12-09** ("Approve, walk me through the plan as normal"),
the two releases included. Each tranche is walked item by item before
it is built; the walk decisions are recorded under "The walks" below.

## Summary

**Received:** 17 issues. 8 from Sue Vallance (metrics and the cascade),
2 from Kat Stojakovic (a Gantt on a meeting board, three ideas for
actions), 7 from Ben O'Brien.

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 16 | 1 to 16 (16 in two steps, step two not yet decided) |
| Build in part | 1 | 17: the comment tick is built, recurring actions declined, the checklist to the backlog |
| Deferred inside a built issue | 1 | 1: a financial year per metric |

**Causes found:**

1. **A master colour's name is thrown away before the app can read
   it.** The safety cross's reader keeps only a hex value, so a colour
   picked by name is replaced by a fixed one (issue 13).
2. **A card setting's layout rule is overridden by an older rule
   further down the same file,** and unset lists show nothing although
   defaults apply (issue 9).
3. **A metric reaches a priority's tile only from the priority's own
   list of measures,** a rule of v0.101.0. A star on an initiative's
   metric no longer does it, and nothing on screen says so. Production
   also runs the older rule beside it, because "Convert measures" was
   never pressed (issue 2).
4. **A picklist option's meaning is a column with no heading,** a new
   option silently counts as an issue, and a finished metric is marked
   stale for ever (issue 5). A site may remove a master colour the app
   itself paints with (issue 6).
5. **The board overview hides each metric's title** (issue 4), a long
   option label is cut at both ends (issue 3), and the values grid
   repeats the period as a date where the two say the same thing
   (issue 1).
6. **A priority is managed in three places:** a tile menu, an Edit
   form and a popup, with overlap and gaps. Cascading has three doors
   (issues 10, 11). Taking a cascade back has none (issue 8), and
   "Pull priorities" hides a parent once a department has one child
   under it (issue 15).
7. **The Gantt honours grouping in one of its three scopes** (issue
   14), and the Actions Gantt card takes initiatives by department
   only (issue 7).
8. **Priorities waits for six stages of reads, one after another,
   before it paints,** and the Documents warm-up starts during that
   load although it was written to wait for it (issue 16). Which read
   is the slow one is not known: see "What was measured".

**Reversals of earlier decisions, named so they are deliberate:**

- Issue 8 reverses the rule of 2026-08-19 that a cascade sent and live
  is ticked and locked. A sender may now take it back.
- Issues 10 and 11 retire the Edit priority form and the "Cascade to…"
  dialog. The fields move to a Details tab, cascading to the Cascade
  tab.
- Issue 11 moves the place of issue 8's take-back from the Edit form
  (decided 2026-12-08) to the Cascade tab (decided 2026-12-09). The
  rule did not change.
- Issue 12 removes a sub-pillar's own colour from the matrix.
- Issue 1 adds a cadence. D10 (2026-11-24, the calendar year is the
  only period for priorities) stands: a financial year is deferred.
- Issue 2 keeps the one list of measures of v0.101.0. The reporter
  asked for the opposite. The gap is made visible instead.

**Planned releases:** two, both app-only,
**no schema change** in either.

| Release | Tranches | Why split |
|---|---|---|
| First | T1 safety cross, T2 Priorities load step one, T3 metrics | Puts the timing readout in production early, so step two of issue 16 can be decided on numbers |
| Second | T4 the priority popup, T5 the cascade, T6 the Gantt, T7 the comment tick, and step two of issue 16 if decided by then | The popup rebuild is the round's largest item |

Production installs the app and locks older builds at each release.
At the first release it also presses "Convert measures" once, AFTER
the install (issue 2).

**Size:** about 22 days in seven tranches.

## Decision log

| # | Title | Reporter | Type | Decision | Option chosen | Tranche | Status |
|---|---|---|---|---|---|---|---|
| 1 | Date range in metrics KPI cards | Sue | Design gap | Build | Drop the Date row for monthly and annual; add a quarterly cadence. Financial year deferred | T3 | Partially resolved, v0.104.0 |
| 2 | Metrics not showing through on main page | Sue | Defect and design gap | Build | Keep the one list; make the gap visible; find the stale path | T3 | Partially resolved, v0.104.0 |
| 3 | Key metrics display | Sue | Defect | Build | The chip wraps to two lines; new labels limited to 24 characters | T3 | Resolved, v0.104.0 |
| 4 | Metrics board | Sue | Design gap | Build | A caption names every metric in the board overview | T3 | Resolved, v0.104.0 |
| 5 | Status picklist options | Sue | Design gap | Build | "Counts as" heading, a meaning required, "Ends the metric", Complete in the starter list | T3 | Resolved, v0.104.0 |
| 6 | Status picklist metrics colour codes | Sue | Defect | Build | Five master colours cannot be removed and are restored | T3 | Partially resolved, v0.104.0 |
| 7 | Priorities Gantt | Kat | Enhancement | Build | Three settings on the Actions Gantt card | T6 | Resolved, v0.104.0 |
| 8 | Unable to edit who a priority is cascaded to | Sue | Design gap | Build | Take a cascade back: cut the link, remove nothing | T5 | Resolved, v0.104.0 |
| 9 | Safety cross card settings | Ben | Defect | Build | All six parts | T1 | Resolved, v0.104.0 |
| 10 | Objectives tab in priorities popup | Ben | Enhancement | Build | Charts only, and a measures panel | T4 | Resolved, v0.104.0 |
| 11 | Simplify the priorities interface | Ben | Enhancement | Build | The popup becomes the one place | T4 | Resolved, v0.104.0 |
| 12 | Simplification of pillars | Ben | Enhancement | Build | Sub-pillar names inside the pillar header | T4 | Resolved, v0.104.0 |
| 13 | Safety cross | Ben | Defect | Build | The reader keeps the colour's name | T1 | Resolved, v0.104.0 |
| 14 | Action card, Gantt grouping | Ben | Defect | Build | The initiative board Gantt honours grouping | T6 | Resolved, v0.104.0 |
| 15 | Not possible to have multiple child priorities | Ben | Defect | Build | Pull offers "Customise another"; the record is mended | T5 | Resolved, v0.104.0 |
| 16 | Slow load | Ben | Defect | Build, two steps | Step one: warm-up waits, timing readout, reads start together. Step two comes back with numbers | T2 | Partially resolved, v0.104.0 |
| 17 | Potential actions improvements | Kat | Enhancement | In part | 17a declined, 17b backlog, 17c built | T7 | Partially resolved, v0.104.0 |

## Ben's answers (the questions of phase 2)

| Q | Issue | Question | Answer |
|---|---|---|---|
| Q1 | 13 | Tell anyone that existing crosses change colour at the release? | No. No active users yet |
| Q2 | 2 | One window or two when the metric did not show? | One window. It showed only after a browser refresh |
| Q3 | 2 | Has "Convert measures" been pressed in production? | No. Ben holds it until the release |
| Q4 | 6 | Has production removed At risk from its master colours? | Yes, it is gone |
| Q5 | 1 | A financial year per metric? | Ben will discuss it with the reporter. Deferred |
| Q6 | 5 | Should a metric that reaches Complete stop asking for readings? | The middle road: a tick on an option, no fourth meaning |
| Q7 | 15 | Which road refused a second child? | On retest: linking several works. Only "Pull priorities" refuses |
| Q8 | 8 | What happens to what a department holds when a cascade is taken back? | Ben's own rule: the priority stays at the department as it is, unlinked |
| Q9 | 15 | When does a department still show the parent as written? | While it has no priority of its own under it, or still has initiatives linked straight to it |
| Q10 | 16 | When is Priorities slow? | On first open and on Settings and back. Not when switching tabs |
| Q11 | 16 | Measure in production? | Done: see "What was measured" |
| Q12 | 16 | The two-minute test? | Done |
| Q13 | 16 | The Network list on a two-minute return? | Done |
| Q14 | 11 | Where is cascading done? | On the Cascade tab only |
| Q15 | 11 | The least a new priority needs? | The statement only, when added from a column |
| Q16 | 11, 15 | A parent field on Add? | No. The four roads stay and read as two |
| Q17 | 10 | Where are readings typed for a priority's own measure? | From its chart |
| Q18 | 11 | What stays on the tile's menu? | Shortcuts only |
| Q19 | 7 | What did Kat and Alicia want? | Both: grouped by priority, and one bar per initiative, as options on the existing card |

Also from Ben: issue 12 does not keep the sub-pillar's colour. Issue
16's readout is to be "subtle and copyable so I can still use the
app". Issue 17a: "a recurring action is actually a standard task that
would be better served by a different approach".

## What was measured (issue 16, production, 2026-12-09)

| Test | Result | What it shows |
|---|---|---|
| Fresh load | 6 to 12 s, about 350 requests in 10 s, more after | The wait is real |
| Settings and straight back | About 1 s | The metric readings, which run in full on that return, are cheap |
| Settings, two minutes, back | About 6 s, 195 requests | The reads remembered for 60 seconds cost about 5 s |
| Slowest on a fresh load | SharePoint, for RTAL DMS | The Documents warm-up, running during the load |
| Slowest on a two-minute return | Dataverse `$batch`, and the player's telemetry | The app's own reads. The address never names the table |

**A correction kept on the record.** The readings were ranked first
by reading the code, and the test overturned that. No cause is ranked
by reading alone in this plan. The readout names the slow read.

## Clusters and systemic causes

| Cluster | Cause | Issues fixed by fixing it once |
|---|---|---|
| A, metrics | A picklist's meaning is unlabelled and unguarded; the tile's rule is invisible | 1, 2, 3, 4, 5, 6 |
| B, the priority popup | No one place was ever made complete | 10, 11, and the home of 8 and 15 |
| C, the cascade | One child per department on the record; no take-back | 8, 15 |
| D, the safety cross | The reader discards a colour's name; a layout rule is overridden | 9, 13 |
| E, the Gantt | Grouping lives in one scope; the card scopes by department only | 7, 14 |
| Singles | | 12, 16, 17 |

## Implementation briefs

### Issue 13 — the safety cross ignores its master colours

- **Root cause.** `parseStatusCodes` in `controls/SqdpcCard/types.ts`
  keeps a colour only if `parseColor` reads it as a colour, else it
  takes `CODE_FALLBACK_COLOURS[n]`. A master colour's KEY is not a
  colour, so it is replaced before `app/src/cardRegistry.ts` (~495)
  calls `resolvePaletteColor`. Broken since master colours arrived
  (commit `9aa2ede`). The defaults Good and Issue look right by
  accident. No test sends a key through the parser.
- **Change.** The reader keeps the stored name as written. The app
  resolves it against the site's master colours. An older fixed hex
  stays as it is. A code whose master colour has been REMOVED paints
  grey, and the card's settings say "colour removed" beside it.
- **Out of scope.** The fallback list for codes with no colour at all.
- **Acceptance criteria.**
  - Given a status code set to the master colour Flagged, when the
    cross is drawn, then the day paints in the site's Flagged colour.
  - Given the site changes that master colour, when the board is
    reopened, then the cross follows.
  - Given a code saved with a fixed hex before this release, when the
    cross is drawn, then it paints as before.
  - Given a code whose custom master colour was removed, when the
    cross is drawn, then the day is grey and settings say so.
- **Affected components.** `controls/SqdpcCard/types.ts`,
  `app/src/cardRegistry.ts`, `controls/CardSettings/` (the removed
  mark), `app/src/__tests__/cardConfig.test.ts`.
- **Data / schema impact.** None. Existing crosses that stored a key
  change colour at the release, to the colour that was chosen (Q1).
- **Test cases.** The reported scenario; a key through the parser
  (unit); a hex through the parser (unit); a removed key. UAT-RIT-024.
- **Risk & rollback.** Low. One commit.

### Issue 9 — the safety cross's card settings

- **Root cause.** `controls/CardSettings/styles.ts`: the rule of
  2026-11-06 `.ltk-cs-td-long { flex: 1 0 100% }` (line ~219) is
  overridden by `.ltk-cs-td { flex: 1 1 0 }` nine lines later.
  `chipsEditor` in `fields.ts` keeps its hint after a chip is added.
  `objectListEditor` shows no rows when unset, though `DEFAULT_CODES`
  and `DEFAULT_DIMENSIONS` apply.
- **Change, six parts.**
  1. A status code's definition sits on its own full-width line, three
     lines high.
  2. Dimensions are six pick chips, S Q D P C and "+", with a box for
     another letter.
  3. The hint goes once a chip exists.
  4. The default codes Good and Issue show as real rows.
  5. Row hints no longer read as values: Label's hint is "Same as
     code", the icon's hint is empty.
  6. The colour select is wide enough for its longest name.
- **Out of scope.** The six other cards that use the plain chips
  field keep it. Only the hint fix (part 3) reaches them.
- **Acceptance criteria.**
  - Given a new safety cross, when its settings open, then Good and
    Issue are listed as rows and S Q D P C can be picked by a click.
  - Given a status code, when its definition is typed, then the box
    spans the row and shows three lines.
  - Given a row with no label, when it is read, then nothing in it
    looks like a typed value.
- **Affected components.** `controls/CardSettings/styles.ts`,
  `fields.ts`, `registry.ts` (~565), the harness page for card
  settings.
- **Data / schema impact.** None.
- **Test cases.** The reported screens at 1912 wide and at a phone's
  width; the six other chip users unchanged. UAT-RIT-025.
- **Risk & rollback.** Low. Part 3 touches a shared field.

### Issue 16 — Priorities is slow to load (step one)

- **Root cause.** Measured, not ranked: see "What was measured".
  Known by code: `priorities/prioritiesScreen.ts` (~292 to ~476)
  awaits six stages in sequence before it paints. `main.ts` (~445)
  starts `warmDocsCaches` on `requestIdleCallback` with a four-second
  limit; a browser is idle while it waits on the network, so the walk
  starts during the first screen's load, against its own comment.
- **Change, three parts.**
  1. **The warm-up waits** for a signal that the first screen has
     finished its own loading, then for idle. It still runs once a
     session and still never raises an error.
  2. **A timing readout** on Priorities, for super admins only. One
     small muted figure at the end of the toolbar, for example
     "6.2 s". A click opens a small list: each stage, its seconds and
     its request count, with Copy. It never covers the screen or holds
     up the load (Ben: subtle and copyable).
  3. **The independent reads start together.** After the first stage,
     the manager lookup, the whole-table reads and the cascade run
     side by side; the readings follow the initiatives, the own
     readings follow the cascade. What is read does not change.
- **Out of scope, held for step two.** Asking for less on a named
  read; painting before the tallies arrive; showing the last picture
  on a return. Step two is brought to Ben as its own decision with
  the readout's production numbers.
- **Acceptance criteria.**
  - Given a fresh start on Priorities, when the Network list is read,
    then no SharePoint request starts before Priorities has painted.
  - Given a super admin, when Priorities has loaded, then a figure in
    seconds shows in the toolbar and its list can be copied.
  - Given anyone else, then nothing of the readout shows.
  - Given the same data, when Priorities loads, then every tile,
    tally and chart is as before.
- **Affected components.** `app/src/main.ts`,
  `priorities/prioritiesScreen.ts`, a small timing module beside
  `docs/timing.ts` (shared marks, no SDK), `style.css`.
- **Data / schema impact.** None.
- **Test cases.** The three production tests repeated after the
  release, by Ben; the readout's totals agree with a stopwatch; a
  failed read in one stage still paints the rest. Unit tests for the
  stage summary. UAT-PRI-028.
- **Risk & rollback.** Low to medium. Part 3 changes order: a read
  that quietly relied on an earlier one would show as a blank. Each
  part is its own commit.

### Issue 6 — a removed master colour paints grey

- **Root cause.** `ragPaletteKey` (`priorities/model.ts`) maps a
  state to a master colour key, and painters fall back to grey when
  the site's list lacks it. The editor (`paletteBlock`,
  `screens/settings.ts`) lets every entry be removed. Production
  removed At risk (Q4).
- **Change.** Good, At risk, Issue, Flagged and Neutral cannot be
  removed. They can be renamed and recoloured. A list that lacks one
  gets it back at its default when read. Info and custom colours stay
  removable.
- **Out of scope.** A colour of its own for each picklist option. The
  reporter's wish is met by choosing what each option counts as.
- **Acceptance criteria.**
  - Given production's list without At risk, when the release is
    installed, then At risk dots paint amber with nothing done by
    hand.
  - Given the master colours editor, when Good is looked at, then it
    has no remove control.
- **Affected components.** `shared/palette.ts`,
  `screens/settings.ts`, palette tests.
- **Data / schema impact.** None. The missing entry is restored on
  read and saved on the next edit.
- **Test cases.** The reported grey dot; a list missing two keys;
  "Reset to defaults". UAT-SET-032.
- **Risk & rollback.** Low.

### Issue 5 — what a picklist option means

- **Root cause.** The option model is three-state (`OptionState`,
  `controls/KpiTrendCard/tracking.ts`). Its column has no heading in
  two of three editors and says "Means" in the third. A new option
  defaults to red. Nothing ends a metric.
- **Change.**
  - The column is headed "Counts as" in all three places: an
    initiative's metric, a priority's own metric, a standalone KPI
    card. The word can change at the walk.
  - A new option starts with no meaning. The metric cannot be saved
    until every option has one.
  - An option can be ticked "Ends the metric". While the latest
    reading is that option, no stale mark shows.
  - No fourth meaning.
  - "Complete" joins the starter list: counts as On track, ticked to
    end the metric.
  - A standalone KPI card shows its starter options as real rows.
- **Out of scope.** A colour per option; a Complete state of its own.
- **Acceptance criteria.**
  - Given a new option with no meaning, when Save is pressed, then it
    is refused and the option is marked.
  - Given a metric whose latest reading is an option ticked "Ends the
    metric", when a period passes with no reading, then no stale mark
    shows.
  - Given a new picklist metric, when its options are read, then
    Complete is among them.
- **Affected components.** `controls/KpiTrendCard/tracking.ts`,
  `app/src/improvement/optionsEditor.ts`, `metricsList.ts` (~426),
  `staleMark.ts`, `controls/CardSettings/registry.ts`.
- **Data / schema impact.** None. The tick is a new field in stored
  JSON: an older build drops it on save, so older builds are locked.
- **Test cases.** The reported confusion; an existing metric saved
  before the release opens and saves unchanged. UAT-IMP-021,
  UAT-IMP-022, UAT-RIT-026.
- **Risk & rollback.** Low to medium: three editors must agree.

### Issue 3 — a long option label is cut at both ends

- **Root cause.** `.app-ir-metric-state` (`style.css` ~5513) centres
  one line and hides the overflow on both sides.
- **Change.** The chip wraps to two smaller lines, then ends in "…".
  A new option label is limited to 24 characters, with a count.
  Existing longer labels are kept.
- **Take or leave, for the walk.** The values grid cuts long labels
  too. Not reported.
- **Acceptance criteria.** Given the label "Support needed from
  group", when the initiative row is drawn, then it reads from its
  first letter.
- **Affected components.** `style.css`,
  `improvement/initiativeRow.ts`, `optionsEditor.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reported label; a 60-character label saved
  earlier. UAT-IMP-023.
- **Risk & rollback.** Low.

### Issue 4 — metrics are unnamed in the board overview

- **Root cause.** `shared/ui/baseCss.ts` (~633) hides every title
  strip inside a tile, and each metric's name lives in its strip
  (`improvement/metricsCard.ts` ~240).
- **Change.** In the board overview each metric carries a small
  caption with its name, and a star when it is a key metric. The
  empty state there drops its second sentence.
- **Acceptance criteria.** Given a Metrics card with eight metrics in
  the overview, then each chart is named and none overlaps.
- **Affected components.** `metricsCard.ts`, `baseCss.ts`,
  `style.css`.
- **Data / schema impact.** None.
- **Test cases.** The reported board; one, four and eight metrics in
  the harness. UAT-IMP-024.
- **Risk & rollback.** Low.

### Issue 1 — the date row, and a quarterly cadence

- **Root cause.** The values grid (`improvement/vdt/grid.ts` ~325)
  draws a Period row and a Date row for every cadence. For monthly
  and annual the date adds nothing. There is no quarterly cadence
  (`Cadence` in `vdt/model.ts`).
- **Change.**
  - The Date row goes for monthly and annual.
  - A quarterly cadence: calendar quarters, shown as "Q1 26", eight
    to a page. The stale mark fires five working days after a quarter
    ends. The chart axis and the cadence selects in the three metric
    forms follow.
- **Out of scope, deferred.** A financial year per metric (Q5).
  Quarters are calendar quarters only.
- **Acceptance criteria.**
  - Given a monthly metric, when its values are opened, then one
    header row shows.
  - Given a quarterly metric, when a reading is entered for Q4 26,
    then it is stored against that quarter and charted once.
- **Affected components.** `vdt/model.ts` (`bucketKey`),
  `gridModel.ts` (`PAGE_BUCKETS`), `grid.ts`, `staleMark.ts`,
  `readWindow.ts`, the chart axis, three metric forms. About a dozen
  files handle a cadence.
- **Data / schema impact.** None. An older build does not know the
  cadence, so older builds are locked.
- **Test cases.** The reported grid; a quarter across the year
  change; date math by calendar fields. UAT-IMP-025, UAT-IMP-026.
- **Risk & rollback.** Medium: a cadence touches many files. Unit
  tests for every `bucketKey` branch.

### Issue 2 — a starred metric does not reach the priority's tile

- **Root cause.** Two things.
  - By design since v0.101.0: a priority shows only its own list of
    measures (`objectiveValues`, `measures.ts`). A star on an
    initiative no longer adds one. Production runs the older rule
    beside it for unconverted priorities (Q3).
  - A defect, unproven: in one window the metric showed only after a
    browser refresh (Q2). Known gap: `metricState` in
    `prioritiesScreen.ts` (~317) is built once at open, and
    `reloadInitiatives` does not rebuild it.
- **Change.**
  - The tranche STARTS by reproducing the refresh case on dev with
    timed steps, and fixes what is found, the `metricState` gap
    included. If the stale path proves large, it comes back to Ben
    before it is built.
  - The Initiatives tab of the popup marks which key metrics are on
    the tile, and offers "Add to measures" while there is room.
  - Starring a metric on an initiative under a priority offers once:
    "Show it on the priority's tile too?"
- **Out of scope.** Returning to the older rule.
- **Acceptance criteria.**
  - Given a metric added to a priority's measures, when the popup is
    closed, then the tile shows it with no browser refresh.
  - Given an initiative's key metric not on the tile, when the
    Initiatives tab is read, then it says so and offers to add it.
- **Affected components.** `prioritiesScreen.ts`, `lifecycle.ts`,
  `measures.ts`, the initiative metric editor.
- **Data / schema impact.** None.
- **Non-software step.** Production presses "Convert measures" once,
  after the first release is installed.
- **Test cases.** The reporter's case: one starred KPI on an
  initiative under a priority. UAT-PRI-029, UAT-PRI-030, UAT-PRI-031.
- **Risk & rollback.** Medium: the cause of the refresh case is not
  yet known.

### Issue 11 — the popup becomes the one place

- **Root cause.** Each feature was added where it was easiest. The
  tile menu (`openCardMenu`, `prioritiesScreen.ts` ~1843) holds ten
  entries. The popup's ⋮ (`lifecycle.ts` ~1133) holds seven, and its
  Edit closes the popup. The Edit form (`priorityDialog`,
  `dialogs.ts`) holds the fields and the cascade ticks. A separate
  "Cascade to…" dialog does the same as the ticks.
- **Change.**

  | Part | What it becomes |
  |---|---|
  | Details tab, new | Statement, short description, owner, start year, planned end, sub-pillar by year, notes. Edited in place with one Save. Read-only for people who cannot manage the priority |
  | Cascade tab | The only place to cascade, take a cascade back and link a parent |
  | Add priority | The statement only, from a column. Sub-pillar, year and owner take defaults, shown as one muted line that can be changed. It saves and the popup opens on Details. From the toolbar the sub-pillar is a second required field |
  | Customise | The same short form with the parent's statement filled in. One word, "Customise", on all three roads that start from the parent |
  | Popup ⋮ | Complete, Archive, Move back to proposed, Delete, Customise, Drop, Extend to the year |
  | Tile menu | Add action, Move up, Move down, and Extend to the year while the tile shows its review flag |
  | Retired | The Edit form and the "Cascade to…" dialog |

- **For the walk, not decided alone.** Where Details sits in the tab
  order. What happens on leaving the tab with unsaved changes.
- **Out of scope.** A parent field on Add (Q16). The Initiatives,
  Actions, Commentary, Charter and History tabs.
- **Acceptance criteria.**
  - Given a manager with the popup open, when the statement is
    changed on Details and saved, then the popup stays open and the
    tile behind it follows.
  - Given a column on the matrix, when Add is pressed and a statement
    typed, then the priority is saved under that sub-pillar and its
    popup opens on Details.
  - Given someone who cannot manage the priority, when Details is
    opened, then every field is read-only.
  - Given a tile's menu, then it holds the shortcuts and no more.
- **Affected components.** `priorities/lifecycle.ts`, `dialogs.ts`,
  `prioritiesScreen.ts`, `style.css`, the phone layout of the popup.
- **Data / schema impact.** None.
- **Test cases.** Every field of today's Edit form changed from
  Details; the sub-pillar by year across a year change; a proposal's
  Accept and Decline unchanged. UAT-PRI-032 to UAT-PRI-035. Every
  existing UAT case that names the Edit form or the "Cascade to…"
  dialog is rewritten in the same commits (`docs/uat/priorities.md`
  has six such lines; the count is confirmed at the walk).
- **Risk & rollback.** Medium. The round's largest item. Built
  before issues 8 and 15 so they are built once.

### Issue 10 — the Objectives tab

- **Root cause.** One tab does four jobs: the list of measures, Add
  measure, the definition of own measures, and their readings
  (`measuresTab.ts`, `ownMetricsTab.ts`). The charts come last.
- **Change.**
  - Objectives shows one chart per measure and nothing else.
  - An own measure's chart keeps "Update values" in its title strip.
    A referenced measure's chart shows "Open initiative" there.
  - A "Measures" button at the top, for people who manage the
    priority, opens a panel: the list and its order, Add measure, and
    the definition of own measures. It closes back onto the charts.
  - With none set: "No measure set" and the button.
- **Carried over unchanged.** The limit of four measures. Issue 2's
  "Add to measures" on the Initiatives tab.
- **For the walk.** The older-rule version of the tab (`lifecycle.ts`
  ~1484) is left alone this round and removed in a later release,
  once production has pressed "Convert measures".
- **Acceptance criteria.**
  - Given a priority with three measures, when Objectives opens, then
    three charts show and no list or form.
  - Given a manager, when a measure is removed in the panel and the
    panel closed, then the chart is gone at once.
  - Given a reader, then no Measures button shows.
- **Affected components.** `measuresTab.ts`, `ownMetricsTab.ts`,
  `lifecycle.ts`.
- **Data / schema impact.** None.
- **Test cases.** UAT-PRI-036, UAT-PRI-037.
- **Risk & rollback.** Low to medium.

### Issue 12 — a subtler sub-pillar

- **Root cause.** Every sub-pillar is drawn as a full coloured header
  (`app-cp-colhead`, `prioritiesScreen.ts` ~1539), whether or not its
  pillar has more than one.
- **Change.** The sub-pillar bar goes. Each pillar's header carries
  its sub-pillars' names in small faint text along its lower edge,
  one over each column. No label where a pillar has one sub-pillar;
  that name stays in the column's tooltip and in Settings. The health
  check score moves to the top right of its column. The TV view and
  the PDF poster follow. The sub-pillar's own colour is not kept.
- **Acceptance criteria.**
  - Given a pillar with two sub-pillars, then both names read inside
    its header, over their columns.
  - Given a pillar with one, then no name shows.
  - Given the darkest pillar colour in use, then the faint text meets
    the contrast the app's other text meets.
- **Affected components.** `prioritiesScreen.ts`, `style.css`,
  `pdfPoster.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reported matrix; health scores on; the poster.
  UAT-PRI-038.
- **Risk & rollback.** Low.

### Issue 15 — several child priorities under one parent

- **Root cause.** `pullCandidates` (`priorities/model.ts`) hides a
  parent once the department has a child. Linking several by the
  Cascade tab works (Q7). The assignment row holds ONE
  `childPriorityId`, and `relinkParent` (`store/priorities.ts` ~266)
  overwrites it.
- **Change.**
  - "Pull priorities" still offers a parent already customised there,
    marked "1 here already", with "Customise another". "Adopt as-is"
    is offered only while the department has none.
  - The parent's Cascade tab lists every child, read from the
    children themselves.
  - Unlinking one child keeps the rest.
  - The assignment row keeps the department's status and no longer
    stands for a single child.
  - The tranche starts by reproducing the overwrite on dev.
  - Q9: a department shows the parent as written while it has no
    priority of its own under it, or still has initiatives linked
    straight to it.
- **Acceptance criteria.**
  - Given a department with one child under a parent, when Pull is
    opened, then the parent is offered with "Customise another".
  - Given two children under a parent, when one is unlinked, then the
    other stays listed on the parent's Cascade tab.
- **Affected components.** `model.ts`, `store/priorities.ts`,
  `lifecycle.ts` (the Cascade tab).
- **Data / schema impact.** None.
- **Test cases.** The reported case; roll-up counts with two
  children. UAT-PRI-039, UAT-PRI-040.
- **Risk & rollback.** Medium: the roll-up reads the same links.

### Issue 8 — taking a cascade back

- **Root cause.** By the rule of 2026-08-19 a cascade sent and live
  is ticked and locked (`cascadeTargetList`, `dialogs.ts`). The
  receiving side has three ways out. The sending side has none.
- **Change. Taking a cascade back cuts the link and removes
  nothing.** Done by unticking the department on the Cascade tab.

  | The department's state | What follows |
  |---|---|
  | Waiting to answer | The request is withdrawn |
  | Customised, one copy or several | Every copy stays as the department's own priority, with no parent |
  | Adopted as written | The department gets its own copy: statement, short description, sub-pillar, years, and the department's owner. Its initiatives (the `inPart` rule) move to that copy. Not copied: the parent's measures, commentary, charter, history, actions |
  | Completed | Stays locked |
  | Declined or parked | Unchanged |

  One confirmation on Save names each department and what follows. A
  history entry is written. A message is offered, never sent by
  itself. Whoever may cascade may take back. Write order: make the
  copy, move the initiatives, cut the link.
- **Out of scope.** Removing anything from a department.
- **Acceptance criteria.**
  - Given a department that adopted a priority as written and has two
    initiatives under it, when it is unticked and confirmed, then the
    department holds its own priority with those two initiatives, and
    the parent no longer lists the department.
  - Given a completed cascade, then its tick cannot be changed.
  - Given a failure after the copy is made, then no initiative is
    left pointing at a priority that is not there.
- **Affected components.** `lifecycle.ts`, `store/priorities.ts`,
  `orgPart.ts`, `stepMessage.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reported case, every department under one site
  ticked by mistake; each row of the table. UAT-PRI-041 to
  UAT-PRI-043.
- **Risk & rollback.** Medium. Several writes in order.

### Issue 14 — the Gantt ignores grouping on an initiative board

- **Root cause.** `controls/ActionBoard/editor.ts` offers the group
  select on the Gantt and passes `groups`. An initiative board mounts
  the Gantt in the "initiative" scope (`cardRegistry.ts` ~1465), and
  `improvement/gantt.ts` (~550, ~806) honours `groups` only in the
  "board" scope.
- **Change.** The initiative board's Gantt honours grouping, with
  folding group rows and counts, and keeps its Stages row. The group
  select is hidden in the priority popup's Gantt, which does not
  group.
- **Acceptance criteria.** Given an initiative board grouped by
  issue, when Gantt is chosen, then the bars sit under a row for each
  group.
- **Affected components.** `improvement/gantt.ts`,
  `controls/ActionBoard/editor.ts`, `priorities/actionsTab.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reported board; a unit test for grouped rows in
  the initiative scope. UAT-IMP-027.
- **Risk & rollback.** Low to medium.

### Issue 7 — the Actions Gantt card follows the priorities

- **Root cause.** The card (`improvement/ganttCard.ts`) takes every
  active initiative of the board's site or department, and draws
  actions under each. It cannot follow the priorities or draw an
  initiative as one bar.
- **Change.** Three settings, each defaulting to today's behaviour.

  | Setting | Choices |
  |---|---|
  | Initiatives | All in the department, or only those under a priority |
  | Group by priority | Off, or a heading row for each priority in the matrix's order |
  | Rows | Actions under each initiative, or one bar per initiative across its stage target dates, with the stages as bands and its actions opening by the caret |

- **For the walk.** An initiative linked to two priorities shows
  under its primary only. The card's name, "Actions Gantt".
- **Acceptance criteria.**
  - Given a board whose card is set to follow the priorities, then
    only initiatives under a priority of the board's department show,
    under a row for each priority.
  - Given "one bar per initiative", then each initiative is one bar
    from its first stage to its last target date.
  - Given a card whose settings were never changed, then it draws as
    before.
- **Affected components.** `ganttCard.ts`, `gantt.ts`,
  `controls/CardSettings/registry.ts` (~1181).
- **Data / schema impact.** None. Card settings only.
- **Test cases.** UAT-RIT-027, UAT-RIT-028.
- **Risk & rollback.** Medium: a second level of grouping in one
  component. Built with issue 14.

### Issue 17c — tell the assignees about a comment

- **Root cause.** A comment on an action tells no one. "Message about
  this action" (`actions/message.ts`) does, but is a separate step.
- **Change.** Beside a new comment, a tick "Tell the assignees" sends
  it by Teams through the existing sender.
- **Out of scope.** Mentions; email; a chat thread per action.
- **Acceptance criteria.** Given the tick on, when a comment is
  saved, then each assignee other than the writer gets it in Teams
  with a link to the action.
- **Affected components.** The action dialog's comments,
  `actions/message.ts`.
- **Data / schema impact.** None.
- **Test cases.** UAT-ACT-018.
- **Risk & rollback.** Low. Sending needs a second account to see:
  likely Partially resolved until seen in production.

## Non-software actions

| # | Action | Owner | Due |
|---|---|---|---|
| 2 | HOLD "Convert measures" in production until the first release is installed, then press it once | Ben | At the first release |
| 1 | Ask the reporter which metric needs a financial year | Ben | Before the next round |
| 7 | Tell Kat the Actions Gantt card exists today and can go on her board now | Ben | Now |
| 16 | Repeat the three timing tests in production after the first release and copy the readout | Ben | After the first release |
| 17 | Reply to Kat: comments and "Message about this action" exist; recurring work is being designed as its own feature | Ben | With the answers |
| All | Lock older builds at each release | Ben | At each release |

## Deferred and declined

| # | What | Decision | Reason | Revisit trigger |
|---|---|---|---|---|
| 17a | Recurring actions | Declined | A recurring action is a standard task and needs its own design | A design for standard tasks. Backlog line: "Standard tasks: design the concept" |
| 17b | A checklist inside an action | Backlog | Needs more work; to be designed beside standard tasks | The same design |
| 1 | A financial year per metric | Deferred | Ben to discuss with the reporter | Her answer |
| 16 | Step two: ask for less, or paint first | Not yet decided | The slow read is not named | The readout's production numbers |
| 3 | Long labels cut in the values grid | Take or leave at the walk | Not reported | The walk of T3 |

## Tranches (each walked before it is built)

| Tranche | Issues | Size | Release |
|---|---|---|---|
| T1 | 13, then 9 | 1.5 days | First |
| T2 | 16, step one | 1.5 days | First |
| T3 | 6, 5, 3, 4, 1, then 2 | 5.5 days | First |
| T4 | 11, 10, then 12 | 7 days | Second |
| T5 | 15, then 8 | 3.5 days | Second |
| T6 | 14, then 7 | 3 days | Second |
| T7 | 17c | 0.5 day | Second |

T4 comes before T5 so the cascade work is built once, on the Cascade
tab. T6 and T7 depend on nothing and can move.

## The walks

### Tranche 1 — issue 13, then issue 9 (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| 13 | The built-in codes Good and Issue point at the master colours Good and Issue by name, not at a fixed green and red. An untouched cross follows a site's recoloured master colours from the release | Choice 1 |
| 9 | Dimensions: the chosen letters in a row in drawing order, the unused ones offered under them, one click each, and a box for another letter. Not six fixed switches, which would have taken the order away | Choice 1 |

Settled at the walk without a question, none objected to: the "+"
chip reads "+ safety cross"; dimensions never set show S Q D P C as
chosen; the last dimension and the last status code have no remove
control; four codes at most; the six other cards with a letters box
get only the hint fix.

**As built.**

- `shared/palette.ts`: `PROTECTED_PALETTE_KEYS` (good, atrisk, issue,
  flagged, neutral), `paintPaletteColor` (name to colour: the site's,
  a colour written in full, the toolkit's own for a protected name,
  grey for a removed name) and `paletteColorRemoved`. Issue 6 in T3
  builds on the same list.
- `controls/SqdpcCard/types.ts`: the reader keeps a colour as written;
  `resolveStatusCodes(codes, palette)` is the one place a name becomes
  a colour. `DEFAULT_CODES` name `good` and `issue`.
- `controls/CardSettings`: `suggest`, `otherMaxLength`, `defaultItems`
  and `defaultRows` on a field's spec; the colour select says "Colour
  removed"; the definition rule moved below the rule that overrode it.
- A typed letter is stored as a capital, as the offered ones are.
- **One gap until T3.** A site list that lacks At risk (production)
  paints a code named `atrisk` in the toolkit's amber, and the select
  names it "At risk", but the list itself gets the entry back only
  with issue 6. Same release, so no one sees the gap.
- Harness page `app/harness/sqdpcsettings.html`: a cross with codes by
  name, one removed, one in full, beside a cross with nothing set.
- Tests: eight in `cardConfig.test.ts`; `mounterWiring.test.ts` follows
  the new resolver. UAT-RIT-024, UAT-RIT-025.

**Test walk (dev, Ben, 2026-12-09).**

| # | Test | Result |
|---|---|---|
| 1 | A third code set to Flagged paints the site's Flagged colour | Pass |
| 2 | Both crosses follow recoloured master colours | Pass |
| 3 | O1: the cross fills its overview tile with a one-line legend; definitions show when opened (dev `v0.103.1-4-g0342af7`) | Pass |
| 4 | Dimensions as chips: defaults shown, add, remove, a typed letter, the last one kept, drawing order | Pass |
| 5 | Status codes: Good and Issue as rows, the definition on its own line, no example hints, colour names whole, the last row kept | Pass |

All five passed. Tranche 1 is built and tested on dev, unreleased.

**Observed item O1 (Ben, during test 2): definitions crowd the cross
out of its board overview tile.** Not from this build: there since
definitions arrived on 2026-11-06. Under 560 px the legend is stacked
and its full height, every definition included, is taken from the
letters, down to the 5 px a tile allows. Ben chose option A, added to
this tranche: **in a board overview tile the legend is one line under
the letters, swatch, label and count, and the definitions are not
drawn; they show when the card is opened.** Built as `legendRail` in
`controls/SqdpcCard/types.ts` (tested) and three rules in the card's
styles. Left alone, not reported: an OPENED card in a narrow box has a
milder form of the same squeeze. UAT-RIT-025 step 6.

### Tranche 2 — issue 16, step one (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| The warm-up waits | Its signal is the app's own: the first screen mounted, then no read travelling for a second and a half, then idle. Not a call from each screen, and not skipped for people who never open Documents | Choice 1 |
| The readout | One line a READ, slowest first, with seconds, rows and a "remembered" mark. Not six stages, which the reordering mostly removes and which would name a stage, not a read | Choice 1 |
| The reads start together | Built this round, not held for production's numbers | Choice 1 |

**As built.**

- `app/src/store/reads.ts`: reads counted in and out by `allWhere`
  and `firstWhere` (store/dv.ts), and by hand in `latestSeriesCell`.
  `quietVerdict` is the rule: at least one read back since asked, none
  travelling for 1.5 s, with a ceiling of 30 s. `whenFirstScreenLoaded`
  is what `main.ts` waits on before the warm-up, then idle. A screen
  that fails to load holds nothing up. On an iPhone, which has no idle
  call, the warm-up starts as soon as the reads are quiet.
- `priorities/prioritiesScreen.ts`: the manager, the five tables and
  the nine set-up reads start at once; the readings start when the
  initiatives and boards are in; the priorities start when the company
  in view is known. The code that works out the starting site moved
  above the table reads. Nothing else moved.
- `priorities/loadTiming.ts`: the marks, the order, the copy text.
  The figure sits left of ⋮ in both toolbars, for super admins, never
  on a card mount. Its list opens through the shared `openPopover`.
- **A limit to know when reading it.** A read's seconds run from when
  it was asked for to when it came back. With the reads started
  together that includes time spent queued behind the others. "Rows"
  is blank where a count means nothing. A read served by a store's
  own memory, below the screen's, shows a tiny time and no mark.
- Checked in the Priorities harness: the screen's text is identical,
  character for character, before and after the reordering; the
  figure and its list show for a super admin and not for a plain user.
- Tests: ten in `loadTiming.test.ts` (the list, the copy text, the
  quiet rule). UAT-PRI-028.
- **Not measurable in the harness:** the gain. The harness answers in
  a tenth of a second. Dev and then production say what it is.

**Test walk (dev `v0.103.1-6-g333143b`, Ben, 2026-12-09).**

| # | Test | Result |
|---|---|---|
| 1 | The figure left of ⋮, its list, and the screen unchanged behind it | Pass |
| 2 | Settings and straight back: a smaller figure, reads marked "remembered", Copy pastes as columns | Pass |
| 3 | No SharePoint request starts until the first screen is drawn; Documents still opens promptly | Pass |
| 4 | No figure on a board's Priorities card, in the executive summary, or under View as; back for a super admin | Pass |

All four passed. Tranche 2 is built and tested on dev, unreleased.

**The first real numbers (dev, Ben's two pastes, test 2).**

| | Fresh open | Settings and back |
|---|---|---|
| To first paint | 2.0 s | 0.5 s |
| Slowest read | Your manager, 1.6 s | Priorities' own readings, 0.3 s |
| Every table read | 0.4 s or less | 0.0 s, remembered |

On dev the fresh open waited on the directory's manager lookup, not on
a table: 1.6 of the 2.0 seconds, and the screen waits for it before it
draws. It is the first named candidate for step two. **Not acted on:**
one measurement, on dev, where the tables are tiny (28 cascade rows,
five initiatives). Production's list decides, as agreed. Seen in the
pastes and left alone: a read served by a store's own memory
(Initiatives on the fresh open, the manager on the return) shows 0.0
with no "remembered" mark.

### Tranche 3 — issues 6, 5, 3, 4, 1, 2 (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| 6: the five in the editor | No × on Good, At risk, Issue, Flagged, Neutral; hovering the row's key says why. Also from the code check: the restore sits at the one read in `store/config.ts`, in the colour's usual place; an emptied name on one of the five is saved under the toolkit's name; the × tooltip on other colours says cards paint grey and say "Colour removed" | Choice 1 |
| 5: the standalone KPI card | Heading "Counts as", the four starter options as real rows, a new row blank and outlined and not offered for a reading until it has a meaning, NO "Ends the metric" tick (the card has no stale mark, and card settings cannot refuse a save). From the code check: three editors are three pieces of code, so the metric form moves onto the shared `renderOptionsEditor`; headings Option / Counts as / Ends the metric; existing metrics untouched, Complete joins new picklists only | Choice 1 |
| 3: the values grid | Layout unchanged; hovering a picklist cell shows the whole label. From the code check: one chip draws in three places (initiative row, priority tile, executive summary) and all three get the two smaller lines and a hover with the whole label; short labels draw as today; the 24 limit has a count in the two in-app forms and none in the KPI card's settings; existing longer labels are kept | Choice 1 |
| 4: where the caption sits | Its own line above each chart, in the overview tile only: the name, a star for a key metric, cut at the END with "…", the whole name on hover. Cadence and last reading stay in the opened card. The empty state in a tile reads "No metrics on this initiative yet" | Choice 1 |
| 1: what a quarter is called | "Oct–Dec 26" in the grid, the year on the first quarter only on the chart axis. CHANGES the label agreed in phase 2 ("Q1 26"): a year starting in January, April, July or October has the same four quarter spans and only their numbers differ, and Q5 (a financial year) is still open. The Date row goes for monthly, quarterly and annual and stays for shift, daily and weekly. Quarterly is offered in the metric form, a value driver's settings and the KPI card's settings; it ranks between monthly and annual | Choice 1 |
| 2: how far the mend goes | The popup path is mended, AND a Priorities tab fronted again after an initiative or a reading changed in this window re-reads its metrics in the background and repaints, no spinner. Another person's change still needs a reopen. Certain from the code: the tile's metric values are built once at open; a mounted tab is never told of a change elsewhere; a reading's write raises no signal. Unknown: which the reporter hit. Dev is converted, so the replay is in the harness, under both rules | Choice 1 |

**As built.**

- **Issue 6.** `withProtected` (`shared/palette.ts`) puts a missing
  protected colour back in its usual place; the one reader
  (`store/config.ts`) and the editor both go through it. The editor
  draws no × on the five, with the reason on the key's hover; an
  emptied name on one of them is saved under the toolkit's name
  (`protectedLabel`). The × on other colours, and the note above the
  list, now say what happens: grey, "Colour removed". UAT-SET-032.
- **Issue 5.** The rules are `improvement/optionsModel.ts`; the ONE
  editor is `optionsEditor.ts`, and the metric form's hand copy is
  gone. `ends` travels on a metric's options, a driver's tracking and
  a reading's display; `metricValueOf` and the Metrics card drop the
  stale mark while the latest reading ends the metric. The KPI card:
  `blank` and `maxLength` on a card-settings column, four
  `defaultRows`, and `parseCardTracking` leaves out an option that
  counts as nothing. UAT-IMP-021, UAT-IMP-022, UAT-RIT-026.
- **Issue 3.** The chip's text sits in a span of its own: one line cut
  at the END for a short label, two smaller lines for one over twelve
  characters (`chipLabelLong`), the whole label on hover. The grid's
  picklist cell carries the label as its hover. The limit is 24, with a
  count while typing; a longer saved label keeps its own length.
  UAT-IMP-023.
- **Issue 4.** `.app-mc-cap`, drawn only inside `.ltk-tile`. The empty
  state's second half is hidden there. Harness page
  `metricstile.html`: one, four and eight metrics, and the opened card.
  UAT-IMP-024.
- **Issue 1.** `quarterly` in `shared/schema/buckets.ts` (span, step,
  floor of eight, `quarterLabel`), in the driver and own-metric
  cadences, the page size, the read window, the stale type, the KPI
  card's settings and its reader. `hasDateRow` decides the Date row.
  UAT-IMP-025, UAT-IMP-026.
- **Issue 2.** `refreshMetrics` in `prioritiesScreen.ts` re-reads the
  initiatives, boards, saved cards and readings and refills the same
  maps; `reloadInitiatives` calls it. `store/changes.ts` gains
  `onTabFronted` / `tabFronted` (the hub calls it), `changeStamp` and a
  `readings` topic that every write of a reading bumps
  (`store/series.ts`). The key metric line is `keyMetricMarks` drawn
  under each row of the popup's Initiatives tab. The offer is
  `priorities/tileOffer.ts`, asked from `editDetails.ts` for the
  metrics an edit starred (`newlyStarred`, `tileOffers`); it bumps a
  `priorities` topic so the Priorities screen re-reads its cascade.
  UAT-PRI-029, UAT-PRI-030, UAT-PRI-031.

**The replay of report 2 (harness, 2026-12-09).** The Priorities
harness now seeds an initiative with two metrics under a priority on
the older rule and one on the one list.

| Steps | Old screen code | New |
|---|---|---|
| Popup → Initiatives → ⋮ → Edit details → star the second metric → Save | The tile still shows one chart. Reproduced | The tile shows both, no refresh |
| The same save, answering "Add to measures" | not applicable | The converted priority's tile shows the metric |
| A star written elsewhere, then the tab fronted | not applicable | Unchanged until fronted, then both charts |

So the once-built values WERE a cause, proven. Whether the reporter
hit that path or the other tab is still unknown; both are mended.

**Deviations from the walk, and effects to know.**

| # | What | Why |
|---|---|---|
| 1 | The caption in an overview tile has NO hover | Overview tiles are inert by a deliberate rule (nothing in one takes the pointer). A long name is cut at its end and reads whole in the opened card |
| 2 | An existing standalone KPI card with no options of its own now offers Complete as a fourth option | Its rows and what the card draws must be the same four. Its readings are untouched |
| 3 | The chart axis names every other quarter | A quarter's label is twice a month's width and eight collided |
| 4 | The star's tooltip no longer says it headlines the priority's Objectives | Since v0.101.0 it does not. The old words promised what the reporter then waited for |
| 5 | A fourth thing re-read on fronting: the cascade, when a measure was added through the offer | Without it the offer's result was not on the tile until a reopen |

**Checked in the harness:** the options editor and its refusal; the
KPI card's settings (`kpisettings.html`); the chip with a 25-character
and a 60-character label; the captions; the quarterly and monthly
grids; the replay above. **Not seen running:** the master colours
editor (no harness page holds Settings), and a tab switch in the hub.

Tests: 1,992 pass (34 new). Typecheck, root typecheck and the four
gates clean. 311 UAT cases compile.

**Observed item O2 (Ben, during test 3): the metric form asks for
numbers a picklist does not have.** Not from this build: the form ran
Name, Unit, Rows, Plan, Lower limit, Upper limit, Tracking, and showed
all of them whatever the tracking. The value driver's settings already
hid Unit and the grid rows for a driver that is not a number. Ben chose
choice 1, added to this tranche: **Tracking is the second field, under
Name. For good / bad and a picklist the form shows no Unit, Rows, Plan,
limits or direction line, and Options sits straight under Tracking.
Such a metric is saved with no unit, plan or limits** (`numbersFor`,
`templateModel.ts`, tested). Switching Tracking back before saving
brings back what was typed. Covers an initiative's metric and a
priority's own measure, which share the form. Checked in the harness.
UAT-IMP-021 step 1.

**Test walk (dev, Ben, 2026-12-09; tests 1 to 3 on `v0.103.1-8-g094fa3a`, the rest on `v0.103.1-9-gc270c2f`).**

| # | Test | Result |
|---|---|---|
| 1 | The five master colours have no ×, say why on hover, and keep a name when emptied | Pass |
| 2 | A picklist option counts as something: the starter four, the refusal, older metrics untouched | Pass |
| 3 | A reading that ends the metric stops the stale mark, and a later reading brings it back | Pass |
| 4 | O2: the metric form shows the number fields only for a value against a target | Pass |
| 5 | A value driver's picklist uses the same options editor | Pass |
| 6 | A standalone KPI card leaves out an option until it counts as something; Quarterly is offered | Pass |
| 7 | A long option label reads from its first letter in three places; the limit of 24 | Pass |
| 8 | Metrics are named in the board overview | Pass |
| 9 | No Date row for monthly; a quarterly metric named by its months, in the grid and on the chart | Pass |
| 10 | The tile follows a change made on another tab, and from the popup | Pass |
| 11 | The Initiatives tab says which key metrics are on the tile; "Add to measures" | Pass |
| 12 | Starring a metric asks once, and the tile follows the answer | Pass |

All twelve passed. Tranche 3 is built and tested on dev, unreleased.
Test 10 was the part seen only simulated before: a real tab switch in
the hub. **To UAT, unseen:** the restore of a removed At risk (dev's
list has it; production shows it at the release), and a star on an
initiative linked only to a priority the person does not manage (a
super admin manages them all).

**The first release is ready on Ben's word:** tranches 1 to 3, app
only, no schema.

### Tranche 4 — issues 11, 10, 12 (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| 11: where Details sits | Initiatives, Actions, Commentary, Objectives, **Details**, Cascade, Charter, History. The popup still opens on the tab last used; a priority just added opens on Details. From the code check: Reopen leaves the tile menu with the rest (the popup's header keeps its Reopen button); seven UAT lines name the Edit form or "Cascade to…", not six | Choice 1 |
| 11: leaving Details with unsaved changes | Switching tabs keeps what was typed, and the Details tab carries a small mark while unsaved. Leaving the popup, or choosing an action from ⋮, asks once with the app's own Save / Discard / Cancel (`promptUnsaved`, and the leave guard that also holds back the release notice) | Choice 1 |
| 10: the older-rule tab | Left exactly as it is; removed in a later release once production has pressed "Convert measures". From the code check: a referenced measure has NO chart on the tab today (a line of text and an Open link), so its chart is new work, about half a day not counted; the chart card's read-only rule is card-wide and becomes per chart; a measure whose metric or initiative has gone is not drawn and shows in the panel with its reason | Choice 1 |
| 10: what the Measures panel is | In the tab's own space: "Measures" swaps the charts for the panel and "Done" swaps back, the button in the same place. No dialog on a dialog. The list already saves as it goes, so the panel has no Save | Choice 1 |
| 12: how far "the colour is not kept" goes | Retired EVERYWHERE: the matrix bar goes, and the popup's chip, the executive summary's strip, the poster and the shared picture paint the PILLAR's colour. The swatch leaves sub-pillar rows in Settings. Stored colours stay in the data. Names: small and faint along the pillar header's lower edge, wrapping to two lines then "…"; none for a lone sub-pillar; the health score is its own piece top right of its column (a button cannot sit in a button); a click on a name filters to the pillar. The phone shows the walk and has no bar to change | Choice 1 |

**As built.**

- **Issue 12** (commit `787b344`). `headerNames` and `pillarColour`
  in `priorities/model.ts`. The matrix places the pillar's bar and,
  for a pillar with several sub-pillars, a strip in the grid's second
  row that reads as the same block; the health score is its own grid
  item over its column. The picture moved to `snapshotSvg.ts` so it
  can be tested. Text on a pillar's colour is `textOn` everywhere, the
  poster included (`posterInk`), so a light pillar colour now reads
  dark. The Settings swatch shows on pillars only. UAT-PRI-038.
- **Issue 10** (commit `8fa2c4d`). `measuresTab.ts` has two views in
  one space. `chartedMeasures` (`measures.ts`) decides what is drawn;
  the charts are ONE Metrics card over own and referenced measures,
  which gained `sites`, `readOnlyFor`, `noteFor` and `titleActionFor`,
  and the chart a `titleAction`. A referenced measure's readings are
  located through its initiative's board. `ownMetricsTab` takes
  `charts: false` for the panel. UAT-PRI-024 rewritten, UAT-PRI-036,
  UAT-PRI-037.
- **Issue 11.** `mountPriorityFields` (`dialogs.ts`) is the one set of
  fields, drawn whole on the Details tab and short in
  `shortPriorityDialog` (Add, Customise). `priorityDialog` and
  `cascadeDialog` are deleted. In the popup: `details` holds the
  draft across tab switches, `leaveOk` asks with `promptUnsaved`,
  `close(after)` and `guarded(run)` put every way out behind it, and
  the app's leave guard is held while the popup is open. The Cascade
  tab has the ticks and Send. The tile menu is Add action, Move up,
  Move down, and Extend while flagged. The popup's ⋮ is Complete,
  Archive, Move back to proposed, Delete, Customise, Drop, and Extend
  while flagged. Twelve existing UAT cases reworded; UAT-PRI-032 to
  UAT-PRI-035.

**Deviations from the walk, and effects to know.**

| # | What | Why |
|---|---|---|
| 1 | "Add from a column" is the toolbar's ＋ Priority after a column has been clicked, as today. No button was added to each column | An earlier decision keeps empty cells blank and the toolbar's button the one road. The short form asks for the sub-pillar when no column is in hand |
| 2 | The muted defaults line is not editable in the form | The popup opens on Details the moment the form is saved, and everything on the line is changed there |
| 3 | A customised copy's short description is changed on Details, not in the form | The short form holds the statement only. The description is still copied from the parent (Q12 of 2026-12-02) and is on screen, editable, straight after |
| 4 | A proposal's header lost its "Edit…" button | Its wording is changed on Details, like any priority's |
| 5 | The popup's tab strip scrolls sideways on a narrow popup | Eight tabs do not fit a phone's width. Seven already did not |
| 6 | A chart from an initiative names that initiative under its title | Without it two measures of the same name from two initiatives could not be told apart |
| 7 | The old "take a cascade back" is NOT in this tranche | It is issue 8, tranche 5. Today's Cascade tab still lists what was sent, with Re-send |

**Checked in the harness:** the header at two and three sub-pillars,
its filter and the Settings swatch; the Objectives tab with an own and
a referenced measure, and the panel; Details (every field, one Save,
the dot, the prompt on ✕, Cancel and Save); the short Add with and
without a column; Customise from a waiting cascade; cascading from
the tab; both menus, with Extend in a year past the planned end; the
read-only Details as a plain user. **Not seen running:** a pillar
with ONE sub-pillar (the seed has none), the health score in the
header (the harness has no health checks), the poster as a PDF, the
popup on a phone, and a route change with unsaved Details.

Tests: 2,008 pass. Typecheck, root typecheck and the four gates
clean. 318 UAT cases compile.

**Observed item O3 (Ben, during tranche 4 test 4): "Done" and "Add
measure" were stacked.** From this build: the swap button had a row
of its own above the panel's head. Fixed the same day: in the panel
"Done" ends the head row, beside "Add measure"; over the charts
"Measures" keeps its place at the top right. Seen in the same
screenshot and fixed with it: a measure row's ⋮ lay over "This
priority", because the shared kebab is placed for a tile's corner
(there since v0.101.0). It now sits in the row, after where the
measure comes from.

**Observed item O4 (Ben, before tranche 4 test 5): the button's blank
row over the charts.** From this build. Of four placements Ben chose
the first, and named the button: **"Edit objectives" sits at the right
end of the popup's tab strip, shown only while Objectives is fronted
and only to those who can arrange the measures. The charts start
straight under the tabs.** Under 900 px, where the tabs fill the
strip, the tab's own slim row holds it instead. The panel is
unchanged: one row with "Measures", the count, "Add measure" and
"Done". The popup hands the tab a slot (`toolsHost`,
`.app-cp-ov-tabtools`). Sentence case, as the app's labels are.

**Observed item O5 (Ben, tranche 4 test 5): Details left the right half
of the popup empty.** From this build: the fields were one column,
capped at 640 px. Of four layouts Ben chose the first: **two columns.
Left, the wider: Statement, Short description, Notes. Right: Owner,
Start period and Planned end side by side, then the Sub-pillar year by
year. Save at the bottom right.** A full 300-character description now
shows whole and Notes have four lines. One column under 900 px. The
read-only view uses the same two columns. `mountPriorityFields` hands
its fields out by name (`parts`) so the tab lays them out.

**Observed item O6 (Ben, tranche 4 test 7): "too obscure the clicking
on a pillar then add priority … the pillar should always be
selectable."** This REVISES Q15 of phase 2 (the least a new priority
needs was "the statement only, when added from a column"). Built the
same day: **a new priority's short form always shows the Sub-pillar,
required. The column last clicked is offered as the choice when there
is one; with none it is blank. The muted line gives the year and the
owner.** Customise is unchanged: the copy sits under its parent's
sub-pillar, named in the muted line, as a re-parented priority always
takes its parent's (programme D9). `askSubPillar` on the fields.
Deviation 1 above (no button in each column) no longer matters: the
column is not how a sub-pillar is chosen.

**Observed item O7 (Ben, tranche 4 test 9): the Cascade tab.** "Working
OK", and a request for a critical review: use the full width, set the
parent apart, and stop showing the same thing twice. Found: two lists
of the same orgs (ticks, then symbols); two ways to re-send; locked
ticks that said nothing; an unheaded parent whose statement was a
tooltip; status as ✓ ⏸ ⏳ ✕ with no key; half the width unused. Also
found: the symbol list held orgs the tick list never did (a pull from
further down). Ben chose the first of three layouts: **two headed
sections across the popup. Left: "Cascaded from", the parent's org and
its statement in full as a link, then Change parent and Unlink. Right:
"Cascaded to", ONE row an org under Children, Peers and Pulled from
below — a tick, the org, its owner, its status in words, its reason,
and the org's own customised priority as a link — with Send at the
foot.** The Re-send link is gone: ticking a row on hold or declined
and pressing Send is the one way. Someone who cannot send sees only
the orgs that hold or answered it. The rule is
`priorities/cascadeRows.ts` (six tests); `cascadeTargetList` is
deleted. **Built for tranche 5:** unticking a sent row is where taking
a cascade back goes (report 8), and several children at one org are
several lines under its row (report 15). UAT-PRI-039.

**O7, second pass (Ben, the same day): "the look and feel of the parent
side aligned with the child side", and the parent's short
description.** "Cascaded from" is now the same bordered card as the
list: the parent's org as its head band, then one row with the
statement as a link, the owner, and the short description. "Unlink"
and "Change parent…" sit at the foot to the right, as Send does.

**Test walk (dev, Ben, 2026-12-09 to 10; builds `v0.103.1-14-g2412aa2` to `v0.103.1-20-g6fcf6f4`).**

| # | Test | Result |
|---|---|---|
| 1 | One header a pillar: names inside it, the wrap, the filter | Pass |
| 2 | The health score in the header, the pillar's colour in the popup and summary, the poster, no swatch on sub-pillars | Pass |
| 3 | Objectives shows one chart a measure; Update values and Open initiative | Pass |
| 4 | The Measures panel; a measure that cannot be drawn; a reader | Pass, with O3 |
| 5 | Details: every field, one Save, the popup stays, the tile follows | Pass, after O4 and O5 |
| 6 | Leaving Details with unsaved changes | Pass |
| 7 | Add asks for the statement and the sub-pillar | Pass, after O6 |
| 8 | Customise is one word on three roads, and lands on Details | Pass |
| 9 | Cascading on the Cascade tab | Pass, after O7 (two passes) |
| 10 | The tile menu and the popup's ⋮; Extend while flagged; Reopen in the header | Pass |
| 11 | Read-only Details, Objectives and Cascade; the popup when narrow | Pass |

All eleven passed. Tranche 4 is built and tested on dev, unreleased.
Five observed items came out of the walk and were built in it: O3
(Done beside Add measure), O4 ("Edit objectives" in the tab strip), O5
(Details in two columns), O6 (the sub-pillar always there to choose
when adding, which revises Q15), O7 (the Cascade tab as two matching
cards with one list). Seen running for the first time in the walk: the
health score in the header, the poster, the popup when narrow.

**Open with Ben:** dev holds tranches 1 to 4. Either one release of
all four, or the first release as planned, cut from the tranche 3
commit `988dda5`.

### Tranche 5 — issues 15, 8 (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| 15: an org with several children in "Cascaded to" | One row for the org, reading Customised, with each of its own priorities as a link on its own line; an org that holds the parent as written and also has its own reads Accepted with them listed the same way. From the code check: unlinking the child the org's record points at DELETES the whole record even when another child remains (worse than the overwrite the plan named); "adopted as written" is read in five places as "accepted and no child named", which is wrong with several children, so whether an org has its own version is read from the children themselves | Choice 1 |
| 8: the department's own actions on an adopted priority | They MOVE to the department's copy, with its initiatives. Not in the plan, which said the parent's actions are not copied: these are the department's, filed under the parent and that department, and after a take-back they would show on no priority. Also from the code check: the copy goes through the same function Customise uses (the standing rule that one road copies a priority); nothing moves an initiative between priorities today; the foot's button reads "Send" for sends alone and "Save" once a take-back is in play, with one confirmation naming each department | Choice 1 |

**As built.**

- **Issue 15.** `ownVersions` and `holdsAsWritten`
  (`priorities/model.ts`) are the ONE rule for whether an org has its
  own version of a priority or holds it as written, read from the
  children themselves. Five readers moved onto it: `prioritiesForOrg`
  (which also takes Q9's "work still linked straight to it"),
  `spreadOf`, `canLinkInitiative`, `ownBelow`'s adopters, and the
  Cascade tab's list. `childPriorityId` is still written and decides
  nothing. `recordAfterUnlink` keeps the org's record while another
  version remains; `relinkParent` and `deletePriority`
  (`store/priorities.ts`) go through it. `pullCandidates` offers a
  parent the org already customised; the list marks it "N here
  already" and the button reads "Customise another…". The list's row
  carries every child. UAT-PRI-040.
- **Issue 8.** A sent row can be unticked (`takeable`), except a
  completed one. `takeBackOutcome` and `takeBackWords`
  (`cascadeRows.ts`) say what follows at each org; `planTakeBack` reads
  the org's initiatives (the `inPart` rule) and its actions on the
  priority; `applyTakeBack` writes in order: the copy, the moves, the
  org's own versions released, then the link cut. `copyForOrg` is the
  one function that copies a priority, used by Customise too. A
  `takenback` event on both sides and a `takenback` message, offered.
  UAT-PRI-041 to UAT-PRI-043.

**The replays (harness, 2026-12-09).**

| Steps | Old code | New |
|---|---|---|
| Two of an org's priorities linked under one parent | The parent lists ONE, the second. Reproduced | Both listed, one row |
| The second unlinked | The org reads "Not sent" while the first is still under the parent. Reproduced | Still Customised, with the first |
| Pull at an org that customised a parent | not offered | Offered, "1 here already", "Customise another…", Adopt greyed |
| Take back from an org that holds it as written, with 1 initiative and 1 action on it | no way to do it | The org has its own priority with no parent; the initiative's link and the action are on it; the parent reads "Not sent"; history written |
| Take back from an org with its own version | no way | The version stands alone; its history says so |
| Take back a request not yet answered (a proposed pull) | no way | Withdrawn |

**Effects to know.**

| # | What | Why |
|---|---|---|
| 1 | The message is not offered when the only person to tell is the sender | The existing rule for every step message. As a super admin who also owns the org below, you will not see it on dev |
| 2 | A copy made by a take-back, and one made by Customise, now carries the parent's year-by-year sub-pillar moves | One copy function. Before, a customised copy took only the parent's sub-pillar, and the form asked again for a later year |
| 3 | An org that has its own version and no record of the parent is listed under "Pulled from below" | The old fault deleted such records. The list reads the children, so they show |
| 4 | A take-back that fails part-way at an org says so and leaves the cascade in place there | Nothing is cut until everything else is written. A retry may then make a second copy at that org, which would need deleting by hand |
| 5 | A confirmation's note now keeps its line breaks, app-wide | The take-back's one question lists an org per line. No other note has line breaks |

**Checked in the harness:** everything in the table above. **Not seen
running:** Q9's rule on the matrix (an org with its own version AND an
initiative still linked straight to the parent shows both), a
completed cascade's locked tick, and a take-back from several orgs at
once.

Tests: 2,021 pass. 323 UAT cases.

**Test walk (dev `v0.103.1-23-g37250c0`, Ben, 2026-12-09).**

| # | Test | Result |
|---|---|---|
| 1 | Several of an org's priorities under one parent: Pull offers "Customise another", one row lists them, one survives the other's unlinking | Pass |
| 2 | Take back from an org that holds it as written: its own copy, with its initiative and action moved | Pass |
| 3 | A send and two take-backs in one Save, with one question: a request withdrawn, a version released | Pass |
| 4 | Q9: an org shows the parent as written while an initiative is still linked straight to it | Pass |
| 5 | What cannot be taken back, and who may | Pass |
| 6 | The receiving org's side; adopt again; link the copy back; the last version deleted | Pass |

All six passed. Tranche 5 is built and tested on dev, unreleased. Seen
running for the first time in the walk: Q9 on the matrix, and a send
with two take-backs in one Save. Ben confirmed test 6's step: an
org's hold on a parent goes with its last version and does not fall
back to holding it as written.

### Tranche 6 — issues 14, 7 (walked 2026-12-09, built the same day)

| Item | Decision | Ben |
|---|---|---|
| 14: the group select in the priority popup's Gantt | Hidden there: that Gantt already groups its rows by initiative. From the code check: the narrow list fallback is flat on an initiative board too, and is grouped with the chart; grouped by status draws no group rows, as now | Choice 1 |
| 7: an initiative linked to two priorities | Under its primary only; if the primary is not on the board's org's matrix, under the first of its priorities that is. From the code check: the card draws a band only where there are rows, so an initiative with no open action is not drawn today; "a priority" is one on the board's own org's matrix this year, its own and those held as written; with Group by priority on and All chosen, initiatives under none come last under "Not under a priority" | Choice 1 |
| 7: the card's name | RENAMED "Initiatives Gantt" (was "Actions Gantt"): it fits both modes, actions under initiatives or initiatives as bars. A card already on a board keeps the title its board gave it; the chooser, the settings heading, the description and the UAT case change. Ben to tell Kat the new name | Choice 2 |
| 7: an initiative with no stage dates, in "one bar per initiative" | Its row is drawn with no bar, reading "No stage dates"; its actions still open by the caret. From the code check: a stage has a target END date only, so a bar starts at the initiative's creation date and each stage's band runs from the day after the stage before it | Choice 1 |

**As built.**

- **Issue 14.** `groupedRows` and `drawGroups` in
  `improvement/gantt.ts` draw the kanban's columns as group rows for
  the board scope AND the initiative scope, which keeps its Stages row
  above them; the narrow list is grouped the same way.
  `setGanttGroups(false)` on the action board's editor, called by the
  priority popup's Actions tab, hides the group select over a Gantt
  that has rows of its own. UAT-IMP-027.
- **Issue 7.** The rules are `improvement/ganttPriorities.ts`:
  `priorityOf` (its primary, else its first link on the org's matrix),
  `underAPriority`, `priorityGroups`, and `initiativeBar` (a segment a
  stage, from the day the initiative was made). The Gantt takes
  `priorityGroups` and `initiativeBars` in its org scope. The card
  (`ganttCard.ts`) reads three settings, `gxInitiatives`, `gxGroup`
  and `gxRows`, and works out the org's priorities in the matrix's
  order only when one asks for them. The card is "Initiatives Gantt"
  in the chooser. UAT-RIT-027, UAT-RIT-028.

**Checked in the harness** (`ganttcard.html`, four panels): the card
as it always drew; grouped by priority with "Not under a priority"
last; one bar per initiative under the priorities, with an initiative
that has no open action still drawn and one with no stage dates saying
so; an initiative board's Gantt grouped by issue under its Stages row.

**Effects to know.**

| # | What | Why |
|---|---|---|
| 1 | In "one bar per initiative" an initiative with no open action is on the card | That is the point of the mode. In the other mode it is still left out, as before |
| 2 | An initiative's bar starts on the day it was made | A stage has a target end date and no stored start |
| 3 | A priority's heading counts initiatives; an initiative's row counts actions | Each counts what sits under it |
| 4 | If the priorities cannot be read, the card draws every initiative ungrouped | A failed read never blanks the card |

**Not seen running:** the card itself on a board, since the harness
mounts the Gantt directly: the three settings in card settings, the
matrix's order worked out from real pillars, and the rename in the
chooser.

Tests: 2,032 pass. 326 UAT cases.

**Tranche 6 test walk.**

| # | Test | Result |
|---|---|---|
| 1 | An initiative board's Gantt follows the board's grouping (issue 14) | Pass 2026-12-09, with observed item O8 |
| 1b | O8 re-test on dev v0.103.1-27-g0f71b44: the tools row clean at every width; no group select over the popup's Gantt | Pass 2026-12-09. The group select in his first picture was the earlier build |
| 2 | The untouched card draws as before; "Initiatives Gantt" in the chooser; the three settings at their defaults (issue 7) | Pass 2026-12-09 |
| 3 | Group by priority: headings in the matrix's order, each initiative once under its primary, "Not under a priority" last; only those under a priority (issue 7) | Pass 2026-12-09 |
| 4 | One bar per initiative: stages in their colours, the current one outlined, actions by the caret, no open action still drawn, "No stage dates", All fits every bar (issue 7) | Pass 2026-12-09 |

Four of four, with O8. Tranche 6 is tested on dev v0.103.1-27-g0f71b44.

**Observed item O8 (Ben, tranche 6 test 1): the tools row over the
priority popup's Gantt.** "In Gantt mode, the top bar is a little
messed up." His picture: the Gantt's ⋮ under its range buttons, Add
action alone on a third row at the left, the selects standing lower
than the view switch.

- **Cause.** Whether the Gantt's controls share the row with Add action
  or take the row under it was GUESSED from two fixed widths (960 px in
  the card's styles, 1,070 px in the app's when the Gantt carries its
  own assignee select). The row's real need depends on what is in it:
  the group select, the assignee select, the kebab's padding. In the
  band between the guess and the need, nothing stacked: the slot shrank,
  its controls wrapped INSIDE it, and Add action fell to a row below.
  Not new in this round; any card in that band of widths showed it.
- **Fix (a defect against the 2026-11-12 decision, so no new choice
  was put to Ben).** `fitToolsRow` in `controls/ActionBoard/editor.ts`
  MEASURES the row: everything at its natural width on one line, added
  up, against the width the row has. It runs when the row's width
  changes and when the Gantt redraws its controls. One row when it
  fits; else the controls take the row below, right-aligned, and Add
  action keeps the top right. On one row the controls never wrap inside
  their slot. Both width rules are gone. UAT-RIT-012 step 6 rewritten.
- **Checked in the harness** (`priorityactions.html`, the popup's
  Actions tab): thirteen widths from 870 px to 1,330 px, down and back
  up. One row from 1,045 px, two rows under it, the flip both ways, at
  no width a wrapped control or a third row.
- **One thing his picture shows that the build should not:** the group
  select ("Not grouped") over the popup's Gantt. Build 26 hides it
  there, and the harness on the same code shows none. Either his player
  was still on the earlier build for that step, or the hosted app
  differs from the harness. Step 4 of test 1 is re-issued on the new
  build to settle it.

### Tranche 7 — issue 17c (walked and built 2026-12-09)

Checked against the code first: not built; a comment is staged in the
action dialog and saved with the action's own Save; the Teams sender
and the link rule are the ones "Message about this action" uses.

| # | Decision | Ben's choice |
|---|---|---|
| 1 | Who is told | Choice 1: the assignees AND the person who raised the action, never the writer. The tick reads "Tell the others". Wider than the plan, which said the assignees only: with those alone, the only assignee's progress update told nobody |
| 2 | What the action shows afterwards | Choice 1: a faint line on the comment itself, "Told <names> in Teams". No second comment row |

**As built.**

- **The rule.** `commentAudience` in `shared/schema/actions.ts`: the
  assignees, then the raiser (`createdBy`), never the writer, each
  once. Supporters are not told.
- **The tick.** In the action dialog's comment box
  (`buildCommentField`, `shared/ui/actionUi.ts`): under Add, beside the
  box, off each time, hidden when the rule names nobody. Its hover
  names who will be told. A comment added with it on reads "the others
  will be told" until Save. What is left in the box at Save goes by the
  tick as it stands.
- **The send.** After the dialog's commit, through a host hook
  (`setActionCommentTeller`, as the message panel's):
  `actions/commentTell.ts` sends ONE Teams message for the sitting's
  ticked comments by `sendNotifyTeams`, with the same link rule as
  "Message about this action".
- **The mark.** `ActionComment.told` (`who`, `how`), saved inside the
  comment: no schema change. Written through `upsertActions` after the
  send. `mergeComments` keeps the mark whichever copy carries it, so
  the dialog's own save landing second cannot drop it. An edit keeps
  it and sends nothing.
- **When it does not go.** The comment is saved first, always. A
  notice then says so: "The comment is saved, but nobody was told"
  with Teams' reason, or names anyone the app holds no address for.
- UAT-ACT-018. 18 new tests (`commentTell.test.ts`).

**Deviations from what was said in the walk.**

| # | Said | Built | Why |
|---|---|---|---|
| 1 | "The dialog says who was not told" | A notice after the dialog has closed | The action is saved and the dialog closed before the send starts, so a slow Teams never holds the Save |
| 2 | "On the same row as the Add button" | Under the Add button, beside the comment box | The comments sit in the dialog's narrow column; beside Add, the tick took a third of the box's width. It still has no row of its own |

**Effects to know.**

| # | What | Why |
|---|---|---|
| 1 | A NEW action being raised has no tick | Its row does not exist until the first save, so there is nothing to mark. "Message about this action" is held back the same way |
| 2 | Several ticked comments in one sitting go as one message | One Save, one message |
| 3 | Someone assigned by name only, with no account, cannot be told and is not counted | There is no address to send to |
| 4 | Send back and Endorse send a ticked comment too | They save the comments as Save does |

**Checked in the harness** (`actiondlg.html`, a stub sender): the
tick's place and hover; a ticked and an unticked comment in one
sitting, one sent; the mark on the comment after; a ticked comment
left in the box; no tick with nobody to tell or on a new action.

**Not seen running:** a real Teams message. It needs a second account
on dev, so this goes to production as Partially resolved until an
assignee or raiser there says it arrived.

**Tranche 7 test walk** (dev v0.103.1-33-gd59b9cd; build 32 went to dev
over the shell chunk's size ceiling, by a static import in `main.ts`,
and was replaced by 33 before any test).

| # | Test | Result |
|---|---|---|
| 1 | The tick: its place, its hover, none with nobody to tell or on a new action | Pass 2026-12-09 |
| 2 | A ticked and an unticked comment in one sitting; nothing sent before Save; the mark on the comment after | Pass 2026-12-09 (the first real send on dev) |

**Observed item O9 (Ben, tranche 7 test 3): the comment box.** "My only
issue is the comments box is too small. Put the check box and add
button underneath." Built as asked, no choices: where the tick shows,
the box takes the whole width of the comments column and is a line
taller; the tick (left) and Add (right) share ONE row under it. Where
there is no tick (a new action, nobody to tell), Add stays beside the
box as it always was: a row for Add alone would break the rule of no
row for a single control. This replaces deviation 2 above. Seen in the
harness. UAT-ACT-018 step 1 rewritten.

| # | Test | Result |
|---|---|---|
| 3 | On dev v0.103.1-36-gbe53a8d: the box at full width with the tick and Add on one row under it (O9); an edit keeps the mark and sends nothing; a ticked comment left in the box is saved and sent | Pass 2026-12-09 |

Three of three, with O9. **Delivery:** Ben's pass did not say whether a
message was seen to arrive on a second account, so it is recorded as
NOT CONFIRMED. Report 17c stays Partially resolved until he, or
someone in production, says a message arrived.

**All seven tranches are walked, built and tested on dev**
(v0.103.1-36-gbe53a8d, app-only, no schema). Nothing is released.

## Close-out (Phase 4, 2026-12-09)

**Released as v0.104.0 on 2026-12-09** at Ben's word ("Choice 1, cut
the release"): ONE release of all seven tranches, app-only, no schema;
Utilities unchanged. The plan had two releases; by the time the last
tranche was tested everything stood on one build, so one release
carries exactly what was tested. The answers are in
`issue-resolutions-2026-12-08.csv`, one row per report.

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | Partially resolved | v0.104.0 | Y, Ben on dev, T3 | The chart axis names every other quarter. A financial year per metric is deferred, as decided |
| 2 | Partially resolved | v0.104.0 | Y on dev, T3 tests 10 to 12; replayed on the old code. N in production: Convert measures not yet pressed | A fourth re-read on fronting (the cascade); the star's tooltip no longer promises the Objectives tab |
| 3 | Resolved | v0.104.0 | Y, Ben on dev, T3 | None |
| 4 | Resolved | v0.104.0 | Y, Ben on dev, T3 | The caption has no hover in an overview tile |
| 5 | Resolved | v0.104.0 | Y, Ben on dev, T3 | An existing standalone KPI card with no options of its own gains Complete. O2: Tracking moved under Name |
| 6 | Partially resolved | v0.104.0 | Y for the protected five. N for the restore of a removed At risk (dev never lost it) | None |
| 7 | Resolved | v0.104.0 | Y, Ben on dev on a real board, T6, four of four | The card is renamed "Initiatives Gantt" (Ben's choice in the walk) |
| 8 | Resolved | v0.104.0 | Y, Ben on dev, T5, six of six | Unseen: a completed cascade's locked tick |
| 9 | Resolved | v0.104.0 | Y, Ben on dev, T1, five of five | O1 added: a one-line legend in a board overview tile |
| 10 | Resolved | v0.104.0 | Y, Ben on dev, T4 | O3, O4: "Edit objectives" in the tab strip; Done beside Add measure. The older-rule tab is left until production converts |
| 11 | Resolved | v0.104.0 | Y, Ben on dev, T4, eleven of eleven | No Add button in each column. O5 two columns; O6 sub-pillar always chosen (revises Q15); O7 the Cascade tab rebuilt |
| 12 | Resolved | v0.104.0 | Y, Ben on dev, T4 | None |
| 13 | Resolved | v0.104.0 | Y, Ben on dev, T1 | None |
| 14 | Resolved | v0.104.0 | Y, Ben on dev, T6 | O8: the tools row over a Gantt is measured, not guessed from a width |
| 15 | Resolved | v0.104.0 | Y, Ben on dev, T5; replayed on the old code | None |
| 16 | Partially resolved | v0.104.0 | Y for step one, Ben on dev, T2, four of four | Step two not decided: production's readout first |
| 17 | Partially resolved | v0.104.0 | Y for 17c on dev, T7, three of three. N for delivery: no second account said a message arrived | Told: the assignees AND the raiser (wider than the plan). The failure notice shows after the dialog closes. O9: the box at full width |

**Exceptions:**

| What | Why it matters | Who |
|---|---|---|
| Report 2 is Partially resolved | Production still runs the older rule beside the new one until "Convert measures" is pressed. The reporter's metric shows only after that | Ben: press it ONCE, after the install and the lock |
| Report 6 is Partially resolved | The restore of a removed At risk has never been seen: dev's list always had it | Ben, or the reporter, in production |
| Report 16 is Partially resolved | Step one only. On dev the fresh open waited 1.6 of 2.0 seconds on the directory's manager lookup, on tiny tables. Production's numbers decide step two | Ben: the three timing tests in production, and the readout copied back |
| Report 17 is Partially resolved | Nobody has said a "Tell the others" message arrived. 17a is declined and 17b is on the backlog | Ben, or UAT-ACT-018 in production |
| Report 1 is Partially resolved | A financial year for one metric is deferred until the reporter names the metric | Ben to ask |
| Unseen anywhere | A completed cascade's locked tick; a star on an initiative under a priority the person does not manage; a pillar with ONE sub-pillar; the poster as a PDF; the popup on a phone | UAT |
| The card's name changed | "Actions Gantt" is "Initiatives Gantt" in the chooser. Kat was told the old name | Ben, to Kat |
| Build 32 went to dev over the shell's size ceiling | I pushed before reading the chunk report. Replaced by build 33 before any test; never released | None: recorded |
| Dates | The walks of tranches 5 to 7 were first written as 2026-12-10. Everything happened on 2026-12-09, and the record now says so | None: corrected |
| Rows to read before import | Report 16's message says more work follows. Report 17's message declines recurring actions in a sentence. Reports 2 and 6 ask the reporter to confirm | Ben |

**In production, in this order:** install the app; "Lock every older
build"; press "Convert measures" ONCE (Settings → Priorities); open Priorities
fresh, then Settings and straight back, then a third time, and copy
the load readout each time; check At risk is back in the master
colours; tell Kat the card is "Initiatives Gantt".
