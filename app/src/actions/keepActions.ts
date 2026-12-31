// Saving an action a dialog has just handed over (2026-12-31). The dialog
// closes as Save is pressed, so a write that is refused has nothing left
// on the screen to say so: an action raised from the top bar on a poor
// connection was gone, and the person believed it raised. Every such road
// saves through here: refused, it is named in the "Not saved" bar, and
// "Try again" saves it as it then stands.

import type { LtkAction } from "../../../shared/schema/actions";
import { guardSave } from "../prompts";
import { upsertActions } from "../store/actions";
import { track } from "../store/inflight";

/** `after` runs each time the write has landed, at a second try too.
 *  Resolves true when it was saved. */
export function keepActions(actions: LtkAction[], after?: () => unknown, boardId?: string): Promise<boolean> {
  const words = (actions[0]?.description || actions[0]?.issue || "the action").slice(0, 60);
  const send = () =>
    track(upsertActions(actions, boardId)).then(() => {
      window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
      // it IS saved: what a screen does next is no part of that
      void (async () => after?.())().catch((err: unknown) => console.warn("after an action was saved", err));
    });
  return guardSave(`action|${actions.map((a) => a.id).join(",")}`, actions.length > 1 ? `${actions.length} actions` : `“${words}”`, send(), send);
}
