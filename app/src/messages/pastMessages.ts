// An organisation's PAST messages (cards proposal 2026-12-15, piece 4,
// stage A): the ones it wrote that were ended, or have gone too old to
// brief, newest first, with a search. A row opens the message — where
// one that was ended can be brought back.

import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName } from "../../../shared/schema/orgAddress";
import { isEnded, matchesMessageSearch, Message, pastOf, Who, writtenAt } from "./model";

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

export function openPastMessages(o: PastMessagesOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-wide app-pb-dialog app-pb-past");
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", "Past messages"), el("div", "app-pb-sub", orgName(o.org)));
  const search = el("input", "app-input app-pb-search") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search message or who wrote it";
  search.setAttribute("aria-label", "Search past messages");
  head.appendChild(search);
  const body = el("div", "app-pb-pastlist");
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

  let all: Message[] = [];
  const paint = () => {
    clear(body);
    const past = pastOf(
      all.filter((m) => writtenAt(m, o.org)),
      todayIso()
    );
    const shown = past.filter((m) => matchesMessageSearch(m, search.value));
    if (past.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No message written here has ended yet."));
      return;
    }
    if (shown.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No past message matches."));
      return;
    }
    const table = el("table", "app-pb-table");
    const hr = el("tr");
    for (const h of ["Due", "Message", "Written by", "Ended"]) hr.appendChild(el("th", undefined, h));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const m of shown) {
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      const ended = isEnded(m) ? `${fullDay(localDay(m.endedAt))}${m.data.endedBy ? ` by ${m.data.endedBy.who}` : ""}` : "Not ended: too old to brief";
      tr.append(el("td", "app-pb-date", fullDay(m.due)), el("td", "app-msg-line", m.line), el("td", undefined, m.by.who || "—"), el("td", undefined, ended));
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
    const { listSiteMessages } = await import("../store/messages");
    all = await listSiteMessages(o.org.company, o.org.site).catch(() => all);
    if (scrim.isConnected) paint();
  };
  search.addEventListener("input", paint);
  void load();
  search.focus();
}
