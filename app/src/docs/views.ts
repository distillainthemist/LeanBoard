// Standard Documents — saved views, the shareable view link payload, and
// favourites (plan Phase 3). Pure: no SDK imports, fully unit-tested.
//
// A shared link carries the view STATE, not a saved-view id — saved views
// are per person, so a link to "my" view would be dead for the recipient.

/** One taxonomy-column filter (Phase 3a): the column's internal name,
 *  the picked term, and the term's label path for display. Subtree ids
 *  are recomputed from the term walk at apply time — a link carries the
 *  pick, not the tenant's tree. */
export interface DocFilter {
  col: string;
  termId: string;
  path: string[];
  /** The term itself and no deeper (issue review 2026-12-02, issue 6).
   *  Absent = the term and everything under it, as every pick was
   *  until then — so a view saved before opens exactly as it did. */
  only?: boolean;
}

export interface DocView {
  /** Display name ("" for the transient state a link carries). */
  name: string;
  /** Library list id, "" = all documents — or the SET in `libs`. */
  listId: string;
  /** The libraries ticked when the view was saved, when they were SOME
   *  BUT NOT ALL of them (list ids, lower-cased, sorted). [] = one
   *  library (`listId`) or all of them. Until 2026-12-01 a view could
   *  hold one library or none, so one saved with three of four ticked
   *  reopened with all four (issue review 2026-11-30, issue 2). */
  libs: string[];
  query: string;
  /** "Search everything" toggle (contents and all fields). */
  contents: boolean;
  /** "Include drafts & superseded" toggle. */
  nonCurrent: boolean;
  /** Organisation term id ("" = no filter) + its label path for display.
   *  Kept as its own slot so pre-3a links keep opening; the screen folds
   *  it into the same filter list as `filters`. */
  orgTermId: string;
  orgPath: string[];
  /** EVERY organisation pick, when they are more than one whole branch
   *  (col ""). [] = `orgTermId` alone, or none. Until 2026-12-06 a view
   *  kept the first organisation pick and dropped the rest: two
   *  departments ticked reopened as one. `orgTermId` still holds the
   *  first, for links and builds from before. Read through
   *  `viewOrgPicks`, never directly. */
  orgPicks: DocFilter[];
  /** Taxonomy filters beyond the organisation (Phase 3a). */
  filters: DocFilter[];
  /** Column internal names shown, in order; [] = the library default. */
  columns: string[];
  /** Column internal name driving the nav tree; "" = organisation. */
  groupBy: string;
  /** Modified-within window in days (0 = any time) — Vault V3. */
  modifiedDays: number;
  /** A custom Modified range, ISO dates ("" = unbounded) — 2026-10-26. */
  modifiedFrom: string;
  modifiedTo: string;
  /** From/to bounds on date columns (Ben, 2026-08-03). A saved view that
   *  dropped its date window would open showing more than it promised. */
  dates: DocDateFilter[];
  /** Person columns matched by name (B6: "documents owned by …"). */
  people: DocPersonFilter[];
  /** Columns that must be non-empty (B6: "has linked documents", "has tags"). */
  present: string[];
}

export interface DocDateFilter {
  col: string;
  /** yyyy-mm-dd; "" = unbounded at that end. */
  from: string;
  to: string;
}

/** A person column whose display name contains `text` (feedback round 1, B6). */
export interface DocPersonFilter {
  col: string;
  text: string;
}

export function emptyDocView(): DocView {
  return {
    name: "",
    listId: "",
    libs: [],
    query: "",
    contents: false,
    nonCurrent: false,
    orgTermId: "",
    orgPath: [],
    orgPicks: [],
    filters: [],
    columns: [],
    groupBy: "",
    modifiedDays: 0,
    modifiedFrom: "",
    modifiedTo: "",
    dates: [],
    people: [],
    present: [],
  };
}

const asStr = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** List ids as a set a view can be compared by: lower-cased, once
 *  each, sorted. */
const libSet = (ids: string[]): string[] => [...new Set(ids.map((i) => i.trim().toLowerCase()).filter((i) => i !== ""))].sort();

/** What a view records of the libraries ticked: ONE → that library;
 *  ALL of them → nothing (a library added later then joins the view,
 *  as "all" promises); SOME → the set. */
export function libsToSave(selected: string[], all: string[]): { listId: string; libs: string[] } {
  const sel = libSet(selected);
  const every = libSet(all);
  if (sel.length === 1) return { listId: selected.find((s) => s.trim().toLowerCase() === sel[0]) ?? sel[0], libs: [] };
  if (sel.length === 0 || sel.length >= every.length) return { listId: "", libs: [] };
  return { listId: "", libs: sel };
}

/** The libraries a view opens with, of those the person can see: its
 *  one library, its set, or all. `lost` = the view named libraries and
 *  none of them is here any more, so it opened on all. */
export function libsToOpen(view: Pick<DocView, "listId" | "libs">, available: string[]): { ids: string[]; lost: boolean } {
  const here = (id: string): string | undefined => available.find((a) => a.trim().toLowerCase() === id.trim().toLowerCase());
  if (view.listId !== "") {
    const one = here(view.listId);
    return one !== undefined ? { ids: [one], lost: false } : { ids: available, lost: true };
  }
  if (view.libs.length > 0) {
    const some = view.libs.map(here).filter((x): x is string => x !== undefined);
    return some.length > 0 ? { ids: some, lost: false } : { ids: available, lost: true };
  }
  return { ids: available, lost: false };
}

/** A view's organisation picks, whichever way it holds them. */
export function viewOrgPicks(v: Pick<DocView, "orgTermId" | "orgPath" | "orgPicks">): DocFilter[] {
  if (v.orgPicks.length > 0) return v.orgPicks;
  return v.orgTermId !== "" ? [{ col: "", termId: v.orgTermId, path: v.orgPath }] : [];
}

/** The organisation picks as a view stores them: the first in the slot
 *  it has always had; the full list beside it only when the slot cannot
 *  say it all (several picks, or an "only" pick). */
export function orgPicksToSave(picks: DocFilter[]): Pick<DocView, "orgTermId" | "orgPath" | "orgPicks"> {
  const first = picks[0];
  if (first === undefined) return { orgTermId: "", orgPath: [], orgPicks: [] };
  const plain = picks.length === 1 && first.only !== true;
  return {
    orgTermId: first.termId,
    orgPath: first.path,
    orgPicks: plain ? [] : picks.map((p) => ({ col: "", termId: p.termId, path: p.path, ...(p.only === true ? { only: true } : {}) })),
  };
}

function viewToJson(v: DocView): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (v.name !== "") o.n = v.name;
  if (v.listId !== "") o.l = v.listId;
  // only a set: one library or all of them is stored as it always was
  if (v.listId === "" && v.libs.length > 0) o.ls = v.libs;
  if (v.query !== "") o.q = v.query;
  if (v.contents) o.c = 1;
  if (v.nonCurrent) o.d = 1;
  if (v.orgTermId !== "") o.o = v.orgTermId;
  if (v.orgPath.length > 0) o.p = v.orgPath;
  if (v.orgPicks.length > 0) {
    o.og = v.orgPicks.map((f) => ({ t: f.termId, p: f.path, ...(f.only === true ? { o: 1 } : {}) }));
  }
  if (v.filters.length > 0) {
    o.f = v.filters.map((f) => ({ c: f.col, t: f.termId, p: f.path, ...(f.only === true ? { o: 1 } : {}) }));
  }
  if (v.columns.length > 0) o.k = v.columns;
  if (v.groupBy !== "") o.g = v.groupBy;
  if (v.modifiedDays > 0) o.m = v.modifiedDays;
  if (v.modifiedFrom !== "") o.mf = v.modifiedFrom;
  if (v.modifiedTo !== "") o.mt = v.modifiedTo;
  if (v.dates.length > 0) {
    o.dt = v.dates.map((d) => ({ c: d.col, f: d.from, t: d.to }));
  }
  if (v.people.length > 0) o.pp = v.people.map((p) => ({ c: p.col, t: p.text }));
  if (v.present.length > 0) o.pr = v.present;
  return o;
}

const asStrings = (v: unknown): string[] =>
  Array.isArray(v) ? (v as unknown[]).map(asStr).filter((s) => s !== "") : [];

function viewFromJson(raw: unknown): DocView {
  const out = emptyDocView();
  if (!raw || typeof raw !== "object") return out;
  const o = raw as Record<string, unknown>;
  out.name = asStr(o.n);
  out.listId = asStr(o.l);
  out.libs = out.listId === "" && Array.isArray(o.ls) ? libSet((o.ls as unknown[]).map(asStr)) : [];
  out.query = asStr(o.q);
  out.contents = o.c === 1 || o.c === true;
  out.nonCurrent = o.d === 1 || o.d === true;
  out.orgTermId = asStr(o.o);
  out.orgPath = asStrings(o.p);
  if (Array.isArray(o.f)) {
    for (const item of o.f as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const fo = item as Record<string, unknown>;
      const col = asStr(fo.c);
      const termId = asStr(fo.t);
      if (col === "" || termId === "") continue;
      out.filters.push({ col, termId, path: asStrings(fo.p), ...(fo.o === 1 || fo.o === true ? { only: true } : {}) });
    }
  }
  if (Array.isArray(o.og)) {
    for (const item of o.og as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const fo = item as Record<string, unknown>;
      const termId = asStr(fo.t);
      if (termId === "") continue;
      out.orgPicks.push({ col: "", termId, path: asStrings(fo.p), ...(fo.o === 1 || fo.o === true ? { only: true } : {}) });
    }
  }
  out.columns = asStrings(o.k);
  out.groupBy = asStr(o.g);
  out.modifiedDays =
    typeof o.m === "number" && Number.isFinite(o.m) && o.m > 0 ? Math.floor(o.m) : 0;
  out.modifiedFrom = /^\d{4}-\d{2}-\d{2}$/.test(asStr(o.mf)) ? asStr(o.mf) : "";
  out.modifiedTo = /^\d{4}-\d{2}-\d{2}$/.test(asStr(o.mt)) ? asStr(o.mt) : "";
  if (Array.isArray(o.dt)) {
    for (const item of o.dt as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const d = item as Record<string, unknown>;
      const col = asStr(d.c);
      const from = asStr(d.f);
      const to = asStr(d.t);
      // a bound-less entry is not a filter
      if (col === "" || (from === "" && to === "")) continue;
      out.dates.push({ col, from, to });
    }
  }
  if (Array.isArray(o.pp)) {
    for (const item of o.pp as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      const col = asStr(p.c);
      const text = asStr(p.t);
      if (col !== "" && text !== "") out.people.push({ col, text });
    }
  }
  out.present = asStrings(o.pr);
  return out;
}

/** The launch-param payload (compact JSON; the player passes it through
 *  as an opaque string). */
export function encodeDocView(v: DocView): string {
  return JSON.stringify(viewToJson({ ...v, name: "" }));
}

/** Tolerant decode — a mangled link opens the plain Documents area. */
export function decodeDocView(raw: string): DocView {
  try {
    return viewFromJson(JSON.parse(raw));
  } catch {
    return emptyDocView();
  }
}

/**
 * A DocView from whatever was PASTED into a board card's settings
 * (doc-cards plan A): the full player link the register's Copy link
 * produces, a bare `docview=...` query fragment, the URL-encoded
 * payload alone, or the raw JSON. Unlike decodeDocView, garbage is
 * `null`, not an empty view — a card must say "that paste didn't
 * decode" rather than silently show everything.
 */
export function viewFromPaste(raw: string): DocView | null {
  let t = (raw ?? "").trim();
  if (t === "") return null;
  const m = t.match(/[?&#]docview=([^&#\s]+)/i);
  if (m !== null) t = m[1];
  if (!t.startsWith("{")) {
    // query-string decode: URLSearchParams writes spaces as "+" (a
    // literal + travels as %2B), so + means space here
    try {
      t = decodeURIComponent(t.replace(/\+/g, "%20"));
    } catch {
      return null;
    }
  }
  if (!t.startsWith("{")) return null;
  try {
    return viewFromJson(JSON.parse(t));
  } catch {
    return null;
  }
}

// ---- the per-user saved lists (ben_ltkuserprefs columns) ---------------

export function parseDocViews(raw: string | null | undefined): DocView[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map(viewFromJson)
      .filter((v) => v.name !== ""); // a saved view without a name is noise
  } catch {
    return [];
  }
}

export function serializeDocViews(views: DocView[]): string {
  return JSON.stringify(views.map(viewToJson));
}

// ---- shared views: a site's, or the whole company's ---------------------
// (field-interface-plan-2026-11-29.md, stage 5.) One list on the
// Documents configuration row, as before; each view now says whose it
// is. A view with no site is a COMPANY view — which is what every view
// saved before this was, so nothing is migrated.

export interface SharedView extends DocView {
  /** The LeanBoard site that owns it; "" = the whole company. */
  site: string;
}

export function parseSharedViews(raw: string | null | undefined): SharedView[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => ({ ...viewFromJson(item), site: item && typeof item === "object" ? asStr((item as Record<string, unknown>).st) : "" }))
      .filter((v) => v.name !== "");
  } catch {
    return [];
  }
}

export function serializeSharedViews(views: SharedView[]): string {
  return JSON.stringify(views.map((v) => (v.site.trim() !== "" ? { ...viewToJson(v), st: v.site.trim() } : viewToJson(v))));
}

/** A view as its payload WITH its name — what opens it, by name, from
 *  another screen (a link's payload drops the name on purpose). */
export function encodeNamedView(v: DocView): string {
  return JSON.stringify(viewToJson(v));
}

/** A favourited document — enough to render and open without a lookup. */
export interface FavDoc {
  uniqueId: string;
  name: string;
  ext: string;
  serverUrl: string;
  listId: string;
}

export function parseFavDocs(raw: string | null | undefined): FavDoc[] {
  const t = (raw ?? "").trim();
  if (t === "") return [];
  try {
    const arr = JSON.parse(t) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: FavDoc[] = [];
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const uniqueId = asStr(o.uniqueId);
      const name = asStr(o.name);
      if (uniqueId === "" || name === "") continue;
      out.push({
        uniqueId,
        name,
        ext: asStr(o.ext),
        serverUrl: asStr(o.serverUrl),
        listId: asStr(o.listId),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeFavDocs(favs: FavDoc[]): string {
  return JSON.stringify(favs);
}

// ---- Documents UI state (Vault V1, ben_docuijson) ----------------------
// Presentation-only state that follows the person across devices (Ben's
// call, 2026-08-01: Dataverse over localStorage). Everything is optional
// and tolerantly parsed — a mangled row must never break the screen.

export interface DocUiPrefs {
  /** Ticked library list ids ([] = never saved → all libraries). */
  libraries: string[];
  /** Register presentation ("" = default; consumed from V3). */
  viewMode: string;
  density: string;
  /** Collapsed tree keys per term-set id. */
  collapsed: Record<string, string[]>;
  /** The left (libraries / folders) panel hidden (B5, feedback round 1). */
  navHidden: boolean;
  /** The panel's width in px, dragged by its edge (issue 17); 0 = the
   *  default width. */
  navWidth: number;
  /** The last visit's answer to "who is this person to the document
   *  groups" (2026-11-01): the next open paints controller affordances
   *  from it at once while the live check confirms in the background.
   *  Presentation state — SharePoint stays the hard gate; null = never
   *  recorded. */
  standing: DocStanding | null;
  /** The columns this person chose for the register, in their order
   *  (reports 4 and 26, 2026-11-27): every visit opens with them, on
   *  whatever libraries are ticked, until "Reset to default". [] = the
   *  library default. A saved view or a shared link that names columns
   *  shows its own while it is open. */
  columns: string[];
  /** The Libraries card folded to one line (report 9). */
  libsFolded: boolean;
}

/** The columns the register opens with. A view that names columns
 *  shows its own; otherwise the person's; `defaultOnPurpose` = "Reset
 *  to default" was pressed while a NAMED view is open — the screen
 *  shows the default and the person's own set is left alone. [] = the
 *  library default. */
export function columnsToShow(view: { columns: string[] } | null, mine: string[], defaultOnPurpose = false): string[] {
  if (defaultOnPurpose) return [];
  return view !== null && view.columns.length > 0 ? view.columns : mine;
}

export interface DocStanding {
  /** In the Document Controllers group. */
  controller: boolean;
  /** In the owners & approvers pool; null = unknown (no group linked or
   *  the lookup failed). */
  pool: boolean | null;
  /** When it was recorded (ISO). */
  at: string;
}

export function emptyDocUiPrefs(): DocUiPrefs {
  return { libraries: [], viewMode: "", density: "", collapsed: {}, navHidden: false, navWidth: 0, standing: null, columns: [], libsFolded: false };
}

export function parseDocUiPrefs(raw: string | null | undefined): DocUiPrefs {
  const out = emptyDocUiPrefs();
  const t = (raw ?? "").trim();
  if (t === "") return out;
  try {
    const o = JSON.parse(t) as unknown;
    if (!o || typeof o !== "object") return out;
    const r = o as Record<string, unknown>;
    out.libraries = asStrings(r.libs);
    out.viewMode = asStr(r.view);
    out.density = asStr(r.density);
    out.navHidden = r.nav === 1 || r.nav === true;
    const w = Number(r.navw ?? 0);
    out.navWidth = Number.isFinite(w) && w >= 220 && w <= 640 ? Math.round(w) : 0;
    out.columns = asStrings(r.cols);
    out.libsFolded = r.lf === 1 || r.lf === true;
    if (r.st && typeof r.st === "object" && !Array.isArray(r.st)) {
      const st = r.st as Record<string, unknown>;
      out.standing = {
        controller: st.c === 1 || st.c === true,
        pool: st.p === 1 || st.p === true ? true : st.p === 0 || st.p === false ? false : null,
        at: asStr(st.at),
      };
    }
    if (r.collapsed && typeof r.collapsed === "object" && !Array.isArray(r.collapsed)) {
      for (const [k, v] of Object.entries(r.collapsed as Record<string, unknown>)) {
        const keys = asStrings(v);
        if (k !== "" && keys.length > 0) out.collapsed[k] = keys;
      }
    }
    return out;
  } catch {
    return out;
  }
}

export function serializeDocUiPrefs(ui: DocUiPrefs): string {
  const o: Record<string, unknown> = {};
  if (ui.libraries.length > 0) o.libs = ui.libraries;
  if (ui.viewMode !== "") o.view = ui.viewMode;
  if (ui.density !== "") o.density = ui.density;
  if (Object.keys(ui.collapsed).length > 0) o.collapsed = ui.collapsed;
  if (ui.navHidden) o.nav = 1;
  if (ui.navWidth > 0) o.navw = ui.navWidth;
  if (ui.columns.length > 0) o.cols = ui.columns;
  if (ui.libsFolded) o.lf = 1;
  if (ui.standing !== null) {
    o.st = {
      c: ui.standing.controller ? 1 : 0,
      ...(ui.standing.pool === null ? {} : { p: ui.standing.pool ? 1 : 0 }),
      at: ui.standing.at,
    };
  }
  return JSON.stringify(o);
}

// ---- the register export (FR-RP-008) -----------------------------------

/** RFC-4180-ish CSV: quote when needed, double embedded quotes. */
export function toCsv(headers: string[], rows: string[][]): string {
  const cell = (s: string): string =>
    /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  return [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
