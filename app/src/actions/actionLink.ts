// The action link (Ben, 2026-12-22). A link that names ONE action by
// its id (`actionUrl` in links.ts, the launch parameter "ltkaction")
// lands on the hub, as every launch link does; the hub's mount hands
// the id here. This reads the action, goes to where the action LIVES
// (its board, the Priorities tab, else it stays on the hub) and opens
// it in the dialog every card uses, over that screen.
//
// Why the link carries the id alone, and not the board beside it: a
// message is read days after it was sent, and an action moves (a
// relink, an admin's move to another initiative). The action knows
// where it lives now.
//
// What a person may see is the store's rule, not this file's:
// `actionsByIds` leaves out a confidential action the viewer is not
// party to, and an id that names nothing is simply not answered. The
// two read the same here on purpose: saying "it is confidential"
// would tell a stranger that it exists.
//
// Not a route of its own: a route's branch lives in main.ts, the
// startup chunk, which a link opened a few times a week must not
// weigh on (the first build of this did, and broke the chunk ceiling).

import { homeBoardOf, PRIORITY_KEY_PREFIX } from "../../../shared/schema/actionLinks";
import { boardHash, STARTED } from "../links";

/** Where an action lives, as a route: its board at the meeting
 *  `openingMeeting` gives (never one to start: the action's dialog opens
 *  over it), the Priorities tab for an action on a priority, else the hub (a
 *  personal action, and the legacy keys that name no board). Pure. */
export function homeHashOf(instanceId: string): string {
  const board = homeBoardOf(instanceId);
  if (board !== "") return boardHash(board, STARTED);
  return instanceId.startsWith(PRIORITY_KEY_PREFIX) ? "#/priorities" : "#/";
}

let opening = "";

/** Open the action a link named. One at a time: a second call for the
 *  same id while the first is still reading does nothing. */
export async function openLinkedAction(actionId: string): Promise<void> {
  if (actionId === "" || opening === actionId) return;
  opening = actionId;
  const { promptConfirm, progressNote } = await import("../prompts");
  const wait = progressNote("Opening the action…");
  try {
    let found: import("../../../shared/schema/actions").LtkAction | null;
    try {
      const { actionsByIds } = await import("../store/actions");
      found = (await actionsByIds([actionId]))[0] ?? null;
    } catch (err) {
      console.warn("action link: the action could not be read", err);
      wait.close();
      void promptConfirm({ title: "The action could not be read", note: "Check your connection, then open the link again.", hideCancel: true });
      return;
    }
    wait.close();
    if (found === null) {
      void promptConfirm({ title: "This action is not available", note: "It may be confidential, or the link may be for another LeanBoard.", hideCancel: true });
      return;
    }
    const action = found;
    const home = homeHashOf(action.instanceId);
    if ((window.location.hash || "#/") !== home) window.location.hash = home;
    const { openActionEditor } = await import("./quickAdd");
    // the people offered up front are the ones already on it; everyone
    // else is behind the search
    const near = [...action.assignees, ...(action.supporters ?? [])].filter((p) => p.whoId !== "").map((p) => ({ whoId: p.whoId, who: p.who }));
    await openActionEditor(action, near, () => undefined);
  } finally {
    wait.close();
    opening = "";
  }
}
