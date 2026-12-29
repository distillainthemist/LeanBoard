// What the browser says about where the app sits, for an issue report
// (issue review 2026-12-22, issue 3: "scrolling down ends up with a
// white zone at the bottom or middle"; it could not be reproduced, and
// nothing in a report told the two possible causes apart).
//
//  - inView: how much of the app is in view, measured against the WHOLE
//    window. An IntersectionObserver with no root, inside a framed page,
//    measures against the top-level document, which is the one thing a
//    framed app cannot otherwise learn. 100% with a white zone on screen
//    = the browser is not painting part of the app; less = the page that
//    hosts the app has moved or cut it.
//  - page: whether the app's own page is scrolled, and its height
//    against the window's (it is built to be exactly one window tall).
//  - screen: the screen, the zoom, and the visual viewport.
//
// The probe starts when the report dialog opens and is read when the
// report is sent: the observer answers a frame after it is asked.

let seen = "";
let watching: IntersectionObserver | null = null;

const px = (n: number): number => Math.round(n);

/** The observer's answer as one line. Pure. */
import { roadWords } from "../actions/onAction";

export function inViewWords(ratio: number, box: { width: number; height: number }, shown: { x: number; y: number; width: number; height: number }): string {
  return `${Math.round(ratio * 100)}% · ${px(shown.width)}×${px(shown.height)} at ${px(shown.x)},${px(shown.y)} of ${px(box.width)}×${px(box.height)}`;
}

/** The page's own scroll and size as one line. Pure. */
export function pageWords(p: { scrollX: number; scrollY: number; scrollHeight: number; clientHeight: number; innerHeight: number }): string {
  return `scrolled ${px(p.scrollX)},${px(p.scrollY)} · ${px(p.scrollHeight)} high in ${px(p.clientHeight)} (window ${px(p.innerHeight)})`;
}

export function startViewProbe(): void {
  if (watching !== null || typeof IntersectionObserver === "undefined") return;
  try {
    watching = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        if (e) seen = inViewWords(e.intersectionRatio, e.boundingClientRect, e.intersectionRect);
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }
    );
    watching.observe(document.documentElement);
  } catch {
    watching = null;
  }
}

export function stopViewProbe(): void {
  watching?.disconnect();
  watching = null;
}

/** The lines added to a report's context. Never throws. */
export function viewContext(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    out.inView = seen !== "" ? seen : "not measured";
    const root = document.scrollingElement ?? document.documentElement;
    out.page = pageWords({ scrollX: window.scrollX, scrollY: window.scrollY, scrollHeight: root.scrollHeight, clientHeight: root.clientHeight, innerHeight: window.innerHeight });
    if (roadWords() !== "") out.actions = roadWords();
    const vv = window.visualViewport;
    out.screen = `${window.screen.width}×${window.screen.height} · zoom ${window.devicePixelRatio}` + (vv ? ` · visual ${px(vv.width)}×${px(vv.height)} at ${px(vv.offsetLeft)},${px(vv.offsetTop)} ×${vv.scale}` : "");
  } catch {
    /* a probe that fails leaves the report as it was */
  }
  return out;
}
