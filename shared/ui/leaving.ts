// The app put away: another app to the front, the tab hidden, the window
// closed (2026-12-29). A save on a short delay is written NOW, because a
// phone may never run that delay again. One listener for the whole app;
// whoever holds a waiting save says how to write it.

const waiting: (() => void)[] = [];
let listening = false;

/** Write everything that waits. The newest first: an editor hands its
 *  words to the save under it, which was there before it. */
export function appLeaving(): void {
  for (const write of [...waiting].reverse()) {
    try {
      write();
    } catch (err) {
      console.warn("a waiting save", err); // the others still go
    }
  }
}

/** `write` runs when the app is put away. It must do nothing where nothing
 *  waits: being hidden and being closed can both be said. Returns the way
 *  to stop. */
export function onLeaving(write: () => void): () => void {
  if (!listening && typeof document !== "undefined" && typeof window !== "undefined") {
    listening = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") appLeaving();
    });
    window.addEventListener("pagehide", appLeaving);
  }
  waiting.push(write);
  return () => {
    const at = waiting.indexOf(write);
    if (at >= 0) waiting.splice(at, 1);
  };
}
