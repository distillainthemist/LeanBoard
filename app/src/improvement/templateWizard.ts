// Improvement — the initiative template wizard (design review 11a): the
// meeting wizard's shell, seven steps — Basics · Stages & gates · Roles ·
// Fields · Metrics · Initiative board · Review. Gates are boundaries
// between stages (indented rows in the gaps), the Complete gate is always
// shown last, the live stepper at the top of step 2 is the same chevron
// row the initiative board renders, and the amber note states the
// propagation rule. The Initiative board step opens the composer as an
// overlay on the template's board and tags each slot with stage +
// mandatory. Route: #/template/<id|new>; cancel → Settings → Improvement.

import { el, clear } from "../../../shared/ui/dom";
import { settingsSection } from "../settingsSection";
import { draggableRow } from "../../../shared/ui/dragList";
import { newId } from "../../../shared/schema/id";
import { appTheme, editorHost } from "../cardHost";
import { showLoading } from "../loading";
import { currentViewer, detectHost } from "../runtime";
import { savedPress } from "../savedPress";
import { afterPress, watchPresses } from "../press";
import { confirmRemoval, guardSave, promptConfirm, promptText, promptUnsaved } from "../prompts";
import { listPeople, viewerPerson } from "../store/people";
import { archivedSites, companies, improvementSettingsJson, improvementSettingsNow, orgJson, saveImprovementSettingsJson, siteCompanies } from "../store/config";
import { getBoard } from "../store/boards";
import { setLeaveGuard } from "../navGuard";
import type { DesignerLink } from "../screens/composer";
import { parseManifest } from "../store/mappers";
import { deleteTemplate, ensureTemplateBoard, getTemplate, listTemplates, saveTemplate } from "../store/templates";
import { listInitiatives } from "../store/initiatives";
import { cardLabel } from "../../../controls/CardSettings/registry";
import { createWizardShell } from "./wizardShell";
import { field, pickOwner } from "../priorities/dialogs";
import { dropRescheduleSettings } from "../actions/reschedule";
import { cleanReasons, OTHER_REASON } from "../../../shared/schema/reschedule";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { MenuEntry, openMenu } from "../menu";
import {
  METRIC_RULE_LABELS,
  MetricRule,
  FieldKind,
  FIELD_KINDS,
  fieldKindLabel,
  kindHasOptions,
  Gate,
  GoodDirection,
  InitiativeTemplate,
  ImprovementSettings,
  keyFor,
  newTemplate,
  parseImprovementSettings,
  presetStages,
  serializeImprovementSettings,
  sitesKept,
  sitesOnOffer,
  templateSitesWords,
  Pdca,
  PDCA_ORDER,
  PDCA_TOKENS,
  propagationNote,
  slotFlags,
  stepperChips,
  TemplateStage,
  Tracking,
  validateTemplate,
  withSlotFlags,
  activeRoles,
  BUILTIN_STANDARD_FIELDS,
  isBuiltinField,
  withBuiltinFields,
} from "./templateModel";

const btn = (label: string, cls = "ltk-mw-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

function row(label: string, input: HTMLElement, help?: string): HTMLElement {
  const r = el("div", "ltk-mw-row");
  r.appendChild(el("label", "ltk-mw-label", label));
  r.appendChild(input);
  if (help) r.appendChild(el("div", "ltk-mw-help", help));
  return r;
}

function textInput(value: string, onChange: (v: string) => void, placeholder = "", type = "text"): HTMLInputElement {
  const input = el("input", "ltk-mw-input") as HTMLInputElement;
  input.type = type;
  input.value = value;
  input.placeholder = placeholder;
  input.addEventListener("change", () => onChange(input.value.trim()));
  return input;
}

function selectInput(value: string, options: { value: string; label: string }[], onChange: (v: string) => void, cls = "ltk-mw-input"): HTMLSelectElement {
  const select = el("select", cls) as HTMLSelectElement;
  for (const opt of options) {
    const o = el("option", undefined, opt.label) as HTMLOptionElement;
    o.value = opt.value;
    select.appendChild(o);
  }
  select.value = value;
  if (select.value !== value) select.value = options[0]?.value ?? "";
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

function toggle(on: boolean, onChange: (v: boolean) => void, title = ""): HTMLButtonElement {
  const b = btn("", "app-tw-toggle" + (on ? " app-tw-toggle-on" : ""));
  b.setAttribute("role", "switch");
  b.setAttribute("aria-checked", String(on));
  b.title = title;
  b.appendChild(el("span", "app-tw-toggle-knob"));
  // self-updating: flip the visual immediately — callers that repaint
  // anyway just repaint consistently, and callers that only mark dirty
  // (roles' time commitment, fields' required) still show the change
  let cur = on;
  b.addEventListener("click", () => {
    cur = !cur;
    b.classList.toggle("app-tw-toggle-on", cur);
    b.setAttribute("aria-checked", String(cur));
    onChange(cur);
  });
  return b;
}

/** A PDCA chip (read-only) or select (editable). */
function pdcaChip(p: Pdca): HTMLElement {
  const c = el("span", "app-tw-pdca", PDCA_TOKENS[p].label);
  c.style.color = PDCA_TOKENS[p].fg;
  c.style.background = PDCA_TOKENS[p].bg;
  return c;
}

export function mountTemplateWizard(parent: HTMLElement, templateId: string): () => void {
  const host = editorHost(parent);
  host.style.position = "relative";
  const cancel = el("a", "app-wizard-cancel", "✕") as HTMLAnchorElement;
  cancel.href = "#/settings/improvement";
  cancel.title = "Cancel and return to Improvement settings";
  host.appendChild(cancel);
  const stopLoading = showLoading(host);
  let dead = false;
  const cleanups: (() => void)[] = [];

  void (async () => {
    const hosted = await detectHost();
    const viewer = currentViewer();
    const me = hosted && viewer ? await viewerPerson(viewer.objectId) : null;
    if (dead) return;
    stopLoading();
    if (!hosted || me?.role !== "superadmin") {
      host.appendChild(el("div", "app-board-note", "Only super admins author initiative templates."));
      return;
    }
    const isNew = templateId === "" || templateId === "new";
    const existing = isNew ? null : await getTemplate(templateId);
    if (!isNew && !existing) {
      host.appendChild(el("p", "app-missing", `Unknown template: ${templateId}`));
      return;
    }
    const all = await listTemplates();
    const t: InitiativeTemplate = existing ?? newTemplate(newId("tpl"));
    if (isNew) t.order = all.length + 1;
    const companyList = await companies();
    // the sites a template can be limited to (issue review 2026-12-24,
    // issue 10): each live site with its company
    const siteCompany: Record<string, string> = await (async () => {
      const [all, gone] = await Promise.all([siteCompanies().catch(() => ({}) as Record<string, string>), archivedSites().catch(() => [] as string[])]);
      return Object.fromEntries(Object.entries(all).filter(([site]) => !gone.includes(site)));
    })();
    const imp = parseImprovementSettings(await improvementSettingsJson());
    // app-level standard roles ride every template (addable; label edits stay template-local)
    // the initiatives running on this template (issue 30, 2026-10-18
    // round: a placeholder zero said "no initiatives" for every template)
    const usage = (await listInitiatives().catch(() => [])).filter((i) => i.templateId === t.id && i.status === "active").length;
    // a new template starts on the first configured method
    if (t.method === "" && imp.methods.length > 0) t.method = imp.methods[0];

    // ---- unsaved changes: the settings' own bar, and the question at any
    // way out (2026-12-31: only the ✕ asked, and not about the name) ----
    let saved = JSON.stringify(t);
    const dirty = (): boolean => JSON.stringify(t) !== saved;
    const saveBar = el("div", "app-save-bar");
    const saveMsg = el("span", "app-save-bar-msg");
    const discardBtn = el("button", "app-btn", "Discard") as HTMLButtonElement;
    const saveBtn = el("button", "app-btn app-btn-primary", "Save now") as HTMLButtonElement;
    saveBar.append(saveMsg, el("span", "app-bar-gap"), discardBtn, saveBtn);
    parent.insertBefore(saveBar, host);
    watchPresses();
    const showSaveBar = () => void saveBar.classList.toggle("app-save-bar-on", dirty());
    const mark = () => {
      saveMsg.textContent = "You have unsaved changes.";
      saveMsg.classList.remove("app-save-bar-failed");
      afterPress(showSaveBar);
    };
    /** Save it, or say in the bar why it was not. */
    const trySave = async (): Promise<boolean> => {
      let why = validateTemplate(t)[0] ?? "";
      if (why !== "") shell.goTo("review"); // which lists all of it, with links
      else {
        const text = JSON.stringify(t);
        saveBtn.disabled = true;
        try {
          await saveTemplate(t);
          saved = text;
          mark();
          return true;
        } catch (e) {
          console.warn("template not saved", e);
          why = e instanceof Error ? e.message : String(e);
        } finally {
          saveBtn.disabled = false;
        }
      }
      saveMsg.textContent = `Not saved. ${why}${/[.!?]$/.test(why) ? "" : "."}`;
      saveMsg.classList.add("app-save-bar-failed");
      saveBar.classList.add("app-save-bar-on");
      return false;
    };
    saveBtn.addEventListener("click", () => void trySave());
    discardBtn.addEventListener("click", () => {
      Object.assign(t, JSON.parse(saved) as InitiativeTemplate);
      mark();
      shell.refresh();
    });

    // ---- step 1: Basics ------------------------------------------------------------
    const basics = (form: HTMLElement) => {
      form.appendChild(row("Name", textInput(t.name, (v) => {
        t.name = v;
        mark();
      }, "e.g. A3 problem solving"), "How it reads in the template picker."));
      // the method list is app configuration (Settings → Improvement → Methods);
      // a method since removed from Settings stays offered only on templates
      // that use it
      const methodOpts = [...imp.methods, ...(imp.methods.includes(t.method) || t.method === "" ? [] : [t.method])].map((m) => ({ value: m, label: m }));
      const methodSel = selectInput(t.method || methodOpts[0]?.value || "", methodOpts, (v) => {
        {
          t.method = v;
          if (v === "Single action") {
            t.singleAction = true;
            shell.refresh();
          } else {
            const preset = presetStages(v);
            // offer the method's standard stages as a starting point (1.1b);
            // declining leaves the stages as they are
            if (preset.length > 0) {
              void promptConfirm({
                title: `Start from ${v}'s ${preset.length} stages?`,
                note: preset.map((p) => p.name).join(" › ") + (t.stages.length > 0 ? " — replaces the stages set so far (gates reset)." : ""),
                confirmLabel: "Use these stages",
              }).then((yes) => {
                if (!yes) return;
                t.stages = preset;
                mark();
                shell.refresh();
              });
            }
          }
        }
        mark();
      });
      form.appendChild(row("Method", methodSel, "The problem-solving or project method this template encodes. The list is managed in Settings → Improvement."));
      const desc = el("textarea", "ltk-mw-input") as HTMLTextAreaElement;
      desc.rows = 3;
      desc.value = t.description;
      desc.placeholder = "When to use this template, in a sentence or two.";
      desc.addEventListener("change", () => {
        t.description = desc.value.trim();
        mark();
      });
      form.appendChild(row("Description", desc));
      const single = el("div", "app-tw-inline");
      single.append(
        toggle(t.singleAction, (v) => {
          t.singleAction = v;
          mark();
          shell.refresh();
        }),
        el("span", undefined, "Single action — header + actions only, no board or stages")
      );
      form.appendChild(row("Kind", single, "A lightweight initiative: one owner, one action list. Stages, metrics and the board steps are skipped."));
      if (companyList.length > 1) {
        form.appendChild(
          row(
            "Company",
            selectInput(t.company, [{ value: "", label: "All companies" }, ...companyList.map((c) => ({ value: c, label: c }))], (v) => {
              t.company = v;
              // a site of another company cannot stay ticked
              t.sites = sitesKept(t.sites, sitesOnOffer(v, siteCompany));
              mark();
              shell.refresh();
            }),
            "Offer this template everywhere, or to one company only."
          )
        );
      }
      // Sites, under Company (issue 10): none ticked is every site
      const offeredSites = sitesOnOffer(t.company, siteCompany);
      if (offeredSites.length > 1 || t.sites.length > 0) {
        const ticks = el("div", "app-tw-inline app-tw-sites");
        for (const site of [...offeredSites, ...t.sites.filter((x) => !offeredSites.includes(x))]) {
          const lab = el("label", "app-tw-tick");
          const box = el("input") as HTMLInputElement;
          box.type = "checkbox";
          box.checked = t.sites.includes(site);
          box.addEventListener("change", () => {
            t.sites = box.checked ? [...t.sites.filter((x) => x !== site), site] : t.sites.filter((x) => x !== site);
            mark();
          });
          lab.append(box, el("span", undefined, site));
          ticks.appendChild(lab);
        }
        form.appendChild(row("Sites", ticks, "Tick the sites that are offered this template. None ticked: every site."));
      }
      const active = el("div", "app-tw-inline");
      active.append(
        toggle(t.active, (v) => {
          t.active = v;
          mark();
        }),
        el("span", undefined, "Active — offered when creating an initiative (off = retired: hidden from the picker, live boards untouched)")
      );
      form.appendChild(row("Availability", active));
    };

    // ---- step 2: Stages & gates ------------------------------------------------------
    const gateRow = (gate: Gate, label: string, note?: string): HTMLElement => {
      const r = el("div", "app-tw-gate");
      r.appendChild(el("span", "app-tw-gate-label", "Gate"));
      r.appendChild(
        toggle(gate.enabled, (v) => {
          gate.enabled = v;
          if (v && gate.approverRoles.length === 0) gate.approverRoles = ["sponsor"];
          mark();
          shell.refresh();
        }, label)
      );
      r.appendChild(el("span", "app-tw-gate-label", "Approvers"));
      if (gate.enabled) {
        for (const key of gate.approverRoles) {
          const role = t.roles.find((x) => x.key === key);
          const chip = el("span", "ltk-mw-chip", role?.label ?? key);
          const x = btn("×", "ltk-mw-chip-x");
          x.addEventListener("click", () => {
            gate.approverRoles = gate.approverRoles.filter((k) => k !== key);
            mark();
            shell.refresh();
          });
          chip.appendChild(x);
          r.appendChild(chip);
        }
        const addable = activeRoles(t).filter((x) => !gate.approverRoles.includes(x.key));
        if (addable.length > 0) {
          const add = selectInput("", [{ value: "", label: "Add…" }, ...addable.map((x) => ({ value: x.key, label: x.label }))], (v) => {
            if (v === "") return;
            gate.approverRoles.push(v);
            mark();
            shell.refresh();
          }, "ltk-mw-input app-tw-gate-add");
          r.appendChild(add);
        }
      } else {
        r.appendChild(el("span", "ltk-mw-help", "off — moves through without approval"));
      }
      if (note) r.appendChild(el("span", "ltk-mw-help app-tw-gate-note", note));
      return r;
    };

    const stageRow = (s: TemplateStage, i: number, cardCount: number): HTMLElement => {
      const r = el("div", "app-tw-stage");
      const arrows = el("span", "app-tw-arrows");
      const up = btn("▲", "app-pr-arrow");
      up.disabled = i === 0;
      up.addEventListener("click", () => {
        const [m] = t.stages.splice(i, 1);
        t.stages.splice(i - 1, 0, m);
        mark();
        shell.refresh();
      });
      const down = btn("▼", "app-pr-arrow");
      down.disabled = i === t.stages.length - 1;
      down.addEventListener("click", () => {
        const [m] = t.stages.splice(i, 1);
        t.stages.splice(i + 1, 0, m);
        mark();
        shell.refresh();
      });
      arrows.append(up, down);
      r.appendChild(arrows);
      const name = textInput(s.name, (v) => {
        s.name = v;
        mark();
        shell.refresh();
      }, "Stage name");
      name.classList.add("app-tw-stage-name");
      r.appendChild(name);
      const pd = selectInput(s.pdca, PDCA_ORDER.map((p) => ({ value: p, label: PDCA_TOKENS[p].label })), (v) => {
        s.pdca = v as Pdca;
        mark();
        shell.refresh();
      }, "ltk-mw-input app-tw-pdca-sel");
      pd.style.color = PDCA_TOKENS[s.pdca].fg;
      pd.style.background = PDCA_TOKENS[s.pdca].bg;
      r.appendChild(pd);
      const tgt = el("span", "app-tw-target");
      tgt.appendChild(el("span", "ltk-mw-help", "target"));
      const weeks = textInput(s.targetWeeks === null ? "" : String(s.targetWeeks), (v) => {
        const n = Number(v);
        s.targetWeeks = v === "" || !Number.isFinite(n) || n <= 0 ? null : Math.round(n);
        mark();
      }, "—", "number");
      weeks.classList.add("app-tw-weeks");
      weeks.min = "1";
      tgt.append(weeks, el("span", "ltk-mw-help", "weeks"));
      r.appendChild(tgt);
      r.appendChild(el("span", "app-tw-cards", `${cardCount} card${cardCount === 1 ? "" : "s"}`));
      const del = btn("×", "ltk-mw-chip-x app-tw-stage-x");
      const tagged = slotCountByStage[s.id] ?? 0;
      del.title = tagged > 0 ? `${tagged} card${tagged === 1 ? " is" : "s are"} tagged to this stage — retag them (step 6) before removing it` : "Remove stage";
      del.disabled = tagged > 0;
      del.addEventListener("click", () => {
        t.stages.splice(i, 1);
        mark();
        shell.refresh();
      });
      r.appendChild(del);
      // what happens in this stage (issue 36) — a prompt the team sees in
      // the band tooltip and under the current stage in Details
      const desc = textInput(s.description ?? "", (v) => {
        if (v === "") delete s.description;
        else s.description = v;
        mark();
      }, "What happens in this stage (optional) — shown to the team under the current stage");
      desc.classList.add("app-tw-stage-desc");
      r.appendChild(desc);
      return r;
    };

    let slotCountByStage: Record<string, number> = {};
    /** The designer and the pane beside it, one layout between them. */
    const board: DesignerLink = { changed: () => void refreshSlotCounts().then(() => (paneBox ? paintSlotsInto(paneBox) : undefined)) };
    let paneBox: HTMLElement | null = null;
    const refreshSlotCounts = async () => {
      slotCountByStage = {};
      if (t.boardId === "") return;
      const slots = board.manifest?.slots ?? parseManifest((await getBoard(t.boardId))?.manifestRaw ?? "").slots;
      for (const slot of slots) {
        const f = slotFlags(slot.settings);
        slotCountByStage[f.stage] = (slotCountByStage[f.stage] ?? 0) + 1;
      }
    };

    const stages = (form: HTMLElement) => {
      if (t.singleAction) {
        form.appendChild(el("div", "app-board-note", "Single-action templates have no stages — an initiative is just its header and action list."));
        return;
      }
      // the live stepper: the same chevron row the initiative board renders
      const prev = el("div", "app-tw-preview");
      prev.appendChild(el("div", "app-tw-preview-h", "The stepper owners will see"));
      const strip = el("div", "app-tw-stepper");
      for (const c of stepperChips(t)) {
        const chip = el("span", "app-tw-step" + (c.pdca === null ? " app-tw-step-complete" : ""), `${c.gated ? "⚑ " : ""}${c.label || "—"}`);
        if (c.pdca !== null) {
          chip.style.color = PDCA_TOKENS[c.pdca].fg;
          chip.style.background = PDCA_TOKENS[c.pdca].bg;
        }
        strip.appendChild(chip);
      }
      prev.appendChild(strip);
      prev.appendChild(el("div", "ltk-mw-help", "Updates as you edit below. ⚑ marks a boundary that needs approval."));
      form.appendChild(prev);

      const list = el("div", "app-tw-stages");
      t.stages.forEach((s, i) => {
        list.appendChild(stageRow(s, i, (slotCountByStage[s.id] ?? 0) + (i === 0 ? (slotCountByStage[""] ?? 0) : 0)));
        // the gate AFTER this stage, indented in the gap; the last stage's
        // boundary IS the complete gate, rendered below "Add stage"
        if (i < t.stages.length - 1) list.appendChild(gateRow(s.gate, `Gate between ${s.name} and ${t.stages[i + 1].name}`));
      });
      const add = btn("＋ Add stage", "app-tw-addstage");
      add.addEventListener("click", () => {
        const taken = t.stages.map((x) => x.id);
        const above = t.stages[t.stages.length - 1];
        t.stages.push({ id: keyFor("st_" + (t.stages.length + 1), taken), name: "", pdca: above?.pdca ?? "plan", targetWeeks: null, gate: { enabled: false, approverRoles: [] } });
        mark();
        shell.refresh();
        setTimeout(() => form.querySelectorAll<HTMLInputElement>(".app-tw-stage-name")[t.stages.length - 1]?.focus(), 0);
      });
      list.appendChild(add);
      list.appendChild(gateRow(t.completeGate, "Complete gate", "the last boundary is always shown, gated or not"));
      form.appendChild(list);

      form.appendChild(amberNote());
    };
    const amberNote = (): HTMLElement => {
      const p = propagationNote(usage);
      const note = el("div", "app-tw-propagation");
      note.appendChild(el("strong", undefined, p.headline + " "));
      note.appendChild(el("span", undefined, `${p.reach} ${p.newOnly}`));
      return note;
    };

    // ---- step 3: Roles ----------------------------------------------------------------
    const roles = (form: HTMLElement) => {
      const list = el("div", "app-tw-table");
      const head = el("div", "app-tw-tr app-tw-th");
      head.append(el("span", undefined, "Role"), el("span", undefined, "People"), el("span", undefined, "Time commitment"), el("span", undefined, ""));
      list.appendChild(head);
      t.roles.forEach((r, i) => {
        const tr = el("div", "app-tw-tr" + (r.hidden ? " app-tw-tr-hidden" : ""));
        const label = textInput(r.label, (v) => {
          r.label = v || r.label;
          mark();
        });
        label.title = r.standard ? `Standard role (${r.key}) — the label is yours, the key is fixed` : r.key;
        tr.appendChild(label);
        tr.appendChild(
          selectInput(r.multi ? "multi" : "single", [{ value: "single", label: "One person" }, { value: "multi", label: "Several" }], (v) => {
            r.multi = v === "multi";
            mark();
          })
        );
        const tc = el("div", "app-tw-inline");
        const tcLabel = el("span", "ltk-mw-help", r.timeCommitment ? "asked" : "not asked");
        tc.append(
          toggle(r.timeCommitment, (v) => {
            r.timeCommitment = v;
            tcLabel.textContent = v ? "asked" : "not asked";
            mark();
          }),
          tcLabel
        );
        tr.appendChild(tc);
        const referenced = [...t.stages.map((s) => s.gate), t.completeGate].some((g) => g.approverRoles.includes(r.key));
        if (r.standard) {
          // standard roles stay on the template but can be HIDDEN (Ben,
          // 2026-09-13): out of forms, gates and validation; Owner never
          const hide = btn(r.hidden ? "Show" : "Hide", "app-link app-tw-rolehide");
          hide.disabled = r.key === "owner" || (referenced && !r.hidden);
          hide.title = r.key === "owner" ? "Every initiative needs an owner" : referenced && !r.hidden ? "A gate names this role — remove it from the gate first" : r.hidden ? "Use this role on this template" : "Leave this role off this template";
          hide.addEventListener("click", () => {
            r.hidden = !r.hidden;
            if (!r.hidden) delete r.hidden;
            mark();
            shell.refresh();
          });
          tr.appendChild(hide);
        } else {
          const x = btn("×", "ltk-mw-chip-x");
          x.disabled = referenced;
          x.title = referenced ? "A gate names this role — remove it from the gate first (step 2)" : "Remove role";
          x.addEventListener("click", () => {
            t.roles.splice(i, 1);
            mark();
            shell.refresh();
          });
          tr.appendChild(x);
        }
        list.appendChild(tr);
      });
      form.appendChild(list);
      // app-level standard roles (Settings → Improvement) not yet on the template
      const missing = imp.standardRoles.filter((r) => !t.roles.some((x) => x.key === r.key));
      if (missing.length > 0) {
        const stdRow = el("div", "app-tw-inline");
        stdRow.appendChild(el("span", "ltk-mw-help", "Standard roles:"));
        for (const r of missing) {
          const chip = btn(`＋ ${r.label}`, "app-cp-l1chip app-tw-stdrole");
          chip.title = "Who fills it per site is set in Settings → Improvement; any of a site's people can complete this role's approvals.";
          chip.addEventListener("click", () => {
            // the template carries the ROLE, not the people — those resolve
            // per site when an initiative runs (roleFillersAt)
            t.roles.push({ key: r.key, label: r.label, standard: true, multi: r.multi, timeCommitment: r.timeCommitment });
            mark();
            shell.refresh();
          });
          stdRow.appendChild(chip);
        }
        form.appendChild(row("Add a standard role", stdRow, "Company-wide roles from Settings → Improvement — e.g. a Finance lead who does financial approvals. Adding one makes it available to this template's gates."));
      }
      const adder = el("div", "app-tw-inline");
      const input = textInput("", () => undefined, "e.g. Trial coordinator");
      const add = btn("＋ Add role", "ltk-mw-btn");
      add.addEventListener("click", () => {
        const v = input.value.trim();
        if (v === "") return;
        t.roles.push({ key: keyFor(v, t.roles.map((x) => x.key)), label: v, standard: false, multi: true, timeCommitment: false });
        input.value = "";
        mark();
        shell.refresh();
      });
      adder.append(input, add);
      form.appendChild(row("Template role", adder, "Roles only this template needs. Every role can hold several people when its People setting says so."));
    };

    // ---- step 4: Fields -----------------------------------------------------------------
    const fields = (form: HTMLElement) => {
      if (imp.standardFields.length > 0) {
        const std = el("div", "app-tw-stdfields");
        std.appendChild(el("div", "app-tw-preview-h", "Standard fields — every initiative"));
        for (const f of imp.standardFields) {
          const line = el("div", "app-tw-stdfield");
          line.appendChild(el("span", "app-tw-stdfield-name", f.label));
          line.appendChild(el("span", "ltk-mw-help", `${fieldKindLabel(f.kind)}${f.required ? " · required" : ""}`));
          std.appendChild(line);
        }
        std.appendChild(el("div", "ltk-mw-help", "Set in Settings → Improvement; templates add their own below."));
        form.appendChild(std);
      }
      const KINDS = FIELD_KINDS;
      const list = el("div", "app-tw-table");
      const head = el("div", "app-tw-tr app-tw-th");
      head.append(el("span", undefined, "Field"), el("span", undefined, "Kind"), el("span", undefined, "Required"), el("span", undefined, ""));
      list.appendChild(head);
      t.fields.forEach((f, i) => {
        const tr = el("div", "app-tw-tr");
        tr.appendChild(textInput(f.label, (v) => {
          f.label = v || f.label;
          mark();
        }));
        tr.appendChild(
          selectInput(f.kind, KINDS, (v) => {
            f.kind = v as FieldKind;
            mark();
            shell.refresh();
          })
        );
        const req = el("div", "app-tw-inline");
        req.append(toggle(f.required, (v) => {
          f.required = v;
          mark();
        }));
        tr.appendChild(req);
        const x = btn("×", "ltk-mw-chip-x");
        x.addEventListener("click", () => {
          t.fields.splice(i, 1);
          mark();
          shell.refresh();
        });
        tr.appendChild(x);
        list.appendChild(tr);
        if (kindHasOptions(f.kind)) {
          const opts = el("div", "app-tw-tr app-tw-sub");
          const input = textInput(f.options.join(", "), (v) => {
            f.options = v.split(",").map((x) => x.trim()).filter((x) => x !== "");
            mark();
          }, "Option A, Option B, …");
          opts.appendChild(row("Options", input));
          list.appendChild(opts);
        }
      });
      form.appendChild(list);
      const adder = el("div", "app-tw-inline");
      const input = textInput("", () => undefined, "e.g. Cost centre");
      const add = btn("＋ Add field", "ltk-mw-btn");
      add.addEventListener("click", () => {
        const v = input.value.trim();
        if (v === "") return;
        t.fields.push({ key: keyFor(v, t.fields.map((x) => x.key)), label: v, kind: "text", options: [], required: false });
        input.value = "";
        mark();
        shell.refresh();
      });
      adder.append(input, add);
      form.appendChild(row("Custom header field", adder, "Extra fields on the initiative header beyond title, org, priorities, roles and period. The charter can bind them."));
    };

    // ---- step 5: Metrics — the RULE only (rework 2026-09-03: metrics live on
    // the initiative — picked from the value driver tree or proposed there)
    const metrics = (form: HTMLElement) => {
      if (t.singleAction) {
        form.appendChild(el("div", "app-board-note", "Single-action templates carry no metrics."));
        return;
      }
      form.appendChild(
        el("div", "app-settings-note", "Metrics are chosen per initiative — from the site's value driver tree, or proposed as initiative-specific and linked into the tree later. The template only sets the rule.")
      );
      const rules: MetricRule[] = ["none", "atLeastOne", "fromTree"];
      const wrapR = el("div", "app-tw-rules");
      for (const r of rules) {
        const lab = el("label", "app-tw-rule" + (t.metricRule === r ? " app-tw-rule-on" : "")) as HTMLLabelElement;
        const rb = el("input") as HTMLInputElement;
        rb.type = "radio";
        rb.name = "metricRule";
        rb.checked = t.metricRule === r;
        rb.addEventListener("change", () => {
          t.metricRule = r;
          mark();
          shell.refresh();
        });
        lab.append(rb, el("span", undefined, METRIC_RULE_LABELS[r]));
        wrapR.appendChild(lab);
      }
      form.appendChild(wrapR);
      if (t.metrics.length > 0) {
        form.appendChild(el("div", "ltk-mw-help", `This template's older metric list (${t.metrics.map((m) => m.name).join(", ")}) no longer seeds initiatives.`));
      }
    };

    // ---- step 6: Initiative board — INLINE designer, the meeting wizard's
    // pattern (Ben, 2026-08-19): the composer's designer mounts inside the
    // step in a .ltk-mw-boardhost (the wizard CSS widens the column), built
    // once and re-attached so board edits survive step navigation.
    let designerDiv: HTMLDivElement | null = null;
    let designerCleanup: (() => void) | null = null;
    const boardStep = (form: HTMLElement) => {
      if (t.singleAction) {
        form.appendChild(el("div", "app-board-note", "Single-action templates have no board."));
        return;
      }
      const hostBox = el("div", "ltk-mw-boardhost");
      form.appendChild(hostBox);
      hostBox.appendChild(
        el("div", "ltk-mw-help", "The cards every initiative on this template starts with. Lay them out on the left; tag each with its stage and whether it is mandatory in the pane on the right (the charter always is).")
      );
      // designer left · stage/mandatory pane right (Ben, 2026-08-20: a
      // bottom table squeezed the board)
      const split = el("div", "app-tw-boardsplit");
      hostBox.appendChild(split);
      const designerCol = el("div", "app-tw-boardsplit-main");
      split.appendChild(designerCol);
      const pane = el("div", "app-tw-boardsplit-pane");
      pane.appendChild(el("div", "app-tw-preview-h", "Stage & mandatory"));
      split.appendChild(pane);
      const slotsBox = el("div", "app-tw-slots");
      pane.appendChild(slotsBox);
      paneBox = slotsBox;
      if (designerDiv) {
        designerCol.appendChild(designerDiv);
      } else {
        designerDiv = document.createElement("div");
        designerDiv.className = "app-wizard-designer";
        designerCol.appendChild(designerDiv);
        void (async () => {
          if (t.boardId === "") {
            if (t.name.trim() === "") {
              designerDiv!.appendChild(el("div", "app-board-note", "Name the template (step 1) first — the board is created under that name."));
              designerDiv = null;
              return;
            }
            const note = el("div", "app-board-note", "Creating the template board…");
            designerDiv!.appendChild(note);
            try {
              const boardId = await ensureTemplateBoard(t);
              await saveTemplate({ ...t, boardId }); // the board id must survive an abandoned wizard
              t.boardId = boardId;
              saved = JSON.stringify(t);
              mark();
            } catch (e) {
              note.textContent = `The template board could not be made: ${e instanceof Error ? e.message : String(e)}. Go to another step and come back to try again.`;
              designerDiv = null; // built afresh at the next visit
              return;
            }
            note.remove();
          }
          const stop = showLoading(designerDiv!);
          try {
            const { mountDesigner } = await import("../screens/composer");
            designerCleanup = await mountDesigner(designerDiv!, t.boardId, board);
          } finally {
            stop();
          }
          await refreshSlotCounts();
          paintSlotsInto(slotsBox);
        })();
      }
      paintSlotsInto(slotsBox);
    };

    function paintSlotsInto(slotsBox: HTMLElement) {
      clear(slotsBox);
      const manifest = board.manifest;
      if (!manifest) return; // the designer is still reading the board
      if (manifest.slots.length === 0) {
        slotsBox.appendChild(el("div", "ltk-mw-help", "The board is empty — add cards above."));
        return;
      }
      const stageOpts = [{ value: "", label: "Every stage" }, ...t.stages.map((st) => ({ value: st.id, label: st.name || st.id }))];
      for (const slot of manifest.slots) {
        const f = slotFlags(slot.settings);
        const cardBox = el("div", "app-tw-slotcard");
        cardBox.appendChild(el("div", "app-tw-slotcard-title", slot.title || cardLabel(slot.cardType)));
        cardBox.appendChild(el("div", "ltk-mw-help", cardLabel(slot.cardType)));
        cardBox.appendChild(
          selectInput(f.stage, stageOpts, (v) => {
            slot.settings = withSlotFlags(slot.settings, { ...slotFlags(slot.settings), stage: v });
            void board.save!().then(refreshSlotCounts);
          })
        );
        const isCharter = slot.cardType === "CanvasCard" && manifest.slots.filter((x) => x.cardType === "CanvasCard").indexOf(slot) === 0;
        const md = el("div", "app-tw-inline");
        const mdLabel = el("span", "ltk-mw-help", isCharter ? "charter — always" : f.mandatory ? "undeletable" : "optional");
        md.append(
          toggle(f.mandatory || isCharter, (v) => {
            slot.settings = withSlotFlags(slot.settings, { ...slotFlags(slot.settings), mandatory: v });
            if (!isCharter) mdLabel.textContent = v ? "undeletable" : "optional";
            void board.save!();
          }, isCharter ? "The charter is always mandatory" : ""),
          mdLabel
        );
        if (isCharter) (md.firstChild as HTMLButtonElement).disabled = true;
        cardBox.appendChild(md);
        slotsBox.appendChild(cardBox);
      }
    }

    // ---- step 7: Review ----------------------------------------------------------------
    const review = (form: HTMLElement) => {
      const errs = validateTemplate(t);
      const stepFor = (e: string): string =>
        /name is needed/.test(e) ? "basics" : /stage|gate|approver/i.test(e) ? "stages" : /metric/i.test(e) ? "metrics" : /board/i.test(e) ? "board" : "basics";
      if (errs.length > 0) {
        const box = el("div", "app-tw-errors");
        box.appendChild(el("div", "app-tw-errors-h", "Save is blocked until these are resolved:"));
        for (const e of errs) {
          const line = btn(`• ${e} — fix ›`, "app-tw-errlink");
          line.addEventListener("click", () => shell.goTo(stepFor(e)));
          box.appendChild(line);
        }
        form.appendChild(box);
      }
      const add = (label: string, value: string, stepKey?: string) => {
        if (value === "") return;
        const r = el("div", "app-tw-review-row");
        r.append(el("span", "app-tw-review-k", label), el("span", "app-tw-review-v", value));
        if (stepKey) {
          r.classList.add("app-tw-review-link");
          r.title = "Edit";
          r.addEventListener("click", () => shell.goTo(stepKey));
        }
        form.appendChild(r);
      };
      add("Name", t.name, "basics");
      add("Method", t.method + (t.singleAction ? " · single action" : ""), "basics");
      add("Description", t.description, "basics");
      if (!t.singleAction) {
        const gatedCount = t.stages.filter((s) => s.gate.enabled).length + (t.completeGate.enabled ? 1 : 0);
        add("Stages", `${t.stages.length} · ${gatedCount} gated — ` + stepperChips(t).map((c) => `${c.gated ? "⚑ " : ""}${c.label}`).join(" › "), "stages");
        add("Metrics rule", METRIC_RULE_LABELS[t.metricRule], "metrics");
      }
      add("Roles", activeRoles(t).map((r) => r.label + (r.multi ? " (several)" : "")).join(" · ") + (t.roles.some((r) => r.hidden) ? ` · hidden: ${t.roles.filter((r) => r.hidden).map((r) => r.label).join(", ")}` : ""), "roles");
      add("Fields", t.fields.length === 0 ? "none" : t.fields.map((f) => `${f.label} (${fieldKindLabel(f.kind)}${f.required ? ", required" : ""})`).join(" · "), "fields");
      add("Board", t.singleAction ? "none" : t.boardId !== "" ? `laid out (${Object.values(slotCountByStage).reduce((a, b) => a + b, 0)} cards)` : "not yet", "board");
      add("Company", t.company || "all", "basics");
      add("Sites", templateSitesWords(t.sites), "basics");
      add("Availability", t.active ? "active" : "retired", "basics");
      form.appendChild(amberNote());
    };

    await refreshSlotCounts();
    if (dead) return;
    const shell = createWizardShell({
      host,
      title: isNew ? "New initiative template" : `Edit template — ${t.name}`,
      theme: appTheme(),
      steps: [
        { key: "basics", label: "Basics", description: "What this template is and when to use it.", render: basics },
        { key: "roles", label: "Roles", description: "Who holds what on an initiative — the gates in the next step pick their approvers from here.", render: roles },
        { key: "stages", label: "Stages & gates", description: "The path an initiative walks, and who signs off at each boundary.", render: stages },
        { key: "fields", label: "Fields", description: "Extra header fields the initiative carries.", render: fields },
        { key: "metrics", label: "Metrics", description: "What the template asks of an initiative's metrics.", render: metrics },
        { key: "board", label: "Initiative board", description: "The cards an initiative starts with, tagged by stage.", render: boardStep },
        { key: "review", label: "Review", description: "Check, then save.", render: review },
      ],
      finalLabel: isNew ? "Create template" : "Save template",
      onFinal: () => {
        void trySave().then((ok) => {
          if (ok) window.location.hash = "#/settings/improvement";
        });
      },
    });
    cleanups.push(() => shell.destroy());
    cleanups.push(() => designerCleanup?.());

    // leaving by any road (✕, the top bar, the browser's Back) asks
    setLeaveGuard(async () => {
      (document.activeElement as HTMLElement | null)?.blur(); // a box still being typed in counts
      if (!dirty()) return true;
      const choice = await promptUnsaved();
      return choice === "discard" || (choice === "save" && (await trySave()));
    });
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty()) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    cleanups.push(() => {
      setLeaveGuard(null);
      window.removeEventListener("beforeunload", onBeforeUnload);
      saveBar.remove();
    });
  })().catch((err) => {
    stopLoading();
    host.appendChild(el("div", "app-board-note", `Template wizard could not load: ${err instanceof Error ? err.message : String(err)}`));
  });

  return () => {
    dead = true;
    for (const fn of cleanups) fn();
    host.remove();
  };
}

// ---- Settings → Improvement: the templates list ----------------------------------

export async function renderImprovementSettings(body: HTMLElement, isSuper: boolean): Promise<void> {
  clear(body);

  // the templates lead (Ben, 2026-10-08): the list everyone uses comes
  // first; the app-level lists (methods, standard fields, health-check
  // questions) follow it, gathered here and appended at the end
  // the explanation is the section's own note, under its heading (Ben,
  // 2026-10-08), not a loose line in a card of its own above
  const templatesHead = settingsSection(
    "Initiative templates",
    "Initiative templates are the gate on everything in Improvement — method, stages and gates, roles, fields, mandatory metrics and the board an initiative starts from. Super admins author them; everyone picks from them when creating an initiative."
  );
  templatesHead.classList.add("app-tw-templates-h");
  body.appendChild(templatesHead);
  const listsHost = document.createDocumentFragment();

  // ---- app-level lists: methods + standard roles (Ben, 2026-08-19) ----
  const imp = parseImprovementSettings(await improvementSettingsJson());
  // each press is laid over the settings as they stand: the Value drivers
  // tab, and another super admin, write the same value
  const press = savedPress<ImprovementSettings>({
    key: "improvement-settings",
    held: imp,
    fresh: async () => parseImprovementSettings(await improvementSettingsNow()),
    write: async (v) => {
      // the dialogs keep the due-date settings for a minute: forget that
      // copy now and again as the write lands
      dropRescheduleSettings();
      await saveImprovementSettingsJson(serializeImprovementSettings(v)).finally(dropRescheduleSettings);
    },
    paint: () => undefined, // each list below draws itself
  });
  const section = (title: string, note: string): HTMLElement => {
    const box = el("div", "app-pr-section");
    box.appendChild(el("h3", "app-pr-h3", title));
    box.appendChild(el("div", "app-settings-note", note));
    listsHost.appendChild(box);
    return box;
  };
  if (isSuper) {
    const mBox = section("Methods", "The problem-solving / project methods templates classify under — tracked even as templates change and version. Drag to reorder; the order is the picker's order.");
    const chips = el("div", "app-tw-methods");
    const paintMethods = () => {
      clear(chips);
      const order = imp.methods.slice();
      order.forEach((m, i) => {
        const rowEl = el("div", "app-tw-method");
        const handle = el("span", "app-drag-handle app-tw-method-handle", "⠿");
        handle.title = "Drag to reorder";
        rowEl.appendChild(handle);
        rowEl.appendChild(el("span", "app-tw-method-name", m));
        draggableRow(rowEl, handle, "imp-methods", i, order, () => void press("the order of the methods", (h) => (h.methods = order), false, paintMethods));
        const x = el("button", "app-org-x", "\u00d7") as HTMLButtonElement;
        x.type = "button";
        x.title = "Remove (existing templates keep their method)";
        x.addEventListener("click", () => {
          void confirmRemoval(`the method “${m}”`, "Templates that use it keep the name; the picker loses it. This saves straight away.").then((ok) => {
            if (ok) void press(`removing the method “${m}”`, (h) => (h.methods = h.methods.filter((x) => x !== m)), false, paintMethods);
          });
        });
        rowEl.appendChild(x);
        chips.appendChild(rowEl);
      });
      // the org editor's adder shape: input + ＋
      const addRow = el("div", "app-org-row");
      const input = el("input", "app-input") as HTMLInputElement;
      input.placeholder = "Add method";
      const commit = () => {
        const v = input.value.trim();
        if (v === "" || imp.methods.includes(v)) return;
        input.value = "";
        void press(`the method “${v}”`, (h) => void h.methods.push(v), false, paintMethods);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") commit();
      });
      const add = el("button", "app-btn", "\uFF0B") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", commit);
      addRow.append(input, add);
      chips.appendChild(addRow);
    };
    paintMethods();
    mBox.appendChild(chips);

    // ---- problem categories (cards proposal 2026-12-15, piece 3): one
    // list for the company; its editor is the problems' own, loaded here
    const pcBox = section("Problem categories", "One list for the whole company. A category that problems carry is retired, never deleted.");
    void import("../problems/categoriesSettings").then((m) => m.mountProblemCategories(pcBox, imp, press));

    // ---- due-date moves (Ben, 2026-11-16): who is asked why, and the
    // organisation's reasons — one list for every site, so moves compare
    const dBox = section(
      "Due date changes",
      "Every move of an action's due date is kept on the action. When the date moves LATER the person moving it is asked why — in the action's dialog and on the Gantt alike; an earlier date is recorded without a question. The reasons below are offered to everyone, with “Other” (which needs a note) always last. Past moves keep the wording they were given."
    );
    const polSel = el("select", "app-input app-tw-movepol") as HTMLSelectElement;
    for (const [v, l] of [["initiatives", "Initiative actions only"], ["all", "All actions"]] as const) {
      const o = el("option", undefined, l) as HTMLOptionElement;
      o.value = v;
      polSel.appendChild(o);
    }
    const paintPolicy = () => (polSel.value = imp.reschedule.policy);
    paintPolicy();
    polSel.addEventListener("change", () => {
      const to = polSel.value === "all" ? "all" : "initiatives";
      void press("who is asked for a reason", (h) => (h.reschedule.policy = to), true, paintPolicy);
    });
    dBox.appendChild(field("Ask for a reason on", polSel, "Initiative actions only: actions on rituals and boards move without a question. All actions: every action with a due date asks."));
    const reasonList = el("div", "app-tw-methods");
    const taken = (name: string, except: number): boolean =>
      name.toLowerCase() === OTHER_REASON.toLowerCase() || imp.reschedule.reasons.some((r, ri) => ri !== except && r.toLowerCase() === name.toLowerCase());
    const paintReasons = () => {
      clear(reasonList);
      const order = imp.reschedule.reasons.slice();
      order.forEach((r, i) => {
        const rowEl = el("div", "app-tw-method");
        const handle = el("span", "app-drag-handle app-tw-method-handle", "⠿");
        handle.title = "Drag to reorder";
        rowEl.appendChild(handle);
        rowEl.appendChild(el("span", "app-tw-method-name", r));
        draggableRow(rowEl, handle, "imp-move-reasons", i, order, () => void press("the order of the reasons", (h) => (h.reschedule.reasons = order), false, paintReasons));
        const edit = el("button", "app-org-edit", "\u270e") as HTMLButtonElement;
        edit.type = "button";
        edit.title = "Rename (past moves keep the old wording)";
        edit.addEventListener("click", () => {
          void promptText({ title: "Rename reason", initial: r, confirmLabel: "Rename" }).then((v) => {
            const name = (v ?? "").trim();
            if (name === "" || name === r || taken(name, i)) return;
            void press(`the reason “${name}”`, (h) => (h.reschedule.reasons = h.reschedule.reasons.map((x) => (x === r ? name : x))), false, paintReasons);
          });
        });
        rowEl.appendChild(edit);
        const x = el("button", "app-org-x", "\u00d7") as HTMLButtonElement;
        x.type = "button";
        x.title = "Remove (past moves keep the reason)";
        x.addEventListener("click", () => {
          void confirmRemoval(`the reason “${r}”`, "It leaves the list people choose from; moves already recorded keep it. This saves straight away.").then((ok) => {
            if (ok) void press(`removing the reason “${r}”`, (h) => (h.reschedule.reasons = h.reschedule.reasons.filter((x) => x !== r)), false, paintReasons);
          });
        });
        rowEl.appendChild(x);
        reasonList.appendChild(rowEl);
      });
      // "Other" is the prompt's own: shown so the list reads as people see it
      const other = el("div", "app-tw-method app-tw-method-fixed");
      other.appendChild(el("span", "app-tw-method-name", OTHER_REASON));
      other.appendChild(el("span", "app-settings-note", "Always offered · needs a note"));
      reasonList.appendChild(other);
      const addRow = el("div", "app-org-row");
      const input = el("input", "app-input") as HTMLInputElement;
      input.placeholder = "Add reason";
      input.maxLength = 60;
      const commit = () => {
        const v = input.value.trim();
        if (v === "" || taken(v, -1)) return;
        input.value = "";
        void press(`the reason “${v}”`, (h) => (h.reschedule.reasons = cleanReasons([...h.reschedule.reasons, v])), false, paintReasons);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") commit();
      });
      const add = el("button", "app-btn", "\uFF0B") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", commit);
      addRow.append(input, add);
      reasonList.appendChild(addRow);
    };
    paintReasons();
    dBox.appendChild(reasonList);

    const rBox = section(
      "Standard roles",
      "Company-wide roles beyond the built-in five — e.g. a Finance lead who does financial approvals. Under each role, WHO FILLS IT AT EACH SITE: when an initiative's approval step names the role, any of that site's people can complete it."
    );
    const [treeRaw, roster] = await Promise.all([orgJson(), listPeople()]);
    const siteNames = parseOrgTree(treeRaw).map((x) => x.site);
    const roleList = el("div", "app-tw-methods");
    /** One change of one role, found by its key. */
    const changeRole = (what: string, key: string, change: (r: ImprovementSettings["standardRoles"][number]) => void, shown = false) =>
      void press(what, (h) => h.standardRoles.filter((r) => r.key === key).forEach(change), shown, paintRoles);
    const paintRoles = () => {
      clear(roleList);
      imp.standardRoles.forEach((r) => {
        // the org editor's vocabulary: a dept-style card, pencil rename,
        // owner-style person chips per site
        const card = el("div", "app-dept-card");
        const head = el("div", "app-dept-head");
        head.appendChild(el("span", "app-dept-name", r.label));
        const edit = el("button", "app-org-edit", "\u270e") as HTMLButtonElement;
        edit.type = "button";
        edit.title = "Rename role";
        edit.addEventListener("click", () => {
          void promptText({ title: "Rename role", initial: r.label, confirmLabel: "Rename" }).then((v) => {
            const name = (v ?? "").trim();
            if (name === "" || name === r.label) return;
            changeRole(`the role “${name}”`, r.key, (x) => (x.label = name));
          });
        });
        head.appendChild(edit);
        const tcSel = el("select", "app-input app-tw-role-tc") as HTMLSelectElement;
        for (const [v, l] of [["off", "Time commitment not asked"], ["on", "Time commitment asked"]] as const) {
          const o = el("option", undefined, l) as HTMLOptionElement;
          o.value = v;
          tcSel.appendChild(o);
        }
        tcSel.value = r.timeCommitment ? "on" : "off";
        tcSel.addEventListener("change", () => {
          const on = tcSel.value === "on";
          changeRole(`the time commitment of “${r.label}”`, r.key, (x) => (x.timeCommitment = on), true);
        });
        head.appendChild(tcSel);
        const x = el("button", "app-org-x", "\u00d7") as HTMLButtonElement;
        x.type = "button";
        x.title = "Remove (templates that already added it keep it)";
        x.addEventListener("click", () => {
          void confirmRemoval(`the standard role “${r.label}”`, "Every initiative carries this role; its holders stay on their initiatives but the role leaves the list. This saves straight away.").then((ok) => {
            if (ok) void press(`removing the role “${r.label}”`, (h) => (h.standardRoles = h.standardRoles.filter((x) => x.key !== r.key)), false, paintRoles);
          });
        });
        head.appendChild(x);
        card.appendChild(head);
        // who fills the role at each site — the approval pool (any may act)
        for (const site of siteNames) {
          const rowEl = el("div", "app-area-row");
          rowEl.appendChild(el("span", "app-area-name", site));
          const list = r.people[site] ?? [];
          list.forEach((pers) => {
            const chip = el("button", "app-owner", pers.who) as HTMLButtonElement;
            chip.type = "button";
            chip.title = `${pers.who} fills ${r.label} at ${site} — click to remove`;
            chip.addEventListener("click", () => {
              changeRole(`taking ${pers.who} off “${r.label}” at ${site}`, r.key, (x) => {
                const left = (x.people[site] ?? []).filter((p) => p.whoId !== pers.whoId);
                if (left.length > 0) x.people[site] = left;
                else delete x.people[site];
              });
            });
            rowEl.appendChild(chip);
          });
          const add = el("button", "app-owner app-owner-none", "\uFF0B Person") as HTMLButtonElement;
          add.type = "button";
          add.title = `Add someone who fills ${r.label} at ${site}`;
          add.addEventListener("click", () => {
            void pickOwner(body, roster, null).then((res) => {
              if (res === null || res === "clear") return;
              if ((r.people[site] ?? []).some((p) => p.whoId === res.whoId)) return;
              changeRole(`${res.who} as “${r.label}” at ${site}`, r.key, (x) => {
                x.people[site] = [...(x.people[site] ?? []).filter((p) => p.whoId !== res.whoId), { whoId: res.whoId, who: res.who }];
              });
            });
          });
          rowEl.appendChild(add);
          card.appendChild(rowEl);
        }
        if (siteNames.length === 0) card.appendChild(el("div", "app-settings-note", "No sites yet — add them under Organisation."));
        roleList.appendChild(card);
      });
      const addRow = el("div", "app-org-row");
      const input = el("input", "app-input") as HTMLInputElement;
      input.placeholder = "Add standard role (e.g. Finance lead)";
      const commit = () => {
        const v = input.value.trim();
        if (v === "") return;
        input.value = "";
        void press(`the role “${v}”`, (h) => void h.standardRoles.push({ key: keyFor(v, [...h.standardRoles.map((x) => x.key), "sponsor", "owner", "lead", "team", "support"]), label: v, standard: true, multi: true, timeCommitment: false, people: {} }), false, paintRoles);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") commit();
      });
      const add = el("button", "app-btn", "\uFF0B") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", commit);
      addRow.append(input, add);
      roleList.appendChild(addRow);
    };
    paintRoles();
    rBox.appendChild(roleList);

    const fBox = section("Standard fields", "Header fields EVERY initiative carries, whichever template it uses — the counterpart of standard roles. Templates add their own fields on top.");
    const KIND_OPTS = FIELD_KINDS;
    const fieldList = el("div", "app-tw-methods");
    const changeField = (f: { key: string; label: string }, change: (x: ImprovementSettings["standardFields"][number]) => void, shown = false) =>
      void press(`the field “${f.label}”`, (h) => h.standardFields.filter((x) => x.key === f.key).forEach(change), shown, paintFields);
    const paintFields = () => {
      clear(fieldList);
      imp.standardFields.forEach((f) => {
        const rowEl = el("div", "app-tw-method");
        rowEl.appendChild(el("span", "app-tw-method-name", f.label));
        const kind = el("select", "app-input app-tw-role-tc") as HTMLSelectElement;
        for (const k of KIND_OPTS) {
          const o = el("option", undefined, k.label) as HTMLOptionElement;
          o.value = k.value;
          kind.appendChild(o);
        }
        kind.value = f.kind;
        kind.addEventListener("change", () => {
          const to = kind.value as FieldKind;
          changeField(f, (x) => (x.kind = to));
        });
        rowEl.appendChild(kind);
        if (kindHasOptions(f.kind)) {
          const opts = el("input", "app-input app-tw-stdfield-opts") as HTMLInputElement;
          opts.value = f.options.join(", ");
          opts.placeholder = "Option A, Option B";
          opts.addEventListener("change", () => {
            const to = opts.value.split(",").map((x) => x.trim()).filter((x) => x !== "");
            changeField(f, (x) => (x.options = to), true);
          });
          rowEl.appendChild(opts);
        }
        const req = el("select", "app-input app-tw-role-tc") as HTMLSelectElement;
        for (const [v, l] of [["no", "Optional"], ["yes", "Required"]] as const) {
          const o = el("option", undefined, l) as HTMLOptionElement;
          o.value = v;
          req.appendChild(o);
        }
        req.value = f.required ? "yes" : "no";
        req.addEventListener("change", () => {
          const to = req.value === "yes";
          changeField(f, (x) => (x.required = to), true);
        });
        rowEl.appendChild(req);
        const x = el("button", "app-org-x", "\u00d7") as HTMLButtonElement;
        x.type = "button";
        x.title = "Remove (existing initiatives keep their values)";
        x.addEventListener("click", () => {
          void confirmRemoval(`the standard field “${f.label}”`, "Every initiative's header loses this field. This saves straight away.").then((ok) => {
            if (!ok) return;
            void press(`removing the field “${f.label}”`, (h) => {
              h.standardFields = h.standardFields.filter((x) => x.key !== f.key);
              // a built-in is seeded on read: remember the removal
              if (isBuiltinField(f.key) && !h.hiddenBuiltins.includes(f.key)) h.hiddenBuiltins.push(f.key);
            }, false, paintFields);
          });
        });
        rowEl.appendChild(x);
        fieldList.appendChild(rowEl);
      });
      // the built-ins a site removed — one link brings each back
      for (const b of BUILTIN_STANDARD_FIELDS) {
        if (!imp.hiddenBuiltins.includes(b.key)) continue;
        const restore = el("button", "app-link", `Restore the built-in “${b.label}” field`) as HTMLButtonElement;
        restore.type = "button";
        restore.addEventListener("click", () => {
          void press(`the field “${b.label}”`, (h) => {
            h.hiddenBuiltins = h.hiddenBuiltins.filter((k) => k !== b.key);
            h.standardFields = withBuiltinFields(h.standardFields, h.hiddenBuiltins);
          }, false, paintFields);
        });
        fieldList.appendChild(restore);
      }
      const addRow = el("div", "app-org-row");
      const input = el("input", "app-input") as HTMLInputElement;
      input.placeholder = "Add standard field (e.g. Cost centre)";
      const commit = () => {
        const v = input.value.trim();
        if (v === "") return;
        input.value = "";
        void press(`the field “${v}”`, (h) => void h.standardFields.push({ key: keyFor(v, h.standardFields.map((x) => x.key)), label: v, kind: "text", options: [], required: false }), false, paintFields);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") commit();
      });
      const add = el("button", "app-btn", "\uFF0B") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", commit);
      addRow.append(input, add);
      fieldList.appendChild(addRow);
    };
    paintFields();
    fBox.appendChild(fieldList);

  }
  const all = await listTemplates();
  // every initiative, for the per-template counts and the delete guard
  const initiatives = await listInitiatives().catch(() => []);
  const usesOf = (templateId: string) => initiatives.filter((i) => i.templateId === templateId);
  // retired last (design 1.1)
  const templates = [...all.filter((t) => t.active), ...all.filter((t) => !t.active)];
  const list = el("div", "app-tw-list");
  if (templates.length === 0) list.appendChild(el("div", "app-settings-note", "No templates yet."));
  for (const t of templates) {
    const card = el("div", "app-tw-card" + (t.active ? "" : " app-tw-card-off"));
    const head = el("div", "app-tw-card-head");
    head.appendChild(el("span", "app-tw-card-name", t.name || "(unnamed)"));
    head.appendChild(el("span", "app-tw-card-method" + (t.singleAction ? " app-tw-card-method-single" : ""), t.method + (t.singleAction ? " · no board" : "")));
    if (!t.active) head.appendChild(el("span", "app-status-badge", "Retired"));
    head.appendChild(el("span", "app-bar-gap"));
    if (isSuper) {
      const edit = el("a", "app-btn", "Edit") as HTMLAnchorElement;
      edit.href = `#/template/${encodeURIComponent(t.id)}`;
      head.appendChild(edit);
      const more = el("button", "app-btn app-cp-more", "⋮") as HTMLButtonElement;
      more.type = "button";
      more.addEventListener("click", () => {
        const entries: MenuEntry[] = [];
        const item = (label: string, run: () => void, disabled = false) => {
          entries.push({ label, run, disabled });
        };
        item("Duplicate", () => {
          const copy: InitiativeTemplate = { ...t, rowId: undefined, id: newId("tpl"), name: `${t.name} (copy)`, boardId: "", order: all.length + 1 };
          const put = async () => {
            await saveTemplate(copy);
            window.location.hash = `#/template/${encodeURIComponent(copy.id)}`;
          };
          void guardSave(`template|${copy.id}`, `the copy of “${t.name}”`, put(), put, true);
        });
        item(t.active ? "Retire" : "Restore", () => {
          const next = { ...t, active: !t.active };
          const put = () => saveTemplate(next).then(() => renderImprovementSettings(body, isSuper));
          void guardSave(`template|${t.id}`, `${next.active ? "restoring" : "retiring"} “${t.name}”`, put(), put, true);
        });
        item("Delete", () => {
          // refused while any initiative, of any status, was cloned from
          // it (Ben, 2026-10-19): their boards came from this layout
          const uses = usesOf(t.id);
          if (uses.length > 0) {
            void promptConfirm({ title: `${t.name} cannot be deleted`, note: `${uses.length} initiative${uses.length === 1 ? " was" : "s were"} created from it. Retire the template instead — nothing new can pick it, and the initiatives keep running.`, confirmLabel: "OK" });
            return;
          }
          void promptConfirm({ title: `Delete ${t.name}?`, note: "No initiative uses it. Its template board stays as a project board you can remove from Rituals.", confirmLabel: "Delete", danger: true }).then(async (yes) => {
            const rowId = t.rowId;
            if (!yes || !rowId) return;
            const put = () => deleteTemplate(rowId).then(() => renderImprovementSettings(body, isSuper));
            void guardSave(`template|${t.id}`, `deleting “${t.name}”`, put(), put, true);
          });
        });
        const menu = openMenu(more, entries);
      });
      head.appendChild(more);
    }
    card.appendChild(head);
    const strip = el("div", "app-tw-stepper app-tw-stepper-small");
    if (t.singleAction) strip.appendChild(el("span", "ltk-mw-help", "Header + actions, no stages"));
    else
      for (const c of stepperChips(t)) {
        const chip = el("span", "app-tw-step" + (c.pdca === null ? " app-tw-step-complete" : ""), `${c.gated ? "⚑ " : ""}${c.label}`);
        if (c.pdca !== null) {
          chip.style.color = PDCA_TOKENS[c.pdca].fg;
          chip.style.background = PDCA_TOKENS[c.pdca].bg;
        }
        strip.appendChild(chip);
      }
    card.appendChild(strip);
    card.appendChild(
      el(
        "div",
        "app-settings-note",
        [t.singleAction ? "no stages" : `${t.stages.length} stages`, `${activeRoles(t).length} roles`, METRIC_RULE_LABELS[t.metricRule].split(" — ")[0].toLowerCase(), t.boardId !== "" ? "board laid out" : "no board yet", t.company ? t.company : "all companies", ...(t.sites.length > 0 ? [templateSitesWords(t.sites)] : []), (() => {
          const u = usesOf(t.id);
          const active = u.filter((i) => i.status === "active").length;
          return u.length === 0 ? "no initiatives use this" : `${active} active initiative${active === 1 ? "" : "s"}${u.length > active ? ` (${u.length} in all)` : ""}`;
        })()].join(" · ")
      )
    );
    list.appendChild(card);
  }
  body.appendChild(list);
  if (isSuper) {
    const add = el("a", "app-btn app-btn-primary", "＋ New template") as HTMLAnchorElement;
    add.href = "#/template/new";
    body.appendChild(add);
    body.appendChild(listsHost); // methods · standard fields · health-check questions
  }
}

// the chip primitive is reused by the list and the wizard
export { pdcaChip };
