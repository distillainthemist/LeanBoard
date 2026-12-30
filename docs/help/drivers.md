# Help — Value drivers
prefix: drv

The callouts of the Value drivers tab and of a driver's popup. The
simulation is parked (improvement/vdt/valuesTab.ts offers no way into
it), so it has none. The format, the writing standard and `{label}` are
as in priorities.md. A line that begins ">" is a note, not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## drv.values — The value drivers
covers: improvement/vdt/valuesTab.ts improvement/vdt/tree.ts

### drv.values.site — The site
Each site has its own tree. Choose another site to see its tree.

### drv.values.period — The period
Every figure on the tree is for this period. Press an arrow to move to another one.

### drv.values.show — Which figures
Choose whether the tree shows the plan, the forecast or the actual figures.

### drv.values.compare — A comparison
Choose a second set of figures to compare with. Each driver then shows the gap between the two.

### drv.values.process — The process
Choose a process to pick out its drivers. The others turn pale and stay in the tree.

### drv.values.import — {label}
Press this to paste plan and forecast figures for many drivers. The app matches each line by the driver's name.

### drv.values.node — A driver
Each box is one driver, and the boxes to its right feed it. Press a box to open its values.

### drv.values.node.computed — The ⨍ sign
at: left
The app works this figure out from the drivers to its right. The formula is in the box.

### drv.values.node.leading — Leading
at: top
A leading driver influences the one it joins, but is not part of its formula. A dashed line joins them.

### drv.values.node.value — Its figure
at: left
This is the driver's figure for the period. A dash means that there is none.

### drv.values.node.state — Its state
at: left
This driver has a state, not a number. The box shows the latest one in the period.

### drv.values.node.gap — The gap
at: right
This is the gap to the figures you compare with. Green means higher and red means lower, whichever is better.

### drv.values.node.source — Its source
at: bottom
This names where the figures come from. Press it to open the source, where it is a link.

### drv.values.node.fold — The arrow
at: right
Press this to fold the drivers that feed this one. Press it again to show them.

## drv.driver — A driver's values
covers: improvement/vdt/valuesTab.ts improvement/vdt/grid.ts

> The popup of one driver. Its grid is the values grid of imp.values
> (improvement.md), whose words it takes: a change to the grid is made
> there. The rows carry both names in improvement/vdt/grid.ts.

### drv.driver.about — How it is measured
This line gives how often the driver takes a reading, and its unit. “Folds by” says how readings combine into one figure.

### drv.driver.formula — The formula
The app works this driver out, so you enter no readings here. Open one of the drivers it uses.

### drv.driver.page — The periods
same: imp.values.page

### drv.driver.plan — The Plan row
same: imp.values.plan

### drv.driver.limits — Forecast and limits
same: imp.values.limits

### drv.driver.actual — The Actual row
same: imp.values.actual

### drv.driver.state — The state
same: imp.values.state

### drv.driver.paste — Paste from Excel
same: imp.values.paste

### drv.driver.csv — {label}
same: imp.values.csv

### drv.driver.dated — {label}
Press this to record a reading on an exact day. Use it for several readings in one period.

### drv.driver.done — {label}
same: imp.values.done
