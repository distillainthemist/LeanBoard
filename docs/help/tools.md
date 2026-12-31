# Help — Problem-solving and planning cards
prefix: tool

The callouts of the problem-solving and planning cards, each on its own
screen, and of the popups they open. The format, the writing standard
and `{label}` are as in priorities.md. The frame round every card (the
tabs, Back, Present, ＋ Action, ⋮, ⓘ) is written once in shared.md, as
shared.cardframe: every card here ends with it, and no popup does. The
cards' code is under controls/. A line that begins ">" is a note, not
words.

A change to a card updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## tool.whys — The 5 whys
covers: controls/FiveWhys/editor.ts

> An empty card shows only this one, beside the frame.

### tool.whys.start — An empty card
The card starts with the problem. Then you ask why until you reach a cause you can act on.

### tool.whys.problem — The problem
Everything on the card explains this one line. Press it to write or change it.

### tool.whys.chain — A row of whys
Each row follows one line of asking why, from left to right. A problem can have several rows.

### tool.whys.chain.card — A cause
Each card says why the one before it happened. Press it to change it, or to raise an action.

### tool.whys.chain.card.place — Its place
The number counts the whys along the row. Drag the card to another place, or to another row.

### tool.whys.chain.card.root — Root cause
This tag marks the cause to act on. Press the card to set the tag or take it off.

> Only where the card's settings show the status.

### tool.whys.chain.card.status — Its status
The word and the coloured top edge say whether the cause is a guess, confirmed or rejected.

### tool.whys.chain.card.actions — Its actions
This counts the open actions on the cause. A ✓ shows when all of them are complete.

### tool.whys.chain.add — Ask why again
Press this to add the next why to the row. It goes away once the last card is the root cause.

### tool.whys.addchain — {label}
Press this to start a row. Drop a card here to give that card a row of its own.

### tool.whys.zoom — Zoom
These buttons zoom in, zoom out, and fit everything to the card. Drag the empty background to move around.

### use shared.cardframe

## tool.whys.cause — A cause
covers: controls/FiveWhys/editor.ts

> One help for "Why 2" (a new cause) and "Edit cause".

### tool.whys.cause.status — {label}
A hypothesis is a guess you still have to check. Evidence then makes it confirmed or rejected.

### tool.whys.cause.root — {label}
Tick this on a cause that would stop the problem if you fixed it. The card then shows a tag.

### tool.whys.cause.action — Its actions
An action raised here belongs to this cause. Deleting the cause cancels its open actions.

### use shared.actionform

## tool.fault — The fault tree
covers: controls/FaultTree/editor.ts

### tool.fault.start — An empty card
The card starts with the failure at the top. Then you add its causes below, branch by branch.

### tool.fault.top — The top event
This is the failure that the tree explains. Press it to write or change it.

### tool.fault.top.add — Its ＋
Press this to add a cause directly under the top event.

### tool.fault.gate — AND or OR
OR means any one of the causes below is enough. AND means it takes all of them, and a press swaps the two.

### tool.fault.card — A cause
Each box is one cause of the box above it. Press it to change it, or to raise an action.

### tool.fault.card.place — Its place
The number gives its place, so 1.2 is the second cause under 1. Drag the box onto another box to move its whole branch there.

### tool.fault.card.root — Root cause
same: tool.whys.chain.card.root

### tool.fault.card.fold — Fold the branch
Press this to hide or show the causes below. A number counts the ones directly under a folded box.

> Only where the card's settings show the status.

### tool.fault.card.status — Its status
same: tool.whys.chain.card.status

### tool.fault.card.actions — Its actions
same: tool.whys.chain.card.actions

### tool.fault.card.add — Its ＋
Press this to add a cause under this one.

### tool.fault.zoom — Zoom
same: tool.whys.zoom

### use shared.cardframe

## tool.fault.cause — A cause
covers: controls/FaultTree/editor.ts

> One help for "Add cause" and "Edit cause".

### tool.fault.cause.status — {label}
same: tool.whys.cause.status

### tool.fault.cause.root — {label}
same: tool.whys.cause.root

### tool.fault.cause.action — Its actions
An action raised here belongs to this cause. Deleting the cause cancels its open actions, and its branch moves up.

### use shared.actionform

## tool.fishbone — The fishbone
covers: controls/Fishbone/editor.ts

> On a phone the card shows the fishbone as a list instead: that list
> has no callouts of its own, and the frame's still show.

### tool.fishbone.head — The problem
The head of the fish holds the problem to explain. Press it to write or change it.

### tool.fishbone.bone — A bone
Each bone is one group of causes. Whoever set up the card chose the groups.

### tool.fishbone.add — The ＋
Press this, or anywhere along the bone, to add a cause to that group.

### tool.fishbone.cause — A cause
Each box is one possible cause. Press it to change it, or drag it to another place or bone.

### tool.fishbone.cause.status — Its status
at: left
A question mark is a cause still to check, a ✓ is a confirmed one and a ✕ a rejected one.

### tool.fishbone.cause.votes — Its votes
at: right
This counts the votes for the cause. Press the cause to change the count.

### tool.fishbone.cause.actions — Its actions
This counts the open actions on the cause.

### use shared.cardframe

## tool.fishbone.edit — A cause
covers: controls/Fishbone/editor.ts

> One help for "Add Root Cause" and "Edit Root Cause".

### tool.fishbone.edit.votes — Votes
Let the group vote on the likely causes, then enter the count here. The cause shows it on the fishbone.

### tool.fishbone.edit.status — Status
same: tool.whys.cause.status

### tool.fishbone.edit.action — {label}
Press this to save your changes and go to the cause's actions. Deleting the cause cancels its open actions.

## tool.benefit — Benefit and effort
covers: controls/BenefitEffort/editor.ts

### tool.benefit.grid — The grid
Higher up means more benefit, and further right means more effort. Press an empty spot to add an item there.

### tool.benefit.topleft — {label}
Items in this corner bring a large benefit for little effort. They are the ones to do first.

### tool.benefit.topright — {label}
Items in this corner bring a large benefit and take a lot of effort. They need a plan.

### tool.benefit.bottomleft — {label}
Items in this corner take little effort and bring little benefit. Fit them in when there is time.

### tool.benefit.bottomright — {label}
Items in this corner take a lot of effort for little benefit. Ask whether to do them at all.

### tool.benefit.item — An item
Its place on the grid is its score. Drag it to move it, or press it to change it.

### tool.benefit.item.star — The star
The star marks an item the group chose to take forward.

### tool.benefit.item.actions — Its actions
This counts the open actions on the item.

### tool.benefit.add — {label}
Press this to add an item in the middle of the grid. Drag it from there to its place.

### use shared.cardframe

## tool.benefit.edit — An item
covers: controls/BenefitEffort/editor.ts

### tool.benefit.edit.forward — {label}
Tick this to put a star on the item.

### tool.benefit.edit.action — {label}
Press this to save the item and go to its actions. Deleting the item cancels its open actions.

## tool.risk — The risk matrix
covers: controls/RiskMatrix/editor.ts

### tool.risk.cell — A square
Each square pairs a likelihood with a consequence. Press one to add a risk there.

### tool.risk.cell.class — The risk class
The number and the colour give the class of the square. Class I is the lowest risk and class IV the highest.

### tool.risk.cell.mark — A numbered disc
Each disc is one risk, with its number from the list. Press it to open the risk.

### tool.risk.cell.before — An outlined disc
An outline shows where the risk stood before its controls. The filled disc shows where it stands now.

### tool.risk.cell.more — More risks
This counts the risks that do not fit in the square. Point at it to read their names.

### tool.risk.row — A risk
Each line is one risk, with its controls. Press it to change the risk or to raise an action.

### tool.risk.row.class — Its class
This is the class of the risk now. An arrow shows the change from before its controls to after.

### tool.risk.row.actions — Its actions
This counts the open actions on the risk.

### tool.risk.add — {label}
Press this to add a risk. You rate it in the popup, and the rating places it on the matrix.

### use shared.cardframe

## tool.risk.edit — A risk
covers: controls/RiskMatrix/editor.ts

### tool.risk.edit.hazard — {label}
The hazard is the source of harm. The risk is what could happen, and the impact is what follows from it.

### tool.risk.edit.before — Before controls
This pair rates the risk as if it had no controls. The line below gives its class.

### tool.risk.edit.after — After controls
This pair rates the risk with its controls working. The matrix then shows the risk at this rating.

### tool.risk.edit.action — Its actions
An action raised here treats this risk. Deleting the risk cancels its open actions.

### use shared.actionform

## tool.process — The process map
covers: controls/ProcessMap/editor.ts controls/ProcessMap/shapes.ts

> One card, four kinds of map (steps, swimlanes, SIPOC, value stream):
> each shows only the callouts of what it draws. The card's settings
> choose the kind.

### tool.process.palette — The shapes
These are the shapes for this kind of map. Drag one onto the map to add it.

### tool.process.palette.decision — A decision
at: right
A decision is a question that splits the flow. Label each arrow that leaves it, such as Yes and No.

### tool.process.palette.databox — A process
at: right
This step carries a box for its cycle time, changeover time, uptime and operators.

### tool.process.palette.inventory — Inventory
at: right
The triangle is stock that waits between two steps. Press it on the map to say how much or how long.

### tool.process.palette.kaizen — A kaizen burst
at: right
A burst marks a place to improve. It is the one shape that can carry actions.

### tool.process.map — The map
The map shows how the work flows today, or how you want it to flow.

### tool.process.lane — A lane
Each lane is one person or team. Press its name to change it, or to delete an empty lane.

### tool.process.addlane — Add a lane
Press this strip to add a lane at the bottom. A map holds up to twelve.

### tool.process.column — The columns
The five columns run from suppliers to customers. Drop a card in one, and it lines up there by itself.

### tool.process.step — A shape
Press a shape to change its words and colour, or to delete it. Drag it to move it.

### tool.process.step.join — Its dots
Point at a shape to see the dots on its edges. Drag from a dot to another shape to join the two.

### tool.process.step.actions — Its actions
This counts the open actions on the burst.

### tool.process.link — An arrow
An arrow shows what comes next. Press it to label it, to change its type or to delete it.

### tool.process.zoom — Zoom
same: tool.whys.zoom

### use shared.cardframe

## tool.process.edit — A shape
covers: controls/ProcessMap/editor.ts

### tool.process.edit.detail — {label}
The detail is a second, smaller line under the shape.

### tool.process.edit.colour — {label}
A colour can group shapes that belong together. The × goes back to the usual colour.

### tool.process.edit.cycle — {label}
C/T is the cycle time: how long the step takes for one unit. Give it a unit, such as 45 s, so the timeline can add it.

### tool.process.edit.changeover — {label}
C/O is the changeover time: how long it takes to switch from one product to the next.

### tool.process.edit.wait — {label}
This says how much stock waits here, or for how long. The timeline adds only a time, such as 2 days.

### tool.process.edit.action — {label}
Press this to save your changes and go to the burst's actions. Deleting the burst cancels its open actions.

## tool.process.arrow — An arrow
covers: controls/ProcessMap/editor.ts

### tool.process.arrow.label — {label}
The label sits on the arrow, such as Yes or No after a decision.

### tool.process.arrow.type — {label}
The type sets the line. Flow is a solid line, manual information a dashed one and electronic information a zigzag.

## tool.raci — The RACI
covers: controls/Raci/editor.ts

### tool.raci.role — A role
Each column is one role or person. Press its name to change it or delete it.

### tool.raci.row — A deliverable
Each row is one thing to deliver. Press it to change its name or delete it.

### tool.raci.row.warn — The warning
Every deliverable needs exactly one A. This shows when it has none, or more than one.

### tool.raci.cell — A letter
The letter says what the role does for the deliverable. Each press moves on: R, A, C, I, then empty.

### tool.raci.action — A row's actions
Press this to raise an action on the deliverable, or to see its actions. A number counts the open ones.

### tool.raci.add — Rows and columns
A deliverable adds a row, and a role adds a column.

### tool.raci.responsible — R, responsible
A role with R does the work. Several roles can share it.

### tool.raci.accountable — A, accountable
The role with A answers for the result. Each deliverable has only one.

### tool.raci.consulted — C, consulted
A role with C gives advice before the work goes ahead.

### tool.raci.informed — I, informed
A role with I hears about the work, and has no part in it.

### use shared.cardframe

## tool.skills — The skills matrix
covers: controls/SkillsMatrix/editor.ts

### tool.skills.start — An empty matrix
Press this to start. The app asks for a category first, then for the skills in it.

### tool.skills.person — A person
Each column is one person. The names come from the board's people, not from this card.

### tool.skills.category — A category
A category groups skills. Press it to change its name or delete it, or drag it to another place.

### tool.skills.skill — A skill
Each row is one skill. Press it to change it, or drag it to another place or category.

### tool.skills.skill.target — Its target
The small disc is the level to reach. The numbers show how many people are there, so 2/5 means two of five.

### tool.skills.cell — A person's level
The more of the disc is full, the higher the level. Each press goes up one, and after four it goes back to empty.

### tool.skills.cell.ring — The ring
A ring marks a person below the target for that skill.

### tool.skills.action — A person's actions
Press this to raise an action for the person, such as training. A number counts the open ones.

### tool.skills.add — Categories and skills
Every skill sits in a category, so the first category comes before the first skill.

### tool.skills.legend — The four levels
The discs show the four levels in order. A disc with nothing in it means nobody has set a level.

### use shared.cardframe

## tool.skills.edit — A skill
covers: controls/SkillsMatrix/editor.ts

### tool.skills.edit.name — {label}
This names the row. Deleting the skill also deletes every person's level in it.

### tool.skills.edit.category — {label}
This is the group the skill sits in. A different category moves the row there.

### tool.skills.edit.target — {label}
The target is the level each person should reach. Anyone below it gets a ring.

## tool.heatmap — The heatmap
covers: controls/HeatmapCard/editor.ts

### tool.heatmap.noimage — No picture yet
The card needs a picture to pin issues on. It comes from the card's settings.

### tool.heatmap.image — The picture
The pins show where the issues are. Press a spot on the picture to pin a new one there.

### tool.heatmap.pin — A pin
Each pin is one issue, with its number from the list. Drag it to move it, or press it to change it.

### tool.heatmap.item — An issue
Point at a line to light up its pin. Press it to change the issue or to raise an action.

### tool.heatmap.item.colour — Its severity
at: left
The colour of the number and the pin gives the severity: low, medium or high.

### use shared.cardframe

## tool.heatmap.edit — An issue
covers: controls/HeatmapCard/editor.ts

### tool.heatmap.edit.severity — {label}
The severity sets the colour of the pin.

### tool.heatmap.edit.action — Its actions
An action raised here belongs to this issue. Deleting the issue cancels its open actions.

### use shared.actionform

## tool.pareto — The Pareto chart
covers: controls/ParetoCard/editor.ts

### tool.pareto.start — An empty chart
The chart counts how often each thing happens. The most frequent goes to the front by itself.

### tool.pareto.bar — A bar
Each bar is one category, the largest on the left. Press it to change its name or its count.

### tool.pareto.count — Its count
This is the count over the card's period, which ends on the day of the meeting.

### tool.pareto.actions — Its actions
This counts the open actions on the category.

### tool.pareto.other — The other categories
The paler bar adds up the smallest categories, which do not fit. A wider window shows more of them.

### tool.pareto.tally — The ＋
Press this each time it happens. It adds one to the category on the day of the meeting.

### tool.pareto.line — The rising line
The line adds up the bars from left to right. Where it is steep, a few categories make up most of the total.

### tool.pareto.add — {label}
Press this to add a category and its count.

### use shared.cardframe

## tool.pareto.edit — A category
covers: controls/ParetoCard/editor.ts

### tool.pareto.edit.count — {label}
This is the total for the whole period. A change to it goes onto the day of the meeting.

### tool.pareto.edit.action — {label}
Press this to save your changes and go to the category's actions. Deleting the category cancels its open actions.

## tool.status — The status tile
covers: controls/StatusTile/editor.ts

### tool.status.tile — The status
The words and the colour say how things stand. Press the tile to move to the next state.

### tool.status.reason — The reason
This says what is behind the status.

### tool.status.dots — The dots
There is one dot for each state, in the order a press follows. The full dot is the state now.

### tool.status.updated — Updated
This is the day of the last change to the status or the reason.

### tool.status.edit — The pencil
at: right
Press this to write the reason or change it.

### use shared.cardframe
