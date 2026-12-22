# LeanBoard Issue Review — 2026-12-22

Export of 2026-12-22 03:49 UTC, 7 issues, app v0.111.0 (one report was
filed on v0.110.0). Run by `docs/issue-review-prompt.md` as revised
2026-12-19: two tracks, each issue's design decided once, every tranche
built, then one test round. Reporters are named by initials here.

Dev already holds two pieces built after v0.111.0 and NOT released:
the people search (tested, passed) and the action link (pushed, its
test not yet answered). Ben held the release for this round, so one
release carries all three unless he says otherwise.

## Summary

7 issues from two reporters (SV 3, BO 4). All were filed as Bug. Read
against the code, two are repairs with nothing to choose (one of them a
part of a two-part report) and the rest are design gaps or
enhancements.

| Track | Issues |
|---|---|
| Fix | 6; 2, its second part (actions raised in a problem do not show on the board) |
| Design | 3, 2 first part, 4, 5 + 1 (cluster A, the metric on a priority's tile), 7 |
| Close | none |

**Phase 1 answered (Ben, 2026-12-22): "Approve".** The fix track is
approved as listed: issue 6, and the second part of issue 2.

## Triage

| # | Issue id | Title | By | Type | Cluster | Sev | Value | Clear? | Track |
|---|----------|-------|----|------|---------|-----|-------|--------|-------|
| 1 | f5b6badf-b0fd-f111-a2d0-7c1e528a7790 | Units, result and target on the overview tiles | SV | Enhancement | A | 3 | H | yes | Design |
| 2 | c473c6e6-aefd-f111-a2d0-7c1e528a7b5c | Problem card: categories, and its actions | BO | Design gap (first part); Defect (second part) | — | 2 | H | yes | Design (first part); Fix (second part) |
| 3 | 6f37f0b9-aefd-f111-a2d0-6045bdc41cd5 | A white zone after scrolling | BO | Defect, cause not proven | — | 2 | H | partly | Design, a question first |
| 4 | 7df1f890-9efd-f111-a2d0-6045bdc4133d | The values grid opens on March | SV | Design gap | (shares the calendar year with 5) | 3 | M | yes | Design |
| 5 | 6168c077-90fd-f111-a2d0-70a8a5567eb6 | Sparkline: the calendar year, and zones that follow the plan | BO | Enhancement; reverses a choice of 2026-12-21 | A | 3 | M | yes | Design |
| 6 | 041d5437-90fd-f111-a2d0-7ced8da2c4f3 | The "Move actions to" list overlaps itself | BO | Defect | — | 4 | M | yes | Fix |
| 7 | a529084b-f8fc-f111-a2d0-6045bdc4133d | No way to reorder a picklist metric's options | SV | Enhancement | — | 3 | M | yes | Design |

## Fix track (approved as a batch, Ben, 2026-12-22: "Approve")

| # | Cause (file · function) | The repair | What the reporter will see | Effort | Risk | How it will be tested |
|---|--------------------------|------------|----------------------------|--------|------|-----------------------|
| 6 | `app/src/style.css`: `.app-ta-pop` is a column with a height limit, and `button.app-ta-opt` has `min-height: 40px` and may shrink. When the list is taller than its limit every option is squeezed to 40 px, and a title on two lines spills over the next option. | An option never shrinks (`flex: none`), as the app's menu items already do (`.app-cp-menu > …`). The list scrolls, as it does now. | Each initiative on its own lines, in the admin table and in every other search list where names wrap. | S | Low | The harness's type-ahead with long names, by picture; then Ben's admin table. |
| 2, second part | `app/src/problems/problemActions.ts` `write` saves with no board, and `app/src/store/actions.ts` `stampedBoard` stamps nothing for a card key when the caller names no board. A NEW action's `ben_boardid` stays empty, and the board's actions card reads by that column (`actionsForBoard`). | The store stamps the board named by the action's own key when the caller names none and the row has none. Rows already saved without it are found by their key when their board is read, and stamped then, as initiative ids are (`healInitiativeIds`). | An action added under a problem shows on that board's actions card, including the ones already raised. | S to M | Low to medium: the one write path, covered by tests of the stamp rule. | Raise an action in a problem on a board; it is on the board's actions card. One raised before the fix is there too. |

Observed, not requested, while reading:

- The values grid's first page puts today's month third from the
  right on every grid, not only a priority's (issue 4's cause).
- There are 41 calls that scroll an element into view. Issue 3 may
  come from one of them; that is its hypothesis, not a finding.

## Design items, in order

1. **3, the white zone.** First, because it may be the most serious
   and its cause is not proven: its first message is a question.
2. **2, first part: a card's categories.** Small, and beside a fix in
   the same file.
3. **4, the values grid's first page.**
4. **5, the sparkline's horizon and zones.** It reverses the choice of
   2026-12-21 that a tile keeps the latest twelve readings.
5. **1, what a tile says about a metric.** After 5, because 5 decides
   the chart that 1 puts words beside.
6. **7, reordering a picklist's options.**

## Decision log

| # | Title | Type | Track | Decision | Option chosen | Reason | Release | Status |
|---|-------|------|-------|----------|---------------|--------|---------|--------|
| 6 | The "Move actions to" list overlaps itself | Defect | Fix | Build | — | approved with the batch | | Planned |
| 2, second part | Actions raised in a problem do not show on the board | Defect | Fix | Build | — | approved with the batch | | Planned |
| 2, first part | A card's categories | Design gap | Design | Build | 1 | the recommendation | | Planned |
| 4 | The values grid opens on March | Design gap | Design | Build | 1 | the recommendation | | Planned |
| 5 | The sparkline's horizon and zones | Enhancement; reverses 2026-12-21 | Design | Build | 1 | the recommendation, as asked | | Planned |
| 1 | What a tile says about a metric | Enhancement; reverses 2026-11-18 | Design | Build | 1 | the recommendation | | Planned |
| 7 | Reordering a picklist's options | Enhancement | Design | Build | 1 | the recommendation | | Planned |
| 3 | A white zone after scrolling | Defect, cause not proven | Design | Build the recording and the guard; the fault itself deferred | 2 | Ben's choice over the recommendation (1) | | Planned |

## Design decisions

### [6f37f0b9] 3. A white zone after scrolling

- **Root cause:** NOT proven. The screenshot, pulled from the PDF at
  full size and measured: the zone is pure white (255,255,255), edge to
  edge, with one hard edge; the Power Apps header and the TOP of the app
  are in place; the problem's popup is cut through a field at the edge.
  The popup's backdrop is `position: fixed` (`.app-modal-overlay`) and
  the app's page is one window tall, so the app's own layout cannot draw
  this. Two causes are left: (A) the browser stops painting part of the
  app; (B) the Power Apps page around it moved or cut it.
- **The question asked first** (what happens when the window is resized
  while the zone shows): Ben, 2026-12-22, "I can't reproduce it right
  now". Not answered; nothing was assumed from it.
- **Web check (2026-12-22):** an IntersectionObserver with no root,
  inside a framed page, measures against the top-level document, so the
  app can record how much of itself is in view. `overscroll-behavior`
  on a framed page's root is not reliable in Chrome (Mozilla bug
  1857130 reports Chrome honouring it on `body` and not on `html`).
- **Options offered:** 1 record it in every issue report's context and
  repair nothing yet (recommended); 2 the same and the scroll guard;
  3 hold.
- **Decided:** option 2 (Ben, 2026-12-22: "Option 2"). NOT the
  recommendation.
- **Change:** `app/src/issues/report.ts` `contextBlob` gains: how much
  of the app the browser says is in view, the app page's own scroll,
  and the screen area against the window. `overscroll-behavior: none`
  on `html` and `body` in `app/src/style.css`.
- **Out of scope:** any repair for cause A.
- **Status at close-out:** Deferred, awaiting evidence, unless a report
  made after the release shows the cause. Never Resolved on the guard
  alone: it cannot be tested.
- **Test cases:** a report filed on dev carries the three new lines;
  the original scenario cannot be tested.

### [c473c6e6] 2, first part. A card's categories

- **Root cause:** the card's categories are a FILTER on what it shows
  (`ProblemFilters.categories`); the popup is handed the company's whole
  list (`problemCard.ts`) and `categoriesOnOffer` (`problems/model.ts`)
  knows nothing of the card. A problem raised from the card in another
  category is saved and is then not on the card.
- **Options offered:** 1 offer the card's categories only
  (recommended); 2 offer all and say so under the box; 3 do nothing.
- **Decided:** option 1 (Ben, 2026-12-22: "Offer the card's categories
  only"). The recommendation.
- **Change:** `categoriesOnOffer` takes the card's set. From a card
  that names categories the popup offers those, plus the one a problem
  already carries; exactly one named = a new problem starts with it
  chosen; none named = all, as now; every named one retired = all.
  Both doors from a card: its list and its "Past problems".
- **Out of scope:** the card's other filters (owner, team, flagged),
  which can hide a new problem the same way; a problem made from an
  action, which has no card.
- **Test cases:** on a card set to two categories, a new problem offers
  those two; on a card set to one, it is chosen; on a card set to none,
  all are offered (the original scenario).

### [7df1f890] 4. The values grid opens on March

- **Root cause:** two rules, both as built. With no chart span the grid
  puts today's bucket third from the right (`pageOriginAround`,
  `vdt/gridModel.ts`). With a chart span (the screenshot: "Charts show
  1 Jan 2027 to 31 Dec 2027") `metricsCard.ts` puts the span's LAST
  bucket third from the right ("the grid opens on its last page", built
  2026-12-21 with the span), so a January to December span opens on
  March to February and the chart and grid disagree.
- **Options offered:** 1 the grid opens on the months its chart shows
  (recommended); 2 a priority's grid always on the calendar year; 3
  every monthly grid on the calendar year; 4 do nothing.
- **Decided:** option 1 (Ben, 2026-12-22: "The grid opens on the months
  its chart shows"). The recommendation.
- **Change:** `metricsCard.ts` and `vdt/grid.ts`: with a chart span the
  grid's first column is the span's first bucket; with none, as now; on
  a window too narrow for the whole span, the part that holds today.
  Whatever issue 5 decides for a priority's standard view, the grid
  follows through this rule.
- **Out of scope:** the grid on a board's KPI card and on an
  initiative's metric (no span there); the arrows and "Today".
- **Test cases:** a priority with a span of 1 Jan to 31 Dec, monthly:
  "Update values" opens on January to December (the original scenario);
  a priority with no span opens as before.

### [6168c077] 5. The sparkline's horizon and zones

- **Root cause (a request):** a tile's sparkline draws the latest
  twelve readings evenly spaced (`MetricValue.tail`, bare values with no
  dates) over a flat band from the target in force now
  (`sparkGeometry`). Tiles cover different stretches of time, and a plan
  that changes through the year shows as one level.
- **What the code check found:** one place draws every sparkline
  (`initiativeRow.ts`: tiles, initiative rows, the executive summary,
  the phone). The plan's history is already read whole
  (`DriverLast.spec`) and never reaches the sparkline. Monthly,
  quarterly and weekly readings are read back far enough for a year;
  daily and shift readings six months (`readFrom`).
- **REVERSES** Ben's choice of 2026-12-21 ("Leave it as with option
  1": tiles keep the latest twelve). Flagged to him at triage and in
  the item. The chart span stays for the popup's charts only.
- **Options offered:** 1 the calendar year, and zones that follow the
  plan (recommended, as asked); 2 zones follow the plan, horizon
  unchanged; 3 the last twelve months to today; 4 do nothing.
- **Decided:** option 1 (Ben, 2026-12-22: "The calendar year, and
  zones that follow the plan"). The recommendation.
- **Change:** a new pure geometry in `improvement/sparkline.ts`: left
  edge 1 January, right edge 31 December, of the year in view (this
  year where none is chosen); each reading at its date; the months
  ahead empty; the good / not-good boundary stepping with the plan's
  history. Number and state metrics alike. A tile is handed dated
  readings and the plan history.
- **Told to Ben with the option, and accepted with it:** in January the
  line is a dot or nothing; a metric last read in an earlier year draws
  no line, its status still shows; a daily or shift metric shows its
  last six months, and that read is NOT widened without a measurement
  in production.
- **Out of scope:** the popup's charts and their span; widening the
  daily read.
- **Test cases:** two tiles with readings in different months sit on
  the same axis; a metric whose plan rises in July shows the boundary
  step there; a year not begun shows zones and no line.

### [f5b6badf] 1. What a tile says about a metric

- **The report, in full:** "Enhance the Priorities overview cards to
  clearly display the unit of measurement, current result, target and
  performance status. Improve the visual presentation of measures of
  success through clearer labels, readable trend graphs and
  colour-coded indicators, allowing users to quickly assess performance
  without opening individual priorities." Ben asked for it word for
  word before deciding.
- **Root cause (a request):** the figures were on the tile and were
  taken off on purpose (`initiativeRow.ts` `metricTile`: "NO numbers
  (Ben, 2026-11-18)"); they are the hover text (`metricTileTitle`).
- **REVERSES** 2026-11-18 (no numbers on a tile) and, for a state
  metric, 2026-12-21 (no word on the tile). Said to Ben in the item.
- **Options offered:** 1 a line of figures under each chart, always
  (recommended); 2 the same behind a "Figures" switch; 3 a status dot
  beside the name, no figures; 4 do nothing.
- **Decided:** option 1 (Ben, 2026-12-22: "Line of figures - ok with
  option 1"). The recommendation.
- **Change:** on a PRIORITY'S TILE only (`.app-cp-objcharts`): one
  small line under each chart, a dot in the metric's status colour,
  then the result with its unit and the plan ("● 92% · plan 100%"); a
  state metric shows its current option's name. The chart keeps its
  height. Initiative rows and the executive summary are unchanged.
- **Out of scope:** names longer than two lines (still cut, whole on
  hover; her screenshot shows two such); initiative rows; the summary.
- **Test cases:** a number metric with a plan, one without, a state
  metric, one with no reading, a stale one (the original screenshot's
  pillar).

### [a529084b] 7. Reordering a picklist's options

- **Root cause (a request):** `improvement/optionsEditor.ts` adds and
  removes options and has no way to move one.
- **What the code check found:** one editor, two places (a metric on a
  priority or initiative, a value driver's settings). A reading is
  stored by its option's NAME (`optionIndexOf`), so a move changes no
  reading. The order is the grid's drop-down and the bands of the chart
  and of the tile's stepped line. The app's reordering is
  `shared/ui/dragList.ts` `draggableRow`, a grip, in eight screens.
- **Options offered:** 1 a grip to drag (recommended); 2 a grip and up
  and down arrows; 3 do nothing.
- **Decided:** option 1 (Ben, 2026-12-22: "A grip to drag"). The
  recommendation.
- **Change:** a grip at the left of each option's row, `draggableRow`;
  saved with the metric's Save.
- **Out of scope:** the name box's width (too narrow for 32
  characters; observed, said to Ben, not asked for); touch.
- **Test cases:** drag the last option to the top and save; the grid's
  drop-down and the chart's bands follow; readings keep their options
  (the original scenario).

## Tranches and order

All seven issues build. App-only: no table or column changes. The
release would also carry the people search and the action link, built
after v0.111.0 and held for this round.

| Tranche | Issues | Why together |
|---|---|---|
| 1. Lists and the problem card | 6, 7, 2 (both parts), 3 | Small and independent of one another; 2's two parts are in the same files |
| 2. The values grid | 4 | One rule in the grid and the Metrics card |
| 3. A metric on a tile | 5, then 1 | One function draws both; 5 changes the chart that 1 puts figures under |

## Build, by tranche

### Tranche 1 — issues 6, 7, 2 (both parts), 3

- **Changed since the decision:** none.
- **Built:**
  - *6.* `app/src/style.css`: `button.app-ta-opt { flex: none }`.
  - *7.* `improvement/optionsEditor.ts`: a grip on each row,
    `draggableRow`; each editor its own drag group.
  - *2, the actions.* `shared/schema/actionLinks.ts`
    `boardWhenUnstamped` (pure), used at the store's save
    (`store/actions.ts` `upsertActions`); `actionsForBoard` also reads
    the rows keyed to the board that carry no board, and stamps them
    once (`healBoardIds`).
  - *2, the categories.* `problems/model.ts` `categoriesOnOffer` takes
    the card's set, `startingCategory`; `problemDialog.ts`
    `onlyCategories`, handed over by `problemCard.ts` at both doors
    (its list, "Past problems").
  - *3.* `issues/viewProbe.ts`: `inView`, `page`, `screen` in a
    report's context (`issues/report.ts`), printed by the PDF export;
    `overscroll-behavior: none` on `html` and `body`.
- **Differs from the decision:**
  - *7.* The "Counts as" and "Ends the metric" columns are 6 and 8 px
    narrower, so the grip does not take its width from the name box.
  - *3.* The grey line at the foot of the report form now says the
    report carries "how the window is laid out" as well: nothing is
    collected unsaid.
- **Seen in the harness:** *6* by measurement and picture: with the old
  rule five options of twelve were squeezed to 40 px against 44 to 52
  needed; with the new one none is. *7* by a real drag: the last option
  dropped first, its "ends the metric" tick with it.
- **Not seen running:** the card's categories in the popup; an action
  raised in a problem on the board's Actions card, and the heal of an
  older one; the three new lines in a filed report; the scroll guard,
  which cannot be tested at all.
- **UAT:** UAT-PRI-071, UAT-IMP-044, UAT-RIT-058, UAT-ISS-012.

### Tranche 2 — issue 4

- **Changed since the decision:** none.
- **Built:** `improvement/vdt/gridModel.ts` `pageOriginInSpan` (pure):
  the span's first bucket leads; a span longer than the page opens on
  the part that holds today, never before the span; else on its start.
  `grid.ts` takes `openOn` and uses it for the first page;
  `gridDialog.ts` passes it; `metricsCard.ts` hands over the chart's
  own window when the host chose a span (`Row.openOn`).
- **Differs from the decision:** none. `home` (the page the row reads,
  and what "Fill plan from targets" folds) is unchanged; only the
  first page moves.
- **Not seen running:** the grid itself. The rule is tested with the
  report's own case (a 2027 span seen on 22 December 2026).
- **UAT:** UAT-PRI-072; UAT-PRI-065 step 4 reworded.

### Tranche 3 — issues 5 and 1

- **Changed since the decision:** none.
- **Built, issue 5:** `improvement/sparkline.ts` rewritten around the
  year: `yearFraction` (by UTC days, so a daylight-saving change costs
  no hour), `yearSparkGeometry` (readings at their dates; the year cut
  at each date the plan or a limit changes, each stretch banded by the
  spec in force when it begins, equal neighbours drawn as one),
  `yearStateSparkGeometry` (a state metric's stepped line on the same
  axis), `yearOfPeriod`. `metricValues.ts`: every read keeps each
  reading's DATE (`DriverLast.dated`, `statesDated`), and a
  `MetricValue` carries `dated`, `statesDated`, `plan` (the spec's
  history and the level under it) and `tracking`. `initiativeRow.ts`
  draws from them over `InitiativeRowOpts.year`, handed over by the
  overview, the popup, the executive summary and the Improvement list
  (its own year; "all years" = this year). The old even-spaced
  geometry and its two builders are deleted, not kept beside it.
- **Built, issue 1:** `initiativeRow.ts` `metricFigures`, asked for by
  `objectiveCharts` alone (a priority's tile): a dot in the metric's
  status colour, the reading with its unit, "· plan" and the plan.
- **Differs from the decision, without needing Ben:**
  - *5.* A number metric that has NEVER been read but has a plan draws
    its zones (no line) and no "No data" chip; the words "No data" are
    then on the tile's line of figures, and in the hover elsewhere. One
    with neither plan nor reading keeps the chip.
  - *1.* Where a chip stands in place of a chart, the line under it
    does not repeat the chip's word; the line is still there, empty, so
    a row's charts stay level.
  - *1.* A tile's two-to-a-row grid now sits its cells on the row's
    bottom (`.app-cp-objcharts { align-items: end }`): the rule the
    rows got with issue 9 of 2026-12-21, which this grid never had, so
    a one-line name left its chart higher than its neighbour's. Seen in
    Sue's own screenshot once looked for.
- **Seen in the harness** (`initrows.html`, its data given dates): two
  metrics read in different months on one axis; the boundary stepping
  at 1 July for a plan of 40 then 50 (zones measured: green 11.4 deep
  before, 5.7 after); a state metric's stepped line across the year; a
  planned, unread metric's zones with "No data · plan 80%"; an
  unplanned one's chip with nothing under it; two charts of one row
  level (both 86 to 114).
- **Not seen running:** real readings and a real plan history on the
  overview; next year's view; the rows in the popup, the summary and
  the Improvement list at their own years.
- **UAT:** UAT-PRI-073; UAT-IMP-043 reworded.
- **Help:** `pri.matrix.tile.charts`, `shared.initrow.metrics`.


## The round on dev, and its one test walk

- **On dev:** build `v0.111.0-19-g80fbf1a4`, pushed 2026-12-22; the
  log reads "push-gate: OK … tree clean" and "App pushed successfully".
  Checks at that commit: root typecheck exit 0, app `tsc` clean, seven
  gates OK, 217 files and 2,758 tests passed (under TZ=Pacific/Auckland),
  build exit 0, chunk report OK (`index` 26.9 kB, `cardRegistry`
  381.6 kB). App-only: no table or column changes.
- **Also on this build, from before the round:** the people search
  (tested, passed) and the action link (its test not yet answered; it
  is test 8 here).

| # | Test | Issue | Result |
|---|------|-------|--------|
| 1 | The "Move n actions to…" list in the admin table, on build `v0.111.0-19-g80fbf1a4`: every initiative's name clear of its organisation line and of the next option, scrolled, and after typing | 6 | **Pass** (Ben, 2026-12-22: "Pass next") |
| 2 | A picklist's options put in order by the grip: the row, the drag and Save, the grid's drop-down, the chart and tile, a value driver's options | 7 | **Pass** (Ben, 2026-12-22: "Pass next") |
| 3 | A Problems card's categories in the popup (two named, one named, none) and in Past problems; an action raised under a problem on the board's Actions card, one from before the build included | 2 | **Pass** (Ben, 2026-12-22: "Pass next"). Ben was asked to say if the one-category card or the older action could not be set up, and named neither; which parts were reached was not stated |
| 4 | A filed report carries `inView`, `page` and `screen` under viewport in its PDF; the form's grey line names the window's layout | 3 | **Pass** (Ben, 2026-12-22: "Pass next"). The record works. The scroll guard cannot be tested and the white screen's cause is not proven: the issue stays Deferred, awaiting evidence |
| 5 | "Update values" under a chart span of 1 January to 31 December opens on January to December; the arrow and Today as before; with no span the grid opens around today | 4 | **Pass** (Ben, 2026-12-22: "Pass next") |
| 6 | A tile's chart over the calendar year: readings at their dates, zones stepping with the plan, a planned metric with no reading, a picklist metric, next year's view, and the rows, summary and Improvement list | 5 | **Pass** (Ben, 2026-12-22: "Pass next"). Ben was asked to name any kind of metric he could not find, and named none; which of the six steps were reached was not stated |
| 7 | The line of figures under each chart on a priority's tile: reading and plan, a state's name, "No data · plan", nothing under a chip, charts of a row level, none on rows or in the summary | 1 | **Pass** (Ben, 2026-12-22: "Pass next") |
| 8 | The action link (not of this round; built 2026-12-22 for Ben's canvas app): a board action's link opens its board with the dialog over it, saves, Back leads to the hub; an initiative's, a priority's and a personal action's; a made-up id; the link a message carries | (action link) | **Pass** (Ben, 2026-12-22: "Pass, cut the release"). NOT tested, no second account on dev: a confidential action opened by someone not party to it, and a second person opening a message's link |

**The walk is closed (2026-12-22).** Eight tests, eight answered Pass, none
failed and none re-run. Parts not tested are named in rows 3, 4, 6 and 8.
Ben: "Pass, cut the release".

## Deferred and declined

| # | Reason | Revisit trigger |
|---|--------|-----------------|
| 3 | The white lower half of the screen was not reproduced ("I can't reproduce it right now", Ben) and its cause is not proven: the app's own layout cannot draw it. Ben chose option 2: record where the app sits in the window on every report, and add a scroll guard. Both shipped in v0.112.0; the record was tested (test 4), the guard cannot be | The next report of it: read its `inView`, `page` and `screen` lines. `inView` at 100% with a white zone on screen points at the browser's painting; less points at the page that frames the app |

Nothing was declined. Out of scope, by item, and open: the Problems
card's other filters (owner, team, flagged); the options editor's name
box, too narrow for a 32-character label; a metric's name longer than
two lines on a tile; widening the daily and shift read to a year, not
without a measurement in production.

## Close-out (2026-12-22)

Released as **v0.112.0** at Ben's word ("Pass, cut the release"), with
the people search and the action link, both held for this round's
release. App-only: no schema, Utilities unchanged. Release run
51007033261 green; three assets (`LeanBoardApp_v0.112.0.zip`,
`LeanBoardUtilitiesApp_v0.112.0.zip`, `LeanBoard_v0.112.0_managed.zip`);
Dev held the tag's own build ("push-gate: OK — dist is v0.112.0",
"App pushed successfully") before the tag was pushed, and the
workflow's own check that the managed solution carries the tag's app
passed. The answers for the reporters:
`issue-resolutions-2026-12-22.csv`.

| ID | Final status | Release | Tested (Y/N, how) | Deviation from decision |
|----|--------------|---------|-------------------|-------------------------|
| 1 | Resolved | v0.112.0 | Y: test 7 on dev | Nothing under a chip, which already says its word; the charts of one row now sit level |
| 2 | Resolved | v0.112.0 | Y: test 3 on dev. Which steps were reached was not stated (the one-category card, the action from before the build) | None |
| 3 | **Deferred, awaiting evidence** | (v0.112.0 carries the record and the guard) | Y for the record: test 4 on dev. **N** for the guard, which cannot be tested. The fault itself was never reproduced | The report form's grey line now names the window's layout |
| 4 | Resolved | v0.112.0 | Y: test 5 on dev | None |
| 5 | Resolved | v0.112.0 | Y: test 6 on dev. Which steps were reached was not stated | A planned number metric with no reading draws its zones, not a "No data" chip. Known limit: daily and shift metrics hold six months of readings |
| 6 | Resolved | v0.112.0 | Y: test 1 on dev | None |
| 7 | Resolved | v0.112.0 | Y: test 2 on dev. Not seen: dragging by touch | Two columns of the options editor narrowed for the grip |

Beside the round, in the same release: the people search (Ben, "Pass",
build `v0.111.0-2-gb4969923`) and the action link (test 8, Pass; not
tested: a confidential action's link opened by someone not party to
it, a second person opening a message's link).

