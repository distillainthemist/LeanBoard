// The field document interface — the page a frontline person sees
// (field-interface-plan-2026-11-29.md, stage 2).
//
// No hub, no tabs: a name, a button back to LeanBoard, a breadcrumb, one
// search box, up to three steps of tiles, then a list of approved
// documents. Ben's rule for its speed: NOTHING is read before the tiles
// show (they come from the saved definition, kept on the device after
// the first visit) and no document is read before the list.
//
// The page talks to the world through a `FieldSource` it is handed, so
// the harness and the builder's live preview run this same code on
// their own data — and so this module pulls in no connector itself.

import { clear, el } from "../../../../shared/ui/dom";
import { fileTypeChip } from "../../../../shared/ui/format";
import { copyText } from "../../../../shared/ui/clipboard";
import { ownerCell } from "../registerCells";
import { qrSvg } from "../../../../shared/ui/qr";
import { DocRow, LIBRARY_SLOT, formatDayMonthShortYear, splitNameForEllipsis } from "../rows";
import { KeptList, KeyValue, fetchedWords, forgetInterface, keepDefinition, keepList, keptDefinition, keptList } from "./cache";
import {
  FieldColumn,
  FieldInterface,
  FieldLibrary,
  LibraryAsk,
  PICK_ALL,
  PICK_FAVOURITES,
  PICK_OTHER,
  cleanPicks,
  crumbsOf,
  fieldHash,
  libraryAsk,
  parseFieldHash,
  parseInterface,
  pathOf,
  picksAfter,
  placeOf,
  rowAtPlace,
  serializeInterface,
  stepHeading,
  tileName,
  tilesAt,
} from "./model";

export interface FieldPage {
  rows: DocRow[];
  next: string;
  error: string;
}

export interface FieldSource {
  /** The interface as stored now; null = there is none by that id. */
  definition: (id: string) => Promise<FieldInterface | null>;
  /** One page of one library's documents for an ask. */
  page: (d: FieldInterface, lib: FieldLibrary, ask: LibraryAsk, next: string, limit: number) => Promise<FieldPage>;
  /** Open a document, whole, in the viewer. May hand back the viewer's
   *  close, so leaving the page does not leave a document open over it;
   *  `closed` is called when the person closes the viewer themselves. */
  open: (d: FieldInterface, row: DocRow, closed: () => void) => (() => void) | void;
  /** The link to a place, for "Copy link to this place" and its QR code. */
  linkTo: (id: string, picks: string[]) => string;
  /** What a place's QR CODE carries, where that differs from its link:
   *  the Power Apps mobile deep link, so a phone's camera opens the app
   *  and not the browser. Absent = the link itself. */
  codeTo?: (id: string, picks: string[]) => string;
  /** What a person can do with a document beyond opening it (stage 3).
   *  Absent in the builder's preview. */
  extras?: FieldExtras;
}

export interface FieldExtras {
  /** The link to one document; "" = it has none to give. */
  docLink: (row: DocRow) => string;
  /** "Flag for review": the document flag, to its owners. */
  flag: (d: FieldInterface, row: DocRow) => void;
  /** "Report a problem": the app's own report, from the page's menu —
   *  this page has no top bar to carry the ⚐ Report button. */
  reportProblem: (d: FieldInterface, place: string) => void;
  /** "Scan" (stage 7): open the camera and read a LeanBoard QR code.
   *  It hands back a place to go to, or a document to open; returns
   *  the scanner's closer. Absent = no Scan button. */
  scan?: (on: { place: (hash: string) => void; doc: (listId: string, itemId: number) => void }) => () => void;
  /** The person's starred documents, each with the list's columns
   *  where its library carries them. */
  favourites: (d: FieldInterface) => Promise<DocRow[]>;
  isFavourite: (row: DocRow) => boolean;
  /** Star or unstar; resolves to whether it is starred now. */
  toggleFavourite: (row: DocRow) => Promise<boolean>;
}

export interface FieldPageOpts {
  /** The route: "#/find/<id>/<pick>/…". */
  hash: string;
  source: FieldSource;
  /** Go to another place (the host changes the route). */
  navigate: (hash: string) => void;
  /** "Open full app". */
  openApp: () => void;
  /** Where things are kept on the device; null = nowhere. */
  store: KeyValue | null;
  /** The app's logo (a data: image), "" when it has none or it has not
   *  arrived yet — it is read again when the app says it has
   *  ("ltk-brand"). */
  logo?: () => string;
  /** The builder's preview: this definition, as it is being edited —
   *  nothing is read from or kept on the device. */
  draft?: FieldInterface;
  /** The builder's preview after a Check: how many approved documents
   *  sit under a tile (undefined = say nothing). */
  counts?: (step: number, tileId: string) => number | undefined;
  now?: () => Date;
}

/** Rows asked of each library per page. */
const PAGE = 100;
/** "Other" sifts a place's documents in the browser; past this many it
 *  says the place is too large to sift. */
export const OTHER_CAP = 5000;

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

/** A row with the two values the feed does not put among a row's
 *  columns: which library it came from, and when it was last changed —
 *  so "Library" and "Modified" can be list columns like any other. */
export function withOwn(row: DocRow, lib: { title: string }): DocRow {
  const values: Record<string, string> = { ...row.values, [LIBRARY_SLOT]: lib.title };
  if ((values["Modified."] ?? "") === "" && row.modified !== "") values["Modified."] = row.modified;
  return { ...row, values };
}

/** A date column's value as ISO, "" when it has none. The feed brings a
 *  date AS ISO in the value itself ("2026-10-09T07:00:00Z" — the
 *  register's cells humanise the same way); a feed that brings the
 *  site's own spelling carries the ISO beside it under "<col>.". */
export function isoOf(col: FieldColumn, values: Record<string, string>): string {
  const twin = values[`${col.internal}.`] ?? "";
  if (twin !== "") return twin;
  const raw = values[col.internal] ?? "";
  return /^\d{4}-\d{2}-\d{2}(T|$)/.test(raw) ? raw : "";
}

/** A cell's text for a column, as the list shows it. */
export function cellText(col: FieldColumn, values: Record<string, string>): string {
  const raw = values[col.internal] ?? "";
  if (col.kind === "date") {
    const iso = isoOf(col, values);
    return iso !== "" ? formatDayMonthShortYear(iso) : raw;
  }
  if (col.kind === "person") return raw.split(";")[0].trim();
  return raw;
}

/** The rows in the order the list shows them. */
export function sortRows(rows: DocRow[], sort: { key: string; dir: 1 | -1 }, columns: FieldColumn[]): DocRow[] {
  const col = columns.find((c) => c.internal === sort.key);
  const keyOf = (r: DocRow): string => {
    if (col === undefined) return r.name.toLowerCase();
    if (col.kind === "date") return isoOf(col, r.values) || (r.values[col.internal] ?? "");
    return cellText(col, r.values).toLowerCase();
  };
  return [...rows].sort((a, b) => {
    const ka = keyOf(a);
    const kb = keyOf(b);
    return (ka < kb ? -1 : ka > kb ? 1 : a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1) * sort.dir;
  });
}

export function mountFieldPage(parent: HTMLElement, o: FieldPageOpts): () => void {
  const now = o.now ?? (() => new Date());
  const at = parseFieldHash(o.hash);
  const root = el("div", "app-fi");
  parent.appendChild(root);
  let dead = false;
  let closeOpened: (() => void) | null = null;
  /** The scanner, while it is open: closed with the page, so a camera
   *  is never left running behind it. */
  let closeScanner: (() => void) | null = null;
  let stopResize: (() => void) | null = null;

  /** Open a document. While it is open, Back — and a phone's Back key —
   *  CLOSES THE DOCUMENT and leaves the person on the list; it used to
   *  go up a step as well. One history entry is added for the document
   *  and taken away again when it is closed by its own button. */
  const openDoc = (d: FieldInterface, row: DocRow) => {
    closeOpened?.();
    let pushed = false;
    if (o.draft === undefined) {
      try {
        history.pushState({ ltkFieldDoc: true }, "");
        pushed = true;
      } catch {
        pushed = false;
      }
    }
    const onPop = () => {
      window.removeEventListener("popstate", onPop);
      pushed = false;
      closeViewer?.();
      closeOpened = null;
    };
    if (pushed) window.addEventListener("popstate", onPop);
    const closeViewer =
      o.source.open(d, row, () => {
        // closed by its own button: take the document's entry back out
        window.removeEventListener("popstate", onPop);
        closeOpened = null;
        if (pushed) {
          pushed = false;
          try {
            history.back();
          } catch {
            /* the entry stays; Back then does nothing visible once */
          }
        }
      }) ?? null;
    closeOpened = () => {
      window.removeEventListener("popstate", onPop);
      closeViewer?.();
    };
  };
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (!dead) fn();
    }, ms);
    timers.add(t);
  };
  const teardown = () => {
    dead = true;
    for (const t of timers) clearTimeout(t);
    stopResize?.();
    closeOpened?.();
    closeScanner?.();
    window.removeEventListener("ltk-brand", onBrand);
    root.remove();
  };
  /** The logo is read by the app's shell after it boots: when it lands,
   *  the bar already on the page takes it. */
  const onBrand = () => {
    const img = root.querySelector<HTMLImageElement>(".app-fi-logo");
    const src = o.logo?.() ?? "";
    if (img && src !== "") {
      img.src = src;
      img.hidden = false;
    }
  };
  window.addEventListener("ltk-brand", onBrand);

  const say = (title: string, text: string) => {
    clear(root);
    const box = el("div", "app-fi-message");
    box.append(el("div", "app-fi-message-h", title), el("div", "app-fi-message-t", text));
    const back = btn("Open full app", "app-btn");
    back.addEventListener("click", o.openApp);
    box.appendChild(back);
    root.appendChild(box);
  };
  if (at === null) {
    say("This link names no interface", "Ask whoever gave you the link for a new one.");
    return teardown;
  }

  // ---- the definition: the device's copy first, the stored one behind it
  let def: FieldInterface | null = o.draft ?? null;
  if (def === null) {
    const kept = keptDefinition(o.store, at.id);
    if (kept !== "") def = parseInterface(kept, { id: at.id });
    if (def !== null && def.steps.length === 0) def = null;
  }
  let query = at.query;
  let sort: { key: string; dir: 1 | -1 } | null = null;
  // a list or a search in flight: a newer one makes an older answer stale
  let asked = 0;

  const render = () => {
    if (dead || def === null) return;
    const d = def;
    const picks = cleanPicks(d, at.picks);
    const place = placeOf(d, picks);
    clear(root);

    // ---- the top bar, as the main app's: the app's logo and a fixed
    // title, flush with the window's edges (Ben, 2026-11-30). The title
    // is "Documents" on every interface — the breadcrumb's first crumb
    // carries the interface's own name.
    const bar = el("header", "app-fi-bar");
    const brand = el("span", "app-fi-brand");
    const logo = el("img", "app-logo app-fi-logo") as HTMLImageElement;
    logo.alt = "";
    const src = o.logo?.() ?? "";
    if (src !== "") logo.src = src;
    else logo.hidden = true;
    brand.append(logo, el("span", "app-fi-title", "Documents"));
    bar.appendChild(brand);
    const tools = el("span", "app-fi-bartools");
    // "Scan": a code on a wall, a cabinet or a printed sheet, read
    // without leaving the page — a place is gone to, a document opens
    // over the page the person is on
    const scan = o.source.extras?.scan;
    if (scan !== undefined) {
      const sb = btn("Scan QR code", "app-btn app-btn-bar app-fi-scanbtn");
      sb.title = "Scan a LeanBoard QR code with this device's camera";
      sb.addEventListener("click", () => {
        closeScanner?.();
        closeScanner = scan({
          place: (hash) => o.navigate(hash),
          // the code names the document by library and item: the viewer
          // reads the rest, as it does for any row
          doc: (listId, itemId) => openDoc(d, { id: itemId, uniqueId: "", name: "", ext: "", serverUrl: "", listId, modified: "", values: {} }),
        });
      });
      tools.appendChild(sb);
    }
    const app = btn("Open full app", "app-btn app-btn-bar app-fi-openapp");
    app.title = "Leave this page for the Documents screen in LeanBoard";
    app.addEventListener("click", o.openApp);
    tools.appendChild(app);
    bar.appendChild(tools);
    root.appendChild(bar);

    const main = el("main", "app-fi-main");
    root.appendChild(main);
    stopResize?.();
    // by the page's own width, not the window's (the preview is a pane)
    const fit = () => {
      main.classList.toggle("app-fi-narrow", main.clientWidth < 640);
      // a phone's bar: the same things, a little smaller, so the logo,
      // the title and both buttons stay on one line
      root.classList.toggle("app-fi-slim", root.clientWidth < 520);
    };
    fit();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(fit);
      ro.observe(main);
      stopResize = () => ro.disconnect();
    }

    // ---- the breadcrumb: always there, each earlier crumb a way back up
    const crumbs = crumbsOf(d, picks);
    const nav = el("nav", "app-fi-crumbs");
    nav.setAttribute("aria-label", "Where you are");
    crumbs.forEach((c, n) => {
      if (n > 0) nav.appendChild(el("span", "app-fi-crumbsep", "›"));
      if (n === crumbs.length - 1) {
        const here = el("span", "app-fi-crumb-here", c.label);
        here.setAttribute("aria-current", "location");
        nav.appendChild(here);
      } else {
        const b = btn(c.label, "app-link app-fi-crumb");
        b.addEventListener("click", () => o.navigate(fieldHash(d.id, c.picks)));
        nav.appendChild(b);
      }
    });
    main.appendChild(nav);

    // ---- the heading row: where you are, and one search box scoped to it
    const scope = crumbs[crumbs.length - 1].label;
    const head = el("div", "app-fi-head");
    const titles = el("div", "app-fi-headtitles");
    const h1 = el("h1", "app-fi-h1", "");
    const sub = el("div", "app-fi-sub", "");
    titles.append(h1, sub);
    const searchWrap = el("div", "app-fi-search");
    const search = el("input", "app-input app-fi-searchbox") as HTMLInputElement;
    search.type = "search";
    search.value = query;
    search.placeholder = place.kind === "list" ? "Search this list" : `Search ${scope}`;
    search.setAttribute("aria-label", search.placeholder);
    search.autocomplete = "off";
    const more = btn("⋮", "app-btn app-fi-more");
    more.setAttribute("aria-label", "More: copy a link to this place");
    more.title = "Copy a link to this place";
    searchWrap.append(search, more);
    head.append(titles, searchWrap);
    main.appendChild(head);
    const content = el("div", "app-fi-content");
    main.appendChild(content);

    more.addEventListener("click", () => openPlaceMenu(more, d, picks));

    const showTiles = () => {
      if (place.kind !== "step") return;
      const n = place.step;
      h1.textContent = stepHeading(d, n);
      sub.textContent = `Step ${n + 1} of ${d.steps.length}`;
      clear(content);
      const grid = el("div", "app-fi-tiles");
      const go = (pick: string) => o.navigate(fieldHash(d.id, picksAfter(d, picks, n, pick)));
      // "My favourites" leads the first step: the few documents a person
      // reopens every week are one tap away
      if (n === 0 && o.source.extras !== undefined) {
        const b = btn("", "app-fi-tile app-fi-tile-fav");
        b.append(el("span", "app-fi-tilestar", "★"), el("span", "app-fi-tilename", "My favourites"));
        b.addEventListener("click", () => go(PICK_FAVOURITES));
        grid.appendChild(b);
      }
      for (const t of tilesAt(d, n, picks)) {
        const b = btn("", "app-fi-tile");
        b.appendChild(el("span", "app-fi-tilename", tileName(t)));
        if (t.short !== "" && t.short !== t.label) b.title = t.label;
        const count = o.counts?.(n, t.id);
        if (count !== undefined) b.appendChild(el("span", `app-fi-tilecount${count === 0 ? " app-fi-tilecount-none" : ""}`, count === 0 ? "No documents" : count === 1 ? "1 document" : `${count.toLocaleString()} documents`));
        b.addEventListener("click", () => go(t.id));
        grid.appendChild(b);
      }
      // "Other" then "All": always last, and drawn apart from the values
      if (d.steps[n].other) {
        const b = btn("", "app-fi-tile app-fi-tile-aside");
        b.append(el("span", "app-fi-tilename", "Other"), el("span", "app-fi-tilehint", "Anything not on a tile"));
        b.addEventListener("click", () => go(PICK_OTHER));
        grid.appendChild(b);
      }
      if (d.steps[n].all) {
        const b = btn("", "app-fi-tile app-fi-tile-aside");
        b.append(el("span", "app-fi-tilename", n === 0 ? "All documents" : "All"), el("span", "app-fi-tilehint", n === 0 ? "Skip this step" : `Everything in ${scope}`));
        b.addEventListener("click", () => go(PICK_ALL));
        grid.appendChild(b);
      }
      if (grid.childElementCount === 0) content.appendChild(el("div", "app-fi-empty-t", "This step has nothing to choose from."));
      else content.appendChild(grid);
    };

    /** The list at this place, or the search results within it. */
    const showList = (words: string) => {
      const mine = ++asked;
      const searching = words.trim() !== "";
      const placeKey = pathOf(picks) || "top";
      // the list's title is the path walked, less the "All"s: "Carbon ·
      // Green carbon · Procedure"
      const walked = crumbs
        .slice(1)
        .map((c) => c.label)
        .filter((l) => l !== "All");
      h1.textContent = searching ? `Results for “${words.trim()}”` : walked.length > 0 ? walked.join(" · ") : d.name;
      sub.textContent = "";
      clear(content);
      const status = el("div", "app-fi-status", "");
      const listBox = el("div", "app-fi-list");
      const foot = el("div", "app-fi-foot", "");
      content.append(status, listBox, foot);

      let rows: DocRow[] = [];
      const nexts = new Map<string, string>(); // listId → paging token ("" = done)
      const libs = d.libraries.map((lib) => ({ lib, ask: libraryAsk(d, picks, lib, words) })).filter((x): x is { lib: FieldLibrary; ask: LibraryAsk } => x.ask !== null);
      const other = picks.includes(PICK_OTHER);

      const paint = (from: KeptList<DocRow> | null, loading: boolean) => {
        clear(listBox);
        const shown = sortRows(rows, sort ?? d.sort, d.columns);
        const count = `${shown.length}${[...nexts.values()].some((x) => x !== "") ? "+" : ""} approved document${shown.length === 1 && [...nexts.values()].every((x) => x === "") ? "" : "s"}`;
        sub.textContent = loading && shown.length === 0 ? "" : searching ? `${count} in ${scope}` : count;
        status.textContent = from !== null ? `${fetchedWords(from.at, now())}. Checking for changes…` : "";
        status.style.display = status.textContent === "" ? "none" : "";
        if (shown.length === 0) {
          if (loading) listBox.appendChild(el("div", "app-loading-line", "Finding the documents…"));
          else listBox.appendChild(emptyState(searching));
          return;
        }
        const table = tableFor(d.columns.length);
        table.setAttribute("role", "table");
        const cur = sort ?? d.sort;
        const headRow = el("div", "app-doclist-head app-fi-tr");
        headRow.setAttribute("role", "row");
        // the register's own header cells: the label, and ▴ / ▾ on the
        // column the list is sorted by
        const sortBtn = (label: string, key: string): HTMLElement => {
          const on = cur.key === key;
          const b = btn(`${label}${on ? (cur.dir === 1 ? " \u25b4" : " \u25be") : ""}`, `app-doclist-h app-doclist-hsort${on ? " app-doclist-hsort-on" : ""}`);
          b.setAttribute("role", "columnheader");
          b.title = on ? "Reverse the sort" : `Sort by ${label.toLowerCase()}`;
          b.addEventListener("click", () => {
            sort = { key, dir: on ? (cur.dir === 1 ? -1 : 1) : 1 };
            paint(null, false);
          });
          return b;
        };
        headRow.appendChild(sortBtn("Document", "name"));
        for (const c of d.columns) headRow.appendChild(sortBtn(c.label, c.internal));
        if (o.source.extras !== undefined) headRow.appendChild(el("span", "app-doclist-h", ""));
        table.appendChild(headRow);
        for (const r of shown) table.appendChild(rowFor(d, r, d.columns, () => paint(null, false)));
        listBox.appendChild(table);
        clear(foot);
        if ([...nexts.values()].some((x) => x !== "")) {
          const m = btn("Show more", "app-btn");
          m.addEventListener("click", () => {
            m.disabled = true;
            m.textContent = "Loading…";
            void load(false);
          });
          foot.appendChild(m);
        }
      };

      const emptyState = (inSearch: boolean): HTMLElement => {
        const box = el("div", "app-fi-empty");
        box.appendChild(el("div", "app-fi-empty-h", inSearch ? "No documents match" : "No approved documents here"));
        box.appendChild(el("div", "app-fi-empty-t", inSearch ? "Clear the search, or go back up a level." : "Nothing is filed here yet. Go back up a level, or search."));
        const acts = el("div", "app-fi-empty-acts");
        if (inSearch) {
          const c = btn("Clear search", "app-btn");
          c.addEventListener("click", () => {
            query = "";
            render();
          });
          acts.appendChild(c);
        }
        if (crumbs.length > 1) {
          const up = btn(`Back to ${crumbs[crumbs.length - 2].label}`, "app-btn app-btn-primary");
          up.addEventListener("click", () => o.navigate(fieldHash(d.id, crumbs[crumbs.length - 2].picks)));
          acts.appendChild(up);
        }
        box.appendChild(acts);
        return box;
      };

      /** One round: the first page of every library, or their next
       *  pages. "Other" is sifted in the browser, so it reads on until
       *  it has a screenful or the place is exhausted. */
      const load = async (first: boolean, tries = 0): Promise<void> => {
        try {
          let sifted = 0;
          for (;;) {
            const todo = libs.filter((x) => first || (nexts.get(x.lib.listId) ?? "") !== "");
            const pages = await Promise.all(todo.map((x) => o.source.page(d, x.lib, x.ask, first ? "" : (nexts.get(x.lib.listId) ?? ""), PAGE)));
            if (dead || mine !== asked) return;
            const bad = pages.find((p) => p.error !== "");
            if (bad) throw new Error(bad.error);
            const got: DocRow[] = [];
            pages.forEach((p, i) => {
              nexts.set(todo[i].lib.listId, p.next);
              sifted += p.rows.length;
              for (const r of p.rows) if (rowAtPlace(d, picks, r.values)) got.push(withOwn(r, todo[i].lib));
            });
            rows = first ? got : [...rows, ...got];
            first = false;
            const moreToRead = [...nexts.values()].some((x) => x !== "");
            // an exact pass or an "Other" can empty a page: read on
            if (!moreToRead || rows.length >= 30) break;
            if (other && sifted >= OTHER_CAP) {
              for (const k of nexts.keys()) nexts.set(k, "");
              foot.textContent = `This place holds more than ${OTHER_CAP.toLocaleString()} documents, too many to sift for "Other". Pick a tile, or search.`;
              break;
            }
          }
          paint(null, false);
          if (!searching && o.draft === undefined) keepList(o.store, d.id, placeKey, { at: now().toISOString(), rows, more: [...nexts.values()].some((x) => x !== "") });
        } catch (e) {
          if (dead || mine !== asked) return;
          // the first calls after a phone wakes can fail: go again by itself
          if (tries < 3) {
            status.style.display = "";
            status.textContent = `No answer from the document library. Trying again… (${tries + 1} of 3)`;
            later(() => void load(first, tries + 1), 900 * (tries + 1));
            return;
          }
          status.style.display = "";
          status.textContent = rows.length > 0 ? "No signal. This is the list as it was last fetched." : "";
          if (rows.length === 0) {
            clear(listBox);
            const box = el("div", "app-fi-empty");
            box.append(el("div", "app-fi-empty-h", "No signal"), el("div", "app-fi-empty-t", `The documents could not be fetched: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`));
            const again = btn("Try again", "app-btn app-btn-primary");
            again.addEventListener("click", () => showList(words));
            box.appendChild(again);
            listBox.appendChild(box);
          }
        }
      };

      if (libs.length === 0) {
        paint(null, false);
        return;
      }
      // the list as it was last fetched shows at once; the fresh one follows
      const kept = searching || o.draft !== undefined ? null : keptList<DocRow>(o.store, d.id, placeKey);
      if (kept !== null) rows = kept.rows.filter((r) => rowAtPlace(d, picks, r.values));
      paint(kept, true);
      void load(true);
    };

    // ---- what shows: tiles, the list, or the search results in scope
    /** "My favourites": the person's starred documents, from their own
     *  preferences — no library is asked. */
    const showFavourites = () => {
      const mine = ++asked;
      h1.textContent = "My favourites";
      sub.textContent = "";
      searchWrap.style.display = "none";
      clear(content);
      content.appendChild(el("div", "app-loading-line", "Finding your favourites…"));
      const draw = (rows: DocRow[]) => {
        clear(content);
        sub.textContent = `${rows.length} document${rows.length === 1 ? "" : "s"}`;
        if (rows.length === 0) {
          const box = el("div", "app-fi-empty");
          box.append(el("div", "app-fi-empty-h", "No favourites yet"), el("div", "app-fi-empty-t", "Open a list, press ⋮ beside a document and choose Add to favourites."));
          const up = btn(`Back to ${d.name}`, "app-btn app-btn-primary");
          up.addEventListener("click", () => o.navigate(fieldHash(d.id, [])));
          box.appendChild(up);
          content.appendChild(box);
          return;
        }
        // the list's own columns (a favourite from a library that lacks
        // one shows that cell empty); by name, since a favourite may come
        // from any library
        const table = tableFor(d.columns.length);
        if (d.columns.length > 0) {
          const head = el("div", "app-doclist-head app-fi-tr");
          for (const label of ["Document", ...d.columns.map((c) => c.label)]) head.appendChild(el("span", "app-doclist-h", label));
          if (o.source.extras !== undefined) head.appendChild(el("span", "app-doclist-h", ""));
          table.appendChild(head);
        }
        for (const r of [...rows].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))) table.appendChild(rowFor(d, r, d.columns, showFavourites));
        content.appendChild(table);
      };
      void o.source.extras?.favourites(d).then(
        (rows) => {
          if (!dead && mine === asked) draw(rows);
        },
        () => {
          if (dead || mine !== asked) return;
          clear(content);
          const box = el("div", "app-fi-empty");
          box.append(el("div", "app-fi-empty-h", "No signal"), el("div", "app-fi-empty-t", "Your favourites could not be fetched."));
          const again = btn("Try again", "app-btn app-btn-primary");
          again.addEventListener("click", showFavourites);
          box.appendChild(again);
          content.appendChild(box);
        }
      );
    };

    const show = () => {
      if (place.kind === "favourites") return showFavourites();
      const words = query.trim();
      if (place.kind === "list" || words.length >= 2) showList(words);
      else showTiles();
    };
    let typing: ReturnType<typeof setTimeout> | null = null;
    search.addEventListener("input", () => {
      query = search.value;
      if (typing !== null) clearTimeout(typing);
      // a pause in the typing, then one question for what is in the box
      typing = setTimeout(() => {
        if (!dead) show();
      }, 350);
    });
    show();
  };

  /** A link's two forms in a menu: copy it, and its QR code. */
  const linkItems = (menu: HTMLElement, link: string, copyWords: string, scanWords: string, code?: string) => {
    const copy = btn(copyWords, "app-cp-menu-item");
    copy.addEventListener("click", () => {
      void copyText(link).then((ok) => {
        copy.textContent = ok ? "Link copied" : "Could not copy the link";
      });
    });
    menu.appendChild(copy);
    const qr = qrSvg(code !== undefined && code !== "" ? code : link, 200);
    if (qr !== null) {
      const box = el("div", "app-fi-qr");
      box.append(qr, el("div", "app-fi-qrnote", scanWords));
      menu.appendChild(box);
    }
  };

  /** A list's box, in the Documents register's own table format
   *  (`app-doclist-*`): the Document column three shares wide, each
   *  other column one, and a narrow last track for a row's ⋮. */
  const tableFor = (cols: number): HTMLElement => {
    const menu = o.source.extras !== undefined;
    const table = el("div", "app-fi-table");
    table.style.setProperty("--fi-tracks", `${cols > 0 ? `minmax(190px, 3fr) repeat(${cols}, minmax(90px, 1fr))` : "minmax(0, 1fr)"}${menu ? " 36px" : ""}`);
    table.style.setProperty("--fi-tracks-narrow", `minmax(0, 1fr)${menu ? " 36px" : ""}`);
    return table;
  };

  /** One document's row: the register's name cell (file-type chip, the
   *  name without its extension), a cell per column, and its ⋮. On a
   *  narrow page the columns fold under the name. */
  const rowFor = (d: FieldInterface, r: DocRow, cols: FieldColumn[], changed: () => void): HTMLElement => {
    const tr = el("div", "app-doclist-row app-fi-tr app-fi-row");
    tr.setAttribute("role", "row");
    tr.tabIndex = 0;
    const first = el("div", "app-doclist-cell app-fi-doccell");
    const name = el("span", "app-docs-namecell");
    const nm = el("span", "app-docs-name");
    nm.title = r.name;
    nm.appendChild(el("span", "app-docs-namestem", splitNameForEllipsis(r.name).stem));
    name.append(fileTypeChip(r.ext), nm);
    first.appendChild(name);
    const meta = cols.map((c) => cellText(c, r.values)).filter((x) => x !== "");
    if (meta.length > 0) first.appendChild(el("div", "app-fi-meta", meta.join(" · ")));
    tr.appendChild(first);
    for (const c of cols) {
      const cell = el("div", "app-doclist-cell app-fi-td");
      const text = cellText(c, r.values);
      // a person as the register shows one: initials, then the name
      if (c.kind === "person" && text !== "") cell.appendChild(ownerCell(r.values[c.internal] ?? ""));
      else cell.textContent = text;
      tr.appendChild(cell);
    }
    if (o.source.extras !== undefined) {
      const m = btn("⋮", "app-kebab app-docs-kebab");
      m.setAttribute("aria-label", `More for ${r.name}`);
      m.addEventListener("click", (e) => {
        e.stopPropagation();
        openRowMenu(m, d, r, changed);
      });
      tr.appendChild(m);
    }
    tr.addEventListener("click", () => openDoc(d, r));
    tr.addEventListener("keydown", (e) => {
      if (e.target !== tr || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      openDoc(d, r);
    });
    return tr;
  };

  /** A document's ⋮ (Ben, 2026-11-29): the star, its link, and "Flag
   *  for review" — the document flag under the name the rest of
   *  Documents gives it. No QR code here: a place has one, a document's
   *  is in its viewer. `changed` redraws the list the row sits in. */
  const openRowMenu = (anchor: HTMLElement, d: FieldInterface, row: DocRow, changed: () => void) => {
    const x = o.source.extras;
    if (x === undefined) return;
    placeMenu(anchor, (menu, close) => {
      const starred = x.isFavourite(row);
      const fav = btn(starred ? "Remove from favourites" : "Add to favourites", "app-cp-menu-item");
      fav.addEventListener("click", () => {
        fav.disabled = true;
        void x.toggleFavourite(row).then(
          () => {
            close();
            changed();
          },
          () => {
            fav.disabled = false;
            fav.textContent = "Could not save. Try again";
          }
        );
      });
      menu.appendChild(fav);
      // a favourite carries no item number, so it has no link and no flag
      if (row.id > 0) {
        const link = x.docLink(row);
        if (link !== "") {
          const copy = btn("Copy link", "app-cp-menu-item");
          copy.addEventListener("click", () => {
            void copyText(link).then((ok) => {
              copy.textContent = ok ? "Link copied" : "Could not copy the link";
              later(close, 900);
            });
          });
          menu.appendChild(copy);
        }
        const flag = btn("Flag for review", "app-cp-menu-item");
        flag.title = "Tell the document's owners it needs looking at";
        flag.addEventListener("click", () => {
          close();
          x.flag(d, row);
        });
        menu.appendChild(flag);
      }
    });
  };

  /** The ⋮ beside the search: a link, and a QR code, to this place. */
  const openPlaceMenu = (anchor: HTMLElement, d: FieldInterface, picks: string[]) => {
    placeMenu(anchor, (menu, close) => {
      linkItems(menu, o.source.linkTo(d.id, picks), "Copy link to this place", "Scan with a phone to open this place", o.source.codeTo?.(d.id, picks));
      const x = o.source.extras;
      if (x === undefined) return;
      // this page has no top bar, so the app's Report lives here
      const report = btn("Report a problem", "app-cp-menu-item");
      report.title = "Tell the LeanBoard team something is wrong, or share an idea";
      report.addEventListener("click", () => {
        close();
        x.reportProblem(
          d,
          crumbsOf(d, picks)
            .map((c) => c.label)
            .join(" › ")
        );
      });
      menu.appendChild(report);
    });
  };

  const placeMenu = (anchor: HTMLElement, fill: (menu: HTMLElement, close: () => void) => void) => {
    document.querySelectorAll(".app-fi-menu").forEach((m) => m.remove());
    const menu = el("div", "app-cp-menu app-fi-menu");
    const close = () => {
      menu.remove();
      document.removeEventListener("pointerdown", off, true);
    };
    const off = (e: PointerEvent) => {
      if (!menu.contains(e.target as Node)) close();
    };
    fill(menu, close);
    const r = anchor.getBoundingClientRect();
    document.body.appendChild(menu);
    // under the button, or above it when there is no room below
    const h = menu.offsetHeight;
    const below = window.innerHeight - r.bottom - 8;
    menu.style.top = `${below >= h || r.top < h ? r.bottom + 4 : Math.max(8, r.top - h - 4)}px`;
    menu.style.left = `${Math.max(8, Math.min(r.right - 240, window.innerWidth - 248))}px`;
    later(() => document.addEventListener("pointerdown", off, true), 0);
  };

  // ---- first paint, then the stored definition behind it
  if (def !== null) render();
  else root.appendChild(el("div", "app-loading-line", "Opening…"));
  if (o.draft === undefined) {
    void o.source.definition(at.id).then(
      (fresh) => {
        if (dead) return;
        if (fresh === null) {
          forgetInterface(o.store, at.id);
          def = null;
          say("This interface is no longer there", "It may have been removed. Ask whoever gave you the link for a new one.");
          return;
        }
        const json = serializeInterface(fresh);
        const changed = def === null || serializeInterface(def) !== json;
        keepDefinition(o.store, at.id, json);
        if (changed) {
          def = fresh;
          render();
        }
      },
      () => {
        // no signal: the device's copy stands; without one, say so
        if (!dead && def === null) say("No signal", "This page could not be opened. It will open here once it has been opened with signal.");
      }
    );
  }
  return teardown;
}
