// People IO — the curated LTK People roster (the operative people list),
// plus Entra ID search through the Office 365 Users connector (the
// shared_office365users connection added via pac code add-data-source).

import { noteLogin } from "../logins";
import { Ben_ltkpeoplesService as PeoplesRows } from "../generated/services/Ben_ltkpeoplesService";
import { Office365UsersService } from "../generated/services/Office365UsersService";
import { currentViewer } from "../runtime";
import { syncPersonAccess } from "./accessGroup";
import { allWhere, eq, firstWhere, upsertWhere } from "./dv";
import { memoRead, writing } from "./changes";
import { personFromRow, RosterPerson } from "./mappers";

import { directoryAsks, mergeDirectoryHits } from "../../../shared/schema/personMatch";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkpeoplesService = placed(PeoplesRows, "people");
export async function listPeople(includeInactive = false): Promise<RosterPerson[]> {
  const rows = await allWhere(
    Ben_ltkpeoplesService.getAll,
    includeInactive ? undefined : "ben_active ne false",
    undefined,
    ["ben_name asc"]
  );
  return rows.map(personFromRow);
}

/** The people who belong to a TEAM, and where they sit — whoId → site,
 *  department, area, team (2026-12-15). Asked of the server for those
 *  rows only, and cached (topic "people"): every rostered meeting read
 *  wants it, and it must not cost a read of the whole roster. */
export function teamMembers(): Promise<Map<string, { who: string; site: string; department: string; area: string; team: string }>> {
  return memoRead("people", "team-members", async () => {
    const rows = await allWhere(Ben_ltkpeoplesService.getAll, "ben_active ne false and ben_team ne null");
    const out = new Map<string, { who: string; site: string; department: string; area: string; team: string }>();
    for (const r of rows) {
      const p = personFromRow(r);
      if (p.team !== "") out.set(p.whoId, { who: p.who, site: p.site, department: p.department, area: p.area, team: p.team });
    }
    return out;
  });
}

/**
 * Write a roster row. Access-group membership follows EVERY roster
 * write from here (not from individual call sites, which drift): the
 * sync is fire-and-forget and can never fail the roster edit — pass
 * `onAccessSyncError` where the UI should surface a failure.
 */
export async function upsertPerson(
  person: RosterPerson,
  onAccessSyncError?: (err: unknown) => void,
  opts: {
    /** a batch reconciles the group ONCE afterwards (team import) */
    skipAccessSync?: boolean;
    /** an org RENAME rewrites many people at once and then moves the
     *  action stamps itself, text for text (`renameOrgStamps`) */
    skipActionRestamp?: boolean;
  } = {}
): Promise<void> {
  // where they sat BEFORE this write (programme E13, 2026-11-25): a
  // person who moves org has their open actions stamped afresh, so the
  // organisation scope finds those actions where the person now sits
  const before =
    opts.skipActionRestamp === true
      ? null
      : await firstWhere(Ben_ltkpeoplesService.getAll, eq("ben_whoid", person.whoId), ["ben_ltkpeopleid", "ben_site", "ben_department", "ben_area", "ben_active"]).catch(() => null);
  // through writing(): every "people" reader drops its cache as the
  // row lands (issue 31, 2026-10-18 round: a changed site needed a
  // browser refresh because nothing was told)
  await writing(
    "people",
    upsertWhere(
      Ben_ltkpeoplesService,
      eq("ben_whoid", person.whoId),
      (row) => row.ben_ltkpeopleid,
      {
        ben_whoid: person.whoId,
        ben_name: person.who,
        ben_email: person.email,
        ben_crew: person.crew ?? "",
        ben_team: person.team ?? "",
        ben_site: person.site,
        ben_department: person.department,
        ben_area: person.area,
        ben_role: person.role === "user" ? "" : person.role,
        ben_active: person.active,
      }
    )
  );
  // a person NEW to the roster may already be on actions (picked from
  // the directory): those gain their place now
  const moved =
    opts.skipActionRestamp !== true &&
    (before === null
      ? person.site !== ""
      : (before.ben_site ?? "") !== person.site || (before.ben_department ?? "") !== person.department || (before.ben_area ?? "") !== person.area || (before.ben_active !== false) !== (person.active !== false));
  if (moved) {
    // behind the roster edit: it can never fail or slow it
    void import("./actionOrgs").then((m) => m.queueRestampPerson(person.whoId)).catch((err) => console.warn("action org stamps: restamp failed", err));
  }
  if (opts.skipAccessSync) return;
  void syncPersonAccess(person, currentViewer()?.objectId ?? "").catch((err) => {
    console.warn("access-group sync failed", err);
    onAccessSyncError?.(err);
  });
}

export interface EntraHit {
  objectId: string;
  displayName: string;
  mail: string;
  department: string;
}

/** Search Entra ID (Office 365 Users connector, SearchUserV2).
 *
 *  The connector takes ONE term and matches it its own way: several
 *  words ("ben ob") found nobody, an address's start ("ben.ob") did
 *  (measured by Ben in the app, 2026-12-22). So one word or an address
 *  is asked once, as before, and several words are asked up to three
 *  times (`directoryAsks`: as typed, joined as an address would be,
 *  and the longest word alone), the answers merged and the looser ones
 *  kept only where they pass the app's own people rule
 *  (`mergeDirectoryHits`). An ask that fails is left out; the search
 *  fails only when every ask does. */
export async function searchEntra(query: string): Promise<EntraHit[]> {
  const asks = directoryAsks(query);
  if (asks.length === 0) return [];
  const settled = await Promise.allSettled(asks.map((a) => Office365UsersService.SearchUserV2(a.term, a.top, true)));
  if (settled.every((r) => r.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;
  const answers = settled.map((r) =>
    r.status === "rejected"
      ? []
      : (r.value.data?.value ?? [])
          .filter((u) => u.Id)
          .map((u) => {
            // each hit's sign-in name is kept (logins.ts): a person picked
            // from this search is then written into SharePoint by the login
            // it knows them by, with no second lookup
            if (u.Mail && u.UserPrincipalName) noteLogin(u.Mail, u.UserPrincipalName);
            return {
              objectId: u.Id,
              displayName: u.DisplayName ?? u.UserPrincipalName ?? u.Id,
              mail: u.Mail ?? u.UserPrincipalName ?? "",
              department: u.Department ?? "",
            };
          })
  );
  return mergeDirectoryHits<EntraHit>(query, asks, answers, (h) => h.objectId, (h) => h.displayName, (h) => h.mail);
}

/** A person's SIGN-IN NAME, found from an address the app holds for
 *  them (usually their mail address). "" = the directory knows nobody
 *  by that address. Teams opens a chat by sign-in name, and a person's
 *  mail address is not always it (issue review 2026-11-29). */
export async function signInNameOf(address: string): Promise<string> {
  const a = address.trim().toLowerCase();
  if (a === "") return "";
  const result = await Office365UsersService.SearchUserV2(a, 5, true);
  const hit = (result.data?.value ?? []).find((u) => (u.Mail ?? "").toLowerCase() === a || (u.UserPrincipalName ?? "").toLowerCase() === a);
  const name = (hit?.UserPrincipalName ?? "").trim();
  noteLogin(a, name); // "" too: asked, and nobody is known by it
  return name;
}

export interface DirectoryProfile {
  jobTitle: string;
  /** true if the Entra account is enabled; false if disabled/revoked. */
  accountEnabled: boolean;
  /** false if the directory has no such account (deleted/unknown). */
  found: boolean;
  /** "found" / "absent" (the directory answered: no such account) /
   *  "error" (the lookup itself failed — a throttle, a connector
   *  hiccup, an email that is not the UPN). Only "absent" means the
   *  person has gone; an error is "not checked" (issue 11, 2026-10-18
   *  round: every error read as "left the business"). */
  state: "found" | "absent" | "error";
  /** The error's text, for a "not checked" line. */
  error?: string;
}

/**
 * Live directory read for one person (Office 365 Users, UserProfile V2 by
 * object id). Surfaces job title and whether the Entra account still
 * exists and is enabled — a disabled/missing account is a "revoked" user.
 * Never throws: a missing account resolves to found:false.
 */
export async function directoryProfile(whoId: string): Promise<DirectoryProfile> {
  const absent: DirectoryProfile = { jobTitle: "", accountEnabled: false, found: false, state: "absent" };
  if (whoId.trim() === "") return absent;
  try {
    const res = await Office365UsersService.UserProfile_V2(
      whoId,
      "jobTitle,accountEnabled,displayName"
    );
    const u = res.data;
    if (!u) return absent;
    return {
      jobTitle: u.jobTitle ?? "",
      accountEnabled: u.accountEnabled !== false,
      found: true,
      state: "found",
    };
  } catch (e) {
    // a 404 is the directory's own answer; anything else is the
    // lookup failing, which says nothing about the person
    const text = e instanceof Error ? e.message : String(e);
    if (/\b404\b|not ?found|does not exist|ResourceNotFound/i.test(text)) return absent;
    return { ...absent, state: "error", error: text.slice(0, 160) };
  }
}

/** The viewer's roster row, matched by Entra object id (whoId). */
/** A person's direct manager in the directory (Office 365 Users) — the
 *  "leader" a confidential action is visible to. "" = none / unknown.
 *  Cached for the session. */
export async function managerOf(whoId: string): Promise<string> {
  if (whoId.trim() === "") return "";
  return memoRead("managers", whoId, async () => {
    try {
      const res = await Office365UsersService.Manager(whoId);
      return res.data?.Id ?? "";
    } catch {
      return "";
    }
  });
}

/** Stamp the build the viewer booted on (release gate). A silent write:
 *  no cache bump, and only on a row that exists — a stranger's boot must
 *  not mint a roster row. */
export async function recordLastBuild(whoId: string, build: string): Promise<void> {
  const rows = await allWhere(Ben_ltkpeoplesService.getAll, eq("ben_whoid", whoId), ["ben_lastbuild"]);
  if (rows.length === 0 || rows[0].ben_lastbuild === build) return;
  await upsertWhere(Ben_ltkpeoplesService, eq("ben_whoid", whoId), (row) => row.ben_ltkpeopleid, { ben_whoid: whoId, ben_lastbuild: build });
}

export async function viewerPerson(entraObjectId: string): Promise<RosterPerson | null> {
  const rows = await allWhere(Ben_ltkpeoplesService.getAll, eq("ben_whoid", entraObjectId));
  return rows.length ? personFromRow(rows[0]) : null;
}

/** "user" | "siteadmin" | "superadmin" for the signed-in viewer. */
export async function viewerRole(entraObjectId: string): Promise<string> {
  const me = await viewerPerson(entraObjectId);
  return me?.role ?? "user";
}

/** True once any super admin exists — closes the bootstrap-code window. */
export async function superAdminExists(): Promise<boolean> {
  const rows = await allWhere(
    Ben_ltkpeoplesService.getAll,
    eq("ben_role", "superadmin"),
    ["ben_whoid"]
  );
  return rows.length > 0;
}
