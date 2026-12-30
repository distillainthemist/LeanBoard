// "Assign to…" — a problem given to an organisation BENEATH its own
// (cards proposal 2026-12-15, piece 3, stage D; walk item 5). Picked
// from the tree, in one step. It is theirs at once; its owner is
// optional ("No owner yet" on the receiving list until someone is
// named); a note says why.
//
// Its owners are then OFFERED a message, by the app's one message panel
// (`actions/message` `openMessagePanel`): the people, removable, and
// anyone else added; the words, editable; Teams or email; "Skip" — as
// when a priority is proposed (Ben, 2026-12-16; the walk's item 5. A
// tick of this popup's own that sent by Teams directly was built first,
// beside that precedent, and replaced). The assign is made FIRST: a
// message skipped, or one that fails, never undoes it.

import { clear, el } from "../../../shared/ui/dom";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { OrgRef, orgKey, orgLevel, orgName, orgPath, orgWithin } from "../../../shared/schema/orgAddress";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import type { Initiative } from "../improvement/initiativeModel";
import { stepRecipients } from "../priorities/stepMessageModel";
import { orgsBeneath } from "./flag";
import { problemNo, problemOrg } from "./model";

import { matchesWho } from "../../../shared/schema/personMatch";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

type Who = { whoId: string; who: string };

export interface AssignDialogOpts {
  problem: Initiative;
  actor: Who;
  /** It was assigned: the row as saved. */
  onAssigned: (next: Initiative) => void;
}

export function openAssignDialog(o: AssignDialogOpts): void {
  const i = o.problem;
  const from = problemOrg(i);
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-pb-dialog app-pb-assign");
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", `Assign ${problemNo(i.problem?.no ?? 0) || "this problem"}`), el("div", "app-pb-sub", i.title));
  const helpAt = el("div", "app-pb-headtools");
  helpAt.appendChild(helpButton("card.problems.assign", dlg));
  head.appendChild(helpAt);
  const body = el("div", "app-pb-cols");
  body.appendChild(el("div", "app-cp-muted", "Loading…"));
  const foot = el("div", "app-modal-footer");
  const note = el("span", "app-pb-note");
  const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
  cancel.type = "button";
  cancel.addEventListener("click", close);
  const go = el("button", "app-btn app-btn-primary", "Assign") as HTMLButtonElement;
  go.type = "button";
  go.disabled = true;
  foot.append(note, cancel, helpName("card.problems.assign.save", go));
  dlg.append(head, body, foot);
  scrim.appendChild(dlg);
  document.body.appendChild(scrim);
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  const field = (label: string, control: HTMLElement): HTMLElement => {
    const f = el("label", "app-pb-field");
    f.append(el("span", "app-pb-label", label), control);
    return f;
  };

  void (async () => {
    const [{ orgJson, allSiteTeams, siteOwners }, { listPeople }] = await Promise.all([import("../store/config"), import("../store/people")]);
    const [treeRaw, teams, owners, roster] = await Promise.all([orgJson().catch(() => ""), allSiteTeams().catch(() => ({}) as Awaited<ReturnType<typeof allSiteTeams>>), siteOwners(from.site).catch(() => null), listPeople().catch(() => [])]);
    const site = parseOrgTree(treeRaw).find((s) => s.site === from.site);
    const siteTeams = teams[from.site] ?? [];
    const targets = orgsBeneath(from, site?.departments ?? [], siteTeams);
    clear(body);
    if (targets.length === 0) {
      body.appendChild(el("div", "app-cp-muted", `${orgName(from)} has no organisation beneath it to assign this to.`));
      return;
    }
    let target: OrgRef | null = null;
    let who: Who | null = null;

    // ---- where: every organisation beneath, in tree order, indented ----------
    const sel = el("select", "app-input") as HTMLSelectElement;
    const base = orgPath(from).length;
    const first = el("option", undefined, "Choose…") as HTMLOptionElement;
    first.value = "";
    sel.appendChild(first);
    for (const t of targets) {
      const opt = el("option", undefined, `${"   ".repeat(Math.max(0, orgPath(t).length - base - 1))}${orgName(t)}`) as HTMLOptionElement;
      opt.value = orgKey(t);
      sel.appendChild(opt);
    }
    const why = el("input", "app-input") as HTMLInputElement;
    why.placeholder = "Why it is theirs (optional)";
    why.maxLength = 200;

    // ---- who: optional; the people who sit in that organisation first ---------
    const seated = (t: OrgRef) => roster.filter((p) => p.site === t.site && orgWithin({ company: t.company, site: p.site, department: p.department, area: p.area, team: p.team }, t));
    const whoPick = buildTypeAhead({
      placeholder: "No owner yet — type a name",
      label: "Who owns it there",
      inputClass: "app-input",
      keepText: true,
      listOnFocus: true,
      noneWords: "No one matches.",
      local: (q) => {
        const near = target ? seated(target) : [];
        const pool = q === "" ? near : [...near, ...roster.filter((p) => !near.includes(p))].filter((p) => matchesWho(q, p));
        return pool.slice(0, 40).map((p) => ({
          label: p.who,
          run: () => {
            who = { whoId: p.whoId, who: p.who };
            whoPick.input.value = p.who;
          },
        }));
      },
    });
    whoPick.input.addEventListener("input", () => {
      if (who && whoPick.input.value.trim() !== who.who) who = null;
    });

    // ---- whose it becomes: its owners, to be offered a message -----------------
    const ownersOf = (t: OrgRef): Who[] =>
      orgLevel(t) === "team"
        ? (siteTeams.find((x) => x.department === t.department && x.area === t.area && x.team.toLowerCase() === t.team.toLowerCase())?.owners ?? [])
        : orgLevel(t) === "area"
          ? [owners?.areas[`${t.department}/${t.area}`]].filter((x): x is Who => x !== undefined)
          : [owners?.departments[t.department]].filter((x): x is Who => x !== undefined);
    const onTarget = () => {
      target = targets.find((t) => orgKey(t) === sel.value) ?? null;
      go.disabled = target === null;
    };
    sel.addEventListener("change", onTarget);
    onTarget();

    const left = el("div", "app-pb-col");
    left.append(helpName("card.problems.assign.to", field("Assign to", sel)), helpName("card.problems.assign.note", field("Note", why)));
    const right = el("div", "app-pb-col");
    right.append(helpName("card.problems.assign.who", field("Who", whoPick.el)));
    body.append(left, right);

    go.addEventListener("click", () => {
      if (!target) return;
      const to = target;
      go.disabled = true;
      cancel.disabled = true;
      note.textContent = "Assigning…";
      void import("../store/problems")
        .then((m) => m.assignProblem(i, to, who, why.value, o.actor))
        .then(
          (next) => {
            o.onAssigned(next);
            close();
            // the receiving owners who can be reached, other than whoever
            // assigned it: offered the message. Nobody = no panel.
            // …and the person named as the problem's owner there: it is
            // theirs now, whether or not they own the organisation (Ben,
            // 2026-12-16: with himself the team's only owner, nobody was
            // left to tell and no panel opened)
            const refs = [...ownersOf(to), ...(who ? [who] : [])];
            const people = stepRecipients(
              refs.map((r) => r.whoId),
              (id) => refs.find((r) => r.whoId === id)?.who ?? "",
              (id) => roster.find((x) => x.whoId === id)?.email ?? "",
              o.actor.whoId
            );
            if (people.length === 0) return;
            const said = why.value.trim();
            void Promise.all([import("../actions/message"), import("../links")]).then(([m, l]) =>
              m.openMessagePanel({
                title: `Tell ${orgName(to)}`,
                note: "",
                recipients: () => people,
                subject: `A problem has been assigned to ${orgName(to)}`,
                body: `${o.actor.who || "Someone"} assigned ${problemNo(next.problem?.no ?? 0)} \u201c${next.title}\u201d to ${orgName(to)}${said !== "" ? `: ${said}` : "."}`,
                link: l.appLinkUrl(),
                cancelLabel: "Skip",
              })
            );
          },
          () => {
            note.textContent = "Not assigned. Check the connection and try again.";
            go.disabled = false;
            cancel.disabled = false;
          }
        );
    });
  })().catch(() => {
    clear(body);
    body.appendChild(el("div", "app-cp-muted", "The organisation could not be read."));
  });
}
