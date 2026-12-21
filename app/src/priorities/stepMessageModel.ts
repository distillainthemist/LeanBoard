// The messages the priorities' steps OFFER (2026-11-18) — the pure half:
// who a step concerns and what the message says as it opens. Nothing is
// ever sent by itself: the panel is offered, the person sends or skips.
// Until then neither flow told anyone anything — a proposal or a cascade
// waited for its decider to happen upon the page, and the sender learned
// the answer only by opening the priority's Cascade tab.

/** A step someone else needs to hear about. */
export type PriorityStep =
  /** raised from below: a priority, or a pull, proposed to an org */
  | "proposed"
  /** sent from above to one or more orgs */
  | "cascaded"
  /** the answers to a cascade */
  | "accepted"
  | "customised"
  | "held"
  | "declined"
  /** the answers to a proposal */
  | "proposal-accepted"
  | "proposal-held"
  | "proposal-declined"
  /** a priority linked under a parent after the fact (programme D9) */
  | "linked"
  /** a cascade taken back from one or more orgs (report 8, 2026-12-08) */
  | "takenback"
  /** an initiative asks to link to a priority its people do not manage,
   *  and the answer (issue review 2026-12-21, issue 12) */
  | "link-asked"
  | "link-approved"
  | "link-declined";

export interface StepFacts {
  statement: string;
  /** The org the step was taken at (the one answering, or proposing to). */
  org: string;
  /** For a cascade: the org(s) it went to. */
  toOrgs?: string[];
  /** Who took the step. */
  by: string;
  /** Hold and decline carry the reason given. */
  reason?: string;
  /** A link: the parent it now sits under — "<org>'s “<statement>”". */
  parent?: string;
  /** A link: what moved column with it, as a sentence ("" = nothing). */
  moved?: string;
  /** A link request: the initiative's title. */
  initiative?: string;
}

const short = (s: string): string => (s.length > 80 ? `${s.slice(0, 77)}…` : s);

/** The panel's title, the message's subject and its opening words. */
export function stepDraft(step: PriorityStep, f: StepFacts): { title: string; subject: string; body: string } {
  const what = `“${f.statement}”`;
  const why = f.reason && f.reason.trim() !== "" ? `\nReason: ${f.reason.trim()}` : "";
  switch (step) {
    case "proposed":
      return { title: "Let the owner know", subject: `Priority proposed for ${f.org}: ${short(f.statement)}`, body: `${f.by} has proposed a priority for ${f.org}:\n${what}\nIt is waiting in the Proposed row for you to accept or decline.` };
    case "cascaded": {
      const to = (f.toOrgs ?? []).join(", ");
      return { title: "Let them know", subject: `Priority cascaded from ${f.org}: ${short(f.statement)}`, body: `${f.by} has cascaded a priority from ${f.org}${to !== "" ? ` to ${to}` : ""}:\n${what}\nIt is waiting under “Cascaded to you” to accept, customise, hold or decline.` };
    }
    case "accepted":
      return { title: "Let the sender know", subject: `${f.org} accepted: ${short(f.statement)}`, body: `${f.org} has accepted the priority ${what} as it is written.` };
    case "customised":
      return { title: "Let the sender know", subject: `${f.org} accepted and customised: ${short(f.statement)}`, body: `${f.org} has accepted the priority ${what} with wording of its own.` };
    case "held":
      return { title: "Let the sender know", subject: `${f.org} put on hold: ${short(f.statement)}`, body: `${f.org} has put the priority ${what} on hold.${why}` };
    case "declined":
      return { title: "Let the sender know", subject: `${f.org} declined: ${short(f.statement)}`, body: `${f.org} has declined the priority ${what}.${why}` };
    case "proposal-accepted":
      return { title: "Let them know", subject: `Accepted for ${f.org}: ${short(f.statement)}`, body: `${f.by} has accepted the proposed priority ${what} for ${f.org}. It is on the board now.` };
    case "proposal-held":
      return { title: "Let them know", subject: `On hold for ${f.org}: ${short(f.statement)}`, body: `${f.by} has put the proposed priority ${what} on hold for ${f.org}.${why}` };
    case "proposal-declined":
      return { title: "Let them know", subject: `Declined for ${f.org}: ${short(f.statement)}`, body: `${f.by} has declined the proposed priority ${what} for ${f.org}.${why}` };
    case "takenback": {
      const from = (f.toOrgs ?? []).join(", ");
      return {
        title: "Let them know",
        subject: `Cascade taken back: ${short(f.statement)}`,
        body: `${f.by} has taken the priority ${what} back from ${from !== "" ? from : "your org"}. It is no longer cascaded from ${f.org}.\nNothing was removed: what your org had under it is now your org's own priority, with no parent.`,
      };
    }
    case "link-asked": {
      const it = `“${f.initiative ?? "an initiative"}”`;
      return {
        title: "Let the approver know",
        subject: `Asking to link an initiative: ${short(f.statement)}`,
        body: `${f.by} asks to link the initiative ${it} to ${f.org}'s priority ${what}.\nIt is waiting on Priorities, under “Asking to link” for ${f.org}, and on the priority's Initiatives tab. Approve or decline it there.`,
      };
    }
    case "link-approved":
      return { title: "Let them know", subject: `Link approved: ${short(f.statement)}`, body: `${f.by} has approved linking “${f.initiative ?? "your initiative"}” to ${f.org}'s priority ${what}. It is linked now.` };
    case "link-declined":
      return { title: "Let them know", subject: `Link declined: ${short(f.statement)}`, body: `${f.by} has declined linking “${f.initiative ?? "your initiative"}” to ${f.org}'s priority ${what}.${why}` };
    case "linked": {
      const moved = f.moved && f.moved.trim() !== "" ? `\n${f.moved.trim()}` : "";
      return {
        title: "Let them know",
        subject: `Priority linked to a parent: ${short(f.statement)}`,
        body: `${f.by} has linked ${f.org}'s priority ${what} under ${f.parent ?? "a parent priority"}.\nIt now counts toward that priority, and so does everything made from it.${moved}`,
      };
    }
  }
}

/** Who the message opens addressed to: the people named, with an email,
 *  once each — never the person sending it. Nobody left = nothing to
 *  offer. */
export function stepRecipients(ids: string[], nameOf: (whoId: string) => string, emailOf: (whoId: string) => string, senderId: string): { name: string; email: string }[] {
  const out: { name: string; email: string }[] = [];
  for (const id of ids) {
    if (id === "" || id === senderId) continue;
    const email = emailOf(id);
    if (email === "" || out.some((r) => r.email.toLowerCase() === email.toLowerCase())) continue;
    out.push({ name: nameOf(id) !== "" ? nameOf(id) : email, email });
  }
  return out;
}
