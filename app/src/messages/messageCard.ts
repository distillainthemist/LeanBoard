// The Messages card (cards proposal 2026-12-15, piece 4). A window onto
// ONE organisation's cascaded messages — the board's own. The list is
// LIVE in every meeting (walk item 8).
//
// STAGE A: the messages WRITTEN at this organisation — each with its
// due date, its line, and a mark when it has not started yet — with
// "＋ Message" and Past messages. Stage B sends a message down and adds
// a column for each organisation beneath; stage C the sign-offs.

import type { CardMount } from "../cardRegistry";
import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName } from "../../../shared/schema/orgAddress";
import { hasStarted, isPastDue, isRunning, Message, orderMessages, writtenAt } from "./model";

export const MESSAGES_CHANGED = "ltk-messages-changed";

export const shortDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export function mountMessageCard(opts: CardMount): () => void {
  const wrap = el("div", "app-pb app-msg");
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  const canEdit = !opts.readOnly && opts.designTime !== true;
  let dead = false;
  let org: OrgRef | null = null;
  /** Every message of the site, as the one read gave them. */
  let all: Message[] = [];

  const load = async () => {
    const [{ boardPlace }, { listSiteMessages }] = await Promise.all([import("../store/boardPlace"), import("../store/messages")]);
    const place = await boardPlace(opts.boardId, opts.instanceWhen, opts.viewer.whoId);
    const list = place.org ? await listSiteMessages(place.org.company, place.org.site) : [];
    if (dead) return;
    org = place.org;
    all = list;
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

  const paint = () => {
    clear(wrap);
    if (!org) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "This card lists an organisation’s messages — it needs a board that belongs to one."));
      return;
    }
    const here = org;
    const today = todayIso();
    const shown = orderMessages(
      all.filter((m) => writtenAt(m, here) && isRunning(m, today)),
      today
    );
    const started = shown.filter((m) => hasStarted(m, today));
    const bar = el("div", "app-pb-bar");
    const n = started.length;
    const count = el("span", "app-pb-count", `${orgName(here)} · ${n} ${n === 1 ? "message" : "messages"}`);
    const waiting = shown.length - n;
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
    if (shown.length === 0) {
      scroll.appendChild(el("div", "app-cp-muted app-pb-empty", "No messages."));
      return;
    }
    const table = el("table", "app-pb-table app-msg-table");
    const hr = el("tr");
    for (const h of ["Due", "Message"]) hr.appendChild(el("th", undefined, h));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const m of shown) {
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      const live = hasStarted(m, today);
      if (!live) tr.classList.add("app-msg-waiting");
      const due = el("td", "app-pb-date app-msg-due", shortDay(m.due));
      if (live && isPastDue(m, today)) due.classList.add("app-pb-late");
      const line = el("td", "app-msg-line", m.line);
      if (!live) {
        const mark = el("span", "app-pb-mark", `starts ${shortDay(m.starts)}`);
        mark.title = "It is on this card only until then. Nothing is owed on it yet.";
        line.appendChild(mark);
      }
      tr.append(due, line);
      tr.addEventListener("click", () => open(m));
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") open(m);
      });
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    scroll.appendChild(table);
  };

  reload();
  return () => {
    dead = true;
    window.removeEventListener(MESSAGES_CHANGED, onOthers);
    opts.host.replaceChildren();
  };
}
