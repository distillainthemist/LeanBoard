# Help — Designing a board
prefix: design

The callouts of the board designer, the popup that adds a card, and a
card's settings. The format, the writing standard and `{label}` are as
in priorities.md; the pieces written once are in shared.md. A line that
begins ">" is a note, not words.

A setting's callout is named in the table the settings form is drawn
from (`callout:` in controls/CardSettings/registry.ts). A new setting
gets its name there and its words here, in the same commit.

## design.board — Designing a board
covers: screens/composer.ts controls/BoardGrid/editor.ts

> The board's own layout and one meeting's are one screen: the first
> two callouts are the two titles, and only one shows.

### design.board.usual — The usual layout
This is the board's usual layout. A meeting that someone adjusted by itself keeps its own.

### design.board.meeting — This meeting only
You are changing this meeting alone. The usual layout and every other meeting stay as they are.

### design.board.saved — The last save
The board saves each move as you make it. This shows the time of the last save.

### design.board.archived — Archived cards
This counts the cards someone took off the board and kept. They wait under Add card, with their content.

### design.board.columns — The columns
Choose how many columns the board has. The cards move to fit, in the same order.

### design.board.reset — {label}
Press this to give the meeting the board's usual layout again. This meeting's own layout is lost, so the app asks first.

### design.board.done — {label}
Press this to go back to the board. The layout is already safe.

### design.board.heading — A column's heading
Type a heading to show above the column. An empty one shows nothing.

### design.board.card — A card
Press a card to open its settings. Drag it to move it, and it changes places with a card already there.

### design.board.card.order — Its running order
at: top
This number is the card's turn when you run the meeting. Cards with no number come last, in board order.

### design.board.card.size — Its size
at: right
Drag this corner to make the card wider or taller. The cards around it move to make room.

### design.board.add — {label}
Press an empty place to add a card there. It can be new, a copy or one from the archive.

## design.picker — Adding a card
covers: screens/cardPicker.ts

### design.picker.new — {label}
This lists every kind of card, in groups by the work each one helps with.

### design.picker.archived — {label}
These are the cards someone took off this board. One you put back has its settings, content and history.

### design.picker.copy — {label}
This copies a card from any board you can see. The copy then goes its own way.

### design.picker.search — Search
Type a word to narrow the cards. It also searches what each card is for.

### design.picker.card — A kind of card
Each tile is one kind of card, with a picture and what it is for. Press one to add it, with its settings open.

### design.picker.kept — An archived card
Press a card to put it back on the board, in the place you pressed.

### design.picker.delete — {label}
Press this to remove the card from the archive for good. The app asks you first.

### design.picker.from — The board
Choose the board to copy from. This board is in the list too.

### design.picker.content — {label}
Turn this on to copy the starting content as well. Without it, the copy takes the settings alone.

### design.picker.source — A card to copy
Press a card to copy it. The settings of the copy open, so you can name it.

## design.card — A card's settings
covers: screens/cardStudio.ts controls/CardSettings/registry.ts controls/CardSettings/editor.ts controls/CardSettings/fields.ts controls/CardSettings/captureColumns.ts controls/CardSettings/canvasFields.ts controls/CanvasCard/editor.ts problems/cardFilterSettings.ts conditions/advancedSettings.ts improvement/cardMetricsSettings.ts

> One popup for every kind of card: only the settings on the screen
> show. The frame first, then what every card has, then each kind.

### design.card.undo — Undo and Redo
Undo takes back your last change to the layout on the card. Redo makes it again.

### design.card.duplicate — {label}
Press this to add another card with the same settings and starting content. The copy opens, ready for a new name.

### design.card.archive — {label}
Press this to take the card off the board without losing it. Its settings, content and history wait under Add card.

### design.card.standard — Standard content
Fill the card in here to say what a meeting starts from. On a Shared card, this is the live content itself.

### design.card.preview — The preview
This shows the card with your settings as you change them. You cannot fill it in from here.

### design.card.tabs — The settings
Common holds what every card has. Card specific holds what only this kind has, and a card that shows other cards has a tab for them.

> The Common tab.

### design.card.title — {label}
The title heads the card, and names its tab when the meeting runs.

### design.card.subtitle — {label}
This is one smaller line under the title, such as a shift or a source. It shows only when the card has a title.

### design.card.strip — {label}
This colours the bar behind the title. Give related cards one colour, so people see that they belong together.

### design.card.prompts — {label}
Write one piece of guidance on each line. People read them from the ⓘ on the card, and some cards show them while empty.

### design.card.start — {label}
Clear starts each meeting from the standard content. Carry copies the last meeting, Shared keeps one content for all, and a change between those two brings the content along.

### design.card.from — {label}
The card shows the actions of the board you choose. It shows this board's own actions until you change it.

> Five whys and Fault tree.

### design.card.readonly — {label}
Nobody can change the card in a meeting. Its content comes from the board's setup, so fill it in here.

### design.card.causestatus — {label}
Each cause then shows whether it is a hypothesis, confirmed or rejected. Turn it on when the team checks its causes.

> Fishbone.

### design.card.bones — {label}
A new fishbone starts with these categories. A diagram that already has categories keeps its own.

> Actions.

### design.card.actions.view — {label}
The card opens in this view. Each person can switch it for themselves on the card.

### design.card.actions.group — {label}
This is what each kanban column stands for when the card opens. The Gantt groups its rows the same way.

### design.card.actions.endorse — Endorse column
This adds an Endorse column before Done when the kanban groups by status. Finished work can wait there until someone endorses it.

### design.card.actions.columns — {label}
These columns always show, in this order, when the kanban groups by issue. An action dragged into one takes that name as its issue.

### design.card.actions.done — {label}
A finished action stays in view for this many days. Empty means 7, and 0 hides each one at once.

> Status tile.

### design.card.states — {label}
Each press on the card moves to the next state in this list. A tile keeps its state when you add, move or reword one.

> Pareto.

### design.card.pareto.window — {label}
The bars add up this many days, ending on the meeting's day. The card keeps older counts, so you can widen this later.

### design.card.pareto.unit — {label}
People see this after a count when they point at a bar, such as defects or stops.

> KPI trend.

### design.card.trend.target — {label}
The chart draws its plan line at this number. A plan typed in the values grid takes over from its own period on.

### design.card.trend.planrow — {label}
The values grid has a row for the plan. A plan typed there holds until the next one.

### design.card.trend.forecastrow — {label}
This adds a row for forecasts to the values grid, where people enter readings.

### design.card.trend.lowrow — {label}
The values grid has a row for this limit. A limit typed there holds until the next one.

### design.card.trend.highrow — {label}
same: design.card.trend.lowrow

### design.card.trend.unit — {label}
The values grid shows this unit, and so does an action that someone raises from a reading.

### design.card.trend.high — {label}
A reading above this number shows red. The chart draws the limit as a line and shades what lies above it.

### design.card.trend.low — {label}
A reading below this number shows red. The chart draws the limit as a line and shades what lies below it.

### design.card.trend.tracking — {label}
Value against target draws a chart of numbers. The other two record a state for each period, and the card shows the states.

### design.card.trend.options — {label}
People choose one of these for each period, when Tracking is a status picklist. What an option counts as gives its colour.

### design.card.trend.window — {label}
The chart shows this many days of readings, ending on the meeting's day. Empty means 91 days, which is 13 weeks.

### design.card.trend.cadence — {label}
The values grid has one column for each of these periods. A card linked to a value driver uses the driver's cadence instead.

> Metrics: the list editor every metric list uses.

### use shared.metrics

> Problems: the filters.

### design.card.problems.all — {label}
Press this to clear every choice below. The card then lists all of the organisation's problems.

### design.card.problems.category — The categories
The card shows the categories you tick, or every one when you tick none. People can then raise only these kinds here.

### design.card.problems.owner — The owners
The card shows the problems these people own. With no name here, it shows everyone's.

### design.card.problems.here — {label}
This leaves out problems that started outside this organisation and the ones below it.

### design.card.problems.flagged — {label}
The card then shows only problems that someone flagged to a level above.

### design.card.problems.team — The team
On a board that several teams share, the card can show one team's problems.

> Benefit – effort.

### design.card.quadrants — The quadrant names
Type your own name for each corner of the chart. An empty one keeps the name in grey.

> SQDPC.

### design.card.sqdpc.days — {label}
This says what the squares stand for: every day, weekdays, or each day split into a day and a night shift.

### design.card.sqdpc.letters — {label}
Each letter is one calendar on the card, in this order. S, Q, D, P and C take the shape of the letter, and + is the safety cross.

### design.card.sqdpc.captions — {label}
These words show above a letter. Type the letter in Key, with its words in Value.

> SQDPC and Advanced winning conditions.

### design.card.codes — {label}
Each press on a mark moves to the next of these, up to four. Old marks follow the Code, so keep it when you change a label.

> Winning conditions.

### design.card.conditions.days — {label}
This says what each column stands for. The card always shows the last seven.

### design.card.conditions.rows — {label}
Each row is one condition that people mark good or issue. Its marks stay with it when you reword it.

### design.card.conditions.asof — {label}
The card normally ends on the meeting's own day. A date here holds every meeting on that period, for a look back.

> Advanced winning conditions: its own builder.

### design.card.adv.choose — {label}
Press this to choose the departments and areas on the card. Each becomes a heading with rows of its own.

### design.card.adv.site — Another site's areas
This card took its areas from another site. The button changes them to this site's, and leaves the conditions and fields alone.

### design.card.adv.area — An area
Each block is one heading on the card. Drag it by its grip to change the order.

### design.card.adv.area.row — A roster or team
Tick a roster or a team to give it a row of its own. With none, the area has one row with one mark a day.

### design.card.adv.kind — Mark or number
A mark is one of the card's states. A number is typed in, and its target gives it a colour.

### design.card.adv.target — The target
A figure that meets the target is green, and one past a limit is red. Between the two it is amber.

### design.card.adv.interval — The interval
Choose what each column is: a day, a weekday or a week. A row that follows a roster needs every day.

### design.card.adv.area.marks — Its marks
This row takes one mark a day, or one for the day and one for the night.

### design.card.adv.area.hand — {label}
Press this to add a row for something that is not a roster or a team.

### design.card.adv.conditions — Same or specific
Every row can use one list of conditions, or each row its own. The card keeps the list you leave, in case you change back.

### design.card.adv.fields — Same or specific
Every row can use one list of fields, or each row its own. The card keeps the list you leave, in case you change back.

### design.card.adv.type — The field's type
The type decides what people enter for a day or shift, such as text, a choice or numbered lines.

### design.card.adv.carry — {label}
With this on, an entry stays until someone changes it. With it off, each day or shift starts blank.

> Embed.

### design.card.embed.url — {label}
Paste the page's link, or the whole embed code its site gives you. Some sites refuse to show inside another app.

### design.card.embed.panes — The report's panes
These two settings hide Power BI's filter pane and its list of pages. They give the report more room.

### design.card.embed.present — Present in a window
The card then shows a button that opens the page in its own window. It suits a report that will not sign in inside the card.

### design.card.embed.page — {label}
This opens a Power BI report at one page. The name is in the report's address, and begins with ReportSection.

### design.card.embed.width — {label}
The card draws the page this wide, then shrinks it to fit. Empty suits most pages, and Power BI then uses 1280.

### design.card.embed.defer — {label}
The board then loads the page only when someone opens the card. Turn it on for a slow report.

### design.card.embed.notes — {label}
Each line becomes a heading beside the page, with room for notes under it. Empty gives the page the whole card.

> Capture card, Capture list, and a small table inside a canvas.

### design.card.columns — {label}
These are the columns people fill in, from left to right.

### design.card.column — A column
Each block is one column. Its heading comes first, then its key, its type and its width.

### design.card.column.key — Its key
at: bottom
The card files each entry under this key. Change it only before the column has entries, or they stop showing.

### design.card.column.type — Its type
at: top
The type decides what people can enter. A Flag marks a row, so that a Capture rollup can collect it.

### design.card.column.width — Its width
at: right
This is the width in pixels. Leave it empty to fit the content.

### design.card.option — An option
Each row is one option that people can choose.

### design.card.option.icon — Its icon
at: top
Type an emoji or the web address of a picture. It shows beside the option's name.

### design.card.option.when — When it shows
at: right
The option shows only when the other picklist has this value.

### design.card.column.several — {label}
Turn this on to let one entry name more than one person.

### design.card.column.multi — {label}
Turn this on to let one entry hold more than one option.

### design.card.column.depends — Depends on
Choose another picklist that decides which options show here. Each option then gets a value to wait for.

### design.card.rows — The rows
Free rows let people add their own, and the other two fix the rows. The card keeps a row with no place here, and shows it again if you change this back.

### design.card.list.shown — {label}
The card shows this many entries, the newest first. All entries on the card opens the rest, with a search.

> Capture rollup, and Canvas rollup where they share a tab.

### design.card.rollup.flagged — Only flagged items
The card then shows only the rows that someone flagged. A source with no Flag column shows nothing here.

### design.card.rollup.window — {label}
Current content shows what each source holds now. Last N adds rows from earlier meetings, for a source that starts empty each time.

### design.card.rollup.count — {label}
This is how many meetings Last N looks back over, for each source. Empty means 3.

### design.card.rollup.edit — {label}
This sets what people can do when they open a row. A change goes straight to the card the row came from.

### design.card.portfolio.edit — {label}
Full editing lets people change a field from this table, and the change goes to the source card. They change a small table only there.

### design.card.rollup.source — A source
Each row names a board and one card on it to collect from.

### design.card.rollup.column — A column
Tick the columns to show, in the order you want them. Sources that use the same name share one column.

> Canvas: its Layout list, and the card itself as the layout editor.

### design.card.canvas — {label}
A canvas is a page of fields that people fill in. A field keeps its content when you move it or change its size.

### design.card.canvascols — The canvas's columns
Choose how many columns the canvas has. A field too wide for fewer columns shrinks to fit.

### design.card.canvaspreview — {label}
Press this to change between designing the card and seeing it as people will.

### design.card.canvasbox — A field's place
Press a field to choose it. Its settings then open on the right.

### design.card.canvasbox.move — Its grip
at: top
Drag this to move the field. A line shows where it will land.

### design.card.canvasbox.size — Its corner
at: right
Drag a corner or an edge to make the field wider or taller.

### design.card.canvasadd — The last place
Press this to add a field at the end. A field you drop here moves to the end.

### design.card.field — A field's settings
Each row is one field, in the order of the canvas. Press one to see its settings.

### design.card.field.type — Its type
at: top
The type decides what people put here, such as text, a date, a person or a small table.

### design.card.field.id — Its id
at: left
The card files the field's content under this id. Change it only before anyone fills the field in.

### design.card.field.height — Its height
This is the height in steps. Long text, tables and pictures need three or more.

### design.card.field.required — {label}
An empty required field shows a mark and counts as still to complete. It never stops anyone saving.

### design.card.field.bound — Its link
This can tie the field to one of the initiative's own, such as its owner. A change in either place then shows in both.

### design.card.field.hint — Its prompt
The field shows these words while it is empty.

> Heatmap.

### design.card.heatmap.image — {label}
People put pins on this picture. Paste the web address of a floor plan or a photo.

> Process map.

### design.card.map.type — {label}
This sets the shapes and lanes that people draw with. Nobody can change it on the card.

> Linked card.

### design.card.link.caption — {label}
The card's title normally names the source card and its board, with a link to it. Turn this on to leave out the board and the meeting.

### design.card.link.board — {label}
This is the board that holds the card to show. Choose it first.

### design.card.link.card — {label}
The board shows that card as it stands, and nobody can change it from here. Some kinds, such as action cards, cannot be a source.

> Standard documents and Document health.

### design.card.docs.view — {label}
This link says which documents the card covers. Set up the list in Documents, then take its link from the ⋮ menu there.

### design.card.docs.libraries — {label}
Library names here narrow the card further, with commas between them. Empty means every library the app shows.

### design.card.docs.rows — {label}
The card lists this many documents, up to 20. Empty means 8.

### design.card.docs.due — {label}
A review within this many days counts as due soon. Overdue reviews always show.

> Priorities.

### design.card.priorities.org — {label}
The card shows this organisation's priorities. Empty means the site and department of the board.

### design.card.priorities.topics — {label}
Each topic in the meeting's rotation can show its own pillars. A topic with none uses the pillar filter below.

### design.card.priorities.pillar — {label}
The card shows this one pillar when the meeting has no topic, or its topic has no pillars.

### design.card.priorities.objectives — {label}
This says whether each priority shows its objectives as charts when someone opens the card.

> Initiatives Gantt.

### design.card.gantt.which — {label}
The card shows the organisation's active initiatives, and never confidential ones. The second choice leaves out those that serve no priority.

### design.card.gantt.group — {label}
Priority puts each initiative under the priority it serves, in the order of the Priorities tab.

### design.card.gantt.rows — {label}
The first choice shows each initiative with its actions below it. The second draws one bar for each, across its stages.

### design.card.gantt.org — {label}
The card shows this organisation's initiatives. Empty means the site and department of the board.

### design.card.gantt.weeks — {label}
The card opens on this many weeks, with the meeting's week in the middle. Without a choice it opens on 4 weeks.

> Escalation viewer.

### design.card.escalation.names — {label}
Each row gives a group of actions a name people know. With no rows, each group takes the name of its card.

> The one setting several kinds share: under Card specific, last.

### design.card.noactions — {label}
Turn this on to stop people raising new actions from this card. They can still finish and change the ones already there.

> The foot of the popup.

### design.card.save — {label}
The board keeps your changes only when you press this. Until then, Cancel leaves the card as it was.
