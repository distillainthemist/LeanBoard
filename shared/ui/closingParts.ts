// Closing a shared action from its dialog (issue review 2026-12-13,
// report 5). Pure: the dialog's DOM is in actionUi.ts, the rules are here
// so they can be tested.
//
// A shared action closes only when every person's part is done (Ben,
// 2026-11-17). The dialog used to enforce that by REFUSING: Closed was
// greyed while a part was outstanding, a hover said why, and a person
// ticked onto a finished action arrived with their part not done — so
// choosing Closed and then ticking the four people who did the work
// dropped the state back to Do. Now Closed ASKS, and on a yes it does
// the parts itself. The rule is untouched: nothing closes over an
// outstanding part; completing the parts is one answer, not a click
// each. While Closed stays chosen ("closing"):
//   - every outstanding part is done, and what each was is remembered
//   - a person ticked now arrives done
//   - LEAVING Closed (Do, Check… pressed) puts back what closing did —
//     otherwise the parts would all still be done, and the action would
//     close at Save whatever state was chosen
//   - a circle pressed BY HAND is the person's own statement about that
//     part: closing ends, and what it completed stands

export interface ClosingParts {
  /** Closed is chosen and has done the parts. */
  closing: boolean;
  /** What each part closing completed was staged as before (undefined =
   *  not staged: it read from the action as it arrived). */
  undo: Map<string, boolean | undefined>;
}

export const newClosingParts = (): ClosingParts => ({ closing: false, undo: new Map() });

/** Closed chosen (or a person ticked while it is): every picked part
 *  that is not done becomes done, remembering what it was. */
export function closeParts(st: ClosingParts, staged: Map<string, boolean>, picked: string[], isDone: (key: string) => boolean): void {
  st.closing = true;
  for (const key of picked) {
    if (isDone(key)) continue;
    if (!st.undo.has(key)) st.undo.set(key, staged.get(key));
    staged.set(key, true);
  }
}

/** Closed left for another state: what closing completed goes back to
 *  what it was. A part ticked by hand was never in `undo`, so it stays. */
export function leaveClosing(st: ClosingParts, staged: Map<string, boolean>): void {
  for (const [key, was] of st.undo) {
    if (was === undefined) staged.delete(key);
    else staged.set(key, was);
  }
  st.undo.clear();
  st.closing = false;
}

/** A circle pressed by hand while closing: closing ends and what it
 *  completed STANDS — the press is a statement about that one part. */
export function handPressed(st: ClosingParts): void {
  st.undo.clear();
  st.closing = false;
}

/** The question Closed asks. `fresh`: the action is being raised, so
 *  nobody has a part on record yet. */
export function closeAllQuestion(outstanding: number, fresh: boolean): string {
  const people = `${outstanding} ${outstanding === 1 ? "person" : "people"}`;
  return fresh
    ? `This raises the action as closed for all ${people}. Close it for everyone?`
    : `${people} ${outstanding === 1 ? "has" : "have"} not completed their part. Complete ${outstanding === 1 ? "it" : `all ${outstanding}`} and close?`;
}
