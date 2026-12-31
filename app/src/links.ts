// Shareable deep links. A ritual's link points at the "latest" token
// rather than a fixed occurrence, so a URL pasted into Teams or an email
// keeps opening the ritual's most recent meeting instead of going stale.
//
// Inside Power Apps the address bar shows the storage-proxy URL of the
// iframe the app runs in — it carries a per-publish token, so it dies at
// the next release and nobody else can open it. The link to share is the
// player URL, and because the player's fragment does not reach the app,
// the ritual travels as a launch parameter the host hands back through
// the SDK context (queryParams).

import { meetingTime } from "./meetingTime";

/** What a shareable player URL needs, plus the launch parameters the
 *  player passed in. Pushed in by runtime.ts once the host answers —
 *  this module pulls in nothing of the SDK, so links stay testable. */
export interface AppHost {
  appId: string;
  environmentId: string;
  tenantId: string;
  queryParams: Record<string, string>;
}

let host: AppHost | null = null;
let lastLaunchDebug = "launchTarget has not run";

/** What the boot saw (hash, host params, search) — diagnostics only. */
export function launchDebug(): string {
  return lastLaunchDebug;
}

export function setAppHost(info: AppHost | null): void {
  host = info;
}

/** Route token in place of an occurrence iso: resolve when the board opens. */
export const LATEST = "latest";

/** Player query parameter naming the ritual to open on launch. */
export const LAUNCH_PARAM = "ritual";

/** Player query parameter carrying a shared Documents view. It carries
 *  the view STATE itself — saved views are per person, so a link with an
 *  id would be dead for the recipient. */
export const DOCVIEW_PARAM = "docview";

/** How long a payload a launch delivered stays readable (ms). */
export const LAUNCH_GRACE_MS = 20_000;

/**
 * ONE holder for a payload a launch hands to the screen that will act
 * on it (issue review 2026-11-29, cluster B). The hub mounts a tab's
 * screen TWICE during a launch — once on the landing route, once after
 * the launch re-routes — and the first mount is thrown away. A payload
 * that could be read once was therefore lost to the mount that did not
 * survive. It happened three times, in three hand-written copies of
 * this idea: the priorities view (Ben, 2026-10-07), the Documents view
 * (2026-10-19: "opened with Show only approved still ticked"), and the
 * document link every notification carries (2026-11-29: "the link goes
 * to the register, not the document").
 *
 * So: a payload stays readable, by EVERY mount, for `graceMs` after it
 * arrives; then it is gone. A payload whose effect must not repeat (a
 * document that has opened and been closed) is `settle`d by the screen
 * once it has acted. Every launch link uses this — never write a
 * fourth copy.
 */
export function launchHolder(graceMs: number = LAUNCH_GRACE_MS): {
  put: (payload: string, now?: number) => void;
  read: (now?: number) => string;
  has: (now?: number) => boolean;
  settle: () => void;
} {
  let value = "";
  let at = 0;
  const read = (now: number = Date.now()): string => {
    if (value !== "" && now - at > graceMs) value = "";
    return value;
  };
  return {
    put: (payload, now = Date.now()) => {
      value = payload;
      at = now;
    },
    read,
    has: (now) => read(now) !== "",
    settle: () => {
      value = "";
    },
  };
}

const docViewHeld = launchHolder();

/** Player query parameter carrying a shared PRIORITIES view (Ben,
 *  2026-10-07): org, period, status, view mode and the toggles —
 *  `priorities/viewLink.ts` encodes it. */
export const PRVIEW_PARAM = "prview";
const prViewHeld = launchHolder();
/** The priorities view the launch delivered: every mount inside the
 *  window applies it; after the window it is gone (`launchHolder`). */
export function takePendingPrioritiesView(): string {
  return prViewHeld.read();
}
export function hasPendingPrioritiesView(): boolean {
  return prViewHeld.has();
}
/** The absolute player URL for a Priorities view. */
export function prioritiesViewUrl(encoded: string): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${PRVIEW_PARAM}=${encodeURIComponent(encoded)}#/priorities`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(PRVIEW_PARAM, encoded);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}`;
}

/** Player query parameter carrying a shared IMPROVEMENT view (issue
 *  review 2026-12-24, issue 12): the organisation and the tab's filters
 *  — `improvement/viewLink.ts` encodes it. Held like the Priorities
 *  view: read by every mount inside the window. */
export const IMPVIEW_PARAM = "impview";
const impViewHeld = launchHolder();
export function takePendingImprovementView(): string {
  return impViewHeld.read();
}
/** The absolute player URL for an Improvement view. */
export function improvementViewUrl(encoded: string): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${IMPVIEW_PARAM}=${encodeURIComponent(encoded)}#/improvement`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(IMPVIEW_PARAM, encoded);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}`;
}

/** The docview payload the launch delivered — readable by every
 *  Documents mount inside the grace window, gone after it. */
/** Hand the Documents screen a view to open from INSIDE the app (the
 *  "Saved views" list in Settings): the same stash a shared link's
 *  payload lands in, read once when Documents next mounts. */
export function stashDocView(payload: string): void {
  docViewHeld.put(payload);
}

export function takePendingDocView(): string {
  return docViewHeld.read();
}

/** Non-consuming peek: the hub uses it to front its Documents tab, whose
 *  mount then reads the payload. */
export function hasPendingDocView(): boolean {
  return docViewHeld.has();
}

/** The absolute player URL for a Documents view (encoded via
 *  encodeDocView). Dev server: the page's own URL with the query param —
 *  launchTarget reads the iframe's own search string as its fallback. */
export function docsViewUrl(encoded: string): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${DOCVIEW_PARAM}=${encodeURIComponent(encoded)}#/`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(DOCVIEW_PARAM, encoded);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}#/`;
}

/** Player query parameter carrying ONE document (5I): `${listId}:${itemId}`.
 *  The link opens the app on the document overlay alone — preview up,
 *  details collapsed — the share-a-procedure permalink/QR target. */
export const DOC_PARAM = "ltkdoc";
const docHeld = launchHolder();

/** Mode modifier for a document link (N1). Absent = the kiosk (pure
 *  preview, printed-QR territory). "work" = the WORK link notifications
 *  carry: full app, Documents screen, the overlay open with details
 *  expanded and the lifecycle commands live — "come do your step",
 *  not "read this procedure". */
export const MODE_PARAM = "ltkmode";
const MODE_WORK = "work";
const workDocHeld = launchHolder();

/** The work-link payload the launch delivered — readable by every
 *  Documents mount inside the window (the first mount of a launch does
 *  not survive: read once, the document never opened and the person
 *  was left on the register — issue review 2026-11-29). The screen
 *  calls `settlePendingWorkDoc` once the document HAS opened. */
export function takePendingWorkDoc(): string {
  return workDocHeld.read();
}

/** The document the link named is open: it must not open again when
 *  the screen next remounts (a column change, a library switch). */
export function settlePendingWorkDoc(): void {
  workDocHeld.settle();
}

/** Non-consuming peek: the hub fronts its Documents tab on it. */
export function hasPendingWorkDoc(): boolean {
  return workDocHeld.has();
}

/** The document payload the launch delivered to the kiosk — the same
 *  holder, so a second mount of the kiosk page still finds it. */
export function takePendingDoc(): string {
  return docHeld.read();
}

export function hasPendingDoc(): boolean {
  return docHeld.has();
}

/** The last ltkdoc payload this session ACTED on — resume dedupe. */
let lastDocHandled = "";

/**
 * The resume trail (5I debugging, 2026-08-07): whether the mobile host
 * fires visibility events and refreshes launch parameters is only
 * observable ON the phone, and the kiosk blocks navigation — so every
 * resume step writes a line HERE, in localStorage, where Access
 * diagnostics can read it after a restart.
 */
export function logResume(entry: string): void {
  try {
    const key = "ltk-resume-log";
    const prior = (localStorage.getItem(key) ?? "").split("\n").filter((s) => s !== "");
    prior.push(`${new Date().toISOString().slice(11, 19)} ${entry}`);
    localStorage.setItem(key, prior.slice(-8).join("\n"));
  } catch {
    /* storage unavailable = no trail, nothing else breaks */
  }
}

export function readResumeLog(): string {
  try {
    return localStorage.getItem("ltk-resume-log") ?? "(empty)";
  } catch {
    return "(unavailable)";
  }
}

/**
 * A RESUMED deep link (5I): after refreshHostParams, does the host now
 * carry a document launch this session has not handled? True = the
 * payload is pending and the caller should route to the kiosk. Stale
 * parameters (the host re-reporting the boot's own scan) dedupe away.
 */
export function resumeDocLaunch(): boolean {
  const params = host?.queryParams ?? {};
  const named = Object.entries(params).find(([key]) => key.toLowerCase() === DOC_PARAM);
  const doc = (named?.[1] ?? "").trim();
  logResume(
    `resume check: params=[${Object.keys(params).join(",") || "none"}] doc="${doc.slice(-24)}" handled="${lastDocHandled.slice(-24)}"`
  );
  if (doc === "" || doc === lastDocHandled) return false;
  docHeld.put(doc);
  lastDocHandled = doc;
  logResume("→ routing to the kiosk");
  return true;
}

/** The absolute player URL for the app itself — what an issue
 *  notification links to (issues plan I2: the thread lives in-app). */
export function appLinkUrl(): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    return window.location.href.split("#")[0].split("?")[0];
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}`;
}

/** Player query parameter naming a field document interface and the
 *  place inside it: "<interface>~<pick>~<pick>~<pick>". Ids are term
 *  GUIDs and short tokens, so "~" cannot occur in one. */
export const FIND_PARAM = "ltkfind";

/** The app's own route for a field interface payload — "#/find/<id>/
 *  <pick>/…". Built here by hand: this module pulls in nothing. */
export function fieldRouteOf(payload: string): string {
  const parts = payload
    .split("~")
    .map((p) => p.trim())
    .filter((p) => p !== "");
  return parts.length === 0 ? "" : `#/find/${parts.map(encodeURIComponent).join("/")}`;
}

/** The absolute player URL for a field interface, or a place in it. */
export function fieldInterfaceUrl(id: string, picks: string[] = []): string {
  const payload = [id, ...picks].join("~");
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${FIND_PARAM}=${encodeURIComponent(payload)}#/`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(FIND_PARAM, payload);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}#/`;
}

/** A Power Apps MOBILE deep link carrying launch parameters — what a
 *  QR code holds, so a phone's own camera opens the Power Apps app and
 *  not the browser (an https player link opens the browser: Ben,
 *  2026-08-07). Microsoft's form for an app
 *  (learn.microsoft.com/power-apps/mobile/mobile-deep-links, read
 *  2026-11-29): the environment id is REQUIRED — links without it were
 *  supported only until December 2025 — and `restartApp=true` is what
 *  delivers the parameters when the app is already open. "" when the
 *  player never said which app this is. */
function mobileLink(params: [string, string][]): string {
  if (!host || host.appId === "") return "";
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  if (host.environmentId !== "") q.set("environmentId", host.environmentId);
  q.set("restartApp", "true");
  for (const [k, v] of params) q.set(k, v);
  return `ms-apps:///providers/Microsoft.PowerApps/apps/${host.appId}?${q.toString()}`;
}

/** What a field interface's QR CODE carries: the mobile deep link, so
 *  a phone's camera opens the Power Apps app at the place; outside the
 *  player (the harness), the web link. "Copy link" keeps
 *  `fieldInterfaceUrl` — a laptop cannot follow a mobile link. */
export function fieldInterfaceCode(id: string, picks: string[] = []): string {
  const mobile = mobileLink([[FIND_PARAM, [id, ...picks].join("~")]]);
  return mobile !== "" ? mobile : fieldInterfaceUrl(id, picks);
}

/** The absolute player URL for one document. */
export function docLinkUrl(listId: string, itemId: number): string {
  const payload = `${listId}:${itemId}`;
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${DOC_PARAM}=${encodeURIComponent(payload)}#/`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(DOC_PARAM, payload);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}#/`;
}

/** The absolute player URL for one document in WORK mode (N1): full
 *  app, overlay open, details expanded, commands live — what a
 *  notification's "come do your step" link carries. */
export function docLinkUrlWork(listId: string, itemId: number): string {
  const payload = `${listId}:${itemId}`;
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${DOC_PARAM}=${encodeURIComponent(payload)}&${MODE_PARAM}=${MODE_WORK}#/`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(DOC_PARAM, payload);
  q.set(MODE_PARAM, MODE_WORK);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}#/`;
}

/**
 * The POWER APPS MOBILE deep link for one document ("" when the host
 * never answered). A scanned https player URL opens the phone's
 * BROWSER (the web interface, Ben 2026-08-07); the documented
 * ms-apps scheme opens Power Apps mobile directly, launch parameters
 * intact — the right payload for a QR that lives on a printed
 * procedure. Needs the mobile app installed.
 */
export function docLinkUrlMobile(listId: string, itemId: number): string {
  return mobileLink([[DOC_PARAM, `${listId}:${itemId}`]]);
}

/** Player query parameter pinning one occurrence ("yyyy-mm-ddTHH:MM"). */
export const AT_PARAM = "at";

/** Player query parameter naming ONE ACTION by its id (Ben, 2026-12-22:
 *  a canvas app lists a person's actions and wants a link that opens
 *  each one "in context"; LeanBoard's own messages said "a link to the
 *  action" and landed on its board). The link carries the id ALONE: the
 *  app reads the action and works out where it lives today, so a link
 *  written before the action moved still finds it. */
export const ACTION_PARAM = "ltkaction";
const actionHeld = launchHolder();
/** The action a launch named: the hub's mount reads it, settles it and
 *  hands it to `actions/actionLink.ts`, which goes to the action's home
 *  and opens it. Settled at the FIRST read: the open is not the mount's
 *  own work, so the launch's second hub mount must not start another. */
export function takePendingAction(): string {
  const id = actionHeld.read();
  actionHeld.settle();
  return id;
}

/** Where the Power Apps player lives (commercial cloud, region "prod"). */
const PLAYER = "https://apps.powerapps.com/play";

/** Route for a ritual: one occurrence when `iso` is given, else its latest. */
export function boardHash(boardId: string, iso = ""): string {
  const at = iso === "" ? LATEST : encodeURIComponent(iso);
  return `#/board/${boardId}/${at}`;
}

/** The absolute URL to paste elsewhere. */
export function boardUrl(boardId: string, iso = ""): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    // dev server (or the context never answered): the page's own URL is
    // the only honest link we can offer
    return `${window.location.href.split("#")[0]}${boardHash(boardId, iso)}`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(LAUNCH_PARAM, boardId);
  if (iso !== "") q.set(AT_PARAM, iso);
  // the fragment is ignored by the player but honoured by any host that
  // does forward it, and it makes the link readable
  return (
    `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}` +
    boardHash(boardId, iso)
  );
}

/** The absolute URL that opens ONE action: in its dialog, on the board
 *  (or the Priorities tab, or the hub) it lives on. */
export function actionUrl(actionId: string): string {
  if (!host || host.appId === "" || host.environmentId === "") {
    const base = window.location.href.split("#")[0].split("?")[0];
    return `${base}?${ACTION_PARAM}=${encodeURIComponent(actionId)}#/`;
  }
  const q = new URLSearchParams();
  if (host.tenantId !== "") q.set("tenantId", host.tenantId);
  q.set(ACTION_PARAM, actionId);
  return `${PLAYER}/e/${host.environmentId}/app/${host.appId}?${q.toString()}`;
}

/**
 * The route a launch parameter asks for, "" when the app was opened
 * plainly. Reads the host's parameters, falling back to the iframe's own
 * query string for hosts that append them there.
 */
export function launchTarget(): string {
  const params = host?.queryParams ?? {};
  const search = typeof window === "undefined" ? "" : window.location.search;
  // the mobile deep-link mystery kit (2026-08-07): WHAT this boot
  // actually saw, replayed by Access diagnostics — a phone scan that
  // lands on the hub instead of the kiosk is diagnosed from this line
  // ltkdoc's DELIVERY CHANNEL is the diagnosis (measured 2026-08-07:
  // mobile hands parameters in the webview URL at boot, never in the
  // SDK context — which is why a warm re-scan cannot reach a running
  // app: a foregrounded page's URL is immutable)
  const inHost = Object.keys(params).some((k) => k.toLowerCase() === DOC_PARAM);
  const inSearch = new URLSearchParams(search).get(DOC_PARAM) !== null;
  lastLaunchDebug =
    `hash="${typeof window === "undefined" ? "" : window.location.hash.slice(0, 40)}" ` +
    `hostParams=[${Object.keys(params).join(", ") || "none"}] ` +
    `ltkdoc=${inHost ? "host" : inSearch ? "search" : "absent"}`;
  const query = new URLSearchParams(search);
  const param = (name: string): string => {
    const named = Object.entries(params).find(
      ([key]) => key.toLowerCase() === name
    );
    return ((named?.[1] ?? "").trim() || (query.get(name) ?? "").trim());
  };
  return targetFor(param);
}

/** Where a link's parameters lead inside the app — the launch's own
 *  rule, shared with a link read from a scanned code (stage 7). It
 *  stashes a view or a document for the screen that will read it. */
function targetFor(param: (name: string) => string): string {
  const dv = param(DOCVIEW_PARAM);
  if (dv !== "") {
    docViewHeld.put(dv);
    // land on the hub — its Documents tab fronts itself and consumes the
    // payload (the standalone #/docs page has no app chrome around it)
    return "#/";
  }
  const pv = param(PRVIEW_PARAM);
  if (pv !== "") {
    prViewHeld.put(pv);
    return "#/priorities"; // the hub fronts Priorities; its mount reads it
  }
  const iv = param(IMPVIEW_PARAM);
  if (iv !== "") {
    impViewHeld.put(iv);
    return "#/improvement"; // the hub fronts the tab its route names
  }
  const doc = param(DOC_PARAM);
  if (doc !== "") {
    lastDocHandled = doc;
    if (param(MODE_PARAM).toLowerCase() === MODE_WORK) {
      // the WORK route (N1): a notification's "come do your step" —
      // land on the hub, whose Documents tab consumes the payload and
      // opens the overlay with commands live
      // one document link at a time: the other slot is emptied
      workDocHeld.put(doc);
      docHeld.settle();
      return "#/";
    }
    docHeld.put(doc);
    workDocHeld.settle();
    // the KIOSK route (5I): only the document, no app chrome — a
    // scanned code in the field reads a procedure, nothing else
    return "#/doc";
  }
  // a FIELD INTERFACE (field-interface-plan-2026-11-29): the link names
  // the interface and, after it, the place inside it
  const find = param(FIND_PARAM);
  if (find !== "") return fieldRouteOf(find);
  // ONE ACTION: it rules over a board named beside it, because the
  // action knows where it lives now and the link may be old
  const act = param(ACTION_PARAM);
  if (act !== "") {
    actionHeld.put(act);
    return "#/"; // the hub's mount takes it from here
  }
  const boardId = param(LAUNCH_PARAM);
  return boardId === "" ? "" : boardHash(boardId, param(AT_PARAM));
}

/**
 * The occurrence a "latest" link lands on: the most recent record at or
 * before now, otherwise the next one ahead (a ritual whose first meeting
 * is still to come). "" when the ritual has no records at all — the board
 * then opens with the schedule showing, which is the only way to start one.
 */
export function latestInstanceIso(
  instances: { when: string }[],
  now: number = Date.now()
): string {
  let past = Number.NEGATIVE_INFINITY;
  let future = Number.POSITIVE_INFINITY;
  let pick = "";
  let ahead = "";
  for (const inst of instances) {
    const t = meetingTime(inst.when);
    if (Number.isNaN(t)) continue;
    if (t <= now) {
      if (t > past) {
        past = t;
        pick = inst.when;
      }
    } else if (t < future) {
      future = t;
      ahead = inst.when;
    }
  }
  const when = pick !== "" ? pick : ahead;
  return when === "" ? "" : when.slice(0, 16);
}

// ---- a link read from a scanned QR code (field-interface plan, stage 7) --

export type ScannedLink =
  /** A field interface, or a place inside one: the app's own route.
   *  `sure` false = the link is a Power Apps link in LeanBoard's shape,
   *  but this device's player did not say which app it is running, so
   *  the scanner must check that the interface exists HERE before
   *  following it. */
  | { kind: "place"; hash: string; sure: boolean }
  | { kind: "doc"; listId: string; itemId: number; sure: boolean }
  /** Another LeanBoard link for this app: shown, opened only on a press. */
  | { kind: "other"; what: string; params: Record<string, string> }
  /** Not a link for this app: its text is shown and nothing is opened. */
  | { kind: "text" };

const GUIDS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
/** An id as a player reports or a link spells it, reduced to what can
 *  be compared: its GUID where it carries one (a player may hand back
 *  "/providers/Microsoft.PowerApps/apps/<guid>" or "Default-<guid>"),
 *  else the text itself, lower-cased. */
const bareId = (id: string): string => {
  const t = id.trim().toLowerCase();
  return (t.match(GUIDS) ?? []).pop() ?? t;
};

/** What this device's player says the app is — for the scanner's "not a
 *  LeanBoard code" panel, so a refusal can be explained. */
export function appIdentityWords(): string {
  if (!host) return "this page is not running in the Power Apps player";
  return `this device knows the app as ${host.appId !== "" ? host.appId : "(no id given)"} in ${host.environmentId !== "" ? host.environmentId : "(no environment given)"}`;
}

/** Is the text a Power Apps player link at all (whoever's)? */
export function looksLikePlayerLink(text: string): boolean {
  try {
    const u = new URL(text.trim());
    return (u.protocol === "https:" && u.hostname.toLowerCase() === "apps.powerapps.com") || u.protocol === "ms-apps:";
  } catch {
    return false;
  }
}

/** What a scanned code is. A link counts as LeanBoard's only when it is
 *  a Power Apps player link — the browser one
 *  (apps.powerapps.com/play/e/<environment>/app/<app>) or the phone
 *  app's own (ms-apps:///providers/Microsoft.PowerApps/apps/<app>) — for
 *  THIS app. An app id is unique to its environment, so the app decides
 *  it; the environment is compared too where both sides give one.
 *
 *  FOUND ON AN iPHONE (Ben, 2026-11-29): the first build compared the
 *  link with what the player reports and called LeanBoard's own link
 *  "not a LeanBoard code" — the phone's player does not report the app
 *  the way the browser's does (what it does report is not known here).
 *  So: ids are compared by their GUID, whatever is wrapped round it,
 *  and a match is `sure`. A Power Apps link in LeanBoard's shape that
 *  does NOT match — or a player that names no app — is returned as
 *  `sure: false`: the scanner follows it only once it has found the
 *  interface (or the document's library) in this app's own data. A
 *  link of another kind (a view, a board) is offered to open only when
 *  sure.
 *
 *  Outside the player (the harness) a link to this very page is ours.
 *  Anything else is text. Pure but for the host it was told of. */
export function readScannedLink(text: string, here: { origin: string; pathname: string } | null = typeof window === "undefined" ? null : window.location): ScannedLink {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return { kind: "text" };
  }
  const path = url.pathname.toLowerCase();
  let ours = false;
  let sure = true;
  if (host) {
    const web = url.protocol === "https:" && url.hostname.toLowerCase() === "apps.powerapps.com" && path.startsWith("/play/");
    const phone = url.protocol === "ms-apps:" && path.includes("/microsoft.powerapps/apps/");
    if (web || phone) {
      const linkApp = bareId(phone ? path.slice(path.lastIndexOf("/apps/") + 6) : path.includes("/app/") ? path.slice(path.lastIndexOf("/app/") + 5) : path.slice(6));
      // the browser link names the environment in its path, the phone
      // link in a parameter
      const linkEnv = bareId(path.match(/\/e\/([^/]+)\//)?.[1] ?? url.searchParams.get("environmentId") ?? "");
      const mine = bareId(host.appId);
      const myEnv = bareId(host.environmentId);
      // The id matches: ours, with nothing more to ask. It does not —
      // or the player named no app: the SHAPE is LeanBoard's, and the
      // scanner follows it only once it has found what the link names
      // in this app's own data. That holds whatever a device's player
      // reports about the app, which cannot be seen from here; and a
      // code from another environment names an interface this one does
      // not have.
      ours = true;
      sure = mine !== "" && linkApp === mine && (linkEnv === "" || myEnv === "" || linkEnv === myEnv);
    }
  } else if (here !== null) {
    ours = url.origin === here.origin && url.pathname === here.pathname;
  }
  if (!ours) return { kind: "text" };
  const params: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    params[k.toLowerCase()] = v.trim();
  });
  const find = params[FIND_PARAM] ?? "";
  if (find !== "") return { kind: "place", hash: fieldRouteOf(find), sure };
  const doc = params[DOC_PARAM] ?? "";
  if (doc !== "") {
    const cut = doc.lastIndexOf(":");
    const itemId = Number(doc.slice(cut + 1));
    if (cut > 0 && Number.isInteger(itemId) && itemId > 0) return { kind: "doc", listId: doc.slice(0, cut), itemId, sure };
    return { kind: "text" };
  }
  // a link this device cannot be sure is this app's is not offered to open
  if (!sure) return { kind: "text" };
  const what = (params[DOCVIEW_PARAM] ?? "") !== "" ? "a Documents view" : (params[PRVIEW_PARAM] ?? "") !== "" ? "a priorities view" : (params[IMPVIEW_PARAM] ?? "") !== "" ? "an improvement view" : (params[ACTION_PARAM] ?? "") !== "" ? "an action" : (params[LAUNCH_PARAM] ?? "") !== "" ? "a ritual board" : "LeanBoard";
  return { kind: "other", what, params };
}

/** The route for "Open in LeanBoard" on a scanned link of another kind:
 *  the launch's own rule over the link's parameters. */
export function routeForScanned(params: Record<string, string>): string {
  const t = targetFor((name) => params[name] ?? "");
  return t !== "" ? t : "#/";
}

