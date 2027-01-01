# LeanBoard Issue Review: export of 2026-12-30

Reviewed 2027-01-01. Four issues, exported from production at v0.118.0
(issue 4 was raised at v0.114.0). The freezing Ben reported on
2027-01-01 is not in the export and is carried here as item F.

## Decision log

| ID | Title | Type | Track proposed | Decision | Status |
|----|-------|------|----------------|----------|--------|
| fd0d3ee7-0304-f211-b017-7c1e528a7790 | Actions tab: "Awaiting your endorsement" for an administrator | Design gap | Fix | Build (Ben, 2027-01-01: "Yes, approve the three fixes as listed") | Released in v0.121.0 |
| 3e4c96c2-0304-f211-b017-7c1e528a7790 | Cadence, Rituals view lists initiative boards | Defect | Fix | Build (Ben, 2027-01-01: "Yes, approve the three fixes as listed") | Released in v0.121.0 |
| 298e21ff-ff03-f211-b017-7c1e528a7790 | Advanced winning conditions: interval, and numbers with targets | Enhancement, two parts | Design | Build: interval, option 1; numbers, option 1 (Ben, 2027-01-01) | Released in v0.121.0 |
| 31be5d78-de03-f211-b017-7ced8da2c4f3 | Bulk change cannot clear MOS area | Design gap | Design | Build, option 1 (Ben, 2027-01-01) | Released in v0.121.0 |
| F (not in the export) | Blank screen, or a spinner that never ends, until a reload | Defect | Fix | Build (Ben, 2027-01-01: "Yes, approve the three fixes as listed") | Released in v0.121.0 |

## Causes, read in the code at c8285a99

- **fd0d3ee7.** `actions/endorsement.ts` `load` sets `mine` for an
  administrator as well as an endorser; `endorseQueue` in
  `screens/hub.ts` lists on `mine`. Written so on 2026-09-30 and in
  `docs/architecture.md`, so it is a change of design, decided by Ben in
  the report itself. Repair proposed: the queue lists on `leads` (the
  owner and sponsor; the site's own only where nobody holds the role),
  the rule of 2027-01-01 for confidential actions. The right to endorse
  stays as it is. An initiative with no owner, no sponsor and no site
  filler is then in nobody's queue: its board still shows it.
- **3e4c96c2.** `fetchHubData` in `screens/hub.ts` gives every board of
  `listBoards()` to `setBoards`, twice (first paint and refresh). An
  initiative's board is kind `project`; the calendar beside it already
  keeps `kind === "meeting"`. The names of boards (`sourceLabels`) must go
  on covering initiatives.
- **31be5d78.** `changeProblem` in `docs/bulkChangeModel.ts` refuses a
  change with no value; "a value is never cleared by set" was decided on
  2026-11-25, "as in Edit properties". Edit properties has cleared an
  emptied field since 2026-12-21 and this dialog was not brought along.
  The write (`toWrite`) and the required-field skip (`planDoc`) already
  handle an empty value. Not on the fix track: "None" is also what the
  box reads before anything is chosen, so how clearing is asked for is a
  choice.
- **298e21ff.** An area's row marks by day or by shift only (`Grain`,
  `controls/AdvancedConditions/types.ts`); a condition holds a state,
  never a number. The plain card has every day, weekdays, weekly, shifts.
- **F.** Two causes, each made to happen on 2027-01-01:
  1. A tab of Home whose code cannot be fetched is left BLANK. The loads
     in `screens/hub.ts` have no catch, and the tab is mounted once
     (`extraHosts`, `controls/LeanHub/editor.ts`): leaving it and coming
     back does not ask again. Done with the local copy, its server
     stopped: blank, one attempt, an error in the console only. 130 of
     the app's 156 `void import(` loads have no catch.
  2. A save that is never answered holds every later read that waits for
     saves (`whenSettled`, `store/inflight.ts`, no limit): the next
     screen's spinner never ends. Shown with a throwaway test. Microsoft's
     bridge (`DefaultPowerAppsBridge.js`) keeps no time limit either, so
     a READ that is never answered does the same.
  Also seen, not made to happen: `route()` in `main.ts` calls the old
  screen's clean-up before it replaces it, so one that throws would stop
  every later change of screen.
  NOT KNOWN: which of these Ben met, or what loses the answer. The
  presses without effect seen on dev in a hidden pane fit neither.

## Design decisions

### [31be5d78-de03-f211-b017-7ced8da2c4f3] Bulk change cannot clear MOS area
- **Options offered:** (1) a "Clear" choice beside "Set to"; (2) "None" becomes a real choice in the value's list; (3) let "None" through as it is; (4) do nothing.
- **Decided:** option 1. Ben, 2027-01-01: "Option 1". The recommendation.
- **Change:** every property that is not required offers "Clear" as an operation, single-valued ones too (they then show the operation box); the value box starts at "Choose…", not "None", in this dialog only. The preview shows the old value against "nothing"; the version comment reads "MOS Area cleared". A document that requires the property is skipped, as now.
- **Out of scope:** an undo; Edit properties, which keeps "None".
- **Data / schema impact:** none.
- **Test cases:** the reported scenario (filter, MOS area, Clear, reason, Preview, run); a property picked and no value chosen keeps Preview grey; tags cleared whole; a required property.

### [298e21ff-ff03-f211-b017-7c1e528a7790] Advanced winning conditions, first part: the interval
- **Options offered:** (1) one interval for the card; (2) follow the ritual's own rhythm, no setting; (3) an interval for each row; (4) do nothing, use the regular card.
- **Decided:** option 1. Ben, 2027-01-01: "Option 1". The recommendation.
- **Change:** a card setting: every day (as now), weekdays only, weekly. Locked to every day, saying why, while any row follows a roster or has day and night marks. Weekly: seven weeks headed by Monday's date, opening on the meeting's week, all seven markable; one set of capture fields a week; "Hide fields" shows as many more weeks as fit. Weekly entries are kept under keys of their own, so a daily mark never reads as a week's; a card switched in use hides the other interval's marks and keeps them.
- **Out of scope:** monthly; an interval for each row.
- **Data / schema impact:** none: the dated series as it is.
- **Test cases:** the reported scenario (a weekly site board, rows with no roster, weekly marks across seven weeks); a roster row locks it; switching a card in use and back; weekdays skip the weekend; an existing card unchanged.

### [298e21ff-ff03-f211-b017-7c1e528a7790] Advanced winning conditions, second part: numbers with targets
- **Options offered:** (1) a number condition judged by the metrics' rule; (2) up to four ranges of the maker's own, each tied to a state; (3) a link to an existing metric; (4) do nothing, a Metrics list card beside it.
- **Decided:** option 1. Ben, 2027-01-01: "Option 1". The recommendation.
- **Change:** a condition is a Mark or a Number. A number has a unit, a target and optional lower and upper limits, judged by the metrics' own rule (`ragFor`, `improvement/vdt/gridModel.ts`): past a limit red, target met green, between amber. The large cell takes the figure and shows it on its colour; a history cell shows the colour, and the figure on hover or when pressed. An action raised from the cell carries the figure and the target. A changed target recolours past periods.
- **Out of scope:** ranges of the maker's own; a link to a metric.
- **Data / schema impact:** none: the figure is the entry's value in the dated series.
- **Test cases:** the reported scenario (a percentage with a target of 80: 84, 80, 75); with a lower limit of 70, 69 is red; an upper limit only; an emptied figure; a condition switched from Mark to Number and back.

## Tranches and order

| Tranche | Issues |
|---|---|
| 1 | fd0d3ee7 (endorsement list), 3e4c96c2 (Rituals view) |
| 2 | F (blank screen, endless spinner) |
| 3 | 31be5d78 (bulk Clear) |
| 4 | 298e21ff, first part (interval) |
| 5 | 298e21ff, second part (numbers) |

App only: no table or column.

## Build, by tranche (all built 2027-01-01)

### Tranches 1 and 2: fd0d3ee7, 3e4c96c2, F
- **Built:** the endorsement list asks `waitsForViewer`; `ritualsOf` in `screens/hub.ts`; `loadInto` (`loading.ts`) under every tab of Home, every card with code of its own and a priority's tabs; a tab of Settings says when it could not load; a read given up after 60 s (`answered`), SharePoint's reads too; a write holds the reads 15 s from when it set out; `route()` and the leave question cannot jam.
- **Differs from the decision:** the message for a lost connection is in plain words ("there was no answer. Check your connection, then try again."), without the line about the security role. Found while building and covered too: a Settings tab stood empty and did nothing when pressed again; Priorities, Improvement, Value drivers and Documents had no "Try again" where their DATA could not be read.
- **Seen running:** a built copy with its server cut off and restored: the message, and "Try again" opening the tab; a read never answered ending at 60 s. **Not seen:** the same inside the Power Apps player.

### Tranche 3: 31be5d78
- **Built:** as decided. **Differs:** nothing.
- **Seen running:** on the test page to the preview. **Not seen:** the write on SharePoint (the road is Edit properties' own, which clears there).

### Tranche 4: 298e21ff, the interval
- **Built:** as decided. **Differs:** the arrows with the fields hidden move seven weeks.
- **Seen running:** on the test page.

### Tranche 5: 298e21ff, numbers
- **Built:** as decided; `ragFor` moved to `shared/schema/rag.ts` for both. **Differs:** the small cells carry the sign that goes with the colour (✓ ! ✕), and the key names them "Target met", "Target missed", "Past a limit"; a figure with nothing to judge it by is grey; the builder says when a target and its limits cannot agree.
- **Seen running:** on the test page.

Checks: 3,683 tests, every gate, both type checks.

**Found at test 6, older than this round, FIXED in it (Ben, 2027-01-01:
"Yes, fix the saved-site fault now"; `placeInTree`,
`controls/LeanHub/types.ts`, for Cadence and the Actions tab):** the
Cadence tab's site box reads "All sites" when the site a person's
preferences remember is not in the organisation any more, while the list
and the calendar still filtered by the remembered name
(`select`, `controls/LeanHub/editor.ts`: a value that is no option is
drawn as the first one). On dev the Rituals view then says "No rituals
match this scope"; until this round the initiatives hid that. Choosing
"All sites" by hand puts it right until the app is opened again. The
repair: a remembered place that is not there is taken as none. Seen on dev, build of `9471b3fa`, with
the same saved preferences: seven rituals at once.

**Seen once, not made to happen again:** typing a target straight after the
unit left the target empty; two quick repeats kept it, and nothing in the
code takes the cursor. Taken to be the browser tool.

**Observed, not built:** a menu line or button whose code cannot be fetched still does nothing when pressed (about 115 places load code on a press).

## The round on dev, and its one test walk

- **On dev:** build of `89ea1603`, pushed 2027-01-01.
- **Looked at there by Claude before the walk:** every tab of Home opens; the Rituals list shows six rituals and no initiative; a bulk Clear of Management Process run on one approved document: the property is gone, v13.0 published, "Management Process cleared. Reason: ..." in its history. The player itself is white for about 25 seconds while it starts on an old version: that is before the app runs.

| # | Test | Issue | Result |
|---|------|-------|--------|
| 1 | UAT-SET-060, a page that cannot load | F | Pass (Ben, 2027-01-01), steps 1 to 3; step 4, the same in Settings, was not put to him: not confirmed |
| 2 | UAT-DOC-182, a property is cleared in bulk | 31be5d78 | Pass (Ben, 2027-01-01), the five steps; steps 1 to 3 run on dev by Claude too |
| 3 | UAT-RIT-121, a weekly card | 298e21ff | Pass, run on dev by Claude at Ben's request (2027-01-01, "Can you test this for me please."): steps 1 to 6 on Test Ritual - Parent (copy); the lock of step 7 on Test Ritual - Parent, for a roster with nights and one without. NOT confirmed there: a rostered card's OLD marks, as no dev board has one |
| 4 | UAT-RIT-122, a number with a target | 298e21ff | Pass, run on dev by Claude at Ben's request (2027-01-01, "Yes, run this one too please"): steps 1 to 5 and 7. NOT seen on dev: the tip's words in step 5 and the hold of step 6 (the browser tool shows no tips and cannot hold); both seen on the test page |
| 5 | UAT-ACT-040, the endorsement list | fd0d3ee7 | **NOT TESTED on dev**, his word: "Yes, test in prod, cut the release" (Ben, 2027-01-01) |
| 6 | UAT-RIT-120, the Rituals view | 3e4c96c2 | Pass, run on dev by Claude (2027-01-01): person, Mining and All sites list rituals only, and one opens from the list; "Copy link" not pressed. See the fault below |

## Close-out (2027-01-01)

Released as **v0.121.0** at Ben's word ("Yes, test in prod, cut the
release"), with the reliability round. App-only. Release run
53106954938 green, three assets opened. The answers for the
reporters: [issue-resolutions-2026-12-30.csv](issue-resolutions-2026-12-30.csv), 4 rows.

| ID | Final status | Tested (Y/N, how) | Deviation from decision |
|----|--------------|-------------------|-------------------------|
| fd0d3ee7 | **Resolved, NOT TESTED** | **N.** To production unseen at Ben's word; the rule has an automated test | None |
| 3e4c96c2 | Resolved | Y: test 6, by Claude on dev. N: "Copy link" | A remembered site that is gone is taken as none (Ben, at the test) |
| 298e21ff | Resolved | Y: tests 3 and 4, by Claude on dev at Ben's request. N: an old rostered card's marks; the tip and the hold, seen on the test page | The small cells carry a sign with the colour; a figure with nothing to judge it by is grey |
| 31be5d78 | Resolved | Y: test 2, by Ben | None |
| F | Two causes mended | Y: test 1, by Ben. N: in Settings. Not known: which cause he met | Settings tabs, and a screen's own data, covered too |

**Exception for Ben before the file is imported:** row fd0d3ee7 is built
and never seen hosted. It is his own report; import it once the list reads
right in production.
