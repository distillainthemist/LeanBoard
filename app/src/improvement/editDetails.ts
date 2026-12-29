// Improvement — "Edit details…" for an existing initiative: the shared
// header form (initiativeForm.ts, six groups) pre-filled, in a 820px
// modal. Saves back to the header row (and renames the initiative's
// board when the title changes); History gets an "edited" event.
// Reached from the Improvement row kebab and the board header's ⋮.
// Period is not on the form (edit-details-proposal-2026-10.md §2.2):
// the spread keeps the record's start period as it is.

import { asksOf, settleAsks } from "./linkAsk";
import { el, clear } from "../../../shared/ui/dom";
// help callouts: Edit details is the surface "imp.edit" (docs/help/improvement.md)
import { helpButton, helpName } from "../help/help";
import { helpShapes } from "../help/dot";
import IMP_SHAPES from "../help/shapes/imp.generated.json";
import { modalHelp } from "../priorities/dialogs";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { appPalettes, improvementSettingsJson, orgJson, prioritySettingsJson, siteCompanies } from "../store/config";
import { comparePeriods, parsePrioritySettings, periodFor, periodsOnOffer } from "../priorities/model";
import { todayIso } from "../../../shared/schema/id";
import { paletteMap } from "../../../shared/palette";
import { assigneePeople } from "../../../shared/schema/people";
import { listPeople } from "../store/people";
import { loadCascade } from "../store/priorities";
import { newlyStarred } from "../priorities/measures";
import { getTemplate } from "../store/templates";
import { appendInitiativeEvent, ensureMetricCards, saveInitiative } from "../store/initiatives";
import { Ben_ltkboardsService as BoardsRows } from "../generated/services/Ben_ltkboardsService";
import { eq, upsertWhere } from "../store/dv";
import { promptConfirm } from "../prompts";
import { Initiative } from "./initiativeModel";
import { mayPromoteDrivers, parseImprovementSettings, TemplateMetric, TemplateRole, activeRoles } from "./templateModel";
import { metricLocation } from "./metricLocation";
import { hasOwnReadings, removedForGood } from "./metricRemoval";
import { renderInitiativeForm } from "./initiativeForm";
import { buildProcessTree } from "../processes/model";
import { allSiteProcessRoots, listProcessNodes } from "../store/processes";
import { placed } from "../store/placed";

// the rows sit at places: read and written through the one door
const Ben_ltkboardsService = placed(BoardsRows, "boards");

// help callouts: the dot on Help needs to know this tab's screens
helpShapes(IMP_SHAPES);

const btn = (label: string, cls = "app-btn"): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};

export interface EditDetailsOpts {
  host: HTMLElement;
  initiative: Initiative;
  actor: { whoId: string; who: string };
  onSaved: () => void;
}

export function openEditDetails(o: EditDetailsOpts): void {
  const overlay = el("div", "app-modal-overlay");
  // pinned footer: the six-group form scrolls under a fixed Save row
  const box = el("div", "app-modal app-modal-form app-modal-pinned app-im-create");
  overlay.appendChild(box);
  o.host.appendChild(overlay);
  const close = () => overlay.remove();
  // a FORM never closes on a stray click outside it — Cancel or Save is
  // the way out (Ben, 2026-10-07: an edit lost to a click off the box)

  box.appendChild(el("div", "app-modal-title", "Edit details"));
  modalHelp({ box }, helpButton("imp.edit", box));
  const body = el("div", "app-cp-modal-body");
  box.appendChild(body);
  body.appendChild(el("div", "app-settings-note", "Loading…"));

  void (async () => {
    const i = o.initiative;
    const [treeRaw, siteCo, roster, impRaw, template, palettes, processNodes, siteRoots, prSettingsRaw] = await Promise.all([
      orgJson(),
      siteCompanies(),
      listPeople(),
      improvementSettingsJson(),
      i.templateId !== "" ? getTemplate(i.templateId).catch(() => null) : Promise.resolve(null),
      appPalettes().catch(() => ({ states: [], titles: [] })),
      listProcessNodes().catch(() => []),
      allSiteProcessRoots().catch(() => ({}) as Record<string, string>),
      prioritySettingsJson().catch(() => ""),
    ]);
    const periodSettings = parsePrioritySettings(prSettingsRaw).period;
    clear(body);
    const sites = parseOrgTree(treeRaw);
    const imp = parseImprovementSettings(impRaw);

    // roles: template roles when the template survives, else the roles the
    // initiative carries (snapshot labels)
    const roleDefs: TemplateRole[] =
      (template ? activeRoles(template) : undefined) ??
      Object.keys({ ...i.snapshot.roleLabels, ...i.roles }).map((key) => ({
        key,
        label: i.snapshot.roleLabels[key] ?? key,
        standard: true,
        multi: true,
        timeCommitment: false,
      }));
    const meRow = roster.find((p) => p.whoId === o.actor.whoId) ?? null;
    const canPromote = mayPromoteDrivers(imp, meRow?.role, i.org.site, o.actor.whoId);

    // where an own metric's readings live on this initiative's board
    // (programme C8, 2026-11-24): read once, when a metric is first
    // counted or removed
    let slotsRead: Promise<{ metricsCardId: string; slots: { cardType: string; cardId: string; settings: Record<string, unknown> }[] } | null> | null = null;
    const boardSlots = () =>
      (slotsRead ??= (async () => {
        if (i.boardId === "") return null;
        const [{ getBoard }, { parseManifest }] = await Promise.all([import("../store/boards"), import("../store/mappers")]);
        const board = await getBoard(i.boardId);
        if (!board) return null;
        const slots = parseManifest(board.manifestRaw).slots;
        return { metricsCardId: slots.find((sl) => sl.cardType === "MetricsCard")?.cardId ?? "", slots };
      })());
    const ownLocation = async (m: TemplateMetric): Promise<{ boardId: string; cardId: string } | null> => {
      if (!hasOwnReadings(m)) return null;
      const b = await boardSlots();
      if (b === null) return null;
      const loc = metricLocation(m, i.boardId, b.metricsCardId, b.slots, null);
      // no Metrics card and no card of its own: nowhere it could have recorded
      return loc.cardId.startsWith("/") ? null : { boardId: loc.boardId, cardId: loc.cardId };
    };
    /** Metrics taken off the list while it was open; their readings go
     *  at Save, so Cancel undoes the removal. */
    const takenOff: TemplateMetric[] = [];

    // the years "Start year" offers: its own, and ten ahead of today — but
    // never past the year it ended in
    const startYears = periodsOnOffer(periodSettings, periodFor(periodSettings, todayIso()), [{ start: i.period, end: "" }]).filter(
      (y) => i.toPeriod === "" || comparePeriods(periodSettings, y, i.toPeriod) <= 0
    );
    const form = renderInitiativeForm({
      host: body,
      dialogHost: o.host,
      mode: "edit",
      metricReadings: async (m) => {
        const loc = await ownLocation(m);
        if (loc === null) return 0;
        const { countReadings } = await import("../store/series");
        return countReadings(loc.boardId, loc.cardId);
      },
      metricCells: async (m) => {
        const loc = await ownLocation(m);
        if (loc === null) return [];
        const { allReadings } = await import("../store/series");
        return allReadings(loc.boardId, loc.cardId);
      },
      onMetricRemoved: (m) => takenOff.push(m),
      sites,
      siteCo,
      roster,
      imp,
      roleDefs,
      fields: [...imp.standardFields, ...(template?.fields ?? [])],
      singleAction: i.singleAction,
      metricRule: template?.metricRule ?? "none",
      initial: {
        title: i.title,
        description: i.description,
        org: { ...i.org },
        alsoOrgs: (i.alsoOrgs ?? []).map((x) => ({ ...x })),
        processNodeId: i.processNodeId ?? "",
        priorities: i.priorities.map((l) => ({ ...l, label: l.priorityId })),
        asks: asksOf(i),
        roles: i.roles,
        fieldValues: i.fieldValues,
        metrics: i.metrics,
        confidential: i.confidential,
        endorsement: i.endorsement,
        period: i.period,
      },
      periods: startYears,
      fiCtx: { people: assigneePeople([], roster, "search"), palette: paletteMap(palettes.states) },
      processes: { tree: buildProcessTree(processNodes), siteRoots },
      canPromote,
      loadPriorities: (company) => loadCascade(company).then((data) => data.priorities),
      linkRule: () => import("../store/linkRule").then((m) => m.linkRuleForViewer()),
      // linking an own metric migrates its card's private points into the driver
      onMetricLinked: async (m) => {
        if (i.boardId === "" || !m.driverId) return;
        const [{ getBoard }, { parseManifest }, { mergeCardSeriesIntoDriver }] = await Promise.all([
          import("../store/boards"),
          import("../store/mappers"),
          import("../store/driverSeries"),
        ]);
        const board = await getBoard(i.boardId);
        if (!board) return;
        const slot = parseManifest(board.manifestRaw).slots.find(
          (sl) => sl.cardType === "KpiTrendCard" && String(((sl.settings.metric ?? {}) as Record<string, unknown>).key ?? "") === m.key
        );
        if (!slot) return;
        const r = await mergeCardSeriesIntoDriver(i.boardId, slot.cardId, m.driverId);
        if (r.moved > 0 || r.kept > 0) {
          await promptConfirm({
            title: "Series merged",
            note: `${r.moved} point${r.moved === 1 ? "" : "s"} moved into the driver's series${r.kept > 0 ? `; ${r.kept} kept the driver's existing value` : ""}. The card records into the driver from now on.`,
            confirmLabel: "OK",
          });
        }
      },
    });

    const footer = el("div", "app-modal-footer");
    const cancel = btn("Cancel", "app-link");
    cancel.addEventListener("click", close);
    const save = helpName("imp.edit.save", btn("Save details", "app-btn app-btn-primary"));
    save.addEventListener("click", () => {
      void (async () => {
        if (form.validate().length > 0) return;
        const v = form.read();
        const next: Initiative = {
          ...i,
          title: v.title,
          description: v.description,
          org: v.org,
          alsoOrgs: v.alsoOrgs,
          processNodeId: v.processNodeId ?? "",
          confidential: v.confidential,
          endorsement: v.endorsement,
          roles: v.roles,
          priorities: v.priorities.map((l) => ({ priorityId: l.priorityId, primary: l.primary })),
          fieldValues: v.fieldValues,
          metrics: v.metrics,
          // the start year (report 7, 2026-12-13): which years list it
          period: v.period !== undefined && v.period !== "" ? v.period : i.period,
        };
        save.disabled = true;
        const endorsementWentOff = i.endorsement && !next.endorsement;
        // the link rule's backstop runs before the row is touched
        const linksBefore = i.priorities.map((l) => l.priorityId);
        const { assertNewLinksAllowed } = await import("../store/linkRule");
        await assertNewLinksAllowed(linksBefore, next.priorities.map((l) => l.priorityId));
        // the metrics starred by THIS edit (report 2, 2026-12-08)
        const starredNow = newlyStarred(i.metrics, next.metrics);
        // an organisation NEWLY added to "Other organisations": the
        // primary priority is proposed there if it does not hold it
        // (report 4, 2026-12-13) — asked BEFORE anything is written
        const was = { id: i.id, title: i.title, org: { ...i.org }, alsoOrgs: (i.alsoOrgs ?? []).map((x) => ({ ...x })), priorities: i.priorities.map((l) => ({ ...l })) };
        const proposals = was.alsoOrgs.length > 0 || (next.alsoOrgs ?? []).length > 0 ? await import("../store/initiativeProposals") : null;
        const plans = proposals ? await proposals.planProposals(was.alsoOrgs, { alsoOrgs: next.alsoOrgs, priorities: next.priorities }) : [];
        if (proposals && plans.length > 0 && !(await promptConfirm(proposals.proposalQuestion(plans)))) {
          save.disabled = false;
          return;
        }
        Object.assign(i, next);
        await saveInitiative(i);
        // the requests to link, made once the initiative is saved
        const askNote = await settleAsks(i, v.asks ?? [], o.actor, roster, i.period);
        if (askNote !== "") await promptConfirm({ title: "Saved, with one thing left", note: askNote, confirmLabel: "OK" });
        if (proposals) {
          const waiting = plans.length > 0 ? await proposals.raiseProposals(plans, i.title, o.actor).catch(() => []) : [];
          // an organisation taken off, or a changed primary: a proposal
          // still waiting, with nothing else driving it, is withdrawn
          const { listInitiatives } = await import("../store/initiatives");
          const others = (await listInitiatives().catch(() => [])).filter((x) => x.id !== i.id);
          await proposals.withdrawProposals(was, i, others, o.actor);
          if (waiting.length === 1 && waiting[0].deciderId !== "") {
            const [{ offerStepMessage }, { periodFor: yearOf }] = await Promise.all([import("../priorities/stepMessage"), import("../priorities/model")]);
            offerStepMessage({ step: "proposed", statement: waiting[0].priority.statement, org: waiting[0].org, to: [waiting[0].deciderId], linkOrg: waiting[0].org, period: yearOf(periodSettings, todayIso()) }, o.actor, roster);
          }
        }
        // a star no longer puts a metric on a priority's tile: offer it,
        // once, where the star was given
        if (starredNow.length > 0 && i.priorities.length > 0) {
          const { offerStarredOnTile } = await import("../priorities/tileOffer");
          await offerStarredOnTile(i, starredNow);
        }
        // endorsement switched off: what was waiting for an endorser closes
        if (endorsementWentOff) {
          try {
            const { closeAwaitingEndorsement } = await import("../store/actions");
            const n = await closeAwaitingEndorsement(i);
            if (n > 0) await promptConfirm({ title: "Waiting actions closed", note: `${n} action${n === 1 ? " was" : "s were"} awaiting endorsement and ${n === 1 ? "is" : "are"} now closed.`, confirmLabel: "OK" });
          } catch {
            /* the details are saved; the actions stay waiting and can be closed by hand */
          }
        }
        // a metric removed for good takes its readings with it (the person
        // was asked at the ×, with the count)
        const gone = removedForGood(takenOff, i.metrics);
        if (gone.length > 0) {
          const failed: string[] = [];
          const { deleteSeriesAt } = await import("../store/series");
          for (const m of gone) {
            try {
              const loc = await ownLocation(m);
              if (loc !== null) await deleteSeriesAt(loc.boardId, loc.cardId);
            } catch {
              failed.push(m.name);
            }
          }
          if (failed.length > 0) {
            await promptConfirm({ title: "Readings not deleted", note: `The readings of ${failed.join(", ")} could not be deleted. The metric${failed.length === 1 ? " is" : "s are"} removed; the readings are still stored.`, confirmLabel: "OK" });
          }
        }
        // a KPI card per metric on the board — added for new metrics, dropped
        // for removed ones only when empty
        try {
          const r = await ensureMetricCards(i);
          if (r.kept.length > 0) {
            await promptConfirm({ title: "Cards kept", note: `${r.kept.join(", ")} still hold recorded points, so their cards stay on the board.`, confirmLabel: "OK" });
          }
        } catch {
          /* the board catches up on its next open */
        }
        // the board carries the title as its name — keep them together
        if (i.boardId !== "" && i.title !== "") {
          await upsertWhere(
            Ben_ltkboardsService,
            eq("ben_boardid", i.boardId),
            (row) => row.ben_ltkboardid,
            { ben_boardid: i.boardId, ben_name: i.title }
          ).catch(() => undefined);
        }
        await appendInitiativeEvent(i, "edited", { fields: "details" }, o.actor);
        // (no claim on the priority's primary slot: starred by hand only —
        // Ben, 2026-11-16, issue 8)
        close();
        o.onSaved();
      })().catch((e) => {
        form.showError(e instanceof Error ? e.message : String(e));
        save.disabled = false;
      });
    });
    footer.append(cancel, save);
    box.appendChild(footer);
    form.focus();
  })().catch((e) => {
    clear(body);
    body.appendChild(el("div", "app-board-note", `Could not load: ${e instanceof Error ? e.message : String(e)}`));
  });
}
