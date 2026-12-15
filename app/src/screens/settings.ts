// Settings — tabbed, role-gated (v2 slice 2). My profile for everyone;
// Users for admins (super admins assign roles). The bootstrap code path
// promotes to super admin ONLY while the org has none (see
// leanboard-v2-plan.md challenge #1) — the code is public knowledge the
// moment it ships in a client bundle, so the empty-org window is the
// only thing that makes it safe.

import {
  defaultPalette,
  defaultTitlePalette,
  isProtectedPaletteKey,
  mintPaletteKey,
  parsePalette,
  protectedLabel,
  serializePalette,
  withProtected,
} from "../../../shared/palette";
import { settingsSection } from "../settingsSection";
import { mountSectionStrip } from "../settingsStrip";
import { isPhoneWindow } from "../phone";
import { copyText } from "../../../shared/ui/clipboard";
import { openDialog } from "../../../shared/ui/dialog";
import { clear, el } from "../../../shared/ui/dom";
import { draggableRow } from "../../../shared/ui/dragList";
import { statusChip } from "../../../shared/ui/format";
import { boardHash, boardUrl } from "../links";
import { bootFail, showLoading } from "../loading";
import { setLeaveGuard } from "../navGuard";
import { addTeam, removeTeam, renameTeam, teamNameProblem, teamsAfterAreaRemoved, teamsAfterAreaRename, teamsAfterDepartmentRemoved, teamsAfterDepartmentRename, teamsOf, updateTeam } from "../../../shared/schema/teams";
import { confirmRemoval, progressNote, promptConfirm, promptText, promptUnsaved } from "../prompts";
import { currentViewer, detectHost } from "../runtime";
import { EmulatedRole, effectivePerson, setViewAsRole, viewAsRole } from "../viewAs";
import {
  accessGroup,
  searchCandidateGroups,
  isGroupOwner,
  saveAccessGroup,
  syncAllAccess,
  SyncReport,
} from "../store/accessGroup";
import {
  isConfidentialBoard,
  listBoards,
  renameBoardsDepartment,
  renameBoardsSite,
  replicateBoard,
  setBoardArchived,
} from "../store/boards";
import {
  allSiteOwners,
  APP_ROW,
  appPalettesJson,
  branding,
  releasePolicy,
  saveAppPalettes,
  saveReleasePolicy,
  companies,
  companyOwners,
  meetingCategories,
  orgJson,
  PersonRef,
  renameCompany,
  renameSiteRow,
  rosterPatternLibrary,
  saveCompanies,
  saveCompanyOwners,
  saveMeetingCategories,
  protectedTimesJson,
  saveBranding,
  saveProtectedTimes,
  saveSiteCompany,
  saveSiteDepartments,
  saveSiteOwners,
  allSiteTeams,
  saveSiteTeams,
  saveSiteSettings,
  siteCompanies,
  siteSettings,
  SiteRosterPattern,
  archivedSites,
  allSiteHubTabs,
  saveSiteHubTabs,
  saveSiteOrder,
  setSiteArchived,
  allSitePrioritySettings,
  saveSitePrioritySettingsJson,
} from "../store/config";
import { CustomiseLevel, parseSiteCascadeSettings, serializeSiteCascadeSettings } from "../priorities/model";
import { capDirectoryMatches } from "../people/directoryAdd";
import { parseMeetingInfo, parseOrgTree } from "../../../shared/schema/meeting";
import { ritualStanding, sharedRitualNote } from "./ritualScope";
import { effectiveTabs, HUB_TABS } from "../../../shared/schema/hubTabs";
import {
  cadenceFromConfig,
  cadenceLabel,
  crewStateOn,
  parseCategory,
  parseDaysOfWeek,
  parseLocalDate,
  parseRosterPattern,
  startOfDay,
  timeVaries,
} from "../../../shared/schema/recurrence";
import { RosterPerson } from "../store/mappers";
import { buildLabel, compareBuilds, parseBuild } from "../../../shared/schema/release";
import { pageCount, pageLabel, pageSlice } from "../../../shared/schema/paging";

/** Roster rows per page — each row reads the directory once shown. */
const USERS_PAGE_SIZE = 50;
import { thisBuild } from "../release/gate";
import {
  DirectoryProfile,
  directoryProfile,
  listPeople,
  searchEntra,
  superAdminExists,
  upsertPerson,
  viewerPerson,
} from "../store/people";

const BOOTSTRAP_CODE = "Taiichi_Ohno_1943";
const ROLES = ["user", "siteadmin", "superadmin"] as const;

/** Friendly label + one-line description for each role. */
const ROLE_META: Record<string, { label: string; blurb: string }> = {
  user: {
    label: "User",
    blurb: "Runs meetings and manages their own actions. No admin settings.",
  },
  siteadmin: {
    label: "Site admin",
    blurb:
      "Everything a user can do, plus manages their own site: its departments, meetings, boards and people — including adding people from the directory into the site.",
  },
  superadmin: {
    label: "Super admin",
    blurb:
      "Full control across every site — users, roles, organisation, categories and app branding.",
  },
};
const roleLabel = (role: string) => ROLE_META[role]?.label ?? role;

/**
 * Passed to the editable tabs so they can flag unsaved edits and expose a
 * save. The orchestrator shows a prominent save bar while dirty and, on
 * tab switch, prompts to save or discard rather than silently losing work.
 */
interface DirtyCtx {
  markDirty: () => void;
  markClean: () => void;
  /** The current tab's save; re-registered whenever the tab re-renders. */
  registerSave: (fn: () => Promise<void>) => void;
  isDirty: () => boolean;
  saveCurrent: () => Promise<void>;
}

export function mountSettings(parent: HTMLElement, initialTab = ""): () => void {
  let cleanup: () => void = () => undefined;
  void (async () => {
    const hosted = await detectHost();
    if (!hosted) {
      parent.appendChild(el("div", "app-board-note", "Settings needs the Power Apps host."));
      return;
    }
    const viewer = currentViewer()!;
    const stored = await viewerPerson(viewer.objectId);
    if (!stored) {
      parent.appendChild(el("p", "app-missing", "Open My day once to register, then return."));
      return;
    }
    // gate the whole screen on the effective role (view-as emulation)
    const me = effectivePerson(stored);

    const wrap = el("div", "app-settings");
    parent.appendChild(wrap);
    // admin pages are desktop surfaces (mobile review, 2026-10-07): say
    // so on a phone rather than reflow seven-column grids — except the
    // two tabs a phone is FOR: My profile, and Users for an admin adding
    // someone on the fly (Ben, 2026-10-07)
    const phoneNote = el("div", "app-settings-note app-phone-only", "Settings is best on a desktop — some pages here are wider than a phone.");
    wrap.appendChild(phoneNote);
    const PHONE_TABS = new Set(["profile", "users"]);
    const tabsRow = el("div", "app-settings-tabsrow");
    const tabsBar = el("div", "app-settings-tabs");
    tabsRow.appendChild(tabsBar);
    // real super admins pick a role to preview; reload re-gates everything
    if (stored.role === "superadmin") {
      const sel = el("select", "app-input app-viewas-select") as HTMLSelectElement;
      for (const [value, label] of [
        ["", "Super admin (you)"],
        ["siteadmin", "Site admin"],
        ["user", "User"],
      ]) {
        const opt = el("option", "", label) as HTMLOptionElement;
        opt.value = value;
        sel.appendChild(opt);
      }
      sel.value = viewAsRole() ?? "";
      sel.addEventListener("change", () => {
        void (async () => {
          // switching role remounts the screen — same guard as leaving it
          if (dirty) {
            const choice = await promptUnsaved();
            if (choice === "cancel") {
              sel.value = viewAsRole() ?? "";
              return;
            }
            if (choice === "save" && saveFn) await saveFn();
          }
          setViewAsRole((sel.value || null) as EmulatedRole | null);
          // no reload — an iframe reload loses the Power Apps host
          // handshake; repaint the shell banner and re-route in place
          window.dispatchEvent(new Event("leanboard:viewas"));
          window.dispatchEvent(new Event("hashchange"));
        })();
      });
      const viewAsWrap = el("label", "app-viewas");
      viewAsWrap.append(el("span", "app-user-field-label", "View as"), sel);
      tabsRow.appendChild(viewAsWrap);
    }
    const saveBar = el("div", "app-save-bar");
    const body = el("div", "app-settings-body");
    // one card: tabs flush on top of the body (same look as the hub)
    // the section strip (settingsStrip.ts): derived from the tab's
    // headings after every render; sticky under the window scroll
    const strip = el("div", "app-settings-strip");
    const card = el("div", "app-settings-card");
    card.append(tabsRow, saveBar, strip, body);
    wrap.appendChild(card);
    const sectionStrip = mountSectionStrip(strip, body);

    // ---- unsaved-changes tracking ----
    let dirty = false;
    let saveFn: (() => Promise<void>) | null = null;
    const resetDirty = () => {
      dirty = false;
      saveFn = null;
      paintSaveBar();
    };
    const ctx: DirtyCtx = {
      markDirty: () => {
        dirty = true;
        paintSaveBar();
      },
      markClean: () => {
        dirty = false;
        paintSaveBar();
      },
      registerSave: (fn) => {
        saveFn = fn;
      },
      isDirty: () => dirty,
      saveCurrent: async () => {
        if (saveFn) await saveFn();
      },
    };

    const saveMsg = el("span", "app-save-bar-msg", "You have unsaved changes.");
    const saveBtn = el("button", "app-btn app-btn-primary", "Save now") as HTMLButtonElement;
    const discardBtn = el("button", "app-btn", "Discard") as HTMLButtonElement;
    saveBar.append(saveMsg, el("span", "app-bar-gap"), discardBtn, saveBtn);
    saveBtn.addEventListener("click", () => {
      void (async () => {
        if (saveFn) await saveFn();
      })();
    });
    discardBtn.addEventListener("click", () => {
      void (async () => {
        resetDirty();
        await mountTab(current);
      })();
    });

    const paintSaveBar = () => {
      saveBar.classList.toggle("app-save-bar-on", dirty);
      for (const btn of Array.from(tabsBar.querySelectorAll("button"))) {
        btn.classList.toggle(
          "app-settings-tab-dirty",
          dirty && btn.dataset.key === current
        );
      }
    };

    const isAdmin = me.role === "superadmin" || me.role === "siteadmin";
    const tabs: { key: string; label: string; render: (pane: HTMLElement, ctx: DirtyCtx) => Promise<void> }[] = [
      { key: "profile", label: "My profile", render: (pane, ctx) => renderProfile(pane, me, ctx) },
    ];
    // Rituals comes second, ahead of the admin tabs: it is the one everybody
    // uses (the tab scopes itself by role — site admins see their site's,
    // users see the rituals they own)
    tabs.push({ key: "boards", label: "Rituals", render: (pane) => renderBoardsAdmin(pane, me) });
    // field interfaces for frontline people (field-interface plan, stage
    // 4): ADMINS ONLY — site admins and super admins (Ben, 2026-11-29).
    // Dynamic import only: it reaches the Documents modules.
    const docInterfacesTab = {
      key: "docinterfaces",
      label: "Document interfaces",
      render: async (pane: HTMLElement, ctx: DirtyCtx) => {
        const { renderDocInterfaces } = await import("../docs/fieldUi/builderTab");
        await renderDocInterfaces(pane, me, ctx);
      },
    };
    if (isAdmin) {
      tabs.push({ key: "users", label: "Users", render: (pane) => renderUsers(pane, me) });
      tabs.push({ key: "org", label: "Organisation", render: (pane, ctx) => renderOrg(pane, me, ctx) });
      // the process model (term-store-proposal §6), after Organisation (Ben,
      // 2026-10-12): super admins edit it; a site admin sees their site's
      // type and sets the site's local names (the tab hides below when the
      // site has no type)
      tabs.push({
        key: "processes",
        label: "Process",
        render: async (pane) => {
          const { renderProcessesSettings } = await import("../processes/settingsTab");
          await renderProcessesSettings(pane, { me });
        },
      });
      tabs.push({
        key: "cadence",
        label: "Site cadence",
        render: (pane, ctx) => renderSiteCadence(pane, me, ctx),
      });
      tabs.push({
        key: "health",
        label: "Health checks",
        // maturity health checks (health-checks-proposal-2026-10.md):
        // criteria per module, the site's switches, recent checks
        render: async (pane, ctx) => {
          const { renderHealthSettings } = await import("../health/settingsTab");
          await renderHealthSettings(pane, me, ctx);
        },
      });
    }
    if (me.role === "superadmin") {
      // cascaded priorities: pillars + period / roll-up rule — super admin
      // only since the vision list left for the band (2026-10-08)
      tabs.push({
        key: "priorities",
        label: "Priorities",
        render: async (pane, ctx) => {
          const { renderPrioritiesSettings } = await import("../priorities/settingsTab");
          await renderPrioritiesSettings(pane, me, ctx);
        },
      });
      tabs.push({
        key: "improvement",
        label: "Improvement",
        // initiative templates (design review 11a) — lazy, like Priorities
        render: async (pane) => {
          const { renderImprovementSettings } = await import("../improvement/templateWizard");
          await renderImprovementSettings(pane, true);
        },
      });
      tabs.push({
        key: "valuedrivers",
        label: "Value drivers",
        // the site's driver tree (P9b) — lazy like Improvement
        render: async (pane) => {
          const { renderValueDriversSettings } = await import("../improvement/vdt/settingsTab");
          await renderValueDriversSettings(pane);
        },
      });
      tabs.push({
        key: "access",
        label: "Access control",
        render: (pane) => renderAccessControl(pane, me),
      });
      tabs.push({ key: "brand", label: "Branding", render: (pane, ctx) => renderBranding(pane, ctx) });
      tabs.push({
        key: "documents",
        label: "Documents",
        // dynamic import ONLY — the import gate fails the build if a
        // static chain from here ever reaches the SharePoint service
        render: async (pane, ctx) => {
          const { renderDocsSettings } = await import("../docs/settingsTab");
          await renderDocsSettings(pane, ctx);
        },
      });
      tabs.push(docInterfacesTab);
      tabs.push({
        key: "uat",
        label: "UAT",
        // UAT runs (uat-proposal-2026-10.md): pick components and people,
        // watch progress, close, export — super admins
        render: async (pane) => {
          const { renderUatSettings } = await import("../uat/settingsTab");
          await renderUatSettings(pane);
        },
      });
      tabs.push({
        key: "issues",
        label: "Issues",
        // the ⚐ Report triage desk (issues plan I2) — superadmin only,
        // by Ben's 2026-08-12 call
        render: async (pane) => {
          const { renderIssuesAdmin } = await import("../issues/adminTab");
          await renderIssuesAdmin(pane);
        },
      });
    }
    // a site admin's last tab; a super admin has it beside Documents
    if (me.role === "siteadmin") tabs.push(docInterfacesTab);
    if (!isAdmin) {
      tabs.push({ key: "request", label: "Request admin", render: (pane) => renderRequest(pane, me) });
    }
    const tabByKey = (key: string) => tabs.find((t) => t.key === key) ?? tabs[0];

    // deep-link support (#/settings/boards lands on the Rituals tab)
    let current = tabs.some((t) => t.key === initialTab) ? initialTab : tabs[0].key;
    // Each tab renders into its OWN pane, under a spinner, and a mount is
    // numbered: a tab left while its data was still loading used to
    // finish later and land its sections on top of the tab now showing
    // (Ben, 2026-11-06). A superseded render now writes into a detached
    // pane and its dirty / save registrations are ignored.
    let mountGen = 0;
    const ctxFor = (gen: number): DirtyCtx => ({
      ...ctx,
      markDirty: () => {
        if (gen === mountGen) ctx.markDirty();
      },
      markClean: () => {
        if (gen === mountGen) ctx.markClean();
      },
      registerSave: (fn) => {
        if (gen === mountGen) ctx.registerSave(fn);
      },
    });
    const mountTab = async (key: string) => {
      const gen = ++mountGen;
      sectionStrip.reset(); // the old tab's lifted tools go with its body
      clear(body);
      const pane = el("div", "app-settings-pane");
      const stop = showLoading(body, false, true);
      body.appendChild(pane);
      try {
        await tabByKey(key).render(pane, ctxFor(gen));
      } finally {
        if (gen === mountGen) stop();
      }
      if (gen === mountGen) sectionStrip.refresh();
    };
    const switchTo = async (key: string) => {
      if (key === current) return;
      if (dirty) {
        const choice = await promptUnsaved();
        if (choice === "cancel") return;
        if (choice === "save" && saveFn) await saveFn();
      }
      resetDirty();
      current = key;
      renderTabs();
      await mountTab(key);
    };
    const renderTabs = () => {
      // inline "" lets the phone media rule show it; none hides it there too
      phoneNote.style.display = PHONE_TABS.has(current) ? "none" : "";
      clear(tabsBar);
      for (const t of tabs) {
        const btn = el("button", "app-settings-tab", t.label) as HTMLButtonElement;
        btn.dataset.key = t.key;
        if (t.key === current) btn.classList.add("app-settings-tab-on");
        btn.addEventListener("click", () => void switchTo(t.key));
        tabsBar.appendChild(btn);
      }
      paintSaveBar();
    };
    renderTabs();
    await mountTab(current);

    // leaving the whole Settings screen (header links, any route change)
    // goes through the same save/discard prompt as a tab switch
    setLeaveGuard(async () => {
      if (!dirty) return true;
      const choice = await promptUnsaved();
      if (choice === "cancel") return false;
      if (choice === "save" && saveFn) await saveFn();
      return true;
    });

    // safety net for a full reload / tab close while dirty (best-effort;
    // some hosts ignore beforeunload inside an iframe)
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    cleanup = () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      setLeaveGuard(null);
      sectionStrip.destroy();
    };
  })().catch(bootFail(parent, "Settings"));
  return () => cleanup();
}

function row(label: string, control: HTMLElement): HTMLElement {
  const r = el("div", "app-settings-row");
  r.append(el("span", "app-settings-label", label), control);
  return r;
}

/** A stacked form field: caption above the control, optional hint below. */
function field(label: string, control: HTMLElement, hint?: string): HTMLElement {
  const f = el("div", "app-field");
  f.append(el("span", "app-field-label", label), control);
  if (hint) f.appendChild(el("span", "app-field-hint", hint));
  return f;
}

/**
 * Accent picker: an "override" checkbox paired with a colour swatch. The
 * swatch is disabled until the override is ticked; value() is "" when off.
 */
function accentToggle(
  current: string,
  onChange: () => void
): { el: HTMLElement; value: () => string } {
  const on = el("input") as HTMLInputElement;
  on.type = "checkbox";
  on.checked = current !== "";
  const swatch = el("input", "app-color") as HTMLInputElement;
  swatch.type = "color";
  swatch.value = /^#[0-9a-fA-F]{6}$/.test(current) ? current : "#2563eb";
  swatch.disabled = !on.checked;
  const check = el("label", "app-check");
  check.append(on, document.createTextNode("Override with"));
  const wrap = el("div", "app-accent-group");
  wrap.append(check, swatch);
  on.addEventListener("change", () => {
    swatch.disabled = !on.checked;
    onChange();
  });
  swatch.addEventListener("input", () => onChange());
  return { el: wrap, value: () => (on.checked ? swatch.value : "") };
}

/**
 * Roster preview: a 28-day crew × day matrix (D/N/off) from today, computed
 * with the same engine that schedules meetings — reads the card's CURRENT
 * values so a pattern can be checked before saving.
 */
export function openRosterPreview(pat: {
  name: string;
  pattern: string;
  baseDate: string;
  crews: string;
  dayStart: string;
}): void {
  const overlay = el("div", "app-modal-overlay");
  const box = el("div", "app-modal app-modal-wide");
  box.appendChild(
    el("div", "app-modal-title", pat.name.trim() || "Roster preview")
  );

  const roster = parseRosterPattern(pat.pattern);
  const crews = pat.crews.split(",").map((c) => c.trim()).filter((c) => c !== "");
  const base = parseLocalDate(pat.baseDate);
  const problems: string[] = [];
  if (roster.length === 0) problems.push("a valid pattern (e.g. 2D-2N-4O)");
  if (crews.length === 0) problems.push("at least one crew");
  if (!base) problems.push("a base date");

  if (problems.length > 0) {
    box.appendChild(
      el("div", "app-modal-note", `To preview, this pattern still needs ${problems.join(", ")}.`)
    );
  } else {
    const dayStart = pat.dayStart || "06:00";
    const nightStart = `${String((Number(dayStart.slice(0, 2)) + 12) % 24).padStart(2, "0")}${dayStart.slice(2)}`;
    box.appendChild(
      el(
        "div",
        "app-modal-note",
        `Next 28 days from today — ${pat.pattern.toUpperCase()}, day shift ${dayStart}` +
          (roster.some((b) => b.type === "N") ? `, night shift ${nightStart}` : "")
      )
    );
    const today = startOfDay(new Date());
    const days = Array.from(
      { length: 28 },
      (_, i) => new Date(today.getTime() + i * 86_400_000)
    );
    const wrap = el("div", "app-roster-preview");
    const table = el("table");
    const head = el("tr");
    head.appendChild(el("th", "app-rp-crew", ""));
    const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    for (const d of days) {
      const th = el("th", "", `${DOW[d.getDay()]} ${d.getDate()}`);
      if (d.getTime() === today.getTime()) th.classList.add("app-rp-today");
      head.appendChild(th);
    }
    table.appendChild(head);
    crews.forEach((crew, idx) => {
      const tr = el("tr");
      tr.appendChild(el("th", "app-rp-crew", crew));
      for (const d of days) {
        const state = crewStateOn(roster, base!, idx, d, crews.length);
        const td = el(
          "td",
          state === "D" ? "app-rp-d" : state === "N" ? "app-rp-n" : "app-rp-o",
          state === "O" ? "" : state
        );
        if (d.getTime() === today.getTime()) td.classList.add("app-rp-today");
        tr.appendChild(td);
      }
      table.appendChild(tr);
    });
    wrap.appendChild(table);
    box.appendChild(wrap);
    box.appendChild(
      el(
        "div",
        "app-modal-note",
        "D = day shift, N = night shift, blank = off. Crew 1 starts the sequence on the base date; the other crews are staggered evenly through the cycle and pick up the day shift in listed order — crew 2's days follow crew 1's first day block, and so on."
      )
    );
  }

  const footer = el("div", "app-modal-footer");
  const close = el("button", "app-btn app-btn-primary", "Close") as HTMLButtonElement;
  footer.appendChild(close);
  box.appendChild(footer);
  const done = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      done();
    }
  };
  close.addEventListener("click", done);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  document.addEventListener("keydown", onKey, true);
}

/** Union of crew names across a site's roster patterns, pattern order. */
function crewsForSite(
  lib: Record<string, SiteRosterPattern[]>,
  site: string
): string[] {
  const out: string[] = [];
  for (const p of lib[site] ?? []) {
    for (const c of p.crews) if (c !== "" && !out.includes(c)) out.push(c);
  }
  return out;
}

/** Swap a select's option list in place, keeping the value when it survives. */
function rebuildSelect(sel: HTMLSelectElement, opts: string[]): void {
  const v = sel.value;
  sel.replaceChildren();
  for (const o of ["", ...opts]) {
    const opt = el("option", "", o === "" ? "—" : o) as HTMLOptionElement;
    opt.value = o;
    sel.appendChild(opt);
  }
  sel.value = opts.includes(v) ? v : "";
}

function select(options: string[], value: string): HTMLSelectElement {
  const s = el("select", "app-input") as HTMLSelectElement;
  for (const o of ["", ...options.filter((v) => v !== "")]) {
    const opt = el("option", "", o === "" ? "—" : o) as HTMLOptionElement;
    opt.value = o;
    s.appendChild(opt);
  }
  s.value = options.includes(value) ? value : value === "" ? "" : value;
  if (value !== "" && !options.includes(value)) {
    const opt = el("option", "", value) as HTMLOptionElement;
    opt.value = value;
    s.appendChild(opt);
    s.value = value;
  }
  return s;
}

/** My profile: site → department → area from the org tree. */
async function renderProfile(
  body: HTMLElement,
  me: RosterPerson,
  ctx: DirtyCtx
): Promise<void> {
  clear(body);
  const tree = parseOrgTree(await orgJson());
  const crewLib = await rosterPatternLibrary();
  const sites = tree.map((s) => s.site);
  const deptsFor = (site: string) =>
    tree.find((s) => s.site === site)?.departments.map((d) => d.department) ?? [];
  const areasFor = (site: string, dept: string) =>
    tree
      .find((s) => s.site === site)
      ?.departments.find((d) => d.department === dept)?.areas ?? [];

  const site = select(sites, me.site);
  const dept = select(deptsFor(me.site), me.department);
  const area = select(areasFor(me.site, me.department), me.area);
  const crew = select(crewsForSite(crewLib, me.site), me.crew ?? "");
  const rebuild = (sel: HTMLSelectElement, opts: string[]) => {
    const v = sel.value;
    sel.replaceChildren();
    for (const o of ["", ...opts]) {
      const opt = el("option", "", o === "" ? "—" : o) as HTMLOptionElement;
      opt.value = o;
      sel.appendChild(opt);
    }
    sel.value = opts.includes(v) ? v : "";
  };
  site.addEventListener("change", () => {
    rebuild(dept, deptsFor(site.value));
    rebuild(area, []);
    rebuild(crew, crewsForSite(crewLib, site.value)); // crews are per site
    ctx.markDirty();
  });
  dept.addEventListener("change", () => {
    rebuild(area, areasFor(site.value, dept.value));
    ctx.markDirty();
  });
  area.addEventListener("change", () => ctx.markDirty());
  crew.addEventListener("change", () => ctx.markDirty());

  const doSave = async () => {
    // spread the STORED row, not `me` — under view-as, `me` carries the
    // emulated role and must never be written back
    const fresh = (await viewerPerson(me.whoId)) ?? me;
    await upsertPerson({
      ...fresh,
      site: site.value,
      department: dept.value,
      area: area.value,
      crew: crew.value || undefined,
    });
    const siteChanged = me.site !== site.value;
    me.site = site.value;
    me.department = dept.value;
    me.area = area.value;
    me.crew = crew.value || undefined;
    ctx.markClean();
    // the hub, the accent and the priorities roster listen; a changed
    // site then takes the person HOME so the main interface repaints
    // at once (Ben, 2026-10-19)
    window.dispatchEvent(new CustomEvent("ltk-profile-changed", { detail: { site: me.site } }));
    if (siteChanged) window.location.hash = "#/";
  };
  ctx.registerSave(doSave);

  const head = el("div", "app-profile-head");
  head.append(
    el("span", "app-profile-name", me.who),
    el("span", `app-role-badge app-role-${me.role}`, roleLabel(me.role))
  );

  body.append(
    head,
    el("div", "app-field-hint", me.email || "no email on file"),
    el(
      "div",
      "app-settings-note",
      "Set where you sit so your meetings and actions find you — changes save from the bar above."
    ),
    field("Site", site),
    field("Department", dept),
    field("Area", area),
    field(
      "Crew",
      crew,
      "From your site's roster patterns — crew-linked meetings only show when your crew is on shift."
    )
  );

  // ---- access diagnostics (5G0, kept as a support tool) ----------------
  // Runnable by ANYONE — the interesting runs are a non-admin's, and a
  // user who can't see documents can self-diagnose here (the 2026-08-05
  // security-role incident would have named its cause in one click).
  body.appendChild(settingsSection("Access diagnostics"));
  const diagNote = el(
    "div",
    "app-settings-note",
    "Checks what this account can reach: roster role, group links and " +
      "memberships, and the document-request plumbing. Safe to run — any " +
      "test entries are cleaned up."
  );
  const diagBtn = el("button", "app-btn", "Run diagnostics") as HTMLButtonElement;
  const diagOut = el("pre", "app-docs-probelog");
  diagOut.style.display = "none";
  diagBtn.addEventListener("click", () => {
    void (async () => {
      diagBtn.disabled = true;
      diagOut.style.display = "";
      diagOut.textContent = "Running…\n";
      const log = (line: string) => {
        diagOut.textContent += `${line}\n`;
      };
      try {
        const { runAccessProbe } = await import("../docs/accessProbe");
        await runAccessProbe(log);
        log("Done.");
      } catch (e) {
        log(`FAIL — the probe itself crashed: ${e instanceof Error ? e.message : String(e)}`);
      }
      diagBtn.disabled = false;
    })();
  });
  body.append(diagNote, diagBtn, diagOut);

  // ---- camera test (field-interface-plan-2026-11-29, stage 0) ---------
  // Whether the hosted app may use the camera, and whether this device
  // reads a QR code by itself: measured, on the device it is run on —
  // the field interface's scan button waits on the answer. Anyone may
  // run it; nothing is stored or sent.
  body.appendChild(settingsSection("Camera test"));
  const camHost = el("div", "app-camprobe");
  body.appendChild(camHost);
  void import("../cameraProbe").then(({ mountCameraProbe }) => {
    if (!camHost.isConnected) return;
    const stopCamera = mountCameraProbe(camHost);
    // leaving the tab must not leave the camera running
    const watch = new MutationObserver(() => {
      if (camHost.isConnected) return;
      stopCamera();
      watch.disconnect();
    });
    watch.observe(document.body, { childList: true, subtree: true });
  });

  // ---- notification probe (N0, kept as a support tool) -----------------
  // Measures the Teams/Outlook transports the notification feature rides
  // (docs/leanboard-notifications-plan.md). Email goes to YOURSELF; the
  // Teams leg only runs when a colleague is named, because it sends them
  // one real message — a probe that can never spam by default.
  body.appendChild(settingsSection("Notification probe"));
  const notifyNote = el(
    "div",
    "app-settings-note",
    "Tests whether this account can send notification messages. The email test " +
      "goes to yourself. The Teams test sends ONE probe message to a colleague " +
      "you name — leave the field empty to skip it."
  );
  const notifyTarget = el("input", "app-input") as HTMLInputElement;
  notifyTarget.type = "email";
  notifyTarget.placeholder = "Colleague's email for the Teams test (optional)";
  const notifyBtn = el("button", "app-btn", "Run notification probe") as HTMLButtonElement;
  const notifyOut = el("pre", "app-docs-probelog");
  notifyOut.style.display = "none";
  notifyBtn.addEventListener("click", () => {
    void (async () => {
      notifyBtn.disabled = true;
      notifyOut.style.display = "";
      notifyOut.textContent = "Running…\n";
      const log = (line: string) => {
        notifyOut.textContent += `${line}\n`;
      };
      try {
        const { runNotifyProbe } = await import("../docs/notifyProbe");
        await runNotifyProbe(log, notifyTarget.value);
        log("Done.");
      } catch (e) {
        log(`FAIL — the probe itself crashed: ${e instanceof Error ? e.message : String(e)}`);
      }
      notifyBtn.disabled = false;
    })();
  });
  body.append(notifyNote, notifyTarget, notifyBtn, notifyOut);
}

/** "added 3 members · 1 owner · removed 2" (or "everything in sync"). */
function syncSummary(r: SyncReport): string {
  const bits: string[] = [];
  if (r.membersAdded > 0) bits.push(`added ${r.membersAdded} member${r.membersAdded === 1 ? "" : "s"}`);
  if (r.ownersAdded > 0) bits.push(`${r.ownersAdded} owner${r.ownersAdded === 1 ? "" : "s"}`);
  if (r.membersRemoved > 0) bits.push(`removed ${r.membersRemoved}`);
  if (r.ownersRemoved > 0) bits.push(`ownership removed from ${r.ownersRemoved}`);
  if (r.newcomers.length > 0) {
    bits.push(
      `brought ${r.newcomers.length} group member${r.newcomers.length === 1 ? "" : "s"} onto the roster`
    );
  }
  return bits.length > 0 ? `Synced — ${bits.join(" · ")}.` : "Everything already in sync.";
}

/** Pick a security group; ownership is verified on selection. The
 *  overlay mounts under `host` (inside the routed outlet), so leaving
 *  Settings tears it down with the screen instead of orphaning a
 *  full-screen modal over the next page. */
function pickOwnedGroup(
  host: HTMLElement,
  viewerId: string,
  copy?: { title: string; note: string }
): Promise<{ id: string; name: string } | null> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", copy?.title ?? "Choose the access group"));
    box.appendChild(
      el(
        "div",
        "app-modal-note",
        copy?.note ??
          "Security groups in your organisation (M365 groups can't gate app sharing). You must be an OWNER of the group you pick — that's checked when you select it. Members of the chosen group can open the app; the roster keeps it in sync."
      )
    );
    const search = el("input", "app-input") as HTMLInputElement;
    search.type = "search";
    search.placeholder = "Search groups by name…";
    const list = el("div", "app-group-list");
    list.appendChild(el("div", "app-settings-note", "Type to search — matches from the start of the group name."));
    const status = el("div", "app-settings-note", "");
    box.append(search, list, status);
    const footer = el("div", "app-modal-footer");
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    footer.appendChild(cancel);
    box.appendChild(footer);
    const done = (r: { id: string; name: string } | null) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(r);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(null);
      }
    };
    cancel.addEventListener("click", () => done(null));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) done(null);
    });
    document.addEventListener("keydown", onKey, true);
    overlay.appendChild(box);
    host.appendChild(overlay);

    let groups: { id: string; name: string }[] = [];
    let checking = false;
    const pick = (g: { id: string; name: string }) => {
      if (checking) return;
      checking = true;
      status.textContent = `Checking you own ${g.name}…`;
      void isGroupOwner(g.id, viewerId)
        .then((owner) => {
          if (owner) {
            done({ id: g.id, name: g.name });
          } else {
            checking = false;
            status.textContent = `You're not an owner of ${g.name} — pick a group you own.`;
          }
        })
        .catch((err) => {
          checking = false;
          status.textContent = `Couldn't check ownership: ${err instanceof Error ? err.message : String(err)}`;
        });
    };
    // server-side keyword search — a large tenant holds thousands of
    // groups and enumerating them all took forever (Ben, 2026-08-06);
    // Graph startswith answers in one page. Debounced, sequence-guarded.
    let seq = 0;
    const paint = (found: { id: string; name: string }[], q: string) => {
      clear(list);
      groups = found;
      if (q === "") {
        list.appendChild(
          el("div", "app-settings-note", "Type to search — matches from the start of the group name.")
        );
        return;
      }
      if (found.length === 0) {
        list.appendChild(el("div", "app-settings-note", `No security groups start with “${q}”.`));
        return;
      }
      for (const g of found) {
        const rowBtn = el("button", "app-group-row") as HTMLButtonElement;
        rowBtn.type = "button";
        rowBtn.appendChild(el("span", "app-people-name", g.name));
        rowBtn.addEventListener("click", () => pick(g));
        list.appendChild(rowBtn);
      }
    };
    let debounce = 0;
    search.addEventListener("input", () => {
      window.clearTimeout(debounce);
      const q = search.value.trim();
      if (q === "") {
        seq++;
        paint([], "");
        return;
      }
      debounce = window.setTimeout(() => {
        const mySeq = ++seq;
        clear(list);
        list.appendChild(el("div", "app-loading-line", `Searching for “${q}”…`));
        searchCandidateGroups(q)
          .then((found) => {
            if (mySeq !== seq) return; // a newer keystroke owns the list
            paint(found, q);
          })
          .catch((err) => {
            if (mySeq !== seq) return;
            clear(list);
            list.appendChild(
              el(
                "div",
                "app-settings-note",
                `Couldn't search groups: ${err instanceof Error ? err.message : String(err)}`
              )
            );
          });
      }, 350);
    });
  });
}

/** Access-control card: the Entra group the roster keeps in sync. */
function accessControlCard(
  me: RosterPerson,
  getPeople: () => RosterPerson[],
  onRosterChanged: () => void
): HTMLElement {
  const card = el("div", "app-access-card");
  card.appendChild(el("div", "app-section", "Access control"));
  const line = el("div", "app-settings-note", "Loading access group…");
  const row = el("div", "app-settings-row");
  const note = el("div", "app-field-hint", "");
  const choose = el("button", "app-btn", "Choose group…") as HTMLButtonElement;
  const sync = el("button", "app-btn", "Sync now") as HTMLButtonElement;
  const stop = el("button", "app-btn app-btn-danger", "Stop managing…") as HTMLButtonElement;
  row.append(choose, sync, stop);
  card.append(line, row, note);

  const errText = (err: unknown) =>
    err instanceof Error ? err.message : String(err);
  const paint = async () => {
    try {
      const g = await accessGroup();
      sync.style.display = g ? "" : "none";
      stop.style.display = g ? "" : "none";
      choose.textContent = g ? "Change group…" : "Choose group…";
      line.textContent = g
        ? `Access group: ${g.name}. People added to the roster join it automatically; super and site admins also become owners.`
        : "No access group configured — choose a Microsoft group you own to gate who can open the app.";
    } catch (err) {
      line.textContent = `Couldn't read the access-group setting: ${errText(err)}`;
    }
  };

  const runSync = async () => {
    note.textContent = "Syncing the roster and the group…";
    try {
      const r = await syncAllAccess(getPeople(), me.whoId);
      // two-way: members added directly in Entra join the roster too
      for (const m of r.newcomers) {
        await upsertPerson({
          whoId: m.id,
          who: m.name,
          email: m.email,
          site: "",
          department: "",
          area: "",
          role: "user",
          active: true,
        });
      }
      note.textContent = syncSummary(r);
      if (r.newcomers.length > 0) onRosterChanged(); // show the new rows
    } catch (err) {
      note.textContent = `Sync failed: ${errText(err)} — a group owner can retry.`;
    }
  };

  choose.addEventListener("click", () => {
    void (async () => {
      const g = await pickOwnedGroup(card, me.whoId);
      if (!g) return;
      try {
        await saveAccessGroup(g);
      } catch (err) {
        note.textContent = `Couldn't save the group choice: ${errText(err)}`;
        return;
      }
      await paint();
      await runSync();
    })();
  });
  sync.addEventListener("click", () => void runSync());
  stop.addEventListener("click", () => {
    void (async () => {
      // destructive: name the group and the consequence before acting
      const g = await accessGroup().catch(() => null);
      const host = (card.closest(".app-settings-body") as HTMLElement) ?? card;
      const dlg = openDialog({
        host,
        title: `Stop managing ${g?.name ?? "the access group"}?`,
        buttons: [
          { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
          {
            label: "Stop managing",
            kind: "danger",
            onClick: () => {
              dlg.close();
              void (async () => {
                try {
                  await saveAccessGroup(null);
                  note.textContent = "The app no longer manages any group.";
                } catch (err) {
                  note.textContent = `Couldn't clear the setting: ${errText(err)}`;
                }
                await paint();
              })();
            },
          },
        ],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-settings-note",
          "Roster changes stop syncing to the group's membership. Nobody " +
            "is removed from the group — the app just stops managing it."
        )
      );
    })();
  });
  void paint();
  return card;
}

/**
 * Add people proactively from the org directory (Entra search) — no
 * need to wait for a meeting invite. New people land as active users
 * with no site; upsertPerson also syncs them into the access group.
 */
interface DirectoryAddOpts {
  getPeople: () => RosterPerson[];
  onAdded: (p: RosterPerson) => void;
  orgTree: ReturnType<typeof parseOrgTree>;
  sites: string[];
  crewLib: Awaited<ReturnType<typeof rosterPatternLibrary>>;
  /** A SITE ADMIN adds into their own site only (Ben, 2026-10-27): the
   *  site is fixed and the role stays "user" — roles are a super admin's. */
  fixedSite?: string;
}

/**
 * Directory matches for the roster's ONE search box (Ben, 2026-10-08:
 * "search, find they are not added, click Add person, search again, add,
 * search the roster, set their site" — five steps for one person). The
 * card has no search of its own: `run(query)` takes the roster box's
 * text. A hit's ＋ Add opens an inline placement row — site, department,
 * area, crew, role — and "Add to roster" writes the person ONCE, placed.
 */
function directoryAddCard(o: DirectoryAddOpts): { card: HTMLElement; run: (q: string) => void; hide: () => void } {
  const card = el("div", "app-access-card app-dir-card");
  card.style.display = "none";
  const head = el("div", "app-dir-head");
  const title = el("div", "app-section", "Directory matches");
  const closeBtn = el("button", "app-link app-dir-close", "✕ Close") as HTMLButtonElement;
  closeBtn.type = "button";
  head.append(title, closeBtn);
  const hits = el("div", "app-group-list app-dir-hits");
  const note = el("div", "app-field-hint", "");
  card.append(head, hits, note);
  const hide = () => {
    card.style.display = "none";
  };
  closeBtn.addEventListener("click", hide);

  const deptsOf = (site: string) => o.orgTree.find((x) => x.site === site)?.departments.map((d) => d.department) ?? [];
  const areasOf = (site: string, d: string) => o.orgTree.find((x) => x.site === site)?.departments.find((x) => x.department === d)?.areas ?? [];

  /** The inline placement row under a hit: the roster row's own fields. */
  const placementRow = (hit: { objectId: string; displayName: string; mail: string }, row: HTMLElement, addBtn: HTMLButtonElement) => {
    const form = el("div", "app-dir-place");
    const fixed = o.fixedSite ?? "";
    const site = select(fixed !== "" ? [fixed] : o.sites, fixed);
    const dept = select(fixed !== "" ? deptsOf(fixed) : [], "");
    const area = select([], "");
    const crew = select(fixed !== "" ? crewsForSite(o.crewLib, fixed) : [], "");
    const role = roleSelect("user");
    dept.disabled = area.disabled = crew.disabled = true;
    if (fixed !== "") {
      site.disabled = true;
      site.title = "A site admin adds people into their own site";
      role.disabled = true;
      role.title = "Roles are set by a super admin";
      dept.disabled = false;
      crew.disabled = false;
    }
    site.addEventListener("change", () => {
      rebuildSelect(dept, deptsOf(site.value));
      rebuildSelect(area, []);
      rebuildSelect(crew, crewsForSite(o.crewLib, site.value));
      dept.disabled = site.value === "";
      crew.disabled = site.value === "";
      area.disabled = true;
    });
    dept.addEventListener("change", () => {
      rebuildSelect(area, areasOf(site.value, dept.value));
      area.disabled = dept.value === "";
    });
    const fields = el("div", "app-user-controls");
    fields.append(
      labelledControl("Site", site),
      labelledControl("Department", dept),
      labelledControl("Area", area),
      labelledControl("Crew", crew),
      labelledControl("Role", role)
    );
    const acts = el("div", "app-dir-placeacts");
    const go = el("button", "app-btn app-btn-primary", "Add to roster") as HTMLButtonElement;
    go.type = "button";
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    cancel.type = "button";
    cancel.addEventListener("click", () => {
      form.remove();
      addBtn.disabled = false;
    });
    go.addEventListener("click", () => {
      go.disabled = true;
      go.textContent = "Adding…";
      const person: RosterPerson = {
        whoId: hit.objectId,
        who: hit.displayName,
        email: hit.mail,
        site: site.value,
        department: dept.value,
        area: area.value,
        crew: crew.value || undefined,
        role: role.value || "user",
        active: true,
      };
      void upsertPerson(person).then(
        () => {
          form.remove();
          addBtn.replaceWith(el("span", "app-status-badge", "added"));
          const where = [site.value, dept.value, area.value].filter((x) => x !== "").join(" · ");
          note.textContent = `${hit.displayName} is on the roster${where !== "" ? ` — ${where}` : " — no site yet"}.`;
          o.onAdded(person);
        },
        (err: unknown) => {
          go.disabled = false;
          go.textContent = "Add to roster";
          note.textContent = `Could not add: ${err instanceof Error ? err.message : String(err)}`;
        }
      );
    });
    acts.append(go, cancel);
    form.append(fields, acts);
    row.appendChild(form);
    site.focus();
  };

  const run = (q: string) => {
    card.style.display = "";
    clear(hits);
    if (q.length < 2) {
      note.textContent = "Type a name or email in the search box above, then search the directory.";
      return;
    }
    note.textContent = `Searching the directory for “${q}”…`;
    void searchEntra(q)
      .then((all) => {
        // twelve at most (tranche 5, F2): a longer list is a sign the
        // name is too short to pick from
        const { shown: found, note: capNote } = capDirectoryMatches(all, q);
        note.textContent = capNote;
        const known = new Set(o.getPeople().map((p) => p.whoId));
        for (const hit of found) {
          const r = el("div", "app-group-row app-dir-hit");
          const line = el("div", "app-dir-hitline");
          line.appendChild(el("span", "app-people-name", hit.displayName));
          line.appendChild(el("span", "app-user-email", [hit.mail, hit.department].filter(Boolean).join(" · ")));
          r.appendChild(line);
          if (known.has(hit.objectId)) {
            line.appendChild(el("span", "app-status-badge", "on the roster"));
          } else {
            const add = el("button", "app-btn", "＋ Add…") as HTMLButtonElement;
            add.type = "button";
            add.title = "Place them (site, department, crew, role) and add";
            add.addEventListener("click", () => {
              add.disabled = true;
              placementRow(hit, r, add);
            });
            line.appendChild(add);
          }
          hits.appendChild(r);
        }
      })
      .catch((err) => {
        note.textContent = `Search failed: ${err instanceof Error ? err.message : String(err)}`;
      });
  };
  return { card, run, hide };
}

/**
 * Access control (Ben, 2026-08-06): every group linkage in one place —
 * the app access group the roster keeps in sync, and the three document
 * control groups of the 5G access model. All are plain Entra security
 * groups; each carries its SharePoint permission level (set once in the
 * tenant, per the deployment cookbook).
 */
async function renderAccessControl(body: HTMLElement, me: RosterPerson): Promise<void> {
  clear(body);
  let people = await listPeople(true);
  body.appendChild(
    accessControlCard(me, () => people, () => void listPeople(true).then((p) => (people = p)))
  );

  const card = el("div", "app-access-card");
  card.appendChild(el("div", "app-section", "Document control groups"));
  card.appendChild(
    el(
      "div",
      "app-settings-note",
      "Three security groups govern controlled documents: controllers hold full " +
        "document admin; the owners & approvers group is the pool the owner, " +
        "approver and reviewer pickers select from; the temporary editors group " +
        "is joined for the life of an approved edit-access grant and left when " +
        "the revision ends. You must OWN a group to link it — and per the " +
        "ownership hierarchy, controllers should own the two groups below " +
        "theirs, and pool members the editors group, so grants can be executed " +
        "single-handed."
    )
  );
  body.appendChild(card);

  // stored on the docs app config — DYNAMIC import only (the import
  // gate bans a static chain from the settings screen into src/docs)
  // saves keep the sync-owned fields from the row (write-through and
  // the owed flush write them behind this copy's back)
  const { appDocsConfig, saveAppDocsConfigKeepingSync } = await import(
    "../docs/docsStore"
  );
  let cfg = await appDocsConfig();

  // "Members…" (2026-10-28 report 3): the group's membership managed in
  // the app — the dialog needs a positioned host for its overlay
  const dlgHost = el("div", "app-dlghost");
  body.appendChild(dlgHost);
  const groupRow = (
    label: string,
    hint: string,
    read: () => { id: string; name: string },
    write: (id: string, name: string) => void,
    members?: "controllers" | "pool"
  ) => {
    const wrap = el("div", "app-settings-row app-access-grouprow");
    const text = el("div", "");
    text.appendChild(el("div", "app-user-field-label", label));
    const current = el("div", "app-settings-note", "");
    text.appendChild(current);
    const choose = el("button", "app-btn", "") as HTMLButtonElement;
    const drop = el("button", "app-link", "Unlink") as HTMLButtonElement;
    const membersBtn = el("button", "app-btn", "Members…") as HTMLButtonElement;
    membersBtn.title = "List, add and remove the group's members (you must own the group)";
    membersBtn.addEventListener("click", () => {
      const g = read();
      if (g.id === "" || members === undefined) return;
      void import("../docs/groupMembers").then(({ openGroupMembers }) =>
        openGroupMembers({
          host: dlgHost,
          kind: members,
          group: g,
          pool: members === "controllers" && cfg.ownersGroupId !== "" ? { id: cfg.ownersGroupId, name: cfg.ownersGroupName } : null,
          viewer: { objectId: me.whoId, name: me.who },
        })
      );
    });
    const paint = () => {
      const g = read();
      current.textContent = g.id !== "" ? g.name : "Not linked yet.";
      choose.textContent = g.id !== "" ? "Change…" : "Link group…";
      drop.style.display = g.id !== "" ? "" : "none";
      membersBtn.style.display = g.id !== "" && members !== undefined ? "" : "none";
    };
    const save = async (id: string, name: string) => {
      write(id, name);
      await saveAppDocsConfigKeepingSync(cfg);
      // membership answers are cached per session — a relink must land
      // without a reload
      const { invalidateAccessGates } = await import("../docs/accessGates");
      invalidateAccessGates();
      cfg = await appDocsConfig();
      paint();
    };
    choose.addEventListener("click", () => {
      void (async () => {
        const g = await pickOwnedGroup(card, me.whoId, {
          title: `Link the ${label.toLowerCase()} group`,
          note:
            `Search your organisation's security groups by name. ${hint} ` +
            "You must be an OWNER of the group you pick — that's checked on selection.",
        });
        if (g) await save(g.id, g.name);
      })();
    });
    drop.addEventListener("click", () => void save("", ""));
    wrap.append(text, el("span", "app-bar-gap"), membersBtn, choose, drop);
    card.appendChild(wrap);
    card.appendChild(el("div", "app-field-hint", hint));
    paint();
  };

  groupRow(
    "Document controllers",
    "Full document admin — merges with the app's super/site-admin roles.",
    () => ({ id: cfg.controllersGroupId, name: cfg.controllersGroupName }),
    (id, name) => {
      cfg.controllersGroupId = id;
      cfg.controllersGroupName = name;
    },
    "controllers"
  );
  groupRow(
    "Document owners & approvers",
    "The eligibility pool: owner, approver and reviewer pickers select from its members. Rights on a document come from being named on it.",
    () => ({ id: cfg.ownersGroupId, name: cfg.ownersGroupName }),
    (id, name) => {
      cfg.ownersGroupId = id;
      cfg.ownersGroupName = name;
    },
    "pool"
  );
  // The Entra "Temporary document editors" group is RETIRED (Ben,
  // 2026-08-14): the SharePoint site group is the one enforcement road
  // (instant), the Entra route only ever propagated slowly. Any stored
  // link self-clears with the next save of this tab.
  cfg.editorsGroupId = "";
  cfg.editorsGroupName = "";

  // the SHAREPOINT editors site group (5G3b): grants enforce through a
  // SITE group because its membership takes effect IMMEDIATELY — the
  // Entra route was measured propagating at "sign out and wait"
  const spRow = el("div", "app-settings-row app-access-grouprow");
  const spText = el("div", "");
  spText.appendChild(el("div", "app-user-field-label", "SharePoint editors site group"));
  const spNote = el("div", "app-settings-note", "");
  spText.appendChild(spNote);
  const spInput = el("input", "app-input") as HTMLInputElement;
  spInput.placeholder = "Site group name, e.g. DMSDocumentEditors";
  const spSave = el("button", "app-btn", "Save") as HTMLButtonElement;
  const paintSp = () => {
    spInput.value = cfg.spEditorsGroup;
    spNote.textContent =
      cfg.spEditorsGroup !== ""
        ? "Grant approvals add people to this site group — effective immediately."
        : "Not set — grants cannot seat editors until this names a site group with Contribute on the standards library.";
  };
  spSave.addEventListener("click", () => {
    void (async () => {
      cfg.spEditorsGroup = spInput.value.trim();
      await saveAppDocsConfigKeepingSync(cfg);
      const { invalidateAccessGates } = await import("../docs/accessGates");
      invalidateAccessGates();
      cfg = await appDocsConfig();
      paintSp();
    })();
  });
  paintSp();
  spRow.append(spText, el("span", "app-bar-gap"), spInput, spSave);
  card.appendChild(spRow);
  card.appendChild(
    el(
      "div",
      "app-field-hint",
      "Create the group on the SharePoint site with Contribute on the standards " +
        "library only; owner = a site group containing the owners & approvers " +
        "(so any pool member can execute a grant); membership editable by the " +
        "owner, viewable by everyone. Access diagnostics probes it."
    )
  );

  // the upload STAGING library (5H2): bytes cannot cross the connector,
  // so uploads happen in SharePoint's own UI here and the app copies
  // server-side into the target library
  const stRow = el("div", "app-settings-row app-access-grouprow");
  const stText = el("div", "");
  stText.appendChild(el("div", "app-user-field-label", "Upload staging library"));
  const stNote = el("div", "app-settings-note", "");
  stText.appendChild(stNote);
  const stInput = el("input", "app-input") as HTMLInputElement;
  stInput.placeholder = "Library title, e.g. DMS-Upload";
  const stSave = el("button", "app-btn", "Save") as HTMLButtonElement;
  const paintSt = () => {
    stInput.value = cfg.stagingLibrary;
    stNote.textContent =
      cfg.stagingLibrary !== ""
        ? "Pool members and controllers can add documents by upload through this library."
        : "Not set — documents can only be added from templates.";
  };
  stSave.addEventListener("click", () => {
    void (async () => {
      cfg.stagingLibrary = stInput.value.trim();
      await saveAppDocsConfigKeepingSync(cfg);
      cfg = await appDocsConfig();
      paintSt();
    })();
  });
  paintSt();
  stRow.append(stText, el("span", "app-bar-gap"), stInput, stSave);
  card.appendChild(stRow);
  card.appendChild(
    el(
      "div",
      "app-field-hint",
      "Create it on the DMS site (a plain document library, e.g. DMS-Upload), " +
        "writable by everyone who adds or replaces documents (simplest: all app " +
        "users — replace-by-upload is open to whoever holds a check-out), and do " +
        "NOT expose it under Settings → Documents — it is plumbing, not a register."
    )
  );
}

/** Users: search + site/role filters, role + site assignment. */
async function renderUsers(body: HTMLElement, me: RosterPerson): Promise<void> {
  clear(body);
  const canEdit = me.role === "superadmin";
  // a site admin ADDS from the directory too (Ben, 2026-10-27), into
  // their own site, as a user — roles and moves stay a super admin's
  const canAdd = canEdit || (me.role === "siteadmin" && me.site !== "");
  if (!canEdit) {
    body.appendChild(
      el("div", "app-settings-note", `Site admins can add people from the directory into ${me.site || "their site"}, place people who have no site yet into it, and set department and crew for their own site's people. Roles and moves between sites need a super admin.`)
    );
  }
  // the document groups' membership, read once beside the roster (Ben,
  // 2026-10-29: "manage it as a column in the Users tab too") — a
  // failed read leaves the column saying so, never the register
  const groupsPending = import("../docs/groupMembers")
    .then(({ loadDocGroups }) => loadDocGroups(me.whoId))
    .catch(() => null);
  // the three reads side by side (2026-11-01: the tab opened in series)
  const [orgRaw, crewLib, firstPeople] = await Promise.all([orgJson(), rosterPatternLibrary(), listPeople(true)]);
  const orgTree = parseOrgTree(orgRaw);
  const sites = orgTree.map((s) => s.site);
  let people = firstPeople;
  const docGroups = await groupsPending;
  // reload the roster and repaint the list in place (keeps the cards'
  // own notes — e.g. the sync summary — on screen)
  const reloadPeople = async () => {
    people = await listPeople(true);
    draw();
  };
  if (canEdit) {
    // the access-group card moved to its own tab (Ben, 2026-08-06) —
    // a pointer keeps the old muscle memory working
    const moved = el("div", "app-settings-note");
    moved.append(
      "Group linkage lives under ",
      Object.assign(el("a", "", "Access control"), { href: "#/settings/access" }),
      " now — the app access group and the document control groups together."
    );
    body.appendChild(moved);
  }

  // directory reads (job title + account status) are lazy and cached, so
  // re-filtering never refetches and large rosters aren't hit all at once
  const dirResolved = new Map<string, DirectoryProfile>();
  const dirInflight = new Map<string, Promise<DirectoryProfile>>();
  const dir = {
    get: (whoId: string) => dirResolved.get(whoId),
    load: (whoId: string) => {
      if (dirResolved.has(whoId)) return Promise.resolve(dirResolved.get(whoId)!);
      let pr = dirInflight.get(whoId);
      if (!pr) {
        pr = directoryProfile(whoId).then((d) => {
          dirResolved.set(whoId, d);
          dirInflight.delete(whoId);
          return d;
        });
        dirInflight.set(whoId, pr);
      }
      return pr;
    },
  };

  // --- filter bar: search, site, role, status ---
  let query = "";
  let siteFilter = "";
  let roleFilter = "";
  let statusFilter = "";

  const search = el("input", "app-input") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search name, email or job title";
  // the roster is PAGED (Ben, 2026-11-01: every row read the directory
  // on open, so a long roster meant hundreds of calls) — a page of rows
  // at a time, the filters starting from the first page
  let page = 0;
  const restart = () => {
    page = 0;
    draw();
  };
  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    restart();
  });
  const siteSel = labelledFilter("Any site", sites.map((s) => ({ value: s, label: s })));
  siteSel.addEventListener("change", () => {
    siteFilter = siteSel.value;
    restart();
  });
  const roleSel = labelledFilter(
    "Any role",
    ROLES.map((rk) => ({ value: rk, label: roleLabel(rk) }))
  );
  roleSel.addEventListener("change", () => {
    roleFilter = roleSel.value;
    restart();
  });
  const statusSel = labelledFilter("Any status", [
    { value: "active", label: "Active" },
    { value: "revoked", label: "Revoked" },
  ]);
  statusSel.addEventListener("change", () => {
    statusFilter = statusSel.value;
    restart();
  });
  const bar = el("div", "app-settings-row app-users-filters");
  bar.append(search, siteSel, roleSel, statusSel);
  // ONE search per intent (design review Phase 5.1): the filter bar
  // filters the roster; adding someone is an explicit button that opens
  // the directory search on demand
  // ONE search box (Ben, 2026-10-08): the roster filters as you type; the
  // button sends the same text to the directory, and a hit is placed as
  // it is added — no second search, no re-find in the roster
  let openDirectory: () => void = () => undefined;
  if (canAdd) {
    const addBtn = el("button", "app-btn app-btn-primary", "Search directory & add") as HTMLButtonElement;
    addBtn.type = "button";
    addBtn.title = canEdit
      ? "Search the directory for what is typed in the search box, then add and place them"
      : `Search the directory for what is typed in the search box, then add them to ${me.site}`;
    bar.appendChild(addBtn);
    body.appendChild(bar);
    const dir = directoryAddCard({
      getPeople: () => people,
      onAdded: () => void reloadPeople(),
      orgTree,
      sites,
      crewLib,
      fixedSite: canEdit ? undefined : me.site,
    });
    body.appendChild(dir.card);
    openDirectory = () => {
      const q = search.value.trim();
      dir.run(q);
      if (q.length < 2) search.focus();
    };
    addBtn.addEventListener("click", openDirectory);
    // Enter in the box presses the button (tranche 5, F2)
    search.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      openDirectory();
    });
    // a phone opens the tab to ADD someone (Ben, 2026-10-07): the search
    // box is the first thing, the button beside it
    if (isPhoneWindow()) search.focus();
    // a whole site at once (team-import-proposal-2026-10-31.md): the
    // site owner's reporting tree, reviewed, then written in one pass
    if (canEdit) {
      const importBtn = el("button", "app-btn", "Import a site's team…") as HTMLButtonElement;
      importBtn.type = "button";
      importBtn.title = "Walk the site owner's reporting lines in the directory, review the list, add them as this site's users";
      importBtn.addEventListener("click", () => {
        void import("../people/importTeam").then(({ openTeamImport }) =>
          openTeamImport({ host: body, me, orgTree, site: siteFilter || undefined, onDone: () => void reloadPeople() })
        );
      });
      bar.appendChild(importBtn);
    }
  } else {
    body.appendChild(bar);
  }

  // shared header row — the grid's column labels live here once, not on
  // every row (Phase 5.2); the count leads it
  const head = el("div", "app-user-head");
  const count = el("span", "app-user-head-count", "");
  head.append(
    count,
    el("span", "app-user-head-col", "Site"),
    el("span", "app-user-head-col", "Department"),
    el("span", "app-user-head-col", "Area"),
    el("span", "app-user-head-col", "Crew"),
    el("span", "app-user-head-col", "Role"),
    el("span", "app-user-head-col", "Access"),
    el("span", "app-user-head-col", "Document roles")
  );
  body.appendChild(head);
  const list = el("div", "app-people-list");
  body.appendChild(list);
  const pager = el("div", "app-users-pager");
  body.appendChild(pager);
  body.appendChild(roleLegend());

  const draw = () => {
    clear(list);
    clear(pager);
    const shown = people.filter((p) => {
      if (siteFilter !== "" && p.site !== siteFilter) return false;
      if (roleFilter !== "" && p.role !== roleFilter) return false;
      if (statusFilter === "active" && !p.active) return false;
      if (statusFilter === "revoked" && p.active) return false;
      if (query !== "") {
        const title = dir.get(p.whoId)?.jobTitle ?? "";
        const hay = `${p.who} ${p.email} ${title}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
    const revoked = people.filter((p) => !p.active).length;
    const pages = pageCount(shown.length, USERS_PAGE_SIZE);
    page = Math.min(page, Math.max(0, pages - 1));
    const slice = pageSlice(shown, page, USERS_PAGE_SIZE);
    count.textContent =
      `${shown.length} of ${people.length} ${people.length === 1 ? "person" : "people"}` +
      (pages > 1 ? ` · ${pageLabel(shown.length, page, USERS_PAGE_SIZE)}` : "") +
      (revoked > 0 ? ` · ${revoked} revoked` : "");
    for (const p of slice) list.appendChild(userRow(p, sites, crewLib, canEdit, me, dir, draw, orgTree, docGroups));
    if (pages > 1) {
      const prev = el("button", "app-btn", "‹ Previous") as HTMLButtonElement;
      prev.type = "button";
      prev.disabled = page === 0;
      prev.addEventListener("click", () => {
        page -= 1;
        draw();
        head.scrollIntoView({ block: "start", behavior: "smooth" });
      });
      const next = el("button", "app-btn", "Next ›") as HTMLButtonElement;
      next.type = "button";
      next.disabled = page >= pages - 1;
      next.addEventListener("click", () => {
        page += 1;
        draw();
        head.scrollIntoView({ block: "start", behavior: "smooth" });
      });
      pager.append(prev, el("span", "app-users-pager-label", `Page ${page + 1} of ${pages} · ${pageLabel(shown.length, page, USERS_PAGE_SIZE)}`), next);
    }
    if (shown.length === 0) {
      const empty = el("div", "app-settings-note app-users-empty", "No users match those filters.");
      if (canEdit && query !== "") {
        // the moment the roster has no one: the directory is one click
        const toDir = el("button", "app-link", `Search the directory for “${search.value.trim()}”`) as HTMLButtonElement;
        toDir.type = "button";
        toDir.addEventListener("click", openDirectory);
        empty.append(" ", toDir);
      }
      list.appendChild(empty);
    }
  };
  draw();
}

interface DirectoryLookup {
  get: (whoId: string) => DirectoryProfile | undefined;
  load: (whoId: string) => Promise<DirectoryProfile>;
}

/** A "Any …" default option followed by {value,label} choices. */
function labelledFilter(
  placeholder: string,
  options: { value: string; label: string }[]
): HTMLSelectElement {
  const s = el("select", "app-input") as HTMLSelectElement;
  const any = el("option", "", placeholder) as HTMLOptionElement;
  any.value = "";
  s.appendChild(any);
  for (const o of options) {
    const opt = el("option", "", o.label) as HTMLOptionElement;
    opt.value = o.value;
    s.appendChild(opt);
  }
  return s;
}

/** Role picker with friendly labels (no blank option). */
function roleSelect(value: string): HTMLSelectElement {
  const s = el("select", "app-input") as HTMLSelectElement;
  for (const rk of ROLES) {
    const opt = el("option", "", roleLabel(rk)) as HTMLOptionElement;
    opt.value = rk;
    if (rk === value) opt.selected = true;
    s.appendChild(opt);
  }
  return s;
}

/** A control preceded by a small caption ("Site", "Role"). */
function labelledControl(label: string, control: HTMLElement): HTMLElement {
  const wrap = el("label", "app-user-field");
  wrap.append(el("span", "app-user-field-label", label), control);
  return wrap;
}

/** The role definitions, shown under the roster behind a disclosure —
 *  reference material, not everyday reading (design review Phase 5.6). */
function roleLegend(): HTMLElement {
  const box = el("div", "app-role-legend");
  const toggle = el("button", "app-legend-toggle", "▸ What the roles mean") as HTMLButtonElement;
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  const items = el("div", "app-role-legend-items");
  items.style.display = "none";
  for (const rk of ROLES) {
    const item = el("div", "app-role-legend-item");
    item.append(
      el("span", `app-role-badge app-role-${rk}`, roleLabel(rk)),
      el("span", "app-role-legend-blurb", ROLE_META[rk].blurb)
    );
    items.appendChild(item);
  }
  toggle.addEventListener("click", () => {
    const open = items.style.display === "none";
    items.style.display = open ? "" : "none";
    toggle.textContent = `${open ? "▾" : "▸"} What the roles mean`;
    toggle.setAttribute("aria-expanded", String(open));
  });
  box.append(toggle, items);
  return box;
}

/** One roster row: identity + status, job title, and labelled controls. */
function userRow(
  p: RosterPerson,
  sites: string[],
  crewLib: Record<string, SiteRosterPattern[]>,
  canEdit: boolean,
  me: RosterPerson,
  dir: DirectoryLookup,
  onChanged: () => void,
  orgTree: { site: string; departments: { department: string; areas: string[] }[] }[] = [],
  docGroups: import("../docs/groupMembers").DocGroupsState | null = null
): HTMLElement {
  const r = el("div", "app-user-row");
  r.dataset.whoid = p.whoId;
  if (!p.active) r.classList.add("app-user-revoked");

  const main = el("div", "app-user-main");
  // initials avatar (Phase 5.2) — identity lands before the name is read
  const initials = p.who
    .split(/\s+/)
    .filter((w) => w !== "")
    .map((w) => w[0].toUpperCase());
  const avatar = el(
    "span",
    "app-user-avatar",
    (initials[0] ?? "?") + (initials.length > 1 ? initials[initials.length - 1] : "")
  );
  const ident = el("div", "app-user-ident");
  const nameLine = el("div", "app-user-nameline");
  const roleBadge = el("span", `app-role-badge app-role-${p.role}`, roleLabel(p.role));
  const statusBadge = statusChip(
    p.active ? "● Active" : "○ Revoked",
    p.active ? "green" : "neutral"
  );
  nameLine.append(el("span", "app-people-name", p.who), roleBadge, statusBadge);

  // job title + directory account status, filled once the directory read
  // resolves (Office 365 Users). A missing/disabled account is surfaced.
  const titleLine = el("div", "app-user-title", "…");
  const emailLine = el("div", "app-user-email", p.email || "no email on file");
  ident.append(nameLine, titleLine, emailLine);
  // the build the person last opened (release gate): who has not reopened
  // since a push, and which build a report came from
  if (p.lastBuild) ident.appendChild(el("div", "app-field-hint app-user-build", `Last opened on ${buildLabel(p.lastBuild)}`));
  main.append(avatar, ident);
  r.appendChild(main);

  const paintDirectory = (d: DirectoryProfile) => {
    if (!d.found) {
      titleLine.textContent = "No directory account (removed from Entra)";
      titleLine.classList.add("app-user-dirwarn");
    } else if (!d.accountEnabled) {
      titleLine.textContent =
        (d.jobTitle ? `${d.jobTitle} · ` : "") + "Entra account disabled";
      titleLine.classList.add("app-user-dirwarn");
    } else {
      titleLine.textContent = d.jobTitle || "No job title set";
      titleLine.classList.toggle("app-settings-note", d.jobTitle === "");
    }
  };
  const cached = dir.get(p.whoId);
  if (cached) paintDirectory(cached);
  else void dir.load(p.whoId).then(paintDirectory);

  const controls = el("div", "app-user-controls");
  // a revoked person's placement and role are frozen — restore access
  // first, then edit (prevents silent changes to someone locked out)
  const editable = canEdit && p.active;
  // a SITE ADMIN (Ben, 2026-09-17) places people who have no site yet into
  // their own site, and sets department + crew for their own site's people
  const siteAdmin = !canEdit && me.role === "siteadmin" && me.site !== "" && p.active;
  const canPlace = siteAdmin && p.site === "";
  const canSubPlace = editable || (siteAdmin && (p.site === "" || p.site === me.site));
  // crew: from the site's roster patterns; a site with none offers only —
  const crew = select(crewsForSite(crewLib, p.site), p.crew ?? "");
  crew.disabled = !canSubPlace || p.site === "";
  const deptsOf = (siteName: string) => orgTree.find((x) => x.site === siteName)?.departments.map((d) => d.department) ?? [];
  const areasOf = (siteName: string, d: string) => orgTree.find((x) => x.site === siteName)?.departments.find((x) => x.department === d)?.areas ?? [];
  const dept = select(deptsOf(p.site), p.department);
  dept.disabled = !canSubPlace || p.site === "";
  const area = select(areasOf(p.site, p.department), p.area);
  area.disabled = !canSubPlace || p.department === "";
  dept.addEventListener("change", () => {
    if (dept.value !== p.department) {
      p.area = "";
      rebuildSelect(area, areasOf(p.site, dept.value));
    }
    p.department = dept.value;
    area.disabled = !canSubPlace || p.department === "";
    void upsertPerson({ ...p });
  });
  area.addEventListener("change", () => {
    p.area = area.value;
    void upsertPerson({ ...p });
  });
  crew.addEventListener("change", () => {
    p.crew = crew.value || undefined;
    void upsertPerson({ ...p });
  });
  // editable site (clearing department/area/crew when the site changes so
  // a stale sub-placement can't outlive its site)
  const site = select(canPlace ? [me.site] : sites, p.site);
  site.value = p.site;
  site.disabled = !editable && !canPlace;
  if (canPlace) site.title = `Place ${p.who} in ${me.site}`;
  site.addEventListener("change", () => {
    if (site.value !== p.site) {
      p.department = "";
      p.area = "";
      p.crew = undefined;
      rebuildSelect(crew, crewsForSite(crewLib, site.value));
      rebuildSelect(dept, deptsOf(site.value));
      rebuildSelect(area, []);
    }
    p.site = site.value;
    crew.disabled = !canSubPlace || p.site === "";
    dept.disabled = !canSubPlace || p.site === "";
    area.disabled = !canSubPlace || p.department === "";
    void upsertPerson({ ...p });
  });
  // access-group sync rides every roster write (inside upsertPerson); a
  // failure never blocks the edit — it surfaces on the person's CURRENT
  // row, which may be a fresh element if the list redrew meanwhile
  const syncWarn = (err: unknown) => {
    const live =
      document.querySelector<HTMLElement>(
        `.app-people-list [data-whoid="${CSS.escape(p.whoId)}"]`
      ) ?? r;
    if (!live.querySelector(".app-user-syncwarn")) {
      const detail = err instanceof Error ? ` (${err.message.slice(0, 120)})` : "";
      live.appendChild(
        el(
          "div",
          "app-settings-note app-user-syncwarn",
          `Access-group sync failed${detail} — a group owner can run Sync now above.`
        )
      );
    }
  };
  const role = roleSelect(p.role);
  const isSelf = p.whoId === me.whoId;
  role.disabled = !editable || isSelf; // no self-demotion footguns
  role.addEventListener("change", () => {
    p.role = role.value || "user";
    roleBadge.textContent = roleLabel(p.role);
    roleBadge.className = `app-role-badge app-role-${p.role}`;
    void upsertPerson({ ...p }, syncWarn);
  });
  const roleCell = labelledControl("Role", role);
  if (isSelf && canEdit) {
    // say WHY it is disabled (Phase 5.3)
    roleCell.appendChild(el("span", "app-user-selfhint", "You can't change your own role"));
  }
  controls.append(labelledControl("Site", site), labelledControl("Department", dept), labelledControl("Area", area), labelledControl("Crew", crew), roleCell);

  // revoke / restore app access (removes them from meeting rosters and
  // people pickers while keeping the row so it can be restored). Revoke
  // confirms, naming the person and the consequence (Phase 5.5).
  if (canEdit && !isSelf) {
    const access = el(
      "button",
      `app-btn ${p.active ? "app-btn-danger" : ""}`,
      p.active ? "Revoke access…" : "Restore access"
    ) as HTMLButtonElement;
    const flip = () => {
      p.active = !p.active;
      // revoke leaves the group / restore rejoins (inside upsertPerson);
      // syncWarn re-finds the row the redraw below creates
      void upsertPerson({ ...p }, syncWarn).then(onChanged);
    };
    access.addEventListener("click", () => {
      if (!p.active) {
        flip(); // restoring is the undo — no ceremony
        return;
      }
      const host = (r.closest(".app-settings-body") as HTMLElement) ?? r;
      const dlg = openDialog({
        host,
        title: `Revoke access for ${p.who}?`,
        buttons: [
          { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
          {
            label: "Revoke access",
            kind: "danger",
            onClick: () => {
              dlg.close();
              flip();
            },
          },
        ],
      });
      dlg.body.appendChild(
        el(
          "div",
          "app-settings-note",
          `${p.who} leaves the access group and disappears from meeting ` +
            "rosters and people pickers. Their row stays here so access " +
            "can be restored later."
        )
      );
    });
    controls.append(labelledControl("Access", access));
  } else {
    // an empty cell keeps the grid's columns aligned
    controls.append(el("span", "app-user-field"));
  }

  // Document groups (Ben, 2026-10-29): controller and owner/approver as
  // two toggles per person — the same Graph road as the Members…
  // dialogs under Access control. A super admin who OWNS the group in
  // Entra writes; everyone else reads. Unticking asks first (a settings
  // change that writes at once).
  {
    const cell = el("div", "app-user-groups");
    if (docGroups === null || (docGroups.controllers === null && docGroups.pool === null)) {
      const none = el("span", "app-user-selfhint", docGroups === null ? "not read" : "none linked");
      none.title = docGroups === null ? "The document groups could not be read" : "Link the document control groups under Settings → Access control";
      cell.appendChild(none);
    } else {
      const toggle = (kind: "controllers" | "pool", label: string) => {
        const g = kind === "controllers" ? docGroups.controllers : docGroups.pool;
        if (g === null) return;
        const members = kind === "controllers" ? docGroups.inControllers : docGroups.inPool;
        const owns = kind === "controllers" ? docGroups.ownsControllers : docGroups.ownsPool;
        const failed = docGroups.failed.includes(g.name);
        const line = el("label", "app-check app-user-groupcheck");
        const box = el("input") as HTMLInputElement;
        box.type = "checkbox";
        box.checked = members.has(p.whoId);
        const selfController = kind === "controllers" && p.whoId === me.whoId;
        const writable = canEdit && owns && p.active && !failed && !selfController;
        box.disabled = !writable;
        line.title = failed
          ? `${g.name}: the membership could not be read`
          : !canEdit
            ? `${g.name} — a super admin changes this`
            : !owns
              ? `${g.name} — you are not an owner of this group in Entra, so it reads only here`
              : selfController
                ? "You cannot remove yourself from Document controllers here"
                : !p.active
                  ? "Restore access first"
                  : kind === "controllers"
                    ? `${g.name} — ticking also makes them a member and owner of the owners & approvers group`
                    : `${g.name} — who may be named owner or approver`;
        line.append(box, document.createTextNode(label));
        const note = el("span", "app-user-syncwarn");
        note.style.display = "none";
        box.addEventListener("change", () => {
          const want = box.checked;
          box.disabled = true;
          void (async () => {
            const { addToGroup, removeFromGroup, removalNote } = await import("../docs/groupMembers");
            if (!want) {
              const ok = await confirmRemoval(`${p.who} from ${g.name}`, removalNote(kind));
              if (!ok) {
                box.checked = true;
                box.disabled = false;
                return;
              }
            }
            try {
              const tails = want ? await addToGroup(kind, docGroups, p.whoId) : await removeFromGroup(kind, docGroups, p.whoId);
              if (want) {
                members.add(p.whoId);
                // a controller is a pool member too — the other box follows
                if (kind === "controllers" && docGroups.pool !== null) {
                  docGroups.inPool.add(p.whoId);
                  const other = cell.querySelector<HTMLInputElement>("input[data-kind=pool]");
                  if (other !== null) other.checked = true;
                }
              } else members.delete(p.whoId);
              if (tails.length > 0) {
                note.textContent = tails.join("; ");
                note.style.display = "";
              } else note.style.display = "none";
            } catch (e) {
              box.checked = !want;
              note.textContent = `Could not ${want ? "add" : "remove"}: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`;
              note.style.display = "";
            }
            box.disabled = false;
          })();
        });
        box.dataset.kind = kind;
        cell.append(line);
        r.appendChild(note);
      };
      toggle("controllers", "Controller");
      toggle("pool", "Owner/approver");
    }
    controls.append(labelledControl("Document roles", cell));
  }

  // a phone (mobile review, 2026-10-07): the six controls hide behind
  // one Edit toggle per row, so the list reads as names first
  const edit = el("button", "app-link app-user-edittoggle", "Edit ▾") as HTMLButtonElement;
  edit.type = "button";
  edit.setAttribute("aria-expanded", "false");
  edit.addEventListener("click", () => {
    const open = r.classList.toggle("app-user-row-open");
    edit.textContent = open ? "Done ▴" : "Edit ▾";
    edit.setAttribute("aria-expanded", String(open));
  });
  main.appendChild(edit);
  r.appendChild(controls);
  return r;
}

/** Request admin: the one-time bootstrap path (only while no super admin). */
async function renderRequest(body: HTMLElement, me: RosterPerson): Promise<void> {
  clear(body);
  const open = !(await superAdminExists());
  if (!open) {
    body.appendChild(
      el(
        "div",
        "app-settings-note",
        "Ask a super admin to grant you a role (they do it under Settings → Users)."
      )
    );
    // who to ask (Ben, 2026-10-08): the active super admins, with a
    // mail link each — the roster is readable by everyone, so a plain
    // user can see whom to contact
    const admins = (await listPeople().catch(() => [] as RosterPerson[])).filter((p) => p.role === "superadmin");
    body.appendChild(settingsSection("Super admins"));
    if (admins.length === 0) {
      body.appendChild(el("div", "app-settings-note", "No super admin is listed on the roster yet."));
      return;
    }
    const list = el("div", "app-group-list app-admin-list");
    for (const p of admins) {
      const r = el("div", "app-group-row app-admin-row");
      r.appendChild(el("span", "app-people-name", p.who));
      if (p.email !== "") {
        const a = el("a", "app-user-email", p.email) as HTMLAnchorElement;
        a.href = `mailto:${encodeURIComponent(p.email)}`;
        r.appendChild(a);
      } else {
        r.appendChild(el("span", "app-user-email", "no email on file"));
      }
      list.appendChild(r);
    }
    body.appendChild(list);
    return;
  }
  body.appendChild(
    el("div", "app-settings-note", "Initial setup: enter the setup code to become the first super admin.")
  );
  const code = el("input", "app-input") as HTMLInputElement;
  code.type = "password";
  code.placeholder = "Setup code";
  const go = el("button", "app-btn", "Submit") as HTMLButtonElement;
  const note = el("span", "app-settings-note", "");
  go.addEventListener("click", () => {
    void (async () => {
      // re-check at submit time: first-in wins, the window then closes
      if (await superAdminExists()) {
        note.textContent = "A super admin already exists — the setup window has closed.";
        return;
      }
      if (code.value !== BOOTSTRAP_CODE) {
        note.textContent = "That code is not recognised.";
        return;
      }
      await upsertPerson({ ...me, role: "superadmin" });
      note.textContent = "You are now the super admin. Reload to see the admin tabs.";
    })();
  });
  body.append(row("Setup code", code), row("", go), note);
}

// ---- Organisation: site tree + site settings + protected times ----

interface OrgSiteNode {
  site: string;
  departments: { department: string; areas: string[] }[];
}

/**
 * Organisation \u2014 one hierarchical list, company \u2192 site \u2192 department \u2192
 * area, each level carrying an optional owner. Structure edits (add /
 * rename / reorder / drag site between companies) work as before; site
 * cadence (rosters, protected times) lives on its own tab now.
 */
async function renderOrg(
  body: HTMLElement,
  me: RosterPerson,
  ctx: DirtyCtx
): Promise<void> {
  clear(body);
  const isSuper = me.role === "superadmin";
  const tree = parseOrgTree(await orgJson(true)) as OrgSiteNode[];
  const archived = await archivedSites();
  const hubTabsBySite = await allSiteHubTabs();
  // (the site's process TYPE select left this card 2026-10-29: a site
  // owns its own tree under Settings → Processes — features-plan §1)
  // the per-site cascade floor lives here too (Ben, 2026-10-08 — moved
  // from Settings → Priorities: a site setting sits with the site)
  const cascadeBySite = await allSitePrioritySettings();
  // archived sites keep their rows but leave the live tree; they list at
  // the bottom with Restore (Ben, 2026-08-19)
  const sites = tree.map((s) => s.site).filter((s) => !archived.includes(s));
  const companyList = await companies();
  const siteCompany = await siteCompanies();
  const ownersBySite = await allSiteOwners();
  const coOwners = await companyOwners();
  for (const s of sites) ownersBySite[s] ??= { departments: {}, areas: {} };
  // each site's TEAMS, under their areas (2026-12-15, the fifth level):
  // held beside the tree, saved with it
  const teamsBySite = await allSiteTeams();
  for (const s of sites) teamsBySite[s] ??= [];
  const editableSites = isSuper ? sites : sites.filter((s) => s === me.site);
  // a site admin sees ONLY their site (Ben, 2026-10-02); a superadmin
  // sees every site collapsed to its head, a site admin every
  // department collapsed — the page was a long scroll otherwise
  const visibleSites = isSuper ? sites : editableSites;
  const collapsedSites = new Set<string>(isSuper ? sites : []);
  const collapsedDepts = new Set<string>();
  // org-key-gate: ok — which rows of THIS editor are folded; never stored, never read as an address
  if (!isSuper) for (const t of tree) for (const d of t.departments) collapsedDepts.add(`${t.site}|${d.department}`);
  const toggleBtn = (open: boolean, what: string, onToggle: () => void): HTMLButtonElement => {
    const b = el("button", "app-org-toggle", open ? "▾" : "▸") as HTMLButtonElement;
    b.type = "button";
    b.title = open ? `Collapse ${what}` : `Expand ${what}`;
    b.setAttribute("aria-expanded", open ? "true" : "false");
    b.addEventListener("click", onToggle);
    return b;
  };

  const touched = new Set<string>();
  let coOwnersTouched = false;
  const pendingRenames: {
    site: string;
    kind: "dept" | "area";
    department: string;
    oldName: string;
    newName: string;
  }[] = [];
  /** Units removed since the last save, as label paths — write-through
   *  retires their terms (term-store-proposal §8). */
  const pendingRemovals: string[][] = [];
  /** Write-through's outcome, shown at the top of the page after a
   *  save: the term set followed, or the push is owed. */
  const sayTermPush = (summary: string) => {
    if (summary === "") return;
    const line = el("div", "app-settings-note app-org-termpush", summary);
    body.prepend(line);
    setTimeout(() => line.remove(), 12000);
  };
  const pushOrg = async (opts: { removed?: string[][]; restored?: string[][] } = {}) => {
    const r = await import("../docs/termWrite").then((m) => m.pushOrgTerms(opts)).catch((e) => ({ summary: `Term set: push failed — ${e instanceof Error ? e.message : String(e)}` }));
    sayTermPush(r.summary);
  };

  const guardLeave = async (): Promise<boolean> => {
    if (!ctx.isDirty()) return true;
    const choice = await promptUnsaved();
    if (choice === "cancel") return false;
    if (choice === "save") await ctx.saveCurrent();
    return true;
  };

  body.appendChild(
    el(
      "div",
      "app-settings-note",
      isSuper
        ? "The whole organisation, top to bottom \u2014 every level can carry an owner, and an area can hold teams. Sites open on their heads; expand one to work in it."
        : "Your site, top to bottom \u2014 departments, areas and their teams, each able to carry an owner. Expand a department to work in it."
    )
  );
  const treeBox = el("div", "app-org-tree");
  body.appendChild(treeBox);

  let draggingSite: string | null = null;

  // the roster, read once for the owner pickers on this page
  let ownerRoster: Promise<RosterPerson[]> | null = null;
  /** `at` is the org the owner is for: someone found in the directory
   *  and new to the app lands there (a company's owner: no site). */
  const ownerChip = (
    current: PersonRef | undefined,
    canEdit: boolean,
    at: { site: string; department: string },
    apply: (p: PersonRef | null) => void
  ): HTMLElement => {
    const chip = el(
      "button",
      "app-owner" + (current ? "" : " app-owner-none"),
      current ? `Owner \u00b7 ${current.who}` : "\uFF0B Owner"
    ) as HTMLButtonElement;
    chip.type = "button";
    chip.disabled = !canEdit;
    chip.title = canEdit
      ? current
        ? `Owner: ${current.who} \u2014 click to change`
        : "Set an owner"
      : current
        ? `Owner: ${current.who}`
        : "";
    chip.addEventListener("click", () => {
      void (async () => {
        // the app's one owner picker and its one directory road
        // (tranche 5, F4): the private copy here restored a revoked
        // person and placed a new one nowhere
        const [{ pickOwner }, { directoryRoad }, roster] = await Promise.all([
          import("../priorities/dialogs"),
          import("../people/directoryAdd"),
          (ownerRoster ??= listPeople().then((r) => [...r])),
        ]);
        const res = await pickOwner(body, roster, current ?? null, "owner", {
          directory: directoryRoad(me, at, roster),
          note: "The person accountable for this part of the organisation.",
        });
        if (res === null) return;
        apply(res === "clear" ? null : res);
        ctx.markDirty();
        draw();
      })();
    });
    return chip;
  };

  // ---- immediate structural flows (guarded; full re-render) ----

  /** An org was renamed: the open actions stamped with its old name take
   *  the new one (store/actionOrgs.ts). A site can carry thousands, so
   *  the pass says how far it has got; it never fails the rename — a
   *  stamp left behind is put right by "Re-stamp actions". */
  const moveActionStamps = async (renames: { from: string; to: string }[]): Promise<void> => {
    if (renames.length === 0) return;
    const note = progressNote("Updating actions", "Finding the actions stamped with the old name…");
    try {
      const { renameOrgStamps } = await import("../store/actionOrgs");
      for (const rn of renames) {
        await renameOrgStamps(rn.from, rn.to, (done, total) => note.set(`${done.toLocaleString()} of ${total.toLocaleString()} actions`));
      }
    } catch (err) {
      console.warn("action org stamps: rename failed", err);
    } finally {
      note.close();
    }
  };

  const renameSite = (site: string) => {
    void (async () => {
      const name = (
        (await promptText({ title: "Rename site", initial: site, confirmLabel: "Rename" })) ??
        ""
      ).trim();
      if (name === "" || name === site || name === APP_ROW || sites.includes(name)) return;
      if (!(await guardLeave())) return;
      await renameSiteRow(site, name); // the owners column travels with the row
      await renameBoardsSite(site, name);
      // the site's process tree follows (its root term renames through the sync)
      await import("../store/processes").then((m) => m.renameSiteProcessRoot(site, name)).catch(() => undefined);
      // the Organisation term set: journaled, then pushed at once
      await import("../docs/orgJournal").then((m) => m.journalOrgRenames([{ from: [site], to: [name] }])).catch(() => undefined);
      for (const p of await listPeople(true)) {
        // the action stamps are moved in one pass below, not person by person
        if (p.site === site) await upsertPerson({ ...p, site: name }, undefined, { skipActionRestamp: true });
      }
      await moveActionStamps([{ from: site, to: name }]);
      if (me.site === site) me.site = name;
      await renderOrg(body, me, ctx);
      await pushOrg();
    })();
  };

  const renameCompanyFlow = (company: string) => {
    void (async () => {
      const name = (
        (await promptText({ title: "Rename company", initial: company, confirmLabel: "Rename" })) ??
        ""
      ).trim();
      if (name === "" || name === company || companyList.includes(name)) return;
      if (!(await guardLeave())) return;
      await renameCompany(company, name); // moves the owner key too
      await renderOrg(body, me, ctx);
    })();
  };

  const addSiteFlow = (company: string) => {
    void (async () => {
      const name = (
        (await promptText({
          title: "Add site",
          note: `Under ${company}.`,
          placeholder: "Site name",
          confirmLabel: "Add",
        })) ?? ""
      ).trim();
      if (name === "" || name === APP_ROW || sites.includes(name)) return;
      if (!(await guardLeave())) return;
      await saveSiteDepartments(name, "[]");
      await saveSiteCompany(name, company);
      await renderOrg(body, me, ctx);
      await pushOrg({ restored: [[name]] });
    })();
  };

  const addCompanyFlow = () => {
    void (async () => {
      const name = (
        (await promptText({ title: "Add company", placeholder: "Company name", confirmLabel: "Add" })) ??
        ""
      ).trim();
      if (name === "" || companyList.includes(name)) return;
      if (!(await guardLeave())) return;
      await saveCompanies([...companyList, name]);
      await renderOrg(body, me, ctx);
    })();
  };

  // ---- deferred renames (cascade to people/boards at save) ----

  const renameDept = (
    site: string,
    node: OrgSiteNode,
    d: OrgSiteNode["departments"][number],
    redraw: () => void
  ) => {
    void (async () => {
      const name = (
        (await promptText({ title: "Rename department", initial: d.department, confirmLabel: "Rename" })) ??
        ""
      ).trim();
      if (name === "" || name === d.department) return;
      if (node.departments.some((x) => x.department === name)) return;
      pendingRenames.push({
        site,
        kind: "dept",
        department: name,
        oldName: d.department,
        newName: name,
      });
      const owners = ownersBySite[site];
      if (owners.departments[d.department]) {
        owners.departments[name] = owners.departments[d.department];
        delete owners.departments[d.department];
      }
      for (const k of Object.keys(owners.areas)) {
        if (k.startsWith(`${d.department}/`)) {
          owners.areas[`${name}/${k.slice(d.department.length + 1)}`] = owners.areas[k];
          delete owners.areas[k];
        }
      }
      teamsBySite[site] = teamsAfterDepartmentRename(teamsBySite[site] ?? [], d.department, name);
      d.department = name;
      redraw();
    })();
  };

  const renameArea = (
    site: string,
    d: OrgSiteNode["departments"][number],
    ai: number,
    redraw: () => void
  ) => {
    void (async () => {
      const a = d.areas[ai];
      const name = (
        (await promptText({ title: "Rename area", initial: a, confirmLabel: "Rename" })) ?? ""
      ).trim();
      if (name === "" || name === a || d.areas.includes(name)) return;
      pendingRenames.push({
        site,
        kind: "area",
        department: d.department,
        oldName: a,
        newName: name,
      });
      const owners = ownersBySite[site];
      const oldKey = `${d.department}/${a}`;
      if (owners.areas[oldKey]) {
        owners.areas[`${d.department}/${name}`] = owners.areas[oldKey];
        delete owners.areas[oldKey];
      }
      teamsBySite[site] = teamsAfterAreaRename(teamsBySite[site] ?? [], d.department, a, name);
      d.areas[ai] = name;
      redraw();
    })();
  };

  // ---- an area's TEAMS (2026-12-15, the fifth level) ------------------------
  // Under their area, always. Each carries its owners — a leader, and a
  // step-up if there is one — as every level carries an owner. (Its
  // roster, a pattern and a place in it, is set with the site's rosters.)
  // A name that cannot be given is refused with the reason.
  const teamList = (site: string, department: string, area: string, canEdit: boolean, redraw: () => void): HTMLElement => {
    const box = el("div", "app-team-list");
    const mine = teamsOf(teamsBySite[site] ?? [], department, area);
    const refuse = (problem: string) => void promptConfirm({ title: problem, confirmLabel: "Close", hideCancel: true });
    for (const t of mine) {
      const row = el("div", "app-team-row");
      row.appendChild(el("span", "app-team-mark", "Team"));
      row.appendChild(el("span", "app-team-name", t.team));
      if (canEdit) {
        row.appendChild(
          editBtn("Rename team", () => {
            void (async () => {
              const name = ((await promptText({ title: "Rename team", initial: t.team, confirmLabel: "Rename" })) ?? "").trim();
              if (name === "" || name === t.team) return;
              const problem = teamNameProblem(teamsBySite[site] ?? [], department, area, name, t.team);
              if (problem !== "") return refuse(problem);
              teamsBySite[site] = renameTeam(teamsBySite[site] ?? [], department, area, t.team, name);
              redraw();
            })();
          })
        );
      }
      const setOwners = (owners: PersonRef[]) => {
        teamsBySite[site] = updateTeam(teamsBySite[site] ?? [], department, area, t.team, (x) => ({ ...x, owners }));
        touched.add(site);
      };
      // one chip an owner, then one more to add a step-up
      t.owners.forEach((o, oi) => {
        row.appendChild(
          ownerChip(o, canEdit, { site, department }, (p) => {
            const next = [...t.owners];
            if (p) next[oi] = p;
            else next.splice(oi, 1);
            setOwners(next.filter((x, i) => next.findIndex((y) => y.whoId === x.whoId && y.who === x.who) === i));
          })
        );
      });
      if (canEdit || t.owners.length === 0) {
        row.appendChild(
          ownerChip(undefined, canEdit, { site, department }, (p) => {
            if (p && !t.owners.some((x) => x.whoId === p.whoId && x.who === p.who)) setOwners([...t.owners, p]);
          })
        );
      }
      if (canEdit) {
        row.appendChild(
          removeBtn(() => {
            teamsBySite[site] = removeTeam(teamsBySite[site] ?? [], department, area, t.team);
            redraw();
          })
        );
      }
      box.appendChild(row);
    }
    if (canEdit) {
      const add = adder("Add team", (v) => {
        const problem = teamNameProblem(teamsBySite[site] ?? [], department, area, v);
        if (problem !== "") return refuse(problem);
        teamsBySite[site] = addTeam(teamsBySite[site] ?? [], department, area, v);
        redraw();
      });
      add.classList.add("app-team-adder");
      box.appendChild(add);
    }
    return box;
  };

  // ---- the hierarchy ----

  const siteCard = (site: string): HTMLElement => {
    const canEdit = editableSites.includes(site);
    const node = tree.find((t) => t.site === site)!;
    const owners = ownersBySite[site];
    const card = el("div", "app-site-card");
    const head = el("div", "app-site-head");
    const siteOpen = !collapsedSites.has(site);
    if (isSuper) {
      card.draggable = true;
      card.title = "Drag to another company to move";
      card.addEventListener("dragstart", (e) => {
        draggingSite = site;
        card.classList.add("app-dragging");
        e.dataTransfer?.setData("text/plain", site);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      });
      card.addEventListener("dragend", () => {
        draggingSite = null;
        card.classList.remove("app-dragging");
      });
      const handle = el("span", "app-drag-handle", "⠿");
      handle.title = "Drag to reorder, or onto another company to move";
      head.appendChild(handle);
      // reorder within the company: drop onto another site card of the
      // same company (a different company's container handles the move)
      const clearMarks = () => card.classList.remove("app-drop-before", "app-drop-after");
      card.addEventListener("dragover", (e) => {
        if (draggingSite === null || draggingSite === site) return;
        if ((siteCompany[draggingSite] ?? "") !== (siteCompany[site] ?? "")) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = card.getBoundingClientRect();
        const after = e.clientY > rect.top + rect.height / 2;
        card.classList.toggle("app-drop-after", after);
        card.classList.toggle("app-drop-before", !after);
      });
      card.addEventListener("dragleave", clearMarks);
      card.addEventListener("drop", (e) => {
        clearMarks();
        if (draggingSite === null || draggingSite === site) return;
        if ((siteCompany[draggingSite] ?? "") !== (siteCompany[site] ?? "")) return;
        e.preventDefault();
        e.stopPropagation();
        const moving = draggingSite;
        draggingSite = null;
        const rect = card.getBoundingClientRect();
        const after = e.clientY > rect.top + rect.height / 2;
        const company = siteCompany[site] ?? "";
        const list = sites.filter((x) => (siteCompany[x] ?? "") === company && x !== moving);
        const at = list.indexOf(site) + (after ? 1 : 0);
        list.splice(at, 0, moving);
        // reflect in the page's site list (other companies keep their places)
        const others = sites.filter((x) => (siteCompany[x] ?? "") !== company);
        sites.splice(0, sites.length, ...others, ...list);
        void (async () => {
          if (!(await guardLeave())) return;
          await saveSiteOrder(list);
          await renderOrg(body, me, ctx);
        })();
      });
    }
    head.appendChild(
      toggleBtn(siteOpen, site, () => {
        if (siteOpen) collapsedSites.add(site);
        else collapsedSites.delete(site);
        draw();
      })
    );
    head.appendChild(el("span", "app-site-name", site));
    if (!siteOpen) {
      const nd = node.departments.length;
      const na = node.departments.reduce((n, d) => n + d.areas.length, 0);
      head.appendChild(el("span", "app-org-summary", `${nd} department${nd === 1 ? "" : "s"} · ${na} area${na === 1 ? "" : "s"}`));
    }
    if (isSuper) head.appendChild(editBtn("Rename site", () => renameSite(site)));
    head.appendChild(
      ownerChip(owners.site, canEdit, { site, department: "" }, (p) => {
        owners.site = p ?? undefined;
        touched.add(site);
      })
    );
    if (!canEdit) head.appendChild(el("span", "app-status-badge", "view only"));
    if (isSuper) {
      head.appendChild(el("span", "app-bar-gap"));
      const arch = el("button", "app-btn app-btn-danger app-site-archive", "Archive site") as HTMLButtonElement;
      arch.type = "button";
      arch.title = "Hide this site from every list and picker; its boards, people and priorities are kept and it can be restored";
      arch.addEventListener("click", () => {
        void (async () => {
          if (!(await guardLeave())) return;
          const yes = await promptConfirm({
            title: `Archive ${site}?`,
            note: "The site leaves every org list, scope and picker. Its boards, people, documents and priorities are kept, and it can be restored from the bottom of this page.",
            confirmLabel: "Archive site",
            danger: true,
          });
          if (!yes) return;
          await setSiteArchived(site, true);
          await renderOrg(body, me, ctx);
          await pushOrg({ removed: [[site]] });
        })();
      });
      head.appendChild(arch);
    }
    card.appendChild(head);
    if (!siteOpen) return card;

    // which main hub tabs this site's people see (Ben, 2026-08-19)
    const tabsRow = el("div", "app-site-tabs");
    tabsRow.appendChild(el("span", "app-site-tabs-label", "Hub tabs"));
    const enabled = new Set(effectiveTabs(hubTabsBySite[site] ?? null));
    for (const t of HUB_TABS) {
      const chip = el("button", "app-site-tab" + (enabled.has(t.key) ? " app-site-tab-on" : ""), t.label) as HTMLButtonElement;
      chip.type = "button";
      chip.disabled = !canEdit;
      chip.title = canEdit ? (enabled.has(t.key) ? `Hide ${t.label} for ${site}` : `Show ${t.label} for ${site}`) : "";
      chip.addEventListener("click", () => {
        if (enabled.has(t.key)) {
          if (enabled.size === 1) return; // never lock a site out
          enabled.delete(t.key);
        } else enabled.add(t.key);
        const next = [...enabled];
        hubTabsBySite[site] = next.length === HUB_TABS.length ? null : next;
        chip.classList.toggle("app-site-tab-on", enabled.has(t.key));
        void saveSiteHubTabs(site, hubTabsBySite[site] ?? null);
      });
      tabsRow.appendChild(chip);
    }
    card.appendChild(tabsRow);

    // cascade customisation: the deepest level that may accept a cascaded
    // priority with its own wording (Accept & customise); below it,
    // cascades are adopted as-is — saved on change, like the hub tabs
    const cascRow = el("div", "app-site-tabs app-site-cascade");
    cascRow.appendChild(el("span", "app-site-tabs-label", "Cascade customisation"));
    const cascSel = el("select", "app-input app-site-cascade-sel") as HTMLSelectElement;
    const cascCur = parseSiteCascadeSettings(cascadeBySite[site] ?? "").customiseLevel;
    for (const [v, l] of [
      ["site", "Site only"],
      ["department", "Down to department"],
      ["area", "Down to team (area)"],
    ] as const) {
      const o = el("option", "", l) as HTMLOptionElement;
      o.value = v;
      if (v === cascCur) o.selected = true;
      cascSel.appendChild(o);
    }
    cascSel.disabled = !canEdit;
    cascSel.title =
      "The deepest level that may accept a cascaded priority with its own wording (Accept & customise). Below it, cascades are adopted as-is.";
    cascSel.addEventListener("change", () => {
      const json = serializeSiteCascadeSettings({ customiseLevel: cascSel.value as CustomiseLevel });
      cascadeBySite[site] = json;
      void saveSitePrioritySettingsJson(site, json);
    });
    cascRow.appendChild(cascSel);
    card.appendChild(cascRow);

    const deptList = el("div", "app-dept-list");
    card.appendChild(deptList);
    const redraw = () => {
      touched.add(site);
      ctx.markDirty();
      draw();
    };
    node.departments.forEach((d, di) => {
      const dc = el("div", "app-dept-card");
      const dh = el("div", "app-dept-head");
      // org-key-gate: ok — the same fold key as above, within this editor
      const deptKey = `${site}|${d.department}`;
      const deptOpen = !collapsedDepts.has(deptKey);
      if (canEdit) {
        const handle = el("span", "app-drag-handle", "⠿");
        handle.title = "Drag to reorder";
        dh.appendChild(handle);
        draggableRow(dc, handle, `dept-${site}`, di, node.departments, redraw);
      }
      dh.appendChild(
        toggleBtn(deptOpen, d.department, () => {
          if (deptOpen) collapsedDepts.add(deptKey);
          else collapsedDepts.delete(deptKey);
          draw();
        })
      );
      dh.appendChild(el("span", "app-dept-name", d.department));
      if (!deptOpen) dh.appendChild(el("span", "app-org-summary", `${d.areas.length} area${d.areas.length === 1 ? "" : "s"}`));
      if (canEdit) dh.appendChild(editBtn("Rename department", () => renameDept(site, node, d, redraw)));
      dh.appendChild(
        ownerChip(owners.departments[d.department], canEdit, { site, department: d.department }, (p) => {
          if (p) owners.departments[d.department] = p;
          else delete owners.departments[d.department];
          touched.add(site);
        })
      );
      if (canEdit) {
        dh.appendChild(
          removeBtn(() => {
            node.departments = node.departments.filter((x) => x !== d);
            pendingRemovals.push([site, d.department], ...d.areas.map((a) => [site, d.department, a]));
            delete owners.departments[d.department];
            for (const k of Object.keys(owners.areas)) {
              if (k.startsWith(`${d.department}/`)) delete owners.areas[k];
            }
            teamsBySite[site] = teamsAfterDepartmentRemoved(teamsBySite[site] ?? [], d.department);
            redraw();
          })
        );
      }
      dc.appendChild(dh);
      if (!deptOpen) {
        deptList.appendChild(dc);
        return;
      }
      const areaBox = el("div", "app-area-list");
      dc.appendChild(areaBox);
      d.areas.forEach((a, ai) => {
        const ar = el("div", "app-area-row");
        if (canEdit) {
          const handle = el("span", "app-drag-handle", "⠿");
          handle.title = "Drag to reorder";
          ar.appendChild(handle);
          draggableRow(ar, handle, `area-${site}-${di}`, ai, d.areas, redraw);
        }
        ar.appendChild(el("span", "app-area-name", a));
        if (canEdit) ar.appendChild(editBtn("Rename area", () => renameArea(site, d, ai, redraw)));
        ar.appendChild(
          ownerChip(owners.areas[`${d.department}/${a}`], canEdit, { site, department: d.department }, (p) => {
            const key = `${d.department}/${a}`;
            if (p) owners.areas[key] = p;
            else delete owners.areas[key];
            touched.add(site);
          })
        );
        if (canEdit) {
          ar.appendChild(
            removeBtn(() => {
              d.areas = d.areas.filter((x) => x !== a);
              pendingRemovals.push([site, d.department, a]);
              delete owners.areas[`${d.department}/${a}`];
              // a team is never left without an area: they go with it
              teamsBySite[site] = teamsAfterAreaRemoved(teamsBySite[site] ?? [], d.department, a);
              redraw();
            })
          );
        }
        areaBox.appendChild(ar);
        areaBox.appendChild(teamList(site, d.department, a, canEdit, redraw));
      });
      if (d.areas.length === 0) areaBox.appendChild(el("div", "app-org-empty", "No areas"));
      if (canEdit) {
        const addA = adder("Add area", (v) => {
          d.areas.push(v);
          redraw();
        });
        addA.classList.add("app-area-adder");
        dc.appendChild(addA);
      }
      deptList.appendChild(dc);
    });
    if (canEdit) {
      deptList.appendChild(
        adder("Add department", (v) => {
          node.departments.push({ department: v, areas: [] });
          redraw();
        })
      );
    }
    return card;
  };

  const draw = () => {
    clear(treeBox);
    const groups: { company: string; sites: string[] }[] = companyList.map((c) => ({
      company: c,
      sites: [],
    }));
    const unassigned: string[] = [];
    for (const site of visibleSites) {
      const g = groups.find((x) => x.company === (siteCompany[site] ?? ""));
      if (g) g.sites.push(site);
      else unassigned.push(site);
    }
    if (unassigned.length > 0 || groups.length === 0) {
      groups.push({ company: "", sites: unassigned });
    }
    for (const g of groups) {
      if (!isSuper && g.sites.length === 0) continue; // a site admin sees only their own company
      const co = el("div", "app-co-card");
      const coHead = el("div", "app-co-head");
      coHead.appendChild(
        el(
          "span",
          "app-co-name",
          g.company === "" ? (companyList.length > 0 ? "No company" : "Sites") : g.company
        )
      );
      if (g.company !== "") {
        if (isSuper) coHead.appendChild(editBtn("Rename company", () => renameCompanyFlow(g.company)));
        coHead.appendChild(
          ownerChip(coOwners[g.company], isSuper, { site: "", department: "" }, (p) => {
            if (p) coOwners[g.company] = p;
            else delete coOwners[g.company];
            coOwnersTouched = true;
          })
        );
      }
      coHead.appendChild(el("span", "app-bar-gap"));
      if (isSuper && g.company !== "") {
        const addSite = el("button", "app-btn", "\uFF0B Add site") as HTMLButtonElement;
        addSite.addEventListener("click", () => addSiteFlow(g.company));
        coHead.appendChild(addSite);
      }
      co.appendChild(coHead);

      if (isSuper) {
        co.addEventListener("dragover", (e) => {
          if (draggingSite === null) return;
          if ((siteCompany[draggingSite] ?? "") === g.company) return;
          e.preventDefault();
          co.classList.add("app-org-dropco");
        });
        co.addEventListener("dragleave", (e) => {
          if (!co.contains(e.relatedTarget as Node)) co.classList.remove("app-org-dropco");
        });
        co.addEventListener("drop", (e) => {
          co.classList.remove("app-org-dropco");
          if (draggingSite === null) return;
          e.preventDefault();
          const site = draggingSite;
          draggingSite = null;
          if ((siteCompany[site] ?? "") === g.company) return;
          void (async () => {
            if (!(await guardLeave())) return;
            await saveSiteCompany(site, g.company);
            await renderOrg(body, me, ctx);
          })();
        });
      }

      for (const site of g.sites) co.appendChild(siteCard(site));
      if (g.sites.length === 0) co.appendChild(el("div", "app-org-empty", "No sites yet"));
      treeBox.appendChild(co);
    }
    if (isSuper) {
      const addCo = el("button", "app-org-add app-org-addco", "\uFF0B Add company") as HTMLButtonElement;
      addCo.addEventListener("click", addCompanyFlow);
      treeBox.appendChild(addCo);
    }
    // the org stamps on open actions (programme E13, 2026-11-25): what
    // the hub's organisation scope is filtered by. Rows from before the
    // stamp are found the old way until they are stamped here; the same
    // button repairs a stamp that has drifted.
    if (isSuper) {
      const row = el("div", "app-org-stamps");
      const line = el("span", "app-settings-note", "Checking the org stamps on open actions…");
      const go = el("button", "app-btn", "Re-stamp actions") as HTMLButtonElement;
      go.type = "button";
      go.title = "Work out afresh where every open action's assignees sit and where it was raised";
      const count = () =>
        void import("../store/actionOrgs")
          .then((m) => m.countUnstamped())
          .then((n) => {
            line.textContent = n === 0 ? "Every open action carries its org stamp." : `${n.toLocaleString()} open action${n === 1 ? " has" : "s have"} no org stamp yet.`;
          })
          .catch(() => {
            line.textContent = "The org stamps could not be checked.";
          });
      go.addEventListener("click", () => {
        go.disabled = true;
        void (async () => {
          try {
            const { restampAllOpen } = await import("../store/actionOrgs");
            const r = await restampAllOpen((done, total) => {
              line.textContent = `Stamping… ${done.toLocaleString()} of ${total.toLocaleString()}`;
            });
            line.textContent = `${r.total.toLocaleString()} open action${r.total === 1 ? "" : "s"} checked, ${r.changed.toLocaleString()} stamped${r.failed > 0 ? `, ${r.failed.toLocaleString()} could not be written — run it again` : ""}.`;
          } catch (e) {
            line.textContent = `The actions could not be stamped: ${e instanceof Error ? e.message : String(e)}`;
          }
          go.disabled = false;
        })();
      });
      row.append(line, go);
      treeBox.appendChild(row);
      count();
    }
    if (isSuper && archived.length > 0) {
      const box = el("details", "app-org-archived") as HTMLDetailsElement;
      box.appendChild(el("summary", undefined, `Archived sites (${archived.length})`));
      for (const site of archived) {
        const row = el("div", "app-org-archived-row");
        row.appendChild(el("span", "app-site-name", site));
        row.appendChild(el("span", "app-settings-note", siteCompany[site] ? ` · ${siteCompany[site]}` : ""));
        if (isSuper) {
          const restore = el("button", "app-btn", "Restore") as HTMLButtonElement;
          restore.type = "button";
          restore.addEventListener("click", () => {
            void (async () => {
              if (!(await guardLeave())) return;
              await setSiteArchived(site, false);
              await renderOrg(body, me, ctx);
              await pushOrg({ restored: [[site]] });
            })();
          });
          row.appendChild(restore);
        }
        box.appendChild(row);
      }
      treeBox.appendChild(box);
    }
  };
  draw();

  // ---- save (via the unsaved-changes bar) ----
  ctx.registerSave(async () => {
    for (const site of touched) {
      const node = tree.find((t) => t.site === site);
      if (!node) continue;
      await saveSiteDepartments(site, JSON.stringify(node.departments));
      await saveSiteOwners(site, ownersBySite[site]);
      await saveSiteTeams(site, teamsBySite[site] ?? []);
    }
    if (coOwnersTouched) await saveCompanyOwners(coOwners);
    if (pendingRenames.length > 0) {
      const roster = await listPeople(true);
      for (const person of roster) {
        const upd = { ...person };
        let changed = false;
        for (const rn of pendingRenames) {
          if (person.site !== rn.site) continue;
          if (rn.kind === "dept" && upd.department === rn.oldName) {
            upd.department = rn.newName;
            changed = true;
          }
          if (
            rn.kind === "area" &&
            upd.department === rn.department &&
            upd.area === rn.oldName
          ) {
            upd.area = rn.newName;
            changed = true;
          }
        }
        if (changed) await upsertPerson(upd, undefined, { skipActionRestamp: true });
      }
      // the open actions stamped with the old names follow (programme E13)
      await moveActionStamps(
        pendingRenames.map((rn) =>
          rn.kind === "dept" ? { from: `${rn.site}>${rn.oldName}`, to: `${rn.site}>${rn.newName}` } : { from: `${rn.site}>${rn.department}>${rn.oldName}`, to: `${rn.site}>${rn.department}>${rn.newName}` }
        )
      );
      for (const rn of pendingRenames) {
        if (rn.kind === "dept") {
          await renameBoardsDepartment(rn.site, rn.oldName, rn.newName);
        }
      }
      // the Organisation term set learns of these at the next sync (journal)
      await import("../docs/orgJournal")
        .then((m) =>
          m.journalOrgRenames(
            pendingRenames.map((rn) => (rn.kind === "dept" ? { from: [rn.site, rn.oldName], to: [rn.site, rn.newName] } : { from: [rn.site, rn.department, rn.oldName], to: [rn.site, rn.department, rn.newName] }))
          )
        )
        .catch(() => undefined);
      pendingRenames.length = 0;
    }
    const removed = pendingRemovals.splice(0, pendingRemovals.length);
    touched.clear();
    coOwnersTouched = false;
    ctx.markClean();
    // write-through: the Organisation term set follows this save at once
    await pushOrg({ removed });
  });
}

/**
 * Site cadence \u2014 per-site operating rhythm: time zone and accent,
 * shift roster patterns, protected times. Super admins pick the site;
 * site admins land on their own.
 */
async function renderSiteCadence(
  body: HTMLElement,
  me: RosterPerson,
  ctx: DirtyCtx
): Promise<void> {
  clear(body);
  const isSuper = me.role === "superadmin";
  const tree = parseOrgTree(await orgJson()) as OrgSiteNode[];
  const sites = tree.map((s) => s.site);
  const mySites = isSuper ? sites : sites.filter((s) => s === me.site);
  if (sites.length === 0) {
    body.appendChild(
      el("div", "app-settings-note", "No sites yet \u2014 add one under Organisation first.")
    );
    return;
  }
  let currentSite = mySites[0] ?? sites[0];

  const guardLeave = async (): Promise<boolean> => {
    if (!ctx.isDirty()) return true;
    const choice = await promptUnsaved();
    if (choice === "cancel") return false;
    if (choice === "save") await ctx.saveCurrent();
    return true;
  };

  // the site picker rides the section strip's right end (Ben, 2026-10-08)
  const bar = el("div", "app-settings-row app-settings-striptool");
  body.appendChild(bar);
  const pane = el("div", "app-cadence-pane");
  body.appendChild(pane);

  if (isSuper && sites.length > 1) {
    const sel = select(sites, currentSite);
    sel.value = currentSite;
    sel.addEventListener("change", () => {
      void (async () => {
        if (sel.value === "" || sel.value === currentSite) {
          sel.value = currentSite;
          return;
        }
        if (!(await guardLeave())) {
          sel.value = currentSite;
          return;
        }
        currentSite = sel.value;
        await renderPane();
      })();
    });
    bar.append(el("span", "app-user-field-label", "Site"), sel);
  } else {
    bar.appendChild(el("span", "app-profile-name", currentSite));
  }

  const renderPane = async () => {
    clear(pane);
    ctx.markClean();
    const canEdit = mySites.includes(currentSite);
    const s = await siteSettings(currentSite);

    interface ProtectedRow {
      label: string;
      color?: string;
      days: string; // "Mon,Tue" CSV; "" = every day
      start: string;
      end: string;
    }
    let times: ProtectedRow[] = [];
    try {
      const arr = JSON.parse(await protectedTimesJson(currentSite));
      if (Array.isArray(arr)) {
        times = arr.map((o: Record<string, unknown>) => ({
          label: typeof o.label === "string" ? o.label : "",
          color: typeof o.color === "string" ? o.color : undefined,
          days: typeof o.days === "string" ? o.days : "",
          start: typeof o.start === "string" ? o.start : "",
          end: typeof o.end === "string" ? o.end : "",
        }));
      }
    } catch {
      /* fresh */
    }
    interface RosterPatternRow {
      name: string;
      pattern: string;
      baseDate: string;
      crews: string; // display CSV, stored as array
      dayStart: string; // day shift start "HH:MM"; nights assumed +12h
    }
    let patterns: RosterPatternRow[] = [];
    try {
      const arr = JSON.parse(s.rosterPatternsJson || "[]");
      if (Array.isArray(arr)) {
        patterns = arr.map((o: Record<string, unknown>) => ({
          name: typeof o.name === "string" ? o.name : "",
          pattern: typeof o.pattern === "string" ? o.pattern : "",
          baseDate: typeof o.baseDate === "string" ? o.baseDate : "",
          crews: Array.isArray(o.crews) ? o.crews.map(String).join(", ") : "",
          dayStart:
            typeof o.dayStart === "string"
              ? o.dayStart
              : Array.isArray(o.handovers) && typeof o.handovers[0] === "string"
                ? o.handovers[0]
                : "",
        }));
      }
    } catch {
      /* fresh */
    }

    // --- site settings ---
    pane.appendChild(sectionTitle("Site settings"));
    const tz = el("input", "app-input") as HTMLInputElement;
    tz.placeholder = "e.g. Australia/Brisbane";
    tz.value = s.timezone;
    tz.setAttribute("list", "app-tz-list");
    tz.disabled = !canEdit;
    ensureTzDatalist();
    tz.addEventListener("input", () => ctx.markDirty());
    const accentGroup = accentToggle(s.accent, () => ctx.markDirty());
    pane.append(
      field("Time zone", tz, "IANA zone \u2014 sets how occurrence times display"),
      field("Accent colour", accentGroup.el, "Overrides the app accent for this site")
    );

    // --- roster patterns (editable cards) ---
    pane.appendChild(sectionTitle("Shift roster patterns"));
    const patBox = el("div", "app-dept-list");
    pane.appendChild(patBox);
    const patInput = (
      value: string,
      placeholder: string,
      apply: (v: string) => void
    ): HTMLInputElement => {
      const input = el("input", "app-input") as HTMLInputElement;
      input.value = value;
      input.placeholder = placeholder;
      input.disabled = !canEdit;
      input.addEventListener("input", () => {
        apply(input.value);
        ctx.markDirty();
      });
      return input;
    };
    const drawPatterns = () => {
      clear(patBox);
      for (const pat of patterns) {
        const card = el("div", "app-dept-card");
        const headRow = el("div", "app-dept-head");
        headRow.appendChild(
          patInput(pat.name, "Name (e.g. 4-crew rotating)", (v) => (pat.name = v))
        );
        const preview = el("button", "app-btn", "Preview") as HTMLButtonElement;
        preview.title = "Check the next 28 days of this roster";
        preview.addEventListener("click", () => openRosterPreview(pat));
        headRow.appendChild(preview);
        if (canEdit) {
          headRow.appendChild(
            removeBtn(() => {
              patterns = patterns.filter((x) => x !== pat);
              drawPatterns();
              ctx.markDirty();
            })
          );
        }
        card.appendChild(headRow);
        const grid = el("div", "app-pattern-grid");
        const baseDate = el("input", "app-input") as HTMLInputElement;
        baseDate.type = "date";
        baseDate.value = pat.baseDate;
        baseDate.disabled = !canEdit;
        baseDate.addEventListener("input", () => {
          pat.baseDate = baseDate.value;
          ctx.markDirty();
        });
        const dayStart = el("input", "app-input") as HTMLInputElement;
        dayStart.type = "time";
        dayStart.value = pat.dayStart;
        dayStart.disabled = !canEdit;
        dayStart.addEventListener("input", () => {
          pat.dayStart = dayStart.value;
          ctx.markDirty();
        });
        grid.append(
          field(
            "Pattern",
            patInput(pat.pattern, "e.g. 2D-2N-4O", (v) => (pat.pattern = v.toUpperCase()))
          ),
          field("Base date", baseDate, "Day 1 of the pattern for crew 1"),
          field("Crews", patInput(pat.crews, "e.g. A, B, C, D", (v) => (pat.crews = v)), "In rotation order"),
          field(
            "Day shift start",
            dayStart,
            "Night shift (if the pattern has one) starts 12 hours later"
          )
        );
        card.appendChild(grid);
        patBox.appendChild(card);
      }
      if (patterns.length === 0) {
        patBox.appendChild(el("div", "app-org-empty", "No patterns yet"));
      }
      if (canEdit) {
        const add = el("button", "app-org-add", "\uFF0B Add roster pattern") as HTMLButtonElement;
        add.addEventListener("click", () => {
          patterns.push({ name: "", pattern: "", baseDate: "", crews: "", dayStart: "" });
          drawPatterns();
          ctx.markDirty();
        });
        patBox.appendChild(add);
      }
    };
    drawPatterns();

    // --- protected times (editable; days are a multi-select) ---
    pane.appendChild(sectionTitle("Protected times"));
    const ptBox = el("div", "app-dept-list");
    pane.appendChild(ptBox);
    const drawTimes = () => {
      clear(ptBox);
      for (const pt of times) {
        const card = el("div", "app-dept-card");
        const headRow = el("div", "app-dept-head");
        const label = el("input", "app-input") as HTMLInputElement;
        label.value = pt.label;
        label.placeholder = "Label (e.g. Morning handover)";
        label.disabled = !canEdit;
        label.addEventListener("input", () => {
          pt.label = label.value;
          ctx.markDirty();
        });
        headRow.appendChild(label);
        if (canEdit) {
          headRow.appendChild(
            removeBtn(() => {
              times.splice(times.indexOf(pt), 1);
              drawTimes();
              ctx.markDirty();
            })
          );
        }
        card.appendChild(headRow);
        const timesRow = el("div", "app-timespan");
        const start = el("input", "app-input") as HTMLInputElement;
        start.type = "time";
        start.value = pt.start;
        start.disabled = !canEdit;
        start.addEventListener("input", () => {
          pt.start = start.value;
          ctx.markDirty();
        });
        const end = el("input", "app-input") as HTMLInputElement;
        end.type = "time";
        end.value = pt.end;
        end.disabled = !canEdit;
        end.addEventListener("input", () => {
          pt.end = end.value;
          ctx.markDirty();
        });
        timesRow.append(start, el("span", "app-field-hint", "to"), end);
        card.append(
          field(
            "Days",
            dayChips(pt.days, canEdit, (csv) => {
              pt.days = csv;
              ctx.markDirty();
            }),
            "None selected = every day"
          ),
          field("Between", timesRow)
        );
        ptBox.appendChild(card);
      }
      if (times.length === 0) {
        ptBox.appendChild(el("div", "app-org-empty", "No protected times yet"));
      }
      if (canEdit) {
        const add = el("button", "app-org-add", "\uFF0B Add protected time") as HTMLButtonElement;
        add.addEventListener("click", () => {
          times.push({ label: "", days: "", start: "", end: "" });
          drawTimes();
          ctx.markDirty();
        });
        ptBox.appendChild(add);
      }
    };
    drawTimes();

    if (canEdit) {
      const csv = (v: string) =>
        v.split(",").map((x) => x.trim()).filter((x) => x !== "");
      ctx.registerSave(async () => {
        await saveSiteSettings(currentSite, {
          timezone: tz.value.trim(),
          accent: accentGroup.value(),
          rosterPatternsJson: JSON.stringify(
            patterns
              .filter((p) => p.name.trim() !== "" || p.pattern.trim() !== "")
              .map((p) => ({
                name: p.name.trim(),
                pattern: p.pattern.trim(),
                baseDate: p.baseDate,
                crews: csv(p.crews),
                dayStart: p.dayStart,
              }))
          ),
        });
        await saveProtectedTimes(
          currentSite,
          JSON.stringify(times.filter((t) => t.start !== "" && t.end !== ""))
        );
        ctx.markClean();
      });
    } else {
      pane.appendChild(
        el("div", "app-settings-note", "Read-only \u2014 this site is managed by its site admins.")
      );
    }
  };
  await renderPane();
}

function sectionTitle(text: string): HTMLElement {
  return settingsSection(text); // the ONE section head (ui-standard §6)
}

function removeBtn(onClick: () => void): HTMLButtonElement {
  const b = el("button", "app-org-x", "\u00d7") as HTMLButtonElement;
  b.addEventListener("click", onClick);
  return b;
}

/** Small pencil button for rename/edit affordances. */
function editBtn(title: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", "app-org-edit", "\u270e") as HTMLButtonElement;
  b.type = "button";
  b.title = title;
  b.addEventListener("click", onClick);
  return b;
}

/** Mon\u2013Sun toggle chips; emits a "Mon,Tue" CSV ("" = every day). */
function dayChips(
  csv: string,
  enabled: boolean,
  onChange: (csv: string) => void
): HTMLElement {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const selected = new Set(
    csv.split(",").map((v) => v.trim()).filter((v) => DAYS.includes(v))
  );
  const wrap = el("div", "app-day-chips");
  for (const d of DAYS) {
    const chip = el("button", "app-day-chip", d) as HTMLButtonElement;
    chip.type = "button";
    chip.disabled = !enabled;
    if (selected.has(d)) chip.classList.add("app-day-chip-on");
    chip.addEventListener("click", () => {
      if (selected.has(d)) selected.delete(d);
      else selected.add(d);
      chip.classList.toggle("app-day-chip-on", selected.has(d));
      onChange(DAYS.filter((x) => selected.has(x)).join(","));
    });
    wrap.appendChild(chip);
  }
  return wrap;
}

// drag-to-reorder moved to shared/ui/dragList.ts (the Documents column
// chooser reorders the same way) — imported at the top of this file.

function adder(placeholder: string, onAdd: (v: string) => void): HTMLElement {
  const r = el("div", "app-org-row");
  const input = el("input", "app-input") as HTMLInputElement;
  input.placeholder = placeholder;
  const b = el("button", "app-btn", "\uFF0B") as HTMLButtonElement;
  b.addEventListener("click", () => {
    const v = input.value.trim();
    if (v !== "") onAdd(v);
  });
  r.append(input, b);
  return r;
}

function ensureTzDatalist(): void {
  if (document.getElementById("app-tz-list")) return;
  const dl = document.createElement("datalist");
  dl.id = "app-tz-list";
  const zones =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  for (const z of zones) {
    const o = document.createElement("option");
    o.value = z;
    dl.appendChild(o);
  }
  document.body.appendChild(dl);
}

// ---- Branding (super admins) ----

async function renderBranding(body: HTMLElement, ctx: DirtyCtx): Promise<void> {
  clear(body);
  const b = await branding();
  const paletteJson = await appPalettesJson();
  const name = el("input", "app-input") as HTMLInputElement;
  name.placeholder = "LeanBoard";
  name.value = b.appName;
  name.addEventListener("input", () => ctx.markDirty());
  const accentGroup = accentToggle(b.accent, () => ctx.markDirty());

  // --- palettes (named colours cards select from; app-level: state colours
  // are semantics, title strips are brand association — both one truth) ---
  const HEX6 = /^#[0-9a-fA-F]{6}$/;
  /** One editable palette list. Sparse: json() is "" until customised.
   *  `protect`: the state list — the colours the app itself paints with
   *  are always in it and cannot be removed (report 6, 2026-12-08). */
  const paletteBlock = (
    initialJson: string,
    defaults: () => ReturnType<typeof parsePalette>,
    protect = false
  ) => {
    const read = (json: string) => (protect ? withProtected(parsePalette(json, defaults)) : parsePalette(json, defaults));
    const kept = (key: string): boolean => protect && isProtectedPaletteKey(key);
    let rows = read(initialJson);
    let touched = initialJson.trim() !== "";
    const box = el("div", "app-dept-list");
    const draw = () => {
      clear(box);
      for (const entry of rows) {
        const row = el("div", "app-palette-row");
        const swatch = el("input", "app-palette-swatch") as HTMLInputElement;
        swatch.type = "color";
        swatch.value = HEX6.test(entry.color) ? entry.color : "#808080";
        swatch.title = entry.color;
        swatch.addEventListener("input", () => {
          entry.color = swatch.value;
          swatch.title = entry.color;
          touched = true;
          ctx.markDirty();
        });
        const label = el("input", "app-input") as HTMLInputElement;
        label.value = entry.label;
        label.placeholder = "Name";
        label.addEventListener("input", () => {
          entry.label = label.value;
          touched = true;
          ctx.markDirty();
        });
        const keyHint = el("span", "app-field-hint", entry.key);
        row.append(swatch, label, keyHint);
        if (kept(entry.key)) {
          // no remove control: the reason is one hover away
          keyHint.title = "The app paints with this colour. It can be renamed and recoloured, not removed.";
          keyHint.classList.add("app-palette-kept");
        } else {
          const x = el("button", "app-btn app-palette-x", "×") as HTMLButtonElement;
          x.title = "Remove. Cards that use this colour paint grey and say \"Colour removed\".";
          x.addEventListener("click", () => {
            rows = rows.filter((e) => e !== entry);
            touched = true;
            draw();
            ctx.markDirty();
          });
          row.appendChild(x);
        }
        box.appendChild(row);
      }
      const actions = el("div", "app-palette-actions");
      const add = el("button", "app-org-add", "＋ Add colour") as HTMLButtonElement;
      add.addEventListener("click", () => {
        const taken = new Set(rows.map((e) => e.key));
        const n = rows.length + 1;
        rows.push({
          key: mintPaletteKey(`colour ${n}`, taken),
          label: `Colour ${n}`,
          color: "#808080",
        });
        touched = true;
        draw();
        ctx.markDirty();
        const inputs = box.querySelectorAll<HTMLInputElement>(".app-input");
        inputs[inputs.length - 1]?.select();
      });
      const reset = el("button", "app-btn", "Reset to defaults") as HTMLButtonElement;
      reset.title = "Back to the toolkit set; nothing custom is kept";
      reset.addEventListener("click", () => {
        rows = read("");
        touched = false;
        draw();
        ctx.markDirty();
      });
      actions.append(add, reset);
      box.appendChild(actions);
    };
    draw();
    return {
      box,
      json: () =>
        touched
          ? // an emptied name removes a colour, except one the app paints
            // with: that is saved under the toolkit's name
            serializePalette(
              rows
                .map((e) => (kept(e.key) ? { ...e, label: protectedLabel(e.key, e.label) } : e))
                .filter((e) => e.label.trim() !== "" && e.color !== "")
            )
          : "",
    };
  };
  const statePal = paletteBlock(paletteJson.states, defaultPalette, true);
  const titlePal = paletteBlock(paletteJson.titles, defaultTitlePalette);

  let logo = b.logo;
  const preview = el("img", "app-logo app-logo-preview") as HTMLImageElement;
  if (logo !== "") preview.src = logo;
  const file = el("input", "app-file") as HTMLInputElement;
  file.type = "file";
  file.accept = "image/png,image/svg+xml,image/jpeg";
  const logoNote = el("span", "app-field-hint", "");
  file.addEventListener("change", () => {
    const f = file.files?.[0];
    if (!f) return;
    if (f.size > 150_000) {
      logoNote.textContent = "Too big — keep the logo under 150 KB.";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      logo = String(reader.result ?? "");
      preview.src = logo;
      logoNote.textContent = f.name;
      ctx.markDirty();
    };
    reader.readAsDataURL(f);
  });
  const clearLogo = el("button", "app-btn", "Remove") as HTMLButtonElement;
  clearLogo.addEventListener("click", () => {
    logo = "";
    preview.removeAttribute("src");
    logoNote.textContent = "logo removed";
    ctx.markDirty();
  });
  const logoWrap = el("div", "app-logo-row");
  logoWrap.append(preview, file, clearLogo);

  ctx.registerSave(async () => {
    await saveBranding({
      appName: name.value.trim(),
      logo,
      accent: accentGroup.value(),
    });
    await saveAppPalettes(statePal.json(), titlePal.json());
    void import("../flagColour").then((m) => m.applyFlagColour()).catch(() => undefined);
    ctx.markClean();
  });

  body.append(
    sectionTitle("Version"),
    await versionSection(),
    sectionTitle("Branding"),
    el(
      "div",
      "app-settings-note",
      "Applies to everyone; site accents override the app accent. Changes take effect after a reload."
    ),
    field("App name", name),
    field("Accent colour", accentGroup.el, "Overrides the default blue"),
    field("Logo", logoWrap, "PNG or SVG, ≤150 KB"),
    logoNote,
    sectionTitle("State palette"),
    el(
      "div",
      "app-settings-note",
      "Named colours for card states (status tiles, SQDPC codes, winning conditions). " +
        "Cards store the NAME, so recolouring here restyles every board. " +
        "A card that uses a removed colour paints grey and says \"Colour removed\"."
    ),
    statePal.box,
    sectionTitle("Title strip palette"),
    el(
      "div",
      "app-settings-note",
      "Association colours for card title strips — one colour across related cards groups " +
        "them on a board. Kept separate from the state palette so recolouring a status " +
        "never repaints title bars."
    ),
    titlePal.box
  );
  // ritual categories: brand colours too (moved from Rituals, 2026-10-07);
  // Branding is a super-admin tab, so the list is editable here
  await renderCategoriesSection(body, true);
}

/**
 * The release gate's controls (release-gate-2026-10-31.md): which build
 * this device runs, which is recorded as current, and the oldest still
 * allowed. The first boot of a clean newer build records itself; these
 * buttons are the override (a rollback, a forced floor). They write at
 * once — not through the tab's Save.
 */
async function versionSection(): Promise<HTMLElement> {
  const box = el("div", "app-version-card");
  const mine = thisBuild();
  const me = parseBuild(mine);
  const note = el("div", "app-settings-note", "");
  const when = (iso: string) => (iso === "" ? "" : new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  const paint = async () => {
    clear(box);
    let policy;
    try {
      policy = await releasePolicy();
    } catch (err) {
      box.append(el("div", "app-settings-note", `Couldn't read the release policy: ${err instanceof Error ? err.message : String(err)}`));
      return;
    }
    const cur = parseBuild(policy.current);
    const lines = el("div", "app-version-lines");
    lines.append(
      el("div", "", `This device: ${buildLabel(mine)}`),
      el("div", "app-field-hint", `stamp ${mine}`),
      el(
        "div",
        "",
        policy.current === ""
          ? "Current build: not recorded yet — the first boot of a clean build records it."
          : `Current build: ${buildLabel(policy.current)}${policy.recordedAt !== "" ? ` · recorded ${when(policy.recordedAt)}${policy.recordedBy !== "" ? ` by ${policy.recordedBy}` : ""}` : ""}`
      ),
      el("div", "", policy.minimum === "" ? "Oldest build allowed: any — older builds see a banner and are asked to reopen." : `Oldest build allowed: ${buildLabel(policy.minimum)} — anything older is locked until reopened.`)
    );
    const actions = el("div", "app-palette-actions");
    const makeCurrent = el("button", "app-btn", "Make this build current") as HTMLButtonElement;
    makeCurrent.disabled = me === null || me.dirty || (cur !== null && compareBuilds(me, cur) === 0);
    makeCurrent.title = me === null ? "This build carries no comparable stamp" : me.dirty ? "A dirty tree never becomes the current build" : "Everyone on another build is asked to close and reopen";
    makeCurrent.addEventListener("click", () => {
      void (async () => {
        const older = cur !== null && me !== null && compareBuilds(me, cur) < 0;
        const ok = await promptConfirm({
          title: `Make ${buildLabel(mine)} the current build?`,
          note: older
            ? `This is OLDER than the recorded ${buildLabel(policy.current)} — a rollback. People on the newer build keep working; the next clean build newer than this one records itself again.`
            : "Everyone on an older build sees a banner, and is gated the next time they open the app, until they reopen it.",
          confirmLabel: "Make current",
        });
        if (!ok) return;
        await saveReleasePolicy({ ...policy, current: mine, recordedAt: new Date().toISOString(), recordedBy: currentViewer()?.name ?? "" });
        note.textContent = `${buildLabel(mine)} is now the current build.`;
        await paint();
      })();
    });
    const requireThis = el("button", "app-btn app-btn-danger", "Require this build") as HTMLButtonElement;
    requireThis.disabled = me === null || me.dirty || policy.minimum === mine;
    requireThis.title = "Lock every older build at once — use it when old clients would write rows the new build cannot read";
    requireThis.addEventListener("click", () => {
      void (async () => {
        const ok = await promptConfirm({
          title: `Lock every build older than ${buildLabel(mine)}?`,
          note: "People on an older build are locked out within five minutes, or as soon as they save what they are editing, until they close and reopen LeanBoard. Use this when a push changed what the app writes.",
          confirmLabel: "Lock older builds",
          danger: true,
        });
        if (!ok) return;
        const next = { ...policy, minimum: mine };
        // a floor above the record makes this build current too
        if (cur === null || (me !== null && compareBuilds(me, cur) > 0)) Object.assign(next, { current: mine, recordedAt: new Date().toISOString(), recordedBy: currentViewer()?.name ?? "" });
        await saveReleasePolicy(next);
        note.textContent = `Builds older than ${buildLabel(mine)} are locked.`;
        await paint();
      })();
    });
    const clearMin = el("button", "app-btn", "Clear the minimum") as HTMLButtonElement;
    clearMin.disabled = policy.minimum === "";
    clearMin.addEventListener("click", () => {
      void (async () => {
        await saveReleasePolicy({ ...policy, minimum: "" });
        note.textContent = "No minimum — older builds see the banner only.";
        await paint();
      })();
    });
    actions.append(makeCurrent, requireThis, clearMin);
    box.append(lines, actions, note);
  };
  await paint();
  return box;
}

// ---- Boards & meetings (admins): categories, create, edit, replicate ----

/** A colour-cycling default so new categories are born distinct. */
const CATEGORY_PALETTE = [
  "#2563eb", "#0b6b3a", "#b3261e", "#b45309", "#6d28d9", "#0e7490", "#be185d",
];

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Weekly \u00b7 Mon Wed \u00b7 06:00" from a ritual's occurrence blob. */
function cadenceSummary(blobRaw: string): string {
  try {
    const blob = JSON.parse(blobRaw) as Record<string, unknown>;
    const cfg = (blob.config ?? {}) as Record<string, unknown>;
    const cat = parseCategory(String(cfg.category ?? ""));
    const catLabel = cadenceLabel(cat, cfg.intervalWeeks);
    const cad = cadenceFromConfig(cfg, new Date());
    // times that vary by day / week read "07:00 (varies)" — the rows carry the detail
    const time = String(cfg.timeOfDay ?? "").trim() + (timeVaries(cad) ? " (varies)" : "");
    if (cat === "shiftly") {
      return ["Every shift", time !== "" ? `from ${time}` : ""].filter(Boolean).join(" \u00b7 ");
    }
    const days = parseDaysOfWeek(String(cfg.daysOfWeek ?? ""));
    const dayStr =
      days.length === 7 ? "every day" : days.map((i) => DAY_SHORT[i]).join(" ");
    return [catLabel, dayStr, time].filter((v) => v !== "").join(" \u00b7 ");
  } catch {
    return "";
  }
}

/** Ritual categories — each has a colour used to code rituals in the
 *  calendar and lists. On the Branding tab (Ben, 2026-10-07): colours
 *  are brand, so they sit with the palettes; the Rituals tab reads them. */
async function renderCategoriesSection(body: HTMLElement, isSuper: boolean): Promise<void> {
  let cats = await meetingCategories();
  body.appendChild(sectionTitle("Ritual categories"));
  const catBox = el("div", "app-org-tree");
  body.appendChild(catBox);
  const drawCats = () => {
    clear(catBox);
    const rowEl = el("div", "app-org-row");
    for (const c of cats) {
      const chip = el("span", "app-btn app-cat-chip");
      const swatch = el("input", "app-color app-cat-swatch") as HTMLInputElement;
      swatch.type = "color";
      swatch.value = /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : "#8a847a";
      swatch.disabled = !isSuper;
      swatch.title = "Category colour";
      swatch.addEventListener("input", () => {
        c.color = swatch.value;
        void saveMeetingCategories(cats);
      });
      chip.append(swatch, document.createTextNode(c.name));
      if (isSuper) {
        const x = removeBtn(() => {
          void confirmRemoval(`the category “${c.name}”`, "Rituals in it keep the name but lose its colour. This saves straight away.").then((ok) => {
            if (!ok) return;
            cats = cats.filter((v) => v !== c);
            void saveMeetingCategories(cats).then(drawCats);
          });
        });
        chip.appendChild(x);
      }
      rowEl.appendChild(chip);
    }
    catBox.appendChild(rowEl);
    if (isSuper) {
      catBox.appendChild(
        adder("Add category", (v) => {
          if (!cats.some((c) => c.name === v)) {
            cats.push({ name: v, color: CATEGORY_PALETTE[cats.length % CATEGORY_PALETTE.length] });
            void saveMeetingCategories(cats).then(drawCats);
          }
        })
      );
    } else if (cats.length === 0) {
      catBox.appendChild(el("div", "app-settings-note", "No categories defined yet."));
    }
  };
  drawCats();
}

async function renderBoardsAdmin(body: HTMLElement, me: RosterPerson): Promise<void> {
  clear(body);
  const isSuper = me.role === "superadmin";
  const isAdmin = isSuper || me.role === "siteadmin";

  // the categories live on the Branding tab now (2026-10-07); the rows
  // below still read them for their colour and the category select
  const cats = await meetingCategories();

  // ---- rituals, scoped by role ----
  // the scope line is the heading's note (Ben, 2026-10-08): ONE row —
  // search · filters · ＋ New ritual — sits between the title and the grid
  body.appendChild(
    settingsSection(
      "Rituals",
      isSuper
        ? "All rituals across every site."
        : isAdmin
          ? `Rituals at ${me.site || "your site"}, and those from other sites that are also shown there.`
          : "Rituals you own \u2014 you can adjust them; ask an admin to create a new one."
    )
  );

  const roster = await listPeople(true);
  const personBy = new Map(roster.map((p) => [p.whoId, p]));
  const colorByCategory = Object.fromEntries(
    cats.filter((c) => c.color !== "").map((c) => [c.name, c.color])
  );

  // rituals only: initiative boards (kind "project", `init-`/`tpl-` ids)
  // are managed on the Improvement tab, not here (Ben, 2026-09-09)
  const all = (await listBoards(true)).filter((b) => b.kind === "meeting" && !b.boardId.startsWith("init-") && !b.boardId.startsWith("tpl-")); // archived included; hidden below
  // ONE rule (ritualScope.ts, programme G8): super admins manage
  // everything; a site admin manages their site's rituals and SEES those
  // from other sites that are also shown at theirs; anyone manages what
  // they own
  const viewerNow = { role: isSuper ? "superadmin" : isAdmin ? "siteadmin" : "user", site: me.site, whoId: me.whoId };
  const withInfo = all.map((b) => {
    const info = parseMeetingInfo(b.occurrenceSettingsRaw);
    const owner = info?.owner ?? null;
    return {
      board: b,
      owner,
      cadence: cadenceSummary(b.occurrenceSettingsRaw),
      standing: ritualStanding(viewerNow, { site: b.site, ownerId: owner?.whoId ?? "", alsoSites: (info?.alsoOrgs ?? []).map((o) => o.site) }),
    };
  });
  // an owner who is not an admin keeps the list they had: what they own
  const scoped = withInfo.filter((x) => (isAdmin ? x.standing !== "none" : x.owner?.whoId === me.whoId));
  // ---- filters: title, category, site (super only) ----
  let query = "";
  let catFilter = "";
  let siteFilter = "";
  const filterBar = el("div", "app-settings-row app-users-filters");
  const search = el("input", "app-input") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search rituals";
  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    draw();
  });
  filterBar.appendChild(search);
  const catSel = labelledFilter(
    "Any category",
    cats.map((c) => ({ value: c.name, label: c.name }))
  );
  catSel.addEventListener("change", () => {
    catFilter = catSel.value;
    draw();
  });
  filterBar.appendChild(catSel);
  if (isSuper) {
    const sites = [...new Set(all.map((b) => b.site).filter((s) => s !== ""))].sort();
    const siteSel = labelledFilter("Any site", sites.map((s) => ({ value: s, label: s })));
    siteSel.addEventListener("change", () => {
      siteFilter = siteSel.value;
      draw();
    });
    filterBar.appendChild(siteSel);
  }
  let showArchived = false;
  if (isAdmin) {
    const archToggle = el("label", "app-check");
    const box = el("input") as HTMLInputElement;
    box.type = "checkbox";
    box.addEventListener("change", () => {
      showArchived = box.checked;
      draw();
    });
    archToggle.append(box, document.createTextNode("Show archived"));
    filterBar.appendChild(archToggle);
  }
  if (isAdmin) {
    // the one solid primary on the row, far right (Ben, 2026-10-08 — it
    // was a full-width outline block above the search)
    const newBtn = el("a", "app-btn app-btn-primary", "\uFF0B New ritual") as HTMLAnchorElement;
    newBtn.href = "#/wizard";
    newBtn.title = "Create a ritual with the wizard";
    filterBar.appendChild(newBtn);
  }
  body.appendChild(filterBar);

  const count = el("div", "app-settings-note", "");
  body.appendChild(count);
  const grid = el("div", "app-ritual-grid");
  body.appendChild(grid);

  const draw = () => {
    clear(grid);
    const shown = scoped.filter((x) => {
      if (!showArchived && x.board.isArchived) return false;
      if (catFilter !== "" && x.board.category !== catFilter) return false;
      if (siteFilter !== "" && x.board.site !== siteFilter) return false;
      if (query !== "" && !x.board.name.toLowerCase().includes(query)) return false;
      return true;
    });
    count.textContent = `${shown.length} of ${scoped.length} ${scoped.length === 1 ? "ritual" : "rituals"}`;
    if (shown.length === 0) {
      grid.appendChild(el("div", "app-settings-note", "No rituals match."));
      return;
    }
    for (const { board: b, owner, cadence, standing } of shown) {
      const card = el("div", "app-ritual-card");
      const catColor = colorByCategory[b.category] ?? "";
      if (catColor !== "") card.style.borderTopColor = catColor;

      const titleRow = el("div", "app-ritual-title");
      titleRow.appendChild(el("span", "", b.name));
      if (b.isArchived) {
        titleRow.appendChild(el("span", "app-status-badge app-status-revoked", "Archived"));
      }
      // admins keep management visibility of confidential rituals; the
      // meeting content itself stays owner/participant-only
      if (isConfidentialBoard(b.occurrenceSettingsRaw)) {
        titleRow.appendChild(el("span", "app-status-badge", "🔒 Confidential"));
      }
      if (b.category !== "") {
        const chip = el("span", "app-ritual-cat", b.category);
        if (catColor !== "") {
          chip.style.background = catColor;
          chip.style.color = "#fff";
        }
        titleRow.appendChild(chip);
      }
      card.appendChild(titleRow);
      const place = [b.site, b.department].filter(Boolean).join(" \u00b7 ");
      if (place !== "") card.appendChild(el("div", "app-ritual-meta", place));
      // another site's ritual, also shown at this admin's site: seen, not
      // changed — its Edit, Replicate and Archive are the primary site's
      if (standing === "view") card.appendChild(el("div", "app-ritual-meta app-ritual-shared", sharedRitualNote(b.site)));
      if (cadence !== "") card.appendChild(el("div", "app-ritual-meta", cadence));

      const ownerPerson = owner ? personBy.get(owner.whoId) : undefined;
      const ownerLine = el("div", "app-ritual-owner");
      ownerLine.append(
        el("span", "app-user-field-label", "Owner"),
        el(
          "span",
          "app-ritual-meta",
          owner
            ? `${ownerPerson?.who ?? owner.who}${ownerPerson?.email ? ` \u00b7 ${ownerPerson.email}` : ""}`
            : "not set"
        )
      );
      card.appendChild(ownerLine);

      const actions = el("div", "app-ritual-actions");
      const open = el("a", "app-btn", "Open") as HTMLAnchorElement;
      open.href = boardHash(b.boardId);
      actions.appendChild(open);
      // the same link, for pasting into a channel or a calendar invite
      const copy = el("button", "app-btn", "Copy link") as HTMLButtonElement;
      copy.title = "Copy a link that opens the latest meeting";
      copy.addEventListener("click", () => {
        const link = boardUrl(b.boardId);
        void copyText(link).then((ok) => {
          if (!ok) {
            // the host refused the clipboard — hand over the raw URL
            const box = el("input", "app-input app-ritual-link") as HTMLInputElement;
            box.value = link;
            box.readOnly = true;
            copy.replaceWith(box);
            box.select();
            box.addEventListener("blur", () => box.replaceWith(copy));
            return;
          }
          copy.textContent = "Copied";
          window.setTimeout(() => (copy.textContent = "Copy link"), 1600);
        });
      });
      actions.appendChild(copy);
      if (standing === "manage") {
        // Edit meeting covers the board too (wizard step 7)
        const edit = el("a", "app-btn", "Edit meeting") as HTMLAnchorElement;
        edit.href = `#/wizard/${b.boardId}`;
        actions.appendChild(edit);
      }
      if (isAdmin && standing === "manage") {
        const rep = el("button", "app-btn", "Replicate") as HTMLButtonElement;
        rep.addEventListener("click", () => {
          void (async () => {
            const name = (
              (await promptText({
                title: `Replicate "${b.name}"`,
                initial: `${b.name} (copy)`,
                confirmLabel: "Replicate",
              })) ?? ""
            ).trim();
            if (name === "") return;
            const newId = await replicateBoard(b.boardId, name);
            window.location.hash = `#/wizard/${newId}`;
          })();
        });
        actions.appendChild(rep);
        // archiving hides the ritual from every list (calendar, My day,
        // rituals) but keeps its data; restore brings it straight back
        const arch = el(
          "button",
          "app-btn",
          b.isArchived ? "Restore" : "Archive"
        ) as HTMLButtonElement;
        arch.addEventListener("click", () => {
          void setBoardArchived(b.id, !b.isArchived).then(() =>
            renderBoardsAdmin(body, me)
          );
        });
        actions.appendChild(arch);
      }
      card.appendChild(actions);
      grid.appendChild(card);
    }
  };
  draw();
}
