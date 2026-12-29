// The open card and the people in it: `watchCard` over the real store, the
// page's own signs of somebody there, and the initials in the title line
// (two people on one card, Ben, 2026-12-29).

import { cardOpenStore } from "../store/cardOpen";
import { whenSettled } from "../store/inflight";
import { hereDiscs } from "./discs";
import { watchCard, WatchOptions } from "./watch";

/** The cards whose marks and readings are rows of the dated series, keyed
 *  by board and card: two meetings of one ritual share them. */
const IN_SERIES = new Set(["SqdpcCard", "ConditionsCard", "AdvancedConditions", "KpiTrendCard", "ParetoCard", "CaptureList"]);

/** What two windows must both be on to be together. */
export const liveKey = (cardType: string, boardId: string, cardId: string, rowGuid: string): string =>
  rowGuid !== "" && !IN_SERIES.has(cardType) ? rowGuid : `${boardId}|${cardId}`;

const TOUCHES = ["pointerdown", "pointermove", "keydown", "wheel"] as const;

export interface LiveCard {
  /** Goes in the title line. */
  box: HTMLElement;
  /** A save of something the card shows has landed. */
  saved: () => void;
  stop: () => void;
}

export function liveCard(o: { key: string; host: HTMLElement; me: { whoId: string; who: string }; onLook: WatchOptions["onLook"] }): LiveCard {
  const discs = hereDiscs(o.me.whoId);
  const watch = watchCard({ store: cardOpenStore(o.key, o.me), onPeople: discs.show, onLate: discs.late, onLook: o.onLook, settled: whenSettled });
  const active = () => watch.active();
  // a form or a box is being opened: what it shows should be the latest
  const opening = (e: FocusEvent) => {
    if (e.target instanceof Element && e.target.matches("input, textarea, select, [contenteditable=true]")) watch.look();
  };
  const seen = () => watch.away(document.visibilityState === "hidden");
  const gone = () => watch.away(true);
  const back = () => {
    seen();
    watch.look();
  };
  for (const t of TOUCHES) window.addEventListener(t, active, { capture: true, passive: true });
  o.host.addEventListener("focusin", opening);
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("pagehide", gone);
  window.addEventListener("focus", back);
  return {
    box: discs.box,
    saved: watch.saved,
    stop() {
      for (const t of TOUCHES) window.removeEventListener(t, active, { capture: true });
      o.host.removeEventListener("focusin", opening);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pagehide", gone);
      window.removeEventListener("focus", back);
      watch.stop();
    },
  };
}
