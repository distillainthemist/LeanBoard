// Creating an initiative from the filled form — the ONE road (extracted
// 2026-12-16, cards proposal piece 3, stage E). The Improvement tab's
// "＋ Initiative" and a PROBLEM made an initiative both end here, so
// what "Create" means cannot drift between them: the other
// organisations' proposals asked BEFORE anything is written, the row
// made, the proposals raised, and the one waiting owner offered a
// message.
//
// `adopt` is the difference: a problem made an initiative is not a new
// row. The row it already is takes the template (store/initiatives.ts
// `createInitiative`), keeping its id, its number and its history.

import type { InitiativeDraft } from "./initiativeForm";
import type { Initiative } from "./initiativeModel";
import type { InitiativeTemplate } from "./templateModel";
import type { RosterPerson } from "../store/mappers";

type Who = { whoId: string; who: string };

export interface CreateFromForm {
  t: InitiativeTemplate;
  /** The form as read. */
  v: InitiativeDraft;
  /** The start year when the form offered none. */
  period: string;
  /** This year — for the link a proposal's message carries. */
  currentPeriod: string;
  actor: Who;
  roster: RosterPerson[];
  /** A problem being made an initiative: the row it becomes. */
  adopt?: Initiative;
  /** Just before the first write (the caller holds its button). */
  onWriting?: () => void;
}

/** Make it. Resolves null when the person declined the proposals
 *  question — nothing was written. */
export async function createFromForm(o: CreateFromForm): Promise<Initiative | null> {
  const v = o.v;
  const draft = {
    title: v.title,
    description: v.description,
    org: v.org,
    alsoOrgs: v.alsoOrgs,
    processNodeId: v.processNodeId ?? "",
    confidential: v.confidential,
    // a problem's flag is the initiative's from the day it is made one
    flag: o.adopt ? o.adopt.flag : ("" as const),
    flagNote: o.adopt ? o.adopt.flagNote : "",
    endorsement: v.endorsement,
    // the form's Start year (report 7, 2026-12-13)
    period: v.period !== undefined && v.period !== "" ? v.period : o.period,
    toPeriod: "",
    roles: v.roles,
    priorities: v.priorities.map((l) => ({ priorityId: l.priorityId, primary: l.primary })),
    fieldValues: v.fieldValues,
    metrics: v.metrics,
  };
  // other organisations named as it is made: its primary priority is
  // proposed to each that does not hold it (report 4, 2026-12-13) —
  // asked BEFORE anything is written
  const proposals = draft.alsoOrgs.length > 0 ? await import("../store/initiativeProposals") : null;
  const plans = proposals ? await proposals.planProposals([], { alsoOrgs: draft.alsoOrgs, priorities: draft.priorities }) : [];
  if (proposals && plans.length > 0) {
    const { promptConfirm } = await import("../prompts");
    if (!(await promptConfirm(proposals.proposalQuestion(plans)))) return null;
  }
  o.onWriting?.();
  const { createInitiative } = await import("../store/initiatives");
  const made = await createInitiative(o.t, draft, o.actor, o.adopt);
  // the requests to link its form held, made now that it exists
  if ((v.asks ?? []).length > 0) {
    const { settleAsks } = await import("./linkAsk");
    const askNote = await settleAsks(made, v.asks ?? [], o.actor, o.roster, o.currentPeriod);
    if (askNote !== "") {
      const { promptConfirm } = await import("../prompts");
      await promptConfirm({ title: "Created, with one thing left", note: askNote, confirmLabel: "OK" });
    }
  }
  if (proposals && plans.length > 0) {
    const waiting = await proposals.raiseProposals(plans, made.title, o.actor).catch(() => []);
    // one organisation now waits on its owner: offer to tell them
    if (waiting.length === 1 && waiting[0].deciderId !== "") {
      const { offerStepMessage } = await import("../priorities/stepMessage");
      offerStepMessage({ step: "proposed", statement: waiting[0].priority.statement, org: waiting[0].org, to: [waiting[0].deciderId], linkOrg: waiting[0].org, period: o.currentPeriod }, o.actor, o.roster);
    }
  }
  return made;
}
