// Site settings + user prefs IO — org tree assembly (per-site subtree
// rows → the orgJSON the wizard and hub share), protected times, and
// per-user preferences.

import { seenRecord } from "../help/dot";
import { companyKey, orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { parseTeams, serializeTeams, TeamDef } from "../../../shared/schema/teams";
import { parseSitePatterns, patternIdAt, teamsOnPlaces } from "../../../shared/schema/teamRosters";
import { bumpChange, memoRead, writing } from "./changes";
import type { Ben_ltksitesettingses } from "../generated/models/Ben_ltksitesettingsesModel";
import { Ben_ltksitesettingsesService } from "../generated/services/Ben_ltksitesettingsesService";
import { Ben_ltkuserprefsesService } from "../generated/services/Ben_ltkuserprefsesService";
import { parseHubTabs, serializeHubTabs } from "../../../shared/schema/hubTabs";
import { parseReleasePolicy, ReleasePolicy, serializeReleasePolicy } from "../../../shared/schema/release";
import {
  defaultPalette,
  defaultTitlePalette,
  PaletteEntry,
  parsePalette,
  withProtected,
} from "../../../shared/palette";
import { allWhere, eq, settle, upsertWhere } from "./dv";
import { orgTreeFromRows, protectedTimesForSite } from "./mappers";
import { placesInText } from "../../../shared/schema/places";
import { OrgDepartment, serializeDepartments } from "../../../shared/schema/meeting";
import { finder } from "./placeRows";
import { places } from "./places";
import { settingsNowOf } from "./placeSettings";

/** Reserved sitesettings row that carries app-level branding. */
export const APP_ROW = "__app__";

// ONE READ OF THE SETTINGS ROWS (2026-12-29). Some twenty functions
// below each read every site's whole row, one after another: opening
// Priorities asked eleven times, and each answer brought the logo, the
// health checks and the help words with it. They share one read of the
// light columns now, remembered for a minute. A big column is asked for
// by name, by the one function that needs it.
//
// - A new light column goes in LIGHT; tsc refuses a read of one that is
//   not there.
// - A write goes through `putSettings` (another store: `writing` on
//   SETTINGS_TOPIC), or a minute-old row is served after it.
// - What is read in order to be CHANGED and written back is read afresh
//   (`settingsNow`), never from here.
export const SETTINGS_TOPIC = "settings";

const LIGHT = [
  "ben_ltksitesettingsid", "ben_site", "ben_name", "ben_isarchived", "ben_siteorder", "ben_departments", "ben_hubtabs",
  "ben_companies", "ben_company", "ben_orgowners", "ben_orgvisions", "ben_improvementsettings", "ben_prioritysettings",
  "ben_meetingcategories", "ben_timezone", "ben_accent", "ben_rosterpatterns", "ben_statepalette", "ben_titlepalette",
  "ben_protectedtimes", "ben_teams", "ben_processtype",
] as const satisfies readonly (keyof Ben_ltksitesettingses)[];
export type SettingsRow = Pick<Ben_ltksitesettingses, (typeof LIGHT)[number]>;

/** The light columns as they stand in Dataverse now, the tree and what
 *  hangs on it in the names of today: a tree entry is its id (2026-12-30),
 *  so a name a rename has not reached here yet is never shown. The site's
 *  own name stays as the row has it: a write finds the row by it. */
async function settingsNow(filter?: string): Promise<SettingsRow[]> {
  const [rows, book] = await Promise.all([allWhere(Ben_ltksitesettingsesService.getAll, filter, [...LIGHT]) as Promise<SettingsRow[]>, places()]);
  if (book.empty) return rows;
  return rows.map((r) => {
    const { ben_site: _site, ben_name: _name, ben_placeid: _id, ...now } = settingsNowOf(r, book, finder(book), APP_ROW);
    return { ...r, ...now };
  });
}

/** Every site's row and the app's own, light columns, remembered. */
export function settingsRows(): Promise<SettingsRow[]> {
  return memoRead(SETTINGS_TOPIC, "light", () => settingsNow());
}

/** One site's row (or the app's, `APP_ROW`), from the shared read. */
async function settingsOf(site: string): Promise<SettingsRow | undefined> {
  return (await settingsRows()).find((r) => r.ben_site === site);
}

/** Write columns of one row: a site's, or the app's own. */
export function putSettings(site: string, fields: Partial<Ben_ltksitesettingses>): Promise<string> {
  return writing(
    SETTINGS_TOPIC,
    upsertWhere(Ben_ltksitesettingsesService, eq("ben_site", site), (row) => row.ben_ltksitesettingsid, {
      ben_site: site,
      ben_name: site === APP_ROW ? "App branding" : site,
      ...fields,
    })
  );
}

/** The org tree as JSON. Archived sites are LEFT OUT unless asked for —
 *  every picker, scope select and the priorities screen read this, and an
 *  archived site must vanish from all of them (Ben, 2026-08-19). */
export async function orgJson(includeArchived = false): Promise<string> {
  const rows = await settingsRows();
  return JSON.stringify(
    orgTreeFromRows(rows.filter((r) => r.ben_site !== APP_ROW && (includeArchived || r.ben_isarchived !== true)))
  );
}

/** Sites currently archived (rows kept, hidden everywhere). */
export async function archivedSites(): Promise<string[]> {
  const rows = await settingsRows();
  return rows
    .filter((r) => r.ben_site !== APP_ROW && r.ben_isarchived === true)
    .map((r) => r.ben_site ?? "")
    .filter((s) => s !== "");
}

export async function setSiteArchived(site: string, archived: boolean): Promise<void> {
  await putSettings(site, { ben_isarchived: archived });
}

/** Persist a site order (1-based, in the given sequence) — one upsert per site. */
export async function saveSiteOrder(sites: string[]): Promise<void> {
  let i = 1;
  for (const site of sites) {
    await putSettings(site, { ben_siteorder: i++ });
  }
}

/** Per-site hub tab enablement (shared/schema/hubTabs): null = all. */
export async function siteHubTabs(site: string): Promise<string[] | null> {
  if (site === "") return null;
  const row = await settingsOf(site);
  return parseHubTabs(row?.ben_hubtabs);
}

export async function allSiteHubTabs(): Promise<Record<string, string[] | null>> {
  const rows = await settingsRows();
  const out: Record<string, string[] | null> = {};
  for (const r of rows) if (r.ben_site && r.ben_site !== APP_ROW) out[r.ben_site] = parseHubTabs(r.ben_hubtabs);
  return out;
}

export async function saveSiteHubTabs(site: string, enabled: string[] | null): Promise<void> {
  await putSettings(site, { ben_hubtabs: serializeHubTabs(enabled) });
}

export interface Branding {
  appName: string;
  logo: string; // data URI or ""
  accent: string;
}

export async function branding(): Promise<Branding> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", APP_ROW), ["ben_appname", "ben_logo", "ben_accent"]);
  const r = rows[0];
  return {
    appName: r?.ben_appname ?? "",
    logo: r?.ben_logo ?? "",
    accent: r?.ben_accent ?? "",
  };
}

export async function saveBranding(b: Branding): Promise<void> {
  await writing("palettes", putSettings(APP_ROW, { ben_appname: b.appName, ben_logo: b.logo, ben_accent: b.accent }));
}

/**
 * The company level above sites (multi-site businesses). The canonical
 * list lives on the app row; each site row carries its ben_company. A
 * company mentioned on a site but missing from the list still shows.
 */
export async function companies(): Promise<string[]> {
  const rows = await settingsRows();
  const listed: string[] = (() => {
    try {
      const arr = JSON.parse(
        rows.find((r) => r.ben_site === APP_ROW)?.ben_companies ?? "[]"
      );
      return Array.isArray(arr) ? arr.filter((v) => typeof v === "string" && v !== "") : [];
    } catch {
      return [];
    }
  })();
  for (const r of rows) {
    const c = (r.ben_company ?? "").trim();
    if (r.ben_site !== APP_ROW && c !== "" && !listed.includes(c)) listed.push(c);
  }
  return listed;
}

export async function saveCompanies(list: string[]): Promise<void> {
  await putSettings(APP_ROW, { ben_companies: JSON.stringify(list) });
}

/** {site → company} for every real site row. */
export async function siteCompanies(): Promise<Record<string, string>> {
  const rows = await settingsRows();
  const out: Record<string, string> = {};
  for (const r of rows) {
    if (r.ben_site && r.ben_site !== APP_ROW) out[r.ben_site] = (r.ben_company ?? "").trim();
  }
  return out;
}

// ---- org owners (a person responsible for each org level) ----

/** A lightweight person reference — a real Entra identity. */
export interface PersonRef {
  whoId: string;
  who: string;
}

/** Per-site owners: the site itself, departments by name, areas by
 *  "department/area". Company owners live on the APP_ROW. */
export interface SiteOwners {
  site?: PersonRef;
  departments: Record<string, PersonRef>;
  areas: Record<string, PersonRef>;
}

const parseRef = (v: unknown): PersonRef | undefined => {
  const o = v as { whoId?: unknown; who?: unknown } | null;
  return o && typeof o.whoId === "string" && o.whoId !== ""
    ? { whoId: o.whoId, who: typeof o.who === "string" ? o.who : "" }
    : undefined;
};

function parseSiteOwners(raw: string): SiteOwners {
  const out: SiteOwners = { departments: {}, areas: {} };
  if (!raw.trim().startsWith("{")) return out;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    out.site = parseRef(o.site);
    for (const [k, v] of Object.entries((o.departments as object) ?? {})) {
      const ref = parseRef(v);
      if (ref) out.departments[k] = ref;
    }
    for (const [k, v] of Object.entries((o.areas as object) ?? {})) {
      const ref = parseRef(v);
      if (ref) out.areas[k] = ref;
    }
  } catch {
    /* fresh */
  }
  return out;
}

export async function siteOwners(site: string): Promise<SiteOwners> {
  const row = await settingsOf(site);
  return parseSiteOwners(row?.ben_orgowners ?? "");
}

/** Owners for every real site in one read (the org tree needs them all). */
export async function allSiteOwners(): Promise<Record<string, SiteOwners>> {
  const rows = await settingsRows();
  const out: Record<string, SiteOwners> = {};
  for (const r of rows) {
    if (r.ben_site && r.ben_site !== APP_ROW) {
      out[r.ben_site] = parseSiteOwners(r.ben_orgowners ?? "");
    }
  }
  return out;
}

export async function saveSiteOwners(site: string, owners: SiteOwners): Promise<void> {
  await putSettings(site, { ben_orgowners: JSON.stringify(owners) });
}

/** Company owners, keyed by company name (stored on the APP_ROW). */
export async function companyOwners(): Promise<Record<string, PersonRef>> {
  const row = await settingsOf(APP_ROW);
  const out: Record<string, PersonRef> = {};
  const raw = row?.ben_orgowners ?? "";
  if (!raw.trim().startsWith("{")) return out;
  try {
    const o = JSON.parse(raw) as { companies?: Record<string, unknown> };
    for (const [k, v] of Object.entries(o.companies ?? {})) {
      const ref = parseRef(v);
      if (ref) out[k] = ref;
    }
  } catch {
    /* fresh */
  }
  return out;
}

export async function saveCompanyOwners(map: Record<string, PersonRef>): Promise<void> {
  await putSettings(APP_ROW, { ben_orgowners: JSON.stringify({ companies: map }) });
}

// ---- cascaded priorities (plan P0): owners map, visions, settings ----
//
// Owners are the ORG EDITOR's owners — one per node (company / site /
// department / area) in ben_orgowners — and nowhere else (Ben,
// 2026-08-19: no separate owner lists under priorities). The model's
// OrgOwnersMap is built from them; areas are governed by their
// department (decision 7), so area owners are not consulted here.

/**
 * The model's owners map: org key ("company|site|department|area") →
 * the node's owner(s) for company, site and department nodes, read from
 * the org editor's ben_orgowners JSON.
 */
export async function orgOwnersMap(): Promise<Record<string, PersonRef[]>> {
  const [rows, siteCo] = await Promise.all([
    settingsRows(),
    siteCompanies(),
  ]);
  const out: Record<string, PersonRef[]> = {};
  const add = (key: string, ref: PersonRef | undefined) => {
    if (!ref) return;
    const list = (out[key] ??= []);
    if (!list.some((x) => x.whoId === ref.whoId)) list.push(ref);
  };
  for (const r of rows) {
    const raw = r.ben_orgowners ?? "";
    if (r.ben_site === APP_ROW) {
      let o: { companies?: Record<string, unknown> } = {};
      try {
        if (raw.trim().startsWith("{")) o = JSON.parse(raw) as typeof o;
      } catch {
        o = {};
      }
      for (const [k, v] of Object.entries(o.companies ?? {})) add(companyKey(k), parseRef(v));
      continue;
    }
    if (!r.ben_site) continue;
    const company = siteCo[r.ben_site] ?? "";
    const owners = parseSiteOwners(raw);
    add(orgKey(orgRef(company, r.ben_site)), owners.site);
    for (const [d, ref] of Object.entries(owners.departments)) {
      add(orgKey(orgRef(company, r.ben_site, d)), ref);
    }
  }
  return out;
}

// ---- vision statements (one per org node) ----

/** Every vision, keyed by org key. Site rows hold {site, departments:{}};
 *  the APP_ROW holds {companies:{}}. */
export async function orgVisions(): Promise<Record<string, string>> {
  const [rows, siteCo] = await Promise.all([
    settingsRows(),
    siteCompanies(),
  ]);
  const out: Record<string, string> = {};
  for (const r of rows) {
    const raw = r.ben_orgvisions ?? "";
    if (!raw.trim().startsWith("{")) continue;
    let o: Record<string, unknown> = {};
    try {
      o = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (r.ben_site === APP_ROW) {
      for (const [k, v] of Object.entries((o.companies as object) ?? {})) {
        if (typeof v === "string" && v.trim() !== "") out[companyKey(k)] = v;
      }
      continue;
    }
    if (!r.ben_site) continue;
    const company = siteCo[r.ben_site] ?? "";
    if (typeof o.site === "string" && o.site.trim() !== "") out[orgKey(orgRef(company, r.ben_site))] = o.site;
    for (const [k, v] of Object.entries((o.departments as object) ?? {})) {
      if (typeof v === "string" && v.trim() !== "") out[orgKey(orgRef(company, r.ben_site, k))] = v;
    }
  }
  return out;
}

/** Save one org node's vision (company → APP_ROW; site/department → the
 *  site row; areas have no vision of their own). */
export async function saveOrgVision(
  org: { company: string; site: string; department: string },
  text: string
): Promise<void> {
  const rowSite = org.site !== "" ? org.site : APP_ROW;
  const rows = await settingsNow(eq("ben_site", rowSite));
  let o: Record<string, unknown> = {};
  const raw = rows[0]?.ben_orgvisions ?? "";
  try {
    if (raw.trim().startsWith("{")) o = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    o = {};
  }
  if (org.site === "") {
    const companies = ((o.companies as Record<string, string>) ??= {});
    companies[org.company] = text;
  } else if (org.department === "") {
    o.site = text;
  } else {
    const departments = ((o.departments as Record<string, string>) ??= {});
    departments[org.department] = text;
  }
  await putSettings(rowSite, { ben_orgvisions: JSON.stringify(o) });
}

// ---- priorities settings (APP_ROW): RAG ratio + period definition ----

export async function improvementSettingsJson(): Promise<string> {
  const row = await settingsOf(APP_ROW);
  return row?.ben_improvementsettings ?? "";
}

/** The same as it stands now, for a change to be laid over. */
export async function improvementSettingsNow(): Promise<string> {
  return (await settingsNow(eq("ben_site", APP_ROW)))[0]?.ben_improvementsettings ?? "";
}

/** What `ben_improvementsettings` holds (data/schema.mjs). Everybody who
 *  fills a standard role at a site is in it, about 75 characters each. */
export const IMPROVEMENT_SETTINGS_MAX = 8000;

export async function saveImprovementSettingsJson(json: string): Promise<void> {
  if (json.length > IMPROVEMENT_SETTINGS_MAX)
    throw new Error(`There is no room left in the Improvement settings: they can hold ${IMPROVEMENT_SETTINGS_MAX.toLocaleString("en")} characters and this change needs ${json.length.toLocaleString("en")}. Take somebody off a standard role first`);
  await putSettings(APP_ROW, { ben_improvementsettings: json });
}

// ---- health checks (health-checks-proposal-2026-10.md, decision 1) ----
// The standard criteria on the APP_ROW; a site's switches and its own
// criteria on the site's row — one JSON column either way.

export async function healthStandardJson(): Promise<string> {
  // one column: the settings rows carry several large JSON blobs
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", APP_ROW), ["ben_ltksitesettingsid", "ben_healthchecks"]);
  return rows[0]?.ben_healthchecks ?? "";
}

export async function saveHealthStandardJson(json: string): Promise<void> {
  await writing("health", putSettings(APP_ROW, { ben_healthchecks: json }));
}

export async function healthSiteJson(site: string): Promise<string> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", site), ["ben_ltksitesettingsid", "ben_healthchecks"]);
  return rows[0]?.ben_healthchecks ?? "";
}

export async function saveHealthSiteJson(site: string, json: string): Promise<void> {
  await writing("health", putSettings(site, { ben_healthchecks: json }));
}

export async function prioritySettingsJson(): Promise<string> {
  const row = await settingsOf(APP_ROW);
  return row?.ben_prioritysettings ?? "";
}

/** Per-site priorities settings JSON (cascade customisation floor) — the
 *  same column, on the site's own row. */
export async function allSitePrioritySettings(): Promise<Record<string, string>> {
  const rows = await settingsRows();
  const out: Record<string, string> = {};
  for (const r of rows) if (r.ben_site && r.ben_site !== APP_ROW) out[r.ben_site] = r.ben_prioritysettings ?? "";
  return out;
}

export async function saveSitePrioritySettingsJson(site: string, json: string): Promise<void> {
  await putSettings(site, { ben_prioritysettings: json });
}

export async function savePrioritySettingsJson(json: string): Promise<void> {
  await putSettings(APP_ROW, { ben_prioritysettings: json });
}

export async function saveSiteCompany(site: string, company: string): Promise<void> {
  await putSettings(site, { ben_company: company });
}

/** A ritual (meeting) category; colour codes it across calendar/lists. */
export interface RitualCategory {
  name: string;
  color: string; // "#rrggbb" or "" (no colour)
}

export async function meetingCategories(): Promise<RitualCategory[]> {
  const row = await settingsOf(APP_ROW);
  try {
    const arr = JSON.parse(row?.ben_meetingcategories ?? "[]");
    if (!Array.isArray(arr)) return [];
    const out: RitualCategory[] = [];
    for (const item of arr) {
      // pre-colour rows stored plain strings
      if (typeof item === "string" && item !== "") out.push({ name: item, color: "" });
      else if (item && typeof item === "object" && typeof item.name === "string" && item.name !== "") {
        out.push({ name: item.name, color: typeof item.color === "string" ? item.color : "" });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function saveMeetingCategories(categories: RitualCategory[]): Promise<void> {
  await putSettings(APP_ROW, { ben_meetingcategories: JSON.stringify(categories) });
}

export interface SiteSettings {
  timezone: string;
  accent: string;
  /** [{name, pattern}] */
  rosterPatternsJson: string;
}

export async function siteSettings(site: string): Promise<SiteSettings> {
  const r = await settingsOf(site);
  return {
    timezone: r?.ben_timezone ?? "",
    accent: r?.ben_accent ?? "",
    rosterPatternsJson: r?.ben_rosterpatterns ?? "",
  };
}

export async function saveSiteSettings(site: string, s: SiteSettings): Promise<void> {
  // "rosters" AND "boards": a meeting's roster is read from here, so a
  // changed pattern must reach the boards already cached — and "teams",
  // which are read on the pattern's places as they are named today
  await writing(
    "rosters",
    writing(
      "teams",
      writing(
        "boards",
        putSettings(site, { ben_timezone: s.timezone, ben_accent: s.accent, ben_rosterpatterns: s.rosterPatternsJson })
      )
    )
  );
}

// ---- app state palette ------------------------------------------------------
// APP-level (the branding row), not per site: status colours are semantics —
// "good" must mean the same thing on every board and site, and a linked card
// must not change colours depending on which board renders it. A per-site
// OVERRIDE can layer on later exactly like accent does.

/** Both palettes' RAW stored JSON off the branding row, in one read
 *  ("" = defaults in force). */
export async function appPalettesJson(): Promise<{ states: string; titles: string }> {
  const row = await settingsOf(APP_ROW);
  return {
    states: row?.ben_statepalette ?? "",
    titles: row?.ben_titlepalette ?? "",
  };
}

/** Both app palettes, defaults when unset/unreachable. Cards SELECT from
 *  these entries; the app resolves selections to concrete colours. */
export async function appPalettes(): Promise<{
  states: import("../../../shared/palette").PaletteEntry[];
  titles: import("../../../shared/palette").PaletteEntry[];
}> {
  return memoRead("palettes", "app", () => appPalettesUncached());
}

async function appPalettesUncached(): Promise<{
  states: PaletteEntry[];
  titles: PaletteEntry[];
}> {
  try {
    const raw = await appPalettesJson();
    return {
      // the colours the app itself paints with are always in the list
      // (report 6, 2026-12-08): one a site removed comes back on read
      states: withProtected(parsePalette(raw.states)),
      titles: parsePalette(raw.titles, defaultTitlePalette),
    };
  } catch {
    return { states: defaultPalette(), titles: defaultTitlePalette() };
  }
}

export async function saveAppPalettes(states: string, titles: string): Promise<void> {
  await writing("palettes", putSettings(APP_ROW, { ben_statepalette: states, ben_titlepalette: titles }));
}

/** The release policy on the APP_ROW (release-gate-2026-10-31.md): the
 *  newest build any client has booted on, and the oldest still allowed.
 *  Read fresh — the gate decides on it. */
export async function releasePolicy(): Promise<ReleasePolicy> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", APP_ROW), ["ben_releasepolicy"]);
  return parseReleasePolicy(rows[0]?.ben_releasepolicy);
}

export async function saveReleasePolicy(p: ReleasePolicy): Promise<void> {
  await writing("release", putSettings(APP_ROW, { ben_releasepolicy: serializeReleasePolicy(p) }));
}

export interface SiteRosterPattern {
  /** Its identity (2026-12-15; `patternIdAt`). */
  id: string;
  name: string;
  pattern: string;
  baseDate: string; // "" when the site admin hasn't set one
  crews: string[];
  dayStart: string;
}

/** Named roster patterns for every real site, with their full setup.
 *  Cached (60 s, topic "rosters"): every board read asks, since a
 *  rostered meeting follows its site's pattern (2026-12-15). */
/** Each site's time zone, as Settings holds it (a site without one is left
 *  out). Whether the words name a zone is siteClock.ts's to say. */
export async function siteZones(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const r of await settingsRows()) {
    const zone = (r.ben_timezone ?? "").trim();
    if (r.ben_site && r.ben_site !== APP_ROW && zone !== "") out[r.ben_site] = zone;
  }
  return out;
}

export function rosterPatternLibrary(): Promise<Record<string, SiteRosterPattern[]>> {
  return memoRead("rosters", "all", rosterPatternLibraryUncached);
}

async function rosterPatternLibraryUncached(): Promise<
  Record<string, SiteRosterPattern[]>
> {
  const rows = await settingsRows();
  const out: Record<string, SiteRosterPattern[]> = {};
  for (const r of rows) {
    if (r.ben_site === APP_ROW || !r.ben_site) continue;
    try {
      const arr = JSON.parse(r.ben_rosterpatterns ?? "[]");
      if (Array.isArray(arr) && arr.length > 0) {
        out[r.ben_site] = arr
          // the identity is read by POSITION in the stored list, before
          // anything is filtered out (`patternIdAt`)
          .map((x, index) => (x && typeof x === "object" ? { ...x, id: patternIdAt(x.id, index) } : x))
          .filter((x) => x && typeof x.name === "string" && typeof x.pattern === "string")
          .map((x) => ({
            id: x.id as string,
            name: x.name,
            pattern: x.pattern,
            baseDate: typeof x.baseDate === "string" ? x.baseDate : "",
            crews: Array.isArray(x.crews) ? x.crews.map(String) : [],
            dayStart: typeof x.dayStart === "string" ? x.dayStart : "",
          }));
      }
    } catch {
      /* ignore malformed */
    }
  }
  return out;
}

export async function protectedTimesJson(site: string): Promise<string> {
  return protectedTimesForSite(await settingsRows(), site);
}

export async function saveProtectedTimes(site: string, timesJson: string): Promise<void> {
  await putSettings(site, { ben_protectedtimes: timesJson });
}

// ---- a site's teams (2026-12-15, cards proposal piece 1) -------------------
// Held BESIDE the tree, in a column of their own: `ben_departments` keeps
// the shape every build reads, so a build from before teams sees none.

/** Every real site's teams in one read. */
/** Cached (60 s, topic "teams"): a rostered meeting read asks. Each team
 *  is on its roster's place under the place's name of today
 *  (`teamsOnPlaces`), so no reader after this knows of a rename. */
export function allSiteTeams(): Promise<Record<string, TeamDef[]>> {
  return memoRead("teams", "all", allSiteTeamsUncached);
}

async function allSiteTeamsUncached(): Promise<Record<string, TeamDef[]>> {
  const rows = await settingsRows();
  const out: Record<string, TeamDef[]> = {};
  for (const r of rows) {
    if (r.ben_site && r.ben_site !== APP_ROW) out[r.ben_site] = teamsOnPlaces(parseTeams(r.ben_teams ?? ""), parseSitePatterns(r.ben_rosterpatterns));
  }
  return out;
}

export async function saveSiteTeams(site: string, teams: TeamDef[]): Promise<void> {
  await writing(
    "teams",
    putSettings(site, { ben_teams: serializeTeams(teams) })
  );
}

export async function saveSiteDepartments(site: string, departments: OrgDepartment[]): Promise<void> {
  // through writing(): `store/siteTree.ts` caches one site's tree under
  // "orgtree", and a change in Organisation must drop it as it lands
  await writing(
    "orgtree",
    putSettings(site, { ben_departments: serializeDepartments(departments) })
  );
}

/** A NEW site's row. Never a write over one that is there: its tree would
 *  go (2026-12-31). Dataverse compares names without case or accents, so
 *  "weipa" finds Weipa, and an archived site is found too. */
export async function addSite(site: string, company: string): Promise<void> {
  const there = await settingsNow(eq("ben_site", site));
  if (there.length > 0) throw new Error(`There is already a site called “${there[0].ben_site}”${there[0].ben_isarchived === true ? ", archived" : ""}.`);
  await writing("orgtree", putSettings(site, { ben_departments: serializeDepartments([]), ben_company: company }));
}

export async function userPrefsJson(whoId: string): Promise<string> {
  return (await userPrefsAndHelp(whoId)).prefs;
}

/** The person-row service, for `store/plan.ts` (2026-12-24). That file
 *  is in a chunk loaded on demand; had it imported the generated service
 *  itself, the service would have become a chunk of its own, shared by
 *  two, and its name one more entry in the shell's preload list — which
 *  put the shell 41 bytes over its ceiling. */
export const userPrefsService = Ben_ltkuserprefsesService;

/** The same ONE read, with the person's record of the screens they have
 *  opened help on beside it (a column of its own, `ben_helpseen`): the
 *  home screen hands that to the dot, so the dot costs no read. */
export async function userPrefsAndHelp(whoId: string): Promise<{ prefs: string; helpSeen: Record<string, string> }> {
  const rows = await allWhere(Ben_ltkuserprefsesService.getAll, eq("ben_userid", whoId));
  const kept = rows[0]?.ben_preferences ?? "";
  // what a person set for an organisation stays with it through a rename
  const prefs = kept !== "" ? placesInText(kept, await places()) : kept;
  return { prefs, helpSeen: seenRecord(prefs, rows[0]?.ben_helpseen ?? "") };
}

/** Merge a namespaced patch into the person's ben_preferences JSON
 *  (the hub's own keys ride at the top level; other areas — priorities —
 *  keep theirs under one key). Read-merge-write so neither side drops the
 *  other's keys; last write wins per key. */
export async function mergeUserPrefs(whoId: string, patch: Record<string, unknown>): Promise<void> {
  const raw = await userPrefsJson(whoId);
  let cur: Record<string, unknown> = {};
  try {
    const o = JSON.parse(raw || "{}") as unknown;
    if (o && typeof o === "object" && !Array.isArray(o)) cur = o as Record<string, unknown>;
  } catch {
    cur = {};
  }
  await saveUserPrefs(whoId, JSON.stringify({ ...cur, ...patch }));
}

/** This person has opened help on a surface: record the shape it had
 *  (help callouts, stage 4). The record has a column of its own,
 *  `ben_helpseen` (stage 3: the shared preferences are limited to 4,000
 *  characters), so nothing of any other area is touched. Returns
 *  everything the record holds, so the caller need not read it again;
 *  writes nothing when the entry is already there. */
export async function markHelpSeen(whoId: string, surface: string, mark: string): Promise<Record<string, string>> {
  const was = (await userPrefsAndHelp(whoId)).helpSeen;
  if (mark === "" || was[surface] === mark) return was;
  const seen = { ...was, [surface]: mark };
  await upsertWhere(
    Ben_ltkuserprefsesService,
    eq("ben_userid", whoId),
    (row) => row.ben_ltkuserprefsid,
    { ben_userid: whoId, ben_name: whoId, ben_helpseen: JSON.stringify(seen) }
  );
  return seen;
}

/** Every person's record of the screens they have opened help on, as it
 *  is kept — ONE small column of each row, and no names: the count of
 *  use in Settings → Help (stage 3 walk, item 5). */
export async function allHelpSeen(): Promise<string[]> {
  const rows = await allWhere(Ben_ltkuserprefsesService.getAll, undefined, ["ben_helpseen"]);
  return rows.map((r) => r.ben_helpseen ?? "").filter((v) => v !== "");
}

/** The app's own help words and links (stage 3): one JSON value on the
 *  app's row, read when help is first opened and by Settings → Help. */
export async function helpWordsJson(): Promise<string> {
  const rows = await allWhere(Ben_ltksitesettingsesService.getAll, eq("ben_site", APP_ROW), ["ben_helpwords"]);
  return rows[0]?.ben_helpwords ?? "";
}

export async function saveHelpWordsJson(json: string): Promise<void> {
  await putSettings(APP_ROW, { ben_helpwords: json });
}

export async function saveUserPrefs(whoId: string, prefsJson: string): Promise<void> {
  await upsertWhere(
    Ben_ltkuserprefsesService,
    eq("ben_userid", whoId),
    (row) => row.ben_ltkuserprefsid,
    { ben_userid: whoId, ben_name: whoId, ben_preferences: prefsJson }
  );
}
