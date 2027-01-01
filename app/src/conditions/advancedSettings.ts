// The Advanced winning conditions card's settings builder
// (docs/advanced-conditions-plan-2026-12-21.md, D1), drawn by the app in
// the card studio's "Card specific" slot over the studio's draft: nothing
// is saved until the card's setup is.
//
//  1. the places — departments or areas — ticked in the site's own tree
//     (the tick tree), each a heading on the card, dragged into order;
//  2. under each, the rows Organisation offers there — every roster its
//     teams follow, every team with no roster — and rows made by hand;
//  3. the conditions and the capture fields, each either one list for
//     every row or a list of each row's own.
//
// Every rule is pure and lives with the control
// (`controls/AdvancedConditions/build.ts`, `rosters.ts`, `types.ts`);
// this file draws, and reads the site's tree, teams and patterns.
//
// There is no read-only form of this: whoever has a card's setup open
// may change its settings.

import { clear, el } from "../../../shared/ui/dom";
import { draggableRow } from "../../../shared/ui/dragList";
import { areaKey } from "../../../shared/schema/teamRosters";
import { addHandGroup, addHandRow, groupsFromTicks, hasChoice, inOrganisation, isHandGroup, patchGroup, patchRow, PlaceRef, removeGroup, removeRow, rowStillOffered, setChoice, siteDiffers, takeSite } from "../../../controls/AdvancedConditions/build";
import { RowChoice, rowChoices, SitePatternLike, SiteTeamLike } from "../../../controls/AdvancedConditions/rosters";
import {
  ADV_FIELD_TYPES,
  ADV_TYPE_LABEL,
  AdvCondition,
  AdvConfig,
  AdvField,
  AdvFieldType,
  AdvGroup,
  AdvRow,
  conditionsToSpecific,
  conditionsToStandard,
  fieldsToSpecific,
  fieldsToStandard,
  groupTitle,
  Interval,
  intervalOf,
  limitsProblem,
  MAX_CONDITIONS,
  MAX_FIELDS,
  MAX_LINES,
  MAX_ROWS,
  mintId,
  needsDays,
  newCondition,
  rowTitle,
  UNIT_MAX,
} from "../../../controls/AdvancedConditions/types";
import { openMenu } from "../menu";
import { helpName } from "../help/help";
import { helpId, helpPut } from "../../../shared/ui/helpName";

export interface AdvSettingsMount {
  host: HTMLElement;
  boardId: string;
  /** The settings as the draft holds them. */
  config: AdvConfig;
  /** The settings changed: the next ones, whole. */
  onChanged: (next: AdvConfig) => void;
}

interface Tree {
  site: string;
  departments: { department: string; areas: string[] }[];
  patterns: SitePatternLike[];
  teams: SiteTeamLike[];
}

export function mountAdvancedSettings(o: AdvSettingsMount): void {
  let cfg = o.config;
  let tree: Tree | null = null;
  /** The site of the board the card is on ("" until read, or none). */
  let boardSite = "";
  const box = el("div", "app-ac-set");
  o.host.appendChild(box);

  /** Keep the next settings; draw again unless only words were typed. */
  const commit = (next: AdvConfig, repaint = true): void => {
    cfg = next.site === "" && tree && tree.site !== "" ? { ...next, site: tree.site } : next;
    o.onChanged(cfg);
    if (repaint) paint();
  };
  const choicesFor = (g: AdvGroup): RowChoice[] => (tree && !isHandGroup(g) ? rowChoices(g, tree.patterns, tree.teams) : []);
  const patternName = (row: AdvRow): string => tree?.patterns.find((p) => p.id === row.pattern)?.name ?? "";

  const button = (cls: string, text: string, onClick: (b: HTMLButtonElement) => void, title = ""): HTMLButtonElement => {
    const b = el("button", cls, text) as HTMLButtonElement;
    b.type = "button";
    if (title !== "") {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
    b.addEventListener("click", () => onClick(b));
    return b;
  };
  const input = (value: string, placeholder: string, label: string, onInput: (v: string) => void, max = 80): HTMLInputElement => {
    const i = el("input", "app-input app-ac-in") as HTMLInputElement;
    i.type = "text";
    i.value = value;
    i.placeholder = placeholder;
    i.maxLength = max;
    i.setAttribute("aria-label", label);
    i.addEventListener("input", () => onInput(i.value));
    return i;
  };

  // ---- a list that is edited in place: conditions, fields ----
  const listEditor = <T extends { id: string }>(opt: {
    group: string;
    get: () => T[];
    set: (next: T[], repaint: boolean) => void;
    draw: (item: T, patch: (p: Partial<T>, repaint?: boolean) => void) => HTMLElement;
    add: string;
    make: (taken: Set<string>) => T;
    max: number;
  }): HTMLElement => {
    const wrap = el("div", "app-ac-list");
    const items = opt.get();
    const order = items.slice();
    items.forEach((item, index) => {
      const row = el("div", "app-ac-item");
      const handle = el("span", "app-drag-handle", "⠿");
      handle.title = "Drag to reorder";
      const patch = (p: Partial<T>, repaint = false) =>
        opt.set(
          opt.get().map((x) => (x.id === item.id ? { ...x, ...p } : x)),
          repaint
        );
      const x = button("app-link app-ac-x", "×", () => opt.set(opt.get().filter((y) => y.id !== item.id), true), "Remove");
      row.append(handle, opt.draw(item, patch), x);
      draggableRow(row, handle, opt.group, index, order, () => opt.set(order.slice(), true));
      wrap.appendChild(row);
    });
    if (items.length < opt.max) {
      wrap.appendChild(
        button("app-link app-ac-add", opt.add, () => {
          const taken = new Set(opt.get().map((x) => x.id));
          opt.set([...opt.get(), opt.make(taken)], true);
          // the new line is ready to be named
          requestAnimationFrame(() => wrap.querySelector<HTMLInputElement>(".app-ac-item:last-of-type input")?.focus());
        })
      );
    }
    return wrap;
  };

  const conditionList = (group: string, get: () => AdvCondition[], set: (next: AdvCondition[], repaint: boolean) => void): HTMLElement =>
    listEditor<AdvCondition>({
      group,
      get,
      set,
      add: "＋ Condition",
      max: MAX_CONDITIONS,
      make: (taken) => newCondition(mintId(taken)),
      draw: (c, patch) => {
        const line = el("div", "app-ac-cols");
        line.append(
          input(c.name, "Condition", "Condition", (v) => patch({ name: v })),
          input(c.prompt, "Description", "Description", (v) => patch({ prompt: v }), 200)
        );
        const kind = helpName("design.card.adv.kind", el("select", "app-input app-ac-in app-ac-kind")) as HTMLSelectElement;
        kind.setAttribute("aria-label", "Mark or number");
        for (const [value, label] of [
          ["mark", "Mark"],
          ["number", "Number"],
        ] as const) {
          const op = el("option", undefined, label) as HTMLOptionElement;
          op.value = value;
          op.selected = c.kind === value;
          kind.appendChild(op);
        }
        // a number's own settings appear with it
        kind.addEventListener("change", () => patch({ kind: kind.value === "number" ? "number" : "mark" }, true));
        line.appendChild(kind);
        if (c.kind !== "number") return line;
        const body = el("div", "app-ac-fieldedit");
        const judged = helpName("design.card.adv.target", el("div", "app-ac-cols app-ac-judged"));
        const wrong = el("div", "app-ac-gone");
        const now: Pick<AdvCondition, "target" | "low" | "high"> = { target: c.target, low: c.low, high: c.high };
        const say = () => {
          wrong.textContent = limitsProblem(now);
          wrong.style.display = wrong.textContent === "" ? "none" : "";
        };
        const figure = (key: "target" | "low" | "high", label: string): HTMLElement => {
          const i = el("input", "app-input app-ac-in") as HTMLInputElement;
          i.type = "number";
          i.step = "any";
          i.value = c[key] === null ? "" : String(c[key]);
          i.setAttribute("aria-label", label);
          i.addEventListener("input", () => {
            if (i.validity.badInput) return; // "-" on the way to "-5"
            now[key] = i.value.trim() === "" ? null : Number(i.value);
            patch({ [key]: now[key] });
            say();
          });
          const l = el("label", "app-ac-figurebox");
          l.append(el("span", undefined, label), i);
          return l;
        };
        const unit = el("label", "app-ac-figurebox");
        unit.append(
          el("span", undefined, "Unit"),
          input(c.unit, "%", "Unit", (v) => patch({ unit: v }), UNIT_MAX)
        );
        judged.append(unit, figure("target", "Target"), figure("low", "Lower limit"), figure("high", "Upper limit"));
        say();
        body.append(line, judged, wrong);
        return body;
      },
    });

  const fieldList = (group: string, get: () => AdvField[], set: (next: AdvField[], repaint: boolean) => void): HTMLElement =>
    listEditor<AdvField>({
      group,
      get,
      set,
      add: "＋ Field",
      max: MAX_FIELDS,
      make: (taken) => ({ id: mintId(taken), type: "text", label: "", hint: "", options: [], lines: 3, carry: false }),
      draw: (f, patch) => {
        const body = el("div", "app-ac-fieldedit");
        const top = el("div", "app-ac-cols");
        const type = helpName("design.card.adv.type", el("select", "app-input app-ac-in")) as HTMLSelectElement;
        type.setAttribute("aria-label", "Type");
        for (const t of ADV_FIELD_TYPES) {
          const op = el("option", undefined, ADV_TYPE_LABEL[t]) as HTMLOptionElement;
          op.value = t;
          op.selected = t === f.type;
          type.appendChild(op);
        }
        // a type's own settings appear with it
        type.addEventListener("change", () => patch({ type: type.value as AdvFieldType }, true));
        top.append(
          input(f.label, "Field", "Field", (v) => patch({ label: v })),
          type
        );
        const more = el("div", "app-ac-more");
        const carry = helpName("design.card.adv.carry", el("label", "app-pb-tick"));
        const tick = el("input") as HTMLInputElement;
        tick.type = "checkbox";
        tick.checked = f.carry;
        tick.addEventListener("change", () => patch({ carry: tick.checked }));
        carry.append(tick, el("span", undefined, "Carried until changed"));
        carry.title = "Unticked, the field is blank at each new day or shift";
        more.appendChild(carry);
        if (f.type === "lines") {
          const n = el("input", "app-input app-ac-in app-ac-num") as HTMLInputElement;
          n.type = "number";
          n.min = "1";
          n.max = String(MAX_LINES);
          n.value = String(f.lines);
          n.setAttribute("aria-label", "Lines");
          n.addEventListener("input", () => {
            const v = Math.round(Number(n.value));
            if (v >= 1 && v <= MAX_LINES) patch({ lines: v });
          });
          const l = el("label", "app-ac-inline");
          l.append(n, el("span", undefined, "lines"));
          more.appendChild(l);
        }
        body.append(top, more);
        if (f.type === "choice" || f.type === "multichoice") {
          body.appendChild(
            input(
              f.options.map((op) => op.label).join(", "),
              "Options, separated by commas",
              "Options",
              (v) =>
                patch({
                  options: v
                    .split(",")
                    .map((s) => s.trim())
                    .filter((s) => s !== "")
                    .map((s) => ({ value: s, label: s, icon: "", when: "" })),
                }),
              400
            )
          );
        }
        return body;
      },
    });

  /** "The same for every row" or "Specific to each row". */
  const modeSwitch = (callout: string, name: string, specific: boolean, set: (specific: boolean) => void): HTMLElement => {
    const line = helpPut(callout, el("div", "app-pb-ticks app-ac-mode"));
    const one = (label: string, on: boolean, value: boolean) => {
      const l = el("label", "app-pb-tick");
      const r = el("input") as HTMLInputElement;
      r.type = "radio";
      r.name = `app-ac-${name}-${o.boardId}`;
      r.checked = on;
      r.addEventListener("change", () => {
        if (r.checked) set(value);
      });
      l.append(r, el("span", undefined, label));
      line.appendChild(l);
    };
    one("The same for every row", !specific, false);
    one("Specific to each row", specific, true);
    return line;
  };

  /** A row's own list, under its place's and its own name. */
  const perRow = (draw: (g: AdvGroup, row: AdvRow) => HTMLElement): HTMLElement => {
    const wrap = el("div", "app-ac-perrow");
    for (const g of cfg.groups) {
      for (const row of g.rows) {
        const name = rowTitle(row, patternName(row));
        wrap.appendChild(el("div", "app-ac-rowlabel", name !== "" ? `${groupTitle(g)} · ${name}` : groupTitle(g)));
        wrap.appendChild(draw(g, row));
      }
    }
    if (cfg.groups.length === 0) wrap.appendChild(el("div", "app-cp-muted", "Choose areas first."));
    return wrap;
  };

  // ---- the places and their rows ----
  const groupCard = (g: AdvGroup, index: number, order: AdvGroup[]): HTMLElement => {
    const card = helpName("design.card.adv.area", el("div", "app-ac-group"));
    const head = el("div", "app-ac-grouphead");
    const handle = el("span", "app-drag-handle", "⠿");
    handle.title = "Drag to reorder";
    const own = isHandGroup(g) ? "" : g.area !== "" ? g.area : g.department;
    head.append(
      handle,
      input(g.name, own !== "" ? own : "Heading", "Heading on the card", (v) => commit(patchGroup(cfg, g.id, { name: v.trim() }), false)),
      button("app-link app-ac-x", "×", () => commit(removeGroup(cfg, g.id)), "Remove from the card")
    );
    card.appendChild(head);
    draggableRow(card, handle, "app-ac-groups", index, order, () => commit({ ...cfg, groups: order.slice() }));
    if (tree && !inOrganisation(g, tree.departments)) card.appendChild(el("div", "app-ac-gone", "No longer in Organisation. Its history stays on the card."));

    const unit = intervalOf(cfg) === "week" ? "week" : "day";
    const choices = choicesFor(g);
    const rows = el("div", "app-ac-rows");
    for (const c of choices) {
      const on = hasChoice(g, c);
      const line = helpName("design.card.adv.area.row", el("div", "app-ac-choice"));
      const l = el("label", "app-pb-tick");
      const tick = el("input") as HTMLInputElement;
      tick.type = "checkbox";
      tick.checked = on;
      tick.disabled = !on && g.rows.length >= MAX_ROWS && !g.rows.some((r) => r.kind === "whole");
      tick.addEventListener("change", () => commit(setChoice(cfg, g.id, c, tick.checked)));
      const words = el("span", undefined, c.name);
      l.append(tick, words);
      if (c.detail !== "") l.appendChild(el("span", "app-ac-detail", c.detail));
      line.appendChild(l);
      const row = g.rows.find((r) => (c.kind === "pattern" ? r.kind === "pattern" && r.pattern === c.pattern : r.kind === "team" && r.team.toLowerCase() === c.team.toLowerCase()));
      if (row) line.appendChild(input(row.name, "Name on the card", "Name on the card", (v) => commit(patchRow(cfg, g.id, row.id, { name: v.trim() }), false)));
      rows.appendChild(line);
    }
    for (const row of g.rows) {
      if (row.kind === "hand") {
        const line = el("div", "app-ac-choice");
        const grain = helpName("design.card.adv.area.marks", el("select", "app-input app-ac-in")) as HTMLSelectElement;
        grain.setAttribute("aria-label", "Marks");
        for (const [value, label] of [
          ["day", `One mark a ${unit}`],
          ["shift", "Day and night"],
        ] as const) {
          const op = el("option", undefined, label) as HTMLOptionElement;
          op.value = value;
          op.selected = row.grain === value;
          grain.appendChild(op);
        }
        grain.addEventListener("change", () => commit(patchRow(cfg, g.id, row.id, { grain: grain.value === "shift" ? "shift" : "day" })));
        line.append(
          input(row.name, "Row made by hand", "Row name", (v) => commit(patchRow(cfg, g.id, row.id, { name: v.trim() }), false)),
          grain,
          button("app-link app-ac-x", "×", () => commit(removeRow(cfg, g.id, row.id)), "Remove this row")
        );
        rows.appendChild(line);
      } else if ((row.kind === "pattern" || row.kind === "team") && tree && !rowStillOffered(row, choices)) {
        // its roster or its team has gone from Organisation: it stays,
        // with its history, until it is taken off here
        const line = el("div", "app-ac-choice");
        line.append(
          el("span", "app-ac-gone", `${rowTitle(row, row.kind === "pattern" ? "A roster" : "")} is no longer in Organisation.`),
          button("app-link app-ac-x", "×", () => commit(removeRow(cfg, g.id, row.id)), "Remove this row")
        );
        rows.appendChild(line);
      }
    }
    if (g.rows.length === 1 && g.rows[0].kind === "whole") rows.appendChild(el("div", "app-cp-muted app-ac-plain", `One row, one mark a ${unit}`));
    card.appendChild(rows);
    if (g.rows.length < MAX_ROWS || g.rows.some((r) => r.kind === "whole")) {
      card.appendChild(helpName("design.card.adv.area.hand", button("app-link app-ac-add", "＋ Row by hand", () => commit(addHandRow(cfg, g.id, "", "day")))));
    }
    return card;
  };

  const paint = (): void => {
    // hold the pane's height while it is redrawn: emptied, it collapsed,
    // the properties pane lost its scroll and every change sent the
    // person back to the top (Ben, test 5 of the round, 2026-12-21)
    box.style.minHeight = `${box.offsetHeight}px`;
    try {
      paintInto();
    } finally {
      box.style.minHeight = "";
    }
  };

  const paintInto = (): void => {
    clear(box);
    // ---- areas and rows ----
    const head = el("div", "app-pb-filterhead");
    head.appendChild(el("div", "app-studio-section", "Areas and rows"));
    const tools = el("div", "app-ac-tools");
    if (tree && tree.departments.length > 0) tools.appendChild(helpName("design.card.adv.choose", button("app-btn", "Choose areas…", () => openAreaPicker())));
    tools.appendChild(
      button(
        "app-link app-ac-kebab",
        "⋮",
        (b) =>
          openMenu(b, [
            {
              label: "Add a heading by hand",
              run: () => commit(addHandGroup(cfg, "")),
            },
          ]),
        "More"
      )
    );
    head.appendChild(tools);
    box.appendChild(head);
    if (!tree) box.appendChild(el("div", "app-cp-muted", "Loading…"));
    else if (tree.site === "") box.appendChild(el("div", "app-cp-muted", "This board has no site. Add headings by hand from the menu."));
    // the card's areas are another site's than its board's: a meeting
    // made by "Replicate" and then moved to its own site (issue review
    // 2026-12-24, issue 7). Said, with one button; never done unasked.
    if (tree && siteDiffers(cfg, boardSite)) {
      const line = helpName("design.card.adv.site", el("div", "app-ac-othersite"));
      line.appendChild(el("span", "", `These areas are from ${cfg.site}. This board is at ${boardSite}.`));
      const to = boardSite;
      line.appendChild(
        button(
          "app-btn",
          `Use ${to}`,
          (b) => {
            b.disabled = true;
            void loadTree(to).then((next) => {
              tree = next;
              commit(takeSite(cfg, to, next.departments, (g) => rowChoices(g, next.patterns, next.teams)));
            });
          },
          `Areas with the same name at ${to} are kept. The others are removed with their rows, and a roster's rows are chosen again. Conditions and fields stay.`
        )
      );
      box.appendChild(line);
    }
    const order = cfg.groups.slice();
    const list = el("div", "app-ac-groups");
    cfg.groups.forEach((g, i) => list.appendChild(groupCard(g, i, order)));
    box.appendChild(list);

    // ---- the interval: one for the card ----
    box.appendChild(el("div", "app-studio-section app-ac-section", "Interval"));
    const held = needsDays(cfg);
    const every = helpName("design.card.adv.interval", el("select", "app-input app-ac-in")) as HTMLSelectElement;
    every.setAttribute("aria-label", "Interval");
    for (const [value, label] of [
      ["day", "Every day"],
      ["weekday", "Weekdays only"],
      ["week", "Weekly"],
    ] as [Interval, string][]) {
      const op = el("option", undefined, label) as HTMLOptionElement;
      op.value = value;
      op.selected = intervalOf(cfg) === value;
      every.appendChild(op);
    }
    every.disabled = held;
    every.addEventListener("change", () => commit({ ...cfg, interval: every.value as Interval }));
    const line = el("div", "app-ac-interval");
    line.appendChild(every);
    box.appendChild(line);
    if (held) line.appendChild(el("span", "app-cp-muted", "Every day, while a row follows a roster or has day and night marks."));

    // ---- conditions ----
    box.appendChild(el("div", "app-studio-section app-ac-section", "Conditions"));
    box.appendChild(modeSwitch(helpId("design.card.adv.conditions"), "cond", cfg.condMode === "specific", (specific) => commit(specific ? conditionsToSpecific(cfg) : conditionsToStandard(cfg))));
    box.appendChild(
      cfg.condMode === "standard"
        ? conditionList(
            "app-ac-cond",
            () => cfg.conditions,
            (next, repaint) => commit({ ...cfg, conditions: next }, repaint)
          )
        : perRow((g, row) =>
            conditionList(
              `app-ac-cond-${row.id}`,
              () => cfg.groups.find((x) => x.id === g.id)?.rows.find((r) => r.id === row.id)?.conditions ?? [],
              (next, repaint) => commit(patchRow(cfg, g.id, row.id, { conditions: next }), repaint)
            )
          )
    );

    // ---- capture fields ----
    box.appendChild(el("div", "app-studio-section app-ac-section", "Capture fields"));
    box.appendChild(modeSwitch(helpId("design.card.adv.fields"), "field", cfg.fieldMode === "specific", (specific) => commit(specific ? fieldsToSpecific(cfg) : fieldsToStandard(cfg))));
    box.appendChild(
      cfg.fieldMode === "standard"
        ? fieldList(
            "app-ac-field",
            () => cfg.fields,
            (next, repaint) => commit({ ...cfg, fields: next }, repaint)
          )
        : perRow((g, row) =>
            fieldList(
              `app-ac-field-${row.id}`,
              () => cfg.groups.find((x) => x.id === g.id)?.rows.find((r) => r.id === row.id)?.fields ?? [],
              (next, repaint) => commit(patchRow(cfg, g.id, row.id, { fields: next }), repaint)
            )
          )
    );
  };

  // ---- the site's tree, ticked: which places are on the card ----
  const openAreaPicker = (): void => {
    if (!tree) return;
    const t = tree;
    const scrim = el("div", "app-modal-overlay");
    const dlg = el("div", "app-modal app-modal-pinned app-pb-dialog");
    const close = () => scrim.remove();
    const head = el("div", "app-pb-head");
    head.append(el("div", "app-modal-title", "Areas on this card"), el("div", "app-pb-sub", t.site));
    const search = el("input", "app-input app-pb-search") as HTMLInputElement;
    search.type = "search";
    search.placeholder = "Find a department or an area";
    search.setAttribute("aria-label", "Find a department or an area");
    const body = el("div", "app-cp-modal-body app-msg-sendtree");
    body.appendChild(el("div", "app-cp-muted", "Loading…"));
    const foot = el("div", "app-modal-footer");
    const note = el("span", "app-pb-note");
    const cancel = button("app-link", "Cancel", close);
    const done = button("app-btn app-btn-primary", "Done", () => undefined);
    foot.append(note, cancel, done);
    dlg.append(head, body, foot);
    scrim.appendChild(dlg);
    document.body.appendChild(scrim);
    // a form never closes on a click outside it; Escape leaves
    scrim.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && search.value === "") close();
    });

    // a place as the tree's node: its key and its path of names
    const nodes: { id: string; labels: string[]; place: PlaceRef }[] = [];
    for (const d of t.departments) {
      nodes.push({ id: areaKey({ department: d.department, area: "" }), labels: [d.department], place: { department: d.department, area: "" } });
      for (const a of d.areas) nodes.push({ id: areaKey({ department: d.department, area: a }), labels: [d.department, a], place: { department: d.department, area: a } });
    }
    const lower = (s: string) => s.trim().toLowerCase();
    const onCard = (p: PlaceRef) => cfg.groups.some((g) => !isHandGroup(g) && lower(g.department) === lower(p.department) && lower(g.area) === lower(p.area));
    let ticks = new Set(nodes.filter((n) => onCard(n.place)).map((n) => n.id));
    const open = new Set(nodes.map((n) => n.id));
    if (nodes.length > 12) head.appendChild(search);

    void Promise.all([import("../docs/tickTree"), import("../docs/filterModel")]).then(([{ tickTree }, { picksOf, toggleTick }]) => {
      if (!scrim.isConnected) return;
      const hold = () => {
        const n = ticks.size;
        note.textContent = `${n} ${n === 1 ? "place" : "places"}`;
      };
      const view = tickTree({
        host: body,
        nodes,
        picks: () => picksOf(nodes, ticks),
        query: () => search.value,
        open,
        onTick: (node, onlyRow) => {
          ticks = toggleTick(nodes, ticks, node.id, onlyRow);
          view.paint();
          hold();
        },
        words: {
          whole: " — ticking it adds it and every area under it",
          part: " — part of it is ticked; ticking it adds it and every area under it",
          only: (name) => `${name} itself, as one heading`,
        },
      });
      search.addEventListener("input", () => view.paint());
      view.paint();
      hold();
      done.addEventListener("click", () => {
        // a place that has gone from Organisation is not in the tree to
        // be ticked: it stays on the card until it is taken off there
        const gone = cfg.groups.filter((g) => !isHandGroup(g) && !inOrganisation(g, t.departments)).map((g) => ({ department: g.department, area: g.area }));
        commit(groupsFromTicks(cfg, [...gone, ...nodes.filter((n) => ticks.has(n.id)).map((n) => n.place)]));
        close();
      });
      (nodes.length > 12 ? search : done).focus();
    });
  };

  // one site's tree, its teams and its roster patterns: all cached reads
  const loadTree = async (site: string): Promise<Tree> => {
    if (site === "") return { site: "", departments: [], patterns: [], teams: [] };
    try {
      const [{ siteTree }, { allSiteTeams, rosterPatternLibrary }] = await Promise.all([import("../store/siteTree"), import("../store/config")]);
      const [st, lib, teams] = await Promise.all([siteTree(site), rosterPatternLibrary().catch(() => ({}) as Record<string, SitePatternLike[]>), allSiteTeams().catch(() => ({}) as Record<string, SiteTeamLike[]>)]);
      return { site, departments: st.departments, patterns: lib[site] ?? [], teams: teams[site] ?? [] };
    } catch (err) {
      console.warn("advanced conditions settings: the site's tree failed to load", err);
      return { site, departments: [], patterns: [], teams: [] };
    }
  };

  paint();
  void (async () => {
    try {
      const { getBoard } = await import("../store/boards");
      boardSite = (await getBoard(o.boardId).catch(() => null))?.site ?? "";
    } catch {
      boardSite = "";
    }
    // the card's own site decides what it shows; the board's only when
    // the card has none yet
    tree = await loadTree(cfg.site !== "" ? cfg.site : boardSite);
    // ALWAYS repaint: the studio keeps this pane out of the page until
    // "Card specific" is opened, and a load that finished before then
    // was dropped, leaving "Loading…" for good (Ben, test 1, 2026-12-21)
    paint();
  })();
}
