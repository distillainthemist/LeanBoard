# LeanBoard visual UI standard

The app's design vocabulary as actually built (audited 2026-08-20 after
drift crept into the Improvement/Priorities work). This is the reference
for any new surface; deviations are bugs unless the design record says
otherwise. Keep it current: a deliberate new pattern updates this page in
the same commit.

## 1. Foundations

- **Font**: `"Segoe UI", system-ui, sans-serif`. Body 13–13.5px;
  meta/help 12–12.5px; tiny labels 11–11.5px.
- **Canvas**: warm neutrals. Ink `#26241f`; muted ink `#6d675c`; faint
  `#a39c90`. Surfaces: page white; panel `#faf9f7` / `#f4f1ea`; borders
  `#ece8e0` (hairline) / `#e4dfd6` (card) / `#d9d3c8` (control).
- **Accent**: `var(--app-accent)` (site branding; default `#2563eb`).
  Links, focus rings, primary-ish emphasis. NEVER hard-code an accent.
- **State colours** (Good / At risk / Issue / Info / Neutral) come from
  the SITE STATE PALETTE (`appPalettes().states` → `paletteMap`), keys
  `good` / `atrisk` / `issue` / `info` / `neutral`. Cards and screens
  store KEYS and resolve colours at render (`ragPaletteKey` maps
  green→good, amber→atrisk, red→issue, grey→neutral). **Never hard-code
  a state hex.** The two amber/red text tints used for prose warnings
  (`#7a4d00` on `#fff7e0`, `#b3261e` on `#fdecea`) are NOTE surfaces,
  not data states.
- **The one sanctioned fixed set**: PDCA tokens (Plan amber · Do blue ·
  Check green · Act purple, `PDCA_TOKENS`) — app-wide by design
  decision 5; they identify cycle position, not performance.
- **Sentence case everywhere.** All-caps only for tiny section labels
  (11px, `letter-spacing: 0.04–0.06em`, muted).
- **Touch**: interactive targets ≥44px on TV/touch surfaces; ≥30px
  minimum elsewhere. Status is always glyph/word + colour, never colour
  alone.

## 2. Controls

- **Buttons**: `.app-btn` (outline, white, hover accent), primary =
  `.app-btn-primary` (accent fill; the dark `#26241f` fill is reserved
  for overlay-rail primaries), danger = `.app-btn-danger`. Text-links =
  `.app-link` (accent, hover underline). **One solid primary per
  surface.** Secondary actions go behind a kebab `⋮`. **Never a plain
  grey button**: every `<button>` carries one of these classes;
  `button.app-link` is reset globally so the browser's default bordered
  grey button can't leak through (it did twice — capture card, values
  grid).
- **Inputs/selects**: `.app-input` (app screens) / `.ltk-mw-input`
  (wizard shells). Register filters are NOT selects: they are the
  filters popover (below).
- **Chips**: pill radius 999px. Filter/tag chips outline `#d9d3c8`,
  selected = dark fill `#26241f` white text. People = initials circles
  (`initialsFor`: given + surname; "Surname, Given (Org)" read in that
  order with the bracket dropped, 2026-10-01)
  (`.app-ib-avatar` / owner chips). Status chips tinted bg + strong fg.
- **Toggles**: `.app-tw-toggle` (self-updating). Segmented controls:
  `.app-docs-seg` / `.app-docs-segbtn(-on)` — rounded 8px frame, active
  side ACCENT-filled (the Documents look). The dark-filled `.app-cp-seg`
  in Priorities is legacy — migrate on touch. Inside ltk-prefixed
  surfaces (settings dialogs, wizard shells) the same look is
  `.ltk-cs-seg` / `.ltk-cs-segbtn(-on)` — never a row of grey
  `ltk-check` chips for mutually exclusive modes (Ben, 2026-08-30).
- **Tick trees — a parent's box reports, its "only" row picks** (Ben,
  2026-12-06; issue review 2026-12-02, issue 6). In the Documents
  filter tree a term under a ticked parent is never locked: unticking
  it leaves the parent part-ticked (the browser's own dash,
  `indeterminate`), and so every level above. The first row of an open
  branch is "<Parent> only", in italics — documents tagged at that
  level and no deeper. A click on a part-ticked parent ticks the whole
  branch; the next clears it. During a search the "only" row shows
  only where the parent's own name matches. A chip names three picks,
  then "+ n more", with the whole list on hover. The rules are pure
  functions in `docs/filterModel.ts` — draw from them, never from the
  list of picks.
- **The viewer's download — one button** (Ben, 2026-12-06; issue
  review 2026-12-02, issue 4). The header carries ONE download button.
  It saves the PDF version ("Download PDF"; "Download" for a PDF) —
  except for a document type ticked in Settings → Documents → Source
  file download, whose approved, published copy it saves as the file
  itself ("Download file"), the PDF then one step away in the ⋯ menu.
  Where the type is ticked and the file is not on offer (a revision in
  progress, superseded, view-only access) the ⋯ menu lists "Download
  file" greyed, the reason on hover. Never two download buttons in the
  header.
- **A tick tree is drawn by `docs/tickTree.ts`** — the filter pane and
  Settings both use it. Never draw a second one.
- **Date boxes — a four-digit year** (Ben, test walk 2026-12-06). A
  browser lets the year of a date box with no upper limit run to six
  digits. `shared/ui/dateYear.ts` gives every date box the limit
  9999-12-31 as it takes the cursor, in both apps and in the cards. Do
  not set that limit by hand; a box that needs a tighter one (no later
  than today) sets its own `max` and keeps it.
- **Menus — one menu for the whole app** (Ben, 2026-12-06; issue
  review 2026-12-02, issue 2). Every ⋮ menu, row menu and pick-one list
  under a button is `openMenu(button, entries)` from `app/src/menu.ts`:
  one look (`.app-cp-menu`, `.app-cp-menu-h` small caps section heads,
  `.app-cp-menu-sep` a hairline between groups, a destructive item in
  red, ●/○ prefix for radio-ish items), one behaviour. It opens under
  its button, above it when it does not fit below, and on the roomier
  side with its own scroll when it fits on neither — never off the
  window. One menu is open at a time; a second press of the button, a
  click elsewhere, Escape or Tab closes it; the arrow keys, Home and
  End walk it. A popup with controls of its own (the saved views with
  their name box, the priority picker with its search) is
  `openPopover`: the same box, placing and closing, and its controls
  keep the keys. A filter pane is a pane, not a menu: its own box
  (`.app-docs-filterpop`), placed by the same rule
  (`shared/ui/placePopup.ts`). Nothing else places a popup or builds a
  menu — `app/tools/popup-gate.mjs`.
- **Priorities grid columns** are `minmax(0, 1fr)`, every cell
  `min-width: 0` with `overflow-wrap: anywhere`: long titles and
  objectives wrap and the page scrolls vertically, never sideways (the
  "scroll" density for many columns is the one deliberate exception).
- **The top bar**: brand left; Report and Settings as text-links; the
  ONE accent primary at the far right is `＋ Add action`
  (`.app-btn-addaction`, 40px) — always present, always the same place.
  A new action starts linked to the board on screen, personal
  elsewhere.
- **The action dialog's "Linked to" field** (every dialog, one
  provider): a chip — kind pill, title, card — with ✕, or a search
  over rituals AND initiatives ("Search rituals and initiatives…",
  results grouped by kind, five each, a muted second line of
  organisation · owner; NOTHING is listed until something is typed —
  a suggested list cost the dialog too much height). ONE link at
  most: a ritual or an initiative, never both. An existing linked action always opens on its chip. A
  target the viewer may not see reads "not available to you" — never
  its title. Never a full list: it would not scale.
- **Initiative board**: a status band above the cards (stage and
  gate left, latest update right; cards `#fff` on the `#faf8f4`
  strip, uppercase 11px block heads, `.app-btn` / `.app-btn-primary`
  at 34px, `.app-cp-ov-link` for the quiet links — "View all stage
  details", "View all updates · n"). The STAGE BAR (2026-10-01) is
  one 34px segment per stage, 6px radius, 4px gap: done = the
  stage's PDCA colour filled with white text and a ✓, current = the
  PDCA tint with strong text, the 2px ink outline and 1.6× the width,
  future = `#f4f1ea` with faint text. Each segment leads with the
  single-quadrant disc (`pdcaQuadrant`: the stage's PLACE in the
  cycle, never the cumulative action disc, which reads as progress).
  Names ellipsise with the full name in the tooltip; below ~90px a
  done or future segment keeps only glyph + number, the current one
  always names itself. Head caption "Stage n of m · due … · k days
  over"; the gate in words and its buttons share ONE row under the
  bar, buttons right-aligned. The band's one solid button is the gate
  decision — "＋ Add update" is outline. The details pane
  opens from a full-height handle on the board's right edge (glyph +
  vertical caption, the card-walk rail's look), not a toolbar button.
  What a team must see every visit lives on the band; reference
  detail lives in the pane.
- **A limit on a text box is a count in its label line** (issue review
  2026-12-02, issue 1): "Short description 42/300" — the box takes no
  more at the limit; no sentence under the field says so
  (`.app-cp-count`). A one-paragraph box takes no Enter, and pasted
  line breaks arrive as spaces.
- **A switch that changes what the tiles carry sits in the header, in
  the tile's own order** — Description, then Objectives — each
  remembered per person per organisation and carried by a copied link.
- **A Priorities view travels as a link** (2026-10-07): the kebab's
  Share → "🔗 Copy link to this view" carries org, period, status,
  view, pillar filter, rule and toggles on the player URL (`prview=`);
  the item stays to say "✓ Link copied", and hands over the URL in a
  prompt when the host refuses the clipboard — the Documents view link
  and the initiative permalink's road.
- **A link to paste elsewhere is the PLAYER's URL** (`boardUrl`),
  never the page's own: inside Power Apps the page is an embedded
  frame on another domain, and its URL opens nothing. The initiative
  board's ⋮ menu offers `🔗 Copy link to this initiative`; it stays
  open to say `✓ Link copied`, and when the host refuses the clipboard
  it opens the standard "Copy this link" dialog with the URL selected
  (2026-12-06 — it was a text box inside the menu).
- **Going back** on an initiative board: `↩ Revert to this stage…`
  on each completed stage of the rail, `↩ Revert to an earlier
  stage…` (or `↩ Reopen initiative…`) on the ⋮ menu, `Withdraw
  request` / `Request again` beside the gate's other buttons on the
  band and the rail. The revert dialog follows the escalation
  dialog's anatomy: what happens in words, the choice, a required
  reason, removable recipient chips, send by Teams or email, the
  outcome reported in place.
- **The top bar** (2026-10-02): Report and Settings are outline
  buttons (`.app-btn.app-btn-bar`, 40px, white) at Add action's size;
  Add action is the bar's one solid primary. Order from the hub:
  Report · Settings · Add action. Off the hub the context button
  (Home, or ‹ Back on an initiative board) sits on the FAR RIGHT after
  Add action.
- **Collapsible tree rows** (Organisation page, 2026-10-02): a 26px
  borderless chevron button (`.app-org-toggle`, ▸ / ▾, aria-expanded)
  leads the row; a collapsed row keeps its name, actions and owner
  chip and adds a muted count (`.app-org-summary`, "3 departments ·
  7 areas"). Superadmins open on collapsed sites, site admins on
  collapsed departments.
- **The owner picker** (priorities, 2026-10-02): a Suggested section
  (small-caps head, the org's owner and its teams' owners) with a
  quiet "Search everyone on the roster" link beneath; typing searches
  the roster; an outline "Search the directory for “…”" button leads
  to Entra hits as person rows with a muted note line ("email · ＋ add
  to the app and choose"); the directory road shows for admins only.
  Errors in `.app-cp-err` under the list.
- **A form never closes on a click outside it** (2026-10-07): any
  modal with inputs (Edit details, Create initiative, the priority
  dialogs, prompts, the column chooser, escalation) is left only by
  its buttons or Escape — an edit must never be lost to a stray click.
  Pickers and viewers (card picker, people picker, the document
  overlay) may still dismiss on the scrim.
- **Multi-select on a register** (Issues, 2026-10-06): a 16px
  accent-coloured checkbox (`.app-issad-check`) leads each row outside
  the row's own button; a selection bar above the list reads "n
  selected · Select all shown · Clear … status · Export to PDF", the
  export being the one solid primary, disabled at zero.
- **The Gantt bar's "Show completed"** (2026-10-05): a standing
  `.app-tw-toggle` with its label (`.app-gx-toggle`) after the state
  assignee select, remembered per person; completed bars stay muted
  grey with the "Done" chip. There is no state filter: the state is
  on every bar and chip. The ⋮ menu holds export only — a filter that
  changes what is on screen is never hidden in a menu.
- **Priorities period picker is a lens** (2026-10-02): it lists every
  period a span touches and shows what was LIVE in the viewed year;
  a priority card past its planned end wears the amber flag "⟳ Past
  its planned end (FY27) — review". The Cascade tab's quiet links
  "Link to a parent priority…" / "Change parent…" / "Unlink" use
  `.app-cp-ov-link`; the parent picker lists candidates as full-width
  `.app-cp-reason` rows grouped by org, orgs above first, peers
  marked "· peer".
- **Priority popup tabs**, in this order: Initiatives, Actions,
  Commentary, Metrics, Cascade, Charter, History.
- **Present view (cascaded priorities)**: a full-height PREV / NEXT
  rail either side of the stage (72px, glyph + caption — the meeting
  ritual's card walk at TV scale), the neighbours named in the footer;
  the way out is `✕ Exit presentation`, top right beside the step
  counter — an exit is named for what it does, and sits where exits
  sit. A row carries what the main view carries:
  statement, owner, R/A/G tallies with the initiative count, and the
  SAME objective lines as the Objectives row (one builder,
  `objectiveLinesFor`) — a present view never paints its own version
  of a figure the main view shows.
- **A bound charter field edits like a free one**: in place for
  typing types (rich text shows its toolbar over the surface inside
  the field's own box), the card's own picker for the rest. Never a
  one-line prompt. The field wears its TARGET's type; the builder's
  bind select names that type beside each header field.
- **A ritual's sessions** (the meeting and its check-ins) carry a
  label; the calendar and My day name an occurrence "meeting: label"
  (the meeting alone without one). The scheduler row wears the label
  as a small pill (the ad-hoc pill's style) beside the time, or
  `check-in` when a check-in has none. Nothing else about the row
  differs, because nothing else does — it is the day's one record.
- **PDCA states** run Plan, Do, Check, Act, Closed, On hold — On hold
  after Closed (Ben, 2026-10-01).
- **The actions card** carries a `List | Kanban | Gantt` switch at
  the top LEFT of its body (an untitled card floats its menu top
  right); the card's configured view wears "This card's default
  view". Kanban columns are as tall as the tallest and never clip;
  each has a `＋` beside its count. There is ONE Gantt in the app —
  the priority popup's — wherever a Gantt appears.
- **Chips over a card's body sit in ONE flex row** (the embed card's
  `.ltk-em-chips`: Actions · present in its own window · open in a
  tab · refresh). Never one absolute offset per chip: each offset
  assumes the others' widths and presence, and two of them ended up
  on top of one another.
- **Who pickers** open on the board's OWN people — a ritual's owner
  and participants, an initiative's role-holders — as chips, capped
  at 20, with everyone else behind `Search everyone…`. ONE function
  decides (`splitWho`), for the action form and every card's picker.
  A surface with nobody of its own (a template, a form) opens on the
  search alone — never on a list of every user.
- **Awaiting endorsement** reads the same everywhere: an amber pill
  `◐ Awaiting endorsement` on rows, the amber banner under the PDCA
  state in the dialog (with `Send back…` and `Endorse` for an
  endorser, a one-line note for everyone else), `◐` in the tick. Send
  back always asks for a reason, in place.
- **PDCA state** in the action dialog is six states, three to a row:
  Plan, Do, Check / Act, On hold, Closed. On hold wears a pause
  glyph inside the ring, wherever a PDCA disc shows.
- **Comments** sit last in the action dialog: the trail, newest last,
  then a box with `Add`. A comment not yet saved wears a dashed
  accent border and "not saved yet".
- **Commentary labels**: Highs, Lows, Next, Support needed.
- **Never a browser-native dialog.** `prompt`, `confirm` and `alert`
  render unstyled and show the hosting domain as their title. The app
  asks through `prompts.ts` (`promptText` — one line, or `multiline`
  for a reason or a comment, `required` to refuse an empty answer,
  `danger` for a destructive confirm; `promptConfirm`;
  `promptUnsaved`); the controls through `shared/ui/dialog.ts` or an
  input in place. Prompts sit on the topmost layer
  (`.app-modal-top`), above the picker and any form that asks one.
  `tools/native-dialog-gate.mjs` scans the source for native calls
  and runs in CI.
- **Destructive steps inside a dialog confirm inline** (`.ltk-confirm`
  bar in the body, safe choice focused): taking an action off the
  card it hangs from, and **Cancel action**. One dialog at a time per
  host, so never a second dialog.
- **Scope bars** (Cadence, Actions): `Person | Organisation` select +
  a roster search with a "Me" shortcut, or the cascading site →
  department → area selects; flush left, no inset. Group-by chips
  ride the filter row, right-aligned.

- **Screen-mount cards** (Priorities, Documents, Actions Gantt): they
  render app screens, but still wear the SAME ltk title strip as every
  other card when a title is set (Ben's option 3, 2026-08-31) — empty
  title = no chrome, the shared rule.

### 2.x Search pickers are type-aheads (Ben, 2026-11-16 — the standing pattern)

Anything a person searches in order to PICK — a person, a ritual, an
initiative, an organisation, a term — is built one way. **Build it
with `buildTypeAhead` (`shared/ui/typeAhead.ts`, 2026-11-27)**: it
carries every rule below, so a new search writes only what it finds
and what a pick does. `docs/peopleField.ts` `docPeopleBox` is the
Documents people search over it; `listKeys` gives the keys to a list a
host draws itself (a grouped menu). Earlier hand copies of the same
pattern: "Search everyone…" (`buildActionForm`) and "Linked to"
(`buildLinkField`) in `shared/ui/actionUi.ts`, `docs/docSearch.ts`;
styles `.ltk-who-pop` / `.ltk-link-pop` in `shared/ui/baseCss.ts`;
`directoryLookup` in `app/src/priorities/dialogs.ts` for a modal
picker's directory half.

- **As you type.** Results follow each keystroke. No Search button, and
  no second step to reach a slower source.
- **The list floats.** It opens under the box, over whatever is below.
  It never pushes content down and never stretches the dialog or the
  page. The builder lays it over the PAGE (fixed, placed from the box,
  upward when there is no room below), so a short dialog or a
  scrolling pane cannot cut it off; where a scaled card traps a fixed
  box it falls back to absolute inside its relative wrapper, which is
  how the hand copies place theirs.
- **A known short list may show on a click** (`listOnFocus`): a field
  bound to one group lists the group before anything is typed. Nothing
  else lists unasked.
- **The list scrolls on its own**, capped at about 300px. This is the one
  allowed scroller inside a dialog body: it is a picker, not content.
- **A slow source searches itself.** Local matches show at once; the
  directory (or any connector call) is asked after a 350 ms pause once
  there are three or more letters — one call for what is in the box, a
  stale answer dropped by a sequence number, "Searching…" while it
  travels, its matches under their own heading.
- **Keyboard.** ↑ ↓ move the highlight, Enter picks it and NEVER submits
  the form around it, Escape clears and closes.
- **Focus stays in the box**: options take `mousedown` preventDefault;
  the list closes on blur.
- **Room for the answer**: the list may be wider than its box
  (`width: max(100%, 320px)`).
- **The box sits with what it finds** — the people search is the first
  cell of the people grid, the size of a person's box.
- **Optional says so** in the label ("Linked to (optional)"); no
  explanatory line under an empty search.

It does NOT replace a list of predefined choices: the participants'
tick-box grid stays, with the type-ahead beside or inside it. A text
filter over a table already on screen is a filter, not a picker, and
stays as it is.

## 3. Page anatomy (the Documents register is the reference)

1. **Title block** left: bold 20–22px scope title, muted subtitle,
   muted "n matching" count.
2. **Action cluster** right: solid primary (`＋ …`), outline `Filters`
   (badged `Filters · n` when active), `List | Tiles` segmented, `⋮`.
   Crumb-headed tabs (Priorities, Improvement) share ONE bar metric:
   `.app-cp-tvbtn` controls — 44px tall, 15px text, 12px gaps
   (2026-08-25 alignment).
3. **Filters behind the button**: a popover anchored under `Filters`
   (`.app-docs-filterpop`, scrolling body, placed by the one rule) — one
   `.app-docs-fgroup` per dimension with a small-caps `-label`, values
   as `.app-docs-fpill` pills (`-on` = accent tint; clicking the lit
   pill clears to "all"), footer `Clear all` / primary `Done`. Outside
   click and Escape close it; a pill click repaints the list beneath
   WITHOUT closing. The page's scope (site) is not a counted filter.
   Never a tinted row of labelled selects in the page (the Improvement
   tab's first cut — retired 2026-08-22).
4. **Tables**: a muted column-header row (12px, `#6d675c`, hairline
   bottom border), then FLAT rows with hairline dividers (`#f1efec`)
   and a subtle hover wash `#faf9f7` — not bordered card rows. A 4px
   left status edge is allowed where the design specifies it (the one
   full-strength state colour on a row).
5. **Group heads**: quiet 14–15px bold labels with counts; the divider
   belongs to the column-header row beneath, not a heavy rule.

6. **The phone register** (feedback round 1, Tranche D, 2026-10-07).
   Under 600px of the REGISTER's own width (`isPhoneWidth` on the
   wrap — the pane, never the window, because the hub can split the
   screen) `.app-docs-phone` turns the page into: search box (full
   width) + the depth toggle, the title, four native `<select
   class="app-input">`s stacked full width, 8px apart, 12px between
   blocks (library — "All libraries" or one,
   templates for controllers only; then organisation, document type,
   status — the site's filterable columns only, one pick each,
   hierarchy shown by indent), the applied-filter chips, the count line, a ONE-column
   list (`.app-docs-phonecell`: the Document cell with the title
   WRAPPING to its full length — the row grows — then status chip ·
   library · date on a meta line; no header row), the viewer. Hidden:
   the folders pane and its rail, Document tasks, Add, Filters, List |
   Tiles, the kebab, the star and row kebab — a phone is for finding
   and opening, not managing. A filter the select cannot express (the
   approved default is several terms) shows as a named option, never
   as "Any". The viewer under 720px of WINDOW width is full-bleed with
   the details pane under the preview. Native selects are right here
   (rule 3's ban is on a tinted row of selects in a desktop page).

7. **The phone frame** (mobile review M1, 2026-10-07). The frame
   reads the WINDOW (`@media (max-width: 599px)`), because the bar and
   the hub's tab strip are never split; panes that can be split (the
   register, a board) read their own width (rule 6). Under 600px: the
   bar's buttons are icon-only 44px squares (⚑ ⚙ and the one solid ＋;
   words stay in `title` / `aria-label`); the hub's tabs wrap
   onto two rows, every tab on show (Ben, 2026-12-29: the strip that
   scrolled sideways hid Actions and Documents with no sign of them);
   an action row is two lines
   (tick · disc · title wrapping in full, then with · due · flags); the
   Actions head stacks with the add field full width and the state
   chips in one scrolling row; Settings shows "best on a desktop"
   (`.app-phone-only`) on every tab except My profile and Users, the
   two a phone is for (Ben, 2026-10-07): the unsaved-changes bar wraps
   with its buttons on their own line; Users opens with the add-person
   card already open, the search full width, the filter selects gone
   and each person's six controls behind an Edit ▾ toggle
   (`.app-user-edittoggle`, `.app-user-row-open`). Rituals and the
   admin tabs stay desktop. Harness and dev pages carry the viewport
   meta.

8. **Boards and the card walk on a phone** (mobile review M2,
   2026-10-07). The BoardGrid turns into a LIST by its own width
   (`LIST_MAX_WIDTH` 600, read mode only): one tile per row in reading
   order (`listOrder`: row by row, left to right), 4:3, the body
   scrolling, no column heads or empty cells; a live card is mounted at
   the slot's natural size — never the 640px stage scaled down, which
   is 7px text — so each card's own tile layout reflows. Tapping a tile
   opens the card as on the desktop. The board screen under 600px of
   window width: one column; the details & schedule pane is a bottom
   SHEET (fixed, 82vh max, scrim behind, its own "✕ Close") opened from
   a short "Details" / "Details & schedule" button (`.app-phone-only`);
   the desktop toggle and the initiative handle hide; picking an
   occurrence closes the sheet. The walk stacks PREV above and NEXT
   below the card as 44px bars naming their card, hides an absent rail
   and the Present button, and keeps the windowed tabs at 150px each.

9. **Priorities on a phone** (mobile review M3, 2026-10-07). Under
   600px of window width (`isPhoneWindow`, a card mount excepted) the
   tab is `.app-cp-phone`: the period lead, then organisation, period,
   status and pillar as native selects (`orgSelectOptions`: the tree in
   order, indented by depth), the cascade chip, ＋ Priority and ⋮, the
   vision band stacked (label above), then the walk INLINE
   (`mountWalk` with `inline: true`, `.app-cp-walk-inline`): one
   objective per screen, 40px PREV / NEXT rails, swipe, the page
   scrolling, no fixed layer, no ✕ Exit and no Esc (there is nothing
   to exit to — the matrix is desktop). A row tap opens the overlay
   (already stacked under 720px). The TV scale resets to 1em. The same
   state as the desktop, so prefs and shared view links mean the same
   thing on both.

10. **Action boards, the Gantt and the Improvement tab on a phone**
    (mobile review M4, 2026-10-07). The ActionBoard reads its OWN width
    (`ACTIONBOARD_NARROW_MAX` 480, `viewFor`): under it the list stands
    in for the kanban and the Gantt, the List | Kanban | Gantt switch
    goes and one quiet line says "Board and Gantt views open on a
    desktop" (a tile stays silent); the person's chosen view is kept
    for the desktop. The shared action row (`.ltk-action-row`) is two
    lines under 600px: circle and text, then who · due in a row. The
    Gantt's label column narrows to 150px. The Improvement tab shows
    tiles where List was picked (the seg hides List), stacks its
    search, and the filter popover fits the window. The initiative
    board itself is rule 8: M2's list and sheet.

11. **Cadence on a phone** (mobile review M5, 2026-10-07). Under 600px
    of window width the week default becomes the Day view (seven 90px
    columns are unreadable) until the person picks a view themselves
    (`viewTouched`); a one-day grid drops the week's 640px minimum
    (`.ltk-lh-grid-day`) so the column takes the pane. ‹ Today › step
    by the day. Week stays in the select.

## 4. Overlays, dialogs, wizards

- **Detail overlays** (Documents/Priorities pattern): scrim
  `rgba(20,20,20,.5)`, white 12px-radius sheet, header (chip · title ·
  meta · boxed ✕), left tab strip + body, right rail on `#faf8f4` with
  small-caps section heads, bottom-anchored stacked full-width buttons —
  one solid primary, `⋮ More` as a centred text link. Esc + scrim close;
  scroll/context restored on close.
- **Centred modals**: `.app-modal-overlay`/`.app-modal` (440px;
  `.app-modal-wide` = min(92vw, 1080px); `.app-modal-form` =
  min(92vw, 820px) for a long form), title 17px bold, muted note,
  footer Cancel text-link + primary. Reason picklists = chip rows
  (`.app-cp-reason`, selected dark). **A dialog taller than the
  window pins its footer** (`.app-modal-pinned`, 2026-10-12): the
  `.app-cp-modal-body` scrolls, the title and the Cancel / Save row
  stay in view — never make someone scroll to find Save. Every
  `modal()` dialog (priorities, lifecycle, gantt) and both initiative
  header forms are pinned; a Done-only dialog may still scroll whole.
- **A long form is grouped, never tabbed or folded** (the initiative
  header form, 2026-10-08, edit-details-proposal-2026-10.md): named
  groups as section cards on the settings ground, each with a
  `settingsSection` head and one note instead of per-field hints;
  short field kinds two to a row, prose and links full width; one
  honest fold at most (a rarely touched block with a true one-line
  summary, open whenever it holds entries); validation names the
  group and focuses the first failing control — which only works
  because nothing sits behind a tab. One module renders the form for
  create and edit.
- **Wizards** (meeting + template): accent title bar with ✕, numbered
  step strip (✓ on done, filled current), 620px centred column, step
  title 18px bold + one-line purpose, footer `‹ Back · Step n of N ·
  Next: <name> ›`. Board-design steps widen via `.ltk-mw-boardhost`.

## 5. Cards & tiles

**The canonical card recipe** (audited 2026-08-20 — every standalone
card uses exactly this): white background · **1px `#e4dfd6` full
border** · **10px radius** · a 4px status edge on the left where the
design gives the card a state (6px on TV walk rows) · hover =
border darkens to `#cfc8bc` when the card is clickable. No shadows.
Flat hairline ROWS (§3.4) are for registers/tables; anything presented
as a free-standing object is a card and gets the full recipe.

- Board tiles: title chip strip (per-tile colour from the TITLE palette
  — a separate palette from states, never mixed), optional stage chip
  (PDCA tint) and 2px accent ring for current-stage. Tile snapshots must
  read as static images — no hover-only state.
- Matrix/list cards: 4px status edge + 13.5–14px semibold statement +
  muted meta lines. Tallies are symbols (`✓ ! ✕`) with zeros muted.

### 5.1 The values grid (KPI values, 2026-09-08/09)

`.app-vg-*`: a white 10px/`#e4dfd6` container; warm-wash (`#faf9f7`)
first column and header rows; 36px cells, right-aligned tabular
numerals; inherited (carried-forward) values grey italic; today's
column `#fbf4ea`; future columns at 0.6 opacity; a focused cell
`#fff8e6` with a 2px accent inset; the state is a site-palette dot at
the left of the Actual cell once a value is in (no separate row). The
pager (‹ › + label) sits ABOVE the grid either side; the page is sized
to fit the width (`table-layout: fixed`) — no scrolling inside the
grid, ‹ › move through time without bound. Rows are only the KPI's
configured ones plus Actual; a non-numeric KPI shows one state row
(good/bad cycles on click, a picklist is a select). One component for
the driver popup and the KPI card dialog (`.app-vg-modal`, 1320px).

### 5.2 KPI charts and the Metrics card (2026-09-14/15)

- A KPI chart has NO big readout: readings carry value labels, the plan
  line is labelled "Plan n" at its right end (accent), the forecast
  "Forecast n" (accent, faint), limits "USL / LSL n" (issue colour).
  "Update values" lives in the title strip (`.ltk-titlebar-btn`) as the
  ONE way values are entered — no add-reading, no tap-to-edit; a dot
  click opens that reading's actions only.
- Good/bad and picklist KPIs draw a category trend: the y axis is the
  options (first at the top), each row a band tinted by its state at
  0.14 opacity, the line through the rows, dots in their state colour.
- The Metrics card (`.app-mc-chartgrid`) is a grid of full charts: 1
  column for one metric, 2 for two to four, 3 for five or more; rows
  share the card's height (`repeat(n, minmax(0,1fr))`); the ★ primary's
  cell has an accent border; a click pops the chart out
  (`.app-modal-wide`).

### 5.3 Objectives on a priority tile (Priorities, 2026-11-18)

The Objectives ROW is gone (it was `.app-cp-objective` lines under the
priorities, 2026-09-15/23). A priority's objectives sit INSIDE its tile,
under the three circles: `.app-cp-objcharts`, two `metricTile`s to a
row, as many rows as it takes, the tile growing with them (one to a row
at the narrow "scroll" density). Each is a caption — the objective's
sentence, else the metric's name, one line cut with "…" — over a
sparkline on its good / bad bands, or the state as a coloured chip
where there is no trend to draw (good / bad, picklist, no reading).
**No numbers on a chart tile, anywhere** (popup rows, the Improvement
register, the executive summary, the priority tile): reading, plan and
limits are the tooltip. The toolbar's `.app-tw-toggle` "Objectives",
left of ▶ Executive summary, shows or hides them — a switch that
changes what is on screen is never hidden in a menu.

### 5.4 The decision zone (Priorities, 2026-11-18)

What waits on an org sits at the foot of the matrix in rows on the
matrix's own rail, each OPEN unless folded and absent when empty:
"Proposed" (raised from below), "Cascaded to you" (sent from above),
and the "Unplaced" band (no column in the year shown). Waiting things
are dashed tiles under the sub-pillar they would land in; the answer is
given in the priority's own popup — one solid button (Accept), the rest
outline, Hold and Decline asking why. One header chip counts them and
scrolls there. A step that someone else needs to hear about OFFERS the
message panel ("Skip" as its way out); nothing is sent by itself.

### 5.5 Required fields

A field that must be filled carries a small red superscript asterisk
after its label (`requiredStar()` / `.app-req-star`; `.ltk-req-star` in
card dialogs) and the primary button is DISABLED until every such field
is filled — no "Required" tag, no message on press (Ben, 2026-11-18).

## 6. Settings surfaces

- Tabbed sections; every page section head comes from ONE helper,
  `settingsSection(title, note?)` (`app/src/settingsSection.ts`):
  `.app-pr-section > h3.app-pr-h3` with an id, plus the
  `.app-settings-note` intro line — a heading with a hairline ABOVE
  (2026-10-07; the small-caps `.app-section` divider is now only for
  card titles inside a section, such as an access card's "Add people").
- **Section cards** (2026-10-08, Ben: "hard to delineate the
  sections"). The settings body is the quiet warm ground (`#faf9f7`)
  and each section is a white card with a hairline and 8px radius
  (`.app-settings-sectioncard`) — the access cards' and nav cards'
  idiom — its head flush at the top; content before the first head
  gets a leading card without a heading. `groupSections` in
  `settingsStrip.ts` folds each head and its following siblings into a
  card after a render and on repaints, idempotently, so the tabs never
  change and a late append lands in the last card. A card that lived
  inside a section (`.app-access-card`) drops its box for a top
  divider, and an editable-list card (`.app-dept-card`) takes the
  tinted-row look — never a box in a box. A container holding its own
  heads (or, once grouped, its own cards — Site cadence's pane) is
  grouped inside and stays on the ground; a repeat pass makes no DOM
  mutation (one that did blurred every focused field). The strip's
  pills map one to one onto cards.
- **The section strip** (`settingsStrip.ts`, 2026-10-07): a second,
  smaller row of section pills between the unsaved-changes bar and the
  body, DERIVED from the tab's `h3.app-pr-h3` heads after each render
  (and on repaints, via a MutationObserver) — nothing listed by hand.
  Shown from two sections (`STRIP_MIN_SECTIONS`; three until
  2026-10-08, when Ben asked for the chips on the two-section
  Priorities tab). Sticky at the top
  of the window scroll (the settings card is `overflow: clip`, not
  `hidden` — hidden would make the card the scroll container and the
  strip would stick to it). Pills are the register's filter-pill look
  (12px, 36px, tinted current via scroll-spy); a click scrolls the
  window so the head lands under the strip's live height; the hash is
  never written. Desktop wraps; under 600px it scrolls sideways with
  the current pill kept in view. Users, Organisation and two-heading
  tabs show no strip. **Strip tools** (2026-10-08): a tab marks a
  control row `.app-settings-striptool` (Site cadence's site picker)
  and the strip lifts it into its right end (`margin-left: auto`,
  36px controls) before the cards are grouped — the row the eye reads
  for "which section" also says "which site"; a strip with a tool
  shows even under three sections.
- **Users has ONE search box** (2026-10-08). The roster filters as
  you type; "Search directory & add" (the row's one solid primary)
  sends the same text to the directory and opens a "Directory matches"
  card under the row (`.app-dir-card`); an empty roster result offers
  the directory search as a link. A hit's "＋ Add…" opens an inline
  placement row — site · department · area · crew · role, the roster
  row's own fields — and "Add to roster" writes the person once,
  placed; the hit then wears an "added" badge. Never a second search
  box, never add-then-find-then-place.
- **The Users register is a fixed grid** whose header and rows share ONE
  column template (`.app-user-head` / `.app-user-row`, ≥1280px): person
  · Site · Department · Area · Crew · Role · Access. Adding a control to
  the row WITHOUT widening the template shifts every column and wraps
  Access onto a second row (2026-09-17) — change both together. Editable lists = the org editor's row look: `#faf9f7`
  rounded rows, ⠿ drag handle, red `×` (`.app-org-x`), input + `＋`
  adder row (`.app-org-row`). Owner chips = `.app-owner`.

## 6b. Sheets, grids and the term / process surfaces (2026-10-09 → 12)

- **The full-screen sheet** (`.app-ing-sheet`: the ingestion task, the
  term manager): the viewer's overlay idiom at `calc(100vw - 32px)` ×
  `calc(100vh - 32px)`; the head carries the name with a SMALL status
  chip beside it (`.app-ing-titlerow`), the meta line beneath, the
  task-level buttons at the right before ✕ (`.app-ing-headactions`:
  Open folder, Edit, Close, Run — the one solid primary is the act);
  the body's action row holds the file work with Refresh and Save at
  the FAR right. Esc closes unless a popover or dialog is open; with
  drafts it asks.
- **The editable grid** (`.app-ing-grid`): one row per file, every
  column the destination type offers in the dictionary's order, ✱ on
  required heads; the Document column (select box, dirty dot, type
  chip, name, readiness glyph) frozen left, the header frozen top;
  vertical hairlines; a control's own 8px padding aligns its text
  under the head; choice / date / single-line text edit IN the cell
  (Tab across, Enter down, Esc reverts), terms / people / notes
  through a POPOVER carrying the form editor (`.app-ing-pop`); a
  draft tints the cell amber and dots the row; "Save changes (n
  files)" writes each touched file once, Discard reverts; the fill
  HANDLE (`.app-ing-fillhandle`, the accent square on hover) drags a
  value down the column into the draft; "Fit to width" packs every
  column into the pane (`.app-ing-grid-fit`, compact type, the frozen
  column relaxes) and reads "Normal width" while on; a filter box and
  sortable heads (▲ ▼, blanks last, numbers and dates as such).
- **The readiness glyph** (`.app-ing-readymark`): ✓ green / ⚠ amber
  at the end of the frozen cell, with the APP'S OWN tooltip
  (`.app-ing-tip` on hover, focus or click — a `title` shows only the
  ? cursor in the player). Never a right-frozen column.
- **Progress** (`.app-ing-progress`): a 6px accent bar under the status
  line with "Saving 3 of 12 · about 40 s left — file", the estimate
  from the pace so far after the second file.
- **The term manager** (`.app-tm-*`): a sheet split tree-left (380px:
  search, collapsible rows with the Organisation page's chevron and
  count, the selected row tinted, a colour dot after the name) and
  term-right (a card per working language: the default label and
  synonym chips with an Enter-to-add box; the description; Colour +
  Glyph saving at once; the id with Copy; Count usage; Save term;
  ＋ Add child; Delete… greyed until unused). A synced set locks its
  structure: the default label read-only, no add or delete, a note
  saying where the structure lives.
- **Term sets as tiles** (`.app-docs-settile`): the group's sets in the
  term store's order and names, a sub-line saying "Organisation set" /
  "Process area set" / "read by Approval Status" / "no column reads
  it yet", ✎ at the right; the whole tile opens the manager. Choice
  columns keep their value rows beneath. All inside ONE "Term store"
  section: group → synced sets → tiles → the syncs.
- **Settings → Process** (`.app-proc-*`): the type strip (`.app-site-
  tab` chips, ＋ New type…), then the Organisation page's cards within
  cards — an area is a `.app-dept-card`, a process a tinted sub-card
  inside it, a sub-process an `.app-area-row`; ⠿ drag reorders within
  a level; the adder (input + ＋, Enter adds) sits INSIDE each level at
  its indent; ✎ rename, "Local names…", × archive (never delete). A
  site admin sees their site's type with no strip, handles, adders or
  ×, and "Local name…" opens their site's box only.
- **The process picker** (`shared/ui/processPicker.ts`,
  `.ltk-procpick`): area › process › sub-process as cascading selects
  under the site's type, "— any … —" clears to the parent, a chosen
  archived node still shows; the same control in the app's forms
  (`app-input`) and the MeetingWizard (`ltk-mw-input`). Filters use
  the FLAT indented list (`flatProcessOptions`) in one select; a pick
  includes its subtree. The driver tree DIMS (`.app-vd-dim`) rather
  than hides outside a chosen process, so the links hold.
- **Hierarchies are picked through CASCADING selects, never a flat
  list** (Ben, 2026-10-12, "check all locations"): organisation = the
  OrgTree cascade (`priorities/orgCascade.ts`: company › site ›
  department › area, "Whole …" placeholders, a reachable-but-not-
  choosable node marked "›"), process = the process picker, a term
  set = the term cascade (`shared/ui/termCascade.ts`: a select per
  level of the walk, any level a leaf). Converted: the Improvement
  "Owned by my team" scope and its Process filter, the Cadence Process
  filter, both value-driver Process filters, "Go to an organisation",
  the Priorities phone head, the phone register's organisation, and
  the taxonomy field editor for any set with depth (the Organisation
  unit, the Process area — tags stay chips + a flat adder). Left as
  they are, by design: the register's Organisation FILTER pills (a
  multi-pick, OR'd; the folders pane is its tree), the Default filters'
  site checkboxes, single-level site selects.
- **Local names read through one rule** (`processLabel(node, site)`):
  the site's name where a site is in scope, the general name
  otherwise, "Casthouse (Casting)" where both are wanted.
- **The settings tab strip** compacts under 1440px and WRAPS under
  1180px (`.app-settings-tabs { flex-wrap: wrap }`) — never a sideways
  scroll; View as stays pinned at the right.

## 7. Known drift log (fix on sight)

- ~~Improvement tab/tiles hard-coded RAG hexes~~ — fixed 2026-08-20
  (now resolved through the site state palette like Priorities).
- `walk.ts` / `lifecycle.ts` fall back to `#9a948a` for grey edges —
  acceptable as the neutral fallback but prefer `palette.neutral`.
- Chip class reuse across modules (`app-cp-*` used by Improvement) is
  fine for identical patterns; fork the class the moment behaviour or
  look diverges. ~~`ltk-mw-chip` borrowed by app dialogs~~ — forked to
  `.app-im-link(-x)` 2026-09-03: the wizard stylesheet is only injected
  when a wizard mounts, so the borrow rendered bare in Edit details.
- ~~Card radii drifted 6/8/10px across priorities/walk/overlay~~ —
  normalised to the 10px recipe 2026-08-20.
- ~~Documents rows hovered to a cool grey (`#f7f7f9`, dividers
  `#efefef`; docs board-card rows `#f5f5f7`)~~ — aligned to the warm
  wash `#faf9f7` / `#f1efec` 2026-08-22. No cool greys remain; any new
  `#f5f5f7`-style value is drift.
