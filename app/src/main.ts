// LeanBoard app shell — vanilla TS, hash-routed. Screens mount the
// toolkit's platform-free editor classes through CardHost; data comes
// from the typed Dataverse store inside Power Apps, demo data on a bare
// dev server.

import { setActionAttachmentsProvider, setActionDirectoryProvider, setActionProblemRoad, setActionLinkProvider, setActionCommentTeller, setActionMessageProvider, setActionTeamProvider, setActionViewerProvider, setEndorsementLookup, setNextMeetingProvider, setRescheduleProvider } from "../../shared/ui/actionLinkProvider";
import { firstScreenMounted, whenFirstScreenLoaded } from "./store/reads";
import { el, clear } from "../../shared/ui/dom";
import { helpBarButton, helpButton } from "./help/help";
import { setPopupHelp } from "../../shared/ui/helpName";
import { capDateYears } from "../../shared/ui/dateYear";
import { boardOrigin, REOPEN_PRIORITY_KEY } from "./improvement/boardOrigin";
import { getLeaveGuard, setLeaveGuard } from "./navGuard";
import "./style.css";
import { releaseFramesExcept } from "./embedFrames";

// a date box takes a four-digit year, wherever it is
capDateYears();

// the "?" of a popup that a control opens (help callouts)
setPopupHelp(helpButton);

// what an action may be linked to — every action dialog reads this one
// provider (loaded on first use; the shell carries the registry only)
setActionLinkProvider(() => import("./actions/linkTargets").then((m) => m.loadLinkContext()));
// due-date moves: which actions ask for a reason, and the organisation's
// reasons — read on first use, like the link list
setRescheduleProvider(() => import("./actions/reschedule").then((m) => m.loadRescheduleSettings()));
// the "Next meeting" quick due date, on a meeting's board only
setNextMeetingProvider(() => (/^#\/(board|edit)\//.test(window.location.hash) ? import("./actions/nextMeeting").then((m) => m.nextMeeting()) : Promise.resolve("")));
// adding someone from the directory while assigning an action: offered
// to admins only (people/directoryAdd.ts decides), loaded on first use
setActionDirectoryProvider(() =>
  import("./people/directoryAdd").then(async (m) => (await m.myDirectoryRoad({ site: "", department: "" }, [])) ?? null)
);
// a leader's team on a shared action, and "Message about this action"
// (2026-11-17): both read the directory or send through the notify
// connectors — loaded on first use, never in the shell
setActionTeamProvider(() => import("./actions/team").then((m) => m.teamRoad()));
setActionMessageProvider((req) => void import("./actions/message").then((m) => m.openActionMessage(req)));
// the problem ladder (cards proposal 2026-12-15, piece 3): an action's
// mark when it is under a problem, and "Make this a problem…" in its ⋮
// menu. The problems code loads when an action dialog first asks.
setActionProblemRoad({
  state: (action) => import("./problems/actionRoad").then((m) => m.problemStateOf(action)),
  make: (req) => void import("./problems/actionRoad").then((m) => m.makeProblem(req)),
});
// "Tell the others" beside the comment box (report 17c, 2026-12-08):
// the rules, the roster and the sender load on first use, never in the
// shell (a static import of the rules put the action schema in it and
// broke the shell's size ceiling). The dialog asks for the names when
// it opens, which starts the load, and again on hover, by when they
// are in hand.
let tellHalf: typeof import("./actions/commentTell") | null = null;
const tellLoad = () => import("./actions/commentTell").then((m) => (tellHalf = m));
setActionCommentTeller({
  names: (action, writerId) => {
    if (tellHalf) return tellHalf.tellNamesNow(action, writerId);
    void tellLoad().then((m) => m.tellNamesNow(action, writerId));
    return [];
  },
  tell: (req) => void tellLoad().then((m) => m.tellOfComments(req)),
});
// endorsement: does closing this action wait for its endorser, and may
// the viewer endorse? Answered from a cache the module keeps warm; the
// module loads on first use (the shell carries the registry only)
// the runtime module is loaded by the boot below (a dynamic import — it
// carries the host SDK, which stays out of the shell chunk); until then
// nobody is signed in as far as these providers know
let viewerNow: (() => { objectId: string; name: string } | null) | null = null;
const currentViewer = (): { objectId: string; name: string } | null => (viewerNow ? viewerNow() : null);
// an action's attachments & links (2026-11-17): the dialog gives the
// list room; the list itself loads on first use
setActionAttachmentsProvider((host, action, onCount) => {
  let stop: () => void = () => undefined;
  let gone = false;
  void import("./attachments/actionSlot").then((m) => {
    if (!gone) stop = m.mountActionAttachments(host, action, currentViewer(), onCount);
  });
  return () => {
    gone = true;
    stop();
  };
});
let endorsementNow: ((a: { initiativeId?: string; instanceId: string }) => { on: boolean; mine: boolean } | null) | null = null;
let endorsementAsked = false;
setEndorsementLookup((a) => {
  if (!currentViewer()) return null;
  if (endorsementNow) return endorsementNow(a);
  // first use: fetch the module and warm its cache. This ask answers
  // "not known yet" — the store applies the rule at the write regardless
  if (!endorsementAsked) {
    endorsementAsked = true;
    void import("./actions/endorsement").then((m) => {
      endorsementNow = m.endorsementNow;
      m.warmEndorsement();
    });
  }
  return null;
});
// who is commenting — the author stamped on a comment written in any
// action dialog
setActionViewerProvider(() => {
  const v = currentViewer();
  return v && v.objectId !== "" ? { whoId: v.objectId, who: v.name } : null;
});

const app = document.querySelector<HTMLDivElement>("#app")!;

const bar = el("header", "app-bar");
// the app title is the home affordance \u2014 no separate My day link
const brand = el("span", "app-brand", "LeanBoard");
brand.title = "Home";
brand.addEventListener("click", () => {
  window.location.hash = "#/";
});
const nav = el("nav", "app-nav");
const gap = el("span", "app-bar-gap");
// report a problem or idea (issues plan I1) \u2014 one affordance for every
// surface; the dialog module loads on demand, keeping the shell lean
// Report / Settings / Home are proper outline buttons beside the solid
// Add action (Ben, 2026-10-02); Home / Back sits on the far right
const reportLink = el("a", "app-btn app-btn-bar app-link-report") as HTMLAnchorElement;
reportLink.append(el("span", "app-mode-icon", "\u2690"), el("span", "", "Report"));
reportLink.href = "#";
reportLink.title = "Report a problem or share an idea";
reportLink.setAttribute("aria-label", "Report a problem or share an idea");
reportLink.addEventListener("click", (e) => {
  e.preventDefault();
  void import("./issues/report").then(({ openReportDialog }) =>
    openReportDialog({ host: document.body })
  );
});
// ＋ Add action (Ben, 2026-09-16): capture and assign an action from any
// surface — the dialog module loads on demand
const addActionLink = el("a", "app-btn app-btn-primary app-btn-addaction") as HTMLAnchorElement;
addActionLink.append(el("span", "app-btn-addaction-plus", "\uFF0B"), el("span", "", "Add action"));
addActionLink.href = "#";
addActionLink.title = "Capture an action and assign it — yours unless you link it to a board";
addActionLink.setAttribute("aria-label", "Add action");
addActionLink.addEventListener("click", (e) => {
  e.preventDefault();
  void import("./actions/quickAdd").then(({ openQuickAction }) => openQuickAction());
});
// one context button: Settings from the hub, Home everywhere else
const modeLink = el("a", "app-btn app-btn-bar app-link-cog") as HTMLAnchorElement;
const modeIcon = el("span", "app-mode-icon", "\u2699");
const modeText = el("span", "", "Settings");
modeLink.append(modeIcon, modeText);
modeLink.href = "#/settings";
modeLink.setAttribute("aria-label", "Settings");
// an initiative's board shows Home AS WELL AS Back (issue review
// 2026-12-21, issue 10): it was the one screen with no Home, and Back
// from a board opened from a priority reopens that priority's popup
const homeLink = el("a", "app-btn app-btn-bar app-link-cog") as HTMLAnchorElement;
homeLink.append(el("span", "app-mode-icon", "\u2302"), el("span", "", "Home"));
homeLink.href = "#/";
homeLink.setAttribute("aria-label", "Home");
nav.appendChild(gap);
nav.appendChild(reportLink);
nav.appendChild(modeLink);
// Help (help callouts, docs/help-callouts-plan-2026-12-17.md): one place
// for every screen, left of Add action (Ben, 2026-12-17). Greyed where
// the screen on show has no callouts. help.ts is ~1 kB and imports
// nothing; the engine and the words load when it is pressed.
nav.appendChild(helpBarButton(nav));
nav.appendChild(addActionLink);
bar.append(brand, nav);
app.appendChild(bar);

const outlet = el("main", "app-outlet");
app.appendChild(outlet);

// Branding: app accent < site accent precedence, name + logo in the bar.
// Loaded lazily so the shell paints before any SDK module evaluates.
void (async () => {
  try {
    const { detectHost, currentViewer } = await import("./runtime");
    viewerNow = currentViewer;
    if (!(await detectHost())) return;
    // the signed-in person's OTHER addresses (identity.ts; issue review
    // 2026-11-29): started now, so a screen that asks "is this me" can
    // wait for it; the connector behind it loads only here
    {
      const me = currentViewer();
      if (me) {
        const { learnMyAddresses } = await import("./identity");
        let kept: Storage | null = null;
        try {
          kept = window.localStorage;
        } catch {
          kept = null;
        }
        void learnMyAddresses(me.objectId, [async () => (await import("./identityLearn")).rosterAddress(me.objectId), async () => (await import("./identityLearn")).directoryAddresses()], kept);
      }
    }
    // a shared ritual link arrives as a player launch parameter — honour
    // it once, and only when the app opened on its landing route
    const { launchTarget } = await import("./links");
    const target = launchTarget();
    // a DOC launch always wins: someone scanned a code, and there is no
    // in-app state worth protecting — the landing-route guard exists
    // for ritual/view links, where a hand-typed hash should keep ruling
    // (mobile hosts have booted on unexpected hashes, 2026-08-07)
    const landing = window.location.hash === "" || window.location.hash === "#/";
    // …and so does a field interface's link: a frontline person tapped
    // a link or scanned a code, and wants that page, nothing else
    if (target !== "" && (landing || target === "#/doc" || target.startsWith("#/find/"))) {
      if (window.location.hash === target) {
        // already on the landing route (a docview launch): no hashchange
        // will fire, so re-route by hand — the hub re-mounts and sees the
        // now-pending state
        route();
      } else {
        window.location.hash = target;
      }
    }
    const { branding, siteSettings } = await import("./store/config");
    const { viewerPerson } = await import("./store/people");
    const b = await branding();
    // the site's accent follows a profile change (issue 31)
    window.addEventListener("ltk-profile-changed", (e) => {
      const site = String((e as CustomEvent<{ site?: string }>).detail?.site ?? "").trim();
      void (async () => {
        let next = b.accent.trim();
        if (site !== "") {
          const s = await siteSettings(site).catch(() => null);
          if (s && s.accent.trim() !== "") next = s.accent.trim();
        }
        if (/^#[0-9a-fA-F]{3,8}$/.test(next)) document.documentElement.style.setProperty("--app-accent", next);
      })();
    });
    if (b.appName.trim() !== "") brand.textContent = b.appName.trim();
    if (b.logo.startsWith("data:image/")) {
      const img = el("img", "app-logo") as HTMLImageElement;
      img.src = b.logo;
      img.alt = "";
      brand.prepend(img);
      // a page with its own bar (the field interface) shows the logo too
      window.dispatchEvent(new Event("ltk-brand"));
    }
    let accent = b.accent.trim();
    const viewer = currentViewer();
    const me = viewer ? await viewerPerson(viewer.objectId) : null;
    if (me && me.site !== "") {
      const s = await siteSettings(me.site);
      if (s.accent.trim() !== "") accent = s.accent.trim();
    }
    if (/^#[0-9a-fA-F]{3,8}$/.test(accent)) {
      document.documentElement.style.setProperty("--app-accent", accent);
    }
    // the release gate (release-gate-2026-10-31.md): is this bundle the
    // current one? Hosted only — a dev server has no policy to read
    if (viewer) {
      void import("./release/gate").then((m) => m.startReleaseGate(viewer, me !== null)).catch(() => undefined);
      // the Support needed colour reaches the action dialog (flagColour.ts)
      void import("./flagColour").then((m) => m.applyFlagColour()).catch(() => undefined);
    }
    // view-as banner: a super admin previewing a lesser role always sees
    // it flagged, with a one-click way back. NO page reloads here — a raw
    // iframe reload loses the Power Apps host handshake (getContext never
    // answers), so changes repaint the banner and re-route in place.
    if (me && me.role === "superadmin") {
      const { viewAsRole, setViewAsRole } = await import("./viewAs");
      const paintViewAs = () => {
        document.querySelector(".app-viewas-banner")?.remove();
        const emulated = viewAsRole();
        if (!emulated) return;
        const banner = el("div", "app-viewas-banner");
        banner.append(
          el(
            "span",
            "app-viewas-msg",
            `Viewing as ${emulated === "siteadmin" ? "site admin" : "user"} — admin controls are hidden the way they are for that role.`
          )
        );
        const exit = el("button", "app-btn app-viewas-exit", "Exit view as");
        exit.addEventListener("click", () => {
          setViewAsRole(null);
          paintViewAs();
          window.dispatchEvent(new Event("hashchange")); // re-route in place
        });
        banner.appendChild(exit);
        app.insertBefore(banner, outlet);
      };
      paintViewAs();
      window.addEventListener("leanboard:viewas", paintViewAs);
    }
  } catch {
    /* branding is cosmetic — never block the shell */
  }
})();

let cleanup: () => void = () => undefined;
// a route call is superseded when a newer one starts before its lazy
// import resolves — the stale one must not mount (stacked screens)
let routeToken = 0;

// Screens load lazily: the shell paints before any store/SDK module
// evaluates, and a screen that fails to load shows its error instead of
// blanking the whole app (host-side failures stay debuggable).
function route(): void {
  const token = ++routeToken;
  // the old screen's clean-up is let go of BEFORE it is run: one that
  // throws was kept and thrown by every later route, and no screen ever
  // changed again (issue review 2026-12-30)
  const leave = cleanup;
  cleanup = () => undefined;
  try {
    leave();
  } catch (err) {
    console.error("a screen did not close cleanly", err);
  }
  setLeaveGuard(null); // the outgoing screen's guard never outlives it
  clear(outlet);
  // every route mounts into its OWN root. Screens fetch before painting
  // and append to their parent after the await, mostly without a dead
  // flag — so a screen superseded mid-fetch used to drop its UI into the
  // shared outlet under the next screen (the "two screens stacked" bug).
  // With a per-route root, a late append lands in a detached node.
  // display:contents keeps the outlet's flex layout applying directly.
  const screenRoot = el("div", "app-screen-root");
  outlet.appendChild(screenRoot);
  const hash = window.location.hash || "#/";
  const parts = hash.slice(2).split("/").filter(Boolean); // drop "#/"

  // Persistent embed frames live outside the routed DOM so an embed can move
  // from a board tile to its card editor without reloading. They must not
  // outlive that journey: anywhere other than a board or one of its cards,
  // drop them so a Power BI report is not left running forever.
  if (parts[0] !== "board" && parts[0] !== "edit") releaseFramesExcept(new Set());

  // Settings hides on the operational surfaces too — Home leads back.
  // On an INITIATIVE board the link is "‹ Back" to wherever the board
  // was opened from (Ben, 2026-08-27): the Improvement tab, or the
  // Priorities tab with its overlay reopened (boardOrigin handoff).
  const showHome = ["settings", "board", "edit", "adjust", "docs"].includes(parts[0] ?? "");
  const initBoard = parts[0] === "board" && (parts[1] ?? "").startsWith("init-");
  const origin = initBoard ? boardOrigin() : null;
  modeLink.onclick = null;
  if (initBoard) {
    modeIcon.textContent = "‹";
    modeText.textContent = "Back";
    modeLink.href = origin?.hash ?? "#/improvement";
    if (origin?.priorityId) {
      modeLink.onclick = () => {
        try {
          sessionStorage.setItem(REOPEN_PRIORITY_KEY, origin.priorityId ?? "");
        } catch {
          /* lands on the tab without the overlay */
        }
      };
    }
  } else {
    modeIcon.textContent = showHome ? "⌂" : "⚙";
    modeText.textContent = showHome ? "Home" : "Settings";
    modeLink.href = showHome ? "#/" : "#/settings";
  }
  // Settings reads before Add action; Home / Back goes after it, far right
  if (initBoard) nav.append(addActionLink, homeLink, modeLink);
  else {
    homeLink.remove();
    if (showHome) nav.append(addActionLink, modeLink);
    else nav.append(modeLink, addActionLink);
  }
  // the focused meeting view runs full-bleed — its own title row carries
  // the meeting name and Back; the document KIOSK (5I) is chrome-free by
  // design (a scanned code reads a procedure, nothing else)
  // …and so is the FIELD INTERFACE: its own slim bar carries its name
  // and the way back to LeanBoard
  bar.style.display = parts[0] === "edit" || parts[0] === "doc" || parts[0] === "find" ? "none" : "";
  // …whose bar sits flush with the window, as the app's own does: the
  // outlet's margin is dropped for it (Ben, 2026-11-30)
  outlet.classList.toggle("app-outlet-bleed", parts[0] === "find");

  void (async () => {
    try {
      let mount: () => () => void;
      if (parts[0] === "board" && parts[1]) {
        const { mountBoard } = await import("./screens/board");
        mount = () => mountBoard(screenRoot, parts[1], decodeURIComponent(parts[2] ?? ""));
      } else if (parts[0] === "setup" && parts[1]) {
        const { mountComposer } = await import("./screens/composer");
        mount = () => mountComposer(screenRoot, parts[1], parts[2] === "new");
      } else if (parts[0] === "adjust" && parts[1] && parts[2]) {
        const { mountInstanceComposer } = await import("./screens/composer");
        mount = () => mountInstanceComposer(screenRoot, parts[1], parts[2]);
      } else if (parts[0] === "edit" && parts[1] && parts[2] && parts[3]) {
        const { mountCardEditor } = await import("./screens/cardEditor");
        mount = () => mountCardEditor(screenRoot, parts[1], parts[2], parts[3]);
      } else if (parts[0] === "doc") {
        // the kiosk (5I) — dynamic import keeps the docs modules off the
        // startup bundle, same door the hub's Documents tab uses
        const { mountDocSolo } = await import("./docs/docSolo");
        mount = () => mountDocSolo(screenRoot);
      } else if (parts[0] === "find" && parts[1]) {
        // a field document interface — the same door as the kiosk: the
        // docs modules load on demand and never ride the startup bundle
        const { mountFieldRoute } = await import("./docs/fieldUi/route");
        mount = () => mountFieldRoute(screenRoot, hash);
      } else if (parts[0] === "boards") {
        const { mountBoards } = await import("./screens/boards");
        mount = () => mountBoards(screenRoot);
      } else if (parts[0] === "wizard") {
        const { mountWizard } = await import("./screens/wizard");
        mount = () => mountWizard(screenRoot, parts[1] ?? "");
      } else if (parts[0] === "template") {
        // Improvement: the initiative template wizard (design review 11a)
        const { mountTemplateWizard } = await import("./improvement/templateWizard");
        mount = () => mountTemplateWizard(screenRoot, decodeURIComponent(parts[1] ?? ""));
      } else if (parts[0] === "people") {
        const { mountPeople } = await import("./screens/people");
        mount = () => mountPeople(screenRoot);
      } else if (parts[0] === "settings") {
        const { mountSettings } = await import("./screens/settings");
        mount = () => mountSettings(screenRoot, parts[1] ?? "");
      } else {
        // "#/docs" lands here too: the hub fronts its Documents tab for
        // old bookmarks — the standalone page (no app chrome) is retired;
        // "#/priorities" fronts the Priorities tab the same way
        const { mountHub } = await import("./screens/hub");
        mount = () => mountHub(screenRoot);
      }
      if (token !== routeToken) return; // superseded — do not mount
      cleanup = mount();
      // the Documents warm-up waits on this, then on the screen's reads
      firstScreenMounted();
    } catch (err) {
      if (token !== routeToken) return;
      firstScreenMounted(); // a screen that failed to load holds nothing up
      const box = el("pre", "app-missing");
      box.textContent = `Screen failed to load:\n${err instanceof Error ? (err.stack ?? err.message) : String(err)}`;
      screenRoot.appendChild(box);
    }
  })();
}

// Hash routing with a leave-guard. The guarded path never touches the
// hash while deciding (each programmatic hash set queues its OWN
// hashchange event — the old revert-then-proceed dance fired three
// routes and stacked three screens). Only a refused guard reverts the
// hash, and that one event is swallowed via `suppressNext`.
let currentHash = window.location.hash || "#/";
let suppressNext = false;
let guardBusy = false;

async function onHashChange(): Promise<void> {
  if (suppressNext) {
    suppressNext = false;
    return;
  }
  const target = window.location.hash || "#/";
  if (target !== currentHash) {
    const guard = getLeaveGuard();
    if (guard) {
      if (guardBusy) return; // one prompt at a time
      guardBusy = true;
      // a guard that fails keeps the person where they are, and is asked
      // again the next time: left busy, no link worked any more
      const ok = await guard().catch((err: unknown) => (console.error("the leave question failed", err), false));
      guardBusy = false;
      if (!ok) {
        suppressNext = true;
        window.location.hash = currentHash; // stay put
        return;
      }
      setLeaveGuard(null);
    }
  }
  currentHash = window.location.hash || "#/";
  route();
}

window.addEventListener("hashchange", () => void onHashChange());
// A PNG that could not be drawn says so (issue review 2026-12-13, report
// 9): for six weeks a download that failed did nothing at all. The event
// is shared/export/png.ts's PICTURE_FAILED_EVENT, named here by its text
// so the shell does not carry that module.
// an initiative was saved over what somebody else had just changed: said
// wherever it was saved from (live/clashNotice.ts, loaded only then)
window.addEventListener("ltk-initiative-clash", (e) => {
  const { detail } = e as CustomEvent;
  void import("./live/clashNotice").then((m) => m.tellOfInitiative(detail));
});
window.addEventListener("ltk-picture-failed", () => {
  void import("./prompts").then(({ promptConfirm }) =>
    promptConfirm({ title: "The picture could not be made", note: "Nothing was downloaded. Try Download SVG; if that fails too, report it with the card's name.", confirmLabel: "Close", hideCancel: true })
  );
});
route();

// A deep link into an ALREADY-RUNNING mobile app foregrounds it without
// a boot (Ben, 2026-08-07) — launch parameters are only read at start.
// On every return to visibility, ask the host again: if it now carries
// a document scan this session has not handled, the kiosk wins. Inert
// when the host reports stale parameters (deduped) or none.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  void (async () => {
    try {
      const { logResume } = await import("./links");
      logResume("visible again — asking the host for fresh params");
      const { refreshHostParams } = await import("./runtime");
      await refreshHostParams();
      const { resumeDocLaunch } = await import("./links");
      if (resumeDocLaunch()) {
        // a beat for the host to finish waking — the first network
        // calls in the foregrounding instant can fail (the kiosk also
        // retries its own loads, so this is belt AND braces)
        await new Promise((r) => window.setTimeout(r, 400));
        if (window.location.hash === "#/doc") route();
        else window.location.hash = "#/doc";
      }
    } catch {
      /* a resume probe never breaks the running app */
    }
  })();
});

// Warm the Documents caches once the first screen is up (Ben,
// 2026-08-03). The folder tree and filter pills are a term-store walk —
// a round trip per level per set — and it is the slowest part of opening
// the tab. It is session-cached, so doing it while someone reads the hub
// makes Documents open on already-loaded data, and opening the tab
// mid-flight simply awaits the same promises.
//
// It must not compete with the app's own start. Until 2026-12-09 that was
// "when the browser is idle, or four seconds" — but a browser is idle
// while it waits on the network, so the walk ran DURING the first
// screen's load (report 16: the slowest requests of a fresh start were
// these), and an iPhone, which has no idle call, started it a flat two
// seconds in. It now waits for the app's own signal (store/reads.ts):
// the first screen mounted and its reads gone quiet — then for idle.
// It imports DYNAMICALLY so the docs modules stay off the startup bundle
// and the import gate holds, and swallows everything — a warm-up is
// never worth an error.
{
  const warm = () => {
    void import("./docs/docsStore")
      .then((m) => m.warmDocsCaches())
      .catch(() => undefined);
  };
  void whenFirstScreenLoaded().then(() => {
    const idle = (window as { requestIdleCallback?: (cb: () => void, o?: object) => number }).requestIdleCallback;
    if (typeof idle === "function") idle(warm, { timeout: 4000 });
    else setTimeout(warm, 0);
  });
}
