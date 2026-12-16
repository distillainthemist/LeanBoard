// A message's THREAD (cards proposal 2026-12-15, piece 4, stage D; walk
// item 7): questions and feedback in one place. An entry is a MARK —
// `question`, `feedback` or `answer` — written from an organisation's
// board, with its words in `detail.text`. A question is OPEN until it
// has an answer; an answer is a reply to that question (`detail.replyTo`,
// the question's mark), one level deep. A note given with a sign-off is
// feedback (`detail.signoff`).
//
// EVERYONE the message reached sees everything (Ben's choice 1). The
// thread OPENS on "this branch" — what was written at this
// organisation, above it, or beneath it — with a switch for everyone.
// Visibility is app-level.
//
// An entry is its WRITER's (Ben, stage D walk, 2026-12-16): the person
// who wrote it may edit it and delete it; anyone on the board of the
// organisation that wrote the MESSAGE may delete it too, and nobody
// rewrites another person's words. A question that has an answer can no
// longer be edited — the answer would be replying to something else —
// only deleted, and its answers go with it. An edited entry says so.
//
// Pure: no DOM, no store.

import { isDescendant, OrgRef, sameOrg } from "../../../shared/schema/orgAddress";
import type { MessageMark } from "./marks";
import type { Who } from "./model";

export interface ThreadEntry {
  /** The mark's row: what an answer replies to. */
  id: string;
  kind: "question" | "feedback";
  text: string;
  by: Who;
  /** The organisation whose board it was written from. */
  org: OrgRef;
  at: string;
  /** Given with a sign-off. */
  signoff: boolean;
  /** Its words were changed after it was written. */
  edited: boolean;
  /** A question's answers, oldest first. */
  answers: ThreadAnswer[];
}

export interface ThreadAnswer {
  id: string;
  text: string;
  by: Who;
  org: OrgRef;
  at: string;
  edited: boolean;
}

export const MAX_ENTRY = 2000;
export const cleanEntry = (v: string): string => v.replace(/\r\n/g, "\n").trim().slice(0, MAX_ENTRY);
const textOf = (k: MessageMark): string => (typeof k.detail.text === "string" ? k.detail.text.trim() : "");
const wasEdited = (k: MessageMark): boolean => typeof k.detail.edited === "string" && k.detail.edited !== "";

/** Did this person write it? By id, or by name where an entry has none. */
export const wroteIt = (by: Who, actor: Who): boolean => (by.whoId !== "" ? by.whoId === actor.whoId : by.who !== "" && by.who === actor.who);

/** May its words be changed? Its writer's alone — and a question's only
 *  until it has an answer. */
export const mayEditEntry = (e: { by: Who; answers?: ThreadAnswer[] }, actor: Who): boolean => wroteIt(e.by, actor) && (e.answers ?? []).length === 0;

/** May it be deleted? By its writer, or from the board of the
 *  organisation that wrote the message. */
export const mayDeleteEntry = (e: { by: Who }, actor: Who, here: OrgRef, messageOrg: OrgRef): boolean => wroteIt(e.by, actor) || sameOrg(here, messageOrg);

/** A message's thread: questions (each with its answers) and feedback,
 *  newest first. An answer to a question that is not there is dropped. */
export function threadOf(messageId: string, marks: MessageMark[]): ThreadEntry[] {
  const mine = marks.filter((k) => k.messageId === messageId && textOf(k) !== "");
  const out: ThreadEntry[] = mine
    .filter((k) => k.kind === "question" || k.kind === "feedback")
    .map((k) => ({ id: k.rowId, kind: k.kind as "question" | "feedback", text: textOf(k), by: k.by, org: k.org, at: k.at, signoff: k.detail.signoff === true, edited: wasEdited(k), answers: [] }));
  const byId = new Map(out.map((e) => [e.id, e]));
  for (const k of mine) {
    if (k.kind !== "answer") continue;
    const q = byId.get(typeof k.detail.replyTo === "string" ? k.detail.replyTo : "");
    if (q && q.kind === "question") q.answers.push({ id: k.rowId, text: textOf(k), by: k.by, org: k.org, at: k.at, edited: wasEdited(k) });
  }
  for (const e of out) e.answers.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** A question nobody has answered. */
export const isOpenQuestion = (e: ThreadEntry): boolean => e.kind === "question" && e.answers.length === 0;

/** Is an organisation in `here`'s BRANCH: `here` itself, anything above
 *  it, or anything beneath it? */
export const inBranch = (org: OrgRef, here: OrgRef): boolean => sameOrg(org, here) || isDescendant(org, here) || isDescendant(here, org);

/** The entries of `here`'s branch: written there, above or beneath —
 *  and any question one of its own answered, wherever it was asked. */
export function branchOf(entries: ThreadEntry[], here: OrgRef): ThreadEntry[] {
  return entries.filter((e) => inBranch(e.org, here) || e.answers.some((a) => inBranch(a.org, here)));
}

/** What a card's row says of a message's thread at `here`: its open
 *  questions and its feedback, in this branch. The organisation that
 *  wrote the message has everything beneath it, so it counts it all. */
export function threadCounts(entries: ThreadEntry[], here: OrgRef): { open: number; feedback: number } {
  const mine = branchOf(entries, here);
  return { open: mine.filter(isOpenQuestion).length, feedback: mine.filter((e) => e.kind === "feedback").length };
}

/** A change of the message's WORDS, as the thread records it (walk item
 *  8): who, when, and whether the sign-offs were asked for again. */
export interface WordsChange {
  id: string;
  by: Who;
  at: string;
  /** The sign-offs were asked for again; false = they were kept (or
   *  there were none). */
  asked: boolean;
  /** How many stood when it was changed. */
  signed: number;
}

export function changesOf(messageId: string, marks: MessageMark[]): WordsChange[] {
  return marks
    .filter((k) => k.messageId === messageId && k.kind === "changed")
    .map((k) => ({ id: k.rowId, by: k.by, at: k.at, asked: k.detail.asked === true, signed: typeof k.detail.signed === "number" ? k.detail.signed : 0 }))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** "Ben changed the words · 4 sign-offs asked for again". */
export function changeWords(c: WordsChange): string {
  const who = c.by.who || "Someone";
  if (c.signed === 0) return `${who} changed the words`;
  const n = `${c.signed} ${c.signed === 1 ? "sign-off" : "sign-offs"}`;
  return `${who} changed the words · ${n} ${c.asked ? "asked for again" : "kept"}`;
}
