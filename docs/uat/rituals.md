# Rituals & boards

Personas: participant (anyone on a board), owner (a board or card owner), siteadmin, superadmin. The site needs a board with a metrics card at each cadence.

## Journey 1 — Metric cards

### UAT-RIT-001 — The trend's time axis
persona: owner
modules: cardRegistry.ts controls/KpiTrendCard/editor.ts shared/schema/buckets.ts
preconditions: a monthly metric with two readings (this month and last); a weekly metric with readings over three months; a daily metric with a missed day
steps:
1. Open the board; read the monthly card's chart.
2. Read the weekly card's chart.
3. Read the daily card's chart.
expected: the monthly chart spans twelve months ending at the current month, each month ticked and named, the two readings sitting at their months at the right; the weekly chart shows its full three months (more than the 13-week floor) with thinned labels; the daily chart shows four weeks with the missed day as a gap in the line; plan, forecast and limit labels keep their place at the right edge

### UAT-RIT-002 — Cadence across sites by process
persona: owner
modules: controls/LeanHub/editor.ts shared/ui/processPicker.ts shared/schema/process.ts
preconditions: two sites whose process trees link a node each to the same central process; a ritual on each site naming its site's node
steps:
1. Hub → Cadence (or the Rituals directory) → scope "Organisation" with no site: read the Process filter — a type, then the central cascade; pick the central process.
2. Pick a site in the organisation cascade: read the Process filter again.
expected: at company scope the central pick shows both rituals (each matches through its site node's link) and the pick is remembered with the scope; with a site chosen the Process filter cascades through that site's own tree and a leftover central pick is cleared; a site with no tree shows no Process filter

### UAT-RIT-003 — Tiles fill their slot at a readable size
persona: owner
modules: controls/BoardGrid/editor.ts controls/BoardGrid/types.ts shared/ui/tier.ts shared/ui/baseCss.ts cardHost.ts style.css
preconditions: a ritual board with several live tiles (an agenda, an action board, a status tile); a laptop (about 1366 px) and, if available, a wall screen
steps:
1. Open the board on the laptop with the details pane closed, then open the pane; read the tiles.
2. Set the board to five or six columns. Read it with the pane closed, then with the pane open. Then make the window as narrow as a phone.
3. Open a card from the board (the focused view) on the laptop and on the widest screen available.
4. Back on the widest screen, read the hub (the tabs) and open the template wizard.
expected: tiles fill their slot with no empty band beside or below the card and the text stays readable at three or four columns — a wide slot shows a wide card, a tall slot a tall one; a tile shows no scrollbar; step 2 the board keeps its five or six columns with the pane closed AND open, the cards drawn smaller (small text may be too small to read; pressing a card opens it full size), and becomes one card a row only when the board is as narrow as a phone; the focused card is centred and no wider than about 1600 px on a big monitor and full width on the laptop — its title line and tabs centre with it, the tabs sitting on the card's title bar from its left edge (never hanging off to the left) — while the hub, the wizards and the card studio always fill the window's width; the action rows inside a narrow tile read as two lines

### UAT-RIT-004 — Tables fit their card
persona: owner
modules: controls/CaptureCard/styles.ts controls/CaptureRollup/editor.ts controls/CanvasRollup/editor.ts controls/Raci/styles.ts controls/SkillsMatrix/styles.ts
preconditions: a capture card with five text columns and twenty rows; a capture rollup over two boards; a RACI with six roles and ten deliverables; a skills matrix with eight people
steps:
1. Open each as a tile on a board, then focused; scroll the focused view down and, where it overflows, sideways.
expected: a capture table never scrolls sideways in a tile or the focused view at laptop width — the columns share the width and long cells wrap; scrolling down keeps the column heads in view and scrolling sideways (a rollup with many fields) keeps the Source / charter column in view; the RACI keeps its role heads and deliverable labels in view the same way, the skills matrix its people heads and skill labels

### UAT-RIT-005 — Diagrams keep fitting until you take over
persona: owner
modules: shared/ui/panzoom.ts controls/FiveWhys/editor.ts controls/FaultTree/editor.ts controls/ProcessMap/editor.ts
preconditions: a five-whys card with a five-step chain, a fault tree, a process map; a window you can resize
steps:
1. Open each focused; resize the window narrower and wider; open the details pane and close it.
2. Pan the diagram a little, then resize again; press ⤢ Fit to view.
expected: before you touch it, the diagram refits to every size change — a small five-whys chain grows past 1:1 to fill a wide window (up to 1.5×), a big one shrinks to fit; after a pan or a zoom the view stays where you put it through further resizes; Fit to view hands the fitting back; as a tile the diagram never enlarges past 1:1

### UAT-RIT-006 — Content cards follow their host
persona: owner
modules: controls/AgendaCard/styles.ts controls/ActionBoard/editor.ts controls/ActionBoard/styles.ts controls/CanvasCard/editor.ts controls/CanvasCard/styles.ts controls/CaptureCard/editor.ts controls/CaptureCard/styles.ts controls/CaptureRollup/styles.ts controls/LinksCard/editor.ts controls/LinksCard/styles.ts controls/EmbedCard/styles.ts controls/StatusTile/styles.ts
preconditions: a ritual board with an agenda, an action board set to Gantt, a status tile, a capture card with two rows and a links card with nine links in two groups; an initiative board with its charter; a laptop (about 1366 px) and the widest screen available
steps:
1. On the laptop with the details pane open, read the board's tiles; then open each card focused.
2. Widen the card (close the pane, or the big screen); narrow it (the pane open, or a split).
3. Links: as a tile, count the links shown and read "+n more"; focused on the wide screen, read the layout.
expected: the agenda tile clips without a scrollbar and, when narrow, puts who · minutes under each title in one row; the action board's kanban columns share the width with no sideways scrollbar, every kanban card keeps its who · due line inside its own edge (the line wraps; nothing spills onto the column) and, as a tile, an action awaiting endorsement shows the ◐ mark alone, and a Gantt asked for in a card under about 760 px shows the list with "The Gantt opens when the card is wider"; the charter TILE shows the whole canvas scaled to fit (never cut at row five) and the focused charter's rows grow to fill a tall window; a two-row capture card's big text never wraps a word a line (it is capped by the column width); the status tile's state word and reason grow and shrink with the box and a long reason stops at three lines; the links tile shows exactly six LINKS (group headings do not count) and "+3 more"; on the wide screen the links lay out in columns; an embed card's commentary pane sits under the frame when the card is narrow

### UAT-RIT-007 — Matrices and grids follow their host
persona: owner
modules: controls/RiskMatrix/editor.ts controls/RiskMatrix/styles.ts controls/Raci/editor.ts controls/Raci/styles.ts controls/SkillsMatrix/editor.ts controls/SkillsMatrix/styles.ts controls/ConditionsCard/editor.ts controls/ConditionsCard/styles.ts controls/SqdpcCard/editor.ts controls/SqdpcCard/styles.ts controls/HeatmapCard/styles.ts
preconditions: a board with a risk matrix (six risks), a RACI (six roles, eight deliverables), a skills matrix (four people), a conditions card, an SQDPC card with all five letters and a heatmap with a list; a laptop and, if available, a phone
steps:
1. Read each as a tile on the laptop with the details pane open, then focused; widen and narrow the card.
2. On the phone (or a pane under 480 px) read the risk matrix, the RACI and the heatmap.
expected: the risk matrix's cells grow square with the card and the register drops under the matrix when the two do not fit side by side; in a narrow tile the register is hidden and the matrix fits without sideways scroll; the RACI's label column gives way before the cells, a read-only RACI has no Actions column, and under 480 px each deliverable's name sits on its own row above its cells with the roles as initials (hover for the name); the skills matrix's columns stop growing at 96 px and a tile hides its Actions row; the conditions card's label column narrows with the card (down to 90 px) with the legend aligned under it and the name text shrinking to fit; the SQDPC letters wrap into two or three rows in a narrow box with the tile size chosen for that wrap, and digits vanish under 18 px; the heatmap's list sits under the image on a narrow host and is hidden in a narrow tile

### UAT-RIT-008 — Charts draw at the size they are shown
persona: owner
modules: controls/KpiTrendCard/editor.ts controls/KpiTrendCard/styles.ts controls/ParetoCard/editor.ts controls/ParetoCard/styles.ts
preconditions: a KPI trend card with readings and a Pareto with twelve categories; a laptop, the widest screen available and, if possible, a phone
steps:
1. Read both as tiles, then focused; widen and narrow the card.
expected: the trend chart fills its box with no blank band above or below, and its tick and value text reads the same size (about 10–12 px) in a tile, on the laptop and on the big screen — never giant on a 27" monitor, never specks on a phone; the Pareto likewise, and when the card is narrow the tail of small categories folds into one greyed "Other (n)" bar that cannot be tapped while the vital few keep their names; widening the card unfolds them

## Journey 2 — The Action card's views

### UAT-RIT-009 — Recently completed and Show all completed, edit from the Gantt, Gantt lanes follow the kanban columns
persona: participant
modules: controls/ActionBoard/editor.ts improvement/gantt.ts cardRegistry.ts
preconditions: a board whose Action card has an action completed today, two completed more than a week ago (or before this release) and some open ones; a second Action card configured with custom kanban columns (grouped by issue, e.g. Safety · Quality · Delivery) with actions in at least two columns
steps:
1. Open the first card. On the List view read the "Show all completed" switch and find ＋ Add action; switch to Kanban, then Gantt, reading both each time. In the card's settings set "Show completed for (days)" to 0, look, then clear it again.
2. Switch it on, then off again; look at the Kanban's Done column while it is off.
3. Mark every action complete, then look at the card.
4. On the Gantt, click an action's name; change its description; save. Then drag a bar.
5. Open the second card on the Gantt.
expected: step 1 the switch reads "Show all completed" on all three views and is OFF, with the count of OLDER completed actions in brackets; the action completed today shows on every view without it — struck through on the list, in Done, a grey bar on the Gantt — and stays for 7 days; the older ones show on none; with the setting at 0 no completed action shows until the switch is on, and with it cleared the week is back; ＋ Add action sits at the right-hand end of the same row on every view, in sight without scrolling however long the list, and nothing sits under the list any more; step 2 on, every completed action shows on the list, in Done and as grey bars; off again, the Done column keeps the recent one and reads "n older completed hidden" under it, and clicking that line switches all completed on; step 3 the card reads "All n actions are complete" with the switch and ＋ Add action on the row above it, not the empty-card prompt; step 4 the action's dialog opens from its name and the saved change shows; the bar still drags its dates; step 5 the Gantt shows a lane per kanban column in the kanban's order with a count, each folding to one summary bar on click, and the list view inside the Gantt groups the same way

### UAT-RIT-010 — Rating definitions on the HSE cross
persona: owner
modules: controls/SqdpcCard/editor.ts controls/SqdpcCard/types.ts controls/SqdpcCard/styles.ts controls/CardSettings/registry.ts
preconditions: a board with an SQDPC card whose dimensions include "+" (the safety cross) and three status codes
steps:
1. Open the card's settings; read the Dimensions help; in Status codes, write a sentence-long Definition for two of the codes (e.g. "A recordable injury or lost-time event") in the full-width line under each row; save.
2. Open the board and the focused card; read the legend.
3. Clear both definitions; save; read the legend again.
expected: step 1 the Dimensions help names S, Q, D, P, C and + as the shapes that draw, and the Definition line is wide enough to read the whole sentence; step 2 the legend is a rail down the LEFT of the letters — each rating's swatch, label and count on one line with its definition under it, the undefined rating alone, the tap hint at the foot — and the cross keeps its height (narrower, not shorter); step 3 with no definitions the legend is the single line under the letters it was before

### UAT-RIT-011 — A ritual every N weeks
persona: owner
modules: controls/MeetingWizard/editor.ts controls/MeetingWizard/types.ts shared/schema/recurrence.ts controls/CardSettings/registry.ts
preconditions: rights to create a ritual at a site
steps:
1. Create a ritual: in Cadence pick "Every … weeks", enter 4, pick Tuesday and a first occurrence on a Tuesday; finish the wizard.
2. Read the review step, then the Rituals list and the hub's calendar for the next three months.
3. Edit the ritual in the wizard: set the weeks to 2; save; read the cadence again.
expected: the review and the Rituals list read "Every 4 weeks"; the calendar shows the ritual on the first occurrence and then every fourth Tuesday after it (never the weeks between); setting 2 turns the cadence back to Fortnightly with every second Tuesday; existing fortnightly rituals are unchanged

### UAT-RIT-012 — The Gantt's window: longer ranges, moving along, one row with Add action
persona: participant
modules: controls/ActionBoard/editor.ts controls/ActionBoard/styles.ts improvement/gantt.ts improvement/ganttWindow.ts cardRegistry.ts controls/CardSettings/registry.ts
preconditions: a board whose Action card is wide (a full-width card on a desktop) and holds open actions with start and due dates spread over several months, one of them due more than six months out
steps:
1. Open the card on the Gantt view. Read the row that holds List | Kanban | Gantt.
2. Click 26w, then 52w; read the header and the dates under the chart.
3. On 13w click › twice, then ‹ once; read the dates under the chart, then click Today.
4. Click All.
5. On 52w click › once, then click an action's name, change its description and save.
6. Narrow the window slowly, a little at a time, until the card is about half its width; then widen it again.
expected: step 1 the range buttons (‹ 2w 4w 8w 13w 26w 52w All ›) and the ⋮ sit on the same row as ＋ Add action, to its left, with no row of their own under it; step 2 each shows that many weeks around the meeting's week (today when the board has no meeting), the header names months with the year on the first and on each January, the whole window is in view without scrolling sideways, and the dates under the chart carry the year once the window leaves this one; step 3 each arrow moves the window six weeks (its tooltip says so), a Today button appears once the window has left today and brings it back; step 4 every dated action is in view at once from the earliest start to the latest due date with today inside, the chart fills the card's width, and the arrows are greyed; step 5 after the save the Gantt is still on 52w at the place it was moved to, not back on 4w; step 6 at the width where one row no longer holds everything, the range buttons and their ⋮ drop TOGETHER to the row below, right-aligned, and ＋ Add action keeps the top right; at no width on the way does the ⋮ sit under the range buttons, or ＋ Add action fall to a row of its own under them, or the controls on the row stand at different heights; widening brings the one row back

### UAT-RIT-013 — The action card by person
persona: participant
modules: controls/ActionBoard/editor.ts controls/ActionBoard/personGroup.ts controls/ActionBoard/styles.ts controls/CardSettings/registry.ts cardRegistry.ts improvement/gantt.ts
preconditions: a board whose Action card holds open actions held by three or more people, one action with nobody on it, and one action SHARED by two people with one part done; you may edit actions
steps:
1. Open the card on the Kanban view. Beside List | Kanban | Gantt choose "By person" in the small select.
2. Read the columns, their counts, the shared action and the unassigned one.
3. Drag a one-person action from its column to another person's. Then drag the unassigned action onto a person, and an action onto Unassigned.
4. Drag the shared action to a third person's column.
5. Press ＋ at the top of a person's column and raise an action without touching Who.
6. Switch to Gantt; then back to Kanban and choose "By status". Leave the card and open it again in the same session.
7. [Owner] In the card's settings set Kanban grouping to "By person"; open the card as someone who has not chosen a grouping.
expected: step 1 the select reads By status / By PDCA state / By issue / By person and changes only your own view; step 2 one column per person holding an action, by name, then "Unassigned"; the shared action stands in BOTH its people's columns reading "with 1 other", and "✓ part done" under the person whose part is done; a column's count is that person's actions; step 3 the dragged action is theirs afterwards (its Who shows the new person) and the counts follow; dropping on Unassigned leaves nobody on it; step 4 the shared action stays where it was and the card says it is shared and that who is on it changes in the action itself; step 5 the new action is raised for that column's person; step 6 the Gantt's rows are grouped under the same people (a shared action under each of them); "By status" returns the status columns and the Gantt to one flat list; the grouping you chose is remembered for the session; step 7 the card opens by person for them; the tile shows the same grouping with no select

### UAT-RIT-014 — A person column in a capture card
persona: owner
modules: controls/CaptureCard/types.ts controls/CaptureCard/fields.ts controls/CaptureCard/editor.ts controls/CardSettings/captureColumns.ts controls/CaptureRollup/editor.ts controls/CanvasCard/editor.ts shared/ui/personTypeAhead.ts cardRegistry.ts
preconditions: a board you own with a Capture card (for example "Celebrate success") and a roll-up card that reads it; the board has participants
steps:
1. Card settings → Columns: add a column "Who", type "Person", tick "Several people"; add "Noticed by", type "Person", unticked. Save.
2. In the meeting, add a row: under Who type part of a participant's name, pick with ↓ and Enter; add a second person; under Noticed by pick one person, then pick another.
3. Save; read the row, sort by the Who column, and reopen the row.
4. Remove one person with their ✕; Save. Read the roll-up card and open the row from it.
5. Read the card's tile on the board, and the same card on a phone.
expected: step 1 "Person" is among the column types and "Several people" shows only for it; step 2 the search is the standing type-ahead (one list under the box, Enter picks without saving the dialog); people already chosen are not offered again; Who gathers chips, Noticed by keeps only the last pick; step 3 the cells show the names as chips, the column sorts by name, and the dialog reopens with the same people; step 4 the removal holds; the roll-up shows the same chips and its edit dialog offers the same search; step 5 the tile and the phone show the names; nobody is notified by being named

### UAT-RIT-015 — An entry dialog marks what it needs and holds its button
persona: participant
modules: shared/ui/actionUi.ts shared/ui/dialog.ts shared/ui/dom.ts controls/RiskMatrix/editor.ts controls/HeatmapCard/editor.ts controls/FiveWhys/editor.ts controls/FaultTree/editor.ts
preconditions: a board with a Risk matrix card and a 5 Whys card (Heatmap and Fault tree behave the same), with people on the meeting
steps:
1. On the Risk matrix press "＋ Add risk". Read the labels and the Add button; hover it.
2. Type a hazard. Read the Add button.
3. Press "＋ Add action" in the dialog. Read the Who and Due labels. Type an action. Read the labels and the Add button; hover it.
4. Clear the Action box. Read the labels and the button.
5. Type the action again, tick a person, set a due date, and Add. Open the risk again.
6. On the 5 Whys add a cause: read the Cause label and the Add button before typing. Edit an existing cause, clear its text and read Save.
expected: step 1 Hazard and Risk each carry a small red asterisk; Add is disabled with the tooltip "Still needed: Hazard or Risk" — pressing it does nothing and nothing turns red; step 2 Add enables (either field will do); step 3 before any action is typed Who and Due carry NO asterisk; once the Action box has words both gain one and Add is disabled with "Still needed: Who, Due"; step 4 the asterisks go and Add enables — no action is being raised; step 5 the risk is added with its action listed under Treatments; there is no "Required before Add" line anywhere; step 6 Cause carries the asterisk and Add waits for it; Save on an existing cause waits the same way


### UAT-RIT-016 — A ritual shared with your site: seen in Settings, changed by the site that runs it
persona: siteadmin
modules: screens/ritualScope.ts screens/settings.ts screens/wizard.ts
preconditions: two sites; a ritual whose primary organisation is at the FIRST site and which is also shown in an organisation at the SECOND; a ritual at the first site that is not shared; a site admin of each site; neither admin owns the shared ritual
steps:
1. As the second site's admin: Settings → Rituals. Read the heading's note and the list.
2. On the shared ritual's card read the lines and the buttons; press Open.
3. Still as the second site's admin: put the shared ritual's edit address in the address bar (#/wizard/<its board id>).
4. As the first site's admin: Settings → Rituals; read the same ritual's card.
5. As a super admin: read the same card.
expected: step 1 the note reads "Rituals at <site>, and those from other sites that are also shown there."; the shared ritual is listed, the first site's unshared ritual is not; step 2 the card carries "Also at your site, from <first site>" and offers Open and Copy link only — no Edit meeting, Replicate or Archive; Open opens the board; step 3 the wizard does not open: "This meeting is run from <first site>. Its admins or its owner can edit it."; step 4 and 5 the card has no "Also at your site" line and offers Edit meeting, Replicate and Archive as before. The ritual's owner keeps Edit meeting wherever they sit

### UAT-RIT-017 — A card left straight after an edit keeps the picture of that edit
persona: participant
modules: saver.ts screens/cardEditor.ts
preconditions: a meeting board with a 5 Whys, a Fishbone and an Action card, an open meeting on it, and the board's Live switch available
steps:
1. Open the 5 Whys card. Type a new cause and, without pausing, leave the card (the back arrow) within half a second of the last keystroke.
2. On the board press the Live button to show stored snapshots. Read the 5 Whys tile.
3. Do the same on the Fishbone (add a cause, leave at once) and the Action card (add an action, leave at once). Read both tiles in the stored view.
4. Close the meeting. Open it again from the schedule and read the three tiles.
expected: step 2 the stored tile shows the cause just typed — it is not one edit behind; step 3 the same for the Fishbone and the Action card; step 4 the closed meeting's pictures show every last edit. (Before this, a card left inside the half second was saved with the picture of the edit before.) A live board was never affected: it draws each tile fresh

## Journey 3 — Search pickers (backlog programme tranche 5)

### UAT-RIT-018 — The meeting wizard's Owner and Participants search as you type
persona: siteadmin
modules: controls/MeetingWizard/editor.ts shared/ui/typeAhead.ts
preconditions: a roster of ten or more; someone in the directory who is not on the roster
steps:
1. Start a new meeting. In Owner type two letters of a roster name, then three letters of the directory person's name.
2. Pick the directory person. Go to Participants.
3. In "Add a person" type a roster name, press Enter on the lit match, then type the directory person's name and pick them.
4. Add someone by name in "Add by name".
expected: step 1 roster matches show at once under the box; the directory person follows under "In the directory" marked "new to the app"; step 2 they are the owner; step 3 there is ONE box and no Search button; each pick joins Participants and the cursor stays in the box; nobody is listed until a letter is typed; someone already a participant is not offered; step 4 unchanged

### UAT-RIT-019 — The hub's person box and an agenda item's "Search everyone" are type-aheads
persona: participant
modules: controls/LeanHub/editor.ts controls/AgendaCard/editor.ts shared/ui/typeAhead.ts
preconditions: the hub's Cadence or Actions tab with the person scope; a board whose roster is wider than its own people
steps:
1. In the hub's person box clear the name and type two letters. Pick with ↓ and Enter.
2. Clear the box and press Enter. Then type a name nobody has and click away.
3. Edit an agenda item. In "Search everyone…" type a name and pick it.
expected: step 1 the list floats under the box, the pick scopes the tab to that person; step 2 an empty box is everyone; a name nobody has snaps back to the current person; "Me" works as before; step 3 the person is added as a ticked chip and the list closes

## Journey 4 — Cards on a phone, and the capture card's add row (backlog programme tranche 6)

### UAT-RIT-020 — SQDPC and the risk matrix fit a phone's board list
persona: participant
modules: controls/SqdpcCard/editor.ts controls/RiskMatrix/editor.ts controls/RiskMatrix/styles.ts controls/RiskMatrix/types.ts controls/HeatmapCard/styles.ts controls/EmbedCard/styles.ts
preconditions: a board with an SQDPC card of five letters, a risk matrix with two risks rated into the same square (one with a residual rating), a heatmap with a list and an embed with commentary; a phone, or a pane under 480 px
steps:
1. Open the board on the phone. Read the SQDPC tile.
2. Read the risk matrix tile, then open it.
3. Read the heatmap and embed tiles.
4. On a laptop, read the square that holds two risks. Rate five risks into one square.
expected: step 1 all five letters show whole, small, with the legend under them and nothing drawn over anything; step 2 the tile shows the matrix with its consequence labels and axis title and NO register; opened, the register sits under the matrix; step 3 the heatmap's list and the embed's commentary are hidden in the tile; step 4 two markers sit side by side inside the square, up to four sit two by two, and five show three and "+2" whose tooltip names the rest

### UAT-RIT-021 — Fishbone reads as a list on a phone
persona: owner
modules: controls/Fishbone/editor.ts controls/Fishbone/styles.ts
preconditions: a board with a fishbone of six bones and about ten causes, some with votes and one Confirmed; a phone, or a pane under 480 px; a laptop
steps:
1. On the phone read the fishbone tile, then open the card.
2. Tap a cause. Change its status and save. Tap "＋ Add cause" under a bone and add one. Tap the problem.
3. Open the same card on the laptop.
expected: step 1 the tile and the card show the problem in a box, then each bone as a heading with its count and its causes under it, each with its status colour and its votes; no diagram; the text is ordinary reading size; step 2 the same dialogs as the diagram open; the list shows the change; step 3 the laptop shows the diagram, with the cause added on the phone on its bone

### UAT-RIT-022 — A capture card's row is added in the table
persona: participant
modules: controls/CaptureCard/editor.ts controls/CaptureCard/addRow.ts controls/CaptureCard/styles.ts
preconditions: a capture card with free rows and a text, a number, a date, a yes/no, a list (one with several values, one that depends on another) and a person column; a capture card with fixed row headers; an empty capture card
steps:
1. Open the card. Type in the first cell of the blank row at the foot. Press Tab across the cells, filling each. In the person cell type two letters and press Enter on the lit name.
2. Press Enter. Type the next row straight away and press Enter again.
3. Type something in the blank row and press Escape. Then press Enter on the empty row.
4. Pick a value in the list that others depend on; open the dependent list. In the several-values list pick two.
5. Click an existing row.
6. Open the card with fixed row headers, the empty card, and the board's tile of the first card. Download the card as a PNG.
expected: step 1 there is no "＋ Add row" button; each cell is an editor of its column's kind; Enter in the person cell picks the name and does NOT add the row; step 2 the row joins the table and the cursor is in the first cell of a fresh blank row, which stays in view when the table scrolls; step 3 Escape empties the row; Enter on an empty row adds nothing; step 4 the dependent list offers only its parent's options; each pick of the several-values list becomes a chip; step 5 the row dialog opens, as before, with Delete; step 6 the fixed-header card has no blank row; the empty card shows its prompt and a click on it opens the blank row; the tile and the PNG show no blank row

### UAT-RIT-023 — A KPI card on its own as good / bad or a status picklist
persona: owner
modules: controls/KpiTrendCard/tracking.ts controls/CardSettings/registry.ts controls/CardSettings/fields.ts cardRegistry.ts improvement/vdt/gridDialog.ts
preconditions: a ritual board with two KPI trend cards that are NOT linked to a value driver, one of them with number readings already; a third KPI card linked to a good / bad value driver
steps:
1. Open the first card's settings. Set Tracking to "Good / bad". Save. Open the card and press "Update values…".
2. Click three periods to set Good, Bad, Good. Press Done.
3. Open the second card's settings (the one with numbers). Set Tracking to "Status picklist". Under Picklist options add Running (On track), Reduced (At risk), Down (Issue). Save.
4. Read the card. Press "Update values…" and pick a state for this period. Press Done.
5. Set the second card's Tracking back to "Value against target".
6. Read the linked card.
expected: step 1 the grid has one row, "Good / bad", and no Plan or limit rows; its note names no unit or target; step 2 the card draws two bands, Good and Bad, with a line through the three readings in the site's colours; step 3 the Means column is a drop-down of On track, At risk, Issue; step 4 the card shows three bands in the order entered and NONE of the old numbers; the picked state is drawn on its period; a picklist left with no options offers On track, At risk, Off track; step 5 the number readings are back, the chart as it was, and the states are not drawn; step 6 the linked card still takes its tracking from the driver, whatever its own Tracking setting says

## Journey 5 — The safety cross and its settings (issue review 2026-12-08)

### UAT-RIT-024 — A safety cross paints the site's master colours
persona: siteadmin
modules: controls/SqdpcCard/types.ts controls/SqdpcCard/editor.ts cardRegistry.ts shared/palette.ts controls/CardSettings/fields.ts
preconditions: a ritual board with two SQDPC cards: one whose status codes were never set, and one to change; in Settings → Master colours the site has Flagged, and a custom colour "Teal" made for this test
steps:
1. Open the second card's settings, Card specific. Add a third status code "watch" and pick the colour Flagged. Add a fourth, "hold", and pick Teal. Save. Rate one day with each code.
2. In Settings → Master colours change Flagged to another colour. Change Good to another colour. Reopen the board.
3. In Settings → Master colours remove Teal. Reopen the board, then open the second card's settings.
4. Read the first card, the one with no codes set.
expected: step 1 the "watch" day paints the site's Flagged colour and the "hold" day paints Teal, though they are third and fourth in the list (before, they painted yellow and blue by position); step 2 the "watch" day has followed Flagged's new colour; step 3 the "hold" day is grey, and in settings its colour reads "Colour removed" with a grey swatch until another is picked; step 4 its Good days paint the site's NEW Good colour and its Issue days the site's Issue colour

### UAT-RIT-025 — The safety cross's settings: pick chips, real rows, a full-width definition
persona: owner
modules: controls/CardSettings/fields.ts controls/CardSettings/registry.ts controls/CardSettings/styles.ts controls/SqdpcCard/editor.ts controls/SqdpcCard/styles.ts
preconditions: a ritual board with an SQDPC card whose Dimensions and Status codes were never set
steps:
1. Open the card's settings, Card specific. Read Dimensions and Status codes.
2. Under Dimensions press "+ safety cross". Remove Q. Type e in the small box and press Enter.
3. Remove dimensions until one is left.
4. In the Good row type a definition of two sentences. Press "Add row" and read the new row. Remove rows until one is left.
5. Save, and read the card.
6. Give each status code a definition of two or three sentences. Save. Read the card in the board overview, then open it.
expected: step 1 Dimensions shows S, Q, D, P and C as chosen chips with "+ safety cross" offered under them, and no grey hint text; Status codes lists Good and Issue as rows, with the colours Good and Issue selected; step 2 the cross is added last, Q moves to the offered chips, and E is added as a capital; step 3 the last dimension has no remove control; step 4 the definition box spans the row and shows three lines; the new row's Code and Icon are empty with no grey example in them, Label's hint reads "Same as code", and the colour list shows its longest name whole; the last row has no remove control; step 5 the panels draw in the order of the chips; step 6 in the board overview the cross fills its tile, with the legend as one line under it (colour, label and count) and no definitions; opened, the definitions show beside the cross

## Journey 6 — A KPI card's picklist options (issue review 2026-12-08)

### UAT-RIT-026 — A standalone KPI card's options: what each counts as
persona: owner
modules: controls/CardSettings/registry.ts controls/CardSettings/fields.ts controls/KpiTrendCard/tracking.ts
preconditions: a ritual board you own with a KPI card that stands alone (not linked to a value driver), set to Status picklist with no options changed; a second KPI card whose picklist options were saved before this release
steps:
1. Open the first card's settings → Card specific. Read the picklist options.
2. Press ＋ Add row and name the option "Paused". Do not choose what it counts as. Close settings and open the card's values.
3. Go back to settings, choose At risk for "Paused", and open the card's values again.
4. Open the second card's settings and its values.
5. In either card's settings, read the Cadence list.
expected: step 1 the column is headed "Counts as"; four options show as real rows: On track, At risk, Off track and Complete, with Complete counting as On track; there is no "Ends the metric" column; step 2 the new row's "Counts as" reads "Choose" with a red outline; "Paused" is NOT offered when a reading is entered; step 3 "Paused" is now offered and paints amber; step 4 its options and readings are exactly as they were; step 5 Quarterly is offered between Monthly and Annually

## Journey 7 — The Initiatives Gantt card (issue review 2026-12-08)

### UAT-RIT-027 — The Initiatives Gantt card follows the priorities
persona: owner
modules: improvement/ganttCard.ts improvement/ganttPriorities.ts improvement/gantt.ts controls/CardSettings/registry.ts
preconditions: a department's ritual board with the card on it, its settings never changed; the department has three priorities on its matrix this year; four active initiatives in the department: two under the first priority, one linked to the first AND the second with the second as its primary, one under no priority; a board that had the card before this release under the title "Actions Gantt"
steps:
1. Read the card as it stands. Open the card chooser and find it by name.
2. In the card's settings set "Group by" to Priority. Read the card.
3. Fold one priority's heading and open it again.
4. Set "Initiatives" to "Only those under a priority". Read the card.
5. Read the title of the card on the older board.
expected: step 1 the card draws exactly as before this release: a band for each initiative that has an open action, its actions under it; in the chooser it is named "Initiatives Gantt"; step 2 a heading row for each priority that has an initiative, in the matrix's order, each with its count; the initiative linked to two priorities shows ONCE, under its primary; the initiative under no priority comes last, under "Not under a priority"; the third priority, with none, has no heading; step 3 the heading folds its initiatives away and brings them back; step 4 the last heading and its initiative are gone; step 5 it still reads "Actions Gantt", the title its board gave it

### UAT-RIT-028 — One bar per initiative
persona: owner
modules: improvement/ganttCard.ts improvement/ganttPriorities.ts improvement/gantt.ts
preconditions: the board of UAT-RIT-027; one of its initiatives has no open action; one has no stage target dates; one is in its second stage
steps:
1. In the card's settings set "Rows" to "One bar per initiative". Read the card.
2. Hover a segment of a bar. Read the bar of the initiative in its second stage.
3. Open an initiative by its caret.
4. Find the initiative with no open action, and the one with no stage dates.
5. Press "All" in the range controls.
expected: step 1 each initiative is ONE bar, from the day it was made to its last stage target, split into its stages in their PDCA colours, with a stage's name where the segment is wide enough; step 2 the hover gives the stage and its two dates; the stage the initiative is in is outlined; step 3 its actions open as rows under its bar; step 4 the first is on the card with its bar and no caret, because it has nothing to open; the second has a row reading "No stage dates" where its bar would be, and its actions still open; step 5 the window stretches to hold every bar from its first day to its last target

### UAT-RIT-029 — A card's picture downloads, and a closed meeting shows its pictures
persona: owner
modules: shared/export/png.ts shared/export/styleText.ts controls/BoardGrid/types.ts main.ts
preconditions: a ritual board with at least three card types on it, one of them an Action card; a meeting on that board closed between 1 November 2026 and the release that carries this fix, whose cards were edited in that meeting
steps:
1. Open a card in an open meeting. ⋮ → Download SVG. Open the file in a browser.
2. ⋮ → Download PNG. Open the picture.
3. Repeat steps 1 and 2 on two other card types.
4. Go to the closed meeting and read its tiles.
5. Press Add card and read the thumbnails of the cards already on the board.
expected: step 1 the file opens as the card's picture; it is not an error page (from v0.85.0 to v0.104.0 it read "Qualified name is invalid"); step 2 a PNG downloads and shows the card (in those versions nothing happened); step 3 the same for each; step 4 every tile is the card's stored picture, none is a card type's name such as "RaciCard"; step 5 each thumbnail is a picture, none is blank. If a picture ever cannot be made, a message says "The picture could not be made" and nothing downloads

### UAT-RIT-030 — A person's team decides which occurrences are theirs
persona: owner
modules: shared/schema/teamRosters.ts shared/schema/meeting.ts store/boards.ts store/people.ts store/config.ts controls/MeetingWizard/editor.ts controls/LeanHub/types.ts controls/MeetingScheduler/editor.ts screens/board.ts screens/rosterGrid.ts
preconditions: your site has a roster pattern with a team on each of two places; you own a shiftly meeting that follows that pattern, with three participants: one in the first team, one in a team with no roster, and yourself; you belong to the first team
steps:
1. Open the meeting's settings and go to Participants. Read each person's row, and the line under the box.
2. Save the meeting, and open its board. Read the people listed in the scheduler's panel.
3. Open My day as the participant in the first team (or "View as" them), and read the meeting's occurrences across a full turn of the roster.
4. Do the same as the participant whose team has no roster.
5. Back in the meeting's settings, tick "Every occurrence" for the first-team participant and save. Read their My day again.
6. In Settings → Users move that person to the team on the second place. Untick "Every occurrence" in the meeting and save. Read their My day.
7. On the meeting's board, as yourself, read the scheduler's "my shifts" filter.
8. Settings → Site cadence. Read the foot of the pattern list.
expected: step 1 no row has a crew select; a person whose team is on this roster shows the team's place beside their name; every row has one tick, "Every occurrence", unticked; the line reads "People attend when their team is on shift. Tick anyone who comes to every occurrence."; step 2 the scheduler shows each person's place as a coloured badge, the same places as the wizard; step 3 they see only the occurrences when the first place is on shift; step 4 they see every occurrence; step 5 they see every occurrence, and no place shows beside their name in the wizard; step 6 they see only the occurrences of the second place — changed once, in Users, with nothing set in the meeting; step 7 the filter is offered and shows the occurrences of your own team's place; step 8 a meeting that still carries crews picked by hand before this build is listed under "Crews once set by hand" with who had which, and leaves the list once it has been saved

### UAT-RIT-031 — A team's own board runs on its team's shifts
persona: owner
modules: shared/schema/teamRosters.ts shared/schema/teams.ts shared/schema/recurrence.ts shared/schema/meeting.ts store/boards.ts store/mappers.ts controls/MeetingWizard/editor.ts controls/MeetingWizard/types.ts screens/wizard.ts screens/settingsOrg.ts
preconditions: your site has a roster pattern of four places; an area with a team on one of them and a team with no roster; you may create a ritual there
steps:
1. Create a ritual. On Organisation choose the site, the department and the area, and read the row that appears under Area.
2. Choose the rostered team under Team. On Cadence choose a shiftly cadence, and read "Shift roster".
3. Finish and save. Open the board and read its scheduler across a full turn of the roster.
4. Settings → Site cadence. Read the pattern's line and hover it. Move the team to another place in the grid, and save. Read the board's scheduler.
5. (Places set up, UAT-SET-048.) Settings → Organisation. Rename the team, then rename its area. Save. Open the ritual's settings and read Organisation, then the scheduler.
6. In the ritual's settings set Team back to "Whole area" and save. Read the scheduler.
7. Set Team to the team with no roster, and read "Shift roster" on Cadence.
expected: step 1 a Team select appears once an area that has teams is chosen, reading "Whole area" with the area's teams under it; changing the area clears it; step 2 "Shift roster" is not a select: it reads the pattern's name and the team's place, and says the board is the team's own and runs on the team's shifts; step 3 only the occurrences when that team's place is on shift are listed; step 4 the pattern counts the meeting; after the move the scheduler lists the occurrences of the team's NEW place, with nothing changed in the meeting; an occurrence already held stays listed whatever its place; step 5 Organisation shows the new area and the new team name, and the scheduler is unchanged — the board kept its team through both renames; step 6 the scheduler lists every place's occurrences, as a board the area's teams share; step 7 "Shift roster" is the ordinary select of the site's rosters

### UAT-RIT-032 — The teams on a meeting's roster attend
persona: owner
modules: shared/schema/teamRosters.ts shared/schema/meeting.ts store/boards.ts store/people.ts controls/MeetingWizard/editor.ts controls/MeetingWizard/types.ts controls/LeanHub/types.ts controls/MeetingScheduler/editor.ts
preconditions: an area with teams on two different roster patterns — say three on a four-place pattern and two on a day-shift pattern — each team with at least one member; you own a shiftly meeting at that area ("Whole area") that follows the four-place pattern, with one participant added by hand who is in none of those teams
steps:
1. Open the meeting's settings. On Cadence read the line under "Shift roster".
2. Pick the day-shift pattern under Shift roster and read the line again. Pick the four-place pattern back.
3. On Participants read the row above the people, and hover it. Tick it and save.
4. Open the meeting's board and read the people in the scheduler's panel.
5. Open My day as a member of one of the three teams (or "View as" them), and as a member of a day-shift team.
6. Settings → Users. Move one member to another of the three teams, and take a second member out of their team. Read the scheduler's people and the first member's My day.
7. Open the meeting's settings and read Participants. Save without changing anything, and read the scheduler's people.
8. Untick the row and save.
expected: step 1 a "Covers" line lists each place of the pattern with the team on it, and "no team" on a dashed chip for the place without one; the two day-shift teams are not on it; step 2 the line lists the day-shift pattern's places and its two teams; step 3 the row reads "Everyone in <area>'s teams on <pattern> attends"; its hover names the three teams and their places; the people under it are headed "Other participants"; step 4 every member of the three teams is listed, each with their team's place as a badge, with the person added by hand; no day-shift team member is listed; step 5 the member sees only the occurrences of their own team's place; the day-shift member does not see the meeting; step 6 the moved member is listed with the new place and sees its occurrences; the member taken out is no longer listed — nothing was changed in the meeting; step 7 Participants lists ONLY the person added by hand; after the save the scheduler lists the same people as before — nobody from a team was written into the meeting; step 8 only the person added by hand attends

### UAT-RIT-033 — A place on shift is called by its own name
persona: participant
modules: controls/MeetingScheduler/editor.ts controls/LeanHub/editor.ts screens/cardEditor.ts controls/MeetingWizard/editor.ts controls/CardSettings/registry.ts screens/settings.ts screens/people.ts
preconditions: a shiftly meeting that follows a roster whose places have names of their own (say Curtis, Quion, Keppel, Heron); you are a participant whose team is on one of them
steps:
1. Open My day and read the meeting's occurrences.
2. Open the meeting's board. Read the scheduler's filter line and its button; press the button and read both again.
3. Open an occurrence and step into a card. Read the walk's header.
4. Open the meeting's settings and read its Review page.
5. Settings → Site cadence. Press Preview on a pattern with no places, then on one with places, and read the note.
expected: step 1 each occurrence carries the place by its own name — "Curtis" — with no "Crew" in front; step 2 the line reads "Showing Curtis" with the button "Show every shift", and after the press "Showing every shift" with the button "Just Curtis"; step 3 the header ends "· Day shift · Curtis"; step 4 the roster's line is labelled "Places"; step 5 the incomplete pattern says it needs "at least one place", and the note speaks of "the first place" and "the second place"; nowhere on these screens does the word "crew" stand for a place

### UAT-RIT-034 — The Metrics card on a meeting board
persona: owner
modules: improvement/metricsCard.ts improvement/metricsSnapshot.ts improvement/cardMetricsSettings.ts improvement/metricsList.ts improvement/metricRemoval.ts improvement/templateModel.ts screens/cardStudio.ts controls/CardSettings/registry.ts
preconditions: you own a weekly or daily ritual at a site that has a value driver tree; you can edit its board; an initiative with metrics exists, to compare
steps:
1. Edit the ritual's board and add a card. Read the catalogue's Performance group, and add "Metrics".
2. In the card's setup, read the Properties pane's Common tab, then open its "Card specific" tab. Press "＋ Add metric", name it, give it a unit, a target and a weekly cadence, and add it. Add a second from "＋ From the value driver tree". Save the card and the board.
3. Open the ritual's current meeting and open the card. Press "Update values" on the first metric, enter values for the last four weeks, and close the grid.
4. Go back to the board and read the card's tile.
5. Open a PAST meeting of the same ritual (two weeks back) and open the card. Read each chart and its tile.
6. Close the current meeting, reopen the board on it, and read the tile and the opened card.
7. Edit the card's setup again. Press × on the typed metric; read the question; answer Remove; press Cancel on the setup. Open the card.
8. Edit the card's setup, remove the typed metric again, and this time Save. Open the card.
9. Open the initiative's board, open its Metrics card, and edit that card's setup.
expected: step 1 the catalogue lists "Metrics" (not "Initiative metrics"), and one card only; step 2 the Common tab holds the title, strip and prompts and NO metrics; "Card specific" holds a "Metrics" section and nothing saying the card has no settings; it is the same list editor an initiative uses, with no star and no objective box on a row; in the narrow pane each row is stacked — its name and what it measures, then lower / plan / upper across the width, then Edit… / Link… / Promote… / × — with nothing cut off; "＋ From the value driver tree" opens "Add a metric from the value driver tree", with ONE button a row, "Add" — no Drives or Leads to choose — greyed with the reason on a computed driver and reading "Added" on one already on the card; both add buttons close at eight; the card on the left redraws with each change; step 3 each metric is a chart with its name, cadence and "Update values"; the values entered show at once; the linked metric shows the driver's readings; step 4 the tile is a picture of the card: each metric's state dot, name, latest value with its unit, target and the tail of its trend; step 5 the charts END at that meeting's date — readings entered since are not on them — and the tile reads "As at" that date; step 6 the closed meeting shows the picture as it stood, and the opened card is read-only; step 7 the question names the metric and says how many readings go with it; after Cancel the metric and its readings are still there; step 8 the metric is gone from the card, and its readings with it; the linked metric's readings, which are the driver's, are untouched; step 9 the initiative's card is unchanged — its list is the initiative's — and its setup says the metrics are set in Edit details and offers no list

### UAT-RIT-035 — The Problems card: raise, change and close a problem
persona: participant
modules: problems/model.ts problems/problemCard.ts problems/problemDialog.ts store/problems.ts store/initiatives.ts improvement/initiativeModel.ts cardRegistry.ts controls/CardSettings/registry.ts
preconditions: a ritual whose board belongs to an area that has a team, and a second ritual that is that team's own; you may edit both boards; note how many initiatives the Improvement tab lists
steps:
1. Edit the area's board and add a card. Read the "Problem solving" group, and add "Problems". Do the same on the team's own board.
2. Open the team's meeting and the Problems card. Press "＋ Problem" and read the dialog. Type an issue only, and read the Raise button.
3. Choose a category, type a containment, and press Raise. Read the card.
4. Open the row. Add an update, and attach a link. Read the dialog.
5. Type a name under Who and pick the person, set a due date, press Do, and Save.
6. Open the area's meeting and its Problems card.
7. Back on the team's card, open the problem, press Closed and Save.
8. Open the Improvement tab.
expected: step 1 the catalogue lists "Problems" under Problem solving; step 2 the dialog reads "New problem" with the team's place beneath (site › department › area › team); Issue and Category carry a red asterisk; the form is two columns — Issue, Containment and Countermeasure at the left; Category and Who side by side, Raised and Due side by side, and the six PDCA states at the right; Raised reads today and takes an earlier day, never a later one; Raise is greyed until both an issue and a category are given; step 3 the dialog CLOSES; the card lists the problem — its number ("P-0001" or the site's next), category, issue and "Plan" — and its heading counts it; step 4 the dialog is titled with the problem's number; the button reads Save; Updates and Attachments sit beneath the form; the update is listed with your name and the date; step 5 the dialog closes and the row shows the person, the date and "Do"; step 6 the area's card does NOT list the team's problem (a team's problem reaches its area by a flag); step 7 the problem leaves the list, and the heading counts one fewer; step 8 the Improvement tab lists exactly as many initiatives as before — a problem is not one

### UAT-RIT-036 — The Problems card: columns, order, backlog and past problems
persona: participant
modules: problems/problemCard.ts problems/order.ts problems/pastProblems.ts problems/problemSnapshot.ts problems/model.ts store/problemOrder.ts store/problems.ts
preconditions: a ritual with a Problems card whose organisation has at least four open problems and one closed; one of the open problems has a containment, a countermeasure, an owner, a due date in the past and two updates; you are a participant, not an owner of the organisation
steps:
1. Open the ritual's current meeting and the Problems card. Read the heading and the column headings.
2. Read the row of the problem with the containment and the updates.
3. Drag a row above another. Then press ⋮ on a row and read the menu; choose "Move to the top".
4. Press ⋮ on a row and choose "Move to the backlog". Read the Backlog line, then open it.
5. Drag a backlog row onto a row of the list above. Start dragging another row and read the Backlog line; drop the row on it.
6. Open a problem in the list, press On hold and Save. Read the list and the backlog; press ⋮ on that problem. Open it, press Do and Save.
7. Open a problem, set Raised to a day last week and Save. Read its Date.
8. Leave the card and open it again. Open another ritual's Problems card for a different organisation.
9. Press "Past problems". Type part of a closed problem's issue and its owner's name. Open the problem, press Check and Save.
10. Go back to the board and read the card's tile. Close the meeting, open it again and read the tile and the card.
11. Make the window narrower a little at a time, down to a phone's width, reading the card at each step.
expected: step 1 the heading names the organisation, counts the open problems and, in red, the late ones; the columns are #, Date, Category, Issue, Containment, Countermeasure, Who, Due, Status, Updates and ⚑; step 2 containment and countermeasure show their words, cut at three lines with the whole text on hover; Due is red; Updates shows the latest line, its day and "2 updates"; step 3 the row moves, though you own nothing — anyone who can use the board reorders; the menu offers Move up, Move down, Move to the top and Move to the backlog, greyed where a move is impossible; step 4 the row leaves the list; "Backlog · 1" stands under it and opens to show the row under the SAME columns; step 5 the row comes back at the place it was dropped; while a row is carried the Backlog line is outlined and reads "Drop here to move it to the backlog"; dropped, the row joins the backlog; step 6 a problem ON HOLD stands in the backlog, after what was put there by hand; it cannot be dragged, and its ⋮ menu says "On hold — change its status to bring it back"; off hold, it is back in the list at the place it had; step 7 the Date column shows the day you set; step 8 the order and the backlog are as you left them; the other organisation's card has its own order, unchanged; step 9 the closed problems are listed newest first with the day each closed; the search narrows them and says "1 of n closed"; reopened, the problem leaves Past problems and joins the END of the card's list; step 10 the tile is a picture: the organisation, "n open", the late count, and the first problems with a PDCA disc, number, owner and due date; the closed meeting's tile is the picture taken in it; its opened card lists TODAY's problems, with no "＋ Problem", no ⋮ and nothing to drag; step 11 the table never scrolls sideways: where its columns no longer fit, each problem becomes a block — number and issue, then category, owner, due and status — with the same ⋮ menu; widened again, the table returns

### UAT-RIT-037 — The Problems card: its filters, and the team on shift
persona: owner
modules: problems/cardFilterSettings.ts problems/problemCard.ts problems/model.ts screens/cardStudio.ts store/boards.ts shared/schema/recurrence.ts
preconditions: you own a rostered ritual whose board belongs to an AREA (Team left as "Whole area") that follows one of the site's roster patterns; two of the area's teams hold places on that pattern; the area has open problems in two categories; a second ritual is one of those teams' own, with a Problems card
steps:
1. Edit the area ritual's board and open the Problems card's setup. Wait on the Common tab for some seconds, then open "Card specific".
2. Tick one category. Read the card at the left. Save the card and the board, and open the card in a meeting.
3. Open the setup again. Add an owner by typing a name; tick "Only problems raised here"; choose a team under Team. Then press "Show everything" and save.
4. Open an occurrence of the area's meeting on which one of the two teams is on shift. Hover "＋ Problem", press it and read the line under the title. Raise the problem.
5. Read the new row on the area's card.
6. Open that team's own ritual and its Problems card.
7. Back in the area card's setup, choose that team under Team and save. Read the card.
expected: step 1 Common holds no filters; "Card specific" never stays on "Loading…", however long Common was shown first; it holds "Problems shown": Category ticks, an Owner box reading "Everyone", "Only problems raised here", "Only flagged problems", and a Team select listing "Every team" and the area's teams; step 2 the card redraws a moment later with that category only; in the meeting its heading carries "filtered" and lists that category only; step 3 each choice narrows the card; "Show everything" clears them all and the button goes; step 4 the button's hover and the dialog's line name the team on shift ("on <team>'s shift"); step 5 the problem is the AREA's, and its issue carries the team's name as a mark; step 6 the team's own card lists the same problem, marked "with <area>"; step 7 the area's card lists only the problems marked with that team

### UAT-RIT-038 — A problem's actions, and closing a problem that has them
persona: participant
modules: problems/problemActions.ts problems/problemDialog.ts problems/problemCard.ts problems/model.ts store/problems.ts store/actions.ts
preconditions: a ritual with a Problems card and an action card (an Action board) on the same board; an open problem on the Problems card with a containment and a countermeasure written
steps:
1. Open the meeting and the Problems card. Open the problem and read under Containment and under Countermeasure.
2. Press "＋ Action" under Containment. Read the dialog. Give it an action, a person and a due date, and press Raise.
3. Raise a second action under Containment and one under Countermeasure. Close the problem's popup and read its row.
4. Open the problem, open one containment action from its row, press Closed and Save. Read the list, then close the popup and read the row.
5. Go to the meeting's action card (the Action board) and read it. Open My day as the action's assignee.
6. Open the problem. Press ⋮ on a containment action and choose "Move under Countermeasure". Press ⋮ on another and choose "Take off this problem".
7. Press Closed on the problem and Save. Read the question, and press Cancel.
8. Press Save again and choose "Close the problem only". Reopen it from Past problems (press Do and Save), then press Closed and Save again and choose "Close them and the problem".
9. Read the meeting's action card.
expected: step 1 each part has a "＋ Action" under its words; step 2 the standard action dialog opens ABOVE the problem's popup, headed "Raise action", with the problem's issue as its Issue, the problem's owner ticked, and no "Linked to" field; step 3 each action is listed under its part with its PDCA disc, its person and its due date; on the card the row reads "0 of 2 done" under Containment and "0 of 1 done" under Countermeasure; step 4 the closed action is struck through; the row reads "1 of 2 done"; step 5 the actions raised under the problem are on the meeting's action card, as any action raised in the meeting is, and in the assignee's My day; step 6 the action moves to the other part; the one taken off leaves the problem and is STILL on the meeting's action card; step 7 the question reads "n actions under this problem are still open", names them, and offers "Close the problem only" and "Close them and the problem"; Cancel leaves the problem as it was, popup open; step 8 "Close the problem only" closes it and leaves its actions open; "Close them and the problem" closes every open action under it; step 9 those actions read done (or awaiting endorsement, where the board asks for it)

### UAT-RIT-039 — An action made a problem
persona: participant
modules: problems/actionRoad.ts problems/model.ts problems/problemDialog.ts shared/ui/actionUi.ts shared/ui/actionLinkProvider.ts main.ts store/problems.ts
preconditions: a ritual whose board belongs to an area or a team, with an action card and a Problems card; an open action on the action card with an Issue and one assignee; an initiative with an action on its board
steps:
1. Open the action on the meeting's action card. Read the title row, then press ⋮ and read the menu.
2. Choose "Make this a problem…" and read the popup. Press Cancel. Read the action's dialog and press ⋮ again.
3. Choose "Make this a problem…" again, choose a category and press Raise.
4. Read the action's title row and press ⋮. Press the problem's number.
5. Close both popups. Read the Problems card and the action card. Open My day as the assignee.
6. Open the action again from the action card.
7. Open an action on an initiative's board and press ⋮.
expected: step 1 "⚑ Flag for support" stands in the title row; the ⋮ menu lists "Make this a problem…" above "Cancel this action…" — apart from the flag; step 2 the problem's popup opens ABOVE the action, headed "New problem" at the board's organisation, with the action's Issue as its issue and the action's person under Who; Raise is greyed until a category is chosen; after Cancel nothing was made: the menu still offers it; step 3 the popup closes; step 4 the action's title row carries the problem's number (hover: "Under problem P-…: <issue>. Open it."); the menu no longer offers "Make this a problem…"; the number opens the problem, whose FIRST containment action is this action; step 5 the Problems card lists the new problem, "0 of 1 done" under Containment; the action is unchanged on the action card and in My day; step 6 it still carries the problem's number; step 7 an initiative's action is not offered "Make this a problem…"

### UAT-RIT-040 — A problem flagged for support, up the tree
persona: participant
modules: problems/flag.ts problems/problemHead.ts problems/problemCard.ts problems/problemDialog.ts problems/model.ts store/problems.ts
preconditions: three rituals with a Problems card each: a TEAM's own, its AREA's, and its DEPARTMENT's; an open problem on the team's card; you can use all three boards, and own none of the organisations
steps:
1. Open the team's meeting and its Problems card. Open the problem and read the top right of the popup.
2. Press "⚑ Flag for support". Read the question. Press Flag with nothing typed. Then type what is needed and press Flag.
3. Read the popup, then close it and read the problem's row and the card's heading.
4. Open the area's meeting and its Problems card. Read the problem's row, and press Acknowledge in it.
5. Open the team's card again and read the row.
6. On the area's card open the problem. Read the flag's line. Press "Flag onward to <department>", change the words and confirm.
7. Open the department's card and read it. Open the site's card, if there is one.
8. On the department's card open the problem and press "Clear flag". Read all three cards, and the problem's Updates.
9. Open a problem that belongs to a SITE and read the top right of its popup.
10. In a Problems card's setup, tick "Only flagged problems" and save.
expected: step 1 "⚑ Flag for support" stands at the top right; its hover names the area; step 2 the question is headed "Flag for support to <area>" and says the area will see the problem on its own list; an empty answer is refused: "Say what support is needed."; step 3 a line under the title reads "⚑ Flagged to <area>", the words, and "not yet acknowledged", with "Clear flag"; the flag button has gone; the row's ⚑ column reads "⚑ to <area>" and "not yet acknowledged"; Updates shows "⚑ Flagged to <area>: <words>"; the heading counts "⚑ 1"; step 4 the area's card lists the team's problem, its ⚑ column reading "⚑ from <team>" with an Acknowledge button; one tap, and it reads "acknowledged by <you>" — though you own nothing; step 5 the team's row reads "⚑ to <area>, acknowledged by <you>"; step 6 the line names who acknowledged and when; "Flag onward" opens with the words already there; after it the line reads "Flagged to <area> › <department>" with each level's acknowledgement; step 7 the department's card lists it, "⚑ from <team>", with Acknowledge; the site's card does NOT (one level at a time); step 8 the flag's line goes and "⚑ Flag for support" returns; the problem leaves the area's and the department's lists and stays on the team's, its ⚑ column empty; Updates ends "⚑ Flag cleared"; step 9 a site's problem has no flag button: there is no level above a site that holds a meeting; step 10 the card lists only problems that carry a flag

### UAT-RIT-041 — A problem assigned down
persona: participant
modules: problems/assignDialog.ts problems/flag.ts problems/problemHead.ts problems/problemCard.ts problems/model.ts store/problems.ts
preconditions: an AREA with two teams: one whose owner is ANOTHER person with a mail address, one with no owner; rituals with a Problems card for the area and for the first team; two open problems on the area's card; you can use both boards
steps:
1. On the area's card open the problem. Press ⋮ at the top right and choose "Assign to…".
2. Read the popup. Read the Assign button. Choose the team under "Assign to".
3. Leave Who empty, type a note, and press Assign.
4. Read the panel that opens: who it is to, its words, its buttons. Remove the person, add someone else, change a word, and press "Send on Teams". Read the outcome and close it. Read the area's card.
5. Open the team's card and read the problem's row. Open it and read the line under the title, and its Updates.
6. Name an owner under Who and save. Read the row.
7. On the team's card, open the problem and read the top right.
8. Assign another of the area's problems to the same team, and press Skip on the panel. Then assign one to the team that has no owner.
expected: step 1 ⋮ offers "Assign to…"; step 2 the popup is headed "Assign P-…" with the issue; "Assign to" lists every organisation BENEATH the area — its teams — and nothing above or beside; Assign is greyed until one is chosen; the popup has no tick about telling anyone; step 3 the assign is made first, and both popups close; step 4 the app's message panel opens, headed "Tell <team>", addressed to the team's owner (never to you), with words naming the problem, the team and your note, and Skip, "Send by email" and "Send on Teams"; a person can be removed and another added, and the words changed; the outcome is said in place; whatever the message does, the problem is assigned: the area's card still lists it, marked "with <team>"; step 5 the team's row is marked "from <area>", and Who reads "No owner yet" in amber; the popup's line gives the team's place; Updates reads "Assigned to <team> by <area>: <note>"; step 6 the row shows the owner; step 7 a team's problem is not offered "Assign to…": there is nowhere lower (its ⋮ holds "Make this an initiative…" only); "⚑ Flag for support" is how the team asks for help with it; step 8 Skip closes the panel and the problem is assigned all the same; assigning to a team with no owner (or whose only owner is you), with nobody named under Who, opens no panel; name ANOTHER person under Who and the panel opens addressed to them — the problem is theirs now, whether or not they own the team

### UAT-RIT-042 — A problem made an initiative
persona: participant
modules: problems/makeInitiative.ts problems/problemHead.ts problems/problemCard.ts problems/model.ts improvement/createSubmit.ts improvement/templateCard.ts improvement/improvementTab.ts store/initiatives.ts
preconditions: an active initiative template with a board, and an active single-action template; a TEAM's own ritual and its AREA's, each with a Problems card and an action card; on the team's card an open problem with an owner, a containment, a countermeasure, two actions under it, two updates and a link attached; note how many initiatives the Improvement tab lists for the area
steps:
1. On the team's card open the problem. Press ⋮ at the top right and read the menu. Choose "Make this an initiative…".
2. Read the popup: its title, the templates and the foot. Press Cancel, and read the card.
3. Choose it again and pick a template. Read the form: title, description, organisation, owner, start year.
4. Press "‹ Back", pick the template again, and press "Make it an initiative".
5. Read where the app has gone. Read the board's action card.
6. Go back to the team's Problems card and read the problem's row. Press the row.
7. Open the area's Problems card and read the row.
8. Open the team's action card, and My day as one of the actions' people.
9. Open the Improvement tab at the area. Open the initiative's updates and attachments.
10. On the Improvement tab press "＋ Initiative", pick a template, fill the form and create one in the ordinary way.
11. Complete the initiative made from the problem (or archive it). Read both Problems cards and "Past problems".
expected: step 1 the menu offers "Make this an initiative…" (and "Assign to…" only where something is beneath); step 2 the popup is headed "Make P-… an initiative: pick how you'll run it"; it lists the templates that have a board and NOT the single-action one; its foot says "It cannot be made a problem again."; Cancel makes nothing: the row is unchanged; step 3 the form is the one "＋ Initiative" uses; its title is the problem's issue (first line) and its description the issue in full; its organisation is the team's AREA — site, department and area, no team; its owner is the problem's owner; its start year is this year; step 4 Back returns to the templates; the button reads "Make it an initiative"; step 5 the app opens the new initiative's BOARD, with the template's cards and stages; the problem's two actions are on the board's action card; step 6 the row is still on the team's card, marked "with <area>" and "initiative"; its number, date, category, issue, containment and countermeasure are as they stood; Status is the initiative's current STAGE and Due its planned end; the row opens the BOARD, not the problem's popup; step 7 the area's card lists it as its own, marked "initiative"; step 8 the two actions have LEFT the team's action card (they are the initiative's now) and are still in My day; step 9 the Improvement tab lists one more initiative than before, under the area; its updates hold the problem's two updates and its attachments the link — it is the same record; step 10 an ordinary initiative is created exactly as before — the same picker, form and outcome; step 11 the problem leaves both cards and is under "Past problems" on each, marked "initiative"; pressed there, it opens the closed initiative's BOARD, as its row did on the card — not the problem's popup (a past problem that never became an initiative still opens its popup)

### UAT-RIT-043 — The Messages card: write, change, end and delete a message
persona: participant
modules: messages/model.ts messages/messageCard.ts messages/messageDialog.ts messages/pastMessages.ts store/messages.ts store/boardPlace.ts attachments/model.ts cardRegistry.ts controls/CardSettings/registry.ts
preconditions: a ritual whose board belongs to an area, and a second ritual that is one of its teams' own; you may edit both boards
steps:
1. Edit the area's board and add a card. Read the "Rituals" group, and add "Messages". Do the same on the team's own board.
2. Open the area's meeting and the Messages card. Read its heading. Press "＋ Message" and read the popup and its Add button.
3. Type a message. Read Starts and Due. Set Starts to a day next week and read Due. Set Due to a day before Starts and read the Add button, then put it back.
4. Type a link and what it is called, and press Add. Read the card.
5. Add a second message, leaving Starts as today. Read the card and its heading.
6. Open the second message. Read the line under its title and the "Links and files" block. Add a file. Change the message's words and Save.
7. Open the first message and read "Links and files".
8. Open the team's meeting and its Messages card.
9. On the area's card open the second message, press ⋮ and read the menu. Choose "End this message…", read the question and answer "End it". Read the card.
10. Press "Past messages". Search for a word of the message. Open it, press ⋮ and choose "Bring it back". Close Past messages and read the card.
11. Open the first message, press ⋮, choose "Delete…", read the question and answer Remove.
12. Close the meeting, open the board on it again and open the card.
expected: step 1 the catalogue lists "Messages" under Rituals; step 2 the heading names the area and reads "0 messages", and the list reads "No messages."; the popup is headed "New message" with the area's place beneath; Message, Starts and Due carry a red asterisk; the form is two columns — Message and Details at the left, Starts, Due, Link and Called at the right; Add and "Add and send down…" are greyed; step 3 Starts is today and Due a week on; moved, Due follows a week after the new Starts; a Due before Starts greys Add, whose hover says why; step 4 the popup closes; the row shows the due date, the message and a "starts" mark with the day, greyed, and the heading reads "0 messages · 1 not started"; step 5 the second message stands first, in bold, and the heading reads "1 message · 1 not started"; step 6 the line gives its place, the day it was written and by whom; "Links and files" offers "＋ Add file" and "＋ Add link"; the file is listed, and the row shows the changed words; step 7 the link typed in step 4 is listed under its name; step 8 the team's card does not list the area's messages: neither was sent down; step 9 the menu offers "End this message…" and "Delete…"; the question says it leaves every card and that Past messages keeps it; the row leaves the card; step 10 Past messages lists it with its due date, who wrote it, and the day it was ended and by whom; the search narrows the list and counts "1 of n past"; brought back, it leaves Past messages and is on the card again; step 11 the question names the message and says its links and files go with it; the row is gone, from the card and from Past messages; step 12 the closed meeting's card lists the messages as they stand today, with no "＋ Message"; a message opens for reading only — its details as text and its dates in a line, not a greyed form — with Close and no ⋮

### UAT-RIT-044 — A message sent down: the tick tree, the columns and the cells
persona: participant
modules: messages/marks.ts messages/sendDialog.ts messages/messageCard.ts messages/messageDialog.ts messages/cells.ts messages/branchList.ts store/messageMarks.ts store/siteTree.ts store/config.ts
preconditions: a site with a department, an area under it and two teams under the area; a ritual with a Messages card for the site, the area and one of the teams (the department's too, if there is one); you may use all of them
steps:
1. On the site's card press "＋ Message", type a message, and press "Add and send down…". Read the popup. Untick "Everyone beneath…".
2. Tick the department's box. Read the tree and the line at the foot. Untick one of the two teams. Tick the "only" row of another department, if there is one. Press Send.
3. Read the site's card: its column headings and the message's row.
4. Press the department's cell in that row. Read the list, and press Close.
5. Open the area's card. Read the message's row and its marks. Open the message and read the popup.
6. Press "Send down…" in the popup. Read the tree and the foot. Try to untick the team the site sent it to. Tick the other team and press Send.
7. Read the area's card, and the card of the team that was added.
8. On the site's card open the message, press "Send down…", untick the team the area added, and press Send. Read that team's card.
9. On the site's card open the message, press ⋮ and read the menu.
10. On the site's card add a message that starts next week and send it to the area. Read the site's card and the area's.
11. On the area's card add a message with "Add", not sent. Read the site's card and the department's.
12. Make the app's window narrow, or open the site's card on a phone.
13. On a team's own card press "＋ Message" and read the foot of the popup.
expected: step 1 the message is added and "Send down" opens over the card, headed with the message and "from" the site; the tree lists the departments, their areas and their teams, indented, with EVERY box ticked — a first send opens on everyone — and a row above it, "Everyone beneath" the site, ticked too; Send is live and the foot counts every organisation; unticking "Everyone beneath…" clears the tree and greys Send; step 2 ticking the department ticks it, its areas and their teams; the foot counts the organisations and "Everyone beneath…" shows a dash; with one team unticked the department's and the area's boxes show a dash; an "only" row ticks that organisation and nothing under it; Send closes the popup; step 3 the headings are Due, Message, the site's own name, one for each department the message reaches, and "All" where there is more than one; the row's cell under the site is a "Sign off" button; the department's cell reads "0 of n" with a bar of n segments, n being every organisation ticked in that branch; "All" counts those and the site; step 4 pressing a cell opens the list for that branch and does not open the message: each organisation that owes a sign-off, indented by its level, "Not signed off"; step 5 the row carries "from" and the site's name; its headings are the area's own name and one for each team the message reaches; the popup shows the details as text and Starts and Due in a line, with nothing to type in, "Send down…" at the top right and Close; the line under the title ends "sent to" and the count; step 6 the tree opens on what stands, not on everyone: the area's teams, with the team the site sent it to ticked; it springs back when unticked, and the foot reads "1 sent from above stays"; the other team ticks, and Send sends it; step 7 the area's row now has a cell for each team; the added team's card lists the message, "from" the site; step 8 the site can untick what the area added: the message leaves that team's card; step 9 the menu offers "End this message…" and no "Delete…", because it was sent; step 10 the site's row is greyed with its "starts" mark and its cells already count the area; the area's card does not list it until its start day; step 11 neither card above lists the area's message: messages travel down only; step 12 where the columns do not fit the card, each message is a block — its due date and line, then a cell for each column wrapped beneath, each still opening its list — and nothing scrolls sideways; widened, the table returns; step 13 a team's own card offers "Add" only: there is nothing beneath a team

### UAT-RIT-045 — A message signed off: one tap, the list's ticks, overdue and the colours
persona: participant
modules: messages/overdue.ts messages/marks.ts messages/messageCard.ts messages/branchList.ts messages/cells.ts messages/messageDialog.ts messages/pastMessages.ts store/messageMarks.ts store/siteTree.ts
preconditions: an area with two teams, one of them on a roster pattern with a place and an owner who is not you; a ritual with a Messages card for the department above, the area and each team; the area's ritual follows the site's roster with Team left as "Whole area"; a message from the department sent to the area and both teams, started and not yet due; a second one whose due date has passed
steps:
1. Open the team's meeting and its card. Read the message's cell, and press "Sign off".
2. Open the area's meeting, on an occurrence where the rostered team is on shift. Read the row: the area's own cell and each team's.
3. Press "Sign off" under the area. Press "Sign off" under the team on shift, on another message it has not signed.
4. Press the cell of the team that is not on shift. Read the list, press its circle, and read the row again. Press Close.
5. Open the department's card. Read the area's cell and its bar. Press it and read the list.
6. In that list press the tick of the team you signed for. Read the question, answer "Take it back", and read the list and the card.
7. Open a message from the team's card, read it, and press "Sign off for" the team at the foot.
8. Read the message whose due date has passed, on the area's card and the department's: the due date, the cells, the card's heading. Press a cell and read the list.
9. Sign off everything the area's card shows of that overdue message. Read the area's card, then press "Past messages".
10. On the department's card find a message that has not started. Read its cells, and press one.
11. In Settings, change the site palette's "good" colour. Open the card again.
12. Close a meeting, open the board on it again and open the card. Press a cell.
expected: step 1 the team's own cell is a "Sign off" button; pressed, it reads "Signed" in the palette's good colour; step 2 the area's own cell is a "Sign off" button, and so is the cell of the team on shift; the other team's cell reads "To do"; a team that has already signed reads "Signed"; step 3 each press signs with one tap and the "All" cell counts it; "All" is never a button; step 4 the list opens without opening the message; the team's row has an empty circle, drawn as the action card's completion circle; pressed, it fills with the palette's good colour and a tick, and the row reads "Signed off by" you — and "for" the team's owner where it has one and you are not it — with the day; the list's heading counts it; step 5 the area's cell reads "n of m" with n segments filled; the list shows the area and its teams, indented, each with who signed and when; step 6 the question names the team and says the message will be owed there again; answered, the tick is a circle again and every card counts one fewer; step 7 the popup's one primary button is "Sign off for" the team; pressed, the popup closes and the cell reads "Signed"; on the area's own message, which can still be changed, the button stands beside Save and Save stays the primary one; step 8 the due date is red; an organisation with no roster is overdue the day after the due date: its cell reads "Overdue" (a "Sign off" button outlined in the issue colour where the board signs for it); a rostered team that has worked a shift since the message started is overdue, and one that has been off since it started is not — its row in the list reads "Back on shift" and the day, or "On shift today"; a branch's cell is in the issue colour when anything in it is overdue; the heading counts the overdue messages in red; step 9 with the last sign-off the row leaves the area's card; Past messages lists it with "n of n" under Signed off and "All signed off"; it is still on the department's card while anything else there is unsigned; step 10 the cells count what is owed but nothing is a "Sign off" button, and the list's circles cannot be pressed: nothing is signed before a message starts; step 11 signed cells and their bars take the new colour; nothing on the card is amber; step 12 the closed meeting's card shows the cells as they stand today with no "Sign off" button, and the list's circles cannot be pressed

### UAT-RIT-046 — A message's thread: questions, answers, feedback and a note with a sign-off
persona: participant
modules: messages/thread.ts messages/threadPanel.ts messages/messageDialog.ts messages/messageCard.ts messages/branchList.ts store/messageMarks.ts
preconditions: a message from a department sent to an area and its two teams, started; a Messages card for the department, the area and each team; a second person, or "View as", to write from another board
steps:
1. Open the message from one team's card. Read the "Questions and feedback" section under the message.
2. Leave the selection on "Question", type a question and press Add. Read the entry.
3. Change the selection to "Feedback", type some feedback and press Add. Read the list.
4. Close the popup. Read the message's row on that team's card, on the area's and on the department's.
5. Open the message from the department's card. Press "Answer" under the question, type an answer and press Answer. Read the entry.
6. Close the popup and read the rows again.
7. Open the message from the OTHER team's card. Read the section's heading and the entries. Press "Everyone".
8. On the area's card press a team's cell, sign off for it with its circle, and press "Add a note". Type a note and press Add. Read the row.
9. Open the message from the area's card and read the thread.
10. Close a meeting, open the board on it again, open the card and open a message.
expected: step 1 the section is headed "Questions and feedback", with a selection of Question or Feedback, one box and one Add button, greyed until something is typed, and "No questions or feedback yet."; the box asks "What do you want to ask?", and "What are you hearing?" once Feedback is chosen; step 2 the entry is marked "Open question", with your name, the team's name and the day, and an "Answer" link; the box is cleared; step 3 the feedback stands above it, marked "Feedback": newest first; step 4 each of the three rows carries "1 open question" as a dark mark and "1 feedback"; step 5 the answer stands under the question with your name, the department's name and the day; the question is now marked "Answered" and its link reads "Add an answer"; step 6 the rows no longer carry the open question; they still count the feedback; step 7 the other team's popup opens on "This branch" and counts it: the question shows there because a level above it answered, and the first team's feedback does not; "Everyone" shows all of it, each entry with where it came from; step 8 the signed row offers "Add a note"; the note is asked for in a small popup and then stands under the row; step 9 the note is in the thread, marked "Feedback, with its sign-off", from the team it was signed for; step 10 the closed meeting's popup shows the thread with no box, no "Answer" link and no ⋮; in every case the selection, the box and Add stand on one line at one height, and in a short window the popup's body scrolls while its title row and its Cancel / Save row stay in view

### UAT-RIT-047 — A thread entry edited and deleted: its writer's, and the message's own organisation's
persona: participant
modules: messages/thread.ts messages/threadPanel.ts store/messageMarks.ts
preconditions: a message from a department sent to an area and a team, started; a Messages card for the department and the team; a second person who can use the team's board (or "View as")
steps:
1. As yourself, open the message from the team's card and add a question with a spelling mistake. Press ⋮ on it and read the menu.
2. Choose Edit. Correct the word and press Save. Read the entry. Edit it again and press Cancel.
3. As the second person, open the message from the team's card. Read your question's entry. Answer it.
4. As yourself, press ⋮ on your question.
5. As the second person, add a question from the team's card. As yourself, on the team's card, read that entry.
6. As yourself, open the message from the DEPARTMENT's card, where it was written. Press ⋮ on the second person's question and read the menu.
7. On your own answered question choose "Delete…", read the question that is asked, and answer Remove. Read the thread and the card's row.
8. Add feedback, then delete it from its ⋮.
expected: step 1 the menu offers "Edit" and "Delete…"; step 2 the words open in place with Save and Cancel; saved, the entry shows the corrected words and "edited" after the day; Cancel leaves it as it was; step 3 the second person sees the question with no ⋮: it is not theirs, and the team is not the organisation that wrote the message; step 4 the menu now offers "Delete…" only: a question that has an answer can no longer be edited; step 5 you see their question with no ⋮; step 6 from the board of the organisation that wrote the message the menu offers "Delete…" on anyone's entry, and never "Edit"; step 7 the question says its answer goes with it and that it cannot be undone; the question and its answer are gone, and the row's counts follow on every card; step 8 the feedback is gone and the row counts one fewer

### UAT-RIT-048 — A message: telling people, changing its words once signed, and its picture
persona: participant
modules: messages/sendDialog.ts messages/messageDialog.ts messages/messageSnapshot.ts messages/messageCard.ts messages/threadPanel.ts messages/thread.ts messages/marks.ts
preconditions: a department with an area and a team beneath; the area has an owner who is not you and who has a mail address on the roster; a Messages card for the department and the area; a message from the department sent to the area and the team, started, which the area has signed off
steps:
1. On the department's card add a message with "Add and send down…", leave everyone ticked and press Send. Read the panel that opens.
2. Remove a person, change a word of the message, and press Skip. Read the card.
3. Send another message the same way and press "Send on Teams". Read the outcome.
4. Send a message to an organisation that has no owner but you.
5. Open the message the area has signed off. Change a date only and press Save.
6. Open it again, change a word of its line and press Save. Read the question, and press Cancel.
7. Press Save again and choose "Keep their sign-offs". Read the row, then open the message and read its thread.
8. Change its details and press Save. Choose "Ask them again". Read the row on the department's card and on the area's. Open the message and read its thread.
9. Change the words of a message nobody has signed off.
10. Go back to the board and read the card's tile.
11. Close the meeting. Open the board on it again, read the tile, then open the card.
expected: step 1 once the send is saved a panel opens, headed "Tell" and the organisations one level down that the send reaches; it is addressed to their owners and never to you; its words name the message, where it was sent from and to, and its due date; it offers Skip, "Send by email" and "Send on Teams"; step 2 the person goes and the words take the change; Skip closes the panel, and the message is sent all the same; step 3 the panel says how the message went; step 4 no panel opens, and the message is sent; step 5 a change of date saves with no question; step 6 the question reads "1 organisation has signed off" and asks whether to keep the sign-offs or ask again; Cancel returns to the form with what was typed still in it, nothing saved; step 7 the area's cell still reads "Signed"; the thread carries a line with your name, "changed the words", "1 sign-off kept" and the day; step 8 the area's cell is owed again on both cards — a "Sign off" button on the area's own; the thread carries a second line, "1 sign-off asked for again"; step 9 no question is asked; the thread still records the change; step 10 the tile is a picture: the organisation's name, "n messages" with the overdue count in the issue colour and the count not started, then up to six messages, each with its due date and "n of m" with a bar; step 11 the closed meeting's tile is the picture taken in it; the opened card shows the messages as they stand today, read-only

## Journey 8 — The Advanced winning conditions card (docs/advanced-conditions-plan-2026-12-21.md)

### UAT-RIT-049 — Setting the card up: areas, rows, conditions and fields
persona: owner
modules: conditions/advancedSettings.ts controls/AdvancedConditions/build.ts controls/AdvancedConditions/rosters.ts controls/AdvancedConditions/types.ts controls/CardSettings/registry.ts screens/cardStudio.ts
preconditions: a site with a department that has two areas; one area has teams on a roster pattern with a night shift and one team with no roster; the other area has no teams; a meeting board on that site
steps:
1. Edit the board, add a card and choose "Advanced winning conditions" under Performance. Read the card's preview.
2. Open "Card specific". Press "Choose areas…", tick both areas and press Done.
3. Under the first area read the rows offered. Tick the roster, then tick the team with no roster.
4. Under the second area press "＋ Row by hand", name it and choose "Day and night".
5. Under Conditions leave "The same for every row", add two conditions, and give one a description.
6. Choose "Specific to each row". Read the lists. Add a condition to one row only.
7. Under Capture fields add a field of type "Numbered lines" with 3 lines, and a text field with "Carried until changed" ticked.
8. Under "States" in the card's settings add a third state with a colour and an icon.
9. Save the card. Open the board in a meeting and read the card. Edit the card again and read its settings.
expected: step 1 the preview says no areas are set up yet; step 2 each ticked area is a box in the list, in the tree's order, and can be dragged into another order; step 3 the first area offers its roster by the pattern's name with its crews by place beneath, and the team with no roster by its own name; ticking the roster keeps the area as ONE row, and ticking the team adds a second; step 4 the second area says "One row, one mark a day" until the row by hand is added; step 5 the preview shows both conditions under every row, the description under its condition's name; step 6 every row starts with a copy of the two conditions and the one added shows under its own row only; step 7 the numbered lines show as #1 to #3 beside the conditions and the heading for each field stands once across the top; step 8 the legend shows three states; step 9 the card on the board matches the preview, and the settings read back exactly as saved Throughout: after each change (a condition or a field added, a type chosen, a row ticked) the properties pane holds its place and does not jump back to its top.

### UAT-RIT-050 — Marks: the wide cell, the narrow run and the crew on shift
persona: participant
modules: controls/AdvancedConditions/editor.ts controls/AdvancedConditions/types.ts controls/AdvancedConditions/rosters.ts conditions/advancedCard.ts store/series.ts
preconditions: the card of UAT-RIT-049 on a board; an open meeting held during the day shift
steps:
1. Open the card. Read the bar at its top, and the first area's roster row's heading.
2. Tap the wide cell of one condition three times, slowly. Read the cell and the last narrow cell of its line after each tap.
3. Tap it until it is empty again.
4. Press ▶. Read the bar, the row's heading and the wide cells. Press ◀.
5. Press a narrow cell two days back, on its top-left half. Then on its bottom-right half.
6. Press a day's heading in the run.
7. Press "This meeting".
8. Hold a cell of a roster row for a second. Read the form that opens, then press Cancel.
9. Leave the board and open it again.
expected: step 1 the bar reads the meeting's date and "Day"; the wide column is headed "Mark"; the roster row reads "Day" and the crew on shift, by its team's name, and a row with one mark a day reads "Day"; step 2 the cell takes each state in the order of the legend, with its colour and icon, and the day half of the last narrow cell follows it; every narrow cell of a row with a day and a night has a line from corner to corner, also where both halves are one colour or both are empty, and a row with one mark a day has none; step 3 a tap after the last state empties the cell; step 4 the bar reads "Night", the roster row reads "Night" and the night's crew, and its wide cells show the night's marks; a row with one mark a day still reads "Day" and shows the same mark on both; ▶ is greyed once the bar is on the night of the meeting's date; step 5 the bar moves to that day, "Day" then "Night", the chosen half of the cell is edged, and the wide cells and fields show that shift; step 6 the bar moves to that day and keeps the shift; step 7 the card is back on the meeting's day and shift; step 8 the action form opens with its issue line naming the area, the row, the crew on shift, the condition, the day and the shift; step 9 every mark made is still there

### UAT-RIT-051 — Capture fields: numbered lines, blank each time and carried
persona: participant
modules: controls/AdvancedConditions/editor.ts controls/AdvancedConditions/types.ts conditions/advancedCard.ts store/series.ts store/seriesMap.ts
preconditions: the card of UAT-RIT-049; an open meeting held during the day shift
steps:
1. Press the numbered lines field of a roster row. Type two lines, press Enter to move between them, and Save.
2. Press the carried text field of the same row, type a sentence and Save.
3. Press ▶ to the night shift. Read both fields.
4. Type in the carried field on the night shift and Save. Press ◀ and read the day shift's value.
5. Press ▶ again, open the carried field, empty it and Save. Read it. Press ◀ and read it there.
6. In a text field paste more than 4,000 characters and Save.
7. Paste about 1,000 characters and Save. Leave the board, open it again and read the field.
expected: step 1 the dialog is headed with the field's, the area's and the row's names and has one box a line; the lines show beside the conditions, numbered; step 2 the sentence shows in ordinary type; step 3 the numbered lines are empty on the night shift; the carried field shows the day's sentence in grey with "since", the day and "day" under it; step 4 the night's own value shows in ordinary type and the day shift still shows its own; step 5 the night shift's field is empty with no "since" line, and the day shift still shows its sentence; step 6 a message says a field holds about 4,000 characters and nothing is saved; step 7 the long value is shown in full after the board is opened again A long text field opens a box several lines tall, never one line.

### UAT-RIT-052 — History: hiding the fields, stepping back, and the seven days
persona: participant
modules: controls/AdvancedConditions/editor.ts controls/AdvancedConditions/types.ts conditions/advancedCard.ts
preconditions: the card of UAT-RIT-049 with marks made on at least ten days; an open meeting; a closed meeting of the same board
steps:
1. Press "Hide fields". Read the bar and the run.
2. Press ◀ twice, then ▶ once.
3. Press a cell more than seven days before the meeting's date.
4. Tap a wide cell, and press a field.
5. Press ◀ until the bar is on a day within seven days of the meeting's date. Tap a wide cell.
6. Press "This meeting". Go back to the board and read the card's tile.
7. Open the closed meeting and its card. Tap a wide cell, press a field, and press ◀.
expected: step 1 the fields are gone and the conditions run across the card for several whole weeks, the bar reads the first and last day of the run, and a month's first day says its month; step 2 the run moves a week at a time, and earlier weeks fill in a moment after they appear; step 3 the fields come back, the bar is on that day, and "Older than 7 days: read only" stands beside it; step 4 nothing changes and no dialog opens; step 5 the mark is made; step 6 the tile shows the meeting's own day and shift, never the day last stepped to; step 7 nothing can be changed, and ◀ still steps back through the days

### UAT-RIT-053 — The card where it is narrow, and on another board
persona: participant
modules: controls/AdvancedConditions/editor.ts controls/AdvancedConditions/styles.ts conditions/advancedCard.ts cardRegistry.ts
preconditions: the card of UAT-RIT-049 with marks and field values; a phone, or a browser window narrowed to about 400 px; a second board with a Link card whose source is this card
steps:
1. Open the card on the phone. Read it.
2. Tap a wide cell. Press a field and save a value.
3. Press "Show history". Read a row, then press a narrow cell.
4. Press "Show fields".
5. On the second board open the Link card.
expected: step 1 each row is a block headed by its area and row with the crew on shift under it, each condition a line with its wide cell, and the fields beneath, each under its own label; nothing scrolls sideways; step 2 the mark and the value are saved as on the wide card; step 3 the fields give way to the last seven days beside each condition, with the days named over them, and pressing a narrow cell moves the bar to its day; step 4 the fields return; step 5 the card shows with its marks and values and nothing in it can be changed

### UAT-RIT-054 — The card follows a rename in Organisation
persona: superadmin
modules: store/cardPlaces.ts store/placed.ts store/boards.ts controls/AdvancedConditions/types.ts conditions/advancedSettings.ts
preconditions: the organisation ids are set up (UAT-SET-048); the card of UAT-RIT-049 with marks made; Settings → Organisation open for its site
steps:
1. Rename one of the card's areas and save.
2. Open the board and the card. Read its headings and its marks.
3. Edit the card and open "Choose areas…".
4. In Organisation press × on the other area (or one with nothing in it that the card holds), and archive it. Edit the card and read its settings.
expected: step 2 the heading has the area's new name and every mark made under the old name is still there; step 3 the renamed area is ticked in the tree under its new name; step 4 the removed area's box stays in the list and says it is no longer in Organisation and that its history stays on the card; it goes only when its × is pressed

## Journey 9 — The Capture list (issue review 2026-12-21, issue 1)

### UAT-RIT-055 — A Capture list is added and set up
persona: owner
modules: controls/CardSettings/registry.ts cardRegistry.ts capture/listCard.ts controls/CaptureList/types.ts
preconditions: a meeting board you can edit
steps:
1. Edit the board and add a card. Find "Capture list" in the picker and choose it.
2. In its settings add two columns, a text column "What went well" and a person column "Who". Set "Show the newest (entries)" to 5. Read the note about standard content.
3. Save the board and open a meeting.
4. Read the card. Open another meeting of the same board.
expected: step 1 "Capture list" is offered beside "Capture card", under Rituals; step 2 the columns editor is the Capture card's own; the note says the entries are a running list, the same at every meeting, with nothing to pre-fill; step 3 the card shows its two columns and a grey "Added" column, with a blank row at the top to type in; step 4 the same list shows at every meeting of the board

### UAT-RIT-056 — Entries are added at the top and dated
persona: participant
modules: controls/CaptureList/editor.ts controls/CaptureList/types.ts capture/listCard.ts store/series.ts
preconditions: the card of UAT-RIT-055 in an open meeting; a second person at the same meeting
steps:
1. Type an entry in the top row and press Enter. Type a second.
2. Press an entry. Change its words and press Save.
3. Press another entry and press Delete.
4. At the same moment as the second person, each type an entry and press Enter. Both reopen the card.
5. Type an entry several pages long and press Enter.
6. Close and reopen the player and open the card.
expected: step 1 each entry appears at the TOP of the list with today's date in "Added", the newest first, and the cursor is back in the top row; step 2 the dialog is headed with the day the entry was added; the change shows and its date is unchanged; step 3 the entry goes; step 4 both entries are in the list: neither replaced the other; step 5 the entry stays in the top row and a line under the list says how many characters too long it is; nothing is lost; step 6 every entry made is there, with its date

### UAT-RIT-057 — The newest show, and the rest are found
persona: participant
modules: controls/CaptureList/editor.ts controls/CaptureList/types.ts capture/listCard.ts store/series.ts
preconditions: the card of UAT-RIT-055 with more than five entries, made on several days
steps:
1. Open the card. Count its entries. Go back to the board and read its tile.
2. Press "All entries".
3. Type a word from an old entry. Then clear it and type a month and year, such as "nov 2026".
4. Press "Newest only".
5. Edit the card and empty "Show the newest (entries)". Open the card.
6. Open a closed meeting of the board, and its card.
expected: step 1 the card shows the newest five and "All entries" under them; the tile shows the same newest entries, with no row to type in and no button; step 2 every entry is listed, newest first, with a search box that has the cursor, and a count; step 3 the list narrows to the entries holding the word, then to those added in that month, and the count reads "n of N"; step 4 the newest five again; step 5 every entry shows and there is no "All entries"; step 6 the list as it stood on that meeting's day, with nothing to type in, and "All entries" still opens the rest

### UAT-RIT-058 — A card's categories are the ones offered, and a problem's actions are on the board
persona: participant
modules: problems/problemDialog.ts problems/model.ts problems/problemCard.ts problems/pastProblems.ts store/actions.ts
preconditions: a meeting board with an Actions card and a Problems card whose settings name TWO categories; a second Problems card (on this or another board) that names ONE; a third that names none; a problem on the first card that had an action added under it before this release
steps:
1. On the card that names two categories, press to raise a problem. Open Category.
2. On the card that names one, press to raise a problem. Read Category.
3. On the card that names none, press to raise a problem. Open Category.
4. On the first card, open a problem and add an action under Containment. Save it and close the problem.
5. Read the board's Actions card.
6. Open "Past problems" from the first card, open one and open Category.
expected: step 1 only the card's two categories are offered; step 2 the card's one category is already chosen; step 3 every live category of the company is offered, as before; step 4 the action saves as before; step 5 the new action is on the board's Actions card, and so is the one added before this release; step 6 the card's categories, and the one this problem already carries if it is another

### UAT-RIT-059 — An Advanced winning conditions card whose areas are another site's
persona: owner
modules: conditions/advancedSettings.ts controls/AdvancedConditions/build.ts
preconditions: a meeting with an Advanced winning conditions card set up with two areas of its site, one of which has a roster row and a row made by hand; a second site whose Organisation has an area of the same name as one of them, and not the other
steps:
1. On Settings → Rituals press "Replicate" on that meeting, and in the copy's wizard change its site to the second site.
2. Open the copy's board, edit its layout and open the winning conditions card's settings. Press "Card specific". Read the head of "Areas and rows".
3. Rest the pointer on the button. Press it.
4. Press "Choose areas…".
5. Press Cancel in the card's setup and open it again.
6. Open the settings of the ORIGINAL meeting's card.
expected: step 2 a line says the areas are from the first site and the board is at the second, with one button "Use <second site>"; the areas listed are still the first site's; step 3 the hover says areas with the same name are kept, the others removed with their rows, a roster's rows chosen again, and that conditions and fields stay; pressed, the line goes, the area of the same name stays with its row made by hand and any team of the same name, its roster row is gone and the second site's own rosters and teams are offered as tick boxes, the other area is gone, and the conditions and capture fields are as they were; step 4 the tree is the second site's; step 5 nothing was kept: the line and the first site's areas are back; step 6 no line: a card whose site is its board's shows none

### UAT-RIT-060 — A meeting's ⋮ in its board's toolbar, with "Edit meeting"
persona: siteadmin
modules: screens/board.ts screens/ritualScope.ts screens/wizard.ts controls/MeetingScheduler/editor.ts links.ts
preconditions: a meeting at your site that you do not own, with at least two past occurrences; its owner, who is no admin; a participant; a site admin of another site in which the meeting is also shown; an initiative's board
steps:
1. As a site admin of the meeting's site, open the meeting's board. Read its toolbar and the head of "Details & schedule".
2. Press ⋮ at the right end of the toolbar. Read the menu.
3. Select an earlier meeting. Press ⋮ and "Edit meeting", then ✕. Press ⋮ and "Edit meeting" again, go to the last step and press Done. Open the same meeting from Settings → Rituals with Edit meeting, and press ✕.
4. Open the board again and select an occurrence that is not the latest. Press ⋮ and "🔗 Copy link to this meeting". Close the player and open the link.
5. Press "Hide details & schedule". Press ⋮ and "＋ Ad-hoc meeting".
6. As the meeting's owner, press ⋮. As a participant, press ⋮. As the site admin of the other site, press ⋮.
7. Open an initiative's board. Open the meeting's board on a phone and press ⋮.
expected: step 1 the toolbar ends with a ⋮ button, right of "Hide details & schedule"; "Details & schedule" has no ⋮ of its own beside its title, and there is no "Edit meeting" button in the toolbar; step 2 the menu holds "Edit meeting", "＋ Ad-hoc meeting" and "🔗 Copy link to this meeting"; step 3 the wizard opens for THIS meeting; ✕ and Done both go back to its board, with the earlier meeting still open; from Settings, ✕ goes back to Settings → Rituals; step 4 the row reads "✓ Link copied"; the link opens the meeting's board at its latest occurrence, not the one that was selected; step 5 the pane comes back and shows the ad-hoc meeting's date and time boxes; step 6 the owner has "Edit meeting"; a participant and the other site's admin have the menu without it; step 7 an initiative's board keeps its own ⋮, unchanged; on a phone the ⋮ is in the toolbar and its menu is the same

### UAT-RIT-061 — One Power BI sign-in for a board
persona: participant
modules: embedReload.ts screens/board.ts screens/cardEditor.ts cardRegistry.ts improvement/boardHeader.ts controls/EmbedCard/editor.ts
preconditions: the hosted app; a meeting board with at least three Power BI cards, none set to "Load only when opened" or "Present in a window", and one embed that is not Power BI; a browser closed completely and opened again, so that Power BI asks for a sign-in
steps:
1. Open the board. Read the Power BI tiles.
2. Open ONE Power BI card. Press Power BI's own Sign in and complete it. Go back to the board.
3. Open each of the other Power BI cards in turn.
4. In one card, change a filter or a page. Go back to the board and open that card again.
5. In a card's focus view press ⟳.
6. On the board press ⋮ and "⟳ Reload Power BI reports".
7. From a fresh browser again, open a Power BI card by a link straight to it, sign in, then go to the board.
8. From a fresh browser again, open one Power BI card, sign in, and step to the NEXT Power BI card with the card walk's arrow, without going back to the board.
expected: step 1 each Power BI tile shows Power BI's sign-in page, as before; step 2 back on the board the other Power BI tiles reload once and show their reports; the embed that is not Power BI does not reload; step 3 none asks for a sign-in; step 4 the card is as you left it, with your filter or page: nothing you opened was reloaded by itself; step 5 that report loads again from its start; step 6 the menu has the entry only on a board with a Power BI report loaded; pressed, every Power BI report on the board loads again; step 7 the board's reports load signed in, with no reload; step 8 the next card's report reloads as it opens and shows its report, not a sign-in page


### UAT-RIT-112 — A board asks once for a Power BI sign-in
persona: participant
modules: powerBiSignIn.ts embedReload.ts embedFrames.ts screens/board.ts store/tiles.ts
preconditions: the hosted app on a computer; a meeting board with at least two Power BI cards that load on the board; a browser closed completely and opened again, so that Power BI asks for a sign-in
steps:
1. Open the board.
2. In the panel press Power BI's own Sign in and finish it. Press "I'm signed in".
3. Open two of the Power BI cards, going back to the board after each.
4. Go Home and open the board again. Reload the page and open it once more.
5. Close the browser completely, open the board again and press "Not now".
6. Open a board with one Power BI card, from a fresh browser.
expected: step 1 a panel "Sign in to Power BI" shows one report, live, with Power BI's own Sign in at a size to read and press, and no other report has loaded behind it; step 2 the panel goes and every report shows, none asking for a sign-in; step 3 none asks, and the others do not load again as you come back; step 4 no panel; step 5 the reports load, each with its own sign-in, and no report's tile reads "Not filled in this meeting"; step 6 no panel
### UAT-RIT-113 — An Embed card's settings on a narrow window
persona: owner
modules: screens/cardStudio.ts style.css
preconditions: a meeting whose board has an Embed card with a page in it; the browser window about half a screen wide
steps:
1. Open Edit meeting, the Meeting board step, and press the Embed card.
2. Scroll the settings under the preview to the end and press Save.
expected: step 1 the page takes the top half and the settings show under it, neither covering the other; step 2 every setting can be reached and Save closes the settings
### UAT-RIT-062 — Marks saved in order, a save that fails is said, and a card that is left is shut down
persona: participant
modules: store/series.ts store/cards.ts prompts.ts saver.ts cardRegistry.ts screens/cardEditor.ts controls/ProcessMap/editor.ts
preconditions: a meeting board with a Winning conditions or SQDPC card, and a Process map card with at least two shapes; a browser whose network can be switched off
steps:
1. On the conditions card press one mark twice quickly, to reach Issue. Go back, reload the board, open the card.
2. Press five marks quickly, one after another. Reload and read them.
3. Switch the network off. Press a mark. Read the foot of the window. Switch the network on and press "Try again". Reload and read the mark.
4. Switch the network off. Change the words on a card. Read the foot of the window and the words beside the card's title. Switch the network on and press "Try again". Reload.
5. Open the Process map, select a shape, and go Back to the board without pressing anything else. Press the Delete key. Open the map again.
expected: step 1 the mark is Issue; step 2 all five are as pressed; step 3 "Not saved:" with the card's name, "Try again" and "Dismiss"; pressed with the network on, the notice goes and the mark is there after the reload; step 4 the same notice, and "not saved" where the card says "saved"; the change is there after the reload; step 5 the shape is still on the map

### UAT-RIT-063 — Cadence and My day show a ritual somebody else changed
persona: participant
modules: keepFresh.ts screens/hub.ts
preconditions: a ritual you take part in, today and later; a person B who may edit it
steps:
1. Open Home → Cadence. As B rename the ritual. Press the Cadence tab.
2. As B change its time to later today. Press My day.
3. Press My day again with nothing changed.
expected: step 1 the new name shows within a few seconds, with the week you were looking at still in view; step 2 the new time shows under Today; step 3 nothing moves

### UAT-RIT-064 — A past meeting shows its own cards
persona: participant
modules: screens/board.ts store/cards.ts store/instances.ts
preconditions: a ritual with at least three past meetings that hold different content, one of them closed
steps:
1. Open the ritual's board from Home.
2. Show the schedule and choose an earlier meeting. Then choose another, and go back to the first.
3. Choose one meeting and at once choose another.
4. Open a card of a past meeting, then press ‹ Back.
expected: step 1 the latest meeting shows with its own content; step 2 a short wait the first time a meeting is chosen and none the second, each with its own content and its date above the board; step 3 the board ends on the meeting chosen last; step 4 the board returns to the same past meeting

### UAT-RIT-065 — A meeting already started by a colleague is opened, not made twice
persona: participant
modules: store/instances.ts screens/board.ts
preconditions: a ritual with a meeting not yet started; two windows open on its board, both read before anyone starts it; for step 4, a second meeting not yet started and two people (or two windows side by side)
steps:
1. In the first window press Start on the meeting. Write something on a card.
2. In the second window, without reloading, press Start on the same meeting.
3. Look at the schedule in both windows.
4. Press Start on the other meeting in both windows as close together as you can.
expected: step 2 the meeting opens with what was written in the first window; step 3 one record of the meeting, not two; step 4 both windows open the same meeting with all its cards, and the schedule has one row for it

### UAT-RIT-069 — Two records of one meeting are both in the schedule
persona: owner
modules: store/meetingKey.ts store/instances.ts screens/board.ts
preconditions: a ritual that has two records of one planned meeting, made before v0.115.0
steps:
1. Open the ritual's board and look at that day in the schedule.
2. Press each of the two rows in turn.
3. On the second one open a card, then press Back.
expected: step 1 two rows for the day, one with Second record under its date; step 2 each opens its own meeting, and only the pressed row is lit; step 3 the board comes back on the second record, not on the first

### UAT-RIT-070 — A meeting is not moved onto a day that has its own
persona: owner
modules: store/instances.ts screens/board.ts
preconditions: a daily ritual with a recorded meeting today and another yesterday
steps:
1. In the schedule open the ⋮ of today's meeting and press Change date/time….
2. Choose yesterday and press Move meeting.
3. Do the same again and choose a day that has no record.
expected: step 2 it says the meeting was not moved because that day has its own record, and nothing changes; step 3 the meeting moves to the chosen day

### UAT-RIT-071 — A moved meeting's row shows its own time
persona: owner
modules: shared/schema/recurrence.ts screens/board.ts
preconditions: a ritual without check-ins, with a recorded meeting today
steps:
1. In the schedule open the ⋮ of today's meeting and press Change date/time….
2. Keep the day, choose a time one hour later and press Move meeting.
3. Open Change date/time… on the same meeting again, then press Cancel.
4. Press Home, then open the same meeting from the hub.
expected: step 2 the row and the board's title both show the new time; step 3 the box starts on the new time; step 4 the same meeting opens and its row is lit

### UAT-RIT-066 — A board's layout that was not saved says so
persona: owner
modules: screens/composer.ts store/boards.ts screens/wizard.ts
preconditions: a ritual you own, open at Edit meeting, the Meeting board step
steps:
1. Change the number of columns. Read the words beside the title. Leave and open the board again.
2. Turn the network off and move a card.
3. Turn the network on and press "Try again".
4. Add a card in the studio and press Save.
expected: step 1 "saved" with the time, and the layout is there on the next visit; step 2 "not saved", and a bar at the bottom names the board; step 3 the bar goes and the layout is kept; step 4 the card is on the board after it is opened again

### UAT-RIT-067 — A linked card and a roll-up show the source's newest content
persona: owner
modules: store/linkCard.ts store/rollup.ts store/cards.ts
preconditions: a board with a card linked to a card on another board that keeps a record for each meeting, and a capture or canvas roll-up over two boards
steps:
1. Open the board and read the linked card. Compare it with the source board's newest meeting that has content.
2. On the source board start a new meeting and leave its card empty. Open the linked card again.
3. Open the roll-up and read the rows of each board, with the window set to the last meetings.
expected: step 1 the same content, with the source's date; step 2 the linked card still shows the last meeting that has content; step 3 each board's rows are those of its newest meetings

### UAT-RIT-072 — An old meeting left open closes behind the board
persona: owner
modules: screens/board.ts store/instances.ts store/cards.ts
preconditions: a ritual you own whose last meeting is more than a day past and was never closed, with a shared card on its board
steps:
1. Open the ritual's board from the hub.
2. Choose the old meeting in the schedule.
3. Leave the board and open the same old meeting again.
4. In the ⋮ of its row press Edit meeting, then change a card.
expected: step 1 the board shows without waiting for the old meeting to close; step 2 it is shown as closed from the start; step 3 it is still closed and each card has its picture; step 4 it opens for editing and stays open

### UAT-RIT-073 — A meeting's cards all start with the right content
persona: owner
modules: store/instances.ts store/cards.ts store/dv.ts
preconditions: a ritual with at least one card that carries content forward, one that starts clear and one shared card, and a meeting before with content in each
steps:
1. Start the next meeting from the schedule.
2. Open the card that carries forward, then the clear one, then the shared one.
3. In the ⋮ of the meeting's row press Reset to newly created, then Reset meeting, and open the same three cards.
expected: step 1 the board opens with every card; step 2 the first holds the last meeting's content, the second its standard content or nothing, the third the shared content; step 3 the same as step 2

### UAT-RIT-074 — An edit is kept when the phone puts the app away
persona: participant
modules: saver.ts screens/cardEditor.ts shared/ui/leaving.ts shared/export/png.ts controls/EmbedCard/editor.ts
preconditions: a phone with the app open on a meeting's board, with a card you can edit and that raises actions
steps:
1. Open the card, change something in it and at once go to the phone's home screen.
2. Swipe the app closed, open it again and open the same card.
3. Tick an action on the card and at once go to the phone's home screen. Swipe the app closed and open the card again.
4. On a computer change the card and go back to the board.
expected: step 2 the change is there; step 3 the action is still complete; step 4 the board's picture of the card shows the change

### UAT-RIT-075 — An action opened from a card's list goes back to the list
persona: participant
modules: shared/ui/actionUi.ts shared/ui/dialog.ts controls/Raci/editor.ts controls/SkillsMatrix/editor.ts controls/BenefitEffort/editor.ts controls/AgendaCard/editor.ts controls/FiveWhys/editor.ts controls/FaultTree/editor.ts controls/RiskMatrix/editor.ts controls/HeatmapCard/editor.ts
preconditions: a board with a 5 Whys, a RACI and an Agenda card you can edit; the 5 Whys has a cause
steps:
1. Open the cause on the 5 Whys. Add words to it and do NOT save. Press ＋ Raise action, fill it in and press Raise.
2. Press the pencil on that action, change its words and press Save. Press the pencil again and press Close.
3. Press Save on the cause. Open the cause again.
4. On the RACI press the ＋ of a deliverable with no actions, fill in the form and press Raise.
5. Press the same deliverable's action count. Press the pencil, change the due date and press Save.
6. Press ＋ Raise action in that list and press Cancel in the form.
7. On the Agenda open an item, change its title without saving, and raise an action from it.
expected: step 1 the cause's form comes back with your unsaved words and the new action in its list; step 2 both times the form comes back, the changed words in the list; step 3 the cause has your words; step 4 you are back on the card, its count at 1; step 5 the list comes back with the new due date; step 6 the list comes back as it was; step 7 the item's form comes back with your title and the action

### UAT-RIT-076 — A board's cards by keyboard
persona: participant
modules: controls/BoardGrid/editor.ts controls/BoardGrid/styles.ts
preconditions: a meeting's board with three cards or more
steps:
1. Press Tab until a card has a ring round it. Press Tab again.
2. Press Enter.
3. Go back and press a card with the mouse.
expected: step 1 the ring is plain to see and goes from card to card in the board's order; step 2 the card opens; step 3 no ring is drawn for the mouse

### UAT-RIT-077 — Two people change one card and both are kept
persona: participant
modules: store/openCard.ts store/cards.ts cardDocs.ts shared/schema/docMerge.ts screens/cardEditor.ts
preconditions: a meeting's board with a Fishbone or a 5 Whys, a Canvas and a RACI; two windows on it, side by side, neither covering the other (one account in both will do)
steps:
1. Open the same Fishbone in both windows.
2. In the first, add a cause. In the second, add a cause under another bone and reword an old one.
3. Close the card in both, and open it again.
4. Open the RACI in both. In the first rename a role. In the second give that role a letter on a task.
5. Close the card in both, and open it again.
6. Open the Canvas in both. Fill in one field in the first and another in the second, within a second of each other. Close and open it again.
7. Open the Fishbone in both. Delete a cause in the first. Reword the same cause in the second. Close and open it again.
expected: step 3 both new causes and the new words are there; step 5 the role has its new name and the letter is under it; step 6 both fields are filled in; step 7 the cause is there with its new words, because one of the two still worked on it

### UAT-RIT-078 — Presses of ＋ on a Pareto add up
persona: participant
modules: store/paretoCounts.ts controls/ParetoCard/editor.ts cardRegistry.ts
preconditions: a meeting's board with a Pareto; two windows on it, side by side
steps:
1. Open the Pareto in both windows. Note a category's count.
2. Press ＋ under it three times in the first window and twice in the second.
3. Close the card in both, and open it again.
4. Press the category's name, type a count and save. Open the card again.
expected: step 3 the count is five more than it was; step 4 the count is what was typed

### UAT-RIT-079 — A card says who else has it open
persona: participant
modules: live/watch.ts live/speeds.ts live/liveCard.ts live/discs.ts store/cardOpen.ts screens/cardEditor.ts
preconditions: a meeting's board; two windows on it, side by side, neither covering the other: a window that is wholly covered counts as put away, and its initials go (one account in both will do); a phone, if there is one
steps:
1. Open the same card in both windows. Look at the card's title line in each.
2. Rest the mouse on the initials.
3. Leave both windows alone for a little over a minute, then move the mouse in one of them.
4. Go back to the board in the second window. Look at the first.
5. Open the card in both again, and close the second window itself. Look at the first after three minutes.
6. Open the card on a phone while it is open in a window.
7. In a window about 1,200 wide, change something on the card for the first time and watch the card and the buttons over it.
expected: step 1 within fifteen seconds each shows the other's initials; step 2 it names the person, and says "another window of yours" where it is you; step 3 the initials go grey in both, and dark again in the window that was left alone, within about ten seconds; step 4 the initials go within a few seconds; step 5 they have gone; step 6 the phone says "2 here", as a narrow window does; step 7 "saved" and the time come in left of the buttons, and neither the card nor a button moves

### UAT-RIT-080 — What another person changes shows on your open card
persona: participant
modules: live/takeIn.ts live/watch.ts store/openCard.ts cardRegistry.ts screens/cardEditor.ts keepFresh.ts
preconditions: a meeting's board with a Fishbone, a Process map and a Canvas; two windows on it, side by side, neither covering the other (one account in both will do)
steps:
1. Open the Fishbone in both windows and wait for the initials. Add a cause in the first. Watch the second.
2. Raise an action on the card in the first. Watch the second.
3. In the second, open a cause and start to type. Add another cause in the first. Wait ten seconds, then save in the second.
4. Open the Process map in both. Put a step on it in each, at about the same time, and save both.
5. In the second, zoom in on a corner of the map. Move a step in the first. Watch the second.
expected: step 1 the cause shows in the second within about five seconds, with nothing pressed; step 2 the action shows there too; step 3 nothing moves while you type, and both causes are there within a few seconds of the save; step 4 both steps are in both windows; step 5 the step moves and the second stays zoomed where it was

### UAT-RIT-081 — Two people change the same words
persona: participant
modules: live/clashNotice.ts live/clashWords.ts store/openCard.ts screens/cardEditor.ts
preconditions: a meeting's board with a Fishbone that has a cause; two windows on it, side by side
steps:
1. Open the same cause in both windows. Reword it in the first and save. Reword it differently in the second and save.
2. Read the notice at the foot of the second window. Press "Keep mine".
3. Do step 1 again with new words. This time press "Use theirs".
4. Do step 1 again, and leave the card in the second without pressing either.
expected: step 1 the second's words stand in both windows; step 2 the notice gives both wordings, and goes; step 3 the first's words come back in both windows within about five seconds; step 4 the notice goes with the card and the second's words stand

### UAT-RIT-082 — Two people mark one card at the same time
persona: participant
modules: live/rows.ts live/takeIn.ts store/series.ts store/paretoCounts.ts conditions/advancedCard.ts capture/listCard.ts cardRegistry.ts
preconditions: a meeting's board with SQDPC, Winning conditions, Advanced winning conditions, a Trend chart, a Pareto with a category, a Capture list and an Actions card; two windows on it, side by side, neither covering the other (one account in both will do)
steps:
1. Open SQDPC in both windows. Mark one day in the first and another day in the second. Then press a mark in the first until it is empty.
2. Do the same on Winning conditions and on Advanced winning conditions.
3. Open the Pareto in both. Press ＋ under one category twice in each window, quickly.
4. Open the Capture list in both. Start an entry in the second and stop halfway. Add an entry in the first. Wait ten seconds, then finish the entry in the second.
5. Open the Trend chart in both. Press "Update values" in the first and enter a reading. Watch the second.
6. Open the Actions card in both. Raise an action in the first. Complete it in the second.
expected: steps 1 and 2 each window shows both marks within about five seconds, and a mark taken away goes from both; step 3 both windows show four more than before; step 4 your half entry stays as you typed it, and both entries are in both windows at the end; step 5 the reading is on the second's chart within about five seconds; step 6 the action shows in the second, and then reads as completed in the first

### UAT-RIT-083 — A trend card's picklist option is reworded, and lost readings are found again
persona: owner
modules: cardRegistry.ts controls/CardSettings/fields.ts screens/cardStudio.ts controls/KpiTrendCard/tracking.ts
preconditions: a meeting's board with a KPI trend card that stands alone, set to Status picklist, with six or more readings under its options
steps:
1. Open the card's settings → Card specific. Change the wording of an option that has readings and save the card.
2. Look at the card's chart. Open its grid.
3. In the settings, remove another option that has readings. Read under the options.
4. Press "It's now…", choose an option and save.
expected: step 2 every reading is there under the new words; step 3 a line says how many past readings have the words that are no longer an option; step 4 those readings show under the option you chose

### UAT-RIT-084 — A rotation's topic is reworded, and the Priorities card keeps its focus
persona: owner
modules: controls/MeetingWizard/editor.ts controls/MeetingWizard/types.ts controls/CardSettings/fields.ts priorities/prioritiesCard.ts screens/wizard.ts screens/cardStudio.ts
preconditions: a weekly meeting with topics by week of the month, and on its board a Priorities card with pillars chosen for two of them under Rotation focus
steps:
1. Open the meeting's settings → Cadence. Type a new wording over one of the two topics. Press into the next box and read the line under the topics.
2. Save the meeting. Open the card's settings → Card specific and look at Rotation focus.
3. In the meeting's settings type over the other topic and press "It's a new topic". Save the meeting.
4. Open the card's settings again and read the line under Rotation focus. Press "It's now…", choose a topic and save.
expected: step 1 the line gives the old and the new wording, and what you type is never interrupted; step 2 the reworded topic has the pillars it had; step 3 the line goes; step 4 a line says which pillars the old topic showed, and after your answer the topic you chose has them

### UAT-RIT-085 — A card's organisation and pillar are chosen from a list
persona: owner
modules: controls/CardSettings/fields.ts controls/CardSettings/registry.ts screens/cardStudio.ts store/cardPlaces.ts priorities/prioritiesCard.ts improvement/ganttCard.ts
preconditions: the organisation ids are set up (UAT-SET-048); a meeting's board with a Priorities card and an Initiatives Gantt card
steps:
1. Open the Priorities card's settings → Card specific. Press into Organisation and read the list. Type part of a department's name and press Enter.
2. Press into Pillar filter and choose a pillar. Save, and open the card.
3. Type something into Organisation that is no organisation and press outside the box.
4. Do step 1 on the Gantt card. Save.
5. In Organisation rename that department, and in Settings → Priorities rename that pillar. Open both cards.
6. Choose "This board's own organisation" on both and save.
expected: step 1 the list starts with "This board's own organisation", then every site with its departments under it and their areas under those, each indented; a searched one shows its whole path; the preview follows the choice; step 2 the card shows that department and that pillar; step 3 the box goes back to what was chosen; step 4 the Gantt's list has sites and departments and no areas; step 5 both cards still show the same department and pillar, under the new names; step 6 both show the board's own organisation

### UAT-RIT-086 — Help on a card's own screen
persona: owner
modules: cardHelp.ts screens/cardEditor.ts help/helpEngine.ts shared/ui/helpName.ts shared/ui/dialog.ts
preconditions: a meeting's board with at least four different kinds of card, some filled in (a Fault tree or a Risk matrix among them)
steps:
1. Open a card. Press the "?" beside Present. Read the list and point at three markers.
2. Press Escape, go to the next card and press "?" again. Do the same on two more kinds.
3. On a card, press ＋ Action. Press the "?" in the popup, then close help.
4. Open something in the card that has a popup of its own (a cause, a risk) and press its "?".
expected: step 1 each marker sits on the thing its line describes, the words are true of this card, and nothing under help can be pressed; step 2 each kind has words of its own, and the last lines (the tabs, Back, Present) are the same on all; step 3 the popup's own help shows, and the popup and what was typed are still there when it closes; step 4 the same

### UAT-RIT-087 — Help on a meeting's board, and on setting one up
persona: owner
modules: screens/board.ts screens/wizard.ts controls/MeetingScheduler/editor.ts controls/MeetingWizard/editor.ts health/checkDialog.ts
preconditions: a meeting you own, with its health check turned on
steps:
1. Open the board. Press Help in the top bar. Press "Show details & schedule" and press Help again.
2. Press the health check, then its "?".
3. Edit the meeting. On each step press Help.
expected: step 1 the board's own buttons and a card are marked, and with the pane open its list of meetings too; step 2 the popup's own help; step 3 the list follows the step you are on, and each field's heading is the field's own label

### UAT-RIT-088 — Help when designing a board, and on a card's settings
persona: owner
modules: screens/composer.ts screens/cardPicker.ts screens/cardStudio.ts controls/CardSettings/registry.ts controls/CardSettings/editor.ts
preconditions: a board you can design
steps:
1. Open the board's design. Press Help.
2. Press an empty place and press "?" in the popup that adds a card. Close it.
3. Press a card and press "?" in its settings, on Common and on Card specific. Do it for three kinds of card.
expected: step 1 the columns, a card, its number and its corner are marked; step 2 the popup's own help; step 3 Common reads the same on every kind, Card specific has that kind's settings, and each line says what the setting changes on the card

### UAT-RIT-089 — What is typed on a meeting's row is kept
persona: owner
modules: store/meetingWords.ts screens/board.ts controls/MeetingScheduler/editor.ts controls/MeetingWizard/editor.ts
preconditions: a ritual you own with a recorded meeting, a locked one and one still planned
steps:
1. Edit the meeting. On Meeting records add two Row columns, Topic and Chair, and save. Open the board with Details & schedule showing.
2. Type a chair on the recorded meeting and on the planned one, pressing Tab after each. Reload the board.
3. Start the planned meeting.
4. Open its ⋮ and move it to another day.
5. Edit the meeting again, press the name Chair and call it "Led by". Save and open the board.
6. Look at the boxes of a locked meeting.
expected: step 2 typing opens no meeting and starts none, and both names are there after the reload; step 3 its chair is still there; step 4 the chair went with it to the new day; step 5 the names stand under "Led by"; step 6 they can be read and not changed

### UAT-RIT-090 — A meeting whose time has passed can still be started from its board
persona: participant
modules: shared/schema/recurrence.ts screens/board.ts controls/MeetingScheduler/editor.ts
preconditions: a daily ritual whose time today has passed and which nobody started; a weekly ritual whose day was one to six days ago and which nobody started
steps:
1. Open the daily ritual's board and look at today in the schedule. Press Start.
2. Open the weekly ritual's board and look at the day that passed. Press Start and read the question. Press Create record.
3. Write something on one of its cards.
expected: step 1 the row reads Not started and has a Start button, and the meeting starts under its planned time; step 2 the question gives the planned day and says it is recorded as held today, the record stands on today, and the planned day's row is gone; step 3 the card takes it, as the meeting is not locked

### UAT-RIT-091 — A Read only card is read in a meeting and written in the setup
persona: owner
modules: screens/cardEditor.ts store/instances.ts store/policies.ts
preconditions: a board you can design, with a card that has some content
steps:
1. In the board's design open the card's settings. Fill the card in on the left. On Common tick Read only and save.
2. Start a new meeting on the board and open the card.
3. Change the content in the design, start the next meeting and open the card.
4. Untick Read only, save, and open the card again.
expected: step 2 the card shows what the setup holds, reads "🔒 Read only" beside its title, with no second tag over ＋ Action, and cannot be changed; step 3 the new meeting has the new content; step 4 the card can be changed

### UAT-RIT-092 — A value stream map shows its timeline
persona: participant
modules: controls/ProcessMap/editor.ts controls/ProcessMap/spans.ts
preconditions: a Process map card set to Value stream map
steps:
1. Place a process with a C/T of 45 s, an inventory with a wait of 2 days, and a process with a C/T of 10 min, left to right.
2. Read the line under the map.
3. Go back to the board, reload and open the card again. Set the wait to 200 pcs.
4. Choose Hide timeline in the card's ⋮. Reload the card, then show it again.
expected: step 2 the line steps up for waiting and down for processing, and reads Waiting 2 days, Processing 10 min 45 s, Lead time 2 days 10 min; step 3 the map is as you left it, then the wait is left out and the line says one is not counted; step 4 it stays hidden after the reload and comes back

### UAT-RIT-093 — Edits and entries on cards are not lost
persona: owner
modules: controls/Fishbone/editor.ts controls/ParetoCard/editor.ts controls/ProcessMap/editor.ts controls/CardSettings/captureColumns.ts controls/CardSettings/fields.ts controls/Raci/editor.ts controls/SkillsMatrix/editor.ts controls/BenefitEffort/editor.ts screens/composer.ts
preconditions: a board with a Fishbone, a Pareto, a RACI, an empty Skills matrix, a KPI trend and a Capture card with two titled rows, both filled in
steps:
1. On the Fishbone open a cause, change its words and press its action button without saving. Raise an action. Do the same on the Pareto.
2. Delete that cause and that category. Look at the board's actions.
3. In the Capture card's settings change a row's title. Open the card.
4. In the KPI trend's settings read the row ticks, untick the Plan row and save. Open the grid.
5. Turn actions off on the RACI and open it.
6. Press the empty Skills matrix, add a category, then press it again.
7. Adjust one meeting's layout, then press Reset to usual layout.
expected: step 1 the new words are kept; step 2 the two actions are cancelled; step 3 the row has its new title and all it held; step 4 Plan, Lower and Upper limit read as on, and the Plan row is gone from the grid; step 5 a row without actions has no action button; step 6 the second press asks for a skill; step 7 it asks before the layout goes

### UAT-RIT-094 — A ritual's link opens today's meeting, and yesterday's is locked
persona: participant
modules: links.ts meetingTime.ts store/openingMeeting.ts relock.ts screens/board.ts
preconditions: a daily ritual with a recorded meeting yesterday and one today whose time passed less than an hour ago; do it in the morning
steps:
1. Copy the ritual's link from the board's ⋮, close the player and open the link.
2. On Home open the same ritual from Cadence's list of rituals.
3. In the schedule choose yesterday's meeting and open one of its cards.
expected: steps 1 and 2 the board opens on today's meeting; step 3 yesterday's row reads Locked and the card cannot be changed, as its time was more than 24 hours ago

### UAT-RIT-095 — A shift ritual that starts before six
persona: participant
modules: shared/schema/recurrence.ts store/meetingKey.ts store/meetingWords.ts store/instances.ts
preconditions: a ritual that runs by shift with its first shift at 05:45, on a day nobody has started either meeting
steps:
1. In the schedule press Start on the day shift's row. Write something on a card.
2. Press Start on the night shift's row. Write something else on the same card.
3. Go from one row to the other.
expected: step 1 the day row reads Recorded at 05:45 with the day's crew and the night row still has Start; step 2 the night's meeting opens as one of its own; step 3 each row opens its own meeting with its own words

### UAT-RIT-096 — A meeting put off to a later day
persona: owner
modules: shared/schema/recurrence.ts store/instances.ts store/plannedFor.ts store/meetingKey.ts screens/board.ts
preconditions: a weekly ritual with a rotation topic for this week, no future days shown, and this week's meeting recorded; another window with the same board open
steps:
1. In the first window open the meeting's ⋮ and press Change date/time…. Choose a day later this week and press Move meeting.
2. Read the schedule.
3. In the second window, which has not been reloaded, choose the day the meeting was planned for.
4. On Home open the ritual at its planned day, from Cadence.
expected: step 2 the meeting stands on its new day with the topic it had, and the day it left is not in the list; steps 3 and 4 the meeting that was moved opens, and no second one is made

### UAT-RIT-097 — An old meeting put right keeps its pictures
persona: owner
modules: store/instances.ts store/cards.ts relock.ts
preconditions: a locked meeting of some weeks ago on a board with an SQDPC or another card whose readings have changed since
steps:
1. Choose the old meeting and look at the picture of that card on the board.
2. In its ⋮ press Edit meeting. Change a word on the agenda, then go Home.
3. Open the old meeting again.
expected: step 3 the meeting is locked, the agenda has the new word, and the card's picture is the one of step 1

### UAT-RIT-098 — A card's settings change and its entries stay
persona: owner
modules: controls/CaptureCard/editor.ts controls/CaptureCard/fields.ts controls/CaptureCard/types.ts controls/CaptureList/editor.ts controls/CaptureRollup/editor.ts controls/CanvasCard/editor.ts controls/CardSettings/canvasFields.ts store/rollup.ts
preconditions: a board with a Capture card of free rows (a text column and a picklist, three rows filled in), a Capture list with an entry, a Canvas with three filled fields, and a Capture rollup of the Capture card on another board
steps:
1. In the Capture card's settings set Rows to a fixed count of 2. Open the card, fill in the first row and save. Look at the rollup.
2. Set Rows back to free rows and open the card.
3. In its settings reword one picklist option that a row holds, and remove a column. Open that row, correct a word in its text and save. Put the column back.
4. On the Capture list open an entry, empty one field and save.
5. In the Canvas's settings remove the last field, then press ＋ Add field and give it a title. Open the card.
expected: step 1 the card shows two rows and the rollup lists only those; step 2 the row filled in and the three old ones are all there; step 3 the row opens with the old option ticked, keeps it after the save, and shows the column's words again; step 4 the field is empty; step 5 the new field is empty

### UAT-RIT-099 — A Fishbone cause edited while others work on the card
persona: participant
modules: controls/Fishbone/editor.ts cardRegistry.ts keepFresh.ts live/takeIn.ts
preconditions: a Fishbone with two causes, open in two windows side by side
steps:
1. In the first window raise an action on a cause. Then open the other cause, change its words, press Confirmed, and wait a minute with the popup open. Save.
2. Open a cause in the first window, change its words and press + under Votes. In the second window change the other cause and save. Wait five seconds, then save in the first.
3. Open a cause and press beside the popup.
expected: step 1 the words and the status are kept; step 2 both windows show both changes; step 3 the popup stays open

### UAT-RIT-100 — Long and pasted rich text on a Canvas
persona: owner
modules: controls/CanvasCard/types.ts controls/CanvasCard/fieldDialog.ts controls/CanvasCard/editor.ts improvement/fieldInput.ts improvement/fieldCodec.ts improvement/initiativeForm.ts
preconditions: a Canvas with a rich text field; an initiative template with a rich text field; a Word document of two or three pages with a picture in it
steps:
1. Copy the whole Word document and paste it into the field. Press outside it. Reload the card.
2. Paste the document in several times more until a line in red shows under the field. Press outside it.
3. Take words out until the line goes, then press outside it.
4. Do step 2 in the initiative's Edit details and press Save.
expected: step 1 all the words are there, to the last one, without the picture and with no strange letters; step 2 the line says how many characters it is over, and the words stay on the screen, not saved; step 3 it saves; step 4 it is not saved, and the message names the field and how much it is over

### UAT-RIT-101 — A shared card on the board of a new meeting
persona: owner
modules: screens/board.ts store/tiles.ts screens/composer.ts
preconditions: a ritual whose board has an Agenda card set to Shared, with items in it; the ritual lets a meeting's layout be adjusted
steps:
1. Start a new meeting. Read the Agenda card on the board, then open it.
2. Add an item and go back to the board.
3. Adjust this meeting's layout and read the card there.
4. Close the meeting and open it from the schedule.
expected: step 1 the board shows the same items as the opened card, never an empty card; step 2 the new item shows; step 3 the same items; step 4 the picture taken at close

### UAT-RIT-102 — What could not be read or taken away is said
persona: owner
modules: store/instances.ts store/dv.ts store/series.ts screens/cardEditor.ts screens/composer.ts loading.ts
preconditions: a closed meeting with an Agenda card; an SQDPC card with a mark; a browser whose connection can be cut (developer tools, Offline)
steps:
1. With the connection cut, open the closed meeting's Agenda card by its address. Turn the connection on and press Try again.
2. On the SQDPC card, cut the connection and press the mark until it is empty. Turn the connection on and press Try again in the bar.
expected: step 1 the card is not opened and the message says the meeting could not be read; after Try again it opens as a closed meeting's card, with nothing to add or change; step 2 a bar says it is not saved; after Try again the bar goes and the mark is still off after a reload

### UAT-RIT-110 — The card studio keeps the last edit
persona: owner
modules: screens/cardStudio.ts saver.ts
preconditions: a board with an Agenda and a Canvas card
steps:
1. In the board's setup open the Agenda. Type an item on the left and press Ctrl+S (⌘S on a Mac) with the cursor still in the box. Open it again.
2. Type in another item and press Escape at once.
3. Do the same in a field of the Canvas card, with Save instead.
expected: step 1 the item is there; step 2 it asks about the unsaved changes; step 3 the field has what you typed

### UAT-RIT-111 — A trend card added to one meeting is linked to a value driver
persona: owner
modules: improvement/vdt/cardDriverLink.ts store/slotSettings.ts cardRegistry.ts screens/cardEditor.ts
preconditions: a meeting whose board participants may adjust; a site with a value driver that has no formula
steps:
1. Adjust one meeting's layout and add a KPI trend card. Open it in that meeting and enter two readings.
2. Link it to the value driver from its ⋮. Read the message and the card. Go back to the board and open the card again.
3. Open the driver on Home → Value drivers. Open another meeting of the board.
4. Back in the first meeting, unlink the card.
expected: step 2 the card says it is linked and shows the driver, and still does when opened again; step 3 the driver has the two readings, and the other meeting's cards are as they were; step 4 the card shows its own readings again

### UAT-RIT-114 — A winning condition is reworded, and its marks stay
persona: siteadmin
modules: controls/ConditionsCard/marks.ts controls/ConditionsCard/types.ts controls/CardSettings/fields.ts shared/schema/namedIds.ts cardRegistry.ts screens/cardStudio.ts
preconditions: a ritual with a Winning conditions card marked on several days
steps:
1. Design the board, open the card's settings and its Card specific tab. Reword one condition and Save. Open the meeting's card.
2. Mark today for that condition, then tap it on until the mark is gone. Close the card and open it again.
3. In the settings, take a condition with marks off the list and Save. Open the settings again and read under the conditions.
4. Press "It's now…" and choose one of the conditions. Save, and look at the card.
5. Drag a condition to the top by its handle, and Save.
expected: step 1 every earlier mark is still there, under the new words; step 2 the day is empty when opened again; step 3 a line says how many past marks are under the removed words; step 4 those marks show under the one chosen; step 5 the marks move with their condition

### UAT-RIT-115 — A status tile keeps its state when the list of states changes
persona: siteadmin
modules: controls/StatusTile/types.ts controls/StatusTile/editor.ts controls/CardSettings/fields.ts cardRegistry.ts
preconditions: a ritual with a Status tile that stands at "Off track", set before this release
steps:
1. In the card's settings, Card specific, add a state "Not started" and drag it to the top. Save, and look at the tile.
2. Reword "Off track" to "Behind" and Save.
3. Take that state off the list and Save. Look at the tile, then tap it.
expected: step 1 the tile still reads "Off track", in the same colour; step 2 it reads "Behind"; step 3 it still reads "Behind", in grey, and one tap moves it to the first state

### UAT-RIT-116 — A half-typed link is not lost
persona: participant
modules: controls/LinksCard/editor.ts
preconditions: an open meeting with a Documentation & links card that holds a link to a SharePoint folder
steps:
1. Press "＋ Add link". Type an address and half a note.
2. Press "Show contents" on the folder, wait for its files, and carry on typing.
3. Press Add.
expected: step 2 the address and the note stay as typed; step 3 the link is added with both

### UAT-RIT-117 — A card changed between Carry and Shared brings its content along
persona: siteadmin
modules: store/policyMoved.ts screens/cardStudio.ts controls/CardSettings/editor.ts
preconditions: a ritual with an open meeting and an earlier one; a card set to "Carry" whose latest meeting has content that differs from the standard content
steps:
1. Design the board and open the card's settings. Change "Each new meeting" to Shared and read the line under it. Save.
2. Open the meeting and look at the card. Change something in it.
3. In the settings change it back to Carry. Read the line, and Save. Open the same meeting, then start the next one.
4. Adjust one meeting's layout and open the card's settings there.
expected: step 1 the line says the latest meeting's content becomes the shared content and replaces the standard content; step 2 the card holds the latest meeting's content; step 3 the open meeting and the next one both hold the content with the change; step 4 "Each new meeting" is not asked, as one meeting starts no other

### UAT-RIT-118 — A Linked card's own title and subtitle
persona: siteadmin
modules: cardRegistry.ts screens/board.ts controls/CardSettings/registry.ts controls/CardSettings/editor.ts
preconditions: a ritual with a Linked card that has no title, showing a card of another ritual that has one
steps:
1. Look at the card's tile, then open the card in a meeting.
2. Open its settings and read the Common tab. Type a title and a subtitle, and Save. Look at the tile, then open the card.
3. Turn on "Hide source caption" on the Card specific tab and Save. Open the card.
expected: step 1 the tile and the opened card are headed by the source card's title, and the opened card names the board and the meeting beside it; step 2 there is no Prompts box and no Read only box, the tile has the typed title, and the opened card has the typed title with the board and the meeting beside it and the subtitle under it; step 3 the title stands alone with its subtitle

### UAT-RIT-119 — A board's design on a typed address
persona: participant
modules: screens/mayDesign.ts screens/composer.ts screens/cardEditor.ts
preconditions: a ritual you take part in and do not run; its board's address, which ends #/board/<id>
steps:
1. In the address, put setup in place of board and open it.
2. Do the same as the ritual's owner.
expected: step 1 the page says only the ritual's owner and its admins can change its board, and shows no cards; step 2 the designer opens

### UAT-RIT-120 — The Rituals view lists rituals only
persona: participant
modules: screens/hub.ts controls/LeanHub/editor.ts
preconditions: at least one ritual and one initiative with a board
steps:
1. Open Home, Cadence, and choose Rituals. Read the list with the scope on yourself, then on your organisation.
2. Press a ritual's name; come back and press "Copy link" on it.
3. Where your preferences hold a site that has since been renamed or archived: reopen the app, open Cadence and choose Organisation, then Rituals.
expected: step 1 only rituals are listed, no initiative's board in either scope; step 2 the ritual's board opens and its link is copied, as before; step 3 the box reads "All sites" and every site's rituals are listed, not "No rituals match this scope."

### UAT-RIT-121 — A weekly Advanced winning conditions card
persona: owner
modules: conditions/advancedSettings.ts conditions/advancedCard.ts controls/AdvancedConditions/types.ts controls/AdvancedConditions/editor.ts
preconditions: a weekly ritual you own; an Advanced winning conditions card on its board with two areas, none following a roster, two conditions and a capture field; a second such card with an area whose team follows a roster, marked over some days
steps:
1. Open the first card's settings. Under Interval choose Weekly, and Save.
2. Open a meeting and the card. Read the headings and the heading line. Mark a condition; fill in the field.
3. Press a heading three weeks back and mark it. Press "This meeting".
4. Press "Hide fields", then the left arrow.
5. In the settings, add a row by hand to an area and give it "Day and night". Read Interval. Set it back to one mark.
6. Set Interval to "Weekdays only" and Save; open the card. Then back to Weekly.
7. Open the second card's settings and read Interval. Open the card.
expected: step 2 seven columns headed by each week's Monday, the month over the first and each new one, and the line reads "Week of ..." for the meeting's week; step 3 that week is marked, and the button comes back to the meeting's week; step 4 more weeks show and the arrow goes seven weeks back; step 5 Interval reads "Every day", is greyed and says why; with one mark it is Weekly again; step 6 the weekend has no column and the week's marks do not show as days'; back at Weekly they are all there; step 7 Interval is greyed at Every day, and the card and its marks are as they were

### UAT-RIT-122 — A number with a target on an Advanced winning conditions card
persona: owner
modules: conditions/advancedSettings.ts controls/AdvancedConditions/types.ts controls/AdvancedConditions/editor.ts shared/schema/rag.ts
preconditions: the weekly card of UAT-RIT-121; a meeting of this week
steps:
1. In the card's settings add a condition, "Plan attainment", and change Mark to Number. Give it the unit %, a target of 80 and a lower limit of 70. Then type 90 as the lower limit, read the line under it, and put 70 back. Save.
2. Open the card in the meeting. Read the condition's line. Press its wide cell, type 84 and press Enter.
3. Press it again and type 75; then 69; then 80.
4. Choose last week, type 72.5 and Save. Rest on that week's small cell.
5. Hold the wide cell.
6. Empty a figure and Save.
7. In the settings change the target to 90 and Save; open the card. Change the condition to Mark and back to Number.
expected: step 1 the line says the target is below the lower limit; step 2 under the name "Target 80% · at least 70%", and the cell reads 84% on green; step 3 75% is amber, 69% is red, 80% is green; step 4 the small cell is amber with "!" and its tip says "72.5% (target 80%)"; step 5 the new action's issue names the condition, the figure and the target; step 6 the cell is empty again; step 7 every week is coloured by the new target, and the figures are still there after the change to Mark and back

### UAT-RIT-123 — Another site's meeting on Home and on its board
persona: owner
modules: shared/schema/siteClock.ts controls/LeanHub/types.ts controls/LeanHub/editor.ts screens/hub.ts screens/board.ts screens/cardEditor.ts linkTitle.ts
preconditions: a daily ritual you own at a site whose time zone is set (UAT-SET-061) to one that reads another time than yours now; a second ritual of yours at a site on your own time; a card linked to a card of the first ritual with the source in its title
steps:
1. Home → My day. Read the first ritual's row, and the order of the rows.
2. Cadence, this week. Find both rituals. Rest on a block of the first.
3. Press that block.
4. Open a card of that meeting and read its heading.
5. Open the linked card's board and read the linked card's title.
6. In Settings → Site cadence put the site's zone to your own, save, and look at My day again.
expected: step 1 the row reads the site's time and name ("07:00 Bell Bay") with your own under it ("06:00 yours", and its day where that is another), and stands among the rows by your time; the second ritual shows its time alone; step 2 the block stands at your time and reads the site's; its tip gives both, and a meeting that falls before or after the hours you normally see is still there, with the hours stretched to it; the second ritual has not moved; step 3 the board opens on that meeting, its heading giving the site's time, the site and your time; step 4 the same in the card's heading; step 5 the title names the source meeting's own time; step 6 the row shows one time

### UAT-RIT-124 — A meeting goes by its site's clock
persona: owner
modules: shared/schema/siteClock.ts relock.ts links.ts store/boards.ts store/config.ts screens/board.ts screens/composer.ts actions/nextMeeting.ts controls/MeetingScheduler/editor.ts
preconditions: a daily ritual of yours at a site, whose time has passed today on your clock and was not started; you can change the site's time zone
steps:
1. Set the site's time zone to one some hours behind yours, so that the meeting's time has not come there. Save. Open the board.
2. Set it to one some hours ahead of yours. Save. Open the board again.
3. On the board press ⋮, "＋ Ad-hoc meeting", with a zone where it is already tomorrow or still yesterday. Read the date offered, and Cancel.
4. Raise an action on one of the meeting's cards and read the "Next meeting" due date.
5. Take the site's time zone away and save. Open the board.
expected: step 1 today's meeting stands as planned, still to come; step 2 it has passed, and can be started late within its twelve hours there; step 3 the date offered is the site's; step 4 it is the next planned day there; step 5 everything goes by your own clock again. No meeting already held has changed its time at any step

### UAT-RIT-125 — A board opens on the day's meeting, or the closest one started
persona: owner
modules: store/openingMeeting.ts links.ts screens/board.ts actions/actionLink.ts cardRegistry.ts
preconditions: a daily ritual of yours with today's meeting not started; a weekly ritual of yours with its last meeting held, whose next one is now nearer than the last; a monthly or quarterly ritual last held more than two weeks ago; an action raised on a card of the daily ritual
steps:
1. Before the daily ritual's time, press Open on it in Settings → Rituals. Press "Create record", go Home, and press Open again.
2. Press Open on the weekly ritual.
3. In its schedule press Start on the next meeting. Go Home and press Open again.
4. Press Open on the monthly or quarterly ritual.
5. On a day whose daily meeting nobody has started, open the action's own link.
expected: step 1 you are asked "Start this meeting?" for today's; the second time the board opens on today's meeting, though its time has not come; step 2 the last meeting held opens and nothing is asked; step 3 the next meeting opens; step 4 its last meeting opens, however long ago it was, and not an empty board; step 5 the action opens over the last meeting held and nobody is asked to start one

### UAT-RIT-126 — Words in a card are kept as it is left, and edits before it is archived
persona: owner
modules: controls/CanvasCard/editor.ts prompts.ts navGuard.ts screens/cardEditor.ts screens/cardStudio.ts
preconditions: a ritual of yours with a started meeting, holding a Canvas card with a rich text field, and a second card; a document of more than 20,000 characters to paste from
steps:
1. In the meeting open the Canvas. Type a few words in the rich text field and, with the cursor still in it, press the browser's Back. Open the card again.
2. Paste the long text into the field. Press the second card's tab, then Cancel.
3. Press "Back to board", then "Leave without them". Open the card again.
4. In the board's ⋮ press "Edit meeting", go to "Meeting board" and open the second card. Change its title and press "Archive card", then "Archive card" in the question, then "Save changes".
5. Press "+ Add card" and bring it back from Archived.
6. On a computer, paste the long text into the rich text field again. Close the browser tab, then choose to stay. Shorten the text until the line under the field goes, and close the tab again.
expected: step 1 the words are there; step 2 the field says how many characters are too long, a question "These words are not saved" is asked, and after Cancel the card and the words are still there; step 3 the same question is asked, the board opens, and the field holds what it held after step 1; step 4 you are asked about the unsaved changes before the card goes; step 5 it comes back with the new title; step 6 the browser asks before it closes, in its own words, and the text is still there after you stay; once it fits, the tab closes and nothing is asked
