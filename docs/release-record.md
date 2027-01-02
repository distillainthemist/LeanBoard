# LeanBoard — release record

What each release carried, its schema, what production had to do, and
what went out unseen. Add each new release here. The standing rules
the releases left are in `CLAUDE.md`, under "Lessons ledger". This
text stood in `CLAUDE.md` until 2026-12-10 and is unchanged from it.

- **Solution-carrying releases** since v0.50: v0.51 (value drivers,
  scenarios, sourceurl, tracking, pdca), v0.53 (confidential action
  columns), v0.54 (alsoorgs). Everything from v0.55.0 to v0.61.0 was
  app-only; v0.62 (2026-10-02) carries the priority / pillar /
  initiative span columns; v0.63, v0.64 (2026-10-06), v0.65,
  v0.65.1 and v0.66.0 (2026-10-07: the phone register, mobile M1–M5,
  the settings strip) and v0.67.0 (2026-10-08: settings section cards
  and strip tools, the Users add flow, Cascade customisation under
  Organisation, the priorities A3 poster) and v0.68.0 (2026-10-08:
  working folder, links card, the initiative walk, the grouped header
  form) are app-only; v0.69.0 (2026-10-09) CARRIES `ben_ltkingestiontask`
  (document ingestion) — prod imports the managed solution first, then
  creates and exposes the bulk-drop library; v0.70.0 (2026-10-12)
  CARRIES the process model (`ben_ltkprocessnode`, `ben_processtype`,
  `ben_processnodeid` × 3; dev-deployed with a token refreshed by
  `exchange-token.mjs` against the SAME resource — no second sign-in)
  — prod imports the managed solution first, then the SharePoint
  steps for the Process area term set and column; v0.71.0 (2026-10-12:
  cascading selects, the ingestion Teams card, the Documents timing
  readout for super admins, pinned dialog footers) and v0.72.0
  (2026-10-12: the Documents open fix — no paging before the first
  load, cached status vocabulary — the term-set cutover tools and
  write-through) and v0.72.1 / v0.72.2 / v0.72.3 (2026-10-13: term-sync hardening,
  the shape guard either way round, the config-row merge) and v0.73.0
  (2026-10-13: company-aware Organisation sync — each company a
  top-level term) and v0.73.1 / v0.73.2 (2026-10-13: the term store's fullwidth
  ampersand read and written; dashes and spaces normalised in label
  matching) are app-only. v0.74.0 (2026-10-19: the 2026-10-18 issue
  round, 36 items across five tranches — `docs/issues-plan-2026-10-19.md`)
  is SOLUTION-CARRYING: the `ben_ltkdocflag` table and four document
  columns on `ben_ltktagproposal`. v0.75.0 (2026-10-19: UAT in the app —
  `docs/uat-proposal-2026-10.md`) is SOLUTION-CARRYING: `ben_ltkuatrun`
  and `ben_ltkuatresult`. v0.75.1 (2026-10-20: the residual round —
  Download in the header, Cancel revision's check-out bracket, review
  dates read in the site's locale) is app-only. v0.76.0 (2026-10-21:
  health checks — `docs/health-checks-proposal-2026-10.md`) is
  SOLUTION-CARRYING: `ben_ltkhealthcheck` and `ben_healthchecks` on
  `ben_ltksitesettings`; the app ships with EMPTY standard criteria.
  v0.77.0 (2026-10-26: the 2026-10-26 issue round —
  `docs/issues-plan-2026-10-26.md`; progressive folders walk, custom
  Modified range, required-column pre-flight, duplicate document id,
  view fallback, Withdraw a report) is app-only. v0.78.0 (2026-10-26:
  the second export — `docs/issues-plan-2026-10-26b.md`; Required tags
  + content-type required flag via `docs/libraryFields.ts`, date-model
  hints, term paths, MoC rows, Back trail, links column guard, message
  dialog, counting spinner) is app-only. v0.79.0 (2026-10-26: the third
  export — `docs/issues-plan-2026-10-26c.md`; status out of the forms,
  `docs/publish.ts` Approve(comment) road, versioning warnings,
  access requests derived from the column, chat topic sanitised,
  notify panel Add a person, role-based approved-only default) is
  app-only. v0.80.0 (2026-10-27: the fourth export —
  `docs/issues-plan-2026-10-26d.md`; BYTES CROSS THE CONNECTOR with the
  body declared `format: "binary"` — `docs/replace-content-review-2026-10-27.md`;
  native upload, in-place Replace content via the connector's Update
  file, the drop-zone file picker `docs/filePicker.ts`, Supersede's
  successor link, the full UAT report, end-to-end UAT cases) is
  app-only. STANDING RULE: an SDK bump re-runs the write probe; its
  binary steps must stay green. v0.81.0 (2026-10-27: site admins add
  people from the directory into their own site) is app-only. v0.82.0
  (2026-10-29: the 2026-10-28 issue round —
  `docs/issues-plan-2026-10-28.md`; ingestion status editors back with
  import-gate rule D, End task, request cards, the trend chart's time
  axis with cadence floors in `shared/schema/buckets.ts`, group
  membership managed in the app via `docs/groupMembers.ts` — Settings →
  Access control Members…, the register kebab, the Users register's
  Document roles column) is app-only. v0.83.0 (2026-10-29:
  `docs/features-plan-2026-10-29.md` — the ingestion spreadsheet round
  trip with the hand-rolled `docs/xlsx.ts` and the CLEAR write, and
  site-owned process hierarchies with the central link: `ben_site` +
  `ben_centralnodeid` on `ben_ltkprocessnode`, `processes/migrate.ts`
  clones a site's tree from its retired type, Settings → Processes
  rewritten, the Process area set site-rooted) is SOLUTION-CARRYING —
  prod imports the managed solution, then each site clones or starts
  its tree, then the process drift report is applied. v0.84.0
  (2026-10-29: an ingestion task constrained to one site — `ben_site`
  on `ben_ltkingestiontask`; the organisation and process editors, the
  sheet and the run's pre-flight follow the site) is SOLUTION-CARRYING.
  v0.85.0 (2026-11-01: the release gate — `ben_releasepolicy` on
  `ben_ltksitesettings`, `ben_lastbuild` on `ben_ltkpeople`; team
  import; card responsiveness R0–R4; action-link fixes; Action card
  views; the priority picker; the sub-pillar health chip behind the
  kebab's "Health check scores") is SOLUTION-CARRYING — nothing to do
  after the import; the first clean boot records itself as current.
  v0.86.0 (2026-11-01: ingestion tasks walk their sub-folders — a
  recursive feed, read-only paths, folder group rows that select,
  same-name hold, flat landing; the sheet's locked Folder and Open
  columns via xlsx `lockedCols` and link cells) is app-only. v0.87.0
  (2026-11-01: the focused-card cap scoped to the focused card — the
  hub fills the window again; the Users register paged at 50; the
  team-import cap 3000) is app-only. v0.88.0 (2026-11-01: `allWhere`
  follows the skip token — the SDK pages at 500; admin over an
  initiative is one scoped rule; the Documents open paints controller
  standing from the last visit and the gates share the register's
  config read; the membership probe kept the listing) is app-only.
  v0.88.1 (2026-11-02: the FIRST release whose stamp is clean —
  `tools/build-stamp.mjs` ignores the generated UAT file, so the
  release gate can at last record a build as current; ingestion grid
  ticks keep the scroll) is app-only.
  v0.89.0 (2026-11-03: LeanBoard Utilities — the SECOND code app,
  `utility/`, first tool Cadence Current State; the .xlsx writer moved
  to `shared/export/xlsx.ts`) is SOLUTION-CARRYING: the managed solution
  carries the new app — prod imports it, then shares LeanBoard
  Utilities with its Entra security group. No schema change.
  v0.90.0 (2026-11-05: Cadence tweaks — no Office 365 Users (the
  Utilities app asks for the Outlook connection only), the result EMAILED
  with the JSON and Excel attached (`SendEmailV2`; Teams considered and
  dropped), task links `utool`/`umonths` or `ufrom`+`uto`/`usendto`/`unote`
  that open straight into a scan and offer Send after the review; the
  review's summary tiles and the task banner heading removed) is
  SOLUTION-CARRYING for the Utilities app only: prod imports the managed
  solution; the LeanBoard app is unchanged. No schema change.
  v0.123.1 (2027-01-02, app-only, no schema; Utilities unchanged). Cut at
  Ben's word ("Pass, merge it and cut the release"). WHAT IT CARRIED, three
  faults. **Ingestion**: a file whose status is not one the app knows is not
  ready, and its warning sign names the status; it was published as Approved
  (`landingStatus` in `docs/ingestionModel.ts`). **Edit meeting**: Done and ✕
  go back to where it was opened from, a board with the same meeting open
  (`editMeetingHash`, `afterEditMeeting` in `screens/ritualScope.ts`).
  **Rich text too long to keep**: the browser asks before the window closes
  on it, which v0.123.0 left unasked.
  WHAT PRODUCTION DOES. Install the app. It holds all of v0.123.0, so that
  one need not be installed first; what v0.122.0 and v0.119.0 ask still
  stands where it is not done. This release's managed solution holds the same
  tables.
  WHAT WAS SEEN ON DEV: the browser's question and the words kept after
  staying (Ben, 2027-01-02); Edit meeting's way back; a file with a deleted
  status, made ready by choosing another or clearing it. WHAT WENT OUT UNSEEN:
  an ingestion run after such a file was mended; Done from Settings (✕ was
  seen). A phone's browser does not reliably ask before it closes.
  THE WORKFLOW: green (run 53271903463); three assets,
  `LeanBoardApp_v0.123.1.zip`, `LeanBoardUtilitiesApp_v0.123.1.zip`,
  `LeanBoard_v0.123.1_managed.zip`, each opened and stamped with the tag; the
  managed solution reads 0.123.1. Dev holds the tag's own build.
  v0.123.0 (2027-01-02, app-only, no schema; Utilities unchanged). Cut at
  Ben's word ("Pass, cut the release"). WHAT IT CARRIED. **Work that could
  still be lost**: words still in a Canvas box are kept however the card is
  left (the browser's Back, a phone locked); rich text too long to keep is
  asked about at every way out, where it was dropped in silence; a card's
  unsaved edits are asked about before it is archived. **The list of boards
  without the layouts** (`listBoards`, `boardLayouts` in `store/boards.ts`):
  Home, Rituals, Improvement, Priorities and an action's links read only the
  layouts they need.
  WHAT PRODUCTION DOES. Install the app. Before and after, note the load
  figure on Home (UAT-SET-046): dev, with 15 boards, shows no gain, so none is
  claimed. What v0.122.0 asks still stands if it was not installed (each
  site's time zone looked at FIRST), and v0.119.0's steps before that; this
  release's managed solution holds the same tables.
  WHAT WAS SEEN ON DEV: UAT-RIT-126 whole, and the phone locked with the
  cursor in the box (Ben, 2027-01-02). WHAT WENT OUT UNSEEN: the window closed
  on words too long to keep, which nothing asks about; the gain in speed.
  THE WORKFLOW: green (run 53259346835); three assets,
  `LeanBoardApp_v0.123.0.zip`, `LeanBoardUtilitiesApp_v0.123.0.zip`,
  `LeanBoard_v0.123.0_managed.zip`, each opened and stamped with the tag; the
  managed solution reads 0.123.0. Dev holds the tag's own build.
  v0.122.0 (2027-01-02, app-only, no schema; Utilities unchanged). Cut at
  Ben's word ("Pass, cut the release"). WHAT IT CARRIED. **A site's own
  clock** (`shared/schema/siteClock.ts`): a meeting is past, to come, late,
  locked and "next" by its site's time zone, chosen from a list in Settings,
  Site cadence; Home goes by the person's own clock, and a meeting's time
  has the person's beside it where the two differ; a linked card's title
  names its source meeting's own time. Due dates, messages, health checks
  and metrics stay by the person's day. **Which meeting a board opens on**
  (`store/openingMeeting.ts`): the day's (by shift, the shift it is), else
  the closest one that was started; an action's link never asks to start
  one; a board whose last meeting is older than the schedule's days opens
  on it and not empty; with a later meeting started ahead, today's can
  still be started.
  WHAT PRODUCTION DOES. BEFORE installing, look at each site's time zone in
  Settings, Site cadence: one typed while the setting did nothing begins to
  count. Then install the app. v0.119.0's steps still stand if they are not
  done, its managed solution first; this release's managed solution holds
  the same tables.
  WHAT WENT OUT UNSEEN, automated tests only: the 24-hour lock by the site's
  clock; an action's link on a day whose meeting nobody has started; a board
  whose last meeting is older than the schedule's days.
  THE WORKFLOW: green (run 53249536018); three assets,
  `LeanBoardApp_v0.122.0.zip`, `LeanBoardUtilitiesApp_v0.122.0.zip`,
  `LeanBoard_v0.122.0_managed.zip`, each opened; the managed solution reads
  0.122.0 and holds v0.119.0's two tables; the app is the tag's. Dev holds
  the tag's own build.
  v0.121.0 (2027-01-01, app-only, no schema; Utilities unchanged). Cut at
  Ben's word ("Yes, test in prod, cut the release"). WHAT IT CARRIED.
  **The reliability round** (the rest of the independent review's faults
  that are one app's to mend, `docs/backlog.md`): a confidential action
  reaches the initiative's owner and sponsor from the day it is raised,
  and the owner of the board above; Carry and Shared bring a card's
  content along; reworded, moved and removed rows keep what was recorded;
  a day is a calendar day over a change of clocks; a tag is never written
  on an approved document; an access change is not an unpublished version;
  a refused step gives its check-out back; health questions, archived
  hierarchies, test results and refused deletes put right; "Still saving"
  after ten seconds; a board's design asks who opens it; a Linked card's
  title and subtitle work. **The issue round of 2026-12-30**
  (`docs/issue-review-2026-12-30.md`): a tab, card or page that cannot load
  says so, with "Try again", and nothing waits for good on a lost answer;
  a bulk change can CLEAR a property; an Advanced winning conditions card
  runs by days, weekdays or weeks, and takes numbers with a target;
  "Awaiting your endorsement" is the owner's and sponsor's; the Rituals
  view lists rituals; a remembered site that is gone is taken as none.
  WHAT PRODUCTION DOES. Install the app. v0.119.0's steps still stand if
  they are not done, its managed solution first; this release's managed
  solution holds the same tables.
  WHAT WENT OUT UNSEEN, for Ben to test in production: UAT-ACT-040 (the
  endorsement list), UAT-SET-058 (health questions), UAT-DOC-180 (edit
  access), UAT-ACT-038 (confidential actions). In part: UAT-SET-060 in
  Settings, an old rostered card's marks (UAT-RIT-121 step 7), the tip and
  the hold of UAT-RIT-122, "Copy link" of UAT-RIT-120, RIT-119, SET-056
  step 3, SET-059.
  THE WORKFLOW: green (run 53106954938); three assets,
  `LeanBoardApp_v0.121.0.zip`, `LeanBoardUtilitiesApp_v0.121.0.zip`,
  `LeanBoard_v0.121.0_managed.zip`, each opened; the managed solution reads
  0.121.0 and holds v0.119.0's two tables; the app is the tag's. Dev holds
  the tag's own build (its first push was refused with a 502, the second
  landed).
  v0.120.0 (2026-12-31, app-only, no schema; Utilities unchanged). Cut at
  Ben's word ("Yes, cut the release, then start on reliability"). WHAT IT
  CARRIED. **One Power BI sign-in for a board:** where two or more cards
  hold a Power BI report, the board opens with a "Sign in to Power BI"
  panel over one live report and the others wait; "I'm signed in" loads
  them, "Not now" loads them as before (`powerBiSignIn.ts`, UAT-RIT-112).
  Once a browser tab, never on a phone, and after two minutes with nobody
  there it counts as "Not now". **Two faults fixed:** a report's tile read
  "Not filled in this meeting"; on a narrow window an Embed card's preview
  covered its settings and Save (UAT-RIT-113).
  WHAT PRODUCTION DOES. Install the app. v0.119.0's steps still stand if
  they are not done, its managed solution first; this release's managed
  solution holds the same tables.
  WHAT WENT OUT UNSEEN: a real Power BI sign-in in the panel (dev has no
  real report). Claude saw the panel, both answers and the second visit on
  dev with a placeholder link; Ben has tested none of it.
  THE WORKFLOW: green; three assets, `LeanBoardApp_v0.120.0.zip`,
  `LeanBoardUtilitiesApp_v0.120.0.zip`, `LeanBoard_v0.120.0_managed.zip`,
  each opened; the managed solution reads 0.120.0 and holds v0.119.0's two
  tables; the app is the tag's and holds the panel. Dev holds the tag's
  own build.
  v0.119.0 (2026-12-31, SOLUTION-CARRYING: two tables,
  `ben_ltktemplatetask` and `ben_ltktemplatedoc`; Utilities unchanged).
  Cut at Ben's word ("Yes, cut the release"). WHAT IT CARRIED.
  **Approved documents move to a new template:** a controller's task, a
  folder the converter works in, LeanBoard's own comparison of the
  words, the owner's acceptance side by side, publishing with every
  column kept (UAT-DOC-167 to 174). **Help on the whole app:** Home,
  boards, every card, card settings, Documents, value drivers, nine
  Settings tabs, and phones. **59 faults fixed:** 17 found while writing
  the help, 35 of the 51 an independent review found, seven found on two
  walks of dev. The worst, all in production until now: opening a process
  map emptied it; a meeting's link opened the previous meeting; a shared
  card was blank on the board; a document step could publish a draft
  nobody had approved; a refused save of an action said nothing; a wide
  value driver tree hid the driver's fields.
  WHAT PEOPLE WILL NOTICE. A meeting locks 24 hours after its time (it
  was about 34). A card set to "Read only" now locks: it did nothing
  before. A value stream map has its line. A daily or shift meeting can
  be started up to 12 hours late and any other up to 7 days, recorded on
  the day it is held. Words typed in a meeting row's own columns are
  kept. A document step refuses when the document changed since it was
  opened. An archived organisation's name is refused. The finance import
  refuses "Volume, 2,000" typed with a bare comma.
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then install
  the app, then "Lock every older build": an older one still empties
  process maps. v0.117.0's and v0.118.0's steps still stand if they are
  not done; this solution holds their tables. Moving templates needs its
  own SharePoint columns and library (`docs/deploy-to-new-org.md`); until
  the library is exposed nothing of it shows. No REAL document goes
  through the converter before IT approves the AI models.
  WHAT WENT OUT UNSEEN: UAT-DOC-173; most cases with the connection off;
  text pasted from Word; two people ticking at one moment (UAT-ACT-035);
  a real phone; and the steps listed as not done in `docs/backlog.md`.
  Ben tested the template round and the connection test (UAT-ACT-036
  steps 1 and 2); Claude walked the rest on dev.
  THE WORKFLOW: green; three assets, `LeanBoardApp_v0.119.0.zip`,
  `LeanBoardUtilitiesApp_v0.119.0.zip`, `LeanBoard_v0.119.0_managed.zip`,
  each opened; the managed solution reads 0.119.0, holds the two new
  tables and carries the tag's app. Dev holds the tag's own build.
  v0.118.0 (2026-12-30, app-only, no schema): DMS Version and Title. Every
  check-in the app makes writes the version's number, with the words a
  person typed in brackets, and the file's name without its extension,
  into the document's columns first, so a Word quick part can show them
  (`checkInStamped`, `docs/versionStamp.ts`; UAT-DOC-163 to 165). Title
  and DMS Version left the property forms. The Document control health
  report lists a stamp that is not the document's version. A change
  published for readers is now ONE major version with its comment: it
  was a minor one and a second, wordless major the publish made (nine
  steps; found by the stamp in Ben's rename test). The write test reads
  the library's own version setting. PRODUCTION: v0.117.0's steps come
  first if they are not done; then create the `DMSVersion` site column,
  add it to the libraries and give it the Role "DMS Version"
  (`docs/deploy-to-new-org.md`). Without the column only Title is
  written. Documents that exist get theirs at their next version. NOT
  seen on dev: a refused stamp, a check-in made on the SharePoint site,
  and the steps other than check-in, approval, properties and rename.
  Skipping v0.117.0 is fine: this managed solution holds its tables;
  its steps after the import still stand. THE WORKFLOW: green; three
  assets, `LeanBoardApp_v0.118.0.zip`, `LeanBoardUtilitiesApp_v0.118.0.zip`,
  `LeanBoard_v0.118.0_managed.zip`, each opened; the managed solution
  reads 0.118.0 and carries the tag's app. Dev holds the tag's own build.
  v0.117.0 (2026-12-30, SOLUTION-CARRYING: one table, `ben_ltkplace`;
  `ben_placeid` on fifteen tables and on `ben_ltksitesettings`, with
  `ben_placessetat` there and `ben_departments` widened to 100 000; one
  key; Utilities unchanged. Cut at Ben's word ("Pass, cut the
  release."). NAMES THAT CAN BE REWORDED HAVE IDS, in `docs/backlog.md`.
  WHAT IT CARRIED. **An organisation is its id:** each company, site,
  department, area and team is a row of its own, records hold its id
  beside the name, and a rename is one row and one pass. The
  organisation tree and the action stamps hold ids too. An organisation
  with things in it is moved ("Move everything to…") or archived, asked
  first, and can be restored. A name nobody knows is listed for a person
  to answer ("It's now…", "Keep as a retired organisation"), never
  guessed. **Lists a person words have ids:** a metric's options, a
  roster's places, a rotation's topics; readings and set-ups follow a
  rewording. A Priorities or Gantt card's organisation and pillar are
  chosen from a list, shown as a tree. An initiative or a meeting that
  moves takes its open actions' stamps with it. **The Canvas keeps the
  cursor** when a field is left or saved.
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then install
  the app, then "Lock every older build". Then Settings → Organisation →
  "Set up organisation ids…", read what it says, Run: it stamps the open
  actions too. Then "Check for unknown organisations" and answer each.
  UNTIL THE SETUP HAS RUN no company, site, department, area or team
  can be renamed, moved or archived. No SharePoint step. Skipping
  v0.115.0 and v0.116.0 is fine: this holds their tables and keys.
  WHAT WENT OUT UNSEEN, at Ben's word: UAT-RIT-084 (a card focused by a
  rotation topic that was reworded or lost). The setup's counts and how
  long it takes were not noted on dev, and production holds far more
  rows.
  THE WORKFLOW: green, with the check that the managed solution carries
  the tag's app; three assets, `LeanBoardApp_v0.117.0.zip`,
  `LeanBoardUtilitiesApp_v0.117.0.zip`, `LeanBoard_v0.117.0_managed.zip`;
  the managed solution was opened and holds the new table, its key and
  its columns, and v0.115.0's and v0.116.0's tables. Dev held the tag's
  own build before the tag was pushed.
  v0.116.0 (2026-12-29, SOLUTION-CARRYING: one table,
  `ben_ltkcardopen` (who has which card open now, one short-lived row a
  window); Utilities unchanged. Cut at Ben's word ("Pass, cut the
  release."). TWO PEOPLE ON ONE CARD, in `docs/backlog.md`.
  WHAT IT CARRIED. **Nothing is lost when two people work on one card:**
  a card kept in one record, and an initiative, are saved by laying only
  what the person changed over the record as it stands; a Pareto's
  presses add up. **Another person's change shows on the open card**
  within a few seconds, never while something is half typed: every card
  kept in one record, the seven whose marks, readings or entries are
  rows, a card's actions, and the charter's linked fields. **Who else
  has the card open** is said by initials in its title line, grey after
  a minute idle, "2 here" on a phone. **The same words changed by two:**
  the later save stands and its writer is shown both, with "Keep mine"
  and "Use theirs". The looks go quicker with another there and slower
  when alone or idle, at the speeds Ben agreed.
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then install
  the app, then "Lock every older build": an older build writes a card
  whole and would still replace another person's work. No SharePoint
  step. Skipping v0.115.0 is fine: this holds its table, columns and
  keys; look that those five keys read Active.
  WHAT WENT OUT UNSEEN: the eight tests passed on dev with two windows
  of ONE account, so a different person's initials and name, on the card
  and in the notice, are not seen hosted. Of UAT-RIT-079 the steps on
  grey initials, leaving, a window closed outright and a phone were not
  recorded as reached. "Others cannot see you here", said when the store
  refuses this window's row, was added after the round was pushed: it
  has a test in the suite and nobody has seen it on a screen.
  THE WORKFLOW: green, with the check that the managed solution carries
  the tag's app; three assets, `LeanBoardApp_v0.116.0.zip`,
  `LeanBoardUtilitiesApp_v0.116.0.zip`, `LeanBoard_v0.116.0_managed.zip`;
  the managed solution was opened and holds the new table and the rights
  to it (create, read, write, delete), and v0.115.0's table and keys.
  Dev held the tag's own build before the tag was pushed.
  v0.115.0 (2026-12-29, SOLUTION-CARRYING: one table,
  `ben_ltkactionperson` (who is on which action); two columns,
  `ben_meetingkey` on `ben_ltkboardinstance` and `ben_rowkey` on
  `ben_ltkcarddata`; five keys; Utilities unchanged. Held at Ben's word
  the same day and cut at his word ("Cut a release"). TWO PIECES OF
  WORK, both in `docs/backlog.md`.
  WHAT IT CARRIED. **The data review's step 2:** the database refuses a
  second record of one meeting and the second person is given the
  first one's; doubles made before are shown, marked "Second record",
  and nothing is deleted; a move onto a day that has its own meeting is
  looked at; a person's actions are looked up by a table and not
  searched for in long text; a board's and an initiative's actions have
  a key; a recorded meeting's row shows its own time. **The end to end
  review, groups A and B:** the hub's reads go together; a meeting's
  cards are made and closed together, and an old meeting closes behind
  the board; one save an edit, and a save as the app is put away;
  Documents opens with one list and keeps the reader's place, and its
  task list opens at once; a document-only link asks for fewer columns;
  a load readout on the hub and boards, super admins only; a phone's
  filters are one line; the complete circle has a bigger touch area; by
  touch a card is held, then dragged; cards and register rows open by
  keyboard; "Raise and add another" and quick due dates; an action
  opened from a card goes back to the card's list or form, its words
  kept; and on a phone the hub's tabs stand on two rows, every tab on
  show (Ben, during test 8).
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then install
  the app, then look that the five new keys read Active (Power
  Apps, the table, Keys: two on `ben_ltkaction`, one each on
  `ben_ltkactionperson`, `ben_ltkboardinstance` and `ben_ltkcarddata`), then "Lock every older build": an older build writes
  neither the meeting's key nor who is on an action. No SharePoint
  step. The table of who is on which action fills itself, for each
  person at their first visit. Skipping v0.114.0 is fine: this holds it.
  WHAT WENT OUT UNSEEN, at Ben's word: two old records of one meeting in
  the schedule (UAT-RIT-069); an old meeting closing behind the board
  (UAT-RIT-072); actions by finger, the circle and hold then drag
  (UAT-ACT-032), never seen on a touch screen by anyone. Also not seen
  hosted: two DIFFERENT people starting one meeting (UAT-RIT-065; two
  windows of one account passed); an action a person only supports, and
  a list from a second account; raising in a row on a problem and on a
  priority; back to the list on Skills matrix, Benefit and effort,
  Fault tree, Risk matrix and Heatmap.
  MEASURED ON DEV, the first hosted figures: Home 0.4 s, a ritual's
  board 0.6 s.
  THE WORKFLOW: green, with the check that the managed solution carries
  the tag's app; three assets, `LeanBoardApp_v0.115.0.zip`,
  `LeanBoardUtilitiesApp_v0.115.0.zip`, `LeanBoard_v0.115.0_managed.zip`;
  the managed solution was opened and holds the table, both columns and
  the five keys. Dev held the tag's own build before the tag was pushed;
  the first push to it was refused by Microsoft's service (502, exit 0)
  and the second went in.
  v0.114.0 (2026-12-29, SOLUTION-CARRYING: one column WIDENED,
  `ben_manifestjson` on `ben_ltkboardinstance`, 100,000 to 1,048,576
  characters; no new column or table; Utilities unchanged. Cut at Ben's
  word ("Cut the release, then start step 2"). FROM THE END TO END
  REVIEWS OF 2026-12-25 AND 2026-12-29, all in `docs/backlog.md`.
  WHAT IT CARRIED. **Work that could be lost** (items 1 to 6 and 14):
  one tick on the hub writes the one action and not the whole list; a
  removed date stays removed; a refused save is said, with "Try again";
  quick taps on a mark keep the last; a process map that was left no
  longer hears Delete; "Show only approved" on the register's export
  and the bulk change; the hub's rows keep their height. **Boards keep
  the columns they were set** (finding A): only a board under 600 px
  lists. **Every hub tab looks for changes** when it is pressed or come
  back to, and updates in place (finding B, `keepFresh`). **The data
  review's step 1:** a board reads one meeting's cards, not every
  meeting's; the settings rows are read once for every screen; metrics
  are read together; a meeting a colleague has started is opened, not
  made twice; a refused layout save is said; a large layout is kept at
  close. The bundle's size ceilings are gone (Ben).
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then install
  the app, then "Lock every older build" in Settings → the release
  policy: an older bundle still re-saves a whole list of actions. No
  SharePoint step.
  WHAT WENT OUT UNSEEN, at Ben's word ("Test in prod"): TWO PEOPLE
  STARTING ONE MEETING (UAT-RIT-065), seen only in the harness. Two
  presses within the same second or so still make two records, until
  step 2's key. Also not seen hosted: a card's words with the network
  off (UAT-RIT-062 step 4); the export's INCOMPLETE line; an approval
  noticed by the Documents tab through the library's date; a layout
  longer than 100,000 characters at close.
  THE WORKFLOW: green, with the check that the managed solution carries
  the tag's app; three assets, `LeanBoardApp_v0.114.0.zip`,
  `LeanBoardUtilitiesApp_v0.114.0.zip`, `LeanBoard_v0.114.0_managed.zip`;
  Dev held the tag's own build ("push-gate: OK — dist is v0.114.0")
  before the tag was pushed.
  FOUND THE SAME DAY, AFTER THE TAG, so in this release: the look for a
  meeting already started compares the MINUTE, and a day's check-in
  shares the day's record. One person starting the meeting and another,
  from a board read before that, starting the check-in still make two.
  v0.113.0 (2026-12-24, SOLUTION-CARRYING: three columns,
  `ben_plan` on `ben_ltkuserprefs`, `ben_sitesjson` on
  `ben_ltkinitiativetemplate` and `ben_sitenamesjson` on
  `ben_ltkpillar`; Utilities unchanged. FOUR PIECES OF WORK, cut at
  Ben's word ("Test in prod, cut the release"): THE HUB'S ACTIONS TAB
  (the add line writes an Action with a due date; the hub's rows are
  the boards' rows), THE PERSONAL PLAN ("My plan", GTD's four lists,
  each person's own contexts, a "not before" day), THE ISSUE REVIEW OF
  2026-12-24, `docs/issue-review-2026-12-24.md` (18 reports: fifteen
  built, one built and tested the day before, one answered again, none
  declined), and ONE POWER BI SIGN-IN FOR A BOARD.
  WHAT IT CARRIED. **The white area under the app:** a page-level
  dialog host stood a whole window high under every screen, since
  2026-09-16; it takes no room now (issues 2, 3, 9). **The admin
  table:** an Actions filter and a search that reads actions; a ticked
  set has one button and a menu: Move, Close, and Close and copy to
  another initiative, which closes each original as done with a
  comment and opens a copy with its people, parts and comments (issues
  16, 4, 6, 15); a search list's options no longer run over each other
  (issue 5). **Rituals and boards:** a meeting's board has one ⋮, in
  its toolbar, with "Edit meeting" for those who manage the ritual and
  a link that is the ritual's own (issue 1; the ⋮ moved and the link
  changed at Ben's word during test 4); an Advanced winning conditions
  card says when its areas are another site's and takes its board's on
  a press (issue 7). **Priorities:** "Complete…" is a header button
  (issue 18); A SITE'S OWN NAMES FOR THE PILLARS, by one display rule,
  named in "Site names for pillars…" by the site's admin (issue 13,
  built in this round over the recommendation to make it a piece of
  its own). **Improvement:** a link to a view of the tab (issue 12); a
  template offered at some sites only, by one rule (issue 10).
  **Documents:** a record's properties edited by a controller, singly
  and in bulk, or by its owner where SharePoint lets them (issue 8); a
  controller's own ingestion tasks first (issue 11). **Embeds:** the
  Power BI frames nobody has opened reload once when a person first
  leaves a Power BI card, "⟳ Reload Power BI reports" in a board's ⋮,
  and a card's own ⟳ works on a host's frame.
  WHAT PRODUCTION DOES. Import the managed solution FIRST, then
  install the app, then "Lock every older build" in Settings → the
  release policy: an older bundle saves a template without its sites.
  No SharePoint step.
  WHAT WENT OUT UNSEEN, at Ben's word ("Test in prod", three times).
  (1) ISSUE 8, a record's properties: NOTHING of it has been seen by
  anyone. Test it on ONE record before bulk change is used: the entry
  on a record's ⋮, the save, that the record still reads Approved, and
  a new published version in its history. (2) ISSUE 11, the ingestion
  tasks popup, rebuilt and never seen: the button's count, the three
  groups, a task opened from each. (3) THE POWER BI RELOAD: never seen
  with a Power BI frame or a sign-in; from a browser closed and
  reopened, sign in on one card, go back to the board, and read the
  other tiles. Also not tested, for want of a second account or a
  phone: a participant on a meeting's board, an owner who is no admin,
  a site admin naming pillars, a second person opening a view link,
  the owner's road on a record, "Complete…" and the meeting's ⋮ on a
  phone, a site renamed in Organisation carrying into templates and
  pillar names, and a site's names carried at a year change. SV's own
  machine, where reports 2 and 3 of the white area came from, is not
  tested: for those the cause is very likely this, not proven.
  WHAT IT REVERSED, each said to Ben. The copy-link of a meeting no
  longer follows the selected occurrence (his word at test 4). A
  record is no longer evidence nobody can re-file. I had written in
  CLAUDE.md that the white area's cause was unknown and the app's
  layout could not draw it, and had answered the squeezed search list
  Resolved in v0.112.0 after mending a different list: both corrected.
  The rules it left are in CLAUDE.md: the personal plan, the admin
  table, "Three doors of 2026-12-24", the pillar's name for a person
  to see, where a template is offered, the 2026-12-24 lines under
  Documents and Issues, and the Power BI line under "Things the
  browser will not tell you". The answers for the reporters:
  `docs/issue-resolutions-2026-12-24.csv`. UAT delta since v0.112.0:
  280 cases, 68 source files. THE WORKFLOW: Release run 51557662181
  green, with its own check that the managed solution carries the
  tag's app; three assets — `LeanBoardApp_v0.113.0.zip`,
  `LeanBoardUtilitiesApp_v0.113.0.zip`, `LeanBoard_v0.113.0_managed.zip`;
  Dev held the tag's own build ("push-gate: OK — dist is v0.113.0")
  before the tag was pushed.)
  v0.112.0 (2026-12-22, app-only, no schema; Utilities unchanged.
  THREE PIECES OF WORK, cut at Ben's word ("Pass, cut the release"):
  THE ISSUE REVIEW OF 2026-12-22, `docs/issue-review-2026-12-22.md` (7
  reports: six built, one deferred with a record added), FINDING A
  PERSON by any words of their name, and A LINK THAT OPENS ONE ACTION.
  WHAT IT CARRIED. **Tiles and metrics:** every tile chart runs over
  the calendar year in view, each reading at its own date, with green
  and red zones that step where the plan changes (5; the edge-to-edge
  sparkline is deleted); a priority's tile has a line of figures under
  each chart, the latest reading and the plan (1); "Update values"
  under a chart span opens on the months its chart shows (4: the rule
  of 2026-12-21 opened it on its last page, and was wrong for a span
  that fits one page); a picklist's options are put in order by a grip
  (7). **Problems and actions:** a Problems card that names categories
  offers only those in its popup; an action raised under a problem
  keeps its board and shows on the board's Actions card, older ones
  found and mended as they are read (2). **Lists:** an option of a
  type-ahead list no longer shrinks, so a two-line name does not run
  over the next (6, found on the admin table's "Move n actions to…").
  **Issue reports:** a report carries where the app sits in the window
  (`inView`, `page`, `screen`), and the page no longer overscrolls (3).
  **People:** typed text finds a person by any words of their name, in
  any order, across twenty-two pickers and the directory search
  (`shared/schema/personMatch.ts`). **Links:** launch parameter
  `ltkaction` opens LeanBoard at one action, where it lives, in its
  dialog; both of LeanBoard's messages about an action carry it, where
  they carried the board's. `docs/canvas-app-actions-powerfx.txt` is
  the Power Fx for Ben's canvas app. PROD: install the app, then lock
  older builds. Nothing to set. The canvas app's `LeanBoardBase` needs
  production's own environment and app ids, and its link works there
  only from this release. PEOPLE WILL NOTICE: tile charts look
  different, with empty months ahead and a line that may start part-way
  across; figures under the charts on a priority's tile; a grip on a
  picklist's options; a message about an action opens the action; a
  name typed either way round finds the person; the report form's grey
  line names the window's layout. DIFFERS FROM WHAT BEN DECIDED, told
  to him at the head of the test walk: two columns of the options
  editor narrowed for the grip; a planned number metric never read
  draws its zones, not a "No data" chip; nothing under a chip; the
  charts of one row now sit level. SEEN BY BEN ON DEV: the people
  search ("Pass", build `v0.111.0-2-gb4969923`) and the round's eight
  tests, all Pass at the first run (build `v0.111.0-19-g80fbf1a4`), the
  eighth being the action link. WENT OUT UNSEEN, and recorded as
  unseen: ISSUE 3 IS NOT FIXED AND IS NOT CLAIMED FIXED — the white
  lower half of the screen was not reproduced, its cause is not proven,
  and the scroll guard cannot be tested; the issue is Deferred,
  awaiting the three new lines in the next report of it. A confidential
  action's link opened by someone not party to it, and a second person
  opening a message's link (no second account on dev). Which steps of
  tests 3 and 6 Ben reached (he was asked to name what he could not
  set up, and named nothing). The Power Fx in the text file has never
  been run. Dragging a grip by touch. KNOWN LIMIT: a daily or shift
  metric's tile chart holds the last six months of readings only, the
  reach of its read; not widened without a measurement in production.
  REVERSES Ben's choice of 2026-12-21 that tiles keep the latest twelve
  readings, flagged to him at triage. FOUND WHILE BUILDING AND FIXED BEFORE ANY PUSH: the action
  link's first build gave it a route of its own and took the shell 0.2
  kB over its ceiling; it is held for the hub like every launch link.
  The rules it left are in CLAUDE.md: Finding a person, the `actionUrl`
  line of the lessons ledger, and the 2026-12-22 lines under Shared UI,
  Problems and Issues. The answers for the reporters:
  `docs/issue-resolutions-2026-12-22.csv`. UAT delta since v0.111.0:
  197 cases, 54 source files. THE WORKFLOW: Release run 51007033261
  green; three assets — `LeanBoardApp_v0.112.0.zip`,
  `LeanBoardUtilitiesApp_v0.112.0.zip`, `LeanBoard_v0.112.0_managed.zip`;
  Dev held the tag's own build ("push-gate: OK — dist is v0.112.0")
  before the tag was pushed.)
  v0.111.0 (2026-12-21, SOLUTION-CARRYING: one column,
  `ben_linkrequestsjson` on `ben_ltkinitiative`; Utilities unchanged.
  TWO PIECES OF WORK, cut at Ben's word ("Pass, cut the release"): THE
  ADVANCED WINNING CONDITIONS CARD, `docs/advanced-conditions-plan-2026-12-21.md`,
  and THE ISSUE REVIEW OF 2026-12-21, `docs/issue-review-2026-12-21.md`
  (12 reports: one closed by Ben as already in the app, eleven built).
  WHAT IT CARRIED. **A new card, "Advanced winning conditions":**
  several areas on one card, a row for each roster, conditions over a
  narrow run of days with up to four states, capture fields for the
  chosen day or shift (carried or blank each day, by field), the crew
  on shift worked out, never stored; today's winning conditions card is
  untouched. **A new card, "Capture list" (issue 1):** a running list,
  newest first, each entry dated and stored as its own row of the dated
  series, so it has no size limit; a limit on what shows, "All entries"
  with a search; the Capture card is untouched. **Metrics:** a good/bad
  reading entered in the grid no longer reads "No data" on tiles, rows
  and status (6, the defect); a state is chosen from a drop-down and
  saved at once (6); a stored value that is not a reading of the metric
  as it is tracked now is never drawn or counted; an option's label is
  32 characters (5, Ben over the recommendation); a metric's name takes
  two lines on a tile (9); a state metric's TILE is a stepped line
  through its options' bands, no word (Ben, at test 4, over the
  recommendation); the values grid has its own "?" (cluster C); a
  priority may carry an optional chart span, set in Edit objectives and
  seen by everyone (8). **Documents:** a refused publish is said with
  SharePoint's reason and can be tried again; "Approved here, not
  published in SharePoint" shows on the document with "Publish now" and
  in the health check (3); Edit properties clears a field the person
  emptied (4). **The shell:** Home beside Back on an initiative's board
  (10). **Priorities and Improvement:** ASK TO LINK, with approval (12)
  — a person who may not link an initiative to a priority asks, and
  those who manage the priority's organisation approve or decline;
  partly reverses the 2026-11-06 ban on linking upward. THE ADMIN TABLE
  (2, 11): a year's priorities and initiatives for a site or super
  admin, each cell opening that thing's own editor, an initiative's
  actions listed, ticked (one or all) and moved as a set, an action
  opened in its own dialog, "Close initiative…". PROD: import the
  managed solution FIRST (the new column), then install the app, then
  lock older builds — an older bundle saves an initiative without the
  requests column's guard. Nothing to set. PEOPLE WILL NOTICE: two new
  card types in the picker; a good/bad or picklist metric's tile is a
  line, not a word; Home on an initiative's board; "Admin table…" in
  the ⋮ of Priorities and Improvement for admins; an emptied field in
  Edit properties is now cleared. SEEN BY BEN ON DEV: the card's twelve
  tests (1 and 11 on a second run), and the round's tests 1 to 10 and
  13 to 16 (3 and 14 on a second run after a fix; 15 with three
  additions he asked for). WENT OUT UNSEEN, and recorded as unseen:
  tests 11 and 12 of the round — ASK TO LINK AND ITS APPROVAL have never
  run against Dataverse ("Test in prod", Ben; `askToLink`,
  `withdrawAsk`, `decideLink` write the new column); the "Publish again"
  in a step's own dialog, and WHY the reported document's approval was
  refused (no refusal came back; the first one in production shows
  SharePoint's reason, and it returns to Ben if it points at the app's
  publish); two people adding a Capture list entry at once; a Capture
  list at a closed meeting from before the list existed; the Home
  button on a narrow window; the admin table as a site admin, if not
  read through View as; the Advanced card's hold on a touch screen, a
  real phone, two people at once. FOUND IN THE WALK AND FIXED: the
  metric drawn as its first state from an old number (test 1); the help
  list over the grid's markers (3); THE OWNER COULD NOT BE CHANGED FROM
  THE ADMIN TABLE AT ALL (14: its field box lay over the picker's dialog
  and dropped the choice; the UAT case had said it saved, unpressed); a
  move saving each action from the copy held when it was ticked (15).
  The rules it left are in CLAUDE.md: the Advanced card, the Capture
  list, the top bar's way out, ASKING TO LINK, the admin table, and the
  2026-12-21 lines under Documents and Shared UI. The answers for the
  reporters: `docs/issue-resolutions-2026-12-21.csv`. THE WORKFLOW:
  Release run 50768227717 green; three assets —
  `LeanBoardApp_v0.111.0.zip`, `LeanBoardUtilitiesApp_v0.111.0.zip`,
  `LeanBoard_v0.111.0_managed.zip`; Dev held the tag's own build
  ("push-gate: OK — dist is v0.111.0") before the tag was pushed.)
  v0.110.0 (2026-12-19, app-only, no schema; Utilities unchanged: THE
  ISSUE REVIEW OF 2026-12-17, `docs/issue-review-2026-12-17.md`, cut at
  Ben's word ("Cut the release") — the FIRST round run by the revised
  instructions (`docs/issue-review-prompt.md`, 2026-12-18): 17 issues,
  one on the fix track, thirteen design items each decided once, two
  put on hold by Ben to ask their reporters (10, edits made in Word
  lost at check-in; 2, "archived" initiatives in the link picker); all
  six tranches built first and ONE test walk after them, as he asked.
  WHAT IT CARRIED. **Documents:** "Show only approved" means HAS AN
  APPROVED VERSION IN FORCE — an approved document under revision stays
  listed for the people with draft rights, marked "revision of v2.0",
  and the viewer tells a person shown such a draft which version is in
  force, with one press to it for owners and controllers (15); a
  records library is offered in "＋ Add document" to whoever SharePoint
  lets add there, and a record lands PUBLISHED, Approved and effective
  today (12); "View as user" shows Documents as a reader has it, display
  only (11); the health check leaves out a "no value" finding that is
  true of every document and says so in one line, and its CSV names
  each file's kind (13); a controller is ALWAYS an owner/approver —
  the box is locked, and the Members dialog refuses the removal (14);
  the folder tree's arrows read as arrows (16). **Actions:** a press of
  the complete circle is undone exactly, and offered ("Completed.
  Undo") (1); an action that needs support shows a chip in the site's
  Flagged colour (8); the Who boxes on an initiative's board carry each
  person's role (9). **Priorities and Improvement:** a priority's
  "Updates" tab (it was "Commentary", for the primary initiative alone)
  covers every initiative's latest update and what was lately said on
  its actions, read only when opened (6, 7); "Duplicate…" on an
  initiative opens the create form filled in (3, 4, 5). **A MESSAGE IS
  NEVER SENT BY ITSELF (17):** eleven places that sent a Teams card as
  a side effect now OFFER it — "Send on Teams", "Send by email", "Don't
  tell them" — and a step that hands work to someone must be answered
  before its dialog closes; this REVERSES the hand-over rule of
  2026-11-26, at Ben's own direction; `tools/tell-gate.mjs` keeps it.
  PROD: install the app, then lock older builds; nothing to import,
  nothing to set. PEOPLE WILL NOTICE: no Teams card arrives on Submit
  for review or any other hand-over unless the sender presses a
  button; the Commentary tab is named Updates; the dot returns once on
  a priority's "?" (the popup gained two callouts). SEEN BY BEN ON DEV:
  tests 1 to 13 and 14 — the folder arrows, the health check, the
  controller tick, View as, the approved filter and the viewer's line,
  the undo, the chip, the roles, the Updates tab, Duplicate, a record
  added and published (the probe the build could not run), a document
  hand-over answered by email with no Teams card. WENT OUT UNSEEN, and
  recorded as unseen: test 15 — the Issues desk's reply and status
  change asking how to tell the reporter, a UAT run's panel ("Test in
  production", Ben); the answers import's choice of Teams, email or
  nobody; in test 14, a reviewer let in and a tag proposal answered
  (he passed the test without saying which parts he reached); a
  reviewer who is neither owner nor controller getting the viewer's
  line without its link; a shared action's last part undone; a person
  already left as "controller, not owner/approver"; a record added in
  PRODUCTION's records library, whose settings may differ from dev's.
  The rules it left are in CLAUDE.md: "Telling people", and the
  2026-12-17 lines under Documents, Actions and Priorities. THE
  WORKFLOW: Release run 50389789823 green; three assets —
  `LeanBoardApp_v0.110.0.zip`, `LeanBoardUtilitiesApp_v0.110.0.zip`,
  `LeanBoard_v0.110.0_managed.zip`; Dev held the tag's own build
  ("push-gate: OK — dist is v0.110.0") before the tag was pushed. The
  answers for the reporters: `docs/issue-resolutions-2026-12-17.csv`.)
  v0.109.0 (2026-12-18, SOLUTION-CARRYING: two columns,
  `ben_helpwords` on `ben_ltksitesettings` and `ben_helpseen` on
  `ben_ltkuserprefs`, no new table; Utilities unchanged: HELP CALLOUTS,
  STAGES 3 AND 4 of `docs/help-callouts-plan-2026-12-17.md`, cut at
  Ben's word ("I did the view as check, all OK, cut the release") —
  each stage walked item by item, built, pushed to dev and test-walked
  by him. WHAT IT CARRIED. **The dot (stage 4):** a small dot on Help,
  and on a popup's "?", on every screen where this person has not
  opened help, in the app's own colour; gone once opened; back only
  when a screen GAINS a callout; it costs no read (the home screen
  hands the record over from the preferences row it already reads).
  **The app's own words (stage 3):** Settings → Help, for super admins
  — the ten screens with each one's link, own-word count and count of
  use; one screen's callouts with the shipped words beside a box for
  the app's own heading and one for its own sentences; a search across
  every screen; "Use the shipped words"; a note where the shipped words
  have changed since an override was written, cleared by "Keep my
  words"; the writing standard as a quiet note that never stops a save.
  ONE SET FOR THE WHOLE APP. A heading read off a control stays the
  control's own; an override of a shared piece's callout changes it on
  every screen that draws the piece. **Links:** one for each screen and
  one for every screen without its own, https only, shown as "More
  about this screen" at the foot of the help list (beside "Close help"
  in a narrow window), opened in a new browser tab. **The count of
  use:** how many people have opened help on each screen, of the people
  on the roster; a person counts once a screen; no names. NOTHING OF IT
  LOADS AT START: help reads the app's own words once, the first time
  it is pressed (one column of one row, two seconds at most); the
  editor is a chunk of its own (about 10.6 kB) loaded with its tab; the
  shell stands at 26,891 of a 27,669-byte ceiling. A LIMIT FOUND AND
  REMOVED: stage 4 had kept each person's record inside
  `ben_preferences`, a 4,000-character box every area shares; it now
  has a column of its own, and what dev kept the old way is still read
  (production never had the old form: stage 4 was not released before
  this). PROD: import the managed solution FIRST, then install the
  app, then lock older builds; nothing to set up — help is as shipped
  until a super admin opens Settings → Help. NOT IN IT: own words for
  each company or each site; editing a callout in place on its screen;
  names behind the count; phones; meeting boards; the inside of a
  board's cards. WENT OUT UNSEEN, and recorded as unseen: two super
  admins saving at the same moment (dev has one account; unit-tested);
  an override going stale (needs a later build whose shipped words
  changed; unit-tested, and seen in the harness with a seeded mark);
  the dot returning when a screen gains a callout (the same); the dot
  in a site's brand colour; a tablet's touch. SEEN BY BEN: stage 4's
  two tests, stage 3's five tests, and "View as" a plain user (no Help
  tab in Settings; the app's own words shown). Decided in the build and
  told to him with the tests, not walked: "Keep my words"; the count's
  "of how many" is the roster; a callout's number in the editor is its
  place in the words, which can differ from its marker's number on a
  screen where some things are absent. THE WORKFLOW: Release run
  50183547701 green; three assets — `LeanBoardApp_v0.109.0.zip`,
  `LeanBoardUtilitiesApp_v0.109.0.zip`, `LeanBoard_v0.109.0_managed.zip`;
  Dev held the tag's own build ("push-gate: OK — dist is v0.109.0")
  before the tag was pushed. I did not open the managed zip to read
  the two columns in it: the deploy log shows both created in
  LeanToolKitData, and the workflow's own check passed.)
  v0.108.0 (2026-12-17, app-only, no schema; Utilities unchanged: HELP
  CALLOUTS ON THE LIVE SCREEN, stages 0, 1 and 2 of
  `docs/help-callouts-plan-2026-12-17.md`, cut at Ben's word ("release
  now, then we'll complete the remaining stages") — each stage walked
  item by item, built, pushed to dev and test-walked by him. WHAT IT
  CARRIED: **Help** in the app's top bar, left of Add action, live on a
  screen that has callouts and greyed elsewhere; a **"?"** in the
  header of anything that covers the top bar (a priority's popup, the
  executive summary, the popups for adding and pulling a priority, a
  new initiative, Edit details, Add metric); the "?" key for both.
  Pressed, the screen is held still under a light veil, a numbered
  marker sits on each thing that is on the screen, and one list says
  what each is — pointing at a marker, a thing or a line lights all
  three; under 900 px a bubble on a press; closed only by Escape, the
  button again or ✕. TEN SURFACES: the Priorities matrix with its
  decision zone, a priority (its header and all eight tabs, the whole
  action card in its three views), adding a priority, pulling one, the
  executive summary, the Improvement list in its three views, a new
  initiative, Edit details, the Add metric popup, an initiative's
  board. 206 callouts written, 267 placed; the words follow ASD-STE100's
  testable rules (196 of 196 pass). NOTHING OF HELP LOADS UNTIL IT IS
  PRESSED: the engine (13 kB) and one tab's words (12 or 20 kB) are
  fetched on the first press; no Dataverse read; the shell grew 1.6 kB
  to 26,660 of a 27,669-byte ceiling. PROD: install the app, then lock
  older builds; nothing to import, nothing to set. NOT IN IT: a
  company's own words and each screen's link (stage 3, one table), the
  dot on Help (stage 4), phones, meeting boards, the inside of a board's
  cards. WENT OUT UNSEEN, and recorded as unseen: a tablet's touch; the
  list changing sides when its marker lies under it; Health check's
  callout; any of it as a person who cannot manage an organisation
  (asked for in two tests and not singled out in his answers). The
  rules it left are in CLAUDE.md, "Help callouts"; the lesson — a
  scripted click does not show a person can reach a button — stands at
  its head: I sent the executive summary's help to the top bar, which
  the summary covers, and reported it seen. THE WORKFLOW: Release run
  49930847279 green; three assets — `LeanBoardApp_v0.108.0.zip`,
  `LeanBoardUtilitiesApp_v0.108.0.zip`, `LeanBoard_v0.108.0_managed.zip`;
  Dev held the tag's own build ("push-gate: OK — dist is v0.108.0")
  before the tag was pushed.)
  v0.107.0 (2026-12-16, SOLUTION-CARRYING: two tables,
  `ben_ltkmessage` and `ben_ltkmessagemark`; `ben_kind` and
  `ben_problemjson` on `ben_ltkinitiative`; `ben_problemorder` on
  `ben_ltksitesettings`; Utilities unchanged: PIECES 2, 3 AND 4 of the
  cards proposal, `docs/cards-proposal-2026-12-15.md`, cut as ONE
  release at Ben's word — each piece walked item by item, built in
  stages, each stage pushed to dev and test-walked. WHAT IT CARRIED:
  (1) **the Metrics card on a meeting board** (piece 2): the ONE
  Metrics card takes its list from where it is mounted — the
  initiative's on an initiative board, the card's own on a meeting
  board, set under "Card specific" in the card's setup; a metric typed
  there or picked from the value driver tree by one Add a row; a past
  meeting shows it as at its own date. (2) **problems** (piece 3): a
  problem is a ROW OF `ben_ltkinitiative` marked `ben_kind = "problem"`
  with fixed fields in `ben_problemjson`, which `listInitiatives`
  leaves out, so none of the readers of initiatives sees one until it
  is made one; the Problems card (the paper board's columns, each
  organisation's own order and backlog, on hold standing in the
  backlog, filters under "Card specific", Past problems, a picture);
  actions under containment and countermeasure, the link kept on the
  problem; closing with open actions asks; a flag up the organisation
  tree one level at a time, acknowledged in one tap; assigning down to
  any organisation beneath, with the shared message panel; "Make this
  a problem…" on an action and "Make this an initiative…" on a
  problem, the same record growing through the one create road
  (`improvement/createSubmit.ts`). (3) **cascaded messages** (piece
  4): a message is one row, however far it travels; what happens to it
  at an organisation — sent, signed off, a question, an answer — is a
  MARK, rows only ever added and folded in time order, so two
  sign-offs in the same minute never overwrite each other; "Send
  down…" by the app's one tick tree, a first send opening on everyone;
  the Messages card, a row a message and a column for each
  organisation one level down, a cell counting its branch; sign-off in
  one tap for the board's own organisation and the team on shift, and
  by the circle in the list behind a cell, recorded "by X for Y";
  overdue for a rostered team only once it has worked a shift since
  the message started; the state colours from the site palette; one
  thread of questions and feedback, read by everyone the message
  reached, an entry its writer's to edit and delete; a change of a
  signed message's words asks whether to keep the sign-offs; Past
  messages; a picture. (4) **found on the way and fixed for both
  cards:** the popups' footers are pinned by the app's own rule
  (`.app-modal-pinned`), which I had not looked for; where a board
  stands is one function (`store/boardPlace.ts`); one site's tree is a
  narrow cached read (`store/siteTree.ts`). PRODUCTION: import the
  managed solution FIRST; install the app; "Lock every older build" —
  an older build lists every PROBLEM among the initiatives, because
  only the new build's read leaves them out. THEN: Settings →
  Improvement → "Problem categories" (five to start: Safety, Quality,
  Delivery, Cost, People); add "Problems", "Messages" (under Rituals)
  and "Metrics" to the boards that want them; give teams and areas
  their owners in Organisation, since a sign-off says "for" them and
  a send tells them. WENT OUT UNSEEN, and recorded as unseen, not as
  tested: **piece 4, stage C, test 2 — Ben: "Test in prod"** —
  overdue on real rosters, the one-tap button following the team on
  shift, the popup's "Sign off for…", the palette colour; anything
  needing a SECOND PERSON (dev has one): no ⋮ on another person's
  thread entry, the "for" in a sign-off, the message panel after a
  send or an assign (it never addresses the sender) and a message
  actually sent from it, two people writing or signing at once; an
  action that needs endorsing closed with its problem; a site admin's
  or a plain user's view of any of it; a phone. KNOWN AND LEFT: a
  problem's number can be given twice when two are raised at one site
  in the same instant; a problem's number shows in an action's popup
  and not on action rows; Past problems shows no closing day for one
  that became an initiative; the last sign-off on an overdue message
  takes its row off the card at once; a message 90 days past its due
  date leaves every card, and Past messages reads one year back for
  messages sent from above.)
  v0.106.0 (2026-12-15, SOLUTION-CARRYING: `ben_teams` on
  `ben_ltksitesettings`, `ben_team` on `ben_ltkpeople`, `ben_area` and
  `ben_team` on `ben_ltkboard`; Utilities unchanged — it shares two
  files with the app and neither changed: PIECE 1 of the cards
  proposal, `docs/cards-proposal-2026-12-15.md` — the TEAM level, its
  people and its roster — built in stages 0 to 4d, each test-walked on
  dev. WHAT IT CARRIED: (1) **a fifth level, the team**, under an area
  always; an organisation's address is written and read in ONE module
  (`shared/schema/orgAddress.ts`, `tools/org-key-gate.mjs`); teams are
  stored beside the tree (`ben_teams`), so the tree keeps the shape
  every build reads and the SharePoint Organisation term set never
  receives one; a team carries owners. (2) **a team takes a roster**:
  a pattern has an identity (`patternIdAt`) and its "Crews" are its
  PLACES; each pattern's grid of teams in Site cadence, areas down and
  places across, with gaps shown. (3) **a person's team** replaces the
  crew pick, in Users, the add-person row and My profile. (4) **a
  rostered meeting FOLLOWS its site's pattern** — refreshed where a
  board is read (`store/boards.ts` `followingRoster`), so a change in
  Settings reaches every meeting. (5) **membership decides whose an
  occurrence is**: a participant's place is their team's, worked out at
  the same read; the wizard's crew select is one tick, "Every
  occurrence". (6) **a board can be one team's own** and then runs on
  its team's shifts; the board row records its area and team. (7)
  **the teams on a meeting's roster attend** by one tick, their members
  worked out at the read and never saved into the meeting; the wizard
  says what a meeting covers. (8) **the words**: a place on shift by
  its own name; "＋ Cascade to reports…"; "Down to area"; "Owned by my
  organisations". TWO FAULTS CLOSED ON THE WAY, neither reported: the
  settings section strip re-wrapped Site cadence and Health checks
  every 150 ms (there since v0.91.0: a dropdown closed as it opened, a
  press was lost, a box lost the cursor), and a renamed department or
  area did not reach a meeting's settings (boards now follow renames,
  settings and columns, through one ordered log with the people).
  WHAT EXISTING DATA DOES AT RELEASE: a rostered meeting whose pattern
  text is one of its site's patterns takes that pattern's places and
  base date at the first read — its crew names change if the site's
  places were renamed; crews picked by hand on a meeting's participants
  are ignored, so those people see EVERY occurrence until they are put
  in a team; a person's old Crew pick is no longer shown or read.
  PRODUCTION: import the managed solution FIRST; install the app;
  "Lock every older build" — it matters more than usual: an older build
  that saves Site cadence writes the patterns back without their
  identities and every team loses its roster. THEN, per site, in
  Settings: check each pattern's Places in Site cadence, and read "On a
  roster of their own" and "Crews once set by hand" at the foot; add
  teams under their areas in Organisation, with owners; put the teams
  on their places in Site cadence; put people in their teams in Users.
  WENT OUT UNSEEN: a site admin's own view of any of it (Ben tested as
  a super admin); a second person and a second open session (the roster
  and the teams are cached for a minute); an older build beside the new
  one; the grid and the wizard's rows on a phone; "Crews once set by
  hand" over real meetings; a held occurrence staying listed after its
  team's place is moved; the people-in-a-team read
  (`ben_team ne null`) against production's roster. Pieces 2 to 4 of
  the proposal followed in v0.107.0.)
  v0.105.0 (2026-12-14, app-only, no schema; Utilities unchanged — it
  reaches none of the shared files that changed: the 2026-12-13 issue
  round, 10 reports in six tranches —
  `docs/issue-review-2026-12-13.md`, closed with
  `docs/issue-resolutions-2026-12-13.csv`. WHAT IT CARRIED: (1) **a
  card's picture is an SVG file** — its CSS went in raw and one `<` in
  a style comment had broken every Download SVG and Download PNG since
  v0.85.0; `styleTextForXml` is now the only road, a stored picture is
  repaired on read, and a PNG that cannot be drawn says so. (2) **one
  rule for which cards take the initiative's binding**
  (`initiativeBinds`) — the opened links card had lost its working
  folder in v0.96.0. (3) **the way to the charter** — "Edit charter ↗"
  opens the board at its Charter card; an editable field carries a
  pencil, kept out of pictures (`SCREEN_ONLY`); a refused save says so.
  (4) **a year not yet begun holds only what is planned into it** —
  priorities planned to end before it wait in a row of the decision
  zone, one click each to extend; the planned end still never closes a
  priority. (5) **the sub-pillar rule asks "is it a column"**. (6)
  **years from last year to ten ahead** in every chooser; an
  initiative's start year chosen and changeable; the Improvement tab
  opens on all years, its year its own. (7) **Closed asks on a shared
  action** and does the parts (`closingParts.ts`). (8) **the org menu
  in two columns**, one builder for Priorities and Improvement. (9)
  **attachments on a priority**, with a chip in its popup; an
  initiative's chip shows at zero. (10) **other organisations in view;
  an initiative newly shown in an organisation proposes its primary
  priority there**; the "Other" strip is a real count. Step two of the
  Priorities load: NOT BUILT (production: 1.2 s to first paint).
  PRODUCTION: install the app, "Lock every older build". No setting to
  change, nothing to convert. WENT OUT UNSEEN: a meeting closed under
  v0.85.0 to v0.104.0 showing its pictures again in production (the
  repair is replayed and passed on dev; whether production ever showed
  the fault was never established); a priority returning to its column
  on 1 January (tests, the date set either side); a second PERSON
  receiving a proposal and deciding it (seen from one account through
  "View as"); the views of an org holding a priority's attachments as
  written; the org menu stacked on a narrow screen; a save the server
  refuses on the charter.)
  v0.104.0 (2026-12-09, app-only, no schema; Utilities unchanged: the
  2026-12-08 issue round, 17 reports in seven tranches —
  `docs/issue-review-2026-12-08.md`, closed with
  `docs/issue-resolutions-2026-12-08.csv`. RULES IT LEFT: (1) **the
  priority popup is the one place** — Details holds every field with
  one Save (`mountPriorityFields`); `priorityDialog`, `cascadeDialog`
  and `cascadeTargetList` are DELETED: never bring back an Edit form
  or a second cascade road. (2) **one rule for an org's own versions**
  — `ownVersions`, `holdsAsWritten`, `versionsHere`,
  `recordAfterUnlink` in `priorities/model.ts`; never test
  `childPriorityId === ""` again (it is still written and decides
  nothing). `copyForOrg` is the ONE function that copies a priority.
  (3) **the Cascade tab is one list** — `priorities/cascadeRows.ts`;
  a take-back copies, moves initiatives and actions, releases the
  org's own versions, THEN cuts the link (`applyTakeBack`). (4) **five
  master colours are protected** — `withProtected` in
  `shared/palette.ts`; a name becomes a colour in one place
  (`paintPaletteColor`, `resolveStatusCodes`). (5) **one options
  editor** for a picklist metric (`improvement/optionsEditor.ts`,
  `optionsModel.ts`; a label is 24 characters at most). (6) **a
  metric reaches a tile from the priority's own measures** — a star
  on an initiative's metric OFFERS it (`priorities/tileOffer.ts`);
  never take it silently. (7) **the app's one Gantt** takes the
  kanban's groups in the board AND initiative scopes, priority
  headings and one bar an initiative in the org scope
  (`improvement/ganttPriorities.ts`); the card is "Initiatives Gantt".
  (8) **a toolbar's wrap is measured, never guessed from a width** —
  `fitToolsRow` in `controls/ActionBoard/editor.ts`. (9) **a comment
  can tell the others** — `commentAudience` (the assignees and the
  raiser, never the writer), the mark `ActionComment.told`, the host
  hook `setActionCommentTeller`; `mergeComments` keeps the mark from
  either copy. (10) **the warm-up waits for the first screen**
  (`store/reads.ts`), and Priorities shows super admins a load readout
  (`priorities/loadTiming.ts`). Prod: install the app, "Lock every
  older build", then press "Convert measures" ONCE, then repeat the
  three timing tests and copy the readout. PARTIALLY RESOLVED: 1 (a
  financial year per metric deferred), 2 (until production converts),
  6 (the restore of At risk unseen), 16 (step two undecided — on dev
  the directory's manager lookup was 1.6 of 2.0 s), 17 (delivery of a
  Teams message unconfirmed; recurring actions declined). LESSONS:
  read the chunk report before `npm run push` — build 32 went to dev
  over the shell's ceiling because `main.ts` imported a module that
  reaches `shared/schema/actions`; and check `date` before dating a
  record.)
  v0.103.1 (2026-12-06, app-only, no schema; Utilities unchanged: the
  2026-12-06 issue round — `docs/issue-review-2026-12-06.md`, closed
  with `docs/issue-resolutions-2026-12-06.csv`. THREE RULES: (1)
  **text goes into a SharePoint address through `spAddr` and no other
  way** — `shared/sp/address.ts`, for every name, path and search word
  between quotes; `tools/address-gate.mjs` refuses the rest (its
  escape is the comment `address-gate: ok — <why>`). (2) **a comment
  never goes in an address** — SharePoint refuses a `?` there however
  it is coded; `checkInFile` and `approveFile` send it in the request
  BODY. (3) **the newer calls only** — `Files/AddUsingPath`,
  `Folders/AddUsingPath`, `SP.MoveCopyUtil.CopyFileByPath`; the older
  `Files/add`, `folders/add` and `copyto` decode a name twice. Also:
  a request is answered where it is met — the popup's cards and the
  Document tasks row take who presides and the card's words from
  `docs/requestsModel.ts` and share ONE set of answers
  (`letReviewerIn`, `openApproveFor`, `openDeclineFor` in
  `docsScreen.ts`); never write an answer a second time. A refusal
  reads in words (`spErrorText`, `compactReply`). A template copy
  carries its own Created and Created by. Prod: install the app,
  "Lock every older build", run "Test write access" once. BOTH
  REPORTS ARE PARTIALLY RESOLVED: dev has no second account, so the
  reported approval and the request card are unseen running. LESSON:
  measure through the connector before choosing a coding — the first
  probe refused both codings that looked right on paper, and showed
  three calls spoiling names nobody had reported.)
  v0.103.0 (2026-12-06, SCHEMA-CARRYING — one column,
  `ben_shortdescription` on `ben_ltkpriority`; Utilities changed: the
  2026-12-02 issue round — `docs/issue-review-2026-12-02.md`, closed
  with `docs/issue-resolutions-2026-12-02.csv`. FOUR RULES: (1)
  **never hand-place a popup or hand-build a menu** —
  `shared/ui/placePopup.ts` places, `app/src/menu.ts` (`openMenu`,
  `openPopover`) is THE menu, `tools/popup-gate.mjs` refuses the rest.
  (2) **a tick tree is drawn once** — `docs/tickTree.ts`, over the
  tick model in `docs/filterModel.ts` (`TermPick {id, only}`: a whole
  pick is the branch, `only` the term itself); never a locked child,
  never a second drawing. (3) **a date box's year stops at four
  digits** — `capDateYears()` at each app's start; a date filter acts
  only on a four-digit year and never rebuilds the box being typed
  in. (4) **the source file is offered by ONE rule** —
  `docs/sourceDownload.ts` `sourceDownloadVerdict`, for ticked
  document types and the published copy only, read from the
  document's own details at every door. Also: a priority's short
  description is one paragraph (`oneParagraph`), shown whole on the
  tile under the Description switch (on by default, the exception
  stored per person per org); a priority is copied in ONE place,
  `copyForOrg` (`priorities/lifecycle.ts`), which Customise
  (`customiseInto`) and a cascade taken back both use — cascade, adopt,
  pull and "Extend to <year>" keep the row, so a new priority field
  needs carrying in that one place. Prod: import the
  solution FIRST (the build names the column on every priority save),
  install both apps, "Lock every older build", then tick the template
  types under Settings → Documents → Source file download. LESSON:
  check a plan against the code before walking it — in this round
  that found a view saving only its first Organisation pick, a plan
  describing a tree that had been replaced, and three of four "carry
  the field" roads that copy nothing.)
  v0.102.1 (2026-12-02, app-only, no schema: the 2026-11-30 issue
  round — `docs/issue-review-2026-11-30.md`, closed with
  `docs/issue-resolutions-2026-11-30.csv`. TWO RULES: (1) **never read
  "every available column" to open one document** — the field
  interface did, before every open, on the wrong belief that the
  viewer needed it (the viewer reads its properties itself,
  `itemDetails`); in production it was slow and failed with a gateway
  error. A document opens with the row in hand, as `onRowOpen` does;
  where a row must be read (a message's link, a scanned code), ask for
  what `docs/openWords.ts` `rowFieldsToOpen` gives or for nothing.
  (2) **a view's libraries are one, a SET, or all** — `views.ts`
  `DocView.libs`, `libsToSave`, `libsToOpen`; the set is stored only
  when it is some but not all, so old views read as before. A failed
  open reads in words (`openFailureWords`). Prod: install the app,
  "Lock every older build" (an older bundle drops a view's set).
  LESSON: before adding a read "so the next screen has what it needs",
  check that the next screen does not already fetch it — and remember
  dev's libraries are small: a request that is cheap there can be the
  one that fails in production.)
  v0.102.0 (2026-11-30, SCHEMA-CARRYING — the table
  `ben_ltkdocinterface`: the field document interface, all seven
  stages — `docs/field-interface-plan-2026-11-29.md` — and the
  2026-11-29 issue round — `docs/issue-review-2026-11-29.md`, closed
  with `docs/issue-resolutions-2026-11-29.csv`. The field interface is
  `app/src/docs/fieldUi/`: `model.ts` (pure: a self-contained
  definition saved per interface, so the page reads ONE row and no
  term store before its list), `page.ts` over a `FieldSource` (the
  harness and the builder's preview run the same page), the builder
  (`builderModel.ts` pure, `builderUi.ts` over a `BuilderHost`,
  Settings → Document interfaces, site admins and super admins ONLY),
  `scan.ts`. Route `#/find/<id>/<pick>…`, launch parameter `ltkfind`.
  Shared Documents views carry a site (`docs/sharedViews.ts`; company
  views are super admins' alone). **LeanBoard's first third-party
  code** is `app/src/vendor/qr` (`qr` 0.7.2, MIT, a COPY in the repo,
  checked against npm's checksum; its README says how to update it) —
  never add a dependency to `package.json` for it. **A QR code carries
  the Power Apps MOBILE link** (`links.ts` `mobileLink`: `ms-apps:`
  with the environment id Microsoft requires since December 2025 and
  `restartApp=true`); "Copy link" stays the web link.
  THREE RULES from the issue round, each one function: (1) **never
  compare an address with the viewer's by `===`** — the host names the
  signed-in person by SIGN-IN name, SharePoint and the directory name
  people by MAIL address, and for some people they differ:
  `app/src/identity.ts` (`asMine` where an address is read from a row,
  `isSelf` where a stored one is compared); (2) **people are written
  into SharePoint by sign-in name** — `docs/sp.ts` `signInClaims`
  rewrites every claims login in the three calls such writes pass
  through (`app/src/logins.ts`); Teams likewise (`notify.ts` retries a
  refused chat by sign-in name); (3) **a launch link's payload is held
  by `links.ts` `launchHolder`** for 20 seconds and read by every
  mount — the hub mounts a tab's screen twice during a launch, and a
  one-shot read lost the payload three times (priorities view,
  Documents view, the document link in every message).
  Prod: import the solution FIRST, install the app, "Lock every older
  build" (an older bundle drops a shared view's site). RELEASED PARTLY
  UNSEEN — the ledger lists it; issue-round cluster A cannot be seen
  on dev at all (no account there has a mail address different from
  its sign-in name), so issues 2, 3 and 4 are Partially resolved.
  LESSONS: a harness's made-up data must have the LIVE feed's shape —
  the field list showed raw timestamps because the fake carried an ISO
  twin SharePoint does not send; `repeat(0, …)` is invalid CSS and
  takes the whole declaration with it; look at the PHONE layout before
  saying "everyone sees it" (the phone register hides the ⋮ menu); and
  before building a parallel thing, look for the precedent — document
  QR codes already carried the mobile link, and the field codes were
  built without it.)
  v0.101.0 (2026-11-28, app-only, no schema: R4, R5 and R6 of the
  2026-11-25 issue round — `docs/issue-review-2026-11-25.md`, closed
  with `docs/issue-resolutions-2026-11-25.csv` — and tranches 5, 6
  and 7 of the backlog programme, which CLOSED that day —
  `docs/backlog-programme-2026-11-22.md`. R4, Documents: bulk change
  of properties (`docs/bulkChange.ts`, `bulkChangeModel.ts` — it
  offers only the columns the form shows, `offeredFor`), Rename and
  Correct effective date (`controllerCmds.ts`), approving on behalf
  with evidence (`onBehalfModel.ts`), Document tasks with quick
  actions. R5: `alignPdca` (`shared/schema/actions.ts`) is the ONE
  rule levelling an action's status with its PDCA state, and the
  kanban column follows it; a department's part of a shared priority
  (`priorities/orgPart.ts`); a priority's ONE list of measures behind
  `{list:1}` in the objectives column (`priorities/measures.ts`,
  `MEASURE_CAP` 4, `INITIATIVE_METRIC_CAP` 8, "Convert measures" in
  Settings → Priorities). R6: a person's saved Documents columns
  (`DocUiPrefs.columns`, `columnsToShow`). Tranche 5:
  `shared/ui/typeAhead.ts` `buildTypeAhead` is THE search-picker —
  never hand-copy the pattern again; `docs/peopleField.ts` over it;
  organisation owners through `pickOwner` + `directoryRoad`. Tranche
  6: `docs/viewFeed.ts` is what a Documents view asks of one library,
  shared by the register and the doc cards (`CARD_VIEW_PARTS` + its
  test force a decision when `DocView` grows); the board stamps the
  size tier ON a tile's own host, so a tile rule is written
  `[data-ltk-tier="phone"].ltk-tile …` as well as the descendant form;
  a capture card's row is added in the table
  (`controls/CaptureCard/addRow.ts`). Tranche 7: a standalone KPI card
  as good / bad or picklist (`controls/KpiTrendCard/tracking.ts`).
  Prod: install the app, "Convert measures" once, then "Lock every
  older build" — an older bundle drops a priority's measures list and
  a person's saved columns when it saves. RELEASED PARTLY UNSEEN: six
  checks go to UAT untested on dev (the ledger lists them).
  LESSON (the programme's): a backlog line is checked against the code
  and `git log` BEFORE it is sized or walked — three of tranche 6's
  four entries had shipped months earlier.)
  v0.100.0 (2026-11-26, SOLUTION-CARRYING — `ben_assigneeorgs`,
  `ben_raisedorg` on `ben_ltkaction`, `ben_succeedsjson` on
  `ben_ltkpillar`: the backlog programme's tranches 2, 3 and 4 —
  `docs/backlog-programme-2026-11-22.md` — and R1, R2 and R3 of the
  2026-11-25 issue round — `docs/issue-review-2026-11-25.md`, the
  first round run by `docs/issue-review-prompt.md`. Programme: the
  priority roll-up, the sign-off record, the calendar year as the only
  period, snapshots marked; the stale metric mark, Link / Promote a
  priority's own metric, the decision zone on a phone; the org on the
  action row (server-filtered organisation scope, "Re-stamp actions"
  in Settings → Organisation), attachment captions and the image
  viewer, the Gantt picture, the due-date moves panel. R1, Documents:
  a refused step gives back its check-out (`docs/bracket.ts`,
  `docs/refusal.ts`); reviewer seats (`docs/reviewerSeats.ts`);
  hand-overs that never send to yourself (`withoutSelf`); terms by id
  (`savedTerms`, `matchesTermFilters`); a PDF's bytes through the
  connector (`docs/connectorBytes.ts`) — needs `blob:` in the
  environment's code-app `frame-src`. R2: the year-change panel
  (`priorities/yearChange.ts` pure, `yearChangePanel.ts`) is the ONE
  place a pillar's follow link is set; `followsOf` / `withFollows`
  read and write it; "Extend to <year>". R3: `issues/status.ts` is the
  one status list (`partial`, `deferred`, `notsoftware`; `done` reads
  "Resolved"); `issues/answersCsv.ts` and `answersApply.ts` are the
  CSV round trip, `importAnswers.ts` its preview. Prod: import the
  solution FIRST, install the app, "Re-stamp actions" once, `blob:` in
  frame-src, then "Lock every older build". RELEASED PARTLY UNSEEN:
  reviewer seats and one Teams card per person go to UAT untested on
  dev.)
  v0.99.0 (2026-11-23, app-only, no schema: tranche 1 of the backlog
  programme — `docs/backlog-programme-2026-11-22.md` — and tranche 1A,
  the 2026-11-23 issue export — `docs/issues-plan-2026-11-23.md`.
  Tranche 1: "Endorse" and "Support needed"; a dialog relays Escape to
  the focused field (`ESCAPE_RELAY`, `onEscape` in `shared/ui/dom.ts`);
  the flag colour from the status settings (`app/src/flagColour.ts`);
  entry dialogs that hold their primary button (`holdEntryDialog`);
  required fields on the Documents forms — red asterisk, Add / Save
  held (`requiredMark`, `stillNeeded`); the throttle retry on every
  SharePoint call of an ingestion run (`retryThrottled`); a term
  column's ids kept as `<col>#termid`; metric read windows
  (`improvement/readWindow.ts`) and the stale chart's span. Tranche 1A,
  all Documents: the chat topic's colon; an Office file's landed size
  judged within 10% or 256 KB (`docs/landedCheck.ts`); a finished
  reviewer's card (`reviewProgress`); Cancel revision's words and
  "cancelled" drafts in the history (`fillVersionComments`,
  `headReading`); "Checked out to <name>"; HEIC refused by name
  (`app/src/imagePick.ts`); ONE document type-ahead for Link a document
  and Superseded by (`docs/docSearch.ts` — it wears the app's own
  `app-ta-*` classes, because the shared `ltk-who-*` styles are not
  reliably injected in Documents); a "UAT only" tick per library
  (`docs/uatLibraries.ts`, applied once in `docsConfig()`); a
  controller's site scope (`docs/siteScope.ts`); each lifecycle command
  asks its own reason question (`reasonPrompt`). UAT-only and site
  scope are APP-LEVEL — SharePoint's permissions are unchanged; say so
  when asked. RELEASED PARTLY UNSEEN: C4 and the throttle retry from
  tranche 1; Review complete, the held check-out, UAT-only libraries
  and site scope from 1A go to UAT untested on dev. After it reaches
  an environment, "Lock every older build": an older bundle shows a
  UAT-only library to everyone and drops the tick when it saves a
  library's settings.
  v0.98.0 (2026-11-22, app-only, no schema: ingestion run hardening —
  `docs/ingestion-run-hardening-plan-2026-11-22.md`; a run claims its
  task with a `started` mark in the log and stands down if another
  claim landed after its own; every outcome saved as it happens by ONE
  saver, status and log only (`docs/ingestionRun.ts` `runSaver`,
  `saveIngestionRun`, `trimLog`); the saver's 30-second heartbeat makes
  the row's `modifiedon` the sign of life — Running and unwritten for
  3 minutes is INTERRUPTED (`runState`, `readsRunning`); a second
  controller's sheet is read-only during a live run; nothing is added
  or changed during any run — the controls are `inert`; a step that
  throws refuses its own file and the run always returns to Open; the
  confirmation names files that already have a copy in the
  destination). RELEASED UNSEEN: the harness cannot reach SharePoint
  and the dev checks UAT-DOC-095/096/097 had not been run — a release
  that touches the ingestion run is checked on a TEST task first.
  After it reaches an environment, "Lock every older build": an older
  bundle's run writes no heartbeat and reads as interrupted.
  v0.97.0 (2026-11-19, app-only, no schema: the priorities proposal —
  `docs/priorities-proposal-2026-11-18.md`, Ben's fifteen decisions and
  his test walk; objectives as charts INSIDE each priority tile behind
  an "Objectives" switch, no number beside any sparkline, the
  "Priority only view" retired; the decision zone under the priorities
  — Proposed, Cascaded to you, Unplaced — answered in the priority's
  popup, one "N awaiting a decision" chip, a message offered after
  each step (`priorities/stepMessage.ts`); the priority form asks for
  the sub-pillar year by year only where it cannot carry
  (`subPillarPlan`) and a sub-pillar can FOLLOW one that ended; actions
  raised ON a priority, keyed `priority:<id>@<org mark>`
  (`shared/schema/actionLinks.ts`), shown only at the org that raised
  them, a late one makes the priority off track, nothing added to the
  tile for them; metrics defined ON a priority, `{ own }` entries in
  `ben_objectivesjson`, readings in `ben_ltkcardseries` at board
  `"priority"`, the Objectives tab leading with "This priority" — rows
  and each metric's full trend through `mountMetricsCard`'s `source` —
  and one off plan makes the priority off track; one metric value rule
  `metricValueOf`; driver readings read in date order
  (`store/seriesMap.ts` `sortPoints`); `.app-field[hidden]` hides; the
  harness runs the real Priorities page on an in-memory Dataverse
  (`harness/priorities.html`). After it reaches an environment, "Lock
  every older build": an older bundle misreads a priority action's key
  and drops a priority's own metrics when it saves the priority.
  v0.96.0 (2026-11-18, app-only, no schema: the review of the full
  2026-11-17 issues export and its build — `docs/issues-plan-2026-11-18.md`;
  canvas rows sized by their own content, a tile's scale floored at
  0.75 (`CanvasCard/fit.ts`), wrapped labels; an initiative card switch
  that reads once and beside the card (`initiativeContext`,
  `priorityStatement`); owner / role pickers that keep one height;
  action tiles with "+N more" (`ActionBoard/tileFit.ts`); the kanban
  "By person" (`ActionBoard/personGroup.ts`, a setting and a
  per-person select, drag reassigns a one-person action); ONE people
  search for Who and Support (`peopleSearchBox`); cascades of two
  levels at most, their people as grid boxes; a new action needs
  Action, Who and Due — a red asterisk on the label and Raise / Save
  disabled until then, the standing way to mark a required field in a
  card dialog; a Person column in capture cards kept with identity as
  "<whoId>|<name>" strings; the duplicate document-id check that stops
  when it cannot be made; the Default filters tick tree; "Show all n"
  on short filter vocabularies; the Documents register loading past
  its first 20; Settings → Issues newest first). After it reaches an
  environment, "Lock every older build": an older bundle spoils a
  person cell it edits.
  v0.95.0 (2026-11-17: the executive summary scope and the 2026-11-17
  issue export — `docs/issues-plan-2026-11-17.md`; the status rule
  `improvement/status.ts` — on track / off track / "⚑ Support needed" —
  in place of the RAG ratio rule; the executive summary; ONE initiative
  row `improvement/initiativeRow.ts` for the summary, the register and
  the popup; shared actions with a part per person that close only when
  every part is done, Cascade to team, Duplicate, a message from the
  dialog, recently completed; attachments and links; document filter
  order, featured terms and the tree) is SOLUTION-CARRYING: the
  `ben_ltkattachment` table, `ben_doneat` and a widened
  `ben_assigneesjson` on `ben_ltkaction`, `ben_lastupdateat` on
  `ben_ltkinitiative`. Prod imports the managed solution FIRST, then —
  once the new build is running — "Lock every older build": an older
  bundle saves an action's people without the parts merge and can close
  a shared action early.
  v0.94.0 (2026-11-16: the 2026-11-16 issue tranche —
  `docs/issues-plan-2026-11-16.md`; due-date moves under one rule with
  an organisation-wide reasons list; initiative boards always live;
  comment edits for a day; supporters on an action; the action card in
  the priority popup; the primary initiative that counts and picked
  objectives without one; a session's site and year; proposed
  priorities; pillars per year; one admin-only directory road; the
  action dialog rebuilt in two columns with type-ahead search pickers —
  the standing pattern, `docs/ui-standard.md` §2.x) is
  SOLUTION-CARRYING: `ben_supportersjson` on `ben_ltkaction`,
  `ben_objectivesjson` + `ben_placementsjson` on `ben_ltkpriority`,
  `ben_succeedsid` on `ben_ltkpillar`. Prod imports the managed
  solution FIRST, then — once the new build is running — Settings →
  the release policy → "Lock every older build": an older bundle reads
  the priority status "proposed" as "active".
  v0.93.0 (2026-11-12, app-only, no schema): a re-exposed document
  library keeps its columns — `refreshLibraryColumns` levels each
  exposed library's stored columns with SharePoint at every Save and
  every open of Settings → Documents, a failed field read wipes and
  prunes nothing, unused mappings are shelved (`dormant`, "Kept for
  later") and restored (UAT-DOC-092); the action board's tile kanban
  no longer compresses its cards and "＋ Add action" sits at the right
  of the tools row on every view; the Gantt's range controls share
  that row through a toolbar slot (`GanttRenderer` ctx `toolbar`/
  `window`/`onWindow`), with 26w, 52w and All, ‹ › paging by half a
  window and Today — the window arithmetic is the pure module
  `app/src/improvement/ganttWindow.ts` in UTC day numbers
  (UAT-RIT-012). The Utilities app and the solution are unchanged.
  v0.92.0 (2026-11-09, Utilities only, no schema): notice given —
  the Cadence scan selects `createdDateTime`/`lastModifiedDateTime` and
  reads `createdDateTime,start` off series masters; `noticeHours` +
  `shortNotice` (under 24 h) on meetings (one-off: from the invite;
  moved occurrence: from the move; ordinary occurrence: null) and
  series (creation → first meeting ever); badges, a Short notice chip
  and a count line on the review; the fields in both exports and the
  email summary (plan doc Tweaks 2026-11-09, UAT-CAD-011). SOLUTION-
  CARRYING for the Utilities app only: prod imports the managed
  solution; the LeanBoard app is unchanged.
  v0.91.0 (2026-11-06: the 2026-11-06 issue round —
  `docs/issues-plan-2026-11-06.md`; managing an org = its owner or the
  owner's direct reports, initiatives link only to priorities at an org the
  person manages, Pull from above with adopt / customise / drop, the Add
  priority dialog's Pull | New toggle; the walk's title and tabs capped
  with the card; HSE rating definitions with the legend as a left rail; a
  ritual every N weeks; boot asks the host three times and never shows
  demo data in the player; Settings tabs render into their own pane;
  bucket date arithmetic by calendar fields) is app-only. No schema change.
  Prod imports the managed solution FIRST. LESSON
  (2026-10-13, production's first sync): a sync must
  never run from a walk it cannot trust (budget-cut OR any failed
  children request), and the Organisation set's company-level offset
  must be CHECKED against the set's top level before planning — run
  the wrong way it creates the sites beside the company. LESSON
  (2026-10-13): the documents config is one JSON row with several
  in-memory copies — a save from an editor's copy must adopt the
  SYNC-owned fields (bindings, retired, owed, journal, the
  company-level box) from the row first (`saveAppDocsConfigKeepingSync`
  / `patchAppDocsConfig`), or it silently undoes a background write.
  LESSON (2026-10-13): the term store's v2.1 API REFUSES "&" in a
  label (400 "Unexpected response") and the store writes fullwidth ＆
  for it — every label the app sends goes through `storeLabel` (& → ＆)
  and every comparison through `labelKey` (＆ → &); "term-store
  rights" is not the usual cause of a 400 on a create.
