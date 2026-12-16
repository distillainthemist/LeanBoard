# Cascaded Priorities, Improvement & Problem Solving — plan of record

(2026-08-19. Source: "Cascaded Priorities, Improvement & Problem Solving
Brief.docx"; decisions Ben's, same date. **STATUS: decisions taken;
design pass for §4.1–4.3 signed off and folded in (see "Design pass —
outcome"); phasing revised to the build order; P0 next on Ben's go.**)

Two new pillars of the app: **cascaded priorities** (what we want to
achieve, at every org level, cascading down and across) and
**improvement / problem-solving initiatives** (how we deliver them),
tied together by a single-page priorities view, a value driver tree,
and reporting.

## What already exists and is reused (the shape of the build)

| Brief concept | LeanBoard today |
|---|---|
| Org hierarchy (company → site → department → team) | the DMS org dictionary (term-store synced; on people + boards). "Team" = area. |
| Initiative "leanboard format", templates | project boards (one living instance) + board templates, composer, card studio |
| Plan on a page / charter | the Canvas card (v0.45) — gains **bound fields** |
| Summary of underlying initiatives | Canvas rollup |
| Metrics tracking | KPI-trend renderer + `ben_ltkcardseries` |
| Flag / escalate | the actions escalation channel + EscalationViewer |
| Evidence files | the Dataverse file road (`uploadFileToRecord`) |
| Notify team (Teams/Outlook) | the notify road (docs-only today — opens to boards; DLP story updated) |
| Confidential initiatives | boards' `canViewBoard` / confidentiality settings |
| Roles/admins | ben_ltkpeoples role + site/department |

Genuinely new engines: **the priority cascade** (records, lineage,
per-org acceptance), the **value driver tree** with formulas and
simulation, a **Gantt** over actions, **stage/PDCA gates** on boards.

## Decisions of record (Ben, 2026-08-19)

1. **Org model = the org dictionary**, company root → site → department
   → area ("team"). Site is the minimum level for priorities.
   Individual objectives are OUT of v1.
2. **Cascade model = assignments + child priorities.** A priority is one
   record owned by its originating org. Cascading creates per-org
   ASSIGNMENTS (priority × org: proposed → accepted / rejected / on hold
   / completed, with reason). Customising creates a CHILD priority
   (own record, parent link). Lineage is preserved either way; the
   originator sees every assignment's status; peers cascade the same
   way.
3. **Initiative = header record + project board.** Header (title,
   linked priorities, method/template, roles, metrics, stage,
   confidentiality, flag, period) + a project board from the initiative
   template. Charter = a Canvas card **with bound fields** that display
   and edit header data live (title, roles, priorities, metrics…) — the
   charter is never a copy. Actions = the existing Actions card.
   "Single action" initiative = header + actions, no board.
4. **Metrics full + VDT with free-form formulas + simulation, this
   phase.** Initiative metrics: interval, definition, source link,
   units, tracking method (good/bad · value vs target/limits ·
   picklist), baseline; VDT metrics add plan/forecast/actual. VDT per
   site: nodes with a **formula per node** over children (a small pure,
   tested expression evaluator — no `eval`), roll-up on read, and
   simulation = apply initiative forecasts at leaves, recompute.
5. **Stages**: template-defined ordered stages, each mapped to Plan / Do /
   Check / Act (fixed four, app-wide colours); a stage gate can require
   approval by **one or more roles** (e.g. sponsor + improvement lead
   at completion; finance for valuation) — roles are template-
   extensible beyond sponsor/owner/lead/team/support. Template cards
   are tagged with a stage; the title bar shows the stage chip. Stage
   changes are logged (who/when/comment) = the initiative's audit trail.
6. **Actions**: start date + Gantt (default 4-week window);
   reschedule/cancel reasons + history; evidence files + owner
   endorsement of completions (initiative switch) + recently completed;
   bulk reassign + open-actions digest to team via Teams/Outlook.
7. **Permissions**: org OWNERS named per node — at **site and
   department** only (areas are managed by their department's owners)
   — create/edit their org's priorities, accept/reject/hold cascades,
   set the vision, and see confidential initiatives in their org;
   siteadmins across their site; superadmins everything; **pillars
   superadmin-only**. Everyone reads (except confidential).
8. **Embedded card + week**: live data; the meeting's week sets the
   time window of metric points, Gantt/due-soon and "what changed". No
   record snapshots; the tile image archives on close as always.
9. **Priority status**: derived, shown as **counts of red / amber /
   green initiatives**; roll-up rule is a VIEW toggle — **strict** (any
   red → red) or **ratio** (red > X% → red, X an admin setting). No
   manual override. Primary-initiative metrics headline the priority.
10. **Period**: every priority carries a period (FY / calendar / custom
    label per company); views default to the current period; year-end
    review per priority: carry forward (same record, lineage intact) /
    complete-archive with reason / retire.
11. **Confidential** initiatives: visible to role-holders + org owners +
    admins only; hidden elsewhere and counted as "n confidential" where
    a total would otherwise lie.
12. **Health checks**: periodic evaluations against a **company-level
    question set** (admin-defined), captured at any point from the
    initiative board; per-initiative trend/history; org-level trend
    across initiatives in reporting.
13. **Sequencing: cascade first, then initiatives, then VDT/reporting**
    (statuses read "No data" until initiatives exist — accepted).

## Data model (provisional — solution-carrying; all `ben_ltk*`)

- `pillar` (company-level; two levels via parent; label, colour, active,
  order) — superadmin.
- `orgowner` (org term id ↔ person; site/department only) + `orgvision`
  (org term id → vision text) — or both on one `orgprofile` row.
- `priority` (statement, pillar, originating org, owner person, period,
  status: active / completed / archived / retired + reason, parent
  priority, primary initiative, order, created/updated).
- `priorityassignment` (priority × org, status proposed / accepted /
  rejected / on hold / completed, reason, decided by/when).
- `initiative` (title, template, org, stage, status, confidential,
  flag level none/flag/escalated + note, endorsement switch, period,
  board id nullable, created/updated) + `initiativepriority` (junction,
  primary flag) + `initiativerole` (initiative × person × role key ×
  optional time commitment) + `initiativemetric` (per-metric definition
  or VDT node link; series in `ben_ltkcardseries` keyed by metric id) +
  `initiativestagelog` + `initiativehealth` (dated evaluation, answers
  JSON, score) + `initiativecomment` (dated highs/lows/next steps).
- `initiativetemplate` (name, method, stages JSON incl. PDCA map +
  approver roles, roles JSON, custom fields JSON, board template ref,
  mandatory/optional card map) — superadmin.
- `vdtnode` (site, parent, name, definition, source link, units,
  tracking, formula, is leaf) + `vdtvalue` (node × period: baseline /
  plan / forecast / actual).
- `healthquestion` (company-level checklist) — superadmin.
- Actions table extensions: start date, evidence files, verification
  state, reschedule/cancel history (child rows or JSON), initiative
  link.
- Admin settings: RAG ratio threshold X; period definition.

## Design pass — outcome (2026-08-19)

The design pass is signed off. Its outputs live beside this plan:
`leanboard-cascade-build-brief.md` (the hand-off + build order),
`leanboard-cascade-priorities-design.md` (§4.1 spec),
`leanboard-cascade-initiative-board-design.md` (§4.2–4.3 spec),
`leanboard-design-review.dc.html` (visual reference — sections 9a, 10a).
**Presentation: the specs win. Model: this plan wins; conflicts were
asked, not assumed** (three below).

Presentation decisions taken by the review, adopted here: the wall
template is the Simple view (vision band → L1 pillar chips ("medium-term
strategy") → L2 pillars as matrix columns → **Priorities** row →
**Objectives** row = the primary initiative's headline metric); status
tallies are **symbols + total** (`✓ n ! n ✕ n · n initiatives`), never
letters or colour alone; no owner chip on matrix cards; no per-column
add cells (toolbar `＋ Priority`); ONE cascade surface (toolbar
`⇩ n cascades to accept` chip → review list; a final walk-mode step);
priority detail = the Documents overlay + rail; density rule for 5–6
columns with the pillar filter as the primary width answer; TV is
displayed (matrix) AND walked (one objective per step); Improvement tab
= one table, three groups (Mine → Owned by my team with scope select →
All I can see); initiative board = two-tier header (tier 2 collapsible,
persisted), chevron stage stepper doubling as the gate control, gate
line with `Request gate` / `Approve` / `Decline`, flag/escalate as header
chips, board grid with stage-tagged cards + Current/All stages filter,
bound Canvas fields as sunken dashed tiles with ⛓, kanban gains a
**Verify** column; PDCA colours are fixed app tokens (Plan amber, Do
blue, Check green, Act purple).

### Model points raised by the specs — answered (Ben, 2026-08-19)

- **Accept keeps decision 2**: accepting a cascade AS-IS records the
  assignment only and the receiving org's matrix renders the parent's
  record in its column tagged "adopted"; a CHILD row exists only when
  customised. Presentation consequence: the review list offers
  **Accept** (adopt) and **Accept & customise** (child) — the one
  adjustment to the spec's "accept creates the child".
- **Initiative R/A/G = worst of metric AND actions**: red if the primary
  metric is red OR the initiative is escalated; amber if the metric is
  amber OR any action is overdue OR it needs support; green otherwise;
  no metric and no actions → grey (excluded from tallies, counted in the
  total). One pure, tested function feeds the row edge, the priority
  tallies (strict / ratio) and reporting.
- **Templates builder is designed before the initiative board is
  built**: no seed-JSON interim; build items 5–6 wait for the next
  design pass (templates builder + Gantt + VDT + reporting). Items 1–4
  (priorities) do not depend on initiatives and proceed.

### Model additions from the specs (adopted)

pillar `level` (1/2) + colour + order; priority `order`; per-user prefs
(view mode per org, tier-2 collapsed, TV mode, last pillar filter);
`initiativegate` (initiative × stage transition × approver role ×
person × decision × comment × when) instead of folding approvals into
the stage log; **stage target dates** on the initiative (the "Next
gate — Do → Check, 28 Aug" column); template `mandatoryMetrics` (target
+ good direction) and per-slot `stage` + `mandatory` flags in the board
template manifest; commentary rows carry High / Low / Next; the single-
action initiative writes one action linked to the header; actions gain
status `verify` (awaiting verification), start date, evidence files,
reschedule/cancel history with a reason picklist.

## Phasing (revised to the build order — 2026-08-19)

- **P0 Foundations — BUILT 2026-08-19 (dev; next release SOLUTION-CARRYING)** — schema (priorities side + actions + settings columns; INITIATIVE tables deferred to P5 so their shape follows the templates-builder design; the notify road stays docs-only until P6 first uses it);
  pillars L1/L2 + period/RAG + VISIONS in a NEW Settings → Priorities
  tab; OWNERS are the org editor's owners (Organisation tab) and nowhere
  else — Ben, 2026-08-19: no separate owner lists under priorities; the
  permission map reads them (company/site/department; areas fall to
  their department); user prefs (P3, when the view mode exists); action model
  changes (`verify` tolerated by the kanban in Done with a marker,
  excluded from overdue; history + verification + initiative id mapped;
  `ben_start` already existed) — UI in P6. Pure model
  `app/src/priorities/model.ts` (org refs, pillars, matrix membership
  own+adopted, lineage, tallies/roll-up, initiative RAG, periods,
  permissions — 13 tests); store `store/priorities.ts` (GUID↔id bridge,
  `loadCascade` in one call).
- **P1 Priorities — Simple view spine — BUILT 2026-08-19 (dev, app-only)** —
  `app/src/priorities/prioritiesScreen.ts` + `dialogs.ts`, riding the hub as
  an extra tab "Priorities" beside Documents (dynamic import; `#/priorities`
  fronts it). Built as designed, with these P1 stand-ins: statuses come
  from a stub resolver (every card grey, "· 0 initiatives"; Objectives
  cells read "No metric set") until initiatives land in P5; the Dynamic
  toggle is shown disabled (P3); the cascade chip shows the count only
  (review list is P2); TV mode is absent from ⋮ (P4); the card kebab
  offers Edit / Move up / Move down with Cascade to… and Complete greyed
  (P2). PULLED FORWARD from P2: the add/edit priority dialog (§9 —
  statement, sub-pillar grouped under pillars, owner picker from the
  roster, period, primary initiative placeholder, cascade-to child+peer
  orgs with owner names → proposed assignments + `cascaded` event, confirm
  line, notes) and reorder — so the matrix can be filled and checked in
  the player. ORG NAV streamlined after Ben's review (2026-08-19): plain
  crumbs (click an ancestor to go up) + ONE ▾ popover on the current node
  — Switch (siblings, ✓ current) · Descend (children) · Browse all… (tree
  picker) — each row carrying its ⇩ pending-cascade count; the Descend
  chip row and the standalone Org-picker button are gone. Row labels are
  plain small-caps in the 126px gutter (Vision · Strategic pillars ·
  Priorities · Objectives), pillars/sub-pillars fill with their set
  colour, the vision band is dark on the matrix grid. Org tree = site-settings rows (`{department, areas}`) under
  the site→company map; default org = viewer's site; view prefs (org,
  pillar filter, rule, Other, group-by) in localStorage. Design as
  specified — org bar (breadcrumb dropdowns
  + Descend chips + Org-picker dialog on the DMS tree), vision band,
  toolbar (pillar two-level filter, period, status, Simple/Dynamic
  toggle, cascade chip, ＋ Priority, ⋮ view options incl. strict/ratio,
  Other, completed, TV mode), the matrix (`126px repeat(n,1fr)`), the
  priority card (status edge, statement, tallies + total, lineage
  glyph line, worded flags), Objectives row (metric line + sparkline),
  Other strip, density rule (≤4 / 5–6 compact + collapsed Objectives
  strip / 7+ scroll + group-by-strategy), phone stacking, empty/vision
  copy. Statuses read from a stub resolver until initiatives exist.
- **P2 Detail overlay + rail + cascade lifecycle — BUILT 2026-08-19 (dev,
  app-only)** — `app/src/priorities/lifecycle.ts`: detail overlay (any
  viewer; header pillar chip · statement · org · period · owner · ✕;
  tabs Initiatives / Charter / Actions state their P5 dependency plainly,
  History is live from ben_ltkpriorityevent + notes; rail Status (tallies
  + rule words) · Lineage (↑ parent link; children ✓/⏳/⏸/✕ with reasons
  and customised wording, links) · Actions stub · foot `Add initiative`
  (disabled until P5, the one solid primary) · `Cascade to…` · `⋮ More`
  Edit / Complete… / Archive…; scroll preserved across repaints; parent-
  completed prompt with Complete… / Keep-with-note); the cascade review
  list behind the ⇩ chip (Awaiting / Parked sections; Accept = adopt
  as-is, Accept & customise = child priority via the dialog with own
  cascade-on, Hold / Reject with reason dialogs; a quiet ⏸ chip when only
  parked items remain); close dialog "Why is this closing?" with the four
  reasons — Carried to next period creates the copy (`carryForwardCopy`,
  no lineage, events on both; SUPERSEDED 2026-10-02 by spans, design
  §16); bulk carry-forward from ⋮ view options (gone with it);
  sender's-view flags on the card (✕ declined / ⏸ parked with reason,
  ▲ Parent completed). Objectives row now shows at every density (Ben).
  Design as specified — overlay
  (Initiatives / Charter / Actions / History tabs; Status / Lineage /
  Actions rail; one solid primary; restore org+filters+scroll on
  close); the cascade review list (Accept / Accept & customise / Hold /
  Reject with reasons; sender's-view flags for declined/parked); add /
  edit priority dialog (statement, pillar, owner, period, primary
  initiative, cascade-to with confirm line, notes); complete/archive
  with reason picklist; parent completed/revised prompts on children;
  reorder; period carry-forward flow.
- **P3 Dynamic view — BUILT 2026-08-19 (dev, app-only)** — Simple |
  Dynamic toggle live. Ben's call the same day: Dynamic keeps THE SAME
  MATRIX (pillars over sub-pillar columns) — only the card gets richer
  and the Objectives row folds into it (no title strip; the column head
  names the pillar). Card = 14.5px statement · headline metric block (22px value + target
  line + 96×40 sparkline — placeholders reading "No metric set" until
  P5) · owner initials chip + name · ✓ ! ✕ tallies + "n initiatives" ·
  lineage line · flags; same overlay/kebab as the matrix. PREFS
  (`priorities/prefs.ts`, parser in model.ts): view mode per user PER
  ORG + last org + rule/Other/group-by, stored under the `priorities`
  key of ben_ltkuserprefs.ben_preferences via the new `mergeUserPrefs`
  (read-merge-write; the hub's onPrefs now merges too instead of
  overwriting) — no schema change; localStorage prefs retired. Design as
  specified — card per priority (pillar title strip, 14.5px
  statement, 22px metric + 96×40 sparkline with target line, owner chip,
  tallies + count); per-user-per-org persistence.
- **CASCADE CUSTOMISATION FLOOR (Ben, 2026-08-19)**: per-site setting
  (Settings → Organisation → the site card's "Cascade customisation", moved there from Settings → Priorities on 2026-10-08; superadmin any site,
  siteadmin their own) = the deepest org level that may "Accept &
  customise" a cascade — Site only / Down to department / Down to team
  (area, the default). Below the floor the review list offers Accept /
  Hold / Reject only with a quiet note, AND ＋ Priority is withheld (the
  header reads "Adopts priorities from above") — below the floor an org
  only carries what cascades down; existing own rows keep their kebab.
  Adopt as-is keeps decision 2. Stored in the SITE row's
  ben_prioritysettings as {customiseLevel}; model `canCustomiseAt`.
  Also since P4: re-send a declined/parked cascade (Lineage rail
  Re-send; re-tickable rows in every Cascade to list; "re-sent" event).
- **LAYOUT CONSOLIDATION (Ben, 2026-08-19, after P4)**: the presentation
  layout IS the Priorities view — one header "FY26 Cascaded Priorities |
  Company › Site ▾" (lead in the accent; ancestors click up, ▾ = Switch ·
  Descend · Browse all…) · ⇩ cascade chip · **▶ Walk through** · **＋
  Priority** · ⋮ (Period · Status · View = "Priority/Objective view"
  (was Simple) / "Priority only view" (was Dynamic) · Roll-up rule · Show
  Other · Group by pillar · Carry forward). No separate org bar, toolbar
  or presentation toggle; card kebabs and vision edit stay. The ×1.4
  type, full-width title and plain labels apply always.
- **P4 TV walk mode + embedded ritual card — BUILT 2026-08-19 (dev,
  app-only)** — `priorities/walk.ts` (mountWalk into any host: one
  objective per step, header strip in the sub-pillar colour with L1 · org
  · period, progress dots + n/N, rows = 6px status edge · 19px statement
  · owner chip · worded flags · three large tallies · metric cell; footer
  ‹ named prev · ⊞ All objectives · named next ›; ←/→, Esc, swipe;
  final "Cascades to accept · n" step renders the same review list —
  `renderReviewList` extracted from the modal). Screen: ⋮ → Present: Presentation
  mode (Ben's name for the spec's TV mode; org name + ▶ Walk + Exit
  presentation, vision band full-width, toolbar hidden, ×1.4 type, kebabs/
  add-cells hidden, Esc exits) · Walk objectives. CARD `PrioritiesCard`
  (registry spec, group Reference, config prSite/prDepartment/prArea
  blank = the board's own org via getBoard, prPillar name filter, prView;
  LINK_SOURCE_EXCLUDED) — mounter is a dynamic import of
  `priorities/prioritiesCard.ts` (+0.5 kB on cardRegistry); tile vs
  focused decided by host size (≥700×400 = focused → PRESENTATION
  matrix of the focus pillars all at once, ⊞ All pillars / ◎ Focus
  pillars toggle — no walk in the card, Ben 2026-08-19; tile = compact
  non-interactive matrix); period from instanceWhen; tile
  snapshot `prioritiesSnapshotSvg` (vision band + objective headings +
  status edges, no metric text). Card mounts never persist prefs. ROTATION
  FOCUS (Ben, 2026-08-19: an explicit topic→pillars map, since rotation
  names are usually simpler than pillar names): card setting `prTopicMap`
  = a `topicPillars` builder in Card settings listing the board's rotation
  topics (from the wizard blob via `rotationTopics()` in
  shared/schema/recurrence.ts) + a "No topic / ad hoc" row + stale rows,
  each a chip list of pillars/sub-pillars (ids); the studio feeds the pane
  `setRotationContext` (topics + pillars, lazy). At meeting time the
  occurrence's topic (`topicForDate`, same rule the engine stamps) rides
  `CardMount.instanceTopic` from both mount paths → `focusForTopic` →
  the screen's focus SET (`objectiveColumns` accepts an id set: pillar ids
  keep their sub-pillars, sub-pillar ids keep themselves) → matrix, walk
  and snapshot narrow to it; no focus → `prPillar` name → all. Title in
  presentation shows " · Topic". Design as specified — walk one objective per
  step (progress dots, named prev/next, ⊞ All objectives, keyboard /
  remote / swipe), final "Cascades to accept" step, filters carry in;
  the card: settings (org, pillar, view mode), tile = displayed matrix
  (vision band + headings + status edges), focused editor opens in walk
  mode at step 1 with the meeting's week as the window.
- **— next design pass —** templates builder, actions Gantt, VDT
  editor + simulation, reporting shapes (brief §4.4–4.5, §6 Q7/11/12).
  Entry points (`Gantt ›`, settings tabs) stay stubs until then.
  BRIEF DRAFTED 2026-08-19: `leanboard-cascade-design-brief-2.md` (what
  is built, the new primitives to reuse, §4.1–4.5 scope, 12 questions,
  deliverables) — hand it over with brief 1, the two specs and the
  review HTML.
- **P5 Improvement tab** — three-group table with scope select, row
  anatomy, List/Tiles, filters, three-step create modal incl. Single
  action (needs templates → after the templates builder).
- **P6 Initiative board** — two-tier header, stepper + gate line +
  request/approve/decline (+ Teams/email to approvers), flag/escalate
  (+ sponsor prompt), commentary, health check, stage-tagged grid with
  Current/All filter, future-stage placeholders, optional-card add,
  undeletable mandatory cards, Canvas bound fields, metric blocks,
  kanban Verify column + evidence + reschedule prompt + endorsement,
  bulk reassign, open-actions digest.
- **— design pass 2 RECEIVED 2026-08-19** —
  `leanboard-cascade-templates-gantt-vdt-reporting-design.md` (§1
  templates builder, §2 Gantt one-control-two-scopes, §3 VDT tree +
  simulation, §4 reporting shapes, §5 health questions + carry-forward;
  visual reference sections 11a/12a of the review HTML). Indicative for
  styling/layout, not 1:1 (Ben); notably the board editor is the SAME
  composer as meeting boards, not the spec's re-drawn tile editor. No §5
  decision changed. Model notes adopted: initiatives will snapshot their
  resolved stages/gates/mandatory sets at creation (P5); metric `Link to
  a value driver` arrives with the VDT (P9).
- **P7 Templates builder — BUILT 2026-08-19 (dev; next release
  SOLUTION-CARRYING: ben_ltkinitiativetemplate)** — model
  `improvement/templateModel.ts` (stages+gates incl. the always-shown
  Complete gate, PDCA tokens, method presets, roles/fields/metrics
  parsing, stepperChips, validation, propagation words, slot
  stage/mandatory flags; 6 tests); store `store/templates.ts` (+
  `ensureTemplateBoard`: a project-kind isTemplate board seeded with
  Charter (Canvas, mandatory) + Action plan); reusable wizard shell
  `improvement/wizardShell.ts` (the meeting wizard's chrome as a
  function); wizard `improvement/templateWizard.ts` at
  `#/template/<id|new>` — 7 steps per §1 (Basics with method-preset
  offer; Stages & gates with live chevron preview, boundary gate rows,
  delete-blocked-with-reason, amber propagation note on steps 2/5/6/7;
  Roles standard-locked/label-editable, remove blocked while a gate
  names it; Fields; Metrics with target-required validation; Initiative
  board = the COMPOSER as a full-screen overlay + a stage/mandatory
  table, charter always mandatory; Review = linked summary grid, Save
  blocks and lists with fix › links); Settings → Improvement landing
  (cards, retired last, ⋮ Duplicate/Retire/Delete). DEFERRED to P6: the
  ⛓ bound-field toggle in the Canvas builder + stage/mandatory on the
  card studio Common tab (§1.5–1.6 runtime halves); "n initiatives use
  this" reads 0 until P5. REVISED same day (Ben): METHODS are an
  app-level configurable list and STANDARD ROLES (e.g. Finance lead —
  addable to any template as role/gate approver, several people per
  role) live beside them — both in `ben_improvementsettings` on the
  APP_ROW, edited at the top of Settings → Improvement; the wizard's
  Method select reads the list, its Roles step offers ＋ chips for
  standard roles, added roles default to several people; standard roles carry
  WHO FILLS THEM PER SITE (Ben, 2026-08-19: a people list per role per
  site in the same JSON, edited under each role in Settings →
  Improvement via the owner picker) — the template carries only the role
  key; at runtime ANY of the initiative's site's fillers may complete an
  approval step assigned to the role (`roleFillersAt`, the rule P6's
  gates implement). The board step is
  INLINE (mountDesigner in .ltk-mw-boardhost, the meeting wizard's exact
  pattern) — no overlay. FURTHER (Ben, 2026-08-20): step order is Basics ·
  ROLES · Stages & gates · Fields · Metrics · Board · Review (roles
  before the gates that name them); STANDARD FIELDS join the improvement
  settings (header fields every initiative carries, template regardless
  — shown read-only atop the wizard's Fields step); standard roles are
  org-styled cards with per-site app-owner people chips.
- **P5 Improvement tab + create flow — BUILT 2026-08-20 (dev; next
  release SOLUTION-CARRYING: ben_ltkinitiative + ben_ltkinitiativeevent)**
  — schema: ONE initiative row + ONE event table (the priorities
  pattern; the plan's provisional junction tables folded into JSON
  columns: snapshot / roles {roleKey:[people]} / priority links /
  field values / metrics / pending gate / stage target dates; gate
  HISTORY = events, gate STATE = a JSON column). Model
  `improvement/initiativeModel.ts` (snapshotOf per design 1.7's rule,
  stageTargetsFrom cumulative target weeks — LOCAL date math,
  nextGateFor, the three groups incl. confidentiality with honest
  hidden-count, myRoles/canSee, validation; 5 tests). Store
  `store/initiatives.ts` (createInitiative snapshots the template,
  computes stage targets, clones the template board's MANDATORY slots
  into a fresh `init-<id>` project board with stage tags kept; the
  single-action variant writes one linked action instead). UI: hub tab
  "Improvement" (after Priorities in HUB_TABS — the per-site tab
  setting picks it up; `#/improvement`): toolbar (site · PDCA · period ·
  status · method · ⚑ Flagged · Tiles DISABLED until P6 · ＋
  Initiative), three-group table per design 1.1–1.2 (team group with
  scope select, `Gantt ›` stub, first-5 + Show all; rows = grey status
  edge until metric values exist · title + ▲/⚐/◈ chips · meta (role or
  owner·org) · PDCA stage chip · metric "no value yet" · next gate
  with overdue red + "awaiting you" · health "Not checked" · ⋮ Open /
  Flag / Escalate (confirm; Teams notify arrives P6) / Archive, Health
  check + Move stage stubbed); create flow per 1.3 (template picker
  with single-action last, header form with org selects, priority
  links with ★ primary, roles PRE-FILLED from the site's standard-role
  fillers, standard + template fields, metric targets, confidential;
  lands on the new board).
- **P6a Initiative board header — BUILT 2026-08-20 (dev, app-only)** —
  board.ts gains a STANDALONE mode (kind=project: synthetic live
  instance, live rows, scheduler pane + toggle hidden, cards edit via
  the "live" editor without the standard-content suffix); `init-` boards
  mount `improvement/boardHeader.ts` above the grid (lazy; board chunk
  +1 kB). Tier 1: Improvement crumb · org · title · flag/confidential
  chips · overlapped role avatars +n · Health button (score · date once
  checked; stored in fieldValues.__health so the tab's Health column
  reads it without an event query) · ▴/▾ (persisted) · ⋮ (flag,
  escalate, endorsement toggle, archive). Tier 2: stage stepper (done ✓
  tinted → gate history popup; current filled+outlined; next tappable →
  move dialog, gated → request; future ⚑ dashed when gated), gate line
  ("Next gate — Do → Check, date" red when overdue; per-role ✓/◐/✕
  chips; Request gate / Approve / Decline — approvers = header people +
  the site's standard-role fillers via actorsForRole; all-approved moves
  the stage, a decline holds with the reason), commentary (latest
  High/Low/Next + Add + History; events kind=comment). Escalate prompts
  "say what you need", then notifies the sponsors via the docs notify
  road (dynamic import; Teams chat + card, email fallback). Current
  stage / All stages filter narrows the grid by slot.template.stage.
  HEALTH QUESTIONS joined the improvement settings (label · yes-no or
  1–5 · weight; score normalised to /10). Events reader
  `listInitiativeEvents`.
- **P6b — BUILT 2026-08-20 (dev, app-only)** — THE CASCADE GOES LIVE:
  the priorities screen's ragsFor now rolls up real initiatives (direct
  links + through child priorities via descendantPriorities;
  `initiativeRag` on flags + linked-action position — metric state joins
  with reporting/P9; `actionsForInitiatives` one-query;
  `ragInputsFor`/`initiativesByPriority` pure + tested). The overlay's
  Initiatives tab lists the real rows (status edge, ↓ inherited-from
  prefix, stage chip, org · owner · n open · overdue, click → board;
  confidential collapse "+ n confidential"), Actions tab + rail count
  open/overdue, and **Add initiative** is LIVE — a sessionStorage handoff
  opens the Improvement create flow pre-linked and LOCKED to the source
  priority. createInitiative seeds one KpiTrendCard per mandatory metric
  (titled "OEE (%) → 75"; values in-card). Header ⋮ gains **＋ Add card
  from template** (the template's optional set not yet on the board,
  stage-named). Improvement rows wear their live RAG edge; the metric
  column reads "name → target".
- **P6c — BUILT 2026-08-20 (dev, app-only)** — KANBAN: the ActionBoard
  gains a config-gated **Verify column** (To do · Doing · Verify · Done;
  verify = work done awaiting the owner, assignees marked done; Verify →
  Done stamps `verified` {who, when} via the new setActor) and
  **reschedule reasons** (an existing action's due move prompts the
  design's four-reason picklist — cancel restores the date — and records
  an ActionHistoryEntry); both are registry fields any card can toggle
  and are FORCED ON (with kanban view) for the action plan cloned into
  every new initiative board. METRIC VALUES: seeded KPI slots carry
  `settings.metric.key`; `rowsForInitiativeBoards` (one startswith query)
  + `buildMetricState` (metricValues.ts) read each card's last charted
  point vs in-card target/limits (definition target as fallback,
  goodDirection from the metric def) → `metricRag`/`worstMetricRag`
  (pure, tested) → the initiative's RAG now includes its METRIC STATE in
  the Improvement rows, the priorities tallies and the overlay; the
  tab's metric column reads "OEE 61% / 75%" with the value coloured only
  when off-target.
- **P6d — BUILT 2026-08-20 (dev, app-only)** — BOUND CHARTER FIELDS
  (design 2.5): CanvasField gains `bound` ("" = free; title ·
  description · owner · stage · period · field:<key>); the canvas
  layout inspector grows the ⛓ select — header targets + the HEADER
  FIELDS as grouped options ("Standard fields" / "Template fields ·
  <name>") when the studio sits on a `tpl-`/`init-` board (Ben,
  2026-08-22: selectable, not typed — `headerFieldsForBoard` in
  improvement/binding.ts feeds `setBindingContext`; a typed key remains
  only the no-context fallback, and a key the template no longer defines
  stays visible as "(not in template)"); at
  runtime a bound field renders as the sunken dashed ⛓ tile — on an
  `init-` board a CanvasBinding provider (improvement/binding.ts,
  passed through CardMount.binding by board.ts tiles AND the focused
  editor) reads the header and edits write it back (owner via the
  people picker, stage read-only — the stepper edits it); off an
  initiative the ⛓ renders grey and the field stays free. STAGE CHIPS
  on tile title bars in PDCA colour + a 2px ring on current-stage
  cards (BoardTile badge/ring); FUTURE-STAGE cards render "Opens at
  the <stage> stage · Open anyway" instead of an empty card; the
  header passes the stage list through onStageFilter. TILES VIEW on
  the Improvement tab (List | Tiles segmented): summary tiles — RAG
  top edge, title, stage chip, flag glyph, metric value/target, owner
  · org. DEFERRED to backlog: evidence attach on actions (the
  ben_ltkactionfile road exists; needs upload/list/download UI in the
  action dialog).
- **Improvement tab polish — BUILT 2026-08-21/22 (dev, app-only)** —
  brought to the Documents-register standard (docs/ui-standard.md):
  one 44px control rail (＋ Initiative · search · Filters · List|Tiles),
  My initiatives → Owned by my team → Other initiatives, escalation as
  the notify-panel dialog, Edit details dialog (improvement/editDetails.ts),
  cards with the canonical 10px-radius full border, and the FILTERS
  POPOVER (the Documents one: `.app-docs-filterpop` groups of pills —
  Site · Stage · Period · Status · Method · Flags — Clear all / Done,
  pill clicks repaint the list beneath) replacing the tinted row of
  selects. Row review (external findings, 2026-08-22): meta line =
  priority STATEMENT · my roles / owner · org (method dropped — a filter
  dimension); "matching" only while search/filters narrow (the Documents
  rule); next-gate cell = "Define → Measure" / "28 Aug" (red when
  overdue) / "awaiting you" ONLY on a pending request the viewer (assigned
  OR site standard-role filler) has not decided, else "awaiting <roles>".
  Register columns remade (Ben, 2026-08-26): Initiative (meta = priority
  statement · owner) · Org (dept/site, chain on hover) · Your role(s) ·
  Stage (current chip; "gate · awaiting you/<roles>" when a request is
  open, else the stage target date red-when-past — replaces Next gate) ·
  Primary metric · Actions (n open · n overdue) · Health · ⋮.
  Header remade on the Priorities pattern (Ben, 2026-08-23):
  "Improvement Initiatives | Company › Site ▾" — accent lead, clickable
  crumbs, ▾ popover (Switch · Descend · Browse all…); the crumb IS the
  org scope (at-or-below, all four levels), so the Site filter group,
  the period subtitle and the count line are gone — one title + controls
  row. buildTree/OrgSiteRow moved to priorities/dialogs.ts for reuse.
  REJECTED: grey edge on escalation (the RAG rule folds escalation in so
  edge = tally colour), "All initiatives I can see" wording and a dark
  segmented (both reverse Ben's calls / ui-standard).
- **Priority overlay remake — BUILT 2026-08-24 (dev, app-only)** — per
  Ben's markup: pillar chip is a CHIP (pill, tinted with the pillar
  colour) sitting ABOVE the statement; the rail's foot actions promoted
  to the header (Add initiative primary · Cascade to… · ⋮
  Edit/Complete/Archive, Reopen when closed); lineage became the
  **Cascade** tab (before History, Re-send kept); the rail's Status
  tallies/roll-up sentence and Actions section DELETED (Ben's call —
  the Initiatives tab now groups rows by RAG: Issue · At risk · On
  track · No signal, dot + count heads, empty groups omitted); the rail
  itself removed — single-column desk, overlay narrowed 1100→860px.
- **P8 Actions Gantt — BUILT 2026-08-25 (dev, app-only)** — ONE control
  (`improvement/gantt.ts`, §2): List | Gantt switch (Ben's addition —
  every surface flips to a plain action list), scope seg, window presets
  2w/4w/8w/13w (per-preset day widths), assignee/status filters (org
  scope), ⋮ show-completed + CSV export. Bars per §2.2 (accent / red
  overdue / hatched-amber verify / grey done, diamond = no start date),
  PDCA stage bands from stageTargets with target-date labels, weekend
  tint, 55%-red today line, footer legend. Editing per §2.3: drag moves
  both dates, edge-resize, ANY due move opens the reschedule dialog
  (ActionBoard's four reasons + note → ActionHistoryEntry), Cancel/Esc
  snaps back, left-edge start drag silent; touch taps select →
  ±1d/±1w steppers + Set dates…. Org scope per §2.4: group row per
  initiative (RAG edge, stage chip, count), collapsed summary bar,
  3-row cap with "n more ›" + Open board. Entry points: the priority
  overlay's ACTIONS TAB (ctx.ganttFor — raw initiatives+actions,
  confidential excluded; overlay widened 860→1080px for it), the
  Improvement tab's header segmented **List | Tiles | Gantt** (inline,
  whole crumb scope + filters; replaced the buried owner-only team-group
  Gantt › link and its scrim overlay, Ben 2026-08-25; the control's
  internal List switch hides when the host provides one), and the
  **GanttCard** ritual card (registry + lazy mounter; gxSite/gxDept/
  gxWeeks config, centres on the meeting's week, readOnly follows the
  card). Actions matched by initiativeId (instanceKey fallback). NOT
  built: TV mode ⋮ toggle (present-mode sizing) — the card at tile size
  is already the at-distance view; revisit if a wall needs it.
- **P6e — initiative board remake — BUILT 2026-08-28 (dev, app-only;
  Ben's markup review)** — ONE title (board toolbar): stage pill +
  flag/confidential chips beside the name, `Current | All` accent seg
  (default ALL — flipped), ⋮ (Edit details / flag / escalate /
  endorsement / add-card / archive), Show details; the two-tier header
  band DELETED (crumb covered by ‹ Back). DETAILS PANE in the schedule
  pane's column, always collapsed on open, Show details reveals and
  scrolls to the ACTIVE stage: key details (org · period · method ·
  role chips · health) → STAGE RAIL replacing the chevron stepper
  (per-stage PDCA edge, target date red-when-past, gate block with
  per-role approval detail — decisions with who/date/comment, pool
  names, Request/Approve/Decline in place, done-stage history from
  events) → COMMENTARY now High/Low/Next/**Support needed** with
  ‹ older / newer › stepping (latest first) and a raise-⚐ tick when
  support text is entered (pre-armed, author's call). GATE SNAPSHOTS:
  final gate approval stamps a CLOSED instance (gate marker in its
  manifest JSON; live rows + tile svgs copied — store/instances
  createGateSnapshot/gateMarkerOf, no schema change); the Live chip
  becomes the picker (● Live board / Gate — Stage · date), snapshots
  render stored tiles read-only under an amber banner with Back to
  live. Forward-only.
- **Priority delete + org-scoped linking — BUILT 2026-08-29 (dev,
  app-only; role delete grants already existed on priority/assignment
  tables)** — overlay ⋮ gains Delete… (danger confirm counting children
  + linked initiatives): cascade records removed BOTH directions,
  customised children stand alone (parentId cleared), linked initiatives
  unlinked (removed primary promotes the first remaining —
  store/initiatives unlinkPriorityEverywhere; store/priorities
  deletePriority), events kept as history. LINK PICKERS (create form +
  Edit details) now offer only priorities at the initiative's org or
  ABOVE it (sameOrg/isDescendant against the form's site/dept/area) —
  never a sibling org's.
- **P9a — value driver tree model + engine — BUILT 2026-09-01 (dev;
  SCHEMA-CARRYING: ben_ltkvaluedriver, ben_ltkvdtscenario)** — per the
  critical review amendments: period-free structure, dated values
  (baseline/plan/forecast/actual per period) with a capped change log,
  driver vs LEADING nodes (dashed edge, never in a formula), cadence
  (shiftly…annually) + aggregate (sum/avg/last/min/max) per node with
  the "can't be finer than its drivers" rule, value source manual|metric,
  display format. Engine `improvement/vdt/formula.ts`: parser → AST
  (+ − × ÷ ^ %, SUM/AVG/MIN/MAX/ABS/ROUND, CHILDREN; conditionals HELD
  by decision), unit algebra (warn-only), the spec's sentences,
  computeTree with leaf overrides for simulation, cycle-safe. 20 tests.
  Store `store/valueDrivers.ts`. **P9b BUILT 2026-09-02**: Settings →
  Value drivers (superadmin) — site select, the Edit-values/Adopt role
  select (imp.vdtEditorRole), ONE tree component (`vdt/tree.ts`,
  left→right, SVG elbow links, dashed for leading, per-branch collapse
  with "n drivers" pill, modes structure/values/simulate) + the node
  rail (`vdt/settingsTab.ts`: name/definition/kind/unit/source/
  cadence+aggregate/actuals source/display; formula input takes child
  NAMES with an autocomplete popover, stored as {id}, chip line +
  "= value ✓ resolves · children n of m used · unit" + error/warn
  sentences; Save blocks on errors; add beneath / ▲▼ / Remove subtree).
  **Actuals model amended 2026-09-02 (Ben)**: no "actuals come from"
  switch — a driver's actuals are ONE dated series (card-series table,
  virtual board "vdt" · cardId = driver id · key "actual";
  store/driverSeries.ts) folded to the period at the node's
  cadence/aggregate, written from the values tab (dated points) or any
  linked KPI card (P9e); plus a source HYPERLINK (ben_sourceurl) on the
  card's source line. **P9c BUILT 2026-09-02**: hub tab "Value drivers"
  (HUB_TABS key `drivers`, site-enabled): header on the Priorities bar
  metric (site select · ‹ period › pager from the Priorities period
  settings via prevPeriod/periodWindow · Read | Edit values | Simulate
  (P9d)), Read = the tree in values mode with Show series + comparison
  delta chips, Edit values (superadmin or the vdtEditorRole's site
  fillers) = flat rows table with exactly baseline/plan/forecast inputs
  on leaves (setValue → history → saveDriver), computed rows grey ⨍,
  Actual DERIVED with ＋ to record a dated point (recent points shown),
  "Import from finance pack…" paste (name, baseline, plan, forecast).
  **P9d BUILT 2026-09-02**: Simulate mode (`vdt/simulate.ts`) — the
  panel lists initiatives whose metric links into the tree: DRIVES rows
  (toggle + delta in the leaf's unit; default = target − baseline only
  when units agree, else typed), LEADS rows grouped under the driver
  they lead (toggle only, optional ASSUMED EFFECT on the driver — dashed
  card/edge, "incl. assumed effects" in the foot); live recompute, only
  what moved marked (green border/chips/path); foot sentence "n of m on ·
  ROOT ± x vs plan" + causal path; Reset to plan · Save scenario…
  (ben_ltkvdtscenario, per period) · load saved · **Adopt as forecast**
  (canEdit-gated; writes LEAF forecasts = plan + toggled deltas, assumed
  effects never written). Metric link road: TemplateMetric.driverId +
  driverLink (drives|leads, JSON — no schema); "⛓ Link to a value
  driver" on the create form + Edit details metric rows opens the picker
  (`vdt/linkPicker.ts`: full-path search; Drives only for a LEAF with a
  matching unit, else Leads). **P9e BUILT 2026-09-02**: a KPI card on an init- board whose metric
  DRIVES a driver reads/writes the driver's ONE series (cardRegistry
  KpiTrendCard: series location swaps to vdt/<driverId>, points keyed
  by date via the model's adapters, window follows the driver's cadence,
  chrome "Title · VDT" + "Monthly · from value driver X"); template
  Metrics step gains a VDT "require link" tick (TemplateMetric.
  requireDriver → validateNewInitiative blocks an unlinked initiative);
  `· VDT` on the Improvement register's metric cell. **P9 COMPLETE** —
  next release SOLUTION-CARRYING (ben_ltkvaluedriver incl.
  ben_sourceurl, ben_ltkvdtscenario, ben_pdca).
- **Metric rework — BUILT 2026-09-03 (dev, app-only)** — metrics belong
  to the INITIATIVE, not the template: `TemplateMetric.kind` driver|own +
  `primary` (★, exactly one — normalizeMetrics/primaryMetric); the
  template's Metrics step is now a RULE (none / at least one / from the
  tree) riding the metrics column as {rule, metrics: []}; the shared
  `improvement/metricsList.ts` on the create form + Edit details — ＋ From
  the value driver tree (leaves + leading only; computed refused with
  "comes from its formula"; name/unit inherited, link drives|leads
  automatic), ＋ Initiative-specific (name/unit/target/direction/
  tracking), ★, target per row, ×; own metrics: Link… (merge the card's
  points into the driver's series — driver's dates win, tally shown) or
  Promote… (new node under a chosen parent, leaf or leading; editor-role
  gated); `ensureMetricCards` adds KPI cards for new metrics and drops
  removed ones only when their series is empty (kept ones named);
  register/tiles/roll-up read the ★ primary (metricValues sorts it
  first). Driver-linked metrics' VALUES read the driver's series
  (metricValues.loadDriverLasts feeds buildMetricState on the Improvement
  tab and the Priorities screen), so the register/tiles/roll-up show the
  same last point the card and the values tab do.
- **Metric limits — BUILT 2026-09-03** (Ben: target + upper/lower,
  aligned with the KPI card's spec): `TemplateMetric.usl/lsl`; direction
  is DERIVED (`directionOf`: lower only → higher is better, upper only →
  lower is better, both → within range; legacy goodDirection when none);
  `limitsInWords`; the metrics list's rows carry lower · target · upper
  inputs and the own-metric form drops the direction select; the seeded
  KPI card's config starts as the metric's target/limits/unit; metric
  readings fall back to the definition's limits; metricRag unchanged
  (outside a limit = red, target decides green/amber by direction).
- **Grid entry for KPI values — BUILT 2026-09-08** (Ben's mock: a column
  per period at the KPI's cadence, rows Date · Target · Lower · Upper ·
  Actual; all five recommendations taken). Model (`vdt/gridModel.ts`,
  pure, 12 tests): columns are the cadence BUCKETS intersecting a window
  — full buckets (a weekly column is Mon→Sun even at a period boundary),
  anchor = bucket start = the date an entered value is written on;
  Actual per column sits on the EXISTING dated series (one point at the
  anchor; a bucket already holding several finer points is folded and
  read-only, "·n"); Target/Lower/Upper are three more dated series on
  the same location (`spec:target` / `spec:lsl` / `spec:usl`,
  `shared/schema/specSeries.ts`) that CARRY FORWARD — a column's spec is
  the latest point at or before its anchor, else the single level value
  on the metric/card (kept as the fallback; grey italic = inherited);
  RAG per column from the column's own limits, shown as a dot inside the
  Actual cell once a value is in (no separate state row — Ben, same day). Component
  (`vdt/grid.ts`, one for both surfaces): sticky first column, scroll
  inside the grid, PAGED WITHOUT BOUND through time (Ben, same day: a KPI
  is never bounded by a period) — ‹ › at the top on either side of the
  grid, a page = 13 weeks / 7 days (× shifts) / 12 months / 10 years
  from a movable origin, each page loads on arrival, the first page puts
  today third from the right (a period-home outside today opens on the
  period's start), a "Today" link returns; today's column tinted and
  scrolled into view, future columns faint,
  Tab/Enter/arrow movement, blur commits, writes DEBOUNCED into one
  `applySeries` per grid then re-read (the typist's cell survives the
  repaint), Excel-style paste (labelled rows map by label — Period/Date
  rows dropped — unlabelled by position from the pasted row; blanks =
  no change), CSV out. Locations: `driverGridSource` (vdt · driver id ·
  "actual") and `cardGridSource` (the card · point ids; `pointsFromCells`
  now skips `spec:` keys; `mergeCardSeriesIntoDriver` carries spec cells
  under their own keys). Value drivers tab: ⊞ on each leaf row opens a
  DRAWER under it (window = the period; "Fill plan from targets" folds
  the columns' targets at the driver's aggregate into the period's Plan
  on request, confirmed, never automatic; the period's Actual re-folds
  on save). KPI card: "⊞ Grid…" beside Add reading opens the grid in a
  wide dialog (`vdt/gridDialog.ts`, lazy) on the card's own location or
  the linked driver's; the card loads the spec history
  (`listSpecSeries`, a `startswith(spec:)` read) and draws the target /
  limit lines as STEPS through the readings' dates, colours each
  reading by the spec in force on ITS date, and reads out the latest
  date's target; own cards gain a `cadence` setting (daily / weekly /
  monthly / annually, default weekly — shiftly stays driver-only since
  card points carry no shift), seeded from the own metric's new
  `cadence` (own-metric form select). Register/tiles RAG: driver-linked
  metrics resolve the spec at the last reading's date
  (`loadDriverLasts` now returns last + date + spec history). No schema
  change (the card-series table carries the new keys). Harness pages
  `app/harness/grid.html` (in-memory series stub via `vite.config.ts`
  alias) and `kpi.html` for screenshots.
- **Metrics card + meeting-board driver link — BUILT 2026-09-08** (Ben's
  two cases: a KPI card on a meeting board is either standalone or a
  window onto a value driver an initiative also works; updating it
  anywhere updates everywhere; decisions: any board editor may link;
  site chooser when the board has none; picklist configured per metric;
  no migration; Metrics card 1×1 second after the charter; shiftly on
  cards; add-reading defaults to the current period or the next when
  taken; OPTION C for targets).
  · **Driver link on any KPI card**: kebab "Link to value driver…" /
    "Unlink from …" (`vdt/cardDriverLink.ts`, lazy) → site (board's, or a
    chooser) → the full-path picker (leaves + leading only) → the card's
    private readings merge onto the driver (driver's dates win, tally
    shown) → Option C seed → the link saved in the slot's settings
    (`settings.driver = {site, driverId}` via `patchSlotSettings`); the
    mounter resolves a link from the slot first, else the initiative
    metric (`driverLinkForCard(boardId, metricKey, settings)`), chrome
    "· VDT", window by cadence.
  · **Option C (driver-owned targets with write-through)**: a driver's
    target/limits ARE its `spec:*` series; linking a metric or card whose
    level values are set to a driver with no spec seeds the driver's
    first spec point at the current bucket (`seedDriverSpecIfEmpty`, also
    on mount); a DRIVES-linked metric's lower·target·upper inputs in the
    metrics list read and write the driver's CURRENT-period spec
    (`putDriverSpec`), mirroring into the metric's fields; card settings'
    level values on a linked card only seed — the grid is where targets
    are edited afterwards.
  · **Reading entry**: `KpiPoint.shift`; `ReadingMode {cadence, shifts}`
    — the default date is the current bucket's start or the next
    bucket's when that already holds a reading (`defaultReadingDate`,
    `shared/schema/buckets.ts` — bucketSpan/addBuckets moved there);
    shiftly drivers add a shift select; one reading per date+shift.
  · **Metrics card** (`MetricsCard`, `improvement/metricsCard.ts`, lazy,
    Performance group): rows from the initiative DEFINITION, ★ first —
    name (· VDT), sparkline of the last page of buckets (target as a
    faint step, dots in state colour), latest value / this period's
    target, state dot; a value row expands into the KPI editor (no chrome)
    bound to the row's location: readings, per-reading actions (driver
    point ids prefixed by metric key so two driver rows never collide),
    ⊞ Grid. Good/bad rows: a strip of bucket cells cycling none → ✓ → ✗;
    picklist rows: a select per cell over the metric's options (each
    option carries a state; editor on the own-metric form). Locations via
    `improvement/metricLocation.ts`: driver (drives) → `vdt`/driver;
    own → the seeded single card when one exists on the board, else
    `<metricsCardId>/<metricKey>`. Seeding: ONE Metrics card, 1×1, second
    after the charter, in place of per-metric KPI cards;
    `ensureMetricCards` now ensures that one card. Register/tiles/roll-up
    read every metric's last reading from its location
    (`loadMetricLasts(initiatives, boards)`), good/bad and picklist show a
    label and colour by state (`MetricValue.display`).
- **Rituals in several organisations' cadence — BUILT 2026-09-08** (Ben:
  optionally link a ritual to multiple organisations so it is visible in
  their cadence; a primary organisation owner remains). `MeetingInfo`
  gains `alsoOrgs: MeetingOrg[]` (sparse in the blob, never the primary,
  de-duplicated; `orgKey` / `orgLabel` / `meetingInOrg` in
  shared/schema/meeting.ts); the wizard's organisation step gains "Also
  shown in" — chips + a site / department / area add row (same picklists
  as the primary), reviewed on the summary; the hub's Cadence tab scope
  (`meetingMatchesOrg`) and its derived org tree honour also-orgs. The
  PRIMARY org alone drives the board's site/department columns, protected
  times, admin scope in Settings → Rituals, and every org-scoped card —
  ownership stays with one organisation. No schema change.
- **Driver popup replaces Edit values — BUILT 2026-09-09** (Ben: the
  grid as a popup from clicking the tree, no Edit values tab). Value
  drivers is now Read | Simulate; in Read, clicking a driver opens a wide
  dialog: name, path · cadence · unit · aggregate · source link; this
  period's Baseline / Plan / Forecast (editable for editors on a leaf)
  and derived Actual as four tiles; beneath, for a leaf, the unbounded
  values grid with "＋ Dated reading" (any date/shift; folds) and "Fill
  plan from targets"; a computed driver shows its formula in words and
  its numbers read-only with a pointer to its children. "Import from
  finance pack…" stays at tab level in the Read bar (editors). The
  drawer-under-a-row and the indented edit table are gone.
- **KPI rows + plan = target — BUILT 2026-09-09** (Ben: configuring a KPI
  decides which rows it has — plan/target, forecast, upper, lower — the
  grid shows only those plus Actual; plan and target are one thing; the
  cadence bucket is the unit of entry). `SpecRows {plan, forecast, lsl,
  usl}` (shared/schema/specSeries.ts; defaults: drivers plan+forecast,
  cards/own metrics plan+limits); spec series keys are now `spec:plan` /
  `spec:forecast` / `spec:lsl` / `spec:usl` (legacy `spec:target` reads
  as plan); `specFor` still returns `target` (= plan) for the card and
  RAG. Rows live: on a driver in its format JSON (Settings → Value
  drivers rail "Grid rows" checkboxes), on an own metric (`rows`, form
  checkboxes that hide the level inputs), on a standalone KPI card
  (settings booleans showPlan/showForecast/showLsl/showUsl; "Target" →
  "Plan (target)"). Grid (`rowsFor`), CSV and paste follow the rows.
  A PERIOD's plan / forecast is now the FOLD of its buckets
  (`refoldDriverPeriod` after grid writes; `writePeriodSpread` for the
  finance-pack import and Simulate's Adopt — a sum splits evenly, other
  aggregates repeat); the driver popup's Plan / Forecast tiles are
  derived read-only ("· sum of buckets"), Baseline stays a period number;
  "Fill plan from targets" is gone. KPI card draws the forecast as a
  muted dotted step and reads out "Plan". `store/gridCells.ts` holds the
  shared cell loader.
- **Good / bad and picklist value drivers — BUILT 2026-09-09** (Ben: a
  non-numeric option for value driver KPIs). `DriverNode.tracking
  {kind: value|goodbad|picklist, options[{label,state}]}` in the NEW
  `ben_trackingjson` column (deployed to dev, grants confirmed; next
  release stays solution-carrying); rail "Measured as" select + the
  shared options editor (`improvement/optionsEditor.ts`); unit / display /
  grid rows hide for non-numeric. A non-numeric driver never enters a
  formula (`checkFormula` names it; `computeTree` yields null) and units
  are moot for linking. Readings are the option label on the driver's
  one series (`stateOf` also reads the initiative form's 1/0). Grid:
  the only row is the state — good / bad cycles on click, a picklist is
  a select per bucket, paste maps labels (`stateCellsFor`,
  `loadGridCells` branches on `tracking`). Tree: a state chip instead of
  a number; the popup shows the latest state over the grid. Linked KPI
  card: state mode (latest chip + a strip of recent states + "Set
  state…", `KpiPoint.label`, `driverStatePointsFromCells` /
  `driverDiffStatePoints`). Metrics card rows and the register colour by
  the driver's tracking (`DriverLast.display`); a from-tree metric
  inherits the driver's tracking and options.
- **Driver popup simplified; grid fits its width — BUILT 2026-09-09**
  (Ben: the period tiles restate the grid, Simulate is parked for now;
  no scrolling inside the grid — ‹ › move through time). The popup shows
  the grid alone (a non-numeric driver keeps its "Latest state" chip);
  Simulate's seg button is hidden (code kept), the Read selects offer
  plan / forecast / actual (baseline has no entry surface now), the
  finance-pack import takes name, plan, forecast. The grid's page is
  sized to the host width (`perPage`: at least 64px a column after the
  130px row head, capped at the cadence default, shiftly ÷ shifts) with
  `table-layout: fixed`, no horizontal scroll; the dialog is attached
  before the grid renders so it can measure; `pageColumns` /
  `pageOriginAround` take a size. The values-grid modal is 1320px.
- **Reset board to template — BUILT 2026-09-14** (Ben): initiative board
  kebab "Reset board to template…" (owner-side, active, templated):
  a preview names the cards leaving (hand-added or optional) and coming
  back, then `resetBoardToTemplate` rebuilds the manifest from the
  template through the same `slotsFromTemplate` seeding uses — template
  card ids survive so their content does, the Metrics card keeps its id
  (sub-location data), the action plan keeps kanban + Verify +
  reschedule reasons; dropped cards' rows are never deleted (re-adding
  the card revives them); an "edited · board reset" event is logged.
  Also 2026-09-13/14: standard template roles can be HIDDEN (Owner
  never; gate-named only after the gate releases it; `activeRoles`);
  a new template's method defaults to the first configured method; the
  create-initiative form has Description.
- **Primary initiative for a priority — BUILT 2026-09-14** (Ben: how does
  an initiative become the primary so its charter/metrics show on the
  priorities interface? — it couldn't; `primaryInitiativeId` was never
  set and the Charter tab was a P2 stub). Overlay → Initiatives: a ☆ / ★
  Primary toggle on each directly linked row (org managers; inherited
  rows excluded), saved on the priority; the header meta shows
  "★ <title>". Overlay → Charter: the primary initiative's Canvas
  charter (bound fields via `makeInitiativeBinding`) and its Metrics
  card mounted READ-ONLY through `cardMounter` from the initiative
  board's live rows, plus "Open board ↗"; single-action initiatives say
  so. Auto-claim: the first initiative to call a priority its own primary
  (create form, Edit details) takes the priority's empty primary slot
  (`setPrimaryInitiative(priorityId, initiativeId, onlyIfEmpty)`).
  Same day: Charter tab = the charter alone; a METRICS tab carries the
  Metrics card; the priorities grid's Objectives row and the Dynamic
  card's headline show the primary initiative's ★ primary metric
  (name · value / plan, coloured by its state). Metrics card (2026-09-14):
  a responsive TILE GRID (auto-fill, 200px min) replaces the row list —
  each tile: ★, name, latest / plan with state dot, sparkline (state
  tiles: their strip); a value tile opens its chart + readings + grid in
  a dialog (no inline expand). REPLACED the same day (Ben): the card IS
  a CHART GRID — every metric's full trend (the KPI editor, its own title
  strip) laid out 1 / 2 / 3 columns by count (1 · 2–4 · 5+), rows sharing
  the card's height (`grid-template-rows: repeat(n, minmax(0,1fr))`); a
  click on a chart pops it out large. "Update values…" (the grid dialog)
  is the ONE entry road on every KPI chart: "＋ Add reading", "＋ Set
  state", tap-to-edit and the ghost's tap-to-add are gone; a dot click
  opens that reading's actions only. Good / bad and picklist charts are a
  CATEGORY TREND: the y axis is the options (first at the bottom), each
  row a band tinted by its state colour, the line runs through the rows
  (`renderStateChart`). Own state metrics reach the grid dialog with
  their tracking. 2026-09-15: "Update values" moved into each chart's
  TITLE STRIP (`.ltk-titlebar-actions`; chrome-less cards keep it under
  the chart); the big readout is gone — readings carry value labels on
  the chart (every nth when crowded, the last always), the plan line and
  the forecast line carry their own right-end labels like USL/LSL.
  Speed: `store/changes.ts` gained `memoRead` (60s, topic-invalidated) —
  `listInitiatives`, `getBoard`, `listDrivers`, `appPalettes` are cached
  and bumped by their writers, so the priority overlay's Charter /
  Metrics tabs and the Metrics card's rows hit the network once.
- **Charter bound fields: inline editing + every header target — BUILT
  2026-09-15** (Ben: a linked field forced a popup; sponsor etc. weren't
  bindable). `CanvasBinding` gains `kind(bound)` (text | people |
  readonly) and `set(bound, value)`; the CanvasCard edits a TEXT-kind
  bound field INLINE with its own editor (the header value in, `set`
  out, re-render), people targets open their picker, read-only ones just
  show. `bindingTargetsForBoard` lists every target, grouped: Initiative
  header (title, description, period, method — editable; status, stage,
  stage target date, organisation / site / department / area, primary
  priority statement, template, primary metric — read-only), Roles
  (`role:<key>` for every active template role — standard, app-level and
  template roles; single roles use the owner picker with the role's
  name, multi roles the new `pickPeople` tick list), Standard / Template
  fields (`field:<key>`). The card studio's binding select is built from
  that list (`BindingContext.targets`); a stale binding stays visible as
  "(not on this template)".
- **Confidential actions — BUILT 2026-09-16** (Ben: flag an action as
  confidential — visible to its creator, its assignees, the assignees'
  leaders via Office 365, and super admins). APP-LEVEL confidentiality,
  like initiatives: the row stays readable through Dataverse itself.
  Schema: `ben_confidential`, `ben_createdby`, `ben_visiblejson` on
  ben_ltkaction (deployed to dev; next release SOLUTION-CARRYING).
  `LtkAction.confidential / createdBy / visibleTo`; `actionVisibleTo`
  (creator and assignees always, the stored set, super admins) and
  `visibleSetFor` (creator + assignees + each assignee's direct manager
  via `managerOf` — Office 365 Users `Manager`, session-cached — + extra
  ids). ONE read choke point: every store read (`actionsForInstance /
  Board / Initiatives / Viewer`) filters through `visible()` with the
  viewer's id and role, so boards, badges, the hub, the Gantt, roll-ups
  and tiles inherit it; roll-ups are therefore viewer-dependent. ONE
  write choke point: `upsertActions` stamps the creator on first save and
  recomputes the visible set for a confidential action on every save
  (reassignment moves visibility); an escalated confidential action also
  admits the owners of boards whose Escalation viewer sources its board.
  The shared action dialog gains a Confidential check (help says who
  sees it); 🔒 on kanban / list / hub rows. Direct manager only; no
  manager in the directory = creator + assignees (+ admins).
- **Top-bar "＋ Add action" — BUILT 2026-09-16** (Ben): a text-link beside
  Report / Settings (`app-link-addaction`, same metric) opens the shared
  action dialog (`app/src/actions/quickAdd.ts`, lazy, in an
  `.app-dlghost ltk-root` on body): assignee defaults to the viewer
  (roster behind the search), "Linked card" offers My actions (personal
  — `hub:<whoId>`, the hub reads it as Personal) or any viewable board's
  action card (an `init-` board also ties the action to its initiative);
  save upserts, bumps "actions" and fires `ltk-actions-changed`, which
  the hub listens to and re-feeds My actions without a reload.
- **Field feedback round — BUILT 2026-09-17.** (1) Initiatives under
  SEVERAL departments: `Initiative.alsoOrgs` in the new
  `ben_alsoorgsjson` column (deployed to dev; next release
  SOLUTION-CARRYING); `orgsOf(i)` feeds the register's scope crumb, the
  team grouping, confidentiality's org-owner test and the Gantt card's
  org filter; "Also shown in" chips + site/department/area add row on
  the create form and Edit details (`improvement/alsoOrgs.ts`); the Org
  cell reads "Dept +n". Several sponsors / owners / leads were already
  possible — a role's People = Several on the template; the register
  now lists every owner. (2) The Improvement and Value drivers tabs
  scroll inside the hub tab (`.ltk-lh-ext > .app-im-wrap` overflow).
  (3) Own metrics are editable after adding: "Edit…" reopens the form
  (name, unit, plan, limits, tracking + options, cadence, rows); the key
  stays so readings stay attached. (4) The priority overlay's charter
  card has a definite height, so a tall charter scrolls inside it.
  (5) Settings › Users: a SITE ADMIN places people who have no site yet
  into their own site and sets department + crew for their site's
  people (new Department control on the row); roles and moves between
  sites stay with super admins. Bullet points in fields like scope were
  withdrawn from this round by Ben.
- **Initiative boards keep the template's layout — FIXED 2026-09-17**
  (Ben: cards came out in a different order and blanks collapsed). The
  renderer (BoardGrid `placeTiles`) always honoured `pos` and gaps —
  meetings were never affected; the fault was `slotsFromTemplate`
  renumbering `pos`/`nav` 1…n and splicing the Metrics card in second.
  Now (pure, `improvement/boardLayout.ts`, tested): every kept card
  keeps its template cell and walk order; a Metrics card the author
  placed on the template is used where it sits, else the Metrics card
  takes the FIRST FREE CELL (`firstFreePos`, span-aware); the same rule
  for `ensureMetricCards` and "Add card from template" (its template
  cell when free). Boards created before the fix: Reset board to
  template restores the layout.
- **Actions tab scope — BUILT 2026-09-23** (Ben: filter like Cadence —
  a person, default me; or an organisation drilling site → department →
  area, default my placement). `HubPrefs.actions` (`ActionsScope`,
  remembered apart from Cadence's); the view's bar reuses the Person |
  Organisation select, a shared `personPickerFor` and `orgCascade`;
  non-me scopes ask the host (`onActionsScope`) → hub.ts loads a
  person's assigned actions, or for an org EVERY open action assigned to
  anyone PLACED there (roster site/department/area cascade) via the new
  `openActions()` read — the store's confidentiality filter applies;
  `setScopedActions` feeds the view. Group by source (person scope
  default) or by person (org default) with a toggle; the tick and Done
  section follow the scoped person's part (`myPart` → `focusWho`); full
  editing as on boards; the composer assigns to the scoped person and
  says so ("Add an action for X…", "→ X"), hidden under org scope. The
  tab badge and My day stay the viewer's.
- **Initiative actions found everywhere — FIXED 2026-09-23** (Ben:
  board-raised actions missing from the register, overlay and Gantt; the
  board card not updating). Root cause: only single-action creation ever
  stamped `initiativeId`; every initiative-level reader keyed on it.
  Now: `upsertActions` stamps the id for ANY action whose board (stamped
  or from the instance key) is an `init-` board; `actionsForInitiatives`
  reads the id OR an `init-` board/instance and heals missing ids onto
  the rows once per session (`healInitiativeIds`); one shared
  `actionBelongsTo(i, a)` (id, or instance on the initiative's board)
  replaces the per-reader matches (RAG inputs, Gantt). The focused
  view's pending action save is FLUSHED on leave (it used to be
  cancelled — the last edit was lost and the board mounted before the
  write), Back waits for it, and saves fire `ltk-actions-changed`, which
  the board now listens to (refresh + re-render live tiles). Empty-tile
  line: never for ActionBoard / Metrics / Gantt / Escalation / Priorities
  cards (data elsewhere); "Nothing recorded yet" on initiative boards
  (`BoardGrid.setEmptyLineText`).
- **Several starred metrics + objective — BUILT 2026-09-23** (Ben). ★
  toggles per metric, several may be starred (`normalizeMetrics` keeps
  every star, stars the first when none; validation asks for at least
  one when there are several); `primaryMetric` = the first starred (the
  register column, tiles, the Metrics card accent), `starredMetrics` =
  all. `TemplateMetric.objective`: a short sentence, edited in place on
  the metric row (both kinds). `MetricValue.starred / objective`; the
  priorities Objectives row lists EVERY starred metric of the primary
  initiative — line 1 "**Name**: objective", line 2 Plan / Actual with
  the traffic light; the Dynamic card captions its first starred metric
  with the objective.
- **2026-09-24 — actions orphaned as personal in production.** Cause
  (two roads): rows written before v0.55.0 on initiative board cards
  carried no initiative id (v0.55.0 heals them on read), and the
  top-bar ＋ Add action / Actions-tab composer wrote personal actions
  by design, with nothing to heal from. Built: the shared action
  dialog gains an **Initiative** select (`relinkInitiative` —
  channel-keyed actions move onto the initiative board's channel
  `init-…:board`, card-keyed ones keep their card and gain the id;
  none unlinks and returns a channel action to Personal); the hub's
  rows offer it (active initiatives fed from the host, dynamic import
  keeps the improvement store out of the hub chunk); quick add gains
  a **Goes to** select defaulting to the OPEN board (initiative or
  meeting; the store stamps the initiative id for an `init-` board)
  with Personal as the alternative, and the Initiative select when no
  initiative board is open. The store infers the board for a
  board-less write from an `init-…:board` key and clears it for a
  `hub…` key. Hub labels a board channel by the board's name. Tests
  631. Hosted checks Ben's. Released with the Priorities grid wrap fix
  (columns `minmax(0, 1fr)`) as **v0.56.0** (app-only, 2026-09-24).
- **2026-09-29 — "Linked to": one ritual or one initiative, by
  search.** Ben: a full initiative list would get busy; make the link
  generic (ritual OR initiative, never both) and show it on any
  already-linked action; confirm before taking an action off its card
  and before Cancel action. Built: `shared/schema/actionLinks.ts`
  (pure — `currentLink`, `applyLink`, `linkChanges`,
  `searchLinkTargets`, `suggestLinkTargets`), one provider registered
  by the shell (`actionLinkProvider.ts` → `actions/linkTargets.ts`),
  the dialog's chip / search field, inline `.ltk-confirm` bars, the
  store's key-driven board stamp, `ltk-action-moved`. Replaces
  v0.56.0's Initiative select and quick add's "Goes to"
  (`relinkInitiative` retired). **Confidentiality fix** shipped first
  as its own commit: v0.56.0's select listed every active initiative
  by title, confidential ones included — the loader now applies
  `canSee` / `canViewBoard` once, and an unseen target's chip never
  names it. Harness page `actiondlg.html`. Tests 642. App-only;
  hosted checks Ben's (two accounts for the confidentiality check).
- **2026-09-29 — header fields: the full set of types, edited in
  place on the charter.** Ben: a charter field bound to a rich / long
  text standard field opened a one-line popup; standard fields need
  the canvas card's entry types, rich text included. Cause: bound
  fields only edited inline when the LAYOUT's type was a typing type,
  and rich text was not one — everything else fell to `promptText`.
  Built: `FieldKind` widened to 17 kinds (`FIELD_KINDS`), the value
  codec (`fieldCodec.ts`), typed bindings (`typeOf / value /
  setValue` — the target's type wins), value ports in the canvas
  editor (one edit path for free and bound fields), rich text INLINE
  for every rich text field (`buildRichTextEditor` shared with the
  dialog), `fieldInput.ts` for the create / edit forms, both kind
  pickers (template wizard, Settings → Improvement) on the one list,
  options for choice and multi choice. Excluded by design: heading
  (layout), mini-table (needs its own columns), image (binary in the
  header row). Existing fields keep their kinds and values. Harness
  page `charter.html`. Tests 657. App-only; hosted checks Ben's.
- **2026-09-29 — present view aligned with the main view.** Ben: the
  details in Present did not match the main view, metrics included.
  Cause: the walk row's metric cell was the P1 placeholder ("— / No
  metric set" + an empty sparkline) and was never wired when metrics
  landed. Fixed by sharing the builder: `objectiveLinesFor(p)` paints
  the Objectives row AND the present row (every ★ starred metric,
  "Name: objective", plan / actual, traffic light). Also aligned: the
  initiative count beside the tallies, the Archived / Retired labels.
  Navigation: full-height PREV / NEXT rails (the ritual card walk's
  grammar), neighbours named in the footer. Harness page `walk.html`.
  App-only; hosted check Ben's.
- **2026-09-29 — commentary and the stage gate made visible.** Ben's
  decisions: any member of the initiative team edits; earlier wording
  is kept; no delete; the band collapses; stale after 14 days; gate
  buttons on the band; the popup's Commentary tab is editable; an
  edge handle opens the pane. Built: the status band, the editable
  trail (every update, newest first, "Earlier wording" behind an
  edited one), the details handle (the toolbar's Show details button
  retires on initiative boards), the popup's Commentary tab and the
  tab order Initiatives · Actions · Commentary · Metrics · Cascade ·
  Charter · History. `InitiativeEvent` now carries its row id;
  `updateInitiativeEventDetail` is the one new store write. No schema
  change (Write was already granted on the events table). Harness
  page `band.html`. Tests 665. App-only; hosted checks Ben's.
- **2026-09-29 — no browser-native dialogs.** Ben met the browser's
  own prompt on the stage move (unstyled, the hosting domain as its
  title). Review found five native calls, all replaced: the stage
  move and the gate decline (`promptText`, now with `multiline`,
  `required` and `danger`), deleting an archived card and archiving a
  card (`promptConfirm`), and the canvas builder's typed header key
  (an input in place). Also found: the card picker (z 10001) sat
  above the modal layer (10000), so a confirmation asked from it
  would have opened BEHIND it — prompts now open on `.app-modal-top`
  (10500). `tools/native-dialog-gate.mjs` scans the source so a new
  native call fails the gate (CI runs it). Harness page `prompts.html`. App-only.
- **2026-09-29 — withdraw, request again, revert, reopen.** Ben's
  decisions: revert to ANY earlier stage; owner, sponsor and admins
  may; a required reason, no approval; the requester and the owner
  withdraw; a completed initiative reopens under the same rule;
  target dates are kept with an optional new date for the stage
  returned to; approvers and sponsor are told; no flag is raised.
  Before this a requested gate could not be withdrawn, a declined one
  could not be asked again, and no move went backward. Built:
  `stageRevert.ts` (pure, 14 tests), `revertDialog.ts`, the rail's
  and the band's new buttons, the ⋮ menu item, the band's standing
  note. Admins may also withdraw (they already act on every other
  board step). No schema change. Tests 679. App-only; hosted checks
  Ben's — the notify send needs a real sponsor with an email.
- **2026-09-29 — initiative permalink; notification links fixed.**
  `🔗 Copy link to this initiative` on the board's ⋮ menu copies the
  player URL (`boardUrl`). Found on the way: the escalation (board and
  register) and revert notifications built their link from
  `window.location` — inside the player that is the embedded frame's
  URL, which opens nothing for the person receiving it. All three now
  send `boardUrl`. The Owner endorsement switch on the same menu is
  still inert (it saves a flag nothing reads) — Ben asked why it is
  there; remove or wire is his call (backlog).
- **2026-09-29 — Owner endorsement moves to the details.** Off the
  board's ⋮ menu (a menu is for actions; this is a setting); a
  checkbox beside Confidential on the create and Edit details forms.
  Still inert — the form's hint says so.
- **2026-09-30 — comments on any action, On hold, Highs / Lows.**
  Ben asked for all three with the endorsement proposal. Built:
  the comments section in the shared action dialog and `💬 n` on
  rows; `hold` as a sixth PDCA state, not overdue while held
  (assumption stated to Ben — one line to reverse in `isOverdue`);
  the commentary labels. No schema change (`ben_pdca` is text(10),
  comments already had their column). Tests 686. **Action
  endorsement**: proposal given, not built — most of the machinery
  exists (status `verify`, `verified`, the kanban's Verify column,
  the Gantt's "Awaiting verification"); what is missing is the
  initiative's switch driving it, every closing route honouring it,
  and the rule for who may endorse.
- **2026-09-30 — action endorsement built.** Ben's decisions: the
  owner, the sponsor or admins endorse; an endorser's own close is
  direct; it shows as Closed with a marker; a count in the app, no
  message; switching off closes what waits; earlier closes are left;
  single-action initiatives are exempt. Built as one pure rule
  applied at the dialog, the tick, the kanban drop and — the backstop
  — the store's write; the band's count and Review; the hub's
  "Awaiting your endorsement"; the details forms say what the option
  does. The Gantt and the kanban marker now say "endorsement" (the
  kanban COLUMN is still named Verify). **Found and fixed on the
  way:** edits made in the hub's Actions tab to another person's or
  an organisation's actions were never saved (since v0.55.0).
  Tests 698. No schema change; app-only. Hosted checks Ben's — two
  accounts: a team member who closes, an owner who endorses.
- **2026-09-30 — who pickers never list every user.** Ben, setting up
  a template's agenda card: adding a pre-work, agenda or output item
  listed every app user. Cause: the CARD STUDIO (template and ritual
  setup) handed every card the whole roster as up-front choices, and
  the agenda card's picker had no cap (the action form capped at 20).
  Fixed: the studio passes the board's own people (a ritual's owner
  and participants, an initiative's role-holders) and keeps everyone
  else behind the search — search only on a template; `splitWho` is
  the one split for the action form, the agenda card and the canvas
  card's person fields; the initiative forms' person fields are
  search only. The skills matrix on a template now shows its empty
  state rather than every user as a row. Harness page `agenda.html`.
- **2026-09-30 — released as v0.57.0** (app-only; the schema is
  unchanged since v0.54.0). Everything dated 2026-09-29 and
  2026-09-30 above. Production needs the app package only. Two fixes
  in it matter for data already in production: confidential
  initiative titles no longer show in the action dialog's list, and
  edits made in the hub's Actions tab to another person's or an
  organisation's actions are now saved (they were not, from v0.55.0).
- **2026-09-30 — the actions card's tile; the embed card's chips.**
  Ben, first live meeting: the actions card on the overview still
  read "No actions yet". Cause: the overview filtered every tile to
  its own card's actions — right for a card, wrong for an action
  surface (since live tiles, 2026-07-25; not a first-run effect).
  Built: `tileActions.ts` (the surface gets the board's, or the
  board it rolls up), the escalation viewer's tile likewise (with the
  card names for its groups), and an action raised on the actions
  card defaults to "The board as a whole". Nothing to repair in the
  data — existing actions show at once. Embed card: the four chips
  were absolutely positioned one by one and "Actions" overlapped
  "Present in its own window"; they are one flex row now. Harness
  page `embed.html`. Tests 710. App-only.
- **2026-09-30 — the actions card: columns, column add, view switch,
  one Gantt.** Ben: a long kanban column did not extend to hold its
  actions; add straight to a column; let the person switch views; the
  card's Gantt should match the priority popup's. Cause of the first:
  the kanban shrank to the card body's height, so cards ran out past
  their column's background. Built: the kanban takes its tallest
  column's height; `＋` per column; the `List | Kanban | Gantt`
  switch (the configured view is the default; the choice is kept by
  card for the session, not across sessions); the card's Gantt view
  IS the priority popup's component (`mountGantt`, new flat `"board"`
  scope; stage bands on an initiative board). Harness page
  `actionboard.html`. App-only.
- **2026-09-30 — released as v0.58.0** (app-only): the actions card's
  tile shows the board's actions, an action raised on it belongs to
  the board as a whole, the embed card's chips, and the actions
  card's columns, column add, view switch and shared Gantt.
- **2026-10-01 — the overview showed a card one edit behind.** Ben:
  the charter canvas card (and others) on an initiative board's
  overview did not show the last edit. Cause: the card's document
  save is debounced (~800 ms after the last edit including the
  snapshot reschedule), nothing flushed it on leaving the focused
  view, and the board mounted and read its rows before the write
  landed. Actions had been given a flush in v0.55.0; documents never
  were. Fixed for every card type: leaving the card view flushes the
  waiting save; card saves, action saves and the charter's header
  writes are tracked (`store/inflight.ts`); every card and action
  reader in the store and the board mount wait for travelling writes
  before reading. Tests 716. App-only.
- **2026-10-01 — check-in times on a daily ritual.** Ben: a daily
  meeting needs several times — a morning meeting and an afternoon
  check-in on the same board. Built: `extraTimes` in the ritual's
  config, a "Check-in times" list on the wizard's schedule step
  (daily only), the engine's `session` per occurrence sharing the
  day's one record, "check-in" tags on the scheduler and the hub, and
  the board opening the matched record by id (the exact-time match
  would have started a second record). No schema change — the
  ritual's settings JSON carries it. Tests below. App-only.
- **2026-10-01 — session labels; On hold after Closed.** Ben: each
  session (the meeting, each check-in) takes its own label, and the
  calendar names an occurrence "meeting name: time label"; On hold
  sits after Closed in the PDCA states. Built: `config.checkIns`
  ([{time, label}], replacing the unreleased `extraTimes`) and
  `config.timeLabel`; `label` on every occurrence; `occurrenceTitle`
  for the calendar and My day; the scheduler row's label pill; the
  wizard's label field and per-check-in label. PDCA order changed in
  one place (`ACTION_PDCA`). App-only.
- **2026-10-01 — released as v0.59.0** (app-only): the overview shows
  the last edit (writes in flight), daily rituals' labelled check-ins
  sharing the day's record, "meeting: label" on the calendar, On hold
  after Closed.
- **2026-10-01 — linked charter fields still one edit behind.** Ben,
  after v0.59.0: a charter with linked fields did not show its edit
  on the overview. Cause: a linked field reads the INITIATIVE, which
  is memoised; every writer bumped the topic before its write, so a
  read that started mid-write was cached stale for a minute (card
  rows are not memoised, which is why the earlier fix helped plain
  fields only). Fixed at the cache: `writing()` drops the cache at
  start AND landing and `memoRead` never keeps a read that overlaps a
  write; every store writer routed through it; `saveInitiative`
  tracked so the board mount waits for it. Tests 730. App-only.
- **2026-10-01 — released as v0.60.0** (app-only): the read cache is
  write-aware, so linked charter fields show their last edit on the
  overview.
- **2026-10-01 — Gantt named the issue; charter tile still behind.**
  Ben, after v0.60.0: the actions card's Gantt on a meeting ritual
  showed the kanban category, not the action; a charter with linked
  fields still did not update on the overview. Gantt: rows, bar
  tooltips and the CSV used `issue`; now `titleOf` (description, else
  issue) names the row and the issue rides the meta line / an "Issue"
  CSV column. Charter: the third layer — the board mounts its tiles
  before the charter binding loads, and `BoardGrid.setTiles` skips
  unchanged input, so the later `renderTiles()` never re-mounted the
  tile and it kept the card's stored copy. `BoardGrid.refreshLive()`
  re-mounts live tiles on demand; the board calls it when the binding
  lands, on `ltk-actions-changed` and after the live action refresh.
  Harness-verified for the Gantt; the tile is Ben's hosted check.
- **2026-10-01 — released as v0.61.0** (app-only): Gantt rows name
  the action; live tiles re-mount when their data lands.
- **2026-10-02 — priorities span years; re-parenting.** Ben asked how
  rollover worked (manual, per org, copy-and-sever), then what a
  period-as-a-lens model would mean, then "bring me the plan", with
  the ability to link a junior org's priority to a parent after the
  fact. Built as design §16: start / stamped end / planned end on
  priorities, from / to on pillars, an end on initiatives; the picker
  and the Improvement tab filter by `liveIn`; the review flag replaces
  carry-forward (copy, bulk flow and reason removed); custom periods
  get an ordered label list; "Link to a parent priority…" / "Change
  parent…" / "Unlink" on the Cascade tab through ONE store write
  (`relinkParent`), which also fixed `savePriority` never clearing a
  parent lookup (an update must send null — undefined is stripped).
  SCHEMA-CARRYING. Tests 741. Hosted checks Ben's: the picker across
  a boundary, a pillar with an end, a re-parented priority seen from
  both orgs.
- **2026-10-02 — released as v0.62.0** (SOLUTION-CARRYING): spans and
  re-parenting, the top bar's outline buttons. Prod imports the
  managed solution first.
- **2026-10-02 — a new priority's owner defaults to the org's owner.**
  Ben: the owner from organisation settings, not the person adding
  it. `ownerFor(org)` on the screen (an area is governed by its
  department; the first owner listed); the person adding it only when
  none is set. The same default on Accept & customise, where the
  receiving org's owner now leads rather than whoever accepts.
  Unreleased.
- **2026-10-02 — the owner picker: suggested first, roster behind a
  search, the directory behind that.** Ben: limit the default list to
  the org's owner and the owners of its immediate children, with the
  roster searchable and a person not yet in the app addable from
  here. `pickOwner` gains `OwnerPickerExtras` (suggested people; a
  directory road = Entra search + add): the Suggested section shows
  until the person types or asks for everyone; typing searches the
  roster; with two or more characters "Search the directory for …"
  lists Entra hits not yet on the roster, and choosing one adds them
  to the app (site and department from the org, role user — the same
  `upsertPerson` the Users register uses, access-group sync included)
  and selects them in one step. Offered wherever a priority's owner
  is chosen (add, edit, Accept & customise); other callers of
  `pickOwner` are unchanged. Harness page owner.html. The directory
  road is ADMINS ONLY (siteadmin / superadmin — the Users register's
  rule, Ben's call the same day); others see the suggested set and
  the roster. Unreleased.
- **2026-10-02 — Organisation page: a site admin sees only their
  site; sites and departments collapse.** Ben: the page was a long
  scroll. A site admin's page lists their site alone (its company
  head, no other companies, no archived list); a superadmin's lists
  every site collapsed to its head (name, "n departments · m areas",
  rename, owner, archive) and expands one with the ▸ toggle; a site
  admin's departments start collapsed the same way ("n areas").
  Toggle state lives for the visit; redraws keep it. Unreleased.
- **2026-10-05 — completed actions in the Priorities view.** Ben asked
  for a toggle and a proposal for where. Actions show in ONE place on
  that screen, the overlay's Actions tab, which mounts the shared
  Gantt; "Show completed" was already there but hidden in the ⋮ menu,
  off by default and forgotten on every mount. Built as proposed: a
  standing "Show completed" toggle on the Gantt bar (after the state
  select, every scope), remembered per person (`ganttShowCompleted`
  in user prefs, cached for the session) so it holds across the
  overlay, the actions card and the Improvement tab; the state select
  gains "Completed" (shows them whatever the toggle says); the ⋮ menu
  keeps Export CSV only. Harness-verified on actionboard.html.
- **2026-10-06 — released as v0.63.0** (app-only): the owner default
  and picker, the Organisation page's scoping and collapsing, the
  Gantt's Show completed toggle.
- **2026-10-06 — Issues → one PDF.** Ben: multi-select issues and
  export a single PDF, a section per issue with every detail and the
  screenshots, to hand to the assistant for bugs found in a
  production deployment it cannot open. Built as issues plan I4: a
  dependency-free PDF writer (`issues/pdf.ts`, pure, tested) and the
  exporter (`issues/exportPdf.ts`); checkboxes + selection bar on the
  Issues tab. Unreleased.
- **2026-10-06 — Gantt bar: the state filter goes; group labels
  left-aligned.** Ben: the state select was redundant beside the
  completed toggle (every bar and chip already shows its state), and
  the initiative group rows carried a stray indent — the label
  column's `justify-content: center` turned horizontal once the group
  label became a row. Both fixed. Unreleased.
- **2026-10-06 — a tick on the Actions page now completes the
  action.** Ben: ticked done on the hub, the dialog still said Do and
  the initiative board / priorities popup showed it open. Cause: the
  hub's tick is "my part is done" and only ever marked the assignee's
  part — the action's status never moved, so the hub struck it
  through while every other surface read it as open (and overdue).
  One pure rule, `settleFromParts` (shared/schema/actions.ts): every
  part done → done / Closed, with the endorsement rule applied as the
  boards' circle does; a part undone → open / Do. Applied at the hub
  tick (both ways) and at the store's write (the closing half only —
  a reopen stays the person's explicit act, so the dialog's Do and a
  kanban drop are never undone). Tests 749. Unreleased.
- **2026-10-06 — sanity check of every closing road.** Ben asked
  whether the action card and the dialog close actions correctly.
  Traced: the list's circle (status · PDCA · every part · endorsement
  rule — right), the kanban drop (status · parts · endorsement — right,
  but the stored PDCA stayed "do" on a Done drop; now Closed, and
  back to Do / Plan on a drop out), the dialog's Closed / Do (status
  and the endorsement rule — right; the who-form wrote the part as NOT
  done for an action awaiting endorsement, so the hub showed it
  unticked; now a waiting action's part stays done), Cancel action,
  Endorse and Send back (right). The Gantt has no closing road.
- **2026-10-06 — released as v0.64.0** (app-only): the issues PDF
  export, the Gantt bar without its state filter, the parts rule and
  the closing-road fixes.
- **2026-10-06 — user feedback round 1, Tranche A.** Ben handed over
  the 2026-10-05 issues export (50 pilot reports); reviewed, eight
  clarifications answered, the plan written to
  docs/user-feedback-plan-2026-10.md. Tranche A built: ten fixes in
  the Documents module (version-history 403 in words + the View
  Versions site step; the chooser's column order honoured; date-only
  prefill from the site's day; named PDF / original downloads; scroll
  restored after the preview; the contents toggle beside search;
  favourites toggle-off + a row star; health report roles per
  library; multi-value tags as chips — the "couldn't add a tag" fault;
  type and status inside their pane sections + a head Details
  button). Tests 754. Unreleased.
- **2026-10-06 — feedback round 1, Tranche B.** Register features:
  several terms per filter column (OR'd; `filterFromPicks` /
  `toggleFilter`, views carry every pick), every column header sorts
  (server for name / Modified, client within the loaded rows with a
  status note), the active view's name as a chip + "Update" in the
  views menu, the left panel hides to a rail (per-person pref
  `navHidden`), People filters (CAML `Contains` on person columns) and
  "Has" presence filters (`IsNotNull`) in the popover, saved views and
  the export. B7 is configuration. Unreleased.
- **2026-10-06 — feedback round 1, Tranche C.** Governance and roles:
  roles health (people per document from the email twins; pool and
  directory findings appended to the pure report; `roleReassign.ts`
  replaces a person across documents through the edit-properties
  bracket), reviewers from anyone (`reviewerPeopleSource`), tag
  management + controller minting (`mintTag`), guidance on the
  dictionary (naming note, type definitions), the review-submit
  confirmation and the drafts hint, cookbook Recipe 3. Unreleased.
- **2026-10-06 — walkthrough of Tranches A–C with Ben** (the test
  script's outcome table). Changes made on the way: "Download
  original" dropped; the register opens with a visible Approved status
  filter in place of the hidden toggle; a saved view is active on save
  and its name is the register title; people filters are a directory
  search; chips use dictionary labels; the CSV export follows the
  filters (it never had); tags and big term sets are searched in the
  popover; Guidance (C4) removed pending Holly. Parked for end users:
  A1, A3, A8, A9, B7, C3 minting, C5. Unreleased.
- **2026-10-07 — small asks from Ben's testing.** Default filters pick
  the site from the organisation's defined sites (no typing); the
  Documents scope dropdown is gone (the left pane picks libraries, the
  toggle picks depth); forms never close on a click outside (Edit
  details, Create initiative, the priority dialogs, prompts,
  escalation, the column chooser + Cancel); the Priorities kebab's
  "🔗 Copy link to this view" (`priorities/viewLink.ts`, `prview=` on
  the player URL, the hub fronts Priorities and the mount consumes it;
  org · period · status · view · pillar · rule · toggles). Unreleased.
  Follow-up 2026-10-07: the link opened on the last-used org — the
  landing-route hub fronted Priorities from the last-tab pref and read
  the view before the launch re-route mounted the hub again, so the
  second mount saw nothing. The pending view now lives for a 20 s
  grace window instead of one read.
- **2026-11-26 — released as v0.100.0** (SOLUTION-CARRYING: three
  columns; Utilities unchanged). Two bodies of work, each with its own
  record of the walk with Ben, the as-built notes and his test walks:
  **the backlog programme's tranches 2, 3 and 4**
  (`backlog-programme-2026-11-22.md`) and **R1, R2 and R3 of the
  2026-11-25 issue round** (`issue-review-2026-11-25.md`, run by
  `issue-review-prompt.md`).
  **Schema:** `ben_assigneeorgs` and `ben_raisedorg` on `ben_ltkaction`
  (tranche 4, E13), `ben_succeedsjson` on `ben_ltkpillar` (R2). All
  additive, all start empty.
  **Production, in this order:** import the managed solution FIRST;
  install the app; Settings → Organisation → "Re-stamp actions" once
  (a super admin); add `blob:` to the environment's code-app
  `frame-src` (the PDF preview, N4); "Lock every older build" — an
  older bundle saves an action without its org stamp, leaves a
  pillar's follow list as it was, shows the new issue statuses as raw
  words and drops a partially resolved issue from its Open list.
  **Programme tranche 2:** the priority roll-up (C1), the sign-off
  record (C6), metric readings deleted (C8), the calendar year as the
  only period (D10), snapshots marked (E17), a shared ritual seen not
  changed (G8). **Tranche 3:** the stale metric mark five working days
  after a period ends (D1), Link / Promote a priority's own metric
  (D5), a re-parented priority takes its parent's sub-pillar and says
  so (D9), the decision zone on a phone and in the executive summary
  (D11). **Tranche 4:** the org on the action row and the hub's
  server-filtered organisation scope with "Raised here, assigned
  elsewhere" (E13), attachment captions and the image viewer (E2), the
  Gantt picture (E6), a picture on leaving a card (E8), the due-date
  moves panel (E10), the endorser's attachments (E11).
  **R1, Documents:** Review complete records itself and a reviewer
  from outside the group is seated for the cycle (13, 15); a step
  refused in its bracket gives back the check-out it took and says
  what state the document is in (16); Word's lock said plainly (14);
  hand-over messages that send themselves, never to yourself (18); a
  version's comment under its row (N2); terms read by id and an exact
  term filter (5); "Open in Word" for tracked changes (17); a PDF
  opening on page 1 (11) and, in the hosted app, read through the
  connector into the preview frame (N4).
  **R2, the year change:** Settings → Priorities → "Change for <next
  year>…" — each pillar and sub-pillar Continues, Becomes or Ends,
  with merges, new rows and what would be lost said before the save
  (1); the Follows select and the from-a-year questions gone from the
  list; "Extend to <year>" on a priority past its planned end, and the
  form's two sub-pillar fixes (23); the cursor in an added row (2).
  **R3, the Issues desk:** one status list with Partially resolved,
  Deferred and Not a software issue, and "Done" reading "Resolved";
  Deferred and Not a software issue ask for a message; Export to CSV;
  Import answers… with a preview, an apply that changes nothing the
  second time, and one Teams card per person (N1).
  **Tested on dev by Ben:** every tranche's test walk — tranche 2
  (2026-11-25), tranche 3 (2026-11-25), tranche 4 (2026-11-26, one
  fix), R1 (seven pass), R2 (all eight), R3 (five pass).
  **Released unseen running, to UAT:** reviewer seats (R1: no second
  account on dev; UAT-DOC-103…108 hold the cases) and one Teams card
  per person (R3: UAT-ISS-009). Never run anywhere: a year-change save
  that stops part-way, Extend into a year with no sub-pillars, Stop
  during an import, and Cancel revision with two approved versions.
  **Unexplained and still open:** report 1's own fault (a 2027 view
  with no pillar row, not reproduced) and why Approve failed on the
  edit request of report 16.
- **2026-12-06 — released as v0.103.1** (app-only, no schema;
  Utilities unchanged). **The 2026-12-06 issue round**, two reports
  filed against v0.102.1 in production (`issue-review-2026-12-06.md`,
  two tranches, each walked item by item; closed with
  `issue-resolutions-2026-12-06.csv`, read clean by the app's own
  import reader). **Production:** install the app, then "Lock every
  older build" — an older bundle still fails on a `#` or a `?`. Then
  run "Test write access" once, approve the stuck request on
  MP SW 3101, and have an owner answer a request from a document's
  popup on a desktop and a phone. **Tell the sites:** any character
  can be typed in a reason or a comment again; a document made from a
  template now carries its own Created and Created by (before, the
  template's).
  **Issue 1 — approving an edit request failed:** text was written
  into the address of a request to SharePoint with only its
  apostrophes made safe, so a `#` cut the address short and a `?`
  began its query. Twelve places did it: every check-in and approval
  comment, every file and folder name. Now ONE rule
  (`shared/sp/address.ts` `spAddr`), held by `tools/address-gate.mjs`.
  Measured through the connector before anything was chosen
  (`docs/addressProbe.ts`, at the end of "Test write access"): a
  comment cannot ride in an address at all, so it goes in the request
  BODY; three older calls decode a name twice, so they were replaced
  by `AddUsingPath` and `CopyFileByPath`. A refusal now reads in
  words (`spErrorText`, `compactReply`). Found on the way: a refused
  approval falls back to a publish that records no comment, so an
  approval comment with a `#` had been published and lost silently.
  **Issue 2 — a request answered in the document's popup:** the
  message that announces a request links to the document, and the
  document offered no way to answer it. A card for each waiting
  request now sits in the popup's decision area, for the document's
  owners and document admins, and leads while it waits. One rule for
  who answers and what the card says (`docs/requestsModel.ts`), one
  set of answers shared with Document tasks (`letReviewerIn`,
  `openApproveFor`, `openDeclineFor`).
  **Tested on dev by Ben:** the probe twice; tranche 1, nine of ten
  walk tests; tranche 2, one test. **Released with these unseen:**
  the reported scenario itself and everything about the request card
  in the running app — dev has no second account to raise a request.
  Both reports are Partially resolved until production shows them.
  **Left open:** the publish fallback that drops a comment; Add
  document still removes `# % &` from a new name, and an upload still
  turns "%2B" into "+" (backlog).
- **2026-12-14 — released as v0.105.0** (app-only, no schema;
  Utilities unchanged). **The 2026-12-13 issue round**, 10 reports
  filed against v0.104.0 in production (`issue-review-2026-12-13.md`,
  six tranches, each walked item by item and test-walked on dev: four
  of four, five of five, two of two, one of one, two of two, four of
  four; closed with `issue-resolutions-2026-12-13.csv`). Reviewed,
  planned, built and released in one day. Three observed items raised
  by Ben were built with it (O1 the Improvement tab on all years, O2
  the waiting priorities as a row of the decision zone, O3 the
  previous year in every chooser), and three things were found in the
  walks and decided there: stored pictures repaired on read, an
  initiative's start year, the Improvement tab's copy of the org
  menu. Two of the nine built reports were older regressions found by
  replay, not v0.104.0's: downloads since v0.85.0, the links card's
  working folder since v0.96.0. **Production:** install the app,
  "Lock every older build". **Tell the sites:** a charter is edited
  on the board's Charter card ("Edit charter" from the priority);
  next year's matrix shows only what is planned into it, and "Extend
  to <year>" brings a priority across; years run from last year to
  ten ahead; Closed on a shared action asks and completes every part;
  a priority takes attachments; adding another organisation to an
  initiative proposes its priority there. **Report 16 of the
  2026-12-08 round is closed**: step two of the load is not built.
- **2026-12-15 — released as v0.106.0** (SOLUTION-CARRYING, four
  columns; Utilities unchanged). **Piece 1 of the cards proposal**
  (`cards-proposal-2026-12-15.md`): Ben's concept for a problem card, a
  cascaded messages card and a meeting Metrics card was reviewed
  against the code, fourteen questions answered one at a time, the
  proposal written, corrected (the shift rosters already existed; I
  had called them new) and approved; piece 1 walked in eight items and
  built in stages 0, 1, 2, 3, 4a, 4b, 4c and 4d, each pushed to dev and
  test-walked. Reviewed, built and released in one day. Decided in the
  walks: a team sits under an area always; a team's leader is an owner;
  everyone reads the site's pattern; membership is the fact; start
  clean; a clean break for hand-set crews; a place with no team is
  allowed and shown; the level is called "Team" (Ben, over my "Crew").
  Raised by Ben in the test walks and built: the roster grid's layout;
  the teams on a roster attending by one tick (O-4c). Found on the way
  and closed: the settings strip re-wrapping two tabs every 150 ms
  (since v0.91.0), and renames not reaching a meeting's settings.
  **Production:** import the solution FIRST, install the app, "Lock
  every older build", then per site: teams, their rosters, their
  people. **Tell the sites:** a rostered meeting now shows its site's
  roster, so its crew names may change; a person's team, set once in
  Users, decides which shifts' meetings are theirs; until someone is in
  a team they see every occurrence. Pieces 2 to 4 are not built.
- **2026-12-16 — released as v0.107.0** (SOLUTION-CARRYING: two
  tables, three columns; Utilities unchanged). **Pieces 2, 3 and 4 of
  the cards proposal** (`cards-proposal-2026-12-15.md`), cut as one
  release at Ben's word ("Release once piece 4 is finished"). Piece 2,
  the Metrics card on a meeting board, walked in three items and
  test-walked three of three. Piece 3, problems, walked in eight items
  and built in stages A to E, test-walked three, four, three, three and
  three. Piece 4, cascaded messages, walked in eight items and built in
  stages A to E, test-walked three, three, two (one to production),
  two and two. Decided by Ben in the walks, several against my
  recommendation: a problem is open to anyone who can use its board,
  its order included; the Problems card keeps the paper board's table;
  on hold stands in the backlog; a message is open the same way; every
  organisation a message is sent to owes a sign-off; one cell that
  counts its branch, not dots; overdue for a rostered team once it has
  had a shift; everyone sees the whole thread; a first send opens on
  everyone; messages travel down only; the sign-off tick is the action
  card's circle, in the popup only; a thread entry is its writer's,
  and the message's own organisation deletes any. Raised by Ben in the
  test walks and built: O-3a to O-3i and O-4a to O-4g in the proposal.
  Mine to own: I told him no message was offered when a priority is
  proposed, when it is; I passed the card studio's "standard content"
  switch to two settings panels and greyed them; I built six popups
  whose footers scrolled away, against a rule the app already had;
  piece 3's columns went in without the architecture page.
  **Production:** import the solution FIRST, install the app, "Lock
  every older build" (an older build lists problems as initiatives),
  then Problem categories, the cards on the boards, and owners for
  teams and areas. **Owed in production:** piece 4 stage C test 2, and
  everything that needs a second person. The cards proposal is closed.
- **2026-12-09 — released as v0.104.0** (app-only, no schema;
  Utilities unchanged). **The 2026-12-08 issue round**, 17 reports
  filed against v0.103.1 in production (`issue-review-2026-12-08.md`,
  seven tranches, each walked item by item and test-walked on dev:
  five of five, four of four, twelve of twelve, eleven of eleven, six
  of six, four of four, three of three; closed with
  `issue-resolutions-2026-12-08.csv`, read clean by the app's own
  import reader). Planned as two releases, cut as ONE at Ben's word:
  by the last tranche everything stood on one tested build. Nine
  observed items raised by Ben in the test walks were built with it
  (O1 to O9). **Production:** install the app, "Lock every older
  build", then press "Convert measures" ONCE (held until now), then
  repeat the three timing tests and copy the load readout. **Tell the
  sites:** the priority popup is the one place to change a priority
  (no Edit form); a cascade can be taken back from the Cascade tab;
  the Gantt card is named "Initiatives Gantt"; a comment on an action
  can be sent with "Tell the others". **Partially resolved:** reports
  1, 2, 6, 16 and 17 (the close-out names what each waits for).
  **Unseen anywhere:** a "Tell the others" message arriving; a
  completed cascade's locked tick; the restore of a removed At risk;
  a star on an initiative under a priority the person does not
  manage. **A slip, recorded:** build 32 went to dev over the shell's
  size ceiling (pushed before the chunk report was read) and was
  replaced by build 33 before any test.
- **2026-12-06 — released as v0.103.0** (SCHEMA-CARRYING: one column,
  `ben_shortdescription` on `ben_ltkpriority`; Utilities changed — the
  four-digit year). **The 2026-12-02 issue round**, six reports filed
  against production (`issue-review-2026-12-02.md`, four tranches,
  each walked item by item and then tested by Ben on dev; closed with
  `issue-resolutions-2026-12-02.csv`, read clean by the app's own
  import reader). **Production:** import the managed solution FIRST —
  the new build names the new column on every priority save, and a
  save fails where the column does not exist; install both apps; then
  "Lock every older build" (an older bundle drops a view's "only"
  picks and its second and later Organisation picks when it saves the
  view). Then, for report 4, a site admin ticks the template types
  under Settings → Documents → Source file download.
  **Tell the sites:** the Modified filter's "Custom range" was
  answered as fixed in v0.77.0 and NEVER applied until this release —
  it does now, on Apply.
  **Issue 2 — menus cut off at the bottom of the window:** there was
  no standard for placing a popup; 29 places did it by hand. Now ONE
  placing rule (`shared/ui/placePopup.ts`: below, else above, else the
  roomier side with a scroll) and ONE shared menu (`app/src/menu.ts`:
  Escape, arrow keys, one open at a time), held by
  `tools/popup-gate.mjs`. **Issue 3 — a year could not be typed into a
  date filter:** the pane acted on the year 0002 and rebuilt the box;
  it now keeps the box and waits for a four-digit year, and every date
  box in both apps stops at four digits (`shared/ui/dateYear.ts`).
  **Issue 6 — the filter tree:** a tick now belongs to its own term
  (`filterModel.ts` `TermPick`, `ticksOf`, `picksOf`), a parent shows
  part-ticked, and "<Parent> only" asks for that level and no deeper;
  a saved view keeps these and every Organisation pick
  (`DocView.orgPicks`). **Issue 4 — the source file:** for document
  types an admin ticks, the viewer offers "Download file" for the
  published copy (`docs/sourceDownload.ts`, one rule for all five
  doors) — a recorded exception to "PDF version only" (2026-10-06,
  FR-DI-006/007). **Issue 1 — a priority's short description:** one
  paragraph of 300 characters, shown whole under the title on a tile;
  a Description switch beside Objectives, on by default, kept per
  person per organisation and carried by a copied link; the overview
  always shows it; the poster follows the switch; the executive
  summary does not show it. **Issue 5** (an Excel preview cut off):
  not software — the workbook's own page layout.
  **Tested on dev by Ben:** 26 walk tests across the four tranches,
  all passed; one fault found in them and fixed (a six-digit year).
  **Released with these unseen:** report 4's download in production
  (Partially resolved until the reporter has her template); Ben's
  test that SharePoint's PDF version honours a workbook's page layout
  (report 5, due before the release, still owed); the phone and the
  executive summary carry no description by decision — watch whether
  short titles lose meaning there (backlog).
- **2026-12-02 — released as v0.102.1** (app-only, no schema;
  Utilities unchanged). **The 2026-11-30 issue round**, three reports
  filed against v0.102.0 in production (`issue-review-2026-11-30.md`,
  closed with `issue-resolutions-2026-11-30.csv`, read clean by the
  app's own import reader). **Production:** install the app, then
  "Lock every older build" — an older bundle drops a view's set of
  libraries when it saves the view. **Tell the sites:** a saved view
  now reopens with exactly the libraries it was saved with; a view
  saved before today with several libraries ticked was stored as "all
  libraries" and stays so until it is opened, set and updated.
  **Issue 1 — a document would not open from the field interface**
  (a gateway error, when SharePoint was slow): the page re-read the
  document's whole row, every column, before opening it — a request
  the viewer never needed and the only one the Documents tab does not
  make. It now opens with the row in hand; a scanned document code
  alone makes a small read. A failed open reads in plain words
  (`docs/openWords.ts`). The message link and the re-open after
  "Replace content" ask for a register row's columns, not every
  column. **Issue 2 — a saved view reopened with every library
  ticked**: a view held one library or none; it now records the set
  (`views.ts` `DocView.libs`, `libsToSave`, `libsToOpen`), on a view,
  on its link and on a doc card built from it. **Issue 3** (find
  documents that link to old libraries): declined for LeanBoard at
  Ben's word — a separate agent in the production environment.
  **Tested on dev by Ben:** all three walk tests. **Released with the
  fault itself unseen:** issue 1's gateway error never occurred on dev
  (its libraries have few columns), so it is Partially resolved until
  production opens documents reliably. **To UAT:** a doc card
  following a view's set (UAT-DOC-135 step 6); the failure words
  (UAT-DOC-134 step 4). The push of this round's dev build failed
  three times over a slow connection before it landed — nothing was
  called testable until the output said so.
- **2026-11-30 — released as v0.102.0** (SCHEMA-CARRYING: the new
  table `ben_ltkdocinterface`; Utilities unchanged). **The field
  document interface**, all seven stages
  (`field-interface-plan-2026-11-29.md` holds the review, Ben's
  answers, each stage's walk, the as-built record and his test walks),
  and **the 2026-11-29 issue round**, five reports
  (`issue-review-2026-11-29.md`, closed with
  `issue-resolutions-2026-11-29.csv`, read clean by the app's own
  import reader).
  **Production, in this order:** import the managed solution FIRST
  (the table is additive and starts empty); install the app; "Lock
  every older build" — an older bundle drops a shared view's site
  when it saves the list, turning a site's view into a company view.
  Nothing else to run. Then, when wanted: a super admin moves today's
  shared views from "Company views" to the sites they belong to
  (Settings → Document interfaces → Saved views → ⋮ → Move to…).
  **Tell the sites before it lands:** document controllers do not
  build field interfaces (site admins and super admins do); a
  controller with no site on their person row can no longer save a
  shared view; "Site views" in Documents now reads the site's own
  name, and every shared view saved before today sits under "Company
  views"; a document's "Share document…" QR code now carries the
  environment id Microsoft requires — codes printed before today
  should be printed again; dates in a field interface read dd-MMM-yy.
  **The field interface:** a page for frontline people opened by a
  link or a QR code — up to three steps of tiles, then a list of
  approved documents in the register's own table format; "My
  favourites"; a document's menu (favourites, Copy link, Flag for
  review); the page's menu (link and code for the place, Report a
  problem); search; "All" and "Other"; the last lists kept on the
  device. **The builder:** Settings → Document interfaces, for site
  admins and super admins — the list in the admin's own order, New
  from a template that ticks only values holding approved documents,
  a form beside the real page as a live preview, Check with one date
  kept, links and QR codes for any place with a picture to print.
  **Saved views by site** (stage 5): a shared view belongs to a site
  or to the whole company; "Saved views" in the same Settings tab.
  **Stage 6:** "Field interfaces…" in the Documents menu (a button
  under the filters on a phone); a rename in the term manager re-saves
  the interfaces that use the set. **Stage 7:** "Scan QR code" on the
  field page, with **LeanBoard's first third-party code** —
  `app/src/vendor/qr`, `qr` 0.7.2 by Paul Miller, MIT, two files
  copied as published and checked against npm's checksum; the licence
  ships in the package as `third-party-licenses.txt`. **QR codes now
  carry the Power Apps mobile link** (`ms-apps:` with the environment
  id and `restartApp=true`), so a phone's own camera opens the app and
  not the browser. **Favourites show their column values**, in
  Documents and in the field interface.
  **The issue round:** a person whose mail address differs from their
  sign-in name is recognised as owner, approver, reviewer and editor,
  can be sent a Teams chat, and is written into SharePoint by the
  login it knows them by (`identity.ts`, `logins.ts`; issues 2, 3, 4);
  the link in a message opens its document, through one holder for
  every launch link (`links.ts` `launchHolder`; issues 5 and 1); a
  Teams refusal reads in plain words and is said once; the access
  diagnostic always finishes.
  **Tested on dev by Ben:** stage 4 (nine tests), stage 5 (three of
  four), stage 6 (the Documents entry), stage 7 on an iPhone in the
  Power Apps app (a place's code, a document's code, a foreign code,
  closing the scanner), and the message link (issue round tests 1 and
  2). **Released unseen running, to UAT:** what the other roles see
  of shared views (UAT-DOC-128); the term-manager rename (UAT-SET-028);
  the scanner on a laptop, a refused camera, a view or board code
  (UAT-DOC-130); a code scanned with the phone's OWN camera, cold and
  with LeanBoard open — whether `restartApp` moves a running code app
  is unproven (UAT-DOC-131); favourites with their columns
  (UAT-DOC-015, UAT-DOC-127 step 3) and the field page's bar, neither
  confirmed by Ben after the fix; ALL of issue-round cluster A and the
  SharePoint login fix (UAT-DOC-132 — it needs a person whose mail
  address differs from their sign-in name, which dev does not have);
  a Teams refusal in words (UAT-DOC-133 step 7); the access diagnostic
  (UAT-SET-029). Issues 2, 3 and 4 are therefore **Partially
  resolved** in the resolution file, not Resolved. **Not built, at
  Ben's word:** levelling interfaces after a rename made by the
  Organisation or Process syncs (Check finds it); grouped tiles; a
  PDF sign.
- **2026-11-28 — released as v0.101.0** (app-only, no schema;
  Utilities unchanged). The second release of the 2026-11-25 issue
  round — **R4, R5 and R6** (`issue-review-2026-11-25.md`) — and
  **tranches 5, 6 and 7 of the backlog programme**
  (`backlog-programme-2026-11-22.md`), which closed on the same day
  with tranche 8 building nothing. Each document holds the walk with
  Ben, the as-built record and his test walks. The round's close-out
  file, `issue-resolutions-2026-11-25.csv` (all 30 reports, read clean
  by the app's own import reader), was written with this release.
  **Production, in this order:** install the app; Settings →
  Priorities → "Convert measures" once (a super admin); "Lock every
  older build" — an older bundle misreads a priority's one list of
  measures and drops it when it saves the priority, saves an action
  without levelling its status with its PDCA state, and drops a
  person's saved Documents columns when it saves their preferences.
  **Tell the sites before it lands:** a card at Do that was never
  dragged into Doing now reads Plan; a new action starts at Plan;
  meeting boards read To do, Doing, Done; a department's page lists a
  shared priority's initiatives only once they name the department in
  "Also shown in"; an existing Document health card whose pasted view
  carries words, people or dates now narrows by them.
  **R4, controller tools:** Change properties on a filtered or ticked
  set, with a preview and a report (N3); Rename and Correct effective
  date (28); approving on behalf, with evidence (12); Document tasks
  as a large panel with quick actions (10). **R5, boards and
  priorities:** the kanban column follows the PDCA state, with a "By
  PDCA state" view and the grouping select on the Gantt (21); a
  department's part of a shared priority (22); one list of measures
  on a priority, four at most, eight metrics on an initiative (20).
  **R6, the Documents screen:** a person's saved columns (4, 26);
  Library in the chooser (25); the Libraries card folds (9); the
  Filters pane as tall as the window, larger arrows (8, 6).
  **Tranche 5:** one search-picker builder (`shared/ui/typeAhead.ts`)
  and the people and other searches moved onto it; organisation owners
  through the app's one owner picker; the ingestion grid's editor keys
  (report 3). **Tranche 6:** the board's doc cards level with the
  register through shared feed rules (`docs/viewFeed.ts`); SQDPC and
  the risk matrix fit a phone's board list and Fishbone reads as a
  list there; a capture card's row typed into the table. **Tranche
  7:** a KPI card on its own as good / bad or a status picklist.
  **Tested on dev by Ben:** R4 (six of seven), R5 (all six), R6 (three
  of four), tranche 5 (six of seven), tranche 6 (the add row), tranche
  7 (E15). **Released unseen running, to UAT:** approving on behalf
  (UAT-DOC-114), the Filters pane (UAT-DOC-119), the Users directory
  search (UAT-SET-020), the doc cards (UAT-DOC-124), SQDPC and the
  risk matrix on a phone (UAT-RIT-020), Fishbone's list (UAT-RIT-021)
  — with reviewer seats and one Teams card per person still owed from
  v0.100.0. **Held:** report 24 (the trend chart's minimum span; Ben
  to talk to Sue). **Still owed by hand:** the BSL process-tree repair
  and re-tagging (report 5), now that Change properties exists.
- **2026-11-23 — released as v0.99.0** (app-only, no schema; Utilities
  unchanged). Tranche 1 of the backlog programme
  (`backlog-programme-2026-11-22.md`, thirteen small fixes) and tranche
  1A, the 2026-11-23 issue export (`issues-plan-2026-11-23.md`, ten
  items in Documents). Both documents hold the walk with Ben, the
  as-built record and his test walks. AFTER the release reaches an
  environment: "Lock every older build" — an older bundle shows a
  UAT-only library to everyone and DROPS the tick when it saves a
  library's settings.
  **Tested on dev by Ben:** tranche 1 except C4 and F7; of 1A the
  Teams topic, Replace content, Cancel revision, image picking, Link a
  document, Superseded by and the rendition field. **Released unseen
  running:** C4 (required fields on the Documents forms — Ben tests in
  production), F7 (the throttle retry, cannot be forced), and 1A's
  Review complete, held check-out, UAT-only libraries and controller
  site scope (UAT: UAT-DOC-035/036, 031, 101, 102).
  **Tranche 1.** The kanban column reads "Endorse" and the flagged
  state "Support needed"; a dialog relays Escape to the focused field
  (`ESCAPE_RELAY`, `onEscape`); the flag's colour follows the status
  settings (`app/src/flagColour.ts`); card entry dialogs ask Who and
  Due only once the Action has words and hold their primary button
  (`buildActionForm` `optional`, `holdEntryDialog`); the Documents
  forms mark required fields with the red asterisk and hold Add / Save
  (`requiredMark`, `stillNeeded` — this REPLACES the 2026-10-26 choice
  of an enabled button that scrolled to the missing field); closed
  ingestion tasks leave the panel; every SharePoint call of a run
  retries a throttle (`retryThrottled`); a term column keeps its ids
  (`<col>#termid`) so a renamed term reads by its current name; metric
  read windows (`improvement/readWindow.ts`), one batched read for a
  priority's own metrics, and a stale metric's chart that ends at its
  last reading (`chartWindow`).
  **Tranche 1A.** The Teams chat topic turns the colon into a dash
  (`chatTopic` — the 2026-10-26 fix had removed the wrong character);
  an Office file's landed size is accepted within 10% or 256 KB
  (`docs/landedCheck.ts`); a finished reviewer sees "✓ You completed
  your review on <date>" and who is outstanding, "Submit for approval"
  an outline button until every review is in (`reviewProgress`); the
  restored version's card reads the cancel's words from the version,
  the file's check-in comment or the approval comment, and the
  abandoned drafts read "cancelled" (`fillVersionComments`,
  `headReading`); a held check-out is "Checked out to <name>"; the
  image pickers refuse HEIC by name (`app/src/imagePick.ts`); ONE
  document search, a type-ahead, for Link a document and Superseded by
  (`docs/docSearch.ts`, `docSearchModel.ts`; relationship first); the
  PDF rendition folder field is gone; a library can be "UAT only" —
  shown to super admins and people on a running UAT run, its links
  hidden from everyone else and kept through their saves
  (`docs/uatLibraries.ts`, applied in `docsConfig()`); a document
  controller with a site on their person row sees their site's flags,
  access requests, ingestion tasks and health report, plus anything
  with no site (`docs/siteScope.ts`). Both of the last two are what the
  app shows; SharePoint's permissions are unchanged. Each lifecycle
  command that demands a comment asks its own question
  (`LifecycleCommandDef.reasonPrompt`).
- **2026-11-22 — released as v0.98.0** (app-only, no schema; Utilities
  unchanged). Ingestion run hardening —
  `docs/ingestion-run-hardening-plan-2026-11-22.md` holds the three
  gaps, Ben's decisions and "As built". **RELEASED WITHOUT BEING SEEN
  RUNNING:** the harness cannot reach SharePoint, and Ben cut the
  release before the dev checks (UAT-DOC-095, 096, 097) — run 095 on a
  test task before trusting it with a real batch. AFTER the release
  reaches an environment: "Lock every older build" — an older bundle
  writes no heartbeat and no start mark, so its run reads as
  interrupted to a newer build after three minutes.
  **A run claims its task.** It pushes a `started` entry (who, when)
  onto the log, writes Running, waits two seconds and reads the row
  back; if the last mark is not its own it stands down
  (`docs/ingestionRun.ts` `startedEntry`, `claimHeld`). It checks for
  a live run before the confirmation and again after it.
  **Outcomes are saved as they happen.** One saver (`runSaver`): one
  save in flight, a three-second floor, the last state always sent, a
  failed save said and retried. It writes `ben_status` and
  `ben_logjson` only (`saveIngestionRun`), the log trimmed to its
  column (`trimLog`: reasons cut at 300, superseded outcomes first).
  Before this a refusal reached Dataverse only with the next moved
  file, the whole row was saved per moved file, and a failed save was
  swallowed.
  **Live or interrupted.** The saver beats every 30 s, so the row's own
  `modifiedon` is the heartbeat (`IngestionTask.modifiedOn`;
  `runStamp` falls back to the newest time in the log). `runState`:
  Running and written within 3 minutes is live; a stamp SEEN to move
  is trusted over the PC's clock; a doubtful one is watched 40 s.
  Someone else's live run: "◐ Running — <name>", a line under the hint,
  the sheet read-only and refreshing as the run saves. Interrupted:
  "The last run stopped before it finished…" and Run offered. The
  Document-tasks pill follows (`readsRunning`).
  **Nothing is added or changed during a run** (Ben: an assignee cannot
  add new files): Open folder and every edit control are `inert` for
  the runner and for anyone else. SharePoint itself still takes a file
  dropped into the folder; it is not ingested and the run's last line
  counts it. End task, and the editor's Save and Cancel task, refuse
  during a live run.
  **A run always ends.** A step that throws refuses its own file; the
  run sits in `try / finally` and returns the task to Open.
  **Leftover copies.** Before the confirmation the run looks in the
  destination and names files that already have a copy there (up to
  40 asked for one by one, more by listing the top folder).
- **2026-11-19 — released as v0.97.0** (app-only, no schema; Utilities
  unchanged). The priorities proposal of 2026-11-18 — a review of five
  proposed features, Ben's fifteen decisions, the design, "As built" by
  tranche and his twelve-check test walk on dev are all in
  `docs/priorities-proposal-2026-11-18.md`. AFTER the release reaches
  an environment: Settings → the release policy → "Lock every older
  build" — an older bundle reads the new action key as an unknown
  board, and drops a priority's own metrics when it saves that priority.
  **Objectives on the tile.** A priority's objectives are charts inside
  its tile, titled by the objective's words, with NO number beside any
  sparkline (`improvement/initiativeRow.ts` `metricTile`,
  `objectiveCharts`); an "Objectives" switch on the bar shows or hides
  them; the Objectives row and the "Priority only view" are retired.
  **The decision zone.** Under the priorities: "Proposed", "Cascaded to
  you" and "Unplaced", each a row of dashed tiles in the sub-pillar it
  would land in; ONE chip, "N awaiting a decision"; a cascade is
  answered in the priority's own popup (Decline…, Hold…, Accept &
  customise…, one solid Accept) and the pop-up list is gone
  (`priorities/model.ts` `waitingAt`, `orphansOf`; `lifecycle.ts`
  `decideCascade`). "Place under…" places an orphan from the year in
  view. A message is OFFERED after each step, never sent by itself
  (`priorities/stepMessage.ts`; `actions/message.ts` `openMessagePanel`).
  **Sub-pillar by year.** The priority form asks for the sub-pillar year
  by year, only where the choice cannot carry
  (`subPillarPlan`, `followCandidates`); Settings lets a sub-pillar
  that starts in a year FOLLOW one that ended, and its priorities carry
  over unasked. Required fields carry the red asterisk and Save waits.
  **Actions on a priority.** An action raised on the priority itself, by
  the people who manage the org it is raised at: an outline "Add action"
  in the popup, "Add action…" on the tile's ⋮ (an adopted tile gets a ⋮
  for it), "This priority" first in the Actions tab's "Linked to"
  select. Keyed `priority:<id>@<org mark>` in `ben_instanceid`
  (`shared/schema/actionLinks.ts` `priorityKey`), so an adopted
  priority's action shows only at the org that raised it and does not
  roll up. A late one makes the priority off track
  (`improvement/status.ts` `priorityStatus(states, own)`); the tile
  carries NO count (Ben, 2026-11-19) — the edge and the circles'
  tooltip do. The Actions tab and the Gantt lead with "This priority"
  (`ActionSection.first`, `GanttOpts.extraGroup`); the summary row
  shows "Priority actions" circles; Complete / Archive say how many are
  still open and leave them open; the hub names the group "Priority ·
  <statement>".
  **Metrics on a priority.** Up to eight metrics of its own, stored as
  `{ own }` entries ahead of the picks in `ben_objectivesjson`
  (`parseOwnMetrics`, `objectivesJson`), readings in `ben_ltkcardseries`
  at board `"priority"`, card `<priorityId>/<metricKey>`
  (`ownSeriesCard`; a tree metric reads the driver's series). The
  popup's tab is "Objectives", always: "This priority" with the metric
  editor rows and each metric's FULL TREND — the Metrics card's chart
  grid over a `source` (`mountMetricsCard`, `priorities/ownMetricsTab.ts`)
  with "Update values" in the chart's title strip — then the primary's
  metrics card or the tick list. The owning org's managers edit;
  everyone else reads. They lead wherever objectives show
  (`objectiveValues` is additive) and one off plan makes the priority
  off track. One value rule now, `metricValueOf`.
  **Fixed on the way.** A form field hidden by its form really hides
  (`.app-field[hidden]` — the metric form's Options showed for every
  tracking); the metric form marks Name required; a value driver's
  readings are read in date order (`store/seriesMap.ts` `sortPoints`),
  so a week filled in late cannot become a metric's value.
  **Harness.** The real Priorities page runs on an in-memory Dataverse
  (`harness/priorities.html`, `dataverseStub.ts`, `appStub.ts`).
  **Unproven.** What a person who does not manage the site sees on a
  priority's actions and on an adopted priority's metrics (Ben manages
  both orgs on dev). Phone and the executive summary's last step keep
  the old cascade list. Metrics follow-ups: `docs/backlog.md`,
  "Metrics — open items".
- **2026-11-18 — released as v0.96.0** (app-only, no schema; Utilities
  unchanged). The review of the full 2026-11-17 issues export (45
  reports) and what came of it the same day —
  `docs/issues-plan-2026-11-18.md` holds the status of every report,
  Ben's decisions and "As built" by tranche. AFTER the release reaches
  an environment: Settings → the release policy → "Lock every older
  build" — an older bundle shows a capture card's person cell as raw
  text and spoils one it edits.
  **Documents.** The register no longer stops at its first 20 on a tall
  window (`listView.ts`, `docsTiles.ts` watch the sentinel afresh as a
  load ends). The duplicate document-id check STOPS when it cannot be
  made (`documentIdInUse` throws `DocIdUnchecked`; a refusal used to
  read as "no clash") — a library the person may not read is skipped;
  index the Document ID column. Default filters is a tick tree of
  companies with their sites, the member's own site always leads, and
  a mapped company is not folded over it (`filterModel.ts`:
  `defaultFilterRows`, `defaultBranchRoots`, `firstVisitFolds`). A
  short filter vocabulary gets "Show all n"; the Filters pane waits
  for the person's profile.
  **Initiatives and cards.** Canvas rows are sized by their own
  content (`minmax(60px, auto)` — one long field made every row tall);
  a tile's canvas scale is searched for and never under 0.75
  (`CanvasCard/fit.ts`); labels wrap in a reading canvas. A card
  switch on an `init-` board reads the initiative's row, settings and
  template once, beside the card's own reads, the primary priority as
  one row and only when shown (`improvement/binding.ts`
  `initiativeContext` / `initiativeCardSide`,
  `store/priorities.priorityStatement`). The owner / role pickers keep
  one height, so the dialog no longer moves under the pointer.
  **Actions.** A tile's kanban clamps to three lines and ends a full
  column "+N more" (`ActionBoard/tileFit.ts`); tiles stay inert. "By
  person" is a third kanban grouping — a card setting and a per-person
  select — where a drag reassigns a one-person action and a shared one
  is refused; the Gantt follows (`ActionBoard/personGroup.ts`,
  `kanbanGroupOf`). Who and Support are ONE search
  (`peopleSearchBox`; `shared/ui/personTypeAhead.ts`). Cascaded people
  are boxes in the same grid; the cascade goes two levels at most
  (`reports(leader, 1 | 2)`), and a depth stop is no longer "answered
  only in part" (`walkReports` returns `capped`). A NEW action needs
  its Action, a person and a due date: a red asterisk on each label
  and Raise / Save disabled until then (`checkRequired`, `missing`);
  existing actions are not held to it.
  **Capture cards.** A "Person" column type, one or several, kept
  with identity as "<whoId>|<name>" strings in a string array — a
  shape an older build keeps when it saves the row.
  **Settings → Issues** reads newest first under any ranked issues
  (`issues/queueOrder.ts`).
  UAT: IMP-010, IMP-011, ACT-011, ACT-012, RIT-013, RIT-014, ISS-002,
  DOC-094 added; ACT-006, ACT-009, DOC-026, DOC-076, DOC-093, IMP-006
  extended. Ben's walk on dev passed the charter, the tile, the speed,
  By person, the shared search, the cascade and "Show all"; not seen
  by anyone in a browser: the Default filters tree. Not built, by
  decision: naming guidance (1), the ID catalogue (3), previous-meeting
  Link card (31), prompts (32), owners landing on every status (23),
  the replayed work link (15).
- **2026-11-17 — released as v0.95.0** (SOLUTION-CARRYING: the new
  `ben_ltkattachment` table; `ben_doneat` and a widened
  `ben_assigneesjson` (10 000 → 100 000) on `ben_ltkaction`;
  `ben_lastupdateat` on `ben_ltkinitiative`; prod imports the managed
  solution before the app package). The executive summary scope and
  the 2026-11-17 issue export, 11 issues — built in one day in five
  tranches, then reshaped by Ben's walkthrough the same day;
  `docs/issues-plan-2026-11-17.md` holds his decisions, "As built" and
  "Changes from Ben's walkthrough". AFTER the release reaches an
  environment: Settings → the release policy → "Lock every older
  build" — an older bundle saves an action's people without the parts
  merge and can close a shared action before every part is done.
  **The status rule** (`improvement/status.ts`, pure): an initiative
  is on track, off track or flagged ("⚑ Support needed"); off track =
  a late action, no actions, any metric short of plan or outside its
  limits, or no status update for the recency window (35 days, set in
  Settings → Priorities → Status with the three colours); a new
  initiative has a grace for no actions and no update; a priority
  reads flagged > off track > on track. It replaces the RAG ratio rule
  and the strict / ratio toggle everywhere. ONE flag (the second level
  "escalated" reads as flagged); the recency clock is
  `ben_lastupdateat`, stamped as a status update is written and
  backfilled 25 rows a load.
  **The executive summary** (`priorities/walk.ts` rebuilt): pillars,
  priorities and initiatives with status, action circles, metric tiles
  and sparklines; remembered for the session; no automatic full screen.
  **ONE initiative row** (`improvement/initiativeRow.ts`) for the
  summary, the Improvement register and the priority popup: status in
  small caps above the name with its reasons behind an ⓘ, the PDCA
  stage pill, action circles under captions, the primary a heavy
  border and a star, ordered primary, support needed, off track, on
  track.
  **Shared actions** (`shared/schema/actions.ts`): up to 500 people on
  one action, each with a part and its own done date; "Cascade to
  team…" adds a leader's reports through a provider; a saved shared
  action lists its people as sign-off boxes; it closes ONLY when every
  part is done (`holdOpenUntilAllParts`, `tickPart` — the dialog, the
  boards' tick, a drop into Done and the store's write hold the same
  line; this reverses the plan's "anyone who can edit may close for
  all"); two savers' parts merge at the write (`mergeParts`);
  Duplicate…; a message about an action from the dialog; "Recently
  completed" (7 days, `ben_doneat`) with "Show all completed".
  **The action dialog**: "⚑ Flag for support" in the title row,
  Message / Duplicate / Cancel behind a ⋮ menu, Confidential on the
  dates' row, a right side that folds to a rail.
  **Attachments & links** on initiatives and actions (one table,
  files to 30 MB or a link; the register's type chips).
  **Document filters**: Status, Document type, Process area first;
  featured terms per department with a site fallback (★ in Settings →
  Documents); a tree for a deep vocabulary.
  UAT: PRI-012/013, IMP-007 → 009, SET-015, ACT-008 → 010, DOC-093
  added; PRI-001/002/006, IMP-003, RIT-009, ACT-007 reworded. 1192 app
  tests. Ben walked 12 checks on dev: nine passed; owners in the popup,
  Cascade to team against a real reporting line and the document
  filters were skipped and are still his to check. The Documents filter
  tree and the ★ editor were never seen in a browser.
- **2026-11-16 — released as v0.94.0** (SOLUTION-CARRYING: four
  additive columns — `ben_supportersjson` on `ben_ltkaction`,
  `ben_objectivesjson` and `ben_placementsjson` on `ben_ltkpriority`,
  `ben_succeedsid` on `ben_ltkpillar`; prod imports the managed
  solution before the app package). Built in the terminal session over
  one day; `docs/issues-plan-2026-11-16.md` holds Ben's decisions and an
  "As built" section. AFTER the release reaches an environment: Settings
  → the release policy → "Lock every older build" — a bundle from before
  it reads the new priority status "proposed" as "active".
  **Due-date moves, one rule** (48f5828): `shared/schema/reschedule.ts`
  (`dueMove` none / record / ask) applied by the action dialog and the
  Gantt alike — every move of an existing due date is recorded, a move
  LATER asks why on an initiative's action, or on every action when the
  organisation's policy says so; Settings → Improvement → "Due date
  changes" holds the policy and ONE reasons list (`reschedule` in the
  improvement settings JSON); the dialog lists the moves, cards carry
  "↷ n". The action card's "Reschedule reasons" setting is retired.
  **Settings**: no empty card above a tab's first section (5a4ee52 — the
  section strip carded the loading spinner).
  **The 2026-11-16 issue tranche, 13 issues** — boards (0198d55):
  initiative boards ignore the per-browser Live switch (`liveWanted`),
  a charter filled from the header is not "empty" (`boundContent`).
  Actions (c9bff91): a comment's author edits or deletes it for 24
  hours (`canEditComment`; ids and times on comments; `mergeComments`
  at the store's write, so two savers no longer lose one side's);
  supporters on an action (named, seen under "Supporting", owing no
  part); the priority popup's Actions tab is the action card
  (`priorities/actionsTab.ts`; the card gained sections and an assignee
  filter). Priorities popup and screen (df1e7cb): `livePrimaryId` — an
  archived, unlinked or deleted primary initiative no longer drives a
  priority, a completed one keeps headlining; nothing claims the star
  any more, and without a primary the popup's Objectives tab picks
  metrics from the linked initiatives (`objectiveValues`); every owner
  named (`ownersLabel`); the site and the year are the session's,
  shared by Priorities and Improvement (`sessionView.ts`). Priority
  model (9156309): proposed priorities (`canApproveAt`,
  `countedDescendants`, a Proposed row, Accept / Decline, pulls by a
  non-approver wait in the queue); pillars per year (`pillarIdIn`,
  `moveFrom`, the Settings year view, from-year renames and moves
  through a successor row, ended-not-deleted, a past year as a record);
  ONE directory road for every people picker, admins only
  (`people/directoryAdd.ts`). Then (ef80479): an accepted priority can
  go back to proposed (`moveBackToProposed`, owner and admins).
  **The action dialog** (03b525c → e9f3dd5): two columns where the
  dialog is wide enough (940px, a container query), one on a phone; the
  participants' tick boxes kept at 44px with "Search everyone…" as the
  grid's first cell; "Linked to (optional)" on the right; Support one
  line until used; the due-date record one line that opens; ONE
  scroller. "Search everyone…", "Linked to" and the owner / role
  pickers' directory half are TYPE-AHEADS — a floating list with its
  own scroll, the directory searched by itself after a pause — and that
  is the standing pattern (`ui-standard.md` §2.x; the places still owed
  it are in the backlog). The priority form lost its read-only
  "Primary initiative" line (11da2b1). `data/get-token.mjs` retries
  through network timeouts. UAT: ACT-003 → 007, PRI-006 → 011, SET-012
  → 014, IMP-004 → 006 (166 cases). 1105 app tests. Verified on the
  harness where a harness reaches (the action dialog and card, the
  popup's Actions tab, the pickers); Priorities and Settings were not
  seen running — every hosted check is Ben's.
- **2026-11-12 — released as v0.93.0** (app-only, no schema change):
  two rounds from Ben, built in the terminal session.
  **Documents — a re-exposed library keeps its columns** (2026-11-11,
  e6f6824): a library dropped and exposed again showed raw internal
  column names in the details pane and blank register values. Cause:
  the library row's own `config.columns` snapshot saved empty or short
  (Save before the async field read landed, a failed read cached as
  `[]`, or an untick/re-tick in one session upserting onto the row and
  then deleting it). `docs/model.ts` gains `refreshLibraryColumns`,
  `sameColumnSet`, `paneLabels`, `columnHasStanding`;
  `levelWithSharePoint` in `docs/settingsTab.ts` runs at every Save and
  every open of Settings → Documents, and drift found on open arms Save
  and names the libraries out of step (how an already-damaged library
  heals). A failed or empty field read wipes nothing, is not cached,
  and `syncSiteDictionary(..., { incomplete })` prunes nothing.
  Mappings no exposed library carries are shelved (`SiteDictionary.
  dormant`) and restored when a library carrying them returns; "Kept
  for later" lists them with Forget. The details pane labels from the
  dictionary before the library snapshot. The diagnosis is from the
  code, not from dev data. UAT-DOC-092.
  **Action board** (2026-11-11, e6f6824): the tile kanban floors its
  columns at 120px, wraps the who/due line, keeps cards at their
  content height and shows "awaiting endorsement" as the glyph alone;
  "＋ Add action" sits at the right of the tools row on every view and
  in the all-complete state, nothing under the list. UAT-RIT-006 and
  UAT-RIT-009 reworded.
  **The Gantt's window** (2026-11-12, e4fe4ed): the actions card hands
  the Gantt a slot in its tools row (`GanttRenderer` ctx `toolbar`,
  `window`, `onWindow`; `mountGantt` `toolbarHost`/`window`/
  `onWindow`), so the range controls share the row with Add action; a
  container query on `.ltk-ab-tools-slot` (960px, 1070px with the
  assignee select) drops them under it on a narrow card and Add action
  keeps the top right. New pure module
  `app/src/improvement/ganttWindow.ts`: presets 2/4/8/13/26/52 weeks
  and All; day arithmetic in UTC day numbers (the old local-midnight
  milliseconds named the wrong day across a daylight-saving change);
  26w and 52w name months in the header and narrow their days to the
  plot (floor 2px a day) rather than scroll; All runs from the earliest
  start to the latest due date with today inside, capped at 1092 days;
  ‹ › move half a window in whole weeks, Today returns; a
  ResizeObserver refits the fitted windows. The editor keeps the range
  and position across its repaints, so an edit no longer snaps the
  chart back to four weeks. The Gantt card's `gxWeeks` setting gains
  26, 52 and all. UAT-RIT-012. 1015 app tests (14 in
  `ganttWindow.test.ts`). Verified on the harness
  (`app/harness/actionboard.html`); hosted checks are Ben's. Not
  built: a per-column card cap ("+N more") on the tile kanban.
- **2026-11-09 — released as v0.92.0** (SOLUTION-CARRYING for the
  Utilities app only, no schema change): Cadence "notice given"
  (`docs/cadence-current-state-plan-2026-11.md` "Tweaks (Ben,
  2026-11-09)") — the scan selects Graph's `createdDateTime` and
  `lastModifiedDateTime` (both roads) and reads `createdDateTime,start`
  off series masters; `utility/src/cadence/model.ts` gains
  `instantOf`/`toWall`/`hoursBefore` (Intl, offset re-checked once —
  tests run under TZ=Pacific/Auckland) and `SHORT_NOTICE_HOURS = 24`;
  `noticeHours` + `shortNotice` on every meeting (a one-off from its
  invite's created time, a moved occurrence from its last change, an
  ordinary occurrence null) and on every series (the master's creation
  to its first meeting ever, `firstStart`; null without the master);
  negative means added after it started. Review: grey/amber notice
  badges with the times in the tooltip, "moved, n h notice" on moved
  occurrences, a Short notice chip, a count line. Exports: `created`,
  `lastModified`, `noticeHours`, `shortNotice` on meetings; `created`,
  `firstStart`, `noticeHours`, `shortNotice` on series;
  `counts.shortNoticeMeetings`/`shortNoticeSeries`; a rule line and
  dictionary entries; the same Excel columns; confidential meetings
  keep them (timing). Email summary adds "n on short notice (under
  24 h)". Caveats: an organiser's own invite counts from the draft, a
  forwarded invite from its arrival, `lastModifiedDateTime` also moves
  on the person's own response. UAT: CAD-011 (CAD-009 body line
  updated); 26 Utilities tests. Built in the terminal session
  (c13d4dd). Prod imports the managed solution; the LeanBoard app is
  unchanged.
- **2026-11-06 — released as v0.91.0** (app-only, no schema change):
  the 2026-11-06 issue round (`docs/issues-plan-2026-11-06.md`), built in
  the LeanToolKitPCF Claude project and merged as PR #1. Priorities
  permissions — `canManageOrg` grants an org to its owner and the owner's
  directory direct reports (one Office 365 Users manager lookup;
  owner-only on failure) and guards priority edits, cascade acceptance,
  vision, health check and the new-initiative rule; initiatives link
  only to priorities at an org the person manages (existing upward
  links kept). Pull priorities — below company level "+ Priority" opens
  ONE Add priority dialog with a Pull from above | New priority
  segmented toggle (Pull by default; active priorities at orgs above,
  not sideways; Adopt as-is primary, Adopt & customise beside it;
  adopt-only below a site's customisation floor; company level goes
  straight to the form); adopted priorities get Customise and Drop,
  drop reason shown to the sender. View as honoured by Priorities,
  Improvement, the initiative form and the link rule (owned orgs still
  follow ownership). Focused-view title and tab strip capped to 1600 px
  with the card. SQDPC — a Definition per status code; the legend
  becomes a left rail once any definition exists (stacks under about
  560 px; PNG and SVG exports match). Cadence "Every N weeks" (2–12) by
  generalising the fortnightly parity in `shared/schema/recurrence.ts`.
  Boot asks the host up to three times (~17 s, spinner held), no demo
  data inside the player, a "Power Apps did not answer" card. Settings
  tabs cancel the previous tab's load. Weekly bucket math by calendar
  fields (`addDays`) after two tests went red on NZ daylight time. UAT:
  PRI-003–005, IMP-002, RIT-010, RIT-011, SET-010, SET-011. Release
  workflow fetches tags before the build (cloud clones had none, so the
  compiled UAT release list was once empty). 994 app tests. Open:
  confidential initiatives are visible by org ownership only — direct
  reports do not see them.
- **2026-11-05 — released as v0.90.0** (SOLUTION-CARRYING for the
  Utilities app only, no schema change): Cadence tweaks
  (`docs/cadence-current-state-plan-2026-11.md` "Tweaks") — the Office
  365 Users connector dropped (one connection, Outlook); the result
  EMAILED with the JSON and Excel attached (`SendEmailV2`,
  `utility/src/cadence/deliver.ts`, summary from the export document so
  masking is the files' own; Teams considered and dropped — a chat
  cannot carry a file without OneDrive); task links `utool=cadence` +
  `umonths` or fixed `ufrom`+`uto`, `usendto`, `unote` that open straight
  into a scan and offer "Send to <person>" after the review (the link
  never sends by itself; spent after the first mount, 20 s grace);
  hidden fields stay hidden; the review's summary tiles and the task
  banner heading removed. UAT: CAD-009, CAD-010. Prod imports the
  managed solution; the LeanBoard app is unchanged.
- **2026-11-03 — released as v0.89.0** (SOLUTION-CARRYING, no schema
  change): **LeanBoard Utilities**, the SECOND code app (`utility/`,
  its own `power.config.json`, Vite build and push gate, pushed with
  `--solutionName LeanToolKitData` so the release's managed export
  carries both apps) and its first tool **Cadence Current State**
  (`docs/cadence-current-state-plan-2026-11.md`, nine decisions): the
  signed-in person's own Outlook calendar for a chosen period (≤ 12
  months), read through the Outlook connector's Graph passthrough on
  `/me/calendar/calendarView` (Phase 0 probe: ONE combined `Prefer`
  header for zone + text bodies; `/me/calendarView` refused; typed
  `GetEventsCalendarViewV3` as the fallback), grouped by series,
  cancelled and declined dropped and counted, personal / private /
  confidential MASKED in the export (subject "Confidential", times and
  recurrence kept), bodies to text with join blocks stripped, JSON main
  export + Excel (the .xlsx writer moved to `shared/export/xlsx.ts`,
  real date-time cells; `docs/xlsx.ts` re-exports). Nothing stored
  server-side. Release workflow ships `LeanBoardUtilities_<tag>.zip` as
  the pac fallback; runbook section (solution, group share, DLP). UAT:
  `docs/uat/cadence.md` (8 cases, persona user), component `cadence`;
  `tools/uat-delta.mjs` reads `utility/src`. Prod imports the managed
  solution, then shares LeanBoard Utilities with its Entra security
  group.
- **2026-11-02 — released as v0.88.1** (app-only): the first release
  that can announce itself. Ben: "I never see the prompt that I am
  using a new version." The build's first step (`uat-compile`) rewrote
  the tracked `scripts.generated.json`, so `git describe --dirty` stamped
  every later-day build and EVERY CI release build `-dirty` (the v0.88.0
  package reads `v0.88.0-dirty`; production ran
  `v0.87.0-2-g818d497-dirty`), and a dirty build never records itself as
  current — the gate never fired. `app/tools/build-stamp.mjs` now
  computes the stamp (dirty only for tracked SOURCE changes, the
  generated file excluded); uat-compile dates its output by content;
  `npm run push` (`tools/push-gate.mjs`) refuses uncommitted source, a
  dirty stamp, or a dist that is not HEAD's. Also: ingestion grid ticks
  (group row, file, select-all) sync the other boxes in place instead
  of repainting, which had sent the person back to the top (Ellen
  Black's report); every other repaint restores the scroll offsets.
  UAT: DOC-090 step 3. `docs/release-gate-2026-10-31.md` "Found
  2026-11-02".
- **2026-11-01 — released as v0.88.0** (app-only): three production
  fixes. (1) `allWhere` follows the SDK's skip token (`READ_PAGE_SIZE`
  5000, `READ_ROWS_CAP` 50 000): the SDK returns 500 rows a page and the
  helper had taken the first page only, so production's roster showed
  500 of several thousand — and Ben's own row fell outside it, which
  is why he could not edit initiatives he had not created. (2) Admin
  over an initiative is ONE scoped rule (`adminScopeFor(role, site)` /
  `adminOver(i, scope)`: super admins everywhere, site admins over their
  own site's initiatives, case-blind on the site, alsoOrgs counted);
  every screen resolves the viewer's own row directly (`viewerPerson`)
  rather than from the roster list. (3) The Documents open no longer
  waits on standing (`docs/membership-roads-2026-11-01.md`): the gates
  read the config from the register's shared cache instead of a fresh
  Dataverse row; the last visit's controller/pool answer
  (`DocUiPrefs.standing`) paints the affordances at once while the live
  check confirms, and `whenStanding` re-runs the standing-bound surfaces
  if the live answer moves it (a live no replaces a remembered yes; only
  an outage keeps it); the first live load no longer waits on Graph.
  The membership probe (Access diagnostics → "Membership roads", timed:
  listing vs filter vs path, viewer and a non-member) measured the
  listing as one call and faster than the one-user filter query, whose
  eventual index could lag a fresh grant, and the path road's 404 as
  naming the group — so the gates keep listing. The Graph passthrough
  now carries custom headers; the timing readout names "controllers
  group". UAT: IMP-003, DOC-091, SET-009 new; improvement personas +
  siteadmin.
- **2026-11-01 — released as v0.87.0** (app-only): the 1600 px
  readability cap applies to the FOCUSED card only (`editorHost(parent,
  {capped})` → `.app-editor-host-capped`; R0 had put it on every editor
  host, so the hub, the wizards and the card studio were narrowed and
  centred on a wide monitor — Ben's screenshot); the Users register
  pages at 50 rows (`shared/schema/paging.ts`: `pageCount` /
  `pageSlice` / `pageLabel`; each row reads the directory once shown,
  so a long roster no longer fires hundreds of calls on open; the tab's
  three loads run side by side); the team-import walk cap rises from
  1500 to 3000 people. UAT: RIT-003 step 4, SET-008 new.
- **2026-11-01 — released as v0.86.0** (app-only): ingestion tasks
  with files in sub-folders (`docs/ingestion-subfolders-proposal-2026-11-01.md`,
  Ben's three decisions = the recommendations): the task lists every
  file under its folder through one recursive feed (`RenderQueryOpts.scope`,
  `FILES_CAP` 2000); the path shows read-only under the name; the name
  sort reads folder-then-name with a full-width group row per sub-folder
  (checkbox selects the group for Set for selected…, count, Open ↗);
  same-named files are held back before the run; a rename stays in the
  file's own folder; End task and Cancel task count files, not items;
  the landing stays flat. The sheet: Folder (locked) · Open (a locked
  HYPERLINK cell, `?web=1`) · Name on ingestion, then the columns —
  the workbook writer gained `lockedCols` (sheet protection with
  unlocked style twins) and link cells. UAT: DOC-063/067/068/087/088
  updated, DOC-090 new. Hosted: the recursive feed under
  `FolderServerRelativeUrl` confirmed on dev (Ben's screenshot).
- **2026-11-01 — released as v0.85.0** (SOLUTION-CARRYING:
  `ben_releasepolicy` on `ben_ltksitesettings`, `ben_lastbuild` on
  `ben_ltkpeople`): everything since v0.84.0. The release gate
  (`docs/release-gate-2026-10-31.md`: a clean newer build records
  itself as current at boot; a stale client is told at boot and
  bannered while running; a build below the site's minimum is gated
  once no leave guard holds; Settings → Branding → Version; Users
  "Last opened on …"; UAT-SET-006). Team import
  (`docs/team-import-proposal-2026-10-31.md`: Settings → Users "Import
  a site's team…" walks the site owners' reporting trees through the
  Office 365 Users connector, places people by department / area owner
  subtrees with an Entra label fallback, reviews in a table, one write
  pass then one access sync; UAT-SET-007). Card responsiveness R0–R4
  (`docs/card-responsiveness-review-2026-10-30.md`; UAT-RIT-003–008; R5
  after Ben's phone pass). Action-link fixes
  (`docs/action-link-review-2026-10-30.md`; UAT-ACT-001/002). The Action
  card: Show completed on every view, off by default; edit from the
  Gantt; Gantt lanes follow the kanban columns (UAT-RIT-009). The
  priority picker in the initiative form: the initiative's own org
  first, searchable, parents on request; a new initiative opens on the
  Improvement tab's scope (UAT-IMP-002); the Objectives row lists
  metrics only (UAT-PRI-001). The sub-pillar health chip: score only,
  right-aligned, never wraps, hollow after 90 days, opens the check,
  shown only through the kebab's "Health check scores" (default off,
  per person); Period left the kebab (UAT-HC-011, UAT-PRI-002).
  Cross-site process filters on Cadence and the value drivers
  (UAT-RIT-002, UAT-IMP-001); the ingestion sheet's guidance row, date
  validation and process-root fallback. Prod: import the managed
  solution FIRST; nothing else to do for the two columns.
- **2026-10-29 — released as v0.84.0** (SOLUTION-CARRYING: `ben_site`
  on `ben_ltkingestiontask`): an ingestion task may be constrained to
  one site (features-plan-2026-10-29 addendum; 3/3 passed) — the Site
  select in the task editor defaults to the creator's site ("Any site"
  keeps the whole sets; earlier tasks read as any); the Organisation
  unit and Process area editors in the grid popover, Set for selected,
  the task defaults and the sheet's Values columns offer that site's
  branches only (`FieldEditorOpts.termRoots`, `nodesUnderRoot`;
  `siteTermRoots` / `subtreeUnder` / `labelsOutsideRoot` in
  `ingestionModel.ts`); the run refuses a file tagged outside the site.
  UAT: DOC-062/063/067/087 updated.
- **2026-10-29 — released as v0.83.0** (SOLUTION-CARRYING: `ben_site`,
  `ben_centralnodeid` on `ben_ltkprocessnode`): the two 2026-10-29
  features (`docs/features-plan-2026-10-29.md`, every test passed).
  Feature 2 — the ingestion spreadsheet round trip: a dependency-free
  .xlsx writer / reader (`docs/xlsx.ts`: stored zip, inline strings,
  Excel list validations; native inflate to read), the Files / Values
  sheets and the strict way back (`docs/sheetRoundTrip.ts`), "Export
  sheet" (saved values only) and "Upload sheet…" into the DRAFT, and a
  CLEAR write (`AddFieldValue.clear`) the grid uses too. Feature 1 —
  site-owned process hierarchies: a site's tree has the site at its
  root; a site node soft-links to one central node (`centralOf`,
  inherited down the tree); the central hierarchy is the old type
  trees; local names and the site's process type retired;
  `processes/migrate.ts` clones a type for a site and re-points its
  rituals, initiatives and value drivers; Settings → Processes
  rewritten (site chips, Central hierarchy, the link dialog through
  `mountCentralPicker`, the starter); the Process area set mirrors
  site trees and strips the old synonyms; cross-site filters on the
  Improvement tab (company scope) and the register's Process area
  column. UAT: SET-003/004/005, DOC-063/072/087/088/089.
- **2026-10-29 — released as v0.82.0** (app-only): the 2026-10-28 issue
  round (`docs/issues-plan-2026-10-28.md`, 6 reports, 6/6 passed):
  ingestion's three editors ask for the status column again
  (`includeStatus: true`, import-gate rule D — v0.79's status-out-of-forms
  had emptied them); "End task…" wording; edit-access requests as cards
  in a 520 px Document tasks panel; the KPI trend chart on a TIME axis
  with cadence floors (daily 4 weeks, weekly 13, monthly 12 months,
  annually 5 years — `trendWindow` / `trendTickLabel` in
  `shared/schema/buckets.ts`); group membership managed in the app
  (`docs/groupMembers.ts`: Members… on both rows in Settings → Access
  control, "Owners & approvers group…" in the register kebab for
  controllers, a Document roles column in Settings → Users with
  Controller / Owner/approver toggles; a controller added becomes a
  member AND owner of the pool); `docs/uat/rituals.md` started.
- **2026-10-27 — released as v0.81.0** (app-only): site admins search
  the directory and add people into their own site (site fixed, role
  User) from Settings → People; `docs/uat/settings.md` UAT-SET-001.
- **2026-10-27 — released as v0.80.0** (app-only): the fourth
  2026-10-26 export (`docs/issues-plan-2026-10-26d.md`, 6 reports +
  the full UAT report, passed 6/6). BYTES CROSS THE CONNECTOR: the
  write probe measured Create file / Update file / Get file content
  with the body declared `format: "binary"` byte-exact and IN PLACE
  (`docs/replace-content-review-2026-10-27.md` — the 2026-08-03 verdict
  was the declaration's fault); Replace content writes the device file
  over the held document in place (record, properties, links, history
  kept), Add document uploads from the device (the staging folder
  second), both through the app's own drop-zone picker, the connector's
  100 MB ceiling refused up front. Also: site views' dead zone fixed
  and the title follows the scope on drift; Supersede names its
  successor as a link; the check-in comment tagged Required; "Export
  full report" for a UAT run (scripts, every result, issues with
  thread and attachments); Journey 13 end-to-end UAT cases DOC-082–085.
- **2026-10-26 — released as v0.79.0** (app-only): the third
  2026-10-26 export (`docs/issues-plan-2026-10-26c.md`, 10 reports +
  Ben's status-column item, passed 8/8 the same day). The approval
  status leaves the forms (Add writes Draft); reader-facing publishes
  go through the file's Approve(comment) road (`docs/publish.ts`) so
  the step's comment lands on the major, "published from v1.1" on the
  card, Settings warns on majors-only / versioning-off /
  moderation-off libraries; access requests derive from the Revision
  editors column (Kat's loop) and refuse a re-grant; flags to yourself
  say so, chat topics sanitised; notify panel "not sent yet" + Add a
  person; Cancel revision offered and refused by name; the check-in
  dialog says why the one-flow button is absent; controllers and super
  admins land on every status. The launch-link replay (Kat) dropped.
- **2026-10-26 — released as v0.78.0** (app-only): the second
  2026-10-26 export (`docs/issues-plan-2026-10-26b.md`, 7 reports +
  Ben's required-properties observation, passed 8/8 the same day).
  Required columns wear a "Required" tag; Add/Save click scrolls to
  the first missing field and names them; SharePoint's content-type
  required flag read and folded in (`libraryFields.ts`); the date
  model explained under Importance with a derived review-date row and
  the pane's cadence hint; whole term paths in the pane; change
  records one row each; a Back trail through linked documents; the
  single-line Linked documents column guarded and warned (deploy guide
  names the type); Message assignees as a dialog with a note; the
  tasks button counts with a spinner.
- **2026-10-26 — released as v0.77.0** (app-only): the 2026-10-26
  issue round (`docs/issues-plan-2026-10-26.md`, 14 reports from the
  DMS UAT run, passed by Ben 9/9 the same day). Folders pane paints
  level by level with the viewer's own branch walked first; custom
  Modified range on views; Status group under the approved-only
  default with "Show every status"; rows leaving the approved stage
  drop at once; Add document refuses library-required columns it
  cannot collect BEFORE creating (no checked-out orphan), says the
  document is a draft, speaks SharePoint's refusals in the app's own
  words, and checks the document id across every standards library
  (Edit properties too); "Document ID" caption and the versions line
  in the viewer; a view that fails to apply falls back to the plain
  register with the reason, labelled "✎ Rename" / "× Delete" with a
  confirm, the Views menu clamped to the viewport; the approve hint
  names the Revision editors column step; reporters withdraw their own
  open reports (status `withdrawn`). New `docs/uat/issues.md`.
- **2026-10-21 — released as v0.76.0** (SOLUTION-CARRYING:
  `ben_ltkhealthcheck` + `ben_healthchecks` on site settings): health
  checks (the entry below), passed by Ben 13/13 the same day with
  follow-ups folded in (sections on the body for the strip, named
  controls, three single-select forms with checkbox answers, drag /
  ▲▼ reorder, the app's spinner, light list reads, the title form,
  a compact org picker and the stacked-cascade select height), plus
  the ingestion grid fix R4 (fixed tracks, MoC not forced required,
  the MoC records cell).
- **2026-10-21 (after v0.75.1, dev; SCHEMA deployed to dev)**: HEALTH
  CHECKS (`docs/health-checks-proposal-2026-10.md`, 13 decisions with
  Ben): maturity checks on a sub-pillar at an org, an initiative, a
  meeting, an org level for documents — criteria (standard per module +
  site) with weighted options, a 0–5 score, comments, actions, a trend,
  drafts, a 7-day edit window, admin void; Settings → Health checks;
  entry points on boards, Priorities and the Documents kebab; the old
  initiative health check removed. Next release SOLUTION-CARRYING.
- **2026-10-20 — released as v0.75.1** (app-only): the residual round
  of 2026-10-19 (`docs/issues-plan-2026-10-19.md`, "Residual round"):
  Download in the viewer header (R1); Cancel revision through the
  check-out bracket, restored as the next major and published (R2);
  review dates read in the site's locale when the feed carries no ISO
  twin, in health and Review due, with a Review source CSV column (R3).
  All three passed by Ben the same day.
- **2026-10-19 — released as v0.75.0** (SOLUTION-CARRYING: `ben_ltkuatrun`
  + `ben_ltkuatresult`): UAT in the app, every test passed by Ben on dev
  the same day; follow-ups folded in: the tab scrolls in the hub, run
  instructions (`ben_description`). Detail in the next entry.
- **2026-10-19 (after v0.74.0, dev; SCHEMA deployed to dev)**: UAT in the
  app (`docs/uat-proposal-2026-10.md`, Ben's decisions: one result per
  tester, management in Settings, a Fail always raises an issue,
  Documents first): `ben_ltkuatrun` + `ben_ltkuatresult`; scripts as
  markdown under `docs/uat/` compiled by `tools/uat-compile.mjs` into
  `app/src/uat/scripts.generated.json` (per-case hash + last-change
  date, the release list); `uat/model.ts` pure + tested; Settings → UAT
  (new run: components with counts, scope "every case" / "changed since
  release", testers with personas; progress by persona and tester; fails;
  Close / Reopen / Re-run the fails / Edit people / Export PDF; a Teams
  card per assignee); the testers' UAT hub tab (shown to assignees of an
  open run; Pass / Fail… → the issue reporter prefilled with the case,
  the run and case in the issue's context / Blocked… / Skip / Take it
  back; Next untested); Settings → Issues filters by UAT run so a run's
  issues export together; `tools/uat-delta.mjs`; the Documents script —
  80 cases, 12 journeys, 7 personas.
- **2026-10-19 — released as v0.74.0** (SOLUTION-CARRYING: `ben_ltkdocflag`
  + the tag-proposal document columns): the whole 2026-10-18 issue
  round, tranches A–E below, every item passed by Ben on dev the same
  day. Follow-ups folded in during the pass: the primary-initiative star
  asks first and the priority popup survives the screen repaint; the
  overlay's reader row (flag chip + Flag for review) under the buttons
  with Suggest a tag beside the Tags property; owners read fresh before
  the flag card; a tag is written only on a document in revision (the
  waiting state "minted", "To tag at next revision"); the ingestion
  grid's "Flag for review" column. Parked: 16 translation, 24 document
  traveller.
- **2026-10-19 (after v0.73.2, dev)**: issue round tranche E — document
  flags (23, SCHEMA-CARRYING: `ben_ltkdocflag`, deployed to dev),
  every template card on a new board (29), the shared initiative row
  menu and a writable Metrics card in the priority popup (32), stage
  descriptions (36), the ‹ FY ▾ › year control (37), and issue
  messages to every reporter and follower, one card each (38).
- **2026-10-19 (after v0.73.2, dev)**: issue round tranche D — the
  owner-group guard and per-row fixes (8), the leavers digest (11),
  view rename / active / edited / site views (5, 6), the Management of
  change role (10), tag proposals with the controllers' queue, apply on
  approve and Suggest a tag (2, SCHEMA-CARRYING: four columns on
  `ben_ltktagproposal`), and the review round's Review complete action
  and warn-and-confirm gate (4).
- **2026-10-19 (after v0.73.2, dev)**: issue round tranche C — filters
  that reach every level (13), the organisation's own order in the
  pane and pills (12), folders that drill down with a resizable panel
  (17), linked documents shown in the register (3).
- **2026-10-19 (after v0.73.2, dev)**: issue round tranche B — the
  Version column (19), the permission-aware viewer for Restricted View
  readers (7/14/15), the movable Document column (20), Back to
  libraries (21), the "Show only approved" kebab toggle (22), Print
  (18) and per-file ingestion statuses (25).
- **2026-10-19 (after v0.73.2, dev)**: the 2026-10-18 issue round
  (docs/issues-plan-2026-10-19.md: 38 issues investigated, decided one
  by one) — tranche A, twelve app-only bug fixes: the health report's
  review-date role key (1), the template board's cached miss (28), the
  hard-coded "no initiatives" (30), the ingestion sheet's stale task
  (26), Priorities opening at the person's site (27), a profile save
  that refreshes the hub (31), the issues list keeping open items (34),
  the filter popover's focus and "Has tags" (33/35), the priority
  popup's clipped Metrics tab (32c), the register keeping every column
  with sideways scroll (25), the three-state directory lookup (11),
  controllers in the reviewer picker (9).
- **2026-10-13 — released as v0.73.2** (app-only): label matching
  blind to dash variants, NBSP and doubled spaces (`labelKey`); the
  drift report's ampersand warnings fold into one line with a "Show
  them" list. Production after v0.73.1: 92 matched, 0 to create, 1
  rename left (an invisible character) — this release closes it.
- **2026-10-13 — released as v0.73.1** (app-only): the ampersand fix
  below.
- **2026-10-13 (after v0.73.0, dev)**: the AMPERSAND — production's
  company-level sync log: every "&" create 400'd (the v2.1 API refuses
  "&" in a label; the store's own UI writes fullwidth ＆), the app
  tried to rename hand-made "＆" terms to "&" (the store kept ＆, so
  "3 still to rename" forever), and the "＆" terms never matched the
  app's "&" names (most of the 72 "unknown"). Now `labelKey` /
  `pathKey` read ＆ as & in every comparison (planner, drift, journal,
  bindings, the shape guard), `storeLabel` writes ＆ on every term
  write (create, patchTermLabels, patchTerm), `synonymsToAdd` compares
  ampersand-blind; the phone warning stays as a warning.
- **2026-10-13 — released as v0.73.0** (app-only): the company-aware
  Organisation sync below.
- **2026-10-13 (after v0.72.3, dev)**: the Organisation sync is
  COMPANY-aware — "starts at company level" now means Company › Site
  › Department › Area with each app company a top-level term
  (`orgTreePathsWithCompany`, `withCompany`), the planner compares
  whole paths (no more "one top term, sites under it"), the journal and
  the editor's removals are keyed with the company, and a hand-made top
  term ("Pacific") is paired with a company create in the report
  ("This is RTAL PacOps": renamed in place, its sites and tags stay).
- **2026-10-13 — released as v0.72.3** (app-only): the config-row
  fix below (editor saves keep the sync-owned fields; runs re-adopt
  them; the lone non-site top term guard).
- **2026-10-13 (after v0.72.2, dev)**: the production loop's root
  cause — the documents config is ONE JSON row and several screens
  held their own copy; an editor's older copy saved over the fields
  write-through and the owed flush had just written (bindings, the
  settled debt, the company-level box), so the next open re-flushed
  at site level and recreated the strays. Now `adoptSyncFields` /
  `saveAppDocsConfigKeepingSync` / `patchAppDocsConfig` in docsStore:
  every editor save keeps the sync-owned fields from the row, the
  checkbox and the stray removal patch the row, the flush and every
  drift / align run re-adopt the row's sync fields first; the guard
  refuses a site-level plan when the set's one top-level term is no
  site (the company under another name).
- **2026-10-13 — released as v0.72.2** (app-only): the shape guard
  flags a mixed top level (company + sites) whichever way the
  company-level box is set, the stray-term removal is offered either
  way, and the guard says "untick" only when the top level is all
  sites (a company term the app names differently is still "another
  top-level term"); labels reported in their own spelling.
- **2026-10-13 — released as v0.72.1** (app-only): the term-sync
  hardening below (walk budget, partial-walk refusal, shape guard,
  stray-term removal, the owed line).
- **2026-10-13 (after v0.72.0, dev)**: production's first term sync
  found three faults — the term walk's 120-request budget cut a
  production-sized Organisation set short (now 6000, in chunks of 16
  with one retry, and a failed children request makes the walk
  PARTIAL so no sync trusts it); the owed-push line wrapped one word
  per line (the health grid; now a block); and the company-level box,
  unticked, let write-through create the sites beside the company —
  now `orgSetShapeProblem` refuses a plan whose offset disagrees with
  the set's top level, and the drift report offers to remove the stray
  top-level site terms after a zero usage count.
- **2026-10-12 — released as v0.72.0** (app-only): the Documents open
  fix (no scroll page before the first load; last visit's status
  vocabulary opens the register at once; feed marks count rows kept),
  the term-set cutover tools (orphan decisions Leave · Retire · This
  is… with bulk actions; Align term sets with a verdict), and
  write-through for the synced term sets. The three dev entries below
  are its contents.
- **2026-10-12 (after v0.71.0, dev)**: write-through for the synced
  term sets (term-store-proposal §8): every Organisation editor save
  and Process tab write pushes at once (create, rename in place,
  synonyms, retire on removal / archive, un-retire on restore); a push
  that cannot land is owed in the config and flushed from Settings →
  Documents; the company-level offset is persisted.
- **2026-10-12 (after v0.71.0, dev)**: the term-set cutover tools
  (term-store-proposal §7.1 / §7.3): orphan decisions in both drift
  reports (Leave / Retire / "This is …" against sibling creates; a
  pairing is a binding the admin asserted, retire = deprecate with a
  "(retired)" suffix fallback, `retiredTerms` in the config) and
  "Align term sets" — both sets synced and re-walked to a verdict.
- **2026-10-12 (after v0.71.0, dev)**: the production timing tooltip
  named the Documents open cost — a scroll page fired on the empty
  list before the first load (50 unfiltered rows, 8 feed calls) and
  the status-vocabulary read gated the real load; paging now follows a
  reset only, last visit's vocabulary opens the register at once with
  the live read behind, and feed marks say how many rows each page
  kept of those returned.
- **2026-10-12 — released as v0.71.0** (app-only): a Teams card on
  ingestion task creation again (the editor now reads the send's
  outcome and reports it); cascading organisation and process selects
  everywhere a flat list stood; the Documents register's per-load
  timing readout on its status line for super admins (docs/timing.ts
  marks every SharePoint call and term walk; the visit's first load
  clocks from the tab opening and stays on the line; the tooltip lists
  every load with its trigger) — cut so production can be measured,
  where the slowness is; dialogs pin their footer (`.app-modal-pinned`:
  Edit details, the create flow, every priorities modal).
- **2026-10-12 — released as v0.70.0** (SOLUTION-CARRYING:
  `ben_ltkprocessnode`, `ben_processtype` on the site row,
  `ben_processnodeid` on boards, initiatives and value drivers): the
  term store and process plan (term-store-proposal-2026-10.md) — the
  term manager sheet with colours, term sets as tiles inside one Term
  store section, the rename journal and term binding making the
  Organisation sync exact, the process model (types, areas, processes,
  sub-processes, local names; Settings → Process as cards within cards
  with drag reorder; a site admin's read-only view with their site's
  local names; the site's process type), the one process picker on
  rituals (with a Cadence filter), initiatives (with the Improvement
  filter and chips) and value drivers (with by-process dimming), the
  Process area term set synced from the model with local names as
  synonyms and a "Process area" column role; the issues list repaints
  after a status change with a Refresh, and reporter Teams cards quote
  the report; the settings tab strip compacts and wraps.
- **2026-10-09 — released as v0.69.0** (SOLUTION-CARRYING:
  `ben_ltkingestiontask`): document ingestion
  (document-ingestion-proposal-2026-10.md) — the hidden bulk-drop
  library type, tasks from the register's ⋮, their own "Ingestion
  tasks" button, the full-screen task sheet with the editable grid
  (every type column in settings order, frozen Document column,
  draft + Save changes, fill-down, filter, sort, fit to width, Name on
  ingestion, readiness glyph), the copy-bracket-recycle run eight
  files at a time with progress and time remaining, the explicit
  close-out, Cancel task, Teams cards for assignees, the move-road
  probe; and the toolkit variables on `:root` so no popup paints
  transparent again.
- **2026-10-08 — released as v0.68.0** (app-only): the initiative
  documentation work — the working folder as a built-in standard
  field (pane row, board-header "📁 Working folder" button, charter),
  the Documentation & links card (inline Add link and per-row Edit,
  folder contents for path-carrying SharePoint links, the working
  folder pinned on card and tile), the card walk on initiative boards;
  the Improvement rows' and tiles' "Template · Method" chip; the
  initiative header form rebuilt as six section-card groups in one
  module for create and edit, Period off the form
  (edit-details-proposal-2026-10.md); confirmed settings deletes; the
  values grid's folded-week fix; no orphan sub-pillars.
- **2026-10-08 — released as v0.67.0** (app-only): the settings
  rework — one section head for every module, the derived sticky
  section strip (from two sections) with lifted strip tools, section
  cards on a tinted body, Users' one-search-box add flow with inline
  placement, Rituals' one-row head, Request admin listing the super
  admins, Ritual categories under Branding, Cascade customisation on
  the Organisation site card, Vision statements removed from Priorities
  settings, templates first on Improvement — and the Priorities
  poster: ⋮ "Download PDF version", an A3 landscape PDF of the current
  view scaled onto one page (priorities design §18).
- **2026-10-07 — released as v0.66.0** (app-only): the phone work of
  the day — the limited Documents register (feedback Tranche D), the
  five mobile tranches (frame, ritual boards as a list with a details
  sheet and stacked card walk, Priorities as the inline walk, the
  initiative screen with action boards falling back to their list and
  the Gantt's label narrowed, Cadence opening in Day view), Settings on
  a phone (My profile, Users), the settings section strip over one
  section-heading helper, and Ritual categories moved to Branding.
  architecture.md §3.6 and docs/mobile-review-2026-10.md carry the
  detail; Ben's phone pass on the hosted app follows the release.
- **2026-10-07 — released as v0.65.1** (app-only): the Priorities view
  link's grace window.
- **2026-10-07 — released as v0.65.0** (app-only): feedback round 1
  Tranches A–C as walked through with Ben (C4 removed), the approved
  default filter, the view-as-title, directory people filters, the
  export that follows filters, searched tag filters, the day's asks
  and the Priorities view link.
- **2026-10-01 — the stage bar; initials.** Ben: fold the stage
  label and its PDCA symbol into the bar as thick labelled segments
  (done full colour, current outlined, future grey), bring the gate
  and its button up under the bar, rename the two pane links, and ask
  why avatar circles showed a surname initial and a bracket. Review
  against the UI standard accepted the bar and adjusted three things:
  the gate line stays BELOW the bar on one row with the buttons
  right-aligned (where → what next → do, rather than inverted), long
  names get a rule (ellipsis + tooltip; below ~90px glyph + number,
  the current stage always named, 1.6× wide), and the PDCA symbol is
  a single-quadrant disc (`pdcaQuadrant`) — the cumulative action
  disc would read as progress. Flagged and taken: two solid primaries
  on one band → "Add update" outline. Links: "View all stage
  details", "View all updates · n". Initials: `initialsFor` read
  first word + last word, and the tenant's directory names are
  "Surname, Given (Org)" → drop bracketed suffixes, read a comma as
  surname-first. Tests 734. Harness band.html gains an 8D case.
  Unreleased.
- **Where things stand (2026-10-06).** Released since the 2026-10-02
  entry, both app-only: v0.63.0 (2026-10-06 — a new priority's owner
  defaults to the org's owner; the owner picker opens on the org's
  owner and its teams' owners with the roster behind a search and,
  for admins, the directory with add-to-the-app in one step; the
  Organisation page scoped to a site admin's site with sites and
  departments collapsing; the Gantt's standing "Show completed"
  toggle) and v0.64.0 (2026-10-06 — Issues → one PDF; the Gantt bar
  without its state filter and with flush group labels; the parts
  rule `settleFromParts` so a hub tick closes the action; the kanban
  drop's stored PDCA; the dialog keeping a waiting part ticked). Open
  items: backlog.md → "Priorities — open items (2026-10-02)",
  "Issues — open items (2026-10-06)" and the sections below them.
- **Where things stand (2026-10-02).** Released since the 2026-10-01
  entry: v0.61.0 (2026-10-01, app-only — Gantt rows name the action,
  live tiles re-mount when their data lands) and v0.62.0 (2026-10-02,
  SOLUTION-CARRYING — the status band's stage bar with the gate row
  beneath and the renamed pane links, initials that read "Surname,
  Given (Org)", priorities that SPAN years with the period picker as
  a lens and the review flag in place of carry-forward, pillar and
  initiative spans, ordered custom period labels, re-parenting from
  the Cascade tab, the top bar's outline buttons with Home on the far
  right). Prod imports the managed solution first. Open items:
  backlog.md → "Priorities — open items (2026-10-02)" and the sections
  below it.
- **Where things stand (2026-10-01).** Released since the entry
  below, all app-only (the schema is unchanged since v0.54.0):
  v0.56.0 (2026-09-24 — initiative relink, quick add to the open
  board, Priorities grid wraps), v0.57.0 (2026-09-30 — the "Linked to"
  search with the confidentiality fix, header field types and
  in-place charter editing, the present view aligned with rails and
  a named exit, the initiative status band with editable commentary
  and the details handle, no browser-native dialogs plus the gate,
  withdraw / revert / reopen, the initiative permalink and notification
  links, endorsement moved to details, action comments and On hold,
  action endorsement, who-pickers, the hub's scoped-edit save fix),
  v0.58.0 (2026-09-30 — the actions card's tile shows the board's
  actions, board-as-a-whole default, embed chips, kanban columns and
  column add, the view switch, one Gantt), v0.59.0 (2026-10-01 — the
  overview shows the last edit via writes in flight, labelled
  check-ins on daily rituals, "meeting: label", On hold after Closed),
  v0.60.0 (2026-10-01 — the write-aware read cache). Open items:
  backlog.md → "Actions card", "Initiative stages", "Improvement /
  KPI tranche".
- **Where things stand (2026-09-24).** Released: v0.51.0 (2026-09-14,
  solution-carrying — value driver tree, grid entry, Metrics card,
  meeting-board driver links, rituals in several orgs, driver popup,
  KPI rows, non-numeric drivers, role hiding, primary initiative),
  v0.52.0 (app-only — chart grid, Update values, labelled charts, read
  cache, inline charter bindings, Objectives row), v0.53.0
  (solution-carrying — confidential actions, ＋ Add action), v0.54.0
  (solution-carrying — several departments, scroll fixes, editable
  metrics, site-admin placement, layout preservation), v0.55.0
  (app-only — Actions tab scope, initiative actions found everywhere,
  starred metrics + objective, primary pinned). Open items:
  backlog.md → "Improvement / KPI tranche".
- **P10 Reporting** — designed (spec §4).

Each phase ships behind the usual gates + `pac code push`; the specs'
acceptance checks are the PR checklist. Schema phases make the next
release solution-carrying.
