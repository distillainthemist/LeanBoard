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
node tools/org-key-gate.mjs
node tools/help-gate.mjs
node tools/tell-gate.mjs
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

**No size is refused** (Ben, 2026-12-29: "we shouldn't impose arbitrary
limits on KB, though we should look for all potential to optimise").
The chunk report prints each chunk and what has grown most; read it
after a build, and look for the cause of a jump. Never move or drop a
feature to fit a number, and never bring a ceiling back. What loads
WHEN is still a rule. When a mounter needs a pure helper that
lives in a settings module, extract it to a UI-free module (the
`controls/CanvasCard/draft.ts` precedent, 2026-08-16 — importing
`canvasFields.ts` had dragged 26 kB of settings editors into the board
path).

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
- Whether Power BI is signed in cannot be read, so nothing asks. A
  sign-in on one Power BI card did not reach the others: the board had
  loaded each frame on its own sign-in page, and a persistent frame is
  never reloaded while its address is unchanged. `embedReload.ts` (Ben,
  2026-12-24, over a brief that proposed a panel and a guess from the
  window's focus): the first time a person leaves a Power BI card they
  opened, the Power BI frames NOBODY HAS OPENED are reloaded, once;
  everything else is a deliberate press ("⟳ Reload Power BI reports"
  in a board's ⋮, a card's own ⟳ through `setExternalRefresh`). Never
  reload by itself a frame a person has opened: their filters and page
  are in it. Never add to `embedFrames.ts` for this: it is in the
  shell, and the reloader finds the frames by the key each host
  carries. A prompt that appears by itself waits on a probe of the
  focus signal in the player (`docs/backlog.md`); do not build it on an
  unmeasured signal.
- The card walk mounts the NEXT card before tearing the previous down
  (hold-until-ready). A card's teardown must release only ITS OWN
  resources — never a global "park/close everything".
- Dialogs opened by app code need an `.app-dlghost` (toolkit CSS vars);
  inside `.app-editor-host` it must be `flex:0; height:0` or it takes
  half the card.
- Browser-platform behaviour changes with every Chromium release, and
  the client's browser is usually newer than what you know: web-verify
  how the platform behaves today before sending Ben down a diagnostic
  path. The 2026-08-17 Power BI embed saga cost a day of DNS/VPN/proxy
  tests that Chrome's own design post ruled out in one paragraph; the
  real cause (Windows work-account SSO broker × Local Network Access in
  a nested frame the player does not delegate to) is in the deployment
  cookbook.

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

## Lessons ledger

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
- **A link to ONE action is `actionUrl`** (`links.ts`, 2026-12-22;
  launch parameter `ltkaction`, the id alone): every message about an
  action carries it, never the board's link. The hub takes the held id
  once (`takePendingAction`) and `actions/actionLink.ts` reads the
  action, goes to its home (`homeHashOf`) and opens it. It has no
  route of its own: the shell is what everyone
  loads first. A new launch link is HELD for the hub
  (`launchHolder`), not routed. Another app builds the same address;
  the Power Fx for one is `docs/canvas-app-actions-powerfx.txt`.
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
  left AND when the app is put away (2026-12-29): a new save on a delay
  registers with `onLeaving` (`shared/ui/leaving.ts`), or a phone locked
  within half a second loses it. Never `whenSettled` inside a function a tracked write calls —
  it would wait for itself (2026-10-01).
- **Nothing waits for good, and no place stands empty** (2027-01-01;
  the blank screen and the endless spinner, issue review 2026-12-30). The
  player keeps no clock: an answer that is lost never comes. A read goes
  through `store/dv.ts`, or is wrapped in `answered` (`store/reads.ts`,
  60 s); a write holds the reads 15 s from when it set out
  (`WRITE_HOLDS_MS`). A tab, card or page whose code loads on demand is
  mounted with `loadInto` (`loading.ts`), never `void import(…).then(mount)`;
  a screen's boot ends in `bootFail(host, what, again)`, with `routeAgain`
  for a whole screen.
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
  complete circle applies it both ways (`tickPart`), the store's write
  applies the closing half. Before 2026-10-06 the hub only marked the
  part and the action stayed open everywhere else. The hub has had no
  tick of its own since 2026-12-23: its rows are `actionRow`.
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
- **The hub's actions are read again when the person comes back**
  (Ben, 2026-12-29): the tab pressed, or the window returned to, by ONE
  rule, `comeBack` (`actions/comeBack.ts`). A read that lands over
  something being written loses it: a new thing on the Actions tab that
  a repaint would spoil goes into `isBusy` (the control) or `held` (the
  hub).
- **Every tab of the hub looks for changes when it is pressed or come
  back to, and updates in place** (Ben, 2026-12-29: "in a way that looks
  for changes in background then updates vs full reload"). ONE rule,
  `keepFresh` (`app/src/keepFresh.ts`; architecture has the table). A new
  tab calls it, and a tab that starts to draw from another table adds
  that table to its `tables`, or a change there is never seen;
  `keepFresh.test.ts` holds that every tab has it. `read` touches
  nothing on the screen: it answers HOW to show what it read. Never a
  spinner, a cleared list or a timer. A new popup or menu that must not
  be repainted under goes in `HELD_OPEN`.
- **A board keeps the columns it was set** (Ben, 2026-12-29). Only
  the phone rule lists a wall (`wantsList`, under 600 px of its own
  width). My floor of 2026-10-30 listed any wall with a column under
  288 px, so five or six columns never showed on a laptop. Never bring
  a width-per-column rule back: a small card is pressed to be read.
- **A card people type in draws again only what changed** (2026-12-29). The
  Canvas drew itself whole when one field was left or its save landed:
  the next field lost its cursor, or the press on it. `repaint` in
  `controls/CanvasCard/editor.ts`: a box being typed in is never touched,
  and nothing is replaced between the mouse going down and its click.
  Never call `render()` from a save that lands. A field open for typing
  is `SCREEN_ONLY` with a `PICTURE_ONLY` twin.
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
- **Ask Dataverse for what the screen shows, and look at its answer**
  (2026-12-29, the data review's step 1; the figures are in the backlog).
  A board reads its living rows and ONE meeting's (`liveRowsOf`,
  `rowsOfMeeting`, `readInstance`), never every row of the board. A list
  of meetings is `InstanceHead[]`, a type WITHOUT the layout: never add
  the layout back to it as "", which reads as "this meeting has none" and
  gets written over. A list of BOARDS is the same, `BoardHead[]`: a screen
  that needs layouts asks `boardLayouts` for those boards (2027-01-02). The settings rows are one shared read
  (`settingsRows`, light columns; `putSettings` to write); a value that
  is read to be changed and written back is read afresh (`settingsNow`),
  and a Settings tab drops the copy when it opens. Many metrics are read
  by `readLasts`, never one by one. A bare `Service.update(…)` or
  `.create(…)` RESOLVES when refused: `settle` it (`store/dv.ts`), and
  say it (`guardSave`); `dataReads.test.ts` scans four stores for one.
  The harness's Dataverse returns only the columns asked for, as the real
  one does: a store that forgot one fails there. It refuses a second row
  of a key too (its `KEYS`): a new key in the schema is added there.
- **One record of a meeting, and who is on which action** (2026-12-29,
  the data review's step 2). WHICH meeting a record is, is `meetingKey`
  (`store/meetingKey.ts`) and nowhere else: the schedule's own rule (the
  day, a check-in shares it), never the minute. A meeting's address
  carries its record (`meetingAt`, `meetingOf`), because two can share a
  minute. A schedule row's `time` is the RECORD'S own, its `iso` the
  planned minute the hub's links name: never use one for the other (a
  ritual with check-ins keeps its planned times). A meeting's stored time
  is LOCAL with a "Z" on it: compare it with now through `meetingTime`,
  never `Date.parse`; day or night is `shiftAt`, never an hour written
  here (2026-12-31).
  WHICH meeting a board opens on when nothing named one is `openingMeeting`
  (`store/openingMeeting.ts`; Ben, 2027-01-02) and nowhere else: the day's
  (by shift, the shift it is), else the closest that was STARTED. A door
  that only shows links to `STARTED`, not `LATEST`, and asks nobody to
  start a meeting.
  NOW, for a meeting, is its SITE'S (Ben, 2027-01-01): `nowAt(board.zone)`
  (`shared/schema/siteClock.ts`), never `new Date()`. Home alone places a
  meeting by the person's clock (`inst.here`), and a meeting's time shown
  to somebody on another clock has theirs beside it. What is not a meeting
  (due dates, messages, health checks, metrics) keeps the person's today. A person's actions are found by rows of `ben_ltkactionperson`
  (`rowsOfPerson`); the action's JSON is the truth, and only
  `upsertActions` changes who is on an action: a second place that did
  would leave the rows behind until the weekly check. `actionsForViewer`
  gives the OPEN ones and those closed in the last week, never all: a
  list that needs closed ones asks for its own (`actionsFromSource`). A
  key in the schema is `Active` only when `data/verify-schema.mjs` says
  so; the deploy's "created" is not that.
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
- **Releases — the record is `docs/release-record.md`,** not this
  file: what each release carried, its schema, what production had to
  do and what went out unseen (also `docs/backlog.md`, "Released in
  …", and the ledger in `docs/leanboard-cascade-improvement-plan.md`).
  Read it before answering "what shipped in vX" or "what must
  production do for vX", and add each new release THERE. Three things
  hold for every release. A schema change makes it SOLUTION-CARRYING:
  production imports the managed solution FIRST, then installs the
  app. Once the new build runs in an environment, Settings → the
  release policy → "Lock every older build": an older bundle saves a
  row without the newer fields and drops them. Dev has no second
  account, so what needs two people goes out unseen and is recorded as
  unseen, never as tested.
- **Standing rules, by area.** Each names its one function or file;
  the record says which release made it and why. Never write a second
  copy of any of them.
  - **Priorities.** The priority popup is the one place a priority is
    changed: Details holds every field with one Save
    (`mountPriorityFields`); there is no Edit form and no second
    cascade road (`priorityDialog`, `cascadeDialog` and
    `cascadeTargetList` are deleted). What an org holds of a parent is
    read from the children — `ownVersions`, `holdsAsWritten`,
    `versionsHere`, `recordAfterUnlink` in `priorities/model.ts` —
    never from `childPriorityId === ""` (still written, decides
    nothing). A priority is copied in ONE place, `copyForOrg`
    (`priorities/lifecycle.ts`), used by Customise (`customiseInto`)
    and by a cascade taken back; cascade, adopt, pull and "Extend to
    <year>" keep the row, so a new priority field is carried there.
    The Cascade tab is one list (`priorities/cascadeRows.ts`); a
    take-back copies, moves initiatives and actions, releases the
    org's own versions, THEN cuts the link (`applyTakeBack`). Cascades
    run two levels at most. A metric reaches a tile from the
    priority's own measures (`priorities/measures.ts`: `MEASURE_CAP`
    4, `INITIATIVE_METRIC_CAP` 8); a star on an initiative's metric
    OFFERS it (`priorities/tileOffer.ts`), never takes it silently. A
    priority's Updates tab (key `commentary`; `priorities/updatesTab.ts`
    over `updatesModel.ts`) is the one place to read what was said
    under a priority: the primary initiative's commentary as it always
    was, then each other initiative's LATEST update
    (`latestUpdatesOf`, one read a dozen, only when the tab is opened —
    never put an update's words on a row or a list, which would add a
    read to every visit) and the comments lately made on its actions. A
    pillar's follow link is set in one place, the year-change panel
    (`priorities/yearChange.ts`; `followsOf` / `withFollows`). A
    pillar's NAME FOR A PERSON TO SEE is `pillarLabel(pillar, site)`
    (`priorities/model.ts`; 2026-12-24, issue 13): the name the site of
    the organisation in view has given it (`Pillar.siteNames`,
    `ben_sitenamesjson`), else the company's. NEVER draw `pillar.name`
    in a screen: thirty reads in six files were moved to the rule, and
    `sitePillarNames.test.ts` scans for their return. To find the
    readers of a field, rename it in its interface and let `tsc` list
    them: a search for the word would have missed half. The company's
    own editors (Settings → Priorities, the year-change panel) and a
    card's stored pillar keep `name`. The column is each SITE'S to
    write: `saveSitePillarNames` alone, one column a row from the row
    as it stands; `savePillar` writes it only on a new row (a successor
    at a year change carries the names of the row it follows) and
    never on an update, or a pillar saved from Settings would undo a
    site's change. Named in "Site names for pillars…" in the Priorities
    ⋮ by the site's own admin or a super admin
    (`canNameSitePillars`), never at the company's level. The admin
    table words a sub-pillar by each priority's OWN site. A short
    description is one paragraph (`oneParagraph`). A department's part
    of a shared priority is `priorities/orgPart.ts`. An action raised
    ON a priority is keyed `priority:<id>@<org mark>`
    (`shared/schema/actionLinks.ts`) and shows only at the org that
    raised it. The status rule is `improvement/status.ts`; a metric's
    value is `metricValueOf`; an initiative's row is
    `improvement/initiativeRow.ts`, wherever it is drawn.
    A year NOT YET BEGUN holds only what is planned into it:
    `yearBegun`, `endsBefore`, `reviewDue` and `plannedOut`
    (`priorities/model.ts`) take TODAY's year as well as the year in
    view, and `visibleFor` leaves out what is `plannedOut`, so the
    matrix, tallies, walk and poster follow together; what waits is a
    row of the decision zone (`zoneRow("plannedOut")`,
    `plannedOutCard`), never a band of its own. A priority's sub-pillar
    for a year is asked as "is it a COLUMN" (`pillarIdIn` over
    `pillarsLiveIn`), never by the sub-pillar's own years alone. A list
    of years is `periodsOnOffer(…, ahead, back)`: a CHOOSER takes the
    defaults (`YEARS_AHEAD` 10, `YEARS_BACK` 1), a FILTER over what
    exists passes 1 and 0. A priority proposed because an initiative is
    shown elsewhere is `priorities/initiativeProposals.ts` (rules) and
    `store/initiativeProposals.ts` (reads and writes): newly added
    organisations only, the primary priority only, the same company
    only, and "driven by" is DERIVED (`driversOf`), never stored. The
    org drill-down menu is built in ONE place, `orgMenuEntries`
    (`app/src/orgMenu.ts`), for Priorities and Improvement alike.
    ASKING TO LINK (2026-12-21, issue 12): a person who may not link
    an initiative to a priority (`canLinkInitiative`) ASKS, and those
    who manage the priority's organisation (`canManageOrg`: the right
    to create a priority there) approve or decline. A request is NOT a
    link: it is its own column, `ben_linkrequestsjson`
    (`improvement/linkRequests.ts`, pure), never an entry among the
    links, and until approved the initiative counts nowhere under the
    priority. Its ONLY writers are `store/linkRequests.ts` (`askToLink`,
    `withdrawAsk`, `decideLink`), each from the row AS IT STANDS and one
    column at a time; `saveInitiative` never writes the column, and its
    merge keeps a link an approval added when the copy saved was read
    before that approval (`linksToSave`). Never remove that guard: an
    initiative is saved whole from many screens. The approver's cards
    are one piece (`priorities/linkAsks.ts`) for the decision zone and
    the Initiatives tab; the requester's side is `improvement/linkAsk.ts`
    (`settleAsks`, after the save, for Edit details and a new initiative
    alike). Both messages are offered through the one panel
    (`offerStepMessage`, steps `link-asked`, `link-approved`,
    `link-declined`), never sent. This partly reverses 2026-11-06:
    linking upward is possible again, WITH that organisation's approval.
  - **The admin table** (`app/src/admin/`, 2026-12-21, issues 2 and
    11): one year's priorities with their initiatives, for a site or
    super admin, over the Priorities screen ("Admin table…" in the ⋮ of
    Priorities and of Improvement, which hands over with
    `OPEN_ADMIN_KEY`). **IT HAS NO WRITE OF ITS OWN**, and that is the
    term on which "the popup is the one place a priority is changed"
    was widened to a second surface: a priority's cell opens THAT FIELD
    of `mountPriorityFields` (its `parts`) and saves through
    `applyPriorityFields`, the ONE save, which the popup's Details uses
    too. The OWNER's cell opens the picker itself (`editOwner`,
    `setOwner` on the handle) and saves the choice at once: A FIELD
    THAT OPENS A DIALOG CANNOT LIVE IN A POPOVER, which sits above a
    dialog and closes at a press outside itself, so the choice was
    dropped (test 14). I had written "the owner's picker … saves" in
    its UAT case without pressing it; an initiative's cell opens the one form (`openEditDetails`);
    archive is each thing's own; moving actions is `applyLink` for a
    ticked set, each action taken AS IT STANDS at the move, never from
    the copy that was ticked; an action's words open the dialog every
    card uses (`openActionEditor`, the Gantt's road). Only "Close initiative…" is new: `closeOpenActionsOf`,
    then the initiative's own move to Completed. Never give a cell a
    save of its own. A TICKED SET has one button, "n actions ticked ▾",
    and a menu (2026-12-24, issues 16, 4 and 6; "Move n actions to…"
    read as cut-off text): Move (`applyLink`), Close (the store's
    `closeActionsById`, the rule "Close initiative…" uses, for what
    reads Open in the table) and "Close and copy to another
    initiative…" (Ben: each year keeps its own record). The copy is
    `continuedCopy` over the dialog's own `duplicateAction`: the parts
    as they stand, every comment, who raised it, a "Continued from"
    comment; attachments, the reschedule history and escalation stay on
    the original, which closes as DONE with "Continued in". THE COPY IS
    WRITTEN BEFORE THE ORIGINAL IS CLOSED, so a failure never leaves
    work closed with nothing in its place. The "Actions" filter (issue
    15) lists what it found (`AdminInitiativeRow.shown`) and never
    changes the count cell, which is read from every action; typed
    words find actions by what and who too. Its rules are pure (`adminModel.ts`). The screen's
    `render` keeps `.app-adm` over it through a repaint, as it keeps a
    popup: without that the table went at its first save.
  - **Actions.** `alignPdca` (`shared/schema/actions.ts`) is the ONE
    rule levelling an action's status with its PDCA state; the kanban
    column follows it. A new action needs Action, Who and Due: a red
    asterisk on the label and Raise / Save disabled until then — the
    standing way to mark a required field in a card dialog. A comment
    can tell the others: `commentAudience` (the assignees and the
    raiser, never the writer), the mark `ActionComment.told`, the host
    hook `setActionCommentTeller`; `mergeComments` keeps the mark from
    either copy.
    A press of the complete circle is undone EXACTLY: `tickStateOf`
    before the press, `restoreTick` to put it back
    (`shared/schema/actions.ts`); `completeCircle` remembers it for the
    sitting and offers "Completed. Undo". `reopenAction` (into Do) is
    for a reopen with nothing remembered, as report 21 decided — never
    use it to undo a press. Anything new that a press changes on an
    action goes into `TickState`. The support flag is `supportFlag()`,
    a chip in `--ltk-flag`; a card's left edge means done / overdue /
    open and nothing else. An initiative's people reach an action form
    with their role (`assigneesFrom`, `Person.role`).
    A NEW ACTION IS TAKEN FROM `onCommit: (saved) => …`, never from the
    `action` handed to `openActionDialog` (2026-12-29): "Raise and add
    another" raises several from one opening, and a host that used its
    own copy would save the first one again. A card's actions inside a
    dialog are `actionList` (or `openActionManager`), never a card's own
    loop over `actionRow`: it is what brings the list, or the form with
    its unsaved words, back (`over`, `DialogHandle.setAside`). A card
    that is dragged inside a list that scrolls passes `holdToDrag` and
    is never given `touch-action: none`, which stopped every swipe.
    AN ACTION IS DRAWN AS A ROW BY `actionRow` (`shared/ui/actionUi.ts`)
    AND NOWHERE ELSE, the hub's Actions tab and My day included (Ben,
    2026-12-23, who chose the row AS IT IS over a hub-only relative due
    date and a lock mark): the hub drew its own until then, with a
    checkbox that had no undo and ticked the part of the person in
    scope. The circle is the viewer's own part in every scope. A list
    of actions the viewer holds no part of (the hub's "Supporting" and
    "Awaiting your endorsement") passes `noCircle`. The Issue is a
    heading only over an action's own words: with no Action the issue
    IS the row's text. The hub's add line (`renderActionComposer`)
    writes the typed words to the ACTION (`description`), never to
    Issue, under the personal key `hub:<id>`, and needs a due date as
    the dialog does; actions it made before keep their words in Issue.
    Closing a shared action from its dialog is
    `shared/ui/closingParts.ts`: Closed ASKS and does the parts,
    leaving Closed puts back what closing did, a circle pressed by hand
    ends closing and what it completed stands; Closed is never
    disabled.
  - **Documents and SharePoint.** Text goes into a SharePoint address
    through `spAddr` (`shared/sp/address.ts`) and no other way;
    `tools/address-gate.mjs` refuses the rest (its escape is the
    comment `address-gate: ok — <why>`). A comment never goes in an
    address: `checkInFile` and `approveFile` send it in the request
    BODY. The newer calls only — `Files/AddUsingPath`,
    `Folders/AddUsingPath`, `SP.MoveCopyUtil.CopyFileByPath`; the
    older ones decode a name twice. Bytes cross the connector with
    the body declared `format: "binary"`; an SDK bump re-runs the
    write probe and its binary steps must stay green. Never compare
    an address with the viewer's by `===`: the host names a person by
    SIGN-IN name, SharePoint and the directory by MAIL address
    (`app/src/identity.ts`: `asMine`, `isSelf`); people are written
    into SharePoint by sign-in name (`docs/sp.ts` `signInClaims`,
    `app/src/logins.ts`), and Teams retries a refused chat that way
    (`notify.ts`). A request is answered where it is met: who
    presides and the card's words come from `docs/requestsModel.ts`,
    and ONE set of answers serves the popup and Document tasks
    (`letReviewerIn`, `openApproveFor`, `openDeclineFor` in
    `docsScreen.ts`). A refusal reads in words (`spErrorText`,
    `compactReply`, `openFailureWords`). Never read "every available
    column" to open one document: open with the row in hand
    (`onRowOpen`), or ask for what `docs/openWords.ts`
    `rowFieldsToOpen` gives. A view's libraries are one, a SET, or
    all (`views.ts`: `DocView.libs`, `libsToSave`, `libsToOpen`);
    what a view asks of one library is `docs/viewFeed.ts`
    (`CARD_VIEW_PARTS` and its test force a decision when `DocView`
    grows). A tick tree is drawn once (`docs/tickTree.ts` over
    `docs/filterModel.ts`, `TermPick {id, only}`). The source file is
    offered by one rule (`docs/sourceDownload.ts`
    `sourceDownloadVerdict`). A term is its id (`savedTerms`,
    `matchesTermFilters`); every label sent to the term store goes
    through `storeLabel` (& → ＆) and every comparison through
    `labelKey`. The documents config is one JSON row with several
    in-memory copies: save through `saveAppDocsConfigKeepingSync` /
    `patchAppDocsConfig`, or a save undoes a background write. A sync
    never runs from a walk it cannot trust, and the Organisation set's
    company-level offset is CHECKED against the set's top level before
    planning. An ingestion run saves every outcome through ONE saver
    (`docs/ingestionRun.ts` `runSaver`), whose heartbeat is the sign
    of life; a release that touches the run is checked on a TEST task
    first. UAT-only libraries (`docs/uatLibraries.ts`) and a
    controller's site scope (`docs/siteScope.ts`) are APP-LEVEL —
    SharePoint's permissions are unchanged; say so when asked.
    From the 2026-12-17 round: a document controller is ALWAYS an
    owner/approver, and that pairing is one rule, `docs/groupRule.ts`
    (`poolBox`, `mayLeavePool`), read by the Users register's Document
    roles and by the Members dialog, with `removeFromGroup` as the
    backstop — never let the Owner/approver box of a controller be
    unticked again. "View as user" reaches Documents through ONE
    switch in `docs/docsScreen.ts` (`asUser`, read live): standing
    goes through `docAdmin()` / `inPool()` / `superHere()` /
    `roleHere()`, a library's rights through `permsOf()` and
    `docs/readerPerms.ts`, a document's gates through
    `lifecycleGatesFor` — a new gate in Documents reads those, never
    `meIsController` or `permsByLib` directly, or View as stops being
    true there. "Show only approved" means HAS AN APPROVED VERSION IN
    FORCE, and that is one rule, `docs/inForce.ts` (`inForce`,
    `revisionOf`): the feed asks for the approved and the working
    statuses and a working row is kept only at version 1.0 or above
    (a revision starts only from Approved; a document never approved
    is 0.x). `applyNonCurrent` applies it on every road rows arrive
    by; the "review due" lists stay approved-only on purpose. An
    earlier version's address is `historyUrl`, nowhere else. From the
    2026-12-21 round: a refused publish is SAID with SharePoint's
    reason and can be tried again. `publishReaderFacing` returns both
    roads' reasons (`bothReasons`); every step that publishes shows
    `publishAgainBlock` (`docs/publishAgain.ts`) under its result, and
    never fixed words with the reason dropped. Every retry goes through
    `publishAgain`, which READS the file's state first: a publish that
    ran out of time may have landed, and the forms road would then
    record a second, empty major. "Approved here, not published in
    SharePoint" is one rule, `docs/publishState.ts` (`unpublishedRow`):
    a row's text is only a CANDIDATE (it may miss, it must never accuse
    a published document), the overlay confirms it by a direct read
    before saying so, and the health check lists it
    (`approvedUnpublished`). Edit properties CLEARS a field the person
    emptied (`docs/clearFields.ts` `clearedFields`): one that had a
    value, was seen filled in this sitting, and is not required, the
    document id or Importance. "Seen filled" is the guard: a term
    field's value lands after the form opens. A health finding of the kind "no value in this
    column" is added with `addUnlessUnused` (`controlHealth`): where
    every document scanned has none it is one "Not checked" line.
    From the 2026-12-24 round: a RECORD's properties may be edited
    (issue 8; until then a record was evidence nobody could re-file):
    by a controller, singly and in bulk, and by its owner singly, but
    ONLY where SharePoint itself lets that owner edit the library
    (`mayEditRecordProps` in `docs/readerPerms.ts`; the app changes no
    SharePoint permission, and Ben took the owner over the
    recommendation). An edit on a record PUBLISHES, whatever its status
    reads (`landsPublished`), singly and in bulk. Renaming a record is
    still not offered. A controller's ingestion tasks are split
    (`splitOwnTasks`, issue 11): her own listed and counted on the
    button, the others under "Other controllers' tasks (n)".
    `canSeeTask` is NOT changed: every controller still sees every
    task, or a colleague's stalled run could not be ended.
    THE CHECK-IN IS `checkInStamped` (`docs/versionStamp.ts`; Ben,
    2026-12-30), never `checkInFile`: it writes DMS Version and Title first,
    for a Word quick part. `words` is ONLY what a person typed about the
    version (decision 1), never the app's own text and never an earlier
    version's words; Title is ALWAYS the file's name without its
    extension, so no form offers it. A refused stamp never stops a
    check-in. A step that then publishes passes `publishes`, or the
    publish makes a second version, one ahead of the stamp. `versionStamp.test.ts` scans for another road.
    ANOTHER FILE'S CONTENT OVER A DOCUMENT carries that file's own
    property values onto the record (measured, Ben, 2026-12-30): hold the
    columns first and put them back in the same check-out
    (`docs/columnSnapshot.ts`), what was empty too. A single term read
    from the item has a NUMBER for its name: take names from the rendered
    row. A document moving to a new template changes state only through
    `moveTemplateDoc`; the file format shared with the converter changes
    only with `docs/template-change-contract.md` and its version.
  - **The field interface and links.** `app/src/docs/fieldUi/`:
    `model.ts` is pure and a definition is self-contained, so the page
    reads ONE row before its list; `page.ts` runs over a `FieldSource`
    (the harness and the builder's preview run the same page). Route
    `#/find/<id>/<pick>…`, launch parameter `ltkfind`. A launch link's
    payload is held by `links.ts` `launchHolder` for 20 seconds and
    read by every mount — the hub mounts a tab's screen twice during a
    launch. A QR code carries the Power Apps MOBILE link (`links.ts`
    `mobileLink`); "Copy link" stays the web link. The only
    third-party code is `app/src/vendor/qr`, a COPY in the repo —
    never add a dependency to `package.json` for it.
  - **Finding a person.** Typed text finds a person by ONE rule,
    `shared/schema/personMatch.ts` (2026-12-22; Ben: "you have to be
    excessively careful about first name and last name entry"): each
    word typed must START a word of the name or of the email's own
    part, in any order, with case, commas, dots, apostrophes and
    accents ignored; a plain run of characters still matches, last, so
    nothing found before is lost. A picker asks `matchesWho` or
    `findWho` (better matches first, the caller's order kept within
    them) and NEVER `who.toLowerCase().includes(q)`: twenty-two copies
    of that were the fault, and `personMatch.test.ts` scans the source
    for its return. The directory (`searchEntra`) takes one term and
    matches its own way, so several words are asked up to three times
    (`directoryAsks`) and the looser answers kept only where they pass
    the same rule (`mergeDirectoryHits`); one word or an address is one
    call, as before.
  - **Shared UI.** `shared/ui/typeAhead.ts` `buildTypeAhead` is THE
    search-picker (`docs/peopleField.ts` sits over it,
    `docs/docSearch.ts` wears its `app-ta-*` classes, organisation
    owners go through `pickOwner` + `directoryRoad`); never hand-copy
    the pattern. An option of EITHER list never shrinks (`flex: none`
    on `button.app-ta-opt` in `style.css` AND on `.ltk-who-opt` in
    `shared/ui/baseCss.ts`): a column with a height limit squeezes its
    children before it scrolls, and a two-line name ran over the next
    option. I mended only the app's own list on 2026-12-22 and answered
    the report Resolved; the list that was REPORTED (the admin table's
    "Move to which initiative?") is the shared one and was mended on
    2026-12-24 (issue 5). Find WHICH list a picture shows, by its
    classes, before mending one. A date box's year stops at four digits
    (`capDateYears()` at each app's start), and a date filter acts
    only on a four-digit year. A dialog relays Escape to the focused
    field (`ESCAPE_RELAY`, `onEscape` in `shared/ui/dom.ts`); an entry
    dialog holds its primary button (`holdEntryDialog`); a required
    Documents field is `requiredMark` / `stillNeeded`. A tile rule is
    written `[data-ltk-tier="phone"].ltk-tile …` as well as the
    descendant form, because the board stamps the tier on the tile's
    own host. Five master colours are protected (`withProtected` in
    `shared/palette.ts`), and a name becomes a colour in one place
    (`paintPaletteColor`, `resolveStatusCodes`). A picklist metric has
    one options editor (`improvement/optionsEditor.ts`,
    `optionsModel.ts`; a label is 32 characters at most; an option is
    put in order by its grip, `draggableRow`, issue 7 of 2026-12-22).
    The app has
    one Gantt: it takes the kanban's groups in the board and
    initiative scopes, priority headings and one bar an initiative in
    the org scope (`improvement/ganttPriorities.ts`), its window
    arithmetic is `improvement/ganttWindow.ts`, and its card is
    "Initiatives Gantt". A good / bad or picklist READING becomes words
    and a state by ONE rule, `stateOf` (`improvement/vdt/model.ts`):
    `trackingDisplay` asks it for good / bad. The values grid stores the
    option's LABEL ("Good", "Bad"); the second reader knew only "1" and
    "0", so every tile, row and status read "No data" for a reading
    entered in the grid (issue review 2026-12-21, issue 6). A state is
    chosen from the grid's drop-down, good / bad and picklist alike. A
    stored value that is not a reading of the metric AS IT IS TRACKED
    NOW (an old number under a good / bad metric, an old state under a
    number) is never drawn, counted or taken as the latest:
    `isReadingOf` (`metricLocation.ts`), over the trend card's own
    `optionIndexOf` / `statePointsFromCells`. The Metrics card drew such
    a reading as the FIRST state until 2026-12-21. A picked state is
    saved at once and the cell remembers its write (`enterState`). An
    option's label is 32 characters at most (was 24; Ben, 2026-12-21),
    drawn on two lines of a state chart's axis (`axisLabelLines`). A
    state metric's TILE is a stepped line through its options' bands
    (`yearStateSparkSvg`, `statesDatedOf`; Ben, 2026-12-21, over the
    recommendation to keep the word): no word on the tile, the chip
    only for "No data", the label on hover; a metric's name on a tile takes two
    lines, and the cells of a row sit on its bottom so charts stay level.
    EVERY tile chart runs over the CALENDAR YEAR in view (2026-12-22,
    issue 5): January at the left edge, December at the right, each
    reading at its own date, the green and red zones stepping where the
    plan changes (`yearSparkGeometry`, `yearSparklineSvg` in
    `improvement/sparkline.ts`). The edge-to-edge sparkline of the last
    few readings is DELETED: two charts side by side were on different
    time scales and a changed plan showed only its last value. Whoever
    draws a row hands over the year (`InitiativeRowOpts.year`,
    `yearOfPeriod`), and a metric's value carries its dated readings
    and its plan's history (`MetricValue.dated`, `statesDated`, `plan`).
    A priority's TILE alone has a line of figures under each chart
    (`metricFigures`; issue 1): the latest reading and the plan, and
    nothing under a chip, which already says its word.
    A priority may carry an optional CHART SPAN (`Priority.chartSpan`,
    a `{ span }` entry of the objectives column; issue 8, 2026-12-21):
    set in "Edit objectives" by those who manage it, seen by everyone,
    absent = the standard view. Its rules are pure (`chartSpanOf`,
    `spanBuckets`, `spanTrendWindow` in `shared/schema/buckets.ts`;
    `spanChartWindow`). ONLY a host with no stored picture hands a span
    to the Metrics card (`MetricsCardSource.span`): an initiative's
    board and a meeting's card keep the standard view, because their
    picture is everyone's. The values grid has its own "?" (surface
    `imp.values`): a change to the grid updates those callouts. Under a
    chart span the grid OPENS on the months its chart shows
    (`pageOriginInSpan`, the grid's `openOn`; issue 4, 2026-12-22): the
    span's first bucket leads, so a span that fits the page shows
    whole. My rule of the day before opened it on its last page. A toolbar's wrap is MEASURED, never guessed
    from a width (`fitToolsRow` in `controls/ActionBoard/editor.ts`).
    CSS goes into a card's picture ONLY through `styleTextForXml`
    (`shared/export/styleText.ts`): a picture is an SVG FILE, and one
    raw `<` in a style comment broke every download from v0.85.0 to
    v0.104.0; `pictureStyleText.test.ts` finds every control's
    stylesheet by a glob, and `app/harness/pictures.html` runs the
    browser's own parser. A picture stored in those versions is
    repaired ON READ (`repairPictureMarkup` in `sanitizeSvg`), never
    rewritten. Something for the person editing only is marked
    `SCREEN_ONLY` (and its picture twin `PICTURE_ONLY`) so it is left
    out of the stored picture and the downloads. WHICH cards take the
    initiative's binding is `initiativeBinds` (`store/tiles.ts`), read
    by the overview and the focused card alike. The shared menu takes
    `{ columns }`; a menu is still never hand-built. An attachment's
    parent kind is read by `parentKindOf`; a parent that can be deleted
    removes its attachments (`removeAttachmentsOf`). An initiative is
    COPIED by opening the create form filled in (`duplicateDraft`,
    `improvement/duplicate.ts`) and never by copying a row: the form's
    fields only, a board of its own from the template, made by
    `createFromForm` like any other. WHERE A TEMPLATE IS OFFERED is
    one rule, `templateOffered` (`improvement/templateModel.ts`;
    2026-12-24, issue 10): active, its company or none, its SITES or
    none (`InitiativeTemplate.sites`, `ben_sitesjson`, set under Company
    in the wizard). It had been written twice, each copy knowing only
    the company; `templateModel.test.ts` scans both callers. Where no
    site is in scope the person's own decides. A renamed site is
    carried into the templates that name it. The Improvement
    tab's year is its own and opens on all years
    (`ImprovementView.period`, `rememberSharedOrg`); an initiative's
    start year is a field of the one form (`InitiativeDraft.period`).
  - **Organisation, teams and rosters.** An organisation's address is
    written and read ONLY in `shared/schema/orgAddress.ts` (four parts,
    five for a team; `tools/org-key-gate.mjs`); compare places with
    `orgWithin`, never by a key's text. A TEAM sits under an area,
    always, and is stored BESIDE the tree (`ben_teams`,
    `shared/schema/teams.ts`), never in it: the tree's stored shape and
    the SharePoint Organisation term set must not learn of teams. A
    roster pattern is named by `patternIdAt`, never by a fresh id made
    on a read; its `crews` are its PLACES. What a rostered meeting's
    roster is, whose an occurrence is and who attends are decided in
    ONE place, where a board is read (`store/boards.ts`
    `followingRoster` over `shared/schema/teamRosters.ts`:
    `followSitePatternInBlob`, `withMemberPlaces`, `withTeamMembers`)
    — a screen never works them out, and nothing derived is saved
    (`participant.crew` and anything `viaTeam` are never written). A
    read that the board path needs is asked narrowly and cached
    (`teamMembers`, `allSiteTeams`, `rosterPatternLibrary`). A rename
    is the place's row and the pass ("A place is its id", below).
    "Team" on screen means a team in the tree and
    nothing else; a place on shift is called by its own name. The
    Organisation editor, its team rows and the roster grids are modules
    of their own, loaded with their tab.
  - **Problems and cascaded messages** (the cards proposal, v0.107.0).
    A PROBLEM is a row of `ben_ltkinitiative` with `kind: "problem"`
    and its fixed fields in `problem` (`problems/model.ts`): the ONE
    read `listInitiatives` leaves it out and `listProblems` is the
    same cached read — never read the initiatives table another way,
    or every problem becomes an initiative on that screen. A problem,
    its order and a message are OPEN to anyone who can use the board
    (Ben, twice): nothing about them asks who owns an organisation. A
    problem's actions are linked ON THE PROBLEM (`problem.actions`),
    never on the action; an action reaches an initiative by `applyLink`
    alone. A Problems card that names categories offers ONLY those in
    its popup, and starts on the one it names if it names one
    (`categoriesOnOffer(all, current, only)`, `startingCategory`; issue
    2, 2026-12-22): a problem raised under another category vanished
    from the card that raised it. An action keeps its BOARD when a save
    arrives without one (`boardWhenUnstamped`, in `upsertActions`), and
    `actionsForBoard` finds an older unstamped one by its instance id
    and mends it: a problem's action never reached the board's Actions
    card. An initiative is created in ONE place,
    `improvement/createSubmit.ts` `createFromForm`, for the Improvement
    tab and for a problem made one. Each organisation's order and
    backlog are saved by reading the site's afresh and replacing its
    own entry (`store/problemOrder.ts`); on hold stands in the backlog
    by `withHeld`, nothing saved. A MESSAGE's row (`ben_ltkmessage`)
    holds only what its writer sets; what happens to it at an
    organisation is a MARK (`ben_ltkmessagemark`), and a send or a
    sign-off is only ever ADDED and folded in time order
    (`messages/marks.ts`: `reachOf`, `signedOf`) — never keep a
    delivery on the message's row, where two sign-offs in one minute
    would overwrite each other. Asking again is a new `rev`, nothing
    deleted. The one exception is a thread entry, its writer's to edit
    and delete (`messages/thread.ts`). Messages travel DOWN only
    (`concernsAt`); overdue is `messages/overdue.ts` over the site's
    own roster engine; started, running and stale are READ from a
    message's dates and nothing is written on the day. Where a board
    stands — its organisation, and the team on shift on a board teams
    share — is `store/boardPlace.ts`; one site's tree, rosters and
    owners are `store/siteTree.ts` (narrow, cached; `orgJson()` reads
    every site's row). Telling people after a step is the ONE panel,
    `openMessagePanel` with `stepRecipients` and "Skip", the step made
    first. A card's own settings go under "Card specific"
    (`CardSettingsEditor.setCardSpecificSlot`); the studio's
    `editable()` is about STANDARD CONTENT and is never a settings
    switch. A card popup's footer is pinned: `.app-modal-pinned` with
    a scrolling `.app-cp-modal-body`. A card's table is kept only
    where its columns fit, MEASURED (`fit`), and is blocks otherwise.
  - **The Advanced winning conditions card** (2026-12-21,
    `docs/advanced-conditions-plan-2026-12-21.md`; architecture §3.12).
    A NEW card type beside today's: today's card (`ConditionsCard`) is
    not touched by it and keeps good and issue only. **An id is the
    history.** Rows, conditions and fields are keyed in the series by
    FIXED ids, never by a name, and nothing mints a new id where an old
    one can be kept: `parseAdvConfig` gives settings without ids an id
    from POSITION, never a random one (a random one lost every mark at
    the next open — found in the harness before it shipped), and the
    builder's rules (`controls/AdvancedConditions/build.ts`) hand a
    place's plain row to its first roster, id and all. Every rule is
    pure and lives with the control (`types.ts`, `rosters.ts`,
    `build.ts`); the app's three files (`app/src/conditions/`) draw the
    builder, read and write the series, and follow a rename. A mark is
    made in the WIDE cell of the chosen day or shift; a narrow cell is
    history and pressing it chooses its day (Ben's choice, D2). A
    carried field's entries sit under the `c|` prefix so the look back
    is one read: a field's value is read through `readField` and
    written through `fieldWrite`, nowhere else. The crew on shift is
    worked out, never stored. The card's stored picture is the
    MEETING'S own day and shift: `generateSnapshot` does nothing while
    the card is stepped elsewhere. Its mount is a lazy chunk, so
    `mounterWiring.test.ts` does not see it: `advConditions.test.ts`
    holds its setters instead. The BUILDER is seen in the real card
    studio, `problems.html?studio=1&type=AdvancedConditions`, never
    only in the card's own harness: the studio keeps a card-specific
    pane out of the page until its tab is opened, so nothing in it may
    wait on `isConnected` (test 1 of the round failed on that).
    A pane that redraws itself by emptying its box holds the box's
    height while it does (`paint` in `advancedSettings.ts`): emptied,
    it collapsed and the properties pane jumped to its top on every
    change (test 5).
    THE CARD STORES ITS SITE (`AdvConfig.site`) and it, not the board's,
    decides what the builder and the running card read. "Replicate"
    copies a card word for word, so a copy moved to another site keeps
    the old one (issue 7, 2026-12-24). The builder SAYS so and offers
    one button (`siteDiffers`, `takeSite` in `build.ts`); it never
    changes the site unasked (Ben chose that over a card that follows
    its board). `takeSite` drops a ROSTER's row even in a kept area: an
    older pattern's id is its position in its site's list
    (`patternIdAt`), so the old site's could pass for another roster of
    the new one.
    A rule that rewrites a board's STORED manifest reads a slot's
    settings under `settingsJSON` (`slotToJson`), never `settings`, the
    parsed slot's name (`store/cardPlaces.ts`): the first such rule read
    the wrong one, its test made up the same shape, and no card
    followed a rename (test 11). A test of stored JSON builds it with the store's own writer.
  - **The Capture list** (2026-12-21, issue 1; architecture §3.13). A
    card type of its own BESIDE the Capture card, which keeps its one
    record and is not touched: never give the Capture card a second
    store. Each entry is ONE row of the dated series (`e|<id>`, dated
    the day it was added, its cells in the long value): the list is
    read from its newest end (`listNewestByPrefix`) and never whole
    unless the person asks, and a write is one entry's row, never the
    list. Every rule is pure and lives with the control
    (`controls/CaptureList/types.ts`); its editor is built from the
    Capture card's own pieces (`fields.ts`, `addRow.ts`), so a new
    column type reaches both. The stored picture is the NEWEST entries:
    `generateSnapshot` does nothing while the person looks through all
    of them. Its mount is a lazy chunk, so `captureList.test.ts` holds
    its setters. A row's cells keep keys the card does not draw (a
    column since removed), on a read and on a save.
  - **The personal plan** (`app/src/plan/`, 2026-12-24; architecture
    §3.14; the walk, P1 to P6, is in `docs/backlog.md`). "My plan" on
    the hub's Actions tab is ONE person's own GTD view of their actions
    (Ben: "definitely … a GTD framework (not ZTD)", "a personal view of
    how they are working to get actions done"). **IT NEVER CHANGES AN
    ACTION** beyond what every card can do (the circle, the dialog) and
    no other person's screen reads it: never add a road from `plan/` to
    the actions store, never draw a plan's list, context or day on a
    board, and never give it a Today list or a daily limit (those are
    ZTD's, offered and refused). Four fixed lists; THE INBOX IS NOT
    STORED (no entry = Inbox). An action late or due today ALWAYS shows,
    whatever "not before" day was set (`pressing`): never weaken that,
    it is what keeps a personal day from hiding late work. Such an
    action is NOT OFFERED a day at all (test 4): the menu row is greyed
    with the reason and a drop on the column is refused in words
    (`Zone.why`). Setting one changed nothing a person could see, and
    Ben took the card staying put for a fault. Every rule
    is pure (`plan/model.ts`); the one value is
    `ben_ltkuserprefs.ben_plan`, written by `changePlan`
    (`store/plan.ts`) over the plan AS IT STANDS and tidied there
    against the person's WHOLE list (`tidy`: a partial list would drop
    entries). The view and its store are a chunk of their own, imported
    dynamically by `screens/hub.ts`; the hub (`controls/LeanHub`) knows
    nothing of lists, hands the host a box (`setPlanRenderer`) and
    keeps it through its own repaints. ONE dynamic import
    (`plan/entry.ts`), and `store/plan.ts` reaches the person-row
    service through `store/config.ts` (`userPrefsService`): the shell
    carries every chunk's NAME in its preload list, so a new chunk
    anywhere adds a little to what everyone loads first.
    Columns need 1,000 px of the
    view's OWN width, else the page of groups. A review that is due is
    said in grey and never by a message. Privacy is APP-LEVEL: the row
    stays readable through Dataverse; say so when asked. Left out, said
    to Ben: placing several actions at once, a guided review, a "track
    this" mark on single raised actions, own lists.
    **A CARD is drawn by `actionCard` (`shared/ui/actionCard.ts`) and
    nowhere else**, as a row is by `actionRow`: it was lifted out of the
    Actions card's kanban for the plan's columns. Its Issue shows only
    over an action's own words, the row's rule. `planWiring.test.ts`
    holds all of this.
  - **Three doors of 2026-12-24.** A MEETING's board has ONE ⋮, a
    button at the right end of its toolbar (Ben, at test 4: "move the
    overall kebab up as a button, and have edit meeting within that"),
    where an initiative's board has its own. It holds "Edit meeting"
    for whoever `ritualStanding` (`screens/ritualScope.ts`) says may
    manage the ritual (the Rituals list's one rule, asked with what the
    health check's block already read, so no read is added; issue 1,
    Ben chose the wizard over the list and the owner as well as
    admins), "＋ Ad-hoc meeting" and "🔗 Copy link to this meeting".
    The link is the RITUAL's (`boardUrl(board.boardId)`), never the
    selected occurrence's: Ben reversed "the copy-link follows the
    selection". The scheduler pane draws no ⋮ of its own there
    (`setHostMenu`); never put a second one back in its title row. A priority's "Complete…" is a
    header button after "Add initiative" (`completeInHead` in
    `priorities/lifecycle.ts`, issue 18), outline, guarded like the
    menu's entries; it stays in the ⋮ on a phone, whose header is
    already three rows deep, and while a cascade waits for an answer
    there. An Improvement view is a link (`improvement/viewLink.ts`,
    `impview`, issue 12): it is laid into the session's memory before
    the tab reads it, never applied by a second road.
  - **The top bar's way out.** Home is on every operational screen and
    means one thing: the hub, on the tab last used. An INITIATIVE's
    board shows "‹ Back" too (to where it was opened from, a priority's
    popup reopened), and has both since 2026-12-21 (issue 10): never
    make Back skip the popup to serve "go home". `main.ts` is the
    shell: read the chunk report's `index` line after touching it.
  - **Issues, load and the second app.** `issues/status.ts` is the
    one status list; `issues/answersCsv.ts`, `answersApply.ts` and
    `importAnswers.ts` are the CSV round trip. A report says where the
    app sits in the window (`issues/viewProbe.ts`: `inView`, `page`,
    `screen`; issue 3, 2026-12-22), for a white lower half of the
    screen nobody could reproduce. Those lines FOUND it (2026-12-24,
    issues 2, 3 and 9; four reports read "page: … 1732 high in 866"):
    a page-level dialog host that wears `.ltk-root` stood a whole
    window high under the app, because the base stylesheet is injected
    AFTER `style.css` and its one-class rule beat the app's one-class
    zero-size rule. I had written here that the app's layout could not
    draw it. A page-level host's size rule is written with TWO classes
    (`.app-dlghost.app-quickadd-host`, `.app-dlghost.app-fi-dlghost`),
    every host that wears `.ltk-root` wears one of them, and it is made
    ONCE and kept (`pageHosts.test.ts`). A rule in `style.css` that
    must beat a control's stylesheet cannot rely on order. The warm-up waits for
    the first screen (`store/reads.ts`), and Priorities, the hub and
    the boards show super admins a load readout (`loadTiming.ts`,
    `loadReadout.ts`): a new read in one of their openings is wrapped in
    `clock.timed`, and never waits for a read it does not need.
    Many writes of one job go through `eachTogether` (`store/dv.ts`),
    which ends only when every write has, so a clear-up after a failure
    misses none. LeanBoard
    Utilities asks for the Outlook connection only.
- **Lessons the rounds left about HOW to work.** Check a plan, and a
  backlog line, against the code and `git log` BEFORE sizing or
  walking it: plans have described trees already replaced and work
  already shipped. Measure through the connector before choosing a
  coding; dev's libraries are small, so a request that is cheap there
  can be the one that fails in production. Before adding a read "so
  the next screen has what it needs", check the next screen does not
  already fetch it. A harness's made-up data must have the LIVE feed's
  shape. Look at the PHONE layout before saying "everyone sees it".
  Before building a parallel thing, look for the precedent.
  `repeat(0, …)` is invalid CSS and takes the whole declaration with
  it. Read the chunk report before `npm run push`. Check `date` before
  dating a record.
  A fault that needs a real hand cannot be found with scripted events:
  they land in one instant and cannot fall between two passes. Twice
  on 2026-12-15 I "fixed" a dropdown that was never the cause, because
  my test clicked faster than the page was moving. Count the page's
  changes AT REST (a MutationObserver for a second or two) before
  blaming what was just built — the fault was five weeks old and in
  another file. A native select that acts and resets itself is not a
  menu: use `openMenu`. Never commit while a push to dev is running:
  the push gate reads HEAD, and a record committed beside it turned a
  good build into a refused one. And read what is already there before
  calling something new: I proposed a shift pattern as a new concept
  on the day I found it had been in Site cadence for months.
  A claim that something "never broke" or "is read nowhere" is only
  as good as the search behind it: in the 2026-12-13 round I said
  stored pictures were untouched after testing ONE way they are read,
  and that the Priorities screen never read an initiative's other
  organisations after searching for the field's NAME (it reads it
  through `orgsOf`). List every reader before saying none. "View as" a
  plain user is a way to see a road that needs someone without rights,
  from one account.
  From the cards proposal's last three pieces (2026-12-15 to 16): a
  harness's made-up HOST must have the real one's shape — two faults
  in a card's settings could not show until the harness opened the
  real card studio. A push's exit code says nothing: one failed on a
  DNS error and still ended 0; only "App pushed successfully" in the
  log counts. Before saying "the app does not do that", look: I told
  Ben no message was offered when a priority is proposed, and it is.
  Before building a popup, a list or a picker, find the app's own
  (`.app-modal-pinned`, the tick tree, the message panel) — I built
  six popups whose footers scrolled away, beside the rule for it. A
  grey hint in a box says what the box is FOR, never a made-up entry.
  A table change updates `docs/architecture.md` in the SAME commit;
  piece 3's columns went in without it.
- **A save writes what the person changed, and a refused one is said**
  (2026-12-25, from the end-to-end review). One tick on the hub re-saved
  forty actions and put back a colleague's wording on another. A caller
  with a whole list passes `onlyChanged` to `upsertActions`; never add a
  second write path for actions. A cleared date is `null`: the SDK drops
  `undefined`, and the old value comes back. Marks go through
  `applySeries`, never a service call of their own. A save a person makes
  by editing goes through `guardSave` (`prompts.ts`); a `console.warn` is
  not telling anyone. An action a dialog hands over is saved by
  `keepActions` (`actions/keepActions.ts`), and a copy of an action made to
  be changed and saved is `copyOfRead`, never a bare spread. A mounter calls its editor's `destroy()`: emptying
  the host leaves listeners on the window. A list that is a flex column
  with a height limit gives its children `flex-shrink: 0`, or they are
  squeezed before it scrolls. "Show only approved" is `applyNonCurrent`
  on EVERY road rows arrive by, and the query asks for the fields it
  reads (`nonCurrentFields`).
- **Two people may have one card open: a save lays only what changed over
  the record as it stands** (Ben, 2026-12-29). A card kept in one record
  is saved through `openCard` / `openStored` (`store/openCard.ts`) and
  nowhere else; `saveCard` has that one caller and `openCard.test.ts`
  scans for another. The merge is `shared/schema/docMerge.ts`, for every
  card and for an initiative: a card type whose pieces HANG TOGETHER in a
  new way (one names another, two fields are one value) says so there
  (`TOGETHER`, `prepare`, `settle`). A new card whose reader fills in or
  mends what it reads goes in `cardDocs.ts`, or what it filled in is
  saved as the person's change. A new list's pieces carry an `id`; a list
  without one is merged as one value. An initiative's object carries the
  row it was read from: change it in place or by `{ ...i }`, never build
  one by hand and save it over a row. A count that people add to is a sum
  of rows, one a window (`paretoCounts.ts`), never one shared total.
  WHAT ANOTHER CHANGED COMES ONTO THE OPEN CARD by `live/takeIn.ts` alone:
  a new card's mounter calls `takesIn` (`takeIn.test.ts` holds the list)
  and its setter must paint without saving, or two windows answer each
  other for ever. It is shown only when nothing of this window's is
  unsaved and `personIsBusy` says no: a new form, menu or drag that a
  repaint would spoil goes in `HELD_OPEN`. Never bring an object level
  with the store under an open form; the form's save would then undo the
  other person's change and tell nobody. A card whose marks are rows of
  the series hands `takesIn` its `rows` (`liveRows`, `live/rows.ts`) and
  calls `rows.edited()` BEFORE each write: without it a read begun before
  the press takes the mark off the screen again. Two windows of any card, side by
  side: `app/harness/twopeople.html?card=<type>`.
- **What a person can reword has an id, and what points at it holds the
  id** (Ben, 2026-12-29: "We do need to have proper IDs in place"). A
  metric's options, a roster's places and a rotation's topics share ONE
  rule, `shared/schema/namedIds.ts`: found by id, then by a word it had
  before (`was`), then by its word now; one stored without an id gets
  the same id from its words on every read (`firstId`), never a random
  one. The words are always kept beside the id: older builds read them,
  and they are what a lost thing is found again by. A card's own rows that
  hold recorded marks (winning conditions, the status tile's states) are
  the same (2027-01-01): `optionIds` on the settings field, and the list
  can be dragged, so nobody types it over to make room (`retypedRows`
  copes when they do). A word nothing
  answers to is NEVER matched by guess: it is a line with "It's now…"
  (`lostWordsList`, `shared/ui/lostWords.ts`), and a person says. A new
  list a person names things in uses these two files. A reading is
  matched to its option by `shared/schema/optionReadings.ts`, never by
  its label. A read of a reading's cells carries `long`: dropping it
  loses the id, and lost the Advanced conditions card's long entries.
- **A place is its id; its name is a copy** (Ben, 2026-12-29;
  architecture §3.9a). A store that reads or writes a table with a
  company, site, department, area or team on it takes the service through
  `placed(service, table)` (`store/placed.ts`; `placed.test.ts` scans).
  Screens go on holding a place by its names: they are always today's. A
  new table or column that holds a place goes in `placeRows.ts`, in the
  schema with `ben_placeid`, and in the pass's `SERVICES`
  (`placeWork.ts`), or a rename leaves it behind. NEVER write a rename for
  one table: a rename is one row of `ben_ltkplace` and the pass. A name
  nobody knows is listed for a person ("Unknown organisations"), never
  matched by guess. ON SCREEN it is an ORGANISATION, never a "place" (Ben,
  2026-12-30: "misleading"; a roster's Places are positions on a shift and
  keep the word), and one is chosen from the TREE, each indented under
  what it is in (`shared/ui/orgOptions.ts`). The settings tree holds each
  one's id beside its name and is read by the id (`settingsNowOf`); the
  tree is saved by `saveSiteDepartments` alone, which keeps the ids. An
  action's two stamps hold ids: never write a rename to actions, and
  re-stamp (`queueRestamp`) whatever can MOVE. A place is archived, never deleted, and never by inference:
  a place missing from the tree is left as it is. A card's setting that
  names a place or a pillar is a field of kind `place` or `pillar`, never
  a text box: it stores the names, and the store puts the id beside them.
- **One rule, applied everywhere it matters.** A rule that must hold
  for every action or every card lives in ONE pure function and is
  applied at the screen for an honest picture AND at the store's
  write as the backstop (`actionEndorsement.ts`, `actionLinks.ts`,
  `tileActions.ts`, `splitWho`, `reschedule.ts` — a due-date move is
  recorded and asked about by the action dialog and the Gantt from the
  one rule, never by a card); surfaces never carry their own copy
  (2026-09-30: the present view's metric cell, the actions tile and
  three who-pickers had each drifted from the main rule).

## Telling people (issue review 2026-12-17, issue 17)

**A message is never sent as a side effect of doing something else.**
Ben, 2026-12-18: "the default/design should never be to auto-message
… and present the teams and email (with bias to teams) options for the
user to decide whether to use or not." Until then eleven places sent a
Teams card by themselves. This REVERSES the rule of 2026-11-26 (every
document hand-over sends its card at once, after "a review nobody heard
of"); what that rule was for is kept another way, below.

- **Offer, three ways, and no fourth.** Inside a dialog after its
  step: `attachNotifyPanel` (`docs/notifyPanel.ts`). After an act with
  no dialog of its own: `offerToTell` (`app/src/tell.ts`), which opens
  the app's one message panel (`actions/message.ts`). Where each person
  must be written to SEPARATELY (the Issues desk: one message a
  reporter, never a group that puts every reporter in one room):
  `tellChoice` (`tell.ts`).
- **A hand-over must be ANSWERED.** Where a step passes work to
  someone (`handsOver`, a flag, a reply to a reporter) the panel has
  three buttons — "Send on Teams" first, "Send by email", "Don't tell
  them" — and the dialog's Close is held until one is pressed
  (`mustChoose`). Not telling is a press of its own, and the line then
  says so. A notice nobody waits on is offered and free to be left.
- **Teams leads, email stands beside it, and the two buttons read the
  same everywhere**: "Send on Teams", "Send by email".
- **`tools/tell-gate.mjs` keeps it** (in `npm run gate` and CI): only
  the files it lists may call `sendNotifyTeams` / `sendNotifyEmail`,
  each a place where a person presses a button that says it sends. A
  new sender is NOT added to that list by default — it offers.
- Left as they were, by Ben's choice (deliberate presses, Teams only):
  the health report's "Teams digest to controllers" and the "Tell the
  others" tick on an action comment. Do not add email to them, or a
  record of whether anyone was told, without asking him: both were
  offered and not taken.

## Help callouts (docs/help-callouts-plan-2026-12-17.md)

**Lesson (2026-12-17): a scripted click proves nothing about whether a
person can reach a button.** I sent the executive summary's help to
Help in the top bar, "tested" it by calling `.click()` on that button
from the harness, and told Ben it was seen. The summary is
`position: fixed; inset: 0` and lies over the bar: he could not press
it. When the thing under test is a control a person must find and
press, look at a picture of the screen and press it by its place
(`computer` click), or at least ask `elementFromPoint` what is on top.

"Help" in the app's top bar, and a "?" in a popup's own header:
numbered markers on the live screen and a list of what each thing is.
Stage 0 (the engine, on the Priorities matrix), stage 1 (the rest of
Priorities: a priority's popup and all its tabs, adding and pulling a
priority, the decision zone, the executive summary) and stage 2
(Improvement: the list in its three views, a new initiative and Edit
details with the Add metric popup, an initiative's board) built
2026-12-17 and released in v0.108.0; stage 4 (the dot) built the same
day; the plan document holds every decision.

- **A SCREEN is opened from the top bar, a POPUP from its own header**
  (Ben, 2026-12-17, after testing a "?" in the matrix's toolbar: "Could
  this always live at the top right of the app?"). A screen says it has
  callouts with `helpSurface("pri.matrix", root)` where it is drawn, and
  `helpNone(root)` when what it shows has none (its phone layout); the
  shell's one Help button (`helpBarButton`, left of Add action) opens
  the screen on show and is GREYED where there is none. A popup covers
  the top bar, so it carries `helpButton("pri.popup", root)` beside its
  ✕. Never put a "?" in a screen's own toolbar. ANYTHING THAT FILLS
  THE WINDOW COVERS THE TOP BAR and is a popup for this purpose: the
  executive summary (`.app-cp-walk-fixed`) has its own "?" beside
  ✕ Exit summary. Before sending a screen's help to the top bar, check
  that the bar is still on show there.
- **A screen imports ONLY `app/src/help/help.ts`** (so does the shell): `helpName("pri.matrix.year", el)`
  on a thing a callout points at. The engine (`helpEngine.ts`), its rules (`model.ts`), its
  styles (`helpCss.ts`) and the words (`help/words/*.generated.json`)
  load on the first press of "?" and NEVER before — import gate rule D,
  and the chunk report fails if `helpEngine` or a words file is not a
  chunk of its own. `help.ts` imports nothing. Never put help styles
  in `style.css` beyond the buttons' few lines.
- **A piece drawn on several screens names its own parts, and its words
  are written ONCE** (Ben, stage 1 walk item 3; to be applied to every
  shared piece without asking again): the initiative's row, the action
  card and its row, the Gantt, a priority's fields carry `shared.…`
  names set in their own code (`helpName` from `shared/ui/helpName.ts`
  for anything under `controls/` or `shared/`), their callouts are in
  `docs/help/shared.md`, and a screen takes them with a `### use
  shared.initrow` line. `same: <name>` gives a callout another's words
  (it may keep its own title); `in: <name>` makes it a part of a
  callout its name does not extend (a screen's own star on a shared
  row). Never copy a shared piece's words into a screen's file.
- **A popup with tabs is ONE surface** (item 1): its header's callouts
  first, then each tab's; what is on the screen shows. A popup that
  asks ONE thing (a reason, a yes or no) gets no "?" (items 9 and 10,
  across the app): fix unclear words in the prompt itself. A card from
  an initiative's board shown inside a tab (the charter, the trend
  chart) gets ONE callout; the action card is the exception Ben chose.
  An ordinary popup's "?" goes in its title row with
  `modalHelp(m, helpButton("pri.add", m.box))` (`priorities/dialogs.ts`).
- **A field's callout is a DESCRIPTION** that reads right whether the
  person can edit or not (item 6), headed by the field's own label
  (`{label}`, read off `.app-field-label`).
- **The words are written in `docs/help/*.md` and nowhere else** (one
  file a tab, `prefix:` on its second line; a line beginning `>` is a
  note to the editor, not words). After editing one run
  `npm run help` from `app/` and commit the generated JSON with it —
  the help gate fails on a stale one. It compiles to the same bytes
  every time, so it never dirties a build.
- **A change to a screen updates its callouts in the same commit**, as
  a UAT case is. `tools/help-gate.mjs` catches a name with no words and
  words with no name; it CANNOT catch words that fell behind a changed
  behaviour — read the surface's callouts when you change what a
  control does.
- **A name is a plain string, first in the call.** The gate reads names
  out of the source; one worked out at run time is refused. A callout
  whose name extends another's (`…tile.edge` under `…tile`) is a PART
  of it: where the thing repeats, the engine marks ONE example.
- **The writing standard** (ASD-STE100's testable rules, 80% of shipped
  callouts): two sentences and a four-word title at most; 20 words for
  an instruction, 25 for a description; one instruction to a sentence;
  the active voice. FIRM, outside the 80%: two sentences, and the word
  list in `tools/help-parse.mjs` (`AVOID_WORDS` — "press" not "click",
  "priority" not "goal"). The gate prints every break on every run.
  Do not repeat a button's label in a callout: write `{label}`.
- **Markers, the ring and a lit line are dark or grey, never green,
  amber or red**: those mean status on the screens being explained.
- **The help layer never alters a screen's elements** and closes only
  on a deliberate act (Escape, "?" again, ✕). The screen under it is
  held still; a popup's help is its own "?" — do not make help follow
  the person from surface to surface without asking Ben (he was offered
  it and chose held still, stage 0 walk item 1).
- **A card on a board shows a PICTURE of its content** (`BoardGrid`'s
  snapshot), so nothing inside a card can be marked from the board:
  an initiative's board has one callout for "a card"
  (`shared.board.card`). I told Ben the action card's and the Gantt's
  callouts would show on the board for nothing; they do not. Help on a
  board is for an INITIATIVE's board only (`screens/board.ts` says
  `helpSurface("imp.board", parent)` and takes it back on leaving).
- **Where a shared piece's parts are split by another piece on the
  screen, split the piece**: the initiative form is `shared.initform`,
  then `shared.metrics`, then `shared.initend`, so the numbers run down
  the form.
- **The dot (stage 4).** A dot on Help, and on a popup's "?", on every
  screen where this person has not opened help (Ben, over my
  recommendation of a dot only until Help is first found), back when a
  screen GAINS a callout. A person's record is `help.seen` in their
  preferences — surface → the shape it had, `helpShape` = "hash of the
  callout names:how many" — written by ONE function, `markHelpSeen`
  (`store/config.ts`), and only when it changes. **The dot never causes
  a read:** the hub hands the record over from the preferences it
  already reads at start (`helpSeen`), and a screen reached without the
  hub has no dot. A FILE THAT OPENS A SURFACE (`helpSurface`,
  `helpButton`) must also import `../help/shapes/<prefix>.generated.json`
  and call `helpShapes(…)`, or its screens never carry the dot — the
  help gate refuses the file otherwise. **The dot lives in
  `app/src/help/dot.ts`, NOT in `help.ts`**: `help.ts` is in the shell,
  which everyone loads first.
  `dot.ts` imports nothing, is carried by the tabs and the hub, and
  paints the dot onto the buttons from outside; the import gate refuses
  the shell reaching it. Read
  the chunk report's `index` line after any change to `help.ts` or
  `main.ts`.
- **The app's own words and each screen's link (stage 3,
  2026-12-18).** One set for the WHOLE APP (the code has no row for a
  company: Ben chose the app over each company and each site), kept as
  one JSON value in `ben_ltksitesettings.ben_helpwords` on the app's
  row; edited in Settings → Help by super admins
  (`help/settingsTab.ts`, its own module). Every rule is in
  `help/overrides.ts` and nowhere else: `withOwn`, `isStale` /
  `shippedMark`, `linkFor` / `validLink` (https only), `mergeOwn`,
  `ownFromBoxes`, `countSeen`. An override changes a callout's heading
  and its sentences and NOTHING else: which things have callouts, their
  order and their numbers stay with the build, and a heading read off a
  control (`{label}`) is never replaced. An override of a `shared.`
  callout changes it on every screen that draws the piece. **The store
  hands help raw JSON** (`helpWordsJson`, `saveHelpWordsJson`,
  `allHelpSeen` in `store/config.ts`): the store may import only
  `help/help.ts` and `help/dot.ts` (rule D), so parsing stays in
  `help/`. **The engine reads the own words ONCE**, when help is first
  opened, never at start: do not move that read to the hub or the
  shell — it can be 30,000 characters. The editor fires `ltk-help-own`
  after a save. **A person's record of opened screens is the column
  `ben_helpseen`**, not `help.seen` in `ben_preferences`: that box is
  4,000 characters shared by every area, and I built stage 4 on it
  without checking its size (found at the head of the stage 3 walk).
  Before keeping anything that GROWS in `ben_preferences`, read the
  column's limit in `data/schema.mjs`. The count of use shows no names
  (Ben's choice); the record could give them, so do not add a list of
  people without asking him.
- **The rest of the app (Ben, 2026-12-31).** Help is on Home, meeting
  boards and their setup, every card's own screen, Documents, Value
  drivers, designing a board, every kind's card settings, nine Settings
  tabs, UAT and Report. His four decisions: full help on each card's own
  screen and on its settings; a phone has help wherever it draws the
  same elements as a computer and none (`helpNone`) where it has a
  layout of its own; the nine Settings tabs only super admins see get
  none; all of it in one round. New since stage 4:
  - **A NEW SCREEN, CARD KIND, POPUP OR CARD SETTING COMES WITH ITS
    CALLOUTS**, in the same commit. A new card kind gets a line in
    `app/src/cardHelp.ts` and a section in `docs/help/cards.md` or
    `tools.md` ending `### use shared.cardframe`; a new setting gets
    `callout: helpId("…")` in the registry entry.
  - **A SCREEN THAT HIDES THE TOP BAR carries its own "?"**: a card's
    own screen (`#/edit`), a document opened by a link (`#/doc`). The
    bar is hidden in `main.ts` (`bar.style.display`); look there before
    using `helpSurface`. I planned the cards' help for the top bar and
    only a picture showed that there is none.
  - **A popup opened by a control** takes `help: helpPopup("tool.x")`
    in `openDialog` (`shared/ui/helpName.ts`); the shell hands
    `helpButton` over once (`setPopupHelp`). A name kept in a table is
    `helpId("…")` there and `helpPut(id, el)` in the loop.
  - **`allow: task tasks`** at the head of a words file lets it use a
    word the standard avoids, only where a screen's own name has it.
  - **LOOK AT THE BUTTON, not only at what it opens.** `helpNow()` and any
    script press Help even where a style hides it or it is greyed: that
    is how a phone's hidden Help and a greyed one on a tab gone back to
    were nearly missed. Both showed only in a picture.
  - `app/harness/helpall.html` opens any card or screen with help
    (`?card=`, `?screen=`), and `helpNow()` there lists what is marked
    and what is written but not on the screen.
- Not built: phone layouts of their own; each company's or each site's
  own words; editing a callout in place on its screen (offered at the
  stage 3 walk, not taken).

## Key docs

- docs/advanced-conditions-plan-2026-12-21.md — the Advanced winning
  conditions card: the three ideas it replaced (a card composed of
  cards, a freer grid, a borderless board — reviewed and set aside),
  Ben's description, the nine points and five design items of the walk,
  what was decided while building, what went out unseen.
- docs/help-callouts-plan-2026-12-17.md — help callouts on the live
  screen: what the code showed, Ben's eight decisions, the stage 0 walk
  (six items), what loads and when, the stages. docs/help/*.md are the
  words.
- docs/issue-review-prompt.md — HOW AN ISSUE EXPORT IS REVIEWED
  (Ben's standing process from 2026-11-26, REVISED 2026-12-18 so that
  each issue's design is decided ONCE). Phase 1: triage, the code read
  for every defect, and a TRACK for every issue — FIX (a defect with a
  cited cause and one repair that adds nothing new: approved as a
  batch from one table), DESIGN (everything else: one message an item,
  the code read to building depth FIRST, Ben's answer final) or CLOSE.
  Phase 2: the design items, one decision a message, a clarifying
  question inside its own item. Phase 3: the build order as one
  message, then build; an item goes back to Ben ONLY as an exception
  (a finding that changes the decision, a choice it did not cover, a
  fix that fails the fix test) — there is NO walk of a tranche before
  building in an issue round. EVERY tranche is built, each committed
  with its checks green, before anything is tested (Ben, 2026-12-19:
  "build everything, the one test round"); then ONE push to dev and
  ONE test walk for the whole round, one test a message. A part of a
  test not reached, or a test put off to production, is recorded as
  NOT tested.
  Phase 4: close-out with `issue-resolutions-YYYY-MM-DD.csv` (one row
  per issue id, the Dataverse row id exactly as exported). The plan
  document `docs/issue-review-YYYY-MM-DD.md` covers every issue and is
  a record written as the round goes, never a stop. No code for an
  issue before its decision. Never mark an issue Resolved without
  evidence it was built and tested. The walk of every item before
  building still holds for PLANNED work (a stage, a tranche of the
  backlog), where the walk is the one decision.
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
  carries the current state and the recent decisions; the walk of the personal plan
  (2026-12-24, P1 to P6) is there, not in a plan document of its own.

- docs/sharepoint-writes.md — the SP write cookbook (VULI vs connector
  patch, moderation, dates-in-locale vs ISO).
- docs/deployment-cookbook.md — adopted operational recipes.
- docs/deploy-to-new-org.md — full new-org/prod setup incl. permission
  levels and content-approval site steps.
- docs/leanboard-phase5-plan.md — the DMS lifecycle + date model record.
- docs/ui-standard.md — the visual UI standard (tokens, page anatomy,
  overlays, wizards, settings lists). Read BEFORE styling any new
  surface; state colours ALWAYS resolve through the site state palette.
