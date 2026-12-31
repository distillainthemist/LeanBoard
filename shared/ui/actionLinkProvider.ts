// Where the action dialog learns what an action may be linked to. The
// host registers ONE provider at boot (the app: rituals and initiatives
// the viewer may see); every dialog — a card's, the hub's, quick add's —
// reads it, so no control needs the list handed to it. No provider (a
// standalone control): the dialog shows no link field. Tiny on purpose —
// the shell imports it without pulling the dialog in.

import type { ActionComment, LtkAction } from "../schema/actions";
import { LinkTarget } from "../schema/actionLinks";
import type { EndorseContext } from "../schema/actionEndorsement";
import type { RescheduleSettings } from "../schema/reschedule";

export interface ActionLinkContext {
  targets: LinkTarget[];
  /** The viewer — an unlinked action returns to their personal channel. */
  personalWho: string;
  /** The board on screen, null off the boards. */
  openBoardId: string | null;
  /** The card on screen as an instance key ("board:card"), "" when none —
   *  the home of an action raised there that carries no key yet. */
  openHome: string;
  /** The open board's title, so the chip can NAME an initiative the
   *  viewer's list does not carry (action-link-review-2026-10-30). */
  openBoardTitle?: string;
  /** Name a home the list does not carry, from its key alone — a
   *  PRIORITY (2026-11-18): the list holds rituals and initiatives, and
   *  an action raised on a priority is named by one row read on demand. */
  resolve?: (instanceId: string) => Promise<LinkTarget | null>;
}

let provider: (() => Promise<ActionLinkContext>) | null = null;

export function setActionLinkProvider(p: (() => Promise<ActionLinkContext>) | null): void {
  provider = p;
}

export function actionLinkProvider(): (() => Promise<ActionLinkContext>) | null {
  return provider;
}

/** Fired after a save that moved an action to another home — the host
 *  showing the list it left refreshes. */
export const ACTION_MOVED_EVENT = "ltk-action-moved";

/** Who is using the app — the author of a comment written in the action
 *  dialog. The host registers it once; a standalone control passes
 *  `viewer` to the dialog instead, or comments are read-only there. */
let viewerProvider: (() => { whoId: string; who: string } | null) | null = null;

export function setActionViewerProvider(p: (() => { whoId: string; who: string } | null) | null): void {
  viewerProvider = p;
}

export function actionViewer(): { whoId: string; who: string } | null {
  try {
    return viewerProvider ? viewerProvider() : null;
  } catch {
    return null;
  }
}

/** Does closing this action need an endorsement, and may the viewer give
 *  it? Answered at once from what the host already knows (null = not on
 *  an initiative, or not known yet — the store applies the rule again at
 *  the write, so nothing slips through). */
let endorsementLookup: ((a: { initiativeId?: string; instanceId: string }) => EndorseContext | null) | null = null;

export function setEndorsementLookup(f: ((a: { initiativeId?: string; instanceId: string }) => EndorseContext | null) | null): void {
  endorsementLookup = f;
}

export function endorsementFor(a: { initiativeId?: string; instanceId: string }): EndorseContext | null {
  try {
    return endorsementLookup ? endorsementLookup(a) : null;
  } catch {
    return null;
  }
}

/** Due-date moves: which actions ask for a reason, and the reasons
 *  offered. The host registers the organisation's settings; null = no
 *  host (a standalone control) or a failed read — the asker falls back
 *  to the defaults (`currentRescheduleSettings` in reschedulePrompt.ts;
 *  the registry stays type-only so the shell carries no rule code). */
let rescheduleProvider: (() => Promise<RescheduleSettings>) | null = null;

export function setRescheduleProvider(p: (() => Promise<RescheduleSettings>) | null): void {
  rescheduleProvider = p;
}

export async function hostRescheduleSettings(): Promise<RescheduleSettings | null> {
  try {
    return rescheduleProvider ? await rescheduleProvider() : null;
  } catch {
    return null;
  }
}

/** Adding someone from the directory while assigning an action (issue
 *  12, 2026-11-16). The host registers the road — and decides who is
 *  offered it (admins); null = not offered to this viewer, or no host. */
export interface ActionDirectoryRoad {
  search: (q: string) => Promise<{ objectId: string; displayName: string; mail: string }[]>;
  add: (hit: { objectId: string; displayName: string; mail: string }) => Promise<{ whoId: string; who: string }>;
}
let directoryProvider: (() => Promise<ActionDirectoryRoad | null>) | null = null;

export function setActionDirectoryProvider(p: (() => Promise<ActionDirectoryRoad | null>) | null): void {
  directoryProvider = p;
}

export async function actionDirectory(): Promise<ActionDirectoryRoad | null> {
  try {
    return directoryProvider ? await directoryProvider() : null;
  } catch {
    return null;
  }
}

/** A leader's team, for a shared action (issue 10, 2026-11-17): the
 *  people who report to someone — directly, or all the way down — read
 *  from the directory. Only people ALREADY in the app come back as
 *  assignable; the rest are named so the raiser can ask an admin to add
 *  them (adding from the directory stays an admin's act). null = no
 *  host. */
export interface ActionTeamResult {
  people: { whoId: string; who: string }[];
  /** Names in the reporting line who are not in the app. */
  skipped: string[];
  /** The walk stopped at its cap, or a branch could not be read. */
  partial: boolean;
}
export interface ActionTeamRoad {
  /** The leader's direct reports (1), or those and THEIR direct reports
   *  (2) — never further down (Ben, 2026-11-18). */
  reports: (leaderWhoId: string, levels: 1 | 2) => Promise<ActionTeamResult>;
}
let teamProvider: (() => Promise<ActionTeamRoad | null>) | null = null;

export function setActionTeamProvider(p: (() => Promise<ActionTeamRoad | null>) | null): void {
  teamProvider = p;
}

export async function actionTeam(): Promise<ActionTeamRoad | null> {
  try {
    return teamProvider ? await teamProvider() : null;
  } catch {
    return null;
  }
}

/** "Message about this action" (issue 6, 2026-11-17): the host opens its
 *  notify panel — recipients, an editable message, Teams or email. The
 *  dialog is shared with the controls and must not import the host's
 *  messaging code; it asks for this instead. `onSent` hands back one
 *  line for the action's comment trail. null = no host. */
export interface ActionMessageRequest {
  host: HTMLElement;
  /** The action as it is STORED (the dialog has not written its edits). */
  action: LtkAction;
  /** A message went: the comment the host recorded on the action. */
  onSent: (comment: ActionComment) => void;
}
let messageProvider: ((req: ActionMessageRequest) => void) | null = null;

export function setActionMessageProvider(p: ((req: ActionMessageRequest) => void) | null): void {
  messageProvider = p;
}

export function actionMessenger(): ((req: ActionMessageRequest) => void) | null {
  return messageProvider;
}

/** "Tell the others" beside the comment box (report 17c, issue review
 *  2026-12-08): the host sends a comment, once it is saved, to the
 *  people on the action. As with the message panel, the dialog must not
 *  import the host's messaging code; it asks for this. null = no host:
 *  no tick. */
export interface CommentTeller {
  /** The names a comment by this writer would reach — for the tick's
   *  hover. Empty: nobody but the writer, and the tick is not offered. */
  names: (action: LtkAction, writerId: string) => string[];
  /** Send these comments — the action has just been saved with them.
   *  The host marks each one with who was told and writes the action. */
  tell: (req: { action: LtkAction; comments: ActionComment[] }) => void;
}
let commentTeller: CommentTeller | null = null;

export function setActionCommentTeller(t: CommentTeller | null): void {
  commentTeller = t;
}

export function actionCommentTeller(): CommentTeller | null {
  return commentTeller;
}

/** An action's attachments & links (issue 5, 2026-11-17): the host
 *  mounts its list into `host` — the dialog only gives it room. Returns
 *  a teardown. null = no host. */
export type ActionAttachmentsMount = (host: HTMLElement, action: LtkAction, onCount?: (n: number) => void) => () => void;
let attachmentsProvider: ActionAttachmentsMount | null = null;

export function setActionAttachmentsProvider(p: ActionAttachmentsMount | null): void {
  attachmentsProvider = p;
}

export function actionAttachments(): ActionAttachmentsMount | null {
  return attachmentsProvider;
}

/** An action and the PROBLEM ladder (cards proposal 2026-12-15, piece
 *  3): an action that did not resolve its issue is made a problem, and
 *  stays as that problem's first containment action. The dialog is
 *  shared with the controls and must not import the host's problems
 *  code; it asks for this instead. null = no host: nothing is offered.
 *
 *  "Make this a problem…" stands in the ⋮ menu, APART from "⚑ Flag for
 *  support" in the title row: the flag asks the level above for help
 *  with this action; a problem says the issue needs a plan (walk item 6). */
export interface ActionProblemMark {
  /** "P-0142" */
  label: string;
  /** The problem's issue, for the hover. */
  title: string;
  open: () => void;
}
export interface ActionProblemRoad {
  /** For a SAVED action: the problem it is under (shown as a mark that
   *  opens it), or whether it may be made one. */
  state: (action: LtkAction) => Promise<{ under: ActionProblemMark | null; offered: boolean }>;
  /** Open the problem's dialog, filled from the action. `onMade` runs
   *  once the problem exists; a cancel makes nothing and calls nothing. */
  make: (req: { action: LtkAction; onMade: (mark: ActionProblemMark) => void }) => void;
}
let problemRoad: ActionProblemRoad | null = null;

export function setActionProblemRoad(r: ActionProblemRoad | null): void {
  problemRoad = r;
}

export function actionProblemRoad(): ActionProblemRoad | null {
  return problemRoad;
}

/** Fired when the endorsement rule changed an action at the write (a
 *  closing road that could not apply it itself) — open lists refresh. */
export const ACTION_RULED_EVENT = "ltk-action-ruled";

/** Fired when the write of an action has LANDED; its detail is the action
 *  as it was written. What tells a person that something is done waits for
 *  it (2026-12-31: "Completed." stood over a save that was refused). */
export const ACTION_SAVED_EVENT = "ltk-action-saved";

/** The day of the open ritual's next planned meeting (yyyy-mm-dd), "" on
 *  any other screen: the "Next meeting" quick due date (Ben, 2026-12-29). */
let nextMeetingProvider: (() => Promise<string>) | null = null;

export function setNextMeetingProvider(p: (() => Promise<string>) | null): void {
  nextMeetingProvider = p;
}

export async function nextMeetingDay(): Promise<string> {
  try {
    return nextMeetingProvider ? await nextMeetingProvider() : "";
  } catch {
    return "";
  }
}
