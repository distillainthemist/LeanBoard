// What an action is linked to (2026-09-29): nothing (personal), ONE
// ritual or ONE initiative — never both (Ben) — or, since 2026-11-18, a
// PRIORITY: an executive action raised on it during a review, at the
// org where it was raised ("priority:<id>@<org>"). The link is read from what
// the action already carries — its instance key ("board:card", a board's
// channel "board:board", the personal "hub…", the legacy
// "improvement:<id>") and its initiative id — so no new column. Pure: the
// dialog, the hosts and the tests share it.

import { boardChannelKey, LtkAction } from "./actions";

export type LinkKind = "ritual" | "initiative" | "priority";

// ---- an action on a priority (2026-11-18) -----------------------------------
// Its key is "priority:<priorityId>@<org>", where <org> is a short stable
// mark of the org it was RAISED at. A priority adopted as-is is one row
// shown at several orgs, and an action raised on it at one of them shows
// only there (Ben) — so the org is part of the key, not looked up. No new
// column: the key rides the instance id, as the legacy "improvement:<id>"
// does, and names no board.

export const PRIORITY_KEY_PREFIX = "priority:";

/** A short stable mark of an org key (FNV-1a, 8 hex): the org's names can
 *  be long and the instance id holds 80 characters. */
export function orgMark(orgKey: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < orgKey.length; i++) {
    h ^= orgKey.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The key of an action raised on priority `priorityId` at the org `orgKey`. */
export function priorityKey(priorityId: string, orgKey: string): string {
  return `${PRIORITY_KEY_PREFIX}${priorityId}@${orgMark(orgKey)}`;
}

/** The priority an instance key names; "" when it is not a priority key. */
export function priorityOfKey(instanceId: string): string {
  if (!instanceId.startsWith(PRIORITY_KEY_PREFIX)) return "";
  const rest = instanceId.slice(PRIORITY_KEY_PREFIX.length);
  const at = rest.indexOf("@");
  return at < 0 ? rest : rest.slice(0, at);
}

export interface LinkTarget {
  kind: LinkKind;
  /** A ritual's board id; an initiative's id. */
  id: string;
  /** The board it lives on ("" = an initiative without a board). */
  boardId: string;
  title: string;
  /** The muted second line (organisation, owner). */
  detail: string;
  /** Further searchable text — role-holders, method. */
  keywords: string;
  /** The viewer owns it, attends it or holds a role on it. */
  mine: boolean;
  /** On the viewer's own site. */
  near: boolean;
  /** Its board's cards, for the chip: card id → title. */
  cards: Record<string, string>;
}

export interface ActionLink {
  kind: "personal" | LinkKind;
  /** null when personal, or when the target is not offered to this viewer
   *  (restricted, closed, archived) — the chip then names the kind only. */
  target: LinkTarget | null;
  /** The card the action hangs off; "" for the board as a whole. */
  cardId: string;
  cardLabel: string;
}

const CHANNEL = "board";

/** The board an instance key names; "" for the personal and legacy keys. */
export function homeBoardOf(instanceId: string): string {
  if (!instanceId.includes(":") || instanceId.startsWith("hub") || instanceId.startsWith("improvement:") || instanceId.startsWith(PRIORITY_KEY_PREFIX)) return "";
  return instanceId.split(":")[0];
}

/** The card an instance key names; "" for a board's channel. */
export function homeCardOf(instanceId: string): string {
  if (homeBoardOf(instanceId) === "") return "";
  const card = instanceId.slice(instanceId.indexOf(":") + 1);
  return card === CHANNEL ? "" : card;
}

/** Does the action hang off a specific card? Taking it off is confirmed. */
export function isCardKeyed(instanceId: string): boolean {
  return homeCardOf(instanceId) !== "";
}

/** The link an action carries. `contextHome` stands in for an action that
 *  has no key yet (raised on a card, stamped by the host at save). An
 *  initiative id outranks the home — rows from before links were
 *  exclusive may carry both. */
export function currentLink(a: Pick<LtkAction, "instanceId" | "initiativeId">, targets: LinkTarget[], contextHome = ""): ActionLink {
  const key = a.instanceId !== "" ? a.instanceId : contextHome;
  // on a priority: named by the list when it carries the priority (the
  // host resolves the one row — see the dialog), else by its kind alone
  const priorityId = priorityOfKey(key);
  if (priorityId !== "") return { kind: "priority", target: targets.find((x) => x.kind === "priority" && x.id === priorityId) ?? null, cardId: "", cardLabel: "" };
  const board = homeBoardOf(key);
  const card = homeCardOf(key);
  const initId = a.initiativeId ?? (key.startsWith("improvement:") ? key.slice("improvement:".length) : "");
  if (initId !== "") {
    const t = targets.find((x) => x.kind === "initiative" && x.id === initId) ?? null;
    const onIts = t !== null && t.boardId !== "" && t.boardId === board;
    return { kind: "initiative", target: t, cardId: onIts ? card : "", cardLabel: onIts ? (t.cards[card] ?? "") : "" };
  }
  if (board !== "") {
    const t = targets.find((x) => x.boardId === board) ?? null;
    if (t) return { kind: t.kind, target: t, cardId: card, cardLabel: t.cards[card] ?? "" };
    return { kind: board.startsWith("init-") ? "initiative" : "ritual", target: null, cardId: card, cardLabel: "" };
  }
  return { kind: "personal", target: null, cardId: "", cardLabel: "" };
}

/** Link an action to a ritual or an initiative, or to nothing (null =
 *  personal). Exclusive: the action MOVES — onto the target board's
 *  channel (the legacy key for an initiative without a board), or the
 *  viewer's personal channel — and leaves the card it hung off. */
export function applyLink(a: LtkAction, target: LinkTarget | null, personalWho: string): void {
  if (target === null) {
    delete a.initiativeId;
    a.instanceId = `hub:${personalWho}`;
    a.context = { source: "leanhub", sourceId: "" };
    return;
  }
  if (target.kind === "priority") {
    // raised on a priority: the target's key carries the org it was
    // raised at (`boardId` holds the whole key — a priority has no board)
    delete a.initiativeId;
    a.instanceId = target.boardId;
    a.context = { source: "priority", sourceId: target.detail.slice(0, 80) };
    return;
  }
  if (target.kind === "initiative") {
    // a BOARD-ONLY target (the open initiative board, not in the viewer's
    // list — action-link-review-2026-10-30) has no id: the key names the
    // board and the store stamps the initiative from it at the write
    if (target.id !== "") a.initiativeId = target.id;
    else delete a.initiativeId;
    a.instanceId = target.boardId !== "" ? boardChannelKey(target.boardId) : `improvement:${target.id}`;
  } else {
    delete a.initiativeId;
    a.instanceId = boardChannelKey(target.boardId);
  }
  a.context = { source: "card", sourceId: "" };
}

/** The open board as a link target when the viewer's list does not carry
 *  it (a completed or confidential initiative, a stale list): the board
 *  alone, named by its title — the store completes the initiative id from
 *  the board at the write (action-link-review-2026-10-30). */
export function boardOnlyTarget(boardId: string, title: string): LinkTarget {
  return {
    kind: boardId.startsWith("init-") ? "initiative" : "ritual",
    id: boardId.startsWith("init-") ? "" : boardId,
    boardId,
    title: title !== "" ? title : boardId.startsWith("init-") ? "the open initiative" : "the open ritual",
    detail: "",
    keywords: "",
    mine: false,
    near: false,
    cards: {},
  };
}

/** The board the store stamps an action's initiative FROM: the action's
 *  own key names it; a personal key (`hub…`) names none — the caller's
 *  board must never re-link what the person unlinked (finding 6); a key
 *  that names no board ("" before the host stamps it) takes the caller's. */
export function homeForStamp(instanceId: string, callerBoardId: string | undefined): string {
  if (instanceId.startsWith("hub")) return "";
  const own = homeBoardOf(instanceId);
  if (own !== "") return own;
  return instanceId === "" ? (callerBoardId ?? "") : "";
}

/** The board column for a save that names no board of its own, on a
 *  row that has none (issue review 2026-12-22, issue 2): the board the
 *  action's own key names. A problem's dialog saves an action keyed
 *  "board:card" with no caller board, and the row was left with an
 *  empty board column, so the board's action surface, which reads by
 *  that column, never listed it. `stamped` is what the store's own rule
 *  gave (undefined = "keep what the row has"); a row that HAS a board
 *  keeps it (a hub edit across boards), and a personal or a priority's
 *  key names none. */
export function boardWhenUnstamped(instanceId: string, stamped: string | undefined, rowBoard: string | null | undefined): string | undefined {
  if (stamped !== undefined) return stamped;
  if ((rowBoard ?? "") !== "") return undefined;
  const own = homeBoardOf(instanceId);
  return own !== "" ? own : undefined;
}

/** Would applying `target` change anything? The same target is a change
 *  only when the action hangs off a card (it moves to the board). */
export function linkChanges(origin: ActionLink, target: LinkTarget | null): boolean {
  if (target === null) return origin.kind !== "personal";
  if (origin.target === null) return true;
  if (origin.target.kind !== target.kind || origin.target.id !== target.id) return true;
  return origin.cardId !== "";
}

const rank = (t: LinkTarget): number => (t.mine ? 0 : t.near ? 1 : 2);
const byRank = (a: LinkTarget, b: LinkTarget): number => rank(a) - rank(b) || a.title.localeCompare(b.title);

/** Search: every typed word must appear in the title, the second line or
 *  the keywords; title matches lead, then the viewer's own, then their
 *  site. Capped per kind. */
export function searchLinkTargets(targets: LinkTarget[], query: string, cap = 5): { rituals: LinkTarget[]; initiatives: LinkTarget[] } {
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) return { rituals: [], initiatives: [] };
  const scored: { t: LinkTarget; s: number }[] = [];
  for (const t of targets) {
    const title = t.title.toLowerCase();
    const hay = `${title} ${t.detail.toLowerCase()} ${t.keywords.toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) continue;
    scored.push({ t, s: title.startsWith(q) ? 0 : words.every((w) => title.includes(w)) ? 1 : 2 });
  }
  scored.sort((a, b) => a.s - b.s || byRank(a.t, b.t));
  const of = (kind: LinkKind) => scored.filter((x) => x.t.kind === kind).slice(0, cap).map((x) => x.t);
  return { rituals: of("ritual"), initiatives: of("initiative") };
}

/** The chip's words: the kind, the title, the card. */
export function linkLabel(l: ActionLink): { kind: string; text: string } {
  if (l.kind === "personal") return { kind: "Personal", text: "not linked" };
  const kind = l.kind === "ritual" ? "Ritual" : l.kind === "priority" ? "Priority" : "Initiative";
  if (l.target === null) return { kind, text: "not available to you" };
  return { kind, text: l.cardLabel !== "" ? `${l.target.title} · ${l.cardLabel}` : l.target.title };
}

/** A priority as a link target: `boardId` carries the action key (the
 *  priority at the org it is raised at), `detail` that org's name. Shown
 *  on the chip; the "Linked to" search does not offer priorities — an
 *  action is raised on one from the priority itself. */
export function priorityTarget(priorityId: string, statement: string, orgKey: string, orgName: string): LinkTarget {
  return { kind: "priority", id: priorityId, boardId: priorityKey(priorityId, orgKey), title: statement, detail: orgName, keywords: "", mine: false, near: false, cards: {} };
}

