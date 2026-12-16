// An organisation's PAST messages (cards proposal 2026-12-15, piece 4):
// what has LEFT its card — ended by hand, gone too old to brief, or
// past its due date with everything this card showed signed off —
// newest first, with a search and what was signed. Both what it wrote
// and what was sent to it from above (the last year of those). A row
// opens the message — where one that was ended can be brought back.

import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName } from "../../../shared/schema/orgAddress";
import { addDaysIso } from "../improvement/ganttWindow";
import { allSignedAt, concernsAt, MessageMark, owedIn, reachOf, signedOf } from "./marks";
import { isEnded, isPastDue, isRunning, isStale, matchesMessageSearch, Message, PAST_REACH_DAYS, Who, writtenAt } from "./model";

export interface PastMessagesOpts {
  org: OrgRef;
  actor: Who;
  canEdit: boolean;
  /** Something was changed (a message brought back): the card reads again. */
  onChanged: () => void;
}

/** "16 Dec 2026": past messages span years. */
const fullDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "—";
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
const localDay = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

interface Past {
  m: Message;
  signed: number;
  owed: number;
  outcome: string;
}

export function openPastMessages(o: PastMessagesOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-wide app-modal-pinned app-pb-dialog app-pb-past");
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", "Past messages"), el("div", "app-pb-sub", orgName(o.org)));
  const search = el("input", "app-input app-pb-search") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search message or who wrote it";
  search.setAttribute("aria-label", "Search past messages");
  head.appendChild(search);
  const body = el("div", "app-cp-modal-body app-pb-pastlist");
  body.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  const foot = el("div", "app-modal-footer");
  const done = el("button", "app-btn", "Close") as HTMLButtonElement;
  done.type = "button";
  done.addEventListener("click", close);
  foot.appendChild(done);
  dlg.append(head, body, foot);
  scrim.appendChild(dlg);
  document.body.appendChild(scrim);
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && search.value === "") close();
  });

  let past: Past[] = [];
  const paint = () => {
    clear(body);
    const shown = past.filter((p) => matchesMessageSearch(p.m, search.value));
    if (past.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No message has left this card yet."));
      return;
    }
    if (shown.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No past message matches."));
      return;
    }
    const table = el("table", "app-pb-table");
    const hr = el("tr");
    for (const h of ["Due", "Message", "Written by", "Signed off", "How it ended"]) hr.appendChild(el("th", undefined, h));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const p of shown) {
      const m = p.m;
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      const line = el("td", "app-msg-line", m.line);
      if (!writtenAt(m, o.org)) line.appendChild(el("span", "app-pb-mark", `from ${orgName(m.org)}`));
      tr.append(el("td", "app-pb-date", fullDay(m.due)), line, el("td", undefined, m.by.who || "—"), el("td", undefined, `${p.signed} of ${p.owed}`), el("td", undefined, p.outcome));
      const openIt = () =>
        void import("./messageDialog").then((d) =>
          d.openMessageDialog({
            message: m,
            org: o.org,
            actor: o.actor,
            canEdit: o.canEdit,
            onChanged: () => {
              o.onChanged();
              void load();
            },
          })
        );
      tr.addEventListener("click", openIt);
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") openIt();
      });
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    body.appendChild(table);
    body.appendChild(el("div", "app-pb-pastcount", shown.length === past.length ? `${past.length} past` : `${shown.length} of ${past.length} past`));
  };
  const load = async () => {
    const [{ listSiteMessages }, { listMarks }] = await Promise.all([import("../store/messages"), import("../store/messageMarks")]);
    const today = todayIso();
    const all = await listSiteMessages(o.org.company, o.org.site).catch(() => [] as Message[]);
    // what this organisation wrote, for ever; what was sent from above,
    // for the last year of due dates — a read of marks has a size
    const since = addDaysIso(today, -PAST_REACH_DAYS);
    const candidates = all.filter((m) => writtenAt(m, o.org) || m.due >= since);
    const marks: MessageMark[] = await listMarks(candidates.map((m) => m.rowId)).catch(() => []);
    const out: Past[] = [];
    for (const m of candidates) {
      const reach = reachOf(m, marks);
      if (!concernsAt(m, reach, o.org)) continue;
      const signed = signedOf(m, marks);
      const owed = owedIn(reach, o.org);
      const allDone = allSignedAt(reach, signed, o.org);
      // it has left the card: not running, or past due with all signed
      if (isRunning(m, today) && !(isPastDue(m, today) && allDone)) continue;
      const outcome = isEnded(m) ? `Ended ${fullDay(localDay(m.endedAt))}${m.data.endedBy ? ` by ${m.data.endedBy.who}` : ""}` : allDone ? "All signed off" : isStale(m, today) ? "Not ended: too old to brief" : "";
      out.push({ m, signed: owed.filter((k) => signed.has(k)).length, owed: owed.length, outcome });
    }
    past = out.sort((a, b) => (a.m.due < b.m.due ? 1 : a.m.due > b.m.due ? -1 : 0));
    if (scrim.isConnected) paint();
  };
  search.addEventListener("input", paint);
  void load();
  search.focus();
}
