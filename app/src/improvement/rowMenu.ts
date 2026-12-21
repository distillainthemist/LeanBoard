// The initiative row's ⋮ menu — ONE module for every list that shows
// initiatives (issue 32, Ben 2026-10-19: the priority popup's rows get
// the same five actions as the Improvement tab): Open · Edit details ·
// Flag / Clear flag · Escalate to sponsor · Archive / Restore.

import { handDuplicate } from "./duplicate";
import type { RosterPerson } from "../store/mappers";
import { appendInitiativeEvent, saveInitiative } from "../store/initiatives";
import { boardUrl } from "../links";
import { AdminScope, Initiative, adminOver, myRoles } from "./initiativeModel";
import { MenuEntry, openMenu } from "../menu";

export interface RowMenuDeps {
  /** Where the Edit details / Escalate dialogs mount. */
  host: HTMLElement;
  viewer: { whoId: string; adminScope: AdminScope };
  actor: () => { whoId: string; who: string };
  roster: RosterPerson[];
  /** The period an archive stamps as the initiative's end. */
  currentPeriod: string;
  onOpen: (i: Initiative) => void;
  /** After any write — the caller re-reads and repaints. */
  onChanged: () => void;
  /** "Duplicate…" where the create form is at hand (the Improvement
   *  tab). Absent: the copy is handed to that tab, which opens it. */
  onDuplicate?: (i: Initiative) => void;
  /** More entries, after the standing ones (the admin table's "Close
   *  initiative…", issue review 2026-12-21). */
  extra?: (i: Initiative) => MenuEntry[];
}

/** May this viewer act on the initiative: a role on it, or an admin
 *  whose scope reaches it (a site admin: their own site's initiatives). */
export function mayManageInitiative(i: Initiative, viewer: { whoId: string; adminScope: AdminScope }): boolean {
  return myRoles(i, viewer.whoId).length > 0 || adminOver(i, viewer.adminScope);
}

/** Opens the menu under `anchor`; returns a remover for the caller's
 *  cleanup list. */
export function openInitiativeRowMenu(anchor: HTMLElement, i: Initiative, d: RowMenuDeps): () => void {
  const entries: MenuEntry[] = [];
  const item = (label: string, run: () => void, disabled = false) => {
    entries.push({ label, run, disabled });
  };
  const mine = mayManageInitiative(i, d.viewer);

  const setFlag = async (flag: Initiative["flag"]) => {
    if (flag !== "") {
      // one flag (2026-11-17): what is needed, and optionally the sponsor told
      const { openFlagDialog, flagOrgLine } = await import("./escalate");
      const sponsors = (i.roles.sponsor ?? [])
        .map((p) => ({ name: p.who, email: d.roster.find((r) => r.whoId === p.whoId)?.email ?? "" }))
        .filter((p) => p.email !== "");
      openFlagDialog({
        host: d.host,
        initiativeTitle: i.title,
        orgLine: flagOrgLine(d.actor().who, i),
        recipients: sponsors,
        link: boardUrl(i.boardId),
        onFlag: async (note, notified) => {
          i.flag = "flag";
          i.flagNote = note;
          await saveInitiative(i);
          await appendInitiativeEvent(i, "flag", { flag: "flag", note, notified }, d.actor());
          d.onChanged();
        },
      });
      return;
    }
    i.flag = "";
    i.flagNote = "";
    await saveInitiative(i);
    await appendInitiativeEvent(i, "flag", { flag: "" }, d.actor());
    d.onChanged();
  };

  const archive = async () => {
    i.status = i.status === "archived" ? "active" : "archived";
    i.toPeriod = i.status === "archived" ? d.currentPeriod : "";
    await saveInitiative(i);
    await appendInitiativeEvent(i, i.status === "archived" ? "archived" : "reopened", {}, d.actor());
    d.onChanged();
  };

  item("Open", () => d.onOpen(i), i.boardId === "");
  item("Edit details…", () => {
    void import("./editDetails").then(({ openEditDetails }) => {
      openEditDetails({ host: d.host, initiative: i, actor: d.actor(), onSaved: () => d.onChanged() });
    });
  }, !mine);
  // start a new initiative from this one (issue review 2026-12-17,
  // issues 3, 4 and 5): the create form, filled in — for anyone, as
  // "＋ Initiative" is
  item("Duplicate…", () => {
    if (d.onDuplicate) d.onDuplicate(i);
    else {
      handDuplicate(i.id);
      window.location.hash = "#/improvement";
    }
  });
  item(i.flag === "" ? "⚐ Flag — needs support…" : "Clear flag", () => void setFlag(i.flag === "" ? "flag" : ""), !mine);
  item("Health check (next update)", () => undefined, true);
  item("Move stage (next update)", () => undefined, true);
  item(i.status === "archived" ? "Restore" : "Archive", () => void archive(), !mine);
  for (const e of d.extra?.(i) ?? []) entries.push(e);

  const menu = openMenu(anchor, entries);
  return () => menu.close();
}
