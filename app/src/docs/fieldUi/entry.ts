// "Field interfaces…" in the Documents ⋮ menu
// (field-interface-plan-2026-11-29.md, stage 6, item 1): the person's
// own site's interfaces and the company-wide ones, in the admin's
// order. Read when the item is pressed — Documents opens no slower —
// and an interface opens in the same window (Ben).

import { clear, el } from "../../../../shared/ui/dom";
import { stepsInWords } from "./builderModel";
import { FieldInterface, fieldHash, interfacesFor } from "./model";

const low = (s: string): string => s.trim().toLowerCase();

/** The groups the list shows: the person's site first, then (a super
 *  admin only) the other sites, then the whole company. Pure. */
export function entryGroups(all: FieldInterface[], who: { role: string; site: string }): { title: string; rows: FieldInterface[] }[] {
  const shown = who.role === "superadmin" ? all : interfacesFor(all, who.site);
  const sites = [...new Set(shown.filter((d) => d.site !== "").map((d) => d.site))].sort((a, b) => (low(a) === low(who.site) ? -1 : low(b) === low(who.site) ? 1 : a.localeCompare(b)));
  return [...sites.map((s) => ({ title: s, rows: shown.filter((d) => low(d.site) === low(s)) })), { title: "Whole company", rows: shown.filter((d) => d.site === "") }].filter((g) => g.rows.length > 0);
}

export function openFieldInterfacesList(o: { who: { role: string; site: string }; list: () => Promise<FieldInterface[]>; go: (hash: string) => void }): void {
  const overlay = el("div", "app-modal-overlay app-modal-top");
  const box = el("div", "app-modal app-fb-entrybox");
  box.appendChild(el("div", "app-modal-title", "Field interfaces"));
  const body = el("div", "app-fb-entrylist");
  body.appendChild(el("div", "app-settings-note", "Finding the interfaces…"));
  const footer = el("div", "app-modal-footer");
  const done = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      done();
    }
  };
  const close = el("button", "app-link", "Close") as HTMLButtonElement;
  close.type = "button";
  close.addEventListener("click", done);
  footer.appendChild(close);
  if (o.who.role === "superadmin" || o.who.role === "siteadmin") {
    const manage = el("button", "app-btn", "Manage in Settings") as HTMLButtonElement;
    manage.type = "button";
    manage.addEventListener("click", () => {
      done();
      o.go("#/settings/docinterfaces");
    });
    footer.appendChild(manage);
  }
  box.append(body, footer);
  overlay.appendChild(box);
  // a list to pick from, not a form: a click outside it closes it
  overlay.addEventListener("pointerdown", (e) => {
    if (e.target === overlay) done();
  });
  document.body.appendChild(overlay);
  document.addEventListener("keydown", onKey, true);

  void o.list().then(
    (all) => {
      clear(body);
      const groups = entryGroups(all, o.who);
      if (groups.length === 0) {
        body.appendChild(el("div", "app-settings-note", o.who.site.trim() !== "" ? `No field interfaces for ${o.who.site.trim()} yet.` : "No field interfaces yet."));
        return;
      }
      for (const g of groups) {
        if (groups.length > 1 || g.title === "Whole company") body.appendChild(el("div", "app-section", g.title));
        for (const d of g.rows) {
          const b = el("button", "app-fb-entry") as HTMLButtonElement;
          b.type = "button";
          b.append(el("span", "app-fb-rowname", d.name), el("span", "app-fb-rowsub", stepsInWords(d)));
          b.addEventListener("click", () => {
            done();
            o.go(fieldHash(d.id));
          });
          body.appendChild(b);
        }
      }
      body.querySelector<HTMLButtonElement>("button")?.focus();
    },
    (e) => {
      clear(body);
      body.appendChild(el("div", "app-fb-warn", `The interfaces could not be read: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`));
    }
  );
}
