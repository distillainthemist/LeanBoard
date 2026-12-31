// One Power BI sign-in for a board, asked for as it opens (Ben,
// 2026-12-31: "build the panel").
//
// From a fresh browser every Power BI report asked for its own sign-in.
// What was measured in production: a sign-in made in Power BI's own window
// or tab does NOT reach the cards; one made inside a card reaches every
// other card once it is loaded again. So the first report is shown live in
// a panel, the board's other Power BI reports WAIT, and a person who has
// signed in there presses "I'm signed in".
//
// Nothing here guesses. Whether Power BI is signed in cannot be read (its
// frame is cross-origin, posts nothing, and fires `load` on the sign-in
// page too), so the press is what says it. Asked once in a sitting: kept
// for the tab, as Power BI's own sign-in outlives a reload of the page.

import { isPowerBiUrl } from "../../controls/EmbedCard/types";
import { el } from "../../shared/ui/dom";
import { frameContentWidth, placeFrame, setFrameContentWidth } from "./embedFrames";
import { embedReload } from "./embedReload";
import { markDialog, trapFocus } from "./focusTrap";
import { isPhoneWindow } from "./phone";

/** Tiles mount one after another: how long to gather before asking. */
const GATHER_MS = 400;
/** A wall screen with nobody at it is not left behind the panel. */
const ALONE_MS = 120_000;

export interface HoldOptions {
  /** Nothing is to be asked: signed in or put off in this sitting. */
  settled: () => boolean;
  /** Remember the answer for the sitting. */
  settle: (signedIn: boolean) => void;
  /** Show the panel over one report. Returns how to take it away. */
  ask: (key: string, done: (signedIn: boolean) => void) => () => void;
  /** Load a report's frame, for the panel. */
  loadFrame: (key: string, url: string) => void;
  isPowerBi?: (url: string) => boolean;
  later?: (fn: () => void, ms: number) => () => void;
}

interface Held {
  url: string;
  release: () => void;
}

/** What waits, and when it is let go. One a board; no page needed. */
export function createHold(o: HoldOptions) {
  const isPowerBi = o.isPowerBi ?? isPowerBiUrl;
  const later =
    o.later ??
    ((fn: () => void, ms: number) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    });
  const held = new Map<string, Held>();
  let phase: "gathering" | "asking" | "open" = o.settled() ? "open" : "gathering";
  let stop: (() => void) | null = null;

  const letGo = () => {
    phase = "open";
    const all = [...held.values()];
    held.clear();
    for (const h of all) h.release();
  };
  const decide = () => {
    stop = null;
    // one report asks once whatever is done: a panel would save nothing
    if (held.size < 2) return letGo();
    phase = "asking";
    const [key, first] = [...held.entries()][0];
    o.loadFrame(key, first.url);
    stop = o.ask(key, (signedIn) => {
      stop = null;
      o.settle(signedIn);
      letGo();
    });
  };
  return {
    /** True: this report waits, and `release` is called when it may load. */
    hold(key: string, url: string, release: () => void): boolean {
      if (phase === "open" || !isPowerBi(url)) return false;
      if (phase === "gathering" && stop === null) stop = later(decide, GATHER_MS);
      held.set(key, { url, release });
      return true;
    },
    /** Its tile has gone. A tile drawn again has already taken its place,
     *  so only its own entry goes. */
    drop(key: string, release: () => void): void {
      if (held.get(key)?.release === release) held.delete(key);
    },
    /** The board is leaving: nothing was answered, so nothing is kept. */
    destroy(): void {
      stop?.();
      stop = null;
      phase = "open";
      held.clear();
    },
  };
}

// ---- the sitting ---------------------------------------------------------------

const ASKED_KEY = "ltk-powerbi-asked";
let asked = false;

function wasAsked(): boolean {
  if (asked) return true;
  try {
    return sessionStorage.getItem(ASKED_KEY) === "1";
  } catch {
    return false;
  }
}

/** The hold a board uses. */
export function boardHold(loadFrame: (key: string, url: string) => void) {
  return createHold({
    // a phone has no room to sign in here, and a person who has opened a
    // Power BI card already met its sign-in there (embedReload.ts)
    settled: () => wasAsked() || embedReload.touched() || isPhoneWindow(),
    settle: (signedIn) => {
      asked = true;
      try {
        sessionStorage.setItem(ASKED_KEY, "1");
      } catch {
        // storage is blocked: `asked` serves until the page is loaded again
      }
      // the others load after the sign-in, so the reload that was waiting
      // for the first card visit would only blink them
      if (signedIn) embedReload.signedIn();
    },
    ask: signInPanel,
    loadFrame,
  });
}

// ---- the panel -----------------------------------------------------------------

const hostOf = (key: string): HTMLElement | undefined =>
  Array.from(document.querySelectorAll<HTMLElement>(".app-embed-frame-host")).find((h) => h.dataset.frameKey === key);

/** One live report over the board. Its frame is never moved in the page
 *  (that would load it again): it is laid over the panel's empty box and
 *  lifted above the panel, as a card's focus view lays it over the card. */
export function signInPanel(key: string, done: (signedIn: boolean) => void): () => void {
  const overlay = el("div", "app-modal-overlay");
  const box = el("div", "app-modal app-pbi-panel");
  const slot = el("div", "app-pbi-slot");
  const foot = el("div", "app-modal-footer");
  const notNow = el("button", "app-link", "Not now") as HTMLButtonElement;
  notNow.type = "button";
  const yes = el("button", "app-btn app-btn-primary", "I'm signed in") as HTMLButtonElement;
  yes.type = "button";
  foot.append(notNow, yes);
  box.append(
    el("div", "app-modal-title", "Sign in to Power BI"),
    el("div", "app-modal-note", "Sign in here once and every report on this board loads. If the report already shows, you are signed in."),
    slot,
    foot
  );
  overlay.appendChild(box);
  markDialog(box, "Sign in to Power BI");
  document.body.appendChild(overlay);
  const untrap = trapFocus(box);
  yes.focus();

  const host = hostOf(key);
  if (host) host.dataset.raised = "1";
  // a report is drawn 1280 wide and shrunk to its card, which made Power
  // BI's own Sign in tiny: here at its natural size
  const width = frameContentWidth(key);
  setFrameContentWidth(key, 0);
  placeFrame(key, slot);

  let last = Date.now();
  const stir = () => (last = Date.now());
  const onKey = (e: KeyboardEvent) => {
    stir();
    if (e.key !== "Escape") return;
    e.stopPropagation();
    answer(false);
  };
  const alone = setInterval(() => {
    // someone in the report itself is signing in, and says nothing to us
    if (host?.contains(document.activeElement)) stir();
    else if (Date.now() - last > ALONE_MS) answer(false);
  }, 5000);
  const close = () => {
    clearInterval(alone);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointermove", stir);
    if (host) delete host.dataset.raised;
    placeFrame(key, null);
    setFrameContentWidth(key, width);
    untrap();
    overlay.remove();
  };
  const answer = (signedIn: boolean) => {
    close();
    done(signedIn);
  };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointermove", stir);
  notNow.addEventListener("click", () => answer(false));
  yes.addEventListener("click", () => answer(true));
  return close;
}
