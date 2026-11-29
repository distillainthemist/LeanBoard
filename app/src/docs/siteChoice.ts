// "Which site?" — one small question, asked wherever something is
// made for a site or for the whole company (a new field interface, a
// shared view saved or moved by a super admin).

import { el } from "../../../shared/ui/dom";

/** null = cancelled; "" = the whole company. */
export function askSite(o: { title: string; label: string; sites: string[]; mine: string; confirm: string; company?: boolean; without?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    const overlay = el("div", "app-modal-overlay app-modal-top");
    const box = el("div", "app-modal");
    box.appendChild(el("div", "app-modal-title", o.title));
    const field = el("label", "app-field");
    field.appendChild(el("span", "app-field-label", o.label));
    const sel = el("select", "app-input") as HTMLSelectElement;
    const sites = o.sites.filter((s) => s.trim() !== "" && s !== o.without);
    for (const s of sites) sel.appendChild(new Option(s, s));
    if (o.company !== false && o.without !== "") sel.appendChild(new Option("Whole company", ""));
    sel.value = sites.includes(o.mine) ? o.mine : (sel.options[0]?.value ?? "");
    field.appendChild(sel);
    box.appendChild(field);
    const footer = el("div", "app-modal-footer");
    const done = (v: string | null) => {
      overlay.remove();
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        done(null);
      }
    };
    const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
    cancel.type = "button";
    cancel.addEventListener("click", () => done(null));
    const ok = el("button", "app-btn app-btn-primary", o.confirm) as HTMLButtonElement;
    ok.type = "button";
    ok.disabled = sel.options.length === 0;
    ok.addEventListener("click", () => done(sel.value));
    footer.append(cancel, ok);
    box.appendChild(footer);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    sel.focus();
  });
}
