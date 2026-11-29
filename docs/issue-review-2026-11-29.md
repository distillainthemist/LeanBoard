# LeanBoard Issue Review — 2026-11-29

**The plan document (phase 3), written 2026-11-30.** Source:
`leanboard-issues-2026-11-29.pdf` and `.csv`, 5 reports filed against
production on v0.99.0 and v0.100.0, with two screenshots. Reviewed by
`issue-review-prompt.md`. The decisions are Ben's, made on 2026-11-30.
Nothing in this document has been built.

## Summary

**Received:** 5 issues — 3 from Ben O'Brien, 1 from a BSL document
controller, 1 from a BSL document owner. All five are about Documents
(one was filed under "Other").

**Decided:**

| Decision | Count | Issues |
|---|---|---|
| Build | 4 | 2, 3, 4 (one fix, cluster A); 5 (cluster B) |
| Duplicate, fixed with its primary | 1 | 1 (of 5) |
| Not a software issue | 0 | |
| Deferred | 0 | |
| Declined | 0 | |

**Systemic causes found** (each fixed once, not per report):

1. **The app knows the signed-in person by their sign-in name and
   everyone else by their mail address, and assumes the two are the
   same.** For a person whose mail address differs from their sign-in
   name, every "is this me" test in Documents fails, and nobody can
   open a Teams chat with them from the app (2, 3, 4).
2. **A launch link's payload can be read once, and the Documents
   screen starts twice during a launch.** The same fault has now
   happened three times in three copies of one idea: the priorities
   view link (found 2026-10-07), the Documents view link (2026-10-19),
   and now the document link every message carries (1, 5).

**Planned release:** the next release, which also carries the field
interface (schema-carrying for `ben_ltkdocinterface`; these two fixes
add no schema of their own).

## Decision log

Issue ids are the Dataverse row ids, exactly as exported.

| # | ID | Title | Type | Decision | Option chosen | Reason | Release | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `eb97be55-3cea-f111-84e7-6045bdc41cd5` | Documents messages | Defect | Duplicate | of 5 | The same report a day later, same reporter (Ben: "yes merge") | next | Planned |
| 2 | `9d8a1632-60e9-f111-84e9-7c1e528a7790` | Flag for review | Defect (filed as an idea) | Build | A: know people by both identifiers | One rule, no schema, fixes every person like him | next | Planned |
| 3 | `9990f27d-57e9-f111-84e9-7ced8da2c4f3` | No Teams message sent to Matt | Defect | Build | A | Same cause as 2 | next | Planned |
| 4 | `6159f8ab-4ce9-f111-84e7-6045bdc41cd5` | access issue | Defect | Build | A | Same cause as 2 and 3 | next | Planned |
| 5 | `a0fe069a-4ce9-f111-84e7-6045bdc41cd5` | Teams / email messages for documents | Defect (filed as an idea) | Build | B: one rule for every launch link | The fault's third occurrence; one holder ends it | next | Planned |

## Clusters and systemic causes

### Cluster A — a person the app cannot recognise or reach (2, 3, 4)

**What was reported.** Two people, in two different flows (a flag for
review; the message after Mark obsolete), could not send a Teams
message to the same owner: "Could not open the chat … 'user@odata.bind'
field is missing in the request". Both changes themselves were saved.
The same day that owner reported that he is an owner and cannot do what
an owner should.

**Evidence.**

- The signed-in person is known by `userPrincipalName`
  (`app/src/runtime.ts`, `adopt`: `email: user.userPrincipalName`).
- A person named on a document is known by the mail address SharePoint
  returns with a person column (`app/src/docs/rows.ts`, the
  `<col>#email` values) and the directory returns on a search
  (`app/src/store/people.ts` `searchEntra`: `Mail` first).
- "Am I the owner" is `owners.includes(myEmail)`
  (`app/src/docs/docsScreen.ts`, the role facts near line 774) — and
  the same comparison decides approver, reviewer, editor, "checked out
  by me", whose flags and whose tasks.
- A Teams chat is opened with the recipients' mail addresses
  (`app/src/docs/notify.ts` `sendNotifyTeams`: `members: to.map((p) =>
  p.email).join(";")`). Teams resolves a member by sign-in name and
  refuses one it cannot resolve with exactly the error in both
  screenshots.
- The Access diagnostic run as the affected person (Ben, 2026-11-30)
  shows his sign-in name in a short form; Ben confirmed that Outlook
  shows a DIFFERENT, first-name-dot-last-name mail address for him.
- He IS in the Owners & approvers group (Ben), so the app's one other
  limit on an owner — being outside that pool — is not in play.
- The code already knew such people exist: `store/people.ts` notes "an
  email that is not the UPN" from the 2026-10-18 round (issue 11).

**Not proven:** the Teams half by experiment — the Notification
probe's Teams test could not be run against the two addresses. It
rests on the code and on the error text.

**Not shown in the diagnostic's photo:** anything after the roster
line (the heading still read "Running…"). Whether the diagnostic
finished is not known; it is not needed for this decision.

### Cluster B — a message's link lands on the register (1, 5)

**What was reported.** The link in a Teams or email message opens the
Documents register; it should open the document, in its popped-up
view.

**Evidence.** That is already the design, and it is broken.

- Every document message carries the WORK link (`links.ts`
  `docLinkUrlWork`: `ltkdoc=<list>:<item>&ltkmode=work`): lifecycle
  messages (`notifyPanel.ts`), flags (`flagDialog.ts`), access requests
  (`docsScreen.ts`).
- On launch, `links.ts` keeps the payload in `pendingWorkDoc` and the
  hub fronts its Documents tab; the Documents screen reads it with
  `takePendingWorkDoc()` (`docsScreen.ts`, near line 7020) — a
  ONE-SHOT read.
- The hub mounts the Documents screen TWICE during a launch. That is
  documented in `links.ts` itself, for the two view links: each lost
  its payload to the first mount and was fixed with a 20-second window
  in which every mount reads it (`PRVIEW_GRACE_MS`, 2026-10-07;
  `DOCVIEW_GRACE_MS`, 2026-10-19). The work link never got that fix,
  so the mount that survives finds nothing and shows the plain
  register.

**Confidence:** High on the mechanism (the same fault, twice proven in
this code). Not reproduced by me: it needs the hosted player.

**Side evidence:** the affected person's diagnostic shows his own
launch arrived with `docview` and no `ltkdoc` — a view link, so it
says nothing about this fault either way.

## Implementation briefs

### Cluster A — [2, 3, 4] know a person by both identifiers

- **Root cause:** one identifier for the signed-in person, another for
  everybody else, compared as if they were the same.
- **Change:**
  1. **One rule for "is this me".** A small module (`app/src/identity.ts`)
     holds the signed-in person's addresses: their sign-in name
     (always), the address on their roster row, and their directory
     mail address (`Office365Users` `MyProfile_V2`, `mail` and
     `userPrincipalName`, read once and remembered on the device, so
     the next open costs nothing). `isMe(address)` is true for any of
     them, case-blind.
  2. **Every comparison in Documents goes through it** — the role
     facts (owner, approver, reviewer, editor), "checked out by me"
     (`registerCells.ts`), flags (`docFlagsModel.ts` `flagOwners`,
     `flagAudience`, `flagsForTasks`), "never send to yourself"
     (`notifyModel.ts` `withoutSelf`), access requests, tag proposals,
     ingestion tasks and site scope (`taskInSite`), the doc cards, the
     field interface's flag, and the hub's Documents count. Today
     these take `myEmail: string`; they take the rule instead.
  3. **A refused chat is retried by sign-in name.** In
     `sendNotifyTeams`, when Teams refuses to open the chat, each
     recipient is looked up in the directory by the address the app
     holds (`SearchUserV2`), their sign-in name is used, and the chat
     is opened once more. A person whose two identifiers are the same
     costs no lookup. Resolved names are kept for the session.
  4. **A person who still cannot be found is named** in the line the
     sender reads, in place of the raw error.
- **Out of scope:** identifying people by directory id throughout
  (option D); changing anyone's account (option C); the wording of
  every other Teams failure; the doubled "Not sent" line in the notify
  panel (see "Observed, not requested").
- **Acceptance criteria:**
  - Given a person whose mail address differs from their sign-in name,
    named as a document's owner, when they open that document, then
    the owner's commands are offered exactly as for any other owner.
  - Given the same person named as approver, reviewer or editor, or
    holding a check-out, then the app treats each as theirs.
  - Given such a person as the recipient, when anyone sends a flag
    card or a "let the next step know" message on Teams, then the chat
    opens and the card arrives.
  - Given such a person as the SENDER, then they are not offered
    themselves as a recipient.
  - Given a person whose two identifiers are the same, then nothing
    changes for them and a send makes no directory call.
  - Given a recipient the directory does not know, then the sender
    reads who could not be reached, in plain words, and "Send by
    email" is still offered.
- **Affected components:** new `app/src/identity.ts`; `runtime.ts`;
  `docs/docsScreen.ts`, `registerCells.ts`, `docFlagsModel.ts`,
  `notifyModel.ts`, `notify.ts`, `accessRequests.ts`,
  `tagProposals.ts`, `ingestionScreen.ts` / `ingestionModel.ts`,
  `siteScope.ts`, `docsCards.ts`, `fieldUi/actions.ts`,
  `screens/hub.ts`.
- **Data / schema impact:** none. One small value kept on the device.
- **Test cases:**
  - Unit: the identity rule; `withoutSelf`, `flagAudience`,
    `flagsForTasks` and `taskInSite` with a person of two addresses;
    the chat retry with a refusal, a resolved name, and a person not
    found.
  - The reported scenarios, hosted: (4) the affected owner opens a
    document he owns and uses an owner's command; (2) a flag for
    review addressed to him reaches him on Teams; (3) Mark obsolete,
    then "Send on Teams" to him, arrives.
  - A person with one address: the same three, unchanged.
- **Risk & rollback:** medium — it touches every "is this me" test in
  Documents. The rule is one function, so a fault shows everywhere at
  once and is fixed in one place. Rollback is the previous build.
- **A testing limit to plan for:** this cannot be proven on dev unless
  a dev account has a mail address different from its sign-in name.
  Either Ben gives a test user in the dev tenant a different mail
  address, or the proof is the affected person's own check in UAT.

### Cluster B — [5, and 1 with it] one holder for every launch link

- **Root cause:** a one-shot read of the launch payload, against a
  screen that mounts twice.
- **Change:**
  1. **One holder** in `links.ts` for a payload a launch delivers: it
     stays readable for 20 seconds, by every mount, then is gone. The
     Documents view link, the priorities view link and the document
     WORK link all use it, in place of three hand-written copies.
  2. **The document link is settled once it has opened.** A view is
     simply applied by whichever mount reads it; a document that a
     person has closed must not open again because the screen
     remounted inside the window. So the Documents screen tells the
     holder when the document's overlay has opened, and the payload is
     dropped then.
  3. **The stand-alone document link** (the kiosk, behind "Share
     document…") moves onto the same holder. It opens a page that
     mounts once and is believed unaffected; it is covered so that the
     fourth copy cannot become the fourth occurrence.
- **Out of scope:** a link followed while LeanBoard is already running
  in the Power Apps PHONE app (a foregrounded app cannot be re-routed —
  measured 2026-08-07; the in-app scanner and `restartApp` are the
  roads there); the health report's message, which links to the plain
  register on purpose.
- **Acceptance criteria:**
  - Given a Teams card or an email from a lifecycle step, a flag or an
    access request, when its link is followed with LeanBoard closed,
    then Documents opens with THAT document in its popped-up view,
    details open and its commands live.
  - Given LeanBoard already open in another browser tab, then the same
    (a link opens a new tab, which is a fresh start).
  - Given the document has opened and been closed, when the screen
    remounts within 20 seconds (a column change, a library switch),
    then it does not open again.
  - Given a link to a library the person cannot see, then the register
    opens with the line that says so, as today.
  - Given a Documents view link or a priorities view link, then each
    opens as it does today.
- **Affected components:** `app/src/links.ts`, `docs/docsScreen.ts`,
  `screens/hub.ts`, `priorities/` (the view's reader), `docs/docSolo.ts`.
- **Data / schema impact:** none.
- **Test cases:**
  - Unit: the holder against a clock — read twice inside the window,
    gone after it, gone once settled.
  - The reported scenario, hosted: follow the link in a "needs your
    review" message, from Teams and from email.
  - The two view links, and "Share document…", retested.
- **Risk & rollback:** medium only because two links that work today
  are moved onto the holder; each has an existing UAT case to re-run.
  Rollback is the previous build.

## Non-software actions

None. Option C for cluster A (IT aligns the person's mail address and
sign-in name) was considered and not taken: it would fix one person
and leave the next to fail silently.

## Deferred and declined

None.

## Observed, not requested

Not in scope unless Ben says so.

| # | Seen in | What |
|---|---|---|
| O1 | 2, 3 | A Teams failure is shown to the user as raw technical text. The cluster A fix replaces it for the one cause it handles; every other Teams failure still reads that way |
| O2 | 3 | The notify panel says "Not sent" twice for one failure: once above the panel and once under the buttons |
| O3 | the diagnostic | The Access diagnostic's photo ends at the roster line with "Running…" still showing. If it did not finish, that is a fault of its own |

## Answers to the review's questions

| Q | Question | Answer (Ben, 2026-11-30) |
|---|---|---|
| 1 | Is his mail address different from his sign-in name? | Yes |
| 2 | Does the Notification probe's Teams test fail to his mail address and work to his sign-in name? | Could not be run |
| 3 | Is he in the Owners & approvers group? | Yes, definitely |
| 4 | Which document, and what did he try? | Documents he owns; no more detail |
| 5 | Merge issue 1 into issue 5? | Yes |

## As built (2026-11-30, on dev, unreleased)

Ben approved the plan and asked for the three observed items too
("Approved, address the out of scope").

### Cluster B — the launch holder

- `links.ts` `launchHolder(graceMs)`: `put`, `read` (by every mount,
  for 20 seconds), `has`, `settle`. The Documents view link, the
  priorities view link, the document WORK link and the kiosk document
  link all use it; the three hand-written copies are gone.
- `docsScreen.ts` `openWorkDoc` calls `settlePendingWorkDoc()` once
  the document's overlay has opened, so a remount inside the window
  does not open it again.
- A launch that delivers one kind of document link empties the other
  slot (a work link and a kiosk link cannot both be pending).
- Tests: `links.test.ts` (the holder against a clock; a work link read
  twice, then settled). UAT-DOC-133.

### Cluster A — one rule for "is this me"

- `app/src/identity.ts`: `setIdentity`, `addMyAddresses`, `isMe`,
  `isSelf(address, me)`, `asMine(address)`, `learnMyAddresses`,
  `identityReady`. The signed-in person's addresses are their sign-in
  name (set by `runtime.ts` as the host answers, with whatever the
  device remembered), their roster row's address and their directory
  profile's mail address and sign-in name (`identityLearn.ts`:
  `MyProfile_V2`, asked once from `main.ts` after boot, bounded at four
  seconds, kept in `localStorage` under `ltk-me|<object id>`).
- **Where it is applied — a deviation in HOW from the brief, not in
  what.** The brief said every comparison would take the rule in place
  of `myEmail`. Built instead at the two places addresses ENTER:
  1. `docs/rows.ts` — a person column's `<col>#email` values and
     `checkoutEmail` pass through `asMine`, so the signed-in person's
     mail address reads as their sign-in name in every document row.
     Every existing comparison in `docsScreen.ts` (owner, approver,
     reviewer, editor, grants, "checked out by me", the queues) then
     holds unchanged. One line, not sixty.
  2. Where an address was STORED by the app and is compared later, the
     comparison is `isSelf`: `notifyModel.ts` (`withoutSelf` and every
     plan), `docFlagsModel.ts` (`flagOwners`, `flagAudience`,
     `flagsForTasks`), `ingestionModel.ts` (`canSeeTask`),
     `siteScope.ts` (`taskInSite`), `accessRequests.ts`,
     `tagProposals.ts`, `docsScreen.ts` (who presides over an access
     request), `uat/store.ts`, `uat/uatTab.ts`, `uat/settingsTab.ts`.
- `docsScreen.ts` waits for `identityReady()` beside its configuration
  read, so the first rows are read knowing who the viewer is. On a
  device that remembers the addresses that wait is nothing.
- **Teams:** `notify.ts` `sendNotifyTeams` opens the chat with the
  addresses it holds; on a refusal it asks the directory for each
  person's sign-in name (`store/people.ts` `signInNameOf`,
  `SearchUserV2`), and opens it once more by those. No lookup is made
  when the first attempt lands. Names are kept for the session.
- Tests: `identity.test.ts`, `identityRules.test.ts` (a row read by
  mail address comparing as the sign-in name; never their own
  recipient; their flags and tasks; nothing changed for a person of
  one address). UAT-DOC-132.

### Observed items, built at Ben's word

- **O1** — `notifyModel.ts` `teamsFailureWords` / `chatFailureWords`:
  a Teams refusal reads in words ("Teams could not find <name>. Send
  by email instead."; busy; not allowed; "Teams did not accept it
  (<its own message, shortened>)"), never the raw reply.
- **O2** — `lifecycleCmds.ts`: a failed send is told once, in the
  panel's line beside the buttons; the dialog's top line only points
  to it.
- **O3** — `accessProbe.ts`: each read step has fifteen seconds
  (`inTime.ts`), is reported by name if it does not answer, and the
  run goes on to "Done."; a new line says which addresses the app
  knows the person by. UAT-SET-029. Whether the photographed run had
  hung or was still running is not known; either way it now ends.

### O4 — found while building; BUILT 2026-11-30 at Ben's word ("Build the SharePoint login fix")

- `app/src/logins.ts` (pure): what is known of a person's sign-in
  name (`noteLogin`, `loginFor`), the addresses a text's claims name
  (`claimAddresses`), and a text rewritten by sign-in name
  (`rewriteClaims`).
- `docs/sp.ts` `signInClaims` — THE one rule for writing people into
  SharePoint — is applied in the three calls every such write passes
  through: `validateUpdateListItem` (every person field: owner,
  approvers, reviewers, the editors of a revision), `addSiteGroupUser`
  and `removeSiteGroupUser` (the editors group's seats). The builders
  in `model.ts`, `lifecycleCmds.ts`, `roleReassign.ts` and
  `accessRequests.ts` go on writing claims by address; they need not
  know.
- A lookup is made once per address per session. The signed-in person
  costs none; a person picked from a directory search costs none
  (`store/people.ts` `searchEntra` keeps each hit's sign-in name). A
  lookup that fails or takes more than six seconds leaves the address
  as it was.
- Tests: `logins.test.ts`. UAT-DOC-132 step 7. NOT seen running.

What was found:

- **Naming such a person on a document from the app.** The app
  writes people into SharePoint by a login built from the address it
  holds (`i:0#.f|membership|<address>`, in `model.ts`,
  `lifecycleCmds.ts`, `roleReassign.ts`, `accessRequests.ts`,
  `sp.ts`). SharePoint's login for a person is their SIGN-IN name. For
  a person whose mail address differs, that login names nobody, so
  assigning them as owner, approver or editor from the app, or
  seating them in the editors group, is likely to fail or to be
  refused — the same cause as this cluster, on the write side. The
  affected owner was presumably named in SharePoint itself. Not
  reported by anyone.

### What has NOT been seen running

Everything hosted. In particular: that the directory profile returns
the mail address for the affected person; that Teams accepts the chat
by sign-in name on the retry; and that the second mount of Documents
now opens the linked document. None of the three can be reproduced on
dev without (for cluster A) an account whose mail address differs from
its sign-in name.

### Test walk (Ben, on dev `v0.101.0-23-g5de5d4e`)

| # | Test | Result |
|---|---|---|
| 1 | Cluster B: the link in a message opens its document, LeanBoard closed | Pass (2026-11-30) |
| 2 | The document does not reopen on a remount; the Documents view link, the priorities view link and "Share document…" still open as before | Pass (2026-11-30) |
| 3 | The access diagnostic: the "known by" line, and the run ending with "Done." | **To UAT** (UAT-SET-029), at Ben's word |
| — | Cluster A (UAT-DOC-132): not testable on dev without an account whose mail address differs from its sign-in name | **To UAT**, with the affected person |
| — | A Teams refusal in plain words, told once (UAT-DOC-133 step 7): needs a real refusal | **To UAT** |

So at the release: cluster B (issues 5 and 1) is built AND tested by
Ben; cluster A (issues 2, 3, 4) and the three observed items are built
and NOT seen running. Phase 4 must not call 2, 3 or 4 Resolved on the
build alone.

## Close-out (Phase 4, 2026-11-30)

Released in **v0.102.0** on 2026-11-30, at Ben's word ("cut the
release and provide an issues CSV"). The resolution file is
`issue-resolutions-2026-11-29.csv`: five rows, one per issue id, read
clean by the app's own import reader.

| # | Final status | Release | Tested (Y/N, how) | Deviation from plan |
|---|---|---|---|---|
| 1 | Duplicate (of 5) | v0.102.0 | Y — with 5 | none |
| 2 | **Partially resolved** | v0.102.0 | **N** — built, unit-tested, not seen running | Built where addresses enter, not at each comparison (see "As built") |
| 3 | **Partially resolved** | v0.102.0 | **N** — as 2 | as 2 |
| 4 | **Partially resolved** | v0.102.0 | **N** — as 2 | as 2 |
| 5 | Resolved | v0.102.0 | Y — Ben on dev, tests 1 and 2 of the walk | none |

**Exceptions, for Ben.**

| Issues | Why not Resolved | What closes them |
|---|---|---|
| 2, 3, 4 | The rule is that an issue is never marked Resolved without evidence it was built AND tested. These are built; nobody has seen them work. They cannot be reproduced on dev without an account whose mail address differs from its sign-in name. Following the last round's precedent for "to UAT, not seen running", each is **Partially resolved**, which keeps it in the open queue, and its message to the reporter says a check is still to come | UAT-DOC-132 in production, with the affected person: he opens a document he owns; a flag card and a "Send on Teams" message reach him. Then re-import the three rows as Resolved |

Also owed in UAT from this round, with no issue of their own: a
Teams refusal in plain words (UAT-DOC-133 step 7), the access
diagnostic finishing (UAT-SET-029), and the SharePoint login fix
(UAT-DOC-132 step 7).
