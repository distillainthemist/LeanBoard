// A problem's own dialog (cards proposal 2026-12-15, piece 3, stage A):
// raise one, or open one — category, issue, containment, countermeasure,
// who, due, status, and (once it exists) its updates and attachments.
// The form fills the popup's width in two columns (Ben's "use the
// space"); Category and Issue carry the red asterisk and Save is held
// until both are given — the standing way to mark a required field.
// Anyone who can use the board may raise, change and close a problem
// (walk item 2, Ben's second answer): the dialog asks nothing of rights
// beyond `canEdit`, which is the board's own read-only switch.

import { el, clear } from "../../../shared/ui/dom";
import { ActionPdca, ACTION_PDCA, PDCA_LABELS } from "../../../shared/schema/actions";
import { todayIso } from "../../../shared/schema/id";
import { OrgRef, orgName, orgPath } from "../../../shared/schema/orgAddress";
import { pdcaDisc } from "../../../shared/ui/actionUi";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import type { Initiative } from "../improvement/initiativeModel";
import { categoriesOnOffer, isProblem, ProblemCategory, problemErrors, problemNo, problemOrg, startingCategory } from "./model";

import { matchesWho } from "../../../shared/schema/personMatch";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

export interface ProblemDialogOpts {
  /** The problem to open; absent = raise a new one at `org`. */
  problem?: Initiative;
  org: OrgRef;
  /** A new problem's raising place, when it is not `org` itself: the
   *  team on shift, on a board several teams share. */
  raisedAt?: OrgRef;
  categories: ProblemCategory[];
  /** The categories the CARD it is opened from shows (its filter);
   *  empty or absent = every category. The choice is among these. */
  onlyCategories?: string[];
  /** Who may be named as its owner: the meeting's people first. */
  people: { whoId: string; who: string }[];
  actor: { whoId: string; who: string };
  canEdit: boolean;
  /** Something was saved: the list behind should read again. */
  onChanged: () => void;
  /** Where an action raised under this problem lives: the card's own
   *  key ("board:card"), so the meeting's board shows it. "" or absent =
   *  the raiser's own list. */
  actionHome?: string;
  /** A NEW problem that arrives part filled — an action being made a
   *  problem (walk item 6): its issue, its person. */
  prefill?: { issue: string; who: { whoId: string; who: string } | null };
  /** …and that action's id: it becomes the problem's first containment
   *  action as the problem is raised. */
  firstAction?: string;
  /** A new problem was raised (before the dialog closes). */
  onRaised?: (i: Initiative) => void;
}

const req = (): HTMLElement => {
  const s = el("span", "app-pb-req", "*");
  s.title = "Required";
  return s;
};
const field = (label: string, control: HTMLElement, required = false): HTMLElement => {
  const f = el("label", "app-pb-field");
  const l = el("span", "app-pb-label", label);
  if (required) l.appendChild(req());
  f.append(l, control);
  return f;
};

/** The LOCAL day of a moment, as the card shows it. */
const localDay = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function openProblemDialog(o: ProblemDialogOpts): void {
  let i = o.problem;
  const made = i !== undefined && !isProblem(i); // an initiative now: its plan is history
  const editable = o.canEdit && !made;
  const scrim = el("div", "app-modal-overlay");
  // pinned footer (`.app-modal-pinned`): the body scrolls, Save stays
  // in view — found on the message's popup, which copied this one
  const dlg = el("div", "app-modal app-modal-wide app-modal-pinned app-pb-dialog");
  const body = el("div", "app-cp-modal-body app-pb-body");
  const close = () => scrim.remove();

  let teardown: () => void = () => undefined;
  const head = el("div", "app-pb-head");
  const title = el("div", "app-modal-title", i ? `${problemNo(i.problem?.no ?? 0) || "Problem"}` : "New problem");
  const sub = el("div", "app-pb-sub", orgPath(i ? problemOrg(i) : o.org).slice(1).map(orgName).join(" › "));
  // a new problem on a board several teams share: the team on shift
  if (!i && o.raisedAt && o.raisedAt.team !== "") sub.textContent += ` · on ${o.raisedAt.team}’s shift`;
  if (i?.problem) sub.textContent += ` · raised ${i.problem.raisedOn}${i.problem.raisedBy.who !== "" ? ` by ${i.problem.raisedBy.who}` : ""}`;
  if (made) sub.textContent += " · now an initiative";
  // the flag and, behind ⋮, assigning down (stage D) — for a problem
  // that exists; the flag's own line stands under the title
  const tools = el("div", "app-pb-headtools");
  const flagStrip = el("div", "app-pb-flagstrip");
  head.append(title, sub, tools, helpButton("card.problems.edit", dlg));
  dlg.append(head, flagStrip, body);
  if (i && i.rowId) {
    void import("./problemHead").then((m) => {
      if (!scrim.isConnected || !i) return;
      m.mountProblemTools({
        tools,
        strip: flagStrip,
        problem: () => i as Initiative,
        onProblem: (next) => {
          i = next;
        },
        viewOrg: o.org,
        actor: o.actor,
        canEdit: editable,
        onChanged: o.onChanged,
        closeDialog: () => {
          teardown();
          close();
        },
      });
    });
  }

  // ---- the fields, two columns --------------------------------------------
  const p = i?.problem;
  const category = el("select", "app-input") as HTMLSelectElement;
  const offered = categoriesOnOffer(o.categories, p?.category ?? "", o.onlyCategories ?? []);
  for (const c of [{ key: "", label: "Choose…" }, ...offered]) {
    const opt = el("option", undefined, c.label) as HTMLOptionElement;
    opt.value = c.key;
    category.appendChild(opt);
  }
  // a new problem on a card set to ONE category starts with it chosen
  category.value = p?.category ?? startingCategory(offered);
  const area = (value: string, placeholder: string, rows: number): HTMLTextAreaElement => {
    const t = el("textarea", "app-input app-pb-text") as HTMLTextAreaElement;
    t.value = value;
    t.placeholder = placeholder;
    t.rows = rows;
    return t;
  };
  const issue = area(i ? i.description || i.title : (o.prefill?.issue ?? ""), "What is going wrong?", 3);
  const containment = area(p?.containment ?? "", "What is being done to contain it", 3);
  const countermeasure = area(p?.countermeasure ?? "", "What will stop it happening again", 3);
  const due = el("input", "app-input") as HTMLInputElement;
  due.type = "date";
  due.value = p?.due ?? "";
  // the day it was raised can be set (Ben, 2026-12-16): a problem is
  // often written up after the shift that found it. Never a day to come.
  const raised = el("input", "app-input") as HTMLInputElement;
  raised.type = "date";
  raised.max = todayIso();
  raised.value = p?.raisedOn || todayIso();

  // who: one person, by the app's one type-ahead
  let who: { whoId: string; who: string } | null = i ? (i.roles.owner ?? [])[0] ?? null : (o.prefill?.who ?? null);
  const whoPick = buildTypeAhead({
    placeholder: "Type a name…",
    label: "Who owns this problem",
    inputClass: "app-input",
    keepText: true,
    listOnFocus: o.people.length <= 50,
    noneWords: "No one matches.",
    local: (q) =>
      o.people
        .filter((x) => matchesWho(q, x))
        .map((x) => ({
          label: x.who,
          run: () => {
            who = { whoId: x.whoId, who: x.who };
            whoPick.input.value = x.who;
          },
        })),
  });
  whoPick.input.value = who?.who ?? "";
  // a name typed away from a pick is no owner
  whoPick.input.addEventListener("input", () => {
    if (who && whoPick.input.value.trim() !== who.who) who = null;
  });

  // status: the action's six states and the same disc, set by hand
  let pdca: ActionPdca = p?.pdca ?? "plan";
  const states = el("div", "app-pb-states");
  const paintStates = () => {
    clear(states);
    for (const s of ACTION_PDCA) {
      const b = el("button", "app-btn app-pb-state" + (s === pdca ? " app-pb-state-on" : "")) as HTMLButtonElement;
      b.type = "button";
      b.disabled = !editable;
      b.setAttribute("aria-pressed", String(s === pdca));
      b.append(pdcaDisc(s, 14), el("span", undefined, PDCA_LABELS[s]));
      b.addEventListener("click", () => {
        pdca = s;
        paintStates();
      });
      states.appendChild(b);
    }
  };
  paintStates();

  for (const c of [category, issue, containment, countermeasure, due, raised, whoPick.input]) (c as HTMLInputElement).disabled = !editable;

  const cols = el("div", "app-pb-cols");
  const left = el("div", "app-pb-col");
  // each part's ACTIONS stand under its words (stage C), once the
  // problem exists: an action needs a problem to be under
  const containmentActs = el("div", "app-pb-actshost");
  const countermeasureActs = el("div", "app-pb-actshost");
  left.append(
    field("Issue", issue, true),
    helpName("card.problems.edit.contain", field("Containment", containment)),
    helpName("card.problems.edit.actions", containmentActs),
    helpName("card.problems.edit.counter", field("Countermeasure", countermeasure)),
    helpName("card.problems.edit.actions", countermeasureActs)
  );
  if (i && i.rowId) {
    void import("./problemActions").then((m) => {
      if (!scrim.isConnected || !i) return;
      const reads: (() => void)[] = [];
      const mount = (host: HTMLElement, part: "containment" | "countermeasure") =>
        m.mountPartActions({
          host,
          part,
          problem: () => i as Initiative,
          onProblem: (next) => {
            i = next;
            // an action moved between the parts: both lists read again
            for (const r of reads) r();
          },
          home: o.actionHome ?? "",
          people: o.people,
          actor: o.actor,
          canEdit: o.canEdit,
          onChanged: o.onChanged,
        });
      reads.push(mount(containmentActs, "containment"), mount(countermeasureActs, "countermeasure"));
    });
  }
  const right = el("div", "app-pb-col");
  const pair = el("div", "app-pb-pair");
  pair.append(field("Category", category, true), field("Who", whoPick.el));
  const dates = el("div", "app-pb-pair");
  dates.append(helpName("card.problems.edit.raised", field("Raised", raised)), field("Due", due));
  right.append(pair, dates, helpName("card.problems.edit.status", field("Status", states)));
  cols.append(left, right);
  body.appendChild(cols);

  // ---- updates and attachments: once the problem exists -------------------
  const extras = el("div", "app-pb-cols app-pb-extras");
  const mountExtras = () => {
    clear(extras);
    teardown();
    teardown = () => undefined;
    const cur = i;
    if (!cur || !cur.rowId) return;
    const ub = helpName("card.problems.edit.updates", el("div", "app-pb-col"));
    ub.appendChild(el("span", "app-pb-label", "Updates"));
    const list = el("div", "app-pb-updates");
    const add = el("div", "app-pb-addupdate");
    const box = el("input", "app-input") as HTMLInputElement;
    box.placeholder = "Add an update…";
    const send = el("button", "app-btn", "Add") as HTMLButtonElement;
    send.type = "button";
    add.append(box, send);
    ub.append(add, list);
    const load = async () => {
      const { listProblemUpdates, levelUpdateStamp } = await import("../store/problems");
      const ups = await listProblemUpdates(cur).catch(() => null);
      // the stamp the card reads (count, latest line) is levelled with
      // the trail where they differ — never from a failed read
      if (ups !== null && o.canEdit && i) {
        const was = i;
        i = await levelUpdateStamp(i, ups);
        if (i !== was) o.onChanged();
      }
      clear(list);
      if (ups === null) list.appendChild(el("div", "app-cp-muted", "The updates could not be read."));
      else if (ups.length === 0) list.appendChild(el("div", "app-cp-muted", "No updates yet."));
      for (const u of ups ?? []) {
        const row = el("div", "app-pb-update");
        row.append(el("div", "app-pb-update-by", `${u.who || "Someone"} · ${localDay(u.at)}`), el("div", "app-pb-update-text", u.text));
        list.appendChild(row);
      }
    };
    const post = () => {
      const text = box.value.trim();
      if (text === "") return;
      send.disabled = true;
      void import("../store/problems")
        .then((m) => m.addProblemUpdate(i ?? cur, text, o.actor))
        .then((next) => {
          // the row as saved, stamp and all: a Save after this must not
          // write the older count back
          i = next;
          box.value = "";
          return load();
        })
        .finally(() => {
          send.disabled = false;
          o.onChanged();
        });
    };
    send.addEventListener("click", post);
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter") post();
    });
    void load();
    const ab = el("div", "app-pb-col");
    extras.append(ub, ab);
    void import("../attachments/list").then((m) => {
      if (!scrim.isConnected) return;
      const h = m.mountAttachments({ host: ab, parent: { kind: "initiative", id: cur.id }, actor: o.actor, canAdd: o.canEdit, managesParent: o.canEdit });
      teardown = h.teardown;
    });
  };
  body.appendChild(extras);
  mountExtras();

  // ---- foot ----------------------------------------------------------------
  const foot = el("div", "app-modal-footer");
  const note = el("span", "app-pb-note");
  const cancel = el("button", "app-link", editable ? "Cancel" : "Close") as HTMLButtonElement;
  cancel.type = "button";
  cancel.addEventListener("click", () => {
    teardown();
    close();
  });
  const save = el("button", "app-btn app-btn-primary", i ? "Save" : "Raise") as HTMLButtonElement;
  save.type = "button";
  const draft = () => ({ issue: issue.value, category: category.value, containment: containment.value, countermeasure: countermeasure.value, due: due.value, raisedOn: raised.value, pdca, who });
  const hold = () => {
    const errs = problemErrors({ issue: issue.value, category: category.value });
    save.disabled = errs.length > 0;
    save.title = errs.join(" ");
  };
  issue.addEventListener("input", hold);
  category.addEventListener("change", hold);
  hold();
  const STAYED = Symbol("stayed");
  const wasNew = () => o.problem === undefined;
  /** Closing a problem whose actions are still open ASKS (walk item 3):
   *  close them with it, close the problem only, or stay. Resolves false
   *  when the person cancels; closes the actions itself when asked to. */
  const closingAnswer = async (): Promise<boolean> => {
    const p = i?.problem;
    if (!i || !p || pdca !== "closed" || p.pdca === "closed" || p.actions.length === 0) return true;
    const [{ actionsByIds, upsertActions }, { openActionsOf }, { closeForProblem }, { promptChoice }] = await Promise.all([import("../store/actions"), import("./model"), import("./problemActions"), import("../prompts")]);
    const all = await actionsByIds(p.actions.map((r) => r.id)).catch(() => []);
    const open = openActionsOf(p.actions, new Map(all.map((a) => [a.id, a])));
    if (open.length === 0) return true;
    const n = open.length;
    const answer = await promptChoice({
      title: `${n} ${n === 1 ? "action" : "actions"} under this problem ${n === 1 ? "is" : "are"} still open`,
      note: open
        .slice(0, 6)
        .map((a) => `\u2022 ${a.description || a.issue}`)
        .join("\n"),
      choices: [
        { key: "only", label: "Close the problem only" },
        { key: "all", label: n === 1 ? "Close it and the problem" : "Close them and the problem", primary: true },
      ],
    });
    if (answer === null) return false;
    if (answer === "all") {
      for (const a of open) closeForProblem(a);
      await upsertActions(open);
      const { bumpChange } = await import("../store/changes");
      bumpChange("actions");
      window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
    }
    return true;
  };
  save.addEventListener("click", () => {
    if (problemErrors({ issue: issue.value, category: category.value }).length > 0) return;
    save.disabled = true;
    note.textContent = "Saving…";
    void closingAnswer()
      .then((go) => {
        if (!go) {
          note.textContent = "";
          save.disabled = false;
          return Promise.reject(STAYED);
        }
        return import("../store/problems");
      })
      .then((m) => (i ? m.saveProblem(i, draft(), o.actor) : m.raiseProblem({ org: o.org, draft: draft(), actor: o.actor, raisedAt: o.raisedAt, firstAction: o.firstAction })))
      .then(
        (saved) => {
          if (wasNew()) o.onRaised?.(saved);
          // Raise and Save both CLOSE (Ben, stage A walk, 2026-12-16):
          // the card shows the new problem with its number, and its row
          // opens it again for updates and attachments
          i = saved;
          o.onChanged();
          teardown();
          close();
        },
        (why) => {
          if (why === STAYED) return; // the closing question was cancelled
          note.textContent = "Not saved. Check the connection and try again.";
          save.disabled = false;
        }
      );
  });
  foot.append(note, cancel);
  if (editable) foot.appendChild(save);
  dlg.appendChild(foot);
  scrim.appendChild(dlg);
  // a form never closes on a click outside it; Escape leaves
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !(e.target instanceof HTMLTextAreaElement && e.target.value !== "")) {
      teardown();
      close();
    }
  });
  document.body.appendChild(scrim);
  (i ? containment : issue).focus();
}
