// The problem popup's title tools and its flag line (cards proposal
// 2026-12-15, piece 3, stage D): "⚑ Flag for support" and, behind ⋮,
// "Assign to…"; and, once it is flagged, a line saying how far the flag
// has gone, what was asked, and who has acknowledged it — with
// Acknowledge, "Flag onward" and "Clear flag".
//
// Anyone who can use the board may do any of it (walk item 2): nothing
// here asks who owns the organisation.

import { clear, el } from "../../../shared/ui/dom";
import { OrgRef, orgFromKey, orgKey, orgLevel, orgName } from "../../../shared/schema/orgAddress";
import type { Initiative } from "../improvement/initiativeModel";
import { openMenu } from "../menu";
import { nextFlagTarget } from "./flag";
import { openInitiativeBoard } from "./openBoard";
import { isProblem, problemOrg } from "./model";
import { helpName } from "../help/help";

type Who = { whoId: string; who: string };

export interface ProblemToolsMount {
  tools: HTMLElement;
  strip: HTMLElement;
  problem: () => Initiative;
  onProblem: (next: Initiative) => void;
  /** The organisation whose list the popup was opened from. */
  viewOrg: OrgRef;
  actor: Who;
  canEdit: boolean;
  onChanged: () => void;
  /** The problem is no longer this popup's to show (it was assigned). */
  closeDialog: () => void;
}

const day = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export function mountProblemTools(o: ProblemToolsMount): () => void {
  const store = () => import("../store/problems");
  const act = (run: (m: Awaited<ReturnType<typeof store>>, i: Initiative) => Promise<Initiative>) => {
    void store()
      .then((m) => run(m, o.problem()))
      .then((next) => {
        o.onProblem(next);
        o.onChanged();
        paint();
      })
      .catch(() => paint());
  };
  const flagUp = async (onward: boolean) => {
    const i = o.problem();
    const to = nextFlagTarget(i);
    if (!to) return;
    const { promptText } = await import("../prompts");
    const note = await promptText({
      title: onward ? `Flag onward to ${orgName(to)}` : `Flag for support to ${orgName(to)}`,
      note: `${orgName(to)} sees this problem on its own list.`,
      initial: onward ? (i.problem?.flag?.note ?? "") : "",
      placeholder: "What support is needed?",
      confirmLabel: onward ? "Flag onward" : "Flag",
      required: "Say what support is needed.",
    });
    if (note === null) return;
    act((m, now) => m.flagProblem(now, note, o.actor));
  };
  const link = (label: string, cls: string, run: () => void, title = ""): HTMLButtonElement => {
    const b = el("button", cls, label) as HTMLButtonElement;
    b.type = "button";
    if (title !== "") b.title = title;
    b.addEventListener("click", run);
    return b;
  };

  const paint = () => {
    clear(o.tools);
    clear(o.strip);
    const i = o.problem();
    const p = i.problem;
    if (!p || !isProblem(i)) return;
    const flag = p.flag;
    const next = nextFlagTarget(i);
    if (o.canEdit) {
      if (!flag && next) o.tools.appendChild(helpName("card.problems.edit.flag", link("⚑ Flag for support", "app-btn app-pb-flagbtn", () => void flagUp(false), `Ask ${orgName(next)} for support. It sees this problem on its own list.`)));
      // secondary actions behind ⋮: assigning down (a team's problem has
      // nowhere lower to go), and the top rung of the ladder
      const more = link("⋮", "app-link app-pb-more", () =>
        openMenu(
          more,
          [
            orgLevel(problemOrg(o.problem())) !== "team" && {
              label: "Assign to…",
              title: "Give this problem to an organisation beneath this one",
              run: () =>
                void import("./assignDialog").then((m) =>
                  m.openAssignDialog({
                    problem: o.problem(),
                    actor: o.actor,
                    onAssigned: (nextRow) => {
                      o.onProblem(nextRow);
                      o.onChanged();
                      o.closeDialog();
                    },
                  })
                ),
            },
            {
              label: "Make this an initiative…",
              title: "It needs more than a plan: a board, stages and a charter. It cannot be made a problem again.",
              run: () =>
                void import("./makeInitiative").then((m) =>
                  m.openMakeInitiative({
                    problem: o.problem(),
                    actor: o.actor,
                    onMade: (made) => {
                      o.onProblem(made);
                      o.onChanged();
                      o.closeDialog();
                      // as "Create initiative" does: on to its board
                      openInitiativeBoard(made.boardId);
                    },
                  })
                ),
            },
          ],
          { align: "right" }
        )
      );
      more.title = "More about this problem";
      more.setAttribute("aria-label", "More about this problem");
      o.tools.appendChild(helpName("card.problems.edit.more", more));
    }
    if (!flag) return;
    // ---- the flag line ------------------------------------------------------
    const last = flag.steps[flag.steps.length - 1];
    const line = helpName("card.problems.edit.flagged", el("div", "app-pb-flagline"));
    line.append(el("span", "app-pb-flagmark", "⚑"), el("span", "app-pb-flagto", `Flagged to ${flag.steps.map((s) => orgName(orgFromKey(s.org))).join(" › ")}`), el("span", "app-pb-flagnote", flag.note));
    const acks = el("span", "app-pb-flagack", flag.steps.map((s) => `${flag.steps.length > 1 ? `${orgName(orgFromKey(s.org))}: ` : ""}${s.ack ? `acknowledged by ${s.ack.who || "someone"}${day(s.ack.at) !== "" ? `, ${day(s.ack.at)}` : ""}` : "not yet acknowledged"}`).join(" · "));
    line.appendChild(acks);
    o.strip.appendChild(line);
    if (!o.canEdit) return;
    const here = flag.steps.find((s) => s.org === orgKey(o.viewOrg));
    const btns = el("div", "app-pb-flagbtns");
    if (here && here.ack === null) btns.appendChild(link("Acknowledge", "app-btn", () => act((m, now) => m.acknowledgeFlag(now, here.org, o.actor)), "Say this level has seen it"));
    // the level it has reached decides whether it needs the one above
    if (next && here && here.org === last.org) btns.appendChild(helpName("card.problems.edit.onward", link(`Flag onward to ${orgName(next)}`, "app-link", () => void flagUp(true))));
    btns.appendChild(helpName("card.problems.edit.clear", link("Clear flag", "app-link", () => act((m, now) => m.clearProblemFlag(now, o.actor)), "The support is no longer needed, or has been given")));
    o.strip.appendChild(btns);
  };
  paint();
  return paint;
}
