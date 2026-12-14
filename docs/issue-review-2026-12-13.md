# LeanBoard Issue Review — 2026-12-13

**The plan document (phase 3), written 2026-12-14.** Source:
`leanboard-issues-2026-12-13.pdf` and `.csv`, 10 reports filed against
production on v0.104.0, with thirteen screenshots. Reviewed by
`issue-review-prompt.md`, one cluster at a time. The decisions are
Ben's, made on 2026-12-14. **APPROVED by Ben on 2026-12-14**
("Approve, commit the audit changes, walk me through tranche 1"). Each
tranche is walked item by item before it is built; the walk decisions
are recorded under "The walks" below.

## Summary

**Received:** 10 issues. 4 from Sue Vallance (the charter, the year
change, closing a shared action, supporting documents), 6 from Ben
O'Brien.

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 9 | 1, 2, 3, 4, 5, 6, 7, 8, 9 |
| No build, answers an earlier report | 1 | 10: production's readout for report 16 of the 2026-12-08 round, which closes on it |

**Causes found:**

1. **A card's picture is an SVG file with its style text placed in it
   raw.** A style comment added on 2026-10-30 holds a `<`, which makes
   every card's Download SVG invalid and every Download PNG do nothing.
   Broken since v0.85.0 on every card (issue 9). Replayed.
2. **The overview and the focus view each decide which cards get the
   initiative's binding, in two places.** Since v0.96.0 the focus view
   gives it to the charter card only, so an opened links card has no
   working folder (issue 8).
3. **The charter can be edited, and nothing says how.** The popup's
   Charter tab is read-only by decision; the board's Charter card takes
   a click on a field, with no sign that it does (issue 2). Confirmed
   by Ben in production: the box opens and the text stays.
4. **A year that has not begun is treated like one that has.** A
   priority still open is shown in every later year, and is called
   "past its planned end" as seen from next year although that end has
   not come (issue 3). One rule offers no year beyond next year, and a
   later year can only appear once something already runs to it, which
   nothing can (issue 7).
5. **A priority follows its sub-pillar's history only when that
   sub-pillar's own years have ended.** One never ended, under a pillar
   that was, is treated as in force although it is no column (found
   while reviewing issue 3; not what the reporter hit, which was data).
6. **A shared action refuses Closed while parts are outstanding, and
   says why only in a hover.** A person ticked onto a finished action
   arrives with their part not done (issue 5).
7. **The Priorities screen has never read an initiative's other
   organisations** (issue 4), and a priority is the one thing of the
   three that takes no attachment (issue 1).

**Amendments to earlier decisions, named so they are deliberate:**

| Earlier decision | Amended by | How |
|---|---|---|
| 2026-11-17: Closed is off on a shared action while parts are outstanding | Issue 5 | Closed asks, and completes every part on a yes. The rule itself stands: never closed over an outstanding part |
| 2026-08-19: the org menu is one column, Switch then Descend | Issue 6 | Two columns, Descend first, at Ben's request |
| 2026-10-02: a priority still open past its planned end stays on the matrix and asks for a review | Issue 3 | Stands for the current year and past years. In a year not yet begun, such a priority sits in a band and not in the columns |
| "Also shown in" as a fold (rarely touched) | Issue 4 | Always in view, renamed |

**Not reversed:** 2026-10-19, the charter is edited on the board and
the popup shows it read-only (issue 2, choice 2 declined).

**RELEASED as v0.105.0 on 2026-12-14**, one release, at Ben's word
("Pass, cut the release"). Sized at about seven working days in six
tranches; reviewed, planned, built and tested in one. No
schema change, app-only. Utilities is rebuilt only if a shared file it
uses changes, checked at the release. Recommended: one release,
v0.105.0, on Ben's word. If the downloads and the working folder are
wanted in production sooner, tranche 1 can go first as v0.104.1; that
is Ben's call at "Cut the release".

## Decision log

| # | ID | Title | Type | Sev | Value | Decision | Option chosen | Tranche | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 | ddb8fb04-22f5-f111-84eb-6045bdc4133d | Ability to add supporting documentation | Enhancement | 4 | L to M | Build | Attachments on a priority; the initiative's 📎 chip always shown | T5 | Released, v0.105.0 |
| 2 | 47ad1f05-fdf4-f111-84eb-6045bdc4133d | Edit functionality of Charter within the Priority Card | Design gap | 3 | H | Build | Signpost the road: "Edit charter ↗", "Click to add", a message for a failed save | T1 | Released, v0.105.0 |
| 3 | dd2afd60-65f4-f111-84eb-7ced8da2c4f3 | Year on year priorities period setting faulty | Design gap, and data | 3 | H | Build | 3a: a future year holds only what is planned into it. 3b: close the hole in the sub-pillar rule | T2 | Released, v0.105.0 |
| 4 | 2a56d4fc-18f4-f111-84eb-6045bdc4133d | Priorities interface | Enhancement, and new | 4 | M | Build | 4a, 4b: re-lay the Organisation card. 4c: raise the primary priority as a proposal at the other organisation | T6 | Released, v0.105.0 |
| 5 | b183c894-18f4-f111-84eb-6045bdc4133d | Edit Action PDCA State reverting back from Closed | Design gap | 3 | M | Build | Closed asks; people ticked while Closed is chosen arrive done | T3 | Released, v0.105.0 |
| 6 | 3a4bd307-18f4-f111-84eb-6045bdc4133d | Cascaded Priorities Org Drilldown | Enhancement | 4 | M | Build | Two columns in the shared menu, Descend left, Switch right | T4 | Released, v0.105.0 |
| 7 | 7d33ed68-14f4-f111-84eb-70a8a5567eb6 | Year Management | Design gap | 3 | H | Build | Ten years ahead, fixed, in the one rule | T2 | Released, v0.105.0 |
| 8 | 55711c3f-0cf4-f111-84eb-7c1e528a7790 | Documents card - working folder not visible | Defect, since v0.96.0 | 3 | M | Build | The opened links card gets the binding; one shared rule | T1 | Released, v0.105.0 |
| 9 | 6280a2aa-0bf4-f111-84eb-7ced8da2c4f3 | Download PNG / SVG not working | Defect, since v0.85.0 | 3 | M | Build | Make the style text safe where the file is built, with a test | T1 | Released, v0.105.0 |
| 10 | 997359c9-09f4-f111-84eb-7c1e528a7790 | Speed test Results | Data for an earlier report | 4 | n/a | No build | Stop: 6 to 12 s became 1.2 s | none | Closed |

**Carried in from the 2026-12-08 round.** Report 16 there, "Slow load"
(`914d3e18-a4f1-f111-84eb-7c1e528a7790`), was Partially resolved
pending these numbers. By Ben's choice of 2026-12-14 it becomes
Resolved. Its row is added to this round's answers CSV at phase 4 so
the import records it.

## Clarifying answers (Ben, 2026-12-14)

| Q | Issue | Answer |
|---|---|---|
| In production, does a charter field open on a click and keep its text after a reload? | 2 | Yes to both |
| What did "Change for 2027…" say for the Safety priorities' 2026 sub-pillar? | 3b | "Ends". Ben has corrected it; the three tiles are placed |
| How many years ahead do you plan? | 7 | Up to ten |
| Is the other organisation below or beside the one that holds the priority? | 4c | Either, usually beside |
| If the other organisation declines, does the initiative stay listed there? | 4c | Yes, it stays listed |
| Several linked priorities: which is proposed? | 4c | The primary only |

## Clusters and systemic causes

| Cluster | Cause | Issues fixed by fixing it once |
|---|---|---|
| A, it works and nothing shows the way | A capability with no signpost | 2, and the initiative half of 1 |
| A, regressions never caught | No test builds a card's picture; two places decide one thing | 9, 8 |
| B, the year not yet begun | The year in view is compared with itself, never with today; the list of years stops at next year | 3, 7 |
| C, the load | Measured: no single read is slow any more | 10 |
| Singles | | 5, 6, 4, 1 |

## Tranches and order

| Order | Tranche | Issues | Size | Why here |
|---|---|---|---|---|
| 1 | T1, defects | 9, 8, 2 | About 1 day | Broken for everyone; small |
| 2 | T2, years | 3a, 3b, 7 | About 2 days | The year change is weeks away |
| 3 | T3, closing a shared action | 5 | About half a day | |
| 4 | T4, the org menu | 6 | About half a day | |
| 5 | T5, attachments on a priority | 1 | About half a day | |
| 6 | T6, other organisations | 4a, 4b, 4c | About 2.5 days | The largest, and part of it cannot be seen on dev |

## Implementation briefs

### [6280a2aa-0bf4-f111-84eb-6045bdc4133d] Download PNG / SVG not working

- **Root cause.** `snapshot()` in `shared/export/png.ts` writes
  `<style>${css}</style>` into the SVG with the CSS raw. A comment in
  `LTK_BASE_CSS` (`shared/ui/baseCss.ts:585`, commit `c554433`,
  2026-10-30) reads "phone (< 480)". The file is not XML. Replayed in
  the harness: "error on line 580 at column 35: Qualified name is
  invalid", the reporter's own message; an `Image` refuses it, which is
  why the PNG does nothing. With the style text escaped it parses and
  loads.
- **Change.** The style text is made safe (`&`, then `<`) in the one
  place the file is built. Nothing else about a picture changes.
- **A correction to what was said in the review.** I said the test
  would build each card's picture and check that it parses. vitest has
  no DOM, so it cannot. The test instead takes every control's CSS
  through the escape and checks the result holds no raw `<` and no bare
  `&`. The real parse is checked in a harness page that draws each card
  type and the Gantt's picture and runs the browser's own parser, and
  in the test walk by downloading real files.
- **Out of scope.** Rewording the comment as the fix. Redrawing stored
  tile pictures, which never broke.
- **Acceptance criteria.**
  - Given any card, when Download SVG is pressed, then the file opens
    as the card's picture in a browser.
  - Given any card, when Download PNG is pressed, then a PNG downloads.
  - Given a style that holds `<` or `&`, when the tests run, then the
    escaped text is valid and the build passes; given the escape is
    removed, a test fails.
- **Affected components.** `shared/export/png.ts`; a new test; a
  harness page.
- **Data / schema impact.** None.
- **Test cases.** The reporter's: a card on board `init-in3chhpd71`,
  SVG then PNG. The Gantt view of an Action card, SVG and PNG, with
  every row. Two other card types. A board tile still draws.
- **Risk and rollback.** Low. One function; revert the commit.
- **Unexplained, kept on the record.** The Gantt picture test of
  2026-11-26 passed after this broke. The best guess is that the stored
  tile was what was looked at. Not established.

### [55711c3f-0cf4-f111-84eb-7c1e528a7790] Documents card - working folder not visible

- **Root cause.** `screens/cardEditor.ts:317` builds the initiative's
  binding only when the slot is a `CanvasCard`; `screens/board.ts:375`
  passes it to `CanvasCard` and `LinksCard`. Commit `122406c`
  (2026-11-18, v0.96.0) narrowed the focus view to save reads.
- **Change.** One shared rule says which card types take the
  initiative's binding. Both views call it. The opened links card shows
  the pinned working folder and can set or change it.
- **Out of scope.** A second road for the links card to read the
  folder. The header's "Working folder" button, unchanged.
- **Acceptance criteria.**
  - Given an initiative with a working folder, when its links card is
    opened in the focus view, then the folder is pinned there as in the
    overview.
  - Given the opened links card, when the folder is changed there, then
    the overview and the header show the new one.
  - Given any other card type, when it is opened, then no binding is
    built for it (the v0.96.0 saving stands).
- **Affected components.** `app/src/screens/cardEditor.ts`,
  `app/src/screens/board.ts`, `app/src/improvement/binding.ts`; a test
  of the shared rule.
- **Data / schema impact.** None.
- **Test cases.** The reporter's: folder set, overview shows it, focus
  view shows it. A ritual board's links card, which has no initiative,
  is unchanged.
- **Risk and rollback.** Low. One extra read when a links card is
  opened on an initiative board.

### [47ad1f05-fdf4-f111-84eb-6045bdc4133d] Edit functionality of Charter within the Priority Card

- **Root cause.** Not a fault. The popup's Charter tab is read-only by
  the decision of 2026-10-19. On the board's Charter card a bound text
  field opens on a click (`controls/CanvasCard/editor.ts:533-548`), and
  the only sign is a pointer cursor. An empty one shows a dash.
- **Change, three parts.**
  1. On the popup's Charter tab, "Open board ↗" becomes "Edit
     charter ↗" and opens the board at its Charter card (the card
     route exists, `main.ts:352`).
  2. An empty field that can be edited reads "Click to add". Walk
     decision: what a field with a hint of its own shows.
  3. A charter field's save that is refused says so. Today
     `void b.set(...).then(...)` has no failure handling, and the text
     would vanish silently.
- **Out of scope.** Editing in the popup (declined: it reverses
  2026-10-19). A Charter tab on a proposed priority, which has none
  until an initiative is starred, by design. If Sue expected to write a
  charter on a proposal, that is a new request.
- **Acceptance criteria.**
  - Given a priority with a primary initiative, when "Edit charter ↗"
    is pressed, then the initiative's Charter card opens ready to edit.
  - Given an empty editable charter field, then it reads "Click to
    add"; given a closed or read-only charter, it does not.
  - Given a save that fails, then a message says the text was not
    saved, and the field shows what is stored.
- **Affected components.** `app/src/priorities/lifecycle.ts` (the
  Charter tab's head), `controls/CanvasCard/editor.ts`,
  `app/src/improvement/binding.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reporter's: from the priority popup, reach the
  charter and change Context. A completed initiative's charter stays
  read-only. A single-action initiative, which has no board, offers no
  button.
- **Risk and rollback.** Low.

### [dd2afd60-65f4-f111-84eb-7ced8da2c4f3] Year on year priorities period setting faulty

**Part 3a, a future year holds only what is planned into it.**

- **Root cause.** `priorityLiveIn` shows an open priority in every
  later year; `reviewDue` compares the planned end with the year in
  view, not with today. Replayed: a 2026 end is "past" as seen from
  2027, in December 2026.
- **Change.** In a year that has not begun, a priority whose planned
  end is before that year leaves the columns for one folded band at the
  foot, "Planned to end before <year>", with a count and "Extend to
  <year>" on each. A priority with no planned end stays in the columns.
  The current year and past years are unchanged: still open past its
  end, a priority stays in its column with the review flag. When a year
  begins, anything in its band and still open returns to the columns
  with that flag.
- **Walk decisions.** Whether the executive summary and the poster
  follow the same rule for a future year. Whether the band offers
  "Extend" for several at once.
- **Out of scope.** The planned end closing a priority (declined: it
  reverses 2026-10-02 and open work would vanish on 1 January). A bulk
  Complete.
- **Acceptance criteria.**
  - Given December 2026 and a priority planned to end in 2026, when
    2027 is viewed, then it is in the band and not in a column, and no
    tile reads "past its planned end".
  - Given "Extend to 2027" is pressed on it, then it moves to its
    column in 2027.
  - Given the date is in 2027 and it is still open and not extended,
    then it is in its column with "Past its planned end (2026)".
  - Given 2026 is viewed in December 2026, then nothing has changed.
- **Affected components.** `app/src/priorities/model.ts` (the rule
  takes today), `app/src/priorities/prioritiesScreen.ts` (the band),
  `app/src/priorities/lifecycle.ts` (the context's `reviewDue`).
- **Data / schema impact.** None. Nothing stored changes.
- **Test cases.** The reporter's: every 2026 priority set 2026 to
  2026, then 2027 viewed. The rule with today injected on both sides of
  1 January. A priority with no planned end.
- **Risk and rollback.** Medium: the matrix changes on 1 January with
  no release. Covered by tests with the date injected; it cannot be
  seen running before then.

**Part 3b, the hole in the sub-pillar rule.**

- **Root cause.** `pillarIdIn` looks for a follower only when the
  sub-pillar's own span has ended. Columns come from `pillarsLiveIn`,
  which also drops a sub-pillar whose pillar is not in force. Replayed
  on three setups: sub-pillar ended and followed, placed; not ended but
  its pillar ended, and followed, Unplaced; ended and not followed,
  Unplaced (correct: that is data, and what the reporter had).
- **Change.** A priority follows the links whenever its sub-pillar is
  not a column in the year in view.
- **Out of scope.** Ending a pillar by hand also ending its
  sub-pillars (not read closely enough to size; left).
- **Acceptance criteria.** The three replayed setups as tests: the
  second now places the priority under the follower; the first and
  third are unchanged.
- **Affected components.** `app/src/priorities/model.ts`;
  `yearChange.ts` uses the same rule for its warning and follows it.
- **Data / schema impact.** None.
- **Risk and rollback.** Low.

### [7d33ed68-14f4-f111-84eb-70a8a5567eb6] Year Management

- **Root cause.** `periodsOnOffer` offers from the earliest year in the
  data to the later of next year and the latest year the data holds.
  Start period and Planned end draw on the same list, so nothing can be
  the first to reach a later year. Replayed: 2025, 2026, 2027 only.
- **Change.** The rule offers through ten years past the current one.
  The matrix picker and its steps, a priority's Start period and
  Planned end, the pillars' year in view in Settings and the
  initiatives' period filter all follow, being fed by the one rule.
- **Out of scope.** A setting for the number. Open-ended years.
  "Change for…" moving more than one year at a time.
- **Acceptance criteria.**
  - Given 2026, when any of the four lists is opened, then it runs
    through 2036.
  - Given a priority, when Planned end is set to 2031 and saved, then
    it shows in 2027 to 2031 and, with 3a, in the band for 2032 on.
  - Given 2034 is viewed, then the matrix has its columns from pillars
    with no end year.
- **Affected components.** `app/src/priorities/model.ts`;
  `app/src/priorities/settingsTab.ts` only if its own list needs it.
- **Data / schema impact.** None.
- **Test cases.** The reporter's: a priority planned across several
  future years. Ben filed this from Settings; the pillars' year in view
  is assumed to be the control that stopped him.
- **Risk and rollback.** Low. Depends on 3a: without it, every far year
  would flag older priorities as overdue. Built in the same tranche.

### [b183c894-18f4-f111-84eb-6045bdc4133d] Edit Action PDCA State reverting back from Closed

- **Root cause.** `gateClosed` (`shared/ui/actionUi.ts:1944`): with
  parts outstanding, Closed is disabled and a chosen Closed becomes Do.
  The reason is a hover only. A person ticked onto an open, existing
  action arrives with their part not done.
- **Change.** Closed stays live on a shared action. Pressed with parts
  outstanding it asks, naming the count, and on a yes marks every part
  done and chooses Closed. A person ticked while Closed is chosen
  arrives with their part done. The sign-off record names who did it,
  as it does for a circle ticked today. Nothing is saved until Save.
- **Walk decision.** What happens to parts completed by the question
  if Do is then pressed again.
- **Out of scope.** Closing over an outstanding part. The rule in
  `settleFromParts` is unchanged.
- **Acceptance criteria.**
  - Given an open action with nobody on it, when Closed is chosen and
    four people are then ticked, then Closed stays chosen and the count
    reads 4 / 4 (the reporter's sequence).
  - Given a shared action with parts outstanding, when Closed is
    pressed, then a question names how many, and No leaves everything
    as it was.
  - Given Yes and Save, then the action is closed, every part is done,
    and each part records who signed it off.
- **Affected components.** `shared/ui/actionUi.ts`; UAT in
  `docs/uat/actions.md`.
- **Data / schema impact.** None.
- **Risk and rollback.** Medium: a leader closes a team's action in one
  press. They can in four today, and the record names them.

### [3a4bd307-18f4-f111-84eb-6045bdc4133d] Cascaded Priorities Org Drilldown

- **Root cause.** Design of 2026-08-19: one column, Switch, Descend,
  "Browse all…" (`openOrgMenu`, `priorities/prioritiesScreen.ts:1264`).
  At a site with many siblings Descend is below the fold.
- **Change.** The shared menu (`app/src/menu.ts`) gains a column
  layout. The org menu uses it: Descend on the left, Switch on the
  right, each scrolling on its own, "Browse all…" across the foot. One
  column when only one list exists. On a narrow screen, one column with
  Descend first. Arrow keys move within and across columns.
- **Out of scope.** Any other menu moving to columns. A hand-built
  popup (the popup gate forbids it).
- **Acceptance criteria.**
  - Given Weipa, when the menu opens, then Descend's first rows and
    Switch's first rows are both in view with no scroll.
  - Given a company, which has no siblings, or an area, which has no
    children, then the menu is one column.
  - Given a phone width, then one column, Descend first.
  - Given the keyboard, then every row is reachable and Escape closes.
- **Affected components.** `app/src/menu.ts`,
  `shared/ui/placePopup.ts` if the wider box needs it,
  `app/src/priorities/prioritiesScreen.ts`, `app/src/style.css`.
- **Data / schema impact.** None.
- **Risk and rollback.** Low. Every other menu must look and behave as
  before; checked in the test walk on three of them.

### [ddb8fb04-22f5-f111-84eb-6045bdc4133d] Ability to add supporting documentation

- **Root cause.** An attachment's parent is an initiative, an action or
  a document approval (`attachments/model.ts:11`). A priority has none.
  The initiative's list is in its board's details pane, and its 📎
  chip shows only once something is attached.
- **Change, two parts.**
  1. A priority takes attachments and links, through the same list
     component. The parent kind is free text (`text(20)`), so no schema
     change. Whoever may edit the priority adds; whoever sees it opens.
  2. The 📎 chip on an initiative's board shows at zero.
- **Walk decision.** Where it sits in the popup. First thought: the
  Details tab, under Sub-pillar.
- **Out of scope.** Copying attachments to a customised copy (the copy
  rule takes no evidence). Attachments on the tile.
- **Acceptance criteria.**
  - Given a priority I may edit, when a file is dropped or a link
    added, then it is listed with its caption, who and when, at once.
  - Given a priority I may only see, then I can open and not add.
  - Given an organisation holding the priority as written, then it
    sees the same attachments; given a customised copy, none.
  - Given an initiative with nothing attached, then its board shows the
    chip, and the chip opens the list.
- **Affected components.** `app/src/attachments/model.ts`,
  `app/src/store/attachments.ts`, `app/src/attachments/list.ts`, the
  priority popup, `app/src/improvement/boardHeader.ts`.
- **Data / schema impact.** No schema. Rows with a new parent kind,
  "priority"; an older build never asks for that kind.
- **Risk and rollback.** Low.

### [2a56d4fc-18f4-f111-84eb-6045bdc4133d] Priorities interface

**Parts 4a and 4b, the Organisation card.**

- **Change.** The fold goes. Under the primary organisation: "Other
  organisations", each added one a chip with its ×, then Site,
  Department and "＋ Add other organisation" on one row. The card's own
  line becomes "Where it is owned. It is also shown in each other
  organisation you add." Process moves to a card of its own, last in
  the form, still following the site chosen.
- **Affected components.** `app/src/improvement/initiativeForm.ts`.
- **Acceptance criteria.** Given Edit details or New initiative, then
  the row is in view without a click, and Process is the last card.

**Part 4c, a proposal at the other organisation.**

- **Root cause.** Nothing under `priorities/` reads `alsoOrgs`. An
  initiative shown in a second organisation reaches that
  organisation's matrix only if it already holds a version of a
  priority the initiative is linked to.
- **What it builds on.** The proposed assignment: a priority waiting at
  an organisation, naming who raised it, for the owner to accept,
  customise, hold or decline (`saveAssignment`, `isPulledProposal`,
  the decision zone). The Cascade tab already lists peers beside
  children, so "beside" is the same record as "below".
- **Change.**
  1. Saving an initiative with a newly added organisation that holds no
     version of its primary priority raises that priority as a proposal
     there. The save asks first, naming the organisation, the priority
     and who decides. If the person saving may approve there, it is
     accepted at once, as a pull is.
  2. In the decision zone the proposal reads as driven by the
     initiative, by name. This is derived from the initiative's own
     record; nothing new is stored.
  3. Accepted, the initiative shows under the priority on that matrix.
     Customised, it is linked to the organisation's version too.
  4. Declined, the initiative stays listed there and is counted on the
     "Other" strip, which becomes a real count in place of the fixed
     "0" it has shown since before initiatives existed.
  5. Taking the organisation off the initiative withdraws a proposal
     still waiting. One accepted stays.
- **To trace before the walk, as promised.** Which initiatives a peer
  sees under a priority it holds as written: only the shared one, or
  all of the owning organisation's. And how the customised version
  gets its link.
- **Out of scope.** Proposing any linked priority but the primary.
  Offering the other organisation's own priorities in the link picker.
  A decline editing the initiative.
- **Acceptance criteria.**
  - Given a Weipa initiative under a Weipa priority, when Gove is added
    and saved, then Gove's decision zone holds that priority, marked
    with the initiative's name and who raised it.
  - Given Gove accepts, then the initiative shows under that priority
    on Gove's matrix.
  - Given Gove declines, then the initiative is still in Gove's
    Improvement tab, and Gove's "Other" strip counts it.
  - Given Gove already holds a version, then nothing is proposed.
  - Given Gove is removed while the proposal waits, then it is
    withdrawn.
- **Affected components.** `app/src/improvement/editDetails.ts`,
  `app/src/improvement/initiativeForm.ts`, the priorities store,
  `app/src/priorities/lifecycle.ts`, `cascadeRows.ts`,
  `prioritiesScreen.ts`; UAT in `priorities.md` and `improvement.md`.
- **Data / schema impact.** No schema. New assignment rows of an
  existing kind.
- **Risk and rollback.** Medium. A proposal is raised by editing an
  initiative, at an organisation its editor may not manage; it only
  waits there. The full path needs two people, so part of it is likely
  to go out unseen and stay Partially resolved until someone in
  production accepts one.

### [997359c9-09f4-f111-84eb-7c1e528a7790] Speed test Results

- **What it is.** Production's readout for report 16 of the 2026-12-08
  round: 1.2 s to first paint on a fresh open, against 6 to 12 s before
  step one. Three reads tie at 0.7 to 0.8 s (the manager lookup, the
  saved cards on initiative boards, the initiatives and then their
  readings), so trimming one gains nothing visible.
- **Decision.** Stop. No step two. Report 16 becomes Resolved.
- **Found, to the backlog.** `rowsForInitiativeBoards`
  (`store/cards.ts:42`) fetches every column of every live card on
  every initiative board, stored picture included, and the tallies read
  `outputJson` alone. Asking for the two columns used is small; its
  gain is not measured.
- **Not seen.** The two-minute return. Sue's pictures show 2.9 s once
  and 0.8 s once, with no breakdown.

## The walks

### Tranche 1 — issues 9, 8, 2 (walked 2026-12-14)

| Item | Decision | Ben |
|---|---|---|
| 9, pictures already stored | **Found in the walk: the fault reaches stored pictures.** A closed meeting's board, a gate snapshot and the card chooser read a stored picture strictly (`sanitizeSvg`, `controls/BoardGrid/types.ts:321`); replayed, a picture stored by the current build fails that read, so the tile shows the card's type name and the thumbnail is blank, for any picture stored since v0.85.0. NOT seen on the whole grid, and unreported; Ben to look at a meeting closed since 1 November. The review's "stored tiles never broke" was wrong. Decision: REPAIR ON READ — the sanitiser, on a picture that fails, makes its style text safe and reads again; nothing stored is rewritten (replayed: it parses with its content whole) | Choice 1 |
| 9, a PNG that cannot be drawn | Says so, in place of doing nothing | With choice 1 |
| 8, the opened links card | As planned: one shared rule for which card types take the initiative's binding and which fields (charter card its bound fields, links card the working folder), called by both views; the opened card shows the folder and, for someone who may edit the initiative, sets or changes it. Correction to the review: the overview only SHOWS the folder (tiles are display only); it is set on the opened card or from the header. No extra request: the focus view already holds the initiative's details | Yes |
| 2, the way to the charter | "Edit charter ↗" on the popup's Charter tab opens the board AT its Charter card. An empty editable field reads "✎ Click to add" (or ✎ and its own hint); a filled one shows a faint ✎ on hover. Both are SCREEN ONLY: a way to mark something screen-only is added where pictures are built, so a stored picture and a download keep the dash. Back stays two steps (card, board, priority), as every card. A refused save says so. Found by reading, not changed: the charter's fields take an edit from anyone who can open the board while the initiative is active; no role check in the app | Choice 1 |

**Built 2026-12-14, on dev `v0.104.0-8-g52ff02c`, unreleased.**

- **9.** `shared/export/styleText.ts` (new, pure): `styleTextForXml`
  is the ONLY way CSS goes into a picture; `repairPictureMarkup` makes
  a stored picture's own style text safe. `snapshot()` uses the first,
  `sanitizeSvg` (`controls/BoardGrid/types.ts`) falls back to the
  second. A PNG that cannot be drawn dispatches `ltk-picture-failed`,
  and `main.ts` answers with a message (an event, so the shell does not
  carry the picture module). Tests: every control's stylesheet found by
  a glob, 29 of them. Harness: `app/harness/pictures.html` runs the
  browser's parser, its image loader, the sanitiser and the repair over
  each; all 29 pass.
- **8.** `initiativeBinds(cardType, settings)` in `store/tiles.ts` is
  the one rule; `board.ts` and `cardEditor.ts` read it;
  `initiativeCardSide` takes `binds: string[] | null`. A card type that
  reads the binding is added there, nowhere else.
- **2.** The Charter tab's button (`priorities/lifecycle.ts`) reads
  "Edit charter ↗" and opens `#/edit/<board>/live/<charter card>`.
  `signpost()` in `controls/CanvasCard/editor.ts` marks editable fields.
  `SCREEN_ONLY` / `PICTURE_ONLY` (`shared/export/png.ts`): an element
  marked screen-only is left out of a picture, one marked picture-only
  is `hidden` on screen and shown in it. `saveOr` in
  `improvement/binding.ts`: a refused save puts back what is stored and
  says "Not saved"; it never rejects.
- **Differs from the walk.** The pencil is on every canvas card's
  editable fields, bound or free (one editor draws them all). "Edit
  charter ↗" shows only while the primary initiative is active; a
  completed one keeps "Open board ↗".
- **Not seen running.** A real closed meeting's stored pictures coming
  back; a save the server refuses; the Gantt's picture on the hosted
  app.
- UAT-RIT-029, UAT-IMP-028, UAT-IMP-029, UAT-PRI-044. 2,093 tests.

#### Ben's test walk of tranche 1 on dev

| # | Check | Result |
|---|---|---|
| 1 | A card's SVG and PNG download and open as pictures, the Gantt's included (issue 9) | Pass 2026-12-14 |
| 2 | A closed meeting's tiles and the chooser's thumbnails are pictures (issue 9, stored pictures) | Pass 2026-12-14. Ben did not say what production on v0.104.0 showed, so whether stored pictures were ever broken on a real screen is still NOT established; the repair is harmless either way |
| 3 | The opened links card pins the working folder, and a change there shows on the tile and in the header (issue 8) | Pass 2026-12-14 |
| 4 | "Edit charter ↗" opens the Charter card; empty fields read "✎ Click to add", a filled one shows ✎ on hover; the picture holds neither; Back in two steps (issue 2) | Pass 2026-12-14. A completed primary initiative's button and a refused save were not reported on: unseen |

**All four passed. Tranche 1 is built and tested on dev, unreleased.**

### Tranche 2 — issues 3a, 3b, 7, and observed item O1 (walked 2026-12-14)

| Item | Decision | Ben |
|---|---|---|
| 3a, which views follow the rule | ONE list feeds the matrix, the tallies, the executive summary's walk and the poster (`visibleFor`, `priorities/prioritiesScreen.ts`); the rule goes into that list, so all follow together. A year "not yet begun" is later than today's calendar year. "Extend to <year>" is offered whenever the planned end is before the year in view, flagged or not. The year-change panel's "would be left unplaced" count is left alone: it keeps counting priorities in the band, which return to the columns on 1 January | Choice 1 |
| 3a, the band | Modelled on the Unplaced band: at the foot of the matrix, above Unplaced; only in a year not yet begun and only when it holds something; folded by default, "Planned to end before <year>" and a count; open, each priority as its tile with a one-click "Extend to <year>"; after Extend the tile goes to its column (the existing question where its sub-pillar does not carry). Who may extend: whoever manages the priority's own org. A priority cascaded from above reads "Extended by <its org>" in place of the button. ONE CLICK EACH; no "Extend all" (it would be the yearly carry-forward that 2026-10-02 replaced), a small addition later if a real year change shows the need | Choice 1 |
| 3b, the sub-pillar rule | As planned: `pillarIdIn` asks whether the sub-pillar is a COLUMN in the year (its own years and its pillar's), and takes a follower by the same test. Read by the matrix, summary and poster, a priority's Details, the year-change panel's warning and the Initiatives Gantt card: all get it together. No known case in production; goes out on its tests | Yes |
| **O1, observed by Ben in the walk** | The Improvement tab opened on the current year, hiding an active initiative that starts in a later year; "all years" existed only as an unmarked click on the lit pill; the year was shared with Priorities for the session. Decision: Improvement opens on ALL YEARS, with an "All years" pill lit; a year picked there is remembered for the session on Improvement only; the org is still shared with Priorities, the year is not (Improvement neither follows nor changes the Priorities year); the filter badge counts a period only when a year is picked; "Clear all" returns to all years | Choice 1 |
| 7, ten years ahead | `periodsOnOffer` offers through ten years past the current one; the matrix picker and its steps, a priority's Start period and Planned end and the pillars' year in view follow. CHANGE FROM THE PLAN: the Improvement tab's Period filter is NOT stretched to 2036 — it is a row of pills, and it keeps the years that hold an initiative plus this year and next (choosing a year and filtering by one are different jobs) | Stated in the walk; Ben did not object |
| **7, found in the walk: an initiative's start year** | It was stamped at creation from whichever year the Improvement filter showed (else the current year) and could never be changed (`initiativeForm.ts` header: "not a detail anyone edits"); with O1's all-years default a new initiative would silently get the current year. Decision: a "Start year" select on New initiative AND in Edit details, through ten years ahead; on a new one it opens on the year picked in the filter, else the current year. Moving it changes which years list the initiative and nothing else | Choice 1 |

**Built 2026-12-14, on dev `v0.104.0-18-g72828b6`, unreleased.**

- **3a.** `priorities/model.ts`: `yearBegun`, `endsBefore`, `reviewDue`
  (now takes today's year), `plannedOut`. `visibleFor`
  (`prioritiesScreen.ts`) leaves out what is `plannedOut`, so the
  matrix, the tallies, the walk and the poster follow together;
  `renderPlannedOut` draws the band, in the matrix and in the phone's
  zone stack; `zoneOpen.plannedOut` starts folded. "Extend to <year>"
  is offered on `endsBefore`, in the tile's ⋮, the popup's ⋮ and under
  each tile of the band.
- **3b.** `pillarIdIn` tests membership of `pillarsLiveIn` for the year.
- **7.** `YEARS_AHEAD = 10`; `periodsOnOffer(…, ahead)` — a chooser
  takes the default, a filter passes 1.
- **The start year.** `InitiativeDraft.period`, `InitiativeFormOpts.periods`;
  the select shares the Title's row (`.app-if-row-title`). Edit details
  offers the initiative's own year to ten ahead, never past the year it
  ended in.
- **O1.** `ImprovementView.period` ("" = all years);
  `rememberSharedOrg` shares the org and leaves the year; the Period
  pills lead with "All years".
- **Fixed on the way.** `.app-cp-unplacedrow` never undid the column
  set by `.app-cp-cell`, so a band's tiles stacked; they now sit in a
  wrapping row, in the Unplaced band too.
- **UAT.** UAT-PRI-021 rewritten (Extend is from the band in a year not
  begun); new UAT-PRI-045, UAT-PRI-046, UAT-IMP-030, UAT-IMP-031.
  2,097 tests.
- **Not seen running.** The Improvement tab (no harness runs it); a
  real create with a chosen start year; the band emptying on 1 January
  (tests, with the date set either side).

#### Ben's test walk of tranche 2 on dev

| # | Check | Result |
|---|---|---|
| 1 | 2027 holds only what is planned into it; the rest wait under "Planned to end before 2027"; Extend moves one into its column (issue 3a) | Pass 2026-12-14, with observed item O2 |

**O2, observed by Ben in test 1 (with a picture).** The band was a
single wide cell under the matrix holding full tiles, with Extend under
each; folded, it was a tall empty cell reading "1 priority". Ben: "could
the planned to end appear as a simplified card (like for proposed) with
the one click extend visible?" Built as asked, no choices put: the band
is now a ROW OF THE DECISION ZONE (`zoneRow("plannedOut", …)`), under
Proposed and Cascaded to you — a cell per column, a count chip per
column when folded, and open a simplified dashed card
(`plannedOutCard`): the statement, "Ends <year> · <owner>" and "Extend
to <year>" as a button on the card; the card itself opens the priority.
`renderPlannedOut` is gone. On a phone it is a third group of the zone
stack.

| # | Check | Result |
|---|---|---|
| 1, again | The row under Proposed and Cascaded to you: counts when folded, simplified cards with "Extend to 2027" on them, a card opens the priority (O2), on dev `v0.104.0-21-gf1b3c39` | Pass 2026-12-14 |
| 2 | The executive summary and the poster for 2027 hold what its columns hold, nothing from the waiting row; 2026 unchanged (issue 3a) | Pass 2026-12-14 |
| 3 | Years through 2036 in the year picker, a priority's Start period and Planned end, and the pillars' year in view; a priority planned to 2031 is in its column in 2031 and in the waiting row in 2032 (issue 7) | Pass 2026-12-14 |
| 4 | Improvement opens on "All years", lit; its year stays its own across a visit to Priorities; "Clear all" returns to all years; the site is shared, the year is not (O1) | Pass 2026-12-14. First seen running here: no harness runs that screen |
| 5 | "Start year" beside Title on New initiative and in Edit details; an initiative created for 2027 is listed for 2027 and not 2026; changed back, it is listed for 2026 (issue 7, the start year) | Pass 2026-12-14, with a question: can a start year go back to the previous calendar year? |

**All five passed. O3, asked by Ben in test 5:** can a start year go
back to the previous calendar year? Checked: not consistently — a new
initiative offered no year before the current one; Edit details only
the initiative's own start; a priority only as far back as the
company's earliest priority; Settings' pillars three years. Decision
(Ben, choice 1): EVERY CHOOSER offers the previous year, though nothing
is there (`YEARS_BACK = 1`, `periodsOnOffer(…, ahead, back)`); the
Improvement tab's Period filter passes 0 and stays a filter over what
exists. Built and pushed to dev 2026-12-14; not test-walked on its own.

**Tranche 2 is built and tested on dev, unreleased.**

### Tranche 3 — issue 5 (walked 2026-12-14)

| Item | Decision | Ben |
|---|---|---|
| 5, Closed asks | The question uses the dialog's OWN inline bar (as "why is this moving?" does), never a pop-up over a pop-up: "<n> people have not completed their part. Complete all <n> and close?" — Cancel changes nothing; yes ticks every outstanding circle and chooses Closed. A person ticked WHILE Closed is chosen arrives done (the reporter's sequence: no question at all). A new action, or one opened already closed, is unchanged. Each part the question completes records who signed it off, as a circle ticked for someone does | As described |
| 5, Do pressed after Closed | LEAVING CLOSED UNDOES WHAT CLOSING DID: the circles the question (or a tick made while Closed was chosen) completed go back to how they were; a circle ticked by hand stays. Found in the walk: with every part done at Save the action closes by itself whatever state is chosen (`settleFromParts`), so leaving the circles ticked would overrule the person who chose Do | Choice 1 |

**Built 2026-12-14, on dev `v0.104.0-29-g7720ad4`, unreleased.**

- `shared/ui/closingParts.ts` (new, pure): `closeParts`,
  `leaveClosing`, `handPressed`, `closeAllQuestion`. The dialog
  (`shared/ui/actionUi.ts`) asks through its own `confirmBar`; the form
  gains `closing(on)` and `fresh()`. Closed is never disabled.
  `settleFromParts` and `holdOpenUntilAllParts` are unchanged: at Save,
  Closed makes every part done and records who signed each off
  (`mergeAssignees`, as it always did for a new action).
- **Not covered by the walk, built and told to Ben.** A circle
  un-ticked BY HAND while Closed is chosen sends the state to Do and
  leaves the other circles as closing ticked them (the press is a
  statement about that one part; pressing Do is the change of mind).
- **A correction to the walk.** A NEW action with two or more people
  could not be raised as Closed at all (the button was greyed); I had
  called it unchanged. It now asks: "This raises the action as closed
  for all <n> people. Close it for everyone?"
- Harness (`actiondlg.html`, two new cases): the question, Cancel, yes,
  Do after Closed, a hand un-tick, and the reporter's sequence all
  behave as described. UAT-ACT-008 step 4 reworded; new UAT-ACT-019.
  2,104 tests.
- **Not seen running.** A real save: the sign-off record on each part.

#### Ben's test walk of tranche 3 on dev

| # | Check | Result |
|---|---|---|
| 1 | Closed asks; yes ticks every part; Do puts them back; a hand un-tick keeps the others and goes to Do; saved, each part records who signed it off (issue 5) | Pass 2026-12-14. The hand un-tick behaviour, which the walk had not covered, stands |
| 2 | The reporter's sequence: Closed on an action with nobody on it, then three people ticked — Closed stays and the action saves closed; a new shared action raised as Closed after its own question (issue 5) | Pass 2026-12-14 |

**Both passed. Tranche 3 is built and tested on dev, unreleased.**

### Tranche 4 — issue 6 (walked 2026-12-14)

| Item | Decision | Ben |
|---|---|---|
| 6, two columns | The shared menu gains a column layout (a row of columns, each with its heading and its own scroll). The org menu uses it: Descend left, Switch right, "Browse all…" across the foot; one column where only one list exists; on a narrow screen the columns stack, Descend first. Headings, the tick on the current org and the ⇩ counts are unchanged. Up/Down run through a column and on into the next; Left/Right jump across at the same row | As described |
| 6, the Improvement tab | **Found in the walk: the same menu exists twice** — the Improvement tab's header has its own copy. Decision: BOTH screens, from ONE builder; the two copies become one | Choice 1 |

**Built 2026-12-14, on dev `v0.104.0-34-gab52163`, unreleased.**

- `app/src/menu.ts`: a `{ columns: MenuEntry[][] }` entry; each column
  scrolls on its own; Left and Right jump across at the same row; a
  menu with two or more columns is `app-cp-menu-wide`. Below 560 px the
  columns stack, first one first (CSS only).
- `app/src/orgMenu.ts` (new, pure): `orgMenuEntries` — Descend, then
  Switch, as columns when both exist, else one list; "Browse all…"
  under both. Priorities and Improvement both call it.
- Harness, Priorities at Weipa: two columns of 210 px side by side, the
  tick and the ⇩ count in place, "Browse all…" across the foot, the
  keys as described. UAT-PRI-047. 2,108 tests.
- **Not seen running.** The Improvement tab's menu (no harness runs
  it); the stacked layout (Priorities at a phone's width has another
  header with no ▾ menu, so there was nothing to open); a long Switch
  list scrolling on its own.

#### Ben's test walk of tranche 4 on dev

| # | Check | Result |
|---|---|---|
| 1 | Descend and Switch side by side on Priorities and on Improvement; one column at a company; three other menus unchanged (issue 6) | Pass 2026-12-14. The Improvement tab's menu first seen running here |

**Passed. Tranche 4 is built and tested on dev, unreleased.** The stacked layout on a narrow screen is unseen.

### Tranche 5 — issue 1 (walked 2026-12-14)

| Item | Decision | Ben |
|---|---|---|
| 1, the rules | The one list component, mounted for a priority. Add: whoever may edit the priority. Remove: whoever may edit it removes any; anyone else only their own. Open: whoever sees it. An org holding it as written sees the same attachments and cannot add. A customised copy starts with none. Saves at once, not with the Details tab's Save. **Found in the walk:** nothing removes an action's or an initiative's attachments when the parent is deleted; a priority has a Delete, so ITS attachments go with it | As described |
| 1, where it sits | The DETAILS TAB, in the right column under Sub-pillar, AND a "📎 n" chip in the popup's header, shown at zero, which opens Details. Not a ninth tab | Choice 1 |
| 1, the initiative's chip | Shows at zero ("📎 0"), opens the details pane's attachments as now (settled in the review) | Settled |

**Built 2026-12-14, on dev `v0.104.0-38-g8413311`, unreleased.**

- `AttachmentParentKind` gains "priority"; `parentKindOf` reads a
  stored kind. `attachments/prioritySlot.ts` mounts the one list. The
  popup (`priorities/lifecycle.ts`) mounts ONE block as it opens, so
  the header's chip has its count, and moves it into the Details tab's
  right column (the form there is rebuilt after a save).
  `removeAttachmentsOf` (`store/attachments.ts`), called by
  `deletePriority` after the row has gone.
- The initiative's chip (`improvement/boardHeader.ts`) is no longer
  hidden at zero.
- Harness, Priorities: the chip reads "📎 0"; pressed, Details opens
  with the block under Sub-pillar; a link added is listed at once, the
  chip reads "📎 1", and the Details Save is untouched. UAT-PRI-048,
  UAT-IMP-032. 2,111 tests.
- **Not seen running.** A real file upload to a priority; an org
  holding it as written, and one with its own version; a priority
  deleted with a file on it; the initiative's chip at zero.

#### Ben's test walk of tranche 5 on dev

| # | Check | Result |
|---|---|---|
| 1 | A priority takes a link and a file from the Details tab; the chip counts them; they save at once, apart from the Details Save; open and remove work (issue 1) | Pass 2026-12-14. The views of an org holding it as written, and of one with its own version, were not reported on: unseen |
| 2 | An initiative with nothing attached shows "📎 0", which opens the list; a priority with a file on it deletes cleanly (issue 1) | Pass 2026-12-14. Whether the file's row went is not shown by the app and was not read from the table |

**Both passed. Tranche 5 is built and tested on dev, unreleased.**

### Tranche 6 — issue 4 (walked 2026-12-14)

**The trace owed before this walk, and a correction to the review.** I
said nothing under `priorities/` reads an initiative's other
organisations. Wrong: the search was for `alsoOrgs`, and the rule reads
it through `orgsOf`. "A department's part of a priority"
(`priorities/orgPart.ts`, 2026-11-27, report 22 of that round) already
does most of the receiving side: on a page that is not the priority's
owner's, the popup lists the initiatives that are THAT org's — filed
under it, or naming it in "Also shown in" — with "1 of 5 are Gove's"
and a "Show all" switch. The tile's tallies are the whole priority's
(that round's decision). So a peer that accepts as written sees the
shared initiative under the priority with no new code. The one gap: a
peer that makes its OWN version — the initiative is linked to the
original, not the version.

| Item | Decision | Ben |
|---|---|---|
| 4a, 4b, the Organisation card | As settled in the review: no fold, "Other organisations" under the primary org with its chips and the add row in view, Process in a card of its own at the foot | Settled |
| 4c, when a proposal is raised | On saving an initiative with an org NEWLY ADDED to "Other organisations": its PRIMARY priority is proposed there. Nothing is raised when the org holds it as written, has its own version, already has it waiting, is the priority's own org, or sits above it. The save asks first, naming the org, the priority and who decides. If the person saving may approve there it is accepted at once, as written (as a pull is). The record is the one a pull makes, naming who raised it | As described |
| 4c, initiatives that already name other orgs | NEWLY ADDED ONLY: existing ones raise nothing; take the org off and add it again to raise one. (Any save catching up would ask someone fixing a title about links made months ago) | Choice 1 |
| 4c, what the other org sees | The waiting card in the Proposed row reads "Proposed · for the initiative ‹title› · by ‹name›"; the popup's header line adds the same; the "awaiting a decision" chip counts it as it counts a pull; the person saving is offered the Teams message a pull offers. "Driven by this initiative" is DERIVED from the initiative's record each time: nothing stored, no schema. The owner's answers are the existing four | As described |
| 4c, when the owner customises | The initiative that drove the proposal is LINKED TO THE ORG'S VERSION TOO (a second, non-primary link; its primary link stays). Only that initiative; recorded in the initiative's history; the link goes if the version is deleted | Choice 1 |
| 4c, a decline and a withdrawal | Declined: the initiative stays listed at the org and its "Other organisations" is unchanged; the decline shows on the sending side's Cascade tab as a declined pull does; only taking the org off and adding it back raises it again. Withdrawn: taking the org off the initiative while the proposal waits withdraws it, provided no other initiative still drives it there; after acceptance the priority stays. A changed primary withdraws a waiting proposal for the old one and proposes nothing new | As described |
| 4c, the "Other" strip | It was a placeholder, "0 … initiatives arrive with a later update", since before initiatives existed. Now a REAL COUNT WITH THE LIST BEHIND IT: "Other — n initiatives not under a priority on this page"; a click lists them (the shared menu), each opening its board. Counts active initiatives listed at the org that sit under no priority the page shows. Stays off by default (the page's ⋮) | Choice 1 |

**Built 2026-12-14, on dev `v0.104.0-45-g55bfab3`, unreleased.**

- **4a, 4b.** `improvement/initiativeForm.ts`: the fold is gone;
  `renderAlsoOrgs` (always in view, no "none" line, the button reads
  "＋ Add other organisation"); Process is a group of its own, created
  last. The words "Also shown in" on a priority's Initiatives tab
  (`orgPart.ts` `partNone`) read "Other organisations" too.
- **4c, the rules.** `priorities/initiativeProposals.ts` (new, pure):
  `orgsAdded`, `proposalNeeded`, `driversOf`, `drivenWords`,
  `withdrawals`, `otherInitiatives`.
- **4c, the store.** `store/initiativeProposals.ts` (new, loaded on
  demand): `planProposals`, `proposalQuestion`, `raiseProposals`,
  `withdrawProposals`. Called by New initiative (`improvementTab.ts`)
  and Edit details (`editDetails.ts`), the question BEFORE anything is
  written.
- **4c, the receiving side.** `LifecycleCtx.drivers`; the waiting
  card and the popup's line (`drivenWords`); `customiseInto` links the
  drivers to the org's version; the history's words for "proposed" and
  "pulled" name the initiative; `renderOther` is a real count with
  "Show" (the shared menu).
- **Told to Ben, not asked.** Within the priority's own company only
  (the cascade is read per company). The Teams message is offered when
  exactly ONE org is left waiting.
- UAT-IMP-033, UAT-PRI-049, UAT-PRI-050; three older cases reworded
  for "Other organisations". 2,131 tests, 20 of them new.
- **Not seen running.** Everything past the form: no harness has two
  owners. The Process card (the form harness has no hierarchy). The
  "Other" strip with a real count.

#### Ben's test walk of tranche 6 on dev

| # | Check | Result |
|---|---|---|
| 1 | "Other organisations" in view under the primary org, no fold; Process in a card of its own at the foot; the same on a new initiative (issues 4a, 4b) | Pass 2026-12-14. The Process card first seen running here |
| 2 | An edit that adds nothing asks nothing; adding a site asks, Cancel saves nothing; confirmed, the priority is accepted at the second site at once (Ben manages it) and its Initiatives tab lists the initiative as that site's part (issue 4c) | Pass 2026-12-14, the "you manage it" road. The WAITING road — a proposal left for another owner, its card and its message — is unseen: it needs an account that does not manage the second site |
| 3 | The WAITING road, raised under "View as" a plain user: the question names the owner who decides and the message is offered; the Proposed row's card and the popup's line name the initiative; Customise makes the site's own version and the initiative is listed under it, as a second linked priority (issue 4c) | Pass 2026-12-14. Seen from ONE account, through "View as"; Ben did not say whose name the card carried. A second person receiving the Teams message and deciding is still unseen |
| 4 | Two sites added in one save: one question, both raised, no message; a decline leaves the initiative listed and the "Other" strip counts and lists it; an ordinary save asks nothing again; taking a site off withdraws its waiting proposal; the Cascade tab and History record each (issue 4c) | Pass 2026-12-14 |

**All four passed. Tranche 6 is built and tested on dev.** Ben: "Pass, cut the release".

## Non-software actions

| Issue | Action | Owner | Due |
|---|---|---|---|
| 3b | The 2026 Safety sub-pillar's "Ends" corrected in production | Ben | Done 2026-12-14 |
| 2 | Until the release: tell Sue the charter is edited on the board's Charter card by clicking a field, or in Edit details under Details | Ben | With the reply |
| 1 | Tell Sue an action and an initiative already take attachments, and where | Ben | With the reply |
| 3a | Until the release: the 2026 priorities that are finished are completed; the rest are extended | Sue | Before the year change |
| 10 | None. Sue's readout, only if she finds Priorities slow in daily use | Ben | If raised |

## Deferred and declined

| Issue | What | Decision | Revisit trigger |
|---|---|---|---|
| 10 | "Ask for less" on the saved-cards read | Backlog | A readout that names that read as the slowest |
| 10 | Paint the matrix before the tallies and the manager arrive | Declined | First paint over about 2 s in production |
| 10 | Remember the manager between sessions | Declined | With "paint first", never alone |
| 2 | Edit the charter in the popup | Declined | Ben reverses 2026-10-19 |
| 3a | The planned end closes a priority | Declined | Never, without a way to see open work |
| 3b | Ending a pillar by hand also ends its sub-pillars | Left | An Unplaced priority traced to a hand edit |
| 7 | A setting for the years ahead; open-ended years | Left | A company that plans differently |
| 4c | The other organisation's own priorities in the link picker | Left | Asked for |

## Close-out (phase 4, written 2026-12-14 with the release)

Written with the release, as the last two rounds were, and not as a
separate step after Ben's word: every tranche had passed its test walk
when he said "cut the release". `issue-resolutions-2026-12-13.csv`
holds one row for each of the ten reports and an eleventh for report
16 of the 2026-12-08 round, which this round closes. It is read clean
by the app's own import reader (`readAnswers`: no error, 11 rows).

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | Resolved | v0.105.0 | Y, Ben on dev, T5, two of two | None. The chip is in the popup's header as well as the Details tab (walk, choice 1) |
| 2 | Resolved | v0.105.0 | Y, Ben on dev, T1, test 4 | The pencil is on every canvas card's editable fields, not the charter's alone. "Edit charter ↗" only while the primary initiative is active |
| 3 | Resolved | v0.105.0 | Y, Ben on dev, T2, tests 1 and 2 | O2: the waiting priorities are a ROW OF THE DECISION ZONE with simplified cards, not a band at the foot of the matrix. 3b went out on its unit tests: no case exists to look at |
| 4 | Resolved | v0.105.0 | Y, Ben on dev, T6, four of four (the waiting road through "View as") | Smaller than sized: the receiving side was already built (`orgPart.ts`). Same company only. One message offer per save |
| 5 | Resolved | v0.105.0 | Y, Ben on dev, T3, two of two | A hand un-tick while Closed is chosen keeps the others and goes to Do (not walked; told). A NEW shared action can now be raised as Closed, after its own question (the walk had called it unchanged) |
| 6 | Resolved | v0.105.0 | Y, Ben on dev, T4, one of one | The Improvement tab's copy of the menu changed too, from one builder (walk, choice 1) |
| 7 | Resolved | v0.105.0 | Y, Ben on dev, T2, tests 3 to 5 | The Improvement Period filter is NOT stretched to ten years (stated in the walk). Added: an initiative's start year; O1 the Improvement tab on all years; O3 the previous year in every chooser |
| 8 | Resolved | v0.105.0 | Y, Ben on dev, T1, test 3 | None |
| 9 | Resolved | v0.105.0 | Y, Ben on dev, T1, tests 1 and 2 | Added in the walk: stored pictures repaired on read; a PNG that cannot be drawn says so. The unit test checks the style TEXT (no DOM in vitest); the browser's parser runs in `app/harness/pictures.html` |
| 10 | Resolved, no change | v0.104.0 | n/a: it is a measurement | None. Step two of the load is not built |
| 2026-12-08 round, report 16 | Resolved (was Partially resolved) | v0.104.0 | Production's readout, 1.2 s | Closed by report 10 |

### Exceptions

| What | Why it matters | Who |
|---|---|---|
| Stored pictures in PRODUCTION were never seen broken, or seen repaired | The repair is replayed and passed on dev. Whether a closed meeting in production showed card-type names from v0.85.0 to v0.104.0 was never established: Ben did not say what production showed | Ben: one look at a meeting closed since 1 November, after production installs v0.105.0 |
| A priority returning to its column on 1 January | Tests only, with the date set either side. It will first run for real on 2027-01-01 | Ben, on the day: a priority still open and planned to end in 2026 should be in its 2027 column, flagged |
| A second PERSON receiving a proposal and deciding it | Seen from one account through "View as". The Teams message's delivery to another owner is unseen | The first real use in production |
| An org holding a priority as written, and one with its own version, looking at its attachments | Not reported on in the test walk | First real use |
| A charter save the server refuses | No way to make dev refuse one. The message and the put-back are unseen | If it ever happens |
| The org menu stacked on a narrow screen | Priorities at a phone's width has another header with no such menu | Low: Improvement on a phone |
| Rows to read before the CSV is imported | Reports 2, 3 and 5 explain to Sue that the app worked as designed before the change; report 3 tells her the Safety tiles were unplaced by a setting | Ben, before importing |
