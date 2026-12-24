# Help — Priorities
prefix: pri

The callouts of the Priorities tab. A "##" is a screen or a popup, a
"###" is one callout, and their order here is their numbering on
screen. The words follow the writing standard in
docs/help-callouts-plan-2026-12-17.md: short sentences, one instruction
to a sentence, the active voice, and the app's own word for each thing.
"{label}" is filled with the text of the control itself.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## pri.matrix — The Priorities matrix
covers: priorities/prioritiesScreen.ts

### pri.matrix.year — The year
This is the year on screen. Press it to choose another year.

### pri.matrix.org — Whose priorities
These names show whose priorities are on screen. Press one to go up, or the last one to switch.

### pri.matrix.awaiting — {label}
Priorities proposed or cascaded to this organisation wait for an answer. Press this to go to them.

### pri.matrix.description — {label}
Turn this on to show the short description on each tile.

### pri.matrix.objectives — {label}
Turn this on to show each priority's objectives as small charts.

### pri.matrix.summary — {label}
This shows one pillar at a time, for a meeting. It gives each priority's status, initiatives and key metrics.

### pri.matrix.add — {label}
Press this to add a priority to this organisation.

### pri.matrix.health — {label}
Press this to start a maturity check of one sub-pillar.

### pri.matrix.more — The ⋮ menu
This menu holds Status, Show and Share. A site's admin also names the site's pillars here.

### pri.matrix.pillar — A pillar
Each pillar has one header. Press it to show only that pillar.

### pri.matrix.sub — A sub-pillar
Each column is one sub-pillar. Point at a name the site gave it to see the company's name.

### pri.matrix.key — The status key
The key names the three status colours.

### pri.matrix.tile — A priority
Each tile is one priority. Press it to open it.

### pri.matrix.tile.edge — The coloured edge
at: left
The edge shows how the priority is going. Nobody sets it by hand.

### pri.matrix.tile.statement — The statement
at: top
This line says what the priority is.

### pri.matrix.tile.desc — The short description
at: bottom
One short paragraph says what the priority means here.

### pri.matrix.tile.circles — The three circles
The circles count its initiatives: on track, needing support and off track. Point at them to read why.

### pri.matrix.tile.charts — The charts
Each small chart is one objective over the year in view. The line under it gives the latest reading and the plan.

### pri.matrix.tile.menu — A tile's ⋮
at: left
This menu adds an action, or moves the priority up or down.

### pri.matrix.zone — Waiting for a decision
Priorities that wait for a decision sit in these rows. Press a row's name to fold it.

### pri.matrix.waiting — A waiting priority
Each dashed tile is a priority that waits for an answer. Press it to open it.

### pri.matrix.held — On hold
at: right
This one is on hold. Point at it to read why.

### pri.matrix.linkask — Asking to link
Someone asks to link this initiative to one of your priorities. Press the tile to open the priority.

### pri.matrix.linkask.approve — {label}
Press this to link the initiative to the priority.

### pri.matrix.linkask.decline — {label}
Press this to refuse the link. You can give a reason.

### pri.matrix.ended — Ends before this year
This priority's planned end is before the year on screen.

### pri.matrix.ended.extend — {label}
Press this to carry the priority into the year on screen.

### pri.matrix.unplaced — Unplaced
These priorities have a sub-pillar that this year does not use.

### pri.matrix.placeunder — {label}
Press this to choose a sub-pillar of this year for the priority.

## pri.popup — A priority
covers: priorities/lifecycle.ts priorities/measuresTab.ts priorities/dialogs.ts

> The popup is ONE surface (stage 1 walk, item 1): its header's callouts
> first, then each tab's. Only the things on the screen show, so a tab's
> callouts appear when that tab is in front.

### pri.popup.pillar — The pillar
This shows the pillar and the sub-pillar of the priority.

### pri.popup.statement — The statement
This line says what the priority is.

### pri.popup.desc — The short description
One short paragraph says what the priority means here.

### pri.popup.standing — Where it stands
This line says where the priority stands, and who can answer it.

### pri.popup.facts — The facts
at: left
This line gives the organisation, the year, the owner and the primary initiative.

### pri.popup.attach — Attachments and links
This counts the priority's attachments and links. Press it to go to them on the Details tab.

### pri.popup.decline — {label}
Press this to decline the priority, and say why.

### pri.popup.hold — {label}
Press this to put your answer on hold, and say why.

### pri.popup.customise — {label}
Press this to accept it reworded for this organisation. It stays linked to its parent.

### pri.popup.accept — {label}
Press this to take the priority on.

### pri.popup.addaction — {label}
Press this to raise an action on the priority itself.

### pri.popup.addinit — {label}
Press this to start an initiative under this priority.

### pri.popup.reopen — {label}
Press this to make the priority active again.

### pri.popup.again — {label}
Press this to propose the priority again.

### pri.popup.adopted — The ⋮ menu
This menu customises the priority for this organisation, or drops it.

### pri.popup.complete — {label}
Press this to close a priority that has reached its end. It asks why.

### pri.popup.more — The ⋮ menu
This menu archives or deletes the priority. It can also move it back to proposed.

### pri.popup.tabs — The tabs
at: left
Each tab shows one part of the priority. Press a tab to open it.

> The Initiatives tab.

### pri.popup.init.part — Your part
This counts your organisation's initiatives under this priority. Tick Show all to see every one.

### use shared.inithead

### use shared.initrow

### pri.popup.init.star — The star
in: shared.initrow
The star marks the primary initiative. Its charter and metrics lead this priority.

### pri.popup.init.menu — The row's ⋮
in: shared.initrow
This menu opens the initiative, edits its details, duplicates it, flags it or archives it.

### pri.popup.init.keyline — Metrics on the tile
This line says which key metrics show on the priority's tile.

### pri.popup.init.primary — The primary initiative
This line names the primary initiative when the list does not show it.

### pri.popup.init.hidden — Confidential initiatives
The list leaves out initiatives that you cannot see. This line counts them.

> The Actions tab: the boards' own action card.

### use shared.actions

### use shared.actionrow

### use shared.gantt

> The Updates tab (the primary initiative first, then the others) and the Charter tab, which shows the primary initiative's.

### pri.popup.primary.name — Whose it is
What this tab shows belongs to the primary initiative. This line names that initiative.

### pri.popup.primary.open — {label}
Press this to open the initiative's board.

### pri.popup.com.stale — Updates overdue
This warns that nobody has written an update for some time.

### pri.popup.com.add — {label}
Press this to write an update on the initiative. You can ask for support in the same step.

### pri.popup.com.latest — The latest update
The latest update leads. It gives who wrote it and when.

### pri.popup.com.earlier — Earlier updates
Earlier updates follow the latest one.

### pri.popup.updates.said — Said on its actions
These are the recent comments on the initiative's actions. The newest comment is first.

### pri.popup.updates.other — Another initiative
Each other initiative follows, with its latest update. Open its board to write an update.

### pri.popup.charter — The charter
This is the initiative's charter. People change it on the initiative's board.

> The Objectives tab.

### pri.popup.obj.charts — The charts
Each chart is one measure of the priority. It shows its readings against its plan.

### pri.popup.obj.gone — A lost measure
This says that a measure has lost its metric or its initiative.

### pri.popup.obj.edit — {label}
Press this to change the priority's measures. Press it again to go back to the charts.

### pri.popup.obj.span — The chart span
Set the dates the charts run between, for everyone. Press ✕ to go back to the usual view.

### pri.popup.obj.spannote — A chosen span
Someone set the dates these charts run between.

### pri.popup.obj.add — {label}
Press this to add a measure. A priority shows four measures at most.

### pri.popup.obj.row — A measure
Each row is one measure, with its plan and its latest reading.

### pri.popup.obj.row.source — Where its readings live
This names the initiative that holds the readings. Press it to open that initiative.

### pri.popup.obj.row.menu — The row's ⋮
This menu moves the measure up or down, or removes it.

### pri.popup.obj.choice — A metric to choose
Each line is a metric of one of the priority's initiatives. Press one to add it.

### pri.popup.obj.ownadd — {label}
Press this to define a measure that the priority keeps itself.

### pri.popup.obj.own — Its own measures
The priority's own measures and their readings sit here.

> The metric editor under them is the one an initiative's form uses.

### use shared.metrics

> The Details tab.

### use shared.fields

### pri.popup.det.attach — Attachments and links
Files and links that belong to the priority sit here.

### pri.popup.det.save — {label}
Press this to save every change on this tab. It stays grey until something changes.

> The Cascade tab.

### pri.popup.cas.from — Where it came from
This says whether the priority came from one above. Press that one's name to open it.

### pri.popup.cas.parent — {label}
Press this to make the priority part of one set above or beside this organisation.

### pri.popup.cas.unlink — {label}
Press this to make the priority stand alone again.

### pri.popup.cas.org — An organisation
Each row is one organisation that can take this priority.

### pri.popup.cas.org.tick — Its tick
Tick an organisation to send it the priority. Untick it to take the priority back; the organisation keeps what it has.

### pri.popup.cas.org.answer — Its answer
This shows the organisation's answer: pending, accepted, customised, on hold or declined.

### pri.popup.cas.org.version — Its own version
An organisation that customised the priority has its own version. Press it to open that version.

### pri.popup.cas.send — {label}
Press this to send to the organisations you ticked, and to take back from those you unticked.

> The History tab.

### pri.popup.his.entry — An entry
Each line is one change to the priority. It gives the day, the change and who made it.

### pri.popup.his.notes — The notes
The priority's notes follow its history.

## pri.add — Adding a priority
covers: priorities/dialogs.ts

### use shared.addmode

### use shared.fields

### pri.add.defaults — What is filled in
This line shows the owner and the years the priority gets. You change them on Details after you save.

### pri.add.save — {label}
Press this to save the priority. If you cannot approve it yourself, it waits in the Proposed row.

## pri.pull — Taking a priority from above
covers: priorities/lifecycle.ts

### use shared.addmode

### pri.pull.search — Search
Type here to find a priority among those above.

### pri.pull.item — A priority from above
Each line is one priority set above this organisation. Press one to choose it.

### pri.pull.item.here — Here already
This says that the organisation already has a version of that priority.

### pri.pull.adopt — {label}
Press this to take the priority in its own words.

### pri.pull.custom — {label}
Press this to take it reworded for this organisation. It stays linked to its parent.

## pri.summary — The executive summary
covers: priorities/walk.ts

### pri.summary.where — Where you are
This names the year, the organisation and the sub-pillar on this page.

### pri.summary.pages — The pages
Each dot is one page of the summary. Press a dot to go to that page.

### pri.summary.all — {label}
Press this to open or close every priority on this page.

### pri.summary.exit — {label}
Press this to go back to all pillars.

### pri.summary.step — PREV and NEXT
Press these to move one page back or forward.

### pri.summary.card — A priority
Each card is one priority. Its coloured edge shows how it is going.

### pri.summary.card.name — Its name
Press the name to open the priority.

### pri.summary.card.owner — Its owner
This names the owner of the priority.

### pri.summary.card.inits — Initiatives
same: pri.matrix.tile.circles

### pri.summary.card.actions — Priority actions
These circles count the priority's own actions: done, future and late.

### pri.summary.card.metrics
same: shared.initrow.metrics

### pri.summary.card.menu — The card's ⋮
same: pri.matrix.tile.menu

### pri.summary.card.open — Show its initiatives
Press this to show the priority's initiatives under it.

### pri.summary.card.part
same: pri.popup.init.part

### use shared.inithead

### use shared.initrow

### pri.summary.last — The last page
This page lists the priorities that wait for this organisation's answer.
