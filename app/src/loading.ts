// Loading affordance — a spinner with a random quote underneath, shown
// while a board (and its calendar) loads or a meeting record is being
// created. Inline mode fills its host; overlay mode floats over it.

import { el } from "../../shared/ui/dom";
import { QUOTES } from "./quotesData";
import { inTime } from "./inTime";

/**
 * Catch handler for a screen's boot promise. A refused Dataverse call
 * RESOLVES with success:false and used to read as an empty table; since
 * dv.ts settle() it THROWS instead — so every routed screen's boot needs
 * a catch that paints the refusal, or a permission gap strands the
 * spinner (the 2026-08-05 "not set up yet" incident, made visible).
 * `again`: load it afresh, offered as "Try again".
 */
export function bootFail(host: HTMLElement, what: string, again?: () => void): (err: unknown) => void {
  return (err) => {
    // the spinner's stop closure usually lives inside the failed boot —
    // sweep any loading affordance under this host instead
    for (const spin of Array.from(host.querySelectorAll(".app-loading"))) spin.remove();
    const box = el("pre", "app-missing");
    box.textContent = failWords(what, err instanceof Error ? err.message : String(err));
    host.appendChild(box);
    if (again) host.appendChild(tryAgain(() => (host.replaceChildren(), again())));
  };
}

/** "Try again" for a whole screen: the route is run again in place, as
 *  after a change of page, and the tab in the address comes back. */
export const routeAgain = (): void => void window.dispatchEvent(new Event("hashchange"));

/** What a person is told. A lost connection is not a missing role: the
 *  hint about the role stands only where something was refused. */
export function failWords(what: string, msg: string): string {
  if (/dynamically imported module|module script failed|preload css|no answer in \d+ seconds/i.test(msg)) {
    return `${what} could not load: there was no answer. Check your connection, then try again.`;
  }
  return (
    `${what} could not load:\n${msg}\n\n` +
    "If this mentions permission or privilege, the LeanBoard User " +
    "security role may be missing or incomplete for your account."
  );
}

/** The button under something that could not be read. */
export function tryAgain(run: () => void): HTMLButtonElement {
  const b = el("button", "app-btn app-tryagain", "Try again") as HTMLButtonElement;
  b.type = "button";
  b.addEventListener("click", () => {
    b.disabled = true; // one press, one read
    run();
  });
  return b;
}

/** How long a screen's own code may take to arrive. */
const CODE_MS = 60_000;
/** Code already here comes at once: no spinner for that. */
const SPIN_AFTER_MS = 400;

/** Put a screen whose code loads on demand into `host`. A plain
 *  `void import(…).then(mount)` leaves the place EMPTY when the code
 *  cannot be fetched, and a tab is mounted once, so it stayed empty until
 *  the app was reloaded (issue review 2026-12-30). Every tab, card and
 *  page that loads its code comes through here: it says what could not
 *  load, and "Try again" asks for it again. */
export function loadInto<M>(host: HTMLElement, what: string, code: () => Promise<M>, mount: (m: M) => unknown): void {
  let stop = (): void => undefined;
  const spin = setTimeout(() => (stop = showLoading(host, false, true)), SPIN_AFTER_MS);
  const over = () => {
    clearTimeout(spin);
    stop();
  };
  inTime(code(), CODE_MS).then(
    async (m) => {
      over();
      await mount(m);
    },
    (err: unknown) => {
      over();
      throw err;
    }
  ).catch(bootFail(host, what, () => loadInto(host, what, code, mount)));
}

export function showLoading(host: HTMLElement, overlay = false, quiet = false): () => void {
  const wrap = el(
    "div",
    overlay ? "app-loading app-loading-overlay" : "app-loading"
  );
  wrap.appendChild(el("div", "app-loading-spinner"));
  // quiet = spinner only — card tiles and small hosts, where the quote
  // would be the biggest thing on screen
  if (!quiet) {
    const pick = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    wrap.appendChild(el("div", "app-loading-quote", `“${pick.q}”`));
    wrap.appendChild(el("div", "app-loading-by", `— ${pick.by}`));
  }
  host.appendChild(wrap);
  return () => wrap.remove();
}
