// Hub → Value drivers (P9c, spec §3.3 / §3.5): the site's tree with its
// numbers. Modes: Read (the tree, one period at a time, a comparison
// series' delta chips) · Edit values (the indented rows table — exactly
// four fixed series, computed rows grey ⨍, leaves editable; Actual is
// DERIVED from the driver's dated series, entered as dated points) ·
// Simulate (P9d). Editing is a permission: superadmins + the standard
// role named in Settings → Value drivers.

import { keepFresh, sameData } from "../../keepFresh";
import { el, clear } from "../../../../shared/ui/dom";
import { helpShapes } from "../../help/dot";
import { helpButton, helpName, helpNone, helpSurface } from "../../help/help";
import DRV_SHAPES from "../../help/shapes/drv.generated.json";
import { showLoading } from "../../loading";
import { currentViewer } from "../../runtime";
import { guardSave } from "../../prompts";
import { appPalettes, improvementSettingsJson, orgJson, prioritySettingsJson } from "../../store/config";
import { paletteMap } from "../../../../shared/palette";
import { listPeople, viewerPerson } from "../../store/people";
import { listDrivers, saveDriver } from "../../store/valueDrivers";
import { allSiteProcessRoots, listProcessNodes } from "../../store/processes";
import { NO_PROCESS_FILTER, ProcessFilter, buildProcessTree, matchesProcessFilter } from "../../processes/model";
import { mountProcessFilterBar } from "../../../../shared/ui/processPicker";
import { driverActual, listDriverPoints, listDriverRaw, putDriverPoint, refoldDriverPeriod, writePeriodSpread } from "../../store/driverSeries";
import { parseOrgTree } from "../../../../shared/schema/meeting";
import { nowIso, todayIso } from "../../../../shared/schema/id";
import { parsePrioritySettings, periodFor, periodWindow, nextPeriod, prevPeriod, ragPaletteKey } from "../../priorities/model";
import { driverGridSource, GridHandle, renderValueGrid } from "./grid";
import { parseImprovementSettings, roleFillersAt } from "../templateModel";
import { CADENCE_LABELS, DriverNode, childrenOf, formatValue, isLeaf, pathOf, PLANNED_SERIES, Series, setValue, valueOf, isNumeric, stateOf } from "./model";
import { computeTree, formulaInWords } from "./formula";
import { renderTree, SERIES_LABELS, TreeHandle } from "./tree";
import { packWords, readPack } from "./importPack";
import { driverCopy } from "./driverMerge";
import { renderSimulate } from "./simulate";
import { listInitiatives } from "../../store/initiatives";
import { Initiative } from "../initiativeModel";

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

type Mode = "read" | "simulate";

// help callouts (docs/help/drivers.md): the tree, and a driver's popup
helpShapes(DRV_SHAPES);

export function mountValueDrivers(parent: HTMLElement): () => void {
  const wrap = el("div", "app-vd-wrap");
  parent.appendChild(wrap);
  const stopLoading = showLoading(wrap);
  let dead = false;
  const cleanups: (() => void)[] = [];

  void (async () => {
    const viewer = currentViewer();
    const [treeRaw, impRaw, prRaw, me, roster, palettes, processNodes, siteRoots] = await Promise.all([
      orgJson(),
      improvementSettingsJson(),
      prioritySettingsJson(),
      viewer ? viewerPerson(viewer.objectId).catch(() => null) : Promise.resolve(null),
      listPeople().catch(() => []),
      appPalettes().catch(() => ({ states: [], titles: [] })),
      listProcessNodes().catch(() => []),
      allSiteProcessRoots().catch(() => ({}) as Record<string, string>),
    ]);
    const stateColors = paletteMap(palettes.states);
    const ragColor = (rag: "green" | "amber" | "red"): string => stateColors[ragPaletteKey(rag)] ?? "#9a948a";
    if (dead) return;
    stopLoading();
    const sites = parseOrgTree(treeRaw).map((s) => s.site);
    const imp = parseImprovementSettings(impRaw);
    const periodSettings = parsePrioritySettings(prRaw).period;
    // the by-process view (term-store-proposal §6): dims the rest
    const processTree = buildProcessTree(processNodes);
    // "This site" or "Across sites" — a central pick holds when the site changes (decision 7)
    let processFilter: ProcessFilter = NO_PROCESS_FILTER;
    let site = sites.includes(me?.site ?? "") ? (me?.site ?? "") : (sites[0] ?? "");
    let period = periodFor(periodSettings, todayIso());
    let mode: Mode = "read";
    let series: Series = "plan";
    let compare: Series | "" = "";
    const actor = { whoId: viewer?.objectId ?? "", who: me?.who ?? viewer?.name ?? "" };
    void roster;

    const canEdit = (): boolean => {
      if (me?.role === "superadmin") return true;
      const role = imp.standardRoles.find((r) => r.key === imp.vdtEditorRole);
      return role !== undefined && roleFillersAt(role, site).some((p) => p.whoId === actor.whoId);
    };

    let nodes: DriverNode[] = [];
    let initiatives: Initiative[] = [];
    /** Leaf actuals for the period, folded from each driver's series. */
    let actuals = new Map<string, number | null>();
    /** Non-numeric drivers' latest state in the period. */
    let states = new Map<string, { label: string; color: string }>();
    let tree: TreeHandle | null = null;
    /** The open driver popup's grid (2026-09-09). */
    let gridHandle: GridHandle | null = null;

    const windowFor = () => periodWindow(periodSettings, period) ?? { from: "1900-01-01", to: "2999-12-31" };

    /** The period's readings of these drivers, read and not yet shown. */
    const readActuals = async (nodes: DriverNode[]) => {
      const w = windowFor();
      const leaves = nodes.filter((n) => isLeaf(nodes, n) && isNumeric(n));
      const got = await Promise.all(leaves.map((n) => driverActual(n.id, w.from, w.to, n.cadence, n.aggregate).catch(() => null)));
      const stateful = nodes.filter((n) => !isNumeric(n));
      const raws = await Promise.all(stateful.map((n) => listDriverRaw(n.id, w.from, w.to, n.tracking).catch(() => [])));
      const statesNow = new Map(
        stateful.map((n, i) => {
          const last = [...raws[i]].sort((a, b) => (a.date + a.shift < b.date + b.shift ? -1 : 1)).pop();
          const st = stateOf(n.tracking, last ? last.value : "");
          return [n.id, { label: st.label, color: st.rag ? ragColor(st.rag) : "#9a948a" }] as const;
        })
      );
      return { actuals: new Map(leaves.map((n, i) => [n.id, got[i]] as const)), states: statesNow };
    };
    const loadActuals = async () => {
      ({ actuals, states } = await readActuals(nodes));
    };

    const load = async () => {
      [nodes, initiatives] = await Promise.all([listDrivers(site), listInitiatives().catch(() => [])]);
      await loadActuals();
      if (dead) return;
      render();
    };

    /** The numbers for a series: actuals ride in as leaf overrides. */
    const numbers = (s: Series): Map<string, number | null> =>
      computeTree(nodes, period, s, s === "actual" ? actuals : new Map());

    // ---- header (the Priorities/Improvement bar metric) --------------------------
    const renderHeader = (): HTMLElement => {
      const head = el("div", "app-im-head");
      const title = el("div", "app-cp-tvorg");
      title.appendChild(el("span", "app-cp-tvorg-lead", "Value drivers"));
      title.appendChild(el("span", "app-cp-tvorg-sep", " | "));
      const siteSel = el("select", "app-input app-vd-sitesel") as HTMLSelectElement;
      for (const s of sites) {
        const o = el("option", "", s) as HTMLOptionElement;
        o.value = s;
        if (s === site) o.selected = true;
        siteSel.appendChild(o);
      }
      siteSel.addEventListener("change", () => {
        site = siteSel.value;
        void load();
      });
      title.appendChild(helpName("drv.values.site", siteSel));
      head.appendChild(title);
      // period pager
      const pager = helpName("drv.values.period", el("div", "app-vd-pager"));
      const prev = btn("‹", "app-btn app-cp-tvbtn");
      const p0 = prevPeriod(periodSettings, period);
      prev.disabled = p0 === "";
      prev.title = p0 !== "" ? p0 : "";
      prev.addEventListener("click", () => {
        period = p0;
        void loadActuals().then(render);
      });
      const cur = el("span", "app-vd-period", period);
      const next = btn("›", "app-btn app-cp-tvbtn");
      const p1 = nextPeriod(periodSettings, period);
      next.disabled = p1 === "";
      next.title = p1;
      next.addEventListener("click", () => {
        period = p1;
        void loadActuals().then(render);
      });
      pager.append(prev, cur, next);
      head.appendChild(pager);
      // mode seg
      const seg = el("div", "app-docs-seg");
      const modes: [Mode, string][] = [["read", "Read"]];
      for (const [m, l] of modes) {
        const b = btn(l, "app-docs-segbtn" + (mode === m ? " app-docs-segbtn-on" : ""));
        b.addEventListener("click", () => {
          mode = m;
          render();
        });
        seg.appendChild(b);
      }
      // Simulate is parked for now (Ben, 2026-09-09) — the code stays
      head.appendChild(seg);
      return head;
    };

    // ---- read: the tree with numbers ------------------------------------------------
    const renderRead = (): HTMLElement => {
      const box = el("div", "app-vd-readwrap");
      const bar = el("div", "app-vd-readbar");
      const showSel = helpName("drv.values.show", el("select", "app-input app-vd-sel") as HTMLSelectElement);
      for (const s of ["plan", "forecast", "actual"] as Series[]) {
        const o = el("option", "", SERIES_LABELS[s]) as HTMLOptionElement;
        o.value = s;
        if (s === series) o.selected = true;
        showSel.appendChild(o);
      }
      showSel.addEventListener("change", () => {
        series = showSel.value as Series;
        render();
      });
      const cmpSel = helpName("drv.values.compare", el("select", "app-input app-vd-sel") as HTMLSelectElement);
      const noneO = el("option", "", "No comparison") as HTMLOptionElement;
      noneO.value = "";
      cmpSel.appendChild(noneO);
      for (const s of ["plan", "forecast", "actual"] as Series[]) {
        const o = el("option", "", `vs ${SERIES_LABELS[s].toLowerCase()}`) as HTMLOptionElement;
        o.value = s;
        if (s === compare) o.selected = true;
        cmpSel.appendChild(o);
      }
      cmpSel.addEventListener("change", () => {
        compare = cmpSel.value as Series | "";
        render();
      });
      bar.append(el("span", "app-field-label", "Show"), showSel, cmpSel);
      // the cascading picker (Ben, 2026-10-12), dimming the drivers outside
      // the pick — the site's own tree, or a central process across sites
      const procHost = helpName("drv.values.process", el("span", "app-vd-procpick-filter"));
      const procBar = mountProcessFilterBar(procHost, {
        tree: processTree,
        siteRoots,
        site,
        filter: processFilter,
        selectClass: "app-input app-vd-sel",
        onChange: (f) => {
          processFilter = f;
          render();
        },
      });
      if (procBar) bar.append(el("span", "app-field-label", "Process"), procHost);
      else processFilter = { ...processFilter, value: "" };
      bar.appendChild(el("span", "app-cp-muted app-vd-readhint", canEdit() ? "Click a driver to enter its values." : "Click a driver to see its values."));
      if (canEdit()) {
        const imp = btn("Import from finance pack…", "app-btn app-vd-importbtn");
        imp.title = "Paste rows of: driver name, plan, forecast";
        imp.addEventListener("click", () => openImport());
        bar.appendChild(helpName("drv.values.import", imp));
      }
      box.appendChild(bar);
      const host = el("div");
      box.appendChild(host);
      tree?.destroy();
      tree = renderTree(nodes, {
        host,
        mode: "values",
        dim: new Set(processFilter.value === "" ? [] : nodes.filter((n) => !matchesProcessFilter(processTree, n.processNodeId, processFilter)).map((n) => n.id)),
        values: numbers(series),
        compare: compare !== "" ? numbers(compare) : undefined,
        compareLabel: compare !== "" ? SERIES_LABELS[compare].toLowerCase() : undefined,
        states,
        onSelect: (id) => {
          const n = nodes.find((x) => x.id === id);
          if (n) openDriverDialog(n);
        },
      });
      return box;
    };

    // ---- the driver popup (Ben, 2026-09-09: the grid opens from the tree;
    // no Edit values mode) — this period's baseline / plan / forecast /
    // actual on top, the unbounded grid beneath for a leaf; a computed
    // driver shows its formula and numbers read-only.
    const openDriverDialog = (n: DriverNode) => {
      const leaf = isLeaf(nodes, n);
      const numeric = isNumeric(n);
      const editable = canEdit();
      const scrim = el("div", "app-modal-overlay");
      const box = el("div", "app-modal app-modal-wide app-vg-modal app-vd-dialog");
      const path = pathOf(nodes, n.id);
      const titleRow = el("div", "app-modal-titlerow");
      titleRow.append(el("div", "app-modal-title", n.name), helpButton("drv.driver", box));
      box.appendChild(titleRow);
      const meta = helpName("drv.driver.about", el("div", "app-modal-note"));
      meta.append(
        el("span", undefined, [path.length > 1 ? path.slice(0, -1).join(" › ") : "Top level", CADENCE_LABELS[n.cadence], !numeric ? (n.tracking.kind === "goodbad" ? "good / bad" : "picklist") : n.unit || "no unit", !numeric ? "" : leaf ? `folds by ${n.aggregate}` : "computed", n.kind === "leading" ? "leading" : ""].filter((x) => x !== "").join(" · "))
      );
      if (n.source !== "" || n.sourceUrl !== "") {
        meta.appendChild(el("span", undefined, " · "));
        if (n.sourceUrl !== "") {
          const a = el("a", "app-link", n.source || "source") as HTMLAnchorElement;
          a.href = n.sourceUrl;
          a.target = "_blank";
          a.rel = "noopener";
          meta.appendChild(a);
        } else meta.appendChild(el("span", undefined, n.source));
      }
      box.appendChild(meta);
      if (!leaf) box.appendChild(helpName("drv.driver.formula", el("div", "app-cp-muted", `⨍ ${formulaInWords(n.formula, nodes)}`)));
      // a good / bad or picklist driver: its latest state (numeric drivers
      // show nothing above the grid — the period's plan / forecast / actual
      // are folds of the buckets, seen on the tree; Ben, 2026-09-09)
      if (!numeric) {
        const st = states.get(n.id);
        const cell = el("div", "app-vd-periodcell app-vd-periodcell-act app-vd-latest");
        cell.appendChild(el("span", "app-vd-periodlbl", "Latest state"));
        const chip = el("span", "app-vd-statechip", st?.label || "no reading");
        if (st && st.label !== "") chip.style.background = st.color;
        else chip.classList.add("app-vd-statechip-none");
        cell.appendChild(chip);
        box.appendChild(cell);
      }
      // the grid (leaves): targets · limits · actuals per bucket, unbounded
      const host = el("div");
      box.appendChild(host);
      const w = windowFor();
      gridHandle?.destroy().catch(() => undefined);
      gridHandle = null;
      // on the page before the grid renders, so it can fit its page to the width
      scrim.appendChild(box);
      document.body.appendChild(scrim);
      if (leaf) {
        gridHandle = renderValueGrid({
          host,
          source: driverGridSource(n, { target: null, lsl: null, usl: null }, !editable),
          home: w,
          ragColor,
          csvName: `${n.name}-${period}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase(),
          onSaved: () => {
            // the period's plan / forecast / actual re-fold from the buckets
            void Promise.all([loadActuals(), guardSave(`driver|${n.id}`, `the ${period} figures of “${n.name}”`, refoldDriverPeriod(n, period, w, actor, saveDriver), () => saveDriver(n))]).then(() => {
              if (!dead) render();
            });
          },
          footer: (api) => {
            if (!editable || !numeric) return [];
            const dated = btn("＋ Dated reading", "app-link");
            dated.title = "A reading on any date or shift — several in one period fold at the driver's aggregate";
            dated.addEventListener("click", () => openEnterActual(n, () => void api.refresh()));
            return [helpName("drv.driver.dated", dated)];
          },
        });
      } else {
        const kids = childrenOf(nodes, n.id);
        if (kids.length > 0) box.appendChild(el("div", "app-cp-muted", `Values come from ${kids.map((k) => k.name).join(", ")} — open one of them to enter numbers.`));
      }
      const foot = el("div", "app-modal-footer");
      const close = helpName("drv.driver.done", btn("Done", "app-btn app-btn-primary"));
      close.addEventListener("click", () => {
        close.disabled = true;
        const g = gridHandle;
        gridHandle = null;
        void (g ? g.destroy() : Promise.resolve()).then(() => {
          scrim.remove();
          void loadActuals().then(() => {
            if (!dead) render();
          });
        });
      });
      foot.appendChild(close);
      box.appendChild(foot);
    };

    /** A dated point on the driver's ONE actuals series. */
    const openEnterActual = (n: DriverNode, onDone?: () => void) => {
      const scrim = el("div", "app-modal-overlay");
      const box = el("div", "app-modal");
      box.appendChild(el("div", "app-modal-title", `Actual — ${n.name}`));
      box.appendChild(el("div", "app-modal-note", `${CADENCE_LABELS[n.cadence]} · ${n.unit || "no unit"} · folds by ${n.aggregate}. A trend card linked to this driver records the same values.`));
      const w = windowFor();
      const field = (label: string, control: HTMLElement) => {
        const f = el("div", "app-field");
        f.append(el("span", "app-field-label", label), control);
        box.appendChild(f);
      };
      const date = el("input", "app-input") as HTMLInputElement;
      date.type = "date";
      const today = todayIso();
      date.value = today >= w.from && today <= w.to ? today : w.to;
      field(n.cadence === "annually" ? "Date (any day in the year)" : n.cadence === "quarterly" ? "Date (any day in the quarter)" : n.cadence === "monthly" ? "Date (any day in the month)" : "Date", date);
      let shift: HTMLInputElement | null = null;
      if (n.cadence === "shiftly") {
        shift = el("input", "app-input") as HTMLInputElement;
        shift.placeholder = "Shift (e.g. D, N, A)";
        field("Shift", shift);
      }
      const val = el("input", "app-input") as HTMLInputElement;
      val.type = "number";
      val.step = "any";
      field(`Value (${n.unit || "number"})`, val);
      const refused = el("div", "app-cp-err");
      refused.setAttribute("role", "alert");
      box.appendChild(refused);
      const recent = el("div", "app-vd-recent");
      box.appendChild(recent);
      void listDriverPoints(n.id, w.from, w.to).then((pts) => {
        if (pts.length === 0) return;
        recent.appendChild(el("div", "app-field-label", `Recorded this period (${pts.length})`));
        for (const p of pts.slice(-6).reverse()) recent.appendChild(el("div", "app-cp-muted", `${p.date}${p.shift !== "-" ? " · " + p.shift : ""} — ${formatValue(p.value, n.unit, n.format)}`));
      });
      const foot = el("div", "app-modal-footer");
      const cancel = btn("Cancel", "app-link");
      cancel.addEventListener("click", () => scrim.remove());
      const save = btn("Record", "app-btn app-btn-primary");
      save.addEventListener("click", () => {
        const v = Number(val.value);
        if (val.value.trim() === "" || !Number.isFinite(v) || date.value === "") return;
        save.disabled = true;
        void (async () => {
          try {
            await putDriverPoint(n.id, date.value, shift?.value.trim() || "-", n.format.percent ? v / 100 : v);
          } catch (err) {
            refused.textContent = `Not recorded: ${err instanceof Error ? err.message : String(err)}`;
            save.disabled = false;
            return;
          }
          scrim.remove();
          await loadActuals();
          if (onDone) onDone();
          else render();
        })();
      });
      foot.append(cancel, save);
      box.appendChild(foot);
      scrim.appendChild(box);
      document.body.appendChild(scrim);
      val.focus();
    };

    /** Paste "name, plan, forecast" rows (importPack.ts reads them). What
     *  will be stored is listed as it is pasted; what cannot be read is
     *  listed too, and is never stored. */
    const openImport = () => {
      const scrim = el("div", "app-modal-overlay");
      const box = el("div", "app-modal app-modal-pinned");
      box.appendChild(el("div", "app-modal-title", `Import from finance pack — ${period}`));
      box.appendChild(el("div", "app-modal-note", "One driver per line: name, plan, forecast. Paste it from Excel, or type it with commas. Leave a value blank to keep it. A period value spreads over the driver's buckets."));
      const body = el("div", "app-cp-modal-body");
      box.appendChild(body);
      const ta = el("textarea", "app-input") as HTMLTextAreaElement;
      ta.rows = 8;
      ta.placeholder = 'Saleable volume, "2,000", "1,950"\nUnit margin, 5450,';
      const out = el("div", "app-vd-recent");
      out.setAttribute("role", "status");
      body.append(ta, out);
      const foot = el("div", "app-modal-footer");
      const cancel = btn("Close", "app-link");
      cancel.addEventListener("click", () => scrim.remove());
      const go = btn("Import", "app-btn app-btn-primary");
      const say = (parts: { head: string; lines: string[] }[]) => {
        clear(out);
        for (const p of parts.filter((x) => x.lines.length > 0)) {
          out.appendChild(el("div", "app-field-label", p.head));
          for (const l of p.lines) out.appendChild(el("div", "app-cp-muted", l));
        }
      };
      const preview = () => {
        const r = readPack(ta.value, nodes);
        go.disabled = r.rows.length === 0;
        say([{ head: `Will be stored for ${period}`, lines: r.rows.map(packWords) }, { head: "Will not be stored", lines: r.problems }]);
      };
      ta.addEventListener("input", preview);
      preview();
      go.addEventListener("click", () => {
        void (async () => {
          const r = readPack(ta.value, nodes);
          const w = windowFor();
          const stored: string[] = [];
          const refused: string[] = [];
          go.disabled = ta.disabled = true;
          for (const row of r.rows) {
            const { values, history } = driverCopy(row.node);
            try {
              // a period plan / forecast spreads over the buckets
              if (row.plan !== undefined) await writePeriodSpread(row.node, period, w, "plan", row.plan, actor, saveDriver);
              if (row.forecast !== undefined) await writePeriodSpread(row.node, period, w, "forecast", row.forecast, actor, saveDriver);
              stored.push(packWords(row));
            } catch (err) {
              console.warn("finance pack: a driver was not stored", err);
              Object.assign(row.node, { values, history }); // the tree shows what is stored
              refused.push(`${packWords(row)} (${err instanceof Error ? err.message : String(err)})`);
            }
          }
          go.disabled = refused.length === 0;
          ta.disabled = false;
          say([
            { head: "Not saved. Press Import to try again.", lines: refused },
            { head: `Stored for ${period}`, lines: stored },
            { head: "Not stored", lines: r.problems },
          ]);
          if (stored.length > 0) render();
        })();
      });
      foot.append(cancel, go);
      box.appendChild(foot);
      scrim.appendChild(box);
      document.body.appendChild(scrim);
      ta.focus();
    };

    let simTeardown: (() => void) | null = null;
    const renderSimulateMode = (): HTMLElement => {
      const host = el("div", "app-vd-simhost");
      const inTree = initiatives.filter((i) => i.status === "active" && i.metrics.some((m) => m.driverId && nodes.some((n) => n.id === m.driverId)));
      simTeardown?.();
      simTeardown = renderSimulate({
        host,
        nodes,
        period,
        site,
        initiatives: inTree,
        actor,
        window: windowFor(),
        canAdopt: canEdit(),
        onAdopted: async () => {
          await load();
        },
      });
      return host;
    };
    const render = () => {
      simTeardown?.();
      simTeardown = null;
      clear(wrap);
      if (mode === "read") helpSurface("drv.values", wrap);
      else helpNone(wrap);
      wrap.appendChild(renderHeader());
      wrap.appendChild(mode === "read" ? renderRead() : renderSimulateMode());
    };

    const since = Date.now();
    await load();
    // the tab pressed again, or the window returned to (Ben, 2026-12-29)
    cleanups.push(
      keepFresh({
        tabs: ["drivers"],
        root: wrap,
        tables: ["drivers", "readings", "initiatives"],
        since,
        // a simulation is the person's own working, never redrawn
        busy: () => dead || mode !== "read",
        read: async (moved) => {
          const at = { site, period };
          const [nodesNow, initsNow] = await Promise.all([moved.has("drivers") ? listDrivers(site) : nodes, moved.has("initiatives") ? listInitiatives() : initiatives]);
          const got = moved.has("drivers") || moved.has("readings") ? await readActuals(nodesNow) : { actuals, states };
          // another site or period was chosen meanwhile: that has read its own
          if (dead || at.site !== site || at.period !== period) return null;
          const differs = !(sameData(nodesNow, nodes) && sameData(got, { actuals, states }));
          initiatives = initsNow; // drawn only in a simulation
          if (!differs) return null;
          return () => {
            nodes = nodesNow;
            ({ actuals, states } = got);
            render();
          };
        },
      })
    );
  })().catch((err) => {
    stopLoading();
    wrap.appendChild(el("div", "app-board-note", `Value drivers could not load: ${err instanceof Error ? err.message : String(err)}`));
  });

  return () => {
    dead = true;
    for (const fn of cleanups) fn();
    wrap.remove();
    document.querySelectorAll(".app-vd-dialog").forEach((d) => d.parentElement?.remove());
  };
}


