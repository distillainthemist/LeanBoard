// "Send down…" (cards proposal 2026-12-15, piece 4, stage B; walk item
// 3): the organisations beneath, as the app's ONE tick tree. A parent's
// tick takes everything under it, a branch can be unticked, and the
// parent's "only" row sends to it and no further.
//
// A level IN BETWEEN adds organisations of its own and cannot take away
// what a level above sent: those ticks are put back as soon as they are
// pressed, and the popup says how many there are.
//
// A FIRST send opens with EVERYONE ticked (Ben, stage B walk,
// 2026-12-16: most messages go to everyone, and the popup's job is to
// take the few out). One row above the tree, "Everyone beneath …",
// ticks and unticks the lot. A message already sent beneath opens on
// what stands.
//
// TELLING PEOPLE (stage E, walk item 8): once a send is saved, the
// app's ONE message panel is offered (`actions/message`
// `openMessagePanel` — as when a priority is proposed or a problem
// assigned), addressed to the owners of the organisations ONE LEVEL
// DOWN that the send reaches, never the sender; the words editable,
// Teams or email, "Skip". Nobody to tell is no panel. The send is made
// FIRST: a message skipped, or one that fails, never undoes it.
//
// The tree lives under src/docs/, which the board path must not reach
// statically: it is loaded here by a dynamic import.

import { clear, el } from "../../../shared/ui/dom";
import { OrgRef, orgKey, orgName, orgPath } from "../../../shared/schema/orgAddress";
import { stepRecipients } from "../priorities/stepMessageModel";
import { allBeneath, lockedBeneath, sendPlan, SiteTree, ticksBeneath, toTell } from "./marks";
import { hasStarted, Message, Who } from "./model";
import { todayIso } from "../../../shared/schema/id";
import CARD_SHAPES from "../help/shapes/card.generated.json";
import { helpShapes } from "../help/dot";
import { helpButton, helpName } from "../help/help";

helpShapes(CARD_SHAPES);

export interface SendDialogOpts {
  message: Message;
  /** The organisation it is being sent FROM: the card's own. */
  here: OrgRef;
  /** Where the message stands sent. */
  reach: ReadonlyMap<string, string>;
  tree: SiteTree;
  actor: Who;
  /** The send was saved. */
  onSent: (plan: { add: string[]; remove: string[] }) => void;
}

export function openSendDialog(o: SendDialogOpts): void {
  const scrim = el("div", "app-modal-overlay");
  const dlg = el("div", "app-modal app-modal-pinned app-pb-dialog app-msg-send");
  const close = () => scrim.remove();
  const head = el("div", "app-pb-head");
  head.append(el("div", "app-modal-title", "Send down"), el("div", "app-pb-sub", `${o.message.line} · from ${orgName(o.here)}`));
  const helpAt = el("div", "app-pb-headtools");
  const search = el("input", "app-input app-pb-search") as HTMLInputElement;
  search.type = "search";
  search.placeholder = "Find an organisation";
  search.setAttribute("aria-label", "Find an organisation");
  const everyone = helpName("card.messages.send.everyone", el("label", "app-docs-ftree-item app-msg-everyone"));
  const everyBox = el("input") as HTMLInputElement;
  everyBox.type = "checkbox";
  everyone.append(everyBox, el("span", undefined, `Everyone beneath ${orgName(o.here)}`));
  const body = helpName("card.messages.send.tree", el("div", "app-cp-modal-body app-msg-sendtree"));
  body.appendChild(el("div", "app-cp-muted", "Loading…"));
  const foot = el("div", "app-modal-footer");
  const note = helpName("card.messages.send.count", el("span", "app-pb-note"));
  const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
  cancel.type = "button";
  cancel.addEventListener("click", close);
  const go = el("button", "app-btn app-btn-primary", "Send") as HTMLButtonElement;
  go.type = "button";
  go.disabled = true;
  foot.append(note, cancel, helpName("card.messages.send.go", go));
  dlg.append(head, everyone, body, foot);
  scrim.appendChild(dlg);
  document.body.appendChild(scrim);
  // a form never closes on a click outside it; Escape leaves
  scrim.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && search.value === "") close();
  });

  const beneath = allBeneath(o.here, o.tree);
  if (beneath.length === 0) {
    clear(body);
    body.appendChild(el("div", "app-cp-muted", `${orgName(o.here)} has no organisation beneath it to send this to.`));
    cancel.textContent = "Close";
    everyone.remove();
    go.remove();
    cancel.focus();
    return;
  }
  // an organisation as the tree's node: its key, and its path of names
  // from just under where the send is made
  const base = orgPath(o.here).length;
  const nodes = beneath.map((b) => ({ id: orgKey(b), labels: orgPath(b).slice(base).map(orgName) }));
  const locked = lockedBeneath(o.reach, o.here);
  const stands = ticksBeneath(o.reach, o.here);
  // nothing sent beneath here yet: everyone, unless some are taken out
  let ticks = stands.size === 0 ? new Set(nodes.map((n) => n.id)) : stands;
  const open = new Set(nodes.map((n) => n.id));
  // a long tree gets a search; a short one is read at a glance
  if (nodes.length > 12) {
    head.appendChild(search);
    helpAt.style.marginLeft = "0";
  }
  helpAt.appendChild(helpButton("card.messages.send", dlg));
  head.appendChild(helpAt);

  void Promise.all([import("../docs/tickTree"), import("../docs/filterModel")]).then(([{ tickTree }, { picksOf, toggleTick }]) => {
    if (!scrim.isConnected) return;
    const hold = () => {
      const plan = sendPlan(o.reach, o.here, ticks, beneath);
      const n = ticks.size;
      note.textContent = `${n} ${n === 1 ? "organisation" : "organisations"}${locked.size > 0 ? ` · ${locked.size} sent from above ${locked.size === 1 ? "stays" : "stay"}` : ""}`;
      go.disabled = plan.add.length === 0 && plan.remove.length === 0;
      everyBox.checked = n === nodes.length;
      everyBox.indeterminate = n > 0 && n < nodes.length;
    };
    const tree = tickTree({
      host: body,
      nodes,
      picks: () => picksOf(nodes, ticks),
      query: () => search.value,
      open,
      onTick: (node, onlyRow) => {
        ticks = toggleTick(nodes, ticks, node.id, onlyRow);
        // what a level above sent is not this level's to take away
        for (const key of locked) ticks.add(key);
        tree.paint();
        hold();
      },
      words: {
        whole: " — ticking it sends to everything under it",
        part: " — part of it is ticked; ticking it sends to everything under it",
        only: (name) => `${name} itself, and nothing under it`,
      },
    });
    // all of them, or none (what a level above sent stays)
    everyBox.addEventListener("change", () => {
      ticks = ticks.size === nodes.length ? new Set(locked) : new Set(nodes.map((n) => n.id));
      tree.paint();
      hold();
    });
    search.addEventListener("input", () => tree.paint());
    tree.paint();
    hold();
    go.addEventListener("click", () => {
      const plan = sendPlan(o.reach, o.here, ticks, beneath);
      if (plan.add.length === 0 && plan.remove.length === 0) return;
      go.disabled = true;
      note.textContent = "Sending…";
      void import("../store/messageMarks")
        .then((s) => s.sendMessage(o.message.rowId, o.here, plan, o.actor))
        .then(
          () => {
            o.onSent(plan);
            close();
            void offerMessage(o, plan.add);
          },
          () => {
            note.textContent = "Not sent. Check the connection and try again.";
            go.disabled = false;
          }
        );
    });
    (body.querySelector("input") as HTMLElement | null)?.focus();
  });
}

const niceDay = (iso: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/** Offer the message panel to the owners of the organisations one
 *  level down that a send newly reaches. Never throws: the send stands
 *  whatever becomes of the message. */
async function offerMessage(o: SendDialogOpts, added: string[]): Promise<void> {
  try {
    const told = toTell(added, o.here, o.tree);
    if (told.length === 0) return;
    const [{ siteOwnersByKey }, { listPeople }] = await Promise.all([import("../store/siteTree"), import("../store/people")]);
    const [owners, roster] = await Promise.all([siteOwnersByKey(o.here.company, o.here.site), listPeople().catch(() => [])]);
    const refs = told.flatMap((t) => owners.get(orgKey(t)) ?? []);
    const people = stepRecipients(
      refs.map((r) => r.whoId),
      (id) => refs.find((r) => r.whoId === id)?.who ?? "",
      (id) => roster.find((x) => x.whoId === id)?.email ?? "",
      o.actor.whoId
    );
    if (people.length === 0) return;
    const names = told.length <= 3 ? told.map(orgName).join(", ") : `${told.length} organisations`;
    const starts = hasStarted(o.message, todayIso()) ? "" : ` It starts ${niceDay(o.message.starts)}.`;
    const [m, l] = await Promise.all([import("../actions/message"), import("../links")]);
    m.openMessagePanel({
      title: `Tell ${names}`,
      note: "",
      recipients: () => people,
      subject: `A message to pass on: ${o.message.line}`,
      body: `${o.actor.who || "Someone"} sent \u201c${o.message.line}\u201d from ${orgName(o.here)} to ${names}, to be passed on and signed off by ${niceDay(o.message.due)}.${starts}`,
      link: l.appLinkUrl(),
      cancelLabel: "Skip",
    });
  } catch {
    /* the send stands; nothing is offered */
  }
}
