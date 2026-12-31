// A setting that is saved by the press that changes it (2026-12-31): a
// person's role, a hub tab, a method, a standard role's people. What the
// page holds changes only once the write has LANDED. A refusal puts the
// control back to what is stored and is said, with its reason, in the app's
// one "Not saved" bar (`guardSave`), whose "Try again" makes the same change.
//
// One change at a time for each piece: a change is laid over what the one
// before it left, or, with `fresh`, over the record as it stands now.

import { guardSave } from "./prompts";

export type Press<T> = (
  what: string,
  /** The change, made on a copy. It finds what it changes by its key: the
   *  objects the page was drawn from may have been replaced since. The new
   *  value is taken from the control BEFORE this is called: a refusal puts
   *  the control back, and "Try again" would read the old one. */
  change: (next: T) => void,
  /** The control already shows the new value: nothing is drawn again when
   *  it lands. */
  shown?: boolean,
  /** Draw this part alone, for a page of several lists over one value. */
  paint?: () => void
) => Promise<boolean>;

export function savedPress<T extends object>(o: {
  key: string;
  /** What the page holds. Changed in place, when a write has landed. */
  held: T;
  fresh?: () => Promise<T | null>;
  write: (next: T) => Promise<unknown>;
  /** Draw what `held` says. */
  paint: () => void;
}): Press<T> {
  let turn: Promise<unknown> = Promise.resolve();
  return async (what, change, shown = false, paint = o.paint) => {
    const once = async () => {
      const next = structuredClone((await o.fresh?.()) ?? o.held);
      change(next);
      await o.write(next);
      for (const k of Object.keys(o.held)) if (!(k in next)) delete (o.held as Record<string, unknown>)[k];
      Object.assign(o.held, next);
    };
    const run = (): Promise<void> => {
      const mine = turn.then(once, once);
      turn = mine.catch(() => undefined);
      return mine;
    };
    const ok = await guardSave(`${o.key}|${what}`, what, run(), () => run().then(paint), true);
    if (!ok || !shown) paint();
    return ok;
  };
}
