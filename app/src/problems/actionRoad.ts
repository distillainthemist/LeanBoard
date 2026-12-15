// An action and the problem ladder — the host's half (cards proposal
// 2026-12-15, piece 3, stage C; walk item 6). The shared action dialog
// asks this through `setActionProblemRoad`: is this action under a
// problem (then it carries the problem's number, which opens it), may
// it be made one, and — "Make this a problem…" — make it.
//
// The action STAYS: on its card, in its people's My day. It becomes the
// new problem's first containment action; its issue becomes the
// problem's issue. Cancel makes nothing.

import type { LtkAction } from "../../../shared/schema/actions";
import { homeBoardOf } from "../../../shared/schema/actionLinks";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { OrgRef, orgRef } from "../../../shared/schema/orgAddress";
import type { ActionProblemMark } from "../../../shared/ui/actionLinkProvider";
import type { Initiative } from "../improvement/initiativeModel";
import { parseImprovementSettings } from "../improvement/templateModel";
import { currentViewer } from "../runtime";
import { categoriesOf, mayBecomeProblem, problemNo, problemOfAction, problemOrg } from "./model";

type Who = { whoId: string; who: string };

const actor = (): Who => {
  const v = currentViewer();
  return { whoId: v?.objectId ?? "", who: v?.name ?? "" };
};

async function categories() {
  const { improvementSettingsJson } = await import("../store/config");
  return categoriesOf(parseImprovementSettings(await improvementSettingsJson().catch(() => "")).problemCategories);
}

const refresh = () => window.dispatchEvent(new CustomEvent("ltk-actions-changed"));

/** The mark an action under `p` carries: its number, opening it. */
function markOf(p: Initiative, people: Who[]): ActionProblemMark {
  return {
    label: problemNo(p.problem?.no ?? 0) || "Problem",
    title: p.title,
    open: () =>
      void Promise.all([import("./problemDialog"), categories(), import("../store/initiatives")]).then(async ([m, cats, store]) => {
        // as it stands NOW: it may have been changed since the mark was drawn
        const now = (await store.listProblems().catch(() => [] as Initiative[])).find((x) => x.id === p.id) ?? p;
        m.openProblemDialog({ problem: now, org: problemOrg(now), categories: cats, people, actor: actor(), canEdit: true, onChanged: refresh });
      }),
  };
}

const peopleOf = (a: LtkAction): Who[] => a.assignees.map((x) => ({ whoId: x.whoId, who: x.who }));

export async function problemStateOf(a: LtkAction): Promise<{ under: ActionProblemMark | null; offered: boolean }> {
  const { listProblems } = await import("../store/initiatives");
  const under = problemOfAction(await listProblems(), a.id);
  if (under) return { under: markOf(under, peopleOf(a)), offered: false };
  return { under: null, offered: mayBecomeProblem(a) };
}

/** Where the problem is raised: the organisation of the action's board,
 *  down to its team; for an action with no board, the raiser's own
 *  place. null = neither can be told. */
async function orgFor(a: LtkAction): Promise<{ org: OrgRef; people: Who[]; home: string } | null> {
  const { siteCompanies } = await import("../store/config");
  const companies = await siteCompanies().catch(() => ({}) as Record<string, string>);
  const boardId = homeBoardOf(a.instanceId);
  if (boardId !== "") {
    const { getBoard } = await import("../store/boards");
    const board = await getBoard(boardId).catch(() => null);
    const info = board ? parseMeetingInfo(board.occurrenceSettingsRaw) : null;
    const at = info?.org;
    const site = at?.site || board?.site || "";
    if (site !== "") {
      const people = [...(info?.owner ? [info.owner] : []), ...(info?.participants ?? [])].map((p) => ({ whoId: p.whoId, who: p.who }));
      return { org: orgRef(companies[site] ?? "", site, at?.department ?? board?.department ?? "", at?.area ?? board?.area ?? "", at?.team ?? board?.team ?? ""), people, home: a.instanceId };
    }
  }
  const me = actor();
  if (me.whoId === "") return null;
  const { viewerPerson } = await import("../store/people");
  const seat = await viewerPerson(me.whoId).catch(() => null);
  if (!seat || seat.site === "") return null;
  return { org: orgRef(companies[seat.site] ?? "", seat.site, seat.department, seat.area, seat.area !== "" ? seat.team : ""), people: [], home: a.instanceId };
}

export async function makeProblem(req: { action: LtkAction; onMade: (mark: ActionProblemMark) => void }): Promise<void> {
  const a = req.action;
  const [place, cats, m] = await Promise.all([orgFor(a), categories(), import("./problemDialog")]);
  if (!place) {
    const { promptConfirm } = await import("../prompts");
    await promptConfirm({ title: "There is nowhere to raise this problem", note: "The action is on no board, and your profile has no site. Set your site in Settings, or raise the problem from a meeting’s Problems card.", confirmLabel: "Close", hideCancel: true });
    return;
  }
  // the action's own people first, then the meeting's
  const seen = new Set<string>();
  const people = [...peopleOf(a), ...place.people].filter((p) => p.whoId !== "" && !seen.has(p.whoId) && seen.add(p.whoId));
  m.openProblemDialog({
    org: place.org,
    categories: cats,
    people,
    actor: actor(),
    canEdit: true,
    // its Issue becomes the problem's issue (the action's own words stand in for an empty one)
    prefill: { issue: a.issue.trim() !== "" ? a.issue : a.description, who: peopleOf(a)[0] ?? null },
    firstAction: a.id,
    actionHome: place.home,
    onRaised: (p) => req.onMade(markOf(p, people)),
    onChanged: refresh,
  });
}
