// Help callouts on the live screen: the engine
// (docs/help-callouts-plan-2026-12-17.md). Fetched the first time a
// "?" is pressed (help.ts) and never before: nothing may import this
// file statically (tools/import-gate.mjs, rule D).
//
// What it does, as walked with Ben (stage 0, 2026-12-17):
//   - the screen is HELD STILL under a very light veil: nothing under
//     it can be pressed;
//   - a numbered marker on each named thing that is on the screen, in
//     the words' order; a thing that is absent is left out and the rest
//     renumber;
//   - where a thing repeats (a tile), ONE example carries the markers;
//   - one list at the side with fewer marked things under it; pointing
//     at a marker, a marked thing or a line lights all three, and a
//     ring is drawn only then;
//   - under 900 px there is no room for a list: a bubble on a press;
//   - it closes only on a deliberate act: Escape, "?" again (the key,
//     or the button that opened it, which is redrawn above the veil)
//     or ✕.
//
// It is a layer of its own on the page's body. It never alters a
// screen's elements, so nothing of it can reach a stored picture (those
// are taken of a card's own root).

import { el, ensureStylesheet } from "../../../shared/ui/dom";
import { placePopup } from "../../../shared/ui/placePopup";
import { HELP_CSS } from "./helpCss";
import { helpKnown, helpOpened } from "./dot";
import { NO_OWN, linkFor, parseHelpOwn, surfaceWithOwn, type HelpOwn } from "./overrides";
import {
  NARROW_BELOW,
  cleanLabel,
  fillLabel,
  hitTarget,
  intersect,
  listBox,
  listSide,
  listTop,
  overlaps,
  partOf,
  pickExample,
  placeMarkers,
  stepActive,
  MARKER,
  type Box,
  type HelpCallout,
  type HelpSurface,
  type HelpWords,
} from "./model";

/** One words file a tab (tools/help-compile.mjs): each is its own chunk. */
const WORDS = import.meta.glob<{ default: HelpWords }>("./words/*.generated.json");

export interface HelpAt {
  /** The surface's name, as its "##" line in docs/help/*.md. */
  surface: string;
  /** The element that holds the surface's named things. */
  root: HTMLElement;
  /** The button that opened help — "Help" in the top bar for a screen,
   *  the "?" in its header for a popup — or null once it has gone. */
  button: () => HTMLElement | null;
}

let current: { close: () => void } | null = null;
let loading = false;

/** The app's own words and links (stage 3): read ONCE, the first time
 *  help is opened, and kept for the session. Settings → Help says when
 *  it has saved (`ltk-help-own`), and the next press reads again. A
 *  failed read is not kept: the shipped words show and the next press
 *  asks again. */
let ownOnce: Promise<HelpOwn> | null = null;
function ownWords(): Promise<HelpOwn> {
  ownOnce ??= import("../store/config")
    .then(({ helpWordsJson }) => helpWordsJson())
    .then(parseHelpOwn)
    .catch(() => {
      ownOnce = null;
      return NO_OWN;
    });
  return ownOnce;
}
window.addEventListener("ltk-help-own", () => {
  ownOnce = null;
});
/** Help never waits long for the app's own words: past this, the
 *  shipped words show now and the app's own at the next press. */
const OWN_WAIT_MS = 2000;
const soon = (p: Promise<HelpOwn>): Promise<HelpOwn> => Promise.race([p, new Promise<HelpOwn>((done) => setTimeout(() => done(NO_OWN), OWN_WAIT_MS))]);

/** Open help on a surface, or close the help that is open. */
export async function toggleHelp(at: HelpAt): Promise<void> {
  if (current) {
    current.close();
    return;
  }
  if (loading) return;
  loading = true;
  try {
    const load = WORDS[`./words/${at.surface.split(".")[0]}.generated.json`];
    if (!load) return;
    const [{ default: words }, own] = await Promise.all([load(), soon(ownWords())]);
    const shipped = words.surfaces.find((s) => s.id === at.surface);
    if (!shipped || !at.root.isConnected || current) return;
    const surface = surfaceWithOwn(shipped, own);
    current = mount(surface, at, linkFor(surface.id, own));
    void recordSeen(surface.id);
  } finally {
    loading = false;
  }
}

/** This person has now opened help on this surface (stage 4). The dot
 *  goes at once; the record is written only when it changes, so opening
 *  help again costs nothing. Where the home screen has not handed the
 *  record over (a screen opened by a link), it is read here, once. */
async function recordSeen(surface: string): Promise<void> {
  try {
    const known = helpKnown();
    const mark = helpOpened(surface);
    if (known && mark === "") return;
    const [{ currentViewer }, { markHelpSeen }] = await Promise.all([import("../runtime"), import("../store/config")]);
    const who = currentViewer()?.objectId ?? "";
    if (who === "") return;
    const record = await markHelpSeen(who, surface, mark);
    if (!known) helpOpened(surface, record);
  } catch {
    /* the dot is a nicety: a failed write never troubles help */
  }
}

interface Item {
  callout: HelpCallout;
  target: HTMLElement;
  marker: HTMLElement;
  line: HTMLElement;
  title: string;
  text: string;
  /** The part of the thing that can be seen now, or null. */
  box: Box | null;
  /** Its marker's box, or null. */
  spot: Box | null;
}

const px = (n: number): string => `${Math.round(n)}px`;
const put = (node: HTMLElement, x: number, y: number): void => {
  node.style.left = px(x);
  node.style.top = px(y);
};
/** A drawing may be a line with no height (a straight arrow): it is on
 *  show, and is given a little room so it can be marked and pointed at. */
const FLAT = 10;
const flat = (node: Element, r: DOMRect): boolean => node instanceof SVGElement && (r.width > 0) !== (r.height > 0);
const shown = (node: Element): boolean => {
  const r = node.getBoundingClientRect();
  return (r.width > 0 && r.height > 0) || flat(node, r);
};
const boxOf = (node: Element): Box => {
  const r = node.getBoundingClientRect();
  if (flat(node, r)) return r.width > 0 ? { x: r.left, y: r.top - FLAT / 2, w: r.width, h: FLAT } : { x: r.left - FLAT / 2, y: r.top, w: FLAT, h: r.height };
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const named = (id: string): string => `[data-help~="${id}"]`;

/** A thing's own words, for "{label}": a button's text; a field's label
 *  (its first text, without the required star or a counter); else what
 *  it says to a screen reader, else its text. */
function labelOf(target: HTMLElement): string {
  const lab = target.querySelector<HTMLElement>(":scope > .app-field-label, :scope > .ltk-field-label, :scope > .ltk-mw-label, :scope > .ltk-cs-field-label");
  if (lab !== null) {
    const first = Array.from(lab.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
    return cleanLabel(first?.textContent ?? lab.textContent ?? "");
  }
  return cleanLabel(target.textContent ?? "") || cleanLabel(target.getAttribute("aria-label") ?? "") || cleanLabel(typeof target.title === "string" ? target.title : "");
}

/** The part of an element that can be seen: inside the window and
 *  inside every scrolling box it sits in. */
function seen(node: Element, clips: Map<Element, Box | null>): Box | null {
  let box: Box | null = intersect(boxOf(node), { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
  for (let a = node.parentElement; box !== null && a !== null && a !== document.documentElement; a = a.parentElement) {
    let clip = clips.get(a);
    if (clip === undefined) {
      const s = getComputedStyle(a);
      clip = s.overflowX !== "visible" || s.overflowY !== "visible" ? boxOf(a) : null;
      clips.set(a, clip);
    }
    if (clip !== null) box = intersect(box, clip);
  }
  return box;
}

function mount(surface: HelpSurface, at: HelpAt, link: string): { close: () => void } {
  ensureStylesheet("app-help-css", HELP_CSS);
  const ids = surface.callouts.map((c) => c.id);
  const byId = new Map(surface.callouts.map((c) => [c.id, c]));

  const layer = el("div", "app-help-layer");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", `Help: ${surface.title}`);
  const veil = el("div", "app-help-veil");
  const ring = el("div", "app-help-ring");
  ring.hidden = true;
  const marks = el("div", "app-help-marks");
  const list = el("aside", "app-help-list");
  const head = el("div", "app-help-head");
  head.appendChild(el("span", undefined, surface.title));
  const x = el("button", "app-btn app-help-close", "✕") as HTMLButtonElement;
  x.type = "button";
  x.title = "Close help";
  x.setAttribute("aria-label", "Close help");
  head.appendChild(x);
  const lines = el("ol", "app-help-items");
  lines.tabIndex = 0;
  lines.setAttribute("role", "listbox");
  lines.setAttribute("aria-label", surface.title);
  list.append(head, lines);
  // "More about this screen" (stage 3): the screen's own link, or the
  // one for every screen; at the foot of the list, and beside "Close
  // help" where there is no list. It opens a new browser tab.
  const moreLink = (cls: string): HTMLAnchorElement => {
    const a = el("a", `app-link ${cls}`, "More about this screen") as HTMLAnchorElement;
    a.href = link;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  };
  const more = link !== "" ? moreLink("app-help-more") : null;
  const moreNarrow = link !== "" ? moreLink("app-help-more app-help-more-narrow") : null;
  if (more !== null) {
    const foot = el("div", "app-help-foot");
    foot.appendChild(more);
    list.appendChild(foot);
  }
  // the button that opened help lies under the veil: a copy of it is
  // drawn above, dark, and closes help
  const again = el("button", "app-btn app-help-again") as HTMLButtonElement;
  again.type = "button";
  again.title = "Close help";
  again.setAttribute("aria-label", "Close help");
  const bubble = el("div", "app-help-bubble");
  bubble.hidden = true;
  const done = el("button", "app-btn app-btn-primary app-help-done", "Close help") as HTMLButtonElement;
  done.type = "button";
  const narrowFoot = el("div", "app-help-narrowfoot");
  if (moreNarrow !== null) narrowFoot.appendChild(moreNarrow);
  narrowFoot.appendChild(done);
  layer.append(veil, ring, marks, list, bubble, again, narrowFoot);
  // a press on help stays in help: a menu or a pane under it closes on a
  // press outside itself (the register's Filters did)
  for (const t of ["pointerdown", "mousedown", "touchstart"]) layer.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  document.body.appendChild(layer);

  let items: Item[] = [];
  let active = -1;
  let side: "left" | "right" = "right";
  /** The side a press on a line moved the list to (its thing lay under it). */
  let forced: "left" | "right" | null = null;
  let narrow = false;
  let closed = false;

  const ownButton = (): HTMLElement | null => at.button();
  /** The surface is still on show: a screen still says it is this one
   *  (it stops saying so in its phone layout); a popup still has its "?". */
  const stillHere = (): boolean => at.root.isConnected && ownButton() !== null && (!at.root.hasAttribute("data-help-surface") || at.root.getAttribute("data-help-surface") === surface.id);
  const buttonBox = (): Box | null => {
    const own = ownButton();
    return own !== null && shown(own) ? boxOf(own) : null;
  };
  /** The things that stand alone (not one of many), as last found:
   *  the list starts under those at the head of its column. */
  let alone: Box[] = [];
  /** Where the list is, on the side it has. */
  const listAt = (): Box => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const b = buttonBox();
    return listBox(side, vw, vh, listTop(side, b !== null ? [...alone, b] : alone, vw, vh));
  };
  const find = (id: string, within: ParentNode): HTMLElement[] => Array.from(within.querySelectorAll<HTMLElement>(named(id))).filter(shown);

  /** Which callouts have their thing on the screen, and which element. */
  const resolve = (): { callout: HelpCallout; target: HTMLElement }[] => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clips = new Map<Element, Box | null>();
    const tops = surface.callouts.filter((c) => partOf(c, ids) === "");
    const cands = new Map(tops.map((c) => [c.id, find(c.id, at.root)]));
    narrow = vw < NARROW_BELOW;
    alone = [];
    for (const l of cands.values()) {
      const b = l.length === 1 ? seen(l[0]!, clips) : null;
      if (b !== null) alone.push(b);
    }
    if (!narrow) side = forced ?? listSide(alone, vw, vh, buttonBox());
    const cover = narrow ? null : listAt();
    const chosen = new Map<string, HTMLElement | null>();
    /** Every element on show that a callout could point at: all of
     *  them for one that stands alone, those inside its parent's
     *  example for a part. */
    const all = new Map<string, HTMLElement[]>();
    /** ONE of several: the first in view with the most parts, clear of
     *  the list before under it. */
    const example = (c: HelpCallout, list: HTMLElement[]): HTMLElement | null => {
      if (list.length <= 1) return list[0] ?? null;
      const parts = surface.callouts.filter((o) => partOf(o, ids) === c.id);
      const pick = pickExample(
        list.map((node) => {
          const b = seen(node, clips);
          return {
            inView: b !== null,
            covered: b !== null && cover !== null && overlaps(b, cover),
            parts: parts.filter((k) => node.matches(named(k.id)) || find(k.id, node).length > 0).length,
          };
        })
      );
      return list[pick] ?? null;
    };
    const within = (host: HTMLElement, id: string): HTMLElement[] => (host.matches(named(id)) ? [host] : find(id, host));
    const targetOf = (c: HelpCallout): HTMLElement | null => {
      if (chosen.has(c.id)) return chosen.get(c.id) ?? null;
      chosen.set(c.id, null); // (a callout "in" itself by mistake ends here)
      const p = byId.get(partOf(c, ids));
      let node: HTMLElement | null;
      if (!p) {
        all.set(c.id, cands.get(c.id) ?? []);
        node = example(c, all.get(c.id)!);
      } else {
        // a part is looked for on its parent's example first. Where the
        // example has none (the one tile with a description carries no
        // charts) it is marked on the first other one that has it: a
        // part that IS on the screen is never left out.
        const host = targetOf(p);
        const here = host !== null ? within(host, c.id) : [];
        const elsewhere = here.length > 0 ? [] : (all.get(p.id) ?? []).flatMap((o) => within(o, c.id));
        all.set(c.id, here.length > 0 ? here : elsewhere);
        node = example(c, all.get(c.id)!);
      }
      chosen.set(c.id, node);
      return node;
    };
    const out: { callout: HelpCallout; target: HTMLElement }[] = [];
    for (const c of surface.callouts) {
      const target = targetOf(c);
      if (target !== null) out.push({ callout: c, target });
    }
    return out;
  };

  const showRing = (): void => {
    const b = active >= 0 ? (items[active]?.box ?? null) : null;
    ring.hidden = b === null;
    if (b === null) return;
    put(ring, b.x - 4, b.y - 4);
    ring.style.width = px(b.w + 8);
    ring.style.height = px(b.h + 8);
  };

  const hideBubble = (): void => {
    bubble.hidden = true;
  };
  const showBubble = (i: number): void => {
    const it = items[i];
    if (!it || it.spot === null) return;
    bubble.replaceChildren(el("div", "app-help-title", `${i + 1}. ${it.title}`), el("div", "app-help-text", it.text));
    bubble.hidden = false;
    placePopup(bubble, { left: it.spot.x, top: it.spot.y, right: it.spot.x + it.spot.w, bottom: it.spot.y + it.spot.h });
  };

  /** Light a callout: its marker, its line and a ring round its thing.
   *  `fromScreen`: it was pointed at on the screen, so bring its line
   *  into view in the list. */
  const activate = (i: number, fromScreen: boolean): void => {
    if (i === active || !items[i]) return;
    items[active]?.marker.classList.remove("app-help-marker-on");
    items[active]?.line.classList.remove("app-help-item-on");
    items[active]?.line.setAttribute("aria-selected", "false");
    active = i;
    const it = items[i]!;
    it.marker.classList.add("app-help-marker-on");
    it.line.classList.add("app-help-item-on");
    it.line.setAttribute("aria-selected", "true");
    lines.setAttribute("aria-activedescendant", it.line.id);
    if (fromScreen && !narrow) it.line.scrollIntoView({ block: "nearest" });
    showRing();
  };

  /** A press on a line: bring its thing into view, and move the list
   *  off it when the list lies over its marker. */
  const reveal = (i: number): void => {
    const it = items[i];
    if (!it) return;
    activate(i, false);
    if (it.box === null) {
      it.target.scrollIntoView({ block: "center" });
      return;
    }
    if (!narrow && it.spot !== null && overlaps(it.spot, listAt())) {
      forced = side === "right" ? "left" : "right";
      build();
    }
  };

  const layout = (): void => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clips = new Map<Element, Box | null>();
    for (const it of items) it.box = seen(it.target, clips);
    // (a scroll moves the heads of the columns: read where they are now)
    const lone = new Map<string, number>();
    for (const it of items) {
      const top = partOf(it.callout, ids) === "" ? it.callout.id : "";
      if (top !== "") lone.set(top, at.root.querySelectorAll(named(top)).length);
    }
    alone = items.filter((it) => it.box !== null && lone.get(it.callout.id) === 1).map((it) => it.box!);
    const spots = placeMarkers(
      items.map((it) => (it.box !== null ? { box: it.box, at: it.callout.at ?? "" } : null)),
      vw,
      vh
    );
    items.forEach((it, i) => {
      const p = spots[i] ?? null;
      it.spot = p !== null ? { x: p.x, y: p.y, w: MARKER, h: MARKER } : null;
      it.marker.hidden = p === null;
      if (p !== null) put(it.marker, p.x, p.y);
    });
    list.hidden = narrow;
    narrowFoot.hidden = !narrow;
    if (!narrow) {
      const lb = listAt();
      put(list, lb.x, lb.y);
      list.style.maxHeight = px(lb.h);
    }
    const own = ownButton();
    again.hidden = own === null || !shown(own);
    if (own !== null && shown(own)) {
      // the same face as the button under it (its icon and its word)
      again.className = `${own.className} app-help-again`;
      again.replaceChildren(...Array.from(own.childNodes).map((n) => n.cloneNode(true)));
      const b = boxOf(own);
      put(again, b.x, b.y);
      again.style.width = px(b.w);
      again.style.height = px(b.h);
    }
    if (!bubble.hidden) {
      if (narrow && active >= 0) showBubble(active);
      else hideBubble();
    }
    showRing();
  };

  /** Find the things again and draw. With the same things in the same
   *  order (a redraw that changed nothing we mark) only their places
   *  are read again: the list is not rebuilt under the pointer. */
  const build = (): void => {
    const found = resolve();
    const same = found.length > 0 && found.length === items.length && found.every((f, i) => f.target === items[i]!.target && f.callout === items[i]!.callout);
    if (same) {
      layout();
      return;
    }
    const keep = active >= 0 ? (items[active]?.callout.id ?? "") : "";
    active = -1;
    marks.replaceChildren();
    lines.replaceChildren();
    lines.removeAttribute("aria-activedescendant");
    items = found.map(({ callout, target }, i) => {
      const label = labelOf(target);
      const title = fillLabel(callout.title, label);
      const text = fillLabel(callout.text, label);
      const marker = el("div", "app-help-marker", String(i + 1));
      marker.setAttribute("aria-hidden", "true");
      marker.addEventListener("mouseenter", () => activate(i, true));
      marker.addEventListener("click", () => {
        activate(i, true);
        if (narrow) showBubble(i);
      });
      marks.appendChild(marker);
      const line = el("li", "app-help-item");
      line.id = `app-help-item-${i}`;
      line.setAttribute("role", "option");
      line.setAttribute("aria-selected", "false");
      const words = el("div");
      words.append(el("div", "app-help-title", title), el("div", "app-help-text", text));
      line.append(el("span", "app-help-num", String(i + 1)), words);
      line.addEventListener("mouseenter", () => activate(i, false));
      line.addEventListener("click", () => reveal(i));
      lines.appendChild(line);
      return { callout, target, marker, line, title, text, box: null, spot: null };
    });
    // a screen with nothing on it yet (no rows, no interfaces)
    if (items.length === 0) lines.appendChild(el("li", "app-help-text app-help-none", "There is nothing on this screen to explain yet."));
    layout();
    const back = items.findIndex((it) => it.callout.id === keep);
    if (back >= 0) activate(back, false);
  };

  // ---- the screen under the veil: pointing and pressing light a thing,
  // and neither reaches it
  const under = (e: MouseEvent): number =>
    hitTarget(
      items.map((it) => it.box),
      e.clientX,
      e.clientY
    );
  veil.addEventListener("mousemove", (e) => {
    const i = under(e);
    if (i >= 0) activate(i, true);
  });
  veil.addEventListener("click", (e) => {
    const i = under(e);
    if (i < 0) {
      hideBubble();
      return;
    }
    activate(i, true);
    if (narrow) showBubble(i);
  });
  // the wheel still scrolls what is under the veil: a long screen can be
  // read to its foot with help on
  veil.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const below = document.elementsFromPoint(e.clientX, e.clientY).find((n) => !layer.contains(n)) ?? null;
      for (let a: Element | null = below; a !== null; a = a.parentElement) {
        const s = getComputedStyle(a);
        const scrolls = (s.overflowY === "auto" || s.overflowY === "scroll") && a.scrollHeight > a.clientHeight;
        const sideways = (s.overflowX === "auto" || s.overflowX === "scroll") && a.scrollWidth > a.clientWidth;
        if (scrolls || sideways) {
          a.scrollBy({ top: e.deltaY, left: e.deltaX });
          return;
        }
      }
      window.scrollBy({ top: e.deltaY, left: e.deltaX });
    },
    { passive: false }
  );

  // ---- keys: every one stops here while help is open. Caught at the
  // WINDOW, before the page: a popup under help listens for Escape at
  // the document and would close itself too.
  const onKey = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key === "Escape" || (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = stepActive(active, e.key === "ArrowDown" ? 1 : -1, items.length);
      if (n < 0) return;
      activate(n, true);
      if (items[n]!.box === null) items[n]!.target.scrollIntoView({ block: "center" });
      if (narrow) showBubble(n);
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && document.activeElement === lines && active >= 0) {
      e.preventDefault();
      reveal(active);
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      // the keyboard stays in help: the list, the link, then ✕
      const stops: HTMLElement[] = narrow ? [...(moreNarrow !== null ? [moreNarrow] : []), done] : [lines, ...(more !== null ? [more] : []), x];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      stops[(at + 1) % stops.length]!.focus({ preventScroll: true });
    }
  };
  window.addEventListener("keydown", onKey, true);

  // ---- following the screen: a redraw, a scroll, a resize
  let frame = 0;
  let whole = false;
  const follow = (rebuild: boolean): void => {
    whole = whole || rebuild;
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const all = whole;
      whole = false;
      if (closed) return;
      // the screen went (another tab, the phone's layout): so does help
      if (!stillHere()) {
        close();
        return;
      }
      if (all) build();
      else layout();
    });
  };
  const watcher = new MutationObserver(() => follow(true));
  watcher.observe(at.root, { childList: true, subtree: true });
  const onResize = (): void => follow(true);
  const onScroll = (): void => follow(false);
  window.addEventListener("resize", onResize);
  document.addEventListener("scroll", onScroll, true);

  function close(): void {
    if (closed) return;
    closed = true;
    watcher.disconnect();
    if (frame !== 0) cancelAnimationFrame(frame);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("scroll", onScroll, true);
    layer.remove();
    current = null;
    // the keyboard goes back to the "?" it came from
    ownButton()?.focus({ preventScroll: true });
  }
  x.addEventListener("click", close);
  again.addEventListener("click", close);
  done.addEventListener("click", close);

  build();
  (narrow ? done : lines).focus({ preventScroll: true });
  return { close };
}
