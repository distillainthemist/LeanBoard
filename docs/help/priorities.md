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
This menu holds Status, Show and Share. Use Share to copy a link to this view.

### pri.matrix.pillar — A pillar
Each pillar has one header. Press it to show only that pillar.

### pri.matrix.sub — A sub-pillar
Each column is one sub-pillar. Its name sits over its column.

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
Each small chart is one objective. Point at one to read its latest reading and its plan.

### pri.matrix.tile.menu — A tile's ⋮
at: left
This menu adds an action, or moves the tile up or down.

### pri.matrix.zone — Waiting for a decision
Priorities that wait for a decision sit in these rows. Press a row's name to fold it.
