// "On behalf of" and its evidence, as a controller fills it in: one
// section for every step an owner or approver can be stood in for
// (Approve, lifecycleCmds.ts; accepting a new template,
// templateReview.ts). The rules are onBehalfModel.ts.

import { clear, el } from "../../../shared/ui/dom";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { requiredMark } from "./fieldEditors";
import { spErrorText } from "./model";
import { EVIDENCE_KIND, Person, evidenceParentId } from "./onBehalfModel";

export interface BehalfSection {
  els: HTMLElement[];
  /** Who it is for, in the order they were given. */
  chosen(): Person[];
  /** How many files wait to be saved. */
  waiting(): number;
  /** Save the files against the version just made; what could not be
   *  saved comes back in words and stays for another try. */
  save(o: { uid: string; label: string; caption: string; whoId: string; who: string }): Promise<{ saved: number; failed: string[] }>;
}

export function buildBehalf(o: { people: Person[]; onChange: () => void }): BehalfSection {
  const forWhom = new Set<Person>();
  const evidence: File[] = [];
  const label = el("div", "app-field-label", "On behalf of");
  label.appendChild(requiredMark());
  const box = helpName("doc.review.behalf", helpName("doc.step.behalf", el("div", "app-docs-behalf")));
  for (const p of o.people) {
    const lab = el("label", "app-docs-behalfrow");
    const tick = el("input", "") as HTMLInputElement;
    tick.type = "checkbox";
    // one person to approve for: there is nothing to choose between
    if (o.people.length === 1) {
      tick.checked = true;
      forWhom.add(p);
    }
    tick.addEventListener("change", () => {
      if (tick.checked) forWhom.add(p);
      else forWhom.delete(p);
      o.onChange();
    });
    lab.append(tick, el("span", "", p.name.trim() || p.email));
    box.appendChild(lab);
  }
  const files = el("div", "app-docs-pplchips");
  const pick = el("input", "") as HTMLInputElement;
  pick.type = "file";
  pick.multiple = true;
  pick.style.display = "none";
  const attach = helpName("doc.review.evidence", helpName("doc.step.evidence", el("button", "app-btn", "Attach evidence…") as HTMLButtonElement));
  attach.type = "button";
  attach.title = "The email or note that shows the approval was given. Kept with this version in the history.";
  const fileNote = el("div", "app-docs-addstatus");
  const paintFiles = () => {
    clear(files);
    for (const f of evidence) {
      const chip = el("span", "app-docs-pplchip");
      chip.appendChild(el("span", "", `📎 ${f.name}`));
      const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
      off.type = "button";
      off.addEventListener("click", () => {
        evidence.splice(evidence.indexOf(f), 1);
        paintFiles();
      });
      chip.appendChild(off);
      files.appendChild(chip);
    }
    files.style.display = evidence.length > 0 ? "" : "none";
  };
  attach.addEventListener("click", () => pick.click());
  pick.addEventListener("change", () => {
    void import("../attachments/model").then(({ fileProblem }) => {
      const refusedFiles: string[] = [];
      for (const f of Array.from(pick.files ?? [])) {
        const why = fileProblem(f);
        if (why !== "") refusedFiles.push(why);
        else if (!evidence.some((x) => x.name === f.name && x.size === f.size)) evidence.push(f);
      }
      pick.value = "";
      fileNote.textContent = refusedFiles.join(" ");
      fileNote.classList.toggle("app-docs-addstatus-warn", refusedFiles.length > 0);
      paintFiles();
    });
  });
  paintFiles();
  return {
    els: [label, box, files, attach, pick, fileNote],
    chosen: () => o.people.filter((p) => forWhom.has(p)),
    waiting: () => evidence.length,
    save: async (to) => {
      const { addFileAttachment } = await import("../store/attachments");
      const failed: string[] = [];
      let saved = 0;
      for (const f of [...evidence]) {
        try {
          if (to.label === "") throw new Error("the new version's number could not be read");
          await addFileAttachment({ kind: EVIDENCE_KIND, id: evidenceParentId(to.uid, to.label) }, f, to.caption, { whoId: to.whoId, who: to.who });
          evidence.splice(evidence.indexOf(f), 1);
          saved++;
        } catch (e) {
          failed.push(`${f.name}: ${spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 160)}`);
        }
      }
      return { saved, failed };
    },
  };
}
