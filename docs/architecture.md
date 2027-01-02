# LeanBoard — architecture & functionality overview

**The maintained summary.** This page is the orientation document for
the whole application: what it is, how it is structured, how it talks
to Microsoft 365, how it is developed and deployed, and how security,
authentication and data-loss prevention work. Detailed designs live in
the per-feature plans (linked throughout); when this page and a plan
disagree, fix this page — it is meant to be current, the plans are
meant to be history.

Last reviewed: 2026-11-06 (after v0.90.0: the Utilities app, the release
gate, the roster paging and admin-scope rules, the Documents standing).

---

## 1. What the application is

LeanBoard is a **Power Apps code app** (code-first, `pac code push`,
running in the Power Apps player) with three areas sharing one shell:

- **Lean boards** — a board engine for meeting boards and
  problem-solving/project boards, built from a catalog of ~26 card
  types (agenda, actions, KPI trend, Metrics, Pareto, SQDPC, …).
- **Improvement system** — cascaded priorities (company pillars →
  priorities cascaded down the organisation), improvement initiatives
  (templated, staged, gated, with metrics and their own boards) and
  the per-site value driver tree with KPI value entry (§3.3).
- **Standard Documents** — a SharePoint-backed document management
  system (register, lifecycle, approvals, links, tags, audit) for
  controlled standards.

A second code app, **LeanBoard Utilities** (`utility/`, 2026-11-03),
holds task-specific tools in the same LeanToolKitData solution; its
first tool, **Cadence Current State**, reads the user's own calendar and
exports a reviewed, confidentiality-masked summary
([cadence-current-state-plan-2026-11.md](cadence-current-state-plan-2026-11.md);
Phase 0 = a calendar probe). It uses the Office 365 Outlook connection
only (the calendar read and, since 2026-11-05, emailing the result with
the files attached — a task link can name the recipient), stores
nothing, and is shared with one security group.

Plus cross-cutting features: Teams/Outlook notifications, an in-app
issue/idea reporting system with triage, **UAT in the app** (test
scripts shipped with the build, runs started from Settings, a UAT tab
for the testers — §6), and diagnostics probes.

Environments: **dev** (`pecheydistillingdev.crm6.dynamics.com`, SP site
`…/sites/Dev`), **prod**, and the production tenant's **test site**
where UAT runs. Code reaches dev via `pac code push`; the others only
via tagged releases (§6). The repository is
`distillainthemist/LeanBoard` (renamed from LeanToolKitPCF on
2026-10-20; GitHub redirects the old name).

## 2. Repository structure

```
app/            the code app (vanilla TypeScript, Vite, no framework)
  src/main.ts        shell: hash router, top bar, dynamic screen imports
  src/screens/       hub, board, composer, card editor, settings, …
  src/docs/          the ENTIRE document management system
  src/priorities/    cascaded priorities (model, screen, overlay, dialogs)
  src/improvement/   initiatives, templates, metrics, boards; vdt/ = the
                     value driver tree, grid entry, KPI card links
  src/actions/       ＋ Add action (quick capture), link targets and the
                     endorsement lookup the action dialog reads
  src/issues/        report dialog + admin triage tab + the PDF export (pdf.ts writer, exportPdf.ts);
                     audience.ts = who hears a message (reporter, merged-in
                     reporters, followers — one Teams card each)
  src/health/        health checks (§3.8): model (pure), store, the popup,
                     Settings → Health checks, the entry-point button
  src/uat/           UAT in the app (§6): model (pure), store, Settings → UAT,
                     the testers' tab, the run PDF; components.json is the
                     component registry; scripts.generated.json is compiled
                     from docs/uat/*.md by tools/uat-compile.mjs (committed)
  src/capture/       the Capture list (§3.13): its mount over the series
  src/conditions/    the Advanced winning conditions card (§3.12): its
                     mount over the dated series and the site's rosters
                     (lazy chunk), its settings builder, and the pass
                     that follows a rename in Organisation
  src/saver.ts       the debounced card save every card type uses
                     (flushed when its screen is left)
  src/tileActions.ts what a board tile shows: its card's actions, or
                     the whole board's for an action surface
  src/store/         Dataverse data layer (typed helpers over services);
                     changes.ts = read cache + writing() (§3.5);
                     inflight.ts = writes a mounting screen waits for
  src/generated/     pac-generated connector/table services (do not edit)
  tools/             import-gate, native-dialog-gate, chunk-report
                     (build-time checks, all in CI)
  harness/           Vite pages that mount controls with stubbed stores
                     for screenshots: grid, kpi, vdt, wizard, pdca,
                     actiondlg, charter, walk, band, prompts, agenda,
                     embed, actionboard — served by the `pdca-harness`
                     launch config
utility/        the second code app, LeanBoard Utilities (own power.config.json,
                Vite build, push gate; pushed with --solutionName LeanToolKitData):
                src/main.ts = the tools hub (hash router, dynamic import per tool);
                src/cadence/ = Cadence Current State — model.ts (pure: drop,
                flag, clean bodies, recurrence, series), read.ts (the scan),
                exportDoc.ts (pure: masking + JSON / Excel), screen.ts;
                harness/cadence.html = the review screen on a stub scan
shared/export/xlsx.ts  the dependency-free .xlsx writer/reader (moved from
                app/src/docs/ 2026-11-03; docs/xlsx.ts re-exports it), shared
                by the ingestion sheet and the utility app's Excel export
shared/         UI kit + tokens shared with the (retired) PCF controls
controls/       retired PCF controls — kept for shared model code
data/           declarative Dataverse schema + admin scripting tools
docs/           plans (history), runbooks, this page; docs/uat/ = the UAT scripts
tools/          uat-parse.mjs / uat-compile.mjs / uat-delta.mjs (the UAT
                script compiler the build runs, and the "changed since
                release" delta)
```

**The import gate** (`app/tools/import-gate.mjs`, runs in CI and
locally) enforces two boundaries: the board startup path (main,
cardRegistry, board, hub screens) must never statically reach
`src/docs/`, and the docs-only connectors (SharePoint, Teams, Outlook)
are only importable from `src/docs/`. Dynamic `import()` is the
sanctioned door — settings reaches the docs tab that way, cards reach
the docs card module that way. This keeps board startup lean and the
connector surface contained.

## 3. How boards and cards work

Design of record: [master-leanboard.md](master-leanboard.md) (data
model section) — the canvas/PCF sections there are historical.

- **The pattern is snapshot tiles + one editor.** A board is a grid of
  **tile snapshots** (SVG images stored with the card data); tapping a
  tile opens the full card editor for that card type. This exists
  because a grid of N live components was unbuildable and unaffordable;
  the snapshot repaints when the card saves.
- **A site's own clock** (2027-01-01). `ben_ltksitesettings.ben_timezone`
  (a zone's name, chosen from the browser's list in Site cadence) says by
  which clock the meetings of that site's rituals are past, to come, late,
  locked and today's. `shared/schema/siteClock.ts` holds the rule: `nowAt(zone)`
  is the present with the site's wall clock in its LOCAL fields, which is how
  the meeting rules build their dates. A board carries its `zone` from the one
  read (`store/boards.ts`, `siteZones` in `store/config.ts`), never stored on
  it. Home is on the person's clock: `projectInstances` places a meeting by
  `here` and keeps `time` and `iso` the site's. Due dates, messages, health
  checks and metrics are the person's day. No zone, or words that name none:
  the person's own clock.
- **Data model (Dataverse):** `ben_ltkboard` (board manifest JSON,
  people, occurrence settings; `ben_boardkind` meeting | project) →
  `ben_ltkboardinstance` (one per meeting occurrence; project boards
  have one living instance plus gate snapshots) → `ben_ltkcarddata`
  (per card per instance: output JSON + tile SVG). **A board reads ONE
  meeting** (2026-12-29, `screens/board.ts`): the list of its meetings
  without their layouts (`listInstanceHeads`), the living rows
  (`liveRowsOf`), and a meeting's own layout and rows (`readInstance`,
  `rowsOfMeeting`) when it is opened, kept while the board is on show.
  WHICH of a card's rows it is drawn from is `documentRow`
  (`store/tiles.ts`): a shared card's is the living one, always, since its
  meeting's own row is empty until its picture is stamped at close. A
  card linked to another board reads that one card's documents, newest
  meetings first and without pictures (`newestDocuments`). Closing a
  meeting stamps its pictures, then writes "closed" and the board's
  layout in ONE update, so a refusal leaves it open to be closed at the
  next visit; the layout column holds as much as a board's own
  (1,048,576 characters since v0.114.0). A meeting closed AGAIN, after "Edit
  meeting", keeps every picture it has and takes only those missing
  (2026-12-31). **A meeting's time is the ritual's own local time** written
  with a "Z" and never converted: whatever compares it with now asks
  `meetingTime` (`app/src/meetingTime.ts`), never `Date.parse`, which took
  it for London's (2026-12-31: a ritual's link opened yesterday's meeting
  until the evening, and a meeting locked 32 to 37 hours after its time,
  not 24). Meetings more than a day past
  close BEHIND the board (2026-12-29, `closeStale`): the board shows
  first, with those meetings read-only from the start, and a press that
  changes one waits for its closing. A meeting's cards are made, cleared
  and stamped together, six writes at a time (`eachTogether` in
  `store/dv.ts`), from two reads however many cards there are
  (`seedSources`, `stampArchive`). **One record of a meeting**
  (2026-12-29): `ben_meetingkey` says which meeting of its board a record
  is (`store/meetingKey.ts`: the day, with its shift where there are two,
  or "adhoc|" and the minute; empty on a gate's snapshot and on records
  from before), and the key on board + `ben_meetingkey` refuses a second;
  the person refused is given the first one. `ben_rowkey` does the same
  for a card within its meeting. Records doubled before it are both in
  the schedule, the later marked "Second record". Day or night is
  `shiftsOf` / `shiftAt` (`shared/schema/recurrence.ts`) and nowhere else:
  06:00 to 18:00, or the twelve hours from the first shift's start where
  that is before six (2026-12-31). **A meeting held at another place than
  it was planned for** (moved, or a weekly one started late) keeps that
  time as `plannedFor` in its own `ben_settingsjson`
  (`store/plannedFor.ts`; `listMeetings` asks for the few that have it):
  the place it left has no row and is not offered for starting, a press
  there or a link to it gives the meeting that left, and its rotation
  topic goes with it. A recorded meeting has a row however far ahead it
  is. One moved before 2026-12-31 has no such time: only the day nearest
  before it, up to seven days, is taken as the one it left. `ben_ltkcardcatalog`
  holds the card-type catalog and default tiles; `ben_ltkcardseries`
  holds every dated series (card readings, value-driver actuals at board
  `"vdt"`, a priority's own metric readings at board `"priority"`, and
  the per-period `spec:*` plan / forecast / limit points — §3.3; and,
  2026-12-21, the Advanced winning conditions card's marks and capture
  field values, keyed `m|row|condition`, `f|row|field` and — a field
  carried until changed — `c|row|field`. A value past the 400
  characters of `ben_value` is kept in `ben_valuejson`, in the table
  since v0.12.0 and first written by that card: `SeriesCell.long`.
  A MEETING ROW'S WORDS (the ritual's "Row columns", 2026-12-31) are
  entries here too, under the board and the card id `meeting-rows`: the
  column's key, the meeting's day, and D, N, an ad-hoc meeting's HHMM or
  "-" for its shift (`store/meetingWords.ts`). So a planned meeting has
  them before it has a record, and a meeting that is moved takes them.
  A PICKLIST'S READING keeps its option's words in `ben_value` and its
  option's id there, `{"opt":id,"as":words}`, 2026-12-29:
  `shared/schema/optionReadings.ts`);
  `ben_ltkcardopen` says WHO HAS WHICH CARD OPEN NOW (2026-12-29, two
  people on one card): one row a window, made as the card opens and
  deleted as it closes, with a mark that each of that window's saves
  changes. No history is kept; while a card is open its row is readable
  in Dataverse like any other. `app/src/live/` reads it: `speeds.ts` holds
  how often (3 s together, 15 s alone, 10 s idle together, 60 s idle and
  alone; nothing while the app is put away), `watch.ts` who is here and
  when the card itself must be read, `liveCard.ts` ties both to the open
  card and draws the initials; `store/cardOpen.ts` is the table's only
  reader and writer. A row not written for 150 s is a window that has
  gone, judged by the store's own times and never by a device's clock.
  `ben_ltkactionperson` says WHO IS ON WHICH ACTION (2026-12-29): one
  short row a person and action, with a lookup to the action (relationship
  `ben_ltkaction_people`), so a person's list is looked up and not
  searched for in the actions' long text. The action's own JSON is the
  truth; the rows are written with it at the one write path, made for a
  person at their first visit and checked against it once a week
  (`store/actionPeople.ts`; the row whose action id is "checked" holds
  the day). It holds no status: another app closes an action without it;
  `ben_ltkaction` is the central actions register (two further keys,
  board + action id and initiative + action id, are there for the indexes
  they keep; §3.4; an action
  raised ON a priority carries `ben_instanceid` =
  `priority:<priorityId>@<org mark>` and no board, 2026-11-18;
  `ben_assigneeorgs` and `ben_raisedorg`, 2026-11-25 = the ORG on the
  action row: "|token|" stamps of where its assignees sit and where it
  was raised — its site, department and area, by their IDS (§3.9a;
  2026-12-30, names until then) — written at every save
  (`actions/orgStamp.ts`, `store/actionOrgs.ts`) so the hub's
  organisation scope is a server filter; an empty stamp = a row from
  before, read the old way, and one that does not begin "|~|" is from
  before the ids, found by its names; a person, an initiative or a meeting
  that moves re-stamps, a rename writes to no action;
  `ben_supportersjson` = people who support an action without owing a
  part of it, 2026-11-16; `ben_doneat` = when it was completed, and
  `ben_assigneesjson` widened to 100 000 characters for a shared action
  with a part per person, 2026-11-17);
  `ben_ltkpeoples` is the app's user record (role user / siteadmin /
  superadmin, site / department / area / team — `ben_team` since
  v0.106.0; the older `ben_crew` is no longer shown or read);
  `ben_ltksitesettings`
  and `ben_ltkuserprefs` hold settings (the settings rows are read once
  for every screen, light columns only and remembered for a minute:
  `settingsRows` in `store/config.ts`, topic `settings`; the logo, the
  health checks, the help words, a site's problem order and the release
  policy are asked for by name by the one function that needs each) —
  the site row carries
  `ben_hubtabs` (per-site enablement of the hub's tabs;
  `shared/schema/hubTabs.ts` is the one list: My day · Cadence ·
  Priorities · Improvement · Value drivers · Actions · Documents),
  `ben_isarchived` and `ben_siteorder`; the APP_ROW carries the
  improvement settings (methods · standard roles with per-site fillers
  · standard fields · the value-driver editor role) and the priorities
  settings (period definition, the status rule's recency days and
  state colours — §3.3a), and `ben_helpwords`, the app's own help words
  and links (§3.11). A person's `ben_ltkuserprefs` row carries
  `ben_helpseen`, the screens they have opened help on (§3.11), and
  `ben_plan`, their personal plan (§3.14).
  **A site's own names for the pillars** (2026-12-24, issue 13):
  `ben_sitenamesjson` on `ben_ltkpillar`, a JSON object site → label.
  A pillar's `ben_name` stays the company's. `pillarLabel(pillar,
  site)` (`priorities/model.ts`) is the ONE display rule, asked with
  the site of the organisation in view by every screen that draws a
  pillar's name (the matrix and its chips, a priority's popup and
  form, the executive summary, the stored picture, the PDF poster, the
  admin table by each priority's own site); the company's own editors
  (Settings → Priorities, the year-change panel) and a card's stored
  pillar keep the company's name. The column is written by
  `saveSitePillarNames` alone, one column a row from the row as it
  stands ("Site names for pillars…" in the Priorities ⋮, for the
  site's admin and super admins); `savePillar` writes it only on a
  NEW row, which is how a successor made at a year change carries it.
  **Cascaded priorities:** `ben_ltkpillar` (with `ben_fromperiod` /
  `ben_toperiod` = the span it is in force, and `ben_succeedsjson` = the
  rows it FOLLOWS, a JSON list of ids — one for a rename, several for a
  merge; `ben_succeedsid` is the older single link, still read and
  still written with the first of the list for older builds. The link
  is set in ONE place, the year-change panel (Settings → Priorities →
  "Change for <next year>…", 2026-11-26): `priorities/yearChange.ts`
  is pure — `readYearChange` reads the stored rows back as one choice
  per row (continues · becomes · ends), `planYearChange` turns the
  choices into ordered writes (creates, updates, ends, deletes) so a
  save that stops part-way leaves the earlier year as it was — and
  `yearChangePanel.ts` is its dialog. `model.ts` `followsOf` /
  `withFollows` are the only readers and writers of the link),
  `ben_ltkpriority` (owned
  by its originating org by NAME; `ben_period` = START of its span,
  `ben_toperiod` stamped at close, `ben_plannedend` optional — the
  period picker is a lens over spans, nothing is copied at a year end
  (2026-10-02); `ben_primaryinitiativeid` = the ★ primary initiative
  whose charter / metrics headline it — counted only while still linked
  and active or completed; `ben_objectivesjson` = the metrics picked as
  objectives when it has none, and — as `{ own: … }` entries ahead of
  the picks, at most eight — the metrics defined ON the priority, whose
  readings sit in `ben_ltkcardseries` at board `"priority"`, card
  `<priorityId>/<metricKey>` (2026-11-18; a build older than that drops
  the own entries when it saves a priority); `ben_placementsjson` = the sub-pillars it
  sat under in earlier years; `ben_status` may be "proposed": added by
  someone who may add but not approve, off the board and out of every
  tally until its owner or an admin accepts — all 2026-11-16),
  `ben_ltkpriorityassignment`,
  `ben_ltkpriorityevent`.
  **A template's sites** (2026-12-24, issue 10): `ben_sitesjson` on
  `ben_ltkinitiativetemplate`, a JSON array of site names, blank =
  every site of its company. `templateOffered`
  (`improvement/templateModel.ts`) is the ONE rule for "offered here",
  asked by the Improvement tab and by a problem made an initiative; a
  site renamed in Organisation is carried in (§3.9a).
  **Improvement:** `ben_ltkinitiativetemplate` (stages / gates / roles
  incl. hidden standard roles / fields / metric rule + a template
  board), `ben_ltkinitiative` (header + snapshot / roles / priority
  links / metrics / gate / stage-target JSON columns;
  `ben_alsoorgsjson` = further departments it is listed under;
  `ben_linkrequestsjson` = requests to link it to a priority its people
  do not manage, waiting on that priority's organisation, and the last
  ten decided (2026-12-21, issue 12; `improvement/linkRequests.ts`).
  A column of its own, never inside the links: a build that does not
  know requests would read one as a link and save it as one. Written
  ONLY by `store/linkRequests.ts`, from the row as it stands; a plain
  save of the initiative never writes it, and keeps a link that an
  approval added when the copy being saved was read before it
  (`linksToSave`);
  `ben_toperiod` = the period it completed in; `ben_lastupdateat` =
  the latest status update's moment, the status rule's recency clock,
  2026-11-17),
  `ben_ltkinitiativeevent`, `ben_ltkattachment` (files and links
  attached to an initiative or an action, 2026-11-17 — a file in the
  row's file column or a link; it supersedes `ben_ltkactionfile`, which
  no screen ever wrote to and which stays in the solution unused).
  **Value drivers:** `ben_ltkvaluedriver` (per-site tree nodes:
  formula, cadence, aggregate, format incl. grid rows, `ben_sourceurl`,
  `ben_trackingjson` = numeric | good/bad | picklist) and
  `ben_ltkvdtscenario` (parked Simulate scenarios).
  **Problems** (cards proposal 2026-12-15, piece 3): a problem is a
  ROW OF `ben_ltkinitiative` marked `ben_kind = "problem"`, its fixed
  fields in `ben_problemjson`, because a problem BECOMES an initiative
  as the same record. `listInitiatives` leaves out a row that is still
  a problem, so the thirty-odd readers of initiatives never see one;
  `listProblems` is the same cached read. Each organisation's order and
  backlog are in `ben_problemorder` on the site settings row. Code:
  `app/src/problems/`, `store/problems.ts`, `store/problemOrder.ts`.
  **Cascaded messages** (the same proposal, piece 4): `ben_ltkmessage`,
  one row a message, holds only what its WRITER sets (the line, the
  details, Starts, Due, the five-part address of the organisation that
  wrote it, whether it was ended). `ben_ltkmessagemark` holds one row
  for each thing that happens to a message at an organisation (sent,
  signed off, a question, an answer, a change of its words); a send
  and a sign-off are only ever ADDED and what stands is read by folding
  them, so two sign-offs in the same minute never overwrite each other.
  The one exception is a thread entry, which its WRITER may edit or
  delete (and the message's own organisation delete). Its links and files are `ben_ltkattachment`
  rows of parent kind `message`. A card reads every message of its site
  in one cached read without the details; whether a message has
  started, is running or is past is worked out from its dates, and
  nothing is written on the day. Code: `app/src/messages/`,
  `store/messages.ts`. Where a board stands (its organisation, and the
  team on shift on a board teams share) is `store/boardPlace.ts`, asked
  by both cards.
  All of these are solution-carrying (the managed LeanToolKitData
  solution); every column is declared in `data/schema.mjs`.
  Design of record: [leanboard-cascade-improvement-plan.md](leanboard-cascade-improvement-plan.md)
  (a dated ledger of every phase and decision).
- **The hub** is the landing screen: My day (today's rituals + the
  viewer's actions), Cadence (a person's or an organisation's rituals
  on a day/week grid — rituals may be listed under several
  organisations via `alsoOrgs`), Priorities, Improvement, Value
  drivers, Actions (the same Person | Organisation scope as Cadence,
  opening on the viewer each load) and Documents — plus a **UAT** tab
  that appears, last, for anyone assigned to an open UAT run (§6).
  App-screen tabs mount lazily and scroll inside the tab. **Doc cards** (Standard documents, Document
  health) render register-true rows inside boards, configured by
  pasting a register view link; they load via the dynamic-import door
  and fetch after paint with jitter so a wall of boards can't
  synchronise into a 429 storm.
- **The Canvas card** is the charter/plan-on-a-page: a maker lays out
  typed, titled fields (20 types — text through rich text, people,
  status/RAG on the app palette, checklists, mini capture tables,
  images) in a 1–3 column grid in the settings Layout builder; users
  fill them in on the card (inline for typing types, dialogs for
  pickers). Layout lives in config, values in the envelope keyed by
  field id — restructuring never loses content, and a new field's id is
  one no field ever had (`newFieldId`), so it cannot show a removed
  field's words. Actions are card-level
  via the standard channel. Design of record:
  [leanboard-canvas-card-plan.md](leanboard-canvas-card-plan.md).
- **On-canvas design mode (the studio's reverse channel).** The card
  studio was one-way — settings drove the card, nothing flowed back —
  so layout editing lived in dropdowns. Cards with `CardSpec.designable`
  (Canvas today) are mounted in the studio (board mode) as THE layout
  editor: `CardMount.designLayout` + `onConfigPatch(key, value)` push
  the card's own config changes into the studio draft, which repaints
  the settings pane WITHOUT remounting the card; a selection bridge runs
  both ways (`onSelectField` / `registerSelectField` ↔
  `CardSettingsEditor.setSelection`); the studio holds a session
  undo/redo stack of config snapshots. On the canvas: a toolbar
  (columns, grid, preview), gridlines and empty cells from a pure
  `placeFields` simulation of CSS sparse auto-placement (design and run
  use the same explicit placement, so they agree by construction),
  type-true skeletons, ⋮⋮ pointer-drag to reorder, edge/corner resize
  snapping to columns/steps; the inspector becomes the selected field's
  property panel with title/id validation (duplicate titles break rollup
  matching). Design mode is studio-only — meetings never enter it. The
  pure draft model (`CanvasCard/draft.ts`) is UI-free so the mounter's
  reverse channel does not drag settings editors into the board path.
- **Title-bar contract & the universal ＋ Action.** When a card has a
  title, `renderTitleBar` gives the bar a right-hand action slot and
  `renderKebab` appends there (no longer overlaying the body); app code
  registers extras with `setTitleBarExtras(mountHost, builder)` — a
  builder, because editors rebuild their root on every render. The
  focused card editor registers **＋ Action** on every card (not action
  surfaces, not the template's live row, not when the card disables
  actions): a card-LEVEL linked action through the standard action
  manager on the card's channel, in addition to whatever a card raises
  from its own elements. Dialogs opened from app code need an
  `.app-dlghost` for the toolkit CSS variables — and inside the editor
  host it must take no space (`flex: 0; height: 0`), or it splits the
  card's height.
- **The card walk swap.** Hopping between cards in the focused view
  mounts the NEXT card before tearing the previous one down
  (hold-until-ready). Consequence: a card's teardown must release only
  ITS OWN resources — an embed card parks only its own persistent frame
  key (a global `parkAllFrames()` there hid the incoming card's frame).
- **The Embed card** (Power BI, SharePoint pages, any framing-friendly
  https page). One long-lived `<iframe>` per card lives in a
  `position:fixed` host on `<body>` (`app/src/embedFrames.ts`), OUTSIDE
  the routed DOM — re-parenting an iframe reloads it, so screens never
  take the frame, they only PARK it over a slot (scaled over a board
  tile, full-size in the card editor); the same document survives
  screen changes and Power BI's autoAuth handshake happens once. A
  frame is never reloaded while its address is unchanged, which is why
  a sign-in on one Power BI card did not reach the others: the board
  had loaded each on its own sign-in page. `app/src/embedReload.ts`
  (2026-12-24) mends that without asking whether Power BI is signed in,
  which cannot be read: the first time a person leaves a Power BI card
  they opened, the Power BI frames nobody has opened in the sitting are
  reloaded, once; "⟳ Reload Power BI reports" in a board's ⋮ reloads
  all of them on a press; a card's own ⟳ reloads its frame (it did
  nothing on a host's frame). It finds the frames by the key each host
  carries, so `embedFrames.ts`, which is in the shell, is untouched. Frames
  delegate `fullscreen; storage-access; local-network-access`. Power BI
  links are normalised (`buildEmbedUrl`: pane toggles, page name);
  SharePoint doc links become `action=embedview`. Two escape hatches
  from the frame chain: the ↗ open-in-tab link, and **Present in a
  window** (`presentWindow.ts` — a card setting that holds NO frame and
  opens the page in its own top-level window, one per card, reused and
  focused; plus a ⧉ chip on every embed card to present on demand). A
  cross-origin frame cannot tell us whether its content rendered (its
  load event fires on a sign-in page too, and the Power BI secure embed
  posts nothing to its parent), so the "Not showing?" hint is a
  RISK-PROFILE hint (Windows + Chromium ≥ 142 + Power BI, focused view,
  20 s, dismissible per browser) — never a failure detector.
- **A board asks once for Power BI's sign-in** (Ben, 2026-12-31).
  `app/src/powerBiSignIn.ts`: where two or more tiles hold a Power BI
  report, all of them WAIT (`createHold`, asked in `watchTileForPreload`),
  the first is loaded and laid over a panel, and "I'm signed in" lets the
  rest load. Measured in production: a sign-in in Power BI's own tab does
  not reach the cards, one inside a card does. Nothing is guessed from
  focus or `load`. The frame is LIFTED (`data-raised`), never moved in the
  page, and is drawn at its natural size there (a tile draws it 1280 wide
  and shrunk, which made Power BI's own Sign in tiny). Kept for the tab
  (`sessionStorage`); never on a phone, nor once a
  Power BI card has been opened; after two minutes with nobody there it
  counts as "Not now", so a wall screen is not left behind it.
- **Cross-board windows:** a **LinkCard** renders another board's card
  read-only (its source's policy decides which document — live row for
  shared, newest meeting otherwise). A **Capture rollup** generalises
  this to many sources: it merges rows from Capture cards on other
  boards into one table (columns matched by NAME across sources, the
  ⚑ Flag column found by TYPE), filters to flagged items, and can
  write back — un-flag or full row edits — via a read-modify-write
  straight onto the source card's document (`store/rollup.ts`). Its
  own document is content-free with a fixed shared policy, existing so
  tiles and close-meeting archives ride the standard save road. Design
  of record: [leanboard-capture-rollup-plan.md](leanboard-capture-rollup-plan.md).
  The **Canvas rollup** is the same idea transposed for charters: one
  row per linked Canvas card (current content only), columns matched by
  field label, cells painted by the canvas display module, and full-mode
  per-cell edits through the canvas's own field dialogs writing back to
  the source document (mini-tables edit on their source card). Both
  rollups share the store road's source-resolution skeleton
  (`store/rollup.ts`).


- **Check-in times on a daily ritual** (2026-10-01, Ben: a core
  meeting in the morning and a check-in with the SAME board in the
  afternoon). `config.checkIns` ([{time, label}], daily only —
  shiftly's two sessions are its two shifts) and `config.timeLabel`
  (the day's own session's label) make `generateInstances` emit a
  further occurrence per session on each day, `session` 1.. (0 = the
  meeting), each with its `label`, all matched to the day's ONE
  record (matching is by date, as before). The calendar and My day
  name an occurrence `occurrenceTitle` = "meeting: label" (the
  meeting alone without one); the scheduler row wears the label as a
  pill, or "check-in" when it has none. The board
  opens the record the scheduler matched by its id — it used to match
  the exact date and time, which would have started a second record
  for the afternoon. Closing the meeting archives the day, so the
  wizard says to close after the last check-in.

### 3.3 Improvement, priorities, value drivers & KPIs

- **Initiatives** are created from templates (stages with gates and
  approver roles; standard roles Sponsor / Owner / Improvement lead /
  Team / Support can be HIDDEN per template, Owner never; app-level
  standard roles such as Finance lead have per-site fillers; template
  roles are free). A role's People = Several allows many holders. An
  initiative has one owning organisation plus optional further
  organisations it is listed under. Its board is seeded from the
  template's board with the template's exact cells and walk order
  (blanks stay blank; `improvement/boardLayout.ts`), and can be reset
  to the template from the board's kebab (card data is never deleted).
- **Metrics belong to the initiative.** A metric is either picked from
  the site's value driver tree (leaf or leading node; the metric IS the
  driver, its readings live on the driver's series) or
  initiative-specific (own series under the board's Metrics card; may
  later be linked or promoted into the tree). Several metrics may be
  ★ starred; each carries an objective sentence. The board's
  **Metrics card** is a chart grid (1 / 2 / 3 columns by count) of full
  KPI trends; "Update values…" in each chart's title strip opens the
  values grid — the one place values are entered.
- **Value driver tree** (`improvement/vdt/`): per-site nodes with
  formulas (+ − × ÷ ^ %, SUM/AVG/MIN/MAX/ABS/ROUND, CHILDREN), cadence
  (shiftly … annually), aggregate, format and grid rows; numeric,
  good/bad or picklist tracking (non-numeric nodes never enter a
  formula). Hub → Value drivers shows the tree with numbers; clicking a
  driver opens the grid popup. Simulate is parked (code kept).
- **Grid entry** (`vdt/grid.ts` + `gridModel.ts`, pure and tested): a
  column per cadence bucket, rows Plan / Forecast / Lower / Upper as
  configured plus Actual, unbounded paging through time with the page
  fitted to the width, Excel paste, CSV. Plan and limits are dated
  `spec:*` series that carry forward; a period's plan / forecast /
  actual is the fold of its buckets. Plan and target are one thing.
- **KPI cards on any board** may link themselves to a value driver
  (`settings.driver` on the slot); linked cards read and write the
  driver's one series and take the driver's cadence, rows and
  targets (Option C: the driver owns targets, the card's level values
  only seed an empty driver). The link is written where the card is, an
  adjusted meeting's own layout or the board's (`store/slotSettings.ts`,
  2026-12-31), and the card's readings are copied only once it has landed. Good/bad and picklist KPIs draw a
  category trend.
- **A priority's primary initiative** (★ on the overlay's Initiatives
  tab, or auto-claimed by the first initiative naming the priority as
  its own primary) supplies the overlay's Charter and Metrics tabs and
  the Priorities screen's Objectives row (every starred metric:
  "Name: objective" over Plan / Actual with a traffic light). The
  primary leads the overlay's Initiatives tab in its own section.
- **A priority's short description** (issue review 2026-12-02, issue
  1; `ben_shortdescription`, text 300): ONE paragraph —
  `oneParagraph` turns line breaks into spaces and cuts at
  `SHORT_DESCRIPTION_MAX`; the dialog's box blocks Enter and counts in
  its label line. A tile shows it WHOLE under the title when the
  header's Description switch is on (`ScreenState.showDescription`:
  on by default, stored per person per org as the exception
  `PriorityPrefs.descOffByOrg`, never on an embedded board card). The
  overview always shows it; the A3 poster follows the switch (one page
  scaled to fit — the Objectives switch it still ignores); the
  executive summary, and so the phone, does not show it. Only
  `customiseInto` copies a priority, so that is the only place it is
  carried; cascade, adopt, pull and "Extend to <year>" keep the row.
- **An Improvement view travels as a link too** (2026-12-24, issue
  12; `improvement/viewLink.ts`): "🔗 Copy link to this view" in the
  tab's ⋮ puts the organisation in scope and the nine parts of the
  tab's view (year, stage, status, flagged only, method, team scope,
  process, list / tiles / Gantt, search) on the player URL as
  `impview=`. `links.ts` holds it (`launchHolder`) and routes to
  `#/improvement`; the tab lays it into the session's own memory
  (`rememberSharedOrg`, `rememberImprovement`) BEFORE it reads that,
  so it opens by its one road. A method the site no longer offers and
  a process not in the tree are dropped for the opener
  (`fitImprovementView`).
- **A Priorities view travels as a link** (2026-10-07,
  `priorities/viewLink.ts`): the kebab's "Copy link to this view"
  puts org, period, status, view mode, pillar filter / focus, rule,
  the Show toggles and the Description switch (`d`) on the player URL
  as `prview=`; `links.ts` reads
  it at launch, routes to `#/priorities`, the hub fronts the tab and
  the mount reads the pending view — which lives for a 20 s GRACE
  window, because the landing-route hub can front Priorities from the
  last-tab preference and read it before the re-routed mount does
  (v0.65.1).
- **Priorities span years** (2026-10-02, `priorities/model.ts`
  "spans"). A priority runs from a START period (`period`) until it
  closes; the END (`toPeriod`) is stamped from the closing date and
  cleared on reopen, never typed; `plannedEnd` is optional. Pillars
  carry `fromPeriod` / `toPeriod`; initiatives an end stamped on
  completion or archive. The period picker is a LENS: `priorityLiveIn`
  / `pillarsLiveIn` decide what the viewed year shows, `periodsOnOffer`
  lists every period a span touches, `effectiveEnd` reads a row closed
  before ends were stamped as ending in its start (no migration).
  **A period is the calendar year, and nothing else** (Ben,
  2026-11-24): financial years and custom label lists are gone with
  their settings; a label is "2026", an older label is still read by
  its digits (`yearOf`) and stepped in its own shape. Nothing
  is copied at a boundary — the carry-forward copy, bulk flow and close
  reason are gone; `reviewDue` flags an open priority past its planned
  end instead. **Re-parenting** (`store/priorities.ts` `relinkParent`,
  rules `canBeParent`): a junior org's own priority is linked under one
  above or beside it from the Cascade tab — parent id, an accepted
  assignment naming the child as the customised row, the old record
  removed, `linked` / `unlinked` events on both rows. Clearing a lookup
  on update sends `null` (undefined is stripped and the old reference
  stays).
- **Who manages an org, and pulling from above** (2026-11-06,
  [issues-plan-2026-11-06.md](issues-plan-2026-11-06.md)).
  `canManageOrg` is the one rule: a super admin; a site admin in their
  site; an owner of the org or of any org above it (Settings →
  Organisation) — **or a direct report of such an owner** (the viewer's
  directory manager, `managerOf` on Office 365 Users; a failed lookup
  leaves owner-only rights). **Initiatives link only to priorities at an
  org the person manages, or adopted at one** (`canLinkInitiative`):
  the overlay's Add initiative, the initiative form's picker and the
  two link writers (`createInitiative`, Edit details) ask it through
  `store/linkRule.ts`; links already on an initiative stay
  (`refusedNewLinks` refuses only new ones). Upward linking ended — a
  priority from above is **pulled** first: ＋ Priority → Pull from
  above (`pullFromAbove`, `pullCandidates`: active priorities strictly
  above, never peers) adopts it as-is or customises it (the same
  assignment shapes as Accept / Accept & customise, recorded by the
  receiving org; below the site's customisation floor, adopt only). An
  adopted priority's overlay gives the adopting org's managers
  **Customise** (its own linked row — renamed by Edit, unlinked from the
  Cascade tab) and **Drop** (the assignment declined with a reason the
  sender sees). Events `pulled` / `dropped`. Confidential-initiative
  visibility still follows ownership only (`ownedOrgKeys`).
- **A priority's owner** (2026-10-02): a new priority defaults to the
  org's owner from organisation settings (an area takes its
  department's; the first listed), the person adding it only when none
  is set — also on Accept & customise. The owner picker opens on the
  org's owner and its immediate children's owners, searches the roster
  behind "Search everyone", and for admins only reaches the directory:
  an Entra hit is added to the app (site and department from the org,
  role user, the Users register's `upsertPerson`) and chosen in one
  step.

- **Header fields and the charter card are one datum** (2026-09-29).
  A header field (Settings → Improvement standard fields, or a
  template's own) has a KIND from the canvas card's full set of value
  types — text, long text, rich text, whole number, decimal, percent,
  rating, date, date range, choice, multi choice, yes / no, status,
  person, people, link, checklist (`FIELD_KINDS`; headings,
  mini-tables and images stay card-only). Values are stored as
  strings in the initiative's `fieldValues` JSON;
  `improvement/fieldCodec.ts` is the ONE boundary (decode for an
  editor, encode for the row, plain words for a line of text) and
  reads values written before a field changed kind. A charter field
  bound to a target is shown and edited AS THE TARGET'S TYPE, not the
  type the layout gave it (`CanvasBinding.typeOf / value / setValue`):
  typing types edit in place — rich text included, toolbar over the
  surface, leaving saves, Escape abandons — and picking types open the
  card's own dialogs. The forms (create, edit details) enter every
  kind through `improvement/fieldInput.ts`, which reuses the canvas
  card's display and dialogs. No `promptText` popup remains on a
  typed target; roles keep their people pickers.

- **The initiative board's status band** (2026-09-29,
  `improvement/statusBand.ts`): above the cards, always in view — the
  STAGE BAR (2026-10-01: one labelled segment per stage with its
  single-quadrant PDCA glyph `pdcaQuadrant`; done full colour, current
  tinted and outlined, future grey; names ellipsise, below ~90px a
  segment keeps glyph + number, the current always named), the gate
  and its buttons on one row beneath (Request gate, Approve / Decline,
  Move to…, right-aligned) and the latest commentary. It collapses to one line, remembered per person
  (`initiativeBand` in the prefs JSON). The full stage rail and the
  whole trail stay in the details pane, which opens from a handle on
  the board's right edge. **Commentary** is one event kind
  (`comment`: High / Low / Next / Support needed) with a pure model
  (`commentaryModel.ts`), one UI (`commentary.ts`) and two writes
  (`commentaryActions.ts`) shared by the band, the pane and the
  priority popup's Commentary tab. Any member of the initiative team
  adds and edits; an edit rewrites the same event row, stamps who and
  when, and keeps the earlier wording in the row's detail (capped at
  ten). Nothing is deleted. Stale after 14 days without an update.

- **Going back a stage** (2026-09-29, `improvement/stageRevert.ts`,
  pure). A waiting gate request can be WITHDRAWN (whoever requested
  it, the owner, an admin); a declined one REQUESTED AGAIN; and an
  initiative REVERTED to any earlier stage — a completed one
  reopened into a stage — by its owner, its sponsor or an admin, with
  a required reason and no approval. A revert sets the stage, clears
  any waiting request, optionally re-dates the stage returned to, and
  writes one `stagemove` event with `revert: true`; a withdrawal
  writes a `gate` event (`what: "withdrawn"`). Card content, gate
  snapshots and history are left alone, and moving forward again
  passes each gate afresh. The approvers whose sign-off is undone
  (`undoneApproverRoles`) and the sponsor are told by the escalation
  notify road — the revert is applied first, so a send failure never
  reads as the revert failing. The band says "Reverted from …" until
  the next move forward (`standingRevert`, derived from the events).
  No schema change.

**Initiative documentation links** (2026-10-08; proposal and status in
[initiative-links-proposal-2026-10.md](initiative-links-proposal-2026-10.md)).
The working folder is a BUILT-IN standard header field (kind url,
seeded on read by `withBuiltinFields`, removable per site via
`hiddenBuiltins` — no column), surfaced in the initiative pane and
the charter (the Improvement list's shortcut was removed the same day).
`controls/LinksCard` is the "Documentation & links" card: a curated
list in the card's own document edited INLINE (a standing "＋ Add
link", Edit on each row — no edit mode), the initiative's working
folder pinned first through the charter binding, and "Show contents"
on any path-carrying SharePoint
folder link (`improvement/folderContents.ts`: SharePoint REST on the
connector by dynamic import; a "/:f:/g/" token share cannot be listed —
Graph `/shares` only, which no app connector reaches).
The card walk engages on initiative boards (a template row is live on
a MEETING board only).

**The initiative header form** (2026-10-08). `improvement/
initiativeForm.ts` renders the six groups (About · Organisation ·
Priorities & people · Details · Metrics · Rules) for both the create
flow's second step and Edit details; `initiativeFormModel.ts` holds
the pure parts. Period is not on the form: it is the start period,
stamped at creation from the register's filter and read by `liveIn`.

**The values grid and folded weeks** (2026-10-08). A bucket with two
readings used to fold and lock its cell ("edit them on the card").
The cell model (`vdt/gridModel.ts`) now names the bucket's LAST point
as `existing` and the rest as `others`; every cell is editable, a
typed value overwrites the last point and deletes the others, and the
cell remembers a point it just wrote so a second edit before the
reload never mints a second reading (the double entry's cause).

**The priorities poster** (2026-10-08). The Priorities tab's ⋮ offers
"Download PDF version": the current view as an A3 landscape PDF with
no controls (`src/priorities/pdfPoster.ts`, pure and tested, on the
issues export's writer with a size-agnostic `buildPagesPdf`).
Priorities design §18 has the page anatomy and the paging rules.

**The 2026-10-18 issue round** (v0.74.0, 36 items —
[issues-plan-2026-10-19.md](issues-plan-2026-10-19.md) has every
finding and decision). On this side of the app: **every template card**
comes to a new initiative board (`slotsFromTemplate` no longer keeps
mandatory cards only — "mandatory" means undeletable; reset and "Add
card from template" follow); **stage descriptions**
(`TemplateStage.description`, a second line per stage in the wizard,
shown in the band segment's tooltip and under the current stage in the
Details rail, read LIVE from the template with the snapshot as the
fallback); the **shared initiative row menu** (`improvement/rowMenu.ts`:
Open · Edit details · Flag · Escalate · Archive, used by the Improvement
tab and the priority popup's rows — `LifecycleCtx.initiativeById /
viewerIsAdmin / initiativesChanged`); the popup's **Metrics card is
writable** for a role-holder or admin on an active initiative
(`saveCard` + `upsertActions`), starring a primary asks first, and the
popup survives the screen repaint every popup write triggers (`render()`
lifts `.app-cp-scrim` out and back); the **year control** ‹ FY26 ▾ › in
the Priorities header (the current year filled, another year tinted
with "Back to FY26"; a fresh mount opens on the current year); a template
with initiatives refuses Delete; a new template's board is usable at
once; and the Improvement list opens at the person's site.

### 3.8 Health checks (2026-10-21, [health-checks-proposal-2026-10.md](health-checks-proposal-2026-10.md))

Maturity checks on the USE of the app, defined under Settings → Health
checks and run from four places. **Definitions** are JSON on the
settings rows (`ben_healthchecks`: the APP_ROW holds the standard
criteria per type — priorities · initiative · cadence · documents —
a site's row its Enabled switches and its own criteria); a criterion
is a title, a description and questions, each question a list of
options {label, guidance, weight ≥ 0} with `multi` and `allowNa`; the
yes/no, all/some/no, 0–5 and multi presets fill options. Super admins
edit the standard criteria, site admins read them (and cannot hide
one) and add the site's own; the app ships with EMPTY standard
criteria. **Checks** are rows of `ben_ltkhealthcheck`, one per check
with the criteria FROZEN in (as a UAT run freezes its cases), scoped
by `scopeKey` — a SUB-PILLAR at an organisation (`pillar:<id>|org:…`),
an initiative, a meeting board, or an org level for documents. One
check per scope per DAY (the button opens today's), editable for
seven days by anyone who may run it with the edit stamped, then
locked; a draft is kept (and discardable), a submitted check is never
deleted — admins VOID it with a reason (out of the trend, restorable).
**Score** = chosen weights ÷ possible (highest option for a single
select, the sum of positive options for a multi), N/A out of both
sides, 0–5 to one decimal, per criterion and overall as a weighted
whole, shown as the number plus a five-segment bar — no colour.
**The popup** (`health/checkDialog.ts`): header strip, the trend strip
(last six submitted checks on the scope, each opening read-only),
criteria cards with pills, "What went well" / "Even better if", the
check's actions (＋ Add action through the standard action dialog — a
board check's action lands on the board's channel, a priorities or
documents check's on the assessor's own list, the check in its
context), the live score and remaining-count line in the pinned
footer with Discard draft · Reset · Submit / Save changes. **Entry
points** (`health/entry.ts`): "Health check" left of Live board on
meeting and initiative boards (ritual owner / participant, role
holder, admins), "Health check…" after ＋ Priority with a sub-pillar
picker and a quiet score chip on the column head (whoever manages the
org), and the Documents kebab for controllers with the org picker.
No notifications, no calendar or Improvement-list score. The old
initiative health check (`healthQuestions`, `__health`) was removed.

### 3.3a The status rule and the executive summary (2026-11-17)

- **One rule** — `app/src/improvement/status.ts`, pure — gives every
  active initiative a status and every priority a roll-up; every surface
  that colours either calls it (the executive summary, the Priorities
  tab and popup, the Improvement register, tiles and Gantt, the Gantt
  ritual card, the A3 poster). It replaced the four-colour
  `initiativeRag` and the strict / ratio `rollup` (plan and decisions:
  [issues-plan-2026-11-17.md](issues-plan-2026-11-17.md)).
  - An initiative is **on track**, **off track** or **flagged**. Off
    track = a late action or no actions at all (all done is fine), ANY
    metric outside its limits or short of plan (no reading is ignored),
    or no status update inside the recency window. A new initiative has
    the window as grace for "no actions" and "no update". Flagged is its
    own PRIMARY state — its people asked for support — and carries what
    lies under it ("at risk" / "recovery needed").
  - A priority: flagged if any initiative is, else off track if any is,
    else on track; none counted = no status.
  - Every status carries its **reasons**; surfaces show them.
  - Settings → Priorities → Status holds the recency days (35) and one
    state-palette key per state (`PrioritySettings.status`). The board
    band's stale notice uses the same days.
- **Inputs.** `statusOf(initiative, actions, metrics, settings, today)`
  (`initiativeModel.ts`). The recency clock is `ben_lastupdateat`,
  stamped by `appendInitiativeEvent` when the event is a comment — never
  by `saveInitiative` (its merge drops the field, so a stale copy cannot
  turn the clock back). Rows from before the stamp are filled from ONE
  read of the comment events and written back a few per load
  (`fillUpdateStamps`); `"-"` on the row means "known, none yet".
  Metric states come from `buildMetricState` (`statusMetricsOf`); a
  surface that holds only initiatives and actions loads them through
  `statusLoad.ts` behind a dynamic import.
- **One flag.** "Needs support" and "Escalate to sponsor" merged:
  `FlagLevel` is `"" | "flag"` (a stored `escalated` reads as flagged);
  `escalate.ts` is the one Flag dialog with an optional "Notify the
  sponsor"; the Add update dialog raises, refreshes or clears the flag
  (`flagAfterUpdate`, pure, in `commentaryModel.ts`).
- **The executive summary** is the priorities walk rebuilt in place
  (`priorities/walk.ts`): one sub-pillar per step; each priority a card
  with its status edge, three counts and its objectives as sparklines
  (`improvement/sparkline.ts` — geometry pure, one SVG builder);
  expanded, one row per initiative. The count circles and the state
  chip are `improvement/statusUi.ts`.
- **One initiative row** (`improvement/initiativeRow.ts`, 2026-11-17):
  the priority popup's Initiatives tab, the Improvement list and the
  executive summary draw the SAME header and the SAME row — Initiative
  (a small-caps tag line: "Primary initiative ·" then the status,
  "⚑ Support needed" / "Off track" / "On track", with an i for the
  reasons — `statusTag`, `whyLines`) · Stage (the PDCA pill, a disc
  leading it) · Actions (three circles in a fixed column, captions in
  the header) · Key metrics (sparkline tiles). A screen adds only its
  own: Org and Your role(s) on the list, ★ and ⋮ in the popup, Support
  needed and a larger size in the summary. `rowRank` orders rows under
  a priority: primary, support needed, off track, on track. Open cards and the step are the
  session's (`sessionView.ts` `summaryView`), so an initiative opened
  from a row comes Back to the summary as it was left.

### 3.4 Actions

- **Raising, and going back** (Ben, 2026-12-29; `shared/ui/actionUi.ts`).
  `openActionDialog` hands `onCommit` the action it SAVED: "Raise and
  add another" makes a new one each time, and is offered only to a host
  whose `onCommit` takes it. A new action has quick due dates (Today, 1
  week, and Next meeting on a meeting's board: `setNextMeetingProvider`,
  `actions/nextMeeting.ts`, over `nextPlannedDay`). `over` is the dialog
  it was opened from: `DialogHandle.setAside` takes that one off the
  screen as it stands and puts it back when the action's goes, saved or
  closed, so what was typed in it is kept. A card's own actions inside
  a dialog are ONE piece, `actionList`; `openActionManager` is that list
  in a dialog of its own. Until then nine cards had each written one.
- **By finger** (2026-12-29). A card in a list that scrolls passes
  `holdToDrag` to `draggable` (`shared/interact/drag.ts`): a finger
  that moves within a third of a second scrolls, one that stays lifts
  the card; the mouse is unchanged. The complete circle answers about
  10 px round its edge where the device has a touch screen
  (`any-pointer: coarse`), drawn no larger.
- **An action travels as a link** (Ben, 2026-12-22; `links.ts`
  `actionUrl`, `actions/actionLink.ts`): launch parameter
  `ltkaction=<ben_actionid>`. As every launch link, it lands on the
  hub and is HELD (`launchHolder`); the hub's mount takes it, once,
  and hands it to `openLinkedAction`, which reads the action
  (`actionsByIds`, so confidentiality is the store's rule), goes to
  the action's home (`homeHashOf`: its board at the meeting `openingMeeting` gives, never one to start,
  `#/priorities`, else it stays on the hub) and opens it with
  `openActionEditor`, the dialog every card uses. The link carries the
  id ALONE: the home is read from the action, so a link survives a
  relink or a move. An action that is confidential to the viewer and
  an id that names nothing give the same notice. It has NO route of
  its own: a route's branch lives in `main.ts`, and the first build's
  `#/action/<id>` took the startup chunk over its ceiling. LeanBoard's
  own messages about an action (`actions/message.ts`,
  `actions/commentTell.ts`) carry this link; until then they carried
  the board's. Another app (a canvas app reading `ben_ltkaction`)
  builds the same address: the app's player URL plus
  `&ltkaction=<Action Id>`.

- **Shared actions (2026-11-17).** Several assignees make ONE action
  with a part each (`Assignee.done` / `doneAt`); `settleFromParts`
  closes it when all are done. The dialog's Who is tick-several and an
  edit keeps each person's part (`mergeAssignees`). The store's write
  reads the row first and lays only the parts THIS screen changed over
  it (`mergeParts` against the parts as read, `partsAsRead` in
  `store/actions.ts`), so two people ticking their own parts from their
  own screens never undo each other; the same read feeds the comment
  merge and the endorsement backstop (`writeKnown` in `store/dv.ts`).
  `stampCompletion` keeps `doneAt` (action and parts) at the one write
  path. "＋ Add a team…" reads a leader's reporting line through the
  directory walk and adds only people already in the app
  (`actions/team.ts`, `teamModel.ts`).
- **One set of feed rules for a Documents view** (`docs/viewFeed.ts`,
  2026-11-27, pure): what a view asks of one library — words, term
  filters cut to the columns it carries, date windows, people, "has a
  value", the Modified window. The register and the board's two doc
  cards (`docs/docsCards.ts`) both build their query from it, and both
  keep rows by term id afterwards (`matchesTermFilters`); the cards had
  carried their own copy and fell behind the register for three
  months. `CARD_VIEW_PARTS` lists what a card does with every part of
  a `DocView`, and a test fails when a part is added without a line
  there.
- **The source file of a ticked document type** (2026-12-06; issue
  review 2026-12-02, issue 4): the one exception to "the viewer saves
  the PDF version only". The ticked types are picks on the Document
  type column of the site dictionary (`SiteColumn.sourceTypes`, stored
  as `source: [{ t, o? }]`; no schema). The rule is pure,
  `docs/sourceDownload.ts` `sourceDownloadVerdict`: the type ticked
  (itself or under a ticked parent), the copy this person sees a major
  version, its status an Approved-stage one, not checked out to them,
  access not view-only. `docs/sourceGate.ts` gathers those facts from
  the document's OWN details (`itemDetails` now returns `termIds` and
  `version`), so the register, a phone, a field page, a doc card and a
  scanned link all get one answer — no door passes anything. The bytes
  take the PDF download's road: fetch and save by name, else the signed
  address in a new tab. The tick tree itself is drawn by
  `docs/tickTree.ts` for the filter pane and for Settings.
- **A pick is a branch or a term alone** (2026-12-06; issue review
  2026-12-02, issue 6). A term filter is a list of picks; each is the
  term and everything under it, or — `only` — the term itself. The
  filter tree works in TICKS (one per term, `filterModel.ticksOf`) and
  stores the fewest picks that say them (`picksOf`): a fully ticked
  branch is one pick, exactly as before the change, so every older
  view and link reads the same. A view stores `only` as `o: 1` on a
  pick, and every organisation pick under `og` when one whole branch
  cannot say it (`views.ts` `viewOrgPicks` / `orgPicksToSave` — read a
  view's organisation picks through `viewOrgPicks`, never from
  `orgTermId`). The query is unchanged in form: a list of term names
  for SharePoint, then the exact pass by term id. An older build
  ignores `o` and `og` and shows more than the view promises, so
  older builds are locked at the release.
- **One menu and one placing rule** (2026-12-06; issue review
  2026-12-02, issue 2): `app/src/menu.ts` is the only builder of a menu
  (`openMenu`) or of a popup with controls in it (`openPopover`), and
  `shared/ui/placePopup.ts` the only code that places a popup against
  its button — `popupPlace` is the pure rule with the tests. 24 menus,
  2 popovers and 4 panes use them; `app/tools/popup-gate.mjs` refuses a
  hand-set `top` and a hand-built menu box. `menu.ts` touches no DOM at
  import, so a module under test may import it.
- **One search-picker builder** (`shared/ui/typeAhead.ts`,
  2026-11-27): `buildTypeAhead` is the standing type-ahead of
  `ui-standard.md` §2.x for the app and the controls alike — held
  matches at once, a slow source asked by itself, the keys, a list laid
  over the page. It injects the toolkit stylesheet itself, so it works
  on an app screen that mounted no control. `docs/peopleField.ts` is
  the Documents people search over it: `PeopleSource`
  (`docs/accessGates.ts`) gives the people in memory (`held`) and the
  directory behind them (`directory`, null when a field is bound to
  the owners & approvers group). Organisation owners are chosen with
  `pickOwner` and `people/directoryAdd.ts`, like every other owner.
- **Providers the shared dialog asks the host for**
  (`shared/ui/actionLinkProvider.ts`, registered in `main.ts`, each
  loaded on first use): link targets, the viewer, endorsement,
  reschedule settings, the directory road, and since 2026-11-17 the
  **team** road, the **message** panel (`actions/message.ts` — the
  notify senders of `docs/notify` behind a dynamic import; a sent
  message is recorded as a comment through the one write path) and the
  **attachments** list (`attachments/`).
- **Recently completed.** A completed action stays in view on the
  Action card for the card's "Show completed for (days)" (default 7,
  `recentlyDone`); the switch is "Show all completed".

- One central table on the standard channel: every card raises actions
  keyed by `instanceId` = `board:card`; the hub's personal list uses
  `hub:<whoId>`; an action raised for a board as a whole (quick add, a
  relink) lives on the board's channel `<boardId>:board`
  (`boardChannelKey`), which the board's action surface lists and the
  hub labels by the board's name. `initiativeId` is stamped at the ONE
  write path for any action whose board is an initiative board and
  healed onto older rows on read (`actionBelongsTo` is the one match
  rule readers use). PDCA progression rides `ben_pdca` (Closed mirrors
  done).
- **Links are exclusive** (2026-09-29): an action is personal, or
  linked to ONE ritual, or to ONE initiative. No column holds the
  link — `shared/schema/actionLinks.ts` reads it from the instance
  key and the initiative id (`currentLink`), and `applyLink` MOVES
  the action: onto the target board's channel (the legacy
  `improvement:<id>` key for an initiative without a board) or the
  personal channel, setting or clearing the initiative id. Rows from
  v0.56.0 that carry both read as the initiative and normalise on
  their next relink. At the write, a channel key is authoritative
  for the board column (`stampedBoard`): `<board>:board` stamps that
  board, `hub…` clears it, even when a card editor passes its own
  board; a card key takes the caller's board, or keeps the stamped
  one when none is given.
- **One link provider** (`shared/ui/actionLinkProvider.ts`): the shell
  registers it at boot and every action dialog — cards, hub rows,
  quick add — reads it, so no control is handed a list. It resolves
  to `app/src/actions/linkTargets.ts`, which applies visibility ONCE:
  rituals through `canViewBoard` (and not on an archived site),
  initiatives through `canSee`, active only. Cached 60s, dropped by a
  boards / initiatives / people bump. A save that moved an existing
  action fires `ltk-action-moved`; the focused card view flushes and
  re-mounts so the list it left no longer shows it.
- **Confidential actions** (`ben_confidential` / `ben_createdby` /
  `ben_visiblejson`): seen by the creator, the assignees, each
  assignee's DIRECT manager (Office 365 Users `Manager`, session-cached)
  and super admins; the visible set is computed at save and stored;
  escalation admits the owner of a board whose Escalation viewer reads
  this one (its Source, or a board it names). Where the initiative asks
  for endorsement its owner and sponsor see it from the day it is raised
  (Ben, 2027-01-01): those named on it, else the site's for that role.
  That half is asked at the READ (`waitsForViewer`), never stamped, so it
  holds for old actions and a new owner. Enforced at the
  actions store's read choke point, so every surface inherits it —
  and roll-ups are therefore viewer-dependent. App-level like
  confidential initiatives and meetings: the rows stay readable
  through Dataverse itself.
- **Entry points:** every card's action dialog (Confidential check
  included), the action board's kanban / list, the hub's rows, the
  top-bar **＋ Add action** (assignee defaults to the viewer; starts
  linked to the OPEN board — ritual or initiative — else personal),
  the Actions tab's composer (assigns to the scoped person). Every
  dialog carries the "Linked to" field and a Comments section; Cancel
  action and taking an action off its card confirm inline. The focused
  card view flushes pending saves on leave and fires
  `ltk-actions-changed`; boards and the hub refresh on that signal.

- **Comments on any action** (2026-09-30): `comments` was always in
  the model and the row (`ben_commentsjson`), with a UI only on the
  escalation viewer. The shared action dialog now lists them and adds
  to them — so every surface that opens the dialog has them. What is
  written is saved with the dialog's Save (the box's text included);
  Close asks before it is lost. The author comes from the viewer the
  shell registers (`setActionViewerProvider`). Rows wear `💬 n`.
- **On hold** is a sixth PDCA state (`hold`, a pause glyph). The
  action stays open; while held it is NOT overdue — in `isOverdue`,
  the initiative roll-up, the Gantt (its own state and legend entry)
  and My day's Late / Due buckets. Resuming is choosing another
  state; nothing remembers the state it was held from.

- **Action endorsement** (2026-09-30). An initiative with endorsement
  on (its details; never a single-action one) makes a close by anyone
  but an ENDORSER wait: status `verify`, shown as Closed with an
  "Awaiting endorsement" marker, not overdue. Endorsers are the
  initiative's owner and sponsor — assigned, or the site's fillers of
  those standard roles — and admins (`improvement/endorsers.ts`). An
  endorser endorses (closed, `verified` stamped, a `verified` history
  entry) or sends back (reopened into Do, a `reopened` entry with the
  required reason); an endorser closing an action closes it directly.
  The rule is ONE pure function (`shared/schema/actionEndorsement.ts`
  `applyEndorsementRule`) applied at every save: the dialog, the tick
  and the kanban drop apply it for an honest screen
  (`endorsementFor`, answered from a cache the shell keeps warm), and
  `upsertActions` applies it AGAIN against the status the row holds —
  the backstop, so no closing road skips it. A change made there
  fires `ltk-action-ruled` and `ltk-actions-changed`. Actions closed
  before are left alone; switching endorsement off closes what is
  waiting (`closeAwaitingEndorsement`). With endorsement off, or off
  an initiative, nothing is enforced — a board's voluntary Verify
  column works as it always did. The queue shows on the board's band
  (count, Review) and in the board's Verify column; the hub's Actions tab
  ("Awaiting your endorsement") lists only what waits for the viewer as
  the initiative's owner or sponsor (`waitsForViewer`; the site's own
  only where nobody holds the role): an administrator endorses from the
  board (2027-01-01, issue review 2026-12-30). No schema change.
- **Hub edits in another scope were not being saved** until
  2026-09-30: a row edited in a person's or an organisation's scope
  sent the viewer's own list to the store, never the row itself.
  `emitFor` sends the row when it is not one of the viewer's.

- **What a board tile shows** (`app/src/tileActions.ts`, pure): a card
  shows the actions that hang off it; an ACTION SURFACE (the actions
  card, the escalation viewer) shows the whole board's — or the board
  it is set to roll up — exactly as it does when opened. From the
  first live tiles (2026-07-25) until 2026-09-30 the overview gave
  every tile its own card's actions only, so the actions card's tile
  read "No actions yet" whatever the board held. An action raised ON
  the actions card now belongs to the board as a whole
  (`<board>:board`) unless the dialog says otherwise; it used to
  attach, silently, to whichever card the "Linked card" list named
  first.

- **The actions card's views** (2026-09-30). The configured view is the
  card's DEFAULT; a `List | Kanban | Gantt` switch on the card lets
  each person choose another, remembered by card for the session
  (`chosenActionView` in `cardRegistry.ts` — the tile and the opened
  card agree). **One Gantt**: in the app the card's Gantt view is
  `improvement/gantt.ts` `mountGantt`, the component the priority
  popup and the initiative's Gantt use, handed to the control through
  `setGanttRenderer` — an initiative board charts with its stage
  bands, any other board through the flat `"board"` scope. The
  control's own Gantt remains for a standalone control only. The
  kanban takes the height of its tallest column (the card's body
  scrolls, the columns never clip), and `＋` on a column raises an
  action straight into it (a status, or an issue when the board
  groups by issue; the dialog opens on the matching PDCA state).
- **Closing an action is one rule on every road** (2026-10-06).
  `settleFromParts` (`shared/schema/actions.ts`): every assignee's part
  done → the action is done / Closed, the endorsement rule applied as
  the list's circle applies it; a part undone → open / Do. The hub's
  rows are the shared row and its circle since 2026-12-23 (until then
  a "my part is done" tick of its own applied the rule); the store's
  `upsertActions` applies the closing half as the backstop, never a
  reopen (the dialog's Do and a kanban drop are explicit acts). A
  kanban drop stores the PDCA its column implies; the dialog keeps a
  waiting (awaiting endorsement) part ticked.
- **The Gantt bar** (2026-10-05/06): List | Gantt · scope · assignee ·
  a standing "Show completed" toggle (the person's `ganttShowCompleted`
  pref, cached for the session, so it holds across the priority popup,
  the actions card and the Improvement tab) · window presets · ⋮
  export. No state filter — every bar and chip already shows its
  state.

### 3.5 Store read cache, writes in flight & change signals

- **The read cache** (`store/changes.ts` `memoRead`, 60 s, by topic:
  initiatives, boards, drivers, palettes, people roles, managers).
  Every new reader of those tables goes through the cached function.
- **Every store write goes through `writing(topic, promise)`** (never
  a bare `bumpChange` before the write): the cache is dropped as the
  write starts AND as it lands, and no read that starts while a write
  on its topic is travelling is kept (nor one a write overtook).
  Before 2026-10-01 writers bumped once, before the write, and a read
  that landed mid-write was kept stale for a minute — a charter's
  LINKED fields read the initiative through such an entry (card rows
  are never memoised), so the overview showed them one edit behind.
- **Nothing waits for good** (2027-01-01). A read not answered in 60 s is
  refused (`answered`, `store/reads.ts`: every read of `store/dv.ts`, and
  SharePoint's reads in `docs/sp.ts`); a write not answered holds the
  reads for 15 s from when it set out. `loadInto` (`loading.ts`) mounts
  what loads its code on demand and says, with "Try again", what could
  not load. `route()` lets go of a screen's clean-up before running it.
- **Writes in flight** (`store/inflight.ts`): writers `track` their
  promise — every card save, action save and initiative save — and a
  mounting screen `await whenSettled()` before it reads (the board
  mount, and every card and action reader in the store). A card's
  document saves through `saver.ts` on a 400 ms debounce, its picture
  drawn just before it, so one edit is ONE save (2026-12-29; it was two);
  a picture that lands later still reschedules it. Leaving the focused
  view, and the app being put away (hidden, or its window closed), writes
  everything that waits: ONE list, `shared/ui/leaving.ts` (`onLeaving`,
  `appLeaving`), so the last edit is written at once and the next screen
  waits for it.
  Rule: a reader called from INSIDE a tracked write must not wait
  (it would wait for itself) — `listInitiatives` is deliberately not
  wrapped because `upsertActions` calls it.
- **Live tiles re-mount on demand** (`BoardGrid.refreshLive`): the
  grid's `setTiles` / `setLiveRenderer` are no-ops when their input is
  unchanged, so a tile mounted BEFORE something it renders from
  existed (the charter binding, which loads after the first paint;
  refreshed actions) kept its first picture. The board calls
  `refreshLive()` once the binding lands, on `ltk-actions-changed`
  and after the live-mode action refresh; a repaint through
  `renderTiles()` alone does nothing there (2026-10-01).
- **Change signals**: the Priorities screen's boot memo checks the
  topic versions; `ltk-actions-changed` is the DOM-level signal for
  action saves (boards, the hub and the initiative band refresh on
  it); `ltk-action-moved` and `ltk-action-ruled` make the focused
  card view re-mount when a save moved an action elsewhere or the
  endorsement rule changed it at the write.

### 3.6 Phone layouts (2026-10-07, v0.66.0)

The app had one phone surface before 2026-10-07 — the hub's two
columns stacked. A review of every main tab at 375px
([mobile-review-2026-10.md](mobile-review-2026-10.md)) found the frame
clipping tabs, action rows collapsing to a word a line, and three
screens (the priorities matrix, ritual boards, the initiative screen)
with no usable form at all. Five tranches followed in one day, all
CSS and layout, no model change:

- **Two width rules, deliberately.** The FRAME reads the window
  (`@media (max-width: 599px)` in `style.css`, and `isPhoneWindow()` in
  `src/phone.ts` for the few places JS must know): the top bar, the
  hub's tab strip, the board screen, the card walk, Priorities,
  Cadence and Settings are never split. A PANE that can be split reads
  its own width through a ResizeObserver: the Documents register
  (`PHONE_MAX_WIDTH`, §4), the BoardGrid (`LIST_MAX_WIDTH`) and the
  ActionBoard (`ACTIONBOARD_NARROW_MAX`, 480 — a tile is narrow on a
  desktop too). Both are 600px except the card's 480.
- **M1 — the frame.** Icon-only 44px bar buttons (the words stay in
  `title` / `aria-label`); the hub's tabs wrap onto two rows, every
  tab on show (Ben, 2026-12-29; until then the strip scrolled sideways
  and hid Actions and Documents); two-line action rows
  (`.ltk-lh-action`, and the shared `.ltk-action-row` in M4); the
  Actions head stacked; Settings says "best on a desktop" on the tabs
  that are; every harness and dev page carries the viewport meta.
- **M2 — ritual boards.** `BoardGridView` has a list mode
  (`listMode`, `measure()` on its ResizeObserver): one tile per row in
  reading order (`listOrder`, pure and tested), 4:3, the body
  scrolling, no empty cells; a live card is mounted at the slot's
  NATURAL size (the 640px stage scaled to a phone is 7px text), so
  each card's own tile layout reflows. **Since 2026-10-30 (R0 of
  [card-responsiveness-review-2026-10-30.md](card-responsiveness-review-2026-10-30.md))
  the grid's live stage follows the SLOT everywhere** — `liveStageFor`:
  the slot's shape, width clamped 480–1120, natural size inside the
  clamp — and every card host stamps `data-ltk-tier` / `--ltk-host-w`
  (`shared/ui/tier.ts`) as the size signal cards style against (not a
  container query: layout containment would trap the cards' fixed
  dialogs); the focused host is capped at 1600 px. **The
  wall lists under 600 px of its own width and at no other** (Ben,
  2026-12-29): a wider one keeps the columns it was set, its cards
  drawn smaller. Until then any column under 288 px listed the whole
  wall, so five or six columns never showed on a laptop. The board screen's details &
  schedule pane becomes a fixed bottom sheet with a scrim, opened from
  a phone-only Details button (`.app-phone-only`) and closed by a pick;
  the initiative handle hides. The card walk (`cardEditor`) stacks
  PREV above and NEXT below the card, each naming its card. Four card
  tile layouts still want narrowing per card (SQDPC, RiskMatrix, RACI,
  Fishbone — backlog).
- **M3 — Priorities.** `prioritiesScreen` renders `renderPhone()`:
  native selects for organisation (`orgSelectOptions`, the tree in
  order, tested), period, status and pillar, folded into one line that
  says what is on show (`src/phoneFold.ts`, 2026-12-29; a press opens
  them, a choice leaves them open, arriving finds them folded; Documents
  uses the same piece); the vision band; then the
  existing walk mounted inline (`mountWalk({ inline: true })` — no
  Exit, no Esc, no fullscreen). One objective per screen, swipe or
  rails; the matrix stays desktop. Same state as the desktop, so prefs
  and view links mean the same thing on both.
- **M4 — the initiative screen.** The board is M2's list and sheet.
  The ActionBoard renders its list under 480px of its own width, drops
  the view switch and says "Board and Gantt views open on a desktop"
  (`viewFor`, pure and tested; a tile stays silent; the person's
  chosen view is kept for the desktop); the Gantt's label column
  narrows to 150px; the Improvement tab shows tiles where List was
  picked.
- **M5 — Cadence.** The week default becomes Day under 600px until the
  person picks a view (`viewTouched`); a one-day grid drops the week's
  640px minimum.
- **By keyboard** (Ben, 2026-12-29: cards and rows only). A board's
  card (`BoardGrid`) and a register row (`docs/listView.ts`) are Tab
  stops and Enter opens them. The marks inside a card are not.
- **Settings.** My profile was already a stacked form; Users opens
  with the add-person card, a full-width search and each person's
  controls behind an Edit toggle (admins adding someone on the fly);
  the unsaved-changes bar wraps; Rituals and the admin tabs stay
  desktop by Ben's call.

### 3.7 Settings surfaces (2026-10-07/08, v0.66.0–v0.67.0)

Settings is one row of tabs over one body per tab; the unsaved-changes
bar between them guards tab switches. What the two releases added
(the options weighed are in
[settings-nav-proposal-2026-10.md](settings-nav-proposal-2026-10.md)):

- **One section head.** `settingsSection(title, note?)`
  (`src/settingsSection.ts`) returns `.app-pr-section > h3.app-pr-h3`
  with an id and the intro note; every settings module builds its page
  sections through it, so the shell can DERIVE navigation from the
  headings. The small-caps `.app-section` divider is now only a card
  title inside a section.
- **The section strip** (`src/settingsStrip.ts`): after each tab
  render, and on repaints through a MutationObserver, the shell reads
  the body's heads and shows one pill per section — from two sections
  — sticky at the top of the window scroll (the settings card is
  `overflow: clip`; `hidden` would make it the scroll container),
  scroll-spy by `currentSectionIndex`, a click scrolling by the strip's
  live height, the hash never written. A tab may mark a control row
  `.app-settings-striptool` and the strip lifts it into its right end
  (Site cadence's site picker). Lifted rows are dropped only on
  `reset()`, which the shell calls before clearing the body on a tab
  switch — never on a heading change, because a tab's rows can land
  before its headings do.
- **Section cards.** The same pass (`groupSections`) folds each head
  and the siblings that follow it into `.app-settings-sectioncard` on
  the body's tinted ground, with a leading card for content before the
  first head. It is idempotent: a container that holds its own heads
  (or, once grouped, its own cards) is grouped INSIDE and left on the
  ground; a leading card that turns out to hold sections is taken
  apart and re-grouped; a repeat pass makes zero DOM mutations (a
  non-idempotent pass once moved the DOM under every focused field).
  A card that lived inside a section (`.app-access-card`, a
  `.app-dept-card`) takes a divider or the tinted-row look, never a
  second box.
- **Every form in Settings has the bar and asks at every way out**, a
  value driver's too (2026-12-31); the template wizard, a screen of its
  own, has the same bar and leave guard. Its designer and the "Stage &
  mandatory" pane beside it work on ONE layout (`DesignerLink`,
  `screens/composer.ts`).
- **Users** has one search box: the roster filters as you type;
  "Search directory & add" sends the same text to the directory
  (`directoryAddCard`), a hit's "＋ Add…" opens an inline placement row
  (site · department · area · crew · role) and "Add to roster" writes
  the person once, placed. An empty roster result offers the directory
  search.
- **Moves.** Ritual categories under Branding (colours are brand);
  Cascade customisation on each site's Organisation card beside its
  hub tabs, saved on change; the Vision statements section removed
  from Priorities settings (the band's ⋮ on the Priorities tab is the
  one road), leaving that tab super-admin only; Initiative templates
  first on Improvement; Rituals' head one row with a primary New
  ritual; Request admin lists the super admins with mail links.

### 3.9 Teams, rosters and who a meeting is for (2026-12-15, v0.106.0)

Piece 1 of [cards-proposal-2026-12-15.md](cards-proposal-2026-12-15.md).

**A fifth level.** The organisation is company › site › department ›
area › **team**. A team sits under an area, always. An organisation's
address — its key, its parent, "is this under that" — is written and
read in ONE module, `shared/schema/orgAddress.ts`; a key has four parts
for a site, department or area and five for a team, and
`app/tools/org-key-gate.mjs` (the fifth gate) refuses a key built or
split anywhere else. Priorities, initiatives and documents stop at
area: their address always has an empty team.

**Teams are stored beside the tree, not in it.** A site's departments
and areas keep the shape every build reads (`ben_departments`); its
teams are a list of their own on the same row (`ben_teams`,
`shared/schema/teams.ts`: `TeamDef` = department, area, team, owners,
pattern, place). So a build from before teams sees none, no picker
shows a team unless it asks, and the SharePoint Organisation term set —
built from the tree — never receives one. A person's team is a name
under their area (`ben_ltkpeople.ben_team`); a board's area and team
are on its row (`ben_ltkboard.ben_area`, `ben_team`).

**Rosters.** A site's roster patterns (Settings → Site cadence,
`ben_rosterpatterns`) each have an identity (`patternIdAt` in
`shared/schema/teamRosters.ts`: the stored id, or one from the
pattern's position until its first save) and a list of PLACES in
rotation order (stored under `crews`, the key every build reads). Each
place has an IDENTITY beside its name (`places`, 2026-12-29: id, name,
the names it had before; `shared/schema/namedIds.ts`), and a team holds
its place's id beside the name (`TeamDef.placeId`): `teamsOnPlaces`,
applied where the teams are read (`allSiteTeams`), puts each team on its
place under the name of today, so a rename moves nobody. A
team takes one pattern and one place, or none. Each pattern's grid —
areas down, places across — is where a team's roster is set
(`screens/rosterGrid.ts`).

**One read path does the deciding.** `store/boards.ts`
`followingRoster` runs where a board is read (`listBoards`, `getBoard`,
the only two readers) and rewrites the meeting's settings blob in
memory, in three steps, each a pure function of `teamRosters.ts`:

1. `followSitePatternInBlob` — a rostered meeting's pattern, places
   and base date are the SITE's (the one it names, else matched by
   pattern text); a team's own board first takes its team's pattern
   and only its place (`withTeamsOwnRoster`, `config.onlyCrew`, read by
   the engine in `shared/schema/recurrence.ts`).
2. `withMemberPlaces` — each participant's place (`participant.crew`)
   is their team's place on that pattern, or none; a crew picked by
   hand is ignored.
3. `withTeamMembers` — where the meeting says its teams attend
   (`meeting.teamsAttend`), the members of the teams it covers
   (`coveredTeams`) join the participants, marked `viaTeam`.

So the board pane, the scheduler, My day, the card editor, the wizard
and Settings all follow, and none of them carries the rule. Nothing
derived is saved: the wizard writes only the people added by hand and
their "Every occurrence" tick. The reads it needs are cached for a
minute: the pattern library (topic "rosters"), each site's teams
("teams"), and the people who have a team (`store/people.ts`
`teamMembers`, topic "people" — asked of the server for those rows
only).

**Renames.** A renamed place takes everything with it by its id:
§3.9a.

**The Settings chunk.** The Organisation editor is a module of its own
(`screens/settingsOrg.ts`), loaded with its tab, with the team rows
(`screens/orgTeams.ts`) and the roster grids (`screens/rosterGrid.ts`)
beside it, so opening another part of Settings does not load it.


### 3.9a Places and their ids (2026-12-29)

A company, a site, a department, an area and a team are each a row of
`ben_ltkplace`: a permanent id (`ben_placeid`, the key), its parent, its
level, its name, the names it had before (`ben_wasjson`), archived or
not. Fifteen tables hold the id of the place a row sits at, BESIDE the
names they always held. The names are a copy: older builds read them,
queries filter on them, and an id that was never set is found by them.

| Piece | What it is |
|---|---|
| `shared/schema/places.ts` | the rule, pure: `PlaceBook` says which place a record means (`placeOf`): its id while the names fit it, else the place with those names now, else its id, else the names a place had before. Nothing found = unplaced, never guessed |
| `app/src/store/places.ts` | the table, read once and remembered (topic `places`) |
| `app/src/store/placeRows.ts` | THE LIST of which column of which table holds a place, and a row brought to the names of today or given its id |
| `app/src/store/cardPlaces.ts` | the same for the settings of a board's cards |
| `app/src/store/placed.ts` | the door: `placed(service, table)` wraps a generated service. A read answers with the names of today, a write puts the id beside the names, a query by a site's name asks for its earlier names too |
| `app/src/store/placeWork.ts` | the work: one PASS over every table and the settings rows that writes what is behind. Setting up, a rename, a move, "It's now…" and a repair are all that pass; run twice, the second writes nothing. Loaded by Settings → Organisation alone |
| `app/src/screens/orgPlaces.ts` | what the Organisation editor does with it: the setup, a rename, the × (move everything or archive), restoring, and the list of unknown organisations |
| `app/src/store/placeTree.ts` | a site's tree with a place taken out and put back, its owners and teams with it (kept on the archived row, `ben_keptjson`). Pure |

The tree itself (which departments a site has, in what order, who owns
them) stays in the settings rows, as every picker reads it, each entry
with its id beside its name (2026-12-30): `ben_departments` holds `id` and
`areaIds`, `ben_teams` holds `id`, and the site's own row `ben_placeid`.
The entry IS its id: `settingsNowOf` (`store/placeSettings.ts`) finds it by
that first, on every read of the settings (`settingsNow` in
`store/config.ts`) and at every save (`keepPlaces`), so a page left open
since before a rename puts no old name back. An entry with no id (an older
build saved it) is found by its names and given one; no place is given to
two entries. An initiative's or a meeting's change of organisation is no
rename: its open actions are stamped afresh (`queueRestamp`). A meeting's
own layout and a person's preferences are not written by a rename: they
are read in the names of today (`store/instances.ts`, `userPrefsAndHelp`). An address known only in part (a site everybody knows, a
department nobody does) is brought to today's names as far down as it is
known (`PlaceBook.known`), and stays unplaced. A name
is free only where no live and no archived one has it, whatever the
capitals (`screens/orgNames.ts`, asked at every add and rename;
2026-12-31): Dataverse finds a site's row without looking at case, so a
new site is made by `addSite` (`store/config.ts`), which refuses a row
that is there, and `renamePlaces` refuses before it writes. **Until the setup has run** (`ben_placessetat` on the
app's row) there are no places, every one of these does nothing, and
renaming, moving and archiving are switched off. A place is archived,
never deleted.

An action raised on a priority is keyed to a mark of the organisation's
NAMES; `actionKeyNow` brings the key to today's as actions are read.

### 3.10 Problems and cascaded messages (2026-12-16, v0.107.0)

Two cards that are each a WINDOW ONTO AN ORGANISATION — the board's
own, worked out by `store/boardPlace.ts` — and the records behind them.

**Problems** (`app/src/problems/`, `store/problems.ts`,
`store/problemOrder.ts`). The middle rung of a ladder: an action that
did not resolve an issue is made a problem, with a plan; a problem too
large for that is made an initiative. A problem is a row of
`ben_ltkinitiative` marked `ben_kind = "problem"`, so it becomes an
initiative as the SAME record; `listInitiatives` leaves it out until
then. It remembers where it was raised (`raisedAt`) apart from who owns
it, which is how a team's problem still shows on the team's list once
its area owns the initiative, how one assigned down says where it came
from, and how one raised on a shared board carries the team on shift.
Its flag travels up the organisation tree a level at a time; assigning
down goes to any organisation beneath in one step.

**Cascaded messages** (`app/src/messages/`, `store/messages.ts`,
`store/messageMarks.ts`). A message is written at one organisation and
sent to chosen organisations beneath; each one it reaches owes a
sign-off. The message's row holds what its writer sets. Everything
else is a mark, and what stands is folded from the marks: where it is
sent (`reachOf`), who has signed (`signedOf`, under the message's
current asking), its thread (`thread.ts`). A card reads every message
of its site in one cached read without the details, then the marks of
those still running in one more; a message's popup reads it afresh.
Whether a rostered team is overdue is asked of the site's own roster
engine (`overdue.ts`). Visibility of a thread is app-level: everyone
the message reached may read all of it.

Both are open to anyone who can use the board they are on. Nothing in
either asks who owns an organisation; owners are read only to say "for
whom" a sign-off was given and whom to tell.

**Rows that are reworded** (2027-01-01). A Winning conditions mark is a
series row keyed by the condition's words; the condition has an id and
the words it had before, and `controls/ConditionsCard/marks.ts` finds a
mark by any of them, writes under today's words, and clears under all.
Its settings count the marks left under words no condition has, with
"It's now…". A Status tile stores the state's id and words; a tile set
before that stored only a place, so each state keeps the place it had
when it was first given an id (`at`). A state taken off the list still
shows, in grey, until someone taps the tile.

**Carry and Shared bring their content along** (Ben, 2027-01-01). Shared
is the board's living record, Carry each meeting's own. Saving a change
from one to the other moves the content (`store/policyMoved.ts`): the
newest meeting that holds something becomes the living record, over the
standard content; back again, an open meeting's empty record is filled
from it. Clear and Read only cards move nothing. One meeting's own layout
is not asked "Each new meeting". A **Linked card** shows its own title
and subtitle, else its source's title, with the board and the meeting
beside it; it has no Prompts and no Read only to set (`viewOnly`).

### 3.12 The Advanced winning conditions card (2026-12-21, [advanced-conditions-plan-2026-12-21.md](advanced-conditions-plan-2026-12-21.md))

A second winning conditions card, a NEW card type (`AdvancedConditions`)
beside today's (`ConditionsCard`, untouched): several areas on one
card, a ROW for each roster inside an area, each row with its
conditions over a narrow run of days and its own capture fields for the
one day or shift the card is on.

| Piece | Where | What it holds |
|---|---|---|
| The rules | `controls/AdvancedConditions/types.ts` | The settings made safe (areas, rows, conditions and fields, each with a FIXED id), days and shifts, the crew on shift, marks, field values, what a carried field shows. Pure |
| Rows and rosters | `controls/AdvancedConditions/rosters.ts` | The rows Organisation offers for a place (each roster pattern its teams follow, each team with none), each pattern row's roster as the site holds it now. Pure |
| The builder's rules | `controls/AdvancedConditions/build.ts` | What ticking a place, a roster or a team does to the settings; a row's id is kept wherever it can be. Pure |
| The card | `controls/AdvancedConditions/editor.ts`, `styles.ts` | History in narrow cells, a wide cell for the chosen day or shift, the fields beside it; blocks where the table does not fit, measured |
| The mount | `app/src/conditions/advancedCard.ts` | Reads and writes the dated series; reads the site's patterns and teams; its own lazy chunk behind `advancedConditionsMounter()` in `cardRegistry.ts` |
| The builder | `app/src/conditions/advancedSettings.ts` | Drawn in the card studio's "Card specific" slot; the site's tree through the tick tree |
| Renames | `app/src/store/cardPlaces.ts` | The card's site, areas and teams in the names of today, as its board is read (§3.9a) |

**Where things are kept.** The card's setup is the slot's
`advConditions` (`ADV_SETTINGS_KEY`); its states are the config field
`statusCodes`, the SAME field spec as the safety cross
(`STATUS_CODES_FIELD` in the card registry), resolved by
`resolveStatusCodes`. Every mark and field value is an entry of
`ben_ltkcardseries` under the card's own board and card id: `m|row|
condition`, `f|row|field`, and `c|row|field` for a field carried until
changed — its own prefix, so the look back before the window is ONE
read of carried entries and nothing else. A value past 400 characters
uses the table's long column (`SeriesCell.long`). No table or column
was added.

**A number condition** (2027-01-01, issue review 2026-12-30): `kind`
"number" with a unit, a target and limits. Its colour is the metrics' own
rule, `ragFor`, which lives in `shared/schema/rag.ts` for both. Its
entries are `n|row|condition`, apart from the marks.

**The interval** (2027-01-01, issue review 2026-12-30). One for the card:
every day, weekdays, or weeks known by their Monday; `intervalOf` is what
it runs by, every day while a row follows a roster or has a night mark
(`needsDays`). Every step is counted in columns (`periodOf`,
`addPeriods`, `periodRun`). A week's entries have keys of their own, a
"w" before the prefix: under its Monday's date they would otherwise be
that Monday's.

**What is read, and when.** The 35 columns (five weeks of days) ending on the meeting's
date, in the board's one coalesced series read; every carried entry
before them, only where a field is carried; the site's roster patterns
and teams, both cached; earlier weeks only when the person steps back
to them. Nothing is written at design time.

**The crew on shift is never stored.** It is worked out from the site's
pattern (`crewOnShift`, the one roster engine) and the teams of the
row's own place, each time the card is drawn.

**Field drawing and editing are the Canvas card's own**
(`paintCanvasValue`, `canvasFieldDialog`); the one type of this card's
own is numbered lines.

### 3.13 The Capture list (2026-12-21, [issue-review-2026-12-21.md](issue-review-2026-12-21.md), issue 1)

A running list, newest first: celebrate success, a log. A card type of
its own beside the Capture card (Ben's choice), which is not touched.

- **Why not the Capture card.** A Capture card keeps every row in ONE
  record (`ben_outputjson`, about a million characters), written whole
  on every save: a list that grows for years outgrows it, and two
  people adding at the same moment write the same record.
- **The store.** One row of `ben_ltkcardseries` for each entry: key
  `e|<id>`, the date the day it was added, shift `-`, the entry's cells
  as JSON in `ben_valuejson` (an entry holds about 3,900 characters;
  a longer one is refused with a count), a line of its words in
  `ben_value`. The id is the moment the entry was made plus three random
  letters, so entries of one day keep their order. `ben_who` records who
  wrote the row; it is not shown. No table or column was added.
- **Reads.** The newest entries only, one more than the card shows, in
  one read (`listNewestByPrefix`: newest first, limited). Every entry
  only on "All entries" (`listSeriesByPrefix`), or where the card is set
  to show them all. A past meeting reads no later than its own day.
- **Writes.** One row put for an entry added or changed, one removed for
  an entry deleted (`applySeries`). Never the list.
- **Where the code is.** Rules, pure: `controls/CaptureList/types.ts`.
  Editor: `controls/CaptureList/editor.ts`, over the Capture card's own
  column types, cells, add row and row dialog. Mount, a lazy chunk:
  `app/src/capture/listCard.ts`. The card type is `seriesBacked`, so it
  is the same list at every meeting and a closed meeting keeps its
  picture; a roll-up of Capture cards does not include it.

### 3.11 Help callouts (`app/src/help/`, stage 0 built 2026-12-17)

A "?" on a screen marks what is on it: numbered markers on the live
screen and one list of what each thing is
(`docs/help-callouts-plan-2026-12-17.md`).

- **What a screen carries.** `help/help.ts` only: `helpName(id, el)`
  sets `data-help` on a thing; a screen says it has callouts with
  `helpSurface(surface, root)` (`data-help-surface`), a popup carries
  `helpButton(surface, root)` in its header. The shell builds ONE Help
  button in the top bar (`helpBarButton`), which opens the screen on
  show and is greyed where there is none: a screen tells it by a
  document event, and it looks again on a change of page and when the
  pointer enters the bar. `help.ts` imports nothing. One key listener
  for the whole app ("?" outside a text box opens the help in front).
- **What loads on the first press of "?", and not before.** The engine
  (`helpEngine.ts`, with `model.ts` and its styles in `helpCss.ts`) and
  that tab's words (`help/words/<prefix>.generated.json`), each a chunk
  of its own. Enforced by import gate rule D and by the chunk report.
  The words ship with the app; ONE small read beside them fetches the
  app's own words (below), once a session.
- **The words.** `docs/help/*.md`, compiled by `tools/help-compile.mjs`
  (`npm run help`, and every build) to the same bytes each time. A "##"
  is a surface, a "###" a callout; a callout whose name extends
  another's is a part of it. `tools/help-parse.mjs` reads the file and
  measures the writing standard.
- **The check.** `app/tools/help-gate.mjs`: every name in the words is
  set in the source and the other way, the compiled words are current,
  and at least 80% of callouts pass the writing rules.
- **The layer.** Fixed on `document.body` above every popup (z 10600):
  a veil that takes every press, markers, a ring, the list. It never
  alters a screen's elements. While open it watches the surface's root
  for a redraw and follows scroll and resize; closed, nothing of it is
  left but its stylesheet.

- **Pieces written once.** A piece of the screen that is one piece of
  code drawn in several places (the initiative's row, the action card
  and its row, the Gantt, a priority's fields) names its own parts
  under `shared.` — `shared/ui/helpName.ts` is the naming function for
  `controls/` and `shared/` — and its callouts are in
  `docs/help/shared.md`, copied by the compiler into each surface that
  takes them with a `use` line. `same:` lends one callout's words to
  another; `in:` makes a callout a part of one its name does not
  extend.
- **A popup.** One surface for the whole popup, its tabs included; its
  "?" is `helpButton(surface, box)` in its header (an ordinary popup's
  title row, by `modalHelp`). The engine catches its keys at the
  window, so Escape closes help and not the popup beneath.

- **The dot.** A person's record of what they have opened is the
  column `ben_helpseen` of their preferences row (`ben_ltkuserprefs`;
  a column of its own since stage 3, because `ben_preferences` is
  limited to 4,000 characters that every area shares — builds on dev
  before 2026-12-18 kept it as `help.seen` inside the preferences, and
  `seenRecord` in `help/dot.ts` still reads what is there): surface →
  that surface's SHAPE when they opened it (a hash
  of its callouts' names, and their count). `tools/help-compile.mjs`
  writes each tab's shapes to `app/src/help/shapes/<prefix>.generated.json`,
  which the tab's own code hands to `help/dot.ts` (`helpShapes`). The
  hub hands over the record from the preferences row it already reads at
  start (`userPrefsAndHelp`, then `helpSeen`); `dot.ts` — a chunk of its own, about 1 kB, that
  the shell never loads — puts the dot on Help and on a popup's "?"
  where the record has no entry, or the shape has changed and not
  shrunk. Opening help writes the entry through `markHelpSeen`
  (`store/config.ts`), only when it differs.

Stage 1 (2026-12-17) added the rest of Priorities; stage 2 (the same
day) added Improvement: the list, a new initiative, Edit details, the
Add metric popup and an initiative's board. Ten surfaces in all, 267
callouts placed, 206 written. Stage 4 (the dot) was built the same day.

- **The whole app (2026-12-31).** A words file an area (`docs/help/`):
  `home` and `act` (the action popup, wherever it opens), `board`
  (a meeting's board, its setup, the health check), `card` and `tool`
  (every kind of card on its own screen), `doc`, `drv`, `design` (the
  board's layout, the card picker, every kind's settings), `set` (nine
  Settings tabs: those only super admins see have none), `uat`,
  `issue`, beside `pri` and `imp`. **A card's own screen** hides the top
  bar, so it carries its own "?": `app/src/cardHelp.ts` has one line a
  kind, and the frame round every card is the shared piece
  `shared.cardframe`. **A popup opened by a control**, which may not
  import the app, asks for its "?" through `shared/ui/helpName.ts`
  (`helpPopup`, handed `helpButton` by the shell); **a table of fields**
  names each row with `helpId`, put on by `helpPut` in the loop that
  draws them. On a phone the same names work wherever the same elements
  are drawn; a screen with a phone layout of its own has none there.

- **The app's own words, and each screen's link (stage 3, built
  2026-12-18).** ONE JSON value on the app's own settings row,
  `ben_ltksitesettings.ben_helpwords` (no table of its own): `words`,
  callout → `{ title?, text?, was }`, and `links`, surface → an https
  address, with `""` the link for every screen without its own. One set
  for the whole app. The rules are `help/overrides.ts`, pure and tested:
  `withOwn` lays the app's heading and sentences over the shipped ones
  (a heading read off a control, `{label}`, is never replaced); `was`
  is a mark of the shipped words an override was written over
  (`shippedMark`), so `isStale` can say they have since changed;
  `linkFor` gives a screen its own link, else the one for every screen,
  and never one that is not https; `mergeOwn` lays only what one editor
  changed onto what is kept at the moment of saving. **The engine reads
  the value once**, in parallel with the tab's words, the first time
  help is opened (`helpWordsJson`, one column of one row); it waits two
  seconds at most, and a failed read shows the shipped words. The link
  is "More about this screen" at the foot of the list (beside "Close
  help" in a narrow window), opened in a new browser tab. **The
  editor** is Settings → Help for super admins (`help/settingsTab.ts`,
  loaded with its tab): the screens with each one's link, own-word
  count and count of use; one screen's callouts with the shipped words
  beside two boxes; a search across every screen (`buildTypeAhead`);
  the writing standard as a note (`styleFaults`), never a refusal. It
  saves from the bar and then fires `ltk-help-own`, so help already
  loaded reads again at its next press. **The count of use** reads the
  one column `ben_helpseen` of every preferences row (`allHelpSeen`),
  counts a person once a screen (`countSeen`) and shows no names; its
  "of how many" is the roster.

### 3.14 The personal plan (`app/src/plan/`, 2026-12-24)

"My plan" on the hub's Actions tab: ONE person's own GTD view of their
actions. Ben's frame: "a personal view of how they are working to get
actions done" — nothing on an action changes, and no other person's
screen reads a plan. The decisions (P1 to P6) are in `backlog.md`.

- **What it is.** Four fixed lists, GTD's own — Inbox, Next, Waiting
  for, Someday / Maybe — each person's own contexts, a personal "not
  before" day, and the day of the last weekly review. There is no Today
  list: GTD's calendar is My day and its projects are the "By source"
  groups. THE INBOX IS NOT STORED: an action with no entry is in it, so
  an action someone assigns arrives there by itself.
- **Where it is kept.** One JSON value on the person's own row,
  `ben_ltkuserprefs.ben_plan` (100,000 characters; refused at 95,000):
  `{ e: { <action id>: { l, c?, b? } }, c?: [{ id, n }], r? }` — list,
  context id, "not before" day; the contexts; the review date. It is
  read when "My plan" is opened (`planJsonOf`, one narrow read) and
  never at the hub's start. A change is laid over the plan AS IT STANDS
  at the write (`changePlan`: read, apply, save; one person's writes
  queued), so the same person in two windows does not undo themselves,
  and it is tidied there (`tidy`) against the person's WHOLE list of
  actions: an entry goes once its action is no longer theirs or has
  been closed for more than a day (a day, so "Completed. Undo" finds
  its place).
- **The rules are pure** (`plan/model.ts`). `columnOf` is where an
  action stands today; `pressing` is the rule that an action late or
  due today ALWAYS shows, whatever "not before" day was set
  (`overruledDay` lets the card say so), and the view does not offer
  such an action a day at all; a context is stored by its id,
  so a rename touches no action, and deleting one sends its actions to
  "No context", never off the plan; `heldByOthers` is "Raised by you,
  held by others", found from `ben_createdby` by one read made only
  when that line is opened (`actionsRaisedBy`, through the actions
  store's own visibility filter), nothing stored.
- **How it is drawn** (`plan/planView.ts`, a chunk of its own with
  `planCss.ts`; the hub's screen imports both dynamically). Five
  columns where the view's OWN width allows 1,000 px — Inbox and Next
  wide with the board's card, then Waiting for, Not before and Someday
  / Maybe narrow with a one-line card — and one page of groups
  otherwise (a phone, a split pane). A card is dragged between columns
  (`makeInteractive`, the kanban's own helper) or onto a context under
  Next; a card's ⋮ menu (`openMenu`) moves it, sets its context and its
  day, for touch and the narrow layout. The detailed card is
  `actionCard` (`shared/ui/actionCard.ts`), LIFTED out of the Actions
  card's kanban on the same day so that two surfaces draw one card; a
  row is `actionRow`.
- **The hub's part** (`controls/LeanHub`). The hub knows nothing of
  lists: it offers a third grouping, "My plan", on the viewer's own
  list only, hands the host a box and a `PlanHostContext`
  (`setPlanRenderer`) and keeps that box through its own repaints, so a
  repaint of the hub does not read the plan again. The grouping last
  chosen is remembered (`HubPrefs.actionsGroup`).
- **Privacy is app-level.** No screen but the person's own reads
  `ben_plan`; the row stays readable through Dataverse like every
  other. Say so when asked.

## 4. The document management system

The DMS treats **SharePoint as the source of truth** — documents,
metadata, versions, permissions all live in SP document libraries; the
app is a register and workflow surface over them. Dataverse holds only
configuration (`ben_ltkdoclibraries`: the library list + one JSON
config blob per library + one app-level blob carrying the site
dictionary, lifecycle mapping, cadence and default filters).

Key concepts (details: [leanboard-standard-documents-plan.md](leanboard-standard-documents-plan.md),
[leanboard-phase5-plan.md](leanboard-phase5-plan.md)):

- **Library types**: standard (controlled), record, working, revision,
  template. Templates are visible to document controllers only.
- **The site dictionary**: one column model per site — internal name,
  label, group, per-library-type cells (hidden/available/default), and
  **roles** (status, owner, approvers, reviewers, documentId, docType,
  organisation, importance, effectiveDate, nextReviewDate,
  reviewCadence, linkedDocuments, tags, regulatorApproved,
  ackRequired…). Every behaviour keys off roles, never hardcoded
  column names.
- **Lifecycle**: draft → in review → in approval → in owner approval →
  approved → superseded/obsolete, driven by a status **term set**
  mapped to stages. Review is mandatory only when reviewers are named;
  a two-step approval only when approvers outside the owner exist.
  Commands run a strict write bracket (§5) and write recognisable
  check-in comments — the **audit view** derives who/step/comment from
  version history alone (no separate event store).
- **The date model**: effective date stamps itself at Approve and Mark
  reviewed; cadence follows the Importance term (a mapping); review
  date is always effective + cadence. None are typed by hand.
- **Content approval (moderation)**: libraries run SharePoint content
  approval; readers see only published versions. Every reader-facing
  act (approve, retire, quick property edit, mark reviewed) publishes
  as part of the act; mid-circulation drafts stay walled.
- **"Show only approved"** (2026-12-17 round) means "has an approved
  version in force" (`docs/inForce.ts`). SharePoint answers each person
  with the newest version they may see, so anyone with draft rights is
  sent the DRAFT of a revision and its working status; the register and
  the documents card therefore ask for the approved and the working
  statuses and keep a working row only where its version is 1.0 or
  above — the revision of an approved document — marking it "revision
  of v2.0". The viewer tells a person shown such a draft which version
  is in force and, for owners and controllers, opens it
  (`historyUrl`). Readers are unaffected: they are sent the published
  copy.
- **Links**: JSON in the document's own `DMSLinkedDocuments` column,
  uid-anchored, rels parent/peer/child/regulatorCopy. Declaring writes
  only the declaring document; "what links here" is derived (session
  index under 2,000 docs, per-document search above). The regulator
  gate is evidence-based: a flagged document warns at Approve until
  its stamped copy is linked.
- **Tags**: a closed term set; anyone proposes (guarded against
  phone-hostile characters, §7), controllers mint or decline
  (`ben_ltktagproposal` ledger). Since feedback round 1 (2026-10-06):
  Settings → Documents → Tags lists the tags in use with rename in
  place and ＋ Add tag; a controller's tag editor on a document mints
  on the spot (`mintTag`, the one road approval rides too); the editor
  is a MULTI-value one — chips plus an adder, every term written
  (`PrefillValue.terms` / `AddFieldValue.terms`, `taxonomyTermsOf`);
  the single select it had replaced every tag and prefilled only the
  first, which read as "couldn't add a tag".
- **Access model** (5G): four groups — document controllers (Entra),
  owners & approvers pool (Entra), a SharePoint **site group** for
  temporary edit grants (instant; the Entra editors group is retired),
  wall-TV/kiosk accounts. Requests → grant → revision-end release.
  **Reviewer seats** (2026-11-26): a reviewer may be anyone, but only
  the owners & approvers pool and the controllers can open a draft —
  so at Submit for review a reviewer from outside is seated in the same
  editors site group for the cycle, recorded in the same ledger as an
  entry of `kind: "reviewer"` (`docs/reviewerSeats.ts`,
  `reviewerSeatsModel.ts`), and released at the final Approve or a
  Cancel revision. A submitter who cannot seat (a member of the group,
  not an owner of it) leaves the seat as a request the document's owner
  answers in Document tasks. Nothing is written to the Revision editors
  column for a seat.
  In-app gates hide affordances; SharePoint stays the hard gate.
  Reviewers may be anyone (C2, 2026-10-06: `reviewerPeopleSource`,
  the pool first, the directory behind); owners and approvers stay
  pool-bound. Readers need **View Versions** in their permission level
  for the version history pane, which otherwise says so in one line.
- **Health**: Document Control Health scans the corpus (capped,
  stated) for control gaps — unmapped roles are reported as skipped,
  never silently passed. Roles are resolved per LIBRARY (a review
  column under another internal name is found). Since 2026-10-06 the
  scan keeps each document's named people (names + the `#email`
  twins), and two directory-backed findings are APPENDED after the
  pure report paints — a named owner / approver outside the owners &
  approvers group, and a named person the directory no longer has —
  with "Not checked" lines when a lookup fails. A "no value in this
  column" finding (document ID, document type) that is true of EVERY
  document scanned is one "Not checked" line, not a finding
  (`addUnlessUnused`, 2026-12-17 round); the CSV carries each file's
  kind (`fileKindOf`). **Who is who in Documents** is SharePoint
  standing, never the app's role; two things sit on top of it, both
  display only: a controller is always an owner/approver
  (`docs/groupRule.ts` — the Users register locks the box, the Members
  dialog and `removeFromGroup` refuse the removal), and "View as user"
  (`asUser` in `docs/docsScreen.ts`) shows a reader's standing and a
  reader's rights on each library (`docs/readerPerms.ts`) while
  SharePoint goes on answering with the person's own. Document controllers
  get **Replace a person…** (`docs/roleReassign.ts`): one person out,
  one in from the pool, roles ticked, a preview count, then per
  document check-out → claims write → minor check-in, published on a
  moderated library when the document is approved; refusals listed.
- **Issues**: the ⚐ Report button files bugs/ideas with pasted
  screenshots (Dataverse file columns); superadmins triage, merge,
  and message reporters via Teams ([leanboard-issues-plan.md](leanboard-issues-plan.md)).
  Tick reports → **Export to PDF**: one document, a section per issue
  (`issues/pdf.ts` writer, `issues/exportPdf.ts`). Round 1 of the
  pilot's feedback (50 reports, 2026-10-05) was triaged from that
  export: [user-feedback-plan-2026-10.md](user-feedback-plan-2026-10.md)
  (the plan and status per item) and
  [user-feedback-test-script-2026-10.md](user-feedback-test-script-2026-10.md)
  (the walkthrough and its outcome table).
- **The register after feedback round 1** (v0.65.0, 2026-10-07). It
  OPENS with a visible "Approval status: Approved" filter
  (`seedApprovedFilter` after the status vocabulary is read; a view's
  `nonCurrent` now means "no status filter"; the kebab's hidden "Show
  only Approved" is gone). Filters take several terms per column,
  OR'd (`filterFromPicks` / `toggleFilter`; views carry every pick);
  tags and any set past 14 terms are SEARCHED in the popover; People
  filters are a directory search (the pool first) answered by CAML
  `Contains` on the person column; "Has" filters (linked documents,
  tags) by `IsNotNull`; the CSV export follows every filter (it never
  had). Every column header sorts — name and Modified on the server,
  the rest within the loaded rows with a status note. A saved view's
  name is the register TITLE (scope in the crumb; Update and Close in
  the Views menu); the chooser's dragged column order is honoured
  (`keepOrder` — the dictionary orders only the defaults). "Match
  contents & every field" is a toggle beside the search box and the
  scope dropdown is gone (the left pane picks libraries); the panel
  hides to a rail (`navHidden` pref); ☆ on every row; scroll restored
  after the preview closes; the preview's ⋯ downloads the PDF under
  the document's name; "Details ›" in the viewer head; type and
  status read inside their pane sections; a date-only column prefills
  as the SITE's day, not the UTC day. Default filters pick the site
  from the organisation's defined sites.
- **The phone register** (Tranche D, 2026-10-07; reports 43 and 20).
  Not a second screen: the same `mountDocs` with a `phone` flag that
  `relayout` sets from the register's OWN width (under
  `PHONE_MAX_WIDTH` = 600px of the wrap — the hub can split the
  screen, so the window is the wrong measure) and that CSS on
  `.app-docs-phone` turns into the limited layout. The folders pane,
  Document tasks, Add, Filters, tiles, the kebab and the row actions
  hide; four native selects (`paintPhoneFilters`), folded into one line
  under the search box (`phoneFold.ts`): Library first —
  "All libraries" or one of them through the Libraries card's own
  `switchTo` (a remount), the desktop's ticked subset named until a
  pick replaces it (`phoneLibraryState`); then organisation, document
  type, status — from `filterColumns()`, the ONE list the Filters
  popover also reads — one pick per column through the same
  `applyFilter`, so chips, the query, exports and saved views
  read a phone pick exactly as a desktop one; the list is the `phone`
  width bucket of `buildRegisterColumns` — one stacked cell
  (`makePhoneCell`: Document cell, then status chip · library · date).
  The pure rules (`phoneOptions` indents a walk by depth, parents
  first; `phoneSelectState` names several picks or a deeper pick as a
  synthetic option rather than claiming "Any") live in
  `src/docs/phoneRegister.ts`. One ResizeObserver watches BOTH the
  wrap and the list pane: hiding the folders pane changes the pane's
  width, and a pane already hidden by the B5 pref would never re-fire
  on its own. `app/docs-phone.html` renders the real cells at 375px.
- **Documents opens with one list** (2026-12-29). The opening load waits
  for the filters that arrive by themselves (the person's site, up to
  `OPENING_WAIT_MS`; `openingFilters`), so the list is not read whole and
  then again filtered; nothing calls for rows before it (`opened`). A
  reset while a load runs replaces it. Document tasks paints the answer
  the count already fetched (`tasksHeld`) and reads behind it, repainting
  only what differs. A list handed new rows keeps its scroll place and
  only an emptied one goes to the top. A document's own link asks for
  the columns its view shows (`rowFieldsToOpen`), never every column.

- **The term manager** (2026-10-12, [term-store-proposal-2026-10.md](term-store-proposal-2026-10.md)):
  a sheet per term set (`docs/termManager.ts`) over the v2.1 term-store
  endpoints — tree, labels per working language (default + synonyms,
  translations), descriptions, a search-based usage count, create,
  rename on the GUID, delete only when unused, and each term's colour
  and glyph (the palette entries, saved with Settings); the
  Organisation set's structure is locked to the sync. **The sync is
  exact where it can be** (2026-10-12): the Organisation editor
  journals renames into the documents configuration
  (`docs/orgJournal.ts`), every sync binds app paths to term ids
  (`termBindings`), and `orgSyncPlan` reads both before it infers from
  labels. Next: the process model and its synced set (proposal §6).
- **The process model** (2026-10-12, proposal §6; site trees
  2026-10-29, features-plan-2026-10-29 §1): `ben_ltkprocessnode` — one
  row per node. A SITE owns its tree: the root carries the site's name
  (`ben_site`), then area · process · sub-process; the CENTRAL
  hierarchy is the type trees (`ben_site` = ""), the key sites compare
  on — each site node soft-links to one central node
  (`ben_centralnodeid`, inherited down the tree; `centralOf` is the
  one rule). Local names and the site's type on its settings row are
  retired (the migration reads them; `processes/migrate.ts` clones a
  type for a site and re-points its rituals, initiatives and value
  drivers). Settings → Processes edits a site's tree (site admins their
  own, super admins every tree, the central tree and the links; writes
  at once, archive never delete); boards, initiatives and value drivers
  carry an optional `ben_processnodeid` (a site node). The model
  lives in `shared/schema/process.ts` and the ONE picker in
  `shared/ui/processPicker.ts`, so the MeetingWizard (a ritual's
  process, on the blob and mirrored to the column) and LeanHub (a
  Cadence "Process" filter, subtree semantics) read them; the header
  form, the Improvement filters and chips, the driver editor and the
  by-process dimming of the driver tree are the app-side consumers.
  The **Process area term set** (`docs/processSync.ts`) mirrors the
  SITE trees only — site › area › process › sub-process: the binding
  is the node's own `termId`, the synonyms once pushed for local names
  come off, nothing is deleted; a "Process area" column role
  tags documents and the register's taxonomy filter includes a pick's
  subtree. Solution-carrying.
- **Moving documents to a new template** (Ben, 2026-12-30;
  [template-change-contract.md](template-change-contract.md)). A
  controller picks approved Word documents (the register's filters) and a
  template; a converter LeanBoard never runs makes the new files; the
  document's OWNER accepts each, which publishes it. Two tables:
  `ben_ltktemplatetask` (key `ben_taskno`, "MOD-000012", also the folder's
  name) and `ben_ltktemplatedoc` (one a document, key task/docKey, found by
  the file's id). The files wait in a library of type "holding", never in
  the register: everyone reads, controllers edit. NOTHING RUNS IN THE
  BACKGROUND: opening a task reads its folder, and a task stays open until a
  controller ends it (`endTask`: the folder to the recycle bin, what is
  not published left on its old template). States and what may follow
  what: `docs/templateTaskModel.ts` (`canMove`; every move goes through
  `moveTemplateDoc`, which asks the row as it stands). The work:
  `docs/templateRun.ts`. LeanBoard compares the wording ITSELF
  (`docs/wordingCheck.ts` over `docxText.ts`): when a file comes back, when
  a controller has fixed it in Word, and before publishing, where the live
  document must still say what was copied and the new file what was
  checked. Publishing writes the new content over the SAME record: every
  column is held (`docs/columnSnapshot.ts`), put back in the same
  check-out, one new version, the dates unmoved; a refusal before the
  check-in gives the check-out back and the document is as it was. Screens:
  `templateScreen.ts` (new task, task), `templateReview.ts` (side by side,
  for the controller and the owner), `templateTaskList.ts`. Which template
  a document is on: the roles `template`, `templateVersion` and
  `templateId` (the template file's own id, so a renamed one is the same),
  written here and by Add document (`templateStamp.ts`); the register's
  Template filter reads them. Start revision warns when a document is in
  a task, and takes it out. Solution-carrying.
- **Document ingestion** (2026-10-08, [document-ingestion-proposal-2026-10.md](document-ingestion-proposal-2026-10.md)).
  A site's bulk-drop library (type "ingestion", never in the register)
  holds one folder per task (`ben_ltkingestiontask`: destination,
  an optional SITE that narrows the organisation and process editors
  to that site's branches and makes the run refuse a file outside them
  (2026-10-29),
  assignees, defaults, run log). Users drop files in SharePoint and set
  details in the task sheet (`docs/ingestionScreen.ts`) or SharePoint's
  grid view; a controller runs the task — per file COPY (a move carries
  the version history AND the moderation state, so a moved file was
  reader-visible on arrival; the probe settled it), the approve bracket,
  recycle the source. Refusals stay with their reason; the task closes
  when its folder is empty. A RUN is kept honest by
  `docs/ingestionRun.ts` (2026-11-22,
  [ingestion-run-hardening-plan-2026-11-22.md](ingestion-run-hardening-plan-2026-11-22.md)):
  it claims the task with a "started" mark in the log and stands down
  if another claim landed after its own; every outcome is saved as it
  happens through one saver (status and log only, one save at a time,
  the log trimmed to its column) that also beats every 30 s, so the
  row's own `modifiedon` is the run's heartbeat — a task reading
  Running with no write for 3 minutes was interrupted; a second
  controller's sheet is read-only during a live run; a step that throws
  refuses its own file and the run always ends Open; the confirmation
  names files that already have a copy in the destination. The list
  feed keeps a term column's ids under `<col>#termid` beside its labels
  (`rows.ts` `termIdsOf`), and the ingestion grid reads each term's
  current name by id — SharePoint's stored label lags a rename
  (2026-11-22). Since the 2026-10-18 round: a **status
  column in the grid** decides the landing (approved / superseded /
  obsolete land as published majors with that status, anything else as
  a draft minor; a blank is Approved, and a status that is not on the
  list makes the file not ready, `landingStatus`, 2027-01-02), an edited task re-reads its row before writing (no
  stale copy over a newer one), the Management of change column can be
  required, and a **"Flag for review" column** after the name column
  raises a document flag on the file that follows it into the
  destination (`repointFlags` on landing; `fetchFileItemId` selects the
  GUID too).
- **What the Documents area shows to whom** (2026-11-23,
  [issues-plan-2026-11-23.md](issues-plan-2026-11-23.md)) — two
  app-level scopings, neither a permission. **UAT-only libraries**
  (`docs/uatLibraries.ts`): a tick in the library's config JSON; the one
  library read (`docsStore.docsConfig`) drops such a library for anyone
  not in UAT mode (super admin, or assigned to a running UAT run —
  `viewerInUatMode`, once a session, failing closed) and records the
  hidden list ids, which link painters ask (`visibleLinks`,
  `withHiddenLinks` so a save never strips them). Settings reads the
  rows itself, unfiltered. **A controller's own site**
  (`docs/siteScope.ts`): a controller who is not a super admin and has
  a site on their person row sees that site's flags, access requests,
  ingestion tasks and health report; a document is placed by its
  Organisation unit's term ids against the site's branch of the
  Organisation set, and one the walk cannot place is never hidden.
- **One document search** (`docs/docSearch.ts`, 2026-11-23): the
  standing type-ahead over the exposed libraries, used by the links
  editor and Supersede; its merge and wording are pure
  (`docSearchModel.ts`). **One landed check** (`docs/landedCheck.ts`)
  for Replace content and Add by upload. **One image rule**
  (`src/imagePick.ts`, outside `docs/` so the issue report can use it).
- **Term-set cutover and the one-way rule** (v0.72.0–v0.73.2, proposal
  §7–§8): full alignment tools (reconcile orphans with Leave / Retire /
  "This is…", carry documents, one-click align, rebuild —
  `docs/termAlignModel.ts` pure, `docs/termAlign.ts`), write-through of
  Organisation and Process edits to the term sets with an owed-writes
  queue (`docs/termWrite.ts`, `AppDocsConfig.termWritesOwed`), term
  retirement (`isDeprecated`, `retiredTerms`), a company-level
  Organisation set (`orgSetCompanyLevel`, `orgTreePathsWithCompany`),
  and the hardening production's first sync taught: a walk budget with
  chunked reads and retry, a partial walk never planned from or
  cached, a shape guard either way round, stray-term removal, the
  config row merged on save (`saveAppDocsConfigKeepingSync` /
  `patchAppDocsConfig`), and labels compared through `labelKey`
  (fullwidth ＆, dashes, NBSP and spaces normalised) and written
  through `storeLabel`.
- **The 2026-10-18 issue round in the DMS** (v0.74.0;
  [issues-plan-2026-10-19.md](issues-plan-2026-10-19.md)):
  - *Viewer and permissions*: `BasePermissions.open` / `viewVersions`
    read per library (`permsByLib`); a Restricted View reader gets
    SharePoint's own viewer (`viewerPageUrl`), no download, and the
    current version line in place of a refused history; Download
    sits in the viewer header beside Open in new tab (the frame's own
    save icon cannot name a blob — v0.75.1); Print was tried and
    withdrawn (the player's CSP refuses the rendition fetch).
  - *Register*: a Version column (`VERSION_FIELD`, minors muted), the
    Document column draggable with Library beside it (`NAME_SLOT`), a
    Flags column (`FLAGS_FIELD`), every chosen column kept at any
    width with sideways scroll and classic scrollbars, "Show only
    approved" back in the kebab (`onlyApproved`), "Back to libraries"
    from Favourites, filters that reach every term level
    (`termFiltersFor` skips a library that cannot match), Organisation
    pills and the Folders pane in the sync's order (`orgTermCompare`),
    the links column as "n links", "Show these in the register" from
    a document's links (`scopeToLinks`), view rename / active ✓ /
    "edited", **site views** (`sharedViewsJson`, controllers save for
    the site), a drag-resizable Documents panel (`navWidth`), and the
    Documents view link given the same 20 s grace window as the
    Priorities one.
  - *Lifecycle*: Submit for review sends the reviewers' card at once
    (`attachNotifyPanel autoSend`), **Review complete** for a named
    reviewer (a minor version "Review complete by X"; `reviewsOutstanding`
    pure), Submit for approval warns-and-confirms while reviewers are
    outstanding, "Check in & submit for review" as one flow, and a
    named owner OUTSIDE the owners & approvers group cannot approve
    (`LifecycleGates.ownerOutsidePool`, the decision card says why).
    Cancel revision runs the check-out bracket — check out, restore,
    check in as a MAJOR, publish on a moderated library — because
    SharePoint restores a version only on a checked-out file (v0.75.1).
    WHICH version is `docs/cancelRevisionModel.ts` (2026-12-31): the
    newest one readers were given, by its approval state (without
    content approval, by its own status), never the highest X.0. Where
    the present version is that one, only the check-out goes; where none
    can be shown to have been, nothing is changed. The dialog names it
    before the person confirms.
  - *Management of change*: a column role (`managementOfChange`) over a
    note column holding JSON records (number, link, what changed —
    `MocRecord`, `docs/mocEditor.ts`), chips in the register and the
    overlay that open the link.
  - *Tag proposals carry their document* (`ben_docsite` / `ben_doclistid`
    / `ben_docuid` / `ben_docname`, solution-carrying): "Suggest a tag…"
    beside the Tags property; the controllers' queue from the register
    kebab (`docs/tagQueue.ts`); approval mints the term and writes the
    tag on the document ONLY WHILE IT IS IN REVISION — on an approved
    document the proposal waits (status `minted`, "To tag at next
    revision", Tag now / Done), because a metadata write would drop
    the document out of the approved state (`docInRevision`).
  - *Document flags* (`ben_ltkdocflag`, solution-carrying, with a file
    column for the screenshot): any reader flags a document for review
    with a level from an app-managed list (`AppDocsConfig.reviewLevels`,
    Settings → Documents → Review levels), a comment and a screenshot,
    no check-out needed; the owners get a Teams card (read fresh from
    SharePoint when the register row lacks the owner's email, else the
    controllers); open flags show as the overlay chip, the Flags column,
    a "Show flagged documents" scope, a Document tasks group
    (controllers all, owners theirs — `flagsForTasks`), a health finding;
    controllers triage from the kebab and super admins from Settings
    (`docs/flagQueue.ts`, close with a note); Mark reviewed offers to
    close the open flags. Pure side `docs/docFlagsModel.ts`, store
    `docs/docFlags.ts`.
  - *Health*: leavers and outsiders per row with "Add X to the group"
    and "Replace X…", a "Teams digest to controllers", `PEOPLE_CAP` 600,
    a CSV People column; and since v0.75.1 a review date the feed
    renders without its ISO twin is read in the SITE's day/month order
    (`parseSiteDate`, also under the register's Review due), with a
    "Review source" CSV column saying which road each date came from
    (production's feed carries no twin — cause unknown).
  - *Timing readout* (super admins): the register's status line names
    every load's trigger and time (`docs/timing.ts`), which found the
    production open stall (a stray page before the first load, the
    status vocabulary wait — v0.72.0).
- **Issue reporting since the round** (v0.74.0): a message from the
  triage desk reaches the reporter, the reporters of the reports merged
  into it and its followers, ONE Teams card per person quoting their own
  report (`issues/audience.ts`); Decline does the same; a merge copies
  the child's followers and re-points reports already merged into the
  child. Settings → Issues filters by UAT run (§6).
- **A person's Documents columns** (2026-11-27, R6, reports 4 and
  26): `DocUiPrefs.columns` is the person's own set, saved with their
  other Documents preferences; `columnsToShow(view, mine, default)`
  (`docs/views.ts`) is the rule — a view that names columns shows its
  own while it is open, else the person's. A remount carries the
  screen: `carryView` stashes the view, the ticked libraries and the
  sort (the sort is not part of a view). Library is a chooser slot
  (`LIBRARY_SLOT`, `docs/rows.ts`), auto-placed beside Document only
  with the default columns.
- **An action's column and its PDCA state are one thing** (2026-11-27,
  R5, report 21). `shared/schema/actions.ts` `alignPdca(a, from)` is
  the ONE rule: To do = status open = Plan or On hold; Doing =
  in-progress = Do, Check or Act; Endorse / Done = Closed. It runs at
  every write ("pdca" after the dialog or a drop in a PDCA column,
  "status" after a drop in To do or Doing) and once at every read
  ("stored", in `sanitizeAction`): a row from before the rule at
  open + Do reads Plan (Do was the default), at open + Check or Act
  moves to Doing with its mark. `reopenAction` is the one way back
  from Closed. The kanban's "By PDCA state" grouping
  (`controls/ActionBoard/editor.ts` `PDCA_COLUMNS`) is a view of the
  same state.
- **A priority's measures** (R5, report 20). ONE ordered list —
  `Priority.measures`, own metrics by key and references
  `{ initiativeId, metricKey }` — stored in the objectives column
  behind a `{ list: 1 }` entry; `measures === undefined` means the
  priority has not been converted and still reads by the three-source
  rule (`objectiveValues` handles both). `priorities/measures.ts` is
  the rules, `measuresTab.ts` the Objectives tab of a listed priority
  (the own-metric editor of 2026-11-18 mounted beneath it),
  `convertMeasuresRun.ts` the one-off "Convert measures" of Settings →
  Priorities. Limits: four measures on a priority (`MEASURE_CAP`),
  eight metrics on an initiative (`INITIATIVE_METRIC_CAP`).
- **A department's part of a shared priority** (R5, report 22):
  `priorities/orgPart.ts` — on a page that is not the owner's, an
  initiative is listed when it is filed under the org in view or
  within it, or names it in "Also shown in"; the popup and the
  executive summary share one session switch (`partView`). The tile is
  not scoped.
- **The trend chart's minimum span stays** (`TREND_FLOOR`,
  `shared/schema/buckets.ts`, Ben 2026-10-28; confirmed 2026-11-27
  against report 24): it is what draws empty periods before a metric's
  first reading, on the Metrics card and on meeting-board KPI cards.
- **Controller tools** (2026-11-27, R4 of the 2026-11-25 round).
  **Bulk change** — `docs/bulkChangeModel.ts` is the rules (four
  operations on a several-valued property, the skips, the Importance
  date rule, the comment, the report) and `docs/bulkChange.ts` the
  dialog and the writes; the set is whatever the register's filters
  match (`docsScreen.ts` `gatherFiltered`, the export's own question);
  each document rides Edit properties' road and `bracket.ts`; nothing
  is stored about a run. **Rename** is a move onto the new name in the
  same folder followed by a bracket that records the version;
  **the effective-date correction** writes the date and the review
  date the way Approve stamps them (`docs/controllerCmds.ts`, rules in
  `controllerCmdsModel.ts`). **Approving on behalf**
  (`docs/onBehalfModel.ts`): a controller not named at an approval
  step says for whom; evidence is an attachment of parent kind
  `docapproval` whose parent id is `<file id>/<version>`, read for a
  whole history in one query (`store/attachments.ts`
  `listAttachmentsUnder`) and shown on its version by `viewer.ts`.
  **Document tasks** is one large panel; a task row's buttons open the
  command's own dialog (`runLifecycle(row, cmd, fromTasks)`), which
  then says the document has not been opened; a command that lands
  while the panel is open re-reads its list (`tasksPanelReload`). In a
  bulk change, since 2027-01-01, a property some library does not require
  may be CLEARED, an
  operation of its own ("Clear"): an empty value box reads "Choose…" and
  is no answer.
- **Issue statuses and the answers CSV** (2026-11-26, R3 of the
  2026-11-25 round): `issues/status.ts` is the ONE list of statuses,
  their words, which are open, the desk's filters and the CSV's words
  — the desk, the reporter's list and the PDF all read it. `ben_status`
  is plain text: `partial` (Partially resolved, still open), `deferred`
  and `notsoftware` were added with no schema change, and `done` reads
  "Resolved". Declined, Deferred and Not a software issue are ANSWERS:
  set by hand they go through one message dialog (`ANSWER_STATUSES`),
  never silently. **Export to CSV / Import answers…** are the bulk
  road, in the layout of `issue-review-prompt.md` §4.5 keyed by the
  row id: `issues/answersCsv.ts` (pure) reads a file a spreadsheet has
  been at (Windows-1252 or UTF-8, commas or semicolons, day-first
  dates), judges each row against what is stored and lists the steps
  it still owes; `issues/answersApply.ts` (pure but for the `ApplyIo`
  it is handed) runs a row's steps in order through the desk's own
  actions and groups the answers into one Teams card per person;
  `issues/importAnswers.ts` is the preview dialog. A step already done
  is skipped — that is the whole of "the same file twice changes
  nothing", and of applying a half-failed row again. The merge is one
  function (`adminTab.ts` `mergeInto`) for the dialog and the import;
  the import merges into a parent of any status.

### 4.x Field interfaces (2026-11-29, [field-interface-plan-2026-11-29.md](field-interface-plan-2026-11-29.md), unreleased)

A page for frontline people, opened by a link or a QR code: up to
three steps of tiles, then a list of approved documents. Everything is
under `app/src/docs/fieldUi/`.

- **The definition is self-contained and saved per interface** in the
  table `ben_ltkdocinterface` (SCHEMA-CARRYING; key `ben_interfaceid`,
  `ben_site` blank = whole company, `ben_definitionjson`, `ben_order`).
  It carries the libraries and the columns they carry, the pre-filters,
  every tile's term id, name and the names and ids beneath it, and the
  status values that mean "approved". So the page reads ONE small row,
  no term store and no Documents configuration before the list.
- **Route and launch**: launch parameter `ltkfind`
  ("<id>~<pick>~<pick>~<pick>") → `#/find/<id>/<pick>/…` (`links.ts`,
  `main.ts`: the top bar is hidden for it, as for the document kiosk).
  Picks are tile term ids, or `all`, `other`, `fav`.
- **Modules**: `model.ts` (pure: the definition, places, the query a
  place asks of one library through `viewFeed.ts`, the exact pass by
  term id, "Other", the Check report); `store.ts` (the table);
  `cache.ts` (the definition and the last lists, on the device);
  `page.ts` (the page — it takes a `FieldSource`, so the harness and
  the builder's preview run the same page); `source.ts` (the live
  source: the register's feed and the app's viewer); `actions.ts` (a
  document's menu: favourites, the document flag, links); `route.ts`.
- **The builder** — Settings → **Document interfaces**, for site
  admins and super admins only (not document controllers):
  `builderModel.ts` (pure: every edit is a function from draft to
  draft; the template; what Check's findings do to a draft; the one
  date kept of a Check), `builderData.ts` (the Documents configuration
  as the builder needs it, a term set's walk, the ONE read of an
  interface's approved documents that Check, the template and "Tick
  only values with documents" share, capped at 5,000), `builderUi.ts`
  (the list and the form beside the real page, over a `BuilderHost`),
  `builderTab.ts` (the live host), `linkDialog.ts` (link, QR code and
  the picture of it). An interface keeps its id for life; its order in
  the list is `ben_order`, written by itself.
- **Who may change one** is `mayEditInterface` (`model.ts`): a super
  admin any, a site admin their own site's. APP-LEVEL: the rows stay
  readable and writable through Dataverse by anyone with the table
  role. What a person can READ through an interface is SharePoint's.
- Harness: `harness/fieldui.html` (the page), `harness/fieldbuilder.html`
  (the builder), both on `harness/fieldFake.ts`.
- **What a QR code carries**: the Power Apps MOBILE deep link
  (`links.ts` `mobileLink` → `fieldInterfaceCode`, `docLinkUrlMobile`:
  `ms-apps:///providers/Microsoft.PowerApps/apps/<app>?tenantId=…&
  environmentId=…&restartApp=true&<parameter>`), so a phone's own
  camera opens the Power Apps app and not the browser. The environment
  id is required by Microsoft since December 2025; `restartApp` is
  documented for canvas apps and unproven here. "Copy link" stays the
  web link.
- **Opening a document** (2026-12-02, issue review 2026-11-30): the
  field page opens a document with the row it has, as the Documents
  tab does — the library's drive, then the viewer, which reads the
  properties pane itself. It never re-reads the row first. A row is
  read only where there is none to hand (a scanned code: the file's
  own fields; a message's link in Documents: a register row's columns,
  `docs/openWords.ts` `rowFieldsToOpen`).
- **The scanner** (stage 7): "Scan" on the field page reads a QR code
  with the device's camera (`fieldUi/scan.ts`) and follows it only if
  it is a field-interface or document link for THIS app in THIS
  environment (`links.ts` `readScannedLink`); another LeanBoard link
  needs a press, anything else is shown as text. Where the browser has
  no QR reader (iPhones, Windows) it loads **the app's one piece of
  third-party code**: `app/src/vendor/qr/` — `qr` 0.7.2 by Paul Miller,
  MIT, two files copied as published and checked against npm's
  checksum, never fetched at build or run time (its README says how to
  update it; `public/third-party-licenses.txt` ships the licence). No
  picture leaves the device or is stored.
- **The way in from Documents, and upkeep** (stage 6): "Field
  interfaces…" in the register's ⋮ menu (`fieldUi/entry.ts`, read on
  demand). A term RENAMED IN THE TERM MANAGER re-saves the interfaces
  that use its set (`fieldUi/level.ts` → `levelled`), keeping who
  saved each and when; the Organisation and Process sets are not
  renamed there, so a rename by their syncs, like one made in
  SharePoint, is found by Check.
- **Shared Documents views by site** (stage 5, same plan): the one
  list on the configuration row (`sharedViewsJson`) now carries a site
  on each view (`views.ts` `SharedView`, key `st`; none = a company
  view). `docs/sharedViews.ts` is who sees and who manages which —
  APP-LEVEL, like every ownership rule here; `sharedViewsStore.ts`
  makes each change on the row as it stands; `sharedViewsSection.ts`
  is the "Saved views" list in the same Settings tab. No schema.

## 5. SharePoint interfacing (the connector roads)

Cookbook of record: [sharepoint-writes.md](sharepoint-writes.md).

Everything SharePoint rides the **SharePoint connector's `HttpRequest`
passthrough** (`src/docs/sp.ts → spRequest`) — REST calls executed as
the signed-in user through the connector, so consent, DLP and
conditional access all apply. The important roads:

- **Reads**: `RenderListDataAsStream` (RLDAS) is the register's feed —
  display-ready values, server-side CAML for search/filters/sort,
  cursor paging. REST item reads (`fetchListItem`) give full field
  values (RLDAS clips multiline columns — never mutate from a feed
  value). SharePoint **search** (`postquery`) covers
  inside-the-document matching and the over-cap links road. Term
  store v2.1 endpoints walk/create/rename terms (walks are
  localStorage-cached for screens; syncs always walk live).
- **Writes**: `ValidateUpdateListItem` (VULI) for text/choice/person
  (claims)/moderation/dates-in-site-locale; the connector's typed item
  PATCH for taxonomy and ISO dates; file operations (add, check-out,
  check-in, recycle) via REST. Every lifecycle write runs the
  **bracket**: check-out → writes → check-in (with a meaningful
  comment) → moderation publish when reader-facing → grant release.
  **A refusal inside the bracket** (2026-11-26, `docs/bracket.ts`,
  `docs/refusal.ts`): a check-out the step TOOK is discarded, so the
  step is all or nothing and no document is left locked by someone who
  did not ask for it; one the person already held is left alone. Word's
  file lock ("locked for exclusive use by …") is worded as what it is.
  Add document is outside the rule — a discard there deletes the file.
  **Hand-overs** (`handsOver`, `docs/notifyModel.ts`): Submit for
  review, Review complete, Submit for approval, an approver's Approve
  and Request revision send their Teams card as the step lands; the
  final Approve's note and the retire notices are offered, not sent.
  **A term is its id**: a saved term is read by the id the item carries
  (`<col>#termid`), by name only when one term in the set has it
  (`savedTerms`, `docs/ingestionModel.ts`); the register's term filter
  asks SharePoint by name and keeps the rows whose term id it picked
  (`matchesTermFilters`, `docs/filterModel.ts`).
  A refused step aborts before the check-in; nothing half-lands.
- **A step asks what the document is now** (2026-12-31, `docs/liveCheck.ts`,
  rules in `liveCheckModel.ts`): the screen hands each step what it was
  offered on (`askedOf` in `docsScreen.ts`: stage, version, check-out), and
  just before the check-out the step reads the document from the list feed.
  Another stage (compared by term id) or version stops it with nothing
  changed. Not a change: the person's own check-out, versions they made
  themself, and the versions an edit-access grant or another reviewer's
  "Review complete" writes (read from the history, only when the number
  moved). Whether a save publishes is decided on that read. Bulk change
  and Replace a person ask it for each document.
- **What readers have is never guessed** (2026-12-31): `contentApproval`
  (`versionStamp.ts`) is the one answer to "does this library hold versions
  back", null when SharePoint would not say; `publishForReaders`
  (`publishStep.ts`) is the publish every step ends on, and says "could not
  tell" with "Publish again". A document past its published version ONLY by
  records of who may edit it is not unpublished and not in revision
  (`onlyAccessSince`, read from its history; Ben, 2027-01-01). A run over many documents stops before its
  first.
- **No answer in time is not a refusal** (2026-12-31, `docs/late.ts`): the
  document is read back. `checkInStamped` says landed, `notLanded` or
  `unsure`; `takeCheckOut` (`bracket.ts`) goes on with a check-out that
  landed, and gives back, or tells of, one that lands later. After
  `unsure` nothing is undone and the dialog can only be closed.
- **A save writes what the person changed** (2026-12-31): Edit properties
  compares each field with what the form opened on (`touchedField`,
  `clearFields.ts`). People are written by address, so a list naming
  somebody without one (`<col>#nomail` on a row, `unmailed.ts`) is left
  alone, or refused by name when it has to change.
- **The version inside the document** (2026-12-30): a Word quick part cannot
  show SharePoint's own version number, so every check-in the app makes
  is `checkInStamped` (`docs/versionStamp.ts`; rules in
  `versionStampModel.ts`). Under the check-out it reads the file's
  number and name, writes the column whose role is `dmsVersion`
  ("3.1 (words a person typed)", 255 characters) and `Title` (the file's
  name without its extension), then checks in. The number is worked out
  from what the file reads WHILE CHECKED OUT, which counts the check-out
  (`nextVersion`; the write probe's "The number under a check-out"). A
  step that publishes for readers says `publishes`: under content approval
  its check-in is then a major version, so there is one version with its
  comment, not a minor one and a second the publish makes. A
  refused stamp never stops the check-in: the person is told, and the
  health report lists the document (`stampDiffers`), as it does one
  checked in outside the app. An ingestion library's files are stamped
  where they land. Documents made before this get theirs at their next
  version. Known: Word for the web's edit view shows the old value until
  a save in desktop Word; its reading view and the PDF are right.
- **Text in an address** (2026-12-06, issue review 2026-12-06):
  `spAddr` (`shared/sp/address.ts`) is the ONE rule for a name, a path
  or a search word placed between the quotes of a SharePoint address —
  apostrophes doubled, then every character that means something in an
  address converted to its code. Before it, a `#` ended the address and
  a `?` started its query: a document named "… #2.docx" could not be
  checked out. Three things the rule does not cover, each measured
  through the connector the same day: **a comment travels in the body**
  of the request (`checkInFile`, `approveFile` — SharePoint refuses a
  `?` in an address however it is coded); **the older calls are not
  used** (`Files/add`, `copyto`, `folders/add` decode a name a second
  time, so "100%2B" arrived as "100+" — the app uses
  `…/AddUsingPath` and `CopyFileByPath` in the body, and a template
  copy is a new document of the copier's); and the connector's own
  file operations take a name as a parameter, not an address.
  `tools/address-gate.mjs` refuses text between quotes in an address
  any other way, the retired `spQuote`, the three older calls and a
  comment in an address. **The measure stays**: Settings → Documents →
  "Test write access" ends with the awkward-text rows
  (`docs/addressProbe.ts`), which send a name and a comment holding
  `# % & + ?`, an apostrophe and an accent down every road and read
  them back by a road that does not depend on the one under test.
- **A request is answered where it is met** (2026-12-06, issue review
  2026-12-06): an edit request or a reviewer waiting to be let in is
  answered from its row in Document tasks AND from a card in the
  document's popup, where the message's link lands. Who may answer and
  how a request reads is one pure rule (`docs/requestsModel.ts`); the
  answers are one set of functions in `docsScreen.ts`
  (`letReviewerIn`, `openApproveFor`, `openDeclineFor`); the cards are
  `docs/requestCards.ts`. The popup reads the request record when a
  document opens, for its owners and document admins only. A request
  leads: its card sits above the decision card and holds the one solid
  button until it is answered.
- **A refusal in words** (2026-12-06): `spErrorText` reads SharePoint's
  sentence out of a reply that has text after it, gives the title of a
  reply that is an HTML page, and drops the connector's request ids.
  `compactReply` shortens a reply BEFORE it is stored without cutting
  through its sentence (a page was cut at 1,500 characters and read as
  code). Two refusals carry the app's own words —
  `SP_NOT_FOUND_WORDS`, `SP_BAD_REQUEST_WORDS`; every other keeps
  SharePoint's. The whole reply stays in the console.
- **The priority popup is the one place** (2026-12-09, issue review
  2026-12-08): `openPriorityOverlay` (`priorities/lifecycle.ts`) holds
  Initiatives, Actions, Commentary, Objectives, Details, Cascade,
  Charter and History. Details is every field with ONE Save
  (`mountPriorityFields`, two columns), guarded on leaving. The short
  Add form (`shortPriorityDialog`) always asks the sub-pillar. There
  is no Edit form and no cascade dialog. The Objectives tab is charts,
  with "Edit objectives" in the tab strip opening the measures panel
  (`measuresTab.ts`).
- **An org's own versions, and a cascade taken back** (2026-12-09):
  what an org holds of a parent is read from the children
  (`ownVersions`, `holdsAsWritten`, `versionsHere` in
  `priorities/model.ts`), never from the assignment's
  `childPriorityId`. The Cascade tab is one list
  (`priorities/cascadeRows.ts`: child, peer, pulled; `takeBackOutcome`
  withdraw, release or copy). `applyTakeBack` copies (`copyForOrg`),
  moves initiatives and actions, releases the org's own versions, and
  only then cuts the link.
- **Metrics on a tile** (2026-12-09): a metric reaches a priority's
  tile from the priority's own measures (`priorities/measures.ts`); a
  star on an initiative's metric offers it (`tileOffer.ts`). Readings
  and measures re-read when the hub tab is fronted (`onTabFronted`,
  `READINGS_TOPIC`, `PRIORITIES_TOPIC`). A picklist metric's options
  are one editor (`improvement/optionsEditor.ts`); quarterly is a
  cadence (`shared/schema/buckets.ts`). Five master colours are
  protected (`shared/palette.ts`).
- **A Priorities card's rotation focus** (ids 2026-12-29): the meeting's
  settings hold its topics beside the slots (`config.topics`: id, name,
  the names it had before; written only once a topic was reworded or
  minted), and the card's `prTopicMap` holds topic to pillar ids with
  the topics' ids under `@ids`, which an older build skips.
  `focusForTopic` (`shared/schema/topicFocus.ts`) finds a topic by id,
  then by an earlier word, then by its word now.
- **The Gantt's groupings** (2026-12-09): `improvement/gantt.ts` is
  still the one Gantt. Board and initiative scopes take the kanban's
  groups; the org scope takes `priorityGroups` (a heading a priority,
  in the matrix's order) and `initiativeBars` (one bar an initiative,
  a segment a stage). The rules are `improvement/ganttPriorities.ts`;
  the card (`ganttCard.ts`, "Initiatives Gantt") reads `gxInitiatives`,
  `gxGroup` and `gxRows`. The actions card's tools row over a Gantt is
  MEASURED (`fitToolsRow`), not broken at a fixed width.
- **Telling people of a comment** (2026-12-09): the action dialog is
  shared and cannot send, so the host registers
  `setActionCommentTeller`. `commentAudience` (`shared/schema/actions.ts`)
  names the assignees and the raiser, never the writer.
  `actions/commentTell.ts` sends one Teams message after the save and
  marks each comment (`ActionComment.told`) through the one write
  path; `mergeComments` keeps the mark from either copy. Its rules
  load on first use: `main.ts` must not statically import anything
  that reaches `shared/schema/actions` (the shell's size ceiling).
- **A card's picture** (2026-12-14, issue review 2026-12-13):
  `shared/export/png.ts` `snapshot()` wraps the card's HTML in an SVG
  `<foreignObject>` and carries its CSS in a `<style>`. The CSS goes in
  as XML text, through `shared/export/styleText.ts`
  (`styleTextForXml`) and no other way. The same markup is the tile
  the board STORES; a closed meeting, a gate snapshot and the card
  chooser read it strictly (`sanitizeSvg`, `controls/BoardGrid/types.ts`),
  and a picture stored before the fix is repaired there on the way in
  (`repairPictureMarkup`). `SCREEN_ONLY` / `PICTURE_ONLY` mark what
  belongs to one and not the other. A PNG that cannot be drawn
  dispatches `ltk-picture-failed`; `main.ts` answers (an event, so the
  shell does not carry the module).
- **A year not yet begun** (2026-12-14): the year in view is compared
  with TODAY's (`yearBegun`). `plannedOut` priorities are left out of
  `visibleFor`, the one list the matrix, tallies, walk and poster
  read, and are drawn as a row of the decision zone. Lists of years
  come from `periodsOnOffer` (`YEARS_AHEAD`, `YEARS_BACK`).
- **A priority proposed for an initiative** (2026-12-14):
  `priorities/initiativeProposals.ts` decides (pure);
  `store/initiativeProposals.ts` plans before the initiative is saved,
  raises after, and withdraws what an edit leaves undriven. The record
  is the pull's own waiting assignment; the receiving side is the
  existing decision zone plus `priorities/orgPart.ts`, which already
  showed an org its part of a shared priority. `customiseInto` links
  the driving initiative to the org's version.
- **The first screen, then the warm-up** (2026-12-09): reads are
  counted in and out (`store/reads.ts`, `quietVerdict`); the Documents
  warm-up waits for the first screen and a quiet second and a half.
  Priorities, the hub and the boards start their reads together and show
  super admins the load readout (`loadTiming.ts` marks each read,
  `loadReadout.ts` is the one figure and its list). The hub's round is
  one `Promise.all` (`fetchHubData`): a read that needs another follows
  THAT read alone. The card catalogue's upkeep runs once, after the hub
  has painted; an action saved on the hub reads the person's actions
  again and nothing else.
- **Previews**: presigned, cookie-free drive URLs (an iframe to SP is
  a third-party-cookie context that renders a blocked sign-in frame).
- **Measured platform limits** the code respects: ≤12 lookup-type
  columns per query (throttle), Note columns not CAML-filterable and
  clipped in feeds, RLDAS responses shrink-retried on mobile (§7),
  taxonomy labels store `&` as U+FF06 (§7).

### The five connectors

| Connector | Service | Used for |
|---|---|---|
| SharePoint (`shared_sharepointonline`) | `DocumentsService` + `spRequest` passthrough | everything in §5 |
| Microsoft Teams (`shared_teams`) | `MicrosoftTeamsService` | notifications: CreateChat + adaptive card (plain-message fallback); sender = the acting user (self-chats refused by the connector) |
| Office 365 Outlook (`shared_office365`) | `Office365OutlookService` | e-mail alternative for notifications (SendEmailV2) |
| Office 365 Groups (`shared_office365groups`) | `Office365GroupsService` | Graph passthrough (`HttpRequestV2`) for Entra group membership: pool checks, controller checks, member/owner add/remove |
| Office 365 Users (`shared_office365users`) | `Office365UsersService` | people search for pickers, profiles, and the direct-manager lookup behind confidential actions and org management (an owner's direct reports manage the org, 2026-11-06) (app-wide, not docs-only) |

The utility app (`utility/`) carries its own copy of the Outlook
service only (no directory lookups since 2026-11-05; the result is
sent with `SendEmailV2` and attachments) and reads the calendar through the Outlook
connector's Graph passthrough (`HttpRequest`, `/me/calendar/...`), with
the typed calendar-view action as the fallback if DLP blocks the HTTP
action.

Teams/Outlook are **docs-only by the import gate** and load by dynamic
import at the moment of sending — the board bundle never carries them.
Group-membership gates **fail closed for elevation** (an unreadable
group never makes someone a controller) and **fail open for
convenience affordances** (a Graph hiccup must not hide the Add button
from a legitimate author — SharePoint still refuses unauthorised
writes).

## 6. Development & deployment

Operating instructions of record: [../CLAUDE.md](../CLAUDE.md) (agent),
[deploy-to-new-org.md](deploy-to-new-org.md) (new-environment runbook),
[deployment-cookbook.md](deployment-cookbook.md) (operational recipes).

- **Gates before any push**: `tsc --noEmit`, the import gate, the
  native-dialog gate, vitest (984 app tests and 22 Utilities tests at
  v0.90.0), `npm run build`
  (which first compiles the UAT scripts — a bad script fails the
  build), chunk report — plus repo-root
  typecheck when `shared/`/`controls/` change. Check the test COUNT
  line, not just exit codes, when chaining, and `set -o pipefail`
  (`tsc | tail` reports tail's exit). The chunk report MEASURES
  sizes and refuses none (Ben, 2026-12-29); read what it says has grown
  most. A mounter that needs a pure helper
  from a settings module must import a UI-free module (the
  `CanvasCard/draft.ts` precedent), never the settings editors. Read
  the report's `index` line too: `main.ts` must import nothing heavy
  statically (`./runtime` carries the host SDK behind a dynamic
  import).
- **Dev deploys**: `npm run push` from `app/` (and from `utility/` for
  the Utilities app): `tools/push-gate.mjs` then `pac code push`
  (authenticated as the maker; the player caches bundles — close/reopen
  after every push). The gate refuses uncommitted source, a `-dirty`
  stamp in dist, or a dist that is not HEAD's build — commit, then
  build, then push. `pac code add-data-source -a dataverse -t <logical
  name>` wires new tables and regenerates services (use logical names,
  not entity-set names).
- **The build stamp and the release gate** (v0.85.0,
  [release-gate-2026-10-31.md](release-gate-2026-10-31.md)):
  `app/tools/build-stamp.mjs` stamps `__APP_VERSION__` with `git
  describe` plus `-dirty` only when a tracked SOURCE file differs (the
  build's own generated UAT file is excluded — git's `--dirty` had
  flagged every later-day build and every CI release build, so until
  v0.88.1 no build could promote itself). The APP_ROW's
  `ben_releasepolicy` records the current and minimum builds; the first
  clean boot of a newer build records it; a client open on an older
  build gets a banner, one that opens on it is gated until it reopens;
  a build below the minimum is gated once no leave guard holds; each
  person's row records the build they last opened (`ben_lastbuild`).
  Settings → Branding → Version holds the override and the minimum.
  Never a reload button inside the player (the host handshake).
- **Reads page** (v0.88.0): the SDK's `retrieveMultipleRecordsAsync`
  returns 500 rows and a skip token; `allWhere` (`store/dv.ts`) asks
  5000 a page and follows the token to the end (cap 50 000). Anything
  meant to be "every row" goes through it; a direct `getAll({ top })` is
  a deliberate bound. Screens resolve the VIEWER'S own roster row
  directly (`viewerPerson`), never only by finding it in the list.
- **Admin over an initiative** is one scoped rule
  (`adminScopeFor(role, site)` / `adminOver(i, scope)` in
  `improvement/initiativeModel.ts`): super admins everywhere, site
  admins over their own site's initiatives, asked by every edit door,
  the confidential view and the gates.
- **Schema**: declarative in `data/schema.mjs`, applied by
  `data/deploy-schema.mjs` (idempotent Dataverse Web API; creates
  tables/columns/relationships inside the **LeanToolKitData** solution
  and grants LeanBoard User role privileges in the same run). A schema
  change makes the next release **schema-carrying**: prod needs the
  managed solution imported before the app package.
- **Admin auth (device codes)**: `data/get-token.mjs` runs a
  device-code sign-in against any resource URL using the first-party
  Azure CLI public client; `data/exchange-token.mjs` re-scopes the
  refresh token to a sibling resource (e.g. Graph) without a second
  sign-in. The human performs every sign-in; tokens are written 0600
  to a temp directory outside the repo, never printed, and deleted
  after use. Direct SPO REST rejects this client in this tenant —
  Graph is the admin-scripting road.
- **Harness pages** (`app/harness/*.html`, `pdca-harness` in
  `.claude/launch.json`): mount a control or a screen fragment with an
  in-memory series stub (a Vite alias in `harness/vite.config.ts`) for
  screenshots and layout checks without Dataverse. Anything that reads
  live tables (the popup, the register, the overlay) stays a hosted
  check.
- **Releases**: `./release.sh <x.y.z>` + `git push origin main --tags`.
  The tag triggers GitHub Actions: build both app packages, export the
  managed LeanToolKitData solution from dev (it carries both apps),
  attach them to a GitHub Release. Version lives in the tag alone; the
  build stamp (above) rides in the bundle, and a release's stamp can be
  checked by downloading its package and grepping. The newest managed
  solution carries every earlier schema change, so a receiving org
  imports one solution, then the packages.
- **LeanBoard Utilities** (v0.89.0/v0.90.0,
  [cadence-current-state-plan-2026-11.md](cadence-current-state-plan-2026-11.md)):
  the second code app, `utility/`, in the same solution — a hub of
  task-specific tools with its own gates and push gate. Cadence Current
  State reads the signed-in person's own calendar through the Outlook
  connector's Graph passthrough (`/me/calendar/calendarView`, one
  combined `Prefer` header), masks confidential meetings in the export,
  and emails the JSON and Excel through the same connector. Nothing is
  stored server-side; the app asks for the Outlook connection only.
- **Issues → one PDF** (2026-10-06): the triage desk ticks reports and
  exports a single PDF, a section per issue (id, kind, area, status,
  reporter, times, merges, following, description, captured context,
  resolution, thread with audience, attachments as images).
  `issues/pdf.ts` is a dependency-free writer (Helvetica / Courier in
  WinAnsi, JPEG XObjects, A4 flowed from blocks, text written as text
  so it extracts); `issues/exportPdf.ts` reads the four tables and
  re-encodes attachments as JPEG through a canvas. The hand-off for
  bugs found in a deployment the fixer cannot open.
- **Settings → Organisation** (2026-10-02): a site admin sees only
  their site; a superadmin's sites open collapsed to their heads, a
  site admin's departments likewise, with a chevron per row.
- **UAT in the app** (v0.75.0, [uat-proposal-2026-10.md](uat-proposal-2026-10.md)).
  Test scripts are markdown under `docs/uat/<component>.md`, one case
  per `###` block (persona · modules · preconditions · steps ·
  expected); `tools/uat-compile.mjs` compiles them into
  `app/src/uat/scripts.generated.json` (committed; each case carries a
  hash and its last-change date, and the release tag list rides along)
  and `uatModel.test.ts` parses every script. `app/src/uat/components.json`
  registers each component with its personas and source globs (only
  Documents has a script so far — 80 cases, 12 journeys, 7 personas).
  Two tables: `ben_ltkuatrun` (components, scope, environment,
  instructions, assignees with personas, the CASE SNAPSHOT frozen at
  the start) and `ben_ltkuatresult` (one row per run · case · TESTER —
  the latest wins, earlier rows are the trail). **Settings → UAT** (super
  admins) starts a run — components with case counts, scope "every
  case" or "changed since <release>", testers from the roster with
  personas — and sends each assignee a Teams card; it shows progress by
  persona and by tester, the fails, Close / Reopen / Re-run the fails /
  Edit people / Edit instructions / Export PDF (`uat/exportPdf.ts` on
  the issues writer). **The UAT tab** rides the hub for assignees of an
  open run: their personas' cases by journey, Pass · Fail… · Blocked… ·
  Skip · Take it back, Next untested; a **Fail always raises an issue**
  — the issue reporter opens prefilled (`ReportPrefill`, the run and
  case in the issue's context) and the result lands once the issue is
  sent; Settings → Issues filters by run so a run's issues export
  together. `tools/uat-delta.mjs [tag]` lists the cases whose modules
  changed since a release (coarse today — the register screen is one
  file named by sixty cases). The rule in CLAUDE.md: a behaviour change
  updates its UAT case in the same commit.

## 7. Security, authentication & data-loss prevention

**Authentication.** Users sign into Power Apps with their **Entra ID**
account — MFA and conditional access policies apply exactly as for any
M365 app. The code app runs inside the Power Apps player; the Power
Apps SDK **brokers an access token per data source** at call time. The
application code never sees, stores, or handles credentials or tokens:
there are no client secrets, no app registrations of our own, no
custom auth. Kiosk/wall-TV surfaces use ordinary (least-privileged)
signed-in accounts.

**Execution identity.** Every connector call — SharePoint reads and
writes, Teams messages, Graph group operations — executes **as the
signed-in user** through their own per-user connector connections
(consented on first run). There is no service account and no
elevation: a Teams notification is sent by the person who clicked
send; an approval is written by the approver. This is a deliberate
design principle ("honest provenance") and also the security model —
the app can never do what its user cannot.

**Authorization is layered, SharePoint last and decisive:**
1. SharePoint permissions (site groups, library permissions, content
   approval) — the hard gate; the app cannot grant anything SP denies.
2. Dataverse security roles — the **LeanBoard User** role carries
   explicit per-table privileges (granted declaratively at schema
   deploy). Issue, proposal, document-flag, UAT and health-check tables are
   org-readable by decision (internal transparency powers dedupe, the
   known-issues culture, controllers' triage and run progress); flags,
   issues and runs are never deleted — closed, declined or merged is the
   record (`role: { delete: false }`), while a watch, a tester's result
   and an ingestion task may be (the person takes their own tick back).
3. In-app gates (superadmin/siteadmin roles in `ben_ltkpeoples`,
   controller/pool Entra groups) — these only *hide affordances* and
   route workflows; they are UX, not security. **Confidentiality of
   initiatives, meetings and actions is of this kind**: hidden in every
   screen, readable through Dataverse by anyone with the app role. A
   hardened design (a separately secured table with per-record sharing)
   is logged in the backlog, not built. Elevation checks fail
   closed; convenience checks fail open (documented per gate).
   **Documents domain (2026-08-28):** admin standing there is the
   Document Controllers group ALONE — app site/super admins are not in
   the documents circle. The circle for a standard is: named owners /
   approvers, a Document Controllers member, or a granted revision
   editor. The standing is read by listing the group through the
   Groups connector (one call under a page, live — the 2026-11-01
   membership probe, [membership-roads-2026-11-01.md](membership-roads-2026-11-01.md),
   measured it faster than Graph's one-user filter query, whose
   eventual index could lag a fresh grant); the last visit's answer is
   remembered on the person's documents preferences so the register
   paints controller affordances at once while the live check confirms
   — a live no replaces a remembered yes, and SharePoint stays the hard
   gate.

**Data-loss prevention.** The app uses **five standard Microsoft
connectors only** (SharePoint, Teams, Outlook, O365 Groups, O365
Users) plus Dataverse — no custom connectors, no third-party
endpoints, no direct `fetch` to anything outside the connector
surface. Environment **DLP policies** therefore govern it completely:
all five connectors must sit in the same (business) group in the
environment's policy, and any DLP change that splits them breaks the
app loudly rather than leaking quietly. All data at rest stays in the
tenant: documents in SharePoint, configuration/issues in Dataverse.
Screenshots pasted into issue reports and document flags are stored in
Dataverse file columns (tenant-bound), never in SharePoint libraries
where DMS readers might browse them.

**Client-side state.** localStorage on the user's own profile holds
only UX state: term-set walks, UI preferences (collapse state, view
selections), a task-badge count, and the register's cached first page
(document names/metadata for instant paint — same data the user just
saw; cleared by cache-key mismatch). No tokens, credentials, or
document content are ever cached.

**Frames & popups**: the only iframes the app creates are the Embed
card's (user-configured https URLs, `safeEmbedUrl`-validated, no
`javascript:`/`data:`), delegated `fullscreen; storage-access;
local-network-access` and nothing more; the only popups are user-gesture
"Present in window" / open-in-tab of that same URL. Rich text (canvas
fields, embed commentary) is sanitised by allowlist REBUILDERS on write
and render — stored HTML is never trusted.

**Admin scripting hygiene** (§6): human-performed device-code
sign-ins, short-lived tokens in 0600 temp files outside the repo,
deleted after use; the deploy tooling is committed and reviewable —
no ad-hoc credential handling.

**Known platform boundaries** (documented, monitored):
- The Power Apps *mobile* player truncates connector responses
  containing U+FF06 (fullwidth ampersand — what the term store turns
  `&` into). Mitigations: the org-sync warns on `&` in unit names, the
  tag guard blocks it in proposals, feeds shrink-retry, and in-app
  probes (Test document feed / character classes) diagnose on-device.
  Reported to Microsoft.
- The player's CSP blocks `blob:` images, on the phone and in the
  browser (seen again 2026-11-26 in the attachment viewer) — every
  picture renders from a `data:` URL. A `blob:` URL is for downloads,
  and for the PDF preview frame WHERE the environment's code-app
  `frame-src` lists `blob:` (a setup step since 2026-11-26).
- The player refuses a direct `fetch` of a file's bytes from
  SharePoint (measured 2026-11-26, dev and production: "Failed to
  fetch" before any answer). A native PDF's bytes therefore come
  through the SharePoint connector (`connectorGetFileContent`), which
  answers a non-octet-stream file as a STRING of one character per
  byte (`docs/connectorBytes.ts`). Until then, in the hosted app, every
  PDF file's preview had been a first-page picture.
- Entra group membership propagates slowly to SP tokens — which is why
  temporary edit grants seat a SharePoint **site group** (instant)
  instead.
- **Chromium Local Network Access × Windows work-account SSO** (Edge/
  Chrome ≥ 142): the browser hands the Power BI frame's Entra token POST
  to the Windows account broker, Chromium gates that as a local-network
  request, and a NESTED cross-origin frame only holds the permission if
  every parent delegates it — the Power Apps player's frame does not
  (Microsoft's; Teams has the same open issue). Result: the embedded
  Power BI sign-in loops on Windows. Not DNS/VPN/proxy. Levers are
  outside the app (device-group SSO policies, the LNA off-switch
  policy, a Microsoft fix) plus the in-app Present-in-window mode and
  hint. Full diagnosis + policy names:
  [deployment-cookbook.md](deployment-cookbook.md) → Power BI embed
  prerequisites. The embed-token relay road (Custom API + service
  principal, needs Power BI capacity) is specified there and ON HOLD.

### Who the signed-in person is (2026-11-30, issue review 2026-11-29)

**A message is never sent as a side effect** (issue review 2026-12-17,
issue 17; it reverses the hand-over rule of 2026-11-26). Every message
leaves through `sendNotifyTeams` / `sendNotifyEmail` (`docs/notify.ts`),
and only from a place where a person presses a button that says it
sends or chooses how people are told — `app/tools/tell-gate.mjs` lists
those files and refuses a call anywhere else. Three ways to offer:
inside a dialog after its step, `attachNotifyPanel`
(`docs/notifyPanel.ts`), with `mustChoose` where the step hands work to
someone (`handsOver`): "Send on Teams", "Send by email" or "Don't tell
them", the dialog's Close held until one is pressed; after an act with
no dialog of its own, `offerToTell` (`app/src/tell.ts`) onto the app's
one message panel (`actions/message.ts`); and where each person must be
written to separately — the Issues desk, one message a reporter, never
a group — `tellChoice`. Teams leads and email stands beside it
everywhere. Nothing records whether anyone was told: a review or an
approval is in the person's Document tasks either way.

The host names the signed-in person by their SIGN-IN name
(`userPrincipalName`); SharePoint and the directory name people by
their MAIL address. For some people the two differ. `app/src/identity.ts`
is the one rule: the person's addresses are their sign-in name, their
roster row's and their directory profile's (`identityLearn.ts`, read
once, remembered on the device); `asMine` makes an address read from a
document row compare as the sign-in name (`docs/rows.ts`), and `isSelf`
is the test wherever a stored address is compared. Never compare an
address with the viewer's by `===`. Teams opens a chat by sign-in name:
`docs/notify.ts` retries a refused chat with names found by
`store/people.ts` `signInNameOf`. And SharePoint's login for a person
is their sign-in name: the app builds claims by address
(`i:0#.f|membership|<address>`), and `docs/sp.ts` `signInClaims`
rewrites each by sign-in name (`app/src/logins.ts`) in the three calls
every such write passes through — `validateUpdateListItem`,
`addSiteGroupUser`, `removeSiteGroupUser`.

A payload a launch link delivers (a view, a document) is held by
`links.ts` `launchHolder` for 20 seconds and read by every mount — the
hub mounts a tab's screen twice during a launch. Never write a
one-shot copy of it.

## 8. Living documents map

| Question | Document |
|---|---|
| Data model & board engine | [master-leanboard.md](master-leanboard.md) |
| DMS design (register, vault UI) | [leanboard-standard-documents-plan.md](leanboard-standard-documents-plan.md), [leanboard-vault-design-plan.md](leanboard-vault-design-plan.md) |
| Lifecycle, access model, dates | [leanboard-phase5-plan.md](leanboard-phase5-plan.md), [leanboard-access-group-plan.md](leanboard-access-group-plan.md) |
| SharePoint write mechanics | [sharepoint-writes.md](sharepoint-writes.md) |
| Links, audit view, tags | [leanboard-relationships-plan.md](leanboard-relationships-plan.md) |
| Issues/reporting | [leanboard-issues-plan.md](leanboard-issues-plan.md) |
| The 2026-10-18 issue round — 38 findings, decisions, five tranches, the residual round | [issues-plan-2026-10-19.md](issues-plan-2026-10-19.md) |
| The Advanced winning conditions card — where it came from, the nine points, the five design items, what was decided while building | [advanced-conditions-plan-2026-12-21.md](advanced-conditions-plan-2026-12-21.md) |
| Help callouts on the live screen — the decisions, the walks, what loads and when; the words | [help-callouts-plan-2026-12-17.md](help-callouts-plan-2026-12-17.md), [help/](help/) |
| UAT in the app — the proposal, decisions, format; the scripts | [uat-proposal-2026-10.md](uat-proposal-2026-10.md), [uat/](uat/) |
| Health checks — the scope, the 13 decisions, what was built | [health-checks-proposal-2026-10.md](health-checks-proposal-2026-10.md) |
| The release gate — flagging and gating clients on an old build; the 2026-11-02 stamp finding | [release-gate-2026-10-31.md](release-gate-2026-10-31.md) |
| Controller standing — the membership-roads probe and the remembered standing | [membership-roads-2026-11-01.md](membership-roads-2026-11-01.md) |
| LeanBoard Utilities and Cadence Current State — decisions, probe, phases, tweaks | [cadence-current-state-plan-2026-11.md](cadence-current-state-plan-2026-11.md) |
| Ingestion of nested folders — the proposal and what was built | [ingestion-subfolders-proposal-2026-11-01.md](ingestion-subfolders-proposal-2026-11-01.md) |
| Actions raised on an initiative board landing personal — the trace and the fixes | [action-link-review-2026-10-30.md](action-link-review-2026-10-30.md) |
| Card responsiveness R0–R5 | [card-responsiveness-review-2026-10-30.md](card-responsiveness-review-2026-10-30.md) |
| What shipped when — the running ledger | [leanboard-cascade-improvement-plan.md](leanboard-cascade-improvement-plan.md) |
| Pilot feedback round 1 — plan, status, test script | [user-feedback-plan-2026-10.md](user-feedback-plan-2026-10.md), [user-feedback-test-script-2026-10.md](user-feedback-test-script-2026-10.md) |
| Phone layouts — the review, tranches M1–M5, card follow-ups | [mobile-review-2026-10.md](mobile-review-2026-10.md) |
| Settings in-page navigation — options and the built strip | [settings-nav-proposal-2026-10.md](settings-nav-proposal-2026-10.md) |
| Initiative documentation links and the walk on initiative boards — proposal | [initiative-links-proposal-2026-10.md](initiative-links-proposal-2026-10.md) |
| The initiative header form (grouped, one module for create and edit) | [edit-details-proposal-2026-10.md](edit-details-proposal-2026-10.md) |
| Document ingestion — decisions, the move probe, the grid | [document-ingestion-proposal-2026-10.md](document-ingestion-proposal-2026-10.md) |
| Term store manager, the exact Organisation sync, the process model and its term set | [term-store-proposal-2026-10.md](term-store-proposal-2026-10.md) |
| Capture rollup (Flag column, cross-board capture rows) | [leanboard-capture-rollup-plan.md](leanboard-capture-rollup-plan.md) |
| Canvas card, design mode, Canvas rollup | [leanboard-canvas-card-plan.md](leanboard-canvas-card-plan.md) |
| Power BI embed prerequisites (browser policy) | [deployment-cookbook.md](deployment-cookbook.md) |
| Backlog & decisions of record | [backlog.md](backlog.md) |
| Notifications | [leanboard-notifications-plan.md](leanboard-notifications-plan.md) |
| New environment setup | [deploy-to-new-org.md](deploy-to-new-org.md) |
| Operational recipes (flows etc.) | [deployment-cookbook.md](deployment-cookbook.md) |
| Requirements disposition | [bba-dms-gap-analysis.md](bba-dms-gap-analysis.md) |
| Decisions & queue | [backlog.md](backlog.md) |
| Dev-environment operating rules | [../CLAUDE.md](../CLAUDE.md) |

## Saving what a person changed (2026-12-25)

- **Actions** (`store/actions.ts` `upsertActions`, the one write path).
  The store keeps each action AS IT WAS READ, by object and then by id.
  A caller that hands over its whole list (every card) passes
  `onlyChanged`: an action equal to its baseline is neither read nor
  written (`sameAction`). One that is written reads its row first, and
  each group of fields this screen did not touch takes the row's value
  (`keepOthersChanges`, `shared/schema/actions.ts`); parts and comments
  keep their own merges, history is the union of both. Writes to one
  action go one at a time. It returns how many rows were written. The
  hub sends the one action touched. The SDK cannot refuse a late write, so
  two people's saves of one action can cross: what a save needs from other
  tables is asked BEFORE the row is read, and each save is looked for 1.2
  to 2.4 s later, all in one read (`lookNow`, 2026-12-31). One that was
  written over (`writtenOver`: what it changed stands again as it did
  before) is made again over the row as it then stands, eight times at
  most. Left open: a person who closes the app within that moment. A
  comment of the viewer's own that is on the row and not on the screen is
  taken as deleted only where the screen was handed it.
- **Saving from a dialog** (`actions/keepActions.ts`, 2026-12-31). The
  action dialog closes as Save is pressed, so a road that has no list to
  save again hands the action to `keepActions`: refused, it is in the "Not
  saved" bar. The store sends `ltk-action-saved` when a write LANDS;
  "Completed." and "Your part is done." wait for it.
- **Dates.** A removed `ben_start`, `ben_due` or `ben_verifiedat` is
  sent as `null`; `undefined` is not sent at all.
- **Marks and readings** (`store/series.ts` `applySeries`). One batch at
  a time for a card. What is tapped while one travels waits, and only
  the last value of each cell is then written. Cells that fail are kept
  and go with the card's next write or with `retrySeries`.
- **A card's document** (`store/openCard.ts`, the one caller of
  `saveCard`; 2026-12-29, two people on one card). A save READS the record
  as it stands and lays over it only what this window changed since it
  opened the card (`mergeDocs`, `shared/schema/docMerge.ts`, pure): by
  piece (found by its id) and by field. What only one side changed is
  kept; of one field both changed, the later save stands and the other's
  words come back as a `Clash`; a piece one deleted and another worked on
  is kept. The SDK cannot refuse a late write, so each save leaves a mark
  in the document (`saves`, the last 30) and is looked for 1.5 s later, or
  by the next save; a mark that is not there was written over, and the
  change is laid in again, five times at most. A document is handed out
  by `cardRowById` and its siblings through `forCard`: every piece has an
  id (made from its place, the same on every device) and the marks are
  left out. `cardDocs.ts` holds each card's own form of its document, so
  what a card fills in by itself is not taken for a person's change. The
  card studio's standard content, a priority's card and the roll-ups'
  write-back go the same way.
- **What others change, on the open card** (`live/takeIn.ts`, 2026-12-29).
  A look reads the record, the card's actions and, for a linked card, the
  initiative's one row. What is new WAITS until it spoils nothing: nobody
  is writing in a box, dragging, or in a form or menu (`personIsBusy`), and
  nothing of this window's is unsaved or still to be seen in the store.
  Then the card shows the record as it stands; a take never merges and
  never writes. The one write it may cause is the picture, drawn again
  when this window's last save was merged with somebody else's. Each card
  says how it is shown through `onScreen` (`takesIn` in
  `cardRegistry.ts`). A linked initiative is brought level only when no
  form is open over it. A card whose marks or readings are ROWS of the
  dated series (SQDPC, both Winning conditions cards, the trend chart, the
  Pareto, the Capture list) has them read again beside its record
  (`live/rows.ts`, the `rows` of its `CardScreen`). Nothing is merged
  there: each window writes its own cells only. What was read is dropped,
  and read again, when the person has marked something since or a mark of
  theirs is not yet in the store (`seriesUnsaved`). The other windows are
  told when a write of readings or actions LANDS, whatever part of the
  app made it (`whenWritten` in `store/changes.ts`). A `Clash` is told at the foot of the window
  (`live/clashNotice.ts`), with "Use theirs" and "Keep mine".
- **An initiative** (`store/initiatives.ts` `saveInitiative`). Each object
  carries the row it was read from (a symbol, so a spread copy has it).
  A save lays what THIS copy changed over the row as it stands
  (`improvement/initiativeMerge.ts`, the same merge), writes only the
  columns that then differ, and brings the object level in place. Saves
  of one initiative go in turn, and one that wrote a JSON column is
  looked for 1.5 s later. A field two people changed sends
  `ltk-initiative-clash` with the other's words.
- **A value driver** (`store/valueDrivers.ts` `saveDriver`, 2026-12-31).
  The same rule: the object carries the row it was read from, a save lays
  what this copy changed over the row as it stands
  (`improvement/vdt/driverMerge.ts`: field by field, a figure at a time)
  and writes only the columns that then differ. A driver removed meanwhile
  is refused, not made again.
- **A Pareto's count** (`store/paretoCounts.ts`). A day's count is the SUM
  of its rows: `-` holds what was typed, and each window's ＋ presses are a
  row of its own (`+xyz` in `ben_shift`), so presses add up. Nothing can
  be changed until the counts are read.
- **A capture row** (`CaptureCard/fields.ts` `changedCells`; the Capture
  card and list, a Canvas's small table, a roll-up's full edit). A dialog
  writes only the fields the person changed. A stored choice that is no
  longer offered is shown and stays; a removed column's cells stay. The
  Capture card's rows with no place under its Rows setting stay in the
  document, undrawn (`withPlaces`, `drawnRows` in its `types.ts`); a
  roll-up leaves them out too.
- **Rich text** is cleaned (`sanitizeRichText`, pictures left out) and only
  then measured (`richTextOver`, 20,000 characters kept). It is never cut:
  the editor says how much is over, saves nothing and keeps the words on
  the screen; an initiative's form refuses to save. Every way out of the
  card asks first (`mayLeaveLongWords`, `prompts.ts`): the walk's tabs, the
  card setup's Save, Cancel, Duplicate and Archive, and, by the leave guard
  held only while the words stand there, the router. Closing the window
  asks nothing.
- **A Canvas box still being typed in** is on the list of what waits
  (`onLeaving`, in `beginInlineEdit`): a card taken away by the browser's
  Back never left its box, and its words went (2027-01-02). An open card's
  clean-up also leaves the box first, for the cards that write on blur.
- **A list of boards has no layouts** (`listBoards`, `store/boards.ts`,
  2027-01-02; its type is `BoardHead`). `boardLayouts` reads them: of the
  boards named, of the initiatives' boards (the metrics' readings), or of
  all (where a card is picked from any board, or counted across them). Home
  reads the layouts of the boards its actions sit on, to name their cards.
- **The address on show** is `hashShown` (`navGuard.ts`). A screen that
  moves on by `pushState` calls `setHashShown`, or the router takes its
  Back for no move and asks nobody.
- **A refused save.** Dataverse resolves a refused write with
  `success: false`; each of the writes above throws on it. A refused
  DELETE is dropped by the generated service, so a store deletes through
  `removeRow` (`store/dv.ts`), which takes the SDK's answer; a row already
  gone is no failure. `guardSave`
  (`prompts.ts`) names what was not saved in one bar at the foot of the
  window, with "Try again" and "Dismiss".
- **A setting saved by the press that changes it** (`savedPress.ts`,
  2026-12-31): Users, the hub tabs, Improvement's lists, ritual
  categories. What the page holds changes when the write has LANDED; a
  refusal puts the control back to what is stored and the bar gives the
  reason. A person and the Improvement settings are read again first, and
  the one change laid over them. The Improvement settings hold 8,000
  characters: a change past that is refused in words before it is written.
- **Leaving a card.** Every mounter in `cardRegistry.ts` calls its
  editor's `destroy()` (`shutDown`), so nothing it listened for on the
  window outlives it.
- **A meeting that could not be read** opens nothing for writing:
  `getInstance` throws on a refusal (null is a record that is gone), the
  card and the meeting's layout say so with "Try again", and the refusal is
  not remembered.

## Reading again when the person comes back (2026-12-29)

- The hub's actions (Actions, My day, My plan, and another person's or an
  organisation's list when that is in view) are read again when the tab is
  PRESSED, and when the window is returned to (`visibilitychange`, and
  `focus` for two windows side by side), then at most once every 30
  seconds, the read put off rather than dropped. Nothing is read by a
  clock. The rule is `comeBack` (`app/src/actions/comeBack.ts`, pure); the
  wiring is `readAgain` in `screens/hub.ts`.
- It reads the person's own rows and the list in view, never the hub's
  whole round.
- It holds while anything is being written: `LeanHubView.isBusy()` (a
  dialog, a box with the cursor in it, words on the add line, a dragged
  card), an open menu, the "Completed. Undo" line, a save said to have
  failed. A read overtaken by a change made here is thrown away and asked
  again (`touched`), or a completed action would come back open.
- `refreshActions` repaints only for a difference and keeps the scroll.

**Every other tab, by one rule: `keepFresh` (`app/src/keepFresh.ts`).**
WHEN is `comeBack`. WHAT is a cheap look first (`store/whatChanged.ts`,
its rules in `store/marks.ts`): for each table the tab draws from, one
request for the newest row's `modifiedon` with the count of rows (`top 1`,
`count: true`). Only a table that has MOVED since the last look is read
again, its remembered reads emptied first; the tab is drawn again only if
what was read differs from what it shows, and stays scrolled. No spinner,
and nothing is emptied first. A look costs one small request a table; a
tab with nothing new costs nothing more.

| Tab | Looks at | Reads again |
|---|---|---|
| Cadence, My day's meetings | boards, people, site settings, processes | the hub's round (`fetchHubData`, `feedRound`) |
| "Awaiting your endorsement" | actions | every initiative's actions |
| Priorities | initiatives, boards, initiatives' cards, readings, drivers, actions, pillars, priorities, assignments | the groups that moved |
| Improvement | the same but pillars and assignments | the groups that moved |
| Value drivers | drivers, readings, initiatives | the tree and the period's readings; never in a simulation |
| Documents | document flags, ingestion tasks, and every library in ONE SharePoint call (`libraryMarks`: `LastItemModifiedDate`, `LastItemDeletedDate`, `ItemCount`) | as many rows as the list holds, where a library in view moved (`readRowsAgain`); the count of document tasks |
| UAT | runs, results | both |

- A deletion moves only the COUNT. Dataverse counts to 5,000 and no
  further: past that a deletion alone is not seen until something else in
  the table changes.
- The first look after a load compares the server's times with the moment
  the load began, ten minutes early, for clocks that differ.
- It waits while a popup, a menu or the "Undo" line is up, the cursor is
  in a box, a button is held down, or a write is travelling
  (`personIsBusy`, `writesTravelling`). A read overtaken by a write made
  here is thrown away and asked again.
- NOT read again by a press: a screen's own set-up (the organisation on
  Priorities and Improvement, people, colours, templates, a library added
  in Settings), "Raised by you" in My plan, and favourites' columns. They
  come with the next opening of Home, or of the line.
- The hub keeps each tab scrolled where it was (`extraScroll` in
  `controls/LeanHub/editor.ts`): taking a tab off the page sent every
  list in it back to its top.
