// Every task that moves documents to a new template, for a controller:
// the open ones, then the finished under a heading that opens them. The
// panel is the one Document tasks and Ingestion tasks use.

import { clear, el } from "../../../shared/ui/dom";
import { trapFocus } from "../../../shared/ui/focusTrap";
import { statusChip as tonePill } from "../../../shared/ui/format";
import { spErrorText } from "./model";
import { formatWhen } from "./rows";
import { taskGroupHeader, taskRowEl } from "./taskRows";
import { TemplateCtx, openTemplateTask } from "./templateScreen";
import { listActiveDocs, listTemplateTasks } from "./templateStore";
import { TemplateTask, countWords } from "./templateTaskModel";

export function openTemplateTaskList(ctx: TemplateCtx): void {
  const scrim = el("div", "app-docs-tasksscrim");
  const panel = el("div", "app-docs-taskspanel");
  const close = () => {
    untrap();
    scrim.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    close();
  };
  document.addEventListener("keydown", onKey, true);
  scrim.addEventListener("pointerdown", (e) => {
    if (e.target === scrim) close();
  });
  const body = el("div", "app-docs-tasksbody");
  const head = el("div", "app-docs-taskshead", "Template tasks");
  const closeBtn = el("button", "app-docs-tasksrefresh", "Close") as HTMLButtonElement;
  closeBtn.type = "button";
  closeBtn.addEventListener("click", close);
  const btns = el("span", "app-docs-tasksheadbtns");
  btns.appendChild(closeBtn);
  head.appendChild(btns);
  panel.append(head, body);
  scrim.appendChild(panel);
  document.body.appendChild(scrim);
  const untrap = trapFocus(panel);
  body.appendChild(el("div", "app-loading-line", "Reading the tasks…"));

  void Promise.all([listTemplateTasks(ctx.site), listActiveDocs(ctx.site)]).then(
    ([tasks, docs]) => {
      if (!scrim.isConnected) return;
      clear(body);
      const row = (t: TemplateTask): HTMLElement =>
        taskRowEl({
          pill: t.status === "closed" ? tonePill("✓ Ended", "green") : t.status === "cancelled" ? tonePill("Cancelled", "neutral") : tonePill(t.status === "preparing" ? "◌ Not finished" : docs.some((d) => d.taskNo === t.no) ? "● Open" : "◐ Ready to end", "amber"),
          name: t.name,
          meta: [t.no, `${t.template.name} v${t.template.version}`, countWords(docs.filter((d) => d.taskNo === t.no)), t.closedAt !== "" ? `ended ${formatWhen(t.closedAt)}` : ""].filter((x) => x !== "").join(" · "),
          onOpen: () => {
            close();
            openTemplateTask(ctx, t);
          },
        });
      const open = tasks.filter((t) => t.status === "open" || t.status === "preparing");
      const done = tasks.filter((t) => t.status === "closed" || t.status === "cancelled");
      if (tasks.length === 0) body.appendChild(el("div", "app-field-hint", "No tasks yet. Start one from the ⋮ menu: Move to a new template."));
      if (open.length > 0) body.append(taskGroupHeader("Open tasks", open.length), ...open.map(row));
      if (done.length > 0) {
        const fold = el("details", "app-tpl-fold") as HTMLDetailsElement;
        fold.open = open.length === 0;
        fold.append(el("summary", "app-docs-tasksgroup", `Finished (${done.length})`), ...done.map(row));
        body.appendChild(fold);
      }
    },
    (e: unknown) => {
      clear(body);
      body.appendChild(el("div", "app-docs-unseen", `The tasks could not be read: ${spErrorText(e instanceof Error ? e.message : String(e)).slice(0, 300)}`));
    }
  );
}
