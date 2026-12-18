// A priority's Updates tab (issue review 2026-12-17, issues 6 and 7):
// every initiative of the priority with its latest update, and under
// each the comments lately made on its actions. The primary initiative
// leads and keeps what its Commentary tab had (add, edit, the earlier
// updates); the others are read here and changed on their own boards.
// Loaded with the tab: nothing here is read, or fetched, before it is
// opened. Rules: updatesModel.ts.

import { clear, el } from "../../../shared/ui/dom";
import type { LtkAction } from "../../../shared/schema/actions";
import { todayIso } from "../../../shared/schema/id";
import { helpName } from "../help/help";
import type { Initiative } from "../improvement/initiativeModel";
import { updatesFrom } from "../improvement/commentaryModel";
import { renderUpdateCard } from "../improvement/commentary";
import { latestUpdatesOf } from "../store/initiatives";
import { actionsOf, recentComments, saidOn, updatesOrder, windowStart, type ActionSaid } from "./updatesModel";

export interface PriorityUpdatesOpts {
  host: HTMLElement;
  /** The priority's initiatives this person may see, as the Initiatives
   *  tab has them. */
  initiatives: Initiative[];
  /** Their actions, already loaded for the Actions tab. */
  actions: LtkAction[];
  /** "" = the priority has no primary initiative. */
  primaryId: string;
  /** The status rule's recency: what "lately" means for a comment. */
  recencyDays: number;
  stateColour: (i: Initiative) => string;
  /** The primary initiative's own commentary, as it always was. */
  mountPrimary: (host: HTMLElement) => void;
  onOpenBoard: (boardId: string) => void;
}

/** How many comments an initiative shows before "Show more". */
const SAID_SHOWN = 4;

function saidBlock(said: ActionSaid[], days: number): HTMLElement | null {
  if (said.length === 0) return null;
  const box = helpName("pri.popup.updates.said", el("div", "app-up-said"));
  box.appendChild(el("div", "app-up-saidhead", `Said on its actions · last ${days} days`));
  const list = el("div", "app-up-saidlist");
  const line = (s: ActionSaid): HTMLElement => {
    const row = el("div", "app-up-saidrow");
    row.append(el("div", "app-cm-meta", [s.who, saidOn(s.at), s.action].filter((x) => x !== "").join(" · ")), el("div", "app-up-saidtext", s.text));
    return row;
  };
  for (const s of said.slice(0, SAID_SHOWN)) list.appendChild(line(s));
  box.appendChild(list);
  if (said.length > SAID_SHOWN) {
    const more = el("button", "app-link app-up-more", `Show ${said.length - SAID_SHOWN} more`) as HTMLButtonElement;
    more.type = "button";
    more.addEventListener("click", () => {
      for (const s of said.slice(SAID_SHOWN)) list.appendChild(line(s));
      more.remove();
    });
    box.appendChild(more);
  }
  return box;
}

export function mountPriorityUpdates(o: PriorityUpdatesOpts): void {
  clear(o.host);
  const wrap = el("div", "app-up-tab");
  o.host.appendChild(wrap);
  const today = todayIso();
  const since = windowStart(today, o.recencyDays);
  const saidFor = (id: string): HTMLElement | null => saidBlock(recentComments(actionsOf(o.actions, id), since), o.recencyDays);

  // the primary leads, whether or not it is among the listed ones (a
  // confidential primary is shown to those who may see it, as before)
  if (o.primaryId !== "") {
    const sec = el("div", "app-up-init app-up-primary");
    const listed = o.initiatives.find((i) => i.id === o.primaryId);
    if (listed) sec.style.borderLeftColor = o.stateColour(listed);
    const ph = el("div");
    sec.appendChild(ph);
    o.mountPrimary(ph);
    const said = saidFor(o.primaryId);
    if (said) sec.appendChild(said);
    wrap.appendChild(sec);
  }

  const others = updatesOrder(o.initiatives, o.primaryId).filter((i) => i.id !== o.primaryId);
  const latestSlots = new Map<string, HTMLElement>();
  for (const i of others) {
    const sec = helpName("pri.popup.updates.other", el("div", "app-up-init"));
    sec.style.borderLeftColor = o.stateColour(i);
    const head = el("div", "app-up-head");
    head.appendChild(el("span", "app-up-title", i.title));
    head.appendChild(el("span", "app-bar-gap"));
    const open = el("button", "app-link", "Open board ↗") as HTMLButtonElement;
    open.type = "button";
    open.disabled = i.boardId === "";
    open.addEventListener("click", () => o.onOpenBoard(i.boardId));
    head.appendChild(open);
    const latest = el("div", "app-up-latest");
    latest.appendChild(el("div", "app-cp-muted", "Loading…"));
    latestSlots.set(i.id, latest);
    sec.append(head, latest);
    const said = saidFor(i.id);
    if (said) sec.appendChild(said);
    wrap.appendChild(sec);
  }
  if (o.primaryId === "" && others.length === 0) {
    wrap.appendChild(el("div", "app-cp-muted", "No initiatives yet. Their updates, and the comments on their actions, show here."));
    return;
  }
  if (others.length === 0) return;

  // ONE read for the others' latest updates, now that the tab is open
  void latestUpdatesOf(others).then(
    (found) => {
      if (!wrap.isConnected) return;
      for (const i of others) {
        const slot = latestSlots.get(i.id);
        if (!slot) continue;
        clear(slot);
        const ev = found.get(i.id);
        const u = ev ? updatesFrom([ev])[0] : undefined;
        slot.appendChild(u ? renderUpdateCard(u, today, null) : el("div", "app-cp-muted", "No update yet"));
      }
    },
    () => {
      if (!wrap.isConnected) return;
      for (const slot of latestSlots.values()) {
        clear(slot);
        slot.appendChild(el("div", "app-cp-muted", "The latest update could not be read."));
      }
    }
  );
}
