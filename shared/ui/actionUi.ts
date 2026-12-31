// Shared action UI: the form (what / who / due), the list row with a
// complete/not-complete circle, and the raise/edit dialog. Every
// action-capable control uses these, so raising, editing, completing and
// cancelling an action looks and behaves identically toolkit-wide.
//
// Conventions carried here: one assignee or several (several = ONE shared
// action with a part each, 2026-11-17); actions are never hard-deleted (the danger button cancels); Done/Due/
// Overdue are capitalised; circle colours are set inline (Safari rule).

import { placePopup } from "./placePopup";
import { restoreTick, tickStateOf, type TickState } from "../schema/actions";
import { ActionComment, ActionPdca, ACTION_PDCA, alignPdca, commentAudience, toldLine, reopenAction, assigneesLabel, signedOffWords, canEditComment, cleanSupporters, COMMENT_EDIT_HOURS, duplicateAction, editComment, holdOpenUntilAllParts, isOverdue, isShared, LtkAction, partsOutstanding, tickPart, MAX_ASSIGNEES, mergeAssignees, newAction, newComment, partsLabel, partsTitle, settleFromParts, Supporter, supportLabel, PDCA_LABELS, PDCA_QUARTERS, pdcaOf } from "../schema/actions";
import { ActionLink, applyLink, boardOnlyTarget, currentLink, isCardKeyed, linkChanges, linkLabel, LinkTarget, searchLinkTargets } from "../schema/actionLinks";
import { ACTION_MOVED_EVENT, ACTION_SAVED_EVENT, actionAttachments, ActionProblemMark, actionProblemRoad, actionCommentTeller, actionDirectory, ActionDirectoryRoad, ActionLinkContext, actionLinkProvider, actionMessenger, actionTeam, ActionTeamRoad, actionViewer, endorsementFor } from "./actionLinkProvider";
import { dueMove, dueMoves, isLaterMove, reasonChoices, recordDueMove, slipCount } from "../schema/reschedule";
import { currentRescheduleSettings, rescheduleFields } from "./reschedulePrompt";
import { nextMeetingDay } from "./actionLinkProvider";
import { isoDate } from "../schema/buckets";
import { newId } from "../schema/id";
import { applyEndorsementRule, awaitingEndorsement, endorse, sendBack } from "../schema/actionEndorsement";
import { Person, splitWho } from "../schema/people";
import { textOn } from "../tokens";
import { el, onEscape } from "./dom";
// help callouts (docs/help-callouts-plan-2026-12-17.md): a piece drawn on
// many screens names its own parts under "shared." — docs/help/shared.md
import { helpName, helpPopup } from "./helpName";
import { personTypeAhead } from "./personTypeAhead";
import {
  checkItem,
  checklist,
  fieldRow,
  openDialog,
  sectionLabel,
  textArea,
  textInput,
  selectInput,
} from "./dialog";
import type { DialogHandle } from "./dialog";
import { closeAllQuestion, closeParts, handPressed, leaveClosing, newClosingParts } from "./closingParts";

import { emailLike, findPeople, findWho, matchesWho } from "../schema/personMatch";
export interface ActionForm {
  el: HTMLElement;
  focus: () => void;
  hasContent: () => boolean;
  /** The due date as the form holds it now (yyyy-mm-dd, "" = none). */
  due: () => string;
  setDue: (day: string) => void;
  /** The Start / Due row — the dialog sets its two flags beside the dates. */
  dates: HTMLElement;
  apply: (action: LtkAction) => void;
  /** Parts still to do as the form stands — more than 0 on a shared
   *  action someone has not finished: Closed asks before it does them. */
  outstanding: () => number;
  /** Closed is chosen (true): every outstanding part is done and a
   *  person ticked from now on arrives done. Left (false): what closing
   *  did is put back (closingParts.ts). */
  closing: (on: boolean) => void;
  /** Nobody has a part on record yet: the action is being raised. */
  fresh: () => boolean;
  /** How many people are picked. */
  pickedCount: () => number;
  /** The people or their parts changed. */
  onPeople: (listener: () => void) => void;
  /** Is everything an action needs filled in? When not, the fields that
   *  are missing are marked, the first takes the focus and `missingLine`
   *  names them. A NEW action needs what, who and when (Ben,
   *  2026-11-18); an existing one only keeps some words — its Action,
   *  or failing that the `issue` the host passes. */
  checkRequired: (opts?: { issue?: string; verb?: string }) => boolean;
  /** "Required before Add: Who, Due" — empty while nothing is missing.
   *  It sits at the foot of the form, for a host whose own button cannot
   *  be held back (an action raised inside another card's dialog). */
  missingLine: HTMLElement;
  /** What is still missing, by label, without marking anything — the
   *  action dialog keeps its Raise / Save button disabled on it. */
  missing: (opts?: { issue?: string }) => string[];
  /** Something a requirement reads has changed (the action's words, its
   *  people, its due date). */
  onRequiredChange: (listener: () => void) => void;
}

/** One row of a people search's list. */
interface PeopleOption {
  label: string;
  sub: string;
  run: () => void;
}

/**
 * THE people search of the action dialog (2026-11-18): Who and Support
 * are the same box. One list opens under it as you type — the people of
 * the app first (`local` decides which and what a pick does), then,
 * where the host offers it (admins), the directory, searched by itself
 * after a short pause; a directory pick adds the person to the app.
 * ↑ ↓ move, Enter picks (never the dialog's Save), Escape closes.
 * Until then Support searched the app's people only, so a name Who
 * found in the directory was "not found" one row down (Sue, 2026-11-17).
 */
function peopleSearchBox(opts: {
  placeholder: string;
  label: string;
  /** The app's people matching the lower-cased query, best first. */
  local: (ql: string) => PeopleOption[];
  /** Ids the app already knows: directory hits among them are not offered. */
  known: () => Set<string>;
  /** A directory person, now added to the app. */
  onAdded: (person: { whoId: string; who: string }) => void;
  /** After any pick (the box is already cleared and closed). */
  onPicked: () => void;
}): { el: HTMLElement; input: HTMLInputElement; setRoad: (r: ActionDirectoryRoad | null) => void } {
  const query = textInput("", { placeholder: opts.placeholder });
  query.setAttribute("aria-label", opts.label);
  query.setAttribute("role", "combobox");
  query.setAttribute("aria-autocomplete", "list");
  query.autocomplete = "off";
  const pop = el("div", "ltk-who-pop");
  pop.setAttribute("role", "listbox");
  pop.style.display = "none";
  const box = el("div", "ltk-who-box");
  box.append(query, pop);
  let road: ActionDirectoryRoad | null = null;
  let dir: { q: string; state: "idle" | "busy" | "done" | "failed"; hits: { objectId: string; displayName: string; mail: string }[] } = { q: "", state: "idle", hits: [] };
  let dirSeq = 0;
  let dirTimer: ReturnType<typeof setTimeout> | null = null;
  let active = 0;
  let options: { el: HTMLButtonElement; run: () => void }[] = [];
  const DIR_MIN = 3;
  const close = () => {
    pop.style.display = "none";
    query.setAttribute("aria-expanded", "false");
    options = [];
  };
  // a pick ADDS; the box clears
  const selectOnly = (pick: () => void) => {
    pick();
    query.value = "";
    close();
    opts.onPicked();
  };
  const paintActive = () => {
    options.forEach((o, n) => {
      o.el.classList.toggle("ltk-who-opt-on", n === active);
      o.el.setAttribute("aria-selected", String(n === active));
    });
    options[active]?.el.scrollIntoView({ block: "nearest" });
  };
  const option = (label: string, sub: string, run: () => void): HTMLButtonElement => {
    const b = el("button", "ltk-who-opt") as HTMLButtonElement;
    b.type = "button";
    b.setAttribute("role", "option");
    b.appendChild(el("span", "ltk-who-opt-name", label));
    if (sub !== "") b.appendChild(el("span", "ltk-who-opt-sub", sub));
    // mousedown, not click: the box keeps its focus and the list its place
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", run);
    options.push({ el: b, run });
    return b;
  };
  const render = () => {
    while (pop.firstChild) pop.removeChild(pop.firstChild);
    options = [];
    const q = query.value.trim();
    if (q === "") return close();
    const found = opts.local(q.toLowerCase());
    for (const o of found) pop.appendChild(option(o.label, o.sub, () => selectOnly(o.run)));
    if (road !== null) {
      if (q.length < DIR_MIN) {
        if (found.length === 0) pop.appendChild(el("div", "ltk-who-pop-note", `Keep typing to search the directory (${DIR_MIN} letters).`));
      } else if (dir.q === q && dir.state === "done") {
        const known = opts.known();
        const fresh = dir.hits.filter((h) => !known.has(h.objectId)).slice(0, 8);
        if (fresh.length > 0) pop.appendChild(el("div", "ltk-who-pop-h", "In the directory — adds them to the app"));
        for (const h of fresh) {
          const b = option(h.displayName, h.mail, () => {
            b.disabled = true;
            b.firstElementChild!.textContent = `Adding ${h.displayName}…`;
            void road!.add(h).then(
              (added) => selectOnly(() => opts.onAdded({ whoId: added.whoId, who: added.who })),
              (err) => {
                b.disabled = false;
                b.firstElementChild!.textContent = h.displayName;
                const sub = b.querySelector(".ltk-who-opt-sub") ?? b.appendChild(el("span", "ltk-who-opt-sub", ""));
                sub.textContent = err instanceof Error ? err.message : "Could not add them";
                sub.classList.add("ltk-who-opt-err");
              }
            );
          });
          pop.appendChild(b);
        }
        if (fresh.length === 0 && found.length === 0) pop.appendChild(el("div", "ltk-who-pop-note", "No one matches, in the app or the directory."));
      } else if (dir.q === q && dir.state === "failed") {
        pop.appendChild(el("div", "ltk-who-pop-note", "The directory search failed. Check the connection and type again."));
      } else {
        pop.appendChild(el("div", "ltk-who-pop-note", "Searching the directory…"));
      }
    } else if (found.length === 0) {
      pop.appendChild(el("div", "ltk-who-pop-note", "No one matches."));
    }
    active = Math.min(active, Math.max(0, options.length - 1));
    pop.style.display = "";
    query.setAttribute("aria-expanded", "true");
    paintActive();
  };
  const searchDirectory = () => {
    if (dirTimer !== null) clearTimeout(dirTimer);
    const q = query.value.trim();
    if (road === null || q.length < DIR_MIN) return;
    if (dir.q === q && dir.state !== "idle") return;
    dir = { q, state: "busy", hits: [] };
    // a pause in the typing, then ONE call for what is in the box
    dirTimer = setTimeout(() => {
      const seq = ++dirSeq;
      void road!.search(q).then(
        (hits) => {
          if (seq !== dirSeq) return;
          dir = { q, state: "done", hits };
          if (query.value.trim() === q) render();
        },
        () => {
          if (seq !== dirSeq) return;
          dir = { q, state: "failed", hits: [] };
          if (query.value.trim() === q) render();
        }
      );
    }, 350);
  };
  query.addEventListener("input", () => {
    active = 0;
    searchDirectory();
    render();
  });
  query.addEventListener("focus", () => {
    if (query.value.trim() !== "") render();
  });
  query.addEventListener("blur", () => setTimeout(() => {
    if (document.activeElement !== query) close();
  }, 150));
  query.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (options.length === 0) return;
      e.preventDefault();
      active = (active + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length;
      paintActive();
    } else if (e.key === "Enter") {
      // never the dialog's Save: Enter picks the highlighted person
      e.preventDefault();
      options[active]?.run();
    }
  });
  onEscape(query, () => {
    if (pop.style.display === "none") return false;
    query.value = "";
    close();
    return true;
  });
  return {
    el: box,
    input: query,
    setRoad: (r) => {
      road = r;
    },
  };
}

/** The action fields: description, who (one person or several — a
 *  shared action, a part each), support, the dates. */
export function buildActionForm(
  people: Person[],
  initial?: LtkAction,
  /** `initial` fills a NEW action (a duplicate): nothing has a part yet. */
  fresh = false,
  /** `optional`: the form sits inside another card's entry dialog, and
   *  an action is raised only if its Action box is filled (Ben,
   *  2026-11-22). Nothing is required while that box is empty; once it
   *  has words, Who and Due are — and only then do they carry the
   *  asterisk. The Action box itself never does. */
  formOpts: { optional?: boolean } = {}
): ActionForm {
  const wrap = el("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  const desc = textArea(initial?.description ?? "", {
    placeholder: "What will be done?",
    rows: 2,
  });
  const start = textInput(initial?.start ?? "", { type: "date" });
  const due = textInput(initial?.due ?? "", { type: "date" });
  const currentWho = initial?.assignees[0];
  const initialAssignees = initial?.assignees ?? [];
  // closed when the dialog opened: closing closes every part, reopening
  // reopens every part (mergeAssignees)
  const initialClosed = initial !== undefined && (initial.status === "done" || initial.status === "verify");
  const keyOf = (p: { whoId: string; who: string }): string => (p.whoId !== "" ? p.whoId : `name:${p.who.toLowerCase()}`);
  // People assigned from OUTSIDE the grid's own people (a team cascaded
  // in one go, assignees from outside the meeting) are boxes in the same
  // grid as everyone else, marked `extra` (Ben, 2026-11-17: they were
  // pills under it, a second format for the same thing). Past
  // EXTRAS_SHOWN of them the rest fold behind "+n more" — a hundred
  // boxes would bury the form.
  /** Parts ticked or unticked here, by person (issue 10). */
  const staged = new Map<string, boolean>();
  /** Closed chosen in the dialog: the parts it did (closingParts.ts). */
  const closingState = newClosingParts();
  let refreshShared: () => void = () => undefined;
  const peopleListeners: (() => void)[] = [];

  // WHO (issue 10, 2026-11-17): tick one person or several. Several make
  // ONE shared action — each records their own part and it closes when
  // all have. (Until then the ticks were a radio group and a save kept
  // one person, dropping the rest.) One free-text name where no people
  // list is supplied. People flagged `secondary`
  // (the wider roster behind a meeting's own participants) stay off the
  // chip grid until found through the search box below it. A large
  // primary set is CAPPED (Ben, 2026-09-01: a 500-person site must not
  // become a wall of chips) — the overflow joins the search, which
  // covers everyone not already a chip. Hosts order `people` by
  // closeness (self · crew · site …), so the cap keeps the near circle.
  const split = splitWho(people);
  // a SAVED shared action lists only the people on it — the ones who
  // have to sign off (Ben, 2026-11-17: the unticked boxes of everyone
  // else in the meeting buried them). Everyone else is behind the
  // search, which still adds people.
  const savedShared = initial !== undefined && initialAssignees.length >= 2;
  /** Its people are SIGN-OFF boxes, not tick boxes (see addChip). */
  const signOff = savedShared && !fresh;
  const onAction = (person: { whoId: string; who: string }): boolean => initialAssignees.some((x) => (x.whoId !== "" && x.whoId === person.whoId) || x.who === person.who);
  const primary = savedShared ? split.upFront.filter(onAction) : split.upFront;
  const secondary = savedShared ? [...split.upFront.filter((x) => !onAction(x)), ...split.behindSearch] : split.behindSearch;
  const whoWrap = people.length > 0 ? checklist() : el("div");
  const checks: { box: HTMLInputElement; wrap: HTMLElement; person: Person; part: HTMLButtonElement; extra: boolean }[] = [];
  /** A person's PART, as a small circle on their own box (Ben,
   *  2026-11-17 — it was a second list of the same names under the
   *  first): empty = still to do, ticked = done. Shown only on a shared
   *  action that exists and is open (`paintPart`). */
  const partButton = (person: { whoId: string; who: string }): HTMLButtonElement => {
    const b = helpName("shared.actionform.who.part", el("button", "ltk-part") as HTMLButtonElement);
    b.type = "button";
    b.style.display = "none";
    b.addEventListener("click", (e) => {
      // inside the person's label: the click is the part's, not the tick's
      e.preventDefault();
      e.stopPropagation();
      // a circle pressed by hand is a statement about THAT part: closing
      // ends, and what it completed stands
      handPressed(closingState);
      staged.set(keyOf(person), !partDone(person));
      refreshShared();
    });
    return b;
  };
  let freeWho: HTMLInputElement | null = null;
  const isCurrent = (person: { whoId: string; who: string }) =>
    initialAssignees.some((x) => (x.whoId !== "" && x.whoId === person.whoId) || x.who === person.who);
  const addChip = (person: Person, checked: boolean, extra = false) => {
    if (signOff) {
      // a SAVED shared action (Ben, 2026-11-17): the box IS the person's
      // sign-off — a press anywhere on it records their part — and taking
      // them off the action is a small ✕ of its own. As a tick box, a
      // press meant for the part unticked the person instead.
      const wrap = el("div", "ltk-check ltk-check-on ltk-signoff");
      wrap.setAttribute("role", "button");
      wrap.tabIndex = 0;
      // the tick's state only (never shown): on the action until ✕
      const box = el("input") as HTMLInputElement;
      box.type = "checkbox";
      box.checked = true;
      box.hidden = true;
      const part = partButton(person);
      const x = el("button", "ltk-signoff-x", "✕") as HTMLButtonElement;
      x.type = "button";
      x.title = `Take ${person.who} off this action`;
      x.setAttribute("aria-label", x.title);
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        const at = checks.findIndex((c) => c.wrap === wrap);
        if (at >= 0) checks.splice(at, 1);
        wrap.remove();
        staged.delete(keyOf(person));
        // back behind the search, where they can be found and added again
        if (!secondary.some((y) => keyOf(y) === keyOf(person))) secondary.push(person);
        refreshShared();
      });
      const toggle = () => {
        if (!partsShown()) return;
        staged.set(keyOf(person), !partDone(person));
        refreshShared();
      };
      wrap.addEventListener("click", toggle);
      wrap.addEventListener("keydown", (e) => {
        if (e.target !== wrap || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        toggle();
      });
      wrap.append(box, part, el("span", "ltk-signoff-name", person.who), x);
      whoWrap.appendChild(wrap);
      checks.push({ box, wrap, person, part, extra });
      return;
    }
    const item = checkItem(person.who);
    // who they are on the initiative (issue 9): every box read alike,
    // and a support person offered under Who looked misplaced
    if ((person.role ?? "") !== "") item.wrap.appendChild(el("span", "ltk-who-role", person.role));
    if (checked) {
      item.box.checked = true;
      item.wrap.classList.add("ltk-check-on");
    }
    item.box.addEventListener("change", () => refreshShared());
    const part = partButton(person);
    item.wrap.appendChild(part);
    whoWrap.appendChild(item.wrap);
    checks.push({ box: item.box, wrap: item.wrap, person, part, extra });
  };
  if (people.length > 0) {
    for (const person of primary) addChip(person, isCurrent(person));
    // assignees who are not among the chips join the grid as boxes of
    // their own: one alone as before, several as the foldable extras
    const outside = initialAssignees.filter((x) => !checks.some((c) => c.box.checked && ((x.whoId !== "" && c.person.whoId === x.whoId) || c.person.who === x.who)));
    for (const x of outside) addChip({ whoId: x.whoId, who: x.who, initials: "" }, true, outside.length > 1);
  } else {
    freeWho = textInput(currentWho?.who ?? "", { placeholder: "Who" });
    whoWrap.appendChild(freeWho);
  }

  // "Search everyone…" — a type-ahead (Ben, 2026-11-16: typing, then
  // pressing "Search the directory", then picking, was clunky). One list
  // opens under the box as you type: the people of the app first — the
  // chips above included, so a name is found wherever it sits — then,
  // where the host offers it (admins), the directory, searched by itself
  // after a short pause. ↑ ↓ move, Enter picks, Escape closes.
  let whoBox: HTMLElement | null = null;
  /** Both searches of the dialog, for the one directory road. */
  const searches: { setRoad: (r: ActionDirectoryRoad | null) => void }[] = [];
  if (people.length > 0) {
    const whoSearch = peopleSearchBox({
      placeholder: "Search everyone…",
      label: "Search everyone",
      // the app's people: the chips already shown, then the wider roster
      local: (ql) => {
        const shownIds = new Set(checks.map((c) => c.person.whoId));
        const among = findPeople(ql, checks, (c) => c.person.who, (c) => emailLike(c.person.whoId)).slice(0, 6);
        const behind = findWho(ql, secondary.filter((x) => !shownIds.has(x.whoId))).slice(0, 8);
        return [
          ...among.map((c) => ({
            label: c.person.who,
            sub: c.box.checked ? "assigned" : "",
            run: () => {
              c.box.checked = true;
              c.wrap.classList.add("ltk-check-on");
            },
          })),
          ...behind.map((person) => ({ label: person.who, sub: "", run: () => addChip(person, true) })),
        ];
      },
      known: () => new Set([...checks.map((c) => c.person.whoId), ...secondary.map((x) => x.whoId)]),
      onAdded: (added) => addChip({ whoId: added.whoId, who: added.who, initials: "" }, true),
      // several people may share the action
      onPicked: () => refreshShared(),
    });
    searches.push(whoSearch);
    // the box is the FIRST cell of the people grid (Ben, 2026-11-16) —
    // "find someone" sits where the people are, the same size as one of
    // them; its list opens under it, over the grid
    const box = whoSearch.el;
    whoBox = box;
    // with nobody behind the chips and no directory, there is nothing to
    // search: the box shows only once one of the two exists
    box.style.display = secondary.length > 0 ? "" : "none";
    void actionDirectory().then((r) => {
      for (const x of searches) x.setRoad(r);
      if (r !== null) box.style.display = "";
    });
  }

  // support (issue 7, 2026-11-16): people who help without owing a part.
  // Chosen through a search, shown as removable chips — never a second
  // wall of tick boxes under the first.
  let supporters: Supporter[] = (initial?.supporters ?? []).map((x) => ({ ...x }));
  const supWrap = el("div", "ltk-sup");
  const supChips = el("div", "ltk-sup-chips");
  const supSearch = helpName("shared.actionform.support", el("div", "ltk-who-search"));
  const sameWho = (a: { whoId: string; who: string }, b: { whoId: string; who: string }) =>
    a.whoId !== "" && b.whoId !== "" ? a.whoId === b.whoId : a.who.toLowerCase() === b.who.toLowerCase();
  const paintSupport = () => {
    while (supChips.firstChild) supChips.removeChild(supChips.firstChild);
    for (const p of supporters) {
      const chip = el("span", "ltk-sup-chip", p.who);
      const x = el("button", "ltk-sup-x", "✕") as HTMLButtonElement;
      x.type = "button";
      x.title = `Remove ${p.who} from support`;
      x.setAttribute("aria-label", x.title);
      x.addEventListener("click", () => {
        supporters = supporters.filter((y) => y !== p);
        paintSupport();
      });
      chip.appendChild(x);
      supChips.appendChild(chip);
    }
    supChips.style.display = supporters.length > 0 ? "" : "none";
    layoutSupport();
  };
  const addSupporter = (p: Supporter) => {
    if (!supporters.some((y) => sameWho(y, p))) supporters = [...supporters, p];
    supSearching = false;
    paintSupport();
  };
  /** Everyone the dialog knows: the boxes in the grid (a person an admin
   *  has just added through Who among them), then the roster behind. */
  const everyone = (): Person[] => {
    const seen = new Set<string>();
    const out: Person[] = [];
    for (const person of [...checks.map((c) => c.person), ...secondary, ...people]) {
      const k = keyOf(person);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(person);
    }
    return out;
  };
  let supInput: HTMLInputElement;
  if (people.length > 0) {
    // the SAME search as Who (2026-11-18): the app's people, then the
    // directory for those who may add from it
    const supBox = peopleSearchBox({
      placeholder: "Add someone in support…",
      label: "Add someone in support",
      local: (ql) =>
        everyone()
          .filter((person) => matchesWho(ql, person) && !supporters.some((y) => sameWho(y, person)))
          .slice(0, 8)
          .map((person) => ({ label: person.who, sub: "", run: () => addSupporter({ whoId: person.whoId, who: person.who }) })),
      known: () => new Set(everyone().map((person) => person.whoId)),
      onAdded: (added) => {
        // in the app now: Who finds them too
        if (!secondary.some((y) => y.whoId === added.whoId)) secondary.push({ whoId: added.whoId, who: added.who, initials: "" });
        addSupporter({ whoId: added.whoId, who: added.who });
      },
      onPicked: () => undefined,
    });
    searches.push(supBox);
    supInput = supBox.input;
    supSearch.appendChild(supBox.el);
  } else {
    // no roster (a standalone control): a typed name stands
    const typed = textInput("", { placeholder: "Name, then Enter" });
    typed.setAttribute("aria-label", "Add someone in support");
    typed.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const name = typed.value.trim();
      if (name === "") return;
      typed.value = "";
      addSupporter({ whoId: "", who: name });
    });
    supInput = typed;
    supSearch.appendChild(typed);
  }
  // one line until it is used (2026-11-16 layout): "＋ Add support" opens
  // the search; with supporters, their chips and a "＋ Add" beside them
  const supOpen = helpName("shared.actionform.support", el("button", "ltk-sup-open", "＋ Add support") as HTMLButtonElement);
  supOpen.type = "button";
  supOpen.title = "People helping with the action. It shows among their actions under Supporting; completing it stays with whoever it is assigned to.";
  let supSearching = false;
  const supHead = el("div", "ltk-sup-head");
  const supLabel = el("span", "ltk-field-label", "Support");
  let placeSupportOpener: () => void = () => undefined;
  const layoutSupport = () => {
    placeSupportOpener();
    const any = supporters.length > 0;
    supLabel.style.display = any ? "" : "none";
    supOpen.textContent = any ? "＋ Add" : "＋ Add support";
    supOpen.style.display = supSearching ? "none" : "";
    supSearch.style.display = supSearching ? "" : "none";
  };
  supOpen.addEventListener("click", () => {
    supSearching = true;
    layoutSupport();
    supInput.focus();
  });
  supHead.append(supLabel, supChips, supOpen);
  supWrap.append(supHead, supSearch);
  paintSupport();
  layoutSupport();

  wrap.classList.add("ltk-act-form");
  // REQUIRED to raise (Ben, 2026-11-18): what, who and when — each says
  // so on its label. Raise used to do nothing, silently, when both the
  // Issue and the Action were empty, and nothing said which fields
  // counted. An action that already exists is not held to it (old
  // actions without an owner or a date must stay editable).
  const raising = initial === undefined || fresh;
  // a quiet red asterisk, no word (Ben, 2026-11-18)
  const requiredTag = (): HTMLElement => {
    const star = el("sup", "ltk-req-star", "*");
    star.title = "Required";
    star.setAttribute("aria-label", "required");
    return star;
  };
  const optional = formOpts.optional === true;
  /** The stars that show only while an optional action is being typed. */
  const lateStars: HTMLElement[] = [];
  const lateStar = (): HTMLElement => {
    const star = requiredTag();
    if (optional) {
      star.style.display = "none";
      lateStars.push(star);
    }
    return star;
  };
  const actionRow = helpName("shared.actionform.action", fieldRow("Action", desc));
  if (raising && !optional) actionRow.querySelector(".ltk-field-label")?.appendChild(requiredTag());
  wrap.appendChild(actionRow);
  // Who: a label like any other field's, then the grid — the search box
  // its first cell, the people of the meeting or initiative after it
  const whoBlock = helpName("shared.actionform.who", el("div", "ltk-who"));
  const whoLabel = el("div", "ltk-field-label", "Who");
  if (raising) whoLabel.appendChild(lateStar());
  whoBlock.appendChild(whoLabel);
  if (whoBox) whoWrap.insertBefore(helpName("shared.actionform.who.search", whoBox), whoWrap.firstChild);
  whoBlock.appendChild(whoWrap);
  wrap.appendChild(whoBlock);

  // ---- several people: the shared action (issue 10) -----------------------
  /** A part as the dialog holds it: ticked here, else as it arrived. */
  const partDone = (person: { whoId: string; who: string }): boolean => {
    const st = staged.get(keyOf(person));
    if (st !== undefined) return st;
    return initialAssignees.find((x) => (x.whoId !== "" && x.whoId === person.whoId) || x.who === person.who)?.done ?? false;
  };
  /** The same, by a person's key — for the closing rules, which work
   *  on keys (closingParts.ts). */
  const partDoneByKey = (key: string): boolean => {
    const st = staged.get(key);
    if (st !== undefined) return st;
    return initialAssignees.find((x) => keyOf(x) === key)?.done ?? false;
  };
  /** Parts are recorded on a SHARED action that exists and is still
   *  open: a new one has none yet, and Closed closes them all. */
  const partsShown = (): boolean => initial !== undefined && !fresh && !initialClosed && picked().length >= 2;
  const paintPart = (b: HTMLButtonElement, person: { whoId: string; who: string }, on: boolean): void => {
    const show = on && partsShown();
    b.style.display = show ? "" : "none";
    if (!show) return;
    const done = partDone(person);
    b.classList.toggle("ltk-part-done", done);
    b.textContent = done ? "✓" : "";
    b.setAttribute("aria-pressed", String(done));
    // a part someone else recorded says who (programme C6) — as it was
    // SAVED: a press made in this dialog is not on record until Save
    const saved = staged.get(keyOf(person)) === undefined ? initialAssignees.find((x) => (x.whoId !== "" && x.whoId === person.whoId) || x.who === person.who) : undefined;
    const by = saved ? signedOffWords(saved) : "";
    b.title = done ? `${by !== "" ? by : `${person.who} has done their part`} — click to undo` : `Mark ${person.who}'s part done`;
    b.setAttribute("aria-label", b.title);
    // on a sign-off box the whole box is the control: it says the same
    const host = b.parentElement;
    if (host?.classList.contains("ltk-signoff")) {
      host.title = b.title;
      host.setAttribute("aria-pressed", String(done));
      host.classList.toggle("ltk-signoff-done", done);
    }
  };
  const picked = (): { whoId: string; who: string }[] => checks.filter((c) => c.box.checked).map((c) => ({ whoId: c.person.whoId, who: c.person.who }));
  const sharedBox = el("div", "ltk-shared");
  /** "1 / 2 people completed" — at the right of the Cascade / Add
   *  support line (Ben, 2026-11-17: in place of a sentence under the
   *  PDCA row). */
  const partsCount = el("span", "ltk-parts-count");
  partsCount.style.display = "none";
  // the fold over the extra boxes: "+n more" / "Show fewer", "Remove all"
  const foldRow = el("div", "ltk-shared-fold");
  const sharedNote = el("div", "ltk-shared-note");
  let extrasOpen = false;
  const EXTRAS_SHOWN = 12;
  const paintFold = () => {
    while (foldRow.firstChild) foldRow.removeChild(foldRow.firstChild);
    const extra = checks.filter((c) => c.extra);
    extra.forEach((c, n) => {
      c.wrap.style.display = !extrasOpen && n >= EXTRAS_SHOWN ? "none" : "";
    });
    if (extra.length > EXTRAS_SHOWN) {
      const more = el("button", "ltk-sup-open", extrasOpen ? "Show fewer" : `+${extra.length - EXTRAS_SHOWN} more`) as HTMLButtonElement;
      more.type = "button";
      more.addEventListener("click", () => {
        extrasOpen = !extrasOpen;
        paintFold();
      });
      foldRow.appendChild(more);
    }
    if (extra.filter((c) => c.box.checked).length > 1) {
      const none = el("button", "ltk-sup-open", "Remove all") as HTMLButtonElement;
      none.type = "button";
      none.title = "Take everyone added as a team off this action";
      none.addEventListener("click", () => {
        for (const c of extra) {
          const at = checks.indexOf(c);
          if (at >= 0) checks.splice(at, 1);
          c.wrap.remove();
          staged.delete(keyOf(c.person));
          // back behind the search, where they can be found and added again
          if (!secondary.some((y) => keyOf(y) === keyOf(c.person))) secondary.push(c.person);
        }
        extrasOpen = false;
        refreshShared();
      });
      foldRow.appendChild(none);
    }
    foldRow.style.display = foldRow.childElementCount > 0 ? "" : "none";
  };
  refreshShared = () => {
    paintFold();
    // while Closed is chosen, a person ticked now arrives with their part done
    if (closingState.closing) closeParts(closingState, staged, picked().map(keyOf), (k) => partDoneByKey(k));
    const all = picked();
    const n = all.length;
    for (const c of checks) paintPart(c.part, c.person, c.box.checked);
    // no standing explanation under the people (Ben, 2026-11-17): the
    // circles carry their own tooltips and the PDCA row says when Closed
    // is held. The line speaks only when the list is too long to keep.
    sharedNote.textContent = n > MAX_ASSIGNEES ? `${n} people — more than one action can carry (${MAX_ASSIGNEES}). The first ${MAX_ASSIGNEES} are kept.` : "";
    sharedNote.style.display = n > MAX_ASSIGNEES ? "" : "none";
    const counting = partsShown();
    partsCount.textContent = counting ? `${all.filter(partDone).length} / ${n} people completed` : "";
    partsCount.title = counting ? "The action closes once everyone has completed their part. Closed completes them all, after asking." : "";
    partsCount.style.display = counting ? "" : "none";
    placeSupportOpener();
    for (const l of peopleListeners) l();
  };

  // "＋ Cascade to reports…" (issue 10; named "to team" until 2026-12-15,
  // when a TEAM became a level of the organisation — this reads a
  // reporting line, not a team): a leader's direct reports, or
  // those and their own reports, read from the directory. People already in the app are
  // added; the rest are named — adding them stays an admin's act.
  const teamOpen = helpName("shared.actionform.cascade", el("button", "ltk-sup-open", "＋ Cascade to reports…") as HTMLButtonElement);
  teamOpen.type = "button";
  teamOpen.title = "Cascade the action to everyone who reports to a leader — one shared action, a part each";
  teamOpen.style.display = "none";
  const teamPanel = el("div", "ltk-team");
  teamPanel.style.display = "none";
  if (people.length > 0) {
    let road: ActionTeamRoad | null = null;
    let leader: Person | null = null;
    const leaderBox = personTypeAhead("Leader — type a name…", (q) => findWho(q, people).slice(0, 10), (person) => {
      leader = person;
      leaderBox.input.value = person.who;
      teamNote.textContent = "";
    });
    // two levels at most (Ben, 2026-11-18): a cascade is for a team,
    // not for a site — "Everyone below" walked the whole line
    const deepSel = selectInput("direct", [
      { value: "direct", label: "Direct reports" },
      { value: "two", label: "Direct reports and their reports" },
    ]);
    deepSel.setAttribute("aria-label", "Which reports");
    const incl = checkItem("Include the leader");
    const teamNote = el("div", "ltk-team-note");
    const add = el("button", "ltk-btn ltk-btn-secondary", "Add them") as HTMLButtonElement;
    add.type = "button";
    const done = el("button", "ltk-sup-open", "Close") as HTMLButtonElement;
    done.type = "button";
    done.addEventListener("click", () => {
      teamPanel.style.display = "none";
      teamOpen.style.display = "";
    });
    add.addEventListener("click", () => {
      if (road === null) return;
      if (leader === null || leaderBox.input.value.trim() !== leader.who) {
        teamNote.textContent = "Pick the leader from the list first.";
        leaderBox.input.focus();
        return;
      }
      const who = leader;
      add.disabled = true;
      teamNote.textContent = `Reading ${who.who}'s reporting line…`;
      void road.reports(who.whoId, deepSel.value === "two" ? 2 : 1).then(
        (r) => {
          add.disabled = false;
          const list = incl.box.checked ? [{ whoId: who.whoId, who: who.who }, ...r.people] : r.people;
          let added = 0;
          for (const person of list) {
            if (picked().some((x) => keyOf(x) === keyOf(person))) continue;
            const chip = checks.find((c) => keyOf(c.person) === keyOf(person));
            if (chip) {
              chip.box.checked = true;
              chip.wrap.classList.add("ltk-check-on");
            } else {
              addChip({ whoId: person.whoId, who: person.who, initials: "" }, true, true);
            }
            added++;
          }
          const parts = [added === 0 ? (list.length === 0 ? "Nobody in the app reports to them." : "They are all on the action already.") : `Added ${added} ${added === 1 ? "person" : "people"}.`];
          if (r.skipped.length > 0) {
            const names = r.skipped.length > 8 ? `${r.skipped.slice(0, 8).join("; ")}; +${r.skipped.length - 8} more` : r.skipped.join("; ");
            parts.push(`Not in the app, so not added (ask an admin to add them): ${names}.`);
          }
          if (r.partial) parts.push("The directory answered only in part — some reports may be missing.");
          teamNote.textContent = parts.join(" ");
          refreshShared();
        },
        () => {
          add.disabled = false;
          teamNote.textContent = "The directory could not be read. Check the connection and try again.";
        }
      );
    });
    const row = el("div", "ltk-team-row");
    row.append(leaderBox.el, deepSel, incl.wrap, add, done);
    teamPanel.append(el("div", "ltk-field-label", "Cascade to a leader\u2019s reports"), row, teamNote);
    teamOpen.addEventListener("click", () => {
      teamPanel.style.display = "";
      teamOpen.style.display = "none";
      leaderBox.input.focus();
    });
    void actionTeam().then((r) => {
      road = r;
      if (r !== null) teamOpen.style.display = "";
    });
  }
  sharedBox.append(foldRow, sharedNote, teamPanel);
  wrap.appendChild(sharedBox);
  // "＋ Cascade to reports…" and "＋ Add support" share one line (Ben,
  // 2026-11-17); once there are supporters, "＋ Add" sits with their
  // chips and the cascade link keeps this line
  const linksRow = el("div", "ltk-act-links");
  linksRow.append(teamOpen, partsCount);
  wrap.appendChild(linksRow);
  placeSupportOpener = () => {
    if (supporters.length > 0) supHead.appendChild(supOpen);
    else linksRow.insertBefore(supOpen, partsCount);
    // the line shows while it has anything to show
    const any = Array.from(linksRow.children).some((c) => (c as HTMLElement).style.display !== "none");
    linksRow.style.display = any ? "" : "none";
  };
  placeSupportOpener();
  refreshShared();
  wrap.appendChild(supWrap);
  const dates = el("div", "ltk-act-when");
  const startRow = helpName("shared.actionform.start", fieldRow("Start (optional)", start));
  startRow.classList.add("ltk-act-date");
  const dueRow = helpName("shared.actionform.due", fieldRow("Due", due));
  dueRow.classList.add("ltk-act-date");
  if (raising) dueRow.querySelector(".ltk-field-label")?.appendChild(lateStar());
  dates.append(startRow, dueRow);
  wrap.appendChild(dates);
  // the due dates most actions get, one press each, on a NEW action only
  // (Ben, 2026-12-29); "Next meeting" where a meeting's board is open
  const paintQuick: (() => void)[] = [];
  const setDue = (day: string) => {
    due.value = day;
    due.dispatchEvent(new Event("change", { bubbles: true }));
  };
  if (raising) {
    const quick = helpName("shared.actionform.quick", el("div", "ltk-act-quick"));
    quick.setAttribute("role", "group");
    quick.setAttribute("aria-label", "Quick due dates");
    // they stand under Start as much as under Due: say which they set
    quick.appendChild(el("span", "ltk-act-quicklabel", "Due"));
    const offer = (label: string, day: string) => {
      const b = el("button", "ltk-act-quickday", label) as HTMLButtonElement;
      b.type = "button";
      b.title = `Due ${day}`;
      b.addEventListener("click", () => setDue(day));
      paintQuick.push(() => {
        b.classList.toggle("ltk-act-quickday-on", due.value === day);
        b.setAttribute("aria-pressed", String(due.value === day));
      });
      quick.appendChild(b);
    };
    const now = new Date();
    offer("Today", isoDate(now));
    offer("1 week", isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7)));
    void nextMeetingDay().then((day) => {
      if (day === "") return;
      offer("Next meeting", day);
      paintQuick[paintQuick.length - 1]();
    });
    wrap.appendChild(quick);
  }

  // what is missing, said in one line and shown on the fields
  const missingLine = el("div", "ltk-act-missing");
  missingLine.setAttribute("role", "alert");
  wrap.appendChild(missingLine);
  const whoMark: HTMLElement = freeWho ?? whoWrap;
  const anyWho = (): boolean => (freeWho ? freeWho.value.trim() !== "" : picked().length > 0);
  let missingVerb = "Raise";
  // the line follows the fields: each one filled leaves it at once
  const clearMissing = () => {
    if (missingLine.textContent === "") return;
    if (desc.value.trim() !== "") desc.classList.remove("ltk-field-missing");
    if (anyWho()) whoMark.classList.remove("ltk-field-missing");
    if (due.value !== "") due.classList.remove("ltk-field-missing");
    const left = [
      ["Action", desc],
      ["Who", whoMark],
      ["Due", due],
    ].filter(([, m]) => (m as HTMLElement).classList.contains("ltk-field-missing")).map(([label]) => label as string);
    missingLine.textContent = left.length > 0 ? `Required before ${missingVerb}: ${left.join(", ")}` : "";
  };
  const requiredListeners: (() => void)[] = [];
  const changed = () => {
    clearMissing();
    for (const p of paintQuick) p();
    // an optional action's Who and Due are asked for once it has words
    const started = desc.value.trim() !== "";
    for (const star of lateStars) star.style.display = started ? "" : "none";
    for (const l of requiredListeners) l();
  };
  desc.addEventListener("input", changed);
  due.addEventListener("change", changed);
  due.addEventListener("input", changed);
  freeWho?.addEventListener("input", changed);
  peopleListeners.push(changed);
  if (raising) {
    desc.setAttribute("aria-required", "true");
    due.setAttribute("aria-required", "true");
  }
  /** The one rule, read two ways: asked (the button's state) and
   *  enforced (a press, where the button is not ours to disable). */
  const missingNow = (opts: { issue?: string } = {}): { label: string; mark: HTMLElement; focus: () => void }[] => {
    const missing: { label: string; mark: HTMLElement; focus: () => void }[] = [];
    const noAction = desc.value.trim() === "";
    // an optional action that has not been started asks for nothing
    if (optional && noAction) return missing;
    if (raising ? noAction : noAction && (opts.issue ?? "").trim() === "") missing.push({ label: "Action", mark: desc, focus: () => desc.focus() });
    if (raising && !anyWho()) {
      missing.push({ label: "Who", mark: whoMark, focus: () => (freeWho ?? whoWrap.querySelector<HTMLElement>("input"))?.focus() });
    }
    if (raising && due.value === "") missing.push({ label: "Due", mark: due, focus: () => due.focus() });
    return missing;
  };
  const checkRequired = (opts: { issue?: string; verb?: string } = {}): boolean => {
    const missing = missingNow(opts);
    for (const m of [desc, whoMark, due]) m.classList.remove("ltk-field-missing");
    for (const m of missing) m.mark.classList.add("ltk-field-missing");
    missingVerb = opts.verb ?? (raising ? "Raise" : "Save");
    missingLine.textContent = missing.length > 0 ? `Required before ${missingVerb}: ${missing.map((m) => m.label).join(", ")}` : "";
    missing[0]?.focus();
    return missing.length === 0;
  };

  return {
    el: wrap,
    focus: () => desc.focus(),
    hasContent: () => desc.value.trim() !== "",
    due: () => due.value,
    setDue,
    dates,
    // a shared action that is being raised has every part still to do;
    // one that exists counts the circles as they stand
    outstanding: () => {
      const all = freeWho ? [] : picked();
      if (all.length < 2 || (initialClosed && !fresh)) return 0;
      // being raised: nobody has a part yet, so Closed answered closes them all
      if (initial === undefined || fresh) return closingState.closing ? 0 : all.length;
      return all.filter((x) => !partDone(x)).length;
    },
    closing: (on) => {
      if (on) closeParts(closingState, staged, freeWho ? [] : picked().map(keyOf), (k) => partDoneByKey(k));
      else leaveClosing(closingState, staged);
      refreshShared();
    },
    fresh: () => initial === undefined || fresh,
    pickedCount: () => (freeWho ? (freeWho.value.trim() !== "" ? 1 : 0) : picked().length),
    onPeople: (listener) => {
      peopleListeners.push(listener);
    },
    checkRequired,
    missingLine,
    missing: (opts) => missingNow(opts).map((m) => m.label),
    onRequiredChange: (listener) => {
      requiredListeners.push(listener);
    },
    apply: (action) => {
      action.description = desc.value.trim();
      action.start = start.value;
      action.due = due.value;
      // waiting for an endorser = the work IS done (every part stays
      // ticked). Everyone picked stays on the action with the part they
      // had; a part ticked here is taken; closing closes them all.
      const closed = action.status === "done" || action.status === "verify";
      const who = freeWho ? (freeWho.value.trim() !== "" ? [{ whoId: "", who: freeWho.value.trim() }] : []) : picked();
      action.assignees = mergeAssignees(initialAssignees, who, { closed, wasClosed: initialClosed, staged: (p) => staged.get(keyOf(p)), by: actionViewer() ?? undefined });
      // assigned wins: nobody is both (cleanSupporters drops the overlap)
      const sup = cleanSupporters(supporters, action.assignees);
      if (sup.length > 0) action.supporters = sup;
      else delete action.supporters;
    },
  };
}

/**
 * A collapsed "＋ Add action" affordance for add dialogs: tapping it reveals
 * the action fields right there, so an action can be captured in the same
 * breath as the entry it belongs to — but it is never auto-prompted.
 */
export function addActionSection(
  people: Person[],
  label = "Action"
): { el: HTMLElement; form: ActionForm } {
  const form = buildActionForm(people, undefined, false, { optional: true });
  const wrap = el("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "12px";

  const btn = el("button", "ltk-btn ltk-btn-secondary", "＋ Add action");
  btn.type = "button";
  const section = el("div");
  section.style.display = "none";
  section.style.flexDirection = "column";
  section.style.gap = "12px";
  section.appendChild(sectionLabel(label));
  section.appendChild(form.el);
  btn.addEventListener("click", () => {
    btn.style.display = "none";
    section.style.display = "flex";
    form.focus();
  });

  wrap.append(btn, section);
  return { el: wrap, form };
}

/** An entry dialog that may raise an action with the entry (the Risk
 *  matrix, Heatmap, 5 Whys and Fault tree cards) marks what it needs the
 *  way the action dialog does (Ben, 2026-11-22): a red asterisk on the
 *  entry's own required field(s), and the primary button held until
 *  they are filled and any action being typed has its Who and Due — its
 *  tooltip says what is still needed. A press used to do nothing, or
 *  paint the fields red under a "Required before Add" line. */
export function holdEntryDialog(
  dlg: DialogHandle,
  entry: {
    /** What the tooltip calls it: "Cause", "Hazard or Risk". */
    label: string;
    /** The field rows that carry the asterisk. */
    rows: HTMLElement[];
    filled: () => boolean;
    /** The inputs whose typing can fill it. */
    inputs: HTMLElement[];
  },
  inline: ActionForm | null
): void {
  for (const row of entry.rows) {
    const star = el("sup", "ltk-req-star", "*");
    star.title = "Required";
    star.setAttribute("aria-label", "required");
    row.querySelector(".ltk-field-label")?.appendChild(star);
  }
  const primary = dlg.root.querySelector<HTMLButtonElement>(".ltk-dialog-footer .ltk-btn-primary");
  const sync = () => {
    if (!primary) return;
    const missing = [...(entry.filled() ? [] : [entry.label]), ...(inline ? inline.missing() : [])];
    primary.disabled = missing.length > 0;
    primary.title = missing.length > 0 ? `Still needed: ${missing.join(", ")}` : "";
  };
  for (const input of entry.inputs) {
    input.addEventListener("input", sync);
    input.addEventListener("change", sync);
  }
  inline?.onRequiredChange(sync);
  sync();
}

export interface ActionRowOptions {
  doneColor: string;
  /** Show the issue as a small tag above the description (board views). */
  showIssue?: boolean;
  /** Show the PDCA quadrant disc beside the description (action cards). */
  showPdca?: boolean;
  readOnly?: boolean;
  /** Leave the complete circle out: a row for someone who holds no part
   *  of the action (the hub's "Supporting" and "Awaiting your
   *  endorsement" lists, 2026-12-23). The row still opens the action. */
  noCircle?: boolean;
  /** Fired after the complete circle toggles (commit actions here). */
  onChanged: () => void;
  onEdit: (a: LtkAction) => void;
}

/**
 * The shared complete/not-complete circle. Toggling flips the action between
 * done and open, syncs the assignee done flags, then fires onToggled (commit +
 * re-render there). Colours are inline (Safari rule). Used by the list row and
 * by the kanban / gantt board views so completing an action looks identical
 * everywhere.
 */
/** Quadrant wedges of the PDCA disc, counter-clockwise from top-left. */
const DISC_R = 8.6;
const QUADS: [number, number, number, number][] = [
  [0, -DISC_R, -DISC_R, 0], // top-left
  [-DISC_R, 0, 0, DISC_R], // bottom-left
  [0, DISC_R, DISC_R, 0], // bottom-right
  [DISC_R, 0, 0, -DISC_R], // top-right
];
const discShell = (size: number, fill: string): SVGSVGElement => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", "-10 -10 20 20");
  svg.classList.add("ltk-pdca-disc");
  const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ring.setAttribute("r", String(DISC_R));
  ring.style.fill = "none";
  ring.style.stroke = fill;
  ring.style.strokeWidth = "1.6";
  svg.appendChild(ring);
  return svg;
};
const wedge = (i: number, fill: string): SVGPathElement => {
  const [x1, y1, x2, y2] = QUADS[i];
  const w = document.createElementNS("http://www.w3.org/2000/svg", "path");
  w.setAttribute("d", `M 0 0 L ${x1} ${y1} A ${DISC_R} ${DISC_R} 0 0 0 ${x2} ${y2} Z`);
  w.style.fill = fill;
  return w;
};

/** ONE quadrant of the disc lit — a stage's place in the cycle (plan 0,
 *  do 1, check 2, act 3), never progress: the cumulative disc below
 *  would read as how far an action has gone (2026-10-01). */
export function pdcaQuadrant(index: number, size = 14, fill = "currentColor", label = ""): SVGSVGElement {
  const svg = discShell(size, fill);
  svg.appendChild(wedge(Math.max(0, Math.min(3, index)), fill));
  if (label !== "") {
    const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
    title.textContent = label;
    svg.appendChild(title);
  }
  return svg;
}

/** The four-quadrant PDCA disc: quarters fill top-left → bottom-left →
 *  bottom-right → top-right (plan 0 … closed 4). */
export function pdcaDisc(state: ActionPdca, size = 16, fill = "#26241f"): SVGSVGElement {
  const svg = discShell(size, fill);
  if (state === "hold") {
    // on hold: a pause glyph inside the ring — beside the cycle, not on it
    for (const x of [-3.6, 1.2]) {
      const bar = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bar.setAttribute("x", String(x));
      bar.setAttribute("y", "-4.2");
      bar.setAttribute("width", "2.4");
      bar.setAttribute("height", "8.4");
      bar.setAttribute("rx", "0.6");
      bar.style.fill = fill;
      svg.appendChild(bar);
    }
  }
  for (let i = 0; i < PDCA_QUARTERS[state]; i++) svg.appendChild(wedge(i, fill));
  const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
  title.textContent = PDCA_LABELS[state];
  svg.appendChild(title);
  return svg;
}

export function completeCircle(
  a: LtkAction,
  doneColor: string,
  onToggled: () => void,
  readOnly = false
): HTMLButtonElement {
  const circle = el("button", "ltk-action-circle") as HTMLButtonElement;
  circle.type = "button";
  /** The viewer's own part of a shared action, or undefined. */
  const myPart = () => {
    const who = actionViewer();
    return who !== null && who.whoId !== "" ? a.assignees.find((x) => x.whoId === who.whoId) : undefined;
  };
  const paint = () => {
    const waiting = a.status === "verify";
    const done = a.status === "done" || waiting;
    circle.classList.remove("ltk-action-circle-part", "ltk-action-circle-locked");
    if (isShared(a) && !done) {
      // a SHARED action that is still open: the circle is the VIEWER'S
      // OWN part — outlined once theirs is done, while others are still
      // to do theirs; someone who is not on the action cannot tick it
      const mine = myPart();
      const left = partsOutstanding(a);
      const of = `${a.assignees.length - left} of ${a.assignees.length} parts done`;
      circle.textContent = mine?.done ? "✓" : "";
      circle.style.background = "";
      circle.style.borderColor = mine?.done ? doneColor : "";
      circle.style.color = mine?.done ? doneColor : "transparent";
      if (mine?.done) circle.classList.add("ltk-action-circle-part");
      if (mine === undefined) circle.classList.add("ltk-action-circle-locked");
      circle.title =
        mine === undefined
          ? `Shared by ${a.assignees.length} people — ${of}. It closes when everyone has done their part.`
          : mine.done
            ? `My part is done — ${of}. Tick to undo mine.`
            : `Mark my part done — ${of}.`;
      return;
    }
    circle.textContent = waiting ? "◐" : done ? "✓" : "";
    circle.title = waiting ? "Awaiting endorsement — tick to reopen" : done ? (isShared(a) ? "Everyone has done their part — tick to undo mine" : "Mark not complete") : "Mark complete";
    circle.style.background = done ? doneColor : "";
    circle.style.borderColor = done ? doneColor : "";
    circle.style.color = done ? textOn(doneColor) : "transparent";
  };
  paint();
  if (!readOnly) {
    circle.addEventListener("click", (e) => {
      e.stopPropagation();
      const prior = a.status;
      const who = actionViewer();
      // A SLIP IS UNDONE EXACTLY (issue review 2026-12-17, issue 1). The
      // press that completes remembers what the action was; the circle
      // pressed again in the same sitting, or "Undo" on the line that
      // follows a press, puts exactly that back. A reopen with nothing
      // remembered (a later day, another device) still goes to Do, in
      // Doing (report 21).
      const undo = (): boolean => {
        const was = takeTick(a.id);
        if (was === null) return false;
        unsaid();
        restoreTick(a, was);
        paint();
        onToggled();
        return true;
      };
      const where = circle.getBoundingClientRect();
      if (isShared(a)) {
        // one person's tick records THEIR part, nothing more (Ben,
        // 2026-11-17); the parts settle the whole — all done closes it,
        // one undone reopens it
        const mine = myPart();
        if (who === null || mine === undefined || a.status === "cancelled") return;
        if (mine.done && undo()) return;
        const was = tickStateOf(a);
        const did = tickPart(a, who.whoId);
        if (did === "none") return;
        if (a.status !== prior) applyEndorsementRule(a, prior, endorsementFor(a), who, new Date().toISOString());
        paint();
        onToggled();
        if (did === "done") {
          keepTick(a.id, was);
          sayWhenSaved(a.id, (w) => w.assignees.some((x) => x.whoId === who.whoId && x.done), (w) => offerUndo(where, w.status === "done" || w.status === "verify" ? "Completed." : "Your part is done.", undo));
        }
        return;
      }
      // a tick on a WAITING action reopens it (its work was ticked done;
      // only an endorser closes it — through the dialog)
      const nowDone = a.status !== "done" && a.status !== "verify";
      if (!nowDone && undo()) return;
      const was = tickStateOf(a);
      // the PDCA disc follows completion; a reopened action goes back
      // into Do, in Doing (report 21)
      if (nowDone) {
        a.status = "done";
        a.pdca = "closed";
      } else reopenAction(a);
      for (const x of a.assignees) x.done = nowDone;
      if (who !== null) applyEndorsementRule(a, prior, endorsementFor(a), who, new Date().toISOString());
      paint();
      onToggled();
      if (nowDone) {
        keepTick(a.id, was);
        sayWhenSaved(a.id, (w) => w.status === "done" || w.status === "verify", (w) => offerUndo(where, w.status === "verify" ? "Completed. It waits for endorsement." : "Completed.", undo));
      }
    });
  }
  return circle;
}

/** What each action was before its circle was pressed, for the sitting
 *  (issue 1): held in memory and never stored. An entry is used once. */
const TICK_SITTING_MS = 10 * 60 * 1000;
const tickedThisSitting = new Map<string, { was: TickState; at: number }>();
function keepTick(id: string, was: TickState): void {
  tickedThisSitting.set(id, { was, at: Date.now() });
}
function takeTick(id: string): TickState | null {
  const t = tickedThisSitting.get(id);
  tickedThisSitting.delete(id);
  return t !== undefined && Date.now() - t.at < TICK_SITTING_MS ? t.was : null;
}

/** What a press did is SAID once its write has landed (2026-12-31: a
 *  refused save still read "Completed."). A press since, or its undo,
 *  takes the place of one that is waiting. */
let unsaid: () => void = () => undefined;
export function sayWhenSaved(id: string, holds: (written: LtkAction) => boolean, say: (written: LtkAction) => void): void {
  unsaid();
  const heard = (e: Event) => {
    const written = (e as CustomEvent<LtkAction>).detail;
    if (written.id !== id || !holds(written)) return;
    unsaid();
    say(written);
  };
  window.addEventListener(ACTION_SAVED_EVENT, heard);
  unsaid = () => {
    window.removeEventListener(ACTION_SAVED_EVENT, heard);
    unsaid = () => undefined;
  };
}

/** "Completed. Undo" — a line where the circle was pressed, for a few
 *  seconds. It floats (a kanban card moves to Done as it completes, a
 *  list redraws), so it does not depend on the card still being there. */
const UNDO_SHOWN_MS = 7000;
let undoLine: { box: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null;
function offerUndo(where: DOMRect, words: string, undo: () => boolean): void {
  if (undoLine !== null) {
    clearTimeout(undoLine.timer);
    undoLine.box.remove();
  }
  const box = el("div", "ltk-undo-line");
  box.setAttribute("role", "status");
  const go = el("button", "ltk-undo-btn", "Undo") as HTMLButtonElement;
  go.type = "button";
  const close = (): void => {
    if (undoLine?.box !== box) return;
    clearTimeout(undoLine.timer);
    box.remove();
    undoLine = null;
  };
  go.addEventListener("click", (e) => {
    e.stopPropagation();
    undo();
    close();
  });
  box.append(el("span", undefined, words), go);
  placePopup(box, { left: where.left, top: where.top, right: where.right, bottom: where.bottom });
  undoLine = { box, timer: setTimeout(close, UNDO_SHOWN_MS) };
}

/**
 * One action as a row: complete/not-complete circle (toggles live), the
 * description with who/due underneath, and an edit affordance.
 */
export function actionRow(a: LtkAction, opts: ActionRowOptions): HTMLElement {
  const row = helpName("shared.actionrow", el("div", "ltk-action-row"));

  const descEl = el("div", "ltk-action-desc", a.description || a.issue);
  const strike = () => {
    descEl.style.textDecoration = a.status === "done" ? "line-through" : "";
  };
  strike();
  const circle = completeCircle(
    a,
    opts.doneColor,
    () => {
      strike();
      opts.onChanged();
    },
    opts.readOnly
  );

  // left: issue (caps) stacked over the description
  const main = el("div", "ltk-action-main");
  // the heading only over an action's own words: with no Action the
  // issue IS the row's text (below), and it read twice (2026-12-23)
  if (opts.showIssue && a.issue.trim() !== "" && a.description.trim() !== "") {
    main.appendChild(el("div", "ltk-action-issue", a.issue));
  }
  if (opts.showPdca) {
    const line = el("div", "ltk-action-descline");
    line.append(pdcaDisc(pdcaOf(a), 15), descEl);
    main.appendChild(line);
  } else main.appendChild(descEl);

  // right: who + date, prominent and right-aligned; the escalation flag
  // trails the date line
  const right = el("div", "ltk-action-right");
  // needs support: said first, in the Flagged colour (issue 8)
  if (a.escalated) right.appendChild(supportFlag());
  const whoEl = helpName("shared.actionrow.who", el("div", "ltk-action-who"));
  // one name, or the first and how many more share it (issue 10)
  whoEl.appendChild(document.createTextNode(assigneesLabel(a, "Unassigned")));
  right.appendChild(whoEl);
  const parts = partsChip(a);
  if (parts) right.appendChild(parts);
  const dateText =
    a.due !== "" ? `Due ${a.due}` : a.start !== "" ? `From ${a.start}` : "";
  if (dateText !== "") {
    const dueEl = helpName("shared.actionrow.due", el("div", "ltk-action-due", dateText));
    if (a.due !== "" && isOverdue(a)) dueEl.classList.add("ltk-action-overdue");
    right.appendChild(dueEl);
  }
  const support = supportLabel(a);
  if (support !== "") right.appendChild(el("div", "ltk-action-support", support));
  const moved = movedGlyph(a);
  if (moved) right.appendChild(moved);
  const said = commentGlyph(a);
  if (said) right.appendChild(said);
  const waits = endorseGlyph(a);
  if (waits) right.appendChild(waits);

  if (!opts.readOnly) {
    main.addEventListener("click", () => opts.onEdit(a));
    right.addEventListener("click", () => opts.onEdit(a));
    right.style.cursor = "pointer";
    const edit = el("button", "ltk-action-edit", "✎");
    edit.type = "button";
    edit.title = "Edit action";
    edit.addEventListener("click", () => opts.onEdit(a));
    row.append(circle, main, right, helpName("shared.actionrow.edit", edit));
  } else {
    row.append(circle, main, right);
  }
  if (opts.noCircle) {
    // its place is kept, so the words of every row start on one line
    const gap = el("span", "ltk-action-circle ltk-action-nocircle");
    gap.setAttribute("aria-hidden", "true");
    circle.replaceWith(gap);
  }
  helpName("shared.actionrow.done", circle);
  helpName("shared.actionrow.what", main);
  return row;
}

export interface ActionDialogOptions {
  host: HTMLElement;
  /** Mutated in place on save. For a new action, push it in onCommit. */
  action: LtkAction;
  people: Person[];
  isNew: boolean;
  /** Saved. For a NEW action take the parameter and use it, never the
   *  `action` you passed in: "Raise and add another" (Ben, 2026-12-29) is
   *  offered only to a host that does, and hands it each one in turn. */
  onCommit: (saved: LtkAction) => void;
  /** The dialog this one is opened from, a card's list or its form. It
   *  comes back when this one goes, saved or closed, with what was typed
   *  in it, and `onBack` brings it up to date first. */
  over?: DialogHandle;
  onBack?: () => void;
  /** Board cards the action may link to instead (Ben, 2026-08-31: the
   *  discussion often reveals an action belongs to another card). Keys
   *  are instance keys ("board:card"); shown as a "Linked card" select. */
  linkTargets?: { key: string; label: string }[];
  /** What the targets ARE, for the select's caption — "Linked card" on a
   *  board, "Initiative" where they are initiatives (the priority popup). */
  linkLabel?: string;
  /** No "Linked to" field: the host's targets are the whole choice (a new
   *  action raised under a priority lands on one of ITS initiatives). */
  noLinkField?: boolean;
  /** The origin card's instance key — the select's initial value. */
  linkTarget?: string;
  /** What the action may be linked to — a ritual or an initiative, one
   *  at most (2026-09-29). Omitted: the host's registered provider
   *  answers; neither: no "Linked to" field. */
  links?: ActionLinkContext;
  /** A NEW action starts linked to the board on screen (quick add). */
  linkToOpenBoard?: boolean;
  /** The board on screen, known to the HOST before the link list loads:
   *  a new action with `linkToOpenBoard` links to it at save even if the
   *  list has not arrived or does not carry it (action-link-review-
   *  2026-10-30, findings 1–4). */
  openBoardId?: string;
  /** Who is commenting. Omitted: the host's registered viewer answers;
   *  neither: comments show, and none can be added. */
  viewer?: { whoId: string; who: string };
  /** A NEW action that arrives already filled (a duplicate): the form
   *  shows what it carries instead of starting empty. */
  prefill?: boolean;
  /** Offer "Duplicate…" (issue 11, 2026-11-17): the host opens a Raise
   *  dialog on the copy (`prefill`) and adds it where it adds any new
   *  action. Omitted: not offered. */
  onDuplicate?: (copy: LtkAction) => void;
}

/** "⚑" on an action that needs support (issue 4, 2026-11-17 — the mark
 *  that read "escalated"), wherever a row or card shows one. */
export function supportFlag(): HTMLElement {
  // a chip in the site's Flagged colour (`--ltk-flag`), read first on a
  // card or a row — it was one small grey ⚑ after the due date (issue
  // review 2026-12-17, issue 8)
  const f = el("span", "ltk-action-flag", "⚑ Support");
  f.title = "Support required";
  f.setAttribute("aria-label", "Support required");
  return f;
}

/** "3 / 12 done" on a shared action (issue 10), who is still to do it on
 *  hover; null on an action one person owns. */
export function partsChip(a: Pick<LtkAction, "assignees">): HTMLElement | null {
  const label = partsLabel(a);
  if (label === "") return null;
  const chip = el("span", "ltk-action-parts", label);
  chip.title = partsTitle(a);
  return chip;
}

/** "◐ Awaiting endorsement" for an action whose work is done and waits
 *  for its endorser, wherever a row shows one. */
export function endorseGlyph(a: Pick<LtkAction, "status">): HTMLElement | null {
  if (!awaitingEndorsement(a)) return null;
  const g = el("span", "ltk-endorse-glyph", "◐ Awaiting endorsement");
  g.title = "The work is done — it closes when the owner, the sponsor or an admin endorses it.";
  return g;
}

/** An inline bar that asks for a REASON before a step (one at a time). */
function reasonBar(body: HTMLElement, message: string, placeholder: string, yes: string, onYes: (reason: string) => void): void {
  body.querySelector(".ltk-confirm")?.remove();
  const bar = el("div", "ltk-confirm");
  bar.appendChild(el("div", "ltk-confirm-msg", message));
  const box = el("textarea", "ltk-input ltk-textarea") as HTMLTextAreaElement;
  box.rows = 2;
  box.placeholder = placeholder;
  box.setAttribute("aria-label", message);
  bar.appendChild(box);
  const err = el("div", "ltk-confirm-err", "");
  bar.appendChild(err);
  const row = el("div", "ltk-confirm-btns");
  const keep = el("button", "ltk-btn ltk-btn-secondary", "Cancel") as HTMLButtonElement;
  keep.type = "button";
  keep.addEventListener("click", () => bar.remove());
  const go = el("button", "ltk-btn ltk-btn-danger", yes) as HTMLButtonElement;
  go.type = "button";
  go.addEventListener("click", () => {
    if (box.value.trim() === "") {
      err.textContent = "A reason is needed.";
      box.focus();
      return;
    }
    bar.remove();
    onYes(box.value.trim());
  });
  row.append(keep, go);
  bar.appendChild(row);
  body.appendChild(bar);
  bar.scrollIntoView({ block: "nearest" });
  box.focus();
}

/** "Why is this moving?" inside the action dialog: the organisation's
 *  reasons and a note. Cancel leaves the dialog open with nothing saved,
 *  so the date can be put back or the edit abandoned. */
function rescheduleBar(body: HTMLElement, from: string, to: string, choices: string[], onYes: (reason: string) => void): void {
  body.querySelector(".ltk-confirm")?.remove();
  const bar = el("div", "ltk-confirm ltk-resched");
  bar.setAttribute("role", "alertdialog");
  bar.appendChild(el("div", "ltk-confirm-msg", "Why is this moving?"));
  bar.appendChild(el("div", "ltk-resched-dates", to !== "" ? `Due ${from} → ${to}` : `Due ${from} → no due date`));
  const f = rescheduleFields(choices, "ltk-input", "ltk-confirm-err");
  bar.append(f.select, f.note, f.err);
  const row = el("div", "ltk-confirm-btns");
  const keep = el("button", "ltk-btn ltk-btn-secondary", "Cancel") as HTMLButtonElement;
  keep.type = "button";
  keep.addEventListener("click", () => bar.remove());
  const go = el("button", "ltk-btn ltk-btn-primary", "Move date") as HTMLButtonElement;
  go.type = "button";
  go.addEventListener("click", () => {
    const reason = f.read();
    if (reason === null) return;
    bar.remove();
    onYes(reason);
  });
  row.append(keep, go);
  bar.appendChild(row);
  body.appendChild(bar);
  bar.scrollIntoView({ block: "nearest" });
  f.select.focus();
}

/** "↷ 2" for an action whose due date has moved later, wherever a row
 *  shows one — the tooltip carries the latest move and its reason. */
export function movedGlyph(a: Pick<LtkAction, "history">): HTMLElement | null {
  const n = slipCount(a);
  if (n === 0) return null;
  const g = el("span", "ltk-moved-glyph", `↷ ${n}`);
  const later = dueMoves(a).filter((h) => isLaterMove(h.from ?? "", h.to ?? ""));
  const last = later[later.length - 1];
  const why = last.reason !== "" ? ` (${last.reason})` : "";
  g.title = `Due date moved later ${n === 1 ? "once" : `${n} times`} — latest: ${last.from ?? ""} → ${last.to || "no due date"}${why}`;
  return g;
}

/** The due-date moves, latest first: dates, reason, who and when. */
function dueMoveList(a: Pick<LtkAction, "history">): HTMLElement {
  const list = el("div", "ltk-resched-list");
  for (const h of [...dueMoves(a)].reverse()) {
    const row = el("div", "ltk-resched-row");
    row.appendChild(el("div", "ltk-resched-move", `${h.from ?? ""} → ${h.to || "no due date"}`));
    const why = h.reason !== "" ? h.reason : isLaterMove(h.from ?? "", h.to ?? "") ? "No reason recorded" : "Brought forward";
    row.appendChild(el("div", "ltk-resched-why", why));
    const by = [h.who, h.when.slice(0, 10)].filter((x) => x !== "").join(" · ");
    if (by !== "") row.appendChild(el("div", "ltk-resched-by", by));
    list.appendChild(row);
  }
  return list;
}

/** The due-date record as ONE line — how often it moved later, and the
 *  latest move — opening to the full list (2026-11-16 layout: the list
 *  sat open above the comments and pushed them down). */
function dueMoveSummary(a: Pick<LtkAction, "history">): HTMLElement {
  const wrap = helpName("act.edit.moves", el("div", "ltk-resched-sum"));
  const moves = dueMoves(a);
  const last = moves[moves.length - 1];
  const later = slipCount(a);
  const head = el("button", "ltk-resched-sumbtn") as HTMLButtonElement;
  head.type = "button";
  const caret = el("span", "ltk-resched-caret", "▸");
  const text = el("span", "ltk-resched-sumtext");
  const title = later > 0 ? `Due date moved later ${later === 1 ? "once" : later === 2 ? "twice" : `${later} times`}` : `Due date changed ${moves.length === 1 ? "once" : `${moves.length} times`}`;
  text.appendChild(el("b", undefined, title));
  text.appendChild(el("span", "ltk-resched-sumdetail", `Latest: ${last.from ?? ""} → ${last.to || "no due date"}${last.reason !== "" ? ` · ${last.reason}` : ""}`));
  head.append(caret, text);
  const list = dueMoveList(a);
  list.style.display = "none";
  head.setAttribute("aria-expanded", "false");
  head.addEventListener("click", () => {
    const open = list.style.display === "none";
    list.style.display = open ? "" : "none";
    caret.textContent = open ? "▾" : "▸";
    head.setAttribute("aria-expanded", String(open));
  });
  wrap.append(head, list);
  return wrap;
}

/** "💬 3" for an action that carries comments, wherever a row shows one. */
export function commentGlyph(a: Pick<LtkAction, "comments">): HTMLElement | null {
  if (a.comments.length === 0) return null;
  const g = el("span", "ltk-cmt-glyph", `💬 ${a.comments.length}`);
  const last = a.comments[a.comments.length - 1];
  g.title = `${a.comments.length} comment${a.comments.length === 1 ? "" : "s"} — latest: ${last.who ?? "someone"}, ${last.when}`;
  return g;
}

interface CommentField {
  el: HTMLElement;
  /** Write the comments as the dialog leaves them — what was added (the
   *  box's text included), and the author's edits and deletions — onto
   *  the action. */
  apply: (action: LtkAction) => void;
  /** Something written or changed that a plain Close would lose. */
  unsaved: () => boolean;
  /** A comment the HOST has already saved on the action (a message sent
   *  from the title row): it joins the saved ones, so this dialog's Save
   *  keeps it. */
  adopt: (c: ActionComment) => void;
  /** How many comments the dialog holds, saved and not yet saved. */
  count: () => number;
  /** The action has been saved (`apply`, then the host's commit): send
   *  the comments their writer ticked "Tell the others" on. */
  announce: (action: LtkAction) => void;
}

/** Comments on an action (2026-09-30): everything said so far, newest
 *  last, and a box to add to it. What is written here is saved with the
 *  dialog's own Save — Close asks before it is lost. */
function buildCommentField(o: ActionDialogOptions): CommentField {
  const viewer = o.viewer ?? actionViewer();
  const viewerId = viewer?.whoId ?? "";
  const wrap = el("div", "ltk-cmt");
  const list = el("div", "ltk-cmt-list");
  // the saved comments as this dialog will leave them: an edit replaces
  // the entry, a delete drops it — applied with the dialog's Save, like
  // the comments added here
  let saved: ActionComment[] = [...o.action.comments];
  const touched = new Set<ActionComment>();
  let changed = false;
  const staged: ActionComment[] = [];
  let editing: ActionComment | null = null;
  // "Tell the others" (report 17c, 2026-12-08): the comments written
  // here that go to the people on the action once it is saved. Offered
  // on an action that already exists (a new one has no row to mark),
  // and only where there is somebody but the writer to tell.
  const teller = o.isNew ? null : actionCommentTeller();
  const tellSet = new Set<ActionComment>();
  let toTell: ActionComment[] = [];
  const tool = (glyph: string, title: string, run: () => void): HTMLButtonElement => {
    const b = el("button", "ltk-cmt-tool", glyph) as HTMLButtonElement;
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", run);
    return b;
  };
  const paint = () => {
    while (list.firstChild) list.removeChild(list.firstChild);
    const all = [...saved.map((c) => ({ c, fresh: false })), ...staged.map((c) => ({ c, fresh: true }))];
    if (all.length === 0) list.appendChild(el("div", "ltk-cmt-none", "No comments yet."));
    for (const { c, fresh } of all) {
      const row = el("div", "ltk-cmt-row" + (fresh || touched.has(c) ? " ltk-cmt-fresh" : ""));
      const head = el("div", "ltk-cmt-head");
      const meta = el("div", "ltk-cmt-meta", `${c.who ?? "Someone"} · ${c.when}`);
      if (c.editedAt) {
        const mark = el("span", "ltk-cmt-edited", " · edited");
        mark.title = `Edited ${c.editedAt.slice(0, 10)}`;
        meta.appendChild(mark);
      }
      if (fresh || touched.has(c)) meta.appendChild(document.createTextNode(" · not saved yet"));
      if (fresh && tellSet.has(c)) meta.appendChild(document.createTextNode(" · the others will be told"));
      head.appendChild(meta);
      // its author, for a day (a staged comment is simply still theirs)
      const mine = fresh || canEditComment(c, viewerId);
      if (mine && editing === null) {
        head.appendChild(
          tool("✎", fresh ? "Edit this comment" : `Edit this comment — its author can for ${COMMENT_EDIT_HOURS} hours`, () => {
            editing = c;
            paint();
          })
        );
        head.appendChild(
          tool("✕", "Delete this comment", () => {
            const drop = () => {
              if (fresh) staged.splice(staged.indexOf(c), 1);
              else {
                saved = saved.filter((x) => x !== c);
                changed = true;
              }
              paint();
            };
            if (fresh) drop();
            else confirmBar(wrap, "Delete this comment? It goes when the action is saved.", "Delete it", "Keep it", drop);
          })
        );
      }
      row.appendChild(head);
      if (editing === c) {
        const area = el("textarea", "ltk-input ltk-textarea ltk-cmt-box") as HTMLTextAreaElement;
        area.rows = 3;
        area.value = c.text;
        area.setAttribute("aria-label", "Edit the comment");
        const btns = el("div", "ltk-confirm-btns");
        const cancel = el("button", "ltk-btn ltk-btn-secondary", "Cancel") as HTMLButtonElement;
        cancel.type = "button";
        cancel.addEventListener("click", () => {
          editing = null;
          paint();
        });
        const keep = el("button", "ltk-btn ltk-btn-primary", "Done") as HTMLButtonElement;
        keep.type = "button";
        keep.title = "Keep the new wording — it is saved with the action";
        keep.addEventListener("click", () => {
          const text = area.value.trim();
          editing = null;
          if (text !== "" && text !== c.text) {
            if (fresh) c.text = text;
            else {
              const next = editComment(c, text);
              saved = saved.map((x) => (x === c ? next : x));
              touched.add(next);
              changed = true;
            }
          }
          paint();
        });
        btns.append(cancel, keep);
        row.append(area, btns);
        list.appendChild(row);
        setTimeout(() => area.focus(), 0);
        continue;
      }
      row.appendChild(el("div", "ltk-cmt-text", c.text));
      // who it was sent to, when it was (the mark stays through an edit)
      if (c.told) row.appendChild(el("div", "ltk-cmt-told", toldLine(c.told)));
      list.appendChild(row);
    }
    if (editing === null) list.scrollTop = list.scrollHeight;
  };
  wrap.appendChild(list);
  let box: HTMLTextAreaElement | null = null;
  let tellTicked: () => boolean = () => false;
  if (viewer !== null && viewer.whoId !== "") {
    const entry = el("div", "ltk-cmt-entry");
    box = el("textarea", "ltk-input ltk-textarea ltk-cmt-box") as HTMLTextAreaElement;
    box.rows = 2;
    box.placeholder = "Add a comment…";
    box.setAttribute("aria-label", "Add a comment");
    const add = el("button", "ltk-btn ltk-btn-secondary ltk-cmt-add", "Add") as HTMLButtonElement;
    add.type = "button";
    add.title = "Add the comment to the list — it is saved with the action";
    // the tick: off each time, hidden when there is nobody to tell
    let tell: HTMLInputElement | null = null;
    let tellLabel: HTMLElement | null = null;
    if (teller !== null && commentAudience(o.action, viewer.whoId).length > 0) {
      tellLabel = helpName("act.edit.comments.tell", el("label", "ltk-cmt-tell"));
      tell = el("input") as HTMLInputElement;
      tell.type = "checkbox";
      tellLabel.append(tell, el("span", undefined, "Tell the others"));
      const say = () => {
        const names = teller.names(o.action, viewer.whoId);
        tellLabel!.title = `Sends this comment by Teams, with a link to the action, when the action is saved${names.length > 0 ? ` — to ${names.join(", ")}` : ""}.`;
      };
      say();
      // (the host may learn a name a moment after the dialog opens)
      tellLabel.addEventListener("mouseenter", say);
      tell.addEventListener("focus", say);
    }
    tellTicked = () => tell !== null && tell.checked;
    const push = () => {
      const text = box!.value.trim();
      if (text === "") return;
      const c = newComment(viewer, text);
      staged.push(c);
      if (tell !== null && tell.checked) {
        tellSet.add(c);
        tell.checked = false;
      }
      box!.value = "";
      paint();
      box!.focus();
    };
    add.addEventListener("click", push);
    // Ctrl/⌘ + Enter adds; a bare Enter is a new line
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        push();
      }
    });
    if (tellLabel !== null) {
      // under the box, on ONE row: the tick at the left, Add at the
      // right (Ben, 2026-12-09: beside the box they left it too small
      // to write in). The box takes the column's whole width.
      const side = el("div", "ltk-cmt-side");
      side.append(tellLabel, add);
      entry.classList.add("ltk-cmt-entry-tell");
      entry.append(box, side);
    } else entry.append(box, add);
    wrap.appendChild(entry);
  }
  paint();
  return {
    el: wrap,
    apply: (action) => {
      const typed = box !== null && viewer !== null && box.value.trim() !== "" ? [newComment(viewer, box.value)] : [];
      // what is still in the box goes by the tick as it stands
      if (typed.length > 0 && tellTicked()) tellSet.add(typed[0]);
      toTell = [...staged, ...typed].filter((c) => tellSet.has(c));
      if (!changed && staged.length === 0 && typed.length === 0) return;
      action.comments = [...saved, ...staged, ...typed];
    },
    unsaved: () => changed || staged.length > 0 || (box !== null && box.value.trim() !== ""),
    adopt: (c) => {
      if (!saved.includes(c)) saved = [...saved, c];
      paint();
    },
    count: () => saved.length + staged.length,
    announce: (action) => {
      if (teller === null || toTell.length === 0) return;
      const comments = toTell;
      toTell = [];
      teller.tell({ action, comments });
    },
  };
}

/** An inline confirmation inside a dialog's body (one dialog at a time per
 *  host — a second dialog would replace the first). One bar at a time. */
function confirmBar(body: HTMLElement, message: string, yes: string, no: string, onYes: () => void): void {
  body.querySelector(".ltk-confirm")?.remove();
  const bar = el("div", "ltk-confirm");
  bar.setAttribute("role", "alertdialog");
  bar.appendChild(el("div", "ltk-confirm-msg", message));
  const row = el("div", "ltk-confirm-btns");
  const keep = el("button", "ltk-btn ltk-btn-secondary", no) as HTMLButtonElement;
  keep.type = "button";
  keep.addEventListener("click", () => bar.remove());
  const go = el("button", "ltk-btn ltk-btn-danger", yes) as HTMLButtonElement;
  go.type = "button";
  go.addEventListener("click", () => {
    bar.remove();
    onYes();
  });
  row.append(keep, go);
  bar.appendChild(row);
  body.appendChild(bar);
  bar.scrollIntoView({ block: "nearest" });
  keep.focus();
}

interface LinkField {
  el: HTMLElement;
  /** The user's choice: undefined = untouched; null = personal. */
  chosen: () => LinkTarget | null | undefined;
  origin: () => ActionLink | null;
  personalWho: () => string;
  /** The list has arrived (origin and the open-board default are known). */
  loaded: () => boolean;
}

/** "Linked to": a chip naming the ritual or initiative the action belongs
 *  to (✕ unlinks), or a search over both. Taking an existing action off
 *  the card it hangs from is confirmed first. */
function buildLinkField(o: ActionDialogOptions, body: () => HTMLElement, onTouched: () => void, start?: LinkTarget | null): LinkField | null {
  const source = o.links ? () => Promise.resolve(o.links!) : actionLinkProvider();
  if (source === null) return null;
  const wrap = el("div", "ltk-link");
  let ctx: ActionLinkContext | null = null;
  let origin: ActionLink | null = null;
  let chosen: LinkTarget | null | undefined = start;

  const shown = (): ActionLink | null =>
    chosen === undefined ? origin : chosen === null ? { kind: "personal", target: null, cardId: "", cardLabel: "" } : { kind: chosen.kind, target: chosen, cardId: "", cardLabel: "" };

  const choose = (t: LinkTarget | null) => {
    chosen = t;
    onTouched();
    paint();
  };

  const hit = (t: LinkTarget): HTMLElement => {
    const b = el("button", "ltk-link-hit") as HTMLButtonElement;
    b.type = "button";
    b.appendChild(el("span", "ltk-link-hit-title", t.title));
    if (t.detail !== "") b.appendChild(el("span", "ltk-link-hit-detail", t.detail));
    // mousedown, not click: the search box keeps its focus until the pick
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => choose(t));
    return b;
  };

  const paint = () => {
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    const link = shown();
    if (ctx === null || link === null) {
      wrap.appendChild(el("div", "ltk-link-note", "Loading…"));
      return;
    }
    if (link.kind !== "personal") {
      const words = linkLabel(link);
      const chip = el("div", "ltk-link-chip");
      chip.appendChild(el("span", "ltk-link-kind", words.kind));
      chip.appendChild(el("span", "ltk-link-text", words.text));
      const x = el("button", "ltk-link-x", "✕") as HTMLButtonElement;
      x.type = "button";
      x.title = "Unlink";
      x.setAttribute("aria-label", `Unlink from ${words.text}`);
      x.addEventListener("click", () => {
        // an existing action leaves the card it hangs off — say so first
        const offCard = !o.isNew && chosen === undefined && isCardKeyed(o.action.instanceId);
        if (!offCard) return choose(null);
        confirmBar(body(), `Take this action off "${words.text}"? It will no longer show on that card.`, "Take it off", "Keep it there", () => choose(null));
      });
      chip.appendChild(x);
      wrap.appendChild(chip);
      return;
    }
    // no "Personal — not linked…" line (Ben, 2026-11-16): the field is
    // optional and an empty search already says nothing is linked
    const query = textInput("", { placeholder: "Search rituals and initiatives…" });
    query.setAttribute("aria-label", "Link to a ritual or an initiative");
    query.title = "Optional. Left empty, the action is a personal one.";
    query.setAttribute("role", "combobox");
    query.setAttribute("aria-autocomplete", "list");
    query.autocomplete = "off";
    // what the search finds opens UNDER the box, over the column, and
    // scrolls there (Ben, 2026-11-16: listed in the column it stretched
    // the dialog and pushed the comments out of sight) — the same
    // type-ahead as "Search everyone…": ↑ ↓ move, Enter picks, Escape clears
    const box = el("div", "ltk-link-box");
    const results = el("div", "ltk-link-pop");
    results.setAttribute("role", "listbox");
    results.style.display = "none";
    let hits: HTMLElement[] = [];
    let active = 0;
    const close = () => {
      results.style.display = "none";
      query.setAttribute("aria-expanded", "false");
      hits = [];
    };
    const paintActive = () => {
      hits.forEach((h, n) => {
        h.classList.toggle("ltk-link-hit-on", n === active);
        h.setAttribute("aria-selected", String(n === active));
      });
      hits[active]?.scrollIntoView({ block: "nearest" });
    };
    const group = (label: string, list: LinkTarget[]) => {
      if (list.length === 0) return;
      results.appendChild(el("div", "ltk-link-group", label));
      for (const t of list) {
        const b = hit(t);
        b.setAttribute("role", "option");
        hits.push(b);
        results.appendChild(b);
      }
    };
    const renderResults = () => {
      while (results.firstChild) results.removeChild(results.firstChild);
      hits = [];
      // nothing until something is typed (Ben, 2026-09-29: a suggested
      // list cost the dialog too much height)
      if (ctx === null || query.value.trim() === "") return close();
      const found = searchLinkTargets(ctx.targets, query.value);
      group("Rituals", found.rituals);
      group("Initiatives", found.initiatives);
      if (hits.length === 0) results.appendChild(el("div", "ltk-link-note", "Nothing matches."));
      active = Math.min(active, Math.max(0, hits.length - 1));
      results.style.display = "";
      query.setAttribute("aria-expanded", "true");
      paintActive();
      // in one column the field sits low in the dialog: bring the list
      // into view rather than leave it under the fold
      if (hits.length === 0 || active === 0) results.scrollIntoView({ block: "nearest" });
    };
    query.addEventListener("input", () => {
      active = 0;
      renderResults();
    });
    query.addEventListener("focus", () => {
      if (query.value.trim() !== "") renderResults();
    });
    query.addEventListener("blur", () => setTimeout(() => {
      if (document.activeElement !== query) close();
    }, 150));
    query.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (hits.length === 0) return;
        e.preventDefault();
        active = (active + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
        paintActive();
      } else if (e.key === "Enter") {
        // never the dialog's Save: Enter picks the highlighted target
        e.preventDefault();
        (hits[active] as HTMLButtonElement | undefined)?.click();
      }
    });
    onEscape(query, () => {
      if (results.style.display === "none") return false;
      query.value = "";
      close();
      return true;
    });
    box.append(query, results);
    wrap.appendChild(box);
  };

  paint();
  void source()
    .then((c) => {
      ctx = c;
      origin = currentLink(o.action, c.targets, o.linkTarget ?? c.openHome);
      // a link the viewer's list cannot name (a completed or confidential
      // initiative, a stale list) is still named when it is the OPEN board
      if (origin.kind !== "personal" && origin.target === null) {
        const home = (o.action.instanceId !== "" ? o.action.instanceId : (o.linkTarget ?? c.openHome)).split(":")[0];
        if (home !== "" && home === (c.openBoardId ?? o.openBoardId ?? "")) origin = { ...origin, target: boardOnlyTarget(home, c.openBoardTitle ?? "") };
      }
      // on a priority the list does not carry: the host names it
      if (origin.kind === "priority" && origin.target === null && c.resolve) {
        const key = o.action.instanceId !== "" ? o.action.instanceId : (o.linkTarget ?? c.openHome);
        void c.resolve(key).then(
          (t) => {
            if (t === null || origin === null || origin.kind !== "priority" || origin.target !== null) return;
            origin = { ...origin, target: t };
            paint();
          },
          () => undefined
        );
      }
      if (o.isNew && o.linkToOpenBoard === true && start === undefined) {
        // the open board, whether or not the list carries it (findings 1–3)
        const openId = c.openBoardId ?? o.openBoardId ?? null;
        if (openId !== null) chosen = c.targets.find((t) => t.boardId === openId) ?? boardOnlyTarget(openId, c.openBoardTitle ?? "");
      }
      paint();
    })
    .catch(() => {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
      wrap.appendChild(el("div", "ltk-link-note", "Links could not be loaded — the action keeps its current one."));
    });
  return { el: wrap, chosen: () => chosen, origin: () => origin, personalWho: () => ctx?.personalWho ?? "", loaded: () => ctx !== null };
}

/** The raise/edit action dialog (with escalation, completion and cancel). */
/** A small lock for confidential actions, wherever a row or card shows one. */
export function confidentialGlyph(a: LtkAction): HTMLElement | null {
  if (a.confidential !== true) return null;
  const g = el("span", "ltk-conf-glyph", "🔒");
  g.title = "Confidential: seen only by its people, the leaders of those assigned and super admins. A flag for support also shows it to the owner of the board above, and an initiative that asks for endorsement shows it to its owner and sponsor.";
  return g;
}

/** What "Raise and add another" carries into the next form: the due date
 *  and the link stay, the words and the people do not. */
interface Carry {
  due: string;
  card: string | null;
  link: LinkTarget | null | undefined;
  back: (() => void) | null;
  /** How many have been raised in this sitting, said in the title. */
  raised: number;
}

export function openActionDialog(o: ActionDialogOptions, carry?: Carry): void {
  const action = o.action;
  const putBack = carry ? carry.back : (o.over?.setAside() ?? null);
  /** This dialog is done with: the one under it shows again. */
  const goBack = () => {
    if (putBack === null) return;
    o.onBack?.();
    putBack();
  };
  // the next action starts as this one did before anything was typed
  const another = o.isNew && o.onCommit.length > 0 ? (JSON.parse(JSON.stringify(action)) as LtkAction) : null;
  const issue = textInput(action.issue, { placeholder: "Issue" });
  const form = buildActionForm(o.people, o.isNew && o.prefill !== true ? undefined : action, o.isNew);

  // "Flag for support" (issue 4, 2026-11-17 — the tick that read
  // "Escalated", then "Support required"): a button in the title row,
  // beside Message — faint in the flag's colour until pressed, the full
  // colour once the action is flagged. The same field and the same road
  // to the escalation viewer of the board above; saved with the dialog.
  let flagged = action.escalated;
  const flagBtn = helpName("act.edit.flag", el("button", "ltk-btn ltk-flagbtn", "⚑ Flag for support") as HTMLButtonElement);
  flagBtn.type = "button";
  const paintFlag = () => {
    flagBtn.classList.toggle("ltk-flagbtn-on", flagged);
    flagBtn.setAttribute("aria-pressed", String(flagged));
    flagBtn.title = flagged
      ? "This action is flagged: it needs support. It shows ⚑ wherever it is listed and is raised to the board above. Press to take the flag off."
      : "Flag this action as needing support. It shows ⚑ wherever it is listed and is raised to the board above.";
  };
  flagBtn.addEventListener("click", () => {
    flagged = !flagged;
    paintFlag();
  });
  paintFlag();
  // confidential (2026-09-16): creator, assignees, their leaders and super
  // admins only — the row helps say who
  const confChk = checkItem("Confidential");
  helpName("act.edit.confidential", confChk.wrap);
  confChk.box.checked = action.confidential === true;
  confChk.wrap.classList.toggle("ltk-check-on", action.confidential === true);
  confChk.wrap.title = "Seen only by its people, the leaders of those assigned and super admins. A flag for support also shows it to the owner of the board above, and an initiative that asks for endorsement shows it to its owner and sponsor.";

  const comments = buildCommentField(o);

  // the status the action arrived with — what "closing" and "reopening"
  // are measured against, and what the endorsement rule calls prior
  const prior = o.isNew ? null : action.status;
  const wasClosed = action.status === "done" || action.status === "verify";
  // the due date the action arrived with — a move from it is recorded,
  // and a move later may ask why (shared/schema/reschedule.ts). The
  // settings are asked for now so the save does not wait on them.
  const prevDue = o.isNew ? "" : action.due;
  if (prevDue !== "") void currentRescheduleSettings();
  // PDCA toggle (Ben, 2026-08-31): disc + label each — replaces the old
  // Completed checkbox (Closed IS completion). On hold (2026-09-30)
  // pauses: the action stays open and is not overdue while held.
  let pdca: ActionPdca = o.isNew ? (action.pdca ?? "plan") : pdcaOf(action);
  const pdcaWrap = el("div", "ltk-pdca-seg");
  const pdcaBtns = new Map<ActionPdca, HTMLButtonElement>();
  const paintPdca = () => {
    for (const [k, b] of pdcaBtns) b.classList.toggle("ltk-pdca-on", k === pdca);
  };
  for (const state of ACTION_PDCA) {
    const b = el("button", "ltk-pdca-btn") as HTMLButtonElement;
    b.type = "button";
    b.append(pdcaDisc(state, 18, "currentColor"), el("span", undefined, PDCA_LABELS[state]));
    b.addEventListener("click", () => {
      if (state === "closed") {
        if (pdca === "closed") return;
        const left = form.outstanding();
        const close = () => {
          pdca = "closed";
          // every outstanding part is done, and a person ticked from now
          // on arrives done (closingParts.ts)
          form.closing(true);
          paintPdca();
        };
        // a SHARED action is never closed over an outstanding part (Ben,
        // 2026-11-17). Closed used to be greyed while one was; now it
        // ASKS, and a yes does the parts (report 5, 2026-12-13).
        if (left > 0) confirmBar(dlg.body, closeAllQuestion(left, form.fresh()), left === 1 || form.fresh() ? "Close it" : "Complete all and close", "Cancel", close);
        else close();
        return;
      }
      // leaving Closed puts back what closing did: with every part still
      // done the action would close at Save whatever was chosen here
      if (pdca === "closed") form.closing(false);
      pdca = state;
      paintPdca();
    });
    pdcaBtns.set(state, b);
    pdcaWrap.appendChild(b);
  }
  paintPdca();
  // Closed and the parts keep in step: a circle un-ticked by hand while
  // Closed is chosen leaves a part outstanding, so the state goes to Do.
  // (The last circle ticked still closes the action by itself, at Save.)
  const gateClosed = () => {
    const left = form.outstanding();
    const closedBtn = pdcaBtns.get("closed");
    if (closedBtn) closedBtn.title = left > 0 ? `${left} ${left === 1 ? "person has" : "people have"} not completed their part — Closed asks before completing ${left === 1 ? "it" : "them all"}` : "";
    if (left > 0 && pdca === "closed") {
      pdca = "do";
      paintPdca();
    }
  };
  form.onPeople(gateClosed);
  gateClosed();

  // linked card: which card this action hangs off — re-linkable when the
  // host offers targets (the board's ＋ Action road)
  let linkSel: HTMLSelectElement | null = null;
  const origin = o.linkTarget ?? "";
  if (o.linkTargets !== undefined && o.linkTargets.length > 1) {
    // an origin the list doesn't know (a removed card, another board's
    // channel) stays selectable — otherwise an untouched save would
    // silently re-link to the first option
    const targets =
      origin !== "" && !o.linkTargets.some((t) => t.key === origin)
        ? [{ key: origin, label: "(current link)" }, ...o.linkTargets]
        : o.linkTargets;
    linkSel = selectInput(
      origin !== "" ? origin : targets[0].key,
      targets.map((t) => ({ value: t.key, label: t.label }))
    );
    if (carry?.card) linkSel.value = carry.card;
  }

  // linked to (2026-09-29): one ritual or one initiative, or nothing.
  // A changed link MOVES the action; the within-board card select then
  // has nothing to say and hides.
  let linkRow: HTMLElement | null = null;
  const linkField: LinkField | null = o.noLinkField === true ? null : buildLinkField(
    o,
    () => dlg.body,
    () => {
      if (linkRow !== null) linkRow.style.display = "none";
    },
    carry?.link
  );
  if (carry) form.setDue(carry.due);

  let asking = false;
  let more = false;
  const save = () => {
    // what, who and when for a new action; some words for an old one.
    // The button is disabled until then (below) — this is the same rule
    // for a press that reaches here another way (Enter in a field).
    if (form.missing({ issue: issue.value }).length > 0) return;
    const nextDue = form.due();
    if (prevDue === "" || nextDue === prevDue) return commit(null);
    if (asking) return;
    asking = true;
    void currentRescheduleSettings().then((s) => {
      asking = false;
      if (dueMove(prevDue, nextDue, action, s.policy) !== "ask") return commit("");
      rescheduleBar(dlg.body, prevDue, nextDue, reasonChoices(s), (reason) => commit(reason));
    });
  };
  /** `moved`: null = the due date did not move; otherwise the reason
   *  given ("" when none was asked for). */
  const commit = (moved: string | null) => {
    action.issue = issue.value.trim();
    action.pdca = pdca;
    // Closed IS completion; leaving Closed reopens. An untouched state
    // keeps the status (awaiting endorsement / in-progress survive).
    if (pdca === "closed" && !wasClosed && action.status !== "cancelled") action.status = "done";
    else if (pdca !== "closed" && wasClosed) action.status = "open";
    // the kanban's column follows the state chosen here (report 21):
    // Plan and On hold are To do; Do, Check and Act are Doing
    alignPdca(action, "pdca");
    action.escalated = flagged;
    action.confidential = confChk.box.checked ? true : undefined;
    form.apply(action); // after status, so assignee done flags match
    // a shared action is never closed over outstanding parts (the rule,
    // holdOpenUntilAllParts) — and parts ticked here that complete one
    // close it (settleFromParts) — before the endorsement rule reads
    // the status
    holdOpenUntilAllParts(action);
    if (!o.isNew && action.status !== "cancelled") settleFromParts(action, { reopen: false });
    // what was written here, the box's text included
    comments.apply(action);
    // endorsement: closing on an initiative that asks for it waits for
    // its endorser — unless an endorser is the one closing
    const who = o.viewer ?? actionViewer();
    if (who !== null) applyEndorsementRule(action, prior, endorsementFor(action), who, new Date().toISOString());
    if (moved !== null) recordDueMove(action, prevDue, who, moved, new Date().toISOString());
    const linkedNow = linkField?.origin() ?? null;
    let picked = linkField?.chosen();
    // the list has not arrived but the host knows the open board: a new
    // action still links to it (finding 4 — a fast save landed personal)
    if (o.isNew && o.linkToOpenBoard === true && picked === undefined && linkField !== null && !linkField.loaded() && (o.openBoardId ?? "") !== "") {
      picked = boardOnlyTarget(o.openBoardId ?? "", "");
    }
    const moves = picked !== undefined && (linkedNow === null ? picked !== null : linkChanges(linkedNow, picked));
    if (moves && picked !== undefined) {
      applyLink(action, picked, linkField!.personalWho());
    } else if (linkSel !== null) {
      action.instanceId = linkSel.value;
      // moved to another card: drop the origin's element context so it
      // reads as a card-level action of its new home
      if (linkSel.value !== origin) action.context = { source: "card", sourceId: "" };
    }
    dlg.close();
    o.onCommit(action);
    comments.announce(action);
    if (more && another !== null) {
      const next: LtkAction = { ...another, id: newId("a") };
      openActionDialog({ ...o, action: next }, { due: action.due, card: linkSel?.value ?? null, link: linkField?.chosen(), back: putBack, raised: (carry?.raised ?? 0) + 1 });
    } else goBack();
    // an existing action that left its home: the list it left refreshes
    if (moves && !o.isNew) window.dispatchEvent(new CustomEvent(ACTION_MOVED_EVENT, { detail: { id: action.id } }));
  };

  // the footer is Close and Save alone (Ben, 2026-11-17): Message,
  // Duplicate and Cancel this action are the title row's ⋮ menu
  const buttons = [];
  const cancelAction = () =>
    // confirmed first (Ben, 2026-09-29) — one stray click used to
    // cancel the action outright
    confirmBar(dlg.body, "Cancel this action? It is marked cancelled and leaves the open lists.", "Yes, cancel it", "Keep the action", () => {
      action.status = "cancelled";
      dlg.close();
      o.onCommit(action);
      goBack();
    });
  const duplicate = (dup: (copy: LtkAction) => void) => {
    // the copy is of the action AS SAVED; what is typed here and not
    // saved stays here — asked about, like Close
    const go = () => {
      dlg.close();
      dup(duplicateAction(action));
    };
    if (!comments.unsaved()) return go();
    confirmBar(dlg.body, "A comment you wrote or changed has not been saved. Duplicate without it?", "Duplicate anyway", "Keep editing", go);
  };
  buttons.push({
    label: o.isNew ? "Cancel" : "Close",
    kind: "secondary" as const,
    // a comment written and not saved is asked about, never lost quietly
    onClick: () => {
      const leave = () => {
        dlg.close();
        goBack();
      };
      if (!comments.unsaved()) return leave();
      confirmBar(dlg.body, "A comment you wrote or changed has not been saved. Leave without it?", "Leave without saving", "Keep editing", leave);
    },
  });
  if (another !== null) {
    buttons.push({
      label: "Raise and add another",
      kind: "secondary" as const,
      onClick: () => {
        more = true;
        save();
        more = false;
      },
    });
  }
  buttons.push({
    label: o.isNew ? "Raise" : "Save",
    kind: "primary" as const,
    onClick: save,
  });

  // the layout (Ben, 2026-11-16: the dialog had grown past two screens):
  // wide enough for two columns — the action on the left, its
  // conversation and record on the right — and one column on a phone.
  // The split follows the dialog's OWN width (a container query on the
  // body), so it is right wherever the dialog is hosted.
  const dlg = openDialog({
    host: o.host,
    title: o.isNew ? `Raise action${carry ? ` \u00b7 ${carry.raised} raised` : ""}` : "Edit action",
    help: helpPopup("act.edit"),
    buttons,
    // wide enough for Start, Due and the two flags to share a row
    maxWidth: 940,
  });
  dlg.body.classList.add("ltk-act-body");
  // Raise / Save waits for what the action needs (Ben, 2026-11-18): the
  // button is disabled until the starred fields are filled, and says
  // what is still to do when the pointer rests on it
  const footBtns = Array.from(dlg.root.querySelectorAll<HTMLButtonElement>(".ltk-dialog-footer button"));
  const saveBtns = footBtns.slice(another !== null ? -2 : -1);
  if (another !== null && saveBtns.length === 2) helpName("act.edit.another", saveBtns[0]);
  if (saveBtns.length > 0) helpName("act.edit.save", saveBtns[saveBtns.length - 1]);
  const syncSave = () => {
    const missing = form.missing({ issue: issue.value });
    for (const b of saveBtns) {
      b.disabled = missing.length > 0;
      b.title = missing.length > 0 ? `Still needed: ${missing.join(", ")}` : "";
    }
  };
  form.onRequiredChange(syncSave);
  issue.addEventListener("input", syncSave);
  syncSave();
  // the title row's tools: "✉ Message" on a saved action (issue 6 — tell
  // someone about it by Teams or email, the host's own notify panel),
  // then "⚑ Flag for support"
  const boxEl = dlg.root.querySelector<HTMLElement>(".ltk-dialog");
  const titleEl = dlg.root.querySelector<HTMLElement>(".ltk-dialog-title");
  if (titleEl) {
    const text = titleEl.textContent ?? "";
    titleEl.textContent = "";
    titleEl.classList.add("ltk-dialog-title-row");
    titleEl.appendChild(el("span", undefined, text));
    const tools = el("span", "ltk-act-titletools");
    tools.appendChild(flagBtn);
    // ⋮ — the things done ABOUT a saved action rather than to its
    // fields: message someone, duplicate it, cancel it
    const items: { label: string; danger?: boolean; run: () => void }[] = [];
    const messenger = o.isNew ? null : actionMessenger();
    if (messenger !== null) items.push({ label: "✉ Message about this action…", run: () => messenger({ host: o.host, action, onSent: (c) => comments.adopt(c) }) });
    if (!o.isNew && o.onDuplicate !== undefined) {
      const dup = o.onDuplicate;
      items.push({ label: "Duplicate…", run: () => duplicate(dup) });
    }
    if (!o.isNew) items.push({ label: "Cancel this action…", danger: true, run: cancelAction });
    if (items.length > 0) {
      const wrap = el("span", "ltk-kebab ltk-kebab-inbar ltk-act-kebab");
      const kebab = helpName("act.edit.more", el("button", "ltk-kebab-btn", "⋮") as HTMLButtonElement);
      kebab.type = "button";
      kebab.title = "Message · Duplicate · Cancel this action";
      kebab.setAttribute("aria-label", "More about this action");
      kebab.setAttribute("aria-haspopup", "menu");
      const menu = el("div", "ltk-kebab-menu");
      menu.setAttribute("role", "menu");
      menu.style.display = "none";
      const shut = () => {
        menu.style.display = "none";
        kebab.setAttribute("aria-expanded", "false");
      };
      for (const item of items) {
        const mi = el("button", "ltk-kebab-item" + (item.danger === true ? " ltk-kebab-item-danger" : ""), item.label) as HTMLButtonElement;
        mi.type = "button";
        mi.setAttribute("role", "menuitem");
        mi.addEventListener("click", () => {
          shut();
          item.run();
        });
        menu.appendChild(mi);
      }
      kebab.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.style.display === "none";
        menu.style.display = open ? "block" : "none";
        kebab.setAttribute("aria-expanded", String(open));
      });
      // a press anywhere else in the dialog closes the menu
      dlg.root.addEventListener("pointerdown", (e) => {
        if (!wrap.contains(e.target as Node)) shut();
      });
      wrap.append(kebab, menu);
      tools.appendChild(wrap);
      // the problem ladder (cards proposal 2026-12-15, piece 3): a saved
      // action under a problem carries its number, which opens it; one
      // that may be made a problem is offered it HERE, apart from the
      // flag in the title row. The host answers once its problems are read.
      const road = o.isNew ? null : actionProblemRoad();
      if (road !== null) {
        const showMark = (m: ActionProblemMark) => {
          const mark = helpName("act.edit.problem", el("button", "ltk-act-problemmark", m.label) as HTMLButtonElement);
          mark.type = "button";
          mark.title = `Under problem ${m.label}: ${m.title}. Open it.`;
          mark.addEventListener("click", m.open);
          tools.insertBefore(mark, tools.firstChild);
        };
        void road
          .state(action)
          .then((st) => {
            if (st.under) return showMark(st.under);
            if (!st.offered) return;
            const mi = el("button", "ltk-kebab-item", "Make this a problem\u2026") as HTMLButtonElement;
            mi.type = "button";
            mi.setAttribute("role", "menuitem");
            mi.title = "The issue needs a plan: a problem is raised, and this action stays as its first containment action";
            mi.addEventListener("click", () => {
              shut();
              road.make({
                action,
                onMade: (m) => {
                  mi.remove();
                  showMark(m);
                },
              });
            });
            // above "Cancel this action…", which stays last
            menu.insertBefore(mi, menu.lastElementChild);
          })
          .catch(() => undefined);
      }
    }
    titleEl.appendChild(tools);
  }
  const grid = el("div", "ltk-act-grid");
  const main = el("div", "ltk-act-main");
  // the RIGHT side — the link, the conversation, the attachments — can
  // be folded away (Ben, 2026-11-17): a round button on the divider
  // hides it; a slim rail with the counts brings it back. The choice is
  // the person's, kept in this browser.
  const sideWrap = el("div", "ltk-act-side");
  const side = el("div", "ltk-act-sidebody");
  const hideSide = helpName("act.edit.side", el("button", "ltk-act-sidehide", "›") as HTMLButtonElement);
  hideSide.type = "button";
  hideSide.title = "Hide the link, comments and attachments";
  hideSide.setAttribute("aria-label", hideSide.title);
  const rail = helpName("act.edit.side", el("button", "ltk-act-rail") as HTMLButtonElement);
  rail.type = "button";
  rail.title = "Show the link, comments and attachments";
  rail.setAttribute("aria-label", rail.title);
  sideWrap.append(hideSide, side, rail);
  grid.append(main, sideWrap);
  dlg.body.appendChild(grid);
  let attachmentCount = 0;
  const SIDE_KEY = "ltk.actionSide";
  let sideClosed = false;
  try {
    sideClosed = window.localStorage.getItem(SIDE_KEY) === "closed";
  } catch {
    sideClosed = false;
  }
  const paintSide = () => {
    grid.classList.toggle("ltk-act-grid-folded", sideClosed);
    hideSide.setAttribute("aria-expanded", String(!sideClosed));
    // a folded dialog is as wide as its one column needs
    // (still wide enough for the form's own wide layout — the people
    // three across, the PDCA row in one line — with the rail beside it)
    if (boxEl) boxEl.style.width = `min(${sideClosed ? 800 : 940}px, calc(100% - 32px))`;
    while (rail.firstChild) rail.removeChild(rail.firstChild);
    rail.appendChild(el("span", "ltk-act-rail-chev", "‹"));
    const said = comments.count();
    if (said > 0) rail.appendChild(el("span", "ltk-act-rail-badge", `💬 ${said}`));
    if (attachmentCount > 0) rail.appendChild(el("span", "ltk-act-rail-badge", `📎 ${attachmentCount}`));
    rail.appendChild(el("span", "ltk-act-rail-label", o.isNew ? "Link · Comments" : "Link · Comments · Attachments"));
  };
  const setSide = (closed: boolean) => {
    sideClosed = closed;
    try {
      window.localStorage.setItem(SIDE_KEY, closed ? "closed" : "open");
    } catch {
      /* the choice lasts for this dialog only */
    }
    paintSide();
  };
  hideSide.addEventListener("click", () => setSide(true));
  rail.addEventListener("click", () => setSide(false));
  // LEFT — the action itself: what, who, when, its state
  main.appendChild(helpName("act.edit.issue", fieldRow("Issue", issue)));
  main.appendChild(form.el);
  // Confidential shares the dates' row (Ben, 2026-11-17: with the
  // support flag gone to the title row it fits beside Start and Due)
  const flags = el("div", "ltk-act-flags");
  flags.append(confChk.wrap);
  form.dates.appendChild(flags);
  // RIGHT — where it is linked, then the conversation (Ben, 2026-11-16:
  // "Linked to" beside Issue threw the top row out of line; it is
  // optional and sits here). One column: it follows the action.
  if (linkField !== null) {
    const linked = helpName("act.edit.linked", fieldRow("Linked to (optional)", linkField.el));
    linked.classList.add("ltk-act-linked");
    side.appendChild(linked);
  }
  if (linkSel !== null) {
    linkRow = helpName("act.edit.card", fieldRow(o.linkLabel ?? "Linked card", linkSel));
    side.appendChild(linkRow);
    // a link carried over was chosen by hand, and hid this as it does
    if (carry && carry.link !== undefined) linkRow.style.display = "none";
  }
  const state = helpName("act.edit.pdca", el("div", "ltk-field"));
  state.append(el("div", "ltk-field-label", "PDCA state"), pdcaWrap);
  pdcaWrap.classList.add("ltk-act-pdca");
  main.appendChild(state);
  if (!o.isNew && awaitingEndorsement(action)) {
    // the work is done and waits: say so, and hand the endorser their
    // two steps (off an endorsing initiative anyone may verify, as the
    // board's Verify column always allowed)
    const ctx = endorsementFor(action);
    const who = o.viewer ?? actionViewer();
    const may = who !== null && (ctx === null || !ctx.on || ctx.mine);
    const wait = helpName("act.edit.endorse", el("div", "ltk-endorse"));
    wait.appendChild(el("div", "ltk-endorse-msg", "◐ Awaiting endorsement — the work is done."));
    if (may) {
      const row = el("div", "ltk-confirm-btns");
      const back = el("button", "ltk-btn ltk-btn-secondary", "Send back…") as HTMLButtonElement;
      back.type = "button";
      back.addEventListener("click", () =>
        reasonBar(dlg.body, "Send this action back? It reopens for the people assigned.", "What still needs doing", "Send back", (reason) => {
          sendBack(action, who!, new Date().toISOString(), reason);
          comments.apply(action);
          dlg.close();
          o.onCommit(action);
          comments.announce(action);
          goBack();
        })
      );
      const ok = el("button", "ltk-btn ltk-btn-primary", "Endorse") as HTMLButtonElement;
      ok.type = "button";
      ok.addEventListener("click", () => {
        endorse(action, who!, new Date().toISOString());
        comments.apply(action);
        dlg.close();
        o.onCommit(action);
        comments.announce(action);
        goBack();
      });
      row.append(back, ok);
      wait.appendChild(row);
    } else {
      wait.appendChild(el("div", "ltk-endorse-note", "It closes when the initiative's owner, its sponsor or an admin endorses it."));
    }
    main.appendChild(wait);
  } else if (!o.isNew && action.status === "done" && action.verified) {
    main.appendChild(el("div", "ltk-endorse-note", `✓ Endorsed${action.verified.who !== "" ? ` by ${action.verified.who}` : ""} · ${action.verified.when.slice(0, 10)}`));
  }
  // the side: the conversation, then the record of its due date
  const count = action.comments.length;
  side.appendChild(el("div", "ltk-field-label", count > 0 ? `Comments · ${count}` : "Comments"));
  side.appendChild(helpName("act.edit.comments", comments.el));
  if (!o.isNew && dueMoves(action).length > 0) side.appendChild(dueMoveSummary(action));
  // attachments & links (issue 5, 2026-11-17): evidence on the action —
  // the host's list, on an action that exists (it hangs off its id)
  const attach = o.isNew ? null : actionAttachments();
  if (attach !== null) {
    const slot = helpName("act.edit.attach", el("div", "ltk-act-attach"));
    side.appendChild(slot);
    const stop = attach(slot, action, (n) => {
      attachmentCount = n;
      paintSide();
    });
    // the list goes when the dialog does, however it is closed
    const gone = new MutationObserver(() => {
      if (dlg.root.isConnected) return;
      gone.disconnect();
      stop();
    });
    if (dlg.root.parentNode) gone.observe(dlg.root.parentNode, { childList: true });
  }
  paintSide();
  form.focus();
}

export interface ActionListOptions {
  /** The dialog the list is in: it is set aside while one action is open
   *  and comes back, brought up to date, when that one goes. */
  dialog: DialogHandle;
  host: HTMLElement;
  /** The actions as they stand NOW, asked at every paint. */
  actions: () => LtkAction[];
  people: Person[];
  doneColor: string;
  readOnly?: boolean;
  /** "Actions" unless the card has its own word ("Treatments"). */
  heading?: string;
  /** Said in place of rows. Omitted: nothing. */
  emptyText?: string;
  linkTargets?: { key: string; label: string }[];
  linkTarget?: string;
  /** A new action for this list, and how it joins the card's own.
   *  Omitted: nothing can be raised here. */
  raise?: { fresh: () => LtkAction; add: (a: LtkAction) => void };
  /** Draw "＋ Raise action" under the rows; off where it is in the
   *  dialog's footer. */
  raiseButton?: boolean;
  onChanged: () => void;
}

/** A card's own actions inside a dialog: its list, or the form of the
 *  thing they hang from. THE one such list (2026-12-29: nine cards had
 *  written it, and an action saved from it dropped the person on the
 *  card, with what they had typed in the form gone). */
export function actionList(o: ActionListOptions): { el: HTMLElement; raise: () => void } {
  const box = el("div", "ltk-act-list");
  const open = (action: LtkAction, isNew: boolean, onCommit: (saved: LtkAction) => void) =>
    openActionDialog({
      host: o.host,
      action,
      people: o.people,
      isNew,
      linkTargets: o.linkTargets,
      linkTarget: !isNew && action.instanceId !== "" ? action.instanceId : o.linkTarget,
      over: o.dialog,
      onBack: paint,
      onCommit,
    });
  const raise = () => {
    const road = o.raise;
    if (!road) return;
    open(road.fresh(), true, (saved) => {
      road.add(saved);
      o.onChanged();
    });
  };
  const paint = () => {
    while (box.firstChild) box.removeChild(box.firstChild);
    const live = o.actions();
    const heading = o.heading ?? "Actions";
    box.appendChild(sectionLabel(live.length > 0 ? `${heading} (${live.length})` : heading));
    for (const a of live) {
      box.appendChild(
        actionRow(a, {
          doneColor: o.doneColor,
          readOnly: o.readOnly,
          onChanged: () => o.onChanged(),
          onEdit: (act) => open(act, false, () => o.onChanged()),
        })
      );
    }
    if (live.length === 0 && o.emptyText !== undefined) box.appendChild(el("div", "ltk-act-listempty", o.emptyText));
    if (o.raise && o.raiseButton === true) {
      const b = el("button", "ltk-btn ltk-btn-secondary", "＋ Raise action") as HTMLButtonElement;
      b.type = "button";
      b.addEventListener("click", raise);
      box.appendChild(b);
    }
  };
  paint();
  return { el: box, raise };
}

export interface ActionManagerOptions {
  host: HTMLElement;
  /** Optional re-link targets, handed to the raise/edit dialogs. */
  linkTargets?: { key: string; label: string }[];
  linkTarget?: string;
  /** The card's action set — mutated in place (new pushed, edits
   *  applied). A function where the card's array may be replaced. */
  actions: LtkAction[] | (() => LtkAction[]);
  /** Component kind stamped on new actions ("fishbone", "kpitrend"…). */
  source: string;
  /** The element the actions hang off — a cause / node id, "" for card-level. */
  sourceId: string;
  /** Prefill for a new action's issue (e.g. the cause text / node label). */
  seedIssue?: string;
  hint?: string;
  people: Person[];
  doneColor: string;
  readOnly?: boolean;
  /** The card's "Disable actions" setting: existing actions stay listed,
   *  completable and editable, but nothing new can be raised. */
  canRaise?: boolean;
  title?: string;
  /** Persist + refresh after any change (raise / edit / complete / cancel). */
  onChanged: () => void;
}

/**
 * The shared "actions for X" surface: lists this source's live actions with a
 * complete circle and edit, plus a Raise button. When there are none (and the
 * card is editable) it goes straight to the raise dialog. Used for per-element
 * actions (Fishbone causes, Process-map nodes) and card-level ones (KPI trend,
 * Pareto) alike — sourceId "" is the card bucket.
 */
export function openActionManager(o: ActionManagerOptions): void {
  const canRaise = (o.canRaise ?? true) && !o.readOnly;
  const all = () => (typeof o.actions === "function" ? o.actions() : o.actions);
  const live = () => all().filter((a) => a.context.sourceId === o.sourceId && a.status !== "cancelled");
  const fresh = () => {
    const action = newAction({ source: o.source, sourceId: o.sourceId, hint: o.hint });
    if (o.seedIssue) action.issue = o.seedIssue;
    return action;
  };
  if (live().length === 0 && canRaise) {
    // nothing to list: straight to the form, and from it to the card
    openActionDialog({
      host: o.host,
      action: fresh(),
      people: o.people,
      isNew: true,
      linkTargets: o.linkTargets,
      linkTarget: o.linkTarget,
      onCommit: (saved) => {
        all().push(saved);
        o.onChanged();
      },
    });
    return;
  }
  const dlg = openDialog({
    host: o.host,
    title: o.title ?? "Actions",
    help: helpPopup("act.list"),
    buttons: [
      { label: "Close", kind: "secondary" as const, onClick: () => dlg.close() },
      ...(canRaise ? [{ label: "＋ Raise action", kind: "primary" as const, onClick: () => list.raise() }] : []),
    ],
  });
  const list = actionList({
    dialog: dlg,
    host: o.host,
    actions: live,
    people: o.people,
    doneColor: o.doneColor,
    readOnly: o.readOnly,
    linkTargets: o.linkTargets,
    linkTarget: o.linkTarget,
    raise: canRaise ? { fresh, add: (a) => all().push(a) } : undefined,
    onChanged: o.onChanged,
  });
  const add = canRaise ? dlg.root.querySelector<HTMLElement>(".ltk-dialog-footer .ltk-btn-primary") : null;
  if (add !== null) helpName("act.list.raise", add);
  dlg.body.appendChild(list.el);
}
