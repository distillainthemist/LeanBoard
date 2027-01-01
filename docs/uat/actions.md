# Actions — UAT script

Personas: assignee (an action is assigned to them), owner (owns a board or initiative), superadmin.

## Journey 1 — Where an action lands

### UAT-ACT-001 — Quick add on an initiative board links to that initiative
persona: owner
modules: actions/quickAdd.ts actions/linkTargets.ts shared/ui/actionUi.ts shared/schema/actionLinks.ts store/actions.ts
preconditions: three initiatives with boards — one active you hold a role on, one COMPLETED, one confidential you hold no role on but whose board you can open
steps:
1. Open each initiative's board (the overview) and press the top bar's ＋ Add action; read the "Linked to" chip; type an issue; Save. On the active one, press Save the instant the dialog opens, before the link has loaded.
2. Open each initiative's Action plan and the person's My day.
expected: the chip names the initiative on all three — the completed and the confidential ones read "Initiative · <its title>" even though they are not in your search list — and every action, the fast-saved one included, appears on its initiative's Action plan and on the board's action card; none sits on My day as a personal action; the row's source reads leanhub and its key names the board

### UAT-ACT-002 — Unlinking stays unlinked
persona: owner
modules: shared/ui/actionUi.ts shared/schema/actionLinks.ts store/actions.ts
preconditions: an action raised from a card on an initiative board
steps:
1. Open the card's ＋ Action → the action → press the chip's ✕ (Take it off) → Save.
2. Open the action from My day; reopen the initiative's Action plan.
expected: the action leaves the card and the initiative's Action plan and shows on My day as "Personal — not linked"; it is NOT re-linked to the initiative behind the scenes (the row has no initiative id); linking it back from My day's search restores it to the initiative

## Journey 2 — Moving a due date

### UAT-ACT-003 — A later due date asks why, an earlier one does not
persona: owner
modules: shared/ui/actionUi.ts shared/schema/reschedule.ts shared/ui/reschedulePrompt.ts shared/ui/actionLinkProvider.ts actions/reschedule.ts controls/ActionBoard/editor.ts controls/LeanHub/editor.ts
preconditions: Settings → Improvement → Due date changes on "Initiative actions only"; an initiative with an open action that has a due date; a ritual board with an open action that has a due date
steps:
1. On the initiative's Action plan open the action, set the due date a week later and press Save.
2. Press Cancel on the question; then press Save again, press Move date without choosing, choose "Other" and press Move date, then type a note and press Move date.
3. Open the same action again, press the "Due date moved…" line under the comments and read the list; read the action's card on the kanban and its row on My day.
4. Open it again, set the due date three days EARLIER and Save.
5. On the ritual board open its action from the Action card, set the due date a week later and Save. Do the same to an initiative action opened from another card on the initiative board (a 5 Whys or the agenda).
6. Raise a new action with no due date, save it, open it and give it a due date.
expected: step 1 the dialog stays open and asks "Why is this moving?" across the foot of the dialog, showing the old and new dates and a list of the organisation's reasons ending in "Other", with nothing chosen for you; step 2 Cancel closes the question only — the dialog is still open and nothing was saved; Move date with nothing chosen says "Choose a reason."; "Other" with no note says "Say what the reason is."; with the note the dialog closes and the new date shows; step 3 the line reads "Due date moved later once" with the latest move, and opens to a list showing the move with its dates, "Other — <your note>", your name and today's date, and the card and the My day row carry "↷ 1" whose tooltip names the move and the reason; step 4 it saves with no question and the list gains a second line reading "Brought forward" (the ↷ count stays 1); step 5 the ritual's action saves with no question — its move is still listed when reopened, as "No reason recorded", and its card shows ↷ 1 — while the initiative action asks why from the other card exactly as it did from the Action plan; step 6 a first due date asks nothing and records nothing

### UAT-ACT-004 — The Gantt follows the same rule
persona: owner
modules: improvement/gantt.ts shared/schema/reschedule.ts shared/ui/reschedulePrompt.ts actions/reschedule.ts
preconditions: Settings → Improvement → Due date changes on "Initiative actions only"; an initiative with dated actions; a ritual board whose Action card holds dated actions
steps:
1. On the initiative's Gantt drag an action's bar a week to the right. Read the dialog, press Cancel.
2. Drag it again, choose a reason, add a note and press Move date. Open the action and open its "Due date moved…" line.
3. Drag the same bar a few days to the LEFT. Drag only its left edge.
4. On the ritual board's Action card, Gantt view, drag a bar a week to the right.
5. A super admin sets Due date changes to "All actions"; a minute later repeat step 4 and then edit a ritual action's due date later in its dialog.
expected: step 1 "Move due date to <date>?" shows the previous date (in red with "overdue" when it was), the same reasons as the action's dialog with nothing chosen, and a Note; Cancel snaps the bar back; step 2 the bar stays moved and the list shows the move as "<reason> — <note>" with your name; step 3 the earlier date and the start-only move both save with no question, the earlier date listed as "Brought forward"; step 4 the ritual's action moves with no question and its move is recorded without a reason; step 5 both the Gantt and the dialog now ask why for the ritual's action

## Journey 3 — Comments and supporters

### UAT-ACT-005 — A comment's author can put it right for a day
persona: assignee
modules: shared/ui/actionUi.ts shared/schema/actions.ts store/actions.ts store/dv.ts controls/EscalationViewer/editor.ts
preconditions: an action you can open, carrying a comment from someone else and one of your own written more than a day ago; a second person signed in on another device
steps:
1. Open the action, write a comment with a spelling mistake, press Add, then Save.
2. Open the action again. Read the tools on each comment.
3. Press ✎ on the new comment, fix the spelling, press Done, read the row, then Save. Open it again.
4. The second person opens the same action and leaves it open. You add another comment and Save. The second person then adds their own comment and saves. Both reopen the action.
5. Press ✕ on one of your comments from today, confirm, and press Close; answer the question; then delete it again and Save.
6. Open the action the next day.
expected: step 2 only your own comment from the last 24 hours shows ✎ and ✕ — not the other person's, not your older one; step 3 the edited row reads "edited · not saved yet" with a dashed edge until Save, and afterwards "· edited" with the edit date in its tooltip; step 4 both comments are there after both saves — neither save dropped the other's; step 5 Close asks about the unsaved change before leaving, and after Save the comment is gone; step 6 yesterday's comments carry no tools: they are the record

### UAT-ACT-006 — Supporters: named, seen, never owing a part
persona: owner
modules: shared/ui/actionUi.ts shared/schema/actions.ts store/actions.ts store/mappers.ts controls/LeanHub/editor.ts controls/ActionBoard/editor.ts improvement/gantt.ts
preconditions: an action assigned to person A; person B and person C on the roster; B able to sign in; for step 7 an admin (site or super) and a person D who is in the directory but not yet a LeanBoard user
steps:
1. Open the action. Press "＋ Add support", type part of B's name, pick B; press "＋ Add" and add C the same way; remove C with its ✕; Save.
2. Read the action's row in the list view, its card on the kanban, its line on the Gantt, and the Gantt's CSV export.
3. As B, open the hub: read My day, the Actions tab's badge and list, and the group at its foot.
4. As B, open the action from "Supporting". As A, complete it.
5. Make the action confidential. As B, find it again. As B's manager (not otherwise involved), look for it.
6. Open the action, pick B as the person it is assigned to, and Save.
7. As the admin: open an action, press "＋ Add support" and type three letters of D's name; pick D. Then type the same letters in "Search everyone…" under Who. As a person who is not an admin, type the same letters under Support.
expected: step 1 the search is the same type-ahead as Who's — one list under the box, ↑ ↓ and Enter pick without saving the dialog — it offers people not already chosen and each choice becomes a chip; step 2 the list row reads "support: B", the kanban card shows ＋1 with B in its tooltip, the Gantt line and the export's Support column name B; step 3 the action is NOT in B's My day, does not count in the Actions badge or the overdue filter of B's own list, and sits under "Supporting · 1" with no tick; step 4 B can open and comment; the action closes when A completes it — B owed nothing; step 5 B still sees the confidential action, B's manager does not; step 6 B is now assigned and no longer listed in support (nobody is both); step 7 Support searches what Who searches: the app's people first, then for an admin "In the directory — adds them to the app" after a short pause; picking D adds them to LeanBoard and to support, and Who then finds D among the app's people; a person an admin added through Who is found under Support the same way; a non-admin is offered the app's people only, under both

## Journey 4 — The dialog itself

### UAT-ACT-007 — The add / edit action dialog fits its screen
persona: owner
modules: shared/ui/actionUi.ts shared/ui/baseCss.ts
preconditions: a desktop window about 870px high or taller; an initiative with around 15 people in its roles and an action that has comments, a supporter and a moved due date; a phone
steps:
1. On the desktop, open the action from the initiative's Action plan. Read the dialog without scrolling.
2. Read the left side from top to bottom, then the right side.
3. Tick a different person. Type two letters of someone's name in "Search everyone…", then a third; use ↓ and Enter to pick. Press "＋ Add" beside Support.
4. Press the "Due date moved…" line. Add three long comments. On an unlinked action, type one letter in "Linked to (optional)" so many rituals and initiatives match; use ↓ and Enter.
5. Press ＋ Add action and read the new dialog.
6. Open the same action on the phone.
7. Open an action from a card that offers no "Linked to" (a 5 Whys in a standalone harness, or any narrow add dialog with "＋ Add action").
expected: step 1 the whole dialog shows at once — no scrolling inside it — about 900px wide, in two columns; step 2 left: Issue, the Action, "Who" as a label over the people grid — "Search everyone…" its first box, the size of a person's, then the people three across (each a full-height touch target, the same people as before), Support on one line, Start, Due and Confidential on one row; "⚑ Flag for support" is a button in the title row, faint purple until pressed, with the ⋮ menu beside it on a saved action, PDCA state as one row of six; right: "Linked to (optional)" (a chip when linked; a bare search when not, with no "Personal — not linked" line), then Comments and one "Due date moved…" line; the footer carries Close and Save alone — "Cancel this action…" is in the ⋮ menu at the right of the title row, with Message and Duplicate; step 3 a list opens under the search box as you type, wider than the box and over the grid (the people do not move): people already shown as boxes and the rest of the app's people, narrowing with each letter; Enter ticks the highlighted person and never saves the dialog; Escape clears it; Support opens a search only when asked; step 4 the line opens to the full list of moves; with long threads the dialog scrolls as ONE piece — the comment list never scrolls inside it; the link search opens a list under its box that scrolls by itself — the dialog does not grow and the comments do not move — and Enter links the highlighted one; step 5 a new action uses the same layout with an empty Comments column and Cancel / Raise; step 6 one column: the action first (people two across, the two flags on a line under the dates, PDCA three by two), then Linked to, then the comments; step 7 with no "Linked to" the right side starts at Comments

## Journey 4 — Shared actions, support, duplicate and message (2026-11-17)

### UAT-ACT-008 — One action for several people, a part each
persona: owner
modules: shared/ui/actionUi.ts shared/schema/actions.ts store/actions.ts controls/ActionBoard/editor.ts controls/LeanHub/editor.ts improvement/gantt.ts
preconditions: TWO accounts, A and B, both on an initiative with an Action card; a third person C on it; nobody else editing
steps:
1. As A: ＋ Add action; tick A, B and C in Who; Raise. Read the card on List, Kanban and Gantt.
2. As B: My day → find the action → press its circle. As A, WITHOUT reloading: tick the action's circle on the Action card. As someone who is NOT on the action, look at the same circle.
3. As A: open the action from the card; read the people's boxes; press anywhere on C's box; Save.
4. As A: open it again, set PDCA to Do, Save. Open it once more and try Closed with a part still to do; drag its card into Done on the Kanban.
5. As A: open an action that has several people, untick one of them, Save.
expected: step 1 ticking a second person does NOT untick the first (no explanatory line appears under the people); the card names the first person "+2" with a "0 / 3 done" chip (who is still to do it on hover) on every view; step 2 B's tick shows "1 / 3 done" for everyone; A's tick on the card records A's OWN part only — the circle becomes an outlined tick, the action stays open and reads "2 / 3 done" — and, made from a screen that had not seen B's tick, does not undo it; for someone who is not on the action the circle is dashed and does nothing, and its tooltip says how many parts are done; step 3 the Who grid of this saved shared action lists ONLY the three people on it — the people who have to sign off — with "Search everyone…" as its first box (typing there finds and adds anyone else, the rest of the meeting included); each person's box is a SIGN-OFF box, not a tick box: a circle at its left — green with a tick for a part that is done, empty for one still to do — and a small ✕ at its right that takes the person off the action; pressing anywhere on the box records that person's part and can never untick them by accident; "n / 3 people completed" sits at the right of the "＋ Cascade to reports…" line —; there is no separate Parts list and no explanatory line under the people or under the PDCA row; pressing C's box closes the action on Save (Closed, struck through; on an initiative that asks for endorsement it waits for its endorser instead); step 4 reopening reopens every part ("0 / 3 done"); with a part still to do, Closed ASKS before it closes ("<n> people have not completed their part. Complete all <n> and close?" — UAT-ACT-019; until 2026-12-13 it was greyed) — a shared action closes ONLY when every person's part is done, and the last circle ticked closes it by itself; a card dragged into Done goes back and the card says why for a few seconds; step 5 the other people stay on the action with their parts as they were — only the unticked person leaves (before this release a save from the dialog kept one person)

### UAT-ACT-009 — Cascade an action to a leader's team
persona: owner
modules: shared/ui/actionUi.ts actions/team.ts actions/teamModel.ts store/directoryWalk.ts shared/ui/actionLinkProvider.ts
preconditions: a leader in LeanBoard whose direct reports include at least two LeanBoard users and one person who is NOT a LeanBoard user; one of those reports has reports of their own, and one of THOSE has reports too (a third level)
steps:
1. ＋ Add action → "＋ Cascade to reports…" (on the same line as "＋ Add support"); type part of the leader's name and pick them with ↓ and Enter; leave "Direct reports"; press Add them.
2. Change to "Direct reports and their reports"; tick "Include the leader"; press Add them again.
3. Remove one person with their ✕; press "Remove all"; add the team again and Raise.
expected: step 1 the list under the box narrows as you type and Enter picks without saving the dialog; after a moment the direct reports who are in LeanBoard are on the action — ticked in the grid where they have a box there, as further boxes of the SAME shape in the same grid otherwise (no pills) — and the note says how many were added and NAMES the ones not in the app ("ask an admin to add them"); nobody is added to LeanBoard; the note does not say the directory "answered only in part" unless a read failed; step 2 the choice reads "Direct reports" or "Direct reports and their reports" — there is no "Everyone below"; the second level and the leader are added, the third level is NOT, anyone already on the action is not added twice, and past twelve added boxes the rest sit behind "+n more" ("Show fewer" folds them again); step 3 unticking takes one person off, "Remove all" clears the boxes the cascade added (the meeting's own boxes stay), and the raised action carries everyone ticked, each with their own part; a directory that cannot be read says so and adds nobody

### UAT-ACT-010 — Support required, Duplicate, and Message about this action
persona: assignee
modules: shared/ui/actionUi.ts shared/schema/actions.ts actions/message.ts actions/messageModel.ts shared/ui/focusTrap.ts controls/LeanHub/editor.ts actions/quickAdd.ts
preconditions: an action assigned to someone else who has an email, on an initiative board; Teams or Outlook available to the sender
steps:
1. Open the action; press "⚑ Flag for support" in the title row; Save. Read the card, My day and the Gantt. Then press the round button on the divider between the two columns, close the dialog and open another action.
2. Open it again → ⋮ in the title row → "Duplicate…"; change the Who and the due date; Raise.
3. Open the original → ⋮ → "✉ Message about this action…"; read To and the message; add a person by typing three letters of a name that is not a LeanBoard user; remove them; Send on Teams.
4. Close the action dialog WITHOUT Save and open the action again.
expected: step 1 the tick that read "Escalated" is now the "⚑ Flag for support" button in the title row, with a ⋮ menu to its right holding "✉ Message about this action…", "Duplicate…" and "Cancel this action…" (red; it still asks first): a faint tint of the flag's colour until pressed, the full colour once the action is flagged (press again to take the flag off); it is saved with the dialog's Save; the action carries ⚑ on the card and the Gantt and "⚑ Support required" in My day, and still reaches the Escalation viewer of the board above; the right side's three headings — Linked to (optional), Comments, Attachments & links — read alike; the round button folds the right side into a slim rail showing the comment and attachment counts, the dialog narrows, the rail brings it back, and the choice is remembered for the next action opened in this browser; step 2 a Raise action dialog opens already filled — issue, action, people, supporters, dates, link, Support required, Confidential — with no comments, no history and no parts done; raised, it is a NEW action beside the original, which is unchanged; a closed action duplicates as Do; step 3 the panel opens over the dialog addressed to the action's assignees (never yourself), with a message naming the action and its due date that you can edit; the list under "Add a person…" shows LeanBoard people first and, after three letters and a pause, the directory; Tab and typing stay inside the panel; after sending it reports "✓ Sent by Teams…" (a failure says why and sends nothing) and the action's comments gain "Messaged <name> by Teams"; step 4 the comment line is still there — it was saved when the message went

### UAT-ACT-011 — An action tile shows what fits and says how many more
persona: assignee
modules: controls/ActionBoard/editor.ts controls/ActionBoard/tileFit.ts controls/ActionBoard/styles.ts
preconditions: a board (a meeting's or an initiative's) whose Action card holds more open actions in one kanban column than its tile can show, some with descriptions several lines long
steps:
1. Open the board and read the Action card's tile without opening it.
2. Make the browser window shorter, then taller.
3. Switch the card to the list view (open it, choose List, go back) and read the tile.
4. Open the card.
expected: step 1 each action's words stop at three lines; a column that holds more than fits shows whole cards only and ends "+N more" (N = the actions not shown), with no card cut through at the tile's bottom edge; a column that fits has no such line; step 2 the count follows the tile's height; step 3 the list ends "+N more" the same way; step 4 the opened card shows every action and scrolls, with no "+N more" — a tile still cannot be scrolled or clicked into

### UAT-ACT-012 — What an action needs before it can be raised
persona: assignee
modules: shared/ui/actionUi.ts shared/ui/baseCss.ts controls/FiveWhys/editor.ts controls/FaultTree/editor.ts controls/RiskMatrix/editor.ts controls/HeatmapCard/editor.ts
preconditions: a board with an Action card you may add to; an existing action with no due date (or one whose date you may clear); a 5 Whys, fault tree, risk matrix or heatmap card
steps:
1. Press ＋ Add action. Read the labels and the Raise button; rest the pointer on Raise.
2. Type the action; then tick a person; then set a due date. Read Raise after each. Untick the person.
3. Tick the person again and press Raise.
4. Open the existing action: read its labels; clear its due date and Save. Open it again and clear both the Issue and the Action.
5. On the 5 Whys (or other) card add an entry, press "＋ Add action" inside the dialog, type an action only, and press Add.
expected: step 1 Action, Who and Due each carry a small red asterisk after the label — no word, no tag (Issue, Start and Support carry none); Raise is greyed and cannot be pressed, and its tooltip reads "Still needed: Action, Who, Due"; step 2 the tooltip shortens as each is filled and Raise comes alive once all three are; unticking the only person greys it again; step 3 the action is raised; step 4 an existing action shows no asterisks and saves without a due date or a person; with no Issue and no Action its Save is greyed ("Still needed: Action"); step 5 the card's own Add button stays live, and pressing it with the action half filled does not add the entry: the missing fields are outlined and a line in the form reads "Required before Add: Who, Due"; leaving the action's text empty adds the entry with no action, as before

### UAT-ACT-013 — Endorse column, Escape in a search, and the flag's colour
persona: owner
modules: controls/ActionBoard/editor.ts controls/CardSettings/registry.ts shared/ui/dialog.ts shared/ui/dom.ts shared/ui/actionUi.ts shared/ui/personTypeAhead.ts shared/ui/baseCss.ts actions/message.ts flagColour.ts
preconditions: an initiative board with an Action plan card showing its kanban; a saved action; Settings → Priorities → Status with the Support needed colour set to something other than purple
steps:
1. Read the kanban's column names. Open the Action plan card's settings and read the switch that adds the column.
2. Open an action. In "Search everyone…" type two letters so the list opens; press Escape; press Escape again.
3. Press ⋮ → Message. In "Add a person" type two letters so the list opens; press Escape.
4. Read the "⚑ Flag for support" button's colour; press it; Save. Read the ⚑ beside the action in the list.
expected: step 1 the column between Doing and Done reads "Endorse" (not "Verify") and the setting reads "Endorse column"; step 2 the first Escape closes the list and clears what was typed; the second does nothing — the dialog never closes on Escape; step 3 Escape closes the message panel's list the same way (it did nothing before) and the panel and the dialog stay open; step 4 the button is tinted in the Support needed colour chosen in Settings, fills with it once pressed, and the ⚑ beside the action is the same colour (it was the accent colour) — after a change in Settings the new colour shows the next time the app opens

### UAT-ACT-014 — A sign-off pressed for someone else says who pressed it
persona: owner
modules: shared/schema/actions.ts shared/ui/actionUi.ts
preconditions: an open action shared by you and two other people, nobody's part done; one of the others able to sign in
steps:
1. Open the action. Press the sign-off box of one of the OTHER people, then your own; Save.
2. Open the action again and hover each box.
3. As that other person: open the action and hover their own box; press it to undo, Save; press it again, Save; hover it.
4. On a board, tick your own part of another shared action; open it and hover your box.
expected: step 1 both parts read done and the action stays open (one part is outstanding); step 2 the other person's box reads "Signed off by <you> for <them>, <day month> — click to undo"; your own reads "<you> has done their part — click to undo"; step 3 they see the same words on their box; after their own undo and press it reads "<them> has done their part" — the record of your press is gone; step 4 a part ticked on a board is the person's own and names nobody else. Anyone who can edit the action may still press anyone's box

### UAT-ACT-015 — The Gantt's picture download is styled and holds every row
persona: owner
modules: controls/ActionBoard/editor.ts shared/export/png.ts improvement/gantt.ts
preconditions: an initiative board whose Action card holds more actions than fit its height, with due dates spread over several months
steps:
1. Open the Action card and switch to Gantt. Choose the range "All". Scroll the rows so the first ones are out of view.
2. ⋮ → Download PNG. Open the picture.
3. ⋮ → Download SVG. Open it in a browser.
4. Choose the range "26w" and download the PNG again.
5. Switch to Kanban and download the PNG.
6. Switch back to Gantt, leave the card, show the board's stored snapshots (a meeting board's Live button) or approve a gate, and read the Action card's tile.
expected: step 2 the picture shows the Gantt as on screen — bars in their colours, the month lines, the today line, the labels in their column — with EVERY row, including those scrolled out of view, and the whole range; it is taller than the card; step 3 the same as a vector picture, its text selectable; step 4 the picture holds the 26 weeks chosen, every row; step 5 the Kanban picture is the card as it stands, as before; step 6 the stored tile of a card left in Gantt view is styled too (it was bare). The page is not disturbed by a download: nothing jumps or stays stretched

### UAT-ACT-016 — The organisation scope finds an action by where its people sit, and where it was raised
persona: superadmin
modules: actions/orgStamp.ts store/actionOrgs.ts store/actions.ts store/people.ts store/boards.ts screens/hub.ts screens/settingsOrg.ts controls/LeanHub/editor.ts
preconditions: two sites, each with a department and people placed in it; a meeting board at the FIRST site; open actions that existed before this build; you are a super admin; a second person who is a site admin
steps:
1. Settings → Organisation: read the line about organisation stamps at the foot. Press "Re-stamp actions" and read the result.
2. On the first site's meeting board raise three actions: one assigned to a person at the first site, one to a person at the SECOND site, one shared by a person at each.
3. Hub → Actions → the organisation scope: choose the first site, then its department, then the second site. Read each list and its groups.
4. Choose the whole company. Read the list while it loads.
5. Settings → People: move the first site's assignee to the second site. Wait a few seconds; read both sites' scopes again.
6. Settings → Organisation: rename the second site's department and Save. Read the scope at the renamed department.
7. Edit the first site's meeting: choose another department and save. Wait a few seconds; read both departments' scopes.
8. Archive a site that has open actions; read the organisation scope picker and the whole-company scope.
expected: step 1 the line counts the open actions with no stamp or an old one ("N open actions need their organisation stamp."); the button reports "N open actions checked, N stamped" and the line then reads "Every open action is stamped with its organisation."; step 3 the first site lists the action assigned there and the shared one; under "Raised here, assigned elsewhere · 1" it lists the one handed to the second site; the first site's department lists the same only when its people are in that department; the second site lists the action assigned there and the shared one, and has no "Raised here" group; step 4 the whole-company scope paints at once with "Loading… N actions read so far" until every action is in; step 5 the moved person's action leaves the first site's scope and shows in the second's (and, raised at the first site, under its "Raised here, assigned elsewhere"); step 6 the actions show under the department's new name; step 7 the meeting's open actions show at its new department and are no longer raised at the old one; step 8 the archived site is not offered in the picker; its open actions still show in the whole-company scope, on its boards and in each person's own list. Before step 1 (rows not yet stamped) every list in step 3 is already complete: unstamped actions are found the old way

### UAT-ACT-017 — The kanban follows the PDCA state
persona: owner
modules: shared/schema/actions.ts shared/schema/actionEndorsement.ts shared/ui/actionUi.ts controls/ActionBoard/editor.ts controls/CardSettings/registry.ts cardRegistry.ts
preconditions: a meeting board and an initiative board, each with an Action card on its kanban view holding actions raised BEFORE this build: several never moved from the first column, one that was set to Check in its dialog and never dragged, one in the second column; a shared action; a closed action
steps:
1. Read the column names on both boards. Read where each old card stands and the disc on it.
2. Open a card in To do and set its PDCA state to Do; Save. Then set another to Check, and one in Doing to On hold.
3. Drag a card from Doing to To do; drag one from To do to Doing; drag one at Check from To do… (it is already in Doing) within Doing to Done and back to Doing.
4. Press ＋ Add action (the card's, then the hub's). Read the new action's state and column. Press ＋ at the head of Doing.
5. Tick a done action open again in the List view. Reopen one part of a closed shared action.
6. Beside List | Kanban | Gantt choose "By PDCA state". Read the columns. Drag a card to Check, one to Closed, one out of Closed. Switch to Gantt.
7. [Owner] In the card's settings read the Kanban grouping choices.
expected: step 1 BOTH boards read To do · Doing · Done (the initiative board with Endorse between) — the meeting board no longer reads Open · In progress; old cards that were never moved are in To do and their disc reads PLAN (they read Do before: Do was every new action's default); the card set to Check has MOVED to Doing and still reads Check; step 2 the card set to Do is in Doing; Check keeps it in Doing; On hold moves the card to To do with its pause mark; step 3 a card dropped in To do reads Plan; dropped in Doing it reads Do; a card at Check or Act keeps its mark in Doing; out of Done it takes the state of the column it lands in; step 4 a new action starts at PLAN, in To do, wherever it is raised; raised from Doing's ＋ it starts at Do; step 5 a reopened action goes back into Do, in Doing; step 6 Plan · Do · Check · Act · Closed; an action on hold stands in Plan with its pause mark, one awaiting endorsement in Closed with its marker; a drop sets the state, and the status view shows the card in the matching column; a drop in Closed is a close like any other — refused for a shared action with parts outstanding, and waiting for an endorser where the initiative asks for one; the Gantt groups its rows by state, and the SAME select is on the Gantt view (it reads "Not grouped" where the kanban reads "By status": by status the Gantt is one flat list) — a grouping chosen on either view holds on the other; step 7 By status · By PDCA state · By issue · By person

### UAT-ACT-018 — Tell the others about a comment
persona: assignee
modules: shared/ui/actionUi.ts shared/schema/actions.ts shared/ui/actionLinkProvider.ts actions/commentTell.ts actions/commentTellModel.ts main.ts
preconditions: an action on a board, assigned to the tester and one other person who has an email, raised by a third person who has an email; a second action the tester raised and holds alone; Teams available to the tester; the other two people able to say what reached them
steps:
1. Open the first action. Read the comment box. Hover "Tell the others".
2. Type a comment, tick "Tell the others", press Add. Read the new row and the tick. Type a second comment, leave the tick off, press Add.
3. Press Close, then "Keep editing". Press Save. Open the action again.
4. Ask the other assignee and the person who raised the action what reached them in Teams.
5. Edit the sent comment's wording (✎), Done, Save. Open the action again; ask the two people again.
6. Type a comment, tick "Tell the others", and press Save without pressing Add.
7. Open the second action, and then press ＋ Add action for a new one. Look for the tick in each.
expected: step 1 the comment box takes the whole width of the comments column; under it, on ONE row, "Tell the others" is a tick at the left and Add is at the right; the tick is off; its hover names the other assignee and the person who raised the action, and never the tester; step 2 the first row reads "not saved yet · the others will be told" and the tick is off again; the second row reads "not saved yet" alone; step 3 nothing is sent until Save; after it the first comment carries a faint line "Told <the two names> in Teams" and the second carries none; step 4 each got ONE Teams message naming the tester, the action and the first comment's words, with a link that opens the action's board; neither got the second comment; the tester got nothing; step 5 the comment reads "edited" and keeps its "Told …" line; nobody gets a second message; step 6 the comment left in the box is saved and sent, as the tick stood; step 7 neither has the tick: the tester is the only person on the second action, and a new action is not offered it

### UAT-ACT-019 — Closed asks on a shared action, and does the parts
persona: owner
modules: shared/ui/actionUi.ts shared/ui/closingParts.ts shared/schema/actions.ts
preconditions: an open action with three people on it and no part done; a second open action with NOBODY on it; you are not one of the three
steps:
1. Open the first action and press Closed. Read the question and press Cancel.
2. Press Closed again and answer "Complete all and close". Read the circles and the count.
3. Press Do. Read the circles and the count.
4. Press Closed and answer yes again. Press one person's circle.
5. Press Closed, answer yes, and Save. Open the action again and hover each circle.
6. Open the second action. Press Closed, then tick three people in Who. Save.
expected: step 1 Closed is not greyed; a bar inside the dialog asks "3 people have not completed their part. Complete all 3 and close?"; Cancel leaves the state and the circles as they were; step 2 the state is Closed, every circle is ticked and the count reads "3 / 3 people completed"; step 3 the state is Do and the circles are back as they were, "0 / 3": leaving Closed puts back what closing did; step 4 the pressed circle is un-ticked, the other two stay ticked, and the state goes to Do: a circle pressed by hand is a statement about that one part; step 5 the action is closed; each circle reads "Signed off by <you> for <them>" with the date; step 6 Closed is chosen with no question (nobody is on it yet); each person ticked arrives with their part done and the state STAYS Closed — until 2026-12-13 the second tick dropped it to Do and greyed Closed; saved, the action is closed with three parts done

## Journey — issue review 2026-12-17

### UAT-ACT-020 — A completion by mistake is undone exactly
persona: owner
modules: ../shared/ui/actionUi.ts ../shared/schema/actions.ts ../controls/ActionBoard/editor.ts
preconditions: an action card in its Kanban view with: an action in To do whose PDCA state is Plan; an action shared by two people where your part is the last one open; an action completed yesterday
steps:
1. Press the circle on the To do action.
2. Within a few seconds press "Undo" on the dark line that appears where the circle was.
3. Press the circle again, wait until the line has gone, then press the action's circle in Done.
4. On the shared action press the circle for your part, then Undo.
5. Press the circle on the action completed yesterday.
6. Switch to List and repeat steps 1 and 2 on a row.
expected: step 1 the action completes and moves to Done (or leaves the board where completed actions are hidden), and a line reads "Completed." with an Undo button; step 2 the action is back in To do, in Plan, in its place, with nobody's part ticked; step 3 the same: pressed again in the same sitting it goes back to To do in Plan, not to Doing; step 4 the line reads "Completed." (yours was the last part) and Undo reopens the action as it was, the other person's part still done and yours not; step 5 with nothing remembered it reopens into Doing, in Do, as before; step 6 the same on a list row. The line goes by itself after about seven seconds.

### UAT-ACT-021 — An action that needs support shows a chip
persona: owner
modules: ../shared/ui/actionUi.ts ../controls/ActionBoard/editor.ts ../shared/ui/baseCss.ts
preconditions: an action card with an open action that is overdue; the site's Flagged colour set under Settings → Priorities → Status
steps:
1. Open the overdue action, press "⚑ Flag for support" and Save.
2. Read its card in Kanban, its row in List and its line in the Gantt's list.
3. Open it, press the flag button again to take the flag off, and Save.
expected: step 2 a chip reading "⚑ Support" in the site's Flagged colour stands in the card's top row, at the start of the row's marks on the right in List, and beside the dates in the Gantt's list; the card's left edge is still red for overdue; step 3 the chip is gone everywhere.

### UAT-ACT-022 — The Who boxes on an initiative say who each person is
persona: owner
modules: improvement/binding.ts ../shared/ui/actionUi.ts ../shared/schema/people.ts screens/cardEditor.ts
preconditions: an initiative with a sponsor, an owner and a person in a role named Support; its board open at the Action Plan card; a meeting board with an action card, for step 3
steps:
1. On the initiative's Action Plan card press "+ Add action" and read the boxes under Who.
2. Tick the owner and raise the action. Open it again.
3. On the meeting board, press "+ Add action" and read the boxes under Who.
expected: step 1 each person's box carries their role on the initiative in small grey words ("Sponsor", "Owner", "Support"), in the roles' order; none is ticked, and Raise stays disabled until one is; step 2 the action is the owner's alone; nobody was added as Support by the app; step 3 the meeting's people carry no role.

### UAT-ACT-023 — A person is found by any words of their name
persona: owner
modules: shared/schema/personMatch.ts shared/ui/actionUi.ts store/people.ts priorities/dialogs.ts docs/peopleField.ts actions/message.ts screens/settings.ts
preconditions: a person in the app whose name has an apostrophe or is written "Last, First", such as "O'Brien, Ben"; a second person in the directory who is NOT in the app yet; you may add people from the directory
steps:
1. Open an action. In Who, in the search box, type the first name and the start of the last name, such as "ben ob". Clear it and type them the other way round.
2. Type the last name with no apostrophe, such as "obrien". Then with a space where the apostrophe is, "o brien".
3. Type the name exactly as it is written, comma and all. Then type the start of the person's email, such as "ben.ob".
4. Type two words for the person who is only in the directory, first name then last. Wait for the directory's line.
5. Try the same person's name in a priority's "Choose the owner", in Settings → Users, and in a document's reviewer box.
6. Type a few letters from the middle of a name, such as "rien".
expected: step 1 the person is listed both ways; step 2 listed both times; step 3 listed, as before; step 4 the directory offers the person under the app's own people, though the two words in that order are not how the directory writes the name; step 5 the same words find the same person in each place; step 6 the person is still listed, after anyone whose name starts with those letters

### UAT-ACT-024 — A link opens one action where it lives
persona: assignee
modules: links.ts actions/actionLink.ts actions/message.ts actions/commentTell.ts screens/hub.ts
preconditions: an action on a ritual board, an action on an initiative, an action on a priority and a personal action raised from the hub; for each, its link: the one a "Message about this action" carries, or the app's own address with `ltkaction=<the action's Action Id>` added, the id read from the LTK Actions table; a confidential action you are not party to, and its link
steps:
1. Open the board action's link in a new browser tab.
2. Change the action's due date in the dialog and press Save. Close the dialog.
3. Press the browser's Back.
4. Open the initiative action's link, then the priority action's, then the personal action's, each in a new tab.
5. Move the board action to another board (its Linked to box), then open its OLD link again.
6. Open the confidential action's link. Open a link whose id is made up.
7. From an action, send "Message about this action" to someone on Teams. They open the message's link.
expected: step 1 LeanBoard opens, says "Opening the action…" for a moment, then shows that action's board at its latest meeting with the action open in its dialog over the board; step 2 the dialog saves as it does anywhere and the board shows the new date; step 3 Back leads to the hub and does not reopen the action; step 4 the initiative's board, the Priorities tab and the hub in turn, each with the action open in its dialog; step 5 the action opens on the board it lives on NOW; step 6 both land on the hub with "This action is not available", in the same words, so the notice does not say whether a confidential action exists; step 7 the link opens the action itself, not only its board

## Journey — the hub's Actions tab (Ben, 2026-12-23)

### UAT-ACT-025 — The add line raises an Action with a due date, and the hub's rows are the boards' rows
persona: assignee
modules: controls/LeanHub/editor.ts controls/LeanHub/styles.ts shared/ui/actionUi.ts shared/ui/baseCss.ts
preconditions: you have open actions from a ritual board and an initiative, one of them shared with another person, one flagged for support, one that carries an Issue and an Action; an action you are named on in SUPPORT; a personal action added from this line before this change (its words are in Issue); a second person B with actions of their own
steps:
1. Home → Actions. Read the add line and its Add button. Type an action's words and press Enter with no date.
2. Pick a due date. Press Add. Read the new row and its group; open it from the row.
3. Read the rows against an Action card's List on a board: the circle, the issue, the PDCA disc, who, due, the support chip, the pencil. Read the row of the old personal action.
4. Press the circle of an action that is yours alone. Press Undo on the line that shows. Press the circle of the shared action.
5. Read the rows under "Supporting". Open My day and read "My actions".
6. Choose B in the person box. Read the add line; add an action for B with a date. Press the circle of a shared action of B's that you are not on.
7. Choose Organisation. Read the rows.
8. Narrow the window to a phone's width and read a row.
expected: step 1 Add is greyed until the line has BOTH its words and a date (resting on it says an action needs its words and a due date); Enter with no date adds nothing, puts a red edge on the date box and moves to it; step 2 the action is added under "Personal"; in the dialog the words are in ACTION, Issue is empty and Due holds the date; step 3 the hub's row is the board's row — the circle at the left, the Issue as a small capital heading over the action's words, the PDCA disc beside them, at the right the first person's name ("+1" and an "n / n done" chip when shared), "Due yyyy-mm-dd" (red when overdue), the purple "⚑ Support" chip, and a pencil; there is no checkbox and no "in 3 days" wording; the old personal action shows its words ONCE, as the row's text, with no heading over them; step 4 the action completes and leaves the list, and a line reads "Completed." with Undo; Undo puts the action back exactly as it was; the shared action's circle records YOUR part only (an outlined tick, the chip counts one more) and the action moves under "Done"; step 5 a "Supporting" row has NO circle, its words start in line with the rows above, and pressing it opens the action; My day's rows are the same rows; step 6 the placeholder names B and "→ B" follows the line; the action is added to B's list; the circle of B's shared action is dashed and does nothing (you hold no part of it), where a checkbox used to tick B's part; step 7 an organisation's rows carry the circle, as a board's do; step 8 the row is two lines — circle and words, then who, due and the pencil at the end of the second line; the pencil never sits on a line of its own

## Journey — the personal plan (Ben, 2026-12-24)

### UAT-ACT-026 — My plan: the columns, placing an action, and what nobody else sees
persona: assignee
modules: plan/model.ts plan/planView.ts plan/planCss.ts store/plan.ts controls/LeanHub/editor.ts controls/LeanHub/types.ts screens/hub.ts shared/ui/actionCard.ts
preconditions: a window at least 1,280 px wide; you have six or more open actions, one of them late, one shared with another person, one due in a month or more; a second account B who can open your actions
steps:
1. Home → Actions. Press "My plan" beside "By source" and "By person". Read the columns and where your actions stand.
2. Drag an action from Inbox onto "At desk" under Next. Drag another onto the Next column's heading. Drag a third to Waiting for and a fourth to Someday / Maybe.
3. Press the ⋮ of a card in Next: read the menu; choose another context; open it again and choose "No context".
4. Type words and a due date in the add line above the plan and press Add.
5. Press the complete circle on a card in Next; press Undo.
6. Press a card's words (not its circle or its ⋮). Change its due date in the dialog and Save.
7. Close the player, open it again, go to Actions.
8. As B: Home → Actions; choose your name in the person box. Open one of the actions you placed, from a board.
expected: step 1 the top of the tab is three rows at the left, the same in every view: whose actions (Person or Organisation, and the name) with "By source", "By person" and "My plan" beside it; the add line, no wider than the list in "By source"; then the plan's own row, the review line with "Reviewed" and "Contexts…" together (in "By source" this third row is the filter chips); pressing between "By source" and "My plan" moves none of the first two rows; five columns: Inbox and Next wide, then Waiting for, Not before and Someday / Maybe narrow, each heading with a count; every one of your open actions is in Inbox (nothing has been placed); the cards in Inbox and Next are the cards of a board's kanban (circle, PDCA disc, issue, the action, who, due, the flag and parts chips), with a ⋮ at the foot; "By source" filter chips (All, Overdue, Due today, Done) are not shown; step 2 while a card is carried every context under Next opens to a dashed box about two lines high, an empty one included (at rest an empty context is only its heading), and closes again at the drop; a column or a context is outlined while a card is over it; each card lands where it was dropped at once; under Next the card sits under "At desk", and the one dropped on the heading under "No context"; the cards in the three narrow columns are ONE line of words with the due date under it (red when late) and a ⋮; the counts follow; step 3 the menu lists Move to (Inbox, Next, Waiting for, Someday / Maybe, the current one marked), Context (your contexts and "No context", the current one marked) and "Not before…"; the card moves under the context chosen, then under "No context"; step 4 the new action appears in Inbox; step 5 the card leaves the plan and "Completed." with Undo shows; Undo puts it back in Next under the same context; step 6 the action's dialog opens, the one every card uses; after Save the card shows the new date and has not moved; step 7 the Actions tab opens on "My plan" and every action is where you left it; step 8 B sees your actions "By source" or "By person" and is offered no "My plan" for you; the action on its board shows nothing of where you placed it, its Due and Start are as they were, and its history has no entry for the placing

### UAT-ACT-027 — My plan: contexts, the not before day, the review line and raised by you
persona: assignee
modules: plan/model.ts plan/planView.ts store/plan.ts store/actions.ts
preconditions: UAT-ACT-026 done; an action of yours due in a month or more and one that is late; at least one open action you raised that is assigned to someone else, and an open action you raised and hold yourself
steps:
1. Press "Contexts…". Rename one, add "Workshop", remove one that an action carries, drag one to another place by its grip. Press Save.
2. Open "Contexts…" again, add a name already in the list, then press Cancel.
3. Drag the action due in a month onto "Not before". Type a day two weeks ahead and press Set.
4. Press the ⋮ of that card: read the menu; choose "Clear the day".
5. Drag the LATE action onto "Not before". Then press its ⋮ and read the last row.
6. Read the line above the columns. Press "Reviewed".
7. In Waiting for, press "Raised by you, held by others". Press one of its rows.
8. Narrow the window to about 800 px, then to a phone's width.
expected: step 1 the editor is a popup with Save and Cancel; the count beside a context says how many actions carry it; after Save, Next's headings are the new set in the new order; the action whose context was removed is under "No context", still in Next; step 2 "You already have a context with that name." and nothing added; Cancel changes nothing; step 3 a small box "Not before" opens against the column's heading, Set is greyed until a day after today is typed; the card moves to Not before as one line reading "Back <day>" and its due date; step 4 the menu's last rows read "Not before <day>…" and "Clear the day"; cleared, the card returns to the list it came from; step 5 the Not before column does not light for it; dropped, the card stays where it was, no box opens, and a line above the columns reads "An action that is late or due today stays on show. It cannot be put away until a day."; in its menu "Not before…" is greyed and resting on it gives the same reason (an action given a day BEFORE it became late keeps a "Not before <day>" chip and "Clear the day"); step 6 before any review the line reads "A weekly review is due" with a small GREY dot (never amber or red); after the press it reads "Reviewed today" and the button is greyed until tomorrow; no message is sent to anyone; step 7 the line shows no count until pressed; pressed, it reads "· n" and lists the actions you raised that someone else holds, each one line with who holds it and its due date and NO circle; the action you raised and hold yourself is not among them; a row opens the action's dialog; step 8 at 800 px the plan is one page: Inbox, Next (under your contexts), Waiting for, then closed lines "Not before · n" and "Someday / Maybe · n"; each action is the row of the other groupings with a button at its end naming where it stands, which opens the same menu; at a phone's width that button sits under its row

### UAT-ACT-028 — One change saves one action, others' changes stay, and a removed date stays removed
persona: assignee
modules: store/actions.ts store/mappers.ts screens/hub.ts screens/cardEditor.ts shared/schema/actions.ts controls/LeanHub/editor.ts controls/LeanHub/styles.ts
preconditions: person A with at least ten open actions of their own; two browsers, or a second person B who can open the same actions
steps:
1. As A, open Home → Actions. Scroll the list. Do the same on a phone.
2. Leave A's screen open. As B (or in the second browser) change the words and the due date of one of A's actions, X.
3. In A's screen, without reloading, tick a DIFFERENT action complete. Reload and read X.
4. In A's screen, leave it open again; as B change X's due date. As A, open X and change only its words. Save, reload, read X.
5. Open an action with a start date. Clear its start date and Save. Reload and open it.
6. Do step 2 and 3 again with A on an open Actions card of a board, not the hub.
expected: step 1 every row shows its words, who, the due date and the pencil in full, however long the list; step 3 X has B's words and date; step 4 X has A's words AND B's date; step 5 the start date is still empty; step 6 as step 3

### UAT-ACT-029 — The Actions tab is read again when you come back to it
persona: assignee
modules: actions/comeBack.ts screens/hub.ts controls/LeanHub/editor.ts
preconditions: person A with several open actions; a second browser, or a person B who can open the same actions
steps:
1. As A, open Home → Actions and leave it. As B change the words of one of A's actions, X. In A's screen press the Actions tab.
2. As B change X again. As A, go to another window for half a minute, then come back to the app without pressing anything in it.
3. As A, open another action and type in it without saving. As B change X. Leave A's window for half a minute and come back. Read what you typed, then press Close and wait five seconds.
4. As A, type words on the add line. Leave the window for half a minute and come back.
5. As A, scroll down the list. As B change an action near the end. Leave A's window for half a minute and come back.
6. As A, complete an action with its circle straight after pressing the Actions tab.
7. Do step 1 on My day (with an action due this week), in "My plan", and with the list set to another person.
expected: step 1 X has B's words within a second or two, with no reload; step 2 the same on coming back; step 3 the dialog and your words are still there, and X changes only after Close; step 4 your words are still there; step 5 the list stays where you scrolled it, with the change in it; step 6 the action stays completed; step 7 as step 1

### UAT-ACT-030 — A person's actions are looked up, and none is missing
persona: assignee
modules: store/actionPeople.ts actions/onAction.ts store/actions.ts
preconditions: person A with open actions from before v0.115.0; person B
steps:
1. As A, open the app and press the Actions tab. Compare it with the actions you know you have.
2. Close the app, wait a minute, open it again and press Actions.
3. As B, raise an action for A and a second one that A supports. As A press Actions again.
4. As B, take A off the first action. As A press Actions again.
5. As A, press Report and send a report called "Step 2 check". As a super admin, find it in Settings → Issues, export it as a PDF and read the line "actions".
expected: steps 1 and 2 show the same actions, all of them; step 3 the first is in A's list and the second under Supporting; step 4 the first is gone from A's list; step 5 the line reads "looked up"

### UAT-ACT-031 — Several actions raised in a row, with a quick due date
persona: assignee
modules: shared/ui/actionUi.ts shared/ui/actionLinkProvider.ts actions/nextMeeting.ts actions/openBoard.ts actions/quickAdd.ts shared/schema/recurrence.ts problems/problemActions.ts priorities/priorityActions.ts
preconditions: a ritual that meets on set days, its board open on a meeting; an initiative's board
steps:
1. On the meeting's board press ＋ Add action in the top bar. Read the line under Start and Due. Press each of its buttons and watch Due.
2. Press Next meeting, type an action, tick a person and press "Raise and add another". Read the title, the due date, the Action box and Who.
3. Type a second action, tick a person and press Raise.
4. Open the board's Action card and find both.
5. Press ＋ Add action, type words, tick a person, press Today, press "Raise and add another", then Cancel.
6. Do step 1 on the initiative's board and on the hub.
7. Open an action that exists.
expected: step 1 the line reads "Due" with Today, 1 week and Next meeting, each sets Due (Start is not touched), and Next meeting is the ritual's next planned day; step 2 the title reads "Raise action · 1 raised", the due date and "Linked to" are kept, Action and Who are empty; steps 3 and 4 both actions are there, each with its own words and person; step 5 the first is raised and Cancel raises nothing more; step 6 there is no "Next meeting"; step 7 there is no quick line and no "Raise and add another"

### UAT-ACT-032 — Actions by finger: the circle, and hold then drag
persona: assignee
modules: shared/interact/drag.ts shared/ui/baseCss.ts controls/ActionBoard/editor.ts controls/ActionBoard/styles.ts plan/planView.ts plan/planCss.ts
preconditions: a tablet or a touch laptop, at least 1,000 px wide, with an Action card on Kanban holding more cards than a column shows; a mouse for step 5
steps:
1. On the kanban swipe a finger up over the cards, starting on a card.
2. Hold a finger still on a card until it lifts, then move it to another column and let go.
3. Hold a card until it lifts and let go without moving. Then tap a card once.
4. Press just outside a card's complete circle, then press Undo.
5. With the mouse, drag a card to another column at once, with no hold.
6. Do steps 1 to 4 in My plan, on the Next column and on Someday / Maybe.
expected: step 1 the column scrolls and no card moves; step 2 the card lifts after about a third of a second and lands in the column; step 3 nothing moves, and the tap opens the action; step 4 the action completes and comes back, and the action does not open; step 5 as it always did; step 6 the same

### UAT-ACT-033 — Every tab is on show on a phone
persona: assignee
modules: controls/LeanHub/styles.ts controls/LeanHub/editor.ts
preconditions: a phone (or a window under 600 px wide); an action of yours that is late
steps:
1. Open the app and read the tabs at the top.
2. Press Actions, then Documents, then My day.
3. Turn the phone sideways and back.
expected: step 1 every tab is in view with nothing to swipe, on two rows (three on a very narrow phone), and Actions wears its red count; step 2 each opens with one press and its line shows which is open; step 3 the tabs are all still there

### UAT-ACT-034 — Help on Home and on an action, on a computer and on a phone
persona: assignee
modules: screens/hub.ts controls/LeanHub/editor.ts plan/planView.ts shared/ui/actionUi.ts help/help.ts help/helpEngine.ts
preconditions: some actions of yours, one of them late; a phone
steps:
1. On My day press Help. Do the same on Cadence and on Actions, then on My plan.
2. Open an action and press the "?" in its popup.
3. On the phone, press "?" at the top of My day. Tap two markers, then "Close help".
4. On the phone, open a card from a board and do the same with its "?". Then open Priorities and Documents.
expected: step 1 each tab has a list of its own; step 2 the popup's own help, with what you typed still there after it; step 3 a tap on a marker opens its words, one at a time, and every button of the top bar fits; step 4 the card's help works, and "?" is greyed on Priorities and Documents, which have a phone layout of their own; going from Documents to Improvement or Actions turns it on again

### UAT-ACT-035 — Two people tick their parts at the same moment
persona: assignee
modules: store/actions.ts shared/schema/actions.ts
preconditions: two people signed in on two computers; one action shared by the two of them and nobody else, open on both screens
steps:
1. Count down and each press the circle at the same moment.
2. Wait five seconds and look at the action on both screens.
expected: step 2 both parts are done on both screens and the action is closed

### UAT-ACT-036 — An action that could not be saved is not lost
persona: assignee
modules: actions/keepActions.ts actions/quickAdd.ts health/checkDialog.ts problems/problemActions.ts priorities/priorityActions.ts priorities/actionsTab.ts improvement/gantt.ts shared/ui/actionUi.ts
preconditions: a connection you can turn off
steps:
1. Press ＋ Add action, fill the action in, turn the connection off and press Raise.
2. Turn the connection on and press Try again in the bar at the foot of the window.
3. Turn the connection off and press the circle of one of your actions. Turn it on and press Try again.
4. On Improvement's Gantt, with the connection off, move an action's dates. Turn it on and press Try again.
expected: step 1 the bar names the action as not saved; step 2 the bar goes and the action is in your list; step 3 "Completed." does not show while it is not saved, and shows once it is; step 4 the bar names the action, and the dates move once it is saved

### UAT-ACT-037 — A comment written in your other window stays
persona: assignee
modules: shared/schema/actions.ts store/actions.ts
preconditions: the app open in two windows as the same person, with one action's dialog open in the second
steps:
1. In the first window open the same action, add a comment and Save.
2. In the second, where the comment does not show, change the due date and Save.
3. Open the action again in either window. Delete the comment, Save, and open it once more.
expected: step 3 the comment and the new date are both there, and after the delete the comment is gone

### UAT-ACT-038 — A confidential action reaches the person who must act on it
persona: owner
modules: store/actions.ts actions/endorsement.ts improvement/endorsers.ts shared/ui/actionUi.ts
preconditions: the hosted app; an initiative with "Actions need endorsement" on, with an owner (A) and a sponsor (B), and a third person (C) on its team; a fourth person (D) who may raise actions on it; two rituals, where the second has an Escalation viewer whose Source is the first and an owner (E) who is not in the first
steps:
1. As D, raise a confidential action on the initiative's board, assigned to D. Rest on Confidential in the dialog and read what it says.
2. As A, then as B, open the initiative's board. Then as C.
3. As D, complete the action. As B, open Home and find it under what awaits endorsement; endorse it.
4. Change the initiative's owner to someone else. As A, open the board again.
5. On the first ritual, raise a confidential action and flag it for support. As E, open the second ritual's Escalation viewer.
6. As the action's assignee, change its words from Home. As E, look again.
expected: step 1 the words name an initiative's owner and sponsor where it asks for endorsement; step 2 A and B see the action while it is still open, C does not; step 3 it waits for B and closes when endorsed; step 4 A no longer sees confidential actions there, and the new owner does; step 5 E sees the action; step 6 E still sees it, with the new words

### UAT-ACT-040 — "Awaiting your endorsement" lists what waits for you
persona: superadmin
modules: screens/hub.ts actions/endorsement.ts improvement/endorsers.ts
preconditions: a super admin; initiative X with "Actions need endorsement" on, whose owner and sponsor are other people; initiative Y with it on, which you own; an action on each, completed by someone who may not endorse
steps:
1. Open Home, Actions. Read "Awaiting your endorsement".
2. Open X's board and read its band. Endorse the action there.
expected: step 1 Y's action is listed and X's is not; step 2 X's board still says an action awaits endorsement, and an administrator can endorse it or send it back there

### UAT-ACT-039 — A save that is waiting says so
persona: assignee
modules: prompts.ts
preconditions: the hosted app, on a card you may change
steps:
1. Turn the connection off. Change the card and wait ten seconds.
2. Turn the connection on before a minute has passed.
3. Do step 1 again, and leave the connection off until the line changes.
expected: step 1 a line at the foot says the card is still being saved and to keep the window open; step 2 the line goes and the change is there after a reload; step 3 the line becomes "Not saved" with "Try again"
