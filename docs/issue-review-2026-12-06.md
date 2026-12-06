# LeanBoard Issue Review — 2026-12-06

**The plan document (phase 3), written 2026-12-06.** Source:
`leanboard-issues-2026-12-06.pdf` and `.csv`, 2 reports filed against
production on v0.102.1, one with a screenshot. Reviewed by
`issue-review-prompt.md`, one report at a time. The decisions are
Ben's, made on 2026-12-06. **Awaiting approval.** Each tranche is
walked item by item before it is built; the walk decisions will be
recorded under "The walks" below.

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

*(recorded as each tranche is walked)*

## Close-out (completed in Phase 4)

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
