// The admin table (issue review 2026-12-21, issues 2 and 11): one
// year's priorities, each with its initiatives under it, for a site or
// super admin putting a year in order. A full-window surface over the
// Priorities screen, opened from the ⋮ menu of Priorities and of
// Improvement. Its rules are adminModel.ts (pure).
//
// IT HAS NO WRITE OF ITS OWN. "The priority popup is the one place a
// priority is changed" was widened to this second surface on these
// terms (Ben, 2026-12-21):
//  - a priority's cell opens THAT FIELD of the popup's own editor
//    (`mountPriorityFields`) and saves through the popup's own save
//    (`applyPriorityFields`);
//  - an initiative's cell opens the one form (`openEditDetails`), whose
//    save carries the link rule, a request to link, a priority proposed
//    to a new organisation and the history;
//  - archive is each thing's own archive; moving actions is the action
//    dialog's own link (`applyLink`) applied to a ticked set.
// Only "Close initiative…" is new, and it is the initiative's own move
// to Completed with its open actions closed first.

import { el, clear } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { applyLink, LinkTarget } from "../../../shared/schema/actionLinks";
import type { LtkAction } from "../../../shared/schema/actions";
import { todayIso } from "../../../shared/schema/id";
import type { Initiative } from "../improvement/initiativeModel";
import { adminOver, adminOverSite } from "../improvement/initiativeModel";
import { actionBelongsTo } from "../../../shared/schema/actions";
import { openInitiativeRowMenu } from "../improvement/rowMenu";
import { openMenu, openPopover, MenuHandle } from "../menu";
import { promptConfirm } from "../prompts";
import { mountPriorityFields, pickOwner, PriorityFieldsHandle } from "../priorities/dialogs";
import { applyPriorityFields, closeDialog, closePriority, LifecycleCtx } from "../priorities/lifecycle";
import { pillarIdIn, Priority } from "../priorities/model";
import { AdminAction, AdminFilter, AdminInitiativeRow, AdminSort, AdminSortKey, buildAdminTable, closeWords, filterAdminTable, NO_FILTER, orgChoices, orgLine, rolesLine, sortAdminTable, tallyWords } from "./adminModel";

export interface AdminDeps {
  /** Where the table mounts, and where dialogs it opens mount. */
  host: HTMLElement;
  ctx: LifecycleCtx;
  /** Every initiative and every initiative's actions, as the screen holds them. */
  initiatives: () => Initiative[];
  actions: () => LtkAction[];
  /** After any write: read everything again. */
  refresh: () => Promise<void>;
  viewer: { whoId: string };
  openBoard: (i: Initiative) => void;
}

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

type FieldPart = "statement" | "owner" | "subs" | "period" | "planned";

export function openAdminTable(d: AdminDeps): () => void {
  const { ctx } = d;
  const scope = ctx.viewerAdminScope;
  const overlay = el("div", "app-adm");
  d.host.appendChild(overlay);
  let year = ctx.viewYear();
  let filter: AdminFilter = { ...NO_FILTER };
  let sort: AdminSort | null = null;
  const open = new Set<string>();
  /** Ticked actions, by id, with the action as read. */
  const ticked = new Map<string, LtkAction>();
  let busy = "";
  let dead = false;
  let pop: MenuHandle | null = null;

  const close = () => {
    dead = true;
    pop?.close();
    overlay.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    // Escape closes the table only when nothing of its own is open over it
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (document.querySelector(".app-modal-overlay, .app-cp-scrim, .app-cp-menu") !== null) return;
    close();
  };
  document.addEventListener("keydown", onKey);

  // ---- the head: what is being looked at, and how it is narrowed ----------
  const head = el("div", "app-adm-head");
  const title = el("div", "app-adm-title", "Admin table");
  const yearSel = el("select", "app-input app-adm-year") as HTMLSelectElement;
  yearSel.setAttribute("aria-label", "Year");
  const search = el("input", "app-input app-adm-search") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search priorities and initiatives";
  search.setAttribute("aria-label", "Search priorities and initiatives");
  const orgSel = el("select", "app-input app-adm-org") as HTMLSelectElement;
  orgSel.setAttribute("aria-label", "Organisation");
  const pillarSel = el("select", "app-input app-adm-pillar") as HTMLSelectElement;
  pillarSel.setAttribute("aria-label", "Sub-pillar");
  const noOpenLabel = el("label", "app-adm-check");
  const noOpen = el("input") as HTMLInputElement;
  noOpen.type = "checkbox";
  noOpenLabel.append(noOpen, document.createTextNode(" No open actions"));
  const tally = el("span", "app-adm-tally");
  const moveBtn = btn("", "app-btn app-btn-primary app-adm-move");
  const status = el("span", "app-adm-status");
  const closeBtn = btn("✕ Close", "app-btn app-adm-close");
  closeBtn.addEventListener("click", close);
  const tools = el("div", "app-adm-tools");
  tools.append(yearSel, search, orgSel, pillarSel, noOpenLabel);
  const right = el("div", "app-adm-right");
  right.append(status, moveBtn, tally, closeBtn);
  head.append(title, tools, right);
  const body = el("div", "app-adm-body");
  overlay.append(head, body);

  for (const y of ctx.periodsOnOffer()) {
    const o = el("option", undefined, y) as HTMLOptionElement;
    o.value = y;
    yearSel.appendChild(o);
  }
  if (!Array.from(yearSel.options).some((o) => o.value === year)) {
    const o = el("option", undefined, year) as HTMLOptionElement;
    o.value = year;
    yearSel.appendChild(o);
  }
  yearSel.value = year;
  yearSel.addEventListener("change", () => {
    year = yearSel.value;
    filter = { ...filter, pillarId: "" };
    paint();
  });
  search.addEventListener("input", () => {
    filter = { ...filter, typed: search.value };
    paintTable();
  });
  orgSel.addEventListener("change", () => {
    filter = { ...filter, org: orgSel.value };
    paintTable();
  });
  pillarSel.addEventListener("change", () => {
    filter = { ...filter, pillarId: pillarSel.value };
    paintTable();
  });
  noOpen.addEventListener("change", () => {
    filter = { ...filter, noOpenActions: noOpen.checked };
    paintTable();
  });

  // ---- what the table holds -------------------------------------------------
  const today = todayIso();
  const wordAction = (a: LtkAction): AdminAction => ({
    id: a.id,
    what: a.description.trim() !== "" ? a.description : a.issue,
    who: a.assignees.map((x) => x.who).join(", "),
    due: a.due,
    state: a.status === "cancelled" ? "cancelled" : a.status === "done" || a.status === "verify" ? "done" : "open",
    late: a.status !== "done" && a.status !== "verify" && a.status !== "cancelled" && a.due !== "" && a.due < today && a.pdca !== "hold",
    hold: a.pdca === "hold",
  });
  const actionsOfInit = (i: Initiative): LtkAction[] => d.actions().filter((a) => actionBelongsTo(i, { initiativeId: a.initiativeId, instanceId: a.instanceId ?? "" }));
  // a role's name is the initiative's own (its template's, kept with it)
  const roles = (i: Initiative): string => rolesLine(i.roles, (key) => i.snapshot.roleLabels?.[key] ?? key.charAt(0).toUpperCase() + key.slice(1));
  const whole = () => {
    const data = ctx.data();
    const pillarName = new Map(data.pillars.map((x) => [x.id, x.name]));
    return buildAdminTable({
      year,
      // an admin's own: a super admin everywhere, a site admin their site
      priorities: data.priorities.filter((p) => scope === "all" || (p.org.site !== "" && adminOverSite(p.org.site, scope))),
      initiatives: d.initiatives().filter((i) => adminOver(i, scope)),
      actionsOf: (i) => actionsOfInit(i).map(wordAction),
      pillarOf: (p) => {
        const id = pillarIdIn(ctx.settings.period, p, year, data.pillars);
        return { id, name: pillarName.get(id) ?? "" };
      },
    });
  };

  const say = (text: string) => {
    busy = text;
    status.textContent = text;
  };
  const afterWrite = async () => {
    say("Reading…");
    try {
      await d.refresh();
    } finally {
      say("");
    }
    if (!dead) paint();
  };

  // ---- a priority's cell: that field of the popup's own editor ---------------
  // The OWNER's cell opens the picker itself, and a choice is saved at
  // once through the one save (test 14 of the 2026-12-21 round, Ben's
  // screenshot). Its field in a box could never work here: the box sat
  // OVER the picker's dialog (a menu is above a dialog), and a press on
  // a person, being a press outside the box, closed the box and dropped
  // the choice before it could be saved.
  const editOwner = (p: Priority) => {
    pop?.close();
    const current = p.ownerId !== "" ? { whoId: p.ownerId, who: p.ownerName } : null;
    void pickOwner(d.host, ctx.roster, current, "owner", ctx.ownerPickerFor(p.org)).then(async (r) => {
      if (r === null || dead) return;
      const data = ctx.data();
      const live = data.priorities.find((x) => x.id === p.id) ?? p;
      const h = mountPriorityFields({ host: d.host, priority: live, pillars: data.pillars, periodSettings: ctx.settings.period, viewYear: year, periods: ctx.periodsOnOffer(), roster: ctx.roster, ownerPicker: ctx.ownerPickerFor(live.org), onChange: () => undefined });
      h.setOwner(r === "clear" ? null : r);
      if (!h.dirty()) return;
      say("Saving…");
      try {
        await applyPriorityFields(live, h, data, ctx.actor());
        await ctx.changed();
        await afterWrite();
      } catch (e) {
        say(`Owner not saved: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  };

  const editPriority = (anchor: HTMLElement, p: Priority, part: FieldPart) => {
    if (part === "owner") {
      editOwner(p);
      return;
    }
    pop?.close();
    let handle: PriorityFieldsHandle | null = null;
    pop = openPopover(
      anchor,
      (box) => {
        const save = btn("Save", "app-btn app-btn-primary");
        const cancel = btn("Cancel", "app-link");
        const note = el("div", "app-cp-err");
        const sync = () => {
          if (!handle) return;
          const missing = handle.missing();
          save.disabled = missing.length > 0 || !handle.dirty();
          note.textContent = missing.length > 0 ? `Still needed: ${missing.join(", ")}` : "";
        };
        const data = ctx.data();
        handle = mountPriorityFields({ host: d.host, priority: p, pillars: data.pillars, periodSettings: ctx.settings.period, viewYear: year, periods: ctx.periodsOnOffer(), roster: ctx.roster, ownerPicker: ctx.ownerPickerFor(p.org), onChange: sync });
        const node = handle.parts?.[part];
        if (node) box.appendChild(node);
        const foot = el("div", "app-adm-popfoot");
        foot.append(cancel, save);
        box.append(note, foot);
        sync();
        cancel.addEventListener("click", () => pop?.close());
        save.addEventListener("click", () => {
          if (!handle) return;
          const h = handle;
          save.disabled = true;
          void (async () => {
            try {
              const live = ctx.data().priorities.find((x) => x.id === p.id) ?? p;
              await applyPriorityFields(live, h, ctx.data(), ctx.actor());
              pop?.close();
              await ctx.changed();
              await afterWrite();
            } catch (e) {
              note.textContent = `Not saved: ${e instanceof Error ? e.message : String(e)}`;
              save.disabled = false;
            }
          })();
        });
      },
      { cls: "app-adm-pop" }
    );
    setTimeout(() => (document.querySelector(".app-adm-pop input, .app-adm-pop textarea, .app-adm-pop select") as HTMLElement | null)?.focus(), 0);
  };

  const archivePriority = async (p: Priority) => {
    const r = await closeDialog(d.host, p, "archive");
    if (r === null) return;
    await closePriority(ctx, p, "archive", r);
    await afterWrite();
  };

  const editInitiative = (i: Initiative) => {
    void import("../improvement/editDetails").then(({ openEditDetails }) => openEditDetails({ host: d.host, initiative: i, actor: ctx.actor(), onSaved: () => void afterWrite() }));
  };

  /** The initiative's own move to Completed, its open actions closed
   *  first: asked, then done. */
  const closeInitiative = async (r: AdminInitiativeRow) => {
    const i = r.initiative;
    if (!(await promptConfirm(closeWords(i.title, r.openActions)))) return;
    say("Closing…");
    try {
      const [{ closeOpenActionsOf }, { saveInitiative, appendInitiativeEvent }] = await Promise.all([import("../store/actions"), import("../store/initiatives")]);
      const closed = await closeOpenActionsOf(i);
      const from = i.snapshot.stages.find((st) => st.id === i.stageId)?.name ?? i.stageId;
      i.status = "completed";
      i.toPeriod = ctx.currentPeriod;
      await saveInitiative(i);
      await appendInitiativeEvent(i, "stagemove", { from, to: "Complete", comment: `Closed from the admin table${closed > 0 ? `, with ${closed} open action${closed === 1 ? "" : "s"}` : ""}` }, ctx.actor());
    } catch (e) {
      say("");
      await promptConfirm({ title: "Not closed", note: e instanceof Error ? e.message : String(e), confirmLabel: "OK" });
    }
    await afterWrite();
  };

  // ---- moving the ticked actions: the action dialog's own link, for a set ---
  const paintMove = () => {
    moveBtn.style.display = ticked.size > 0 ? "" : "none";
    moveBtn.textContent = `Move ${ticked.size} action${ticked.size === 1 ? "" : "s"} to…`;
  };
  moveBtn.addEventListener("click", () => {
    pop?.close();
    pop = openPopover(
      moveBtn,
      (box) => {
        box.appendChild(el("div", "app-cp-menu-h", "Move to which initiative?"));
        const from = new Set([...ticked.values()].map((a) => a.initiativeId ?? ""));
        const ta = buildTypeAhead({
          placeholder: "Search initiatives",
          inputClass: "app-input",
          listOnFocus: true,
          noneWords: "No initiative matches.",
          local: (ql) =>
            d
              .initiatives()
              .filter((i) => i.status === "active" && adminOver(i, scope) && (ql === "" || i.title.toLowerCase().includes(ql)))
              .slice(0, 50)
              .map((i) => ({
                label: i.title,
                sub: orgLine(i.org),
                disabled: from.size === 1 && from.has(i.id),
                run: async () => {
                  const target: LinkTarget = { kind: "initiative", id: i.id, boardId: i.boardId, title: i.title, detail: "", keywords: "", mine: true, near: true, cards: {} };
                  const list = [...ticked.values()];
                  for (const a of list) applyLink(a, target, d.viewer.whoId);
                  const { upsertActions } = await import("../store/actions");
                  await upsertActions(list);
                  ticked.clear();
                  pop?.close();
                  await afterWrite();
                },
              })),
        });
        box.appendChild(ta.el);
        setTimeout(() => ta.input.focus(), 0);
      },
      { cls: "app-adm-pop" }
    );
  });

  // ---- the table ----------------------------------------------------------------
  const COLS: [AdminSortKey | "", string][] = [
    ["title", "Priority / initiative"],
    ["owner", "Owner / people"],
    ["pillar", "Sub-pillar / linked priorities"],
    ["start", "Start"],
    ["end", "End"],
    ["org", "Organisation"],
    ["", "Other organisations"],
    ["count", "Initiatives / open actions"],
  ];

  const cell = (text: string, cls: string, onEdit?: (anchor: HTMLElement) => void, hint = ""): HTMLElement => {
    const td = el("td", cls);
    if (!onEdit) {
      td.textContent = text;
      return td;
    }
    const b = btn(text !== "" ? text : "—", "app-adm-cell");
    b.title = hint;
    b.addEventListener("click", () => onEdit(b));
    td.appendChild(b);
    return td;
  };

  const initiativeRows = (r: AdminInitiativeRow, statementOf: (id: string) => string): HTMLElement[] => {
    const i = r.initiative;
    const tr = el("tr", "app-adm-init" + (i.status === "completed" ? " app-adm-done" : ""));
    const firstTd = el("td", "app-adm-first");
    const first = el("div", "app-adm-firstin");
    firstTd.appendChild(first);
    const tog = btn(open.has(i.id) ? "▾" : "▸", "app-adm-tog");
    tog.title = open.has(i.id) ? "Hide its actions" : `Show its ${r.actions.length} action${r.actions.length === 1 ? "" : "s"}`;
    tog.setAttribute("aria-expanded", String(open.has(i.id)));
    tog.disabled = r.actions.length === 0;
    tog.addEventListener("click", () => {
      if (open.has(i.id)) open.delete(i.id);
      else open.add(i.id);
      paintTable();
    });
    const name = btn(i.title, "app-adm-cell");
    name.title = "Edit details";
    name.addEventListener("click", () => editInitiative(i));
    first.append(tog, name);
    if (i.status === "completed") first.appendChild(el("span", "app-adm-tag", "Completed"));
    tr.appendChild(firstTd);
    const edit = () => editInitiative(i);
    const links = i.priorities.map((l) => `${l.primary ? "★ " : ""}${statementOf(l.priorityId)}`).join(" · ");
    tr.append(
      cell(roles(i), "app-adm-people", edit, "Edit details: roles"),
      cell(links, "app-adm-links", edit, "Edit details: linked priorities"),
      cell(i.period, "app-adm-num", edit, "Edit details: start year"),
      cell(i.status === "completed" ? i.toPeriod : "", "app-adm-num"),
      cell(orgLine(i.org), "app-adm-org", edit, "Edit details: organisation"),
      cell((i.alsoOrgs ?? []).map(orgLine).join(" · "), "app-adm-org", edit, "Edit details: other organisations"),
      cell(r.actions.length === 0 ? "No actions" : `${r.openActions} open of ${r.actions.filter((a) => a.state !== "cancelled").length}`, "app-adm-num" + (r.openActions === 0 ? " app-adm-quiet" : ""))
    );
    const menuTd = el("td", "app-adm-menu");
    const more = btn("⋮", "app-btn app-adm-more");
    more.setAttribute("aria-label", `More for ${i.title}`);
    more.addEventListener("click", () => {
      openInitiativeRowMenu(more, i, {
        host: d.host,
        viewer: { whoId: d.viewer.whoId, adminScope: scope },
        actor: ctx.actor,
        roster: ctx.roster,
        currentPeriod: ctx.currentPeriod,
        onOpen: d.openBoard,
        onChanged: () => void afterWrite(),
        extra: (x) => [{ label: "Close initiative…", run: () => void closeInitiative(r), disabled: x.status !== "active" }],
      });
    });
    menuTd.appendChild(more);
    tr.appendChild(menuTd);
    const out: HTMLElement[] = [tr];
    if (open.has(i.id)) {
      const mine = new Map(actionsOfInit(i).map((a) => [a.id, a]));
      for (const a of r.actions) {
        const ar = el("tr", "app-adm-action" + (a.state !== "open" ? " app-adm-done" : ""));
        const td = el("td", "app-adm-first");
        const tdIn = el("div", "app-adm-firstin app-adm-actfirst");
        td.appendChild(tdIn);
        const tick = el("input") as HTMLInputElement;
        tick.type = "checkbox";
        tick.checked = ticked.has(a.id);
        tick.setAttribute("aria-label", `Tick “${a.what.slice(0, 60)}” to move it`);
        tick.addEventListener("change", () => {
          const full = mine.get(a.id);
          if (tick.checked && full) ticked.set(a.id, full);
          else ticked.delete(a.id);
          paintMove();
        });
        tdIn.append(tick, el("span", "app-adm-actwhat", a.what));
        ar.append(td, el("td", "app-adm-people", a.who), el("td", "app-adm-links", ""), el("td", "app-adm-num", ""), el("td", "app-adm-num" + (a.late ? " app-adm-late" : ""), a.due), el("td", "app-adm-org", ""), el("td", "app-adm-org", ""), el("td", "app-adm-num app-adm-quiet", a.state === "open" ? (a.hold ? "On hold" : a.late ? "Late" : "Open") : a.state === "done" ? "Done" : "Cancelled"), el("td", "app-adm-menu"));
        out.push(ar);
      }
    }
    return out;
  };

  let tableHost: HTMLElement = el("div");
  const paintTable = () => {
    const all = whole();
    const shown = sortAdminTable(filterAdminTable(all, filter, roles), sort);
    tally.textContent = tallyWords(shown);
    paintMove();
    const statementOf = (id: string): string => (ctx.data().priorities.find((p) => p.id === id)?.statement ?? "A priority").slice(0, 60);
    const table = el("table", "app-adm-table");
    // fixed shares of the width, so every column is on screen at once
    const cg = el("colgroup");
    for (const w of [23, 13, 17, 6, 6, 11, 10, 10, 4]) {
      const c = el("col");
      c.style.width = `${w}%`;
      cg.appendChild(c);
    }
    table.appendChild(cg);
    const thead = el("thead");
    const hr = el("tr");
    for (const [key, label] of COLS) {
      const th = el("th");
      if (key === "") th.textContent = label;
      else {
        const b = btn(`${label}${sort?.key === key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}`, "app-adm-sort");
        b.title = "Sort by this column";
        b.addEventListener("click", () => {
          sort = sort?.key !== key ? { key, dir: 1 } : sort.dir === 1 ? { key, dir: -1 } : null;
          paintTable();
        });
        th.appendChild(b);
      }
      hr.appendChild(th);
    }
    hr.appendChild(el("th"));
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el("tbody");
    for (const row of shown.priorities) {
      const p = row.priority;
      const may = ctx.canManage(p.org);
      const tr = el("tr", "app-adm-pri" + (p.status !== "active" ? " app-adm-done" : ""));
      const edit = (part: FieldPart) => (may ? (anchor: HTMLElement) => editPriority(anchor, p, part) : undefined);
      const first = cell(p.statement, "app-adm-first", edit("statement"), "Change the title");
      if (p.status !== "active") first.appendChild(el("span", "app-adm-tag", p.status === "proposed" ? "Proposed" : "Completed"));
      tr.append(
        first,
        cell(p.ownerName, "app-adm-people", edit("owner"), "Change the owner"),
        cell(row.pillarName, "app-adm-links", edit("subs"), "Change the sub-pillar"),
        cell(p.period, "app-adm-num", edit("period"), "Change the start year"),
        cell(p.status === "completed" ? p.toPeriod : p.plannedEnd, "app-adm-num", p.status === "completed" ? undefined : edit("planned"), "Change the planned end"),
        cell(orgLine(p.org), "app-adm-org"),
        cell("", "app-adm-org"),
        cell(`${row.initiatives.length} initiative${row.initiatives.length === 1 ? "" : "s"}`, "app-adm-num" + (row.initiatives.length === 0 ? " app-adm-quiet" : ""))
      );
      const menuTd = el("td", "app-adm-menu");
      const more = btn("⋮", "app-btn app-adm-more");
      more.setAttribute("aria-label", `More for ${p.statement}`);
      more.addEventListener("click", () => {
        openMenu(more, [
          { label: "Open the priority", run: () => ctx.open(p) },
          { label: "Archive…", run: () => void archivePriority(p), disabled: !may || p.status === "completed" },
        ]);
      });
      menuTd.appendChild(more);
      tr.appendChild(menuTd);
      tbody.appendChild(tr);
      for (const r of row.initiatives) for (const x of initiativeRows(r, statementOf)) tbody.appendChild(x);
    }
    if (shown.unlinked.length > 0) {
      const tr = el("tr", "app-adm-group");
      const td = el("td", undefined, `No priority (${shown.unlinked.length})`) as HTMLTableCellElement;
      td.colSpan = COLS.length + 1;
      tr.appendChild(td);
      tbody.appendChild(tr);
      for (const r of shown.unlinked) for (const x of initiativeRows(r, statementOf)) tbody.appendChild(x);
    }
    if (shown.priorities.length === 0 && shown.unlinked.length === 0) {
      const tr = el("tr");
      const td = el("td", "app-adm-empty", all.priorities.length + all.unlinked.length === 0 ? `Nothing for ${year}.` : "Nothing matches.") as HTMLTableCellElement;
      td.colSpan = COLS.length + 1;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    const next = el("div", "app-adm-scroll");
    next.appendChild(table);
    const at = tableHost.scrollTop;
    tableHost.replaceWith(next);
    tableHost = next;
    tableHost.scrollTop = at;
  };

  /** The whole surface: the choosers follow the year, then the table. */
  const paint = () => {
    const all = whole();
    clear(orgSel);
    for (const [v, l] of [["", "All organisations"], ...orgChoices(all).map((o) => [o, o])] as [string, string][]) {
      const o = el("option", undefined, l) as HTMLOptionElement;
      o.value = v;
      orgSel.appendChild(o);
    }
    if (!Array.from(orgSel.options).some((o) => o.value === filter.org)) filter = { ...filter, org: "" };
    orgSel.value = filter.org;
    clear(pillarSel);
    const subs = new Map(all.priorities.filter((r) => r.pillarId !== "").map((r) => [r.pillarId, r.pillarName]));
    for (const [v, l] of [["", "All sub-pillars"], ...[...subs.entries()].sort((a, b) => a[1].localeCompare(b[1]))] as [string, string][]) {
      const o = el("option", undefined, l) as HTMLOptionElement;
      o.value = v;
      pillarSel.appendChild(o);
    }
    if (!subs.has(filter.pillarId)) filter = { ...filter, pillarId: "" };
    pillarSel.value = filter.pillarId;
    status.textContent = busy;
    paintTable();
  };
  body.appendChild(tableHost);
  paint();
  return close;
}
