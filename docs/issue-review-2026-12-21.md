# LeanBoard Issue Review — 2026-12-21

Export of 2026-12-21 04:31 UTC, 12 issues, app v0.110.0. Run by
`docs/issue-review-prompt.md` as revised 2026-12-19: two tracks, each
issue's design decided once, every tranche built, then one test round.
Reporters are named by initials here.

Dev holds the Advanced winning conditions card, built and tested but
NOT released (`advanced-conditions-plan-2026-12-21.md`). Whatever this
round builds goes on top of it, so one release would carry both unless
Ben releases the card first.

## Summary

12 issues from three reporters (SV 7, BO 4, EB 1). Ten were filed as
Bug and two as Idea; read against the code, ONE part of one report is a
repair with nothing to choose, one is already in the app, and the rest
are design gaps, enhancements or new capabilities.

| Track | Issues |
|---|---|
| Fix | 6, its second part (the tile reads "No data") |
| Design | 3, 4, 6 first part + 8 (cluster C), 5 + 9 (cluster B), 10, 1, 12, 2 + 11 (cluster A) |
| Close | 7 (already in the app) |

**Phase 1 answered (Ben, 2026-12-21): "Approved, and close report 7".**
The fix track is approved as listed (issue 6, second part). Issue 7 is
closed as already in the app.

## Decision log

| # | ID | Title | Type | Track | Decision | Option chosen | Reason | Release | Status |
|---|----|-------|------|-------|----------|---------------|--------|---------|--------|
| 1 | a2d3d3df-f6fc-f111-a2d0-7ced8da2c4f3 | Capture Card | Enhancement | Design | Build | 2: newest first, a limit, each entry dated; B: one row an entry in the dated series; a card type of its own, "Capture list"; a list starts empty | Ben chose B over the recommendation (no extension this round); the type of its own and the dated entry were the recommendations | v0.111.0 | Resolved |
| 2 | 680d05e7-f5fc-f111-a2d0-6045bdc41cd5 | Admin interface for priorities and improvement | New capability | Design, cluster A | Build | 1: an admin table, edited in place | What was described; built on the existing editors and saves | v0.111.0 | Resolved |
| 3 | f88e2bd2-f5fc-f111-a2d0-7c1e528a7b5c | Document approval status | Defect, the refusal's cause not captured; and a design gap (no way to try again) | Design | Build | 3: the dialog, the document and the health report | The cause is unknown and may be wider than one document; the health finding is what would show it | v0.111.0 | Partially resolved |
| 4 | e3249238-f4fc-f111-a2d0-7c1e528a7790 | Unable to remove MOS tag | Design gap | Design | Build | 1: an emptied field is cleared | The rule the ingestion grid, the Excel round trip and the bulk change already follow | v0.111.0 | Resolved |
| 5 | f8e37636-edfc-f111-a2d0-70a8a5567eb6 | Metrics picklist options are locked to 24 charters only | Enhancement (a deliberate limit) | Design, cluster B | Build | 2: raise to 32 | Ben's choice over the recommendation (keep 24); partly reverses the 2026-12-08 decision | v0.111.0 | Resolved |
| 6 | be8e588e-e8fc-f111-a2d0-6045bdc4133d | Improve Good/Bad Metric Selection and Priorities Dashboard | First part: design gap. Second part: defect | First part: Design, cluster C. Second part: Fix | Build | First part, 1: the same drop-down as a picklist. Second part: the fix as approved | One way to enter a state; one rule for reading one | v0.111.0 | Resolved |
| 7 | 29e9d362-d3fc-f111-a2d0-6045bdc4133d | Customisable Plan (Target) Values for Objective Metrics | Not a software problem: already in the app | Close, cluster C | Non-software | | The values grid's Plan row sets a plan for each period; Ben closed it 2026-12-21 | | Closed |
| 8 | 71531bcc-cbfc-f111-a2d0-6045bdc41cd5 | Objectives Metrics Timeframe | Enhancement, unclear | Design (question first), cluster C | Build | 3: a span saved on the priority, optional | Ben's choice over the recommendation (a span for the visit) | v0.111.0 | Resolved |
| 9 | dd25b3fa-c8fc-f111-a2d0-7c1e528a7790 | Metrics objectives not completely showing | Design gap | Design, cluster B | Build | 1: two lines when needed | Readable without hover; no tile grows unless it has a long name | v0.111.0 | Resolved |
| 10 | 7cb49d6a-c6fc-f111-a2d0-6045bdc41cd5 | Add Home Button for Quick Navigation | Enhancement | Design | Build | 1: Home beside Back | Home means the same on every screen; Back keeps its meaning | v0.111.0 | Resolved |
| 11 | 04fbfbe7-c5fc-f111-a2d0-70a8a5567eb6 | Administration & Bulk Data Management Report | New capability | Design, cluster A | Build in part | Parts a, b, c, d, e taken; f, g, j left; h, i declined | Ben's split, two parts more than recommended | v0.111.0 | Partially resolved |
| 12 | 252ce558-c5fc-f111-a2d0-7c1e528a7b5c | Initiative linkage to priority approval | New capability | Design | Build | 1: ask to link, with approval | The request as written; the approver rule and the place to decide exist. Partly reverses 2026-11-06 | v0.111.0 | Resolved, NOT tested on dev |

## Clusters and systemic causes

- **A, looking after priorities and initiatives in bulk (2, 11).** Two
  reports of the same need on the same day: an administrator has no
  place to see every priority and initiative of a year and put many
  right quickly. Issue 2 (BO) is a bounded list of fields; issue 11
  (SV) asks for much more (actions and their updates, bulk delete,
  moving actions between initiatives). One design, with 2 as its core
  and each further part of 11 taken or left by decision.
- **B, the words of a metric on a priority's tile (5, 9).** A tile
  gives a metric's name one line and cuts it; a picklist option is held
  to 24 characters so that its chip fits the same space. Both are the
  tile's room for words.
- **C, the values grid is not found or not understood (6 first part,
  7, 8).** One reporter in one sitting did not find that a good/bad
  value is chosen in the period's cell, that a plan can be set period
  by period in the same grid (issue 7 asks for exactly what the Plan
  row does), or that the grid pages through time. The grid is the one
  place values are entered, and nothing on the way to it says what it
  holds.

## Fix track (approved as a batch on 2026-12-21)

| ID | Cause (file · function) | The repair | What the reporter will see | Effort | Risk | How it will be tested |
|----|-------------------------|------------|----------------------------|--------|------|-----------------------|
| 6, second part | `app/src/improvement/metricLocation.ts` · `trackingDisplay` reads a good/bad reading only as "1" or "0". The values grid (`improvement/vdt/grid.ts`), the one place values are entered, stores the option's label, "Good" or "Bad". The other reader, `stateOf` (`improvement/vdt/model.ts`), reads both forms, which is why the chart draws the point. `metricValueOf` (`improvement/metricValues.ts`) uses `trackingDisplay`, so the reading comes back empty and the tile says "No data". Confidence High. The only test (`vdtGrid.test.ts`) feeds it "1" | `trackingDisplay` reads a good/bad reading by the same rule as `stateOf`, so there is one rule and not two | The tile reads Good or Bad in its colour. The same holds wherever a metric's value is drawn: an initiative's row and its metrics too | S | Low to medium. A reading of Bad starts to count toward a priority's and an initiative's status, which it never has: that is the design, but some statuses will turn | vitest: the four stored forms. Hosted: enter Bad on a priority's good/bad metric; the tile reads Bad and the priority's status follows |

**Observed, not requested.**

- Issue 2's two attachments are the document screenshots of issue 3,
  pasted on the wrong report.
- The two screenshots of issue 6 are fifteen minutes apart and a metric
  was renamed between them. The cause above does not depend on them.
- Issue 3: the approve step throws away SharePoint's reason when a
  publish is refused (`lifecycleCmds.ts`, the `pub.status` it is handed
  is never shown), so nobody can say why this one failed. Taken inside
  issue 3.
- Issue 4: Edit properties says "Empty fields are left unchanged", and
  that is the rule that stops a field being blanked. The bulk change
  that put the wrong value on has no undo.

## Design decisions

### [f88e2bd2-f5fc-f111-a2d0-7c1e528a7b5c] Document approval status
- **Root cause:** the publish to SharePoint is tried once, inside the step's dialog, and nothing on the document afterwards knows it is unpublished; `publishReaderFacing` hands back SharePoint's reason and the approve step (`docs/lifecycleCmds.ts`) drops it. WHY SharePoint refused this one is unknown, because the reason was thrown away. The same fixed warning is in six places: approve, mark reviewed, restore a version, Edit properties, the controller's rename and date, Add document.
- **Options offered:** (1) the six warnings show the reason and gain "Publish again"; (2) and a warning line with "Publish now" on the document's overlay, for its owner, approvers and controllers; (3) and a finding in the health report; (4) do nothing.
- **Decided:** option 3. Ben, 2026-12-21: "The dialog, the document and the health report". The recommendation.
- **Change:** the reason in words and "Publish again" in the six dialogs; the overlay's line and "Publish now"; one health finding listing documents approved here and unpublished in SharePoint.
- **Promised back:** the first "Publish again" on the reported document shows SharePoint's reason; if it points to a fault in the app's own publish, it comes back to Ben as an exception.
- **Out of scope:** telling anyone by message that a publish failed.
- **Data / schema impact:** none. SharePoint's approval state already arrives with each row.
- **Test cases:** the reported scenario cannot be forced on dev (a refusal is needed); the dialog's reason and button are tested by a refused publish where one can be made, the overlay's line on a document left pending by hand in SharePoint.

### [e3249238-f4fc-f111-a2d0-7c1e528a7790] Unable to remove MOS tag
- **Root cause:** Edit properties never writes an empty field ("Empty fields are left unchanged"; `splitAddWrites` in `docs/model.ts` skips an empty editor). The ingestion grid, the Excel round trip and the bulk change already treat a saved value that is emptied as a clear, and `splitAddWrites` writes one for every field type (`clear: true`). The same rule means removing a document's last tag saves nothing.
- **Options offered:** (1) an emptied field is cleared; (2) a "Clear" link on each field; (3) do nothing.
- **Decided:** option 1. Ben, 2026-12-21: "An emptied field is cleared". The recommendation.
- **Change:** in Edit properties a field that had a value, that the person emptied IN THIS SITTING, and that is not required is written as blank, for every field type (tags and people included). The line becomes "A field you empty is cleared". The top box's empty choice reads "None" on a term field that is not required.
- **Guard:** a term field's saved value arrives a moment after the dialog opens; a field is cleared only when the person changed it, never because its value had not yet arrived.
- **Out of scope:** an undo for a bulk change.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario: a document with a MOS area, the first box set to None, Save; the value is gone and a new version says so. Removing the last tag. A required field cannot be emptied.

### [be8e588e-e8fc-f111-a2d0-6045bdc4133d] Improve Good/Bad Metric Selection, first part (cluster C, decision 1 of 3)
- **Root cause:** in the values grid a good/bad cell is a borderless button reading "—" that steps Good, Bad, empty on each press (`improvement/vdt/grid.ts`); a picklist in the same grid is an ordinary drop-down.
- **Options offered:** (1) the same drop-down as a picklist; (2) two buttons in the cell; (3) keep the button, make it look like one; (4) do nothing.
- **Decided:** option 1. Ben, 2026-12-21: "The same drop-down as a picklist". The recommendation.
- **Change:** the good/bad cell becomes the grid's own drop-down (empty, Good, Bad), replacing the stepping button; a pasted run of values works for it as for a picklist. One change for a priority's metrics, an initiative's and the trend card.
- **Data / schema impact:** none: the stored values stay "Good" and "Bad".
- **Test cases:** the reported scenario: a good/bad metric, Update values, the period's cell shows a drop-down; choosing Bad stores Bad, the chart and (with the fix track's repair) the tile follow.

### Help on the values grid (cluster C, decision 2 of 3; serves issues 6, 7 and 8)
- **Root cause:** the metric popup's callout for Plan reads "The plan is the number the metric should reach", with nothing pointing to a plan for each period; the values grid explains itself in one grey line and is the one popup in Priorities and Improvement with no "?".
- **Options offered:** (1) reword the Plan callout only; (2) that, and a "?" on the grid with about seven callouts; (3) do nothing.
- **Decided:** option 2. Ben, 2026-12-21: "Reword the Plan callout, and a "?" on the grid". The recommendation.
- **Change:** the Plan callout becomes "This plan holds for every period. Set a different one for a period in Update values."; the grid's header gains "?" beside its close; callouts, written once as a shared piece, for the paging arrows, the Plan row, the other rows, the Actual row, a state cell, a grey carried value, paste from Excel and CSV.
- **Data / schema impact:** none.
- **Test cases:** the "?" on the grid opened from a priority's metric, an initiative's metric and a trend card; the dot; the reworded callout on the metric popup.

### [71531bcc-cbfc-f111-a2d0-6045bdc41cd5] Objectives Metrics Timeframe (cluster C, decision 3 of 3)
- **The question first:** the report did not say what was wanted. Three readings were put to Ben (follow the year in view; a span the person picks; start at the first reading). Ben, 2026-12-21: "2. Let the person pick a starting date.", then "Sorry make it allow them to choose a span".
- **Root cause:** a chart's span has two fixed sources and no input: `chartWindow` (`improvement/readWindow.ts`) decides what is read and the chart's own `trendWindow` (`shared/schema/buckets.ts`) its axis, both from today.
- **Options offered (how long the span holds):** (1) for the visit; (2) remembered for the person; (3) saved on the priority, for everyone; (4) do nothing.
- **Decided:** option 3, NOT the recommendation (option 1). Ben, 2026-12-21: "Option 3 - but it is an optional setting - otherwise default to standard view."
- **Change:** a priority may carry a chart span, a From and a To, set by those who manage it in "Edit objectives" and shown to everyone on its Objectives tab. It is optional: with none set, the charts are the standard view, as today. Either end may be left empty (a From alone runs to the usual end). Each chart rounds the span to its own periods; the values grid opens on the span's last page. A chart draws 400 periods at most and says so when a span is cut.
- **Where it applies:** a priority's Objectives tab only. An initiative's board and a meeting's card store a picture everyone sees and keep the standard view.
- **Data / schema impact:** kept in the priority's existing record (`ben_objectivesjson` or `ben_detailjson`, settled when built); no new column. A priority is copied in ONE place (`copyForOrg`): the span is carried there.
- **Test cases:** a span set on a priority with a yearly and a monthly metric; a reader sees it; cleared, the standard view returns; a From alone.

### [dd25b3fa-c8fc-f111-a2d0-7c1e528a7790] Metrics objectives not completely showing (cluster B, decision 1 of 2)
- **Root cause:** a metric's cell on a tile is 92 px wide and its name is one 11 px line cut at the end (`metricTile` in `improvement/initiativeRow.ts`, `.app-ir-metric-name`); the whole name is on hover only, which a touch screen and a wall screen do not have.
- **Options offered:** (1) two lines when needed; (2) wider cells; (3) do nothing, with naming guidance.
- **Decided:** option 1. Ben, 2026-12-21: "Two lines when needed". The recommendation.
- **Change:** a name that does not fit takes a second line and is then cut; charts in one row stay level; a tile with only short names is unchanged. One function draws the cell on a priority's tile, an initiative's row, the executive summary and the walk, so all four follow.
- **Non-software, in the reporter's answer:** leave the priority's own name out of its metrics' names.
- **Data / schema impact:** none.
- **Test cases:** the reported tile ("Zero Harm - Site Maturity …" beside "Zero Harm - AIFR"); a tile of short names is the height it was.

### [f8e37636-edfc-f111-a2d0-70a8a5567eb6] Metrics picklist options are locked to 24 charters only (cluster B, decision 2 of 2)
- **Root cause:** the limit is deliberate (`OPTION_LABEL_MAX` in `improvement/optionsModel.ts`), set in the 2026-12-08 round on a report from the same reporter that long labels were cut at both ends on a tile. The chart's axis cuts a label at 13 characters, so a label within the limit is already cut there.
- **Options offered:** (1) keep 24, and the chart's axis shows a long option on two lines; (2) raise to 32, the chip takes a third line, the axis two; (3) do nothing.
- **Decided:** option 2, NOT the recommendation (option 1). Ben, 2026-12-21: "Option 2". This partly REVERSES the 2026-12-08 decision (24 characters), and was flagged as that.
- **Change:** the limit becomes 32; the tile's chip takes a third line for a label that needs it; the chart's axis writes a long option on two lines instead of cutting at 13. A longer label saved earlier is still kept as it is.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario: "Operational Plan in Development" typed whole; it reads whole on the tile's chip and on the chart's axis.

### [7cb49d6a-c6fc-f111-a2d0-6045bdc41cd5] Add Home Button for Quick Navigation
- **Root cause:** the top bar has one slot that changes meaning: "⌂ Home" on settings, a meeting board and Documents; "‹ Back" on an initiative's board since 2026-08-27 (`main.ts`, `showHome` / `initBoard`). An initiative's board is the one place with no Home, and Back from a board opened from a priority reopens that priority's popup.
- **Options offered:** (1) Home beside Back; (2) Back skips the popup; (3) do nothing.
- **Decided:** option 1. Ben, 2026-12-21: "Home beside Back". The recommendation.
- **Change:** an initiative's board shows "⌂ Home" as well as "‹ Back"; Home is the same link as on every other screen (the hub, on the tab last used). Back keeps its meaning. On a narrow window Home folds to its ⌂ if the bar does not fit.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario: Priorities, a priority, its initiative's board, Home: the Priorities page with no popup, in one press. Back still reopens the popup.

### [a2d3d3df-f6fc-f111-a2d0-7ced8da2c4f3] Capture Card
- **Root cause:** a Capture card set to carry or share its data already keeps its rows from meeting to meeting; it lacks order and a limit. Rows show oldest first, all of them, and a row has no date (`controls/CaptureCard/editor.ts`, `types.ts`).
- **Options offered:** (1) newest first and only the newest n, with "All entries" and a search; (2) that, and each entry dated; (3) do nothing.
- **Decided:** option 2. Ben, 2026-12-21: "Newest first, a limit, and each entry dated." The recommendation.
- **Change:** a card setting "Show the newest [n] entries" (empty = all, as today), for free rows. Set, the card and its tile list the newest first and stop at n; "All entries (n)" opens the whole list with a search box; a new entry is added at the top. The day an entry was added is kept WITH the entry, in a reserved cell key (a row's cells take any key and every build keeps keys it does not know; a new property on the row would be dropped by an older build), and shown in a grey "Added" column. Entries made before this have no date. The card says when its record is nearly full.
- **Out of scope:** who added an entry.
- **Data / schema impact:** none. One card's record holds about a million characters.
- **Test cases:** the reported scenario: a celebrate-success card with more entries than its limit; the newest on top on the card and the tile; an old one found by a word and by its date.
- **Ben asked with his answer:** "How would we extend to not be limited to 5000 entries?" Two ways were set out: (A) roll the oldest entries into archive records of the same card; (B) one row for each entry in the dated series table (`ben_ltkcardseries`, the Advanced winning conditions card's store). The recommendation was neither in this round, with A recorded as the planned extension.
- **Decided:** B, in this round, NOT the recommendation. Ben, 2026-12-21: "No, build B in this round. In general, add the backlog identify risks of people simultaneously editing the same card."
- **What B changes in the decision above:** the entries are no longer kept in the card's one record, so the limit of about a million characters goes, each entry is its own write, and an entry is held to what one series row takes (about 4,000 characters). The form it takes (a setting of the Capture card, or a card type of its own) and what happens to lists already kept in a Capture card are put to Ben next, one decision a message.
- **The form B takes (second decision):** options: (1) a card type of its own, "Capture list"; (2) a setting of the Capture card that switches its store. **Decided:** option 1. Ben, 2026-12-21: "A card type of its own, "Capture list"". The recommendation. Whether a card's data is in the series is one rule for a whole card type (`slotPolicy`, `seriesBacked`), a Capture card's record is parsed by the card itself, the roll-up across boards (`store/rollup.ts`, `controls/CaptureRollup`) and the tile defaults, and is carried as any card's record by the Link card, the tile's picture and each meeting's copy (in the message to Ben I also named "the export", which is only the picture download: corrected to him in the next message), and the Advanced winning conditions card is the precedent for a new type beside an untouched one.
- **What holds for the Capture list:** it uses the Capture card's column types and its add-a-row line; one row of `ben_ltkcardseries` for each entry, dated the day it was added, newest read first with a limit; who added it is recorded by the store and not shown; no limit on the list; one entry holds about 4,000 characters and a longer one is refused with a count; one list, the same at every meeting, a closed meeting keeping its picture; a roll-up of Capture cards does not include it. Today's Capture card is not touched, so the setting "Show the newest n entries" is the LIST's, not the Capture card's.
- **Lists already kept in a Capture card (third decision):** options: (1) "Copy from a Capture card…" in the list's settings; (2) a list starts empty. **Decided:** option 2, NOT the recommendation, which was conditional on a site keeping a list this way today. Ben, 2026-12-21: "2 Start Empty no major users yet". Nothing is built for it.
- **Backlog, by Ben's direction:** identify the risks of people editing the same card at the same time, across the cards (a card's record is written whole on every save, with no merge in the store).

### [252ce558-c5fc-f111-a2d0-7c1e528a7b5c] Initiative linkage to priority approval
- **Root cause:** the app refuses the link outright. Since the 2026-11-06 round (#2) a link is allowed only to a priority at an organisation the person manages, by one rule (`canLinkInitiative`, `priorities/model.ts`; `store/linkRule.ts` for the form's picker and the store's backstop). There is no way to ask, so the initiative stays unlinked.
- **Options offered:** (1) ask to link, with approval; (2) link at once and tell the managers; (3) do nothing.
- **Decided:** option 1. Ben, 2026-12-21: "Ask to link, with approval". The recommendation. It partly REVERSES the 2026-11-06 decision (linking upward ended; pull the priority first), and was flagged as that: an upward link is possible again, with that organisation's approval.
- **Change:** the form's picker lists the priorities a person may not link under "Ask to link"; choosing one adds a "Waiting for approval" chip and saving makes the request. Until approved the initiative is NOT linked and counts nowhere under the priority. Those who manage the priority's organisation (`canManageOrg`: the right to create a priority there) see it in the decision zone and on the priority's Initiatives tab, with Approve and Decline (a reason on decline). The requester is offered a message either way; telling the approvers is a hand-over, offered and answered (Teams, email, don't tell).
- **Stated to Ben and not objected to:** a request can be made for any active priority in the same company; a priority's named owner who does not manage its organisation does not approve.
- **Data / schema impact:** ONE NEW COLUMN on `ben_ltkinitiative` for the requests, kept apart from `ben_prioritiesjson` (inside the links an older build would read a request as a link and save it as one). The release is schema-carrying.
- **Test cases:** the reported scenario from one account with View as: a user asks to link to a priority they do not manage; it shows as waiting and is not under the priority; a manager approves and it is linked; a decline with a reason.

### [680d05e7-f5fc-f111-a2d0-6045bdc41cd5] Admin interface for priorities and improvement, with [04fbfbe7-c5fc-f111-a2d0-70a8a5567eb6] (cluster A, decision 1 of 2: the approach)
- **Root cause:** the app was built on one place to change each thing (the priority's popup, the one initiative form), which is right for an owner and slow for an administrator putting a year in order.
- **Options offered:** (1) an admin table, edited in place; (2) tick rows and change one field for all; (3) out to Excel and back; (4) do nothing.
- **Decided:** option 1. Ben, 2026-12-21: "An admin table, edited in place". The recommendation.
- **Change:** a screen for site and super admins, opened from the ⋮ menu of Priorities and of Improvement. One year at a time. Each priority is a row with its initiatives under it; initiatives with no priority are a group at the end. Cells for the fields of issue 2 (a priority's title, owner, pillar, start year and end year; an initiative's title, start year, primary organisation, other organisations, linked priorities and roles) open that field's own editor and save at once. An initiative's row menu has "Close initiative…", which with a confirmation closes its actions and moves it to completed. Search, and filters for organisation and pillar.
- **A standing rule is WIDENED, and was flagged as that:** "the priority popup is the one place a priority is changed". The table is a second surface; each cell uses the popup's or the form's own editor and the SAME save, so it stays one rule and one write (the link rule, the approval of issue 12, a priority proposed when an organisation is added, the history entries).
- **Data / schema impact:** none for the table itself. No new read: the Priorities screen and the Improvement tab already read what it shows.

### Cluster A, decision 2 of 2: the further parts of issue 11
- **Put to Ben:** ten parts, a to j, each to take or leave, with a recommendation (take a, b, c; leave d, e, f, g, j; decline h, i).
- **Decided:** Ben, 2026-12-21: "Take a, b, c, d (provide a simple list of actions not a full card), e (but allow multi select then move a set of actions to another initiative); leave f and j, decline h, i". Two more parts than recommended (d and e).

| Part | Decision | What is built |
|---|---|---|
| a, sort by any column | Take | A press on a column's heading |
| b, counts | Take | Initiatives under a priority, open actions on an initiative, and a "no open actions" filter |
| c, archive | Take | "Archive…" in a priority's and an initiative's row menu, by the archive each already has |
| d, an initiative's actions | Take, as a simple list | An initiative's row opens to a plain list of its actions (what, who, due, state), not the action card. NO level of updates under an action: a press on an action opens its own dialog, where its updates are |
| e, move actions | Take, with multi-select | Tick actions in that list, "Move to…", pick another initiative. By the existing rule `applyLink` (`shared/schema/actionLinks.ts`), which the action dialog's own link uses one action at a time: the action MOVES and leaves the card it hung off |
| f, tick many records and change one field | Leave | |
| g, replace one person across many records | Leave: not named in Ben's answer; the recommendation was to leave it, and it is recorded as left | |
| h, edit or remove another person's updates | Decline | An update is its writer's |
| i, bulk delete | Decline | Archive tidies and keeps the record |
| j, actions with no initiative | Leave | The hub's action list holds them |

- **Corrected:** in the message I called moving an action "a new rule". It is not: `applyLink` already moves an action to another initiative, one at a time. Part e is that rule applied to a ticked set.


## Tranches and order

Every decision was taken on 2026-12-21. The release is SCHEMA-CARRYING
(one new column on `ben_ltkinitiative`, issue 12) and would also carry
the Advanced winning conditions card unless that is released first.

| Tranche | Issues | What |
|---|---|---|
| 1 | 6 (both parts), 5, 9 | A metric's words and values: the fix to a good/bad reading, the drop-down, 32 characters with a third line on the chip and two on the chart's axis, a name on two lines |
| 2 | 6, 7, 8 (cluster C) | The values grid's "?" and callouts, the Plan callout reworded, a priority's optional chart span |
| 3 | 3, 4 | Documents: the reason and "Publish again", the overlay's line and "Publish now", the health finding; an emptied field is cleared |
| 4 | 10 | Home beside Back |
| 5 | 1 | The Capture list, a card type of its own |
| 6 | 12 | Ask to link, with approval; the new column |
| 7 | 2, 11 | The admin table: cells, close, archive, counts, sort, an initiative's actions and moving them |

Tranche 6 is built before 7 because the table's linked priorities cell
goes through the approval. The schema deploy needs Ben's sign-in.

## Build, by tranche

### Tranche 1 — issues 6 (both parts), 5, 9
- **Changed since the decision:** none.
- **Built:** `trackingDisplay` (`improvement/metricLocation.ts`) reads a good/bad reading through `stateOf`, so "Good", "Bad", "1" and "0" all read. The values grid's good/bad cell is the grid's drop-down (`improvement/vdt/grid.ts`); a reading stored as "1" or "0" shows as its label; the stepping button and its styles are gone. `OPTION_LABEL_MAX` is 32; the tile's chip takes a third line. The state chart's axis writes a long option on two lines, by the new pure rule `axisLabelLines` (`controls/KpiTrendCard/tracking.ts`), with the whole label as its tooltip. A metric's name on a tile takes a second line, and the cells of a row sit on its bottom so charts stay level. UAT-IMP-023 updated; UAT-IMP-039 and 040 added. The standing rule is in CLAUDE.md.
- **Differs from the decision:** the chip's third line is allowed for every long label, not only one over 24 characters: a label takes the lines it needs. A row of the chart too short for two lines of type (under 24 px) keeps one line, cut at 16 characters where it was 13.
- **Seen in the harness:** two-line names with level charts and the three-line chip (`initrows.html`); the axis on two lines (`kpistate.html`); the drop-down, a stored "1" and "0" reading as Good and Bad, and a state set through it.
- **Not seen running:** a tile on the Priorities matrix and the executive summary; a real press on the drop-down (the state was set by script; it is the picklist's own control); paste from Excel into a good/bad cell; the count 31/32 in the options editor. In a weekly column the drop-down shows "Goo" and "Bac" beside the dot and the arrow, as a picklist's long label is cut there: the whole word is on hover.

### Tranche 2 — issues 6, 7, 8 (cluster C)
- **Changed since the decision:** none.
- **Built, the grid's help:** the values grid has "?" at the right of its title (`improvement/vdt/gridDialog.ts`), surface `imp.values`, with eight callouts in `docs/help/improvement.md`: the periods, the Plan row, forecast and limits, the Actual row, the state, paste from Excel, CSV, Done. The metric popup's Plan callout reads "This plan holds for every period. Set a different one for a period in Update values." UAT-IMP-041.
- **Built, the chart span:** `Priority.chartSpan`, a `{ span }` entry of the objectives column (`priorities/model.ts`: `parseChartSpan`, `objectivesJson`). "Edit objectives" has a "Chart span" row for those who manage the priority: two date boxes and a ✕ once a span is set; it saves as it goes. The charts carry a grey line, "Charts show 1 Aug 2026 to 31 Mar 2027.", so a reader knows the view is a chosen one. Pure rules in `shared/schema/buckets.ts` (`chartSpanOf`, `spanBuckets`, `spanTrendWindow`) and `improvement/readWindow.ts` (`spanChartWindow`); the trend chart takes its axis from `setTrendSpan`; the Metrics card takes `source.span` and opens the grid on the span's last page. `chartSpan.test.ts`, 14 tests. UAT-PRI-065.
- **Differs from the decision:** (1) the span is NOT carried when a priority is copied. The record of the decision said it would be, but `copyForOrg` carries no objectives at all (a copy starts with none), and a span belongs with them. (2) The grey line on the charts was not in the decision's words; it is how "everyone sees it" is made true for a reader. (3) Seven callouts were named; eight were written (Done has its own).
- **Found while building:** a priority that has not been converted to measures has no "Edit objectives", so there is nowhere to set a span on it. Its charts would follow a span if it had one. Not built around: converting is the standing road.
- **Seen in the harness:** the grid's "?" and its list on a picklist metric's grid (`kpistate.html`); the span row, a From alone saved, both ends saved, the grey line and the weekly chart running over the span (`priorities.html`, a seeded priority given measures for it).
- **Not seen running:** the dot on the grid's "?"; the grid's help opened from a priority and from a board; a yearly chart under a span; the grid opening on the span's last page; a span longer than 400 periods; a reader's view. In the harness the help list lay over the grid's first marker.

### Tranche 3 — issues 3, 4
- **Changed since the decision:** none.
- **Built, issue 4:** Edit properties clears a field that had a value, was seen filled in this sitting and is not required (`docs/clearFields.ts`, pure, 7 tests; `editProperties.ts`). The line reads "A field you empty is cleared." A term field that may be blank offers "None" as its empty choice. UAT-DOC-153.
- **Built, issue 3:** `publishReaderFacing` returns both roads' reasons. The approve step, restore, mark reviewed, Edit properties, the controller's rename and date, and Add document each say "SharePoint has not published it: readers still see the previous version.", then "SharePoint said: …" and a "Publish again" button (`docs/publishAgain.ts`). A retry reads the file's state first, so a publish that ran out of time and then landed is not published twice. The document's overlay carries a line, "Approved, but SharePoint has not published it…", with "Publish now" for its owner, its approvers and a document controller (`viewer.ts`, `docsScreen.ts`). The health check has the finding "Approved here, not published in SharePoint". Rules in `docs/publishState.ts`, 11 tests. UAT-DOC-151 updated, UAT-DOC-154 added.
- **Differs from the decision:** (1) issue 4: the document id and Importance are never cleared, beside required fields: each has a rule of its own at save. (2) issue 3: Add document has no dialog left open when it reports, so its reason and "Publish again" sit beside its result line on the screen. (3) The bulk change also publishes; it was not one of the six and is unchanged: its run reports each document, and the overlay's "Publish now" serves any it leaves unpublished.
- **Found while building:** each step gives a publish 25 seconds, and a time-out was reported as "still PENDING" exactly like a refusal, with nothing to say which. That may be the reported case. The reason now says "did not answer within 25 seconds" when it is.
- **Seen in the harness:** on a fake SharePoint that refuses the first publish (`doccontrol.html?refuse=1`), the date dialog showing the reason and "Publish again", and a press on it publishing and clearing the warning.
- **Not seen running:** everything against a real library. The overlay's line and the health finding rest on the row carrying SharePoint's approval state as the English word ("Approved", "Pending", "Draft"), which is what the app's own test fixture holds and I could not measure; if the feed gives something else they find nothing (they cannot accuse a published document). Clearing a term field through the forms road is the bulk change's existing road for tags, unseen here for a single term. The promise stands: the first "Publish again" on the reported document shows SharePoint's reason, and if it points to a fault in the app's publish it comes back to Ben.

### Tranche 4 — issue 10
- **Changed since the decision:** none.
- **Built:** an initiative's board shows "⌂ Home" between Add action and "‹ Back" (`main.ts`). Home is the same link as on every other screen. Back is unchanged. On a narrow window the bar's existing rule drops the words, so Home shows as ⌂ alone. The shell stays under its ceiling (`index` 26.7 kB). UAT-IMP-042.
- **Differs from the decision:** none.
- **Not seen running:** all of it. The shell runs only in the player, so there is no harness for the top bar.

### Tranche 5 — issue 1
- **Changed since the decision:** none.
- **Built:** a new card type, "Capture list" (`controls/CaptureList/`: `types.ts` pure, `editor.ts`, `styles.ts`; `app/src/capture/listCard.ts`, a lazy chunk; the picker's entry in `controls/CardSettings/registry.ts`, `seriesBacked`). One row of `ben_ltkcardseries` for each entry, keyed `e|<id>` and dated the day it was added; the newest read in one limited read (`listNewestByPrefix`, new in `store/series.ts`); every entry only on "All entries". The card: the Capture card's column types and cells, a row at the TOP to type a new entry in, a grey "Added" column, the newest n (the setting "Show the newest (entries)", empty = all), "All entries" with a search over words and dates, an entry's own dialog with Save and Delete. An entry over about 3,900 characters is refused with a count and stays in the row. 29 tests (`captureList.test.ts`). UAT-RIT-055 to 057. Architecture §3.13.
- **Differs from the decision:** (1) "All entries (n)" shows its count only once every entry has been read; before that the button reads "All entries", because counting them would cost the read the card avoids. (2) The "nearly full" warning was dropped with the limit it warned of: a list has no ceiling now. (3) Who wrote a row is recorded by the store as the LAST person to write it, so an edit replaces the adder's name; it is not shown.
- **Seen in the harness** (`capturelist.html`, the real mounter over the series stub): the card with four of ten entries, an entry typed and added at the top by Enter, "All entries" with the cursor in the search, a search by an option's label and a month together ("bake dec": 3 of 10), an entry's dialog, the tile, and the read-only card.
- **Not seen running:** everything against Dataverse: the newest-first limited read (its order by date then key is the store's, unproven here), two people adding at once, a past meeting's view, the stored picture on a real board, the card in the picker and its settings in the card studio. In a narrow tile the first text column is squeezed by the Who, Area and Added columns.

### Tranche 6 — issue 12
- **Changed since the decision:** none.
- **Built, the store:** one new column, `ben_linkrequestsjson`, on `ben_ltkinitiative` (`data/schema.mjs`; NOT YET DEPLOYED to dev: it needs Ben's sign-in). The rules, pure: `improvement/linkRequests.ts` (a request, its decision, the column's text, what a person may ask for, what waits on an approver). The only writers: `store/linkRequests.ts` (`askToLink`, `withdrawAsk`, `decideLink`), each reading the row as it stands and writing one or two columns. `saveInitiative` never writes the column, and its merge keeps a link an approval added when the copy being saved was read before that approval (`linksToSave`).
- **Built, the requester:** the form's picker lists, under "Ask to link to another priority ›", the company's other open priorities with their organisations; choosing one adds a dashed chip "… · Waiting for approval" beside the links; × takes it back. The request is made once the initiative is saved, for Edit details and a new initiative alike (`improvement/linkAsk.ts` `settleAsks`), and a panel "Let the approver know" is offered to the owner of the priority's organisation (Skip, email, Teams).
- **Built, the approver:** a row "Asking to link" in the decision zone (and in the stacked layout of a phone and the executive summary), each card under its priority's column, with Approve and Decline; the same cards lead the priority's Initiatives tab under "Waiting for your approval" (`priorities/linkAsks.ts`). Decline asks for a reason. The requester is offered a message either way. Shown only to those who manage the priority's organisation.
- **History:** each request, approval and decline is an entry of the initiative's own history.
- **Differs from the decision:** (1) a waiting request shows in the initiative's FORM and to the approver; it does not show on the initiative's row in the Improvement list. (2) An initiative the approver may not read (confidential) is listed as "A confidential initiative", with who asked. (3) Help callouts were added for the chip and the cards. (4) If two people may decide and one has answered, the other is told "Someone else has already answered this."
- **Found while building, and built against:** an initiative is saved WHOLE from whatever copy a screen holds, from many screens (the board's header, a stage move, the metrics). A copy read before an approval would have written the old links back and silently taken the approved link off. The guard is in the store's merge and has its own tests.
- **Seen in the harness:** the picker's "Ask to link" list and the waiting chip (`initform.html`); the "Asking to link" row with its card under the right column, a press on Approve, the row gone, and the panel offered to the requester with the right words (`priorities.html`).
- **Not seen running:** everything against Dataverse, and the new column itself; Decline and its reason; the Initiatives tab's section; the panel to the approver after a save; two accounts. 20 + 5 tests on the rules; UAT-PRI-066 and 067.

### Tranche 7 — issues 2 and 11
- **Changed since the decision:** none.
- **Built:** the admin table (`app/src/admin/adminTable.ts`, a lazy chunk; its rules pure in `adminModel.ts`, 23 tests). "Admin table…" under "Admin" in the ⋮ of Priorities, and in the ⋮ of Improvement, which hands over to Priorities with the table open; for site and super admins only, each over their own scope. One year at a time: each priority a bold row (title, owner, sub-pillar, start, end, organisation, how many initiatives) with its initiatives under it (people, linked priorities, start year, organisation, other organisations, open actions); an initiative linked to two priorities under both; initiatives with no priority a group at the end. Search, an organisation chooser, a sub-pillar chooser, "No open actions", a tally, and a sort on each column's heading (part a, b). A priority's ⋮: Open, Archive… (part c). An initiative's ⋮: its own menu, with "Close initiative…" at the end. ▸ opens an initiative to a plain list of its actions (part d); ticked actions move to another initiative through "Move n actions to…" (part e).
- **No write of its own.** A priority's cell opens that ONE field of the popup's own editor in a small box with Cancel and Save, and saves through `applyPriorityFields`, extracted from the popup's Details so both use the one save. Archive is `closeDialog` and `closePriority`. Moving actions is `applyLink` and `upsertActions`. "Close initiative…" is new: `closeOpenActionsOf` (`store/actions.ts`), then the initiative's move to Completed with a history entry.
- **Differs from the decision, and Ben should weigh the first:** (1) an INITIATIVE's cell opens the one Edit details form, not a single-field box that saves at once. The form's save carries the link rule, a request to link, a priority proposed to a new organisation and the history; a second save for single fields would have been a second rule, which the decision ruled out. A priority's cells are single-field as decided. Single-field boxes for an initiative's title and start year are possible later through an extracted save, if the form proves slow. (2) No help callouts were written for the table. (3) "Open the priority" was added to a priority's ⋮. (4) A completed priority or initiative of the year is listed, greyed and tagged; archived ones are not. (5) An initiative's role names are its own (its template's), so two initiatives may word a role differently.
- **Found while building:** the Priorities screen empties itself on every repaint and kept only a priority's popup. The table went with its first save. `render` now keeps the table too.
- **Seen in the harness** (`priorities.html`): the menu entry; the table with every column on screen; a priority's owner box; a title changed and saved with the table staying put; an initiative's menu; "Close initiative…", its question, and the row greyed and tagged Completed with its end year.
- **Not seen running:** an initiative's actions and moving them (the harness has no actions on an initiative); Edit details opened from a cell; Archive; the sub-pillar, start and end boxes; the hand-over from Improvement; a site admin's scope; everything against Dataverse.

## The round on dev, and its one test walk

- **Schema:** `ben_ltkinitiative.ben_linkrequestsjson` deployed to dev on 2026-12-21 (Ben signed in; the deploy log reads "column … created" and "schema deploy complete"); the generated model refreshed (`pac code add-data-source -t ben_ltkinitiative`), one line.
- **On dev:** build `v0.110.0-70-g6d094cd1`, pushed 2026-12-21; the push log reads "App pushed successfully". Checks at that commit: both typechecks clean, seven gates OK, 2,685 tests in 214 files, the build and the chunk report OK.
- **Fifteen tests**, in tranche order, one a message.

| # | Test | Issue | Result |
|---|------|-------|--------|
| 1 | A good/bad reading is chosen from a drop-down in the values grid and reads on the priority's tile and an initiative's row, never "No data"; the status counts a Bad | 6 | **Pass, with two findings** (Ben, 2026-12-21, build `v0.110.0-70-g6d094cd1`): "Pass, though the cycling is a little slow. I changed an existing metric to good/bad, and notice it incorporated a past value from its past as a value vs target, even though I couldn't edit / see it." |
| 1, the two findings | (a) "Incorporated a past value": the Metrics card drew a stored reading that was none of the states as the FIRST state, so a metric changed from numbers to good/bad showed each old number as "Good" on its chart, while the grid showed nothing in that period. The standalone trend card already left such readings out (`statePointsFromCells`); the Metrics card now uses that one rule, and the latest reading everywhere skips a value that is not a reading of the metric as it is tracked now (`isReadingOf`, `lastFromCells`). The same holds the other way, for a number metric that used to be good/bad. (b) "A little slow": a picked state waited the half second a typist is given, then the save, then a re-read, before its dot changed. It is now saved at once and its dot changes on the pick. Also found: a state cell did not remember its own write, so a second pick in one empty period before the re-read could have made two readings there; it remembers now | 6 | Built 2026-12-21. Tests only: not seen running. A past number that is exactly 1 or 0 still reads as Good or Bad, because older good/bad readings were stored that way |
| 2 | Test 1's two fixes hosted (no point for an old number on a metric changed to good/bad; a picked state's dot changes at once). A long metric name on two lines with level charts, a tile of short names unchanged; an option of 31 characters typed whole with its count, shown whole on the chip and on two lines of the chart's axis | 5, 9, 6 | **Pass** (Ben, 2026-12-21, build `v0.110.0-73-gc6e97f76`) |
| 3, first run | Help on the values grid, hosted | 6, 7, 8 | **A finding, not a pass** (Ben, 2026-12-21, build `v0.110.0-73-gc6e97f76`, with a screenshot): "The help overlay hides some of the numbers?" The list stood on the left over the grid's markers 1 and 2. The rest of the test was not answered |
| 3, the cause and the fix | The callout for the periods was on the pager's whole strip, which runs the grid's full width. Its marker sat at the far left, and the list lies over part of a full-width thing on either side; pressing that line in the list moves the list to the other side, which here was the left, over the row heads too. The callout now points at the period label in the middle of the strip, which neither side covers, so the list keeps the right | 6, 7, 8 | Built 2026-12-21; not seen running |
| 3, second run | Help on the values grid on build `v0.110.0-75-g653472c6`: the markers clear of the list, a pressed line not moving the list over a marker, "The state" on a state metric's grid, the same from a priority's Objectives tab, and the reworded Plan callout | 6, 7, 8 | **Pass** (Ben, 2026-12-21). The grid opened from a trend card on a meeting board was not in this run |
| 4 | A priority's optional chart span, hosted: set with a From alone and with both dates, the grey line, the charts over the span, the grid's page, a reader's view, and cleared | 8 | **Pass, with two questions** (Ben, 2026-12-21, build `v0.110.0-75-g653472c6`): "Yes - this works. But one question - the sparklines don't update - and the span doesn't apply to them. And it there any reason why the good/bad and picklist could be the sparkline also give we have a full trend for them?" Each is put to him as one decision |
| 4, the first question | Should a tile's sparkline follow the priority's chart span? Options: (1) no, the tile stays on the latest twelve readings; (2) yes, for every metric on the tile, with a mark; (3) yes, for the priority's own metrics only. Ben clarified first: "The sparklines do update, I mean they don't update with the adjusted span." | 8 | **Decided: option 1**, the recommendation. Ben, 2026-12-21: "Leave it as with option 1." Nothing is built: the tile means "now" on every priority, and the span is the Objectives tab's |
| 4, the second question | Could a good/bad or picklist metric show its trend on a tile? Options: (1) a history strip over the chip, the word kept; (2) a stepped line in place of the chip; (3) leave it | 6, 5 | **Decided: option 2, NOT the recommendation** (option 1). Ben, 2026-12-21: "Option 2". Built in this round, with a test added. Told to him before he chose: the word leaves the tile, and two options of one colour cannot be told apart there |
| 4, the stepped line, built | A good/bad or picklist metric's tile is a stepped line through one band an option (top to bottom in the options' order, each in its colour), each reading held until the next, a dot on the latest; the word is the hover (`improvement/sparkline.ts` `stateSparkGeometry` / `stateSparkSvg`; the readings through `stateTailOf` and `MetricValue.states`; no new read). The chip stays only for a metric with no reading. One function draws the cell, so a priority's tile, an initiative's row, the executive summary and the walk all follow. 8 tests; UAT-IMP-043 added, 023, 039 and 040 reworded. **This undoes part of what tests 1 and 2 passed**: the tile no longer reads "Bad" as a word, and a 32-character option is no longer written on a tile at all (the third line given to the chip serves nothing now). Seen in the harness (`initrows.html`); not seen hosted | 6, 5 | Built 2026-12-21 |
| 5 | A state metric's tile as a stepped line, hosted (added to the round for Ben's choice at test 4, so the round has sixteen tests) | 6, 5 | **Pass, with an observation** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`, with a screenshot): "Looks good - but distinct from the other sparklines - otherwise pass." In his screenshot the three number sparklines beside it are STALE (each has the clock mark) and so drawn faded; the state metric is not stale and is at full strength. The bands' strength, the line's colour and the dot are the same code for both. Told to him; nothing changed |
| 6 | A field emptied in Edit properties is cleared, hosted: the line's words, MOS area set to None and the tags removed, the other fields untouched and a new version made, a required field's empty choice, and a save pressed as the dialog opens | 4 | **Pass** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`) |
| 7 | Approved here, not published in SharePoint, hosted: the line on the document with "Publish now", no line on a published one, the publish, the health finding, and a reader's view | 3 | **Pass, in part unconfirmed** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`: "Pass next"). NOT confirmed: the "Publish again" in a step's own dialog, which shows only when a publish is refused and cannot be forced on dev; Ben did not say he saw one. No refusal's reason was reported, so WHY the original approval failed is still not known. The promise stands for production: the first refusal there shows SharePoint's reason |
| 8 | Home beside Back on an initiative's board, hosted: the bar's order, Home to the hub, Back to the priority's popup and to the Improvement list, the other screens unchanged | 10 | **Pass** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`). Whether he looked at a narrow window was not said |
| 9 | A Capture list set up and used, hosted against Dataverse: offered in the picker, its columns and "Show the newest", the same list at two meetings, entries added at the top and dated, an entry changed and deleted, an entry too long, and the list after the player is reopened | 1 | **Pass** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`). NOT tested: two people adding an entry at the same moment (dev has no second account) |
| 10 | The Capture list's newest entries and the rest, hosted: the newest five and the tile, "All entries" with its count and search, a word and a month searched, "Newest only", no limit set, and a closed meeting | 1 | **Pass** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`). NOT confirmed: the list "as it stood on that meeting's day" at a closed meeting. The card was made today, so a closed meeting from before today could not hold a different list, and Ben did not say he had one |
| 11 | Asking to link an initiative to a priority you do not manage: the picker's "Ask to link", the waiting chip, the panel to the approver, nothing counted under the priority, the request withdrawn, and a request made with a new initiative | 12 | **NOT tested on dev. To be tested in production** (Ben, 2026-12-21: "Test in prod"). Seen only in the harness; the writes to the new column `ben_linkrequestsjson` (`askToLink`, `withdrawAsk`) have never run against Dataverse |
| 12 | A request to link approved and declined: the "Asking to link" row of the decision zone, the cards on the Initiatives tab, Approve, Decline with a reason, both panels, the history, and no cards for someone who does not manage the organisation | 12 | **NOT tested on dev.** It needs the requests test 11 makes, so it goes to production with test 11. This is my reading of "Test in prod", told to Ben; he did not say it of test 12 himself. `decideLink` has never run against Dataverse |
| 13 | The admin table's view, hosted: the menu entry, what a year's table lists, the year, search, organisation, sub-pillar and "No open actions" filters with the tally, the sort, the hand-over from Improvement, and who may open it | 2, 11 | **Pass** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`). He was asked to name any part he could not reach and named none. Not said: whether the site admin's scope and the ordinary user's menus were read through View as or other accounts |
| 14, first run | The admin table's edits, hosted | 2, 11 | **Finding** (Ben, 2026-12-21, build `v0.110.0-80-g70b40068`, with a screenshot): "When changing a person, the popups overlays in a funny sequence". The owner's small box lay OVER the "Choose the owner" dialog. He did not say whether the rest of the test passed |
| 14, cause and fix | A field box is a popover: it sits above a dialog (z 10001 over 10000) and closes at any press outside itself. The owner is the one field that opens a dialog. So the box covered the dialog, AND a press on a person closed the box and dropped the choice: the owner could not be changed from the table at all. I had not pressed it; the UAT case said it saved. Fixed: the owner's cell opens the picker itself and the choice is saved at once through the one save (`editOwner` in `admin/adminTable.ts`; `setOwner` on the fields handle). A choice of my own inside the fix, told to Ben: no Save press for the owner, since the dialog has its own Cancel. No other field of a priority opens a dialog (searched). Seen in the harness by a press at the cell's place: the dialog alone, a person pressed, the table showing the new owner with its place kept | 2, 11 | Fixed 2026-12-21 |
| 14, second run | The admin table's edits on build `v0.110.0-89-g7c819ad3`: the title's box, the owner's dialog alone and saved on the choice, the sub-pillar and the years, the priority's Details and History, an initiative's cell opening Edit details and its save, Archive, and an initiative's menu | 2, 11 | **Pass** (Ben, 2026-12-21: "Pass next"). He did not object to the owner saving without a Save press |
| 15 | The admin table's actions list, the move of ticked actions and "Close initiative…", hosted | 2, 11 | **Pass, with three requests** (Ben, 2026-12-21, build `v0.110.0-89-g7c819ad3`, with a screenshot): "Pass, but can we have clicking on an action bring up a popup? And can we have a quick select all actions under an initiative. Also, I think it would be more logical if the search comes afters the filters?" |
| 15, the three requests, built | (a) An action's words open the dialog every card uses, by the road the Improvement tab's Gantt already takes (`openActionEditor`); its host is raised over the table. (b) "All n actions" heads an initiative's list where it has more than one: it ticks the lot and reads half-ticked for some; every open list follows the one set of ticks, since an initiative linked to two priorities is listed twice. (c) The search comes after the filters. Found while building (a): a move saved each action from the copy held when it was TICKED, so an action ticked, then opened and changed, then moved would have lost the change; a move now takes each action as it stands. Seen in the harness by presses at their places: the order of the boxes, all three ticked and "Move 3 actions to…", an action opened, closed and saved with the table still open and the count following. NOT seen: the dialog's "Linked to" chip, which the harness cannot resolve; hosted it is the Gantt's road | 2, 11 | Built 2026-12-21 |
| 15, the additions | On build `v0.110.0-92-g225a4034`: the search after the filters, an action opened in its own dialog over the table with its "Linked to" line, saved with the table still open, "All n actions" ticked, half-ticked and full, and a ticked action changed and then moved carrying the change | 2, 11 | **Pass** (Ben, 2026-12-21: "Pass next") |
| 16 | What the round touched and must not have changed, hosted: the priority popup's Details save, an initiative's Edit details save with a link added, a new initiative with a link, the Capture card, the Advanced winning conditions card, and a number metric's grid and tile | all | **Pass** (Ben, 2026-12-21, build `v0.110.0-92-g225a4034`: "Pass, cut the release") |

**The test walk is complete (2026-12-21).** Sixteen tests. Passed on dev: 1 to 10 and 13 to 16 (3 and 14 on a second run after a fix; 15 with three additions built and passed). NOT tested on dev, to production: 11 and 12 (ask to link, and its approval). Parts recorded above as not confirmed stay not confirmed. Ben's word to release: "Pass, cut the release".

## Deferred and declined

| ID | Reason | Revisit trigger |
|----|--------|-----------------|
| 11, part f (tick many records and change one field) | Left by Ben's split, 2026-12-21 | The admin table proving slow for a change made to many rows |
| 11, part g (replace one person across many records) | Not named in Ben's answer; the recommendation was to leave it, and it is recorded as left | A person leaving with many priorities or initiatives in their name |
| 11, part j (actions with no initiative) | Left: the hub's action list holds them | A request to tidy such actions from the admin table |
| 11, part h (edit or remove another person's updates) | Declined: an update is its writer's | None |
| 11, part i (bulk delete) | Declined: archive tidies and keeps the record | None |
| 8, a tile's sparkline following the span | Not built: Ben, test 4, "Leave it as with option 1" | A request to read one period across the matrix |


## Close-out (2026-12-21)

Released as **v0.111.0** at Ben's word ("Pass, cut the release"), with
the Advanced winning conditions card. Schema-carrying: one column,
`ben_linkrequestsjson` on `ben_ltkinitiative`. Release run 50768227717
green; three assets (`LeanBoardApp_v0.111.0.zip`,
`LeanBoardUtilitiesApp_v0.111.0.zip`, `LeanBoard_v0.111.0_managed.zip`);
Dev held the tag's own build ("push-gate: OK — dist is v0.111.0")
before the tag was pushed, and the workflow's own check that the
managed solution carries the tag's app passed. The answers for the
reporters: `issue-resolutions-2026-12-21.csv`.

| ID | Final status | Release | Tested (Y/N, how) | Deviation from decision |
|----|--------------|---------|-------------------|-------------------------|
| 1 | Resolved | v0.111.0 | Y: tests 9 and 10 on dev. Not tested: two people at once; a closed meeting from before the list | None |
| 2 | Resolved | v0.111.0 | Y: tests 13, 14 (second run) and 15 on dev | The owner's cell opens the picker itself and saves on the choice, with no small box: its box could not work (test 14) |
| 3 | Partially resolved | v0.111.0 | Y in part: test 7 on dev. Not tested: "Publish again" in a step's own dialog | None. The cause of the reported refusal is still not known |
| 4 | Resolved | v0.111.0 | Y: test 6 on dev | None |
| 5 | Resolved | v0.111.0 | Y: test 2 on dev | The third line given to a tile's chip serves nothing since the tile became a stepped line (Ben, test 4) |
| 6 | Resolved | v0.111.0 | Y: tests 1 (with two findings fixed), 3 (second run) and 5 on dev | A state metric's tile is a stepped line, not a word (Ben, test 4, over the recommendation) |
| 7 | Not a software issue | | Closed by Ben | None |
| 8 | Resolved | v0.111.0 | Y: test 4 on dev | None |
| 9 | Resolved | v0.111.0 | Y: test 2 on dev | None |
| 10 | Resolved | v0.111.0 | Y: test 8 on dev. Not confirmed on a narrow window | None |
| 11 | Partially resolved | v0.111.0 | Y: tests 13 to 15 on dev | Three additions at test 15: an action opens its own dialog, "All n actions", the search after the filters |
| 12 | Resolved, NOT tested on dev | v0.111.0 | **N.** Tests 11 and 12 went to production at Ben's word. Seen only in the harness | None. Its row in the resolution file says to import it only after the production test passes |
