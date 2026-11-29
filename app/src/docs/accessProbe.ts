// Access diagnostics (5G0) — measured answers to the two questions the
// request-edit-access build rests on, runnable by ANY signed-in user
// (that is the point: the interesting run is a NON-admin's):
//
//   1. Can this user write the app-side requests LEDGER? The ledger is
//      its own row (ben_listid "__requests__") in the doc-libraries
//      table — deliberately NOT the "__app__" config row, so a request
//      write can never clobber the docs configuration.
//   2. Can this user, as an Entra OWNER of the Temporary Document
//      Editors group, add and remove a member? (Self-add, verified,
//      removed — and skipped entirely if they are ALREADY a member, so
//      a live grant is never disturbed.)
//
// Also reports plain visibility facts (roster role, group links,
// memberships) — the same facts that would have self-diagnosed the
// 2026-08-05 "documents not set up" security-role incident. Output is
// status-only: names and outcomes, never tokens or URLs.

import {
  MembershipAnswer,
  accessGroup,
  isGroupMember,
  isGroupOwner,
  memberByFilter,
  memberByListing,
  memberByPath,
} from "../store/accessGroup";
import { identityReady, myAddresses } from "../identity";
import { inTime } from "../inTime";
import { currentViewer } from "../runtime";
import { viewerPerson } from "../store/people";
import { appDocsConfig, docsConfig } from "./docsStore";
// the ledger transport lives with the request flow it carries (5G2);
// the probe exercises the REAL one, not a copy
import { AccessRequest, readLedger, writeLedger } from "./accessRequests";

/** How long one question may take before the probe moves on. The probe
 *  is what a person runs when something is wrong, so it must always
 *  FINISH: a question that never answers is reported by name and the
 *  run goes on (issue review 2026-11-29: a run was photographed stopped
 *  after its roster line, with nothing to say which step it waited on). */
const STEP_MS = 15_000;
const within = <T>(p: Promise<T>, ms: number = STEP_MS): Promise<T> => inTime(p, ms);

export async function runAccessProbe(log: (line: string) => void): Promise<void> {
  const viewer = currentViewer();
  if (!viewer) {
    log("FAIL — no signed-in viewer (probe needs the hosted app).");
    return;
  }
  log(`Signed in as ${viewer.name} (${viewer.email}).`);
  // every address the app knows this person by (identity.ts): a person
  // whose mail address differs from their sign-in name was once not
  // recognised as an owner — this line says what "is this me" accepts
  await within(identityReady(), 5000).catch(() => undefined);
  const known = myAddresses();
  log(known.length > 1 ? `OK — also known by: ${known.filter((a) => a !== viewer.email.trim().toLowerCase()).join(", ")}.` : "INFO — known by the sign-in name only (the mail address is the same, or could not be read).");
  // what THIS boot saw — run right after following a share link on a
  // device, this line says whether the ltkdoc parameter ever arrived
  const { launchDebug, readResumeLog } = await import("../links");
  log(`INFO — launch: ${launchDebug()}`);
  // the resume TRAIL survives restarts (localStorage): scan, get stuck,
  // close the app, reopen, run this — the trail says what fired
  log(`INFO — resume trail:\n${readResumeLog()}`);

  // ---- roster + app access group (visibility facts) --------------------
  try {
    const me = await within(viewerPerson(viewer.objectId));
    log(
      me
        ? `OK — roster row found; app role: ${me.role}.`
        : "INFO — no roster row for this account (a super admin adds people under Settings → Users)."
    );
  } catch (e) {
    log(`FAIL — could not read the roster: ${trim(e)}`);
  }
  try {
    const ag = await within(accessGroup());
    if (ag) {
      const member = await within(isGroupMember(ag.id, viewer.objectId));
      log(`OK — app access group "${ag.name}": ${member ? "member" : "NOT a member"}.`);
    } else {
      log("INFO — no app access group configured.");
    }
  } catch (e) {
    log(`FAIL — could not read the app access group: ${trim(e)}`);
  }

  // ---- document groups (5G config) -------------------------------------
  let editorsId = "";
  let ownersId = "";
  let siteUrl = "";
  let spGroupName = "";
  try {
    const cfg = await within(appDocsConfig());
    const line = (label: string, id: string, name: string) =>
      log(id !== "" ? `OK — ${label} linked: ${name}.` : `INFO — ${label} not linked yet.`);
    line("Document controllers group", cfg.controllersGroupId, cfg.controllersGroupName);
    line("Owners & approvers group", cfg.ownersGroupId, cfg.ownersGroupName);
    log(
      cfg.spEditorsGroup !== ""
        ? `OK — SharePoint editors site group set: ${cfg.spEditorsGroup}.`
        : "INFO — no SharePoint editors site group set — grants cannot seat editors until it is."
    );
    editorsId = cfg.editorsGroupId;
    ownersId = cfg.ownersGroupId;
    siteUrl = cfg.siteUrl;
    spGroupName = cfg.spEditorsGroup;
  } catch (e) {
    log(`FAIL — could not read the documents configuration: ${trim(e)}`);
  }
  if (ownersId !== "") {
    try {
      const inPool = await within(isGroupMember(ownersId, viewer.objectId));
      log(`INFO — owners & approvers pool: ${inPool ? "member" : "not a member"}.`);
    } catch (e) {
      log(`FAIL — could not read the owners & approvers group: ${trim(e)}`);
    }
  }

  // ---- membership roads (2026-11-01) ------------------------------------
  // Ben: "it can take a while for document controller functions to
  // become visible". The gates list a whole Entra group through the
  // connector and test the set; Graph can answer for ONE user in one
  // unpaged call. Measured here, read-only, against the linked groups:
  // the listing (truth + baseline), the documented filter road, the
  // path road — each with the viewer AND a known non-member, so both
  // answer shapes are seen before any gate may trust a road.
  log("— Membership roads (one call per user vs listing the group) —");
  {
    const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const ms = (n: number) => (n < 950 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} s`);
    const t0 = clock();
    try {
      await within(appDocsConfig());
      log(`INFO — documents config row (fresh read): ${ms(clock() - t0)}.`);
    } catch (e) {
      log(`FAIL — documents config row: ${trim(e)}`);
    }
    const t1 = clock();
    try {
      await within(docsConfig());
      log(`INFO — documents config (session cache, shared with the register): ${ms(clock() - t1)}.`);
    } catch (e) {
      log(`FAIL — documents config: ${trim(e)}`);
    }
    const NOBODY = "00000000-0000-4000-8000-00000000c0de";
    const say = (label: string, a: MembershipAnswer) =>
      log(`${a.member === null ? "FAIL" : "OK"} — ${label}: ${a.member === null ? "no answer" : a.member ? "member" : "not a member"} in ${ms(a.ms)} (${a.note}).`);
    let cfgGroups: { label: string; id: string }[] = [];
    try {
      const cfg = await within(appDocsConfig());
      cfgGroups = [
        { label: "Document controllers", id: cfg.controllersGroupId },
        { label: "Owners & approvers", id: cfg.ownersGroupId },
      ].filter((g) => g.id !== "");
    } catch {
      cfgGroups = [];
    }
    if (cfgGroups.length === 0) log("SKIP — no document groups linked.");
    for (const g of cfgGroups) {
      log(`· ${g.label}`);
      const truth = await within(memberByListing(g.id, viewer.objectId));
      say("listing (today's road)", truth);
      const filterMe = await within(memberByFilter(g.id, viewer.objectId));
      say("filter road, you", filterMe);
      const filterNobody = await within(memberByFilter(g.id, NOBODY));
      say("filter road, a non-member", filterNobody);
      const pathMe = await within(memberByPath(g.id, viewer.objectId));
      say("path road, you", pathMe);
      const pathNobody = await within(memberByPath(g.id, NOBODY));
      say("path road, a non-member", pathNobody);
      const agrees = (me: MembershipAnswer, nobody: MembershipAnswer) =>
        truth.member !== null && me.member === truth.member && nobody.member === false;
      const verdicts: string[] = [];
      if (agrees(filterMe, filterNobody)) verdicts.push(`filter road agrees (${ms(filterMe.ms)} vs ${ms(truth.ms)} listing)`);
      if (agrees(pathMe, pathNobody)) verdicts.push(`path road agrees (${ms(pathMe.ms)} vs ${ms(truth.ms)} listing)`);
      log(verdicts.length > 0 ? `VERDICT — ${verdicts.join("; ")}.` : "VERDICT — no one-call road agreed with the listing; the gates keep listing.");
    }
  }

  // ---- probe 1: the requests ledger ------------------------------------
  log("— Ledger probe (the request-edit-access home) —");
  const marker = `probe:${viewer.objectId}:${Date.now()}`;
  // a WELL-FORMED entry — readLedger drops shapes a request never has
  const probeEntry: AccessRequest = {
    id: marker,
    listId: "",
    itemId: 0,
    uniqueId: marker,
    name: "access probe",
    who: { id: viewer.objectId, name: viewer.name, email: viewer.email },
    owners: [],
    reason: "access diagnostics probe entry",
    when: new Date().toISOString(),
  };
  try {
    const before = await within(readLedger());
    log(`OK — ledger row read (${before.length} entr${before.length === 1 ? "y" : "ies"}).`);
    await writeLedger([...before, probeEntry]);
    const after = await readLedger();
    if (after.some((e) => e.id === marker)) {
      log("OK — ledger write landed and read back.");
    } else {
      log("FAIL — the write reported success but the entry did not read back.");
    }
    await writeLedger(after.filter((e) => e.id !== marker));
    log("OK — probe entry removed.");
  } catch (e) {
    log(`FAIL — ledger write refused: ${trim(e)}`);
    log("   (The request flow would need per-user rows instead — the fallback design.)");
  }

  // ---- probe 3: the SHAREPOINT editors site group (5G3b) ---------------
  // The instant-effect route: site-group membership is evaluated live,
  // so a grant works on the next click. Measures (a) resolve + member
  // read as this user, (b) add/remove executed by a pool member whose
  // standing comes only through the NESTED Entra group in the owning
  // site group, (c) which body shape this tenant's REST accepts.
  log("— Site-group probe (instant-effect grants) —");
  if (siteUrl === "" || spGroupName === "") {
    log("SKIP — set the SharePoint editors site group under Settings → Access control first.");
  } else {
    const { addSiteGroupUser, fetchSiteGroupByName, fetchSiteGroupUsers, removeSiteGroupUser } =
      await import("./sp");
    const myLogin = `i:0#.f|membership|${viewer.email.trim().toLowerCase()}`;
    const resolved = await within(fetchSiteGroupByName(siteUrl, spGroupName));
    const groupId = Number(
      ((resolved.data ?? {}) as { Id?: unknown }).Id ?? 0
    );
    if (!resolved.ok || groupId <= 0) {
      log(`FAIL — could not resolve site group "${spGroupName}": ${resolved.status.slice(0, 200)}`);
    } else {
      log(`OK — site group resolved (id ${groupId}).`);
      const listUsers = async (): Promise<string[]> => {
        const r = await fetchSiteGroupUsers(siteUrl, groupId);
        if (!r.ok) throw new Error(r.status);
        const rows = ((r.data ?? {}) as { value?: { LoginName?: string }[] }).value ?? [];
        return rows.map((u) => (u.LoginName ?? "").toLowerCase());
      };
      try {
        const before = await listUsers();
        log(`OK — membership readable (${before.length} member${before.length === 1 ? "" : "s"}).`);
        if (before.includes(myLogin.toLowerCase())) {
          log("SKIP — you are ALREADY a member of the site group — add/remove not attempted, a live grant is never disturbed.");
        } else {
          let how = "plain JSON";
          let added = await addSiteGroupUser(siteUrl, groupId, myLogin);
          if (!added.ok) {
            how = "verbose envelope";
            added = await addSiteGroupUser(siteUrl, groupId, myLogin, true);
          }
          if (!added.ok) {
            log(`FAIL — self-add refused (both body shapes): ${added.status.slice(0, 250)}`);
            log("   (If you expected rights: is the OWNING site group's membership — via the nested Entra pool group — reaching you?)");
          } else {
            const nowIn = (await listUsers()).includes(myLogin.toLowerCase());
            log(
              nowIn
                ? `OK — self-add landed via ${how}, read back IMMEDIATELY (the instant-effect claim holds).`
                : `FAIL — the add (${how}) answered OK but did not read back.`
            );
            const removed = await removeSiteGroupUser(siteUrl, groupId, myLogin);
            const gone = removed.ok && !(await listUsers()).includes(myLogin.toLowerCase());
            log(
              gone
                ? "OK — self-remove landed; the group is back as it was."
                : `FAIL — remove did not land: ${removed.status.slice(0, 200)} — remove yourself in SharePoint.`
            );
          }
        }
      } catch (e) {
        log(`FAIL — could not read the site group's members: ${trim(e)}`);
        log("   (Set the group's 'Who can view membership' to Everyone.)");
      }
    }
  }

}
const trim = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e)).slice(0, 300);
