// The action link (Ben, 2026-12-22). A link that names ONE action by
// its id — `actionUrl` in links.ts, the launch parameter "ltkaction" —
// lands on the route "#/action/<id>", which is this passing screen: it
// reads the action, goes to where the action LIVES (its board, the
// Priorities tab, else the hub) and opens it in the dialog every card
// uses, over that screen.
//
// Why the link carries the id alone, and not the board beside it: a
// message is read days after it was sent, and an action moves (a
// relink, an admin's move to another initiative). The action knows
// where it lives now.
//
// What a person may see is the store's rule, not this file's:
// `actionsByIds` leaves out a confidential action the viewer is not
// party to, and an id that names nothing is simply not answered. The
// two read the same here on purpose — saying "it is confidential"
// would tell a stranger that it exists.

import { homeBoardOf, PRIORITY_KEY_PREFIX } from "../../../shared/schema/actionLinks";
import { boardHash } from "../links";
import { showLoading } from "../loading";

/** Where an action lives, as a route: its board at the latest meeting,
 *  the Priorities tab for an action on a priority, else the hub (a
 *  personal action, and the legacy keys that name no board). Pure. */
export function homeHashOf(instanceId: string): string {
  const board = homeBoardOf(instanceId);
  if (board !== "") return boardHash(board);
  return instanceId.startsWith(PRIORITY_KEY_PREFIX) ? "#/priorities" : "#/";
}

/** Leave the passing route WITHOUT a history entry, so Back from the
 *  action's home does not walk into the link again and reopen it. */
function go(hash: string): void {
  window.location.replace(hash);
}

export function mountActionLink(parent: HTMLElement, actionId: string): () => void {
  let dead = false;
  // spinner only: the screen is on show for a moment
  const stopLoading = showLoading(parent, false, true);
  void (async () => {
    const { promptConfirm } = await import("../prompts");
    let found: import("../../../shared/schema/actions").LtkAction | null;
    try {
      const { actionsByIds } = await import("../store/actions");
      found = (await actionsByIds([actionId]))[0] ?? null;
    } catch (err) {
      console.warn("action link: the action could not be read", err);
      if (dead) return;
      stopLoading();
      go("#/");
      void promptConfirm({ title: "The action could not be read", note: "Check your connection, then open the link again.", hideCancel: true });
      return;
    }
    if (dead) return;
    stopLoading();
    if (found === null) {
      go("#/");
      void promptConfirm({ title: "This action is not available", note: "It may be confidential, or the link may be for another LeanBoard.", hideCancel: true });
      return;
    }
    const action = found;
    go(homeHashOf(action.instanceId));
    const { openActionEditor } = await import("./quickAdd");
    // the people offered up front are the ones already on it; everyone
    // else is behind the search
    const near = [...action.assignees, ...(action.supporters ?? [])].filter((p) => p.whoId !== "").map((p) => ({ whoId: p.whoId, who: p.who }));
    await openActionEditor(action, near, () => undefined);
  })();
  return () => {
    dead = true;
    stopLoading();
  };
}
