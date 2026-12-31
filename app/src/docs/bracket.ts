// The check-out bracket's one failure rule (issue review 2026-11-25,
// reports 14 and 16): every step that writes inside a check-out —
// lifecycle steps, edit requests, Edit properties — ends a refusal
// here, so a half-finished step never leaves a document locked by
// someone who did not ask for it. NOT used by Add document: a file that
// has never been checked in is DELETED by a discard.

import { spErrorText } from "./model";
import { AfterRefusal, holderIsMe, lockHolder, lockWords, refusalLine } from "./refusal";
import { SpResult, checkOutFile, fetchFileInfo, undoCheckOut } from "./sp";
import { lookUntil, timed } from "./late";
import { DocAsk, readLive } from "./liveCheck";
import { currentViewer } from "../runtime";

export interface BracketState {
  site: string;
  serverUrl: string;
  /** The step took the check-out itself (false = the person held it). */
  took: boolean;
  /** How many times this dialog has been refused by Word's lock. */
  locks: number;
  /** How many times this step has asked for the check-out. */
  asks: number;
  /** A check-out this step asked for gave no answer in time: if the
   *  document is held later on, it is by that one. */
  lateOut: boolean;
  /** What became of the last try could not be told: the person looks at
   *  the document before anything is tried again. */
  unsure: boolean;
}

export function newBracket(site: string, serverUrl: string): BracketState {
  return { site, serverUrl, took: false, locks: 0, asks: 0, lateOut: false, unsure: false };
}
/** A sign-in address as a name, where the roster knows the person. */
async function shownHolder(holder: string): Promise<string> {
  const h = holder.trim().toLowerCase();
  if (h === "" || !h.includes("@")) return holder;
  try {
    const { listPeople } = await import("../store/people");
    const hit = (await listPeople(true)).find((p) => p.email.trim().toLowerCase() === h);
    return hit && hit.who.trim() !== "" ? hit.who : holder;
  } catch {
    return holder;
  }
}

/** Give the check-out back: how it stands afterwards. `wasLate`: the
 *  check-in before it gave no answer in time. */
async function giveBack(b: BracketState, wasLate: boolean): Promise<AfterRefusal> {
  const undo = await timed(undoCheckOut(b.site, b.serverUrl).catch(() => ({ ok: false, status: "", data: null })), "The release");
  if (undo.ok) return "released";
  if (undo.late === true) {
    const type = Number((((await fetchFileInfo(b.site, b.serverUrl).catch(() => null))?.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? NaN);
    return type === 2 ? "released" : Number.isNaN(type) ? "unsure" : "stuck";
  }
  if (!/not checked out/i.test(spErrorText(undo.status))) return "stuck";
  // nothing to give back after a check-in that gave no answer: it landed
  // in the meantime, or somebody let the document go
  return wasLate ? "unsure" : "released";
}

/**
 * The words for a refused step, having released the check-out when the
 * step took it. `inBracket` false = refused before any check-out (the
 * check-out itself, a read): nothing to release. `late`: the call gave
 * no answer in time ("unsure" = and what became of it could not be told,
 * so nothing is given back: `why` is then the whole line).
 */
export async function refused(b: BracketState, what: string, why: string, inBracket = true, late?: true | "notLanded" | "unsure"): Promise<string> {
  if (late === "unsure") {
    b.unsure = true;
    b.took = false;
    return why;
  }
  const text = spErrorText(why);
  const holder = lockHolder(text);
  let reason: string;
  if (holder !== null) {
    const v = currentViewer();
    const mine = holder === "" || holderIsMe(holder, { email: v?.email ?? "", name: v?.name ?? "" });
    reason = lockWords({ mine, shown: mine ? "" : await shownHolder(holder), again: b.locks > 0 });
    b.locks += 1;
  } else {
    reason = `${what}: ${text.slice(0, 300)}`;
  }
  let after: AfterRefusal = "none";
  if (inBracket) {
    if (!b.took) after = late !== undefined ? "heldLate" : "held";
    else {
      after = await giveBack(b, late === "notLanded");
      if (after !== "stuck") b.took = b.lateOut = false;
      if (after === "unsure") b.unsure = true;
    }
  }
  return refusalLine(reason, after);
}

/** Take the check-out. `held`: did the person hold it before the step
 *  (`LiveDoc.held`; null = not known)? "" = the step may write.
 *
 *  One that gave no answer in time is looked for: taken, the step goes
 *  on with it. Not taken, the step stops, and one that arrives later is
 *  given back, or said where the person may be using it already. */
export async function takeCheckOut(
  b: BracketState,
  o: {
    ask: DocAsk;
    held: boolean | null;
    /** `held` was not asked, and the screen showed nobody holding it. */
    shownFree?: boolean;
    /** Nothing has been done here since: a late check-out may go back.
     *  Absent = yes. */
    idle?: () => boolean;
    /** A line for the step's own dialog, once it had stopped. */
    say?: (words: string) => void;
    refresh?: () => void;
    /** The call itself, where a run tries a throttled one again. */
    call?: () => Promise<SpResult>;
  }
): Promise<{ ok: true } | { ok: false; why: string; late?: "unsure" }> {
  const ask = ++b.asks;
  b.unsure = false;
  const p = o.call !== undefined ? o.call() : checkOutFile(b.site, b.serverUrl);
  const r = await timed(p, "Check-out");
  if (r.ok) {
    b.took = true;
    return { ok: true };
  }
  if (r.late !== true) {
    // held by the person from earlier work: the step rides on it
    if ((o.held !== false || b.lateOut) && /checked out/i.test(spErrorText(r.status))) {
      b.took = b.lateOut;
      return { ok: true };
    }
    return { ok: false, why: r.status };
  }
  b.lateOut = o.held === false || (o.held === null && o.shownFree === true);
  let read = false;
  const got = await lookUntil(async () => {
    const { live } = await readLive(o.ask);
    if (live === null) return null;
    read = true;
    return live.held === false ? null : live;
  });
  if (got !== null) {
    if (got.held === true) {
      b.took = b.lateOut;
      return { ok: true };
    }
    return { ok: false, why: `It is checked out to ${got.holder}.` };
  }
  void p.then(async (late) => {
    if (!late.ok) return;
    const name = b.serverUrl.slice(b.serverUrl.lastIndexOf("/") + 1);
    if (b.asks === ask && (o.idle?.() ?? true)) {
      const undo = await undoCheckOut(b.site, b.serverUrl).catch(() => ({ ok: false, status: "", data: null }));
      if (undo.ok || /not checked out/i.test(spErrorText(undo.status))) {
        o.say?.("SharePoint checked the document out after all, too late, and LeanBoard has given it back. Nothing was changed.");
        o.refresh?.();
        return;
      }
    } else if (b.asks !== ask) return; // the step was tried again, and has it
    o.refresh?.();
    const { promptConfirm } = await import("../prompts");
    await promptConfirm({ title: `“${name}” is now checked out to you`, note: "SharePoint did this late, after LeanBoard had stopped waiting. If you do not need it, discard the check-out from the document's menu.", confirmLabel: "Close", hideCancel: true });
  }, () => undefined);
  if (!read) {
    b.unsure = true;
    return { ok: false, late: "unsure", why: "SharePoint did not answer in time, and LeanBoard could not tell whether the document is now checked out to you. Nothing in it was changed. Open it again and look." };
  }
  return { ok: false, why: "SharePoint did not answer in time. Nothing was changed, and the document is not checked out. Try again in a moment." };
}

/** A refusal outside any bracket (Check in…, Check out, Discard): the
 *  lock in plain words, else SharePoint's own sentence. */
export async function plainRefusal(why: string): Promise<string> {
  const text = spErrorText(why);
  const holder = lockHolder(text);
  if (holder === null) return text;
  const v = currentViewer();
  const mine = holder === "" || holderIsMe(holder, { email: v?.email ?? "", name: v?.name ?? "" });
  return lockWords({ mine, shown: mine ? "" : await shownHolder(holder), again: false });
}
