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
| 2 | 309f9131-f7f9-f111-a2d0-7c1e528a7790 | Archived Initiatives Showing | Defect, unconfirmed | Design (question first) | | | | | Planned |
| 3 | fc531e05-f2f9-f111-a2d0-7c1e528a7790 | Limited functionality to assign an initiative to direct reports | Enhancement | Design, cluster A | | | | | Planned |
| 4 | 3912e0c6-f1f9-f111-a2d0-7c1e528a7790 | Lack of ability to duplicate an initative | New capability | Design, cluster A | | | | | Planned |
| 5 | b50bd89d-f1f9-f111-a2d0-7ced8da2c4f3 | Lack of ability to copy a priority | New capability | Design, cluster A | | | | | Planned |
| 6 | 575e8361-cff9-f111-a2d0-6045bdc4133d | Update comments not showing | Enhancement | Design, cluster B | | | | | Planned |
| 7 | e637d42d-cff9-f111-a2d0-7ced8da2c4f3 | Comments not showing outside of action. | Enhancement | Design, cluster B | | | | | Planned |
| 8 | ddef1e54-cbf9-f111-a2d0-6045bdc4133d | Flagged for Support Visual | Design gap | Design | | | | | Planned |
| 9 | 6427e18e-c9f9-f111-a2d0-7c1e528a7790 | Assigning the 'Who' in an initiative now carrying forward into action | Design gap | Design | | | | | Planned |
| 10 | 8e1ee609-1ef9-f111-a2d0-7ced8da2c4f3 | Edits won't save | Unconfirmed: defect or training | Design (question first) | | | | | Planned |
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

(to be written as each is taken)
