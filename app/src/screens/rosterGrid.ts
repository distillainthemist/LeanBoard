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
import { lostWordsList } from "../../../shared/ui/lostWords";
import { helpName } from "../help/help";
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
  /** Those places' ids, in the same order (teamRosters `placeIds`). */
  placeIds: string[];
  /** Every pattern of the site, by id — to know who has no roster. */
  patternIds: string[];
  canEdit: boolean;
  teams: () => TeamDef[];
  setTeams: (next: TeamDef[]) => void;
  /** The site's areas, in the tree's order. */
  areas: AreaRef[];
  /** Areas added to this grid in this sitting, before a team is placed. */
  shown: Set<string>;
  /** The meetings that follow this pattern, by name. */
  meetings: string[];
  redraw: () => void;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** A pattern's roster in one line: who follows it, and its gaps.
 *  "" with nobody on it. */
export function rosterStatus(teams: number, gaps: number, meetings = 0): string {
  const who = [teams > 0 ? plural(teams, "team", "teams") : "", meetings > 0 ? plural(meetings, "meeting", "meetings") : ""].filter((x) => x !== "");
  if (who.length === 0) return "";
  const parts = [`${who.join(" and ")} ${teams + meetings === 1 ? "follows" : "follow"} this pattern`];
  if (gaps > 0) parts.push(plural(gaps, "place has", "places have") + " no team");
  return parts.join(" \u00b7 ");
}

/** A team on a place its pattern no longer has, in words. */
export const straySays = (area: string, s: { team: string; place: string }): string =>
  s.place === "" ? `${area} \u00b7 ${s.team} has no place on this roster.` : `${area} \u00b7 ${s.team} is on \u201C${s.place}\u201D, which is no longer a place.`;

export function buildRosterGrid(d: RosterGridDeps): HTMLElement {
  const box = el("div", "app-roster");
  const rows = rosterGrid(d.patternId, d.places, d.teams(), d.areas, d.shown);

  if (d.places.length === 0) {
    if (d.canEdit) box.appendChild(el("div", "app-org-empty", "Name the pattern\u2019s places to put teams on it"));
    return box;
  }

  // ONE bar above the grid (Ben, 2026-12-15: a note, a table, a second
  // note and a button stacked read as clunky): what follows the pattern
  // and its gaps at the left, "Add an area" at the right.
  const bar = el("div", "app-roster-bar");
  const followers = followersOf(d.teams(), d.patternId);
  const status = el("span", "app-roster-status", rosterStatus(followers, gapsIn(rows), d.meetings.length) || "No team is on this pattern");
  if (followers + d.meetings.length > 0) {
    status.title =
      "A change to the pattern, its base date or its places moves every team and meeting on it" +
      (d.meetings.length > 0 ? `\nMeetings: ${d.meetings.join(", ")}` : "");
  }
  bar.appendChild(status);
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
          })),
          { align: "right" }
        );
      });
      bar.appendChild(add);
    }
  }
  box.appendChild(bar);

  const move = (r: AreaRef, team: string, patternId: string, place: string, placeId: string) => {
    d.shown.add(areaKey(r));
    d.setTeams(setRoster(d.teams(), r.department, r.area, team, patternId, place, placeId));
    d.redraw();
  };
  if (rows.length > 0) {
    const table = el("table", "app-roster-grid");
    const head = el("tr");
    head.appendChild(el("th", "app-roster-area", "Area"));
    for (const p of d.places) head.appendChild(el("th", "", p));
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
      for (const [at, cell] of r.cells.entries()) {
        const td = el("td", cell.teams.length === 0 ? "app-roster-gap" : "");
        for (const t of cell.teams) td.appendChild(chip(r, t, t));
        // an empty place a person can fill shows the button alone, on the
        // hatch that already says "gap"; one they cannot fill says so
        const canPlace = d.canEdit && free.length > 0;
        if (cell.teams.length === 0 && !canPlace) td.appendChild(el("span", "app-roster-none", "No team"));
        if (canPlace) {
          const pick = el("button", "app-btn app-roster-pick", cell.teams.length === 0 ? "\uFF0B Team" : "\uFF0B") as HTMLButtonElement;
          pick.type = "button";
          pick.title = `Put a team of ${r.area} on ${cell.place}`;
          pick.addEventListener("click", () => {
            openMenu(
              pick,
              free.map((t) => ({
                label: t,
                run: () => {
                  d.setTeams(setRoster(d.teams(), r.department, r.area, t, d.patternId, cell.place, d.placeIds[at]));
                  d.redraw();
                },
              }))
            );
          });
          td.appendChild(pick);
        }
        tr.appendChild(td);
      }
      table.appendChild(tr);
    }
    // a pattern of many places on a narrow screen scrolls here, never the page
    const scroller = helpName("set.cadence.grid", el("div", "app-roster-scroll"));
    scroller.appendChild(table);
    box.appendChild(scroller);
    // a team whose place was taken out of the pattern, and what to do
    // about it (2026-12-29; it was a column, "Not a place", which said
    // so and offered nothing)
    const lost = lostWordsList(
      rows.flatMap((r) =>
        r.strays.map((s) => ({
          says: straySays(r.area, s),
          choices: [
            ...d.places.map((p, at) => ({ label: p, run: () => move(r, s.team, d.patternId, p, d.placeIds[at]) })),
            { label: "No roster", run: () => move(r, s.team, "", "", "") },
          ],
        }))
      ),
      d.canEdit ? openMenu : null
    );
    if (lost) box.appendChild(lost);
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
  const box = helpName("set.cadence.noroster", el("div", "app-roster-nolist"));
  box.appendChild(el("span", "app-roster-nohead", "No roster"));
  for (const t of [...none].sort((a, b) => order(a) - order(b))) {
    box.appendChild(el("span", "app-roster-team app-roster-team-plain", `${t.area} · ${t.team}`));
  }
  return box;
}

/** The rostered meetings that follow NONE of the site's patterns: each
 *  keeps the copy it was saved with, and no change in Settings reaches
 *  it. Listed so a person can open each and pick a roster. Null with
 *  none. */
export function buildOwnRosters(meetings: { name: string; pattern: string; open: () => void }[]): HTMLElement | null {
  if (meetings.length === 0) return null;
  const box = helpName("set.cadence.own", el("div", "app-roster-nolist"));
  const head = el("span", "app-roster-nohead", "On a roster of their own");
  head.title = "These meetings follow none of this site's patterns. Open one and pick a roster for it to follow.";
  box.appendChild(head);
  for (const m of meetings) {
    const b = el("button", "app-link", `${m.name} (${m.pattern})`) as HTMLButtonElement;
    b.type = "button";
    b.title = `Open ${m.name}'s settings`;
    b.addEventListener("click", m.open);
    box.appendChild(b);
  }
  return box;
}

/** The meetings whose participants were given a crew BY HAND, before a
 *  person's team decided it (stage 4b). Those crews are no longer read:
 *  listed once, with who had which, so an admin knows whom to put in a
 *  team first. A meeting leaves the list when it is next saved. Null
 *  with none. */
export function buildHandSetCrews(meetings: { name: string; people: { who: string; crew: string }[]; open: () => void }[]): HTMLElement | null {
  if (meetings.length === 0) return null;
  const box = el("div", "app-roster-handset");
  const head = el("div", "app-roster-nohead", "Crews once set by hand");
  head.title = "A person's team now decides which occurrences are theirs. These picks are no longer read: put each person in a team under Users.";
  box.appendChild(head);
  for (const m of meetings) {
    const line = el("div", "app-roster-handline");
    const b = el("button", "app-link", m.name) as HTMLButtonElement;
    b.type = "button";
    b.title = `Open ${m.name}'s settings`;
    b.addEventListener("click", m.open);
    line.append(b, el("span", "app-roster-handwho", m.people.map((p) => `${p.who} (${p.crew})`).join(", ")));
    box.appendChild(line);
  }
  return box;
}
