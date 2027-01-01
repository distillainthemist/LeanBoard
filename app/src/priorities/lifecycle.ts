// Cascaded priorities — the lifecycle UI (build item 2 / design §3, §6,
// §10, §11): the cascade review list behind the toolbar chip, the reason
// dialogs (hold / reject / close), re-parenting after the fact, and the
// priority detail overlay with its right rail. Pure decisions live in
// model.ts; writes go through store/priorities.ts.
//
// P2 stand-ins until initiatives exist (P5): the Initiatives, Charter and
// Actions tabs state that plainly; `Add initiative` is shown disabled so
// the overlay keeps its one solid primary in the right place.

import { loadInto } from "../loading";
import type { AdminScope } from "../improvement/initiativeModel";
import { el, clear } from "../../../shared/ui/dom";
import type { RosterPerson } from "../store/mappers";
import {
  appendEvent,
  CascadeData,
  decideAssignment,
  deleteAssignment,
  listEvents,
  saveAssignment,
  savePriority,
  newPriority,
  relinkParent,
} from "../store/priorities";
import { addModeToggle, modal, modalHelp, field, OrgTree, childOrgs, mountPriorityFields, PriorityFieldsHandle, priorityDetailRows, shortPriorityDialog } from "./dialogs";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the popup is ONE
// surface, "pri.popup" — its header's things and the fronted tab's. Each
// helpName below is a thing a callout in docs/help/priorities.md points at.
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import { linkAskSection } from "./linkAsks";
import PRI_SHAPES from "../help/shapes/pri.generated.json";
import { getLeaveGuard, setLeaveGuard } from "../navGuard";
import { CASCADE_STATUS_WORDS, CascadeGroup, CascadeRow, cascadeRows, cascadeRowsToRead, takeBackOutcome, takeBackWords } from "./cascadeRows";
import { priorityKey } from "../../../shared/schema/actionLinks";
import type { LtkAction } from "../../../shared/schema/actions";
import { orgsOf } from "../improvement/initiativeModel";
import type { Initiative } from "../improvement/initiativeModel";
import { rememberBoardOrigin } from "../improvement/boardOrigin";
import { popupTabFor, rememberPopupTab } from "../sessionView";
import { guardSave, promptChoice, promptConfirm, promptUnsaved } from "../prompts";
import { initiativeRow, initiativeRowHead, rowRank, yearOfPeriod } from "../improvement/initiativeRow";
import { offerStepMessage } from "./stepMessage";
import { openOwn } from "./actionsTabModel";
import { relinkPillarPlan, relinkPillarWords } from "./relinkPillar";
import { staleTag } from "../improvement/staleMark";
import { inPart, partLine, partNone, partView } from "./orgPart";
import { drivenWords } from "./initiativeProposals";
import { addReference, keyMetricMarks, roomFor, setMeasures, starredKeys } from "./measures";
import { MenuEntry, openMenu } from "../menu";
import {
  CLOSE_REASONS,
  CloseReason,
  DECLINED_PREFIX,
  descendantPriorities,
  isDeclined,
  isPulledProposal,
  spreadOf,
  OrgRef,
  orgLevel,
  orgPath,
  parentCandidates,
  priorityLiveIn,
  pullCandidates,
  orgKey,
  orgName,
  orgParent,
  parentClosed,
  Priority,
  PriorityAssignment,
  PriorityEvent,
  PrioritySettings,
  Rag,
  ragPaletteKey,
  MEASURE_CAP,
  reviewQueue,
  pillarColour,
  sameOrg,
  senderFlags,
  versionsHere,
  ownVersions,
  holdsAsWritten,
  orgOf,
  pillarHover,
  pillarLabel,
} from "./model";

// help callouts: the dot on Help needs to know this tab's screens
helpShapes(PRI_SHAPES);

/** What the screen hands the lifecycle UI — its live state and callbacks. */
export interface LifecycleCtx {
  host: HTMLElement;
  data: () => CascadeData;
  tree: OrgTree;
  roster: RosterPerson[];
  settings: PrioritySettings;
  /** A status state's colour, through the site palette and the status
   *  settings (the status rule, 2026-11-17). */
  stateColour: (state: import("../improvement/status").PriorityState) => string;
  palette: Record<string, string>;
  actor: () => { whoId: string; who: string };
  canManage: (org: OrgRef) => boolean;
  /** May the viewer ACCEPT what lands on this org's board — its owner or
   *  an admin, not the owner's direct reports (model `canApproveAt`,
   *  issue 13, 2026-11-16)? */
  canApprove: (org: OrgRef) => boolean;
  /** May the viewer hang an initiative under this priority? The one rule
   *  (`canLinkInitiative`, issue round 2026-11-06): a priority at an org
   *  they manage, or adopted at one. */
  canLink: (p: Priority) => boolean;
  /** Site setting: may this org "Accept & customise" (vs adopt as-is)? */
  canCustomise: (org: OrgRef) => boolean;
  ownerNameFor: (org: OrgRef) => string;
  /** The org's owner from organisation settings, or null. */
  ownerFor: (org: OrgRef) => { whoId: string; who: string } | null;
  /** The owner picker's suggested people + directory road for an org. */
  ownerPickerFor: (org: OrgRef) => import("./dialogs").OwnerPickerExtras;
  periodsOnOffer: () => string[];
  currentPeriod: string;
  /** The year the page is showing (the current one when no year is). */
  viewYear: () => string;
  /** The status of every initiative counted under a priority (its own
   *  and its counted descendants'), by the ONE status rule. */
  statusesFor: (p: Priority) => import("../improvement/status").StatusResult[];
  /** The priority's own status: its initiatives', and what it carries of
   *  its own — late actions, metrics off plan (2026-11-18). */
  statusOf: (p: Priority) => import("../improvement/status").PriorityStatus;
  /** Actions raised ON a priority, at the org in view (2026-11-18). */
  own: {
    /** The key such an action carries for `p` here. */
    keyFor: (p: Priority) => string;
    /** The org they are raised at — its name rides the action. */
    orgNameFor: (p: Priority) => string;
    /** The screen's shared array of every priority action. */
    all: import("../../../shared/schema/actions").LtkAction[];
    of: (p: Priority) => import("../../../shared/schema/actions").LtkAction[];
    /** Org managers only, on an active priority (decision 3). */
    canRaise: (p: Priority) => boolean;
  };
  /** The initiatives behind a priority (direct + through children), for
   *  the overlay's Initiatives/Actions tabs (P6b). */
  initiativesFor: (p: Priority) => {
    id: string;
    title: string;
    stageName: string;
    pdcaFg: string;
    pdcaBg: string;
    /** The current stage's PDCA quadrant ("" = none: a single action). */
    stagePdca: string;
    /** Every owner as one label, and all of them for a tooltip. */
    ownerName: string;
    ownerTitle: string;
    orgName: string;
    open: number;
    overdue: number;
    /** Done / future / late over its own actions. */
    counts: import("../improvement/status").ActionCounts;
    /** On track / flagged / off track, with its reasons. */
    status: import("../improvement/status").StatusResult;
    /** What a flagged initiative has asked for. */
    flagNote: string;
    /** Its metrics, ★ starred first (the summary's sparkline tiles). */
    metrics: import("../improvement/metricValues").MetricValue[];
    boardId: string;
    inheritedFrom: string;
    confidentialHidden: boolean;
    /** Part of what the org in view sees of this priority (report 22):
     *  always true on the priority's own page. */
    here: boolean;
  }[];
  /** The org whose PART of a priority the page shows: its name when the
   *  page is not the priority's owner's, "" on the owner's own page. */
  partOrgFor: (p: Priority) => string;
  /** The initiatives that DRIVE `p` at `org`: it is their primary
   *  priority and they name `org` among their other organisations
   *  (initiativeProposals.ts, report 4 of 2026-12-13). */
  drivers: (p: Priority, org: OrgRef) => Initiative[];
  /** The org whose page this is. */
  viewOrg: () => OrgRef;
  /** The raw initiatives + actions behind a priority — the Actions tab's
   *  Gantt (P8). Confidential initiatives are excluded outright. */
  ganttFor: (p: Priority) => {
    initiatives: import("../improvement/initiativeModel").Initiative[];
    actions: import("../../../shared/schema/actions").LtkAction[];
    stateFor: (i: import("../improvement/initiativeModel").Initiative) => import("../improvement/status").StatusState;
  };
  /** The priority's primary initiative AS IT COUNTS NOW (model
   *  `livePrimaryId`: still linked, active or completed) — null = none.
   *  Every tab that shows the primary's charter, metrics or commentary
   *  asks this, never the stored id (issue 1, 2026-11-16). */
  primaryOf: (p: Priority) => { id: string; title: string; completed: boolean } | null;
  /** A stored primary that no longer counts, and why. */
  stalePrimaryOf: (p: Priority) => { id: string; title: string; why: "archived" | "unlinked" | "gone" } | null;
  /** Metrics defined ON a priority (2026-11-18). */
  ownMetrics: {
    valuesOf: (p: Priority) => import("../improvement/metricValues").MetricValue[];
    /** Manages the OWNING org, on an active or proposed priority. */
    canEdit: (p: Priority) => boolean;
    /** Its readings changed: read them again and repaint. */
    refresh: (p: Priority) => Promise<void>;
  };
  /** With no primary: the metrics its objectives may be picked from —
   *  the initiatives under the priority that carry any (issue 8). */
  metricChoicesFor: (p: Priority) => {
    initiativeId: string;
    title: string;
    inheritedFrom: string;
    metrics: { key: string; name: string; objective: string; plan: string; actual: string; rag: "green" | "amber" | "red" | null; /** "No reading for 9 weeks", or "" (staleMetric.ts). */ stale?: string }[];
  }[];
  /** After any write: reload the cascade and repaint (scroll preserved). */
  changed: () => Promise<void>;
  /** The initiative behind a popup row (null = not loaded / confidential
   *  and hidden) — the row menu and the Metrics card act on it (issue 32). */
  initiativeById: (id: string) => import("../improvement/initiativeModel").Initiative | null;
  /** Super or site admin — may act on any initiative. */
  viewerAdminScope: AdminScope;
  /** After an initiative write from the popup: re-read the initiatives
   *  (rows, tallies) and repaint. */
  initiativesChanged: () => Promise<void>;
  /** Requests to link an initiative to a priority, for those who may
   *  decide them (issue review 2026-12-21, issue 12). */
  linkAsks: import("./linkAsks").LinkAskCtx;
  /** Open the detail overlay for a priority (used by the review list). */
  open: (p: Priority) => void;
  /** Its planned end is before the year in view (`endsBefore`): "Extend
   *  to <year>" is offered — the review flag's own answer, and the way
   *  into a year not yet begun. */
  reviewDue: (p: Priority) => boolean;
  extend: (p: Priority) => Promise<void>;
  /** Does `org` still have live initiatives linked STRAIGHT to the
   *  priority from above (Q9)? It then holds it as written. */
  straightAt: (parentId: string, org: OrgRef) => boolean;
}

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

// ---- reason dialogs (§10) ------------------------------------------------------

export function reasonDialog(host: HTMLElement, title: string, note: string, placeholder: string): Promise<string | null> {
  return new Promise((resolve) => {
    const m = modal(host, title, note);
    const ta = el("textarea", "app-input") as HTMLTextAreaElement;
    ta.rows = 3;
    ta.placeholder = placeholder;
    m.body.appendChild(ta);
    const err = el("div", "app-cp-err", "");
    m.body.appendChild(err);
    const done = (v: string | null) => {
      m.close();
      resolve(v);
    };
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => done(null));
    const ok = btn("Send", "app-btn app-btn-primary");
    ok.addEventListener("click", () => {
      if (ta.value.trim() === "") {
        err.textContent = "A reason is needed — the sender sees it.";
        ta.focus();
        return;
      }
      done(ta.value.trim());
    });
    m.footer.append(cancel, ok);
    ta.focus();
  });
}

/** "Why is this closing?" — reason picklist + optional note. */
export function closeDialog(
  host: HTMLElement,
  p: Priority,
  mode: "complete" | "archive",
  /** Its own actions still open: said first, and they stay open. */
  openActions = 0
): Promise<{ reason: CloseReason; note: string } | null> {
  return new Promise((resolve) => {
    const m = modal(host, mode === "complete" ? "Complete priority" : "Archive priority", `“${p.statement.slice(0, 120)}”`);
    if (openActions > 0) {
      m.body.appendChild(
        el("div", "app-cp-openwarn", `${openActions} action${openActions === 1 ? "" : "s"} on this priority ${openActions === 1 ? "is" : "are"} still open. ${openActions === 1 ? "It stays" : "They stay"} open.`)
      );
    }
    m.body.appendChild(el("div", "app-cp-q", "Why is this closing?"));
    const list = el("div", "app-cp-reasons");
    let chosen: CloseReason | null = null;
    const paint = () => {
      list.querySelectorAll(".app-cp-reason").forEach((b) => b.classList.toggle("app-cp-reason-on", b.textContent === chosen));
    };
    for (const r of CLOSE_REASONS) {
      const b = btn(r, "app-cp-reason");
      b.addEventListener("click", () => {
        chosen = r;
        paint();
      });
      list.appendChild(b);
    }
    m.body.appendChild(list);
    const note = el("textarea", "app-input") as HTMLTextAreaElement;
    note.rows = 2;
    note.placeholder = "Optional note";
    m.body.appendChild(field("Note", note));
    const err = el("div", "app-cp-err", "");
    m.body.appendChild(err);
    const done = (v: { reason: CloseReason; note: string } | null) => {
      m.close();
      resolve(v);
    };
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => done(null));
    const ok = btn(mode === "complete" ? "Complete" : "Archive", "app-btn app-btn-primary");
    ok.addEventListener("click", () => {
      if (chosen === null) {
        err.textContent = "Pick a reason.";
        return;
      }
      done({ reason: chosen, note: note.value.trim() });
    });
    m.footer.append(cancel, ok);
  });
}

// ---- lifecycle writes -------------------------------------------------------------

/** The ONE save of a priority's fields: what its Details tab saves, and
 *  what a cell of the admin table saves (issue review 2026-12-21, issue
 *  2: the table is a second surface, never a second rule). The fields
 *  are written onto a copy, the row saved, the live priority brought up
 *  to date, and the change put in its history. */
export async function applyPriorityFields(live: Priority, fields: PriorityFieldsHandle, data: CascadeData, actor: { whoId: string; who: string }): Promise<void> {
  const before = live.statement;
  const copy: Priority = { ...live, org: { ...live.org }, placements: [...live.placements] };
  fields.apply(copy);
  await savePriority(copy, data);
  Object.assign(live, copy);
  await appendEvent(live, "edited", before !== live.statement ? { from: before, to: live.statement } : { fields: "properties" }, actor);
}

export async function closePriority(
  ctx: LifecycleCtx,
  p: Priority,
  mode: "complete" | "archive",
  r: { reason: CloseReason; note: string }
): Promise<void> {
  const data = ctx.data();
  p.status = mode === "complete" ? "completed" : "archived";
  p.statusReason = r.note !== "" ? `${r.reason} — ${r.note}` : r.reason;
  // the span's END: the period this closes in (2026-10-02)
  p.toPeriod = ctx.currentPeriod;
  await savePriority(p, data);
  await appendEvent(p, mode === "complete" ? "completed" : "archived", { reason: r.reason, note: r.note }, ctx.actor());
  await ctx.changed();
}

/** Set a completed / archived priority back to active — its span opens
 *  again (the stamped end clears). */
/** The primary initiative's charter (its Canvas card, bound fields
 *  included) or its Metrics card — one per tab (Ben, 2026-09-14) —
 *  mounted read-only from the initiative board with the board's own
 *  renderers. */
/** The primary initiative's commentary (2026-09-29): the latest update in
 *  full, the earlier ones beneath — and the team adds and edits here as
 *  on the initiative's own board (the same dialog, the same writes). */
async function mountPrimaryCommentary(
  host: HTMLElement,
  initiativeId: string,
  actor: { whoId: string; who: string },
  priorityId = "",
  recencyDays?: number,
  /** An update raised or cleared the flag — the screen's picture is stale. */
  onFlagChanged?: () => void
): Promise<void> {
  host.appendChild(el("div", "app-cp-muted", "Loading…"));
  const [{ listInitiatives, listInitiativeEvents }, { listPeople }, { myRoles, adminOver }, { updatesFrom, staleDays }, { renderUpdateCard, renderTrail, openUpdateDialog }, { addUpdate, editUpdate }, { todayIso }] = await Promise.all([
    import("../store/initiatives"),
    import("../store/people"),
    import("../improvement/initiativeModel"),
    import("../improvement/commentaryModel"),
    import("../improvement/commentary"),
    import("../improvement/commentaryActions"),
    import("../../../shared/schema/id"),
  ]);
  if (!host.isConnected) return;
  const [all, roster] = await Promise.all([listInitiatives(), listPeople().catch(() => [])]);
  const i = all.find((x) => x.id === initiativeId) ?? null;
  if (!host.isConnected) return;
  clear(host);
  if (!i) {
    host.appendChild(el("div", "app-cp-muted", "The primary initiative no longer exists — ★ another on the Initiatives tab."));
    return;
  }
  const role = roster.find((p) => p.whoId === actor.whoId)?.role ?? "user";
  const canComment = i.status === "active" && (myRoles(i, actor.whoId).length > 0 || role === "superadmin" || role === "siteadmin");
  // who a flag raised from an update would notify
  const sponsors = (i.roles.sponsor ?? []).map((p) => ({ name: p.who, email: roster.find((r) => r.whoId === p.whoId)?.email ?? "" })).filter((p) => p.email !== "");
  const head = el("div", "app-cp-ov-charterhead");
  head.append(helpName("pri.popup.primary.name", el("span", "app-cp-ov-chartertitle", `★ ${i.title}`)), el("span", "app-cp-muted", i.description));
  const open = helpName("pri.popup.primary.open", btn("Open board ↗", "app-link"));
  open.disabled = i.boardId === "";
  open.addEventListener("click", () => {
    rememberBoardOrigin("#/priorities", priorityId);
    window.location.hash = `#/board/${i.boardId}`;
  });
  head.appendChild(open);
  host.appendChild(head);
  const bodyEl = el("div", "app-cm-tab");
  host.appendChild(bodyEl);
  const paint = async () => {
    const events = await listInitiativeEvents(i).catch(() => []);
    if (!bodyEl.isConnected) return;
    clear(bodyEl);
    const list = updatesFrom(events);
    const today = todayIso();
    const bar = el("div", "app-cm-tabhead");
    bar.appendChild(el("span", "app-sb-h", list.length > 0 ? `Updates · ${list.length}` : "Updates"));
    const stale = i.status === "active" ? staleDays(list[0]?.at ?? "", events.length > 0 ? events[events.length - 1].at : "", today, recencyDays) : null;
    if (stale !== null) bar.appendChild(helpName("pri.popup.com.stale", el("span", "app-sb-stale", `⚠ No update for ${stale} days`)));
    bar.appendChild(el("span", "app-bar-gap"));
    const edit = (u: (typeof list)[number]) =>
      openUpdateDialog({
        existing: u,
        onSave: async (fields) => {
          await editUpdate(u, fields, actor);
          await paint();
        },
      });
    if (canComment) {
      const add = helpName("pri.popup.com.add", btn("＋ Add update", "app-btn app-btn-primary app-sb-btn"));
      add.addEventListener("click", () =>
        openUpdateDialog({
          flag: { up: i.flag !== "", sponsors },
          onSave: async (fields, choice) => {
            const raising = choice.change === "raise" && i.flag === "";
            await addUpdate(i, fields, choice, actor);
            await paint();
            onFlagChanged?.();
            if (!raising || choice.notify === "") return;
            const [{ sendFlagNotice, flagOrgLine }, { boardUrl }] = await Promise.all([import("../improvement/escalate"), import("../links")]);
            return `✓ Saved and marked Support needed. ${await sendFlagNotice(choice.notify, sponsors, i.title, flagOrgLine(actor.who, i), fields.support.trim(), boardUrl(i.boardId))}`;
          },
        })
      );
      bar.appendChild(add);
    }
    bodyEl.appendChild(bar);
    if (list.length === 0) {
      bodyEl.appendChild(el("div", "app-cp-muted", "No commentary yet."));
      return;
    }
    const lead = renderUpdateCard(list[0], today, canComment ? () => edit(list[0]) : null);
    lead.classList.add("app-cm-lead");
    helpName("pri.popup.com.latest", lead);
    bodyEl.appendChild(lead);
    if (list.length > 1) {
      bodyEl.appendChild(helpName("pri.popup.com.earlier", el("div", "app-sb-h app-cm-earlier", "Earlier updates")));
      bodyEl.appendChild(renderTrail({ list, today, canEdit: canComment, onEdit: edit, skipLatest: true }));
    }
  };
  await paint();
}

async function mountPrimaryCard(
  host: HTMLElement,
  initiativeId: string,
  cardType: "CanvasCard" | "MetricsCard",
  who: { actor: { whoId: string; who: string }; adminScope: AdminScope; priorityId?: string }
): Promise<void> {
  host.appendChild(el("div", "app-cp-muted", "Loading…"));
  const [{ listInitiatives }, { getBoard }, { parseManifest }, { liveRow, ensureLiveRow }, { cardMounter }, { makeInitiativeBinding }, { defaultTheme }, { myRoles, adminOver }, { upsertActions }] = await Promise.all([
    import("../store/initiatives"),
    import("../store/boards"),
    import("../store/mappers"),
    import("../store/cards"),
    import("../cardRegistry"),
    import("../improvement/binding"),
    import("../../../shared/tokens"),
    import("../improvement/initiativeModel"),
    import("../store/actions"),
  ]);
  if (!host.isConnected) return;
  const i = (await listInitiatives()).find((x) => x.id === initiativeId) ?? null;
  clear(host);
  if (!i) {
    host.appendChild(el("div", "app-cp-muted", "The primary initiative no longer exists — ★ another on the Initiatives tab."));
    return;
  }
  const head = el("div", "app-cp-ov-charterhead");
  head.append(helpName("pri.popup.primary.name", el("span", "app-cp-ov-chartertitle", `★ ${i.title}`)), el("span", "app-cp-muted", i.description));
  const open = helpName("pri.popup.primary.open", btn("Open board ↗", "app-link"));
  open.disabled = i.boardId === "";
  // where the button goes: the board — or, on the Charter tab of an
  // active initiative, the board AT its Charter card (below)
  let openAt = `#/board/${i.boardId}`;
  open.addEventListener("click", () => {
    rememberBoardOrigin("#/priorities", who.priorityId ?? "");
    window.location.hash = openAt;
  });
  head.appendChild(open);
  host.appendChild(head);
  if (i.boardId === "") {
    host.appendChild(el("div", "app-cp-muted", cardType === "CanvasCard" ? "A single-action initiative — no charter or board." : "A single-action initiative — no metrics."));
    return;
  }
  const board = await getBoard(i.boardId);
  if (!board || !host.isConnected) return;
  const slots = parseManifest(board.manifestRaw).slots;
  // THE WAY TO EDIT THE CHARTER (issue review 2026-12-13, report 2). The
  // charter is read-only here and edited on the board (Ben, 2026-10-19),
  // and nothing said so: the button read "Open board" and landed on the
  // overview. On the Charter tab it now names the task and opens the
  // Charter card itself, where each field takes a click.
  const charterSlot = cardType === "CanvasCard" && i.status === "active" ? slots.find((s) => s.cardType === "CanvasCard") : undefined;
  if (charterSlot) {
    openAt = `#/edit/${i.boardId}/live/${charterSlot.cardId}`;
    open.textContent = "Edit charter ↗";
    open.title = "Open this initiative's Charter card — click a field there to change it";
  }
  const theme = defaultTheme();
  const binding = (await makeInitiativeBinding(i.boardId, () => undefined)) ?? undefined;
  // the Metrics card is WRITABLE here for whoever may add commentary —
  // a role on the initiative, or an admin, while it is active (issue 32,
  // Ben 2026-10-19); the charter stays read-only (it is edited on the board)
  const canEdit = cardType === "MetricsCard" && i.status === "active" && (myRoles(i, who.actor.whoId).length > 0 || adminOver(i, who.adminScope));
  const mountRO = async (cardType: string, title: string) => {
    const slot = slots.find((s) => s.cardType === cardType);
    const mounter = slot ? cardMounter(cardType) : null;
    if (!slot || !mounter) return;
    let row = await liveRow(i.boardId, slot.cardId).catch(() => null);
    if (!row && canEdit) {
      // no document row yet — make one so the first value lands
      row = await ensureLiveRow(i.boardId, slot.cardId, cardType)
        .then(() => liveRow(i.boardId, slot.cardId))
        .catch(() => null);
    }
    const card = el("div", `app-cp-ov-chartercard${cardType === "MetricsCard" ? " app-cp-ov-chartercard-scroll" : ""}`);
    host.appendChild(card);
    const rowId = row?.id ?? "";
    const { openStored } = await import("../store/openCard");
    const watchSave = (save: Promise<void>, retry: () => Promise<void>): void => void guardSave(`card|${rowId}`, `“${slot.title || cardType}”`, save, retry);
    const cardDoc = row ? openStored(row, cardType, slot.settings, { again: watchSave }) : null;
    mounter({
      host: card,
      title,
      boardId: i.boardId,
      cardId: slot.cardId,
      outputJson: row?.outputJson ?? "",
      people: [],
      theme,
      readOnly: !canEdit || rowId === "",
      settings: slot.settings,
      instanceKey: `${i.boardId}:${slot.cardId}`,
      instanceWhen: "",
      binding,
      actions: [],
      sources: [],
      viewer: who.actor,
      onSave: (outputJson, tileSvg) => {
        if (!canEdit || !cardDoc) return;
        watchSave(cardDoc.put({ outputJson, tileSvg }), cardDoc.retry);
      },
      onTile: () => undefined,
      onActions: (actions) => {
        if (!canEdit) return;
        // its whole list: only what changed on it is written
        const send = () => upsertActions(actions, i.boardId, { onlyChanged: true });
        void guardSave(`actions|${i.boardId}:${slot.cardId}`, `actions on “${slot.title || cardType}”`, send(), send);
      },
    });
  };
  if (!slots.some((s) => s.cardType === cardType)) {
    host.appendChild(el("div", "app-cp-muted", cardType === "CanvasCard" ? "This initiative's board has no charter card." : "This initiative's board has no Metrics card yet — Edit details adds one on save."));
    return;
  }
  await mountRO(cardType, cardType === "CanvasCard" ? "Charter" : "Metrics");
}

/** An ACCEPTED priority goes back to proposed (Ben, 2026-11-16) — its
 *  owner or an admin only, behind a confirmation that says what follows:
 *  it stops counting at once, like any proposal; orgs that adopted it
 *  as-is lose it from their boards until it is accepted again; customised
 *  copies below are left alone. No reason is asked. */
export async function moveBackToProposed(ctx: LifecycleCtx, p: Priority): Promise<boolean> {
  if (p.status !== "active" || !ctx.canApprove(p.org)) return false;
  const data = ctx.data();
  const spread = spreadOf(p, data.priorities, data.assignments);
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const note = [
    "It leaves the Priorities row for the Proposed row and stops counting: its initiatives no longer feed objectives, ratings or tallies until it is accepted again.",
    spread.adopted > 0 ? `${n(spread.adopted, "org adopted it as-is: it leaves that org's board", "orgs adopted it as-is: it leaves their boards")} too, and returns when it is accepted.` : "",
    spread.customised > 0 ? `${n(spread.customised, "customised copy below stays as it is", "customised copies below stay as they are")} — each is that org's own priority.` : "",
    spread.waiting > 0 ? `${n(spread.waiting, "cascade still waiting on an org stays", "cascades still waiting on orgs stay")} waiting.` : "",
  ]
    .filter((x) => x !== "")
    .join(" ");
  const ok = await promptConfirm({ title: `Move “${p.statement.slice(0, 60)}” back to proposed?`, note, confirmLabel: "Move back to proposed" });
  if (!ok) return false;
  p.status = "proposed";
  p.statusReason = "";
  await savePriority(p, data);
  await appendEvent(p, "proposed", { back: "yes" }, ctx.actor());
  await ctx.changed();
  return true;
}

export async function reopenPriority(ctx: LifecycleCtx, p: Priority): Promise<void> {
  const was = p.status;
  p.status = "active";
  p.statusReason = "";
  p.toPeriod = "";
  await savePriority(p, ctx.data());
  await appendEvent(p, "reopened", { from: was }, ctx.actor());
  await ctx.changed();
}

/** Send (or re-send) a priority to orgs: a fresh assignment for new
 *  targets; a declined / parked one goes back to proposed (its old reason
 *  and decision stay in History via the event). */
export async function sendCascade(ctx: LifecycleCtx, p: Priority, targets: OrgRef[]): Promise<void> {
  const data = ctx.data();
  const mine = data.assignments.filter((a) => a.priorityId === p.id);
  const sent: string[] = [];
  const resent: string[] = [];
  for (const org of targets) {
    const prior = mine.find((a) => orgKey(a.org) === orgKey(org));
    if (!prior) {
      await saveAssignment(
        { id: "", priorityId: p.id, org, status: "proposed", reason: "", decidedById: "", decidedByName: "", decidedAt: "", childPriorityId: "" },
        data
      );
      sent.push(orgName(org));
    } else if (prior.status === "rejected" || prior.status === "onhold") {
      await saveAssignment({ ...prior, status: "proposed", reason: "", decidedById: "", decidedByName: "", decidedAt: "", childPriorityId: "" }, data);
      resent.push(orgName(org));
    }
  }
  if (sent.length > 0) await appendEvent(p, "cascaded", { to: sent }, ctx.actor());
  if (resent.length > 0) await appendEvent(p, "cascaded", { to: resent, resent: true }, ctx.actor());
  // offered, never sent by itself: the owners of the orgs it went to
  const went = targets.filter((o) => sent.includes(orgName(o)) || resent.includes(orgName(o)));
  if (went.length > 0) {
    offerStepMessage(
      { step: "cascaded", statement: p.statement, org: p.org, toOrgs: went, to: went.map((o) => ctx.ownerFor(o)?.whoId ?? ""), linkOrg: went[0], period: ctx.currentPeriod },
      ctx.actor(),
      ctx.roster
    );
  }
}

// The "Cascade to…" dialog is retired (report 11, issue review
// 2026-12-08): cascading is done on the popup's Cascade tab, the one
// place — the Edit form's ticks and this dialog were two more.

// ---- cascade review list (§3) -------------------------------------------------------

/** Answer a cascade (or a pull proposed by a direct report) waiting at
 *  `org`: accept as-is, hold, or decline. Hold and Decline ask why — the
 *  sender reads the reason. True when an answer was recorded. The one
 *  road for the priority popup's buttons (2026-11-18), the executive
 *  summary's last step and the phone's list. */
export async function decideCascade(ctx: LifecycleCtx, org: OrgRef, a: PriorityAssignment, p: Priority, status: "accepted" | "onhold" | "rejected"): Promise<boolean> {
  let reason = "";
  if (status !== "accepted") {
    const r = await reasonDialog(
      ctx.host,
      status === "onhold" ? "Hold this priority" : "Decline this priority",
      `Tell ${orgName(p.org)} why — they'll see this on their view.`,
      "e.g. no capacity until Q3"
    );
    if (r === null) return false;
    reason = r;
  }
  // who raised it, read BEFORE the answer overwrites the row's "decided by"
  const pulledBy = isPulledProposal(a) ? a.decidedById : "";
  await decideAssignment(a, status, reason, ctx.actor(), "", ctx.data());
  await appendEvent(p, status === "accepted" ? "accepted" : status === "onhold" ? "held" : "rejected", { org: orgName(org), reason }, ctx.actor());
  await ctx.changed();
  // the answer is offered to whoever is waiting on it: the direct report
  // who proposed the pull, or the priority's owner who cascaded it
  if (pulledBy !== "") {
    offerStepMessage({ step: status === "accepted" ? "proposal-accepted" : status === "onhold" ? "proposal-held" : "proposal-declined", statement: p.statement, org, reason, to: [pulledBy], linkOrg: org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
  } else {
    offerStepMessage({ step: status === "accepted" ? "accepted" : status === "onhold" ? "held" : "declined", statement: p.statement, org, reason, to: [p.ownerId], linkOrg: p.org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
  }
  return true;
}

// The pop-up "Cascades to accept" list and the walk's last step that
// showed it are retired (programme D11, 2026-11-25): a cascade is
// answered in its priority's popup, on every screen. `decideCascade` and
// `customiseInto` are what the popup calls.

// ---- customise / pull / drop (issue round 2026-11-06, #2) -------------------------

/**
 * `p` as a priority of `org`'s own: the ONE place a priority is copied
 * (Q12, 2026-12-02 — the description comes with the statement). Two
 * roads use it: Customise, which then links the copy under `p`, and a
 * cascade taken back from an org that held `p` as written (report 8,
 * 2026-12-08), which leaves it standing alone. What comes: the
 * statement, the short description, the sub-pillar with its year-by-year
 * moves, the start year, and the org's owner. Never the parent's
 * measures, commentary, charter, history or actions.
 */
function copyForOrg(ctx: LifecycleCtx, org: OrgRef, p: Priority): Priority {
  const data = ctx.data();
  const draft = newPriority(org, p.period);
  draft.statement = p.statement;
  draft.shortDescription = p.shortDescription;
  draft.pillarId = p.pillarId;
  draft.placements = p.placements.map((x) => ({ ...x }));
  // the receiving org's owner by default, else whoever acts
  const owner = ctx.ownerFor(org) ?? ctx.actor();
  draft.ownerId = owner.whoId;
  draft.ownerName = owner.who;
  draft.order = data.priorities.filter((x) => orgKey(x.org) === orgKey(org) && x.pillarId === p.pillarId).length + 1;
  return draft;
}

// ---- taking a cascade back (report 8, issue review 2026-12-08) --------------------
// The sending side had no way out: a cascade sent and live was ticked
// and locked. Taking one back CUTS THE LINK AND REMOVES NOTHING — what an
// org had under the priority stays, as that org's own.

export interface TakeBackStep {
  row: CascadeRow;
  /** A "copy" org's initiatives under the priority: they move to its copy. */
  initiatives: Initiative[];
  /** …and the actions it raised on the priority. */
  actions: LtkAction[];
}

/** What taking `p` back from each of `rows` will do — read before the
 *  one confirmation, which names every org and what follows there. */
export async function planTakeBack(p: Priority, rows: CascadeRow[]): Promise<TakeBackStep[]> {
  const copies = rows.filter((r) => takeBackOutcome(r) === "copy");
  if (copies.length === 0) return rows.map((row) => ({ row, initiatives: [], actions: [] }));
  const [{ listInitiatives }, { actionsForPriorities }] = await Promise.all([import("../store/initiatives"), import("../store/actions")]);
  const [inits, acts] = await Promise.all([listInitiatives(), actionsForPriorities()]);
  const linked = inits.filter((i) => i.priorities.some((l) => l.priorityId === p.id));
  return rows.map((row) => {
    if (takeBackOutcome(row) !== "copy") return { row, initiatives: [], actions: [] };
    return {
      row,
      // the org's part of the priority (the inPart rule): what is filed
      // under it or shown in it
      initiatives: linked.filter((i) => inPart(orgsOf(i).map(orgOf), row.org, p.org)),
      actions: acts.filter((a) => a.instanceId === priorityKey(p.id, orgKey(row.org))),
    };
  });
}

/**
 * Take `p` back from the orgs of `plan`. For each org, in this order, so
 * that a failure part-way leaves nothing pointing at a priority that is
 * not there: make the copy (an org that held it as written), move that
 * org's initiatives and actions to it, let the org's own versions stand
 * alone — and only then cut the link. Returns the orgs it could not
 * finish at.
 */
export async function applyTakeBack(ctx: LifecycleCtx, p: Priority, plan: TakeBackStep[]): Promise<OrgRef[]> {
  const data = ctx.data();
  const failed: OrgRef[] = [];
  const [{ saveInitiative }, { upsertActions }] = await Promise.all([import("../store/initiatives"), import("../store/actions")]);
  for (const step of plan) {
    const org = step.row.org;
    const outcome = takeBackOutcome(step.row);
    try {
      let copyId = "";
      if (outcome === "copy") {
        const copy = copyForOrg(ctx, org, p);
        copy.plannedEnd = p.plannedEnd;
        copy.rowId = await savePriority(copy, data);
        data.priorities.push(copy);
        copyId = copy.id;
        await appendEvent(copy, "created", { statement: copy.statement, takenBackFrom: p.id }, ctx.actor());
        for (const i of step.initiatives) {
          i.priorities = i.priorities.map((l) => (l.priorityId === p.id ? { ...l, priorityId: copy.id } : l));
          await saveInitiative(i);
        }
        const moved = step.actions.map((a) => ({ ...a, instanceId: priorityKey(copy.id, orgKey(org)) }));
        if (moved.length > 0) await upsertActions(moved);
      }
      // the org's own versions stand alone
      for (const c of step.row.children) {
        const child = data.priorities.find((x) => x.id === c.id);
        if (!child) continue;
        child.parentId = "";
        await savePriority(child, data);
        await appendEvent(child, "takenback", { from: orgName(p.org), parent: p.id }, ctx.actor());
      }
      // …and only now the link is cut
      const key = orgKey(org);
      for (const a of data.assignments.filter((x) => x.priorityId === p.id && orgKey(x.org) === key)) {
        if (a.id !== "") await deleteAssignment(a.id);
        data.assignments.splice(data.assignments.indexOf(a), 1);
      }
      await appendEvent(p, "takenback", { org: orgName(org), outcome, copy: copyId }, ctx.actor());
    } catch (e) {
      console.warn("take back failed at", orgName(org), e);
      failed.push(org);
    }
  }
  return failed;
}

/** The org's own customised child of `p`: the priority dialog prefilled
 *  from it, then the assignment (p × org) recorded as accepted with the
 *  child — the existing one when there is one, a new one otherwise (a
 *  pull, or customising a priority adopted as-is). True when saved. */
export async function customiseInto(
  ctx: LifecycleCtx,
  org: OrgRef,
  p: Priority,
  a: PriorityAssignment | null,
  title: string,
  /** The person may add but not approve: the customised copy waits as a
   *  proposal (a pull by an owner's direct report — issue 13). */
  asProposal = false
): Promise<boolean> {
  const data = ctx.data();
  const draft = copyForOrg(ctx, org, p);
  draft.parentId = p.id;
  // the SHORT form (report 11, issue review 2026-12-08): the parent's
  // statement, there to reword. Its sub-pillar, year and owner take
  // their defaults and are changed on Details, which opens next;
  // cascading it on is done on its Cascade tab.
  const ok = await shortPriorityDialog({
    host: ctx.host,
    title,
    saveLabel: asProposal ? "Propose" : "Customise",
    priority: draft,
    pillars: data.pillars,
    periodSettings: ctx.settings.period,
    viewYear: ctx.currentPeriod,
    periods: ctx.periodsOnOffer(),
    roster: ctx.roster,
    ownerPicker: ctx.ownerPickerFor(org),
  });
  if (!ok) return false;
  const r = { priority: draft };
  if (asProposal) r.priority.status = "proposed";
  r.priority.rowId = await savePriority(r.priority, data);
  data.priorities.push(r.priority);
  await appendEvent(r.priority, asProposal ? "proposed" : "created", { statement: r.priority.statement, customisedFrom: p.id }, ctx.actor());
  // a copy that is only PROPOSED has not been taken on: the parent is
  // marked customised when the proposal is accepted (the popup's Accept),
  // not now — the sender read "✓ customised" for something its org's
  // owner had not seen, and went on reading it if the owner declined
  // (found 2026-11-18)
  if (!asProposal) {
    await recordAccepted(ctx, org, p, a, r.priority.id);
    await appendEvent(p, "customised", { org: orgName(org), child: r.priority.id, statement: r.priority.statement }, ctx.actor());
  }
  // The initiative that brought the priority here comes with the org's
  // OWN version (Ben, 2026-12-14, report 4): it is linked to the
  // original, so under the version alone it would not show — the very
  // work the org just agreed to. A second, non-primary link; its primary
  // link stays. Only the initiatives that drive it HERE.
  const drivers = ctx.drivers(p, org).filter((i) => !i.priorities.some((l) => l.priorityId === r.priority.id));
  if (drivers.length > 0) {
    const { saveInitiative, appendInitiativeEvent } = await import("../store/initiatives");
    for (const i of drivers) {
      try {
        i.priorities = [...i.priorities, { priorityId: r.priority.id, primary: false }];
        await saveInitiative(i);
        await appendInitiativeEvent(i, "edited", { fields: "linked priorities", linked: r.priority.statement, org: orgName(org) }, ctx.actor());
      } catch {
        /* the version is made; the link can be added from the initiative */
      }
    }
  }
  await ctx.changed();
  if (asProposal) {
    offerStepMessage({ step: "proposed", statement: r.priority.statement, org, to: [ctx.ownerFor(org)?.whoId ?? ""], linkOrg: org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
  } else {
    offerStepMessage({ step: "customised", statement: p.statement, org, to: [p.ownerId], linkOrg: p.org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
  }
  // the new priority's popup, on Details: everything else about it is set there
  const made = ctx.data().priorities.find((x) => x.id === draft.id);
  if (made) {
    rememberPopupTab(made.id, "details");
    ctx.open(made);
  }
  return true;
}

/** p × org recorded as accepted (child "" = adopted as-is): the given or
 *  existing assignment is decided, else a new one is written. */
export async function recordAccepted(ctx: LifecycleCtx, org: OrgRef, p: Priority, a: PriorityAssignment | null, childId: string): Promise<void> {
  const data = ctx.data();
  const row = a ?? data.assignments.find((x) => x.priorityId === p.id && orgKey(x.org) === orgKey(org)) ?? null;
  if (row) {
    await decideAssignment(row, "accepted", "", ctx.actor(), childId, data);
    return;
  }
  const by = ctx.actor();
  await saveAssignment(
    { id: "", priorityId: p.id, org: { ...org }, status: "accepted", reason: "", decidedById: by.whoId, decidedByName: by.who, decidedAt: new Date().toISOString(), childPriorityId: childId },
    data
  );
}

/**
 * ＋ Priority → Pull from above: an active priority at an org above this
 * one (never a peer), adopted as-is or customised. Below the site's
 * customisation floor the pull adopts as-is only. Nothing is sent: the
 * receiving org's own decision is recorded and the sender sees it in its
 * Cascade tab and history.
 */
/** A field shown in words to someone who may not change it (Details):
 *  the same name its editable form carries (dialogs.ts), so one set of
 *  words serves both (stage 1 walk, item 6). */
function nameDetail(label: string, f: HTMLElement): HTMLElement {
  if (label === "Statement") return helpName("shared.fields.statement", f);
  if (label === "Short description") return helpName("shared.fields.desc", f);
  if (label === "Owner") return helpName("shared.fields.owner", f);
  if (label === "Start period") return helpName("shared.fields.start", f);
  if (label === "Planned end") return helpName("shared.fields.planned", f);
  if (label === "Sub-pillar") return helpName("shared.fields.sub", f);
  if (label === "Notes") return helpName("shared.fields.notes", f);
  return f;
}

export function pullFromAbove(ctx: LifecycleCtx, org: OrgRef, opts: { onNew?: () => void } = {}): void {
  const data = ctx.data();
  const cands = pullCandidates(org, data.priorities, data.assignments);
  const customise = ctx.canCustomise(org);
  // the org's owner or an admin adopts; anyone else who may add PROPOSES
  // the pull (issue 13, 2026-11-16)
  const approves = ctx.canApprove(org);
  const m = modal(
    ctx.host,
    opts.onNew ? "Add priority" : `Pull a priority to ${orgName(org)}`,
    customise
      ? `Active priorities set above ${orgName(org)}. Adopt one as-is, or adopt and customise its wording for this org — either way it stays linked to its parent.`
      : `Active priorities set above ${orgName(org)}. Cascades to this level are adopted as-is (the site's customisation setting).`
  ); // the narrow box, like New priority — the dialog keeps one size whichever face shows (Ben, 2026-11-06)
  modalHelp(m, helpButton("pri.pull", m.box));
  if (opts.onNew) {
    const onNew = opts.onNew;
    m.body.appendChild(
      addModeToggle("pull", () => {
        m.close();
        onNew();
      })
    );
  }
  let chosen: Priority | null = null;
  const search = el("input", "app-input") as HTMLInputElement;
  search.type = "search";
  search.placeholder = `Search ${cands.length} ${cands.length === 1 ? "priority" : "priorities"}…`;
  search.setAttribute("aria-label", "Search priorities");
  const list = el("div", "app-cp-cascade");
  m.body.append(helpName("pri.pull.search", search), list);
  // Adopt as-is is the primary (Ben, 2026-11-06)
  const adopt = helpName("pri.pull.adopt", btn(approves ? "Adopt as-is" : "Propose as-is", "app-btn app-btn-primary"));
  const custom = helpName("pri.pull.custom", btn("Customise…", "app-btn"));
  custom.title = approves ? "Adopt it reworded for this org. It stays linked to its parent." : "Propose it reworded for this org. It stays linked to its parent.";
  if (!approves) m.body.appendChild(el("div", "app-cp-muted", `A pull you make is PROPOSED: it waits for ${orgName(org)}'s owner or an admin to accept.`));
  const draw = () => {
    clear(list);
    const q = search.value.trim().toLowerCase();
    const shown = cands.filter((p) => q === "" || p.statement.toLowerCase().includes(q) || orgName(p.org).toLowerCase().includes(q));
    if (shown.length === 0) {
      list.appendChild(el("div", "app-cp-muted", cands.length === 0 ? "Nothing to pull — every active priority above is already here, or none is set." : "Nothing matches."));
    }
    let lastOrg = "";
    for (const p of shown) {
      if (orgKey(p.org) !== lastOrg) {
        lastOrg = orgKey(p.org);
        list.appendChild(el("div", "app-cp-menu-h", `${orgName(p.org)}${orgLevel(p.org) === "company" ? " (company)" : ""}`));
      }
      const pillar = data.pillars.find((x) => x.id === p.pillarId);
      const b = helpName("pri.pull.item", btn(`${p.statement.slice(0, 110)}${pillar ? ` · ${pillarLabel(pillar, ctx.viewOrg().site)}` : ""}`, "app-cp-reason app-cp-parentopt" + (chosen?.id === p.id ? " app-cp-reason-on" : "")));
      b.title = p.statement;
      // already customised here: still on offer, for another version of
      // the org's own (report 15, issue review 2026-12-08)
      const here = versionsHere(p, org, data.priorities);
      if (here > 0) b.appendChild(helpName("pri.pull.item.here", el("span", "app-cp-herealready", `${here} here already`)));
      b.addEventListener("click", () => {
        chosen = p;
        draw();
      });
      list.appendChild(b);
    }
    // with a version of its own the org cannot ALSO hold it as written
    // by this road: the one thing left to do is make another
    const hereNow = chosen ? versionsHere(chosen, org, data.priorities) : 0;
    adopt.disabled = chosen === null || hereNow > 0;
    adopt.title = hereNow > 0 ? `${orgName(org)} already has its own version of this priority` : "";
    custom.disabled = chosen === null;
    custom.textContent = hereNow > 0 ? "Customise another…" : "Customise…";
  };
  search.addEventListener("input", draw);
  draw();
  setTimeout(() => search.focus(), 0);
  const cancel = btn("Cancel", "app-link");
  cancel.addEventListener("click", () => m.close());
  adopt.addEventListener("click", () => {
    const p = chosen;
    if (!p) return;
    m.close();
    void (async () => {
      if (approves) {
        await recordAccepted(ctx, org, p, null, "");
        await appendEvent(p, "pulled", { org: orgName(org) }, ctx.actor());
      } else {
        // waits in the org's "to accept" queue, naming who pulled it — the
        // owner or an admin decides (isPulledProposal)
        const by = ctx.actor();
        const prior = data.assignments.find((x) => x.priorityId === p.id && orgKey(x.org) === orgKey(org)) ?? null;
        await saveAssignment(
          { id: prior?.id ?? "", priorityId: p.id, org: { ...org }, status: "proposed", reason: "", decidedById: by.whoId, decidedByName: by.who, decidedAt: new Date().toISOString(), childPriorityId: "" },
          data
        );
        await appendEvent(p, "proposed", { org: orgName(org), pulled: "yes" }, by);
        offerStepMessage({ step: "proposed", statement: p.statement, org, to: [ctx.ownerFor(org)?.whoId ?? ""], linkOrg: org, period: ctx.currentPeriod }, by, ctx.roster);
      }
      await ctx.changed();
    })();
  });
  custom.addEventListener("click", () => {
    const p = chosen;
    if (!p) return;
    m.close();
    void customiseInto(ctx, org, p, null, `Customise — from ${orgName(p.org)}`, !approves);
  });
  if (customise) m.footer.append(cancel, custom, adopt);
  else m.footer.append(cancel, adopt);
}

/** Drop a priority this org adopted as-is: the assignment turns
 *  declined with the reason, which the sender sees on its view. */
async function dropAdopted(ctx: LifecycleCtx, org: OrgRef, p: Priority): Promise<boolean> {
  const data = ctx.data();
  const a = data.assignments.find((x) => x.priorityId === p.id && orgKey(x.org) === orgKey(org) && x.status === "accepted" && x.childPriorityId === "");
  if (!a) return false;
  const reason = await reasonDialog(
    ctx.host,
    `Drop from ${orgName(org)}`,
    `“${p.statement.slice(0, 80)}” leaves ${orgName(org)}'s view. Tell ${orgName(p.org)} why — they'll see this on their view.`,
    "e.g. covered by our own priority"
  );
  if (reason === null) return false;
  await decideAssignment(a, "rejected", reason, ctx.actor(), "", data);
  await appendEvent(p, "dropped", { org: orgName(org), reason }, ctx.actor());
  await ctx.changed();
  return true;
}

// ---- detail overlay (§6) -------------------------------------------------------------

/** `adoptedAt`: the org whose matrix showed this priority as ADOPTED
 *  as-is (the parent's row) — its managers get Customise and Drop.
 *  `decideAt`: the org this priority WAITS on (a cascade sent to it, or a
 *  pull one of its people proposed) — the answer is given here. */
export function openPriorityOverlay(ctx: LifecycleCtx, p: Priority, adoptedAt: OrgRef | null = null, decideAt: OrgRef | null = null): () => void {
  const scrim = el("div", "app-cp-scrim");
  const box = el("div", "app-cp-overlay");
  scrim.appendChild(box);
  ctx.host.appendChild(scrim);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  };
  // a route change while Details holds unsaved work asks first (the
  // app's own leave guard, which also holds back the release notice)
  const guardBefore = getLeaveGuard();
  const ownGuard = async (): Promise<boolean> => (await leaveOk()) && (guardBefore ? await guardBefore() : true);
  setLeaveGuard(ownGuard);
  /** The popup's attachments block (set once it has mounted). */
  let attachHandle: { teardown: () => void } | null = null;
  const closeNow = () => {
    scrim.remove();
    attachHandle?.teardown();
    document.removeEventListener("keydown", onKey, true);
    if (getLeaveGuard() === ownGuard) setLeaveGuard(guardBefore);
    // the matrix behind the popup shows tallies too
    if (actionsTouched) {
      actionsTouched = false;
      void ctx.changed();
    }
  };
  /** Close the popup — after asking, when Details holds unsaved work
   *  (report 11, issue review 2026-12-08). `after` runs once it has
   *  closed: what used to be the line after `close()`. */
  const close = (after?: () => void) => {
    if (!detailsDirty()) {
      closeNow();
      after?.();
      return;
    }
    void leaveOk().then((ok) => {
      if (!ok) return;
      closeNow();
      after?.();
    });
  };
  document.addEventListener("keydown", onKey, true);
  scrim.addEventListener("pointerdown", (e) => {
    if (e.target === scrim) close();
  });

  // the tab it was left on, for the session — returning from a board
  // reopens the popup where the person was (issue 9, 2026-11-16)
  let tab: "initiatives" | "actions" | "commentary" | "metrics" | "details" | "cascade" | "charter" | "history" = (popupTabFor(p.id) as "initiatives" | null) ?? "initiatives";
  /** The Actions tab wrote something the screen's tallies have not seen. */
  let actionsTouched = false;
  let events: PriorityEvent[] | null = null;

  // ---- Details (report 11, issue review 2026-12-08) ---------------------
  // The priority's own fields, edited in place with ONE Save. What is
  // typed is kept while other tabs are looked at (the tab carries a mark
  // until it is saved); leaving the popup, or choosing an action from ⋮,
  // asks once with the app's Save / Discard / Cancel.
  let details: { fields: PriorityFieldsHandle; box: HTMLElement; save: HTMLButtonElement } | null = null;
  const detailsDirty = (): boolean => details !== null && details.fields.dirty();

  // ---- Attachments & links (issue review 2026-12-13, report 1) ----------
  // A priority was the one thing of the three that took none. ONE block
  // for the life of the popup: mounted as it opens, so the header's chip
  // has its count, and shown in the Details tab's right column. It saves
  // at once — it is not part of the Details form and its one Save.
  const attachBox = helpName("pri.popup.det.attach", el("div", "app-cp-ov-attach"));
  let attachCount = 0;
  let attachChip: HTMLButtonElement | null = null;
  const paintAttachChip = () => {
    if (attachChip === null) return;
    attachChip.textContent = `📎 ${attachCount}`;
    attachChip.title = attachCount > 0 ? `${attachCount} attachment${attachCount === 1 ? "" : "s"} and links — on the Details tab` : "Attachments and links — on the Details tab";
  };
  loadInto(attachBox, "Attachments and links", () => import("../attachments/prioritySlot"), ({ mountPriorityAttachments }) => {
    if (!scrim.isConnected) return;
    attachHandle = mountPriorityAttachments(attachBox, p.id, ctx.actor(), ctx.canManage(p.org), (n) => {
      attachCount = n;
      paintAttachChip();
    });
  });
  const markDetails = () => {
    const t = box.querySelector<HTMLElement>('.app-cp-ov-tab[data-tab="details"]');
    if (!t) return;
    const dirty = detailsDirty();
    t.classList.toggle("app-cp-ov-tab-unsaved", dirty);
    t.title = dirty ? "Unsaved changes" : "";
  };
  /** Write Details. False when something required is still missing: the
   *  tab is shown and nothing is saved. */
  const saveDetails = async (): Promise<boolean> => {
    const d = details;
    if (d === null) return true;
    if (d.fields.missing().length > 0) {
      tab = "details";
      paint();
      return false;
    }
    const data = ctx.data();
    const live = data.priorities.find((x) => x.id === p.id) ?? p;
    d.save.disabled = true;
    await applyPriorityFields(live, d.fields, data, ctx.actor());
    details = null;
    events = null;
    await ctx.changed();
    if (scrim.isConnected) paint();
    return true;
  };
  /** May the popup be left? Asks when Details holds unsaved work. */
  const leaveOk = async (): Promise<boolean> => {
    if (!detailsDirty()) return true;
    const r = await promptUnsaved();
    if (r === "cancel") return false;
    if (r === "discard") {
      details = null;
      if (scrim.isConnected) paint();
      return true;
    }
    return saveDetails();
  };
  /** An action that leaves or changes the priority: after the same ask. */
  const guarded = (run: () => void) => () => {
    if (!detailsDirty()) {
      run();
      return;
    }
    void leaveOk().then((ok) => {
      if (ok) run();
    });
  };

  const paint = () => {
    clear(box);
    const data = ctx.data();
    const live = data.priorities.find((x) => x.id === p.id) ?? p;
    const primary = ctx.primaryOf(live);
    const pillar = data.pillars.find((x) => x.id === live.pillarId);
    const parentL1 = pillar ? data.pillars.find((x) => x.id === pillar.parentId) : undefined;
    const can = ctx.canManage(live.org);

    // header (Ben, 2026-08-24): chip ABOVE the title (a chip, not a
    // button — pill, tinted with the pillar's colour), the old rail-foot
    // actions promoted to the header's right
    const head = el("div", "app-cp-ov-head");
    const headText = el("div", "app-cp-ov-headtext");
    // by the names the site in view gives them (issue 13, 2026-12-24);
    // the company's stay on hover where the site has its own
    const hereSite = ctx.viewOrg().site;
    const chip = el("span", "app-cp-ov-pillar", pillar ? `${parentL1 ? pillarLabel(parentL1, hereSite) + " › " : ""}${pillarLabel(pillar, hereSite)}` : "No sub-pillar");
    if (pillar && (pillarHover(pillar, hereSite) !== "" || (parentL1 && pillarHover(parentL1, hereSite) !== ""))) chip.title = `${parentL1 ? parentL1.name + " › " : ""}${pillar.name} (the company's names)`;
    // the PILLAR's colour (report 12, 2026-12-08: a sub-pillar's own is retired)
    const colour = pillar ? pillarColour(data.pillars, pillar.id) : "";
    if (colour !== "") {
      chip.style.background = `color-mix(in srgb, ${colour} 14%, white)`;
      chip.style.color = `color-mix(in srgb, ${colour} 82%, black)`;
    }
    headText.appendChild(helpName("pri.popup.pillar", chip));
    headText.appendChild(helpName("pri.popup.statement", el("h2", "app-cp-ov-statement", live.statement)));
    // its short description, whole, whatever the wall's switch says —
    // the overview is the priority's full record
    if (live.shortDescription !== "") headText.appendChild(helpName("pri.popup.desc", el("p", "app-cp-ov-desc", live.shortDescription)));
    // waiting on the org in view: a cascade from above, or a pull one of
    // its people proposed (the answer was a separate pop-up list)
    const waiting = decideAt ? (reviewQueue(decideAt, data.assignments).find((a) => a.priorityId === live.id) ?? null) : null;
    const waitingPulled = waiting !== null && isPulledProposal(waiting);
    const mayDecide = waiting !== null && decideAt !== null && (waitingPulled ? ctx.canApprove(decideAt) : ctx.canManage(decideAt));
    if (waiting !== null && decideAt !== null) {
      // raised because an initiative is shown here: say which (report 4)
      const driven = waitingPulled ? drivenWords(ctx.drivers(live, decideAt), "") : "";
      const what = waitingPulled
        ? `Proposed for ${orgName(decideAt)}${waiting.decidedByName !== "" ? ` by ${waiting.decidedByName}` : ""}${driven !== "" ? `, ${driven}` : ""}`
        : `Cascaded to ${orgName(decideAt)}`;
      const held = waiting.status === "onhold" ? ` — on hold${waiting.reason !== "" ? `: “${waiting.reason}”` : ""}` : "";
      const whose = mayDecide ? " — yours to accept or decline" : waitingPulled ? " — waiting for the org's owner or an admin" : " — waiting for someone who manages the org";
      headText.appendChild(helpName("pri.popup.standing", el("div", "app-cp-ov-proposedpill", `${what}${held}${whose}`)));
    } else if (live.status === "proposed") {
      headText.appendChild(helpName("pri.popup.standing", el("div", "app-cp-ov-proposedpill", ctx.canApprove(live.org) ? "Proposed — yours to accept or decline" : "Proposed — waiting for the org's owner or an admin")));
    } else if (isDeclined(live)) {
      headText.appendChild(helpName("pri.popup.standing", el("div", "app-cp-ov-proposedpill app-cp-ov-declinedpill", live.statusReason)));
    }
    const meta = el("div", "app-cp-ov-meta", [orgName(live.org), live.period, live.ownerName !== "" ? `owner ${live.ownerName}` : "no owner", primary !== null ? `★ ${primary.title}${primary.completed ? " (completed)" : ""}` : "", live.status !== "active" ? live.status : ""].filter((s) => s !== "").join(" · "));
    // 📎 n: the priority's attachments & links, shown at zero too — the
    // sign that they exist, and the way to them on the Details tab
    // (2026-12-13, report 1)
    attachChip = btn("", "app-im-chip app-ib-attachchip app-cp-ov-attachchip");
    attachChip.addEventListener("click", () => {
      tab = "details";
      rememberPopupTab(p.id, tab);
      paint();
      attachBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    paintAttachChip();
    meta.appendChild(helpName("pri.popup.attach", attachChip));
    headText.appendChild(helpName("pri.popup.facts", meta));
    head.appendChild(headText);
    const headBtns = el("div", "app-cp-ov-headbtns");
    const add = helpName("pri.popup.addinit", btn("Add initiative", "app-btn app-btn-primary"));
    // the one link rule (issue round 2026-11-06): only under a priority
    // at an org the viewer manages, or adopted at one
    const mayLink = ctx.canLink(live);
    add.title = mayLink
      ? "Create an initiative linked to this priority"
      : `Initiatives link to priorities at an org you manage — pull this priority to your org first (＋ Priority → Pull from above)`;
    // initiatives may hang under a proposal too (issue 13)
    add.disabled = (live.status !== "active" && live.status !== "proposed") || !mayLink;
    add.addEventListener("click", () => {
      // hand the priority to the Improvement tab's create flow (design 1.3:
      // pre-filled and locked to the source priority)
      try {
        sessionStorage.setItem("ltk-pending-init-priority", JSON.stringify({ priorityId: live.id, label: live.statement.slice(0, 60) }));
      } catch {
        /* fine */
      }
      close(() => {
        window.location.hash = "#/improvement";
      });
    });
    // an action on the priority itself: outline, left of the one solid
    // button — for the people who manage the org it is raised at
    const addAction = ctx.own.canRaise(live) ? btn("Add action", "app-btn") : null;
    if (addAction) {
      addAction.title = "Raise an action on this priority";
      helpName("pri.popup.addaction", addAction);
      addAction.addEventListener("click", () => {
        void import("./priorityActions").then((m) =>
          m.raisePriorityAction(ctx, live, () => {
            if (!scrim.isConnected) return;
            tab = "actions";
            rememberPopupTab(p.id, "actions");
            paint();
          })
        );
      });
    }
    if (waiting !== null && decideAt !== null) {
      // ONE solid button: Accept. The rest are outline, and Hold and
      // Decline ask why. Nothing to link an initiative to until it is
      // taken on, so "Add initiative" gives way.
      if (mayDecide) {
        const at = decideAt;
        const w = waiting;
        const answer = (status: "accepted" | "onhold" | "rejected") => {
          void decideCascade(ctx, at, w, live, status).then((done) => {
            if (done) close();
          });
        };
        const decline = helpName("pri.popup.decline", btn("Decline…", "app-btn"));
        decline.addEventListener("click", () => answer("rejected"));
        const hold = helpName("pri.popup.hold", btn(w.status === "onhold" ? "Update hold…" : "Hold…", "app-btn"));
        hold.addEventListener("click", () => answer("onhold"));
        headBtns.append(decline, hold);
        if (ctx.canCustomise(at)) {
          const customise = helpName("pri.popup.customise", btn("Customise…", "app-btn"));
          customise.title = "Accept it reworded for this org. It stays linked to its parent.";
          customise.addEventListener("click", () => {
            void customiseInto(ctx, at, live, w, `Customise — from ${orgName(live.org)}`).then((ok) => {
              if (ok) close();
            });
          });
          headBtns.appendChild(customise);
        }
        const accept = helpName("pri.popup.accept", btn("Accept", "app-btn app-btn-primary"));
        accept.title = ctx.canCustomise(at) ? "Take it on as it is written" : "Cascades to this level are adopted as written";
        accept.addEventListener("click", () => answer("accepted"));
        headBtns.appendChild(accept);
      }
    } else {
      // on the Actions tab the card's own "＋ Add action" is the one
      if (addAction && tab !== "actions") headBtns.appendChild(addAction);
      headBtns.appendChild(add);
    }
    // adopted as-is at the viewed org: its managers may customise it into
    // their own linked row (renameable, unlinkable) or drop it
    const adoptOrg = adoptedAt && !sameOrg(adoptedAt, live.org) && ctx.canManage(adoptedAt) && live.status === "active" ? adoptedAt : null;
    /** The adopting org's two items — on their own ⋮, or appended to the
     *  owner's menu when the viewer manages the priority's org too. */
    const adoptItems = (item: (label: string, run: () => void) => void) => {
      if (!adoptOrg) return;
      if (ctx.canCustomise(adoptOrg)) {
        item("Customise…", () => {
          void customiseInto(ctx, adoptOrg, live, null, `Customise — from ${orgName(live.org)}`).then((ok) => {
            if (ok) close();
          });
        });
      }
      item(`Drop from ${orgName(adoptOrg)}…`, () => {
        void dropAdopted(ctx, adoptOrg, live).then((ok) => {
          if (ok) close();
        });
      });
    };
    if (adoptOrg && !(can && live.status === "active")) {
      const more = btn("⋮", "app-btn app-cp-ov-morebtn");
      more.title = `Adopted by ${orgName(adoptOrg)} · Customise · Drop`;
      helpName("pri.popup.adopted", more);
      more.addEventListener("click", () => {
        const entries: MenuEntry[] = [];
        const item = (label: string, run: () => void, danger = false) => {
          entries.push({ label, run, danger });
        };
        adoptItems(item);
        openMenu(more, entries);
      });
      headBtns.appendChild(more);
    }
    if (live.status === "proposed") {
      // a proposal (issue 13, 2026-11-16): the org's owner or an admin
      // accepts or declines; whoever may add can still edit the wording
      const approves = ctx.canApprove(live.org);
      // (its wording is changed on Details, like any priority's)
      if (approves) {
        const decline = helpName("pri.popup.decline", btn("Decline…", "app-btn"));
        decline.addEventListener("click", () => {
          void (async () => {
            const reason = await reasonDialog(ctx.host, "Decline this proposal", `“${live.statement.slice(0, 80)}” leaves the Proposed row. It stays on record as declined and can be proposed again.`, "Why it is not being taken on");
            if (reason === null) return;
            live.status = "archived";
            live.statusReason = `${DECLINED_PREFIX}${reason}`;
            live.toPeriod = ctx.currentPeriod;
            await savePriority(live, ctx.data());
            await appendEvent(live, "declined", { reason }, ctx.actor());
            await ctx.changed();
            offerStepMessage({ step: "proposal-declined", statement: live.statement, org: live.org, reason, to: [live.ownerId], linkOrg: live.org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
            events = null;
            if (scrim.isConnected) paint();
          })();
        });
        const accept = helpName("pri.popup.accept", btn("Accept", "app-btn app-btn-primary"));
        accept.title = "Take it on: it joins the board's priorities and counts from now";
        accept.addEventListener("click", () => {
          void (async () => {
            live.status = "active";
            live.statusReason = "";
            await savePriority(live, ctx.data());
            await appendEvent(live, "approved", {}, ctx.actor());
            // a proposed customised copy of a priority from above: taking
            // it on is what answers the parent (see customiseInto)
            const parent = live.parentId !== "" ? ctx.data().priorities.find((x) => x.id === live.parentId) : undefined;
            if (parent && !sameOrg(parent.org, live.org) && !ctx.data().assignments.some((x) => x.priorityId === parent.id && orgKey(x.org) === orgKey(live.org) && x.status === "accepted")) {
              await recordAccepted(ctx, live.org, parent, null, live.id);
              await appendEvent(parent, "customised", { org: orgName(live.org), child: live.id, statement: live.statement }, ctx.actor());
            }
            offerStepMessage({ step: "proposal-accepted", statement: live.statement, org: live.org, to: [live.ownerId], linkOrg: live.org, period: ctx.currentPeriod }, ctx.actor(), ctx.roster);
            await ctx.changed();
            events = null;
            if (scrim.isConnected) paint();
          })();
        });
        headBtns.append(decline, accept);
      }
    } else if (can && isDeclined(live) && !ctx.canApprove(live.org)) {
      // a declined proposal is not "reopened" into an accepted priority
      // by someone who cannot approve — they may propose it again
      const again = helpName("pri.popup.again", btn("Propose again", "app-btn"));
      again.addEventListener("click", () => {
        void (async () => {
          live.status = "proposed";
          live.statusReason = "";
          live.toPeriod = "";
          await savePriority(live, ctx.data());
          await appendEvent(live, "proposed", { again: "yes" }, ctx.actor());
          await ctx.changed();
          events = null;
          if (scrim.isConnected) paint();
        })();
      });
      headBtns.appendChild(again);
    } else if (can && live.status !== "active") {
      const reopen = helpName("pri.popup.reopen", btn("Reopen", "app-btn"));
      reopen.title = "Set back to active";
      reopen.addEventListener("click", () => {
        void reopenPriority(ctx, live).then(() => {
          events = null;
          if (scrim.isConnected) paint();
        });
      });
      headBtns.appendChild(reopen);
    }
    // "Complete…" is a button in the header, after "Add initiative"
    // (issue review 2026-12-24, issue 18; Ben: it was hidden away in the
    // ⋮). Outline: "Add initiative" stays the one solid button. While a
    // cascade waits for an answer here the header is the answer's, and
    // Complete stays in the menu.
    // On a phone the header's buttons already stand three rows deep
    // beside the title (looked at, 2026-12-24): a fourth row squeezed
    // the title further, so there it stays in the menu as it was.
    const phone = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 599px)").matches;
    const completeInHead = can && live.status === "active" && !(waiting !== null && decideAt !== null) && !phone;
    if (completeInHead) {
      const complete = helpName("pri.popup.complete", btn("Complete…", "app-btn"));
      complete.title = "Close this priority as completed";
      complete.addEventListener("click", guarded(() => void doClose(live, "complete")));
      headBtns.appendChild(complete);
    }
    if (can && live.status === "active") {
      const more = btn("⋮", "app-btn app-cp-ov-morebtn");
      more.title = completeInHead ? "Archive · Delete" : "Complete · Archive · Delete";
      helpName("pri.popup.more", more);
      more.addEventListener("click", () => {
        const entries: MenuEntry[] = [];
        // every entry leaves or changes the priority: unsaved Details
        // are asked about first
        const item = (label: string, run: () => void, danger = false) => {
          entries.push({ label, run: guarded(run), danger });
        };
        // (Edit is the Details tab and Cascade the Cascade tab — report 11)
        if (!completeInHead) item("Complete…", () => void doClose(live, "complete"));
        item("Archive…", () => void doClose(live, "archive"));
        // the undo of Accept — for whoever may accept
        if (ctx.canApprove(live.org)) {
          item("Move back to proposed…", () => {
            void moveBackToProposed(ctx, live).then((moved) => {
              if (!moved) return;
              events = null;
              if (scrim.isConnected) paint();
            });
          });
        }
        item("Delete…", () => {
          void (async () => {
            const kids = data.priorities.filter((x) => x.parentId === live.id).length;
            const linked = ctx.ganttFor(live).initiatives.filter((x) => x.priorities.some((l) => l.priorityId === live.id)).length;
            const bits = [
              "This removes the priority and its cascade records for good — history events remain.",
              kids > 0 ? `${kids} customised child priorit${kids === 1 ? "y" : "ies"} will stand alone.` : "",
              linked > 0 ? `${linked} linked initiative${linked === 1 ? "" : "s"} will be unlinked (they keep running).` : "",
            ].filter((x) => x !== "");
            const yes = await promptConfirm({
              title: `Delete “${live.statement.slice(0, 60)}”?`,
              note: bits.join(" "),
              confirmLabel: "Delete priority",
              danger: true,
            });
            if (!yes) return;
            const [{ deletePriority }, { unlinkPriorityEverywhere }] = await Promise.all([
              import("../store/priorities"),
              import("../store/initiatives"),
            ]);
            await unlinkPriorityEverywhere(live.id).catch(() => 0);
            const run = async () => {
              await deletePriority(live, data);
              close();
              await ctx.changed();
            };
            // refused: said, with Try again, and the priority stays on show
            void guardSave(`delete|${live.id}`, `the deletion of “${live.statement.slice(0, 40)}”`, run(), run);
          })();
        }, true);
        adoptItems(item);
        // its planned end is before the year in view: the flag's own
        // answer, and the way into a year not yet begun (2026-12-13)
        if (ctx.reviewDue(live)) {
          item(`Extend to ${ctx.viewYear()}`, () => {
            void ctx.extend(live).then(() => {
              events = null;
              if (scrim.isConnected) paint();
            });
          });
        }
        openMenu(more, entries);
      });
      headBtns.appendChild(more);
    }
    // ✕ rides the same cluster as the actions — one row, one baseline
    // the popup's own "?", left of ✕: the popup covers the top bar's Help
    headBtns.appendChild(helpButton("pri.popup", box));
    const x = btn("✕", "app-btn app-cp-ov-close");
    x.title = "Close";
    x.addEventListener("click", () => close());
    headBtns.appendChild(x);
    head.appendChild(headBtns);
    box.appendChild(head);

    // parent completed prompt (§10)
    const closedParent = parentClosed(live, data.priorities);
    if (closedParent) {
      const bar = el("div", "app-cp-ov-prompt");
      bar.appendChild(el("span", undefined, `${orgName(closedParent.org)} completed the parent of this priority. Complete yours, or keep it and note why.`));
      if (can) {
        const c = btn("Complete…", "app-btn");
        c.addEventListener("click", () => void doClose(live, "complete"));
        const k = btn("Keep", "app-btn");
        k.addEventListener("click", () => {
          void reasonDialog(ctx.host, "Keep this priority", "Note why it continues after its parent closed.", "e.g. still material for our site").then(async (r) => {
            if (r === null) return;
            live.notes = live.notes !== "" ? `${live.notes}\nKept after parent closed: ${r}` : `Kept after parent closed: ${r}`;
            await savePriority(live, data);
            await appendEvent(live, "edited", { keptAfterParentClosed: r }, ctx.actor());
            await ctx.changed();
            paint();
          });
        });
        bar.append(c, k);
      }
      box.appendChild(bar);
    }

    const desk = el("div", "app-cp-ov-desk");
    box.appendChild(desk);

    // left: tabs
    const left = el("div", "app-cp-ov-left");
    const tabs = el("div", "app-cp-ov-tabs");
    const rags = ctx.statusesFor(live);
    // the charter and the commentary are the PRIMARY initiative's: a
    // priority without one has neither tab (Ben, 2026-11-16, issue 8),
    // and its Metrics tab is where its objectives are picked
    const allTabs: [typeof tab, string][] = [
      // Ben's order, 2026-09-29: what is being done, then how it is
      // going, then the reference material
      ["initiatives", `Initiatives ${rags.length}`],
      ["actions", "Actions"],
      // "Updates" (issue review 2026-12-17, issues 6 and 7; it was
      // "Commentary", for the primary initiative alone): every
      // initiative's latest update and what was lately said on its
      // actions. The key is kept, so a remembered tab still opens it.
      ["commentary", "Updates"],
      // "Objectives", always (2026-11-18): the priority's own metrics
      // lead, its primary initiative's or the picked ones follow
      ["metrics", "Objectives"],
      // the reference material leads with the priority's own fields,
      // beside the tab that used to share their form (report 11)
      ["details", "Details"],
      ["cascade", "Cascade"],
      ["charter", "Charter"],
      ["history", "History"],
    ];
    const anyInitiative = primary !== null || ctx.ganttFor(live).initiatives.length > 0;
    const tabDefs = allTabs.filter(([key]) => (key === "commentary" ? anyInitiative : key === "charter" ? primary !== null : true));
    if (!tabDefs.some(([key]) => key === tab)) tab = "initiatives";
    queueMicrotask(markDetails);
    for (const [key, label] of tabDefs) {
      const t = btn(label, "app-cp-ov-tab" + (tab === key ? " app-cp-ov-tab-on" : ""));
      t.dataset.tab = key;
      t.addEventListener("click", () => {
        const leavingActions = tab === "actions" && key !== "actions";
        tab = key;
        rememberPopupTab(p.id, key);
        paint();
        if (leavingActions && actionsTouched) {
          // actions were written on the Actions tab: the matrix behind
          // the popup carries tallies and ratings too
          actionsTouched = false;
          void ctx.changed().then(() => {
            if (scrim.isConnected) paint();
          });
        }
      });
      tabs.appendChild(t);
    }
    // the right end of the strip: a fronted tab's own control (Objectives'
    // "Edit objectives" — Ben, 2026-12-09: it had a blank row to itself)
    const tabTools = el("div", "app-cp-ov-tabtools");
    tabs.appendChild(tabTools);
    left.appendChild(helpName("pri.popup.tabs", tabs));
    const body = el("div", "app-cp-ov-body");
    left.appendChild(body);
    if (tab === "initiatives") {
      // an initiative ASKING to link to this priority waits here, for
      // those who manage its organisation (issue 12, 2026-12-21)
      const asks = linkAskSection({ ...ctx.linkAsks, changed: async () => {
        await ctx.linkAsks.changed();
        if (scrim.isConnected) paint();
      } }, live);
      if (asks !== null) body.appendChild(asks);
      const rows = ctx.initiativesFor(live);
      const shown = rows.filter((r) => !r.confidentialHidden);
      if (shown.length === 0 && rows.length === 0) {
        body.appendChild(el("div", "app-cp-muted", "No initiatives linked yet — Add initiative, or link one from the Improvement tab."));
      }
      // ONE row, the one the Improvement list and the executive summary
      // draw (improvement/initiativeRow.ts — Ben, 2026-11-17): no group
      // headings, the cards in order — primary, support needed, off
      // track, on track — under a header whose captions sit over the
      // action circles. The ★ and the ⋮ have fixed cells.
      const buildRow = (r: (typeof shown)[number]): HTMLElement => {
        const isPrimary = primary?.id === r.id;
        const openBoard = () => {
          close(() => {
            rememberBoardOrigin("#/priorities", live.id);
            window.location.hash = `#/board/${r.boardId}`;
          });
        };
        // ★ the priority's PRIMARY initiative (its charter + metrics on the
        // Charter tab) — a direct link only, set by whoever manages the
        // org. The star alone: the row's tag and heavy border say "primary".
        const starCell = el("span", "app-ir-starcell");
        if (r.inheritedFrom === "") {
          const star = btn(isPrimary ? "★" : "☆", "app-link app-cp-ov-star" + (isPrimary ? " app-cp-ov-star-on" : ""));
          star.title = isPrimary ? "The primary initiative — its charter and metrics headline this priority. Click to clear." : "Make this the primary initiative";
          star.setAttribute("aria-label", star.title);
          star.disabled = !ctx.canManage(live.org);
          star.addEventListener("click", (e) => {
            e.stopPropagation();
            void (async () => {
              // a check first (Ben, 2026-10-19): the primary's charter and
              // metrics headline the priority — not a one-click swap
              const ok = await promptConfirm(
                isPrimary
                  ? { title: "Clear the primary initiative?", note: `“${r.title}” will no longer headline this priority. The Charter and Commentary tabs go until another is starred, and its objectives are picked on the Objectives tab.`, confirmLabel: "Clear" }
                  : { title: "Make this the primary initiative?", note: `“${r.title}” — its charter, metrics and commentary headline this priority${primary !== null ? ", replacing the current primary" : ""}.`, confirmLabel: "Make primary" }
              );
              if (!ok) return;
              live.primaryInitiativeId = isPrimary ? "" : r.id;
              // starring a primary no longer takes the measures over
              // (report 20): with an EMPTY list its key metrics are
              // offered, once, as ordinary entries
              if (!isPrimary && live.measures !== undefined && live.measures.length === 0) {
                const keys = starredKeys(ctx.initiativeById(r.id)?.metrics ?? []).slice(0, MEASURE_CAP);
                if (keys.length > 0) {
                  const add = await promptChoice({
                    title: "Add its key metrics as measures?",
                    note: `This priority has no measure set. “${r.title}” has ${keys.length === 1 ? "one key metric" : `${keys.length} key metrics`}: added, ${keys.length === 1 ? "it shows" : "they show"} on the tile as this priority's measures. The list can be changed on the Objectives tab at any time.`,
                    choices: [
                      { key: "add", label: keys.length === 1 ? "Add it" : "Add them", primary: true },
                      { key: "no", label: "Not now" },
                    ],
                  });
                  if (add === "add") setMeasures(live, keys.map((metricKey) => ({ initiativeId: r.id, metricKey })));
                }
              }
              await savePriority(live, ctx.data());
              await ctx.changed();
              if (scrim.isConnected) paint();
            })();
          });
          starCell.appendChild(helpName("pri.popup.init.star", star));
        }
        // the same ⋮ as the Improvement tab's rows (issue 32)
        const kebabCell = el("span", "app-ir-kebabcell");
        const init = ctx.initiativeById(r.id);
        if (init) {
          const kebab = btn("⋮", "app-cp-kebab app-im-kebab");
          kebab.title = "Open · Edit details · Flag · Archive";
          kebab.addEventListener("click", (e) => {
            e.stopPropagation();
            void import("../improvement/rowMenu").then(({ openInitiativeRowMenu }) => {
              openInitiativeRowMenu(kebab, init, {
                host: ctx.host,
                viewer: { whoId: ctx.actor().whoId, adminScope: ctx.viewerAdminScope },
                actor: ctx.actor,
                roster: ctx.roster,
                currentPeriod: ctx.currentPeriod,
                onOpen: () => openBoard(),
                onChanged: () => {
                  void ctx.initiativesChanged().then(() => {
                    if (scrim.isConnected) paint();
                  });
                },
              });
            });
          });
          kebabCell.appendChild(helpName("pri.popup.init.menu", kebab));
        }
        return initiativeRow(
          {
            title: r.title,
            sub: [r.ownerName !== "" ? r.ownerName : "No owner", r.inheritedFrom !== "" ? `↓ ${r.inheritedFrom}` : r.orgName].filter((x) => x !== "").join(" · "),
            subTitle: r.ownerTitle !== "" ? `Owner: ${r.ownerTitle}` : undefined,
            status: r.status,
            flagNote: r.flagNote,
            primary: isPrimary,
            stageName: r.stageName,
            stagePdca: r.stagePdca,
            counts: r.counts,
            metrics: r.metrics,
          },
          {
            layout: "popup",
            colour: ctx.stateColour,
            metricColour: (rag) => ctx.palette[ragPaletteKey(rag)] ?? "#9a948a",
            year: yearOfPeriod(ctx.viewYear()),
            tools: [starCell, kebabCell],
            onOpen: r.boardId !== "" ? openBoard : undefined,
            openTitle: "Open the initiative board",
          }
        );
      };
      // a primary that is not in the list below still has to be said, and
      // be clearable: a COMPLETED one keeps headlining but only active
      // initiatives are listed; a STALE one (archived, unlinked, gone) no
      // longer counts (issue 1, 2026-11-16)
      const clearPrimary = (label: string): HTMLButtonElement => {
        const b = btn(label, "app-link");
        b.addEventListener("click", () => {
          void (async () => {
            live.primaryInitiativeId = "";
            await savePriority(live, ctx.data());
            await ctx.changed();
            if (scrim.isConnected) paint();
          })();
        });
        return b;
      };
      const stale = ctx.stalePrimaryOf(live);
      if (stale !== null) {
        const note = helpName("pri.popup.init.primary", el("div", "app-cp-ov-primarynote"));
        const name = stale.title !== "" ? `“${stale.title}”` : "that was starred";
        note.appendChild(
          el(
            "span",
            undefined,
            stale.why === "archived"
              ? `The primary initiative ${name} was archived, so it no longer headlines this priority. Star another, or restore it.`
              : stale.why === "unlinked"
                ? `The primary initiative ${name} is no longer linked to this priority. Star another.`
                : `The primary initiative ${name} no longer exists. Star another.`
          )
        );
        if (ctx.canManage(live.org)) note.appendChild(clearPrimary("Clear"));
        body.appendChild(note);
      } else if (primary !== null && !shown.some((r) => r.id === primary.id)) {
        const note = helpName("pri.popup.init.primary", el("div", "app-cp-ov-primarynote"));
        note.append(el("span", "app-cp-ov-star-on", "★"), el("span", undefined, ` Primary initiative: “${primary.title}”${primary.completed ? " — completed. Its charter and final metrics still headline this priority." : ""}`));
        if (ctx.canManage(live.org)) note.appendChild(clearPrimary("Clear"));
        body.appendChild(note);
      }
      // the list: one header, then the cards — the primary first, then
      // support needed, off track, on track
      const primaryId = primary?.id ?? "";
      // a department's part (report 22): on a page that is not the
      // priority's owner's, the list is that org's initiatives, with a
      // count and a switch to see them all
      const partOrg = ctx.partOrgFor(live);
      const mine = shown.filter((r) => r.here);
      const listed = partOrg !== "" && !partView.all ? mine : shown;
      if (partOrg !== "" && shown.length > 0) {
        const bar = el("label", "app-cp-ov-part");
        const all = el("input") as HTMLInputElement;
        all.type = "checkbox";
        all.checked = partView.all;
        all.addEventListener("change", () => {
          partView.all = all.checked;
          paint();
        });
        bar.append(el("span", "app-cp-ov-partline", partLine(mine.length, shown.length, partOrg)), all, el("span", undefined, "Show all"));
        body.appendChild(helpName("pri.popup.init.part", bar));
        if (listed.length === 0) body.appendChild(el("div", "app-cp-muted", partNone(shown.length, partOrg)));
      }
      const ordered = listed.map((r, i) => ({ r, i })).sort((a, b) => rowRank(a.r.status.state, a.r.id === primaryId) - rowRank(b.r.status.state, b.r.id === primaryId) || a.i - b.i);
      if (ordered.length > 0) {
        const list = el("div", "app-ir-list");
        list.appendChild(initiativeRowHead("popup", [], 2));
        // which of an initiative's KEY metrics are on this priority's
        // tile (report 2, 2026-12-08): the tile shows only the priority's
        // list of measures, so a star on an initiative does not put a
        // metric there — the row says so, and offers to add it while the
        // list has room. Only where the priority keeps one list.
        const mayMeasure = ctx.canManage(live.org) && sameOrg(live.org, ctx.viewOrg());
        const keyLine = (r: (typeof ordered)[number]["r"]): HTMLElement | null => {
          const held = live.measures;
          if (held === undefined) return null;
          const marks = keyMetricMarks(held, r.id, r.metrics);
          if (marks.length === 0) return null;
          const line = helpName("pri.popup.init.keyline", el("div", "app-cp-ov-keyline"));
          for (const m of marks) {
            const item = el("span", "app-cp-ov-keyitem");
            item.append(el("span", "app-cp-ov-star-on", "★"), el("span", m.onTile ? undefined : "app-cp-ov-keyoff", ` ${m.name}: ${m.onTile ? "on the tile" : "not on the tile"}`));
            if (!m.onTile && mayMeasure && roomFor(held) > 0) {
              const add = btn("Add to measures", "app-link");
              add.addEventListener("click", () => {
                void (async () => {
                  add.disabled = true;
                  setMeasures(live, addReference(live.measures ?? [], { initiativeId: r.id, metricKey: m.key }));
                  await savePriority(live, ctx.data());
                  await ctx.changed();
                  if (scrim.isConnected) paint();
                })();
              });
              item.appendChild(add);
            }
            line.appendChild(item);
          }
          return line;
        };
        for (const { r } of ordered) {
          list.appendChild(buildRow(r));
          const line = keyLine(r);
          if (line) list.appendChild(line);
        }
        body.appendChild(list);
      }
      const hidden = rows.length - shown.length;
      if (hidden > 0) body.appendChild(helpName("pri.popup.init.hidden", el("div", "app-cp-muted", `+ ${hidden} confidential initiative${hidden === 1 ? "" : "s"}`)));
    } else if (tab === "charter" && primary !== null) {
      const host = helpName("pri.popup.charter", el("div", "app-cp-ov-charter"));
      body.appendChild(host);
      void mountPrimaryCard(host, primary.id, "CanvasCard", { actor: ctx.actor(), adminScope: ctx.viewerAdminScope, priorityId: live.id });
    } else if (tab === "metrics" && live.measures !== undefined) {
      // ONE list of measures (report 20, 2026-11-27): this priority has
      // been converted, or was made since — no three-source rule and no
      // paragraph to explain it. An unconverted one keeps the old tab
      // below until "Convert measures" is run in Settings → Priorities.
      const host = el("div", "app-ms");
      body.appendChild(host);
      loadInto(host, "Metrics", () => import("./measuresTab"), (m) => {
        if (!host.isConnected) return;
        m.mountMeasures({
          host,
          toolsHost: tabTools,
          priority: live,
          canManage: ctx.canManage(live.org) && sameOrg(live.org, ctx.viewOrg()),
          canEditOwn: ctx.ownMetrics.canEdit(live),
          ownValues: () => ctx.ownMetrics.valuesOf(live),
          choices: () => ctx.metricChoicesFor(live),
          linkedIds: () => new Set(ctx.initiativesFor(live).map((r) => r.id)),
          initiativeById: ctx.initiativeById,
          palette: ctx.palette,
          save: async () => {
            await savePriority(live, ctx.data());
            await ctx.changed();
          },
          refreshOwn: () => ctx.ownMetrics.refresh(live),
          openInitiative: (boardId) => {
            close(() => {
              rememberBoardOrigin("#/priorities", live.id);
              window.location.hash = `#/board/${boardId}`;
            });
          },
        });
      });
    } else if (tab === "metrics") {
      // "This priority" first: the metrics defined on it. Its managers
      // edit them here; everyone else reads them (an adopting org too).
      const mayOwn = ctx.ownMetrics.canEdit(live);
      const hasOwn = (live.ownMetrics ?? []).length > 0;
      if (mayOwn || hasOwn) {
        const head = el("div", "app-cp-ov-group");
        head.appendChild(el("span", undefined, "This priority"));
        body.appendChild(head);
        const host = el("div", "app-cp-ov-ownmetrics");
        body.appendChild(host);
        loadInto(host, "The metrics", () => import("./ownMetricsTab"), (m) => {
          if (!host.isConnected) return;
          m.mountOwnMetrics({
            host,
            priority: live,
            canEdit: mayOwn,
            values: () => ctx.ownMetrics.valuesOf(live),
            palette: ctx.palette,
            // the popup is not repainted under the editor: the screen
            // behind it is, and the popup when the tab is next opened
            save: async () => {
              await savePriority(live, ctx.data());
              await ctx.changed();
            },
            valuesChanged: () => ctx.ownMetrics.refresh(live),
          });
        });
      }
      if (primary !== null) {
        // then the primary initiative's metrics card, as before — it
        // carries its own "★ <title> · Open board" line
        const host = el("div", "app-cp-ov-charter");
        body.appendChild(host);
        void mountPrimaryCard(host, primary.id, "MetricsCard", { actor: ctx.actor(), adminScope: ctx.viewerAdminScope, priorityId: live.id });
      } else {
      // no primary initiative: the objectives are PICKED from the metrics
      // of the initiatives under the priority (issue 8, 2026-11-16)
      const may = ctx.canManage(live.org);
      const choices = ctx.metricChoicesFor(live);
      if (mayOwn || hasOwn) {
        const head = el("div", "app-cp-ov-group");
        head.appendChild(el("span", undefined, "From its initiatives"));
        body.appendChild(head);
      }
      body.appendChild(
        el(
          "div",
          "app-cp-muted app-cp-ov-objnote",
          choices.length === 0
            ? "This priority has no primary initiative, and none of its initiatives carries a metric yet. Its objectives are picked here once one does — or ★ a primary on the Initiatives tab."
            : may
              ? "This priority has no primary initiative. Tick the metrics that are its objectives — they show in the Objectives row. (★ a primary on the Initiatives tab instead and its starred metrics take over.)"
              : "This priority has no primary initiative. The ticked metrics are its objectives."
        )
      );
      const picked = (initiativeId: string, key: string) => live.objectives.some((o) => o.initiativeId === initiativeId && o.metricKey === key);
      for (const c of choices) {
        const head = el("div", "app-cp-ov-group");
        head.appendChild(el("span", undefined, c.inheritedFrom !== "" ? `${c.title} · via ${c.inheritedFrom}` : c.title));
        body.appendChild(head);
        for (const m of c.metrics) {
          const row = el("label", "app-cp-ov-objrow");
          const box = el("input") as HTMLInputElement;
          box.type = "checkbox";
          box.checked = picked(c.initiativeId, m.key);
          box.disabled = !may;
          const light = el("span", "app-cp-objective-light");
          light.style.background = m.rag ? (ctx.palette[ragPaletteKey(m.rag)] ?? "#9a948a") : "#d9d3c8";
          const text = el("span", "app-cp-ov-objtext");
          text.appendChild(el("span", "app-cp-ov-objname", m.objective !== "" ? `${m.name}: ${m.objective}` : m.name));
          text.appendChild(el("span", "app-cp-ov-objnums", `Plan ${m.plan !== "" ? m.plan : "—"} · Actual ${m.actual !== "" ? m.actual : "—"}`));
          if ((m.stale ?? "") !== "") text.appendChild(staleTag(m.stale ?? "", "app-cp-ov-objstale"));
          row.append(box, light, text);
          box.addEventListener("change", () => {
            const rest = live.objectives.filter((o) => !(o.initiativeId === c.initiativeId && o.metricKey === m.key));
            live.objectives = box.checked ? [...rest, { initiativeId: c.initiativeId, metricKey: m.key }] : rest;
            box.disabled = true;
            void (async () => {
              await savePriority(live, ctx.data());
              await ctx.changed();
              box.disabled = false;
            })();
          });
          body.appendChild(row);
        }
      }
      }
    } else if (tab === "commentary") {
      const host = el("div", "app-cp-ov-charter");
      body.appendChild(host);
      const g = ctx.ganttFor(live);
      loadInto(host, "Updates", () => import("./updatesTab"), (m) => {
        if (!host.isConnected) return;
        m.mountPriorityUpdates({
          host,
          initiatives: g.initiatives,
          actions: g.actions,
          primaryId: primary?.id ?? "",
          recencyDays: ctx.settings.status.recencyDays,
          stateColour: (i) => ctx.stateColour(g.stateFor(i)),
          mountPrimary: (ph) => {
            if (primary !== null) void mountPrimaryCommentary(ph, primary.id, ctx.actor(), live.id, ctx.settings.status.recencyDays, () => void ctx.initiativesChanged());
          },
          onOpenBoard: (boardId) => {
            close(() => {
              rememberBoardOrigin("#/priorities", live.id);
              window.location.hash = `#/board/${boardId}`;
            });
          },
        });
      });
    } else if (tab === "actions") {
      // the action card the boards use (issues 5 and 11, 2026-11-16) —
      // List | Kanban | Gantt, the full dialog, Add action — over every
      // initiative's actions, a heading per initiative
      const g = ctx.ganttFor(live);
      const mayRaise = ctx.own.canRaise(live);
      if (g.initiatives.length === 0 && ctx.own.of(live).length === 0 && !mayRaise) {
        body.appendChild(el("div", "app-cp-muted", "No actions yet. Actions raised on this priority, and its initiatives' actions, show here."));
      } else {
        const host = el("div", "app-cp-ov-gantthost app-cp-ov-actionshost");
        body.appendChild(host);
        loadInto(host, "Actions", () => import("./actionsTab"), (m) => {
          if (!host.isConnected) return;
          m.mountPriorityActions({
            host,
            initiatives: g.initiatives,
            actions: g.actions,
            own: { key: ctx.own.keyFor(live), orgName: ctx.own.orgNameFor(live), actions: ctx.own.all, canRaise: mayRaise },
            roster: ctx.roster,
            palette: ctx.palette,
            edgeColour: (i) => ctx.stateColour(g.stateFor(i)),
            actor: ctx.actor(),
            // an edit leaves the tallies on the other tabs stale; the
            // screen reloads when this tab is left, not under the editor
            onWritten: () => {
              actionsTouched = true;
            },
            onOpenBoard: (boardId) => {
              close(() => {
                rememberBoardOrigin("#/priorities", live.id);
                window.location.hash = `#/board/${boardId}`;
              });
            },
          });
        });
      }
    } else if (tab === "details") {
      if (!can) {
        // read-only for those who cannot manage the priority
        // the same two columns as the fields: the words, then the properties
        const rows = el("div", "app-cp-ov-details app-cp-ov-details-read");
        const cols = el("div", "app-cp-ov-details-cols");
        const words = el("div", "app-cp-ov-details-col");
        const props = el("div", "app-cp-ov-details-col");
        for (const [label, value] of priorityDetailRows(live, data.pillars, ctx.settings.period, ctx.viewOrg().site)) {
          const f = nameDetail(label, field(label, el("div", "app-cp-ov-detailvalue" + (value === "" ? " app-cp-muted" : ""), value !== "" ? value : "None")));
          (label === "Statement" || label === "Short description" || label === "Notes" ? words : props).appendChild(f);
        }
        // its attachments & links, under the properties: open only here
        props.appendChild(attachBox);
        cols.append(words, props);
        rows.appendChild(cols);
        body.appendChild(rows);
      } else {
        if (details === null) {
          const dbox = el("div", "app-cp-ov-details");
          const save = helpName("pri.popup.det.save", btn("Save", "app-btn app-btn-primary"));
          let fields: PriorityFieldsHandle | null = null;
          const sync = () => {
            if (!fields) return;
            const missing = fields.missing();
            save.disabled = missing.length > 0 || !fields.dirty();
            save.title = missing.length > 0 ? `Still needed: ${missing.join(", ")}` : "";
            markDetails();
          };
          fields = mountPriorityFields({
            host: ctx.host,
            priority: live,
            pillars: data.pillars,
            site: ctx.viewOrg().site,
            periodSettings: ctx.settings.period,
            viewYear: ctx.viewYear(),
            periods: ctx.periodsOnOffer(),
            roster: ctx.roster,
            ownerPicker: ctx.ownerPickerFor(live.org),
            onChange: sync,
          });
          const foot = el("div", "app-cp-ov-detailsfoot");
          save.addEventListener("click", () => void saveDetails());
          foot.appendChild(save);
          // TWO columns (Ben, 2026-12-09: one narrow column left the
          // right half of the popup empty): the words on the left —
          // statement, short description, notes — and the properties on
          // the right — owner, the two years side by side, the sub-pillar
          // year by year. One column on a narrow popup (CSS).
          const parts = fields.parts;
          if (parts) {
            const cols = el("div", "app-cp-ov-details-cols");
            const words = el("div", "app-cp-ov-details-col");
            const props = el("div", "app-cp-ov-details-col");
            const years = el("div", "app-cp-ov-details-years");
            years.append(parts.period, parts.planned);
            words.append(parts.statement, parts.description, parts.notes);
            props.append(parts.owner, years, parts.subs);
            props.dataset.props = "1";
            cols.append(words, props);
            dbox.append(cols, foot);
          } else dbox.append(...fields.nodes, foot);
          details = { fields, box: dbox, save };
          sync();
        }
        // attachments & links: under the sub-pillar, in the free half of
        // the right column (the one block, moved into whichever form is
        // showing — the form is rebuilt after a save)
        const propsCol = details.box.querySelector<HTMLElement>('[data-props="1"]');
        if (propsCol) propsCol.appendChild(attachBox);
        else details.box.insertBefore(attachBox, details.box.lastElementChild);
        body.appendChild(details.box);
      }
    } else if (tab === "cascade") {
      // TWO headed sections across the popup (Ben, 2026-12-09, observed
      // item O7): where it was cascaded FROM, on the left, and the ONE
      // list of where it is cascaded TO, on the right. The tab had a
      // list of ticks AND a list of symbols naming the same orgs, two
      // ways to re-send, and an unheaded parent line.
      const ln = el("div", "app-cp-ov-cascadebody");
      const from = el("div", "app-cp-ov-cascadefrom");
      const to = el("div", "app-cp-ov-cascadeto");
      ln.append(from, to);
      from.appendChild(el("div", "app-cp-ov-group", "Cascaded from"));
      const parent = live.parentId !== "" ? data.priorities.find((x) => x.id === live.parentId) : undefined;
      // the parent wears the list's own look (Ben, 2026-12-09): the same
      // bordered card, its org as the head band, and one row — its
      // statement as the way to it, its owner, and its short description
      const fromCard = helpName("pri.popup.cas.from", el("div", "app-cp-ov-cascadelist"));
      if (parent) {
        fromCard.appendChild(el("div", "app-cp-ov-cascadehead", orgName(parent.org)));
        const prow = el("div", "app-cp-ov-cascaderow app-cp-ov-fromrow");
        const open = btn(parent.statement, "app-cp-ov-link app-cp-ov-fromlink");
        open.title = "Open the priority this one was made from";
        open.addEventListener("click", () => close(() => ctx.open(parent)));
        prow.append(open, el("span", "app-cp-muted app-cp-ov-fromowner", parent.ownerName !== "" ? parent.ownerName : "no owner"));
        if (parent.shortDescription !== "") prow.appendChild(el("p", "app-cp-ov-fromdesc", parent.shortDescription));
        fromCard.appendChild(prow);
      } else {
        fromCard.appendChild(el("div", "app-cp-ov-cascaderow app-cp-ov-fromrow app-cp-muted", "Set here, not cascaded from above."));
      }
      from.appendChild(fromCard);
      // re-parenting after the fact (2026-10-02): a junior org's own
      // priority that turns out to serve a senior or peer one
      if (can && live.status === "active") {
        const cands = parentCandidates(live, data.priorities);
        // the foot mirrors the list's: its button at the right
        const row = el("div", "app-cp-ov-cascadefoot app-cp-ov-fromfoot");
        const pick = helpName("pri.popup.cas.parent", btn(parent ? "Change parent…" : "Link to a parent priority…", "app-btn"));
        pick.disabled = cands.length === 0;
        pick.title = cands.length === 0 ? "No active priority above or beside this org to link to" : "Make this priority part of one set above or beside this org";
        pick.addEventListener("click", () => {
          void pickParent(ctx, live, cands, parent ?? null).then(async (r) => {
            if (r === null) return;
            // a re-parented priority ALWAYS takes its new parent's
            // sub-pillar, and so does everything made from it (programme
            // D9, 2026-11-25) — from the year in view
            const all = ctx.data().priorities;
            const plan = relinkPillarPlan(ctx.settings.period, live, r.parent, all, ctx.viewYear());
            for (const mv of plan.below) {
              mv.priority.pillarId = mv.pillarId;
              mv.priority.placements = mv.placements;
              await savePriority(mv.priority, ctx.data());
            }
            if (plan.child) {
              live.pillarId = plan.child.pillarId;
              live.placements = plan.child.placements;
            }
            await relinkParent(live, r.parent, ctx.data(), ctx.actor());
            // tell the parent's owner and the owners below (offered, never sent by itself)
            const below = descendantPriorities(live, all);
            const orgsBelow = [live, ...below].flatMap((x) => ctx.data().assignments.filter((a) => a.priorityId === x.id && a.status === "accepted").map((a) => a.org));
            offerStepMessage(
              {
                step: "linked",
                statement: live.statement,
                org: live.org,
                parent: `${orgName(r.parent.org)}'s “${r.parent.statement}”`,
                moved: relinkPillarWords(plan, ((x) => (x ? pillarLabel(x, ctx.viewOrg().site) : ""))(ctx.data().pillars.find((x) => x.id === plan.pillarId))),
                to: [r.parent.ownerId, ...below.map((x) => x.ownerId), ...orgsBelow.map((o) => ctx.ownerFor(o)?.whoId ?? "")],
                linkOrg: live.org,
                period: ctx.viewYear(),
              },
              ctx.actor(),
              ctx.roster
            );
            await ctx.changed();
            events = null;
            if (scrim.isConnected) paint();
          });
        });
        row.appendChild(pick);
        if (parent) {
          const un = helpName("pri.popup.cas.unlink", btn("Unlink", "app-link"));
          un.title = `Stand alone again — no longer part of ${orgName(parent.org)}'s priority`;
          un.addEventListener("click", () => {
            void promptConfirm({
              title: "Unlink from the parent priority?",
              note: `“${live.statement.slice(0, 80)}” stops counting under ${orgName(parent.org)}'s “${parent.statement.slice(0, 60)}”. History keeps the link.`,
              confirmLabel: "Unlink",
            }).then(async (yes) => {
              if (!yes) return;
              await relinkParent(live, null, ctx.data(), ctx.actor());
              await ctx.changed();
              events = null;
              if (scrim.isConnected) paint();
            });
          });
          row.appendChild(un);
        }
        from.appendChild(row);
      }
      // CASCADING is done here, the one place (report 11, issue review
      // 2026-12-08: the Edit form's ticks and the "Cascade to…" dialog
      // did the same). One row an org (cascadeRows.ts): a tick for
      // whether it is with that org, and what the org made of it, in
      // words. Ticking a row that is not, and Send, sends it — the one
      // way to re-send to an org that declined or put it on hold.
      to.appendChild(el("div", "app-cp-ov-group", "Cascaded to"));
      const maySend = can && live.status === "active";
      const kids = childOrgs(ctx.tree, live.org);
      const above = orgParent(live.org);
      const peers = above ? childOrgs(ctx.tree, above).filter((o) => !sameOrg(o, live.org)) : [];
      const all = cascadeRows(
        [
          ...kids.map((o) => ({ org: o, ownerName: ctx.ownerNameFor(o), kind: "child" as const })),
          ...peers.map((o) => ({ org: o, ownerName: ctx.ownerNameFor(o), kind: "peer" as const })),
        ],
        data.assignments.filter((a) => a.priorityId === live.id),
        ctx.ownerNameFor,
        live.id,
        data.priorities,
        (org) => ctx.straightAt(live.id, org)
      );
      // someone who cannot send reads who holds it, never who was not sent it
      const rows = maySend ? all : cascadeRowsToRead(all);
      if (rows.length === 0) {
        to.appendChild(el("div", "app-cp-muted", maySend ? "No child or peer orgs to cascade to from here." : "Not cascaded to any org."));
      } else {
        // ticked that was not: send. Unticked that was: take back (report
        // 8, issue review 2026-12-08 — the sender had no way out of a
        // cascade once sent).
        const picked = new Set<string>();
        const back = new Set<string>();
        const confirm = el("div", "app-cp-confirm", "");
        const send = helpName("pri.popup.cas.send", btn("Send", "app-btn app-btn-primary"));
        send.disabled = true;
        const orgs = (n: number) => `${n} org${n === 1 ? "" : "s"}`;
        const sync = () => {
          const parts = [picked.size > 0 ? `Send to ${orgs(picked.size)} for acceptance.` : "", back.size > 0 ? `Take back from ${orgs(back.size)}.` : ""].filter((x) => x !== "");
          confirm.textContent = parts.join(" ");
          send.textContent = back.size > 0 ? "Save" : "Send";
          send.disabled = picked.size + back.size === 0;
        };
        const list = el("div", "app-cp-ov-cascadelist");
        const heads: Record<CascadeGroup, string> = {
          child: `Children of ${orgName(live.org)}`,
          peer: `Peers of ${orgName(live.org)}`,
          pulled: "Pulled from below",
        };
        for (const group of ["child", "peer", "pulled"] as const) {
          const inGroup = rows.filter((r) => r.group === group);
          if (inGroup.length === 0) continue;
          list.appendChild(el("div", "app-cp-ov-cascadehead", heads[group]));
          for (const r of inGroup) {
            const row = helpName("pri.popup.cas.org", el("label", "app-cp-ov-cascaderow app-cp-ov-cascade-" + r.status));
            if (maySend) {
              const cb = el("input") as HTMLInputElement;
              cb.type = "checkbox";
              cb.checked = r.sent;
              // what is with an org may be taken back, unless the org
              // completed it; what is not may be sent
              cb.disabled = !r.sendable && !r.takeable;
              cb.setAttribute("aria-label", `Cascade to ${orgName(r.org)}`);
              helpName("pri.popup.cas.org.tick", cb);
              cb.title = r.sendable ? (r.status === "none" ? "Tick to send it" : "Tick to send it again") : r.takeable ? "Untick to take it back. Nothing is removed from the org." : r.status === "completed" ? "Completed by the org" : "";
              cb.addEventListener("change", () => {
                const k = orgKey(r.org);
                if (r.sendable) {
                  if (cb.checked) picked.add(k);
                  else picked.delete(k);
                } else if (cb.checked) back.delete(k);
                else back.add(k);
                row.classList.toggle("app-cp-ov-cascade-back", back.has(k));
                sync();
              });
              row.appendChild(cb);
            }
            const who = el("span", "app-cp-ov-cascadeorg");
            who.append(el("span", "app-cp-ov-cascadename", orgName(r.org)), el("span", "app-cp-muted", r.ownerName !== "" ? r.ownerName : "no owner"));
            row.appendChild(who);
            const state = helpName("pri.popup.cas.org.answer", el("span", "app-cp-ov-cascadestate"));
            state.appendChild(el("span", "app-cp-ov-cascadechip", CASCADE_STATUS_WORDS[r.status]));
            if (r.reason !== "") state.appendChild(el("span", "app-cp-ov-cascadewhy", `“${r.reason}”`));
            if (r.by !== "") state.appendChild(el("span", "app-cp-ov-cascadewhy", `by ${r.by}`));
            // the org's OWN priorities made from it, each on its own line
            // (report 15: an org may have several)
            if (r.children.length > 0) {
              const kidsBox = el("span", "app-cp-ov-cascadekids");
              for (const c of r.children) {
                const child = data.priorities.find((x) => x.id === c.id);
                const open = helpName("pri.popup.cas.org.version", btn(c.statement, "app-cp-ov-link app-cp-ov-cascadechild"));
                open.title = `Open ${orgName(r.org)}'s own priority`;
                open.addEventListener("click", (e) => {
                  e.preventDefault();
                  if (child) close(() => ctx.open(child));
                });
                kidsBox.appendChild(open);
              }
              state.appendChild(kidsBox);
            }
            row.appendChild(state);
            list.appendChild(row);
          }
        }
        to.appendChild(list);
        if (maySend && rows.some((r) => r.sendable || r.takeable)) {
          send.addEventListener("click", () => {
            const sendTo = rows.filter((r) => picked.has(orgKey(r.org)));
            const takeFrom = rows.filter((r) => back.has(orgKey(r.org)));
            if (sendTo.length + takeFrom.length === 0) return;
            send.disabled = true;
            void (async () => {
              if (takeFrom.length > 0) {
                // ONE confirmation: each org, and what follows there
                const plan = await planTakeBack(live, takeFrom);
                const yes = await promptConfirm({
                  title: takeFrom.length === 1 ? `Take this priority back from ${orgName(takeFrom[0].org)}?` : `Take this priority back from ${orgs(takeFrom.length)}?`,
                  note: [...plan.map((st) => takeBackWords(orgName(st.row.org), st.row, { initiatives: st.initiatives.length, actions: st.actions.length })), "Nothing is removed from any org."].join("\n"),
                  confirmLabel: "Take back",
                });
                if (!yes) {
                  sync();
                  return;
                }
                const failed = await applyTakeBack(ctx, live, plan);
                const done = takeFrom.filter((r) => !failed.some((o) => sameOrg(o, r.org)));
                if (failed.length > 0) {
                  await promptConfirm({
                    title: "Not taken back everywhere",
                    note: `It could not be finished at ${failed.map(orgName).join(", ")}. Nothing there was cut loose: the priority is still cascaded to ${failed.length === 1 ? "it" : "them"}. Check the connection and try again.`,
                    confirmLabel: "OK",
                    hideCancel: true,
                  });
                }
                if (done.length > 0) {
                  offerStepMessage(
                    { step: "takenback", statement: live.statement, org: live.org, toOrgs: done.map((r) => r.org), to: done.map((r) => ctx.ownerFor(r.org)?.whoId ?? ""), linkOrg: done[0].org, period: ctx.viewYear() },
                    ctx.actor(),
                    ctx.roster
                  );
                }
              }
              if (sendTo.length > 0) await sendCascade(ctx, live, sendTo.map((r) => r.org));
              // initiatives and actions may have moved with a take-back
              if (takeFrom.length > 0) await ctx.initiativesChanged();
              await ctx.changed();
              events = null;
              if (scrim.isConnected) paint();
            })();
          });
          const foot = el("div", "app-cp-ov-cascadefoot");
          foot.append(confirm, send);
          to.appendChild(foot);
        }
      }

      body.appendChild(ln);
    } else {
      if (events === null) {
        body.appendChild(el("div", "app-cp-muted", "Loading history…"));
        void listEvents(live).then((ev) => {
          events = ev;
          if (tab === "history" && scrim.isConnected) paint();
        });
      } else if (events.length === 0) {
        body.appendChild(el("div", "app-cp-muted", "No history yet."));
      } else {
        const ul = el("div", "app-cp-ov-events");
        for (const e of events) {
          const row = helpName("pri.popup.his.entry", el("div", "app-cp-ov-event"));
          row.appendChild(el("span", "app-cp-ov-event-when", e.at.slice(0, 10)));
          row.appendChild(el("span", "app-cp-ov-event-kind", e.kind));
          row.appendChild(el("span", "app-cp-ov-event-detail", eventWords(e)));
          row.appendChild(el("span", "app-cp-muted", e.actorName));
          ul.appendChild(row);
        }
        body.appendChild(ul);
      }
      if (live.notes !== "") body.appendChild(helpName("pri.popup.his.notes", el("div", "app-cp-ov-notes", live.notes)));
    }
    desk.appendChild(left);

  };

  const doClose = async (live: Priority, mode: "complete" | "archive") => {
    const r = await closeDialog(ctx.host, live, mode, openOwn(ctx.own.of(live)));
    if (!r) return;
    await closePriority(ctx, live, mode, r);
    events = null;
    if (scrim.isConnected) paint();
  };

  paint();
  return close;
}

/** Choose the parent for a priority: candidates grouped by org, the
 *  orgs above first (top down) then peers; a parent not live in the
 *  child's start period is offered with a note, not refused. */
function pickParent(
  ctx: LifecycleCtx,
  child: Priority,
  cands: Priority[],
  current: Priority | null
): Promise<{ parent: Priority } | null> {
  return new Promise((resolve) => {
    const m = modal(ctx.host, current ? "Change parent priority" : "Link to a parent priority", `“${child.statement.slice(0, 100)}” becomes part of the priority you choose — it counts in that priority's roll-up and shows under it on the Cascade tab.`, true);
    const chain = orgPath(child.org).map(orgKey);
    const groups = new Map<string, Priority[]>();
    for (const c of cands) {
      const k = orgKey(c.org);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(c);
    }
    const keys = [...groups.keys()].sort((a, b) => {
      const ia = chain.indexOf(a);
      const ib = chain.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0 || ib >= 0) return ia >= 0 ? -1 : 1;
      return a.localeCompare(b);
    });
    let chosen: Priority | null = null;
    const list = el("div", "app-cp-cascade");
    const rows: { b: HTMLButtonElement; p: Priority }[] = [];
    const paint = () => {
      for (const r of rows) r.b.classList.toggle("app-cp-reason-on", chosen?.id === r.p.id);
      // what the link moves (programme D9): the priority takes the
      // parent's sub-pillar, and everything made from it follows
      const plan = chosen ? relinkPillarPlan(ctx.settings.period, child, chosen, ctx.data().priorities, ctx.viewYear()) : null;
      const words = plan ? relinkPillarWords(plan, ((x) => (x ? pillarLabel(x, ctx.viewOrg().site) : ""))(ctx.data().pillars.find((x) => x.id === plan.pillarId))) : "";
      pillarRow.textContent = words;
      pillarRow.style.display = words !== "" ? "" : "none";
      ok.disabled = chosen === null || chosen.id === current?.id;
    };
    for (const k of keys) {
      const items = groups.get(k)!;
      const org = items[0].org;
      const isPeer = chain.indexOf(k) < 0;
      list.appendChild(el("div", "app-cp-menu-h", `${orgName(org)}${orgLevel(org) === "company" ? " (company)" : ""}${isPeer ? " · peer" : ""}`));
      for (const p of items.sort((a, b) => a.statement.localeCompare(b.statement))) {
        const b = btn(p.statement.slice(0, 110), "app-cp-reason app-cp-parentopt");
        if (!priorityLiveIn(ctx.settings.period, p, child.period)) b.textContent += ` · not live in ${child.period}`;
        if (p.id === current?.id) b.textContent += " · current parent";
        b.addEventListener("click", () => {
          chosen = p;
          paint();
        });
        rows.push({ b, p });
        list.appendChild(b);
      }
    }
    m.body.appendChild(list);
    const pillarRow = el("div", "app-cp-muted app-cp-relinkmove");
    m.body.appendChild(pillarRow);
    const done = (v: { parent: Priority } | null) => {
      m.close();
      resolve(v);
    };
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", () => done(null));
    const ok = btn("Link", "app-btn app-btn-primary");
    ok.addEventListener("click", () => {
      if (chosen === null) return;
      done({ parent: chosen });
    });
    m.footer.append(cancel, ok);
    paint();
  });
}

function eventWords(e: PriorityEvent): string {
  const d = e.detail;
  const str = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  switch (e.kind) {
    case "created":
      return str("customisedFrom") !== "" ? "created as a customised copy" : "created";
    case "edited":
      // "Extend to <year>" on a tile past its planned end (2026-11-26)
      if (str("fields") === "planned end") return `extended to ${str("to")}${str("from") !== "" ? ` — planned end was ${str("from")}` : ""}`;
      return str("keptAfterParentClosed") !== "" ? `kept after parent closed — “${str("keptAfterParentClosed")}”` : str("to") !== "" ? `statement → “${str("to")}”` : "properties changed";
    case "cascaded":
      return Array.isArray(d.to) ? `${d.resent === true ? "re-sent" : "sent"} to ${(d.to as string[]).join(", ")}` : "sent";
    case "accepted":
      return `${str("org")} accepted as-is`;
    case "customised":
      return `${str("org")} accepted and customised — “${str("statement")}”`;
    case "held":
      return `${str("org")} parked — “${str("reason")}”`;
    case "rejected":
      return `${str("org")} declined — “${str("reason")}”`;
    case "completed":
    case "archived":
      return `${str("reason")}${str("note") !== "" ? " — " + str("note") : ""}`;
    case "carriedForward":
      return str("toPeriod") !== "" ? `carried to ${str("toPeriod")}` : `carried from ${str("fromPeriod")}`;
    case "linked":
      return str("child") !== "" ? `${str("org")} linked “${str("statement")}” under this priority` : `linked under ${str("org")}'s “${str("statement")}”`;
    case "unlinked":
      return str("child") !== "" ? `${str("org")}'s priority unlinked from this one` : `unlinked from ${str("org")}'s priority`;
    case "reopened":
      return `reopened (was ${str("from")})`;
    case "reordered":
      return `moved to position ${String(d.to ?? "")}`;
    case "pulled":
      return str("initiative") !== "" ? `${str("org")} adopted it as-is, for the initiative “${str("initiative")}”` : `${str("org")} pulled it and adopted it as-is`;
    case "dropped":
      return `${str("org")} dropped it — “${str("reason")}”`;
    case "takenback":
      return str("from") !== ""
        ? `taken back by ${str("from")}: it stands alone, with no parent`
        : `taken back from ${str("org")}${str("outcome") === "copy" ? " — it has a priority of its own now" : str("outcome") === "release" ? " — its own priorities stand alone" : " — the request was withdrawn"}`;
    case "proposed":
      return str("initiative") !== "" ? `proposed for ${str("org")}, for the initiative “${str("initiative")}” (waiting to be accepted)` : str("pulled") !== "" ? `proposed for ${str("org")} (a pull, waiting to be accepted)` : str("back") !== "" ? "moved back to proposed" : str("again") !== "" ? "proposed again" : str("customisedFrom") !== "" ? "proposed as a customised copy" : "proposed";
    case "approved":
      return "accepted";
    case "declined":
      return `declined — “${str("reason")}”`;
    default:
      return "";
  }
}
