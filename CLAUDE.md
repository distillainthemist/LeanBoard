# LeanBoard — how to work in this repo

The repository is `distillainthemist/LeanBoard` (LeanToolKitPCF until
2026-10-20; the local folder keeps the old name). LeanBoard is a Power
Apps **code app** (`app/`) plus retired PCF controls
(`controls/`, kept for the shared model code) and a declarative Dataverse
schema (`data/`). Ben's Power Apps identity is partnership@pecheydistilling.com;
his chat identity is ben@pecheydistilling.com.

**Orientation**: read `docs/architecture.md` first — the maintained
overview of structure, connectors, SharePoint interfacing, deployment
and the security/DLP model. KEEP IT CURRENT: any change to
architecture, connector usage, tables, or the auth/DLP story updates
that page in the same commit.

## Toolchain

Node 22 via Homebrew — every shell needs:

```bash
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
```

## Gates — run before any push or release

From `app/`:

```bash
npx tsc --noEmit
node tools/import-gate.mjs
node tools/native-dialog-gate.mjs
node tools/popup-gate.mjs
node tools/address-gate.mjs
npx vitest run
npm run build
node tools/chunk-report.mjs
```

If the change touched `shared/` or `controls/`, ALSO run `npm run typecheck`
at the **repo root** — the app-only tsc once missed a red CI for two releases.

The second app, **LeanBoard Utilities** (`utility/`), has its own gates —
from `utility/`: `npx tsc --noEmit`, `npx vitest run`, `npm run build`
(and the native-dialog gate above scans `utility/src`). Deploy it with
`npm run push` in `utility/` (its own push gate). A change to
`shared/export/xlsx.ts` touches BOTH apps.

**UAT scripts (docs/uat/*.md, uat-proposal-2026-10.md):** a behaviour
change under a component's source updates or adds its UAT case IN THE
SAME COMMIT (the case's `modules:` line names the files it covers).
`npm run build` compiles the scripts (`tools/uat-compile.mjs`) and fails
on a duplicate id, a missing field or an unknown persona; the vitest
`uatModel.test.ts` parses every script too. `node tools/uat-delta.mjs
[tag]` lists the cases whose modules changed since a release — the
release notes' "UAT delta" line and the "changed since release" scope
in Settings → UAT. The compiled `app/src/uat/scripts.generated.json` is
committed (it carries each case's last-change date).
When chaining gates in one command, verify the vitest COUNT line — a
`grep` in the chain can match the failure line and still exit 0 (a
commit shipped with 5 red tests that way, 2026-08-14). Same trap with
pipes: `tsc | tail` reports TAIL's exit code, so a failed typecheck
lets the chain continue — `set -o pipefail` first (a red root
typecheck slid past that way, 2026-08-15; the errors were visible but
the chain ran on). Chain gates with `&&`, never `;` — a red root
typecheck slid past a `;` chain into a commit and a push (2026-11-17)
— and under pipefail do not pipe into `head` (exit 141 stops the
chain).

The chunk report's `cardRegistry` ceiling is a LEAK detector, not a
budget to re-baseline past: when a mounter needs a pure helper that
lives in a settings module, extract it to a UI-free module (the
`controls/CanvasCard/draft.ts` precedent, 2026-08-16 — importing
`canvasFields.ts` had dragged 26 kB of settings editors into the board
path). Legitimate growth (a new card editor) is the only reason to
re-baseline.

The import gate enforces: the board path (main.ts, cardRegistry.ts,
screens/board.ts, screens/hub.ts) must not statically reach `src/docs/`;
the docs-only connectors (`shared_sharepointonline`, `shared_teams`,
`shared_office365`) are only importable from `src/docs/`. Dynamic `import()`
is the sanctioned door.

## Deploying to the dev environment for testing

```bash
cd app && npm run push
```

(`push-gate.mjs` then `pac code push`.) This is the ONLY way changes reach
the hosted dev app. Rules learned the hard way:

- **Commit, then build, then push — never push a dirty bundle.** The
  release gate promotes only a CLEAN newer build (`shouldRecord`), so a
  bundle stamped `-dirty` reaches the environment silently: it never
  records itself as current and nobody on the previous build is told to
  reopen. `tools/push-gate.mjs` refuses uncommitted source, a dirty
  stamp in dist, or a dist that is not HEAD's build. Build AFTER the
  commit in every chain; the same rule for a production push.
- **The stamp is `tools/build-stamp.mjs`, not git's `--dirty`**
  (2026-11-02). The build's first step rewrites the tracked
  `src/uat/scripts.generated.json`, so git's `--dirty` flagged every
  build on a later day and EVERY release build in CI (the new tag is not
  in the committed copy): the v0.88.0 release package reads
  `v0.88.0-dirty`, production ran `v0.87.0-2-g818d497-dirty`, and the
  gate never promoted a build or showed a banner. The stamp now ignores
  that one generated file (uat-compile also dates it by content, not by
  HEAD). Check a release's stamp before trusting the gate:
  `gh release download vX -p 'LeanBoardApp_vX.zip'`, unzip, grep.

- `git push` does NOT deploy anything. Never tell Ben a change is testable
  until `pac code push` has actually run and its output says
  "App pushed successfully" — report from the command output, not intention.
- The player caches the bundle: after every push, Ben must **close and
  reopen the player** before testing.
- The release gate (`app/src/release/gate.ts`, `shared/schema/release.ts`,
  docs/release-gate-2026-10-31.md) compares the bundle's `__APP_VERSION__`
  with the APP_ROW's `ben_releasepolicy`: a clean newer build records itself
  as current at boot; a stale client gets a full gate at boot and a banner
  while running; a build below the minimum is gated once no leave guard
  holds. Never add a reload button inside the player (host handshake).
- `pac` is already authenticated as partnership@pecheydistilling.com. If
  auth has expired, do not attempt an interactive login yourself — tell Ben,
  he runs `pac auth create` and completes the sign-in.

## Things the browser will not tell you

- A cross-origin iframe's content state is invisible: its `load` event
  fires on a sign-in page too, and Power BI's secure embed posts nothing
  to its parent (probed 2026-08-18). Never build a "did it render"
  signal on those; say plainly when a hint is heuristic.
- The card walk mounts the NEXT card before tearing the previous down
  (hold-until-ready). A card's teardown must release only ITS OWN
  resources — never a global "park/close everything".
- Dialogs opened by app code need an `.app-dlghost` (toolkit CSS vars);
  inside `.app-editor-host` it must be `flex:0; height:0` or it takes
  half the card.
- Browser-platform behaviour that post-dates my knowledge (Chromium
  Local Network Access shipped 142, Oct 2025; the client is on 151):
  WEB-VERIFY before sending Ben down a diagnostic path. The 2026-08-17
  Power BI embed saga cost a day of DNS/VPN/proxy tests that Chrome's own
  design post ruled out in one paragraph; the real cause (Windows
  work-account SSO broker × LNA in a nested frame the player does not
  delegate to) is in the deployment cookbook.

## Verification split

- Everything pure (model, parsing, grouping, date math) is verified by the
  vitest suite — add tests there.
- Hosted behaviour (SharePoint writes, connector responses, Dataverse,
  moderation, permissions) is **Ben's check in the player**. Hand him a
  short, concrete check list; never claim hosted behaviour verified.
- The in-app browser pane has no Power Apps session. Never enter or handle
  credentials there — or anywhere. Ben performs ALL sign-ins himself
  (browser sign-ins, device-code completions, MFA).

## Dataverse auth (device code) and schema deploys

Tokens come from `data/get-token.mjs` — a device-code flow using the Azure
CLI public client (04b07795-8ddb-461a-bbee-02f9e1bf7b46). Operating rules:

- Start the flow, give Ben the code/URL, and **Ben signs in** — never
  handle his credentials or MFA.
- Tokens live only in the session scratchpad (mode 0600, umask 077) —
  never in the repo, never printed to the transcript. The same applies to
  presigned URLs: probe output reports status/host/parameter names only.

After a schema deploy, wire new tables into the app with
`pac code add-data-source -a dataverse -t <logical name>` (LOGICAL
names — entity-set names fail) — it regenerates `src/generated/`.
`data/exchange-token.mjs <resource> <in> <out>` re-scopes a device-code
refresh token to a sibling resource (e.g. Graph) without a second
sign-in; direct SPO REST rejects this client in this tenant, so Graph
is the admin-scripting road.

Schema changes go through the repo's own apparatus — do NOT hand-write
ad-hoc Web API scripts (the established tools are also what the safety
tooling permits):

- `data/schema.mjs` — the declarative schema (tables, columns incl. `file`
  kind, role grants like `role: {delete: true}`).
- `data/deploy-schema.mjs` — idempotent deploy via the Dataverse Web API,
  stamping MSCRM.SolutionUniqueName=LeanToolKitData.

Use table **logical names** (`ben_ltkupload`) with pac commands, not
entity-set names. A schema change makes the next release SCHEMA-CARRYING:
prod then needs the managed LeanToolKitData solution imported, plus any
SharePoint site steps repeated (see docs/deploy-to-new-org.md).

## Releases

Only on Ben's explicit "cut the release":

```bash
./release.sh <x.y.z>                      # the release commit + the tag, local
cd app && npm run build && npm run push   # the TAG's build into Dev (and
                                          # utility/ too when it changed)
cd .. && git push origin main --tags      # only now: the workflow exports Dev
```

The tag triggers the GitHub Actions Release workflow (builds the code-app
package, exports the managed LeanToolKitData solution, attaches both to a
GitHub Release). Watch it with `gh run list` / `gh run watch <id>`.
Version lives in the tag alone — nothing is stamped into files.

**Dev must hold the tag's own build BEFORE the tag is pushed.** The
managed solution carries the code app, and the export snapshots
whatever bundle Dev holds at that moment. The order used until
2026-11-22 — push the tag, wait for the workflow, THEN push the clean
build to Dev — shipped every managed solution with the PREVIOUS dev
build inside: the same code, stamped `vOLD-N-gSHA`, so production read
"v0.97.0 +2" after importing `LeanBoard_v0.98.0_managed.zip` (Ben,
2026-11-22). The app-package zip was always right; the managed zip is
what production imports. The workflow now refuses to publish a managed
solution whose app is not stamped with the tag. To repair a release
already cut: push the tag's build to Dev, then re-run its Release
workflow (the asset is replaced) and import again.

## Lessons ledger (September 2026)

- **Never truncate a deploy log with `head`/`tail` in a pipe** — SIGPIPE
  can cut `deploy-schema.mjs` off BEFORE the role grants. Write to a
  file in the scratchpad, then grep it (2026-09-02).
- **No browser-native dialogs** — `prompt` / `confirm` / `alert` show
  unstyled with the hosting domain as their title. Ask through
  `app/src/prompts.ts` (or `shared/ui/dialog.ts` in a control);
  `tools/native-dialog-gate.mjs` scans the source and runs in CI. Prompts open on the
  topmost layer, so one asked from the card picker is never hidden
  behind it (2026-09-29).
- **One menu, one placing rule** (2026-12-06; issue review 2026-12-02,
  issue 2) — a menu under a button is `openMenu(button, entries)` from
  `app/src/menu.ts`; a popup with controls in it (a name box, a search
  box) is `openPopover`; anything else that floats against a button is
  placed by `placePopup` (`shared/ui/placePopup.ts`: below if it fits,
  above if it fits there, else the roomier side with a height limit).
  Never set a popup's `top` from a rectangle and never build an
  `app-cp-menu` box by hand — `tools/popup-gate.mjs` refuses both and
  runs in CI. A pane with its own scroller passes it as `scroller`, so
  the limit lands on it (one scroller). The cards (`controls/`) are not
  under the gate yet.
- **Links that leave the app use `boardUrl`** (`app/src/links.ts`),
  never `window.location`: hosted, the page is a frame on
  `powerplatformusercontent.com` and its URL opens nothing for the
  person who receives it. Three notification links had this wrong
  (2026-09-29).
- **`main.ts` imports nothing heavy statically.** `./runtime` carries
  the host SDK and is loaded by a dynamic import at boot; a static
  `import { currentViewer } from "./runtime"` moved 7 kB into the
  shell chunk (2026-09-30). Read the chunk report's `index` line after
  touching `main.ts`, not only its OK.
- **A store write goes through `writing(topic, promise)`**
  (`app/src/store/changes.ts`), never a bare `bumpChange` before the
  write: the cache must be dropped as the write LANDS too, and no
  read kept while it travels — a linked charter field was served a
  minute-old initiative from an entry cached mid-write (2026-10-01).
- **A screen that reads what the last screen wrote waits for the
  write** (`app/src/store/inflight.ts`: writers `track`, readers
  `whenSettled`). Debounced saves are flushed when their screen is
  left. Never `whenSettled` inside a function a tracked write calls —
  it would wait for itself (2026-10-01).
- **A launched view must survive a second mount.** The landing-route
  hub can front a tab from the last-tab preference and read a launch
  payload before the launch re-routes and mounts the hub again; a
  one-shot read left the second mount with nothing (Priorities view
  link, 2026-10-07). `takePendingPrioritiesView` reads inside a 20 s
  grace window instead.
- **Layout by the pane's width, not the window's.** The register's
  phone layout (Tranche D, 2026-10-07) reads its own wrap through a
  ResizeObserver — the hub can split the screen — and the observer
  watches both the wrap and the list pane, because hiding the folders
  pane changes the pane's width and a pane the B5 pref already hid
  would never re-fire by itself.
- **Sticky inside a card needs `overflow: clip`, not `hidden`.**
  `overflow: hidden` makes the ancestor a scroll container, so a
  `position: sticky` child sticks to the card and scrolls away with
  the window (the settings section strip, 2026-10-07). `clip` clips the
  corners without creating a scroll container.
- **A derived layout pass must survive content that arrives in
  stages.** Site cadence puts its site picker on the page, then fills
  its pane after an await; the settings strip's first pass lifted the
  picker and carded the empty pane, and its second pass cleared the
  lifted picker because the headings had changed — the picker was
  destroyed (2026-10-08). Lifted elements are only dropped when the
  tab leaves (`reset()` before `clear(body)`), and a leading card that
  turns out to hold sections is taken apart and re-grouped.
- **PDF text state persists across text objects.** `Tc` character
  spacing set for one `BT … ET` run stays in the graphics state for
  every later run on the page (the poster's rail label leaked spacing
  into all body text, 2026-10-08) — wrap a styled run in `q … Q`.
  And nothing here renders a PDF: `sips -s format png` on macOS is
  the eye for a generated page.
- **A cell that writes a new point must remember it.** The values
  grid minted a fresh reading key on every entry into an empty cell
  and learned of the first write only after the flush and reload, so a
  quick second edit made a second reading in the same week — which
  folded the week and locked the cell (2026-10-08). `enter` now sets
  `cell.actual.existing` on the first write, and a folded cell is
  editable: the typed value keeps the bucket's last point and the
  others are deleted with it. The grid stays the one entry road.
- **A transparent dialog = the toolkit variables did not reach it.**
  `.ltk-dialog`, the field editors and every control paint with
  `--ltk-bg / --ltk-fg / --ltk-muted / --ltk-hairline / --ltk-accent`.
  A control's `.ltk-root` sets them inline; a dialog opened from an APP
  screen (`openDialog` on `document.body`, a settings pane, an overlay
  sheet) has no root above it, so `background: var(--ltk-bg)` paints
  NOTHING and the box is see-through. It happened four times
  (ProcessMap 2026-07-26, app dialogs 2026-08-03 `.app-dlghost`, field
  inputs `.app-fi`, ingestion 2026-10-08). Since 2026-10-09 `:root` in
  `app/src/style.css` carries the defaults, so every dialog paints
  wherever it is hosted — do not add per-host variable blocks again,
  and do not host a dialog under a `transform`ed ancestor (it traps
  position: fixed). **A dialog body scrolls once:** never give a box
  inside it its own max-height + overflow (the "clunky sub-scroll").
- **A term-store synonym is global; site scoping is the app's.** A
  label on a term applies everywhere in the store, so "what Bell Bay
  calls Casting" cannot live there. The process node carries local
  names per site (`aliases`), `processLabel(node, site)` is the ONE
  display rule, and the sync pushes the names up as synonyms — added,
  never removed (2026-10-12). Likewise a term set's tiles list the
  GROUP's sets by their store names, not the columns that read them:
  a set no column reads yet must still have its tile.
- **Eight files in flight, not more.** The SharePoint connector allows
  ~600 calls a minute per connection; an ingestion run makes ~8 calls
  per file, so `IN_FLIGHT = 8` sits under the line and a throttled
  call fails the file rather than queuing it (2026-10-09). Writes on a
  library with no check-out rule go straight in (two calls, not four)
  and fall back to the bracket on a "checked out" refusal.
- **A SharePoint MOVE between libraries carries the moderation state.**
  `MoveFileByPath` into a content-approval library landed checked in
  and APPROVED, reader-visible before any metadata was set, with the
  source's whole version history (3.0). `CopyFileByPath` lands as 0.1
  draft with a fresh history; copy → bracket → recycle the source is
  the ingestion road (move probe, 2026-10-08).
- **A OneDrive / SharePoint "/:f:/g/" sharing link carries no path.**
  Only Microsoft Graph `/shares` resolves it; SharePoint REST has no
  supported road (Microsoft's own guidance), the Office 365 Groups
  connector's HTTP action reaches `/groups` only and the Office 365
  Users connector's `/me` and `/users/…` only — so the app cannot list
  such a folder (2026-10-08, web-verified). Path-carrying links
  (`/sites/…/Shared Documents/…`, `?id=…`, `/:f:/r/…`) list fine through
  the SharePoint connector. Say so; do not promise a listing.
- **A settings delete that writes at once asks first.** Methods,
  standard roles, standard fields, health-check questions and ritual
  categories persist on the click; each × now runs `confirmRemoval`
  (`app/src/prompts.ts`) naming the item and what losing it means
  (Ben, 2026-10-08: a standard role went with one click). Draft lists
  that save from the bar keep a plain × — Discard is their undo.
- **A form never closes on a click outside it.** Edit details, Create
  initiative, the priority dialogs, prompts, escalation, the column
  chooser — buttons or Escape only (Ben, 2026-10-07: an edit lost to
  a click off the box). Pickers and viewers may still dismiss.
- **A finding that needs the directory is appended, never awaited.**
  The health report paints the pure `controlHealth` result at once
  and the pool / directory checks (`peopleIssues`) arrive after it,
  with "Not checked" lines when a lookup fails (2026-10-06).
- **A multi-value taxonomy column needs a multi-value editor.** The
  tags editor was a single select for a `TaxonomyFieldTypeMulti`
  column: it replaced every tag and prefilled only the first, which
  read to a controller as "couldn't add a tag" (feedback round 1,
  2026-10-06). `PrefillValue.terms` / `AddFieldValue.terms` carry the
  list; `taxonomyTermsOf` is the one reader.
- **A chosen column order is the person's.** `buildRegisterColumns`
  sorts by the dictionary only for DEFAULT sets; a view's own set
  (`keepOrder`) keeps the chooser's drag order (2026-10-06 — the
  chooser had promised it since 2026-07-30).
- **A part done is not the action done — until every part is.**
  `settleFromParts` (shared/schema/actions.ts) is the one rule: the
  hub's "my part" tick applies it both ways, the store's write
  applies the closing half. Before 2026-10-06 the hub only marked the
  part and the action stayed open everywhere else.
- **Admin over an initiative is ONE rule**: `adminOver(i, scope)` with
  `adminScopeFor(role, site)` (`improvement/initiativeModel.ts`) — a
  super admin everywhere, a site admin over their own site's initiatives
  (including ones that also span it). Every edit door, the confidential
  view, the health, endorsement and stage gates ask it; never test
  `role === "siteadmin"` at a surface (2026-11-01). And a screen resolves
  the VIEWER'S roster row directly (`viewerPerson`), never only by
  finding it in the full list.
- **A probe measures the NEGATIVE shape too, and timing beats theory**
  (2026-11-01, `docs/membership-roads-2026-11-01.md`): the one-user
  Graph path road answered 200 for a member and looked like the fast
  gate — until the non-member run showed its 404 names the GROUP id,
  word for word a broken link. And the "slow" group listing measured one
  call at ~110 ms, faster than the filter query, so the gates kept it;
  the seconds were serialised reads and a first load waiting on them.
  Switch a road only on a measured win for both answers.
- **A day is not 86 400 000 ms.** Date arithmetic walks by calendar
  FIELDS (`new Date(y, m, d + n)` — `addDays` in
  `shared/schema/buckets.ts`), never by adding milliseconds: across a
  daylight-saving change the ms walk lands at 23:00 the day before and
  a bucket start slips a day. Two tests were green in Brisbane (no DST)
  and red once the Mac sat in Auckland (2026-11-06). Run a date test
  under a DST zone (`TZ=Pacific/Auckland npx vitest run …`) before
  trusting it.
- **The SDK's `retrieveMultipleRecordsAsync` returns ONE page** — 500
  rows by default, with a `skipToken` for the next. `allWhere`
  (`store/dv.ts`) asks for 5000 a page and follows the token to the
  end (2026-11-01: production's roster passed 500 and the Users register
  showed 500). A direct `Service.getAll({ top })` is a deliberate bound;
  anything meant to be "every row" goes through `allWhere`.
- **Clearing a Dataverse lookup on update sends `null`** for the
  `@odata.bind` property; `undefined` is stripped by the SDK and the
  old reference stays (`savePriority` never un-parented a priority
  until 2026-10-02).
- **`BoardGrid.setTiles` is a no-op on unchanged input.** A tile
  mounted before its data existed (the charter binding loads after
  the first paint) keeps its first picture until
  `gridView.refreshLive()` re-mounts it — `renderTiles()` alone does
  nothing there (2026-10-01, the third layer of the stale charter).
- **Store reads are cached** (`app/src/store/changes.ts`, 60 s, by
  topic): every new reader of initiatives / boards / drivers /
  palettes / people goes through the cached function; every writer
  goes through `writing()` (above). Action saves also fire the DOM
  event `ltk-actions-changed`; boards, the hub and the initiative
  band refresh on it.
- **One write path, one read path.** Anything that must hold for EVERY
  action (initiative id, confidentiality, board id) lives in
  `store/actions.ts` — `upsertActions` and the `visible()` filter on
  every read — never in a surface (2026-09-16/23: three surfaces
  disagreed because a stamp lived in one creation flow).
- **The Users register's grid template is shared by header and rows**
  (`app/src/style.css` `.app-user-head` / `.app-user-row`): adding a
  control means widening both (2026-09-17).
- **Every `<button>` wears `.app-btn` / `.app-btn-primary` /
  `.app-link`** — a browser-default grey button is a defect Ben spots
  at once (twice, 2026-08-29 and 2026-09-08). `button.app-link` is
  reset globally.
- **Harness pages** (`app/harness/`, launch config `pdca-harness`) are
  the screenshot road for controls; the series store is aliased to an
  in-memory stub. Anything reading live tables is Ben's hosted check —
  confidentiality checks need TWO accounts.
- **Confidentiality is app-level** (initiatives, meetings, actions):
  say so plainly when asked; the rows stay readable via Dataverse.
- **A template's board layout is sacred**: seeding, reset and
  add-card keep each card's `pos`/`nav`; never renumber
  (`improvement/boardLayout.ts`, 2026-09-17).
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
  stored per person per org); ONLY `customiseInto` copies a priority —
  cascade, adopt, pull and "Extend to <year>" keep the row, so a new
  priority field needs carrying in that one place. Prod: import the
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
- **One rule, applied everywhere it matters.** A rule that must hold
  for every action or every card lives in ONE pure function and is
  applied at the screen for an honest picture AND at the store's
  write as the backstop (`actionEndorsement.ts`, `actionLinks.ts`,
  `tileActions.ts`, `splitWho`, `reschedule.ts` — a due-date move is
  recorded and asked about by the action dialog and the Gantt from the
  one rule, never by a card); surfaces never carry their own copy
  (2026-09-30: the present view's metric cell, the actions tile and
  three who-pickers had each drifted from the main rule).

## Key docs

- docs/issue-review-prompt.md — HOW AN ISSUE EXPORT IS REVIEWED, from
  2026-11-26 (Ben's standing process): four phases with a stop after
  each — triage table, deep review with options, the plan document
  `docs/issue-review-YYYY-MM-DD.md` covering every issue, close-out
  with `issue-resolutions-YYYY-MM-DD.csv` (one row per issue id, the
  Dataverse row id exactly as exported). No code in phases 1–3. Never
  mark an issue Resolved without evidence it was built and tested.
- docs/field-interface-plan-2026-11-29.md — the field document
  interface (v0.102.0): the review, Ben's answers, seven stages, each
  walked, built and test-walked; saved views by site; the scanner.
- docs/issue-review-2026-11-29.md — the round that found the two
  identifiers (sign-in name vs mail address) and the one-shot launch
  payload.
- docs/uat-proposal-2026-10.md + docs/uat/ — UAT runs in the app: the
  script format, the two tables, Settings → UAT, the testers' tab.
- docs/release-gate-2026-10-31.md — the release gate and the 2026-11-02
  finding (why no build had promoted itself; the stamp rules).
- docs/membership-roads-2026-11-01.md — the controller-standing probe:
  why the gates list the group, the remembered standing on open.
- docs/cadence-current-state-plan-2026-11.md — the Utilities app and
  its first tool, decisions, the Phase 0 calendar probe, the tweaks.
- docs/backlog.md — decisions of record and the open queue; its head
  carries the current state and the recent decisions.

- docs/sharepoint-writes.md — the SP write cookbook (VULI vs connector
  patch, moderation, dates-in-locale vs ISO).
- docs/deployment-cookbook.md — adopted operational recipes.
- docs/deploy-to-new-org.md — full new-org/prod setup incl. permission
  levels and content-approval site steps.
- docs/leanboard-phase5-plan.md — the DMS lifecycle + date model record.
- docs/ui-standard.md — the visual UI standard (tokens, page anatomy,
  overlays, wizards, settings lists). Read BEFORE styling any new
  surface; state colours ALWAYS resolve through the site state palette.
