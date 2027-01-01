# Help — Meeting cards
prefix: card

The callouts of a card's OWN SCREEN: the meeting, metric and reference
cards (the problem-solving and planning charts are in tools.md). Which
card opens which is app/src/cardHelp.ts. Every card ends with
the frame round it, "### use shared.cardframe", written in shared.md. The format, the
writing standard and `{label}` are as in priorities.md. A line that
begins ">" is a note, not words.

A change to a card updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## card.agenda — Agenda
covers: controls/AgendaCard/editor.ts

### card.agenda.section — A part
The card runs a meeting in three parts: what to prepare, the agenda and what comes out. Press a heading to fold it.

### card.agenda.section.count — The count
This counts what is ready. On the agenda it adds up the minutes.

### card.agenda.section.add — {label}
at: right
Press this to add a line to this part.

### card.agenda.tick — The circle
Press the circle when the line is complete. Press it again to undo that.

### card.agenda.item — An agenda item
Each row is one item to talk about. Press it to change it.

### card.agenda.item.grip — The handle
at: left
Drag this to change the order of the agenda.

### card.agenda.item.mins — Its time
at: top
This is the time the item should take.

### card.agenda.item.actions — Its actions
at: right
The number counts the actions on this item. Press it to see them, or to raise the first one.

### use shared.cardframe

## card.agenda.edit — An agenda item
covers: controls/AgendaCard/editor.ts

### card.agenda.edit.prompt — {label}
The prompt shows under the item, to guide the talk in the meeting.

### card.agenda.edit.who — Who
Choose everyone who leads this item. You can also type the name of a person who is not on the list.

### card.agenda.edit.links — {label}
Press this to add a page or a file that the item needs.

### card.agenda.edit.actions — Its actions
These are the actions raised on this item. A new one starts with the people of the item.

## card.trend — KPI trend
covers: controls/KpiTrendCard/editor.ts cardRegistry.ts

### card.trend.chart — The chart
The chart shows one metric over time. Each reading sits at its date, so a missed period leaves a space.

### card.trend.update — {label}
Press this to type readings, the plan and the limits, period by period.

### card.trend.plan — The plan
The long dashes show the plan. The number is the plan of the latest reading.

### card.trend.forecast — The forecast
The dotted line shows what you expect to happen.

### card.trend.limit — The limits
USL and LSL are the upper and lower limits. A reading beyond one shows as a larger red dot.

### card.trend.zone — The colour behind
The colour behind the chart shows where a reading is inside the limits, and where it is beyond them.

### card.trend.state — A choice
Each band is one choice, in the colour of its state. The line shows which choice each period had.

### card.trend.dot — A reading
Each dot is one reading. Press it to see its actions, or to raise one.

### card.trend.ring — A ring
at: bottom
A ring marks a reading that has open actions.

### use shared.cardframe

## card.metrics — Metrics
covers: improvement/metricsCard.ts controls/KpiTrendCard/editor.ts

> Each chart is the KPI trend card's own (KpiTrendCard/editor.ts puts
> this card's names on its parts beside its own).

### card.metrics.chart — A metric
Each chart is one metric over time. Press the chart to open it large.

### card.metrics.chart.update
at: right
same: card.trend.update

### card.metrics.chart.plan
same: card.trend.plan

### card.metrics.chart.limit
same: card.trend.limit

### card.metrics.chart.dot
same: card.trend.dot

### card.metrics.chart.ring
at: bottom
same: card.trend.ring

### card.metrics.chart.stale — No recent reading
This metric has had no reading for the time shown here.

### use shared.cardframe

## card.sqdpc — SQDPC
covers: controls/SqdpcCard/editor.ts

### card.sqdpc.letter — A letter
Each letter is one topic, and its squares are the days of the month. The month is the month of the meeting.

### card.sqdpc.letter.day — A day
Press a day to give it the next rating. The press after the last rating clears it, and a long press raises an action.

### card.sqdpc.letter.shift — Day and night
The top left half is the day shift, and the bottom right half is the night shift. Press a half to give it the next rating.

### card.sqdpc.letter.today — Today
at: right
The outline marks today.

### card.sqdpc.letter.spare — A spare square
at: bottom
These squares only complete the shape of the letter. They are not days.

### card.sqdpc.key — The key
The key names each rating and counts it for the month.

### use shared.cardframe

## card.conditions — Winning conditions
covers: controls/ConditionsCard/editor.ts

### card.conditions.condition — A condition
Each row is one thing that must be right for the team to win.

### card.conditions.period — A period
Each column is one day or one week. The card shows the last seven.

### card.conditions.now — This meeting
at: right
The coloured heading is the day or week of this meeting.

### card.conditions.cell — A cell
Press a cell to mark it good, and again to mark an issue. A third press clears it, and a long press raises an action.

### card.conditions.shift — Day and night
at: right
The top left half is the day shift, and the bottom right half is the night shift.

### card.conditions.key — The key
The key gives the colours of a good mark and an issue. An empty cell has no mark yet.

### use shared.cardframe

## card.advanced — Advanced winning conditions
covers: controls/AdvancedConditions/editor.ts conditions/advancedCard.ts

### card.advanced.step — The arrows
The arrows move back and forward one day or shift, or one week on a weekly card. With the fields hidden, they move further.

### card.advanced.back — {label}
Press this to go back to the day and shift of the meeting.

### card.advanced.old — An older day
You can change the last seven columns. An older one is for reading only.

### card.advanced.history — {label}
Press this to switch between the fields and the last seven days.

### card.advanced.fields — {label}
Press this to hide the fields or bring them back. Without them, the card has room for more days.

### card.advanced.day — A day
Each heading is one day, or one week by its Monday. Press it to show that day or week.

### card.advanced.crew — Who is on
This shows the shift these lines cover, and the crew on it.

### card.advanced.cell — A small cell
Each small cell is the mark of one day or week. Press it to show that one, or hold it to raise an action.

### card.advanced.split — Day and night
at: bottom
same: card.conditions.shift

### card.advanced.mark — The wide cell
Press it for the next mark; the press after the last one clears it. Where it holds a number, press it to type the figure.

### card.advanced.field — A field
A field holds what people write for the day or shift. Press it to change it.

### card.advanced.field.since — Carried forward
at: bottom
This value comes from an earlier day. It carries forward until someone changes it.

### card.advanced.key — The key
The key names each mark.

### use shared.cardframe

## card.links — Links
covers: controls/LinksCard/editor.ts

### card.links.folder — The working folder
This is the folder that holds the files of this work. It always stays at the top.

### card.links.link — A link
Each row is one link. Press its name to open it in a new tab.

### card.links.link.edit — {label}
at: right
Press this to change the link or remove it.

### card.links.contents — {label}
at: bottom
Press this to list what the folder holds, without leaving the card.

### card.links.sharing — A sharing link
The card cannot list the contents of a sharing link. Point at this to read how to change that.

### card.links.address — The address
Paste the address here. The title fills itself in while it is empty.

### card.links.grouping — The group
Type the same group name on several links to keep them together.

### card.links.add — {label}
Press this to add a link.

### use shared.cardframe

## card.capture — Capture table
covers: controls/CaptureCard/editor.ts controls/CaptureCard/addRow.ts

### card.capture.empty — Nothing here yet
This table holds what people write down in the meeting. Press here to type the first row.

### card.capture.table — The table
This table holds what people write down in the meeting.

### card.capture.head — A column heading
Press a heading to sort the table by it. A second press turns the order round, and a third puts it back.

### card.capture.row — An entry
Each row is one entry. Press it to change it.

### card.capture.row.name — A fixed row
at: left
Whoever set up the card chose these names. Each name has one row.

### card.capture.add — The add row
Type a new entry in this row. Enter adds it, and Escape empties the row.

### use shared.cardframe

## card.list — Capture list
covers: controls/CaptureList/editor.ts capture/listCard.ts

### card.list.table — The list
This list keeps growing from meeting to meeting. The newest entry comes first.

### card.list.add — The add row
same: card.capture.add

### card.list.row — An entry
Each row is one entry. Press it to change it or delete it.

### card.list.all — {label}
The card shows only the newest entries. Press this to see and search all of them.

### card.list.search — Search
Type here to find an entry. The list narrows as you type.

### card.list.newest — {label}
Press this to go back to the newest entries.

### use shared.cardframe

## card.rollup — Capture rollup
covers: controls/CaptureRollup/editor.ts

### card.rollup.table — The table
This table gathers the entries of capture cards on other boards. Refresh, in the ⋮ of the card, reads them again.

### card.rollup.flag — The flag
This column marks the entries that someone flagged on their own card.

### card.rollup.col — A column
Each column gathers the columns of that name from every linked card.

### card.rollup.row — An entry
Press a row to read the whole entry. Some cards also let you change it, and the change goes back to its own board.

### card.rollup.row.source — Its board
This names the board the entry comes from. It can also show the date of the meeting.

### card.rollup.errors — Cards that failed
These cards could not load. The table shows the others.

### use shared.cardframe

## card.canvas — Canvas
covers: controls/CanvasCard/editor.ts controls/CanvasCard/display.ts

### card.canvas.missing — Still to complete
This counts and names the fields that still need an answer.

### card.canvas.field — A field
Each box holds one part of the page. Whoever set up the card chose the boxes.

### card.canvas.field.required — Needs an answer
at: top
The page is complete only when every field with this sign has an answer.

### card.canvas.field.linked — A linked field
at: right
This field shows the initiative's own data, so the two always say the same.

### card.canvas.field.type — Write in it
at: bottom
Press here to write. The card saves when you leave the box, and Escape keeps the old words.

### card.canvas.stars — The stars
Press a star to set the rating. The same star again clears it.

### card.canvas.ticks — A checklist
Press an item to tick it. Press beside the items to add or change them.

### card.canvas.rows — A small table
Press a row to change it. Press beside the rows to add one.

### use shared.cardframe

## card.canvasroll — Canvas rollup
covers: controls/CanvasRollup/editor.ts

### card.canvasroll.table — The table
This table puts canvas cards from other boards side by side. Refresh, in the ⋮ of the card, reads them again.

### card.canvasroll.col — A column
Each column shows the field of that name from every card. A dash means that a card has no such field.

### card.canvasroll.row — A canvas card
Each row is one canvas card.

### card.canvasroll.row.plan — Its name and board
at: left
Press the name to read the whole card in a popup.

### card.canvasroll.row.cell — A value
at: right
Press a value to change it. The change goes back to its own board.

### card.canvasroll.notes — Left out
These cards are empty, or they could not load.

### use shared.cardframe

## card.actions — Actions
covers: controls/ActionBoard/editor.ts improvement/gantt.ts

> The board's own action card: the same pieces as on a priority
> (shared.md), only those a meeting board draws.

### card.actions.board — The action card
This card gathers the actions of a whole board, whichever card raised them.

### use shared.actions.views

### use shared.actions.group

### use shared.actions.completed

### use shared.gantt.range

### use shared.gantt.more

### use shared.actions.add

### card.actions.narrow — Only a list
The kanban and the Gantt need more width. The card shows its list until it has the room.

### use shared.actions.col

### use shared.actions.card

### use shared.actions.hidden

### use shared.actionrow

### use shared.gantt.today

### use shared.gantt.row

### card.actions.bar — Moving the dates
in: shared.gantt.row
same: card.gantt.bar

### use shared.cardframe

## card.escalation — Escalations
covers: controls/EscalationViewer/editor.ts

### card.escalation.group — Where they come from
Each heading names the card that raised the actions under it. Press it to fold them.

### card.escalation.group.count — Still open
at: right
This counts the actions that are still open.

### card.escalation.item — A flagged action
Someone flagged this action for support, so it shows here for your meeting.

### use shared.actionrow.done

### use shared.actionrow.who

### use shared.actionrow.due

### use shared.actionrow.edit

### card.escalation.ack — {label}
Press this to say that your meeting has seen the action.

### card.escalation.seen — Acknowledged
This names who acknowledged the action, and when. Press it to take that back.

### card.escalation.comment — Comments
Press this to add a comment. It stays with the action.

### use shared.cardframe

## card.problems — Problems
covers: problems/problemCard.ts

### card.problems.count.filtered — Filtered
at: right
This card shows only some of the problems. The filters are in its settings.

### card.problems.closed — {label}
Press this to search the closed problems.

### card.problems.add — {label}
Press this to raise a problem. It goes on this organisation's list.

### card.problems.row — A problem
Each row is one open problem, in the order you work on them. Press it to open it.

### card.problems.row.place — Where it sits
at: bottom
This mark names the team on the problem, who has it now, or where it came from.

### card.problems.row.contain — Containment
at: top
Containment is what you do now to limit the harm.

### card.problems.row.counter — Countermeasure
at: top
The countermeasure stops the problem from coming back.

### card.problems.row.due — Due
at: top
This is the day the problem is due. It turns red when it is late.

### card.problems.row.status — Its status
at: bottom
The disc fills as the problem moves through Plan, Do, Check and Act. A problem on hold waits in the backlog.

### card.problems.row.flag — The flag
at: top
A flag asks the level above for support. This shows whose flag it is, or where it went.

### card.problems.row.ack — {label}
at: bottom
Press this to say that your organisation has seen the flag.

### card.problems.row.menu — A problem's ⋮
at: right
This menu moves the problem up, down or to the backlog. With a mouse, you can drag the row instead.

### card.problems.backlog — The backlog
The backlog holds open problems that nobody works on this week. Press it to open the list.

### use shared.cardframe

## card.problems.edit — A problem
covers: problems/problemDialog.ts problems/problemHead.ts problems/problemActions.ts

### card.problems.edit.flag — {label}
Press this to ask the level above for support. The problem then shows on its list as well as yours.

### card.problems.edit.more — The problem's ⋮
This menu gives the problem to an organisation below. It also makes it an initiative, when it needs a bigger plan.

### card.problems.edit.flagged — How far it went
This line names each level the flag reached, the support you need, and who acknowledged it.

### card.problems.edit.onward — {label}
Press this to ask for support one more level up.

### card.problems.edit.clear — {label}
Press this when the support has come, or when nobody needs it now.

### card.problems.edit.contain — Containment
same: card.problems.row.contain

### card.problems.edit.actions — Its actions
These actions belong to the part above them. The ⋮ of one moves it to the other part.

### card.problems.edit.counter — Countermeasure
same: card.problems.row.counter

### card.problems.edit.raised — Raised
This is the day someone found the problem. It can be earlier than today.

### card.problems.edit.status — Status
People set the status by hand. On hold puts the problem in the backlog, and Closed moves it to the past problems.

### card.problems.edit.updates — Updates
Each update keeps its writer and its date. The latest one shows on the card.

## card.problems.assign — Assign a problem
covers: problems/assignDialog.ts

### card.problems.assign.to — Assign to
The problem goes to this organisation at once. Your list still shows it, so you can follow it.

### card.problems.assign.note — Note
The note says why. It becomes an update on the problem.

### card.problems.assign.who — Who
You can leave the owner empty. The list there then shows “No owner yet”.

### card.problems.assign.save — {label}
Press this to give the problem away. The app then offers a message to its new owners.

## card.problems.initiative — Make it an initiative
covers: problems/makeInitiative.ts improvement/initiativeForm.ts

> The two steps of a new initiative (improvement.md, imp.create), with
> the form filled from the problem.

### card.problems.initiative.template
same: imp.create.template

### card.problems.initiative.final — One way only
An initiative cannot become a problem again.

### use shared.initform

### use shared.metrics

### use shared.initend

### card.problems.initiative.make — {label}
Press this to create the initiative. The problem's actions move to its board.

## card.messages — Messages
covers: messages/messageCard.ts messages/cells.ts

### card.messages.old — {label}
Press this to find the messages that have left the card.

### card.messages.add — {label}
Press this to write a message for this organisation. You can then send it down to the levels below.

### card.messages.own — Your own sign-off
This column is the sign-off of this organisation itself.

### card.messages.branch — One level down
Each of these columns is one organisation below, together with everything under it.

### card.messages.row — A message
Each row is one message to pass on to your people. Press it to read it.

### card.messages.row.due — Due
at: left
Everyone should pass the message on and sign off by this day. It turns red when the day is past.

### card.messages.row.starts — Not started yet
at: top
The message starts on this day. Nobody has to sign off before then.

### card.messages.row.questions — Open questions
at: bottom
These questions still need an answer. Open the message to answer them.

### card.messages.row.sign — {label}
Press this when your people have heard the message.

### card.messages.row.cell — Who has signed
This shows how many have signed off, and the bar fills as they do. Press it to see who, and who is late.

### use shared.cardframe

## card.messages.edit — One message
covers: messages/messageDialog.ts messages/threadPanel.ts

### card.messages.edit.send — {label}
Press this to choose which organisations below also get the message.

### card.messages.edit.more — The message's ⋮
This menu ends the message, or brings an ended one back.

### card.messages.edit.starts — Starts
Other organisations see the message from this day.

### card.messages.edit.due — Due
Everyone should sign off by this day. A team on a roster has until after its next shift.

### card.messages.edit.scope — Whose entries
Everyone shows all the entries. This branch shows only those above and below your organisation.

### card.messages.edit.ask — Say something back
Choose Question to ask something, or Feedback to pass on what people say.

### card.messages.edit.entry — An entry
Each entry is one question or one piece of feedback. The answers sit under the question.

### card.messages.edit.entry.answer — {label}
at: bottom
Press this to answer the question.

### card.messages.edit.sign — {label}
same: card.messages.row.sign

### card.messages.edit.both — {label}
This saves the message, then asks which organisations below should get it.

## card.messages.signed — Who has signed off
covers: messages/branchList.ts messages/overdue.ts

### card.messages.signed.row — An organisation
Each row is one organisation that should pass the message on.

### card.messages.signed.row.tick — The circle
at: left
Press an empty circle to sign off for that organisation. Press a full one to take the sign-off back.

### card.messages.signed.row.words — How it stands
at: top
This says who signed off and when. It can also say that a team is overdue, or when its next shift is.

### card.messages.signed.row.note — {label}
at: right
Press this to write what people said. It joins the feedback on the message.

## card.messages.send — Send a message down
covers: messages/sendDialog.ts

### card.messages.send.everyone — {label}
Tick this to send the message to every organisation below.

### card.messages.send.tree — The organisations
Tick each organisation that should get the message. A tick on one also takes in everything under it.

### card.messages.send.count — The count
This counts the organisations you chose. You cannot take out one that a higher level sent the message to.

### card.messages.send.go — {label}
Press this to send the message. The app then offers to tell the people who own the next level down.

## card.embed — Embedded page
covers: controls/EmbedCard/editor.ts

### card.embed.page — The page
The card shows a live page, such as a Power BI report. You can work in it as in a browser.

### card.embed.actions — {label}
Press this to see the actions on this page, or to raise one.

### card.embed.pop — Its own window
Press this to show the page in its own window, for a second screen.

### card.embed.open — In a new tab
Press this to open the page in a new tab. Use it when the page does not show in the card.

### card.embed.refresh — Refresh
Press this to load the page again.

### card.embed.window — {label}
This page always opens in a window of its own. Press this to open that window or find it again.

### card.embed.blocked — Not showing?
The browser can stop a Power BI page from showing in a card. This line offers its own window and explains the fix.

### card.embed.notes — The comments
Write what you see on the page under each heading. The card saves as you type.

### use shared.actionrow.done

### use shared.actionrow.who

### use shared.actionrow.due

### use shared.actionrow.edit

### use shared.cardframe

## card.linked — Linked card
covers: cardRegistry.ts linkTitle.ts

### card.linked.view — Another board's card
This is a card from another board, for reading only. Its title names that board and the date of the meeting.

### card.linked.open — {label}
Press this to go to the board that holds the card. You can change the card there.

### card.linked.missing — Nothing to show
The card says here why it cannot show the other card.

### use shared.cardframe

## card.docs — Standard documents
covers: docs/docsCards.ts docs/registerCells.ts docs/listView.ts

### card.docs.list — The documents
This list shows the documents that match the card's settings. The one that changed last comes first.

### card.docs.row — A document
Each row is one document. Press it to read it.

### card.docs.row.status — Its status
at: top
An outline means that the document has approval. A filled colour marks any other status.

### card.docs.row.revises — A new revision
at: bottom
This document is the next revision of the approved version named here.

### card.docs.row.lock — Checked out
at: right
This names the person who works on the document now.

### use shared.cardframe

## card.dochealth — Document health
covers: docs/docsCards.ts

### card.dochealth.overdue — Overdue
This counts the documents with a review date in the past.

### card.dochealth.soon — Due soon
This counts the documents with a review soon. The label says how many days ahead the card looks.

### card.dochealth.row — A document
Each row is one document that needs a review. Press it to open the document with its details.

### card.dochealth.row.state — Its state
at: left
This says if the review is overdue or due soon. The line beside it gives the owner and the date.

### card.dochealth.more — The rest
The card lists the first eight. The Documents tab holds the others.

### use shared.cardframe

## card.priorities — Priorities
covers: priorities/prioritiesCard.ts priorities/prioritiesScreen.ts

> The Priorities matrix (priorities.md) inside a meeting: the same
> tiles, without its toolbar.

### card.priorities.whose — Whose priorities
This names the year and the organisation. In a meeting, the date of the meeting sets the year.

### card.priorities.focus — {label}
Press this to switch between the pillars of this meeting's topic and every pillar.

### card.priorities.pillar
same: pri.matrix.pillar

### card.priorities.key
same: pri.matrix.key

### card.priorities.tile
same: pri.matrix.tile

### card.priorities.tile.edge
at: left
same: pri.matrix.tile.edge

### card.priorities.tile.circles
same: pri.matrix.tile.circles

### card.priorities.tile.menu
at: right
same: pri.matrix.tile.menu

### use shared.cardframe

## card.gantt — Initiatives Gantt
covers: improvement/ganttCard.ts improvement/gantt.ts

### card.gantt.views — List and Gantt
Press one to change how the card shows the actions.

### card.gantt.who — The people filter
same: shared.actions.who

### card.gantt.completed — {label}
Turn this on to show completed and cancelled actions too.

### use shared.gantt.range

### use shared.gantt.more

### card.gantt.priority — A priority
This heading is one priority, with its initiatives under it. Press it to fold them.

### card.gantt.initiative — An initiative
Each of these rows is one initiative, and its coloured edge shows how it is going. Press it to see its actions.

### card.gantt.summary — All its actions
This bar covers all the actions of a folded initiative. It takes the colour of the one that is worst.

### use shared.gantt.stage

### use shared.gantt.today

### use shared.gantt.row

### card.gantt.bar — Moving the dates
in: shared.gantt.row
Drag the bar to move both dates. Drag one end to change only that date.

### card.gantt.diamond — A diamond
in: shared.gantt.row
A diamond marks an action with no start date. Give it one to turn it into a bar.

### card.gantt.key — The key
The key names each colour and mark, and gives the dates on show.

### use shared.cardframe
