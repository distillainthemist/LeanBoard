// Settings → Improvement → Problem categories (cards proposal
// 2026-12-15, piece 3): one list for the company. A category that
// problems carry is RETIRED, never deleted — the problems keep showing
// it and it is no longer offered for a new one. Each change saves at
// once, as the other lists of this tab do.

import { clear, el } from "../../../shared/ui/dom";
import type { ImprovementSettings } from "../improvement/templateModel";
import type { Press } from "../savedPress";
import { confirmRemoval, promptConfirm, promptText } from "../prompts";
import { categoriesOf, categoryKey, ProblemCategory } from "./model";

export function mountProblemCategories(host: HTMLElement, imp: ImprovementSettings, press: Press<ImprovementSettings>): void {
  const box = el("div", "app-pb-cats");
  host.appendChild(box);
  // a company that has never set them sees the starters; they are stored at the first change
  const listOf = (h: ImprovementSettings): ProblemCategory[] => categoriesOf(h.problemCategories).map((c) => ({ ...c }));
  let list = listOf(imp);
  const save = (what: string, change: (list: ProblemCategory[]) => ProblemCategory[] | void) =>
    void press(what, (h) => {
      const next = listOf(h);
      h.problemCategories = change(next) ?? next;
    }, false, () => paint());
  /** One category, found by its key. */
  const one = (c: ProblemCategory, change: (x: ProblemCategory) => void) => (all: ProblemCategory[]) => all.filter((x) => x.key === c.key).forEach(change);
  const link = (label: string, title: string, run: () => void): HTMLButtonElement => {
    const b = el("button", "app-link", label) as HTMLButtonElement;
    b.type = "button";
    b.title = title;
    b.addEventListener("click", run);
    return b;
  };
  const inUse = async (key: string): Promise<number> => {
    const { listProblems } = await import("../store/initiatives");
    return (await listProblems().catch(() => [])).filter((i) => i.problem?.category === key).length;
  };
  const paint = () => {
    list = listOf(imp);
    clear(box);
    for (const c of list) {
      const row = el("div", "app-pb-cat" + (c.retired ? " app-pb-cat-retired" : ""));
      row.appendChild(el("span", "app-pb-cat-name", c.label));
      if (c.retired) row.appendChild(el("span", "app-pb-mark", "retired"));
      row.appendChild(
        link("Rename", "Rename this category", () => {
          void (async () => {
            const name = ((await promptText({ title: "Rename category", initial: c.label, confirmLabel: "Rename" })) ?? "").trim();
            if (name === "" || name === c.label) return;
            save(`the category “${name}”`, one(c, (x) => (x.label = name)));
          })();
        })
      );
      row.appendChild(
        link(c.retired ? "Restore" : "Retire", c.retired ? "Offer it for new problems again" : "Stop offering it for new problems; those that carry it keep it", () => {
          const retire = c.retired !== true;
          save(`${retire ? "retiring" : "restoring"} the category “${c.label}”`, one(c, (x) => {
            if (retire) x.retired = true;
            else delete x.retired;
          }));
        })
      );
      const x = el("button", "app-im-link-x", "×") as HTMLButtonElement;
      x.type = "button";
      x.title = "Remove this category";
      x.addEventListener("click", () => {
        void (async () => {
          const n = await inUse(c.key).catch(() => -1);
          if (n !== 0) {
            await promptConfirm({ title: `${c.label} is in use`, note: n > 0 ? `${n} ${n === 1 ? "problem carries" : "problems carry"} it. Retire it instead: they keep it, and it is no longer offered.` : "Its problems could not be counted just now. Retire it instead, or try again.", confirmLabel: "Close", hideCancel: true });
            return;
          }
          if (!(await confirmRemoval(`the category “${c.label}”`, "No problem carries it."))) return;
          save(`removing the category “${c.label}”`, (all) => all.filter((y) => y.key !== c.key));
        })();
      });
      row.appendChild(x);
      box.appendChild(row);
    }
    const add = el("div", "app-pb-cat-add");
    const input = el("input", "app-input") as HTMLInputElement;
    input.placeholder = "Add a category";
    const go = el("button", "app-btn", "＋ Add") as HTMLButtonElement;
    go.type = "button";
    const run = () => {
      const name = input.value.trim();
      if (name === "" || list.some((y) => y.label.toLowerCase() === name.toLowerCase())) return;
      input.value = "";
      save(`the category “${name}”`, (all) => void all.push({ key: categoryKey(name, all.map((y) => y.key)), label: name }));
    };
    go.addEventListener("click", run);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") run();
    });
    add.append(input, go);
    box.appendChild(add);
  };
  paint();
}
