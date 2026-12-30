# Help — Documents
prefix: doc
allow: task tasks

The callouts of the register, a document opened, and the popups and
sheets that work on documents. "Document tasks", "Ingestion tasks" and
"Template tasks" are names on these screens, so "task" is allowed here;
an action of LeanBoard is still an "action". The format, the writing
standard and `{label}` are as in priorities.md. A line that begins ">"
is a note, not words.

A change to a screen updates its callouts in the same commit. Run
`npm run help` (from app/) after editing this file.

## doc.register — Documents
covers: docs/docsScreen.ts docs/listView.ts docs/docsTiles.ts docs/registerCells.ts

> The phone's register is a layout of its own and has no callouts.

### doc.register.search — Search
Type here to find documents by name or title, in the libraries you have ticked.

### doc.register.depth — {label}
Turn this on to search the words inside each document as well as its name.

### doc.register.template — {label}
This opens the tasks that move documents to a new template. The number counts what waits for a controller.

### doc.register.ingest — {label}
This opens the tasks that bring many files in at once. The number counts your own open tasks.

### doc.register.tasks — {label}
This opens what waits for you, such as approvals, reviews and documents you have checked out. The number counts them.

### doc.register.title — What you see
This names the libraries, the folder or the saved view that the list shows.

### doc.register.add — {label}
Press this to add a document from a template or from a file.

### doc.register.filters — {label}
Press this to narrow the list, by status and more. A number counts the filters in use.

### doc.register.views — List and Tiles
Press one to see the documents as rows or as tiles.

### doc.register.more — The ⋮ menu
This menu holds Show only approved, your saved views, the choice of columns, the export and more.

### doc.register.chip — A filter in use
Each chip is one filter on the list. Press its × to take that filter off.

### doc.register.count — The count
This line counts the documents that match. It also tells you how a command went.

### doc.register.favourites — Favourites
Press this to see only the documents you starred. Press it again to go back.

### doc.register.libraries — Libraries
Tick the libraries you want in the list. Press a name to show that library alone.

### doc.register.folders — Folders
Press a part of the organisation to see its documents. A folder brings everything under it.

> The List view.

### doc.register.sort — The headings
Press a heading to sort by it. Press it again to reverse the order.

### doc.register.row — A document
at: left
Each row is one document. Press it to open the document.

### doc.register.row.lock — Checked out
This names the person who has the document checked out. A pencil means it is you.

### doc.register.row.status — Its status
This shows how far the document has come. A revision also names the approved version it began from.

### doc.register.row.version — Its version
A whole number, such as 3.0, is a major version. A fainter number is a minor one.

### doc.register.row.flags — Open flags
This shows that someone has asked for a look at the document, and what kind.

### doc.register.row.star — The star
Press the star to keep the document in your Favourites.

### doc.register.row.menu — The row's ⋮
This menu holds what you may do with the document without opening it.

> The Tiles view.

### doc.register.tile — A tile
Each tile is one document, with a picture of its first page where there is one. Press it to open the document.

## doc.filters — Filters
covers: docs/docsScreen.ts docs/tickTree.ts

### doc.filters.every — {label}
The list shows approved documents only. Press this to bring in the rest, with a filter for status.

### doc.filters.terms — A group of filters
Press a name to show only the documents that carry it. Several names in one group match any of them.

### doc.filters.central — Across sites
Choose a central process to find the documents of every site that links its own process to it.

### doc.filters.tree — A long list
Tick a name to include everything under it. A row that ends in “only” matches that name and nothing deeper.

### doc.filters.dates — A date
Set the first and the last day to show. Leave one empty for no limit on that side.

### doc.filters.person — A person
Choose a person to show only the documents that name them here.

### doc.filters.clear — {label}
Press this to remove every filter. It also clears the folder picked at the side.

## doc.tasks — Document tasks
covers: docs/docsScreen.ts docs/taskRows.ts docs/requestsModel.ts

### doc.tasks.requests — {label}
Each card is a person who cannot start until you answer. Read the reason before you decide.

### doc.tasks.accept — {label}
A controller has moved these documents of yours to a new template. Open one to compare it with the old.

### doc.tasks.due — {label}
You own these documents, and their review falls due within 30 days or is late.

### doc.tasks.flagged — {label}
Someone asked for a look at these documents. Open one to read its flag.

### doc.tasks.mine — {label}
This shows how each request of yours to edit a document stands.

### doc.tasks.granted — {label}
Each person here may edit the document for one revision. Revoke ends that early.

### doc.tasks.row — A task
at: left
Each row is one document that waits for you. Press it to open the document.

### doc.tasks.show — {label}
Press this to see these documents in the register. The chip above the list takes you back.

## doc.viewer — A document
covers: docs/viewer.ts docs/requestCards.ts docs/docsScreen.ts

> The document a kiosk link opens (docSolo.ts) is this viewer with no
> header buttons and no details: it has no "?".

### doc.viewer.side — {label}
Press this to open the details at the side. They hold the next step, the properties and the history.

### doc.viewer.download — {label}
Press this to save a copy under the document's own name.

### doc.viewer.open — {label}
Press this to see the whole document in a browser tab of its own.

### doc.viewer.preview — The preview
This shows the document here. If only the first page shows, a line under it says so.

> The details at the side.

### doc.viewer.revision — A revision's draft
You see the draft of a revision. The version this line names is the one in force.

### doc.viewer.unpublished — Not yet published
Readers still see the version before this one. The owner, an approver or a controller can publish it here.

### doc.viewer.request — A request
Someone cannot start on this document until you answer. The card gives their reason.

### doc.viewer.decision — What comes next
This card says what the document needs from you. Its buttons take the next step.

### doc.viewer.submit — {label}
Press this when the draft is ready for its reviewers to read.

### doc.viewer.done — {label}
Press this when you have finished your review. It records your name and leaves the status as it is.

### doc.viewer.approval — {label}
Press this when the document is ready for sign-off. The app warns you if a review is still open.

### doc.viewer.approve — {label}
Press this to sign the document off. The owner approves last, and that publishes the new version.

### doc.viewer.reviewed — {label}
Press this when the periodic review finds nothing to change. The app then sets the next review date.

### doc.viewer.checkout — {label}
Press this to lock the document to you while you edit it.

### doc.viewer.checkin — {label}
Press this to save your changes as a new version. It also gives up your lock on the document.

### doc.viewer.sendback — {label}
Press this to return the document to draft. The app asks you for the reason.

### doc.viewer.drop — {label}
Press this to give up your check-out. Your changes since then go, and SharePoint keeps no copy.

### doc.viewer.share — {label}
Press this for a link and a QR code that open this document alone.

### doc.viewer.more — The ⋯ menu
This menu holds everything else you may do with the document.

### doc.viewer.flags — Open flags
These are the flags still open on the document. Press them to read what people asked.

### doc.viewer.flag — {label}
Press this to ask for a look at the document. You choose the kind of review and say why.

### doc.viewer.details — The details
These are the details the register keeps on the document, such as its owner and its next review.

### doc.viewer.tag — {label}
Press this to propose a tag for the document. A document controller decides.

### doc.viewer.statements — What it demands
These say whether readers must acknowledge the document, and whether a regulator has approved it.

### doc.viewer.links — Linked documents
These documents have a link with this one. “Derived” means the other document holds the link.

### doc.viewer.audit — {label}
Press this to change the history between cards and a table of who did what.

### doc.viewer.version — A version
Each card is one version, with its comment. Press its heading to show or hide its drafts.

### doc.viewer.version.open — Open
This opens that version in a new tab. An older Word or Excel version downloads instead.

### doc.viewer.version.evidence — Evidence
These files support an approval that a controller gave on someone's behalf.

## doc.checkin — Check in
covers: docs/docsScreen.ts

### doc.checkin.comment — Comment
Say what changed. The comment stays with this version in the history.

### doc.checkin.kind — Minor or major
A minor version is still a draft. A major version takes the next whole number.

### doc.checkin.submit — {label}
Press this to check in. The popup that submits it for review opens next.

## doc.step — A step
covers: docs/lifecycleCmds.ts docs/behalfSection.ts docs/notifyPanel.ts

> One popup for every step: submit, approve, start a revision, retire.
> A step that asks for a comment alone, and tells nobody, has no "?".

### doc.step.regulator — The regulator's copy
The document has no link to the copy the regulator approved. Tick the box to publish now without it.

### doc.step.reviewers — Reviewers
Add anyone else who should review this draft. The document keeps their names as its reviewers.

### doc.step.successor — Superseded by
Choose the document that takes the place of this one. The app keeps a link to it.

### doc.step.behalf — On behalf of
Tick the person you approve for. The version history names them beside you.

### doc.step.evidence — {label}
Press this to add the email or note that shows the approval. It stays with this version in the history.

### doc.step.comment — Comment
Your words go into the version history, beside the name of the step.

### doc.step.tell — Tell people
Nothing goes out until you press a send button. Check the names and the words first.

## doc.add — Add a document
covers: docs/addDocument.ts docs/fieldEditors.ts

### doc.add.library — {label}
This is the library the document goes to. A record goes straight to its readers; anything else starts as a draft.

### doc.add.source — {label}
A new document begins as a copy of a template, or as a file you already have.

### doc.add.file — {label}
The app puts this file straight into the library. It takes files up to 100 MB.

### doc.add.folder — {label}
Larger files go through this folder. After you upload one there, press Refresh to find it here.

> The fields: which ones show is the site's choice.

### doc.add.id — {label}
This is the document's own number. The app refuses one that another document already has.

### doc.add.org — {label}
This is the part of the organisation the document belongs to. People find it there under Folders.

### doc.add.importance — {label}
The importance sets how often the document comes up for review.

### doc.add.owner — {label}
The owner answers for the document and gives the final approval.

### doc.add.approvers — {label}
These people sign the document off before its owner does.

### doc.add.reviewers — {label}
These people read each draft before it goes for approval.

### doc.add.tags — {label}
Tags help people find the document. The link below is for a tag the list does not have yet.

### doc.add.changes — {label}
Each line is one change record behind the document: its number, a link and what changed.

## doc.properties — A document's properties
covers: docs/editProperties.ts docs/fieldEditors.ts docs/linksEditor.ts

### doc.properties.id — {label}
same: doc.add.id

### doc.properties.org — {label}
same: doc.add.org

### doc.properties.importance — {label}
same: doc.add.importance

### doc.properties.review — {label}
The app counts this date from the effective date. It moves when the importance changes.

### doc.properties.owner — {label}
same: doc.add.owner

### doc.properties.approvers — {label}
same: doc.add.approvers

### doc.properties.reviewers — {label}
same: doc.add.reviewers

### doc.properties.tags — {label}
same: doc.add.tags

### doc.properties.changes — {label}
same: doc.add.changes

### doc.properties.links — Linked documents
This document names each of these as a parent, a related or a child document. Press ✕ to remove one.

### doc.properties.link — {label}
Press this to link another document. The app first asks how the two relate.

### doc.properties.comment — Check-in comment
These words go into the version history with your changes.

## doc.bulk — Change properties
covers: docs/bulkChange.ts docs/bulkChangeModel.ts

### doc.bulk.scope — Which documents
The change is for every document that the register's filters match in these libraries.

### doc.bulk.change — A change
Choose a property, then its new value. Where a document can hold several values, you can also add or remove one.

### doc.bulk.reason — Reason
The reason goes into the history of every document you change.

### doc.bulk.tally — The preview
This counts what will change. No document changes until you press the button below.

### doc.bulk.row — A document
at: left
Untick a document to leave it as it is.

### doc.bulk.skipped — Skipped
The app leaves these documents alone. Each one says why.

## doc.health — Document control health
covers: docs/healthReport.ts

### doc.health.replace — {label}
Press this to put one person in the place of another across all these documents.

### doc.health.digest — {label}
Press this to send the findings about people to every document controller on Teams.

### doc.health.finding — A finding
at: left
Each line is one thing to look at, with the number of documents. Press it to see which.

### doc.health.finding.fix — A quick fix
These put the finding right from here, by a change of person or a place in the group.

### doc.health.export — {label}
Press this to save every finding and its documents to a file for Excel.

## doc.flag — Flag for review
covers: docs/flagDialog.ts docs/notifyPanel.ts

### doc.flag.level — Review level
The level says what kind of review you ask for. Your site sets the choices.

### doc.flag.comment — Comment
Say what needs a look. The people who deal with the flag read this first.

### doc.flag.tell — Tell people
same: doc.step.tell

## doc.ingest — An ingestion task
covers: docs/ingestionScreen.ts docs/ingestionRun.ts

### doc.ingest.folder — {label}
Press this to open the folder in SharePoint. Put the files there, then come back and refresh the grid.

### doc.ingest.end — {label}
Press this when the batch is complete. The folder goes to the recycle bin with any files still in it.

### doc.ingest.run — {label}
Press this to move every file into the library. It stays grey until all are ready and you have saved.

### doc.ingest.set — {label}
Press this to give all the ticked files one value.

### doc.ingest.fill — {label}
Press this to give each file the task's defaults where it has no value yet.

### doc.ingest.export — {label}
Press this to edit the details in Excel. The workbook lists the values you can use.

### doc.ingest.upload — {label}
Press this to bring the edited workbook back. Cells you did not change stay as they are.

### doc.ingest.save — {label}
Your changes stay in the grid alone until you press this.

### doc.ingest.note — The run
This line tells you about a run in progress, or one that stopped early.

### doc.ingest.group — A sub-folder
This heading names a sub-folder of the task. Tick it to select every file in it.

### doc.ingest.row — A file
at: left
Each row is one file. Fill its columns; ✱ marks the ones it must have.

### doc.ingest.row.ready — Ready or not
A tick means the file is ready to go. Point at the warning sign to read what it lacks.

### doc.ingest.row.name — Its new name
This is the name the file takes in the library. Its extension stays the same.

### doc.ingest.row.flag — A flag
Flag a file that needs a look later. The flag follows it into the library.

### doc.ingest.row.copy — The corner
Drag this down to copy the value to the files below.

## doc.ingesttask — An ingestion task's set-up
covers: docs/ingestionScreen.ts

### doc.ingesttask.library — {label}
The files go to this library when a controller runs the task. You cannot change it later.

### doc.ingesttask.site — {label}
A site limits the choice of organisation and process to its own. The run refuses a file from outside it.

### doc.ingesttask.people — {label}
These people add the files and their details. The task shows under their Ingestion tasks button.

### doc.ingesttask.defaults — {label}
These are values that all the files share. In the task, Fill blanks from defaults puts them in.

### doc.ingesttask.cancel — {label}
Press this to remove the task. Its folder goes to the recycle bin with the files in it.

## doc.newtemplate — Move to a new template
covers: docs/templateScreen.ts

### doc.newtemplate.template — {label}
The documents you tick move to this template. Publish a template first if you cannot choose it here.

### doc.newtemplate.words — {label}
These words follow the new version number on every document in the task.

### doc.newtemplate.lacks — Missing columns
The library that holds the waiting files cannot keep these details. Their headers leave them blank for now.

### doc.newtemplate.row — A document
at: left
Tick each document to move. The app has ticked those that are not on this template yet.

### doc.newtemplate.skipped — Left out
These documents cannot move now. Each one says why.

## doc.templatetask — A template task
covers: docs/templateScreen.ts docs/templateRun.ts

### doc.templatetask.send — {label}
Press this to pass on the documents whose wording is the same. Look at the others one by one.

### doc.templatetask.back — {label}
Press this to return the rejected documents with their comments, for another try.

### doc.templatetask.check — {label}
Press this to see which documents the converter has finished.

### doc.templatetask.end — {label}
Press this when you have finished. Any document not yet published stays on its present template.

### doc.templatetask.row — A document
at: left
Each row is one document. Press it to see the old and the new side by side.

### doc.templatetask.row.tick — Send it back
A tick sends this document back to the converter. Untick it if you fix it in Word yourself.

## doc.review — Old and new side by side
covers: docs/templateReview.ts docs/behalfSection.ts docs/wordingCheck.ts

> One screen for two people: a controller checks a document before it
> goes to its owner, and the owner accepts it. What is on the screen shows.

### doc.review.now — The document now
This is the document as readers have it today.

### doc.review.new — On the new template
This is the same document in its new layout. Readers do not see it yet.

### doc.review.wording — The wording
The app compares the words of the two. This lists anything missing, changed or added.

### doc.review.warnings — To look at
The converter was not sure about these. Look at each one on the page.

### doc.review.behalf — On behalf of
same: doc.step.behalf

### doc.review.evidence — {label}
same: doc.step.evidence

### doc.review.seen — {label}
Tick this once you have read the differences. You cannot accept the document without it.

### doc.review.send — {label}
Press this to pass the document to its owner, who accepts or rejects it.

### doc.review.accept — {label}
Press this to publish the new layout as the document's next version. Readers then see it.

### doc.review.reject — {label}
Press this to say what is wrong with the new file. The document then waits for a controller to fix it.

### doc.review.again — {label}
Press this after you change the file in Word. The app then compares the words again.

### doc.review.problem — A problem
Give each problem a comment of its own. The converter gets them if the document goes back.

### doc.review.fixed — {label}
same: doc.review.again

### doc.review.convert — {label}
Press this to return the document to the converter with its comments.
