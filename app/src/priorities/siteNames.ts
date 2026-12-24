// "Site names for pillars…" (issue review 2026-12-24, issue 13; Ben:
// "they don't need different pillars but just a different label for
// visualisation"). A site's own admin, or a super admin, gives each
// pillar and sub-pillar of the year in view the name the site uses for
// it. An empty box is the company's name. The pillars themselves, their
// order and their years stay the company's (Settings → Priorities).
//
// Loaded when the menu entry is pressed. Its rules are in model.ts
// (`pillarLabel`, `ownSiteName`, `siteNameChanges`); its one write is
// the store's `saveSitePillarNames`, handed in as `save`.

import { el } from "../../../shared/ui/dom";
import { modal } from "./dialogs";
import { ownSiteName, Pillar, siteNameChanges } from "./model";

export interface SiteNamesOpts {
  host: HTMLElement;
  site: string;
  year: string;
  /** The pillars in force in the year, in the matrix's order. */
  tops: Pillar[];
  /** …and their sub-pillars, the matrix's columns. */
  subs: Pillar[];
  /** Pillar id → the site's label ("" = the company's name again). */
  save: (labels: Record<string, string>) => Promise<void>;
}

export function openSiteNames(o: SiteNamesOpts): void {
  const m = modal(o.host, `Pillar names at ${o.site} · ${o.year}`, undefined, true);
  m.box.classList.add("app-sn");
  const grid = el("div", "app-sn-grid");
  grid.append(el("div", "app-sn-h", "The company's name"), el("div", "app-sn-h", `${o.site}'s name`));
  const typed: Record<string, string> = {};
  const all = [...o.tops, ...o.subs];
  const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
  cancel.type = "button";
  const save = el("button", "app-btn app-btn-primary", "Save") as HTMLButtonElement;
  save.type = "button";
  const note = el("div", "app-cp-err");
  const changes = (): Record<string, string> => siteNameChanges(all, o.site, typed);
  const sync = () => {
    save.disabled = Object.keys(changes()).length === 0;
  };
  const row = (p: Pillar, sub: boolean) => {
    const label = el("div", sub ? "app-sn-name app-sn-sub" : "app-sn-name", p.name);
    const input = el("input", "app-input") as HTMLInputElement;
    input.type = "text";
    input.maxLength = 200;
    input.value = ownSiteName(p, o.site);
    input.placeholder = p.name;
    input.setAttribute("aria-label", `${o.site}'s name for ${p.name}`);
    typed[p.id] = input.value;
    input.addEventListener("input", () => {
      typed[p.id] = input.value;
      sync();
    });
    grid.append(label, input);
  };
  for (const top of o.tops) {
    row(top, false);
    for (const sub of o.subs.filter((s) => s.parentId === top.id)) row(sub, true);
  }
  // sub-pillars whose pillar is retired or missing still head a column
  for (const sub of o.subs.filter((s) => !o.tops.some((t) => t.id === s.parentId))) row(sub, true);
  if (all.length === 0) grid.appendChild(el("div", "app-cp-muted", `No pillars are in force in ${o.year}.`));
  m.body.appendChild(grid);
  m.body.appendChild(note);
  m.footer.append(cancel, save);
  sync();
  cancel.addEventListener("click", () => m.close());
  save.addEventListener("click", () => {
    const labels = changes();
    if (Object.keys(labels).length === 0) return;
    save.disabled = true;
    cancel.disabled = true;
    note.textContent = "";
    void o.save(labels).then(
      () => m.close(),
      (e) => {
        note.textContent = `Not saved: ${e instanceof Error ? e.message : String(e)}`;
        cancel.disabled = false;
        sync();
      }
    );
  });
  setTimeout(() => grid.querySelector<HTMLInputElement>("input")?.focus(), 0);
}
