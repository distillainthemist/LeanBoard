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
Each small chart is one key metric. Point at one to read its latest reading and its plan.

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
Press the circle when you finish the action.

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
