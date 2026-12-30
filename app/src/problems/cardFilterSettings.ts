// The Problems card's FILTERS, in the card's settings under "Card
// specific" (cards proposal 2026-12-15, piece 3, walk item 8): which of
// the organisation's problems this card shows — by category, by owner,
// only what was raised here, and, on a board several teams share, one
// team's. With none set the card shows everything. Drawn by the app into
// the slot the properties editor gives it (`setCardSpecificSlot`), over
// the studio's draft: nothing is saved until the card's setup is.
//
// There is no read-only form of this: whoever has a card's setup open may
// change its settings. (The studio's `editable()` is about a card's
// STANDARD CONTENT — false for every card that has none, this one
// included — and passing it here greyed every control: Ben, 2026-12-16.)

import { clear, el } from "../../../shared/ui/dom";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { parseImprovementSettings } from "../improvement/templateModel";
import { categoriesOf, filtersSet, ProblemCategory, ProblemFilters, problemOrg } from "./model";

import { matchesWho } from "../../../shared/schema/personMatch";
import { helpName } from "../help/help";
export interface ProblemFiltersMount {
  host: HTMLElement;
  boardId: string;
  filters: ProblemFilters;
  /** The filters changed (the same object, edited in place). */
  onChanged: () => void;
}

export function mountProblemFilters(o: ProblemFiltersMount): void {
  const f = o.filters;
  const box = el("div", "app-pb-filters");
  o.host.appendChild(box);
  box.appendChild(el("div", "app-cp-muted", "Loading…"));
  let categories: ProblemCategory[] = [];
  let people: { whoId: string; who: string }[] = [];
  let teams: string[] = [];

  const label = (text: string): HTMLElement => el("div", "app-pb-label", text);
  const tick = (text: string, on: boolean, set: (v: boolean) => void): HTMLElement => {
    const l = el("label", "app-pb-tick");
    const c = el("input") as HTMLInputElement;
    c.type = "checkbox";
    c.checked = on;
    c.addEventListener("change", () => {
      set(c.checked);
      o.onChanged();
      paint();
    });
    l.append(c, el("span", undefined, text));
    return l;
  };

  const paint = () => {
    clear(box);
    const head = el("div", "app-pb-filterhead");
    head.appendChild(el("div", "app-studio-section", "Problems shown"));
    if (filtersSet(f)) {
      const all = helpName("design.card.problems.all", el("button", "app-link", "Show everything")) as HTMLButtonElement;
      all.type = "button";
      all.addEventListener("click", () => {
        f.categories = [];
        f.owners = [];
        f.raisedHere = false;
        f.team = "";
        f.flagged = false;
        o.onChanged();
        paint();
      });
      head.appendChild(all);
    }
    box.appendChild(head);

    // categories: none ticked = every category
    box.appendChild(label("Category"));
    const cats = helpName("design.card.problems.category", el("div", "app-pb-ticks"));
    for (const c of categories) {
      cats.appendChild(
        tick(c.retired ? `${c.label} (retired)` : c.label, f.categories.includes(c.key), (on) => {
          f.categories = on ? [...f.categories, c.key] : f.categories.filter((k) => k !== c.key);
        })
      );
    }
    box.appendChild(cats);

    // owners: chips, added by the app's one type-ahead
    box.appendChild(label("Owner"));
    const owners = helpName("design.card.problems.owner", el("div", "app-pb-owners"));
    for (const id of f.owners) {
      const chip = el("span", "app-pb-chip", people.find((p) => p.whoId === id)?.who ?? "Someone");
      const x = el("button", "app-im-link-x", "\u00d7") as HTMLButtonElement;
      x.type = "button";
      x.title = "Remove";
      x.addEventListener("click", () => {
        f.owners = f.owners.filter((k) => k !== id);
        o.onChanged();
        paint();
      });
      chip.appendChild(x);
      owners.appendChild(chip);
    }
    const pick = buildTypeAhead({
      placeholder: f.owners.length === 0 ? "Everyone — type a name to narrow" : "Add another…",
      label: "Show one owner's problems",
      inputClass: "app-input",
      listOnFocus: people.length <= 50,
      noneWords: "No one matches.",
      local: (q) =>
        people
          .filter((x) => !f.owners.includes(x.whoId) && matchesWho(q, x))
          .map((x) => ({
            label: x.who,
            run: () => {
              f.owners = [...f.owners, x.whoId];
              o.onChanged();
              paint();
            },
          })),
    });
    owners.appendChild(pick.el);
    box.appendChild(owners);

    const rest = el("div", "app-pb-ticks");
    rest.appendChild(
      helpName(
        "design.card.problems.here",
        tick("Only problems raised here", f.raisedHere, (on) => {
          f.raisedHere = on;
        })
      )
    );
    rest.appendChild(
      helpName(
        "design.card.problems.flagged",
        tick("Only flagged problems", f.flagged, (on) => {
          f.flagged = on;
        })
      )
    );
    box.appendChild(rest);

    // one team's, on a board several teams share
    if (teams.length > 0 || f.team !== "") {
      box.appendChild(label("Team"));
      const sel = helpName("design.card.problems.team", el("select", "app-input")) as HTMLSelectElement;
      const names = f.team !== "" && !teams.some((t) => t.toLowerCase() === f.team.toLowerCase()) ? [...teams, f.team] : teams;
      for (const t of ["", ...names]) {
        const opt = el("option", undefined, t === "" ? "Every team" : t) as HTMLOptionElement;
        opt.value = t;
        sel.appendChild(opt);
      }
      sel.value = names.find((t) => t.toLowerCase() === f.team.toLowerCase()) ?? "";
      sel.addEventListener("change", () => {
        f.team = sel.value;
        o.onChanged();
      });
      box.appendChild(sel);
    }
  };

  void (async () => {
    const [{ getBoard }, { improvementSettingsJson, siteCompanies, allSiteTeams }, { listProblems }] = await Promise.all([import("../store/boards"), import("../store/config"), import("../store/initiatives")]);
    const [board, impRaw, companies, siteTeams, problems] = await Promise.all([
      getBoard(o.boardId).catch(() => null),
      improvementSettingsJson().catch(() => ""),
      siteCompanies().catch(() => ({}) as Record<string, string>),
      allSiteTeams().catch(() => ({}) as Awaited<ReturnType<typeof allSiteTeams>>),
      listProblems().catch(() => []),
    ]);
    categories = categoriesOf(parseImprovementSettings(impRaw).problemCategories);
    const info = board ? parseMeetingInfo(board.occurrenceSettingsRaw) : null;
    const at = info?.org;
    const site = at?.site || board?.site || "";
    const here = orgRef(companies[site] ?? "", site, at?.department ?? board?.department ?? "", at?.area ?? board?.area ?? "", at?.team ?? board?.team ?? "");
    // who may be picked: the meeting's own people, and whoever owns one
    // of the organisation's problems today
    const seen = new Map<string, string>();
    for (const p of [...(info?.owner ? [info.owner] : []), ...(info?.participants ?? [])]) if (p.whoId !== "" && !seen.has(p.whoId)) seen.set(p.whoId, p.who);
    for (const i of problems) {
      if (orgKey(problemOrg(i)) !== orgKey(here)) continue;
      for (const w of i.roles.owner ?? []) if (w.whoId !== "" && !seen.has(w.whoId)) seen.set(w.whoId, w.who);
    }
    people = [...seen].map(([whoId, who]) => ({ whoId, who })).sort((a, b) => a.who.localeCompare(b.who));
    // the teams beneath a board that is not a team's own
    teams =
      here.team !== ""
        ? []
        : (siteTeams[site] ?? [])
            .filter((t) => (here.department === "" || t.department === here.department) && (here.area === "" || t.area === here.area))
            .map((t) => t.team)
            .filter((t, n, list) => list.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === n)
            .sort((a, b) => a.localeCompare(b));
    // ALWAYS drawn, on screen or not: the properties editor keeps this
    // box off the page while another tab shows, and a load that ended
    // then left "Loading…" for good (Ben, 2026-12-16)
    paint();
  })().catch(() => {
    clear(box);
    box.appendChild(el("div", "app-cp-muted", "The filters could not load."));
  });
}
