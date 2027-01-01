# Settings, people & organisation

Personas: user, siteadmin (a site admin of one site), superadmin. The site needs the organisation tree with at least two sites, a roster, and the directory connector signed in.

## Journey 1 — People

### UAT-SET-001 — A site admin adds a person from the directory
persona: siteadmin
modules: screens/settings.ts store/people.ts
preconditions: signed in as a site admin; someone in the directory who is not yet on the roster
steps:
1. Settings → People; type the person's name in the search box; "Search directory & add".
2. On the hit, ＋ Add; read the placement row; pick a department, an area and a team; "Add to roster".
3. Search the roster for them.
expected: the note at the top says site admins add people from the directory into their site; the directory matches show; the placement row's Site is fixed to the admin's own site and Role to User (both greyed, with a tooltip saying why), Department offers the site's own, Area the department's, and Team the area's (greyed until an area is chosen); the person lands on the roster placed in that site; a super admin sees the full placement row with every site and role

## Journey 2 — Access control

### UAT-SET-002 — Members of the document control groups
persona: superadmin
modules: screens/settings.ts docs/groupMembers.ts store/accessGroup.ts
preconditions: the Document controllers and Owners & approvers groups linked under Settings → Access control, both owned by you in Entra; a person in the directory who is in neither
steps:
1. Settings → Access control → Document controllers → Members…; read the note and the ownership line.
2. Search the directory for the person; ＋ Add. In Entra (or the Owners & approvers → Members… dialog) check the owners & approvers group.
3. Remove them from Document controllers; confirm. Check the owners & approvers group again.
4. Owners & approvers → Members…: add and remove someone.
5. Settings → Users: read the Document roles column; tick Controller on a person; untick Owner/approver on another.
expected: the Users register's Document roles column shows a Controller and an Owner/approver box per person, ticked from the groups' live membership, writable only for a super admin who owns the group (the tooltip says why otherwise, and your own Controller box cannot be unticked); ticking Controller also ticks Owner/approver; unticking asks first and a refusal reverts the box with the reason under the row; Members… shows only on a linked group; the controllers dialog says an add also makes the person a member and owner of the owners & approvers group; after the add they are a controller AND a member and owner of the pool; after the remove they are no controller and no longer an owner of the pool but still its member; the pool dialog adds and removes members alone; removing the group's only owner is refused with a readable line; you cannot remove yourself

## Journey 3 — Processes

### UAT-SET-003 — A site's own process hierarchy
persona: siteadmin
modules: processes/settingsTab.ts processes/migrate.ts store/processes.ts shared/schema/process.ts
preconditions: you are a site admin of a site with no process hierarchy yet; the central hierarchy has a type with areas and processes
steps:
1. Settings → Processes: your site is the only chip; read the starter.
2. Clone the central type (or Start empty); add an area, a process beneath it and a sub-process; rename one; reorder two by drag; archive one.
3. Open a ritual's wizard, an initiative's header form and a value driver for your site.
expected: the tab shows only your site, no Central hierarchy chip; cloning creates the tree in the site's own words with every node reading "↔ <central name>" greyed (a super admin sets links) and the status line counts the rituals, initiatives and value drivers re-pointed; edits write at once and the term-set push line reads under the tree; the pickers in the wizard, the initiative form and the value driver cascade through YOUR site's tree, never the central one

### UAT-SET-004 — Links to the central hierarchy
persona: superadmin
modules: processes/settingsTab.ts shared/ui/processPicker.ts shared/schema/process.ts
preconditions: a site with its own tree; the central hierarchy with two types
steps:
1. Settings → Processes → the site chip → "↔" on an area → pick a type and a central process → Link.
2. On a process beneath that area read its link; open it and press Inherit.
3. Central hierarchy chip → the type → read the "↔ n site nodes" count on the central node; rename it.
expected: the area reads "↔ Type › Process"; the node beneath reads the same with "(inherited)"; Inherit on a node with its own link clears it back to the inherited one; the central node's count shows the explicit links; renaming a central node does not touch the term set (the central tree does not sync) and the site node's label in the Improvement tab's company-scope filter follows

### UAT-SET-005 — Initiatives compared across sites
persona: superadmin
modules: improvement/improvementTab.ts shared/ui/processPicker.ts shared/schema/process.ts
preconditions: two sites whose trees link a node each to the same central process; an initiative on each naming its site's node
steps:
1. Improvement tab at company scope (no site) → Filters → "Process (across sites)" → the type, then the process.
2. Switch the scope to one site → Filters → Process.
expected: at company scope both initiatives match the central pick and the filter count reads 1; at site scope the Process filter cascades through that site's own tree and matches only its initiative

## Journey 4 — Versions

### UAT-SET-006 — People on an old build are told, then gated
persona: superadmin
modules: release/gate.ts screens/settings.ts shared/schema/release.ts
preconditions: two devices (or a browser and the phone) open on the app; Settings → Branding → Version readable
steps:
1. Settings → Branding → Version: read "This device", "Current build" and "Oldest build allowed". Press "Make this build current" if it is not.
2. Leave device B open. Push a new build (or on device A press "Make this build current" after a push). Wait up to five minutes on device B, or switch away from its tab and back.
3. On device B close LeanBoard and open it again.
4. On device A press "Require this build"; on a device still on the older build, open a card editor, make a change, wait.
5. Settings → Users: find the two people.
expected: step 1 names the device's build (v0.x.y, "+n" past a tag) and who recorded the current one; step 2 device B shows an amber banner under the top bar naming both builds and asking to close and reopen, nothing is blocked; a device that OPENS on the old build (a cached player) sees the full-screen gate instead and cannot use the app; step 3 clears it and, on a clean build newer than the record, records itself as current; step 4 the old device shows the red banner while the editor holds unsaved work and the gate as soon as it is saved or closed; "Clear the minimum" lifts it; step 5 each person's row reads "Last opened on <build>"

## Journey 5 — Bulk-adding a site's people

### UAT-SET-008 — The roster pages
persona: superadmin
modules: screens/settings.ts
preconditions: a roster of more than 50 people
steps:
1. Settings → Users; read the count line and the list; scroll to the bottom.
2. Next ›; then filter by a site with fewer than 50 people; then clear the filter.
3. Type part of a name in the search box.
expected: the tab opens with the first 50 people and the count reads "n of n people · 1–50 of n" where n is the WHOLE roster (a roster of several thousand is counted in full, not the first 500); a pager under the list reads "Page 1 of m · 1–50 of n" with ‹ Previous greyed; Next › shows 51–100 and scrolls the list head into view; a filter that fits one page shows no pager; every filter and the search start again from page 1; job titles fill in for the rows on screen only (the search matches name and email everywhere, job title on rows that have been shown)

### UAT-SET-009 — Access diagnostics time the membership roads
persona: user
modules: docs/accessProbe.ts store/accessGroup.ts
preconditions: the hosted app; a Document controllers group linked (the Owners & approvers group optional)
steps:
1. Settings → Access diagnostics → Run diagnostics; wait for "Done.".
2. Read the "Membership roads" block.
expected: the block shows the documents config row's read time, then per linked group five timed lines — the listing (today's road, with the member count), the filter road for you and for a non-member, the path road for you and for a non-member — and a VERDICT line naming which one-call road agreed with the listing on both answers, with its time against the listing's; a non-member always reads "not a member"; nothing is written and no group is changed

### UAT-SET-007 — Import a site's team from the directory
persona: superadmin
modules: people/importTeam.ts store/directoryWalk.ts shared/schema/teamImport.ts
preconditions: a site with a site owner and at least one department owner set in Settings → Organisation; some of that site's people not yet on the roster; one of them placed on a different site
steps:
1. Settings → Users → "Import a site's team…" → pick the site; read the "Start from" chip; add a second starting person by search; remove it again.
2. Walk the directory; watch the progress line.
3. In the list: read the counts; find a person under a department owner and read their proposed department; find the one on another site; tick "Show skipped and already here".
4. Untick one person, change another's department, tick the other-site person; press "Add n".
5. Run the import again for the same site.
expected: step 1 the chip reads the site owner with "site owner", a searched person can be added and removed; step 2 the line counts people, managers and levels; step 3 the counts add up to the total, people under a department owner carry that department (an area owner's team carries the area too), the directory label fills gaps blind to case, disabled / guest / no-mailbox / office-elsewhere accounts are unticked with a red or amber chip and hidden until the toggle, the other-site person is unticked with an "on <site>" chip; step 4 the ticked people appear on Users as users of the site with the chosen departments, the moved person now shows the new site, the result names the access group's members added; step 5 everyone just added reads "already here" and the button is disabled with 0 to add

## Journey 6 — A slow connection

### UAT-SET-010 — The host is slow to answer at boot
persona: user
modules: runtime.ts screens/hub.ts loading.ts
preconditions: the hosted app on a slow connection (throttle the browser's network to "Slow 3G" in its developer tools, or open the app over a poor mobile link)
steps:
1. Open the app; watch the loading spinner.
2. With the network throttled hard enough that the host never answers (offline for the first 20 seconds), open the app again; read the message.
3. Restore the connection; close and reopen the app.
expected: step 1 the spinner stays while the app asks the host again (three tries, each wait longer than the last, about 17 seconds in all) and My day opens with the real data — never the "Demo mode" note or demo rituals and people; step 2 a note reads that Power Apps did not answer after three tries and to close and reopen the app or refresh the browser, with no reload button; step 3 the app opens normally

### UAT-SET-011 — Switching Settings tabs while one is still loading
persona: superadmin
modules: screens/settings.ts loading.ts
preconditions: a roster and organisation big enough that Users and Organisation take a moment to load (or the network throttled)
steps:
1. Settings → Users; before it has painted, click Organisation; then Branding.
2. Wait for Branding to paint; scroll the whole page.
3. Back on Organisation, change a name, then switch to Users before saving; answer the unsaved-changes prompt.
expected: each tab shows a spinner until its own sections arrive; step 2 the page holds Branding's sections only — nothing from Users or Organisation lands on it, and the section strip's pills name Branding's sections; step 3 the unsaved-changes prompt belongs to the tab you were on, and Users opens clean after Discard


### UAT-SET-012 — Due date changes: who is asked why, and the reasons
persona: superadmin
modules: improvement/templateWizard.ts improvement/templateModel.ts shared/schema/reschedule.ts actions/reschedule.ts
preconditions: super admin; an initiative action with a due date that has already been moved once with the reason "Scope changed"
steps:
1. Open Settings → Improvement and read "Due date changes".
2. Add the reason "Supplier late"; drag it to the top; rename "Scope changed" to "Scope grew"; remove "Waiting on parts" and confirm.
3. Try to add "supplier late" and "Other".
4. Leave Settings, wait a minute, open the initiative action, move its due date later and press Save. Read the reasons, then open the "Due date moved…" line under the comments.
5. In Settings → Value drivers change who may edit values (any change that saves), then return to Improvement.
6. Set "Ask for a reason on" to "All actions"; a minute later move a ritual action's due date later.
expected: step 1 the section explains the rule, shows "Ask for a reason on: Initiative actions only" and lists Waiting on parts, Resource unavailable, Scope changed, Blocked by another action, then a dashed "Other — Always offered · needs a note" with no handle or ×; step 2 each change saves at once (the remove asks first and says past moves keep the reason); step 3 neither is added — a repeat in any capitals and "Other" are refused; step 4 the question offers Supplier late first, Scope grew, no Waiting on parts, and Other last; the earlier move still reads "Scope changed"; step 5 the reasons and the choice are unchanged by the other tab's save; step 6 the ritual's action now asks why. A site admin does not see the section

### UAT-SET-013 — No empty row above a tab's first section
persona: superadmin
modules: settingsStrip.ts screens/settings.ts
preconditions: super admin; a connection slow enough that a Settings tab shows its spinner for a moment (a first open of the day, or a throttled network)
steps:
1. Open Settings → Improvement and wait for the templates to appear. Read the space between the section pills and "Initiative templates".
2. Open Value drivers, Priorities, Health checks and Documents in turn, waiting for each to finish loading.
3. Switch quickly back and forth between Improvement and Priorities several times.
expected: on every tab the first section's card sits directly under the pills — there is never an empty white card (a blank bordered row) above it, during the load or after it; the spinner shows on the tinted ground with no card around it; tabs that open with content before their first heading still show that content in a card of its own

### UAT-SET-014 — Strategic pillars, year by year
persona: superadmin
modules: priorities/settingsTab.ts priorities/model.ts store/priorities.ts prompts.ts
preconditions: super admin; pillars and sub-pillars that have been in force since last year, with priorities under some of them; next year on offer
steps:
1. Settings → Priorities → Strategic pillars. Read "Year in view" and the list.
2. Set the year to next year. Add a sub-pillar and name it. Save. Look at this year and next year on the Priorities tab.
3. With this year in view, rename a sub-pillar that priorities sit under and leave the field. Save.
4. On the Priorities tab compare this year and last year. Back in Settings, open "Other years".
5. Change a sub-pillar's "Under:" to another pillar. Save and compare the years.
6. Press × on a sub-pillar that has priorities; read the question. Press × on one that has none.
7. Look along a sub-pillar's row for a "Follows" control.
expected: step 1 the list shows the pillars in force this year, with a note saying what adding does, and a "Change for <next year>…" button beside the year; step 2 the new sub-pillar is a column next year and NOT this year; step 3 NOTHING is asked — a rename in the list is the row's name for every year it covers (a new name FROM a year is "Becomes" in the year-change panel, UAT-SET-017); step 4 the new name shows on every year the row covers, with the same priorities under it; "Other years" lists rows not in force in the year in view, with their spans; step 5 nothing is asked — it sits under the new pillar on every year the row covers; step 6 a sub-pillar in use is ENDED after the year before the one in view ("ended rather than deleted"), never deleted; an unused one is removed as before; step 7 there is none — which row follows which is set in the year-change panel only (2026-11-25 report 1)

### UAT-SET-015 — Status: the recency window and the three colours
persona: superadmin
modules: priorities/settingsTab.ts improvement/status.ts priorities/model.ts
preconditions: an initiative whose last status update is 20 days old and is otherwise on track; Settings → Branding has a state palette
steps:
1. Settings → Priorities: read the sections. In Status set "No status update for (days)" to 14 and Save.
2. Open Priorities and the initiative's board.
3. Settings → Priorities → Status: set the Support needed colour to another palette entry; Save; open Priorities.
4. Set the days back to 35.
expected: step 1 the section "Period" no longer mentions a ratio rule and there is no "Ratio rule — red above (%)" field; a "Status" section explains the rule in a paragraph and carries the days and three colour pickers listing the state palette's entries (a state whose key is not in the site's palette reads "Default … colour (not in the palette)"); step 2 the initiative is Off track with "No update for 2 weeks" and its board's band says "No update for 20 days"; step 3 every Support needed edge, circle and chip takes the new colour, and so do the action dialog's "⚑ Flag for support" button and the ⚑ beside a flagged action; step 4 the initiative returns to On track

### UAT-SET-016 — The period is the calendar year
persona: superadmin
modules: priorities/settingsTab.ts priorities/model.ts
preconditions: priorities and initiatives that started in earlier years
steps:
1. Settings → Priorities: read the "Period" section.
2. Open Priorities and open the year picker; open Improvement and its Period filter.
3. Create a priority and an initiative; read the year each starts in.
expected: step 1 the section says the period is the calendar year and offers nothing to choose — no period mode, no financial-year start month, no label prefix, no custom label or label list; step 2 the years run in order from the earliest start to next year, the current year marked, every priority and initiative in the years it was live in before; step 3 both start in the year being viewed, written as four digits ("2026")

### UAT-SET-017 — The year change: what each pillar and sub-pillar becomes next year
persona: superadmin
modules: priorities/yearChange.ts priorities/yearChangePanel.ts priorities/settingsTab.ts priorities/model.ts store/priorities.ts
preconditions: super admin; this year's structure with two pillars, each with two or three sub-pillars, and priorities under them at the company AND at a site and a department; next year untouched; a meeting board whose Priorities card rotates on one sub-pillar
steps:
1. Settings → Priorities → Strategic pillars, year in view = this year. Press "Change for <next year>…". Read the panel; press Cancel. Press it again.
2. Set two sub-pillars to "Becomes"; press "＋ Sub-pillar for <next year>", name it, choose its pillar, and pick it as the target of BOTH. Read the footer.
3. Press "＋ Pillar for <next year>" and name it. Set one pillar to "Becomes" that new pillar. Read its sub-pillars' rows.
4. Set the sub-pillar the board's card rotates on to "Ends". Read the footer.
5. Set a pillar to "Ends" while one of its sub-pillars still reads "Continues". Read the footer and the Save button.
6. Put step 5 right (move that sub-pillar under another pillar, or end it). Press "Save <next year> structure".
7. On the Priorities tab read this year and next year, at the company, the site and the department.
8. Back in Settings press "Change for <next year>…" again. Change one "Becomes" back to "Continues" and Save. Read next year again.
9. Set the year in view to LAST year and press "Change for <this year>…".
expected: step 1 the panel is titled "Change from <this year> to <next year>"; each pillar and sub-pillar of this year is a row with the number of priorities it carries across EVERY org, and one answer — Continues, Becomes, Ends; every row opens on Continues, the footer says "Nothing changes between …" and Save is greyed; Cancel leaves everything as it was; step 2 two rows naming one target is a merge — the footer says every priority keeps a place; step 3 the new pillar's row has the cursor when added; the sub-pillars of the pillar that becomes it read "Under <the new pillar>"; step 4 the footer counts the priorities that would be left Unplaced, by sub-pillar and by org, and NAMES the board whose card rotates on the ended sub-pillar; step 5 a red line says the sub-pillar continues but its pillar ends, and Save is greyed with "Still needed: …"; step 6 the save counts its steps and closes; step 7 THIS year is exactly as it was; NEXT year shows the new structure and every priority under the two merged sub-pillars sits under the new one, at the company, the site and the department alike — nobody re-filed anything; the priorities under the ended sub-pillar are in the Unplaced zone; step 8 the panel opens on what was saved (each row reads what was decided — a sub-pillar carried under a new pillar reads "Continues"); taken back, that sub-pillar is a column next year again and its priorities return to it; step 9 the panel opens for last year into this year with a line saying it is an earlier change and that later years' mappings stay as they are. If a save stops part-way the panel says how many of its steps were saved, that this year is as it was, and to press Save again

### UAT-SET-018 — Adding a pillar or sub-pillar keeps the cursor in the new row
persona: superadmin
modules: priorities/settingsTab.ts
preconditions: super admin; three or more pillars, each with sub-pillars; pillars from an earlier year so "Other years" has rows
steps:
1. Settings → Priorities → Strategic pillars. Open "Other years".
2. Under the FIRST pillar press "＋ Add sub-pillar" and type a name straight away.
3. Press "＋ Add pillar" and type a name straight away.
expected: step 2 the cursor is in the new row, under the first pillar; the page has not jumped to the foot of the list; what is typed lands in the new row and nowhere else — never in another pillar's sub-pillar, and never in a row of "Other years" (2026-11-25 report 2: the cursor went to the last sub-pillar box in the whole list); step 3 the same for a new pillar

### UAT-SET-019 — Convert measures: every priority gets its one list, as it stands today
persona: superadmin
modules: priorities/convertMeasuresRun.ts priorities/measures.ts priorities/settingsTab.ts priorities/model.ts store/priorities.ts
preconditions: super admin, straight after this build is installed; priorities from before it: one with a starred primary initiative that has two starred metrics, one with ticked objectives and no primary, one with metrics of its own, one with more than four altogether. Note what each tile shows BEFORE step 2
steps:
1. Settings → Priorities → Measures. Read the line and the button.
2. Press "Convert measures". Read the line.
3. On the Priorities tab read each of the four tiles; open each → Objectives.
4. On the first priority's primary initiative, star a different metric and unstar one. Read the priority's tile.
5. Return to Settings → Priorities → Measures.
expected: step 1 the line counts the priorities that still read their measures by the old rule; step 2 it counts as it goes, then says how many were converted and how many have more than 4; step 3 EVERY tile shows what it showed before (the priority over four shows its first four and "+n"); each Objectives tab is now the one list: own metrics first, then the primary's starred metrics or the ticked ones as references to their initiatives; step 4 the tile does NOT change — a primary's stars no longer take a priority's measures over; step 5 "Every priority has its one list of measures", the button greyed. A priority created on this build has its list from the start and is never counted. Pressed again after a failure, it takes only what was left

## Journey 7 — Search pickers (backlog programme tranche 5)

### UAT-SET-020 — The Users directory search lists twelve at most, and Enter runs it
persona: superadmin
modules: screens/settings.ts people/directoryAdd.ts
preconditions: a common first name that matches more than twelve people in the directory
steps:
1. Settings → Users. Type the common name in the search box and press Enter.
2. Type more of one person's name and press Enter again.
expected: step 1 the roster filters as you type; Enter opens "Directory matches" exactly as the "Search directory & add" button does, with twelve people and the line "Showing the first 12. Type more of the name and search again."; step 2 a shorter list with no line under it; ＋ Add… places and adds as before

### UAT-SET-021 — An organisation owner is chosen with the app's one owner picker
persona: superadmin
modules: screens/settings.ts priorities/dialogs.ts people/directoryAdd.ts
preconditions: a department with no owner; someone in the directory who is not on the roster; someone on the roster whose access is revoked
steps:
1. Settings → Organisation. Press "＋ Owner" on the department. Type three letters of the new person's name.
2. Pick them under "In the directory — not yet in the app". Save. Find them in Settings → Users.
3. Press the owner chip again and search for the revoked person.
4. Press "Clear owner".
expected: step 1 the roster's matches show first and the directory is searched by itself; step 2 they are the department's owner and are on the roster at THAT site and department (a company's owner lands with no site); step 3 the revoked person is not offered, from the roster or from the directory, and nothing restores their access (that stays in Settings → Users); step 4 the owner is cleared; a site admin's new person lands at the site admin's own site

### UAT-SET-022 — Team import's starting person and UAT testers search as you type
persona: superadmin
modules: people/importTeam.ts uat/settingsTab.ts shared/ui/typeAhead.ts
preconditions: a site with an owner; an open UAT run
steps:
1. Settings → Users → "Import a site's team…". In "Add another starting person" type three letters and wait. Pick someone, then search for them again.
2. Settings → UAT → a run's testers. Type two letters of a roster name; pick with ↓ and Enter; type another.
expected: step 1 one directory search goes out after the typing pauses; the pick becomes a chip; searched again they show greyed with "already a start"; step 2 the roster matches show at once, the pick joins the testers and the cursor stays in the box; a tester already chosen is not offered

## Journey 8 — Field interfaces (field-interface-plan-2026-11-29)

### UAT-SET-023 — The camera test says whether this device may scan
persona: user
modules: cameraProbe.ts screens/settings.ts
preconditions: the hosted app on a phone and on a laptop; a QR code to hand (any one)
steps:
1. Settings → My profile → Camera test → "Test the camera". Answer the browser's prompt, if it asks.
2. Read the two lines at the top of the result. If the picture shows, point it at the QR code.
3. Press "Copy the result". Press Stop. Leave the tab while the camera is running, on a second try.
expected: step 1 either the camera's picture shows, or a line says it was REFUSED and who refused (the frame LeanBoard runs in, this device's own setting, no camera, a busy camera); step 2 the first line reads "CAMERA: ALLOWED" or "CAMERA: REFUSED" and the second says whether the device reads QR codes by itself; where it does, the code's text shows as text and nothing opens; step 3 the result is on the clipboard (or a line says to copy it by hand); Stop turns the camera off, and so does leaving the tab; no picture is stored or sent

### UAT-SET-024 — Document interfaces: the list, a new interface from the template
persona: siteadmin
modules: docs/fieldUi/builderUi.ts docs/fieldUi/builderTab.ts docs/fieldUi/builderModel.ts docs/fieldUi/builderData.ts docs/fieldUi/store.ts docs/fieldUi/model.ts screens/settings.ts
preconditions: a site with approved documents in several departments and areas, and at least one area with none; a second account that is a document controller but not an admin; a super admin
steps:
1. As the site admin open Settings. Find "Document interfaces". As the controller, and as an ordinary user, look for the same tab.
2. Press "New interface". Wait for it to open. Read the form's sections and the preview.
3. Open "Step 1" and "Step 2". Compare the ticked values with where the site's approved documents are.
4. Press "Save now" in the bar. Go back to the list ("‹ Field interfaces").
5. Make a second interface with "Duplicate" from the first one's ⋮, save it, and move it above the first with the arrows. Reopen Settings.
6. As a super admin press "New interface".
7. As the site admin open a company-wide interface.
expected: step 1 the tab is the site admin's last tab; a controller who is not an admin, and a user, have no such tab; step 2 the builder opens named "<Site> documents" with every Documents library except UAT-only ones, one pre-filter (Organisation: the site), three steps (department, area, document type) and the list Document, Type, Approved; the preview on the right is the working interface, wide; step 3 only values that hold approved documents are ticked — the empty area is offered, unticked; "Other" is on for the area step; step 4 the interface is in the list under the site, with its steps in words, who saved it, and "Checked <today>"; step 5 the copy has "(copy)" in its name and its own link; the order chosen holds after reopening; step 6 a super admin is first asked which site, or the whole company; step 7 it opens to look at ("View"), nothing in it can be changed, and it has no arrows and no Delete

### UAT-SET-025 — Document interfaces: pre-filters, steps, tiles and the list
persona: siteadmin
modules: docs/fieldUi/builderUi.ts docs/fieldUi/builderModel.ts docs/fieldUi/page.ts docs/fieldUi/source.ts
preconditions: the interface of UAT-SET-024, open in the builder
steps:
1. Under Pre-filters press "Change", unfold the site and tick one department only. Press "Done".
2. Under "Add a pre-filter…" choose another column, tick a value, then remove that pre-filter with ✕.
3. In Step 2 untick an area; give another a short name; move one up with its arrow; press "Sort A to Z".
4. In Step 1 untick a department that has ticked areas. Read Step 2.
5. Change Step 3's column, then put it back. Press "Tick only values with documents".
6. Switch a step's "All" tile and "Other" tile off and on. Remove a step, then "Add a step".
7. Under "The list" tick columns until no more can be ticked; reorder two; set the sort to Approved, newest first.
8. In the preview tap through to a list and open a document. Switch the preview to Phone.
9. Narrow the window until the preview leaves the side.
10. Change something, then press "‹ Field interfaces".
expected: step 1 a ticked value shows everything beneath it ticked and greyed; after "Done" the steps keep only the tiles inside the pre-filter and the preview follows; step 2 the column's tree appears for ticking; ✕ removes the pre-filter; step 3 the preview shows each change within a moment — the tile gone, the short name on the tile, the new order; step 4 the department's areas leave Step 2 with it; step 5 a new column clears the step's ticks; "Tick only values with documents" reads the documents once and ticks exactly the values that hold some; step 6 the "All" and "Other" tiles come and go in the preview; three steps at most; step 7 Document cannot be unticked; a fifth column cannot be ticked ("4 columns at most after Document"); the preview's list follows the columns and the sort; step 8 the list holds real approved documents and one opens in the viewer; the phone preview is a phone's width; step 9 "Form" and "Preview" become two views with a switch; step 10 it asks whether to save, discard or stay

### UAT-SET-026 — Document interfaces: Check, and links and QR codes for the wall
persona: siteadmin
modules: docs/fieldUi/builderUi.ts docs/fieldUi/builderModel.ts docs/fieldUi/builderData.ts docs/fieldUi/linkDialog.ts docs/fieldUi/model.ts
preconditions: a saved interface; in it, tick one value known to hold no approved document, switch "All" and "Other" off on one step and untick a value there that does hold documents; a term renamed in SharePoint's term store since the interface was saved; a phone
steps:
1. Press "Check". Read the panel and the preview's tiles.
2. Press "Show them" on the unreached documents. Press "Untick the empty tiles". Press "Update from the term store".
3. Change a tile by hand. Read the panel and the preview. Save, and read the interface's row in the list.
4. Open a saved, unchanged interface and press Check. Go back to the list.
5. From a row's ⋮ press "Link and QR code". Choose a department, then an area. Press "Copy link" and "Download picture". Scan the picture with the phone.
6. In the builder walk the preview to a place and press "Link and QR code" at the top.
7. Untick a tile that was saved, and press "Save now".
8. Delete an interface from its ⋮. Open its old link.
expected: step 1 the panel says how many approved documents are covered, names the tile that holds none, says how many documents no tile reaches, and names the renamed term; each tile in the preview shows its count; step 2 the unreached documents are listed with the value they carry; the empty tile is unticked and the panel says every tile holds a document; the tile takes the term's new name; step 3 the panel says it changed since the check and the counts leave the preview; the row reads "Changed since it was checked"; step 4 the row reads "Checked <today>" without a save; step 5 each choice changes the code and the link; the picture is the code with the interface's name and the place under it; a line says the code opens the Power Apps app on a phone and the link is for a browser; scanned with the PHONE'S OWN CAMERA (iPhone and Android, the Power Apps app installed) it opens the Power Apps app — not the browser — at THAT place, and does so again when LeanBoard is already open on another page; "Copy link" gives the web link, which opens in a laptop's browser; step 6 the dialog opens at the place the preview shows; step 7 it asks first, naming the tile and saying a code for it will open one step higher; the old code then opens the step above; step 8 it asks first and says links and printed codes stop working; the old link says the interface is no longer there

### UAT-SET-027 — Document interfaces: the "Saved views" section
persona: superadmin
modules: docs/sharedViewsSection.ts docs/sharedViews.ts docs/sharedViewsStore.ts docs/fieldUi/builderUi.ts docs/fieldUi/builderTab.ts links.ts
preconditions: the shared views of UAT-DOC-128: two for one site, one for another, two company views, one of them sharing its name with a view of the first site; a site admin of the first site
steps:
1. As the super admin open Settings → Document interfaces and scroll to "Saved views".
2. Move a view down with its arrow. Open the views menu in Documents as a reader of that site.
3. Press "Open" on a view.
4. From a company view's ⋮ press "Move to…" and choose a site. Do the same with the company view whose name the site already has.
5. From a ⋮ press "Rename", then "Copy link" and paste it in a new tab, then "Delete".
6. As the site admin open the same section.
expected: step 1 the views are grouped "<Site> views" per site, then "Company views", each row with its name and, under it, its library and filters in words; step 2 the order chosen is the order in the Documents menu; step 3 Documents opens as "View · <name>", and Update is offered there; step 4 the view leaves "Company views" and is last among that site's; the second move asks for a new name and never replaces the site's own view; step 5 the new name shows at once; the link opens Documents with the view's filters; Delete asks first, saying who loses it; step 6 only that site's views and the company views are listed; the site's have arrows, Rename and Delete; the company views can be opened and their link copied, nothing more; there is no "Move to…"

### UAT-SET-028 — A term renamed in the term manager reaches the field interfaces that use it
persona: superadmin
modules: docs/termManager.ts docs/fieldUi/level.ts docs/fieldUi/builderModel.ts docs/fieldUi/store.ts
preconditions: a field interface with a step on the Document type column (or another term set the term manager may rename in — NOT Organisation or Process, whose names come from their own settings), saved and checked; documents under one of its tiles; the interface's link open on a second device
steps:
1. Settings → Documents → the term manager for that set. Rename the term behind one of the interface's tiles. Read the line under Save.
2. Open the interface's link afresh. Tap the renamed tile.
3. Open the interface in Settings → Document interfaces. Read the tile, and the row's saved-by, date and Check chip in the list.
4. Rename an Organisation unit in Settings → Organisation, let it sync, then open an interface with a tile for it and press Check.
expected: step 1 the save says how many field interfaces were brought up to date with the new name; step 2 the tile carries the new name and still lists its documents; step 3 the tile has the new name with its short name and place unchanged; who saved the interface, when, and its Check chip are as they were; step 4 the interface was NOT updated by itself — Check reports the tile as out of step with the term store and "Update from the term store" then Save puts it right (a rename by a sync, or one made in SharePoint, is Check's to find)

### UAT-SET-029 — The access diagnostic always finishes
persona: user
modules: docs/accessProbe.ts inTime.ts identity.ts screens/settings.ts
preconditions: any signed-in account; a way to slow or drop the network part-way through (the browser's offline setting)
steps:
1. Settings → Access diagnostics → Run. Read to the last line.
2. Run it again and drop the network as the roster line appears.
expected: step 1 the run ends with "Done."; under "Signed in as" a line says which other addresses the app knows this person by, or that it knows them by the sign-in name only; step 2 each question that does not answer within fifteen seconds is reported as "FAIL — … no answer in 15 seconds" by name, the run moves on, and it still ends with "Done." — it never stops part-way with "Running…" above it

### UAT-SET-030 — Source file download: the document types whose file may be downloaded
persona: superadmin
modules: docs/settingsTab.ts docs/sourceTypesEditor.ts docs/tickTree.ts docs/sourceDownload.ts docs/model.ts
preconditions: Settings → Documents with a managed-metadata column mapped to the Document type role; nothing saved under Source file download yet
steps:
1. Settings → Documents. Find the section "Source file download", after Lifecycle. Read its line.
2. Press Edit…. Read the tree.
3. Tick a type that has types under it. Untick one of those. Read the parent's box and the first row under it.
4. Press Cancel. Read the section's line.
5. Press Edit… again, tick one type, press Done. Read the line. Press Save in the settings bar.
6. Leave Settings, come back, and open the editor again.
7. Edit…, untick everything, Done, Save.
expected: step 1 the line says no document type may be downloaded as its source file and every download is the PDF version — the default on every install; step 2 the same tick tree as the Documents filter pane: carets, a search box for a long vocabulary, nothing ticked; step 3 every type under the parent ticks with it and none is locked; unticking one leaves a dash in the parent's box; the first row reads "<Type> only", in italics; step 4 nothing changed — the line still says no type; step 5 the line names the type ("One document type may be downloaded as the source file: Template.") and the settings bar shows unsaved changes until Save; step 6 the tick is still there and its branch is open; step 7 the line returns to "No document type…", and no viewer offers "Download file" (UAT-DOC-139 step 6)

### UAT-SET-031 — Test write access measures awkward text in a name and a comment
persona: superadmin
modules: docs/settingsTab.ts docs/writeProbe.ts docs/addressProbe.ts docs/addressMeasure.ts docs/sp.ts ../../shared/sp/address.ts
preconditions: Settings → Documents with a working or revision library exposed; the library open in SharePoint in another tab, to look for anything left behind
steps:
1. Settings → Documents → Test write access. Wait until the button reads "Test write access" again. Read the rows that begin "Awkward".
2. Read the two rows that begin "A template copy".
3. Read the row "Awkward text: summary" and the row "Awkward text: clean up".
4. Press Copy results and paste into a note.
5. Look at the library's root folder in SharePoint.
expected: step 1 after the rows of the write test come the rows of the measure: create a file, rename a file, open a file, copy to it, create a folder, create a folder that is already there, check in with a comment, find files by a word, reach a file by the connector's identifier — each with a tick and "arrived as typed" or "found"; the row "upload a file by it" has a tick and says it is a known limit of the connector (a % followed by two digits is changed) that no upload meets; the name used holds # % & + an apostrophe, an accent and a space, and the comment a ? as well; step 2 the copy the app makes now says its Created is its own, and the row beside it says how the older copy behaved, for comparison; step 3 the summary is one line listing every road with a ✓, and carries a tick itself; the clean-up row says the measure's folder was recycled; step 4 the button reads "Copied" and the note holds every row of the run, one to a line; step 5 no file or folder named "LeanBoard write probe…" remains

## Journey 9 — Master colours the app paints with (issue review 2026-12-08)

### UAT-SET-032 — Good, At risk, Issue, Flagged and Neutral cannot be removed
persona: superadmin
modules: shared/palette.ts screens/settings.ts store/config.ts
preconditions: a site whose saved master colours lack At risk (removed before this release), with a custom colour of its own; a priority or initiative with a metric short of its target
steps:
1. Without changing anything in Settings, open Priorities and find a metric or status that is short of target.
2. Open Settings and find "State palette", with the app's name and logo. Read the list.
3. Look for a × on Good, At risk, Issue, Flagged and Neutral. Hover the small key beside one of them.
4. Rename At risk to "Watch", pick another colour for it, and save.
5. Empty the name of Neutral and save. Open the list again.
6. Hover the × on Info or a custom colour, then remove a custom colour that a card uses and save.
expected: step 1 the dot or chip is amber, not grey, with nothing done by hand; step 2 At risk is back in the list after Issue, named "At risk" in the toolkit's amber, and every other colour is where it was; step 3 none of the five has a ×; the hover says the app paints with this colour, so it can be renamed and recoloured but not removed; step 4 the new name and colour show wherever At risk painted; step 5 Neutral is still in the list, named "Neutral"; step 6 the × says cards that use the colour paint grey and say "Colour removed", and the card that used it does

### UAT-SET-033 — An area holds teams
persona: siteadmin
modules: shared/schema/teams.ts shared/schema/orgAddress.ts store/config.ts screens/settingsOrg.ts screens/orgTeams.ts
preconditions: you are a site admin of a site with a department that has two areas; an older build of the app is still open in another window, if one is to hand
steps:
1. Settings → Organisation. Expand the department and read under each area.
2. Under the first area, type "A shift" in "Add team" and press ＋. Add "B shift" the same way. Then try to add "a shift" again, and "Day|Night".
3. Press ＋ Owner on "A shift" and pick a person. Press ＋ Owner again and pick a second.
4. Rename the area with its pencil. Rename "B shift" to "Days". Save.
5. Leave Settings and come back to Organisation.
6. Remove the second area's only team with its ×, then remove the first AREA with its ×. Read the page, then leave without saving and come back.
7. Open Priorities and use ▾ on the department, then on an area. Open any organisation select in the app.
expected: step 1 each area has an "Add team" box beneath it and no teams; step 2 the two teams list under their area, each marked "Team", with a pencil, "＋ Owner" and ×; the third is refused with "<area> already has a team called “a shift”" and the fourth with "A team's name cannot contain “|”"; another area may have its own "A shift"; step 3 the team shows both owners as chips, and a further "＋ Owner"; clicking an owner's chip changes or clears that one; step 4 the teams stay under the renamed area with their owners; step 5 everything is as saved; step 6 removing the area removes its teams with it — a team is never left without an area; unsaved, it all comes back; step 7 NO team appears anywhere outside Settings yet: the Priorities menu stops at areas and no select offers a team (teams reach boards, people and the new cards in later stages). An older build shows the organisation exactly as before, with no teams

### UAT-SET-034 — A team takes a roster, in the pattern's grid
persona: siteadmin
modules: shared/schema/teamRosters.ts shared/schema/teams.ts screens/rosterGrid.ts screens/settings.ts screens/orgTeams.ts store/config.ts
preconditions: you are a site admin of a site with a four-place roster pattern and a second pattern of two places; one area has at least six teams with no roster, another area has one
steps:
1. Settings → Site cadence. Read a pattern's card, and the foot of the pattern list.
2. Under the four-place pattern press "＋ Add an area" and choose the first area from its menu. Put a team on three of the four places with "＋ Team" in each cell.
3. Under the two-place pattern add the SAME area, and put two of its other teams on the two places.
4. In a cell that already holds a team, press its ＋ and choose a second team.
5. Save. Open Organisation and read the area's teams. Come back to Site cadence.
6. Change the four-place pattern's Places to its first two, reading the grid as you type. Then put the Places back.
7. Press × beside a team in the grid.
8. Press × on the two-place pattern's card. Read the question, and answer Remove. Leave without saving and come back.
expected: step 1 the field that read "Crews" reads "Places"; a pattern's four fields sit in one row on a wide screen, and its grid lies inside its card; a pattern no team is on says so, and "No roster" at the foot lists every team by area and name; step 2 "＋ Add an area" opens the app's menu and the choice is taken at once; the area becomes a row with one cell a place; the pattern's own boxes keep what was typed in them and the page does not jump; a placed team is a chip in its cell and leaves "No roster"; the unfilled place is hatched and holds only "＋ Team"; ONE line above the grid reads "3 teams follow this pattern · 1 place has no team", with "＋ Add an area" at its right end; step 3 the area is a row in BOTH grids, each with its own teams, and the two-place grid shows no gap; a team already on one pattern is not offered in the other; step 4 the cell holds both teams; step 5 everything is as saved, and in Organisation each placed team's row carries its roster in words, such as "4-crew rotating · A", with nothing to change it there; step 6 the grid follows as the places are typed, and the box keeps the cursor; a line under the grid names each team on a dropped place, with "It's now…" beside it, and the teams return to their cells when the places are put back; step 7 the team leaves the grid and joins "No roster"; its row stays; step 8 the question names the pattern and says how many teams follow it and will have no roster; after Remove they are listed under "No roster"; unsaved, it all comes back

### UAT-SET-035 — Site cadence and Health checks hold still
persona: siteadmin
modules: settingsStrip.ts screens/settings.ts
preconditions: you are a site admin; your site has at least one roster pattern
steps:
1. Settings → Site cadence. Click in the Time zone box and type slowly, pausing a second between letters.
2. Click in a pattern's Places box and do the same.
3. Open the Site picker, or any dropdown on the tab, and leave its list open for three seconds.
4. Press each button on the tab once: Preview, "＋ Add an area", "＋ Add roster pattern".
5. Settings → Health checks. Type slowly in one of its boxes, and open one of its dropdowns for three seconds.
expected: steps 1 and 2 the box keeps the cursor between letters, and every letter lands; step 3 the list stays open until you choose or dismiss it; step 4 each button acts on its first press; step 5 the same on Health checks; on both tabs each section is a card of its own, as on the other Settings tabs

### UAT-SET-036 — A person's team
persona: siteadmin
modules: screens/settings.ts screens/settingsOrg.ts screens/orgTeams.ts shared/schema/teams.ts store/people.ts store/mappers.ts people/importTeam.ts
preconditions: the organisation ids are set up (UAT-SET-048); you are a site admin of a site with a department that has two areas; the first area has two teams, the second has one; one person of your site sits in no area
steps:
1. Settings → Users. Read the column headings, and that person's row.
2. On their row choose the department, then the first area, then one of its teams.
3. Change their Area to the second area.
4. Put them back in the first area and its team. Open another Settings tab and come back to Users.
5. Settings → Organisation. Rename that team with its pencil, then rename its area. Save. Open Users.
6. Settings → My profile. Read the fields, and choose an area and a team for yourself. Save.
expected: step 1 the column that read "Crew" reads "Team"; with no area chosen the Team select is greyed and empty; step 2 Team offers the teams of the chosen area and no others; the choice is kept as it is made; step 3 the team is cleared, and Team now offers the second area's team; step 4 the row is as you left it; step 5 the person's row shows the area's new name and the team's new name, whichever was renamed first; step 6 the fourth field reads "Team", with nothing written under it; it offers the teams of the area chosen above it and empties when the site, department or area changes

### UAT-SET-037 — A rostered meeting follows the site's roster
persona: siteadmin
modules: shared/schema/teamRosters.ts store/boards.ts store/config.ts screens/rosterGrid.ts screens/settings.ts controls/MeetingWizard/editor.ts controls/MeetingWizard/types.ts
preconditions: you are a site admin; your site has one roster pattern, and a shiftly meeting that was set up on it; note the pattern's places and base date, and which place the meeting shows for today's occurrence
steps:
1. Settings → Site cadence. Read the line above the pattern's grid, and hover it.
2. Change the pattern's Places to four other names, keeping their order. Save.
3. Open the meeting's board and read its scheduler. Open My day and read the meeting's occurrences.
4. Open the meeting's settings (the wizard), go to its cadence page, and read "Shift roster". Save the meeting without changing anything, and read the scheduler again.
5. Back in Site cadence, move the pattern's Base date on by one day. Save. Read the meeting's scheduler.
6. Put the base date and the places back, and save.
7. If the site has a rostered meeting on a pattern the site does not list: read the foot of the pattern list, and press the meeting's name.
expected: step 1 the line counts the meeting, as "1 meeting follows this pattern" or with the teams beside it; the hover names the meeting; step 3 the occurrences carry the NEW place names, with nothing done to the meeting; step 4 the select shows the site's pattern by name; its hint reads "The meeting follows this roster: a change to it in Settings reaches the meeting."; saving changes nothing; step 5 each occurrence's place has moved by a day, on the board and in My day; step 6 everything is as it began; step 7 "On a roster of their own" lists the meeting with its pattern, and its name opens the meeting's settings, where "Shift roster" reads "Its own (…)" until one of the site's rosters is picked

### UAT-SET-038 — Problem categories
persona: superadmin
modules: problems/categoriesSettings.ts problems/model.ts improvement/templateWizard.ts improvement/templateModel.ts
preconditions: you are a super admin; a problem exists that carries the category "Safety"
steps:
1. Settings → Improvement. Read the "Problem categories" section.
2. Add a category "Environment". Rename it. Press Retire on another, then Restore.
3. Press × on "Safety".
4. Retire "Safety". Raise a new problem, and open the one that carries Safety.
5. Press × on a category no problem carries, and answer Remove.
6. Leave Settings and come back.
expected: step 1 a company that has set none sees Safety, Quality, Delivery, Cost and People; step 2 each change is kept at once; a retired category is greyed and marked "retired"; step 3 it is refused: the notice says how many problems carry it and to retire it instead; step 4 a new problem is not offered Safety; the problem that carries it still shows and may keep it; step 5 the question names the category and says no problem carries it; it goes; step 6 the list is as you left it

## Journey 10 — Help in the app's own words (help callouts, stage 3)

### UAT-SET-039 — A callout in the app's own words
persona: superadmin
modules: help/settingsTab.ts help/overrides.ts help/helpEngine.ts store/config.ts screens/settings.ts
preconditions: you are a super admin; a desktop window; nobody has changed help's words yet; a second person who is not a super admin, for step 6
steps:
1. Settings → Help. Read the Screens list and the Words under it.
2. In the Screens list press "A priority". Read its callouts.
3. On The Priorities matrix, callout "The year": type a heading and two short sentences of your own. On a callout headed "The control's own label", type sentences of your own. Press Save now.
4. Leave Settings, open Priorities and press Help. Read the two callouts. Close help.
5. Back in Settings → Help, press "Use the shipped words" under one of the two and Save now. Open help on the matrix again.
6. As the second person, open Settings, and open help on the matrix.
expected: step 1 ten screens in the app's own order (the five of Priorities, then the five of Improvement), each with "None" under Own words; under Words, the matrix's callouts in the order help shows them, each with the shipped heading and sentences on the left and empty boxes on the right; step 2 the Words change to that screen's callouts and its name is underlined in the list; a callout that belongs to a piece drawn on several screens says "Also on:" and names them; step 3 a callout headed by its control's own label has a box for sentences and none for a heading; the save bar shows on the first letter; after saving, the matrix reads "2 of 26" under Own words; step 4 "The year" shows your heading and your sentences; the other keeps the button's own label as its heading and shows your sentences; every other callout is as shipped; step 5 that callout is back to the shipped words and the matrix reads "1 of 26"; step 6 there is no Help tab in Settings, and help shows the same own words as for you.

### UAT-SET-040 — A link to more, for a screen and for every screen
persona: superadmin
modules: help/settingsTab.ts help/overrides.ts help/helpEngine.ts help/helpCss.ts
preconditions: you are a super admin; two web pages to link to (a training page and a page about priorities); a desktop window that can be made narrower than 900 px
steps:
1. Settings → Help. Open help on the Priorities matrix first, and read the foot of its list.
2. In "Every screen without its own" type the training page's address WITHOUT "https://". Press Save now.
3. Put "https://" in front and press Save now. Press "Open" beside it.
4. Open help on the matrix, and on a priority's popup. Press "More about this screen".
5. Give The Priorities matrix the address of the page about priorities, and Save now. Open help on the matrix and on the Improvement list.
6. Make the window narrower than 900 px and open help on the matrix.
7. Clear both links and Save now. Open help on the matrix.
expected: step 1 with no link set, the list has no foot and no link; step 2 the box is outlined, "Start it with https://" shows beside it, and the save is refused with "Not saved. A link must be a web address that starts with https://"; step 3 it saves; "Open" opens the page in a new browser tab; step 4 both lists end with "More about this screen", which opens the training page in a new browser tab and leaves the app where it was, help still open; step 5 the matrix's link opens the priorities page; the Improvement list's still opens the training page; step 6 there is no list: "More about this screen" stands beside "Close help" at the foot of the window and opens the same page; step 7 the link is gone from help.

### UAT-SET-041 — Words to check, the writing notes, and finding a callout
persona: superadmin
modules: help/settingsTab.ts help/overrides.ts tools/help-parse.mjs
preconditions: you are a super admin; for step 4, a later build in which the shipped words of a callout you have overridden were changed; for step 5, a second super admin
steps:
1. Settings → Help. In "Find a callout on any screen" type a word that is in a callout of another screen, and pick it from the list.
2. In a callout's sentences box type three sentences, one of them using "click", and one very long.
3. Press Save now.
4. With the later build: open Settings → Help and find the callout whose shipped words changed. Press "Keep my words", then Save now.
5. With the second super admin: both open Settings → Help. One changes callout A and saves; the other, without reloading, changes callout B and saves. Both reopen the tab.
expected: step 1 matches from every screen list under the box as you type, each with its screen's name, and one in the app's own words is marked "own words"; picking one shows that screen's callouts with the picked one in view and lit for a moment; step 2 quiet notes under the box name what the writing standard would say (more than two sentences; "click" where the app's word is "press"; a sentence that is too long), beside "Use the shipped words"; step 3 it saves all the same: a note never stops a save; step 4 the screen's row reads "1 to check" in the list, and the callout says "The shipped words have changed since this was written." with the new shipped words on the left; "Keep my words" clears the note and, after the save, the "to check"; step 5 both changes are kept: the second save did not undo the first.

### UAT-SET-042 — How many people have opened help
persona: superadmin
modules: help/settingsTab.ts help/overrides.ts store/config.ts help/dot.ts screens/hub.ts
preconditions: you are a super admin; the load readout on Priorities; at least one other person on the roster
steps:
1. Open help on the Priorities matrix and close it. Open Settings → Help and read "Opened help".
2. Have another person open help on the Improvement list, then reopen Settings → Help.
3. Open help on the matrix five more times, and reopen Settings → Help.
4. Close and reopen the app, open Priorities and read the load readout. Then press Help.
expected: step 1 the matrix reads "1 of N", N being the people on the roster; screens nobody has opened read "0 of N"; the figures arrive a moment after the page and never hold it back; there is no name anywhere, and pressing a figure does nothing; step 2 the Improvement list reads "1 of N"; step 3 the matrix still reads "1 of N": a person counts once a screen; step 4 the list of reads at start has no line for help's words; help opens with the app's own words in place, and Help carries no dot on a screen you have already opened (the record moved to its own column and nothing was lost).

## Journey 11 — Document roles (issue review 2026-12-17)

### UAT-SET-043 — A controller is always an owner/approver
persona: superadmin
modules: screens/settings.ts docs/groupMembers.ts docs/groupRule.ts
preconditions: you are a super admin who owns both document groups in Entra; a test person who is in neither group; if there is one, a person who is a controller and NOT in the owners and approvers group
steps:
1. Settings → Users. On the test person's row tick Controller.
2. Point at the Owner/approver box on that row and try to untick it.
3. Settings → Access control → the owners and approvers group → Members…. Find the test person and try Remove.
4. Back in Users, untick Controller for the test person and confirm. Then untick Owner/approver.
5. Find the person who is a controller outside the owners group. Read their row, then tick Owner/approver.
expected: step 1 Owner/approver ticks itself and greys, and the row says "Also an owner/approver, as every controller is."; step 2 it cannot be unticked, and its hover reads "Every controller is an owner/approver. Untick Controller first."; step 3 Remove is greyed for them with "Every controller is an owner/approver. Remove them from Document controllers first."; step 4 after Controller is unticked the Owner/approver box is free again and stays ticked (the membership stays, as before); unticking it asks first and then removes them; step 5 their Owner/approver box is unticked with "A controller should be an owner/approver." beside it; ticking it adds them and the note goes.

### UAT-SET-044 — A UAT run asks how to tell its testers
persona: superadmin
modules: uat/settingsTab.ts tell.ts actions/message.ts
preconditions: you are a super admin; two people who can be testers, one of whom reads email and not Teams
steps:
1. Settings → UAT. Start a run naming both people.
2. Read the panel that opens. Remove one person from it and press "Send by email".
3. Press "Edit people…" on the run, add a third person and save. Press "Don't tell them".
expected: step 1 the run starts at once and a panel opens, "Run started. Tell the testers?", addressed to both, with the words ready to edit, "Send on Teams" (solid), "Send by email" and "Don't tell them"; nothing has been sent; step 2 one email goes to the person left on the panel, with a link that opens the UAT tab; the other heard nothing; step 3 the people are saved, the panel is addressed to the ONE person added, and after "Don't tell them" nobody was messaged. The testers find their cases on the UAT tab either way.

### UAT-SET-045 — A changed setting is seen on the other tabs
persona: superadmin
modules: store/config.ts
preconditions: Home open on Priorities; a site you may change
steps:
1. Settings → Organisation. Rename a department of the site and save.
2. Go to Home → Priorities and to Improvement. Open the organisation menu on each.
3. Settings → Branding. Change the colour of a ritual category. Open a board of that category.
4. Settings → Site cadence. Read the site's roster patterns and protected times.
expected: step 2 the new name on both tabs at once; step 3 the new colour on the board's schedule pane; step 4 they are as they were left

### UAT-SET-046 — The load readout on the hub and on a board
persona: superadmin
modules: loadTiming.ts loadReadout.ts screens/hub.ts screens/board.ts controls/LeanHub/editor.ts
preconditions: a super admin
steps:
1. Close and reopen the app. On the hub, press the small "n s" figure at the right end of the tabs.
2. Press Copy, then press outside the list.
3. Open a ritual's board and press the same figure in its toolbar.
4. Turn on View as user and open the hub and the board again.
expected: step 1 a list of what was read, slowest first, with seconds and rows; step 2 "Copied", and the list closes; step 3 the board's own list; step 4 no figure on either

### UAT-SET-047 — A roster place is renamed and its teams stay on it
persona: siteadmin
modules: shared/schema/teamRosters.ts shared/schema/namedIds.ts shared/schema/teams.ts screens/rosterGrid.ts screens/settings.ts store/config.ts
preconditions: a site with a roster pattern of four places and a team on each; a meeting that follows the pattern; a team's own board on one of the places
steps:
1. Settings → Site cadence. In the pattern's Places box, change the third place's name. Read the grid as you type. Save.
2. Open Organisation and read the third place's team. Open the team's own board, then the meeting's schedule.
3. Come back to Site cadence. Take the last place out of the box and press outside it. Read under the grid.
4. Press "It's now…" and choose another place. Save, leave Settings and come back.
5. Put the places in another order and read the grid. Press Discard.
expected: step 1 the column takes the new name and its teams stay in it; step 2 the team's roster reads the new name, the team's board still lists only its own shifts, and the meeting's schedule shows the new name on that place's shifts; step 3 a line names each team whose place is no longer there; step 4 the team is on the place you chose and the line is gone; step 5 each team moves with its place's name

### UAT-SET-048 — Every organisation is given an id
persona: superadmin
modules: screens/orgPlaces.ts screens/settingsOrg.ts store/placeWork.ts store/placed.ts store/placeRows.ts store/places.ts store/placeSettings.ts shared/schema/places.ts
preconditions: an environment where the organisation ids have not been set up; the newest solution is imported
steps:
1. Settings → Organisation. Read the box at the top. Rest the pointer on a department's pencil and on its ×.
2. Press "Set up organisation ids…". Read what it will do. Press Cancel, and open Priorities, a meeting and Users.
3. Press "Set up organisation ids…" again and press Run. Wait for the line that says Done.
4. Read the box at the foot of the page. Press "Check for unknown organisations".
5. Open Home, Priorities, Improvement, Documents, a meeting's board and Users.
expected: step 1 the box says renaming, moving and archiving are off until every organisation has an id; the pencil and × are greyed and say why; step 2 the message says how many organisations get an id, how many items are linked, and how many items name an organisation nobody knows; after Cancel nothing has changed; step 3 it says how many organisations and items were done, after the open actions are stamped, the box at the top goes, and the pencils and × can be pressed; step 4 it lists each old name with how many items are under it, or says that every item has an organisation that is known; step 5 every screen shows what it showed before, and the line about the actions' organisation stamps says that every open action is stamped

### UAT-SET-049 — A renamed organisation takes everything with it
persona: superadmin
modules: screens/orgPlaces.ts screens/settingsOrg.ts screens/orgTeams.ts store/placeWork.ts store/placed.ts store/placeRows.ts store/placeSettings.ts shared/schema/places.ts store/actions.ts priorities/prioritiesScreen.ts
preconditions: the organisation ids are set up (UAT-SET-048); a department with an area and a team, and at that department: a priority with an action raised on it, an initiative, a problem, a message, a meeting, a person, a value driver at its site; a copied link to the department's Priorities view; a meeting there that was adjusted for one day and has a Priorities card set to the department; your Home rituals left on that department
steps:
1. Settings → Organisation. Rename the department, its area and the team with their pencils. Save.
2. Open Priorities at the department, the priority and its actions. Open Improvement, the Problems and messages cards, the meeting, and Users.
3. Edit the meeting, change its purpose and save. Read its organisation.
4. Open the link you copied, the adjusted meeting, and Home. In Home → Actions choose the department.
5. Rename the site with its pencil. Open the same screens, and Value drivers and Process.
6. Rename the company. Open Priorities at the company.
7. Give each its old name back.
expected: step 2 every item is there under the new names, the action on its priority too; step 3 the meeting keeps the new names; step 4 the link, the meeting's card and Home show the department under its new name, and the organisation scope lists the same open actions as before; steps 5 and 6 nothing has gone from any screen; step 7 everything is as it was

### UAT-SET-050 — An organisation with things in it is moved or archived, and restored
persona: superadmin
modules: screens/orgPlaces.ts store/placeTree.ts store/placeWork.ts screens/settingsOrg.ts screens/orgTeams.ts
preconditions: the organisation ids are set up; a department with an area, a team, an owner, an open and a closed priority and a person; another department of the site; a department with nothing in it
steps:
1. Settings → Organisation. Press × on the empty department.
2. Press × on the department with things in it. Read the question. Press Cancel.
3. Press × again, then "Archive as it is". Open Priorities and the organisation picker.
4. At the foot of the page open "Archived organisations" and press Restore beside it.
5. Press × once more, then "Move everything to…". Read the list, type part of the other department's name, choose it and press Move.
6. Open Priorities, closed ones too, and Users at the other department.
7. Change something on the page and leave it unsaved. Press × on a team.
expected: step 1 it goes at once, with no question; step 2 the question counts what is there by kind, closed items too, and Cancel changes nothing; step 3 the department is offered nowhere; step 4 it is back with its area, its team and its owner, and its items show; step 5 the list is a tree, each indented under what it is in, and a searched name shows its whole path; a line says how many items moved, and that the department is archived; step 6 everything is at the other department; step 7 it asks about the unsaved changes first

### UAT-SET-051 — Items under a name nobody knows
persona: superadmin
modules: screens/orgPlaces.ts store/placeWork.ts store/placeRows.ts shared/schema/places.ts
preconditions: the organisation ids are set up; the foot of Settings → Organisation lists at least two old names under "Unknown organisations"
steps:
1. Read a line. Press "It's now…". Read the order of the list, choose an organisation and press "Link them".
2. Open the screen those items belong to, at that organisation.
3. On another line press "Keep as a retired organisation". Open "Archived organisations".
4. Press "Check for unknown organisations".
expected: step 1 the line gives the old name and what is under it; the list starts with "Most alike", then "All organisations" as a tree, each indented under what it is in; nothing is linked until you press "Link them"; step 2 the items are there under that organisation's name; step 3 the old name is among the archived organisations, and its items are as they were; step 4 neither name is listed again

### UAT-SET-052 — Help in Settings, on Value drivers and on a report
persona: superadmin
modules: screens/settings.ts screens/settingsOrg.ts health/settingsTab.ts improvement/vdt/valuesTab.ts issues/report.ts help/settingsTab.ts
preconditions: none
steps:
1. In Settings open each tab and look at Help in the top bar.
2. Press Help on Organisation and on Site cadence.
3. On Home, open Value drivers and press Help. Open a driver and press its "?".
4. Press the flag in the top bar to report something, then the "?" in the popup.
5. Open Settings → Help. Find a callout of a card and a callout of Documents, and give one your own words. Open that screen's help. Take the words back.
expected: step 1 Help is on for My profile, Rituals, Users, Organisation, Process, Site cadence, Health checks and Document interfaces, and greyed on the tabs only super admins see; steps 2 to 4 each has a list of its own; step 5 every screen with help is listed, your words show there, and the shipped ones come back

### UAT-SET-053 — A tester with two addresses sees their cases
persona: user
modules: uat/uatTab.ts uat/model.ts uat/store.ts
preconditions: a person with two addresses, on a running UAT run under the one they do not sign in with
steps:
1. Open the UAT tab as that person and pass one case.
2. As a super admin open the run in Settings and read the progress by tester.
expected: step 1 their cases are listed; step 2 the pass counts under that person

### UAT-SET-054 — A name that is taken is refused, and nothing is written over
persona: superadmin
modules: screens/orgNames.ts screens/settingsOrg.ts screens/orgPlaces.ts screens/orgTeams.ts store/config.ts store/placeWork.ts
preconditions: the organisation ids are set up; a site with two departments, an area and a team; an archived site with a department; an archived department in the first site
steps:
1. Settings → Organisation. Press "＋ Add site" and type the first site's name in other capitals. Then type the archived site's name.
2. Rename the first site to the archived site's name. Then give it its own name in other capitals, and put it back.
3. Add a department, an area and a team under a name that is there already, in other capitals. Add a department under the archived one's name.
4. Expand the first site. Restore the archived site and expand it.
expected: steps 1 to 3 each taken name is refused in words: the live ones as already there, the archived ones as archived and able to be restored; only a change of one's own capitals goes through; step 4 both sites have all they had

### UAT-SET-055 — A setting that could not be saved goes back and says why
persona: superadmin
modules: savedPress.ts prompts.ts screens/settings.ts screens/settingsOrg.ts improvement/templateWizard.ts problems/categoriesSettings.ts uat/settingsTab.ts store/config.ts
preconditions: a person you may revoke; a site, a standard role and a ritual category
steps:
1. Settings → Users. Turn the device's network off. Change the person's role, then press "Revoke access…" and confirm. Read their row.
2. Turn the network on and press "Try again" in the bar.
3. With the network off, press a Home tab of a site in Organisation, take a person off a standard role in Improvement, and link a group in Access control.
4. With the network on, choose a colour for a ritual category in Branding by dragging in the picker, close it, and reload the app.
5. In two windows open Users. In the first change a person's role. In the second change that person's department.
expected: step 1 the row still reads the old role and Active, and a bar at the foot names what was not saved; step 2 both changes are made and the row reads Revoked; step 3 each goes back to what it was, with the bar; step 4 the colour is the last one you chose; step 5 the role you gave in the first window stays

### UAT-SET-056 — An archived process hierarchy comes back, and a clone can be tried again
persona: siteadmin
modules: processes/settingsTab.ts processes/migrate.ts shared/schema/process.ts docs/termWrite.ts
preconditions: you are a site admin of a site with a process hierarchy that documents are tagged with
steps:
1. Settings → Process → your site. Press "Archive hierarchy" and answer yes. Read what the tab offers.
2. Press "Restore hierarchy" and answer yes. Read the tree and the line under it.
3. On a site with no hierarchy, choose a type and press "Clone this type". Turn the connection off part way. Read the line. Turn it on and press "Clone this type" again.
expected: step 1 the tab says the hierarchy is archived, with "Restore hierarchy" and "Or start another:"; step 2 every area and process is back, and the line says the Process area tags were updated; step 3 the line says nothing was started and both buttons work again; the second try leaves one hierarchy with each area once

### UAT-SET-057 — Removing a value driver says what is linked to it
persona: superadmin
modules: improvement/vdt/settingsTab.ts improvement/vdt/driverUses.ts store/valueDrivers.ts
preconditions: a value driver with one driver beneath it; a trend card and an initiative's metric linked to one of them
steps:
1. Settings → Value drivers. Choose the upper driver, press "Remove…" and read the question. Cancel.
2. Do the same on a driver nothing is linked to.
expected: step 1 the question says the driver beneath goes too, and that 1 card and 1 initiative take readings from it and will go back to their own; step 2 it names no cards and no initiatives

### UAT-SET-058 — Two health questions with the same words are answered apart
persona: siteadmin
modules: health/model.ts health/checkDialog.ts
preconditions: a health check of one type with "Is there an owner?" under two of its criteria
steps:
1. Start a new check. Answer the question under the first criterion. Look at the second.
2. Answer the second another way, and submit. Open the check again.
expected: step 1 the second is not answered; step 2 each criterion has its own answer and its own score

### UAT-SET-059 — A test that failed and later passed counts as passed
persona: superadmin
modules: uat/model.ts uat/settingsTab.ts uat/exportPdf.ts
preconditions: a test run with a case you failed and have since passed
steps:
1. Settings → User testing. Open the run. Compare the bars by tester and by persona, then the fails and blocks.
expected: both bars count the case as passed; it is not among the fails, and "Re-run the fails" does not take it

### UAT-SET-060 — A page that cannot load says so, and can be asked again
persona: user
modules: loading.ts main.ts screens/hub.ts screens/settings.ts store/inflight.ts store/reads.ts store/dv.ts cardRegistry.ts
preconditions: the hosted app, just opened; a tab of Home you have not opened since (Value drivers, say)
steps:
1. Turn the computer's network off. Press the tab.
2. Press Try again with the network still off.
3. Turn the network on, wait a few seconds and press Try again.
4. Open Settings. Turn the network off and press a tab of Settings you have not opened. Turn it on and press Try again.
expected: step 1 the tab says it could not load and to check the connection, with "Try again" under it: it is not blank, and no spinner turns for more than about a minute; step 2 it says the same again; step 3 the tab opens without the app being reloaded; step 4 the same in Settings

### UAT-SET-061 — A site's time zone is chosen from a list
persona: siteadmin
modules: screens/zoneBox.ts screens/settings.ts shared/schema/siteClock.ts
preconditions: you are a site admin; your site has no time zone, or an old one typed by hand
steps:
1. Settings → Site cadence. Read the line under the Time zone box.
2. Click in the box, type part of a city's name (hob) and pick the zone found.
3. Type words that are no zone (EST) and click elsewhere on the page.
4. Save now. Leave the tab and come back.
5. Empty the box and click elsewhere. Then press Discard.
expected: step 1 with none it says that meetings go by each person's own clock; an old entry that names no zone is quoted, and it says to choose one; step 2 each option shows the time there now, the box takes the zone's name and the line reads "Now" and the time there; step 3 the list says no time zone matches, and the box goes back to the zone chosen; step 4 the zone is as saved; step 5 the line says none is chosen and the unsaved bar shows; Discard brings the zone back
