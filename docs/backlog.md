# LeanBoard backlog

The decisions of record for everything not yet built. Each item carries
its decision date and enough context to pick it up cold. The phase plans
(`leanboard-phase5-plan.md`, `leanboard-standard-documents-plan.md`)
stay the design detail; this is the queue.


## Released in v0.123.1: three faults (Ben, 2027-01-02: "Yes, fix those three faults")

App-only, no schema. Production's steps are in `docs/release-record.md`.

| Fault | What it does now | Test |
|---|---|---|
| Ingestion published a file as Approved where its status was not one the app knew | The file is not ready: its warning sign names the status, and Run waits until another is chosen or it is cleared. Found by the term's id, then by a name only one status has (`landingStatus`) | UAT-DOC-183 |
| Done and ✕ in Edit meeting went to Settings from a board too | Both go back to the board, with the meeting that was open. The address carries it (`editMeetingHash`, `afterEditMeeting`) | UAT-RIT-060 step 3 |
| The window closed on rich text too long to save, and nothing asked | The browser asks, in its own words, while the line under the field stands (`buildRichTextEditor`). A phone never asks: its browser does not offer it | UAT-RIT-126 step 6 |

All 3,749 tests, the type checks and the gates pass. On dev since 2027-01-02,
build v0.123.0-2-g79d81d2d. Walked there by Claude: RIT-060 step 3, the board's
own two ways out and Settings' (29 December still open after both); DOC-183
steps 1 to 4, with a throwaway status added and deleted again, but no run was
made. The term manager let that status be deleted while a file carried it: its
count comes from search, which lags. RIT-126 step 6 passed by Ben, 2027-01-02, on a computer; the built-in
browser shows no such question (the app's frame is not sandboxed, so nothing
there forbids it). Left on dev: an owner on one file of
"Legacy SOPs Packaging". Noticed, not built: the warning sign's words need two
presses by finger, the first shows and hides them (read in the code).

Ben is defining the larger pieces himself meanwhile: standard tasks first was
my suggestion, then the SOP sign-off.

## Released in v0.123.0 (2027-01-02)

**Work that could still be lost, and the list of boards without the
layouts.** App-only, no schema; the release record has it all. What it LEFT:
production's load figure on Home, before and after the install (UAT-SET-046).
NEXT, offered and not answered: the standard tasks design.

## Released in v0.122.0 (2027-01-02)

**A site's own clock, and which meeting a board opens on.** App-only, no
schema; the release record has it all. What it LEFT: production's time zone
boxes are looked at BEFORE the install; three things are held by automated
tests only (the record names them). Going
straight to v0.123.0 needs the same look at the time zone boxes first.

## Released in v0.121.0 (2027-01-01)

**The reliability round and the issue round of 2026-12-30.** App-only, no
schema; the release record has it all. What it LEFT: **to test in
production by Ben:** UAT-ACT-040, UAT-SET-058, UAT-DOC-180, UAT-ACT-038;
when he can, an old Advanced winning conditions card that follows a roster
(its marks as they were), RIT-119, SET-056 step 3, SET-059. **Still
open:** presses without effect, seen on dev in a hidden pane only; a menu
line whose code cannot be fetched does nothing when pressed (about 115
places). NEXT: "a site's own clock", to be walked before it is built.

## Released in v0.120.0 (2026-12-31)

**One Power BI sign-in for a board, and two faults.** App-only, no schema.
What it LEFT: **to test in production by Ben**, a real sign-in in the panel
(UAT-RIT-112); its record is in "one Power BI sign-in for a board" below.

## Released in v0.123.0: work that could still be lost (Ben, 2027-01-02: "Yes, start on the four lost-work gaps")

Merged into `main` and put on dev 2027-01-02 (Ben: "Yes, merge both branches and push to dev").
Checked in the code first: two of the four, offered to him from the lists
below, were already closed.

| Gap | Found | Done |
|---|---|---|
| A save that waits says nothing | Closed already, in v0.121.0 | Nothing |
| A refused delete says nothing | Closed already: each of the four goes through `removeRow` (v0.119.0) and is told (v0.121.0) | Nothing |
| Archive in the card setup drops edits | True. Save, Cancel, Escape and Duplicate all asked | It asks as Duplicate does, and archives only once the save has landed |
| Long rich text is lost on leaving | True, and WIDER: a Canvas box handed its words over on a timer, so words of ANY length went where the card closed first (the browser's Back, Escape in the setup) | Words are handed over as the card goes; too long, every way out asks |

Mended on the way: Escape over a question in the card setup opened a second
one; a settings change redrew the card over words too long to keep; Back after
moving from card to card by the tabs was taken for no move, so no guard was
asked. Not covered: the window closed on words too long to keep. Test case:
UAT-RIT-126.

3,726 tests, both type checks and the seven gates pass (2027-01-02). Seen in a
real browser on the test pages: words kept when the card was taken away with
the cursor in the box; the question, Cancel, and "Leave without them"; Archive
after a new title, which came through on the archived card; Escape closing one
question. Walked on dev 2027-01-02, build v0.122.0-6-gb919f8c0, all five steps of
UAT-RIT-126 on Test Ritual Junior: the browser's own Back kept the words in a
text and in a rich text field; 3,110 characters too many was said under the
field and asked about at another card's tab, at the browser's Back and at "Back
to board"; Cancel kept the words, "Leave without them" put back the saved ones;
an archived Pareto kept its new title and came back with it. Only RICH text has
a limit: a plain text field kept 23,800 characters. A phone locked with
the cursor still in the box: PASSED by Ben, 2027-01-02.
Left on dev by the walk: a "Rich notes" field on Junior's Canvas, and its
Pareto titled "Pareto kept".

## Released in v0.123.0: the list of boards without the layouts (Ben, 2027-01-02: "Can we address the listing boards loads every board's full layout?")

R5 of the data review. Merged into `main` with `lost-work` and put on dev
2027-01-02. `listBoards` names its columns; `boardLayouts` reads the layouts asked
for. By caller:

| Where | Read before | Reads now |
|---|---|---|
| Home | every layout | none in the list; then those of the boards its actions sit on |
| Settings → Rituals, a site's roster, the rituals list, moving a process | every layout | none |
| Improvement, Priorities, an initiative's status | every layout | the initiatives' boards |
| An action dialog's links | every layout, and a second whole list for one name | every layout once a minute; the one board by itself |
| Edit board, a pillar's topics, where a driver is used, an escalated confidential action | every layout | the same: they look across every board |

R7 was done on 2026-12-29 (the hub asks for open actions and a week of closed
ones): the lists that still call it undecided are out of date. Not measured on
dev or in production yet; Home's load readout has a line "Names of cards".

3,734 tests, both type checks and the seven gates pass (2027-01-02). Home on the
test page with 102 boards, 100 of them given a made-up 15 KB layout: the boards
came to 58 KB and the three layouts to 46, where the old read was 1,581; the
cards were named, one of them on an initiative's board. The layouts follow the
person's actions, one more turn of a request, beside Home's other reads. Read on
dev 2027-01-02, 15 boards: Home opened in 0.2 and 0.4 s before, 0.4 to 0.6 s
after (four readings). Every read took the same time in most of them, so this
is the connection, not the size: dev is too small to show a gain, and NONE is
claimed. "Names of cards" read 2 layouts in 0.0 to 0.1 s. Seen right there: the
Rituals list, Improvement, Priorities, the cards' names on the Actions tab, an
action's "Linked to". NEXT: production's own readout (UAT-SET-046) before and
after the release that carries it.

## Released in v0.121.0: reliability (Ben, 2026-12-31: "Yes, cut the release, then start on reliability")

The second group of the independent review (15 faults: D4, D6, D7, S12 to
S15, S17, S18, M7, M10, C5, C6, C8, C11; C9 is built), the line for a save
that is waiting, the silent deletes, and the two typed-in links that skip a
check. All described in the review's record below. Five need Ben; the rest
have one fix, or a rule already on record.

| # | Decision for Ben | State |
|---|---|---|
| 1 | M10, endorsement: may an initiative's owner and sponsor see a confidential action that waits for their endorsement? Today they do not, so it can wait where only a super admin sees it. Proposed: yes, from when it waits | DECIDED (Ben, 2026-12-31, "Option 2", over my recommendation): they see it from the day it is raised. To settle while building: actions already raised, and an owner or sponsor changed later |
| 2 | C6: a card changed from Carry to Shared: its content comes along? | DECIDED (Ben, 2026-12-31: "Bring the content along automatically"): the latest meeting's content becomes the shared content on Save, and back to Carry the next meeting starts from the shared content; the standard content is replaced; a line under the setting says so before Save. Clear cards as they are |
| 3 | D6: granting edit access checks in a minor version of an approved document, which then reads "not published" | DECIDED (Ben, 2026-12-31: "Recognise that only the access changed, no warning"): no warning, no "Publish now", and the document may move to a new template; the version readers see changes only when one is approved |
| 4 | S18: a Linked card's title, subtitle, prompts and Read only do nothing: made to work, or taken off its settings | DECIDED (Ben, 2026-12-31: "Make title and subtitle work, remove the other two"): a typed title and subtitle show on the tile and the opened card, the source meeting still named beside it, empty = the source's name; Prompts and Read only go (a Linked card is always read-only, so that box never put anything at risk) |
| 5 | S17: Site cadence > Time zone does nothing: take it away, or build it | DECIDED (Ben, 2027-01-01: "Option 2 - make it work", over my recommendation): "today", the lock and starting a meeting follow the SITE's clock. He was told it is a piece of its own with its own testing, not part of this round: see "Open: a site's own clock" |

**BUILT and walked on dev 2027-01-01, RELEASED in v0.121.0; ONE test round for
Ben: test 1 (UAT-ACT-039) PASSED 2027-01-01; test 2 (UAT-DOC-181) PASSED 2027-01-01; test 3 (UAT-SET-058) NOT TESTED on dev, his word: test it in production; test 4 (UAT-RIT-117) PASSED, run on dev by me at his request 2027-01-01, all four steps; test 5 (UAT-DOC-180) NOT TESTED on dev, his word: test it in production; test 6 (UAT-ACT-038) NOT TESTED on dev, his word: test it in production. The round is closed.** All but S17 (the time zone, its own piece below).

| Fault | What it does now | Test |
|---|---|---|
| M10 | An initiative that asks for endorsement shows its confidential actions to its owner and sponsor from the day they are raised: those named on it, else the site's for that role. Asked at the READ (`waitsForViewer`), so it holds for old actions and a new owner, and one replaced stops seeing them. The board above's owner is found by the Escalation viewer's Source, and a save from Home keeps them. Switching endorsement off closes what waits, seen or not | UAT-ACT-038 |
| C6 | `store/policyMoved.ts`. One meeting's own layout is no longer asked "Each new meeting" | UAT-RIT-117 |
| C8, C5 | Ids (`namedIds.ts`), a drag handle on both lists (and on a trend card's options), a list typed over to make room is understood (`retypedRows`), "It's now…" for marks left by an earlier rewording. A state taken off the list still shows, in grey | UAT-RIT-114, 115 |
| C11 | The links form is kept through a repaint | UAT-RIT-116 |
| S18 | Done. A tile shows no subtitle for ANY card, so a Linked card's shows when it is opened | UAT-RIT-118 |
| M7 | `addDays` in `shared/schema/id.ts`: the same mistake was in seven files, not two. Dates taken as London's day fixed too | tests |
| D4 | The status is read by its term's id, so the read on dev is not needed. Unread = no tag written | UAT-DOC-181 |
| D6 | `onlyAccessSince`, from the document's history. Its source file is still not offered for download; the words no longer call it a revision | UAT-DOC-180 |
| D7 | `refused` (`bracket.ts`) in both | tests |
| S12 | A key met again in one check gets its criterion's in front. Checks already submitted keep the scores they have | UAT-SET-058 |
| S13 | "Restore hierarchy"; a clone writes its root last, so it can be tried again; "Try the rest again" where rituals, initiatives or drivers did not move | UAT-SET-056 |
| S14 | The latest result of each tester | UAT-SET-059 |
| S15 | The question counts cards, initiatives and priorities | UAT-SET-057 |
| A waiting save | A line after ten seconds, until it lands or fails | UAT-ACT-039 |
| Silent deletes | All through `removeRow` | tests |
| Typed-in links | `screens/mayDesign.ts` for both; the living card asks the confidential question too | UAT-RIT-119 |

WALKED on dev by me, 2027-01-01 (Test Ritual - Parent (copy), Refinery,
Mining's drivers), as a super admin: UAT-RIT-114 steps 1, 2 (steps 3 to 5
on the harness), 115 step 1 (2 and 3 on the harness), 116 (harness only),
117 steps 1 to 3 without starting a next meeting, 118 steps 1 to 2 (the
untitled one not seen), SET-056 steps 1 and 2, SET-057 step 1. The walk
found and fixed: the line under "Each new meeting" did not show until the
pane was drawn again; an open meeting kept its own copy while the card was
Shared, and gave it back, out of date, on the way to Carry; four cards took
their title bar for one line (the safety cross's key lay over its last row
under a subtitle); a Linked card said "Not filled in this meeting"; a chosen
site's name vanished under the mouse; two archived hierarchies. NOT seen on
dev, for want of a second person or a broken connection: ACT-038, ACT-039,
DOC-180, DOC-181, RIT-119, SET-058, SET-059, SET-056 step 3.

On dev every change to a process hierarchy ends "push owed, 1 step failed".
The step is another site's: renaming the tag "Mine" to "Mining" is refused,
and the set has a "Mining" already (taken to be why; not tried otherwise). The line blames term-store rights; it could say the name is taken.

SEEN during test 4, not looked into (2027-01-01): the page stopped answering
three times after the board's two placeholder Power BI cards had loaded, in
a browser pane that was hidden, and answered again after a reload; not known
whether it is the pane or the app. Ben, the same day: he has had some freezing
that a reload fixes, "not related to the PowerBI necessarily".
CAUSE NOT FOUND. Looked at the same day: seen a fourth time (the board's menu
button did nothing), and not on the next two tries the same way. While it was
stuck no page process was busy (3% at most), so it is not a loop; the Power
Apps page around the app drew and ran its timers; a press on the page's own
"i" and then Home worked without a reload. Read and ruled out: `press.ts` (a
missed release is cleared by the next press). Not known whether the presses
did not arrive or the picture was not drawn. NEXT: what Ben sees when it
happens, where, in which browser, and whether it is in production too. In "Details & schedule" an ad-hoc, locked
meeting's "Locked" runs under its menu button at a 1211-wide window.
Ben, 2027-01-01: "it tended to be a blank screen, possibly some times a
spinner that never finishes". Two causes that fit were then made to
happen: [issue-review-2026-12-30.md](issue-review-2026-12-30.md), item F.

NOTICED, not built: a status code reworded on the safety cross, and an
Embed card's commentary heading, let go of what was recorded the same way
(read in the code by a reviewer, not run). A state with no colour of its
own takes one by place, so a new first state is green.

## Open: a site's own clock (Ben, 2027-01-01: "Option 2 - make it work")

AFTER the reliability round; to be walked with Ben before it is built.
BUILT 2027-01-01 (UAT-RIT-123, 124, UAT-SET-061). What the code said before (read 2027-01-01):

- A meeting's time is stored as the ritual's own local time with a "Z",
  so 07:00 reads 07:00 to everyone. Only comparing it with NOW uses the
  viewer's own clock: `meetingTime.ts` (links' latest meeting, the lock in
  `relock.ts`, `actions/nextMeeting.ts`), `generateInstances` and the kept
  rows in `shared/schema/recurrence.ts`, `board.ts` (today, start, the days
  ahead), `cardEditor.ts`, `MeetingScheduler/editor.ts`, and Home
  (`LeanHub/editor.ts`, `types.ts`), which shows several sites at once.
- `ben_timezone` is on the site's settings row and is read by nothing but
  its own box; it may hold text that is not a zone.
- `todayIso()` (`shared/schema/id.ts`) serves about 70 other places:
  actions overdue, messages, health checks, metrics. Those are the
  person's day, not a meeting's.

THE WALK (begun 2027-01-01, one decision a message):

| # | Decision for Ben | State |
|---|---|---|
| 1 | What follows the site's clock: meetings only, a ritual's whole board, or due dates everywhere. Proposed: meetings only | DECIDED (Ben, 2027-01-01: "1"): meetings only. Due dates, messages, health checks and metrics stay by the person's own day |
| 2 | How another site's meeting time shows to someone in another zone: the site's time and the person's own beside it, the site's time named, converted, or as now. Proposed: the first, only where the two clocks differ | DECIDED (Ben, 2027-01-01: "1"): "07:00 Bell Bay · 06:00 yours" on My day and the board's heading, only where the clocks differ at that meeting; a calendar block shows "07:00 Bell Bay" with the person's own in its tip; the schedule list as now |
| 3 | Home, which shows several sites at once: whose "today", and where a far meeting sits on the calendar and in My day's order. Proposed: by the person's own clock, in every view; `projectInstances` then reads a day either side of the days drawn | DECIDED (Ben, 2027-01-01: "1"): the person's own clock, everywhere on Home. THE WALK IS CLOSED; BUILT 2027-01-01, `shared/schema/siteClock.ts`; on dev, the test round below |

ON DEV since 2027-01-01 (`efb73bb5`), walked there by Claude before Ben's
tests, with the site Mining set to Auckland, then Kiritimati, then put back
to none: the zone chosen, saved and emptied; My day with both times, sorted
by the person's own, other sites unmoved; the week; a board's heading; the
schedule's "Today" on the site's Saturday while it was Friday here. FOUND on
that walk and mended: a meeting moved to 04:00 fell outside the calendar's
visible hours and left the week without a word; the hours now stretch to one
the clock has moved (`hoursShown`), and to no other, so a meeting on the
person's own clock outside their hours is still not drawn, as before.
NOT looked at on dev by Claude: a card's heading (Ben's test 2 covers it),
starting late, the ad-hoc date, the lock. Left on dev: an agenda item "Site
clock check" in Test Ritual - Parent, 1 January.
Also seen: a press lost in the hidden pane came right after a screen drew,
and none was lost once a picture had been taken first. Likely the tool, which
draws no frame until asked; not proved.

| Test | Case | State |
|---|---|---|
| 1 | UAT-SET-061, the zone chosen from a list | PASSED (Ben, 2027-01-01) |
| 2 | UAT-RIT-123, Home, the board, a card, a linked card | PASSED (Ben, 2027-01-01). Step 5 by Claude on dev (Ben had no linked card): a linked card's title read "Fri 1 Jan, 07:30", the source meeting's own time, in the card settings' preview. Step 6 done by Claude too: the zone still stood at Auckland after Ben's pass, and when set to Brisbane it saved, My day showed one time, and it held over a reload |
| 3 | UAT-RIT-124, past, to come, late and next by the site's clock | PASSED (Ben, 2027-01-02: "pass next"). But dev showed afterwards no meeting started on 1 January and Mining still on Brisbane, so steps 2 and 4 had not reached it; why is not known. Claude then ran the steps on dev, 2027-01-02 about 06:40 here: Brisbane, today's 07:00 "Planned"; Auckland (09:39), "Not started", Start recorded it at 07:00 on 2 January; Los Angeles (Friday 12:40), Friday is "Today" and "Not started", the ad-hoc date offered is 01/01/2027, the recorded one still 07:00; the box emptied and saved, one time in the heading, 2 January recorded at 07:00. THE ROUND IS CLOSED. The 24-hour lock by the site's clock: automated tests only. Mining is back to no zone. Seen first by Claude with Los Angeles (03:38 Friday there, 21:38 here): "Next meeting" gives 1 January |

FOUND on that run, older than this build (`latestInstanceIso`, `links.ts`)
and not mended: a board opened from Rituals or by its link opens the latest
meeting whose time HAS COME, so a 07:00 meeting started at 06:42 is passed
over until 07:00 and the meeting before it opens. Seen on dev 2027-01-02. The
rule cannot be "the newest record": one made for a day ahead would then open.
TO BE FIXED BEFORE THE RELEASE (Ben, 2027-01-02: "No, fix the early start").
His idea: on the day of a meeting open that day's; for weekly and longer, the
CLOSEST meeting, the next one once it is nearer. Refinement put to him: on the
day, that day's, started or not; a shift ritual, the shift it is, or the next
one once started; any other day, the closest meeting THAT HAS BEEN STARTED.
Decision 1, put to him 2027-01-02: may the closest be one nobody has started?
DECIDED (Ben, 2027-01-02: "Only started meetings, go ahead and build it").
Taken as given: an action's link never asks to start a meeting.
BUILT 2027-01-02 (`store/openingMeeting.ts`, UAT-RIT-125). Two things settled
while building: between a shift's meeting and one started ahead for the next,
the nearer opens; a daily meeting nobody started is offered for its twelve
hours (`lateFor`), then the closest one held opens. FOUND and mended with it:
a meeting older than the schedule's days (14 unless set) had no row, so its
board opened on nothing; a quarterly board was empty from two weeks after its
meeting.
WALKED ON DEV by Claude, 2027-01-02, 06:52 to 07:03, and one fault found there
and mended: with tomorrow's meeting started ahead, today's that nobody had
started was not offered, because the schedule took the one ahead for today's,
moved (`generateInstances`); in the schedule itself, where no days ahead are
shown, today's lost its Start the same way.

| UAT-RIT-125 | Seen on dev by Claude, 2027-01-02 |
|---|---|
| A daily meeting started before its time | 06:52: today's 07:00 opens, live (Test Ritual Junior) |
| Today's, not started | "Start this meeting?" for today's (Junior, Mining on Honolulu's clock for the look), after the mend; "Not now" pressed |
| Weekly, between two, the next not started | the last held opens, nothing asked (Test Meeting) |
| The next started ahead and nearer | the board moves on to it (Test Meeting New Baord, 4 January started; left on dev) |
| By shift, the morning after a night shift | 06:57 on Saturday: Friday's 19:00 opens (Bottling line standup) |
| A linked card's "Open" | the source board opens, nothing asked; no unstarted meeting was due there, so the "never asks" half is tests only |
| A last meeting older than the schedule's days | NOT seen: no ritual on dev has one. Tests cover the choice, not the board's opening of it |
| An action's own link | NOT seen; tests only |

Ben's test: put to him 2027-01-02, for after 13:00. SEEN ON DEV by Claude at
about 14:25 that day: the weekly Test Meeting opens on Monday 4 January,
which somebody had started since the morning (Claude had not), and no longer
on Thursday 31 December, as the rule says from 12:58 on. Ben has not said he
ran it. Bottling line standup opens on Friday's 19:00 on a Saturday, asking
nothing: it does not meet at weekends.
PASSED (Ben, 2027-01-02: "Pass"): an action's own link, put to him with "Fix it" of Bottling
line standup (the link is only in a sent message, so Claude cannot open one).
That shows the link lands on the right meeting; that it never asks to start
one needs a ritual whose meeting of the day nobody has started, and every one
Claude could open had been started by then: tests only, NOT seen.
Left on dev by a press of Claude's on the wrong row: Test Ritual Junior's
meeting of Saturday 9 January is started.

What changes with decision 1 as proposed, all by the ritual's own site:
today's meeting and the days ahead (`board.ts`), past or still to start and
how long one not started is kept (`generateInstances`), the 24-hour lock
(`relock.ts`), the meeting a link opens (`links.ts`), "Next meeting" as a
due date (`nextMeeting.ts`), the scheduler's "today", and the time WRITTEN
on a weekly meeting started late (`startAt`, which stamps the viewer's own
hour today). Cards already take the meeting's own date (`instanceDay`).
FOUND while reading for decision 2, a fault today and to be mended in this
build: `whenLabel` (`linkTitle.ts`) parses the stored time as London's, so a
linked card names a 07:30 source meeting as 5:30 pm in Brisbane (read in the
code, not seen in the app).
Taken as given, to be said and not asked: a ritual's site is its first one,
not those it is also shown in; no site, no zone, or text that is no zone =
the viewer's clock, as now; the box becomes a choice from the list, with
the time there now beside it, since a zone typed while the setting did
nothing will begin to count.

## Released in v0.119.0 (2026-12-31)

**Moving documents to a new template, help on the whole app, 59 faults
fixed.** SOLUTION-CARRYING; what it carried is in `release-record.md`, the
decisions and the walks in the two records below and in "help callouts".
What it LEFT:

- **Owed by Ben in production:** the managed solution, the app, "Lock every
  older build", and v0.117.0's and v0.118.0's steps if not done.
- **To test in production:** text pasted from Word (UAT-RIT-100), two people
  ticking at one moment (UAT-ACT-035), help on a phone, UAT-DOC-173.
- **IT's approval of the AI models** before a real document is converted.
- **Not built:** the 16 faults of the second group, the "Noticed" lists, and
  a line for a save that is waiting (all in the record below).

## Record, released in v0.119.0: independent review and a walk on dev (2026-12-31)

Ben asked whether the faults found while writing the help called for an
independent review, said yes to four reviewers, and gave leave to use the
dev app freely ("no data needs to be protected"). Dev opens in the built-in
browser already signed in as Ben, so hosted behaviour CAN be checked there
(native dropdowns: focus and type the first letter). Build: v0.118.0-45.
The FIRST group (35) is BUILT and merged 2026-12-31; the second is not. "Dev" = seen on dev; "code" = read and agreed;
"run" = the reviewer ran the real source; "claim" = the reviewer's reading
only. All four reviewers have reported: 51 faults and some smaller points.

| # | Fault | Proof |
|---|---|---|
| H1 | Help is greyed out on every meeting board: `help.ts` `shown()` measures `.app-screen-root`, which is `display: contents` and so 0 by 0. The composer passes the same kind of root | dev |
| H2 | A meeting's link, and Settings > Rituals > Open, open the PREVIOUS meeting until about 10 h (AEST) to 13 h (NZDT) after the meeting's time: local time stored with a Z, compared with the real now (`links.ts` `latestInstanceIso`; since 2026-07-23) | dev, run |
| H3 | The day-after lock falls 32 to 37 h after the meeting, same cause (`relock.ts`, `board.ts`) | run, code |
| H4 | A Shared card's live tile is BLANK on the board in every meeting started after the card was added: `board.ts` `liveRenderer` takes the meeting's own row, kept empty for its picture, before the living one (since 2026-07-25). The content is safe | dev |
| H5 | A meeting moved past the days shown ahead has no row, and its old day offers Start again: a second record | dev, run |
| D1 | Approve, Mark reviewed and the other document steps act on the stage the list showed when it was drawn: an unapproved draft can be published as approved | run, code |
| D2 | Cancel revision restores the highest N.0 without asking whether it was approved, and publishes it | run, code |
| D3 | If the content approval setting cannot be read, the publish is skipped and the step says it is done; ingestion then bins the sources | run, code |
| D4 | A tag proposal may be written on an approved document (the status label may read as a number) | run; needs one read on dev |
| D5 | A step that times out says "Nothing was changed" when it may have landed | run |
| D6 | Granting or ending edit access leaves an approved document "not published" | claim |
| D7 | Two roads leave a document checked out after a refusal, one without saying | claim |
| D8 | Edit properties writes back every field as it was when the form opened | claim |
| D9 | Cancel revision closes over its own "not published" warning | run, code |
| S1 | Template wizard: the board designer and the stage pane undo each other's saves | run, code |
| S2 | Add site with an archived site's name (or other capitals) empties that site's departments | run, code |
| S3 | Renaming a site to an archived site's name jams Organisation | run |
| S4 | Finance pack import: "2,000" is stored as 2, "(500)" as 500, "n/a" as 0; percent drivers are 100 times out | run, code |
| S5 | A meeting's last check-in, and the default time's label, cannot be removed | run, code |
| S6 | Card studio can lose the last edit made just before Save or Escape | claim |
| S7 | A health check says "Submitted" over a refused save | claim |
| S8 | Many settings that save on the click say nothing when refused; Revoke access is the worst. Improvement settings hold 8,000 characters | claim; code for Revoke |
| S9 | Linking a value driver from a card on one adjusted meeting copies readings, then fails unsaid | claim |
| S10 | A value driver's unsaved edits go without a question | claim |
| S11 | Template wizard: only its X asks before leaving | claim |
| S12 | Two health check questions with the same words in different criteria share one answer | run |
| S13 | Archive hierarchy (Process) is a dead end; a clone that stops half way cannot be repeated | run in part |
| S14 | A UAT case that failed and later passed still counts as failed | run, code |
| S15 | Removing a value driver does not say what is linked to it | claim |
| S16 | Two people on one value driver overwrite each other | claim |
| S17 | Site cadence > Time zone does nothing | claim |
| S18 | A Linked card ignores its title, subtitle, prompts and Read only | claim |
| M3 | Shift rituals starting before 06:00: day and night records swap | run |
| M5 | Correcting an old locked meeting replaces its pictures with today's | run, code |
| M6 | Two people ticking a shared action about a second apart: one tick is lost | run, code |
| M7 | The Sunday the clocks go forward is missing from schedules | run |
| M8 | Add action, and four other roads, lose a refused action without a word | code |
| M9 | A person's own recent comment is deleted by their other window | run |
| M10 | Escalated confidential actions are hidden from the board owner they were escalated to; endorsement likewise | run in part |
| C1 | Fishbone: words, votes and status changed in an open cause are lost when the live update lands, and the card says saved: `keepFresh.ts` `HELD_OPEN` does not know `.fb-overlay` | run, code |
| C2 | Capture card: after its Rows setting changes, the next edit deletes every row that no longer has a place | run, code |
| C3 | Rich text is cut at 20,000 characters BEFORE Word's markup is taken out, so pasted text loses its end, unsaid | run, code |
| C4 | Saving a Capture row erases the values of reworded choices and removed columns (Canvas mini tables and the rollup too) | run, code |
| C5 | Status tile keeps the state's position: adding or reordering states changes what was recorded | run |
| C6 | Carry to Shared hides the content, and back to Carry starts blank | run |
| C7 | One refused read opens a CLOSED meeting's card for editing (`getInstance` does not check) | run |
| C8 | Winning conditions keys marks by the condition's words: rewording hides them all | run |
| C9 | Capture list: a cell cannot be cleared | run |
| C10 | Canvas designer: a new field takes over a deleted field's id, and its content | run, code |
| C11 | Links card: a half-filled link form is emptied by a repaint | run |
| C12 | A refused delete of a mark counts as saved; the mark comes back | code |

Order AGREED (Ben, 2026-12-31: "Fix the 35"). FIRST (35: loses or spoils work,
publishes the wrong thing, or hides a refusal): H1 to H5; D1, D2, D3, D5,
D8, D9; S1 to S11 and S16; M3, M5, M6, M8, M9; C1 to C4, C7, C10, C12.
SECOND (16: rarer, or needs a decision of Ben's): D4, D6, D7; S12 to S15,
S17, S18; M7, M10; C5, C6, C8, C9, C11.

BUILT 2026-12-31, each reproduced first, by the four reviewers in their own
branches and read by Claude before merging (H1 by Claude). C9 went with C4. New
UAT cases: RIT-094 to 102, 110, 111; ACT-035 to 037; DOC-177 to 179 and
DOC-040 corrected; SET-054, 055; IMP-053 to 055; HC-015. No table or column
changed. What people will notice: a meeting locks 24 hours after its time (it
was about 34); "Your part is done" shows once saved; document steps refuse
when the document changed since it was opened; an archived organisation's
name is refused; a comma line such as "Volume, 2,000" is refused in the
finance import.

Walked on dev by Claude, NOT by Ben, 2026-12-31 (v0.118.0-77 and -78):

| What | Result |
|---|---|
| Help on a meeting board | opens |
| Settings > Rituals > Open, with today's meeting recorded | opens today's (it opened the 21st) |
| Lock | yesterday's 07:30 meeting is locked |
| A shared card on a new meeting's board | shows its content |
| A meeting moved past the days shown | has its row; the day it left has none; Home's link to that day opens the moved one (Dataverse takes the `contains` search) |
| Cancel revision, two drafts after v11.0 | FAILED first (no version read as approved), fixed the same day, then named v11.0, restored it as v12.0, published, the drafts "cancelled" |
| Cancel revision, only checked out | goes back to v4.0's Approved, by the check-out question |
| Approve in one window after Request revision in another | refused: "It is now Draft, version 1.3" |
| Add site "mining" where Mining exists | refused by name, nothing changed |
| A user's department saved on the press | kept after leaving the page |

Two more found on that walk and fixed: a version's approval was asked for by a
name version history does not have, so the Versions list also called the version
readers have "Superseded" (docs/sharepoint-writes.md); and Return in a text
prompt also pressed the button of the popup that opened next.

Second walk on dev by Claude, NOT by Ben, 2026-12-31 (v0.118.0-79 to -84):

| Case | Result |
|---|---|
| UAT-RIT-091 Read only | as expected, step 3 (next meeting takes changed content) not done |
| UAT-RIT-093 edits and entries | steps 1 to 3 on the Fishbone and the Capture card as expected; Pareto, KPI ticks, RACI, Skills, Reset not done |
| Fishbone in two windows (one account) | both people's words kept, status too |
| UAT-ACT-037 a comment in another window | comment and new date both kept; the delete not done |
| UAT-DOC-176 | steps 1 to 3 as expected; step 4 not done |
| UAT-HC-014 | as expected; the old check opened was a draft |
| UAT-IMP-053 finance import | typed lines as expected; not pasted from Excel, no percent driver, step 4 not done |
| UAT-IMP-054 template cards | card, tick and place kept; stage and reload not done |
| UAT-IMP-055 template and driver | as expected for the X, Discard, another driver, Save changes; Home, browser Back, arrows, Site box not done |
| Help | meeting setup, card settings, a card, Health checks, Documents, Value drivers, Users, Organisation, Process; Home at phone size |

Five more found on it, fixed the same day and seen fixed on dev: a Fishbone's
own "Read only" tag covered ＋ Action (the Process map's went too); a value
driver tree wider than the window pushed the driver's fields out of reach (in
production too); the bar of unsaved changes came in between press and release
and the press did nothing (Settings, the template wizard, Edit meeting:
press.ts `afterPress`); the first "saved" on a card, or a second person's
initials, wrapped the bar and dropped the card 66 px at about 1,200 wide; and
untitled cards read their code names in the board's design. No table changed.

Seen, not fixed, looks only: at about 1,200 wide the titles of Priorities and
Improvement break over four lines, and rows in Users have empty space; Start
revision says others see the approved version "until you submit" (it is until
it is approved).

UAT-ACT-036 by Ben, 2026-12-31, steps 1 and 2: PASSED ("Pass - I just had to
wait longer"). The first try showed no bar and the action was saved; offline
for longer, the bar came. Steps 3 and 4 (the circle, the Gantt) not done.
Noticed, not built: until the player gives up, a save that is waiting shows
nothing, and closing the window then could lose it unsaid. A line after about
10 seconds ("not saved yet, keep this window open") would close that.
BUILT 2027-01-01, released in v0.121.0: "Still saving … Keep this window open
until this line goes" (`prompts.ts` `guardSave`).

NOT seen on dev: the rest with the connection off (UAT-ACT-036 steps 3 and 4, HC-015,
SET-055, refused saves and time-outs), text pasted from Word, two real people
at one moment (UAT-ACT-035), linking a driver on an adjusted meeting, early
shifts, an old meeting's pictures, renaming a row column (UAT-RIT-089 step 5),
and the steps named above as not done.

Noticed and NOT fixed: the 8,000 characters of the Improvement settings need a
wider column (solution-carrying); Edit details copies readings into a driver
before Save; dependent
picklists in a Canvas mini table are not wired to their parent. (Archive,
silent deletes and long rich text stood here too: see "work that could still
be lost", 2027-01-02.)

Smaller: a late weekly meeting loses its week's topic (dev); the Process map
has no Action button; `#/setup/<board>` has no role check and
`#/edit/<board>/live/<card>` skips the confidential check, both typed by hand
(claim; both mended in v0.121.0); Add document can
say "Not added" when it was; protected times without an end are dropped; the
Priorities card ignores its board's area; and others in the reviewers' reports.

Walked on dev by Claude, NOT by Ben: UAT-RIT-092 all steps as expected;
UAT-RIT-089 steps 1 to 4 and 6 as expected, step 5 (rename a column) not
done; UAT-RIT-090 steps 1 and 2 as expected, step 3 not done. UAT-RIT-087
(help on a board) FAILS, H1.

## Record, released in v0.119.0: moving approved documents to new templates (Ben, 2026-12-30)

Ben's concept, `leanboard-template-modernisation-spec.md` (his Downloads,
not in the repo), "developed with limited knowledge of the actual
implementation"; a converter is specified separately. REVIEWED AGAINST THE
CODE 2026-12-30, THE SIX DECISIONS MADE (below), BUILT the same day. What did not hold:

- "Do all file work in Power Automate": the app runs flow-free by decision
  (`deployment-cookbook.md`), and copy, check-out, replace in place on the
  same item, check-in, publish are all measured and in use as the signed-in
  person. Six flows and a service account would be a second engine, and the
  history would name the service account, not the approver.
- "The new templates display SharePoint's own version number", listed as
  CONFIRMED: Ben asked for DMS Version because Word cannot. The converter
  must place the DMS Version and Title parts.
- "Keep template state out of the library, a write makes a version": a write
  under the check-out that publishes makes none. Two columns (template,
  its version) do the work of a sixth table and can be filtered on. No
  document records its template today, only "Created from template …" in
  its first check-in comment.
- PDFs made by a flow, pdf.js, a preview service: SharePoint's own PDF
  rendering is already framed in the viewer, any Office file. Two frames
  side by side need nothing new. Scrolling together is NOT possible with
  frames; pdf.js would be the app's first bundled library of that size.
- The eTag test: any property edit moves version and eTag, so one bulk
  change would void a whole task. What matters is whether the WORDS moved.
- The converter's own checks are the only proof nothing was lost. The app
  can read both files (`connectorGetFileContent`, `readZip` in
  `shared/export/xlsx.ts`) and compare the words itself.
- Blocking Start revision until a controller releases it: the block is in
  the app only, and can hold up an urgent change. Warn, and drop the
  document from the task.
- One writer per file: a small fault is quicker fixed in Word in the staged
  copy than by another round.
What holds: the folder contract, `_complete.json` last, one document at a
time, the snapshot of columns, publish without Approve (Approve would stamp
new effective and review dates), no wording changes.
MUST BE MEASURED FIRST (no Office file has been measured over an existing
one with different embedded properties): whether replacing the content
changes the columns, and whether they can be put back in the same
check-out; whether the staged copy's preview shows the header values
(probably only if the staging library carries the same columns).

Walk: 1 how many documents and templates: DECIDED (Ben, 2026-12-30), "More than
300 documents, and the templates will keep changing / being added to - we
want a reuseable process at scale". So: the full task WITH rework rounds;
the template and its version on every document, so "on an older version"
is a filter; and TWO tables, the task and one row a document (not the one
table first said to Ben: Start revision must find a document's task, and
several tasks run at once); 2 who accepts a converted document: DECIDED (Ben, 2026-12-30), "the owner
accepts is the right solution (3), but as with other processes, the
document controller can act on this on their behalf". As built for Approve
(`onBehalfModel.ts`: on behalf of whom, evidence, the owner told by an
OFFERED message). So: the controller makes and runs the task, each owner
gets THEIR documents in Document tasks, the holding library must be
readable by owners (the spec: controllers only), and a rejection waits for
the controller to send the round. TAKEN, said to Ben, not confirmed: named
approvers and reviewers are not asked; the effective and review dates do
not move, though an owner's Approve moves them; 3 who runs the converter: DECIDED (Ben, 2026-12-30), "A controller runs it on
their own computer to start - they manually manage the agentic
conversion". So nothing runs in the background: opening the task reads the
folder, a document is ready when its own two files are there (no waiting
for the whole batch), and the controller checks the results and then sends
them to the owners. NOT ANSWERED: whether IT has approved the models for
these documents; owed before a real document goes through; 4 Start revision on a document in a task: DECIDED (Ben, 2026-12-30), "Warn, then
let them go ahead": going on takes the document out of the task, and the
controller sees why; it stays on its old template and can go in a later
task. Before publishing, the live wording is compared with the copy that
was converted, and a difference stops it; 5 what DMS Version says in the brackets: DECIDED (Ben, 2026-12-30), "The
controller types it once for the whole task"; left blank, the number
alone; the owner's own words go in the version history only; 6 a rejected document: DECIDED (Ben, 2026-12-30), "The controller chooses for
each document": fixed by hand in Word in the holding library, or sent back
with the comments. The words are compared again after either, and the owner
sees it again; the spec's one-writer rule changes in BOTH specs. THE WALK
IS CLOSED. THE MEASUREMENT is built and nothing else is: Settings →
Documents → "Template change" (`docs/templateProbe.ts`; the columns held
and put back, `docs/columnSnapshot.ts`; the words of a Word file,
`docs/docxText.ts`; UAT-DOC-166). To be run by Ben on dev; the design of
the publish step waits for it.

**Run 1 (Ben, dev, 2026-12-30), a real document and a BLANK template:** the
content went over the same record; Title was emptied and nothing else;
it went back in the same check-out; ONE new version, 1.0 to 2.0, reading
"2.0 (after)", with every column as it was. "Put them back" reported
Checked Out To, a fault of the TEST (SharePoint's own column, changed by
the check-out itself), fixed. NOT SHOWN: people, dates and terms going
back, because the second file carried none; what a header shows while a
file waits, because it had no header (Ben's screenshot: one line,
"Document template"). The test now says what the second file carries.
Run 2 is owed: a second file with its own values and a header.

**Run 2 (Ben, dev, 2026-12-30), a real document written over another:** the
file's values DO go over the document's, 12 columns: Title and prior
names emptied; id, status, type, importance, confidentiality,
organisation, both dates, cadence and DMS Version taken from the other.
All 12 read back as they were by id, in the same check-out, one new
version 1.0 to 2.0. So the columns MUST be held and put back; without it a
document would take another's id and organisation. FOUND in my code: for a
single-term column the item read gives a list entry's NUMBER as the
label, and the put-back sent that number as the term's name. Fixed (the
name comes from the rendered row; a term with no name is not written) and
the test now compares names too. NOT SHOWN: owner and approver, which did
not change (the same person in both, or not taken over); the names
after the write; the previews' headers (no picture sent).

**Run 3 (Ben, dev, 2026-12-30), a document with another owner:** 13 columns
overwritten, the OWNER among them, and reviewers and tags filled where
the document had none. All 13 went back (what was empty was emptied
again), every term reads by its name, one new version 1.0 to 2.0, the
right DMS Version. THE PUBLISH STEP IS PROVEN. Not reported in any run:
what a header shows in the preview of a waiting file. Not to be measured
again: the app is to write the document's own columns, and the coming
version, on the waiting file, whatever that file carries, so the owner
sees the header as it will be published; proven in the build's own test
round.

**APPROVED TO BUILD (Ben, 2026-12-30), "Yes, go ahead and build all six
parts":** 1 the task (pick documents, the template, the DMS Version words;
copies and instructions into a task folder); 2 results (opening the task
reads the folder, LeanBoard compares the wording itself, the controller
sends to owners); 3 the owner's decision in Document tasks, current left
and new right, a controller on their behalf; 4 a rejected document fixed
in Word or sent back for a round, compared and seen again; 5 publish (the
same record, columns put back, stopped where the live wording moved); 6
tracking (template and its version on every document, a filter, the Start
revision warning). Said to Ben with it: a NEW library for waiting files,
everyone reads and only controllers edit; two columns on the document
libraries; the two dates do not move; the changes the converter's
specification needs are listed for him. One push, one test round.

**As built (2026-12-30), all six parts.** Tables `ben_ltktemplatetask` and
`ben_ltktemplatedoc` (deployed to dev; SOLUTION-CARRYING);
`docs/architecture.md`, "Moving documents to a new template"; the
converter's list is `docs/template-change-contract.md` (1.1). Taken while
building, to be said to Ben:
- THREE columns, not the two said to him: the template's ID as well, so a
  renamed template is still the same one (his rule of 2026-12-29).
- Standards only, 50 documents a task; another task takes the rest.
- "Send n to their owners" sends the ones whose wording is the same with
  nothing to look at; the others are opened one by one.
- An owner who accepts one with differences ticks that they have looked.
- The live document's PROPERTIES may change meanwhile: kept as they are
  on the day. Only its wording stops the publish, and takes it out.
- The version is read back: "published" is said only when it has moved.
- "On behalf of" and its evidence are one piece for Approve and for this
  (`docs/behalfSection.ts`), so Approve is tested again (UAT-DOC-171).
- Found and fixed on the way: a people or "has linked documents" filter
  first showed the whole library's count.
- After test 1, committed and NOT pushed: a document with the converter
  shows its key (D0001), or nobody converting by hand knows which is
  which. Goes with the next push.
Seen on the test page with a pretend SharePoint and converter, on desktop
and phone; NOTHING of it seen on the real one yet.

The test round (UAT-DOC-167 to 174), after Ben's two SharePoint steps
(`docs/deploy-to-new-org.md`):

| # | Test | Result |
|---|---|---|
| 0 | The library and the three columns are there | done by Ben 2026-12-30; the menu item appears |
| 1 | A task is made (UAT-DOC-167) | PASSED (Ben, 2026-12-30): the documents and the folder as expected |
| 2 | What came back is compared (UAT-DOC-168) | PASSED (Ben, 2026-12-30), converted by hand. He first reported no "Check again", then found it: it is a small link at the foot of the side by side screen, away from the wording it refreshes. Made a button (Ben, 2026-12-30: "a bit subtle it should be a button option (along with remove from task)"), with "Take out of the task", now "Remove from task" |
| 3 | The owner accepts (UAT-DOC-169) | PASSED (Ben, 2026-12-30: "Otherwise it was a pass"). One fault: with the new file open in Word in another tab, "Send" gave a warning; by the code the document still went to its owner, with a header that was not filled in. Now it is not sent and stays under "To check", with the app's own words for a file open in Word; publishing uses the same words. The exact warning was not reported, so the fix is to be seen hosted |
| 4 | Not accepted: by hand, and another round (UAT-DOC-170) | PART PASSED (Ben, 2026-12-30): a file open in Word was refused, seen hosted. NOT reached: sending one back to the converter ("I never got the option"). The task's own button worked in the harness; the document's own screen had none, and now has "Send back to the converter". Also changed from the same answer: "Check for results" asks once for every file made by hand, where each had to be pressed; "Open in Word", "Edit in Word" and the task's folder are buttons; a document in a new round no longer says a Word file is there (it was the last round's). The round is put to Ben again. 2026-12-30, on -22: sending A was refused as open in Word when it was not ("Definitely not open in another tab now"; his picture did not arrive, the words were not seen). SharePoint holds a file for a time after Word closes it: reported as about ten minutes and sometimes hours, not measured here. So the header is now filled in when the file comes back, and only what differs is written on sending. PASSED (Ben, 2026-12-31, on -23: "it went straight away"): sent straight after Word closed. Document B back to the converter in round 2 was in the same steps and not reported by itself |
| 5 | A controller for the owner, and Approve again (UAT-DOC-171) | PASSED (Ben, 2026-12-31) |
| 6 | Start revision, and a changed wording (UAT-DOC-172) | PASSED (Ben, 2026-12-31) |
| 7 | The filter, and a new document's template (UAT-DOC-173) | NOT TESTED on dev (Ben, 2026-12-31: "Test in prod"): to production unseen |
| 8 | Ending a task (UAT-DOC-174) | PASSED (Ben, 2026-12-31). He asks for "an explicit end task as well (rather than auto complete) - similar to the ingestion tasks" |
| 9 | End task (UAT-DOC-174, rewritten) | Built 2026-12-31, after test 8: one "End task…" in place of closing by itself, "Cancel the task…" and "Remove the task's files…". The folder goes to the recycle bin, as for ingestion, so `cancelled.json` is gone and the converter looks for `manifest.json` instead (the contract, row 11). A task with nothing left stays open, reads "Ready to end" and is counted on the "Template tasks" button. PASSED (Ben, 2026-12-31). THE ROUND IS CLOSED; test 7 goes to production unseen. The release is HELD ("Hold off on the release") |

## Released in v0.118.0 (2026-12-30)

**DMS Version and Title.** APP-ONLY; the record is below. What it LEFT:

- **Owed by Ben in production:** v0.118.0's managed solution (it holds
  v0.117.0's tables too), then v0.117.0's steps (below). Then the
  site column `DMSVersion`, on each library, with its Role in Settings →
  Documents (`docs/deploy-to-new-org.md`), and one document taken through
  a quick part made on the PRODUCTION site.
- NOT seen on dev: a stamp that SharePoint refuses, the health finding
  after a check-in on the SharePoint site, a stamp from bulk change,
  Correct date, Mark reviewed, retire and reinstate, replacing a person,
  Cancel revision and ingestion. All take the one check-in that was tested.
- Desktop Word was not reported.

## Record, released in v0.118.0: DMS Version and Title written with each version (Ben, 2026-12-30)

Ben: a column, DMS Version, that a Word quick part can show: on every
minor or major version, "stamped prior to publishing with the new
(incoming version number), and the version comments from the owner in
brackets"; and Title = the file's name without its extension. REVIEWED,
THE FIVE DECISIONS MADE (below), BUILT 2026-12-30, in test. What the code showed:

- The number can be known before the check-in: a minor is X.(Y+1), a
  major (X+1).0, and an approved minor keeps its number (the Approve
  road). WRONG, found in test 3: Approve refuses a minor, see the
  table. The FORMS publish road records a new major, so it would move the
  number after the stamp: `roleReassign.ts` and the fallback in
  `publish.ts` use it. NOT measured: what the label reads while a file is
  already checked out (a revision stays checked out).
- Ten files check a document in (`checkInFile`): one function must do the
  stamp and the check-in, with a test that scans for others.
- Cancel revision restores the old stamp with the old content; it must be
  stamped again.
- Title is written today only by a rename, and only where it already
  matched the name (`titleAfter`).
- A check-in made in Word or SharePoint itself is not stamped: a health
  finding.
- A write makes a version, so filling in existing documents would put
  every one of them up by one.
- THE RISK: a 2019 test (sharepains.com) saw a changed property in desktop
  Word and the preview, and the OLD value in Word for the web until a
  desktop save. LeanBoard's readers see a PDF that SharePoint makes; no
  source covers that. To be tried by hand before anything is built.

Walk: 1 the words in the brackets: DECIDED (Ben, 2026-12-30), only the words a
person typed, the number alone where nobody typed any; 2 which versions:
DECIDED (Ben, 2026-12-30), every one, a housekeeping version (properties, a
rename, a bulk change, a role reassigned) with ITS OWN typed words or the
number alone, never the approval's words carried on; 3 Title over a title
somebody typed: DECIDED (Ben, 2026-12-30), ALWAYS the file's name without its
extension, whatever stood there (`titleAfter`'s "leave somebody's own
title" goes with it); 4 existing documents: DECIDED
(Ben, 2026-12-30), stamped at their next version, no run over what is there ("we
are upgrading documents to modern templates so this would work fine"); 5
versions made outside the app: DECIDED (Ben, 2026-12-30), listed in the health
report (a stamp that is not the document's version; one never stamped is
not listed), no flow. THE WALK IS CLOSED.

Ben's test by hand on dev, 2026-12-30, before anything was built: a column
changed in SharePoint and not in Word SHOWS in the PDF and in Word for the
web's reading view; it does NOT show in Word for the web's EDIT view.
Desktop Word was not reported, nor what the register's Version reads
before and after a check-out. BUILDING.
TO CONFIRM: a quick part is probably tied to the SITE its column came
from, so a template made on dev may show nothing in production.

**As built (2026-12-30).** `checkInStamped` (`docs/versionStamp.ts`) in all
ten files; the role "DMS Version"; the health finding; the role
reassignment now publishes by the Approve road, because the forms road
made a second, major version with no comment. Decided while building, to
be said to Ben: a refused stamp does not stop the check-in (the person is
told); the reason for an EDIT-ACCESS grant is not put on the document, it
is about the access; files are not stamped inside an ingestion library;
Title is written in every other library, DMS Version only where the
column has its use. The use is chosen by hand in Settings.

| # | Test | Result |
|---|---|---|
| 1 | The column's use, and the write test's two number lines | run 2026-12-30: both lines failed, and the TEST was wrong, not the rule. It took the library to keep minor versions; the one Ben ran it on keeps major ones only (1.0, then 2.0 while checked out), where the app's own check-in reads the setting and gives 1.0 and 2.0. Test corrected. It does show the check-out is counted. With minor versions on: measured by test 2 |
| 2 | A revision to approval (UAT-DOC-163) | Passed (Ben, 2026-12-30): "both match", the minor check-in and the approval, against the register's version. So the number is right in a library with minor versions on, which test 1 could not measure |
| 3 | Properties, rename, Title (UAT-DOC-163, UAT-DOC-164) | FAILED 2026-12-30 on the rename: Title right, DMS Version 2.1 where SharePoint made 3.0. Approve takes only a pending version and a minor check-in is a draft, so the publish fell to the forms road, which makes a new major with no comment. Nine steps did it (properties, rename, date, bulk change, person replaced, reviewed, superseded, obsolete, reinstated). Fixed: a step that publishes checks in as a major (`publishes`). Re-test passed on v0.117.0-15-ga3ddcbcd (Ben, 2026-12-30): "all match", properties, own comment, rename, one version each |
| 4 | The health report (UAT-DOC-165) | Passed (Ben, 2026-12-30): the document stamped 2.1 at 3.0 was listed, and gone after its next change. The extra step, a check-in on the SharePoint site, was offered and not reported |

## Released in v0.117.0 (2026-12-30)

**What a person can reword has an id.** SOLUTION-CARRYING. What it
carried is in `release-record.md`; the decisions and the test rounds are
in the two records below. What it LEFT:

- **Owed by Ben in production:** the managed solution, the app, "Lock
  every older build", then "Set up organisation ids…" and the unknown
  organisations. No rename there before that. Then UAT-RIT-084.
- **Production may go straight to this release.** The checks owed under
  v0.116.0, v0.115.0 and v0.113.0, below, still stand.
- **Not decided:** the data review's step 3 (R3, S4, S5; R7 was done
  2026-12-29, R5 is built 2027-01-02).

## Record, released in v0.117.0: the Canvas keeps the cursor (Ben, 2026-12-29: "Yes, fix the Canvas cursor fault")

Reproduced in `app/harness/charter.html?slow=1500` by real presses, and
two more faults found with the same cause, a card drawn whole when one
field changed: after a field that is not linked, the press on the next
field was lost (two presses to go on); Enter in one threw the same
`removeChild` error. BUILT 2026-12-29: only the field that changed is drawn
again (`repaint`, `controls/CanvasCard/editor.ts`), never one being typed
in, and nothing moves while the mouse is down. A picture made while
somebody types holds the stored words. App-only. Seen in the harness, no
errors. On dev as v0.116.0-2-g394f4a46 ("App pushed successfully");
UAT-IMP-050 PASSED 2026-12-29 (Ben: "Pass, start on the site rename
fault"); he named no step as left out.

## Record, released in v0.117.0: what a rename leaves behind (Ben, 2026-12-29)

"Pass, start on the site rename fault. Can you do a double check review
to make sure there aren't any other cross linkages with org / process (or
anything else that is renamable for that matter) that depend on text
matching vs linking to an underlying ID." Read in the code, 2026-12-29;
nothing was renamed on dev to prove it. DECIDED (Ben, 2026-12-29, over
my recommendation to carry the names): "We do need to have proper IDs in
place; but will need a process to transition/recovery orphaned items."
Built as parts A and B, below.

**Places are held by NAME everywhere; there is no id.** What follows a
rename today, and what does not:

| Renamed | Follows | Left under the old name |
|---|---|---|
| Company | the list, each site's row, its owner | priorities, assignments, pillars, templates, initiatives and problems, messages and marks, company visions, health checks, problem order |
| Site | its settings row, people, the boards' site COLUMN, open actions' stamps, processes, terms, templates' sites, pillars' site names | the boards' own settings (`meeting.org`, `alsoOrgs`: the next edit of a meeting writes the OLD site back, `saveMeetingBoard`), Advanced conditions cards (`AdvConfig.site`), priorities, assignments, initiatives and problems, messages and marks, value drivers and scenarios, health checks, field interfaces, ingestion tasks, shared document views, standard roles' people (`StandardRole.people[site]`), problem order, processes' local names |
| Department, area | people, boards, conditions cards, owners, teams, open actions' stamps, terms | priorities, assignments, initiatives and problems, messages and marks, department visions, health checks, problem order |
| Team | people, boards, conditions cards | messages and marks, problems (`problem.team` and its keys) |

Also: an action raised on a priority carries a MARK worked out from the
place's names (`orgMark` in `priorityKey`), so ANY rename above it hides
the action from the priority; several steps of a site rename end in
`.catch(() => undefined)`, so a step that fails is not said; a person's
saved view per organisation and old view links open on the default.
A Priorities card on a meeting keeps its place in its own settings
(`prSite`, `prDepartment`, `prArea`) and follows no rename.

**Not places.** By id or key already, and safe: processes, pillars and
sub-pillars, value drivers in formulas, roster patterns, problem
categories, stages, roles, fields, document terms, plan contexts. By
NAME: a picklist METRIC'S OPTION (the readings store the label, so a
reworded option drops its past readings from charts, tiles and status,
with no warning), a roster pattern's PLACE (its teams then stand under
"Not a place"), the pillar a Priorities card on a meeting is set to
(`prPillar`). Ritual categories and methods cannot be renamed, only
removed and added.

**The design being walked (2026-12-29; an outline, not yet agreed).**
- A table of places, as processes have (`ben_ltkprocessnode`): one row for
  each company, site, department, area and team; a permanent id, its
  parent, its name, its PREVIOUS names, retired or not.
- Each record carries the id of its place BESIDE the names it has now.
  The names stay as a copy: older builds read them, and they are the
  evidence for recovery. The STORES turn an id into today's names as a
  row is read and back as it is written, so the 44 files that hold a
  place by name in memory mostly stay as they are. (I had told Ben "most
  screens" would change: too high.)
- A row with no id is matched by name, then by a previous name: a save
  from an older build after a rename still finds its place.
- Moving a site to another company (`saveSiteCompany`) is one row's
  parent. Today it leaves the same things behind as a company rename.
- An action raised on a priority carries the place's id, not a mark of
  its names; existing keys are matched while the names still agree.

Walk: | 1 | What cannot be matched | DECIDED (Ben, 2026-12-29): "A person
decides each old name": grouped by old name on an Unplaced items list,
"It's now…" a place or "Keep as a retired place"; the app may suggest,
and links nothing until somebody confirms | · | 2 |
Removing a place that has things in it (today a department or area is
simply deleted: the × says nothing of what is there, and the save takes
it out of the tree; a site is archived and can be restored; a company
cannot be removed) | DECIDED (Ben, 2026-12-29): "Archive it, and ask
first": the × says what is there, then "Move everything to…" (closed
items too), "Archive as it is" or Cancel; an empty place without a
question. "Retired" in item 1 IS archived | · | 3 | Ids for what else goes by name. Found
reading for this item: the place is TYPED in the settings of three cards
(Priorities `prSite`…, Gantt `gxSite` / `gxDepartment`, documents
`docsOrg`), so with ids it becomes a picker, and `prPillar` with it; a
Priorities card's rotation focus is kept by the topic's words
(`prTopicMap`). A metric option's id can ride in the reading's long value
(`ben_valuejson`) beside the label: no table change | DECIDED
(Ben, 2026-12-29): all of them, metric options, roster places, the three
cards and the rotation focus; an old wording is recovered as a place is,
and the options' editor says that rewording changes how the past reads | · | 4 | The
order of build, and production's steps | DECIDED (Ben,
2026-12-29): "Two releases". PART A, app-only, first: metric options,
roster places, rotation focus, with the Canvas fix. PART B, places: the
setup shows what it will do before it writes, can be run again, and
renaming, moving and archiving wait until it has run |

The walk is closed.

**PART A, BUILT 2026-12-29 (app-only), one test round to come.** One rule
for all three (`shared/schema/namedIds.ts`), nothing old is rewritten,
older builds read the same words:

| Piece | What it does | Test |
|---|---|---|
| Metric options | a reading holds its option's id; a rewording says how many past readings will read differently; readings under a word that is no option are listed with "It's now…" | UAT-IMP-051, UAT-IMP-052, UAT-RIT-083 |
| Roster places | a team holds its place's id; a renamed place keeps its teams; a team on a removed place is listed with "It's now…" | UAT-SET-047, UAT-SET-034 |
| Rotation focus | a reworded topic keeps the card's pillars, and the meeting's settings say so with "It's a new topic"; a focus on a topic that has gone is listed on the card | UAT-RIT-084 |

Two faults found on the way and mended with it, neither reported:
- A LONG ENTRY on the Advanced winning conditions card came back blank
  when a board's cells were read together (since the card shipped,
  2026-12-21). The entry was stored; nothing was lost. UAT-RIT-051 step 7.
- A menu near the right edge lay under the page's scrollbar
  (`placePopup` measured the window with the scrollbar in it).

Seen in the harness by real presses. NOT seen: a value driver's settings
page, Undo in the metric form, anything hosted.

On dev as v0.116.0-17-g68d1ce79 ("App pushed successfully", 2026-12-29).
Ben,
2026-12-29, at test 1: "Proceed to part B, we can test A and B
together." NOTHING OF PART A IS TESTED YET; the round waits for part B:

| # | Test | Result |
|---|---|---|
| 1 | An initiative's metric: an option reworded, and one removed (UAT-IMP-051) | PASSED (Ben, 2026-12-30) |
| 2 | A value driver's option reworded (UAT-IMP-052) | PASSED (Ben, 2026-12-30) |
| 3 | A meeting's trend card, the same two (UAT-RIT-083) | PASSED (Ben, 2026-12-30) |
| 4 | A roster's place renamed, and one removed (UAT-SET-047) | PASSED (Ben, 2026-12-30) |
| 5 | A rotation's topic reworded (UAT-RIT-084) | NOT TESTED on dev; to production unseen (Ben, 2026-12-30: "Test in prod.") |
| 6 | A long entry on the Advanced winning conditions card (UAT-RIT-051 step 7) | PASSED (Ben, 2026-12-30) |

**PART B, IN HAND (2026-12-29).** The design as built differs from the
outline in one way, found by reading: every record goes through a few
Dataverse services, so ONE wrapper (`store/placed.ts`) turns names into
today's on a read and adds the id on a write, and the files that hold a
place by name do not change. The tree stays in the settings rows.
Architecture §3.9a. SCHEMA ON DEV (2026-12-29): table `ben_ltkplace`,
`ben_placeid` on fifteen tables, `ben_placessetat` on the settings row.
Built: the rule, the wrapper, the work (setup, rename, move, archive,
"It's now…", keep as retired), the Organisation editor with Unplaced and
Archived places, and pickers for the place on the Priorities and Gantt
cards and for the Priorities card's pillar. The old renames, one function
a table, are DELETED. Decided while building:

- An item known only in part (its site is known, its department is not)
  follows its site when the site is renamed. Without that a site rename
  took it off the site's screens; found in the harness.
- A department, area or team rename waits for Save as before; a site or
  company rename, the × and Restore happen at once, and ask about unsaved
  changes first.
- "Move everything to…" sends things to the place of the same name under
  the new one where there is one, else to the new place itself. A
  priority the other place already holds is not doubled; it stays, and
  the line says so.
- The documents card's `docsOrg` is a setting nothing offers any more
  (its filters replaced it), so it has no picker.

Seen in the harness by real presses: setup, rename of a department, a
team, a site and the company, moving, archiving, restoring, both answers
to an old name, both pickers, a site admin's page. NOT seen: anything
hosted, and how long the setup takes on production's numbers.

On dev as v0.116.0-23-g11e161e1 ("App pushed successfully", 2026-12-29),
parts A and B together.

Part B's tests follow Part A's in the one round:

| # | Test | Result |
|---|---|---|
| 7 | Every place is given an id (UAT-SET-048) | PASSED (Ben, 2026-12-30); the counts and the time it took were asked for and not given |
| 8 | A renamed place takes everything with it (UAT-SET-049) | PASSED (Ben, 2026-12-30) |
| 9 | A place moved, archived and restored (UAT-SET-050) | PASSED (Ben, 2026-12-30) |
| 10 | Items under a name nobody knows (UAT-SET-051) | PASSED (Ben, 2026-12-30) |
| 11 | A card's organisation and pillar (UAT-RIT-085) | PASSED (Ben, 2026-12-30), with two comments: the list of organisations is in no order, and "place" should read "organisation" |

**Every table read for an organisation held by name (Ben, at test 11,
2026-12-30); from the schema and the code that writes each column. Fixed
in the build below.** Fifteen tables hold the names WITH the id.
Held by name and kept level by the pass: the settings rows (the tree
itself, owners, visions, teams, order of problems), an action's two
stamps, and its key on a priority. Held by name and NOT kept level:

| Where | What | After a rename |
|---|---|---|
| `ben_ltkboardinstance.ben_manifestjson` | a meeting's own layout (adjusted, or closed): its Priorities, Gantt and Advanced conditions cards' places | `instances.ts` reads it without `manifestNow`: the card stays on the old name when that meeting is opened |
| `ben_ltkdoclibrary.ben_configjson` | old entries of `defaultOrgFilter` keyed by the site's name (newer ones by term id) | that site's default filter falls back to its own branch. (I first listed the shared Documents views here and told Ben so: WRONG, a site rename does carry them, `follow` in `orgPlaces.ts`, though a refusal there is only a console line) |
| `ben_ltkuserprefs.ben_preferences` | the hub's remembered organisation (`org`); Priorities' view choices keyed by organisation | the hub's organisation scope opens on a name nothing matches; the view goes back to simple |

**Ben asked why not ids (2026-12-30), DECIDED (Ben, 2026-12-30: "Yes, build all
four and push to dev"), with the gaps, the list's order and the wording:** (1) the settings tree holds each place's id BESIDE its
name (names stay: 27 files and older builds read them); today a tree name
is matched to its place by `placesFor`'s inference, including the
half-finished rename. The column is 10,000 characters and an id is 17: it
is widened with it. (2) an action's two stamps hold ids, a name only
where the place is unknown: a rename then writes no action at all. My
reason for names ("a search index, on purpose") was weak: the stamps are
older than the ids. A search asks for id and name until every open action
is re-stamped, which the setup does. An older build finds none of them:
"Lock every older build" already stands in the production steps. The key
of an action on a priority stays a mark of names (`actionKeyNow`).

By name on purpose: the history (priority and initiative events), a health
check's label. Never read: `ben_ltkboardinstance.ben_settingsjson`; a
process node's `ben_aliasesjson` is retired. Test 11's comments: the
card's list is in the tree's order but shows an area without what it is
under, so it reads as unordered, and an unsearched list stops at 50
(`typeAhead.ts`); "place" is to read "organisation" on screen.

**BUILT (2026-12-30), all four:** `ben_departments` holds `id` and `areaIds`
(widened to 100 000), `ben_teams` holds `id`, the site's row the new
`ben_placeid`; stamps are ids after the mark `|~|`; a meeting's own
layout, the remembered organisation and old default filters are read in
today's names; an initiative or a meeting that moves re-stamps its open
actions; the lists are a tree (`shared/ui/orgOptions.ts`); "organisation"
on screen. Correction to the table above, told to Ben 2026-12-30: a person's
preferences were already brought level wherever they held a key by
organisation; the gap was only a hub that remembered nothing else. The
re-test, on dev after "Bring them level" and "Re-stamp actions":

| # | Test | Result |
|---|---|---|
| 1 | The ids in the tree and the stamps (UAT-SET-048 steps 4 and 5, UAT-ACT-016 step 1) | PASSED (Ben, 2026-12-30), on dev as v0.116.0-40-gf4488816 |
| 2 | A rename and a move (UAT-SET-049, UAT-ACT-016 steps 6 and 7) | PASSED (Ben, 2026-12-30); no step was reported as skipped |
| 3 | The lists' order and the wording (UAT-RIT-085, UAT-SET-051) | PASSED (Ben, 2026-12-30); no step was reported as skipped |

**Found while answering Ben's question at test 7 (2026-12-30), FIXED in the
build above:** an action's `ben_raisedorg` stamp is worked
out from its priority, initiative or board when the ACTION is saved.
Changing an initiative's or a meeting's own organisation renews nothing,
so its open actions stay under "raised" at the old organisation on the
hub until each is next saved or "Re-stamp actions" is pressed. A person's
move is handled (`queueRestampPerson`), as are a rename, "Move
everything to…" and "It's now…". The stamps hold names on purpose: they
are a search index worked out from things that have ids.

Production, when it is released: import the managed solution, then the
app, then "Lock every older build"; then Settings → Organisation → "Set up
organisation ids…", read what it says, Run; then "Check for unknown
organisations" and answer each.

## Released in v0.116.0 (2026-12-29)

**Two people on one card.** SOLUTION-CARRYING: one table,
`ben_ltkcardopen`. What it carried is in `release-record.md`; the
decisions and the test round are in the record below. What it LEFT:

- **Owed by Ben in production:** import the managed solution first; then
  the app; then "Lock every older build" (an older build still writes a
  card whole, over what another person did). Then, with a second
  PERSON: their initials and name, the notice's use of their name, and
  the steps of UAT-RIT-079 not recorded as tested (grey after a minute,
  leaving, a window closed outright, "2 here" on a phone).
- **Production may go straight to this release:** its managed solution
  holds v0.115.0's table, columns and keys too. The checks owed under
  v0.115.0 and v0.113.0, below, still stand.
- **Not decided:** the data review's step 3 (R3, S4, S5; R7 was done
  2026-12-29, R5 is built 2027-01-02).

## Released in v0.115.0 (2026-12-29)

**The data review's step 2, and the end to end review's groups A and
B.** SOLUTION-CARRYING: one table, two columns, five keys. What it
carried is in `release-record.md`. What it LEFT:

- **Owed by Ben in production:** import the managed solution first; then
  the app; then look that the new keys read Active; then "Lock every
  older build". Then, unseen on dev: two people starting one meeting
  (UAT-RIT-065), a second record in the schedule (UAT-RIT-069), an old
  meeting closing (UAT-RIT-072), actions by finger (UAT-ACT-032). And
  the two load lists of a busy board and of Home, to judge speed by.
- **Still owed from v0.113.0:** issue 8, issue 11 and the Power BI
  reload (below), before rows 8 and 11 of
  `issue-resolutions-2026-12-24.csv` are imported.
- **Not decided:** the data review's step 3 (R3, S4, S5; R7 was done
  2026-12-29, R5 is built 2027-01-02). A
  board's first two rounds of reads could go together, about 0.2 s on
  dev: not proposed until production is measured.
- **Not known:** the exported solution lists a key's columns by name
  (`ben_actionid` before `ben_boardid`), not in the order of
  `data/schema.mjs`. Whether Dataverse's index follows that order is not
  known; if it does, a look-up by board, initiative or person is right but
  no faster. Production's load lists are the evidence.

## Released in v0.114.0 (2026-12-29)

**The two reviews' fixes and the data review's step 1.** SOLUTION-
CARRYING: one column widened. What it carried is in `release-record.md`.
What it LEFT:

- **Owed by Ben in production:** import the managed solution first; then
  the app; then "Lock every older build"; then two people starting one
  meeting (UAT-RIT-065), which nobody has seen hosted. The checks owed
  from v0.113.0 (below) stand unless he says they are done.
- **Next, at his word ("then start step 2"):** the data review's step 2,
  below.

## Record, released in v0.115.0: the data review's step 2 (Ben, 2026-12-29: "Cut the release, then start step 2")

Held at Ben's word for the next work, then released with it (2026-12-29:
"Cut a release"). Groups A and B of the end to end review are recorded in
the section after this one.

Planned work, so each item is walked before anything is built. Checked
against the code and Microsoft's pages first, and the plan changed:

- **A key may not hold a row's own id** (allowed: number, one line of
  text, date and time, lookup, choice; 16 columns, 900 bytes, ten keys a
  table). An action has its id as text; a meeting and a card do not.
- **A key made on a table that already holds doubles FAILS in the
  background**, and production may hold doubles (that was fault F1). So
  the key goes on a NEW column, filled on new records. What an empty
  value does is NOT STATED by Microsoft: tried on dev first.
- **Two records of one meeting: the schedule shows ONE** (`matchRecord`
  takes the first, `shared/schema/recurrence.ts`; proved by a probe
  2026-12-29). What was written in the other cannot be opened by anyone.
- **What "the same meeting" is must be the schedule's rule**: a planned
  meeting is its board and DAY (and day or night where it is shiftly), a
  check-in shares it; an ad-hoc one is its board and minute. v0.114.0
  compares the minute. Moving a meeting onto a day that has one is not
  looked at either, and hides one of the two.
- **Who is on an action is written in ONE place** (`upsertActions`), so a
  table of action and person can be kept true there. The canvas app
  changes no one's place on an action.

| # | Item | Decided |
|---|---|---|
| 1 | One record of a meeting; what to do with doubles already made | **Shown, as a row of their own marked "Second record"** (Ben, 2026-12-29: "Show them as a second record", over merging them and leaving them hidden). Nothing is deleted. With it, settled while building: the database refuses a second record of one planned meeting (board, day, and shift where shiftly), the second person is given the first one's; a move onto a day that has one is refused in words |
| 2 | Finding a person's actions (S1) | **(1), the table** (Ben, 2026-12-29: "Build the table of who is on which action"). The three put to him: (1) a table of who is on which action, filled for each person at their first visit and checked quietly once a week by the old search; (2) the search kept, completed actions left out; (3) production's count first. The table holds NO status: the canvas app closes an action without LeanBoard, and a copy of the status would then be wrong. How far back completed actions come (the hub's Done chip holds them all) is a choice of its own, after this one |
| 2b | How far back a person's completed actions come | NOT A CHOICE, found on reading the hub: its "Done" chip lists actions still OPEN where the person's own part is done, and a completed action is drawn nowhere on the hub. Every completed one is fetched at each read and thrown away. So the hub asks for the open ones and those closed in the last week (`tidy` keeps a closed one a day); a health check's list asks for its own |
| 3 | Keys for looking up by board, meeting and initiative (S2) | **(1), the keys** (Ben, 2026-12-29: "Add the two action keys now"). THE WALK IS CLOSED; all three are built before anything is tested. The two put to him: (1) two keys on the actions table, board + action id and initiative + action id, which nothing old can break since the action id is filled and unique; meetings and cards get theirs from item 1's key, led by the board; (2) left out until production is seen to be slow. No backfill either way |

**Built 2026-12-29.** On dev the same day, checked by `verify-schema.mjs`:
all five new keys `Active` over the old rows, so an empty value does not
clash and no old record is filled in; the filter through the actions'
people is answered. The harness's Dataverse now refuses a second row of a
key. Decided while building:

- A record with no row in the schedule at all (moved to a day the cadence
  does not name, or the cadence changed since) has one now, unmarked.
- A meeting's address carries its record, so Back from a card returns to
  the second record and not to the first.
- A colleague's meeting whose cards are still being made is waited for,
  up to about six seconds.
- If the look-up of a person's actions is refused, the old search is used
  and a report's "actions" line says why. The PLAYER's connection
  passes the filter on: Ben read "looked up" there (test 1).
- Not changed: `restampPerson` still searches the long text (a rare act).

| Test | What | Result |
|---|---|---|
| 1 | A person's actions, looked up (UAT-ACT-030) | put to Ben 2026-12-29 on v0.114.0-7-gb4979f8f ("App pushed successfully"); **PASSED** (2026-12-29: "Pass, it says looked up, next"), so the player passes the filter on. NOT tested: an action the person only supports, and a list seen from a second account |
| 2 | One record of a meeting (UAT-RIT-065, with step 4) | put to Ben 2026-12-29; **PASSED** (2026-12-29: "Pass next, including step 4"): two presses together, in two windows of one account. Two different people: not tested |
| 3 | A move onto a day that has its own (UAT-RIT-070) | put to Ben 2026-12-29; **PASSED** (2026-12-29: "Pass next"). Not stated: whether the day in step 3 was one the ritual does not meet on |
| 4 | Two records of one meeting, both in the schedule (UAT-RIT-069) | **NOT TESTED on dev**, to production at Ben's word (2026-12-29: "None, test in prod"): dev holds no doubled meeting. Seen in the harness only |

The walk is closed 2026-12-29: tests 1 to 3 passed, test 4 to production unseen.

**Found while looking at test 4 (2026-12-29); Ben: "Show the meeting's
own time in the row" (over two times in the row, or leaving it):** a recorded meeting's row shows the PLANNED time, not the record's
own. Held or moved to 08:00 in a 07:00 cadence, the row reads 07:00 and
the board's title 08:00. Older than step 2 (v0.113.0 has it:
`generateInstances`, `push`). A daily ritual's check-ins share one record,
so their rows must keep their own times.
Built the same day (UAT-RIT-071) and on dev as v0.114.0-15-g87673666
("App pushed successfully"); test 5 **PASSED** (2026-12-29: "Pass, what is next?"). The hub's list of
meetings still shows the planned time: it works from the cadence alone,
and reading records there would add a read at every start (said to Ben).


## Record, released in v0.114.0: work that could be lost, and the data review (Ben, 2026-12-25 and 29)

From the end-to-end review Ben asked for on 2026-12-25 ("Yes please" to
items 1 to 6 and 14). App-only, no column. UAT-ACT-028, UAT-RIT-062,
UAT-DOC-157.

| # | What was wrong | Now |
|---|----------------|-----|
| 1 | One tick re-saved the whole list and undid colleagues' changes to other actions | Only the changed action is written, and only what this screen changed on it. Measured in the harness, 40 actions: 80 calls and 12.2 s before; 2 calls and 0.26 s after |
| 2 | A removed due or start date came back | It is cleared. The same fault on a priority's decision date is mended with it |
| 3 | A refused save read "saved", or said nothing | A bar names it, with "Try again" |
| 4 | Two quick taps on a mark could save the first | One batch at a time for a card, the last tap kept |
| 5 | A process map you had left still heard Delete | Every card is shut down when it is left |
| 6 | The register's export and the bulk change ignored "Show only approved"; a refused library read as finished; opening a revision's draft dropped it from the list | One rule on every road; the export says it is INCOMPLETE and names the library |
| 14 | The hub's action rows were squashed past about seven (new in v0.113.0) | They keep their height |

**Test walk on dev** (build v0.113.0-3-g764cbea4), one test a message:

| Test | What | Result |
|---|---|---|
| 1 | A removed start date stays removed (UAT-ACT-028 step 5) | Passed 2026-12-25 (Ben: "Pass next") |
| 2 | A save that fails is said, and "Try again" saves it (UAT-RIT-062 step 3) | Passed 2026-12-25 on a mark (Ben: "Pass next"). Step 4, a card's words, was not put to him: NOT tested hosted |
| 3 | Quick taps on a mark (UAT-RIT-062 steps 1 and 2) | Passed 2026-12-29 (Ben: "Pass, but one issue"). The issue is another thing: finding A below |
| 4 | A colleague's change stays (UAT-ACT-028 steps 2 to 4 and 6) | Passed 2026-12-29 (Ben: "Pass, though I noticed the actions tab doesn't readly refresh"; steps not stated one by one). The open tab did not pick the other change up by itself, so the test was a real one. The remark is finding B below |
| 5 | A process map that was left (UAT-RIT-062 step 5) | Passed 2026-12-29 (Ben: "pass"), put to him with Delete still working on the open map |
| 6 | The register's export (UAT-DOC-157 steps 1 and 2) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one). The INCOMPLETE line, for a library SharePoint refuses, is NOT tested hosted |
| 7 | A revision's draft stays in the list; the bulk preview (UAT-DOC-157 steps 3 and 4) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 8 | The hub's rows, desktop and phone (UAT-ACT-028 step 1) | Passed 2026-12-29 (Ben: "Passs"; the phone not stated apart). THE WALK IS CLOSED. The release is HELD by Ben for an end to end review of the Dataverse reads and the schema |

**Finding A (Ben, 2026-12-29, with a picture): a meeting's five or six
column board shows as a single column on a normal screen.** Not from
this build: it is the readability floor released in v0.85.0
(`wantsList` in `controls/BoardGrid/types.ts`, 2026-10-30). The wall
lists whenever ONE COLUMN is under 288 px, so five columns need 1,440 px
and six need 1,728 px; his board is about 1,240 px wide. It also divides
by columns and never looks at how many columns a card spans: six columns
holding cards two wide (413 px each) lists too. Reproduced in the harness
at 1,240 px, both ways. With the rule off, six columns at 1,240 px read
clearly in titles, marks and colours, with small text small. **Decided:
the columns set are always kept, and only a board under 600 px lists**
(Ben, 2026-12-29: "Option 1", over measuring each card's width, and over
fewer columns step by step). Built the same day, meeting and initiative
boards alike; UAT-RIT-003 step 2. **Passed on dev** (Ben, 2026-12-29,
build `v0.113.0-7-g83f6d055`: "Pass next"; steps not stated one by one,
so the phone and an initiative's board are not known to have been seen).

**Finding B (Ben, 2026-12-29): "the actions tab doesn't readly refresh -
you have to reload the whole app?"** True, and not from this build. The
hub reads a person's actions when it is opened (so also on coming Home
from a board) and after a change made in the SAME window
(`ltk-actions-changed`). Nothing reads them when the Actions tab is
fronted (`tabFronted("actions")` has no listener), when the person comes
back to the window, or as time passes, and there is no button.
**Decided: refresh when you come back** (Ben, 2026-12-29, over a ⟳ button
and over a read every minute). Built the same day: `actions/comeBack.ts`,
UAT-ACT-029. A press of Actions or My day reads at once; a return to the
window at most every 30 seconds; never while something is being written.
Home's bundle went 1 kB over its ceiling with it; the ceiling was not
raised: the hub's old Settings page, hidden since v2 and reachable by
nobody, was deleted instead (`controls/LeanHub`).
On dev as v0.113.0-11-ga4ae000c ("App pushed successfully"), put to Ben
2026-12-29: PASSED ("Pass next"; steps not stated one by one).
**Two decisions with that pass (Ben, 2026-12-29):** (1) "any tab change
does refresh, but in a way that looks for changes in background then
updates vs full reload"; (2) "we shouldn't impose arbitrary limits on
KB, though we should look for all potential to optimise".
(1) BUILT 2026-12-29: `keepFresh.ts`, a cheap look at each table and a
read of only what moved, on every tab, "Awaiting your endorsement"
included; architecture, "Reading again when the person comes back", has
the table of what each tab looks at and what still waits for Home to be
opened. UAT-PRI-078, UAT-DOC-158, UAT-RIT-063. Seen in the harness on
all seven tabs (`hub.html`, with a stand-in SharePoint). NOT seen hosted:
that the Dataverse connector honours `count: true`, and that SharePoint's
library dates move on an approval. On dev as v0.113.0-14-ge16346c6 ("App
pushed successfully"), put to Ben 2026-12-29: PASSED ("Pass
next"; steps not stated one by one, so an approval moving a library's
date is not known to have been seen). Found and mended with it: pressing a
tab sent its lists back to the top.
(2) BUILT the same day: the eight ceilings of `chunk-report.mjs` are
gone. It prints sizes and what has grown most, and refuses only help
folded into another chunk. The speed findings below are where the
savings are, and are for Ben to choose from.

**The review's other findings, NOT decided, in the order proposed:**

- *Speed.* 7, a board downloads every past meeting's cards and uses one
  meeting's; 8, a board's five reads run one after another; 9, the hub's
  three waits, and every initiative's actions read twice; 10, opening
  and closing a meeting works card by card; 11, a card's edit is saved
  twice; 12, Documents loads twice; 13, the document tasks' answer is
  thrown away. A load time readout on the hub and boards comes first, so
  production can be measured.
- *Phone.* 15, Priorities and Documents stack their filters; 16, a
  priority popup's pillar chip sits under its buttons; 17, the complete
  circle is 24 px; 18, a swipe on the kanban moves cards.
- *Use.* 19, lists jump to the top after a tick; 20, tiles, marks and
  register rows cannot be reached by keyboard. "Fewer steps" is planned
  work and is walked first.
- *Noticed while building:* an edit made within about half a second of
  closing the browser is lost, since nothing saves when the app is
  hidden.

**Checked against the code 2026-12-29, before the next work** (Ben:
"let's move to the next work"). By reading, not measured again:

| Finding | Today |
|---|---|
| 7, 8 | Done in step 1 of the data review |
| 9 | Stands: after its first round the hub reads priorities' names, processes, sites' process roots and protected times one after another; the endorser's queue reads every initiative's actions, then asks about each waiting one in turn |
| 10 | Stands: `seedInstanceRows` and `closeInstance` go card by card, up to three requests a card; `renderBoard` closes stale meetings BEFORE it draws |
| 11 | Stands: `saver.ts` saves 400 ms after the edit, and again 400 ms after the card's picture, which is drawn 400 ms after the edit |
| 12 | Half: a second load still waits for the first to end (`pendingReset`). What starts it at opening is to be found in the harness |
| 13 | Stands: the panel asks SharePoint again although the count has just read the same rows |
| 15, 16, 17, 18 | Stand (15 and 16 seen on 25 December, their code not changed since) |
| 19 | The hub is mended. Documents still jumps where one row changes (`setRows` in `listView.ts`, `docsTiles.ts`) |
| 20 | Stands for tiles, marks and register rows |
| Document links | The work link is mended; the document-only link (`docSolo.ts`) still asks for every available column |

**Group A approved as one set** (2026-12-29, Ben: "Yes, approve the ten fixes
and the readout"): starting a meeting (10), stale meetings closed after
the board shows (10), the hub's reads together (9), one save an edit (11),
a save as the app is hidden, Documents loads once (12), the task list
kept (13), the document-only link's columns, no jump in Documents (19), a
priority's pillar chip on a phone (16); and first the load readout on the
hub and boards, for super admins. **Group B is walked one at a time, and
nothing is built until it is decided; then one push and one test round.**

| # | Group B | Decided |
|---|---|---|
| 1 | Phone filters on Priorities and Documents (15) | **Folded into one line** (Ben, 2026-12-29: "Fold them all into one line", over keeping the organisation out, and leaving it). The line names what is in view ("Weipa · 2026 · Active · All pillars"), a press opens today's selects in place and folds them again; folded on every arrival. The search box and "Field interfaces" stay in view in Documents. Phone only |
| 2 | The complete circle on touch (17) | **Same circle, bigger touch area** (Ben, 2026-12-29: "Choice 1", over a circle drawn at 36 px, and leaving it). Up to about 10 px around it counts as a tick, on any device with a touch screen (`any-pointer: coarse`); neighbouring areas never overlap |
| 3 | A swipe on the kanban (18) | **Hold, then drag** (Ben, 2026-12-29: "Hold, then drag", over a grip on each card, and an Undo line after a move). By touch a card lifts after about a third of a second and a plain swipe scrolls; a mouse and a quick tap are as before. The plan's columns (`plan/planView.ts`) with it. A phone shows the list, so tablets and room screens. Needs a real hand on a real touch screen |
| 4 | Tiles, marks and register rows by keyboard (20) | **Cards and rows only** (Ben, 2026-12-29: "Choice 2", over marks as well, and leaving it): a board's card and a register row are a Tab stop and Enter opens them, by the initiative row's rule. Marks still need a mouse or a finger: left out, said to him |
| 5 | "Raise and add another", quick due dates | **Both** (Ben, 2026-12-29: "Both, add another and quick due dates"). A second button beside Raise saves and leaves a fresh form: the due date and the link stay, the words and Who are cleared (nobody is given an action by a name left in). Today, 1 week and Next meeting on the line under Start and Due; Next meeting only from a meeting's board, the ritual's next planned one. Raising only, never an edit |
| 6 | Back to the list after saving one of a card's actions | **Always back to where it was opened** (Ben, 2026-12-29: "Choice 1", over only after a save, and mending the lost words alone). Save or Close of an action opened or raised from a card's list shows the list again, up to date. Found on the way: in 5 Whys and the agenda the actions sit inside the cause's or item's form, and pressing one dropped the words typed in that form without a warning; the form comes back with them. A card with no actions still goes straight to the raise form and back to the card. The kanban, the hub and the plan are unchanged |

**Both groups are BUILT** (2026-12-29), seen in the harness; not yet
tested by Ben. Found while building and mended with it: nine cards had
each written their own list of a thing's actions (now one,
`actionList`); a board's card in focus had no ring that could be seen; a
dialog replaced by another left its key listener behind and swallowed
Escape; an action raised on a problem that was refused by Dataverse said
nothing. The quick dates carry the word "Due", since they stand under
Start as well, and the next form's title counts what was raised. Hold
then drag needs a real finger: NOT seen by me.

On dev as v0.114.0-29-g90dc0f61 ("App pushed successfully"). The one test
round for groups A and B:

| Test | What | Result |
|---|---|---|
| 1 | Several actions in a row, quick due dates (UAT-ACT-031) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one). Raising in a row on a problem and on a priority was not put to him: NOT tested hosted |
| 2 | Back to a card's list or form, its words kept (UAT-RIT-075) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one, nor whether an Agenda card was there for step 7). The other cards with such a list (Skills matrix, Benefit and effort, Fault tree, Risk matrix, Heatmap) were not put to him: NOT tested hosted |
| 3 | A meeting's cards start with the right content (UAT-RIT-073) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 4 | An old meeting closes behind the board (UAT-RIT-072) | **NOT TESTED on dev**, to production at Ben's word (2026-12-29: "Leave for prod.") |
| 5 | Documents opens once and keeps your place; Document tasks at once (UAT-DOC-159, 160) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 6 | One line of filters on a phone (UAT-PRI-079, UAT-DOC-016) | Passed 2026-12-29 on his phone (Ben: "Pass on my phone, next"; steps not stated one by one) |
| 7 | An edit kept when a phone puts the app away (UAT-RIT-074) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 8 | By finger: the circle, hold then drag (UAT-ACT-032) | **NOT TESTED on dev**, to production at Ben's word (2026-12-29: "For this test, test in prod."). His comment with it, "at low phone width - the tabs at the top are difficult to test": four of the hub's seven tabs fitted and nothing showed there were more. **Two rows, every tab on show** (Ben, 2026-12-29, over a menu button at the end, and a fade with an arrow); UAT-ACT-033 |
| 8b | Every tab on show on a phone (UAT-ACT-033) | on dev as v0.114.0-39-ga5577386 ("App pushed successfully"); Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 9 | Cards and register rows by keyboard (UAT-RIT-076, UAT-DOC-162) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 10 | A scanned document link; the load readout (UAT-DOC-161, UAT-SET-046) | put to Ben 2026-12-29. SET-046 steps 1 to 3 seen in the two lists he pasted from dev (v0.114.0-39): Home 0.4 s (nine reads, the longest his 23 actions at 0.4), a ritual's board 0.6 s (seven reads, none over 0.2; 34 meetings, 7 shared cards). The document link and no figure under View as: Ben, "Pass, both worked". **Passed 2026-12-29. THE WALK IS CLOSED**: eight of the ten and the extra one passed; tests 4 and 8 to production unseen |

**The review of the Dataverse reads and the schema (Ben, 2026-12-29:
"identify any inefficiencys in data pulls and also database schemas that
could be improved"). NOTHING DECIDED.** The release is held for it.
Measured in the harness by a recorder over the stand-in Dataverse, on a
MODELLED site (9 settings rows, 62 boards, one meeting with 52 past
records of 8 cards at 19 kB a card); production's own sizes are not known.

| Opening | Requests | One after another | Data |
|---|---|---|---|
| A meeting with a year of history | 10 | 7 turns | 9.4 MB, 7.9 of it cards of past meetings |
| Home | 15 | 3 turns | 1.5 MB |
| Priorities | 23, 11 of them site settings | 5 turns | 2.9 MB, 2.1 of it site settings |
| Improvement | 17, 7 of them site settings | 1 turn | 2.3 MB, 1.4 of it site settings |

- *Faults.* F1, `createInstance` never looks whether the meeting was
  started since the board was opened: two people make two records. F2,
  `saveManifest`, `saveInstanceManifest`, `closeInstance` and the other
  bare `update` calls in `store/boards.ts` and `store/instances.ts` do not
  look at a refusal, and the board editor then says "saved". F3, a
  meeting's own layout holds 100,000 characters and a board's 1,048,576:
  a large board's layout is refused at close, unsaid by F2, and that
  meeting later draws from the board as it is then.
- *Reads.* R1, `rowsForBoard` takes every past meeting's cards (finding 7
  of the earlier review), and so do link cards and roll-ups on their
  source. R2, 25 of the 28 settings reads in `config.ts` take whole
  rows, all but three uncached, with the logo, health and help words. R3, most store reads
  name no columns; the SDK always asks for every annotation too. R4,
  `loadMetricLasts` asks about two requests a metric (from the code; the
  harness fakes readings): `loadOwnMetricLasts` already does it in two for
  all. R5, `listBoards` brings every layout. R6, a board's default
  pictures (309 kB) are read at each opening. R7, `actionsForViewer`,
  `actionsForInitiatives` and `actionsForBoard` bring completed actions
  for ever.
- *Schema.* S1, a person's actions are found by `contains` on two long
  text columns, which Microsoft names as an anti-pattern it may throttle:
  a small table of action and person. S2, the columns the app filters by
  (an action's board, instance, initiative and raiser; a card's and a
  record's board) have no key, so no index is declared; a composite key
  ending in the row's own id gives one. `deploy-schema.mjs` makes one key
  a table. S3, no key stops a second record of one meeting or a second row
  of one card. S4, a ritual's settings hold 10,000 characters, about 100
  people by hand; `ben_preferences` 4,000 shared by every area. S5, never
  read: `ben_ltkboardinstance.ben_settingsjson` (a copy with every
  record), `ben_ltkactionfile`, `ben_targetlibrary`, `ben_valuesource`.
- *Proposed order.* 1, F1 to F3 and R1, R2, R4, R6 (app only, but F3's
  column); 2, the schema S1 to S3 with their backfill; 3, the rest.
- **STEP 1 BUILT 2026-12-29** (Ben: "Yes, build step 1 and put it on
  dev"). The same harness after it: a meeting opens on 10 requests, 5
  turns and 0.47 MB, 0.31 of it the default pictures, which come once a
  sitting; Priorities 15 requests, 3 of them settings; Improvement 11, 1
  of them settings. Metrics: twenty places a request (45 metrics: 6, not
  90, by test; readings are faked in the harness). Four reads a board
  opens with are asked for together, a part of finding 8. The next
  release is SOLUTION-CARRYING: `ben_ltkboardinstance.ben_manifestjson`
  widened to 1,048,576 (deployed to dev 2026-12-29; a column is widened
  only where `data/schema.mjs` says `widen: true`, and the first deploy
  passed it by without a word). On dev as v0.113.0-24-g0b02e2f1 ("App
  pushed successfully").
- *What F1 leaves, for S3:* two presses within the same second or so
  still make two records; and a person who opens a meeting while a
  colleague's press is still making its cards sees some of them missing
  until the board is opened again.
- *Seen while building, NOT done:* other writes whose refusal is not
  looked at: an initiative's event (`store/initiatives.ts`), a priority's
  event, a renamed site in a template, a watcher or message on an issue.
  A press on the top edge of a schedule row lights it and does nothing.

| # | Test | Result |
|---|---|---|
| 1 | A meeting's board and a past meeting (UAT-RIT-064) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 2 | Two people start one meeting (UAT-RIT-065) | NOT TESTED on dev; to production unseen (Ben 2026-12-29: "Test in prod"). Seen only in the harness, with a colleague's record put in by hand |
| 3 | A board's layout, saved and refused (UAT-RIT-066) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 4 | A linked card and a roll-up (UAT-RIT-067) | Passed 2026-12-29 (Ben: "Pass next"; which of the two not stated) |
| 5 | A setting changed is seen on the other tabs (UAT-SET-045) | Passed 2026-12-29 (Ben: "Pass next"; steps not stated one by one) |
| 6 | Metrics read as before (UAT-IMP-047) | Passed 2026-12-29 (Ben: "Pass"; which kinds of metric were on dev not stated). THE WALK IS CLOSED: five passed, test 2 to production unseen |

## Released in v0.113.0 (2026-12-24)

**The hub's Actions tab and the personal plan, the 2026-12-24 issue
round** (18 reports, `issue-review-2026-12-24.md`) **and one Power BI
sign-in for a board.** SOLUTION-CARRYING: three columns. What it
carried is in `release-record.md`. What it LEFT:

- **Owed by Ben in production, FIRST, because nobody has seen them
  work:** a record's properties (issue 8), on ONE record before bulk
  change is used; the ingestion tasks popup (issue 11); the Power BI
  reload, from a browser closed and reopened. If any fails, its row in
  `issue-resolutions-2026-12-24.csv` is NOT imported as Resolved.
- **Owed by Ben in production, the rest:** import the managed solution
  first; "Lock every older build" after the app is installed; import
  the resolution file.
- **To do:** the probe of the window's focus in the player, which
  decides whether a Power BI prompt that appears by itself is built
  (below).
- **Offered and open:** a link to ONE past occurrence of a meeting, on
  each occurrence's own ⋮ (the board's link is now the ritual's); a
  prompt when a priority is past its planned end; renaming a record;
  bulk change by a record's owner.
- **Not tested, for want of a second account or a phone:** listed in
  `release-record.md` under v0.113.0.
- **Known limits:** in an Advanced winning conditions card moved to
  its board's site, a roster's row is removed and ticked again. A
  card's stored pillar keeps the company's name. The one automatic
  Power BI reload is used once in a sitting. "Complete…" stays in the
  ⋮ on a phone.
- **Still owed from earlier releases:** tests 11 and 12 of the
  2026-12-21 round (ask to link) in production; the import of the
  2026-12-21 and 2026-12-22 resolution files; `LeanBoardBase` in the
  canvas app. **Still on hold from the 2026-12-17 round:** issues 10
  and 2.

## Record, released in v0.113.0: the hub's Actions tab and the personal plan (Ben, 2026-12-23 and 24)

Three questions from Ben, answered from the code, then walked one
decision a message. Planned work: every item is decided before any of
it is built.

| # | Item | What the code showed | Decision |
|---|------|----------------------|----------|
| 1 | The "Add an action…" line on the Actions tab | `renderActionComposer` (`controls/LeanHub/editor.ts`) writes the typed words to `issue` and leaves `description` (the Action) empty; Due is optional; key `hub-<id>` where the top bar's dialog writes `hub:<id>` (both read as Personal). Every other surface puts the words in Action. | **Keep the line; the words go to Action; Due is required, as everywhere else** (Ben, 2026-12-23, over the recommendation to leave Due optional). Actions already added by the line keep their words in Issue; every row falls back to it, so they still read. |
| 2 | The hub's action rows against the cards elsewhere | The hub draws its own row (`renderActionRow`): a checkbox with no undo, the support flag as plain text, relative due words, the lock mark. Eleven cards and the Gantt use `actionRow` (`shared/ui/actionUi.ts`). The hub's tick marks the part of the PERSON IN SCOPE; the shared circle marks the viewer's own. A stored picture must never hold relative due words. | **The hub uses the shared row as it is** (Ben, 2026-12-23, over the recommendation to keep the relative due words as a hub-only option and add the lock mark to the row). Accepted with it: the hub shows "Due yyyy-mm-dd" and no lock mark; the circle marks the VIEWER'S own part and completes a one-person action, in every scope, so nobody ticks another person's part of a shared action from their list; organisation scope gains the circle. Held either way: "Supporting" rows keep no tick; the groups, filter chips and the "Done" disclosure stay. |
| 3 | A personal plan (GTD / ZTD) | Nothing on the action changes. Needs a column on the person's row (preferences is 4,000 characters), so a schema-carrying release; an action with no plan entry is the inbox. | **Walked after items 1 and 2 are seen** (Ben, 2026-12-23: "Build items 1 and 2 now, walk the plan after"). About six decisions: the lists, a personal "do on" day, contexts, the ZTD daily limit, My day, the phone. |

**Items 1 and 2 built 2026-12-23** (UAT-ACT-025, `hubActionRow.test.ts`).
Seen in the app's demo mode, by real presses: the add line (greyed Add,
Enter with no date marks the date box, an action added under Personal
with its words in Action), the circle and "Completed. Undo", the dialog
from a row, My day, a phone's width. Decided while building, none asked:
the shared row gained `noCircle` (the hub's "Supporting" and "Awaiting
your endorsement" rows had no tick and keep none); its Issue heading
shows only over an action's own words (an old quick-added action read
its words twice); the add line's key became `hub:<id>`, the top bar's;
on a phone the hub keeps the pencil on the second line. NOT seen: a
shared action's own part (demo mode knows no viewer), another person's
scope, organisation scope, anything hosted. Open, not asked for: the
boards' own rows on a phone can drop the pencil to a third line (the
hub's rule is the hub's alone).

**Items 1 and 2 answered "Pass" on dev** (Ben, 2026-12-23, build
`v0.112.0-4-gd398eec4`; he did not say which of the six steps he
reached, so the shared part, another person's scope and organisation
scope are recorded as not stated). The walk of the personal plan
follows, one decision a message.

**The personal plan: the walk** (planned work, every item decided
before any of it is built). Ben's frame, 2026-12-24: "definitely … a GTD
framework (not ZTD)", and "this is a personal view of how they are
working to get actions done" — so nothing on the action changes and
nobody else sees a person's plan. Found before the walk: each person
already has a row of their own (`ben_ltkuserprefs`, where `ben_helpseen`
is kept) that the hub reads at start (`userPrefsAndHelp`), so a plan
column there costs no extra read. Already in LeanBoard, so not lists of
the plan: GTD's calendar (My day: Late, Due today, Due this week) and
its projects (the "By source" groups).

| # | Decision | Ben's answer |
|---|----------|--------------|
| P1 | Which lists | **Four, GTD's own, fixed and the same for everyone: Inbox (any action not yet placed; nothing stored), Next, Waiting for, Someday / Maybe. No Today list** (2026-12-24). First answered "Choice 1" to five lists with a Today; then corrected to GTD, which has no daily list. The ZTD daily limit is dropped with it. The stored value is a list's key, so own lists could come later. |
| P2 | Contexts | **Each person's own** (2026-12-24), from a short suggested set they can change. An action has one context or none; Next is grouped by them, with "No context" for the rest; a context is stored by its own key, so a rename touches no action; deleting one sends its actions to "No context", never off the plan. |
| P3 | A personal "not before" day (GTD's tickler) | **Yes, kept in the plan only** (2026-12-24). The action leaves Next for a closed "Not before · n" line and returns on its day to the list it came from. An action overdue or due today ALWAYS shows, whatever day was set: a personal day never hides late work. The action's own Due and Start are not touched (Start draws its bar on the Gantt). |
| P4 | "Waiting for" and the actions a person raised for others | **What the person places there, plus a separate closed line under it, "Raised by you, held by others · n"** (2026-12-24). Found from `ben_createdby` (already stamped on every action, `stampVisibility`), read only when the line is opened, nothing stored; its rows have no circle, show who holds the action and its due date, and open it. Kept apart because "raised by" is whoever typed the action, and a meeting's leader types many they do not wait on. A "track this" mark on single ones was offered as a later addition. |
| P5 | The weekly review | **A line and a count** (2026-12-24): the Inbox count on the plan, and "Last reviewed … " with a "Reviewed" button; one date stored in the plan. No guided walk (offered; the largest single piece; can be built on this later). The reminder is on screen only, never a message, and shows in grey, not a status colour. |
| P6 | How the plan is shown and an action is placed (widened from "the phone") | **Columns, over the recommendation of one page of groups** (2026-12-24): "I like the four columns, with most detail on the Inbox and next, and a simple card on Waiting For / Not Before / Someday. On a mobile, have the second layout." So: a detailed card in Inbox and Next, a simple card in the other three, drag between columns, and the one page of groups where the columns do not fit. Found in the code: the boards' kanban card is private to `controls/ActionBoard/editor.ts` (`renderKanbanCard`), so a detailed card that looks like theirs means lifting it into `shared/ui`, not copying it. "Not before" is a column of its own: **five across, Inbox and Next wide, then Waiting for, Not before and Someday / Maybe as three narrow columns** (2026-12-24, "Option 1"); where the pane is too narrow for five, by its own measured width, the page of groups. A small menu on each card sets its context and its "not before" day and moves it, for touch and for the narrow layout; dropping a card on "Not before" asks for the day. Left out of this version, said to Ben: placing several actions at once. |

**The walk of the personal plan is complete (P1 to P6, 2026-12-24).**
Rules I am settling myself while building, each to be said to Ben in
the build-order message: the plan holds the open actions ASSIGNED to
the person whose own part is not done (not what they support); an entry
is dropped once its action has been closed for a day, or is no longer
theirs; the add line stays above the plan and what it adds lands in the
Inbox; contexts start from "At desk", "On the floor", "In a meeting",
"On a call"; the grouping last chosen is remembered; the count on
"Raised by you, held by others" shows once the line has been opened
(it is the read); the plan is read when "My plan" is opened, one narrow
read, not at the hub's start (I had told Ben it would cost no read).

**The personal plan is BUILT (2026-12-24), not released.** Its one new
column, `ben_ltkuserprefs.ben_plan`, was deployed to dev on Ben's
sign-in (the deploy log reads "column ben_ltkuserprefs.ben_plan
created", "schema deploy complete") and the app's types regenerated; so
THE NEXT RELEASE CARRIES SCHEMA: production imports the managed
solution first, then installs the app. Green at the commit: both
typechecks, seven gates, 2,806 tests (48 of them the plan's:
`planModel.test.ts`, `planWiring.test.ts`); UAT-ACT-026 and 027. Seen in the app's
demo mode by real presses and drags, the plan kept in memory: the five
columns at 1,440 px, a drag from Inbox onto a context under Next and
onto other columns, the drop on "Not before" and its day box, a late
action staying on show with its day noted, the card menu, the add line
landing in the Inbox, the contexts editor (remove, add, Save), the
"Raised by you" line with a row, "Reviewed", the page of groups at
820 px and at a phone's width, and the board's own kanban still
dragging after its card was lifted into `shared/ui/actionCard.ts`. NOT
seen: anything saved to Dataverse, the plan after a reload, a second
window, another person's view of a planned action, a real "raised by
you" read, touch. Found and mended on the way: on a phone the hub's
chip row was squeezed to a sliver once the list under it was long
(`flex: none`); the hub's session copy of the preferences did not keep
a choice made in the sitting; a card repeated an issue-only action's
words (the row's rule, now the card's too, on every board). Decided
while building, none asked: five columns need 1,000 px of the view's
own width (a 1,024 px window gets the page of groups); a context is
dropped onto under Next, and its chip shows only on a card that is not
under its heading; the contexts editor is a popup with Save and Cancel;
at most 12 contexts of 24 characters; the day box says when a late
action will stay on show.
THE SHELL CHUNK STANDS 75 BYTES UNDER ITS CEILING (27,594 of 27,669).
The plan first put it 41 bytes over without touching `main.ts`: the
shell carries the name of every chunk in its preload list, and the plan
had made three (its view, its store, and the person-row service, which
two chunks then shared). It is one chunk now (`plan/entry.ts`), and
`store/plan.ts` reaches the service through `store/config.ts`. The next
new chunk of any kind will need the shell's ceiling looked at.

**On dev as `v0.112.0-14-gbef9cb29`** (2026-12-24; the push log reads
"push-gate: OK", "App pushed successfully"). The test walk follows, one
test a message:

| # | Test | Result |
|---|------|--------|
| 1 | The columns and placing an action, hosted: the five columns, a drag to a context, to the Next heading, to Waiting for and to Someday / Maybe, a context changed from the card's menu, the add line landing in Inbox (UAT-ACT-026 steps 1 to 4) | **Pass** (Ben, 2026-12-24, build `v0.112.0-14-gbef9cb29`; steps not stated one by one), with a remark: "It was a little hard to drag into the context boxes." Cause read in the code and seen in demo mode: an empty context was only its heading, a strip about 25 px high, and the 6 px between two boxes belonged to the column, so a near miss landed under "No context". Mended the same day: while a card is carried every context opens to a dashed box 52 px high (`app-plan-dragon`) and a context's box takes the gap beside it (`slack`). Seen in demo mode by a real drag: a card dropped where "In a meeting" stands only once the boxes are open landed under it. Not seen hosted; on dev as `v0.112.0-17-g0eb864a1` (push log: "App pushed successfully"), in front of Ben with test 2 |
| 2 | The plan survives, and a card still works as a card, hosted: the tab opening on "My plan" with every action where it was left, a drag onto an empty context with the open targets, the circle and Undo, the dialog from a card's words, close and reopen (UAT-ACT-026 steps 5 to 7) | **Pass** (Ben, 2026-12-24, build `v0.112.0-17-g0eb864a1`; steps not stated one by one; his picture shows two actions under contexts and "Reviewed today"; he did not say whether the drag is now easy enough), with a remark and two pictures: "the UI layout at the top is kind of janky". Read in the pictures and the code: four rows of controls, the grouping chips alone at the far right of a row of their own in "My plan", the add line running the whole width of the window there, "Contexts…" alone at the far right of the next row, and the chips and the Add button jumping across the tab between "By source" (a list 760 px wide) and "My plan" (the whole width). Mended the same day: the grouping sits in the scope bar beside whose actions these are, the add line keeps the list's width in both views, and the plan's "Reviewed" and "Contexts…" sit together at the left: three rows, none of which moves between views. On a phone the grouping takes the bar's second line; before, it was at the end of the filter row, scrolled out of sight. Seen in demo mode at 1,440 px in both views and in the organisation scope, and at phone width in both views. Not seen hosted; on dev as `v0.112.0-19-gca26cb1a` (push log: "App pushed successfully"), in front of Ben with test 3 |
| 3 | The contexts editor and the tidied top, hosted: the three rows holding their place between "By source" and "My plan", a context renamed, "Workshop" added, one removed that an action carries, one dragged by its grip, Save; a name already in the list refused, Cancel (UAT-ACT-027 steps 1 and 2) | **Pass** (Ben, 2026-12-24, build `v0.112.0-19-gca26cb1a`: "Pass next"; steps not stated one by one; asked whether the top now reads right and whether the drag into a context is easy enough, he raised nothing more) |
| 4 | The "not before" day and a late action staying on show, hosted (UAT-ACT-027 steps 3 to 5) | **OPEN, not passed** (Ben, 2026-12-24, build `v0.112.0-19-gca26cb1a`): "I did this, dragging an action from next, but it just stayed in next?" Which action, its due date and whether the day box was answered are not stated. Not reproduced: in demo mode an action due 2027-01-25, placed under "At desk", dragged onto Not before and given 2027-01-07 by a real drag and a real press of Set, moved to Not before reading "Back 7 Jan 2027". The rules (`pressing`, `putAway`, `setNotBefore`, `tidy`), the day box and the store's write were read again and nothing that differs when hosted was found. One case stays in its list BY DESIGN (P3): an action late or due today, which keeps its place and carries a "Not before" chip, and the day box says so in a grey line. His picture of test 2 shows one such action under Next (due 2026-12-18). Asked which it was; nothing changed in the code until he answers. **Answered: "It was late"** (Ben, 2026-12-24), the first of three choices, which carried the recommendation: a late action is not offered "Not before" at all. So the plan did what P3 decided, and the fault was in offering a step that changes nothing a person can see. Built the same day: the Not before column does not light for an action late or due today, a drop on it changes nothing and a line above the columns says why, and the menu's "Not before…" is greyed with the same reason; the day box's grey line, now unreachable, is removed. An action given a day before it became late still carries its chip and "Clear the day". Seen in demo mode by a real drag and a real press of the ⋮. P3 itself is unchanged. On dev as `v0.112.0-23-g92d76299` (push log: "App pushed successfully"); test 4 goes to Ben again on that build |
| 4, second run | The same, on the changed build: an action due after today put away until a day and brought back with "Clear the day"; a late action refused at the Not before column with the line that says why; its menu row greyed (UAT-ACT-027 steps 3 to 5) | **Pass** (Ben, 2026-12-24, build `v0.112.0-23-g92d76299`: "Pass next"; steps not stated one by one) |
| 5 | The review line and "Raised by you, held by others", hosted: "Reviewed" and the line after it, the closed line with no count until pressed, its rows with who holds each and no circle, the action raised and held by himself left out, a row opening the dialog (UAT-ACT-027 steps 6 and 7) | **Pass** (Ben, 2026-12-24, build `v0.112.0-23-g92d76299`: "Pass next"; steps not stated one by one). **NOT tested:** "A weekly review is due" with its grey dot seven days after a review (it cannot be reached in a day; its rule, `reviewLine`, is held by the unit tests), and whether he had an action raised and held by himself to see left out |
| 6 | The plan where five columns do not fit, hosted: the page of groups at about 800 px (Inbox, Next under the contexts, Waiting for, the closed lines "Not before · n" and "Someday / Maybe · n"), the button at a row's end opening the card's menu, the phone width with the button under its row and the grouping chips on a line of their own (UAT-ACT-027 step 8) | **Pass** (Ben, 2026-12-24, build `v0.112.0-23-g92d76299`: "Pass next"; steps not stated one by one). **NOT stated:** whether a phone was used or a narrowed desktop window; a phone itself, and touch, are recorded as not tested |
| 7 | What another person sees of the plan, hosted: under "View as user", the chips on that person's own list, no "My plan" offered on Ben's list, a placed action's dialog and history showing nothing of the placing (UAT-ACT-026 step 8) | **Pass** (Ben, 2026-12-24, build `v0.112.0-23-g92d76299`: "Pass next"; steps not stated one by one). **NOT stated:** whether he used "View as user" and what step 2 showed under it (I had not read how the hub's Actions tab behaves under View as, and said so). **NOT tested:** a second SIGN-IN: dev has one account, so two real people side by side go out unseen. The privacy is app-level; the row stays readable in Dataverse |
| 8 | The boards unchanged after the card was lifted out of the kanban, hosted: a kanban card's parts, a drag between columns, the circle and Undo, an issue-only action reading once on the kanban and as a row | **Pass** (Ben, 2026-12-24, build `v0.112.0-23-g92d76299`: "Pass, before the release, there's a round of issues/ideas."; steps not stated one by one; whether he had an issue-only action for step 5 is NOT stated) |

**The walk closed 2026-12-24 12:4x: eight tests, all passed, test 4 on its second run.** Mended on the way: the context drop targets (test 1), the top of the Actions tab (test 2), a late action no longer offered a "not before" day (test 4). Out unseen: the review falling due after seven days, a phone and touch, a second sign-in, anything under "View as" that Ben did not state. NOT released: Ben holds the release for the 2026-12-24 issue round ("before the release, there's a round of issues/ideas"). The next release carries schema (`ben_plan`).

## Record, released in v0.113.0: one Power BI sign-in for a board (Ben, 2026-12-24)

Ben handed over a brief written in another session
(`leanboard-powerbi-single-sign-in.md`, his Downloads; checked there
against `79407009`): from a fresh browser every Power BI card asks for
its own sign-in, and he wants one. He likes an automatic prompt and has
not reviewed the brief's detail.

**The brief's code claims, checked here 2026-12-24, all hold:**
`watchTileForPreload` (`screens/board.ts`) loads every embed soon after
the board opens, each on its own sign-in page; `acquireFrame`
(`embedFrames.ts`) never reloads a frame whose URL is unchanged, so a
sign-in on one card changes nothing on the others; leaving the board
and edit routes releases the frames (`main.ts`), which is why Home and
back mends it (confirmed live by Ben); `EmbedView.refresh`
(`controls/EmbedCard/editor.ts`) returns at once for a host's frame, so
⟳ does nothing on a board's card. Tiles on the wall are inert, so the
one sign-in is made in a card's focus view.

**What the brief proposes:** hold every Power BI frame but one, show a
panel with that one live inside it, watch the window's focus to guess
when the sign-in popup closed, then release the rest; a per-tab flag;
"Reload Power BI cards". Its own table says the guess is unproven in
the player, and this file's standing lesson is never to build a "did
it render" signal on a cross-origin frame.

**Put to Ben as one decision, with a smaller road beside it:** mend ⟳;
a deliberate "Reload Power BI reports" in the board's ⋮; and on coming
back to the board from a Power BI card, reload ONCE the Power BI frames
nobody has opened in this sitting (nothing of a person's is in them to
lose). No panel, no hold, no guess that can be wrong in a way that
costs anything.

**Decided (Ben, 2026-12-24): "Option 3"**, the recommendation: the
smaller road now, and a probe for the panel later. Options weighed: 1
reload, no panel (fits P7, P5 and P4; gives up the automatic prompt);
2 the brief's panel (fits P1 when it works, strains P5 and P7); 3 the
first now and a probe for the second (fits P7 and P8); 4 only ⟳.

**Built 2026-12-24:** `app/src/embedReload.ts` (`createReloader`, pure
over any list of frames; the live ones are read off the page by the key
each host carries, so `embedFrames.ts` in the shell is untouched);
`screens/cardEditor.ts` tells it when a Power BI card opens, BEFORE the
frame is acquired; `screens/board.ts` asks once as a board is drawn;
"⟳ Reload Power BI reports" in a meeting's ⋮ and an initiative board's,
only where a Power BI frame is alive; `controls/EmbedCard/editor.ts`
`setExternalRefresh`, wired in `cardRegistry.ts`, so ⟳ works on a
host's frame. Tests: `embedReload.test.ts` (14). UAT-RIT-061.

**Rules settled while building:** the automatic reload is used ONCE in
a sitting, at the first of two moments: back on the board, or opening a
second Power BI card (that card's own stale frame reloads as it opens).
A frame not yet made loads fresh and is left alone. An embed that is
not Power BI is never reloaded by itself.

**What it costs, said to Ben:** a person already signed in sees the
unopened Power BI tiles repaint once, the first time they come back
from a Power BI card. A sign-in made on a LATER card visit is not
followed by a reload: the deliberate entry is for that.

**Seen (browser, real frames in the pool):** each frame loads once;
the pool still does not reload an unchanged address; ⟳'s road takes one
frame from one load to two and leaves the other; a frame that is not
Power BI is not counted or reloaded by the deliberate press. **NOT
seen:** a Power BI frame, a sign-in, or anything hosted. That a
reloaded frame comes up signed in rests on Ben's Home-and-back finding
by another route.

**On dev 2026-12-24** as v0.112.0-84-g58baa178 ("App pushed
successfully"; the shell 27,598 bytes, no new chunk: the entry for an
initiative board's ⋮ is handed in by its board, because importing the
reloader there made a chunk of its own and its name cost the shell 44
bytes). Put to Ben as one test. **NOT tested on dev** (Ben,
2026-12-24: "Test in prod, cut the release"): nothing of it has been
seen with a Power BI frame, a sign-in, or hosted.

**No longer needed (2026-12-31, the panel asks by a press): the probe (option 3's second half):** in the player, measure
whether the window's focus says when Power BI's sign-in popup closes
(`document.activeElement` on the frame, then `document.hasFocus()`
false and true again), for BOTH answers: a popup, and a switch to
another window. Only a reliable signal earns a prompt that appears by
itself.

**A second road, put to Ben 2026-12-31, nothing built or proven:** a "Sign in
to Power BI" button opens Power BI in a window LeanBoard opened itself, so
its closing may be read off the window (`presentWindow.ts` keeps such a
handle) with no guess from focus, and the reports then reload. It rests on
two unknowns: whether a sign-in in Power BI's own window signs the cards in
(to try by hand, no build: sign in at app.powerbi.com in another tab, then
"Reload Power BI reports"), and whether the handle still tells after
Microsoft's sign-in pages have been through that window.
**RULED OUT by Ben's test in production, 2026-12-31:** signed in at
app.powerbi.com in another tab, then "Reload Power BI reports": "The cards
still ask." A sign-in has to be made INSIDE a card. (The handle would have
told: neither page enforces an opener policy; login.microsoftonline.com
trials one, report-only.) So the prompt is the brief's panel: one live report
in it, the rest held, and a button the person presses when signed in, so that
nothing rests on the focus guess. NEXT: Ben to confirm the reload that is
built, by signing in on ONE card and going back to the board (UAT-RIT-061
step 2); the panel stands on it.
**CONFIRMED by Ben in production, 2026-12-31** ("Yes, the other reports
appear, build the panel"): UAT-RIT-061 step 2 passes. **THE PANEL IS BUILT
2026-12-31**, app only, no schema: `powerBiSignIn.ts`, UAT-RIT-112. Settled
while building: only where two or more reports would ask; once a browser
tab; not on a phone; "Not now" loads them as before; two minutes with nobody
there counts as "Not now". Seen on the local page with stand-in reports: each
loads once, the first keeps its state. NOT seen: a real sign-in in the panel.
RELEASED in v0.120.0.
**Seen on dev, 2026-12-31** (two cards with a placeholder link): one report,
no panel; two, the panel over Power BI's real Sign in page; "Not now" loads
both. Three faults found there and fixed: Power BI's Sign in was drawn tiny in
the panel; a report's tile read "Not filled in this meeting" behind the
report; on a narrow window an Embed card's preview covered its settings and
Save (UAT-RIT-113).
All three seen fixed on dev the same evening (fde54c80), with "I'm signed in"
loading both and no panel on a second visit. STILL NOT SEEN: a real sign-in in
the panel. Dev has no real report, so UAT-RIT-112 steps 1 to 3 go to
production; putting the release to Ben 2026-12-31.


## Record, released in v0.116.0: two people editing one card at the same time (Ben, 2026-12-21 and 29)

"In general, add the backlog identify risks of people simultaneously
editing the same card." Raised in the 2026-12-21 issue round (issue 1),
on finding that a card's record (`ben_outputjson`) is written WHOLE on
every save (`store/cards.ts`) with no merge in the store: if two people
change one card in the same moment, the later save may replace the
earlier. Not yet checked: whether a board guards against it elsewhere
(a re-read before a save, the `ltk-…-changed` events), and which cards
are exposed. The work: list every card type by where it keeps its data
(one record, the dated series, the actions table, its own table), say
for each what two people at once would lose, and propose what to do
about those that lose something. The series-backed cards (one row a
value) and the actions are expected to be safe; that is to be shown,
not assumed.

**2026-12-25:** the actions were NOT safe, and are now (above): of one
action, two people keep what the other did not touch; on the same field
the later save stands. The dated series is safe by cell. Still open: the
cards kept in one record.

**2026-12-29, the list, read from the code (nothing seen hosted, nothing
built).** Ben: "Yes, start on the list of cards at risk. Ideally, let's
implement something in a smart way that when someone is focussed on a
live card, there are fast updates that allow people to collaborate in
near real time?" What the code shows:

- `saveCard` writes the whole document with no read before it, and an
  open card (`screens/cardEditor.ts`) never looks again. So the danger
  is not only the same moment: a card left open for an hour puts back
  the document of an hour ago at its next edit, over everything saved
  since, and says "saved".
- LOSES WORK, one record a card: Canvas (the charter), Capture, Agenda,
  5 Whys, Fishbone, Fault tree, Process map, RACI, Skills matrix, Risk
  matrix, Benefit and effort, Heatmap, Links, Status tile; and Pareto's
  category names. The two roll-ups read before they write, so they lose
  little themselves, but an open source card overwrites what they wrote.
- ALSO LOSES WORK: an INITIATIVE is saved whole (`saveInitiative`; only
  its links are guarded), and a charter's linked fields go that way:
  title, description, fields, roles, metrics, flag, stage. PARETO's
  count is written as a total, so two people's +1 make one.
- SAFE BY PIECE, but not seen until reopened: SQDPC, Winning conditions,
  Advanced winning conditions, Trend chart readings, Capture list, and
  actions. Two first presses on one empty mark: the table's key refuses
  the second, which is said, and "Try again" saves it.
- A MERGE IS POSSIBLE: nearly every piece keeps an id. By name instead:
  RACI roles, Fishbone categories. By row key: Capture's fixed rows,
  whose ids are made on each device. Order (lists, a map's places) needs
  a rule of its own.
- A NEW DOCUMENT CLOSES AN OPEN FORM: every `setEnvelope` repaints. An
  update must wait while a form or a box is being written in.
- THE SDK HAS NO VERSION CHECK on an update (1.2.7: no header can be
  passed), so a save cannot be refused for being late. In its place:
  read, merge, write; each save leaves its mark in the document; a mark
  missing at the next look means it was written over, and it is merged
  in again.
- NO PUSH without a service of its own: a code app's `connect-src` is
  'none' by default, so SignalR or the like needs Azure, an admin's
  change and a new place for the data to go. Looking again costs one
  small request a look (the row's version number): 1,200 an hour at 3
  seconds. Microsoft's allowance is 40,000 a day for a Premium licence
  and 6,000 for per-app and pay-as-you-go.

**Decided: (1), merge and look often** (Ben, 2026-12-29: "I like option 1
- I think if there is no one else with the card open, we should slow
down the checks … if no activity by the user for more than a minute,
slow down even further; but check immediately on fresh action? Let's
refine option 1 and make it robust"; over a true push through Azure, one
editor at a time, and a merge at the save alone).

**The refined design, AGREED** (Ben, 2026-12-29: "Yes, agree with the
design and the check speeds"); nothing built until the walk is closed:

- ONE SMALL TABLE says who has which card open. A row is a person's
  window: the card, active or idle, and a mark changed by each of that
  person's saves to anything the card shows (its document, an action, a
  mark, an initiative's field). So ONE request a look answers "who is
  here" and "has anything changed". Freshness is judged by the server's
  own times, one row against another, never by a device's clock. The row
  is removed on leaving and one's own old rows on arriving, so the table
  stays small and keeps no history. Makes the release SOLUTION-CARRYING.
- THE SIGNAL IS NEVER TRUSTED ALONE. A save always reads the real row
  and merges into it, whatever the signals said; and a slow look at the
  real rows (once a minute; every five when idle and alone) finds what
  was written by something that does not signal.
- SPEEDS: another person here and you active, 3 s; alone and active,
  15 s; idle over a minute with another here, 10 s; idle and alone,
  60 s; the app hidden or the meeting closed, none. A change that ARRIVES
  brings 3 s for the next half minute, idle or not: a meeting room's
  screen is never touched while others write from laptops.
- AT ONCE: on opening, on coming back to the window, on the first touch
  or key after being idle, and as a form or box is opened.
- WHAT IT COSTS (worked out, not measured): about 1,500 requests an hour
  working together, 450 alone and active, 130 alone and idle. A day of
  one, three and three hours is about 3,300; four hours together in a
  day comes to a per-app licence's 6,000.
- MERGE RULES. By piece and by field, against what this window last
  read. The same field: the later save stands, and the one saving is
  shown the other's words with a button to put them back. A piece one
  person deletes and another edits or adds under is KEPT. Order: the
  person who moved something decides, new pieces keep beside their
  neighbour. The picture is drawn from the merged card.
- EACH SAVE IS CHECKED: it leaves its mark in the document, and one look
  soon after sees that it is there; if not, it was written over in the
  same instant and is merged in again. Left open: a person who closes
  the app within that second.
- WHEN LOOKS FAIL they grow rarer, up to a minute apart, and the card
  says since when it is not up to date. Edits are kept and offered again
  as today.
- NEEDS "Lock every older build": an older build still writes the whole
  card.

| # | Still to decide | Decided |
|---|---|---|
| 1 | Whether the card shows who else is in it | **Initials in the title line** (Ben, 2026-12-29: "Option 1", over a mark on the piece being edited as well, and showing nothing): the discs of the charter's people (`initialsFor`), the full name on hover or press, grey after a minute idle, a count on a phone |
| 2 | Initiatives' fields and Pareto's count | **Both go in** (Ben, 2026-12-29: "1", over safe saves without the live part, and leaving both). `saveInitiative` (19 callers, one function) writes only what the window changed, by field, role and metric, over the row as it stands. Pareto's +1 presses ADD UP; a typed count follows the same-field rule. A linked field changed on the charter shows within seconds; changed on another screen, which does not signal, by the slow look (a minute, five when idle and alone): said to him |
| 3 | Which cards first | **Everything in one release, built in stages** (Ben, 2026-12-29: "Option 1", over live on four cards first, and those four alone). THE WALK IS CLOSED |

**Being built, in this order; each stage committed with its checks green,
then ONE push to dev and ONE test round:** 1, safe saving on every card
kept in one record, initiatives and Pareto's count (BUILT 2026-12-29, not
yet on dev; the other person's words after a clash are shown since
stage 3); 2, the table of who
is there, the speeds, the initials (BUILT 2026-12-29: the table is in dev,
`app/src/live/`, seen in two windows in `app/harness/twopeople.html`,
which runs the real card as two people over one store); 3,
live updates on the cards of one record, the process map last, and the
notice of a clash (BUILT 2026-12-29: all sixteen such cards seen to take
in another's save in two windows, none answering it with a save of its
own; the charter's linked fields too); 4, live
updates on SQDPC, both Winning conditions cards, Trend chart, Pareto,
Capture list and a card's actions (BUILT 2026-12-29: each of the seven
marked by real presses in both of two windows; both sides showed all of
it, and the store was quiet afterwards). Two windows of one account stand for
two people in the tests; a different person's initials are for
production.

**The one test round, on dev as v0.115.0-14-g51d628e3** ("App pushed
successfully", 2026-12-29):

| # | Test | Result |
|---|---|---|
| 1 | Who else has the card open (UAT-RIT-079) | PASSED 2026-12-29 (Ben: "I see the initials now, pass next"), once neither window covered the other. He did not say which of the steps on grey initials, leaving, a closed window and a phone he reached: those are not recorded as tested |
| 2 | Another's change shows on the open card (UAT-RIT-080) | PASSED 2026-12-29 (Ben: "Pass next"); he named no step as left out |
| 3 | Two people change one card, both kept (UAT-RIT-077) | PASSED 2026-12-29 (Ben: "Pass next."); he named no step as left out |
| 4 | The same words changed by two (UAT-RIT-081) | PASSED 2026-12-29 (Ben: "Pass next"); he named no step as left out |
| 5 | A Pareto's presses add up (UAT-RIT-078) | PASSED 2026-12-29 (Ben: "Pass next"); he named no step as left out |
| 6 | Marks, readings, list entries, actions (UAT-RIT-082) | PASSED 2026-12-29 (Ben: "Pass next"); asked which cards he did not get to, he named none |
| 7 | Two people change one initiative (UAT-IMP-048) | PASSED 2026-12-29 (Ben: "Pass next"); he named no step as left out |
| 8 | A linked field on the open charter (UAT-IMP-049) | PASSED 2026-12-29 (Ben: "Pass, cut the release."); he named no step as left out. The walk is closed |

**Found at test 1:** Ben first saw no initials. A window wholly covered
by another is hidden to the browser and counts as put away, as designed;
the test had not said so (its case now does). Looking for the cause also
showed a gap, fixed the same day: when the store refuses
a window's own row but still answers reads, the card said nothing. It
now says "others cannot see you here" after two refusals
(`onUnseen`, `live/watch.ts`). It went out in v0.116.0 with its test
in the suite, and nobody has seen it on a screen.

**Found while looking, older than this work; FIXED 2026-12-29, after v0.116.0
("To do" at the head of this file):** on a Canvas, a
linked field's save redraws the card as it lands. A person who has gone
on to write in another field by then loses the cursor, and the console
shows a `removeChild` error (`controls/CanvasCard/editor.ts`, the two
`.then(() => this.render())`).

## Released in v0.112.0 (2026-12-22)

**The 2026-12-22 issue round** (7 reports, `issue-review-2026-12-22.md`),
**finding a person** by any words of their name, and **a link that
opens one action**. App-only. What it carried is in
`release-record.md`. What it LEFT:

- **Deferred, awaiting evidence:** issue 3, the white lower half of the
  screen. Not reproduced, cause not proven. Every report now carries
  `inView`, `page` and `screen`; read them in the next report of it.
  The scroll guard that went in with it is unproven.
- **Owed by Ben in production:** `LeanBoardBase` in the canvas app set
  to production's own environment and app ids; a confidential action's
  link opened by someone not party to it; a second person opening a
  message's link. The Power Fx in `canvas-app-actions-powerfx.txt` has
  never been run.
- **Offered and open:** "Copy link" in an action's menu; the options
  editor's name box, too narrow to show a 32-character label (observed,
  said to Ben, not asked for); the Problems card's OTHER filters
  (owner, team, flagged), which can still hide a problem just raised
  from that card.
- **Known limits:** a DAILY or SHIFT metric's tile chart holds the last
  six months of readings only, because that is how far back they are
  read (`readFrom`); monthly, quarterly and weekly reach the whole
  year. Widening that read is NOT to be done without a measurement in
  production. Dragging an option's grip by touch has not been seen.
- **Reversed, flagged to Ben at triage:** his choice of 2026-12-21 that
  tiles keep the latest twelve readings. The chart span still reaches
  the popup's charts only.
- **Not built, and not proposed:** a people search that tolerates a
  wrong letter.
- **Still owed from v0.111.0:** tests 11 and 12 of the 2026-12-21
  round (ask to link) in production, and the import of
  `issue-resolutions-2026-12-21.csv`. **Still on hold from the
  2026-12-17 round:** issues 10 and 2.

## Record, released in v0.112.0: a link that opens one action (2026-12-22)

Ben is building a canvas app, in another solution of the same
environment, that reads one person's actions from `ben_ltkaction` and
marks their part closed. He asked for "a link that we can open in a
new tab to take them to the action in context in the LeanBoard app".
There was none: LeanBoard's own messages said "a link to the action"
and carried the board's. Asked, he said "Yes, add the action link".
Built: launch parameter `ltkaction` and `actionUrl`, held for the hub
as every launch link is (architecture.md, 3.4); both of LeanBoard's
messages about an action now carry it. App-only. The first build gave
it a route of its own and took the startup chunk 0.2 kB over its
ceiling; reworked before it was pushed. Seen in the harness: an
initiative's action and a priority's action opened by the opener with
their homes in the address, and the notice for an id that names
nothing. NOT seen: the launch itself (the player handing `ltkaction`
to the app, the hub taking it), a board behind the dialog, and a
message's link, which are hosted only. Held
with the people search for the incoming round's release. Offered, not
built: "Copy link" in an action's menu.

## Record, released in v0.112.0: finding a person by any words of their name (2026-12-22)

Ben: "when we search for people in various places, I find you have to
be excessively careful about first name and last name entry, I often
have to type the suspect email e.g. ben.ob". He chose both halves
(option 1). **The app's own people:** twenty-two pickers each carried
`who.toLowerCase().includes(q)`, so the text had to appear in the name
as one unbroken run; one rule replaces them
(`shared/schema/personMatch.ts`). **The directory:** one call with the
text as typed; his measurement in the app ("ben ob", "ob ben",
"o brien b" find nobody; "ben.ob", "ben.obrien", "obrien" do) is the
basis for asking several words up to three times and filtering the
looser answers by the same rule. App-only. Not built, and not
proposed: tolerating a wrong letter.

**Tested on dev (Ben, 2026-12-22): "Pass"**, build
`v0.111.0-2-gb4969923`, on the six steps of UAT-ACT-023 as sent: the
name both ways round, "obrien" and "o brien", the start of the
address, two words for a person only in the directory, the same words
in a priority's owner picker and Settings, Users, and letters from the
middle of a name. His answer was the one word, so no step is recorded
apart from the others; the directory step (4) is the one that could
only be seen hosted. Changed from the proposal and told to him: a run
of letters inside a name still matches, ranked last. **Held (Ben,
2026-12-22):** "hold it for the moment, as there are some incoming
issues/bugs to resolve". It goes out with that round's release, not on
its own.

## Released in v0.111.0 (2026-12-21)

**The Advanced winning conditions card** (`advanced-conditions-plan-2026-12-21.md`)
and **the 2026-12-21 issue round** (12 reports, `issue-review-2026-12-21.md`).
Solution-carrying: one column. What it carried is in
`release-record.md`. What it LEFT:

- **Owed by Ben in production:** tests 11 and 12 of the round, ask to
  link and its approval, which have never run against Dataverse; the
  reason SharePoint gives the first time a publish is refused there
  (why the reported document's approval failed is still not known); a
  look at the admin table as a site admin.
- **Left by Ben's split of issue 11:** f (bulk import and export), g
  (replace a person everywhere; not named in his answer, recorded as
  left), j. **Declined:** h, i.
- **Offered and open:** single-field boxes for an initiative's title
  and start year in the admin table, if its form proves slow there; the
  owner's cell waiting for a Save press like the other cells (it saves
  on the choice; my choice, told to Ben, not objected to).
- **Known limits:** a past NUMBER of exactly 1 or 0 under a metric
  since changed to good/bad still reads Good or Bad; two options of one
  colour look alike on a state metric's tile (the cost of the stepped
  line, named before Ben chose it); a tile's sparkline does not follow
  a priority's chart span (Ben's choice, test 4).
- **The Advanced card, set aside with the reasons in its plan:** a card
  composed of cards, a freer board grid, a board without borders or
  gaps. **Not built:** crews with their OWN boards feeding the card;
  several states on today's winning conditions card; icons on a choice
  field's options. **Found beside it:** today's card loses a day from
  its window in the week after clocks go forward (`buildPeriods` walks
  in milliseconds).
- **Still on hold from the 2026-12-17 round:** issues 10 and 2, with
  Ben and their reporters; production's test 15 of that round.

## Released in v0.110.0 (2026-12-19)

**The 2026-12-17 issue round** — 17 reports, `issue-review-2026-12-17.md`,
the first run by the revised review instructions (each issue's design
decided once; all tranches built, then one test walk). What it carried
is in `release-record.md`. What it LEFT:

- **On hold, waiting on the reporters (Ben is asking them):** issue 10,
  edits made in desktop Word missing after check-in (how was the
  document opened? a downloaded copy never reaches SharePoint; a
  check-in that changes nothing gives no sign); issue 2, "archived"
  initiatives in an action's link picker (the picker lists every ACTIVE
  initiative whatever its year — Ben's reading is unclosed initiatives
  from a prior year).
- **Observed, not requested, not built:** initiatives of an archived
  SITE are not left out of that picker, though the site's meeting
  boards are (`actions/linkTargets.ts`).
- **Owed by Ben in production:** test 15 of the round (the Issues desk's
  reply and status change asking how to tell the reporter; a UAT run's
  panel), and a look at the first record added to production's records
  library, whose settings may differ from dev's.
- **Known and left:** a document step that ends with a WARNING (content
  approval pending) does not show its own message panel; it never did.
- **Offered at the walk and not taken** (each has its options in the
  plan document): email on the health digest and on "Tell the others";
  remembering whether anyone was told; "View as document owner";
  "Duplicate…" on a priority; adding every direct report to a role;
  the latest update's words on an initiative's row; a "Needs support"
  filter on an action card; asking before completing someone else's
  action; a review step for records.

## Released in v0.107.0 (2026-12-16)

**Pieces 2, 3 and 4 of the cards proposal** — `cards-proposal-2026-12-15.md`
— cut as one release at Ben's word. The Metrics card on a meeting
board; problems, with the ladder action → problem → initiative, the
flag and assigning down; cascaded messages, sent down by the tick
tree, signed off by each organisation, with one thread of questions
and feedback. Solution-carrying: two tables and three columns. The
proposal is CLOSED: all four pieces are released.

## Released in v0.106.0 (2026-12-15)

**Piece 1 of the cards proposal** — `cards-proposal-2026-12-15.md`,
from Ben's concept for two new cards and a meeting Metrics card, not
from this queue. The TEAM level under an area, a team's owners and
roster, a person's team, rostered meetings following their site's
pattern, membership deciding whose an occurrence is, a team's own
board, the teams on a roster attending by one tick, and the "Crew" →
"Team" wording. Solution-carrying (four columns). Two faults closed on
the way: Site cadence and Health checks moving under the pointer, and
renames not reaching a meeting's settings.

## Record, released in v0.119.0: help callouts (2026-12-17)

**ASKED FOR (Ben, 2026-12-31): "build out the help overlays for all other parts
of the app." The release of the template work is held meanwhile. WALK
CLOSED, four decisions below; BUILT, in test.** Sized from the code, callouts roughly: Home (My
day, Cadence, Actions, the plan, raising an action) 45; meeting boards
and setting one up 45; the cards' own screens, about 25 kinds, 110;
Documents 120; Value drivers 25; designing a board (the composer, the
card picker, the card settings) 45; Settings, 18 tabs, 90; UAT and
Report an issue 10. About 490, beside the 223 there are. Stands from
2026-12-17: a popup that asks one thing gets none, a shared piece is
written once, the writing standard, Help in the top bar and "?" in a
popup. To decide, one at a time: 1 how deep the cards go; 2 phones
("revisit when callouts reach actions and documents"); 3 Settings; 4 the
order and the test rounds.

| # | Decision | |
|---|---|---|
| 1 | How deep the cards go | DECIDED (Ben, 2026-12-31): "Choice 1, including card settings when in setup mode": full help on each card's own screen, AND on each kind's settings in the board's setup. The board keeps one callout for "a card" |
| 2 | Phones | DECIDED (Ben, 2026-12-31): "Choice 1": help wherever a phone shows the same screen as a computer (Home, cards, popups), greyed where the phone has a layout of its own (Priorities, Improvement, the register, Settings; boards and the plan in part) |
| 3 | Settings | DECIDED (Ben, 2026-12-31): "Choice 1": My profile, Rituals, Request admin, Users, Organisation, Process, Site cadence, Health checks, Document interfaces. The nine super admin tabs get none |
| 4 | The order, and the test rounds | DECIDED (Ben, 2026-12-31): "Everything, then one round". I recommended a part at a time, because help is new on boards, cards and phones. Built in the order A (Home, boards, cards), B (Documents, Value drivers, UAT, Report an issue), C (designing a board, card settings, nine Settings tabs), each committed with its checks green, then one push and one walk |

**BUILT 2026-12-31, all three parts.** 1,079 callouts on 103 screens and popups
(223 on 11 before; 490 to 590 was the estimate: most show only in some
states, and a screen shows about ten). Words in `docs/help/*.md`, thirteen
areas. Improvement has help on a phone too: it draws its ordinary tiles
there. Seen in the harness (`app/harness/helpall.html`): Home's tabs,
boards and their setup, eight kinds of card with their data, the action
popup, a card's settings, a document, Settings, and a phone. NOT seen:
most popups inside cards and in Documents, a document's details, the
ingestion and template screens' help, anything on real SharePoint.

The test round, the help and the faults below together (Ben, 2026-12-31),
the faults first:

| # | Test | Result |
|---|---|---|
| 1 | A process map keeps its content, and its timeline (UAT-RIT-092) | put to Ben 2026-12-31, on v0.118.0-45-ga31f3a8e |
| 2 | What is typed on a meeting's row (UAT-RIT-089) | |
| 3 | A meeting started late (UAT-RIT-090) | |
| 4 | A Read only card (UAT-RIT-091) | |
| 5 | Edits and entries on cards (UAT-RIT-093) | |
| 6 | Start revision, and clearing filters (UAT-DOC-176) | |
| 7 | An older health check, and a refused save (UAT-HC-014) | |
| 8 | Help: Home and an action, on a computer (UAT-ACT-034) | |
| 9 | Help: cards (UAT-RIT-086) | |
| 10 | Help: a meeting's board and its setup (UAT-RIT-087) | |
| 11 | Help: designing a board, and card settings (UAT-RIT-088) | |
| 12 | Help: Documents (UAT-DOC-175) | |
| 13 | Help: Settings, value drivers, a report (UAT-SET-052) | |
| 14 | Help: a phone (UAT-ACT-034, UAT-PRI-054) | |
| | A tester with two addresses (UAT-SET-053): needs a second address, production | |

**Faults in the app itself, noticed while the words were written; read in
the code, none fixed. Ben, 2026-12-31: hold the testing and go through
these first.** 1 to 15 and 17 have since been checked in the code by me and
all stand (17 not seen on a screen); of 16, not checked: the three ⓘ, the
running order box and Advanced winning conditions. To decide, one at a
time: 1 DECIDED (Ben, 2026-12-31): "Remove it", the
comment box goes from Start revision, the submit's own comment stays; 2 DECIDED (Ben,
2026-12-31): "Make them save", over my recommendation to remove them: a
meeting row's own columns are kept with each meeting, planned ones too;
9 DECIDED (Ben, 2026-12-31): "Make it work": in a meeting the card shows as a
closed meeting's does, its content is edited in the board's setup; cards
already ticked lock when the release goes in (for the release note);
13 DECIDED (Ben, 2026-12-31): "Turn it on and fix it": the timeline is on for
every value stream map, "Hide timeline" in the ⋮; seconds, minutes, hours
and days (24 h) converted before adding, what is not a time left out and
counted beside the total;
15 DECIDED (Ben, 2026-12-31): "Keep it based on interval - daily or shiftly 12
hours - others - up to 7 days. This allows for rescheduled/pushed
meetings": a planned meeting not started stays in the board's list, with
its Start button, for that long after its time (it could already be started
late from Home). WALK CLOSED, approved to build: all 17, one push, tested
with the help. **BUILT the same day, all seventeen**, app-only. For the
release note: Read only cards lock; existing value stream maps gain the
line; a weekly or longer meeting started on a later day is recorded on
that day (a meeting locks a day after its time, so under its planned time
it was locked as it was made), and is offered until the ritual's next one
has its day. The row words are entries of `ben_ltkcardseries`, no new table.

**Found while building, FIXED: opening a Process map card whose Map type
is Swimlane, SIPOC or Value stream saved an empty map over it.** Its type
was set before its content was loaded. Since 2026-07-18; a card with the
type unset or Simple was never touched. What was lost cannot be brought
back by the app. **Found, NOT fixed:** the Process map card has no ＋ Action
in its title bar, as every other card has. The rest have one clear fix,
listed to Ben the same day.

| # | Where | Fault | |
|---|---|---|---|
| 1 | `docs/lifecycleCmds.ts`, Start revision | It asks for a comment and never saves it | C |
| 2 | `screens/board.ts` onSelect | Words typed in a meeting row's own columns are dropped | C |
| 3 | `CaptureCard/editor.ts:195` | Renaming a titled row drops its cells | |
| 4 | Fishbone, ProcessMap, Pareto | The popup's action button drops edits not yet saved; deleting an item leaves its open actions | |
| 5 | `uat/model.ts` casesForTester | A tester with two addresses sees no cases | C |
| 6 | `docsScreen.ts:5483`, `:2777` | "Clear all filters" and "Show all in register" leave some filters on | |
| 7 | `health/settingsTab.ts` | A wrong criterion stops the save, perhaps with nothing said | |
| 8 | `health/checkDialog.ts:439` | An older check opened from Recent checks may show "No check today" | |
| 9 | `CardSettings/registry.ts` | "Read only" does nothing | |
| 10 | `cardRegistry.ts:950` | The Plan and limit row ticks read as off while on, and cannot be turned off | |
| 11 | `composer.ts` | "Reset to usual layout" does not ask first | |
| 12 | Raci, Skills, Benefit–effort | With actions off, the action button shows and opens nothing | |
| 13 | `ProcessMap/editor.ts:243` | The value stream's timeline cannot be turned on | |
| 14 | `SkillsMatrix/editor.ts:250` | With a category and no skill, only the ⋮ adds the first skill | |
| 15 | `MeetingScheduler/editor.ts:193` | A planned meeting whose time has passed leaves the list, so it cannot be started late (by design, says its comment) | C |
| 16 | Wording | The setup's Review step ("emits the finished settings"); "No cards on this board yet" with no meeting chosen; the Confidential tip leaves out people in support; "Document tasks" for ingestion tasks; "Sync now above"; "hold to raise an action" with actions off; three out-of-date ⓘ in card settings; the running order box |  |
| 17 | `docsCards.ts:399` | The two documents cards may draw their title twice | |

`help-callouts-plan-2026-12-17.md` — callouts on the live screen.
Plan approved 2026-12-17; STAGES 0, 1 AND 2 (all of Priorities and
Improvement: 267 callouts on ten surfaces) RELEASED in v0.108.0 the
same day, app-only. STAGE 4 (the dot on Help) built and on dev the same day,
RELEASED in v0.109.0. STAGE 3 (the app's own words and each screen's
link, in Settings → Help; a count of use) walked, built and test-walked
on dev 2026-12-18, five tests passed, RELEASED in v0.109.0 the same
day: SOLUTION-CARRYING, two columns, `ben_helpwords` and
`ben_helpseen`, and no new table. Every stage of the plan is now
built and released. Set aside at the stage 3 walk: own
words for each company or each site; editing a callout in place on its
screen; names behind the count of use. Owed when callouts reach the initiative board's own
cards: the inside of the charter and of the trend chart (one callout
each for now), and the metric editor under a priority's own measures. Ideas set aside for later:

- **Help callouts on a phone** (Ben, 2026-12-17: "not needed at all at
  this stage… a potential idea for the future"). The two tabs draw
  differently on a phone, so every screen would be named twice and
  both kept in step: about 3 days and roughly double the upkeep on
  those screens. A plain list with no markers is cheaper but cannot
  tell what is on the phone's version of a screen. Revisit when
  callouts reach the screens people use on a phone (actions,
  documents).
- **Help on boards, first step** (stage 2 walk item 4, 2026-12-17): a
  callout for each KIND of card saying what that kind is for (about
  fifteen kinds), done once for meeting boards and initiative boards
  together. It needs the engine to tell kinds apart. An initiative's
  board has one callout for "a card" until then.
- **Callouts on the other screens**: the Problems and Messages cards
  (meeting boards are built differently, so the engine needs more),
  actions, documents, Settings. Each screen is about a day once the
  engine exists.
- **Guided tours** (stepping through with Next and Back) for the few
  journeys where order matters: answering a cascade, starting an
  initiative, writing a status update. The callouts' names, placing,
  text files and build check are what a tour would stand on.

## Open: left by the cards proposal (2026-12-15 to 2026-12-16)

Named to Ben as each was found; none decided.

- **Owed in production** (recorded as unseen, never as tested): piece
  4 stage C test 2 — overdue on real rosters, the sign-off button
  following the team on shift, the popup's "Sign off for…", the palette
  colour (Ben: "Test in prod"); and everything that needs a second
  person, which dev does not have.
- **A problem's number can be given twice** when two are raised at one
  site in the same instant (highest plus one, no reservation).
- **A problem's number shows in an action's popup only**, not on the
  action's rows on a card or in My day.
- **Past problems shows no closing day** for a problem that became an
  initiative (the initiative row holds no completion day); filling it
  from history costs a read.
- **The last sign-off on an overdue message takes its row off the card
  at once.** The open list can still take it back; once closed, the
  way back is from a card above.
- **No filters on the Messages card**, and its Teams message goes ONE
  level down only. Both were held back until a real board shows the
  need.
- **A message's thread tells nobody.** An open question is seen on the
  cards of its branch at their next meeting.
- **"Q&A as a selection"** was read as picking the KIND of an entry.
  The other reading — a switch on each message for whether it takes
  questions at all — is not built, and would reverse decision 7.
- **Not in the proposal, set aside in it:** priorities, initiatives
  and documents for teams; filing a message's attachment into the DMS;
  a message's delivery record filed as evidence; an action's ⚑
  following the organisation tree; a meeting card's metric linked to an
  initiative's or a priority's.
- **Cascade an action to a real team's members** (Ben, 4d walk item 2:
  reword only for now). A new capability with its own question — an
  action's assignees are named people and would stay on it after
  leaving the team. Likely to come up in piece 3.
- **Nothing reads a board's team yet beyond its roster.** The Cadence
  views scope by site, department and area, so a team's own board is
  listed with its area's. Pieces 3 and 4 are the readers.
- **The teams-attend tick is for rostered meetings only**, and for the
  teams under the meeting's own organisation.
- **A roster with a history** (a pattern that changes from a date) is
  not expressible: changing a pattern re-labels past occurrences, now
  for everything on it at once. Named in the piece 1 walk, item 3; not
  proposed.
- **A removed team does not clear its members** (nor did a removed
  area): they read as having no team.
- **A level's name is fixed** ("Team"); a word each company chooses was
  set aside in the walk as a feature for all levels at once.

## Released in v0.105.0 (2026-12-14)

**The 2026-12-13 issue round** — 10 reports, not from this queue:
`issue-review-2026-12-13.md`, six tranches, one release. Card
pictures download again and stored ones are repaired on read; the
opened links card has its working folder; the way to the charter is
signposted; a year not yet begun holds only what is planned into it;
years run from last year to ten ahead; Closed asks on a shared
action; the org menu in two columns; attachments on a priority; an
initiative newly shown in an organisation proposes its priority
there. All nine built reports closed as Resolved; report 10 was the
readout that closed report 16 of the round before. Lines that joined
this list: "Ask for less on the saved-cards read" (under
"Priorities"); the other organisation's own priorities in an
initiative's link picker, "Extend all" for a year change, and ending a
pillar by hand also ending its sub-pillars (all under "Priorities",
below).

## Released in v0.104.0 (2026-12-09)

**The 2026-12-08 issue round** — 17 reports, not from this queue:
`issue-review-2026-12-08.md`, seven tranches, one release. The safety
cross's settings and colours; Priorities' load, step one; six metric
reports; the priority popup as the one place; taking a cascade back
and a second child of one parent; the Gantt's grouping and the
Initiatives Gantt card; "Tell the others" on a comment. Five reports
stay open (1, 2, 6, 16, 17); the close-out says what each waits for.
Lines that joined this list: "Standard tasks: design the concept" and
the action checklist (under "Actions card"); a financial year for one
metric and the older-rule Objectives tab (under "Metrics"); step two
of the Priorities load (under "Priorities").

## Released in v0.103.1 (2026-12-06)

**The 2026-12-06 issue round** — two reports, not from this queue:
`issue-review-2026-12-06.md`. Text made safe in a SharePoint address
by one rule; a request answered in the document's popup. One line
joined this list, under "Documents — open items (2026-12-06)": Add
document drops `# % &` from a new name while Rename allows them, with
the upload limit. Both reports stay open until production shows them:
the stuck request on MP SW 3101 approved, and a request answered from
the popup on a desktop and a phone.

## Released in v0.103.0 (2026-12-06)

**The 2026-12-02 issue round** — six reports, not from this queue:
`issue-review-2026-12-02.md`. One shared menu and one popup placing
rule; a date filter that can be typed into; a standard tick tree with
"<Parent> only"; the source file for ticked document types; a
priority's short description. Three lines joined this list, under
"Recent decisions of record": "<Parent> only" in a row of pills, the
poster and the Objectives switch, a priority's description on a
phone. Still owed: Ben's test of an Excel workbook's page layout
(report 5), and the template download seen in production (report 4).

## Released in v0.102.1 (2026-12-02)

**The 2026-11-30 issue round** — three reports, not from this queue:
`issue-review-2026-11-30.md`. A field document opens with the row in
hand; a saved view remembers its set of libraries. Nothing joined this
list. One report stays open until production shows it: field documents
opening reliably when SharePoint is slow.

## Released in v0.102.0 (2026-11-30)

**The field document interface** — a new piece of work, not from this
queue: `field-interface-plan-2026-11-29.md`, seven stages, with saved
views by site and a QR scanner. **The 2026-11-29 issue round** — five
reports, two causes: `issue-review-2026-11-29.md`. Left out at Ben's
word, and so on this list now:

- **Level field interfaces after a rename by the Organisation or
  Process sync.** Today only a rename in the term manager re-saves the
  interfaces that use the set, and the term manager cannot rename an
  Organisation or Process term. A renamed department or area is found
  by Check. One call to `levelInterfacesFor(setId)` at each sync.
- **Grouped tiles** — one tile standing for several values. The saved
  definition already allows it (a tile carries a list of ids).
- **A ready-made A4 sign** for a QR code (a PDF). Today: a PNG.
- **Documents kept on the device** for dead spots (question 9 of the
  plan) — only with the document controllers' agreement.
- **An interface as a site's landing page** (question 6).
- Remove the Share dialog's "close it first" line once a phone-camera
  scan is seen to move a running app (`restartApp`, UAT-DOC-131).

## The working set (Ben, 2026-11-22)

Ben went through this whole file as a checklist and marked 50 items to
be worked on now. Their order, sizes and the questions each one waits
on are in `backlog-programme-2026-11-22.md`, in eight tranches
(roughly 190–270 hours; one item, hardened confidential actions, is
schema-carrying). The items stay listed in their sections below until
they are built. **Tranche 1 was RELEASED in v0.99.0 (2026-11-23)**:
thirteen small fixes — its "As built" section in the programme lists
them and Ben's test walk.

**Tranche 1A was RELEASED in v0.99.0 (2026-11-23)** — its "As built"
section is in `issues-plan-2026-11-23.md`. Ben's test walk (2026-11-23,
the plan's last section): A, B, D, F, G and H pass on dev; C, E, I and
J go to UAT unseen running. A walk finding fixed the same day: each
lifecycle command asks its own reason question.

**Tranche 2 was built 2026-11-24 and RELEASED in v0.100.0 (2026-11-26).** Walked
with Ben item by item (the programme's "Walked with Ben" section): six
built — C1 (a cascaded priority's own actions and metrics count
upward), C6 (who pressed a sign-off), C8 (a removed metric takes its
readings), D10 (calendar year is the only period), E17 part 2 (gate
snapshots read reverted / superseded), G8 (a shared ritual seen, not
changed) — and five off the backlog with nothing built: C5, D7, D8, E5,
E17 part 1. As built: the programme's "Tranche 2" section. Ben's test
walk (2026-11-25): all six pass on dev; in it the metric × was made to
ask always. Dev holds `v0.99.0-20-g5ce4709`.

**Tranche 3 was walked with Ben on 2026-11-25** (the programme's
"Walked with Ben" → Tranche 3): four to build — D1 (a stale metric's
mark, on his five-working-days rule, no effect on status), D5 (Link… /
Promote… on a priority's own metric), D9 (a re-parented priority takes
its parent's sub-pillar, carried down, with a message), D11 (the
decision zone on the phone and in the executive summary) — and C2 off
the backlog. **Built 2026-11-25, RELEASED in v0.100.0 (2026-11-26)**; as built:
the programme's "Tranche 3" section. Ben's test walk (2026-11-25): all
four pass on dev, with three changes made in it (the stale mark drawn
larger; a Leads-linked metric's empty chart fixed; Change link… and
Unlink on a linked metric's row).

**Tranche 4 was built 2026-11-25, RELEASED in v0.100.0 (2026-11-26),
and is SCHEMA-CARRYING** — two columns on `ben_ltkaction` for the org stamp
(E13), deployed to dev. Six built: E2 (attachment captions and an
image viewer), E6 (the Gantt's picture), E8 (a card's picture as it is
left), E10 (due-date moves by reason), E11 (the endorser's "📎 n"),
E13 (the org on the action row); E1 off. As built and its limits: the
programme's "Tranche 4" section. The next release imports the managed
solution first, then "Re-stamp actions" once, then locks older builds.
Ben's test walk of tranche 4 (2026-11-26): all six pass on dev, with
one fix made in it (the image viewer's picture rides a `data:` address;
the player refuses `blob:` pictures in the browser too).
**Next: the 2026-11-25 issue export (30 reports), ahead of tranche 5**,
run by the four phases of `issue-review-prompt.md` (triage, deep
review, plan document, close-out with a resolution CSV). Ben added one
item of his own to the round: a CSV import that prepares responses and
closes issues in bulk. Tranche 5's walk follows it.
**The 2026-11-25 issue round: phases 1 and 2 done with Ben on
2026-11-26, the plan document written** — `issue-review-2026-11-25.md`:
every issue decided (22 build, 2 duplicates, 4 not software, 1
deferred to tranche 5, 1 declined), three items of Ben's own (N1 the
CSV import and export for the Issues desk, N2 version comments under
their rows, N3 bulk change of properties for controllers), about 38
working days in six tranches R1–R6, one column change (the pillar
follow link). NOTHING BUILT. **Plan approved 2026-11-26, two releases:**
R1–R3 with programme tranches 2–4 before the year change, then R4–R6.
Each tranche is walked before it is built. **R1 walked and BUILT
2026-11-26, RELEASED in v0.100.0** — the review step (the read, a
reviewer from outside the group seated for the cycle, the request
road), a refused step giving back its check-out, Word's lock said
plainly, hand-overs that send themselves, version comments under their
rows, terms read by id and an exact term filter, the tracked-changes
line, page 1, and N4's first two steps (a PDF file's preview is a
first-page picture in the hosted app, now said, with a readout of why).
As built and its limits: the plan's "R1 as built". **R1's test walk
(2026-11-26): seven pass, reviewer seats to UAT** (no second account on
dev). N4 closed in it: a PDF file's bytes come through the connector
and `blob:` is added to the environment's code-app `frame-src` — a
set-up step now, owed in production at the first release.
**R2 walked and BUILT 2026-11-26, RELEASED in v0.100.0, SCHEMA-CARRYING
(`ben_succeedsjson` on `ben_ltkpillar`, deployed to dev)** — the
year-change panel (Settings → Priorities → "Change for <next year>…":
each pillar and sub-pillar Continues, Becomes or Ends; merges, new
rows, what would be lost said before the save), the "Follows" select
and the from-a-year questions gone from the list, "Extend to <year>"
on a priority past its planned end, the form's two sub-pillar fixes,
and the cursor staying in an added row. As built and its limits: the
plan's "R2 as built". **R2's test walk (2026-11-26, dev
`v0.99.0-109-g99212e6`): all eight pass, nothing changed.**
**R1, R2, R3 and programme tranches 2, 3 and 4 were RELEASED in
v0.100.0 on 2026-11-26.**
**R3 walked and BUILT 2026-11-26, no schema** —
the Issues desk's answers in bulk: one status list with three new
statuses (Partially resolved, Deferred, Not a software issue) and
"Done" reading "Resolved"; Deferred and Not a software issue ask for a
message as Declined does; "Export to CSV" of the ticked issues;
"Import answers…" with a preview that names every fault before
anything is written, applies row by row through the desk's own
actions, changes nothing on a second run, and tells each person on ONE
Teams card. As built and its limits: the plan's "R3 as built". **R3's
test walk (2026-11-26, dev `v0.99.0-112-gaad8991`): five pass, the
Teams card per person TO UAT** (dev has no reports from a second
person). Owed in UAT from this round: reviewer seats (R1) and one
card per person (R3).
What 1A was: the nine reports of the 2026-11-23 issue export
(`issues-plan-2026-11-23.md`): Teams group messages refused over a
colon in the chat topic, Replace content's false "landed wrong" on
Office files, a reviewer still offered "Review complete", Cancel
revision's comment, a clearer notice on a held check-out, the flag
dialog's image picker, the link picker's layout, the unused PDF
rendition folder, UAT-only libraries, and a controller's view scoped to
their site.

## Current state (2026-11-26, after v0.100.0)

Released through v0.100.0 (ledger: `leanboard-cascade-improvement-plan.md`;
release paragraphs: `../CLAUDE.md`). Production took v0.88.1 and the
v0.89.0/v0.90.0 managed solution; v0.91.0 and v0.93.0 are app-only,
v0.92.0 carries the Utilities app in the managed solution, v0.94.0
and v0.95.0 are SOLUTION-CARRYING — import the solution first — and
v0.96.0, v0.97.0, v0.98.0 and v0.99.0 are app-only, and v0.100.0 is
SOLUTION-CARRYING. Lock older builds from Settings once the new one
runs.

**v0.100.0 (2026-11-26, SOLUTION-CARRYING):** programme tranches 2, 3
and 4 (`backlog-programme-2026-11-22.md`) and R1, R2 and R3 of the
2026-11-25 issue round (`issue-review-2026-11-25.md`). Production, in
order: import the managed solution, install the app, Settings →
Organisation → "Re-stamp actions" once, `blob:` in the environment's
code-app `frame-src`, "Lock every older build". Owed from it:
- **Untested on dev, to UAT:** reviewer seats (UAT-DOC-103…108) and
  one Teams card per person (UAT-ISS-009).
- **Never run:** a year-change save that stops part-way; Extend into a
  year with no sub-pillars; Stop during an import; Cancel revision
  with two approved versions.
- **Unexplained:** report 1's own fault (a 2027 view with no pillar
  row); why Approve failed on report 16's edit request.
- **Ben's own:** set the 2027 structure with the panel before January;
  tell sites "Done" now reads "Resolved"; the BSL process-tree repair
  waits for R4's bulk change.
- **R4 walked (nine items) and BUILT 2026-11-27, on dev, NOT
  released, no schema** — controller tools: "Change properties…" (bulk
  change with four operations, a preview, a run that gives back a
  failed document's check-out, a downloaded report; Importance moves
  the review date, never the effective date); "Rename…" and "Correct
  <column>…" for controllers; approving on behalf with evidence and a
  card to the person approved for; Document tasks as one large panel
  with quick actions. As built and its limits: the plan's "R4 as
  built". An answers file for the sixteen issues v0.100.0 settles or
  answers is in `issue-resolutions-2026-11-25-v0.100.0.csv`.
- **R4's test walk (2026-11-27, dev `v0.100.0-8-g0242ded`): six pass,
  approving on behalf TO UAT** (UAT-DOC-114). One fix in it: bulk
  change now offers only the properties the Edit properties form
  shows.
- **R5 walked (seven items) and BUILT 2026-11-27, on dev, NOT
  released, no schema** — the kanban follows the PDCA state (one rule,
  `alignPdca`; a new action starts at Plan; "By PDCA state"; meeting
  boards read To do · Doing · Done); a department's part of a shared
  priority in the popup and the executive summary; one list of
  measures on a priority with "Convert measures" in Settings →
  Priorities; Ben's two limits (four measures on a priority, eight
  metrics on an initiative). **Report 24 (the chart's axis) was NOT
  built:** its cause is the trend chart's minimum span, Ben's decision
  of 2026-10-28; he keeps it and will discuss it with Sue. As built
  and its limits: the plan's "R5 as built".
- **Owed at the second release:** press "Convert measures" once (a
  super admin); tell the sites that every card at Do now reads Plan,
  that a new action starts at Plan, that meeting boards read To do ·
  Doing · Done, and that department pages list only their own
  initiatives of a shared priority until "Also shown in" is filled in.
- **R5's test walk (2026-11-27, dev `v0.100.0-16-g6ff1ad0`): all six
  pass.** Built in it: the grouping select on the Gantt view. Dev's
  priorities are converted.
- **R6 walked (four items) and BUILT 2026-11-27, on dev, NOT
  released, no schema** — the Documents screen: a person's columns
  held through a library change and saved across visits; Library as a
  column in the chooser; the Libraries card folds; the Filters pane as
  tall as the window with larger arrows. Report 7's tooltip was
  already there. As built: the plan's "R6 as built". Unseen running
  until Ben's test walk.
- **R6's test walk (2026-11-27, dev `v0.100.0-19-geffffa9`): three
  pass, the Filters pane TO UAT** (UAT-DOC-119).
- **The round's six tranches are all built and walked.** Owed in UAT
  from it: reviewer seats (R1), one Teams card per person (R3),
  approving on behalf (R4), the Filters pane (R6). Held: report 24.
  The second release (R4, R5, R6) is ready to cut on Ben's word; the
  round's full resolution CSV follows it. Tranche 5 of the programme
  follows the round.
- **Tranche 5 of the programme was walked and built on 2026-11-27, on
  dev, unreleased, no schema**: one search-picker builder
  (`shared/ui/typeAhead.ts`) and the searches moved onto it — F1 the
  four Documents people searches (`docs/peopleField.ts`; owner and
  approver fields list the group on a click), F2 the Users directory
  matches capped at twelve with Enter on the box, F3 the meeting
  wizard's Owner and one Participants box, F4 organisation owners
  through `pickOwner` and the shared directory road (the private copy
  that restored revoked people is deleted), F5 nine smaller searches —
  and report 3 of the 2026-11-25 round: the ingestion grid's cell
  editor sets on Enter and moves down, Shift+Enter up, Escape back to
  the cell. As built: the programme's "Tranche 5" section. Unseen
  running wherever the directory or SharePoint is needed, until Ben's
  test walk. It rides the second release with R4, R5 and R6. Next in
  the programme: tranche 6's walk.
- **Tranche 5's test walk (2026-11-27, dev `v0.100.0-22-g6435737`):
  six pass, the Users directory search TO UAT** (UAT-SET-020). Tests
  1, 2 and 4 were passed before Ben found his window was on the
  earlier build; no rerun asked for. Owed in UAT now: reviewer seats
  (R1), one Teams card per person (R3), approving on behalf (R4), the
  Filters pane (R6), the Users directory search (tranche 5).
- **Tranche 6 of the programme was walked and built on 2026-11-27, on
  dev, unreleased, no schema.** Three of its four entries were already
  built in whole or part (F6 on 2026-08-08, F11 in v0.74.0, G1 in
  v0.85.0) — the backlog lines had never been struck. Built: F6 the
  doc cards level with the register (`docs/viewFeed.ts`: people
  filters, "has a value", a custom Modified range, same-named terms,
  several terms on one column); G1 SQDPC and the risk matrix fit a
  phone's board list and Fishbone reads as a list there; G3 a capture
  card's row is typed into the table (Ben's choice; it reverses the
  canvas plan's decision 8 for adding a row). As built: the
  programme's "Tranche 6" section. Tranches 7 and 8 are checked
  against the code before they are walked.
- **Tranche 6's test walk (2026-11-27, dev `v0.100.0-26-gf1e3a7d`):
  the capture card's add row passes; the doc cards, SQDPC and the risk
  matrix on a phone, and Fishbone's list go TO UAT unseen**
  (UAT-DOC-124, UAT-RIT-020, UAT-RIT-021). Owed in UAT now: reviewer
  seats (R1), one Teams card per person (R3), approving on behalf
  (R4), the Filters pane (R6), the Users directory search (tranche 5),
  and these three (tranche 6).
- **Tranche 7 of the programme was walked and built on 2026-11-27, on
  dev, unreleased, no schema.** One item of four: E15, a KPI card on
  its own as good / bad or a status picklist. E14 (option library,
  target state) left in the backlog — no report asks for either; E16
  Simulate left parked, though the parked code still runs. As built:
  the programme's "Tranche 7" section. Next: tranche 8 (C9 Reporting,
  E12 confidential actions), each checked against the code first; E12
  is re-confirmed with Ben before any of it starts.
- **Tranche 7's test walk (2026-11-28, dev `v0.100.0-29-gb256a9c`):
  E15 passes.**
- **Tranche 8 walked 2026-11-28: nothing to build.** E12 (confidential
  actions hardened) and C9 (Reporting) both left by Ben, each with its
  findings on its backlog line. **THE PROGRAMME IS CLOSED**: all eight
  tranches walked, 1 to 7 built. On dev and unreleased, no schema: R4,
  R5, R6 and tranches 5, 6 and 7 (`v0.100.0-29-gb256a9c`). The second
  release is ready to cut on Ben's word; the round's full resolution
  CSV follows it.
- **v0.101.0 RELEASED 2026-11-28 (app-only, no schema; Utilities
  unchanged):** R4, R5 and R6 of the 2026-11-25 issue round and
  tranches 5, 6 and 7 of the programme. The round is CLOSED:
  `issue-resolutions-2026-11-25.csv` holds all 30 reports (17
  Resolved, 5 Partially resolved, 4 Not a software issue, 2
  Duplicate, 1 Deferred — report 24, held — 1 Declined); its
  close-out section is in `issue-review-2026-11-25.md`. Production:
  install the app, "Convert measures" once, lock older builds. Owed
  in UAT: reviewer seats, one Teams card per person, approving on
  behalf, the Filters pane, the Users directory search, the doc
  cards, SQDPC and the risk matrix on a phone, Fishbone's list. Owed
  by hand: the BSL process-tree repair and re-tagging (report 5).

**v0.99.0 (2026-11-23, app-only):** tranche 1 of the programme
(`backlog-programme-2026-11-22.md`) and tranche 1A, the 2026-11-23
issue export (`issues-plan-2026-11-23.md`). Owed from it:
- **Untested on dev, to UAT or production:** C4 required fields on the
  Documents forms (Ben, in production); Review complete (UAT-DOC-035 /
  036), a held check-out (UAT-DOC-031), UAT-only libraries
  (UAT-DOC-101), a controller's site (UAT-DOC-102).
- **Unproven:** the throttle retry, until SharePoint next throttles a
  run (UAT-DOC-100).
- **Known limits:** UAT-only and site scope are what the app shows,
  not SharePoint permissions; a link with no library recorded on it
  stays visible; a change of UAT standing lands on the next app open;
  a board card set to a UAT-only library says the library is not
  exposed; the kebab's flag count can show every site's count for a
  moment; a document tagged to two sites shows to both controllers.

**v0.98.0 (2026-11-22, app-only):** ingestion run hardening
(`ingestion-run-hardening-plan-2026-11-22.md`): outcomes saved as they
happen, one run at a time, an interrupted run told from a live one, a
run that always ends, nothing added or changed during a run, leftover
copies named before a run. Owed from it:
- **Known limits:** SharePoint itself still accepts a file dropped
  into a task's folder mid-run (it is not ingested, and the run says
  so); the leftover check sees only what the running account can see.

**v0.97.0 (2026-11-19, app-only):** the priorities proposal
(`priorities-proposal-2026-11-18.md`: the review, Ben's fifteen
decisions, the as-built record by tranche, his twelve-check test walk
on dev). Objectives as charts inside each tile with an "Objectives"
switch (UAT-PRI-001); the decision zone — Proposed, Cascaded to you,
Unplaced — answered in the priority's popup, a message offered after
each step (UAT-PRI-014); the sub-pillar year by year and "Follows" in
Settings (UAT-PRI-011); actions raised ON a priority (UAT-PRI-015);
metrics defined ON a priority with their full trend in the Objectives
tab (UAT-PRI-016). Owed from it:
- **Left as found:** a proposed pull put on hold shows afterwards
  under "Cascaded to you". (The phone and the executive summary's last
  step moved to the decision zone on 2026-11-25, programme D11; the old
  cascade list is deleted.) (A priority's own actions and metrics now
  COUNT toward the priority it was cascaded from — programme C1, built
  2026-11-24; they still show only where they were raised.)
- **Metrics follow-ups:** "Metrics — open items" below.

**v0.96.0 (2026-11-18, app-only):** the review of the full 2026-11-17
issues export (45 reports) and its build — status of every report,
Ben's decisions and the as-built record in `issues-plan-2026-11-18.md`.
Owed from it:
- **A style for canvas labels (33): DECLINED again** (Ben, 2026-11-25,
  programme C2) — labels wrap, no styles. **Open with Ben:** the
  four card dialogs that raise an action with an entry (5 Whys, fault
  tree, risk matrix, heatmap) enforce the required fields on the press,
  not by disabling their own Add button; whether the Documents forms'
  "Required" tag should become the action form's asterisk.
- **Not built, by decision (2026-11-18):** naming guidance on upload
  (1); the document ID catalogue (3, the register's own export is the
  answer given); the previous meeting on a Link card (31); prompts
  (32); owners and approvers landing on every status (23); the replayed
  work link (15); site admins editing their own featured terms; a
  ceiling on a cascade.

**v0.95.0 (2026-11-17):** the executive summary scope and the
2026-11-17 issue export — plan, decisions and the as-built record in
`issues-plan-2026-11-17.md`. It carries `ben_lastupdateat` on
`ben_ltkinitiative`, `ben_doneat` and a widened `ben_assigneesjson` on
`ben_ltkaction`, and the new `ben_ltkattachment` table. Owed from it:

- **Duplicate… on the other action-raising cards: DECLINED** (Ben,
  2026-11-25, programme E1). It stays on the Action card, My day and
  the Improvement Gantt.
- **Attachment captions cannot be edited**, and a file is added with
  none (remove and add again). No preview.
- **Escape in the message panel's search** does not close its list —
  the action dialog underneath swallows the key.
- **The action dialog's "Flag for support" button paints the default
  purple**, not the Flagged colour chosen in Settings → Priorities →
  Status (the shared dialog has no road to the app's settings yet).
- **"Flagged" is still the middle count's label** (the priority
  circles, the wall's key) while an initiative's own status reads
  "Support needed" — Ben has not asked for the counts to be renamed.
- **Any editor can press another person's sign-off box** in the
  action dialog — KEPT, and the press is now on record (programme C6,
  built 2026-11-24: "Signed off by <presser> for <person>, <date>").

Recent decisions of record:

- **The poster and the Objectives switch** (issue review 2026-12-02,
  issue 1; Ben's walk, 2026-12-06): the A3 poster follows the
  Description switch and NOT the Objectives switch — objectives print
  whatever the switch says, as they always have. Left as it is because
  nobody reported it; the fix would be to have the poster follow both.
- **A priority's description on a phone** (same walk): the phone shows
  the executive summary, which carries no description (Q11), so a
  phone reader sees it only after a tap on the title. If owners
  shorten titles and lean on the description, the summary's cards
  lose meaning on a phone — then show it under the title on the
  summary card, on a phone only.
- **"<Parent> only" in a row of pills** (issue review 2026-12-02,
  issue 6; Ben's walk, 2026-12-06 — left as planned): a filter column
  is a tick tree only past 14 terms and three levels deep
  (`TREE_FILTER_MIN_DEPTH`). A smaller vocabulary with two levels shows
  as pills, where a parent's pill still means the parent and everything
  under it, so "Procedure only" cannot be asked there. Nobody has
  reported it. The way in would be to make every vocabulary with levels
  a tree, which reverses the 2026-11-17 decision to keep pills for the
  small ones.
- **The initiative form's priority picker as a type-ahead** (issue
  review 2026-12-02, issue 2; Ben's walk, 2026-12-06): it is a button
  that opens a popup holding a search box and a list. It took the
  shared popover shell (`openPopover`) so it is placed and closed like
  every menu; the standing pattern is a type-ahead (`buildTypeAhead`).
  Also owed from the same round: the cards under `controls/` are not
  under the popup gate (the meeting scheduler places its own menu).
- **Search pickers: where the type-ahead pattern is still owed**
  (survey 2026-11-16, read from the code; the pattern is
  `ui-standard.md` §2.x). Built: the action dialog's "Search everyone…"
  and "Linked to", `pickOwner` / `pickPeople`'s directory half. Owed,
  most valuable first: (1) document person fields
  (`docs/fieldEditors.ts` — Add, Edit properties, ingestion defaults
  and the cell popover; inline, fires from one letter) with Submit for
  review's "Add reviewers" and role reassign's "With" as the same
  builder; (2) Users register "Search directory & add"
  (`screens/settings.ts`, a button and an uncapped list; a pick opens a
  placement form); (3) the meeting wizard's owner and participants
  (`controls/MeetingWizard/editor.ts` — two boxes and a Search button,
  25 rows shown unasked); (4) Organisation owners `pickPerson`
  (`screens/settings.ts`, two boxes and a button, its own copy of the
  directory add that skips `people/directoryAdd.ts`); (5) the action
  dialog's Support search (inline grid, beside the reference box);
  (6) ingestion task assignees; (7) document group members add;
  (8) the two document searches (Supersede, Links editor — no stale
  guard; the Links editor has no catch); (9) the multi-value tags
  select; (10) the hub's person scope (a browser datalist); (11) the
  Agenda card's who-search (a drifted copy); (12) team import's root
  search (no debounce — a directory call per keystroke); (13) notify
  panel and the initiative form's priority menu (already float; keys
  and timing only); (14) low value: the register filter's people
  search (`docs/docsScreen.ts`), UAT testers (`uat/settingsTab.ts`) and
  issue merge (`issues/adminTab.ts`, no stale guard). Not started —
  Ben asked for the list to be kept here (2026-11-16). Left as they are: lists that ARE a modal's body
  (`pickOwner`, Pull from above, the driver link, the access group
  picker), cascading selects, and filters over a table on screen.
- **The 2026-11-16 issue tranche** (13 issues, released as v0.94.0,
  SOLUTION-CARRYING — `issues-plan-2026-11-16.md` holds Ben's decisions
  and an "As built" section): initiative boards always live; comment
  edits for a day; supporters on an action; the action card in the
  priority popup; the primary initiative that counts (archived drops,
  completed stays) and picked objectives without one; every owner
  named; a session's site and year shared by Priorities and
  Improvement; proposed priorities (direct reports propose, the owner
  or an admin accepts); pillars per year (year view, from-year renames
  and moves, a priority's sub-pillar per year, ended not deleted);
  directory add in every picker, admins only. Schema on dev:
  `ben_supportersjson`, `ben_objectivesjson`, `ben_placementsjson`,
  `ben_succeedsid`. After the import: lock older builds (Settings →
  the release policy).
- **Due-date moves: one rule** (2026-11-16, released as v0.94.0):
  Ben's three choices — a Settings switch (Improvement → Due date
  changes) between "Initiative actions only" (the default) and "All
  actions"; ONE organisation-wide reasons list (add, rename, reorder,
  remove; "Other" always offered and needs a note); only a move LATER
  asks, an earlier date is recorded silently. Every move of an existing
  due date is now on the action's history whoever asked or did not; the
  action dialog lists the moves and cards carry "↷ n". The per-card
  "Reschedule reasons" setting is retired and the Gantt no longer asks
  on every move. Stored in the app row's improvement settings JSON
  (`reschedule`), no schema. A count of moves by reason: TO BUILD in
  tranche 4 as a panel on the Improvement tab (programme E10,
  2026-11-25). Per-site reasons: DECLINED the same day — one
  organisation-wide list stays.
- **The 2026-11-11/12 rounds** (released as v0.93.0): a re-exposed
  document library keeps its columns (levelled with SharePoint at every
  Save and every open of Settings → Documents; unused mappings shelved,
  not pruned); the tile kanban keeps its cards whole and Add action sits
  at the top right of the action card; the Gantt's range controls share
  that row, with 26w, 52w, All and ‹ › paging. The per-column "+N more" on the tile kanban followed in
  v0.96.0.

- **The 2026-11-06 issue round** (`issues-plan-2026-11-06.md`): managing
  an org is its owner or the owner's direct reports; initiatives link only
  to priorities at an org the person manages — upward linking ended, pull
  first (existing links kept); a pull is adopted as-is or customised, an
  adopted priority can be customised or dropped. The open question —
  should direct reports also see confidential initiatives — was
  ANSWERED NO by Ben on 2026-11-24 (programme C5): ownership, roles and
  admins only; a direct report is let in by a role on the initiative.

- **The release gate first fired at v0.88.1** (2026-11-02): until then
  every build stamped itself `-dirty` through the generated UAT file and
  no build could record itself as current (`release-gate-2026-10-31.md`
  "Found 2026-11-02"). A running client gets the
  banner only, so no edit is ever thrown away.
- **Controller standing keeps the group listing** (2026-11-01,
  `membership-roads-2026-11-01.md`): measured faster than the one-user
  filter query and live rather than eventually consistent; the path
  road rejected (its 404 names the group). The register paints the
  remembered standing at once. Switch roads only if a group ever pages.
- **Roster reads page** (`allWhere`, 2026-11-01) and **admin over an
  initiative is one scoped rule** (site admins over their own site).
- **Ingestion grid ticks sync in place** (Ellen Black, 2026-11-02);
  every other repaint restores the scroll offsets.
- **LeanBoard Utilities** (2026-11-03/05): Outlook-only connections; the
  result emailed, Teams dropped (a chat cannot carry a file without
  OneDrive); task links never send by themselves.
- **Notice given in Cadence** (2026-11-09, released as v0.92.0): hours from the
  invite (or a series' creation, or a move) to the start, flagged under
  24 h; a one-off the person organised counts from the draft, a
  forwarded invite from when it reached this calendar.
- **Date arithmetic by calendar fields** (2026-11-06): the weekly bucket
  walked by milliseconds and lost a day across a daylight-saving change
  once the machine sat in a DST zone — two tests green in Brisbane, red
  in Auckland. `addDays` in `shared/schema/buckets.ts` is the rule.

## Near-term (ordered — Ben, 2026-08-07)

1. ~~**Document-control notifications.**~~ **BUILT 2026-08-08
   (v0.37.0)** — N0 probe → work link (`ltkmode=work`) → the notify
   panel on every lifecycle done-state → 5G access-request moments.
   Teams chat preferred, Outlook alternative, sent at-action by the
   actor; design of record in `leanboard-notifications-plan.md`.
   At-action only — reminder push stays a cookbook add-on.
2. ~~**Full UI design review** (Ben) + resulting tweaks.~~ **DONE
   2026-08-08 (v0.37.0)** — the D6 R1–R10 slate from
   `documents-integration-plan.md` plus field-reported fixes.
3. ~~**Document Control Health report.**~~ **BUILT 2026-08-08** —
   register kebab, gated on docAdmin (controllers + app admins).
   Checks are grounded in MAPPED ROLES, because the app can only judge
   what it has been told means something: no recognised approval
   status, no owner, review overdue, no review date, untagged (warn);
   no document type, no document ID, checked out right now (info). A
   check whose role is unmapped is REPORTED AS SKIPPED, never silently
   passed. Scans EVERY library except templates (Ben, 2026-08-08) and
   except the upload staging library (files mid-handoff are meant to be
   transient) — deliberately NOT the nav's selection, or the report
   would describe a filtered view as if it were the corpus — capped at
   2000 with the cap stated. Lifecycle checks (status, reviews) apply
   to CONTROLLED documents only: a working draft owes no approval
   status, and flagging every one would bury the real findings; the
   report states that split on screen. Findings
   collapse to counts, expand to documents, and a document click opens
   its overlay to fix it; overdue/missing reviews carry a by-owner
   tally; Export CSV for the full list. Pure `controlHealth` +
   `tallyByOwner` in model.ts, 7 tests.
4. ~~**Hub board card: documents needing review.**~~ **DECIDED +
   BUILT 2026-08-08 as a tab count**, not a card. The design review
   found two blockers for a real card: LeanHub's API has no
   "extra section" hook (only setMeetings/setActions/setBoards/
   setExtraTabs…), so a card needs a CONTROL change and a solution
   deploy, not `pac code push`; and a card that queries SharePoint on
   the landing path works against the import gate and the startup
   budget. Ben chose the tab count. Shipped: "Documents · 3" on the hub
   tab, fed by the Documents screen's OWN task selector (R7's single
   source — never a second count), remembered per viewer in
   localStorage (src/taskBadge.ts, 6 tests) so it shows on the next
   launch, and re-labelled live when the count changes (LeanHub caches
   extra-tab hosts, so re-labelling does NOT remount the register).
   Aged out after a week rather than asserting a stale number.
   **Known boundary, by design:** the badge reminds you of a backlog
   you have already seen; it cannot discover work that arrived since
   your last visit — the Teams/Outlook notifications do that, better.
   If the badge proves too quiet in practice, the next step is
   extracting the task engine out of docsScreen so the hub can sweep
   independently (~250 lines, the app's most-used panel — deferred
   until there is evidence it is needed).
5. ~~**Favourites left-nav entry.**~~ **BUILT 2026-08-08** — a
   "☆ Favourites · N" row above the Libraries card, filled accent when
   it IS the scope (rule 1: filled = location). It needed no new
   machinery: `favMode` had been waiting since the flat-2.0 pass cut
   the entry point. Signed-in only (favourites are per-person). In
   favourites mode the Folders tree HIDES rather than sitting inert —
   favourite rows carry no field values, so a folder click would look
   like a filter and do nothing — and the empty state names the ⋮ menu
   item that fills it. The libraries below are the way back out.
6. ~~**Phase 6 deployment cookbook** + stale-docs cleanup.~~ **DONE
   2026-08-08** — `deployment-cookbook.md`: the contract (columns only,
   five rules — never write status, never hold a check-out, never touch
   staging, honest identity, notify-don't-duplicate) plus four recipes:
   review-due reminder push (with the work-link shape and retention/
   escalation variants), content-approval hardening (Approve Items cost
   stated; unmeasured against the write bracket — trial on a test
   library), stored watermarked renditions (into the per-library
   rendition folder — the app's read path stays the live PDF), and the
   native-upload relay (declined for Pechey, documented as the road).
   Linked from `deploy-to-new-org.md`. Stale docs swept:
   `master-leanboard.md`'s phase table closed (3–5 shipped as the code
   app), the standard-documents plan's Phase 6 section closed, and this
   queue's items 1–2 struck.

7. **Doc cards refresh — BUILT 2026-08-08** (`b0d8fe5`, `bbb91bc`,
   `9e1a807`; the "NEXT" here was never struck — found at tranche 6's
   walk, 2026-11-27, where F6 became "level the cards with what the
   register has learned since"). The Standard documents card renders
   register-true rows (extracted cells: status chip, owner avatar,
   file-type chip, checkout lock); Document health renders R5 task
   rows; both configured by PASTING a filtered view's Copy link from
   the register (`docsView` — the encoded DocView, rename-proof term
   ids, one source of filter truth), legacy text configs honoured when
   blank. DocsCard also moves off the pre-C3b search feed onto the
   register's RLDAS road, approved-only by default. Plan of record:
   `leanboard-doc-cards-plan.md` parts A/B (Ben, 2026-08-08).
8. **Native upload relay.** U0 **GREEN (Ben's hosted run,
   2026-08-08)**: bytes cross the SDK's file door intact — 64KB up in
   1.1s, 4MB up in 10.4s / down in 0.9s, byte-identical both sizes
   (≈0.4 MB/s up: a size cap and a visible progress state are U2
   requirements, not niceties). The SDK door is `uploadFileToRecord`
   on the DataClient (1.2.7); `ben_ltkupload` deployed to DEV via
   `data/deploy-schema.mjs`, which now grants role privileges
   declaratively (`role: {delete}` — the 2026-08-05 stale-role trap
   closed at the tool). The probe stays as "Test Dataverse upload" in
   Test write access. **U1/U2 PARKED (Ben, 2026-08-08)** — the shipped
   staging handoff stays the upload road; the relay is measured OPEN
   and fully specified (cookbook recipe 2 + plan part C, including the
   alternatives analysis), so picking it up later is authoring one
   flow and building the dialog UI (`u-<stamp>-<name>` staging watch,
   size cap, progress — required at the measured ~0.4 MB/s). The
   table, probe and schema stay: NEXT RELEASE IS STILL
   SCHEMA-CARRYING (prod needs the managed solution re-imported, not
   just an app push).
9. ~~**Content-approval trial — CA0.**~~ **DONE + ADOPTED
   2026-08-08/09.** The bracket held, drafts were walled; the one gap
   (owner's Approve left the item PENDING) became CA1: lifecycle
   commands now publish (`_ModerationStatus = 0`) on every
   reader-facing transition, warned-not-fatal when refused. Ben
   granted Owners & Approvers the Approve Items permission — one-step
   approval confirmed working. Verdict + requirements recorded in
   cookbook recipe 1 and the deploy runbook's permission table. The
   quick-edit niggle CLOSED same day (Ben's call): a property edit on
   a READER-FACING document publishes as part of the save — a
   mid-circulation draft's edit still pends, its moderation wall
   holds, and the plain Check in… deliberately stays unpublished
   (content changes belong to the revision workflow). Same session:
   draft-with-no-reviewers now offers BOTH submits in the decision
   card, "Submit for owner approval" when that is where it lands
   (Ben's flow finding).

Removed by decision (Ben, 2026-08-08): the cookbook's reminder-push
recipe (reviews run on rituals & reporting — no inbox push) and the
stored-watermarked-renditions recipe (a field in the document template,
bound to the status column beside the template's own "uncontrolled if
printed" wording, does the watermark's job — no flow, no stored
artefact).

10. ~~**Settings consolidation Part II.**~~ **BUILT 2026-08-10**
    (S0–S3, unreleased): the one Document Columns manager — drag rows
    across sub-heading groups, —/✓/★ per-type cells — with Libraries
    first; every surface (register, docs card, chooser, filters, add
    form, edit properties, properties pane) answers from the cells;
    dialogs sectioned by the groups; C5 templates + per-library grid
    retired from the UI (data dormant, mirror keeps flags true);
    Health names type-relevance drift. Saved views untouched. Ben's
    hosted checks pending; design of record in
    `leanboard-docs-settings-consolidation-plan.md` Part II.

## Cards & embed tranche — carried forward (2026-08-18)

Shipped v0.45.0–v0.46.0 (all app-only): Capture Flag column, Capture
rollup, Canvas card + studio design mode, Canvas rollup, universal
＋ Action in the focused editor, kebab into the title bar, Embed
Present-in-window + ⧉ chip + "Not showing?" hint. Open items:

- **Power BI embed on Windows: NOT AN ISSUE now** (Ben, 2026-12-31: "I
  haven't seen the windows sign in loop"). No work. If it comes back, the
  policy to try is in the cookbook section under "Checked again". What IS
  open is too many sign-ins: "one Power BI sign-in for a board" above.
- **Power BI embed on Windows (browser platform).** Diagnosis of record
  in `deployment-cookbook.md` → Power BI embed prerequisites. TO DO
  (Ben/IT): raise the Microsoft/Chromium report (player frame lacks
  `allow="local-network-access"`; Teams precedent #2919); verify the
  Chrome `CloudAPAuthEnabled` lever on one machine before any device-
  group policy; decide meeting-room device policy. **Embed-token relay
  (Dataverse Custom API + service principal + Power BI GenerateToken,
  needs capacity) — ON HOLD (Ben, 2026-08-18)**; specified in the
  cookbook section and the 2026-08-18 conversation: SP setup, tenant
  setting, workspace access, GenerateToken with effective identity for
  RLS, powerbi-client SDK mode on the Embed card, token refresh.
- **Canvas rollup status/choice filter** — fast-follow if portfolios
  grow (logged in the canvas plan).
- **Capture card inline add-row** — only if testers find the row dialog
  slow (decision 8 in the canvas plan: capture keeps its dialog).
- **Design-review findings** (the ⚐ Report queue) — triage drives the
  next tranche.

## Future (formally logged, no date)

- **SOP review & sign-off card (was 5E).** Redesigned 2026-08-07: not a
  DMS command but a **LeanBoard card** where crews review and sign off
  SOP updates as part of their board ritual. Would still need the
  acknowledgement schema (`ben_ltkdocack` — the first schema release
  since v0.25.0) but the surface is the board, not the register.
  Replaces the parked "5E acknowledgement ledger" design.
- **Chatbot link-out.** Parked until Pechey chooses a chatbot — build
  the button when there is something real to link to. (Original Phase 6
  deferral, re-affirmed 2026-08-07.)
- **Native file upload — DONE 2026-10-27.** Bytes cross the connector
  when the body is declared `format: "binary"` (the 2026-08-03
  carriages never declared it). Add document uploads from the device;
  Replace content writes in place through Update file. STANDING RULE
  (kept): any commit that bumps @microsoft/power-apps re-runs the
  write-access probe, whose binary steps must stay green.
- **Live-tiles cost bounding.** Watch item (re-affirmed 2026-08-07) —
  act only if refresh cost shows up in practice.

## BBA requirements backlog (Ben's disposition, 2026-08-13)

From `bba-dms-gap-analysis.md` — the items dispositioned to backlog
(the NEXT tranche — governed hashtags, generic document linking +
management-system filters, audit trail — is tracked in its own plan
when written):


- **Workflow depth (FR-WF-003/007/009/011 MUST; WF-004/008/010,
  TM-002/003).** Regulator-approved gate, approval timeframes,
  delegation, formal on-behalf records, simple content revisions,
  change requests, DocuSign, template self-lifecycle, co-authoring.
- **Acknowledgement (FR-DI-001/002, RP ack KPIs).** The 5E sign-off
  card design stands; needs the ben_ltkdocack schema (road proven).
- **Retention & disposal (FR-VR-004/005/011).** retainUntil stays
  inert until this is picked up; Purview labels + owner disposal
  review.
- **Reporting completeness (FR-RP-001/002/008 tails).** % on-time
  review compliance KPI, acknowledgement KPIs (after 5E), PDF register
  export.

**Decisions of record from the same disposition:**
- Document numbering (FR-LC-002/006): PARKED (Ben, 2026-08-15) —
  the document ID stays a MANUAL field carrying legacy numbering; no
  auto-generation is built. Health already flags controlled documents
  missing an ID, which is the whole guard a manual scheme needs.
- PDF/reader layer (FR-DI-005/006/007, LC-003): handled IN the
  documents — a status stamp field bound to the status column; no
  app-side rendering. Too difficult to implement reliably.
- Push notifications (FR-NT-002/003/004): DECIDED AGAINST — rituals
  and pull surfaces are the mechanism; at-action notify panel only.
- Per-document confidentiality (FR-AC-005): REJECTED as too risky —
  library-level confidentiality controls only.
- Guest/auditor access (FR-AC-007): parked indefinitely.
- Bulk curated ingestion (FR-IM-002/006): ~~met by the existing
  spreadsheet process outside the app~~ — BUILT in the app 2026-10-08/09
  (document-ingestion-proposal-2026-10.md); see "Document ingestion"
  below for what stays open.
- AI assistant (FR-AI-*): a future project iteration.

## Actions card — open items (2026-09-30)

- **Standard tasks: design the concept** (issue review 2026-12-08,
  report 17a, DECLINED as asked). Recurring actions were asked for; a
  recurring action is a standard task, and that needs its own design:
  who owns the pattern, what a missed one means, where its record
  lives. Nothing is built. Revisit when there is a design.
- **A checklist inside an action** (report 17b, to the backlog
  2026-12-09). Needs more work; to be designed beside standard tasks.
- **"Tell the others" on a comment** (report 17c, built v0.104.0):
  not offered while a NEW action is being raised (its row does not
  exist yet), and delivery has not been confirmed by a second account.

- The view a person chooses (List | Kanban | Gantt) is kept for the
  session only — LEFT AS IT IS (Ben, 2026-11-24, programme E5).
- "Download PNG / SVG" from the card's menu draws the control's own
  styles; with the app's Gantt in the Gantt view the download is not
  styled. Use the Gantt's own Export CSV, or switch view to download.
- The kanban column is still named "Verify" (it is also used on
  meeting boards without endorsement) while everything else says
  "endorsement".
- Tile pictures (used when a board is switched away from Live) can
  lag one edit when a card is left within ~½ s of typing: the
  picture is drawn on a delay and the flushed save carries whatever
  picture it has. Live boards, the default, are unaffected.

## Feedback round 1 — open items (2026-10-07)

Plan and status: user-feedback-plan-2026-10.md; walkthrough outcome:
user-feedback-test-script-2026-10.md. Released v0.65.0 / v0.65.1.

- **Tranche D — the limited phone register**: RELEASED in v0.66.0
  (2026-10-07; search, four selects incl. library, one-column list,
  full-bleed viewer; folders and the column set stay desktop).
- **Phone layout of the other tabs**: reviewed 2026-10-07
  (docs/mobile-review-2026-10.md) — M1 frame (top bar, tab strip,
  action rows), M2 ritual board, M3 priorities walk, M4 initiative
  screen, M5 cadence day view; value drivers / settings desktop-only.
  M1–M5 ALL BUILT and RELEASED in v0.66.0 (2026-10-07; M2 leaves four
  card tile layouts to narrow per card: SQDPC, RiskMatrix, RACI,
  Fishbone).
- **Settings after v0.67.0 (2026-10-08)**: site admins no longer see a
  Ritual categories list (it moved to the super-admin Branding tab);
  the Priorities settings
  tab is super-admin only now that only pillars and the period rule
  remain. The priorities poster scales a crowded view down rather than
  paginating — a floor on the scale (and a second page) only if a site
  ever has too many columns to read.
- ~~**Hierarchy in filters** (report 36): a parent term such as SMELTER
  including every term beneath it when ticked.~~ BUILT in v0.74.0 as
  item 13 of the 2026-10-18 round ("Filters reach every level", passed
  by Ben 2026-10-19); struck 2026-11-27 at tranche 6's walk (F11).
- **Waiting on people**: report 2 (what Marie clicked — the message
  is Power Apps' own package validation); reports 38 / 40 (Ben checks
  a failing preview file for a sensitivity label); report 12 (Ellen
  confirms named views hold on v0.63+).
- **Translation** (report 48): a strategy question, parked.

## Term store & processes — the plan (2026-10-12)

- **One-way sync as the rule** (proposal §8): write-through and the
  owed-push queue BUILT 2026-10-12. Left: the verifier's Adopt
  (reverse import of a good-faith term), move as create + retire +
  carry (needs §7.2, carry the documents), the set's open-for-tagging
  flag off (probe `isOpen` on v2.1), the contributor group reduced to
  super admins (deploy-guide note). Then §7.4 (rebuild, onboarding
  only).

term-store-proposal-2026-10.md. Steps 1 (the term manager, with
colours), 2 (the rename journal + term binding + ID-first planner +
the sync warning) and 3 (the process model — schema, Settings →
Processes, the site's type, local names; SOLUTION-CARRYING) BUILT
2026-10-12, and 4 (the picker; process on rituals, Cadence, initiatives
with filter and chip, value drivers with by-process dimming) BUILT
2026-10-12, and 5 (the Process area term set — bound beside the
Organisation set, synced from the process model with the binding on
the node, local names as synonyms, the "Process area" column role)
BUILT 2026-10-12. The plan is complete; open: a generic `syncedSets`
list only if a third app-master set appears; synonyms the app pushed
are never removed by the sync (the manager does).

## Documents — open items (2026-12-06)

- **Add document drops `# % &` from a new name; Rename allows them**
  (found 2026-12-06, issue review 2026-12-06). `sanitizeFileName`
  (`docs/model.ts`) removes `~ " # % & * : < > ? / \ { | }` from the
  name typed into Add document and from an ingestion task's folder
  name, silently; `renameProblem` refuses only what SharePoint refuses
  (`" * : < > ? / \ |`). Since v0.103.1 every road carries `# % &`
  as typed (`spAddr`, the newer calls), so nothing technical stands in
  the way of one rule for both — **except upload**: the connector's own
  Create file decodes a name once more, so "100%2B" arrives as "100+"
  (measured 2026-12-06; the probe's upload row reports it as a known
  limit). A `%` must not reach an upload until that is dealt with —
  pre-coding the `%` is the first thing to measure. **To decide:**
  whether Add document should take the same names Rename does, and say
  what it removed when it removes something.

## Document ingestion — open items (2026-10-09, released v0.69.0)

- **Run hardening — RELEASED in v0.98.0 (2026-11-22), unseen running**
  (`ingestion-run-hardening-plan-2026-11-22.md`): refusal reasons saved
  as they happen, one run at a time with an interrupted run told apart
  from a live one, a run that cannot lock its screen, and leftover
  copies named before a run. App-only. The UAT cases are UAT-DOC-095,
  096 (two controllers) and 097.

Released as v0.69.0 (SOLUTION-CARRYING, `ben_ltkingestiontask`); since
then: the spreadsheet round trip (v0.83.0), a task constrained to one
site (v0.84.0), sub-folders walked with read-only paths and a flat
landing (v0.86.0, `ingestion-subfolders-proposal-2026-11-01.md`), ticks
that keep the scroll (v0.88.1).

- **Excel round-trip** (decision 1): phase two only if SharePoint's
  grid view and the app's grid fail users in practice.
- **Throttling guard**: eight files in flight sits under the
  connector's ~600 calls a minute; a throttled call fails the file
  (its glyph says so). If it shows up, drop `IN_FLIGHT` to six or add
  a retry with back-off on 429s.
- **A term renamed since a file was tagged** opens its cell's popover
  unselected (the label no longer resolves to an id) — set it again.
- **Closed tasks** are reachable only through the sheet that closes
  them; a "Closed" filter on the Ingestion tasks panel if controllers
  want to re-read old logs.
- **Re-ingesting an existing document** is refused by design (name /
  document-ID collision); the road is the document's own lifecycle.
- **Register load timing** (Ben, 2026-10-12: "the document tab has
  become slower"): no change touched the list load path, so the
  register's status line (SUPER ADMINS only) now ends with a timing
  readout per load — "loaded in 2.1 s · feed 1.8 s ×2 · count 120 ms",
  the visit's first load clocked from the tab opening ("3.4 s after
  opening · feed … · app data …") so the config read and the pre-list
  work show (hover for the call-by-call list; a throttled call reads
  "refused"). Dev readouts (2026-10-12): under 600 ms to rows. The
  PRODUCTION tooltip (v0.71.0) found it: "Load 1 (next page, scroll,
  started 0.1 s after opening)" — the list's near-end sentinel fired
  on the empty list and paged a full unfiltered 50 rows (8 feed calls,
  10 s of SharePoint) while the real first load waited as a replayed
  reset at 4.2 s; the status-vocabulary read (2.1 s) gated that first
  load too. FIXED after v0.71.0: paging only follows a reset
  (`generation === 0` guard), and last visit's status vocabulary opens
  the register at once (localStorage `ltk-docsstatus|site|set`, live
  read refreshes behind). Feed notes now read "kept/returned rows of N
  asked" — one production library needed seven pages for 50 rows,
  which that note will explain (folders dropped client-side?). Read
  the readout on a
  slow load before chasing a cause: a long feed with few calls is
  SharePoint (library growth or a throttle after an ingestion burst);
  a term walk is the filter pane after a term-store edit emptied the
  cache, once per session.

## Initiative links — open items (2026-10-08)

- **Card tile layouts to narrow** per card: SQDPC, RiskMatrix, RACI,
  Fishbone (left from M2).

## Issues — open items (2026-10-06, updated 2026-10-12)

- 2026-10-12: a status change repaints the LIST (a resolved issue
  left the Open list at once instead of on the next visit); a ↻
  Refresh on the filter row; every reporter-facing Teams card quotes
  the reporter's own description under the message ("Your report").

- **The hub's "my part" tick on a multi-assignee action** completes
  the action only when the last part is ticked; there is no "mark the
  whole action done" on the hub — that is the dialog's Closed.

## Priorities — open items (2026-10-02)

- **The load, step two: NOT BUILT** (Ben, 2026-12-14, issue review
  2026-12-13, report 10). Production's readout on v0.104.0: 1.2 s to
  first paint on a fresh open, against 6 to 12 s before step one. Three
  reads tie at 0.7 to 0.8 s (the manager lookup, the saved cards on
  initiative boards, the initiatives and then their readings), so
  trimming one gains nothing visible. "Paint first" declined unless
  first paint passes about 2 s in production.
- **Ask for less on the saved-cards read** (found 2026-12-14, same
  report). `rowsForInitiativeBoards` (`store/cards.ts`) fetches every
  column of every live card on every initiative board, the stored
  picture included; the tallies read `outputJson` alone
  (`improvement/metricValues.ts`). Small. Its gain is NOT measured:
  build it when a readout names that read as the slowest.

- **Left by the 2026-12-13 round** (none asked for; each has its
  trigger in `issue-review-2026-12-13.md`, "Deferred and declined").
  The other organisation's OWN priorities in an initiative's link
  picker (today it offers the initiative's org and above). "Extend
  all…" on the row of priorities waiting for a year (one click each
  was Ben's choice; add it if a real year change shows the need).
  Ending a pillar by hand also ending its sub-pillars (the rule now
  copes with one that was not). A proposal to an organisation in
  ANOTHER company (the cascade is read per company). One Teams message
  when two organisations are added in one save (offered for one).
  Removing an action's or an initiative's attachments when the parent
  is deleted (only a priority's are).
- **Forgotten open priorities: DECLINED** (Ben, 2026-11-24, programme
  D7; first "start without it" on 2026-10-02). A priority with no
  planned end never flags, and that is the rule.
- **An initiative's span is label-based.** Its start is the period
  label on its details; the end is stamped on completion / archive.
  An initiative whose label was never set shows in every year — LEFT
  AS IT IS (Ben, 2026-11-24, programme D8).
- **Re-parenting** (programme D9, built 2026-11-25): a re-parented
  priority always takes its new parent's sub-pillar, the priorities
  made from it follow, and a message is offered. The parent's Cascade
  tab still lists one level (two levels at most, 2026-11-18). A
  re-parented priority keeps its owner and order.
- **Custom periods: REMOVED 2026-11-24** (programme D10). Calendar
  year is the only period; financial year and custom labels are gone
  from Settings and the model. Dev and production were already
  calendar year with no prefix.

## Metrics — open items (2026-11-19)

- **A financial year for one metric** (issue review 2026-12-08, report
  1, deferred 2026-12-09). Custom periods were removed on 2026-11-24,
  so this would be per metric. Waits on the reporter naming the
  metric.
- **Remove the older-rule Objectives tab** in a later release, once
  production has pressed "Convert measures" (report 10's walk: left
  exactly as it is until then).

Raised while Ben tested the priorities build on dev (a tile's sparkline
did not look like the same metric's chart). Nothing here is built.

- **One span for a metric's pictures.** The sparkline (priority tile,
  initiative row, executive summary) draws the last 12 READINGS,
  evenly spaced, whatever their age. The Metrics card chart draws the
  13-week page around today. Same series, different spans: the Yield
  driver on dev showed an 11-point climb on the tile and two points on
  the card. **Decided (Ben, 2026-11-19): leave it** — the sparkline
  stays the last 12 readings. Kept here as the explanation, not as work.
- **A stale metric looks current: MARKED, 2026-11-25** (programme D1).
  Stale = a period of its cadence ended more than five working days
  ago with no reading in it or since (Ben's rule). A mark only: the
  status rule still judges the last reading, by his choice.
- **The Metrics card chart opens around today.** A metric last filled
  in weeks ago opens almost empty, though its history is there.
  Offered: open on the page that holds the latest reading, or show a
  "latest reading: <date>" link that jumps to it.
- **Readings are read from the beginning of time.** To find a metric's
  last value and its tail, the page reads every reading the metric has
  ever had (`loadMetricLasts`, `loadOwnMetricLasts`: 1900 to 2999).
  Fine today. Bound it to a window, or read the last N, before a daily
  or shiftly metric has a year of history.
- **A priority's own metrics: two reads each at page load** (readings
  and spec). The readings coalesce into one query; the spec reads do
  not. Batch them if priorities come to carry many metrics.
- **Removing a metric leaves its readings: BUILT 2026-11-24**
  (programme C8) — the × counts them and asks, and they are deleted.
- **A priority's own metric stays own: BUILT 2026-11-25** (programme
  D5) — Link… and Promote… move its readings into the driver's series,
  after a question that counts them.
- **The values grid's note says "this card's own readings"** when it
  is opened from a priority. Wording only.
- **Short of plan and outside the limits read the same on a priority.**
  Both turn the edge to the off-track colour (the initiative rule,
  applied to a priority's own metrics). Ben has seen it and not asked
  for a change; listed so the rule is on record.

## Initiative stages — open items (2026-09-29)

- A revert needs no approval (Ben's call, 2026-09-29; CONFIRMED
  2026-11-24, programme E17 part 1 — no approver, no message to the
  endorsers).
- Gate snapshots taken before a revert are kept; BUILT 2026-11-24
  (programme E17 part 2): they read "reverted <date>" or "superseded",
  older ones folded under the newest of their stage.

## Improvement / KPI tranche — open items (2026-09-24)

Everything through v0.55.0 is built; these are the decisions and
deferrals still open (details in leanboard-cascade-improvement-plan.md).

- **P10 Reporting** — designed (plan §4), not built. Walked 2026-11-28
  (programme C9): LEFT by Ben. The September design predates the
  status rule, the calendar year as the only period and the executive
  summary — REFRESH THE DESIGN before it is walked again (about four
  hours, with a harness picture); a first slice of four tiles is about
  twelve.
- **Simulate** — parked 2026-09-09 (button hidden, code kept). Reviving
  it needs a home for BASELINE again (its entry surface went with the
  period tiles). **Checked 2026-11-27 (programme E16): the parked code
  still runs** (`harness/simulate.html`); Ben left it parked. A revival
  is about six hours with a Baseline row in the values grid, two
  without; Adopt's write and the player were not seen.
- **Endorsement** — built 2026-09-30 (see "Actions card" above for the
  Verify column's name). The endorser is not messaged — a count in
  the app only, Ben's call.
- **Evidence attach on actions: BUILT in v0.95** as attachments and
  links on an action (`ben_ltkattachment`; the old `ben_ltkactionfile`
  was never used and stays in the solution). Remaining, chosen by Ben
  2026-11-25 (programme E11): the endorse review shows "📎 n".
- **Confidential actions, hardened** — a separately secured table with
  per-record sharing if app-level hiding ever proves insufficient.
  Walked 2026-11-28 (programme E12): LEFT by Ben. Every table is
  organisation-owned, so it needs a NEW user-owned table, a User-depth
  role and a share per person per action; the sharing call is unproven
  from a code app; days, not 12–16 hours; actions only. A four-hour
  spike on dev is the first step if it is ever wanted.
- **Organisation-scope Actions read** — TO BUILD in tranche 4
  (programme E13, 2026-11-25): the org of an action's assignees, and
  the org it was raised at, go on the action row (two columns, SCHEMA-
  CARRYING) so the server filters; the whole-company scope paints as
  it loads.
- **A site rename does not reach initiatives or priorities** (found
  2026-11-25 while building the org stamp; NOT built, older than this
  work). Settings → Organisation → Rename site rewrites the site's
  settings row, its boards, its people, its process tree and the
  Organisation term set. It does not rewrite `ben_site` on
  `ben_ltkinitiative` or the org on `ben_ltkpriority`, so a renamed
  site's initiatives and priorities stay under the old name and leave
  its scope. Department and area renames have the same gap. To walk
  with Ben before any real rename; the action org stamp (E13) is moved
  as text for this reason.
- **The initiative actions read** (raised 2026-11-25, not built):
  `actionsForInitiatives` reads every action of every initiative, open
  and closed, for the Priorities page, the Improvement tab and the hub.
  With thousands of actions this is the heavier read. Closed actions
  feed the Done counts, so narrowing it is a rule question — walk it
  with Ben.
- **Picklist option library** (site-level reusable option sets) and a
  **target-state row** for picklist KPIs — if the same lists keep being
  retyped / a "short of plan" state is wanted. Walked 2026-11-27
  (programme E14): both LEFT by Ben — no report asks for either; the
  target state would need the ORDER of a picklist's options to mean
  its progression.
- **Standalone KPI cards as good/bad or picklist** — drivers and own
  initiative metrics have it; standalone meeting-board cards are numeric.
  BUILT 2026-11-27 on dev, unreleased (programme E15, tranche 7):
  "Tracking" in the KPI card's settings;
  `controls/KpiTrendCard/tracking.ts`.
- **Secondary organisations on a ritual: BUILT 2026-11-24** (programme
  G8) — a site admin there sees it in Settings › Rituals and opens it;
  Edit, Replicate and Archive stay with the site that runs it.
- **Metrics card on hand-deleted boards** returns only on the next Edit
  details save (or Reset board to template).

## Done / no longer tracked

- **Removed by Ben, 2026-11-22** (the backlog checklist): everything
  listed as owed by him with no code — re-running the v0.98.0 release
  workflow and re-importing, clearing dev's test data, the issue
  replies, the UAT library's Linked documents column, Kat's Dataverse
  role, Casting's featured types, Ellen's seven document types, the
  governance guidance question for Holly, telling leaders before the
  status rule — and every "released but not yet checked" entry
  (v0.93.0 to v0.98.0, his pending passes, the Utilities checks, the
  pilot users' seven confirmations). The release ledger and
  `../CLAUDE.md` still record v0.98.0 as released unseen running. Also
  removed as work: folder contents for "/:f:/g/" sharing links, the
  issues export's non-image attachments and split by size, computed
  canvas fields, a dismissible prompt beside the release banner, a
  read-only Ritual categories view for site admins.

- Folder counts REMOVED (Ben, 2026-08-08, UI design review): they cost
  one id-and-org query per library after every register reload, and
  same-named departments merged their numbers. The tree is pure
  navigation; the walk now also serves from a localStorage cache
  (screen trees only — drift/sync always walk live). This DISSOLVED the
  "duplicate-label term counts" investigation.

- Table display-name renames ("LTK …" → "LeanBoard …") — done by hand
  in the portal (Ben, 2026-08-07).
- "Effective Dae" column label, marketing@'s leftover Entra ownership,
  Dev-role check (`ben_ltkdoclibrary` + Delete privilege) — all fixed
  by Ben in the portals (2026-08-07).
