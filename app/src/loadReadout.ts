// The load readout: one small muted figure, for super admins only (issue
// review 2026-12-08, report 16; on the hub and the boards since
// 2026-12-29). A press lists every read, slowest first, and copies it. It
// shows marks already made (`loadTiming.ts`): it waits on nothing and
// holds nothing up. The hub and the boards load it only for a super
// admin.

import { el } from "../../shared/ui/dom";
import { copyText } from "../../shared/ui/clipboard";
import { LoadClock, loadTimingText, markNote, seconds, slowestFirst } from "./loadTiming";
import { openPopover } from "./menu";

export function loadReadout(screen: string, clock: Pick<LoadClock, "marks" | "total">, onOpen?: (close: () => void) => void): HTMLButtonElement {
  const chip = el("button", "app-link app-cp-loadtime", seconds(clock.total() ?? 0)) as HTMLButtonElement;
  chip.type = "button";
  chip.title = `How long ${screen} took to open. Super admins only.`;
  chip.addEventListener("click", () => {
    const total = clock.total() ?? 0;
    const d = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
    const m = openPopover(
      chip,
      (box) => {
        box.appendChild(el("div", "app-cp-loadpop-head", `Opened in ${seconds(total)}`));
        const grid = el("div", "app-cp-loadpop-grid");
        for (const h of ["Read", "Seconds", "Rows", ""]) grid.appendChild(el("span", "app-cp-loadpop-th", h));
        for (const mark of slowestFirst(clock.marks)) {
          grid.append(
            el("span", "app-cp-loadpop-name", mark.name),
            el("span", "app-cp-loadpop-num", (Math.max(0, mark.ms) / 1000).toFixed(1)),
            el("span", "app-cp-loadpop-num", mark.rows === null ? "" : mark.rows.toLocaleString()),
            el("span", "app-cp-loadpop-note", markNote(mark))
          );
        }
        box.appendChild(grid);
        const foot = el("div", "app-cp-loadpop-foot");
        const copy = el("button", "app-btn", "Copy") as HTMLButtonElement;
        copy.type = "button";
        const said = el("span", "app-cp-muted", "");
        copy.addEventListener("click", () => {
          const version = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "unknown";
          void copyText(loadTimingText({ screen, version, when, totalMs: total }, clock.marks)).then((ok) => (said.textContent = ok ? "Copied" : "Could not copy"));
        });
        foot.append(copy, said);
        box.appendChild(foot);
      },
      { align: "right", cls: "app-cp-loadpop" }
    );
    onOpen?.(() => m.close());
  });
  return chip;
}
