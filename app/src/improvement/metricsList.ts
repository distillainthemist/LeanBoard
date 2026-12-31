// The initiative's metrics list (metric rework 2026-09-03) — ONE component
// for the create form and Edit details: ＋ from the value driver tree (a
// leaf or leading node; the metric IS the driver) · ＋ initiative-specific
// (proposed here, private series) · ★ one primary · target per row ·
// Link… / Promote… an own metric into the tree later · ×.

import { el, clear } from "../../../shared/ui/dom";
// help callouts: the editor sits in the initiative form and under a
// priority's own measures, so it names its parts under "shared."; its Add
// metric popup is the surface "imp.metric" (docs/help/improvement.md)
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import IMP_SHAPES from "../help/shapes/imp.generated.json";
import { modalHelp } from "../priorities/dialogs";
import { guardSave, promptConfirm } from "../prompts";
import { listDrivers, saveDriver } from "../store/valueDrivers";
import { listSpecSeries, putDriverSpec, seedDriverSpecIfEmpty } from "../store/driverSeries";
import { DEFAULT_ROWS_CARD, EMPTY_SPEC_SERIES, SpecRows, specFor, SpecSeries } from "../../../shared/schema/specSeries";
import { bucketSpan } from "../../../shared/schema/buckets";
import { todayIso } from "../../../shared/schema/id";
import { directionOf, keyFor, MetricKind, normalizeMetrics, numbersFor, OWN_CADENCES, OwnCadence, TemplateMetric, Tracking } from "./templateModel";
import { renderOptionsEditor } from "./optionsEditor";
import { editOptions, EditOption, optionsUnset, savedOptions, starterOptions } from "./optionsModel";
import { optionsWithIdentity, ReadingCell } from "../../../shared/schema/optionReadings";
import { newId } from "../../../shared/schema/id";
import { DriverNode, isLeaf, newNode, pathOf } from "./vdt/model";
import { DriverLink, openDriverLinkPicker } from "./vdt/linkPicker";
import { hasOwnReadings, leaveDriverWords, removeDriverMetricWords, removeMetricWords } from "./metricRemoval";

// help callouts: the dot on Help needs to know this tab's screens
helpShapes(IMP_SHAPES);

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export interface MetricsListOpts {
  host: HTMLElement;
  /** Mutated in place. */
  metrics: TemplateMetric[];
  /** The initiative's site (the tree to pick from) — read live. */
  site: () => string;
  /** May this viewer create drivers (promote)? */
  canPromote: boolean;
  /** An existing initiative: linking/promoting migrates its card's series. */
  onLinked?: (m: TemplateMetric) => Promise<void>;
  onChanged?: () => void;
  /** What the metrics belong to, in the words shown: "initiative" (the
   *  default) or "priority" (its own metrics, 2026-11-18). */
  noun?: "initiative" | "priority" | "card";
  /** No ★: every metric shows (a priority's own). */
  noStar?: boolean;
  /** No value driver tree to pick from (a company-level priority has no
   *  site): metrics are typed. */
  noTree?: boolean;
  /** An own metric stays own: no Link… / Promote… (the host has no
   *  series to carry across). */
  noRelink?: boolean;
  /** How many metrics at most; the adders close at it. A function is
   *  asked at every paint (a priority's own measures share its limit of
   *  four with the references, which change beside this list). */
  max?: number | (() => number);
  /** Why the adders are closed, in place of the default words. */
  fullWords?: string;
  /** Asked before a NEW typed metric is added (report 20): false stops
   *  it — the host has offered one that already exists instead. */
  beforeAdd?: (name: string) => Promise<boolean>;
  /** More links on a row, ahead of × ("Values…"). */
  rowTools?: (m: TemplateMetric) => HTMLElement[];
  /** How many readings this metric has stored (programme C8,
   *  2026-11-24). When given — an EXISTING initiative or priority — the
   *  × always asks first (Ben, 2026-11-25): "Remove <name> and its N
   *  readings?", "Remove <name>?" with "It has no readings.", or, for a
   *  metric that is a value driver, that its readings are kept. The
   *  count is only asked of a metric with readings of its own. */
  readingsOf?: (m: TemplateMetric) => Promise<number>;
  /** The readings themselves, as stored: the options editor says which
   *  of them an option's new words change, and which have a word that is
   *  no option (2026-12-29). None for a metric not yet saved. */
  readingCells?: (m: TemplateMetric) => Promise<ReadingCell[]>;
  /** Asked before an own metric's readings are merged into a driver's
   *  series (Link… as the driver itself, or Promote… as a driver):
   *  false stops the link. The host counts and asks (programme D5). */
  beforeMerge?: (m: TemplateMetric, driverName: string) => Promise<boolean>;
  /** A metric left the list by its ×. The host deletes its readings —
   *  at once where the list saves at once, at Save where it is a draft. */
  onRemoved?: (m: TemplateMetric) => void;
}

export function renderMetricsList(o: MetricsListOpts): { refresh: () => void } {
  const box = el("div", "app-im-metrics app-im-metricslist");
  o.host.appendChild(box);
  let drivers: DriverNode[] = [];
  let driversFor = "";

  const loadDrivers = async () => {
    const site = o.site();
    if (site === driversFor) return;
    driversFor = site;
    drivers = await listDrivers(site).catch(() => []);
  };

  const noun = o.noun ?? "initiative";
  const changed = () => {
    if (o.noStar === true) {
      // no starring here: only the kind is settled
      for (const m of o.metrics) {
        m.kind = m.kind ?? (m.driverId ? "driver" : "own");
        delete m.primary;
      }
    } else {
      normalizeMetrics(o.metrics).forEach((m, i) => {
        o.metrics[i] = m;
      });
    }
    o.onChanged?.();
    paint();
  };

  const kindOf = (m: TemplateMetric): MetricKind => m.kind ?? (m.driverId ? "driver" : "own");
  /** Option C (Ben, 2026-09-08): a DRIVES-linked metric's target/limits
   *  live on the driver — the row's inputs read and write the driver's
   *  spec for the current period; the metric's own fields mirror it. */
  const drives = (m: TemplateMetric): boolean => kindOf(m) === "driver" && !!m.driverId && m.driverLink !== "leads";
  const driverSpec = new Map<string, SpecSeries>();
  const anchorFor = (m: TemplateMetric): string => {
    const n = drivers.find((d) => d.id === m.driverId);
    return bucketSpan(todayIso(), n?.cadence ?? "weekly").from;
  };
  const loadSpecFor = async (m: TemplateMetric) => {
    if (!m.driverId || driverSpec.has(m.driverId)) return;
    driverSpec.set(m.driverId, await listSpecSeries("vdt", m.driverId, "2999-12-31").catch(() => EMPTY_SPEC_SERIES));
  };

  const paint = () => {
    clear(box);
    if (o.metrics.length === 0) {
      box.appendChild(el("div", "app-cp-muted", o.noTree === true || noun !== "initiative" ? `No metrics on this ${noun} yet.` : `No metrics yet — pick one from the value driver tree, or propose one for this ${noun}.`));
    }
    o.metrics.forEach((m, idx) => {
      const row = helpName("shared.metrics.row", el("div", "app-im-metricrow"));
      // ★ starred (several may be): the starred set headlines the
      // priorities Objectives row; the first starred is the register's
      const star = helpName("shared.metrics.row.star", btn(m.primary ? "★" : "☆", "app-im-metricstar" + (m.primary ? " app-im-metricstar-on" : "")));
      // the star marks a KEY metric; it no longer puts one on a
      // priority's tile (the one list of measures, 2026-11-27), and the
      // old words promised that it did (report 2, 2026-12-08)
      star.title = m.primary ? "A key metric of this initiative (click to unstar)" : "Star: mark it a key metric of this initiative";
      star.addEventListener("click", () => {
        if (m.primary) delete m.primary;
        else m.primary = true;
        changed();
      });
      if (o.noStar !== true) row.appendChild(star);
      const main = el("div", "app-im-metricmain");
      const name = el("div", "app-im-metricname");
      name.appendChild(el("span", undefined, m.name));
      if (kindOf(m) === "driver") {
        const p = m.driverId ? pathOf(drivers, m.driverId) : [];
        name.appendChild(el("span", "app-im-metrickind app-im-metrickind-vdt", `· VDT${m.driverLink === "leads" ? " (leads)" : ""}`));
        if (p.length > 0) name.title = p.join(" › ");
      } else name.appendChild(el("span", "app-im-metrickind", `· ${noun}-specific`));
      main.appendChild(name);
      // objective: a short sentence, edited in place
      const obj = helpName("shared.metrics.row.objective", el("input", "app-input app-im-metricobj") as HTMLInputElement);
      obj.value = m.objective ?? "";
      obj.placeholder = "Objective — e.g. lift first-pass yield to 95% by December";
      obj.title = "Shown as “Name: objective” on the priority's Objectives row";
      obj.addEventListener("change", () => {
        const v = obj.value.trim();
        if (v === "") delete m.objective;
        else m.objective = v;
        o.onChanged?.();
      });
      // …which a meeting card's metric never reaches
      if (noun !== "card") main.appendChild(obj);
      const dir = directionOf(m);
      main.appendChild(el("div", "app-im-metricmeta", [m.unit || "no unit", ...(m.tracking === "value" ? [dir === "down" ? "lower is better" : dir === "range" ? "within limits" : "higher is better", "value vs target"] : m.tracking === "goodbad" ? ["good / bad"] : [`picklist: ${(m.options ?? []).map((x) => x.label).join(" / ") || "no options"}`]), ...(kindOf(m) === "own" ? [m.cadence ?? "weekly"] : [])].join(" · ")));
      row.appendChild(main);
      // target + limits (the KPI card's spec)
      const numIn = (label: string, cur: number | null | undefined, set: (v: number | null) => void, cls: string) => {
        const inp = el("input", "app-input " + cls) as HTMLInputElement;
        inp.type = "number";
        inp.step = "any";
        inp.placeholder = label;
        inp.value = typeof cur === "number" ? String(cur) : "";
        inp.title = `${label}${m.unit ? ` (${m.unit})` : ""}`;
        inp.addEventListener("change", () => {
          const n = Number(inp.value);
          set(inp.value.trim() === "" || !Number.isFinite(n) ? null : n);
          o.onChanged?.();
          paint();
        });
        return inp;
      };
      const spec = el("div", "app-im-metricspec");
      if (m.tracking !== "value") {
        spec.appendChild(el("span", "app-cp-muted", m.tracking === "goodbad" ? "good = ✓" : "state per option"));
      } else if (drives(m)) {
        // the driver's current-period spec, written through on change
        const ds = driverSpec.get(m.driverId as string);
        const cur = ds ? specFor(ds, anchorFor(m), { target: m.target, lsl: m.lsl ?? null, usl: m.usl ?? null }) : { target: m.target, lsl: m.lsl ?? null, usl: m.usl ?? null };
        const rows = drivers.find((d) => d.id === m.driverId)?.format.rows ?? DEFAULT_ROWS_CARD;
        const through = (kind: "plan" | "lsl" | "usl") => (v: number | null) => {
          if (kind === "plan") m.target = v;
          else m[kind] = v;
          void putDriverSpec(m.driverId as string, kind, anchorFor(m), v)
            .then(() => {
              driverSpec.delete(m.driverId as string);
              return loadSpecFor(m);
            })
            .then(paint);
        };
        if (rows.lsl) spec.appendChild(numIn("lower", cur.lsl, through("lsl"), "app-im-limit"));
        if (rows.plan) spec.appendChild(numIn("plan", cur.target, through("plan"), "app-im-target"));
        if (rows.usl) spec.appendChild(numIn("upper", cur.usl, through("usl"), "app-im-limit"));
        spec.title = "Held on the value driver for the current period — every board showing this driver sees the same plan.";
        if (!ds) void loadSpecFor(m).then(paint);
      } else {
        const rows = m.rows ?? DEFAULT_ROWS_CARD;
        if (rows.lsl) spec.appendChild(numIn("lower", m.lsl, (v) => (m.lsl = v), "app-im-limit"));
        if (rows.plan) spec.appendChild(numIn("plan", m.target, (v) => (m.target = v), "app-im-target"));
        if (rows.usl) spec.appendChild(numIn("upper", m.usl, (v) => (m.usl = v), "app-im-limit"));
      }
      row.appendChild(helpName("shared.metrics.row.plan", spec));
      // own metrics: into the tree
      const acts = el("div", "app-im-metricacts");
      if (kindOf(m) === "own") {
        const edit = helpName("shared.metrics.row.edit", btn("Edit…", "app-link"));
        edit.title = "Change the name, unit, plan and limits, tracking, cadence or rows";
        edit.addEventListener("click", () => openOwnForm(m));
        acts.appendChild(edit);
      }
      if (kindOf(m) === "own" && o.noRelink !== true) {
        const link = helpName("shared.metrics.row.link", btn("Link…", "app-link"));
        link.title = "Link to an existing driver — its series takes this metric's points";
        link.addEventListener("click", () => void linkOwn(m));
        acts.appendChild(link);
        const promote = helpName("shared.metrics.row.promote", btn("Promote…", "app-link"));
        promote.disabled = !o.canPromote;
        promote.title = o.canPromote ? "Create a driver in the tree from this metric" : "Promoting needs the Value-drivers editor role";
        promote.addEventListener("click", () => void promoteOwn(m));
        acts.appendChild(promote);
      }
      // a linked metric can be re-linked or set free again (2026-11-25)
      if (kindOf(m) === "driver" && o.noRelink !== true) {
        const change = helpName("shared.metrics.row.link", btn("Change link…", "app-link"));
        change.title = "Link to another driver, or change between Drives and Leads";
        change.addEventListener("click", () => void linkOwn(m));
        acts.appendChild(change);
        const un = btn("Unlink", "app-link");
        un.title = m.driverLink === "leads" ? "Stop leading this driver — the metric keeps its own readings" : "Stop being this driver — its readings stay with the driver";
        un.addEventListener("click", () => void unlink(m));
        acts.appendChild(un);
      }
      for (const tool of o.rowTools?.(m) ?? []) acts.appendChild(tool);
      const x = helpName("shared.metrics.row.remove", btn("×", "app-im-link-x"));
      x.title = "Remove metric";
      x.addEventListener("click", () => {
        void (async () => {
          // a metric that IS a value driver is asked about too, on an
          // existing initiative or priority: its readings stay with the
          // driver, and the question says so
          if (o.readingsOf && !hasOwnReadings(m)) {
            if (!(await promptConfirm({ ...removeDriverMetricWords(m.name, noun), confirmLabel: "Remove", danger: true }))) return;
          }
          // readings of its own are counted, and the person is asked
          if (o.readingsOf && hasOwnReadings(m)) {
            x.disabled = true;
            // a count that fails is asked about all the same (-1), never
            // read as "none"
            const n = await o.readingsOf(m).catch(() => -1);
            x.disabled = false;
            if (!(await promptConfirm({ ...removeMetricWords(m.name, n), confirmLabel: "Remove", danger: true }))) return;
          }
          const at = o.metrics.indexOf(m);
          if (at < 0) return;
          o.metrics.splice(at, 1);
          o.onRemoved?.(m);
          changed();
        })();
      });
      acts.appendChild(x);
      row.appendChild(acts);
      box.appendChild(row);
    });
    const adders = el("div", "app-im-metricadders");
    const fromTree = helpName("shared.metrics.fromtree", btn("＋ From the value driver tree"));
    fromTree.addEventListener("click", () => void addFromTree());
    const own = helpName("shared.metrics.own", btn(noun !== "initiative" ? "＋ Add metric" : "＋ Initiative-specific metric"));
    own.addEventListener("click", () => openOwnForm());
    const max = typeof o.max === "function" ? o.max() : o.max;
    const full = max !== undefined && o.metrics.length >= max;
    if (full) {
      fromTree.disabled = true;
      own.disabled = true;
      fromTree.title = own.title = o.fullWords ?? `A ${noun} carries up to ${max} metrics${noun !== "initiative" ? " of its own" : ""}`;
    }
    if (o.noTree !== true) adders.appendChild(fromTree);
    adders.appendChild(own);
    box.appendChild(adders);
  };

  /** Pick a leaf or leading node; the metric IS the driver. */
  const addFromTree = async () => {
    await loadDrivers();
    // a PICK, not a link: one "Add" a row (the Drives / Leads of the
    // link dialog said nothing here and was ignored)
    const r = await openDriverLinkPicker(document.body, o.site(), { name: `this ${noun}'s metric`, unit: "" }, null, {
      noun,
      taken: o.metrics.flatMap((m) => (m.driverId ? [m.driverId] : [])),
    });
    if (r === null || r === "clear") return;
    const n = drivers.find((d) => d.id === r.driverId) ?? null;
    if (!n) return;
    if (n.kind === "driver" && !isLeaf(drivers, n)) {
      await promptConfirm({ title: `${n.name} comes from its formula`, note: `A computed driver can't be ${noun === "priority" ? "a priority's" : noun === "card" ? "a card's" : "an initiative's"} metric — the ${noun} can't own its actuals. Pick one of the drivers beneath it.`, confirmLabel: "OK" });
      return;
    }
    if (o.metrics.some((m) => m.driverId === n.id)) return;
    o.metrics.push({
      key: keyFor(n.name, o.metrics.map((x) => x.key)),
      name: n.name,
      unit: n.unit,
      target: null,
      goodDirection: "up",
      tracking: n.tracking.kind,
      ...(n.tracking.kind === "picklist" ? { options: n.tracking.options.map((o) => ({ ...o })) } : {}),
      kind: "driver",
      driverId: n.id,
      driverLink: n.kind === "leading" ? "leads" : "drives",
    });
    changed();
  };

  /** Propose an initiative-specific metric inline. */
  const openOwnForm = (existing?: TemplateMetric) => {
    const scrim = el("div", "app-modal-overlay");
    const dlg = el("div", "app-modal");
    dlg.appendChild(el("div", "app-modal-title", existing ? `Edit metric — ${existing.name}` : noun !== "initiative" ? "Add metric" : "Initiative-specific metric"));
    modalHelp({ box: dlg }, helpButton("imp.metric", dlg));
    if (noun === "initiative") dlg.appendChild(el("div", "app-modal-note", "Measured on this initiative's own KPI card. It can be linked to, or promoted into, the value driver tree later."));
    const field = (label: string, control: HTMLElement) => {
      const f = el("div", "app-field");
      f.append(el("span", "app-field-label", label), control);
      dlg.appendChild(f);
      return f;
    };
    const nameIn = el("input", "app-input") as HTMLInputElement;
    nameIn.placeholder = "e.g. Changeover time";
    helpName("imp.metric.name", field("Name", nameIn));
    // required: a small red asterisk, and the primary button waits for it
    const star = el("sup", "app-req-star", "*");
    star.title = "Required";
    star.setAttribute("aria-label", "required");
    nameIn.closest(".app-field")?.querySelector(".app-field-label")?.appendChild(star);
    const unitIn = el("input", "app-input") as HTMLInputElement;
    unitIn.placeholder = "min, %, $, kL";
    helpName("imp.metric.unit", field("Unit", unitIn));
    const numField = (label: string, hint: string) => {
      const inp = el("input", "app-input") as HTMLInputElement;
      inp.type = "number";
      inp.step = "any";
      inp.placeholder = hint;
      field(label, inp);
      return inp;
    };
    // the rows the metric carries (Actual always) — the grid shows these
    const rows: SpecRows = { ...(existing?.rows ?? DEFAULT_ROWS_CARD) };
    const rowsBox = el("div", "app-im-rows");
    const rowInputs: Partial<Record<keyof SpecRows, HTMLElement>> = {};
    const tgtIn = numField("Plan (target)", "the number to reach");
    const lslIn = numField("Lower limit", "below this = red (blank = none)");
    const uslIn = numField("Upper limit", "above this = red (blank = none)");
    rowInputs.plan = helpName("imp.metric.plan", tgtIn.closest(".app-field") as HTMLElement);
    rowInputs.lsl = helpName("imp.metric.limits", lslIn.closest(".app-field") as HTMLElement);
    rowInputs.usl = helpName("imp.metric.limits", uslIn.closest(".app-field") as HTMLElement);
    for (const [k, l] of [["plan", "Plan"], ["forecast", "Forecast"], ["lsl", "Lower limit"], ["usl", "Upper limit"]] as [keyof SpecRows, string][]) {
      const lab = el("label", "app-im-rowchk");
      const cb = el("input") as HTMLInputElement;
      cb.type = "checkbox";
      cb.checked = rows[k];
      cb.addEventListener("change", () => {
        rows[k] = cb.checked;
        const f = rowInputs[k];
        if (f) f.hidden = !cb.checked;
      });
      lab.append(cb, el("span", undefined, l));
      rowsBox.appendChild(lab);
    }
    const rowsField = helpName("imp.metric.rows", el("div", "app-field"));
    // on a priority the three hints are tooltips, not sentences under
    // the fields (lean dialog chrome, Ben, 2026-11-17)
    const lean = noun !== "initiative";
    const rowsLabel = el("span", "app-field-label", "Rows");
    rowsField.append(rowsLabel, rowsBox);
    if (lean) rowsLabel.title = "What the grid enters per period, besides Actual.";
    else rowsField.appendChild(el("div", "app-field-hint", "What the grid enters per period, besides Actual."));
    dlg.insertBefore(rowsField, rowInputs.plan as HTMLElement);
    const directionHint = "Direction follows the limits: a lower limit only means higher is better; an upper only, lower is better; both, within range.";
    let directionLine: HTMLElement | null = null;
    if (lean) for (const f of [rowInputs.lsl, rowInputs.usl]) f?.querySelector(".app-field-label")?.setAttribute("title", directionHint);
    else {
      directionLine = el("div", "app-field-hint", directionHint);
      dlg.appendChild(directionLine);
    }
    const trk = el("select", "app-input") as HTMLSelectElement;
    for (const [v, l] of [["value", "Value vs target"], ["goodbad", "Good / bad"], ["picklist", "Status picklist"]] as const) {
      const op = el("option", "", l) as HTMLOptionElement;
      op.value = v;
      trk.appendChild(op);
    }
    helpName("imp.metric.tracking", field("Tracking", trk));
    // picklist: the options and the state each means
    const optBox = el("div", "app-im-optlist");
    const optField = helpName("imp.metric.options", el("div", "app-field"));
    optField.append(el("span", "app-field-label", "Options"), optBox);
    optField.hidden = true;
    dlg.appendChild(optField);
    // the one options editor (report 5, 2026-12-08): what each option
    // counts as, and whether it ends the metric
    const before = (existing?.options ?? []).map((x) => ({ ...x }));
    const options: EditOption[] = editOptions(before);
    const cellsOf = o.readingCells;
    const optEditor = renderOptionsEditor(optBox, options, existing && cellsOf ? { before, readings: () => cellsOf(existing) } : undefined);
    trk.addEventListener("change", () => {
      optField.hidden = trk.value !== "picklist";
      if (trk.value === "picklist" && options.length === 0) {
        options.push(...starterOptions());
        optEditor.refresh();
      }
    });
    const cad = el("select", "app-input") as HTMLSelectElement;
    for (const c of OWN_CADENCES) {
      const op = el("option", "", c[0].toUpperCase() + c.slice(1)) as HTMLOptionElement;
      op.value = c;
      if (c === (existing?.cadence ?? "weekly")) op.selected = true;
      cad.appendChild(op);
    }
    helpName("imp.metric.cadence", field("Cadence", cad));
    if (lean) cad.title = "The period values are entered by: a column per day, week, month, quarter or year.";
    else dlg.appendChild(el("div", "app-field-hint", "The period the KPI card's grid enters values by — a column per day, week, month, quarter or year."));
    // editing: the form opens on the metric as it stands
    if (existing) {
      nameIn.value = existing.name;
      unitIn.value = existing.unit;
      tgtIn.value = existing.target !== null ? String(existing.target) : "";
      lslIn.value = typeof existing.lsl === "number" ? String(existing.lsl) : "";
      uslIn.value = typeof existing.usl === "number" ? String(existing.usl) : "";
      trk.value = existing.tracking;
      optField.hidden = existing.tracking !== "picklist";
    }
    // HOW it is tracked comes straight after its name (observed item O2,
    // 2026-12-08: it sat under five fields that only a value has, and
    // they stayed on screen for a picklist). Good / bad and a picklist
    // show no unit, rows, plan or limits; what was typed there comes
    // back if Tracking is switched back before saving.
    const nameField = nameIn.closest(".app-field") as HTMLElement;
    const unitField = unitIn.closest(".app-field") as HTMLElement;
    nameField.after(trk.closest(".app-field") as HTMLElement, optField);
    const applyTracking = () => {
      const numeric = trk.value === "value";
      unitField.hidden = !numeric;
      rowsField.hidden = !numeric;
      if (directionLine) directionLine.hidden = !numeric;
      for (const k of Object.keys(rowInputs) as (keyof SpecRows)[]) {
        const f = rowInputs[k];
        if (f) f.hidden = !numeric || !rows[k];
      }
    };
    applyTracking();
    trk.addEventListener("change", applyTracking);
    const err = el("div", "app-cp-err", "");
    dlg.appendChild(err);
    const foot = el("div", "app-modal-footer");
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => scrim.remove());
    const add = helpName("imp.metric.save", btn(existing ? "Save" : "Add metric", "app-btn app-btn-primary"));
    add.addEventListener("click", () => {
      const nm = nameIn.value.trim();
      if (nm === "") {
        err.textContent = "A name is needed.";
        return;
      }
      // every option counts as something before the metric is saved
      if (trk.value === "picklist" && optionsUnset(options).length > 0) {
        err.textContent = "Choose what each option counts as.";
        optEditor.focusUnset();
        return;
      }
      const numOf = (inp: HTMLInputElement): number | null => {
        const n = Number(inp.value);
        return inp.value.trim() === "" || !Number.isFinite(n) ? null : n;
      };
      // a metric that is not a value keeps none of the numbers
      const kept = numbersFor(trk.value as Tracking, { unit: unitIn.value.trim(), target: numOf(tgtIn), lsl: numOf(lslIn), usl: numOf(uslIn) });
      const lsl = kept.lsl;
      const usl = kept.usl;
      const fields: Omit<TemplateMetric, "key"> = {
        name: nm,
        unit: kept.unit,
        target: kept.target,
        goodDirection: directionOf({ usl, lsl, goodDirection: "up" }),
        tracking: trk.value as Tracking,
        kind: "own",
        cadence: cad.value as OwnCadence,
        rows: { ...rows },
        ...(lsl !== null ? { lsl } : {}),
        ...(usl !== null ? { usl } : {}),
        ...(trk.value === "picklist" ? { options: optionsWithIdentity(savedOptions(options), before, () => newId("o")) } : {}),
      };
      if (existing) {
        // the key stays — the board's readings hang off it
        delete existing.lsl;
        delete existing.usl;
        delete existing.options;
        Object.assign(existing, fields);
      } else {
        const push = () => {
          o.metrics.push({ key: keyFor(nm, o.metrics.map((x) => x.key)), ...fields });
          scrim.remove();
          changed();
        };
        // a host may offer a metric that already exists instead
        if (o.beforeAdd) {
          add.disabled = true;
          void o.beforeAdd(nm).then((go) => {
            if (go) push();
            else scrim.remove();
          });
          return;
        }
        push();
        return;
      }
      scrim.remove();
      changed();
    });
    const ready = () => {
      add.disabled = nameIn.value.trim() === "";
      add.title = add.disabled ? "Still needed: Name" : "";
    };
    nameIn.addEventListener("input", ready);
    ready();
    foot.append(cancel, add);
    dlg.appendChild(foot);
    scrim.appendChild(dlg);
    document.body.appendChild(scrim);
    nameIn.focus();
  };

  /** Own → an existing driver (the host migrates the card's series). */
  const linkOwn = async (m: TemplateMetric) => {
    await loadDrivers();
    // the link it has now, when it is already linked (Change link…)
    const cur: DriverLink | null = m.driverId ? { driverId: m.driverId, mode: m.driverLink === "leads" ? "leads" : "drives" } : null;
    const r = await openDriverLinkPicker(document.body, o.site(), { name: m.name, unit: m.unit }, cur);
    if (r === null) return;
    if (r === "clear") {
      await unlink(m);
      return;
    }
    if (cur !== null && r.driverId === cur.driverId && r.mode === cur.mode) return;
    const n = drivers.find((d) => d.id === r.driverId);
    if (!n) return;
    // leaving a driver it WAS: the readings it showed stay with that driver
    const wasDrives = cur?.mode === "drives";
    if (wasDrives && !(await promptConfirm({ ...leaveDriverWords(m.name, drivers.find((d) => d.id === cur?.driverId)?.name ?? ""), confirmLabel: "Change link" }))) return;
    // readings of its own (an own metric, or one that only led a driver)
    // would join the driver's series for good: asked first
    if (!wasDrives && r.mode === "drives" && o.beforeMerge && !(await o.beforeMerge(m, n.name))) return;
    m.driverId = n.id;
    m.driverLink = r.mode;
    m.kind = "driver";
    if (r.mode === "drives") {
      m.name = n.name;
      m.unit = n.unit;
      // Option C: a bare driver takes this metric's level as its first spec
      await seedDriverSpecIfEmpty(n.id, bucketSpan(todayIso(), n.cadence).from, { target: m.target, lsl: m.lsl ?? null, usl: m.usl ?? null }).catch(() => false);
      driverSpec.delete(n.id);
    }
    // only readings of its own are carried across; a metric that was a
    // driver has none (and an older board's stale copy must not follow it)
    if (o.onLinked && !wasDrives) await o.onLinked(m);
    changed();
  };

  /** Linked → own again (Ben, 2026-11-25: once linked, a row offered
   *  only ×). A metric that only LED a driver kept its own readings, so
   *  this loses nothing and asks nothing; one that WAS the driver leaves
   *  its readings with the driver, and is asked first. */
  const unlink = async (m: TemplateMetric) => {
    if (!m.driverId) return;
    await loadDrivers();
    if (m.driverLink !== "leads") {
      const from = drivers.find((d) => d.id === m.driverId)?.name ?? "";
      if (!(await promptConfirm({ ...leaveDriverWords(m.name, from), confirmLabel: "Unlink" }))) return;
    }
    delete m.driverId;
    delete m.driverLink;
    m.kind = "own";
    changed();
  };

  /** Own → a NEW node in the tree under a chosen parent. */
  const promoteOwn = async (m: TemplateMetric) => {
    await loadDrivers();
    const parents = drivers.filter((d) => d.kind === "driver");
    if (parents.length === 0) {
      await promptConfirm({ title: "No tree to promote into", note: "Settings → Value drivers has no drivers for this site yet.", confirmLabel: "OK" });
      return;
    }
    const scrim = el("div", "app-modal-overlay");
    const dlg = el("div", "app-modal");
    dlg.appendChild(el("div", "app-modal-title", `Promote “${m.name}” into the value driver tree`));
    dlg.appendChild(el("div", "app-modal-note", "A new node is created beneath the parent you choose and this metric links to it — its KPI card then records into the driver's series."));
    const field = (label: string, control: HTMLElement) => {
      const f = el("div", "app-field");
      f.append(el("span", "app-field-label", label), control);
      dlg.appendChild(f);
    };
    const parentSel = el("select", "app-input") as HTMLSelectElement;
    for (const p of parents) {
      const op = el("option", "", pathOf(drivers, p.id).join(" › ")) as HTMLOptionElement;
      op.value = p.id;
      parentSel.appendChild(op);
    }
    field("Under", parentSel);
    const kindSel = el("select", "app-input") as HTMLSelectElement;
    for (const [v, l] of [["driver", "A driver — enters the parent's formula (units should match)"], ["leading", "A leading indicator — influences, no formula"]] as const) {
      const op = el("option", "", l) as HTMLOptionElement;
      op.value = v;
      kindSel.appendChild(op);
    }
    field("As", kindSel);
    const foot = el("div", "app-modal-footer");
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => scrim.remove());
    const go = btn("Promote", "app-btn app-btn-primary");
    go.addEventListener("click", () => {
      void (async () => {
        const parent = parents.find((p) => p.id === parentSel.value);
        if (!parent) return;
        // promoted as a driver, its readings become the new driver's: asked first
        if (kindSel.value !== "leading" && o.beforeMerge && !(await o.beforeMerge(m, ""))) return;
        // made once: a second try writes the same driver
        const n = newNode(o.site(), parent.id, m.name);
        go.disabled = true;
        n.unit = m.unit;
        n.kind = kindSel.value === "leading" ? "leading" : "driver";
        n.cadence = parent.cadence;
        n.order = drivers.filter((d) => d.parentId === parent.id).length + 1;
        n.source = "initiative metric";
        const put = async () => {
          await saveDriver(n);
          if (!drivers.includes(n)) drivers.push(n);
          m.driverId = n.id;
          m.driverLink = n.kind === "leading" ? "leads" : "drives";
          m.kind = "driver";
          scrim.remove();
          if (o.onLinked) await o.onLinked(m);
          changed();
        };
        if (!(await guardSave(`promote|${n.id}`, `“${m.name}” in the value driver tree`, put(), put, true))) go.disabled = false;
      })();
    });
    foot.append(cancel, go);
    dlg.appendChild(foot);
    scrim.appendChild(dlg);
    document.body.appendChild(scrim);
  };

  void loadDrivers().then(paint);
  paint();
  return { refresh: () => void loadDrivers().then(paint) };
}
