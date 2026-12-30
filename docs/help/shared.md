# Help — pieces written once
prefix: shared

A piece of the screen that is one piece of code, drawn on several
screens, has its callouts here and names its own parts in its own code
(stage 1 walk, item 3: "written once, the same in all three places").
A screen takes a piece with one line in its own file, a "###" heading
that reads "use shared.initrow", which brings that callout and every
part of it. The "##" lines below
only group the pieces. The writing standard and `{label}` are as in
priorities.md. Run `npm run help` (from app/) after editing this file.

## shared.rows — An initiative's row
covers: improvement/initiativeRow.ts

### shared.inithead — The columns
These headings name the columns. Done, Future and Late sit over the three action circles.

### shared.initrow — An initiative
Each row is one initiative. Press it to open its board.

### shared.initrow.status — Its status
The coloured edge and the tag show how the initiative is going.

### shared.initrow.why — The reasons
Press this to read why the initiative has its status.

### shared.initrow.owner — Its owner
This line names the owner of the initiative.

### shared.initrow.stage — The stage
This shows the stage the initiative has reached.

### shared.initrow.actions — The action circles
The circles count its actions: done, future and late.

### shared.initrow.metrics — Key metrics
Each small chart is one key metric over the year. Point at one to read its latest reading and its plan.

### shared.initrow.support — Support needed
This column shows the note that someone wrote when they asked for support.

## shared.fieldset — A priority's fields
covers: priorities/dialogs.ts

### shared.fields.statement — {label}
The statement is the priority in one line. It shows in bold on the tile.

### shared.fields.desc — {label}
One short paragraph says what the priority means here. The tile shows it whole.

### shared.fields.notes — {label}
Notes hold anything longer that belongs with the priority.

### shared.fields.owner — {label}
The owner is the person who answers for the priority.

### shared.fields.start — {label}
This is the year the priority starts.

### shared.fields.planned — {label}
This is the last year the priority should run. Past it, the priority asks for a review and stays open.

### shared.fields.sub — {label}
This is the sub-pillar the priority sits under. A priority that runs for years can have one for each year.

## shared.adding — Adding a priority
covers: priorities/dialogs.ts

### shared.addmode — Two ways to add
This switch chooses between taking a priority from above and writing a new one.

## shared.actioncard — The action card
covers: priorities/actionsTab.ts improvement/gantt.ts

### shared.actions.views — The views
Press List, Kanban or Gantt to change how the card shows the actions.

### shared.actions.group — The grouping
Choose what each column stands for. The Gantt groups its rows the same way.

### shared.actions.completed — Completed actions
Turn this on to show every completed action. Recent ones show without it.

### shared.actions.who — The people filter
Choose a person to show only that person's actions.

### shared.actions.add — {label}
Press this to raise an action.

### shared.actions.section — A heading
Each heading names where the actions under it belong, and counts them.

### shared.actions.col — A column
Each column holds the actions of one group.

### shared.actions.col.add — The column's ＋
Press this to add an action to this column.

### shared.actions.card — A card
Each card is one action. Drag it to another column to move it.

### shared.actions.hidden — Older completed actions
This counts the completed actions that the card hides for their age. Press it to show them.

### shared.actionrow — An action
Each row is one action.

### shared.actionrow.done — The circle
at: left
Press the circle when you finish the action. Press Undo, which shows for a moment, to put the action back as it was.

### shared.actionrow.what — What it is
at: top
This says what the action is. The small disc shows its PDCA state.

### shared.actionrow.who — Who
This names the people the action is for.

### shared.actionrow.due — Due
at: bottom
This is the day the action is due.

### shared.actionrow.edit — The pencil
at: right
Press this to open the action and change it.

### shared.gantt.range — The window
Choose how many weeks the Gantt shows. The arrows move the window.

### shared.gantt.more — The Gantt's ⋮
This menu exports the Gantt.

### shared.gantt.today — Today
This line marks today.

### shared.gantt.row — An action's bar
Each row is one action. Its bar runs from its start date to its due date.

### shared.gantt.stage — An initiative's stages
These bars show the stages of the initiative and their dates.

## shared.initiativeform — An initiative's form
covers: improvement/initiativeForm.ts

### shared.initform.title — {label}
The title names the initiative wherever the app lists it.

### shared.initform.start — {label}
This is the year the initiative starts. It shows from that year until it is complete.

### shared.initform.desc — {label}
The description says what the initiative sets out to do.

### shared.initform.org — {label}
This is the organisation that owns the initiative.

### shared.initform.others — {label}
The initiative also shows in each organisation you add here.

### shared.initform.priorities — {label}
These are the priorities the initiative serves. One of them is its primary.

### shared.initform.ask — A link that waits
You asked to link to a priority another organisation manages. Its managers approve or decline the request.

### shared.initform.roles — {label}
Each role names the people who hold it on this initiative.

### shared.initform.details — The template's fields
These fields come from the template of the initiative.

> The form's last groups sit under its metrics on the screen, so they
> are a piece of their own: a surface takes shared.initform, then
> shared.metrics, then shared.initend, and the numbers run down the form.

### shared.initend.rules — The rules
Confidential hides the initiative from all but its own people. Endorsement makes a closed action wait for approval.

### shared.initend.process — The process
This names the process the work improves. You can leave it empty.

## shared.metriceditor — The metric editor
covers: improvement/metricsList.ts

### shared.metrics.row — A metric
Each row is one metric.

### shared.metrics.row.star — Its star
The star makes it a key metric. Key metrics show on the initiative's row.

### shared.metrics.row.objective — Its objective
at: top
The objective says in words what the metric should reach.

### shared.metrics.row.plan — Its plan and limits
at: bottom
These numbers are the plan and the limits. A reading beyond a limit shows red.

### shared.metrics.row.edit — {label}
Press this to change the metric's name, unit, plan, limits or cadence.

### shared.metrics.row.link — {label}
Press this to link the metric to a value driver. Both then share one set of readings.

### shared.metrics.row.promote — {label}
Press this to make the metric a value driver of its own.

### shared.metrics.row.remove — Remove
at: right
Press this to remove the metric.

### shared.metrics.fromtree — {label}
Press this to add a metric that a value driver already holds.

### shared.metrics.own — {label}
Press this to define a new metric here.

## shared.boards — A board
covers: screens/board.ts

### shared.board.card — A card
at: top
Each card holds one part of the work. Press it to open it.

## shared.cardscreen — A card's own screen
covers: screens/cardEditor.ts

> The frame round every card, whatever its kind: each card's surface
> ends with "### use shared.cardframe".

### shared.cardframe.tabs — The board's cards
These tabs are the cards of this board, in their running order. Press one to go to it.

### shared.cardframe.hidden — {label}
This menu holds the cards that do not fit in the row of tabs.

### shared.cardframe.step — Previous and next
The bars at the sides go to the card before and the card after.

### shared.cardframe.here — Who else is here
These initials are the people who have this card open now. They turn grey after a minute with no activity.

### shared.cardframe.present — {label}
Press this to fill the whole screen in a meeting. Press it again to go back.

### shared.cardframe.back — {label}
Press this to go back to the whole board.

### shared.cardframe.action — {label}
Press this to raise an action from this card. It also lists the actions the card already has.

### shared.cardframe.prompts — The ⓘ
Press this to read the guidance that whoever set up the card wrote for it.

### shared.cardframe.more — The card's ⋮
This menu holds the card's other commands.

## shared.actionforms — The fields of an action
covers: shared/ui/actionUi.ts

> `buildActionForm`: the action popup, and the popups of cards that
> raise an action with what they add (a cause, a risk, a pin).

### shared.actionform.action — {label}
This says what someone will do. Lists and cards show the action by these words.

### shared.actionform.who — {label}
These people must do the action. When there are several, each has a part, and the action closes when every part is complete.

### shared.actionform.who.search — The search
at: left
Type a name here to find anyone in the app. An admin can also add people from the company directory.

### shared.actionform.who.part — A person's part
at: left
Each circle is one person's part. Press it when that person has finished.

### shared.actionform.cascade — {label}
Press this to add everyone who reports to a leader. Each person then has a part to complete.

### shared.actionform.support — Support
These people help with the action. It shows in their own list under Supporting, and they have no part to complete.

### shared.actionform.start — {label}
This is the day the work begins. On a Gantt, the action's bar starts here.

### shared.actionform.due — {label}
After this day the action counts as late. A move to a later day can ask you for a reason.

### shared.actionform.quick — Quick due dates
Press a day here to fill in Due. Next meeting shows only on the board of a meeting.
