// LeanToolKit Data — declarative schema (the source of truth the deployer
// applies to Dataverse). Eight tables per docs/master-leanboard.md +
// docs/actions-dataverse.md + docs/code-app-plan.md. Publisher prefix
// "ben", all organization-owned, all created inside the LeanToolKitData
// solution so environments receive them by (managed) solution import.
//
// Column kinds: text {max}, memo {max}, bool, dateonly, datetime,
// file {maxKB}. key: alternate-key column list. keys: further ones by
// name ({ meeting: [columns] }): a key also keeps an index, led by its
// first column. A key may not hold a memo or a row's own GUID. lookups are declared
// separately (they become 1:N relationships).
//
// role: { delete: true|false } — the deployer also grants the LeanBoard
// User security role organisation-level Create/Read/Write/Append/
// AppendTo (+ Delete when asked) on that table, in whatever org it runs
// against. Declared HERE so a new table can never ship without its role
// privileges again (the 2026-08-05 stale-role trap: a table added after
// the role was authored ships with NO privileges, and the symptom is a
// silent empty read). Older tables keep their hand-authored grants —
// only tables that declare `role` are touched.

export const PUBLISHER = {
  uniquename: "benobrien",
  friendlyname: "Ben OBrien (Pechey Distilling)",
  prefix: "ben",
  optionValuePrefix: 68000,
};

export const SOLUTION = {
  uniquename: "LeanToolKitData",
  friendlyname: "LeanToolKit Data",
  version: "0.1.0",
};

const text = (max) => ({ kind: "text", max });
const memo = (max) => ({ kind: "memo", max });

export const TABLES = [
  {
    schema: "ben_LTKBoard",
    logical: "ben_ltkboard",
    display: "LTK Board",
    plural: "LTK Boards",
    primaryNameMax: 100,
    columns: {
      ben_boardid: { ...text(80), display: "Board Id", required: true },
      ben_boardkind: { ...text(20), display: "Board Kind" }, // meeting | project
      ben_category: { ...text(100), display: "Meeting category" },
      ben_occurrencesettings: { ...memo(10000), display: "Occurrence Settings (JSON)" },
      ben_peoplejson: { ...memo(100000), display: "People (JSON)" },
      ben_manifestjson: { ...memo(1048576), display: "Manifest (JSON)" },
      ben_istemplate: { kind: "bool", display: "Is Template" },
      ben_isarchived: { kind: "bool", display: "Archived", default: false },
      ben_site: { ...text(100), display: "Site" },
      ben_processnodeid: { ...text(40), display: "Process (node id)" }, // optional, term-store-proposal §6
      ben_department: { ...text(100), display: "Department" },
      // a board's area and team as COLUMNS (2026-12-15): the area lived
      // only in the meeting's settings JSON, and a team's board must be
      // found by its team
      ben_area: { ...text(100), display: "Area" },
      ben_team: { ...text(100), display: "Team" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_boardid"],
  },
  {
    schema: "ben_LTKBoardInstance",
    logical: "ben_ltkboardinstance",
    display: "LTK Board Instance",
    plural: "LTK Board Instances",
    primaryNameMax: 100,
    columns: {
      ben_boardid: { ...text(80), display: "Board Id" },
      ben_when: { kind: "datetime", display: "When" },
      ben_status: { ...text(20), display: "Status" }, // open | closed
      ben_settingsjson: { ...memo(100000), display: "Settings Snapshot (JSON)" },
      ben_isadhoc: { kind: "bool", display: "Ad hoc", default: false },
      // as long as a board's own (2026-12-29): closing a meeting copies the
      // board's layout here, and at 100,000 a large board's was refused
      ben_manifestjson: { ...memo(1048576), display: "Instance board override (JSON)", widen: true },
      // WHICH meeting of its board this is (2026-12-29): the day, with |D
      // or |N where there are two shifts, or "adhoc|" and the minute
      // (app/src/store/meetingKey.ts). Two records of one meeting are
      // refused by the key below. EMPTY on a gate's snapshot and on every
      // record from before.
      ben_meetingkey: { ...text(60), display: "Meeting key" },
    },
    keys: { meeting: ["ben_boardid", "ben_meetingkey"] },
  },
  {
    schema: "ben_LTKCardData",
    logical: "ben_ltkcarddata",
    display: "LTK Card Data",
    plural: "LTK Card Datas",
    primaryNameMax: 100,
    columns: {
      // Instance lookup is declared in LOOKUPS; blank instance + boardid =
      // a shared card's live row (see master-leanboard.md)
      ben_boardid: { ...text(80), display: "Board Id" },
      ben_cardid: { ...text(80), display: "Card Id", required: true },
      ben_cardtype: { ...text(40), display: "Card Type" },
      ben_outputjson: { ...memo(1048576), display: "Output (JSON)" },
      ben_tilesvg: { ...memo(200000), display: "Tile SVG" },
      // the card within its meeting (2026-12-29): "<meeting's id>|<card>",
      // or "live|<card>" for the row that belongs to none. One row of a
      // card in a meeting, by the key below. Empty on rows from before.
      ben_rowkey: { ...text(130), display: "Row key" },
    },
    keys: { row: ["ben_boardid", "ben_rowkey"] },
  },
  {
    schema: "ben_LTKCardCatalog",
    logical: "ben_ltkcardcatalog",
    display: "LTK Card Catalog",
    plural: "LTK Card Catalogs",
    primaryNameMax: 100,
    columns: {
      ben_cardtype: { ...text(40), display: "Card Type", required: true },
      ben_label: { ...text(100), display: "Label" },
      ben_description: { ...text(400), display: "Description" },
      ben_defaultsvg: { ...memo(200000), display: "Default Tile SVG" },
      ben_solutionversion: { ...text(20), display: "Solution Version" },
    },
    key: ["ben_cardtype"],
  },
  {
    // Column-for-column per docs/actions-dataverse.md (+ ben_boardid)
    schema: "ben_LTKAction",
    logical: "ben_ltkaction",
    display: "LTK Action",
    plural: "LTK Actions",
    primaryNameMax: 300,
    columns: {
      ben_actionid: { ...text(40), display: "Action Id", required: true },
      ben_instanceid: { ...text(80), display: "Instance Id" },
      ben_boardid: { ...text(80), display: "Board Id" },
      ben_issue: { ...text(400), display: "Issue" },
      ben_description: { ...memo(4000), display: "Description" },
      // widened 10000 → 100000 (2026-11-17, issue 10): a shared action for
      // a whole department carries a part per person. `widen` lets the
      // deploy raise an EXISTING column's length (never lowers it).
      ben_assigneesjson: { ...memo(100000), widen: true, display: "Assignees (JSON)" },
      // people who support the action without owing a part of it
      // (2026-11-16, issue 7): [{whoId, who}]
      ben_supportersjson: { ...memo(4000), display: "Supporters (JSON)" },
      ben_start: { kind: "dateonly", display: "Start" },
      ben_due: { kind: "dateonly", display: "Due" },
      ben_status: { ...text(20), display: "Status" },
      ben_commentsjson: { ...memo(100000), display: "Comments (JSON)" },
      ben_escalated: { kind: "bool", display: "Escalated" },
      ben_acknowledgedjson: { ...memo(2000), display: "Acknowledged (JSON)" },
      ben_source: { ...text(40), display: "Source" },
      ben_sourceid: { ...text(80), display: "Source Id" },
      ben_hint: { ...text(200), display: "Hint" },
      // cascade/improvement P0 (2026-08-19): owner endorsement + the
      // reschedule/cancel history the reporting counts. Status gains
      // "verify" (done, awaiting the initiative owner's verification).
      ben_verifiedby: { ...text(120), display: "Verified by (whoId)" },
      // confidential actions (2026-09-16): creator + assignees + their direct
      // managers (Office 365) + super admins see it; the visible set is
      // stored at save time. App-level confidentiality, like initiatives.
      ben_confidential: { kind: "bool", display: "Confidential", default: false },
      ben_createdby: { ...text(120), display: "Created by (whoId)" },
      ben_visiblejson: { ...memo(4000), display: "Visible to (JSON whoIds)" },
      ben_verifiedat: { kind: "datetime", display: "Verified at" },
      ben_historyjson: { ...memo(20000), display: "History (JSON)" },
      ben_initiativeid: { ...text(40), display: "Initiative Id" },
      // PDCA progression (Ben, 2026-08-31): plan|do|check|act|closed —
      // closed mirrors status done; display = the four-quadrant disc
      ben_pdca: { ...text(10), display: "PDCA" },
      // the moment the action reached done / verify (2026-11-17, issue 2:
      // "recently completed"); cleared on a reopen. Older rows carry none.
      ben_doneat: { kind: "datetime", display: "Done at" },
      // the org on the action row (2026-11-25, programme E13): so the
      // hub's organisation scope is filtered BY THE SERVER, not by
      // reading every open action. Both are "|token|token|" stamps
      // (app/src/actions/orgStamp.ts), written on every save.
      //   ben_assigneeorgs — where its assignees sit: for each, the ids
      //     (ben_ltkplace) of the site, department and area, after the
      //     mark "|~|" (2026-12-30; a stamp without it is from before
      //     and holds names); "|~|" alone = stamped, nobody placed.
      //   ben_raisedorg — where it was raised: the org of its board,
      //     initiative or priority, the same three ids.
      // Empty = not stamped yet (rows from before): the scope reads
      // those the old way until "Re-stamp actions" has run.
      ben_assigneeorgs: { ...text(4000), display: "Assignee orgs (stamp)" },
      ben_raisedorg: { ...text(1000), display: "Raised at org (stamp)" },
    },
    key: ["ben_actionid"],
    // for the INDEX they keep (2026-12-29): a board's actions and an
    // initiative's are looked up, not searched for. The action's own id
    // at the end makes each unique by itself.
    keys: { board: ["ben_boardid", "ben_actionid"], initiative: ["ben_initiativeid", "ben_actionid"] },
  },
  {
    // WHO IS ON WHICH ACTION (2026-12-29, Ben: "Build the table of who is
    // on which action"): one short row for each person and action, so a
    // person's actions are looked up. The people themselves stay in the
    // action's own JSON, which is the truth; these rows are written with
    // it (app/src/store/actionPeople.ts) and put right against it. NO
    // status here: an app beside this one closes an action without it.
    schema: "ben_LTKActionPerson",
    logical: "ben_ltkactionperson",
    display: "LeanBoard Action Person",
    plural: "LeanBoard Action People",
    primaryNameMax: 200,
    columns: {
      ben_whoid: { ...text(120), display: "Person (whoId)" },
      ben_actionid: { ...text(40), display: "Action Id" },
    },
    key: ["ben_whoid", "ben_actionid"],
    role: { delete: true },
  },
  {
    // WHO HAS WHICH CARD OPEN NOW (two people on one card, Ben,
    // 2026-12-29): one row a window, made as a card opens and deleted as
    // it closes (app/src/store/cardOpen.ts). One small read of a card's
    // rows answers "who else is here" and "has anything changed": the mark
    // is changed by each of that window's saves. How fresh a row is, is
    // read from modifiedon, one row against another, never a device's own
    // clock; the beat makes every update a change. NO history is kept.
    schema: "ben_LTKCardOpen",
    logical: "ben_ltkcardopen",
    display: "LeanBoard Open Card",
    plural: "LeanBoard Open Cards",
    primaryNameMax: 200, // the person's name, for the initials
    columns: {
      // the card's record (its GUID), or board|card for a card whose
      // readings live in the series
      ben_cardkey: { ...text(200), display: "Card", required: true },
      ben_whoid: { ...text(120), display: "Person (whoId)" },
      ben_idle: { kind: "bool", display: "Idle", default: false },
      ben_mark: { ...text(40), display: "Last save's mark" },
      ben_beat: { ...text(20), display: "Beat" },
    },
    role: { delete: true },
  },
  {
    // One row per site: its org subtree + protected time zones. The app
    // assembles orgJSON as [{site, departments}] across rows.
    schema: "ben_LTKSiteSettings",
    logical: "ben_ltksitesettings",
    display: "LTK Site Settings",
    plural: "LTK Site Settings",
    primaryNameMax: 100,
    columns: {
      ben_site: { ...text(100), display: "Site", required: true },
      ben_company: { ...text(100), display: "Company" },
      ben_departments: { ...memo(100000), display: "Departments (JSON)", widen: true }, // each with its id and its areas' (2026-12-30)
      ben_placeid: { ...text(40), display: "Place (id)" }, // the site's own
      ben_protectedtimes: { ...memo(10000), display: "Protected Times (JSON)" },
      ben_timezone: { ...text(60), display: "Time zone (IANA)" },
      ben_accent: { ...text(20), display: "Accent colour" },
      ben_rosterpatterns: { ...memo(10000), display: "Roster Patterns (JSON)" },
      // the team level (2026-12-15, cards proposal piece 1): a site's
      // teams, each under an area, with its owners and its roster — a
      // column of its own so `ben_departments` keeps the shape every
      // build reads, and so forty teams cannot outgrow a 10,000 memo
      ben_teams: { ...memo(100000), display: "Teams (JSON)" },
      // the order of an organisation's PROBLEMS, and its backlog (cards
      // proposal 2026-12-15, piece 3): one list an organisation — a team
      // included — since a flagged problem takes a place in its parent's
      // list too, which a column on the problem could not hold
      ben_problemorder: { ...memo(100000), display: "Problem order (JSON)" },
      // cascade P0: vision statements per org node on the site row
      // ({site, departments:{name}}; the company's on the APP_ROW as
      // {companies:{name}}), and the app-level priorities settings on the
      // APP_ROW ({ragRatioPct, period:{mode,startMonth,prefix}, currentPeriod})
      ben_orgvisions: { ...memo(20000), display: "Org visions (JSON)" },
      ben_processtype: { ...text(40), display: "Process type (process node id)" }, // term-store-proposal §6, 2026-10-12
      ben_prioritysettings: { ...memo(4000), display: "Priorities settings (JSON)" },
      // per-site hub tabs (Ben, 2026-08-19): JSON array of enabled tab keys
      // (myday · calendar · priorities · actions · documents); blank = all.
      // Archived sites stay as rows (data intact, restorable) but leave
      // every org list / picker.
      ben_hubtabs: { ...memo(1000), display: "Hub tabs (JSON)" },
      // Improvement app settings on the APP_ROW (P7, Ben 2026-08-19):
      // {methods:[...], standardRoles:[{key,label,multi,timeCommitment}]}
      // — methods are an app-level configurable list (problem-solving
      // types survive template versions); standard roles (e.g. Finance
      // lead) are addable to any template as roles / gate approvers.
      ben_improvementsettings: { ...memo(8000), display: "Improvement settings (JSON)" },
      // Health checks (health-checks-proposal-2026-10.md, decision 1):
      // on the APP_ROW {standard:{<type>:Criterion[]}}; on a site row
      // {enabled:{<type>:bool}, criteria:{<type>:Criterion[]}}
      ben_healthchecks: { ...memo(1048576), display: "Health checks (JSON)" },
      ben_isarchived: { kind: "bool", display: "Archived", default: false },
      // sites reorder by drag within their company (Ben, 2026-08-19);
      // unset sorts after the ordered ones, then by row order
      ben_siteorder: { kind: "int", display: "Site order" },
      // [{key, label, color}] — the site state palette cards select from
      ben_statepalette: { ...memo(10000), display: "State palette (JSON)" },
      // [{key, label, color}] — title-strip association colours (branding)
      ben_titlepalette: { ...memo(10000), display: "Title palette (JSON)" },
      // app-level branding lives on the reserved "__app__" row
      ben_appname: { ...text(60), display: "App name (branding)" },
      ben_meetingcategories: { ...memo(4000), display: "Meeting categories (JSON)" },
      ben_companies: { ...memo(4000), display: "Companies (JSON)" },
      ben_accessgroup: { ...memo(2000), display: "Access group (JSON)" },
      ben_orgowners: { ...memo(20000), display: "Org owners (JSON)" },
      ben_logo: { ...memo(200000), display: "Logo (data URI)" },
      // release gate (release-gate-2026-10-31.md): on the APP_ROW
      // {current, minimum, recordedAt, recordedBy} — build stamps as the
      // bundle carries them (git describe), compared by tag then commits ahead
      ben_releasepolicy: { ...memo(2000), display: "Release policy (JSON)" },
      // Help callouts, stage 3 (docs/help-callouts-plan-2026-12-17.md):
      // the app's OWN headings and sentences over the shipped ones, and
      // its links, on the app's row. One set for the whole app.
      ben_helpwords: { ...memo(1048576), display: "Help: own words and links (JSON)" },
      ben_placessetat: { ...text(40), display: "Place ids set up at (app row)" },
    },
    key: ["ben_site"],
  },
  {
    // Rolling time-keyed card data (series cards: Conditions, SQDPC, KPI,
    // Pareto day-counts, StatusTile log). One row per datum; cards read a
    // date window derived from the meeting instance. See
    // docs/leanboard-card-series-plan.md.
    schema: "ben_LTKCardSeries",
    logical: "ben_ltkcardseries",
    display: "LTK Card Series",
    plural: "LTK Card Series",
    primaryNameMax: 200,
    columns: {
      ben_boardid: { ...text(80), display: "Board Id", required: true },
      ben_cardid: { ...text(80), display: "Card Id", required: true },
      ben_serieskey: { ...text(120), display: "Series Key", required: true },
      ben_date: { kind: "dateonly", display: "Date" },
      // "-" whole day/week, "D"/"N" shift halves. A sentinel, not blank:
      // Dataverse stores "" as null and null key columns break upserts.
      ben_shift: { ...text(4), display: "Shift (D/N, - = whole day)", required: true },
      ben_value: { ...text(400), display: "Value" },
      ben_valuejson: { ...memo(4000), display: "Value (JSON)" },
      ben_who: { ...text(80), display: "Who (Entra object id)" },
    },
    key: ["ben_boardid", "ben_cardid", "ben_serieskey", "ben_date", "ben_shift"],
  },
  {
    schema: "ben_LTKUserPrefs",
    logical: "ben_ltkuserprefs",
    display: "LTK User Prefs",
    plural: "LTK User Prefs",
    primaryNameMax: 100,
    columns: {
      ben_userid: { ...text(100), display: "User Id (whoId)", required: true },
      ben_preferences: { ...memo(4000), display: "Preferences (JSON)" },
      // Standard Documents (plan Phase 3) — the plan named a ben_ltkdocprefs
      // table, but this IS the per-user presentation-prefs table; two more
      // columns beat a whole new table + service. Presentation state only.
      ben_docfavoritesjson: { ...memo(100000), display: "Document favourites (JSON)" },
      ben_docviewsjson: { ...memo(100000), display: "Saved document views (JSON)" },
      // Vault design V1 (Ben, 2026-08-01: Dataverse over localStorage so
      // presentation state follows the person across devices): ticked
      // libraries, list/tiles, density, collapsed tree groups.
      ben_docuijson: { ...memo(20000), display: "Documents UI state (JSON)" },
      // Help callouts: which screens this person has opened help on
      // (surface → the shape it had). A column of its own since stage 3:
      // stage 4 kept it inside ben_preferences, whose 4,000 characters
      // every other area shares.
      ben_helpseen: { ...memo(100000), display: "Help: screens opened (JSON)" },
      // The personal plan (Ben, 2026-12-24): how ONE person is working
      // through their own actions, GTD's way: which of their actions sit
      // in Next, Waiting for or Someday, each one's context and "not
      // before" day, their contexts, and the day they last reviewed.
      // Nothing on an action changes and nobody else's screen reads it.
      ben_plan: { ...memo(100000), display: "Personal plan (JSON)" },
    },
    key: ["ben_userid"],
  },
  {
    // The curated roster (the project's original people decision), fed by
    // Entra ID search in the app's People admin screen.
    schema: "ben_LTKPeople",
    logical: "ben_ltkpeople",
    display: "LTK Person",
    plural: "LTK People",
    primaryNameMax: 150,
    columns: {
      ben_whoid: { ...text(80), display: "Who Id (Entra object id)", required: true },
      ben_email: { ...text(200), display: "Email" },
      ben_crew: { ...text(20), display: "Crew" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      // the person's TEAM, under their area (2026-12-15). `ben_crew` — a
      // place name in a roster, 20 characters — is left as it was and is
      // no longer read once teams are in use
      ben_team: { ...text(100), display: "Team" },
      ben_role: { ...text(20), display: "Role (user|siteadmin|superadmin)" },
      ben_active: { kind: "bool", display: "Active", default: true },
      // the build the person last booted on (release gate, 2026-10-31)
      ben_lastbuild: { ...text(60), display: "Last build" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_whoid"],
  },
  {
    // Standard Documents (docs/leanboard-standard-documents-plan.md,
    // Phase 1): one row per exposed SharePoint library. The reserved
    // ben_listid "__app__" row carries the app-level docs config (site
    // URL, term group / org term set) in its configjson — same pattern
    // as the sitesettings "__app__" branding row. Nothing here is
    // authoritative about a document: SharePoint columns are the record,
    // these rows only say how LeanBoard presents them.
    schema: "ben_LTKDocLibrary",
    logical: "ben_ltkdoclibrary",
    display: "LTK Doc Library",
    plural: "LTK Doc Libraries",
    primaryNameMax: 200,
    columns: {
      ben_listid: { ...text(80), display: "List Id (GUID; __app__ = app row)", required: true },
      ben_siteurl: { ...text(400), display: "Site URL" },
      ben_libtype: { ...text(20), display: "Type (standard|record|working|revision|template)" },
      ben_configjson: { ...memo(200000), display: "Library configuration (JSON)" },
    },
    key: ["ben_listid"],
  },
  {
    // Native-upload relay staging (doc-cards plan U0, 2026-08-08): the
    // app writes the picked file into ben_file; a deployment flow (the
    // cookbook's relay recipe) carries it on to SharePoint's staging
    // library and clears the row. Rows are TRANSIENT — anything old
    // here is a stalled relay, which is exactly what ben_status is for.
    schema: "ben_LTKUpload",
    logical: "ben_ltkupload",
    display: "LeanBoard Upload",
    plural: "LeanBoard Uploads",
    primaryNameMax: 300,
    columns: {
      ben_file: { kind: "file", maxKB: 32768, display: "File" },
      ben_targetlibrary: { ...text(200), display: "Target library" },
      ben_status: { ...text(20), display: "Status" },
    },
    // uploaders create rows and the probe (and users abandoning an
    // upload) delete their own — Delete is part of the contract
    role: { delete: true },
  },
  // ---- Issues (docs/leanboard-issues-plan.md, I0, 2026-08-12) ---------
  // In-app bug/idea reporting. Global read is a DECISION (Ben,
  // 2026-08-12): every user sees every issue, which powers
  // dedupe-at-source (+1 an existing report) and a known-issues
  // culture. Enum-ish columns follow the repo's text convention.
  {
    schema: "ben_LTKIssue",
    logical: "ben_ltkissue",
    display: "LeanBoard Issue",
    plural: "LeanBoard Issues",
    primaryNameMax: 300, // the reporter's one-liner IS the primary name
    columns: {
      ben_description: { ...memo(100000), display: "Description" },
      ben_kind: { ...text(10), display: "Kind (bug|idea)" },
      ben_area: { ...text(20), display: "Area (boards|cards|documents|settings|other)" },
      ben_status: {
        ...text(20),
        display: "Status (new|triaged|inprogress|done|declined|merged)",
      },
      ben_priority: { kind: "int", min: 0, max: 1000, display: "Priority (admin)" },
      ben_reporteremail: { ...text(200), display: "Reporter email" },
      ben_reportername: { ...text(200), display: "Reporter name" },
      ben_context: { ...memo(20000), display: "Context (JSON)" },
      ben_resolution: { ...memo(20000), display: "Resolution" },
    },
    // issues are never deleted — merged, done or declined; the row is
    // the audit trail
    role: { delete: false },
  },
  {
    // one row per attachment — pasted screenshots ride ben_file via the
    // SDK's uploadFileToRecord (the U0-proven road)
    schema: "ben_LTKIssueFile",
    logical: "ben_ltkissuefile",
    display: "LeanBoard Issue File",
    plural: "LeanBoard Issue Files",
    primaryNameMax: 300,
    columns: {
      ben_file: { kind: "file", maxKB: 8192, display: "File" },
      ben_caption: { ...text(300), display: "Caption" },
    },
    // a reporter removing their own screenshot before sending
    role: { delete: true },
  },
  {
    // the update thread; audience=internal rows never render in
    // reporter-facing surfaces
    schema: "ben_LTKIssueMessage",
    logical: "ben_ltkissuemessage",
    display: "LeanBoard Issue Message",
    plural: "LeanBoard Issue Messages",
    primaryNameMax: 300,
    columns: {
      ben_body: { ...memo(20000), display: "Body" },
      ben_authoremail: { ...text(200), display: "Author email" },
      ben_authorname: { ...text(200), display: "Author name" },
      ben_audience: { ...text(10), display: "Audience (reporter|internal)" },
    },
    role: { delete: false },
  },
  {
    // Governed hashtags (docs/leanboard-relationships-plan.md H1,
    // 2026-08-13): anyone proposes, document controllers approve —
    // approval CREATES the term in the Hashtags set (the 5F road), so
    // the term store never holds an unvetted label. Proposals are the
    // pending report; they are never deleted (the decision is the
    // record).
    schema: "ben_LTKTagProposal",
    logical: "ben_ltktagproposal",
    display: "LeanBoard Tag Proposal",
    plural: "LeanBoard Tag Proposals",
    primaryNameMax: 200, // the proposed label IS the primary name
    columns: {
      ben_note: { ...memo(4000), display: "Why this tag (proposer's note)" },
      ben_status: { ...text(10), display: "Status (pending|approved|declined)" },
      ben_proposeremail: { ...text(200), display: "Proposer email" },
      ben_proposername: { ...text(200), display: "Proposer name" },
      ben_decision: { ...memo(4000), display: "Decision note" },
      ben_termid: { ...text(40), display: "Created term id (on approve)" },
      // the document the proposal was raised on (issue 2, 2026-10-19):
      // approval puts the minted tag on it
      ben_docsite: { ...text(500), display: "Document site url" },
      ben_doclistid: { ...text(40), display: "Document list id" },
      ben_docuid: { ...text(40), display: "Document unique id" },
      ben_docname: { ...text(255), display: "Document name (display)" },
    },
    role: { delete: false },
  },
  {
    // Document flags (issue 23, Ben 2026-10-19): any reader flags a
    // SharePoint document for review — a level from the app-managed
    // list, a comment, an optional screenshot — without a check-out;
    // the owners hear on Teams, controllers triage, Mark reviewed
    // offers to close. A flag raised in an ingestion task is re-pointed
    // at the destination item when the file lands. Closed, never
    // deleted: the flag is the record.
    schema: "ben_LTKDocFlag",
    logical: "ben_ltkdocflag",
    display: "LeanBoard Document Flag",
    plural: "LeanBoard Document Flags",
    primaryNameMax: 300, // "<level> — <document>"
    columns: {
      ben_docsite: { ...text(500), display: "Document site url" },
      ben_doclistid: { ...text(40), display: "Document list id" },
      ben_docitemid: { ...text(20), display: "Document item id" },
      ben_docuid: { ...text(40), display: "Document unique id" },
      ben_docname: { ...text(255), display: "Document name (display)" },
      ben_docversion: { ...text(20), display: "Document version when flagged" },
      ben_level: { ...text(100), display: "Review level" },
      ben_comment: { ...memo(20000), display: "Comment" },
      ben_status: { ...text(10), display: "Status (open|closed)" },
      ben_source: { ...text(12), display: "Raised from (register|ingestion)" },
      ben_flaggeremail: { ...text(200), display: "Flagged by (email)" },
      ben_flaggername: { ...text(200), display: "Flagged by (name)" },
      ben_flaggedat: { ...text(40), display: "Flagged at (ISO)" },
      ben_closedbyemail: { ...text(200), display: "Closed by (email)" },
      ben_closedbyname: { ...text(200), display: "Closed by (name)" },
      ben_closedat: { ...text(40), display: "Closed at (ISO)" },
      ben_resolution: { ...memo(4000), display: "Closing note" },
      ben_screenshot: { kind: "file", maxKB: 8192, display: "Screenshot" },
    },
    role: { delete: false },
  },
  {
    // Health checks (health-checks-proposal-2026-10.md, Ben 2026-10-21):
    // one row per completed (or draft) maturity check on a scope — a
    // sub-pillar at an org, an initiative, a meeting board, an org
    // level for documents — with the criteria FROZEN into it. One per
    // scope per day; editable 7 days then locked; never deleted once
    // submitted (void with a reason instead); a draft row may be
    // discarded.
    schema: "ben_LTKHealthCheck",
    logical: "ben_ltkhealthcheck",
    display: "LeanBoard Health Check",
    plural: "LeanBoard Health Checks",
    primaryNameMax: 300,
    columns: {
      ben_type: { ...text(20), display: "Type (priorities|initiative|cadence|documents)" },
      ben_site: { ...text(100), display: "Site" },
      ben_scopekey: { ...text(200), display: "Scope key" },
      ben_scopelabel: { ...text(300), display: "Scope label" },
      ben_scopejson: { ...memo(4000), display: "Scope (JSON)" },
      ben_date: { ...text(10), display: "Check date (ISO)" },
      ben_status: { ...text(10), display: "Status (draft|submitted|void)" },
      ben_criteriajson: { ...memo(1048576), display: "Criteria as frozen (JSON)" },
      ben_answersjson: { ...memo(100000), display: "Answers (JSON)" },
      ben_score: { ...text(10), display: "Score 0–5 (one decimal)" },
      ben_scorejson: { ...memo(8000), display: "Score detail (JSON)" },
      ben_wentwell: { ...memo(20000), display: "What went well" },
      ben_betterif: { ...memo(20000), display: "Even better if" },
      ben_assessoremail: { ...text(200), display: "Assessor email" },
      ben_assessorname: { ...text(200), display: "Assessor name" },
      ben_createdat: { ...text(40), display: "Created at (ISO)" },
      ben_submittedat: { ...text(40), display: "Submitted at (ISO)" },
      ben_editedbyemail: { ...text(200), display: "Last edited by (email)" },
      ben_editedbyname: { ...text(200), display: "Last edited by (name)" },
      ben_editedat: { ...text(40), display: "Last edited at (ISO)" },
      ben_voidedbyname: { ...text(200), display: "Voided by (name)" },
      ben_voidedat: { ...text(40), display: "Voided at (ISO)" },
      ben_voidreason: { ...memo(4000), display: "Void reason" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    // a DRAFT may be discarded (the app never deletes a submitted check)
    role: { delete: true },
  },
  {
    // UAT runs (uat-proposal-2026-10.md, Ben 2026-10-19): a run picks
    // components, people and personas; its case snapshot is the list as
    // it stood at the start, so a later build cannot change what a run
    // tested. Never deleted: the run is the record.
    schema: "ben_LTKUatRun",
    logical: "ben_ltkuatrun",
    display: "LeanBoard UAT Run",
    plural: "LeanBoard UAT Runs",
    primaryNameMax: 200,
    columns: {
      ben_status: { ...text(10), display: "Status (planned|running|closed)" },
      ben_description: { ...memo(20000), display: "Instructions for the testers" },
      ben_componentsjson: { ...memo(4000), display: "Components (JSON keys)" },
      ben_appversion: { ...text(40), display: "App version at start" },
      ben_environment: { ...text(200), display: "Environment label" },
      ben_assigneesjson: { ...memo(100000), display: "Assignees (JSON [{whoId,email,name,personas}])" },
      ben_casesjson: { ...memo(1048576), display: "Case snapshot (JSON)" },
      ben_scope: { ...text(200), display: "Scope (all | since <version>)" },
      ben_createdbyemail: { ...text(200), display: "Created by (email)" },
      ben_createdbyname: { ...text(200), display: "Created by (name)" },
      ben_createdat: { ...text(40), display: "Created at (ISO)" },
      ben_closedbyemail: { ...text(200), display: "Closed by (email)" },
      ben_closedbyname: { ...text(200), display: "Closed by (name)" },
      ben_closedat: { ...text(40), display: "Closed at (ISO)" },
      ben_closingnote: { ...memo(20000), display: "Closing note" },
    },
    role: { delete: false },
  },
  {
    // One row per run + case + TESTER (decision 1): two people test the
    // same case independently. A fail carries the issue it raised.
    schema: "ben_LTKUatResult",
    logical: "ben_ltkuatresult",
    display: "LeanBoard UAT Result",
    plural: "LeanBoard UAT Results",
    primaryNameMax: 300,
    columns: {
      ben_caseid: { ...text(40), display: "Case id" },
      ben_outcome: { ...text(10), display: "Outcome (pass|fail|blocked|skipped)" },
      ben_note: { ...memo(20000), display: "Note" },
      ben_testeremail: { ...text(200), display: "Tester email" },
      ben_testername: { ...text(200), display: "Tester name" },
      ben_at: { ...text(40), display: "Recorded at (ISO)" },
      ben_issueid: { ...text(40), display: "Issue raised (ben_ltkissue id)" },
    },
    // a tester takes a tick back
    role: { delete: true },
  },
  {
    // Document ingestion (document-ingestion-proposal-2026-10.md, decision
    // 2): one row per ingestion task — a named sub-folder of the site's
    // ingestion library, its destination library, who prepares it, the
    // task defaults and the per-file run log. The name IS the task name.
    schema: "ben_LTKIngestionTask",
    logical: "ben_ltkingestiontask",
    display: "LeanBoard Ingestion Task",
    plural: "LeanBoard Ingestion Tasks",
    primaryNameMax: 200,
    columns: {
      ben_siteurl: { ...text(500), display: "Site url" },
      ben_sourcelistid: { ...text(40), display: "Ingestion library list id" },
      ben_folder: { ...text(600), display: "Task folder (server-relative url)" },
      ben_destlistid: { ...text(40), display: "Destination library list id" },
      ben_status: { ...text(10), display: "Status (open|running|closed)" },
      ben_assigneesjson: { ...memo(20000), display: "Assignees (JSON [{email,name}])" },
      ben_defaultsjson: { ...memo(20000), display: "Task defaults (JSON {internal: value})" },
      ben_logjson: { ...memo(1048576), display: "Run log (JSON)" },
      ben_createdbyemail: { ...text(200), display: "Created by (email)" },
      ben_createdbyname: { ...text(200), display: "Created by (name)" },
      ben_createdat: { ...text(40), display: "Created at (ISO)" },
      ben_closedat: { ...text(40), display: "Closed at (ISO)" },
      // 2026-10-29 (Ben): a task may be constrained to ONE LeanBoard site —
      // the Organisation unit and Process area editors then offer that
      // site's branches only; "" = any site (every task before this)
      ben_site: { ...text(100), display: "Site ('' = any)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    role: { delete: true },
  },
  {
    // MOVING APPROVED DOCUMENTS TO A NEW TEMPLATE (Ben, 2026-12-30): one
    // row a task. Its number is its folder's name in the holding library
    // and its id in the files shared with the converter
    // (docs/template-change-contract.md). docs/templateTaskModel.ts.
    schema: "ben_LTKTemplateTask",
    logical: "ben_ltktemplatetask",
    display: "LeanBoard Template Task",
    plural: "LeanBoard Template Tasks",
    primaryNameMax: 200,
    columns: {
      ben_taskno: { ...text(20), display: "Task number", required: true },
      ben_siteurl: { ...text(500), display: "Site url" },
      ben_listid: { ...text(40), display: "Holding library list id" },
      ben_folder: { ...text(600), display: "Task folder (server-relative url)" },
      ben_status: { ...text(12), display: "Status (preparing|open|closed|cancelled)" },
      ben_templatejson: { ...memo(4000), display: "Template (JSON {uid, itemId, name, version})" },
      ben_words: { ...text(200), display: "Words beside the version number" },
      ben_logjson: { ...memo(1048576), display: "Log (JSON)" },
      ben_createdbyemail: { ...text(200), display: "Created by (email)" },
      ben_createdbyname: { ...text(200), display: "Created by (name)" },
      ben_createdat: { ...text(40), display: "Created at (ISO)" },
      ben_closedat: { ...text(40), display: "Closed at (ISO)" },
    },
    key: ["ben_taskno"],
    role: { delete: true }, // a task that could not be set up leaves no row
  },
  {
    // …and one row a document in a task: Start revision finds a
    // document's task by its file id, and an owner finds what waits for
    // them, without reading a task whole. The primary name is the file's.
    schema: "ben_LTKTemplateDoc",
    logical: "ben_ltktemplatedoc",
    display: "LeanBoard Template Document",
    plural: "LeanBoard Template Documents",
    primaryNameMax: 400,
    columns: {
      ben_rowkey: { ...text(40), display: "Task number and document key", required: true },
      ben_taskno: { ...text(20), display: "Task number" },
      ben_dockey: { ...text(10), display: "Document key in the task's files" },
      ben_siteurl: { ...text(500), display: "Site url" },
      ben_listid: { ...text(40), display: "Library list id" },
      ben_itemid: { ...text(20), display: "List item id" },
      ben_uid: { ...text(40), display: "File unique id" },
      ben_status: { ...text(16), display: "Status (converting|toCheck|withOwner|rejected|publishing|failed|published|removed)" },
      ben_statusat: { ...text(40), display: "Status set at (ISO)" },
      ben_reason: { ...memo(4000), display: "Reason, in words" },
      ben_round: { ...text(6), display: "Round last sent to the converter" },
      ben_sourceversion: { ...text(20), display: "Version copied" },
      ben_publishedversion: { ...text(20), display: "Version published" },
      ben_ownersjson: { ...memo(4000), display: "Owners asked (JSON [{email,name}])" },
      ben_checkjson: { ...memo(1048576), display: "Wording check and converter's result (JSON)" },
      ben_commentsjson: { ...memo(100000), display: "Comments on the converted file (JSON)" },
      ben_decisionjson: { ...memo(4000), display: "Decision (JSON)" },
    },
    key: ["ben_rowkey"],
    role: { delete: true },
  },
  {
    // PLACES (Ben, 2026-12-29: "We do need to have proper IDs in place"):
    // one row for each company, site, department, area and team. The id is
    // permanent; the name is what people see, wherever a record holds the
    // id (shared/schema/places.ts). Archived, never deleted.
    schema: "ben_LTKPlace",
    logical: "ben_ltkplace",
    display: "LeanBoard Place",
    plural: "LeanBoard Places",
    primaryNameMax: 100,
    columns: {
      ben_placeid: { ...text(40), display: "Place id", required: true },
      ben_parentid: { ...text(40), display: "Parent place id" },
      ben_level: { ...text(12), display: "Level (company, site, department, area, team)" },
      ben_wasjson: { ...memo(4000), display: "Earlier names (JSON)" },
      ben_isarchived: { kind: "bool", display: "Archived", default: false },
      ben_keptjson: { ...memo(20000), display: "Kept for a restore (JSON)" },
    },
    key: ["ben_placeid"],
    role: { delete: false },
  },
  {
    // The process model (term-store-proposal-2026-10.md §6, 2026-10-12):
    // one row per node at every level — 0 a process TYPE (Mine, Refinery,
    // Smelter), 1 an area, 2 a process, 3 a sub-process. A site is
    // assigned a type; a node's local names per site ride as JSON; the
    // term binding is the synced term's id. Archived, never deleted,
    // once anything references a node.
    schema: "ben_LTKProcessNode",
    logical: "ben_ltkprocessnode",
    display: "LeanBoard Process Node",
    plural: "LeanBoard Process Nodes",
    primaryNameMax: 200,
    columns: {
      ben_nodeid: { ...text(40), display: "Node id", required: true },
      ben_parentid: { ...text(40), display: "Parent node id" },
      ben_level: { ...text(2), display: "Level (0 type · 1 area · 2 process · 3 sub-process)" },
      ben_order: { ...text(10), display: "Order (numeric string)" },
      ben_termid: { ...text(40), display: "Bound term id" },
      ben_aliasesjson: { ...memo(20000), display: "Local names per site (JSON)" }, // retired 2026-10-29 (features-plan-2026-10-29 §1): read by the migration only
      ben_isarchived: { kind: "bool", display: "Archived", default: false },
      // features-plan-2026-10-29 feature 1: a SITE owns its own tree (its
      // root node carries the site name, level 0, ben_site = the site);
      // "" = a node of the CENTRAL hierarchy (today's type trees). A site
      // node soft-links to one central node for cross-site comparison;
      // "" = inherit the nearest linked ancestor's link.
      ben_site: { ...text(100), display: "Site ('' = central)" },
      ben_centralnodeid: { ...text(40), display: "Central node id (soft link)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_nodeid"],
    role: { delete: true },
  },
  {
    // +1/subscribe — the update fan-out audience beyond the reporter
    schema: "ben_LTKIssueWatch",
    logical: "ben_ltkissuewatch",
    display: "LeanBoard Issue Watch",
    plural: "LeanBoard Issue Watches",
    primaryNameMax: 300,
    columns: {
      ben_email: { ...text(200), display: "Watcher email" },
      ben_watchername: { ...text(200), display: "Watcher name" },
    },
    // un-+1 is a delete of your own watch row
    role: { delete: true },
  },
  // ---- Value driver tree (P9a, 2026-09-01; design spec §3 + review) ----
  {
    // One row per node. Structure is period-free; VALUES are dated —
    // valuesjson = {period: {baseline, plan, forecast, actual}}; the
    // value-change log rides historyjson (capped, newest first). Leading
    // nodes (kind=leading) hang off a driver with a dashed edge and
    // never enter a formula. Formulas reference children as {id}.
    schema: "ben_LTKValueDriver",
    logical: "ben_ltkvaluedriver",
    display: "LTK Value Driver",
    plural: "LTK Value Drivers",
    primaryNameMax: 200,
    columns: {
      ben_driverid: { ...text(40), display: "Driver Id", required: true },
      ben_site: { ...text(100), display: "Site" },
      ben_parentid: { ...text(40), display: "Parent Id" }, // "" = root
      ben_definition: { ...memo(2000), display: "Definition" },
      ben_unit: { ...text(40), display: "Unit" },
      ben_source: { ...text(200), display: "Source (in words)" },
      ben_sourceurl: { ...text(1000), display: "Source link" },
      ben_processnodeid: { ...text(40), display: "Process (node id)" }, // optional, term-store-proposal §6
      ben_kind: { ...text(10), display: "Kind (driver|leading)" },
      ben_formula: { ...memo(2000), display: "Formula" },
      ben_cadence: { ...text(10), display: "Cadence" },
      ben_aggregate: { ...text(10), display: "Aggregate" },
      ben_valuesource: { ...text(10), display: "Value source (manual|metric)" },
      ben_formatjson: { ...text(200), display: "Format (JSON)" },
      ben_trackingjson: { ...memo(4000), display: "Tracking (JSON)" }, // {kind: value|goodbad|picklist, options:[{label,state}]}
      ben_order: { kind: "int", min: 0, max: 100000, display: "Order" },
      ben_valuesjson: { ...memo(100000), display: "Values (JSON)" },
      ben_historyjson: { ...memo(50000), display: "Value history (JSON)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_driverid"],
    role: { delete: true },
  },
  {
    // A saved what-if: toggles + deltas per driven initiative, assumed
    // effects (judgement, drawn dashed) per driver. Adopt-as-forecast
    // writes LEAF forecasts on the driver rows, never here.
    schema: "ben_LTKVdtScenario",
    logical: "ben_ltkvdtscenario",
    display: "LTK VDT Scenario",
    plural: "LTK VDT Scenarios",
    primaryNameMax: 200,
    columns: {
      ben_scenarioid: { ...text(40), display: "Scenario Id", required: true },
      ben_site: { ...text(100), display: "Site" },
      ben_period: { ...text(40), display: "Period" },
      ben_authorid: { ...text(80), display: "Author (whoId)" },
      ben_author: { ...text(120), display: "Author" },
      ben_at: { kind: "datetime", display: "Saved at" },
      ben_togglesjson: { ...memo(20000), display: "Toggles (JSON)" },
      ben_assumedjson: { ...memo(10000), display: "Assumed effects (JSON)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_scenarioid"],
    role: { delete: true },
  },
  // ---- Cascaded priorities (P0, 2026-08-19; plan:
  //      docs/leanboard-cascade-improvement-plan.md) --------------------
  {
    // Company-level strategic pillars, two levels: L1 "medium-term
    // strategy" (parent) and L2 "strategic objectives" (matrix columns).
    schema: "ben_LTKPillar",
    logical: "ben_ltkpillar",
    display: "LeanBoard Pillar",
    plural: "LeanBoard Pillars",
    primaryNameMax: 200,
    columns: {
      ben_pillarid: { ...text(40), display: "Pillar Id", required: true },
      ben_level: { kind: "int", display: "Level (1 or 2)" },
      ben_color: { ...text(20), display: "Colour" },
      ben_order: { kind: "int", display: "Order" },
      ben_active: { kind: "bool", display: "Active", default: true },
      ben_company: { ...text(100), display: "Company" },
      // the span a pillar is in force (2026-10-02): the year picker shows
      // the pillars live in the viewed year; blank = open at that end
      ben_fromperiod: { ...text(40), display: "From period" },
      ben_toperiod: { ...text(40), display: "To period" },
      // a pillar renamed or re-parented "from a year" ends and a successor
      // row starts, naming the row it follows (2026-11-16, issue 4)
      ben_succeedsid: { ...text(40), display: "Succeeds (pillar Id)" },
      // EVERY row it follows, as a JSON array of pillar ids (2026-11-26,
      // issue review report 1): two sub-pillars that merge into one are
      // both followed by it. The single id above stays the first.
      ben_succeedsjson: { ...memo(4000), display: "Succeeds — every row (JSON)" },
      // a site's own name for the pillar, site → label (2026-12-24, issue
      // 13): the company's name shows wherever a site has none. Written
      // one column at a time, from the row as it stands.
      ben_sitenamesjson: { ...memo(8000), display: "Site names (JSON)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_pillarid"],
    role: { delete: true },
  },
  {
    // A priority belongs to ONE originating org (company/site/department/
    // area by name — the boards' org dictionary; blank levels = higher
    // node). Cascading = assignments; customising = a child row (parent
    // lookup). Status: active | completed | archived | retired.
    schema: "ben_LTKPriority",
    logical: "ben_ltkpriority",
    display: "LeanBoard Priority",
    plural: "LeanBoard Priorities",
    primaryNameMax: 400,
    columns: {
      ben_priorityid: { ...text(40), display: "Priority Id", required: true },
      ben_statement: { ...memo(2000), display: "Statement" },
      // one paragraph under the title on a tile (issue review 2026-12-02,
      // issue 1): 300 characters, no line breaks — Notes stays the long one
      ben_shortdescription: { ...text(300), display: "Short description" },
      ben_company: { ...text(100), display: "Company" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      ben_ownerid: { ...text(120), display: "Owner (whoId)" },
      ben_ownername: { ...text(200), display: "Owner name" },
      ben_period: { ...text(40), display: "Start period" }, // the span's start (2026-10-02; was the one period)
      ben_toperiod: { ...text(40), display: "End period" }, // stamped at close from the closing date; "" = open
      ben_plannedend: { ...text(40), display: "Planned end" }, // optional; past it while open = review flag
      ben_status: { ...text(20), display: "Status" },
      ben_statusreason: { ...memo(2000), display: "Status reason" },
      ben_order: { kind: "int", display: "Order" },
      ben_primaryinitiativeid: { ...text(40), display: "Primary initiative Id" },
      ben_notes: { ...memo(4000), display: "Notes" },
      // with no primary initiative, the metrics picked from the linked
      // initiatives as this priority's objectives (2026-11-16, issue 8):
      // [{initiativeId, metricKey}]
      ben_objectivesjson: { ...memo(4000), display: "Objectives (JSON)" },
      // the sub-pillars it sat under in earlier years (2026-11-16, issue
      // 4): [{pillarId, to}] — the ben_Pillar lookup stays its current home
      ben_placementsjson: { ...memo(4000), display: "Placements (JSON)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_priorityid"],
    role: { delete: true },
  },
  {
    // priority × receiving org: proposed | accepted | rejected | onhold |
    // completed, with the receiver's reason; child = the customised row
    // it produced, if any (adopt-as-is leaves it blank — decision 2).
    schema: "ben_LTKPriorityAssignment",
    logical: "ben_ltkpriorityassignment",
    display: "LeanBoard Priority Assignment",
    plural: "LeanBoard Priority Assignments",
    primaryNameMax: 400,
    columns: {
      ben_company: { ...text(100), display: "Company" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      ben_status: { ...text(20), display: "Status" },
      ben_reason: { ...memo(2000), display: "Reason" },
      ben_decidedbyid: { ...text(120), display: "Decided by (whoId)" },
      ben_decidedbyname: { ...text(200), display: "Decided by name" },
      ben_decidedat: { kind: "datetime", display: "Decided at" },
      ben_childpriorityid: { ...text(40), display: "Child priority Id" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    role: { delete: true },
  },
  {
    // The priority's history tab: created, cascaded, accepted/held/
    // rejected, revised, completed, carried forward — who/when/detail.
    schema: "ben_LTKPriorityEvent",
    logical: "ben_ltkpriorityevent",
    display: "LeanBoard Priority Event",
    plural: "LeanBoard Priority Events",
    primaryNameMax: 400,
    columns: {
      ben_kind: { ...text(40), display: "Kind" },
      ben_detailjson: { ...memo(4000), display: "Detail (JSON)" },
      ben_actorid: { ...text(120), display: "Actor (whoId)" },
      ben_actorname: { ...text(200), display: "Actor name" },
      ben_at: { kind: "datetime", display: "At" },
    },
    role: { delete: false },
  },
  {
    // Evidence attached to actions (decision 6) — the issue-file road.
    schema: "ben_LTKActionFile",
    logical: "ben_ltkactionfile",
    display: "LeanBoard Action File",
    plural: "LeanBoard Action Files",
    primaryNameMax: 300,
    columns: {
      ben_actionid: { ...text(40), display: "Action Id" },
      ben_file: { kind: "file", maxKB: 8192, display: "File" },
      ben_caption: { ...text(300), display: "Caption" },
      ben_uploadedbyid: { ...text(120), display: "Uploaded by (whoId)" },
    },
    role: { delete: true },
  },
  {
    // Attachments & links (2026-11-17, issue 5): evidence that lives with
    // an initiative or an action — a FILE (ben_file, the issue-file road)
    // or a LINK (ben_url), never both. Visibility follows the parent
    // (app-level, like confidentiality). Supersedes ben_ltkactionfile,
    // which no screen ever wrote to and which stays in the solution.
    schema: "ben_LTKAttachment",
    logical: "ben_ltkattachment",
    display: "LeanBoard Attachment",
    plural: "LeanBoard Attachments",
    primaryNameMax: 300,
    columns: {
      ben_parentkind: { ...text(20), display: "Parent kind" }, // initiative | action
      ben_parentid: { ...text(80), display: "Parent Id" },
      ben_file: { kind: "file", maxKB: 32768, display: "File" },
      ben_url: { ...text(2000), display: "Link" },
      ben_caption: { ...text(300), display: "Caption" },
      ben_filename: { ...text(300), display: "File name" },
      ben_sizekb: { kind: "int", min: 0, max: 2147483647, display: "Size (KB)" },
      ben_uploadedbyid: { ...text(120), display: "Uploaded by (whoId)" },
      ben_uploadedbyname: { ...text(200), display: "Uploaded by (name)" },
      ben_at: { ...text(30), display: "At (ISO)" },
    },
    role: { delete: true },
  },
  {
    // A FIELD INTERFACE (field-interface-plan-2026-11-29.md): a page for
    // frontline people, opened by a link or a QR code, that walks them
    // through up to three steps of tiles to a list of approved
    // documents. One row per interface, saved by itself — the Documents
    // configuration row has no room for them (its JSON column holds
    // 200 000 characters) and two site admins saving at once must not
    // overwrite each other. The definition is SELF-CONTAINED: the page
    // reads this row and nothing else before it shows its tiles.
    // ben_site "" = the whole company.
    schema: "ben_LTKDocInterface",
    logical: "ben_ltkdocinterface",
    display: "LeanBoard Document Interface",
    plural: "LeanBoard Document Interfaces",
    primaryNameMax: 200, // the interface's name, as its page titles it
    columns: {
      ben_interfaceid: { ...text(40), display: "Interface Id (in its links)", required: true },
      ben_site: { ...text(200), display: "Site (blank = whole company)" },
      ben_definitionjson: { ...memo(1048576), display: "Definition (JSON)" },
      ben_order: { kind: "int", display: "Order" },
      ben_modifiedbyname: { ...text(200), display: "Last saved by (name)" },
      ben_savedat: { ...text(40), display: "Last saved at (ISO)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_interfaceid"],
    role: { delete: true },
  },
  // ---- Improvement (P7 templates builder, 2026-08-19; design review 11a) ---
  {
    // An initiative template: method, stages (each mapped to PDCA, with an
    // optional gate = approver roles), roles, custom header fields,
    // mandatory metrics, and a TEMPLATE BOARD (a project-kind board with
    // isTemplate) whose slots carry stage + mandatory flags. Superadmin.
    schema: "ben_LTKInitiativeTemplate",
    logical: "ben_ltkinitiativetemplate",
    display: "LeanBoard Initiative Template",
    plural: "LeanBoard Initiative Templates",
    primaryNameMax: 200,
    columns: {
      ben_templateid: { ...text(40), display: "Template Id", required: true },
      ben_method: { ...text(60), display: "Method" }, // A3 · DMAIC · Kaizen · 8D · Project · Single action · custom
      ben_description: { ...memo(2000), display: "Description" },
      ben_singleaction: { kind: "bool", display: "Single action (no board)", default: false },
      ben_active: { kind: "bool", display: "Active", default: true },
      ben_order: { kind: "int", display: "Order" },
      ben_company: { ...text(100), display: "Company (blank = all)" },
      // the sites a template is offered at, as a JSON array of site names
      // (2026-12-24, issue 10): blank = every site of its company
      ben_sitesjson: { ...memo(4000), display: "Sites (JSON; blank = every site)" },
      ben_stagesjson: { ...memo(20000), display: "Stages (JSON)" },
      ben_rolesjson: { ...memo(10000), display: "Roles (JSON)" },
      ben_fieldsjson: { ...memo(10000), display: "Custom fields (JSON)" },
      ben_metricsjson: { ...memo(10000), display: "Mandatory metrics (JSON)" },
      ben_boardid: { ...text(80), display: "Template board Id" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_templateid"],
    role: { delete: true },
  },
  // ---- Improvement P5 (2026-08-20): initiatives. One row per initiative +
  // one event table for its history — the priorities pattern (the plan's
  // provisional junction tables folded into JSON columns, consistent with
  // boards/people; gate STATE is a JSON column, gate HISTORY is events).
  {
    schema: "ben_LTKInitiative",
    logical: "ben_ltkinitiative",
    display: "LeanBoard Initiative",
    plural: "LeanBoard Initiatives",
    primaryNameMax: 300,
    columns: {
      ben_initiativeid: { ...text(40), display: "Initiative Id", required: true },
      ben_templateid: { ...text(40), display: "Template Id" },
      ben_method: { ...text(60), display: "Method" }, // denormalised — survives template versions
      ben_description: { ...memo(4000), display: "Description" },
      ben_singleaction: { kind: "bool", display: "Single action", default: false },
      ben_company: { ...text(100), display: "Company" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      ben_stage: { ...text(60), display: "Current stage id" },
      ben_status: { ...text(20), display: "Status" }, // active | completed | archived
      ben_confidential: { kind: "bool", display: "Confidential", default: false },
      ben_flag: { ...text(20), display: "Flag" }, // "" | flag | escalated
      ben_flagnote: { ...text(400), display: "Flag note" },
      ben_endorsement: { kind: "bool", display: "Owner endorses completions", default: false },
      ben_period: { ...text(40), display: "Start period" }, // the span's start (2026-10-02)
      ben_toperiod: { ...text(40), display: "End period" }, // stamped when the initiative completes; "" = open
      ben_boardid: { ...text(80), display: "Board Id" },
      // the initiative's RESOLVED copy of stages/gates/mandatory/metrics at
      // creation (design 1.7's model note) — only propagating fields read
      // live from the template
      ben_snapshotjson: { ...memo(30000), display: "Template snapshot (JSON)" },
      ben_rolesjson: { ...memo(10000), display: "Roles (JSON)" }, // {roleKey:[{whoId,who}]}
      ben_prioritiesjson: { ...memo(4000), display: "Linked priorities (JSON)" }, // [{priorityId, primary}]
      // requests to link to a priority the person does not manage, waiting
      // on its organisation's managers (issue review 2026-12-21, issue 12).
      // Apart from the links ON PURPOSE: inside them, a build that does not
      // know requests would read one as a link and save it as one.
      ben_linkrequestsjson: { ...memo(4000), display: "Link requests (JSON)" }, // [{priorityId, by, byName, at, decided?}]
      ben_fieldsjson: { ...memo(8000), display: "Field values (JSON)" }, // {fieldKey: value}
      ben_metricsjson: { ...memo(10000), display: "Metrics (JSON)" },
      ben_gatejson: { ...memo(4000), display: "Pending gate (JSON)" },
      ben_stagetargetsjson: { ...memo(2000), display: "Stage target dates (JSON)" },
      ben_alsoorgsjson: { ...memo(4000), display: "Also shown in (orgs JSON)" }, // further departments an initiative is listed under (2026-09-17)
      // A PROBLEM is a light kind of initiative (cards proposal 2026-12-15,
      // piece 3): the same row, which grows into an initiative when it is
      // made one. `ben_kind` is "problem" until then; `ben_problemjson`
      // holds its own fixed fields (number, category, containment,
      // countermeasure, due, status, where it was raised, its team) and
      // STAYS once it is an initiative — the mark that it began as one.
      ben_kind: { ...text(40), display: "Kind" },
      ben_problemjson: { ...memo(100000), display: "Problem (JSON)" },
      ben_processnodeid: { ...text(40), display: "Process (node id)" }, // optional, term-store-proposal §6
      // the latest status update's moment (ISO), stamped as the comment
      // event is written (2026-11-17, the status rule's recency clock —
      // the Priorities screen must not read every event trail)
      ben_lastupdateat: { ...text(30), display: "Last update at (ISO)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    key: ["ben_initiativeid"],
    role: { delete: true },
  },
  {
    schema: "ben_LTKInitiativeEvent",
    logical: "ben_ltkinitiativeevent",
    display: "LeanBoard Initiative Event",
    plural: "LeanBoard Initiative Events",
    primaryNameMax: 400,
    columns: {
      ben_kind: { ...text(30), display: "Kind" }, // created·stagemove·gate·flag·health·comment·archived·reopened
      ben_detailjson: { ...memo(8000), display: "Detail (JSON)" },
      ben_actorid: { ...text(120), display: "Actor (whoId)" },
      ben_actorname: { ...text(200), display: "Actor name" },
      ben_at: { ...text(30), display: "At (ISO)" },
    },
    role: { delete: true },
  },
  {
    // A CASCADED MESSAGE (cards proposal 2026-12-15, piece 4): written at
    // one organisation, sent to chosen organisations beneath it, and
    // signed off by each as delivered. One row a message, however far it
    // travels; it is never copied. The row holds only what its WRITER
    // sets. Everything that happens to it at an organisation (sent,
    // signed off, a question, an answer) is a row of
    // ben_ltkmessagemark, so that two leaders signing off in the same
    // minute at separate meetings never overwrite each other. The five
    // address columns are the organisation that wrote it; ben_site is
    // what a card filters on. Dates are ISO days as text, as elsewhere.
    schema: "ben_LTKMessage",
    logical: "ben_ltkmessage",
    display: "LeanBoard Message",
    plural: "LeanBoard Messages",
    primaryNameMax: 400,
    columns: {
      ben_company: { ...text(100), display: "Company" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      ben_team: { ...text(100), display: "Team" },
      ben_details: { ...memo(20000), display: "Details" },
      ben_starts: { ...text(10), display: "Starts (ISO day)" },
      ben_due: { ...text(10), display: "Due (ISO day)" },
      ben_endedat: { ...text(30), display: "Ended at (ISO)" },
      ben_authorid: { ...text(120), display: "Written by (whoId)" },
      ben_authorname: { ...text(200), display: "Written by (name)" },
      ben_at: { ...text(30), display: "Written at (ISO)" },
      ben_datajson: { ...memo(100000), display: "Data (JSON)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    role: { delete: true },
  },
  {
    // One thing that happened to a message AT an organisation: it was
    // sent there (ben_kind "to", one row a SEND, its organisations
    // listed in the detail), taken off, signed off, a sign-off taken
    // back, a question, an answer, feedback, a change of its words.
    // Rows are only ever ADDED; what stands is read by folding them in
    // time order (app/src/messages/model.ts). ben_messageid is the
    // message row's id as text, the attachments' way: a card reads the
    // marks of the few messages it shows. The address columns are the
    // organisation the mark is ABOUT.
    schema: "ben_LTKMessageMark",
    logical: "ben_ltkmessagemark",
    display: "LeanBoard Message Mark",
    plural: "LeanBoard Message Marks",
    primaryNameMax: 200,
    columns: {
      ben_messageid: { ...text(40), display: "Message Id" },
      ben_kind: { ...text(30), display: "Kind" },
      ben_company: { ...text(100), display: "Company" },
      ben_site: { ...text(100), display: "Site" },
      ben_department: { ...text(100), display: "Department" },
      ben_area: { ...text(100), display: "Area" },
      ben_team: { ...text(100), display: "Team" },
      ben_detailjson: { ...memo(100000), display: "Detail (JSON)" },
      ben_actorid: { ...text(120), display: "Actor (whoId)" },
      ben_actorname: { ...text(200), display: "Actor name" },
      ben_at: { ...text(30), display: "At (ISO)" },
      ben_placeid: { ...text(40), display: "Place (id)" }, // beside the names, which are a copy (2026-12-29)
    },
    role: { delete: true },
  },
];

/** 1:N relationships (lookup column lives on the referencing table). */
export const LOOKUPS = [
  // ---- Improvement P5 ---------------------------------------------------
  {
    schemaName: "ben_ltkinitiative_events",
    referenced: "ben_ltkinitiative",
    referencing: "ben_ltkinitiativeevent",
    lookupSchema: "ben_Initiative",
    display: "Initiative",
  },
  // ---- Cascaded priorities (P0) ---------------------------------------
  {
    schemaName: "ben_ltkpillar_children",
    referenced: "ben_ltkpillar",
    referencing: "ben_ltkpillar",
    lookupSchema: "ben_ParentPillar",
    display: "Parent pillar",
  },
  {
    schemaName: "ben_ltkpillar_priorities",
    referenced: "ben_ltkpillar",
    referencing: "ben_ltkpriority",
    lookupSchema: "ben_Pillar",
    display: "Pillar",
  },
  {
    schemaName: "ben_ltkpriority_children",
    referenced: "ben_ltkpriority",
    referencing: "ben_ltkpriority",
    lookupSchema: "ben_ParentPriority",
    display: "Parent priority",
  },
  {
    schemaName: "ben_ltkpriority_assignments",
    referenced: "ben_ltkpriority",
    referencing: "ben_ltkpriorityassignment",
    lookupSchema: "ben_Priority",
    display: "Priority",
  },
  {
    schemaName: "ben_ltkpriority_events",
    referenced: "ben_ltkpriority",
    referencing: "ben_ltkpriorityevent",
    lookupSchema: "ben_Priority",
    display: "Priority",
  },
  {
    schemaName: "ben_ltkboard_instances",
    referenced: "ben_ltkboard",
    referencing: "ben_ltkboardinstance",
    lookupSchema: "ben_Board",
    display: "Board",
  },
  {
    schemaName: "ben_ltkboardinstance_carddata",
    referenced: "ben_ltkboardinstance",
    referencing: "ben_ltkcarddata",
    lookupSchema: "ben_Instance",
    display: "Instance",
  },
  {
    schemaName: "ben_ltkaction_people",
    referenced: "ben_ltkaction",
    referencing: "ben_ltkactionperson",
    lookupSchema: "ben_Action",
    display: "Action",
  },
  // ---- Issues (I0) ----------------------------------------------------
  {
    // merge target: a merged issue points at the issue it folded into
    schemaName: "ben_ltkissue_duplicates",
    referenced: "ben_ltkissue",
    referencing: "ben_ltkissue",
    lookupSchema: "ben_DuplicateOf",
    display: "Duplicate of",
  },
  {
    schemaName: "ben_ltkissue_files",
    referenced: "ben_ltkissue",
    referencing: "ben_ltkissuefile",
    lookupSchema: "ben_Issue",
    display: "Issue",
  },
  {
    schemaName: "ben_ltkissue_messages",
    referenced: "ben_ltkissue",
    referencing: "ben_ltkissuemessage",
    lookupSchema: "ben_Issue",
    display: "Issue",
  },
  {
    schemaName: "ben_ltkuatrun_results",
    referenced: "ben_ltkuatrun",
    referencing: "ben_ltkuatresult",
    lookupSchema: "ben_Run",
    display: "UAT run",
  },
  {
    schemaName: "ben_ltkissue_watches",
    referenced: "ben_ltkissue",
    referencing: "ben_ltkissuewatch",
    lookupSchema: "ben_Issue",
    display: "Issue",
  },
];
