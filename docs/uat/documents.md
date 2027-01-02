# Documents

Personas: reader (any signed-in person), author (contributes to a working library), owner (named owner of a standard), reviewer, approver, controller (document controllers group), superadmin, team (an end-to-end flow run by several people on their own devices — each step names who acts). The production test site needs: two exposed standards libraries and one working library with the site columns mapped (status, owner, approvers, reviewers, revision editors, next review date, importance, document id, organisation, process area, tags, linked documents, management of change), the ingestion library, the three groups, the Organisation / Process / Status / Tags term sets, and a handful of documents in each lifecycle stage.

## Journey 1 — Register and libraries

### UAT-DOC-001 — The Documents tab shows the exposed libraries
persona: reader
modules: docs/docsScreen.ts docs/docsTiles.ts
preconditions: signed in; at least two exposed libraries on the site
steps:
1. Open LeanBoard → Documents.
2. Read the tiles.
expected: one tile per exposed library with its document count; the ingestion and template libraries are not register tiles; the tiles open the register scoped to that library

### UAT-DOC-002 — Open a library and read the register
persona: reader
modules: docs/docsScreen.ts docs/listView.ts docs/registerCells.ts
preconditions: a library with more than 20 documents
steps:
1. Open a library tile.
2. Scroll the list; use the "more" paging at the bottom.
expected: the register lists the documents with Document, status chip, owner and the library's chosen columns; the header and the Document column stay in place while the rest scrolls sideways in a narrow window; paging loads more rows without losing the scroll position

### UAT-DOC-003 — The status line counts and the timing readout
persona: superadmin
modules: docs/docsScreen.ts docs/timing.ts
preconditions: signed in as a super admin
steps:
1. Open a library; watch the Document tasks button while the page loads.
2. Read the status line under the toolbar; hover it.
expected: the Document tasks button reads "Document tasks · …" with a small spinner until the count arrives, then the count; "N documents of M" with "loaded in … · feed … · opened in …" for a super admin only; the tooltip lists every load with its trigger; a plain user sees the count alone

### UAT-DOC-004 — Search by name
persona: reader
modules: docs/docsScreen.ts docs/rows.ts
preconditions: a library with a document whose name contains a distinctive word
steps:
1. Type part of the name in the search box; press Enter.
2. Clear the search.
expected: only matching documents remain, the count follows; clearing restores the full list

### UAT-DOC-005 — Filter by status
persona: reader
modules: docs/docsScreen.ts
preconditions: a standards library with approved and draft documents
steps:
1. With "Show only approved" ticked, open Filters → Status.
2. Click "Show every status"; tick Draft.
3. Tick Approved as well, then clear the filter.
expected: under the approved-only default the Status group says the register shows approved documents only and offers "Show every status" instead of hiding; after it, each tick narrows or widens the list at once; the filter pill shows the chosen values; Clear all removes every filter

### UAT-DOC-006 — Show only approved
persona: reader
modules: docs/docsScreen.ts docs/views.ts
preconditions: a standards library with approved and non-approved documents
steps:
1. Kebab ⋮ → read "✓ Show only approved" (ticked by default).
2. Untick it.
3. Tick it again.
expected: a reader lands with it ticked; a document controller or super admin lands with it unticked (every status); ticked, the register hides drafts, superseded and obsolete documents and the Status group explains itself instead of filtering; a document that leaves the approved stage while ticked (superseded, obsoleted) drops from the list at once with a status line; unticked, every stage shows and Status can be filtered; the choice is remembered for the view

### UAT-DOC-007 — Filter by organisation at a parent level
persona: reader
modules: docs/docsScreen.ts docs/rows.ts docs/sp.ts
preconditions: documents tagged with organisation terms under one parent (a site or department)
steps:
1. Filters → Organisation → pick a parent term (a department with areas under it).
2. Open one of the results and read its Organisation value.
expected: documents tagged anywhere beneath the parent appear, not only those tagged with the parent itself; the pill names the parent; on a browser that has never loaded the tree, the Folders pane paints the viewer's own site branch within a few seconds with "Loading the rest of the organisation…" above it, and the other sites fill in behind "Show other sites" as the walk completes

### UAT-DOC-008 — Filter by document type and process
persona: reader
modules: docs/docsScreen.ts
preconditions: documents tagged with document types and process areas
steps:
1. Filters → Document type → Procedure.
2. Add Filters → Process area → a process.
expected: the filters combine (AND); each pill removes independently; a library that lacks one of the columns is skipped quietly, never "Something refused"

### UAT-DOC-009 — Filter by a person and by "has links"
persona: reader
modules: docs/docsScreen.ts docs/rows.ts
preconditions: documents with different owners; some with linked documents
steps:
1. Filters → Owner → type a name and pick it.
2. Filters → Linked documents → "Has links".
expected: only that owner's documents remain; the links filter then keeps the ones carrying links; the pills read "Owner: X" and "Has links"

### UAT-DOC-010 — Filter by modified date
persona: reader
modules: docs/docsScreen.ts
preconditions: documents modified at different times
steps:
1. Filters → Modified → last 30 days.
2. Custom range: pick a from date and a to date → Apply range.
3. Save the view; reopen it.
expected: the list narrows to the window; the pill names it ("Modified: 1 Oct 2026 – 15 Oct 2026" for the range); either end of the range may be left open; a preset clears the range and the range clears the preset; the range is kept on a saved view; clearing restores the list

### UAT-DOC-011 — Choose and order columns
persona: reader
modules: docs/docsScreen.ts docs/registerCells.ts
preconditions: a library with several available columns
steps:
1. Kebab → Choose columns.
2. Untick one column, tick Version and Flags, drag Document below Modified, Apply.
3. Reload the page.
expected: the register shows exactly the ticked columns in the dragged order, Document where it was placed; "Library" is a row of the chooser like the others (UAT-DOC-117); Version reads "v3.0" (a minor version muted); the choice survives a reload and every later visit — the columns are saved for the person (UAT-DOC-116)

### UAT-DOC-012 — Sort by a column
persona: reader
modules: docs/listView.ts docs/docsScreen.ts
preconditions: any library
steps:
1. Click the Modified header; click again.
2. Click the Document header.
expected: the list sorts ascending then descending with the arrow in the header; name and Modified sort across the whole library, the other columns within the loaded rows

### UAT-DOC-013 — Save, rename and tick a personal view
persona: reader
modules: docs/views.ts docs/prefs.ts docs/docsScreen.ts
preconditions: any library
steps:
1. Set a search, a filter and a column set.
2. Views → Save view… → name it.
3. Change a filter; read the Views menu; Views → Rename… the view; pick it again.
expected: the saved view appears in the menu with ✓ when active; after a change the title reads "View · name · edited"; Rename keeps the view; picking it restores search, filters and columns; the name box in the menu is wide enough to read

### UAT-DOC-014 — Site views for everyone
persona: controller
modules: docs/views.ts docs/docsStore.ts docs/docsScreen.ts
preconditions: signed in as a document controller
steps:
1. Build a view with an organisation filter and a library; Views → "Save for the site".
2. Open the new site view from the Views menu straight away.
3. Sign in as a reader; open Views.
4. As the controller: Update site view, "✎ Rename", "× Delete".
expected: opening the view paints the register with its filters (never a blank register — a view that cannot be applied falls back to the plain register with a line saying why); the title reads "View · name" only while the register still matches the view — clear a filter or click a folder and the title returns to the scope with the crumb "from the view “name” · edited" (Update and Close stay in the Views menu); the site view is listed under "Site views" for the reader, who can pick but not change it; Rename and Delete are labelled on the row, Delete asks first, and the controller's update, rename and delete take effect for everyone

### UAT-DOC-015 — Favourites and Back to libraries
persona: reader
modules: docs/docsScreen.ts docs/prefs.ts docs/favouriteRows.ts
preconditions: any library
steps:
1. Star two documents (★ in the row).
2. Open ★ Favourites.
3. Click "← Back to libraries" at the far right.
expected: Favourites lists the starred documents across libraries, each with the register's columns filled in (status, type, owner, dates — the names show first, the columns a moment later); a favourite renamed since it was starred shows its new name; one whose file is gone, or whose library you can no longer read, is still listed by its name alone; Back returns to the tiles; the star is remembered per person

### UAT-DOC-016 — The register on a phone
persona: reader
modules: docs/phoneRegister.ts docs/docsScreen.ts phoneFold.ts
preconditions: the app open on a phone (or a window under 600 px wide)
steps:
1. Open Documents and read the line under the search box.
2. Press the line. Choose a library, then a status.
3. Press the line again. Search; open a document.
4. Go to another tab and come back to Documents.
expected: step 1 one line says what is on show (for example "All libraries · Weipa"), with "Field interfaces" under it; step 2 the selects open under the line, stay open after each choice, and the line names what was chosen; step 3 they fold away; one stacked cell per document (name, status, owner, modified); search and filters work; the document opens in the viewer; no sideways scroll; step 4 the selects are folded

## Journey 2 — Open and read

### UAT-DOC-017 — Open a document in the viewer
persona: reader
modules: docs/viewer.ts docs/data.ts
preconditions: an approved PDF and a Word document
steps:
1. Open the PDF from the register.
2. Close it; open the Word document.
expected: the PDF renders in the viewer; the Word document shows its preview; the register's scroll position is restored on close; Esc closes

### UAT-DOC-018 — The details pane
persona: reader
modules: docs/viewer.ts
preconditions: a document with owner, approvers, organisation, document id and a review date
steps:
1. Open the document → Details.
2. Read the identity line, the chips and the Properties grid.
expected: the id chip, status chip and the section headings match the library's column sections; dates read in the app's format; owner & approver collapse to one row when they are the same person; the review date's hint reads "in 9 months · every 12 months from the effective date (set by Importance: High)"; Organisation and Process area show the whole path ("Bell Bay › Casting"), the leaf alone only while the term walk loads or when two terms share the name

### UAT-DOC-019 — Versions
persona: owner
modules: docs/viewer.ts docs/data.ts docs/rows.ts
preconditions: a document with several versions; signed in as its OWNER (the Owner column names you) or as a document controller — anyone else sees no open links by design
steps:
1. Open the document → Details → Versions.
2. Click a version's open link.
3. Sign in as a reader who is neither owner nor controller; open the same list.
expected: every version with its label, author, date and comment; open links on versions for the owner or a controller only; the reader sees the list without the links and the line "Open links on versions show for the document's owner and document controllers"

### UAT-DOC-020 — A Restricted View reader
persona: reader
modules: docs/viewer.ts docs/model.ts docs/docsScreen.ts
preconditions: a library where the test reader has Restricted View (no download)
steps:
1. Open an approved PDF as that reader.
2. Look for Download, Open in new tab and the version list.
expected: SharePoint's own viewer shows the document; no download or new-tab road; the current version line stands in for a history that would be refused; nothing errors

### UAT-DOC-021 — Copy link, Download, Share with QR, Open in new tab
persona: reader
modules: docs/viewer.ts docs/docsScreen.ts docs/links.ts
preconditions: any PDF document
steps:
1. Open the document → Copy link; paste it in a new browser tab.
2. Download (in the header, beside Open in new tab): read the saved file's name.
3. Share… → read the permalink and the QR code.
4. ⋯ → Open in new tab ↗.
expected: the pasted link opens LeanBoard on that document; Download saves the file under the document's own name (the viewer frame's own save icon cannot name it — it offers "pdf"); the QR encodes the same link; the new tab opens the file in SharePoint, and its tooltip says to print from there

### UAT-DOC-022 — A permalink opens the document, a view link opens the view
persona: reader
modules: links.ts docs/docsScreen.ts screens/hub.ts
preconditions: a document permalink and a Documents view link (Views → Share view)
steps:
1. Open the document permalink in a fresh browser tab.
2. Open the view link in a fresh browser tab.
expected: the permalink lands on the document with the viewer open; the view link lands on the register with the view's library, filters and "Show only approved" state applied, not the default library

### UAT-DOC-023 — Linked documents and "Show these in the register"
persona: reader
modules: docs/viewer.ts docs/docLinks.ts docs/docsScreen.ts
preconditions: a document with three linked documents in its links column
steps:
1. Open the document → Details → Linked documents.
2. Click one link; from there click one of ITS links; click "‹ Back to …" twice.
3. Back on the first document, click "Show these in the register".
expected: the links are grouped by relationship; a click switches the viewer to the linked document and its header gains "‹ Back to <the first document>", which walks the trail back one step at a time; Esc still closes; opening a document from the register starts a fresh trail; "Show these" scopes the register to exactly those documents with the chip "Linked to: X", every other filter cleared; the chip's × restores the register

### UAT-DOC-024 — Management of change chips
persona: reader
modules: docs/viewer.ts docs/registerCells.ts docs/mocEditor.ts
preconditions: a document whose management-of-change column holds a record with a number and a link
steps:
1. Read the register's MoC column.
2. Open the document → Details → the MoC row; click the chip.
expected: the number reads as a chip in both places; the chip opens the link in a new tab; the tooltip carries the title and date

## Journey 3 — Add, edit and replace

### UAT-DOC-025 — Add a document to a working library
persona: author
modules: docs/addDocument.ts docs/fieldEditors.ts docs/docsScreen.ts
preconditions: a working library the author may contribute to; a file to upload
steps:
1. Open the working library → Add document → By upload → choose the file from your device (the upload folder stays as the second road where one is configured).
2. Leave a required field (the ones with a small red asterisk) empty; read the Add button and hover it.
3. Fill it; Add.
4. (Controller) Make a library column required that is not in the site dictionary; open Add document again.
5. (Controller) Make a dictionary column required through the library's CONTENT TYPE (not the column itself); open Add document again.
expected: the device file goes straight into the library byte-exact (a name already in the library is refused before the upload); a Word, Excel or PowerPoint file is accepted when SharePoint's stored copy differs slightly in size (SharePoint writes the properties into Office files — within 10% or 256 KB), every other type must land at the exact size; Approval status is not a form field — the document lands as a Draft, the lifecycle moves it from there; every required column carries a small red superscript asterisk on its label (no "REQUIRED" word); while one is empty the Add button is disabled and its tooltip reads "Still needed: Owner, Importance", and it enables as they are filled — nothing is written under the button; the document then lands in the library with its properties and opens in the viewer, with the status line saying it was added as a draft, shows when "Show only approved" is unticked, and is submitted for review from its ⋯ menu; in step 4 the form names the library-required column it cannot collect and refuses before creating anything (no checked-out orphan); in step 5 the content-type-required column is marked and held like any other

### UAT-DOC-026 — Add refuses a duplicate name and a duplicate document id
persona: author
modules: docs/addDocument.ts docs/model.ts docs/editProperties.ts docs/ingestionScreen.ts
preconditions: an existing document name and document id in the library; a second standards library carrying a document id
steps:
1. Add document with the same file name.
2. Add document with a different name but the same document id.
3. Add document to the second library with a document id used in the first.
expected: all three are refused before anything is written, each with a plain reason naming the clash ("A document named “X” already exists in this library — last modified by … on …" / "Document ID “X” is already used by “name” in <library>"); the check spans every standards library; a check that could NOT be made (SharePoint refuses the lookup — for example a library past 5,000 items whose Document ID column is not indexed) stops the Add with "The document ID could not be checked in <library> — …" and nothing is created; Edit properties and an ingestion run refuse the same way; a library the person may not read is skipped

### UAT-DOC-027 — Edit properties
persona: owner
modules: docs/editProperties.ts docs/fieldEditors.ts
preconditions: a draft standard you own
steps:
1. Open the document → ⋯ → Edit properties…
2. Change a text field, a date, a taxonomy field and a person field; read the line under Importance.
3. Clear a required field; read the Save button and hover it; refill it; Save.
4. Edit again; change the document id to one another document carries; Save.
expected: Approval status is not in the form (Submit / Approve / Retire move it); the dialog's footer stays pinned while the body scrolls; each editor fits its column type; under Importance a line reads "Sets the review cadence — High: every 12 months. Next review 17 Aug 2027, counted from the effective date 17 Aug 2026." and updates as Importance changes, with a read-only "Next review date · Derived" row beneath it; with a required field empty Save is disabled and its tooltip names it ("Still needed: Owner"); Save then writes the values and the details pane shows them without reopening; the duplicate document id is refused with the clashing document named, and the unchanged id is never re-checked

### UAT-DOC-028 — Cascading organisation and process pickers
persona: owner
modules: docs/fieldEditors.ts docs/model.ts
preconditions: the Organisation and Process area columns mapped
steps:
1. Edit properties → Organisation: pick a company, then a site, then a department.
2. Process area: pick a type, then an area, then a process.
expected: each level offers only the children of the level above; the saved value is the deepest pick; the register and filters read it back

### UAT-DOC-029 — Management of change records
persona: owner
modules: docs/mocEditor.ts docs/fieldEditors.ts docs/model.ts
preconditions: the management-of-change role mapped to a note column
steps:
1. Edit properties → the Management of change rows: add a record with a number, a link typed without https, and what changed.
2. Add a second record; remove the first; Save.
expected: each record is two lines (number and link, then what changed) and not cramped; a scheme-less link is accepted; the register cell shows the records as chips and the details pane shows one row per record — the number linking out, what changed, and the date

### UAT-DOC-030 — Linked documents editor
persona: owner
modules: docs/linksEditor.ts docs/editProperties.ts
preconditions: the linked-documents column mapped; another document to link to
steps:
1. Edit properties → Linked documents → "＋ Link a document…". Read the area that opens. Choose a Relationship, then type part of a document's name in the search under it; use ↓ and Enter to pick. Add a second link.
2. Type a name nothing matches; then press Escape with the list open.
3. Remove a link; Save.
expected: the area opens with a "Relationship" choice FIRST (Parent / Related / Child, Related chosen; hovering the label says what it means), then a "Document" search the full width of the form; typing shows a list floating under the box with "Searching…" at once, then the matches, each with its name and beneath it the library and document ID; the list has its own scroll and does not push the form taller; ↑ ↓ move, Enter picks (never the form's Save), Escape closes the list and not the form; a name nothing matches reads "No documents match"; a library that could not be searched is named ("Could not search <library>."); picking adds the link and folds the area away; the picker finds documents across the exposed libraries; two links save; the relationship is stored; the viewer's Linked documents section and the "n links" register cell follow. On a library whose Linked documents column is still a single line of text, the editor warns above the links and Save with two links is refused before anything is written, naming the column and the fix (multiple lines of text); Settings → Documents → Document columns carries the same warning on that column

### UAT-DOC-031 — Check out, check in, discard
persona: owner
modules: docs/lifecycleCmds.ts docs/docsScreen.ts
preconditions: a draft standard you own, not checked out
steps:
1. Open it → Check out.
2. Read the register row and the Document tasks panel.
3. Check in… with a comment (the Comment label carries the red asterisk — its tooltip says the comment is the version's audit entry — and BOTH check-in buttons are disabled until it is written); then check out again and Discard check-out.
4. With a second person: they check the document out; WITHOUT refreshing, click Check out on your own stale view of it.
expected: step 4 a notice titled "Checked out to <their name>" reads "Ask them to check it in. A document controller can discard their check-out." with Close only, and behind it the panel and the register row now show the lock and their name, the Check out button gone; the row shows the lock and your name; "Checked out to you" lists it in Document tasks; Check in writes a minor version with the comment (the library must keep major AND minor versions — Settings → Documents warns on a library that keeps majors only); Discard releases it without a version; after an approval the published major's card carries the step's comment, or "published from v1.1 “…”" when the forms engine had to publish it

### UAT-DOC-032 — Replace content
persona: owner
modules: docs/replaceContent.ts docs/lifecycleCmds.ts
preconditions: a draft standard you own; a new file
steps:
1. Open it → ⋯ → Replace content…; choose a file of the same type from your device; Replace content.
2. Check in… with a comment.
expected: the file goes over the document IN PLACE (the connector's Update file, bytes declared binary): the record keeps its id, every property, its links, favourites, flags and its history, and the new content sits on top as a version; a file of another type is refused before anything is sent; the dialog checks what landed and refuses to close on a mismatch — the record must be the same one and SharePoint must show it modified by this upload; a Word, Excel or PowerPoint file may land slightly larger or smaller than it was sent (SharePoint writes the document's properties into the file — within 10% or 256 KB is accepted, never "landed wrong"), every other type must land at the exact size; the document stays checked out to you; the check-in writes a minor version with the comment; the viewer reopens on the new content; a file over 100 MB (the connector's ceiling) is refused with "Replace it in SharePoint ↗" named, which stays as the second road

## Journey 4 — Lifecycle

### UAT-DOC-033 — Submit for review asks how to tell the reviewers
persona: owner
modules: docs/lifecycleCmds.ts docs/notifyPanel.ts docs/notifyModel.ts
preconditions: a draft standard you own with two reviewers named, one of whom does not use Teams; a reviewer who can check Teams and one who can check email
steps:
1. Open it → Submit for review.
2. Read the done line and the panel under it. Press Close.
3. Press "Send by email".
4. As each reviewer, check Teams and email.
expected: the status becomes the mapped "in review" value; step 2 the done line names the status and ends "Nobody has been told yet: choose below."; the panel reads "Nothing has been sent yet…" and has three buttons — "Send on Teams" (the solid one), "Send by email" and "Don't tell them"; Close is greyed, with the reason in its hover; nothing has gone to anyone; step 3 the line ends "Sent by email to 2 people." and Close works; step 4 each reviewer has the email with the document link, and NO Teams card went (issue review 2026-12-17, issue 17: until then the card was sent by itself)

### UAT-DOC-034 — Check in and submit for review as one flow
persona: owner
modules: docs/lifecycleCmds.ts
preconditions: a draft standard you own (status Draft — on a document in review or later the one-flow button is rightly absent and the dialog says why), checked out to you
steps:
1. Open it → Check in…
2. Click "Check in & submit for review".
expected: one dialog does both; the version lands and the status moves to in review; the reviewers' card goes

### UAT-DOC-035 — Review complete
persona: reviewer
modules: docs/lifecycleCmds.ts docs/model.ts docs/notifyModel.ts
preconditions: a standard in review that names you as a reviewer
steps:
1. Open it → Review complete.
2. Read the panel's card again without closing it; close and reopen the document.
3. Read the versions.
expected: a minor version with the comment "Review complete by <you>"; the owner gets a Teams card; the card repaints at once: the "Review complete" button is gone and in its place the card reads "✓ You completed your review on <date>", with "Waiting on <names>" while other reviewers are outstanding (or "Every review is complete." when none are); reopening the document shows the same, never the button again; a reviewer who has NOT finished still sees "Awaiting your review" and the solid Review complete button

### UAT-DOC-036 — Submit for approval warns while reviewers are outstanding
persona: owner
modules: docs/model.ts docs/docsScreen.ts
preconditions: a standard in review with one reviewer done and one not
steps:
1. Open it → Submit for approval.
2. Cancel at the warning; then run it again and confirm.
expected: while a review is outstanding the card reads "In review" with "Waiting on <name>" and "Submit for approval" is an OUTLINE button on the card (not the solid one); the warning names the reviewer who has not marked review complete; Cancel leaves the document untouched; Confirm proceeds to awaiting approval and the approvers' card goes; on a document whose reviewers have ALL finished the card reads "Every review is complete." and "Submit for approval" is the one solid button, with no warning

### UAT-DOC-037 — Approve and publish
persona: approver
modules: docs/lifecycleCmds.ts docs/model.ts
preconditions: a standard awaiting approval that names you as approver; a cadence mapped to its importance
steps:
1. Open it → Approve.
2. Read the status, the version, the effective date and the next review date.
expected: a major version is published and approved; the effective date is today; the next review date is the effective date plus the cadence for its importance; the owner and reviewers get the courtesy card

### UAT-DOC-038 — Owner approval and an owner outside the group
persona: owner
modules: docs/model.ts docs/docsScreen.ts docs/viewer.ts
preconditions: a standard awaiting owner approval whose owner is NOT in the owners & approvers group
steps:
1. As that owner, open it.
2. Read the decision card.
expected: "Awaiting your approval" with the reason the owner cannot approve and no Approve button; the controllers see the same document in health with "Add X to the group"

### UAT-DOC-039 — Mark reviewed
persona: owner
modules: docs/lifecycleCmds.ts docs/docsScreen.ts
preconditions: an approved standard you own with a review date within 30 days
steps:
1. Document tasks → Review due → open it → Mark reviewed.
2. Read the dates and the version comment.
expected: the effective date refreshes, the next review date moves by the cadence, a minor version "Periodic review — no changes" is written; the task leaves the list

### UAT-DOC-040 — Cancel a revision
persona: owner
modules: docs/lifecycleCmds.ts docs/cancelRevisionModel.ts docs/data.ts
preconditions: an approved standard with a draft revision in progress (a minor version after the major), NOT checked out
steps:
1. Open it → ⋯ → Cancel revision… Read which version it says will come back.
2. Confirm.
3. Repeat on a revision checked out to you; then on one checked out to someone else.
4. Open Details → Versions on the cancelled document; expand the newest card.
5. On another approved standard choose Start revision, do NOT edit or check in, then Cancel revision…, read it and confirm. Open its Versions. Use one that has been approved at least twice.
6. On a revision, use Check in… and choose "Major version", then Submit for review. Now Cancel revision…, read it and confirm.
expected: step 1 the popup names the version that comes back, the last one readers were given; the last approved major's content and status come back as a NEW major (v3.0 restored lands as v4.0 with the comment "Revision cancelled — restored v3.0"), published where content approval is on; the draft versions stay in history; step 4 the restored version's card shows “Revision cancelled — restored v3.0” under its label (never "No comment", and never "published from" one of the cancelled drafts), its folded line counts "n cancelled drafts", and each draft of the abandoned revision reads "cancelled" where it used to read "draft"; the audit view names the step "Revision cancelled"; your own check-out is discarded first; another person's check-out refuses with their name; step 5 a revision that was only STARTED has nothing checked in, so cancelling it returns the document to its last published version and leaves NO new version and NO "Revision cancelled" comment — the history reads exactly as before Start revision (2026-11-25 report 19: this is the app doing the right thing, not a failure), and the popup says so before you confirm; an OLDER approved version never comes back; step 6 the popup names the approved version, not the major draft, and that is what readers have afterwards; a document no version of which readers were given says there is nothing to bring back, and its button stays grey

### UAT-DOC-041 — Supersede and obsolete
persona: controller
modules: docs/lifecycleCmds.ts docs/model.ts
preconditions: two approved standards
steps:
1. On one: ⋯ → Supersede…; search and pick the other as "Superseded by" (required); confirm.
2. On another approved standard: ⋯ → Make obsolete…
expected: "Superseded by" is the same type-ahead as Link a document (a floating list, "Searching…", name with library and document ID beneath, "No standards match", ↑ ↓ Enter Escape); the picked standard shows as a chip with ✕ and the search steps aside; the Comment box asks "Why is it being replaced?" for Supersede and "Why is it no longer needed?" for obsolete, never "Why is revision needed?"; the superseded document carries the mapped status, a "Superseded by" link to its successor in its Linked documents and the comment "Superseded by “<name>”"; the successor's pane lists it under "Supersedes" (derived); the obsolete one carries its status; both leave the approved-only register and show when "Show only approved" is unticked

### UAT-DOC-042 — The notify panel: Teams and email, people chips
persona: owner
modules: docs/notifyPanel.ts docs/notify.ts docs/notifyModel.ts
preconditions: a lifecycle step whose panel asks before sending — a NOTICE, not a hand-over: the final Approve's courtesy note, or Supersede / Mark obsolete / Reinstate run by a controller for an owner (the hand-over steps send themselves, UAT-DOC-104)
steps:
1. Run the step; in the panel remove one recipient chip, add a note, choose Teams.
2. Run another such step and choose Email.
expected: the panel says "Nothing has been sent yet" above the chips; the chips show who hears and why; the removed person gets nothing; "Add a person…" finds someone in the directory and adds a chip; the note rides the card; "Send on Teams" / "Send by email" — the email arrives with the link; a refused send is reported with its reason, never silently

## Journey 5 — Access requests

### UAT-DOC-043 — Ask to work on a document
persona: reader
modules: docs/accessRequests.ts docs/viewer.ts
preconditions: a working-library document the reader cannot edit
steps:
1. Open it → Ask to work on this…; give a reason; Send.
2. Read Document tasks → Your access requests.
expected: the request is recorded with the reason; the owner gets a Teams card; the reader sees it listed as pending

### UAT-DOC-044 — Grant and decline
persona: owner
modules: docs/accessRequests.ts docs/docsScreen.ts
preconditions: a pending request on a document you own
steps:
1. Document tasks → Edit-access requests: read the request before deciding.
2. Approve.
3. On a second request: Decline with a reason.
expected: each request is a card — the document name in full, who asked and when, the library, and the whole reason — with Open document, Approve… and Decline… beneath; nothing is read for the first time inside the Approve dialog; Approve adds the person to the revision editors and the requester's card says so; Decline carries the reason; both leave the queue; the requester's "Your access requests" shows the outcome

### UAT-DOC-045 — Revoke a grant
persona: owner
modules: docs/accessRequests.ts docs/docsScreen.ts
preconditions: a grant you made earlier
steps:
1. Document tasks → Edit access you granted → Revoke.
expected: the person leaves the revision editors; the row leaves the list; the badge never counted this group

## Journey 6 — Document tasks

### UAT-DOC-046 — The badge equals the panel
persona: owner
modules: docs/docsScreen.ts docs/taskRows.ts taskBadge.ts
preconditions: a mix of items awaiting you (approval, review, checked out, review due, a request)
steps:
1. Read the Documents tab label and the "Document tasks · n" button.
2. Open the panel; count the rows across the groups.
expected: the hub tab, the button and the panel agree on one number; the panel is ONE LARGE panel over Documents, about 900 wide and most of the screen high, with Refresh and Close in its head (it was a small drop-down under the button until 2026-11-27); the groups appear in order: requests, awaiting approval, awaiting review, checked out, review due, flagged, your requests, grants you made

### UAT-DOC-047 — Open a task and show them all in the register
persona: owner
modules: docs/docsScreen.ts
preconditions: at least two task rows
steps:
1. Click a task row.
2. Reopen the panel → "Show all n in register".
expected: the row opens the document with its details pane and the action ready; "Show all" scopes the register with the chip "Document tasks · n", filters set aside; the chip's × restores the register

### UAT-DOC-048 — Ingestion tasks from the register
persona: controller
modules: docs/docsScreen.ts docs/ingestionScreen.ts
preconditions: an open ingestion task
steps:
1. Read the "Ingestion tasks" button beside Document tasks.
2. Open it; open a task.
expected: the button counts the open tasks you prepare or oversee; the panel lists them; a click opens the task sheet

## Journey 7 — Tag proposals

### UAT-DOC-049 — Suggest a tag from the properties
persona: reader
modules: docs/viewer.ts docs/docsScreen.ts docs/tagProposals.ts
preconditions: the Tags column mapped to a term set
steps:
1. Open a document → Details → Properties → under Tags, "Suggest a tag…".
2. Type a new tag and why; Send proposal.
expected: the link sits with the Tags property (a document with no tags still gets a Tags row holding it); the proposal is recorded and the status line says a controller decides; a duplicate label is refused

### UAT-DOC-050 — The controllers' tag queue
persona: controller
modules: docs/tagQueue.ts docs/tagProposals.ts
preconditions: a pending proposal raised on a DRAFT document
steps:
1. Register kebab → "Tag proposals (n)…".
2. Approve the proposal.
expected: the menu item counts the pending proposals; Approve mints the term, puts the tag on the draft document, and the proposer gets a Teams card saying so

### UAT-DOC-051 — A tag on an approved document waits for its revision
persona: controller
modules: docs/tagProposals.ts docs/tagQueue.ts
preconditions: a pending proposal raised on an APPROVED document
steps:
1. Tag proposals → Approve it.
2. Read the queue; click "Tag now".
3. Start a revision on the document (check out), then "Tag now" again.
expected: the term is minted but the document is not written; the proposal moves to "To tag at next revision" and the proposer's card says the tag goes on at the next revision; "Tag now" while approved says it is still approved; once in revision the tag lands and the proposal clears

### UAT-DOC-052 — Decline a proposal
persona: controller
modules: docs/tagQueue.ts docs/tagProposals.ts
preconditions: a pending proposal from another person
steps:
1. Tag proposals → Decline… → give a reason.
expected: the reason is required; the proposer's Teams card carries it; the proposal leaves the queue and stays on record as declined

### UAT-DOC-053 — Tags in Settings
persona: superadmin
modules: docs/settingsTab.ts docs/tagProposals.ts
preconditions: a pending proposal; tags in use
steps:
1. Settings → Documents → Tags: read "Tags in use"; rename one; approve a pending proposal.
expected: the rename keeps the term's id so tagged documents follow; approval behaves exactly as the controllers' queue (a tag on an approved document waits)

## Journey 8 — Document flags

### UAT-DOC-054 — Flag a document for review
persona: reader
modules: docs/flagDialog.ts docs/docFlags.ts docs/viewer.ts
preconditions: a document owned by someone else; a screenshot on the clipboard
steps:
1. Open it → under the buttons, "⚑ Flag for review…".
2. Pick a level, write a comment, paste the screenshot; Flag it.
expected: the dialog names who will hear (the owner by name); a comment is required; the flag is written and the owner gets a Teams card quoting the comment with an "Open in LeanBoard" link; the owners are read fresh even when the register row never fetched them; flagging a document you own yourself raises the flag and says it sits in your Document tasks under Flags, with no Teams error (Teams cannot chat with yourself); a card to two or more people starts a group chat whose topic is the subject with its colon turned into a dash and the quotes stripped ("Flagged for review – <name>") — Teams refuses a colon in a topic, and the send no longer fails on it; "choose an image" offers JPG, PNG, GIF and WebP; a HEIC photo dragged in is refused under the box with "HEIC photos can't be shown here: <name>. Use a JPG or PNG, or paste a screenshot."; any other file that is not an image reads "That file is not an image: <name>"; a good image clears the line

### UAT-DOC-055 — A flag with no owner goes to the controllers
persona: reader
modules: docs/docsScreen.ts docs/flagDialog.ts
preconditions: a document with no owner named
steps:
1. Flag it.
expected: the dialog says no owner is named and lists the controllers by name; the controllers get the card

### UAT-DOC-056 — The flag chip and the flags list
persona: owner
modules: docs/viewer.ts docs/flagQueue.ts docs/docFlags.ts
preconditions: a document you own carrying an open flag
steps:
1. Open it → read the "⚑ level" chip under the buttons; click it.
2. In the list: read the screenshot; "Close flag…" with a note.
expected: the chip names the level (or "n open flags"); the list shows level, flagger, when, comment and the screenshot full-size on click; closing asks for a note and the chip disappears; the closed flag stays listed for the record

### UAT-DOC-057 — Flags in the register
persona: reader
modules: docs/registerCells.ts docs/docsScreen.ts
preconditions: open flags on several documents
steps:
1. Choose columns → tick Flags.
2. Kebab → "Show flagged documents".
expected: the Flags column reads "⚑ level" or "⚑ n open flags"; the scope lists only the flagged documents with the chip "Flagged for review · n"; the chip's × restores the register

### UAT-DOC-058 — Flags in Document tasks and in health
persona: owner
modules: docs/docsScreen.ts docs/healthReport.ts
preconditions: an open flag on a document you own; another on a document you do not own
steps:
1. Document tasks → "Flagged for review".
2. As a controller: the same group; and Document control health.
expected: an owner sees the flags on their own documents only; a controller sees every open flag; the row shows level, flagger and the start of the comment and opens the document; health lists the flagged documents under "Flagged for review"

### UAT-DOC-059 — The controllers' flags queue
persona: controller
modules: docs/flagQueue.ts docs/docsScreen.ts docs/settingsTab.ts
preconditions: open flags on the site
steps:
1. Register kebab → "Document flags (n)…".
2. Open document; Close flag… with a note.
3. Settings → Documents → "Document flags…".
expected: the queue lists every open flag with its screenshot — for a controller with a site on their person row, their own site's flags and those on documents with no Organisation unit (UAT-DOC-102); Open document opens the overlay; Close asks for a note and records who closed it; the Settings button opens the same queue

### UAT-DOC-060 — Review levels are an app-managed list
persona: superadmin
modules: docs/settingsTab.ts docs/docFlagsModel.ts docs/model.ts
preconditions: Settings → Documents open
steps:
1. Review levels: read the defaults marked "default"; add a level; Save.
2. Flag a document and read the level list.
expected: adding a level replaces the defaults with your list (× on each); the flag dialog offers your list; an emptied list falls back to the defaults

### UAT-DOC-061 — Mark reviewed offers to close the flags
persona: owner
modules: docs/docsScreen.ts docs/docFlags.ts
preconditions: an approved standard you own with two open flags and a review date within 30 days
steps:
1. Mark reviewed.
2. At the prompt, Close flags.
expected: after the review the prompt names each flag; confirming closes them with "Closed at Mark reviewed"; the chip clears and the tasks badge drops

## Journey 9 — Ingestion

### UAT-DOC-062 — Create an ingestion task
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionStore.ts
preconditions: the ingestion library exposed; a destination standards library
steps:
1. Register kebab → New ingestion task…: name, destination, read the Site select (your own site preselected; "Any site" available), assignees, defaults — set the Status default to Approved; Create.
2. Open the task sheet; Open folder ↗.
expected: Task defaults offers the Status column under its heading (it is set by hand in ingestion only — the documents arrive with their history); with a site chosen the Organisation unit default cascades from that site's term and the Process area default from the site's own tree, nothing beyond them; a sub-folder of the ingestion library is created and linked; the assignees get a Teams card; the sheet's meta line reads "→ library · <site> only · …" and shows the assignees and status chip

### UAT-DOC-063 — Fill the grid
persona: author
modules: docs/ingestionScreen.ts docs/ingestionDraft.ts docs/ingestionModel.ts
preconditions: an open task you are assigned to with three files in its folder, two of them inside a sub-folder "Policies/2024"
steps:
1. Refresh; read the ✱ required columns and the ⚠ marks; read the Document column.
2. Edit cells, including a Status cell from Draft to Approved; Fill blanks from defaults; Set for selected… on two rows, once with the Status column; Save.
3. Tick the checkbox on the "Policies › 2024" group row; Set for selected…; untick it.
expected: the two nested files are listed with a muted "Policies › 2024" line under the name (read-only, the tooltip says the file lands flat) and sit under a group row "Policies › 2024 · 2 files · Open ↗" after the "Task folder" group; the group's checkbox selects exactly its files for Set for selected… and clears them again; sorting by another column drops the group rows and keeps the path lines; the Status cell and Set for selected… both offer the status editor (never "no editable columns configured"); on a task constrained to a site the Organisation unit and Process area cells and Set for selected… cascade from that site's branch only (the site itself is a valid pick), while an "Any site" task offers the whole sets; the header and every row share one set of column widths (no drift between rows); required cells drive the ✓/⚠ mark and its tooltip — a Management of change column is required only when SharePoint marks it so; the MoC cell shows its records as "MOC-12, MOC-14" and opens the records editor, never raw JSON; dirty cells and rows are marked until Save; emptying a text, choice or date cell that held a value, or Clear in a term / people popover, marks the cell dirty reading "—" and Save clears the value in SharePoint (a blank over a blank is nothing; the name never clears); Save writes the values to the ingestion items and the marks turn ✓; the Run button is greyed until every file is ready and saved

### UAT-DOC-064 — Edit a task without losing its people
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionStore.ts
preconditions: an open task with assignees
steps:
1. Edit task… → change the name; Save.
2. Reopen the task.
expected: the name changes and the assignees, defaults and log are intact; a stale copy is never saved over a newer one

### UAT-DOC-065 — Status on landing
persona: controller
modules: docs/ingestionScreen.ts docs/model.ts
preconditions: the status column in the grid; one file marked Approved, one Superseded, one Draft
steps:
1. Run ingestion for the three.
2. Open each in the destination.
expected: Approved and Superseded land as published majors with that status; Draft lands as a minor with the draft status; each file's version comment names the ingestion

### UAT-DOC-183 — A file with a status nobody knows is not ingested as Approved
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionModel.ts docs/ingestionDraft.ts
preconditions: an open ingestion task with two files ready to go; the status column in its grid; a status in the term store that no document needs
steps:
1. Give one file that status and press Save changes. In the term store, delete the status. Close the task, reload the app and open the task.
2. Point at the warning sign of the file.
3. Choose Obsolete for the file, and press Save changes.
4. Clear the file's status instead, and press Save changes.
expected: step 1 the file has a warning sign and "Run ingestion" is grey; step 2 the sign says the status is not on the list and names it; step 3 the sign turns to a tick before the save, and the run is offered after it; step 4 the same, and the run's question counts the file as approved

### UAT-DOC-066 — Flag a file during ingestion
persona: author
modules: docs/ingestionScreen.ts docs/docFlags.ts
preconditions: an open task with a file
steps:
1. In the "Flag for review" column (after the name column), "⚑ Flag…"; pick a level and comment.
2. Run the ingestion for that file; open it in the destination.
expected: the pill shows in the column with the flagger and comment in its tooltip; the controllers get the card; after landing the flag is on the destination document with "raised in ingestion"

### UAT-DOC-067 — Refusals are honest
persona: controller
modules: docs/ingestionScreen.ts
preconditions: a file whose name already exists in the destination; a file whose document id is already used; on a task constrained to a site, a file whose Organisation unit was set to another site's department in SharePoint's grid view; two files with the same name in different sub-folders of the task
steps:
1. Read the two same-named files' ⚠ marks and the Run button; rename one with Name on ingestion and Save.
2. Run ingestion including the other three.
expected: before the rename both same-named files read ⚠ "Missing: a unique name — another file in this task has the same name…", the status line counts "2 share a name" and Run is greyed; after the rename both are ✓; in the run each of the three is refused with the reason in its ⚠ tooltip and the run log — the third reads "Organisation unit "X" is outside this task's site (Y)"; the other files land flat in the destination (no sub-folder is created there); nothing half-moves

### UAT-DOC-095 — A run that is cut short keeps what it learned
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionRun.ts docs/ingestionStore.ts docs/ingestionModel.ts
preconditions: an open task with fifteen or more ready files, two of which will be refused (one whose document ID is already used in the destination, one tagged outside the task's site, or similar — NOT a name clash, which UAT-DOC-097 covers)
steps:
1. Press Run ingestion… and Run. While the bar moves, read the chip beside the task's name, the line under the hint, and the buttons. Click a cell in the grid. Press Esc and ✕.
2. About ten seconds in, close the browser tab (not the task window).
3. Open the app again within two minutes, open Ingestion tasks, read the task's pill; open the task and read the chip and the line under the hint.
4. Wait three minutes with the task open (it re-reads itself). Read the chip, the line, the Run button and the ⚠ marks of the two refused files.
5. Press Run ingestion… and Run. Read the status line when it ends.
expected: step 1 the chip reads "◐ Running"; a line reads "A run is in progress. Files cannot be added or changed until it finishes."; Edit task…, End task…, Open folder, Set for selected…, Fill blanks from defaults, Upload sheet… and Save changes are dimmed and do nothing; no cell opens for editing though the grid still scrolls; Esc and ✕ do not close the window; step 3 the pill reads "◐ Running", the chip "◐ Running — <your name>" and the line "<your name> is running this task (started <time>). Files cannot be added or changed until it finishes." — the app cannot yet know the run died; step 4 within about three minutes of the tab closing the chip returns to "● Open", the line reads "The last run stopped before it finished (<your name>, last active <time>). Files it had not reached are still here.", Run ingestion… is offered again, and each refused file's ⚠ tooltip carries "Last run: <its reason>" — the reasons were saved as they happened, not at the end; files already moved are gone from the folder; step 5 the run finishes with "Run finished — n moved · 2 refused. Refused files stay here with the reason on the glyph." and the task reads Open

### UAT-DOC-096 — One run at a time
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionRun.ts docs/ingestionStore.ts docs/docsScreen.ts
preconditions: two document controllers at two computers; an open task with thirty or more ready files, so a run lasts a minute or more; a second open task with one ready file
steps:
1. Controller A opens the first task and runs it.
2. While it runs, controller B opens Ingestion tasks and reads the pill; opens the task; reads the chip, the line under the hint and the buttons; clicks a cell; presses Run ingestion…, End task… and Edit task….
3. B keeps the task open and watches the grid.
4. When A's run ends, B reads the chip, the line and the buttons (allow twenty seconds).
5. On the second task, A and B each open it, press Run ingestion… and then press Run in the confirmation as close to together as they can.
6. On a task A is running, B opens Edit task… from another route if one is open to them (the editor left open from before the run) and presses Save, then Cancel task….
expected: step 2 the pill reads "◐ Running"; the chip "◐ Running — <A's name>"; the line "<A's name> is running this task (started <time>). Files cannot be added or changed until it finishes."; Run ingestion…, End task…, Edit task…, Open folder and the grid's edit buttons are dimmed and do nothing, and no cell opens; step 3 files leave B's grid as A's run moves them, without B pressing Refresh; step 4 the chip returns to "● Open", the line goes and the buttons work; the refused files show A's reasons; step 5 exactly ONE run goes on — the other controller reads either "<name> is running this task — wait for it to finish." or "<name> started a run on this task a moment ago. This run stood down and ingested nothing."; the file is ingested once and the log carries one "moved" for it; step 6 the editor refuses both with "<A's name> is running this task — wait for it to finish."

### UAT-DOC-097 — Copies a stopped run left behind are named before the next run
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionRun.ts
preconditions: an open task with three ready files; a copy of ONE of them already in the destination library's top folder under the same name (copy it there by hand, or use a draft an interrupted run left); a second task with twenty or more ready files; rights to add a file to that task's folder in SharePoint directly
steps:
1. On the first task press Run ingestion…; read the confirmation; Cancel.
2. In the destination, delete the copy (or discard its check-out). Press Run ingestion… again; read the confirmation; Run; read the status line.
3. Run the second task. While it runs, add one more file to its folder from SharePoint itself (the task's own Open folder is held). Read the status line when the run ends.
expected: step 1 the confirmation carries "1 file already has a copy in <library>, probably from a run that stopped: <file name>. Discard that draft there first, or it will be refused."; step 2 the sentence is gone; the run ends "Run finished — 3 moved. Every file has moved — End task when the batch is complete."; step 3 the line ends "1 file was added to the folder during the run and was not ingested."; that file is in the grid, waiting for the next run

### UAT-DOC-098 — Closed ingestion tasks keep their logs
persona: controller
modules: docs/docsScreen.ts docs/ingestionModel.ts docs/ingestionScreen.ts
preconditions: one open ingestion task and at least one task you have ended (End task…) whose run moved and refused files; a person who was an assignee on one closed task only
steps:
1. Documents → Ingestion tasks. Read the button's label and the panel.
2. Click "▸ Closed tasks (n)". Read a row. Click it.
3. End your last open task. Read the Ingestion tasks button.
4. As the assignee, open Ingestion tasks.
expected: step 1 the button counts your own OPEN tasks only ("Ingestion tasks · 1"); the panel lists "Open tasks (1)" and, under it, a collapsed heading "▸ Closed tasks (n)"; step 2 the heading opens to the closed tasks, most recently ended first, each with a green "✓ Closed" pill, the task's name and "→ <library> · ended <date>"; more than twenty show the first twenty and "Show all n"; a row opens the task's sheet, which reads "This task is closed — its log is below." with the run log, a "▶ Run started (name, time)" line for each run; step 3 with no open task the button stays, reading "Ingestion tasks" with no count, so the closed tasks can still be reached; step 4 the assignee sees only the closed tasks they were assigned or created

### UAT-DOC-099 — A term renamed after a file was tagged
persona: controller
modules: docs/rows.ts docs/ingestionModel.ts docs/ingestionScreen.ts
preconditions: an open ingestion task with a file tagged with a Document type (or another term column); rights to rename that term in the term manager
steps:
1. Open the task and read the file's Document type cell.
2. In the term manager, rename that term. Return to the task and press ↻ Refresh. Read the cell.
3. Click the cell. Read the picker. Cancel.
4. Read the file's row and the Save changes button.
expected: step 2 the cell shows the term's NEW name (SharePoint's own stored label may lag — the grid reads the term by its id); step 3 the picker opens with the renamed term SELECTED, not empty; step 4 the row is not marked changed and Save changes stays disabled — nothing needs setting again; a file whose term was deleted from the set keeps showing its stored label

### UAT-DOC-100 — A throttled run waits and retries
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionRun.ts
preconditions: an open ingestion task with two hundred or more ready files (the size that has throttled before), on a TEST destination
steps:
1. Run the task. Watch the progress bar's pace.
2. When it ends, read the status line and hover the ⚠ of any refused file.
expected: the run finishes; if SharePoint throttled it, the bar slows for a few seconds at a time (a throttled call waits 2, 5 then 10 seconds and is tried again) and the rest of the run goes four files at a time, not eight; no refusal reads as a raw "429" or "TooManyRequests" — a file still throttled after every try reads "SharePoint is busy. Run again in a few minutes." and is still in the folder; a file that failed for any other reason keeps its own reason and was not retried

### UAT-DOC-068 — Message assignees and end the task
persona: controller
modules: docs/ingestionScreen.ts
preconditions: an open task with at least one assignee who is not you, whose files have all moved; a second open task with files left in two sub-folders
steps:
1. Message assignees… → read the recipients, type a note, Send.
2. End task… (the header button; the ✕ only closes the window and says so in its tooltip)
expected: a dialog lists every assignee (you marked as not messaged — Teams refuses a chat with yourself) with a note box; Send shows the outcome in the dialog ("Teams message sent to …" or the refusal) and each other assignee gets the card with your note quoted under it; with you as the only assignee the dialog says so and Send is disabled; End task… confirms with the count of files not yet ingested, then the task closes with its log, leaves the open lists and the badge, and reopens from Settings if needed; on the second task End task… counts the FILES "(in 2 sub-folders)", not the folders, and Cancel task… in the task editor counts the same way

### UAT-DOC-087 — Export the grid as a spreadsheet
persona: author
modules: docs/ingestionScreen.ts docs/sheetRoundTrip.ts docs/xlsx.ts
preconditions: an open task you are assigned to with files in its folder, some details saved; the owners & approvers group linked
steps:
1. Edit a cell without saving; Export sheet.
2. Save (or Discard); Export sheet; open the workbook in Excel.
expected: with unsaved changes the export is refused with "Save or discard your changes first"; otherwise a workbook `ingestion-<task>-<date>.xlsx` downloads; its Files sheet has one row per file, in folder-then-name order, with a LOCKED Folder column first ("Plans › 2024", blank at the root — Excel refuses to type in it, the guidance says it is for reference), a locked Open column whose "Open ↗" link opens that file in the browser (the Office web app or the PDF viewer), then Name on ingestion and every grid column (the MoC column left out); every other cell edits freely and rows can be added, deleted, sorted and filtered (the sheet is protected only on the id and Folder columns), term cells as full paths ("Pechey › Bell Bay › Casting"), people as "Name <email>", dates as real Excel dates shown yyyy-mm-dd, required columns marked ✱; under the header a muted guidance row says how to fill each column ("Required. One term as its full path — use the dropdown…", "A date — type yyyy-mm-dd or pick a date…"); the header, guidance and key rows are frozen; typing "Nov 3" into a date cell is refused by Excel, a typed date shows as yyyy-mm-dd; column A and row 2 are hidden keys; the Values sheet lists every term path, choice and the owners & approvers pool per column — on a task constrained to a site, the Organisation unit and Process area paths are that site's branch only, starting at the site; a single-value term, choice or owner cell offers an Excel dropdown of those values and refuses a typed value outside them

### UAT-DOC-088 — Upload an edited spreadsheet
persona: author
modules: docs/ingestionScreen.ts docs/sheetRoundTrip.ts docs/xlsx.ts docs/ingestionDraft.ts
preconditions: the workbook from DOC-087
steps:
1. In Excel: change a status from the dropdown, pick an owner, type a term's leaf label ("Casting") in another file's organisation cell by pasting over the validation, empty a title cell, rename a file in Name on ingestion, try to type into a Folder cell (refused — then unprotect the sheet from the Review tab and change one), type "Nov 3" in a date cell, and delete a file's row; save.
2. Upload sheet… → drop or choose the workbook; read the report; Apply to grid; Save changes.
expected: the report says how many cells on how many files change and lists each problem with its Excel row, file, column, value and reason — the leaf label says to use the full path, "Nov 3" says yyyy-mm-dd — a Folder cell changed after unprotecting is ignored without a problem line, and the deleted row's file is simply untouched; Apply marks the changed cells dirty in the grid (the emptied title reads "—"), leaves the problem cells as they were, and the status line counts the problems; Save writes the changes, renames the file, and clears the title in SharePoint; uploading the untouched export reports "0 cells on 0 files to change" with Apply greyed; a workbook that is not this task's export is refused with a message, nothing applied

### UAT-DOC-090 — A nested drop lists and lands flat
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionModel.ts docs/rows.ts
preconditions: an open task; in SharePoint, a folder tree dropped into its folder — files at the root, in "Policies", in "Policies/2024" and in "Archive/2019"; one file renamed in the grid
steps:
1. Refresh the task; read the status line and the grid.
2. Rename a nested file with Name on ingestion; Save; check the file in SharePoint.
3. Scroll down to a sub-folder's group row; tick its checkbox; tick one more file by its own box; then Set every required detail for the selection; Run.
4. End task.
expected: every file at every depth is listed — the status line reads "n files in 3 sub-folders · …"; the grid groups them under Task folder, Archive › 2019, Policies, Policies › 2024 with the path under each nested name; the renamed file keeps its place in its sub-folder (it does not move to the task root); ticking the group box ticks every file in the group and the list STAYS where it was scrolled (no jump to the top — Ellen Black's 2026-11-02 report), the count reads "n selected", and the header's select-all box follows the ticks; the run copies every file into the destination library's ROOT with no sub-folder created, the sources are recycled and the emptied sub-folders stay; End task counts 0 files and removes the folder with its empty sub-folders

## Journey 10 — Health and the term store

### UAT-DOC-086 — The owners & approvers group from the register
persona: controller
modules: docs/groupMembers.ts docs/docsScreen.ts store/accessGroup.ts
preconditions: the owners & approvers group linked (Settings → Access control); you own it in Entra (a super admin added you to Document controllers); someone in the directory who is not in the group
steps:
1. Register kebab → Owners & approvers group…; read the ownership line and the members.
2. Search the directory for the person; ＋ Add.
3. Open Edit properties on a standard and search the Owner picker for them.
4. Back in the dialog, Remove them; confirm.
expected: the dialog says you own the group and lists its members with mail; the add lands with a tick and the person is at once offered by the owner and approver pickers (no reload); Remove asks first and names what they lose; a controller who does NOT own the group sees the members only, with a line saying who can make them an owner

### UAT-DOC-069 — Document control health
persona: controller
modules: docs/healthReport.ts docs/model.ts
preconditions: documents with a missing owner, a missing status, an overdue review, no tags, a review date the app cannot read
steps:
1. Register kebab → Document control health…
2. Expand each finding; click a document.
expected: each finding lists its documents with a reason and the fix; a review date the feed renders in the site's locale ("17/08/2027" on an Australian site) is read as a date, so "Review date unreadable" fires only for a value that is not a date at all; the CSV's "Review source" column says whether each date came from the feed or was read from the text; a document opens from the report; the summary counts clean documents

### UAT-DOC-070 — People findings: leavers, outside the group, replace a person
persona: controller
modules: docs/healthReport.ts docs/roleReassign.ts docs/accessGates.ts
preconditions: a document naming a person who left the directory; an owner outside the owners & approvers group
steps:
1. Health → the people findings: "Add X to the group" on the outsider; "Replace X…" on the leaver with a successor.
2. Teams digest to controllers; Export CSV.
expected: Add puts the person in the group and the finding clears on refresh; Replace rewrites the role on every listed document; the digest card reaches the controllers; the CSV carries a People column; a directory lookup that failed is reported as "Not checked", never as absent

### UAT-DOC-071 — Organisation term sync and the drift report
persona: superadmin
modules: docs/orgSync.ts docs/termAlign.ts docs/termWrite.ts docs/settingsTab.ts
preconditions: Settings → Organisation with sites under companies; the Organisation term set bound
steps:
1. Settings → Documents → Term store → Load drift report.
2. Read matched / to create / orphans; Apply.
3. Change a department name in Settings → Organisation; Save; reload the drift report.
expected: the walk reads the whole set (never a cut-short walk); companies are top-level terms when the set starts at company level; ampersand and dash variants match; the rename is written through to the term; orphans offer Leave / Retire / "This is…"

### UAT-DOC-072 — Process area sync
persona: superadmin
modules: docs/processSync.ts processes/settingsTab.ts
preconditions: at least one site with its own process tree (Settings → Processes) and a central type that still carries retired local names; the Process area set bound
steps:
1. Settings → Documents → Term store → Load process drift report → Apply.
2. Archive a process node in a site's tree; reload the report.
expected: every SITE node is a term in order under a root term named after the site (the central types do not sync); the old type-rooted terms are listed as orphans and left alone; the synonyms the retired local names once pushed are removed from the central nodes' terms and the nodes' local names clear; an archived node's term is retired, never deleted

### UAT-DOC-089 — Compare documents across sites by process
persona: reader
modules: docs/docsScreen.ts shared/schema/process.ts
preconditions: two sites with process trees whose nodes link to the same central process; a document on each tagged with that site's process term; a Process area column mapped
steps:
1. Register → Filters → the Process area column → "Compare across sites" → pick the central type and process.
expected: the filter chip names the central process; the register shows the documents of BOTH sites tagged with their own linked process terms (and anything beneath them); clearing the chip shows everything again

## Journey 11 — Settings → Documents

### UAT-DOC-073 — Connection and libraries
persona: superadmin
modules: docs/settingsTab.ts docs/docsStore.ts
preconditions: the SharePoint site url known
steps:
1. Settings → Documents → SharePoint connection: test it.
2. Libraries: discover; expose a library as Standard; set its title; Save.
expected: the test reports the site and the groups it can read; a newly exposed library appears as a register tile with the site columns it carries ticked; the library's panel carries Display name, Library type and a "UAT only" tick — and NO "PDF rendition folder" field (removed 2026-11-23: nothing read it)

### UAT-DOC-074 — Document columns and roles
persona: superadmin
modules: docs/settingsTab.ts docs/model.ts
preconditions: the site columns created in SharePoint
steps:
1. Document columns: map each role; set a label; reorder by drag; Save.
2. Open a document's details.
expected: every role maps to one column and the duplicate-role check refuses a second; labels and order are what the viewer and the add form show

### UAT-DOC-092 — A library dropped and exposed again keeps its columns
persona: superadmin
modules: docs/settingsTab.ts docs/model.ts docs/docsStore.ts docs/docsScreen.ts docs/docsCards.ts docs/docSolo.ts
preconditions: two exposed libraries, A and B, sharing mapped columns (labels, roles, a group); B also carrying one column of its own with a label and a place in the default view; documents in B with values in those columns
steps:
1. Settings → Documents → Libraries: untick B; Save. Read Document columns.
2. Tick B again and press Save at once, before its panel has finished "Loading columns…". Close and reopen the app; open Documents on B; open a document's details.
3. Settings → Documents → Libraries: untick B, tick it again, Save, without leaving the page between the two.
4. Open Settings → Documents on a site where a library was saved without its columns (the state step 2 used to leave).
expected: step 1 B's own column leaves the grid and is listed under "Kept for later" with its label, and the shared columns stay mapped; step 2 the register shows B's values in every default column, the details pane names every column by its label (no raw internal names) and B's own column is back in the grid with its label, role, group and default-view cell, off the kept list; step 3 B is still exposed after the save with its type, title and columns as they were; step 4 a note names the library, says its stored columns were out of step and that the list was refreshed, the Save bar is armed, and after Save and a reopen the register and the pane read correctly

### UAT-DOC-075 — Lifecycle mapping and review cadence
persona: superadmin
modules: docs/settingsTab.ts docs/model.ts
preconditions: the Status term set with one term per stage
steps:
1. Lifecycle: map each stage to its term; Save.
2. Review cadence: set months per importance term; Save.
expected: the lifecycle commands appear on documents according to their status; a document's next review date follows the cadence of its importance on approval and Mark reviewed

### UAT-DOC-076 — Default filters, write access and the move road
persona: superadmin
modules: docs/settingsTab.ts docs/filterModel.ts docs/docsScreen.ts docs/writeProbe.ts docs/moveProbe.ts
preconditions: Settings → Documents open; an Organisation term set with a company level holding two or more top-level terms (a company with several sites, and one other); a reader whose profile names site S of that company and who has never opened Documents in this browser
steps:
1. Default filters: choose site S; read the tick list.
2. Tick ONLY the company that holds S; Save site default; open the register as the reader. Read the Folders pane and the filter chip.
3. Back in Settings: Edit the row; also tick a site under the OTHER top-level term; Save; open the register as the reader in a fresh browser profile.
4. Write access: run the probe. Move road: run the probe.
expected: step 1 the list is a tree — each company or top-level unit in bold with its SITES indented beneath it, no departments; every one can be ticked; step 2 the register opens filtered to S alone (the chip names S, not the company); the pane shows the company with S open to its departments and the company's other sites folded beneath it, one click away; "Show other sites" still reveals the rest; step 3 the extra site sits in the pane folded, after the reader's own; step 4 each probe reports what it tried and what SharePoint answered, in plain words

### UAT-DOC-077 — Access control groups
persona: superadmin
modules: docs/settingsTab.ts docs/accessGates.ts store/accessGroup.ts
preconditions: the controllers and owners & approvers groups exist
steps:
1. Settings → Documents → the groups: pick each; Save.
2. Sign in as a controller; as a plain owner.
expected: the controller sees the controller-only kebab items (Tag proposals, Document flags, health, ingestion); the owner outside the group cannot approve; a group that cannot be read is reported, never assumed empty

### UAT-DOC-081 — Documents health check from the kebab
persona: controller
modules: docs/docsScreen.ts health/entry.ts
preconditions: Documents health checks enabled for the site (Settings → Health checks)
steps:
1. Register kebab → "Health check…"; keep the site in the picker; run and submit.
expected: the item shows for controllers only; the check is scoped to the site; the full behaviour is in the Health checks script

### UAT-DOC-101 — A UAT-only library
persona: superadmin
modules: docs/uatLibraries.ts docs/docsStore.ts docs/settingsTab.ts docs/viewer.ts docs/linksEditor.ts
preconditions: a library exposed for trials, holding a document; an ordinary document that LINKS to that trial document; a UAT run that is running with one tester assigned; a third person who is neither a super admin nor on a running run
steps:
1. Settings → Documents → Libraries → open the trial library's panel → tick "UAT only" (hover it); Save.
2. As the super admin, open Documents.
3. As the assigned tester, open Documents.
4. As the third person: close and reopen the app, open Documents; open the ordinary document and read its Linked documents and the register's links count; open Add document and the Link a document search.
5. Close the UAT run; the tester closes and reopens the app.
expected: step 1 the tick's tooltip says who sees the library and that SharePoint's own permissions are unchanged, and a "UAT" chip sits beside the library's name in the list; steps 2 and 3 the library shows, its name reading "<name> · UAT" on its tile, in the library filter and wherever the name appears; step 4 the library is absent everywhere — no tile, not in the library filter, Add document or any search — and the link to the trial document is hidden entirely: not in Linked documents, not in the derived links, and the "n links" count is one lower; flags, access requests and ingestion tasks for the trial library are not listed either; saving the ordinary document's properties as this person does NOT remove the hidden link (the super admin still sees it); step 5 the tester no longer sees the library. This is the app hiding the library: its SharePoint address still opens for anyone SharePoint allows

### UAT-DOC-102 — A controller sees their own site
persona: controller
modules: docs/siteScope.ts docs/docsScreen.ts docs/healthReport.ts
preconditions: two sites on the Organisation page, each with documents tagged to it (Organisation unit) and one document with NO Organisation unit; an open flag and an edit-access request on a document of each site and on the untagged one; an ingestion task for each site and one with "Any site"; a document controller whose person row names the first site, a controller with no site, and a super admin
steps:
1. As the first site's controller: open Document tasks; register kebab → "Document flags (n)…"; "Show flagged documents"; Ingestion tasks; Document control health…
2. As the controller with no site, and as the super admin: the same.
3. As the first site's controller: have the other site's task assigned to you, and own a flagged document at the other site; reopen Document tasks.
expected: step 1 the flags, the count on the menu, the flagged scope, the access requests and the ingestion tasks are the first site's plus those with no site (the untagged document, the "Any site" task) — nothing of the second site; the health report scans the same documents and says "Showing <site>'s documents, and those with no Organisation unit."; there is no "All sites" switch; step 2 everything, as before; step 3 the task assigned to you and the flag on the document you own show whatever their site. This is what the app shows: a controller's SharePoint rights are unchanged

## Journey 12 — Boards and links

### UAT-DOC-078 — Documentation & links card
persona: owner
modules: controls/LinksCard/editor.ts improvement/workingFolder.ts
preconditions: an initiative board with a Documentation & links card and a working folder set
steps:
1. On the card, expand a sub-folder; open a file.
2. Add a link; remove it.
expected: sub-folders expand in place with carets; files open in SharePoint; links save on the board and the register's "n links" follows when the card is bound to a document

### UAT-DOC-079 — Document cards on a board
persona: owner
modules: docs/docsCards.ts
preconditions: a ritual board with a Document health card and a Standard documents card
steps:
1. Open the board; read both cards.
2. Click a row on the health card.
expected: the health card shows the same task rows as Document tasks for that scope; the documents card lists the configured documents; a click opens the document in the viewer

### UAT-DOC-080 — The Documents panel resizes
persona: reader
modules: docs/docsScreen.ts docs/views.ts
preconditions: the register open on a desktop
steps:
1. Drag the panel's right edge narrower, then wider.
2. Reload.
expected: the Folders pane follows the drag between its limits, labels wrap instead of clipping, and the width is remembered

## Journey 13 — End to end, several people

Each case is run by several people, each on their own sign-in and device; the step names who acts. Set the people up first: a reader not named on the standard, its owner, a reviewer, an approver, and a document controller.

### UAT-DOC-082 — A reader's revision, from request to publication
persona: team
modules: docs/accessRequests.ts docs/lifecycleCmds.ts docs/notifyPanel.ts docs/docsScreen.ts
preconditions: an approved standard with an owner, a reviewer and an approver named; a reader not named on it; the Revision editors column mapped
steps:
1. [Reader] Open the standard → "Request edit access…" with a reason.
2. [Owner] Document tasks → the request → Approve & grant; send the card.
3. [Reader] From the card's link: Start revision; Check out & edit; Check in with a comment.
4. [Reader] Submit for review; keep the reviewer; Send on Teams.
5. [Reviewer] From the card: open → Review complete with a comment.
6. [Reader] Submit for approval; Send on Teams.
7. [Approver] From the card: Approve with a comment.
8. [Everyone] Reopen the standard.
expected: the request shows in the owner's Document tasks and nowhere else; the grant lands at once and the reader's card opens the document with Start revision live; the draft minor carries the reader's comment; the reviewer's task appears on submit and clears on Review complete; the approver's task appears and clears on Approve; the approved major carries "Approved by <approver> — <comment>" and the review date moves by the cadence; the reader's grant is released; readers see the new content only after the approval

### UAT-DOC-083 — A revision sent back, fixed and approved
persona: team
modules: docs/lifecycleCmds.ts docs/docsScreen.ts
preconditions: a draft revision in review; its owner, the reviewer and an approver on separate devices
steps:
1. [Reviewer] Open → Request revision with a reason.
2. [Owner] Document tasks → the document → Check out & edit → Check in → Submit for review.
3. [Reviewer] Review complete.
4. [Owner] Submit for approval.
5. [Approver] Approve.
expected: Request revision returns the status to Draft with the reason in the version comment and on the owner's card; the owner's Document tasks lists it under "Needs revision"; the second review and the approval run as in DOC-082; the version history shows every step with its comment

### UAT-DOC-084 — A flag raised by a reader, acted on by the owner
persona: team
modules: docs/flagDialog.ts docs/docFlags.ts docs/lifecycleCmds.ts
preconditions: an approved standard; a reader; its owner
steps:
1. [Reader] Flag for review… with a level and a comment.
2. [Owner] From the Teams card: open → read the flag chip → Mark reviewed… and accept "close the open flags".
3. [Reader] Reopen the document.
expected: the owner's card quotes the comment with an Open link; the flag shows on the register row and in the owner's Document tasks; Mark reviewed offers to close the open flags and the chip clears; the reader sees no open flag

### UAT-DOC-091 — Controller affordances paint at once on a repeat visit
persona: controller
modules: docs/docsScreen.ts docs/accessGates.ts docs/views.ts
preconditions: a controller who has opened Documents at least once since this build; a reader likewise
steps:
1. [Controller] Close and reopen the app; open Documents; watch the header and the top ⋯ menu as the register paints.
2. [Controller] Hover the status line's timing readout; read the "controllers group" entry.
3. [Reader] Open Documents; open the top ⋯ menu.
4. [Super admin] Settings → Documents → Access control: relink or clear the controllers group; a controller reopens Documents.
expected: on the repeat visit the controller's affordances (Tag proposals…, Save for the site, the template library row, every-status default) are present as the register paints, not seconds later; the readout lists "controllers group" as one call after the shared config read, with no separate "documents config row" read; the reader never sees a controller affordance, on a first or a repeat visit; after a relink the next open re-checks live and a person removed from the group loses the affordances on that open

### UAT-DOC-085 — Supersede with a successor, seen by everyone
persona: team
modules: docs/lifecycleCmds.ts docs/viewer.ts docs/linksIndex.ts
preconditions: two approved standards (A the old, B the new); a controller; a reader
steps:
1. [Controller] On A: ⋯ → Supersede…; pick B as "Superseded by"; confirm.
2. [Reader] Open A; follow its "Superseded by" link; read B's pane.
expected: A carries the Superseded status and a "Superseded by" link to B; B's pane lists A under "Supersedes" (derived); A leaves the approved-only register and shows with "Show only approved" unticked; the reader reaches B from A's link and "‹ Back to A" returns

### UAT-DOC-093 — The Filters pane: its order, featured terms and the tree
persona: controller
modules: docs/filterModel.ts docs/docsScreen.ts docs/featuredEditor.ts docs/settingsTab.ts docs/model.ts
preconditions: a site whose Document type and Process area columns are filterable; the Process area set is three or more levels deep with more than 14 terms; two readers whose profiles name different departments of one site (R1 in Casting, R2 elsewhere); a controller or admin who can save Settings → Documents
steps:
1. [Reader] Documents → Filters: read the groups from the top.
2. [Controller] Settings → Documents → the column list: on the Document type row press ★ in the Filter cell. Leave "For" on Everyone; add two terms by typing part of each name; choose the Casting department in "For" and add three deeper terms in a chosen order (use ↑ ↓); Done; Save the settings.
3. [R1, then R2] Documents → Filters → Document type.
4. [Reader] Filters → Process area: open a branch with ▸; tick a term three levels down and a second term in another branch; tick a parent; type part of a deep term's name in the search box.
5. [Controller] Settings → Documents: untick Filter on a column and read its ★; reopen ★ on Document type and remove every term for Casting; Done; Save.
6. [R1] On a column whose term set holds 14 terms or fewer and has a featured list for Casting: reload Documents and open Filters at once, before anything else; read the pills, then press "Show all n".
expected: step 6 the pills are Casting's own from the first paint, never the Everyone list for a moment; "Show all n" follows them and brings out every other term of the set after the featured ones, each pickable; "Show fewer" folds them again; a longer set keeps its search box or tree and has no such link; step 1 the groups read Status (or "Showing approved documents only" with its button), then Document type, then Process area, then the rest — Importance / risk is below Process area; the phone's selects are unchanged; step 2 the ★ opens "Featured terms — Document type" with a "For" list of Everyone, each site and each department; the list under the box narrows as you type, shows each term's path, and Enter adds without closing; the ★ turns on once a list exists; nothing is saved until the settings' Save; step 3 R1 sees Casting's three terms leading the pills in the order set; R2 sees the two set for everyone; a term at any depth can be featured; picked terms that are not featured stay in sight ahead of them; step 4 Process area is a tree, opened at the reader's own site and department with other branches closed; ticks at any level add to the filter chips and the register follows; a ticked parent shows everything under it ticked and greyed ("included by the level above") and matches documents on any of them; the search shows the matching terms with the path down to each; the "compare across sites" picker is still above it; step 5 ★ is disabled on a column that is not a filter; with Casting's list emptied R1 falls back to the list for everyone

### UAT-DOC-094 — A tall window loads past the first 20 documents
persona: reader
modules: docs/listView.ts docs/docsTiles.ts docs/docsScreen.ts
preconditions: a library (or libraries) with more than 70 documents; a large monitor, the browser window maximised so the first 20 rows leave empty space below them
steps:
1. Open Documents in the list view and wait for the rows. Do not scroll and do not change the view.
2. Scroll to the end of the list; keep scrolling.
3. Reload; switch to Tiles; repeat steps 1 and 2.
expected: step 1 the list goes on past its first 20 documents by itself until the rows fill the window and more — the line under the title counts up ("70 documents of 111 matching") without a click; step 2 every scroll to the end brings the next documents until the count reaches the total; step 3 the tiles behave the same

## Journey — the 2026-11-25 round, tranche R1

### UAT-DOC-103 — A refused step puts the document back, and Word's lock is said plainly
persona: reviewer
modules: docs/bracket.ts docs/refusal.ts docs/lifecycleCmds.ts docs/editProperties.ts docs/accessRequests.ts docs/docsScreen.ts
preconditions: a standard in review with you as a reviewer, NOT checked out; Word for the web available; a second document you hold checked out
steps:
1. Open the first document in Word in another browser tab and leave it open. In LeanBoard press Review complete on it.
2. Read the message. Press Review complete again at once.
3. Close the Word tab, wait a few seconds, press again.
4. On the document you hold checked out, with it open in Word, press Check in… and confirm.
5. As an owner, Edit properties on an approved standard, type a change, and have the save refused (a value SharePoint will not take, or the document open in Word).
expected: step 1 the dialog reads "Nothing was changed. This document is open in Word. Close it there, then press again." and stays ready; the document is NOT left checked out to you (its lock is gone from the register and the card); step 2 the same line, with "Word can hold a document for a moment after it is closed. Wait a few seconds and press again."; step 3 the step lands; step 4 the notice says the document is open in Word — your own check-out is still yours, with your work in it; step 5 the form keeps what you typed, the message starts "Nothing was changed." and the document is not left checked out; where a check-out was yours BEFORE the step, the message ends "It was already checked out, and still is." — never a document left checked out to someone who did not ask for it (2026-11-25 reports 14 and 16). Someone else's lock names them: "<Name> has this document open in Word. Ask them to close it, then press again."

### UAT-DOC-104 — Every hand-over asks how to tell the next person
persona: owner
modules: docs/notifyModel.ts docs/notifyPanel.ts docs/lifecycleCmds.ts
preconditions: a standard in draft with NO reviewers named; a colleague who can be a reviewer; an approver named; Teams
steps:
1. Submit for review; in the dialog add the colleague as a reviewer; type a comment; submit.
2. As the reviewer press Review complete with a comment.
3. As the owner Submit for approval.
4. As the approver Approve; then as the owner give the final Approve.
5. As a reviewer who is ALSO the document's only owner, press Review complete.
6. Have a send fail (a recipient Teams refuses).
expected: step 1 the dialog reads "✓ Submitted for review … Nobody has been told yet: choose below." — never "No reviewer is named" (2026-11-25 report 18) — and Close is greyed until one of "Send on Teams", "Send by email" or "Don't tell them" is pressed; pressing "Send on Teams" sends the reviewer added in the dialog the Teams card with the comment in it, and the line then ends "Sent by Teams card to 1 person."; once the step has landed the dialog shows ONLY its result line and the message panel — the reviewers, the Add reviewers box and the Comment box are gone; step 2 the owner's card is OFFERED as the step lands (report 15: it must not be missed, so the dialog cannot be closed until it is answered) and goes on "Send on Teams", the dialog then reading "✓ Your review is recorded. Sent by Teams card to 1 person."; step 3 the approvers' card likewise; step 4 the approver's Approve offers the owner's card the same way and must be answered; the FINAL Approve hands nothing over — its courtesy note waits in the panel under "Nothing has been sent yet", with no "Don't tell them" and a Close that works; step 5 nothing is sent and the dialog says "Nobody else to tell."; step 6 the line is a warning: the change is done and the message did not go. NOTHING is ever sent by itself (issue review 2026-12-17, issue 17): after a send the panel's buttons go and its words lock; "Don't tell them" on a review or an approval reads "Nobody was told. It is in their Document tasks." Several recipients share one group chat. Nobody is messaged about their own step

### UAT-DOC-105 — A completed review is known, and its words are read in the history
persona: reviewer
modules: docs/docsScreen.ts docs/model.ts docs/data.ts docs/viewer.ts
preconditions: a standard submitted for review naming two reviewers, you among them (both in the Owners & Approvers group)
steps:
1. Open it; read the card. Press Review complete with a comment.
2. Read the card again. Close and reopen the document.
3. Find Review complete in the ⋯ menu or the task list and press it once more.
4. Open Details → Version history; open the "In progress" card.
5. As the owner open the document and read the card; press Submit for approval.
expected: step 1 the card reads "Awaiting your review" with "Waiting on" both names; step 2 it reads "✓ You completed your review on <date>" and "Waiting on" the other reviewer, with no Review complete button — and still does after reopening (2026-11-25 report 13: the button came back and each press made a version); step 3 a notice "Your review is already recorded" with the date, and NO new version is made; step 4 each draft row shows its comment on a line beneath it — "Submitted for review", "Review complete by <you> — <comment>" — without hovering; a draft with no comment shows no second line; step 5 the owner's card waits on the other reviewer only, and the submit asks first, naming them. If the history cannot be read the card says "Who has completed their review could not be read."

### UAT-DOC-106 — A reviewer from outside the group is let in for the cycle
persona: owner
modules: docs/reviewerSeats.ts docs/reviewerSeatsModel.ts docs/accessRequests.ts docs/lifecycleCmds.ts docs/docsScreen.ts
preconditions: a standard in draft; a colleague who is NOT in the Owners & Approvers group and not a document controller (a second account); the editors site group named in Settings → Access control; a third person who holds an edit grant on another draft (a Document Editor)
steps:
1. As the owner, Submit for review and add the outside colleague as a reviewer.
2. As that colleague, open the Teams card's link; open the document; press Review complete.
3. As the owner give the final Approve. As the colleague, open the register again.
4. As the Document Editor, on the draft they are revising, Submit for review naming another outside colleague.
5. As that draft's owner open Document tasks; read the request; press "Let them in".
6. Cancel the revision on a document with a seated reviewer.
expected: step 1 the dialog adds nothing unusual — the colleague is let in and told; step 2 they can open the DRAFT (not only the last approved version), check out and complete their review; step 3 after approval they are no longer in the editors group (Settings → Access control shows the seat gone) unless another document still has them reviewing; step 4 the dialog says "<name> cannot open the draft yet: the document's owner has been asked to let them in, and they are told once that is done." — that reviewer gets NO card yet, and the owner gets one titled "Let a reviewer in"; step 5 Document tasks lists it under "Access requests" as "<editor> named <name> as a reviewer", with "Let them in" and "Decline…"; one press seats them and sends their review-request card; step 6 the seat ends with the cancel. A reviewer who is already in the group, or a controller, is never seated. The health report does not list a seated reviewer as a seat with no grant

### UAT-DOC-107 — Two terms with one name stay two terms
persona: controller
modules: docs/ingestionModel.ts docs/ingestionScreen.ts docs/filterModel.ts docs/docsScreen.ts
preconditions: a term set with the SAME name under two parents (Process area: "General" under two areas); documents tagged with each; an ingestion task holding a file already tagged with one of them
steps:
1. In the ingestion task open that file's Process area cell; read which term is selected; apply without changing. Reload the task.
2. Drag that cell's value down over two other files with the fill handle. Save. Open each file's cell.
3. In Documents tick ONE library, open Filters and pick the first "General" (under its own parent). Read the list.
4. Pick the other "General" instead. Read the list. Export the list.
5. Tick a second library and repeat step 3.
expected: step 1 the cell opens on the term the file really carries — the right parent — and applying leaves it unchanged (2026-11-25 report 5: it came back as the other "General"); step 2 the two files receive the SAME term, by its id; step 3 the list holds only documents tagged with THAT "General" — none tagged with the other one; step 4 the other set, with no overlap, and the export holds the same rows as the screen; step 5 the same with several libraries. A file from before term ids were kept, tagged with a name two terms share, opens its cell with nothing selected and the fill handle carries nothing — the app does not guess

### UAT-DOC-108 — What the preview cannot show, said where it matters
persona: approver
modules: docs/viewer.ts docs/docsScreen.ts docs/rows.ts
preconditions: a Word standard awaiting your approval, edited with tracked changes; a PowerPoint awaiting approval; a multi-page PDF file; a multi-page Word file
steps:
1. Open the Word standard. Read the card. Press "Open in Word".
2. Open the PowerPoint. Read the card.
3. Open the multi-page Word file; note the page it opens on.
4. Open the PDF file. Read under the preview. As a super admin read the same place.
expected: step 1 above the decision buttons one line reads "Tracked changes do not show in this preview." with "Open in Word ↗" beside it; the button opens the document in Word, where the tracked changes show (2026-11-25 report 17); step 2 no such line — it is for Word files only; an owner looking at their own document with nothing to decide sees no line either; step 3 the preview opens at the top of page 1 (report 11 — a try: the cause was never found); step 4 where the app can show the whole PDF it does; where it falls back to a picture of the first page a line under it reads "This shows the first page only. Use Open in new tab for the whole document." (N4), and a super admin also reads "Why:" with the step that failed, the host it asked and what came back — never a signed address

## Journey — the 2026-11-25 round, tranche R4 (controller tools)

### UAT-DOC-109 — Change properties: the preview names what changes and what is skipped
persona: controller
modules: docs/bulkChange.ts docs/bulkChangeModel.ts docs/docsScreen.ts
preconditions: a document controller; a process area (or another several-valued term property) carried by at least six documents in Controlled standards: some approved, one in review, one checked out to someone else, one DRAFT (being revised or never approved); one document that does not have the term
steps:
1. As a reader, then as a controller, open the Documents ⋮ menu.
2. Filter the register to the process area. Choose "Change properties…". Read the dialog and the Preview button.
3. Choose the property. Read the operations offered. Choose "Replace one with another", pick the area you filtered by and a different one to replace it. Read the Preview button.
4. Give a reason and press Preview.
5. Open "Skipped". Untick one document. Press Back, then Preview again.
6. Press Close.
expected: step 1 "Change properties…" is in the menu for a controller (and a super admin) only; step 2 the dialog says it works on every document the current filters match, naming the libraries; Preview is greyed with "Choose a property."; the list of properties is the one the Edit properties form shows for that library — a column hidden in Settings → Documents → Document columns (SharePoint's own "Image Tags", for one) is NOT in it — and it has no status, no document id, no name and no date; step 3 a several-valued property offers Set to, Add, Remove, Replace one with another and, where it is not required, Clear — a single-valued one offers Set to and Clear, and no choice at all where it is required; Preview stays greyed and its tooltip says what is still needed, the reason last; step 4 the count line reads "N of N documents will change, M are skipped." with an estimate and "the tab has to stay open"; each document is a row with a tick, its library and stage, and the present value struck through beside the new one — only the replaced value moves, its other values stay; the DRAFT is listed to change and marked "Being revised or not yet approved: this change is part of the draft, and is lost if the revision is cancelled."; step 5 the skipped list gives each document's reason — "It is in review.", "Checked out to <name>.", "… does not have “<value>”."; the button counts the ticked documents; Back keeps the property, the values and the reason; step 6 NOTHING was written — every document is as it was

### UAT-DOC-110 — Change properties: the run, a document that fails, and the report
persona: controller
modules: docs/bulkChange.ts docs/bulkChangeModel.ts docs/bracket.ts docs/publish.ts
preconditions: the set of UAT-DOC-109; one of its approved documents OPEN IN WORD on another device (or by another person) so its check-in is refused
steps:
1. Preview the change of UAT-DOC-109 with a reason. Press "Change N documents". Watch the line under the list.
2. Read each row's result and the summary.
3. Press "Download report" and open the file.
4. Close. Open one changed approved document: its properties, its version history. Open the draft.
5. Close the document in Word. Filter the same way and run the SAME change again.
expected: step 1 the line counts "Changing 2 of N · about … left"; the Close button reads Stop while it runs (Stop finishes the document in hand); step 2 each row ends "Changed ✓" or with its reason; the document open in Word reads that it is open in Word and that NOTHING WAS CHANGED — it is not left checked out to you; the summary gives the counts and how many documents a minute the run managed; step 3 a CSV whose first line says who ran what, when and why, then one line per document and property: the old value, the new value, the result and the reason — the skipped and unticked documents included; step 4 the property carries the new value and the others it had; the history has a new version whose comment reads "Bulk change by <you>: <property>: “A” replaced with “B”. Reason: <reason>", published — readers see it without a separate approval; its effective date and review date are as they were; the draft carries the change as a draft; step 5 the preview lists only the document that failed — every document that already has the new value is skipped with that reason — and the run changes it

### UAT-DOC-111 — Change properties: several at once, and Importance
persona: controller
modules: docs/bulkChange.ts docs/bulkChangeModel.ts docs/model.ts
preconditions: four approved documents of Low importance with an effective date and a review date; Importance mapped to cadences in Settings → Documents (High shorter than Low); a tags property
steps:
1. Filter to the four. "Change properties…": Importance, Set to High. Press "＋ Another property": Tags, Add, a tag. Give a reason. Preview.
2. Read each row.
3. Run it. Open one document's properties and its history.
4. Preview "Tags, Remove" of a tag on a library where Tags is REQUIRED and a document has only that tag.
expected: step 2 each row shows both changes, and a line "Review date: <old> → <new>" counted from the document's EFFECTIVE date by the new cadence; a document whose new review date is already past says it becomes due for review at once; step 3 ONE new version per document carrying both changes and "Review date now <date>" in its comment; Importance, the cadence and the review date agree; the EFFECTIVE DATE IS UNCHANGED (the last approved or reviewed date is never written by a bulk change); a document made due appears under Review due in Document tasks; step 4 that document is skipped: "Tags is required here and would be left empty." A bulk change of any property other than Importance moves no date

### UAT-DOC-112 — Rename a document
persona: controller
modules: docs/controllerCmds.ts docs/controllerCmdsModel.ts docs/docsScreen.ts
preconditions: a document controller; an approved document in Controlled standards; a second document in the same folder; a link to the first copied from the app ("Copy link") and one made in another document's Linked documents; a library that maps a "Prior names" column, if the site has one
steps:
1. As the document's owner (not a controller) open its menu. Then as a controller.
2. Choose "Rename…". Read the dialog. Type the SAME name; a name with a colon; the second document's name.
3. Type a new name and a reason. Press Rename.
4. Read the register, the document's history and its properties.
5. Open the two links made before the rename.
6. Try "Rename…" on a document in review, and on one checked out.
expected: step 1 "Rename…" is offered to a controller only; step 2 the name is in a box with the file type beside it, fixed; the button is greyed with its reason — "That is the name it has.", "A name cannot hold :"; a name already in the folder is refused when pressed: "Nothing was changed. “<name>” is already in this folder."; step 3 the dialog closes and the status line reads "Renamed to “<new name>”."; step 4 the register shows the new name; the history has a new version, published, whose comment reads "Renamed from “A” to “B” by <you>. Reason: <reason>"; where the library has Prior names the old name is in it, and the Title is the new name without its file type, whatever it held before; step 5 both links still open the document; step 6 neither is offered Rename. Known: a link copied from SharePoint's own address bar before the rename stops working

### UAT-DOC-113 — Correct the effective date
persona: controller
modules: docs/controllerCmds.ts docs/controllerCmdsModel.ts docs/docsScreen.ts
preconditions: a document controller; an approved document with an effective date and a review date (an ingested one whose date is wrong is the real case); its Importance mapped to a cadence
steps:
1. Open the document's menu and read the command's name. Compare it with the column's title in the properties pane.
2. Choose it. Read the dialog. Pick tomorrow; pick the date it already has.
3. Pick a date some years back and read the line under it. Give a reason. Press "Correct the date".
4. Read the properties, the history and Document tasks.
5. Look for the command on a draft, on a document in review, and as the document's owner.
expected: step 1 the command takes the COLUMN'S OWN TITLE — "Correct effective date…" where the library calls it Effective date; step 2 the dialog shows the date it has now; a future date cannot be picked; the same date reads "That is the date it has."; step 3 "Review date will be <date>." — the corrected date plus the document's cadence — and, when that is already past, "That is already past: the document will be due for review at once."; step 4 both dates are the new ones; the history has a new version, published, whose comment reads "<Column> corrected from <old> to <new> by <you>. Review date now <date>. Reason: <reason>"; a document made due is under Review due; the cadence is unchanged; step 5 the command is offered on approved, superseded and obsolete documents, to controllers only. Known: Mark reviewed stamps the SAME column — correcting it back to an approval date undoes a later review

### UAT-DOC-114 — Approve on behalf of someone, with evidence
persona: team
modules: docs/lifecycleCmds.ts docs/onBehalfModel.ts docs/viewer.ts store/attachments.ts attachments/model.ts docs/docsScreen.ts
preconditions: a document awaiting approval that names two approvers and an owner; a document controller who is NEITHER; an email or PDF to attach; Teams reaches the approvers and the owner
steps:
1. (controller) Open the document and press Approve. Read the dialog and the Approve button.
2. (controller) Tick one approver. Press "Attach evidence…" and choose the file. Add a comment. Press Approve.
3. (controller) Read the dialog after it lands.
4. (that approver) Read Teams.
5. (anyone who can open the document) Open its version history.
6. (controller) At the owner's step press Approve again.
7. (a named approver who is also a controller) Press Approve on a document awaiting THEIR approval.
expected: step 1 the dialog has "On behalf of" with a red asterisk listing the document's named approvers, none ticked; Approve is greyed with "Still needed: On behalf of"; step 2 the file is a chip that can be removed; step 3 the status has moved; the dialog stays open with a panel "Tell the person it was approved for" — "Send on Teams", "Send by email", "Don't tell them" — and cannot be closed until one is pressed; nothing has been sent yet; step 4 after "Send on Teams", ONE card, "Approved on your behalf — <document>", saying who endorsed it in their name, that evidence was attached, the comment, and to speak up if it was not agreed; step 5 that version's comment reads "Approved by <controller> on behalf of <approver> — <comment>" and its row shows "📎 Evidence" with the file, which opens; step 6 "On behalf of" now offers the OWNER, already ticked (one person: nothing to choose); the comment names both; step 7 no "On behalf of" at all — they approve in their own right. If a file cannot be saved the approval still stands, the dialog says so and "Attach again" retries it

### UAT-DOC-115 — Document tasks: act from the list
persona: owner
modules: docs/docsScreen.ts docs/taskRows.ts docs/lifecycleCmds.ts
preconditions: documents awaiting your approval (one a Word file), one awaiting your review, one checked out to you, one with its review due
steps:
1. Press "Document tasks". Read the rows of each group.
2. On a document awaiting your approval press Approve. Read the dialog. Press "Open document".
3. Open Document tasks again. Press Approve on the Word file. Read the dialog, then approve.
4. Press "Review complete" on the review row; "Check in…" on the checked-out row; "Mark reviewed…" on the review-due row.
5. Press Escape with a dialog open over the list, then with the list alone.
expected: step 1 Awaiting your approval → Approve, Request revision, Open; Awaiting your review → Review complete, Open; Checked out to you → Check in…, Discard, Open; Review due → Mark reviewed…, Open; Flagged for review → opens the document, no button; step 2 THE SAME Approve dialog as on the document, over the list, with a line "You have not opened this document here." and "Open document", which opens it; step 3 for the Word file the line also reads "Tracked changes do not show in the preview." with "Open in Word ↗"; when the step lands the list reads again and the row has left it; the badge follows; step 4 each opens its own dialog as on the document, and the row leaves when it lands; a reviewer who had already finished is refused by the dialog's own message (the list cannot know); step 5 Escape with a dialog open leaves the list where it was; with the list alone it closes the list. One document at a time: there is no "approve all"

## Journey — the 2026-11-25 round, tranche R6 (the Documents screen)

### UAT-DOC-116 — The columns are yours: they hold through a library change and across visits
persona: reader
modules: docs/docsScreen.ts docs/views.ts docs/prefs.ts
preconditions: three exposed libraries, all ticked; a saved view of your own that names different columns; a link to a view someone else shared
steps:
1. ⋮ → Choose columns: pick a set and an order; Apply. Set a filter, type a search word and sort by a column.
2. Untick one library. Tick it again. Click a library's name to show it alone.
3. Open Favourites, then "← Back to libraries".
4. Close the app completely and open Documents again.
5. Open your saved view. In Choose columns change a column and Apply. Close the view (Views menu).
6. Open the shared link. Then open Documents from the hub again.
7. ⋮ → Choose columns → "Reset to default".
expected: step 2 the columns, the filter, the search word and the sort ALL stay through each library change (before 2026-11-27 a library change dropped all four); a library that does not carry one of your columns shows blank cells in it; step 3 Favourites shows your columns; back in the libraries the filter and search are as you left them; step 4 Documents opens with YOUR columns, on whatever libraries are ticked; step 5 the view shows ITS columns; the change you make there changes the screen only — closing the view brings your own columns back unchanged ("Update view" is what changes the view); step 6 the link shows its columns while it is open; opened afresh, Documents shows yours; step 7 the default columns return and stay on later visits

### UAT-DOC-117 — Library is a column you choose
persona: reader
modules: docs/docsScreen.ts docs/registerCells.ts docs/rows.ts
preconditions: two or more libraries ticked; no columns chosen yet (press Reset to default first); a saved view made BEFORE this build that names columns
steps:
1. Read the register's columns. Tick one library only and read them again.
2. With several libraries ticked: ⋮ → Choose columns. Read the list. Untick Library; Apply.
3. Choose columns again: tick Library and drag it to the end; Apply. Tick one library only.
4. Open the older saved view with several libraries ticked.
5. ⋮ → Export register (CSV).
expected: step 1 with the DEFAULT columns Library shows beside Document when several libraries are ticked and not when one is — as it always did; step 2 "Library" is a row in the chooser, ticked; unticked, the column is gone although several libraries are in view; step 3 it shows where it was dragged — and still shows with one library ticked, because it was asked for; step 4 the older view opens WITHOUT the Library column (it could not be chosen when the view was made): tick it and "Update view" to bring it back; step 5 the export always has its Library column. On a phone the library still reads in the line under each document's name

### UAT-DOC-118 — The Libraries card folds to one line
persona: reader
modules: docs/docsScreen.ts docs/views.ts
preconditions: three or more exposed libraries, two ticked; a laptop-height window
steps:
1. Read the Libraries card. Press its heading.
2. Hover the folded line. Read the browse tree beneath.
3. Close the app and open Documents again.
4. Press the heading again. Read a library name's tooltip.
expected: step 1 the heading has a small arrow; pressed, the card is ONE line, "Libraries · 2 of 3", and "Select all" is gone; step 2 the tooltip names the ticked libraries; the browse tree has the room the card gave up; step 3 it is still folded — remembered for you; someone who never folded it sees it open; step 4 the libraries are back; a name's tooltip reads "Show only this library" (it always did — report 7)

### UAT-DOC-119 — The Filters pane is as tall as the window, with larger arrows
persona: reader
modules: docs/docsScreen.ts
preconditions: a filterable column whose term set is a tree three or more levels deep; a tall window, then a short one
steps:
1. Press Filters in a tall window. Read where the pane ends.
2. Make the window short and press Filters again.
3. In a term tree press a branch's arrow. Then click a branch's NAME.
expected: step 1 the pane reaches from under the Filters button to the bottom of the window, and is wider than before (480, or the phone's width); step 2 it fits the shorter window and its list scrolls inside it; step 3 the arrow is a larger target (32 by 32) and opens or closes the branch; a click on the NAME ticks the term as a filter, as it always did — only the arrow expands

## Journey — backlog programme tranche 5 (search pickers and the ingestion grid's keys)

### UAT-DOC-120 — A document's person fields search as you type
persona: controller
modules: docs/peopleField.ts docs/fieldEditors.ts docs/accessGates.ts shared/ui/typeAhead.ts
preconditions: a controlled library whose form shows Owner, Approvers and Reviewers; the owners & approvers group with six or more members; a colleague in the directory who is in neither group
steps:
1. Edit properties on a document. Click into Owner without typing.
2. Type two letters of a group member's name. Press ↓ then Enter.
3. In Reviewers type three letters of the colleague's name and wait.
4. Pick the colleague with the mouse, then type another name straight away.
5. With a list open press Escape. Press Save.
expected: step 1 the group is listed under the box, in a list that floats over the form and scrolls by itself; step 2 matches show at once, ↓ lights the next one, Enter picks it and does NOT press Save; step 3 group members and controllers that match show at once, "Searching…" under them, then the colleague under "In the directory"; step 4 the chip is added and the cursor is still in the box; step 5 Escape closes only the list, the form stays open; Save writes the same people as before the change

### UAT-DOC-121 — Add reviewers, the hand-over and the Filters pane use the same people search
persona: controller
modules: docs/lifecycleCmds.ts docs/roleReassign.ts docs/docsScreen.ts docs/peopleField.ts
preconditions: a draft document; two documents naming one person as owner; a filterable Owner column
steps:
1. Submit the draft for review. In "Add reviewers…" type a name, pick it, type a second name, pick it.
2. Open the hand-over (Reassign roles). Click into "With". Untick Owner and Approvers and type three letters of someone outside the group.
3. Press Filters. Under Owner type a name and pick it with ↓ and Enter.
expected: step 1 both reviewers become chips without the cursor leaving the box; a person already added is not offered again; step 2 the group is listed on the click; with only Reviewers ticked the directory is searched too, under its own heading; step 3 the register filters to that owner and the pane shows the person as a pill

### UAT-DOC-122 — The ingestion grid's editor answers to Enter and Escape
persona: controller
modules: docs/ingestionScreen.ts docs/ingestionDraft.ts
preconditions: an ingestion task with four or more files; a term column, a person column and a notes column in the grid
steps:
1. Click a term cell in the first row. Choose a value and press Enter.
2. In the editor now open on the second row, press Escape.
3. Press Enter on the cell to open it again, choose a value and press Shift+Enter.
4. Open a person cell, type a name, press Enter with the list open, then Enter again.
5. Open a notes cell, type a line, press Enter, type a second line, then Ctrl+Enter (⌘ Enter on a Mac).
6. In a text cell press Shift+Enter.
expected: step 1 the value is set, the cell is marked changed and the cursor is on the same column one row down; step 2 nothing changes and the cursor is back on that cell; step 3 the value is set and the cursor moves one row UP; step 4 the first Enter picks the person, the second sets the cell and moves down; step 5 Enter makes a new line in notes and Ctrl+Enter sets them; step 6 the cursor moves up a row; Tab and Shift+Tab move across as before

### UAT-DOC-123 — Assignees, group members and "Add a person" search as you type
persona: controller
modules: docs/ingestionScreen.ts docs/groupMembers.ts docs/notifyPanel.ts shared/ui/typeAhead.ts
preconditions: an ingestion task you can edit; a document group you own; a lifecycle step that offers to notify people
steps:
1. Edit the task. In Assignees type two letters of someone on the app's roster, then a third.
2. Settings → Access control → Members… on the group. Type three letters of a current member's name.
3. Pick someone who is not a member.
4. After a lifecycle step, in "Add a person…" type three letters, pick with ↓ and Enter.
expected: step 1 the roster's matches show at once, the directory's follow under "In the directory" after the third letter; a pick adds the chip and keeps the cursor; step 2 the member is shown greyed with "a member" and cannot be picked; step 3 the row is busy while they are added, then the members list shows them; a refusal is said under their name; step 4 the person joins the recipients and the box is ready for the next

## Journey — backlog programme tranche 6 (the board's doc cards)

### UAT-DOC-124 — A doc card shows exactly what its pasted view shows
persona: controller
modules: docs/docsCards.ts docs/viewFeed.ts docs/docsScreen.ts docs/filterModel.ts
preconditions: a ritual board with a Standard documents card and a Document health card; documents owned by two different people; a term column where two branches hold a term of the same name (or two statuses to tick); a document with linked documents
steps:
1. In Documents filter Owner to one person. Copy link. Paste it into the Standard documents card's View setting. Read the line shown while designing, then the card.
2. Clear the filters. Tick TWO terms on one column (two statuses, or two document types). Copy link, paste, read the card.
3. Filter to a term whose name also exists in another branch. Copy link, paste, read the card.
4. Set "Has linked documents", then a custom Modified range. Copy link, paste, read the card each time.
5. Tick "Search everything" with a word in the search box. Copy link, paste.
6. Paste the Owner link of step 1 into the Document health card.
expected: step 1 the design line names the filter ("Owner: <name>") and the card lists only that person's documents — it used to list everyone's; step 2 the card shows documents with EITHER term — it used to show none; step 3 only the picked branch's documents, as the register shows; step 4 the card matches the register each time; step 5 a line on the card says it matches the words in names only; step 6 the overdue and due-soon counts are that owner's alone; a library that lacks a filtered term column contributes nothing rather than refusing

## Journey — the field document interface (field-interface-plan-2026-11-29)

### UAT-DOC-125 — A field interface: tiles, then a list of approved documents
persona: reader
modules: docs/fieldUi/page.ts docs/fieldUi/model.ts docs/fieldUi/source.ts docs/fieldUi/route.ts docs/fieldUi/store.ts links.ts main.ts
preconditions: a field interface for your site with three steps (department, area, document type), "All" on every step and "Other" on the second; its link; documents approved, in draft and filed at a department itself; a phone and a laptop
steps:
1. Open the link. Read the page before anything loads.
2. Tap a department, then an area, then a document type. Read the list.
3. Press Back (the browser's, and a phone's Back key). Tap a crumb in the breadcrumb.
4. On the area step tap "All"; go back and tap "Other".
5. Tap a document. Close it.
6. Open the link a second time.
expected: step 1 no app tabs — a top bar like the main app's, flush with the top and sides of the window: the app's logo, the fixed title "Documents", and "Scan QR code" and "Open full app" at the right (on a phone all four stay on one line); under it a breadcrumb that starts with the interface's own name, a heading ("Choose a department", "Step 1 of 3"), a search box, and the tiles at once; step 2 each step shows only the tiles inside what was tapped; the list is titled with the path walked, counts its approved documents, and shows Document, Type and Approved date, the date as 19-Jan-26 (on a phone, one document per row with type and date under the name); no draft is listed; step 3 Back goes up ONE step each time and never leaves the interface by surprise; a crumb jumps to its step; step 4 "All" lists everything in the department; "Other" lists the documents no area tile reaches, those filed at the department itself among them; step 5 the whole document opens in the app's viewer; step 6 the tiles show at once, and a list seen before shows at once with "Fetched at …" until the fresh one lands

### UAT-DOC-126 — A field interface: search, an empty place, no signal, a link to a place
persona: reader
modules: docs/fieldUi/page.ts docs/fieldUi/cache.ts docs/fieldUi/model.ts links.ts
preconditions: the interface of UAT-DOC-125; a path the admin knows to be empty; a way to drop the signal (flight mode)
steps:
1. On the first step type two words of a document's name in the search box. Go into a department and search again.
2. Clear the search. Walk the empty path.
3. On a list press ⋮ beside the search. Copy the link; scan the QR code with a second device.
4. Open a list, then drop the signal and open another place. Restore it.
5. Open the interface's link with one tile id in it changed to nonsense.
expected: step 1 the tiles give way to results across the whole interface, then only within the department ("Results for …", "n approved documents in <place>"); step 2 "No approved documents here", with one button back up a level; step 3 the link opens the SAME place on the second device, and the code is that link; step 4 a place seen before shows its list as last fetched with a line saying so; a place never seen says "No signal" with "Try again" after three tries by itself; with the signal back it loads; nothing is asked of the device's storage for a document — one always opens from SharePoint; step 5 the page opens as far along the path as it still makes sense, never an error

### UAT-DOC-127 — A field interface: a document's menu, "My favourites", the page's menu, Back closes a document
persona: reader
modules: docs/fieldUi/page.ts docs/fieldUi/actions.ts docs/fieldUi/source.ts docs/docFlagsModel.ts docs/docsScreen.ts docs/favouriteRows.ts
preconditions: the interface of UAT-DOC-125; a document with a named owner who is not you, and one with no owner; a phone and a second device; the Documents tab open beside it for comparison
steps:
1. Compare a list in the field interface with the Documents register: the header, a row, the file-type chip, the name, a date.
2. On a list press ⋮ on a document's row. Press "Add to favourites". Open the menu again.
3. Go to the first step. Tap "My favourites". Open a document from it. Press ⋮ on one and "Remove from favourites".
4. Open the Documents tab of LeanBoard and read your favourites there.
5. On a list press ⋮ and "Flag for review" on the document with an owner. Choose a level, write a comment, send it. Do the same on the document with no owner, and read who will be told before sending.
6. Press ⋮ on a row and "Copy link"; paste it on the second device.
7. Press the ⋮ beside the search box. Scan the QR code. Press "Report a problem" and send a report.
8. Open a document from a list. Press the phone's Back key (or the browser's Back).
expected: step 1 the list is the register's table — the same header cells with ▴ or ▾ on the sorted column, the same row height and type size, the same chip and name cell; a date reads 19-Jan-26; step 2 the menu offers exactly Add to favourites, Copy link and Flag for review — no QR code — and pressing ⋮ does not open the document; the second time it reads "Remove from favourites"; step 3 "My favourites" is the first tile, with a star; it lists what you starred with the list's own columns filled in (Type, Approved …) under the same headings as any list, one line each with its ⋮ at the right of the row on a wide screen and a phone alike; the ⋮ offers Copy link and Flag for review as on any row; each opens in the viewer, and a removed one leaves the list at once; step 4 the same favourites show in Documents — one list for a person, not one per interface; step 5 the same flag dialog as the Documents register; the owner is named as who will be told and receives the Teams card; with no owner the document controllers are named; the document then carries its flag in the register; step 6 the link opens THAT document in LeanBoard on the second device; step 7 the page's menu offers "Copy link to this place", the place's QR code and "Report a problem"; the code opens the same place; the report is LeanBoard's own (it reaches Settings → Issues) and carries the interface's name and the place; step 8 Back closes the document and leaves you on the same list — it does not jump up a step

### UAT-DOC-128 — Shared views belong to a site, or to the whole company
persona: controller
modules: docs/docsScreen.ts docs/sharedViews.ts docs/sharedViewsStore.ts docs/views.ts docs/siteChoice.ts
preconditions: a shared ("site") view saved before this release; a controller whose person row names a site; a second controller whose row names ANOTHER site; a controller with no site on their row; a site admin who is not a controller; a reader at the first site; a super admin
steps:
1. As the first controller open the views menu (⋮ beside the register's title). Read the groups and the buttons beside the name box.
2. Set a filter, type a name and press "Save for <your site>". Open the menu again.
3. As the reader at that site, and as the second controller, open the views menu.
4. As the first controller open the new view, change a filter, and press "Update the <site> view". Rename it. Try to rename it to the name of another view of the same site.
5. As the first controller look for Rename and Delete on a company view.
6. As the second controller save a view of the SAME name for their own site. As the super admin open the menu.
7. As the site admin save a view for the site. As the controller with no site look for a button to save a shared view.
8. As the super admin press "Save for…", choose "Whole company", then again choosing a site.
9. As the first controller delete the site's view and read the question.
expected: step 1 the old view is under "Company views"; the button reads "Save for <the site on your row>"; step 2 the view is listed under "<Site> views", ticked as the open one, and the title reads "View · <name>"; step 3 the reader sees it and can open it, with no Rename or Delete on it; the second controller does not see it at all; step 4 the update is kept; the rename shows at once; a rename onto a name the site already has is refused in words and changes nothing; step 5 a company view has neither — only a super admin has them; step 6 both views exist and each site sees its own; the super admin's menu shows their own site's views and the company's; step 7 the site admin has "Save for <site>" and Rename and Delete on the site's views; the controller with no site has no button for a shared view; step 8 a small question offers every site and "Whole company"; the view lands where chosen; step 9 the question says everyone at the site loses it and that the documents are untouched

### UAT-DOC-129 — "Field interfaces…" in the Documents menu
persona: reader
modules: docs/fieldUi/entry.ts docs/docsScreen.ts docs/fieldUi/store.ts docs/fieldUi/model.ts
preconditions: two field interfaces for your site in an order set in Settings, one company-wide interface, one for another site; a site admin; a person whose site has none
steps:
1. In Documents press ⋮ ("More actions") and "Field interfaces…".
2. Tap an interface. On the field page press "Open full app", then the browser's Back.
3. As the site admin open the same list and press "Manage in Settings".
4. As the person whose site has no interface, open the list.
5. On a phone open Documents.
expected: step 1 a short list: your site's interfaces in the order Settings gives them, each with its steps in words, then "Whole company" with the company-wide one; the other site's interface is not there; Documents opened no slower for it (the list is read when the item is pressed); step 2 the interface opens in the SAME window at its first page; "Open full app" returns to Documents and Back returns to the interface; step 3 the site admin has "Manage in Settings", which opens Settings → Document interfaces; a reader has only Close; step 4 the company-wide interfaces only, or "No field interfaces for <site> yet." when there are none; step 5 the phone register has no ⋮ menu, so a "Field interfaces" button sits under its filters and opens the same list

### UAT-DOC-130 — A field interface: Scan
persona: reader
modules: docs/fieldUi/scan.ts docs/fieldUi/page.ts docs/fieldUi/actions.ts links.ts vendor/qr/decode.js cameraProbe.ts
preconditions: printed (or on a second screen) QR codes for: a place inside a field interface, a document, a Documents view ("Copy link to this view" made into a code), and something that is not LeanBoard (any website); an iPhone with the Power Apps app, an Android phone, and a laptop browser; a device whose camera you can refuse
steps:
1. On the iPhone open a field interface and press "Scan QR code" in the top bar. Allow the camera if asked.
2. Point it at the code for a place.
3. Press Scan again and point it at the document's code. Close the document with Back.
4. Scan the Documents view's code. Press "Scan again" without opening it, then scan it once more and press "Open in the full app".
5. Scan the code that is not LeanBoard. Press "Copy".
6. Press Scan and then Cancel. Press Scan, then put the app in the background and return.
7. Repeat steps 1 to 3 on the Android phone, and on the laptop.
8. On a device where the camera is refused (decline the prompt, or block the camera for the site), press Scan. Press Scan a second time. Allow the camera in the browser's settings and press "Try again".
9. Settings → My profile → Camera test on the iPhone.
expected: step 1 the camera's picture fills the page with a square to aim at, "Point the camera at a LeanBoard QR code" and Cancel; step 2 the page goes to that place within a second or two ("Checking the code…" may show first on a phone, where the link is proven against the app's own interfaces), with no reload, and the camera is off; a code for an interface of ANOTHER environment is shown as text, with a line saying what this device knows the app as; step 3 the document opens in the viewer over the page; Back closes it and leaves the place as it was; a document outside the interface's scope opens too, if you may read it; step 4 a panel says the code is for a Documents view and that opening it leaves the page — nothing opens until "Open in the full app" is pressed, which then opens Documents in that view; step 5 a panel says it is not a LeanBoard code, shows its text, and opens NOTHING; Copy puts the text on the clipboard; step 6 Cancel closes the camera; a page sent to the background has its scanner closed and the camera off; step 7 the same on Android (which reads codes with its own reader) and on the laptop IF the Power Apps window allows the camera there; step 8 a panel says the camera is not available here, in words that say why, and that the phone's own camera can still read the same code; the second press shows it at once without asking; "Try again" asks afresh and scans once the camera is allowed; step 9 the test reads "READS QR CODES BY ITSELF: NO. LeanBoard's own reader is used on this device."; at no step is a picture stored or sent anywhere

### UAT-DOC-131 — A QR code scanned with the phone's own camera opens the Power Apps app
persona: reader
modules: links.ts docs/fieldUi/linkDialog.ts docs/fieldUi/page.ts docs/fieldUi/source.ts docs/docsScreen.ts
preconditions: an iPhone and an Android phone with the Power Apps app installed and signed in; on a second screen: a field interface's code for a place (Settings → Document interfaces → ⋮ → Link and QR code), the code from a field page's own ⋮ menu, and a document's code (Documents → ⋮ on a row → Share document…)
steps:
1. With LeanBoard CLOSED on the phone, point the phone's own camera at the place's code and tap what it offers.
2. With LeanBoard OPEN on some other page, scan the same code with the phone's camera.
3. Repeat step 1 with the document's code, and with the code from the field page's ⋮ menu.
4. Repeat on the other phone.
5. On a laptop, paste the link from "Copy link" into the browser.
expected: step 1 the phone offers to open Power Apps (not a web page), and the Power Apps app opens LeanBoard at that place; step 2 the app restarts into that place — the code carries restartApp=true, which Microsoft documents for canvas apps; IF it only brings the app forward where it was, record that: the Scan button inside the field page is then the way to move a running app; step 3 the document opens by itself with no app chrome; the place opens; step 4 the same, unless the organisation's device policy sends links to the browser; step 5 the web link opens LeanBoard in the browser at the same place — a laptop cannot follow the code's link

### UAT-DOC-132 — A person whose mail address differs from their sign-in name is still themselves
persona: owner
modules: identity.ts identityLearn.ts runtime.ts main.ts docs/rows.ts docs/docsScreen.ts docs/notifyModel.ts docs/notify.ts docs/docFlagsModel.ts docs/ingestionModel.ts docs/siteScope.ts docs/accessRequests.ts docs/tagProposals.ts store/people.ts logins.ts docs/sp.ts
preconditions: a person whose mail address is NOT their sign-in name (in Outlook their address reads differently from what they sign in with), in the Owners & approvers group, named as the owner of one document, an approver of another and a reviewer of a third; a second person, a controller; a third person whose two addresses are the same
steps:
1. As the first person open Settings → Access diagnostics and run it. Read the line under "Signed in as".
2. Open the document they own. Read the commands offered. Check it out and look at its row in the register.
3. Open the document they approve, and the one they review.
4. As the controller, flag the first document for review and send the card. Then run a lifecycle step on a document the first person must hear about, and press "Send on Teams".
5. As the first person, run a step whose next person is themselves and one other. Read who the message goes to.
6. As the third person, repeat steps 2 and 4 with their own documents.
7. As the controller, name the first person as an approver on a fourth document (Edit properties), reassign a role to them (Reassign roles), and approve an edit-access request of theirs.
expected: step 1 the diagnostic says "also known by" and their mail address; step 2 the owner's commands are offered exactly as for any other owner; the row reads "✎ you", not another person's lock; step 3 the approver's and the reviewer's commands are offered; step 4 the Teams card and the message both ARRIVE with the first person (before this fix: "Could not open the chat … 'user@odata.bind' field is missing"); step 5 they are not offered themselves as a recipient; step 6 nothing has changed for a person whose two addresses are the same; step 7 each save lands and SharePoint shows THAT person in the column (and seated in the editors group) — the app writes them by their sign-in name, which is the login SharePoint knows them by

### UAT-DOC-133 — The link in a message opens the document
persona: reviewer
modules: links.ts docs/docsScreen.ts screens/hub.ts docs/docSolo.ts docs/notifyPanel.ts docs/flagDialog.ts
preconditions: a "needs your review" message from a lifecycle step, a flag card, and an access request, each received on Teams and by email; a Documents view link; a priorities view link; a document's "Share document…" link
steps:
1. With LeanBoard closed, follow the link in the review message, from Teams.
2. Close the document. Change a column in the register (Choose columns), within a few seconds of the document opening.
3. With LeanBoard open in another browser tab, follow the same link from the email.
4. Follow the link in the flag card, and the one in the access request.
5. Follow a link to a document in a library you cannot see.
6. Follow the Documents view link, the priorities view link, and the "Share document…" link.
7. A Teams send that fails for a reason of its own (send to a person with no Teams, or with the network off).
expected: step 1 Documents opens with THAT document in its popped-up view, its details open and its commands live — not the plain register; step 2 the document does not open again by itself; step 3 the same as step 1, in a new tab; step 4 each opens its own document; step 5 the register opens with a line saying the linked document's library is not available to you; step 6 each opens as it always did — the view applied, the priorities view applied, the document alone on its page; step 7 the failure is said ONCE, in the line beside the Send buttons, in plain words ("Teams could not find <name>. Send by email instead.", or "Teams did not accept it …") with no brackets, codes or request ids; the line at the top of the dialog only points to it

### UAT-DOC-134 — A field interface opens a document as Documents does
persona: reader
modules: docs/fieldUi/source.ts docs/fieldUi/page.ts docs/openWords.ts docs/docsScreen.ts
preconditions: a field interface over a production-sized library (many person and term columns); a starred document; a printed code for a document; a "needs your review" message with its link; a way to drop the network; the browser's network list open (a super admin, on a laptop)
steps:
1. In the field interface search for a document and tap a result. Then tap one from a tile's list, one from "Other" and one from "My favourites".
2. Watch the network list while a document opens, and compare with the same document opened from the Documents tab.
3. Press "Scan QR code" and scan a document's code.
4. Drop the network and tap a document. Restore it and tap again.
5. Follow the link in the message. Then, as a controller, use "Replace content" on a document and look at the viewer that reopens.
expected: step 1 each opens in the viewer without a long "Opening the document…" wait, and its properties pane fills in as it does in Documents; step 2 no request for the document's whole row is made before the viewer opens — the same requests as Documents makes; step 3 the document opens after one small request; step 4 a plain sentence ("SharePoint did not answer. Try again in a moment.") with no brackets, codes or gateway names; it opens once the network is back; step 5 the message's document opens with its commands live, and the viewer reopens on the replaced content — each as before

### UAT-DOC-135 — A view remembers the libraries it was saved with
persona: controller
modules: docs/views.ts docs/docsScreen.ts docs/docsCards.ts docs/viewFeed.ts docs/fieldUi/builderTab.ts
preconditions: at least four libraries visible to you (a person in UAT mode has the UAT library as one); a second person who cannot see one of them; a view saved BEFORE this release with several libraries ticked; a board with a document card
steps:
1. Tick three of the four libraries. Save the view as your own, and again for the site. Open another view, then reopen each.
2. Press "Copy link to this view" with the three ticked. Open the link in a new tab, and as the second person.
3. Save a view with one library ticked, and one with all ticked. Reopen each.
4. Reopen the view saved before this release. Then tick the three you meant, press "Update", and reopen it.
5. Open a three-library view, tick the fourth, and read the title.
6. Paste the three-library view's link into a document card's settings on a board.
7. Settings → Document interfaces → Saved views: read the line under the three-library site view.
expected: step 1 exactly the three are ticked each time — the fourth (the UAT library, for a person in UAT mode) stays unticked; step 2 the same three for you; the second person gets the ones of the three they can see; step 3 one library, and all libraries, as before; step 4 the old view still opens with every library ticked (it was stored as "all"); after Update it opens with the three; step 5 the title reads the view as edited, with Update offered; step 6 the card lists documents from those three libraries only; step 7 the line names the three libraries, not "All libraries"


### UAT-DOC-136 — Type a date into a date filter
persona: reader
modules: docs/docsScreen.ts docs/filterModel.ts
preconditions: a library with documents approved in different years; Filters open on a date column such as Approval date
steps:
1. Click the "from" box and type a whole date by keyboard, digit by digit: 01/01/2026. Watch the cursor and the list. Then type two more digits.
2. With that filter on, type a different date over it. Watch the list while the year is half typed.
3. Pick a "to" date from the calendar.
4. Delete the "from" date entirely. Then press Clear.
5. Filters → Modified → Custom range: set a from date and a to date → Apply range. Then leave "from" empty and apply again.
expected: step 1 the cursor stays in the box for all eight digits and the list filters once, at the last digit — never for a year such as 0002; the year never holds more than four digits (further digits type over it); step 2 the list keeps the earlier filter until the new date is complete, then changes once; step 3 the list filters at once and Clear shows beside the boxes; step 4 the list opens at that end as soon as the box is empty; Clear empties both boxes and removes the filter; the pane is never redrawn under the cursor; step 5 the list shows only documents modified in the range, the chip reads "Modified: <from> – <to>" (an open end reads "…"), and the presets are off — before 2026-12-06 Apply range did nothing
### UAT-DOC-137 — Documents menus and panes stay inside the window
persona: controller
modules: menu.ts docs/docsScreen.ts docs/viewer.ts docs/ingestionScreen.ts docs/fieldUi/page.ts docs/fieldUi/popMenu.ts
preconditions: a library with enough documents to fill the window; a saved view; an open ingestion task with documents in its grid; a window about 600 px high
steps:
1. Scroll the register so its last visible row touches the bottom of the window. Press that row's ⋮.
2. Read the menu: its groups, "Open PDF ↗", a disabled item if the document is checked out by someone else.
3. Press the register's own ⋮ (top right), then "Saved views…". Type a name in the box, press Tab to reach Save, press Save. Press Escape.
4. Open Filters. Tick values until the pane is long. Make the window shorter and open Filters again.
5. Open a document; in its viewer press ⋯. Press Escape once, then again.
6. Open "Ingestion tasks".
7. In an ingestion grid, click a term cell in the last visible row. Hover the ✓ or ⚠ ready mark of a row near the bottom of the window.
8. On a field interface page, press ⋮ beside the search, and a document's ⋮ at the bottom of a list.
expected: step 1 the menu opens above the button, whole — it used to run off the bottom; step 2 one look with every other menu in the app: a hairline between groups, never two together or one at the end; "Open PDF ↗" is still a link (a middle click opens a new tab); the disabled item explains itself on hover; step 3 the saved views open under the ⋮ in the same box; typing, Tab and the buttons work without the popup closing; Escape closes it; step 4 the pane reaches from under Filters to the bottom of the window and scrolls inside itself — one scroll bar, Done always reachable; on the short window it still ends inside the window; step 5 the first Escape closes the menu, the second the viewer; step 6 the panel is centred with its foot inside the window on a short window (it used to hang from its button); step 7 the cell editor opens above the cell when there is no room below, and so does the tip; step 8 both menus stay inside the window, the QR code whole
### UAT-DOC-138 — The tick tree: sub-types stay live, and "<Parent> only"
persona: controller
modules: docs/filterModel.ts docs/docsScreen.ts docs/views.ts docs/docsCards.ts docs/phoneRegister.ts
preconditions: a filter column that shows as a TREE (more than 14 terms, three levels deep — Document type in production, Organisation on dev) with a parent that has several sub-terms; documents tagged with the parent itself and with its sub-terms
steps:
1. Open Filters. Open a parent (Procedure) and tick it. Read the rows under it.
2. Untick one sub-type (Current Best Practice). Read the parent's box, the level above it, the list and the chip.
3. Tick that sub-type again.
4. Clear the column. Tick three sub-types, then the first row under the parent, "Procedure only".
5. Clear the column. Tick "Procedure only" alone. Close the parent's branch.
6. With a parent part-ticked, press the parent's own box. Press it again.
7. Part-tick a parent, then type part of a sub-type's name in the tree's search box; then type part of the parent's name.
8. Tick more than three terms that do not make a whole branch. Read the chip, and hover it.
9. On Organisation: tick a site, untick one department, save the view (⋮ → Saved views…), close it, open it again. Copy the view's link and open the link.
10. Add a Documents card to a board from that view.
11. Open the same view on a phone.
expected: step 1 every sub-type shows ticked and NONE is greyed or locked — before 2026-12-06 they were ticked and locked; the first row under the parent reads "Procedure only", in italics, ticked; step 2 the parent shows part-ticked (a dash in its box) and so does the level above; the other sub-types and "Procedure only" stay ticked; the list drops only Current Best Practice documents; step 3 the parent reads fully ticked again and the chip names the parent alone; step 4 the list shows documents of the three sub-types and documents tagged Procedure itself, none of the other sub-types; the parent is part-ticked; a "Procedure only" pill shows above the tree and pressing it takes it off; step 5 the list shows documents tagged Procedure itself and none with a sub-type; the closed parent still shows part-ticked; step 6 the first press ticks the whole branch, the second clears it; step 7 a search by a sub-type's name shows the parent as the path, without its "only" row; a search by the parent's name shows "Procedure only"; the ticks are as they were; step 8 the chip names three and then "+ n more", on one line; hovering shows the whole list; a pick of a term alone reads "… only"; step 9 a chip "Organisation: <Site> only, …" shows (Organisation has no chip otherwise); the view reopens with the same ticks and the same list, and so does its link — before 2026-12-06 a view kept only the first organisation pick; a view saved before this release opens exactly as it did; step 10 the card lists the same documents as the register, not the whole branch; step 11 the list is the same; the select names the picks ("<Site> only · …") and choosing a term there replaces them
### UAT-DOC-139 — The source file of a ticked document type
persona: reader
modules: docs/sourceDownload.ts docs/sourceGate.ts docs/viewer.ts docs/data.ts
preconditions: Settings → Documents → Source file download has one document type ticked (Template); a published, approved Excel or Word document of that type; a second document of that type with a revision in progress, in a library that hides drafts from readers; a document of an unticked type; a PDF of the ticked type; a superseded document of the ticked type
steps:
1. Open the published document of the ticked type. Read the header's download button, hover it, press it.
2. Open the saved file.
3. Press ⋯ in the viewer and read the menu. Press "Download as PDF".
4. Open the document that has a revision in progress.
5. Open a document of an unticked type.
6. Open the PDF of the ticked type.
7. Open the published document from a field interface page, from a Documents card on a board, and on a phone.
8. Open the superseded document of the ticked type; press ⋯ and hover "Download file".
expected: step 1 the button reads "Download file" and its hover names the file with its own extension; pressing it saves the file (or opens a new tab that saves it) under the document's own name — before 2026-12-06 only the PDF version could be saved; step 2 it is the workbook or Word file itself, with the approved content, and it can be edited; step 3 "Download as PDF" is in the menu and saves the PDF version as before; there is no greyed "Download file"; step 4 the reader still sees the last published version and is offered "Download file" — the published content, not the draft; step 5 only "Download PDF", and no "Download file" anywhere; step 6 the button reads "Download" and saves the PDF, as before; step 7 the same button and the same file from every door; step 8 the header reads "Download PDF"; "Download file" is in the menu greyed out and says the document is superseded
### UAT-DOC-140 — The source file is not offered while its author revises it
persona: author
modules: docs/sourceDownload.ts docs/sourceGate.ts docs/viewer.ts
preconditions: a document of a ticked type (UAT-SET-030) with a revision in progress that this person started
steps:
1. Open the document. Read the header's download button.
2. Press ⋯ and hover "Download file".
3. Publish the revision (or have it approved), then open the document again.
expected: step 1 the button reads "Download PDF" — the draft's file is not offered; step 2 "Download file" is in the menu greyed out, and hovering says a revision is in progress (or that the document is checked out to you) and the file can be downloaded once it is published; "Edit source ↗" is there for the draft itself; step 3 the button reads "Download file" again and saves the newly published content

### UAT-DOC-141 — An edit request whose reason holds a # or a ? is approved
persona: owner
modules: docs/sp.ts docs/accessRequests.ts docs/docsScreen.ts docs/model.ts ../../shared/sp/address.ts
preconditions: a published document this person owns; a second person who has asked for edit access to it with the reason "Need to add material number for spring washers #21306853 — is that ok?"
steps:
1. Open Document tasks. Find the request and press "Approve…".
2. Read the dialog, then press "Approve & grant".
3. Open the document's version history. Read the newest entry's comment.
4. Have the second person open the document.
expected: step 1 the dialog opens with the requester and the reason, whole; step 2 access is granted and the request leaves the list — before 2026-12-06 this failed with a message in code ("The expression … is not valid"), because the reason is part of the check-in comment and a # ended the request's address; step 3 the comment reads "Edit access granted to … by … — Need to add material number for spring washers #21306853 — is that ok?", every character as typed; step 4 they can edit

### UAT-DOC-142 — A document whose name holds # % & and an apostrophe does everything a plain one does
persona: controller
modules: docs/sp.ts docs/controllerCmds.ts docs/lifecycleCmds.ts docs/addDocument.ts docs/viewer.ts docs/model.ts ../../shared/sp/address.ts
preconditions: a working document this person may rename and revise; a template to add a document from
steps:
1. Rename… the document to "Bag filter #2 100% R&D it's ok" with a reason. Read the message.
2. Open the document. Check it out.
3. "Check in…" with the comment "Is this ok? #2, 50% & more + 'quoted'".
4. Open the version history. Read the two newest entries.
5. Add a document from the template. Read the new document's Created and Created by in the register.
6. Rename the first document back to a plain name.
7. Take the network away, press Check out on any document, and read the message. Bring the network back.
expected: step 1 the rename lands and the version that records it is written — before 2026-12-06 the rename landed and then "Could not check out" showed a page of code, because a # in the name ended every address that named the document; step 2 it opens and checks out; step 3 it checks in; step 4 the check-in comment reads exactly as typed, question mark and all, and the rename's entry names the old and the new name; step 5 the new document appears, Created is today and Created by is this person, not the template's author; step 6 it renames back; step 7 a refusal reads in words and wraps inside the dialog with no sideways scroll bar — never a block of code

### UAT-DOC-143 — An edit request is answered in the document's popup
persona: owner
modules: docs/docsScreen.ts docs/viewer.ts docs/requestCards.ts docs/requestsModel.ts docs/accessRequests.ts
preconditions: a published document this person owns; a second person has asked for edit access to it, and the owner has the Teams message that says so
steps:
1. Follow the link in the Teams message. Read the popup's right-hand pane.
2. Press "Approve…". Read the dialog, then press "Approve & grant".
3. Read the pane again, and the number on Document tasks.
4. Have a third person ask for edit access to the same document. Open the document and press "Decline…" on the card; give a reason.
5. Have two people ask at once. Open the document.
6. Repeat step 1 on a phone.
expected: step 1 the document opens and, a moment after it paints, an amber card headed "Edit access requested" is at the top of the pane: who asked and when, the whole reason, then a solid "Approve…" and an outline "Decline…" — before 2026-12-06 the popup offered nothing and the request could be answered only from its row in Document tasks; step 2 the same dialog Document tasks opens; the access is granted; step 3 the card is gone, the popup is still open, the document shows the new editor, and the Document tasks number is one lower; the requester receives the same message as when answered from Document tasks; step 4 the card goes and the requester is told it was declined, with the reason; step 5 two cards, the older request first, each with its own person, reason and buttons; only the first "Approve…" is solid; step 6 the same cards at the top of the details pane, buttons the full width, nothing running off the side

### UAT-DOC-144 — A reviewer waiting to be let in is let in from the document's popup
persona: owner
modules: docs/docsScreen.ts docs/viewer.ts docs/requestCards.ts docs/requestsModel.ts docs/reviewerSeats.ts
preconditions: a document this person owns, submitted for review by its author with a reviewer named who is outside the Owners & Approvers group, so that a request to let them in waits on the owner (UAT-DOC-106 step 5); on the same document the "In review" notes show for the owner
steps:
1. Open the document. Read the pane.
2. Press "Let them in". Read the line under the buttons.
3. Read the pane after a few seconds.
4. Name a second outside reviewer the same way, open the document, and press "Decline…".
expected: step 1 an amber card headed "A reviewer is waiting to be let in" sits ABOVE the "In review" card: who named them, why they wait, then a solid "Let them in" and an outline "Decline…"; no button in the card below is solid while the request waits; step 2 the button greys and the line says the reviewer can open the draft and is being told, then that they have been told; step 3 the card is gone and the popup is still open; the reviewer has the "Review requested" message; step 4 the card goes and the person who named the reviewer is told, with the reason

### UAT-DOC-145 — Nobody else is offered a request to answer
persona: reader
modules: docs/docsScreen.ts docs/requestsModel.ts
preconditions: a published document with an edit request waiting on its owner; this person is neither its owner nor a document admin
steps:
1. Open the document. Read the pane.
2. Open it as the person who made the request.
expected: step 1 no request card: the pane is as it was before 2026-12-06; step 2 no card to answer either — the requester sees "Edit access requested…" as before, their own request and nothing to decide

## Journey — issue review 2026-12-17

### UAT-DOC-146 — The folder tree's arrows read as arrows
persona: reader
modules: docs/docsScreen.ts style.css docs/tickTree.ts
preconditions: Documents, with the Folders pane on show and an organisation tree of three levels or more; the Filters pane available
steps:
1. Look at the arrows beside the folders that have folders under them.
2. Open the Filters pane and look at the arrows in a filter's tree, beside the folder tree.
3. Press an arrow in the folder tree, then press it again.
expected: step 1 each is a clear arrow, dark, not a small grey dot; step 2 the two trees' arrows are the same size and colour; step 3 the branch folds and opens, the arrow turning with it; a folder with nothing under it has no arrow and its name stays in line with the others.

### UAT-DOC-147 — The health check leaves out a column nobody uses, and its export names each file's kind
persona: controller
modules: docs/model.ts docs/healthReport.ts docs/rows.ts
preconditions: you are a document controller; a site where NO document has a document ID (the column is mapped and unused); for step 4, a site or library where some documents have one and some do not
steps:
1. Open Document control health and let the scan finish.
2. Read the findings, and the grey "Not checked" lines above them.
3. Press Export CSV and open the file.
4. On the site where some documents have an ID: run the health check.
expected: step 2 there is no "No document ID" finding; one line reads "Not checked: Document ID — no document has one, so its check is not shown."; the figure "N of M documents have no warnings" is what it was; step 3 the file has a "File type" column after "Document" reading Word, Excel, PowerPoint, Visio or PDF, or the extension in capitals for anything else; step 4 "No document ID" is listed, with only the documents that have none.

### UAT-DOC-148 — "View as user" shows Documents as a reader has it
persona: superadmin
modules: docs/docsScreen.ts docs/readerPerms.ts viewAs.ts
preconditions: you are a super admin who is ALSO a document controller and the named owner of at least one approved document; a standards library, a working library and Managed Records in view
steps:
1. In Settings choose View as → user, then open Documents.
2. Look at the top of the screen, the ⋮ menu beside the view buttons, and "＋ Add document".
3. Open a document you own. Read its ⋯ menu, the card at the top of its details, and History.
4. Open the ⋯ on a row in the list.
5. Press "Exit view as" in the banner, staying on Documents.
expected: step 2 a line under the title reads "Viewing as a user. Documents still lists what your own SharePoint rights show."; the ⋮ menu has no controller entries (no ingestion, no health report, no groups, no Settings links); "＋ Add document" offers working libraries only, or is absent where you may add to none; step 3 the ⋯ menu has no Edit properties, Replace content, Start revision, Mark superseded or Mark obsolete; there is no decision card asking you to act; History lists versions with no "Open ↗" links; step 4 the same: nothing a reader does not get; step 5 with no reload, the line goes and every control is back. Drafts a real reader would not be sent can still be in the list: that is said by the line, and is not a failure.

### UAT-DOC-149 — "Show only approved" keeps an approved document that is under revision
persona: controller
modules: docs/docsScreen.ts docs/inForce.ts docs/registerCells.ts docs/docsCards.ts
preconditions: you are a document controller; a standards library with: an approved document A at v2.0; an approved document B on which someone ELSE has started a revision and checked the draft in (v2.1 or later, Draft or In review); a brand-new document C never approved (v0.1); a superseded document D; a reader account for step 5; a board with a Documents card on that library for step 6
steps:
1. Open Documents with "Show only approved" ticked (the ⋮ menu), the Status column on show.
2. Find documents A, B, C and D in the list. Read B's status cell and the count on the status line.
3. Untick "Show only approved" and look again.
4. Tick it again. Submit B for approval and approve it (or have its owner do so), then look at B's row.
5. As the reader, open Documents with the filter ticked and find B while it is under revision.
6. Open the board and read its Documents card.
expected: step 2 A and B are listed, C and D are not; B's status cell shows its own status ("In review" or "Draft") and beside it "revision of v2.0"; the count includes B and leaves C out; step 3 all four are listed, and B still says "revision of v2.0"; step 4 once approved, B reads Approved with no "revision of" beside it; step 5 the reader sees B as Approved at v2.0, as before: nothing changes for readers; step 6 the card lists what the register lists with the filter ticked, B included with the same words.

### UAT-DOC-150 — A person shown the draft of a revision is told which version is in force
persona: controller
modules: docs/viewer.ts docs/inForce.ts docs/docsScreen.ts
preconditions: document B of UAT-DOC-149, an approved Word document at v2.0 with a revision checked in (v2.1 or later); you are a document controller; one of its reviewers, who is neither its owner nor a controller, for step 3; a reader for step 4
steps:
1. Open B from the list. Read the top of its details pane.
2. Press "Open v2.0 ↗".
3. As the reviewer, open B.
4. As the reader, open B. Then, as the controller, open an approved document that is not under revision, and a new draft never approved.
expected: step 1 a line at the head of the details reads "This is the draft of a revision. v2.0 is the approved version in force." with "Open v2.0 ↗" beside it; step 2 the approved version opens in a new browser tab (a Word or Excel file downloads; a PDF opens), and the app stays where it was; step 3 the reviewer sees the same sentence WITHOUT the link (version links are for owners and controllers); step 4 none of the three shows the line.

### UAT-DOC-151 — A record is added from the register, and is published at once
persona: controller
modules: docs/addDocument.ts docs/docsScreen.ts docs/readerPerms.ts docs/publish.ts
preconditions: a records library (kind "Controlled records") on which you may add documents, with content approval on, a status column and an effective-date column; a file on your computer; a reader account with Read on that library; a person who may NOT add to it
steps:
1. Documents → "＋ Add document". Open "Into library".
2. Choose the records library, choose "By upload", pick the file, fill the fields and press Add.
3. Read the line at the foot of the register, and the new document's details.
4. As the reader, open Documents and look for the record with "Show only approved" ticked.
5. As the person who may not add there, open "＋ Add document" and read "Into library".
6. As the controller, add a document to a STANDARDS library.
expected: step 1 the records library is listed, with the working and standards libraries; step 2 the steps run to "Publishing (content approval)…" and the dialog closes; step 3 the line reads "… was added and published — readers can see it now."; the record is at version 1.0, its status is the Approved term and its effective date is today; nobody was asked to review or approve it; step 4 the reader sees it at once; step 5 the records library is not offered; step 6 a standard still lands as a draft at 0.1 and says so. If SharePoint will not take the publish, the line says SharePoint has not published it, gives SharePoint's reason and offers "Publish again": record that as a failure of this case, with the reason.

### UAT-DOC-152 — Nothing in Documents sends a message by itself
persona: controller
modules: docs/lifecycleCmds.ts docs/notifyPanel.ts docs/flagDialog.ts docs/tagProposals.ts docs/ingestionScreen.ts docs/docsScreen.ts tell.ts actions/message.ts
preconditions: you are a document controller and the owner of a draft standard; a reviewer from OUTSIDE the owners and approvers group; a second person who can read Teams and email; an open tag proposal from that person; an ingestion library
steps:
1. Submit the draft for review, naming the outside reviewer. Read the dialog.
2. Answer each panel: "Send by email" on one, "Don't tell them" on the other. Close.
3. As the owner, open Document tasks and press "Let in" on the reviewer's request.
4. On another document press "⚑ Flag for review", write a comment and Flag.
5. Settings → Documents → Tags: approve the proposal. Then decline another, writing a reason.
6. Start an ingestion task and add the second person as an assignee. Save.
7. Ask the second person what arrived, and by which road, after each step.
expected: step 1 the step lands and TWO panels show — "Let the next step know" for the reviewers and "Ask the owner to let them in" — each with "Send on Teams", "Send by email" and "Don't tell them"; Close is greyed until both are answered; step 2 each panel says what happened ("Sent by email to …", "The owner was not told. The request is in their Document tasks."); step 3 the reviewer is let in at once and a panel opens, "… is let in. Tell them?", with "Send on Teams", "Send by email" and "Don't tell them"; step 4 the flag is raised, the dialog reads "Flagged. The owners have not been told yet: choose below." and waits for an answer; "Don't tell them" reads "The owners were not told. The flag is in their Document tasks under Flags."; step 5 each answer is recorded at once and a panel offers to tell the proposer, the decline's panel holding the reason you wrote, ready to edit; step 6 the task is saved and a panel offers to tell the people added; step 7 the person received only what was sent, by the road chosen: no Teams card arrived for a step answered "Don't tell them" or by email.

## Journey — issue review 2026-12-21

### UAT-DOC-153 — A field emptied in Edit properties is cleared
persona: controller
modules: docs/editProperties.ts docs/clearFields.ts docs/fieldEditors.ts docs/model.ts
preconditions: an approved standard with a MOS area, a Process area and two tags set; its Organisation is a required field
steps:
1. Open the document and press Edit properties. Read the line under the title.
2. In MOS area, open the first box and choose "None". Remove both tags. Leave everything else. Type a comment and press Save.
3. Reopen the document and read MOS area and Tags. Open its version history.
4. Press Edit properties again. Open the first Organisation box.
5. Open Edit properties on another document and press Save at once, before the boxes have filled.
expected: step 1 the line ends "A field you empty is cleared."; step 2 the save completes; step 3 MOS area and Tags are blank, Process area and every other field are as they were, and a new version carries the comment; step 4 a required field's empty choice reads "—" and Save is held while it is empty; step 5 Save is held until the form has loaded, and nothing on that document is cleared

### UAT-DOC-154 — Approved in LeanBoard, not published in SharePoint: said, and put right
persona: owner
modules: docs/publishState.ts docs/publishAgain.ts docs/viewer.ts docs/docsScreen.ts docs/lifecycleCmds.ts docs/editProperties.ts docs/controllerCmds.ts docs/addDocument.ts docs/healthReport.ts docs/model.ts
preconditions: a standards library under content approval; an approved standard you own that SharePoint holds as Pending or Draft (in SharePoint: check it out, check it in as a major version, and leave it unapproved); a second approved standard that is published
steps:
1. In the register open the unpublished standard. Read the top of its pane.
2. Open the published standard.
3. On the unpublished one, press "Publish now".
4. Run the health check for the library before step 3 on another such document. Read its findings.
5. As a reader, open a document left unpublished.
6. Where a step's own publish is refused (an Approve, a Mark reviewed, an Edit properties save or a controller's rename or date on a library where you lack Approve Items): read the dialog.
expected: step 1 a line reads "Approved, but SharePoint has not published it: readers still see the previous version." with a "Publish now" button, for its owner, its approvers and a document controller; step 2 no such line; step 3 the line becomes "✓ Published. Readers now see this version." and SharePoint shows the version approved; a refusal leaves the button and says "SharePoint said: …" with the reason; step 4 the finding "Approved here, not published in SharePoint" names the document; step 5 the reader sees the previous version and no line; step 6 the dialog says the step was done, that SharePoint has not published it, SharePoint's own reason, and a "Publish again" button beside Close

### UAT-DOC-155 — A controller's own ingestion tasks come first
persona: controller
modules: docs/docsScreen.ts docs/ingestionModel.ts
preconditions: two document controllers; one open ingestion task that controller A made, one that controller B made with A as an assignee, and two that B made for other people; an assignee who is not a controller
steps:
1. As controller A, read the "Ingestion tasks" button.
2. Press it. Read the panel.
3. Press "▸ Other controllers' tasks (2)". Read a row and press it.
4. As controller B, end both of A's own tasks. As controller A, read the button and press it.
5. As the assignee who is not a controller, press "Ingestion tasks".
expected: step 1 the button reads "Ingestion tasks · 2": the task A made and the one A is assigned to, never B's other two; step 2 "Open tasks (2)" lists those two; under them a collapsed heading "▸ Other controllers' tasks (2)", then "▸ Closed tasks (n)" where there are any; step 3 the heading opens to B's other two tasks, each ending "· made by <B's name>"; a row opens the task's sheet as before, and a controller can still run or end it; step 4 the button stays, reading "Ingestion tasks" with no count and no highlight, and the panel reads "Open tasks (0)" with the others still one press away; step 5 the assignee sees only their own tasks and no "Other controllers' tasks" heading

### UAT-DOC-156 — A record's properties are corrected by a controller, or by its owner
persona: controller
modules: docs/docsScreen.ts docs/readerPerms.ts docs/editProperties.ts docs/bulkChangeModel.ts docs/bulkChange.ts
preconditions: a records library with content approval, holding approved records filed under the wrong process area; a reader; a person named as a record's owner who has Read on the library, and (if the site has one) an owner with Edit rights there
steps:
1. As a controller, press ⋮ on a record. Press "Edit properties…".
2. Change its process area, leave the check-in comment or write one, and Save.
3. Read the record's row, its version history, and open the register as a reader.
4. Filter the register to several records and choose "Change properties…" from the register's menu. Change one property with a reason, preview and run it.
5. Press ⋮ on a record: read whether "Rename…" is there.
6. As the record's owner with Read on the library, press ⋮ on that record. As an owner with Edit rights there, do the same.
7. As a controller, use "View as user" and press ⋮ on a record.
expected: step 1 the menu has "Edit properties…" and the form opens with the record's fields and a required check-in comment; step 2 it saves: checked out, written, checked in and published, with no "not published" warning; step 3 the row shows the new area and still reads Approved; the history has a new published version carrying the comment; the reader sees the record under the new area; the file itself is unchanged; step 4 the dialog names the records library among those it works on; each record is changed and published, and the report lists them; step 5 no "Rename…" on a record; step 6 the owner with Read has no "Edit properties…"; the owner with Edit rights has it and it saves; step 7 no "Edit properties…"

### UAT-DOC-157 — "Show only approved" holds for the export, the bulk set and the draft of a revision
persona: controller
modules: docs/docsScreen.ts docs/inForce.ts
preconditions: "Show only approved" on; a library holding an approved document, a draft never approved, and an approved document under revision (its working draft saved, not yet published)
steps:
1. In the register, note which of the three show. Export the register (CSV) and open the file.
2. Search for a word in only one document's name and export again.
3. Open the document under revision, close it, and read the list.
4. Choose "Change properties…" from the register's menu with the same filters, as far as the preview. Do not run it.
expected: step 1 the approved document and the one under revision show, the draft never approved does not, and the file holds the same documents as the screen; step 2 the file holds only what the search shows; step 3 the document under revision is still in the list; step 4 the preview does not count the draft never approved

### UAT-DOC-158 — The register looks for what others changed, and shows it in place
persona: reader
modules: keepFresh.ts docs/docsScreen.ts docs/data.ts docs/rows.ts
preconditions: a library with more than 60 documents you can see; a person B, or a second browser, who can change it
steps:
1. Open Documents and scroll until more documents have loaded twice. As B rename a document you have scrolled past. Press the Documents tab.
2. As B add a document, and delete another. Go to another tab of Home and back to Documents.
3. As B send you a document to approve. Press the Documents tab.
4. Tick Favourites and press the Documents tab. Then go back to the library, search for a word, and press the Documents tab.
5. Scroll to the end of the list after step 2.
expected: step 1 the new name shows within a few seconds and the list stays where you scrolled it, as long as it was; step 2 the added document is there, the deleted one is not, and the count of documents follows; step 3 the number on "Document tasks" goes up; step 4 the favourites, then the search's results, stay as they were; step 5 more documents load and none is listed twice

### UAT-DOC-159 — Documents opens with one list, and keeps your place
persona: reader
modules: docs/docsScreen.ts docs/listView.ts docs/docsTiles.ts
preconditions: a person with a site, and more than twenty documents at it
steps:
1. Close and reopen the app and open Documents. Watch the list as it fills.
2. Scroll well down the list, open a document and close it.
3. Press the heading of a column to sort by it.
4. Type a word in the search box and, before the list has answered, type another.
expected: step 1 the list opens on your own site's documents and is not replaced by another a moment later, and the folders are listed once; step 2 the list is where you left it; step 3 it starts again at the top; step 4 the list is the one for both words

### UAT-DOC-160 — Document tasks opens on what is already known
persona: owner
modules: docs/docsScreen.ts
preconditions: an owner with at least two document tasks; the number shows on "Document tasks"
steps:
1. Press "Document tasks" once its number shows.
2. Complete one of the tasks from the list.
3. Close the list and press "Document tasks" again.
expected: step 1 the tasks show at once, with no "Asking SharePoint…"; step 2 that task leaves the list and the rest stay where they were; step 3 the list opens at once without it

### UAT-DOC-161 — A scanned document link opens the document
persona: reader
modules: docs/docSolo.ts docs/openWords.ts
preconditions: a document's link or its QR code, in a library with many person and term columns
steps:
1. Scan the code on a phone, or open the link.
expected: step 1 the document opens by itself, with its name, library and date above it

### UAT-DOC-162 — The register's rows by keyboard
persona: reader
modules: docs/listView.ts
preconditions: a register in list view with several documents
steps:
1. Press Tab until a row has a ring round it. Press Tab twice more.
2. Press Enter.
expected: step 1 the ring goes down the rows one at a time; step 2 the document of that row opens, as a press on it does

### UAT-DOC-163 — Each version writes its number and its words into the document
persona: owner
modules: docs/versionStamp.ts docs/versionStampModel.ts docs/lifecycleCmds.ts docs/editProperties.ts
preconditions: the standards library has a single line of text column whose Role is "DMS Version" (Settings → Documents → Document columns); an approved Word document in it that shows the column through a quick part
steps:
1. Start a revision. Check it in from the app as a minor version, with the comment "New step 4". Read DMS Version and the version in the document's properties.
2. Take it through review to Approve, and type "Annual review" as you approve.
3. Open the document in LeanBoard, without opening it in Word. Read its version line.
4. Choose "Edit properties…", change one, leave the comment as it opens, and Save.
5. Do it again with a comment of your own.
6. Open the version history.
expected: step 1 DMS Version reads the new number and "(New step 4)", the number the register shows; step 2 it reads the new whole number and "(Annual review)", without "Approved by"; step 3 the document shows the same words; step 4 the number alone, a whole number, the one the register shows; step 5 the next whole number and your comment; step 6 steps 4 and 5 made ONE version each, with its full comment. Known: Word for the web shows the old value while EDITING, until the file is saved in desktop Word; its reading view and the PDF are right

### UAT-DOC-164 — The Title is the file's name
persona: controller
modules: docs/versionStamp.ts docs/controllerCmds.ts docs/fieldEditors.ts
preconditions: a document whose Title in SharePoint is not its file name
steps:
1. Open "Edit properties…". Look for Title and for DMS Version.
2. Change a property and Save. Read the Title in SharePoint.
3. Choose "Rename…", give a new name and a reason. Read the Title and DMS Version.
expected: step 1 neither is in the form: the app writes them; step 2 the Title is the file's name without its file type; step 3 the Title is the new name, and DMS Version is the new number with the reason in brackets, the number the register shows; the version history has one new version, not two

### UAT-DOC-165 — A document whose stamp is not its version is listed
persona: controller
modules: docs/healthReport.ts docs/model.ts docs/versionStampModel.ts
preconditions: a document stamped by the app; another never stamped
steps:
1. On the SharePoint site, check the first one out and in again.
2. Run the document health report.
3. Change a property of it in LeanBoard, then run the report again.
expected: step 2 "DMS Version does not match the version" names the first document and not the one never stamped; step 3 it is gone

### UAT-DOC-166 — The template change test
persona: superadmin
modules: docs/templateProbe.ts docs/columnSnapshot.ts docs/docxText.ts docs/settingsTab.ts
preconditions: the DEV site; an approved Word document with its people, dates and terms filled in; a second Word document on the new template whose people, dates and terms are DIFFERENT
steps:
1. Settings → Documents → Template change. Pick the first document, then the second. Press "Test template change".
2. Read each line. Read the two previews.
3. Press "Copy results", then "Remove the test files".
4. Open the two documents that were picked.
expected: step 1 the button waits for both documents and says which is missing; step 2 each line says what was tried and what SharePoint answered, "Values the other file carries" lists the second document's own filled columns and warns when it has none, "Checked Out To" is never listed as changed, terms are shown by name and never as a number, "The terms' names" is ticked, and a line names any column the new file changed with its old and new value; the previews stand side by side; step 3 the results are on the clipboard and the test files are in the recycle bin; step 4 neither has a new version

### UAT-DOC-167 — A task to move documents to a new template
persona: controller
modules: docs/templateScreen.ts docs/templateRun.ts docs/templateTaskModel.ts docs/templateContract.ts docs/templateStore.ts docs/docsScreen.ts
preconditions: a "Template changes" library is exposed; the three template columns have their Roles; a Word template with a published version; approved Word standards, one of them in revision
steps:
1. Documents. Filter to a few documents. Press ⋮, then "Move to a new template…".
2. Choose the template. Read the list and open "Cannot be moved now".
3. Type a word under "Words in DMS Version". Press "Create task with …".
4. Press "Open the task's folder" and look inside.
expected: step 1 the list is what the filters match; step 2 documents that can go are ticked, one already on that template's version is not, and the document in revision stands under "Cannot be moved now" with its reason; step 3 the count climbs, then the task opens, says how many were copied and gives its MOD number; step 4 the folder holds manifest.json, template, source with one file a document, and rounds/r1 with request.json and an empty output

### UAT-DOC-168 — What the converter returned is compared
persona: controller
modules: docs/templateRun.ts docs/wordingCheck.ts docs/docxText.ts docs/templateReview.ts docs/templateContract.ts
preconditions: UAT-DOC-167's task; in rounds/r1/output, under its key's name (D0001.docx), a good converted file for one document and one with a sentence removed for another, from the converter with its result.json or made by hand
steps:
1. Press "Template tasks" and open the task. Files with no result.json beside them: press "Check for results", then "Check all".
2. Open the good one, then the other.
3. For the other, press "Edit in Word", put the sentence back, save, close Word. Press "Check again".
expected: step 1 opening the task checks nothing made by hand and says each such file is there with no result, the press asks once for all of them, and each row has its own "Check its file" as well; both are under "To check", one "The wording is the same", the other naming a missing paragraph, and any document whose two files are not there is still with the converter; step 2 the document as it is now is on the left and the new one on the right, and the missing sentence is listed; step 3 the wording is the same

### UAT-DOC-169 — The owner accepts, and the document is on the new template
persona: team
modules: docs/templateReview.ts docs/templateRun.ts docs/columnSnapshot.ts docs/versionStamp.ts docs/docsScreen.ts
preconditions: a checked document in a task; its owner, organisation, dates and tags noted
steps:
1. As the controller, press "Send … to its owner". Read the offer to tell them.
2. As the owner, open Document tasks, then the document under "On a new template, for you to accept".
3. Look at both headers. Press "Accept and publish".
4. Open the document. Look at its properties, its version history and the page.
5. As the controller, open another document's new file in Word, change its formatting, close Word, press "Check again" and send it to its owner straight away.
expected: step 1 nothing is sent until an answer is pressed; step 2 it is listed and counted; step 3 the new one's header shows the document's own details and its coming version; step 4 one new major version whose comment names the template, the task and the owner, DMS Version with the task's words, Template and its version filled in, and every other property and both dates as noted; step 5 it goes at once, with its header filled in, though SharePoint may hold the file for minutes after Word closes; only when a detail of the document changed since the file came back is it refused while Word has it, in words, and it stays under "To check"

### UAT-DOC-170 — A document not accepted
persona: team
modules: docs/templateReview.ts docs/templateRun.ts docs/templateTell.ts docs/templateScreen.ts
preconditions: two documents that wait for their owner
steps:
1. As the owner, open each and press "Reject…". Give a kind and what is wrong, then "Reject".
2. As the controller, open the task. Untick one of the two and press "Send 1 back to the converter", then "Send back".
3. For the other, open it, correct it in Word, close Word, and press "Fixed in Word: check it again".
4. Send that one to its owner again. As the owner, reject it once more; as the controller, open it and press "Send back to the converter".
expected: step 1 "Reject" waits for a kind and a comment, and telling the controller is offered; step 2 rounds/r2 holds a request.json with that one document and its comment; step 3 it is under "To check" again; step 4 the owner has it again, and sent back from its own screen it is in rounds/r3, by itself; no row in a new round says a Word file is there

### UAT-DOC-171 — A controller accepts for the owner
persona: controller
modules: docs/behalfSection.ts docs/templateReview.ts docs/onBehalfModel.ts docs/lifecycleCmds.ts
preconditions: a document that waits for an owner who is not you
steps:
1. Open the task and the document under "With their owners".
2. Attach a file as evidence. Press "Accept and publish".
3. Open the document's version history.
4. On another document awaiting its owner's approval, press Approve.
expected: step 1 "On behalf of" names the owner; step 2 telling the owner is offered; step 3 the version says who accepted and for whom, with the evidence on it; step 4 the approval's own "On behalf of" and evidence work as before

### UAT-DOC-172 — A document that changed meanwhile
persona: controller
modules: docs/templateRun.ts docs/docsScreen.ts docs/templateScreen.ts
preconditions: two documents that wait for their owners
steps:
1. On the first, press Start revision. Read the question. Press "Start revision anyway" and finish it.
2. Open the task.
3. Change one word of the second in Word from SharePoint and publish it. Then accept it on the new template.
expected: step 1 the question names the task and says the document leaves it; step 2 it is under "Removed", with who started the revision; step 3 nothing is published over it, the message says the wording has changed, and it is taken out

### UAT-DOC-173 — Which documents are on an older template
persona: controller
modules: docs/docsScreen.ts docs/rows.ts docs/templateStamp.ts docs/addDocument.ts docs/viewFeed.ts
preconditions: one document moved to a template, whose template has since had a new version published; one never moved
steps:
1. Documents, Filters, Template: press "On an older version", then "None recorded", then "On the current version".
2. Add a document from a template. Look at its properties.
expected: step 1 the first document is under "On an older version" only, the second under "None recorded" only, and the chip says the filter; step 2 Template and Template version are filled in

### UAT-DOC-174 — Ending a task
persona: controller
modules: docs/templateScreen.ts docs/templateRun.ts docs/templateTaskList.ts
preconditions: a task with documents not yet published; a task whose documents are all published or removed
steps:
1. Documents: read the "Template tasks" button, press it, and open the second task.
2. Press "End task…". Read the question and press "End task".
3. Open the first task and end it the same way.
4. Press ⋮ in Documents, then "Template tasks…". Open an ended task, then ⋮, "History".
expected: step 1 the task has not ended by itself: it is counted on the button and reads "Ready to end"; step 2 the folder is in SharePoint's recycle bin and the published documents are as they were; step 3 the question says how many documents stay on the present template, and they are under "Removed", with who ended the task; step 4 both are under Finished, and the history says who ended it and how it stood

### UAT-DOC-175 — Help in Documents
persona: owner
modules: docs/docsScreen.ts docs/viewer.ts docs/addDocument.ts docs/lifecycleCmds.ts docs/ingestionScreen.ts docs/templateReview.ts help/helpEngine.ts
preconditions: Documents with a few libraries; a document you own
steps:
1. Press Help on the register, in List and in Tiles.
2. Press Filters, then its "?". Press on a marker and on the list.
3. Open a document and press "?". Open its details and press "?" again.
4. Press Document tasks, then "?". Press "＋ Add document", then "?".
expected: step 1 the list follows the view; step 2 the Filters pane stays open under help; step 3 with the details open, the next step, the properties and the versions are marked as well; step 4 each has a "?" of its own beside its ✕, and closing help leaves the popup as it was

### UAT-DOC-176 — Starting a revision asks for no comment, and clearing filters clears them all
persona: owner
modules: docs/lifecycleCmds.ts docs/docsScreen.ts docs/docsCards.ts
preconditions: an approved document you own; at least one document task; a board with a Documents card that has a title
steps:
1. Press Start revision on the document.
2. In the register filter by an owner and by a date until nothing matches. Press Clear all filters.
3. Filter by an owner again. Open Document tasks and press "Show all n in register".
4. Open the board and look at the Documents card's title.
expected: step 1 the popup has no Comment box, and submitting later still asks for one; step 2 the owner and the date are both off and the register is back; step 3 every task is listed, whoever owns it; step 4 the title is there once

### UAT-DOC-177 — A step on a document that has changed meanwhile
persona: team
modules: docs/liveCheck.ts docs/liveCheckModel.ts docs/lifecycleCmds.ts docs/editProperties.ts docs/controllerCmds.ts docs/bulkChange.ts docs/roleReassign.ts
preconditions: two people on two computers; a standard waiting for its owner's approval; an approved standard; the second person is a document controller
steps:
1. The owner opens the first document and leaves it open. The controller presses Request revision on it.
2. The owner presses Approve.
3. The controller opens the approved standard and leaves Edit properties open. The owner starts a revision, changes it, and submits it for review.
4. The controller changes a property and saves.
5. The owner opens a draft of their own, changes it in Word, comes back to the popup that stayed open, and presses Submit for review.
6. The owner approves an edit request on an approved document, then presses Mark reviewed on it.
7. The controller previews a bulk change, somebody submits one of the documents for review, and the controller runs it.
expected: step 2 nothing is approved: the popup says the document has changed since it was opened, what it is now with its version, and to close and open it again; the screen behind shows the new stage; step 4 the same, and readers still have the approved version; steps 5 and 6 go through, since only the person's own changes and the access itself came between; step 7 that one document says it was left alone, and the others change

### UAT-DOC-178 — A save writes only what you changed
persona: team
modules: docs/editProperties.ts docs/clearFields.ts docs/unmailed.ts docs/roleReassign.ts docs/lifecycleCmds.ts
preconditions: two people; a working document; a standard whose approvers include somebody (or a group) with no e-mail address
steps:
1. Both open Edit properties on the working document. The first changes one property and saves.
2. The second changes another property and saves. They close, open it again, change it again and save.
3. On the standard, open Edit properties and read under Approvers. Change another property and save.
4. Open it again, add an approver and save.
expected: step 2 the first save of the second person is refused because the document has changed; after opening it again both changes stand; step 3 the line under Approvers names the person with no address, and after the save they are still an approver; step 4 the save is refused with their name, and nothing is changed

### UAT-DOC-179 — SharePoint is slow, or does not say
persona: owner
modules: docs/late.ts docs/bracket.ts docs/publishStep.ts docs/versionStamp.ts docs/addDocument.ts docs/ingestionScreen.ts
preconditions: hard to bring about by hand; run it when SharePoint is slow, or note it as seen in tests only
steps:
1. Approve a document while the connection is very slow.
2. Read the line in the popup, then the document's version and whether readers have it.
expected: what the line says is true: a step that went in goes on as usual; one that did not says nothing was changed and leaves no check-out behind; one LeanBoard could not tell says so, has only Close, and asks you to look at the document; an approval whose publishing could not be told says "LeanBoard could not tell whether readers have this version yet" with "Publish again"

### UAT-DOC-180 — Edit access on an approved document is not an unpublished version
persona: controller
modules: docs/publishState.ts docs/publishRead.ts docs/docsScreen.ts docs/healthReport.ts docs/templateScreen.ts
preconditions: an approved, published Word document; a second person who may ask to edit it
steps:
1. As the second person, ask to edit the document. As its owner, grant it.
2. Open the document as its owner, before the second person starts a revision.
3. Open the health report and look for the document.
4. Choose "Move to a new template…" with the document among those the filters match.
5. As the second person, end your edit access. Open the document as its owner again.
expected: steps 2 and 5 nothing says it is not published, and there is no "Publish now"; step 3 it is not under "Approved here, not published in SharePoint"; step 4 it can be ticked, and is not under "Cannot be moved now"

### UAT-DOC-181 — A tag proposed on an approved document waits
persona: controller
modules: docs/tagProposals.ts docs/docsScreen.ts docs/settingsTab.ts
preconditions: a tag proposed on an approved document, and another on a draft
steps:
1. Documents → ⋮ → "Tag proposals…". Approve both.
2. Open the approved document and read its version. Open the draft and read its tags.
expected: step 1 the approved document's tag is listed under "To tag at next revision"; step 2 the approved document's version has not changed, and the draft has its tag


### UAT-DOC-182 — Change properties: a property is cleared
persona: controller
modules: docs/bulkChange.ts docs/bulkChangeModel.ts docs/fieldEditors.ts
preconditions: a document controller; three approved documents, two with a MOS area and one without, in a library that does not require it; a document with two tags
steps:
1. Filter to the three. "Change properties…", choose MOS area. Read the value box. Type a reason and read the Preview button.
2. Choose Clear in place of Set to. Press Preview.
3. Run it. Open one document's properties and its version history.
4. Choose Clear, then change the property to another one.
5. Filter to the document with two tags; choose Tags, Clear, and run it.
expected: step 1 the box reads "Choose…", not "None", and Preview stays greyed until a value is chosen; step 2 the value box goes and Preview can be pressed; the two documents show their MOS area struck through beside "nothing", and the third is under Skipped, "MOS area: is empty already"; step 3 MOS area is blank, every other property is as it was, and the new version's comment reads "Bulk change by <you>: MOS area cleared. Reason: <reason>"; step 4 the operation is back at Set to; step 5 both tags are gone
