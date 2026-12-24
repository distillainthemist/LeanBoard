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
//    dialog's own link (`applyLink`) applied to a ticked set;
//  - a ticked set is closed by the store's own close (`closeActionsById`,
//    the rule "Close initiative…" uses), and "close and copy" is that
//    close, the dialog's own Duplicate with what the decision adds
//    (`continuedCopy`), and the same link (2026-12-24, issues 16, 4, 6).
// Only "Close initiative…" is new, and it is the initiative's own move
// to Completed with its open actions closed first.

import { el, clear } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { applyLink, LinkTarget } from "../../../shared/schema/actionLinks";
import type { LtkAction } from "../../../shared/schema/actions";
import { nowIso, todayIso } from "../../../shared/schema/id";
import type { Initiative } from "../improvement/initiativeModel";
import { adminOver, adminOverSite } from "../improvement/initiativeModel";
import { actionBelongsTo } from "../../../shared/schema/actions";
import { openInitiativeRowMenu } from "../improvement/rowMenu";
import { openMenu, openPopover, MenuHandle } from "../menu";
import { promptConfirm } from "../prompts";
import { mountPriorityFields, pickOwner, PriorityFieldsHandle } from "../priorities/dialogs";
import { applyPriorityFields, closeDialog, closePriority, LifecycleCtx } from "../priorities/lifecycle";
import { pillarIdIn, pillarLabel, Priority } from "../priorities/model";
import {
  ACTIONS_FILTERS,
  ActionsFilter,
  AdminAction,
  AdminFilter,
  AdminInitiativeRow,
  AdminSort,
  AdminSortKey,
  buildAdminTable,
  closable,
  closedWords,
  closeSetWords,
  closeWords,
  continuedCopy,
  continuedInComment,
  filterAdminTable,
  initiativeSub,
  NO_FILTER,
  orgChoices,
  orgLine,
  rolesLine,
  sortAdminTable,
  tallyWords,
  tickedWords,
} from "./adminModel";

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
  /** Initiatives a filter opened that the person has shut again. */
  const shut = new Set<string>();
  /** Ticked actions, by id, with the action as read. */
  const ticked = new Map<string, LtkAction>();
  // every open list's ticks follow the one set: an initiative linked to
  // two priorities is listed under both
  let tickSyncers: (() => void)[] = [];
  const syncTicks = () => {
    for (const f of tickSyncers) f();
  };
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
  search.placeholder = "Search priorities, initiatives and actions";
  search.setAttribute("aria-label", "Search priorities, initiatives and actions");
  const orgSel = el("select", "app-input app-adm-org") as HTMLSelectElement;
  orgSel.setAttribute("aria-label", "Organisation");
  const pillarSel = el("select", "app-input app-adm-pillar") as HTMLSelectElement;
  pillarSel.setAttribute("aria-label", "Sub-pillar");
  // one "Actions" filter (issue 15, 2026-12-24), where a tick for "No
  // open actions" stood: a state keeps the initiatives with such an
  // action, opens them and lists only those actions
  const actSel = el("select", "app-input app-adm-acts") as HTMLSelectElement;
  actSel.setAttribute("aria-label", "Actions");
  for (const [v, l] of ACTIONS_FILTERS) {
    const o = el("option", undefined, l) as HTMLOptionElement;
    o.value = v;
    actSel.appendChild(o);
  }
  const tally = el("span", "app-adm-tally");
  const moveBtn = btn("", "app-btn app-btn-primary app-adm-move");
  const status = el("span", "app-adm-status");
  const closeBtn = btn("✕ Close", "app-btn app-adm-close");
  closeBtn.addEventListener("click", close);
  const tools = el("div", "app-adm-tools");
  // the filters, then the search (Ben, 2026-12-21, test 15)
  tools.append(yearSel, orgSel, pillarSel, actSel, search);
  const right = el("div", "app-adm-right");
  right.append(status, moveBtn, tally, closeBtn);
  head.append(title, tools, right);
  const note = el("div", "app-adm-note");
  note.setAttribute("role", "status");
  note.style.display = "none";
  const body = el("div", "app-adm-body");
  overlay.append(head, note, body);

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
    shut.clear();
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
  actSel.addEventListener("change", () => {
    filter = { ...filter, actions: actSel.value as ActionsFilter };
    shut.clear();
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
    // a sub-pillar reads as the PRIORITY'S OWN SITE calls it (issue 13,
    // 2026-12-24): a super admin's table holds several sites' rows, and
    // one site's names over another's rows would be wrong
    const pillarById = new Map(data.pillars.map((x) => [x.id, x]));
    return buildAdminTable({
      year,
      // an admin's own: a super admin everywhere, a site admin their site
      priorities: data.priorities.filter((p) => scope === "all" || (p.org.site !== "" && adminOverSite(p.org.site, scope))),
      initiatives: d.initiatives().filter((i) => adminOver(i, scope)),
      actionsOf: (i) => actionsOfInit(i).map(wordAction),
      pillarOf: (p) => {
        const id = pillarIdIn(ctx.settings.period, p, year, data.pillars);
        const pl = pillarById.get(id);
        return { id, name: pl ? pillarLabel(pl, p.org.site) : "" };
      },
    });
  };

  const say = (text: string) => {
    busy = text;
    status.textContent = text;
  };
  /** Read everything again; `done` is what stays said afterwards (what
   *  a close did), until the next write. It has a line of its own under
   *  the head: in the head it pushed the search onto a second row. */
  const afterWrite = async (done = "") => {
    say("Reading…");
    try {
      await d.refresh();
    } finally {
      say("");
      note.textContent = done;
      note.style.display = done !== "" ? "" : "none";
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

  // ---- the ticked actions: one button, a menu of three things to do ----------
  // (Ben, 2026-12-24, "Option 1"). "Move 3 actions to…" read as text cut
  // short (issue 6), nothing closed a set (issue 4), and an action moved
  // to next year's initiative left the old year with no record of it
  // (issue 16: "a close and copy function").
  const paintMove = () => {
    moveBtn.style.display = ticked.size > 0 ? "" : "none";
    moveBtn.textContent = tickedWords(ticked.size);
  };
  /** Each ticked action AS IT STANDS NOW: one opened and changed in its
   *  dialog since it was ticked must not be saved from the older copy. */
  const tickedNow = (): LtkAction[] => {
    const now = new Map(d.actions().map((a) => [a.id, a]));
    return [...ticked.keys()].map((id) => now.get(id)).filter((a): a is LtkAction => a !== undefined);
  };
  const fail = async (what: string, e: unknown) => {
    say("");
    await promptConfirm({ title: what, note: e instanceof Error ? e.message : String(e), confirmLabel: "OK" });
  };

  /** "Which initiative?", for Move and for Close and copy. */
  const pickInitiative = (heading: string, run: (i: Initiative) => Promise<void>) => {
    pop?.close();
    pop = openPopover(
      moveBtn,
      (box) => {
        box.appendChild(el("div", "app-cp-menu-h", heading));
        const from = new Set([...ticked.values()].map((a) => a.initiativeId ?? ""));
        const ta = buildTypeAhead({
          placeholder: "Search initiatives",
          inputClass: "app-input",
          listOnFocus: true,
          noneWords: "No initiative matches.",
          local: (ql) => {
            const words = ql.split(/\s+/).filter((w) => w !== "");
            return d
              .initiatives()
              .filter((i) => i.status === "active" && adminOver(i, scope) && words.every((w) => `${i.title} ${initiativeSub(i)}`.toLowerCase().includes(w)))
              .slice(0, 50)
              .map((i) => ({
                label: i.title,
                // where it stands and the year it starts: next year's of the
                // same name must be told from this year's
                sub: initiativeSub(i),
                disabled: from.size === 1 && from.has(i.id),
                run: async () => {
                  pop?.close();
                  await run(i);
                },
              }));
          },
        });
        box.appendChild(ta.el);
        setTimeout(() => ta.input.focus(), 0);
      },
      { cls: "app-adm-pop" }
    );
  };
  const targetOf = (i: Initiative): LinkTarget => ({ kind: "initiative", id: i.id, boardId: i.boardId, title: i.title, detail: "", keywords: "", mine: true, near: true, cards: {} });

  const moveTicked = () =>
    pickInitiative("Move to which initiative?", async (i) => {
      say("Moving…");
      try {
        const list = tickedNow();
        for (const a of list) applyLink(a, targetOf(i), d.viewer.whoId);
        const { upsertActions } = await import("../store/actions");
        await upsertActions(list);
        ticked.clear();
      } catch (e) {
        await fail("Not moved", e);
      }
      await afterWrite();
    });

  /** Close the ticked open actions: asked once, naming the count. */
  const closeTicked = async () => {
    const list = tickedNow();
    const openOnes = list.filter(closable);
    if (openOnes.length === 0) {
      await promptConfirm({ title: "Nothing to close", note: "Every ticked action is already done or cancelled.", confirmLabel: "OK" });
      return;
    }
    if (!(await promptConfirm(closeSetWords(openOnes.length, list.length - openOnes.length)))) return;
    say("Closing…");
    let said = "";
    try {
      const { closeActionsById } = await import("../store/actions");
      const closed = await closeActionsById(openOnes.map((a) => a.id));
      said = closedWords(closed.length, list.length - closed.length);
      ticked.clear();
    } catch (e) {
      await fail("Not closed", e);
    }
    await afterWrite(said);
  };

  /** Close each ticked open action here and open a copy of it under
   *  another initiative: each year keeps its own record. The copy is
   *  written FIRST, so a failure never leaves work closed with nothing
   *  standing in its place. */
  const closeAndCopyTicked = () =>
    pickInitiative("Close here and copy to which initiative?", async (to) => {
      const list = tickedNow();
      const openOnes = list.filter(closable);
      if (openOnes.length === 0) {
        await promptConfirm({ title: "Nothing to copy", note: "Every ticked action is already done or cancelled.", confirmLabel: "OK" });
        return;
      }
      say("Copying…");
      let said = "";
      try {
        const by = ctx.actor();
        const today = todayIso();
        const at = nowIso();
        const fromOf = (a: LtkAction): Initiative | null => d.initiatives().find((i) => actionBelongsTo(i, { initiativeId: a.initiativeId, instanceId: a.instanceId ?? "" })) ?? null;
        const copies = openOnes.map((a) => {
          const copy = continuedCopy(a, by, fromOf(a), today, at);
          applyLink(copy, targetOf(to), d.viewer.whoId);
          return copy;
        });
        const { upsertActions, closeActionsById } = await import("../store/actions");
        await upsertActions(copies);
        say("Closing…");
        const closed = await closeActionsById(
          openOnes.map((a) => a.id),
          () => continuedInComment(by, to, today, at)
        );
        said = closedWords(closed.length, list.length - closed.length, to.title);
        ticked.clear();
      } catch (e) {
        await fail("Not finished", e);
      }
      await afterWrite(said);
    });

  moveBtn.addEventListener("click", () => {
    pop?.close();
    openMenu(moveBtn, [
      { label: "Move to another initiative…", run: moveTicked },
      { label: "Close and copy to another initiative…", run: closeAndCopyTicked },
      { label: "Close", run: () => void closeTicked() },
    ]);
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
    // the actions listed: all of them, or what a filter found (issue 15),
    // in which case the initiative stands open until it is shut by hand
    const listed = r.shown ?? r.actions;
    const found = r.shown !== undefined;
    const isOpen = found ? !shut.has(i.id) : open.has(i.id);
    const tog = btn(isOpen ? "▾" : "▸", "app-adm-tog");
    tog.title = isOpen ? "Hide its actions" : `Show its ${listed.length} action${listed.length === 1 ? "" : "s"}`;
    tog.setAttribute("aria-expanded", String(isOpen));
    tog.disabled = listed.length === 0;
    tog.addEventListener("click", () => {
      if (found) {
        if (shut.has(i.id)) shut.delete(i.id);
        else shut.add(i.id);
      } else if (open.has(i.id)) open.delete(i.id);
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
    if (isOpen) {
      const mine = new Map(actionsOfInit(i).map((a) => [a.id, a]));
      // the people offered up front in the action's dialog: the initiative's own
      const near = new Map<string, { whoId: string; who: string }>();
      for (const list of Object.values(i.roles ?? {})) for (const p of list) if (p.whoId !== "") near.set(p.whoId, { whoId: p.whoId, who: p.who });
      // "All n actions" (Ben, 2026-12-21, test 15): ticks the lot for a move
      const rowTicks: { id: string; tick: HTMLInputElement }[] = [];
      const allTick = el("input") as HTMLInputElement;
      const paintAll = () => {
        for (const x of rowTicks) x.tick.checked = ticked.has(x.id);
        const n = rowTicks.filter((x) => ticked.has(x.id)).length;
        allTick.checked = n > 0 && n === rowTicks.length;
        allTick.indeterminate = n > 0 && n < rowTicks.length;
      };
      const part = found && listed.length < r.actions.length;
      if (listed.length > 1 || part) {
        const hr = el("tr", "app-adm-action app-adm-acthead");
        const htd = el("td", "app-adm-first");
        htd.colSpan = 9;
        const lab = el("label", "app-adm-firstin app-adm-actfirst app-adm-actall");
        allTick.type = "checkbox";
        allTick.addEventListener("change", () => {
          for (const x of rowTicks) {
            const full = mine.get(x.id);
            if (allTick.checked && full) ticked.set(x.id, full);
            else ticked.delete(x.id);
          }
          syncTicks();
          paintMove();
        });
        // the tick takes what is LISTED; a filter's part says of how many
        lab.append(allTick, el("span", "", part ? `${listed.length === 1 ? "The 1 action" : `All ${listed.length} actions`} shown, of ${r.actions.length}` : `All ${listed.length} actions`));
        htd.appendChild(lab);
        hr.appendChild(htd);
        out.push(hr);
      }
      for (const a of listed) {
        const ar = el("tr", "app-adm-action" + (a.state !== "open" ? " app-adm-done" : ""));
        const td = el("td", "app-adm-first");
        const tdIn = el("div", "app-adm-firstin app-adm-actfirst");
        td.appendChild(tdIn);
        const tick = el("input") as HTMLInputElement;
        tick.type = "checkbox";
        tick.checked = ticked.has(a.id);
        tick.setAttribute("aria-label", `Tick “${a.what.slice(0, 60)}”`);
        tick.addEventListener("change", () => {
          const full = mine.get(a.id);
          if (tick.checked && full) ticked.set(a.id, full);
          else ticked.delete(a.id);
          syncTicks();
          paintMove();
        });
        rowTicks.push({ id: a.id, tick });
        // the action opens in the dialog every card uses (Ben, test 15),
        // by the road the Improvement tab's Gantt already takes
        const what = btn(a.what, "app-adm-cell app-adm-actwhat");
        what.title = "Open this action";
        what.addEventListener("click", () => {
          const full = mine.get(a.id);
          if (!full) return;
          pop?.close();
          void import("../actions/quickAdd").then((m) => m.openActionEditor(full, [...near.values()], () => void afterWrite()));
        });
        tdIn.append(tick, what);
        ar.append(td, el("td", "app-adm-people", a.who), el("td", "app-adm-links", ""), el("td", "app-adm-num", ""), el("td", "app-adm-num" + (a.late ? " app-adm-late" : ""), a.due), el("td", "app-adm-org", ""), el("td", "app-adm-org", ""), el("td", "app-adm-num app-adm-quiet", a.state === "open" ? (a.hold ? "On hold" : a.late ? "Late" : "Open") : a.state === "done" ? "Done" : "Cancelled"), el("td", "app-adm-menu"));
        out.push(ar);
      }
      tickSyncers.push(paintAll);
      paintAll();
    }
    return out;
  };

  let tableHost: HTMLElement = el("div");
  const paintTable = () => {
    const all = whole();
    tickSyncers = [];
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
