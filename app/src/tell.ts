// Telling people after an act that has no dialog of its own (issue
// review 2026-12-17, issue 17). THE RULE, for the whole app: a message
// is never sent as a side effect of doing something else. It is
// OFFERED — on Teams first, by email beside it — and the person
// decides, "Don't tell them" included. A step inside a dialog offers it
// there (docs/notifyPanel.ts, `mustChoose` for a hand-over); everything
// else comes through here, onto the app's one message panel
// (actions/message.ts).
//
// Loaded on demand: the panel and its senders stay out of every screen
// that never tells anyone.

import { isSelf } from "./identity";
import { currentViewer } from "./runtime";

export interface TellOffer {
  /** The panel's title: what has just been done ("Let in — tell them?"). */
  title: string;
  /** One line under it; "" for none. */
  note?: string;
  to: { name: string; email: string }[];
  subject: string;
  /** The words, for the person to read and change before sending. */
  body: string;
  link: string;
  /** After a send went. */
  onSent?: (how: "Teams" | "email") => void;
}

/** The people an offer is really addressed to: never the person
 *  sending, nobody without an address, nobody twice. */
export function tellRecipients(to: { name: string; email: string }[], myEmail: string): { name: string; email: string }[] {
  const seen = new Set<string>();
  const out: { name: string; email: string }[] = [];
  for (const p of to) {
    const email = p.email.trim();
    const key = email.toLowerCase();
    if (email === "" || isSelf(email, myEmail) || seen.has(key)) continue;
    seen.add(key);
    out.push({ name: p.name.trim() !== "" ? p.name.trim() : email, email });
  }
  return out;
}

/** Offer to tell these people. Resolves once the panel is open — or at
 *  once, with false, when there is nobody else to tell. Never throws:
 *  the act it follows is already done. */
export async function offerToTell(o: TellOffer): Promise<boolean> {
  try {
    const to = tellRecipients(o.to, currentViewer()?.email ?? "");
    if (to.length === 0) return false;
    const { openMessagePanel } = await import("./actions/message");
    await openMessagePanel({
      title: o.title,
      note: o.note ?? "",
      recipients: () => to,
      subject: o.subject,
      body: o.body,
      link: o.link,
      cancelLabel: "Don't tell them",
      onSent: (_to, how) => o.onSent?.(how),
    });
    return true;
  } catch {
    return false;
  }
}

/** The three answers as a row, for an act whose message goes to each
 *  person SEPARATELY (the Issues desk: one card a reporter, never a
 *  group that would put every reporter in one room) — so it cannot ride
 *  the shared panel, which writes to its people together. `send` does
 *  the telling and resolves "" or the honest reason it did not go; the
 *  row stays for another try, or "Don't tell them", until one works. */
export function tellChoice(o: { count: number; send: (kind: "teams" | "email") => Promise<string>; onDone: (told: boolean) => void }): HTMLElement {
  const box = document.createElement("div");
  box.className = "app-tell-choice";
  const line = document.createElement("span");
  line.className = "app-field-hint";
  const who = o.count === 1 ? "them" : `all ${o.count}`;
  const mk = (label: string, cls: string): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    return b;
  };
  const teams = mk("Send on Teams", "app-btn app-btn-primary");
  const mail = mk("Send by email", "app-btn");
  const none = mk(o.count === 1 ? "Don't tell them" : "Don't tell anyone", "app-btn");
  const all = [teams, mail, none];
  const go = (kind: "teams" | "email"): void => {
    for (const b of all) b.disabled = true;
    line.textContent = `Telling ${who}…`;
    void o.send(kind).then(
      (why) => {
        if (why === "") {
          o.onDone(true);
          return;
        }
        line.textContent = `Not sent: ${why.slice(0, 250)}`;
        for (const b of all) b.disabled = false;
      },
      (e: unknown) => {
        line.textContent = `Not sent: ${(e instanceof Error ? e.message : String(e)).slice(0, 250)}`;
        for (const b of all) b.disabled = false;
      }
    );
  };
  teams.addEventListener("click", () => go("teams"));
  mail.addEventListener("click", () => go("email"));
  none.addEventListener("click", () => o.onDone(false));
  box.append(teams, mail, none, line);
  return box;
}
