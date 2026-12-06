// The standard tick tree (docs/tickTree.ts) and the Settings editor that
// draws with it (issue review 2026-12-02, issues 6 and 4), on the
// reported vocabulary. The filter pane draws with the same piece.
import "../src/style.css";
import { el } from "../../shared/ui/dom";
import { openSourceTypesEditor } from "../src/docs/sourceTypesEditor";
import { sourceTypesSummary } from "../src/docs/sourceDownload";
import type { TermPick } from "../src/docs/filterModel";

const t = (id: string, ...labels: string[]) => ({ id, labels });
const nodes = [
  t("cd", "Controlled Document"),
  t("drawing", "Controlled Document", "Drawing"),
  t("form", "Controlled Document", "Form"),
  t("f1", "Controlled Document", "Form", "Checklist"),
  t("guide", "Controlled Document", "Guideline"),
  t("manual", "Controlled Document", "Manual"),
  t("plan", "Controlled Document", "Plan"),
  t("p1", "Controlled Document", "Plan", "Emergency Plan"),
  t("policy", "Controlled Document", "Policy"),
  t("proc", "Controlled Document", "Procedure"),
  t("csp", "Controlled Document", "Procedure", "Confined Space Procedure"),
  t("cbp", "Controlled Document", "Procedure", "Current Best Practice"),
  t("iso", "Controlled Document", "Procedure", "Isolation Procedure"),
  t("jha", "Controlled Document", "Procedure", "Job Hazard Analysis"),
  t("spl", "Controlled Document", "Procedure", "Single Point Lesson"),
  t("sop", "Controlled Document", "Procedure", "Standard Operating Procedure"),
  t("std", "Controlled Document", "Standard"),
  t("tmpl", "Controlled Document", "Template"),
  t("tra", "Controlled Document", "Template", "Risk Assessment"),
  t("mr", "Managed Record"),
  t("mr1", "Managed Record", "Certificate"),
];
let picks: TermPick[] = [];
const host = document.getElementById("host")!;
const line = el("div", "", "");
line.id = "line";
const nameOf = (id: string) => nodes.find((n) => n.id === id)?.labels.slice(-1)[0] ?? id;
const say = () => (line.textContent = sourceTypesSummary(picks, nameOf));
const edit = el("button", "app-btn", "Edit…") as HTMLButtonElement;
edit.id = "edit";
edit.addEventListener("click", () =>
  openSourceTypesEditor({
    columnLabel: "Document type",
    nodes,
    picks,
    onDone: (next) => {
      picks = next;
      say();
    },
  })
);
host.append(line, edit);
say();
