// An area's TEAMS in Settings → Organisation (2026-12-15,
// docs/cards-proposal-2026-12-15.md, piece 1). Under their area, always.
// Each carries its owners — a leader, and a step-up if there is one — as
// every level of the organisation carries an owner. A name that cannot
// be given is refused with the reason. The rules are
// shared/schema/teams.ts; this is the rows.
//
// A module of its own, loaded on demand by the Organisation editor: the
// Settings chunk sits at its size ceiling.

import { el } from "../../../shared/ui/dom";
import { addTeam, removeTeam, renameTeam, TeamDef, TeamOwner, teamNameProblem, teamsAfterAreaRemoved, teamsAfterAreaRename, teamsAfterDepartmentRemoved, teamsAfterDepartmentRename, teamsOf, updateTeam } from "../../../shared/schema/teams";
import { helpName } from "../help/help";
import { nameProblem } from "./orgNames";
import { promptConfirm, promptText } from "../prompts";

export interface TeamListDeps {
  department: string;
  area: string;
  canEdit: boolean;
  /** The site's teams as the editor holds them now. */
  teams: () => TeamDef[];
  /** Replace them (staged; saved with the tree). */
  setTeams: (next: TeamDef[]) => void;
  /** Mark the page changed and draw it again. */
  redraw: () => void;
  /** The editor's own owner chip and row buttons, so a team's row looks
   *  and behaves like every other level's. */
  ownerChip: (current: TeamOwner | undefined, apply: (p: TeamOwner | null) => void) => HTMLElement;
  /** The team's roster in words, "" with none. */
  rosterWords: (t: TeamDef) => string;
  /** A team was renamed: the people in it follow when the page is saved. */
  renamed: (from: string, to: string) => void;
  editBtn: (title: string, onClick: () => void) => HTMLButtonElement;
  removeBtn: (onClick: () => void) => HTMLButtonElement;
  /** Added on this page and not saved yet: it can just go. */
  isNew: (team: string) => boolean;
  /** One that is archived has this name: it is not free. */
  archivedAt: (team: string) => boolean;
  /** Why a team that exists cannot be renamed or removed, "" when it can. */
  why: string;
  /** The × on a team that exists (screens/orgPlaces.ts). */
  removePlace: (team: string) => void;
  adder: (placeholder: string, onAdd: (v: string) => void) => HTMLElement;
}

/** What the Organisation editor asks of this module: an area's team
 *  rows, and what happens to teams when the tree above them changes. */
export interface TeamsEditor {
  list: (site: string, department: string, area: string, canEdit: boolean, redraw: () => void) => HTMLElement;
  departmentRenamed: (site: string, from: string, to: string) => void;
  areaRenamed: (site: string, department: string, from: string, to: string) => void;
  /** A team is never left without an area: they go with it. */
  areaRemoved: (site: string, department: string, area: string) => void;
  departmentRemoved: (site: string, department: string) => void;
}

export function teamsEditor(o: {
  /** A team's roster in words ("4-crew rotating · A"), "" with none. */
  rosterWords: (site: string, t: TeamDef) => string;
  /** A team was renamed (staged, like the tree's renames). */
  teamRenamed: (site: string, department: string, area: string, from: string, to: string) => void;
  /** Each site's teams, as the editor holds them (changed in place). */
  teams: Record<string, TeamDef[]>;
  /** The sites with unsaved changes. */
  touched: Set<string>;
  ownerChip: (current: TeamOwner | undefined, canEdit: boolean, at: { site: string; department: string }, apply: (p: TeamOwner | null) => void) => HTMLElement;
  isNew: (site: string, department: string, area: string, team: string) => boolean;
  archivedAt: (site: string, department: string, area: string, team: string) => boolean;
  why: string;
  removePlace: (site: string, department: string, area: string, team: string) => void;
  editBtn: TeamListDeps["editBtn"];
  removeBtn: TeamListDeps["removeBtn"];
  adder: TeamListDeps["adder"];
}): TeamsEditor {
  const of = (site: string) => o.teams[site] ?? [];
  const set = (site: string, next: TeamDef[]) => {
    o.teams[site] = next;
    o.touched.add(site);
  };
  return {
    list: (site, department, area, canEdit, redraw) =>
      buildTeamList({
        department,
        area,
        canEdit,
        teams: () => of(site),
        setTeams: (next) => set(site, next),
        redraw,
        ownerChip: (current, apply) => o.ownerChip(current, canEdit, { site, department }, apply),
        rosterWords: (t) => o.rosterWords(site, t),
        renamed: (from, to) => o.teamRenamed(site, department, area, from, to),
        isNew: (team) => o.isNew(site, department, area, team),
        archivedAt: (team) => o.archivedAt(site, department, area, team),
        why: o.why,
        removePlace: (team) => o.removePlace(site, department, area, team),
        editBtn: o.editBtn,
        removeBtn: o.removeBtn,
        adder: o.adder,
      }),
    departmentRenamed: (site, from, to) => set(site, teamsAfterDepartmentRename(of(site), from, to)),
    areaRenamed: (site, department, from, to) => set(site, teamsAfterAreaRename(of(site), department, from, to)),
    areaRemoved: (site, department, area) => set(site, teamsAfterAreaRemoved(of(site), department, area)),
    departmentRemoved: (site, department) => set(site, teamsAfterDepartmentRemoved(of(site), department)),
  };
}

export function buildTeamList(d: TeamListDeps): HTMLElement {
  const box = el("div", "app-team-list");
  const refuse = (problem: string) => void promptConfirm({ title: problem, confirmLabel: "Close", hideCancel: true });
  const problemWith = (name: string, from = ""): string =>
    teamNameProblem(d.teams(), d.department, d.area, name, from) || nameProblem({ kind: "team", name, live: [], archived: d.archivedAt(name), ...(from !== "" ? { from } : {}) });
  for (const t of teamsOf(d.teams(), d.department, d.area)) {
    const row = helpName("set.org.team", el("div", "app-team-row"));
    const isNew = d.isNew(t.team);
    const held = (b: HTMLButtonElement): HTMLButtonElement => {
      if (d.why !== "" && !isNew) {
        b.disabled = true;
        b.title = d.why;
      }
      return b;
    };
    row.appendChild(el("span", "app-team-mark", "Team"));
    row.appendChild(el("span", "app-team-name", t.team));
    // its roster, in words: set in Site cadence, shown here
    const roster = d.rosterWords(t);
    if (roster !== "") {
      const r = el("span", "app-team-roster", roster);
      r.title = "Set in Site cadence";
      row.appendChild(r);
    }
    if (d.canEdit) {
      row.appendChild(
        held(d.editBtn("Rename team", () => {
          void (async () => {
            const name = ((await promptText({ title: "Rename team", initial: t.team, confirmLabel: "Rename" })) ?? "").trim();
            if (name === "" || name === t.team) return;
            const problem = problemWith(name, t.team);
            if (problem !== "") return refuse(problem);
            d.renamed(t.team, name); // everything there follows at the save
            d.setTeams(renameTeam(d.teams(), d.department, d.area, t.team, name));
            d.redraw();
          })();
        }))
      );
    }
    const setOwners = (owners: TeamOwner[]) => d.setTeams(updateTeam(d.teams(), d.department, d.area, t.team, (x) => ({ ...x, owners })));
    const sameOwner = (a: TeamOwner, b: TeamOwner) => a.whoId === b.whoId && a.who === b.who;
    // one chip an owner, then one more to add a step-up
    t.owners.forEach((o, oi) => {
      row.appendChild(
        d.ownerChip(o, (p) => {
          const next = [...t.owners];
          if (p) next[oi] = p;
          else next.splice(oi, 1);
          setOwners(next.filter((x, i) => next.findIndex((y) => sameOwner(x, y)) === i));
        })
      );
    });
    if (d.canEdit || t.owners.length === 0) {
      row.appendChild(
        d.ownerChip(undefined, (p) => {
          if (p && !t.owners.some((x) => sameOwner(x, p))) setOwners([...t.owners, p]);
        })
      );
    }
    if (d.canEdit) {
      row.appendChild(
        held(d.removeBtn(() => {
          if (!isNew) return d.removePlace(t.team);
          d.setTeams(removeTeam(d.teams(), d.department, d.area, t.team));
          d.redraw();
        }))
      );
    }
    box.appendChild(row);
  }
  if (d.canEdit) {
    const add = d.adder("Add team", (v) => {
      const problem = problemWith(v);
      if (problem !== "") return refuse(problem);
      d.setTeams(addTeam(d.teams(), d.department, d.area, v));
      d.redraw();
    });
    add.classList.add("app-team-adder");
    box.appendChild(add);
  }
  return box;
}
