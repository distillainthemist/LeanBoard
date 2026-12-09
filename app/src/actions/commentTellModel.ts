// "Tell the others" about a comment (report 17c, issue review
// 2026-12-08) — the pure half: who gets it, by what address, and what
// the message says. The sending half is commentTell.ts.

import { commentAudience } from "../../../shared/schema/actions";
import type { ActionComment, LtkAction } from "../../../shared/schema/actions";

export interface TellPerson {
  whoId: string;
  who: string;
  email: string;
}

/** The words for someone whose name the app does not hold yet. */
export const THE_RAISER = "the person who raised it";

/** The names a comment by this writer would reach, for the tick's
 *  hover: the assignees by the name the action gives them, the raiser
 *  by the roster's — or in words, until the roster is in hand. */
export function tellNames(a: Pick<LtkAction, "assignees" | "createdBy">, writerId: string, roster: Pick<TellPerson, "whoId" | "who">[]): string[] {
  return commentAudience(a, writerId).map((id) => {
    const assigned = a.assignees.find((x) => x.whoId === id);
    if (assigned && assigned.who !== "") return assigned.who;
    return roster.find((p) => p.whoId === id)?.who ?? THE_RAISER;
  });
}

/** Who the message goes to, and who cannot get one: a person with no
 *  address in the app is named, never dropped in silence. Two people at
 *  one address are one recipient. */
export function tellRecipients(a: Pick<LtkAction, "assignees" | "createdBy">, writerId: string, roster: TellPerson[]): { to: { name: string; email: string }[]; missing: string[] } {
  const to: { name: string; email: string }[] = [];
  const missing: string[] = [];
  for (const id of commentAudience(a, writerId)) {
    const p = roster.find((x) => x.whoId === id);
    const name = a.assignees.find((x) => x.whoId === id)?.who || p?.who || THE_RAISER;
    const email = p?.email ?? "";
    if (email === "") missing.push(name);
    else if (!to.some((r) => r.email.toLowerCase() === email.toLowerCase())) to.push({ name, email });
  }
  return { to, missing };
}

/** The message: who wrote, on what, and the comment itself — several
 *  written in one sitting go as one message, in the order written. */
export function tellMessage(a: Pick<LtkAction, "issue" | "description" | "due">, comments: Pick<ActionComment, "text">[], writer: string): { subject: string; body: string } {
  const what = (a.description !== "" ? a.description : a.issue).trim();
  const short = what.length > 80 ? `${what.slice(0, 77)}…` : what;
  const lines = [`${writer !== "" ? writer : "Someone"} commented on the action${what !== "" ? `: ${what}` : ""}`, ""];
  for (const c of comments) lines.push(c.text.trim());
  lines.push("", a.due !== "" ? `Due ${a.due}.` : "No due date.");
  return { subject: `Comment on: ${short !== "" ? short : "an action"}`, body: lines.join("\n") };
}

/** What the writer reads when the message did not go to everyone. */
export function tellFailureWords(why: string, missing: string[]): { title: string; note: string } {
  if (why !== "") return { title: "The comment is saved, but nobody was told", note: `Teams did not take the message. ${why}` };
  return {
    title: "The comment is saved, but not everyone was told",
    note: `The app holds no address for ${missing.join(", ")}, so ${missing.length === 1 ? "that person was" : "they were"} not told.`,
  };
}
