# Improvement — UAT script

Personas: member, lead, sponsor, siteadmin, superadmin. The Improvement tab's own cross-site process filter is covered by UAT-SET-005.

## Journey 1 — Value drivers

### UAT-IMP-001 — The driver tree's process filter, this site or across sites
persona: lead
modules: improvement/vdt/valuesTab.ts improvement/vdt/settingsTab.ts shared/ui/processPicker.ts shared/schema/process.ts
preconditions: two sites with value driver trees whose drivers name site process nodes linked to the same central process
steps:
1. Value drivers (the hub tab) on the first site: Process → the mode select reads "This site" → pick an area; read the dimming.
2. Switch the mode to "Across sites" → pick the type and the central process; read the dimming; switch the Site select to the second site.
3. Settings → Value drivers: the same Process bar on the structure editor.
expected: "This site" cascades through the site's own tree and dims the drivers outside the pick; "Across sites" dims the drivers whose process does not link to the central pick, and the pick HOLDS when the site changes (the second site's tree dims by the same central process); the structure editor's bar behaves the same; a site with no tree offers "Across sites" only, and no bar at all when the central hierarchy is empty

## Journey 2 — Initiatives

### UAT-IMP-002 — Linking a priority from the new-initiative form
persona: lead
modules: improvement/initiativeForm.ts improvement/improvementTab.ts priorities/model.ts store/linkRule.ts
preconditions: a site with priorities at the company, the site and one department; the Improvement tab scoped to that department; the tester owns the department only (not the site or company), and the department has adopted one company priority as-is
steps:
1. Improvement → New initiative → pick a template; read the Organisation group's site, department and area.
2. Priorities & people → "＋ Link a priority"; read the list; type part of a company priority's statement; clear it; press "n more from above ›".
3. Change the department in the form to one with no priorities of its own; open the picker again.
expected: step 1 the form opens on the tab's scope, department included; step 2 the picker opens with the search box focused and lists only the department's open priorities under its name, with one line "n more from above ›"; typing narrows both the department's and the parents' priorities case-blind and shows the parents' groups; the line expands the company and site groups in chain order and lists ONLY the company priority the department adopted — priorities set above that the department has not pulled are not offered (pull them first, Priorities → ＋ Priority → Pull from above); step 3 a department without its own priorities shows "No open priorities at <department>" and the parents' groups straight away (or "None you can link — pull a priority to this org…" when there are none to offer); Edit details on an existing initiative uses the same picker, and an initiative that already carries a link to a priority from above keeps it and saves

### UAT-IMP-003 — Who may edit an initiative
persona: siteadmin
modules: improvement/initiativeModel.ts improvement/rowMenu.ts improvement/improvementTab.ts improvement/boardHeader.ts screens/board.ts actions/endorsement.ts
preconditions: signed in as a site admin of site A; an active initiative at site A you hold no role on, one at site B, and one at site B that also spans site A; a super admin on a second device
steps:
1. Improvement tab → the ⋮ on each of the three rows; read Edit details…, Flag and Archive.
2. Open the site-A initiative's board: Edit details in the header, the health check button, an endorsement.
3. As the super admin, the same three rows.
expected: the site admin may edit, flag and archive the site-A initiative and the one that also spans site A, and sees those actions greyed on the site-B-only initiative; on the board the header's Edit details, the health check and the endorsement follow the same line; a confidential site-B initiative is hidden from the site admin unless they hold a role or own its org; the super admin has every action on all three — including initiatives they did not create and hold no role on

### UAT-IMP-004 — An initiative board is always live; a filled charter is not "empty"
persona: member
modules: screens/board.ts store/tiles.ts controls/BoardGrid/editor.ts
preconditions: an initiative whose charter card is filled from the header (title, problem, owner) and has never been edited on the card itself; at least one approved gate; a ritual board
steps:
1. Open a ritual board and click "Live board" so it reads "Stored board". Leave it that way.
2. Open the initiative's board. Read each card's tile and the Live board button.
3. Read the foot of the charter tile.
4. Click Live board, pick the gate snapshot, read the tiles and the banner; click "Back to live".
5. Return to the ritual board: read its button, then click it back to "Live board".
expected: step 2 the initiative's cards render their live content — the charter's fields, the metrics, the action plan with its actions — never a blank tile reading "CanvasCard" or "MetricsCard"; step 3 no "Nothing recorded yet" line under a charter that shows header data (a charter with nothing in any bound field still wears it); step 4 the gate shows the board as stamped, read-only, with the snapshot banner, and Back to live restores the living board; step 5 the ritual board still reads "Stored board" (the switch is the ritual boards' own), and a stored tile with no snapshot says "No stored snapshot"

### UAT-IMP-005 — Every owner is named
persona: member
modules: improvement/initiativeModel.ts improvement/improvementTab.ts priorities/prioritiesScreen.ts actions/linkTargets.ts
preconditions: an initiative whose Owner role holds two people, another with four, linked to a priority
steps:
1. Open the priority's popup, Initiatives tab; read each row's line.
2. Improvement tab: read the rows in the list view, then the tiles view.
3. Raise an action and search "Linked to" for the initiative.
expected: the two-owner initiative reads "Last, First & Last, First" in all three places; the four-owner one names the first two and "+2" on the popup row and tile (the list names three); nothing shows only the first owner

### UAT-IMP-006 — An admin adds someone from the directory while assigning a role
persona: siteadmin
modules: people/directoryAdd.ts improvement/initiativeForm.ts improvement/binding.ts priorities/dialogs.ts priorities/prioritiesScreen.ts shared/ui/actionUi.ts shared/ui/actionLinkProvider.ts main.ts
preconditions: signed in as a site admin of site A; a colleague in the directory who is NOT in the app; a person whose app access was revoked; an ordinary user on a second device
steps:
1. Create an initiative (or Edit details): press ＋ on the Owner role. Read the picker's title and its search box. Type three letters of the colleague's name, wait a moment, and pick them under "In the directory".
2. On the initiative's charter card press a bound multi-person role, type a name the same way and tick the person.
3. Edit a priority at a site-B org and set its owner from the directory with a second new person. Open Settings → Users and find both people.
4. Raise an action: in "Search everyone…" type three letters of a third new name, wait a moment, and pick them under "In the directory".
5. Search the directory for the revoked person and pick them.
6. As the ordinary user, open the same pickers and type a name nobody on the roster matches.
expected: step 1 the picker is titled by the role ("Choose the owner", "Choose the sponsor" …), its box reads "Search the app and the directory…", people in the app narrow as you type and the directory is searched by itself after a short pause — no "Search the directory" button anywhere — and the person is added to the app and chosen in one click; the dialog stays the SAME size and in the same place from the first letter to the last and when the directory answers — only the list inside it changes, with its own scroll — so the row under the pointer is the row that is clicked; step 2 the multi-person picker offers the same road and ticks them; step 3 both new people sit at site A — the admin's own site — whatever org was being edited, with the department only when the org was at site A; step 4 the directory is searched by itself after a short pause — there is no "Search the directory" button to press — and the action is assigned to the new person; step 5 the picker refuses: "had their access revoked. Restore them in Settings → Users first" — nobody is silently re-activated; step 6 an ordinary user is offered no directory search anywhere

### UAT-IMP-007 — One flag: from the menu, and from a status update
persona: member
modules: improvement/escalate.ts improvement/commentary.ts improvement/commentaryActions.ts improvement/commentaryModel.ts improvement/rowMenu.ts improvement/boardHeader.ts priorities/lifecycle.ts
preconditions: an active initiative you hold a role on, with a sponsor who has an email; no flag up; a second initiative that was "escalated" before this release
steps:
1. On the initiative board → ⋮: read the flag items. Choose "⚐ Flag — needs support…", write what you need, leave "Notify the sponsor" unticked, press Flag.
2. ⋮ → Clear flag. Then Add update: type only a High; read the flag section; type a Support needed line; read it again.
3. With the flag ticked, choose "Notify the sponsor by Teams" and Save.
4. Add another update with a different Support needed line and no other change; then one with "Clear the flag" ticked.
5. Open the second initiative.
expected: step 1 the menu has ONE flag item and no "Escalate to sponsor"; the dialog asks what you need (required) and the tick reveals the sponsor chips and "Flag & email" / "Flag & send Teams"; after Flag the header shows "⚑ Support needed" in the Support needed colour with the note on hover, and the initiative reads "⚑ SUPPORT NEEDED" wherever it is listed; step 2 the Add update dialog always shows "⚐ Flag this initiative — it needs support", unticked until Support needed has text, then ticked (untick it and it stays unticked); ticking with no Support text refuses to save and says why; step 3 the update saves, the flag goes up with the Support text as its note, and the dialog stays open on "✓ Saved and marked Support needed. Sent by Teams…" (or "Not sent: …" — the flag stands either way) until closed; step 4 the first update replaces the flag's note with the new text; the second clears the flag; an EDIT of an update never offers the flag; step 5 it reads Flagged, with its escalation note kept

### UAT-IMP-008 — The Improvement tab reads the same status
persona: member
modules: improvement/improvementTab.ts improvement/ganttCard.ts improvement/statusLoad.ts improvement/gantt.ts improvement/status.ts improvement/boardHeader.ts improvement/statusBand.ts
preconditions: the four initiatives of UAT-PRI-012 in one department; a completed initiative; a ritual board with an Actions Gantt card scoped to that department
steps:
1. Improvement tab, list view: read each row's left edge and the chip beside its title; hover a chip. Switch to tiles, then to the Gantt.
2. Open the ritual board's Initiatives Gantt card (named Actions Gantt before the 2026-12-08 review).
3. Open initiative D's board; read the status band.
expected: step 1 the list is the SAME row and header as the Priorities popup and the executive summary — Initiative · Org · Your role(s) · Stage · Actions (Done, Future, Late over the three circles) · Key metrics: every active row's edge is its status colour, its status sits in small caps above the title ("⚑ SUPPORT NEEDED", "OFF TRACK", "ON TRACK") with a small i for the reasons (and what was asked for, on a flag), the grey line under the title reads owner · priority · template, the stage is its pill with a small disc and "awaiting …" or the next gate's date under it, and the metrics are sparkline tiles (two, then "+n"; "No metric set" where there are none); no pill sits beside the title; the completed initiative's edge is neutral and its tag reads "COMPLETED"; a narrower window drops Key metrics, then Org and Your role(s); tiles carry the colour on top, a ⚐ or ✕ glyph and the three circles; the Gantt's group rows carry the same edge; step 2 the card's group edges match the tab's; step 3 the band says "No update for n days" only once the recency window (Settings → Priorities → Status, 35 days unless changed) has passed — not at 14 days

### UAT-IMP-009 — Attachments & links on an initiative and on an action
persona: member
modules: attachments/list.ts attachments/model.ts attachments/actionSlot.ts store/attachments.ts improvement/boardHeader.ts shared/ui/actionUi.ts
preconditions: an active initiative you hold a role on, with an Action card holding a saved action; a PDF of a few MB, a file over 30 MB, and a web link to hand; a second account that can see the initiative but holds no role on it
steps:
1. Open the initiative board → the details pane → "Attachments & links". Press ＋ Add file and pick the PDF; then drag two files onto the block together.
2. Pick the file over 30 MB.
3. Press ＋ Add link; type "notes" and Add link; then paste a full web address with a caption and press Enter.
4. Read the header beside the title; press the 📎 chip. Click the PDF's name, then the link's.
5. Open the action from the Action card: add a file under Comments; close the dialog with Close (not Save) and open it again.
6. As the second account, open the same pane and the same action.
7. As yourself, remove the PDF with ✕.
expected: step 1 "＋ Add file" and "＋ Add link" sit together on one line under the heading; "Uploading <name>…" shows, then the file is listed newest first behind the document register's own type chip (PDF, DOCX, XLSX… — a link carries LINK), with who added it, the date and its size, and the heading counts it; two dropped files upload one after the other ("Uploading 1 of 2…"); step 2 nothing uploads and the line says the file's size, the 30 MB limit, and to put large files in the working folder and add a link; step 3 "notes" is refused as not a web address; the full address is added by Enter without closing or saving anything around it, listed by its caption, and https:// is added when it was left off; step 4 a "📎 n" chip sits with the title's chips and opens the details pane at the attachments; the PDF downloads under its own name; the link opens in a new tab; step 5 the action's file is there on reopening — an attachment is saved when it is added, not with the dialog's Save — and a NEW action (Raise) shows no attachments block until it exists; step 6 the second account sees and opens everything, has no ＋ Add file / ＋ Add link on the initiative, and no ✕ on rows it did not add; step 7 a confirmation names the file and says it is deleted for everyone; after it the row and the count are gone

### UAT-IMP-010 — A long charter field does not stretch the others; the charter tile stays readable
persona: member
modules: controls/CanvasCard/styles.ts controls/CanvasCard/editor.ts controls/CanvasCard/fit.ts
preconditions: an initiative whose Charter has several fields (Title, Owner, Context, Scope In, Scope Out) and one field with a long label; you may edit it
steps:
1. Open the Charter card in the focused view. Paste about forty short lines into Scope In.
2. Read the Title and Owner fields.
3. Go back to the board and read the Charter tile.
4. Read the field whose label is a full sentence, on the tile and in the focused view.
expected: step 1 Scope In grows to show its lines and the card scrolls; step 2 Title and Owner stay one line tall (about the height of their text and label), not as tall as Scope In; step 3 the tile's text is never smaller than three-quarters of its normal size — a charter too long for the tile is cut off at the tile's bottom edge rather than shrunk further; step 4 the long label wraps onto a second line and nothing of it is cut off (the board designer still shows labels on one line)

### UAT-IMP-011 — Moving between an initiative's cards is as quick as a meeting's
persona: member
modules: screens/cardEditor.ts improvement/binding.ts store/priorities.ts
preconditions: an initiative linked to a primary priority, whose board has a Charter with fields bound to the header (title, a role, a custom field and "Primary priority"), an Action Plan and a Metrics card; a meeting board with three cards, for comparison
steps:
1. Open the meeting board's first card and step through its cards with NEXT › and the tabs. Note the wait.
2. Open the initiative's Charter and step through its cards the same way, forward and back, several times.
3. On the Charter, edit a bound text field and a role (pick a person); step to the Action Plan and back.
4. On the Action Plan, add an action and read the people offered first in Who.
expected: step 2 after the first card each step is about as quick as the meeting's — the old card stays under the spinner for a moment, never several seconds; step 3 the Charter shows the edits on return, the role picker lists the roster, and the "Primary priority" field reads the priority's statement; step 4 the initiative's role-holders lead the Who list, as before

### UAT-IMP-012 — A metric's chart shows its last twelve readings through to today
persona: lead
modules: improvement/metricsCard.ts improvement/readWindow.ts improvement/metricValues.ts store/series.ts store/seriesMap.ts store/driverSeries.ts controls/KpiTrendCard/editor.ts
preconditions: an initiative with three weekly metrics on its Metrics card: one filled in every week up to this week; one with ten or so readings that stopped two months ago; one whose last reading is more than thirteen weeks old
steps:
1. Open the initiative's board and read the three charts: where each starts and ends, and the subtitle under each name.
2. Press "Update values" on the second metric. Read which weeks the grid opens on.
3. Open Priorities and read the same metrics' sparklines and states on the priority's tile.
4. Open the Improvement register and read the initiative's metric values.
expected: step 1 the first chart is as before (the thirteen weeks around today); the second starts at its twelfth-last reading and STILL ends at this week, so its whole run is drawn and the two empty months show as a gap after it; the third opens on its readings alone, ending at the last one, and its subtitle ends "· last reading <date>"; step 2 the grid opens around TODAY, where new values go, whichever span the chart shows; step 3 and 4 every value, state and sparkline is what it was — a metric whose readings are all older than the read window (six months daily, two years weekly, five years monthly) still shows its last value and state, never "No data"


### UAT-IMP-013 — Removing a metric takes its readings with it
persona: lead
modules: improvement/metricRemoval.ts improvement/metricsList.ts improvement/editDetails.ts improvement/initiativeForm.ts priorities/ownMetricsTab.ts store/series.ts
preconditions: an initiative you lead with three metrics: one of its own with several readings entered, one of its own with no readings, and one taken from the value driver tree (it IS the driver) with readings
steps:
1. Edit details… → Metrics. Press × on the metric with no readings.
2. Press × on the own metric with readings. Read the question; Cancel. Press × again and Remove. Then press Cancel on the whole dialog.
3. Open Edit details… again; remove the same metric (Remove) and Save details. Open the Metrics card.
4. Edit details… → add an initiative-specific metric under the SAME name; Save details; open its values.
5. Edit details… → press × on the driver metric; Save details. Open the value driver tree and read that driver's values.
expected: step 1 the question reads "Remove <name>?" with "It has no readings."; Remove takes it off the list; step 2 the question reads "Remove <name> and its N readings?" with N the number of readings entered, and "This cannot be undone."; Cancel on the question keeps the metric; Cancel on the dialog after Remove changes nothing — the metric and its readings are still there; step 3 after Save the metric is gone from the Metrics card; step 4 the new metric starts EMPTY — last year's readings do not come back; step 5 the driver metric asks "Remove <name> from this initiative?" with "Its readings belong to the value driver and are kept."; after Remove and Save the driver's own values are untouched. On a priority's own metrics (Objectives tab) the same question is asked and the readings go at once, because that list saves at once. A linked metric's row also carries "Change link…" and "Unlink" (UAT-PRI-018 has the detail): a metric that only leads a driver unlinks with nothing lost

### UAT-IMP-014 — Which gate snapshot stands after a revert
persona: lead
modules: improvement/gateSnapshots.ts improvement/boardHeader.ts screens/board.ts
preconditions: an initiative with gates on its stages that has passed at least two gates (so two gate snapshots exist); you are its owner or sponsor and an approver of the gates, or have one on hand
steps:
1. Open the initiative's board and press the Live button at the top. Read the "Gate snapshots" list.
2. Revert the initiative to its FIRST stage, with a reason. Open the list again.
3. Pass the first gate again (request, approve). Open the list again; open the folded line under the first stage; open the older snapshot and read the banner.
4. Go back to the live board.
expected: step 1 one line per stage in stage order, "Gate — <stage> · <date>", with nothing after the date; step 2 both snapshots are still listed and each now ends "· reverted <the day of the revert>"; step 3 the first stage's NEW snapshot leads with nothing after its date, and under it a folded line "▸ 1 superseded" opens to show the older one, "<date> · superseded"; the second stage's snapshot still reads "reverted" until that gate is passed again; the older snapshot opens read-only and its banner ends "· superseded — read-only"; step 4 nothing was deleted and nobody was asked to approve the revert

### UAT-IMP-015 — A stale metric is marked, and changes no status
persona: lead
modules: improvement/staleMetric.ts improvement/metricValues.ts improvement/initiativeRow.ts improvement/metricsCard.ts improvement/improvementTab.ts priorities/ownMetricsTab.ts priorities/lifecycle.ts priorities/prioritiesScreen.ts
preconditions: an initiative you lead that is on track, with a WEEKLY metric whose newest reading is on plan and at least three weeks old, a MONTHLY metric whose newest reading is in last month, and a metric that has never had a reading; a priority that shows that initiative's metric as an objective
steps:
1. Open the initiative's board and read the Metrics card.
2. Open Improvement and find the initiative's tile; open Priorities with Objectives switched on and read the priority's tile; hover the metric's chart.
3. Open the priority → Objectives and read the metric's row.
4. Read the initiative's and the priority's status.
5. Press "Update values" on the weekly metric and enter this week's reading; read the card and the tile again.
expected: step 1 the weekly metric's chart carries "◷ No reading for <n> weeks" in its lower left corner; the monthly one carries no mark until the sixth working day of this month has come with nothing entered for last month; the metric never read carries no mark; step 2 the Improvement tile's metric line ends "· ◷ no reading for <n> weeks"; on the priority's tile the chart is faded and a small ◷ leads its caption — no words are added to the tile — and the tooltip ends "· No reading for <n> weeks"; step 3 the row reads "Plan … · Actual …" then "◷ No reading for <n> weeks"; step 4 both are still ON TRACK: the mark changes no status; step 5 the mark is gone everywhere. Saturdays and Sundays do not count toward the five working days; public holidays do

### UAT-IMP-016 — An attachment's caption can be changed; an image opens in the app
persona: member
modules: attachments/list.ts attachments/model.ts store/attachments.ts
preconditions: an initiative you hold a role on with, attached by you: a JPG or PNG photo, a PDF, a HEIC photo and a link added with a caption; a second account that can see the initiative but holds no role on it and attached none of them
steps:
1. Open the initiative's details pane → "Attachments & links". Read the photo's row. Press Rename on it, type a caption and press Enter.
2. Press Rename on the link, clear the caption and press Enter. Press Rename on the PDF, type something and press Escape.
3. Click the photo's name. Read the viewer; press Download; press Escape.
4. Click the photo again and click on the dark area beside the picture. Click the PDF's name, then the HEIC photo's.
5. As the second account, open the same block and read the rows.
expected: step 1 a file added with no caption shows its file name; Rename turns the title into a text box holding the caption (empty for the file, its file name as the hint); Enter saves — the row is now titled by the caption, with the file name under it; step 2 a link with its caption cleared reads by its address again; Escape leaves the PDF's caption as it was, and the dialog or pane around it stays open; step 3 the photo opens in a viewer INSIDE the app, sized to fit, titled by its caption, with Download and Close; Download saves the file; Escape closes the viewer only; step 4 a click beside the picture closes it; the PDF and the HEIC photo download as before (a browser cannot draw HEIC); step 5 someone who may not remove an attachment sees no Rename and no ✕. The list shows no thumbnails: a picture is fetched when it is opened

### UAT-IMP-017 — The endorser sees an action's attachments in the review
persona: sponsor
modules: improvement/endorseReview.ts attachments/list.ts store/attachments.ts
preconditions: an initiative with endorsement switched on and you as an endorser; two actions closed by someone else and waiting for endorsement — one with a photo and a link attached, one with nothing attached
steps:
1. Open the initiative's board and open "Actions awaiting endorsement".
2. Read each action's line. Press the 📎 chip on the first.
3. Click the photo's name; close the viewer. Press the chip again.
4. Endorse the first action; send the second back with a reason.
expected: step 2 the action with attachments shows "📎 2" after who and when; the one with none shows no chip; pressing the chip opens that action's attachments and links under it, in place — read-only (no Add, no Rename, no ✕); step 3 the photo opens in the app's viewer (UAT-IMP-016) and the review is still open behind it; the chip folds the block away again; step 4 Endorse and Send back work as before

### UAT-IMP-018 — Due-date moves, counted by reason
persona: siteadmin
modules: improvement/moveReport.ts improvement/improvementTab.ts shared/schema/reschedule.ts
preconditions: Settings → Improvement → Due date changes set to "Initiative actions only" with its reasons list; two initiatives at your site with actions; you can edit their actions
steps:
1. On the first initiative move one action's due date LATER and choose a reason with a note; move a second action later and choose "Other" with a note; move a third action EARLIER.
2. On the second initiative move an action's due date later twice, each time with the first reason.
3. Open Improvement at the site, this year. Press ⋮ at the end of the toolbar and choose "Due-date moves…".
4. Read the two tables. Click the second initiative's row.
5. Open the panel again with the year picker on LAST year, and again at a department that holds neither initiative.
expected: step 3 the toolbar ends with a ⋮ holding "Due-date moves…"; step 4 the panel is headed by the org, the year and "moves to a later date"; "By reason · 4" lists the first reason with 3 (the note is not part of the reason), then "Other" with 1 — the move EARLIER is not counted; a move recorded with no reason (an older one, or one on a meeting board when only initiative actions ask) is in a row of its own, "No reason given", last; "Initiatives with the most" lists the second initiative (2) above the first (2 or by name on a tie); clicking a row opens that initiative; step 5 last year and the other department read "No due date moved later." The register's search and filters do not narrow the count

### UAT-IMP-019 — An initiative holds at most eight metrics
persona: lead
modules: improvement/initiativeForm.ts improvement/metricsList.ts priorities/measures.ts
preconditions: an initiative you own with seven metrics; if the site has one, an initiative from before this build with nine or more
steps:
1. Edit the initiative's details → Metrics. Add an eighth metric. Read the two add buttons.
2. Remove one. Read the buttons.
3. Open the older initiative with nine or more.
expected: step 1 the eighth is added; both add buttons are then greyed, their tooltip reading "An initiative holds at most 8 metrics. Remove one to add another."; step 2 they are live again; step 3 every one of its metrics is still there and still shows; nothing can be added until it is under eight

### UAT-IMP-020 — "Link a priority" answers to the keyboard
persona: lead
modules: improvement/initiativeForm.ts shared/ui/typeAhead.ts
preconditions: an initiative at an org with two or more open priorities, and more above it
steps:
1. Edit details → "＋ Link a priority". Press ↓ twice, then ↑.
2. Type a word from a priority above this org. Press ↓ and Enter.
3. Open the menu again and press Escape.
expected: step 1 the lit priority moves down and back up; step 2 the list narrows as you type and includes the priorities above; Enter links the lit one as a chip and closes the menu; the form stays open; step 3 Escape closes the menu only

## Journey 3 — What a metric's options and periods mean (issue review 2026-12-08)

### UAT-IMP-021 — A picklist option counts as something, and can end the metric
persona: lead
modules: improvement/optionsModel.ts improvement/optionsEditor.ts improvement/metricsList.ts improvement/metricValues.ts improvement/metricsCard.ts
preconditions: an initiative you own under a priority, with room for another metric
steps:
1. Edit details → add an initiative-specific metric. Read the form from the top, type a unit and a plan, then set Tracking to Status picklist. Read the form and the options. Switch Tracking back to Value vs target, then to Status picklist again.
2. Press ＋ Option, name it "Support needed", and press Add metric without touching "Counts as".
3. Choose At risk for it and press Add metric. Save details.
4. Enter a reading of "Complete" for the metric, dated more than two periods ago, and no reading since.
5. Enter a later reading of "On track", also more than two periods ago.
expected: step 1 Tracking is the second field, under Name; as a value the form shows Unit, Rows, Plan and the limits; as a picklist none of those show and Options sits straight under Tracking; switching back to a value brings back the unit and plan that were typed; the columns are headed Option, Counts as and Ends the metric; the starter options are On track, At risk, Off track and Complete; Complete counts as On track and is ticked to end the metric; step 2 the new option's "Counts as" reads "Choose" with a red outline; the metric is not added, the form says "Choose what each option counts as." and the cursor is on that box; step 3 the metric is added; step 4 the metric shows Complete in green and carries NO stale mark, on the initiative row, the priority's tile and the Metrics card; step 5 the stale mark is back, because the latest reading no longer ends the metric

### UAT-IMP-022 — A value driver's picklist uses the same options editor
persona: siteadmin
modules: improvement/vdt/settingsTab.ts improvement/optionsEditor.ts improvement/vdt/model.ts
preconditions: a site with a value driver tree you can edit; a picklist driver saved before this release
steps:
1. Open the older picklist driver's settings and read its options. Press Save driver without changing anything.
2. Set a numeric driver's "Measured as" to Status picklist. Read the options.
3. Add an option, name it, and press Save driver.
4. Choose what it counts as, tick "Ends the metric" on it, and save. Open the settings again.
expected: step 1 every option shows with the meaning it had, none ticked; saving changes nothing; step 2 the same three columns and the same four starter options as an initiative's metric; step 3 the driver is not saved and the cursor is on the outlined "Counts as"; step 4 the option is saved with its meaning and its tick

### UAT-IMP-023 — A long option label reads from its first letter
persona: lead
modules: improvement/initiativeRow.ts improvement/optionsEditor.ts improvement/vdt/grid.ts style.css
preconditions: an initiative under a priority with a picklist metric that has an option "Support needed from group" (saved before this release), whose latest reading is that option
steps:
1. Read the metric on the initiative's row in the Improvement list, on the priority's tile, and in ▶ Executive summary. Hover it.
2. Edit the metric. Click into the long option's name. Try to type more letters, then delete some.
3. Add an option and type a name longer than 32 characters.
4. Open Update values for the metric and hover a cell that holds the long option.
expected: step 1 the metric is drawn as a stepped line through bands in its options' colours, ending in the band of "Support needed from group"; there is no chip and no word on the tile (the chip is kept only for a metric with no reading, where it says "No data"); the hover says the metric's name and the whole label; step 2 the label is whole and unchanged; a count shows beside it while typing; it cannot grow but can be shortened; step 3 typing stops at 32 characters and the count reads 32/32; step 4 the hover shows the whole label

### UAT-IMP-024 — Metrics are named in the board overview
persona: lead
modules: improvement/metricsCard.ts style.css
preconditions: an initiative board whose Metrics card holds eight metrics, two of them starred, one with a long name; a second initiative board whose Metrics card holds none
steps:
1. Open the first board's overview (the tiles). Read the Metrics tile.
2. Open the Metrics card from the tile.
3. Open the second board's overview and read its Metrics tile.
expected: step 1 every chart has its metric's name on a line above it; the two starred ones lead with a star; the long name is cut at its END with "…"; no name covers a chart and nothing overlaps; step 2 the opened card is as it was before this release, each chart under its own title strip; step 3 the tile reads "No metrics on this initiative yet" and nothing more

### UAT-IMP-025 — Monthly, quarterly and annual values have one header row
persona: lead
modules: improvement/vdt/grid.ts improvement/vdt/gridModel.ts
preconditions: an initiative with a weekly, a monthly and an annual metric, each with readings
steps:
1. Open Update values for the monthly metric. Read the header.
2. Do the same for the annual metric.
3. Do the same for the weekly metric.
expected: step 1 one header row, Period, with a month and year in each column; there is no Date row; every reading is under the month it was in before this release; step 2 one header row of years; step 3 two header rows as before: the week numbers, and under them the date each week starts

### UAT-IMP-026 — A quarterly metric
persona: lead
modules: shared/schema/buckets.ts improvement/vdt/model.ts improvement/vdt/gridModel.ts improvement/staleMetric.ts improvement/readWindow.ts improvement/templateModel.ts controls/CardSettings/registry.ts
preconditions: an initiative you own; a monthly metric on it with a reading in each of the last six months
steps:
1. Add an initiative-specific metric and read the Cadence list. Choose Quarterly and save.
2. Open Update values for it. Read the columns and the line above them.
3. Enter a reading in the column for October to December this year. Close and read the metric's chart.
4. Page back with ‹ until the columns cross a year change.
5. Change the monthly metric's cadence to Quarterly and open its values.
6. Leave a quarterly metric with no reading in the last finished quarter, and look at it more than five working days after that quarter ended.
expected: step 1 Quarterly is offered between Monthly and Annually; step 2 eight columns, each a calendar quarter named by its months and year, for example "Oct–Dec 26"; none is called Q1 to Q4; there is no Date row; step 3 the reading is stored once and drawn once, at that quarter; the axis names every other quarter by its months, with the year on the first quarter of a year; step 4 "Oct–Dec" of one year is followed by "Jan–Mar" of the next; step 5 no reading is lost: each quarter's column shows the latest of its three months' readings; step 6 the metric carries the stale mark; a reading anywhere in that quarter clears it

### UAT-IMP-027 — An initiative board's Gantt follows the board's grouping
persona: lead
modules: improvement/gantt.ts controls/ActionBoard/editor.ts cardRegistry.ts priorities/actionsTab.ts
preconditions: an initiative board whose Action plan card holds six open actions under three issues, one of them with a single action; the initiative has stage target dates; the initiative is under a priority
steps:
1. On the Action plan card choose Gantt, and "By issue" in the group select.
2. Fold one group with its caret, then open it again.
3. Choose "By person", then "Not grouped".
4. Narrow the window until the Gantt becomes a list, grouped by issue.
5. Open the priority the initiative is under → Actions → Gantt. Look for the group select.
expected: step 1 the Stages row stays at the top, once; under it a row for each issue with its name and count, then that issue's actions; step 2 folded, the group shows one summary bar across its actions, coloured by the worst of them; step 3 by person the rows regroup under each person; not grouped, the actions are one flat list under the Stages row, as before this release; step 4 the list has a heading and count for each issue; step 5 that Gantt shows a band per initiative and offers no group select; the kanban view there still has it

### UAT-IMP-028 — An opened links card shows the initiative's working folder
persona: lead
modules: store/tiles.ts screens/cardEditor.ts screens/board.ts improvement/binding.ts cardRegistry.ts
preconditions: an active initiative you lead, with a working folder set, and a Documentation & links card on its board
steps:
1. On the board overview, read the links card's tile.
2. Open the links card.
3. On the opened card, change the working folder to another https link and save. Go back to the board.
4. Open any other card on the board, then the links card again.
expected: step 1 the working folder is pinned on the tile; step 2 the opened card pins the same folder at the top (from v0.96.0 to v0.104.0 it showed none); step 3 the tile and the header's "Working folder" both show the new link; step 4 the folder is still pinned

### UAT-IMP-029 — The charter says where it takes a click, and a picture does not
persona: lead
modules: controls/CanvasCard/editor.ts controls/CanvasCard/styles.ts shared/export/png.ts improvement/binding.ts
preconditions: an active initiative whose charter has at least one empty field with no hint, one empty field with a hint, and one filled field
steps:
1. Open the initiative's Charter card. Read the empty fields.
2. Move the pointer over the filled field.
3. Click the empty field with no hint, type a word, and click away.
4. ⋮ → Download SVG, and open the file. Go back to the board and read the charter's tile.
5. Complete the initiative, open the Charter card again, and read its fields.
expected: step 1 the empty field with no hint reads "✎ Click to add"; the one with a hint reads ✎ and its hint; step 2 a faint ✎ shows at the field's right edge while the pointer is over it, and goes when it leaves; step 3 a text box opens in the field; the word is kept and the field no longer reads "Click to add"; step 4 neither the picture nor the tile holds a ✎ or the words "Click to add": an empty field shows a dash or its hint, as before; step 5 no ✎ and no "Click to add" anywhere: a completed initiative's charter cannot be changed

### UAT-IMP-030 — The Improvement tab opens on all years
persona: lead
modules: improvement/improvementTab.ts sessionView.ts priorities/prioritiesScreen.ts
preconditions: a site with an active initiative that started this year, one that starts NEXT year, and one completed last year; you have not been to the Improvement tab since opening the app
steps:
1. Open Priorities and step the year to next year. Open Improvement.
2. Open Filters and read the Period pills and the Filters button's count.
3. Pick next year's pill. Leave Improvement for Priorities, then come back.
4. Press "Clear all".
5. Change the site in the Improvement header, then open Priorities.
expected: step 1 the list holds both active initiatives, this year's and next year's (before 2026-12-13 it opened on one year and hid the other); step 2 "All years" is the first pill and is lit; after it come the years that hold an initiative, this year and next — not ten years; the count does not include the period; step 3 only next year's initiative is listed; Priorities is still on the year you left it on; back on Improvement, next year is still picked; step 4 "All years" is lit again; step 5 Priorities opens on the site chosen on Improvement, and on the year IT was on: the site is shared between the two tabs, the year is not

### UAT-IMP-031 — An initiative's start year is chosen and can be changed
persona: lead
modules: improvement/initiativeForm.ts improvement/improvementTab.ts improvement/editDetails.ts
preconditions: you may create initiatives at your site; the Improvement tab is on "All years"
steps:
1. Press ＋ New and choose a template. Read the About card.
2. Set Start year to next year, fill what is required and create it.
3. In Filters pick this year's pill, then next year's.
4. With next year's pill still picked, press ＋ New again and read Start year. Cancel.
5. Open the new initiative → Edit details. Set Start year back to this year and save. Pick this year's pill.
expected: step 1 "Start year" is a select beside Title, on the current year, running from LAST year to ten years ahead; step 2 it is created; step 3 it is not listed for this year and is listed for next year; step 4 Start year opens on next year, the year the filter shows; step 5 the same select is in Edit details, on next year; saved, the initiative is listed for this year; its stage dates, actions and metrics are as they were

### UAT-IMP-032 — An initiative's attachments chip is always in view
persona: lead
modules: improvement/boardHeader.ts attachments/list.ts
preconditions: an active initiative you lead with nothing attached
steps:
1. Open the initiative's board and read the chips beside its title.
2. Press the 📎 chip. Add a link.
3. Remove the link.
expected: step 1 a chip reads "📎 0" (until 2026-12-13 it was hidden until something was attached, and nothing pointed at the list); step 2 the details pane opens at "Attachments & links"; the link is listed and the chip reads "📎 1"; step 3 the chip reads "📎 0" and stays in view

### UAT-IMP-033 — Other organisations are in view, and Process has a card of its own
persona: lead
modules: improvement/initiativeForm.ts improvement/alsoOrgs.ts
preconditions: an active initiative you lead, at a site with a process hierarchy; a second site in the same company
steps:
1. Open the initiative → Edit details. Read the Organisation card.
2. Under "Other organisations" choose the second site and press "＋ Add other organisation". Then remove it with its ×.
3. Scroll to the foot of the form.
4. Press ＋ New and choose a template. Read the same two places.
expected: step 1 the card's line reads "Where it is owned. It is also shown in each other organisation you add."; under Site · department · area a row labelled "Other organisations" holds Site, Department and "＋ Add other organisation" on one line, in view with no click — there is no "Also shown in" fold, and no line saying "Only its own organisation"; Process is not in this card; step 2 the site appears as a chip above the row and goes again; step 3 "Process" is the last card, after Rules, and follows the site chosen at the top; step 4 the same layout on a new initiative

## Journey 4 — Help callouts on Improvement (help callouts plan 2026-12-17, stage 2)

### UAT-IMP-034 — Help on the Improvement list, in its three views
persona: member
modules: improvement/improvementTab.ts improvement/initiativeRow.ts help/help.ts help/helpEngine.ts
preconditions: a desktop window at least 900 px wide; an Improvement tab with several initiatives, some with actions and key metrics, at least one where the viewer has a role
steps:
1. Improvement tab, on List. Press Help in the app's top bar.
2. Close help. Switch to Tiles and press Help.
3. Close help. Switch to Gantt and press Help.
4. Close help. Press Filters, then try to press Help.
expected: step 1 the list is headed "The Improvement list": "Whose initiatives", "＋ Initiative", "Search", "Filters", "List, Tiles and Gantt", "The ⋮ menu", then "The columns" and ONE row carrying "An initiative", "Its status", "The reasons" where it has any, "Its owner", "The stage", "The action circles" where it has actions, "Key metrics", "Its organisation", "Your role" and "The row's ⋮" — the row's words are the ones a priority's Initiatives tab shows; step 2 the row's lines give way to ONE tile's: "A tile", "Its template", "Its stage", "Its first metric", "The action circles"; step 3 the Gantt's: "The window", "The Gantt's ⋮", "Today", "An action's bar", "An initiative's stages"; step 4 pressing Help closes the Filters panel first, and help then shows the list's callouts — the panel has no help of its own (its callout is on its button)

### UAT-IMP-035 — Help on a new initiative and on Edit details: one form, one set of words
persona: lead
modules: improvement/improvementTab.ts improvement/editDetails.ts improvement/initiativeForm.ts improvement/metricsList.ts help/help.ts
preconditions: an active template with its own fields; an initiative the viewer may edit, with two metrics, one linked to a value driver
steps:
1. Press ＋ Initiative. In the popup, press the "?" at the right end of its title row.
2. Close help, choose a template, and press the "?" again.
3. Press Escape once with help open. Cancel the popup.
4. Open an initiative's ⋮ and choose Edit details…. Press its "?".
5. Compare the lines with those of step 2.
expected: step 1 "A template" on ONE of the template tiles; step 2 the form's lines in the order they stand on the screen, each field headed by its OWN label read off the screen: Title, Start year, Description, Site · department · area, Other organisations, Linked priorities, Roles, "The template's fields", then the metrics ("A metric" with "Its star", "Its objective", "Its plan and limits", "Edit…", "Link…" or "Change link…", "Promote…" and "Remove" on ONE row; the two buttons that add a metric), then "The rules" and "The process", then "‹ Back" and "Create initiative"; step 3 Escape closes help and the popup stays open; step 4 the same lines for the same form, ending in "Save details" and with no "‹ Back"; step 5 the words of every shared line are identical in the two popups

### UAT-IMP-036 — Help on the Add metric popup, and under a priority's own measures
persona: lead
modules: improvement/metricsList.ts priorities/measuresTab.ts help/help.ts
preconditions: as UAT-IMP-035; a priority the viewer manages whose measures have been converted
steps:
1. In Edit details press the button that adds a metric of the initiative's own. In the popup that opens, press its "?".
2. Close help. Change Tracking to a choice from a list and press "?" again.
3. Close both popups. Open the priority, its Objectives tab, press Edit objectives, and press the priority's "?".
expected: step 1 the popup's own "?" sits at the right end of its title row; the lines follow the fields down the popup: Name, Tracking, Unit, Rows, Plan (target), "The limits", Cadence, and the save button by its own word; step 2 "Options" joins them, after Tracking; step 3 under "Its own measures" the metric editor's lines show as they do in Edit details ("A metric" and what is on its row, and the button that adds one)

### UAT-IMP-037 — Help on an initiative's board
persona: lead
modules: improvement/boardHeader.ts improvement/statusBand.ts screens/board.ts help/help.ts
preconditions: an initiative with stages and a gate, a working folder, at least one update, and cards on its board; a meeting board
steps:
1. Open the initiative's board. Look at Help in the top bar, and press it.
2. Close help. Open the side pane with the handle at the board's right edge, and press Help.
3. Close help. Go back to the Improvement tab, then open a MEETING board.
expected: step 1 the top bar is in view on the board and Help is live; the list is headed "An initiative's board": "The stage", "Support needed" and "Confidential" where set, "Attachments and links", "📁 Working folder" where one is set, "Current stage, or all", "The ⋮ menu", "The status band" with "Stage and gate", "View all stage details", "The gate's buttons" for someone who may act, "The latest update" and "＋ Add update" for someone with a role, and "A card" on ONE of the cards; a card shows a picture of its content, so nothing INSIDE a card is marked; step 2 the pane's lines join them: "Key details", "The stages" with "A gate's buttons" and the revert link for those who may, "Updates" with "Add update", and "Attachments and links"; step 3 Help is live again on the Improvement tab, and GREYED on a meeting board (boards other than an initiative's have no help yet)

## Journey — issue review 2026-12-17

### UAT-IMP-038 — Duplicate an initiative
persona: lead
modules: improvement/duplicate.ts improvement/rowMenu.ts improvement/improvementTab.ts improvement/boardHeader.ts improvement/initiativeForm.ts
preconditions: an initiative made from a template that is still active, with a description, another organisation, two linked priorities (one primary), people in three roles, a detail field filled in, two metrics with readings, three actions and a status update; a second initiative whose template has been retired
steps:
1. Improvement tab. On the first initiative's row press ⋮ → "Duplicate…".
2. Read the form from the top. Change the owner to someone else and press "Create initiative".
3. Open the new initiative's board. Read its Action Plan, its metrics and its status band. Then open the ORIGINAL.
4. Press ⋮ → "Duplicate…" on the first initiative again, then Cancel.
5. Open the first initiative's board and press its ⋮ → "Duplicate…". Then open a priority, and on one of its initiatives' rows press ⋮ → "Duplicate…".
6. Duplicate the initiative whose template was retired.
expected: step 1 the New initiative form opens at once, titled with the template's name and "from" the original; step 2 the title reads "Copy of …"; the description, organisation, other organisation, both linked priorities with the same primary, the people in every role, the detail field and both metrics are filled in; the start year is the year in view, or the current one; nothing is locked; step 3 the new initiative has its own board from the template, at its first stage, with NO actions, no readings on its metrics, no updates and no flag; the original is unchanged, and its owner is still the first person; step 4 nothing is created; step 5 from the board and from the priority the Improvement tab opens with the same filled-in form; step 6 the template picker opens first, and the form that follows a choice is filled in from the original.

## Journey — issue review 2026-12-21

### UAT-IMP-039 — A good / bad reading is chosen from a drop-down and reads everywhere
persona: lead
modules: improvement/vdt/grid.ts improvement/metricLocation.ts improvement/metricValues.ts improvement/initiativeRow.ts style.css
preconditions: an initiative with a Good / bad metric, linked to a priority; a priority with a Good / bad metric of its own
steps:
1. Open the initiative's Metrics card and press Update values on the Good / bad metric. Read a period's cell.
2. Choose Good in one period and Bad in a later one. Press Done.
3. Read the metric on the initiative's row in the Improvement list, and the initiative's status.
4. On Priorities, open the priority's Objectives tab, press Update values on its own Good / bad metric and choose Bad for this period. Press Done and close the popup. Read the priority's tile.
5. In Excel, copy a row of four cells reading Good, Bad, Good, Good. In the grid, press a period's drop-down and paste.
expected: step 1 each period's cell is a drop-down with an arrow, offering empty, Good and Bad, as a picklist metric's cell is; step 2 each chosen cell shows its state with its coloured dot; step 3 the row's metric is a stepped line through a Good band over a Bad band, ending in Bad, never "No data"; its hover says Bad; the status counts it; step 4 the tile's metric is the same stepped line, ending in the Bad band; step 5 the four periods take the four states and the note says how many were pasted

### UAT-IMP-040 — A long metric name and a long option read whole
persona: lead
modules: improvement/initiativeRow.ts improvement/optionsModel.ts improvement/optionsEditor.ts style.css
preconditions: a priority with two metrics shown on its tile, one named "Zero Harm - Site Maturity Uplift" and one with a short name; a picklist metric
steps:
1. Read the two metrics' names on the priority's tile, and on an initiative's row that shows a long-named metric.
2. Read a tile whose metrics all have short names.
3. Edit the picklist metric and add the option "Operational Plan in Development". Try to type more.
4. Enter that option as the latest reading. Read the metric on the tile, hover it, and read the metric's chart.
expected: step 1 the long name takes a second line and reads whole (a name too long for two lines is cut at the end of the second); the short name beside it sits one line lower so the two charts are level; step 2 the tile is the height it was; step 3 the option is typed whole, the count reads 31/32, and typing stops at 32; step 4 the tile draws the metric as a stepped line ending in that option's band; the hover says the whole option; the chart's axis writes it on two lines, "Operational Plan" over "in Development"

### UAT-IMP-041 — Help on the values grid
persona: lead
modules: improvement/vdt/grid.ts improvement/vdt/gridDialog.ts help/words/imp.generated.json
preconditions: an initiative with a Value vs target metric that has Plan ticked, and a Status picklist metric; a priority with a metric of its own; a board with a trend card
steps:
1. On the initiative's Metrics card press Update values on the Value vs target metric. Press "?" at the right of the grid's title.
2. Read the list. Press Escape, then Done.
3. Open Update values on the picklist metric and press "?".
4. Open the same grid from the priority's Objectives tab, and from the trend card on a board. Press "?" in each.
5. Edit a metric, and press "?" on the Edit metric popup. Read the callout for Plan (target).
expected: step 1 numbered markers stand on the arrows, the Plan row, the Actual row, the paste hint, CSV and Done, with a list beside them; a dot marks the "?" until it has been opened once; step 2 the list says a plan typed under a period carries forward, and that the grid saves each value as it is entered; Escape closes help and leaves the grid open; step 3 the list has "The state" in place of the Plan and Actual rows; step 4 the "?" is there and reads the same on all three roads; step 5 the callout reads "This plan holds for every period. Set a different one for a period in Update values."

### UAT-IMP-042 — Home beside Back on an initiative's board
persona: lead
modules: main.ts
preconditions: a priority with an initiative that has a board
steps:
1. On Priorities open the priority, and from its Initiatives tab open the initiative's board. Read the top bar.
2. Press Back.
3. Open the board again and press Home.
4. Open an initiative's board from the Improvement tab. Press Home, then open it again and press Back.
5. Narrow the window until the bar's buttons lose their words.
6. Open Settings, a meeting board and Documents in turn and read the bar.
expected: step 1 the bar ends Add action, ⌂ Home, ‹ Back; step 2 the Priorities page with the priority's popup open again, as before; step 3 the Priorities page with no popup, in one press; step 4 Home opens the hub on the tab last used, and Back returns to the Improvement tab; step 5 Home shows as ⌂ alone, like the others; step 6 each shows one Home and no Back, as before

### UAT-IMP-043 — A state metric's tile is a stepped line
persona: lead
modules: improvement/sparkline.ts improvement/metricValues.ts improvement/initiativeRow.ts
preconditions: a picklist metric with at least four readings that moved between options, some sharing a colour; a good / bad metric with readings of both; a state metric with no reading; a number metric
steps:
1. Read the picklist metric on a priority's tile, on its initiative's row, and in ▶ Executive summary.
2. Hover it.
3. Read the good / bad metric's tile.
4. Read the state metric with no reading, and the number metric.
5. Enter a new reading for the picklist metric and close the grid.
expected: step 1 a stepped line through one band an option, top to bottom in the options' order and each in its colour, drawn across the calendar year in view with each reading at its own date; each reading is held until the next, then steps; a dot marks the latest; no word on the row or in the summary, and on the priority's tile the latest option's name is on the line of figures under the chart; step 2 the hover says the metric's name and the latest option's whole label; step 3 two bands, Good over Bad, and the line stepping between them; step 4 a grey chip reading "No data"; the number metric's sparkline over the same year; step 5 the line gains the reading at its date

### UAT-IMP-044 — A picklist's options are put in order by a grip
persona: lead
modules: improvement/optionsEditor.ts improvement/optionsModel.ts
preconditions: a status picklist metric with four or more options and readings entered for at least two of them, on a priority or an initiative you may edit
steps:
1. Open the metric to edit it. Read each option's row from its left.
2. Take the LAST option by its grip, drag it above the first and let go. Press Save.
3. Open the values grid for the metric and open a cell's drop-down.
4. Read the metric's chart, and its tile on the overview.
5. Open a value driver's settings and read its picklist's options.
expected: step 1 each row starts with a grip (⠿), then the option's name, what it counts as, whether it ends the metric and ×; step 2 a line shows where the row will land while it is dragged, the option is first when dropped, and nothing is saved until Save; step 3 the drop-down lists the options in the new order; step 4 the chart's bands follow the new order and every reading is still against the option it was entered as; step 5 the same grip is there

### UAT-IMP-045 — A link to a view of the Improvement tab
persona: member
modules: improvement/viewLink.ts improvement/improvementTab.ts links.ts sessionView.ts
preconditions: the hosted app; initiatives at two organisations, in two years and of two methods; a second person who cannot see one of the confidential initiatives in that view
steps:
1. On Improvement, move to an organisation below your own, open Filters and choose a year and a method, type a word in the search, and choose Gantt.
2. Press ⋮ and "🔗 Copy link to this view". Read the menu.
3. Close the player completely. Paste the link into the browser's address bar and open it.
4. Change a filter, go to another tab and come back.
5. Send the link to the second person, who opens it.
6. Open the app by its plain link, with no view in it.
7. Paste the link again with a few characters of its end deleted, and open it.
expected: step 2 the first row of the menu reads "✓ Link copied" for a moment and the menu closes; where the host refuses the clipboard a box shows the link to copy; step 3 the app opens on the Improvement tab at that organisation, with that year, method, search word and the Gantt; step 4 after a few seconds the tab is as you left it, not as the link said; step 5 they see the same organisation, filters and view, without what they may not see; step 6 the app opens as it always has; step 7 the app opens on the Improvement tab in its plain view (or the hub), with no error

### UAT-IMP-046 — A template offered at some sites only
persona: superadmin
modules: improvement/templateModel.ts improvement/templateWizard.ts improvement/improvementTab.ts problems/makeInitiative.ts store/templates.ts screens/settingsOrg.ts
preconditions: a company with two sites; two active templates; an initiative already made from one of them; a Problems card on a board at each site; a site that may be renamed (dev only)
steps:
1. Settings → Improvement: open one template. On its first step read "Sites".
2. Tick the first site only, go to Review and read it, and save. Read the template's line in the list.
3. On Improvement, at the first site, press "＋ Initiative". Then move to the second site and press it again.
4. At the company level, with no site in scope, press "＋ Initiative" as a person whose own site is the second site.
5. On a board at the second site, make a problem an initiative. Do the same on a board at the first site.
6. Open the initiative that was made from the template before, at the second site.
7. Open the template again, untick the site and save. Press "＋ Initiative" at the second site.
8. (Dev only.) Tick the first site again and save. In Settings → Organisation rename that site. Open the template, and press "＋ Initiative" at the renamed site.
expected: step 1 "Sites" is under Company (or under Kind where there is one company): a tick box for each site of the template's company, none ticked, with the words that none ticked means every site; step 2 Review reads "Sites: <the site>" and the list's line names the site; step 3 the first site is offered both templates, the second only the one with no limit; step 4 the person's own site decides: the limited template is not offered; step 5 the same rule: not offered at the second site, offered at the first; step 6 it is unchanged and still runs on its template; step 7 Review reads "Sites: all sites" and the second site is offered both again; step 8 the template's tick is on the site under its new name, and the renamed site is still offered the template

### UAT-IMP-047 — Every metric's latest reading, on a list of many
persona: siteadmin
modules: improvement/metricValues.ts store/series.ts
preconditions: a site with initiatives whose metrics are of each kind: a number of their own, a value driver, good / bad, a picklist, and one read once a year or with no reading for months
steps:
1. Home → Improvement. Note the metric chips and statuses of six initiatives, one of each kind.
2. Open each one's metrics and compare the latest reading and its date.
3. Enter a new reading on one, go back to Improvement and find it.
4. Home → Priorities. Open a priority whose tile shows metrics.
expected: step 2 each reading and date is the one the list shows; the old reading is shown as old, not as "No data"; step 3 the list shows the new reading; step 4 the tile's charts and figures are as before

### UAT-IMP-048 — Two people change one initiative and both are kept
persona: siteadmin
modules: store/initiatives.ts improvement/initiativeMerge.ts improvement/binding.ts
preconditions: an initiative with a charter, a sponsor role and two linked priorities; two windows, side by side
steps:
1. Open the initiative's charter in both windows.
2. In the first, change the description. In the second, change another field and add a person to the team.
3. Close both and open the initiative again.
4. Leave its Edit details open in the first window. In the second, raise its flag from the board's header with a note.
5. In the first, change the title and save. Look at the board again.
expected: step 3 the description, the other field and the person are all there; step 5 the title is new and the flag and its note are still there

### UAT-IMP-049 — A linked field changed by another shows on the open charter
persona: siteadmin
modules: improvement/binding.ts store/initiatives.ts live/takeIn.ts live/clashNotice.ts main.ts
preconditions: an initiative whose charter has the description linked; two windows, side by side
steps:
1. Open the charter in both. Change the description in the first. Watch the second.
2. Press into the description in both. Change it in the first and press outside it. Change it differently in the second and press outside it.
3. Press "Use theirs" in the second.
4. Leave the charter open in the first. In the second, go to the initiative's Edit details and change its title there. Wait a minute.
expected: step 1 the new words show in the second within about five seconds; step 2 the second says that both changed the description and gives both wordings; step 3 the first's words are back in both windows; step 4 the title on the charter follows

### UAT-IMP-050 — Going from field to field on a charter, without stopping
persona: lead
modules: controls/CanvasCard/editor.ts
preconditions: an active initiative whose charter has at least two linked fields that take typing (the description and one more) and two fields that are not linked
steps:
1. Open the charter. Press into the description, add a word, then press straight into the other linked field and go on typing for five seconds.
2. Press out of it. Read both fields.
3. Press into an unlinked field, type a word, then press ONCE on the other unlinked field and type.
4. Type in an unlinked field and press Enter. Type in it again and press Escape.
5. Type in an unlinked field, press into the description and leave the cursor there for three seconds. Go back to the board and look at the charter's tile.
expected: step 1 the cursor stays where you type, all through; step 2 both hold what you typed; step 3 the second field opens at the one press; step 4 Enter keeps the words, Escape puts back the ones before; step 5 the tile shows both fields' words, and no text box

### UAT-IMP-051 — A picklist option is reworded and its readings follow it
persona: siteadmin
modules: improvement/optionsEditor.ts improvement/optionsModel.ts improvement/metricsList.ts improvement/metricValues.ts improvement/metricsCard.ts store/gridCells.ts store/series.ts
preconditions: an initiative with a status picklist metric of its own that has six or more readings, at least two of them under one option, shown on a priority's tile
steps:
1. Edit details → Edit… on the metric. Change the wording of the option with two readings. Read under the options.
2. Save the metric and the details. Open its chart, then Update values, then the priority's tile.
3. Edit the metric again. Press × on an option that has readings. Read under the options.
4. Press "It's now…" and choose another option. Read the line, press Undo, then choose it again. Save.
5. Look at the chart again. Enter a new reading.
expected: step 1 a line says how many past readings change, from which words to which; step 2 every reading is still there, under the new words, in all three places; step 3 a line says how many past readings have the words that are no longer an option; step 4 the line then says what they will read, and Undo brings the first line back; step 5 the readings of the option you removed show under the one you chose, and the new reading is saved

### UAT-IMP-052 — A value driver's picklist option is reworded
persona: siteadmin
modules: improvement/vdt/settingsTab.ts improvement/vdt/valuesTab.ts improvement/vdt/grid.ts store/driverSeries.ts
preconditions: a value driver measured as "Pick from a list" with readings under two or more options, linked to an initiative's metric
steps:
1. Open the driver's settings. Change one option's wording. Read under the options. Press Save driver.
2. Open the tree's values, and the initiative's metric.
expected: step 1 a line says how many past readings change; step 2 every reading is still there, under the new words, in both places

### UAT-IMP-053 — A finance pack is imported as it reads
persona: siteadmin
modules: improvement/vdt/importPack.ts improvement/vdt/valuesTab.ts improvement/vdt/driverMerge.ts store/valueDrivers.ts
preconditions: you may enter values on Home → Value drivers; two numeric drivers with no formula, one of them shown as a percent; an Excel sheet with a column of their names, then plan and forecast with thousands separators
steps:
1. Press "Import from finance pack…" and paste the rows from Excel. Read under the box.
2. Change one figure to TBC and one to (500). Read under the box. Press Import, then Close.
3. Open each driver.
4. While this window stays open, a second person renames one of the drivers in Settings → Value drivers. Enter a plan figure on that driver here.
expected: step 1 each driver is listed with the plan and forecast that will be stored, 2,000 as 2,000 and 85 on the percent driver as 85%; step 2 the TBC line is under "Will not be stored" with what was read, and (500) reads as -500; after Import what was stored is listed; step 3 the figures are those listed; step 4 the new name stays, and so does the figure

### UAT-IMP-054 — A template's cards and their stages are kept together
persona: superadmin
modules: improvement/templateWizard.ts screens/composer.ts
preconditions: a template with two or more stages and a board of two or more cards
steps:
1. Settings → Improvement → Edit the template, step "Initiative board". Add a card on the left and save it. Read the pane on the right.
2. Choose a stage for the new card, and tick another as mandatory.
3. Drag a card to another place. Read the pane. Go to another step and come back.
4. Reload the app and open the step again.
expected: step 1 the new card is in the pane at once; steps 2 to 4 every card stands where you put it, with the stage and the tick you gave it

### UAT-IMP-055 — A template and a value driver ask before typed work goes
persona: superadmin
modules: improvement/templateWizard.ts improvement/vdt/settingsTab.ts screens/settings.ts
preconditions: a template; a site with two value drivers
steps:
1. Edit the template, change its name only and, with the cursor still in the name, press ✕ once. Press Cancel. Press Home, then Cancel. Press the browser's Back, then Cancel. Press Discard in the bar.
2. Change the name again and press Save now. Press Home.
3. Settings → Value drivers, on a window about 1,200 wide, at a site whose tree is wider than that. Press a driver. Change its definition, then press another driver, an arrow, the Site box and another tab, with Cancel each time.
4. Press another driver and choose "Save changes". Go back to the first.
expected: step 1 the first press of ✕ asks, and the bar shows; each way out asks, and Discard puts the name back; step 2 it is saved and Home opens with no question; step 3 the driver's fields stand beside the tree, which scrolls in its own box; each way out asks, and the words are still there after Cancel; step 4 the other driver opens, and the first has the new definition
