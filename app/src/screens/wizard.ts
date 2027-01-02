// Ritual wizard screen — MeetingWizard mounted against the store, with
// the board designer embedded as its final "Meeting board" step. Create
// mode saves the ritual on entering that step (so the designer has a
// real board to edit — Agenda + Actions are already seeded); Done
// returns to the board it was opened from, else to Settings → Rituals
// (`afterEditMeeting`). Edit mode tracks unsaved changes with
// the same amber bar + save/discard guard as Settings.

import { afterPress, watchPresses } from "../press";
import { MeetingWizardView } from "../../../controls/MeetingWizard/editor";
import {
  parseWizardDraft,
  serializeWizardDraft,
} from "../../../controls/MeetingWizard/types";
import { parseOrgTree } from "../../../shared/schema/meeting";
import { parsePeople } from "../../../shared/schema/people";
import { el } from "../../../shared/ui/dom";
import { helpShapes } from "../help/dot";
import { helpName, helpNone, helpSurface } from "../help/help";
import BOARD_SHAPES from "../help/shapes/board.generated.json";
import { bootFail, showLoading } from "../loading";
import { appTheme, editorHost } from "../cardHost";
import { detectHost } from "../runtime";
import { saveMeetingBoard } from "../store/boards";
import { allSiteTeams, meetingCategories, orgJson, rosterPatternLibrary } from "../store/config";
import { listPeople, searchEntra, upsertPerson, viewerPerson } from "../store/people";
import { currentViewer } from "../runtime";
import { setLeaveGuard } from "../navGuard";
import { guardSave, promptUnsaved } from "../prompts";
import { effectivePerson } from "../viewAs";
import { getBoard } from "../store/boards";
import { afterEditMeeting, ritualStanding } from "./ritualScope";

// help callouts: the dot on Help needs to know this screen
helpShapes(BOARD_SHAPES);

function mintBoardId(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `board-${slug || "meeting"}-${Math.random().toString(36).slice(2, 6)}`;
}

export function mountWizard(parent: HTMLElement, editBoardId = "", from = ""): () => void {
  const back = afterEditMeeting(editBoardId, from);
  const host = editorHost(parent);
  // cancel (top-right of the wizard's title bar) → back to where it was opened;
  // the leave guard still prompts if there are unsaved changes
  host.style.position = "relative";
  const cancel = helpName("board.setup.leave", el("a", "app-wizard-cancel", "✕") as HTMLAnchorElement);
  cancel.href = back;
  cancel.title = back.startsWith("#/board/") ? "Cancel and return to the board" : "Cancel and return to Rituals";
  host.appendChild(cancel);
  let view: MeetingWizardView | null = null;
  let designerCleanup: (() => void) | null = null;
  void (async () => {
    const hosted = await detectHost();
    // creation is admin-gated; editing is open to admins AND the owner
    let editRaw = "";
    /** Whether a card on its board is focused by the rotation's topics. */
    let topicFocused = false;
    /** The meeting being edited, so the title says WHICH one. */
    let editingName = "";
    if (hosted) {
      const viewer = currentViewer()!;
      const stored = await viewerPerson(viewer.objectId);
      const me = stored ? effectivePerson(stored) : null; // honour view-as
      const isAdmin = me?.role === "superadmin" || me?.role === "siteadmin";
      if (editBoardId !== "") {
        const board = await getBoard(editBoardId);
        if (!board) {
          parent.appendChild(el("p", "app-missing", `Unknown board: ${editBoardId}`));
          return;
        }
        editRaw = board.occurrenceSettingsRaw;
        topicFocused = board.manifestRaw.includes("prTopicMap");
        editingName = board.name;
        let ownerId = "";
        try {
          const blob = JSON.parse(editRaw) as { meeting?: { owner?: { whoId?: string } } };
          ownerId = blob.meeting?.owner?.whoId ?? "";
        } catch { /* no owner */ }
        // the backstop of the Settings list's rule (ritualScope.ts,
        // programme G8): a site admin changes the rituals of their OWN
        // site; one from another site, even when it is also shown at
        // theirs, is the primary site's to change. `me.whoId` honours
        // view-as, as the role does.
        let alsoSites: string[] = [];
        try {
          const blob = JSON.parse(editRaw) as { meeting?: { alsoOrgs?: { site?: unknown }[] } };
          alsoSites = (blob.meeting?.alsoOrgs ?? []).map((o) => (typeof o?.site === "string" ? o.site : ""));
        } catch { /* none */ }
        const standing = ritualStanding({ role: me?.role ?? "user", site: me?.site ?? "", whoId: viewer.objectId }, { site: board.site, ownerId, alsoSites });
        if (standing !== "manage") {
          parent.appendChild(
            el(
              "div",
              "app-board-note",
              standing === "view"
                ? `This meeting is run from ${board.site || "another site"}. Its admins or its owner can edit it.`
                : "Only this site's admins or the meeting owner can edit this meeting."
            )
          );
          return;
        }
      } else if (!isAdmin) {
        parent.appendChild(
          el("div", "app-board-note", "Creating meetings is for site and super admins — ask yours, or request a role in Settings.")
        );
        return;
      }
    }
    const org = hosted ? await orgJson() : "[]";
    const peopleRaw = hosted
      ? JSON.stringify(
          (await listPeople()).map((p) => (p.team !== "" ? { whoId: p.whoId, who: p.who, team: p.team } : { whoId: p.whoId, who: p.who }))
        )
      : "[]";

    const editing = editBoardId !== "";
    // the board this wizard is bound to; minted when create mode reaches
    // the Meeting board step (that save also seeds Agenda + Actions)
    let boardId = editBoardId;
    let outputJson = editing ? serializeWizardDraft(parseWizardDraft(editRaw)) : "";
    let lastSavedRaw = editing ? editRaw : "";
    let dirty = false;

    // ---- unsaved-changes bar (same look as Settings) ----
    const saveBar = el("div", "app-save-bar");
    const saveMsg = el("span", "app-save-bar-msg", "You have unsaved changes.");
    const discardBtn = el("button", "app-btn", "Discard") as HTMLButtonElement;
    const saveNowBtn = el("button", "app-btn app-btn-primary", "Save now") as HTMLButtonElement;
    saveBar.append(saveMsg, el("span", "app-bar-gap"), discardBtn, saveNowBtn);
    parent.insertBefore(saveBar, host);
    watchPresses();
    const showBar = () => {
      // before the board exists nothing is saved yet — a bar would lie
      saveBar.classList.toggle("app-save-bar-on", dirty && boardId !== "");
    };
    const paintBar = () => afterPress(showBar);
    const markDirty = () => {
      if (!dirty) {
        dirty = true;
        paintBar();
      }
    };
    const markClean = () => {
      dirty = false;
      paintBar();
    };

    const saveBlob = async (): Promise<void> => {
      if (boardId === "") boardId = mintBoardId((JSON.parse(outputJson) as { title?: string }).title ?? "meeting");
      const put = async () => {
        const raw = outputJson;
        await saveMeetingBoard(boardId, raw);
        lastSavedRaw = raw;
        if (raw === outputJson) markClean();
      };
      // refused: said in the "Not saved" bar, and whoever asked goes no
      // further (2026-12-29: the wizard closed over a refused save)
      if (!(await guardSave(`meeting|${boardId}`, "this meeting", put(), put))) throw new Error("the meeting was not saved");
    };
    /** Save, and answer whether it was. */
    const trySave = (): Promise<boolean> =>
      saveBlob().then(
        () => true,
        () => false
      );
    discardBtn.addEventListener("click", () => {
      outputJson = lastSavedRaw === "" ? "" : serializeWizardDraft(parseWizardDraft(lastSavedRaw));
      view?.setDraft(parseWizardDraft(lastSavedRaw));
      markClean();
    });
    saveNowBtn.addEventListener("click", () => void trySave());

    // directory adds carry their Entra hit (email) for roster registration
    const dirCache = new Map<string, { mail: string }>();

    view = new MeetingWizardView(host, {
      onChange: (draft) => {
        outputJson = serializeWizardDraft(draft);
        markDirty();
      },
      onDirectoryAdd: (p) => {
        // register the invitee as an app person — but never overwrite
        // someone who already has a roster row (site/role would reset)
        const put = async () => {
          if (await viewerPerson(p.whoId)) return;
          // joining the roster grants access — upsertPerson itself
          // syncs the access group (an admin who isn't a group owner
          // reconciles later via Sync now)
          await upsertPerson({
            whoId: p.whoId,
            who: p.who,
            email: dirCache.get(p.whoId)?.mail ?? "",
            site: "",
            department: "",
            area: "",
            team: "",
            role: "user",
            active: true,
          });
        };
        void guardSave(`roster|${p.whoId}`, `${p.who} as a person of the app`, put(), put, true);
      },
      onSubmit: () => {
        // Done: persist anything outstanding, then back to where it was opened
        if (!hosted) {
          console.log("demo: create meeting", outputJson);
          return;
        }
        void (async () => {
          if ((dirty || boardId === "") && !(await trySave())) return;
          window.location.hash = back;
        })();
      },
    });
    view.setTopicFocused(topicFocused);
    view.setTheme(appTheme());
    view.setChrome(
      editing
        ? editingName !== ""
          ? `Edit meeting — ${editingName}`
          : "Edit meeting"
        : "New meeting",
      ""
    );
    view.setOrgTree(parseOrgTree(org));
    // the process model, for the Organisation step's process picker
    const wizardView = view;
    void import("../store/processes").then(({ listProcessNodes, allSiteProcessRoots }) =>
      Promise.all([listProcessNodes(), allSiteProcessRoots()]).then(([nodes, types]) => wizardView.setProcesses(nodes, types)).catch(() => undefined)
    );
    if (hosted) {
      view.setRosterPatterns(await rosterPatternLibrary());
      // each site's teams, so a board can be one team's own (2026-12-15)
      view.setTeams(
        Object.fromEntries(
          Object.entries(await allSiteTeams()).map(([site, list]) => [site, list.map((t) => ({ department: t.department, area: t.area, team: t.team, pattern: t.pattern, place: t.place }))])
        )
      );
      view.setMeetingCategories((await meetingCategories()).map((c) => c.name));
      // Entra search: invite anyone in the organisation, app user or not
      view.setDirectorySearch(async (q) => {
        const hits = await searchEntra(q);
        for (const h of hits) dirCache.set(h.objectId, { mail: h.mail });
        return hits.map((h) => ({
          whoId: h.objectId,
          who: h.displayName,
          initials: "",
        }));
      });
    }
    view.setPeople(parsePeople(peopleRaw));
    view.setDraft(parseWizardDraft(editRaw));
    view.setSubmitLabel("Done");
    // help callouts, opened from Help in the top bar: one surface for
    // every step — what is on the screen shows
    helpSurface("board.setup", host);

    // ---- the embedded Meeting board step ----
    // The designer DOM is built once and re-attached on every wizard
    // re-render, so board edits survive step navigation.
    let designerDiv: HTMLDivElement | null = null;
    view.setBoardStep((stepHost) => {
      if (designerDiv) {
        stepHost.appendChild(designerDiv);
        return;
      }
      designerDiv = document.createElement("div");
      designerDiv.className = "app-wizard-designer";
      stepHost.appendChild(designerDiv);
      void (async () => {
        if (!hosted) {
          designerDiv!.appendChild(
            el("div", "app-board-note", "The board designer needs the Power Apps host.")
          );
          return;
        }
        // create mode: reaching this step saves the ritual (seeding the
        // default Agenda + Actions board) so there is a board to design
        if (boardId === "") {
          const note = el("div", "app-board-note", "Saving the meeting…");
          designerDiv!.appendChild(note);
          const ok = await trySave();
          note.remove();
          if (!ok) {
            designerDiv!.appendChild(el("div", "app-board-note", "The meeting could not be saved, so its board cannot be opened yet. Press Try again, then come back to this step."));
            designerDiv = null; // built afresh at the next visit
            return;
          }
        }
        // the designer reads the board, its card rows, every board's
        // manifest, the tile catalogue and the palettes before it can paint
        const stopLoading = showLoading(designerDiv!);
        try {
          const { mountDesigner } = await import("./composer");
          designerCleanup = await mountDesigner(designerDiv!, boardId);
        } finally {
          stopLoading();
        }
      })();
    });

    // leaving with unsaved meeting settings prompts save/discard/cancel
    if (hosted) {
      setLeaveGuard(async () => {
        if (!dirty || boardId === "") return true; // nothing saved yet = classic wizard bail
        const choice = await promptUnsaved();
        if (choice === "cancel") return false;
        if (choice === "save" && !(await trySave())) return false;
        return true;
      });
    }
    if (!hosted) {
      parent.prepend(
        el("div", "app-board-note", "Demo mode — Done logs instead of saving.")
      );
    }
  })().catch(bootFail(host, "The meeting wizard"));
  return () => {
    setLeaveGuard(null);
    designerCleanup?.();
    helpNone(host);
    view?.destroy();
  };
}
