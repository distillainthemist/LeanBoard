# LeanBoard Issue Review — 2026-11-30

**The plan document (phase 3), written 2026-12-01.** Source:
`leanboard-issues-2026-11-30.pdf` and `.csv`, 3 reports filed against
production on v0.102.0, with five screenshots. Reviewed by
`issue-review-prompt.md`. The decisions are Ben's, made on 2026-12-01.
Nothing in this document has been built.

## Summary

**Received:** 3 issues — 1 from Ben O'Brien, 2 from a BSL document
controller. All three are about Documents.

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 2 | 1 (with two observed items), 2 |
| Declined for LeanBoard, done elsewhere | 1 | 3 |
| Duplicate / Deferred / Not a software issue | 0 | |

**Causes found:**

1. **The field interface made a request before opening a document
   that the Documents tab does not make, and did not need.** It asked
   SharePoint for the document's whole row, every column, on the belief
   that the viewer needed it for the properties pane. The viewer reads
   the properties itself. The request is the heaviest on the path, and
   when SharePoint is slow it fails (issue 1).
2. **A view holds one library or none, never a set.** Saved with
   several libraries ticked, it records none and reopens with every
   library the person can see (issue 2).

**Planned release:** the next release. App-only, no schema. Older
builds are locked after it (an older build drops a view's set of
libraries when it saves the view).

## Decision log

Issue ids are the Dataverse row ids, exactly as exported.

| # | ID | Title | Type | Decision | Option chosen | Reason | Release | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `60a07725-fdec-f111-84e9-6045bdc4133d` | Field Interface document load | Defect | Build | A: open with the row in hand, as Documents does; plus O1 and O2 | Removes a wasted request and a failure point in one move | next | Planned |
| 2 | `cf3e34f3-5fec-f111-84e9-6045bdc4133d` | UST library auto-selects in saved view | Design gap | Build | A: a view remembers its libraries | Fixes the cause for everyone, not the one symptom | next | Planned |
| 3 | `fdabba25-5fec-f111-84e9-7ced8da2c4f3` | Find ingested documents with embedded links | New capability | Decline for LeanBoard | none | Ben: "Exclude — this is a development task for a specific agent in the production environment" | none | Decided |

## Clusters and systemic causes

No two reports share a cause. Each is traced below.

### Issue 1 — a document will not open from the field interface

**What was reported.** In the field interface, tapping a document
shows "Opening the document…", then a failure. The same document opens
from the Documents tab. The screenshots show the failure text: a `502`
"BadGateway" from the SharePoint connector, on a search result in a
production interface.

**Evidence.**

- The Documents tab opens the viewer with the row it already has
  (`docs/docsScreen.ts` `onRowOpen`): it resolves the library's drive
  (cached after the first open) and opens.
- The field interface (`docs/fieldUi/source.ts` `openDocument`) first
  reads the document's row again — `buildRenderViewXml({ idIn: [id],
  fields: <every available column of the library> })` — and only then
  opens the viewer. On a failure it tries three times, 900 ms apart,
  before saying so.
- That read was added in stage 2 of the field interface on the belief
  that "the list's rows carry only the few columns it shows, so the
  whole row is read first — the viewer's properties then read as they
  do everywhere else". The belief was wrong: the viewer fetches the
  properties pane itself (`docs/viewer.ts`, `itemDetails(site, row)`,
  by the file's unique id).
- A note in `docsScreen.ts` (from Ben's `SPQueryThrottledException`,
  2026-08-02) says a list query touching more than twelve lookup-type
  columns is throttled, and that "every available column" is not
  requestable. Production libraries carry many person and term
  columns; dev's carry few.

**What is and is not known.** At triage I put it down to that throttle
alone. Ben then reported that every document had trouble for a time
and that it now works — which a flat refusal would not do. So the
read is at least slow and load-dependent, possibly also refused on
some libraries. Either way it is the one request the field interface
makes that Documents does not, and it is not needed.

**Confidence:** High that the read is unnecessary and is the only
difference from Documents (code). Medium that it is what failed in
the screenshots: the failure message wraps two requests, and the other
(the library's drive) is also made by Documents, which worked at the
same moment.

### Issue 2 — a saved view reopens with every library ticked

**What was reported.** A view saved with three libraries ticked
(Controlled Docs, Managed Records, Managed Docs) reopens with a fourth,
the UAT library, ticked as well — her own view and the site's alike.

**Evidence.**

- A view records `listId`: one library, or "" (`docs/views.ts`
  `DocView`).
- Saving writes `listId: current?.listId ?? ""` (`docsScreen.ts`
  `currentView`) — `current` exists only when exactly ONE library is
  ticked. With two or more, the view records "".
- Opening a view with "" ticks every library the person can see
  (`docsScreen.ts`, `wantedIds`: `bootView.listId !== "" ?
  [bootView.listId] : allListIds`).
- Her screenshot's subtitle reads "BSL — All libraries" for a view
  she saved with three.

**It is not about UAT.** A person in UAT mode sees one more library
than everyone else, which is how it was noticed. A view of two real
libraries out of three reopens with all three for anyone. "Copy link
to this view" uses the same record and has the same gap.

**Confidence:** High.

### Issue 3 — find documents that link to old libraries

Not reviewed in depth. Ben excluded it at triage: it is a development
task for a specific agent in the production environment, not a
LeanBoard feature. It is answered in the resolution file so the
reporter is not left without a reply.

## Implementation briefs

### [1] The field interface opens a document as Documents does

- **Root cause:** an unnecessary read of the whole row before every
  open.
- **Change:**
  1. `fieldUi/source.ts` `openDocument` opens the viewer with the row
     in hand: the library's drive, then `openDocViewer`. The whole-row
     read is removed.
  2. A document that arrives WITHOUT a row — a scanned document code
     carries only the library and the item number — makes one small
     read for the file's own fields (name, path, unique id), no
     columns.
  3. **O1 — the failure in words.** Where an open still fails, the
     line says what happened ("SharePoint did not answer. Try again in
     a moment.", "You do not have access to this document.", "This
     document is no longer there.") — never the raw reply.
  4. **O2 — the message link asks for less.** `docsScreen.ts`
     `openWorkDoc` (the link in a Teams or email message) reads the
     document's row with every available column and has no fallback.
     It will ask for what a register row carries — the columns on
     show and the few the commands are decided by (status, owner,
     approvers, reviewers, editors) — and, if that read fails, try once
     more with those few alone. The same is done to the one other
     place that re-reads a row with every column (the re-open after
     "Replace content").
- **Out of scope:** changing how the viewer loads its properties;
  keeping documents on the device; the field list's own queries.
- **Acceptance criteria:**
  - Given a list in a field interface, when a document is tapped, then
    the viewer opens with no "whole row" request made first — the same
    requests the Documents tab makes for the same document.
  - Given a library with many person and term columns, then opening
    is no slower and no more likely to fail than in Documents.
  - Given a favourite, a search result and a row from "Other", then
    each opens the same way.
  - Given a scanned document code, then the document opens after one
    small request.
  - Given SharePoint does not answer, then the person reads a plain
    sentence, and trying again works when it is back.
  - Given a message's link, then its document opens as it does today,
    its commands live.
- **Affected components:** `docs/fieldUi/source.ts`, `docs/fieldUi/
  page.ts` (the row a scan hands over), `docs/docsScreen.ts`
  (`openWorkDoc`, the re-open after Replace content), a small pure
  helper for the failure words.
- **Data / schema impact:** none.
- **Test cases:**
  - Unit: the failure words; the fields a message link asks for.
  - The reported scenario, hosted, in PRODUCTION-shaped libraries:
    search an interface, tap the result in the screenshot, and the
    same from a tile's list, "Other" and "My favourites".
  - A scanned document code. A message's link. Replace content, then
    the re-opened viewer.
- **Risk & rollback:** low. The change removes a request. Rollback is
  the previous build.
- **A testing limit:** dev's libraries have few columns, so the
  original failure cannot be reproduced there. The proof is that the
  request is gone (visible in the browser's network list on dev) and
  that production opens documents reliably after the release.

### [2] A view remembers its libraries

- **Root cause:** a view can record one library or none.
- **Change:**
  1. `docs/views.ts`: a view gains `libs`, the list ids ticked when it
     was saved. It is written only when SOME BUT NOT ALL libraries are
     ticked. One library is still `listId`; all of them is still
     nothing — so every existing view and link reads exactly as it does
     today, and a view saved with one or all is stored byte for byte
     as before.
  2. `docs/docsScreen.ts`: saving a view (and "Copy link to this
     view") records the set; opening one ticks the libraries of the
     set that still exist and that the person may see. If none of them
     do, it opens on all libraries and the status line says so. The
     places that deliberately widen a view to all libraries (entering
     Favourites; a library change that carries the view) clear the set
     with `listId`.
  3. A library ADDED after a view was saved is not ticked by that
     view.
  4. **Doc cards** (Q3, Ben: yes): a board's document card built from
     a pasted view follows the view's set (`docs/docsCards.ts`;
     `viewFeed.ts` `CARD_VIEW_PARTS` gains the field as "applied").
  5. The view in words (Settings → Document interfaces → Saved views)
     names the set's libraries.
- **Out of scope:** changing what "all libraries" means for a person
  in UAT mode (option B); repairing existing views — a view saved
  before the release was stored as "all libraries" and stays so until
  it is saved again (Q4, Ben: acceptable; the reporter is told).
- **Acceptance criteria:**
  - Given three of four libraries ticked, when the view is saved and
    reopened, then exactly those three are ticked.
  - Given the same view opened through "Copy link to this view" by
    another person, then the same three are ticked for them (less any
    they may not see).
  - Given a view saved with one library, or with all, then it opens as
    it does today.
  - Given a view whose libraries have all been removed, then it opens
    on all libraries and says so.
  - Given a view saved before the release, then it opens as it does
    today until it is saved again.
  - Given a doc card built from a view with a set, then it lists
    documents from those libraries only.
- **Affected components:** `docs/views.ts`, `docs/docsScreen.ts`,
  `docs/docsCards.ts`, `docs/viewFeed.ts`, `docs/fieldUi/builderTab.ts`
  (the view in words).
- **Data / schema impact:** none. One optional key in a view's stored
  JSON and in a view link.
- **Test cases:**
  - Unit: a view with a set round-trips; one and all are stored as
    before; the rule for which libraries a view opens with.
  - The reported scenario, hosted: tick three, save as her own view
    and as the site's, reopen each, and open each by its link.
  - A doc card from a pasted view with a set.
- **Risk & rollback:** medium-low. Views are read by several screens;
  an older build ignores the set (it opens all, as today) and DROPS it
  if it saves the view — so older builds are locked after the release.
  Rollback is the previous build; views saved meanwhile keep their set
  in storage and simply open on all libraries.

## Non-software actions

| # | Action | Owner | Due |
|---|---|---|---|
| 3 | Build the link-finding agent in the production environment, outside LeanBoard | Ben | not set |

## Deferred and declined

| # | Reason | Revisit trigger |
|---|---|---|
| 3 | Declined for LeanBoard: a separate development task (Ben) | None in LeanBoard. If the agent's findings are to be recorded as linked documents in the app, that would be a new request |

## Observed, not requested

Both taken into the build at Ben's word ("Yes to both").

| # | Seen in | What |
|---|---|---|
| O1 | 1 | The open failure is shown as raw technical text |
| O2 | 1 | The message link's read asks for every column and has no fallback. It opened its document correctly in production (Ben), so this is a precaution, not a repair |

## Answers to the review's questions

| Q | Question | Answer (Ben, 2026-12-01) |
|---|---|---|
| — | Issue 1: every document, or some? | Every document seemed to have trouble (speed-related?); now working OK |
| 1 | Did the message link open its document in production? | Yes, correctly |
| 2 | Bring O1 and O2 in with the fix? | Yes to both |
| — | Issue 3: which libraries, one-off or ongoing? | Excluded: a development task for a specific agent in production |
| 3 | Should a doc card follow a view's set of libraries? | Yes |
| 4 | Existing views stay "all libraries" until saved again — acceptable? | Yes |

Also learnt: the message link of the last round (issue 5 of
`issue-review-2026-11-29.md`) is now confirmed working in PRODUCTION.

## As built (2026-12-01, on dev, unreleased)

### Issue 1

- `docs/fieldUi/source.ts` `openDocument` opens with the row in hand:
  the library's drive, then `openDocViewer`. The whole-row read is
  gone. A row with no file behind it (`uniqueId === ""` and an item
  number — a scanned document code) is read for the file's own fields
  only (`fields: []`).
- **O1** — `docs/openWords.ts` `openFailureWords`: "SharePoint did not
  answer. Try again in a moment." / "You do not have access to this
  document." / "This document is no longer there." / "SharePoint is
  busy…" / a plain fallback. The raw reply goes to the console only.
  The message link's failure line uses it too.
- **O2** — `openWords.ts` `rowFieldsToOpen` and `docsScreen.ts`
  `fieldsToOpen(lib)`: the columns on show plus the ones the commands
  are decided by (status, owner, approvers, reviewers, revision
  editors — the site's and the library's own mapping), only those the
  library carries. `openWorkDoc` (the message link) asks for those,
  and on a failed read once more for the command columns alone. The
  re-open after "Replace content" asks for the same.
- Tests: `openWords.test.ts` (the screenshot's own reply). UAT-DOC-134.

### Issue 2

- `docs/views.ts`: `DocView.libs`; `libsToSave(selected, all)` (one →
  `listId`; all → nothing; some → the set, lower-cased and sorted so
  two views of the same libraries compare equal); `libsToOpen(view,
  available)` (`lost` when the view named libraries and none is
  here). Stored under `ls`, only when it is a set — a view of one
  library or of all is written byte for byte as before.
- `docs/docsScreen.ts`: `currentView()` records it; the boot ticks
  `libsToOpen(...)`; a view whose libraries are all gone opens on all
  and the status line says so after the list is up; the two places
  that widen a view to all libraries clear the set.
- `docs/docsCards.ts`: a card from a pasted view lists from the set;
  `viewFeed.ts` `CARD_VIEW_PARTS.libs = "applied"`.
- `fieldUi/builderTab.ts`: a shared view's line names its libraries.
- Tests: `docsViews.test.ts` ("a view's libraries"). UAT-DOC-135.

### Not seen running

Everything hosted. Issue 1's original failure cannot be reproduced on
dev (its libraries have few columns); what dev can show is that
documents open from every kind of row and that the request is gone.

### Test walk (Ben, on dev `v0.102.0-3-gde1095e`)

The push to dev failed three times on 2026-12-01 (the publish service
timed out over a slow connection from the build machine) and landed on
the fourth attempt. Nothing was called testable until the output read
"App pushed successfully".

| # | Test | Result |
|---|---|---|
| 1 | Issue 2: a view saved with some of the libraries reopens with exactly those, from the menu and from its link | Pass (2026-12-02) |
| 2 | Issue 1: a document opens from a tile's list, a search result, "Other" and "My favourites"; the properties pane fills in | Pass (2026-12-02) |
| 3 | O2 and the scan: the message link with its commands live, the viewer after Replace content, a scanned document code | Pass (2026-12-02) |

Not tested: a doc card built from a view with a set (UAT-DOC-135 step
6), and the failure words (they need a failure). Both go to UAT.

## Close-out (Phase 4, 2026-12-02)

Released in **v0.102.1** on 2026-12-02, at Ben's word ("cut the
release and provide the CSV"). The resolution file is
`issue-resolutions-2026-11-30.csv`: three rows, one per issue id, read
clean by the app's own import reader.

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | **Partially resolved** | v0.102.1 | Y for the change (Ben on dev, walk tests 2 and 3); **N for the fault** — it could not be reproduced on dev | none |
| 2 | Resolved | v0.102.1 | Y — Ben on dev, walk test 1 | none |
| 3 | Declined | none | n/a | none |

**Exception, for Ben.**

| Issue | Why not Resolved | What closes it |
|---|---|---|
| 1 | The change is built and Ben saw every kind of row open on dev. But the reported fault — a gateway error when SharePoint is slow, on libraries with many columns — never happened on dev, and my confidence that the removed request was the one failing is medium, not high. The last round's precedent for "could not be forced on dev" is **Partially resolved**, which keeps the issue in the open queue | Field documents opening reliably in production after the release. Ben is the reporter: when he is satisfied, the row is re-imported as Resolved |

Also owed in UAT: a doc card following a view's set of libraries
(UAT-DOC-135 step 6); the open failure in plain words (UAT-DOC-134
step 4).
