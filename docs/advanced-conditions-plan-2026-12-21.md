# Advanced winning conditions card: plan

Started 2026-12-21. Status: **built on 2026-12-21, every stage; one test round to come. Not released.**

This is planned work, so every open point is walked with Ben one at a
time and its decision recorded here before anything is built.

## Where it came from

Ben, 2026-12-19: requests are arriving for cards that combine several
cards into one. The lead example was a slide, "Our Winning Conditions":
a row for each area (Bake, Green, Rodding Room, Maintenance), each with
its own three conditions rated over a week, and a "Top 3 Priorities"
column, filled in by rotating crews at shift start.

Three ideas were reviewed and set aside for now: a card composed of
cards, a freer board grid, and a board without borders or gaps. The
slide needs none of them. They wait for a request that one card type
cannot absorb.

## Ben's description (2026-12-21, as given)

> The advanced winning conditions card allows a combination of winning
> conditions capture, but also shift/day specific information to be
> captured.
>
> 1. Select a set of departments or areas which each gets a "Super-row"
>    within the advanced winning conditions card.
> 2. Where a set of areas are selected, sets of crew rosters can be
>    further selected to get sub-rows. This allows for an area that for
>    example has both day and continuous shift crews defined.
> 3. There is an option to either: have standard winning conditions for
>    all "super-rows", or specific winning conditions for each
>    "super-row".
> 4. The winning conditions *(the item stops here)*
> 5. For each super-row, there is the ability to further have specific
>    data capture fields that are customisable (along the lines of
>    capture / canvas card options).
> 6. The general layout is the winning conditions will show a general 7
>    days, but the specific capture fields can be hidden/unhidden to see
>    a longer trend, with the ability to move back/forward in time to see
>    the history.
> 7. The standard 7 days should be kept a fairly tight width, to allow
>    for plenty of custom capture space.

## Checked against the code (2026-12-21)

| Need | What exists |
|---|---|
| A value for each row, day and shift | `ben_ltkcardseries`, keyed board, card, series key (120), date, shift (`-`, `D`, `N`). The Winning conditions card already keeps its ratings there (`store/seriesMap.ts`, `cardRegistry.ts`) |
| Capture values by day or shift | The same table: `ben_value` (400), `ben_valuejson` (4000), `ben_who` |
| History, back and forward | `listSeries(board, card, from, to)` reads by date window |
| Rosters under an area | `shared/schema/teamRosters.ts`: a site's patterns (`SitePattern`: places, day start), and each team's `pattern` and `place`. `coveredTeams` lists an org's teams on a pattern |
| Which crew was on | `placeOfOccurrence` and `teamsOnShift` (`store/boards.ts`) |
| Day crews | A plain Monday to Friday team has NO pattern, so a "day crew" sub-row is the area's teams without a roster |
| Grain | Today one card setting (`day`, `weekday`, `week`, `shift`). Here it can come from each roster |

No new table or column looks necessary: likely an app-only release. Not
certain until the design is done.

Today's card (`controls/ConditionsCard`): one flat list of conditions,
each with a prompt; a header of weekday and date; tap to cycle unset,
good, issue; hold to raise an action; at shift grain a cell splits
diagonally into day and night; cells stretch to fill the card's width.

## Where the cost is

| Piece | Why |
|---|---|
| The settings editor | Rows holding their own conditions and fields go past the flat `objectList`. It needs its own builder, as `captureColumns` and the card studio have |
| Tight cells on touch | A narrow cell split into two halves is a very small target |
| Height | Seven areas of three conditions is 21 lines before a second roster. Needs most of a board, and a stacked layout on a phone |
| Field types | Canvas has 20. A first version needs a short list that fits a row |

A known limit: a crew that also rates winning conditions on its own
board would enter them twice. This card does not read other boards.

## The walk

| # | Point | Decision |
|---|---|---|
| 1 | What repeats for each roster inside an area | **EVERYTHING: EACH ROSTER IS A FULL ROW** with its own conditions and its own capture fields; the area is the heading over its rosters; an area with one roster is a single row (Ben, 2026-12-21: "Each roster is a full row.") |
| 2 | Item 4, which stops at "The winning conditions" | **NOTHING MORE: THE CONDITIONS BEHAVE AS ON TODAY'S CARD** (tap to cycle, hold to raise an action, a prompt under the name, weekday and date over each column), **AND THE MARKS NEED SEVERAL STATES AND COLOURS**, not only good and issue (Ben, 2026-12-21: "Nothing more. We do need the ability set multiple states / colours?") |
| 2a | How the states are defined | **ONE SET FOR THE WHOLE CARD, UP TO FOUR STATES**, set up as the SQDPC card's status codes are (Ben, 2026-12-21: "One set for the whole card, up to four states"). The precedent is the SQDPC card's "Status codes" (`statusCodes` in `controls/CardSettings/registry.ts`, `resolveStatusCodes` in `controls/SqdpcCard/types.ts`): up to four tap-cycle states, each a code, a label, a colour from the site's state palette, an icon and a definition; default good and issue; the code is the value kept in the dated series |
| 3 | Conditions: standard, specific, or standard plus extras | **A SWITCH, AS WRITTEN: ALL STANDARD, OR ALL SPECIFIC; AND SPECIFIC MEANS A LIST FOR EACH ROSTER ROW**, not for each area: "Different rosters within an 'area' row may have a different set of conditions to rate, reflecting different work they are doing." (Ben, 2026-12-21, over my recommendation of a standard list plus each area's own; this also corrects my note that an area's rosters share its list). To build in either way: each condition has a fixed id, so a rename keeps its history (today's card keys marks by the condition's NAME, `controls/ConditionsCard/editor.ts`) |
| 4 | Capture fields: different for each super-row, or one shared set | **THEIR OWN SWITCH, SEPARATE FROM THE CONDITIONS**: one standard set with its headings once across the top of the card, or specific fields for each roster row with the labels inside the row (Ben, 2026-12-21: "Their own switch, separate from the conditions"). The slide is the mixed case: specific conditions, standard fields |
| 5 | Field types in the first version | **THE CANVAS TYPES THAT FIT A ROW, PLUS NUMBERED LINES** (Ben, 2026-12-21). In: text, long text, number, decimal, percent, choice, multi-choice, yes or no, status, person, people, date, rating, checklist, link, and the one NEW type, numbered lines (the maker sets how many; it is "Top 3 Priorities" on the slide). Out: heading, rich text, small table, image, date range. To reuse, and to confirm in the design: `paintCanvasValue` (`controls/CanvasCard/display.ts`) draws a value and `canvasFieldDialog` (`controls/CanvasCard/fieldDialog.ts`) edits one. Limits: a value is one series entry per field, row, day and shift, about 4,000 characters at most (`ben_valuejson`); a row is only as tall as its conditions |
| 6 | A field's lifetime: blank each day or shift, or carried | **A SETTING ON EACH FIELD: BLANK EACH TIME, OR CARRIED UNTIL CHANGED** (Ben, 2026-12-21, over my recommendation of blank for every field in the first version). To carry into the design: a value is stored the same way in both, under the day or shift it was entered; "carried" is a READ rule, the latest value at or before the day in view, so it costs a look back before the window (`latestSeriesCell` is the precedent, and the `spec:*` series that carry forward); a carried value shown on a later day must be told apart from one entered that day; a new field starts as blank each time |
| 7 | Item 6: what hiding the fields and stepping through time do | **AS I DESCRIBED IT** (Ben, 2026-12-21: "Yes, as described"). The run of 7 days ends on the meeting's date, cells narrow. The fields show ONE day, the meeting's date to start, its column outlined; another day is chosen by pressing its heading or by the arrows, and the run follows when the chosen day passes its edge. "Hide fields" takes the fields away and stretches the conditions across the card, four or five weeks at the same narrow cell, the arrows then moving a week at a time. Nothing is kept: the card opens with the fields shown and on the meeting's date every time. On the board the tile is a picture, the 7 days and the fields for the meeting's date; hiding and stepping work in the opened card |
| 7a | On a continuous crew's row, which shift the fields show | **THE ARROWS STEP BY SHIFT** (Ben, 2026-12-21): the control reads the day and the shift, the arrows go day, night, next day, the chosen half of the cell is outlined, and a day crew's row shows its one value for the day on both steps. The card opens on the shift the meeting falls in, by the roster's own day start. To confirm in the design: `placeOfOccurrence` works that out from a MEETING's settings that follow a roster; a row's roster on a board that follows none needs the same answer from the site pattern itself |
| 8 | How far back a mark or a field may be changed | **WITHIN THE 7 DAYS ENDING ON THE MEETING'S DATE; OLDER DAYS ARE READ-ONLY** (Ben, 2026-12-21), for marks and fields alike; a closed meeting stays read-only as now (`effectivelyClosed`, `screens/cardEditor.ts`). This is what today's card already allows. The series keeps the last writer (`ben_who`) and no earlier value |
| 9 | A new card type, or a mode of the existing card | **A NEW CARD TYPE, "Advanced winning conditions"** (Ben, 2026-12-21), sharing the rating cell, the day columns and the series mapping with today's card, lifted out for both. Today's card keeps good and issue only: the several states of point 2a belong to the new card. A Link card can show it read-only on another board. The `cardRegistry` chunk ceiling rises for a new card editor, its stated reason |

Following from decision 1, to carry into the design: the data is keyed
by the roster row, not the area; a row's grain comes from its roster;
fields are entered once per roster row.

## Design notes from the code (2026-12-21, after the walk)

| Matter | Finding |
|---|---|
| The settings builder | An app-side module mounted in the card studio's "Card specific" slot (`settingsEditor.setCardSpecificSlot`, `screens/cardStudio.ts`; `problems/cardFilterSettings.ts` is the precedent), so it can read the site's tree, teams and roster patterns (`store/siteTree.ts`) |
| Size of the settings | A board's manifest holds 1,048,576 characters, an instance's override 100,000: rows, conditions and fields fit |
| The picture on the board | Made from the card's own DOM (`htmlToSvg`), as today's card; controls for the person editing are marked `SCREEN_ONLY` |
| Marks and values | `ben_ltkcardseries`, key "<row id>|<condition id>" or "<row id>|f:<field id>", date, shift; the key holds 120 characters, so ids are short |
| A window's size | Seven areas, two rosters, three conditions, seven days, two shifts is about 600 entries; five weeks with the fields hidden about 3,000. `allWhere` pages at 5,000 |

## Stages

**How the rest runs (Ben, 2026-12-21): "Walk the five design items, then build every stage", then ONE test round.**

| Stage | What it carries |
|---|---|
| A. The lift | The rating cell, the day columns and the series mapping taken out of `controls/ConditionsCard` for both cards; today's card checked unchanged. The new card's model: rows, conditions and fields with fixed ids, the key scheme, parse and serialise, tests |
| B. The card, conditions only | The new type registered; areas and roster rows; standard or specific conditions; up to four states; the narrow run of 7 days; a row's grain from its roster; marks and hold to raise an action; the picture. The builder's first half: areas, rosters, conditions, states |
| C. The capture fields | The fields' own switch; the Canvas types that fit a row, and numbered lines; blank each time or carried; the builder's second half |
| D. Time | The arrows by shift, a day chosen by its heading, "Hide fields" and the long run, the 7-day limit on changes |
| E. The rest | The phone layout, the Link card check, UAT cases, the architecture page and CLAUDE.md |

## Design items (walked 2026-12-21, all five decided)

| # | Item |
|---|---|
| D1 | How areas and rosters are picked in the builder: **DECIDED AS I DESCRIBED, INCLUDING ROWS MADE BY HAND** (Ben, 2026-12-21). Step 1: tick departments or areas in the site's tree (the tick tree of `messages/sendDialog.ts`), the WHOLE site offered, dragged into order (`shared/ui/dragList.ts`). Step 2: under each, the builder lists each roster pattern its teams follow, with its crews, and each team with no pattern by name; the ticked ones get a row; none ticked is one row, one mark a day. A department's list is gathered from its areas' teams. A row's name can be edited. A row follows a rename in Organisation (`placeAfterRenames`); a row whose area or roster is removed stays with its history and the builder says so. A row may also be made BY HAND: a name, and one mark a day or day and night; it shows no crew on shift |
| D2 | Narrow cells against a finger: **HISTORY IN NARROW CELLS, MARKS MADE IN A WIDE CELL** (Ben, 2026-12-21). The run of 7 is about 22 px a cell and shows history; the chosen day or shift is drawn again as one wide cell for each condition, 44 px (the touch size of `docs/ui-standard.md`), beside the fields, and a tap on it cycles the states. Pressing a narrow cell chooses its day or shift. A split cell appears only in the history; the wide cell is always one whole shift. This CHANGES one thing from point 2: an earlier day is chosen first, then marked. Hold to raise an action stays, on wide and narrow cells alike |
| D3 | The phone layout: **BLOCKS, SWITCHED BY THE CARD'S MEASURED WIDTH** (Ben, 2026-12-21), the rule of the Problems card (`problems/problemCard.ts`: the table is kept only where its columns fit, measured). In blocks: the arrows and the day and shift stay at the top; each roster row is one block headed by its area and roster; a condition is a line with its name and the wide cell; the fields stack under the conditions, each with its label above, a standard set included; history is behind "Show history", which swaps the fields for the run of 7 narrow cells. A tablet sideways (about 1,000 px) should keep the table: to be measured in the harness |
| D4 | What an action raised from a cell carries: **WORDS ONLY** (Ben, 2026-12-21): the issue line is filled in with the area, the roster, the crew on shift, the condition, the day and the shift ("Bake · Shift crew B · Cranes available · Mon 21 Dec, night"); a row made by hand names no crew. Nothing changes in how an action is saved: it is raised at the board's organisation and shows under an area when someone who sits there is assigned (`actions/orgStamp.ts`, which stops at area). NOT taken: recording the row's area as where it was raised |
| D5 | How a carried value is told apart from one entered that day: **GREY, WITH THE DAY AND SHIFT IT WAS ENTERED** (Ben, 2026-12-21), such as "since Fri 18 Dec, night": grey paired with words, as the standard asks. With it: typing in a carried field stores the new value under the chosen day or shift, and it shows as normal from then on; clearing the field stores a deliberate blank for that day or shift, so later shifts see an empty field |



## What was built (2026-12-21)

| Stage | As built |
|---|---|
| A | The card's model and rules, pure, with tests (`controls/AdvancedConditions/types.ts`). A series entry can carry a long value: `ben_valuejson`, in the table since v0.12.0, first written by this card |
| B to D | The card (`editor.ts`, `styles.ts`), its mount as a lazy chunk (`app/src/conditions/advancedCard.ts`), the card type registered, the builder (`advancedSettings.ts` over `build.ts` and `rosters.ts`) |
| E | Blocks where the table does not fit; a board's cards follow a rename in Organisation (`renames.ts`, `moveBoardsWithRenames`); UAT-RIT-049 to 054; the architecture page and CLAUDE.md |

**No table or column was added: an app-only release.**

### Corrections to what the plan said

| The plan said | As built |
|---|---|
| "The lift": the rating cell, the day columns and the series mapping taken out of today's card for both | NOT lifted. Today's card is untouched. The series mapping was already shared (`store/seriesMap.ts`); the new card's cells and day columns differ enough (narrow history, a wide cell, several states) that sharing them would have changed today's card for no gain. The days are walked by calendar fields in the new card |
| The `cardRegistry` chunk ceiling rises | It does not. The card is its own lazy chunk, as the Problems card is: a board without one pays for a wrapper only |
| A value holds about 4,000 characters | True, and it needed the series store taught to use its long column, which it never had |

### Decided while building (not walked; each is a small choice)

| # | Choice | Why |
|---|---|---|
| B1 | With the fields hidden, pressing a day in the long run OPENS that day: the fields come back on it | The long run has no wide cell; a day pressed is a day asked for |
| B2 | A "This meeting" button appears once the card is stepped away from the meeting's day and shift | One press back from anywhere in history |
| B3 | Where a place has several rows it gets a heading band; where every place has one row, the place's name stands in the row's own head | The slide's look for the simple case, without a wasted column |
| B4 | A row with more numbered lines than conditions keeps every line the same height, the spare lines empty | The lines stay beside the conditions |
| B5 | The states are edited in the card's ordinary settings ("States"), not in the builder | It is the safety cross's own field, reused whole |
| B6 | A choice field's options are typed as a comma-separated list | The capture card's option builder is far larger; icons on options can follow if asked for |
| B7 | A field has no hint box in the builder | Lean settings; the model holds one |
| B8 | On the board's overview, a tile too narrow for the whole table shows the conditions and their days WITHOUT the fields, before it falls back to blocks | A tile is looked at, not filled in; blocks showed one row |
| B9 | The card's stored picture is taken only while the card is on the meeting's own day and shift | The plan's "the tile is the meeting's date" |
| B10 | A department's rows are gathered from its areas' teams, so a team shows under its area AND under its department | D1, as decided; said here because it reads oddly at first |
| B11 | Switching conditions or fields to "Specific to each row" gives each row a copy of the standard list with the SAME ids | What was captured under the standard list still shows |
| B12 | The card opens by the first day-and-night row's roster's day start; six o'clock for a row made by hand | 7a's "to confirm in the design" |
| B13 | A meeting before the day start belongs to the night that began the day before | A 05:30 handover is the end of last night's shift |

### Found, not part of this work

Today's card walks its seven days in milliseconds
(`controls/ConditionsCard/types.ts` `buildPeriods`), which loses a day
from the window in the week after clocks go forward. Sites with
daylight saving only. Not fixed here: today's card was to stay
untouched. Raised as a task of its own.

### Seen in the harness (pictures and presses at the place)

The card at a board's width with the slide's four places; marks in the
wide cell and the cycle of three states; a narrow cell pressed, a day's
heading, the arrows, "This meeting"; the numbered lines dialog and the
Canvas card's own number dialog; a carried value with its "since" line,
including one from 50 days back read by its prefix; Hide fields, the
long run of four weeks, stepping back two weeks with the earlier weeks
loaded on demand, a day pressed in the long run; "Older than 7 days:
read only"; a night meeting opening on the night shift with the
night's crew; the 380 px blocks and their history; a tile; a read-only
card; the builder with the tick tree, a roster ticked, a team ticked, a
row by hand, and the preview following.

Scripted, not pressed by hand: holding a cell to raise an action (the
form opened with the right words).

### NOT seen — for the test round, or recorded as unseen

- Anything hosted: the real series table, the long column written
  through the connector, the real card studio saving the builder's
  settings, a real site's rosters and teams.
- A touch screen: the wide cell at 44 px tall, a hold with a finger.
- Two people marking the same card at once.
- A rename in Organisation moving a live board's card.
- The Link card showing this card on another board.
- A tablet sideways keeping the table (measured only at 1,200 px and
  380 px).
- A pattern whose grain changes after marks were made (a night added to
  a day-only pattern): the earlier marks are kept under the day and are
  not shown in the split cell.

## The test round (Ben, hosted, on dev)

Dev holds `v0.110.0-24-gafe84ec3` (the push log reads "App pushed
successfully", 2026-12-21). One test a message. A part not reached is
recorded as NOT tested.

The shell chunk (`index`) stands at 27,074 bytes of its 27,669 ceiling:
each new lazy chunk adds a line to its load map.

| Test | What it checks | Result |
|---|---|---|
| 1, first run | Setting the card up in the real card studio: areas, rows, conditions, fields, save, read back | **FAILED at step 2** (Ben, 2026-12-21, with a picture): "Areas and rows" stayed on "Loading…" with no "Choose areas…" button. Steps 3 to 6 NOT reached. **Cause:** the builder repainted after its load only `if (box.isConnected)`; the card studio opens on Common and keeps the card-specific pane OUT of the page until that tab is opened, so a load that ended first was dropped for good. My harness mounted the builder straight into the page, a made-up host, which is the lesson already in CLAUDE.md from 2026-12-16. **Fix:** the load always repaints; a test holds it. **Seen after the fix, in the REAL studio** (`problems.html?studio=1&type=AdvancedConditions`, pressed by place): opened on Common, waited, opened Card specific: "Choose areas…" is there; the tree opened over the studio; Bake ticked and Done: its box, its two crews and "Row by hand" show, and the preview follows. To be run again by Ben |
| 1, second run | The same six steps, on build `v0.110.0-26-g73529985` (push log: "App pushed successfully") | **Pass** (Ben, hosted, 2026-12-21) |
| 2 | The card in a meeting: the layout, the bar's date and shift, the crew on shift, the wide cell stepping through the states, marks on their own rows, marks still there after the player is closed and reopened (the first write to the real series table) | **Pass** (Ben, hosted, 2026-12-21) |
| 3 | Moving through days and shifts: the arrows by shift, the crew following, no step into the future, a narrow cell and its lower half choosing a day and a night, a mark landing on the chosen day, "This meeting" | **Pass, with a finding** (Ben, hosted, 2026-12-21): "the only confusing thing I have found when I choose the night shift part of a cell, it labels the whole focus column night, where as day crews it is a dayshift we are marking up." The wide column's heading reads "Night" for every row, though a day row's wide cell marks its DAY (`cellShift` gives "-"). The data is right; the label is wrong for day rows. Taken to Ben as one decision |
| 3, the finding | What each row says it is marking | **Decided (Ben, 2026-12-21): "A plain heading, each row names its own day or night"** (choice A of two; B would also have greyed day crews while a night is chosen, not taken). Built: the wide column is headed "Mark" always; on a card that steps by shift each row's head reads its own "Day" or "Night" before the crew on shift (`rowMarking` in `types.ts`, the table and the blocks alike, two tests); a card with no night rows is unchanged. UAT-RIT-050 updated. Seen in the harness on a night meeting, by a picture: "Night · Bake B crew on" on the roster's row, "Day" on the day crew's row, "Night" on a row made by hand. Hosted: NOT yet seen |
| 4 | The row labels hosted (heading "Mark", each row its own "Day" or "Night"), and the capture fields: numbered lines, a field blank each time, a carried field in grey with "since", a carried value made the shift's own, a carried value cleared and still empty a shift later | **Pass** (Ben, hosted, 2026-12-21, build `v0.110.0-30-ge3e8d101`), **with a request**: "for the day/night history squares, can we keep a diagonal line so it is clear for these rows there is a day night split?" |
| 4, the request | A diagonal line on every day and night history cell | Built as asked, no decision needed: every narrow cell of a shift row has a 1.5 px line from corner to corner (`splitFill` in `types.ts`, one test). The line is the card's background where either half has a mark, and grey where both are empty, because the background would not show against two empty halves. A row with one mark a day has no line. UAT-RIT-050 updated. Seen in the harness by pictures: green over green, mixed halves, five weeks of empty cells, the board tile. Hosted: NOT yet seen |
| 5 | The diagonal line hosted; a value of about 600 characters saved and read back after the player is closed and reopened (the long column through the connector); a value past 4,000 characters refused or held | **Pass** (Ben, hosted, 2026-12-21, build `v0.110.0-32-gd92e7851`), **with two findings**: "the popup for long text entry starts as a single line - would be better to have a few lines" and "in card specific settings, anytime I make a change e.g. add a field it bumps me to the top of the pane, forcing me to scroll back down continually" |
| 5, the two findings | The long text popup's box, and the properties pane's place after a change | Both built as asked, no decision needed. **The box:** the popup is the Canvas card's own (`canvasFieldDialog`), and its long text box was a bare textarea with no style rule at all; it is now the toolkit's text area, six lines (`LONGTEXT_ROWS`). This changes the Canvas card's long text popup too, the same way. **The pane:** every change redraws the builder, which emptied its box first; the pane collapsed, the properties pane lost its scroll and stood at its top. The redraw now holds the box's height while it is emptied and drawn again (a test holds it). UAT-RIT-049 and 051 updated. Seen in the harness: the long text popup by a picture, six lines; in the REAL card studio, scrolled down, "+ Field" pressed by its place twice, the pane's scroll read before and after: 46.5 and 46.5, then 107.5 and 107.5. Hosted: NOT yet seen |
| 5, the long text box on the Canvas card | Whether the six lines stay on the Canvas card's long text popup too | **Decided (Ben, 2026-12-21): "Keep the six lines on the Canvas card too."** Nothing more to build: it is the one popup. Dev holds `v0.110.0-34-g1dd639fd` (push log: "App pushed successfully") |
| 6 | The two fixes hosted (the pane holds its place; the long text box opens several lines tall), and the long history: "Hide fields", the run of several weeks with its month labels, stepping a week at a time, a day older than seven days opened read-only, "This meeting" | **Pass** (Ben, hosted, 2026-12-21, build `v0.110.0-34-g1dd639fd`) |
| 7 | Raising an action from a cell hosted: a hold on a wide cell opens the action form and leaves the mark alone; the issue line names the area, roster, crew, condition, day and shift; the action saves and shows in the board's actions; a hold on an earlier night's half names that day and "night" | **Pass** (Ben, 2026-12-21, build `v0.110.0-34-g1dd639fd`). Ben did not say whether a touch screen was used, so the hold on touch is not recorded as seen |
| 8 | The board's tile and a closed meeting hosted: the tile shows the meeting's own day and shift after the card was stepped elsewhere, in the table layout; a closed meeting's card opens on its own day, nothing in it can be changed, and the arrows and the long history still work | **Pass** (Ben, 2026-12-21, build `v0.110.0-34-g1dd639fd`) |
| 9 | The card where it is narrow, hosted: blocks headed by area and row with "Day" or "Night" and the crew, each condition a line with its wide cell, the fields beneath under their labels, nothing scrolling sideways; a mark and a field value saved; "Show history" and "Show fields"; a narrow cell chooses its day | **Pass** (Ben, 2026-12-21, build `v0.110.0-34-g1dd639fd`). Ben did not say whether a phone or a narrowed window was used, so the card on a real phone is not recorded as seen |
| 10 | The card shown on another board through a Link card, hosted: the tile, the card opened with its marks and values, nothing in it changeable, the arrows and the long history working, and a new mark made on the first board showing on the Link card | **Pass** (Ben, 2026-12-21, build `v0.110.0-34-g1dd639fd`) |
| 11, first run | A rename and a removal in Organisation, hosted | **FAILED at step 2** (Ben, 2026-12-21, build `v0.110.0-34-g1dd639fd`): an area renamed from Rehab to Regrowth still read "Rehab" on the card, and the card's settings said the area was no longer in Organisation. Steps 3 to 6 not reached |
| 11, the cause and the fix | `manifestAfterRenames` (`app/src/conditions/renames.ts`) read a slot's settings under `settings`, the name the PARSED slot has in memory. A stored manifest keeps them under `settingsJSON` (`slotToJson`, `store/mappers.ts`), so the rule found no card on any real board and wrote nothing. Its test had made up a manifest with the same wrong key, so it passed. Fixed: the rule reads and writes `settingsJSON`, as an object or as text; the test builds its manifest with the store's own `serializeManifest` and reads the result with `parseManifest`, with cases for an archived slot and for settings held as text | Built 2026-12-21. Checked by tests only: a rename cannot be made in the harness. Ben's card is put right by renaming the area back and then again, which is the retest |
| 11, second run | The same test on build `v0.110.0-41-g376ca941`, by renaming the area back to Rehab and again to Regrowth: the note gone from the card's settings, the heading and the issue line reading "Regrowth" with every mark kept, Regrowth ticked in the tree, and an area removed in Organisation kept on the card with its note | **Pass** (Ben, 2026-12-21). Ben did not say that step 7, the removal, was skipped |
| 12 | What the new card must not have changed, hosted: today's Winning conditions card (rating, the hold, its tile), the SQDPC card's status codes setting changed, saved and shown, the Canvas card's long text popup six lines tall and its other field types as before | **Pass** (Ben, 2026-12-21, build `v0.110.0-41-g376ca941`) |

**The test round is complete (2026-12-21).** Twelve tests, all passed; tests 1 and 11 failed on their first run and passed on their second. Dev holds build `v0.110.0-41-g376ca941`. Not released: a release waits for Ben's word.

Found in the round and fixed in it:

| Test | Finding | Kind |
|---|---|---|
| 1 | The builder stayed on "Loading…" in the real card studio | Fault |
| 3 | A night chosen labelled the whole wide column "Night" | Design, decided by Ben |
| 4 | A diagonal line on every day and night history cell | Request |
| 5 | The long text popup opened one line tall; the Card specific pane jumped to its top on every change | Request and fault |
| 11 | A rename in Organisation did not reach the card | Fault |

Not recorded as seen:

| What | Why |
|---|---|
| The hold to raise an action on a touch screen | Ben did not say a touch screen was used (test 7) |
| The card on a real phone | Ben did not say whether a phone or a narrowed window was used (test 9) |
| Two people marking the card at once | Dev has no second account |
| A tablet held sideways | Not in the round |
