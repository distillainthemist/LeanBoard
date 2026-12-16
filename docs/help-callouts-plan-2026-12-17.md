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

## The writing standard (decision 1a)

To be settled with Ben: which of STE's rules are held to, which are
relaxed for warmth, and how "80%" is measured. Proposed to him: the
rules a machine can check are checked by the build, and the figure is
the share of callouts that pass them all.
