// Settings → Document interfaces: the list of field interfaces and the
// builder (field-interface-plan-2026-11-29.md, stage 4, Ben's nine
// decisions of the walk). Everything it reads and writes comes through
// a `BuilderHost`, so the harness runs this same screen on made-up data.
//
// The builder is a form beside the REAL page: the draft the form edits
// is handed to `mountFieldPage` as it stands, so what the admin sees on
// the right is what a frontline person will get.

import { clear, el } from "../../../../shared/ui/dom";
import { showLoading } from "../../loading";
import { confirmRemoval, progressNote, promptConfirm, promptUnsaved } from "../../prompts";
import { settingsSection } from "../../settingsSection";
import { formatDayMonthYear } from "../rows";
import {
  BuilderColumn,
  BuilderContext,
  LIST_COLUMN_CAP,
  StaleTile,
  addStep,
  allTicked,
  checkedAtOnSave,
  columnOf,
  contentKey,
  freshness,
  insideOf,
  levelWords,
  levelsFor,
  libraryGaps,
  listChoices,
  moveTile,
  moved,
  newInterfaceId,
  prefilterOn,
  refreshed,
  removeStep,
  reordered,
  setListColumn,
  setPrefilter,
  setShort,
  setStepColumn,
  setStepFields,
  sortTiles,
  staleTiles,
  stepValues,
  stepsInWords,
  templateFor,
  termById,
  tick,
  tilesDropped,
  unreachedRows,
  withFreshLibraries,
  withLibraries,
  withTiles,
  withoutEmptyTiles,
} from "./builderModel";
import { openLinkDialog } from "./linkDialog";
import { CheckReport, FieldInterface, MAX_STEPS, TermLike, checkReport, fieldHash, interfaceProblems, mayEditInterface, parseFieldHash, pathWords, stepHeading, tileName } from "./model";
import { FieldSource, OTHER_CAP, mountFieldPage } from "./page";

export interface ScopeRead {
  rows: { name: string; values: Record<string, string> }[];
  /** More than the cap: nothing can be said of the whole scope. */
  tooLarge: boolean;
}

export interface BuilderHost {
  me: { who: string; role: string; site: string };
  /** The LeanBoard sites (a super admin chooses whose an interface is). */
  sites: () => Promise<string[]>;
  context: () => Promise<BuilderContext>;
  nodes: (setId: string) => Promise<{ nodes: TermLike[]; partial: boolean }>;
  /** Every approved document the interface covers, read once. */
  scope: (d: FieldInterface, onCount: (n: number) => void) => Promise<ScopeRead>;
  list: () => Promise<FieldInterface[]>;
  save: (d: FieldInterface, nowIso: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  saveOrder: (order: { id: string; order: number }[]) => Promise<void>;
  stampChecked: (d: FieldInterface, nowIso: string) => Promise<void>;
  /** The live page's source, less a document's menu and favourites. */
  preview: FieldSource;
  linkTo: (id: string, picks: string[]) => string;
}

export interface DirtyCtx {
  markDirty: () => void;
  markClean: () => void;
  registerSave: (fn: () => Promise<void>) => void;
  isDirty: () => boolean;
  saveCurrent: () => Promise<void>;
}

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};
const low = (s: string): string => s.trim().toLowerCase();
const said = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 200);
const many = (n: number, one: string, more: string): string => `${n.toLocaleString()} ${n === 1 ? one : more}`;

/** A small menu under a button; a click anywhere else closes it. */
function popMenu(anchor: HTMLElement, items: { label: string; danger?: boolean; run: () => void }[]): void {
  document.querySelectorAll(".app-fb-menu").forEach((m) => m.remove());
  const menu = el("div", "app-cp-menu app-fb-menu");
  const close = () => {
    menu.remove();
    document.removeEventListener("pointerdown", off, true);
  };
  const off = (e: PointerEvent) => {
    if (!menu.contains(e.target as Node)) close();
  };
  for (const it of items) {
    const b = btn(it.label, `app-cp-menu-item${it.danger ? " app-fb-danger" : ""}`);
    b.addEventListener("click", () => {
      close();
      it.run();
    });
    menu.appendChild(b);
  }
  const r = anchor.getBoundingClientRect();
  document.body.appendChild(menu);
  const h = menu.offsetHeight;
  menu.style.top = `${window.innerHeight - r.bottom - 8 >= h || r.top < h ? r.bottom + 4 : Math.max(8, r.top - h - 4)}px`;
  menu.style.left = `${Math.max(8, Math.min(r.right - 220, window.innerWidth - 228))}px`;
  setTimeout(() => document.addEventListener("pointerdown", off, true), 0);
}

/** "Which site?" — a super admin's first question on New. null =
 *  cancelled; "" = the whole company. */
function askSite(sites: string[], mine: string): Promise<string | null> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", "New interface"));
    const field = el("label", "app-field");
    field.appendChild(el("span", "app-field-label", "For"));
    const sel = el("select", "app-input") as HTMLSelectElement;
    for (const s of sites) sel.appendChild(new Option(s, s));
    sel.appendChild(new Option("Whole company", ""));
    sel.value = sites.includes(mine) ? mine : (sites[0] ?? "");
    field.appendChild(sel);
    box.appendChild(field);
    const footer = el("div", "app-modal-footer");
    const done = (v: string | null) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(null);
      }
    };
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => done(null));
    const ok = btn("Continue", "app-btn app-btn-primary");
    ok.addEventListener("click", () => done(sel.value));
    footer.append(cancel, ok);
    box.appendChild(footer);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    sel.focus();
  });
}

/** A term set as a tree of ticks. A ticked term covers everything
 *  beneath it, so those boxes show ticked and cannot be changed. */
function tickTree(nodes: TermLike[], ticked: Set<string>, onChange: (ids: string[]) => void): HTMLElement {
  const box = el("div", "app-fb-tree");
  const kids = new Map<string, TermLike[]>();
  for (const n of nodes) {
    const parent = n.labels.slice(0, -1).join("\u0001");
    kids.set(parent, [...(kids.get(parent) ?? []), n]);
  }
  const open = new Set<string>();
  // open down to whatever is ticked, and always the top level
  for (const n of nodes) if (ticked.has(low(n.id))) for (let i = 1; i < n.labels.length; i++) open.add(n.labels.slice(0, i).join("\u0001"));
  const paint = () => {
    clear(box);
    const walk = (path: string, depth: number, covered: boolean) => {
      for (const n of kids.get(path) ?? []) {
        const key = n.labels.join("\u0001");
        const has = (kids.get(key) ?? []).length > 0;
        const row = el("div", "app-fb-treerow");
        row.style.paddingLeft = `${depth * 18}px`;
        const twist = btn(has ? (open.has(key) ? "▾" : "▸") : "", "app-fb-twist");
        twist.disabled = !has;
        twist.setAttribute("aria-label", has ? (open.has(key) ? "Fold" : "Unfold") : "");
        twist.addEventListener("click", () => {
          if (open.has(key)) open.delete(key);
          else open.add(key);
          paint();
        });
        const lab = el("label", "app-fb-val");
        const c = el("input", "") as HTMLInputElement;
        c.type = "checkbox";
        const on = ticked.has(low(n.id));
        c.checked = on || covered;
        c.disabled = covered;
        c.addEventListener("change", () => {
          if (c.checked) ticked.add(low(n.id));
          else ticked.delete(low(n.id));
          // a term ticked above makes the ticks beneath it say nothing more
          if (c.checked) for (const m of nodes) if (m.id !== n.id && m.labels.length > n.labels.length && n.labels.every((l, i) => m.labels[i] === l)) ticked.delete(low(m.id));
          onChange([...ticked]);
          paint();
        });
        lab.append(c, document.createTextNode(` ${n.labels[n.labels.length - 1] ?? ""}`));
        row.append(twist, lab);
        box.appendChild(row);
        if (has && open.has(key)) walk(key, depth + 1, covered || on);
      }
    };
    walk("", 0, false);
    if (box.childElementCount === 0) box.appendChild(el("div", "app-settings-note", "This term set has no terms."));
  };
  paint();
  return box;
}

export function mountInterfaces(body: HTMLElement, host: BuilderHost, ctx: DirtyCtx): void {
  const me = host.me;
  const isSuper = me.role === "superadmin";
  let known: FieldInterface[] = [];
  let seq = 0;
  let sitesP: Promise<string[]> | null = null;
  const allSites = (): Promise<string[]> => (sitesP ??= host.sites().catch(() => [] as string[]));

  // ---- the list -------------------------------------------------------------

  const showList = async (): Promise<void> => {
    const mine = ++seq;
    ctx.markClean();
    ctx.registerSave(async () => undefined);
    clear(body);
    const sec = settingsSection("Field interfaces");
    const head = el("div", "app-fb-listhead");
    const add = btn("New interface", "app-btn app-btn-primary");
    add.addEventListener("click", () => void newInterface());
    head.append(el("span", "app-bar-gap"), add);
    sec.appendChild(head);
    body.appendChild(sec);
    const listBox = el("div", "app-fb-list");
    sec.appendChild(listBox);
    const stop = showLoading(listBox);
    try {
      known = await host.list();
    } catch (e) {
      stop();
      if (mine !== seq) return;
      listBox.appendChild(el("div", "app-fb-warn", `The interfaces could not be read: ${said(e)}`));
      return;
    }
    stop();
    if (mine !== seq) return;
    const shown = isSuper ? known : known.filter((d) => d.site === "" || low(d.site) === low(me.site));
    const sites = [...new Set(shown.filter((d) => d.site !== "").map((d) => d.site))].sort((a, b) => (low(a) === low(me.site) ? -1 : low(b) === low(me.site) ? 1 : a.localeCompare(b)));
    const groups = [...sites.map((s) => ({ title: s, rows: shown.filter((d) => d.site === s) })), { title: "Whole company", rows: shown.filter((d) => d.site === "") }].filter((g) => g.rows.length > 0);
    if (groups.length === 0) {
      listBox.appendChild(el("div", "app-settings-note", "No field interfaces yet."));
      return;
    }
    for (const g of groups) {
      if (groups.length > 1 || g.title === "Whole company") listBox.appendChild(el("div", "app-section", g.title));
      g.rows.forEach((d, i) => {
        const may = mayEditInterface(me, d);
        const row = el("div", "app-fb-row");
        const words = el("div", "app-fb-rowwords");
        words.appendChild(el("div", "app-fb-rowname", d.name));
        const by = d.savedAt !== "" ? `Saved by ${d.savedBy !== "" ? d.savedBy : "someone"}, ${formatDayMonthYear(d.savedAt)}` : "";
        words.appendChild(el("div", "app-fb-rowsub", [stepsInWords(d), by].filter((x) => x !== "").join(" · ")));
        row.appendChild(words);
        const f = freshness(d);
        row.appendChild(el("span", `app-fb-fresh app-fb-fresh-${f.kind}`, f.words));
        if (may) {
          const up = btn("↑", "app-btn app-fb-arrow");
          up.setAttribute("aria-label", `Move ${d.name} up`);
          up.disabled = i === 0;
          const down = btn("↓", "app-btn app-fb-arrow");
          down.setAttribute("aria-label", `Move ${d.name} down`);
          down.disabled = i === g.rows.length - 1;
          const move = (dir: -1 | 1) => {
            up.disabled = down.disabled = true;
            void host.saveOrder(reordered(g.rows, d.id, dir)).then(showList, (e) => {
              void promptConfirm({ title: "The order could not be saved", note: said(e), hideCancel: true });
              void showList();
            });
          };
          up.addEventListener("click", () => move(-1));
          down.addEventListener("click", () => move(1));
          row.append(up, down);
        }
        const edit = btn(may ? "Edit" : "View", "app-btn");
        edit.addEventListener("click", () => void openSaved(d, false));
        row.appendChild(edit);
        const more = btn("⋮", "app-btn app-fb-more");
        more.setAttribute("aria-label", `More for ${d.name}`);
        more.addEventListener("click", () =>
          popMenu(more, [
            { label: "Link and QR code", run: () => openLinkDialog({ d, picks: [], linkTo: host.linkTo, unsaved: false }) },
            { label: "Duplicate", run: () => void duplicate(d) },
            ...(may
              ? [
                  { label: "Check", run: () => void openSaved(d, true) },
                  {
                    label: "Delete",
                    danger: true,
                    run: () =>
                      void confirmRemoval(`the interface “${d.name}”`, "Its links and printed QR codes stop working straight away.").then((yes) => {
                        if (yes) void host.remove(d.id).then(showList, (e) => void promptConfirm({ title: "It could not be deleted", note: said(e), hideCancel: true }));
                      }),
                  },
                ]
              : []),
          ])
        );
        row.appendChild(more);
        listBox.appendChild(row);
      });
    }
  };

  /** Everything a draft's columns need of the term store, read before
   *  the builder opens. */
  const nodesFor = async (bctx: BuilderContext, d: FieldInterface, into: Map<string, TermLike[]>, partial: Set<string>): Promise<void> => {
    const cols = [...d.steps.map((s) => s.cols), ...d.prefilters.map((p) => p.cols)].map((c) => columnOf(bctx, c)).filter((c): c is BuilderColumn => c !== undefined);
    await Promise.all(
      [...new Set(cols.map((c) => c.setId))]
        .filter((id) => !into.has(id))
        .map(async (id) => {
          const w = await host.nodes(id);
          into.set(id, w.nodes);
          if (w.partial) partial.add(id);
        })
    );
  };

  const openSaved = async (d: FieldInterface, check: boolean): Promise<void> => {
    const note = progressNote(d.name, "Reading the term sets…");
    try {
      const bctx = await host.context();
      const nodes = new Map<string, TermLike[]>();
      const partial = new Set<string>();
      await nodesFor(bctx, d, nodes, partial);
      note.close();
      // the libraries as Documents has them now: both the draft and what
      // it is compared with, so opening an interface changes nothing
      const fresh = withFreshLibraries(d, bctx);
      openBuilder({ draft: fresh, saved: fresh, bctx, nodes, partial, notices: [], check });
    } catch (e) {
      note.close();
      void promptConfirm({ title: "The builder could not open", note: said(e), hideCancel: true });
    }
  };

  const duplicate = async (d: FieldInterface): Promise<void> => {
    const name = `${d.name} (copy)`;
    const note = progressNote(name, "Reading the term sets…");
    try {
      const bctx = await host.context();
      // its own id, so its own link; a site admin's copy is their site's
      const copy: FieldInterface = { ...withFreshLibraries(d, bctx), id: newInterfaceId(), name, site: isSuper ? d.site : me.site, order: 0, savedAt: "", savedBy: "", checkedAt: "" };
      const nodes = new Map<string, TermLike[]>();
      const partial = new Set<string>();
      await nodesFor(bctx, copy, nodes, partial);
      note.close();
      openBuilder({ draft: copy, saved: null, bctx, nodes, partial, notices: [`A copy of “${d.name}”. It has its own link, and is not saved yet.`], check: false });
    } catch (e) {
      note.close();
      void promptConfirm({ title: "The builder could not open", note: said(e), hideCancel: true });
    }
  };

  /** "New interface": the template, with only the values that hold
   *  approved documents ticked (stage 4, item 3). */
  const newInterface = async (): Promise<void> => {
    let site = me.site;
    let sites: string[] = [];
    if (isSuper) {
      sites = await allSites();
      const pick = await askSite(sites, me.site);
      if (pick === null) return;
      site = pick;
    }
    const note = progressNote("New interface", "Reading the term sets…");
    try {
      const bctx = await host.context();
      const nodes = new Map<string, TermLike[]>();
      const partial = new Set<string>();
      const org = bctx.termColumns.find((c) => c.key === bctx.orgKey);
      const type = bctx.termColumns.find((c) => c.key === bctx.typeKey);
      for (const c of [org, type]) {
        if (!c) continue;
        const w = await host.nodes(c.setId);
        nodes.set(c.setId, w.nodes);
        if (w.partial) partial.add(c.setId);
      }
      const t = templateFor({ id: newInterfaceId(), site, sites: sites.length > 0 ? sites : [site], ctx: bctx, orgNodes: org ? (nodes.get(org.setId) ?? []) : [], typeNodes: type ? (nodes.get(type.setId) ?? []) : [] });
      let draft = t.draft;
      const notices: string[] = [];
      if (!t.siteKnown) notices.push(`The Organisation term set has no term named “${site}”, so this interface has no pre-filter. Set one under Pre-filters.`);
      let report: CheckReport | null = null;
      let rows: ScopeRead["rows"] | null = null;
      if (draft.steps.length > 0) {
        note.set("Reading the approved documents…");
        try {
          const read = await host.scope(draft, (n) => note.set(`Reading the approved documents… ${n.toLocaleString()}`));
          if (read.tooLarge) notices.push(`More than ${OTHER_CAP.toLocaleString()} documents: too many to see which values hold any, so every value is ticked. Narrow the pre-filter, then press “Tick only values with documents” on each step.`);
          else {
            draft = withoutEmptyTiles(draft, checkReport(draft, read.rows));
            rows = read.rows;
            report = checkReport(draft, rows);
          }
        } catch (e) {
          notices.push(`The documents could not be read (${said(e)}), so every value is ticked. Press Check when the connection is back.`);
        }
      }
      note.close();
      openBuilder({ draft, saved: null, bctx, nodes, partial, notices, check: false, report, rows });
    } catch (e) {
      note.close();
      void promptConfirm({ title: "The template could not be made", note: said(e), hideCancel: true });
    }
  };

  // ---- the builder ----------------------------------------------------------

  const openBuilder = (o: { draft: FieldInterface; saved: FieldInterface | null; bctx: BuilderContext; nodes: Map<string, TermLike[]>; partial: Set<string>; notices: string[]; check: boolean; report?: CheckReport | null; rows?: ScopeRead["rows"] | null }): void => {
    const mine = ++seq;
    const { bctx, nodes } = o;
    let draft = o.draft;
    let saved = o.saved;
    const may = saved === null || mayEditInterface(me, saved);
    let notices = o.notices;
    let open = "details";
    /** The scope's rows as last read, and the scope they are of. */
    let rows: ScopeRead["rows"] | null = o.rows ?? null;
    const scopeKey = (d: FieldInterface): string => JSON.stringify([d.libraries.map((l) => l.listId), d.prefilters.map((p) => [p.cols, p.ids]), d.status, [...new Set(d.steps.flatMap((s) => s.cols))].sort()]);
    let rowsKey = rows !== null ? scopeKey(draft) : "";
    let report: CheckReport | null = o.report ?? null;
    /** The draft the report is OF: the preview shows counts only while
     *  the draft is still that one. */
    let reportKey = report !== null ? contentKey(draft) : "";
    /** The draft a fresh read last ran over — what a save may date. */
    let checkedKey = reportKey;
    let stale: StaleTile[] = [];
    let showUnreached = false;
    let previewHash = fieldHash(draft.id);
    let phone = false;
    let editingPrefilter = "";
    let stopPreview: (() => void) | null = null;
    let previewTimer: ReturnType<typeof setTimeout> | null = null;

    const setNodes = (cols: string[]): TermLike[] => {
      const c = columnOf(bctx, cols);
      return c ? (nodes.get(c.setId) ?? []) : [];
    };
    const ensureNodes = async (c: BuilderColumn): Promise<TermLike[]> => {
      if (!nodes.has(c.setId)) {
        const w = await host.nodes(c.setId);
        nodes.set(c.setId, w.nodes);
        if (w.partial) o.partial.add(c.setId);
      }
      return nodes.get(c.setId) ?? [];
    };

    clear(body);
    const root = el("div", "app-fb");
    body.appendChild(root);
    const top = el("div", "app-fb-top");
    const cols = el("div", "app-fb-cols");
    const form = el("div", "app-fb-form");
    const prev = el("div", "app-fb-prev");
    const frame = el("div", "app-fb-frame");
    cols.append(form, prev);
    root.append(top, cols);
    // by the pane's own width, not the window's: Settings can be narrow
    // in a wide window
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => root.classList.toggle("app-fb-narrow", root.clientWidth < 900)) : null;
    ro?.observe(root);

    const dirtyNow = (): boolean => saved === null || contentKey(draft) !== contentKey(saved);
    const syncDirty = () => {
      if (!may) return;
      if (dirtyNow()) ctx.markDirty();
      else ctx.markClean();
    };

    const mountPreview = () => {
      stopPreview?.();
      clear(frame);
      const live = report !== null && reportKey === contentKey(draft);
      stopPreview = mountFieldPage(frame, {
        hash: previewHash,
        source: host.preview,
        navigate: (h) => {
          previewHash = h;
          mountPreview();
        },
        openApp: () => undefined,
        store: null,
        draft,
        counts: live ? (n, id) => report?.steps[n]?.counts[id] : undefined,
      });
    };
    const previewSoon = () => {
      if (previewTimer !== null) clearTimeout(previewTimer);
      previewTimer = setTimeout(() => {
        if (mine === seq) mountPreview();
      }, 200);
    };

    /** The draft changed. `quiet` = a text box is being typed in: the
     *  form is left as it is, so the cursor stays where it was. */
    const change = (next: FieldInterface, quiet = false) => {
      if (next === draft) return;
      draft = next;
      syncDirty();
      if (!quiet) paintForm();
      paintTop();
      previewSoon();
    };

    const leave = async (): Promise<void> => {
      if (may && dirtyNow()) {
        const choice = await promptUnsaved();
        if (choice === "cancel") return;
        if (choice === "save") {
          await save();
          if (dirtyNow()) return; // the save was refused: stay
        }
      }
      ro?.disconnect();
      stopPreview?.();
      void showList();
    };

    const save = async (): Promise<void> => {
      if (!may) return;
      // what "approved" means, and where the libraries are, as Documents
      // has them today: a save always carries the current reading
      if (bctx.status.col !== "" && bctx.status.approved.length > 0) draft = { ...draft, status: bctx.status, siteUrl: bctx.siteUrl };
      const problems = interfaceProblems(draft);
      if (problems.length > 0) {
        notices = problems;
        paintForm();
        form.scrollIntoView({ block: "start" });
        return;
      }
      const dropped = tilesDropped(saved, draft);
      if (dropped.length > 0) {
        const names = dropped.slice(0, 6).join(", ") + (dropped.length > 6 ? ` and ${dropped.length - 6} more` : "");
        const yes = await promptConfirm({ title: "Save without these tiles?", note: `${names}. A link or a printed QR code for ${dropped.length === 1 ? "this tile" : "one of these tiles"} will open one step higher from now on.`, confirmLabel: "Save" });
        if (!yes) return;
      }
      const nowIso = new Date().toISOString();
      const next: FieldInterface = {
        ...draft,
        // a new interface goes last among its site's
        order: saved !== null ? draft.order : known.filter((d) => low(d.site) === low(draft.site)).reduce((m, d) => Math.max(m, d.order), 0) + 1,
        checkedAt: checkedAtOnSave(draft, checkedKey, nowIso),
        savedAt: nowIso,
        savedBy: me.who,
      };
      try {
        await host.save(next, nowIso);
      } catch (e) {
        notices = [`It could not be saved: ${said(e)}`];
        paintForm();
        return;
      }
      if (report !== null && reportKey === contentKey(draft)) reportKey = contentKey(next);
      if (checkedKey === contentKey(draft)) checkedKey = contentKey(next);
      draft = next;
      saved = next;
      notices = [];
      ctx.markClean();
      paintTop();
      paintForm();
    };
    ctx.registerSave(save);

    // ---- Check ----------------------------------------------------------------

    /** The scope's rows: the ones already read when the scope is the
     *  same, else read now. null = too large, or it failed (said). */
    const scopeRows = async (fresh: boolean, title: string): Promise<ScopeRead["rows"] | null> => {
      if (!fresh && rows !== null && rowsKey === scopeKey(draft)) return rows;
      const note = progressNote(title, "Reading the approved documents…");
      try {
        const read = await host.scope(draft, (n) => note.set(`Reading the approved documents… ${n.toLocaleString()}`));
        note.close();
        if (read.tooLarge) {
          notices = [`This interface covers more than ${OTHER_CAP.toLocaleString()} documents: too many to read. Narrow the pre-filter and try again.`];
          paintForm();
          return null;
        }
        rows = read.rows;
        rowsKey = scopeKey(draft);
        return rows;
      } catch (e) {
        note.close();
        notices = [`The documents could not be read: ${said(e)}`];
        paintForm();
        return null;
      }
    };

    const runCheck = async (): Promise<void> => {
      const got = await scopeRows(true, "Check");
      if (got === null || mine !== seq) return;
      // every column the draft uses, against the term store as it is now
      for (const c of bctx.termColumns) if ([...draft.steps.map((s) => s.cols), ...draft.prefilters.map((p) => p.cols)].some((x) => columnOf(bctx, x) === c)) await ensureNodes(c).catch(() => []);
      report = checkReport(draft, got);
      reportKey = checkedKey = contentKey(draft);
      stale = staleTiles(draft, setNodes);
      showUnreached = false;
      notices = [];
      const nowIso = new Date().toISOString();
      // a saved interface nobody has changed: its Check date is recorded
      // now; a draft with changes carries the date when it is saved
      if (may && saved !== null && !dirtyNow()) {
        try {
          await host.stampChecked(saved, nowIso);
          saved = { ...saved, checkedAt: nowIso };
          draft = { ...draft, checkedAt: nowIso };
        } catch {
          /* the date is a convenience: the report still stands */
        }
      }
      paintTop();
      paintForm();
      mountPreview();
    };

    /** A change the Check panel itself makes: the rows just read still
     *  describe the scope, so the report is made again at once. */
    const changeChecked = (next: FieldInterface) => {
      const wasFresh = checkedKey === contentKey(draft);
      draft = next;
      if (rows !== null && rowsKey === scopeKey(draft)) {
        report = checkReport(draft, rows);
        reportKey = contentKey(draft);
        if (wasFresh) checkedKey = reportKey;
      }
      stale = staleTiles(draft, setNodes);
      syncDirty();
      paintTop();
      paintForm();
      mountPreview();
    };

    const paintCheck = (host2: HTMLElement) => {
      if (report === null) return;
      const live = reportKey === contentKey(draft);
      const box = el("div", `app-fb-check${live ? "" : " app-fb-check-old"}`);
      const h = el("div", "app-fb-checkhead");
      h.appendChild(el("span", "app-fb-checktitle", "Check"));
      if (!live) h.appendChild(el("span", "app-fb-checkold", "Changed since this check. Press Check again."));
      const x = btn("✕", "app-btn app-fb-x");
      x.setAttribute("aria-label", "Close the check");
      x.addEventListener("click", () => {
        report = null;
        stale = [];
        paintForm();
        mountPreview();
      });
      h.append(el("span", "app-bar-gap"), x);
      box.appendChild(h);
      const line = (text: string, act?: HTMLElement, bad = false) => {
        const r = el("div", `app-fb-checkline${bad ? " app-fb-checkline-bad" : ""}`);
        r.appendChild(el("span", "", text));
        if (act) r.appendChild(act);
        box.appendChild(r);
        return r;
      };
      line(`${many(report.total, "approved document", "approved documents")} covered.`);
      const empties = report.steps.reduce((n, s) => n + s.empty.length, 0);
      if (empties > 0) {
        const names = report.steps.flatMap((s, n) => s.empty.map((id) => {
          const t = draft.steps[n]?.tiles.find((x) => x.id === id);
          return t ? tileName(t) : id;
        }));
        const fix = btn("Untick the empty tiles", "app-link");
        fix.disabled = !live || !may;
        fix.addEventListener("click", () => report !== null && changeChecked(withoutEmptyTiles(draft, report)));
        line(`${many(empties, "tile holds", "tiles hold")} no document: ${names.slice(0, 8).join(", ")}${names.length > 8 ? "…" : ""}.`, fix, true);
      } else line("Every tile holds a document.");
      if (report.emptyPaths.length > 0) {
        const n = report.emptyPaths.length + report.emptyPathsMore;
        const r = line(`${many(n, "path ends", "paths end")} in an empty list although each tile on ${n === 1 ? "it" : "them"} holds documents somewhere:`);
        const ul = el("div", "app-fb-paths");
        for (const p of report.emptyPaths.slice(0, 12)) ul.appendChild(el("div", "", pathWords(draft, p)));
        if (n > 12) ul.appendChild(el("div", "app-fb-muted", `and ${n - 12} more`));
        r.after(ul);
      }
      if (report.unreached > 0) {
        const showBtn = btn(showUnreached ? "Hide them" : "Show them", "app-link");
        showBtn.addEventListener("click", () => {
          showUnreached = !showUnreached;
          paintForm();
        });
        const r = line(`${many(report.unreached, "document is", "documents are")} reached by no tile.`, showBtn, true);
        if (showUnreached && rows !== null) {
          const ul = el("div", "app-fb-paths");
          const lost = unreachedRows(draft, rows);
          for (const u of lost) ul.appendChild(el("div", "", `${u.name} — step ${u.step + 1} carries ${u.value}`));
          if (report.unreached > lost.length) ul.appendChild(el("div", "app-fb-muted", `and ${report.unreached - lost.length} more`));
          r.after(ul);
        }
      }
      report.steps.forEach((s, n) => {
        if (s.noTile > 0 && (draft.steps[n]?.other || draft.steps[n]?.all)) line(`Step ${n + 1}: ${many(s.noTile, "document sits", "documents sit")} under no tile. ${draft.steps[n].other ? "“Other” lists them." : "Only “All” reaches them."}`);
      });
      if (stale.length > 0) {
        const gone = stale.filter((t) => t.now === "");
        const renamed = stale.filter((t) => t.now !== "" && t.now !== t.was);
        const words = [
          renamed.length > 0 ? `renamed: ${renamed.slice(0, 5).map((t) => `${t.was} is now ${t.now}`).join("; ")}` : "",
          gone.length > 0 ? `no longer in the term set: ${gone.slice(0, 5).map((t) => t.was).join(", ")}` : "",
          stale.length > gone.length + renamed.length ? "terms added or removed beneath a tile" : "",
        ].filter((w) => w !== "");
        const fix = btn("Update from the term store", "app-link");
        fix.disabled = !may;
        fix.addEventListener("click", () => changeChecked(refreshed(draft, setNodes)));
        line(`Out of step with the term store — ${words.join("; ")}.`, fix, true);
      }
      host2.appendChild(box);
    };

    // ---- the top bar -----------------------------------------------------------

    const paintTop = () => {
      clear(top);
      const back = btn("‹ Field interfaces", "app-link");
      back.addEventListener("click", () => void leave());
      const title = el("span", "app-fb-title", draft.name.trim() !== "" ? draft.name : "New interface");
      const f = saved !== null && !dirtyNow() ? freshness(saved) : { kind: "never" as const, words: saved === null ? "Not saved yet" : "Unsaved changes" };
      const state = el("span", `app-fb-fresh app-fb-fresh-${f.kind}`, f.words);
      const check = btn("Check", "app-btn");
      check.disabled = draft.steps.length === 0 || draft.libraries.length === 0;
      check.addEventListener("click", () => void runCheck());
      const link = btn("Link and QR code", "app-btn");
      link.addEventListener("click", () => openLinkDialog({ d: draft, picks: parseFieldHash(previewHash)?.picks ?? [], linkTo: host.linkTo, unsaved: saved === null }));
      // Save and Discard are the Settings bar's, as on every tab
      top.append(back, title, state, el("span", "app-bar-gap"), check, link);
    };

    // ---- the form ----------------------------------------------------------------

    const section = (key: string, title: string, summary: string, build: (box: HTMLElement) => void) => {
      const wrap = el("div", `app-fb-sec${open === key ? " app-fb-sec-open" : ""}`);
      const head = btn("", "app-fb-sechead");
      head.setAttribute("aria-expanded", String(open === key));
      head.append(el("span", "app-fb-sectwist", open === key ? "▾" : "▸"), el("span", "app-fb-sectitle", title), el("span", "app-fb-secsum", summary));
      head.addEventListener("click", () => {
        open = open === key ? "" : key;
        editingPrefilter = "";
        paintForm();
      });
      wrap.appendChild(head);
      if (open === key) {
        const box = el("div", "app-fb-secbody");
        build(box);
        wrap.appendChild(box);
      }
      form.appendChild(wrap);
    };
    const field = (label: string, control: HTMLElement): HTMLElement => {
      const f = el("label", "app-field");
      f.append(el("span", "app-field-label", label), control);
      return f;
    };
    const arrows = (label: string, first: boolean, last: boolean, go: (dir: -1 | 1) => void): HTMLElement[] => {
      const up = btn("↑", "app-btn app-fb-arrow");
      up.setAttribute("aria-label", `Move ${label} up`);
      up.disabled = first;
      up.addEventListener("click", () => go(-1));
      const down = btn("↓", "app-btn app-fb-arrow");
      down.setAttribute("aria-label", `Move ${label} down`);
      down.disabled = last;
      down.addEventListener("click", () => go(1));
      return [up, down];
    };

    const buildDetails = (box: HTMLElement) => {
      const name = el("input", "app-input") as HTMLInputElement;
      name.value = draft.name;
      name.maxLength = 80;
      name.addEventListener("input", () => change({ ...draft, name: name.value }, true));
      name.addEventListener("change", () => paintForm());
      box.appendChild(field("Name", name));
      if (isSuper) {
        const sel = el("select", "app-input") as HTMLSelectElement;
        void allSites().then((sites) => {
          for (const s of [...new Set([...sites, ...(draft.site !== "" ? [draft.site] : [])])]) sel.appendChild(new Option(s, s));
          sel.appendChild(new Option("Whole company", ""));
          sel.value = draft.site;
        });
        sel.addEventListener("change", () => change({ ...draft, site: sel.value }));
        box.appendChild(field("Belongs to", sel));
      } else box.appendChild(field("Belongs to", el("div", "app-fb-static", draft.site !== "" ? draft.site : "Whole company")));
    };

    const buildLibraries = (box: HTMLElement) => {
      const gaps = new Map(libraryGaps(draft).map((g) => [g.listId, g.missing]));
      const chosen = new Set(draft.libraries.map((l) => l.listId));
      for (const l of bctx.libraries) {
        const row = el("div", "app-fb-lib");
        const lab = el("label", "app-fb-val");
        const c = el("input", "") as HTMLInputElement;
        c.type = "checkbox";
        c.checked = chosen.has(low(l.listId));
        c.addEventListener("change", () => {
          const next = new Set(chosen);
          if (c.checked) next.add(low(l.listId));
          else next.delete(low(l.listId));
          change(withLibraries(draft, bctx, [...next]));
        });
        lab.append(c, document.createTextNode(` ${l.title}`));
        row.appendChild(lab);
        if (l.uatOnly) row.appendChild(el("span", "app-fb-tag", "UAT only"));
        const missing = gaps.get(low(l.listId));
        if (missing) row.appendChild(el("div", "app-fb-warn", `Has no ${missing.join(", ")} column, so none of its documents will show.`));
        box.appendChild(row);
      }
      // a library the interface names that Documents no longer offers
      for (const l of draft.libraries.filter((x) => !bctx.libraries.some((y) => low(y.listId) === x.listId))) box.appendChild(el("div", "app-fb-warn", `“${l.title}” is no longer a Documents library. It leaves the interface at the next save of this list.`));
    };

    const buildPrefilters = (box: HTMLElement) => {
      box.appendChild(el("div", "app-fb-static app-fb-muted", "Approved documents only (always)"));
      for (const c of bctx.termColumns) {
        const p = prefilterOn(draft, c);
        if (!p && editingPrefilter !== c.key) continue;
        const row = el("div", "app-fb-pre");
        const head = el("div", "app-fb-prehead");
        head.appendChild(el("span", "app-fb-prename", `${c.label}: ${p ? p.picks.map((x) => x.label).join(", ") : "nothing ticked yet"}`));
        const editing = editingPrefilter === c.key;
        const ed = btn(editing ? "Done" : "Change", "app-link");
        ed.addEventListener("click", () => {
          if (editing) {
            editingPrefilter = "";
            paintForm();
          } else
            void ensureNodes(c).then(() => {
              editingPrefilter = c.key;
              paintForm();
            });
        });
        const x = btn("✕", "app-btn app-fb-x");
        x.setAttribute("aria-label", `Remove the ${c.label} pre-filter`);
        x.addEventListener("click", () => {
          editingPrefilter = "";
          change(setPrefilter(draft, c, [], nodes.get(c.setId) ?? []));
        });
        head.append(el("span", "app-bar-gap"), ed, x);
        row.appendChild(head);
        if (editing) {
          const all = nodes.get(c.setId) ?? [];
          row.appendChild(
            tickTree(all, new Set((p?.picks ?? []).map((x2) => low(x2.id))), (ids) => {
              // the tree stays as it is (it keeps its own folds); the
              // rest of the form catches up when "Done" is pressed
              draft = setPrefilter(draft, c, ids.map((id) => termById(all, id)).filter((t): t is TermLike => t !== undefined), all);
              syncDirty();
              paintTop();
              previewSoon();
              head.querySelector(".app-fb-prename")!.textContent = `${c.label}: ${prefilterOn(draft, c)?.picks.map((y) => y.label).join(", ") ?? "nothing ticked yet"}`;
            })
          );
        }
        box.appendChild(row);
      }
      const free = bctx.termColumns.filter((c) => !prefilterOn(draft, c) && editingPrefilter !== c.key);
      if (free.length > 0) {
        const sel = el("select", "app-input app-fb-addsel") as HTMLSelectElement;
        sel.appendChild(new Option("Add a pre-filter…", ""));
        for (const c of free) sel.appendChild(new Option(c.label, c.key));
        sel.addEventListener("change", () => {
          const c = bctx.termColumns.find((x) => x.key === sel.value);
          if (!c) return;
          void ensureNodes(c).then(() => {
            editingPrefilter = c.key;
            paintForm();
          });
        });
        box.appendChild(sel);
      }
    };

    const buildStep = (n: number) => (box: HTMLElement) => {
      const step = draft.steps[n];
      const col = columnOf(bctx, step.cols);
      const all = col ? (nodes.get(col.setId) ?? []) : [];
      const prevSame = n > 0 && col !== undefined && columnOf(bctx, draft.steps[n - 1].cols) === col;
      // column and level
      const pair = el("div", "app-fb-pair");
      const colSel = el("select", "app-input") as HTMLSelectElement;
      for (const c of bctx.termColumns) colSel.appendChild(new Option(c.label, c.key));
      if (!col) colSel.appendChild(new Option(`${step.colLabel} (no longer offered)`, ""));
      colSel.value = col?.key ?? "";
      colSel.addEventListener("change", () => {
        const c = bctx.termColumns.find((x) => x.key === colSel.value);
        if (!c) return;
        void ensureNodes(c).then((ns) => {
          const after = n > 0 && columnOf(bctx, draft.steps[n - 1].cols) === c ? draft.steps[n - 1].level : 0;
          const levels = levelsFor(ns, insideOf(draft, c, ns), after);
          change(setStepColumn(draft, n, c, levels[0]?.level ?? after + 1));
        });
      });
      pair.appendChild(field("Column", colSel));
      const levels = col ? levelsFor(all, insideOf(draft, col, all), prevSame ? draft.steps[n - 1].level : 0) : [];
      const lvlSel = el("select", "app-input") as HTMLSelectElement;
      for (const l of levels) lvlSel.appendChild(new Option(levelWords(l), String(l.level)));
      if (!levels.some((l) => l.level === step.level)) lvlSel.appendChild(new Option(`Level ${step.level}`, String(step.level)));
      lvlSel.value = String(step.level);
      lvlSel.addEventListener("change", () => col && change(setStepColumn(draft, n, col, Number(lvlSel.value))));
      pair.appendChild(field("Level", lvlSel));
      box.appendChild(pair);
      const heading = el("input", "app-input") as HTMLInputElement;
      heading.value = step.heading;
      heading.maxLength = 60;
      heading.placeholder = stepHeading({ ...draft, steps: draft.steps.map((s, i) => (i === n ? { ...s, heading: "" } : s)) }, n);
      heading.addEventListener("input", () => change(setStepFields(draft, n, { heading: heading.value.trim() }), true));
      heading.addEventListener("change", () => paintForm());
      box.appendChild(field("Heading", heading));
      if (col && o.partial.has(col.setId)) box.appendChild(el("div", "app-fb-warn", "The term set could not be read to the end. Some values may be missing."));

      // the values
      const groups = col ? stepValues(draft, n, all, col) : [];
      const every = groups.flatMap((g) => g.terms);
      const tools = el("div", "app-fb-tools");
      const tickAll = btn("Tick all", "app-link");
      tickAll.addEventListener("click", () => {
        const have = new Set(step.tiles.map((t) => low(t.id)));
        const kept = step.tiles.map((t) => termById(every, t.id)).filter((t): t is TermLike => t !== undefined);
        change(withTiles(draft, n, [...kept, ...every.filter((t) => !have.has(low(t.id)))], all));
      });
      const none = btn("Untick all", "app-link");
      none.addEventListener("click", () => change(withTiles(draft, n, [], all)));
      const only = btn("Tick only values with documents", "app-link");
      only.addEventListener("click", () => {
        if (!col) return;
        void scopeRows(false, "Values with documents").then((got) => {
          if (got === null || mine !== seq) return;
          const every2 = allTicked(draft, n, all, col);
          change(withoutEmptyTiles(every2, checkReport(every2, got), n));
        });
      });
      const sort = btn("Sort A to Z", "app-link");
      sort.addEventListener("click", () => change(sortTiles(draft, n)));
      tools.append(tickAll, none, only, sort);
      box.appendChild(tools);

      const list = el("div", "app-fb-values");
      if (every.length === 0) list.appendChild(el("div", "app-settings-note", prevSame && draft.steps[n - 1].tiles.length === 0 ? "Tick values on the step before first." : "No values at this level inside the pre-filter."));
      for (const g of groups) {
        if (g.parent) list.appendChild(el("div", "app-fb-group", tileName(g.parent)));
        const mineTiles = step.tiles.filter((t) => g.terms.some((x) => low(x.id) === low(t.id)));
        const ticked = new Set(mineTiles.map((t) => low(t.id)));
        mineTiles.forEach((t, i) => {
          const term = termById(g.terms, t.id);
          const row = el("div", "app-fb-valrow app-fb-valrow-on");
          const lab = el("label", "app-fb-val");
          const c = el("input", "") as HTMLInputElement;
          c.type = "checkbox";
          c.checked = true;
          c.addEventListener("change", () => term && change(tick(draft, n, term, false, all)));
          lab.append(c, document.createTextNode(` ${t.label}`));
          const short = el("input", "app-input app-fb-short") as HTMLInputElement;
          short.value = t.short;
          short.maxLength = 40;
          short.placeholder = "Short name";
          short.setAttribute("aria-label", `Short name for ${t.label}`);
          short.addEventListener("input", () => change(setShort(draft, n, t.id, short.value), true));
          row.append(lab, short, ...arrows(t.label, i === 0, i === mineTiles.length - 1, (dir) => change(moveTile(draft, n, t.id, dir))));
          list.appendChild(row);
        });
        for (const term of g.terms.filter((x) => !ticked.has(low(x.id)))) {
          const row = el("div", "app-fb-valrow");
          const lab = el("label", "app-fb-val");
          const c = el("input", "") as HTMLInputElement;
          c.type = "checkbox";
          c.addEventListener("change", () => change(tick(draft, n, term, true, all)));
          lab.append(c, document.createTextNode(` ${term.labels[term.labels.length - 1] ?? ""}`));
          row.appendChild(lab);
          list.appendChild(row);
        }
      }
      box.appendChild(list);

      const switches = el("div", "app-fb-switches");
      for (const [key, label] of [["all", "“All” tile"], ["other", "“Other” tile"]] as const) {
        const lab = el("label", "app-fb-val");
        const c = el("input", "") as HTMLInputElement;
        c.type = "checkbox";
        c.checked = step[key];
        c.addEventListener("change", () => change(setStepFields(draft, n, { [key]: c.checked })));
        lab.append(c, document.createTextNode(` ${label}`));
        switches.appendChild(lab);
      }
      const rm = btn("Remove this step", "app-link app-fb-danger");
      rm.addEventListener("click", () => {
        open = "";
        change(removeStep(draft, n));
      });
      switches.append(el("span", "app-bar-gap"), rm);
      box.appendChild(switches);
    };

    const buildList = (box: HTMLElement) => {
      const fixed = el("div", "app-fb-valrow app-fb-valrow-on");
      const lab0 = el("label", "app-fb-val");
      const c0 = el("input", "") as HTMLInputElement;
      c0.type = "checkbox";
      c0.checked = true;
      c0.disabled = true;
      lab0.append(c0, document.createTextNode(" Document"));
      fixed.appendChild(lab0);
      box.appendChild(fixed);
      const full = draft.columns.length >= LIST_COLUMN_CAP;
      draft.columns.forEach((col, i) => {
        const row = el("div", "app-fb-valrow app-fb-valrow-on");
        const lab = el("label", "app-fb-val");
        const c = el("input", "") as HTMLInputElement;
        c.type = "checkbox";
        c.checked = true;
        c.addEventListener("change", () => change(setListColumn(draft, col, false)));
        lab.append(c, document.createTextNode(` ${col.label}`));
        row.append(lab, ...arrows(col.label, i === 0, i === draft.columns.length - 1, (dir) => change({ ...draft, columns: moved(draft.columns, i, dir) })));
        box.appendChild(row);
      });
      for (const col of listChoices(draft, bctx).filter((x) => !draft.columns.some((y) => y.internal === x.internal))) {
        const row = el("div", "app-fb-valrow");
        const lab = el("label", "app-fb-val");
        const c = el("input", "") as HTMLInputElement;
        c.type = "checkbox";
        c.disabled = full;
        c.addEventListener("change", () => change(setListColumn(draft, col, true)));
        lab.append(c, document.createTextNode(` ${col.label}`));
        row.appendChild(lab);
        box.appendChild(row);
      }
      if (full) box.appendChild(el("div", "app-fb-muted", `${LIST_COLUMN_CAP} columns at most after Document.`));
      const pair = el("div", "app-fb-pair");
      const by = el("select", "app-input") as HTMLSelectElement;
      by.appendChild(new Option("Document", "name"));
      for (const col of draft.columns) by.appendChild(new Option(col.label, col.internal));
      by.value = draft.columns.some((x) => x.internal === draft.sort.key) ? draft.sort.key : "name";
      by.addEventListener("change", () => change({ ...draft, sort: { ...draft.sort, key: by.value } }));
      const dir = el("select", "app-input") as HTMLSelectElement;
      dir.append(new Option("A to Z, oldest first", "1"), new Option("Z to A, newest first", "-1"));
      dir.value = String(draft.sort.dir);
      dir.addEventListener("change", () => change({ ...draft, sort: { ...draft.sort, dir: dir.value === "-1" ? -1 : 1 } }));
      pair.append(field("Sorted by", by), field("Order", dir));
      box.appendChild(pair);
    };

    const paintForm = () => {
      clear(form);
      if (!may) form.appendChild(el("div", "app-fb-note", "You can look at this interface. Only a super admin can change a company-wide one."));
      for (const n of notices) form.appendChild(el("div", "app-fb-warn", n));
      paintCheck(form);
      section("details", "Details", draft.site !== "" ? draft.site : "Whole company", buildDetails);
      section("libraries", "Libraries", many(draft.libraries.length, "library", "libraries"), buildLibraries);
      section("prefilters", "Pre-filters", draft.prefilters.length === 0 ? "None" : draft.prefilters.map((p) => p.picks.map((x) => x.label).join(", ")).join("; "), buildPrefilters);
      draft.steps.forEach((s, n) => section(`step${n}`, `Step ${n + 1}: ${stepsInWords({ ...draft, steps: [s] })}`, `${many(s.tiles.length, "tile", "tiles")}${s.other ? ", Other" : ""}${s.all ? ", All" : ""}`, buildStep(n)));
      if (draft.steps.length < MAX_STEPS && may) {
        const add = btn("Add a step", "app-btn app-fb-addstep");
        add.disabled = bctx.termColumns.length === 0;
        add.addEventListener("click", () => {
          // a column no step uses yet, where there is one
          const used = new Set(draft.steps.map((s) => columnOf(bctx, s.cols)?.key));
          const c = bctx.termColumns.find((x) => !used.has(x.key)) ?? bctx.termColumns[0];
          void ensureNodes(c).then((ns) => {
            const last = draft.steps[draft.steps.length - 1];
            const after = last && columnOf(bctx, last.cols) === c ? last.level : 0;
            const levels = levelsFor(ns, insideOf(draft, c, ns), after);
            open = `step${draft.steps.length}`;
            change(addStep(draft, c, levels[0]?.level ?? after + 1));
          });
        });
        form.appendChild(add);
      }
      section("list", "The list", ["Document", ...draft.columns.map((c) => c.label)].join(", "), buildList);
      // a person who may only look cannot change anything
      if (!may) for (const c of Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(".app-fb-secbody input, .app-fb-secbody select, .app-fb-secbody button, .app-fb-check button"))) c.disabled = true;
    };

    // ---- the preview -----------------------------------------------------------------

    const bar = el("div", "app-fb-prevbar");
    bar.appendChild(el("span", "app-fb-prevtitle", "Preview"));
    const size = el("div", "app-fb-seg");
    const wide = btn("Wide", "app-fb-segbtn app-fb-segbtn-on");
    const narrow = btn("Phone", "app-fb-segbtn");
    const setSize = (p: boolean) => {
      phone = p;
      wide.classList.toggle("app-fb-segbtn-on", !phone);
      narrow.classList.toggle("app-fb-segbtn-on", phone);
      frame.classList.toggle("app-fb-frame-phone", phone);
    };
    wide.addEventListener("click", () => setSize(false));
    narrow.addEventListener("click", () => setSize(true));
    size.append(wide, narrow);
    bar.append(el("span", "app-bar-gap"), size);
    prev.append(bar, frame);
    // a narrow pane shows one of the two at a time
    const flip = el("div", "app-fb-seg app-fb-flip");
    const fBtn = btn("Form", "app-fb-segbtn app-fb-segbtn-on");
    const pBtn = btn("Preview", "app-fb-segbtn");
    const setFlip = (p: boolean) => {
      root.classList.toggle("app-fb-showprev", p);
      fBtn.classList.toggle("app-fb-segbtn-on", !p);
      pBtn.classList.toggle("app-fb-segbtn-on", p);
    };
    fBtn.addEventListener("click", () => setFlip(false));
    pBtn.addEventListener("click", () => setFlip(true));
    flip.append(fBtn, pBtn);
    root.insertBefore(flip, cols);

    syncDirty();
    paintTop();
    paintForm();
    mountPreview();
    if (o.check) void runCheck();
  };

  void showList();
}
