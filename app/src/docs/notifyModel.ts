// Notifications (N2) — the PURE half: who the next step is and what a
// polite message says (docs/leanboard-notifications-plan.md). No
// connector imports here — the screen derives a plan for every command
// it opens, and only the send click loads transport bytes.

import { isSelf } from "../identity";
import { LifecycleCommandKey, LifecycleStage } from "./model";

export interface NotifyRecipient {
  name: string;
  email: string;
}

/** What a command dialog needs to offer the notify panel. */
export interface NotifyContext {
  recipients: NotifyRecipient[];
  /** Email subject / card title. */
  subject: string;
  /** Prefilled, editable body — the typed reason is appended by the
   *  dialog, which is the only party that has it. */
  message: string;
  /** The WORK link (N1): full app, overlay open, commands live. */
  link: string;
}

export interface NotifyRoles {
  owners: NotifyRecipient[];
  approvers: NotifyRecipient[];
  reviewers: NotifyRecipient[];
  editors: NotifyRecipient[];
}

/** Self-filtered (the actor is never their own recipient), deduped by
 *  email, empty-email entries dropped — the CreateChat lesson: the
 *  connector seats the caller itself. */
const people = (myEmail: string, ...groups: NotifyRecipient[][]): NotifyRecipient[] => {
  const me = myEmail.trim().toLowerCase();
  const seen = new Set<string>();
  const out: NotifyRecipient[] = [];
  for (const g of groups) {
    for (const p of g) {
      const email = p.email.trim().toLowerCase();
      // never the sender, by whichever address they are known (identity.ts)
      if (email === "" || isSelf(email, me) || seen.has(email)) continue;
      seen.add(email);
      out.push({ name: p.name !== "" ? p.name : p.email, email: p.email.trim() });
    }
  }
  return out;
};

/** Who a message may go to: never the person sending it (Teams seats
 *  the caller in the chat itself — naming them again is refused as
 *  "Duplicate chat members"), nobody twice, nobody without an address.
 *  The plans filter the actor already; people ADDED in a dialog did not
 *  pass through them (Ben, 2026-11-26: he added himself as a reviewer
 *  and the reviewers' card was refused). */
export function withoutSelf(recipients: NotifyRecipient[], myEmail: string): NotifyRecipient[] {
  return people(myEmail, recipients);
}

/** What Teams said when it refused, in words a sender can act on
 *  (issue review 2026-11-29: the raw reply was shown — a line of
 *  brackets, codes and request ids). The reply's own message is kept,
 *  shortened and without its wrapping, only where nothing better is
 *  known. Pure. */
export function teamsFailureWords(raw: string): string {
  const text = (raw ?? "").trim();
  // the reply is usually JSON wrapped in more text: take its message
  const inner = text.match(/"message"\s*:\s*"((?:\\.|[^"\\])*)"/);
  let msg = inner ? inner[1] : text;
  try {
    // the captured text is a JSON string's body: read its escapes
    msg = JSON.parse(`"${msg}"`) as string;
  } catch {
    /* not an escaped string: as it came */
  }
  msg = msg
    .replace(/\\u0027/g, "'")
    .replace(/[{}"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/user@odata\.bind/i.test(text)) return "Teams could not find one of the people by the address LeanBoard holds for them. Send by email instead.";
  if (/duplicate chat members/i.test(text)) return "Teams does not open a chat with yourself.";
  if (/\b429\b|too many requests|throttl/i.test(text)) return "Teams is busy. Wait a minute and send again, or send by email.";
  if (/\b40[13]\b|forbidden|unauthori[sz]ed|insufficient|not allowed/i.test(text)) return "Teams did not let your account send this. Send by email instead.";
  return `Teams did not accept it${msg !== "" ? ` (${msg.slice(0, 140)})` : ""}. Send by email instead.`;
}

/** The line a sender reads when a chat could not be opened: the people
 *  Teams could not find are NAMED when they are known. Pure. */
export function chatFailureWords(raw: string, notFound: string[]): string {
  const names = notFound.map((n) => n.trim()).filter((n) => n !== "");
  if (names.length === 0) return teamsFailureWords(raw);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Teams could not find ${list}. Send by email instead.`;
}

/** A HAND-OVER: the step passes the document to someone who now has
 *  work to do. From 2026-11-26 its Teams card was sent as the step
 *  landed (reports 15 and 18 — a review nobody heard of, a reviewer
 *  never told). SINCE 2026-12-18 NOTHING IS SENT BY ITSELF (Ben, issue
 *  review 2026-12-17, issue 17: "the default/design should never be to
 *  auto-message"): a hand-over's panel must be ANSWERED instead — Send
 *  on Teams, Send by email, or "Don't tell them" — which keeps what the
 *  earlier decision was for. The final Approve's courtesy note and the
 *  Supersede / Obsolete / Reinstate notices are NOT hand-overs: nobody
 *  waits on them, and they are offered and free to be left. */
export function handsOver(commandKey: LifecycleCommandKey, to: LifecycleStage): boolean {
  if (commandKey === "submitReview" || commandKey === "reviewComplete" || commandKey === "submitApproval" || commandKey === "requestRevision") return true;
  return commandKey === "approve" && to === "inOwnerApproval";
}

/** What a hand-over's panel says when the person chooses "Don't tell
 *  them" (issue review 2026-12-17, issue 17). A review or an approval
 *  is listed in that person's Document tasks whether or not a message
 *  goes, and the words say so; the other hand-overs have no such list
 *  to point at. */
export function notToldWords(commandKey: LifecycleCommandKey, to: LifecycleStage): string {
  const inTasks = commandKey === "submitReview" || commandKey === "submitApproval" || (commandKey === "approve" && to === "inOwnerApproval");
  return inTasks ? "Nobody was told. It is in their Document tasks." : "Nobody was told.";
}

/**
 * The notify plan for a completed lifecycle step — recipients are the
 * NEXT actor(s), the message says what just happened and what they
 * need to do. Null = no derivable next actor, and the dialog shows no
 * panel at all (Ben's intent: an option, never a chore). A hand-over
 * always has a plan, even with nobody in it yet: the dialog may add
 * people (reviewers picked at submit), and "nobody else to tell" is
 * said, not left to be guessed.
 */
export function notifyPlanFor(opts: {
  commandKey: LifecycleCommandKey;
  /** The command's RESOLVED target stage (submit-for-approval lands on
   *  the approvers' stage or the owner's — the screen already knows). */
  to: LifecycleStage;
  docName: string;
  actorName: string;
  roles: NotifyRoles;
  myEmail: string;
  link: string;
}): NotifyContext | null {
  const { commandKey, to, docName, actorName, roles, myEmail, link } = opts;
  const plan = (
    recipients: NotifyRecipient[],
    subject: string,
    message: string
  ): NotifyContext | null =>
    recipients.length === 0 && !handsOver(commandKey, to) ? null : { recipients, subject, message, link };
  const who = actorName !== "" ? actorName : "A colleague";
  switch (commandKey) {
    case "submitReview":
      return plan(
        people(myEmail, roles.reviewers),
        `Review requested — ${docName}`,
        `Hi — ${who} has submitted “${docName}” for review in LeanBoard. ` +
          `Please review it when you have a moment.`
      );
    case "reviewComplete":
      // the owner hears that a review is in (issue 4); the submitter
      // is the owner more often than not
      return plan(
        people(myEmail, roles.owners),
        `Review complete — ${docName}`,
        `Hi — ${who} has completed their review of “${docName}” in LeanBoard.`
      );
    case "submitApproval":
      return to === "inOwnerApproval"
        ? plan(
            people(myEmail, roles.owners),
            `Approval needed — ${docName}`,
            `Hi — ${who} has submitted “${docName}” for approval in LeanBoard. ` +
              `As the document owner, your approval is the final step.`
          )
        : plan(
            people(myEmail, roles.approvers),
            `Approval requested — ${docName}`,
            `Hi — ${who} has submitted “${docName}” for approval in LeanBoard. ` +
              `Please review and approve it when you have a moment.`
          );
    case "approve":
      return to === "inOwnerApproval"
        ? plan(
            people(myEmail, roles.owners),
            `Endorsed — ${docName} awaits your final approval`,
            `Hi — ${who} has endorsed “${docName}” in LeanBoard. ` +
              `As the document owner, your approval is the last step.`
          )
        : // the final approve: a courtesy close-the-loop to everyone
          // who took part — no action needed, and the plan says so
          plan(
            people(myEmail, roles.reviewers, roles.approvers),
            `Approved — ${docName}`,
            `Hi — “${docName}” has been approved and published in LeanBoard. ` +
              `No action needed — thank you for your part in the review.`
          );
    case "requestRevision":
      return plan(
        people(myEmail, roles.owners, roles.editors),
        `Revision requested — ${docName}`,
        `Hi — ${who} has requested a revision of “${docName}” in LeanBoard, ` +
          `so it has returned to draft. Please pick it up when you can.`
      );
    case "markSuperseded":
    case "markObsolete":
    case "reinstate": {
      const label =
        commandKey === "markSuperseded"
          ? "marked as superseded"
          : commandKey === "markObsolete"
            ? "marked as obsolete"
            : "reinstated";
      // usually the owner acts and the self-filter empties this — the
      // panel only appears when a controller retires on their behalf
      return plan(
        people(myEmail, roles.owners),
        `${docName} — ${label}`,
        `Hi — ${who} has ${label.replace(" as", "")} “${docName}” in LeanBoard.`
      );
    }
    default:
      return null; // revise and anything new: no next actor to derive
  }
}

/**
 * The notify plan for the 5G access-request moments (N3): a submitted
 * request tells the owners, a decision tells the requester. Same rules
 * as the lifecycle plans — self-filtered, deduped, null when empty.
 */
export function accessRequestPlan(opts: {
  kind: "requested" | "granted" | "declined";
  docName: string;
  actorName: string;
  /** Owners for "requested"; the requester for a decision. */
  targets: NotifyRecipient[];
  myEmail: string;
  link: string;
}): NotifyContext | null {
  const { kind, docName, actorName, targets, myEmail, link } = opts;
  const recipients = people(myEmail, targets);
  if (recipients.length === 0) return null;
  const who = actorName !== "" ? actorName : "A colleague";
  switch (kind) {
    case "requested":
      return {
        recipients,
        subject: `Edit access requested — ${docName}`,
        message:
          `Hi — ${who} has asked for edit access to “${docName}” in LeanBoard. ` +
          `Please approve or decline it from My tasks when you have a moment.`,
        link,
      };
    case "granted":
      return {
        recipients,
        subject: `Edit access granted — ${docName}`,
        message:
          `Hi — ${who} has granted you edit access to “${docName}” in LeanBoard. ` +
          `You can start the revision now.`,
        link,
      };
    case "declined":
      return {
        recipients,
        subject: `Edit access declined — ${docName}`,
        message: `Hi — ${who} has declined your edit-access request for “${docName}” in LeanBoard.`,
        link,
      };
  }
}

/** A group chat's topic as Graph accepts it. Graph REFUSES A COLON
 *  ("Chat topic contains invalid Character: ':'") — and every subject
 *  the app writes has one ("Flagged for review: <name>"), so every
 *  message to two or more people failed (2026-11-23, the UAT re-run).
 *  The 2026-10-26 fix read the same error as being about the
 *  apostrophe: the apostrophes in it are only the quotes around the
 *  colon. So: a colon becomes a dash; quotes, markup and the other
 *  characters Teams refuses in a name go; one line, short. The card
 *  itself keeps the full subject. */
export function chatTopic(subject: string): string {
  return subject
    .replace(/\s*[:：]\s*/g, " – ")
    .replace(/[“”"'‘’`]/g, "")
    .replace(/[<>&#%\\|*?~{}]/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[–\s]+|[–\s]+$/g, "")
    .slice(0, 100)
    .trim();
}

// ---- message rendering --------------------------------------------------

export const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** The email body: the (possibly edited) text as paragraphs, then the
 *  work link — plain HTML, no card (Outlook actionable messages need
 *  per-sender registration with Microsoft; not worth the yoke). */
export function notifyEmailHtml(message: string, link: string, quote?: NotifyQuote): string {
  const paras = message
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const quoted = quote && quote.text.trim() !== "" ? `<p><b>${escapeHtml(quote.label)}</b></p><blockquote>${escapeHtml(quote.text).replace(/\n/g, "<br>")}</blockquote>` : "";
  return `${paras}${quoted}<p><a href="${escapeHtml(link)}">Open the document in LeanBoard</a></p>`;
}

/** Something of the recipient's own quoted under the message — the
 *  report a reply is about (Ben, 2026-10-12: "include their description
 *  of the problem in the Teams card"). */
export interface NotifyQuote {
  label: string;
  text: string;
}

/** The Teams fallback body when the card is refused: same content as
 *  the email, minus nothing — a link in a chat message is still a link. */
export const notifyChatHtml = notifyEmailHtml;

/** The Adaptive Card (Ben, 2026-08-08): title + message + an Open
 *  button. Schema 1.2 — the floor every Teams client renders. */
export function notifyCard(subject: string, message: string, link: string, quote?: NotifyQuote): object {
  const quoted =
    quote && quote.text.trim() !== ""
      ? [
          {
            type: "Container",
            style: "emphasis",
            spacing: "Medium",
            items: [
              { type: "TextBlock", text: quote.label, weight: "Bolder", size: "Small", isSubtle: true, wrap: true },
              { type: "TextBlock", text: quote.text.slice(0, 1500), wrap: true, isSubtle: true },
            ],
          },
        ]
      : [];
  return {
    type: "AdaptiveCard",
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    version: "1.2",
    body: [
      { type: "TextBlock", text: subject, weight: "Bolder", size: "Medium", wrap: true },
      { type: "TextBlock", text: message, wrap: true },
      ...quoted,
    ],
    actions: [{ type: "Action.OpenUrl", title: "Open in LeanBoard", url: link }],
  };
}
