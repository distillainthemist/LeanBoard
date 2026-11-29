// Notifications (N2) — the TRANSPORT half. Statically imports the
// generated connector services (docs-only per the import gate), and is
// itself only ever loaded by dynamic import from a send click — the
// ~70 kB of generated wrappers stay out of every chunk until someone
// actually notifies.
//
// Everything here sends AS THE ACTING USER — honest provenance, and
// the recipient can simply reply. Measured rules (probe, 2026-08-07):
// CreateChat members = the OTHER participants only (the connector
// seats the caller itself; including yourself is refused as "Duplicate
// chat members").

import { Office365OutlookService } from "../generated/services/Office365OutlookService";
import { MicrosoftTeamsService } from "../generated/services/MicrosoftTeamsService";
import { NotifyQuote, NotifyRecipient, chatFailureWords, chatTopic, notifyCard, notifyChatHtml, notifyEmailHtml, withoutSelf } from "./notifyModel";
import { signInNameOf } from "../store/people";
import { spErrorText } from "./model";
import { currentViewer } from "../runtime";

interface OpResult {
  success?: boolean;
  data?: unknown;
  error?: unknown;
}

const failText = (r: OpResult): string => {
  if (!r || r.success !== false) return "";
  const e = r.error as { message?: unknown } | string | null | undefined;
  const msg =
    typeof e === "string" ? e : typeof e?.message === "string" ? e.message : JSON.stringify(e);
  return (msg || "refused").slice(0, 300);
};

export interface NotifySendOutcome {
  /** "" = sent; otherwise the honest reason it was not. */
  error: string;
  /** How it landed, for the panel's confirmation line ("card",
   *  "message", "email"). */
  how: string;
}

/** One email to all recipients — they see each other, which is right:
 *  a notification is the start of a conversation, not a broadcast. */
export async function sendNotifyEmail(
  recipients: NotifyRecipient[],
  subject: string,
  message: string,
  link: string
): Promise<NotifySendOutcome> {
  try {
    const r = (await Office365OutlookService.SendEmailV2({
      To: recipients.map((p) => p.email).join(";"),
      Subject: subject,
      Body: notifyEmailHtml(message, link),
    })) as OpResult;
    const why = failText(r);
    return { error: why, how: "email" };
  } catch (e) {
    return { error: trim(e), how: "email" };
  }
}

/**
 * One Teams chat with all recipients (a group chat when several — the
 * follow-up conversation is the point), then the Adaptive Card; if the
 * card is refused, the measured plain-message recipe is the fallback,
 * and the outcome says which landed.
 */
export async function sendNotifyTeams(
  recipients: NotifyRecipient[],
  subject: string,
  message: string,
  link: string,
  /** The recipient's own words quoted under the message (an issue's description). */
  quote?: NotifyQuote
): Promise<NotifySendOutcome> {
  let chatId = "";
  // the caller is seated by the connector — recipients only, each once
  // (the one rule for every sender: withoutSelf)
  const to = withoutSelf(recipients, currentViewer()?.email ?? "");
  if (to.length === 0) return { error: "There is nobody but you to tell, and Teams does not open a chat with yourself.", how: "" };
  /** One attempt to open the chat with these members. */
  const open = async (members: string[]): Promise<{ id: string; why: string }> => {
    try {
      const r = (await MicrosoftTeamsService.CreateChat({
        members: members.join(";"),
        ...(to.length > 1 ? { topic: chatTopic(subject) } : {}),
      })) as OpResult;
      const why = failText(r);
      if (why !== "") return { id: "", why };
      const id = String(((r.data ?? {}) as { id?: unknown }).id ?? "");
      return id !== "" ? { id, why: "" } : { id: "", why: "The chat was created but no chat id came back." };
    } catch (e) {
      return { id: "", why: trim(e) };
    }
  };
  // The app holds a person's MAIL address; Teams opens a chat by
  // SIGN-IN name. For most people they are the same and the first
  // attempt lands. For someone whose two differ it is refused
  // ("'user@odata.bind' field is missing" — issue review 2026-11-29),
  // so each person is then looked up in the directory and the chat is
  // opened once more by sign-in name. Nobody pays a lookup otherwise.
  let opened = await open(to.map((p) => p.email));
  if (opened.id === "") {
    const names = await Promise.all(to.map((p) => signInName(p.email)));
    const changed = names.some((n, i) => n !== "" && n.toLowerCase() !== to[i].email.trim().toLowerCase());
    if (changed) opened = await open(to.map((p, i) => (names[i] !== "" ? names[i] : p.email)));
    if (opened.id === "") {
      // "not found" is said only of people the directory was asked
      // about and did not know (null = the lookup itself failed)
      const notFound = to.filter((_, i) => names[i] === "" && asked.get(to[i].email.trim().toLowerCase()) === "").map((p) => p.name || p.email);
      return { error: chatFailureWords(opened.why, notFound), how: "" };
    }
  }
  chatId = opened.id;

  // the card first (Ben, 2026-08-08) — richer in Teams, with an Open
  // button; its body shape is dynamic in the swagger, so both plausible
  // carriages are tried and a refusal falls through to plain text
  const card = notifyCard(subject, message, link, quote);
  for (const messageBody of [JSON.stringify(card), card as unknown]) {
    try {
      const r = (await MicrosoftTeamsService.PostCardToConversation(
        { recipient: chatId, messageBody } as Record<string, unknown>,
        "User",
        "Group chat"
      )) as OpResult;
      if (failText(r) === "") return { error: "", how: "card" };
    } catch {
      /* fall through to the next carriage */
    }
  }
  for (const location of ["Group chat", "Chat"]) {
    try {
      const r = (await MicrosoftTeamsService.PostMessageToConversation(
        { recipient: chatId, messageBody: notifyChatHtml(message, link, quote) },
        "User",
        location
      )) as OpResult;
      if (failText(r) === "") return { error: "", how: "message" };
    } catch {
      /* try the next location */
    }
  }
  return {
    error: "The chat opened but neither the card nor a plain message was accepted.",
    how: "",
  };
}

const trim = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e)).slice(0, 300);

/** Sign-in names found this session, by the address asked with: "" =
 *  the directory knows nobody by it; absent = not asked, or the lookup
 *  failed (and may be asked again). */
const asked = new Map<string, string>();
async function signInName(address: string): Promise<string> {
  const key = address.trim().toLowerCase();
  const had = asked.get(key);
  if (had !== undefined) return had;
  try {
    const name = await signInNameOf(key);
    asked.set(key, name);
    return name;
  } catch {
    return ""; // not known either way: the address goes as it is
  }
}
