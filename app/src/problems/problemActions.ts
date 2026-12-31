// The ACTIONS under a problem (cards proposal 2026-12-15, piece 3, stage
// C): each under its containment or its countermeasure, listed in the
// problem's dialog beneath that part's words. An action is the standard
// action — raised and opened in the dialog every card uses, living where
// it was raised (the meeting's card, so the meeting follows it up) — and
// the PROBLEM holds the link (`ProblemData.actions`), never the action.

import { guardSave } from "../prompts";
import { LtkAction, newAction, pdcaOf, settleFromParts } from "../../../shared/schema/actions";
import { todayIso } from "../../../shared/schema/id";
import { assigneePeople } from "../../../shared/schema/people";
import { openActionDialog, pdcaDisc } from "../../../shared/ui/actionUi";
import { LTK_BASE_CSS } from "../../../shared/ui/baseCss";
import { clear, el, ensureStylesheet } from "../../../shared/ui/dom";
import { keepActions } from "../actions/keepActions";
import { ACTIONS_CHANGED_EVENT } from "../actions/quickAdd";
import type { Initiative } from "../improvement/initiativeModel";
import { openMenu } from "../menu";
import { actionSettled, ProblemPart, withAction, withoutAction } from "./model";

type Who = { whoId: string; who: string };

const shortDay = (iso: string): string =>
  /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";

let host: HTMLElement | null = null;
/** The action dialog's page-level host, ABOVE the problem's own popup. */
function dialogHost(): HTMLElement {
  if (host && host.isConnected) return host;
  ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
  host = el("div", "app-dlghost ltk-root app-quickadd-host app-pb-actionhost");
  document.body.appendChild(host);
  return host;
}

const told = () => window.dispatchEvent(new CustomEvent(ACTIONS_CHANGED_EVENT));

/** Close an action as the problem closes: every part done, then the ONE
 *  rule that settles an action from its parts. The store's write applies
 *  the endorsement rule, so an action that needs endorsing goes to its
 *  endorser and not straight to done. */
export function closeForProblem(a: LtkAction): void {
  if (a.assignees.length > 0) {
    for (const x of a.assignees) x.done = true;
    settleFromParts(a, { reopen: false });
  } else {
    a.status = "done";
    a.pdca = "closed";
  }
}

export interface PartActionsMount {
  host: HTMLElement;
  part: ProblemPart;
  /** The problem as the dialog holds it now… */
  problem: () => Initiative;
  /** …and the dialog's copy replaced, when the list was saved. */
  onProblem: (next: Initiative) => void;
  /** Where a NEW action lives: the card's own key ("board:card"), so it
   *  shows on that meeting's board; "" = the raiser's own list. */
  home: string;
  people: Who[];
  actor: Who;
  canEdit: boolean;
  /** Something changed that a list behind should read again. */
  onChanged: () => void;
}

/** Draw one part's actions into `host`; returns a function that reads
 *  them again (the other part moved one over, an action was closed). */
export function mountPartActions(o: PartActionsMount): () => void {
  const box = el("div", "app-pb-acts");
  o.host.appendChild(box);
  let actions: LtkAction[] = [];
  const refs = () => (o.problem().problem?.actions ?? []).filter((r) => r.under === o.part);

  const people = async () => {
    const { listPeople } = await import("../store/people");
    return assigneePeople(o.people, await listPeople().catch(() => []), "search");
  };
  const write = async (a: LtkAction) => {
    const { upsertActions } = await import("../store/actions");
    const { bumpChange } = await import("../store/changes");
    await upsertActions([a]);
    bumpChange("actions");
    told();
  };
  const relink = async (change: Parameters<typeof import("../store/problems").saveProblemActions>[1]) => {
    const { saveProblemActions } = await import("../store/problems");
    o.onProblem(await saveProblemActions(o.problem(), change));
    o.onChanged();
  };

  /** The problem's list changed from a menu: refused, it is said. */
  const keepList = (change: Parameters<typeof relink>[0]): void => {
    const put = () => relink(change).then(load);
    void guardSave(`problem-actions|${o.problem().id}`, `the actions of “${o.problem().title.slice(0, 60)}”`, put(), put);
  };

  const edit = async (a: LtkAction) => {
    openActionDialog({
      host: dialogHost(),
      action: a,
      people: await people(),
      isNew: false,
      viewer: o.actor.whoId !== "" ? o.actor : undefined,
      onCommit: () => void keepActions([a], () => load().then(o.onChanged)),
    });
  };
  let joining: Promise<unknown> = Promise.resolve();
  const add = async () => {
    const p = o.problem();
    const a = newAction({ source: "problem", sourceId: p.id });
    a.instanceId = o.home !== "" ? o.home : `hub:${o.actor.whoId}`;
    // the problem's issue is the action's issue: the two read together
    a.issue = p.title;
    const owner = (p.roles.owner ?? [])[0];
    if (owner) a.assignees = [{ whoId: owner.whoId, who: owner.who, done: false }];
    openActionDialog({
      host: dialogHost(),
      action: a,
      people: await people(),
      isNew: true,
      prefill: true,
      // it is the problem's: where it lives is not a choice made here
      noLinkField: true,
      viewer: o.actor.whoId !== "" ? o.actor : undefined,
      // one after another: the problem's list of actions is read, changed
      // and written back, and two at once would drop one
      onCommit: (saved) => {
        const join = () => write(saved).then(() => relink((list) => withAction(list, saved.id, o.part))).then(load);
        joining = joining.then(() => guardSave(`problem-action|${saved.id}`, "the action", join(), join));
      },
    });
  };

  const paint = () => {
    clear(box);
    const today = todayIso();
    for (const a of actions) {
      const row = el("div", "app-pb-act" + (actionSettled(a) ? " app-pb-act-done" : ""));
      row.tabIndex = 0;
      const who = a.assignees.map((x) => x.who).join(", ");
      const late = !actionSettled(a) && a.due !== "" && a.due < today;
      row.append(pdcaDisc(pdcaOf(a), 13), el("span", "app-pb-act-text", a.description || a.issue || "Action"), el("span", "app-pb-act-who", who), el("span", "app-pb-act-due" + (late ? " app-pb-late" : ""), shortDay(a.due)));
      row.addEventListener("click", () => void edit(a));
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.target === row) void edit(a);
      });
      if (o.canEdit) {
        const more = el("button", "app-link app-pb-more", "⋮") as HTMLButtonElement;
        more.type = "button";
        more.title = "Move this action";
        more.addEventListener("click", (e) => {
          e.stopPropagation();
          const other: ProblemPart = o.part === "containment" ? "countermeasure" : "containment";
          openMenu(
            more,
            [
              { label: other === "countermeasure" ? "Move under Countermeasure" : "Move under Containment", run: () => keepList((list) => withAction(list, a.id, other)) },
              { label: "Take off this problem", title: "The action itself stays, where it was raised", run: () => keepList((list) => withoutAction(list, a.id)) },
            ],
            { align: "right" }
          );
        });
        row.appendChild(more);
      }
      box.appendChild(row);
    }
    if (o.canEdit) {
      const b = el("button", "app-link app-pb-addact", "＋ Action") as HTMLButtonElement;
      b.type = "button";
      b.title = o.part === "containment" ? "An action that contains the problem" : "An action that stops it happening again";
      b.addEventListener("click", () => void add());
      box.appendChild(b);
    }
  };

  const load = async (): Promise<void> => {
    const ids = refs().map((r) => r.id);
    const { actionsByIds } = await import("../store/actions");
    const got = ids.length > 0 ? await actionsByIds(ids).catch(() => [] as LtkAction[]) : [];
    // in the order they were put under the problem
    actions = ids.flatMap((id) => got.filter((a) => a.id === id));
    paint();
  };
  paint();
  void load();
  return () => void load();
}
