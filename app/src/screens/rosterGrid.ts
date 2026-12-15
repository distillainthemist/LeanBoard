// Settings → Site cadence: each roster pattern's GRID of teams (cards
// proposal 2026-12-15, piece 1, stage 2). Areas down, the pattern's
// places across, the team in each cell — and a clear gap where a place
// of a pattern the area uses has no team. A team's roster is SET here
// and nowhere else; the Organisation editor shows it in words.
//
// The rules are shared/schema/teamRosters.ts. A module of its own,
// loaded with the tab: the Settings chunk is kept away from its ceiling.
//
// Every pick here is a BUTTON opening the app's one menu (`openMenu`),
// never a native select used as an action: Ben found the first build's
// "Add an area" select dropping its choice (2026-12-15), and a select
// that resets itself after acting reads as a fault even when it works.

import { el } from "../../../shared/ui/dom";
import { openMenu } from "../menu";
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
        if (cell.teams.length === 0) td.appendChild(el("span", "app-roster-none", "No team"));
        if (d.canEdit && free.length > 0) {
          const pick = el("button", "app-btn app-roster-pick", "\uFF0B Team") as HTMLButtonElement;
          pick.type = "button";
          pick.title = `Put a team of ${r.area} on ${cell.place}`;
          pick.addEventListener("click", () => {
            openMenu(
              pick,
              free.map((t) => ({
                label: t,
                run: () => {
                  d.setTeams(setRoster(d.teams(), r.department, r.area, t, d.patternId, cell.place));
                  d.redraw();
                },
              }))
            );
          });
          td.appendChild(pick);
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
      const add = el("button", "app-btn app-roster-addarea", "\uFF0B Add an area") as HTMLButtonElement;
      add.type = "button";
      add.title = "Start an area on this pattern: it becomes a row, and its teams are put on the places";
      add.addEventListener("click", () => {
        openMenu(
          add,
          more.map((a) => ({
            label: `${a.department} \u203a ${a.area}`,
            run: () => {
              d.shown.add(areaKey(a));
              d.redraw();
            },
          }))
        );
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
