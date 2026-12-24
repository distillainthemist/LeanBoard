# LeanBoard Issue Review — 2026-12-24

Export of 2026-12-24 01:22 UTC, 18 issues, app v0.112.0 (three reports
were filed on older builds: v0.111.0 twice, v0.110.0 and v0.105.0 once
each). Run by `docs/issue-review-prompt.md` as revised 2026-12-19: two
tracks, each issue's design decided once, every tranche built, then one
test round. Reporters are named by initials here.

Dev already holds work built after v0.112.0 and NOT released: the hub's
Actions tab (the add line, the shared row) and the personal plan, both
tested by Ben on 2026-12-23 and 24 (`docs/backlog.md`). Ben held the
release for this round ("before the release, there's a round of
issues/ideas"), so one release carries all of it. That release carries
schema already (`ben_ltkuserprefs.ben_plan`).

## Summary

18 issues from four reporters (SV 8, BO 7, EB 2, EW 1). Sixteen were
filed as Bug and two as Idea. Read against the code: four are repairs
with nothing to choose (three of them one fault), two are already
answered by work done before the round, and twelve are design gaps,
enhancements or new capabilities.

| Track | Issues |
|---|---|
| Fix | 2, 3, 9 (cluster A, the white space under the app); 5 |
| Design | 16 + 4 + 6 (cluster B, what a ticked set of actions can do); 15; 7; 8; 1; 11; 18; 12; 10; 13 |
| Close | 14 (built and tested before the round, in this release); 17 (resolved in v0.111.0) |

**Phase 1 answered (Ben, 2026-12-24): "Yes agree".** The fix track is
approved as listed: issues 2, 3 and 9 as one repair, and issue 5. No
issue was moved to another track.

**Two things I got wrong in the round of 2026-12-22, found here.**

- **The white zone (its issue 3, `6f37f0b9`).** I wrote that "the app's
  layout cannot draw it" and that its cause was not known. The app's
  layout does draw it, and has since 2026-09-16: cluster A below. The
  claim was only as good as the search behind it. I had looked at the
  shell's own boxes and at calls that scroll an element into view, and
  never listed what else is added to the page's body.
- **The overlapping "Move actions to" list (its issue 6, `041d5437`).**
  I mended the rule of the app's own type-ahead list
  (`button.app-ta-opt`) and saw it in a harness. The list in the admin
  table is the SHARED type-ahead (`.ltk-who-opt`), with the same fault
  and a rule of its own, which I did not change. The reported list was
  never mended, and the issue was answered "Resolved" in v0.112.0.
  Issue 5 below is the same report again, on v0.112.0.

## Triage

| # | Issue id | Title | By | Type | Cluster | Sev | Value | Clear? | Track |
|---|----------|-------|----|------|---------|-----|-------|--------|-------|
| 1 | f7e4adb2-99fe-f111-a2d0-7c1e528a7b5c | No way back to Rituals from an open ritual | EW | Design gap | — | 3 | M | yes | Design |
| 2 | 99ca4822-96fe-f111-a2d0-70a8a5567eb6 | White space under Protected times | SV | Defect | A | 2 | H | partly (the report's measurements were taken after a reload) | Fix |
| 3 | 350f966a-95fe-f111-a2d0-7c1e528a7790 | White space under Organisation's departments | SV | Defect | A | 2 | H | partly (as 2) | Fix |
| 4 | 8c28ec81-8dfe-f111-a2d0-7ced8da2c4f3 | Admin table: close several actions at once | SV | Enhancement | B | 4 | M | yes | Design |
| 5 | d745735f-8dfe-f111-a2d0-6045bdc4133d | Admin table: the "Move to" list overlaps itself | SV | Defect | — | 3 | M | yes | Fix |
| 6 | 2c66280b-8dfe-f111-a2d0-6045bdc4133d | Admin table: "Move 1 action to…" reads as cut off | SV | Design gap | B | 4 | L | partly (the "…" is the label's own; she reads it as cut text) | Design |
| 7 | df36501b-81fe-f111-a2d0-7ced8da2c4f3 | A copied meeting's winning conditions card keeps the old site | BO | Defect that fails the fix test | — | 2 | M | yes | Design |
| 8 | ec2348ac-72fe-f111-a2d0-6045bdc4133d | A managed record's properties cannot be edited | EB | Design gap | — | 3 | M | yes | Design |
| 9 | 073ca03d-6afe-f111-a2d0-7ced8da2c4f3 | Scrolling bug ("It happened") | BO | Defect | A | 2 | H | yes (the report's measurements prove it) | Fix |
| 10 | 0996a38e-65fe-f111-a2d0-7c1e528a7790 | Improvement templates offered by site | BO | New capability | — | 4 | M | yes | Design |
| 11 | 879e277b-65fe-f111-a2d0-6045bdc4133d | Document controllers see every ingestion task | EB | Design gap | — | 4 | L | yes | Design |
| 12 | 1ac16ffd-5ffe-f111-a2d0-70a8a5567eb6 | Bookmark a filtered view of the Improvement tab | BO | Enhancement | — | 4 | M | yes | Design |
| 13 | ce8d8858-5ffe-f111-a2d0-7ced8da2c4f3 | A site's own names for the pillars | BO | New capability | — | 4 | M | partly (which screens, and who names them) | Design |
| 14 | 4cb86008-2dfe-f111-a2d0-6045bdc4133d | Hub Actions tab: the add line fills Issue; the issue outweighs the action | BO | Defect and design gap | — | 3 | H | yes | Close: built and tested before the round |
| 15 | 087e33ff-cefd-f111-a2d0-7c1e528a7790 | Admin table: sort and filter the actions | SV | Enhancement | (same toolbar as B) | 4 | M | yes | Design |
| 16 | 9a7061e5-c1fd-f111-a2d0-6045bdc4133d | Carry an action into another year's initiative | SV | New capability; Ben's direction is in its thread | B | 3 | M | yes | Design |
| 17 | f8e37636-edfc-f111-a2d0-70a8a5567eb6 | A picklist option is limited to 24 characters | SV | Design gap | — | 4 | M | yes | Close: resolved in v0.111.0 |
| 18 | c22c2448-02f8-f111-a2d0-7c1e528a7790 | Completing a priority is hidden away | BO | Enhancement | — | 4 | M | yes | Design |

Close track, one line each:

- **14.** Ben raised the same two things in chat on 2026-12-23. Built
  that day: the add line writes the typed words to the Action and asks
  for a due date; the hub's rows are the shared action row, where the
  issue is a small heading over the action. Tested on dev by Ben
  ("Pass", 2026-12-23). It goes out in this round's release and is
  answered Resolved then.
- **17.** Resolved in v0.111.0 (32 characters, issue review 2026-12-21,
  its issue 9). Its answer was in `issue-resolutions-2026-12-21.csv`;
  the export still shows it as New, so the same answer goes into this
  round's file.

## Clusters and systemic causes

**A. A white block one window tall under the app (2, 3, 9; and
`6f37f0b9` of 2026-12-22).** The page is built to be exactly one window
tall (`#app { height: 100vh }`). Five dialog hosts are added to the
page's body and carry the toolkit's root class: `actions/quickAdd.ts`,
`priorities/priorityActions.ts`, `problems/problemActions.ts`,
`improvement/fieldInput.ts`, `health/checkDialog.ts`. The app's
stylesheet means each to take no room (`.app-quickadd-host`,
`.app-fi-dlghost`: fixed, 0 by 0). But the toolkit's base styles are
injected into the page AFTER the app's stylesheet (`ensureStylesheet`),
and `.ltk-root` there says `position: relative; width: 100%; height:
100%` with a white background. Two rules of one class each: the later
one wins. So each host is a white block as tall as the window, in the
page's flow under the app, and it stays for the sitting (the hosts are
made once and kept). The health check's host has no zero-size rule at
all and is left behind when its dialog is cancelled.

From the first "Add action" in the top bar, the first action opened
from the admin table or the Gantt, or the first picker in an
initiative's form, the page is twice the window's height. A wheel or a
key that scrolls the PAGE then moves the app up and shows the white
block. The top bar, with Report in it, goes out of sight, which is why
SV's two reports were filed after a reload, from another screen.

Evidence: BO's four reports of 2026-12-22 and 23 (9, 10, 12, 13) each
read "page: … 1732 high in 866" and an app 1897 wide in a window of
1912, a scrollbar's width less. Reproduced in the dev build: with a
host of those classes on the page it measures 1536 high in 768, the
host `position: relative` and 1009 by 768; without it, 768 in 768.
In place since 2026-09-16 (commit `a1eca7df`, the top bar's Add
action). The scroll guard of 2026-12-22 (`overscroll-behavior`) could
not help: the page itself was scrollable.

**B. What a ticked set of actions can do in the admin table (16, 4,
6).** One button today, "Move n actions to…". Three reports ask for a
second and a third thing to do with the ticked set, and say the one
button's words read as cut off. One design, one control.

## Fix track (approved as a batch, Ben, 2026-12-24: "Yes agree")

| # | Cause (file · function) | The repair | What the reporter will see | Effort | Risk | How it will be tested |
|---|--------------------------|------------|----------------------------|--------|------|-----------------------|
| 2, 3, 9 | Cluster A above: `shared/ui/baseCss.ts` `.ltk-root`, injected after `app/src/style.css`, overrides `.app-quickadd-host` and `.app-fi-dlghost`; `health/checkDialog.ts` makes a host with neither and leaves it on Cancel. | One rule that wins for every page-level dialog host, whatever is injected later. The health check's host takes the same class as the other action hosts and is removed when its dialog closes either way. A test that finds any body-level host able to take room. | No white area under any screen. The page cannot be scrolled away from the app, so the top bar stays in sight. | S | Low to medium: each of the five hosts' dialogs must still open above the popup it is opened from. Each is opened and looked at before the push. | Open Add action from the top bar and close it; open an action from the admin table; open a picker in an initiative's form; then scroll in Settings → Organisation and Site cadence, and in the template wizard. File a report: its "page" line reads one window high. |
| 5 | `shared/ui/baseCss.ts`: `.ltk-who-pop` is a column with a height limit and `.ltk-who-opt` may shrink to its 40 px minimum, so a title on two lines runs over the next option. The same fault as 2026-12-22's issue 6, in the list that was actually reported. | An option never shrinks (`flex: none`), as the app's own list and its menus already do. The list scrolls, as now. | Each initiative in "Move to which initiative?" on its own lines, none over another. The same for every people and link picker built on the shared list. | S | Low | In the admin table, tick actions and open the move list with more initiatives than fit; in an action's "Linked to" picker. |

Observed, not requested, while reading:

- The page's standing guard is a test, not a style. I am NOT proposing
  `overflow: hidden` on the page as a second guard: some layouts may
  rely on the page, and that would be a change nobody asked for.
- CLAUDE.md says of 2026-12-22's issue 3 "its cause is not known" and
  of the type-ahead "an option of its list never shrinks". Both are
  corrected in the commit that builds this.

## Design items, in order

1. **16 + 4 + 6, cluster B: what a ticked set of actions can do.**
   First, because Ben's direction for 16 is already in its thread and
   the other two hang on the same control.
2. **15, sorting and filtering the admin table.** The same toolbar,
   decided while it is in hand.
3. **7, a copied meeting's winning conditions card.** The most serious
   of the rest: a copied card cannot be pointed at its new site.
4. **8, a managed record's properties.**
5. **1, the way back to Rituals.** Ben's note is in its thread.
6. **11, ingestion tasks a controller sees.**
7. **18, completing a priority.**
8. **12, a bookmark for a filtered Improvement view.**
9. **10, templates by site.**
10. **13, a site's own pillar names.** Last: the largest, and the one
    most likely to need a question first.

## Decision log

| # | Title | Type | Track | Decision | Option chosen | Reason | Release | Status |
|---|-------|------|-------|----------|---------------|--------|---------|--------|
| 14 | Hub Actions tab | Defect and design gap | Close | Built before the round | — | Ben's own request in chat, 2026-12-23 | next | Tested |
| 17 | 24-character option | Design gap | Close | Resolved earlier | — | v0.111.0 | v0.111.0 | Released |

## Design decisions

### [16 + 4 + 6] Cluster B: what a ticked set of actions can do in the admin table

- **Root cause:** one button, "Move n actions to…" (`admin/adminTable.ts`
  `paintMove`). Its "…" means "opens a list" and reads to SV as cut
  text (6). Nothing closes a ticked set (4). An action moved to next
  year's initiative keeps its id and history but LEAVES the old year,
  which then has no record of it (16).
- **What the code check found:** Move is `applyLink` for each ticked
  action, taken as it stands at the move. "Close initiative…" already
  closes a set of actions (`closeOpenActionsOf`: done, PDCA closed,
  every part done, completion stamped), and that is the precedent for
  closing. The move list names an initiative and its organisation but
  NOT its years, so "another planning year" cannot be told apart there.
  Done actions can be ticked too. An initiative that itself runs into
  the next year already shows its actions in both years.
- **Ben's direction for 16, in its thread (2026-12-24):** "This should
  be implemented via the admin table - with instead of move, a close
  and copy function. In this scenario. The original action is closed,
  with a comment this action was moved to initiative ...." This differs
  from SV's words ("without duplicating", "retain its original ID"):
  each year keeps its own record, and the history is in two actions.
- **Options offered (the control):** 1 one button that opens a menu of
  three things to do; 2 three buttons in the toolbar; 3 reword Move
  only and answer 4 and 16 "not built".
- **Decided, the control (Ben, 2026-12-24): "Option 1"**, the
  recommendation. One button, "n actions ticked ▾", replaces "Move n
  actions to…". Its menu: "Move to another initiative…", "Close and
  copy to another initiative…", "Close". Close asks once, naming the
  count, and closes each ticked open action as "Close initiative…"
  does; done and cancelled ones are skipped. Close and copy closes each
  original with a comment in the admin's name and opens a copy under
  the chosen initiative. The list of initiatives gains each one's
  years on its second line.
- **Principle fit, added after the decision (Ben, 2026-12-24: "Can you
  ensure you are still evaluation options vs lean principles").** I had
  left the principle fit out of this item's first two messages. The
  control: one menu fits P1 (one control, no second toolbar row) and P2
  (the app's standing menu; words in full); three buttons strained P1
  and P2. The approach, close and copy: fits P3 (each year's record is
  whole and the old initiative can close clean) and P7 (it reuses the
  close and the link, no schema); it strains P1 and P5 (one piece of
  work becomes two records, and the old year would read "done" for work
  that was not finished). The last point is a choice the decision did
  not cover and is put to Ben as its own message.
- **Options offered (what the copy carries):** 1 the action as a
  person reads it, comments included (fits P6 and P3, strains P1 and
  P5); 2 a clean start with no earlier comments (fits P1, P5 and P7,
  strains P3 and P6); 3 everything, attachments too (conflicts with P1,
  P7 and P8).
- **Decided, what the copy carries (Ben, 2026-12-24): "Option 1"**, the
  recommendation. The copy holds Issue, Action, the people with each
  part as it stands, supporters, Start, Due, the PDCA state, the
  confidential mark, who raised it, and every comment with its author
  and day; then one new comment, "Continued from" with the initiative
  and year. Attachments, the reschedule history and any escalation stay
  on the original.
- **Options offered (how the closed original reads):** 1 done, with
  the comment (fits P3 and P7, strains P5: the old year counts it as
  done); 2 cancelled, with the reason (fits P5, conflicts with P3: a
  cancelled action is never shown on a board and is left out of every
  count); 3 done, with a new "Continued" mark on the shared row and
  card (fits P3 and P5, strains P7, P8 and P2).
- **Decided, how the original reads (Ben, 2026-12-24): "1. Done"**, the
  recommendation. The original closes as "Close initiative…" closes an
  action, and its comment says "Continued in" with the initiative and
  year.
- **Change:** `admin/adminTable.ts`: the button and its menu, the
  three roads, the years on the list's second line; the rules pure in
  `admin/adminModel.ts`. The copy is built on `duplicateAction`
  (`shared/schema/actions.ts`), the dialog's own Duplicate, with what
  this decision adds: the parts as they stand, the comments, the new
  link. The close is the store's (`closeOpenActionsOf`'s rule, for a
  named set). No write of the table's own, as its standing rule says.
- **Out of scope:** attachments on the copy; a link from one action to
  another; an action linked to two initiatives at once (SV's own words,
  not taken: Ben's direction).
- **Data / schema impact:** none.
- **Test cases:** tick three actions under a 2026 initiative, one of
  them done; "Close and copy to another initiative…", choose a 2027
  one: two originals read Done with the comment, two copies stand
  under the 2027 initiative with their comments and the "Continued
  from" line, the done one is untouched and the result says so. Tick
  four, "Close": a question naming the count, then all four Done. The
  button's words at 1,158 px (SV's width). Move as before.
- **Risk & rollback:** a close is undone by reopening each action; a
  copy by cancelling it. Nothing is deleted.

### [15] Admin table: sort and filter the actions

- **Underlying need:** SV is cleaning up a year. She needs the actions
  that want attention (late, open, a given person's) in sight across
  the year without opening each initiative, and the initiatives that
  have no action at all.
- **What the code check found:** the table is a tree: priority,
  initiative, then an initiative's actions, which show only when its
  row is opened. Its filters work on initiatives (`AdminFilter`: words,
  organisation, sub-pillar, "No open actions"); the search reads an
  initiative's title, organisation and people, never an action's. A
  column heading sorts priorities and initiatives, not actions, which
  stand open first and then by due date. An action's state is worded
  Open, Late, On hold, Done or Cancelled. "No open actions" exists;
  "no actions at all" does not. The hub's Actions tab, at an
  organisation, already lists open actions by person with Overdue and
  Done chips, but by where people are PLACED, not by a year's
  initiatives, and with nothing to tick.
- **Options offered:** 1 one "Actions" filter in the table's own row,
  which replaces the "No open actions" tick, opens the matching
  initiatives and shows only the matching actions; the search reads an
  action's words and people too (fits P1, P2 and P7); 2 a second, flat
  view of the year's actions with its own headings to sort by (fits P1
  and P3 for this one job, strains P7, P8 and P2); 3 nothing built:
  review by person on the hub (fits P7 and P8, strains P1 and P6).
- **Decided (Ben, 2026-12-24): "1."**, the recommendation. A drop-down
  "Actions" replaces the "No open actions" tick: All, Open, Late, On
  hold, Done, No open actions, No actions. A state keeps the
  initiatives that have such an action, opens them and lists only
  those actions; the count cell keeps the true "n open of m". The
  search also reads an action's words and people. Sorting by the People
  heading orders each initiative's actions by who holds them.
- **Stated, not asked:** SV's "In progress" and "Not started" are not
  separate states; the table keeps its own words (Open, Late, On hold,
  Done). Ben did not object.
- **Not given:** the whole year grouped by owner (option 2 only).
- **Change:** `admin/adminModel.ts` (`AdminFilter`, `filterAdminTable`,
  `sortAdminTable`, pure) and `admin/adminTable.ts` (the control, rows
  opened by a filter, "All n actions" ticking what is shown).
- **Data / schema impact:** none.
- **Test cases:** "Late": every initiative with a late action, open,
  showing only its late actions, the count cell unchanged; "No
  actions": initiatives with none; a person's name in the search with
  "Open"; the People heading; with an organisation and a sub-pillar
  chosen as well.

### [7] A copied meeting's winning conditions card keeps the old site

- **Root cause:** the card STORES the site its areas are of
  (`AdvConfig.site`, `controls/AdvancedConditions/types.ts`: "the
  board's own when the card was set up"). The builder and the running
  card both read `cfg.site` first and the board's site only when it is
  empty (`conditions/advancedSettings.ts`, `conditions/advancedCard.ts`
  line 95). "Replicate" copies a meeting's cards word for word
  (`store/boards.ts` `replicateBoard`), so the copy keeps the old site
  after the meeting's site is changed in the wizard: "Areas on this
  card" offers the old site's tree and the card reads the old site's
  rosters. Confidence High. Nothing lets a person change it.
- **What the code check found:** a copied card has no marks (the series
  is keyed by the new board). Its places are the old site's; a place
  not in the tree is already drawn "No longer in Organisation" with a ×
  each. Conditions and fields in the standard lists belong to the card,
  not to a place. A rename in Organisation is followed per site
  (`conditions/renames.ts`), by the stored site.
- **Options offered:** 1 the builder says the card's areas are another
  site's and offers one button to take the board's site (fits P5 and
  P7, strains P4); 2 the card always follows its board, the stored site
  no longer deciding, with one line to remove the areas that are not at
  the site (fits P4 and P1, strains P5: a stored card changes with no
  one choosing); 3 nothing built: delete the card and set it up again
  (conflicts with P1). Not offered: clearing the areas at the copy,
  because most copies stay at the same site and would lose their set-up.
- **Decided (Ben, 2026-12-24): "Option 1 this is for the advanced
  winning conditions cars"**, the recommendation, and his word that the
  report is about the Advanced card. When the card's site differs from
  its board's, a line at the head of "Areas and rows" names both and
  one button takes the board's site: an area with the same name there
  is kept, the rest go with their rows, the standard conditions and
  fields stay. The studio's Discard undoes it.
- **Change:** one pure rule beside the builder's others
  (`controls/AdvancedConditions/build.ts`) and the line in
  `app/src/conditions/advancedSettings.ts`. The running card is not
  changed.
- **Out of scope:** today's plain winning conditions card, which stores
  no site and has no areas to pick.
- **Data / schema impact:** none.
- **Test cases:** replicate a meeting that has the card, change the
  copy's site in the wizard, open the card's settings: the line and the
  button; pressed, the new site's tree in "Areas on this card", the
  conditions and fields as they were; Discard puts it back. A card
  whose site matches shows no line.

### [8] A managed record's properties cannot be edited

- **Underlying need:** EB, a document controller, has records filed
  under the wrong MOS area and wants to correct where they are filed.
  The record itself, the file, is not in question.
- **Root cause:** by design, not by fault. `canEditProps`
  (`docs/docsScreen.ts`) offers "Edit properties…" for working,
  revision and standard libraries only, and "Change properties…"
  (`openBulkChangeMenu`) says in words that it "works on Controlled
  standards and Working documents". A records library is in neither.
  Rename is the same (`canRenameRow`). Confidence High.
- **What the code check found:** a record "is evidence, and review and
  approval exist for standards alone" (`docs/readerPerms.ts`, issue
  review 2026-12-17, issue 12); it lands published. General users have
  Read on a records library. Edit properties on a standard is a
  bracket: check out, write, check in with a comment that is required,
  and publish when the document is in a reader-facing stage. EB's
  records read "Approved", so the same road would publish. Bulk change
  runs each document through that same road and respects a
  controller's site.
- **Options offered:** 1 a document controller may edit a record's
  properties, one at a time and in bulk, by the standards' own road
  (fits P5, P2 and P7); 2 the record's owner as well (strains P4); 3
  nothing built: a record is evidence, corrected in SharePoint by
  someone with rights there (strains P1, P6 and P5).
- **Decided (Ben, 2026-12-24): "Option 1"**, the recommendation, then
  minutes later **"Actually option 2 as well"**: controllers AND the
  record's owner. Over the recommendation; the P4 strain (more hands on
  evidence) was stated and is his to accept. For a document controller,
  "Edit properties…" appears on a record and "Change properties…" takes
  records libraries, both by the standards' own road with its required
  comment. The person named as the record's owner is offered "Edit
  properties…" too, as on a standard. The file is never touched.
- **A limit, told to Ben with the next message:** the app changes no
  SharePoint permission. By the deployment guide a general user has
  Read on a records library, so SharePoint would refuse an owner's
  check-out. The owner is therefore offered the entry only where
  SharePoint itself lets them edit that library (`permsOf(…).edit`),
  never an entry that ends in a refusal. Bulk change stays the
  controller's tool, as it is for standards.
- **Change:** `docs/docsScreen.ts` `canEditProps` and
  `openBulkChangeMenu` (and its words); `docs/bulkChange.ts` where it
  names the kinds. Through `docAdmin()`, so "View as" stays true.
- **Out of scope:** renaming a record; bulk change by an owner; any
  change to SharePoint's own permissions.
- **Data / schema impact:** none.
- **Not seen before the push:** the publish after an edit on a records
  library. Its test comes early in the walk.
- **Test cases:** EB's scenario: as a controller, a record's ⋮ offers
  "Edit properties…"; change its MOS area with a comment; the record
  still reads Approved and a reader sees the new area; its version
  history names the change. Bulk: "Change properties…" with a records
  library in view. As a plain user: no such entry.

### [1] No way back to Rituals from an open ritual

- **Underlying need:** EW, a site admin, works through several rituals
  from Settings → Rituals. From an open one the way back is Home, then
  Settings, then the Rituals tab: three presses each time.
- **What the code check found:** an INITIATIVE's board has "‹ Back" in
  the top bar, to where it was opened from (`improvement/boardOrigin.ts`,
  read by `main.ts`); every door to an initiative's board sets that
  origin. A meeting's board has many doors (My day, Cadence, a link)
  and none sets one, so a remembered origin would go stale and show a
  wrong Back. `main.ts` is the shell and stands 75 bytes under its
  ceiling. A meeting board's own header (Health check, Live board, Show
  details) is built in `screens/board.ts`, which already works out
  whether the viewer is an admin over the board's site
  (`adminOverSite`) for the Health check button: no extra read.
  `#/settings/boards` lands on the Rituals tab.
- **Ben's note in the thread (2026-12-24):** "Let's give a button to
  admin".
- **Options offered:** 1 a "‹ Rituals" button in a meeting board's own
  header, for site and super admins (fits P1, P7 and P6, strains P2 a
  little: a named way out beside the top bar's Home); 2 the same button
  for anyone who manages that ritual, its owner too (as 1, strains P8:
  only an admin asked); 3 a true "‹ Back" in the top bar when the board
  was opened from the Rituals list (fits P2, strains P7 and P4: the
  shell is at its ceiling and a remembered origin goes stale); 4
  nothing built (conflicts with P1).
- **Decided (Ben, 2026-12-24): "2. admins and the rituals owner should
  have button to take them straight to the rituals with the settings
  wizard opened for the ritual."** Option 2 for WHO, over the
  recommendation (admins only), and a destination of his own: the
  ritual's settings wizard, not the list.
- **Change:** in a meeting board's own header (`screens/board.ts`), a
  button for whoever may manage that ritual by the ONE rule the Rituals
  list uses (`ritualStanding` in `screens/ritualScope.ts` = "manage": a
  super admin, a site admin of the ritual's site, its owner). The
  board already holds the viewer's role and site and the ritual's
  owner, so no read is added. It opens the ritual's wizard
  (`#/wizard/<board>`), and it is worded "Edit meeting", the Rituals
  list's own words for the same door. Leaving the wizard, by Cancel or
  by finishing, lands on Settings → Rituals, as it does today
  (`screens/wizard.ts`).
- **Differs from the report, said to Ben:** EW asked for the LIST. She
  reaches it in two presses (Edit meeting, Cancel) where it took three.
  A button straight to the list was not asked for by Ben and is not
  built.
- **Data / schema impact:** none. No shell change.
- **Test cases:** EW's scenario: open a ritual from Settings → Rituals
  as a site admin: "Edit meeting" in its header; pressed, the wizard
  for that ritual; Cancel lands on the Rituals list. As the ritual's
  owner who is no admin: the same. As a participant: no button. On an
  initiative's board: no button.

### [11] Document controllers see every ingestion task

- **Underlying need:** EB, a controller at one site, opens "Ingestion
  tasks" and reads through tasks that other controllers made for other
  work. The button's count is theirs too, so it calls her to tasks that
  are not hers.
- **Root cause:** by design. `canSeeTask` (`docs/ingestionModel.ts`):
  "Who sees a task: its assignees, its creator, and every controller."
  `tasksForPanel` and `closedTasksForPanel` apply it for the popup and
  for the count on the button (`docs/docsScreen.ts`). Confidence High.
- **What the code check found:** the every-controller rule is what lets
  a colleague see a run that has stalled and end it, or pick up a task
  whose controller is away. The popup already folds one group away
  under a heading that opens on a press ("Closed tasks (n)"). A task
  may name a site, and a controller may have a site scope
  (`docs/siteScope.ts`), but a task with no site would fall to nobody.
- **Options offered:** 1 a controller's own tasks listed, the others
  folded under a heading that opens, and the button counting her own
  (fits P1, P3 and P2); 2 a controller sees only what she made or is
  assigned to, as anyone else does (fits P1, conflicts with P3 and P5:
  a stalled run of an absent colleague is out of sight); 3 by the
  controller's site (strains P7 and P4: a task with no site, and a
  controller with no site scope, need rules of their own); 4 nothing.
- **Decided (Ben, 2026-12-24): "Option 1"**, the recommendation. For a
  controller, "Open tasks" lists what she made or is assigned to; the
  rest sit under "Other controllers' tasks (n)", opened by a press as
  "Closed tasks" is; the button counts her own, and stays on show while
  there is anything to open.
- **Change:** `docs/ingestionModel.ts` (a pure split of a controller's
  list into her own and the others'; `canSeeTask` itself unchanged) and
  the popup in `docs/docsScreen.ts`.
- **Data / schema impact:** none.
- **Test cases:** EB's scenario: as a controller with one task of her
  own and others made by a colleague: the button reads 1; the popup
  lists hers; "Other controllers' tasks (n)" opens the rest and one of
  them opens as before. As an assignee who is no controller: unchanged.

### [18] Completing a priority is hidden away

- **Underlying need:** whoever manages a priority can find how to
  finish it when its time has come. Filed 2026-12-14, at the year's
  end, when priorities are being closed out.
- **What the code check found:** in a priority's popup
  (`priorities/lifecycle.ts`) an ACTIVE priority's header has "Add
  action", "Add initiative", then ⋮, whose entries are Complete…,
  Archive…, Move back to proposed…, Delete… and, when it is past its
  planned end, "Extend to <year>". Every OTHER state has its step in
  the header as a button: a proposal has Accept and Decline, a declined
  one "Propose again", a closed one "Reopen". Only the active state
  keeps its step in the menu. Complete… opens "Why is this closing?"
  with a reason to pick, so a stray press completes nothing. A priority
  past its planned end is flagged amber on its tile; the popup already
  has a prompt bar of this kind for "the parent was completed", with
  Complete… in it.
- **Options offered:** 1 "Complete…" as a button in the popup's
  header, out of the menu (fits P2 and P3, strains P1 a little: a third
  button for a step taken once); 2 a prompt bar in the popup when the
  priority is past its planned end, with Complete… and Extend (fits P3
  and P7; no help for a priority with no planned end); 3 both; 4
  nothing built.
- **Decided (Ben, 2026-12-24): "Option 1"**, the recommendation.
  "Complete…" is a button in the popup's header, after "Add
  initiative", for those who manage an active priority. It leaves the
  ⋮ menu, which keeps Archive…, Move back to proposed…, Delete… and
  "Extend to <year>".
- **Change:** `priorities/lifecycle.ts` (the header and the menu), the
  menu's tooltip, and the popup's help words in `docs/help/priorities.md`
  (a callout for the button; the menu's callout reworded) in the same
  commit. The phone layout of the header is looked at before the push.
- **Not built:** a prompt when a priority is past its planned end
  (option 2), offered as a second step.
- **Data / schema impact:** none.
- **Test cases:** Ben's scenario: open an active priority he manages:
  "Complete…" in the header; pressed, "Why is this closing?"; Cancel
  completes nothing; the ⋮ no longer lists it. A proposed and a closed
  priority: their headers as before. One he does not manage: no button.

### [12] Bookmark a filtered view of the Improvement tab

- **Underlying need:** come back to the same cut of the initiatives (an
  organisation, a year, a method, the Gantt) without setting the
  filters again, and hand that cut to someone else.
- **What the code check found:** the tab's view is ten things: the
  organisation in scope, and `ImprovementView` (`sessionView.ts`):
  year, PDCA stage, status, flagged only, method, team scope, process,
  the view (list, tiles, Gantt) and the search. It is remembered for
  the SITTING only. Hosted, the address bar does not follow the
  filters, so the browser's own bookmark saves nothing. Priorities has
  the answer already: "🔗 Copy link to this view" in its ⋮
  (`priorities/viewLink.ts`, `links.ts` `prioritiesViewUrl`, launch
  parameter `prview`, held for every mount by `launchHolder`).
  Documents has saved views, kept by site in its own config. Launch
  parameters are read in `links.ts`, a chunk of its own, so a new one
  costs the shell nothing. Improvement has a ⋮ menu of its own.
- **Options offered:** 1 "Copy link to this view" in Improvement's ⋮,
  as Priorities has (fits P2, P7 and P1); 2 named views saved inside
  the app for each person (fits P1, strains P7 and P8: it needs a place
  to keep them and screens to manage them, for one report); 3 the tab
  reopens as it was last left (fits P7; one view only, and nothing to
  hand to another person); 4 nothing built.
- **Decided (Ben, 2026-12-24): "Option 1"**, the recommendation. "🔗
  Copy link to this view" in Improvement's ⋮. The link carries the
  organisation and the nine parts of `ImprovementView`; opened, it
  lands on the Improvement tab in that view.
- **Change:** a pure encode and decode beside the Priorities one
  (`improvement/viewLink.ts`), a launch parameter and its holder in
  `links.ts` (`launchHolder`, read by every mount inside the grace
  window: the hub mounts a tab twice during a launch), the entry in
  `improvement/improvementTab.ts`. No shell change.
- **Data / schema impact:** none.
- **Test cases:** Ben's scenario: set an organisation, a year, a
  method and the Gantt; copy the link; close the player; open the
  link: the tab in that view. A link opened by a person who may not
  see one of the initiatives: the view, without it. A mangled link:
  the plain tab.

### [10] Improvement templates offered by site

- **Underlying need:** a site's people are offered the templates meant
  for their site, and not one built for another site's way of working.
- **What the code check found:** a template already carries ONE limit,
  its company (`InitiativeTemplate.company`, column `ben_company`,
  "blank = all"), set by a super admin in the template wizard's first
  step ("Offer this template everywhere, or to one company only").
  Templates are offered in two places, each with its own copy of the
  rule: a new initiative (`improvement/improvementTab.ts`, line 880)
  and a problem made an initiative (`problems/makeInitiative.ts`, line
  90). An initiative keeps a snapshot of its template, so a limit
  changes nothing for initiatives that exist. A site can be RENAMED by
  a super admin (`screens/settingsOrg.ts` `renameSite`, which already
  carries the name to the site's row, its boards and its process
  root): a list of site names on a template must be carried too.
  Nowhere to keep a list of sites on a template today: a column.
- **Options offered:** 1 a "Sites" limit on the template, under
  Company in the wizard, set by super admins (fits P2, P4 and P7; one
  column); 2 each site ticks the templates it offers, in the site's own
  settings (fits P6, strains P2: the same kind of limit kept in two
  places, company on the template and site on the site); 3 nothing
  built, sites told which template to use (fits P7 and P8, strains P4).
- **Decided (Ben, 2026-12-24): "Option 1"**, the recommendation. Under
  Company in the wizard's first step: "All sites", or a tick list of
  that company's sites, set by super admins. A template is offered only
  where the initiative's site is ticked.
- **Stated, not asked:** where an initiative is created with no site in
  scope, the person's own site decides, as their own company does
  today. Ben did not object.
- **Change:** `InitiativeTemplate.sites` and its column; ONE pure rule
  for "is this template offered here" in `improvement/templateModel.ts`,
  used by `improvement/improvementTab.ts` and
  `problems/makeInitiative.ts` in place of their two copies; the field
  in `improvement/templateWizard.ts`; `screens/settingsOrg.ts`
  `renameSite` carries a renamed site into the templates that name it.
- **Data / schema impact:** one new column on
  `ben_ltkinitiativetemplate` (the sites, blank = all), through
  `data/schema.mjs` and the deploy tool. Ben signs in for the deploy.
  The release was schema-carrying already. `docs/architecture.md` in
  the same commit.
- **Test cases:** limit a template to one site; "＋ Initiative" at that
  site offers it and at another does not; a problem made an initiative
  follows the same rule; an initiative already made from it is
  unchanged; rename the site (dev) and the template still shows there.

### [13] A site's own names for the pillars

- **Underlying need:** a site's wall reads in the site's own words, so
  its people recognise their strategy, while the company still counts
  pillar against pillar. Ben: "they don't need different pillars but
  just a different label for visualisation, e.g. Yarwun".
- **What the code check found:** a pillar is a row of `ben_ltkpillar`
  that belongs to a COMPANY (`Pillar.company`), at two levels: pillars
  (the chips above the matrix) and sub-pillars (the matrix's columns).
  A pillar has years it is in force and may be followed by a successor
  row with a new id (`succeedsIds`), so a name kept against a pillar's
  id must be carried when it is succeeded. NO single function names a
  pillar: its `name` is read directly in about thirty places across
  twenty-five files (the matrix, its chips, a tile's and a popup's
  "Pillar › Sub-pillar", the poster, the executive summary, the admin
  table, filters, the year-change panel, Improvement's rows). The
  app's precedent for a site's own name is the process model
  (`processLabel(node, site)`, one display rule). There is no place to
  keep a site's label today; on the pillar's row it is one column.
- **Options offered:** 1 a site's label for each pillar and sub-pillar,
  shown everywhere that site is the organisation in view, by ONE
  display rule, built in this round (fits P6 and P2, strains P7 and P8:
  the largest change of the round, behind which a severity 2 fix would
  wait); 2 the same, as a planned piece of its own after this release
  (fits P6, P2, P7 and P8; Yarwun waits one release); 3 the site's
  labels on the matrix and its poster only (fits P7, strains P2 and P3:
  two names for one pillar on the same site's screens); 4 declined.
- **Decision (Ben, 2026-12-24): "Option 1".** Built whole, in this
  round, OVER the recommendation of option 2 (a piece of its own after
  this release, so that the white-space fix did not wait behind the
  round's largest change). His answer is final; the round is now twelve
  builds and the release carries two schema changes beside `ben_plan`.
- **What the code check added (2026-12-24, before the follow-on
  choices):** pillars are edited by SUPER ADMINS only
  (`canEditPillars`), in Settings → Priorities, whose page is empty for
  anyone else (`renderPrioritiesSettings`: every section sits under
  `isSuper`). The vision statement is the precedent for a site's own
  words: edited where it is read (the band's ⋮ on the Priorities tab),
  by a super admin or the site's own admin. The process model's
  `processLabel(node, site)` is the precedent for ONE display rule.
- **Follow-on choices, each its own message:** (a) who names a site's
  labels; (b) whether pillars and sub-pillars both take one.
- **Follow-on (a), decided (Ben, 2026-12-24): "Option 1".** The site's
  own admin names its pillars, and a super admin for any site. Edited
  where it is read: "Site names for pillars…" in the ⋮ of the
  Priorities tab when a site is in view (the vision statement's rule),
  one box a pillar with the company's name beside it; an empty box
  means the company's name. The company's name stays on hover wherever
  a site's label shows. Options weighed: 1 as decided (fits P6 and P1,
  strains P2: a site could word a pillar away from its meaning); 2
  super admins only, in Settings → Priorities (fits P2, strains P6 and
  P1). Recommended and taken: 1, P6 deciding.
- **Follow-on (b), decided (Ben, 2026-12-24): "Option 1".** Both
  levels take a site's name: any chip and any column, each the
  company's name until the site gives its own. Options weighed: 1 both
  (fits P2 and P6); 2 sub-pillars only and 3 pillars only (each strains
  P2 and P3: "Pillar › Sub-pillar" would mix two vocabularies on one
  line, and neither saves anything in the build). Recommended and
  taken: 1, P2 deciding.
- **Change:** ONE display rule, `pillarLabel(pillar, site)`, pure, in
  `priorities/model.ts`, and every direct read of a pillar's `name` for
  DISPLAY goes through it (the editor of the company's pillars, the
  year-change panel's own lists and anything that compares or sorts by
  the company's name keep `name`). The site is the site of the
  organisation in view; at company level, and for a site with no name
  of its own, the company's name shows. The company's name is the
  hover text wherever a site's label shows. A source-scan test keeps
  direct display reads from coming back.
- **Schema:** one column on `ben_ltkpillar`, `ben_sitenamesjson`
  (site → label, JSON). Written one column at a time from the row AS
  IT STANDS, so a site admin's save never carries a stale copy of the
  company's fields. A successor row made at a year change carries it.
- **Test cases:** a site admin words a column and a chip for their
  site; the matrix, a tile's popup, the poster, the executive summary,
  the admin table and Improvement's rows show the site's words at that
  site and the company's at another site and at company level; an
  emptied box returns the company's name; a plain user has no menu
  row; after a year change the successor keeps the site's words.

(to be written as each is decided)

## Tranches and order

Sent to Ben as one message, 2026-12-24. Every tranche is built and
committed with its checks green before anything is tested; then one
push to dev and one test walk.

| # | Tranche | Issues | Schema | Why here |
|---|---------|--------|--------|----------|
| 0 | The two new columns, deployed to dev | 10, 13 | `ben_ltkinitiativetemplate.ben_sitesjson`, `ben_ltkpillar.ben_sitenamesjson` | Ben signs in once, at the start, so no later tranche waits on it |
| 1 | The fix track | 2, 3, 9, 5 | none | The severity 2 fault first; small and separate |
| 2 | The admin table | 16, 4, 6, 15 | none | One toolbar, one file set |
| 3 | The Advanced winning conditions card | 7 | none | Its own control |
| 4 | Documents | 8, 11 | none | One screen; issue 8 is the test to run first on dev |
| 5 | Small doors | 1, 18, 12 | none | Three buttons and a link, no shared files |
| 6 | Templates by site | 10 | uses tranche 0 | |
| 7 | A site's own pillar names | 13 | uses tranche 0 | Last: the largest, touching about twenty-five files |

Close track, nothing built: 14 (built and tested 2026-12-23, goes out
with this release), 17 (Resolved in v0.111.0; the same answer is given
again).

The release is SCHEMA-CARRYING: `ben_ltkuserprefs.ben_plan` (the
personal plan) and the two columns above. Production imports the
managed solution first, then installs the app.

## Build, by tranche

### Tranche 1: the fix track (issues 2, 3, 9 and 5)

- `app/src/style.css`: the two zero-size rules are written with two
  classes (`.app-dlghost.app-quickadd-host`, `.app-dlghost.app-fi-dlghost`),
  so the base stylesheet's one-class `.ltk-root` cannot win whatever is
  injected later. `health/checkDialog.ts`: the action dialog raised from
  a finding has ONE host, made once and kept, wearing the same class as
  the other action hosts (`app-hc-actionhost`, stacked as a problem's).
- **A difference from the approved words, same outcome:** the approved
  repair said the health check's host "is removed when its dialog closes
  either way". The action dialog tells its opener nothing on Cancel, so
  the host is made ONCE and kept instead, as the other four are; at zero
  size a kept host takes no room. No new callback was added to the
  shared dialog for it.
- `shared/ui/baseCss.ts`: `.ltk-who-opt { flex: none }` (issue 5).
- `app/src/__tests__/pageHosts.test.ts` (4 tests): every dialog host
  that wears `.ltk-root` wears a zero-size class; each rule has two
  classes and no one-class copy is left; the base rule is still one
  class; a shared option never shrinks.
- CLAUDE.md: the two statements that were wrong are corrected (the
  white zone's cause; which type-ahead list was mended).
- UAT-ISS-013 added.
- **Seen before the push (demo mode, 2026-12-24):** with the base
  stylesheet on the page, each of the five hosts' class sets measures
  0 by 0, position fixed, its z-index as before (60, 9200, 10200,
  10200, 10050), and the page is 768 high in 768. A real action dialog
  opened through a host of the quick-add classes: white, centred, over
  its scrim; cancelled by a real press. **Not seen:** each host's dialog
  over the popup it is opened from, hosted (the demo's top bar opens no
  dialog); the shared list with more initiatives than fit. Both go to
  the test walk.

### Tranche 2: the admin table (issues 16, 4, 6 and 15)

- `admin/adminModel.ts` (pure): `AdminFilter.actions` replaces
  `noOpenActions` (`ACTIONS_FILTERS`, `actionInState`); a row carries
  `shown`, the actions a filter left to list, and its count is still
  read from all of them; typed words find an action by what it is and
  who holds it; under the People heading an initiative's actions stand
  by who. For a ticked set: `tickedWords`, `closable`, `closeSetWords`,
  `closedWords`, `initiativeSub`, `continuedCopy`, `continuedInComment`.
- `store/actions.ts`: `closeActionsById`, over the one closing rule it
  now shares with `closeOpenActionsOf` (`closeAsDone`).
- `admin/adminTable.ts`: the Actions box; rows a filter opened (shut
  again by hand); "All n actions shown, of m"; the one button and its
  menu; the three roads. What a close did is said on a line of its own
  under the head.
- **Settled while building, within the decisions:**
  - Open, in the filter, is every action not yet done: a late one and
    one on hold included, as the count cell counts them.
  - What can be closed or copied is what READS Open in the table. An
    action finished and waiting for its endorser reads Done there and
    is left, though "Close initiative…" closes such a one.
  - Typed words that find actions list only those actions, and say of
    how many. A person's name then shows that person's actions.
  - The copy is written BEFORE the original is closed.
  - The second line of an initiative in the list is its organisation
    and its start year. An active initiative has no end year to show.
  - The copy's comments get ids of their own, and "who was told" stays
    on the original.
- **Found by looking:** the result of a close, said in the head, pushed
  the search box onto a second row. It has its own line under the head.
- Tests: `adminModel.test.ts`, 44 (23 new). UAT-PRI-068, 070 and 071
  reworded; UAT-PRI-074 and 075 added.
- **Seen before the push (harness, real presses, 2026-12-24):** "Late"
  keeps the one initiative, open, listing its one late action, the
  count still "3 open of 4"; a tick follows under both priorities the
  initiative stands under; the button reads "1 action ticked ▾" and its
  menu has the three rows; the list shows "Weipa · 2026" under each
  initiative and greys the one the action is in; close and copy: the
  original reads Done with "Closed here. Continued in “Crew huddle
  refresh” (2026).", the copy stands under the other initiative with
  the earlier comment and "Continued from “Haul cycle time” (2026).";
  "dana" lists Dana's two actions of four; "Close" asks "Close these 2
  actions?" and afterwards "2 actions closed." stands under the head.
  **Not seen:** a 2027 initiative (the seed has one year); Move after
  the change (its code path is the old one, behind the new menu);
  SV's width of 1,158 px; the hosted store.

### Tranche 3: the Advanced winning conditions card (issue 7)

- `controls/AdvancedConditions/build.ts` (pure): `siteDiffers`,
  `takeSite`. `app/src/conditions/advancedSettings.ts`: the builder
  reads its board's site, says when the card's is another, and offers
  "Use <site>"; the tree's load is one function (`loadTree`), used for
  the first read and for the button. The running card is not changed.
- **Settled while building, within the decision:** in an area that is
  kept, a ROSTER's row is removed and chosen again. A roster is its own
  site's, and an older roster's id is its position in the site's list,
  so the old site's could be taken for a different roster of the new
  one. A team's row stays where the new site has a team of that name
  there; the plain row and rows made by hand stay; an area left with no
  row gets its plain row. Headings made by hand are not touched. The
  button's hover says all of this.
- Tests: `advConditions.test.ts`, 91 (7 new; the builder's load test
  reworded for `loadTree`). UAT-RIT-059 added.
- **Seen before the push (the real card studio in the harness, real
  presses):** the line "These areas are from Andoom. This board is at
  Weipa." with "Use Weipa"; pressed, the line goes, Bake stays with its
  team row and its row made by hand, Weipa's other team is offered,
  Crushing is gone, "Safe to start" stays, the preview follows, and the
  studio shows the change as unsaved. **Not seen:** a real replicated
  meeting; a roster row (the harness sites have no rosters; the rule is
  covered by the tests); the hosted store.

### Tranche 4: Documents (issues 8 and 11)

- Issue 8. `docs/readerPerms.ts`: `mayEditRecordProps` (a controller;
  the owner only where SharePoint lets them edit the library).
  `docs/docsScreen.ts`: `canEditProps` takes a record by that rule,
  through `lifecycleGatesFor` and `permsOf`, so "View as" stays true;
  an edit on a record publishes whatever its status reads
  (`landsPublished`); "Change properties…" takes records libraries and
  says so. `docs/bulkChangeModel.ts`: a record's change is published.
  Renaming a record is not offered, as decided.
- Issue 11. `docs/ingestionModel.ts`: `isOwnTask`, `splitOwnTasks`;
  `canSeeTask` unchanged. `docs/docsScreen.ts`: the button counts and
  lights for the viewer's own open tasks; the popup lists them, then
  "Other controllers' tasks (n)" under a heading that opens, each row
  ending "made by <name>", then "Closed tasks (n)" as before. The two
  folds are one helper.
- **Settled while building, within the decisions:** a record's edit
  publishes even when its status column reads nothing, because a record
  lands published and an edit left pending would hide it from readers.
- Tests: `readerPerms.test.ts` (4 new), `bulkChange.test.ts` (1 new),
  `ingestionModel.test.ts` (4 new). UAT-DOC-098 reworded; UAT-DOC-155
  and 156 added.
- **NOT seen before the push, any of it:** Documents has no harness
  that reaches SharePoint or its tasks popup. The rules are covered by
  tests; the popup, the menu entry on a record, the check-out, write,
  check-in and publish on a records library, and bulk change there are
  the first tests of the walk.

### Tranche 5: three doors (issues 1, 18 and 12)

- Issue 1. `screens/board.ts`: "Edit meeting" in a meeting board's
  header, left of the health check, for whoever `ritualStanding` says
  may manage the ritual; it opens `#/wizard/<board>`. Asked with the
  viewer's row and the meeting's owner the health check's block already
  reads. Not shown on a phone.
- Issue 18. `priorities/lifecycle.ts`: "Complete…" in the popup's
  header after "Add initiative" (`completeInHead`), outline, asked
  about unsaved Details first; it leaves the ⋮, whose hover now reads
  "Archive · Delete". Help: a callout for the button, the menu's
  reworded.
- Issue 12. `improvement/viewLink.ts` (pure), `links.ts` (`impview`,
  its holder, its URL, its route), `improvement/improvementTab.ts`
  (the tab reads the link into the session's memory before it reads
  that; "🔗 Copy link to this view" first in its ⋮).
- **Settled while building, within the decisions:**
  - On a PHONE "Complete…" stays in the ⋮ menu. The header there was
    already three rows of buttons beside the title, and a fourth row
    squeezed the title further (looked at, as the decision said to).
  - While a cascade waits for an answer in the popup, the header is
    the answer's (Decline, Hold, Customise, Accept) and "Complete…"
    stays in the ⋮.
  - A link's method that the site no longer offers, and a process not
    in the tree, are dropped for the person who opens it: either would
    filter everything away with no pill lit to say why.
- Tests: `improvementViewLink.test.ts` (10). UAT-RIT-060, UAT-PRI-076
  and UAT-IMP-045 added; two older steps that said "From ⋮ choose
  Complete…" reworded.
- **Seen before the push (harness, real presses):** a priority's
  header reads Add action, Add initiative, Complete…, ⋮, ?, ✕;
  "Complete…" opens "Complete priority · Why is this closing?" and
  Cancel closes it; the ⋮ holds Archive…, Move back to proposed… and
  Delete…; at a phone's width the header is as before. Improvement's ⋮
  opens with "🔗 Copy link to this view" first; pressed, the row reads
  "✓ Link copied" and the link is the player's, carrying
  `{"o":"PacOps|Weipa||","v":"gantt"}`. **Not seen:** "Edit meeting"
  (no harness opens a meeting's board with a signed-in person's row);
  a link OPENED (the launch is the host's: demo mode reads no launch
  parameter). Both are hosted tests in the walk.

### Tranche 6: templates by site (issue 10)

- `improvement/templateModel.ts` (pure): `InitiativeTemplate.sites`;
  `parseTemplateSites`, `serializeTemplateSites`; `templateOffered`,
  the ONE rule, in place of the two copies in
  `improvement/improvementTab.ts` and `problems/makeInitiative.ts`;
  `templateSitesAfterRename`, `sitesOnOffer`, `sitesKept`,
  `templateSitesWords`.
- `improvement/templateWizard.ts`: "Sites" on the first step, under
  Company: a tick for each live site of the template's company (a
  change of company drops another company's ticks); Review and the
  templates list name the sites.
- `store/templates.ts`: the column read and written;
  `renameSiteInTemplates`, called by Organisation's rename of a site,
  writes the one column from the row as it stands.
- **Schema:** `ben_ltkinitiativetemplate.ben_sitesjson`, in
  `data/schema.mjs` since the build-order message. NOT YET ON DEV: the
  sign-in code given with that message lapsed unused. Until the data
  source is regenerated the store names the column itself
  (`TemplateRow`); that alias goes in the commit that brings the
  generated model.
- Tests: `templateModel.test.ts`, 21 (8 new). UAT-IMP-046 added.
  `docs/architecture.md` in the same commit.
- **Seen before the push (harness, a real press):** the wizard's first
  step shows "Sites" with a tick for BBA, BSL and Weipa and its line of
  words; Weipa ticked. **Not seen:** a template saved with its sites
  and offered or withheld (the harness store has no such column until
  the deploy); the rename. Both are in the walk.

### Tranche 7: a site's own names for the pillars (issue 13)

- `priorities/model.ts` (pure): `Pillar.siteNames`; `pillarLabel`,
  THE display rule; `pillarHover`; `parseSiteNames`,
  `serializeSiteNames`, `withSiteName`, `siteNamesAfterRename`;
  `ownSiteName`, `siteNameChanges`; `canNameSitePillars`.
- **Every reader was found by the type checker, not by a search:** the
  field was renamed in its interface for one run, which listed 81
  reads in 11 files. Thirty of them draw a name for a person and now
  ask the rule: `priorities/prioritiesScreen.ts` (the matrix, its
  chips and filters, the phone layout, the health chip and its stored
  label, the stored picture, the poster, the summary's rows),
  `priorities/dialogs.ts` (the form's sub-pillar box, the defaults
  line, the detail rows), `priorities/lifecycle.ts` (the popup's chip,
  the pull list, the re-link words), `priorities/walk.ts` (the
  executive summary), `admin/adminTable.ts`. The rest are the
  company's own editors, sorts and the store.
- `priorities/siteNames.ts` (new, loaded on the press): "Site names
  for pillars…" in the Priorities ⋮ under Admin, for
  `canNameSitePillars`. The company's name beside each box, in two
  columns the width of the popup.
- `store/priorities.ts`: `saveSitePillarNames`, one column a row from
  the row as it stands; `savePillar` writes the column on a NEW row
  only; `renameSiteInPillarNames`, called by Organisation's rename.
  `priorities/yearChange.ts`: a row the change makes takes the names
  of the first row it follows.
- **Settled while building, within the decisions:**
  - The admin table words a sub-pillar by each PRIORITY'S OWN site,
    not the site in view: a super admin's table holds several sites'
    rows.
  - A card's stored pillar (the Priorities card's setting, the card
    studio's list) stays the company's name: it is a setting matched
    by that name.
  - A box emptied, or the company's own name typed into it, returns
    the company's name; a copy of it would go stale at a rename.
  - A health check on a sub-pillar is labelled with the site's name
    for it, since the check is the site's.
  - The company's name is on hover on the matrix's headers and the
    popup's chip. A picture, a PDF and a drop-down's options cannot
    carry a hover.
  - No "?" on the dialog: the menu's and the sub-pillar's callouts
    are reworded.
- **Schema:** `ben_ltkpillar.ben_sitenamesjson`, in `data/schema.mjs`
  since the build-order message; NOT YET ON DEV. The store names the
  column itself (`PillarRow`) until the generated model follows.
- Tests: `sitePillarNames.test.ts`, 24. UAT-PRI-077 added.
  `docs/architecture.md` in the same commit. The shell is unchanged at
  27,598 bytes with the new chunk.
- **Seen before the push (harness, real presses and typing):** the menu
  entry under Admin at Weipa; the dialog with the company's names and
  empty boxes; "Our People" and "Zero Harm" typed and saved; the
  matrix's header and column read them, with the company's name on
  hover; the popup's chip reads "Our People › Zero Harm" with the
  company's names on hover; Details lists the site's names; at the
  company's level every name is the company's and the menu entry is
  gone. **Not seen:** the executive summary, the PDF, the stored
  picture and the admin table with a site's name (the same rule,
  covered by the scan test); a site admin's own sign-in; the year
  change; the hosted store.

### Tranche 0, last: the two columns on dev (2026-12-24, 17:50)

- The first sign-in code lapsed unused; Ben completed the second.
  `data/deploy-schema.mjs` created `ben_ltkpillar.ben_sitenamesjson`
  and `ben_ltkinitiativetemplate.ben_sitesjson` and ended "schema
  deploy complete". `pac code add-data-source` regenerated both data
  sources; the two store aliases that named the columns meanwhile
  (`TemplateRow`, `PillarRow`) are removed. The regeneration also
  typed the pillar model's `statecode`, the tool's own change.

### After test 4: a meeting's ⋮ moves to its board's toolbar (Ben, 2026-12-24)

- `screens/board.ts`: a meeting's board has one ⋮, a button at the
  right end of the toolbar, in the slot an initiative's board uses for
  its own. Its menu (the app's shared one): "Edit meeting" for whoever
  may manage the ritual, "＋ Ad-hoc meeting", "🔗 Copy link to this
  meeting". The "Edit meeting" button of the first build is gone.
- `controls/MeetingScheduler/editor.ts`: `setHostMenu`, `canAddAdhoc`,
  `startAdhoc`; with a host menu its title row draws no ⋮.
- **A reversal, said to Ben:** the link was built to follow the
  selected occurrence ("the pane menu's copy-link follows the
  selection"). It is now always the ritual's, which opens at the
  latest occurrence. A link to ONE past occurrence can no longer be
  copied from the board; the app's own messages about a meeting still
  carry theirs.
- Choosing "＋ Ad-hoc meeting" with the pane hidden shows the pane
  first, since its form is there.
- Tests: `improvementViewLink.test.ts` (13). UAT-RIT-060 rewritten.
- **Seen (the board's own screen in the harness, real presses):** the
  ⋮ at the toolbar's right end, no ⋮ beside "Details & schedule"; the
  menu's three rows; the ad-hoc form opening in the pane; the copied
  link naming the ritual and "latest". **Not seen:** hosted; a
  participant; a phone.

## The round on dev, and its one test walk

On dev 2026-12-24 17:53: the push log reads "push-gate: OK — dist is
v0.112.0-66-g248bed43, tree clean" and "App pushed successfully". 223
test files, 2,895 tests; chunk report OK, the shell 27,598 bytes of
27,669.

The order puts first what could NOT be seen before the push.

| # | Test | Issue | Result |
|---|------|-------|--------|
| 1 | The app is one window high; each dialog opens over its screen | 2, 3, 9 | **Passed** (Ben, 2026-12-24: "Pass", with the PDF of the report he filed). The report, on build v0.112.0-66-g248bed43 at Settings, reads "page: scrolled 0,0 · 995 high in 995 (window 995)" and "inView: 100%"; the four reports of the round read "1732 high in 866". Which of the six steps he ran is not stated one by one. SV's machine, where reports 2 and 3 came from, is not tested: the cause there was "very likely, not proven" |
| 2 | A record's properties: a controller edits one, then several | 8 | **NOT tested on dev** (Ben, 2026-12-24: "Test in prod"). Nothing of it has been seen by anyone: not the menu entry on a record, the check-out, write, check-in and publish on a records library, bulk change there, nor the owner's road. It goes to production unseen and is to be tested there FIRST, on one record, before bulk change is used |
| 3 | A controller's own ingestion tasks first | 11 | **NOT tested on dev** (Ben, 2026-12-24: "Test in prod"). The popup was rebuilt and has been seen by nobody: its rules are covered by tests, the popup itself is not. In production: the button's count, the popup's three groups, and a task opened from each |
| 4 | "Edit meeting" on a meeting's board | 1 | First run **passed** (Ben, 2026-12-24: "Pass next"; as a super admin on dev). Then **changed at his word**, with a picture: "can we move the overall kebab up as a button, and have edit meeting within that. And the copy link to the meeting should link to the overall meeting board, not the selected instance". Built the same day (above) and on dev as v0.112.0-72-g8365bb03 ("App pushed successfully"). Second run **passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). NOT tested: a participant, an owner who is no admin, a phone. He did not answer whether a link to one occurrence should come back; it is not built |
| 5 | A link to a view of the Improvement tab, opened | 12 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). NOT tested: a second person opening the link, and a mangled link |
| 6 | Admin table: the Actions filter and the search | 15 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). He was told that "In progress" and "Not started" are not offered, and did not object |
| 7 | Admin table: a ticked set closed, and closed and copied; the list of initiatives | 16, 4, 6, 5 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). Not stated: whether the list held enough initiatives to scroll, with a name on two lines (issue 5's own case), and whether a copy was made into another YEAR's initiative (issue 16's own case). SV's width of 1,158 px not tested |
| 8 | A winning conditions card takes its board's site | 7 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). Not stated: whether a kept area had a roster's row to lose. He was told a roster's row is removed and ticked again, and did not object |
| 9 | "Complete…" in a priority's header | 18 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). He was told it stays in the ⋮ on a phone and while a cascade waits for an answer, and did not object. A phone, and a priority he does not manage, not tested |
| 10 | A template offered at some sites | 10 | **Passed** (Ben, 2026-12-24: "Pass next"; steps not stated one by one). NOT tested: a site renamed in Organisation carrying its new name into a template (left out of the steps, said to him), and a person with no site in scope |
| 11 | A site's own names for the pillars | 13 | **Passed** (Ben, 2026-12-24: "Pass 11"; steps not stated one by one). Not stated: whether the executive summary, the PDF and the admin table were read with a site's name (the three I had not seen). NOT tested: a site admin's own sign-in, an ordinary user, and the carry at a year change |

**The walk is closed, 2026-12-24.** Eleven tests: nine passed (test 4
on its second run, after a change Ben asked for at the test), and two
were NOT run on dev and go to production unseen at his word: test 2 (a
record's properties, issue 8) and test 3 (a controller's own ingestion
tasks, issue 11). Both are Documents, which has no harness: nobody has
seen either work. No release until Ben says to cut it.

**After the walk, the same evening.** Ben handed over a brief for one
Power BI sign-in for a board. It is not one of the round's eighteen:
its review, his decision ("Option 3"), what was built and what was not
seen are in `docs/backlog.md`. He answered its test "Test in prod, cut
the release", so it too goes out unseen.

## Non-software actions

| # | Action | Owner | Due |
|---|--------|-------|-----|
| 8 | In production, edit ONE record's properties and read its row and history, before bulk change is used | Ben | Before the row is imported |
| 11 | In production, open Ingestion tasks as a controller: the count, the three groups, a task from each | Ben | Before the row is imported |
| all | Import the managed solution first, install the app, then "Lock every older build" | Ben | At the production install |
| all | Import `issue-resolutions-2026-12-24.csv`, holding rows 8 and 11 until their checks pass | Ben | After the production checks |

## Deferred and declined

| # | Reason | Revisit trigger |
|---|--------|-----------------|
| 15, in part | "In progress" and "Not started" are not states of an action; a flat list of the year by owner was option 2, not taken | SV asks again with the table in use |
| 1, in part | A button straight to the Rituals LIST was her request; Ben chose the meeting's wizard | A report that two presses is too many |
| 8, in part | Renaming a record, and bulk change by a record's owner, were out of scope | A request for either |

Nothing in the round was declined outright or deferred whole.

## Close-out (2026-12-24)

Released as **v0.113.0** at Ben's word ("Test in prod, cut the
release"), with the hub's Actions tab and the personal plan (held for
this round's release) and the Power BI reload (decided and built after
the walk). SOLUTION-CARRYING: `ben_plan`, `ben_sitesjson`,
`ben_sitenamesjson`. Utilities unchanged. Dev held the tag's own build
("push-gate: OK — dist is v0.113.0, tree clean", "App pushed
successfully") before the tag was pushed. Release run 51557662181
green, its check that the managed solution carries the tag's app
passed; three assets (`LeanBoardApp_v0.113.0.zip`,
`LeanBoardUtilitiesApp_v0.113.0.zip`, `LeanBoard_v0.113.0_managed.zip`).
The answers for the reporters: `issue-resolutions-2026-12-24.csv`, 18
rows.

| # | Final status | Release | Tested (Y/N, how) | Deviation from decision |
|---|--------------|---------|-------------------|-------------------------|
| 1 | Resolved | v0.113.0 | Y: test 4, second run. N: a participant, an owner who is no admin, a phone | The button became an entry of the meeting's ⋮, which moved to the toolbar; the meeting's link is the ritual's own (both Ben's, at the test) |
| 2 | Resolved | v0.113.0 | Y: test 1 on dev, the report's page line 995 in 995. N: her own machine | The health check's host is made once and kept, not removed on close |
| 3 | Resolved | v0.113.0 | As issue 2 | As issue 2 |
| 4 | Resolved | v0.113.0 | Y: test 7 | An action waiting for its endorser reads Done and is left |
| 5 | Resolved | v0.113.0 | Y: test 7. Not stated: a list long enough to scroll with a two-line name | None |
| 6 | Resolved | v0.113.0 | Y: test 7. N: her width of 1,158 px | None |
| 7 | Resolved | v0.113.0 | Y: test 8. Not stated: a kept area with a roster's row | A roster's row is removed even in a kept area |
| 8 | **Resolved, NOT TESTED** | v0.113.0 | **N.** To production unseen at Ben's word | A record's edit publishes whatever its status reads |
| 9 | Resolved | v0.113.0 | Y: test 1 | As issue 2 |
| 10 | Resolved | v0.113.0 | Y: test 10. N: a site rename, no site in scope | None |
| 11 | **Resolved, NOT TESTED** | v0.113.0 | **N.** To production unseen at Ben's word | None |
| 12 | Resolved | v0.113.0 | Y: test 5. N: a second person, a mangled link | A method or process the opener does not have is dropped |
| 13 | Resolved | v0.113.0 | Y: test 11. Not stated: the summary, PDF and admin table. N: a site admin's sign-in, a year change | The admin table words a sub-pillar by each priority's own site; a card's stored pillar keeps the company's name |
| 14 | Resolved | v0.113.0 | Y: on dev 2026-12-23 and 24, before the round | None (closed in triage as built) |
| 15 | Partially resolved | v0.113.0 | Y: test 6 | None. Two state words and a flat view by owner not given |
| 16 | Resolved | v0.113.0 | Y: test 7. Not stated: a copy into another year's initiative | The copy is written before the original is closed |
| 17 | Resolved | v0.111.0 | Y: in the 2026-12-21 round | None (the same answer, given again) |
| 18 | Resolved | v0.113.0 | Y: test 9. N: a phone, a priority he does not manage | Stays in the ⋮ on a phone and while a cascade waits |

**Exceptions for Ben before the file is imported:**

| Row | Why |
|-----|-----|
| 8 | Built, never seen. Import only after it has passed on one record in production; otherwise Deferred |
| 11 | Built, never seen. Import only after the popup has been read in production; otherwise Deferred |
| 2, 3 | Resolved on Ben's evidence. SV's machine is not tested, and her message asks her to report again if she still sees it |
| 5 | The message says it was answered as fixed before when it was not |
| 16 | The answer differs from what she asked (one action across years): each year keeps its own |
