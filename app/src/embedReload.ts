// Reloading a board's Power BI frames (Ben, 2026-12-24, "Option 3":
// reload, no panel; a probe for an automatic prompt later).
//
// THE FAULT. From a fresh browser every Power BI card asked for its own
// sign-in. The board loads every embed soon after it opens, each landing
// on Power BI's sign-in page; signing in on one card changes nothing on
// the others, because a persistent frame is never reloaded while its
// address is unchanged (`embedFrames.ts`: that is its whole point). Going
// Home and back mended it only because that releases the frames.
//
// THE REPAIR, without guessing at what cannot be known. Whether Power BI
// is signed in cannot be read: its frame is cross-origin, posts nothing
// to its parent, and fires `load` on the sign-in page too. So nothing
// here asks. Instead:
//   - the first time a person leaves a Power BI card they opened (back to
//     the board, or on to another Power BI card), the Power BI frames
//     NOBODY HAS OPENED in this sitting are reloaded, ONCE. If the person
//     signed in on that card, they now come up signed in. If they were
//     signed in all along, a tile repaints once. Nothing a person was
//     looking at or filtering is ever reloaded by itself;
//   - "Reload Power BI reports" in the board's ⋮ reloads all of them, on
//     a deliberate press: a session that lapsed mid-meeting, or a sign-in
//     made later than that first visit;
//   - the card's own ⟳ reloads its frame (it did nothing on a board's
//     card: the card's refresh stopped at "the host owns the frame").
//
// It works through the DOM (each frame's host carries its key), so
// `embedFrames.ts`, which is in the SHELL, does not grow by a byte.

import { isPowerBiUrl } from "../../controls/EmbedCard/types";

export interface FrameLike {
  key: string;
  /** The address it was loaded with. */
  url: string;
  /** Load that address again. */
  reload: () => void;
}

/** The rules, over any list of frames (pure but for the reloads asked). */
export function createReloader(frames: () => FrameLike[], isPowerBi: (url: string) => boolean = isPowerBiUrl) {
  /** Power BI cards a person has had open in this sitting. */
  const opened = new Set<string>();
  /** The one automatic reload has been used. */
  let spent = false;
  const powerBi = (): FrameLike[] => frames().filter((f) => isPowerBi(f.url));
  const sweep = (): number => {
    spent = true;
    const stale = powerBi().filter((f) => !opened.has(f.key));
    for (const f of stale) f.reload();
    return stale.length;
  };
  return {
    /** A card's focus view is taking its frame. Call it BEFORE the frame
     *  is acquired: a frame not yet made loads fresh and needs nothing.
     *  Opening a SECOND Power BI card counts as leaving the first.
     *  Returns how many frames were reloaded. */
    cardOpened(key: string, url: string): number {
      if (!isPowerBi(url)) return 0;
      const n = opened.size > 0 && !spent ? sweep() : 0;
      opened.add(key);
      return n;
    },
    /** A board is being drawn. Returns how many frames were reloaded. */
    backOnBoard(): number {
      return opened.size > 0 && !spent ? sweep() : 0;
    },
    /** A person has opened a Power BI card in this sitting. */
    touched(): boolean {
      return opened.size > 0;
    },
    /** The sign-in was made before the board's reports loaded
     *  (powerBiSignIn.ts): no automatic reload is owed. */
    signedIn(): void {
      spent = true;
    },
    /** The deliberate press: every Power BI frame, opened or not. */
    reloadAll(): number {
      const all = powerBi();
      for (const f of all) f.reload();
      return all.length;
    },
    /** One card's own ⟳, whatever it embeds. */
    reloadOne(key: string): boolean {
      const f = frames().find((x) => x.key === key);
      f?.reload();
      return f !== undefined;
    },
    /** How many Power BI frames are alive (is the menu entry worth showing). */
    count(): number {
      return powerBi().length;
    },
  };
}

/** The live frames, read off the page: `embedFrames.ts` keeps each in a
 *  host on <body> that carries its key. */
function liveFrames(): FrameLike[] {
  const out: FrameLike[] = [];
  for (const host of Array.from(document.querySelectorAll<HTMLElement>(".app-embed-frame-host"))) {
    const frame = host.querySelector("iframe");
    const url = frame?.getAttribute("src") ?? "";
    const key = host.dataset.frameKey ?? "";
    if (!frame || url === "" || key === "") continue;
    // assigning the same address navigates the frame to it again
    out.push({ key, url, reload: () => void (frame.src = url) });
  }
  return out;
}

/** The app's one reloader: its memory is this sitting's. */
export const embedReload = createReloader(liveFrames);
