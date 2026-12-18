// "Duplicate…" on an initiative (issue review 2026-12-17, issues 3, 4
// and 5): start a new initiative from one that is already right. The
// pattern is the action's own — the create form opened filled in, and
// nothing made until Create is pressed. What is carried is the FORM's
// fields; the board, the actions, the updates and the history are not
// copied (a new board is made from the template, as for any initiative).
//
// The draft is pure. The hand-off is the one "Add initiative" on a
// priority already uses: a note in the session, read once by the
// Improvement tab, which owns the create flow.

import type { Initiative } from "./initiativeModel";
import type { InitiativeDraft } from "./initiativeForm";

/** The longest title the copy is given (the original's, cut to fit). */
const TITLE_MAX = 200;

/** The create form's starting values for a copy of `i`, starting in
 *  `period`. Every list is a copy of its own: editing the new form must
 *  never reach the original. */
export function duplicateDraft(i: Initiative, period: string): InitiativeDraft {
  return {
    title: `Copy of ${i.title}`.slice(0, TITLE_MAX),
    description: i.description,
    org: { ...i.org },
    alsoOrgs: (i.alsoOrgs ?? []).map((o) => ({ ...o })),
    processNodeId: i.processNodeId ?? "",
    // the form reads each priority's own words for its label; a link is
    // never locked on a copy
    priorities: i.priorities.map((l) => ({ priorityId: l.priorityId, primary: l.primary, label: l.priorityId })),
    roles: Object.fromEntries(Object.entries(i.roles).map(([k, people]) => [k, people.map((p) => ({ ...p }))])),
    fieldValues: { ...i.fieldValues },
    // the metrics as they are DEFINED: readings are kept against a
    // board's cards, and the copy gets a board of its own
    metrics: i.metrics.map((m) => ({ ...m })),
    confidential: i.confidential,
    endorsement: i.endorsement,
    period,
  };
}

const KEY = "ltk-pending-init-duplicate";

/** Ask the Improvement tab to open its create form on a copy of this
 *  initiative (from a board, or a priority's popup). */
export function handDuplicate(initiativeId: string): void {
  try {
    sessionStorage.setItem(KEY, initiativeId);
  } catch {
    /* no session storage: the tab simply opens as usual */
  }
}

/** The initiative a copy was asked for, read ONCE; "" for none. */
export function takeDuplicate(): string {
  try {
    const id = sessionStorage.getItem(KEY) ?? "";
    if (id !== "") sessionStorage.removeItem(KEY);
    return id;
  } catch {
    return "";
  }
}
