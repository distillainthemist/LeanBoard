// A PROBLEM made an INITIATIVE — the top rung of the ladder (cards
// proposal 2026-12-15, piece 3, stage E; walk item 7).
//
// The same steps as "＋ Initiative" on the Improvement tab: pick how it
// will be run (every template that has a board — never a single
// action), fill the one header form, Create. The form arrives filled
// from the problem: its issue as the title and the description, its
// AREA as the organisation (a team's problem is its area's as an
// initiative), its owner. Create is the same road
// (`improvement/createSubmit.ts`), given the row the problem already
// is: nothing is copied, its number and history are kept, and its own
// plan stays as that history.
//
// Its ACTIONS become the initiative's by the one rule that links an
// action to an initiative (`applyLink`): each MOVES onto the
// initiative's board, and leaves the meeting card it was raised on.
// There is no going back; the initiative can be archived like any other.

import { clear, el } from "../../../shared/ui/dom";
import { applyLink } from "../../../shared/schema/actionLinks";
import { todayIso } from "../../../shared/schema/id";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { assigneePeople } from "../../../shared/schema/people";
import { paletteMap } from "../../../shared/palette";
import type { Initiative } from "../improvement/initiativeModel";
import { renderInitiativeForm } from "../improvement/initiativeForm";
import { templatePickCard } from "../improvement/templateCard";
import { activeRoles, InitiativeTemplate, mayPromoteDrivers, parseImprovementSettings, templateOffered } from "../improvement/templateModel";
import { parsePrioritySettings, periodFor, periodsOnOffer } from "../priorities/model";
import { buildProcessTree } from "../processes/model";
import { problemNo } from "./model";
import { modalHelp } from "../priorities/dialogs";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

type Who = { whoId: string; who: string };

export interface MakeInitiativeOpts {
  problem: Initiative;
  actor: Who;
  /** It was made: the row as saved (an initiative now). */
  onMade: (made: Initiative) => void;
}

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export function openMakeInitiative(o: MakeInitiativeOpts): void {
  const p = o.problem;
  const no = problemNo(p.problem?.no ?? 0) || "this problem";
  const scrim = el("div", "app-modal-overlay");
  const box = el("div", "app-modal app-modal-wide app-modal-pinned app-im-create");
  scrim.appendChild(box);
  document.body.appendChild(scrim);
  const close = () => scrim.remove();
  // the popup's own "?": each step repaints the box, so each places it
  const help = () => modalHelp({ box }, helpButton("card.problems.initiative", box));
  box.appendChild(el("div", "app-modal-title", `Make ${no} an initiative`));
  box.appendChild(el("div", "app-cp-muted app-pb-empty", "Loading…"));

  void (async () => {
    const [{ listTemplates }, { listPeople, viewerPerson }, config, { listProcessNodes, allSiteProcessRoots }, { loadCascade }] = await Promise.all([import("../store/templates"), import("../store/people"), import("../store/config"), import("../store/processes"), import("../store/priorities")]);
    const [templates, roster, treeRaw, siteCo, impRaw, prRaw, palettes, processNodes, siteRoots, me] = await Promise.all([
      listTemplates(),
      listPeople().catch(() => []),
      config.orgJson().catch(() => ""),
      config.siteCompanies().catch(() => ({}) as Record<string, string>),
      config.improvementSettingsJson().catch(() => ""),
      config.prioritySettingsJson().catch(() => ""),
      config.appPalettes(),
      listProcessNodes().catch(() => []),
      allSiteProcessRoots().catch(() => ({}) as Record<string, string>),
      o.actor.whoId !== "" ? viewerPerson(o.actor.whoId).catch(() => null) : Promise.resolve(null),
    ]);
    if (!scrim.isConnected) return;
    const imp = parseImprovementSettings(impRaw);
    const sites = parseOrgTree(treeRaw);
    const prSettings = parsePrioritySettings(prRaw);
    const currentPeriod = periodFor(prSettings.period, todayIso());
    const processTree = buildProcessTree(processNodes);
    const company = p.org.company || siteCo[p.org.site] || "";
    let chosen: InitiativeTemplate | null = null;

    const paintPicker = () => {
      clear(box);
      box.classList.remove("app-modal-form");
      box.classList.add("app-modal-wide");
      box.appendChild(el("div", "app-modal-title", `Make ${no} an initiative: pick how you’ll run it`));
      help();
      const grid = el("div", "app-im-tplgrid");
      // every template that has a board: a single action is what a
      // problem has already outgrown (walk item 7)
      const usable = templates.filter((t) => !t.singleAction && templateOffered(t, { company, site: p.org.site }));
      for (const t of usable) {
        const card = helpName("card.problems.initiative.template", templatePickCard(t, null));
        card.addEventListener("click", () => {
          chosen = t;
          paintForm();
        });
        grid.appendChild(card);
      }
      if (usable.length === 0) grid.appendChild(el("div", "app-settings-note", "No active templates with a board — a super admin authors them in Settings → Improvement."));
      const body = el("div", "app-cp-modal-body");
      body.appendChild(grid);
      box.appendChild(body);
      const foot = el("div", "app-modal-footer");
      foot.appendChild(helpName("card.problems.initiative.final", el("span", "app-pb-note", "It cannot be made a problem again.")));
      const cancel = btn("Cancel", "app-link");
      cancel.addEventListener("click", close);
      foot.appendChild(cancel);
      box.appendChild(foot);
    };

    const paintForm = () => {
      const t = chosen as InitiativeTemplate;
      clear(box);
      box.classList.remove("app-modal-wide");
      box.classList.add("app-modal-form");
      box.appendChild(el("div", "app-modal-title", `${no} as a new ${t.name}`));
      help();
      const body = el("div", "app-cp-modal-body");
      box.appendChild(body);
      const roles = activeRoles(t);
      const owner = (p.roles.owner ?? [])[0];
      // the shared header form (initiativeForm.ts), as "＋ Initiative" uses it
      const form = renderInitiativeForm({
        host: body,
        dialogHost: scrim,
        mode: "create",
        sites,
        siteCo,
        roster,
        imp,
        roleDefs: roles,
        fields: [...imp.standardFields, ...t.fields],
        singleAction: false,
        metricRule: t.metricRule,
        initial: {
          title: p.title,
          description: p.description,
          // its AREA: the row's own organisation, which stops there
          org: { company, site: p.org.site, department: p.org.department, area: p.org.area },
          alsoOrgs: [],
          priorities: [],
          roles: owner && roles.some((r) => r.key === "owner") ? { owner: [owner] } : {},
          fieldValues: {},
          metrics: [],
          confidential: false,
          endorsement: false,
          period: currentPeriod,
        },
        periods: periodsOnOffer(prSettings.period, currentPeriod, []),
        fiCtx: { people: assigneePeople([], roster, "search"), palette: paletteMap(palettes.states) },
        processes: { tree: processTree, siteRoots },
        canPromote: mayPromoteDrivers(imp, me?.role, p.org.site, o.actor.whoId),
        loadPriorities: (co) => loadCascade(co).then((data) => data.priorities),
        linkRule: () => import("../store/linkRule").then((m) => m.linkRuleForViewer()),
      });
      const foot = el("div", "app-modal-footer");
      const back = btn("‹ Back", "app-link");
      back.addEventListener("click", paintPicker);
      const cancel = btn("Cancel", "app-link");
      cancel.addEventListener("click", close);
      const create = helpName("card.problems.initiative.make", btn("Make it an initiative", "app-btn app-btn-primary"));
      create.addEventListener("click", () => {
        void (async () => {
          if (form.validate().length > 0) return;
          const { createFromForm } = await import("../improvement/createSubmit");
          // the problem as it stands NOW: its actions and updates may
          // have changed while the form was open
          const { listProblems } = await import("../store/initiatives");
          const now = (await listProblems().catch(() => [] as Initiative[])).find((x) => x.id === p.id) ?? p;
          const made = await createFromForm({
            t,
            v: form.read(),
            period: currentPeriod,
            currentPeriod,
            actor: o.actor,
            roster,
            adopt: now,
            onWriting: () => {
              create.disabled = true;
            },
          });
          if (!made) return;
          // its actions are the initiative's: each moves onto its board
          const ids = (now.problem?.actions ?? []).map((r) => r.id);
          if (ids.length > 0) {
            const { actionsByIds, upsertActions } = await import("../store/actions");
            const acts = await actionsByIds(ids).catch(() => []);
            const target = { kind: "initiative" as const, id: made.id, boardId: made.boardId, title: made.title, detail: "", keywords: "", mine: true, near: true, cards: {} };
            for (const a of acts) applyLink(a, target, o.actor.whoId);
            if (acts.length > 0) {
              await upsertActions(acts).catch((e) => console.warn("problem → initiative: its actions did not move", e));
              const { bumpChange } = await import("../store/changes");
              bumpChange("actions");
              window.dispatchEvent(new CustomEvent("ltk-actions-changed"));
            }
          }
          close();
          o.onMade(made);
        })().catch((e) => {
          form.showError(e instanceof Error ? e.message : String(e));
          create.disabled = false;
        });
      });
      foot.append(back, cancel, create);
      box.appendChild(foot);
      form.focus();
    };
    paintPicker();
  })().catch((e) => {
    clear(box);
    box.appendChild(el("div", "app-modal-title", `Make ${no} an initiative`));
    box.appendChild(el("div", "app-board-note", `This could not be opened: ${e instanceof Error ? e.message : String(e)}`));
    const foot = el("div", "app-modal-footer");
    const c = btn("Close", "app-btn");
    c.addEventListener("click", close);
    foot.appendChild(c);
    box.appendChild(foot);
  });
}
