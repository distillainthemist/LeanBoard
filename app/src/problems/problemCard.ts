// The Problems card (cards proposal 2026-12-15, piece 3). A window onto
// ONE organisation's problems — the board's own, by default: what it
// owns, and what it raised that is now another's. The list is LIVE in
// every meeting (walk item 8).
//
// STAGE A is the plain list: number, category, issue, who, due, status,
// with "＋ Problem" and each row opening the problem's dialog. Stage B
// adds the paper board's columns, the order and backlog, the card's
// filters, past problems, the picture and the phone layout.

import type { CardMount } from "../cardRegistry";
import { clear, el } from "../../../shared/ui/dom";
import { PDCA_LABELS } from "../../../shared/schema/actions";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { OrgRef, orgName, orgRef } from "../../../shared/schema/orgAddress";
import { pdcaDisc } from "../../../shared/ui/actionUi";
import type { Initiative } from "../improvement/initiativeModel";
import { parseImprovementSettings } from "../improvement/templateModel";
import { categoriesOf, categoryLabel, isProblem, ProblemCategory, problemNo, problemOpen, problemOrg, problemsOf, ProblemView } from "./model";

export function mountProblemCard(opts: CardMount): () => void {
  const wrap = el("div", "app-pb");
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  let dead = false;
  let org: OrgRef | null = null;
  let categories: ProblemCategory[] = [];
  let views: ProblemView[] = [];

  const load = async () => {
    const [{ getBoard }, { listProblems }, { improvementSettingsJson, siteCompanies }] = await Promise.all([import("../store/boards"), import("../store/initiatives"), import("../store/config")]);
    const [board, all, impRaw, companies] = await Promise.all([getBoard(opts.boardId).catch(() => null), listProblems(), improvementSettingsJson().catch(() => ""), siteCompanies().catch(() => ({}) as Record<string, string>)]);
    if (dead) return;
    // the board's own organisation: its meeting settings say it down to
    // its team; an older board's row knows site and department only
    const at = board ? parseMeetingInfo(board.occurrenceSettingsRaw)?.org : undefined;
    const site = at?.site || board?.site || "";
    org = site === "" ? null : orgRef(companies[site] ?? "", site, at?.department ?? board?.department ?? "", at?.area ?? board?.area ?? "", at?.team ?? board?.team ?? "");
    categories = categoriesOf(parseImprovementSettings(impRaw).problemCategories);
    views = org ? problemsOf(all, org).filter((v) => problemOpen(v.i)) : [];
    paint();
  };
  const reload = () => void load().catch(() => undefined);

  const open = (i?: Initiative) => {
    if (!org) return;
    const at = org;
    void import("./problemDialog").then((m) =>
      m.openProblemDialog({ problem: i, org: at, categories, people: opts.people.map((p) => ({ whoId: p.whoId, who: p.who })), actor: opts.viewer, canEdit: !opts.readOnly && opts.designTime !== true, onChanged: reload })
    );
  };

  const paint = () => {
    clear(wrap);
    if (!org) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "This card lists an organisation’s problems — it needs a board that belongs to one."));
      return;
    }
    const bar = el("div", "app-pb-bar");
    bar.appendChild(el("span", "app-pb-count", `${orgName(org)} · ${views.length} open`));
    if (!opts.readOnly && opts.designTime !== true) {
      const add = el("button", "app-btn app-btn-primary", "＋ Problem") as HTMLButtonElement;
      add.type = "button";
      add.addEventListener("click", () => open());
      bar.appendChild(add);
    }
    wrap.appendChild(bar);
    if (views.length === 0) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "No open problems."));
      return;
    }
    const table = el("table", "app-pb-table");
    const head = el("tr");
    for (const h of ["#", "Category", "Issue", "Who", "Due", "Status"]) head.appendChild(el("th", undefined, h));
    table.appendChild(head);
    for (const v of views) {
      const i = v.i;
      const p = i.problem;
      if (!p) continue;
      const tr = el("tr", "app-pb-row");
      tr.tabIndex = 0;
      tr.appendChild(el("td", "app-pb-no", problemNo(p.no)));
      tr.appendChild(el("td", undefined, categoryLabel(categories, p.category)));
      const issue = el("td", "app-pb-issue", i.title);
      // one problem seen from two places: raised here, now another's
      if (v.why === "raised") issue.appendChild(el("span", "app-pb-mark", `with ${orgName(problemOrg(i))}`));
      if (!isProblem(i)) issue.appendChild(el("span", "app-pb-mark", "initiative"));
      tr.appendChild(issue);
      tr.appendChild(el("td", undefined, (i.roles.owner ?? [])[0]?.who ?? "—"));
      tr.appendChild(el("td", undefined, p.due !== "" ? p.due : "—"));
      const st = el("td", "app-pb-status");
      st.append(pdcaDisc(p.pdca, 14), el("span", undefined, PDCA_LABELS[p.pdca]));
      tr.appendChild(st);
      tr.addEventListener("click", () => open(i));
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") open(i);
      });
      table.appendChild(tr);
    }
    wrap.appendChild(table);
  };

  void load().catch((err) => {
    clear(wrap);
    wrap.appendChild(el("div", "app-board-note", `Problems could not load: ${err instanceof Error ? err.message : String(err)}`));
  });
  return () => {
    dead = true;
    wrap.remove();
  };
}
