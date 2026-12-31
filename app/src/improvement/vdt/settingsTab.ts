// Settings → Value drivers (P9b, spec §3.2 / §3.5): the site's tree with
// the node editor beside it. Structure is configuration — superadmin,
// with the site's finance lead. Formula authoring: the input takes
// child NAMES (autocompleted from a popover), stored as {id} chips so a
// rename never breaks a formula; the rendered chip line, the live
// "= value ✓ resolves · children n of m used" and the error sentences
// sit directly beneath.

import { el, clear } from "../../../../shared/ui/dom";
import { settingsSection } from "../../settingsSection";
import { currentViewer } from "../../runtime";
import { guardSave, promptConfirm, promptUnsaved } from "../../prompts";
import { savedPress } from "../../savedPress";
import type { DirtyCtx } from "../../screens/settings";
import { improvementSettingsJson, improvementSettingsNow, orgJson, saveImprovementSettingsJson } from "../../store/config";
import { viewerPerson } from "../../store/people";
import { parseOrgTree } from "../../../../shared/schema/meeting";
import { nowIso } from "../../../../shared/schema/id";
import { deleteDriverTree, listDrivers, saveDriver } from "../../store/valueDrivers";
import { usesOfDrivers, usesWords } from "./driverUses";
import { allSiteProcessRoots, listProcessNodes } from "../../store/processes";
import { NO_PROCESS_FILTER, ProcessFilter, buildProcessTree, matchesProcessFilter } from "../../processes/model";
import { mountProcessFilterBar, mountProcessPicker } from "../../../../shared/ui/processPicker";
import { ImprovementSettings, parseImprovementSettings, serializeImprovementSettings } from "../templateModel";
import {
  AGGREGATE_LABELS,
  AGGREGATES,
  CADENCE_LABELS,
  CADENCES,
  DriverNode,
  childrenOf,
  formatValue,
  formulaChildren,
  newNode,
  SERIES } from "./model";
import { renderOptionsEditor } from "../optionsEditor";
import { editOptions, EditOption, optionsUnset, savedOptions, starterOptions } from "../optionsModel";
import { optionsWithIdentity } from "../../../../shared/schema/optionReadings";
import { newId } from "../../../../shared/schema/id";
import { checkFormula, computeTree } from "./formula";
import { renderTree, TreeHandle } from "./tree";

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

/** Stored {id} → typed names, for the input. */
function formulaToNames(src: string, nodes: DriverNode[]): string {
  const by = new Map(nodes.map((n) => [n.id, n.name]));
  return src.replace(/\{([^}]+)\}/g, (_, id: string) => by.get(id.trim()) ?? "?");
}

/** Typed names → stored {id}: longest child names first so "Volume" never
 *  eats "Saleable volume". Unknown names are left as typed (the check
 *  then names them). */
function formulaFromNames(text: string, kids: DriverNode[]): string {
  let out = text;
  const sorted = [...kids].filter((k) => k.name.trim() !== "").sort((a, b) => b.name.length - a.name.length);
  for (const k of sorted) {
    const esc = k.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(esc, "gi"), `{${k.id}}`);
  }
  return out;
}

/** The site and the driver last open here, for this sitting: Discard
 *  draws the tab again, and the person stays where they were. */
let lastAt: { site: string; driver: string | null } = { site: "", driver: null };

export async function renderValueDriversSettings(body: HTMLElement, ctx: DirtyCtx): Promise<void> {
  clear(body);
  const viewer = currentViewer();
  const [treeRaw, impRaw, me, processNodes, siteRoots] = await Promise.all([orgJson(), improvementSettingsJson(), viewer ? viewerPerson(viewer.objectId).catch(() => null) : Promise.resolve(null), listProcessNodes().catch(() => []), allSiteProcessRoots().catch(() => ({}) as Record<string, string>)]);
  const sites = parseOrgTree(treeRaw).map((s) => s.site);
  // the process model (term-store-proposal §6): a Process on each driver,
  // and a by-process filter that dims the rest of the tree
  const processTree = buildProcessTree(processNodes);
  // "This site" or "Across sites" — a central pick holds when the site changes (decision 7)
  let processFilter: ProcessFilter = NO_PROCESS_FILTER;
  const dimSet = (): Set<string> => new Set(processFilter.value === "" ? [] : nodes.filter((n) => !matchesProcessFilter(processTree, n.processNodeId, processFilter)).map((n) => n.id));
  const imp = parseImprovementSettings(impRaw);
  let site = sites.includes(lastAt.site) ? lastAt.site : sites.includes(me?.site ?? "") ? (me?.site ?? "") : (sites[0] ?? "");
  const actor = { whoId: viewer?.objectId ?? "", who: me?.who ?? viewer?.name ?? "" };

  body.appendChild(settingsSection("Value drivers"));
  body.appendChild(
    el("div", "app-settings-note", "The site's value driver tree — top-level measures at the left, the drivers that move them to the right. Structure changes rarely; values live on the hub's Value drivers tab.")
  );

  // ---- site + permission row ----
  const top = el("div", "app-settings-row app-vd-toprow");
  const siteSel = el("select", "app-input app-vd-sitesel") as HTMLSelectElement;
  for (const s of sites) {
    const o = el("option", "", s) as HTMLOptionElement;
    o.value = s;
    if (s === site) o.selected = true;
    siteSel.appendChild(o);
  }
  top.append(el("span", "app-field-label", "Site"), siteSel);
  top.appendChild(el("span", "app-bar-gap"));
  const roleSel = el("select", "app-input") as HTMLSelectElement;
  const none = el("option", "", "Superadmins only") as HTMLOptionElement;
  none.value = "";
  roleSel.appendChild(none);
  for (const r of imp.standardRoles) {
    const o = el("option", "", r.label) as HTMLOptionElement;
    o.value = r.key;
    if (r.key === imp.vdtEditorRole) o.selected = true;
    roleSel.appendChild(o);
  }
  roleSel.title = "Whose site fillers may edit values and adopt a forecast, besides superadmins";
  const pressRole = savedPress<ImprovementSettings>({
    key: "improvement-settings",
    held: imp,
    fresh: async () => parseImprovementSettings(await improvementSettingsNow()),
    write: (v) => saveImprovementSettingsJson(serializeImprovementSettings(v)),
    paint: () => (roleSel.value = imp.vdtEditorRole),
  });
  roleSel.addEventListener("change", () => {
    const to = roleSel.value;
    void pressRole("who may edit values", (v) => (v.vdtEditorRole = to));
  });
  top.append(el("span", "app-field-label", "Edit values / adopt"), roleSel);
  const procFilterHost = el("span", "app-vd-procfilter");
  const paintProcFilter = () => {
    clear(procFilterHost);
    // the cascading picker (Ben, 2026-10-12), dimming the drivers outside
    // the pick — the site's own tree, or a central process across sites
    const host = el("span", "app-vd-procpick-filter");
    const bar = mountProcessFilterBar(host, {
      tree: processTree,
      siteRoots,
      site,
      filter: processFilter,
      selectClass: "app-input",
      onChange: (f) => {
        processFilter = f;
        paintTree(); // the driver being edited beside it stays as it is
      },
    });
    if (!bar) {
      processFilter = { ...processFilter, value: "" };
      return;
    }
    procFilterHost.append(el("span", "app-field-label", "Process"), host);
  };
  paintProcFilter();
  top.append(el("span", "app-bar-gap"), procFilterHost);
  body.appendChild(top);

  // ---- tree + rail ----
  const split = el("div", "app-vd-split");
  const treeHost = el("div", "app-vd-treehost");
  const rail = el("div", "app-vd-rail");
  split.append(treeHost, rail);
  body.appendChild(split);

  let nodes: DriverNode[] = [];
  let selected: string | null = site === lastAt.site ? lastAt.driver : null;
  let tree: TreeHandle | null = null;

  /** Before anything that draws the form again: what was typed in it is
   *  saved, dropped on purpose, or the person stays (2026-12-31: pressing
   *  another driver, an arrow or another tab dropped it unasked). */
  const mayLeave = async (): Promise<boolean> => {
    if (!ctx.isDirty()) return true;
    const choice = await promptUnsaved();
    if (choice === "cancel") return false;
    if (choice === "save") return ctx.saveCurrent().then(() => true, () => false); // the bar says why
    ctx.markClean();
    return true;
  };

  const load = async () => {
    nodes = await listDrivers(site);
    if (selected !== null && !nodes.some((n) => n.id === selected)) selected = null;
    paint();
  };

  const paint = () => {
    lastAt = { site, driver: selected };
    paintTree();
    paintRail();
  };
  const paintTree = () => {
    tree?.destroy();
    tree = renderTree(nodes, {
      host: treeHost,
      mode: "structure",
      selectedId: selected,
      dim: dimSet(),
      onSelect: (id) => {
        void mayLeave().then((ok) => {
          if (ok) selected = id;
          if (ok) paint();
        });
      },
    });
  };

  const addChild = async (parentId: string) => {
    if (!(await mayLeave())) return;
    const n = newNode(site, parentId, parentId === "" ? "New measure" : "New driver");
    n.order = childrenOf(nodes, parentId).length + 1;
    const parent = nodes.find((x) => x.id === parentId);
    if (parent) {
      n.unit = parent.unit;
      n.cadence = parent.cadence;
      n.processNodeId = parent.processNodeId; // a child sits under its parent's process until told otherwise
    }
    const put = async () => {
      await saveDriver(n);
      nodes.push(n);
      selected = n.id;
      paint();
    };
    void guardSave(`driver|${n.id}`, `“${n.name}”`, put(), put, true);
  };

  let stopLook: (() => void) | null = null;
  const paintRail = () => {
    clear(rail);
    stopLook?.();
    stopLook = null;
    ctx.registerSave(async () => undefined);
    const n = selected !== null ? (nodes.find((x) => x.id === selected) ?? null) : null;
    if (n === null) {
      rail.appendChild(el("div", "app-tw-preview-h", nodes.length === 0 ? "Start the tree" : "Select a driver"));
      rail.appendChild(
        el(
          "div",
          "app-settings-note",
          nodes.length === 0
            ? "A top-level measure is one the site is judged on — EBITDA, cost per tonne, OEE. A site can have several."
            : "Click a card to edit it, add a driver beneath it, or remove it. A site can carry several top-level measures."
        )
      );
      // a site may need several top-level measures (Ben, 2026-09-02)
      const add = btn(nodes.length === 0 ? "＋ Add the first top-level measure" : "＋ Add a top-level measure", "app-btn" + (nodes.length === 0 ? " app-btn-primary" : ""));
      add.addEventListener("click", () => void addChild(""));
      rail.appendChild(add);
      return;
    }
    const draft: DriverNode = { ...n, format: { ...n.format }, values: n.values, history: n.history };
    const kids = formulaChildren(nodes, n.id);
    rail.appendChild(el("div", "app-tw-preview-h", n.parentId === "" ? "Top-level measure" : n.kind === "leading" ? "Leading indicator" : "Driver"));
    const field = (label: string, control: HTMLElement, hint?: string) => {
      const f = el("div", "app-field");
      f.append(el("span", "app-field-label", label), control);
      if (hint) f.appendChild(el("span", "app-field-hint", hint));
      rail.appendChild(f);
    };
    const text = (v: string, ph: string) => {
      const i = el("input", "app-input") as HTMLInputElement;
      i.value = v;
      i.placeholder = ph;
      return i;
    };
    const name = text(draft.name, "e.g. Saleable volume");
    field("Name", name);
    const def = el("textarea", "app-input") as HTMLTextAreaElement;
    def.rows = 2;
    def.value = draft.definition;
    def.placeholder = "What this measures, in a sentence";
    field("Definition", def);
    // kind (not for the root)
    let kindSel: HTMLSelectElement | null = null;
    if (n.parentId !== "") {
      kindSel = el("select", "app-input") as HTMLSelectElement;
      for (const [v, l] of [["driver", "Driver — part of the parent's formula"], ["leading", "Leading indicator — influences, no formula"]] as const) {
        const o = el("option", "", l) as HTMLOptionElement;
        o.value = v;
        if (v === draft.kind) o.selected = true;
        kindSel.appendChild(o);
      }
      field("Kind", kindSel);
    }
    // tracking (2026-09-09): a number, good / bad, or a picklist
    const trkSel = el("select", "app-input") as HTMLSelectElement;
    for (const [v, l] of [["value", "Numeric"], ["goodbad", "Good / bad"], ["picklist", "Pick from a list"]] as const) {
      const o = el("option", "", l) as HTMLOptionElement;
      o.value = v;
      if (v === draft.tracking.kind) o.selected = true;
      trkSel.appendChild(o);
    }
    field("Measured as", trkSel, "A good / bad or picklist driver has no number: it never enters a formula and rolls up by its state colour.");
    const optsBefore = draft.tracking.options.map((o) => ({ ...o }));
    const trkOptions: EditOption[] = editOptions(optsBefore);
    const optHost = el("div", "app-im-optlist");
    field("Options", optHost);
    const optField = rail.lastElementChild as HTMLElement;
    const optEditor = renderOptionsEditor(optHost, trkOptions, {
      before: optsBefore,
      readings: async () => (await import("../../store/series")).allReadings("vdt", n.id).then((cells) => cells.filter((c) => c.key === "actual")),
    });
    const unit = text(draft.unit, "$, kL, %, $/kL");
    field("Unit", unit);
    const unitField = rail.lastElementChild as HTMLElement;
    const source = text(draft.source, "e.g. payroll, OEE model");
    field("Source", source, "Named under the card so nobody argues about where the number came from.");
    const sourceUrl = text(draft.sourceUrl, "https://… the report it comes from");
    sourceUrl.type = "url";
    field("Source link", sourceUrl, "Optional — the source line on the card opens it.");
    const procHost = el("div", "app-vd-procpick");
    const procPicker = mountProcessPicker(procHost, { tree: processTree, siteRoots, site, value: draft.processNodeId, selectClass: "app-input", onChange: () => undefined });
    field("Process", procHost, "Optional — the process this driver sits under; a parent level is a valid choice.");
    const cadSel = el("select", "app-input") as HTMLSelectElement;
    for (const c of CADENCES) {
      const o = el("option", "", CADENCE_LABELS[c]) as HTMLOptionElement;
      o.value = c;
      if (c === draft.cadence) o.selected = true;
      cadSel.appendChild(o);
    }
    const aggSel = el("select", "app-input") as HTMLSelectElement;
    for (const a of AGGREGATES) {
      const o = el("option", "", AGGREGATE_LABELS[a]) as HTMLOptionElement;
      o.value = a;
      if (a === draft.aggregate) o.selected = true;
      aggSel.appendChild(o);
    }
    const twin = el("div", "app-vd-twin");
    twin.append(cadSel, aggSel);
    field("Measured", twin, "How often, and how a finer series rolls up (volume sums, OEE averages). Actuals are one dated series — entered on the values tab or by any linked KPI card — folded at this cadence.");
    // format
    const fmtRow = el("div", "app-vd-twin");
    const dec = el("select", "app-input") as HTMLSelectElement;
    for (const d of [0, 1, 2, 3]) {
      const o = el("option", "", `${d} decimal${d === 1 ? "" : "s"}`) as HTMLOptionElement;
      o.value = String(d);
      if (d === draft.format.decimals) o.selected = true;
      dec.appendChild(o);
    }
    const scale = el("select", "app-input") as HTMLSelectElement;
    for (const [v, l] of [["", "As is"], ["k", "Thousands (k)"], ["m", "Millions (m)"], ["%", "Percent"]] as const) {
      const o = el("option", "", l) as HTMLOptionElement;
      o.value = v;
      if ((v === "%" && draft.format.percent) || (v !== "%" && !draft.format.percent && v === draft.format.scale)) o.selected = true;
      scale.appendChild(o);
    }
    fmtRow.append(dec, scale);
    field("Display", fmtRow);
    // grid rows (2026-09-09): what the driver's grid enters per bucket
    const rowsBox = el("div", "app-im-rows");
    const rowChecks: Record<"plan" | "forecast" | "lsl" | "usl", HTMLInputElement> = {} as Record<"plan" | "forecast" | "lsl" | "usl", HTMLInputElement>;
    for (const [k, l] of [["plan", "Plan"], ["forecast", "Forecast"], ["lsl", "Lower limit"], ["usl", "Upper limit"]] as ["plan" | "forecast" | "lsl" | "usl", string][]) {
      const lab = el("label", "app-im-rowchk");
      const cb = el("input") as HTMLInputElement;
      cb.type = "checkbox";
      cb.checked = draft.format.rows[k];
      rowChecks[k] = cb;
      lab.append(cb, el("span", undefined, l));
      rowsBox.appendChild(lab);
    }
    field("Grid rows", rowsBox, "What is entered per period besides Actual. A period's plan and forecast are the fold of its buckets.");
    const rowsField = rail.lastElementChild as HTMLElement;
    const numericFields = () => {
      const numeric = trkSel.value === "value";
      optField.hidden = trkSel.value !== "picklist";
      unitField.hidden = !numeric;
      rowsField.hidden = !numeric;
      if (trkSel.value === "picklist" && trkOptions.length === 0) {
        trkOptions.push(...starterOptions());
        optEditor.refresh();
      }
    };
    numericFields();
    trkSel.addEventListener("change", numericFields);

    // ---- formula (drivers with driver children) ----
    let formulaIn: HTMLInputElement | null = null;
    const checkLine = el("div", "app-vd-check");
    const chipLine = el("div", "app-vd-chips");
    if (n.kind === "driver" && kids.length > 0) {
      formulaIn = text(formulaToNames(draft.formula, nodes), `e.g. ${kids[0].name} × ${kids[1]?.name ?? "…"}`);
      const wrapF = el("div", "app-vd-formulawrap");
      wrapF.appendChild(formulaIn);
      const ac = el("div", "app-vd-ac");
      wrapF.appendChild(ac);
      const paintAc = () => {
        clear(ac);
        const v = formulaIn!.value;
        const tail = /([A-Za-z][A-Za-z0-9 ]*)$/.exec(v.slice(0, formulaIn!.selectionStart ?? v.length))?.[1]?.trim().toLowerCase() ?? "";
        if (tail === "") return;
        const hits = kids.filter((k) => k.name.toLowerCase().startsWith(tail) && k.name.toLowerCase() !== tail).slice(0, 6);
        for (const k of hits) {
          const b = btn(k.name, "app-vd-achit");
          b.addEventListener("mousedown", (e) => {
            e.preventDefault();
            const pos = formulaIn!.selectionStart ?? v.length;
            const before = v.slice(0, pos).replace(/([A-Za-z][A-Za-z0-9 ]*)$/, "");
            formulaIn!.value = `${before}${k.name}${v.slice(pos)}`;
            formulaIn!.focus();
            clear(ac);
            paintCheck();
          });
          ac.appendChild(b);
        }
      };
      formulaIn.addEventListener("input", () => {
        paintAc();
        paintCheck();
      });
      formulaIn.addEventListener("blur", () => setTimeout(() => clear(ac), 150));
      field("Formula", wrapF, "Type the drivers by name — they become chips. + − × ÷ ^ %, SUM AVG MIN MAX ABS ROUND, CHILDREN for every driver.");
      rail.append(chipLine, checkLine);
    } else if (n.kind === "driver" && n.parentId !== "" && kids.length === 0) {
      rail.appendChild(el("div", "app-settings-note", "A leaf — its values are entered (or fed by a linked metric). Add drivers beneath it and a formula appears."));
    }

    const readDraft = (): DriverNode => {
      const d = { ...draft };
      d.name = name.value.trim();
      d.definition = def.value.trim();
      if (kindSel) d.kind = kindSel.value === "leading" ? "leading" : "driver";
      d.unit = trkSel.value === "value" ? unit.value.trim() : "";
      d.tracking = { kind: trkSel.value as DriverNode["tracking"]["kind"], options: trkSel.value === "picklist" ? optionsWithIdentity(savedOptions(trkOptions), optsBefore, () => newId("o")) : [] };
      d.source = source.value.trim();
      d.sourceUrl = sourceUrl.value.trim();
      d.processNodeId = procPicker.value();
      d.cadence = cadSel.value as DriverNode["cadence"];
      d.aggregate = aggSel.value as DriverNode["aggregate"];
      d.format = { decimals: Number(dec.value) || 0, scale: scale.value === "k" || scale.value === "m" ? scale.value : "", percent: scale.value === "%", rows: { plan: rowChecks.plan.checked, forecast: rowChecks.forecast.checked, lsl: rowChecks.lsl.checked, usl: rowChecks.usl.checked } };
      d.formula = d.kind === "leading" ? "" : formulaIn ? formulaFromNames(formulaIn.value.trim(), kids) : draft.formula;
      return d;
    };

    const paintCheck = () => {
      const d = readDraft();
      const others = nodes.map((x) => (x.id === d.id ? d : x));
      const c = checkFormula(d, others);
      clear(chipLine);
      clear(checkLine);
      if (!formulaIn) return;
      // the chip line: names as chips, operators as text
      const parts = d.formula.split(/(\{[^}]+\})/g);
      for (const p of parts) {
        const m = /^\{([^}]+)\}$/.exec(p);
        if (m) chipLine.appendChild(el("span", "app-vd-chip", nodes.find((x) => x.id === m[1].trim())?.name ?? "?"));
        else if (p.trim() !== "") chipLine.appendChild(el("span", "app-vd-op", p.replace(/\*/g, "×").replace(/\//g, "÷")));
      }
      // live result: the most recent period holding plan values
      const periods = [...new Set(nodes.flatMap((x) => Object.keys(x.values)))].sort().reverse();
      let resolved = "";
      for (const p of periods) {
        for (const s of SERIES) {
          const v = computeTree(others, p, s).get(d.id) ?? null;
          if (v !== null) {
            resolved = `= ${formatValue(v, d.unit, d.format)} (${s}, ${p})`;
            break;
          }
        }
        if (resolved !== "") break;
      }
      const ok = el("div", "app-vd-checkline" + (c.ok ? " app-vd-ok" : " app-vd-bad"));
      ok.textContent = c.ok
        ? `${resolved !== "" ? resolved + " ✓ resolves" : "✓ resolves — no values yet"} · children ${c.used.length} of ${kids.length} used${c.unit !== "" ? ` · ${c.unit}` : ""}`
        : "✕ doesn't resolve";
      checkLine.appendChild(ok);
      for (const e of c.errors) checkLine.appendChild(el("div", "app-vd-err", e));
      for (const w of c.warnings) checkLine.appendChild(el("div", "app-vd-warn", w));
    };
    if (formulaIn) paintCheck();

    // ---- actions ----
    const acts = el("div", "app-vd-railacts");
    const save = btn("Save driver", "app-btn app-btn-primary");
    ctx.registerSave(async () => {
      // every option counts as something before the driver is saved
      // (report 5, 2026-12-08): the box that lacks one is outlined
      if (trkSel.value === "picklist" && optionsUnset(trkOptions).length > 0) {
        optEditor.focusUnset();
        throw new Error("Choose what each option counts as");
      }
      const d = readDraft();
      const c = checkFormula(d, nodes.map((x) => (x.id === d.id ? d : x)));
      if (!c.ok) {
        paintCheck();
        throw new Error("The formula does not work out: see under it");
      }
      await saveDriver(d); // the copy: the tree holds what is stored
      Object.assign(n, d);
      ctx.markClean();
      paint();
    });
    save.addEventListener("click", () => {
      ctx.markDirty(); // the bar is where a refusal is said
      void ctx.saveCurrent().catch(() => undefined);
    });
    // the bar and the question at leaving, from the moment something in the
    // form differs from what it opened with. Watched, not listened for: an
    // option is also added, dragged and answered from a menu
    const asText = (): string => JSON.stringify(readDraft(), (k, v: unknown) => (k === "id" ? undefined : v));
    const opened = asText();
    const look = () => {
      const differs = asText() !== opened;
      if (differs && !ctx.isDirty()) ctx.markDirty();
      else if (!differs && ctx.isDirty()) ctx.markClean();
    };
    for (const e of ["input", "change"] as const) rail.addEventListener(e, look);
    const watch = new MutationObserver(look);
    watch.observe(optHost, { childList: true, subtree: true });
    stopLook = () => {
      watch.disconnect();
      for (const e of ["input", "change"] as const) rail.removeEventListener(e, look);
    };
    acts.appendChild(save);
    if (n.kind === "driver") {
      const add = btn("＋ Add driver beneath");
      add.addEventListener("click", () => void addChild(n.id));
      acts.appendChild(add);
    }
    const sibs = childrenOf(nodes, n.parentId);
    const idx = sibs.findIndex((s) => s.id === n.id);
    if (n.parentId !== "" && sibs.length > 1) {
      const up = btn("▲");
      up.title = "Move up";
      up.disabled = idx <= 0;
      const down = btn("▼");
      down.title = "Move down";
      down.disabled = idx >= sibs.length - 1;
      const swap = async (dir: -1 | 1) => {
        if (!sibs[idx + dir] || !(await mayLeave())) return;
        const next = sibs.slice();
        [next[idx], next[idx + dir]] = [next[idx + dir], next[idx]];
        const put = async () => {
          const were = next.map((s) => s.order);
          next.forEach((s, i) => (s.order = i + 1)); // distinct, in the new order
          try {
            await Promise.all(next.filter((s, i) => s.order !== were[i]).map(saveDriver));
          } catch (e) {
            next.forEach((s, i) => (s.order = were[i]));
            throw e;
          } finally {
            paint();
          }
        };
        void guardSave(`driver-order|${n.parentId}`, "the order of the drivers", put(), put, true);
      };
      up.addEventListener("click", () => void swap(-1));
      down.addEventListener("click", () => void swap(1));
      acts.append(up, down);
    }
    const del = btn("Remove…", "app-btn app-btn-danger");
    del.addEventListener("click", () => {
      // it goes with everything beneath it, at every level
      const goes = [n.id];
      for (const id of goes) goes.push(...nodes.filter((x) => x.parentId === id).map((x) => x.id));
      const below = goes.length - 1;
      del.disabled = true;
      void usesOfDrivers(goes)
        .catch(() => null)
        .then((uses) => {
          del.disabled = false;
          return promptConfirm({
            title: `Remove “${n.name}”?`,
            note: [below > 0 ? `The ${below === 1 ? "driver" : `${below} drivers`} beneath it ${below === 1 ? "goes" : "go"} too.` : "", usesWords(uses), "Formulas that reference it will need fixing."].filter((x) => x !== "").join(" "),
            confirmLabel: "Remove",
            danger: true,
          });
        })
        .then(async (yes) => {
          if (!yes) return;
          const put = async () => {
            await deleteDriverTree(nodes, n.id);
            ctx.markClean();
            selected = null;
            await load();
          };
          void guardSave(`driver|${n.id}`, `removing “${n.name}”`, put(), put, true);
        });
    });
    acts.appendChild(del);
    rail.appendChild(acts);
    if (n.history.length > 0) {
      rail.appendChild(el("div", "ltk-mw-help", `Last value change: ${n.history[0].who} · ${n.history[0].at.slice(0, 10)} · ${n.history[0].series} ${n.history[0].period}`));
    }
    void actor; // the values tab writes the log (P9c); structure edits are not value changes
    void nowIso;
  };

  siteSel.addEventListener("change", () => {
    const to = siteSel.value;
    void mayLeave().then((ok) => {
      if (!ok) {
        siteSel.value = site;
        return;
      }
      site = to;
      selected = null;
      paintProcFilter();
      return load();
    });
  });
  await load();
}
