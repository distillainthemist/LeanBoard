// The picklist options editor: an option, what it counts as, and whether
// it ends the metric. ONE editor for the metric form and the value
// driver's settings (report 5, 2026-12-08 — the metric form held a hand
// copy until then, and the two had drifted). The rules are in
// optionsModel.ts.

import { el, clear } from "../../../shared/ui/dom";
import { draggableRow } from "../../../shared/ui/dragList";
import { EditOption, labelCap, MEANINGS, OptionMeaning } from "./optionsModel";

/** Renders into `host`; mutates `options` in place. `focusUnset` puts
 *  the cursor on the first option that counts as nothing yet. */
/** Each editor on the page is its own drag group: an option is never
 *  dropped into another metric's list. */
let editors = 0;

export function renderOptionsEditor(host: HTMLElement, options: EditOption[]): { refresh: () => void; focusUnset: () => void } {
  // a label saved longer than the limit keeps its length, row by row
  const caps = new Map<EditOption, number>();
  const capOf = (op: EditOption): number => {
    let c = caps.get(op);
    if (c === undefined) {
      c = labelCap(op.label);
      caps.set(op, c);
    }
    return c;
  };
  const group = `im-opt-${++editors}`;
  const paint = () => {
    clear(host);
    if (options.length > 0) {
      const head = el("div", "app-im-optrow app-im-opthead");
      head.append(el("span"), el("span", undefined, "Option"), el("span", undefined, "Counts as"), el("span", "app-im-optends", "Ends the metric"), el("span"));
      host.appendChild(head);
    }
    options.forEach((op, k) => {
      const row = el("div", "app-im-optrow");
      const cap = capOf(op);
      const cell = el("span", "app-im-optlabel");
      const lbl = el("input", "app-input") as HTMLInputElement;
      lbl.value = op.label;
      lbl.placeholder = "Option";
      lbl.maxLength = cap;
      lbl.setAttribute("aria-label", "Option");
      const count = el("span", "app-im-optcount", `${op.label.length}/${cap}`);
      lbl.addEventListener("input", () => {
        op.label = lbl.value;
        count.textContent = `${lbl.value.length}/${cap}`;
      });
      cell.append(lbl, count);
      const st = el("select", "app-input app-im-optstate") as HTMLSelectElement;
      st.setAttribute("aria-label", "Counts as");
      const mark = () => st.classList.toggle("app-im-opt-unset", op.state === "");
      if (op.state === "") {
        const none = el("option", "", "Choose") as HTMLOptionElement;
        none.value = "";
        none.selected = true;
        st.appendChild(none);
      }
      for (const [v, l] of MEANINGS) {
        const o2 = el("option", "", l) as HTMLOptionElement;
        o2.value = v;
        if (v === op.state) o2.selected = true;
        st.appendChild(o2);
      }
      mark();
      st.addEventListener("change", () => {
        op.state = st.value as OptionMeaning | "";
        // once it counts as something, "Choose" is no longer on offer
        if (op.state !== "") st.querySelector('option[value=""]')?.remove();
        mark();
      });
      const endsCell = el("span", "app-im-optends");
      const ends = el("input") as HTMLInputElement;
      ends.type = "checkbox";
      ends.checked = op.ends === true;
      ends.setAttribute("aria-label", "Ends the metric");
      ends.addEventListener("change", () => {
        if (ends.checked) op.ends = true;
        else delete op.ends;
      });
      endsCell.appendChild(ends);
      const x = el("button", "app-im-link-x", "×") as HTMLButtonElement;
      x.type = "button";
      x.setAttribute("aria-label", "Remove option");
      x.addEventListener("click", () => {
        options.splice(k, 1);
        paint();
      });
      // the order is the grid's drop-down and the chart's bands (issue
      // review 2026-12-22, issue 7): moved by the app's one grip. A
      // reading is stored by its option's NAME, so a move changes none
      const grip = el("span", "app-drag-handle app-im-optgrip", "⠿");
      grip.title = "Drag to reorder the options";
      draggableRow(row, grip, group, k, options, paint);
      row.append(grip, cell, st, endsCell, x);
      host.appendChild(row);
    });
    const add = el("button", "app-link", "＋ Option") as HTMLButtonElement;
    add.type = "button";
    add.addEventListener("click", () => {
      // a new option counts as nothing until someone says what
      options.push({ label: "", state: "" });
      paint();
      const rows = host.querySelectorAll<HTMLInputElement>(".app-im-optrow:not(.app-im-opthead) .app-im-optlabel input");
      rows[rows.length - 1]?.focus();
    });
    host.appendChild(add);
  };
  paint();
  return {
    refresh: paint,
    focusUnset: () => (host.querySelector(".app-im-opt-unset") as HTMLSelectElement | null)?.focus(),
  };
}
