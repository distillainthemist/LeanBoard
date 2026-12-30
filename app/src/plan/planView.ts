// "My plan" on the hub's Actions tab (Ben, 2026-12-24; docs/backlog.md,
// P1 to P6): a person's own GTD view of their actions. Five columns
// where they fit — Inbox and Next wide with the board's own card, then
// Waiting for, Not before and Someday / Maybe narrow with a simple card
// — and one page of groups where they do not (a phone, a split pane),
// measured by this view's own width.
//
// Nothing here changes an action except the things every card can do:
// its complete circle and its dialog. Placing, a context and a "not
// before" day are the PLAN's, kept on the person's own row.
//
// Every rule is in model.ts. This file draws them and turns a press or
// a drop into one change, laid over the plan as it stands at the write.

import { clear, el, ensureStylesheet } from "../../../shared/ui/dom";
import { makeInteractive } from "../../../shared/interact/drag";
import { actionCard } from "../../../shared/ui/actionCard";
import { actionRow, completeCircle } from "../../../shared/ui/actionUi";
import { draggableRow } from "../../../shared/ui/dragList";
import { openDialog } from "../../../shared/ui/dialog";
import { helpId, helpName, helpPopup, helpPut } from "../../../shared/ui/helpName";
import { assigneesLabel, isOverdue, type LtkAction } from "../../../shared/schema/actions";
import { isoLocal } from "../../../shared/schema/recurrence";
import { ACTIONBOARD_CSS } from "../../../controls/ActionBoard/styles";
import type { PlanHostContext, PlanMount } from "../../../controls/LeanHub/types";
import { closeMenus, openMenu, openPopover, type MenuEntry } from "../menu";
import { PLAN_CSS } from "./planCss";
import {
  addContext,
  cleanContextName,
  columnOf,
  columnsOf,
  CONTEXT_NAME_MAX,
  contextNameRefusal,
  contextOf,
  contextsOf,
  CONTEXTS_MAX,
  contextUse,
  dayWords,
  emptyPlan,
  heldByOthers,
  inPlan,
  markReviewed,
  nextGroups,
  overruledDay,
  parsePlan,
  place,
  placeInContext,
  pressing,
  PLAN_COLUMNS,
  PLAN_LISTS,
  planJson,
  removeContext,
  renameContext,
  reviewLine,
  saveRefusal,
  setContext,
  setContexts,
  setNotBefore,
  tidy,
  type Plan,
  type PlanColumn,
} from "./model";

/** Where the plan is kept. The hub's screen supplies the store; with no
 *  host (demo mode, a harness) it is kept in memory. */
export interface PlanSource {
  /** The plan as it is kept ("" = none yet). */
  load: () => Promise<string>;
  /** Read the plan as it stands, apply, save; resolves with what was saved. */
  change: (apply: (raw: string) => string) => Promise<string>;
  /** Open actions the viewer raised (read when the line is opened). */
  raised: () => Promise<LtkAction[]>;
}

/** Five columns need this much of the view's own width; under it, the
 *  page of groups. */
export const COLUMNS_MIN_WIDTH = 1000;
/** Each list's help callout, on its heading in both layouts. */
const LIST_HELP: Record<PlanColumn, string> = {
  inbox: helpId("home.actions.plan.inbox"),
  next: helpId("home.actions.plan.next"),
  waiting: helpId("home.actions.plan.waiting"),
  notBefore: helpId("home.actions.plan.notbefore"),
  someday: helpId("home.actions.plan.someday"),
};
/** Under this the page's place button drops below its row. */
const NARROW_WIDTH = 560;

const tomorrowOf = (today: string): string => {
  const [y, m, d] = today.split("-").map(Number);
  return isoLocal(new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + 1));
};

const newContextId = (): string => `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export function mountPlan(host: HTMLElement, first: PlanHostContext, source: PlanSource): PlanMount {
  ensureStylesheet("ltk-actionboard-css", ACTIONBOARD_CSS);
  ensureStylesheet("app-plan-css", PLAN_CSS);
  const root = el("div", "app-plan");
  host.appendChild(root);

  let ctx = first;
  let plan: Plan = emptyPlan();
  let state: "loading" | "ready" | "failed" = "loading";
  let dead = false;
  let wide = false;
  let narrow = false;
  let note = "";
  /** Writes still travelling: the saved copy replaces ours only when the
   *  last of them lands, so an older answer never undoes a newer change. */
  let pending = 0;
  let raised: LtkAction[] | null = null;
  let raisedState: "closed" | "loading" | "open" | "failed" = "closed";
  /** The closed lines of the page of groups. */
  const opened: Record<"notBefore" | "someday", boolean> = { notBefore: false, someday: false };

  const today = (): string => isoLocal(new Date());
  const mine = (): LtkAction[] => ctx.actions.filter((a) => inPlan(a, ctx.viewerId));

  // ---- loading and saving ----

  const load = (): void => {
    state = "loading";
    paint();
    source.load().then(
      (raw) => {
        if (dead) return;
        plan = parsePlan(raw);
        state = "ready";
        paint();
      },
      () => {
        if (dead) return;
        state = "failed";
        paint();
      }
    );
  };

  /** One change: shown at once, then laid over the plan as it stands at
   *  the write and tidied there against the person's whole list. */
  const mutate = (fn: (p: Plan) => Plan): void => {
    if (ctx.readOnly || state !== "ready") return;
    const next = fn(plan);
    const refusal = saveRefusal(next);
    if (refusal !== "") {
      note = refusal;
      paint();
      return;
    }
    plan = next;
    note = "";
    paint();
    const all = ctx.actions;
    const who = ctx.viewerId;
    const day = today();
    pending++;
    source.change((raw) => planJson(tidy(fn(parsePlan(raw)), all, who, day))).then(
      (saved) => {
        pending--;
        if (dead || pending > 0) return;
        const kept = parsePlan(saved);
        if (planJson(kept) !== planJson(plan)) {
          plan = kept;
          paint();
        }
      },
      () => {
        pending--;
        if (dead) return;
        note = "That change was not saved. Your plan is shown as it was last saved.";
        if (pending === 0) load();
      }
    );
  };

  // ---- the card menu, the day box, the contexts editor ----

  /** Why a late action is not offered a "not before" day (Ben, test 4
   *  of the plan, 2026-12-24: he set one on a late action and "it just
   *  stayed in next"). It always shows (`pressing`), so the day changed
   *  nothing he could see: the step is not offered, and the reason is
   *  said where he reaches for it. */
  const STAYS = "An action that is late or due today stays on show. It cannot be put away until a day.";

  const menuFor = (a: LtkAction, anchor: HTMLElement): MenuEntry[] => {
    const day = today();
    const stays = pressing(a, day);
    const entry = plan.entries[a.id];
    const col = columnOf(a, plan, day);
    const list = entry?.list ?? "inbox";
    const ctxNow = contextOf(plan, a.id);
    const put = entry?.notBefore !== undefined && entry.notBefore > day ? entry.notBefore : "";
    return [
      { heading: "Move to" },
      ...PLAN_LISTS.map((l) => ({
        label: l.label,
        on: col !== "notBefore" && list === l.key,
        run: () => mutate((p) => place(p, a.id, l.key)),
      })),
      { sep: true },
      { heading: "Context" },
      ...contextsOf(plan).map((c) => ({
        label: c.name,
        on: ctxNow?.id === c.id,
        run: () => mutate((p) => setContext(p, a.id, c.id)),
      })),
      { label: "No context", on: ctxNow === null, run: () => mutate((p) => setContext(p, a.id, "")) },
      { sep: true },
      stays
        ? { label: put !== "" ? `Not before ${dayWords(put, day)}` : "Not before…", disabled: true, title: STAYS, run: () => undefined }
        : { label: put !== "" ? `Not before ${dayWords(put, day)}…` : "Not before…", run: () => askDay(anchor, a) },
      put !== "" && { label: "Clear the day", run: () => mutate((p) => setNotBefore(p, a.id, "", today())) },
    ];
  };

  /** Ask for the "not before" day, in a small box against `anchor`. */
  const askDay = (anchor: HTMLElement, a: LtkAction): void => {
    if (!anchor.isConnected) anchor = root;
    openPopover(anchor, (box, handle) => {
      const day = today();
      const wrap = el("div", "app-plan-day");
      wrap.appendChild(el("div", "app-plan-day-h", "Not before"));
      const input = el("input", "app-input") as HTMLInputElement;
      input.type = "date";
      input.min = tomorrowOf(day);
      const was = plan.entries[a.id]?.notBefore;
      if (was !== undefined && was > day) input.value = was;
      input.setAttribute("aria-label", "Not before");
      const set = el("button", "app-btn app-btn-primary", "Set") as HTMLButtonElement;
      set.type = "button";
      const sync = () => {
        set.disabled = !(input.value !== "" && input.value > day);
      };
      const done = () => {
        if (set.disabled) return;
        const value = input.value;
        handle().close();
        mutate((p) => setNotBefore(p, a.id, value, today()));
      };
      input.addEventListener("input", sync);
      input.addEventListener("change", sync);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          done();
        }
      });
      set.addEventListener("click", done);
      sync();
      const row = el("div", "app-plan-day-row");
      row.append(input, set);
      wrap.appendChild(row);
      box.appendChild(wrap);
      setTimeout(() => input.focus(), 0);
    });
  };

  /** The person's contexts: a draft, saved whole. Its × is plain because
   *  Cancel is its undo; Save lays the set over the plan as it stands. */
  const editContexts = (): void => {
    let draft: Plan = { ...plan, contexts: [...contextsOf(plan)] };
    const use = contextUse(plan);
    // the dialog every card's own forms use (shared/ui/dialog.ts), over
    // the hub: it is in the hub's chunk already, where the Priorities
    // screen's modal would have brought that screen's helpers with it
    const m = openDialog({
      host: (root.closest(".ltk-root") as HTMLElement | null) ?? document.body,
      title: "Your contexts",
      help: helpPopup("home.contexts"),
      maxWidth: 460,
      buttons: [
        { label: "Cancel", kind: "secondary", onClick: () => m.close() },
        {
          label: "Save",
          kind: "primary",
          onClick: () => {
            const set = contextsOf(draft);
            m.close();
            mutate((p) => setContexts(p, set));
          },
        },
      ],
    });
    const list = el("div");
    const refusal = el("div", "app-plan-refusal");
    refusal.setAttribute("role", "alert");
    const addRow = helpName("home.contexts.add", el("div", "app-plan-ctxadd"));
    const name = el("input", "app-input") as HTMLInputElement;
    name.placeholder = "A place or a tool you work with";
    name.maxLength = CONTEXT_NAME_MAX;
    name.setAttribute("aria-label", "New context");
    const add = el("button", "app-btn", "＋ Add") as HTMLButtonElement;
    add.type = "button";
    const syncAdd = () => {
      add.disabled = cleanContextName(name.value) === "" || contextsOf(draft).length >= CONTEXTS_MAX;
      add.title = contextsOf(draft).length >= CONTEXTS_MAX ? `${CONTEXTS_MAX} contexts at most` : "";
    };
    const paintList = () => {
      clear(list);
      const rows = [...contextsOf(draft)];
      if (rows.length === 0) list.appendChild(el("div", "app-plan-empty", "No contexts. Next is then one list."));
      rows.forEach((c, k) => {
        const row = helpName("home.contexts.row", el("div", "app-plan-ctxrow"));
        const grip = el("span", "app-plan-grip", "⠿");
        grip.title = "Drag to put in order";
        const box = el("input", "app-input") as HTMLInputElement;
        box.value = c.name;
        box.maxLength = CONTEXT_NAME_MAX;
        box.setAttribute("aria-label", "Context");
        box.addEventListener("change", () => {
          const why = contextNameRefusal(draft, box.value, c.id);
          refusal.textContent = why;
          if (why !== "") {
            box.value = c.name;
            return;
          }
          draft = renameContext(draft, c.id, box.value);
          paintList();
        });
        const n = use[c.id] ?? 0;
        const used = el("span", "app-plan-use", n === 0 ? "" : n === 1 ? "1 action" : `${n} actions`);
        const del = helpName("home.contexts.row.remove", el("button", "app-link", "✕") as HTMLButtonElement);
        del.type = "button";
        del.title = n === 0 ? "Remove this context" : "Remove this context. Its actions go to No context.";
        del.setAttribute("aria-label", `Remove ${c.name}`);
        del.addEventListener("click", () => {
          draft = removeContext(draft, c.id);
          refusal.textContent = "";
          paintList();
        });
        row.append(grip, box, used, del);
        draggableRow(row, grip, "app-plan-ctx", k, rows, () => {
          draft = { ...draft, contexts: rows };
          paintList();
        });
        list.appendChild(row);
      });
      syncAdd();
    };
    const doAdd = () => {
      const why = contextNameRefusal(draft, name.value);
      refusal.textContent = why;
      if (why !== "" || add.disabled) return;
      draft = addContext(draft, name.value, newContextId());
      name.value = "";
      paintList();
      name.focus();
    };
    name.addEventListener("input", syncAdd);
    name.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doAdd();
      }
    });
    add.addEventListener("click", doAdd);
    addRow.append(name, add);
    m.body.append(list, addRow, refusal);
    paintList();
  };

  // ---- drag: a card onto a column, or onto a context under Next ----

  interface Zone {
    el: HTMLElement;
    /** What a drop here does; null = nothing (the card is already here). */
    drop: (a: LtkAction) => void;
    /** Is the action already here? */
    holds: (a: LtkAction) => boolean;
    /** Slack above and below, in px: a context's box takes half the gap
     *  to its neighbour, so a drop between two boxes is never the
     *  column's (which would mean "No context"). */
    slack?: number;
    /** Why this action cannot be dropped here, or "": the zone then does
     *  not light for it, and a drop says the reason and changes nothing. */
    why?: (a: LtkAction) => string;
  }
  let zones: Zone[] = [];
  let ghost: HTMLElement | null = null;
  let target: Zone | undefined;

  const zoneAt = (x: number, y: number, a: LtkAction): Zone | undefined => {
    // the context groups are listed before their column, so a drop on a
    // group is the group's
    for (const z of zones) {
      const r = z.el.getBoundingClientRect();
      const s = z.slack ?? 0;
      if (x >= r.left && x <= r.right && y >= r.top - s && y <= r.bottom + s) return z.holds(a) ? undefined : z;
    }
    return undefined;
  };

  const draggable = (card: HTMLElement, a: LtkAction): void => {
    if (ctx.readOnly) {
      card.addEventListener("click", (e) => {
        if ((e.target as Element | null)?.closest("button")) return;
        ctx.onEdit(a);
      });
      return;
    }
    let dx = 0;
    let dy = 0;
    const end = () => {
      ghost?.remove();
      ghost = null;
      card.classList.remove("app-plan-dragging");
      root.classList.remove("app-plan-dragon");
      for (const z of zones) z.el.classList.remove("app-plan-drop");
    };
    makeInteractive(card, {
      holdToDrag: true,
      onCancel: () => {
        target = undefined;
        end();
      },
      onTap: () => ctx.onEdit(a),
      onStart: (e) => {
        closeMenus();
        const r = card.getBoundingClientRect();
        dx = e.clientX - r.left;
        dy = e.clientY - r.top;
        const g = card.cloneNode(true) as HTMLElement;
        g.classList.add("app-plan-ghost");
        g.style.width = `${r.width}px`;
        g.style.left = `${r.left}px`;
        // popup-gate: ok — not a popup: a dragged card's ghost starts where the card is and follows the pointer
        g.style.top = `${r.top}px`;
        document.body.appendChild(g);
        ghost = g;
        card.classList.add("app-plan-dragging");
        // while a card is carried every context opens to a target a
        // hand can hit: an empty one is only its heading at rest (Ben,
        // 2026-12-24: "a little hard to drag into the context boxes")
        root.classList.add("app-plan-dragon");
      },
      onMove: (e) => {
        if (!ghost) return;
        ghost.style.left = `${e.clientX - dx}px`;
        ghost.style.top = `${e.clientY - dy}px`;
        target = zoneAt(e.clientX, e.clientY, a);
        const lit = target !== undefined && (target.why?.(a) ?? "") === "" ? target : undefined;
        for (const z of zones) z.el.classList.toggle("app-plan-drop", z === lit);
      },
      onEnd: () => {
        const z = target;
        target = undefined;
        end();
        if (!z) return;
        const why = z.why?.(a) ?? "";
        if (why !== "") {
          note = why;
          paint();
          return;
        }
        z.drop(a);
      },
    });
  };

  // ---- the pieces ----

  const moreButton = (a: LtkAction): HTMLButtonElement => {
    const b = helpName("home.actions.plan.card.more", el("button", "app-link app-plan-more", "⋮") as HTMLButtonElement);
    b.type = "button";
    b.title = "Move, context, not before";
    b.setAttribute("aria-label", "Move, context, not before");
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      openMenu(b, menuFor(a, b), { align: "right" });
    });
    return b;
  };

  /** The board's own card, with what the plan adds under it. */
  const detailedCard = (a: LtkAction, underContext = false): HTMLElement => {
    const card = helpName("home.actions.plan.card", actionCard(a, {
      doneColor: ctx.colors.done,
      overdueColor: ctx.colors.overdue,
      openColor: ctx.colors.open,
      readOnly: ctx.readOnly,
      showIssue: true,
      onChanged: () => ctx.onChanged(a),
    }));
    const foot = el("div", "app-plan-foot");
    const c = contextOf(plan, a.id);
    // under its context's own heading the chip would only repeat it
    if (c !== null && !underContext) foot.appendChild(el("span", "app-plan-chip", c.name));
    const over = overruledDay(a, plan, today());
    if (over !== "") {
      const chip = el("span", "app-plan-chip app-plan-chip-day", `Not before ${dayWords(over, today())}`);
      chip.title = "Shown anyway: it is late or due today.";
      foot.appendChild(chip);
    }
    if (!ctx.readOnly) foot.appendChild(moreButton(a));
    if (foot.childElementCount > 0) card.appendChild(foot);
    draggable(card, a);
    return card;
  };

  /** One line and its date: the three narrow columns. */
  const simpleCard = (a: LtkAction, col: PlanColumn): HTMLElement => {
    const card = helpName("home.actions.plan.card", el("div", "app-plan-simple" + (ctx.readOnly ? " app-plan-ro" : "")));
    const late = isOverdue(a);
    card.style.borderLeftColor = late ? ctx.colors.overdue : ctx.colors.open;
    card.appendChild(completeCircle(a, ctx.colors.done, () => ctx.onChanged(a), ctx.readOnly));
    const words = el("div", "app-plan-simple-words", a.description || a.issue);
    words.title = a.description || a.issue;
    card.appendChild(words);
    card.appendChild(ctx.readOnly ? el("span") : moreButton(a));
    const meta = el("div", "app-plan-simple-meta");
    const day = today();
    if (col === "notBefore") meta.appendChild(el("span", undefined, `Back ${dayWords(plan.entries[a.id]?.notBefore ?? "", day)}`));
    if (a.due !== "") {
      const due = el("span", undefined, `Due ${a.due}`);
      if (late) due.style.color = ctx.colors.overdue;
      meta.appendChild(due);
    }
    const over = overruledDay(a, plan, day);
    if (over !== "") {
      const kept = el("span", undefined, `Not before ${dayWords(over, day)}`);
      kept.title = "Shown anyway: it is late or due today.";
      meta.appendChild(kept);
    }
    card.appendChild(meta);
    draggable(card, a);
    return card;
  };

  /** An action someone else holds: no circle, it is not the viewer's. */
  const heldCard = (a: LtkAction): HTMLElement => {
    const card = el("div", "app-plan-simple app-plan-simple-nocircle");
    card.style.borderLeftColor = isOverdue(a) ? ctx.colors.overdue : ctx.colors.open;
    const words = el("div", "app-plan-simple-words", a.description || a.issue);
    words.title = a.description || a.issue;
    const meta = el("div", "app-plan-simple-meta");
    meta.appendChild(el("span", undefined, assigneesLabel(a, "Unassigned")));
    if (a.due !== "") {
      const due = el("span", undefined, `Due ${a.due}`);
      if (isOverdue(a)) due.style.color = ctx.colors.overdue;
      meta.appendChild(due);
    }
    card.append(words, meta);
    card.addEventListener("click", () => ctx.onEdit(a));
    return card;
  };

  /** "Raised by you, held by others": closed until asked for, because
   *  its count is the read. */
  const raisedBlock = (): HTMLElement => {
    const wrap = el("div", "app-plan-cards");
    const openNow = raisedState === "open" || raisedState === "loading" || raisedState === "failed";
    const held = raised === null ? [] : heldByOthers(raised, ctx.viewerId);
    const line = helpName("home.actions.plan.held", el("button", "app-link app-plan-disc", `${openNow ? "▾" : "▸"} Raised by you, held by others${raisedState === "open" ? ` · ${held.length}` : ""}`) as HTMLButtonElement);
    line.type = "button";
    line.setAttribute("aria-expanded", String(openNow));
    line.addEventListener("click", () => {
      if (openNow) {
        raisedState = "closed";
        paint();
        return;
      }
      raisedState = "loading";
      paint();
      source.raised().then(
        (list) => {
          if (dead) return;
          raised = list;
          if (raisedState === "loading") raisedState = "open";
          paint();
        },
        () => {
          if (dead) return;
          if (raisedState === "loading") raisedState = "failed";
          paint();
        }
      );
    });
    wrap.appendChild(line);
    if (raisedState === "loading") wrap.appendChild(el("div", "app-plan-empty", "Loading…"));
    if (raisedState === "failed") wrap.appendChild(el("div", "app-plan-empty", "These could not be read. Press the line to try again."));
    if (raisedState === "open") {
      if (held.length === 0) wrap.appendChild(el("div", "app-plan-empty", "Nothing you raised is with someone else."));
      for (const a of held) wrap.appendChild(heldCard(a));
    }
    return wrap;
  };

  const bar = (): HTMLElement => {
    const row = el("div", "app-plan-bar");
    const line = reviewLine(plan, today());
    const words = el("span", "app-plan-review" + (line.due ? " app-plan-review-due" : ""), line.due && plan.reviewed !== "" ? `${line.words}. A weekly review is due` : line.due ? "A weekly review is due" : line.words);
    row.appendChild(words);
    if (!ctx.readOnly) {
      const done = helpName("home.actions.plan.reviewed", el("button", "app-btn app-plan-btn", "Reviewed") as HTMLButtonElement);
      done.type = "button";
      done.disabled = plan.reviewed === today();
      done.title = "I have been through every list";
      done.addEventListener("click", () => mutate((p) => markReviewed(p, today())));
      row.appendChild(done);
      const contexts = helpName("home.actions.plan.contexts", el("button", "app-btn app-plan-btn", "Contexts…") as HTMLButtonElement);
      contexts.type = "button";
      contexts.addEventListener("click", editContexts);
      row.appendChild(contexts);
    }
    return row;
  };

  // ---- five columns ----

  const paintColumns = (): HTMLElement => {
    const day = today();
    const cols = columnsOf(mine(), plan, day);
    const grid = el("div", "app-plan-cols");
    const late: Zone[] = [];
    for (const def of PLAN_COLUMNS) {
      const col = el("div", "app-plan-col");
      col.dataset.col = def.key;
      const head = helpPut(LIST_HELP[def.key], el("div", "app-plan-col-h"));
      head.append(el("span", undefined, def.label), el("span", "app-plan-count", String(cols[def.key].length)));
      col.appendChild(head);
      const cards = el("div", "app-plan-cards");
      const items = cols[def.key];
      if (def.key === "next") {
        for (const g of nextGroups(items, plan)) {
          // "No context" shows only when something is in it or there
          // are no contexts at all: it is then the whole of Next
          if (g.id === "" && g.actions.length === 0 && contextsOf(plan).length > 0) continue;
          const box = helpName("home.actions.plan.context", el("div", "app-plan-ctx" + (g.id === "" ? " app-plan-ctx-none" : "")));
          box.appendChild(el("div", "app-plan-ctx-h", g.name));
          for (const a of g.actions) box.appendChild(detailedCard(a, g.id !== ""));
          cards.appendChild(box);
          zones.push({
            el: box,
            slack: 3,
            holds: (a) => columnOf(a, plan, today()) === "next" && (contextOf(plan, a.id)?.id ?? "") === g.id,
            drop: (a) => mutate((p) => placeInContext(p, a.id, g.id)),
          });
        }
      } else if (items.length === 0) {
        cards.appendChild(el("div", "app-plan-empty", def.key === "inbox" ? "Nothing to place." : def.key === "notBefore" ? "Drop an action here to put it away until a day." : "Drop an action here."));
      } else {
        for (const a of items) cards.appendChild(def.wide ? detailedCard(a) : simpleCard(a, def.key));
      }
      col.appendChild(cards);
      if (def.key === "waiting") col.appendChild(raisedBlock());
      grid.appendChild(col);
      late.push({
        el: col,
        holds: (a) => columnOf(a, plan, today()) === def.key,
        ...(def.key === "notBefore" ? { why: (a: LtkAction) => (pressing(a, today()) ? STAYS : "") } : {}),
        drop: (a) => {
          if (def.key === "notBefore") askDay(head, a);
          else mutate((p) => place(p, a.id, def.key as Exclude<PlanColumn, "notBefore">));
        },
      });
    }
    zones.push(...late);
    return grid;
  };

  // ---- the page of groups ----

  const placeLabel = (a: LtkAction): string => {
    const col = columnOf(a, plan, today());
    const label = PLAN_COLUMNS.find((c) => c.key === col)?.label ?? "Inbox";
    const c = contextOf(plan, a.id);
    return `${c !== null && col === "next" ? c.name : label} ▾`;
  };

  const pageRow = (a: LtkAction): HTMLElement => {
    const row = el("div", "app-plan-row");
    row.appendChild(
      actionRow(a, {
        doneColor: ctx.colors.done,
        showIssue: true,
        showPdca: true,
        readOnly: ctx.readOnly,
        onChanged: () => ctx.onChanged(a),
        onEdit: () => ctx.onEdit(a),
      })
    );
    if (!ctx.readOnly) {
      const b = helpName("home.actions.plan.place", el("button", "app-btn app-plan-place", placeLabel(a)) as HTMLButtonElement);
      b.type = "button";
      b.title = "Move, context, not before";
      b.addEventListener("click", () => openMenu(b, menuFor(a, b), { align: "right" }));
      row.appendChild(b);
    }
    return row;
  };

  const paintPage = (): HTMLElement => {
    const day = today();
    const cols = columnsOf(mine(), plan, day);
    const page = el("div", "app-plan-page" + (narrow ? " app-plan-narrow" : ""));
    const heading = (key: PlanColumn, label: string, n: number): HTMLElement => {
      const h = helpPut(LIST_HELP[key], el("div", "app-plan-group"));
      h.append(el("span", undefined, label), el("span", "app-plan-count", String(n)));
      return h;
    };
    page.appendChild(heading("inbox", "Inbox", cols.inbox.length));
    if (cols.inbox.length === 0) page.appendChild(el("div", "app-plan-empty", "Nothing to place."));
    for (const a of cols.inbox) page.appendChild(pageRow(a));

    page.appendChild(heading("next", "Next", cols.next.length));
    if (cols.next.length === 0) page.appendChild(el("div", "app-plan-empty", "Nothing is next."));
    for (const g of nextGroups(cols.next, plan)) {
      if (g.actions.length === 0) continue;
      page.appendChild(el("div", "app-plan-sub", g.name));
      for (const a of g.actions) page.appendChild(pageRow(a));
    }

    page.appendChild(heading("waiting", "Waiting for", cols.waiting.length));
    for (const a of cols.waiting) page.appendChild(pageRow(a));
    page.appendChild(raisedBlock());

    for (const key of ["notBefore", "someday"] as const) {
      const label = key === "notBefore" ? "Not before" : "Someday / Maybe";
      const line = helpPut(LIST_HELP[key], el("button", "app-link app-plan-disc", `${opened[key] ? "▾" : "▸"} ${label} · ${cols[key].length}`) as HTMLButtonElement);
      line.type = "button";
      line.setAttribute("aria-expanded", String(opened[key]));
      line.addEventListener("click", () => {
        opened[key] = !opened[key];
        paint();
      });
      page.appendChild(line);
      if (opened[key]) for (const a of cols[key]) page.appendChild(pageRow(a));
    }
    return page;
  };

  // ---- paint ----

  function paint(): void {
    if (dead) return;
    closeMenus();
    zones = [];
    clear(root);
    if (state === "loading") {
      root.appendChild(el("div", "app-plan-empty", "Loading your plan…"));
      return;
    }
    if (state === "failed") {
      const line = el("div", "app-plan-note", "Your plan could not be read. Your actions are not affected. ");
      const again = el("button", "app-link", "Try again") as HTMLButtonElement;
      again.type = "button";
      again.addEventListener("click", load);
      line.appendChild(again);
      root.appendChild(line);
      return;
    }
    root.appendChild(bar());
    if (note !== "") {
      const n = el("div", "app-plan-note", note);
      n.setAttribute("role", "alert");
      root.appendChild(n);
    }
    root.appendChild(wide ? paintColumns() : paintPage());
  }

  // by this view's own width: the hub can share the window
  const measure = (): void => {
    const w = root.clientWidth;
    if (w === 0) return;
    const nowWide = w >= COLUMNS_MIN_WIDTH;
    const nowNarrow = w < NARROW_WIDTH;
    if (nowWide === wide && nowNarrow === narrow) return;
    wide = nowWide;
    narrow = nowNarrow;
    paint();
  };
  const ro = new ResizeObserver(measure);
  ro.observe(root);

  load();

  return {
    update: (next) => {
      ctx = next;
      measure();
      paint();
    },
    destroy: () => {
      dead = true;
      ro.disconnect();
      ghost?.remove();
      root.remove();
    },
  };
}
