// The ONE initiative header form (edit-details-proposal-2026-10.md,
// built 2026-10-08): six named groups as section cards on the settings
// ground — About · Organisation · Priorities & people · Details ·
// Metrics · Rules — rendered for both the create flow's second step and
// "Edit details…", so the two can no longer drift. The START YEAR is in
// About (issue review 2026-12-13, report 7): it used to be stamped at
// creation from whichever year the register's filter showed, and could
// never be changed — so an initiative planned for a later year needed
// the filter set first, and a wrong year stayed wrong.
//
// Pure helpers (field pairing, the fold's summary, the group an error
// belongs to) live in initiativeFormModel.ts (SDK-free, tested); the renderer takes its
// data in (no store imports beyond the sub-renderers it reuses), so the
// harness mounts it with stubs.

import { el, clear, onEscape } from "../../../shared/ui/dom";
// help callouts: this form is drawn by the create popup and by Edit
// details, so it names its own parts under "shared." (docs/help/shared.md)
import { helpName } from "../help/help";
import { listKeys } from "../../../shared/ui/typeAhead";
import type { OrgSite } from "../../../shared/schema/meeting";
import { settingsSection } from "../settingsSection";
import { renderAlsoOrgs, InitOrg } from "./alsoOrgs";
import type { ProcessTree } from "../processes/model";
import { ProcessPicker, mountProcessPicker } from "../../../shared/ui/processPicker";
import { fieldInput, FieldInputContext } from "./fieldInput";
import { fieldTooLong, isFieldEmpty } from "./fieldCodec";
import { renderMetricsList } from "./metricsList";
import { INITIATIVE_METRIC_CAP } from "../priorities/measures";
import { pickOwner } from "../priorities/dialogs";
import { myDirectoryRoad } from "../people/directoryAdd";
import { isDescendant, OrgRef, orgName, orgRef, pickerSections, sameOrg } from "../priorities/model";
import { validateNewInitiative } from "./initiativeModel";
import { ImprovementSettings, MetricRule, normalizeMetrics, RolePerson, roleFillersAt, TemplateField, TemplateMetric, TemplateRole } from "./templateModel";
import type { RosterPerson } from "../store/mappers";

export { alsoSummary, groupFor, isShortKind, pairFields } from "./initiativeFormModel";
export type { FormGroup } from "./initiativeFormModel";
import { FormGroup, groupFor, pairFields } from "./initiativeFormModel";
import { MenuHandle, openPopover } from "../menu";
import { askCandidates, WAITING_WORDS } from "./linkRequests";
import type { AskDraft } from "./linkAsk";

// ---- the form -------------------------------------------------------------------

export interface LinkDraft {
  priorityId: string;
  primary: boolean;
  label: string;
  /** A handoff from a priority arrives pre-linked and cannot be removed. */
  locked?: boolean;
}

export interface InitiativeDraft {
  title: string;
  description: string;
  org: InitOrg;
  alsoOrgs: InitOrg[];
  /** The process the initiative improves — optional (node id). */
  processNodeId?: string;
  priorities: LinkDraft[];
  /** Requests to link to a priority the person does not manage, waiting
   *  on its organisation (issue 12, 2026-12-21). Absent = none. */
  asks?: AskDraft[];
  roles: Record<string, RolePerson[]>;
  fieldValues: Record<string, string>;
  metrics: TemplateMetric[];
  confidential: boolean;
  endorsement: boolean;
  /** The year it starts in — listed from then until it is completed.
   *  Absent when the caller offers no years (the control is not drawn). */
  period?: string;
}

export interface PriorityLite {
  id: string;
  statement: string;
  status: string;
  org: OrgRef;
}

export interface InitiativeFormOpts {
  /** Where the groups render (the modal body). */
  host: HTMLElement;
  /** Where pickers open (the screen's wrap). */
  dialogHost: HTMLElement;
  mode: "create" | "edit";
  sites: OrgSite[];
  siteCo: Record<string, string>;
  roster: RosterPerson[];
  /** The process model (term-store-proposal §6): absent = no Process row. */
  processes?: { tree: ProcessTree; siteRoots: Record<string, string> };
  imp: ImprovementSettings;
  /** The roles the form offers (template roles, or the snapshot's). */
  roleDefs: TemplateRole[];
  /** Standard then template fields. */
  fields: TemplateField[];
  singleAction: boolean;
  metricRule: MetricRule;
  initial: InitiativeDraft;
  /** The years "Start year" offers; absent or empty = no such control. */
  periods?: string[];
  fiCtx: FieldInputContext;
  canPromote: boolean;
  /** The company's priorities, for the picker (loadCascade behind it). */
  loadPriorities: (company: string) => Promise<PriorityLite[]>;
  /** The link rule for the viewer (store/linkRule.ts): the picker offers
   *  only what it allows. Absent = the picker is not narrowed. */
  linkRule?: () => Promise<(p: PriorityLite) => boolean>;
  /** Edit only: linking an own metric migrates its card's series. */
  onMetricLinked?: (m: TemplateMetric) => Promise<void>;
  /** An existing initiative: how many readings a metric has, and a note
   *  that one was taken off the list (metricsList.ts, programme C8). */
  metricReadings?: (m: TemplateMetric) => Promise<number>;
  /** Those readings themselves, for the options editor (2026-12-29). */
  metricCells?: (m: TemplateMetric) => Promise<{ value: string; long?: string }[]>;
  onMetricRemoved?: (m: TemplateMetric) => void;
}

export interface InitiativeFormHandle {
  /** The draft as it stands (copies of the working state). */
  read(): InitiativeDraft;
  /** Group-prefixed messages; the first failing control is scrolled into
   *  view and focused. Empty = good to save. */
  validate(): string[];
  showError(message: string): void;
  /** The title field. */
  focus(): void;
  /** The chosen site, read live. */
  site(): string;
}

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export function renderInitiativeForm(o: InitiativeFormOpts): InitiativeFormHandle {
  const body = o.host;
  body.classList.add("app-if-body");
  const d: InitiativeDraft = {
    ...o.initial,
    org: { ...o.initial.org },
    alsoOrgs: o.initial.alsoOrgs.map((x) => ({ ...x })),
    priorities: o.initial.priorities.map((x) => ({ ...x })),
    roles: Object.fromEntries(Object.entries(o.initial.roles).map(([k, v]) => [k, v.map((p) => ({ ...p }))])),
    fieldValues: { ...o.initial.fieldValues },
    metrics: o.initial.metrics.map((m) => ({ ...m })),
  };

  const group = (title: FormGroup, note?: string): HTMLElement => {
    const card = el("div", "app-settings-sectioncard app-if-group");
    card.appendChild(settingsSection(title, note));
    body.appendChild(card);
    return card;
  };
  const field = (label: string, control: HTMLElement, hint?: string): HTMLElement => {
    const fEl = el("div", "app-field");
    fEl.append(el("span", "app-field-label", label), control);
    if (hint) fEl.appendChild(el("span", "app-field-hint", hint));
    return fEl;
  };
  const row = (...cells: HTMLElement[]): HTMLElement => {
    const r = el("div", "app-if-row" + (cells.length === 1 ? " app-if-row-1" : ""));
    r.append(...cells);
    return r;
  };

  // ---- About --------------------------------------------------------------------
  const about = group("About");
  const title = el("input", "app-input") as HTMLInputElement;
  title.value = d.title;
  title.placeholder = "What this initiative delivers, in a line";
  const desc = el("textarea", "app-input") as HTMLTextAreaElement;
  desc.rows = 2;
  desc.value = d.description;
  desc.placeholder = "The problem or opportunity, in a sentence or two";
  // the start year shares the title's row: no row for one small control
  let startYear: HTMLSelectElement | null = null;
  const years = o.periods ?? [];
  if (years.length > 0) {
    startYear = el("select", "app-input") as HTMLSelectElement;
    const mine = o.initial.period ?? "";
    for (const y of mine !== "" && !years.includes(mine) ? [mine, ...years] : years) {
      const opt = el("option", "", y) as HTMLOptionElement;
      opt.value = y;
      if (y === mine) opt.selected = true;
      startYear.appendChild(opt);
    }
    startYear.title = "The year this initiative starts in. It is listed from that year until it is completed.";
    const titleRow = row(helpName("shared.initform.title", field("Title", title)), helpName("shared.initform.start", field("Start year", startYear)));
    titleRow.classList.add("app-if-row-title");
    about.append(titleRow, row(helpName("shared.initform.desc", field("Description", desc))));
  } else {
    about.append(row(helpName("shared.initform.title", field("Title", title))), row(helpName("shared.initform.desc", field("Description", desc))));
  }

  // ---- Organisation -------------------------------------------------------------
  const orgCard = group("Organisation", "Where it is owned. It is also shown in each other organisation you add.");
  const siteSel = el("select", "app-input") as HTMLSelectElement;
  for (const s of o.sites) {
    const opt = el("option", "", s.site) as HTMLOptionElement;
    opt.value = s.site;
    if (s.site === d.org.site) opt.selected = true;
    siteSel.appendChild(opt);
  }
  const deptSel = el("select", "app-input") as HTMLSelectElement;
  const areaSel = el("select", "app-input") as HTMLSelectElement;
  const rebuildArea = (keep: boolean) => {
    clear(areaSel);
    const site = o.sites.find((s) => s.site === siteSel.value);
    const dep = site?.departments.find((x) => x.department === deptSel.value);
    const aOpt = el("option", "", "Whole department") as HTMLOptionElement;
    aOpt.value = "";
    areaSel.appendChild(aOpt);
    for (const a of dep?.areas ?? []) {
      const opt = el("option", "", a) as HTMLOptionElement;
      opt.value = a;
      if (keep && a === d.org.area) opt.selected = true;
      areaSel.appendChild(opt);
    }
  };
  const rebuildOrg = (keep: boolean) => {
    clear(deptSel);
    const site = o.sites.find((s) => s.site === siteSel.value);
    const dOpt = el("option", "", "Whole site") as HTMLOptionElement;
    dOpt.value = "";
    deptSel.appendChild(dOpt);
    for (const dep of site?.departments ?? []) {
      const opt = el("option", "", dep.department) as HTMLOptionElement;
      opt.value = dep.department;
      if (keep && dep.department === d.org.department) opt.selected = true;
      deptSel.appendChild(opt);
    }
    rebuildArea(keep);
  };
  siteSel.addEventListener("change", () => rebuildOrg(false));
  deptSel.addEventListener("change", () => rebuildArea(false));
  rebuildOrg(true);
  const orgRow = el("div", "app-im-orgrow");
  orgRow.append(siteSel, deptSel, areaSel);
  orgCard.appendChild(row(helpName("shared.initform.org", field("Site · department · area", orgRow))));
  // the process the initiative improves — optional, under the site's
  // type. Built here, where the site select is; SHOWN in a card of its
  // own at the foot of the form (Ben, 2026-12-13, report 4): it sat
  // between the primary organisation and the other organisations.
  let processValue = o.initial.processNodeId ?? "";
  let procPicker: ProcessPicker | null = null;
  let procHost: HTMLElement | null = null;
  if (o.processes) {
    procHost = el("div", "app-im-procpick");
    procPicker = mountProcessPicker(procHost, {
      tree: o.processes.tree,
      siteRoots: o.processes.siteRoots,
      site: siteSel.value,
      value: processValue,
      selectClass: "app-input",
      onChange: (v) => (processValue = v),
    });
    siteSel.addEventListener("change", () => procPicker?.setSite(siteSel.value));
  }
  const primaryOrg = (): InitOrg => ({ company: o.siteCo[siteSel.value] ?? "", site: siteSel.value, department: deptSel.value, area: areaSel.value });
  // OTHER ORGANISATIONS, directly under the primary one and always in
  // view (Ben, 2026-12-13, report 4). It was a fold, "Also shown in: only
  // its own organisation", under the Process row: too subtle to find.
  // Adding one lists the initiative there — and proposes its primary
  // priority to that organisation (store/initiativeProposals.ts).
  const others = el("div", "app-if-others");
  renderAlsoOrgs({ host: others, sites: o.sites, siteCo: o.siteCo, list: d.alsoOrgs, primary: primaryOrg });
  orgCard.appendChild(row(helpName("shared.initform.others", field("Other organisations", others))));

  // ---- Priorities & people ------------------------------------------------------
  const ppCard = group(
    "Priorities & people",
    o.mode === "create"
      ? "One priority is the primary — its charter and metric headline it. Standard roles pre-fill from the site's people (Settings → Improvement); adjust per initiative."
      : "One priority is the primary — its charter and metric headline it."
  );
  const links = d.priorities;
  // requests waiting on another organisation's approval: chips of their
  // own beside the links, never among them (issue 12, 2026-12-21)
  const asks: AskDraft[] = (o.initial.asks ?? []).map((a) => ({ ...a }));
  const priBox = el("div", "app-im-links");
  const priAdd = btn("＋ Link a priority");
  const paintLinks = () => {
    clear(priBox);
    links.forEach((l, li) => {
      const chip = el("span", "app-im-link" + (l.primary ? " app-im-link-primary" : ""));
      chip.appendChild(el("span", undefined, (l.primary ? "★ " : "") + l.label));
      chip.title = l.primary ? "Primary" : "Click ★ to make primary";
      if (!l.primary) {
        const star = btn("★", "app-im-link-x");
        star.title = "Make primary";
        star.addEventListener("click", () => {
          links.forEach((x) => (x.primary = false));
          l.primary = true;
          paintLinks();
        });
        chip.appendChild(star);
      }
      if (!l.locked) {
        const x = btn("×", "app-im-link-x");
        x.title = "Unlink";
        x.addEventListener("click", () => {
          links.splice(li, 1);
          if (l.primary && links.length > 0) links[0].primary = true;
          paintLinks();
        });
        chip.appendChild(x);
      }
      priBox.appendChild(chip);
    });
    asks.forEach((a, ai) => {
      const chip = helpName("shared.initform.ask", el("span", "app-im-link app-im-link-ask"));
      chip.appendChild(el("span", undefined, `${a.label} · ${WAITING_WORDS}`));
      chip.title = "Those who manage this priority's organisation approve or decline it";
      const x = btn("×", "app-im-link-x");
      x.title = "Take the request back";
      x.setAttribute("aria-label", "Take the request back");
      x.addEventListener("click", () => {
        asks.splice(ai, 1);
        paintLinks();
      });
      chip.appendChild(x);
      priBox.appendChild(chip);
    });
    priBox.appendChild(priAdd);
  };
  priAdd.addEventListener("click", () => {
    void (async () => {
      const company = o.siteCo[siteSel.value] ?? "";
      const [all, may] = await Promise.all([
        o.loadPriorities(company).catch(() => [] as PriorityLite[]),
        o.linkRule ? o.linkRule().catch(() => () => false) : Promise.resolve(() => true),
      ]);
      // the initiative's org or above (Ben, 2026-08-29) AND the link rule:
      // a priority at an org the person manages, or adopted at one — a
      // priority from further up is pulled to the org first (2026-11-06)
      const at = orgRef(company, siteSel.value, deptSel.value, areaSel.value);
      // a PROPOSED priority may be linked too (issue 13): work can start
      // under a proposal, and the link stands if it is declined
      const open = all.filter((p) => (p.status === "active" || p.status === "proposed") && !links.some((l) => l.priorityId === p.id) && (sameOrg(p.org, at) || isDescendant(at, p.org)) && may(p));
      // searchable, and the initiative's own org first (Ben, 2026-10-31):
      // the parents' priorities sit behind one line until asked for, or
      // until a search is typed — unless this org has none of its own
      // …and the ones they may only ASK for: any other open priority of
      // the company. Its organisation's managers approve (issue 12)
      const askable = askCandidates(all, links.map((l) => l.priorityId), asks.map((a) => ({ priorityId: a.priorityId, by: "", byName: "", at: "" })), (p) => may(p));
      let showAsk = false;
      const search = el("input", "app-input app-im-prisearch") as HTMLInputElement;
      search.type = "search";
      search.placeholder = `Search ${open.length} open ${open.length === 1 ? "priority" : "priorities"}…`;
      search.setAttribute("aria-label", "Search priorities");
      const items = el("div", "app-im-priitems");
      // a popup with a search box inside: the shared shell — placing,
      // closing, Escape, the one look — and its own keys (below)
      let pop: MenuHandle | null = null;
      const closeMenu = () => pop?.close();
      let showAbove = false;
      const draw = () => {
        clear(items);
        const q = search.value;
        const { here, above } = pickerSections(open, at, q);
        const aboveCount = above.reduce((n, g) => n + g.items.length, 0);
        const addGroup = (g: { label: string; items: PriorityLite[] }) => {
          items.appendChild(el("div", "app-cp-menu-h", g.label));
          for (const p of g.items) {
            const item = btn(p.status === "proposed" ? `${p.statement.slice(0, 58)} (proposed)` : p.statement.slice(0, 70), "app-cp-menu-item");
            item.title = p.statement;
            item.addEventListener("click", () => {
              closeMenu();
              links.push({ priorityId: p.id, primary: links.length === 0, label: p.statement.slice(0, 40) });
              paintLinks();
            });
            items.appendChild(item);
          }
        };
        if (here.length === 0) items.appendChild(el("div", "app-cp-menu-h", q.trim() !== "" ? `Nothing at ${orgName(at)} matches` : `No open priorities at ${orgName(at)}`));
        for (const g of here) addGroup(g);
        const openAbove = showAbove || q.trim() !== "" || here.length === 0;
        if (aboveCount > 0 && !openAbove) {
          const more = btn(`${aboveCount} more from above ›`, "app-link app-im-primore");
          more.addEventListener("click", () => {
            showAbove = true;
            draw();
            keys.reset();
            pop?.place();
            search.focus();
          });
          items.appendChild(more);
        } else if (openAbove) {
          for (const g of above) addGroup(g);
          if (aboveCount === 0 && here.length === 0 && q.trim() === "" && askable.length === 0) items.appendChild(el("div", "app-cp-menu-h", "None you can link — pull a priority to this org on Priorities (＋ Priority → Pull from above)"));
        }
        // ask to link (issue 12): behind one line until asked for or searched
        const ql = q.trim().toLowerCase();
        const asking = askable.filter((p) => ql === "" || p.statement.toLowerCase().includes(ql)).slice(0, 30);
        if (asking.length > 0 && !(showAsk || ql !== "")) {
          const more = btn("Ask to link to another priority ›", "app-link app-im-primore");
          more.addEventListener("click", () => {
            showAsk = true;
            draw();
            keys.reset();
            pop?.place();
            search.focus();
          });
          items.appendChild(more);
        } else if (asking.length > 0) {
          items.appendChild(el("div", "app-cp-menu-h", "Ask to link · its organisation approves"));
          for (const p of asking) {
            const item = btn(`${p.statement.slice(0, 54)} · ${orgName(p.org)}`, "app-cp-menu-item");
            item.title = `${p.statement}\nAsk to link: those who manage ${orgName(p.org)} approve or decline`;
            item.addEventListener("click", () => {
              closeMenu();
              asks.push({ priorityId: p.id, label: p.statement.slice(0, 40) });
              paintLinks();
            });
            items.appendChild(item);
          }
        }
      };
      // keys, as on every search-and-pick (tranche 5, F5): ↑ ↓ walk the
      // priorities, Enter links the lit one, Escape closes the menu
      const keys = listKeys(search, () => Array.from(items.querySelectorAll<HTMLButtonElement>("button.app-cp-menu-item")), "app-cp-menu-item-on");
      search.addEventListener("input", () => {
        draw();
        keys.reset();
        pop?.place(); // the list changed height
      });
      onEscape(search, () => {
        closeMenu();
        return true;
      });
      draw();
      pop = openPopover(priAdd, (box) => box.append(search, items), { cls: "app-im-primenu" });
      setTimeout(() => search.focus(), 0);
    })();
  });
  paintLinks();
  // chips that arrived as ids read their statements (best effort)
  if (links.some((l) => l.label === l.priorityId) || asks.some((a) => a.label === a.priorityId)) {
    void o
      .loadPriorities(o.siteCo[d.org.site] ?? "")
      .then((all) => {
        for (const l of links) l.label = all.find((p) => p.id === l.priorityId)?.statement.slice(0, 40) ?? l.label;
        for (const a of asks) a.label = all.find((p) => p.id === a.priorityId)?.statement.slice(0, 40) ?? a.label;
        paintLinks();
      })
      .catch(() => undefined);
  }
  ppCard.appendChild(row(helpName("shared.initform.priorities", field("Linked priorities", priBox))));

  const rolesBox = el("div", "app-im-roles");
  const paintRoles = () => {
    clear(rolesBox);
    for (const role of o.roleDefs) {
      const line = el("div", "app-im-rolerow");
      line.appendChild(el("span", "app-im-rolename", role.label));
      const std = o.imp.standardRoles.find((sr) => sr.key === role.key);
      if (std) {
        const fillers = roleFillersAt(std, siteSel.value);
        // create: the site's standard people pre-fill a role nobody has
        // touched; edit: they are offered as a hint only
        if (o.mode === "create" && !(role.key in d.roles) && fillers.length > 0) d.roles[role.key] = fillers.map((p) => ({ ...p }));
        else if (o.mode === "edit" && fillers.length > 0 && (d.roles[role.key] ?? []).length === 0) {
          line.appendChild(el("span", "app-field-hint", `site standard: ${fillers.map((p) => p.who).join(", ")}`));
        }
      }
      const people = d.roles[role.key] ?? [];
      people.forEach((p, pi) => {
        const chip = el("span", "app-owner", p.who);
        chip.title = "Click to remove";
        chip.addEventListener("click", () => {
          people.splice(pi, 1);
          paintRoles();
        });
        line.appendChild(chip);
      });
      if (role.multi || people.length === 0) {
        const add = btn("＋", "app-owner app-owner-none");
        add.title = `Add ${role.label.toLowerCase()}`;
        add.addEventListener("click", () => {
          // titled by the role (every picker read "Choose the owner"), and
          // an admin can add someone from the directory here (issue 12)
          void myDirectoryRoad({ site: siteSel.value, department: deptSel.value }, o.roster)
            .then((directory) => pickOwner(o.dialogHost, o.roster, null, role.label, { directory }))
            .then((res) => {
            if (res === null || res === "clear") return;
            const cur = d.roles[role.key] ?? [];
            if (cur.some((p) => p.whoId === res.whoId)) return;
            d.roles[role.key] = [...cur, { whoId: res.whoId, who: res.who }];
            paintRoles();
          });
        });
        line.appendChild(add);
      }
      rolesBox.appendChild(line);
    }
  };
  paintRoles();
  if (o.mode === "create") siteSel.addEventListener("change", paintRoles);
  ppCard.appendChild(row(helpName("shared.initform.roles", field("Roles", rolesBox))));

  // ---- Details ------------------------------------------------------------------
  const controls = new Map<string, HTMLElement>();
  if (o.fields.length > 0) {
    const det = helpName("shared.initform.details", group("Details"));
    for (const pair of pairFields(o.fields)) {
      det.appendChild(
        row(
          ...pair.map((cf) => {
            const ctl = fieldInput(cf, d.fieldValues[cf.key] ?? "", (raw) => (d.fieldValues[cf.key] = raw), o.fiCtx);
            controls.set(cf.key, ctl);
            return field(cf.label + (cf.required ? " ✱" : ""), ctl);
          })
        )
      );
    }
  }

  // ---- Metrics ------------------------------------------------------------------
  if (!o.singleAction) {
    const rule =
      o.metricRule === "fromTree"
        ? "This template requires metrics from the value driver tree."
        : o.metricRule === "atLeastOne"
          ? "This template asks for at least one metric."
          : "Optional — a driver the initiative moves, or a measure of its own.";
    const met = group("Metrics", `${rule} ★ = the primary; it headlines the register and the roll-up.${o.mode === "edit" ? " Own metrics can be linked or promoted into the value driver tree." : ""}`);
    const mBox = el("div");
    // an initiative holds at most eight metrics (Ben, 2026-11-27); one
    // that already has more keeps them and cannot be added to
    renderMetricsList({ host: mBox, metrics: d.metrics, site: () => siteSel.value, canPromote: o.canPromote, onLinked: o.onMetricLinked, readingsOf: o.metricReadings, readingCells: o.metricCells, onRemoved: o.onMetricRemoved, max: INITIATIVE_METRIC_CAP, fullWords: `An initiative holds at most ${INITIATIVE_METRIC_CAP} metrics. Remove one to add another.` });
    met.appendChild(mBox);
  }

  // ---- Rules --------------------------------------------------------------------
  const rules = helpName("shared.initend.rules", group("Rules"));
  const rule = (label: string, checked: boolean, note: string): HTMLInputElement => {
    const wrap = el("div", "app-if-rule");
    const lab = el("label", "app-cp-cascade-row") as HTMLLabelElement;
    const cb = el("input") as HTMLInputElement;
    cb.type = "checkbox";
    cb.checked = checked;
    lab.append(cb, el("span", undefined, label));
    wrap.append(lab, el("span", "app-field-hint", note));
    rules.appendChild(wrap);
    return cb;
  };
  const confCb = rule("Confidential", d.confidential, "Visible to its roles and the org's owners only.");
  const endorseCb = rule("Endorsement", d.endorsement, "An action closed by anyone else waits until the owner, the sponsor or an admin endorses it. Switching this off closes whatever is waiting.");

  const err = el("div", "app-cp-err", "");
  // ---- Process: a card of its own, last (report 4, 2026-12-13) -------------
  if (procHost) {
    const proc = helpName("shared.initend.process", group("Process", "Optional. The process this work improves; a parent level is a valid choice."));
    proc.appendChild(row(procHost));
  }
  body.appendChild(err);

  const read = (): InitiativeDraft => ({
    title: title.value.trim(),
    description: desc.value.trim(),
    org: primaryOrg(),
    alsoOrgs: d.alsoOrgs.map((x) => ({ ...x })),
    processNodeId: processValue,
    priorities: links.map((l) => ({ ...l })),
    asks: asks.map((a) => ({ ...a })),
    roles: Object.fromEntries(Object.entries(d.roles).map(([k, v]) => [k, v.map((p) => ({ ...p }))])),
    fieldValues: { ...d.fieldValues },
    metrics: normalizeMetrics(d.metrics.map((m) => ({ ...m }))),
    confidential: confCb.checked,
    endorsement: endorseCb.checked,
    ...(startYear ? { period: startYear.value } : {}),
  });
  const reveal = (node: HTMLElement | null) => {
    if (!node) return;
    node.scrollIntoView({ block: "center", behavior: "smooth" });
    (node.matches("input, select, textarea, button") ? node : node.querySelector<HTMLElement>("input, select, textarea, button"))?.focus();
  };
  return {
    read,
    validate: () => {
      const v = read();
      const model = validateNewInitiative({ title: v.title, org: v.org, metrics: v.metrics, singleAction: o.singleAction, roles: v.roles }, o.metricRule).map((m) => `${groupFor(m)}: ${m}`);
      const missing = o.fields.filter((cf) => cf.required && isFieldEmpty(cf.kind, v.fieldValues[cf.key]));
      const long = o.fields.filter((cf) => fieldTooLong(cf.kind, v.fieldValues[cf.key]) > 0);
      const msgs = [...model, ...missing.map((cf) => `Details: "${cf.label}" is needed.`), ...long.map((cf) => `Details: "${cf.label}" is ${fieldTooLong(cf.kind, v.fieldValues[cf.key]).toLocaleString()} characters too long.`)];
      err.textContent = msgs.join(" ");
      if (msgs.length > 0) {
        if (v.title === "") reveal(title);
        else if (model.some((m) => m.startsWith("Priorities"))) reveal(rolesBox);
        else if (missing.length + long.length > 0) reveal(controls.get([...missing, ...long][0].key) ?? null);
        else if (model.some((m) => m.startsWith("Metrics"))) reveal(body.querySelector(".app-im-metricslist"));
      }
      return msgs;
    },
    showError: (message) => {
      err.textContent = message;
    },
    focus: () => title.focus(),
    site: () => siteSel.value,
  };
}
