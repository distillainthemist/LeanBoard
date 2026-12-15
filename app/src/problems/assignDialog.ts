// "Assign to…" — a problem given to an organisation BENEATH its own
// (cards proposal 2026-12-15, piece 3, stage D; walk item 5). Picked
// from the tree, in one step. It is theirs at once; its owner is
// optional ("No owner yet" on the receiving list until someone is
// named); a note says why. Its owners can be told by Teams — the assign
// is made FIRST, and a message that fails to send never reads as the
// assign failing.

import { clear, el } from "../../../shared/ui/dom";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { OrgRef, orgKey, orgLevel, orgName, orgPath, orgWithin } from "../../../shared/schema/orgAddress";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import type { Initiative } from "../improvement/initiativeModel";
import { orgsBeneath } from "./flag";
import { problemNo, problemOrg } from "./model";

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
  foot.append(note, cancel, go);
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
        const pool = q === "" ? near : [...near, ...roster.filter((p) => !near.includes(p))].filter((p) => p.who.toLowerCase().includes(q));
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

    // ---- tell its owners: only where they can be reached ----------------------
    const tell = el("label", "app-pb-tick");
    const tellBox = el("input") as HTMLInputElement;
    tellBox.type = "checkbox";
    const tellWords = el("span");
    tell.append(tellBox, tellWords);
    const ownersOf = (t: OrgRef): { name: string; email: string }[] => {
      const refs: Who[] =
        orgLevel(t) === "team"
          ? (siteTeams.find((x) => x.department === t.department && x.area === t.area && x.team.toLowerCase() === t.team.toLowerCase())?.owners ?? [])
          : orgLevel(t) === "area"
            ? [owners?.areas[`${t.department}/${t.area}`]].filter((x): x is Who => x !== undefined)
            : [owners?.departments[t.department]].filter((x): x is Who => x !== undefined);
      return refs.flatMap((r) => {
        const email = roster.find((p) => p.whoId === r.whoId)?.email ?? "";
        return email !== "" ? [{ name: r.who, email }] : [];
      });
    };
    let recipients: { name: string; email: string }[] = [];
    const onTarget = () => {
      target = targets.find((t) => orgKey(t) === sel.value) ?? null;
      go.disabled = target === null;
      recipients = target ? ownersOf(target) : [];
      tell.style.display = recipients.length > 0 ? "" : "none";
      tellBox.checked = recipients.length > 0;
      tellWords.textContent = `Tell ${recipients.map((r) => r.name).join(" and ")} by Teams`;
    };
    sel.addEventListener("change", onTarget);
    onTarget();

    const left = el("div", "app-pb-col");
    left.append(field("Assign to", sel), field("Note", why));
    const right = el("div", "app-pb-col");
    right.append(field("Who", whoPick.el), tell);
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
          async (next) => {
            o.onAssigned(next);
            if (!tellBox.checked || recipients.length === 0) return close();
            // assigned FIRST; a message that fails never reads as the assign failing
            note.textContent = "Assigned. Telling its owners…";
            let outcome = "";
            try {
              const [{ sendNotifyTeams }, { appLinkUrl }] = await Promise.all([import("../docs/notify"), import("../links")]);
              const r = await sendNotifyTeams(recipients, `A problem has been assigned to ${orgName(to)}`, `${o.actor.who || "Someone"} assigned ${problemNo(next.problem?.no ?? 0)} “${next.title}” to ${orgName(to)}${why.value.trim() !== "" ? `: ${why.value.trim()}` : "."}`, appLinkUrl());
              outcome = r.error === "" ? `Assigned, and ${recipients.map((x) => x.name).join(" and ")} told by Teams.` : `Assigned. The message was not sent: ${r.error.slice(0, 160)}`;
            } catch (e) {
              outcome = `Assigned. The message was not sent: ${e instanceof Error ? e.message : String(e)}`;
            }
            note.textContent = outcome;
            cancel.textContent = "Close";
            cancel.disabled = false;
            go.remove();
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
