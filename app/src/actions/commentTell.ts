// "Tell the others" about a comment (report 17c, issue review
// 2026-12-08): the comment has just been saved with its action; send it
// by Teams to the people assigned and whoever raised the action, mark
// the comment with who was told, and write that mark through the one
// write path. The rules are commentTellModel.ts.
//
// Loaded on first use (main.ts registers the teller): the sender is the
// documents module's (docs/notify) — reached by a dynamic import, the
// import gate's sanctioned door.

import type { ActionComment, LtkAction } from "../../../shared/schema/actions";
import { homeBoardOf, PRIORITY_KEY_PREFIX } from "../../../shared/schema/actionLinks";
import { appLinkUrl, boardUrl, prioritiesViewUrl } from "../links";
import { currentViewer } from "../runtime";
import { tellFailureWords, tellMessage, tellNames, tellRecipients, TellPerson } from "./commentTellModel";

// the roster, once: the hover names the raiser as soon as it is in hand
let roster: TellPerson[] = [];
let rosterAsked: Promise<TellPerson[]> | null = null;
function loadRoster(): Promise<TellPerson[]> {
  rosterAsked ??= import("../store/people")
    .then((m) => m.listPeople())
    .then((rows) => (roster = rows.map((p) => ({ whoId: p.whoId, who: p.who, email: p.email }))))
    .catch(() => {
      rosterAsked = null; // asked again next time
      return roster;
    });
  return rosterAsked;
}

/** The names for the tick's hover — answered at once from what is in
 *  hand; the roster is fetched behind it. */
export function tellNamesNow(action: LtkAction, writerId: string): string[] {
  void loadRoster();
  return tellNames(action, writerId, roster);
}

const say = async (words: { title: string; note: string }) => {
  const { promptConfirm } = await import("../prompts");
  await promptConfirm({ ...words, hideCancel: true });
};

export async function tellOfComments(req: { action: LtkAction; comments: ActionComment[] }): Promise<void> {
  const me = currentViewer();
  const a = req.action;
  if (!me || me.objectId === "" || req.comments.length === 0) return;
  const people = await loadRoster();
  const { to, missing } = tellRecipients(a, me.objectId, people);
  if (to.length === 0) {
    if (missing.length > 0) await say(tellFailureWords("", missing));
    return;
  }
  const draft = tellMessage(a, req.comments, me.name);
  const home = homeBoardOf(a.instanceId);
  // an action on a priority has no board: the link opens Priorities
  const link = home !== "" ? boardUrl(home) : a.instanceId.startsWith(PRIORITY_KEY_PREFIX) ? prioritiesViewUrl("{}") : appLinkUrl();
  let why = "";
  try {
    const { sendNotifyTeams } = await import("../docs/notify");
    const out = await sendNotifyTeams(to, draft.subject, draft.body, link);
    why = out.error;
  } catch (err) {
    why = err instanceof Error ? err.message : "The message could not be sent.";
  }
  if (why !== "") {
    await say(tellFailureWords(why, []));
    return;
  }
  // the mark: on the comments as the action holds them now (the write
  // may have replaced the array), by id
  const ids = new Set(req.comments.map((c) => c.id ?? ""));
  const told = { who: to.map((r) => r.name), how: "Teams" };
  a.comments = a.comments.map((c) => (c.id !== undefined && ids.has(c.id) ? { ...c, told } : c));
  try {
    const { upsertActions } = await import("../store/actions");
    await upsertActions([a]);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
  } catch (err) {
    console.warn("comment tell: the mark could not be saved", err);
  }
  if (missing.length > 0) await say(tellFailureWords("", missing));
}
