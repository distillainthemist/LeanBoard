# Help — Improvement
prefix: imp

The callouts of the Improvement tab, a new initiative, an initiative's
details, a metric, and an initiative's board. The format, the writing
standard and `{label}` are as in priorities.md; the pieces written once
are in shared.md. A line that begins ">" is a note, not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## imp.list — The Improvement list
covers: improvement/improvementTab.ts

### imp.list.org — Whose initiatives
These names show whose initiatives are on screen. Press one to go up, or the last one to switch.

### imp.list.add — {label}
Press this to start a new initiative.

### imp.list.search — Search
Type here to find an initiative by its name.

### imp.list.filters — {label}
Press this to narrow the list, by status and more. A number counts the filters in use.

### imp.list.views — List, Tiles and Gantt
Press one to change how the screen shows the initiatives.

### imp.list.more — The ⋮ menu
This menu copies a link to this view. It also holds a report of how often due dates moved.

> The List view: the shared row, with this screen's two columns and its ⋮.

### use shared.inithead

### use shared.initrow

### imp.list.row.org — Its organisation
in: shared.initrow
This names the organisation that owns the initiative.

### imp.list.row.role — Your role
in: shared.initrow
This shows your role on the initiative, where you have one.

### imp.list.row.menu — The row's ⋮
in: shared.initrow
same: pri.popup.init.menu

> The Tiles view.

### imp.list.tile — A tile
Each tile is one initiative, and its coloured edge shows how it is going. Press it to open its board.

### imp.list.tile.template — Its template
This names the template the initiative follows.

### imp.list.tile.stage — Its stage
same: shared.initrow.stage

### imp.list.tile.metric — Its first metric
at: left
This is its first key metric, with the latest reading.

### imp.list.tile.actions — The action circles
same: shared.initrow.actions

> The Gantt view: the app's one Gantt.

### use shared.gantt

## imp.create — A new initiative
covers: improvement/improvementTab.ts improvement/initiativeForm.ts

> One popup, two steps: pick a template, then the form. What is on the
> screen shows.

### imp.create.template — A template
Each tile is one way to run an initiative. Press one to choose it.

### use shared.initform

### use shared.metrics

### use shared.initend

### imp.create.back — {label}
Press this to pick a different template.

### imp.create.save — {label}
Press this to create the initiative. The form points at anything it still needs.

## imp.edit — An initiative's details
covers: improvement/editDetails.ts improvement/initiativeForm.ts

### use shared.initform

### use shared.metrics

### use shared.initend

### imp.edit.save — {label}
Press this to save your changes.

## imp.metric — A metric
covers: improvement/metricsList.ts

### imp.metric.name — {label}
The name is what people see on charts and rows.

### imp.metric.tracking — {label}
Tracking sets how people record the metric: a number, good or bad, or a choice from a list.

### imp.metric.options — {label}
These are the choices people pick from. Drag an option by its grip to change the order.

### imp.metric.unit — {label}
The unit follows each number, such as min or %.

### imp.metric.rows — Rows
Tick the rows the grid should take for each period, besides the actual reading.

### imp.metric.plan — {label}
This plan holds for every period. Set a different one for a period in Update values.

### imp.metric.limits — The limits
A reading beyond a limit shows red. Leave a limit empty to have none.

### imp.metric.cadence — {label}
Cadence sets how often people enter a reading: by day, week, month, quarter or year.

### imp.metric.save — {label}
Press this to save the metric.

## imp.board — An initiative's board
covers: improvement/boardHeader.ts improvement/statusBand.ts screens/board.ts

### imp.board.stage — The stage
same: shared.initrow.stage

### imp.board.flag — Support needed
This marks an initiative that has asked for support. Point at it to read what it needs.

### imp.board.conf — Confidential
Only the initiative's people and its organisation's owners can see it.

### imp.board.attach — Attachments and links
This counts the initiative's attachments and links. Press it to go to them.

### imp.board.folder — {label}
Press this to open the initiative's working folder in a new tab.

### imp.board.stages — Current stage, or all
Choose to see the cards of the current stage, or of every stage.

### imp.board.more — The ⋮ menu
This menu holds Edit details, Duplicate, a link to copy, and more.

### imp.board.band — The status band
The band shows the current stage, its gate and the latest update.

### imp.board.band.stage — Stage and gate
at: top
This shows every stage in order, and what the current gate needs.

### imp.board.band.gate — The gate's buttons
Press these to request the gate, approve it or decline it.

### imp.board.band.all — {label}
Press this to open the side pane at the list of stages.

### imp.board.band.update — The latest update
at: top
This is the latest update on the initiative.

### imp.board.band.add — {label}
Press this to write an update on the initiative.

### use shared.board.card

> The side pane, which opens from the handle at the board's edge.

### imp.board.details — Key details
These lines give the organisation, the year, the priority and the people.

### imp.board.rail — The stages
Each line is one stage, with its target date and its gate's approvals.

### imp.board.rail.gate — A gate's buttons
same: imp.board.band.gate

### imp.board.rail.revert — {label}
Press this to take the initiative back to an earlier stage.

### imp.board.updates — Updates
Every update on the initiative is here, the newest first.

### imp.board.updates.add — {label}
same: imp.board.band.add

### imp.board.files — Attachments and links
Files and links that belong to the initiative sit here.

## imp.values — The values grid
covers: improvement/vdt/grid.ts improvement/vdt/gridDialog.ts
> One dialog, opened by "Update values" on a priority's metric, an
> initiative's metric and a trend card (issue review 2026-12-21: one
> person did not find the Plan row, the state cell or the paging).

### imp.values.page — The periods
Press an arrow to move earlier or later. Press Today to come back.

### imp.values.plan — The Plan row
Type a plan under any period. It carries forward until you type another.

### imp.values.limits — Forecast and limits
These rows work as Plan does. A grey value comes from an earlier period.

### imp.values.actual — The Actual row
Type each period's reading here. The dot shows how it stands against the plan.

### imp.values.state — The state
Choose each period's state from its list.

### imp.values.paste — Paste from Excel
Copy a row of cells in Excel. Then press a cell here and paste.

### imp.values.csv — {label}
Press this to download the values as a file.

### imp.values.done — {label}
Press this to close the grid. The grid saves each value as you enter it.
