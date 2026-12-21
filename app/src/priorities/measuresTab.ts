// The priority popup's Objectives tab for a priority that has its ONE
// list of measures (2026-11-27, R5 of the 2026-11-25 round, report 20).
// The rules are measures.ts (pure, tested).
//
// TWO VIEWS in the tab's own space (report 10, issue review 2026-12-08:
// one tab did four jobs, and the charts came last):
//   charts  one chart a measure, in the list's order, and nothing else.
//           An own measure's chart carries "Update values"; a measure
//           that is an initiative's is read-only and carries "Open
//           initiative", where its readings are entered.
//   panel   for those who manage the priority, behind "Edit objectives"
//           at the right end of the popup's tab strip (Ben, 2026-12-09:
//           it was "Measures", in a blank row of its own): the list and
//           its order, Add measure, and the
//           definitions of the priority's own measures (ownMetricsTab.ts,
//           without its charts). "Done", in the same place, goes back.
// The list saves as it goes, so the panel has no Save.
//
// A referenced measure is never a copy: its readings are its
// initiative's, entered there.

import { clear, el } from "../../../shared/ui/dom";
import type { MetricValue } from "../improvement/metricValues";
import type { Initiative } from "../improvement/initiativeModel";
import { staleTag } from "../improvement/staleMark";
import { promptChoice, promptConfirm } from "../prompts";
import { chartedMeasures, GONE_WORDS, hasMeasure, measureRows, moveMeasure, roomFor, setMeasures, similarMetrics, syncOwn } from "./measures";
import { MEASURE_CAP, Measure, OWN_SERIES_BOARD, Priority, isOwnMeasure, ragPaletteKey } from "./model";
import type { TemplateMetric } from "../improvement/templateModel";
import { defaultTheme } from "../../../shared/tokens";
import { chartSpanOf, parseDay } from "../../../shared/schema/buckets";
import { helpName } from "../help/help";

export interface MeasureChoice {
  initiativeId: string;
  title: string;
  inheritedFrom: string;
  metrics: { key: string; name: string; objective: string; plan: string; actual: string; rag: "green" | "amber" | "red" | null; stale?: string }[];
}

export interface MeasuresOpts {
  host: HTMLElement;
  /** The right end of the popup's tab strip: "Edit objectives" sits
   *  there, so the charts start straight under the tabs. On a narrow
   *  popup, where the tabs fill the strip, the tab's own slim row holds
   *  it instead (CSS picks one). */
  toolsHost?: HTMLElement;
  /** The live priority; `measures` is defined. */
  priority: Priority;
  /** Manages the owning org: may change the list. */
  canManage: boolean;
  /** May define and fill in the priority's own measures. */
  canEditOwn: boolean;
  ownValues: () => MetricValue[];
  /** The metrics that can be referenced: the initiatives under the
   *  priority (and its child priorities) that carry any. */
  choices: () => MeasureChoice[];
  /** Every initiative under the priority, confidential ones included. */
  linkedIds: () => Set<string>;
  initiativeById: (id: string) => Initiative | null;
  palette: Record<string, string>;
  /** Write the priority, then repaint the screen behind. */
  save: () => Promise<void>;
  refreshOwn: () => Promise<void>;
  /** Open an initiative's board (the popup closes). */
  openInitiative: (boardId: string) => void;
}

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export function mountMeasures(o: MeasuresOpts): void {
  const p = o.priority;
  const list = (): Measure[] => p.measures ?? [];
  const err = el("div", "app-cp-err", "");
  const head = el("div", "app-ms-head");
  const rowsBox = el("div", "app-ms-rows");
  const addBox = el("div", "app-ms-add");
  const ownHead = el("div", "app-cp-ov-group");
  const ownHost = helpName("pri.popup.obj.own", el("div", "app-cp-ov-ownmetrics"));
  // the two views: the bar holds the one button that swaps them
  const bar = el("div", "app-ms-bar");
  const chartsBox = helpName("pri.popup.obj.charts", el("div", "app-ms-charts"));
  // the priority's optional chart span (issue review 2026-12-21, issue
  // 8): set here by those who manage it, seen by everyone on the charts
  const spanBox = helpName("pri.popup.obj.span", el("div", "app-ms-span"));
  const panel = el("div", "app-ms-panel");
  panel.append(head, spanBox, rowsBox, addBox, err, ownHead, ownHost);
  o.host.append(bar, chartsBox, panel);
  const mayArrange = o.canManage || o.canEditOwn;
  let view: "charts" | "panel" = "charts";
  let adding = false;
  let busy = false;

  // ---- the charts: one a measure --------------------------------------
  let unmountCharts: () => void = () => undefined;
  let chartRun = 0;
  const mountCharts = async () => {
    const run = ++chartRun;
    unmountCharts();
    unmountCharts = () => undefined;
    clear(chartsBox);
    const measures = list();
    if (measures.length === 0) {
      chartsBox.appendChild(el("div", "app-cp-muted app-ms-none", "No measure set"));
      return;
    }
    const linked = o.linkedIds();
    const { drawn, gone } = chartedMeasures<TemplateMetric>(measures, p.ownMetrics ?? [], (id) => {
      const i = o.initiativeById(id);
      return i === null ? null : { linked: linked.has(id), metrics: i.metrics };
    });
    if (gone > 0) {
      chartsBox.appendChild(
        helpName(
          "pri.popup.obj.gone",
          el("div", "app-ms-gonenote", `${gone} measure${gone === 1 ? "" : "s"} cannot be drawn: ${gone === 1 ? "its" : "their"} metric or initiative has gone.${o.canManage ? " Press Edit objectives to see which." : ""}`)
        )
      );
    }
    if (drawn.length === 0) return;
    // a span is someone's choice, not the usual view: the charts say so
    const sp = p.chartSpan;
    if (sp) {
      const day = (d: string): string => parseDay(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
      const words = sp.from !== "" && sp.to !== "" ? `${day(sp.from)} to ${day(sp.to)}` : sp.from !== "" ? `from ${day(sp.from)}` : `to ${day(sp.to)}`;
      chartsBox.appendChild(helpName("pri.popup.obj.spannote", el("div", "app-ms-spannote", `Charts show ${words}.`)));
    }
    // a referenced measure's readings live on its initiative's board:
    // which card holds them is in that board's manifest
    const refs = drawn.filter((d): d is Extract<typeof d, { kind: "ref" }> => d.kind === "ref");
    const boardIds = [...new Set(refs.map((r) => o.initiativeById(r.initiativeId)?.boardId ?? "").filter((x) => x !== ""))];
    const [{ getBoard }, { parseManifest }, { metricLocation }, { ownMetricLocation }, { mountMetricsCard }] = await Promise.all([
      import("../store/boards"),
      import("../store/mappers"),
      import("../improvement/metricLocation"),
      import("../improvement/metricValues"),
      import("../improvement/metricsCard"),
    ]);
    const boards = new Map<string, { slots: { cardType: string; cardId: string; settings: Record<string, unknown> }[]; metricsCardId: string }>();
    await Promise.all(
      boardIds.map(async (id) => {
        const b = await getBoard(id).catch(() => null);
        const slots = b ? parseManifest(b.manifestRaw).slots : [];
        boards.set(id, { slots, metricsCardId: slots.find((sl) => sl.cardType === "MetricsCard")?.cardId ?? "" });
      })
    );
    if (run !== chartRun || !chartsBox.isConnected || view !== "charts") return;
    const byKey = new Map(drawn.map((d) => [d.key, d]));
    const host = el("div", "app-cp-ov-chartercard-scroll app-cp-ov-owncharts");
    chartsBox.appendChild(host);
    unmountCharts = mountMetricsCard({
      host,
      title: "",
      boardId: OWN_SERIES_BOARD,
      cardId: p.id,
      outputJson: "",
      people: [],
      theme: defaultTheme(),
      readOnly: false,
      settings: {},
      instanceKey: "",
      instanceWhen: "",
      actions: [],
      palette: o.palette,
      sources: [],
      viewer: { whoId: "", who: "" },
      onSave: () => undefined,
      onActions: () => undefined,
      source: {
        span: p.chartSpan,
        // a star is an initiative's word, not the priority's
        metrics: drawn.map((d) => {
          const { primary: _star, ...rest } = d.metric;
          void _star;
          return { ...rest, key: d.key };
        }),
        site: p.org.site,
        sites: refs.map((r) => o.initiativeById(r.initiativeId)?.org.site ?? ""),
        locate: (m, driver) => {
          const d = byKey.get(m.key);
          if (d && d.kind === "ref") {
            const i = o.initiativeById(d.initiativeId);
            const b = boards.get(i?.boardId ?? "");
            return metricLocation(d.metric, i?.boardId ?? "", b?.metricsCardId ?? "", b?.slots ?? [], driver);
          }
          return ownMetricLocation(p.id, d ? d.metric : m, driver);
        },
        emptyNote: "",
        ownerWords: "this priority's readings",
        // its own measures are filled in here by whoever may; a measure
        // that is an initiative's is read here and filled in there
        readOnlyFor: (m) => byKey.get(m.key)?.kind === "ref" || !o.canEditOwn,
        // which initiative a referenced measure is read from
        noteFor: (m) => {
          const d = byKey.get(m.key);
          return d && d.kind === "ref" ? (o.initiativeById(d.initiativeId)?.title ?? "") : "";
        },
        titleActionFor: (m) => {
          const d = byKey.get(m.key);
          if (!d || d.kind !== "ref") return null;
          const i = o.initiativeById(d.initiativeId);
          if (!i || i.boardId === "") return null;
          return { label: "Open initiative", title: `Its readings are entered on “${i.title}”.`, run: () => o.openInitiative(i.boardId) };
        },
        onValuesChanged: () => void o.refreshOwn(),
      },
    });
  };

  /** The one button that swaps the views. Over the charts it has the
   *  bar to itself; in the panel it ends the panel's own head row,
   *  beside "Add measure" (Ben, 2026-12-09: the two were stacked). */
  const swapButton = (): HTMLButtonElement => {
    const swap = btn(view === "charts" ? "Edit objectives" : "Done", view === "charts" ? "app-btn" : "app-btn app-btn-primary");
    swap.title = view === "charts" ? "The measures and their order, Add measure, and this priority's own measures" : "Back to the charts";
    swap.addEventListener("click", () => show(view === "charts" ? "panel" : "charts"));
    return helpName("pri.popup.obj.edit", swap);
  };
  if (o.toolsHost) bar.classList.add("app-ms-bar-narrow");
  const paintBar = () => {
    clear(bar);
    if (o.toolsHost) clear(o.toolsHost);
    if (!mayArrange || view !== "charts") return;
    bar.appendChild(swapButton());
    if (o.toolsHost) {
      const tool = swapButton();
      tool.classList.add("app-cp-ov-tabtool");
      o.toolsHost.appendChild(tool);
    }
  };
  const show = (next: "charts" | "panel") => {
    view = next;
    adding = false;
    panel.hidden = view !== "panel";
    chartsBox.hidden = view !== "charts";
    paintBar();
    if (view === "charts") void mountCharts();
    else {
      // the charts are out of sight while the measures are arranged
      chartRun++;
      unmountCharts();
      unmountCharts = () => undefined;
      clear(chartsBox);
      paint();
    }
  };

  /** Put a new list on the priority and save it. */
  const commit = async (next: Measure[]) => {
    if (busy) return;
    busy = true;
    err.textContent = "";
    const was = list();
    setMeasures(p, next);
    try {
      await o.save();
    } catch (e) {
      setMeasures(p, was);
      err.textContent = "The measures could not be saved. Check the connection and try again.";
      console.warn("measures: save failed", e);
    }
    busy = false;
    if (o.host.isConnected) paint();
  };

  const closeMenus = () => rowsBox.querySelectorAll(".app-ms-menu").forEach((m) => m.remove());
  document.addEventListener("pointerdown", (e) => {
    if (!(e.target instanceof Element) || e.target.closest(".app-ms-menu, .app-ms-kebab") === null) closeMenus();
  });

  /** The chart span's row: two date boxes and a ✕ that clears both. It
   *  saves as it goes, like the list; a date still being typed is not
   *  one, and saves nothing. */
  const paintSpan = () => {
    clear(spanBox);
    if (!o.canManage) return;
    const from = el("input", "app-input app-ms-spandate") as HTMLInputElement;
    const to = el("input", "app-input app-ms-spandate") as HTMLInputElement;
    for (const b of [from, to]) b.type = "date";
    from.value = p.chartSpan?.from ?? "";
    to.value = p.chartSpan?.to ?? "";
    from.setAttribute("aria-label", "Chart span from");
    to.setAttribute("aria-label", "Chart span to");
    const clearBtn = btn("✕", "app-btn app-ms-spanclear");
    clearBtn.title = "Clear the span: the charts go back to the standard view";
    clearBtn.setAttribute("aria-label", "Clear the chart span");
    const store = async (next: ReturnType<typeof chartSpanOf>) => {
      const was = p.chartSpan;
      if ((next?.from ?? "") === (was?.from ?? "") && (next?.to ?? "") === (was?.to ?? "")) return;
      if (next === null) delete p.chartSpan;
      else p.chartSpan = next;
      err.textContent = "";
      try {
        await o.save();
      } catch (e) {
        if (was === undefined) delete p.chartSpan;
        else p.chartSpan = was;
        err.textContent = `The span was not saved: ${e instanceof Error ? e.message : String(e)}`;
      }
      if (spanBox.isConnected) paintSpan();
    };
    const changed = () => {
      // an emptied box clears that end; a part-typed date waits
      const partTyped = [from, to].some((b) => b.value === "" && !b.validity.valid);
      if (!partTyped) void store(chartSpanOf(from.value, to.value));
    };
    from.addEventListener("change", changed);
    to.addEventListener("change", changed);
    clearBtn.addEventListener("click", () => void store(null));
    spanBox.append(el("span", "app-ms-spanlabel", "Chart span"), from, el("span", "app-cp-muted", "to"), to);
    // the ✕ only where there is a span to clear (a button's own display
    // rule beats the `hidden` attribute)
    if (p.chartSpan !== undefined) spanBox.appendChild(clearBtn);
  };

  const paint = () => {
    if (view !== "panel") return;
    const measures = list();
    const room = roomFor(measures);
    // ---- the head: the count and the one way to add --------------------
    clear(head);
    head.appendChild(el("span", "app-ms-title", "Measures"));
    head.appendChild(el("span", "app-ms-count", `${measures.length} of ${MEASURE_CAP}`));
    if (o.canManage) {
      const add = helpName("pri.popup.obj.add", btn("Add measure", "app-btn"));
      add.disabled = room === 0;
      add.title = room === 0 ? `A priority holds at most ${MEASURE_CAP} measures. Remove one to add another.` : "";
      add.addEventListener("click", () => {
        adding = !adding;
        paintAdd();
      });
      head.appendChild(add);
    }
    // "Done" ends the row, where "Measures" was
    head.appendChild(swapButton());
    paintSpan();
    // ---- the list ---------------------------------------------------------
    clear(rowsBox);
    if (measures.length === 0) rowsBox.appendChild(el("div", "app-cp-muted", "No measure set"));
    const own = o.ownValues();
    const choices = o.choices();
    const linked = o.linkedIds();
    const rows = measureRows(
      measures,
      (key) => (p.ownMetrics ?? []).find((m) => m.key === key)?.name ?? null,
      (id) => {
        const i = o.initiativeById(id);
        if (i === null && !linked.has(id)) return null;
        return {
          title: i?.title ?? choices.find((c) => c.initiativeId === id)?.title ?? "An initiative",
          linked: linked.has(id),
          metricName: (key) => i?.metrics.find((m) => m.key === key)?.name ?? choices.find((c) => c.initiativeId === id)?.metrics.find((m) => m.key === key)?.name ?? null,
        };
      }
    );
    rows.forEach((r, index) => {
      const row = helpName("pri.popup.obj.row", el("div", `app-cp-ov-objrow app-ms-row${r.state !== "ok" ? " app-ms-row-gone" : ""}${index >= MEASURE_CAP ? " app-ms-row-over" : ""}`));
      const m = r.measure;
      const ownV = isOwnMeasure(m) ? own.find((v) => v.key === m.own) : undefined;
      const refV = !isOwnMeasure(m) ? choices.find((c) => c.initiativeId === m.initiativeId)?.metrics.find((x) => x.key === m.metricKey) : undefined;
      const rag = ownV?.rag ?? refV?.rag ?? null;
      const light = el("span", "app-cp-objective-light");
      light.style.background = rag ? (o.palette[ragPaletteKey(rag)] ?? "#9a948a") : "#d9d3c8";
      const text = el("span", "app-cp-ov-objtext");
      const objective = isOwnMeasure(m) ? ((p.ownMetrics ?? []).find((x) => x.key === m.own)?.objective ?? "") : (refV?.objective ?? "");
      text.appendChild(el("span", "app-cp-ov-objname", objective !== "" ? `${r.name}: ${objective}` : r.name));
      if (r.state !== "ok") {
        text.appendChild(el("span", "app-ms-gone", `${GONE_WORDS[r.state]} (${r.source})`));
      } else {
        const plan = ownV ? (ownV.target !== null ? `${ownV.target}${ownV.unit}` : "") : (refV?.plan ?? "");
        const actual = ownV ? ownV.display : (refV?.actual ?? "");
        text.appendChild(el("span", "app-cp-ov-objnums", `Plan ${plan !== "" ? plan : "—"} · Actual ${actual !== "" ? actual : "—"}`));
        const stale = ownV?.stale ?? refV?.stale ?? "";
        if (stale !== "") text.appendChild(staleTag(stale, "app-cp-ov-objstale"));
      }
      // where it comes from: a referenced measure's readings are its
      // initiative's, entered there
      const src = el("span", "app-ms-source");
      const init = !isOwnMeasure(m) ? o.initiativeById(m.initiativeId) : null;
      if (r.kind === "ref" && r.state === "ok" && init !== null) {
        const open = helpName("pri.popup.obj.row.source", btn(`${r.source} ↗`, "app-link"));
        open.title = "Its readings are entered on this initiative. Open it.";
        open.addEventListener("click", () => o.openInitiative(init.boardId));
        src.appendChild(open);
      } else if (r.state === "ok") src.textContent = r.source;
      row.append(light, text, src);
      if (index === MEASURE_CAP) row.title = `Over the limit of ${MEASURE_CAP}: this one and those below it do not show on the tile.`;
      if (o.canManage) {
        const kebab = helpName("pri.popup.obj.row.menu", btn("⋮", "app-cp-kebab app-ms-kebab"));
        kebab.title = "Move up · Move down · Remove";
        kebab.setAttribute("aria-label", `More for ${r.name}`);
        kebab.addEventListener("click", (e) => {
          e.stopPropagation();
          const open = row.querySelector(".app-ms-menu") !== null;
          closeMenus();
          if (open) return;
          const menu = el("div", "app-ms-menu");
          const item = (label: string, enabled: boolean, act: () => void) => {
            const b = btn(label, "app-ms-menuitem");
            b.disabled = !enabled || busy;
            b.addEventListener("click", () => {
              closeMenus();
              act();
            });
            menu.appendChild(b);
          };
          item("Move up", index > 0, () => void commit(moveMeasure(measures, index, -1)));
          item("Move down", index < measures.length - 1, () => void commit(moveMeasure(measures, index, 1)));
          item("Remove", true, () => void remove(index, r.name, r.kind));
          row.appendChild(menu);
        });
        row.appendChild(kebab);
      }
      rowsBox.appendChild(row);
    });
    if (measures.length > MEASURE_CAP) {
      rowsBox.appendChild(el("div", "app-ms-over", `This priority has ${measures.length} measures from before the limit of ${MEASURE_CAP}. The tile shows the first ${MEASURE_CAP}. None can be added until it is trimmed.`));
    }
    paintAdd();
    // the own editor's adders open and close with the room left
    ownEditor?.refresh();
  };

  /** Remove one measure. A reference just leaves the list; an own
   *  measure is deleted with its readings — in the editor below, which
   *  asks with the count. */
  const remove = async (index: number, name: string, kind: "own" | "ref") => {
    if (kind === "own") {
      // an own measure is deleted with its readings: the editor below
      // does that, asking first with the number of readings — this is
      // its own ×, pressed for the person
      const m = list()[index];
      const at = isOwnMeasure(m) ? (p.ownMetrics ?? []).findIndex((x) => x.key === m.own) : -1;
      const x = Array.from(ownHost.querySelectorAll<HTMLButtonElement>(".app-im-metricslist .app-im-link-x"))[at];
      if (x) x.click();
      else {
        await promptConfirm({ title: `Remove “${name}” below`, note: "It is this priority's own measure: use the × on its row under “This priority's own measures”.", confirmLabel: "OK", hideCancel: true });
        ownHost.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
      return;
    }
    await commit(list().filter((_, i) => i !== index));
  };

  // ---- Add measure: from an initiative, or new on this priority ----------
  const paintAdd = () => {
    clear(addBox);
    if (!adding || !o.canManage || roomFor(list()) === 0) {
      adding = false;
      return;
    }
    const measures = list();
    const choices = o.choices();
    addBox.appendChild(el("div", "app-cp-ov-group", "From an initiative"));
    if (choices.length === 0) addBox.appendChild(el("div", "app-cp-muted", "None of this priority's initiatives carries a metric yet."));
    for (const c of choices) {
      addBox.appendChild(el("div", "app-ms-choicehead", c.inheritedFrom !== "" ? `${c.title} · via ${c.inheritedFrom}` : c.title));
      for (const m of c.metrics) {
        const taken = hasMeasure(measures, { initiativeId: c.initiativeId, metricKey: m.key });
        const pick = helpName("pri.popup.obj.choice", btn(m.objective !== "" ? `${m.name}: ${m.objective}` : m.name, "app-ms-choice"));
        pick.disabled = taken || busy;
        pick.title = taken ? "Already a measure of this priority" : "Add as a measure. Its readings stay on the initiative.";
        pick.addEventListener("click", () => {
          adding = false;
          void commit([...list(), { initiativeId: c.initiativeId, metricKey: m.key }]);
        });
        addBox.appendChild(pick);
      }
    }
    if (o.canEditOwn) {
      addBox.appendChild(el("div", "app-cp-ov-group", "New on this priority"));
      const mine = helpName("pri.popup.obj.ownadd", btn("＋ A measure of this priority's own", "app-btn"));
      mine.title = "Defined and filled in here. If one of its initiatives already has a metric like it, you are offered that one first.";
      mine.addEventListener("click", () => {
        adding = false;
        paintAdd();
        // the editor below is where an own measure is made: its own adder
        const adder = Array.from(ownHost.querySelectorAll<HTMLButtonElement>(".app-im-metricadders button")).pop();
        ownHost.scrollIntoView({ block: "nearest", behavior: "smooth" });
        adder?.click();
      });
      addBox.appendChild(mine);
    }
  };

  /** Before the editor creates an own measure: is there one like it on
   *  an initiative? A duplicate is then a choice, not an accident. */
  const beforeAdd = async (name: string): Promise<boolean> => {
    const flat = o.choices().flatMap((c) => c.metrics.map((m) => ({ name: m.name, key: m.key, initiativeId: c.initiativeId, title: c.title })));
    const like = similarMetrics(name, flat).filter((x) => !hasMeasure(list(), { initiativeId: x.initiativeId, metricKey: x.key })).slice(0, 4);
    if (like.length === 0) return true;
    const picked = await promptChoice({
      title: `Is “${name}” already measured?`,
      note: `${like.length === 1 ? "An initiative under this priority has a metric" : "Initiatives under this priority have metrics"} with a similar name. Using one keeps a single set of readings, entered on its initiative.`,
      choices: [...like.map((x, i) => ({ key: `use${i}`, label: `Use “${x.name}” from ${x.title}` })), { key: "new", label: "Create a new measure", primary: true }],
    });
    if (picked === null) return false;
    if (picked === "new") return true;
    const x = like[Number(picked.slice(3))];
    if (x) await commit([...list(), { initiativeId: x.initiativeId, metricKey: x.key }]);
    return false;
  };

  // ---- the priority's own measures: defined, filled in and charted --------
  const ownCount = () => (p.ownMetrics ?? []).length;
  let ownEditor: { refresh: () => void } | null = null;
  if (o.canEditOwn || ownCount() > 0) {
    ownHead.appendChild(el("span", undefined, "This priority's own measures"));
    void import("./ownMetricsTab").then((m) => {
      if (!ownHost.isConnected) return;
      ownEditor = m.mountOwnMetrics({
        host: ownHost,
        priority: p,
        canEdit: o.canEditOwn,
        values: o.ownValues,
        palette: o.palette,
        // an own measure counts toward the four with the references
        max: () => ownCount() + roomFor(list()),
        // the charts are the tab's own view, not the panel's
        charts: false,
        beforeAdd,
        // the definitions changed: the list follows before the save
        onDefinitions: () => setMeasures(p, syncOwn(list(), (p.ownMetrics ?? []).map((x) => x.key))),
        save: async () => {
          await o.save();
          if (o.host.isConnected) paint();
        },
        valuesChanged: async () => {
          await o.refreshOwn();
          if (o.host.isConnected) paint();
        },
      });
    });
  } else ownHead.remove();

  show("charts");
}
