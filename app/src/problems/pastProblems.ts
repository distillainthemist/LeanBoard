// An organisation's PAST problems (cards proposal 2026-12-15, piece 3,
// stage B): the closed ones, newest first, with a search. A row opens
// the problem — where setting another state reopens it.

import { clear, el } from "../../../shared/ui/dom";
import { OrgRef, orgName } from "../../../shared/schema/orgAddress";
import type { Initiative } from "../improvement/initiativeModel";
import { categoryLabel, isProblem, matchesSearch, pastProblems, ProblemCategory, problemNo } from "./model";
import { openInitiativeBoard } from "./openBoard";

export interface PastProblemsOpts {
  org: OrgRef;
  categories: ProblemCategory[];
  people: { whoId: string; who: string }[];
  actor: { whoId: string; who: string };
  canEdit: boolean;
  /** Something was changed (a problem reopened): the card reads again. */
  onChanged: () => void;
  /** Where an action raised under one of these lives (the card's key). */
  actionHome?: string;
  /** The categories the card shows (its filter); empty = every one. */
  onlyCategories?: string[];
}

/** "16 Dec 2026": past problems span years. */
const fullDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "\u2014";
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const issueCell = (i: Initiative): HTMLElement => {
  const td = el("td", "app-pb-issue", i.title);
  if (!isProblem(i)) td.appendChild(el("span", "app-pb-mark", "initiative"));
  return td;
};

export function openPastProblems(o: PastProblemsOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-wide app-modal-pinned app-pb-dialog app-pb-past");
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", "Past problems"), el("div", "app-pb-sub", orgName(o.org)));
  const search = el("input", "app-input app-pb-search") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Search number, issue, category or owner";
  search.setAttribute("aria-label", "Search past problems");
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

  let all: Initiative[] = [];
  const paint = () => {
    clear(body);
    const past = pastProblems(all, o.org);
    const shown = past.filter((v) => matchesSearch(v.i, o.categories, search.value));
    if (past.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No problem has been closed here yet."));
      return;
    }
    if (shown.length === 0) {
      body.appendChild(el("div", "app-cp-muted app-pb-empty", "No past problem matches."));
      return;
    }
    const table = el("table", "app-pb-table");
    const hr = el("tr");
    for (const h of ["#", "Closed", "Category", "Issue", "Who"]) hr.appendChild(el("th", undefined, h));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const v of shown) {
      const p = v.i.problem;
      if (!p) continue;
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      tr.append(el("td", "app-pb-no", problemNo(p.no)), el("td", "app-pb-date", fullDay(p.closedOn)), el("td", undefined, categoryLabel(o.categories, p.category)), issueCell(v.i), el("td", undefined, (v.i.roles.owner ?? [])[0]?.who ?? "—"));
      // an initiative now: its row opens the BOARD, as it does on the
      // card — the closed initiative's, where its whole story is
      const board = !isProblem(v.i) ? v.i.boardId : "";
      const openIt = () => {
        if (board !== "") {
          close();
          return openInitiativeBoard(board);
        }
        void import("./problemDialog").then((m) =>
          m.openProblemDialog({
            problem: v.i,
            org: o.org,
            categories: o.categories,
            people: o.people,
            actor: o.actor,
            canEdit: o.canEdit,
            actionHome: o.actionHome,
            onlyCategories: o.onlyCategories,
            onChanged: () => {
              o.onChanged();
              void load();
            },
          })
        );
      };
      tr.addEventListener("click", openIt);
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") openIt();
      });
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    body.appendChild(table);
    body.appendChild(el("div", "app-pb-pastcount", shown.length === past.length ? `${past.length} closed` : `${shown.length} of ${past.length} closed`));
  };
  const load = async () => {
    const { listProblems } = await import("../store/initiatives");
    all = await listProblems().catch(() => all);
    if (scrim.isConnected) paint();
  };
  search.addEventListener("input", paint);
  void load();
  search.focus();
}
