// The saves of an open health check, one at a time, and what became of the
// last one (2026-12-31: a refused submit read "Submitted", and Close went
// with the answers it had not saved). Pure.

export interface CheckSaver {
  /** Something was answered or typed. */
  touch: () => void;
  /** Write it. False: it was refused, and `why` says so. */
  run: (submit?: boolean) => Promise<boolean>;
  /** Whether there is anything the store has not got. */
  unsaved: () => boolean;
  /** Why the last save was refused, "" when it was not. */
  why: () => string;
}

export function checkSaver(write: (submit: boolean) => Promise<void>, onDone: () => void): CheckSaver {
  let edits = 0;
  let saved = 0;
  let why = "";
  let turn: Promise<unknown> = Promise.resolve();
  return {
    touch: () => void edits++,
    unsaved: () => edits !== saved,
    why: () => why,
    run: (submit = false) => {
      const mine = turn.then(async () => {
        const at = edits;
        try {
          await write(submit);
          saved = at;
          why = "";
        } catch (e) {
          why = e instanceof Error ? e.message : String(e);
        }
        onDone();
        return why === "";
      });
      turn = mine;
      return mine;
    },
  };
}
