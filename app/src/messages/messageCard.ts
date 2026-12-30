// The Messages card (cards proposal 2026-12-15, piece 4). A window onto
// ONE organisation's cascaded messages — the board's own: what it
// wrote, and what reaches it or anything beneath it. The list is LIVE
// in every meeting (walk item 8).
//
// A row is a message. The first column is the meeting's own
// organisation; then ONE COLUMN FOR EACH ORGANISATION ONE LEVEL DOWN
// that a message reaches, at every level (walk item 5). A cell counts
// the sign-offs owed in its branch; pressing it lists them. The card
// MEASURES its width: where the columns do not fit, a message is a
// block with its cells wrapped beneath — which is also the phone's
// layout. A team's own board has nothing beneath, and is a plain list.
//
// SIGN-OFF (stage C, walk items 4 and 6): the card's own cell is a
// "Sign off" button, and on a board several teams share so is the cell
// of the team on shift — one tap. Any other organisation is signed for
// from the list behind its cell. Three states, coloured from the SITE
// PALETTE (good, neutral, issue; no amber): signed, to do, overdue —
// overdue by the team's own roster (`overdue.ts`). A message past its
// due date leaves a card once everything that card shows is signed.
//
// THE PICTURE (stage E): what the tile and a closed meeting show — the
// counts and the first few messages with how much of each is signed —
// saved with the card's document only when it has changed.

import type { CardMount } from "../cardRegistry";
import { clear, el } from "../../../shared/ui/dom";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgFromKey, orgKey, orgName, sameOrg } from "../../../shared/schema/orgAddress";
import { defaultPalette, paintPaletteColor, paletteMap } from "../../../shared/palette";
import { cellBody, stateOf } from "./cells";
import { allSignedAt, cellOf, columnsFor, forWhoOf, MessageMark, owedAt, owedIn, reachOf, showsAt, signedOf, SignOff, SiteTree } from "./marks";
import { saver } from "../saver";
import { messagesSnapshotSvg, pictureMark, SNAPSHOT_MESSAGES } from "./messageSnapshot";
import { isOverdue, TeamRoster } from "./overdue";
import { helpName } from "../help/help";
import { threadCounts, threadOf } from "./thread";
import { fromMark, hasStarted, isPastDue, isRunning, Message, orderMessages } from "./model";

export const MESSAGES_CHANGED = "ltk-messages-changed";
/** Narrower than this the card is always blocks, by its OWN width (the
 *  hub can split the screen). Above it the table is tried and measured. */
const FLOOR_PX = 460;

export const shortDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

interface Row {
  m: Message;
  reach: Map<string, string>;
  signed: Map<string, SignOff>;
  /** The organisations (keys) whose sign-off is overdue today. */
  late: Set<string>;
  /** Its thread in this card's branch: open questions, and feedback. */
  open: number;
  feedback: number;
  /** The note given with an organisation's sign-off, by its key. */
  notes: Map<string, string>;
}

/** The three state colours, from the site's own palette. */
export function stateColours(palette: Record<string, string> | undefined): { good: string; issue: string; neutral: string } {
  const pal = palette ?? paletteMap(defaultPalette());
  return { good: paintPaletteColor(pal, "good", "#2e8540"), issue: paintPaletteColor(pal, "issue", "#a4262c"), neutral: paintPaletteColor(pal, "neutral", "#8a8478") };
}
export function wearStateColours(host: HTMLElement, palette: Record<string, string> | undefined): void {
  const c = stateColours(palette);
  host.style.setProperty("--msg-good", c.good);
  host.style.setProperty("--msg-issue", c.issue);
  host.style.setProperty("--msg-neutral", c.neutral);
}

export function mountMessageCard(opts: CardMount): () => void {
  const wrap = el("div", "app-pb app-msg");
  wearStateColours(wrap, opts.palette);
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  const canEdit = !opts.readOnly && opts.designTime !== true;
  let dead = false;
  let narrow = false;
  /** The card width the table last needed; 0 = it has always fitted. */
  let tableNeeds = 0;
  let org: OrgRef | null = null;
  /** The team on shift, on a board several teams share. */
  let shift: OrgRef | undefined;
  let tree: SiteTree = { departments: [], teams: [] };
  let owners = new Map<string, { whoId: string; who: string }[]>();
  let rosters = new Map<string, TeamRoster>();
  let rows: Row[] = [];
  /** Every running message of the site, listed here or not: a list
   *  behind a cell still reads a message whose last sign-off has just
   *  taken it off this card. */
  let every: Row[] = [];
  const pic = saver(opts);
  /** The picture's mark as this meeting last held it: a reading that
   *  changes nothing saves nothing. */
  let savedDoc = opts.outputJson;

  const load = async () => {
    const [{ boardPlace }, { listSiteMessages }, { siteTree, siteRosters, siteOwnersByKey }, { listMarks }] = await Promise.all([import("../store/boardPlace"), import("../store/messages"), import("../store/siteTree"), import("../store/messageMarks")]);
    const place = await boardPlace(opts.boardId, opts.instanceWhen, opts.viewer.whoId);
    const here = place.org;
    const today = todayIso();
    const [list, t, ro, ow] = here
      ? await Promise.all([listSiteMessages(here.company, here.site), siteTree(here.site), siteRosters(here.company, here.site).catch(() => rosters), siteOwnersByKey(here.company, here.site).catch(() => owners)])
      : [[] as Message[], tree, rosters, owners];
    const running = list.filter((m) => isRunning(m, today));
    // one read for the marks of everything still running in the site
    const marks: MessageMark[] = await listMarks(running.map((m) => m.rowId)).catch(() => []);
    if (dead) return;
    org = here;
    shift = place.shift;
    tree = t;
    rosters = ro;
    owners = ow;
    const all: Row[] = running.map((m) => {
      const reach = reachOf(m, marks);
      const signed = signedOf(m, marks);
      const late = new Set([...reach.keys()].filter((key) => isOverdue(m, signed.has(key), today, ro.get(key) ?? null)));
      const thread = threadOf(m.rowId, marks);
      const counts = here ? threadCounts(thread, here) : { open: 0, feedback: 0 };
      // the latest note given with each organisation's sign-off (the thread is newest first)
      const notes = new Map<string, string>();
      for (const e of thread) if (e.signoff && !notes.has(orgKey(e.org))) notes.set(orgKey(e.org), e.text);
      return { m, reach, signed, late, open: counts.open, feedback: counts.feedback, notes };
    });
    // past its due date with everything this card shows signed: it has
    // left for Past messages (walk item 8)
    every = all;
    const shown = here ? all.filter((r) => showsAt(r.m, r.reach, here, today) && !(isPastDue(r.m, today) && allSignedAt(r.reach, r.signed, here))) : [];
    const order = new Map(orderMessages(shown.map((r) => r.m), today).map((m, i) => [m.rowId, i]));
    rows = shown.sort((a, b) => (order.get(a.m.rowId) ?? 0) - (order.get(b.m.rowId) ?? 0));
    paint();
    takePicture();
  };

  /** The picture, for the tile and a closed meeting: saved with the
   *  card's document only when it differs from the one this meeting
   *  holds, so opening the card writes nothing. */
  const takePicture = () => {
    if (!org) return;
    const here = org;
    const today = todayIso();
    const lateOf = (r: Row): boolean => owedIn(r.reach, here).some((key) => r.late.has(key));
    const started = rows.filter((r) => hasStarted(r.m, today));
    const svg = messagesSnapshotSvg({
      org: orgName(here),
      count: started.length,
      overdue: rows.filter(lateOf).length,
      waiting: rows.length - started.length,
      rows: rows.slice(0, SNAPSHOT_MESSAGES).map((r) => {
        const owed = owedIn(r.reach, here);
        return { due: shortDay(r.m.due), line: r.m.line, signed: owed.filter((key) => r.signed.has(key)).length, owed: owed.length, late: lateOf(r), starts: hasStarted(r.m, today) ? "" : shortDay(r.m.starts) };
      }),
      colours: stateColours(opts.palette),
    });
    pic.onSnapshot(svg);
    if (!canEdit) return;
    const doc = JSON.stringify({ messagesPicture: pictureMark(svg), of: opts.instanceWhen });
    if (doc === savedDoc) return;
    savedDoc = doc;
    pic.save(doc);
  };
  const reload = () => void load().catch(() => undefined);
  /** A change made from THIS card: it reads again, and so does any other
   *  Messages card on the page. */
  const me = {};
  const changed = () => {
    reload();
    window.dispatchEvent(new CustomEvent(MESSAGES_CHANGED, { detail: me }));
  };
  /** …and one that is WAITED for: a sign-off, whose list repaints from
   *  what was read back. */
  const changedNow = async () => {
    await load().catch(() => undefined);
    window.dispatchEvent(new CustomEvent(MESSAGES_CHANGED, { detail: me }));
  };

  // ---- signing off ---------------------------------------------------------------
  /** May a sign-off be given here, now? Not in a closed meeting, and
   *  not before the message starts. */
  const maySign = (r: Row): boolean => canEdit && hasStarted(r.m, todayIso());
  const sign = async (r: Row, key: string): Promise<void> => {
    const { signOff } = await import("../store/messageMarks");
    await signOff(r.m.rowId, orgFromKey(key), r.m.data.rev, forWhoOf(owners.get(key) ?? [], opts.viewer), opts.viewer);
    await changedNow();
  };
  const unsign = async (r: Row, key: string): Promise<void> => {
    const { promptConfirm } = await import("../prompts");
    const yes = await promptConfirm({ title: `Take back ${orgName(orgFromKey(key))}’s sign-off?`, note: `“${r.m.line}” will be owed there again. A line is kept of both.`, confirmLabel: "Take it back" });
    if (!yes) return;
    const { takeBack } = await import("../store/messageMarks");
    await takeBack(r.m.rowId, orgFromKey(key), opts.viewer);
    await changedNow();
  };
  /** The organisations this BOARD signs for in one tap: its own, and
   *  the team on shift. */
  const oneTap = (o: OrgRef): boolean => (org !== null && sameOrg(o, org)) || (shift !== undefined && sameOrg(o, shift));
  const onOthers = (e: Event) => {
    if ((e as CustomEvent).detail !== me) reload();
  };
  window.addEventListener(MESSAGES_CHANGED, onOthers);

  const open = (m?: Message) => {
    if (!org) return;
    const at = org;
    // the sign-offs this board gives in one tap, offered in the popup too
    const r = m ? rows.find((x) => x.m.rowId === m.rowId) : undefined;
    const signAs =
      r && maySign(r)
        ? [at, ...(shift ? [shift] : [])]
            .map(orgKey)
            .filter((key) => r.reach.has(key) && !r.signed.has(key))
            .map((key) => ({ label: orgName(orgFromKey(key)), run: () => sign(r, key) }))
        : [];
    void import("./messageDialog").then((d) => d.openMessageDialog({ message: m, org: at, actor: opts.viewer, canEdit, onChanged: changed, signAs }));
  };
  const openBranch = (r0: Row, branch: OrgRef, label: string, owedOf: (r: Row) => string[]) =>
    void import("./branchList").then((b) => {
      const id = r0.m.rowId;
      const now = () => every.find((x) => x.m.rowId === id) ?? r0;
      b.openBranchList({
        message: r0.m,
        branch,
        label,
        get: () => {
          const r = now();
          return { owed: owedOf(r), signed: r.signed, late: r.late, starts: r.m.starts, notes: r.notes };
        },
        onNote: async (key, text) => {
          const { addMark } = await import("../store/messageMarks");
          await addMark(id, "feedback", orgFromKey(key), { text, signoff: true }, opts.viewer);
          await changedNow();
        },
        rosters,
        canSign: maySign(r0),
        onSign: (key) => sign(now(), key),
        onUnsign: (key) => unsign(now(), key),
        colours: stateColours(opts.palette),
      });
    });

  /** A cell as a button that opens its list; nothing where nothing is
   *  owed. A cell for ONE organisation this board signs for is the
   *  "Sign off" button itself, until it is signed. */
  const cellButton = (r: Row, branch: OrgRef, label: string, owedOf: (r: Row) => string[], tap = true): HTMLElement => {
    const owed = owedOf(r);
    const c = cellOf(owed, r.signed);
    const state = stateOf(c, owed.some((key) => r.late.has(key)));
    if (state === "none") return cellBody(c, state);
    // "All" is a count, never the button: the organisation's own cell is
    if (tap && owed.length === 1 && c.signed === 0 && oneTap(orgFromKey(owed[0])) && maySign(r)) {
      const go = helpName("card.messages.row.sign", el("button", "app-btn app-msg-signbtn" + (state === "late" ? " app-msg-signbtn-late" : ""), "Sign off") as HTMLButtonElement);
      go.type = "button";
      go.title = `${label}: delivered to our people${state === "late" ? " — overdue" : ""}`;
      go.addEventListener("click", (e) => {
        e.stopPropagation();
        go.disabled = true;
        void sign(r, owed[0]).catch(() => {
          go.disabled = false;
        });
      });
      return go;
    }
    const b = helpName("card.messages.row.cell", el("button", "app-link app-msg-cellbtn") as HTMLButtonElement);
    b.type = "button";
    b.title = `${label}: ${c.signed} of ${c.owed.length} signed off`;
    b.appendChild(cellBody(c, state));
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      openBranch(r, branch, label, owedOf);
    });
    return b;
  };

  const lineOf = (r: Row, here: OrgRef, today: string): HTMLElement => {
    const line = el("span", "app-msg-linetext", r.m.line);
    const wrapEl = el("span", "app-msg-lineq");
    wrapEl.appendChild(line);
    if (!hasStarted(r.m, today)) {
      const mark = helpName("card.messages.row.starts", el("span", "app-pb-mark", `starts ${shortDay(r.m.starts)}`));
      mark.title = "It is on this card only until then. Nothing is owed on it yet.";
      wrapEl.appendChild(mark);
    }
    const from = fromMark(r.m, here);
    if (from !== "") wrapEl.appendChild(el("span", "app-pb-mark", from));
    // its thread, in this branch: what is waiting for an answer, and
    // what is being heard ("What feedback are we hearing?")
    if (r.open > 0) {
      const q = helpName("card.messages.row.questions", el("span", "app-pb-mark app-msg-qmark", `${r.open} open ${r.open === 1 ? "question" : "questions"}`));
      q.title = "Asked and not yet answered. Open the message to answer.";
      wrapEl.appendChild(q);
    }
    if (r.feedback > 0) wrapEl.appendChild(el("span", "app-pb-mark", `${r.feedback} feedback`));
    return wrapEl;
  };

  const paint = () => {
    clear(wrap);
    wrap.classList.toggle("app-msg-narrow", narrow);
    if (!org) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "This card lists an organisation’s messages — it needs a board that belongs to one."));
      return;
    }
    const here = org;
    const today = todayIso();
    const started = rows.filter((r) => hasStarted(r.m, today));
    const bar = el("div", "app-pb-bar");
    const n = started.length;
    const count = el("span", "app-pb-count", `${orgName(here)} · ${n} ${n === 1 ? "message" : "messages"}`);
    const waiting = rows.length - n;
    if (waiting > 0) count.appendChild(el("span", undefined, ` · ${waiting} not started`));
    const overdue = rows.filter((r) => owedIn(r.reach, here).some((key) => r.late.has(key))).length;
    if (overdue > 0) count.appendChild(el("span", "app-pb-late", ` · ${overdue} overdue`));
    bar.appendChild(count);
    const tools = el("div", "app-pb-bartools");
    const past = helpName("card.messages.old", el("button", "app-link", "Past messages") as HTMLButtonElement);
    past.type = "button";
    past.addEventListener("click", () => void import("./pastMessages").then((p) => p.openPastMessages({ org: here, actor: opts.viewer, canEdit, onChanged: changed })));
    tools.appendChild(past);
    if (canEdit) {
      const add = helpName("card.messages.add", el("button", "app-btn app-btn-primary", "＋ Message") as HTMLButtonElement);
      add.type = "button";
      add.addEventListener("click", () => open());
      tools.appendChild(add);
    }
    bar.appendChild(tools);
    wrap.appendChild(bar);

    const scroll = el("div", "app-pb-scroll");
    wrap.appendChild(scroll);
    if (rows.length === 0) {
      scroll.appendChild(el("div", "app-cp-muted app-pb-empty", "No messages."));
      return;
    }
    const cols = columnsFor(
      here,
      tree,
      rows.map((r) => r.reach)
    );
    /** "All" earns its column once there is more than one beneath. */
    const showAll = cols.length > 1;
    const ownOwed = (r: Row): string[] => owedAt(r.reach, here);
    const allOwed = (r: Row): string[] => owedIn(r.reach, here);
    const colOwed = (c: OrgRef) => (r: Row): string[] => owedIn(r.reach, c);

    if (narrow) {
      // a block a message: its due date and line, then its cells wrapped
      for (const r of rows) {
        const live = hasStarted(r.m, today);
        const block = helpName("card.messages.row", el("div", "app-msg-block" + (live ? "" : " app-msg-waiting")));
        block.tabIndex = 0;
        const top = el("div", "app-msg-blocktop");
        const due = helpName("card.messages.row.due", el("span", "app-msg-due", shortDay(r.m.due)));
        if (live && isPastDue(r.m, today)) due.classList.add("app-pb-late");
        top.append(due, lineOf(r, here, today));
        block.appendChild(top);
        const chips = el("div", "app-msg-chips");
        const chip = (label: string, branch: OrgRef, owedOf: (r: Row) => string[], tap = true) => {
          if (owedOf(r).length === 0) return;
          const c = el("span", "app-msg-chip");
          c.append(el("span", "app-msg-chipname", label), cellButton(r, branch, label, owedOf, tap));
          chips.appendChild(c);
        };
        chip(orgName(here), here, ownOwed);
        for (const c of cols) chip(orgName(c), c, colOwed(c));
        if (showAll) chip("All", here, allOwed, false);
        if (chips.childElementCount > 0) block.appendChild(chips);
        block.addEventListener("click", () => open(r.m));
        block.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && e.target === block) open(r.m);
        });
        scroll.appendChild(block);
      }
      return;
    }

    const table = el("table", "app-pb-table app-msg-table");
    const hr = el("tr");
    hr.append(el("th", undefined, "Due"), el("th", undefined, "Message"));
    const own = helpName("card.messages.own", el("th", "app-msg-owncol", orgName(here)));
    own.title = "This organisation’s own sign-off";
    hr.appendChild(own);
    for (const c of cols) hr.appendChild(helpName("card.messages.branch", el("th", "app-msg-col", orgName(c))));
    if (showAll) hr.appendChild(el("th", "app-msg-col", "All"));
    const thead = el("thead");
    thead.appendChild(hr);
    table.appendChild(thead);
    const tb = el("tbody");
    for (const r of rows) {
      const tr = helpName("card.messages.row", el("tr", "app-pb-row"));
      tr.tabIndex = 0;
      const live = hasStarted(r.m, today);
      if (!live) tr.classList.add("app-msg-waiting");
      const due = helpName("card.messages.row.due", el("td", "app-pb-date app-msg-due", shortDay(r.m.due)));
      if (live && isPastDue(r.m, today)) due.classList.add("app-pb-late");
      const line = el("td", "app-msg-line");
      line.appendChild(lineOf(r, here, today));
      tr.append(due, line);
      const ownTd = el("td", "app-msg-owncol");
      ownTd.appendChild(cellButton(r, here, orgName(here), ownOwed));
      tr.appendChild(ownTd);
      for (const c of cols) {
        const td = el("td", "app-msg-col");
        td.appendChild(cellButton(r, c, orgName(c), colOwed(c)));
        tr.appendChild(td);
      }
      if (showAll) {
        const td = el("td", "app-msg-col");
        td.appendChild(cellButton(r, here, "All", allOwed, false));
        tr.appendChild(td);
      }
      tr.addEventListener("click", () => open(r.m));
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.target === tr) open(r.m);
      });
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    scroll.appendChild(table);
    fit();
  };

  /** The table is kept only where its columns fit: one that needs a
   *  sideways scroll is drawn as blocks, and the width it needed is
   *  remembered so it comes back when the card is that wide again. */
  const fit = () => {
    const scroll = wrap.querySelector<HTMLElement>(".app-pb-scroll");
    if (narrow || !scroll || scroll.clientWidth === 0 || scroll.scrollWidth <= scroll.clientWidth + 1) return;
    tableNeeds = wrap.clientWidth + (scroll.scrollWidth - scroll.clientWidth);
    narrow = true;
    paint();
  };
  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const w = wrap.clientWidth;
          const next = w > 0 && w < Math.max(FLOOR_PX, tableNeeds);
          if (next === narrow) {
            if (org) fit();
            return;
          }
          narrow = next;
          if (org) paint();
        })
      : null;
  ro?.observe(wrap);

  reload();
  return () => {
    dead = true;
    ro?.disconnect();
    window.removeEventListener(MESSAGES_CHANGED, onOthers);
    opts.host.replaceChildren();
  };
}
