# Help callouts on the live screen — plan

**NOT YET APPROVED. Nothing is built.** Ben asked (2026-12-17) how hard
an in-app help guide by overlay would be, was given four options, and
chose to plan the first: callouts on the live screen. This document
records what the code showed, his answers to the clarifying questions
one at a time, and — once they are all in — the plan.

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

| 2 | How help is opened | **A "?" that belongs to whatever is in front** (Ben, 2026-12-17: "Choice 1"; recommended): at the end of a tab's toolbar, and on a popup's top-right corner just outside the box, drawn by the help layer itself so no screen or popup is changed to carry it; shown only where callouts exist. With it, the "?" key when no box is being typed in (offered with the choice, not objected to). Offered and not taken: one floating "?" in a corner (it collides with Save at the bottom right of popups and ⋮ at the top right), and a key alone |

| 3 | Which screens come first | **EVERYTHING THE TRAINING COVERS, on Priorities and Improvement** (Ben, 2026-12-17, changing his first answer one question later: "I was wrong. It should have been everything the training covers - priorities and improvement."). About 110 callouts on 16 screens: the Priorities matrix; a priority's popup, tab by tab; the Add priority dialog; the decision zone; the executive summary; the Improvement list; the new-initiative form; Edit details; an initiative's board overview and header. I had recommended the reading path alone (about 35 on 6) so the engine met real users with the least content; his first answer took that, and this one replaces it. The Problems and Messages cards stay for later (meeting boards are built differently) |
| 4 | How a callout is read | **MARKERS, WITH A LIST BESIDE THEM** (Ben, the same message: "Choice 1"; recommended): a numbered marker on each thing and one list at the side holding every line; pointing at either lights the other; the help picks the side with fewer markers under it. On a narrow window or a tablet there is no room for the list, and it falls back to a bubble on a press. A callout is a short name and one or two sentences. Offered and not taken: markers with one bubble at a time (a screen cannot be scanned), and every bubble open at once (they overlap on a busy screen) |

| 5 | What happens on a first visit | **A QUIET MARK** (Ben, 2026-12-17: "A quiet mark, next question"; recommended): the "?" carries a small dot until that person has opened help on that screen once; nothing opens by itself. "Seen" is kept for each person and each screen in the preferences the app already saves (`mergeUserPrefs`). The dot comes back when a screen gains a new callout. Offered and not taken: opening by itself once (the first time is often in a meeting, on a shared screen), and no mark at all |

| 6 | Phones | **LEFT OUT** (Ben, 2026-12-17: "Leave phones out - not needed at all at this stage. Add it to the backlog as a potential idea for the future."; recommended): no "?" on a phone. A tablet or a narrow desktop window still gets help, as markers with a bubble on a press. Offered and not taken: full callouts on the phone's own layout (every screen named twice, about 3 days and double the upkeep), and a plain list with no markers (it cannot tell what is on the phone's version of a screen). On the backlog as an idea |

## The writing standard (decision 1a)

Shown to Ben 2026-12-17 and not corrected.

| Held to, and checked by the build | Relaxed, for warmth |
|---|---|
| One instruction to a sentence | The approved-word dictionary is a guide, not a gate |
| 20 words at most for an instruction, 25 for a description | "You" and "your" are used freely |
| The active voice; the command form for an instruction | One friendly phrase where it helps |
| One word for one thing: the app's own names are the list | Contractions are allowed |
| No string of more than three nouns | |

"80%" is the share of shipped callouts that pass every rule in the
left column. The build reports the figure and fails below it. Three
limits told to him: I cannot certify against the standard's dictionary
(no checker here; the specification is free on request from ASD and I
would work from his copy); the figure means nothing until it is
defined, hence the above; a company's override is its own and gets a
warning in the editor at most, never a refusal.
