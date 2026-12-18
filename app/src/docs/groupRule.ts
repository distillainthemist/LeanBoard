// A document controller is ALWAYS an owner/approver (Ben, 2026-10-29: a
// controller carries out owner functions, a revision editor's among
// them). The rule for how the two boxes stand, and the words for it —
// one place, read by the Users register's Document roles and by the
// Members dialog (issue review 2026-12-17, issue 14: the pairing was
// said only in a hover, and the second box could be unticked, leaving
// a controller outside the owners group).

/** Said on the row as Controller is ticked. */
export const PAIRED_NOTE = "Also an owner/approver, as every controller is.";
/** Said where a controller is found outside the owners group. */
export const UNPAIRED_NOTE = "A controller should be an owner/approver.";
/** Why the Owner/approver box cannot be unticked for a controller. */
export const LOCKED_HOVER = "Every controller is an owner/approver. Untick Controller first.";
/** The same refusal where there is no box to untick (the Members dialog). */
export const LOCKED_REFUSAL = "Every controller is an owner/approver. Remove them from Document controllers first.";

export interface PoolBox {
  ticked: boolean;
  /** Ticked and not to be changed: the person is a controller. */
  locked: boolean;
  /** "" or what the row says beside the boxes. */
  note: string;
}

/** How a person's Owner/approver box stands, given the two memberships.
 *  A controller inside the owners group: ticked and locked. A controller
 *  outside it (left so before the lock existed): unticked, free to tick,
 *  and said to be wrong. Anyone else: an ordinary box. */
export function poolBox(inControllers: boolean, inPool: boolean): PoolBox {
  if (inControllers && inPool) return { ticked: true, locked: true, note: "" };
  if (inControllers) return { ticked: false, locked: false, note: UNPAIRED_NOTE };
  return { ticked: inPool, locked: false, note: "" };
}

/** May this person be taken out of the owners group? Not while they are
 *  a controller. */
export const mayLeavePool = (inControllers: boolean): boolean => !inControllers;
