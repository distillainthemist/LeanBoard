# LeanBoard Issue Review — 2026-12-17

Export of 2026-12-17 23:09 UTC, 17 issues, app v0.108.0. The first
round run by the revised instructions (`docs/issue-review-prompt.md`,
2026-12-18): two tracks, each issue's design decided once, no walk of a
tranche before building. Reporters are named by initials here.

## Summary

17 issues from four reporters (SV 9, EB 4, LW 2, MD 2). Fifteen were
filed as Bug and two as Idea; read against the code, ONE is a repair
with nothing to choose, one is already in the app, and fifteen are
design gaps, enhancements or reports that need a question first.

| Track | Issues |
|---|---|
| Fix | 16 |
| Design | 15, 17 (moved here by Ben), 12, 10, 11, 1, 8, 9, 6 + 7 (cluster B), 14, 13, 2, 3 + 4 + 5 (cluster A) |
| Close | none |

**Phase 1 answered (Ben, 2026-12-18).** The fix track is approved as
listed (issue 16). Issue 17 is MOVED from Close to Design, on his
direction: "there is an inconsistent handling of messaging - I think the
default/design should never be to auto-message (which review is doing
now), and present the teams and email (with bias to teams) options for
the user to decide whether to use or not." So 17 is no longer "the app
already does it": it is the app-wide rule for telling people, and the
review request's automatic Teams card is the case that breaks it.

## Decision log

| # | ID | Title | Type | Track | Decision | Option chosen | Reason | Release | Status |
|---|----|-------|------|-------|----------|---------------|--------|---------|--------|
| 1 | f0f68a90-fbf9-f111-a2d0-7ced8da2c4f3 | Mark Complete tick circle withing action plan | Design gap | Design | | | | | Planned |
| 2 | 309f9131-f7f9-f111-a2d0-7c1e528a7790 | Archived Initiatives Showing | Defect, unconfirmed | Design (question first) | On hold | | Ben: possibly unclosed initiatives from a prior year; going back to the reporter (2026-12-18) | | On hold |
| 3 | fc531e05-f2f9-f111-a2d0-7c1e528a7790 | Limited functionality to assign an initiative to direct reports | Enhancement | Design, cluster A | | | | | Planned |
| 4 | 3912e0c6-f1f9-f111-a2d0-7c1e528a7790 | Lack of ability to duplicate an initative | New capability | Design, cluster A | | | | | Planned |
| 5 | b50bd89d-f1f9-f111-a2d0-7ced8da2c4f3 | Lack of ability to copy a priority | New capability | Design, cluster A | | | | | Planned |
| 6 | 575e8361-cff9-f111-a2d0-6045bdc4133d | Update comments not showing | Enhancement | Design, cluster B | | | | | Planned |
| 7 | e637d42d-cff9-f111-a2d0-7ced8da2c4f3 | Comments not showing outside of action. | Enhancement | Design, cluster B | | | | | Planned |
| 8 | ddef1e54-cbf9-f111-a2d0-6045bdc4133d | Flagged for Support Visual | Design gap | Design | | | | | Planned |
| 9 | 6427e18e-c9f9-f111-a2d0-7c1e528a7790 | Assigning the 'Who' in an initiative now carrying forward into action | Design gap | Design | | | | | Planned |
| 10 | 8e1ee609-1ef9-f111-a2d0-7ced8da2c4f3 | Edits won't save | Unconfirmed: defect or training | Design (question first) | On hold | | Ben is reviewing it with the reporter (2026-12-18) | | On hold |
| 11 | ca6f9902-fff8-f111-a2d0-6045bdc41cd5 | View as user doesn't work | Defect + enhancement | Design | | | | | Planned |
| 12 | 03834392-f3f8-f111-a2d0-6045bdc41cd5 | Unable to upload to Managed Records library | Design gap | Design | | | | | Planned |
| 13 | 5610255b-f3f8-f111-a2d0-6045bdc41cd5 | Doc control health report shows Doc ID | Design gap + enhancement | Design | | | | | Planned |
| 14 | 1abbabb7-f2f8-f111-a2d0-7ced8da2c4f3 | Adding document roles defaults to both controller and ownwe/approver | Design gap | Design | | | | | Planned |
| 15 | a59d8616-f2f8-f111-a2d0-6045bdc4133d | "Show only approved" to include In Review etc | Design gap | Design | | | | | Planned |
| 16 | 6962a3a2-f1f8-f111-a2d0-6045bdc4133d | Folder tree arrows too small | Design gap with a precedent | Fix | | | | | Planned |
| 17 | 695783e6-e7f8-f111-a2d0-6045bdc4133d | Review request via email | Design gap: messaging is not handled one way | Design (moved from Close by Ben) | | | | | Planned |

## What the code showed at triage

| # | Finding | Where |
|---|---|---|
| 1 | The circle on a card completes the action on one press; pressing it again undoes it. As built | `shared/ui/actionUi.ts` (the circle's titles, about line 1148) |
| 2 | The picker lists only initiatives whose status is "active" (`visibleInitiatives`). Meeting boards of an archived SITE are left out; initiatives of an archived site are NOT. What the reporter saw is not established | `app/src/actions/linkTargets.ts:39`, `:60` |
| 8 | A flagged action shows a small "⚑" after its due date on a card (`supportFlag`); the card's edge keeps its status colour | `shared/ui/actionUi.ts:1309` |
| 9 | The action dialog offers the initiative's people as ticks under Who, whatever their role; Support is a separate line | the reporter's picture; to be read to depth in phase 2 |
| 10 | Three ways to edit a checked-out file: "Edit source ↗" (the browser editor), "Replace content…" and "Download file". Changes made in a downloaded copy are not in SharePoint at check-in. Which one the reporter used is not known | `app/src/docs/viewer.ts:725-731`, `docsScreen.ts:1681` |
| 11 | Nothing under `app/src/docs/` reads "View as": Documents decides by SharePoint standing (controller, owner), not the app's role. The banner still says admin controls are hidden | `app/src/viewAs.ts` and its nine readers, none in `docs/` |
| 12 | `canAddTo` allows working, revision and standard libraries only. A records library receives documents through ingestion alone | `app/src/docs/docsScreen.ts:3554` |
| 13 | "No document ID" is an "info" finding that runs whenever the Document ID column is mapped, used or not | `app/src/docs/model.ts:3493` |
| 15 | "Show only approved" keeps rows whose status is one of the approved labels; a document under revision or review carries another status and drops out | `app/src/docs/docsCards.ts:475-482`, `docsScreen.ts:2638` |
| 16 | The folder tree's arrow is a 10 px glyph in a 44 px button (`.app-docs-caret`); the tick tree in filters, built later, uses 17 px (`button.app-docs-ftree-caret`, v0.100.0) | `app/src/style.css:2539`, `:5958` |
| 17 | The notice panel has "Send by email" beside "Send on Teams" | `app/src/docs/notifyPanel.ts:110` |

## Fix track (approved as a batch 2026-12-18)

| # | Cause | The repair | What the reporter will see | Effort | Risk | Test |
|---|---|---|---|---|---|---|
| 16 | `.app-docs-caret` draws its arrow at 10 px, grey | The folder tree's arrow takes the tick tree's size and colour (17 px, `#3d3a33`); the 44 px press area stays | Arrows in the folder tree that read as arrows | S | L | Open Documents, read the folder tree beside the filters' tree; press an arrow |

## Design decisions

### [a59d8616-f2f8-f111-a2d0-6045bdc4133d] "Show only approved" to include In Review etc (issue 15)

- **Root cause:** the filter asks for rows whose status is an approved
  label (`approvedFilterFor`, `docs/docsScreen.ts`; the same filter in
  `docs/docsCards.ts`, twice, and one count). SharePoint answers each
  person with the newest version they may see: a reader gets the
  published copy (Approved), anyone with draft rights gets the draft
  (Draft, In review), so an approved document under revision drops out
  for controllers, owners, reviewers and approvers.
- **What the code check found:** a revision starts only from Approved
  (`docs/model.ts`, `revise`), and superseded / obsolete can only be
  reinstated, so a row in draft, review or approval with a version of
  1.0 or above is ALWAYS a revision of an approved document (a
  never-approved one is 0.x). Every row already carries
  `_UIVersionString`. The register already drops rows after the feed
  (`keepsByTerm`).
- **Options offered:** 1 keep the row and say what it is; 2 keep the
  row with no mark; 3 a separate count above the list; 4 do nothing.
- **Decided (choice 1 of 2 for this issue):** **option 1** (Ben,
  2026-12-18: "Option 1"; the recommendation).
- **Change:** "Show only approved" means "has an approved version in
  force": approved rows, plus rows in draft / in review / in approval /
  in owner approval whose version is 1.0 or above. Never-approved
  drafts, superseded and obsolete stay out. The row's status cell keeps
  what it shows today and adds "revision of v<major>.0". ONE rule,
  used by the register, both card feeds and the count. The rows a
  server filter cannot tell apart (never-approved drafts) are dropped
  after the feed, by the version the row carries.
- **Out of scope:** what a reader sees (unchanged: the published copy).
- **Test cases:** the reported scenario — an approved document under
  review stays in a controller's list with the filter ticked, marked;
  a new draft never approved stays out; superseded and obsolete stay
  out; a reader's list is unchanged; a documents card shows the same.
- **Decided (choice 2 of 2): what opening such a document shows —
  option 1** (Ben, 2026-12-18: "Option 1"; the recommendation). When a
  person is shown the draft of a revision, a line at the head of the
  viewer's details reads "This is the draft of a revision. v<major>.0
  is the approved version in force." Owners and controllers also get
  "Open v<major>.0 ↗", opened as the History list opens an earlier
  version (`versionUrl`; a new tab; a Word or Excel file downloads,
  SharePoint has no web viewer for old versions). Reviewers and
  approvers get the words without the link, by Ben's rule of 2026-08-13
  (`opts.versionLinks`). Offered and not taken: showing the approved
  copy first with a switch to the draft (needs a probe of whether an
  earlier version can be previewed at all; an extra press for
  revisers); nothing.
- **Affected components:** `docs/docsScreen.ts`, `docs/docsCards.ts`,
  `docs/viewer.ts`, `docs/rows.ts` or `docs/model.ts` (the one rule),
  `docs/registerCells.ts` (the status cell), `docs/uat/documents.md`.
- **Data / schema impact:** none.

### [695783e6-e7f8-f111-a2d0-6045bdc4133d] Review request via email (issue 17) — messaging handled one way

- **Root cause:** no single rule; each feature decided for itself how
  people are told. Three groups found by listing every sender of a
  Teams message or an email:
  - **Sent by itself, as a side effect (about eleven places):**
    Documents — the five hand-over steps (`handsOver`,
    `docs/notifyModel.ts`: submit for review, review complete, submit
    for approval, request revision, approve to the owner;
    `autoSend: "teams"` in `docs/lifecycleCmds.ts`); asking an owner to
    let a reviewer in (`lifecycleCmds.ts`); telling a reviewer they are
    in (`letReviewerIn`, `docsScreen.ts`); the card to people approved
    on behalf of (`lifecycleCmds.ts`); flag for review to the owners
    (`flagDialog.ts`); a tag proposal's answer to its proposer
    (`tagProposals.ts`, approve and decline); an ingestion task to its
    assignees (`ingestionScreen.ts` `messageAssignees`). Admin desks —
    a UAT run to its testers (`uat/settingsTab.ts` `sendCards`); an
    Issues desk reply and an imported answer to the reporter
    (`issues/adminTab.ts` `deliverTeams`, `sendCard`).
  - **Deliberate, Teams only:** the health report's "Teams digest to
    controllers"; the "Tell the others" tick on an action comment
    (`actions/commentTell.ts`).
  - **Offered, Teams and email:** document steps that are not
    hand-overs (`notifyPanel.ts`); the message panel
    (`actions/message.ts` `openMessagePanel`: an action, the
    priorities' steps, assigning a problem, cascaded messages);
    flagging to a sponsor (`improvement/escalate.ts`); reverting a
    stage (`improvement/revertDialog.ts`).
- **Ben's direction (2026-12-18, moving the issue to design):** "the
  default/design should never be to auto-message (which review is doing
  now), and present the teams and email (with bias to teams) options
  for the user to decide whether to use or not."
- **THIS REVERSES his decision of 2026-11-26** (issue review
  2026-11-25, reports 15 and 18, "a review nobody heard of" and "a
  reviewer never told": his choice 2, every hand-over sends its Teams
  card at once). Said to him with the options; the risk that decision
  removed is the subject of the second choice below.
- **Options offered:** 1 the review hand-overs only; 2 every message
  sent as a side effect; 3 option 2 and email on the two Teams-only
  sends; 4 do nothing.
- **Decided (choice 1 of 2): how far the rule reaches — option 2**
  (Ben, 2026-12-18: "Option 2"; the recommendation). Every place in
  the first group becomes an OFFER through the app's one panel, Teams
  first and email beside it; the app never messages by itself. The two
  deliberate Teams-only sends are left as they are until someone asks.
- **Decided (choice 2 of 2): leaving without telling — option 1**
  (Ben, 2026-12-18: "Option 1"; the recommendation). After a step that
  hands work to someone the panel is in front with three buttons:
  "Send on Teams" first, "Send by email", "Don't tell them"; the dialog
  cannot be closed any other way, and its last line says what happened
  ("Nobody was told. It is in their Document tasks."). Steps that hand
  nothing over keep an ordinary Close. Nothing new is stored. Offered
  and not taken: leaving quietly by Close (the fault of 2026-11-26
  back as it was); remembering "not yet told" on the document (a new
  field, ahead of any report).
- **What stands behind it:** a review or an approval is already in the
  person's Document tasks ("Awaiting your review", "Awaiting your
  approval", `docs/docsScreen.ts`), message or no message.
- **Change:** ONE rule for the app — a message is never sent as a side
  effect of another act; it is offered, Teams first, email beside it —
  applied at the eleven places listed above. Where a step has a dialog,
  its own panel (`attachNotifyPanel`); where it has none (answering a
  tag proposal, letting a reviewer in, a UAT run, an Issues desk
  reply), the app's message panel (`openMessagePanel`) opens after the
  act.
- **Out of scope:** email on the health digest and on "Tell the
  others"; remembering whether anyone was told.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — a reviewer without Teams is
  told by email, chosen at Submit for review, and no Teams card goes;
  each of the eleven places sends nothing until a button is pressed;
  "Don't tell them" says so; a step that hands nothing over closes as
  before.
- **Risk:** people used to the automatic card. The done line and the
  three buttons are the countermeasure; the release note must say it.

### [03834392-f3f8-f111-a2d0-6045bdc41cd5] Unable to upload to Managed Records library (issue 12)

- **Root cause:** `canAddTo` (`docs/docsScreen.ts`) allows working,
  revision and standard libraries and refuses every other kind;
  records were never added to it. A record reaches its library through
  ingestion only.
- **What the code check found:** Add document already carries the
  record fields (the dictionary's "record" column set, the dialog's
  sections by library kind). It checks a new file in as a draft minor
  version, and review / approval exist for standard libraries only, so
  a record added the same way would be a draft nothing can publish. By
  the deployment guide general users have Read on records libraries.
  **Not measured:** an add-and-publish against a records library; the
  build starts with a probe on dev.
- **Options offered:** 1 add a record, published at once, for anyone
  SharePoint lets add; 2 add as a draft with a new publish step;
  3 controllers only; 4 do nothing (ingestion).
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation, made on the stated assumption that a record needs no
  approval before readers see it — he did not correct it).
- **Change:** records libraries appear in "Into library" for anyone
  SharePoint lets add there, as working libraries do; the record lands
  as a published version readers can see, by template or by upload,
  with the record fields; the line after adding says "added and
  published".
- **Out of scope:** a review or approval step for records; who has
  SharePoint rights on a records library.
- **Affected components:** `docs/docsScreen.ts` (`canAddTo`, the line
  after adding), `docs/addDocument.ts` (the landing), `docs/sp.ts`.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — "＋ Add document" lists
  Managed Records for a person who may add there, and the record is
  visible to a reader at once; a person without that right is not
  offered it; a standard still lands as a draft.
- **Risk & rollback:** the publish-on-add recipe is unmeasured on a
  records library. If the probe fails, this comes back to Ben as an
  exception before anything is built.

### [8e1ee609-1ef9-f111-a2d0-7ced8da2c4f3] Edits won't save (issue 10) — ON HOLD

- **Asked first (2026-12-18):** how the reporter got the document into
  desktop Word — "Download file", "Edit source ↗" then "Open in desktop
  app", another way, or unknown.
- **Ben: "Let's place this issue on hold, and I'll review with her."**
  No option was offered and nothing is decided. It is NOT built in this
  round unless he comes back with her answer before the build order.
- **What the code check found, for when it resumes:** a person holding
  a revision is offered "Edit source ↗" (`docs/viewer.ts`, the card;
  `editSourceUrl`, `docs/docsScreen.ts`: Word in the browser on the
  SharePoint copy); "Download file" is on the same page for ticked
  document types; the app's check-in checks in whatever SharePoint
  holds and compares nothing. The reporter had a local copy holding her
  changes ("Replace content" with it worked), so her edits were saved
  on her computer, not in SharePoint: that fits a download, or Word
  opening read-only and saving a copy. Confidence in any one cause: Low.
- **Held for the options:** a check-in that changes nothing gives no
  sign.

### [ca6f9902-fff8-f111-a2d0-6045bdc41cd5] View as user doesn't work (issue 11)

- **Root cause:** "View as" swaps the app's role (`viewAs.ts`:
  siteadmin or user, display only, downward only). Documents decides by
  SharePoint standing — the controllers group, the owners and approvers
  pool, the people named on a document (`docs/docsScreen.ts`:
  `meIsController`, `meInPool`, `lifecycleGatesFor`) — and nothing
  under `docs/` reads "View as". The banner (`main.ts`) still says
  admin controls are hidden.
- **Options offered:** 1 "View as user" works in Documents; 2 option 1
  and "View as document owner" for controllers; 3 make the banner
  honest only; 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** while viewing as a user, Documents hides what a reader
  does not get — controller tools, Add document, every owner, approver
  and editor action — at the two points where standing and a
  document's gates are set. Display only, as everywhere else. On the
  Documents tab the banner adds "Documents still lists what your own
  SharePoint rights show".
- **Told to Ben, and for the reporter's answer:** "View as controller"
  is in no option. View as works downward only: a person who is not a
  controller cannot be shown working controller tools (SharePoint
  would refuse each act), and one who is already sees them.
- **Out of scope:** "View as document owner" (offered, not taken);
  changing what SharePoint returns — drafts a real reader would never
  be sent can still appear in the list.
- **Affected components:** `docs/docsScreen.ts`, `main.ts` (the
  banner), `viewAs.ts`; the cards that list documents
  (`docs/docsCards.ts`) to be checked for the same gates.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — a super admin who is a
  controller views as a user and Documents shows no controller, owner
  or add controls, in the list, the viewer and its ⋯ menu; "Exit view
  as" brings them back without a reload; viewing as a site admin is
  unchanged.

### [f0f68a90-fbf9-f111-a2d0-7ced8da2c4f3] Mark Complete tick circle withing action plan (issue 1)

- **Root cause:** the circle completes an action on one press, by
  design (`completeCircle`, `shared/ui/actionUi.ts`), and on an action
  one person holds anyone who can use the board may press it.
- **What the code check found:** UNDOING DOES NOT PUT THE ACTION BACK —
  pressing again calls `reopenAction` (`shared/schema/actions.ts`),
  which sets in-progress / Do whatever the action was before (decided
  for a real reopen, report 21). The circle is one function drawn in
  three places (an action's row in every list, the kanban card, the
  Gantt's list). A shared action is already protected: the circle is
  the viewer's own part and locked to others. The press saves at once
  and the kanban card moves to Done, with nothing said.
- **Options offered:** 1 keep one press with an exact, offered undo;
  2 also ask before completing someone else's action; 3 remove the
  circle from cards (the reporter's request); 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** after a press, a line on the card for a few seconds:
  "Completed. Undo". Undo, or the circle pressed again in the same
  sitting, restores EXACTLY what the action was — status, PDCA state
  (so its column) and each person's part. A reopen later still goes to
  Do / Doing (report 21 stands).
- **Out of scope:** removing the circle; asking before a completion.
- **Affected components:** `shared/ui/actionUi.ts` (`completeCircle`,
  the row), `controls/ActionBoard/editor.ts` (card and Gantt list),
  `shared/schema/actions.ts` (the exact restore, as a pure rule with
  tests). `shared/` and `controls/` are touched: root typecheck.
- **Data / schema impact:** none (the prior state is held for the
  sitting, not stored).
- **Test cases:** the reported scenario — a press by mistake on a card
  in To do, then Undo: the card is back in To do in Plan, nobody's part
  changed; the same from a list row; a completed action reopened the
  next day goes to Doing; an action that needs endorsement, ticked and
  undone, is back as it was; a shared action's own part, ticked and
  undone.

### [ddef1e54-cbf9-f111-a2d0-6045bdc4133d] Flagged for Support Visual (issue 8)

- **Root cause:** the mark is one small "⚑" at the end of a card's
  last line, in the text's grey (`supportFlag`,
  `shared/ui/actionUi.ts`).
- **What the code check found:** the card's left edge already means
  done / overdue / open (`renderKanbanCard`,
  `controls/ActionBoard/editor.ts`); the palette has the protected
  colour Flagged, already used by the dialog's "Flag for support"
  button; the card's top row holds the lock, the "moved" mark and the
  comment count; one function draws the mark everywhere.
- **Options offered:** 1 a clear chip in the Flagged colour; 2 the
  left edge in the Flagged colour (the reporter's request); 3 the chip
  and a "Needs support" filter; 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1."; the
  recommendation).
- **Change:** the small ⚑ becomes a chip "⚑ Support" in the palette's
  Flagged colour (through `paintPaletteColor`), in the top row of a
  card and at the start of a row's marks; the left edge keeps its
  meaning, so overdue and flagged both show.
- **Out of scope:** a filter for flagged actions; the edge's colour.
- **Affected components:** `shared/ui/actionUi.ts` (`supportFlag`, the
  row), `controls/ActionBoard/editor.ts` (the card's top row), the
  control's stylesheet; a stored picture of a card will carry the chip
  (`pictureStyleText.test.ts` covers the stylesheet).
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — an action flagged for support
  shows the chip on its kanban card, in the list and in the Gantt's
  list; flagged and overdue shows the chip and the red edge; unflagging
  removes it; the colour follows the site's palette.

### [6427e18e-c9f9-f111-a2d0-7c1e528a7790] Assigning the 'Who' in an initiative now carrying forward into action (issue 9)

- **Root cause:** the initiative hands the action card one flat list of
  everyone named in any role, the role left off (`assigneesFrom`,
  `improvement/binding.ts`); the dialog draws them alike. Confidence
  High on the cause, Medium on what the reporter expected (the report
  reads two ways; the options covered both).
- **What the code check found:** roles are the template's (names and
  number, `roleLabels`), so "Support" is a role only where a template
  names one; "Support" means a role on an initiative and the helpers
  on an action; a new action needs Who chosen deliberately (Raise
  disabled until then, Ben's rule).
- **Options offered:** 1 say who each person is; 2 also offer the
  initiative's support people under the action's Support; 3 fill the
  action in from the roles; 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** each person's box under Who carries their role on the
  initiative in small words, and the boxes stand in the roles' order;
  nothing is ticked in advance. A person in two roles shows the first.
- **Out of scope:** pre-filling Who or Support from roles.
- **Affected components:** `improvement/binding.ts` (`assigneesFrom`
  carries the role's label), `shared/ui/actionUi.ts` (the Who box),
  `screens/cardEditor.ts` and `priorities/actionsTab.ts` (the two
  hosts), the dialog's phone layout.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — on an initiative with a
  sponsor, an owner and a support person, a new action's Who shows the
  three boxes labelled, in that order, none ticked; a template with
  other role names shows those names; a meeting board's action (no
  initiative) is unchanged.

### [575e8361-cff9-f111-a2d0-6045bdc4133d] Update comments not showing, and [e637d42d-cff9-f111-a2d0-7ced8da2c4f3] Comments not showing outside of action. (issues 6 and 7, cluster B)

- **Root cause:** what was said is shown only where it was said. The
  popup's Commentary tab covers the PRIMARY initiative only
  (`mountPrimaryCommentary`, `priorities/lifecycle.ts`); an
  initiative's row carries no words of any update; an action card
  shows a 💬 count with the last comment in its hover text.
- **What the code check found:** each initiative's row carries the
  TIME of its latest update (`ben_lastupdateat`); the words are in the
  events table, so showing them needs one more read (free to delay on
  the popup, a cost on the Improvement list); actions and their
  comments are already loaded for the popup's Actions tab; the status
  rule's recency setting can define "recent".
- **Options offered:** 1 one "Updates" tab for the whole priority;
  2 words on the rows and cards; 3 both; 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** the Commentary tab becomes "Updates" and covers every
  initiative of the priority: its status, its latest update with who
  and when ("No update yet" where there is none), and under it the
  comments made on its actions within the recency window, newest
  first. The primary initiative keeps adding and editing there; the
  others open their board. Nothing is read until the tab is opened.
- **Out of scope:** words on an initiative's row or an action's card;
  the Improvement list.
- **Affected components:** `priorities/lifecycle.ts` (the tab),
  `improvement/commentaryModel.ts` and `store/initiatives.ts` (one
  read of the latest updates for the priority's initiatives),
  `priorities/actionsTab.ts` (the actions already loaded),
  `docs/help/priorities.md` (the tab's callout changes with it).
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — a priority with several
  initiatives shows each one's latest update and recent action comments
  on one tab; an initiative with no update says so; a confidential
  initiative or action the viewer may not see is left out; the tab adds
  no read until opened (the load readout).

### [1abbabb7-f2f8-f111-a2d0-7ced8da2c4f3] Adding document roles defaults to both controller and ownwe/approver (issue 14)

- **Where it stood:** Ben had already answered the reporter in the
  thread (2026-12-17): deliberate, because a controller carries out
  owner functions including a revision editor; "We will make a change
  so this more explicit."
- **Root cause:** the link is stated only in the Controller box's hover
  text (`screens/settings.ts`, the Users register's Document roles);
  the second box then reads as a tick the person can remove.
- **What the code check found:** THE APP LETS THE PAIRING BE BROKEN —
  unticking Owner/approver for a controller removes them from the
  owners and approvers group while they stay a controller
  (`removeFromGroup`, `docs/groupMembers.ts`); the same is possible in
  the "Members…" dialog under Access control (`openGroupMembers`).
- **Options offered:** 1 show the pairing and lock it; 2 words only;
  3 make the two boxes independent (the reporter's request, against
  Ben's reply); 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Choice 1"; the
  recommendation).
- **Change:** for a controller the Owner/approver box is ticked and
  cannot be changed; on ticking Controller the row says "Also an
  owner/approver, as every controller is."; the locked box's hover says
  "Untick Controller first"; the Members dialog refuses the same
  removal with the same words — ONE rule for both places.
- **Stated to Ben with the options, to be built unless it grows:** a
  person already left as "controller, not owner/approver" shows the
  box unticked with a note "A controller should be an owner/approver",
  and ticking it puts them back. It comes back to him only if it needs
  more than that.
- **Affected components:** `screens/settings.ts`,
  `docs/groupMembers.ts`.
- **Data / schema impact:** none (Entra group membership, as today).
- **Test cases:** the reported scenario — ticking Controller ticks and
  locks Owner/approver and says why; the locked box cannot be unticked
  in the register or in Members…; unticking Controller frees it; a
  person who is a controller outside the owners group is shown and can
  be put right. Hosted, and it writes to Entra: Ben's check.

### [5610255b-f3f8-f111-a2d0-6045bdc41cd5] Doc control health report shows Doc ID (issue 13)

- **Root cause:** "No document ID" runs whenever the Document ID column
  is mapped, used or not (`docs/model.ts`, `noDocumentId`, an "info"
  finding). On the reporter's site no document has a number, so all
  2,000 match.
- **What the code check found:** it is not counted in "documents with
  no warnings"; the column is used elsewhere (Add document offers it
  and checks for a duplicate), so unmapping it is not a fair answer;
  "No document type" is built the same way; the report has a place for
  "check not run" lines (`skipped`); the export is a CSV of nine
  columns with no file kind (`exportCsv`, `docs/healthReport.ts`).
- **Options offered:** 1 a finding true of every document is not a
  finding; 2 remove the finding; 3 a switch in Settings; 4 do nothing.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** an information finding that matches EVERY document
  scanned is left out of the list, and one line in the report's notes
  says so ("No document has a document ID, so that check is not
  shown."); the rule covers "No document type" too. **The export gains
  a "File type" column** (Word, Excel, PowerPoint, PDF, or the file's
  extension) — stated to Ben with the options as having one sensible
  form, and not objected to.
- **Out of scope:** a setting for whether a site numbers its documents.
- **Affected components:** `docs/model.ts` (the health rule, pure, with
  tests), `docs/healthReport.ts` (the notes line, the CSV).
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — a site where no document has
  an ID shows no "No document ID" finding and one note; a site where
  some have one still lists those without; the CSV has the File type
  column; the health card on a board reads the same.

### [309f9131-f7f9-f111-a2d0-7c1e528a7790] Archived Initiatives Showing (issue 2) — ON HOLD

- **Asked first (2026-12-18):** what the reporter saw — initiatives of
  an archived site, initiatives themselves archived, something else, or
  unknown.
- **Ben: "I think it is a case on unclosed initiatives from a prior
  year? Let's go back to the user for clarification."** On hold; no
  option offered, nothing decided, nothing built for it in this round
  unless her answer arrives before the build order.
- **What the code check found, for when it resumes:** the picker lists
  initiatives whose status is Active (`visibleInitiatives`,
  `actions/linkTargets.ts`) and takes NO account of the year — so an
  initiative from a prior year that was never completed or archived is
  listed, which fits Ben's reading. Archived and completed ones are
  left out for everyone; archiving drops the picker's cache at once.
- **Observed, not requested, and NOT being built:** initiatives of an
  archived SITE are not left out of the picker, though that site's
  meeting boards are (`linkTargets.ts`, the test on `archived` is in
  the boards loop only). Told to Ben; his to pick up or leave.

### [fc531e05-f2f9-f111-a2d0-7c1e528a7790], [3912e0c6-f1f9-f111-a2d0-7c1e528a7790] and [b50bd89d-f1f9-f111-a2d0-7ced8da2c4f3] (issues 3, 4 and 5, cluster A) — entering the same things again

- **Read as one piece of work:** three reports in three minutes from
  one person, setting up similar initiatives, probably one a direct
  report. Confidence High that a new initiative always starts from its
  template and never from another initiative; Medium on the reading.
- **What the code check found:** report 5 lists an INITIATIVE's fields
  ("organisation, priorities and people"; a priority has no
  "priorities" field) and was filed one minute before report 4 with
  the same list, so it may be report 4 filed twice. Actions already
  have "Duplicate…" (`onDuplicate`, `shared/ui/actionUi.ts`: the Raise
  dialog filled in, nothing saved until Raise). The New initiative form
  runs from a draft holding every field (`InitiativeDraft`,
  `improvement/initiativeForm.ts`), and an initiative is created in
  one place (`createFromForm`).
- **Options offered:** 1 "Duplicate…" on an initiative; 2 also "Add my
  direct reports" in a role; 3 also "Duplicate…" on a priority;
  4 defer all three.
- **Decided: option 1** (Ben, 2026-12-18: "Option 1"; the
  recommendation).
- **Change:** "Duplicate…" on an initiative's ⋮ menu, for anyone who
  may create one: the New initiative form opens filled in from the
  original — title with "Copy of", description, organisations, linked
  priorities, roles, detail fields, the metrics without their readings.
  Nothing is created until Create. The board, actions, updates and
  history are not copied.
- **For the answers:** 4 resolved; 3 and 5 partly resolved, with a
  question back to the reporter on what is still missing.
- **Out of scope:** adding every direct report to a role; duplicating a
  priority.
- **Affected components:** `improvement/rowMenu.ts`,
  `improvement/boardHeader.ts` (the two ⋮ menus),
  `improvement/improvementTab.ts` (the form's host),
  `improvement/initiativeForm.ts`, `docs/help/improvement.md`.
- **Data / schema impact:** none.
- **Test cases:** the reported scenario — Duplicate on an initiative
  opens the form filled in; Create makes a second initiative with its
  own board from the template and no actions or updates; Cancel makes
  nothing; a person who may not create is not offered it.

## Tranches and order (sent to Ben 2026-12-18 as information)

Every design item is decided or on hold. App-only: no table or column
changes anywhere in the round.

| Tranche | Issues | Why together |
|---|---|---|
| 1 | 16 (fix), 13, 14, 11 | Small Documents and Settings changes, each in its own file |
| 2 | 15 | The approved filter: one rule read by the register, the cards and the viewer |
| 3 | 1, 8, 9 | The action card and dialog (`shared/` and `controls/`) |
| 4 | 6 + 7, and 3 + 4 + 5 | The priority's Updates tab; Duplicate on an initiative |
| 5 | 12 | Adding a record: starts with a probe on dev |
| 6 | 17 | The messaging rule, at eleven places; the largest, and mostly hosted checks |

On hold, not in any tranche: 10 and 2 (both waiting on their reporters).

## Build and test, by tranche

### Tranche 1 — issues 16, 13, 14, 11 (built 2026-12-18)

- **Changed since the decision:** nothing that needed Ben. Building
  started with the build-order message, as the revised process says.
- **Built:**
  - **16.** `.app-docs-caret` (`app/src/style.css`): the arrow at
    17 px in `#3d3a33`, the filter tree's own; the 44 px press area
    unchanged.
  - **13.** `addUnlessUnused` in `controlHealth` (`docs/model.ts`): a
    "no value in this column" finding true of every document scanned
    is one "Not checked" line. `fileKindOf` (`docs/rows.ts`) and a
    "File type" column in the CSV (`docs/healthReport.ts`).
  - **14.** `docs/groupRule.ts` (new, pure): `poolBox`, `mayLeavePool`
    and the four lines of words. The Users register locks a
    controller's Owner/approver box and says why as Controller is
    ticked (`screens/settings.ts`); the Members dialog greys Remove for
    a controller; `removeFromGroup` (`docs/groupMembers.ts`) refuses it
    whichever road asks.
  - **11.** `asUser` in `docs/docsScreen.ts`, read live: `docAdmin()`,
    `inPool()`, `superHere()`, `roleHere()`, `permsOf()` over
    `docs/readerPerms.ts` (new, pure), and `lifecycleGatesFor`. A line
    under the title while it holds; the screen repaints when View as
    changes, with no reload.
- **Differs from the decision** (details, none needing him):
  - 11: the sentence is under Documents' own title, NOT in the top
    banner — the banner is drawn by the shell, which stands 778 bytes
    under its size ceiling. "＋ Add document" is not hidden outright: a
    general user may add to working libraries, so it offers those and
    nothing else.
  - 13: the "true of every document" rule is applied to the two "no
    value" findings (document ID, document type), not to every
    information finding: an unreadable review date on every document
    is a real fault and must still show.
  - 14: in the Members dialog the refusal ends "Remove them from
    Document controllers first", there being no box to untick.
- **Not seen running:** ALL of it — Documents needs SharePoint, and the
  group ticks write to Entra; dev has no harness for the register. The
  rules are unit-tested (the health rule, the file kinds, the pairing,
  a reader's rights): 13 new tests, 2,448 in all.
- UAT-DOC-146, 147, 148; UAT-SET-043.
- **On dev 2026-12-18:** `v0.109.0-20-g1aa3aa78`, the push log reading
  "App pushed successfully". Test walk with Ben, one test a message.

| # | Test | Result |
|---|---|---|

**Ben, 2026-12-18, at the first test of tranche 1: "Can you complete all
tranches and then just have one big round of testing please."** So for
this round the tranches are built one after another with no test walk
between them, and ONE test walk follows the last, on one dev build. The
table above stays empty until then. (The revised instructions say a
test walk after each tranche; whether this becomes the rule is asked of
him at the end of the round, not assumed.)

### Tranche 2 — issue 15 (built 2026-12-18)

- **Changed since the decision:** nothing that needed Ben.
- **Built:** `docs/inForce.ts` (new, pure): `kindOfStage`,
  `kindOfLabel`, `majorOf`, `revisionOf`, `inForce`, the two lines of
  words, `historyUrl`. The register asks SharePoint for the approved
  AND the working statuses (`approvedFilterFor`) and keeps a working
  row only as the revision of an approved document
  (`applyNonCurrent`, on every road rows arrive by, the count
  included, which now reads the version too). The status cell says
  "revision of v2.0" (`statusCellFor`, `docs/registerCells.ts`; list
  and phone cell). The documents card follows the same rule
  (`docs/docsCards.ts`). The viewer's line and "Open v2.0 ↗"
  (`docs/viewer.ts`); `versionUrl` now forms its address through
  `historyUrl`, so there is one copy.
- **Differs from the decision:** I told Ben the filter is built in four
  places. Two of them are the "review due" lists, approved-only on
  purpose ("a mid-revision standard has no periodic review to chase"):
  those stay. Two feeds changed.
- **Limits, known:** the mark is in the STATUS cell, so a chosen column
  set without Status does not show it (the row is still listed). The
  field interface is unchanged: it serves readers, who are sent the
  published copy.
- **Not seen running:** all of it (SharePoint). In particular that a
  person with draft rights is sent the draft's status and a version
  such as 2.1 on the row — the whole rule stands on it; read from the
  code and the architecture page, not measured.
- UAT-DOC-149, 150. 10 new tests; 2,458 in all.

### Tranche 3 — issues 1, 8, 9 (built 2026-12-18)

- **Changed since the decision:** nothing that needed Ben.
- **Built:**
  - **1.** `TickState`, `tickStateOf`, `restoreTick`
    (`shared/schema/actions.ts`, pure): everything a press of the
    circle can change, taken before the press and put back exactly.
    `completeCircle` (`shared/ui/actionUi.ts`) remembers it for the
    sitting (ten minutes, in memory, used once) and offers "Completed.
    Undo" for seven seconds; the circle pressed again with something
    remembered restores, with nothing remembered reopens into Do as
    report 21 decided. The same for a person's own part of a shared
    action.
  - **8.** `supportFlag()` is a chip "⚑ Support" in `--ltk-flag` (the
    site's Flagged colour, already handed to the toolkit by
    `flagColour.ts`); in the top row of a kanban card, first among a
    row's marks, beside the dates in the Gantt's list. The left edge is
    untouched.
  - **9.** `assigneesFrom` (`improvement/binding.ts`) carries each
    person's role, in the initiative's own words and the roles' order;
    `Person.role` (`shared/schema/people.ts`); the Who box shows it
    (`.ltk-who-role`).
- **Differs from the decision:**
  - 1: the "Completed. Undo" line FLOATS where the circle was pressed;
    it is not drawn on the card. A kanban card moves to Done as it
    completes — and where a card hides completed actions it leaves the
    board altogether — so a line on the card would go with it.
  - 9: the role shows on the boxes of an initiative's OWN board (the
    reported screen). On a priority's Actions tab the people come from
    several initiatives and a person's role differs between them, so
    the boxes there carry none. The sign-off boxes of a saved shared
    action carry none either.
- **Seen in the harness, by pictures and presses**
  (`actionboard.html`): a press on a To do card, the line under where
  the circle was, the card gone from the board (that harness hides
  completed actions — the trap exactly); Undo, and the card back first
  in To do, in Plan; an action flagged from its dialog, the purple chip
  in the card's top row with the red overdue edge kept, and first among
  the marks of its row in List.
- **Not seen running:** the role on a Who box (the harness has no
  initiative behind its card); a shared action's part undone; an action
  awaiting endorsement undone; the chip in a site's own Flagged colour;
  the hub's My day list.
- `docs/help/shared.md`: the circle's callout says Undo. UAT-ACT-020,
  021, 022. 8 new tests; 2,466 in all. Root typecheck run (`shared/`,
  `controls/`).

### Tranche 4 — issues 6 + 7, and 3 + 4 + 5 (built 2026-12-18)

- **Changed since the decision:** nothing that needed Ben.
- **Built:**
  - **6 + 7.** The popup's tab reads "Updates" (its key is still
    `commentary`, so a remembered tab opens it) and shows whenever the
    priority has an initiative. `priorities/updatesTab.ts` (new, loaded
    with the tab) and `priorities/updatesModel.ts` (new, pure:
    `windowStart`, `recentComments`, `actionsOf`, `updatesOrder`). The
    primary's block is the commentary it always had, with add and edit;
    each other initiative follows with its state's colour on the edge,
    "Open board ↗", and its latest update from ONE read
    (`latestUpdatesOf`, `store/initiatives.ts`: a dozen initiatives a
    question, asked only when the tab opens); under each, the comments
    made on its actions within the status rule's recency days, four
    shown and "Show n more".
  - **3 + 4 + 5.** `improvement/duplicate.ts` (new): `duplicateDraft`
    (pure) and the hand-off (`handDuplicate`, `takeDuplicate`).
    "Duplicate…" on the row's ⋮ (the Improvement list and a priority's
    Initiatives tab share the one menu) and on the board's ⋮. The
    Improvement tab's create flow opens the form filled in, on the
    original's own template where that is still active, else after the
    picker; `createFromForm` makes it, as for any initiative.
- **Differs from the decision:** none of substance. The copy's start
  year is the year in view (else the current one), not the original's.
- **Worth knowing:** the priority popup GAINED two help callouts, so
  the dot comes back on its "?" for everyone, once — the first live
  case of that rule. A metric linked to a value driver is copied with
  its link, so the copy shows the driver's readings, which belong to
  the driver and not to either initiative.
- **Seen in the harness, by pictures and presses:** the Updates tab on
  a priority with one initiative (its red edge, "＋ Add update", "No
  commentary yet"); "Duplicate…" in a row's ⋮ menu and the create flow
  opening from it — at the template PICKER, because the harness seeds
  no active template.
- **Not seen running:** another initiative's block and its latest
  update; "Said on its actions"; the create form FILLED IN; Duplicate
  from a board and from a priority; any of it hosted.
- `docs/help/priorities.md` (two callouts, the tab's note, the row
  menu's words), `docs/help/improvement.md`. UAT-PRI-063, 064 and five
  older cases reworded for the tab's name; UAT-IMP-038. 13 new tests;
  2,479 in all.

### Tranche 5 — issue 12 (built 2026-12-18)

- **The probe was not run, and why.** The decision said the build
  starts with a probe on dev. A probe needs SharePoint, which I cannot
  reach, and Ben has asked for one test round at the end. So this is
  built on the recipe the Approve step ALREADY uses and has had
  measured on standards — a MAJOR check-in, then
  `publishReaderFacing` where the library runs content approval — and
  its test in the round (UAT-DOC-151) is the probe. If SharePoint
  refuses the publish on a records library the app says "PENDING",
  nothing is lost, and it comes back to Ben.
- **Built:** `addRidesSharePoint` and `landsPublished`
  (`docs/readerPerms.ts`, pure). `canAddTo` (`docs/docsScreen.ts`)
  offers a records library to whoever SharePoint lets add there.
  `docs/addDocument.ts`: a record is checked in MAJOR and published;
  the register's line says "added and published", or "PENDING".
- **Added beyond the decision's words, because "published at once"
  needs them** (told to Ben with the tests): a record is written with
  the APPROVED status and with TODAY as its effective date, where the
  library carries those columns — as Approve stamps a standard. Left
  as a draft-status record at version 1.0, it would have read as "the
  revision of an approved document" under tranche 2's rule.
- **Not seen running:** all of it. This is the item most likely to
  need a second pass.
- UAT-DOC-151. 3 new tests.

### Tranche 6 — issue 17 (built 2026-12-18)

- **Changed since the decision:** nothing that needed Ben.
- **Built — the rule, in three forms:**
  - inside a dialog: `attachNotifyPanel` (`docs/notifyPanel.ts`) never
    sends by itself; `mustChoose` adds "Don't tell them" and reports
    the answer, so the caller can hold its Close;
  - after an act with no dialog: `offerToTell` (`app/src/tell.ts`,
    new) onto the app's one message panel (`actions/message.ts`),
    whose two buttons now read "Send on Teams" and "Send by email" as
    the document panel's do;
  - one message a person: `tellChoice` (`tell.ts`).
- **Built — the eleven places:**

| Place | Now |
|---|---|
| The five document hand-overs (`docs/lifecycleCmds.ts`) | The step's panel must be answered; Close is held until it is. "Don't tell them" reads "Nobody was told. It is in their Document tasks." for a review or an approval (`notToldWords`) |
| Asking the owner to let a reviewer in (same dialog) | A second panel, "Ask the owner to let them in", answered the same way |
| The card to people an approval was made for (same dialog) | A panel, "Tell the person it was approved for" |
| A reviewer let in (`docs/docsScreen.ts`) | Let in at once; then the message panel, "… is let in. Tell them?" |
| A flag raised (`docs/flagDialog.ts`) | The flag's dialog ends on a panel that must be answered |
| A tag proposal approved or declined (`docs/tagProposals.ts`) | The message panel, the decline's holding the reason written |
| An ingestion task's new assignees (`docs/ingestionScreen.ts`) | The message panel after the save |
| A UAT run's testers (`uat/settingsTab.ts`) | The message panel after the run starts, and after people are added |
| An Issues desk reply, and a status change with a message (`issues/adminTab.ts`) | The three answers under the words, one message a person on either road |
| Imported answers (`issues/importAnswers.ts`) | A choice in view before Apply: Teams, email, or nobody |

- **`app/tools/tell-gate.mjs` (new), in `npm run gate` and CI:** only
  the listed files may call a sender. Made to fail on purpose with a
  planted send, and it named the file and the rule.
- **Differs from the decision:**
  - I listed "an ingestion task to its assignees" as one automatic
    send. There are two roads: adding an assignee (automatic, now
    offered) and "Message assignees…", a dialog whose one button sends
    a Teams card. The second is a deliberate press and is left as it
    is, like the health digest.
  - A UAT run's message is ONE message to the testers named, not a
    card each naming that person's personas; their personas are on
    their own UAT tab.
  - The Issues desk asks under the reply and not on the shared panel,
    because each reporter is written to separately.
- **Known and left:** a document step that ends with a WARNING
  (content approval pending) never showed its message panel, before or
  now; the two extra messages are offered there, the step's own is not.
- **Not seen running:** ALL of it. Every one of these needs Teams,
  Outlook and SharePoint. Unit-tested: who an offer is addressed to,
  the words for "not told", which steps are hand-overs.
- UAT-DOC-033 and 104 reworded, two more cases corrected; UAT-DOC-152,
  UAT-ISS-011 and three reworded, UAT-SET-044; eleven cases carry the
  panel's renamed buttons. 5 new tests; 2,487 in all.

**The whole round on dev as ONE build, 2026-12-18** (below).

### The round on dev, and its one test walk

- **On dev 2026-12-18:** `v0.109.0-27-g4d9e8e22`, the push log reading "App pushed
  successfully". Seven gates, both type checks, 2,487 tests, the build,
  `chunk-report: OK` (shell 26,961 bytes of a 27,669 ceiling). App-only:
  no table or column changed.
- **Built in the round:** 16, 13, 14, 11, 15, 1, 8, 9, 6 + 7, 3 + 4 + 5,
  12, 17. **On hold:** 10 and 2.
- **The test walk** (Ben, hosted, one test a message; one round for
  every tranche, as he asked):

| # | Test | Issue | Result |
|---|---|---|---|
| 1 | The folder tree's arrows are dark, clearly arrows, the size and colour of the Filters tree's; a branch folds and opens | 16 | **Pass** 2026-12-18 |
| 2 | The health check leaves out "No document ID" where no document has one and says so in one line; the CSV has a File type column | 13 | **Pass** 2026-12-18 |
| 3 | Ticking Controller ticks and locks Owner/approver and says why; the locked box cannot be unticked in Users, nor the person removed in Members…; unticking Controller frees it. NOT tested: a person already left as "controller, not owner/approver" (dev has none) | 14 | **Pass** 2026-12-18 |
| 4 | Viewing as a user, Documents shows the line under its title, no controller entries, Add document for working libraries only, no owner or controller commands on a document, no version links; "Exit view as" brings all of it back with no reload | 11 | **Pass** 2026-12-18 |
| 5 | With "Show only approved" ticked, an approved document and one under revision are listed, a never-approved draft and a superseded one are not; the one under revision reads its own status and "revision of v2.0"; the count agrees. (What the code read as true is now SEEN: a person with draft rights is sent the draft's status and a version above x.0.) | 15 | **Pass** 2026-12-18 |
| 6 | A person shown the draft of a revision reads which version is in force and opens it in a new tab; an approved document and a new draft show no such line. NOT seen: a reviewer who is neither owner nor controller getting the words without the link (needs a second account) | 15 | **Pass** 2026-12-18 |
| 7 | A press on a To do action in Plan, then Undo: back in To do, in Plan; the circle pressed again in the same sitting does the same; the same on a list row. A shared action's last part was offered as optional — Ben did not say whether he tried it, so it stays NOT seen | 1 | **Pass** 2026-12-18 |
| 8 | A flagged, overdue action shows the "⚑ Support" chip in the site's Flagged colour on its card, first among its row's marks and in the Gantt's list, with the red edge kept; unflagging removes it | 8 | **Pass** 2026-12-18 |
| 9 | On an initiative's Action Plan, each Who box carries the person's role in the roles' order, none ticked; the raised action is the owner's alone; a meeting's people carry no role | 9 | **Pass** 2026-12-18 |
| 10 | The tab reads "Updates"; the primary leads as before; each other initiative follows with its edge, "Open board ↗" and its latest update or "No update yet"; "Said on its actions" lists recent comments; a board opens and Back returns | 6, 7 | **Pass** 2026-12-18 |
| 11 | "Duplicate…" opens the create form filled in from the original, "Copy of …"; the new initiative has its own board with no actions, readings or updates; the original is unchanged; from the board's ⋮ the same form opens and Cancel creates nothing | 3, 4, 5 | **Pass** 2026-12-18 |
| 12 | A records library is offered in Add document; a record added by upload lands published at 1.0 with the Approved status and today's effective date, and the line says "added and published"; a standard still lands a draft. THE PROBE: the publish recipe Approve uses holds on a records library on dev | 12 | **Pass** 2026-12-18 |
| 13 | Submit for review ends on its panel with three buttons and Close held; "Send by email" sends an email and NO Teams card goes; Review complete answered "Don't tell them" says nobody was told | 17 | **Pass** 2026-12-18 |
| 14 | A flag raised ends on "Tell the owners" with three buttons and Close held; a reviewer let in, and a tag proposal approved, each open the message panel after the act. Ben answered "Pass" and did NOT say which of the three parts he reached (B and C each needed data dev may not hold): the flag is taken as seen; **the reviewer let in and the tag proposal are NOT established as seen** | 17 | **Pass** 2026-12-19, in part unconfirmed |
| 15 | The Issues desk's reply and status change ask how to tell the reporter; a UAT run asks how to tell its testers | 17 | **NOT TESTED on dev.** Ben, 2026-12-19: "Test in production." To be tested there, after a release |

**After the walk, 2026-12-19.** Fourteen of fifteen tests passed on dev
(test 14 with two parts unconfirmed). Test 15 was not run on dev: Ben
said "Test in production." That is not, by itself, his word to cut a
release, so he was asked.

**Ben, 2026-12-19: "Cut the release, great work".** Released as
v0.110.0, app-only. Test 15 goes out unseen and is his to run in
production. Close-out (phase 4) follows the release.

## Non-software actions

| ID | Action | Owner | Due |
|---|---|---|---|
| 10 | Ask the reporter how she opened the document in Word (Edit source then Open in desktop app; Download file; another way) | Ben | before the next round |
| 2 | Ask the reporter for the name of one initiative that appeared and should not have | Ben | before the next round |
| 17 | Tell document people that a review request no longer sends a Teams card by itself: they choose Teams, email or nobody | Ben | with the release |

## Deferred and declined

| ID | Reason | Revisit trigger |
|---|---|---|
| 10 | On hold: the cause cannot be told from the report | The reporter's answer |
| 2 | On hold: what the reporter saw is not established | The reporter's answer |

## Close-out (phase 4, written 2026-12-19 with the release)

Released as **v0.110.0** on 2026-12-19 at Ben's word ("Cut the release,
great work"), app-only. Release run 50389789823 green.

| # | ID | Final status | Release | Tested (how) | Deviation from decision |
|---|---|---|---|---|---|
| 1 | f0f68a90-fbf9-f111-a2d0-7ced8da2c4f3 | Resolved | v0.110.0 | Yes: test 7, Ben on dev | The Undo line floats where the circle was pressed, not on the card |
| 2 | 309f9131-f7f9-f111-a2d0-7c1e528a7790 | On hold (CSV: Deferred, a question to the reporter) | — | Not built | — |
| 3 | fc531e05-f2f9-f111-a2d0-7c1e528a7790 | Partially resolved | v0.110.0 | Yes: test 11 | Met through Duplicate; adding all direct reports not built |
| 4 | 3912e0c6-f1f9-f111-a2d0-7c1e528a7790 | Resolved | v0.110.0 | Yes: test 11 | — |
| 5 | b50bd89d-f1f9-f111-a2d0-7ced8da2c4f3 | Partially resolved | v0.110.0 | Yes: test 11 | A priority is not copied; the initiative's Duplicate offered instead |
| 6 | 575e8361-cff9-f111-a2d0-6045bdc4133d | Resolved | v0.110.0 | Yes: test 10 | — |
| 7 | e637d42d-cff9-f111-a2d0-7ced8da2c4f3 | Resolved | v0.110.0 | Yes: test 10 | — |
| 8 | ddef1e54-cbf9-f111-a2d0-6045bdc4133d | Resolved | v0.110.0 | Yes: test 8 | — |
| 9 | 6427e18e-c9f9-f111-a2d0-7c1e528a7790 | Partially resolved | v0.110.0 | Yes: test 9 | Roles shown on the initiative's own board only; nothing pre-filled, as decided |
| 10 | 8e1ee609-1ef9-f111-a2d0-7ced8da2c4f3 | On hold (CSV: Deferred, a question to the reporter) | — | Not built | — |
| 11 | ca6f9902-fff8-f111-a2d0-6045bdc41cd5 | Partially resolved | v0.110.0 | Yes: test 4 | The note is under Documents' title; Add document offers working libraries; "View as controller / owner" not possible |
| 12 | 03834392-f3f8-f111-a2d0-6045bdc41cd5 | Resolved | v0.110.0 | Yes: test 12, the probe | Written as Approved and effective today |
| 13 | 5610255b-f3f8-f111-a2d0-6045bdc41cd5 | Resolved | v0.110.0 | Yes: test 2 | The rule covers the two "no value" findings only |
| 14 | 1abbabb7-f2f8-f111-a2d0-7ced8da2c4f3 | Resolved | v0.110.0 | Yes: test 3 | — |
| 15 | a59d8616-f2f8-f111-a2d0-6045bdc4133d | Resolved | v0.110.0 | Yes: tests 5 and 6 | Two feeds changed, not four |
| 16 | 6962a3a2-f1f8-f111-a2d0-6045bdc4133d | Resolved | v0.110.0 | Yes: test 1 | — |
| 17 | 695783e6-e7f8-f111-a2d0-6045bdc4133d | Resolved | v0.110.0 | The reported scenario: test 13. In part: test 14. NOT tested: test 15 | "Message assignees…" left as a deliberate Teams send; a UAT run sends one message, not a card each |

### Exceptions

| What | Why it is an exception |
|---|---|
| Issues 2 and 10 | Not resolved: on hold. Their CSV rows read **Deferred** with a message that ASKS the reporter the open question. Ben said he would go back to them himself: these two rows need his eye before import, and can be edited or left out |
| Issue 17 | Marked Resolved on test 13 (the reported scenario: a reviewer told by email). Its other places went out with test 15 unrun and two parts of test 14 unconfirmed |
| Issues 3, 5, 9 and 11 | Partially resolved: each message says what was not built and asks the reporter to say if it is still needed |
| The answers import itself | Its "Tell people" choice changed in this release (Teams, email or nobody) and has not been seen: this file's import is its first use |
