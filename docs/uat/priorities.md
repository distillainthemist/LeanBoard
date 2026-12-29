# UAT — Priorities

The cascade wall: pillars, priorities, objectives, the status rule and the executive summary.

## Journey 1 — The wall

### UAT-PRI-001 — Objectives sit on each priority, as charts
persona: viewer
modules: priorities/prioritiesScreen.ts improvement/initiativeRow.ts improvement/sparkline.ts
preconditions: a wall with four or more priorities in view: one whose primary initiative has one starred metric with several readings; one with three or more starred metrics, at least one with an objective sentence written and one without; one whose only metric is good / bad or a picklist; one with no primary initiative and nothing ticked on its Objectives tab
steps:
1. Priorities tab in the matrix view; read the rows of the matrix and each priority's tile.
2. Rest the pointer on a chart and on its title.
3. Turn off the "Objectives" switch to the left of ▶ Executive summary; turn it on again; close and reopen the app.
4. Open ⋮ in the toolbar. Open ▶ Executive summary and step to the same priorities.
5. Open a priority and read the Key metrics of its initiative rows; open the Improvement tab and read the same column.
expected: step 1 there is NO Objectives row under the priorities: each tile carries its objectives under its three circles as small charts, two to a row, a third wrapping under and the tile growing with them; a chart is titled by the objective's sentence where one was written, else the metric's name, on one line cut with "…"; there are NO numbers on the tile; a good / bad or picklist metric shows its state as a coloured chip in place of a chart; a priority with no objectives shows none and no placeholder; step 2 the tooltip gives the metric's name, its objective, the latest reading and the plan; step 3 off, every tile is its statement and circles alone; the switch is on by default and the choice is remembered for this person and org; step 4 the ⋮ menu has no View section; the executive summary shows the same metrics on each closed priority card; step 5 each metric there is its name over a taller chart with no "reading · plan" line beneath

### UAT-PRI-002 — The ⋮ menu: no period, a health-chip toggle
persona: viewer
modules: priorities/prioritiesScreen.ts priorities/model.ts
preconditions: a wall with at least one sub-pillar that has a submitted health check
steps:
1. Priorities tab → ⋮ in the toolbar: read the sections.
2. Change the year with the year pill in the header.
3. ⋮ → Show → Health check scores; close and reopen the app.
expected: the menu has Status · Show · Share — no View section (the Objectives switch in the toolbar replaced it, 2026-11-18), no Period section and no Roll-up rule (the strict / ratio rule went with the status rule, 2026-11-17) — the year pill (and the Period select in the phone's folded filters) is the one period door; Health check scores is off by default and the headers carry no chip; on, the chips appear and the choice is remembered for this person across sessions

## Journey 2 — Who manages an org, pulling from above (issue round 2026-11-06)

### UAT-PRI-003 — An owner's direct reports manage the org; a report once removed does not
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts
preconditions: TWO accounts — a site whose owner (Settings → Organisation) is A; B reports to A in the directory; C reports to B; C is not an owner anywhere
steps:
1. As B, open Priorities on the site; read the toolbar; open a site priority's ⋮.
2. As C, open the same site; open the same priority.
3. As C, open the department C's manager B owns (if any) or note that C has no ＋ Priority anywhere above.
expected: a super admin can stand in for C with Settings → Users → View as: user — the role drops, but orgs the admin OWNS stay theirs (own a department only to try a pull); step 1 B sees ＋ Priority, the priority's Details and Cascade tabs open to change, its ⋮ (Complete, Archive…) and Add initiative enabled; step 2 C sees no ＋ Priority, no ⋮, and Add initiative disabled with a tooltip saying to pull the priority to their org first; a directory lookup that fails leaves B with owner-only rights (nothing extra), never an error

### UAT-PRI-004 — Pull a priority from above, as-is or customised
persona: orgowner
modules: priorities/lifecycle.ts priorities/prioritiesScreen.ts priorities/model.ts store/priorities.ts
preconditions: a department you own under a site with three active site priorities; one already adopted by the department; the site's customisation floor allows the department to customise
steps:
1. On the department, press ＋ Priority; read the dialog's head and its list; switch the toggle to New priority and back.
2. Pick a site priority; press Adopt as-is; read the department's matrix and the priority's Cascade tab and History.
3. ＋ Priority again; pick another; press Customise…; change the wording; press Customise.
5. On the company, press ＋ Priority.
4. Set the site's customisation floor so the department adopts as-is; open the department again.
expected: step 1 one Add priority dialog opens on Pull from above (a joined Pull from above | New priority segmented toggle at its head, the chosen side filled; New priority shows the short form (the statement and the sub-pillar) with the same toggle, Pull brings the list back, and the dialog keeps the same narrow width on both faces); Adopt as-is is the primary button; the list shows the site's and the company's active priorities nearest first, never a peer department's, and not the one already adopted; step 2 the priority shows on the department's matrix (adopted), the site priority's Cascade tab lists the department as "Accepted" and History reads "<department> pulled it and adopted it as-is"; step 3 the department has its own priority with the new wording, its Cascade tab reads "↑ <site> (customised from)" and the parent lists the department as customised; step 4 the toolbar shows "Adopts priorities from above" with a "＋ Pull from above" button whose dialog offers Adopt as-is only; step 5 the company's ＋ Priority opens the short new-priority form directly with no toggle

### UAT-PRI-005 — Customise or drop a priority adopted as-is
persona: orgowner
modules: priorities/lifecycle.ts priorities/prioritiesScreen.ts
preconditions: a department you own that has adopted two site priorities as-is; you do not manage the site
steps:
1. On the department, open the first adopted priority; open its ⋮; choose Customise…; change the wording; press Customise.
2. Open the second adopted priority; ⋮ → Drop from <department>…; give a reason.
3. As the site's owner, open the second priority.
expected: step 1 the department's matrix shows the department's own priority with the new wording in place of the adopted one; its popup opens on Details, where it can be renamed, and it is unlinked from the Cascade tab; step 2 the priority leaves the department's matrix; step 3 its sender flags read declined and its Cascade tab lists the department as "Declined" with the reason, and History reads "<department> dropped it — “<reason>”"


### UAT-PRI-006 — The popup's Actions tab is the action card
persona: orgowner
modules: priorities/lifecycle.ts priorities/actionsTab.ts priorities/actionsTabModel.ts controls/ActionBoard/editor.ts controls/ActionBoard/styles.ts shared/ui/actionUi.ts improvement/gantt.ts improvement/improvementTab.ts actions/quickAdd.ts cardRegistry.ts
preconditions: a priority with two or more linked initiatives that carry actions for different people, one initiative you hold no role on and whose org you do not manage; a completed action among them
steps:
1. Open the priority, then the Actions tab. Read the tools row and the list.
2. Click an action's row. Change its description, assignee and PDCA state; add a comment; Save.
3. Choose a person in "All assignees"; switch to Kanban, then Gantt, then back to List; set it back to All assignees.
4. On Kanban, drag a card to Doing. Read the card's small grey line.
5. Press ＋ Add action, read the dialog, choose the second initiative under "Linked to", fill it in, and Raise.
6. On Gantt, drag a bar later; click an action's name.
7. Switch to the Initiatives tab and read the open-action counts; close the popup and read the priority's card.
8. As someone who does not manage the priority's org but can open the initiative's board, open the same tab and edit an action.
9. Improvement tab → Gantt view → click an action's name.
expected: step 1 List | Kanban | Gantt, Show all completed, All assignees and ＋ Add action share one row; the list has a heading per initiative with its count; step 2 the FULL action dialog opens (not "Set dates") and the row shows the changes; step 3 every view shows only that person's actions and the choice survives the switch; the Gantt has no second assignee select; step 4 the card moves and stays; each card names its initiative; step 5 the dialog offers a "Linked to" select — "This priority" first for who manages the org, then this priority's initiatives — and no search field beside it; the new action appears under the chosen initiative and on that initiative's own board; step 6 the move follows the due-date rule (UAT-ACT-004) and the name opens the full dialog; step 7 the counts and ratings include what was just changed; step 8 they can edit — the same rights as on the initiative's board; step 9 the full dialog opens there too

### UAT-PRI-007 — An archived primary initiative stops driving the priority
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts store/priorities.ts
preconditions: a priority NOT YET CONVERTED to its one list of measures (made before 2026-11-27 and before Settings → Priorities → "Convert measures" was run — after that this case is replaced by UAT-PRI-024); a priority with two linked initiatives, one starred as primary with a charter, commentary and a starred metric; rights to archive that initiative
steps:
1. Read the priority's objectives on its tile and its popup header; open Charter, Objectives and Updates.
2. Archive the primary initiative (Improvement tab → ⋮ → Archive). Return to Priorities and read the same places.
3. On the Initiatives tab read the notice; press Clear.
4. Restore the initiative, then star it again. Mark it COMPLETED instead and read the priority again.
5. Edit the other initiative's details and remove its link to the priority while it is starred.
expected: step 1 the primary's starred metric shows as the objective and the three tabs show its content; step 2 the tile shows no objective, the header has no ★ line, the popup has no Charter tab and its Updates tab leads with no ★ initiative, and the Objectives tab (always so named) shows the tick list in place of the primary's metrics card; step 3 the notice names the archived initiative ("was archived, so it no longer headlines this priority") and Clear removes it; step 4 a COMPLETED primary keeps headlining: its metric still shows, the header reads "★ <title> (completed)", and the Initiatives tab says so with a Clear link; step 5 an unlinked primary drops the same way with "is no longer linked to this priority"

### UAT-PRI-008 — A priority with no primary initiative: picked objectives
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts store/priorities.ts improvement/improvementTab.ts improvement/editDetails.ts
preconditions: a priority NOT YET CONVERTED to its one list of measures (made before 2026-11-27 and before Settings → Priorities → "Convert measures" was run — after that this case is replaced by UAT-PRI-024); a new priority; two initiatives with metrics; a child priority with an initiative that has a metric
steps:
1. Create an initiative linked to the new priority as its primary link. Open the priority's popup.
2. Open the Objectives tab. Tick one metric from each initiative; close the popup; read the Objectives cell, the walk and the poster.
3. Untick one. As someone who does not manage the org, open the same tab.
4. On the Initiatives tab ★ one initiative; read the tabs and the Objectives cell. Open the priority's Details tab and read it. Clear the star.
expected: step 1 the initiative is NOT starred by itself — the priority has no primary and no Charter tab (its Updates tab lists its initiatives with none leading); step 2 the tab lists each initiative under the priority with its metrics (name, objective, plan, actual, light), the child priority's marked "via <org>"; the ticked metrics show as the priority's objectives everywhere the Objectives row is drawn; step 3 the cell follows; a non-manager sees the ticks greyed; step 4 with a primary starred its starred metrics take over, Charter and Commentary return, and the Objectives tab shows the primary's metrics card under "★ <title>"; Details has no "Primary initiative" line — the star lives on the Initiatives tab alone; clearing the star brings the picked objectives back

### UAT-PRI-009 — The site and the year stay put for the session
persona: orgowner
modules: sessionView.ts priorities/prioritiesScreen.ts improvement/improvementTab.ts priorities/lifecycle.ts priorities/dialogs.ts
preconditions: priorities and initiatives at a site other than your own, in a year other than the current one
steps:
1. Open Priorities. Switch to the other site and the other year; set Status to All.
2. Open a priority, go to its Actions tab, and open an initiative's board from it. Press Back.
3. Switch to the Improvement tab. Change its site; return to Priorities.
4. From a priority's Charter tab press "Open board", then Back.
5. Close the app and open it again.
6. In Settings → My profile change your site, then open Priorities.
expected: step 2 Priorities returns on the other site, the other year and Status All, with the popup reopened on the Actions tab; step 3 Improvement opens on the same site and year, and a site chosen there is the site Priorities shows next — its other filters (view, search, stage) are its own; step 4 Back reopens the popup on the Charter tab; step 5 a fresh start opens on your own site and the current year; step 6 a changed home site clears the memory

### UAT-PRI-010 — Proposed priorities
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts improvement/initiativeForm.ts
preconditions: an org with an owner; a direct report of that owner able to sign in; the org's site admin; an accepted priority with an initiative; a priority set at the org above
steps:
1. As the direct report, press ＋ Priority. Read the dialog's title, fill it in and save.
2. Read the matrix: the Priorities row, the row beneath, and the chip in the bar. Fold the row and open it again.
3. As the direct report, open the proposal: read the header and its buttons; edit its wording; create an initiative under it.
4. As the direct report, ＋ Priority → Pull from above: read the buttons, pick a priority and "Propose as-is". Read the Proposed row and the chip.
5. As the owner, read the same screen; open the pull's tile and press Accept; open the proposal and press Accept.
6. As the direct report, propose another. As the owner, Decline it with a reason.
7. As the direct report, set Status to All, open the declined one, read its buttons, and press Propose again.
8. As the direct report, edit, complete and cascade an ACCEPTED priority.
9. As the owner, open the ⋮ of an accepted priority that an org below has adopted as-is and another has customised; choose "Move back to proposed…", read the question and confirm. Read both boards, then Accept it again. As the direct report, open the same ⋮.
expected: step 1 the dialog reads "Propose a priority" and offers no cascade targets; step 2 the proposal is in NO column of the Priorities row and adds nothing to objectives, tallies or the poster; a "▾ Proposed" row sits under the priorities, OPEN, with a dashed card and no tallies in its column, and the bar shows "1 awaiting a decision"; folded, its column shows the count; after sending, a "Let the owner know" panel is offered (Skip, Send by email, Send on Teams) addressed to the org's owner; step 3 the header reads "Proposed — waiting for the org's owner or an admin", with its wording open to change on Details but no Accept, Decline or Reopen; the initiative form lists the priority tagged "(proposed)"; step 4 the buttons read "Propose as-is" / "Customise…" with a line saying a pull is proposed; the pull waits in the Proposed row as a dashed card reading "Proposed · pulled from <org> by <name>"; opened by the direct report its header reads "… waiting for the org's owner or an admin" with no Accept or Decline; step 5 the owner (and the site admin) can accept both — the accepted priority joins its column and starts to count; step 6 it leaves the Proposed row; step 7 the declined one reads "Declined — <reason>" and offers "Propose again", never "Reopen", to someone who cannot approve; step 8 the direct report can do all three, as before; step 9 the question says it stops counting and names "1 org adopted it as-is" and "1 customised copy below stays"; confirmed, it sits in the Proposed row with no tallies, its initiatives no longer feed the objectives above, the adopting org's board no longer shows it and the customising org's own copy is untouched; History reads "moved back to proposed"; Accept puts everything back; the direct report's ⋮ has no such item

### UAT-PRI-011 — A priority's sub-pillar, year by year
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/dialogs.ts priorities/settingsTab.ts store/priorities.ts
preconditions: Settings → Priorities with this year's and next year's pillars set up: a sub-pillar A in force in both years; a sub-pillar B that ENDS this year with nothing following it; a sub-pillar C that ends this year and a sub-pillar C2 starting next year that follows it; a new sub-pillar D starting next year. Three priorities that began this year with no planned end, one under each of A, B and C; a priority completed last year
steps:
1. On this year, press ＋ Priority (New priority), type a statement, choose sub-pillar A and press Add. On the Details tab that opens, read the order of the fields and the marks on the labels.
2. On Details choose sub-pillar B. Read what appears and the Save button. Set Planned end to this year; then back to "No planned end".
3. Choose a sub-pillar for next year and Save. Read this year's matrix, then next year's.
4. Open the priority under A → Details: read its sub-pillar block. Do the same for the one under C.
5. Switch the year to next year. Open the priority under A → Details; press "＋ Change from <next year>"; choose D; Save. Read both years. Open Details again, press Remove and Save.
6. Settings → Priorities, year in view = this year: press "Change for <next year>…", set B to "Becomes" D and Save. Open the priority of step 3 → Details.
7. On last year, leave Status on Active and look for the priority that was completed last year.
expected: step 1 the short form asks for the statement and the sub-pillar and says in one muted line the year and the owner it will be saved with; Details then reads Statement, Short description, Owner, Start period, Planned end, Sub-pillar, Notes — the sub-pillar AFTER the years, and no "Cascade to"; Statement, Start period and Sub-pillar carry a small red asterisk; there are no sentences under any field (Planned end explains itself in its label's tooltip); step 2 with B chosen a second select appears, "Sub-pillar from <next year>", required, offering next year's sub-pillars, and Save is greyed with the tooltip "Still needed: Sub-pillar" until it is chosen; with the planned end at this year the second select goes (the priority never reaches next year) and returns when the end is opened; step 3 this year shows the priority under B and next year under the one chosen — it is never in the Unplaced band; step 4 the priority under A shows ONE select (A is in force throughout); the one under C shows ONE select too (C2 follows C, so it carries over without being asked); step 5 the link adds "Sub-pillar from <next year>" opening on A; saved with D, this year still shows it under A and next year under D; Remove takes the move back; step 6 which sub-pillar follows which is set in the year-change panel (UAT-SET-017), not on the list's rows; with B becoming D, the priority of step 3 opens with one select only if its next-year choice was D, and a priority still under B now carries into D unasked; step 7 a past year is a record: the completed priority shows on the year it ran in under Active, marked completed, though it is hidden on this year

## Journey 5 — The status rule and the executive summary (2026-11-17)

### UAT-PRI-012 — On track, support needed, off track: the wall and the popup
persona: viewer
modules: improvement/status.ts improvement/statusUi.ts improvement/initiativeModel.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/model.ts store/initiatives.ts
preconditions: a priority with at least four linked initiatives: A with open actions none late, metrics on plan and a status update in the last five weeks; B the same but with one action a day late; C flagged; D created over five weeks ago with no actions and no status update; a second priority whose initiatives are all like A; a third with no initiative
steps:
1. Priorities tab: read the left edge and the three small circles on each of the three priority cards; hover the circles; read the key under the "Priorities" row label.
2. Open the first priority → Initiatives tab: read the groups, and the line under B, C and D.
3. Give B's late action a later due date (or close it); return to the wall.
4. Create a new initiative under the second priority and add nothing to it; return to the wall.
expected: step 1 the first priority's edge is the Support needed colour (support needed wins over off track) and its circles read on track 1 · support needed 1 · off track 2 with the words on hover; the second is the on-track colour with every initiative in the first circle; the third is neutral with three faint zeros; no card carries a "· n initiatives" total beside its circles (they are the count); under the row label "Priorities" a small key reads On track, Support needed, Off track, each with its colour; step 2 the list has ONE header (Initiative · Stage · Actions with Done, Future, Late directly over the three circles · Key metrics) and no group headings; the cards stand in order — the primary first (a heavy border, "PRIMARY INITIATIVE ·" before its status, its star filled and alone), then support needed, off track, on track; each card's status is small caps above its title in its colour — "⚑ SUPPORT NEEDED", "OFF TRACK", "ON TRACK" — with a small i beside any that is not on track: hovering or pressing it gives B "1 late action", D "No actions defined" and "No status update yet", and C what was asked for and whether it is otherwise on track or also off track; the stage is its PDCA-tinted pill with a small disc leading it; the action circles and the ★ and ⋮ line up from card to card; a row with several owners names them all; nothing reads "At risk" amber or "No signal" grey; step 3 B moves to On track and the priority's circles follow; step 4 the new initiative is ON TRACK (a new initiative has the recency window as grace) and the second priority stays on track

### UAT-PRI-013 — The executive summary
persona: viewer
modules: priorities/walk.ts improvement/sparkline.ts improvement/statusUi.ts improvement/metricValues.ts priorities/prioritiesScreen.ts sessionView.ts
preconditions: the wall of UAT-PRI-012; the first priority has a primary initiative with three metrics, at least one with several readings and a target; C carries a flag note
steps:
1. Priorities tab → ▶ Executive summary; read the head and the first priority card.
2. Press the ◀ chevron (or anywhere on the card) to open the first priority; read the rows.
3. Press Expand all; press it again; step with → and ←; press a priority's title.
4. Open the first priority again and click initiative C's row; on its board use the crumb back to Priorities.
5. ✕ Exit summary. On a phone, open Priorities.
expected: step 1 the button reads "Executive summary" (no "Present") and the summary fills the app's window WITHOUT taking the browser full screen; each card's open / close control is a round button with a chevron, pointing right when closed and down (filled) when open; the head shows the year pill, "Executive summary · <org>" and "Pillar : Sub-pillar"; each priority is one card with its status edge, title, owner, the three labelled circles On track / Support needed / Off track and its objectives as sparkline tiles (a line over a green band where the metric is good and red where it is not; at most four, then "+n"); step 2 the card's own metric tiles go and the initiatives show under the SAME header and as the SAME rows as the popup and the Improvement list, larger: Initiative (status in small caps above the title, the i for the reasons — press it, nothing hovers on a wall screen; the primary first, heavy-bordered) · Stage pill · Actions Done / Future / Late · Key metrics as sparkline tiles · Support needed, which carries the note of an initiative that asked; confidential initiatives the viewer may not see are counted and summed in one "not shown" line; step 3 every card on the page opens, then closes; the arrows step sub-pillar by sub-pillar and a final "Awaiting a decision" step appears when anything waits on the org (UAT-PRI-020); the title opens the priority's popup; step 4 the board opens, and coming back lands in the summary on the same step with the same cards open; step 5 the wall returns; on a phone the summary IS the page, stacked, with no Exit

### UAT-PRI-014 — The decision zone: cascades, proposals and unplaced priorities
persona: orgowner
modules: priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/model.ts priorities/stepMessage.ts priorities/stepMessageModel.ts actions/message.ts
preconditions: a site you own under a company; the company's owner able to sign in; a direct report of yours; three active company priorities not yet at the site; a site priority under a sub-pillar that ends this year with nothing following it; Teams or email available
steps:
1. As the company's owner, cascade two priorities to the site (open each → Cascade → tick the site → Send). Read what is offered afterwards.
2. As the site's owner, open Priorities: read the bar and the foot of the matrix.
3. Open the first cascade's tile. Read the header and its buttons. Press Hold…, give a reason.
4. Open the second and press Accept. Read the matrix and what is offered.
5. Open the held one; press Customise…, change the wording and press Customise.
6. As the direct report, open a waiting cascade (have the company send a third). Then as a person who does not manage the site.
7. Turn on a pillar filter (click a pillar), then clear it. Move the year forward to next year.
8. On the unplaced priority press "Place under…"; read the dialog; choose a sub-pillar and Place. Go back a year.
9. As the direct report, read the same Unplaced band. As the company's owner, read the priority's Cascade tab.
expected: step 1 a "Let them know" panel is offered, addressed to the site's owner, with Skip, Send by email and Send on Teams — nothing is sent unless one is pressed; step 2 the bar shows ONE chip, "2 awaiting a decision" (no "cascades to accept" chip, no pop-up list); under the priorities a row "▾ Cascaded to you", open, holds each cascade as a dashed tile under the sub-pillar it would land in, reading "From <company> · <owner>"; clicking the chip scrolls to it; step 3 the priority's own popup opens with "Cascaded to <site> — yours to accept or decline" and the buttons Decline…, Hold…, Customise… and ONE solid button, Accept — no Add initiative; Hold asks for a reason, the tile stays in the row dimmed and reading "On hold · from <company>", the chip drops to 1, and a "Let the sender know" panel is offered to the company priority's owner carrying the reason; step 4 the priority joins its column as adopted and the row loses the tile; the sender is offered "… accepted …"; step 5 the site has its own priority with the new wording and the held tile is gone; step 6 a direct report sees the same buttons and may answer a cascade; a person who does not manage the site sees "… waiting for someone who manages the org" and no buttons; step 7 a pillar filter hides the tiles of other pillars and reports NOTHING as unplaced; in the next year an "▾ Unplaced" band under the matrix holds the priority whose sub-pillar ended, with "Place under…"; a priority whose sub-pillar is followed by another sits in the follower's column, not here; step 8 the dialog lists that year's sub-pillars grouped by pillar, Sub-pillar carries a red asterisk and Place is disabled until one is chosen; placed, the priority sits in that column from that year on and in its old column the year before; step 9 someone who does not manage the priority's org sees "Placed by its org's owner" and no link; the company's Cascade tab shows the site's answers as before


## Journey 6 — Actions on a priority (2026-11-18)

### UAT-PRI-015 — Raise an action on a priority; it counts toward the priority's status
persona: orgowner
modules: priorities/priorityActions.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/actionsTab.ts priorities/actionsTabModel.ts priorities/walk.ts improvement/status.ts improvement/statusUi.ts improvement/gantt.ts shared/schema/actionLinks.ts shared/ui/actionUi.ts shared/ui/actionLinkProvider.ts controls/ActionBoard/editor.ts controls/LeanHub/types.ts actions/linkTargets.ts actions/message.ts screens/hub.ts store/actions.ts
preconditions: a site you own, with an active priority that has no initiatives and a second active priority with one initiative that carries actions; a company priority the site has accepted as it is written (adopted); a person who can open Priorities but does not manage the site; the company's owner able to sign in
steps:
1. Open Priorities at your site. On the first priority's tile press ⋮ and read the menu; choose Add action….
2. Read the dialog. Leave Action empty and read the Raise button. Fill in Action, tick yourself under Who, set a due date in the PAST, and Raise.
3. Read the tile: its edge, what stands beside its three circles, and the tooltip on the circles.
4. Open the priority. Read the title row's buttons. Press Add action, raise a second action due next month.
5. Read the Actions tab: its heading, its rows, the tools row, and the title row's buttons while this tab shows. Switch to Gantt and read the group.
6. Open the second priority (the one with an initiative) → Actions. Press ＋ Add action and read the "Linked to" choice; raise one on "This priority". Read the headings and their order.
7. Open the late action from the list, press ✕ on its "Linked to" chip, search for the initiative, pick it and Save. Read the list and the first priority's tile.
8. Close the popup. Open the first priority and press Complete… in its header; read the dialog; Cancel.
9. Open ▶ Executive summary and find the first priority's row.
10. On the ADOPTED priority's tile press ⋮, read the menu, and raise an action on it. Then, as the company's owner, open the same priority at the company and read its Actions tab.
11. As the person who does not manage the site, open the first priority: read the title row, its ⋮ on the tile, and the Actions tab. Open one of its actions and mark your part done if you are assigned.
12. As the assignee of one of these actions, open the hub's actions list and read the group the action sits under. Open it and press Message.
expected: step 1 the menu holds "Add action…", "Move up" and "Move down", and no more (with "Extend to <year>" only while the tile shows its review flag); step 2 the standard action dialog opens with a "Linked to" chip reading PRIORITY and the priority's statement; Action, Who and Due carry a red asterisk and Raise is disabled until all three are filled; step 3 the tile's edge turns to the off-track colour and the circles' tooltip ends "· 1 late priority action"; NOTHING is added beside the circles (no action count on the tile); step 4 the title row holds an outline "Add action" to the left of the one solid "Add initiative"; after raising, the popup turns to its Actions tab; step 5 a heading "This priority · 2" with both actions; the tools row is the action card's own (List | Kanban | Gantt, Show all completed, All assignees, ＋ Add action) and the title row no longer shows a second "Add action" on this tab; the Gantt shows one group "This priority · 2"; step 6 the select reads "Linked to" and offers "This priority" first, then each initiative; "This priority" stands above the initiative headings; step 7 the action moves under the initiative's heading and the first priority's tile loses its off-track edge (the action now counts toward the initiative); step 8 the dialog opens with a line "1 action on this priority is still open. It stays open." (the number is the open ones) above the reasons; step 9 the row shows the initiative circles and, beside them, "Priority actions" with Done / Future / Late circles; step 10 the adopted tile's ⋮ holds "Add action…" alone; the action shows at your site on that priority, and NOT at the company — the company's own Actions tab does not list it and the company's tile is unchanged; step 11 no "Add action" in the title row and no ⋮ on the tile; the Actions tab lists the priority's actions with no ＋ Add action when the priority has no initiatives; an assigned person can still open the action and mark their part done; step 12 the group reads "Priority · <statement>"; the message's link opens the app at Priorities

## Journey 7 — Metrics on a priority (2026-11-18)

### UAT-PRI-016 — A priority's own metrics: defined, filled in, counted
persona: orgowner
modules: priorities/ownMetricsTab.ts priorities/lifecycle.ts priorities/prioritiesScreen.ts priorities/model.ts store/priorities.ts store/seriesMap.ts store/driverSeries.ts improvement/metricValues.ts improvement/metricsCard.ts improvement/metricsList.ts improvement/metricLocation.ts improvement/status.ts improvement/vdt/gridDialog.ts improvement/initiativeRow.ts
preconditions: a priority NOT YET CONVERTED to its one list of measures (made before 2026-11-27 and before Settings → Priorities → "Convert measures" was run — after that this case is replaced by UAT-PRI-024); a site you own with a value driver tree; an active site priority with no initiatives; a second site priority with a starred primary initiative that has a starred metric; a company priority the site has accepted as written; a company priority you may edit (as the company's owner or an admin); a person who can open Priorities but does not manage the site
steps:
1. Open the first priority and read its tabs. Open Objectives and read the page.
2. Press ＋ Add metric. Read the dialog. Give it a name, a plan of 2 and an upper limit of 3; Add metric. Read the row.
3. Type an objective sentence into the row. Read what stands under the rows. On the metric's chart press "Update values"; enter 1, 2.5 and 5 in the last three weeks of the Actual row; Done. Click the chart's body.
4. Close the popup. Read the priority's tile: its chart, its edge, and the tooltip on its circles. Hover the chart.
5. Press "Update values" again and change the last reading to 1.5; Done. Read the tile.
6. Press ＋ From the value driver tree, pick a leaf driver, then press "Update values" on its chart. Read the note under the title.
7. Add metrics until there are eight. Read the two add buttons.
8. Open the second priority (with a primary) → Objectives. Add a metric of its own. Close and read the tile and the executive summary row.
9. As the person who does not manage the site, open the first priority → Objectives. Press Values….
10. Open the ADOPTED company priority at your site → Objectives. Then, as the company's owner, open the same priority at the company and add a metric; read the buttons offered. Return to the site and read the adopted tile.
11. On the first priority press × on a metric that has readings; read the question and Cancel; press × again and Remove. Read the tile. Add a metric under the same name and open its values.
expected: step 1 the tab is named "Objectives" (never "Metrics"); the page leads with "This priority" — "No metrics on this priority yet." and two buttons, "＋ From the value driver tree" and "＋ Add metric" — then "From its initiatives" with the tick list or its note; step 2 the dialog is titled "Add metric" with Name, Unit, Rows, Plan, limits, Tracking and Cadence, no note under the title and no sentences under the fields; Name carries a red asterisk and "Add metric" is disabled until it is filled; "Options" shows only for the Status picklist tracking; the row reads the name, "· priority-specific", its unit and direction, with plan and limit boxes and the links Edit…, Link…, Promote… and × — no ★ (Link… and Promote… are UAT-PRI-018; a company-level priority has neither); step 3 under the rows each metric has its FULL TREND, the same chart the initiative Metrics card draws (title, cadence, plan and limit lines, "No readings yet" before the first value), with "Update values" in its title strip; the values grid opens titled with the metric's name, its note reading "Weekly · <unit> · this priority's readings. Targets and limits set here carry forward until changed.", with Plan and Upper limit rows carried across; each reading shows a state dot (green, amber, red); after Done the chart draws the three readings; a click on the chart's body pops it out large, with Done to close; step 4 the tile shows the metric's chart, titled by "Name: objective", with NO number beside it; the tile's edge is the off-track colour and the circles' tooltip ends "· <name> outside its limits"; hovering the chart gives the value and plan; step 5 the edge returns to on track ("No initiatives" alone in the tooltip, the priority reading on track on its own metric); step 6 the driver's name is added as a "· VDT" row; its grid's note says the values are the value driver's own series; step 7 at eight both buttons are disabled with the tooltip "A priority carries up to 8 metrics of its own"; step 8 the page shows "This priority" with its rows and charts, then ONE line "★ <primary's title> · Open board" and the primary's metrics card; the tile and the summary row show the priority's own metric FIRST, then the primary's starred metric; step 9 the metrics are listed read-only — a light, "Name: objective", "Plan … · Actual …" — with each one's trend chart beneath (no "Update values" on it); Values… on a row opens the grid marked Read-only; no add buttons; step 10 at the site the adopted priority's Objectives tab has no add buttons (only its owning org defines its metrics); at the company only "＋ Add metric" is offered (a company has no value driver tree); back at the site the adopted tile shows the company's metric and follows its state; step 11 the question reads "Remove <name> and its N readings?" and "This cannot be undone."; Cancel keeps the metric; after Remove the metric leaves the tile at once and no longer counts toward the status, and a metric added under the same name starts with NO readings (a metric with no readings is asked about too: "Remove <name>?", "It has no readings.")

### UAT-PRI-017 — What a cascaded priority carries counts toward the one it came from
persona: orgowner
modules: priorities/ownBelow.ts improvement/status.ts priorities/prioritiesScreen.ts
preconditions: a company priority with no late work of its own; one site that ADOPTED it as it is written, and a second site that CUSTOMISED it (a priority of its own under it); you manage both sites and can open the company's board; every initiative under these priorities on track
steps:
1. At the adopting site: raise an action on the adopted priority with a due date in the past. Read the tile there, then open the company's board and read the company priority's tile and the tooltip on its circles.
2. Open the company priority and read its Actions tab.
3. Mark that action done. At the customising site: add a metric to the site's own priority with a target, and enter a reading short of the target. Read the company priority's tile and tooltip again.
4. At the adopting site, read the adopted priority's tile and tooltip.
5. Bring the metric back on plan.
expected: step 1 the priority reads off track at the site AND at the company; the company's tooltip ends "1 late priority action at <site>"; step 2 the company's Actions tab does NOT list the site's action — it shows only where it was raised; step 3 the company priority is off track again with "<metric> short of plan at <site>" (outside its limits reads "outside its limits at <site>"); step 4 the adopting site's tile is not touched by the other site's metric — nothing counts sideways or downward; step 5 the company priority is on track once nothing below it is late or off plan

### UAT-PRI-018 — Link or promote a priority's own metric into the value driver tree
persona: orgowner
modules: priorities/ownMetricsTab.ts improvement/metricsList.ts improvement/metricRemoval.ts store/driverSeries.ts store/series.ts
preconditions: a site you own with a value driver tree; a site priority with two metrics of its own, each with three or more readings; a driver in the tree that already has a value in one of the same weeks; you hold the value drivers editor role at the site (or are a super admin); a company-level priority with a metric of its own
steps:
1. Open the site priority → Objectives. Read the links on each of its own metrics' rows.
2. On the first metric press Link…; pick the existing driver and choose that this metric IS the driver. Read the question; Cancel.
3. Press Link… again, pick the same driver, and Move. Read the row, its chart, and the driver's values in Settings → Value drivers.
4. On the second metric press Promote…; choose a parent and "A driver"; Promote; read the question and Move. Read the tree.
5. Add a metric under the first metric's old name and open its values.
6. Open the company-level priority → Objectives and read its own metric's row.
7. As someone who manages the site but does not hold the value drivers editor role: read the Promote… link.
expected: step 1 each own metric's row carries Link… and Promote… beside Edit…; step 2 the question reads "Move N readings into <driver>?" with N the readings entered, and says they cannot be separated again and that the driver's value is kept where it already has one; Cancel changes nothing; step 3 the metric now reads as the driver (its name and unit), its chart shows the driver's series with the moved readings in it, and in the week the driver already had a value the driver's value stands; step 4 a new driver sits under the chosen parent carrying the metric's readings; step 5 the new metric starts EMPTY — the readings moved, they were not copied; step 6 no Link… or Promote… on a company-level priority (it has no site and no tree); step 7 Promote… is greyed, with a tooltip naming the role; Link… is still offered. A link that only LEADS a driver moves no readings and asks nothing: the metric keeps its own readings and its chart, whose title strip ends "· leads <driver>". A LINKED metric's row carries "Change link…" and "Unlink" (and ×): Unlink on a Leads link asks nothing and the metric is "priority-specific" again with every reading it had; Unlink on a metric that IS the driver asks "Unlink <name> from <driver>?" — "The readings entered while it was linked stay with the value driver." — and the metric then starts with none; Change link… opens the picker on the current link, where another driver or the other mode can be chosen

### UAT-PRI-019 — A re-parented priority takes its parent's sub-pillar, and its family follows
persona: orgowner
modules: priorities/relinkPillar.ts priorities/lifecycle.ts priorities/stepMessageModel.ts priorities/stepMessage.ts
preconditions: a site you own with a priority of its own under one sub-pillar, and a department priority made from it (customised) in the same sub-pillar; an active company priority under a DIFFERENT sub-pillar; the company's owner and the department's owner have an email on the roster; the year picker on the current year
steps:
1. Open the site priority → Cascade → "Link to a parent priority…". Read the dialog before choosing.
2. Choose the company priority. Read the line under the list. Press Link.
3. Read the message panel that opens; Skip (or send).
4. Read the site's matrix, then the department's. Switch the year picker to LAST year and read both again.
5. Open the site priority → Cascade → "Change parent…", choose a parent in the sub-pillar it already has, and read the line.
6. Press Unlink and confirm. Read the matrix.
expected: step 1 there is NO "Also take the parent's sub-pillar" tick; step 2 the line reads "It moves to <the company priority's sub-pillar>. 1 priority made from it moves with it."; step 3 a message is offered to the company priority's owner and the department's owner — it says the priority was linked under "<company>'s “…”", that it now counts toward that priority, and what moved; nothing is sent unless you send it; step 4 this year both the site's priority and the department's sit under the company priority's sub-pillar; last year both are still in the column they had; step 5 with nothing to move the line is absent; step 6 unlinking leaves the priority in the column it is in. A parent with no sub-pillar moves nothing

### UAT-PRI-020 — The decision zone on a phone and in the executive summary
persona: orgowner
modules: priorities/prioritiesScreen.ts priorities/walk.ts priorities/lifecycle.ts
preconditions: a site you own with, waiting on it: a priority proposed by a direct report, a cascade sent from the company, a cascade you put on hold, and a priority whose sub-pillar ended this year with nothing following it; a phone (or a window under 720 px wide)
steps:
1. On a desktop open Priorities at the site and read the chip in the bar. Press ▶ Executive summary and step to the last step.
2. Read the step's title and what it lists. Click the cascade; in its popup press Accept. Read the step again.
3. ✕ Exit summary. On the phone open Priorities at the site. Read the chip; press it.
4. Read what stands under the priorities. Tap the proposal and decline it with a reason; tap "Place under…" on the unplaced priority and choose a sub-pillar.
5. Answer everything that is left.
expected: step 1 the chip reads "N awaiting a decision" (the proposal and the cascade — a held one and an unplaced one are in the zone but not counted); the summary's last step is titled "Awaiting a decision · N"; step 2 it lists "Proposed" and "Cascaded to you" with the same dashed cards as the matrix (the held cascade greyed, "On hold · from <company>") and "Unplaced" with its "Place under…" link — there are NO Accept / Hold / Decline buttons in the list; a card opens the priority's popup, where the answer is given, and the summary repaints on the same step with one fewer; step 3 the phone shows the SAME chip, "N awaiting a decision" — not "⇩ N cascades to accept" — and it scrolls to the zone; step 4 the three groups stand one under another below the sub-pillar walk; a proposal and an unplaced priority can be answered on the phone (they could not be seen there before); step 5 with nothing left the chip, the zone and the summary's last step are gone. The pop-up "Cascades to accept" list is not offered anywhere

### UAT-PRI-021 — Extend a priority past its planned end
persona: orgowner
modules: priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/model.ts
preconditions: you manage an org with three active priorities whose planned end is this year: one under a sub-pillar that continues next year, one under a sub-pillar that ENDS this year with nothing following it, and (on another company or year) one where next year has no sub-pillars at all; an org that only adopted one of them
steps:
1. On this year, open a priority's ⋮ menu. Step to next year, which has not begun, and open the row "Planned to end before <next year>" under the priorities.
2. On the first, press "Extend to <next year>" on its card.
3. On the second, press "Extend to <next year>"; choose a sub-pillar and press Place.
4. On the third, press "Extend to <next year>".
5. Open the first priority's History tab.
6. As the adopting org, step to next year and read the row.
expected: step 1 this year the menu has no Extend — the priority is not past its end; next year the three are NOT in the columns and no tile reads "Past its planned end": they are in that row, each a simplified dashed card under its column with "Extend to <next year>" on it (from 2026-12-13; before, they sat in the columns flagged as past an end that had not come); step 2 the card leaves the row and the priority is in its column at once and NOTHING is asked — one click; its planned end is next year; step 3 the planned end moves and ONE question follows, "Place under a sub-pillar", offering next year's sub-pillars; placed, it sits under the one chosen from next year on and this year shows it where it was; step 4 it is extended and a notice says no sub-pillars are set for next year, so it is Unplaced until they are; step 5 History reads "extended to <next year> — planned end was <this year>" with who and when; step 6 the adopting org sees the card in the row with "Extended by <the owning org>" and no button. "Complete…" and "Archive…" are in the tile's menu as before (2026-11-25 report 23). In a year that HAS begun, a priority still open past its planned end stays in its column with "⟳ Past its planned end (<year>) — review" and Extend in its ⋮ — UAT-PRI-045

### UAT-PRI-022 — Details: a changed start year, and a year with no sub-pillars
persona: orgowner
modules: priorities/dialogs.ts priorities/model.ts
preconditions: a priority under a sub-pillar that another sub-pillar FOLLOWS next year (set in the year-change panel); a year for which no sub-pillars are set
steps:
1. Open the priority → Details. Change Start period to next year. Read the Sub-pillar field and the Save button.
2. Close the popup and answer Discard. Add a priority, and on the Details tab that opens set its Start period to the year with no sub-pillars.
expected: step 1 the Sub-pillar field shows the sub-pillar that FOLLOWS, already chosen, and Save is live (2026-11-25 report 23: the field went blank and Save was held with no reason shown); step 2 where the select would be, a line reads "No sub-pillars are set for <year> yet. A super admin sets them in Settings → Priorities." — never an empty required select

### UAT-PRI-023 — A department sees its own part of a shared priority
persona: orgowner
modules: priorities/orgPart.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/walk.ts improvement/initiativeModel.ts
preconditions: a SITE priority with five initiatives, shown on a department's page (the department adopted it, or it is cascaded there): one initiative filed under that department, one filed under the site that names the department in "Other organisations", three that do neither; a second department with none
steps:
1. On the SITE's page open the priority → Initiatives.
2. On the DEPARTMENT's page read the priority's tile, then open it → Initiatives.
3. Tick "Show all". Close the popup, open ▶ Executive summary and expand the same priority.
4. On the second department's page open the priority → Initiatives.
5. Edit one of the other three initiatives' details and add the department under "Other organisations". Return to the department's page.
6. On the page of an AREA inside the department open the priority.
expected: step 1 all five, as always — the owner's own page is not scoped; step 2 the tile still counts five initiatives (the tile is the whole priority's); the list shows TWO, under a line "2 of 5 are <department>’s" with a "Show all" box; each row names the org its initiative is filed under, never "This org"; step 3 all five show; the executive summary's expanded card has the same line and the same box, already ticked (one switch for the session); step 4 "0 of 5", and a sentence says why: an initiative shows here when it is filed under the department or names it in "Other organisations"; step 5 three of five; step 6 an initiative that names only the DEPARTMENT does not show on its area's page — the mapping names the level or below, as on the Improvement tab

### UAT-PRI-024 — One list of measures on a priority
persona: orgowner
modules: priorities/measures.ts priorities/measuresTab.ts priorities/model.ts priorities/lifecycle.ts priorities/ownMetricsTab.ts improvement/metricsList.ts improvement/initiativeRow.ts priorities/prioritiesScreen.ts store/priorities.ts
preconditions: a priority made on this build (or converted) with no measure; two initiatives under it, each with two or more metrics, one of them named "Changeover minutes"; a third initiative under a CHILD priority with a metric; a person who can open Priorities but does not manage the org
steps:
1. Open the priority → Objectives. Read the page and its tile. Press "Edit objectives".
2. Press "Add measure". Under "From an initiative" pick a metric. Read the row and the tile.
3. Add three more: one from the other initiative, one from the child priority's initiative, one more. Read "Add measure".
4. On a row press ⋮ → Move up; on another ⋮ → Remove. Read the tile and the executive summary.
5. Press "Add measure" → "＋ A measure of this priority's own". Name it "Average changeover time". Press Add metric.
6. Choose "Create a new measure". Fill in its plan. Press "Done" and enter two readings with "Update values" on its chart. Press "Edit objectives" again.
7. On the initiative behind a listed measure delete that metric. Unlink another listed initiative from the priority. Open Objectives again and press "Edit objectives".
8. With an EMPTY list, ★ an initiative on the Initiatives tab.
9. As the person who does not manage the org, open Objectives.
expected: step 1 the tab reads "No measure set", and "Edit objectives" sits at the right end of the tab strip, with no row of its own; the tile shows no chart; the button opens the panel in the tab's own space: "Measures · 0 of 4", "Add measure" and "Done" in one row, then "No measure set", and no paragraph explaining sources or ticks; step 2 the measure is a row: its light, "Name: objective", plan and actual, and its initiative's title as a link that opens the initiative — its readings are entered THERE, one set, never a copy; the tile shows its chart; step 3 a child priority's initiative is offered "via <org>"; a metric already listed is greyed; at four the button is greyed: "A priority holds at most 4 measures. Remove one to add another."; step 4 the order changes and the tile and summary follow it; removing a reference takes it off the list and leaves the metric on its initiative; step 5 a question: "Is “Average changeover time” already measured?" offering "Use “Changeover minutes” from <initiative>" and "Create a new measure" — a duplicate is a choice; step 6 the own measure joins the list as "This priority", with its row and plan boxes under "This priority's own measures"; its chart is on the tab's charts, where "Update values" enters its readings; removing it from the list asks with its number of readings and deletes them; step 7 the first row reads "No longer on its initiative", the second "Its initiative is no longer under this priority", each until removed; neither shows on the tile (before this they vanished without a word); step 8 after the usual confirmation a second question offers to add the initiative's key metrics as measures; "Not now" leaves the list empty; with a list that already has measures nothing is offered, and its stars change nothing on the priority; step 9 the charts only, with no "Edit objectives" button. A priority carried in with MORE than four shows the first four on the tile with "+n", greys the rows past four, and cannot be added to until trimmed
### UAT-PRI-025 — A menu never opens off the window
persona: orgowner
modules: menu.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts improvement/rowMenu.ts improvement/boardHeader.ts improvement/gantt.ts screens/board.ts
preconditions: a year with enough priorities that the last tile of a column sits at the bottom of the window (or a window made short, about 600 px high); an initiative board the viewer can change
steps:
1. On Priorities, scroll so the LAST tile of a column touches the bottom of the window. Press its ⋮.
2. Press the same ⋮ again. Press it once more, then press Escape. Open it again and click somewhere else on the page.
3. Open the ⋮ of a tile, then press the ⋮ of another tile.
4. Tab to a tile's ⋮ and press Enter. Use the down and up arrows, Home and End; press Enter on an item. Open it again and press Tab.
5. Make the window very short (a phone on its side, or about 320 px high) and open the view options menu at the top right.
6. Open a priority and press its ⋮ at the top of the popup; press Escape once, then again.
7. On Improvement open an initiative row's ⋮ at the bottom of the list, then the initiative board's ⋮ → "Copy link to this initiative".
expected: step 1 the menu opens ABOVE the button, whole, every item reachable — before 2026-12-06 it ran off the bottom of the window and its lower items could not be reached; step 2 the second press closes it (it does not flicker open again); Escape closes it and the cursor is back on the ⋮; a click elsewhere closes it; step 3 only one menu is ever open; step 4 the cursor lands on the first item, the arrows walk the items and wrap, Home and End jump, Enter runs the item, Tab closes the menu; step 5 the menu stays inside the window with its own scroll bar; step 6 the first Escape closes the menu only, the second closes the popup; step 7 the row menu opens above its button; the board menu stays open to say "✓ Link copied" — where the host refuses the clipboard a "Copy this link" dialog opens with the link in it. Every menu has one look: white, rounded, a hairline between groups, a destructive item in red

### UAT-PRI-026 — A priority's short description
persona: orgowner
modules: priorities/dialogs.ts priorities/model.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts store/priorities.ts
preconditions: an org the tester owns with two or more priorities, one beside another in the same row of tiles; a child org under it; a priority cascaded to the tester's org from above that carries a short description and still waits for an answer; some text of several lines on the clipboard
steps:
1. Open a priority → Details. Read the box under Statement and its label. Type one sentence and Save. Read the tile.
2. On Details again, in the box press Enter. Paste the text of several lines. Go on typing until the box takes no more. Read the count.
3. Save with the box full. Read the tile with Objectives on, then off. Read the tile beside it, which has no description.
4. Open the priority. Read under its title.
5. Cascade the priority to the child org. On the child's page accept it as it is. Read its tile there.
6. On the priority cascaded to your own org press "Customise…" and then Customise. On the Details tab that opens, read the Short description box. Change it and Save. Read the new tile, then the parent's tile on the org above.
7. On the first priority's Details, empty the box and Save. Read the tile. Open History.
expected: step 1 a box "Short description" sits under Statement, optional, with a count in its label line ("0/300") and no sentence under it; on the tile the description reads in plain weight under the bold title, smaller and greyer than it, above the status circles; step 2 Enter makes no new line and the dialog stays open; the pasted line breaks arrive as single spaces, one paragraph; at 300 the box takes no more and the count reads "300/300"; step 3 the tile shows ALL 300 characters, no cut and no "…", with objectives on and off; the tile with no description is exactly as before; step 4 the whole description sits under the title, above the line with the org, year and owner; step 5 the child's tile shows the same description (it is the same priority, not a copy); step 6 the box opens with the parent's description already in it; the saved copy shows the changed words and the parent's tile keeps its own; step 7 the tile is as it was before step 1; History reads "properties changed" for an edit that changed only the description

### UAT-PRI-027 — The Description switch, a copied link and the poster
persona: viewer
modules: priorities/prioritiesScreen.ts priorities/viewLink.ts priorities/model.ts priorities/pdfPoster.ts priorities/prefs.ts priorities/walk.ts priorities/prioritiesCard.ts
preconditions: an org with several priorities, some with a short description and some without; a second org the viewer can open; a ritual board with the Priorities card on it; a phone
steps:
1. Open Priorities for the first time on this build. Read the header and the tiles.
2. Turn Description off. Read the tiles. Turn Objectives off and on.
3. Go to the second org, then come back. Close the app, open it again and return to the first org.
4. With Description off, ⋮ → "Copy link to this view". Turn Description on. Open the copied link.
5. Open a link to a Priorities view that was copied before this release.
6. With Description on, ⋮ → "Download PDF version". Turn Description off and download again. Compare the two.
7. Open ▶ Executive summary. Open the ritual board's Priorities card.
8. On the phone open Priorities. Tap a priority's title.
expected: step 1 a "Description" switch sits just left of "Objectives", ON; every priority that has a description shows it; step 2 no tile shows a description and each is back to its earlier height; the two switches work independently, all four combinations; step 3 the second org opens with its own setting (on, the first time); the first org is still off, after the restart too — the switch is remembered for each person at each org; step 4 the link opens with Description OFF, whatever the switch was when it was opened; step 5 an older link opens with the person's own setting; step 6 the first poster prints each description whole under its bold title, in the regular face; the second prints none and its text is larger wherever the first had to be scaled down to fit the page (objectives print on both, as before); step 7 the executive summary shows no description, and the board card's tiles show none and its header has no Description switch; step 8 the phone shows the executive summary with no description; the tap opens the priority with the whole description under its title

## Journey 8 — Opening Priorities (issue review 2026-12-08)

### UAT-PRI-028 — A super admin reads how long Priorities took to open, and copies it
persona: superadmin
modules: priorities/prioritiesScreen.ts loadTiming.ts store/reads.ts store/dv.ts main.ts
preconditions: a site with pillars, priorities, initiatives with metrics and actions; a ritual board with the Priorities card on it
steps:
1. Close the app and open it again. Open Priorities and read the end of the toolbar, left of ⋮.
2. Click the figure. Read the list.
3. Press Copy. Paste into a message or a sheet.
4. Close the list. Go into Settings and come straight back, within twenty seconds. Click the figure again.
5. Open the ritual board's Priorities card. Open ▶ Executive summary.
6. In Settings → Users, use View as to see the app as a plain user, and open Priorities.
expected: step 1 a small muted figure in seconds shows, for example "6.2 s"; every tile, tally and chart on the screen is as it was before this release; step 2 a list opens under it: "Opened in" and the same figure, then one line a read, slowest first, each with its seconds and, where it has them, its rows; the screen behind stays usable and nothing waits; step 3 "Copied" shows; the pasted text has a first line with the app's version, the date and time and the total, then one line a read in columns; step 4 the figure is much smaller, and most reads are marked "remembered"; step 5 neither the card nor the executive summary shows the figure; step 6 the plain user sees no figure

## Journey 9 — A key metric and the priority's tile (issue review 2026-12-08)

### UAT-PRI-029 — The tile follows a change with no browser refresh
persona: orgowner
modules: priorities/prioritiesScreen.ts store/changes.ts store/series.ts screens/hub.ts
preconditions: a priority you manage that keeps one list of measures, with an initiative under it; one of that initiative's metrics is on the priority's list and shows on its tile
steps:
1. Open Priorities and note the metric's chart on the tile.
2. Go to the Improvement tab. Open the initiative's Metrics and enter a new reading for that metric with Update values.
3. Click the Priorities tab. Do not refresh the browser or reopen the app.
4. Open the priority's popup → Initiatives → the initiative's ⋮ → Edit details. Add a metric, save, then add it under Objectives → Edit objectives → Add measure. Close the popup.
expected: step 3 within a few seconds the tile's chart shows the new reading; no spinner shows and the screen stays usable while it catches up; step 4 the tile shows the new metric as soon as the popup closes

### UAT-PRI-030 — The Initiatives tab says which key metrics are on the tile
persona: orgowner
modules: priorities/lifecycle.ts priorities/measures.ts
preconditions: a priority you manage that keeps one list of measures with room on it; an initiative under it with two starred metrics, one on the priority's list and one not
steps:
1. Open the priority's popup → Initiatives. Read the line under the initiative's row.
2. Press "Add to measures" beside the metric that is not on the tile.
3. Close the popup and read the tile.
4. Fill the priority's list to four measures and open the Initiatives tab again on an initiative with another starred metric.
expected: step 1 each starred metric is listed with a star: one reads "on the tile", the other "not on the tile" with "Add to measures" beside it; a metric that is not starred is not listed; step 2 the line now reads "on the tile" for both; step 3 the tile shows the added metric's chart; step 4 the metric reads "not on the tile" and no "Add to measures" is offered, because the list is full

### UAT-PRI-031 — Starring a metric offers to show it on the priority's tile
persona: orgowner
modules: improvement/editDetails.ts priorities/tileOffer.ts priorities/measures.ts improvement/metricsList.ts
preconditions: an initiative you own, linked to a priority that you manage, that keeps one list of measures and has room for two more; the initiative has three metrics, one starred and on the priority's list; a second initiative linked only to a priority you do not manage
steps:
1. Edit details. Hover the star beside a metric that is not starred.
2. Star it and press Save details.
3. Answer "Add to measures". Open Priorities.
4. Edit details again, unstar that metric and save. Star it again and save.
5. Star the third metric, save, and answer Cancel.
6. On the second initiative, star a metric and save.
expected: step 1 the hover says the star marks a key metric of this initiative; it does not say the metric will headline a priority; step 2 the details are saved and one question follows: "Show it on the priority's tile too?", naming the metric and the priority; step 3 the priority's tile shows the metric; step 4 unstarring asks nothing; starring it again asks nothing either, because the metric is already on the priority's list; step 5 the question is asked once; after Cancel the star is kept and the priority's list is as it was; step 6 the star is saved and nothing is asked

## Journey 10 — The matrix header and the popup (issue review 2026-12-08, tranche 4)

### UAT-PRI-038 — One header a pillar, with its sub-pillars named inside it
persona: superadmin
modules: priorities/prioritiesScreen.ts priorities/model.ts priorities/snapshotSvg.ts priorities/pdfPoster.ts priorities/walk.ts priorities/lifecycle.ts priorities/settingsTab.ts style.css
preconditions: a company with a pillar that has three sub-pillars, one of them with a long name, and a pillar that has one sub-pillar; one sub-pillar was given a colour of its own before this release; one pillar has a light colour and one a dark colour; health checks are on for the site and one sub-pillar has a score
steps:
1. Open Priorities at the site. Read the header above the columns.
2. Hover the bar of the pillar that has one sub-pillar.
3. Click a sub-pillar's name inside the other pillar's header, then click it again.
4. From ⋮ turn on "Health check scores". Click a score.
5. Open a priority under the sub-pillar that had its own colour. Read the chip above its statement. Close it and open ▶ Executive summary at that sub-pillar.
6. From ⋮ download the poster and open it.
7. Open Settings → Priorities and read the rows of the pillars and sub-pillars.
expected: step 1 there is ONE header row: each pillar is a single block across its columns, and there is no separate coloured bar for each sub-pillar; the pillar with three names them in small faint text along its lower edge, each over its own column; the long name wraps to a second line and is not cut at the front; the pillar with one sub-pillar names none; the text reads clearly on both the light and the dark pillar colour; step 2 the tooltip leads with that sub-pillar's name; step 3 the matrix filters to that pillar, with one outline round its whole block, and the second click clears it; step 4 each score sits at the top right of its column inside the header and opens that sub-pillar's health check; step 5 the chip and the summary's header strip are tinted with the PILLAR's colour, not the sub-pillar's old one; step 6 the poster has the same single header, with the sub-pillars named inside it; step 7 only pillars have a colour swatch; sub-pillar rows have none

### UAT-PRI-036 — Objectives shows one chart a measure, with the list behind "Edit objectives"
persona: orgowner
modules: priorities/measuresTab.ts priorities/measures.ts priorities/ownMetricsTab.ts improvement/metricsCard.ts controls/KpiTrendCard/editor.ts
preconditions: a priority you manage, viewed at its own org, that keeps one list of measures: one of its own with readings, and two that are metrics of initiatives under it, each with readings
steps:
1. Open the priority → Objectives. Read the tab.
2. Read the title strip of the own measure's chart, then of a chart that comes from an initiative.
3. Press "Update values" on the own measure's chart, enter a reading and close.
4. Press "Edit objectives" at the right end of the tab strip. Read the tab and its head row.
5. Move a measure up with its ⋮, and remove another. Press "Done".
6. Press "Open initiative" on a chart.
7. On that initiative delete the metric. Come back to the priority's Objectives.
expected: step 1 three charts straight under the tabs and nothing else: no list, no form, no headings, no blank row; they are in the list's order; "Edit objectives" sits at the right end of the tab strip; step 2 the own measure's strip carries "Update values"; the initiative's carries "Open initiative" and no "Update values", and the line under its name ends with the initiative's title; step 3 the chart and the tile behind the popup show the new reading; step 4 the charts give way to the panel in the same space: one head row reads "Measures", the count, "Add measure" and, at its right end, "Done"; under it the list and "This priority's own measures"; each row's ⋮ sits after where the measure comes from and covers no text; there is no Save; step 5 the charts are back at once, in the new order, without the removed one; the tile follows; step 6 the popup closes and the initiative's board opens; step 7 a line above the charts says one measure cannot be drawn because its metric or initiative has gone, and to press Edit objectives to see which; the other charts still show

### UAT-PRI-037 — A reader sees the charts and no way to arrange them
persona: viewer
modules: priorities/measuresTab.ts priorities/lifecycle.ts
preconditions: a priority at an org you can see and do not manage, with three measures: one its own, two from initiatives; a second priority with no measure
steps:
1. Open the first priority → Objectives.
2. Read each chart's title strip.
3. Open the second priority → Objectives.
expected: step 1 three charts, and no "Edit objectives" button; step 2 no chart carries "Update values"; the two from initiatives carry "Open initiative"; step 3 the tab reads "No measure set" and nothing else

### UAT-PRI-032 — Details: a priority's fields changed in the popup, with one Save
persona: orgowner
modules: priorities/lifecycle.ts priorities/dialogs.ts priorities/prioritiesScreen.ts style.css
preconditions: a priority you manage with a primary initiative, a short description and notes; a second priority past its planned end in the year in view
steps:
1. Open the priority and read the tabs.
2. Open Details. Read the fields and the Save button.
3. Change the statement, the short description, the owner, the planned end and the notes. Press Save.
4. Close the popup and open the tile's ⋮. Then open the priority and its ⋮.
5. Open the tile's ⋮ on the priority that is past its planned end, and that priority's popup ⋮.
expected: step 1 the tabs read Initiatives, Actions, Updates, Objectives, Details, Cascade, Charter, History; the popup opens on the tab last used for this priority; step 2 Details is in two columns across the popup: the words on the left (Statement, Short description, Notes) and the properties on the right (Owner, Start period and Planned end side by side, then Sub-pillar), as the priority stands; a full short description shows whole; Save, at the bottom right, is greyed until something is changed; step 3 the popup STAYS open on Details; its header shows the new statement, description and owner; the tile behind it follows; Save greys again; History has one "edited" line; step 4 the tile's menu holds Add action…, Move up and Move down, and no more; the popup's ⋮ holds Complete…, Archive…, Move back to proposed… and Delete…; there is no "Edit…" and no "Cascade to…" in either; step 5 both menus also hold "Extend to <year>"

### UAT-PRI-033 — Leaving Details with unsaved changes
persona: orgowner
modules: priorities/lifecycle.ts prompts.ts navGuard.ts
preconditions: a priority you manage
steps:
1. Open the priority → Details and change the statement. Do not save. Read the Details tab's label.
2. Click History, then Cascade, then Details again.
3. Press ✕. Answer Cancel.
4. Press Escape. Answer Discard. Open the priority again.
5. Change the statement again. Press Complete… in the header. Answer Save changes.
6. Change a field, empty the statement, and press ✕. Answer Save changes.
expected: step 1 a small dot shows beside "Details"; step 2 the other tabs open with no question asked and the dot stays; back on Details the typed statement is still there; step 3 one question, "Unsaved changes", with Save changes, Discard and Cancel; Cancel leaves the popup open with the typed text; step 4 the same question; Discard closes the popup and the priority is as it was; step 5 the question is asked BEFORE the Complete dialog; Save changes saves the statement and then the Complete dialog opens; step 6 nothing is saved and the popup stays open on Details, where Save's tooltip says the statement is still needed

### UAT-PRI-034 — Add asks for the statement and the sub-pillar; Customise for the statement; cascading is on the Cascade tab
persona: orgowner
modules: priorities/dialogs.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts
preconditions: an org you own with child orgs and peers; a priority cascaded to your org and waiting; no column clicked since the page opened
steps:
1. Press ＋ Priority and choose New priority. Read the form. Cancel.
2. Click a tile in one column, close its popup, and press ＋ Priority → New priority again. Read the form. Type a statement and press Add.
3. On the popup that opens, go to Cascade. Tick a child org and a peer and press Send.
4. Open the waiting priority and press Customise…. Read the form. Change the wording and press Customise.
expected: step 1 the form asks for Statement and Sub-pillar, both marked required, the sub-pillar not yet chosen, and one muted line gives the year and the owner; Add is greyed until both are filled; step 2 the form is the same, and its Sub-pillar already shows that column's, there to change; the priority is saved under the sub-pillar chosen and its popup opens on Details, where everything else about it can be changed; step 3 the tab is two headed sections across the popup: "Cascaded from" on the left (a card with the parent's org, its statement as a link, its owner and its short description, or "Set here, not cascaded from above") and "Cascaded to" on the right, ONE list of the child orgs and the peers, each row a tick, the org, its owner and its status in words; Send, at the foot, is greyed until one is ticked; after Send both rows read "Pending", ticked; step 4 the form is titled "Customise" and holds the parent's statement only: the copy sits under its parent's sub-pillar, named in the muted line; after Customise the new priority's popup opens on Details, and its Short description holds the parent's, there to change

### UAT-PRI-035 — Someone who cannot manage a priority reads its Details
persona: viewer
modules: priorities/lifecycle.ts priorities/dialogs.ts
preconditions: a priority at an org you can see and do not manage, whose sub-pillar changes from next year
steps:
1. Open the priority → Details.
2. Read the Sub-pillar line.
3. Open the Cascade tab.
expected: step 1 every field is shown as text, in the same two columns as for someone who can change them: Statement, Short description and Notes; Owner, Start period, Planned end and Sub-pillar; there is no box to type in and no Save; an empty one reads "None"; step 2 it gives the sub-pillar under its pillar, and the one it moves to "from <year>"; step 3 under "Cascaded to" only the orgs that hold or answered it are listed, each with its status in words; there are no ticks and no Send

### UAT-PRI-039 — The Cascade tab: one list, with what each org made of it
persona: orgowner
modules: priorities/cascadeRows.ts priorities/lifecycle.ts style.css
preconditions: a priority you manage that was customised from one above, and that has been sent to four orgs below or beside it: one accepted it as written, one customised it, one put it on hold with a reason, one declined it with a reason; one more child org it was never sent to; a department further down that pulled it and waits for its owner
steps:
1. Open the priority → Cascade. Read the left section.
2. Read the right section, row by row.
3. Click the customised priority's statement in its row. Come back.
4. Tick the org that put it on hold and the org it was never sent to. Read the foot of the list and press Send.
5. Look for a second list of the same orgs, and for a "Re-send" link.
expected: step 1 "Cascaded from" is a card that looks like the list beside it: the parent's org as its head band, then the parent's statement in full as a link that opens it, its owner, and its short description; "Unlink" and "Change parent…" sit at the foot, to the right; step 2 "Cascaded to" has ONE row an org under "Children of <org>" and "Peers of <org>", and the department that pulled it under "Pulled from below"; each row has a tick, the org, its owner and its status in WORDS: Accepted, Customised (with the org's own statement as a link), On hold and Declined (each with its reason), Not sent, and Proposed with who pulled it; the orgs that hold it are ticked (one that completed it is ticked and locked); the others are unticked; step 3 the org's own priority opens; step 4 the foot reads "This will send the priority to 2 orgs for acceptance."; after Send both rows read "Pending", ticked; step 5 there is no second list and no "Re-send" link: ticking a row and pressing Send is the one way to send or re-send

### UAT-PRI-040 — An org may have several priorities of its own under one parent
persona: orgowner
modules: priorities/model.ts priorities/cascadeRows.ts priorities/lifecycle.ts store/priorities.ts
preconditions: a department you own under a site; a site priority the department has already customised once; a second priority of the department's own with no parent; a third site priority the department holds as written
steps:
1. On the department press ＋ Priority. Read the Pull list.
2. Pick the priority marked "1 here already". Read the buttons. Press "Customise another…", change the wording and press Customise.
3. Open the department's other priority → Cascade → "Link to a parent priority…" and link it under the same site priority.
4. Open the site priority → Cascade. Read the department's row.
5. Open one of the three and press Unlink on its Cascade tab. Open the site priority's Cascade tab again.
6. Unlink the other two the same way. Read the site priority's Cascade tab.
expected: step 1 the priority the department already customised is still offered, marked "1 here already"; the one it holds as written is not offered; step 2 "Adopt as-is" is greyed, and the other button reads "Customise another…"; the department now has two of its own under it; step 3 the link is made; step 4 ONE row for the department, reading Customised, with all three of its priorities as links, each on its own line; step 5 the department's row still reads Customised and lists the two that remain; step 6 with the last one unlinked the department's row reads "Not sent"

### UAT-PRI-041 — Taking a cascade back from an org that holds it as written
persona: orgowner
modules: priorities/lifecycle.ts priorities/cascadeRows.ts priorities/orgPart.ts store/priorities.ts
preconditions: a priority you manage that a department below holds as written; that department has two initiatives under it and has raised one action on it; the priority has measures, commentary and history of its own
steps:
1. Open the priority → Cascade. Hover the department's tick, then untick it. Read the row and the foot of the list.
2. Press Save. Read the question. Press "Take back".
3. Read the department's row, then the priority's History.
4. Open the department's page. Find its new priority and open it: read Details, Initiatives, Actions, Objectives and History.
5. Open the two initiatives.
expected: step 1 the hover says unticking takes it back and removes nothing; the row is marked and its status struck through; the foot reads "Take back from 1 org." and the button reads "Save"; step 2 ONE question names the department and what follows: it gets a priority of its own with the same wording, and its 2 initiatives and 1 action move to it; it ends "Nothing is removed from any org."; step 3 the row reads "Not sent", unticked; History has a "taken back from <department>" line; a message to the department's owner is offered, never sent by itself; step 4 the department has its own priority with the same statement, short description, sub-pillar and years, owned by the department's owner, with NO parent; its Initiatives tab lists the two initiatives and its Actions tab the action; it has no measures, commentary or charter of the parent's, and its History starts at its creation; step 5 each initiative is linked to the department's priority and no longer to the one above

### UAT-PRI-042 — Taking a cascade back: a request not yet answered, and an org with its own version
persona: orgowner
modules: priorities/lifecycle.ts priorities/cascadeRows.ts store/priorities.ts
preconditions: a priority you manage, sent to three orgs: one has not answered, one customised it (two priorities of its own), one completed it; a fourth org it was never sent to
steps:
1. Open the priority → Cascade. Try to untick the org that completed it.
2. Untick the org that has not answered and the org that customised it. Tick the org it was never sent to. Read the foot.
3. Press Save. Read the question. Press Cancel.
4. Press Save again and "Take back".
5. Open the customising org's two priorities, one after the other.
expected: step 1 its tick cannot be changed; step 2 the foot reads "Send to 1 org for acceptance. Take back from 2 orgs." and the button reads "Save"; step 3 the question names both orgs: for the first "the request is withdrawn", for the second "its 2 own priorities stay, with no parent"; Cancel changes nothing and both rows are still marked; step 4 both rows read "Not sent"; the fourth org reads "Pending"; step 5 each still exists with its wording, initiatives and actions, and its Cascade tab reads "Set here, not cascaded from above"; its History says it was taken back

### UAT-PRI-043 — A taken-back cascade as the receiving org sees it
persona: orgowner
modules: priorities/lifecycle.ts priorities/model.ts priorities/prioritiesScreen.ts
preconditions: a department you own that held a site priority as written, with an initiative of yours under it; the site's owner has just taken the cascade back
steps:
1. Open the department's Priorities page.
2. Open the priority that replaced it. Read Details and its Cascade tab.
3. Open your initiative's board and read which priority it is under.
4. Press ＋ Priority and read the Pull list.
expected: step 1 the site's priority is no longer on the page as written; in its place the department has a priority of its own with the same wording; nothing the department had is missing; step 2 you can change every field on Details; the Cascade tab reads "Set here, not cascaded from above"; step 3 the initiative is under the department's own priority; step 4 the site's priority is offered again, to adopt or customise

### UAT-PRI-044 — The Charter tab leads to where the charter is edited
persona: orgowner
modules: priorities/lifecycle.ts screens/cardEditor.ts controls/CanvasCard/editor.ts
preconditions: an active priority whose primary initiative is active and has a charter; a second priority whose primary initiative is completed
steps:
1. Open the first priority → Charter. Read the button beside the initiative's name.
2. Press it.
3. Click the Context field, type a word, click away. Press "‹ Back to board", then the board's own Back.
4. Open the priority's Charter tab again.
5. Open the second priority → Charter and read the button.
expected: step 1 it reads "Edit charter ↗"; the charter below it is read-only, as before; step 2 the initiative's Charter card opens, not the board overview; its empty fields read "✎ Click to add"; step 3 the word is kept; the first Back shows the initiative's board and the second returns to Priorities with the priority's popup open; step 4 the Charter tab shows the word; step 5 it reads "Open board ↗", as before: a completed initiative's charter is not edited

### UAT-PRI-045 — A year not yet begun holds only what is planned into it
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts
preconditions: you manage an org with, this year: two active priorities planned to end this year, one planned to end next year, one with no planned end, and one planned to end LAST year and still open
steps:
1. On this year, read the matrix.
2. Step to next year. Read the columns, then the rows under the priorities.
3. Open the row by its heading. Press "Extend to <next year>" on one card.
4. Open the executive summary for next year, and the poster.
5. Step three years ahead and read the columns and the band.
6. Step back to this year.
expected: step 1 all five are in their columns; only the one planned to end last year reads "⟳ Past its planned end (<last year>) — review"; no band; step 2 the columns hold the priority planned into next year and the one with no planned end, and NO tile reads "past its planned end"; under the priorities, below Proposed and Cascaded to you, a folded row reads "Planned to end before <next year>" with a count in each column that holds one; step 3 open, each is a simplified dashed card under its column, like a proposal's: its statement, "Ends <this year>" and its owner, and "Extend to <next year>" as a button on the card; clicking the card itself opens the priority; the one extended moves to its column as a full tile and its card is gone; step 4 the summary's walk and the poster hold what the columns hold, and nothing from that row; step 5 the columns hold the priority with no planned end only (and any planned that far); the row holds every other open one; step 6 nothing on this year has changed, apart from the planned end of the one extended. When next year begins, whatever is still in that row and still open is back in its column with the review flag: a planned end never closes a priority

### UAT-PRI-046 — Years up to ten ahead can be chosen
persona: orgowner
modules: priorities/model.ts priorities/prioritiesScreen.ts priorities/dialogs.ts priorities/settingsTab.ts
preconditions: an org you manage whose priorities all start and end this year or earlier
steps:
1. Press the year pill and read the list. Step with › as far as it goes.
2. Open a priority → Details. Read the Start period and Planned end lists. Set Planned end five years ahead and Save.
3. Step to that year, and to the year after it.
4. As a super admin: Settings → Priorities, and read the pillars' year in view.
expected: step 1 the list starts at last year (or earlier, where the company has older priorities) and runs to ten years past the current one, and › stops there (before 2026-12-13 it stopped at next year); a far year's matrix has its columns, from pillars with no end year; step 2 both lists run to ten years ahead; the save is taken; step 3 in the year it ends the priority is in its column; in the year after, it is in the row "Planned to end before <year>"; step 4 the year in view runs to ten years ahead; "Change for <year>…" still moves one year at a time

### UAT-PRI-047 — The org menu shows Descend and Switch side by side
persona: orgowner
modules: menu.ts orgMenu.ts priorities/prioritiesScreen.ts improvement/improvementTab.ts
preconditions: a company with at least eight sites, one of which has departments; you can see more than one site
steps:
1. On Priorities at that site, press ▾ on the site's name. Read the menu.
2. Press a department under Descend. Press ▾ again.
3. Go up to the company by its crumb and press ▾.
4. Open the menu with the keyboard (Tab to ▾, Enter). Press Down, Right, Left, Escape.
5. Open Improvement and press ▾ on the site's name.
6. Narrow the window to a phone's width and open the menu again.
7. Open three other menus: a priority tile's ⋮, the year pill, and the page's ⋮.
expected: step 1 two columns: Descend on the left with the site's departments, "Switch site" on the right with every site and a tick on this one; both headings are in view with no scrolling; with many sites the right column scrolls on its own and the left does not move; "Browse all…" runs across the foot; a pending cascade's ⇩ count still sits beside its org (until 2026-12-13 it was one column with Descend at the bottom); step 2 the page moves to the department; its menu shows its areas under Descend and "Switch department" beside them — or one column where it has no areas; step 3 one column, Descend only: a company has nobody to switch to; step 4 Down moves through Descend; Right jumps to the same row of Switch; Left jumps back; Escape closes and the focus returns to ▾; step 5 the same two-column menu, without the ⇩ counts; step 6 one column: Descend first, then Switch, then Browse all…; step 7 each is one column, as before

### UAT-PRI-048 — A priority takes attachments and links
persona: orgowner
modules: attachments/prioritySlot.ts attachments/list.ts attachments/model.ts store/attachments.ts store/priorities.ts priorities/lifecycle.ts
preconditions: a priority at an org you manage, cascaded to a department that holds it as written and to another that made its own version; a test priority you can delete
steps:
1. Open the priority and read the line under its statement.
2. Press the 📎 chip. Add a link with a caption, then drop a file on the block.
3. Type something in Statement without saving. Add another link. Press Cancel on nothing: read the Details tab's Save button and the list.
4. Close the popup (discard the typing), open it again, and read the chip.
5. As someone who only sees the priority: open it → Details.
6. As the owner of the department that holds it as written: open it → Details. As the owner of the department with its own version: open that version → Details.
7. As yourself: add a file to the test priority, then delete the priority from its ⋮.
expected: step 1 a chip reads "📎 0" beside the owner line; step 2 the Details tab opens with "Attachments & links" in the right column under Sub-pillar; each is listed at once with its caption, who added it and when, and the chip counts them; step 3 the attachments are saved already — they do not wait for Save, and Save still reads only the typing; step 4 the chip reads 3 and the list holds all three; the typing is gone; step 5 the list is there to open and download; there is no Add, and no remove; step 6 the department holding it as written sees the same three and cannot add; the department's own version shows "📎 0" and an empty list; step 7 the priority is deleted, and its file with it

### UAT-PRI-049 — An initiative shown in another organisation proposes its priority there
persona: orgowner
modules: priorities/initiativeProposals.ts store/initiativeProposals.ts improvement/editDetails.ts improvement/improvementTab.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts
preconditions: TWO accounts. A owns site One and its priority P, with an active initiative N whose primary priority is P. B owns site Two, which holds no version of P. A does not manage site Two.
steps:
1. As A: Edit N's details, change only its title, and save.
2. As A: Edit details again, add site Two under "Other organisations", and press Save. Read the question, press Cancel, then Save again and confirm.
3. As B: open Priorities at site Two. Read the Proposed row and the "awaiting a decision" chip. Open the card.
4. As B: accept it as written. Open the priority and read its Initiatives tab.
5. As A: open P → Cascade and History.
6. As A: Edit N's details again and save without changing "Other organisations".
expected: step 1 it saves with no question: nothing was added; step 2 a question names site Two, the priority and B as the one who decides; Cancel leaves the form open with nothing saved; confirmed, the details save and a Teams message to B is offered; step 3 a dashed card in the Proposed row carries P's statement and "Proposed · for the initiative “N” · by A"; the chip counts it; the popup's header reads "Proposed for Two by A, for the initiative “N” — yours to accept or decline"; step 4 P is on site Two's matrix; its Initiatives tab lists N with "1 of n are Two's" and a "Show all" switch; step 5 the Cascade tab shows site Two as accepted; History reads "proposed for Two, for the initiative “N”" and then the acceptance; step 6 it saves with no question

### UAT-PRI-050 — Customise, decline and withdraw, for a proposal raised by an initiative
persona: orgowner
modules: priorities/initiativeProposals.ts store/initiativeProposals.ts priorities/lifecycle.ts priorities/prioritiesScreen.ts
preconditions: as UAT-PRI-049, with three more sites Three, Four and Five that hold no version of P, each with its own owner; A has added all three to N and each has P waiting
steps:
1. As the owner of Three: open the waiting card and choose Customise; reword it and save. Open the new priority's Initiatives tab. Then open N's Edit details as A and read its linked priorities.
2. As the owner of Four: decline it with a reason. Open the page's ⋮, switch on "Other (unlinked initiatives)", and read the strip at the foot. Press Show.
3. As A: Edit N's details and save, changing nothing. Then read P's Cascade tab.
4. As A: take Five off N's "Other organisations" and save. As the owner of Five, read the Proposed row.
5. As A: add site Two (which accepted in UAT-PRI-049) to a SECOND initiative whose primary is P, and save.
expected: step 1 Three has its own version under P; N is listed on that version's Initiatives tab; in N's details the version is a second linked priority, not the primary, and N's history records it; step 2 the card leaves Four's Proposed row; N is still in Four's Improvement tab; the strip reads "Other — 1 initiative not under a priority on this page" and Show lists N, which opens its board (until 2026-12-13 the strip always read 0); step 3 no question and nothing is proposed again: a decline is asked again only by taking the site off and adding it back; the Cascade tab shows Four as declined, with the reason; step 4 the proposal at Five is gone; step 5 no question: Two already holds P

## Journey 11 — Help callouts on the matrix (help callouts plan 2026-12-17, stage 0)

### UAT-PRI-051 — Help marks what is on the matrix and holds it still
persona: viewer
modules: priorities/prioritiesScreen.ts help/help.ts help/helpEngine.ts help/model.ts
preconditions: a desktop window at least 900 px wide; a wall with two or more pillars, several priorities, at least one with a short description and at least one with objectives; the Description and Objectives switches on
steps:
1. Priorities tab. Press Help in the app's top bar, directly left of ＋ Add action.
2. Read the list at the side and the numbered markers on the screen.
3. Point at a marker; point at a line of the list; point at a tile under the veil.
4. Press a tile, the year, a switch and ＋ Priority through the veil.
5. Turn the mouse wheel over the matrix.
6. Press a line of the list whose thing is far down the page.
expected: step 1 Help wears the top bar's own button, like Report and Settings; the screen fades a little, Help turns dark and nothing else changes; step 2 a list headed "The Priorities matrix" stands at the side, starting under the top bar and the matrix's toolbar so both stay in view, with one numbered line for each marked thing in the order they sit on the screen, and each number is on its thing as a small dark circle — never green, amber or red; a thing that repeats is marked once: ONE tile carries the tile's markers (the tile, its coloured edge, its statement, its short description, its three circles, its ⋮), and where that tile has no charts the charts are marked on the first tile that has them; a button's line is headed by the button's own words ("▶ Executive summary", "＋ Priority"); step 3 the marker grows, its line is lit and a ring is drawn round its thing, whichever of the three was pointed at, and only one ring shows at a time; step 4 nothing is opened, changed or switched — a press on a marked thing only lights its line; step 5 the page scrolls under the veil and the markers stay on their things; step 6 the page scrolls to bring the thing into view and it is ringed

### UAT-PRI-052 — The callouts are the ones on this person's screen
persona: orgowner
modules: priorities/prioritiesScreen.ts help/helpEngine.ts help/model.ts
preconditions: as UAT-PRI-051; a second person who cannot manage the organisation; a moment when nothing is waiting for a decision and one when something is
steps:
1. As the owner, with the Objectives switch on, press Help and count the lines. Close help, turn Objectives off, press Help again.
2. Close help, turn Description off, press Help again.
3. As the person who cannot manage the organisation, press Help on the same wall.
4. With something proposed or cascaded to the organisation, press Help; then again once it has been answered.
expected: step 1 with Objectives off there is no line "The charts" and the lines after it carry the next numbers, with no gap; step 2 there is no line "The short description"; step 3 there is no line for ＋ Priority, for Health check or for a tile's ⋮, and the numbering has no gap; step 4 while something waits there is a line for the "n awaiting a decision" chip and one for "Waiting for a decision" on the rows at the foot, and neither once nothing waits

### UAT-PRI-053 — Help closes only on a deliberate act, and "?" is a key
persona: viewer
modules: help/help.ts help/helpEngine.ts
preconditions: as UAT-PRI-051, on a computer with a keyboard; in the Power Apps player, press once inside the app first so the keyboard is the app's
steps:
1. With no text box in use, press the "?" key (Shift and /).
2. Press ↓ several times, then ↑.
3. Press on the bare veil, away from any marker.
4. Press Escape. Open help again and press the "?" key. Open it again and press the dark Help in the top bar. Open it again and press ✕ at the head of the list.
5. Open a priority, type "?" into a text box on its Details tab.
6. With the priority's popup open and nothing typed in, press the "?" key.
expected: step 1 help opens as if Help had been pressed; step 2 the lit line moves down and up one at a time, stops at each end, and the ring follows it; step 3 help stays open; step 4 each of the four closes help, the screen is as it was, and the keyboard's place is on Help in the top bar; step 5 a "?" is typed and help does not open; step 6 help does not open over the popup (the popup has no callouts yet), and the matrix's help does not open behind it

### UAT-PRI-054 — A narrow window gets a bubble; Help is greyed where a screen has no callouts
persona: viewer
modules: priorities/prioritiesScreen.ts help/helpEngine.ts
preconditions: a desktop browser whose window can be narrowed; a phone; a meeting board that carries the Cascaded Priorities card
steps:
1. Narrow the window to between 600 and 900 px and press Help.
2. Press a marker; press another; press a marked thing.
3. Press "Close help" at the foot.
4. Open help in a wide window and narrow the window with help open.
5. Open another tab of the hub, then Settings. Open the meeting board with the Cascaded Priorities card.
6. Open the Priorities tab on a phone.
expected: step 1 the markers show and there is no list; step 2 a small bubble opens beside the marker with its number, its heading and its words, one bubble at a time, kept inside the window; step 3 help closes; step 4 the list gives way to the markers alone without help closing; step 5 Help stays in the top bar on every one of them, greyed, and the "?" key does nothing there; back on the matrix it is live again; step 6 the phone's top bar has no Help (phones are outside this release)

### UAT-PRI-055 — Help costs nothing until "?" is pressed
persona: superadmin
modules: help/help.ts help/helpEngine.ts loadTiming.ts
preconditions: a super admin, who has the load readout in the Priorities toolbar
steps:
1. Close and reopen the app. Open the Priorities tab and open the load readout (the small "n s" figure in the toolbar).
2. Press Help, close help, and open the load readout again.
expected: step 1 the list of reads is the one it was before help existed: no line names help, its words or anything it loads; step 2 pressing Help added no line to the readout (the words come with the app, not from Dataverse)

## Journey 12 — Help callouts on a priority, adding one, and the summary (help callouts plan 2026-12-17, stage 1)

### UAT-PRI-056 — A priority's popup has its own "?", and help follows its tabs
persona: viewer
modules: priorities/lifecycle.ts help/help.ts help/helpEngine.ts improvement/initiativeRow.ts
preconditions: a desktop window at least 900 px wide; a priority with a short description, two or more linked initiatives (one of them the primary, with key metrics and actions), attachments, and history
steps:
1. Open the priority. Find the "?" in its header, directly left of ✕, and press it on the Initiatives tab.
2. Read the list from the top. Point at "An initiative" and at each line after it down to "The row's ⋮".
3. Close help with Escape. Open the Updates tab and press "?"; then the Charter tab; then History.
4. With help open, press Escape once.
5. With help closed and nothing typed in, press the "?" key. Close help. Close the priority and press the "?" key again.
expected: step 1 the "?" is a square button like ⋮ and ✕; Help in the top bar cannot be reached (the popup lies over it); the list is headed "A priority"; step 2 the header's callouts come first on every tab, numbered down the screen — the pillar, the statement, the short description, the facts, attachments and links, the buttons by their own words, the ⋮ menu, the tabs — then the tab's own; ONE initiative row carries the row's markers (the row, its status, the reasons where it has any, its owner, the stage, the action circles, key metrics, the star, the row's ⋮), and "The columns" is on the header row; step 3 each tab shows the header's callouts and its own: Commentary has "Whose it is", "Open board ↗", "＋ Add update" for someone with a role on the initiative, "The latest update" and "Earlier updates" where there are any; Charter has "Whose it is", "Open board ↗" and ONE callout for the charter itself; History has "An entry" and, where the priority has notes, "The notes"; step 4 help closes and the PRIORITY STAYS OPEN; step 5 the "?" key opens the popup's help while the popup is in front, and the matrix's once it is closed

### UAT-PRI-057 — The Details, Cascade and Objectives tabs, for a reader and a manager
persona: orgowner
modules: priorities/lifecycle.ts priorities/dialogs.ts priorities/measuresTab.ts help/helpEngine.ts
preconditions: as UAT-PRI-056, on a priority whose measures have been converted (Settings → Priorities → Convert measures) and which has organisations beneath it; a second person who cannot manage its organisation
steps:
1. As the manager, open Details and press "?". Read the lines for the fields.
2. As the person who cannot manage, do the same.
3. As the manager, open Cascade and press "?".
4. Open Objectives and press "?". Close help, press Edit objectives, press "?" again; press Add measure and "?" once more.
expected: step 1 each field's line is headed by the field's OWN label read off the screen (Statement, Short description, Notes, Owner, Start period, Planned end, Sub-pillar), followed by "Attachments and links" and "Save"; step 2 the same lines for the same fields, shown as plain text, with the same words and no "Save"; step 3 "Where it came from", the button to link or change a parent, "An organisation" with "Its tick" and "Its answer" on one row, "Its own version" where an organisation customised it, and "Send" — the tick and Send only for someone who may send; step 4 reading, "The charts" and "Edit objectives"; editing, "A measure" with "Where its readings live" and "The row's ⋮" on one row, "Add measure", "Its own measures", and the button now reading "Done"; after Add measure, "A metric to choose" and the button for a measure of the priority's own

### UAT-PRI-058 — The Actions tab: the action card's callouts, in its three views
persona: viewer
modules: priorities/actionsTab.ts help/helpEngine.ts
preconditions: a priority whose initiatives hold several actions, some completed long ago; the card on List
steps:
1. Open the priority's Actions tab and press "?".
2. Close help, switch the card to Kanban, press "?".
3. Close help, switch to Gantt, press "?".
expected: step 1 after the header's callouts: "The views", "Completed actions", "The people filter", "＋ Add action", "A heading", and ONE action's row carrying "An action", "The circle", "What it is", "Who", "Due" and "The pencil"; the header's own "Add action" has no line on this tab (the card's is the one); step 2 "The grouping" joins the toolbar's lines, and the view's are "A column", "The column's ＋", "A card" and, where old completed actions are hidden, "Older completed actions"; step 3 the view's are "The window", "The Gantt's ⋮", "Today", "An action's bar" and "An initiative's stages"

### UAT-PRI-059 — Help on adding a priority, the decision zone and answering
persona: orgowner
modules: priorities/dialogs.ts priorities/lifecycle.ts priorities/prioritiesScreen.ts help/help.ts
preconditions: a site below the company, with a priority above it that it has not taken, one priority proposed to it, one cascaded to it and one of those on hold; a year in which a priority's planned end has passed
steps:
1. Press ＋ Priority. In the popup that opens, find "?" at the right end of its title row and press it.
2. Close help. Switch to "New priority" and press that popup's "?".
3. Press Escape with help open, then Cancel.
4. On the matrix press Help and read the lines for the rows at the foot.
5. Open the cascaded priority and press its "?".
6. Press Decline… or Hold…, and look for a "?" on the small popup that asks why.
expected: step 1 "Two ways to add", "Search", "A priority from above" with "Here already" where the site has a version, "Adopt as-is" (or "Propose as-is") and "Customise…" where the site may; step 2 "Two ways to add", "Statement", "Sub-pillar", "What is filled in" and the save button by its own word, Add or Propose; step 3 Escape closes help and leaves the popup open; step 4 "A waiting priority" on a dashed tile, "On hold" on a held one, "Ends before this year" and "Extend to <year>" where one does, "Unplaced" and "Place under…" where any are; step 5 "Where it stands" and, for someone who may answer, "Decline…", "Hold…", "Customise…" where the site may, and "Accept", with no "Add initiative" line; step 6 the small popup has NO "?" (a prompt that asks one thing is its own help)

### UAT-PRI-060 — Help in the executive summary
persona: viewer
modules: priorities/walk.ts priorities/prioritiesScreen.ts help/help.ts
preconditions: a wall with priorities that have initiatives, and something waiting for a decision
steps:
1. Open ▶ Executive summary. Find the "?" in its header, between Expand all and ✕ Exit summary, and press it.
2. Close help. Open one priority to its initiatives and press the "?".
3. Close help, go to the last page and press the "?".
4. With help open press Escape once; then exit the summary and press Help in the top bar.
expected: step 1 the summary fills the window and covers the app's top bar, so it carries its own "?", styled like the buttons beside it; the list is headed "The executive summary": "Where you are", "The pages", "Expand all", "✕ Exit summary", "PREV and NEXT", and ONE card carrying "A priority", "Its name", "Its owner", "Initiatives", "Priority actions" where it has its own, "Key metrics", "The card's ⋮" for a manager and "Show its initiatives"; step 2 "The columns" and ONE initiative row with the same lines as in a priority's popup, plus "Support needed" for its last column; step 3 "The last page" marks the list of priorities that wait; step 4 Escape closes help and the SUMMARY STAYS OPEN; back on the matrix, Help in the top bar shows the matrix's own callouts

## Journey 13 — The dot on Help (help callouts plan 2026-12-17, stage 4)

### UAT-PRI-061 — A dot on Help where a person has not opened it yet
persona: viewer
modules: help/help.ts help/helpEngine.ts screens/hub.ts store/config.ts
preconditions: a person who has never opened help with this build (a new roster row, or one whose preferences row has an empty "Help: screens opened" column); a desktop window
steps:
1. Close and reopen the app. From the home screen open the Priorities tab and look at Help in the top bar. Point at it.
2. Press Help, then close it. Look at Help again.
3. Open a priority and look at the "?" beside its ✕. Press it, close help, and switch tab inside the popup.
4. Open the Improvement tab and look at Help. Do NOT press it. Go to another tab of the hub and to Settings, then back to Priorities.
5. Close and reopen the app, and visit Priorities, a priority and Improvement again.
expected: step 1 Help carries a small dot on its top-right corner in the app's own colour (the colour of Add action), and its tip reads "You have not opened help on this screen yet"; step 2 while help is open there is no dot, and after closing it the dot is gone for this screen and the tip reads "What is on this screen" again; step 3 the popup's "?" has the same dot until it is pressed, and it stays gone as the tabs change (the popup is one screen); step 4 Improvement's Help has the dot; on a tab with no help and in Settings Help is greyed and carries NO dot; back on Priorities there is still no dot; step 5 after a restart Priorities and the priority's popup have no dot and Improvement still has one — what was opened is remembered for the person

### UAT-PRI-062 — The dot costs no read, and comes back only when a screen gains a callout
persona: superadmin
modules: help/help.ts help/helpEngine.ts loadTiming.ts tools/help-parse.mjs
preconditions: a super admin with the load readout; UAT-PRI-061 done for the matrix; for step 3, a later build in which the matrix has gained a callout, and another in which a callout was only reworded
steps:
1. Close and reopen the app, open Priorities, and open the load readout.
2. Open the app straight from a link to an initiative's board (not through the home screen) and look at Help.
3. Install the build in which the matrix gained a callout, reopen the app and look at Help on the matrix. Then the build in which a callout was only reworded.
expected: step 1 the list of reads has no line for help or for the dot: the home screen's own read of the person's preferences is what the dot uses; step 2 Help is live and carries no dot until the person has been through the home screen (nothing has read their record yet); pressing Help there still records it; step 3 the dot is back on the matrix with the tip "This screen has new help" after the build that added a callout, and is NOT back after the one that only reworded

## Journey 14 — What has been said, in one place (issue review 2026-12-17)

### UAT-PRI-063 — The Updates tab covers every initiative of a priority
persona: viewer
modules: priorities/updatesTab.ts priorities/updatesModel.ts priorities/lifecycle.ts store/initiatives.ts
preconditions: a priority with three or more initiatives you may see: one starred as primary with two status updates; one with a single update written by someone else; one with no update; actions on them with comments — one comment made today, one made longer ago than the status rule's recency days (Settings → Priorities → Status), and five or more recent comments on one initiative; a confidential initiative under the same priority that you may NOT see
steps:
1. Open the priority and read its tabs. Open Updates.
2. Read the first block, then each block after it.
3. Under an initiative with recent comments, read "Said on its actions". Where there are more than four, press "Show … more".
4. Press "Open board ↗" on an initiative that is not the primary.
5. Come back. On the primary's block press "＋ Add update", write one and save.
6. Open a priority that has initiatives and no ★ primary, and one that has no initiatives.
expected: step 1 the tab that read "Commentary" reads "Updates"; step 2 the primary leads with its ★ title, "＋ Add update" for those who may write, its latest update and the earlier ones, as before; each other initiative follows in the Initiatives tab's order with its title, "Open board ↗", a left edge in its state's colour, and its latest update with who wrote it and when — or "No update yet"; the confidential initiative is not listed; step 3 the comments made within the recency days, newest first, each with who, the day and the action's words; today's comment is there and the old one is not; "Show … more" lists the rest; step 4 the initiative's board opens, and Back returns to the priority; step 5 the new update leads the primary's block; step 6 with no primary the initiatives are listed with none leading and no "＋ Add update"; with no initiatives there is no Updates tab.

### UAT-PRI-064 — The Updates tab reads nothing until it is opened
persona: superadmin
modules: priorities/updatesTab.ts store/initiatives.ts loadTiming.ts
preconditions: a super admin with the load readout; a priority with several initiatives
steps:
1. Close and reopen the app, open Priorities and read the load readout.
2. Open the priority and stay on its Initiatives tab. Then open Updates.
expected: step 1 the list of reads has no line for initiatives' updates; step 2 the popup opens as fast as before; on Updates the blocks draw at once with "Loading…" where a latest update will be, and the words arrive a moment later from one read.

## Journey — issue review 2026-12-21

### UAT-PRI-065 — A priority's optional chart span
persona: orgowner
modules: priorities/measuresTab.ts priorities/model.ts improvement/metricsCard.ts improvement/readWindow.ts improvement/vdt/gridModel.ts improvement/vdt/grid.ts store/priorities.ts
preconditions: a priority you manage, converted to measures, with a weekly or monthly metric of its own that has readings, and a yearly one; a second account, or View as a user, to read it
steps:
1. Open the priority's Objectives tab and read its charts. Press Edit objectives.
2. In "Chart span" choose a From date at the start of next year and leave To empty. Press Done.
3. Press Edit objectives, set a To date two years after the From, and press Done. Read both charts.
4. Press Update values on a chart.
5. As the second person, open the same priority's Objectives tab.
6. As the owner, press Edit objectives and press ✕ beside the dates. Press Done.
expected: step 1 the charts are the usual view, built around today, and the panel shows "Chart span" with two empty date boxes and no ✕; step 2 a grey line reads "Charts show from <date>." and each chart starts at that date's period; step 3 the line reads "Charts show <date> to <date>.", the monthly chart runs over those months and the yearly chart over the years the span touches; step 4 the grid opens on the months the chart shows: its first column is the span's first period, and a span longer than one page opens on the page that holds today, or on the span's start when today is outside it; step 5 the same line and the same charts, with no date boxes to change; step 6 the line goes and the charts are the usual view again

### UAT-PRI-066 — Asking to link an initiative to a priority you do not manage
persona: viewer
modules: improvement/initiativeForm.ts improvement/linkAsk.ts improvement/linkRequests.ts improvement/editDetails.ts improvement/createSubmit.ts store/linkRequests.ts store/linkRule.ts
preconditions: an initiative you own at an organisation you do not manage; an active priority at another organisation of the same company, with an owner who has an email on record. From one account: View as a user for these steps
steps:
1. Open the initiative's Edit details. Press "＋ Link a priority" and read the list.
2. Press "Ask to link to another priority ›", or type part of the priority's name.
3. Choose the priority. Read the chip. Press Save details.
4. Read the message panel, then press Skip.
5. Open the priority on Priorities and read its Initiatives tab and its tallies.
6. Open Edit details again. Press × on the waiting chip and save.
7. Make a NEW initiative, ask to link it to the same priority in its form, and create it.
expected: step 1 the priorities you may link are listed as before; under them is "Ask to link to another priority ›"; step 2 the company's other open priorities are listed under "Ask to link · its organisation approves", each with its organisation; a completed priority is not offered; step 3 a dashed chip reads the priority's name and "Waiting for approval", beside the links and never among them; the save completes; step 4 a panel "Let the approver know" opens addressed to the owner of the priority's organisation, with Skip, Send by email and Send on Teams; nothing is sent until one is pressed; step 5 the initiative is NOT under the priority and counts in none of its tallies; step 6 the chip is gone after the save, and the request with it; step 7 the initiative is created with the chip waiting, and the same panel is offered

### UAT-PRI-067 — A request to link is approved or declined
persona: orgowner
modules: priorities/linkAsks.ts priorities/prioritiesScreen.ts priorities/lifecycle.ts priorities/stepMessageModel.ts store/linkRequests.ts store/initiatives.ts improvement/linkRequests.ts
preconditions: two initiatives each asking to link to a priority at an organisation you own (UAT-PRI-066); a third account, or View as a user, to read as someone who does not manage it
steps:
1. Open Priorities at your organisation. Read the rows under the priorities.
2. Read a card under "Asking to link". Press the card, away from its buttons.
3. Read the Initiatives tab. Close the popup.
4. Press Approve on the first card. Read the message panel and press Skip.
5. Open the priority and read its Initiatives tab. Open the initiative's Edit details.
6. Press Decline on the second card, give a reason, and press Decline. Press Skip on the panel.
7. As the requester, open the second initiative's Edit details. Open its history.
8. As someone who does not manage the organisation, open Priorities there.
expected: step 1 a row "Asking to link" stands with the Proposed and Cascaded rows, each card under its priority's column; step 2 the card names the initiative, who asked, and the priority, with Approve and Decline; pressing it opens the priority; step 3 the tab leads with "Waiting for your approval" and the same cards; step 4 the card goes, and a panel "Let them know" is offered to the person who asked, saying it is linked now; step 5 the initiative is under the priority and counts in its tallies; its form shows the priority as an ordinary link; step 6 a prompt asks for the reason; the card goes; the panel offered carries the reason; step 7 no chip waits and the priority is not linked; the history says the link was declined, with the reason; the same priority can be asked for again; step 8 there is no "Asking to link" row and no card

### UAT-PRI-068 — The admin table: a year's priorities and initiatives
persona: superadmin
modules: admin/adminTable.ts admin/adminModel.ts priorities/prioritiesScreen.ts improvement/improvementTab.ts improvement/boardOrigin.ts
preconditions: a year with several priorities, some with initiatives and one with none; an initiative linked to no priority; an initiative with open actions and one with none
steps:
1. On Priorities press ⋮. Read the menu, and press "Admin table…".
2. Read the table and the tally at the top right.
3. Read the order of the boxes at the top. Change the year. Type part of an initiative's name in the search. Clear it and choose an organisation, then a sub-pillar. Clear both and choose "No open actions" in the Actions box.
4. Press a column's heading, then press it again, and a third time.
5. Press ✕ Close. On the Improvement tab press ⋮ and "Admin table…".
6. As a site admin, open the table. As an ordinary user, open the ⋮ menu of Priorities and of Improvement.
expected: step 1 the menu has "Admin table…" under "Admin"; the table fills the window; step 2 each priority of the year is a bold row with its owner, sub-pillar, start and end years, organisation and how many initiatives it has; its initiatives stand under it with their people, linked priorities, start year, organisations and open actions; an initiative linked to two priorities stands under both; initiatives with no priority are a group at the end; a proposed or completed priority is greyed and tagged; step 3 the year, the organisation, the sub-pillar and the Actions box come first and the search after them; the year's own rows show; the search keeps the matching initiative under its priority alone; an organisation keeps what stands there; a sub-pillar keeps its priorities; "No open actions" keeps only such initiatives; the tally follows; step 4 the rows are in that column's order, then the reverse, then the table's own order; step 5 the Priorities screen is as it was; from Improvement the app opens Priorities with the table over it; step 6 a site admin sees their own site's priorities and initiatives only; an ordinary user has no "Admin table…" in either menu

### UAT-PRI-069 — The admin table changes a priority and an initiative by their own editors
persona: superadmin
modules: admin/adminTable.ts priorities/lifecycle.ts priorities/dialogs.ts improvement/editDetails.ts improvement/rowMenu.ts
preconditions: the table of UAT-PRI-068, open
steps:
1. Press a priority's title. Change it and press Save.
2. Press the same priority's owner and choose another person. Then press its sub-pillar, its start year and its end year in turn; change each and save.
3. Close the table and open that priority. Read its Details tab and its History tab.
4. In the table press an initiative's people, linked priorities, start year or organisation.
5. Change the initiative's start year and its other organisations in the form and press Save details.
6. Press a priority's ⋮ and "Archive…"; give a reason. Press an initiative's ⋮ and read the menu.
expected: step 1 a small box opens on the title alone, with Cancel and Save; Save is greyed until something changes; the table shows the new title without losing its place; step 2 the owner's cell opens the "Choose the owner" dialog by itself, with no small box beside or over it, and the person chosen is saved at once and shows in the table; Cancel changes nothing; the sub-pillar and the years each open that one field in a small box as the priority's popup draws it (the sub-pillar year by year, the year choosers) and save; step 3 Details shows every change, and History has an entry for each save; step 4 the initiative's own Edit details form opens; step 5 the table follows; a priority is proposed to a newly added organisation, and a priority the admin may not link asks for approval, exactly as from the Improvement tab; step 6 the priority is asked why it is closing and leaves the year's table; the initiative's menu is its own (Open, Edit details, Duplicate, Flag, Archive) with "Close initiative…" at the end

### UAT-PRI-070 — The admin table closes an initiative and moves actions
persona: superadmin
modules: admin/adminTable.ts admin/adminModel.ts store/actions.ts store/initiatives.ts
preconditions: the table of UAT-PRI-068; an active initiative with three open actions and one done; a second active initiative
steps:
1. Press ▸ beside the first initiative. Read its actions. Press one action's words, change its due date in the dialog and press Save.
2. Tick "All 4 actions", then untick two. Read the top of the table. Press "2 actions ticked ▾", then "Move to another initiative…", and choose the second initiative.
3. Open the second initiative's board and read its Action Plan. Open one of the moved actions.
4. Back in the table, press the first initiative's ⋮ and "Close initiative…". Read the question, and press Cancel. Press it again and confirm.
5. Open that initiative's board. Read its stage, its actions and its history.
6. Press ⋮ on an initiative that is already completed.
expected: step 1 a plain list of its actions under it: what, who, the due date and Open, Late, On hold, Done or Cancelled; open ones first; the action opens in the dialog every card uses, over the table; saved, the table is still open and shows the new date; step 2 "All 4 actions" heads the list and ticks every action, and reads half-ticked once two are unticked; a button "2 actions ticked ▾" appears and opens a menu of three things to do; the list is a search of the initiatives, each with its organisation and start year on its second line; the two actions leave the first initiative and its count falls; step 3 the two actions are on the second initiative's plan; the action's own dialog shows it linked there; step 4 the question says the initiative moves to Completed and that its one open action is closed with it; Cancel changes nothing; confirmed, the row is greyed and tagged Completed with its end year; step 5 the board reads Complete, the open action is closed, the done one is as it was, and the history says it was closed from the admin table with one open action; step 6 "Close initiative…" is greyed

### UAT-PRI-071 — A long search list keeps each name on its own lines
persona: superadmin
modules: admin/adminTable.ts style.css shared/ui/baseCss.ts
preconditions: the admin table with more than eight initiatives the viewer may move actions to, at least two of them with names long enough to take two lines in the list
steps:
1. Tick two or more actions, press "n actions ticked ▾" and "Move to another initiative…".
2. Read the list under the search box, and scroll it.
3. Type a few letters that match several initiatives.
expected: step 1 the list opens under the box; step 2 every initiative's name, on one line or two, sits clear above its own organisation line and above the next initiative, and the list scrolls; step 3 the shorter list reads the same way

### UAT-PRI-076 — "Complete…" is a button in a priority's header
persona: orgowner
modules: priorities/lifecycle.ts
preconditions: an active priority at an organisation you manage, one that is proposed, one that is completed, and one at an organisation you do not manage; a priority cascaded to your organisation and awaiting your decision, whose own organisation you also manage (if you have one)
steps:
1. Open the active priority you manage. Read the buttons in its header, and press ⋮.
2. Press Complete…. Read the dialog and press Cancel.
3. Change the statement on Details without saving, and press Complete….
4. Press Help (the "?" in the popup's header) and find the callouts for Complete… and for the ⋮ menu.
5. Open the proposed priority, the completed one, and the one you do not manage.
6. Open the priority that awaits your decision.
7. Open the active priority at a phone's width.
expected: step 1 the header reads Add action, Add initiative, Complete…, ⋮ and ✕, with Add initiative the one solid button; the ⋮ menu holds Archive…, "Move back to proposed…" where you may accept, and Delete…, and no Complete…; step 2 the dialog asks why the priority is closing; Cancel completes nothing; step 3 you are asked about the unsaved change first; step 4 a callout says Complete… closes a priority that has reached its end, and that it asks why; the menu's callout says it archives or deletes and can move it back to proposed; step 5 none of the three has Complete… in its header (the completed one has Reopen where you manage it); step 6 the header is Decline…, Hold…, Customise… and Accept, with no Complete… beside them; Complete… is still in its ⋮; step 7 on a phone the header has Add action, Add initiative, ⋮, ? and ✕, and Complete… is in the ⋮ menu; the pillar's name wraps in its chip beside the buttons and none of it is under them

### UAT-PRI-074 — The admin table: the Actions filter, and a search that reads actions
persona: superadmin
modules: admin/adminTable.ts admin/adminModel.ts
preconditions: the admin table for a year with an initiative that has a late action, one on hold, one open and one done, held by two different people; an initiative with no action; an initiative whose actions are all done
steps:
1. In the Actions box choose "Late". Read the table, and the last cell of the initiative's row.
2. Choose "On hold", then "Done", then "Open".
3. Choose "No actions", then "No open actions".
4. Choose "All actions" and type the first name of a person who holds some of an initiative's actions.
5. With the name still typed, choose "Open".
6. Press ▾ beside an initiative the filter opened, then ▸.
7. Clear the search and the filter. Open an initiative with ▸ and press the "Owner / people" heading, then again.
expected: step 1 only initiatives with a late action show, each already open and listing only its late actions under a line "All n actions shown, of m" (or "The 1 action shown, of m"); the last cell still reads the true "n open of m"; a priority with no such initiative is gone; step 2 the same for each state; Open includes late ones and ones on hold; step 3 "No actions" keeps initiatives with none; "No open actions" keeps those and the ones whose actions are all done, and lists all they have when opened; step 4 the initiatives where that person holds an action show, open, listing only that person's actions; step 5 only that person's open actions; step 6 the list shuts and opens again; step 7 the initiative's actions are in order of who holds them, then the reverse; under any other heading they stand open first, then by due date

### UAT-PRI-075 — The admin table: close a ticked set, and close and copy it to another initiative
persona: superadmin
modules: admin/adminTable.ts admin/adminModel.ts store/actions.ts shared/schema/actions.ts
preconditions: the admin table; a 2026 initiative with three open actions (one with comments and two people, one of whose parts is done) and one done action; a 2027 initiative you administer; a third initiative with four open actions
steps:
1. Tick the four actions of the first initiative. Read the button at the top right, at a window about 1,160 px wide too.
2. Press it, then "Close and copy to another initiative…". Read the list, and choose the 2027 initiative.
3. Read the line under the head, and the first initiative's actions. Open one of the closed ones.
4. Change the year to 2027, open the 2027 initiative and open the copy of the action that had comments.
5. Back in 2026, tick the four actions of the third initiative, press the button and "Close". Read the question, press Cancel, then do it again and confirm.
6. Tick one done action alone and press "Close".
7. Tick an open action, press the button and "Move to another initiative…".
expected: step 1 the button reads "4 actions ticked ▾" in full, with no "…"; step 2 a menu of "Move to another initiative…", "Close and copy to another initiative…" and "Close"; each initiative in the list has its organisation and start year on its second line, so the 2027 one is told from a 2026 one of the same name; step 3 the line says "3 actions closed and copied to …" and that 1 already done is untouched; the three read Done, each with a comment in your name "Closed here. Continued in “…” (2027)."; the done one is as it was; step 4 three copies stand under the 2027 initiative, open, with the same people, the part that was done still done, the same start, due date and PDCA state, every earlier comment with its author and day, and a last comment "Continued from “…” (2026)."; attachments and the reschedule history are not on the copy; step 5 the question names four actions and says each is marked done with every person's part; Cancel changes nothing; confirmed, the line says "4 actions closed." and all four read Done; step 6 a note says every ticked action is already done or cancelled; step 7 Move works as before

### UAT-PRI-072 — "Update values" opens on the year the charts show
persona: orgowner
modules: improvement/vdt/gridModel.ts improvement/vdt/grid.ts improvement/vdt/gridDialog.ts improvement/metricsCard.ts
preconditions: a priority you manage with a monthly metric of its own; its Chart span set to 1 January to 31 December of one year; a second priority with a monthly metric and NO chart span; a window wide enough for twelve months
steps:
1. Open the first priority's Objectives tab. Read the grey line over the charts, then press Update values on the monthly metric.
2. Read the grid's first and last columns. Press the right arrow, then Today.
3. Close the grid. On the second priority, press Update values on its monthly metric.
expected: step 1 the line reads "Charts show 1 Jan <year> to 31 Dec <year>."; step 2 the grid runs January to December of that year, the same months as the chart beside it; the arrow moves a page on and Today goes to the page around today, as before; step 3 with no span the grid opens around today, as before, with this month third from the right

### UAT-PRI-073 — A tile's chart runs over the calendar year, its zones follow the plan, and its figures are under it
persona: viewer
modules: improvement/sparkline.ts improvement/metricValues.ts improvement/initiativeRow.ts priorities/prioritiesScreen.ts priorities/walk.ts priorities/lifecycle.ts improvement/improvementTab.ts
preconditions: the Priorities overview with Objectives on, in this year, showing: a monthly number metric read since January; one first read in the second half of the year; one whose plan was changed part-way through the year in its values grid; one with a plan and no reading yet; a status picklist metric with readings; a metric with neither plan nor reading; a metric last read in an earlier year; a priority planned into next year with a plan entered for it
steps:
1. Read the charts of the first two metrics side by side.
2. Read the chart of the metric whose plan changed part-way through the year.
3. Read the line under each chart on the tiles.
4. Read the metric with a plan and no reading, the one with neither, and the one last read in an earlier year.
5. Read the picklist metric's chart and its line.
6. Step the year to next year and read the planned priority's tile. Step back.
7. Open a priority and read its initiatives' rows; open ▶ Executive summary; open the Improvement list.
expected: step 1 both charts run from January at the left edge to December at the right, each reading sitting at its own month: the first metric's line starts at the left, the second's in the right half, and the months ahead are empty; step 2 the green and red boundary steps up or down at the month the plan changed, and is level either side of it; step 3 each chart has one small line under it: a dot in the metric's status colour, the latest reading with its unit, then "· plan" and the plan with its unit, and the charts of one row sit level whether a name takes one line or two; step 4 the planned one shows its zones with no line and reads "No data · plan …"; the one with neither is a grey "No data" chip with nothing repeated under it; the one last read in an earlier year shows its zones and no line, with its latest reading still on the line of figures; step 5 the stepped line across the year, and under it the latest option's name beside its dot; step 6 the tile shows next year's zones from the plan entered, and no line; step 7 the rows, the summary and the list draw the same year's chart with NO line of figures under it

### UAT-PRI-077 — A site's own names for the pillars
persona: superadmin
modules: priorities/model.ts priorities/siteNames.ts priorities/prioritiesScreen.ts priorities/dialogs.ts priorities/lifecycle.ts priorities/walk.ts admin/adminTable.ts store/priorities.ts priorities/yearChange.ts screens/settingsOrg.ts
preconditions: a company with two sites and a year with at least two pillars, each with sub-pillars; priorities at both sites; a site admin of the first site (the steps are run as that person unless they say otherwise); a super admin; an ordinary user at the first site
steps:
1. On Priorities at your site, press ⋮ and "Site names for pillars…". Read the dialog.
2. Give one pillar and one of its sub-pillars a name of your own. Leave the rest empty. Save.
3. Read the matrix: the pillar's header, the column's heading, and rest the pointer on each.
4. Open a priority under that sub-pillar. Read the chip above its title, rest the pointer on it, and open Details.
5. Open ▶ Executive summary and step to that sub-pillar. Download the PDF version. Open "Admin table…" and read that priority's sub-pillar cell.
6. Move to a department of your site, then (as a super admin) to the second site, then up to the company.
7. As a super admin at the company's level, press ⋮. As an ordinary user at the first site, press ⋮.
8. Open "Site names for pillars…" again, empty the sub-pillar's box and type the company's own name into the pillar's box. Save.
9. As a super admin, open Settings → Priorities and read the pillars.
10. (Dev only, with a year change to make.) Give a sub-pillar a site name, then in the year-change panel make it become a new sub-pillar next year. View next year at your site.
expected: step 1 the menu has "Site names for pillars…" under Admin; the dialog is titled with your site and the year; each pillar is in bold with its sub-pillars indented under it, the company's name on the left and an empty box on the right showing the company's name in grey; Save is greyed; step 2 Save lights once a box changes; saved, the dialog closes; step 3 the pillar's header and the column read your names; the pointer shows the company's name; everything you left empty reads the company's name; step 4 the chip reads "your pillar › your sub-pillar" and the pointer shows the company's names; the sub-pillar box on Details lists your names; step 5 the summary's bar, the PDF's headings and the admin table's cell read your names; step 6 a department of your site reads your names; the second site and the company's level read the company's names; step 7 no "Site names for pillars…" at the company's level, and none for an ordinary user; step 8 both read the company's names again; step 9 the pillars are the company's names, unchanged, and nothing there shows a site's name; step 10 next year's new sub-pillar reads your site's name at your site

### UAT-PRI-078 — A tab pressed looks for what others changed, and shows it in place
persona: orgowner
modules: keepFresh.ts store/whatChanged.ts store/marks.ts priorities/prioritiesScreen.ts improvement/improvementTab.ts improvement/vdt/valuesTab.ts controls/LeanHub/editor.ts
preconditions: a person B, or a second browser, who can change the same priorities, initiatives and value drivers
steps:
1. Open Priorities and scroll down. As B change the words of a priority you can see. Press the Priorities tab.
2. Go to Improvement and back to Priorities with nothing changed.
3. As B change an initiative's name. Press Improvement. As B delete or archive a priority. Press Priorities.
4. Open Value drivers. As B rename a driver. Press Value drivers.
5. In Improvement type two letters in the search and leave the cursor there. As B rename an initiative that matches. Go to another window for half a minute, come back, and wait five seconds. Then press outside the box and wait five seconds.
6. Open a priority's popup. As B change another priority. Go to another window for half a minute and come back. Read the popup, then close it and wait five seconds.
expected: step 1 the new words show within a few seconds, with no spinner, and the page stays where you scrolled it; step 2 nothing moves; step 3 the new name, and the priority is gone; step 4 the new name; step 5 your letters stay, and the new name shows only after you leave the box; step 6 the popup is not disturbed, and the change shows after it is closed

### UAT-PRI-079 — The filters on a phone are one line
persona: viewer
modules: priorities/prioritiesScreen.ts phoneFold.ts
preconditions: a phone (or a window under 600 px wide); a site with a department and more than one strategic pillar
steps:
1. Open Priorities and read the line under the title.
2. Press the line. Choose a department, then "Completed priorities".
3. Press the line again.
4. Go to another tab and come back.
expected: step 1 one line names the place, the year, the status and the pillar, for example "Weipa · 2026 · Active · All pillars", and the priorities start higher on the page; step 2 the selects open under the line, stay open after each choice, and the line changes with them; step 3 the selects fold away and what you chose still applies; step 4 the selects are folded
