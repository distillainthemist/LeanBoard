// Settings → Site cadence: each roster pattern's GRID of teams (cards
// proposal 2026-12-15, piece 1, stage 2). Areas down, the pattern's
// places across, the team in each cell — and a clear gap where a place
// of a pattern the area uses has no team. A team's roster is SET here
// and nowhere else; the Organisation editor shows it in words.
//
// The rules are shared/schema/teamRosters.ts. A module of its own,
// loaded with the tab: the Settings chunk is kept away from its ceiling.

import { el } from "../../../shared/ui/dom";
import { TeamDef } from "../../../shared/schema/teams";
import {
  AreaRef,
  areaKey,
  areasToAdd,
  clearRoster,
  followersOf,
  gapsIn,
  rosterGrid,
  setRoster,
  teamsToPlace,
  unrostered,
} from "../../../shared/schema/teamRosters";

export interface RosterGridDeps {
  patternId: string;
  places: string[];
  /** Every pattern of the site, by id — to know who has no roster. */
  patternIds: string[];
  canEdit: boolean;
  teams: () => TeamDef[];
  setTeams: (next: TeamDef[]) => void;
  /** The site's areas, in the tree's order. */
  areas: AreaRef[];
  /** Areas added to this grid in this sitting, before a team is placed. */
  shown: Set<string>;
  redraw: () => void;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The line under a pattern's fields: who follows it. "" with nobody. */
export function followersLine(teams: TeamDef[], patternId: string): string {
  const n = followersOf(teams, patternId);
  return n === 0 ? "" : `Followed by ${plural(n, "team", "teams")}. A change to the pattern, its base date or its places moves ${n === 1 ? "it" : "them all"}.`;
}

export function buildRosterGrid(d: RosterGridDeps): HTMLElement {
  const box = el("div", "app-roster");
  const rows = rosterGrid(d.patternId, d.places, d.teams(), d.areas, d.shown);
  const follow = followersLine(d.teams(), d.patternId);
  if (follow !== "") box.appendChild(el("div", "app-settings-note app-roster-follow", follow));

  if (d.places.length === 0) {
    if (d.canEdit) box.appendChild(el("div", "app-org-empty", "Name the pattern’s places to put teams on it"));
    return box;
  }

  if (rows.length > 0) {
    const strays = rows.some((r) => r.strays.length > 0);
    const table = el("table", "app-roster-grid");
    const head = el("tr");
    head.appendChild(el("th", "app-roster-area", "Area"));
    for (const p of d.places) head.appendChild(el("th", "", p));
    if (strays) head.appendChild(el("th", "", "Not a place"));
    table.appendChild(head);

    const chip = (r: AreaRef, team: string, label: string): HTMLElement => {
      const c = el("span", "app-roster-team", label);
      if (d.canEdit) {
        const x = el("button", "app-link app-roster-x", "×") as HTMLButtonElement;
        x.type = "button";
        x.title = `Take ${team} off this roster`;
        x.addEventListener("click", () => {
          d.shown.add(areaKey(r)); // the row stays while its last team is moved
          d.setTeams(clearRoster(d.teams(), r.department, r.area, team));
          d.redraw();
        });
        c.appendChild(x);
      }
      return c;
    };

    for (const r of rows) {
      const tr = el("tr");
      tr.appendChild(el("th", "app-roster-area", `${r.department} › ${r.area}`));
      const free = teamsToPlace(d.teams(), r, d.patternIds);
      for (const cell of r.cells) {
        const td = el("td", cell.teams.length === 0 ? "app-roster-gap" : "");
        for (const t of cell.teams) td.appendChild(chip(r, t, t));
        if (d.canEdit && free.length > 0) {
          const pick = el("select", "app-input app-roster-pick") as HTMLSelectElement;
          pick.title = `Put a team of ${r.area} on ${cell.place}`;
          const first = el("option", "", cell.teams.length === 0 ? "No team" : "＋") as HTMLOptionElement;
          first.value = "";
          pick.appendChild(first);
          for (const t of free) {
            const o = el("option", "", t) as HTMLOptionElement;
            o.value = t;
            pick.appendChild(o);
          }
          pick.addEventListener("change", () => {
            if (pick.value === "") return;
            d.setTeams(setRoster(d.teams(), r.department, r.area, pick.value, d.patternId, cell.place));
            d.redraw();
          });
          td.appendChild(pick);
        } else if (cell.teams.length === 0) {
          td.appendChild(el("span", "app-roster-none", "No team"));
        }
        tr.appendChild(td);
      }
      if (strays) {
        const td = el("td");
        for (const s of r.strays) td.appendChild(chip(r, s.team, `${s.team} (${s.place === "" ? "no place" : s.place})`));
        tr.appendChild(td);
      }
      table.appendChild(tr);
    }
    box.appendChild(table);
    const gaps = gapsIn(rows);
    if (gaps > 0) box.appendChild(el("div", "app-settings-note app-roster-gaps", `${plural(gaps, "place has", "places have")} no team.`));
  }

  if (d.canEdit) {
    const more = areasToAdd(rows, d.teams(), d.areas, d.patternIds);
    if (more.length > 0) {
      const add = el("select", "app-input app-roster-addarea") as HTMLSelectElement;
      const first = el("option", "", "＋ Add an area") as HTMLOptionElement;
      first.value = "";
      add.appendChild(first);
      more.forEach((a, i) => {
        const o = el("option", "", `${a.department} › ${a.area}`) as HTMLOptionElement;
        o.value = String(i);
        add.appendChild(o);
      });
      add.addEventListener("change", () => {
        if (add.value === "") return;
        d.shown.add(areaKey(more[Number(add.value)]));
        d.redraw();
      });
      box.appendChild(add);
    } else if (rows.length === 0) {
      box.appendChild(el("div", "app-org-empty", "No team is on this pattern"));
    }
  }
  return box;
}

/** The teams on no roster, by name — normal for a Monday to Friday
 *  team, so a list and not a warning. Null with none. */
export function buildNoRoster(teams: TeamDef[], patternIds: string[], areas: AreaRef[]): HTMLElement | null {
  const none = unrostered(teams, patternIds);
  if (none.length === 0) return null;
  const order = (t: TeamDef) => {
    const i = areas.findIndex((a) => a.department === t.department && a.area === t.area);
    return i === -1 ? areas.length : i;
  };
  const box = el("div", "app-roster-nolist");
  box.appendChild(el("span", "app-roster-nohead", "No roster"));
  for (const t of [...none].sort((a, b) => order(a) - order(b))) {
    box.appendChild(el("span", "app-roster-team app-roster-team-plain", `${t.area} · ${t.team}`));
  }
  return box;
}
