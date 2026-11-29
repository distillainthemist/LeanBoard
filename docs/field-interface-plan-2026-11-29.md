# Field document interface — review and plan

Ben, 2026-11-29: a document interface for frontline people in the
field, opened by a permalink, that walks them through at most three
navigational filters to a short list of approved documents. Site admins
define the interfaces in a new Settings tab, "Document Interface",
which also manages a site's saved views of the existing Documents
screen. A design concept came with the brief
(`document-finder-handoff.zip`: a README and an HTML prototype,
"Document Finder" — Department → Area → Document type → list). It is a
reference, not the target: the result must match LeanBoard's current
look and feel.

**Status: PLAN APPROVED by Ben, 2026-11-29** ("Choice 1, approved"),
with decision A made (a new table) and decision B waiting on the
camera test. Building began the same day with stage 0.

> **RELEASED in v0.102.0 (2026-11-30)**, all seven stages, with the
> 2026-11-29 issue round. SCHEMA-CARRYING (`ben_ltkdocinterface`). The
> ledger (`leanboard-cascade-improvement-plan.md`) has the production
> order and what went to UAT unseen.

## The brief, in Ben's words

- Site admins get a new Settings tab, "Document Interface". It manages
  the site's saved views of the existing interface, and the new field
  interfaces.
- A field interface opens from a permalink straight to a view that
  presents a sequence of navigational filters, three steps at most.
- It is built for efficiency: nothing loaded that it does not need (no
  other document data, terms or app tabs), filtering and loading
  directly in a clear, focused page.
- A button at the top right leads back to the main app.
- A navigational filter is a metadata column, with a chosen LEVEL and
  SET OF VALUES, and an "Other" option that gets every other document
  in the filter context.
- An interface also carries overall pre-filters, such as site = X and
  department = Y.
- Goal: a simple interface, extremely friendly for field access, with
  settings flexible enough for site admins to build several quickly.

## What the app already has (checked in the code, 2026-11-29)

- **A chrome-free page opened by a link.** The document kiosk
  (`#/doc`, `docs/docSolo.ts`, 5I): a `doc` launch parameter, the top
  bar hidden, only the Documents modules loaded by a dynamic import.
  Launch parameters reach the app through the SDK context
  (`links.ts`: `ritual`, `docview`, `prview`, `doc`).
- **QR codes** (`shared/ui/qr.ts`), used for document links.
- **A phone layout for the register** (v0.66.0) and the register's own
  cells and width buckets (`docs/registerCells.ts`, `mountDocList`).
- **The register's feed rules as one pure module** (`docs/viewFeed.ts`,
  v0.101.0) and the exact-term pass (`matchesTermFilters`).
- **Term walks cached in the browser** (`cachedTermPaths`,
  localStorage) and the approved-only rule from the status vocabulary.
- **Site views**: ONE list for the whole app (`sharedViewsJson` on the
  Documents configuration), curated by document controllers from the
  Saved views menu inside Documents. Not per site; not in Settings.
- **The Documents configuration is one JSON row**, with a merge-safe
  patch (`patchAppDocsConfig`). Interface definitions fit there with no
  schema change.
- **Per-site hub tabs** (`ben_hubtabs` on the site settings row).
- **A reader with Restricted View** sees page one of a document in the
  app and is handed to SharePoint's viewer; a reader with Read sees the
  whole document.

## Critical review of the design concept

Kept:

- A permalink, no hub header and no tabs; a button back to Documents.
- Tiles that render with no document query.
- A breadcrumb that is always there; one search box scoped to where
  you are.
- Approved documents only; an approved document past its review date
  still shows.

Challenged:

1. **Dead ends.** Every tile shows, with no counts, empty ones
   included. Three taps to "No documents match" costs trust in the
   field.
2. **Three taps every time.** A person who always works in one area
   repeats the path daily. Links and QR codes that land on a step, and
   remembering the last place, answer it.
3. **A 760 px table.** It scrolls sideways on a phone. The app's phone
   list is the base to use.
4. **Office columns.** Owner matters little at a workface; document
   number, revision and date matter more.
5. **Nothing on poor signal**, or on the hardware Back button.
6. **A fixed flow.** Department → Area → Type is one interface among
   many; the brief makes the steps configurable.
7. **"Other".** SharePoint has no "not in these values" for term
   columns, and two terms can share a name (report 5 of the 2026-11-25
   round). It needs a careful rule or a different approach.
8. **Its own token list.** The page must be built from
   `docs/ui-standard.md` and the app's classes, not the prototype's
   inline styles.

## Suggestions carried into the questions

- **A self-contained definition.** When an admin saves an interface,
  its resolved values (term ids, names, the approved labels, the
  libraries and their columns) are stored with it, so opening it reads
  no term store.
- ~~**Load once, navigate in memory.**~~ WITHDRAWN at question 2: Ben's
  rule is that the page reads no documents before the list; the admin
  crafts the interface, helped by a "Check" in the builder.
- **Links and QR codes to a step**, and a site able to make an
  interface its people's landing page.
- **A builder with a live preview**, a starter template and
  "Duplicate".
- **Short tile names and tile order** set by the admin.

## Questions and answers

| # | Question | Answer |
|---|---|---|
| 1 | Who opens it, and with what access? | **Named frontline people with Read** (Ben, 2026-11-29). Each signs in as themselves and reads whole documents in the app. No shared device accounts; no Restricted View hand-off to design for. Devices not yet stated |
| 2 | How many documents does one interface cover, and how does the page stay fast and free of dead ends? | **Hundreds generally, a few thousand in a few cases — and NO pre-scan** (Ben, 2026-11-29, correcting my proposal to read the documents once and navigate in memory): the site admin crafts the interface and leaves out values that hold no documents, "Other" included where it is not wanted. The page reads no documents before the list. Said back to him: two things this lives with — DRIFT (a document later approved under a value with no tile cannot be browsed to; a tile's last document retired leaves a dead end) and COMBINATIONS (tiles are per step, not per path, so one path can be empty while its tile is right everywhere else). **Chosen: a "Check" button in the builder** (choice 1): it reads the interface's documents once, in Settings, and shows a count on every tile, the empty tiles and paths, and how many documents no tile reaches; the admin fixes what it shows. At run time an empty path says so plainly and offers one tap back up. "Other" is a category on a step that the admin turns ON or OFF (Ben, confirmed at question 3); it is the one tile that catches a document under a value nobody made a tile for, and it reads documents only when tapped. Not chosen: storing the last Check so the page hides empty paths |
| 3 | Who owns a saved view or a field interface? | **Per site, with a company-wide set** (Ben, 2026-11-29, choice 1). Each view and each interface belongs to one LeanBoard site or to the whole company. A site's admins manage their own; super admins manage the company-wide ones and any site's; document controllers keep managing them for the site they work in (so nobody loses the ability they have today). Readers see their own site's views plus the company-wide ones. Today's site views (`sharedViewsJson`, one list for the app) become company-wide. A field interface's link opens for anyone who has it: ownership decides who may EDIT, SharePoint decides which documents a person can read |
| 4 | How are a step's tiles chosen? | **The admin ticks the values** (Ben, 2026-11-29, choice 1). A step is a column, a level in it, and a set of values. The builder lists every value at the level, with "Tick all"; what is ticked is SAVED WITH THE INTERFACE, so the page opens without reading the term store. A term added later does not appear by itself: its documents fall under "Other" where that is on, and Check reports a value with documents and no tile. Given, not asked: a pick includes everything beneath it (the standing filter rule); steps on the same column follow each other (department then area shows only the areas inside the department tapped) |
| 5 | The "All" tile | **On or off per step, on by default** (Ben, 2026-11-29, choice 1). It skips the step, so the next one covers everything; it sits last and looks different from the value tiles. Distinct from "Other" (the documents no tile reaches). Given, not asked: tile order is the admin's (it starts in the term set's order; "All" and "Other" always last); a tile may carry a short name while the term stays as it is |
| 6 | How do people get in? | **Links and QR codes, and a way in from Documents** (Ben, 2026-11-29, choice 2). The Documents screen gains a small "Field interfaces" entry listing the ones for the person's site and the company-wide ones. Given, not asked: a link and a QR code to ANY place inside an interface, from the builder and from the page's "Copy link to this place"; Back, and a phone's hardware Back key, go up one step. Not chosen: a site setting an interface as its people's landing page (noted for later; it needs a rule for who counts as frontline) |
| 6b | A QR scanner button in the field interface's top bar (Ben's idea, 2026-11-29) — scanning a code for an interface or a document | **Include it, behind a test** (Ben, choice 1). Worth having: a code scanned with the phone's own camera opens LeanBoard from cold; a scan inside the page jumps to the document or interface with no reload. NOT PROMISED: the app runs in a frame the Power Apps player controls, and a framed page gets the camera only if the frame allows it — Microsoft's embed guidance says to add the camera permission to a frame you host yourself and does not say whether the standard player does (web-checked 2026-11-29; the same kind of gap as the Power BI embed, 2026-08-17). So the FIRST STEP of the build is a probe on dev, run by Ben on a phone and a laptop: does the hosted app get the camera. Allowed: the button goes in the top bar; refused: it is left out, and the phone's camera with the same codes still works. Reading the code needs a small decoder on iPhones and Windows browsers (no native reader), loaded only when the button is pressed. Safety rule either way: a scanned code is followed only if it is a LeanBoard link for THIS app; anything else is shown as text, never opened. Unclear in Microsoft's pages: whether code apps run in the Power Apps mobile app |
| 7 | What does the list show? | **A default the admin may change; the default is Document, Type and Approved date** (Ben, 2026-11-29, choice 1 with his own default — my proposal had the document number, version and effective date under the name). In the builder, "Choose columns" (the chooser Documents already has) swaps or adds a column for that interface and sets the sort; most interfaces never touch it. Sorted by name; headings sort when tapped; no owner, no status (every document listed is approved). On a phone the row is the name with type and approved date under it. DEVICE NOT STATED (asked, not answered): designed phone first, every width following |
| 8 | What can a frontline person do with a document? | **Lean, plus favourites** (Ben, 2026-11-29, choice 2). Tapping a row opens the whole document in the app's viewer. A row's menu: "Copy link" with its QR code, "Report a problem" (the existing document flag, which reaches the document controllers as a task), "Add to favourites". A "My favourites" tile at the start of every interface lists the person's starred documents. Properties and history stay inside the opened document. Left out: the design's "Export CSV" (an office task Documents already does) |
| 9 | What happens with poor signal? | **Fast to find, always fresh to read** (Ben, 2026-11-29, choice 1). The interface's definition and the last list seen at each place are kept on the device: tiles appear at once on a second visit, a list shows at once with the time it was fetched and refreshes itself when the signal returns. A DOCUMENT always comes from SharePoint, so what is read is always the current approved version; with no signal the page says so plainly and retries by itself. Not chosen: documents kept on the device (the only choice that works in a dead spot; days of work, and it puts possibly out-of-date controlled documents on personal devices — a second stage only with the document controllers' agreement) |
| 10 | How does an admin build one? | **A form beside a live preview** (Ben, 2026-11-29, choice 1). Settings on the left (name and site, libraries, pre-filters, up to three steps, the list); on the right the real interface, working, changing as the admin ticks; Check puts its counts on the preview's tiles. Given, not asked: the tab has two parts, "Saved views" and "Field interfaces"; a saved view is still MADE in Documents and is managed in Settings; "New" starts from a template (department → area → document type for the admin's site); "Duplicate"; saving makes it live (no draft state); the tab reads "Document interfaces" and an interface's own name is its page title |

## The plan

### What a frontline person gets

A page opened by a link or a QR code, with no hub and no tabs.

- **Top bar:** the interface's name; a scan button (decision B, and
  only if the camera probe passes); "Open LeanBoard" at the right,
  which leads to Documents.
- **Up to three steps of tiles.** Each tile is a value the admin
  ticked, under the name the admin gave it, in the admin's order. A
  step may end with "All" and with "Other". A "My favourites" tile
  leads the first step.
- **A breadcrumb** that is always there. Back, and a phone's Back key,
  go up one step.
- **One search box**, scoped to where the person is.
- **A list** of approved documents: Document, Type and Approved date by
  default; one row per document on a phone.
- **A row opens the whole document** in the app's viewer. Its menu:
  Copy link (with QR code), Report a problem, Add to favourites.
- **"Copy link to this place"** in the page's menu.
- **Speed:** the tiles come from the saved definition, so nothing is
  read before they show; the first document read happens at the list.
  The definition and the last list at each place are kept on the
  device and shown at once on a return visit.
- **No signal:** the page says so and retries by itself. A document is
  always fetched from SharePoint.
- **An empty place** says so plainly and offers one tap back up.

### What an admin gets

Settings → **Document interfaces**, for a site's admins, super admins
and document controllers.

- **Saved views:** the site's views of the Documents screen and the
  company-wide ones — rename, reorder, delete, copy link; a super
  admin may move a view between a site and the whole company. Views
  are still saved from Documents.
- **Field interfaces:** the site's interfaces, each with its link, its
  QR code, Edit, Duplicate, Check and Delete; "New" starts from the
  template.
- **The builder:** a form beside a live preview.
  - Name; the site it belongs to (or the whole company, super admins).
  - Libraries it covers.
  - Pre-filters: a term column and the values that apply to every
    document in the interface (site = X, department = Y).
  - Up to three steps: a column, a level, the ticked values, each
    tile's short name and order, the step's heading, "All" on or off,
    "Other" on or off.
  - The list: columns and sort, from the chooser Documents has.
  - **Check:** reads the interface's documents once and shows a count
    on every tile, the empty tiles and paths, and the documents no
    tile reaches.
- **In Documents:** a "Field interfaces" entry listing the person's
  site's interfaces and the company-wide ones.

### How it is built

- **Route and launch.** A launch parameter (`find`) and a route
  (`#/find/<interface>/<pick>/<pick>/<pick>`) beside the document
  kiosk's (`#/doc`): the top bar hidden, the Documents modules loaded
  by a dynamic import, each step its own hash so Back works.
- **A self-contained definition.** Saved with each interface: the
  libraries and the column names it needs, the pre-filters, every
  tile's term id, name and the names and ids beneath it, and the
  status values that mean "approved". The page reads no term store and
  no Documents configuration before the list.
- **The list** is the register's own feed: `viewFeed.ts` builds the
  query, the rows are kept by term id (`matchesTermFilters`), the cells
  are the register's (`registerCells.ts`). Nothing is copied.
- **"Other"** reads the documents of the place it is on (the pre-filter
  and the picks so far), in pages, and keeps the ones that carry none
  of the step's ticked values, by id. Exact, with no "not in" query.
  It runs only when tapped. Above about 5,000 documents it says the
  place is too large to sift and asks for a narrower pre-filter.
- **A rename.** Tiles are asked for by NAME, so a term renamed later
  would empty its tile. A rename made in the app's term manager
  re-saves the interfaces that use the term; one made directly in
  SharePoint is caught by Check.
- **New modules** under `app/src/docs/fieldUi/`: `model.ts` (pure:
  the definition, the path in a link, the query for a place, the Check
  report), `store.ts` (the table and the device cache), `page.ts`,
  `builder.ts`, `scan.ts`. Touched: `links.ts`, `main.ts`,
  `screens/settings.ts`, `docs/docsScreen.ts` (the entry, and views by
  site), `docs/views.ts`, the term manager's rename.

### Two things I said earlier that the code corrects

1. **"No schema change is needed" was wrong.** The Documents
   configuration is one row whose JSON column holds 200,000 characters
   (`ben_configjson` on `ben_ltkdoclibrary`), and it already carries the
   site dictionaries, term bindings and views. A definition with its
   saved values runs to tens of thousands of characters; a few dozen
   interfaces would not fit. See decision A.
2. **The app has no third-party code in it** beyond Microsoft's SDK —
   its QR ENCODER is hand-written for that reason. Reading a QR code
   from a camera picture is a far larger piece of code than writing
   one. See decision B.

### Decisions still open

**A. Where the definitions are stored.** DECIDED: **a new table, one
row per interface** (Ben, 2026-11-29, choice 1). The release is
SCHEMA-CARRYING: Ben signs in for the dev deploy; production imports
the managed solution first. The options as put to him:

1. *A new table, one row per interface (recommended).* Each interface
   is its own small row, saved by itself, filtered by site on the
   server. Two admins saving at once cannot overwrite each other. It
   makes the release SCHEMA-CARRYING: Ben signs in for the dev deploy,
   and production imports the managed solution first.
2. *Rows in the existing libraries table.* No schema change: an
   interface is stored the way the configuration row is, in the table
   that holds the libraries. An OLDER build would read those rows as
   libraries, so every older build must be locked the moment it lands,
   and the table then holds two different things.
3. *Inside the configuration row.* No schema change and the least
   code. It will run out of room.

**B. How the scanner reads a code** (only if the camera probe passes).
DECIDED: **decide after the camera test** (Ben, 2026-11-29, choice 1):
the stage 0 test page reports, on each device it is opened on, whether
the camera is allowed AND whether that device reads codes by itself.
If every device can, nothing is added; if some cannot, the choice is
made then, knowing which. Writing our own reader is ruled out. The
options as put to him:

1. *The browser's own reader, where it has one.* No new code in the
   app. It works on Android phones and on Macs; it does NOT work on
   iPhones or in Windows browsers, where the button would not show.
2. *A small open-source reader, loaded only when the button is
   pressed.* It works everywhere the camera does. It would be the
   first third-party code in the app.
3. *Write our own reader.* Three to four days, and the riskiest code
   in the plan.

It turns on which phones frontline people carry, which is still not
stated.

### Stages

Each stage ends with its as-built record, its UAT cases and Ben's test
walk, as every tranche has. Hours are estimates made after reading the
code, not from the design.

| Stage | What | Hours |
|---|---|---|
| 0 | The camera probe, pushed to dev for Ben to open on a phone and a laptop; the table deployed to dev (decision A) | 3 |
| 1 | The model and the store: the definition, the link's path, the query for a place, the Check report, the table, the device cache — pure, with tests | 9 |
| 2 | The page: route, bar, tiles, breadcrumb, Back, lists, search, "All" and "Other", the empty and no-signal states, the viewer, links and QR codes to a place; a harness page | 18 |
| 3 | A document's menu and "My favourites" | 5 |
| 4 | The builder: the tab, the list of interfaces, the form beside the live preview, the template, Duplicate, Choose columns, Check | 18 |
| 5 | Saved views by site: a site on each view, the list in Settings, the Documents menu following it, today's views made company-wide | 7 |
| 6 | The entry in Documents; a rename re-saving the interfaces that use the term | 4 |
| 7 | The scanner — only if the probe passes (decision B, choice 1 or 2) | 5 |
| — | UAT cases, the records, the architecture page | 5 |
| | **Total** | **about 74 (65–85)** |

About nine working days. Stages 0 to 4 make a usable interface with
its builder (about 53 hours); 5 to 7 can follow in a second release.

### Risks and unknowns

- **The camera** in the Power Apps player and its phone app: unknown
  until Ben runs the probe.
- **A second link while the app is open, on a phone.** Measured on
  2026-08-07 for the document kiosk: the phone app hands a link's
  parameters over only at start, so a link tapped while LeanBoard is
  already open cannot re-route it. The in-page scanner is the answer to
  that; without it, a second code needs the app closed first.
- **The Back key on a phone** inside the player: each step is a hash,
  which is how the rest of the app navigates; to be seen on a real
  phone in the test walk.
- **Large libraries.** SharePoint refuses a filtered read of a library
  over 5,000 items on a column that is not indexed. The Documents
  screen lives under the same limit today.
- **Drift**, as accepted at question 2: Check is the remedy, and it
  runs when an admin runs it.
- **Favourites** are the person's, whichever interface they are in: the
  tile lists every starred document that is approved, not only those
  in the interface's scope.
- **Not seen running by me:** everything that needs SharePoint, the
  player or a phone. The harness will show the page and the builder on
  made-up data.

### For the rollout (not part of the build)

- Each frontline person needs the LeanBoard app shared with them and
  Read on the document libraries. Microsoft's licensing page says a
  person running a code app needs Power Apps Premium — worth checking
  against the number of frontline people before the links go up.
- A link works for anyone who has it; SharePoint decides what they can
  read.

### Out of scope

- Documents kept on the device for dead spots (question 9).
- An interface as a site's landing page (question 6).
- Counts on tiles and hiding empty paths at run time (question 2).
- Export from the field interface.
- Anything for Restricted View readers or shared device accounts
  (question 1).

## As built

### Stage 0 (2026-11-29, on dev, unreleased) — SCHEMA-CARRYING

- **The table.** `ben_ltkdocinterface` in `data/schema.mjs`: the
  interface's id (the key, and what its links carry), its site (blank
  = the whole company), the definition as JSON (up to 1,048,576
  characters), an order, who saved it and when. Deployed to dev with
  the repo's own tool; the dev token was refreshed from the sign-in of
  2026-11-26 (`exchange-token.mjs`), so no new sign-in was needed.
  Wired into the app with `pac code add-data-source`. Nothing reads or
  writes it yet.
- **The camera test.** `app/src/cameraProbe.ts`, mounted in Settings →
  My profile beside the other diagnostics, runnable by anyone. It
  reports whether the camera is allowed and, when it is not, who
  refused (the frame's policy where the browser tells, the device's
  own remembered answer, no camera, a busy camera); whether the device
  reads QR codes by itself (`BarcodeDetector` with `qr_code`); and
  shows a code it reads as TEXT. "Copy the result" gives the lines to
  paste back. The camera stops on Stop and when the tab is left.
  `refusalWords` and `probeSummary` are pure and tested. UAT-SET-023.

**Not seen running:** the test itself — it needs the hosted app and a
camera. That is its whole point: Ben runs it on a phone and a laptop,
and decision B is made from what it says.

### Stage 1 (2026-11-29, built, not pushed — nothing to see yet)

Pure code with tests; nothing on screen uses it yet.

- **`docs/fieldUi/model.ts`** — the definition (`FieldInterface`:
  libraries with the columns each carries, pre-filters, up to three
  steps of tiles, the list's columns and sort, the approved statuses),
  read tolerantly (`parseInterface` — an old or odd definition still
  opens; a fourth step is dropped). A tile carries its term id, name,
  short name, the tile above it on a following step, and the names and
  ids of everything beneath it (`tileFor`). Where a person is:
  `tilesAt` (a following step shows only the tiles inside what was
  tapped), `cleanPicks` (an old link's path ends where it stops making
  sense), `picksAfter` (a same-column step after "Other" is stepped
  over), `placeOf`, `crumbsOf`, `stepHeading`. What a place asks:
  `termsAt`, `libraryAsk` (by `viewFeed.ts`'s rules; null for a library
  that lacks a filtered column), `rowAtPlace` (the exact pass by id,
  then "Other" — `otherKeeps`: a row carrying none of the tiles the
  step shows there, a row with no value included). Links: `fieldHash`
  / `parseFieldHash` (`#/find/<id>/<pick>/…?q=`). **Check:**
  `checkReport` — a count under every tile, the empty tiles, the
  documents under no tile of a step, the PATHS that end empty though
  each of their tiles holds documents, and the documents nothing
  reaches. `interfaceProblems` says what stops a save.
- **`docs/fieldUi/store.ts`** — one row per interface
  (`readInterface`, `listInterfaces`, `saveInterface`,
  `deleteInterface`); `interfacesFor` (a person's site's and the
  company-wide ones) and `mayEditInterface` (a super admin any; a site
  admin or a document controller their own site's, never the
  company-wide ones).
- **`docs/fieldUi/cache.ts`** — what is kept on the device: the
  definition, and the last list at each of a dozen places (two hundred
  rows of each) with when it was fetched (`fetchedWords`). Every read
  and write is guarded: a device that refuses storage still opens the
  page. A document is never kept.
- **A wording changed from the plan:** the crumb for "All" reads
  "All", not "All <column>s" — a column's name does not pluralise
  safely ("All document type").

Tests: `fieldUiModel.test.ts`, `fieldUiCache.test.ts`.

### Stage 2 (2026-11-29, on dev, unreleased) — the page

- **`docs/fieldUi/page.ts`** — the page, talking to the world through
  a `FieldSource` it is handed (the stored definition, a page of a
  library's documents, open a document, the link to a place), so the
  harness and the builder's preview run the same code and the module
  pulls in no connector. A slim bar (the interface's name, "Open
  LeanBoard"); the breadcrumb; a heading and "Step n of m"; one search
  box; tiles (a short name where the admin gave one; "Other" and "All"
  last, drawn apart); the list. The list's title is the path walked
  ("Carbon · Green carbon · Procedure"). Layout follows the PAGE's own
  width (under 640 px: two tiles a row, one document per row with its
  columns folded under the name).
- **Speed, as planned.** The definition is taken from the device and
  drawn at once; the stored one is read behind it and redraws only if
  it differs. A list seen before is drawn at once with "Fetched at …
  Checking for changes…", then replaced. No document read happens
  before a list or a search.
- **The list** asks each library by the register's query (`libraryAsk`
  → `buildRenderViewXml`, by name, in name order), 100 rows a page,
  keeps rows by term id (`rowAtPlace`), and reads on when the exact
  pass or an "Other" empties a page. "Show more" where there is more.
  Headings sort what is loaded. **"Other"** sifts in the browser and
  stops at 5,000 documents with a line saying the place is too large.
- **Search** waits for a pause in the typing and two letters, then
  asks within the place the person is at.
- **No signal:** three tries by itself (the first calls after a phone
  wakes can fail), then "No signal" with "Try again"; a kept list
  stays on screen with a line saying it is as last fetched.
- **⋮ beside the search:** "Copy link to this place" and the QR code
  of that link.
- **`source.ts`** — the live source. A document is opened the way the
  kiosk opens one: its whole row is read first, then the app's viewer;
  the Documents configuration is read THEN, never before the list.
  Leaving the page closes a document left open over it.
- **`route.ts`, `links.ts`, `main.ts`** — the launch parameter
  `ltkfind` ("<interface>~<pick>~<pick>~<pick>"), the route
  `#/find/<interface>/<pick>/…`, the top bar hidden as for the kiosk,
  the modules loaded on demand. A field link wins over whatever route
  the app booted on, as a document link does.
- **Not as the plan said:** the list's cells are drawn by the page
  from the columns SAVED with the interface (a label and a kind each),
  not by `registerCells.ts`, which needs the Documents configuration
  the page must not read before the list. The file-type chip and the
  date format are the register's own.

**Seen in the harness** (`harness/fieldui.html`, made-up data): the
three steps and the list on a wide screen and at 375 px; a following
step showing only its department's areas; "Other" listing the
documents filed at the department itself; the empty place; the ⋮ menu
with its QR code; no sideways scroll on the phone. **Not seen
running:** everything against SharePoint and in the player — and Ben
cannot walk it yet either, because no interface exists until the
builder (stage 4) can make one. **Known gap:** with a document open, a
phone's Back key goes up a step and closes the document, rather than
only closing the document.

UAT-DOC-125, UAT-DOC-126.

### The camera test's first result (Ben, 2026-11-29, on dev `v0.101.0-4-gf40013f`)

Run on Ben's phone, in the **Power Apps app on an iPhone** (iOS 18.7;
the device line carries `PowerApps/…`):

| What | Result |
|---|---|
| Camera | **ALLOWED** (back camera; the picture showed) |
| Reads QR codes by itself | **NO** — the app would have to bring a reader |
| In a frame | no — the phone app shows LeanBoard as the top page, which is why the camera question does not arise there |
| Frame policy | not told (Safari's engine does not say) |
| Remembered answer | prompt |

So: the scan button CAN work in the Power Apps phone app, and on an
iPhone it needs a reader the app brings — which makes decision B a
real choice now. Still unknown: a laptop browser, where LeanBoard IS in
the player's frame. That only decides whether the button shows there.

### Stage 3 (2026-11-29, on dev, unreleased) — a document's menu, "My favourites"

Question 8's answer, built as the app's EXISTING features reached from
the field page. Nothing new is stored.

- **A ⋮ on every row** (`openRowMenu` in `fieldUi/page.ts`): Add to /
  Remove from favourites, Report a problem, Copy link, and a QR code of
  that link. A row is now a `div` with the ⋮ as its own button, so
  pressing the menu never opens the document.
- **"My favourites"** is the first tile of the first step (pick `fav`,
  `#/find/<id>/fav`). It reads the person's ONE favourites list
  (`docPrefs`, `toggleFavorite`), the same list the Documents tab
  shows: not per interface, and not filtered to the interface's
  libraries. A favourite carries no item number, so it opens by its
  file (as Documents opens its own favourites) and its menu offers
  only Remove.
- **Report a problem** is the document flag (`openFlagDialog`, source
  "register"). Who hears is now ONE rule, `flagAudience` in
  `docFlagsModel.ts` (with `rolePeopleOf`, `flagOwners`): the owners,
  never the person flagging, else the document controllers. The
  register's `openFlagRow` was moved onto it in the same change. The
  field list reads only the columns it shows, so the owner is read
  fresh for the one row when the menu item is pressed. That is the
  page's first read of the documents config, and it happens only on
  that press.
- **The page takes these as `FieldExtras`** (`FieldSource.extras`):
  the live ones are `fieldUi/actions.ts` `liveExtras()`, the harness
  has a fake, and a source without extras shows no ⋮ and no
  favourites tile (the builder's preview will run that way).
- **Back closes a document** (a fault found building this): opening a
  document now adds one history entry, so the phone's Back key closes
  the viewer and leaves the list where it was. Before, Back went up a
  step underneath the open document.

Checked in the harness on phone and wide widths: the tile, the
favourites list, the menu and its QR code, a row still opening, Back.
Tests: `docFlagsModel.test.ts` (the audience rule). UAT-DOC-127. The
flag reaching Teams, favourites saved to the person's row and the
Back key in the Power Apps phone app are Ben's checks, once the
builder (stage 4) gives him an interface to open.

### Decision B, decided (Ben, 2026-11-29): bring a reader

"Choice 1 ... Needs to be freely licensable for commercial purposes."
The reader, told to Ben before adding it: **`qr` by Paul Miller,
0.7.2, `decode.js` only** (npm `qr`, github paulmillr/qr). Dual
licensed MIT OR Apache-2.0; MIT taken; its copyright and licence text
kept with the pinned copy in the repo and in the bundle. Measured
2026-11-29: 44 kB minified, 18.7 kB gzipped; no dependencies, plain
JavaScript, no WebAssembly and no worker. Loaded only when the scan
button is pressed. Runner-up: jsQR 1.4.0, Apache-2.0, 131 kB / 47.6 kB,
no release since 2021. Added at stage 7, not before.

### Stage 4 walk (2026-11-29) — decisions, item by item

1. **The tab and who sees it.** Found in the code: Settings →
   Documents is super admin only, site admins have no Documents
   settings, and Settings does not know who is a document controller
   (that is read from SharePoint, in Documents). Ben: **"Admins
   only."** The tab "Document interfaces" is for super admins (beside
   Documents) and site admins (last of their tabs); a site admin edits
   their own site's interfaces and sees the company-wide ones
   read-only. **Document controllers do not build field interfaces** —
   this REVERSES that part of question 3 (flagged to Ben when asked).
   `mayEditInterface` drops `isController` in the build. Whether
   controllers keep managing SAVED VIEWS is stage 5's question.
2. **The list of interfaces.** One row each: name, site or "Whole
   company", its steps in words, who saved it and when; "Edit" (or
   "View") on the row; ⋮ with Copy link, QR code, Duplicate, Check,
   Delete; "New interface" top right; Delete asks first and says the
   links and printed codes stop working; an interface keeps its id
   (so its link) for life, Duplicate makes a new one; company-wide
   ones in their own group. Ben: **the admin's own order** (choice 2,
   against my recommendation of by-name): up and down arrows on each
   row, saved at once (`ben_order`); the same order feeds the
   Documents entry at stage 6. A site admin orders their site's; a
   super admin the company-wide ones.
3. **"New interface" and the template.** For a site admin: name
   "<Site> documents", every library not marked UAT only, pre-filter
   Organisation = the site, step 1 departments, step 2 areas with
   "Other" on, step 3 document types, "All" on every step. A super
   admin is asked first: which site, or the whole company (sites,
   departments, document types). Site unknown to the Organisation
   set: no pre-filter and a line saying so. Ben: **the template ticks
   only the values that hold approved documents** (choice 1): New
   reads the site's approved documents once, in Settings (Check's own
   read), and ticks what it finds. The step editor carries "Tick only
   values with documents" for doing it again.
4. **The builder's layout.** Opens inside the tab in place of the
   list, "‹ Field interfaces" back; the form a column of folding
   sections (Details, Libraries, Pre-filters, Step 1–3, The list), one
   open at a time; the Settings save bar (Save / Discard), leaving
   asks; the preview is the real page on real documents, following
   every change and keeping its place; it leaves out "My favourites"
   and the document menu; Check's counts show on the preview's tiles;
   narrow window = two views with a switch; not offered on a phone.
   Ben: **the preview is WIDE by default, with a switch to phone**
   (choice 2, against my recommendation of phone first).
5. **Libraries and pre-filters.** Libraries: a tick list, UAT-only
   ones marked and unticked in the template; a warning beside a
   library that lacks a column the interface uses. Pre-filters: "Add a
   pre-filter" = a term column and values ticked in its tree; values
   in one column are alternatives, separate pre-filters must all hold,
   a tick includes everything beneath; approved-only is always on and
   is not a pre-filter. TERM COLUMNS ONLY in this build (told to Ben;
   no objection). Ben: **a site admin's interface may reach beyond
   their own site** (choice 1): the template starts at the site and
   the admin may widen or remove it; SharePoint decides what each
   person can open.
6. **A step.** Column, then level (levels shown with examples, a term
   set's levels having no names); the values at that level inside the
   pre-filter, with "Tick all", "Untick all", "Tick only values with
   documents"; a step following the one before on the same column
   lists its values grouped under that step's tiles, and a level may
   be skipped; a step on another column stands alone; each ticked
   value a row with its name, a short name and up / down arrows, the
   order starting as the term set's, "Sort A to Z"; heading; "All" and
   "Other" switches; "Add a step" / "Remove this step". Ben: **one
   value per tile** (choice 1); grouped tiles left for later (the
   definition already allows several ids on a tile).
7. **The list.** FOUND: the Documents column chooser is a closure
   inside `docsScreen.ts` and cannot be reused as it stands, so the
   builder has its own short version inside the form (no dialog).
   Document always first; a tick list of the columns the interface's
   libraries carry, plus Version, Library and Modified (no Flags, no
   status), ordered by up / down arrows; a person column shows the
   first person; default sort name A to Z unless the admin picks a
   column and direction; on a phone a row is the name with the first
   two chosen columns under it. Ben: **up to four columns after
   Document** (choice 1).
8. **Check.** Pressed at the top of the builder and from a row's ⋮
   (opens the builder and runs). A panel above the form: the count of
   approved documents covered; tiles that hold none + "Untick the
   empty tiles"; paths that hold none (listed, the accepted cost of
   steps on different columns); documents no tile reaches + "Show
   them" (each with the value it carries); tiles whose term was
   renamed in SharePoint + "Update names". Counts on the preview's
   tiles until the form next changes. Above about 5,000 documents it
   says the scope is too large. Ben: **Check runs only when pressed,
   and the list says how fresh it is** (choice 1): a row reads
   "Checked <date>" or "Changed since it was checked" — ONE date
   stored with the interface (`checkedAt`), nothing else of the
   result.
9. **Links and QR codes for the wall.** "Link and QR code" in a row's
   ⋮: a dialog with the code, the link, "Copy link", and the
   interface's own tiles to step to any place and take ITS code; the
   preview's menu offers the same for the place it shows. A code
   points at the interface's fixed id and the tile's term id, so
   renames, reorders and new tiles never break it; unticking a saved
   tile warns that codes for it will open one step higher. Ben: **a
   picture of the code** (choice 1): "Download picture" saves a PNG of
   the code with the interface's name and the place under it. No PDF
   sign. **"Build it"** — the walk is complete (2026-11-29).

### Stage 4 (2026-11-29, on dev, unreleased) — the builder

Settings → **Document interfaces**, built to the nine decisions of the
walk above.

- **The tab** (`screens/settings.ts`, key `docinterfaces`): a super
  admin has it beside Documents, a site admin as their last tab; it is
  loaded by a dynamic import. `mayEditInterface` no longer knows
  controllers and moved to `model.ts` (the store re-exports it).
- **The list** (`builderUi.ts`): grouped by site, then "Whole
  company"; name, steps in words, who saved it and when; a chip from
  the one Check date (`freshness`: "Checked <date>", "Changed since it
  was checked", "Not checked"); up / down arrows (`reordered` →
  `saveOrder`, which writes `ben_order` alone); Edit or View; ⋮ with
  Link and QR code, Duplicate, Check, Delete.
- **New** (`templateFor`): the site's template, or the whole
  company's; then ONE read of the scope's approved documents and
  `withoutEmptyTiles`, so only values that hold documents stay ticked.
  Too large, or unreadable: every value stays ticked and a line says
  why.
- **The builder**: folding sections (Details, Libraries, Pre-filters,
  Step 1–3, The list); every edit is a pure function in
  `builderModel.ts` from draft to draft (`tick`, `withTiles`,
  `moveTile`, `setShort`, `setStepColumn`, `setPrefilter`, `tidy` …);
  Save and Discard are the Settings bar's own. Unticking a
  department takes its areas with it (`tidy`); a narrower pre-filter
  drops the tiles outside it. Saving without a tile that was saved
  before asks first (`tilesDropped`).
- **The preview** is `mountFieldPage` with the draft and the live
  source less its extras (`previewSource`): WIDE by default, a switch
  to phone; below 900 px of pane the form and the preview are two
  views.
- **Check** (`readScope` → `checkReport`): the panel above the form
  (documents covered, empty tiles + "Untick the empty tiles", dead-end
  paths, unreached documents + "Show them", tiles out of step with the
  term store + "Update from the term store"); counts on the preview's
  tiles while the draft is still the one checked. `checkedAt` is saved
  with the interface: at once when Check ran over a saved interface
  nobody had changed (`stampChecked`), else by the next save of the
  draft Check ran over (`checkedAtOnSave`).
- **Links** (`linkDialog.ts`): one select per step to reach any place,
  the code, the link, "Copy link", "Download picture" (a PNG: the
  code, the interface's name, the place).
- **The list's columns**: up to four (`LIST_COLUMN_CAP`); "Library"
  and "Modified" are filled in by the page (`withOwn`), not asked of
  SharePoint as columns.

Three things that differ from what was said in the walk:

1. Item 9 said the link dialog "has the same tiles as the interface".
   It has one SELECT per step, offering what the page offers there.
2. Item 6 said a level is shown as "Level 3: Carbon, Casting,
   Reduction". It is, with the count after a long level.
3. A saved interface's libraries are levelled with Documents each time
   the builder opens (`withFreshLibraries`), so a column a library has
   gained since is offered without the admin re-ticking the library.

Checked in the harness (`harness/fieldbuilder.html`) at wide, narrow
and as a site admin: the list, New, the form's sections, the
pre-filter tree, Check and its buttons, the save question, the link
dialog and its picture, the phone preview, a read-only company
interface. Tests: `fieldUiBuilder.test.ts`. UAT-SET-024, 025, 026.
NOT SEEN RUNNING: anything against the real term store, SharePoint or
Dataverse — Ben's walk on dev is the first time the builder meets
them.

### Stage 4 test walk (Ben, on dev, 2026-11-29)

| # | Test | Result |
|---|---|---|
| 1 | The tab, and a new interface from the template | Pass |
| 2 | The template's ticks, Save, the list row | Pass |
| 3 | The frontline page from its link | Two faults, fixed: on a wide screen the "My favourites" list dropped each ⋮ under its name (the table asked CSS for `repeat(0, …)`, which is not valid, so the row lost its layout — now `app-fi-table-solo`, used for any list with no column but the name); and dates in the field list read **dd-MMM-yy** ("19-Jan-26", `formatDayMonthShortYear`) at Ben's word, not dd-MMM-yyyy. His picture also showed the top bar blank — asked whether it was cropped |
| 3b | "New interface" sat too close to the border (Ben) | Fixed: the button has its own row with space above and at the side, no longer pulled up beside the heading |
| 3c | The list on real documents (Ben's picture) | Three things. (1) FAULT: dates showed raw ("2026-10-09T07:00:00Z"). The live feed brings a date AS ISO in the value itself; the page looked only for an ISO twin under "<col>.", which the harness had made up. `isoOf` reads either, and the harness now feeds dates the way SharePoint does. (2) Ben: **a document's menu is Add to favourites, Copy link, Flag for review — no QR code; "Report a problem" belongs in the page's menu.** This CHANGES question 8's answer (which had the QR code and "Report a problem" on the row): "Flag for review" is the document flag under the name Documents gives it (`FieldExtras.flag`); "Report a problem" is the app's own ⚐ Report (`issues/report.ts`, `FieldExtras.reportProblem`), in the ⋮ beside the search with the place's link and code, since this page has no top bar to carry it; the report's context names the interface and the place. (3) Ben: **the table is to match the Documents tab.** The list is now built from the register's own classes — `app-doclist-head` / `-row` / `-cell`, `app-doclist-hsort` headers with ▴ ▾, `app-docs-namecell`, `app-docs-kebab`, `ownerCell` for a person — at the register's 13.5px and 44px row; `app-fi-*` keeps only the white box, the tracks and the fold-under-the-name phone row. Kept different on purpose: the date as dd-MMM-yy (his word), and "Show more" in place of the register's endless scroll |
| 3 again | The list as the register's table, dates dd-MMM-yy, the two menus, favourites | Pass (dev `v0.101.0-9-g2e289d9`) |
| 4 | Pre-filters and steps: the tree, tiles dropped outside a pre-filter, short names, order, a department taking its areas, the "All" tile | Pass |
| 5 | The list's columns (the cap of four, order, sort), Check, "Untick the empty tiles", the "Checked" chip after a save | Pass |
| 6 | Link and QR code for a place, the picture, a phone opening at the place, the builder's dialog at the preview's place | Pass |
| 7 | Duplicate, the admin's order holding, Delete and the dead link's page | Pass |
| 8 | Favourites shared with Documents, Flag for review, Copy link, Report a problem, Back closing a document | Pass |
| 9 | Search, an empty place, "Other", no signal and the kept lists, the second open | Pass |

The stage 4 walk is complete: nine tests, all passed, with the faults
of test 3 fixed on the way. Stages 0 to 4 stand tested on dev
(`v0.101.0-9-g2e289d9`). Not answered: whether the page's top bar was
blank in Ben's first picture, or the picture cropped (asked twice; he
passed the page three times after).

### Stage 5 walk (2026-11-29) — saved views by site

Checked first (code and `git log`): nothing of it was built. Today
"Site views" are ONE list for the whole app (`sharedViewsJson` on the
Documents configuration row), managed by document controllers alone,
in the Documents views menu; a view is known by its name and carries
no site; site admins have no part.

1. **Who may manage a site's views.** Ben: **controllers and admins
   both** (choice 1): a controller keeps "Save for the site" for their
   own site, a site admin gets the same button and the list in
   Settings.
2. **What a person sees; who manages company views.** A person's site
   is the site on their person row; the menu shows "My views", the
   site's views under the site's name, then "Company views"; no site
   = company views only; a view's site is kept on the view, in the
   same configuration row (no schema change); names are unique within
   a site; today's views become company views with no step to run;
   older builds must be locked (one drops a view's site when it saves
   the list). Ben: **super admins ONLY manage company views** (choice
   2, against my recommendation, which added controllers with no
   site) — so a controller with no site on their person row can save
   no shared view at all; to be said in the release notes.
3. **The "Saved views" section in Settings.** One row per shared view,
   grouped by site then "Company views": name, libraries, filters in
   words; the admin's own order with arrows (the Documents menu
   follows it); "Open" opens Documents in the view (a view is still
   made and changed in Documents); ⋮ with Copy link, Rename, Delete; a
   site admin manages their site's and sees the company views
   read-only; a super admin sees all and has "Move to…"; a clash of
   names on a move asks for a new name. Ben: **move only** (choice 1),
   no "Copy to…".
4. **Saving a shared view in Documents.** The button names the site
   ("Save for Bell Bay"); a controller with a site and a site admin
   get it for their own site, a controller with no site gets none;
   Update / Rename / Delete show only to someone who may manage that
   view; the same name may sit in two groups, so the app tracks which
   group the open view came from; the delete question says who loses
   it. Ben: **a super admin's save asks each time** (choice 1): "Save
   for…" offers the sites and "Whole company". **"Build it."**

### Stage 5 (2026-11-29, on dev, unreleased) — saved views by site

Built to the four decisions of the walk above. No schema change.

- **A view's site** rides on the view in the same list as before
  (`sharedViewsJson` on the Documents configuration row): `SharedView`
  = `DocView` + `site`, written as `st` (`views.ts`
  `parseSharedViews` / `serializeSharedViews`). No `st` = a company
  view, so every view saved before is one, with nothing to migrate,
  and a company view is written byte for byte as it always was.
- **The rules** are `docs/sharedViews.ts` (pure, tested): `viewsFor`
  (a person's site's views and the company's), `mayManageShared` (a
  site's: its controllers, its site admin, super admins; the
  company's: super admins only), `saveTargets`, `withSaved` /
  `withRenamed` / `withMoved` / `withRemoved` / `withOrder` — a rename
  or a move onto a taken name returns null and nothing is written.
  The order IS the stored list's order; a view moves among its own
  site's.
- **Every change is made on the row as it stands**
  (`sharedViewsStore.ts` `changeSharedViews`): read, change, save —
  never a screen's copy, so two people cannot undo each other.
- **Documents** (`docsScreen.ts`): the menu's groups are "My views",
  "<Site> views", "Company views"; "Save for <site>" for a controller
  with a site and for a site admin; "Save for…" for a super admin
  (`siteChoice.ts` `askSite`, now also the builder's "New"); Update /
  Rename / Delete only where `mayManageShared` allows. The open view
  is tracked by name AND group (`activeShared`, kept across the
  screen's own remounts in `keptShared`), because two groups may hold
  one name.
- **Settings** (`sharedViewsSection.ts`, mounted by `builderUi.ts`
  under the interfaces): rows by site then "Company views" with the
  view in words; arrows; "Open" (Documents opens by name through
  `links.ts` `stashDocView` + `stashSharedOpen`); ⋮ Copy link, Rename,
  Move to… (super admins; a clash asks for a new name), Delete.

Checked in the harness (`fieldbuilder.html`): the section as a super
admin and as a site admin, an arrow, a move. Tests:
`sharedViews.test.ts`. UAT-DOC-128, UAT-SET-027. NOT SEEN RUNNING: the
Documents views menu (the harness has no Documents screen) and
anything stored — Ben's walk.

To be said at the release: a controller with no site on their person
row can no longer save a shared view; today's shared views are company
views until a super admin moves them; older builds are locked, since
one drops a view's site when it saves the list.

### Stage 5 test walk (Ben, on dev `v0.101.0-11-gf187fdb`, 2026-11-29)

| # | Test | Result |
|---|---|---|
| 1 | The Documents views menu: the groups, "Save for…", the new view ticked | Pass |
| 2 | "Saved views" in Settings: groups, a view in words, the order followed by Documents, Open | Pass |
| 3 | Move to…, a clash of names, Rename, Copy link, Delete | Pass |
| 4 | What a controller, a reader, another site's person and a site admin see | **To UAT** (UAT-DOC-128, UAT-SET-027 step 6) — not seen by Ben, who has one account to hand |

### Stage 6 walk (2026-11-29)

Checked first: neither part is built.

1. **The "Field interfaces" entry in Documents.** "Field
   interfaces…" in the register's ⋮ menu under "Saved views…", for
   everyone; a short list of the person's site's interfaces then the
   company-wide ones, in the admin's order; read when the item is
   pressed, not when Documents opens; an empty list says so; "Manage
   in Settings" at its foot for a site admin or super admin. Ben: **an
   interface opens in the same window** (choice 1).
2. **Keeping interfaces level with the term store.** Found: the app
   writes to term sets in several places (the term manager, the
   Organisation and Process syncs, "Align term sets", the tags editor,
   an accepted tag proposal), and a rename is only one way a tile goes
   stale (a new term beneath a tile is another). Given: the levelling
   keeps who saved the interface, when, and its Check date; it never
   adds or removes a tile; it does nothing on a term set that could
   not be read to the end; a change made directly in SharePoint is
   caught by Check alone. Ben: **renames in the term manager only**
   (choice 2, against my recommendation of every change the app makes)
   — as the plan said. So a new term from a sync, or a rename made by
   a sync, reaches an interface only when an admin runs Check and
   saves. **"Build it."**

### Stage 6 (2026-11-29, on dev, unreleased)

- **"Field interfaces…"** in the Documents ⋮ menu, under "Saved
  views…" (`docsScreen.ts`; the list is `fieldUi/entry.ts`, loaded
  with the store only when the item is pressed): the person's site's
  interfaces then the company-wide ones in the admin's order
  (`entryGroups`; a super admin is offered every site's, their own
  first — not asked, said to Ben after), each with its steps in
  words; a tap goes to `#/find/<id>` in the same window; "Manage in
  Settings" for an admin; an empty list says so.
- **A rename in the term manager** (`termManager.ts`, where the
  default label changed) calls `fieldUi/level.ts`
  `levelInterfacesFor(setId)` by dynamic import: the interfaces that
  take tiles or a pre-filter from a column of that set
  (`usesColumns`) are passed through `levelled` (`builderModel.ts`) —
  the new name, and the names and ids now beneath, on every tile and
  pre-filter whose term is still there; a tile whose term is gone, and
  a pre-filter with a term gone, stay exactly as saved; nothing is
  added or removed — and re-saved with `resaveDefinition`, which keeps
  who saved it, when, and its Check date. It does nothing on a set
  that could not be read to the end. The term manager's status line
  says how many interfaces were brought up to date.

A consequence of the choice, FOUND WHILE BUILDING and told to Ben: the
term manager cannot rename an Organisation or Process term at all —
those sets are "structure locked" there, and their names come from
Settings → Organisation and Settings → Process through the syncs. So a
renamed department or area, the commonest tiles, is NOT levelled by
this: Check reports it and an admin updates and saves. Extending the
hook to the two syncs is one call at each (`levelInterfacesFor`), left
out at his word.

Tests: `fieldUiBuilder.test.ts` (levelled, usesColumns),
`fieldUiEntry.test.ts`. UAT-DOC-129, UAT-SET-028. NOT SEEN RUNNING:
both parts need the real Documents screen and term store.

### Stage 6 test walk (Ben, on dev `v0.101.0-13-g0eb8b4a`, 2026-11-29)

| # | Test | Result |
|---|---|---|
| 1 | "Field interfaces…" in the Documents menu, the same window, the way back | Pass |
| 2 | A rename in the term manager reaching the interfaces | **To UAT** (UAT-SET-028), at Ben's word — not seen running |

### Stage 7 walk (2026-11-29) — the scanner

Checked first: the camera test of stage 0 is there; nothing of the
scanner is built. Unknown still: whether the camera is allowed on a
laptop, where LeanBoard sits in the player's frame (Ben has not run
the test there).

1. **Where the button shows, and a refusal.** "Scan" in the field
   page's top bar, left of "Open LeanBoard"; the camera opens over the
   page (back camera on a phone), a frame to aim at, Cancel; the
   camera is on only while the panel is open, and no picture is stored
   or sent; the device's own reader where it has one, else the bundled
   reader loaded at that moment; no Scan button in the builder's
   preview. Ben: **always show the button, and explain a refusal**
   (choice 1): the panel says in plain words that the camera was
   refused and that the phone's own camera on the same code still
   works; a device that refused once shows that at once the next time,
   without asking again, and still offers "Try again".
2. **What a scanned code may do.** Found: LeanBoard makes several
   kinds of link (a field interface or place, a document, a Documents
   view, a priorities view, a ritual board), each in two spellings
   (the browser link and the Power Apps phone app's own `ms-apps:`
   link); the scanner accepts both, for THIS app in THIS environment
   only. A field interface or place: the page goes there, no reload. A
   document: it opens in the viewer over the page, in scope or not
   (SharePoint decides). Anything that is not a link for this app: its
   text, "Copy", "Scan again" — never opened. Ben: **follow field
   interfaces and documents only** (choice 1): any other LeanBoard
   link is shown as text with what it is and an "Open in LeanBoard"
   button the person must press. This NARROWS question 6b, which would
   have followed every LeanBoard link.
3. **How the reader is kept.** The decoder and the one shared file it
   depends on go into the repo, checked against the checksum npm
   publishes for the version, with the version and checksum recorded
   beside them; its MIT licence text beside the code and in a
   "Third-party licences" file shipped in the app package; loaded only
   when Scan is pressed on a device with no reader of its own; the
   Camera test in Settings → My profile stays and says which reader a
   device uses; the architecture page says the app now has one piece
   of third-party code. Ben: **a copy in the repo** (choice 1), not a
   dependency in `package.json`. **"Build it."**

### Stage 7 (2026-11-29, on dev, unreleased) — the scanner

- **The reader** is `app/src/vendor/qr/` — `decode.js` and `index.js`
  of `qr` 0.7.2 by Paul Miller, AS PUBLISHED (the tarball checked
  against npm's sha512 before a file was copied; both files read
  before commit: no network, no storage), with `LICENSE-MIT`, a
  `README.md` that records the version, the checksums and how to
  update, and a `decode.d.ts` of ours. `app/public/
  third-party-licenses.txt` ships the licence in the app package. The
  FIRST third-party code in LeanBoard beyond Microsoft's SDK.
- **`fieldUi/scan.ts` `openScanner`**: the back camera in a
  full-page panel, a square to aim at, Cancel; the browser's own
  `BarcodeDetector` where it reads QR codes, else the bundled reader
  by dynamic import, one frame at a time at up to 960 px; the camera
  stops on a read, on Cancel or Escape, when the page is hidden, on a
  route change and when the page is torn down. A refusal is said in
  `cameraProbe.ts`'s own words (`refusalWords`), with what still
  works, and remembered on the device (`ltk-scan-refused`): the next
  press says it at once and offers "Try again".
- **`links.ts` `readScannedLink`** (pure, tested): a link is ours only
  for THIS app in THIS environment — the browser link or the phone
  app's `ms-apps:` one. `ltkfind` → a place (the page navigates);
  `ltkdoc` → a document (the page opens it in the viewer over where
  the person is); any other LeanBoard link → named, and opened only on
  "Open in LeanBoard" (`routeForScanned`, the launch's own rule,
  factored out of `launchTarget` as `targetFor`); anything else →
  its text and "Copy", never opened.
- **The page**: `FieldExtras.scan`, a "Scan" button in the bar left of
  "Open LeanBoard" (none in the builder's preview); the live one is
  in `fieldUi/actions.ts`.
- **The Camera test** stays in Settings → My profile and now says
  "LeanBoard's own reader is used on this device" where a device has
  none.

Checked: `scan.test.ts` (16 link cases; the bundled reader decoding
codes OUR encoder draws for a place and for a document; a blank
picture throwing). In the harness (`fieldui.html`, `?scan=<text>`
stands in for a camera): the refusal panel and its memory, a place
gone to, a document opened, another LeanBoard link held for a press,
a foreign link shown as text. NOT SEEN: a camera. The in-app browser
refuses one, so no real code has been read through a lens by this
build — that is Ben's walk, on the iPhone first.

### Stage 7 test walk (Ben, on dev, 2026-11-29)

| # | Test | Result |
|---|---|---|
| — | Before test 1: "How do I open a field interface from the phone — there is no option on the documents tab?" | A FAULT OF STAGE 6, mine: the entry was put in the register's ⋮ menu, and the phone register hides that menu (`.app-docs-phone .app-docs-topkebab { display: none }`) — I had said "everyone sees it" without looking at the phone layout. Fixed: a "Field interfaces" button under the phone register's filters opens the same list (`openFieldList`, one function for both). UAT-DOC-129 step 5 |
| 1 | Scan a place's code on the iPhone (Power Apps app) | **The camera and the bundled reader WORK — the code was read exactly.** FAULT in my rule: LeanBoard's own link was called "not a LeanBoard code". `readScannedLink` compared the link's app and environment ids with what the player reports (`context.app.appId` / `environmentId`), and the phone's player does not report them as the browser's does. What it does report is NOT KNOWN here — nothing in the repo records it, and I cannot run the phone app. So the rule no longer leans on it: (a) ids are compared by their GUID, whatever is wrapped round it; a match is followed at once; (b) a Power Apps link in LeanBoard's shape that does NOT match, or a player that names no app, is followed only once the scanner has found the interface (`readInterface`) or the document's library (`docsConfig`) in THIS app's own data — which also keeps a code from another environment out, since it names an interface this one does not have; (c) a view or a board link is offered only on an id match; (d) when a Power Apps link is still refused, the panel says what the device knows the app as, so the next report settles it. Tests carry Ben's actual link |
| 1 again | The same code after the fix (dev `v0.101.0-17-g6b60ae8`) | Pass |
| 2 | A document's code (the phone app's own `ms-apps:` link form), Back | Pass |
| 3 | A code that is not LeanBoard's; Copy, Scan again, Cancel; the app sent to the background | Pass |
| 4 | The laptop (camera allowed or not — still unknown), a refused camera and its memory | **To UAT** (UAT-DOC-130 steps 7 and 8), with the view / board code of step 4 |

### After stage 7: QR codes that open the Power Apps app (Ben, 2026-11-29)

Ben asked how a code scanned with the phone's OWN camera can open the
Power Apps app, not the browser. Answer, and what was built:

- A code carrying an `https://apps.powerapps.com/…` link opens the
  phone's browser (Ben's own measurement, 2026-08-07). A code carrying
  the Power Apps MOBILE deep link (`ms-apps:///providers/
  Microsoft.PowerApps/apps/<app>?…`) opens the app. A document's
  "Share document…" code has carried the mobile link since August;
  the field interface's codes carried the web link — MY MISS, the
  precedent was in the code and I did not follow it.
- Microsoft's page, read 2026-11-29
  (learn.microsoft.com/power-apps/mobile/mobile-deep-links): the
  **environment id is now required** in a mobile link (links without
  it "supported" only until December 2025) — LeanBoard's document
  codes had none; and **`restartApp=true`** is what delivers a link's
  parameters "when the app is already open" — the limit Ben measured
  in August. The page says so for CANVAS apps; for a code app it is
  UNPROVEN until tried on a phone.
- Ben: **every code is a phone code** (choice 1; no toggle, as he
  chose for document codes in August).
- Built: `links.ts` `mobileLink` (tenant, environment, restartApp,
  then the parameters) behind `docLinkUrlMobile` and the new
  `fieldInterfaceCode`; `FieldSource.codeTo` / `BuilderHost.codeTo`,
  so the page's place code, the "Link and QR code" dialog and its
  picture carry the mobile link while "Copy link" and the link box
  keep the web link (a laptop cannot follow a mobile link); the
  dialog says which is which. `readScannedLink` reads the
  environment from the mobile link's parameter. Outside the player
  the code carries the web link.
- NOT changed: the Share dialog still says to close LeanBoard before
  scanning. That line goes only when `restartApp` is seen to work
  (UAT-DOC-131 step 2).
- Cannot do: a phone without the app; a laptop's camera; a device
  policy that sends links to the browser. Not seen on Android.

### Favourites with their columns (Ben, 2026-11-30)

Ben: "In both the field interface, and normal documents tab, favourite
documents are missing column values other than the title?" — true of
both, and of Documents since favourites were first built: a favourite
is KEPT as the file alone (unique id, name, path, library), and both
screens drew a row from that and nothing else. (I had told him so at
test 3 and left it; he is right that it reads as a fault.)

- `docs/favouriteRows.ts` `favouriteRows(favs, fieldsFor, read)`: one
  question per library by the files' UNIQUE IDS (`uniqueIdIn`, new in
  `buildRenderViewXml`; a rename keeps the id), then by PATH
  (`fileRefIn`) for whatever that did not bring back, then the kept
  name alone for whatever is still missing — a favourite is never
  dropped. In-clauses of 60; recursive scope, so a file in a folder is
  found. The reader is handed in and the rule is tested without
  SharePoint (`favouriteRows.test.ts`).
- Documents (`docsScreen.ts`, favourites mode): the names paint at
  once, then the rows are replaced with their columns — only the
  columns the register shows and the library carries (the 12-lookup
  throttle).
- The field interface (`fieldUi/actions.ts`): `favourites(d)` brings
  the interface's own list columns; the favourites table has the
  list's headings; a found favourite has its item number, so its ⋮
  offers Copy link and Flag for review like any row.

NOT SEEN RUNNING: whether SharePoint's list feed answers a question by
`UniqueId` is untested here — that is why the path question follows
it, and the names stay if both fail. Ben's check: UAT-DOC-015 and
UAT-DOC-127 step 3.

### The field page's bar (Ben, 2026-11-30)

Ben, from a picture of the page: the bar should be as the main app's
— no margin above it or at its sides, with the app's logo; the title
fixed as "Documents" (the breadcrumb carries the interface's name);
"Scan" to read "Scan QR Code" and "Open LeanBoard" to read "Open Full
App".

- The margin was the app outlet's own padding round every screen: the
  `find` route now drops it (`app-outlet-bleed`, set in `main.ts`).
- The bar takes `.app-bar`'s measures (55 px, 18 px sides, the same
  rule under it), the logo as the shell holds it (`route.ts` reads the
  shell's own `<img>`; `main.ts` says "ltk-brand" when branding lands,
  so no second read), and the buttons wear `app-btn-bar` like the main
  bar's.
- Title: "Documents", always.
- Labels: **"Scan QR code"** and **"Open full app"** — in SENTENCE
  CASE, which is the app's rule (`ui-standard.md`: "Sentence case
  everywhere") and what every other button in it wears; Ben wrote them
  in title case, and was told. The scanner's "Open in LeanBoard" reads
  "Open in the full app" to match (the app's name is a branding
  setting, so the page no longer assumes it).
- A phone (the page under 520 px, `app-fi-slim`): the same four things
  on one line, a little smaller; under about 350 px the title
  shortens before anything wraps.

