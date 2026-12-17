# Help callouts on the live screen — plan

**APPROVED by Ben 2026-12-17 ("Approve, walk me through stage 0"). Nothing is built yet.** Ben asked (2026-12-17) how hard
an in-app help guide by overlay would be, was given four options, and
chose to plan the first: callouts on the live screen. This document
records what the code showed, his answers to seven clarifying
questions taken one at a time, and the plan that follows from them.

## What the code showed (2026-12-17)

| Fact | What it means |
|---|---|
| No help or tour exists | Everything is new |
| Per-person preferences exist (`mergeUserPrefs`) | "Seen" needs no schema |
| One placing rule (`shared/ui/placePopup.ts`, `tools/popup-gate.mjs`) | The callout's bubble uses it |
| The UAT scripts are compiled from markdown into the build (`tools/uat-compile.mjs`) | Callout words can be written the same way |
| Few elements carry a stable name (`data-*` is sparse) | The main work: a name on each thing a callout points at |
| Screens clear and repaint; popups are `.app-modal-overlay` layers (z 10000; menus 10001; prompts 10500) | The help finds the surface in front, and follows a repaint |
| The shell chunk is near its ceiling (24.5 of 27 kB) | The engine loads on demand |
| No third-party code but `vendor/qr` | The engine is written here |
| A stored picture leaves out what is marked `SCREEN_ONLY` | The callouts are a layer of their own and never touch a screen's elements |
| About 17 popups open from Priorities and Improvement | Each can have a set of callouts, or none |

## The design, as put to Ben

- The help acts on WHATEVER IS IN FRONT: a tab, a popup over it, a tab
  inside a popup. A ⋮ menu or a hover tip cannot be open while callouts
  show, so its callout sits on the button that opens it.
- A callout points at a NAME (one line where the element is made), not
  at a position, a style or a label. The words are in one text file a
  screen, keyed by those names, compiled into the build.
- A build check both ways: every name in the words exists in the code,
  and every name in the code has words.
- A callout reads a button's label off the screen and does not repeat
  it, so a rename cannot make it wrong.
- One set for everyone: a callout whose element is not on this
  person's screen is left out and the rest renumber.
- A screen's change updates its callouts in the same commit, and each
  release lists the sets whose screens changed (as the UAT delta does).

## Decisions of record

| # | Question | Decision |
|---|---|---|
| 1 | Where the words live, and who can change them | **BOTH: shipped words, which a company can override in Settings** (Ben, 2026-12-17: "Option 3"). I recommended the build alone, and told him why: it is the only choice where the build catches every broken callout, and an override can go stale unseen when the shipped words under it are corrected. It makes the work SOLUTION-CARRYING (a place to store the overrides) and adds an editor, about 4 to 5 days. To blunt the risk I named: each override records WHICH shipped words it replaced, so Settings can say "the shipped words have changed since this was written" |
| 1a | The style of the shipped words | **ASD-STE100 (Simplified Technical English), to about 80%, leaving room for warmth** (Ben, the same message). See "The writing standard" below |

| 2 | How help is opened | **CHANGED 2026-12-17 after his test walk — see "The button moves to the top bar" at the foot: Help in the app's top bar for a screen, a "?" in a popup's own header.** As first decided: **A "?" that belongs to whatever is in front** (Ben, 2026-12-17: "Choice 1"; recommended): at the end of a tab's toolbar, and on a popup's top-right corner just outside the box, drawn by the help layer itself so no screen or popup is changed to carry it; shown only where callouts exist. With it, the "?" key when no box is being typed in (offered with the choice, not objected to). Offered and not taken: one floating "?" in a corner (it collides with Save at the bottom right of popups and ⋮ at the top right), and a key alone |

| 3 | Which screens come first | **EVERYTHING THE TRAINING COVERS, on Priorities and Improvement** (Ben, 2026-12-17, changing his first answer one question later: "I was wrong. It should have been everything the training covers - priorities and improvement."). About 110 callouts on 16 screens: the Priorities matrix; a priority's popup, tab by tab; the Add priority dialog; the decision zone; the executive summary; the Improvement list; the new-initiative form; Edit details; an initiative's board overview and header. I had recommended the reading path alone (about 35 on 6) so the engine met real users with the least content; his first answer took that, and this one replaces it. The Problems and Messages cards stay for later (meeting boards are built differently) |
| 4 | How a callout is read | **MARKERS, WITH A LIST BESIDE THEM** (Ben, the same message: "Choice 1"; recommended): a numbered marker on each thing and one list at the side holding every line; pointing at either lights the other; the help picks the side with fewer markers under it. On a narrow window or a tablet there is no room for the list, and it falls back to a bubble on a press. A callout is a short name and one or two sentences. Offered and not taken: markers with one bubble at a time (a screen cannot be scanned), and every bubble open at once (they overlap on a busy screen) |

| 5 | What happens on a first visit | **A QUIET MARK** (Ben, 2026-12-17: "A quiet mark, next question"; recommended): the "?" carries a small dot until that person has opened help on that screen once; nothing opens by itself. "Seen" is kept for each person and each screen in the preferences the app already saves (`mergeUserPrefs`). The dot comes back when a screen gains a new callout. Offered and not taken: opening by itself once (the first time is often in a meeting, on a shared screen), and no mark at all |

| 6 | Phones | **LEFT OUT** (Ben, 2026-12-17: "Leave phones out - not needed at all at this stage. Add it to the backlog as a potential idea for the future."; recommended): no "?" on a phone. A tablet or a narrow desktop window still gets help, as markers with a bubble on a press. Offered and not taken: full callouts on the phone's own layout (every screen named twice, about 3 days and double the upkeep), and a plain list with no markers (it cannot tell what is on the phone's version of a screen). On the backlog as an idea |

| 7 | Links to the training material | **ONE LINK FOR EACH SCREEN** (Ben, 2026-12-17: "One link for each screen, write the plan."; recommended): at the foot of the list, "More about this screen", going wherever the company points it; set in the Settings editor; not shown where none is set. The shipped help carries no links: each tenant keeps its training somewhere else. Offered and not taken: a link on any callout (up to 110 to keep, and a link breaks without any change to the app), and none |
| 8 | Load | **Raised by Ben with decision 7: "how do we ensure the help doesn't slow down general load - i.e. does the help text only get called/loaded when the feature is selected?"** Yes, and the plan is built round it: see "What loads, and when" |

## The writing standard (decision 1a)

Shown to Ben 2026-12-17 and not corrected.

| Held to, and checked by the build | Relaxed, for warmth |
|---|---|
| One instruction to a sentence | The approved-word dictionary is a guide, not a gate |
| 20 words at most for an instruction, 25 for a description | "You" and "your" are used freely |
| The active voice; the command form for an instruction | One friendly phrase where it helps |
| One word for one thing: the app's own names are the list | Contractions are allowed |
| No string of more than three nouns (held to in the writing; NOT build-checked, see stage 0 item 5) | |

"80%" is the share of shipped callouts that pass every rule in the
left column. The build reports the figure and fails below it. Three
limits told to him: I cannot certify against the standard's dictionary
(no checker here; the specification is free on request from ASD and I
would work from his copy); the figure means nothing until it is
defined, hence the above; a company's override is its own and gets a
warning in the editor at most, never a refusal.

## What loads, and when (decision 8)

The rule: **nothing of help is fetched, parsed or run until a person
presses "?"** — and it is checked by the build, not promised.

| Moment | What help costs |
|---|---|
| The app starts | Nothing. No help code in the opening bundle, no request, no listener |
| A screen that has callouts opens | Its "?" button: a few hundred bytes that are part of that screen's own code, and one attribute on each named element. No request. Nothing watches the page |
| The dot on the "?" | Read from the preferences the hub has ALREADY loaded at start. Where they are not in memory (a screen opened by a link, without the hub) the dot is simply not shown: a dot never causes a read |
| "?" is pressed for the first time | Three things, together: the engine (a chunk of its own, about 5 kB), the words for that TAB (Priorities' and Improvement's are separate chunks), and ONE read of the company's overrides. Then they are held for the session |
| "?" is pressed again | Nothing is fetched |
| Help is closed | Its layer is removed and its watchers stop. Nothing runs at rest |

**How it is kept that way.**

- The "?" is placed by ONE line where a screen or popup is built
  (`helpButton(surface)`), not by something that watches for popups
  opening. *This corrects what I told Ben at question 2* — that the
  help layer would draw the button "so no screen or popup has to be
  changed". Drawing it from outside needs a watcher that runs for
  everyone all the time, which is the cost he is asking me to avoid;
  and every screen is being touched anyway, to name its elements. The
  button looks and sits exactly as he chose.
- The engine and the words are reached ONLY by a dynamic import. A
  rule in `tools/import-gate.mjs` refuses a static import of
  `src/help/engine` or of a words file from anywhere.
- The chunk report gets a line for the engine and for each words
  chunk, and the `index` line must not move.
- While help is ON it follows a redraw with a watcher on the surface
  in front alone, and scroll and resize listeners; all are removed as
  it closes.
- **Measured, not assumed** (stage 0, 2026-12-17). What I promised here
  was the load readout read before and after on dev. I did NOT hold the
  push for a "before" reading, and told Ben so: the readout times
  Dataverse reads, help makes none, and a run-to-run difference on dev
  is larger than anything 1.8 kB could cause. What was measured
  instead, against the v0.107.0 build:

  | | Before | After |
  |---|---|---|
  | The shell (`index`) | 25,098 bytes | 25,098 |
  | The hub | 66,779 | 66,779 |
  | The Priorities chunk | 118,345 | 120,123 (+1,778: the button, the key listener and twenty names) |
  | The stylesheet | 272,508 | 272,654 (+146: the button) |
  | Fetched at "?" only | — | the engine 12,785 (4.9 kB compressed), the words 2,626 (1.0 kB compressed) |

  In the harness, before "?" was pressed the page had fetched
  `help/help.ts` and nothing else of help; the engine, its styles, its
  rules and `words/pri.generated.json` were fetched on the press. The
  engine is 12.8 kB, not the "about 5 kB" this table first said. The
  readout's list of reads stays Ben's check on dev (UAT-PRI-055): no
  line of it should name help.

## The plan

### The parts

| Part | What it is |
|---|---|
| A name | `data-help="pri.tile.circles"` on an element, set where it is made by `helpName(el, "…")`. A SURFACE (a tab, a popup, a tab inside a popup) is named the same way with `helpSurface(el, "pri.matrix")` |
| The words | `docs/help/priorities.md` and `docs/help/improvement.md`: a heading a surface (its name, its title, the files it covers), then a heading a callout (its name, a short title) and one or two sentences. Their order is the numbering. Compiled by `tools/help-compile.mjs` into one generated chunk a tab, as the UAT scripts are |
| `{label}` | In a callout's words, replaced when shown by the text of the element it points at: a renamed button cannot make the words wrong |
| The build check | `tools/help-gate.mjs`, in `npm run gate` and CI. Every name in the words is in the code and every name in the code has words; names are unique; the writing rules are measured and the build fails under 80% |
| The button | `helpButton(surface)`: the "?" and its dot, a few hundred bytes, static. Pressing it (or the "?" key, when no box is being typed in) loads the engine |
| The engine | `app/src/help/engine.ts`, loaded on demand. Finds the surface in front; takes its callouts whose elements are on screen, in the words' order, and numbers them; draws a marker on each and the list at the side with fewer markers under it (a bubble on a press where there is no room); follows a redraw, a scroll and a resize; Escape or "?" closes. Its own layer, above the popups: it never alters a screen's elements, and a stored picture never holds it |
| An override | A company's own words for a callout, and each screen's link. One row a company a screen in a new table, `ben_ltkhelpoverride`, read once, on the first press of "?". Each override records which shipped words it replaced |
| The editor | Settings → Help, for super admins, a module of its own (the `settings` chunk is at its ceiling). A screen is chosen; its callouts are listed with the shipped words beside a box for the company's; "Use the shipped words" clears one; "the shipped words have changed since this was written" where they have; the screen's link; a gentle warning where an override breaks a writing rule, never a refusal |
| Seen | For each person and each screen, in the preferences the app already saves: the revision of the screen's callouts they last opened. The dot shows while that is behind the build's |

### Defaults I am assuming, for Ben to correct

| Point | As planned |
|---|---|
| Who edits overrides | Super admins, as for the other company-wide settings |
| An override's scope | The company. Not a site, and not a person |
| What an override can change | A callout's words and a screen's link. Not which elements have callouts, nor their order: those are the build's |
| Whether help is used | The editor shows, for each screen, how many people have opened help there (from the "seen" marks). It is the only way to learn whether the work was worth it |
| A menu or a hover tip | Its callout is on the button that opens it |
| Language | English only |

### Stages

Each is built, pushed to dev and test-walked before the next, and all
go out as ONE release.

| Stage | Holds | Days |
|---|---|---|
| 0 | The engine, the button, the words pipeline, the build check and its writing rules, the import and chunk rules. Proven on the Priorities matrix. The load readout before and after | 4 |
| 1 | Priorities: a priority's popup tab by tab, the Add priority dialog, the decision zone, the executive summary | 3 |
| 2 | Improvement: the list, the new-initiative form, Edit details, an initiative's board overview and header | 2.5 |
| 3 | Overrides: the table, the editor in Settings, each screen's link, the "shipped words have changed" mark, the count of people who opened help | 4.5 |
| 4 | The dot, and "seen" | 0.5 |

**About 14 to 15 days.** Solution-carrying: one table. No change to
the Utilities app.

### What is checked, and by whom

| Check | How |
|---|---|
| Parsing the words, numbering, which callouts show, the list's side, `{label}`, an override over shipped words, the stale mark, the revision | vitest |
| Names and words in step; the writing rules | `tools/help-gate.mjs` |
| Nothing of help in the opening bundle | the import gate and the chunk report |
| The layer over a real screen and a real popup | the harness (Priorities already runs there), then Ben on dev |
| Load unchanged | the readout, before and after |
| A second company's overrides; a plain user's view | production, recorded as unseen until then |

### Not in this release

Phones; the Problems and Messages cards and every screen outside
Priorities and Improvement; guided tours that step with Next and Back;
a link on a single callout; any language but English. The first three
are on the backlog.

### The risks I see

| Risk | What is done about it |
|---|---|
| A callout's words fall behind a changed behaviour | The same-commit rule, and a list at each release of the screens that changed. The build cannot catch this one |
| An override goes stale under corrected shipped words | It records what it replaced, and Settings marks it |
| The writing figure is gamed by short empty sentences | It is a floor, not a target; Ben reads the words of each stage in its test walk |
| The standard's dictionary | Not enforced, and not certifiable from here: said to Ben at decision 1a |
| 110 names added across two large screens | Each is one line and changes nothing a person sees; stage 0 proves the pattern on one screen first |

## The walks

### Stage 0 — the engine, proven on the Priorities matrix (walk begun 2026-12-17)

**Read against the code first.** The matrix redraws itself WHOLE on
almost every press (`render()` clears its wrap), so every named
element is replaced each time; a tile's parts repeat on every tile, so
a callout for "the three circles" has ten or more possible targets;
the toolbar is rebuilt with the screen, so the "?" is placed by the
same line each time; the matrix already runs in the harness.

| Item | Decision |
|---|---|
| 1, what the screen does while help is on | **HELD STILL** (Ben, 2026-12-17: "The screen is held still, next item"; recommended): a very light veil over the screen, nothing under it can be pressed, markers and the list on top; "?" or Escape closes and the screen is as it was. Nothing is changed by accident on a shared screen, and the screen cannot redraw under the markers. A popup's help is reached by its own "?". Offered and not taken: the screen stays live and help follows from surface to surface (about a day more, and the engine's hardest problem on a screen that redraws on nearly every press — it can be added later, the markers and list being the same); live, but the first press closes help |
| 2, when a thing repeats | **ONE EXAMPLE** (Ben, 2026-12-17: "One example, next item"; recommended): the engine picks ONE tile — the first in view that has the most named parts — and every tile marker goes on it; the list says "on any tile". A part no tile in view has (charts, with Objectives off) is left out and the rest renumber. The same rule for a row of the Improvement list, an initiative's row in a priority's popup and a pillar's header, without asking again. Offered and not taken: the first of each kind wherever it is (the markers scatter across tiles), and every one (fifty markers on a full matrix) |
| 3, how a marker and the list look | **A NUMBER, AND A RING ON DEMAND** (Ben, 2026-12-17: "choice 1"; recommended; a sketch was shown): a small dark numbered circle on the corner of each thing; a ring round a thing only while it, or its line in the list, is pointed at. Fixed in any case and shown with the choice: a marker is dark and neutral, NEVER green, amber or red (those mean status on these screens); it sits on the thing's top-left corner, half overlapping, and moves to another corner if it would cover a neighbour's marker or fall off the screen. Offered and not taken: a ring round everything always (rings inside rings on a tile), and numbers only (a number on one corner does not show how far a tile reaches) |
| 4, the matrix's callouts | **EVERYTHING: all 20, and NO ceiling on a screen** (Ben, 2026-12-17: "choice 2"). I recommended a core set of 14 with a build-checked ceiling, and told him why: a list that scrolls gets closed, twenty markers crowd one tile and the toolbar, and every later screen tends to grow the same way. What his choice asks of the engine: the list scrolls inside itself and pointing at a marker brings its line into view; up to seven markers on the one example tile, so the corner rule must spread them. **Sizing consequence, told to him:** the plan's ~110 callouts on 16 screens assumed about 7 a screen; with everything on each screen it is nearer 200, about 3 days more words and names (about 17 to 18 days in all). The 20, in order: whose priorities; the year; awaiting a decision (when something waits); Description; Objectives; Executive summary; new priority (managers); the ⋮ menu; a pillar; a sub-pillar; a priority; the coloured edge; the three circles; the charts (Objectives on); the statement; the short description (Description on); Health check (managers); a tile's ⋮ (managers); the status key; waiting for a decision (when something waits). Draft words were shown with the item; each is checked against the code as its element is named, and read by Ben in the test walk |
| 5, the writing check | **THE 80% IS THE ALLOWANCE** (Ben, 2026-12-17: "Choice 1."; recommended): the build lists every callout that breaks a rule, and the rule, and fails only when fewer than 80% of shipped callouts pass. Nothing is marked. The rules it tests: a callout is two sentences at most and its title four words at most; a sentence is 20 words if it opens with a command word (Press, Turn, Point, Use, Choose…), 25 otherwise; a sentence that opens with a command word holds no second one; no "is/are/was/be" followed by a participle (a rough test, it will flag some sound sentences); a list of words that must not appear, each with the app's own word. FIRM, outside the 80%: the word list and the two-sentence limit. **Corrected to him in this item:** "no string of more than three nouns" is NOT checked by the build (telling a noun from a verb needs a dictionary the app does not carry); it is held to in the writing and read by Ben in each test walk. Offered and not taken: each exception marked in the words file, and report only |
| 6, closing help, and the key | **ONLY A DELIBERATE ACT, WITH THE KEY** (Ben, 2026-12-17: "Only a deliberate act, with the key, build stage 0"; recommended): Escape, the "?" again by button or key, or a × at the head of the list. A press on the veil does nothing — the app's own popups mostly do not close on a press outside them. A press on a marker or a marked thing lights its line and draws its ring (how a tablet reads a callout); up and down arrows move through the list; on closing, the keyboard's place returns to the "?". **Corrected to him in this item:** the load table said nothing of help listens at rest; the key needs ONE key listener for the whole app, added the first time a screen places a "?", which checks for "?" and that no box is being typed in and fetches nothing until it matches. He kept the key knowing that. Hosted: the app sits in a frame in the Power Apps player, so the key works only once someone has pressed inside the app — Ben's check on dev |

**Walk closed 2026-12-17; build begun on his word.**

#### Stage 0 built (2026-12-17), on dev for Ben's test walk

| Part | Where |
|---|---|
| What a screen imports | `app/src/help/help.ts` — `helpName`, `helpButton`, the one key listener |
| The engine, its rules, its styles | `app/src/help/helpEngine.ts`, `model.ts`, `helpCss.ts` |
| The words, and what they compile to | `docs/help/priorities.md` → `app/src/help/words/pri.generated.json` (`npm run help`) |
| Reading and measuring the words | `tools/help-parse.mjs`, `tools/help-compile.mjs` |
| The build check | `app/tools/help-gate.mjs`, in `npm run gate` and CI; import gate rule D; the chunk report |
| The matrix | twenty names and the "?" in `priorities/prioritiesScreen.ts` |
| Tests | `helpModel.test.ts`, `helpWords.test.ts` (36); UAT-PRI-051 to 055 |

**Changed from the walk, and why — told to Ben.**

- *The order of the twenty* is the order things sit on the screen
  (toolbar left to right, then the grid downward), not the order of
  item 4's table, which was sorted into "core" and "extra".
- *A tile's ⋮* reads "This menu adds an action, or moves the tile up or
  down." The draft said it edits, cascades and completes: the code
  says otherwise (report 11 of the 2026-12-08 round made that menu
  shortcuts only).
- *A part the example tile lacks is marked on the first tile that has
  it.* Found in the harness: the one tile with a description had no
  charts, so "The charts" vanished with charts in plain view. One
  example still carries everything it can.
- *The list starts under the screen's own "?"* when the two are on the
  same side, so the "?" and the toolbar beside it stay in view.
- *The wheel still scrolls the page under the veil*, and a press on a
  line brings its thing into view: the matrix is longer than a window
  and its foot (the decision zone) has a callout.

**Seen in the harness (Priorities page, 1440 px, then 1000 and 840).**
Nothing of help but `help.ts` fetched before the press; 19 of the 20
marked (no Health check: the harness has none), in order, the tile's
parts on one tile and the charts on the next; pointing at a line rings
its thing and grows its marker; a press through the veil on a tile
opens nothing and lights the smallest thing under it; ↓ and ↑ move
and stop at the ends; with Objectives turned off under an open help
the charts' line goes and the rest renumber; Escape closes and the
keyboard is back on the "?"; the "?" key opens it; at 840 px no list,
a bubble on a press and "Close help"; narrowed with help open it
changes over without closing; the wheel scrolls the page and the
markers follow.

**NOT seen anywhere.** The list moving to the other side on a press
(no marker lay under it at any width tried — the rule has tests, the
move does not); a real tablet's touch; the "?" key inside the Power
Apps player's frame; Health check's callout; a person who cannot
manage (UAT-PRI-052 step 3). The gates were made to fail on purpose
five ways (a lost name, an unnamed and a worked-out name, stale or
banned words, a static import of the engine, an import in `help.ts`)
and each failed with the right message.

**The writing figure:** 20 of 20 pass the testable rules. That says
the sentences are short and plain; it does not say they are good —
Ben reads them in the walk.

**On dev:** build `v0.107.0-19-g8f6567e`, the log printing "App pushed
successfully" (2026-12-17). A picture of it in the harness:
[pictures/stage0-matrix-harness.jpg](help/pictures/stage0-matrix-harness.jpg).
Ben's test walk follows, one test a message.

#### Stage 0 test walk (Ben, on dev, 2026-12-17)

| Test | Result |
|---|---|
| 1, opening help on the matrix: the list under the "?", a dark numbered marker on each thing, one tile carrying the tile's markers, pointing lights line, marker and ring, a press through the veil changes nothing | **PASS** ("Pass, next test") |
| 2, the callouts follow the screen: no "The charts" with Objectives off, no "The short description" with Description off, no gap in the numbers, the two "waiting" lines only while something waits | **PASS** ("Pass, next test"). I asked whether the Health check line was there and its marker on the button; his answer did not say, so that callout stays UNSEEN |
| 3, closing and the keys, in the Power Apps player: the "?" key opens help, ↓ and ↑ move the lit line and stop at each end, a press on the bare veil leaves it open, Escape, the "?" key and the dark "?" each close it, a "?" typed in a text box does not open it, nothing opens over a priority's popup | **PASS** ("Pass, next test") — the key in the player's frame is now SEEN |
| 4, a narrow window (markers alone, a bubble on a press, "Close help") and the load readout (no line names help; pressing "?" adds none) | **PASS** ("Pass, though the styling and position of the question mark are awkward compared to other buttons. Could this always live at the top right of the app? Next to where the add action button typically lives?"). His picture shows the readout at **5.0 s** on dev with stage 0 in. A tablet's touch was not reported: UNSEEN |

**All four passed.** Raised with test 4, to be checked against the code
and answered: the "?" is round where every other toolbar button is a
rounded rectangle, and he asks for it at the top right of the app
beside the add-action button — which would change decision 2 (a "?"
that belongs to whatever is in front).

#### The button moves to the top bar (Ben, 2026-12-17, with test 4)

"the styling and position of the question mark are awkward compared to
other buttons. Could this always live at the top right of the app?
Next to where the add action button typically lives?"

**Checked against the code first.** The top bar is built once in the
shell (`main.ts`): Report, Settings, Add action. Every popup covers it
(a priority's scrim and the ordinary popups are fixed over the whole
window; the bar has no layer of its own), so a bar button cannot serve
a popup — the limit raised at decision 2. The button's code moves into
the shell, the one chunk everyone loads at start.

| Offered | |
|---|---|
| 1. The top bar, and a popup's own header | **CHOSEN** ("The top bar, and a popup's own header, build it"; recommended): "Help" in the top bar directly left of Add action, wearing the bar's own button; a popup carries a small "?" in its header beside its ✕; the "?" key works for both |
| 2. The top bar only | A popup's help by the key alone: unreachable on a tablet |
| 3. Where it was, restyled | Fixes the look and not the place |

Settled with it, as shown to him: Help stays in the bar GREYED on a
screen with no callouts (so Report and Settings do not shift from tab
to tab); no Help on a phone. **This changes decision 2**, which he made
before seeing it; flagged to him as a change, not objected to.

**Built.** `help.ts`: `helpSurface` / `helpNone` (a screen says whether
it has callouts), `helpBarButton` (the shell's one button), `helpButton`
kept for popups (none uses it yet). The engine is handed the button
that opened it and draws a dark copy of it above the veil. The matrix
loses its toolbar "?" and says `helpSurface("pri.matrix", wrap)`; its
phone layout, the executive summary and a board's card say none.

**One more change, found in the harness.** With Help in the top bar the
list no longer started under the matrix's toolbar, and covered either
the year and the organisation or ＋ Priority and ⋮. The list now starts
under WHATEVER stands at the head of its column (`listTop`): the Help
button and a toolbar's buttons. On the matrix nothing is under it.

**Seen in the harness** (which now has a top bar of the app's own
shape): Help in the bar, live on the matrix; nothing of help but
`help.ts` fetched before the press; the list at the right under the
toolbar with no marker beneath it; Help dark while open, and pressing
it closes; Escape closes and the keyboard is back on Help; the "?" key
opens; greyed in the executive summary, where the key does nothing,
and live again on leaving it; with a priority's popup open the scrim
lies over Help and the key does nothing.

**On dev:** build `v0.107.0-25-ga4ecbc9`, the log printing "App pushed
successfully" (2026-12-17). The shell is 26,261 bytes of a 27,669
ceiling (it was 25,098: +1,163 for the bar's button, the key listener
and what a screen calls); the Priorities chunk 119,137 (118,345 before
help). A picture in the harness:
[pictures/stage0-topbar-harness.jpg](help/pictures/stage0-topbar-harness.jpg).
Ben's re-test follows.

**Re-test PASSED** (Ben, on dev, 2026-12-17: "Pass, walk me through
stage 1"): Help in the real top bar left of Add action, the list under
the bar and the toolbar, the dark Help closing it, greyed on the other
tabs, in Settings and in the executive summary, nothing on the "?" key
over a priority's popup. **Stage 0 is closed.** Still unseen: a
tablet's touch; the list changing sides; Health check's callout; a
person who cannot manage.

### Stage 1 — the rest of Priorities (walk begun 2026-12-17)

**Read against the code first.** A priority's popup (`priorities/lifecycle.ts`)
is ONE box that repaints whole when a tab is pressed; its header is the
same on every tab; up to eight tabs (Initiatives, Actions, Commentary,
Objectives, Details, Cascade, Charter, History — Commentary and Charter
only with a primary initiative); the header's buttons end with ✕, and
the popup's "?" goes directly left of it. The executive summary
replaces the matrix and is not a popup: it is opened from Help in the
top bar.

| Item | Decision |
|---|---|
| 1, a popup with tabs | **ONE SCREEN** (Ben, 2026-12-17: "One screen, next item"; recommended): the popup is one surface with one set of words — the header's, then each tab's — and whichever are on the screen show, numbered together. One "More about this screen" link and one dot for the popup. Offered and not taken: eight screens that share a header (a link and a dot for each tab; half a day more; can be added later, the tabs' callouts being grouped by tab in the words file), and eight separate screens (the header's words written eight times) |
| 2, the popup's header | **THE HEADER FIRST, ON EVERY TAB** (Ben, 2026-12-17: "The header first, on every tab, next item"; recommended): numbers run down the screen, the header's things and then the tab's. Twelve callouts, shown with draft words and not corrected: the pillar; the statement; the short description (when it has one); where it stands (proposed, cascaded and waiting, declined); the facts (organisation, year, owner, primary initiative); attachments and links (the 📎 chip, which goes to Details); Add action (who may raise, not on the Actions tab); Add initiative (always, greyed where the person cannot link); Reopen or Propose again; the ⋮ menu (complete, archive, delete); the ⋮ where it is adopted (customise, drop); the tabs. Buttons are headed by their own words. LEFT OUT, told to him: ✕, the "?" itself, the parent-completed bar (it says in full what to do). Accept, Customise, Hold and Decline are walked at item 10. Offered and not taken: the tab's own things numbered first; the header only on the first tab |

**Found while reading item 3 (the Initiatives tab).** An initiative's
row is ONE piece of code (`improvement/initiativeRow.ts`) drawn in
three places: this tab, the Improvement list and the executive
summary. A name on a part of it cannot begin with one screen's name.
So the engine needs one addition, about a quarter of a day: a shared
piece names its parts by a short word (`helpPart("stage", el)`), the
screen names the row itself, and a part's callout is found inside the
row. Whether its WORDS are shared too is item 3's question.
| 3, the Initiatives tab | **THE SHARED ROW'S WORDS ARE WRITTEN ONCE, the same in all three places** (Ben, 2026-12-17: "Written once, the same in all three places, next item"; recommended); a screen may replace one callout where a sentence is only true there. To be applied to every shared piece (action rows, metric charts) WITHOUT asking again — said to him with the choice. Fourteen callouts on the tab, shown with draft words and not corrected: your part (a department's page); the columns; an initiative (shared: "Each row is one initiative. Press it to open its board."); its status; the reasons (the small i); its owner; the stage; the action circles; key metrics; the star (this tab's); the row's ⋮ (this tab's); key metrics on the tile; the primary initiative (when completed or not listed); confidential initiatives. Offered and not taken: words written for each place (twenty-one callouts, three edits to a change) |
| 4, the Actions tab | **THE WHOLE CARD** (Ben, 2026-12-17: "The whole card, next item"; recommended): the tab is the boards' own action card (`controls/ActionBoard/editor.ts`, ~1,600 lines) mounted in the popup, so its callouts are a shared piece, written once and ready for boards later. About 19: the toolbar in every view (the List, Kanban and Gantt buttons; the grouping select; the people filter; "Show all completed"; ＋ Add action), the List view (a heading for each initiative with "This priority" first; an action's row; its PDCA disc; who it is for; its due date; the endorsement column), the Kanban view (a column; a card; the ＋ at a column's head; the "older completed hidden" note), the Gantt view (range and zoom; an initiative's band; an action's bar; today's line — the app's one Gantt, owed in stage 2 anyway). About a day, the largest item of stage 1. **Told to him:** I read the toolbar and list closely and the other two views only enough to count them, so no sentences were drafted here; they are written against the code as each element is named and read by him in the test walk. Offered and not taken: the toolbar and the List view (about 11); the toolbar only (5) |
| 5, the Commentary and Objectives tabs | **A CARD FROM THE INITIATIVE'S BOARD GETS ONE CALLOUT** (Ben, 2026-12-17: "Choice 1"; recommended): the trend chart on Objectives and the charter on the Charter tab each get a single callout saying what the card is and where it is kept; the card's inside waits until callouts reach the initiative board's own cards (backlog). I told him this is short of "everything" and why it differs from the action card: actions are worked on that tab daily; the chart and charter are read here and edited on the board. It settles the Charter tab of item 8. Shown with draft words and not corrected — Commentary, six: whose commentary; Open board ↗; no update for some days; ＋ Add update; the latest update; earlier updates. Objectives, about twelve: a measure's chart; a measure that cannot be drawn; Edit objectives; a measure's row; where its readings are kept; the row's ⋮; Add measure ("A priority shows four measures at most"); a metric to choose; a measure of its own; Done; and two or three for the priority's own measures (`ownMetricsTab.ts`, NOT read closely — written against the code). Offered and not taken: the inside of both cards now (about a day and a half, most of it the charter) |
| 6, the Details tab | **ONE SET, WRITTEN AS DESCRIPTIONS** (Ben, 2026-12-17: "One set, written as descriptions, next item"; recommended): a field's callout says what it is and where its content turns up, and reads right whether the person can edit or not. The fields are one piece of code (`mountPriorityFields`, `priorities/dialogs.ts`) shared with the Add priority dialog, so by item 3's rule the words are written once; a field's callout is headed by its own label read off the screen. Nine, shown with draft words and not corrected: Statement; Short description; Notes; Owner; Start period; Planned end ("Past it, the priority asks for a review and stays open"); Sub-pillar (one for each year); Attachments and links; Save (managers). Offered and not taken: a second set of instructions for managers (eighteen callouts for nine fields) |
| 7 and 8, the Cascade, Charter and History tabs | **TAKEN AS DRAFTED** (Ben, 2026-12-17: "Take these three tabs as drafted, next item"); walked together because none held a choice. Cascade, eight: where it came from (words that fit "Set here, not cascaded from above" too); Change parent / Link to a parent priority; Unlink; an organisation; its tick ("Untick it to take the priority back, and nothing is removed there"); its answer (pending, accepted, customised, on hold, declined); its own version; Send. Charter, three: whose charter and Open board ↗ (the same two lines as Commentary, written once) and the charter itself as ONE callout (item 5). History, two: an entry; the notes. **The popup's size told to him: about 83 callouts** (header 12, Initiatives 14, Actions ~19, Commentary 6, Objectives ~12, Details 9, Cascade 8, Charter 3, History 2), well above what the plan assumed; a new total for the stage is owed after item 11 |
| 9 and 10, adding a priority and the decision zone | **NO HELP ON A PROMPT THAT ASKS ONE THING** (Ben, 2026-12-17: "No help on a prompt that asks one thing, next item"; recommended), to be applied ACROSS THE APP — said to him with the choice: a prompt with a title, a line saying what will happen and one box or two buttons (a reason, a yes or no, a choice of two; about twenty in Priorities) has no "?", and unclear words there are fixed in the prompt itself. Read first: ＋ Priority opens the short Add priority form at the company level and the pull popup below it; both are ordinary popups with no ✕, so their "?" sits at the right end of the title row; the decision zone is part of the matrix; Accept, Customise, Hold and Decline sit in the priority popup's header. Shown with draft words and not corrected — the Add form, five: Statement and Sub-pillar (written once, at Details), what is filled in for you, Pull from above, Add or Propose. The pull popup, six: search; a priority from above; here already; Adopt or Propose as-is; Customise; New priority. The decision zone, six MORE ON THE MATRIX: a waiting priority; on hold; ends before this year; Extend to the year; Unplaced; Place under. Answering, four MORE ON THE POPUP'S HEADER: Accept; Customise; Hold; Decline. Cancel left out, as ✕ was. Offered and not taken: help on every popup (about twenty callouts that repeat the prompt's own sentence) |
| 11, the executive summary, and how the stage is built | **ALL OF IT, THEN ONE TEST WALK** (Ben, 2026-12-17: "Choice 2"). I recommended three parts, each pushed and tested, and told him why: stage 0 changed twice after he saw it, cheaply, because only twenty callouts existed. The summary's list was shown with draft words and not corrected — a screen, opened from Help in the top bar; fifteen, ten of them new: where you are; the pages (dots); PREV and NEXT; Expand all / Collapse all; Exit summary; a priority; its name; its owner; Initiatives (the matrix's three circles, written once); Priority actions; key metrics; the card's ⋮ (the matrix's, written once); Show its initiatives; an initiative's row (the shared row, plus its "Support needed" column here); the last page |

**The size of stage 1, told to him before he chose:** about 118 new
callouts (the popup ~92, the Add form 3, the pull popup 6, the decision
zone 6, the summary 11); with the matrix's 20, Priorities alone is
about 138 where the plan assumed 110 for both tabs. Stage 1 about 6
days where the plan said 3; the whole piece about 20. The growth is
his two choices made knowingly — everything marked, the whole action
card. Four engine additions, about a day: shared pieces that name
their own parts; words written once and used on several screens; a
field's label read off the screen; Escape closing help without closing
the popup beneath.

**Walk closed 2026-12-17; build begun on his choice.**

#### Stage 1 built (2026-12-17), in one piece as he chose

| Part | Where |
|---|---|
| Pieces written once | `docs/help/shared.md` (prefix `shared`): the initiative's row and its header row, a priority's fields, the pull-or-new switch, the action card, its row, the Gantt. Named in their own code: `improvement/initiativeRow.ts`, `priorities/dialogs.ts`, `controls/ActionBoard/editor.ts`, `shared/ui/actionUi.ts`, `improvement/gantt.ts` |
| The naming function for controls and shared code | `shared/ui/helpName.ts` |
| `use`, `same`, `in`, and `>` notes in a words file | `tools/help-parse.mjs` (`resolveHelp`), `tools/help-compile.mjs` |
| The popup | `helpButton("pri.popup", box)` left of ✕ and about seventy names in `priorities/lifecycle.ts`; Objectives in `priorities/measuresTab.ts` |
| Adding and pulling | `modalHelp` in `priorities/dialogs.ts`; `pri.add`, `pri.pull` |
| The decision zone | six more names on the matrix, `priorities/prioritiesScreen.ts` |
| The summary | `helpSurface("pri.summary", wrap)`; names in `priorities/walk.ts` |
| The engine | a part looked for inside its parent's example at any depth; `in`; a field's label; keys caught at the window |
| Tests | 41 in `helpModel.test.ts` and `helpWords.test.ts`; UAT-PRI-056 to 060 |

**The figures.** Five surfaces (the matrix, a priority, adding, pulling,
the summary); 155 callouts placed on them, 138 written (the rest are a
shared piece taken more than once or borrowed words). The writing
figure: 134 of 134 pass the testable rules.

**Changed from the walk, and why — to tell Ben.**

- *The pull-or-new switch is one callout,* "Two ways to add", on both
  popups. The walk listed "Pull from above" on one and "New priority"
  on the other; it is one switch with two sides.
- *Edit objectives and Done are one callout.* They are one button whose
  word changes.
- *Propose again has its own callout,* apart from Reopen: they do
  different things.
- *A priority's own measures get ONE callout,* not the two or three I
  estimated: the editor under it is the Improvement tab's metric
  editor, which is stage 2's.
- *"Take the priority as it is written" became "in its own words"* (the
  pull popup) and "take the priority on" (Accept): the first wording
  tripped the active-voice rule.
- *The summary's ⋮ is headed "The card's ⋮"* over the matrix's words,
  and those words now say "moves the priority", not "the tile".
- *The ghost of an empty action card has no callout:* it already says
  "Tap to add an action".

**Seen in the harness (Priorities page, 1440 px).** The popup's "?"
left of ✕; on each tab the header's callouts and then the tab's
(Initiatives 17 lines with one row carrying its seven parts, the star
and the ⋮; Commentary; Charter; Objectives reading; Details 17 with
each field headed by its own label; Cascade 14; History); Escape closes
help and LEAVES THE POPUP OPEN; the "?" key opens the popup's help
while it is in front; the pull popup and the Add form each with "?" in
the title row and their lines, Escape leaving them open; the summary
live from Help in the top bar, 11 lines, the button reading "Expand
all" then "Collapse all" by its own word. The action card carries its
names in List and Kanban (seen in the card's own harness page).

**NOT seen anywhere.** The action card's callouts INSIDE a priority's
popup (the harness priority has no actions and I could not seed one
through its helper); the Gantt view's callouts; Objectives in its
editing view with rows; Commentary with updates; History with entries;
the reader's Details; a pull popup with priorities to choose; the
decision zone's ended and unplaced callouts; the answering buttons; an
open summary card with initiative rows; the summary's last page; any of
it by a person who cannot manage. All are in UAT-PRI-056 to 060 and in
Ben's test walk.

**On dev:** build `v0.107.0-38-ge76f67b`, the log printing "App pushed
successfully" (2026-12-17). The shell is 26,660 bytes of a 27,669
ceiling (26,261 after stage 0): about 1 kB of headroom is left, which
any later work in the shell must watch. Fetched on a press: the engine
13.1 kB and Priorities' words 18.8 kB (2.6 kB after stage 0). A picture
in the harness:
[pictures/stage1-popup-harness.jpg](help/pictures/stage1-popup-harness.jpg).
Ben's one test walk follows.

#### Stage 1 test walk (Ben, on dev, 2026-12-17)

| Test | Result |
|---|---|
| 1, a priority's popup (UAT-PRI-056): the "?" left of ✕, the header's callouts then the tab's, one initiative row carrying its parts, Escape leaving the popup open, Commentary, Charter and History, the "?" key in front of and behind the popup | **PASS** ("Pass, next test") |
| 2, the Details, Cascade and Objectives tabs (UAT-PRI-057): each field headed by its own label, the Cascade rows with tick and answer on one row, Objectives reading and editing, Add measure | **PASS** ("Pass, next test"). I asked about Objectives' editing rows and the reader's Details, both unseen by me; his answer did not single either out |
| 3, the Actions tab (UAT-PRI-058): the action card's callouts INSIDE the popup in List, Kanban and Gantt — the test I had seen none of through the popup | **PASS** ("Pass, next test"): the card in a popup and the Gantt's callouts are now SEEN, by him |
| 4, adding a priority, the decision zone and answering (UAT-PRI-059): the pull popup and the Add form each with "?" in the title row, Escape leaving the popup open, the waiting tiles at the foot of the matrix, the answering buttons in a waiting priority's header, no "?" on the small prompt that asks why | **PASS** ("Pass, next test") |
| 5, the executive summary (UAT-PRI-060) | **FAILED at step 1** ("I can't see help in the exec summary?"). **My error.** The summary is `position: fixed; inset: 0; z-index: 8000` (`.app-cp-walk-fixed`): it fills the window and COVERS the app's top bar. At item 11 I told him it "is a screen, not a popup, so Help in the top bar opens it", and after building I reported it "seen in the harness" — I had pressed the covered button by script, which a person cannot do. The same was wrong in stage 0's re-test step 5 ("greyed in the summary"), which he passed without being able to see the bar. |

**The fix (2026-12-17), on his existing decision** — a popup, which
covers the top bar, carries its own "?" beside its ✕: the summary has
`helpButton("pri.summary", root)` in its header between Expand all and
✕ Exit summary, wearing those buttons' style; `helpSurface` for the
summary is gone. Only where the summary fills the window (`help: card
=== null`), not as a board's card. UAT-PRI-060 reworded; UAT-PRI-054
no longer asks for a greyed Help in the summary. **Seen this time by a
picture and a press at the button's place:** the top bar's Help is
"covered by" the summary (asked of the page what is on top); the
summary's own "?" is reachable; a real click on it opens "The executive
summary" with eleven lines; a real Escape closes help and leaves the
summary open. [pictures/stage1-summary-harness.jpg](help/pictures/stage1-summary-harness.jpg).
The lesson is in CLAUDE.md.

**The fix on dev:** build `v0.107.0-44-g56309a06`, the log printing
"App pushed successfully" (2026-12-17). Test 5 is given to Ben again.

**Test 5 PASSED on the second go** (Ben, on dev, 2026-12-17: "Pass,
walk me through stage 2"): the summary's own "?", its lines, an open
card's initiative rows, the last page, Escape leaving the summary
open. **All five tests of stage 1 have passed; stage 1 is closed.**
Still unseen by anyone: a person who cannot manage (the reader's
Details was in test 2 and not singled out); a tablet's touch; the list
changing sides; Health check's callout.

### Stage 2 — Improvement (walk begun 2026-12-17)

**Read against the code first.** The list's row is stage 1's shared
initiative row; the list has three views (List, Tiles, Gantt — the
Gantt already written); the tab is an ordinary screen with the top bar
in view (checked against its styling, not by a scripted press); Filters
opens a small panel under its button that closes on a press outside.

| Item | Decision |
|---|---|
| 1, the Improvement list | **FILTERS IS EXPLAINED ON ITS BUTTON** (Ben, 2026-12-17: "On its button, next item"; recommended): one callout on the Filters button says what the list can be narrowed by (process across sites folded in); the panel has no help, as a ⋮ menu has none. Shown with draft words and not corrected — the toolbar, six: whose initiatives; ＋ Initiative; Search; Filters; List, Tiles and Gantt; the ⋮ menu (the due-date moves report). The List view, four new beside the shared header row and shared row: its template; its organisation; your role; the row's ⋮ (the popup's words). The Tiles view, about four, to be written against the code: a tile, its status edge, its template, its stage. The Gantt: written once. About fifteen new. Offered and not taken: a "?" inside the Filters panel with a callout a group |
| 2 and 3, a new initiative and Edit details | **THE FORM WHOLE, AND THE ADD METRIC POPUP** (Ben, 2026-12-17: "The form whole, and the Add metric popup, next item"; recommended): walked together because the form in the create popup's second step is the SAME code as Edit details (`improvement/initiativeForm.ts`, six groups: About, Organisation, Priorities and people, Details, Metrics, Rules) — a shared piece, written once. The create popup is one surface with two steps (pick a template; the form), as a priority's popup is with its tabs. The metric editor (`improvement/metricsList.ts`) also sits under a priority's own measures: the gap left in stage 1 closes here. Shown with draft words and not corrected: a template (step one); Title, Start year, Description; Site·department·area, Other organisations; Linked priorities, Roles; the template's fields (ONE callout, their names being the template's); a metric, its star, its objective, Edit, its link to a driver, Remove, From the value driver tree, a metric of its own; Back; Create initiative or Save. **Told to him as unread:** the Rules group and the foldable group headings (written against the code), and "The first one is its primary" needs checking before it ships. The Add metric popup gets its own "?" and a callout for each of its eight or so fields. About thirty-four callouts. Offered and not taken: the form without the Add metric popup (~26); one callout for the Metrics group (~17) |
| 4, an initiative's board | **ONE CALLOUT FOR A CARD** (Ben, 2026-12-17: "One callout for a card, next item"; recommended): a single callout on one example card; the action card and the Gantt on the board show their own callouts, being written already. Help is on for an INITIATIVE's board only (meeting boards stay on the backlog); the top bar is in view on the board route (the shell hides it only on edit, doc and find) — to be confirmed by a picture before it is reported seen. Thirteen more, shown with draft words and not corrected: the stage; Support needed and Confidential; Current or All; attachments and links; the ⋮ menu; the stage and its gate; the gate's buttons; the latest update; key details; the working folder; the stages; Revert or Reopen; Add update. **Told to him:** `boardHeader.ts` was read by its buttons and headings, not line by line; each word is checked against the code as it is named. Offered and not taken: a callout for each kind of card (about fifteen kinds, half a day, and it would settle how boards work in help as a side effect — noted on the backlog as the way to start boards); the inside of every card |
| 5, the size, and how it is built | **ALL OF IT, THEN ONE TEST WALK** (Ben, 2026-12-17: "All of it, then one test walk, build it"; recommended this time — the stage is half stage 1's size and uses nothing new). Told to him: about 63 new callouts (the list ~15, the form with the Add metric popup ~34, the board 14); stage 2 about 4 days where the plan said 2.5; the whole piece still about 20. And what changes after the summary: any button a person must find and press is checked by a picture and a press at its place, not by a script |

**Walk closed 2026-12-17; build begun on his word.**

#### Stage 2 built (2026-12-17), in one piece as he chose

| Part | Where |
|---|---|
| The words | `docs/help/improvement.md` (prefix `imp`): `imp.list`, `imp.create`, `imp.edit`, `imp.metric`, `imp.board`. New shared pieces in `shared.md`: the initiative form (`shared.initform`, then `shared.initend` for the groups under its metrics), the metric editor (`shared.metrics`), a card on a board (`shared.board.card`) |
| The list | `helpSurface("imp.list", wrap)` and names in `improvement/improvementTab.ts` |
| A new initiative | one "?" for the popup, placed by each of its two steps; `imp.create` |
| Edit details | `improvement/editDetails.ts`; the form names its own parts in `improvement/initiativeForm.ts` |
| The metric editor and the Add metric popup | `improvement/metricsList.ts`; a priority's Objectives tab now takes `shared.metrics` too (stage 1's gap) |
| The board | `screens/board.ts` says `helpSurface("imp.board", parent)` for an initiative's board and takes it back on leaving; names in `improvement/boardHeader.ts` and `statusBand.ts`; a card's tile in `controls/BoardGrid/editor.ts` |
| A harness page | `app/harness/improvement.html` (`?board=1` for the board), under a top bar of the app's shape |
| Tests | UAT-IMP-034 to 037 |

**The figures, all of help so far.** Ten surfaces; 267 callouts placed,
206 written; the writing figure 196 of 196.

**Wrong in what I told Ben at the walk — to tell him.**

- *The action card and the Gantt do NOT show their callouts on the
  board.* A card on a board is a PICTURE of its content (`BoardGrid`
  draws a snapshot), so nothing inside it is in the page to mark. I
  said at item 4 they would appear "at no extra cost". The board has
  the one callout for "a card", as he chose.
- *"Its template" is not a callout in the List view.* The template is
  part of the row's grey line there, not a thing of its own. It is one
  on a tile.

**Changed from the walk, and why.**

- *The Add metric popup's lines follow the fields down the popup*
  (Name, Tracking, Unit, Rows, Plan, the limits, Cadence), which is
  not the order the code makes them in.
- *The form's Rules and Process are a piece of their own*
  (`shared.initend`): they stand under the metrics on the screen, and a
  shared piece's callouts come as a block.
- *Lower limit and Upper limit are one callout,* "The limits".
- *The band's own "View all stage details" and "＋ Add update" have
  callouts*; the pane's Add update takes the band's words.
- *Support needed and Confidential are two callouts,* not one.

**Seen in the harness, each button found by a picture and pressed at
its place.** The Improvement list: the top bar in view, Help live,
"The Improvement list" with 16 lines and one row carrying its parts;
Tiles (5 lines on one tile); Gantt (the window and its ⋮ — no actions
in the sample data). Edit details: the top bar's Help is "covered by"
the popup, the popup's "?" reachable, 21 lines with each field headed
by its own label, Escape leaving the popup open. The Add metric popup:
its own "?" reachable over Edit details, 8 lines, Escape leaving both
popups open. An initiative's board: the top bar in view, Help live,
"An initiative's board" with 9 lines.
[pictures/stage2-list-harness.jpg](help/pictures/stage2-list-harness.jpg),
[pictures/stage2-board-harness.jpg](help/pictures/stage2-board-harness.jpg).

**NOT seen anywhere.** The create popup (the sample data has no
template, so neither step could be shown); the board's side pane open;
the gate's buttons with a real gate; Support needed, Confidential and
the working folder on a board; a metric linked to a driver; the Gantt
with rows; Options on the Add metric popup; the metric editor under a
priority's own measures; Help greyed on a meeting board.

**On dev:** build `v0.107.0-51-gb77fb29b`, the log printing "App pushed
successfully" (2026-12-17). The shell is unchanged at 26,660 bytes.
Fetched on a press: the engine 13.2 kB, and the words of the tab in
hand (Priorities 19.9 kB, Improvement 12.0 kB). Ben's one test walk
follows.

#### Stage 2 test walk (Ben, on dev, 2026-12-17)

| Test | Result |
|---|---|
| 1, the Improvement list (UAT-IMP-034): Help from the top bar, the toolbar's lines and one row's, Tiles, Gantt, the Filters panel closing | **PASS** ("Pass, next test"): the Gantt with rows is now seen, by him |
| 2, a new initiative and Edit details (UAT-IMP-035): the "?" on both steps of the create popup, the form's lines down the form with each field headed by its own label, Escape leaving the popup open, the same words in Edit details | **PASS** ("Pass, next test"): the create popup, which I could show neither step of, is now seen, by him |
| 3, the Add metric popup and a priority's own measures (UAT-IMP-036): the popup's own "?" over Edit details, the lines down its fields, Options after Tracking, Escape leaving both popups open, the metric editor's lines under a priority's own measures | **PASS** ("Pass, next test"): stage 1's gap is closed and seen, by him |
| 4, an initiative's board (UAT-IMP-037): Help live on the board, its lines, the side pane's lines, live again on the Improvement tab, greyed on a meeting board | **PASS** ("Pass - what is in stage 3?") |

**All four tests of stage 2 have passed; stage 2 is closed.** Stages 0,
1 and 2 are on dev, unreleased, with no schema change: all of
Priorities and Improvement. Still unseen by anyone: a tablet's touch;
the list changing sides on a press (the board's open pane was in test
4 and not singled out); Health check's callout.

### The order of what remains (Ben, 2026-12-17)

Asked what stage 3 holds, he was shown it and three orders: the dot
(stage 4) next and then a release; stage 3 next as planned; or a
release now. **He chose "release now, then we'll complete the
remaining stages".** I recommended the dot first — without it little
draws the eye to Help — and told him so. Stages 0, 1 and 2 go out as
**v0.108.0**, app-only; stages 3 (a company's own words and each
screen's link, one table, about 4.5 days) and 4 (the dot, about half a
day) follow, each to be walked.

**v0.108.0 RELEASED 2026-12-17.** Tagged locally, the tag's build
pushed to dev ("App pushed successfully", "dist is v0.108.0"), then the
tag pushed; Release workflow run 49930847279 green, three assets.
Production installs the app and locks older builds; nothing to import.

### Stage 4 — the dot, and "seen" (walk begun 2026-12-17)

Ben, asked what was next after v0.108.0 and the training tour: "Push
those results, and then the walk for stage 4." (The four local commits
— the release's result record and the tour's three — were pushed to
GitHub at his word.)

**Read against the code first.**

| Fact | What it means |
|---|---|
| A person's preferences are one JSON row, read by `userPrefsJson(whoId)` — NOT cached: every call is a Dataverse read | The dot must use a copy something else has already read, or it adds a read to every start |
| The hub reads them at start, in its one parallel round (`screens/hub.ts`) | The hub can hand help what it holds, for nothing. A screen opened by a link, without the hub, has no copy: no dot there, as decision 8 said |
| `mergeUserPrefs` is read, merge the TOP-LEVEL keys, write | Help's record goes under one key, and is written by reading the row afresh, so two tabs do not drop each other's marks |
| Decision 5 put the dot on a "?" that belonged to each screen. The "?" has since moved: ONE Help in the top bar for every screen, and a "?" in each popup | The dot now sits on a button that is on every screen. What it should say there is item 1 |
| The dot needs each screen's current `rev` to know whether a person is behind, and the revs live in the words, which load only on a press | A small list of revs has to travel with each tab's own code (a few hundred bytes a tab), not in the shell |
| The shell is 26,660 bytes of a 27,669 ceiling | The dot's own logic must be small: about 1 kB is left |
| v0.108.0 recorded nothing about who opened help | On the day the dot ships everyone has it, whether or not they have used Help |

| Item | Decision |
|---|---|
| 1, what the dot is for | **A DOT FOR EACH SCREEN, as first decided** (Ben, 2026-12-17: "Choice 1."): the dot is on Help in the top bar, and on a popup's "?", wherever that person has not yet opened help; it goes for that screen once they do. I recommended a dot only until a person first finds Help, and told him why: Help is now one button on ten screens, so someone who never opens help on most of them carries a dot on the top bar almost everywhere for good, and a dot that never goes is one people learn to ignore. He kept his fifth decision. Offered and not taken: a dot until Help is first opened anywhere; a dot for each screen that fades after a few visits (a count of visits to store, and about 1 kB the shell does not have). Under every choice the app records which screens each person has opened help on (stage 3's count of use) |
| 2, when the dot comes back | **WHEN THE SCREEN GAINS A CALLOUT** (Ben, 2026-12-17: "Choice 1"; recommended): for each screen the person's record keeps a short mark of WHICH callouts existed when they last opened help there, and how many; the dot returns when the set has changed and has not shrunk — so a reworded sentence does not bring it back, and nor does a callout that is only removed. A company's own words (stage 3) never bring it back: the mark is made from the shipped set. Offered and not taken: any change to the screen's help (a corrected typo would dot the screen for everyone); never |
| 3, how the dot looks | **A DOT IN THE APP'S OWN COLOUR** (Ben, 2026-12-17: "Choice 1"; recommended): a small filled circle on the top-right corner of Help, and of a popup's "?", in the colour of Add action and the app's other main buttons (`--app-accent`); a site whose brand colour is red gets a red dot, as the rest of its app is. Settled with it, as shown: the tip reads "You have not opened help on this screen yet" or "This screen has new help"; no dot while Help is greyed or open; the dot goes the moment help opens; none on a screen opened straight from a link until the person has been through the home screen; no switch to turn dots off (a small thing to add in My profile if people find them tiresome). Offered and not taken: a dark dot like the markers; the word "New" (no room on a narrow top bar) |

**Walk closed 2026-12-17; build begun on his word.**

#### Stage 4 built (2026-12-17)

| Part | Where |
|---|---|
| A screen's SHAPE: which callouts it has, and how many | `helpShape` in `tools/help-parse.mjs`; written a tab a file to `app/src/help/shapes/<prefix>.generated.json` by the compiler |
| The dot's rule | `helpFresh(was, now)` in `app/src/help/dot.ts`: never opened; or the set changed and did not shrink |
| The dot itself | `.app-help-new` on Help and on a popup's "?", in `--app-accent`; its tip says which of the two it is |
| Each tab tells the dot its screens | `helpShapes(…)` in the eight files that open a surface; the help gate refuses a file that opens one and does not |
| The record | `help.seen` in the person's preferences, written by `markHelpSeen` (`store/config.ts`), only when it changes |
| No read for the dot | the hub hands the record over from the preferences it reads at start (`helpSeen`, `screens/hub.ts`) |
| Tests | 8 more in `helpModel.test.ts` and `helpWords.test.ts`; UAT-PRI-061 and 062 |

**Seen in the harness, by a picture and presses at each button's
place** (the harness stands in for the hub with `?seen=none`, a person
who has opened help nowhere): the dot on Help in the top bar, blue, tip
"You have not opened help on this screen yet"; gone after a real press
on Help, with the tip back to "What is on this screen"; the record
saved as `help.seen["pri.matrix"]` beside the person's other
preferences, which were kept; the dot on a priority's "?" until it was
pressed, and still gone after a change of tab; with an older record for
the popup handed over, the dot back and the tip "This screen has new
help"; with a record of MORE callouts than now, no dot.
[pictures/stage4-dot-harness.jpg](help/pictures/stage4-dot-harness.jpg).

**NOT seen anywhere.** The real hub handing the record over at start
(the harness has no hub); the dot surviving a restart of the app; no
dot on a screen opened straight from a link, and the record still
written there; the dot in a site's own brand colour. All in
UAT-PRI-061 and 062.

**Found by the chunk report before the push, and fixed.** With the
dot's logic in `help.ts`, which the shell carries, the shell came to
27,501 bytes of a 27,669 ceiling: 168 bytes to spare. It passed, but it
would have failed the next change to the shell. The dot now lives in
its own file, `app/src/help/dot.ts`, which the tabs and the home screen
carry and the shell never loads; it paints the dot onto the buttons
from outside, when `help.ts` says a screen or a "?" has changed. The
shell is 26,789 bytes (129 more than v0.108.0), and the dot is a 1.2 kB
chunk of its own. The import gate refuses the shell reaching `dot.ts`.
Everything listed as seen above was seen AGAIN after the move, by
picture and by presses at each button's place: the dot on Help, gone
after a real press; the dot on the summary's "?" and on a priority's
"?"; gone after pressing it and still gone on another tab; the record
saved for both screens.

**On dev:** build `v0.108.0-11-gb90c97c2`, the log printing "App pushed
successfully" (2026-12-17). Ben's test walk follows.

#### Stage 4 test walk (Ben, on dev, 2026-12-17)

| Test | Result |
|---|---|
| 1, the dot and what clears it (UAT-PRI-061 steps 1 to 4): the dot on Help after a start through the REAL home screen, its tip, gone after opening help, the same on a priority's "?", the dot on Improvement, none on a greyed Help | **PASS** ("Pass"): the home screen handing the record over at start is now SEEN, by him |
| 2, it is remembered and costs nothing (UAT-PRI-061 step 5, UAT-PRI-062 steps 1 and 2): no dot after a restart where help was opened, a dot still where it was not, no line for help in the load readout; a board opened straight from a link was offered as optional | **PASS** ("Pass"). His answer did not say whether he tried the link, so a screen opened straight from a link stays UNSEEN |

**Both tests passed; stage 4 is closed.** On dev, unreleased, no schema:
the dot. Still unseen by anyone: the dot coming back when a screen
gains a callout (it needs a later build; the rule has tests); the dot
in a site's own brand colour; a screen opened straight from a link.
Stage 3 (a company's own words and each screen's link) is the one
stage left, and is not walked.

### Stage 3 — a company's own words, and each screen's link (walk begun 2026-12-17)

Offered a release of the dot now or the walk for stage 3 first, Ben
chose the walk ("Walk stage 2", corrected at once to "3"). I
recommended releasing the dot first, since it is what tells people
Help has arrived. The dot stays on dev, unreleased, until he says.

**Read against the code first.**

| Fact | What it means |
|---|---|
| The app keeps its company-wide settings as JSON COLUMNS on one table, `ben_ltksitesettings`: a row for the app as a whole (`APP_ROW`) and a row a site. There is no row a company | Overrides need a new COLUMN there, not the new TABLE the plan named. Lighter: no new service, no role grants. Still a schema change, so still a solution to import |
| `ben_preferences`, where stage 4 keeps who has opened what, is limited to 4,000 characters, and other areas keep theirs there too | **A limit I did not check in stage 4.** The record is about 35 characters a screen: 350 for today's ten, which is safe. With help on many more screens it would crowd the others out, and a row that is too long fails to save for every area. Stage 3 should give the record a column of its own |
| A super admin's rights are app-wide; a site admin's follow their site | Who edits decides what the natural scope is: item 1 |
| A person's company is the company of the site in their profile | Words scoped to a company or a site would change when a person changes their site |
| `allWhere` can ask for chosen columns only | The count of use can read one small column from everyone's row, not their whole preferences |
| Settings tabs are modules of their own, loaded with the tab | The editor costs nothing until it is opened |

| Item | Decision |
|---|---|
| 1, whose words they are | **THE WHOLE APP** (Ben, 2026-12-18: "The whole app"; recommended): one set of overrides for everyone in the environment, edited by super admins, kept on the app's own row (`APP_ROW`). The code has no row for a company — only the app and each site — so "a company's own words" (decision 1) had to mean one of those; in production the environment IS the one organisation. Offered and not taken: each company (a person's words would change with the site in their profile; about a day more), each site (upkeep multiplied by the sites; two people in one meeting reading different words). Either can be added later: the stored words would gain a key |
| 2, what can be changed | **THE HEADING AND THE SENTENCES** (Ben, 2026-12-18: "Choice 2"; recommended): a super admin may give a callout its own heading and its own one or two sentences. A heading that is read off a button (`{label}`) stays the button's own words and cannot be overridden. Holding in any case, as shown: an override of a SHARED piece's callout changes it everywhere the piece is drawn ("written once", applied to overrides); the order and the numbering stay with the build; "Use the shipped words" clears one. Offered and not taken: the sentences only; and also switching a callout off (a callout only shows where its control is, so there is rarely anything to hide, and it would break the rule the build check relies on — the build decides which things have callouts) |
| 3, the editor | **BY SCREEN, IN SETTINGS** (Ben, 2026-12-18: "Choice 1"; recommended): a Settings tab for super admins, loaded only when opened, saving from the bar at the top like the other tabs ("Save now", "Discard"). Pick one of the ten screens; its callouts are listed in the order help shows them; a callout from a shared piece is marked, with the other screens it is on. For each: its number and shipped heading and sentences, read-only; a box for the app's own heading and one for its own sentences (empty = the shipped words); a note where the shipped words have changed since; a quiet note where the words break a writing rule, never a refusal; "Use the shipped words". **My recommendation was "choice 1, with a search box across all screens", and I am reading his "Choice 1" as taking the search box with it** — said to him at the next item. Offered and not taken: one searchable list of all 206; editing in place on the screen itself with a pencil on each line of the help list (the best editor, about a day and a half more, and it can be added later on the same stored words) |
| 4, each screen's link | **A LINK FOR EACH SCREEN, WITH ONE FALLBACK** (Ben, 2026-12-18: "Choice 1"; recommended, and flagged to him as an ADDITION to decision 7): each screen can have its own link, and one link can be set for the whole of help, used by every screen without its own. As planned in any case: "More about this screen" at the foot of the help list (beside "Close help" in a narrow window); opens a new browser tab; accepts an https address only, the editor saying so otherwise; the shipped help carries no links; the app cannot tell a dead link, so the editor lists every link in one place to be checked. Offered and not taken: no fallback (as first decided); each link with its own words |
| 5, the count of use | **A COUNT FOR EACH SCREEN, NO NAMES** (Ben, 2026-12-18: "Choice 1"; recommended): beside each screen in the editor, how many people have opened help there, out of how many use the app. It counts a person who has opened help on that screen at least once — not how often, how long, or whether they read it — and starts from the release that carries the dot (opens under v0.108.0 were not recorded). One read of a single small column from each person's row, only when a super admin opens the tab. Offered and not taken: a count and who (it would turn help into a record of who read the instructions, visible to every super admin; the record is there if names are ever wanted); no count |
| 6, the schema, and what production does | **TWO NEW COLUMNS ON TABLES THAT EXIST** (Ben, 2026-12-18: "Choice 1"; recommended): `ben_helpwords` on `ben_ltksitesettings`, on the app's own row, for the app's headings, sentences and links; `ben_helpseen` on `ben_ltkuserprefs`, for each person's record of the screens they have opened help on, MOVED out of the shared 4,000-character `ben_preferences` (the limit found at the head of this walk). No new table: the plan had named one. Two super admins saving in the same moment could overwrite each other; narrowed by saving only what each changed, onto a fresh read. Production: import the managed solution FIRST, install the app, lock older builds; nothing to set up. Built in one piece and test-walked once, as he chose for stages 1 and 2; the release also carries stage 4's dot. Offered and not taken: one column, leaving the record in the shared box; a new table with a row an overridden callout (no clash possible; about a day more) |

**Walk closed 2026-12-18; build begun.** The first step is the schema,
which needs Ben's sign-in to deploy to dev.

**Built 2026-12-18.**

| Part | Where |
|---|---|
| The schema | `ben_helpwords` on `ben_ltksitesettings`, `ben_helpseen` on `ben_ltkuserprefs`; deployed to dev (Ben signed in), the generated models refreshed |
| The rules | `app/src/help/overrides.ts`, 23 tests in `helpOverrides.test.ts`: own words over shipped, a `{label}` heading never replaced, the stale mark, https-only links with the fallback, what the two boxes save, two editors' saves merged, the count of use, the record read from both places |
| The engine | reads the own words once, beside the tab's words, on the first press; two seconds at most; "More about this screen" at the foot of the list and beside "Close help" in a narrow window |
| The record | `markHelpSeen` writes `ben_helpseen`; the hub's one read of the preferences row hands it to the dot (`userPrefsAndHelp`); what dev kept under `help.seen` is still read |
| The editor | `app/src/help/settingsTab.ts`, Settings → Help, super admins: the screens with link, own-word count and count of use; a screen's callouts; the search; the notes; "Use the shipped words"; "Keep my words" |

**Added while building, not walked — told to Ben with the tests.**
"Keep my words": an override written over shipped words that later
changed is marked "to check", and without this the mark could only be
cleared by retyping the words.

**Two things the walk did not settle, decided in the build and told to
Ben.** The count's "of how many" is the ROSTER (people the app knows),
not people who have opened the app. A callout's number in the editor is
its place in the words; on a screen where some things are absent the
markers renumber, so the two can differ.

**Seen in the harness, by pictures and presses** (`helpsettings.html?seed=1`,
`priorities.html?own=1`): the list of screens in the app's order; the
search finding a callout on another screen and lighting it; typing own
words, the save bar and "1 of 9"; a link without https outlined and the
save refused; the save keeping the other overrides and marking the new
one; "Keep my words" and "Use the shipped words"; on the matrix, an own
heading and own sentences on "Whose priorities", own sentences under
"+ Priority" with the button's label kept as its heading, the link at
the foot of the list on top at its place, and beside "Close help" at
800 px; with nothing set, the shipped words and no foot; the record
written to the new column and the dot gone.

**NOT seen.** Any of it hosted: the read of one column, the write to the
app's row, the link opening a new tab from inside the player, a person
who is not a super admin, two super admins saving at once (unit-tested
only), the count over real people, an override going stale (needs a
later build; unit-tested and seen with a seeded old mark).

**On dev 2026-12-18:** `v0.108.0-25-g9ac8a6c2`, the push log reading
"App pushed successfully". Gates before it: both type checks, six gates,
2,435 tests, the build, `chunk-report: OK` (shell 26,891 bytes of a
27,669 ceiling; the editor a chunk of its own, about 10.6 kB;
`overrides` 2.3 kB). Test walk begun with Ben, one test a message.

**Stage 3 test walk (Ben, hosted, 2026-12-18).**

| Test | Result |
|---|---|
| 1, a callout in the app's own words: the Help tab, ten screens, an own heading and sentence on "The year", own sentences under a callout headed by its control's label, "2 of 26", both shown in help | **Pass** |
| 2, the link: an address without https outlined and its save refused; the link for every screen at the foot of the list, opening a new browser tab from inside the player with help still open; the matrix's own link over it, the Improvement list still on the fallback | **Pass** |
| 3, finding a callout on another screen and its row lit; the writing notes for three sentences, "click" and a long sentence, and the save going through all the same; an own callout marked "own words" in the search; "Use the shipped words" and the count dropping; the shipped words back in help | **Pass** |
| 4, the count of use: a figure "of N" for each screen, arriving after the page, no names; a screen newly opened going up by one; the matrix not moving after three more opens; after a restart no dot on screens opened before today (the record moved to its own column and nothing was lost) | **Pass** |
| 5, a shared piece: one change to a callout that is "Also on" another screen counted on both and shown in both popups; the narrow window with the link beside "Close help"; no line for help's words in the load readout at start | **Pass** |

**Stage 3 closed on dev 2026-12-18: five tests, five passes. Unreleased**,
with stage 4's dot. The release that carries them is SOLUTION-CARRYING
(two columns): production imports the managed solution first, installs
the app, locks older builds.

**Still unseen, and recorded as unseen:** two super admins saving at the
same moment (dev has one account; unit-tested); an override going stale
(needs a later build whose shipped words changed; unit-tested, and seen
in the harness with a seeded old mark); a person who is not a super
admin finding no Help tab; a tablet's touch.

**"View as" a plain user (Ben, 2026-12-18): "I did the view as check,
all OK".** Settings has no Help tab for a person who is not a super
admin, and help shows them the app's own words. One of the three unseen
items is closed.

**Released in v0.109.0, 2026-12-18**, at Ben's word ("cut the release"),
with stage 4's dot. See `docs/release-record.md`.
