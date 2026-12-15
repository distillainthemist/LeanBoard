// The Messages card (cards proposal 2026-12-15, piece 4). A window onto
// ONE organisation's cascaded messages — the board's own: what it
// wrote, and what reaches it or anything beneath it. The list is LIVE
// in every meeting (walk item 8).
//
// A row is a message. The first column is the meeting's own
// organisation; then ONE COLUMN FOR EACH ORGANISATION ONE LEVEL DOWN
// that a message reaches, at every level (walk item 5). A cell counts
// the sign-offs owed in its branch; pressing it lists them. The card
// MEASURES its width: where the columns do not fit, a message is a
// block with its cells wrapped beneath — which is also the phone's
// layout. A team's own board has nothing beneath, and is a plain list.
//
// Stage B: sending and the columns. Stage C adds the sign-offs, the
// colours and overdue.

import type { CardMount } from "../cardRegistry";
import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName } from "../../../shared/schema/orgAddress";
import { cellBody, stateOf } from "./cells";
import { cellOf, columnsFor, MessageMark, owedAt, owedIn, reachOf, showsAt, signedOf, SignOff, SiteTree } from "./marks";
import { fromMark, hasStarted, isPastDue, isRunning, Message, orderMessages } from "./model";

export const MESSAGES_CHANGED = "ltk-messages-changed";
/** Narrower than this the card is always blocks, by its OWN width (the
 *  hub can split the screen). Above it the table is tried and measured. */
const FLOOR_PX = 460;

export const shortDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

interface Row {
  m: Message;
  reach: Map<string, string>;
  signed: Map<string, SignOff>;
}

export function mountMessageCard(opts: CardMount): () => void {
  const wrap = el("div", "app-pb app-msg");
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  const canEdit = !opts.readOnly && opts.designTime !== true;
  let dead = false;
  let narrow = false;
  /** The card width the table last needed; 0 = it has always fitted. */
  let tableNeeds = 0;
  let org: OrgRef | null = null;
  let tree: SiteTree = { departments: [], teams: [] };
  let rows: Row[] = [];

  const load = async () => {
    const [{ boardPlace }, { listSiteMessages }, { siteTree }, { listMarks }] = await Promise.all([import("../store/boardPlace"), import("../store/messages"), import("../store/siteTree"), import("../store/messageMarks")]);
    const place = await boardPlace(opts.boardId, opts.instanceWhen, opts.viewer.whoId);
    const here = place.org;
    const today = todayIso();
    const [list, t] = here ? await Promise.all([listSiteMessages(here.company, here.site), siteTree(here.site)]) : [[] as Message[], tree];
    const running = list.filter((m) => isRunning(m, today));
    // one read for the marks of everything still running in the site
    const marks: MessageMark[] = await listMarks(running.map((m) => m.rowId)).catch(() => []);
    if (dead) return;
    org = here;
    tree = t;
    const all = running.map((m) => ({ m, reach: reachOf(m, marks), signed: signedOf(m, marks) }));
    const shown = here ? all.filter((r) => showsAt(r.m, r.reach, here, today)) : [];
    const order = new Map(orderMessages(shown.map((r) => r.m), today).map((m, i) => [m.rowId, i]));
    rows = shown.sort((a, b) => (order.get(a.m.rowId) ?? 0) - (order.get(b.m.rowId) ?? 0));
    paint();
  };
  const reload = () => void load().catch(() => undefined);
  /** A change made from THIS card: it reads again, and so does any other
   *  Messages card on the page. */
  const me = {};
  const changed = () => {
    reload();
    window.dispatchEvent(new CustomEvent(MESSAGES_CHANGED, { detail: me }));
  };
  const onOthers = (e: Event) => {
    if ((e as CustomEvent).detail !== me) reload();
  };
  window.addEventListener(MESSAGES_CHANGED, onOthers);

  const open = (m?: Message) => {
    if (!org) return;
    const at = org;
    void import("./messageDialog").then((d) => d.openMessageDialog({ message: m, org: at, actor: opts.viewer, canEdit, onChanged: changed }));
  };
  const openBranch = (r: Row, branch: OrgRef, label: string, owed: string[]) => void import("./branchList").then((b) => b.openBranchList({ message: r.m, branch, label, owed, signed: r.signed }));

  /** A cell as a button that opens its list; nothing where nothing is owed. */
  const cellButton = (r: Row, branch: OrgRef, label: string, owed: string[]): HTMLElement => {
    const c = cellOf(owed, r.signed);
    const state = stateOf(c);
    if (state === "none") return cellBody(c, state);
    const b = el("button", "app-link app-msg-cellbtn") as HTMLButtonElement;
    b.type = "button";
    b.title = `${label}: ${c.signed} of ${c.owed.length} signed off`;
    b.appendChild(cellBody(c, state));
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      openBranch(r, branch, label, owed);
    });
    return b;
  };

  const lineOf = (r: Row, here: OrgRef, today: string): HTMLElement => {
    const line = el("span", "app-msg-linetext", r.m.line);
    const wrapEl = el("span", "app-msg-lineq");
    wrapEl.appendChild(line);
    if (!hasStarted(r.m, today)) {
      const mark = el("span", "app-pb-mark", `starts ${shortDay(r.m.starts)}`);
      mark.title = "It is on this card only until then. Nothing is owed on it yet.";
      wrapEl.appendChild(mark);
    }
    const from = fromMark(r.m, here);
    if (from !== "") wrapEl.appendChild(el("span", "app-pb-mark", from));
    return wrapEl;
  };

  const paint = () => {
    clear(wrap);
    wrap.classList.toggle("app-msg-narrow", narrow);
    if (!org) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "This card lists an organisation’s messages — it needs a board that belongs to one."));
      return;
    }
    const here = org;
    const today = todayIso();
    const started = rows.filter((r) => hasStarted(r.m, today));
    const bar = el("div", "app-pb-bar");
    const n = started.length;
    const count = el("span", "app-pb-count", `${orgName(here)} · ${n} ${n === 1 ? "message" : "messages"}`);
    const waiting = rows.length - n;
    if (waiting > 0) count.appendChild(el("span", undefined, ` · ${waiting} not started`));
    bar.appendChild(count);
    const tools = el("div", "app-pb-bartools");
    const past = el("button", "app-link", "Past messages") as HTMLButtonElement;
    past.type = "button";
    past.addEventListener("click", () => void import("./pastMessages").then((p) => p.openPastMessages({ org: here, actor: opts.viewer, canEdit, onChanged: changed })));
    tools.appendChild(past);
    if (canEdit) {
      const add = el("button", "app-btn app-btn-primary", "＋ Message") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", () => open());
      tools.appendChild(add);
    }
    bar.appendChild(tools);
    wrap.appendChild(bar);

    const scroll = el("div", "app-pb-scroll");
    wrap.appendChild(scroll);
    if (rows.length === 0) {
      scroll.appendChild(el("div", "app-cp-muted app-pb-empty", "No messages."));
      return;
    }
    const cols = columnsFor(
      here,
      tree,
      rows.map((r) => r.reach)
    );
    /** "All" earns its column once there is more than one beneath. */
    const showAll = cols.length > 1;
    const allOwed = (r: Row): string[] => owedIn(r.reach, here);

    if (narrow) {
      // a block a message: its due date and line, then its cells wrapped
      for (const r of rows) {
        const live = hasStarted(r.m, today);
        const block = el("div", "app-msg-block" + (live ? "" : " app-msg-waiting"));
        block.tabIndex = 0;
        const top = el("div", "app-msg-blocktop");
        const due = el("span", "app-msg-due", shortDay(r.m.due));
        if (live && isPastDue(r.m, today)) due.classList.add("app-pb-late");
        top.append(due, lineOf(r, here, today));
        block.appendChild(top);
        const chips = el("div", "app-msg-chips");
        const chip = (label: string, branch: OrgRef, owed: string[]) => {
          if (owed.length === 0) return;
          const c = el("span", "app-msg-chip");
          c.append(el("span", "app-msg-chipname", label), cellButton(r, branch, label, owed));
          chips.appendChild(c);
        };
        chip(orgName(here), here, owedAt(r.reach, here));
        for (const c of cols) chip(orgName(c), c, owedIn(r.reach, c));
        if (showAll) chip("All", here, allOwed(r));
        if (chips.childElementCount > 0) block.appendChild(chips);
        block.addEventListener("click", () => open(r.m));
        block.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && e.target === block) open(r.m);
        });
        scroll.appendChild(block);
      }
      return;
    }

    const table = el("table", "app-pb-table app-msg-table");
    const hr = el("tr");
    hr.append(el("th", undefined, "Due"), el("th", undefined, "Message"));
    const own = el("th", "app-msg-owncol", orgName(here));
    own.title = "This organisation’s own sign-off";
    hr.appendChild(own);
    for (const c of cols) hr.appendChild(el("th", "app-msg-col", orgName(c)));
    if (showAll) hr.appendChild(el("th", "app-msg-col", "All"));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const r of rows) {
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      const live = hasStarted(r.m, today);
      if (!live) tr.classList.add("app-msg-waiting");
      const due = el("td", "app-pb-date app-msg-due", shortDay(r.m.due));
      if (live && isPastDue(r.m, today)) due.classList.add("app-pb-late");
      const line = el("td", "app-msg-line");
      line.appendChild(lineOf(r, here, today));
      tr.append(due, line);
      const ownTd = el("td", "app-msg-owncol");
      ownTd.appendChild(cellButton(r, here, orgName(here), owedAt(r.reach, here)));
      tr.appendChild(ownTd);
      for (const c of cols) {
        const td = el("td", "app-msg-col");
        td.appendChild(cellButton(r, c, orgName(c), owedIn(r.reach, c)));
        tr.appendChild(td);
      }
      if (showAll) {
        const td = el("td", "app-msg-col");
        td.appendChild(cellButton(r, here, "All", allOwed(r)));
        tr.appendChild(td);
      }
      tr.addEventListener("click", () => open(r.m));
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.target === tr) open(r.m);
      });
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    scroll.appendChild(table);
    fit();
  };

  /** The table is kept only where its columns fit: one that needs a
   *  sideways scroll is drawn as blocks, and the width it needed is
   *  remembered so it comes back when the card is that wide again. */
  const fit = () => {
    const scroll = wrap.querySelector<HTMLElement>(".app-pb-scroll");
    if (narrow || !scroll || scroll.clientWidth === 0 || scroll.scrollWidth <= scroll.clientWidth + 1) return;
    tableNeeds = wrap.clientWidth + (scroll.scrollWidth - scroll.clientWidth);
    narrow = true;
    paint();
  };
  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const w = wrap.clientWidth;
          const next = w > 0 && w < Math.max(FLOOR_PX, tableNeeds);
          if (next === narrow) {
            if (org) fit();
            return;
          }
          narrow = next;
          if (org) paint();
        })
      : null;
  ro?.observe(wrap);

  reload();
  return () => {
    dead = true;
    ro?.disconnect();
    window.removeEventListener(MESSAGES_CHANGED, onOthers);
    opts.host.replaceChildren();
  };
}
