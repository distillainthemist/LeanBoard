# LeanBoard Issue Review — 2026-12-06

**The plan document (phase 3), written 2026-12-06.** Source:
`leanboard-issues-2026-12-06.pdf` and `.csv`, 2 reports filed against
production on v0.102.1, one with a screenshot. Reviewed by
`issue-review-prompt.md`, one report at a time. The decisions are
Ben's, made on 2026-12-06. **APPROVED by Ben, 2026-12-06.** Each
tranche is walked item by item before it is built; the walk decisions
are recorded under "The walks" below.

**RELEASED as v0.103.1 on 2026-12-06 and closed** — see "Close-out"
at the foot: both built; both stay Partially resolved until
production shows them.

## Summary

**Received:** 2 issues, both from Ben O'Brien, both in Documents.

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 2 | 1 (with two observed items), 2 |
| Not a software issue / Declined / Deferred / Duplicate | 0 | |

**Causes found:**

1. **Text is written into the address of a request to SharePoint with
   only its apostrophes made safe.** A `#` ends an address and a `?`
   starts its query, so SharePoint receives half an instruction. It
   happens to every check-in comment, every approval comment and every
   file or folder name: 12 places (issue 1). **Proven on dev by Ben,
   2026-12-06** — see "The probes".
2. **A request can be answered in one place only**, the row in
   Document tasks, while the message that announces it links to the
   document (issue 2).

**Reversals of earlier decisions:** none. Issue 2 applies a rule the
popup already keeps — a comment in its own action list reads "the
decision zone must offer the job the row promised".

**An open item from an earlier round, now explained:** report 16 of
the 2026-11-25 round was left as "why Approve failed on the edit
request — open until seen again, the message word for word". This is
that message. That reason is not on record, so it is the probable
cause and not a proven one.

**Planned release:** v0.103.1, app-only, **no schema change**;
Utilities unchanged (it builds no SharePoint address). Production
installs the app and locks older builds.

**Size:** about 2.5 days in two tranches. Each tranche is walked with
Ben item by item before any of it is built.

## Decision log

Issue ids are the Dataverse row ids, exactly as exported. Numbers are
the PDF's order.

| # | ID | Title | Type | Decision | Option chosen | Reason | Release | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `9c9fa040-3ff1-f111-84eb-7ced8da2c4f3` | Error when approving edit access | Defect (systemic) | Build | C: everything that goes into an address is made safe by one rule, proven by the Settings probe first | Both halves (comments, names) are proven and have one cause | v0.103.1 | Planned |
| 2 | `df3e7b09-3ff1-f111-84eb-7ced8da2c4f3` | Request for edit access approval within document popup | Design gap | Build | A: a waiting request is answered in the document popup, both kinds of request | Answers where the link lands; reuses what exists | v0.103.1 | Planned |

## The probes (Ben, on dev v0.103.0, 2026-12-06)

Run in phase 2, before any option was chosen, so the plan rests on
evidence.

| Probe | Result |
|---|---|
| Check in with the comment `test #1` | Refused |
| Check in with the comment `is this ok?` | Refused |
| Check in with the comment `plain test` | Passed |
| Rename a document to "… #Bananas.docx" | The rename landed (it carries both names in the request's BODY); the check-out that follows, addressed by the new name, failed: "The resource cannot be found", shown as raw HTML |

**What they establish:** a `#` or `?` in any comment is refused; a `#`
in a name breaks every action addressed by that name; the same text in
the body of a request is safe; a refusal of this kind reads as code.
**Not yet tested:** `%`, `&`, `+` in a comment; `%` in a name.

## Ben's answers (the questions of phase 2)

| Q | Issue | Answer |
|---|---|---|
| Q1 | 1 | Prove the cause on dev before planning (done — the first three probes) |
| Q2 | 1 | Probe file names too (done — the fourth probe: names have the same fault) |
| Q3 | 2 | Both kinds of request: edit requests and reviewer requests |

## Clusters and systemic causes

- **A — text inside an address (issue 1).** One cause, 12 places.
  Fixed once by one rule, held by a build check so a thirteenth place
  cannot be written the old way.
- Issue 2 stands alone, and depends on A: approving from the popup
  runs the same check-in.

## Implementation briefs

### Issue 1 — an approval, a check-in or a file action fails on `#` or `?`

- **Root cause.** `spQuote` (`docs/model.ts`) doubles apostrophes and
  nothing else, and its result is written straight into the address
  given to the SharePoint connector. The places: `filePath` and
  `folderPath` (every file and folder action), `CheckIn(comment=…)`,
  `Approve(comment=…)`, `copyto(strnewurl=…)`, `Files/add(url=…)`
  twice, `RestoreByLabel(versionlabel=…)`, `folders/add(…)`,
  `sitegroups/getbyname(…)`, `fields/getbyinternalnameortitle(…)` in
  `docs/sp.ts`, and `improvement/folderContents.ts`. The edit request
  failed because its reason ("… spring washers #21306853") is part of
  the check-in comment (`accessRequests.ts`).
- **Change.**
  1. **Measure first.** The Settings write probe (`docs/writeProbe.ts`,
     super admins) gains steps on its own probe file: a name and a
     comment that each hold `#`, `?`, `%`, `&`, `+`, an apostrophe, an
     accent and a space; then check out, check in with the comment,
     copy, and read the version comment back. It tries each candidate
     way of making text safe and reports which arrives exactly as
     typed. The connector may or may not encode an address a second
     time, and that cannot be known without measuring.
  2. **One rule.** A single function makes a value safe for an
     address; all 12 places use it and nothing else. The rule is the
     one the probe shows to work.
  3. **A build check** that refuses text placed in a SharePoint
     address any other way, in the manner of `popup-gate.mjs`.
  4. **The fallback, only if the probe shows the address cannot carry
     a character through the connector:** comments travel in the body
     of the request (phase 2's Option B). The rename already shows a
     body is safe.
  5. **O2 — the message reads in words.** `spErrorText` gives up when
     any text follows SharePoint's reply, and returns the raw reply
     (tested 2026-12-06). It will read the sentence out of a reply
     that has text after it, and give the title of a reply that is an
     HTML page.
  6. **O3 — the message stays inside the dialog.** It wraps; no
     sideways scroll bar.
- **Out of scope.** Forbidding `#` or `?` in a comment, a reason or a
  name (the app should carry what people type, not ban it); the
  wording of the comment itself; renaming production documents; the
  SharePoint error's own wording beyond reading it out.
- **Acceptance criteria.**
  - Given an edit request whose reason holds a `#`, when the owner
    presses "Approve & grant", then access is granted and the version
    comment carries the reason whole.
  - Given the check-in comment `is this ok? #2, 50% & more + 'quoted'`,
    when it is checked in, then it passes and the version history
    shows exactly that text.
  - Given a document whose name holds `#`, `%`, `&`, an apostrophe or
    an accent, then it opens, checks out, checks in, is approved,
    copied and renamed.
  - Given a rename to a name holding a `#`, then the version that
    records it is written.
  - Given the names that work today (apostrophes, ampersands, accents,
    spaces), then every action on them still works.
  - Given a refusal whose reply has text after it, then the person
    reads SharePoint's sentence, in words, wrapped inside the dialog.
- **Affected components.** `docs/model.ts` (the rule, `spErrorText`),
  `docs/sp.ts`, `improvement/folderContents.ts`, `docs/writeProbe.ts`,
  `docs/settingsTab.ts` (the probe's rows), `style.css`, a new gate in
  `app/tools/`, `docsModel.test.ts`.
- **Data / schema impact.** None. Version comments already written
  stay as they are.
- **Test cases.** The reported scenario: an edit request with the
  reason "Need to add material number for spring washers #21306853",
  approved by its owner. The probe document "… #Bananas.docx": open,
  check out, check in. A comment with a question mark. A name with an
  apostrophe and an ampersand (the regression). UAT-DOC-141 (owner),
  UAT-DOC-142 (controller), UAT-SET-031 (super admin, the probe).
- **Risk & rollback.** **Medium.** Every file action's address
  changes. Held three ways: the probe measures before the rule is
  chosen; the names that work today are tested again; the rule is one
  function, so rolling back is one function. **To settle in the
  walk:** the rule itself, from the probe's results; whether the build
  check is a gate or a test; whether `spErrorText` should also put the
  two refusals seen here into the app's own words.

### Issue 2 — answer a request in the document popup

- **Root cause.** The app works as built. "Approve…", "Let them in"
  and "Decline…" exist only on the request's row in Document tasks
  (`docsScreen.ts`). The message sent with a request links to the
  document (`docLinkUrlWork`), whose popup offers no answer.
- **Change.** The popup's action area shows each request on this
  document that waits on the person looking: who asked, when, and
  their reason. An edit request offers "Approve…" and "Decline…"; a
  reviewer request offers "Let them in" and "Decline…" (Q3). They open
  the same dialogs and run the same steps as the Document tasks row.
  After an answer the popup repaints and the tasks count follows.
  **Who sees it:** exactly who sees the row in Document tasks — the
  document's owners as named on the request, and document admins. That
  rule moves into one shared function so the popup and the panel
  cannot drift. **No new read:** the popup already reads the request
  record to show a requester their own request.
- **Out of scope.** The Teams message and its link; requests already
  granted or declined; the field page, doc cards and scanned links
  (readers' doors, which answer nothing); any change to Document
  tasks; answering several requests at once.
- **Acceptance criteria.**
  - Given an edit request waiting on me, when I open the document from
    the message's link, then the popup shows who asked and why, with
    "Approve…" and "Decline…".
  - Given I approve or decline there, then the request leaves the
    popup and leaves Document tasks, and the requester is told as
    today.
  - Given a reviewer request waiting on me, then the popup offers "Let
    them in" and "Decline…".
  - Given a document with no request waiting on me, or a person who is
    neither an owner nor a document admin, then the popup is as it is
    today.
  - Given two requests on one document, then each shows with its own
    buttons.
- **Affected components.** `docs/docsScreen.ts`, `docs/viewer.ts`,
  `docs/accessRequests.ts`, `docs/reviewerSeats.ts`, `style.css`,
  tests.
- **Data / schema impact.** None.
- **Test cases.** The reported scenario: a requester sends the Teams
  message, the owner follows its link and answers without leaving the
  document. UAT-DOC-143 (owner, an edit request), UAT-DOC-144 (owner,
  a reviewer request), UAT-DOC-145 (reader, sees nothing).
- **Risk & rollback.** Low. **Depends on issue 1** — the approval runs
  the same check-in. **To settle in the walk:** how the request reads
  in the action area; which button leads when a lifecycle step is also
  waiting; the phone.

## Non-software actions

| # | Action | Owner | Due |
|---|---|---|---|
| 1 | Until v0.103.1 is in production: a reason or comment must hold no `#` and no `?`. For a request already stuck, the owner declines it and the requester asks again without the character, or it waits for the release — it stays pending and loses nothing | Ben, to the sites | Now |
| 1 | The request in the report (MP SW 3101) is one of those: decline and ask again, or approve it after the release | Ben | Now |

## Deferred and declined

| # | Reason | Revisit trigger |
|---|---|---|
| 1, option A (comments only) | Leaves the proven fault in names | none — superseded by C |
| 1, option B (comments in the body) | A road never used through the connector; kept as the fallback | The probe shows an address cannot carry a character |
| 2, option B (link to Document tasks) | The owner still hunts for the row; old messages keep their link | Owners ask to land on the list |

## Tranches (each walked before it is built)

| Tranche | Issues | Size | Schema |
|---|---|---|---|
| T1 | 1 with O2 and O3 | 1.5 days | none |
| T2 | 2 | 1 day | none |

## The walks

### Tranche 1 (issue 1), walked 2026-12-06

Four items, one decision each, all Ben's.

| # | Item | Decision |
|---|---|---|
| 1 | The measuring step | **It stays** in Settings → Documents → "Test write access". Once the rule is chosen it runs the chosen rule only, so production can run it after an install. Tranche 1 comes in **two pushes**: the measuring step alone, which Ben runs on dev and reads back; then the rule and the rest |
| 2 | The order of the candidates | **Agreed now.** (1) every awkward character in the value converted to its code, after the apostrophes are doubled; (2) only the characters shown to break converted (`#`, `?`, `%`, and any other found); (3) comments in the body of the request. The first that carries every name and comment as typed is taken, Ben is told which, and the build goes on. It stops for a decision only if 1 and 2 both fail for names — the last resort there is to address a file by its id, which is a new decision |
| 3 | Holding the rule | **A gate**, like the popup gate: a script in `app/tools/` reads the source of both apps and refuses any SharePoint address with text placed between quotes that does not go through the rule. It runs with the other gates and in CI; its message names the file, the line and the function to use |
| 4 | The words of a refusal | **The app's own words for the two refusals seen, SharePoint's sentence for the rest.** Not found: "SharePoint could not find this document. It may have been renamed, moved or deleted. Refresh the list and try again." An expression that is not valid: "SharePoint could not read this request. That is a fault in the app, not something you did. Please report it." The sentence is read from the whole reply before anything is cut (both causes: text after the reply, and the cut at 1,500 characters); a reply that is an HTML page shows its title; the message wraps inside the dialog; the whole reply stays in the console |

#### Push 1, as built: the measuring step (2026-12-06)

`docs/addressRules.ts` holds the candidates and the awkward text;
`docs/addressProbe.ts` sends the requests. It runs at the end of "Test
write access", in a folder of its own that it recycles.

- **The text.** A name holding `#`, `%`, `&`, `+`, an apostrophe, an
  accent and a space (`#2 100%2B R&D + it's café`); a comment holding
  the same and a `?`. The `%2B` is deliberate: anything that decodes an
  address twice turns it into a `+`, and the read-back shows it.
- **How each answer is judged.** The thing is done with one rule, then
  the truth is read by a road that does not depend on the rule: the
  folder's own listing for a name, the file by its id for a comment. A
  request that is accepted proves nothing.
- **What is measured.** Create a file by name, two calls: the one the
  app uses (`Files/add`) and SharePoint's newer one (`Files/AddUsingPath`).
  Rename in the body, as Rename does. Open a file by name. Copy to a
  name, by `copyto` and in the body (`CopyFileByPath`). Create a folder,
  two calls (`folders/add`, `Folders/AddUsingPath`). Check in with a
  comment, in the address and in the body.
- **The rules tried.** "as today" (the control: it must fail), 1, 1b
  (candidate 1 with a path's slashes kept), 2. A body road has no rule.
- **Why the newer calls are in the measure.** Microsoft's own page says
  the older calls (`Files/add`, `copyto`, `folders/add`) do not support
  `%` and `#` in a name at all, whatever is done to the address; the
  calls ending "UsingPath" were made for them. So a rule may carry a
  name to SharePoint and the older call still spoil it. The measure
  tells the two apart. **If it shows that, the fix changes three calls
  as well as the rule** — to be reported to Ben with the results, not
  decided silently.
- **The result.** One row per attempt, then "Awkward text: summary" —
  one line listing every road with ✓ or ✗ per rule. A new button, "Copy
  results", copies every row of the run as text.
- **Not measured.** `Approve(comment=…)` — the same shape as
  `CheckIn(comment=…)`, and it needs a library under content approval.
  `sitegroups/getbyname`, `fields/getbyinternalnameortitle`,
  `RestoreByLabel` — their values hold none of these characters in
  practice, and the rule reaches them all the same.
- UAT-SET-031 (super admin).

#### The measure's results (Ben, dev, 2026-12-06, build v0.103.0-3)

"✓" = the name or the comment arrived exactly as typed.

| Road | as today | 1 | 1b | 2 | in the body |
|---|---|---|---|---|---|
| Open a file by name | ✗ | ✓ | ✓ | ✓ | |
| Create a file, `Files/add` | ✗ | ✗ | | ✗ | |
| Create a file, `Files/AddUsingPath` | ✗ | ✓ | | ✓ | |
| Rename (the body road Rename uses) | | | | | ✓ |
| Copy to a name, `copyto` | ✗ | ✗ | ✗ | ✗ | |
| Copy to a name, `CopyFileByPath` | | | | | ✓ |
| Create a folder, `folders/add` | ✗ | ✗ | ✗ | ✗ | |
| Create a folder, `Folders/AddUsingPath` | ✗ | ✓ | ✓ | ✓ | |
| Check in with a comment | ✗ | ✗ | ✗ (2) | | ✓ |

**What they establish.**

1. **Names: candidate 1.** It carries a name wherever the call itself
   can take one.
2. **Comments: the body, nothing else.** With the comment coded in the
   address SharePoint answered "A potentially dangerous Request.Path
   value was detected from the client (?)". A `?` cannot travel in an
   address at all. So no single candidate carries both a name and a
   comment: the rule is candidate 1 for names and candidate 3 for
   comments.
3. **The three older calls spoil a name whatever the address.** Under
   every rule "100%2B" arrived as "100+": they decode a name a second
   time. Everything else in the name arrived.
4. The control failed on every road, so the measure measures.

#### The three older calls — Ben's decision, 2026-12-06

Found after the results: Add document and the ingestion task folder
already remove `# % &` from a NEW name (`sanitizeFileName`) before the
three calls see it, so nobody can reach fault 3 today. Rename allows
those characters, and Rename passed.

| Choice | |
|---|---|
| 1. Leave the three calls, add a guard that refuses a `%` there | Recommended: no reachable fault, no change to template copies |
| **2. Move all three to the newer calls** | **Ben's choice** |
| 3. Move two, leave the copy | |

Ben chose 2, against the recommendation. Its cost, as put to him: the
template copy changes road, so who a new document is created by and
whether it lands checked out are compared with before in the test walk.

#### Push 2, as built (2026-12-06)

- **The rule.** `spAddr` in `shared/sp/address.ts`, used by every value
  between quotes in an address: `filePath`, `folderPath`, the site
  group by name, the field by name, the version label, the links
  card's folder (`improvement/folderContents.ts`) and — a thirteenth
  place the gate found — the typed words of the browse filter
  (`buildBrowseUri`, `docs/rows.ts`; no screen calls it today).
  `spQuote` is gone.
- **Comments in the body.** `checkInFile` and `approveFile`.
  **`approveFile` in the body is NOT measured** — the probe's libraries
  are not under content approval. It has the same shape as the check-in
  that passed; it is a test of the walk.
- **The three calls.** `addFile`/`addFileBytes` use
  `Files/AddUsingPath`; `createFolder` uses `Folders/AddUsingPath` and,
  when that is refused, answers "yes" if the folder is there (the older
  call made "already there" a success, and ingestion relies on it);
  `copyFileTo` is `CopyFileByPath` with both names in the body and
  `ResetAuthorAndCreatedOnCopy` on — a template copy is a new document
  of the copier's. Whether the older copy did the same is not known;
  the probe now says, side by side.
- **The gate.** `app/tools/address-gate.mjs`, in `npm run gate` and in
  CI. In any file that builds a SharePoint address it refuses: text
  between quotes that is not `spAddr(…)`; `spQuote`; the three older
  calls; a comment in an address. A list id, a date and a file's id
  pass by their shape. `address-gate: ok — <why>` lets a line through
  (two Dataverse filters, and the probe's one comparison call).
- **The words of a refusal.** As decided in item 4, in `spErrorText`
  itself, so every one of its callers has them. `compactReply`
  shortens a reply before it is stored without cutting its sentence.
  The dialog's message line wraps (`.app-docs-addstatus`).
- **The probe, cut to the chosen roads.** It runs the app's own
  functions: create, rename, open, copy, a folder and the same folder
  again, a check-in with the awkward comment on the awkward name, a
  typed word in a query. Two rows compare a template copy now and
  before. **Two rows measure what the rule does not reach**: the
  connector's own calls behind upload, download and replace, by a name
  and by an identifier worked out from one. If either fails it is a
  new finding, to be brought to Ben.
- **A backlog line**: Add document drops `# % &` from a new name while
  Rename allows them.
- UAT-DOC-141 (owner), UAT-DOC-142 (controller), UAT-SET-031 rewritten.

#### Tranche 1 test walk (Ben, dev, from 2026-12-06)

| # | Test | Result |
|---|---|---|
| 1 | "Test write access" on build v0.103.0-4: the awkward-text rows | **Pass for the rule**: create, rename, open, copy, folder, the folder again, the comment on the awkward name, the search word and the connector's identifier all arrived as typed. Two findings, below |
| 2 | A document with a `#` in its name: open, check out, "Check in…" with the comment `Is this ok? #2, 50% & more + 'quoted'`, read the version history (build v0.103.0-7) | **Pass** |
| 3 | Add a document from a template; read its history, and its Created and Created by in SharePoint | **Pass** — the first template copy by the newer call |
| 4 | Final approval on a library under content approval with the comment `Approved? yes #2, 50% & more`; read the published version | **Pass** — the approval comment in the body, the one call the probe could not measure. Found while preparing it: a refused approval call falls back to a publish that records no comment (`docs/publish.ts`), so before this an approval comment holding a `#` published the document and lost the comment silently |
| 5 | A new ingestion task named `Probe task it's ok`: created, its folder in SharePoint, then ended | **Pass** — the screen that uses the newer folder call |
| 6 | A stale row: the document renamed in SharePoint, then Check out pressed in the app | **Pass** — the refusal read as a sentence and wrapped inside the dialog. The two messages of the app's own cannot be raised on demand now that their causes are fixed; they are proven by unit tests on the replies of the first probes |
| 7 | A links card: "Show contents" on a SharePoint folder link, and a sub-folder under it | **Pass** — the one address outside Documents |
| 8 | The reported scenario: approve an edit request whose reason holds a `#` | **Skipped** — no second person on dev to raise the request. Its check-in is the call tests 2 and 4 and the probe proved with the same characters. Report 1 therefore closes as **Partially resolved** until the stuck request in production (MP SW 3101) is approved after the release |
| 9 | Rename the document with a `#` in its name back to a plain name; read the history | **Pass** — the action that failed half-way in the first probe |
| 10 | The probe once more, build v0.103.0-7 | **Pass** — the upload row tells the known limit with a tick, the summary lists nine roads each with a ✓, the folder recycled |

**Tranche 1 test walk done, 2026-12-06: nine pass, one skipped (test 8).**

**Finding A — a template copy's Created.** The two comparison rows:
now "Created is its own; it lands checked in"; before "Created is the
SOURCE's; it lands checked in". So until now a document made from a
template carried the template's creation date (and, by the same
switch, its author as Created by). The new road makes it the copier's
and today's. The app reads neither column for any rule. **Ben's
decision, 2026-12-06: its own** — Created is the day it was added and
Created by the person who added it, as built. Documents made from a
template before v0.103.1 keep the template's date and author; nothing
is rewritten.

**Finding B — upload changes "%2B" to "+".** The connector's own
Create file decoded the name once more: "upload #2 100%2B …" arrived
as "upload #2 100+ …". It is not an address, so the rule does not
reach it. It cannot be met today: Add document removes `%` from a new
name before the upload. **Ben's decision, 2026-12-06: record it.** The
backlog line on Add document's names carries the limit; the probe's
upload row reports it as a known limit, with a tick, and stays out of
the summary — it still warns if an upload spoils anything else.

### Tranche 2 (issue 2), walked 2026-12-06

**A correction to the plan, found before the walk.** The brief says
"No new read: the popup already reads the request record". That is
wrong for an owner: the popup reads the record only for a person who
could ASK for access (`canRequestAccess`), and an owner is never that
person. Item 1 settles it.

| # | Item | Decision |
|---|---|---|
| 1 | Where the popup learns that a request waits | **A fresh read when the document opens**, of the one request record, only for the people who could answer (the document's owners and document admins). The popup paints first; the request appears when the read lands. Not the tasks count's reading: that is taken when Documents opens and after a step, so a request raised mid-session would show nowhere |
| 2 | How the request reads | **A card in the popup's amber decision area**, with what the Document tasks card carries less the document's name: a heading ("Edit access requested" / "A reviewer is waiting to be let in"), who asked and when, the whole reason, then "Approve…" and "Decline…" (or "Let them in" and "Decline…"). The same dialogs and steps as Document tasks. After an answer the card goes, the popup stays open, the tasks count follows, the requester is told as today. A library with no grant column shows the same explanation as Document tasks, with "Decline…" only |
| 3 | Which button leads when a lifecycle step also waits | **The request leads.** Its card sits above the lifecycle box and its "Approve…" or "Let them in" is the one solid button; the lifecycle step's button is an outline until the request is answered. A person is blocked until the owner answers, and Document tasks already lists requests first. The overlap is narrow: an edit request with "Mark reviewed…" due, or a reviewer request beside the "In review" notes |
| 4 | Two or more requests on one document | **One card for each, stacked, oldest first.** Each has its own person, reason and buttons; only the top card's main button is solid. Each person gets their own answer, their own check-in and their own message. Answering several at once stays out of scope |
| 5 | The phone | **The same cards**, at the top of the details pane with full-width buttons. Document tasks already answers requests on a phone with the same dialogs. A long reason or two requests push the properties down; the pane scrolls. Checked at phone width in the harness; a real phone is Ben's check or goes to UAT |

#### Tranche 2, as built (2026-12-06)

- **One rule for who and what.** `docs/requestsModel.ts` (pure):
  `presidesOver`, `isPending`, `alreadyGranted`, `requestsWaitingOn`
  (one document's waiting requests, oldest first) and `requestWords`
  (heading, who and when, the reason). Document tasks now takes who
  presides and the card's words from it; the popup takes the same.
- **One set of answers.** `letReviewerIn`, `openApproveFor`,
  `openDeclineFor` in `docsScreen.ts`, used by the Document tasks row
  and by the popup's card. The 110 lines the row carried inline are
  gone; nothing about an answer is written twice.
- **The popup.** `docs/requestCards.ts` paints one amber card for each
  request above the decision card (`lifecycle.requests` in
  `viewer.ts`). While any waits, the lifecycle card's buttons are
  outlines. The solid button goes to the first card that HAS an
  answer — a card that can only be declined (a library with no grant
  column) has none to give.
- **The read.** When a document opens, for its owners and document
  admins only (`mayAnswerRequests`), one read of the request record;
  the popup paints first. After an answer the document is read again,
  then the cards, and the tasks count follows.
- **Two rules of Document tasks the plan did not name, found in the
  code and kept the same in the popup:** a controller scoped to a site
  answers that site's documents only (2026-11-23), and a requester who
  already sits in the Revision editors column is not waiting
  (2026-10-26).
- **A known edge.** The read is made for the document's CURRENT owners
  and for admins. A person named as owner on the request who has since
  stopped being the document's owner still sees its row in Document
  tasks, and not the card.
- **Checked in the harness** (`harness/docrequest.html`) at desktop
  and phone width: one card; three cards above a lifecycle card; a long
  unbroken word wraps; no sideways overflow at 375 wide; "Let them in"
  greys and writes its line. **Unseen running** — the real popup, a
  real phone and a second person are Ben's checks or UAT's.
- UAT-DOC-143 and 144 (owner), UAT-DOC-145 (reader).

#### Tranche 2 test walk (Ben, dev, 2026-12-06)

| # | Test | Result |
|---|---|---|
| 1 | Build v0.103.0-22: a document with no request waiting opens as before, and Document tasks lists as before | **Pass** |
| 2 onward | A request raised by a second person, answered from the popup: approve, decline, let a reviewer in, two requests on one document, a library with no grant column, a reader who sees nothing, the phone | **Not run** — no second account on dev to raise a request. UAT-DOC-143, 144 and 145 hold the cases |

**Tranche 2 test walk done, 2026-12-06: one pass, the rest not run.**
The request card has been seen in the harness only. Report 2
therefore closes as **Partially resolved** until an owner answers a
request from the popup in production.

## Close-out (Phase 4, 2026-12-06)

**Released as v0.103.1 on 2026-12-06** at Ben's word ("Pass, no second
account, cut the release"), app-only, no schema; Utilities unchanged.
The answers are in `issue-resolutions-2026-12-06.csv`, one row per
report, read clean by the app's own import reader.

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | Partially resolved | v0.103.1 | Y in part — Ben on dev: the write probe twice, nine of ten walk tests. N for the reported scenario itself (test 8, no second account) | Comments go in the request body, not the address: SharePoint refuses a `?` in an address however it is coded (the probe). The three older calls were replaced by the newer ones, Ben's choice against the recommendation to leave them. A template copy now carries its own Created and Created by (finding A). An address gate was added |
| 2 | Partially resolved | v0.103.1 | N — Ben on dev: the no-request case only. The card was checked in the harness at desktop and phone width | The plan's "no new read" was wrong for an owner: one read of the request record at document open, for owners and document admins. Document tasks was moved onto the same rule and the same answers |

**Exceptions:**

| What | Why it matters | Who |
|---|---|---|
| Report 1 is Partially resolved | Nobody has approved an edit request whose reason holds a `#` since the fix. The stuck request on MP SW 3101 is the test: approve it in production after the install | Ben |
| Report 2 is Partially resolved | The request card has never been seen in the running app, on a desktop or a phone, and no answer has been given from it. Its answers are the ones Document tasks has always used, but the card's wiring is unseen | Ben, or UAT-DOC-143, 144 and 145 in production |
| A refused approval still falls back to a publish with no comment | Found in test 4. The cause that made it bite (a `#` in the comment) is gone, but any other refusal of the approval call would still publish and drop the comment silently | Ben to decide; not on the backlog until he does |
| A template copy's Created and Created by changed | Sites that sort or report on Created will see new documents carry the day they were added, and older ones the template's date | Ben, to the sites |
| The interim rule can be lifted | "No `#` or `?` in a reason or comment" was given to the sites; it is not needed once v0.103.1 is installed | Ben, to the sites |
| Report 16 of the 2026-11-25 round | Probably this cause; that request's reason is not on record, so it is not proven. It stays as answered then | none |

**In production, in this order:** install the app; "Lock every older
build" (an older bundle still breaks on a `#`); run Settings →
Documents → "Test write access" once and keep the copied results;
approve the request on MP SW 3101; have an owner answer one request
from a document's popup, on a desktop and on a phone.
