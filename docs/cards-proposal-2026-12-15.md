# Crews, problems, cascaded messages and meeting metrics — review, decisions and design

Source: Ben's two-page concept "Concept for New Cards.docx"
(2026-12-15): a Cascaded Messages card, a Problem card, and a request
for the Metrics card on cadence meetings. Reviewed the same day against
v0.105.0. Each idea was checked in the code before any question was
asked; Ben then answered fourteen questions one at a time.

**APPROVED by Ben on 2026-12-15** ("Approve, do the read then walk me
through piece 1"). Nothing is built. Each piece is walked item by item
before it is built, as every tranche is.

**The concept grew from three cards to four pieces of work**, because
one answer added a level to the organisation: the crew. Three of the
four carry a schema change. (A fifth piece, "a crew's shift pattern",
stood in the first draft and was WRONG: rosters are already built. See
"Corrected after the first draft".)

## Decisions of record (Ben, 2026-12-15)

| # | Question | Decision |
|---|---|---|
| 1 | A problem elevated to an initiative | **It becomes the initiative**: one record that grows. It may stay on the problem list, with more detail behind it. |
| 2 | Containment and countermeasure | **Words, with actions where needed.** Ordinary actions, marked with their problem. |
| 3 | Moving a problem between levels | **No agreement either way.** A flag makes it visible above, is acknowledged in one tap, and can be cleared. Assigning down hands it over at once. |
| 4 | The drag order | **One order and one backlog for each organisation.** ~~Its managers reorder.~~ **Changed by Ben 2026-12-16: anyone who can use the board reorders**, as for the rest of a problem (piece 3 walk, item 2). |
| 5 | An action elevated to a problem | **The action stays**, as the first containment action. |
| 6 | A dot on the messages card | **An organisation one level down: a crew**, a new level under area. |
| 6a | A crew's roster | **Both**: its people, and its shift pattern. |
| 6b | What a crew can hold | **The daily-management set**: boards, messages, problems, people. An initiative grown from a crew's problem is **owned by the area**. |
| 7 | What comes back from a message | **One thread** for questions and feedback, including a note on the leader's sign-off. Always available, not a switch. |
| 8 | Files on a message | **A link or an attachment**, for the first build. |
| 9 | A meeting's KPIs | **Entered on the card, or linked** to a value driver. |
| 10 | Order | **The foundation first**: the crew level, then metrics, problems, messages. |
| 11 | How a crew is tied to its roster | **A pattern and a place**: each crew picks one of its site's roster patterns and its place in the rotation. |
| 12 | A board shared by several crews | **Must stay possible** (Ben's requirement): one start-of-shift board, taken by whichever crew is on. |
| 13 | A problem raised on a shared board | **The area's, marked with the crew that raised it.** One list carries across the handover. |

Defaults Ben was shown and did not change: a problem's organisation is
the meeting board's own; its owner starts as the action's first
assignee; its due date starts empty; its date raised is the day it is
elevated; its category is required. Eight KPIs to a card. The single
KPI card stays.

## What the review found (before the questions)

**The concept's strong idea is the ladder**: an action, then a problem,
then an initiative, each a larger response to the same issue. The app
has the two ends and nothing between them, and no road from an action
to an initiative at all.

**The criticism, the same for all three cards**: as written, each
would add a second way to do something the app already does once.

| The concept needs | Already in the app |
|---|---|
| Issue, Who, Due, PDCA state, comments, attachments on a problem | An action has every one of these |
| "Sign off for each person, anyone on behalf, recorded" | A shared action's parts, and "Signed off by X for Y" (`mergeAssignees`, `doneBy`) |
| A list scoped to an organisation, filtered per card | The Initiatives Gantt and Priorities cards |
| Selective cascade down the org tree, with a take-back | The priority's Cascade tab (`cascadeRows.ts`) |
| Flag upward for support | ⚑ on an action — but by board, through an Escalation viewer's configured sources, not up the org tree |
| An acknowledgement of a flag | `Acknowledgement` on an escalated action |
| Several KPIs on one card | `improvement/metricsCard.ts`, which today takes its list from an initiative and nothing else |
| A light record with no board and no stages | A single-action initiative (`singleAction`, `boardId === ""`) |
| Typed fields on a record, with a picklist | An initiative's template fields (`fieldValues`, `FieldKind`) |

**Found while tracing the crew level:**

- **A person already has a "Crew"** (`ben_crew` on `ben_ltkpeople`, 20
  characters): in Settings → Users it is PICKED from the crew names in
  the person's site's roster patterns (`crewsForSite`); My day puts
  the viewer's own crew first. So a crew exists today as a NAME inside
  a pattern, site-wide — not as an organisation.
- **Rosters are already built** (found only when Ben pointed to them):
  each site has named roster patterns in its settings
  (`ben_rosterpatterns` on `ben_ltksitesettings`: a name, the pattern
  such as "2D-2N-5O-2D-3N-4O", a base date, the crews in rotation
  order, the day shift's start). An engine
  (`shared/schema/recurrence.ts`: `crewStateOn`, `crewOnShift`) says
  what a crew is doing on any date. A shiftly or daily meeting names a
  pattern; each occurrence is stamped with the crew on shift, and a
  crew-linked person sees it in My day only when their crew is on.
- **An area cannot hold anything.** In the tree it is a bare name in a
  list under its department (`OrgSite.departments[].areas: string[]`).
- **A cadence board's table stores site and department only.** Its
  area lives inside the meeting's settings JSON.
- **The address is written as text** — `company|site|department|area`
  (`orgKey`) — in the owners list and in people's saved preferences.

## 1. The crew level, its people and its roster — 6 to 10 days, schema

The foundation. Nothing else in this proposal needs it except the
messages card, and by Ben's order it comes first so that every card
arrives already knowing about crews.

**What it is.** A fifth level under area: company, site, department,
area, crew. A crew is where a shift's work lives — its start-of-shift
meeting, its problems, the messages it must be told.

**What a crew can hold** (decision 6b): cadence boards, messages,
problems, and people. Priorities, initiatives and documents stop at
area. The address carries the crew everywhere from the start, so
switching one of those on later is a decision about that screen, not
another change to the data.

| Part | Change |
|---|---|
| The address | `OrgRef` gains `crew`. `orgKey` writes five parts; **four-part text must still be read** (`orgFromKey`), since it is stored in the owners list and in preferences. `orgLevel`, `orgParent`, `isDescendant`, `orgPath`, `orgWithin`, `governingOrg` learn the level. 81 places build the key and 32 build an address. |
| The tree | An area becomes a thing that holds crews. 48 reads of `.areas` across 13 files. |
| Settings → Organisation | The editor gains a level under each area. |
| Settings → Users | "Crew" is picked from the tree, in place of the typed box. |
| Boards | A board records its area and crew as columns, so boards can be found by crew. The meeting wizard's organisation picker offers crews. |
| Pickers | Each organisation picker offers crews only where crews are allowed. |
| The SharePoint term set | **Stops at area.** One guard in the Organisation sync, so a crew is never pushed into the term set. |
| A crew's roster | Set ON the crew (decision 11): one of its site's patterns, and its place in the rotation. A day team takes a weekday pattern, or none. |
| The pattern | Its list of crew names becomes its list of PLACES ("A, B, C, D"). Bake's A crew and Green's A crew are different crews on the same place. The editor, the grammar and the engine are unchanged. |
| A rostered meeting | Its crews are picked from the tree — the crews under the board's organisation that are on its pattern — and no longer typed. Each occurrence is stamped with the PLACE on shift, as today, which resolves to the real crews: one on an area's board, one from each area on a department's. |

**Two kinds of crew meeting, both allowed** (decision 12):

| Kind | The board belongs to | Example |
|---|---|---|
| A crew's own | One crew; its roster comes from the crew | A crew's weekly problem-solving session |
| Shared | The area or department above | Start of shift, taken by whichever crew is on |

On a shared board the Metrics card's numbers are the board's, read and
added to by every crew; the messages card shows a dot a crew, and at
each occurrence the dot of the crew on shift is the one waiting; a
problem raised there is the AREA's, marked with the crew on shift at
the time (decision 13).

**Schema.** `ben_area` and `ben_crew` on `ben_ltkboard`; `ben_crew` on
`ben_ltkpeople` widened from 20 characters. Solution-carrying.

**Not changed:** `ben_ltkpriority`, `ben_ltkpriorityassignment`,
`ben_ltkinitiative`. Their address always has an empty crew.

**The risk is the text form of the address, not the amount of code.**
A place that splits the key into four and drops the fifth part would
file a crew's board under its area with no error. So the first step of
the build is a gate, like the address gate: no code outside the model
may split or join an organisation's key by hand.

**Open design points, for the walk:**

1. **The crews people already have.** A person's crew today is a
   place name such as "A". A person in area Bake with crew "A"
   converts cleanly to Bake's A crew; one with a crew and no area
   cannot be placed. Convert by a button in Settings that shows what
   it will make first — or start clean and re-pick.
2. **A crew's leader.** An owner in the owners list, like every other
   level, or a field on the crew.
3. **What the level is called.** "Crew" everywhere, or a word each
   company sets ("team", "shift").
4. **A person in two crews**, such as a relief supervisor.
5. **A department with no areas.** Whether a crew can sit directly
   under a department.
6. **Existing rostered meetings.** Their typed crew names keep working
   as places. Whether to convert each to picked crews at once, or as
   each meeting is next edited.
7. **A pattern's places with nobody on them.** A place no crew has
   taken, under a given area.

## 2. The Metrics card on a cadence board — small, no schema

**Not a second card.** The one Metrics card takes its list of metrics
from wherever it is mounted: an initiative's own metrics on an
initiative's board, as today; **the card's own list** on a cadence
board, held in the card's settings and edited with the same metrics
editor an initiative's Edit details uses (`renderMetricsList`).

Each metric is either the card's own, typed in at the meeting, or
**linked to a value driver**, in which case every board showing that
driver reads and writes the same numbers (decision 9). The linking and
the per-row storage already exist (`metricLocation`: the driver's
series when linked, else a place under the card).

| Detail | As proposed |
|---|---|
| How many | Eight, the limit an initiative has (`INITIATIVE_METRIC_CAP`) |
| The single KPI card | Stays: one large chart for a headline measure |
| A closed meeting | Shows the card as it stood, by its stored picture, as every card does |
| Between meetings | The numbers are the board's, shared by every meeting of it; they do not reset each meeting |

**Open design point:** whether a metric on a meeting's card can also be
linked to a metric that already lives on an initiative or on a
priority, and not only to a value driver. Not asked for; left out
unless Ben wants it.

## 3. The problem card and the ladder — large, schema

**A problem is a light kind of initiative.** This follows from decision
1: if a problem becomes an initiative as the same record, it was one
from the start. Checked against the code after the questions:

| A problem needs | An initiative already has |
|---|---|
| An organisation, and other organisations that see it | `org`, `alsoOrgs` |
| An owner | The owner role |
| A flag, with a note | `flag`, `flagNote` |
| Updates | The commentary trail |
| Category, containment words, countermeasure words, due | Template fields of the right kinds: picklist, long text, date (`fieldValues`) |
| Actions under it | `initiativeId` on an action, grouped by its issue |
| A life with no board and no stages | The single-action kind |
| Attachments | Built |

So a problem is stored on `ben_ltkinitiative`, as a kind of its own.
**Elevating it gives the same row a full template**: stages, a board, a
charter, metrics. Nothing is copied and nothing is linked.

**What is new:**

| Part | Detail |
|---|---|
| The kind | A row says it is a problem. The Improvement tab lists problems only once elevated; the problem list shows both (decision 1). |
| Where it was raised | Kept separately from who owns it. One idea doing four jobs: a crew's problem elevated to its area still shows on the crew's list (decision 6b); one assigned down says where it came from; one flagged says whose it is; and one raised on a SHARED board is the area's, marked with the crew on shift (decision 13), so the next shift sees it and the card can be filtered to one crew. |
| The order | A rank and a backlog mark, one for each organisation (decision 4). A parent ranks its own list, in which a flagged problem from below takes a place. |
| PDCA with no stages | A problem carries its own PDCA state until it has stages. |
| The flag | The same ⚑ and the same one-tap acknowledgement an escalated action has, but by the org tree. Cleared by the parent or by the owner. |
| The card | A window onto an organisation's list, like the Initiatives Gantt card: the board's organisation by default, with saved filters on the card (category, owner, flagged, raised here). "View past problems" lists the closed ones. |
| The row | #, Date, Category, Issue, Containment, Countermeasure, Who, Due, Status, Updates, ⚑ — the paper board's columns. Containment and Countermeasure show their words and "2 of 3 done" (decision 2). The row opens the problem. |
| Action → problem | On an action: "Elevate to a problem". The action stays and is listed under Containment; its Issue becomes the problem's issue (decision 5). |
| Problem → initiative | On a problem: "Elevate to an initiative", choosing a template. The row gains its board and stages. A crew's problem moves to its area as it is elevated (decision 6b). |
| Assign down | On a problem: "Assign to…", an organisation below. At once, and the new owner is told (decision 3). |
| Categories | A defined list, in Settings. |

**Schema.** Columns on `ben_ltkinitiative` for the kind, the raising
organisation, the rank and the backlog mark; the crew column, since a
problem may be a crew's. A problem-shaped template is seeded.
Solution-carrying.

**Risks, named:**

- **Problems in initiative counts.** Every place that counts or lists
  initiatives must decide whether an un-elevated problem counts: the
  Improvement tab, a priority's tallies, the Gantt card, health checks,
  the "Other" strip. The proposed answer is one rule, "an initiative
  proper", read by all of them — and a gate so a new reader cannot
  forget.
- **Two escalations that look alike.** ⚑ on an action asks the level
  above for help with that action. Elevating says "this needs a plan".
  The words on the two buttons have to keep them apart.
- **The existing ⚑ travels by board**, and a problem's by organisation.
  This proposal does not change how an action's flag travels. It is
  worth deciding, later, whether both should follow the tree.

**Open design points, for the walk:** who may elevate an action; who
may assign down (the managers of the assigning organisation, by
analogy); whether closing a problem asks about its open actions, as
completing a priority does; what the card shows on a phone.

## 4. The cascaded messages card — medium to large, schema

**What it is.** A message is written at a level and cascaded to chosen
organisations below. At each level a leader signs off that it has been
delivered to the level beneath. The card shows a row a message and a
column for each child organisation, with a dot for each organisation
one level further down (decision 6): at an area's meeting, a dot is a
crew.

| Part | As proposed |
|---|---|
| A message | Due, the words, and a link or attachment (decision 8). Written by whoever manages the organisation. |
| Cascading | Ticks on the organisations below, as a priority's Cascade tab has; a level that receives one chooses which of ITS children get it. One message, however far it travels — never copied. No accept or decline. |
| Delivery | A record for each organisation the message reaches: delivered or not, by whom, for whom, and when. "Signed off by X for Y", as an action's part records it. |
| The dot | Filled when that organisation's delivery is signed off. The cell's colour: delivered, pending, overdue. |
| Overdue, for a crew | By the roster that already exists: a message is overdue for a crew when the crew has been ON SHIFT since the due date and it was not delivered — not when the date merely passed during its days off. A crew with no pattern is overdue by the date. |
| The thread | Questions and feedback in one place, each marked as one or the other; a question is open until answered. A leader's sign-off can carry a note, which joins the thread as that crew's feedback (decision 7). Seen by everyone the message reached; the level that wrote it sees all of it, with where each came from. |
| Leaving the card | A message past its due date with every delivery signed off moves to "Past messages". |
| Telling people | The app can already send a Teams message. Whether cascading tells the receiving leaders is a walk decision. |

**Reuse.** The sign-off record is the action's. The thread is the
comment list's shape. The cascade ticks are the Cascade tab's. What is
new is the message itself, its deliveries, and the matrix.

**Schema.** A messages table and a deliveries table, both carrying the
five-part address. Solution-carrying.

**Not in the first build** (decision 8): filing an attachment into a
working folder or the DMS; and the message's own delivery record filed
as evidence. **That last one is a different requirement** — proof that
a briefing reached every crew — and if it is ever the real need, it
changes how carefully a sign-off on someone's behalf must be recorded.

**Open design points, for the walk:** whether a lower level may add a
note of its own to a message it passes on; whether a message can be
withdrawn once cascaded, as a cascade can be taken back; how wide the
matrix gets at a company with eighteen sites, and what the card shows
on a phone.

## Corrected after the first draft (2026-12-15)

Two things in the first draft of this document, and in what I told Ben
during the questions, were wrong. Both were found when Ben asked how
crews would interact with the roster patterns in the site's settings.

| I said | The fact | What it changed |
|---|---|---|
| A shift pattern would be a new concept, a large piece of work of its own | Rosters are built: named patterns per site, a base date, crews in rotation order, an engine, and meetings that follow them | Piece 5 is GONE. Assigning a pattern and a place to a crew is part of piece 1; "overdue by shift" is a small part of piece 4 |
| A person's crew is a free-text box | In Settings → Users it is picked from the site's patterns. The typed box is on the older People screen | The conversion is cleaner: today's crew names are the patterns' places |

**Why it was missed.** The trace followed the organisation's address
and the people table. Rosters live with the cadence settings and the
meeting recurrence engine, and "crew" was only searched for where it
touched a person.

## The cadence side, read before the piece 1 walk (2026-12-15)

Read because the first trace never looked here: the meeting wizard, the
recurrence engine, the scheduler, My day and the settings.

| Finding | Where | What it means for crews |
|---|---|---|
| A meeting holds a COPY of its roster | The wizard's "site roster" pick writes the pattern, the crew list and the base date into the meeting's own settings (`MeetingWizard/editor.ts` ~1053–1100; matched back by the pattern's text) | A site's pattern corrected in Settings does not reach its meetings. With crews pointing at the same pattern there would be three copies of one roster |
| A person's crew is held in THREE places | On the person (`ben_crew`: Users, My profile); on each meeting's participant entry (`participants[].crew`, a select beside each person, "Every meeting" = always attends); and read from the person again by the scheduler's "my crew" filter | They can disagree. One of them has to become the fact |
| An occurrence is stamped with ONE crew name and a shift | `crewOnShift` returns the first listed crew on that shift (`shared/schema/recurrence.ts`); the walk header reads "Day shift · Crew A" | The name is a PLACE in the rotation, which is what decision 11 makes it |
| My day shows a crew-linked person only their crew's occurrences | `LeanHub/types.ts` ~198: participant's crew equals the occurrence's crew | Becomes: the person's crew is on the place on shift |
| The scheduler filters to the viewer's crew by default | `MeetingScheduler/editor.ts`: a crew badge on each occurrence, coloured by rotation order, a one-tap "every crew" | Unchanged in look; reads membership |
| Card content carries from the previous occurrence, whatever crew held it | `store/instances.ts` `createInstance`: "the carry chain follows the meeting, never the crew" | Already what decision 13 wants: a shared board hands over |
| A site admin sets department and crew for their own site's people; changing a person's site clears their crew | `screens/settings.ts`, Users | The rule carries over to picking a crew from the tree |
| The pattern editor draws a 28-day preview, crew by day | `screens/settings.ts` ~537 | Kept; its rows become places |

Nothing in the Utilities app's Cadence tool reads crews or rosters.

## The walks

### Piece 1 — the crew level, its people and its roster (walked 2026-12-15)

| Item | Decision | Ben |
|---|---|---|
| 1, where a crew can sit | UNDER AN AREA, ALWAYS. A strict tree with no gaps: company, site, department, area, crew. A department with no areas adds one first. (A crew with no area in its address is where a board would be misfiled.) | Choice 1 |
| 2, a crew's leader | AN OWNER, LIKE EVERY OTHER LEVEL: set in Settings → Organisation on the crew's row; more than one allowed (a leader and a step-up). A crew's things — its problems, its messages' sign-off, its own board — are managed by its owners, the owners of the area, department and site above, and admins. **Found in the walk:** an area's owner is recorded today and governs nothing (`governingOrg` sends an area to its department). For the daily-management set an area's owner COUNTS; for priorities an area stays governed by its department, unchanged | Choice 1 |
| 3, one roster, read and not copied | **From the read:** a meeting COPIES its site's pattern, crews and base date, and a held meeting works its crew out each time (nothing stored). Decision: EVERYONE READS THE SITE'S PATTERN — crews and meetings alike; a pattern gains an identity of its own, so a rename breaks nothing; existing meetings are matched to a site pattern by their text (as the wizard does), and one that matches none keeps its copy and says so. The pattern editor warns how many crews and meetings follow a pattern before it is changed. NOT proposed: a roster that changes from a date (changing a pattern re-labels the past, as it does today) | Choice 1 |
| 3, Ben's note | Some meetings are not tied to a rotating roster, and some crews are a plain Monday to Friday crew with no alternates. Rule: A ROSTER IS OPTIONAL ON A CREW, and its absence is normal — no places, and "on shift" is by the calendar. An unrostered meeting is untouched | Noted |
| 4, a person's crew in one place | **From the read:** a person's crew is held on the person AND on each meeting's participant entry. Decision: MEMBERSHIP IS THE FACT — set once, in Users or My profile; the wizard's per-participant crew select goes, replaced by one tick, "attends every occurrence". A participant in a rotating crew sees its occurrences; one in a crew with no roster, with no crew, or with the tick sees every occurrence. ONE crew for each person; a relief leader belongs to one and can be a step-up owner of another | Choice 1 |
| 5, the crews people already have | START CLEAN (Ben: "we haven't really assigned anyone to crews yet"). Crews are made by hand in the Organisation editor and people placed as they are assigned; no conversion tool is built. Noted for the build: a person's stored site, department, area and crew name already read as membership once a crew of that name exists under their area, so nothing about a person's record changes | Choice 2 |
| 6, the rostered meetings that exist | The pattern converts by itself (item 3). The crew stored beside each PARTICIPANT is a CLEAN BREAK: ignored from the release; a participant sees every occurrence until assigned to a crew (it fails toward seeing more, never fewer). One read-only list in Settings, beside the unmatched meetings: the rostered meetings that had crews beside their participants, with who and which crew, so an admin knows whom to assign first | Choice 1 |
| 7, a place with no crew | ALLOW IT, AND SHOW IT. Nothing is refused: an area need not fill a pattern's places (two maintenance crews on a four-place pattern). Settings shows each pattern as a grid — areas down, places across, the crew in each cell, a clear gap where none is. On an occurrence whose place has no crew under the board's org: it is still held, its header names the shift and the place, a problem raised there is the area's with no crew marked, the messages card has no dot, and My day shows it only to those who see every occurrence. TWO crews on one place under one area is allowed too: both are on together, and a problem raised is marked with the raiser's own crew | Choice 1 |
| 8, what the level is called | **"TEAM", fixed** (Ben: "Team is the right choice"), against my recommendation of "Crew". Every "Crew" label on screen is reworded. The collision I named stands and is handled in the build: "＋ Cascade to team…" on an action means a leader's DIRECT REPORTS and will be reworded to say so; the wording comes to Ben in the test walk. A rotation's places are shown as places ("A shift"), not as teams. From here this document says TEAM for the level; "crew" above this line is the same thing | Choice 2 |

**All eight items walked. Piece 1 is to be built first (decision 10).**

### Piece 1 — the build, in stages

Too large for one step. Each stage is built, pushed to dev and
test-walked before the next; the release is cut once, at the end, on
Ben's word. Stages 0 to 2 need no schema change.

| Stage | What | Schema | Seen on screen |
|---|---|---|---|
| 0 | The address: a fifth part, `team`; ONE module that writes and reads an organisation's key; a gate that refuses any other code doing so | No | Nothing. It must change nothing |
| 1 | The tree: an area holds teams. Settings → Organisation gains the level, with owners. The SharePoint term set stops at area | No | The Organisation editor |
| 2 | Rosters: a pattern gains an identity and its crew names become places; a team takes a pattern and a place; the grid of areas by places; the warning on the pattern editor | No | Site settings |
| 3 | People: a person's team is picked from the tree, in Users and My profile | Yes | Users, My profile |
| 4 | Meetings: a board records its area and team; the wizard offers teams; rostered meetings read the site's pattern; the participant's crew select becomes a tick; My day and the scheduler read membership; the two read-only lists in Settings; "Crew" reworded to "Team" | Yes | The wizard, the scheduler, My day |

#### Stage 0, as built (2026-12-15, on dev `v0.105.0-13-g56fde20`, unreleased)

- `shared/schema/orgAddress.ts` (new, pure): `OrgRef` with `team`;
  `orgKey` writes FOUR parts with no team and five with one;
  `orgFromKey` reads either; `placeKey`, `companyKey`, `orgOf`,
  `atArea`, `isNoOrg`; `orgLevel`, `orgParent`, `orgPath`,
  `isDescendant`, `orgWithin` know the level. `priorities/model.ts`
  re-exports it.
- `tools/org-key-gate.mjs`, run by `npm run gate`: refuses a hand
  `.split("|")`, a `.join("|")` over address parts, a key built in a
  template, `"${…}|||"`, and a key's text trimmed or prefix-matched.
  Escape: `org-key-gate: ok — <why>` (four uses: a stamp of org marks,
  a series' document key, two fold-state keys in the Organisation
  editor).
- **What making `team` compulsory and the gate found.** Eleven places
  built or read a key by hand (the owners list, the visions, the health
  scope, an initiative's key, the meeting's place key twice, the org
  cascade picker…), all now through the module. `underKey`
  (`improvement/initiativeModel.ts`) compared the first FOUR parts by
  hand: a team's owner would have owned the team's whole area. The
  Improvement tab's "Owned by my team" scope matched a key by its
  opening TEXT: "Ops" also owned "Ops North" — a small fault already
  live, fixed (`orgWithin`).
- `orgAddress.test.ts`: 16 tests. 2,147 in all. Utilities reaches none
  of the changed files.
- **Not seen running:** stage 0 has no screen. Its test is that the
  screens which use an address behave as before.

##### Ben's test walk of stage 0 on dev

| # | Check | Result |
|---|---|---|
| 1 | Nothing has changed: the org menu and crumbs, visions and owners, "Owned by my team", other organisations, the meeting wizard's organisations, the health check's organisation select | Pass 2026-12-15 |

**Passed. Stage 0 is built and tested on dev, unreleased.**

#### Stage 1, as built (2026-12-15, on dev `v0.105.0-21-g50523a8`, unreleased)

- **Schema, deployed to dev 2026-12-15 for ALL of piece 1** (one
  sign-in): `ben_teams` (memo) on `ben_ltksitesettings`; `ben_team` on
  `ben_ltkpeople`; `ben_area` and `ben_team` on `ben_ltkboard`. The
  stage table said stages 0 to 2 needed none: a site's teams could not
  safely share `ben_departments` (10,000 characters). A column of their
  own also keeps the tree's stored shape as every build reads it.
- `shared/schema/teams.ts` (new, pure): `TeamDef` (department, area,
  team, owners, pattern, place); `parseTeams` / `serializeTeams`;
  `teamNameProblem` (blank, too long, a second of the name under the
  area, a "|"); `addTeam`, `renameTeam`, `removeTeam`, `updateTeam`;
  `teamsAfter…` for a department or area renamed or removed;
  `strandedTeams`.
- `store/config.ts`: `allSiteTeams`, `saveSiteTeams`.
- The Organisation editor draws an area's teams
  (`screens/orgTeams.ts`: `teamsEditor`, `buildTeamList`), with owners,
  rename and remove, saved with the tree.
- **The Settings chunk hit its ceiling, twice; nothing was pushed over
  it.** It stood within 0.5 kB of the ceiling at v0.105.0, and stage 0
  had landed the address module in it. The Organisation editor was
  moved UNCHANGED into `screens/settingsOrg.ts`, loaded with its tab
  (settings 83.0 → 67.3 kB, ceiling 82.9). A new harness,
  `app/harness/orgsettings.html`, mounts Settings on the in-memory
  Dataverse and was used to check the editor before and after the move.
- UAT-SET-033. `teams.test.ts`, 16 tests; 2,163 in all.
- **Seen in the harness:** add, refuse, rename an area (teams follow),
  save and return, remove an area (teams go). **Not seen running:** the
  hosted app; a site admin's view; an older build beside it.
- **Noted for stage 4:** the cascade floor select already says "Down to
  team (area)".

##### Ben's test walk of stage 1 on dev

| # | Check | Result |
|---|---|---|
| 1 | The Organisation editor behaves as before after its move to its own module: the tree, rename, owners, hub tabs and cascade floor, save, and the other Settings tabs | Pass 2026-12-15 |
| 2 | An area holds teams: add, a refused duplicate and a refused "\|", owners, rename, save and return, an area removed takes its teams; no team shows anywhere outside Settings | Pass 2026-12-15 |

**Both passed. Stage 1 is built and tested on dev, unreleased.**

#### Stage 2, walked before the build (2026-12-15)

| Item | Decision | Ben |
|---|---|---|
| Where a team's roster is set | IN THE GRID, in Site cadence: under each pattern, an area's row, a team picked into each place's cell. The Organisation row shows a team's roster as plain words and does not change it. A team with no roster is listed under the grids as "No roster", by name | Choice 1 |
| An area with two sets of teams on different rosters (Ben's question) | Works: each pattern has its own grid, so the area has a row in each. A team is on ONE pattern or none. A grid shows an area only once it has a team on that pattern (else every area would be a row of empty cells under every pattern); a gap is then a place of a pattern the area USES with no team on it. "Add an area" at the foot of a grid lists areas with an unrostered team. A shared board names one pattern, and its rotation is that pattern's teams | Confirmed |
| The pattern's "Crews" field | Reads "Places": the same list, stored under the same key, naming the rotation's places and not the teams | Stated |

#### Stage 2, as built (2026-12-15, build `v0.105.0-26-g2223b2e`, unreleased)

- `shared/schema/teamRosters.ts` (new, pure): `SitePattern` with an
  `id`; `parseSitePatterns` / `serializeSitePatterns` (places stored
  under `crews`, the key every build reads); `placesOf`; `setRoster`,
  `clearRoster`, `teamsAfterPatternRemoved`; `rosterGrid` (an area is a
  row once it has a team on the pattern, or was just added), `gapsIn`,
  `teamsToPlace`, `areasToAdd`, `unrostered`, `followersOf`,
  `rosterWords`.
- `screens/rosterGrid.ts` (new, loaded with the tab): each pattern's
  grid under its card in Settings → Site cadence, "＋ Add an area",
  the "Followed by n teams" line, "n places have no team", a "Not a
  place" column for a team whose place was edited away, and "No roster"
  at the foot.
- A pattern's id is minted when Site cadence first reads a pattern that
  has none, and written at the next save; a new pattern gets one when
  added. `rosterPatternLibrary` carries it.
- The field "Crews" reads "Places". A pattern teams follow asks before
  it is removed and says how many lose their roster.
- A team's Organisation row shows its roster in words; nothing there
  changes it.
- UAT-SET-034. `teamRosters.test.ts`, 17 tests; 2,180 in all.
- **Seen in the harness** (`orgsettings.html?tab=cadence` reached by
  the tab strip): an area as a row in two grids, a gap, two teams on a
  place, a stray after the places were cut, take-off, a pattern removed
  with followers, save and return, and the words on the Organisation
  rows. **Not seen running:** the hosted app; a site admin's read-only
  view of another site.
- **Left for stage 4, said plainly:** the "Followed by" line counts
  TEAMS only. Meetings still hold their own copy of a pattern until
  stage 4, so none follows one yet and none is counted.
- **A consequence of the identity:** an older build that saves Site
  cadence writes the patterns back without their ids, and every team's
  roster is then lost. "Lock every older build" covers it, and it is
  one more reason that step matters at this release.

##### Found by Ben in test 1 (2026-12-15): "＋ Add an area" dropped its choice

- **Reported:** "This dropdown is buggy - it deselects as soon as I
  select it", with a picture of the select under a pattern.
- **Not reproduced.** Scripted events in the harness added the area
  every time, before and after a save. The harness cannot hold a native
  select's list open, so the real gesture could not be replayed. The
  cause is therefore NOT established.
- **Three things about the first build that could each produce it,**
  all removed: the control was a native select used as an action (it
  resets itself after acting, which reads as a fault even when the row
  appears); every pick rebuilt the WHOLE pattern list (the page could
  jump, and a box in use was replaced); and leaving the Places box
  rebuilt the list too, which would close a select opened by the same
  click.
- **Now:** every pick in the grid is a button opening the app's one
  menu (`openMenu`); only the grids are drawn again (`drawRosters`),
  never the cards; the grid follows the Places box as it is typed, and
  nothing redraws on leaving it.
- **Seen in the harness with real clicks:** "＋ Add an area" opens the
  menu, the area is added, "＋ Team" places a team, the pattern's boxes
  keep their text. **For Ben to confirm hosted.**

##### The cause, found after Ben's second report (2026-12-15)

- **Reported again on the menu-button build:** "The button does nothing
  when clicked?" So the dropdown was not the cause, and my three
  suspects above were not it either.
- **The cause: the settings section strip re-wrapped the whole tab
  every 150 ms.** `groupWithin` (`app/src/settingsStrip.ts`) gave a
  leading block a leading card, and took apart any leading card that
  held a section. Site cadence's sections sit two levels down (the
  tab's pane, then the screen's own pane), so each pass undid the one
  before. The page moved under the pointer: a dropdown closed as it
  opened, a press could be lost, a box lost the cursor.
- **Measured in the harness:** 48 DOM changes in 1.2 idle seconds on
  Site cadence AND on Health checks, 0 on the other fourteen Settings
  tabs; a focused box had lost the cursor 600 ms later. After the fix:
  0 on all sixteen, and the box keeps the cursor.
- **It predates this work.** `settingsStrip.ts` is unchanged since
  v0.105.0, and the tab's own pane dates from 2026-11-06 (v0.91.0). So
  production has had it on both tabs since then. By reading, not by
  running v0.105.0. It was known once before (2026-10-08, the comment
  in the same function) and came back when the pane was added.
- **The fix:** a leading block whose sections sit deeper is gone into,
  not wrapped. Nothing else about grouping changes. Each section of
  Site cadence and Health checks is now a card of its own, as the strip
  always intended and as the other tabs look.
- **Why I missed it twice:** I tested with scripted events, which land
  in one instant and cannot fall between two passes; and I looked for
  the fault in what I had just built. UAT-SET-035.
- **The menu buttons stay.** They were not the fix, but they follow the
  app's one-menu rule and I would not go back to selects.

##### Ben's test walk of stage 2 on dev

| # | Check | Result |
|---|---|---|
| 1 | The tab holds still (a box keeps the cursor); "＋ Add an area" opens its menu on the first press and adds the row; teams go onto places; the roster shows in words on the Organisation rows; a team taken off joins "No roster". On `v0.105.0-29-gd954854` | Pass 2026-12-15, with "layout is clunky?" |
| 2 | The new layout (four fields in a row, the grid inside its card, one line above it); a second pattern with its own grid; the grid following Places as typed; a pattern removed with a follower asks and names the count; unsaved, it all comes back; Health checks holds still. On `v0.105.0-30-g3529547` | Pass 2026-12-15 |

**Both passed. Stage 2 is built and tested on dev, unreleased.**

**O-S2a, the layout (Ben, with a picture: the grid ran past the right
edge of its card; a note, the table, a second note and a button were
stacked).** Rebuilt: the pattern list uses the width (980 px), its four
fields sit in one row, the grid lies inside the card at full width and
scrolls sideways by itself when narrow; ONE bar above the grid holds
"n teams follow this pattern · n places have no team" at the left (the
warning about changing a pattern is its hover text) and "＋ Add an
area" at the right; an empty cell a person can fill holds only "＋
Team" on its hatch, and a filled one a small ＋. Seen in the harness.

#### Stage 3, as built (2026-12-15, unreleased)

No walk before this build: the two decisions it rests on were made in
the piece 1 walk (item 4, membership is the fact and a person has one
team; item 5, start clean).

- A person carries a TEAM (`RosterPerson.team`, stored in
  `ben_ltkpeople.ben_team`): one of the teams under their area, by name.
- **Three places set it,** each a select that offers the area's teams
  and is greyed until an area is chosen (`teamsForArea`): a Users row
  (the "Crew" column reads "Team"), the add-from-directory placement
  row, and My profile. Changing the site, department or area clears it.
  Who may set it is who may set the area today: the person themselves,
  a site admin for their site's people, a super admin.
- **The older Crew pick is gone from all three.** `ben_crew` is no
  longer written by them and its stored values are left as they are;
  My day and the scheduler still READ it until stage 4.
- **Renames reach the people.** A team renamed in Organisation moves
  its members at the save, as a renamed department or area always has.
  All three kinds go through ONE ordered log (`peopleRenames`,
  `placeAfterRenames` in `shared/schema/teams.ts`), because a team
  renamed after its area was staged under the area's new name and one
  renamed before it under the old.
- A team REMOVED leaves its members pointing at a name that no longer
  exists; it reads as no team. Not cleared, as a removed area never
  cleared its people either.
- The team import (`people/importTeam.ts`) keeps a person's team only
  when their area is unchanged.
- UAT-SET-036; UAT-SET-001 reworded. `teams.test.ts` 21 tests.
- **Seen in the harness:** the Users row (area then team, a changed
  area clearing it, kept across a tab change), a team then its area
  renamed and the row following both, and My profile's four fields.
  **Not seen running:** the hosted app; a site admin's own view; the
  add-from-directory row, which needs the directory.

##### Ben's test walk of stage 3 on dev

| # | Check | Result |
|---|---|---|
| 1 | Users: the Team column; Team greyed with no area; it offers the area's teams only; a changed area clears it; kept across a tab change; a team then its area renamed in Organisation and the person's row following both, and back. On `v0.105.0-32-g6a73ba2` | Pass 2026-12-15 |
| 2 | My profile's four fields with nothing under Team; Team following the area; the saved team on the person's own Users row; the add-from-directory placement row with Team greyed until an area is chosen, and the person landing placed | Pass 2026-12-15 (Ben answered "Pass" to the whole test and did not say the directory steps were skipped) |

**Both passed. Stage 3 is built and tested on dev, unreleased.**

#### Stage 4, in four parts (2026-12-15)

Stage 4 is the largest of the piece, so it is built, pushed and
test-walked in parts. Its decisions were made in the piece 1 walk
(items 3, 4, 6, 7 and 8); the words of the "Crew" → "Team" pass are
brought to Ben in 4d.

| Part | What it is |
|---|---|
| 4a | A rostered meeting FOLLOWS its site's pattern; the wizard records which; Site cadence counts a pattern's meetings and lists the meetings on a roster of their own |
| 4b | Membership: the wizard's per-participant crew select becomes one tick, "attends every occurrence"; My day and the scheduler read a person's team; the read-only list of meetings that had participant crews |
| 4c | A board records its area and team; the wizard offers them; a team's own board runs on its team's shifts |
| 4d | "Crew" → "Team" in every label, the rotation's places shown as places, "＋ Cascade to team…" and "Down to team (area)" reworded |

##### Stage 4a, as built (2026-12-15, unreleased)

- **One read path.** `followSitePatternInBlob`
  (`shared/schema/teamRosters.ts`) is applied where a board is read —
  `listBoards` and `getBoard` (`store/boards.ts`), the only two
  readers — so the board pane, the card editor, the hub, the wizard and
  Settings see the site's pattern, places and base date, and
  `cadenceFromConfig` and its four callers are untouched.
- **Which pattern (`sitePatternFor`):** the one the meeting names
  (`config.rosterPatternId`, written when a roster is picked in the
  wizard); else, for a meeting saved before patterns had an identity,
  the site's ONLY pattern with the same pattern text; where several
  share the text, only an exact copy of one. A meeting that matches
  none keeps its own copy.
- **A pattern's identity before its first save** is made from its
  position (`patternIdAt`), the same by every reader, so a team or a
  meeting can follow a pattern nobody has saved since 2026-12-15. This
  replaced the id minted afresh on each read in stage 2, which no other
  reader could have known.
- The pattern library is cached (topic "rosters"); saving Site cadence
  drops it and the cached boards.
- Site cadence: the line above a grid counts meetings beside teams
  ("2 teams and 1 meeting follow this pattern"), its hover names them;
  removing a pattern says how many meetings will "keep the roster as it
  stands today"; "On a roster of their own" lists the meetings that
  follow none, each a link to its settings.
- The wizard's "Shift roster" select matches by identity first, reads
  "Its own (…)" for a copy, and its hint says the meeting follows.
- UAT-SET-037. `teamRosters.test.ts` 27 tests.
- **What existing meetings will do at release, said plainly:** a
  rostered meeting whose pattern text is one of its site's patterns
  takes that pattern's places and base date from the first read. Where
  a pattern's places were renamed after the meeting was set up, the
  meeting's occurrences change their crew names at that moment. That is
  the decision (walk item 3), and it is the fix for a base date
  corrected in Settings reaching no meeting.
- **Seen in the harness:** two seeded meetings — the count, the hover,
  the removal question, "On a roster of their own". **Not seen
  running:** a real meeting's scheduler or My day following a changed
  pattern, which is the point of the part and is Ben's check.

##### Ben's test walk of stage 4a on dev

| # | Check | Result |
|---|---|---|
| 1 | A meeting set up on the site's pattern shows the pattern's places; Site cadence counts and names it; a renamed place and a moved base date reach its scheduler and My day with nothing done to the meeting. On `v0.105.0-35-g4cf0daf` | Pass 2026-12-15 |
| 2 | The wizard names the roster a meeting follows and says it follows; saving changes nothing; a second pattern picked moves the meeting and both counts; a removed pattern's question names the meeting; "On a roster of their own" lists it and opens its settings ("Its own (…)"); picked back, it leaves the list | Pass 2026-12-15 |

**Both passed. Stage 4a is built and tested on dev, unreleased.**

##### Stage 4b, as built (2026-12-15, unreleased)

- **A participant's place comes from their team, worked out where a
  meeting is read** (`withMemberPlaces`, applied in
  `store/boards.ts` beside `followSitePatternInBlob`). My day
  (`instanceForPerson`), the scheduler's badges and the expected
  attendees read `participant.crew` as before and are untouched.
- **The rule (`placeOnPattern`):** a person's place on a meeting's
  roster is their team's place WHEN their team is on the pattern the
  meeting follows. No team, a team with no roster, a team on another
  pattern, or a meeting on a roster of its own: no place, and every
  occurrence is theirs. It fails toward seeing more.
- **The wizard:** the per-participant crew select is gone. A person
  whose team is on the roster shows its place beside their name; each
  row has one tick, "Every occurrence" (`MeetingPerson.always`). A
  meeting is saved with the ticks and NEVER with a crew.
- **A clean break (walk item 6):** crews picked by hand are ignored
  from the first read. Settings → Site cadence lists the meetings that
  still carry them, with who had which ("Crews once set by hand",
  `handSetCrews`, read from the rows); a meeting leaves the list when
  it is next saved.
- The scheduler's "my shifts" default is the viewer's team's place on
  THIS meeting's pattern (`memberPlaces`), not a crew from their
  profile. The hub's people order puts "my team" second, by team.
- **Two cached reads:** `teamMembers` (the people who have a team,
  asked of the server for those rows only, topic "people") and
  `allSiteTeams` (topic "teams"). A board read does not read the whole
  roster.
- UAT-RIT-030. `teamRosters.test.ts` 34 tests.
- **Seen in the harness:** the wizard's Participants page (place, tick,
  what is stored) and the "Crews once set by hand" list. **Not seen
  running:** My day, the scheduler's badges and its filter following a
  team — the point of the part, and Ben's check; "View as" a
  participant is the way to see another person's My day from one
  account.

##### Ben's test walk of stage 4b on dev

| # | Check | Result |
|---|---|---|
| 1 | The wizard's Participants page: no crew select, one tick a row, the team's place beside a member once saved and reopened; the scheduler's badge and "my shifts" filter following it; the tick removing the place and the badge, and unticked, both back. On `v0.105.0-38-g07d21b1` | Pass 2026-12-15 |
| 2 | My day showing only the occurrences of the person's team's place; the tick giving every occurrence; a move to another team in Users followed with nothing changed in the meeting; no team giving every occurrence; the hand-set list | Pass 2026-12-15 |

**Both passed. Stage 4b is built and tested on dev, unreleased.**

##### Stage 4c, as built (2026-12-15, unreleased)

- **A meeting's organisation may name a team** (`MeetingOrg.team`,
  under its area). The wizard's Organisation step offers it once an
  area with teams is chosen: "Whole area", then the area's teams.
- **A team's own board takes its roster from the team**
  (`withTeamsOwnRoster`, applied in the same read path): the pattern
  the team is on, and ONLY the occurrences of the team's place
  (`config.onlyCrew`, read by the engine — `SchedulerConfig.onlyCrew`).
  Nobody picks a roster for it: the wizard's "Shift roster" reads the
  pattern and place and says whose board it is. A team moved to another
  place takes its board with it. An occurrence that was HELD stays
  listed whatever its place.
- A team with no roster, or "Whole area": the board plans every place,
  as a shared board does, and the roster is picked as before.
- **The board row records its area and team** (`ben_area`,
  `ben_team`; `BoardSummary.area` / `.team`), written at each save. A
  board saved before this keeps them empty until it is next saved.
- **Boards follow renames** (`boardAfterRenames` in
  `shared/schema/teams.ts`, `moveBoardsWithRenames`): at the
  Organisation save, each board of the site moves through the same
  ordered log as the people — in its settings (`meeting.org` and the
  same-site organisations it is also shown in) and in its columns.
- **A fault this closes, found on the way.** Before this, a renamed
  department moved only the board's department COLUMN; the name inside
  the meeting's settings — which the Cadence views and the wizard read
  — stayed the old one, and a renamed area reached no board at all. By
  reading, not by a report. It is fixed for both by the same pass.
- UAT-RIT-031. Tests: four of the generator (`recurrence.test.ts`),
  six of the rule (`teamRosters.test.ts`), five of the rename
  (`teams.test.ts`).
- **Seen in the harness:** the wizard — the Team select appearing and
  clearing, "Shift roster" as "Continuous · Quion" for a rostered team
  and as the ordinary select for a team with none. **Not seen
  running:** a team's own board's scheduler and My day; a board
  following a rename on real rows.
- **Not built, and where it stands:** nothing READS a board's team yet
  beyond its roster. The Cadence views still scope by site, department
  and area, so a team's own board is listed with its area's. The
  problem and message cards (pieces 3 and 4) are what will read it.

##### Ben's test walk of stage 4c on dev

| # | Check | Result |
|---|---|---|
| 1 | A team's own board: the Team select under Area; "Shift roster" as the pattern and the team's place, not a select; the scheduler listing only that place's shifts; the pattern counting the meeting; the team moved to another place in the grid and the board following. On `v0.105.0-41-g525f8ab` | Pass 2026-12-15 |
| 2 | O-4c: the "Covers" line under Shift roster; the tick "Everyone in <area>'s teams on <pattern> attends" and its hover; the members listed in the scheduler with their places; a member's My day on their own place; a member moved between teams followed; Participants listing only the people added by hand, and a save writing nobody in. On `v0.105.0-43-gda662d3` | Pass 2026-12-15 |
| 3 | A team then its area renamed in Organisation: the team's own board keeps its team (Organisation shows both new names, the scheduler unchanged), and the area's shared meeting shows the new area and team; renamed back; Team set to "Whole area" plans every place; a team with no roster gives the ordinary roster select | Pass 2026-12-15 |

**All three passed. Stage 4c, with O-4c, is built and tested on dev, unreleased.**

**O-4c, raised by Ben with the pass:** "How do we handle explicitly
linking a meeting to set of crews on the roster?"

- **I misread it first** as wanting a SUBSET of a roster's places, and
  offered that. Ben: "No, what I meant was more within an area, there
  might be four teams on continuous, two on dayshift - how do I
  explicitly link to all crews in say the continuous roster?"
- **What was already so:** the roster pick IS the link. An area's
  board on Continuous plans Continuous's shifts and never the day-shift
  teams'. **What was missing:** the meeting did not name the teams it
  covers, and their people were still added one at a time.
- **Ben chose both remedies ("Choice 3, build it"):** the line that
  shows what a meeting covers, and one tick that makes the covered
  teams' members attendees.
- **As built.** `coveredTeams` (`shared/schema/teamRosters.ts`): the
  teams on the meeting's pattern, under its own organisation — a team's
  own board's one team, an area's teams, a department's, a site's. The
  wizard's Cadence step shows them place by place under "Shift roster"
  ("Covers", `coverByPlace`), with "no team" on a dashed chip for a
  gap. On Participants, "Everyone in <area>'s teams on <pattern>
  attends" (`MeetingInfo.teamsAttend`); the people under it are headed
  "Other participants".
- **The members are worked out as the meeting is read**
  (`withTeamMembers`, third step of the read path in
  `store/boards.ts`), each with their team's place and marked
  `viaTeam`. My day, the scheduler, the expected attendees, a
  confidential meeting's view rule and the action pickers all read
  `participants` and follow untouched. A member is NEVER saved into the
  meeting: the wizard lists and writes only the people added by hand,
  and anything marked `viaTeam` in a stored blob is dropped on read.
- **Limits, said plainly:** rostered meetings only (a weekly meeting
  has no roster to cover); the teams under the meeting's own
  organisation only; the owner is not listed twice.
- UAT-RIT-032. `teamRosters.test.ts` 49 tests.
- **Seen in the harness:** the Covers line for both patterns of Ben's
  case, the tick, its hover, and that ticking stores the flag and no
  people. **Not seen running:** the members appearing in a real
  scheduler and My day.

##### Stage 4d, walked before the build (2026-12-15)

| Item | Decision | Ben |
|---|---|---|
| 1, the place on shift | The place's OWN NAME, with no word in front: the walk header "Day shift · Curtis", My day "Curtis", the scheduler's filter "Showing Curtis" / "Just Curtis" / "Show every shift". Not the team's name: one shift keeps one name on every board | Choice 1 |
| 2, "＋ Cascade to team…" on an action | REWORD ONLY: the button "＋ Cascade to reports…", the panel "Cascade to a leader's reports". It reads a leader's reporting line from the directory and has nothing to do with a team in the tree. Cascading an action to a real team's members is NOT built here: a new capability, with its own question (assignees are named people and would stay after leaving the team); likely to come up in piece 3 | Choice 1 |
| 3, two more labels that say "team" | The cascade floor option "Down to team (area)" → "Down to area" (it names an area; priorities stop there). The Improvement tab's group "Owned by my team · n" → "Owned by my organisations · n" (the initiatives of the organisations a person owns; reads the same to a site manager and, later, to a team's owner) | Choice 1 |
| Rewordings made without a question | The wizard's review "Places"; the roster preview "at least one place" and "The first place starts the sequence…"; the scheduler card's settings "Places" / "Place names in roster order"; the older People screen loses its "Crew" box and lists a person's team | Stated with item 1; not objected to |

##### Stage 4d, as built (2026-12-15, unreleased)

Words only: no rule, no stored value and no layout changed.

| Where | Was | Now |
|---|---|---|
| The card walk's header | "· Day shift · Crew Curtis" | "· Day shift · Curtis" |
| My day, on an occurrence | "Crew Curtis" | "Curtis" |
| The scheduler's filter | "Showing Crew Curtis" / "Just Crew Curtis" / "Showing all crews" / "Show all crews" | "Showing Curtis" / "Just Curtis" / "Showing every shift" / "Show every shift" |
| The scheduler, filter leaving nothing | "No Crew Curtis meetings in the window — show all crews above." | "No Curtis meetings in the window — show every shift above." |
| The wizard's review | "Crews" | "Places" |
| The roster preview | "at least one crew"; "Crew 1 starts the sequence…" | "at least one place"; "The first place starts the sequence…" |
| The scheduler card's settings | "Crews"; "Crew names in roster order"; "the first crew's first day shift" | "Places"; "Place names in roster order"; "the first place's first day shift" |
| The older People screen | A "Crew" box; "Crew X" in the list | No box; the list shows area and team |
| An action's dialog | "＋ Cascade to team…"; "Cascade to team" | "＋ Cascade to reports…"; "Cascade to a leader's reports" |
| Settings → Organisation, cascade customisation | "Down to team (area)" | "Down to area" |
| The Improvement tab | "Owned by my team · n" | "Owned by my organisations · n" |

- **Left as it is, said plainly:** the placeholder for a pattern's
  name still reads "e.g. 4-crew rotating". It is an example of a name
  a site might give a roster, and "4-crew" is how such rosters are
  called; the name is the site's to choose.
- **In the code** the place is still carried in fields named `crew`
  (`MeetingInstance.crew`, `participant.crew`, `config.crewList`,
  `onlyCrew`): stored blobs and every build read those keys, so they
  are not renamed.
- UAT-RIT-033; UAT-ACT's cascade case reworded.
- **Not seen running by me:** any of it — these are words on screens
  the harness does not have. Ben's check.

##### Ben's test walk of stage 4d on dev

| # | Check | Result |
|---|---|---|
| 1 | The words in eight places: My day and the walk header naming the place alone; the scheduler's filter; the wizard's "Places"; the roster preview's note; "＋ Cascade to reports…" and its panel; "Down to area"; "Owned by my organisations". On `v0.105.0-49-g710621b` | Pass 2026-12-15 |

**Passed. Stage 4d is built and tested on dev.**

#### Piece 1 — RELEASED as v0.106.0 (2026-12-15, on Ben's word: "Pass, cut the release")

Every stage walked where it had a decision, built, pushed to dev and
test-walked by Ben: stage 0 one of one; stage 1 two of two; stage 2 two
of two (after the Site cadence fault was found and fixed, and the
layout rebuilt); stage 3 two of two; stage 4a two of two; 4b two of
two; 4c three of three, with O-4c; 4d one of one. SOLUTION-CARRYING:
`ben_teams` on site settings, `ben_team` on people, `ben_area` and
`ben_team` on boards. The record of what it carried, what production
does and what went out unseen is in `docs/release-record.md`.

**Pieces 2, 3 and 4 are NOT built** — the Metrics card on a cadence
board, the problem card and the ladder, the cascaded messages card.
Each is walked item by item before it is built; only piece 1 was sized
against the code.

### Piece 2 — the Metrics card on a cadence board (walked 2026-12-15)

**Checked against the code before the walk.** The card already takes
its list from a `MetricsCardSource` (built 2026-11-19 for a priority's
own metrics); the list editor is one component (`renderMetricsList`);
where a metric's readings live is one rule (`metricLocation`); the
catalogue already offers the card on a meeting board, as "Initiative
metrics", where it says it belongs on an initiative board. No schema.

**A correction to the review.** I told Ben a closed meeting "shows the
card as it stood when the meeting closed, as every card does". Not for
this card: it stores no picture of itself (an initiative's board is
always live), so its tile on a meeting board would be the generic
catalogue art; and it always draws around TODAY, where the single KPI
card centres on the meeting's date. Both are to build. **Size, against
the code: two to three days** (the wiring under a day).

| Item | Decision | Ben |
|---|---|---|
| 1, where a meeting's metrics are set | IN THE CARD'S SETTINGS (⚙), beside its title, where a single KPI card's target and unit are set — reached through the ritual's settings, by its owner or an admin. Not a button on the card. Entering VALUES stays with anyone who can use the meeting's cards | Choice 2 (I recommended the button on the card) |
| 2, what a past meeting shows | AS AT THE MEETING: each row's latest value, state and trend end at the meeting's date, and "Update values" opens on that period — as the single KPI card's trailing window does; the card stores a picture of itself for its tile and a closed meeting. On an initiative's board (no meeting date) it keeps drawing around today. Only a PAST meeting is cut off; today's and a future one read up to today | Choice 1 |
| 3, the smaller points | One catalogue entry, "Metrics"; on an initiative's board unchanged; on a meeting board the card's own list, up to eight, typed or from the value driver tree (the board's site's), linkable or promotable later; NO star (a meeting's metrics feed no tile, status or summary); rows in the order added; removing a typed metric asks with its count and deletes its readings, a linked one's stay with the driver; a copy starts with no readings of its own; two cards allowed; the stale mark applies. Not settled from the code and left as it is: a card REMOVED from a board leaves its typed metrics' readings behind, as every card does. Not included: showing an initiative's or a priority's metric on a meeting card | "Yes, build it" |

#### Piece 2, as built (2026-12-15, unreleased, no schema)

- **The card on a meeting board** (`improvement/metricsCard.ts`): where
  there is no initiative and the board is not an initiative's or a
  template's (`isInitiativeBoard`), the list is the card's own
  (`ownMetrics(settings)`, `settings.metrics`). A typed metric's
  readings live under the card (`<cardId>/<metricKey>`, the rule
  `metricLocation` already had); a linked one reads its driver's.
- **As at the meeting** (`asAtDay` in `improvement/metricsSnapshot.ts`):
  a PAST meeting reads around, and no later than, its own date — the
  page, the chart's window, the latest value, the stale mark. Today's
  meeting and one not yet held read up to today. Meeting cards only.
- **Its picture** (`metricsSnapshotSvg`, hand-built SVG, pure): each
  metric's state dot, name, latest value, target and trend tail, with
  "As at <date>" on a past meeting. It rides the card's save
  (`saver`), and a save is made only when the picture differs from the
  one THIS occurrence holds (`pictureMark`), so opening the card writes
  nothing; a read-only mount and the card studio never write. The state
  is by the one rule for a reading (`metricRag`) — the grid's own cell
  colour ignores "lower is better", found in the harness.
- **The list, in the card's settings** (`improvement/
  cardMetricsSettings.ts`, hosted by `screens/cardStudio.ts` under the
  properties, in the one scroller): `renderMetricsList` with noun
  "card", no star, cap `CARD_METRIC_CAP` 8. The studio buffers, so
  readings are deleted (a metric removed for good) or moved into a
  driver (a typed metric linked) only AFTER its Save (`afterSave`); a
  Cancel leaves everything. On an initiative's board the section says
  the metrics are set in Edit details.
- The catalogue entry reads "Metrics".
- **One rule shared on the way:** who may promote a metric into the
  value driver tree (`mayPromoteDrivers` in `templateModel.ts`) — the
  Improvement tab and Edit details each carried a copy.
- UAT-RIT-034. `metricsSnapshot.test.ts` 9 tests. A harness,
  `app/harness/meetingmetrics.html`.
- **Seen in the harness:** today's meeting beside a past one (54 t
  against 48 t "As at 2026-11-24"), a closed one saving nothing, a card
  with no metrics, the pictures, the settings list with no star, the
  removal question with its count ("…and its 8 readings?") and the
  readings deleted at the save. **Not seen running:** the card in a
  real meeting; the card studio hosting the list; the tile on a real
  board; a linked metric; a typed metric linked later.
- **A limit, said plainly:** an occurrence nobody opens the card in has
  no picture of its own, so its tile is the catalogue's generic art
  until someone does.

##### Ben's test walk of piece 2 on dev

| # | Check | Result |
|---|---|---|
| 1 | The catalogue's "Metrics"; the "Metrics" section under the properties in the card's setup; a typed metric and one from the value driver tree added, with no star; the card redrawing with each change; the card and the board saved. On `v0.106.0-4-g64f6487` | Pass 2026-12-15 |
| 2 | Values entered and shown at once; the linked metric showing the driver's readings; the tile a picture of the card; a past meeting's charts stopping at its date and its tile reading "As at"; a closed meeting showing the picture, the card read-only | Pass 2026-12-15, with "the edit metrics in card settings section is poorly layed out" |

**O-P2a, the settings list's layout (Ben, with a picture).** The list's
row was built for a wide form; in the studio's properties pane the name
broke a word a line, an empty box stood under it, and "Promote…" was
cut off. Fixed: in that pane a row STACKS — its name and what it
measures, then lower / plan / upper across the width, then its actions
(`.app-studio-metrics` in `style.css`); the objective box is not drawn
for a card's metric (it is the sentence for a priority's Objectives
row, which a meeting's metric never reaches); and the pane reads "Its
metrics are set below." in place of "This card has no settings of its
own." (`noConfigNote` on the card's registry entry). Seen in the
harness at the pane's 360 px: every part of a row inside it.

**O-P2b, the list showed under both tabs (Ben, with a picture:
"Metrics appearing under both common and card specific?").** I had put
the section UNDER the properties editor, outside its tabs, so it stood
there whichever tab showed. It is the card's own setting and belongs
under "Card specific" only. The editor now takes a section the host
draws (`CardSettingsEditor.setCardSpecificSlot`) and places it in that
tab — after the card's fields, or in place of "This card has no
settings of its own." — and the studio hands it the list. The box is
the host's, so it keeps its state when the tab is left and returned to.
The `noConfigNote` of the fix before, and the wrapper I had put round
the editor, are gone: neither is needed. Seen in the harness inside the
real properties editor: nothing under Common, the list under Card
specific, a removal kept across a change of tab.

**O-P2c, the picker's Drives / Leads (Ben, with a picture: "When I am
selecting a metric from the value driver tree, why does it force me to
choose drives / leads?").** It should not, and the choice did nothing.
"＋ From the value driver tree" opened the LINK dialog — built for
saying how an EXISTING metric relates to a driver (Drives: its number
is the driver's; Leads: an influence only) — and then ignored which
button was pressed: a metric taken from the tree IS that driver. Its
title read "Link “this card's metric” to a value driver", which was
never what was being done. Not new with the card: an initiative's and
a priority's lists open the same dialog the same way. Fixed for all
three, since it is one component: the picker takes a PICK
(`DriverPick` in `vdt/linkPicker.ts`) — titled "Add a metric from the
value driver tree", one "Add" a row, greyed with its reason on a
computed driver, "Added" on one already on the list. "Link…" on a
typed metric still asks Drives or Leads, where the answer matters. Seen
in the harness over a seeded tree.

| # | Check | Result |
|---|---|---|
| 3 | The list under "Card specific" only, stacked; the picker titled "Add a metric from the value driver tree" with one "Add" a row and "Added" on one already there; a removed metric surviving a Cancel and going at the Save; the same picker on an initiative's list, and "Link…" still asking Drives or Leads. On `v0.106.0-9-gae7c867` | Pass 2026-12-15 |

**All three passed. Piece 2 is built and tested on dev, unreleased
(no schema).**


### Piece 3 — the problem card and the ladder (walked 2026-12-15)

**Checked against the code before the walk. Three corrections to
section 3 above.**

| Section 3 said | The code shows | Instead |
|---|---|---|
| Every reader of initiatives decides whether a problem counts, with a gate | 31 calls of `listInitiatives()` in 21 files, all through one function | Problems stay OUT at that one read until elevated; the problem screens read through their own. No reader changes |
| Category, containment, countermeasure and due are template fields | A template's fields can be renamed or deleted in Settings | A problem's fields are its own, fixed, stored with the record |
| Elevating gives the same row a full template | `createInitiative` always makes a NEW row, with a new id and a board `init-<id>` | Split it, so a template can be applied to a row that exists. Real work |

As section 3 said: an initiative has the rest (owner, other
organisations, flag and note, updates, attachments, actions under it);
and the order cannot live on the row, since a flagged problem takes a
place in its parent's list too — each organisation keeps its own.

**Size, against the code: ten to fourteen days**, in five stages, each
pushed and test-walked: A the record, its fields, categories, its
dialog; B the card, the order and backlog, filters, past problems; C
actions under it, and action → problem; D the flag and assigning down;
E problem → initiative. Solution-carrying.

| Item | Decision | Ben |
|---|---|---|
| 1, a problem's fields | The concept's, FIXED, the same at every site: date raised, category, issue, containment, countermeasure, who, due, status, updates, flag. With it, stated and not objected to: a number each problem keeps for life, per site ("P-0142"); categories one list for the company, in Settings, retired and never deleted once used | Choice 1 |
| 2, who may raise, change and close | **OPEN, AS AN ACTION IS: anyone who can use the board raises a problem, changes it, flags it, assigns it down and closes it, and adds an update.** Ben first took choice 1 (its owner, its organisation's owners and the levels above, and admins), then REVERSED it one item later: "I want to make it choice 2 for who can edit." Consequences, told to him: no rule of owners is needed to change a problem; the owner named under Who is who is answerable, not who is permitted; REORDERING was a separate answer (review question 4: the organisation's owners) and stays theirs unless he says otherwise | Choice 1, then Choice 2 (2026-12-15) |
| 3, its status, and closing it | The action's six PDCA states and the same disc; set BY HAND by whoever is working it, never worked out from its actions; Closed sends it to "past problems" with the date, and any other state reopens it; On hold stays listed, greyed. Closing with actions still open ASKS and offers both: "Close them and the problem" or "Close the problem only" (those actions stay open and keep the mark of the problem they came from) | Stated; Choice 1 |
| 4, the flag | ONE LEVEL, and onward by hand: a team's flag is seen by its area; the area presses "Flag onward" if it needs the department. With it, stated and not objected to: a one-line note is required (what support is needed); acknowledging is one tap by anyone who can use the board where it shows, recording who and when; clearing by anyone on either board, with a line left in the updates; NO message is sent — the level above sees it at its next meeting. Ben was told the one loose end of item 2: anyone may close a problem, only an owner may reorder | Choice 1 |
| 5, assigning down | TO ANY ORGANISATION BENEATH, picked from the tree (a department, an area or a team directly) — it need not mirror the flag: a flag goes up a level at a time because each level decides whether the next is needed; assigning down, the level above has already decided. The problem is then the lower organisation's (marked "from <where>") and STILL on the raiser's list (marked "with <whom>"): one problem seen from two places. With it, stated and not objected to: Who is offered in the same dialog and optional ("No owner yet" in amber where empty); an optional one-line note; a Teams message to the receiving organisation's owners is offered and can be skipped (the first use of a team's owners); no "decline" — the receiver flags it; nothing is assigned upward | Choice 1 |
| 6, an action made a problem | In the action's ⋮ menu, as "Make this a problem…" — APART from "⚑ Flag for support", which stays one tap in the header. Never called "Elevate" or "Escalate" on the button: escalate is what the flag already means to people. It opens the problem's dialog filled as decided in the review; Save creates it, Cancel creates nothing; the action stays on its card and in My day, with a mark that opens the problem. Offered on an action on a meeting board, and on one raised with no board (at the organisation it was raised in); NOT on one under an initiative, on a priority, or already under a problem | Choice 1 |
| 7, a problem made an initiative | Through the SAME three steps a new initiative takes (template, form, create), filled from the problem: title from the issue, description the issue in full, the problem's organisation (a team's → its area), owner from Who. On Create the existing record gains the template's stages and board. Kept without a choice: its number, its actions (now the initiative's, on its board), updates, attachments, flag, where it was raised, and its row on the problem list (marked as an initiative, opening the board); it joins the Improvement tab and every tally from that moment; every template but single-action ones; no going back. THE PROBLEM'S OWN PLAN IS KEPT AS HISTORY, no longer edited: issue, containment and countermeasure show as they stood; Status and Due come from the initiative (its stage, its planned end) | Choice 1 |
| 8, the card | A window onto ONE organisation's problems (the board's, by default): what it owns; what it raised and is now with another ("with <whom>"); what is flagged to it from the level below (⚑ and where from); on a shared board, each with the team that raised it. Columns: #, Date, Category, Issue, Containment, Countermeasure, Who, Due, Status, Updates, ⚑ (Containment and Countermeasure with "2 of 3 done"; Updates the latest line and a count). "＋ Problem" top right; rows drag for the organisation's owners; a Backlog fold at the foot; "Past problems" with a search; FILTERS IN THE CARD'S SETTINGS, under "Card specific" (category, owner, flagged only, raised here only, one team on a shared board); a picture for its tile; on a phone a block a problem. A PAST MEETING: the list is LIVE — today's problems — and the tile and a closed meeting show the picture taken in that meeting. Not "as at": nothing records how each field stood on a past day | Choice 1 |
| The order, settled after the walk (Ben, 2026-12-16) | **ANYONE who can use the board reorders, and moves a problem into or out of the backlog.** I had left reordering with the organisation's owners, from his review answer, and told him it was the one loose end after item 2 was reversed; his answer: "anyone should be able to reorder". So NOTHING about a problem or its card asks who owns the organisation. A team's and an area's owners (piece 1) are read by this piece only for the Teams message when a problem is assigned down. |


#### Piece 3, stage A, as built (2026-12-15; schema deployed to dev 2026-12-16)

**Deployed 2026-12-16** after Ben's sign-in: the log reads "column … created" for all three and "schema deploy complete"; both data models regenerated with `pac` (the same three fields my hand edits had held). What follows is the record of the wait. **The schema waited on a sign-in.** Three columns are in
`data/schema.mjs` — `ben_kind` and `ben_problemjson` on
`ben_ltkinitiative`, `ben_problemorder` on `ben_ltksitesettings` (all
of piece 3's, so stages B to E need no more). The morning's token had
expired; the device code asked of Ben ran out unused. Until they are
deployed and the data models regenerated with `pac`, this stage is
built and seen in the harness only, and MUST NOT be pushed: the app
would send two columns dev does not have with every problem saved. The
two generated model files carry the three fields by hand, as `pac`
will write them.

- **A problem is a row of `ben_ltkinitiative`** with `kind: "problem"`
  and its own fixed fields in `problem` (`problems/model.ts`,
  `ProblemData`): number, category, containment, countermeasure, due,
  PDCA, the day and person that raised it, WHERE it was raised
  (`raisedAt`, an organisation's key), its owning team, the day it
  closed. The issue is the row's title (its first line) and
  description; its owner is `roles.owner`; its updates are the row's
  status updates; its attachments the row's.
- **Kept out at the one read.** `listInitiatives()` leaves out a row
  that is still a problem; `listProblems()` is the same cached read,
  for what is a problem or began as one. The 31 readers of initiatives
  are untouched. Seen in the harness: "1 initiatives and 1 problems",
  before and after.
- `store/problems.ts`: `raiseProblem`, `saveProblem` (Closed stamps the
  day and completes the row; any other state reopens it),
  `addProblemUpdate`, `listProblemUpdates`.
- **The number** is the site's highest plus one (`nextProblemNo`); two
  raised in the same moment could share one. Told to Ben.
- **Categories** (`problems/categoriesSettings.ts`, Settings →
  Improvement): one list for the company in the improvement settings;
  starters Safety, Quality, Delivery, Cost, People until a company sets
  its own; rename, retire and restore; × refused while a problem
  carries it.
- **The dialog** (`problems/problemDialog.ts`): two columns; Issue and
  Category required with the red asterisk and Raise held until both; a
  problem just raised stays open with its number, for updates and
  attachments. Who is the app's type-ahead over the meeting's people.
- **A plain card** (`problems/problemCard.ts`, card type
  `ProblemCard`, "Problems" under Problem solving) — added to this
  stage so the dialog can be reached and tested: the board's own
  organisation (to its team), its open problems, "＋ Problem". Stage B
  rebuilds its list.
- UAT-RIT-035, UAT-SET-038. `problemsModel.test.ts` 13 tests.
- **Seen in the harness:** raise, the number, an update, the row,
  who / due / Do, Closed leaving the list, the area's card not showing
  its team's problem, and the categories list. **Not seen running:**
  anything on dev.

##### Ben's test walk of piece 3, stage A on dev

On dev `v0.106.0-23-g1a4e237` ("App pushed successfully", 2026-12-16).

| # | Check | Result |
|---|---|---|
| 1 | "Problems" in the catalogue; the card's heading and empty list; the dialog's two columns, the asterisks and Raise held; a problem raised, numbered and listed — the first writes to the new columns, on `v0.106.0-23-g1a4e237` | Pass 2026-12-16, with O-3a |
| **O-3a, observed by Ben in test 1** | "When I raise the problem, it doesn't close the popup?" As built, a problem just raised stayed open so updates and attachments could be added. **Changed: Raise closes**, as Raise does on an action and Save does here; the row opens the problem again. |  |
| 2 | Raise closes the popup (O-3a); the row reopens it with its number, place, day and raiser; an update and a link; who, due and Do; Closed leaving the list; no problem among the Improvement tab's initiatives — on `v0.106.0-25-g3d495d1` | Pass 2026-12-16, with O-3b |
| **O-3b, asked by Ben in test 2** | "Rather than the plain rows, can we have a card style format that is reasonably consistent with cards for improvement initiatives?" This CHANGES walk item 8 (the paper board's eleven columns). Checked against the code and brought to him as one decision before stage B is built.  **Offered: a card in the initiative row's shape with its plan (recommended), a compact card, or the table as walked. Ben, 2026-12-16: "No, let's stick with 3 (no change), it makes sense." ITEM 8 STANDS: the paper board's eleven columns, and a block layout on a phone.** |  |
| 3 | Problem categories in Settings → Improvement: the starters, add, retire, a category in use refused, an unused one removed after the question, kept across a visit; the select offering what is live; the area's card not listing its team's problem | Pass 2026-12-16 |

**Stage A's test walk passed, three of three (2026-12-16), with O-3a built and O-3b settled as no change.** Ben: "Pass, build stage B".

#### Piece 3, stage B, as built (2026-12-16)

The card proper. No schema beyond stage A's (`ben_problemorder` is
first used here).

- **The columns** of the paper board, as walked and as Ben kept them
  (O-3b): #, Date, Category, Issue, Containment, Countermeasure, Who,
  Due, Status, Updates. Containment and countermeasure show their words
  at three lines; Due is red when late; the heading counts the open
  ones and, in red, the late. **⚑ is not a column yet** (stage D), nor
  is "2 of 3 done" under the plan (stage C).
- **Updates is a STAMP.** The latest line and the count are written on
  the problem as an update is added (`stampUpdate`,
  `addProblemUpdate`), so the list is one read and not one a row — the
  initiative's `lastUpdateAt` precedent. The dialog levels a stamp that
  differs from the trail (`levelUpdateStamp`).
- **The order and the backlog** (`problems/order.ts`,
  `store/problemOrder.ts`): one for each organisation, kept a site at
  a time in `ben_problemorder`, keyed by the organisation's key. A
  save reads the row afresh and replaces only its own organisation's
  entry. A problem the order never placed joins the END of the list.
  **Anyone who can use the board reorders** (Ben, 2026-12-16): rows
  drag, onto a row, onto the end of the list, onto the Backlog line;
  the ⋮ menu makes the same moves (touch has no drag). The working
  list and the backlog are ONE table, so the backlog's columns stand
  under the list's.
- **Marks** (`teamMark`, `placeMark`): "with <whom>" on what this
  organisation raised and another now owns; "from <where>" on what
  came from above; the team's name on what was raised on a shared
  board during its shift.
- **The team on shift** (`store/boards.ts` `teamsOnShift`, over
  `placeOfOccurrence` in recurrence.ts): decided where a board's
  roster is decided. On a board several teams share, a new problem's
  raising place is the one team on the occurrence's place; where two
  teams hold it, the raiser's own; else none. The problem is the
  board's organisation's.
- **Filters** (`problems/cardFilterSettings.ts`, under "Card specific"
  through `setCardSpecificSlot`; `settings.problemFilters`): category,
  owner, raised here only, one team. "Flagged only" waits for stage D.
  An order is always made over the whole list; a filter only hides.
- **Past problems** (`problems/pastProblems.ts`): closed, newest
  first, a search over number, issue, category, owner and plan; a row
  opens the problem, and another state reopens it.
- **The picture** (`problems/problemSnapshot.ts`): hand-built SVG —
  the organisation, the counts, the first six with a PDCA disc. Saved
  with the card's document only when it changed; never by a read-only
  mount. The opened card is always the live list.
- **Narrow** (the card's OWN width under 760 px, watched): a block a
  problem, the same menu.
- UAT-RIT-036, UAT-RIT-037. `problemsCard.test.ts` 18 tests.
- **Seen in the harness:** every column; the three menu moves, the
  backlog and its fold; drag onto a row, the end and the fold; the
  stored order by organisation, the team's card untouched; a closed
  meeting saving nothing and offering nothing to change; past
  problems, its search and a reopen; a category filter; the filter
  settings; blocks at 420 px; the picture parsing as SVG; zero page
  changes at rest. **Not seen running:** the team on shift on a real
  rostered board (the rotation is tested; the board read is not), the
  filters inside the real card setup, and anything on dev.

##### Ben's test walk of piece 3, stage B on dev

On dev `v0.106.0-29-gc794266` ("App pushed successfully", 2026-12-16).

| # | Check | Result |
|---|---|---|
| 1 | The heading and the ten columns; a long containment cut at three lines with the whole on hover; Due red and "1 late"; Updates with the latest line, its day and "2 updates" — on `v0.106.0-29-gc794266` | Pass 2026-12-16, with O-3c, O-3d, O-3e |
| **O-3c, asked by Ben in test 1** | "Can we have on hold move problems to the backlog?" **Built, and it REVERSES what the walk's item 3 said** ("On hold: it stays on the list, greyed"). A problem on hold is SHOWN in the backlog (`withHeld` in `problems/order.ts`), after what was put there by hand. Nothing is saved to put it there, so off hold it is back at the place the order had for it. While on hold it is not dragged, and its ⋮ menu says why. |  |
| **O-3d, asked by Ben in test 1** | "And also drag and drop to move to the backlog?" **It was already built** (a row dropped on the Backlog line) and he had not reached the test that says so — the target was not obvious. Now, while a row is carried, the Backlog line is outlined and reads "Drop here to move it to the backlog". Seen with a REAL pointer drag in the harness, not only scripted events. |  |
| **O-3e, asked by Ben in test 1** | "Can we make the raised date editable." **Built:** a "Raised" date in the dialog, beside Due; today for a new problem; never a day to come (`raisedDay` in `store/problems.ts`). The right-hand column is now Category and Who, Raised and Due, Status. |  |
| 2 | Drag onto a row; the ⋮ menu's moves; the Backlog line's words while a row is carried, and a drop on it; a drag back out; On hold standing in the backlog, not dragged, and back at its own place off hold (O-3c); the Raised date (O-3e); the order kept across a visit; another organisation's card untouched — on `v0.106.0-31-gb06c513` | Pass 2026-12-16 |
| 3 | Past problems newest first, its search and its count; a closed problem reopened to the end of the list; the tile as a picture; a closed meeting keeping its picture while its opened card lists today's problems with nothing to change; a block a problem when narrow, with the same menu | Pass 2026-12-16 |
| 4, first run | The filters under "Card specific" | **FAILED 2026-12-16: "I just get a loading... on card specific settings."** |
| **O-3f, the cause** | `mountProblemFilters` drew its controls only if its box was ON THE PAGE when its reads came back. The properties editor keeps a card's own section off the page while the Common tab shows, so a load that ended then left "Loading…" for good. My harness always had the box on the page — the made-up host did not have the real one's shape. **Fixed:** it is always drawn. The harness now has `?settings=1&detached=1`, which holds the box off the page for four seconds. |  |
| **O-3g, seen in Ben's picture** | A sideways scrollbar under the table in the card's setup: eleven columns did not fit that pane, and 760 px was a GUESS at where they stop fitting. **Fixed by measuring** (`fit` in `problemCard.ts`): the table is kept only where its columns fit, as it is drawn and as the card is resized; where they do not, the card notes the width it needs and draws blocks until it has it. Below 560 px it is always blocks. Names wrap at spaces. Seen in the harness from 540 to 1300 px: never a sideways scroll, and no page changes at rest. |  |
| 4, second run | The filters under "Card specific", on `v0.106.0-34-g6252606` | **FAILED 2026-12-16: "The boxes in the card specific settings aren't clickable?"** The section now drew, with every control greyed. |
| **O-3h, the cause** | I passed the studio's `editable()` as "may these settings be changed". It answers a different question — may this card's STANDARD CONTENT be authored — and is false for every card that has none, this one included. A card's settings have no read-only form in the studio. **Fixed:** the filters take no such switch. **The same mistake was in piece 2:** the Metrics card's settings passed it too, where it greyed "Promote" for everyone, role or not; fixed with it, and NOT seen running (it needs the Value-drivers editor role, which the harness has no one with). |  |
| **The lesson of O-3f and O-3h** | Both faults lived in the REAL card setup and neither could show in the host I had made up for the harness. The harness now opens the real one — `problems.html?studio=1` runs `openCardStudio` over the seeded board — and there I saw: the section drawn though it loaded with Common showing; 0 of 8 controls disabled; a tick redrawing the preview, filtered; no sideways scroll. A harness's made-up host must have the real one's shape, as its made-up data must have the live feed's. |  |
| 4, third run | The filters live under "Card specific", narrowing the preview and the card in a meeting, and cleared by "Show everything"; a problem raised on the shared board in an occurrence carrying the team on shift, marked on the area's card and listed "with <area>" on the team's own; the one-team filter; Promote live in the Metrics card's settings — on `v0.106.0-35-g5a5d0fc` | Pass 2026-12-16 |

**Stage B's test walk passed, four of four (2026-12-16)**, with O-3c, O-3d and O-3e built at Ben's word and O-3f, O-3g and O-3h found by him and fixed. Ben: "Pass, build stage C".

#### Piece 3, stage C, as built (2026-12-16)

Actions under a problem, the closing question, and an action made a
problem. No schema.

**One correction to the proposal, from the code.** The proposal tied
an action to its problem by the action's `initiativeId`. The code
reads that field as "this is an initiative's action, and no ritual's"
(one link at most — `actionLinks.ts`), and `actionsForInitiatives`
reads every such row for the roll-ups. An action on a meeting's card,
made a problem's first containment action, would have stopped reading
as the meeting's. **The link is kept on the PROBLEM**
(`ProblemData.actions`: each action's id, under containment or
countermeasure) and nothing is written to the action. Stage E decides
what an action becomes when its problem is made an initiative.

- **Under each part's words**, in the problem's popup
  (`problems/problemActions.ts`): its actions — PDCA disc, words,
  person, due — and "＋ Action". The standard action dialog, raised and
  opened ABOVE the problem's popup (`app-pb-actionhost`). A new one
  takes the problem's issue and its owner, has no "Linked to" field,
  and lives on the card it was raised from (`actionHome`, the card's
  own key) — so the meeting's action card and My day show it. ⋮ on a
  row: move it to the other part, or take it off the problem (the
  action stays).
- **Read by id** (`actionsByIds`, twelve a request): a problem's
  actions live wherever they were raised.
- **"2 of 3 done"** under Containment and Countermeasure on the card
  (`partTally`); one count on a narrow card's block. Read after the
  list is drawn, and again on `ltk-actions-changed`. Done = finished,
  awaiting endorsement or cancelled.
- **Closing a problem with open actions ASKS** (walk item 3):
  `promptChoice` — "Close the problem only", "Close them and the
  problem", Cancel (the popup stays as it was). Closing them sets every
  part done and settles each action by the one rule
  (`closeForProblem` over `settleFromParts`); the store's write still
  applies the endorsement rule.
- **An action made a problem** (walk item 6): the shared dialog asks a
  host hook (`setActionProblemRoad`, registered in `main.ts`, loaded on
  first use; `problems/actionRoad.ts`). "Make this a problem…" stands
  in the ⋮ menu, above "Cancel this action…", apart from the flag.
  Offered by `mayBecomeProblem` (a meeting's card or no board; never an
  initiative's, a priority's, or a cancelled one) and only when no
  problem already holds it (`problemOfAction`). The problem's popup
  opens over the action, at the board's organisation (or the raiser's
  own place, for an action on no board), with the action's Issue and
  its first person. Raise makes the action the first containment
  action; Cancel makes nothing. **The mark:** the action's title row
  then carries the problem's number, which opens it.
- UAT-RIT-038, UAT-RIT-039. `problemsCard.test.ts` 25 tests.
- **Seen in the harness:** the lists and "＋ Action"; an action opened
  and raised above the popup; the tallies following; the closing
  question, its Cancel, and all four actions closed by "Close them and
  the problem"; "Make this a problem…" in the menu, its Cancel making
  nothing, Raise making the problem (9 problems, 1 initiative), the
  mark appearing and opening the problem with the action under it.
  **Not seen running:** anything on dev; the mark and the menu line on
  a REAL card's action dialog (the harness opens the app's own action
  editor, not a card's); an action that needs endorsing being closed
  with its problem; an action on no board.
- **Not built, and said so:** the problem's number on an action's ROW
  (the action card, My day). It shows in the action's dialog. A row
  mark needs every list of actions to know the problems, which is a
  read at each of them.

##### Ben's test walk of piece 3, stage C on dev

On dev `v0.106.0-37-g4242ba8` ("App pushed successfully", 2026-12-16).

| # | Check | Result |
|---|---|---|
| 1 | "＋ Action" under each part; the action dialog above the problem's popup with the problem's issue and owner and no "Linked to"; actions listed by part; "0 of 2 done" and "1 of 2 done" on the card; the actions on the meeting's action card and in My day; an action moved to the other part, and one taken off that stays on the action card — on `v0.106.0-37-g4242ba8` | Pass 2026-12-16 |
| 2 | Closing a problem with open actions asks and names them; Cancel leaving the popup as it was; "Close the problem only" leaving its actions open; the problem reopened from Past problems; "Close them and the problem" closing each; no question where nothing is open | Pass 2026-12-16 |
| 3 | "Make this a problem…" in a real card's action dialog, above "Cancel this action…" and apart from the flag; the problem's popup over the action, filled from it; Cancel making nothing; Raise leaving the action in place with the problem's number in its title row, which opens the problem; "0 of 1 done" on the card; not offered on an initiative's action; offered on an action on no board | Pass 2026-12-16 |

**Stage C's test walk passed, three of three (2026-12-16).** Ben: "Pass, build stage D".

#### Piece 3, stage D, as built (2026-12-16)

The flag, and assigning down. No schema.

**I WRONGLY told Ben the walk was wrong, and built beside a precedent
(found 2026-12-16, building stage E).** Under item 5 the walk said a
Teams message to the receiving organisation's owners would be offered
"as it is when a priority is proposed". Building stage D I searched
`src/priorities` for `sendNotifyTeams`, found nothing, and told Ben
that no such message exists. It does: `priorities/stepMessage.ts`
`offerStepMessage` opens the SHARED message panel
(`actions/message` `openMessagePanel`: the people, removable; the
words, editable; Teams or email; "Skip"), and reaches the sender
through that module's own dynamic import — so a search for the
sender's name in one folder could not find it. The lesson is already
in CLAUDE.md, word for word: a claim that something "is read nowhere"
is only as good as the search behind it. What stage D built is a tick
of its own on the Assign popup that sends by Teams directly. Ben
tested and passed it; it is LEFT AS TESTED until he chooses between
it and the shared panel (the choice is owed to him after stage E).
Its one rule is sound either way: the assign is made FIRST, and a
message that fails never reads as the assign failing.

- **The flag** (`problems/flag.ts`, pure): `ProblemData.flag` holds
  the note and each level it has reached, nearest first, with who
  flagged it there and who acknowledged. `levelAbove` stops at the
  SITE — a company holds no meeting, so nothing above a site could
  show a flag, and a site's problem is offered none. The row's own
  `flag` / `flagNote` are set with it, so the flag is the initiative's
  the day the problem is made one.
- **Seen from each side** (`problemsOf` gains `why: "flagged"`): every
  level a flag has reached lists the problem on its own card, takes it
  into its own order, and may open and change it. `flagWords` is what
  the ⚑ column says: "⚑ from <whose>" with a one-tap Acknowledge on a
  level it was flagged to; "⚑ to <how far>" on its own list.
- **In the popup** (`problems/problemHead.ts`): "⚑ Flag for support"
  at the top right (a required one-line note, asked by `promptText`);
  once flagged, a line under the title — how far, the note, each
  level's acknowledgement — with Acknowledge, "Flag onward to <level>"
  (offered on the level it has reached; the note comes filled) and
  "Clear flag". A line is written to the problem's updates when it is
  flagged and when it is cleared; acknowledging writes none.
- **Assigning down** (`problems/assignDialog.ts`; `orgsBeneath`,
  `assignedTo`): "Assign to…" behind ⋮ in the popup, to any
  organisation beneath — departments, areas and teams in tree order,
  indented. Who is optional ("No owner yet", amber, on the receiving
  list); a note; "Tell <owners> by Teams", shown only where an owner
  has a mail address (a team's owners; an area's; a department's). It
  is theirs at once; the flag is dropped; `passedBy` remembers every
  organisation that passed it on, and each still lists it "with
  <whom>". A team's problem has no ⋮: nowhere is lower.
- **One save a change** (`changeProblem` in `store/problems.ts`): the
  row is read afresh, changed, its update line stamped, and saved once.
- **A filter**, "Only flagged problems"; the heading counts "⚑ n"; the
  picture counts and marks them.
- **Every Problems card on a page reads again** when one changes a
  problem (`ltk-problems-changed`): one problem is on several lists.
- UAT-RIT-040, UAT-RIT-041. `problemsCard.test.ts` 35 tests.
- **Seen in the harness:** a team's flag, its empty note refused; the
  area's card listing it with Acknowledge; one tap; "Flag onward" to
  the department with the note filled; the department listing it and
  the site's rule holding in the tests; "Clear flag" taking it off both
  lists; "Assign to…" listing the area's teams; an assign with no
  owner ("No owner yet", "from Bake" / "with Red"); an assign with an
  owner; and the Teams message FAILING (the harness has no Teams) with
  the assign made and said so. **Not seen running:** a Teams message
  that is delivered; anything on dev.

##### Ben's test walk of piece 3, stage D on dev

On dev `v0.106.0-42-gd349cef` ("App pushed successfully", 2026-12-16).

| # | Check | Result |
|---|---|---|
| 1 | "⚑ Flag for support" and its question, an empty note refused; the flag's line, the ⚑ column and the heading's count on the team's card; the team's problem on the AREA's card with Acknowledge; one tap; the team's row following; the area ranking it in its own order — on `v0.106.0-42-gd349cef` | Pass 2026-12-16 |
| 2 | "Flag onward" with the note filled; the line naming each level and its acknowledgement; the department's card listing it and the site's not; the team's row following; "Clear flag" from the top level taking it off both lists; the updates' three lines; no flag on a site's problem; the flagged-only filter | Pass 2026-12-16 |
| 3 | "Assign to…" behind ⋮, listing only what is beneath; Assign held until a choice; the owners told by Teams, the assign made first; the area's card keeping the problem "with <team>"; the team's row "from <area>" and "No owner yet", then its owner; no ⋮ on a team's problem; an assign with the tick off | Pass 2026-12-16 |

**Stage D's test walk passed, three of three (2026-12-16).** Ben: "Pass, build stage E".

#### Piece 3, stage E, as built (2026-12-16)

A problem made an initiative: the top rung. No schema.

- **The same three steps as "＋ Initiative"** (`problems/makeInitiative.ts`,
  from "Make this an initiative…" behind ⋮ in the problem's popup):
  pick how it will be run — every active template that has a board,
  never a single action — then the ONE header form
  (`renderInitiativeForm`), filled from the problem: the issue as its
  title and description, its AREA as the organisation, its owner, this
  year. "It cannot be made a problem again." stands at the foot.
- **Create is one road, moved out so both can call it**
  (`improvement/createSubmit.ts` `createFromForm`): the Improvement
  tab's own create step was inline; it and this now run the same
  function — proposals asked first, the row made, proposals raised, the
  waiting owner offered a message. **This changed the Improvement
  tab's "＋ Initiative"**, which therefore needs seeing again (UAT step
  10). The template's card is drawn in one place too
  (`improvement/templateCard.ts`).
- **Nothing is copied** (`createInitiative(…, adopt)`): the row the
  problem already is takes the template — its stages, its board, its
  method — and keeps its id, its number, its updates, its attachments
  and its flag. It stops being `kind: "problem"`, so the one read
  (`listInitiatives`) lists it from that moment.
- **Its own plan is history** (`madeInitiative`): the fields stay, the
  day is marked, the team is dropped (an initiative stops at area),
  whoever owned it until then is remembered — so a team's problem
  stays on the team's list, "with <area>" — and the flag that
  travelled the tree ends; the row's own flag carries it.
- **Its actions MOVE** by the one rule that links an action to an
  initiative (`applyLink`): onto the initiative's board, off the
  meeting card they were raised on. They stay in their people's My day.
- **On the card**: the row stays, marked "initiative"; its words as
  they stood; Status is the initiative's stage and Due the end its last
  stage is planned for; the row opens the BOARD. It is never "on hold"
  in the backlog by the problem's old status.
- UAT-RIT-042. `problemsCard.test.ts` 39 tests.
- **Seen in the harness:** the menu line; the picker over the popup
  with the single-action template left out; the form filled (issue,
  Weipa › Mining › Bake, the owner, 2026); Create opening the new
  board; the row no longer a problem (method A3, a board, a stage);
  its three actions moved onto the board; "2 initiatives and 8
  problems"; the card's row reading "initiative" and its stage, and
  opening the board. **The harness also caught a fault of mine before
  it left the machine:** a search-and-replace made `lateOf` call
  itself, and both cards read "Maximum call stack size exceeded".
  **Not seen running:** the Improvement tab's own "＋ Initiative" after
  its create step was moved; other organisations named on the form
  (the proposals road); anything on dev.

##### Ben's test walk of piece 3, stage E on dev

On dev `v0.106.0-48-g9540e05` ("App pushed successfully", 2026-12-16).

| # | Check | Result |
|---|---|---|
| 1 | The Improvement tab's own "＋ Initiative" after its create step was moved into `createFromForm`: the picker, the form, a board template opening its board, a single action making its one action, and the proposals question asked first (Ben did not say he skipped step 6) — on `v0.106.0-48-g9540e05` | Pass 2026-12-16 |
| 2 | "Make this an initiative…" behind ⋮; the picker with only templates that have a board, and its foot; Cancel making nothing; the form filled from the problem (issue, its AREA, its owner, this year); Back; the new board opened with the problem's actions on its action card; the Improvement tab listing one more, with the problem's updates and its link | Pass 2026-12-16 |
| 3 | The row on the team's card "with <area>" and "initiative", its words as they stood, Status its stage and Due its planned end, opening the BOARD; the area's card listing it as its own; its actions gone from the team's action card and still in My day; ordered like any row; Status following a stage; both cards dropping it when the initiative is finished, and "Past problems" holding it | Pass 2026-12-16, with O-3i |
| **O-3i, asked by Ben in test 3** | "For a past problem that was an initiative, why wouldn't it take me to the closed initiative board?" It opened the problem's own popup, read-only — the one place its row did not open the board. **Fixed:** one function does the going (`problems/openBoard.ts` `openInitiativeBoard`), used by the card's row, by "Make this an initiative…" and now by "Past problems", where the row is also marked "initiative". A past problem that never became an initiative still opens its popup. Seen in the harness. **A gap left, and said:** such a row shows no day under Closed and sorts after the dated ones — the day a problem was closed is the problem's own, and an initiative's row holds no day it was completed. |  |

**Stage E's test walk passed, three of three (2026-12-16)**, with O-3i fixed. Every stage of piece 3 is built and test-walked on dev; nothing is released.

##### The message on "Assign to…", settled (Ben, 2026-12-16: "Choice 1, build it")

Offered: the app's shared message panel, as the walk said (recommended), or the tick he had tested. **The shared panel.** `problems/assignDialog.ts` no longer has a tick or a sender of its own: once the assign is made and both popups have closed, `openMessagePanel` (`actions/message`) opens headed "Tell <organisation>", addressed by `stepRecipients` (`priorities/stepMessageModel.ts` — the receiving organisation's owners who have a mail address, never the person assigning), with the words written and editable, Teams or email, and "Skip". Nobody to tell = no panel, as for a priority's steps. Seen in the harness: the panel addressed to the team's owner with Skip, Send email and Send by Teams; Skip leaving the problem assigned; no panel for a team with no owner. **Not seen running:** a message sent from it (the harness has no Teams or mail). UAT-RIT-041 rewritten for it.

**Ben's test, first run (2026-12-16, `v0.106.0-53-gf02fbbd`): "It didn't give me the option for notify (though I didn't enter a note)."** No panel opened. I cannot see dev, so this is the reading and not a finding: the panel is addressed to the receiving organisation's owners OTHER THAN whoever is assigning, and on dev Ben is the only owner there is (the tick it replaced had not left the assigner out, which is why stage D's test showed it to him). The note has no bearing. **Changed with it:** the person named under Who is offered the message too — the problem is theirs now, whether or not they own the organisation — so the panel opens on dev when another person is named, and in production reaches the one person who most needs to know. Nobody to tell is still no panel.

On dev `v0.106.0-54-g880df88` at the SECOND push. The first printed "Network request failed … DNS lookup failed" and still ended `push exit 0` — no "App pushed successfully". The exit code of a push says nothing; the line does (the standing rule, and the reason for it).

**Ben's test, second run (2026-12-16, `v0.106.0-54-g880df88`): Pass.** The panel opens when another person is named under Who, and the problem stays assigned whether the message is sent or skipped. Ben did not say whether the team of the first run was owned only by him, so the reading of that run stands as a reading. **Piece 3 is built and test-walked on dev in full; unreleased, solution-carrying.**

### Piece 4 — the cascaded messages card (walked 2026-12-16)

#### Read against the code before the walk (2026-12-16)

| The proposal said | What the code and pieces 1 to 3 show | What follows |
|---|---|---|
| A message is "written by whoever manages the organisation" | Ben made a problem OPEN to anyone who can use the board (piece 3, item 2, reversing my recommendation), and the concept says anyone may sign off on behalf, recorded | Who may write, send down and sign off is walk item 1, not settled |
| "The cascade ticks are the Cascade tab's" | The Cascade tab's list (`priorities/cascadeRows.ts`) is a priority's: it carries what each organisation answered and stops at two levels. The standing way to tick a tree is the tick tree (`docs/tickTree.ts` over `filterModel.ts`); piece 3 lists the organisations beneath with `orgsBeneath` (`problems/flag.ts`) | The tick tree over `orgsBeneath`, loaded by a dynamic import (it lives under `src/docs/`, which the board path must not reach statically) |
| "At an area's meeting, a dot is a crew" | The concept's picture is a DEPARTMENT's meeting: a column is an area and a dot is a team. An area has nothing below its teams | What the matrix shows at each level is a walk item |
| Whether cascading tells the receiving leaders "is a walk decision" | Settled for a problem on 2026-12-16: the app's shared message panel (`openMessagePanel`, `stepRecipients`), with Skip | The same panel; the walk asks only whether it is offered |
| "A messages table and a deliveries table" | Several leaders will sign off one message in the same minute, at separate meetings; one row read and written back whole would lose one of them. A message's thread has the same shape | Two tables stand: the message, and one row for each thing that happens to it at an organisation (reached, delivered, a question, an answer). Nothing of a delivery is kept on the message's own row |

**Already there, to be used and not written again:** `signedOffWords` ("Signed off by X for Y", `shared/schema/actions.ts`); `crewStateOn` (`shared/schema/recurrence.ts`), which says whether a team's place has been on shift since a date; `teamsOnShift` (`store/boards.ts`), so a sign-off on a board several teams share can be for the team on shift; attachments, whose parent kind is free text (a message needs no column for its link or file); the shared message panel; Past problems as the pattern for past messages.

**Stages, as for piece 3:** A, a message (written on the card, its link and files, the list, past messages); B, sending it down and the matrix; C, sign-off, the colours and overdue by roster; D, the thread; E, telling people, changing and withdrawing, the phone layout and the picture.

**The walk's items:** 1 who may write, send down and sign off; 2 a message's fields; 3 sending it down; 4 what a sign-off is and who owes one; 5 the matrix at each level; 6 due, overdue and the colours; 7 the thread; 8 after it is sent, and the card on a phone and as a picture.

| Item | Decision |
|---|---|
| 1, who may write, send down and sign off | OPEN, as a problem is (Ben, 2026-12-16: "Choice 1"; recommended). Anyone who can use the board writes a message, sends it down and signs it off; a sign-off records who, and for whom; the thread is open to anyone who can see the message. Offered and not taken: leaders send and anyone signs; leaders only (which contradicts the concept). The board's participants are the gate, every send carries a name, and a message can be withdrawn. Nothing about a message asks who owns the organisation |
| 2, a message's fields | Message (one line, required, the card's row), Details (plain text, optional), links and files under Attachments, From (the board's organisation, who and when, set by the app). No number, no category. **Due is REQUIRED and opens a week out** (Ben, 2026-12-16: "Choice 1"; recommended; offered and not taken: optional, or required with no starting value). **Added by Ben in the same answer: "we should also be able to have a start date for messages to pre-load them."** As I read it and told him: a Starts date, today unless changed; before it the message is on the card of the organisation that wrote it only, marked "starts <day>", it can be sent down ahead, and it reaches the cards beneath and owes a sign-off only from that day; Due is on or after Starts and opens a week after it. Nothing is written on the day: whether a message has started is read from the date |
| 3, sending it down | TICK ANY ORGANISATIONS BENEATH (Ben, 2026-12-16: "Choice 1, next item"; recommended). "Send down…" on the message opens the standard tick tree of the departments, areas and teams beneath: a parent's tick takes everything under it, a branch can be unticked, and the parent's "only" row sends to it and no further. A message can stay where it was written, and more organisations can be added later. A level in between may ADD organisations of its own and cannot take away what the level above sent. A level that was not ticked itself but has a ticked organisation beneath still lists the message, and owes nothing. Offered and not taken: one level at a time (the relay spends the due date), and always everyone beneath. Ben did not correct my reading of the start date |
| 4, what a sign-off is, and who owes one | EVERY ORGANISATION IT WAS SENT TO owes one (Ben, 2026-12-16: "Choice 1"; recommended; offered and not taken: only where the message stops). A sign-off says "delivered to our people": one tap in the message's row by anyone on the board; it records who and when, and reads "Signed off by X for Y" (`signedOffWords`) when X is not one of the organisation's owners; a card above can sign off for an organisation beneath, recorded; on a board several teams share it is offered for the team on shift (`teamsOnShift`); an optional one-line note joins the thread as that organisation's feedback; "Take back" by anyone, with a line kept; none before Starts. **Ben, in the same answer: "it doesn't need to be dots"**, and asked for a way of showing it that works both in a lower meeting where teams sign off and in a higher meeting reporting on a sitewide message. That is item 5 |
| 5, the card at each level | ONE CELL THAT COUNTS ITS BRANCH (Ben, 2026-12-16: "Choice 1, next item"; recommended; shown to him as a sketch of an area's, a department's and a site's meeting). A row is a message; the first column is the meeting's own organisation; then one column for each organisation ONE LEVEL DOWN, at every level. A cell counts the sign-offs owed in its branch (the column's organisation and everything under it that was sent the message): "3 of 5" with a bar, one segment an organisation up to eight and a plain bar above that; a cell for one organisation reads Signed, To do or Overdue. The meeting's own cell is a "Sign off" button, and on a board teams share so is the cell of the team on shift. An "All" column counts the whole message. Pressing a cell opens the list for that branch: each organisation, who signed and when, and "Sign off for…". A team's own board is a plain list with a button a message. The card MEASURES its width as the Problems card does: where the columns do not fit, a message is a block with its cells wrapped beneath, which is also the phone layout. Offered and not taken: dots (cannot show a department of thirty), and two layouts (a department's meeting does both jobs) |
| 6, due, overdue and the colours | Three states: Signed, To do, Overdue. A branch's cell takes the worst under it (overdue if anything is, signed only when everything is); the row's Due turns red once the date has passed and something on the card is unsigned. **A rostered team is OVERDUE ONCE IT HAS HAD A SHIFT** (Ben, 2026-12-16: "Choice 1"; recommended): the due date has passed AND the team has been on shift on at least one day from Starts up to yesterday (`crewStateOn` over its site pattern and place; a day or a night shift counts), so a team off for the whole of Starts to Due is overdue the day after its first shift back. Anything with no roster (a team with no pattern, every area, department and site) goes by the date. Offered and not taken: the date alone; and the proposal's own rule, only after a shift past the due date, which I told him was too soft. **Colours from the site palette, not the picture's** (shown to him as a table and not corrected): Signed = `good`, To do = `neutral`, Overdue = `issue`; no amber on the card |
| 7, the thread | EVERYONE SEES EVERYTHING (Ben, 2026-12-16: "Choice 1"; recommended): every question, answer and piece of feedback from every organisation the message reached, each marked with where it came from; the thread opens on "this branch" with a switch for "everyone". In the message's popup under its details and attachments. An entry is words, who, the organisation whose board it was written from, and when; "Ask a question" or "Add feedback" is chosen as it is written, and a sign-off's note is feedback. A question is open until it has an answer; an answer is a reply from anyone, one level deep. The card's row shows the open questions and a count of feedback, and either opens the thread. Entries are added, not edited. No message is sent: an open question shows on the card of the level that wrote the message. Offered and not taken: each branch sees its own (loses answering once); questions open and feedback upward (two rules in one list). Visibility is app-level |
| 8, after it is sent, and the card's edges | **A change to a message that has sign-offs ASKS** (Ben, 2026-12-16: "Choice 1"; recommended): saving a change to the line or the details asks "n organisations have signed off. Keep their sign-offs, or ask them again?" with Cancel; either way the thread records who changed it and when; a change of date or an added file does not ask. Offered and not taken: always keep, always clear. **Shown to him as a list and not corrected:** a message is changed AT THE ORGANISATION THAT WROTE IT, by anyone on that board (the organisations beneath read, sign off and write in the thread); a level adds context in the thread, there is no second note; unticking in "Send down…" takes an organisation off (a sign-off already given stays on record); "End this message…" at the writer's organisation takes it off every card with nothing more owed, and Past messages keeps what was and was not signed; a message leaves a card by itself once the due date has passed and everything that card shows is signed; Past messages has a search; rows run by due date, a message not yet started last; on sending, the shared message panel is offered with Skip, addressed to the owners of the organisations ONE LEVEL DOWN that the send reaches and never the sender; the tile and a closed meeting are a picture, the opened card is live; NO FILTERS in the first build |

#### Piece 4, stage A, as built (2026-12-16; schema deployed to dev 2026-12-16)

**A message: written on the card, its link and files, the list, Past messages.** Sending it down is stage B.

| Part | As built |
|---|---|
| Schema | Two tables, deployed to dev after Ben's sign-in (log: "table ben_ltkmessage created", "table ben_ltkmessagemark created", "schema deploy complete") and wired in with `pac code add-data-source`. `ben_ltkmessage`: the line (primary name), details, Starts and Due as ISO days, the five-part address of the organisation that wrote it, who and when, `ben_endedat`, and `ben_datajson` (which asking this is, who ended it). `ben_ltkmessagemark`: `ben_messageid` (the message row's id as text, the attachments' way), kind, the organisation it is about, a detail JSON, who and when. Nothing writes a mark until stage B |
| The rules | `app/src/messages/model.ts`, pure, 19 tests under a daylight-saving zone: a new message starts today and is due a week on; Due keeps its distance from Starts when Starts moves (`dueFollowingStarts`); Message, Starts and Due are required and Due is never before Starts; started / running / stale are READ from the dates; the card's order; a change of WORDS (`wordsChanged`, for stage E's question); Past messages and its search |
| The store | `store/messages.ts`. ONE cached read a site, without the details (`listSiteMessages`); a message is read afresh, in full, as its popup opens (`getMessage`), so a save never writes back words a list read a minute ago. `createMessage`, `saveMessage`, `endMessage`, `resumeMessage`, `deleteMessage` (with its links and files) |
| The popup | `messages/messageDialog.ts`, in the problem dialog's own form classes: Message and Details at the left; Starts and Due at the right, with — on a NEW message — Link and Called, so the link is taken as the message is written; on an existing one, "Links and files" (attachments of parent kind `message`, no column change). Add and Save close. Behind ⋮: "End this message…" (asks), "Bring it back" on an ended one, "Delete…" (asks) |
| The card | `messages/messageCard.ts`, "Messages" under Rituals in the catalogue. In stage A it lists what was WRITTEN at the board's organisation and is still running: Due (red once past) and the message; one not yet started is greyed with a "starts" mark and counted apart in the heading. "＋ Message" and "Past messages". Read-only in a closed meeting. Every Messages card on a page reads again when one changes a message (`ltk-messages-changed`) |
| Past messages | `messages/pastMessages.ts`: ended by hand, or gone stale, newest due first, with a search |
| Where a board stands | `store/boardPlace.ts`: a board's own organisation and, on a board teams share, the team on shift — MOVED out of the Problems card, which now asks it too. One function, two cards |

**Three things I decided while building, told to Ben:**

| Point | As built | Why |
|---|---|---|
| A message 90 days past its due date leaves every card, signed or not (`STALE_AFTER_DAYS`) | Found under Past messages as "Not ended: too old to brief" | A card's read must not grow for ever, and nobody briefs a message a season late. The number is Ben's to change |
| "Bring it back" on an ended message | In its ⋮ menu, from Past messages | The undo for End, as a closed problem is reopened from Past problems |
| "Delete…" | Offered in stage A for any message, since none can yet be sent. From stage B it is for a message never sent; a sent one is ENDED, so what was signed stays on record | A message written by mistake should not sit in Past messages for ever |

**Not in stage A, and why:** no picture for the tile or a closed meeting (stage E; the tile is the catalogue's art until then); a message shows only where it was written (stage B).

**Seen in the harness** (`app/harness/messages.html`, over the in-memory Dataverse; `?ro=1` for a closed meeting): the list in order with a late due date in red and a "starts" mark; the heading's counts; a new message with Add held until it has a line, Due following Starts and refused before it; a link taken with a new message and listed when it is opened; a change of words saved; End asking and the row leaving; Past messages with its three rows, its search and "No past message matches."; a stale message opening for reading only; Bring it back; Delete asking and the row gone from the store; the team's card listing only its own; read-only with no "＋ Message", no ⋮ and nothing to add. **Not seen anywhere:** a write to the two new tables on the hosted app; a file attached to a message.

**Also corrected:** `docs/architecture.md` had no word of problems. Piece 3's columns went in without it, against the standing rule that a table change updates that page in the same commit. It now records both pieces.

On dev `v0.106.0-67-gf13bf17` ("App pushed successfully", 2026-12-16).

**The release (Ben, 2026-12-16: "Release once piece 4 is finished").** Pieces 2, 3 and 4 go out together, in one solution-carrying release, on his word once piece 4 is built and tested. Offered and not taken: releasing pieces 2 and 3 now with the Messages card hidden.

##### Ben's test walk of piece 4, stage A, on dev

| # | Check | Result |
|---|---|---|
| **O-4a, asked by Ben in test 1** | "Why is GM update: competitive edge in the prefill text for the message?" | It was the box's grey hint: I had used a line from his own picture as an example, and it read as a message already typed. Now "What is the message?", as the problem popup asks "What is going wrong?". A hint says what a box is for and is never a made-up entry |
| 1 | "Messages" under Rituals; the empty card; the popup with its asterisks, two columns and Add held; Starts today, Due a week on and following Starts; a Due before Starts refused with its reason; a link taken with a new message; the greyed row with its "starts" mark and the heading's counts. The first writes to `ben_ltkmessage` on the hosted app, on `v0.106.0-69-g2b4c993` (the hint fix pushed, "App pushed successfully") | Pass 2026-12-16 |
| 2 | A message opened afresh with its place, day and writer; a FILE attached to a message (unseen until now) and the link from test 1 listed; a change of words saved; End asking and the row leaving; Past messages with its search and its empty words; an ended message read-only; "Bring it back" returning it with its words | Pass 2026-12-16 |
| 3 | Delete asking and the message gone from the card and from Past messages; a team's own card listing only its own, and the area's only its own; a closed meeting's card live, read-only, with no "＋ Message" and no ⋮; **the Problems card unchanged after `boardPlace` moved out of it** — its heading, its list, a new problem's place and the team on shift | Pass 2026-12-16 |

**Stage A's walk passed, three of three (2026-12-16).** One observed item, O-4a, built in the walk.

#### Piece 4, stage B, as built (2026-12-16; no schema beyond stage A's)

**Sending a message down, and the card's columns.** Sign-off is stage C: every cell reads "To do" until then.

| Part | As built |
|---|---|
| A mark | `messages/marks.ts` (pure, 21 tests) and `store/messageMarks.ts`. A SEND is one row of kind `to` with its organisations in the detail, written FROM the organisation that sent it; a take-off is one row of kind `off`. Where a message stands sent (`reachOf`) is folded from them in time order, with who sent it where. The organisation that WROTE a message is always reached: it owes a sign-off too |
| "Send down…" | `messages/sendDialog.ts`, over the app's ONE tick tree (`docs/tickTree.ts`, loaded by a dynamic import: it lives under `src/docs/`). A parent's tick takes everything under it; its "only" row sends to it alone; a search appears past twelve organisations. `sendPlan` works out what to add and what to take off |
| A level in between | `lockedBeneath`: at an organisation that received a message, what a level ABOVE sent stays ticked — the tick is put back as it is pressed, and the foot says "n sent from above stay". It adds its own; the writer can take off anything, the in-between level's additions included |
| Which cards list a message | `showsAt`: its writer's while it runs; any organisation it reaches, or that has something reached beneath it, once it has STARTED |
| The columns | `columnsFor`: the card's own organisation, then one column for each organisation ONE LEVEL DOWN that a listed message reaches, then "All" where there is more than one. A column nothing was sent to is not drawn |
| A cell | `messages/cells.ts`, one drawing at every level: "n of m" with a bar — a segment an organisation up to eight, a plain bar above — or, for one organisation, "To do" / "Signed". A cell where nothing is owed is empty. `owedIn` counts the column's organisation and everything reached under it |
| Behind a cell | `messages/branchList.ts`: the organisations of that branch that owe a sign-off, indented by level. Pressing a cell opens it and does NOT open the message |
| The popup | "Add and send down…" on a new message (where something is beneath); "Send down…" at the top right of one that exists, at any organisation it shows at. Away from where it was written a message is READ: its details as text, its dates in a line. The line under the title ends "sent to n". "Delete…" is offered only for a message never sent (`everSent`) and takes its marks with it |
| Narrow | The card MEASURES its table, as the Problems card does: where the columns do not fit, a message is a block with a cell for each column wrapped beneath. Always blocks under 460 px |
| One site's tree | `store/siteTree.ts`: a site's departments, areas and teams in one cached read (topic `orgtree`). `orgJson()` reads every site's row on each call, and a card on a board must not. `saveSiteDepartments` now goes through `writing("orgtree", …)`, so a change in Organisation drops it as it lands |

**One thing I decided while building, told to Ben: messages travel DOWN only.** As first written, the site's card listed every message its areas and teams had written for themselves ("Crew barbecue Friday", from a team, on the site's card), because a writer is always among those its message reaches. `showsAt` now leaves out a message written BENEATH the card's organisation. The walk never asked for visibility upward, and a site's card is not a list of every note its teams wrote.

**Seen in the harness** (`app/harness/messages.html`: a site, a department, an area and two teams; `?width=N` for a narrow pane): each level's headings and counts ("0 of 6" under a department of six); a cell opening its list, indented, without opening the message; the read view at the area with "Send down…"; ticks from above springing back with "2 sent from above stay" and Send held; the site adding a department and its area and taking a team off in one send (three marks: `to`, `off`, `to`), every card on the page following; "Add and send down…" from the area, sent to one team only, that team's card listing it and the other's not; a team's board offering "Add" only; "Delete…" offered for an unsent message and not for a sent one; a message loaded for later greyed on its writer's card with its cells counted, and absent beneath; nothing written beneath listed above; blocks at 400 and 520 px with no sideways scroll, and the table back at 760. **Not seen anywhere:** a write to `ben_ltkmessagemark` on the hosted app; the tick tree inside this popup on the hosted app (it is the Documents filter's tree, and its styles are the app's own).

**Not in stage B, and why:** Past messages still lists only what was written at the card's organisation (a message that reached it joins in stage C, where sign-offs are read); the state colours are fixed greys until stage C takes them from the site palette; no message is offered on sending (stage E).

On dev `v0.106.0-73-g9d1d23d` ("App pushed successfully", 2026-12-16). **Ben, the same day: "Down only is right."**

##### Ben's test walk of piece 4, stage B, on dev

| # | Check | Result |
|---|---|---|
| 1 | "Add and send down…" and Add, held until a message is typed; the tick tree in this popup on the hosted app; a send saved to `ben_ltkmessagemark` and read back on another board; the area's columns and cells; a cell opening its list and not the message; the team's row "from Truckingyall"; the read view with "sent to 1"; a team's board offering Add only | Pass 2026-12-16 |
| **O-4b, asked by Ben in test 1** | "I think we need an easy select all option (in fact this should be default)?" | Built as asked. A FIRST send from an organisation opens with EVERYONE beneath ticked, and a row above the tree, "Everyone beneath <organisation>", ticks and unticks the lot (a dash when some are). A message already sent beneath opens on what stands. What a level above sent still stays when everyone is unticked. **Told to Ben:** Send is live as the popup opens, so "Add and send down…" then Send reaches everyone in two presses; the foot's count is what says how many |
| 2 | On `v0.106.0-75-g41ed2ce` ("App pushed successfully"): a first send opening on everyone, "Everyone beneath…" clearing and restoring the tree; an "only" row sending to the area and not its teams; the area, in between, sending on to its teams; a team sent from above springing back with "sent from above stay" and Send held; the department taking off what the area added, the popup opening on what stands; no "Delete…" once sent; the area's own message absent from the department's card | Pass 2026-12-16 |
| 3 | A message loaded for next week greyed on its writer's card with its cells counted, and absent beneath; a cell counting its branch; the list behind it, indented; the row opening the message; blocks when narrow and the table back when wide; a closed meeting read-only | Pass 2026-12-16 |
| **O-4c, from Ben's picture in test 3** | "It won't let me tick to complete any teams?" — he pressed the circle beside a team in the list behind a cell | Not a fault: sign-off is stage C. But the circle READ as a tick box, so stage C makes it one: a press on the circle signs off for that organisation, in place of the "Sign off for…" button I had planned at the row's end |

**Stage B's walk passed, three of three (2026-12-16).** Two observed items: O-4b built in the walk, O-4c carried into stage C.

#### Piece 4, stage C, as built (2026-12-16; no schema)

**Sign-off, the colours, and overdue by roster.**

| Part | As built |
|---|---|
| Signing off | A mark of kind `signed` at the organisation, under the message's current asking (`rev`), with FOR WHOM (`forWhoOf`: its owners' names, when the person signing is not one of them, in the action's own words via the list). `unsigned` takes it back; both rows stay. `signedOf` folds them |
| One tap | The card's OWN cell is a "Sign off" button until it is signed; on a board several teams share so is the cell of the TEAM ON SHIFT (`boardPlace`'s shift). "All" is a count and never the button |
| The circle (O-4c) | In the list behind a cell, the circle beside each organisation is the control: a press signs off for it; a press on a tick asks, then takes it back. The list is LIVE — drawn again from what was read back — and keeps reading a message whose last sign-off has just taken it off the card |
| In the popup | "Sign off for <organisation>" at the foot, for each sign-off the board gives in one tap that is still owed: the one primary button for a reader, a plain one beside Save where the message can be changed |
| Overdue | `messages/overdue.ts` (pure, 10 tests): the due date has passed and, for a ROSTERED team, it has been on shift (day or night) on at least one day from Starts up to yesterday — `crewStateOn` over its site pattern and place (`rosterFor`, `store/siteTree.ts siteRosters`). No roster (no pattern, no base date, a place the pattern lacks, every area, department and site) goes by the date. Never before Starts, never once signed. A rostered team past the due date and not overdue says why in the list: "Back on shift 6 Nov", "On shift today" |
| The colours | From the SITE PALETTE (`stateColours`: `good`, `issue`, `neutral` through `paintPaletteColor`), set as CSS variables on the card and on the list; tints by `color-mix`. No amber. A branch's cell takes the worst under it; the heading counts overdue messages in red; an overdue one-tap button is outlined in the issue colour |
| Leaving a card | A message past its due date leaves a card once everything THAT card shows is signed (`allSignedAt`): a team's after its own sign-off, a department's when its whole branch is |
| Past messages | Now what has LEFT the card: ended, too old, or past due with all signed — what the organisation wrote, for ever, and what was sent from above for the last year of due dates (`PAST_REACH_DAYS`: a read of marks has a size). Columns: Due, Message, Written by, Signed off ("6 of 9"), How it ended |
| Not before it starts | No "Sign off" button, and the list's circles cannot be pressed |

**Not in stage C, and why:** the note with a sign-off. It "joins the thread as that organisation's feedback" (walk item 4), so it arrives with the thread in stage D; the mark already has the field.

**Told to Ben:** the last sign-off on a message past its due date takes its row off the card at once. The list stays open, shows the tick, and can take it back; once closed, the way back is not from the card.

**Seen in the harness** (rosters, owners and sign-offs seeded; `?palette=1` for odd colours): one tap on the area's own cell and on the team on shift's; the team not on shift signed from its circle; "Signed off by Ben Pechey for Priya Deol" where the team has an owner and "Signed off by Ben Pechey" where it has none; a take-back asking and every card counting one fewer; the marks as stored (three `signed`, one `unsigned`); the popup's "Sign off for Red" as its primary button and "Sign off for Bake" beside Save; a team that worked since the message started reading "Overdue" while one that was off reads "On shift today" and has a plain button; the department's row leaving with its last sign-off while the list still read it; a message not started with no button and its circles held; the colours following the palette. **Not seen anywhere:** the team on shift worked out from a real rostered board for this card (piece 3 saw it for the Problems card, through the same function); a completed message listed in Past messages as "All signed off".

On dev `v0.106.0-78-gfb4f624` ("App pushed successfully", 2026-12-16).

##### Ben's test walk of piece 4, stage C, on dev

| # | Check | Result |
|---|---|---|
| 1 | One tap on a team's own cell and on the area's; "All" counting and never a button; the list's circle signing for another team, with who and the day; the department's cell and bar; a take-back asking, the list drawn again from what was read back, and the card counting one fewer. The first sign-offs saved on the hosted app | Pass 2026-12-16 |
| 2 | Overdue by roster on real rosters; the one-tap button following the team on shift; the popup's "Sign off for…"; the palette colour | **TO PRODUCTION, unseen on dev (Ben, 2026-12-16: "Test in prod").** Seen in the harness only |
| **O-4d, asked by Ben at test 2** | "can we make the signoff ticks the same format as action card completion ticks?" | Built. The list's tick is drawn as the action card's completion circle: empty and outlined while owed, filled with the palette's good colour and a tick once signed, outlined in the issue colour when overdue. `.app-msg-tick` carries `.ltk-action-circle`'s measurements. **Told to Ben:** the card's own cells ("Sign off", "Signed", "To do") are unchanged, and could take the same circle if he wants |
| **O-4d, settled** | I asked whether the card's single-organisation cells should take the circle too | **No (Ben, 2026-12-16: "keep it as it is, I just want the circles on the popup cards. Main interface is good.")** — he first answered yes, then corrected it before anything was built. The card's cells stay in words; the circle is the popup's. On dev `v0.106.0-81-gac9a4f9` ("App pushed successfully") |
| 3 | The popup's circles as the action card's; a press filling one with the good colour and its words on one line; the last sign-off taking the row off the area's card while the open list still reads it; a completed message in Past messages as "n of n" and "All signed off", with its "from" mark (unseen until now); the department's row standing while anything there is unsigned; a message not started and a closed meeting with nothing to press | Pass 2026-12-16 |

**Stage C's walk: two of three passed on dev, one to production (2026-12-16).** Test 2 — overdue on real rosters, the team on shift, the popup's sign-off, the palette colour — is OWED IN PRODUCTION and is recorded as unseen, not as tested. Two observed items built: O-4c (the circle signs), O-4d (drawn as the action card's circle, in the popup only).

#### Piece 4, stage D, as built (2026-12-16; no schema)

**The thread: questions, answers and feedback.**

| Part | As built |
|---|---|
| An entry | A mark of kind `question`, `feedback` or `answer`, its words in `detail.text`, written from the organisation of the board it was opened on. An answer names its question (`detail.replyTo`), one level deep. Added, never edited |
| The rules | `messages/thread.ts` (pure, 9 tests): `threadOf` (questions with their answers oldest first, feedback, newest first; an empty entry and an answer to a question that is not there are dropped), `isOpenQuestion`, `inBranch` (here, above, beneath — never a sibling), `branchOf` (plus a question one of the branch's own ANSWERED, wherever it was asked), `threadCounts` |
| In the popup | `messages/threadPanel.ts`, under the message's fields, for any message that exists (a past one too). One box and two buttons, "Ask a question" and "Add feedback", so the kind is chosen as it is written. A question reads "Open question" until answered, then "Answered"; "Answer" opens one line under it. Each entry gives who, the organisation's name and the day |
| Who sees what | Everyone the message reached sees everything (walk item 7). The thread opens on "This branch (n)" with a switch to "Everyone (n)"; the switch is drawn only when the branch hides something, so the organisation that wrote the message — everything is beneath it — has none |
| On the card | The row carries "n open questions" as a dark mark and "n feedback", counted in the card's own branch: the prompt on Ben's picture, "What feedback are we hearing?", answered from the card |
| A note with a sign-off | In the list behind a cell, a signed row offers "Add a note": one line, asked in a small popup, saved as `feedback` with `signoff: true` at the organisation it was signed for. It stands under the row and in the thread as "Feedback, with its sign-off" |
| Telling anyone | Nothing is sent. An open question shows on the cards of its branch |
| Closed meeting | The thread is read; no box, no "Answer" |

**Seen in the harness** (a thread seeded: an answered question, an open one from another department, feedback with a sign-off): the section and its two buttons held until something is typed; a question asked from a team, marked "Open question", the box cleared; the site's card then reading "1 open question" and the team's too; the site answering it and the mark going from every card; feedback added and counted ("2 feedback" at the site and the department, "1 feedback" at the area and the team, each its own branch); a team's popup opening on "This branch (3)" of "Everyone (5)"; the site's with no switch; a sign-off from the list, "Add a note", the note under the row and the department's count going to "3 feedback". **Not seen anywhere:** the thread in a closed meeting; two people writing at once.

On dev `v0.106.0-84-g309e666` ("App pushed successfully", 2026-12-16).

##### Ben's test walk of piece 4, stage D, on dev

| # | Check | Result |
|---|---|---|
| 1 | The section with its box and two buttons, held until something is typed; a question marked "Open question" with who, the team and the day; feedback above it, newest first; "1 open question" and "1 feedback" on the team's, the area's and the department's rows; an answer under the question, which turns to "Answered"; the mark leaving every row; no switch at the organisation that wrote the message. The first thread entries saved on the hosted app | Pass 2026-12-16 |
| 2 | "This branch" against "Everyone": a sibling team's feedback held back, a question shown where a level above answered it; each card counting its own branch; "Add a note" on a signed row, an empty note refused, the note under the row and in the thread as "Feedback, with its sign-off"; a closed meeting's thread with nothing to write in (unseen until now) | Pass 2026-12-16 |
| **O-4e, asked by Ben in test 2** | "how do we delete a question" | There is no way: the walk had entries "added, not edited". Who may delete one is a real fork, brought to him as a decision |
| **O-4f, said by Ben in test 2** | "the q&a option should be a selection" | Two readings, and they differ: a switch on each message for whether it takes questions at all (the concept's "Q&A can be enabled for each message", which decision 7 of the review turned down: "always available, not a switch"), or the KIND of entry picked from a selector in place of two buttons. Asked which, before building either |

**Stage D's walk passed, two of two (2026-12-16).** Two observed items, both built after it.

##### O-4e and O-4f, built (2026-12-16)

**Ben, on editing and deleting ("how do we delete a question", then "What about editing a question?"): "Its writer and the message's own organisation, build it."** Offered: its writer only; its writer and the message's own organisation (recommended); anyone on a board. I told him the walk's "added, not edited" had been my call and was too rigid.

| Part | As built |
|---|---|
| Whose an entry is | `thread.ts`: `wroteIt` (by id, or by name where an entry has none), `mayEditEntry` (its writer alone, and a question only until it has an answer), `mayDeleteEntry` (its writer, or anyone on the board of the organisation that WROTE the message — a level in between is not it). 4 tests |
| Behind ⋮ | On each entry and each answer, for whoever may use it, through the shared menu. "Edit" opens the words in place with Save and Cancel; a changed entry reads "edited" after its day (`detail.edited`). "Delete…" asks; a question's answers go with it and the question says how many |
| The store | `editEntry` (the one change made to a mark that exists: its writer's own words) and `deleteEntries` (answers first, so a question never goes leaving them behind) |
| The selection (O-4f) | I read "the q&a option should be a selection" as the KIND being picked: a select of Question or Feedback beside the box, and one Add button, in place of two buttons. The box asks "What do you want to ask?" or "What are you hearing?" to match. **Told to Ben, and not corrected:** the other reading — a switch on each message for whether it takes questions at all — would reverse decision 7, and is not built |

Seen in the harness: the selection and its two prompts; a question and feedback added through it; ⋮ offering Edit and Delete on one's own entry and nothing on another person's away from the message's home; an edit saved and marked "edited"; from the board that wrote the message, "Delete…" alone on someone else's answered question, the question "Its answer goes with it", and both rows gone from the store; the cards' counts following. Not seen: two different people (dev has one), so "nothing on another person's entry" is seen in the harness only.

On dev `v0.106.0-88-g36deca4` ("App pushed successfully", 2026-12-16).

| # | Check of O-4e and O-4f on dev | Result |
|---|---|---|
| 1 | The selection with its two prompts and one Add; Edit in place, the "edited" mark, Cancel leaving it; a question with an answer offering Delete only; a delete asking, the answer going with its question; the row's counts following. The first edits and deletes of a mark on the hosted app | Pass 2026-12-16 |

**Stage D is complete on dev (2026-12-16): its walk two of two, and O-4e and O-4f built and passed.**


#### Piece 4, stage E, as built (2026-12-16; no schema)

**Telling people, changing a message once it is signed, and the picture.** Ending a message, taking an organisation off a send and the narrow layout were built in stages A and B.

| Part | As built |
|---|---|
| Telling people | Once a send is saved, the app's ONE message panel (`openMessagePanel`, as for a priority's step and a problem assigned) is offered from `sendDialog.ts`: addressed to the owners of the organisations ONE LEVEL DOWN that the send newly reaches (`toTell`; `siteOwnersByKey`, the roster's mail addresses through `stepRecipients`), never the sender; the words written and editable — the message, from where to where, its due date, and its start day when it has not started; Teams or email; "Skip". Nobody to tell is no panel. The send is made FIRST |
| A change of words | Saving a change to the line or the details (`wordsChanged`) reads the message's marks afresh; where sign-offs stand (`signedCount`) it ASKS — "n organisations have signed off": "Keep their sign-offs" (the primary one: a typing fix is the common case) or "Ask them again", with Cancel returning to the form as typed. "Ask them again" raises the message's `rev`, so earlier sign-offs no longer count and NOTHING is deleted. A change of date, or of words nobody has signed, asks nothing |
| The record of it | A mark of kind `changed` (who, when, how many stood, whether they were asked again), shown in the thread at its own moment as a line: "Ben changed the words · 3 sign-offs asked for again · 16 Dec" (`changesOf`, `changeWords`). Never an entry, never counted as feedback |
| The picture | `messages/messageSnapshot.ts` (pure, hand-built SVG, 5 tests incl. escaping): the organisation, "n messages · n overdue · n not started", then up to six messages each with its due date and "n of m" with a bar, in the site palette's colours. Taken after every load, shown as the tile, and saved with the card's document only when its mark has changed (`saver`), so opening a card writes nothing |

**Seen in the harness:** each of four boards' pictures parsing as well-formed SVG with the right counts, and one save a board; the site's and the area's pictures drawn; a change of words on a message with three sign-offs asking, Cancel leaving the form as typed with Save live, "Ask them again" turning every cell back to owed on the site's card and the department's, and the thread's line "Ben Pechey changed the words · 3 sign-offs asked for again · 16 Dec"; a change with nothing signed asking nothing; a send from the site opening "Tell Mining, Processing" addressed to Mining's owner, with Skip, Send email and Send by Teams. **Not seen anywhere:** a message actually sent from the panel (the harness has no Teams or mail); the tile on a real board and in a closed meeting.

On dev `v0.106.0-91-g48d34dc` ("App pushed successfully", 2026-12-16).

##### Ben's test walk of piece 4, stage E, on dev

| # | Check | Result |
|---|---|---|
| 1 | A change of date saving with no question; a change of words asking, with the count; Cancel leaving the form as typed; "Keep their sign-offs" keeping the cell signed and the thread's line ("3 sign-offs kept" in his picture); "Ask them again" owing them again; a change with nothing signed asking nothing | Pass 2026-12-16 |
| **O-4g, from Ben's picture in test 1** | "the layout of the question area is wonky; also it isn't immediately visible that you need to scroll to get to the save button" | Two faults of mine. The selection, the box and Add were three different heights on one line. And the popup scrolled as ONE piece, so its foot — Save — went below the fold with nothing to say so, against the standing rule that a dialog's footer is pinned |
| **O-4g, built** | Both faults | (1) The thread's writing row: the selection, the box (now one line, and it can be pulled taller) and Add are each 44 px, on one line, tops level. (2) THE FOOTER IS PINNED, by the app's own rule (`.app-modal-pinned` with a scrolling `.app-cp-modal-body`, Ben 2026-10-12: "scroll all the way down to save"): the message's popup scrolls its BODY, and its title row and Cancel / Save stay in view. The precedent was there and I had not looked for it. **The same fault was in what this popup was copied from, so it is fixed there too:** the problem's popup, Past problems, Past messages, the list behind a cell and "Send down". Seen in the harness at a 640 px window: the box itself no longer scrolls, the body does, Save in view before and after scrolling; the three controls at top 0, height 44; the problem's popup and Past problems the same |
| 2 | On `v0.106.0-94-g51d250b` ("App pushed successfully"): the popups' bodies scrolling with the title row and Cancel / Save in view, the problem's popup and the lists too; the thread's three controls on one line at one height; the send and what followed it; the tile as the card's picture, moving with a sign-off, and a closed meeting's | Pass 2026-12-16 |

**Stage E's walk passed, two of two (2026-12-16). Piece 4 is built and test-walked in full.** Ben, the same message: **"Pass, cut the release".**

#### Pieces 2, 3 and 4 — RELEASED as v0.107.0 (2026-12-16, on Ben's word: "Pass, cut the release")

One solution-carrying release, as he chose. The tag's own build was pushed to dev BEFORE the tag was published ("App pushed successfully", bundle stamped `v0.107.0`); the Release workflow ran green and attached three assets: `LeanBoardApp_v0.107.0.zip`, `LeanBoardUtilitiesApp_v0.107.0.zip` and `LeanBoard_v0.107.0_managed.zip`. What it carried, what production must do and what went out unseen are in `docs/release-record.md`; what is left open is in `docs/backlog.md`. **The cards proposal is closed: all four pieces are released.**

## Lean principles applied

| Principle | Where |
|---|---|
| Eliminate waste | A problem grows into an initiative; it is never re-entered. A KPI is typed once and read by every board. A message is one record however far it cascades. |
| Standard work | One sign-off record, one ⚑, one metrics editor, one cascade pattern — each reused, none rebuilt. |
| Visual management | The problem list's order is the organisation's, the same on every board. A flag shows above without being asked for. The dots show where a message has not landed. |
| Error-proofing | Category is required. A gate forbids splitting an organisation's key by hand. One rule says what counts as an initiative. |
| Small increments | Four pieces, each releasable. Links before the DMS. The roster reused as it stands. |
| Pull, not push | Crews hold only what daily management needs. Priorities, initiatives and documents for crews wait until asked for. |

## Order and effort

| Order | Piece | Size | Schema | Depends on |
|---|---|---|---|---|
| 1 | The crew level, its people and its roster | 6 to 10 days | Yes | — |
| 2 | The Metrics card on a cadence board | Small | No | — |
| 3 | The problem card and the ladder | Large | Yes | 1, for crews' problems |
| 4 | The cascaded messages card | Medium to large | Yes | 1 |

**Only piece 1 has been sized against the code**, and its size was
raised by one to two days for the roster and the rostered meetings.
The others are estimates from the review and are sized properly as
each is planned.

## Release

Each piece is its own release, cut on Ben's word. Pieces 1, 3 and 4
are solution-carrying: production imports the managed solution FIRST,
then installs the app, then locks older builds. Piece 1 changes how an
organisation's address is written, so an older build must not be left
running beside it.

## Not in this proposal

| What | Why |
|---|---|
| Priorities, initiatives and documents for crews | Decision 6b. The address allows it later. |
| Filing a message's attachment into the DMS | Decision 8. |
| A message's delivery record filed as evidence | A different requirement; see piece 4. |
| An action's ⚑ following the org tree | Not asked. Noted under piece 3. |
| A metric on a meeting card linked to an initiative's or a priority's metric | Not asked. Noted under piece 2. |
| Anything new reading a roster (due dates, who is on site today) | Not asked. The roster's existing uses are kept. |
