// Group membership in the app (2026-10-28 report 3, Ben): the document
// controllers and the owners & approvers groups listed, added to from
// the directory and removed from — through the Office 365 Groups
// connector's Graph passthrough under the signed-in person's delegated
// rights. A group OWNER may manage its membership with no directory
// role, so the dialog checks ownership first and says so when it is
// missing. A person added to Document controllers also becomes a
// MEMBER and an OWNER of the owners & approvers group (Ben, 2026-10-29),
// so controllers can manage the pool; removal takes the ownership
// away with the last-owner guard and leaves the membership.

import { clear, el } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { openDialog } from "../../../shared/ui/dialog";
import { confirmRemoval } from "../prompts";
import { addMember, addOwner, groupMembers, isGroupOwner, removeMember, removeOwnerGuarded, GroupMember } from "../store/accessGroup";
import { searchEntra } from "../store/people";
import { invalidateAccessGates } from "./accessGates";
import { LOCKED_REFUSAL, mayLeavePool } from "./groupRule";

export interface GroupMembersOpts {
  host: HTMLElement;
  kind: "controllers" | "pool";
  group: { id: string; name: string };
  /** The owners & approvers group, when managing the controllers: a
   *  controller is made its member and owner too. null = not linked. */
  pool: { id: string; name: string } | null;
  viewer: { objectId: string; name: string };
  onChanged?: () => void;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 160);

export interface DocGroups {
  controllers: { id: string; name: string } | null;
  pool: { id: string; name: string } | null;
}

/** The two groups' membership and the viewer's ownership of each, read
 *  once for a register (the Users tab's Document groups column). */
export interface DocGroupsState extends DocGroups {
  inControllers: Set<string>;
  inPool: Set<string>;
  ownsControllers: boolean;
  ownsPool: boolean;
  /** Lookups that failed, by group name — the column says so. */
  failed: string[];
}

export async function loadDocGroups(viewerId: string): Promise<DocGroupsState> {
  const { appDocsConfig } = await import("./docsStore");
  const cfg = await appDocsConfig();
  const st: DocGroupsState = {
    controllers: cfg.controllersGroupId !== "" ? { id: cfg.controllersGroupId, name: cfg.controllersGroupName || "Document controllers" } : null,
    pool: cfg.ownersGroupId !== "" ? { id: cfg.ownersGroupId, name: cfg.ownersGroupName || "Owners & approvers" } : null,
    inControllers: new Set(),
    inPool: new Set(),
    ownsControllers: false,
    ownsPool: false,
    failed: [],
  };
  const read = async (g: { id: string; name: string } | null, into: Set<string>, own: (v: boolean) => void) => {
    if (g === null) return;
    try {
      const [members, owner] = await Promise.all([groupMembers(g.id), viewerId !== "" ? isGroupOwner(g.id, viewerId) : Promise.resolve(false)]);
      for (const m of members) into.add(m.id);
      own(owner);
    } catch {
      st.failed.push(g.name);
    }
  };
  await Promise.all([read(st.controllers, st.inControllers, (v) => (st.ownsControllers = v)), read(st.pool, st.inPool, (v) => (st.ownsPool = v))]);
  return st;
}

/** Add to a group. A controller is ALSO made a member and an owner of
 *  the owners & approvers group (Ben, 2026-10-29). Throws when the main
 *  add fails; returns the warnings for the side effects that did not. */
export async function addToGroup(kind: "controllers" | "pool", groups: DocGroups, entraId: string): Promise<string[]> {
  const main = kind === "controllers" ? groups.controllers : groups.pool;
  if (main === null) throw new Error("the group is not linked");
  await addMember(main.id, entraId);
  const tails: string[] = [];
  if (kind === "controllers" && groups.pool !== null) {
    try {
      await addMember(groups.pool.id, entraId);
    } catch (e) {
      tails.push(`not made a member of ${groups.pool.name}: ${errText(e)}`);
    }
    try {
      await addOwner(groups.pool.id, entraId);
    } catch (e) {
      tails.push(`not made an owner of ${groups.pool.name}: ${errText(e)}`);
    }
  }
  invalidateAccessGates();
  return tails;
}

/** Remove from a group. A controller removed also loses the ownership
 *  of the owners & approvers group (last-owner guard); the membership
 *  stays. Throws when the main remove fails; returns the warnings. */
export async function removeFromGroup(kind: "controllers" | "pool", groups: DocGroups, entraId: string): Promise<string[]> {
  const main = kind === "controllers" ? groups.controllers : groups.pool;
  if (main === null) throw new Error("the group is not linked");
  // a controller is always an owner/approver (groupRule.ts): the
  // backstop for every road that takes someone out of the owners group
  if (kind === "pool" && groups.controllers !== null) {
    const controllers = await groupMembers(groups.controllers.id);
    if (!mayLeavePool(controllers.some((m) => m.id === entraId))) throw new Error(LOCKED_REFUSAL);
  }
  await removeMember(main.id, entraId);
  const tails: string[] = [];
  if (kind === "controllers" && groups.pool !== null) {
    try {
      await removeOwnerGuarded(groups.pool.id, entraId);
    } catch (e) {
      tails.push(`they still own ${groups.pool.name}: ${errText(e)}`);
    }
  }
  invalidateAccessGates();
  return tails;
}

/** The confirm wording before a removal — shared by the dialog and the
 *  Users register's column. */
export function removalNote(kind: "controllers" | "pool"): string {
  return kind === "controllers"
    ? "They lose document admin at once. Their ownership of the owners & approvers group goes too; their membership of it stays, so documents naming them keep their owner or approver."
    : "They can no longer be picked as an owner or approver. Documents already naming them keep them — the health report lists those.";
}

export function openGroupMembers(opts: GroupMembersOpts): void {
  const { group, kind } = opts;
  const groups: DocGroups = kind === "controllers" ? { controllers: group, pool: opts.pool } : { controllers: null, pool: group };
  /** Managing the owners group: who is a controller, read once — such a
   *  person cannot be removed here (groupRule.ts). Until it is read, and
   *  if it cannot be, the remove itself still checks. */
  let controllerIds = new Set<string>();
  let repaint: () => void = () => undefined;
  if (kind === "pool") {
    void (async () => {
      try {
        const { appDocsConfig } = await import("./docsStore");
        const cfg = await appDocsConfig();
        if (cfg.controllersGroupId === "") return;
        groups.controllers = { id: cfg.controllersGroupId, name: cfg.controllersGroupName || "Document controllers" };
        controllerIds = new Set((await groupMembers(cfg.controllersGroupId)).map((m) => m.id));
        repaint();
      } catch {
        /* the list stays as it is; a removal is still checked */
      }
    })();
  }
  const dlg = openDialog({
    host: opts.host,
    title: `Members — ${group.name}`,
    maxWidth: 560,
    buttons: [{ label: "Close", kind: "secondary", onClick: () => dlg.close() }],
  });
  dlg.body.appendChild(
    el(
      "div",
      "app-settings-note",
      kind === "controllers"
        ? `Document controllers hold full document admin. Adding someone here also makes them a member and an owner of the owners & approvers group${opts.pool ? ` (${opts.pool.name})` : " (not linked yet — nothing to own)"}, so they can manage it.`
        : "The eligibility pool: the owner and approver pickers select from these people. Being in the group grants nothing on its own — rights on a document come from being named on it."
    )
  );
  const ownerLine = el("div", "app-settings-note", "Checking that you own this group…");
  dlg.body.appendChild(ownerLine);
  const status = el("div", "app-docs-addstatus");
  const searchWrap = el("div", "app-grp-search");
  // the standing type-ahead (tranche 5, F5): a member already in the
  // group is shown, and cannot be picked again
  const search = buildTypeAhead({
    placeholder: "Search the directory to add someone…",
    inputClass: "app-input",
    noneWords: "No one in the directory matches.",
    remote: {
      failed: "The directory search failed. Check the connection and type again.",
      search: async (q) => {
        const found = await searchEntra(q);
        const have = new Set(members.map((m) => m.id));
        return found.map((hit) => ({
          label: hit.displayName,
          sub: [hit.mail, hit.department].filter(Boolean).join(" · "),
          tag: have.has(hit.objectId) ? "a member" : "",
          disabled: have.has(hit.objectId),
          run: () => add(hit),
        }));
      },
    },
  });
  searchWrap.appendChild(search.el);
  const list = el("div", "app-grp-list");
  dlg.body.append(searchWrap, el("div", "app-field-label", "Members"), list, status);

  let canWrite = false;
  let members: GroupMember[] = [];
  const say = (text: string, warn = false) => {
    status.textContent = text;
    status.classList.toggle("app-docs-addstatus-warn", warn);
  };

  const paintList = () => {
    clear(list);
    if (members.length === 0) {
      list.appendChild(el("div", "app-field-hint", "No members yet."));
      return;
    }
    for (const m of [...members].sort((a, b) => a.name.localeCompare(b.name))) {
      const row = el("div", "app-grp-row");
      const text = el("div", "app-grp-text");
      text.append(el("div", "app-people-name", m.name || m.email), el("div", "app-user-email", m.email));
      row.appendChild(text);
      if (canWrite) {
        const rm = el("button", "app-link", "Remove") as HTMLButtonElement;
        const self = m.id === opts.viewer.objectId;
        if (self) {
          rm.disabled = true;
          rm.title = "You cannot remove yourself here — another owner does that";
        } else if (kind === "pool" && !mayLeavePool(controllerIds.has(m.id))) {
          rm.disabled = true;
          rm.title = LOCKED_REFUSAL;
        }
        rm.addEventListener("click", () => void remove(m, rm));
        row.appendChild(rm);
      }
      list.appendChild(row);
    }
  };

  repaint = paintList;

  const reload = async () => {
    try {
      members = await groupMembers(group.id);
      paintList();
    } catch (e) {
      clear(list);
      list.appendChild(el("div", "app-cp-err", `The members could not be read: ${errText(e)}`));
    }
  };

  const remove = async (m: GroupMember, btn: HTMLButtonElement) => {
    const ok = await confirmRemoval(`${m.name || m.email} from ${group.name}`, removalNote(kind));
    if (!ok) return;
    btn.disabled = true;
    say(`Removing ${m.name || m.email}…`);
    let tails: string[];
    try {
      tails = await removeFromGroup(kind, groups, m.id);
    } catch (e) {
      btn.disabled = false;
      say(`Could not remove ${m.name || m.email}: ${errText(e)}`, true);
      return;
    }
    opts.onChanged?.();
    say(`${m.name || m.email} removed ✓${tails.length > 0 ? ` — ${tails.join("; ")}` : ""}`, tails.length > 0);
    await reload();
  };

  /** Add one person; a refusal is thrown, and the type-ahead says it
   *  under their name. */
  const add = async (hit: { objectId: string; displayName: string; mail: string }) => {
    say(`Adding ${hit.displayName}…`);
    let tails: string[];
    try {
      tails = await addToGroup(kind, groups, hit.objectId);
    } catch (e) {
      say(`Could not add ${hit.displayName}: ${errText(e)}`, true);
      throw new Error(`Could not add: ${errText(e)}`);
    }
    opts.onChanged?.();
    say(`${hit.displayName} added ✓${tails.length > 0 ? ` — ${tails.join("; ")}` : ""}`, tails.length > 0);
    await reload();
  };

  void (async () => {
    let owner = false;
    try {
      owner = await isGroupOwner(group.id, opts.viewer.objectId);
    } catch (e) {
      ownerLine.textContent = `Your ownership of the group could not be checked: ${errText(e)}`;
    }
    canWrite = owner;
    if (owner) ownerLine.textContent = "You own this group in Entra, so you can add and remove its members here.";
    else if (ownerLine.textContent?.startsWith("Checking")) {
      ownerLine.textContent =
        kind === "controllers"
          ? "You are not an owner of this group in Entra, so its members can only be read here — an owner of the group adds you in Entra."
          : "You are not an owner of this group in Entra, so its members can only be read here — a super admin adds you to Document controllers (which makes you an owner), or an owner of the group adds you in Entra.";
    }
    searchWrap.style.display = owner ? "" : "none";
    await reload();
  })();
}
