// The Problems card (cards proposal 2026-12-15, piece 3). A window onto
// ONE organisation's problems — the board's own, by default: what it
// owns, and what it raised that is now another's. The list is LIVE in
// every meeting (walk item 8); the picture taken in a meeting is what
// its tile and a closed meeting show.
//
// STAGE B, the card proper: the paper board's columns, the
// organisation's own ORDER and BACKLOG (anyone who can use the board
// reorders — Ben, 2026-12-16), the card's filters, past problems, the
// picture, and a block a problem where the card is narrow. Stage C adds
// the actions under containment and countermeasure; stage D the flag.

import type { CardMount } from "../cardRegistry";
import { clear, el } from "../../../shared/ui/dom";
import { ACTION_PDCA, ActionPdca, PDCA_LABELS } from "../../../shared/schema/actions";
import { todayIso } from "../../../shared/schema/id";
import { parseMeetingInfo } from "../../../shared/schema/meeting";
import { OrgRef, orgKey, orgName, orgRef } from "../../../shared/schema/orgAddress";
import { pdcaDisc } from "../../../shared/ui/actionUi";
import type { Initiative } from "../improvement/initiativeModel";
import { parseImprovementSettings } from "../improvement/templateModel";
import { openMenu } from "../menu";
import { saver } from "../saver";
import type { ActionState } from "./model";
import { partTally } from "./model";
import { categoriesOf, categoryLabel, filtersSet, isProblem, parseFilters, passesFilters, placeMark, ProblemCategory, problemLate, problemNo, problemOpen, problemsOf, ProblemView, teamMark } from "./model";
import { flagWords } from "./flag";
import { arrange, beforeFor, moveProblem, OrgProblemOrder, withHeld } from "./order";
import { pictureMark, problemsSnapshotSvg, SNAPSHOT_PROBLEMS } from "./problemSnapshot";

/** Narrower than this, a problem is always a block and not a row of
 *  columns — by the CARD's own width (the hub can split the screen).
 *  Above it the table is tried, and MEASURED: where its columns do not
 *  fit, the card says how wide it needs to be and draws blocks until it
 *  is (never a sideways scroll — Ben's picture, 2026-12-16; and a width
 *  guessed for eleven columns of other people's words is wrong for
 *  someone). */
const FLOOR_PX = 560;

const shortDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/** The LOCAL day of a moment: an update written at 08:00 in Brisbane is
 *  today's, whatever day it is in Greenwich. */
const localDay = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const PROBLEMS_CHANGED = "ltk-problems-changed";

export function mountProblemCard(opts: CardMount): () => void {
  const wrap = el("div", "app-pb");
  opts.host.appendChild(wrap);
  wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));
  const canEdit = !opts.readOnly && opts.designTime !== true;
  const filters = parseFilters(opts.settings.problemFilters);
  const foldKey = `ltk-pb-backlog:${opts.boardId}:${opts.cardId}`;
  let dead = false;
  let narrow = false;
  /** The card width the table last needed; 0 = it has always fitted. */
  let tableNeeds = 0;
  let org: OrgRef | null = null;
  /** Where a new problem is raised, when not at `org`: the team on shift. */
  let raisedAt: OrgRef | undefined;
  let categories: ProblemCategory[] = [];
  let all: Initiative[] = [];
  /** Every open problem of the organisation, as the ORDER holds it —
   *  filters hide rows, but an order is always made over the whole list. */
  let stored: { working: ProblemView[]; backlog: ProblemView[] } = { working: [], backlog: [] };
  /** …and as it is SHOWN: a problem on hold stands in the backlog
   *  (Ben, 2026-12-16), with nothing saved to put it there. */
  let full: { working: ProblemView[]; backlog: ProblemView[] } = { working: [], backlog: [] };
  const held = (v: ProblemView): boolean => isProblem(v.i) && v.i.problem?.pdca === "hold";
  /** A problem that is an INITIATIVE now (stage E): its own plan is its
   *  history, and its Status and Due are the initiative's — its stage,
   *  and the end its last stage is planned for. */
  const stageOf = (i: Initiative) => i.snapshot.stages.find((x) => x.id === i.stageId);
  const dueOf = (i: Initiative): string => {
    if (isProblem(i)) return i.problem?.due ?? "";
    const last = i.snapshot.stages[i.snapshot.stages.length - 1];
    return last ? (i.stageTargets[last.id] ?? "").slice(0, 10) : "";
  };
  const lateOf = (i: Initiative, today: string): boolean => (isProblem(i) ? problemLate(i, today) : i.status === "active" && dueOf(i) !== "" && dueOf(i) < today);
  let backlogOpen = false;
  try {
    backlogOpen = sessionStorage.getItem(foldKey) === "1";
  } catch {
    /* no session storage: folded */
  }
  let dragging = "";
  /** The actions under the listed problems, by id — for "2 of 3 done". */
  let actionsById = new Map<string, ActionState>();
  const pic = saver(opts);
  /** The picture's mark as this meeting last held it: a reading that
   *  changes nothing saves nothing. */
  let savedDoc = opts.outputJson;

  const load = async () => {
    const [{ getBoard, teamsOnShift }, { listProblems }, { improvementSettingsJson, siteCompanies }, { siteProblemOrder }] = await Promise.all([import("../store/boards"), import("../store/initiatives"), import("../store/config"), import("../store/problemOrder")]);
    const [board, list, impRaw, companies] = await Promise.all([getBoard(opts.boardId).catch(() => null), listProblems(), improvementSettingsJson().catch(() => ""), siteCompanies().catch(() => ({}) as Record<string, string>)]);
    // the board's own organisation: its meeting settings say it down to
    // its team; an older board's row knows site and department only
    const at = board ? parseMeetingInfo(board.occurrenceSettingsRaw)?.org : undefined;
    const site = at?.site || board?.site || "";
    const here = site === "" ? null : orgRef(companies[site] ?? "", site, at?.department ?? board?.department ?? "", at?.area ?? board?.area ?? "", at?.team ?? board?.team ?? "");
    const order = here ? await siteProblemOrder(here.site).catch(() => ({}) as Record<string, OrgProblemOrder>) : {};
    // a board several teams share: a problem raised in an occurrence
    // carries the team on shift — the one team on its place, or, where
    // two hold it, the raiser's own (piece 1 walk, item 7)
    let shift: OrgRef | undefined;
    if (here && board && here.team === "" && opts.instanceWhen !== "") {
      const on = await teamsOnShift(board, opts.instanceWhen).catch(() => ({ place: "", teams: [] }));
      let pick = on.teams.length === 1 ? on.teams[0] : undefined;
      if (on.teams.length > 1) {
        const { teamMembers } = await import("../store/people");
        const seat = (await teamMembers().catch(() => new Map())).get(opts.viewer.whoId) as { site: string; department: string; area: string; team: string } | undefined;
        pick = seat && seat.site === here.site ? on.teams.find((t) => t.department === seat.department && t.area === seat.area && t.team.toLowerCase() === seat.team.toLowerCase()) : undefined;
      }
      if (pick) shift = orgRef(here.company, here.site, pick.department, pick.area, pick.team);
    }
    if (dead) return;
    org = here;
    raisedAt = shift;
    all = list;
    categories = categoriesOf(parseImprovementSettings(impRaw).problemCategories);
    const open = org ? problemsOf(all, org).filter((v) => problemOpen(v.i)).sort((a, b) => (a.i.problem?.no ?? 0) - (b.i.problem?.no ?? 0)) : [];
    const arranged = arrange(open.map((v) => ({ id: v.i.id, v })), org ? order[orgKey(org)] : undefined);
    stored = { working: arranged.working.map((x) => x.v), backlog: arranged.backlog.map((x) => x.v) };
    full = withHeld(stored, held);
    paint();
    takePicture();
    // the tallies arrive after the list: one read for every action
    // under the problems shown, and the list never waits for it
    const ids = open.flatMap((v) => (v.i.problem?.actions ?? []).map((r) => r.id));
    if (ids.length === 0) {
      actionsById = new Map();
      return;
    }
    const { actionsByIds } = await import("../store/actions");
    const got = await actionsByIds(ids).catch(() => null);
    if (dead || got === null) return;
    actionsById = new Map(got.map((a) => [a.id, { id: a.id, status: a.status }]));
    paint();
  };
  const reload = () => void load().catch(() => undefined);
  /** A change made from THIS card: it reads again, and so does any other
   *  Problems card on the page (one problem is seen from several lists —
   *  its owner's, the level it is flagged to, whoever raised it). */
  const me = {};
  const changed = () => {
    reload();
    window.dispatchEvent(new CustomEvent(PROBLEMS_CHANGED, { detail: me }));
  };
  const onOthers = (e: Event) => {
    if ((e as CustomEvent).detail !== me) reload();
  };
  window.addEventListener(PROBLEMS_CHANGED, onOthers);

  const shownIds = () => ({ working: stored.working.map((v) => v.i.id), backlog: stored.backlog.map((v) => v.i.id) });
  const visible = (list: ProblemView[]): ProblemView[] => (org && filtersSet(filters) ? list.filter((v) => passesFilters(v, filters, org as OrgRef)) : list);

  /** Apply a new order: shown at once, then saved. A save that fails
   *  reads the list again, so the screen never keeps an order the site
   *  does not hold. */
  const reorder = (next: OrgProblemOrder) => {
    if (!org) return;
    const by = new Map([...stored.working, ...stored.backlog].map((v) => [v.i.id, v]));
    stored = { working: next.order.flatMap((id) => (by.has(id) ? [by.get(id) as ProblemView] : [])), backlog: next.backlog.flatMap((id) => (by.has(id) ? [by.get(id) as ProblemView] : [])) };
    full = withHeld(stored, held);
    wrap.classList.remove("app-pb-dragon");
    paint();
    takePicture();
    const at = org;
    void import("../store/problemOrder").then((m) => m.saveOrgProblemOrder(at.site, orgKey(at), next)).catch(reload);
  };

  const open = (i?: Initiative) => {
    if (!org) return;
    // an initiative now: its row opens its BOARD, where the work is run
    if (i && !isProblem(i) && i.boardId !== "") {
      const boardId = i.boardId;
      void Promise.all([import("../links"), import("../improvement/boardOrigin")]).then(([l, b]) => {
        b.rememberBoardOrigin(window.location.hash);
        window.location.hash = l.boardHash(boardId);
      });
      return;
    }
    const at = org;
    void import("./problemDialog").then((m) =>
      m.openProblemDialog({ problem: i, org: at, raisedAt: i ? undefined : raisedAt, categories, people: opts.people.map((p) => ({ whoId: p.whoId, who: p.who })), actor: opts.viewer, canEdit, actionHome: opts.instanceKey, onChanged: changed })
    );
  };

  /** The picture, for the tile and a closed meeting: saved with the
   *  card's document only when it differs from the one this meeting
   *  holds, so opening the card writes nothing. */
  const takePicture = () => {
    if (!org) return;
    const today = todayIso();
    const working = visible(full.working);
    const backlog = visible(full.backlog);
    const svg = problemsSnapshotSvg({
      org: orgName(org),
      open: working.length + backlog.length,
      late: [...working, ...backlog].filter((v) => lateOf(v.i, today)).length,
      flagged: [...working, ...backlog].filter((v) => v.i.problem?.flag).length,
      backlog: backlog.length,
      rows: working.slice(0, SNAPSHOT_PROBLEMS).map((v) => ({ no: problemNo(v.i.problem?.no ?? 0), issue: v.i.title, who: (v.i.roles.owner ?? [])[0]?.who ?? "", due: shortDay(dueOf(v.i)), pdca: isProblem(v.i) ? (v.i.problem?.pdca ?? "plan") : ((stageOf(v.i)?.pdca as ActionPdca | undefined) ?? "plan"), late: lateOf(v.i, today), flagged: v.i.problem?.flag !== null && v.i.problem?.flag !== undefined })),
    });
    pic.onSnapshot(svg);
    if (!canEdit) return;
    const doc = JSON.stringify({ problemsPicture: pictureMark(svg), of: opts.instanceWhen });
    if (doc === savedDoc) return;
    savedDoc = doc;
    pic.save(doc);
  };

  // ---- one problem, as a row of columns or as a block ----------------------
  const marks = (v: ProblemView): HTMLElement[] => {
    if (!org) return [];
    const out: HTMLElement[] = [];
    // "with <whom>" already names the team that has it
    const team = v.why === "raised" ? "" : teamMark(v.i, org);
    if (team !== "") out.push(el("span", "app-pb-mark", team));
    const place = placeMark(v, org);
    if (place) out.push(el("span", "app-pb-mark", `${place.kind} ${orgName(place.org)}`));
    if (!isProblem(v.i)) out.push(el("span", "app-pb-mark", "initiative"));
    return out;
  };
  const statusCell = (v: ProblemView, cls: string): HTMLElement => {
    const st = el("span", cls);
    if (!isProblem(v.i)) {
      // an initiative now: the stage it is in
      const stage = stageOf(v.i);
      const p = stage && (ACTION_PDCA as string[]).includes(stage.pdca) ? (stage.pdca as ActionPdca) : null;
      if (p) st.appendChild(pdcaDisc(p, 14));
      st.appendChild(el("span", undefined, stage?.name ?? "Initiative"));
      return st;
    }
    const pdca = v.i.problem?.pdca ?? "plan";
    st.append(pdcaDisc(pdca, 14), el("span", undefined, PDCA_LABELS[pdca]));
    return st;
  };
  const moreMenu = (v: ProblemView, list: "working" | "backlog"): HTMLButtonElement => {
    const b = el("button", "app-link app-pb-more", "⋮") as HTMLButtonElement;
    b.type = "button";
    b.title = "Move this problem";
    b.setAttribute("aria-label", `Move ${problemNo(v.i.problem?.no ?? 0)}`);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      // on hold: it stands in the backlog until its status says otherwise
      if (held(v)) {
        openMenu(b, [{ label: "On hold — change its status to bring it back", disabled: true, run: () => undefined }], { align: "right" });
        return;
      }
      const ids = shownIds();
      // the rows as shown: filters and problems on hold leave gaps
      const shown = visible(list === "working" ? full.working : full.backlog).filter((x) => !held(x)).map((x) => x.i.id);
      const go = (move: "up" | "down" | "top") => {
        const before = beforeFor(shown, v.i.id, move);
        return { label: move === "up" ? "Move up" : move === "down" ? "Move down" : "Move to the top", disabled: before === undefined, run: () => reorder(moveProblem(ids, v.i.id, { list, before: before ?? null })) };
      };
      openMenu(
        b,
        [
          go("up"),
          go("down"),
          go("top"),
          { sep: true },
          list === "working"
            ? { label: "Move to the backlog", run: () => reorder(moveProblem(ids, v.i.id, { list: "backlog", before: null })) }
            : { label: "Bring back from the backlog", run: () => reorder(moveProblem(ids, v.i.id, { list: "working", before: null })) },
        ],
        { align: "right" }
      );
    });
    return b;
  };
  /** A row or a block takes a drop BEFORE itself; it is dragged by
   *  itself. Touch has no drag: the ⋮ menu is the same moves. */
  const wireDrag = (node: HTMLElement, v: ProblemView, list: "working" | "backlog") => {
    if (!canEdit) return;
    // a problem on hold is not dragged — its status keeps it in the backlog
    if (!held(v)) node.draggable = true;
    node.addEventListener("dragstart", (e) => {
      dragging = v.i.id;
      node.classList.add("app-pb-dragging");
      // the Backlog line says it takes a drop, while something is carried
      wrap.classList.add("app-pb-dragon");
      e.dataTransfer?.setData("text/plain", v.i.id);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    });
    node.addEventListener("dragend", () => {
      dragging = "";
      node.classList.remove("app-pb-dragging");
      wrap.classList.remove("app-pb-dragon");
      for (const x of wrap.querySelectorAll(".app-pb-dropbefore, .app-pb-dropinto")) x.classList.remove("app-pb-dropbefore", "app-pb-dropinto");
    });
    node.addEventListener("dragover", (e) => {
      if (dragging === "" || dragging === v.i.id) return;
      e.preventDefault();
      node.classList.add("app-pb-dropbefore");
    });
    node.addEventListener("dragleave", () => node.classList.remove("app-pb-dropbefore"));
    node.addEventListener("drop", (e) => {
      if (dragging === "" || dragging === v.i.id) return;
      e.preventDefault();
      const id = dragging;
      dragging = "";
      reorder(moveProblem(shownIds(), id, { list, before: v.i.id }));
    });
  };
  /** A strip that takes a drop at the END of a list. */
  const dropZone = (node: HTMLElement, list: "working" | "backlog") => {
    if (!canEdit) return;
    node.addEventListener("dragover", (e) => {
      if (dragging === "") return;
      e.preventDefault();
      node.classList.add("app-pb-dropinto");
    });
    node.addEventListener("dragleave", () => node.classList.remove("app-pb-dropinto"));
    node.addEventListener("drop", (e) => {
      if (dragging === "") return;
      e.preventDefault();
      const id = dragging;
      dragging = "";
      reorder(moveProblem(shownIds(), id, { list, before: null }));
    });
  };
  const openOn = (node: HTMLElement, v: ProblemView) => {
    node.tabIndex = 0;
    node.addEventListener("click", () => open(v.i));
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target === node) open(v.i);
    });
  };
  const words = (text: string): HTMLElement => {
    const d = el("div", "app-pb-words", text);
    if (text !== "") d.title = text;
    return d;
  };
  /** Who owns it. One that was passed on to this organisation with
   *  nobody named reads "No owner yet", in amber (walk item 5). */
  const whoCell = (v: ProblemView): HTMLElement | string => {
    const owner = (v.i.roles.owner ?? [])[0]?.who ?? "";
    if (owner !== "") return owner;
    return v.why === "own" && (v.i.problem?.passedBy.length ?? 0) > 0 ? el("span", "app-pb-noowner", "No owner yet") : "—";
  };
  /** The ⚑ column: whose flag it is and whether it is acknowledged —
   *  and, on the level it was flagged to, the one tap that does so. */
  const flagCell = (v: ProblemView): HTMLElement[] => {
    if (!org) return [];
    const f = flagWords(v.i, org);
    if (!f) return [];
    const mark = el("div", "app-pb-flag", `⚑ ${f.text}`);
    mark.title = f.title;
    const out: HTMLElement[] = [mark];
    if (f.canAck && canEdit) {
      const b = el("button", "app-btn app-pb-ackbtn", "Acknowledge") as HTMLButtonElement;
      b.type = "button";
      b.title = `Say ${orgName(org)} has seen it`;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        b.disabled = true;
        const at = orgKey(org as OrgRef);
        void import("../store/problems").then((m) => m.acknowledgeFlag(v.i, at, opts.viewer)).then(changed, changed);
      });
      out.push(b);
    } else if (f.ack !== "") out.push(el("div", "app-pb-flagack", f.ack));
    else out.push(el("div", "app-pb-flagack", "not yet acknowledged"));
    return out;
  };
  /** A part's words, and "2 of 3 done" for the actions under it. */
  const plan = (v: ProblemView, part: "containment" | "countermeasure"): HTMLElement[] => {
    const p = v.i.problem;
    if (!p) return [];
    const out = [words(part === "containment" ? p.containment : p.countermeasure)];
    const t = partTally(p.actions, part, actionsById);
    if (t.of > 0) out.push(el("div", "app-pb-tally" + (t.done === t.of ? " app-pb-tally-all" : ""), t.text));
    return out;
  };
  const updatesCell = (v: ProblemView): HTMLElement => {
    const p = v.i.problem;
    const box = el("div", "app-pb-upd");
    if (!p || p.updates === 0 || !p.lastUpdate) return box;
    const line = words(p.lastUpdate.text);
    box.append(line, el("div", "app-pb-updmeta", `${shortDay(localDay(p.lastUpdate.at))}${p.updates > 1 ? ` · ${p.updates} updates` : ""}`));
    return box;
  };

  const row = (v: ProblemView, list: "working" | "backlog", today: string): HTMLElement => {
    const i = v.i;
    const p = i.problem;
    const tr = el("tr", "app-pb-row");
    if (!p) return tr;
    const td = (cls: string | undefined, ...kids: (HTMLElement | string)[]): HTMLElement => {
      const c = el("td", cls);
      c.append(...kids);
      tr.appendChild(c);
      return c;
    };
    td("app-pb-no", problemNo(p.no));
    td("app-pb-date", shortDay(p.raisedOn));
    td("app-pb-catcell", categoryLabel(categories, p.category));
    const issue = td("app-pb-issue", el("span", undefined, i.title));
    issue.append(...marks(v));
    td("app-pb-plan", ...plan(v, "containment"));
    td("app-pb-plan", ...plan(v, "countermeasure"));
    td("app-pb-who", whoCell(v));
    td("app-pb-due" + (lateOf(i, today) ? " app-pb-late" : ""), dueOf(i) !== "" ? shortDay(dueOf(i)) : "—");
    td("app-pb-status", statusCell(v, "app-pb-statusin"));
    td("app-pb-updcell", updatesCell(v));
    td("app-pb-flagcell", ...flagCell(v));
    const tools = td("app-pb-tools");
    if (canEdit) tools.appendChild(moreMenu(v, list));
    openOn(tr, v);
    wireDrag(tr, v, list);
    return tr;
  };
  const block = (v: ProblemView, list: "working" | "backlog", today: string): HTMLElement => {
    const i = v.i;
    const p = i.problem;
    const b = el("div", "app-pb-block");
    if (!p) return b;
    const top = el("div", "app-pb-blocktop");
    const title = el("div", "app-pb-blocktitle");
    title.append(el("span", "app-pb-no", problemNo(p.no)), el("span", "app-pb-issue", i.title));
    top.appendChild(title);
    if (canEdit) top.appendChild(moreMenu(v, list));
    const meta = el("div", "app-pb-blockmeta");
    meta.append(el("span", undefined, categoryLabel(categories, p.category)), el("span", undefined, (i.roles.owner ?? [])[0]?.who ?? "No owner"));
    const fw = org ? flagWords(i, org) : null;
    if (fw) meta.appendChild(el("span", "app-pb-flag", `⚑ ${fw.text}${fw.ack !== "" ? `, ${fw.ack}` : ""}`));
    if (dueOf(i) !== "") meta.appendChild(el("span", lateOf(i, today) ? "app-pb-late" : undefined, `due ${shortDay(dueOf(i))}`));
    meta.appendChild(statusCell(v, "app-pb-statusin"));
    // every action under it, in one count
    const tc = partTally(p.actions, "containment", actionsById);
    const tm = partTally(p.actions, "countermeasure", actionsById);
    if (tc.of + tm.of > 0) meta.appendChild(el("span", "app-pb-tally", `${tc.done + tm.done} of ${tc.of + tm.of} actions done`));
    b.append(top, meta);
    const ms = marks(v);
    if (ms.length > 0) {
      const line = el("div", "app-pb-blockmarks");
      line.append(...ms);
      b.appendChild(line);
    }
    openOn(b, v);
    wireDrag(b, v, list);
    return b;
  };
  const HEADS = ["#", "Date", "Category", "Issue", "Containment", "Countermeasure", "Who", "Due", "Status", "Updates", "⚑", ""];
  const foldButton = (count: number): HTMLButtonElement => {
    const fold = el("button", "app-link app-pb-fold", `${backlogOpen ? "▾" : "▸"} Backlog · ${count}`) as HTMLButtonElement;
    fold.type = "button";
    fold.title = "Open problems that are not being worked this week";
    fold.setAttribute("aria-expanded", backlogOpen ? "true" : "false");
    // shown only while a problem is being dragged
    fold.appendChild(el("span", "app-pb-drophint", "Drop here to move it to the backlog"));
    fold.addEventListener("click", () => {
      backlogOpen = !backlogOpen;
      try {
        sessionStorage.setItem(foldKey, backlogOpen ? "1" : "0");
      } catch {
        /* not remembered */
      }
      paint();
    });
    return fold;
  };
  /** The two lists as ONE table, so the backlog's columns stand under
   *  the working list's: its rows, a strip that takes a drop at the end,
   *  the Backlog fold, then the backlog's rows. */
  const asTable = (working: ProblemView[], backlog: ProblemView[], showFold: boolean, empty: string, today: string): HTMLElement => {
    const table = el("table", "app-pb-table");
    const head = el("tr");
    for (const h of HEADS) head.appendChild(el("th", undefined, h));
    const thead = el("thead");
    thead.appendChild(head);
    table.appendChild(thead);
    const span = (cls: string, kid?: HTMLElement): { tr: HTMLElement; td: HTMLElement } => {
      const tr = el("tr", cls);
      const td = el("td") as HTMLTableCellElement;
      td.colSpan = HEADS.length;
      if (kid) td.appendChild(kid);
      tr.appendChild(td);
      return { tr, td };
    };
    const body = el("tbody");
    for (const v of working) body.appendChild(row(v, "working", today));
    if (working.length === 0) body.appendChild(span("app-pb-emptyrow", el("div", "app-cp-muted app-pb-empty", empty)).tr);
    // the end of the working list takes a drop too
    if (canEdit) {
      const end = span("app-pb-dropend");
      dropZone(end.td, "working");
      body.appendChild(end.tr);
    }
    table.appendChild(body);
    if (showFold) {
      const fold = foldButton(backlog.length);
      const fr = span("app-pb-foldrow", fold);
      dropZone(fr.td, "backlog");
      const fb = el("tbody");
      fb.appendChild(fr.tr);
      table.appendChild(fb);
      if (backlogOpen && backlog.length > 0) {
        const bb = el("tbody", "app-pb-backlog");
        for (const v of backlog) bb.appendChild(row(v, "backlog", today));
        table.appendChild(bb);
      }
    }
    return table;
  };
  const asBlocks = (working: ProblemView[], backlog: ProblemView[], showFold: boolean, empty: string, today: string): HTMLElement => {
    const box = el("div", "app-pb-blocks");
    for (const v of working) box.appendChild(block(v, "working", today));
    if (working.length === 0) box.appendChild(el("div", "app-cp-muted app-pb-empty", empty));
    if (canEdit && working.length > 0) {
      const end = el("div", "app-pb-dropend");
      dropZone(end, "working");
      box.appendChild(end);
    }
    if (showFold) {
      const fold = foldButton(backlog.length);
      dropZone(fold, "backlog");
      box.appendChild(fold);
      if (backlogOpen) for (const v of backlog) {
        const b = block(v, "backlog", today);
        b.classList.add("app-pb-backlog");
        box.appendChild(b);
      }
    }
    return box;
  };

  const paint = () => {
    clear(wrap);
    wrap.classList.toggle("app-pb-narrow", narrow);
    if (!org) {
      wrap.appendChild(el("div", "app-cp-muted app-pb-empty", "This card lists an organisation’s problems — it needs a board that belongs to one."));
      return;
    }
    const today = todayIso();
    const working = visible(full.working);
    const backlog = visible(full.backlog);
    const late = [...working, ...backlog].filter((v) => lateOf(v.i, today)).length;
    const bar = el("div", "app-pb-bar");
    const count = el("span", "app-pb-count", `${orgName(org)} · ${working.length + backlog.length} open`);
    if (late > 0) count.appendChild(el("span", "app-pb-late", ` · ${late} late`));
    const flagged = [...working, ...backlog].filter((v) => v.i.problem?.flag).length;
    if (flagged > 0) count.appendChild(el("span", "app-pb-flagcount", ` · ⚑ ${flagged}`));
    if (filtersSet(filters)) {
      const f = el("span", "app-pb-mark", "filtered");
      f.title = "This card is set to show some of the organisation’s problems. Its filters are in the card’s settings.";
      count.appendChild(f);
    }
    bar.appendChild(count);
    const tools = el("div", "app-pb-bartools");
    const past = el("button", "app-link", "Past problems") as HTMLButtonElement;
    past.type = "button";
    past.addEventListener("click", () => {
      if (!org) return;
      const at = org;
      void import("./pastProblems").then((m) => m.openPastProblems({ org: at, categories, people: opts.people.map((p) => ({ whoId: p.whoId, who: p.who })), actor: opts.viewer, canEdit, actionHome: opts.instanceKey, onChanged: changed }));
    });
    tools.appendChild(past);
    if (canEdit) {
      const add = el("button", "app-btn app-btn-primary", "＋ Problem") as HTMLButtonElement;
      add.type = "button";
      if (raisedAt) add.title = `Raised on ${raisedAt.team}’s shift`;
      add.addEventListener("click", () => open());
      tools.appendChild(add);
    }
    bar.appendChild(tools);
    wrap.appendChild(bar);

    const empty = backlog.length > 0 ? "Nothing is being worked. The backlog holds the rest." : filtersSet(filters) && full.working.length + full.backlog.length > 0 ? "No open problems match this card’s filters." : "No open problems.";
    // the backlog: open, and not being worked this week. Shown once it
    // holds something, and always to someone who can put something in it
    const showFold = backlog.length > 0 || (canEdit && working.length > 0);
    const scroll = el("div", "app-pb-scroll");
    if (working.length === 0 && !showFold) scroll.appendChild(el("div", "app-cp-muted app-pb-empty", empty));
    else scroll.appendChild((narrow ? asBlocks : asTable)(working, backlog, showFold, empty, today));
    wrap.appendChild(scroll);
    fit();
  };
  /** The table is kept only where its columns fit: MEASURED, as it is
   *  drawn and as the card is resized. Where they do not, the card notes
   *  the width it needs and draws blocks until it has it. */
  const fit = () => {
    const scroll = wrap.querySelector<HTMLElement>(".app-pb-scroll");
    if (narrow || !scroll || scroll.clientWidth === 0 || scroll.scrollWidth <= scroll.clientWidth + 1) return;
    tableNeeds = wrap.clientWidth + (scroll.scrollWidth - scroll.clientWidth);
    narrow = true;
    paint();
  };

  // a block a problem where the CARD is narrow — its own width, watched
  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const w = wrap.clientWidth;
          const next = w > 0 && w < Math.max(FLOOR_PX, tableNeeds);
          if (next === narrow) {
            // still a table: does it still fit at this width?
            if (org) fit();
            return;
          }
          narrow = next;
          if (org) paint();
        })
      : null;
  ro?.observe(wrap);

  // an action under a problem was changed somewhere: the tallies follow
  window.addEventListener("ltk-actions-changed", reload);

  void load().catch((err) => {
    clear(wrap);
    wrap.appendChild(el("div", "app-board-note", `Problems could not load: ${err instanceof Error ? err.message : String(err)}`));
  });
  return () => {
    dead = true;
    window.removeEventListener("ltk-actions-changed", reload);
    window.removeEventListener(PROBLEMS_CHANGED, onOthers);
    ro?.disconnect();
    wrap.remove();
  };
}
