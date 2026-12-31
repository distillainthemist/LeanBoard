# Deploying LeanBoard to a new organisation

One managed solution carries everything: the app's Dataverse tables,
the **LeanBoard User security role**, the code app itself, and its
Office 365 Users connection reference. Every GitHub release (v0.x.y
tag) attaches **`LeanBoard_<tag>_managed.zip`**.

Releases from v0.12.1 onward no longer carry the `LeanToolKit_*.zip`
PCF controls solution — that target was retired and nothing here ever
needed it (the app mounts the card editors directly, and the controls
solution was never imported into any Pechey environment). See
[leanboard-pcf-retirement-plan.md](leanboard-pcf-retirement-plan.md).

How the app rides along: code apps live in the Power Apps service and
gain a Dataverse `canvasapp` row (type 4) only when **added to a
solution in the maker portal** (Solutions → LeanToolKitData → Add
existing → App). That registration was done 2026-07-18 and persists —
every subsequent `pac code push` updates the same app, and every
export snapshots the latest pushed bundle. Note `pac code push
--solutionName` does NOT perform this registration (verified inert);
the portal add is the one-time bridge.

## Prerequisites in the target organisation

1. A Dataverse environment, and someone with maker/admin rights in it.
2. **Power Apps Code Apps enabled**: Power Platform admin centre →
   environment → Settings → Product → Features → "Power Apps Code
   Apps" → On (allow ~20–25 minutes to propagate).
3. Users need Power Apps premium licences (code apps requirement).

## SharePoint prerequisites (only if using Standard Documents)

**Every managed metadata column must display the term LABEL, not the
path.** Site settings → Site columns → *(the column)* → Edit → **Display
value** → *Display term label in the field*. The alternative, *Display
the entire path to the term in the field*, silently breaks the folders
pane.

Measured in a production tenant 2026-08-03: folders were dead until the
setting was flipped — no app change, no re-push. It bites twice, because
the app matches on a term's **leaf label**:

- the folder tree's counts read every taxonomy value's `Label` and split
  it on `;` (`renderText` / `tallySubtreeCounts` in
  `app/src/docs/rows.ts`). A whole path is one blob that equals no
  node's label, so every folder counts zero;
- clicking a folder filters with CAML `<Eq>` on that leaf label
  (`termFilters`, same file). Against path text it matches nothing, so
  the register comes back empty.

Check it for every column the site dictionary maps to a role
(organisation, status, document type) — Settings → Documents →
Document columns lists them.

**Index the Document ID column on every library that will pass 5,000
items.** The app refuses a duplicate document id by looking the typed id
up in each standards library. SharePoint refuses that lookup on an
unindexed column once the library is past its list view threshold, and
since 2026-11-18 a lookup that cannot be made STOPS the Add ("The
document ID could not be checked in <library>"), where it used to pass
as "no clash". Library settings → Indexed columns → the Document ID
column; do it before the library grows, since SharePoint may refuse to
build the index afterwards.

**The Linked documents column must be "Multiple lines of text" (plain
text)** on every library that carries it. Links are JSON, 150–250
characters each; a single line of text holds 255, so one link saves and
the second is refused ("This field can have no more than 255
characters"). Changing the site column after a library already has it
does NOT change the library's copy unless the change is pushed to the
lists — check the column on the library itself. Since v0.78.0 the app
warns in Settings → Documents → Document columns and refuses the save
with the fix named.

Since v0.29.0 the app checks itself: Settings → Documents → **Health**
samples a page from each library and warns *"<column> shows the whole
term path, not the term"* with this remedy in it, so a deployment that
gets this wrong says so instead of showing empty folders.

### The document access model (5G — controlled standards only)

Six groups run controlled-document access. Permissions are set ONCE per
group; the app never writes SharePoint permissions (it runs flow-free,
as the signed-in user):

| Group | Kind | Permission | Role |
| --- | --- | --- | --- |
| App access group | Entra security | app sharing | Who can open LeanBoard (the roster syncs it). |
| Document Controllers | Entra security | Full Control on the DMS site | Full document admin — merges with the app's super/site-admin roles. |
| Document Owners & Approvers | Entra security | Edit on the standards library — **plus Approve Items (custom permission level) when content approval is on**, so the app's approve publishes in one step (see the cookbook's hardening recipe) | The eligibility POOL: owner/approver/reviewer pickers select from its members. Rights on a document come from being NAMED on it. |
| *(site)* DMSDocumentOwners | SharePoint site group | none | Holds ownership of the editors site group. Members: the two Entra groups above. |
| *(site)* DMSDocumentEditors | SharePoint site group | **Contribute on the standards library ONLY** (no site-level grant) | Grant approvals seat people here — membership takes effect **immediately** (measured 2026-08-06; the Entra route below propagates in minutes-to-an-hour). Settings: owner = DMSDocumentOwners, membership editable by *Group Owner*, viewable by *Everyone* (the app reads it). |
| Temporary Document Editors | Entra security | Contribute on the standards library | FALLBACK seat for tenants without the site group. Pool members must be seeded as its Entra OWNERS to execute grants. |
| General users | (the app access group) | Read on standards, templates and records **with View Versions** (a custom Read level, or the built-in Read which carries it); write on working libraries | Working libraries MUST stay writable — the working-document flows depend on it. Without View Versions the viewer's version history pane reads "needs the View Versions permission" (feedback round 1, 2026-10-06). |

**DMS Version** (optional; the number a Word quick part shows): create a
site column named `DMSVersion`, single line of text, title it "DMS
Version", add it to each library's content type, and give it the Role "DMS
Version" under Settings → Documents → Document columns. Leave it
optional, not required. LeanBoard writes it, and Title, at every
check-in. Add the quick part to the Word templates ON THIS SITE: one made
on another site is thought to point at that site's column (not measured).

**Moving documents to a new template** (optional). Two things on the DMS
site, then the converter's own set-up
([template-change-contract.md](template-change-contract.md)):

1. *Which template a document is on.* Three site columns, each a single
   line of text, none required: `DMSTemplate` ("Template"),
   `DMSTemplateVersion` ("Template version"), `DMSTemplateID` ("Template
   ID"). Add them to the content type of the controlled standards library.
   In Settings → Documents → Document columns press Sync, check their Roles
   are Template, Template version and Template ID, and hide Template ID.
   LeanBoard writes them when a document is created from a template and when
   it is moved to one.
2. *Where converted documents wait.* A document library, for example
   "Template changes": no check-out required, no content approval, major
   versions only. Give it the SAME site columns as the standards library:
   a waiting file's header can only show a column its library has. Stop it
   inheriting permissions: **Document Controllers Edit, everyone who owns or
   reads standards Read.** Then expose it under Settings → Documents →
   Libraries as type "Template changes". Whoever runs the converter needs
   Edit on it, and may sync it to their computer.

An owner publishes when they accept, so they need what Approve needs on
the standards library: Edit, and Approve Items under content approval.

Name the site editors group in **Settings → Access control → SharePoint
editors site group**; link the three Entra groups on the same tab. The
grant COLUMN ("Revision editors", a person-multi column on the standards
library mapped under Settings → Documents → Document columns) is the
AUTHORIZATION; group membership is only the physical ability — the app
gates off the column, and Settings → Documents → **Health** reports
drift in both directions (seats with no grant, grants with no seat).
**Access diagnostics** (Settings → My profile, any user) probes the
whole chain end to end.

## Install / update steps

1. Import `LeanBoard_<tag>_managed.zip` (maker portal →
   Solutions → Import, or `pac solution import`).
2. When prompted for the **Office 365 Users, Office 365 Groups and
   SharePoint connection references**, bind each to a connection in the
   target environment (create them on the spot if none exist — Users
   powers Entra people search; Groups powers the access-control group
   sync; SharePoint powers the Standard Documents area, running every
   call as the signed-in user so document visibility is exactly what
   SharePoint already grants them). An org not using Standard Documents
   still binds the reference; the app makes no SharePoint call until a
   super admin configures a site under Settings → Documents.
3. **Assign the "LeanBoard User" security role** to everyone who will
   use the app (Power Platform admin centre → environment → Users, or
   better: map an Entra group to a Dataverse group team and give the
   team the role — then app access is just group membership). The app
   can then manage that group's membership itself: a super admin picks
   a Microsoft group they own under Settings → Users → Access control
   (security or security-enabled M365), and from then on people added
   to the roster join the group automatically, super/site admins also
   become owners, revoking removes them, and Sync now reconciles. The
   group-team mapping and app sharing remain this one-time admin step.
   The app runs in each user's own security context, so without the
   role every Dataverse call fails. The role grants create/read/write/
   append on ALL app tables at organisation level — including
   **ben_ltkdoclibrary** (Documents configuration) — plus delete on
   Card Data (the reset-meeting feature reseeds those rows) and on Card
   Series (unsetting a rating deletes its row).
   App-level roles (super admin / site admin / user) and meeting
   confidentiality are enforced by the app on top of this — the
   Dataverse role is deliberately flat.

   > **Trap (hit in production, 2026-08-05):** a table added AFTER the
   > role was authored ships with NO privileges on it unless the role
   > is updated in the DEV environment (the CI export's source) — a
   > role edited only in a downstream environment goes stale again at
   > the next import. The symptom is subtle because a denied read
   > resolves as an EMPTY result, not an error: a user missing read on
   > ben_ltkdoclibrary sees *"Standard documents haven't been set up
   > yet"* while everyone else sees documents fine. When a new table
   > lands in the solution, update the role beside it, in Dev.
4. Share the LeanBoard app with users. On first open each user
   approves the connection once; the card catalog self-seeds; People
   admin builds the roster.
5. **(Only if boards use Embed cards)** Allowlist the embedded domains
   in the environment's **code-app CSP**. Code apps default `frame-src`
   to `'self'`, so every external embed shows *"This content is
   blocked"* until the admin adds the origin: Admin Center →
   Environments → *(env)* → Settings → Product → Privacy + Security →
   Content security policy → **App** tab → `frame-src` → add the
   origins for whatever you embed. Per environment, admin-only:

   | Embedding | Add to `frame-src` |
   | --- | --- |
   | Power BI reports | `https://app.powerbi.com` `https://ms-pbi.pbi.microsoft.com` |
   | SharePoint / OneDrive Office docs | `https://<tenant>.sharepoint.com` `https://<tenant>-my.sharepoint.com` |
   | Public Office files (view.officeapps) | `https://view.officeapps.live.com` |
   | Another Power App | `https://apps.powerapps.com` |

   **Always, for Documents (2026-11-26):** add `blob:` to the same
   `frame-src` list. A file that is already a PDF is read through the
   SharePoint connector and shown from memory; without `blob:` the
   player refuses to frame it and the preview is a picture of the first
   page only, with a line saying so (a super admin reads the rule that
   refused it under the picture). It lets this app frame a document the
   app itself has loaded — no outside site. Proven on Dev by Ben.

   For an embedded **Power App**, the inner app must also allow being
   framed by this one — a code app's `frame-ancestors` already includes
   `https://*.powerapps.com`, so no change is usually needed; same-tenant
   users only. See [docs/controls/EmbedCard.md](controls/EmbedCard.md)
   for the two framing barriers.

Updates are the same import — managed upgrades apply tables, the role
and the app in place, and all data (boards, meetings, cards, actions,
people) lives in the tables, untouched by app updates.

**The latest managed solution suffices.** Every release exports the
solution fresh from dev, so `LeanBoard_<latest>_managed.zip` carries
every column and table listed in the schema table below — an org that
skipped several solution-carrying releases imports ONE managed solution
(the newest), then the newest app package. There is no need to import
the intermediate releases' solutions in order. The one rule is the
ORDER within a release: the managed solution before the app package,
because a newer app reads and writes the newer columns on its first
boot and Dataverse refuses a select or a write that names a column it
does not have yet (2026-11-01).

## LeanBoard Utilities (the second app, from v0.89.0)

The managed solution also carries **LeanBoard Utilities**, a second
code app for task-specific tools (first tool: Cadence Current State —
a person scans their own Outlook calendar, reviews the meetings and
exports a masked summary as JSON or Excel;
[cadence-current-state-plan-2026-11.md](cadence-current-state-plan-2026-11.md)).
It uses the **Office 365 Outlook** connection only (since 2026-11-05:
the calendar read and "Send an email (V2)" for sending the result), reads no Dataverse table and stores nothing.

1. Import the managed solution as above — the app comes with it.
2. **Share LeanBoard Utilities with one Entra security group** (Ben's
   decision: not the whole tenant). It needs no security role of its
   own.
3. On first open each user allows the Outlook connection.
4. DLP: the tool reads the calendar through the Outlook connector's
   "Send an HTTP request" action. A policy that blocks that action
   leaves the tool on its fallback (the typed calendar-view action —
   no attendee responses, no recurrence pattern), and the review says
   so.

In DEV the app was registered in the solution once through the maker
portal (Solutions → LeanToolKitData → Add existing → App), the same
bridge LeanBoard needed; `npm run push` in `utility/` updates it.
Releases also attach **`LeanBoardUtilitiesApp_<tag>.zip`**, the pac
fallback in the same shape as `LeanBoardApp_<tag>.zip`.

## Optional add-on flows

LeanBoard runs flow-free; the app never invokes Power Automate. What an
organisation can bolt on — content-approval hardening, a native-upload
relay — is read against the same SharePoint columns the app reads, with
the columns as the only contract. Recipes and the rules that keep an
add-on an add-on: [deployment-cookbook.md](deployment-cookbook.md).
(Reminder push and stored watermarked renditions were considered and
removed by decision — reviews run on rituals and reporting, and status
travels in the document template itself; the cookbook records both.)

## Fallback: pac CLI install (no solution import for the app)

Releases also attach **`LeanBoardApp_<tag>.zip`** (built bundle +
templated `power.config.json`). If importing the app via solution is
ever blocked, the app can be pushed directly:

```sh
pac auth create --deviceCode          # maker in the target environment
pac solution import --path LeanBoard_<tag>_managed.zip
# unzip LeanBoardApp_<tag>.zip, set environmentId + the O365
# connection id in power.config.json, then:
pac code push
```

The pushed app is identical; it just lives outside the solution until
someone does the portal Add-existing step there. Push the RELEASE
package, or a bundle built from a clean checkout of the tag (`npm run
push` runs the push gate): a bundle built from an uncommitted tree is
stamped `-dirty`, never records itself as the current build, and the
release gate then tells nobody to reopen (2026-11-02).

## What each schema-carrying release added (import the managed solution first)

The newest release's managed solution contains all of these — the table
says WHAT each release added and any step to take after the import, not
a sequence of imports to perform.

| Release | Schema change | Notes |
|---|---|---|
| v0.119.0 | `ben_ltktemplatetask` (new table, key `ben_taskno`), `ben_ltktemplatedoc` (new table, key `ben_rowkey`) | moving approved documents to a new template: one row a task, one a document in it. Additive and starts empty; SharePoint steps under "Moving documents to a new template" above; nothing shows until a library of type "Template changes" is exposed |
| v0.51.0 | `ben_ltkvaluedriver` (+ `ben_sourceurl`, `ben_trackingjson`), `ben_ltkvdtscenario`; `ben_pdca` on `ben_ltkaction` | value driver tree, KPI grid entry, PDCA on actions |
| v0.53.0 | `ben_confidential`, `ben_createdby`, `ben_visiblejson` on `ben_ltkaction` | confidential actions; the Office 365 Users connection is used for the manager lookup — its connection reference must be satisfied at import |
| v0.54.0 | `ben_alsoorgsjson` on `ben_ltkinitiative` | initiatives listed under several departments |
| v0.62.0 | `ben_toperiod`, `ben_plannedend` on `ben_ltkpriority`; `ben_fromperiod`, `ben_toperiod` on `ben_ltkpillar`; `ben_toperiod` on `ben_ltkinitiative` | priorities span years (no migration — a row closed before ends were stamped reads as ending in its start period); re-parenting |
| v0.70.0 | `ben_ltkprocessnode` (new table, key `ben_nodeid`); `ben_processtype` on `ben_ltksitesettings`; `ben_processnodeid` on `ben_ltkboard`, `ben_ltkvaluedriver`, `ben_ltkinitiative` | the process model (term-store-proposal §6): types, areas, processes, sub-processes, local names. SharePoint steps: a "Process area" term set under the DMS group, bound in Settings → Documents → Term store; a site column reading it on the controlled libraries, its role mapped to "Process area"; then "Load process drift report → Apply" |
| v0.69.0 | `ben_ltkingestiontask` (new table) | document ingestion tasks; SharePoint step: create the bulk-drop library (no check-out, no content approval, major versions only, Members contribute, the site columns) and expose it as type "Ingestion" in Settings → Documents |
| v0.76.0 | `ben_ltkhealthcheck` (new table); `ben_healthchecks` on `ben_ltksitesettings` | health checks (health-checks-proposal-2026-10.md): criteria under Settings → Health checks, checks from boards, Priorities and Documents; the app ships with EMPTY standard criteria — a super admin writes them; no SharePoint step |
| v0.75.0 | `ben_ltkuatrun` (incl. `ben_description`), `ben_ltkuatresult` (new tables, lookup `ben_Run`) | UAT runs in the app (uat-proposal-2026-10.md): Settings → UAT starts a run, assignees get a UAT hub tab, a Fail raises an issue; no SharePoint step |
| v0.102.0 | `ben_ltkdocinterface` (new table, key `ben_interfaceid`) | field document interfaces (field-interface-plan-2026-11-29.md): one row per interface, its definition self-contained in `ben_definitionjson`; `ben_site` blank = the whole company. Additive and starts empty; nothing to do after the import. |
| v0.103.0 | `ben_shortdescription` on `ben_ltkpriority` | a priority's short description (issue review 2026-12-02, issue 1): one paragraph of at most 300 characters, shown under the title on a tile. Additive and starts empty: a priority with none is drawn as before. Import the solution BEFORE the new build runs — the new build names the column on every priority save, and a save fails where the column does not exist. Nothing to do after the import. |
| v0.100.0 | `ben_assigneeorgs`, `ben_raisedorg` on `ben_ltkaction` | the org on the action row (backlog programme E13): the hub's organisation scope is filtered by the server on where an action's assignees sit, and lists what was raised at the org and assigned elsewhere. Both columns are additive and start empty. AFTER the import and once the new build runs: Settings → Organisation → "Re-stamp actions" (a super admin, once) stamps every open action; until then unstamped actions are still found the old way. Then lock older builds: an older bundle saves an action without updating its stamp. No SharePoint step. |
| v0.100.0 | `ben_succeedsjson` on `ben_ltkpillar` | the rows a pillar or sub-pillar follows, as a list (a merge has several). Additive and starts empty: a row with no list is read from the old single column `ben_succeedsid`, which is still written with the first of the list. Import the solution BEFORE the new build runs: the new build writes the column on every pillar save. Then lock older builds: an older bundle saving a pillar leaves the list as it was, and reads only the first link of a merge. No SharePoint step. |
| v0.95.0 | `ben_ltkattachment` (new table, file column `ben_file`); `ben_doneat` and `ben_assigneesjson` widened to 100 000 on `ben_ltkaction`; `ben_lastupdateat` on `ben_ltkinitiative` | the executive summary scope and the 2026-11-17 issue export (issues-plan-2026-11-17.md): attachments and links on initiatives and actions, the done date behind "recently completed", room for up to 500 people on a shared action, and the recency clock of the status rule. All additive — nothing to migrate; the update stamps backfill themselves as people open Priorities and Improvement. No SharePoint step. AFTER the import and once the new build runs: Settings → the release policy → "Lock every older build" (an older bundle saves an action's people without the parts merge and can close a shared action early). Tell leaders first: under the new status rule most initiatives read off track on day one. |
| v0.94.0 | `ben_supportersjson` on `ben_ltkaction`; `ben_objectivesjson`, `ben_placementsjson` on `ben_ltkpriority`; `ben_succeedsid` on `ben_ltkpillar` | the 2026-11-16 issue tranche (issues-plan-2026-11-16.md): supporters on an action, the objectives a priority without a primary initiative picks, a priority's sub-pillar per year, and a pillar renamed or moved "from a year". All additive — nothing to migrate. AFTER the import and once the new build runs: Settings → the release policy → "Lock every older build" (an older bundle reads the new priority status "proposed" as "active"). |
| v0.85.0 | `ben_releasepolicy` on `ben_ltksitesettings`; `ben_lastbuild` on `ben_ltkpeople` | the release gate (release-gate-2026-10-31.md): the APP_ROW records the newest build any client booted on and the oldest still allowed; every person's row records the build they last opened. Nothing to do after the import — the first boot of a clean build records itself; Settings → Branding → Version holds the override and the minimum. |
| v0.84.0 | `ben_site` on `ben_ltkingestiontask` | an ingestion task may be constrained to one LeanBoard site (Ben, 2026-10-29): the Organisation unit and Process area editors, Set for selected, the task defaults and the exported Values sheet offer that site's branches only, and the run refuses a file tagged outside them; blank = any site (every earlier task). No SharePoint step. |
| v0.83.0 | `ben_site`, `ben_centralnodeid` on `ben_ltkprocessnode` | site-owned process hierarchies (features-plan-2026-10-29 §1): a site's tree has the site at its root (`ben_site`), each site node soft-links to a central node (`ben_centralnodeid`, inherited down the tree); `ben_processtype` on the site row and `ben_aliasesjson` are RETIRED (read by the migration only). After the import: Settings → Processes → each site chip → "Clone this type" (the site's retired type is preselected; its rituals, initiatives and value drivers follow) or "Start empty"; then Settings → Documents → Term store → Load process drift report → Apply — the set becomes site › area › process › sub-process, the old type-rooted terms are orphans to retire with the cutover tool, and the retired local names' synonyms come off. No new SharePoint step. |
| v0.74.0 | `ben_ltkdocflag` (new table, file column `ben_screenshot`); `ben_docsite`, `ben_doclistid`, `ben_docuid`, `ben_docname` on `ben_ltktagproposal` | the 2026-10-18 issue round: document flags (any reader flags a document for review; owners' Teams card; controllers' queue; review levels = an app-managed list under Settings → Documents) and tag proposals that remember the document they were raised on (a tag is written only on a document in revision). No SharePoint step. |

The Organisation term set may be site-rooted or start at company level (Settings → Documents → Term store → "The term set starts at company level"): at company level each company the sites name (Settings → Organisation) is a top-level term and the sites sit under it. v0.52.0, v0.55.0 through v0.61.0, v0.63.0 through v0.68.0, v0.71.0, v0.72.0 through v0.72.3 and v0.73.0 through v0.73.2 were app-only; v0.69.0 carries the ingestion table; v0.70.0 the process model; v0.74.0 the document flags table and the tag-proposal document columns; v0.75.0 the two UAT tables; v0.75.1 is app-only; v0.76.0 the health-check table and settings column. After a solution import, existing
action rows are healed (initiative ids) automatically on the first
open of the Improvement or Priorities tab — nothing to run.
