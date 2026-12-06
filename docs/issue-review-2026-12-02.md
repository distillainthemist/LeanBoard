# LeanBoard Issue Review — 2026-12-02

**The plan document (phase 3), written 2026-12-06.** Source:
`leanboard-issues-2026-12-02.pdf` and `.csv`, 6 reports filed against
production on v0.102.0 (one on v0.99.0), with six screenshots. Reviewed
by `issue-review-prompt.md`, one issue at a time. The decisions are
Ben's, made between 2026-12-03 and 2026-12-06. **APPROVED by Ben on
2026-12-06** ("Approve, walk me through the plan as normal"). Each
tranche is walked item by item before it is built; the walk decisions
are recorded under "The walks" below.

**RELEASED as v0.103.0 on 2026-12-06 and closed** — see "Close-out"
at the foot: five built, one not software; report 4 stays Partially
resolved until its download is seen in production.

## Summary

**Received:** 6 issues — 2 from Ben O'Brien (Priorities), 4 from a BSL
document controller (Documents).

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 5 | 1, 2, 3 (with one observed item), 4, 6 |
| Not a software issue | 1 | 5 |
| Declined / Deferred / Duplicate | 0 | |

**Causes found:**

1. **There is no standard for placing a popup.** 29 places in 16 files
   put a menu a few pixels under its button by hand; 3 ask whether it
   fits. Each new menu copied the one before it (issue 2).
2. **A date filter acts on every complete date and rebuilds itself.**
   A year of "2" is a complete date, the year 0002; the pane filters
   and redraws, and the box being typed in is thrown away (issue 3).
3. **A tick in the filter tree has one meaning: this term and all
   under it.** Children under a ticked parent are locked, and "this
   level, no deeper" cannot be asked at all (issue 6).
4. **The viewer shows and saves only the PDF version of a file** — a
   decision of 2026-10-06, and a written requirement (FR-DI-006/007).
   A template is a working file, so the rule fails for it (issue 4).
   The same PDF version is why a wide workbook reads cut off: it is
   the workbook as it would print (issue 5).
5. **A priority has no short public line.** Its Notes field is long,
   private to the overview, and written into by the app (issue 1).

**Reversals of earlier decisions, named so they are deliberate:**

- Issue 4 reverses "PDF version only" (2026-10-06, commit `25780cc`)
  for the document types an admin ticks, and for those types only. It
  is a recorded exception to FR-DI-006/007.
- Observed item O1 corrects a release note: the Modified filter's
  "Custom range" was answered as resolved in v0.77.0 (2026-10-26,
  report 5) and has never applied.

**Planned release:** v0.103.0, **SCHEMA-CARRYING** — one column,
`ben_shortdescription` on `ben_ltkpriority`. Production imports the
solution FIRST, installs the app, then locks older builds (an older
build drops a view's "only" picks and a priority's description box).

**Size:** about 5.5 days in four tranches. Every tranche is walked
with Ben item by item before any of it is built.

## Decision log

Issue ids are the Dataverse row ids, exactly as exported. Numbers are
the PDF's order.

| # | ID | Title | Type | Decision | Option chosen | Reason | Release | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `dbe7000d-73ee-f111-84e9-70a8a5567eb6` | Priorities short description | Enhancement | Build | A: a new field, max 300 characters, with a Description toggle | A real field for a real need; Notes is the wrong field | v0.103.0 | Resolved |
| 2 | `4c3e09f0-f3ed-f111-84e9-7c1e528a7790` | Popups at bottom of screen cutoff | Defect (systemic) | Build | A: one placing rule used everywhere, with a build check | Fixes the cause once and stops it returning | v0.103.0 | Resolved |
| 3 | `1687aff4-40ed-f111-84e9-6045bdc4133d` | Can't type into year filter | Defect | Build | A: keep the box alive, wait for a four-digit year; plus O1 | Removes the cause, adds nothing | v0.103.0 | Resolved |
| 4 | `d2ebe5a9-3ced-f111-84e7-6045bdc41cd5` | How do I download the excel template not as a pdf? | Design gap | Build | A: the source file for ticked document types, published copy only | The filled-in form lives in another system, so a download is the need | v0.103.0 | Partially resolved |
| 5 | `605b883f-3bed-f111-84e7-6045bdc41cd5` | Excel doc preview cuts off the page | Not a software problem | Non-software | A: set the workbook's page layout | The workbook would print cut off too | none | Not a software issue (Ben's test owed) |
| 6 | `47b34703-30e9-f111-84e9-7c1e528a7790` | Multiselect for filters isn't working correctly | Design gap | Build | A: a standard tick tree, with an "only" row | The tree refused what anyone would try | v0.103.0 | Resolved |

## Ben's answers (the questions of phase 2)

| Q | Issue | Answer |
|---|---|---|
| Q1 | 4 | The filled-in risk assessment lives outside LeanBoard, in a different system |
| Q2 | 4 | A tick per document type in Settings; default not downloadable |
| Q3 | 4 | Only the published copy is offered |
| Q4 | 5 | Ben will test the page layout; assumed to work until then |
| Q5 | 2 | A menu that fits neither below nor above stays inside the window and scrolls |
| Q6 | 3 | Yes, fix the Modified custom range in this round |
| Q7 | 3 | Keep its Apply button |
| Q8 | 6 | The new row reads "<Parent> only" — "Procedure only" |
| Q9 | 6 | Under every parent, no query |
| Q10 | 1 | Max 300 characters |
| Q11 | 1 | Tile, the priority's overview and the A3 poster; not the executive summary, messages or pickers |
| Q12 | 1 | It travels with the title on cascade, pull and extend; "Adopt & customise" can change it |
| Q13 | 1 | Shown with objectives too, and a **Description toggle that works like the Objectives toggle** |

## Clusters and systemic causes

- **A — popups (issue 2).** One cause, 26 places. Fixed once by a
  shared placer and held by a build check.
- **B — the viewer's PDF version (issues 4 and 5).** Same mechanism,
  two different answers: 4 is a rule that needs an exception; 5 is the
  document's own print layout.
- Issues 1, 3 and 6 stand alone.

## Implementation briefs

### Issue 2 — popups at the bottom of the screen are cut off

- **Root cause.** Each popup sets `top = button.bottom + 4` and never
  checks the window. `app-cp-menu` has no height limit and no scroll.
  26 of 29 placements: `priorities/prioritiesScreen.ts` (6),
  `docs/docsScreen.ts` (5), `improvement/improvementTab.ts` (3),
  `priorities/lifecycle.ts` (2), `docs/ingestionScreen.ts` (2, one
  half-guarded), and one each in `screens/cardEditor.ts`,
  `screens/board.ts`, `improvement/templateWizard.ts`, `rowMenu.ts`,
  `initiativeForm.ts`, `gantt.ts`, `boardHeader.ts`, `docs/viewer.ts`,
  `docs/fieldUi/page.ts`. Already right: `shared/ui/typeAhead.ts`,
  `docs/fieldUi/popMenu.ts`.
- **Change.** `shared/ui/placePopup.ts`: a pure rule
  (`popupPlace(anchor, size, viewport, align)`) and a thin DOM wrapper
  (`placePopup(pop, anchor, { align })`) that measures after the popup
  is in the page. Below the button if it fits; above if not; if
  neither, the side with more room, pinned inside the window with a
  height limit and its own scroll (Q5). Kept 8px inside the left and
  right edges, aligned left or right as each menu is today. All 26
  places and `popMenu.ts` call it. A new gate,
  `app/tools/popup-gate.mjs`, refuses a hand-set `top` from an
  anchor's `bottom` outside the helper; it joins the gates in
  `CLAUDE.md`.
- **Out of scope.** Dialogs; the Documents filter pane; the type-ahead
  list (it has its own, working rule); three small lists placed by the
  stylesheet (`app-ms-menu`, `app-vd-ac`, `app-ta-pop`) — checked
  during the build and reported, not changed unasked.
- **Acceptance criteria.**
  - Given the last priority tile in a full column, when its ⋮ is
    opened, then every item is on screen and can be clicked.
  - Given a button near the top, when its menu opens, then it opens
    below as today.
  - Given a window too short for the menu either way, when it opens,
    then it sits inside the window and scrolls within itself.
  - Given any source file, when it sets a popup's `top` from an
    anchor's `bottom` by hand, then the build fails.
- **Affected components.** The 16 files above, `shared/ui/`,
  `style.css` (scroll on a height-limited menu), `app/tools/`,
  `CLAUDE.md`.
- **Data / schema impact.** None.
- **Test cases.** The reported scenario (Priorities, last tile, 866px
  high); a register row menu on the last row; the viewer's ⋮; the
  Gantt row menu; the year pill; a phone on its side. Unit tests for
  `popupPlace`: fits below, fits above only, fits neither, near the
  right edge, right-aligned. UAT-PRI-025, UAT-DOC-136.
- **Risk & rollback.** Low to medium: many files, two lines each. A
  menu that measures zero before paint would land wrong — the wrapper
  measures after append. Rollback is the one commit.

### Issue 3 — can't type a year into the date filter (+ O1)

- **Root cause.** `docsScreen.ts`, the date columns in the filter
  pane: `change` calls `setDateFilter` (a load) and `paintPop()` (a
  full rebuild of the pane). The browser fires `change` at the first
  complete date.
- **Change.** A change no longer rebuilds the pane: the chips and the
  column's Clear button are updated in place. The list filters only
  when each filled box holds a year of four digits (a pure rule in
  `filterModel.ts`). **O1:** the Modified filter's "Apply range"
  stops blanking the two dates it has just stored; its Apply button
  stays (Q7).
- **Out of scope.** The other 13 date boxes in the app (checked: none
  rebuilds itself). Making Modified's range instant.
- **Acceptance criteria.**
  - Given the Approval date "from" box, when 01/01/2026 is typed, then
    the cursor stays in the box throughout and the list filters once,
    for 2026.
  - Given a date chosen from the calendar, then the list filters at
    once, as today.
  - Given a custom range under Modified and Apply pressed, then the
    list shows documents modified in that range and the chip says so.
- **Affected components.** `docs/docsScreen.ts`, `docs/filterModel.ts`.
- **Data / schema impact.** None.
- **Test cases.** The reported scenario; clear a typed date; from and
  to together; the Modified range with one side open. Unit tests for
  the year rule. UAT-DOC-137; the 2026-10-26 round's custom-range case
  is corrected to say what it now proves.
- **Risk & rollback.** Low.

### Issue 6 — the filter tree will not untick some types

- **Root cause.** `docsScreen.ts` `filterFromPicks` and `paintTree`: a
  pick always expands to its subtree, and a child under a picked
  parent is drawn ticked and disabled.
- **Change.** In the tick tree of the Documents filter pane:
  children under a ticked parent stay live; unticking one leaves the
  parent part-ticked (the browser's own indeterminate box) and the
  picks become the remaining children plus "<Parent> only"; ticking
  every child and the "only" row again reads as the parent ticked.
  Each open branch has a first row "<Parent> only" (Q8, Q9) that
  matches documents tagged at that level and no deeper. The rules are
  pure functions in `filterModel.ts` (`tickState`, `toggleTick`,
  `idsFor`). A pick gains an "only" marker: on the active filter, on a
  saved view (`views.ts`, one new key on a filter), on a view's link,
  and on a doc card built from a view (`viewFeed.ts`). A chip for it
  reads "Procedure only".
- **Out of scope.** Term lists shown as pills; the organisation tree
  on the left; Settings default filters; field interfaces; the terms
  themselves.
- **Acceptance criteria.**
  - Given Procedure ticked, when Current Best Practice is unticked,
    then Procedure shows part-ticked, the other sub-types and
    "Procedure only" stay ticked, and the list drops only Current Best
    Practice documents.
  - Given only "Procedure only" ticked, then the list shows documents
    typed Procedure with no sub-type, and none with one.
  - Given that state saved as a view and reopened, or opened from its
    link, then the same ticks and the same list return.
  - Given a view saved before this release, then it opens exactly as
    before.
- **Affected components.** `docs/filterModel.ts`, `docs/docsScreen.ts`,
  `docs/views.ts`, `docs/viewFeed.ts`, `docs/docsCards.ts`, `style.css`.
- **Data / schema impact.** No schema. A saved view may carry a new
  key; an older build reads that pick as the whole branch, so older
  builds are locked at the release.
- **Test cases.** The reported scenario (three of six sub-types plus
  plain Procedure); Organisation: a site only, without its
  departments; two levels of part-ticks; search inside the tree while
  part-ticked; view round trip. UAT-DOC-138.
- **Risk & rollback.** Medium: the filter is central to Documents.
  The query itself is unchanged in form (a list of term ids); only how
  the list is built changes.

### Issue 4 — the source file for chosen document types

- **Root cause.** `viewer.ts` `downloadNamed` saves the PDF version
  only (commit `25780cc`). The source's own address is still fetched
  (`presigned().downloadUrl`) and unused for an Office file.
- **Change.** Settings → Documents: on the column with the role
  *Document type*, an editor "Types that may be downloaded" — a tick
  tree of the column's terms, none ticked by default, a ticked type
  covering the types under it. Stored with the column's other
  settings (beside `featured`), by term id. In the viewer, for a
  document whose type is ticked, **Download file** saves the source
  under the document's own name. It is offered only for the published
  copy (Q3): a published major version with the approved status. A
  reader is always served the published copy by SharePoint; a person
  who can see a draft is not offered the file while a draft is
  current. The rule is one pure function with tests
  (`docs/sourceDownload.ts`).
- **Out of scope.** Lists per site or per library; a bulk download;
  fetching the last published version for an editor while a draft is
  current; people whose access is view-only (SharePoint refuses the
  bytes); "Add document" from a controlled template.
- **Acceptance criteria.**
  - Given a fresh install, then no type is ticked and no source
    download is offered anywhere.
  - Given Template ticked and a published .xlsx template open as a
    reader, when Download file is pressed, then
    "<name>.xlsx" is saved and it is the published content.
  - Given the same document with a revision in progress, open as its
    author, then Download file is not offered.
  - Given a document of an unticked type, then only Download PDF is
    offered, as today.
- **Affected components.** `docs/model.ts` (the column's settings),
  `docs/settingsTab.ts` and a small editor, `docs/viewer.ts`, the new
  rule file, `docs/architecture.md`, `docs/bba-dms-gap-analysis.md`
  (the exception to FR-DI-006/007 recorded).
- **Data / schema impact.** No schema: one more key in the Documents
  configuration row.
- **Test cases.** The reported document (Template – Risk Assessment –
  Management of Change) as a reader; a sub-type under a ticked parent;
  a PDF source; the field interface and the phone, which open the same
  viewer. UAT-DOC-139, UAT-SET-030.
- **Risk & rollback.** Low. Nothing changes until an admin ticks a
  type.

### Issue 1 — a priority's short description

- **Root cause.** No field for it. Notes (`ben_notes`, 4,000
  characters) shows only in the overview and the app appends "Kept
  after parent closed: …" to it.
- **Change.** A new column `ben_shortdescription` (text, 300) on
  `ben_ltkpriority`, through `data/schema.mjs`. In the priority
  dialog, a box "Short description" under Statement, with a count and
  a hard limit of 300 (Q10). On the tile, unbolded under the title.
  Also in the priority's overview and on the A3 poster (Q11). It
  travels with the statement on cascade, pull, customise and extend
  (Q12). A **Description** toggle beside Objectives, the same switch,
  kept in the view the same way so a copied link carries it (Q13).
- **Out of scope.** The executive summary, Teams and email messages,
  pickers, the board's priorities card; Notes, which stays as it is;
  rewriting today's long titles (the owners' job).
- **Acceptance criteria.**
  - Given a priority with a description, then the tile shows it in
    plain weight under the bold title, with and without objectives.
  - Given the Description toggle off, then no tile shows one and the
    toggle's state survives a copied link.
  - Given 300 characters typed, then the box takes no more.
  - Given the priority cascaded to a team, or extended to next year,
    then the copy carries the description.
  - Given a priority with no description, then its tile is unchanged.
- **Affected components.** `data/schema.mjs`, the generated service,
  `store/priorities.ts`, `priorities/model.ts`, `dialogs.ts`,
  `prioritiesScreen.ts`, `lifecycle.ts`, `yearChange.ts`,
  `pdfPoster.ts`, `viewLink.ts`, `style.css`,
  `docs/deploy-to-new-org.md`.
- **Data / schema impact.** **One new column.** Deployed to dev with
  Ben's sign-in; the release carries the managed solution.
- **Test cases.** The reported tiles (a delivery priority with a short
  title and a description); 300 characters on a narrow tile; phone;
  the poster. UAT-PRI-026, UAT-PRI-027.
- **Risk & rollback.** Low. **To settle in the walk:** 300 characters
  is about eight lines on a tile at today's width — whether the tile
  shows all of it or a set number of lines with the rest on hover; and
  whether the toggle starts on.

## Non-software actions

| # | Action | Owner | Due |
|---|---|---|---|
| 5 | In the workbook: Page Layout → Orientation → Landscape, and Scale to Fit → Width: 1 page. Check in. The preview and a real print then show every column | The template's author, while it is in revision | With the current revision |
| 5 | Test that SharePoint's PDF version honours that layout (Q4) | Ben | Before the release |

## Deferred and declined

| # | Reason | Revisit trigger |
|---|---|---|
| 5, option B (a link to Excel's own viewer) | It walks around the per-type download rule of issue 4 | Ben's test shows the PDF version ignores the page layout |

## Tranches (each walked before it is built)

| Tranche | Issues | Size | Schema |
|---|---|---|---|
| T1 | 3 with O1, then 2 | 1.5 days | none |
| T2 | 6 | 1.5 days | none |
| T3 | 4 | 1 day | none |
| T4 | 1 | 1.5 days | one column |

## The walks

### Tranche 1 — issue 3 with O1, then issue 2

Walked 2026-12-06, one item and one decision at a time.

| Item | Decision | Ben's choice |
|---|---|---|
| 1. Typing a date (issue 3) | What the list shows while a new date is half typed over an old one | **Keep the last good filter** until the new date is complete |
| 2. Modified custom range (O1) | Whether to reopen the 2026-10-26 report that was answered as resolved | **No** — fix it, and say in the release notes that it did not work before |
| 3. Popups (issue 2) | Placing only, or one shared menu for the whole app | **One shared menu** (choice 2, against the recommendation): every action menu is rebuilt on one builder that places, closes, and takes Escape and the arrow keys. Tranche 1 grows from 1.5 to about 3.5 days, and every menu is retested |

| 4. What the shared menu is | One look for every menu, or keep the three looks | **One look everywhere** — the UI standard's ⋮ menu (`.app-cp-menu`) |
| 5. The three menus with a control inside | A plain shell for them, or reshape them into plain menus | **A plain shell** — the Documents views menu and the initiative form's priority picker keep their insides and take the shared placing, closing, Escape and look, no arrow keys. The initiative board's clipboard fallback becomes the standard "Copy this link" dialog, so that menu is plain. The priority picker as a type-ahead goes to the backlog |

Ben: "Choice 1, build it" (2026-12-06).

**The sort, as read:** 18 plain action menus plus the 2 already placed
correctly (and the board's ⋮ once its fallback is a dialog) go onto
the shared menu; 2 take the shell; 5 are not menus and take the placing
rule only (two filter panes, the Document tasks panel, a tooltip, the
ingestion cell editor); the type-ahead list is untouched.

**A correction to the brief's count:** 29 hand-placed popups; 25 never
check the window, 1 half checks, 3 are right (the type-ahead list,
`fieldUi/popMenu.ts`, the field page's own menu).

**As built (2026-12-06, tranche 1).**

- Issue 3 and O1: `docs/filterModel.ts` (`dateBoxReady`,
  `dateRangeToApply`, `modifiedRangeToApply`), the date boxes no longer
  redraw the pane, a Clear button beside them. UAT-DOC-136.
- Found in the test walk (2026-12-06): a date box let its year run to
  six digits (01/01/202501), as a browser does for a date box with no
  upper limit. `shared/ui/dateYear.ts` gives every date box in both
  apps, cards included, the limit 9999-12-31 as it takes the cursor; a
  box with a limit of its own keeps it. UAT-DOC-136 step 1.
- The rule: `shared/ui/placePopup.ts` — `popupPlace` (pure, eight
  tests) and `placePopup`. Below if it fits; above if it fits there;
  else the roomier side with a height limit; a window too short for
  either side gets the whole window between its margins. A pane with a
  scroller of its own passes it, and the limit lands on the scroller.
- The menu: `app/src/menu.ts` — `openMenu`, `openPopover`, `menuItem`,
  `closeMenus`. One open at a time; a second press of the button, a
  click elsewhere, Escape (spent before a dialog hears it) or Tab
  closes; arrows, Home and End walk; `aria-expanded` and menu roles. A
  popover keeps Tab and the arrows for its controls, and is placed
  again on a resize instead of closing, because a phone's keyboard
  coming up is a resize.
- On the shared menu, 24: Priorities six, the priority popup two, the
  initiative row, the Improvement org and due-date menus, the Gantt,
  the template wizard, the initiative board's ⋮ and its "Add card from
  template" list (which floated mid-window and now opens under the ⋮),
  the ritual board's Live and snapshots menu, the card editor's "more"
  tabs, the Documents row ⋮ and register ⋮, the viewer's ⋯, the two
  Settings lists of Document interfaces, and the field page's two.
- On the shell, 2: the Documents saved views and the initiative form's
  priority picker.
- Placing only, 4: the two filter panes (their body the one scroller),
  the ingestion ready-mark tip and the ingestion cell editor. The cell
  editor keeps its own box and keys and carries the gate's allow mark.
- The Ingestion tasks panel turned out to be a centred panel since
  2026-11-27 that was still handed a top from its button, which pushed
  its foot off a short window. The hand placement is removed; the
  stylesheet places it.
- One look: `.app-docs-menu*` and `.app-menu*` are gone from the
  stylesheet. Rows that are links stay links (Open PDF, the card tabs).
- The gate: `app/tools/popup-gate.mjs`, in `npm run gate`, CLAUDE.md
  and the app's CI. It covers `app/src`, `utility/src` and `shared/ui`.
  **Not covered:** the cards under `controls/` (the meeting scheduler
  places a menu of its own). Left for a later round.
- UAT: UAT-PRI-025 (menus) and UAT-DOC-137 (Documents menus and panes).
  The ids in the briefs above shift by one: issue 6 takes UAT-DOC-138,
  issue 4 UAT-DOC-139 and UAT-SET-030, issue 1 UAT-PRI-026 and 027.
- Seen in the harness: the last tile's menu opens above its button; a
  320 px window gives a menu its own scroll inside the window; the
  field page's menu with its QR code. The Documents screen runs only
  hosted, so its menus, saved views and filter pane are Ben's check.
- Backlog: the initiative form's priority picker as a type-ahead.

**Test walk (Ben, 2026-12-06, hosted on dev):** seven tests, all pass —
UAT-DOC-136 (typing a date; changing a filter that is on; the Modified
custom range), UAT-PRI-025 (the last tile's menu, the reported fault;
keyboard, a short window, the other menus), UAT-DOC-137 (Documents
menus, saved views, the filter pane, the viewer; ingestion and the
field page). One fix in the walk: the four-digit year, dev build
v0.102.1-6-gfc7b150.

### Tranche 2 — issue 6

**The walk (Ben, 2026-12-06), six items:**

1. **Where the tree shows.** A column is a tick tree only past 14
   terms and three levels deep; anything smaller is pills. The
   reporter's Document type is a tree; dev's (13 terms) is pills.
   *Decision:* keep the plan — the tree gets the new behaviour, pills
   stay as they are. The gap ("Procedure only" cannot be asked of a
   small two-level vocabulary) goes to the backlog.
2. **Ticking under a ticked parent.** Sub-types stay live; unticking
   one part-ticks the parent and every level above. *Decision:* a click
   on a part-ticked parent ticks the whole branch; the next clears it.
3. **The "<Parent> only" row.** First row in an open branch, italic,
   with a hover. *Decision:* during a search it shows only where the
   parent's own name matches.
4. **The chip.** The shortest true description. *Decision:* three
   names, then "+ n more", the whole list on hover.
5. **Views, links, doc cards.** One new key on a pick. *Found:* a view
   saved only the FIRST organisation pick. *Decision:* a view saves
   every organisation pick, the first still in its old slot.
6. **Folders pane, phone, tests.** *Decision:* an Organisation chip
   shows only when a pick is an "only" pick — a narrow exception to
   "no Organisation chip" (2026-08-03). A phone names such picks and
   cannot make them.

**As built (2026-12-06):**

- The rules, pure, in `docs/filterModel.ts`: `ticksOf`, `tickStates`,
  `toggleTick`, `picksOf`, `branchIds`, `onlyRowShows`, `pickWords`
  (eleven new tests). Every term has a tick of its own; a parent's box
  reports the ticks under it. What is saved is the fewest picks that
  say it: a whole branch as one pick, as always, and an "only" pick.
- `docsScreen.ts`: the active filter carries `only`; the tree is drawn
  from the ticks (`tickFilter`), pills keep their own rule
  (`toggleFilter`); an "only" pick has an italic pill; the chip reads
  through `pickWords`; the cursor returns to the box pressed.
- `docs/views.ts`: `only` on a pick (`o: 1` in the stored view),
  `orgPicks` (`og`), `viewOrgPicks`, `orgPicksToSave`. A view with one
  whole organisation pick is stored byte for byte as before.
- `docs/docsCards.ts` honours "only" and every organisation pick;
  `fieldUi/builderTab.ts` words them; `phoneRegister.ts` names them.
- **Deviation:** on a chip the "only" pick comes in the tree's order,
  before the sub-types under it, not after them as the walk showed.
- **Found and fixed in passing:** the style rule for "Show all n"
  under a row of pills sat inside another rule and never applied.
- UAT-DOC-138. Documents runs only hosted: unseen running until Ben's
  test walk.

**Test walk (Ben, 2026-12-06, hosted on dev v0.102.1-8-g8a3f431):** six
tests, all pass — sub-terms stay live; the "only" row; a part-ticked
parent and search; the chip; a saved view and its link (every
organisation pick back); a doc card and the phone. UAT-DOC-138.
### Tranche 3 — issue 4

**The walk (Ben, 2026-12-06), six items:**

1. **Where the setting lives.** *Decision:* a section of its own in
   Settings → Documents, "Source file download", after Lifecycle — not
   an icon on the Document type row as the plan had it.
2. **The tree it uses.** The plan described the old tree. *Decision:*
   the standard tree of tranche 2, drawn ONCE (`docs/tickTree.ts`) for
   the filter pane and Settings; tranche 2's tests 1 to 3 are repeated.
3. **The button.** *Decision:* for a ticked type the header's one
   download button reads "Download file"; the PDF stays in the ⋯ menu.
4. **The published copy.** Major version, Approved-stage status, not
   checked out to the person, access not view-only. *Decision:* where
   the type is ticked and the rule is not met, the ⋯ menu lists
   "Download file" greyed, the reason on hover.
5. **How the file is fetched.** *Decision:* the PDF download's two
   steps — fetch and save by name, else the signed address in a new
   tab. The connector road is held back unless the phone app needs it.
6. **Which doors.** *Decision:* all five — register, phone, field
   page, doc card, scanned link — one rule, read from the document's
   own details.

**As built (2026-12-06):**

- `docs/tickTree.ts` (the drawing), `docs/sourceDownload.ts` (the rule,
  thirteen tests), `docs/sourceGate.ts` (the facts),
  `docs/sourceTypesEditor.ts` (the Settings dialog); `SiteColumn.
  sourceTypes` in `docs/model.ts`; the section in `docs/settingsTab.ts`;
  the button, the greyed item and `downloadSource` in `docs/viewer.ts`;
  `itemDetails` returns `termIds` and `version`.
- The exception to FR-DI-006/007 is recorded in
  `docs/bba-dms-gap-analysis.md`.
- **Seen in the harness** (`harness/ticktree.html`): the editor and the
  shared tree — tick a parent, untick a sub-type, the dash upward, the
  click on a part-ticked parent, the reported case, the "only" row in a
  search, Done and the section's line. **Unseen running:** the viewer's
  button and the download itself, which need SharePoint.
- UAT-DOC-139 (reader), UAT-DOC-140 (author), UAT-SET-030. Issue 1
  keeps UAT-PRI-026 and 027.

**Test walk (Ben, 2026-12-06, hosted on dev v0.102.1-10-ga0aeb3c):** six
tests, all pass — the Settings section and its default; tick a type
and save; download the file (the reported case, the first time the
download ran hosted); the greyed item mid-revision and superseded;
other types, a PDF and the other doors, the phone included; the filter
tree again on the shared drawing.

### Tranche 4 — issue 1

**Found before the walk (code check, 2026-12-06):**

- Only "Adopt & customise" makes a copy of a priority
  (`customiseInto`). Cascade, a plain adopt, a pull and "Extend to
  <year>" keep the same row, so the description is there with nothing
  to carry. `yearChange.ts` is not touched.
- On a phone the Priorities tab is the executive summary: there are no
  tiles, and Q11 kept the description out of the summary.
- The A3 poster is ONE page scaled to fit, and prints objectives
  whatever the Objectives switch says.

**The walk (Ben, 2026-12-06), five items:**

1. **The box.** "Short description" under Statement, optional, two
   rows, the count in the label line ("42/300"), no sentence under it.
   *Decision:* one paragraph — Enter does nothing, pasted line breaks
   become spaces; the column is plain text of 300.
2. **The tile.** Plain weight under the bold title, one step smaller,
   muted ink, above the status circles; never on the embedded board
   card. *Decision:* **all of it shows** — no cut, no "…". (Three lines
   was recommended; Ben chose the whole text, which also makes what is
   typed what shows, so the 300 limit stands unqualified.)
3. **The switch.** "Description", just left of Objectives; remembered
   per person per organisation; carried by a copied link, and a link
   made before this release opens with the person's own setting.
   *Decision:* it starts ON.
4. **The overview and the poster.** The overview shows the whole
   description under the title, whatever the switch says.
   *Decision:* the poster FOLLOWS the Description switch — the page is
   scaled to fit, so description length is paid for in the size of
   everything else, and the person printing holds that choice. The
   Objectives switch stays unfollowed by the poster (backlog).
5. **The phone.** *Decision:* Q11 stands — the description is in the
   overview only, one tap on a title. The risk (short titles that lean
   on a description the summary does not show) is watched in use
   (backlog).

**As built (2026-12-06):**

- `data/schema.mjs`: `ben_shortdescription` (text, 300) on
  `ben_ltkpriority`, deployed to dev with Ben's sign-in; the generated
  service regenerated. **The release is schema-carrying.**
- `priorities/model.ts`: `Priority.shortDescription`,
  `SHORT_DESCRIPTION_MAX`, `oneParagraph`, `shortDescriptionCount`;
  `PriorityPrefs.descOffByOrg` (only "off here" is stored).
- `priorities/dialogs.ts`: the box. `priorities/lifecycle.ts`: the one
  copy road carries it; the overview shows it.
- `priorities/prioritiesScreen.ts`: the tile, the switch, the link and
  the poster's feed. `priorities/viewLink.ts`: key `d`.
  `priorities/pdfPoster.ts`: `PosterPriority.description`.
- History reads "properties changed" for an edit that changed only the
  description, as for any edit other than the statement.
- Checked in the harness (`priorities.html`, two seeded descriptions,
  one of 300): tile, switch, box (Enter, paste, limit), save, overview.
- UAT-PRI-026 (org owner), UAT-PRI-027 (viewer).

**Test walk (Ben, 2026-12-06, hosted on dev v0.102.1-12-g2232178):**
seven tests, all pass — the box (count, Enter, a paste, the limit);
the tile and the overview; the switch, remembered per organisation and
after a restart; a copied link; the poster with the switch on and off;
cascade and "Accept & customise"; and where it must not show (the
executive summary, the board's card, the phone) with History's line.
Ben was offered a skip on two steps and named neither as skipped: an
older link (test 4 step 5) and the board's card (test 7 step 2).

## Close-out (Phase 4, 2026-12-06)

**Released as v0.103.0 on 2026-12-06** at Ben's word ("Pass, cut the
release"), SCHEMA-CARRYING. The answers are in
`issue-resolutions-2026-12-02.csv`, one row per report, read clean by
the app's own import reader.

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | Resolved | v0.103.0 | Y — Ben on dev, seven tests | The tile shows the whole description (three lines was recommended). The poster follows the Description switch. Extend and cascade needed no code: they keep the row |
| 2 | Resolved | v0.103.0 | Y — Ben on dev, tranche 1 walk | Went further than planned: ONE shared menu for the whole app, not only one placing rule |
| 3 | Resolved | v0.103.0 | Y — Ben on dev, tranche 1 walk | A four-digit limit on every date box's year was added in the walk. O1 (Modified custom range) fixed as planned |
| 4 | Partially resolved | v0.103.0 | Y — Ben on dev, phone included | A Settings section of its own, not an icon on the type's row. The standard tick tree, drawn once. Partial until the reporter downloads her template in production |
| 5 | Not a software issue | none | N — Ben's test of the page layout is owed | None |
| 6 | Resolved | v0.103.0 | Y — Ben on dev, tranche 2 walk | A saved view now keeps every Organisation pick, found while checking the plan |

**Exceptions:**

| What | Why it matters | Who |
|---|---|---|
| Issue 4 is Partially resolved | Nobody has downloaded a template in production, and a site admin must tick the template's type there first | Ben, then the reporter |
| Issue 5: the page-layout test (Q4) was due before the release and is not done | If SharePoint's PDF version ignores the layout, the answer sent to the reporter is wrong and option B comes back | Ben |
| Two steps offered as skippable were not named either way | An older Priorities link and the board's Priorities card may be unseen hosted | Ben, or UAT-PRI-027 steps 5 and 7 |
| The reporter messages | Four go to a person outside the dev tenant; read them before importing | Ben |
