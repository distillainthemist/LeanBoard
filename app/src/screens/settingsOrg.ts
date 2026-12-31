// Settings → Organisation: the whole organisation as one list — company →
// site → department → area → team — each level carrying an optional
// owner. Structure edits (add / rename / reorder / drag a site between
// companies) and the per-site hub tabs and cascade floor.
//
// A module of its own since 2026-12-15, loaded when the tab is opened:
// the Settings chunk sat at its size ceiling, and this editor is where
// the team level and what follows it grow. Moved here unchanged from
// screens/settings.ts.

import { HUB_TABS, effectiveTabs } from "../../../shared/schema/hubTabs";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { rosterWords } from "../../../shared/schema/teamRosters";
import { orgRef } from "../../../shared/schema/orgAddress";
import { clear, el } from "../../../shared/ui/dom";
import { draggableRow } from "../../../shared/ui/dragList";
import { helpName } from "../help/help";
import { CustomiseLevel, parseSiteCascadeSettings, serializeSiteCascadeSettings } from "../priorities/model";
import { promptConfirm, promptText, promptUnsaved } from "../prompts";
import { savedPress } from "../savedPress";
import { APP_ROW, PersonRef, addSite, allSiteHubTabs, allSiteOwners, allSitePrioritySettings, allSiteTeams, archivedSites, companies, companyOwners, orgJson, rosterPatternLibrary, saveCompanies, saveCompanyOwners, saveSiteCompany, saveSiteDepartments, saveSiteHubTabs, saveSiteOrder, saveSiteOwners, saveSitePrioritySettingsJson, saveSiteTeams, setSiteArchived, siteCompanies } from "../store/config";
import { RosterPerson } from "../store/mappers";
import { listPeople } from "../store/people";
import type { OrgDepartment } from "../../../shared/schema/meeting";
import { nameProblem, sameName } from "./orgNames";
import { orgPlaces } from "./orgPlaces";
import { DirtyCtx, adder, editBtn, removeBtn } from "./settings";

// help callouts (docs/help/settings.md): the same pencil and × at every level
const pencil: typeof editBtn = (title, onClick) => helpName("set.org.rename", editBtn(title, onClick));
const cross: typeof removeBtn = (onClick) => helpName("set.org.remove", removeBtn(onClick));

interface OrgSiteNode {
  site: string;
  departments: OrgDepartment[];
}

/** What is folded, for this sitting. */
let folds: { sites: Set<string>; depts: Set<string> } | null = null;

/**
 * Organisation \u2014 one hierarchical list, company \u2192 site \u2192 department \u2192
 * area, each level carrying an optional owner. Structure edits (add /
 * rename / reorder / drag site between companies) work as before; site
 * cadence (rosters, protected times) lives on its own tab now.
 */
export async function renderOrg(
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
  // …and stays as the person folded it: a save, a rename or an archiving
  // draws the page again (2026-12-29)
  const firstTime = folds === null;
  const { sites: collapsedSites, depts: collapsedDepts } = (folds ??= { sites: new Set<string>(isSuper ? sites : []), depts: new Set<string>() });
  // org-key-gate: ok — which rows of THIS editor are folded; never stored, never read as an address
  if (!isSuper && firstTime) for (const t of tree) for (const d of t.departments) collapsedDepts.add(`${t.site}|${d.department}`);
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
  /** Write-through's outcome, shown at the top of the page after a
   *  save: the term set followed, or the push is owed. LAID OVER the
   *  page: a line that pushed it down and went by itself moved the
   *  buttons under a press. */
  const sayTermPush = (summary: string) => {
    if (summary === "") return;
    const said = body.querySelector(".app-org-said > div") ?? (() => {
      const over = el("div", "app-org-said");
      const lines = el("div");
      over.appendChild(lines);
      body.prepend(over);
      return lines;
    })();
    const line = el("div", "app-settings-note app-org-termpush", summary);
    said.appendChild(line);
    setTimeout(() => line.remove(), 12000);
  };
  /** What a rename, a move or an archiving came to, in the same place. */
  const say = sayTermPush;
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
    const chip = helpName("set.org.owner", el(
      "button",
      "app-owner" + (current ? "" : " app-owner-none"),
      current ? `Owner \u00b7 ${current.who}` : "\uFF0B Owner"
    ) as HTMLButtonElement);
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

  const failed = (what: string) => (e: unknown) => {
    void renderOrg(body, me, ctx).then(() => say(`${what}: ${e instanceof Error ? e.message : String(e)}`));
  };

  /** May this name be given? Said to the person when it may not. `from`:
   *  what it is called now, for a rename. */
  const mayBe = async (kind: "company" | "site" | "department" | "area", name: string, live: readonly string[], at: ReturnType<typeof orgRef>, from?: string): Promise<boolean> => {
    const isArchived = (kind === "site" && archived.some((x) => sameName(x, name))) || places.archivedAt(at);
    const problem = nameProblem({ kind, name, live, archived: isArchived, from });
    if (problem === "") return true;
    await promptConfirm({ title: "That name cannot be used", note: problem, confirmLabel: "Close", hideCancel: true });
    return false;
  };

  const renameSite = (site: string) => {
    void (async () => {
      const name = (
        (await promptText({ title: "Rename site", initial: site, confirmLabel: "Rename" })) ??
        ""
      ).trim();
      if (name === "" || name === site || name === APP_ROW) return;
      if (!(await mayBe("site", name, sites, orgRef("", name), site))) return;
      if (!(await guardLeave())) return;
      // the place first, then everything that names it (orgPlaces.ts)
      const words = await places.renameNow(orgRef("", site), name);
      if (me.site === site) me.site = name;
      await renderOrg(body, me, ctx);
      say(words);
      await pushOrg();
    })().catch(failed("The site could not be renamed"));
  };

  const renameCompanyFlow = (company: string) => {
    void (async () => {
      const name = (
        (await promptText({ title: "Rename company", initial: company, confirmLabel: "Rename" })) ??
        ""
      ).trim();
      if (name === "" || name === company) return;
      if (!(await mayBe("company", name, companyList, orgRef(name), company))) return;
      if (!(await guardLeave())) return;
      const words = await places.renameNow(orgRef(company), name);
      await renderOrg(body, me, ctx);
      say(words);
    })().catch(failed("The company could not be renamed"));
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
      if (name === "" || name === APP_ROW) return;
      if (!(await mayBe("site", name, sites, orgRef("", name)))) return;
      if (!(await guardLeave())) return;
      await addSite(name, company);
      await places.save(async () => undefined); // its place
      await renderOrg(body, me, ctx);
      await pushOrg({ restored: [[name]] });
    })().catch(failed("The site could not be added"));
  };

  const addCompanyFlow = () => {
    void (async () => {
      const name = (
        (await promptText({ title: "Add company", placeholder: "Company name", confirmLabel: "Add" })) ??
        ""
      ).trim();
      if (name === "") return;
      if (!(await mayBe("company", name, companyList, orgRef(name)))) return;
      if (!(await guardLeave())) return;
      await saveCompanies([...companyList, name]);
      await places.save(async () => undefined);
      await renderOrg(body, me, ctx);
    })().catch(failed("The company could not be added"));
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
      if (!(await mayBe("department", name, node.departments.filter((x) => x !== d).map((x) => x.department), orgRef("", site, name), d.department))) return;
      if (!places.isNew(orgRef("", site, d.department))) places.stage(orgRef("", site, d.department), name);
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
      teamsEd.departmentRenamed(site, d.department, name);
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
      if (name === "" || name === a) return;
      if (!(await mayBe("area", name, d.areas.filter((x) => x !== a), orgRef("", site, d.department, name), a))) return;
      if (!places.isNew(orgRef("", site, d.department, a))) places.stage(orgRef("", site, d.department, a), name);
      const owners = ownersBySite[site];
      const oldKey = `${d.department}/${a}`;
      if (owners.areas[oldKey]) {
        owners.areas[`${d.department}/${name}`] = owners.areas[oldKey];
        delete owners.areas[oldKey];
      }
      teamsEd.areaRenamed(site, d.department, a, name);
      d.areas[ai] = name;
      if (d.areaIds?.[a] !== undefined) {
        const { [a]: id, ...rest } = d.areaIds;
        d.areaIds = { ...rest, [name]: id };
      }
      redraw();
    })();
  };

  // ---- what is done to a place that exists (2026-12-29) ---------------------
  const places = await orgPlaces({
    host: body,
    isSuper,
    sites: editableSites,
    loaded: {
      companies: companyList,
      sites: tree.map((t) => ({ site: t.site, company: siteCompany[t.site] ?? "", archived: archived.includes(t.site), departments: t.departments.map((d) => ({ department: d.department, areas: [...d.areas] })), teams: (teamsBySite[t.site] ?? []).map((x) => ({ ...x })) })),
    },
    guardLeave,
    reload: () => renderOrg(body, me, ctx),
    say,
    push: pushOrg,
  });
  if (places.setupBox) body.insertBefore(places.setupBox, treeBox);
  body.appendChild(places.footBox);
  /** A pencil or × on a place that exists is off until the setup has run. */
  const held = (b: HTMLButtonElement, isNew = false): HTMLButtonElement => {
    if (!places.ready && !isNew) {
      b.disabled = true;
      b.title = places.why;
    }
    return b;
  };

  // ---- an area's TEAMS (2026-12-15, the fifth level) ------------------------
  // screens/orgTeams.ts, loaded on demand: the Settings chunk sits at
  // its size ceiling, so the team level lives outside it.
  const patternLib = await rosterPatternLibrary();
  const teamsEd = (await import("./orgTeams")).teamsEditor({
    teams: teamsBySite,
    touched,
    ownerChip,
    rosterWords: (site, t) => rosterWords(t, patternLib[site] ?? []),
    teamRenamed: (site, department, area, oldName, newName) => {
      const at = orgRef("", site, department, area, oldName);
      if (!places.isNew(at)) places.stage(at, newName);
    },
    isNew: (site, department, area, team) => places.isNew(orgRef("", site, department, area, team)),
    archivedAt: (site, department, area, team) => places.archivedAt(orgRef("", site, department, area, team)),
    why: places.why,
    removePlace: (site, department, area, team) => void places.remove(orgRef("", site, department, area, team)),
    editBtn: pencil,
    removeBtn: cross,
    adder,
  });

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
      const handle = helpName("set.org.handle", el("span", "app-drag-handle", "⠿"));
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
        })().catch(failed("The order could not be saved"));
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
    if (isSuper) head.appendChild(held(pencil("Rename site", () => renameSite(site))));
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
        })().catch(failed(`${site} could not be archived`));
      });
      head.appendChild(arch);
    }
    card.appendChild(head);
    if (!siteOpen) return card;

    // which main hub tabs this site's people see (Ben, 2026-08-19)
    const tabsRow = helpName("set.org.tabs", el("div", "app-site-tabs"));
    tabsRow.appendChild(el("span", "app-site-tabs-label", "Hub tabs"));
    const heldTabs = { tabs: hubTabsBySite[site] ?? null };
    const pressTab = savedPress({ key: `hub-tabs|${site}`, held: heldTabs, write: (v) => saveSiteHubTabs(site, v.tabs), paint: () => paintTabs() });
    const chips = HUB_TABS.map((t) => {
      const chip = el("button", "app-site-tab", t.label) as HTMLButtonElement;
      chip.type = "button";
      chip.disabled = !canEdit;
      chip.addEventListener("click", () => {
        const on = !effectiveTabs(heldTabs.tabs).includes(t.key);
        void pressTab(`the Home tabs of ${site}`, (v) => {
          const next = new Set(effectiveTabs(v.tabs));
          if (on) next.add(t.key);
          else if (next.size > 1) next.delete(t.key); // never lock a site out
          v.tabs = next.size === HUB_TABS.length ? null : [...next];
        });
      });
      tabsRow.appendChild(chip);
      return { t, chip };
    });
    const paintTabs = () => {
      hubTabsBySite[site] = heldTabs.tabs;
      const enabled = new Set<string>(effectiveTabs(heldTabs.tabs));
      for (const { t, chip } of chips) {
        chip.classList.toggle("app-site-tab-on", enabled.has(t.key));
        chip.title = canEdit ? (enabled.has(t.key) ? `Hide ${t.label} for ${site}` : `Show ${t.label} for ${site}`) : "";
      }
    };
    paintTabs();
    card.appendChild(tabsRow);

    // cascade customisation: the deepest level that may accept a cascaded
    // priority with its own wording (Accept & customise); below it,
    // cascades are adopted as-is — saved on change, like the hub tabs
    const cascRow = helpName("set.org.cascade", el("div", "app-site-tabs app-site-cascade"));
    cascRow.appendChild(el("span", "app-site-tabs-label", "Cascade customisation"));
    const cascSel = el("select", "app-input app-site-cascade-sel") as HTMLSelectElement;
    const heldCasc = { level: parseSiteCascadeSettings(cascadeBySite[site] ?? "").customiseLevel };
    for (const [v, l] of [
      ["site", "Site only"],
      ["department", "Down to department"],
      ["area", "Down to area"],
    ] as const) {
      const o = el("option", "", l) as HTMLOptionElement;
      o.value = v;
      cascSel.appendChild(o);
    }
    cascSel.disabled = !canEdit;
    cascSel.title =
      "The deepest level that may accept a cascaded priority with its own wording (Accept & customise). Below it, cascades are adopted as-is.";
    const paintCasc = () => {
      cascSel.value = heldCasc.level;
      cascadeBySite[site] = serializeSiteCascadeSettings({ customiseLevel: heldCasc.level });
    };
    paintCasc();
    const pressCasc = savedPress({ key: `cascade|${site}`, held: heldCasc, write: (v) => saveSitePrioritySettingsJson(site, serializeSiteCascadeSettings({ customiseLevel: v.level })), paint: paintCasc });
    cascSel.addEventListener("change", () => {
      const to = cascSel.value as CustomiseLevel;
      void pressCasc(`the cascade customisation of ${site}`, (v) => (v.level = to));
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
        const handle = helpName("set.org.handle", el("span", "app-drag-handle", "⠿"));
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
      if (canEdit) dh.appendChild(held(pencil("Rename department", () => renameDept(site, node, d, redraw)), places.isNew(orgRef("", site, d.department))));
      dh.appendChild(
        ownerChip(owners.departments[d.department], canEdit, { site, department: d.department }, (p) => {
          if (p) owners.departments[d.department] = p;
          else delete owners.departments[d.department];
          touched.add(site);
        })
      );
      if (canEdit) {
        dh.appendChild(
          held(cross(() => {
            // one that exists: what is there is counted, then moved or
            // archived. One added on this page and not saved just goes.
            if (!places.isNew(orgRef("", site, d.department))) return void places.remove(orgRef("", site, d.department));
            node.departments = node.departments.filter((x) => x !== d);
            delete owners.departments[d.department];
            for (const k of Object.keys(owners.areas)) {
              if (k.startsWith(`${d.department}/`)) delete owners.areas[k];
            }
            teamsEd.departmentRemoved(site, d.department);
            redraw();
          }), places.isNew(orgRef("", site, d.department)))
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
          const handle = helpName("set.org.handle", el("span", "app-drag-handle", "⠿"));
          handle.title = "Drag to reorder";
          ar.appendChild(handle);
          draggableRow(ar, handle, `area-${site}-${di}`, ai, d.areas, redraw);
        }
        ar.appendChild(el("span", "app-area-name", a));
        if (canEdit) ar.appendChild(held(pencil("Rename area", () => renameArea(site, d, ai, redraw)), places.isNew(orgRef("", site, d.department, a))));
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
            held(cross(() => {
              if (!places.isNew(orgRef("", site, d.department, a))) return void places.remove(orgRef("", site, d.department, a));
              d.areas = d.areas.filter((x) => x !== a);
              delete owners.areas[`${d.department}/${a}`];
              teamsEd.areaRemoved(site, d.department, a);
              redraw();
            }), places.isNew(orgRef("", site, d.department, a)))
          );
        }
        areaBox.appendChild(ar);
        areaBox.appendChild(teamsEd.list(site, d.department, a, canEdit, redraw));
      });
      if (d.areas.length === 0) areaBox.appendChild(el("div", "app-org-empty", "No areas"));
      if (canEdit) {
        const addA = adder("Add area", (v) => {
          void mayBe("area", v, d.areas, orgRef("", site, d.department, v)).then((ok) => {
            if (!ok) return;
            d.areas.push(v);
            redraw();
          });
        });
        addA.classList.add("app-area-adder");
        dc.appendChild(addA);
      }
      deptList.appendChild(dc);
    });
    if (canEdit) {
      deptList.appendChild(
        adder("Add department", (v) => {
          void mayBe("department", v, node.departments.map((x) => x.department), orgRef("", site, v)).then((ok) => {
            if (!ok) return;
            node.departments.push({ department: v, areas: [] });
            redraw();
          });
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
        if (isSuper) coHead.appendChild(held(pencil("Rename company", () => renameCompanyFlow(g.company))));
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
            const words = places.ready ? await places.moveSite() : "";
            await renderOrg(body, me, ctx);
            say(words);
          })().catch(failed("The site could not be moved"));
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
      const row = helpName("set.org.stamps", el("div", "app-org-stamps"));
      const line = el("span", "app-settings-note", "Checking the organisation stamps on open actions…");
      const go = el("button", "app-btn", "Re-stamp actions") as HTMLButtonElement;
      go.type = "button";
      go.title = "Work out afresh where every open action's assignees sit and where it was raised";
      const count = () =>
        void import("../store/actionOrgs")
          .then((m) => m.countUnstamped())
          .then((n) => {
            line.textContent = n === 0 ? "Every open action is stamped with its organisation." : `${n.toLocaleString()} open action${n === 1 ? " needs its" : "s need their"} organisation stamp.`;
          })
          .catch(() => {
            line.textContent = "The organisation stamps could not be checked.";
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
      const box = helpName("set.org.archived", el("details", "app-org-archived") as HTMLDetailsElement);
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
            })().catch(failed(`${site} could not be restored`));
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
    const words = await places.save(async () => {
      for (const site of touched) {
        const node = tree.find((t) => t.site === site);
        if (!node) continue;
        await saveSiteDepartments(site, node.departments);
        await saveSiteOwners(site, ownersBySite[site]);
        await saveSiteTeams(site, teamsBySite[site] ?? []);
      }
      if (coOwnersTouched) await saveCompanyOwners(coOwners);
    });
    touched.clear();
    coOwnersTouched = false;
    ctx.markClean();
    // write-through: the Organisation term set follows this save at once
    await pushOrg();
    // drawn again: what was new on this page exists now
    await renderOrg(body, me, ctx);
    say(words);
  });
}
