// (no suggestions are listed before typing)
// The action dialog's "Linked to" field and its confirmations, with stub
// targets. Buttons open the dialog on each kind of action.
import { ensureStylesheet } from "../../shared/ui/dom";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { openActionDialog } from "../../shared/ui/actionUi";
import { newAction, LtkAction } from "../../shared/schema/actions";
import { LinkTarget } from "../../shared/schema/actionLinks";
import { setActionCommentTeller, setActionLinkProvider, setActionViewerProvider, setEndorsementLookup } from "../../shared/ui/actionLinkProvider";
import { tellMessage, tellNames, tellRecipients } from "../src/actions/commentTellModel";

ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
const t = (over: Partial<LinkTarget>): LinkTarget => ({ kind: "ritual", id: "B1", boardId: "B1", title: "Daily production meeting", detail: "Bendigo / Packaging · Tier 1 · Jane Smith", keywords: "Sam Lee", mine: true, near: true, cards: { C1: "Actions", C2: "Safety cross" }, ...over });
const targets: LinkTarget[] = [
  t({}),
  t({ id: "B2", boardId: "B2", title: "Weekly site review", detail: "Bendigo · Tier 2 · Ann Ray", mine: false }),
  t({ id: "B3", boardId: "B3", title: "Packaging line 2 start-up huddle with a deliberately long name to prove wrapping", detail: "Bendigo / Packaging / Line 2 · Tier 1 · Tom Hall", mine: false }),
  t({ kind: "initiative", id: "I1", boardId: "init-I1", title: "Reduce changeover on line 2", detail: "Bendigo / Packaging · Jane Smith", keywords: "A3", cards: { K1: "Charter" } }),
  t({ kind: "initiative", id: "I2", boardId: "init-I2", title: "Packaging scrap reduction", detail: "Bendigo / Packaging · Sam Lee", keywords: "DMAIC", mine: false, cards: {} }),
];
let openBoardId: string | null = null;
setActionLinkProvider(() => Promise.resolve({ targets, personalWho: "u1", openBoardId, openHome: "" }));

setActionViewerProvider(() => ({ whoId: "u1", who: "Ben O'Brien" }));
// I1 asks for endorsement; the harness flips whether the viewer may give it
let endorser = false;
(window as unknown as { setEndorser: (v: boolean) => void }).setEndorser = (v) => (endorser = v);
setEndorsementLookup((a) => (a.initiativeId === "I1" ? { on: true, mine: endorser } : null));
// "Tell the others" (report 17c, 2026-12-08): a stub sender that marks
// the comments as the app's does, and keeps what it would have sent
const tellRoster = [
  { whoId: "u1", who: "Ben O'Brien", email: "ben@x.test" },
  { whoId: "u2", who: "Jane Smith", email: "jane@x.test" },
  { whoId: "u3", who: "Tom Hall", email: "tom@x.test" },
];
setActionCommentTeller({
  names: (action, writerId) => tellNames(action, writerId, tellRoster),
  tell: ({ action, comments }) => {
    const { to } = tellRecipients(action, "u1", tellRoster);
    const ids = new Set(comments.map((c) => c.id));
    action.comments = action.comments.map((c) => (ids.has(c.id) ? { ...c, told: { who: to.map((r) => r.name), how: "Teams" } } : c));
    (window as unknown as { sent: unknown }).sent = { to, ...tellMessage(action, comments, "Ben O'Brien"), after: JSON.parse(JSON.stringify(action.comments)) };
  },
});
const host = document.getElementById("h")!;
const people = [{ whoId: "u1", who: "Ben O'Brien" }, { whoId: "u2", who: "Jane Smith" }];
const make = (instanceId: string, initiativeId?: string): LtkAction => {
  const a = newAction({ source: "card", sourceId: "" });
  a.instanceId = instanceId;
  a.issue = "Guard on filler 2 is loose";
  a.description = "Refit and torque the guard bolts";
  a.assignees = [{ whoId: "u1", who: "Ben O'Brien", done: false }];
  if (initiativeId) a.initiativeId = initiativeId;
  return a;
};
const cases: [string, () => void][] = [
  ["Personal", () => open(make("hub:u1"), false)],
  ["On a ritual card", () => open(make("B1:C2"), false)],
  ["On an initiative", () => open(make("init-I1:board", "I1"), false)],
  ["Restricted initiative", () => open(make("init-X:K1", "X"), false)],
  ["With comments, on hold", () => {
    const a = make("B1:C2");
    a.pdca = "hold";
    a.comments = [{ whoId: "u2", who: "Jane Smith", when: "2026-09-26", text: "Guard bolts are on order, due Friday." }, { whoId: "u1", who: "Ben O'Brien", when: "2026-09-28", text: "Holding until the parts land." }];
    open(a, false);
  }],
  ["Initiative action, open", () => open(make("init-I1:K1", "I1"), false)],
  ["Tell the others", () => {
    // assigned to Jane and the viewer, raised by Tom; one comment sent before
    const a = make("B1:C2");
    a.assignees = [{ whoId: "u1", who: "Ben O'Brien", done: false }, { whoId: "u2", who: "Jane Smith", done: false }];
    a.createdBy = "u3";
    a.comments = [{ whoId: "u2", who: "Jane Smith", when: "2026-12-08", text: "Bolts arrived, fitting tomorrow.", id: "c-old", at: "2026-12-08T01:00:00.000Z", told: { who: ["Ben O'Brien", "Tom Hall"], how: "Teams" } }];
    open(a, false);
  }],
  ["Shared, 0 of 3 done", () => {
    // Closed asks (report 5, 2026-12-13): three people, no part done
    const a = make("B1:C2");
    a.assignees = [{ whoId: "u1", who: "Ben O'Brien", done: false }, { whoId: "u2", who: "Jane Smith", done: false }, { whoId: "u3", who: "Tom Hall", done: false }];
    open(a, false);
  }],
  ["Nobody on it", () => {
    // the reporter's: an open action with nobody on it — Closed, then tick the people
    const a = make("B1:C2");
    a.assignees = [];
    open(a, false);
  }],
  ["Nobody to tell", () => {
    const a = make("hub:u1");
    a.createdBy = "u1";
    open(a, false);
  }],
  ["Awaiting endorsement", () => {
    const a = make("init-I1:K1", "I1");
    a.status = "verify";
    a.pdca = "closed";
    open(a, false);
  }],
  ["People search", () => {
    // names as PRODUCTION writes them, "Last, First (ORG)", behind the
    // search box: the one people rule (personMatch.ts, 2026-12-22)
    const a = make("B1:C2");
    a.assignees = [];
    open(a, false, false, [
      ...people,
      ...["O'Brien, Ben (RTA)", "Obuya, Ben (RTA)", "Benson, Ali (RTA)", "Rubens, Carla (RTA)", "Vallance-Smith, Sue (RTA)", "García, José (RTA)", "MacDonald, Flora (RTA)"].map((who, n) => ({ whoId: `s${n}`, who, secondary: true })),
      { whoId: "pat.lee@x.test", who: "Site Office", secondary: true },
    ]);
  }],
  ["Quick add (board open)", () => { openBoardId = "init-I1"; open(make("hub:u1"), true, true); openBoardId = null; }],
];
function open(action: LtkAction, isNew: boolean, linkToOpenBoard = false, who = people): void {
  openActionDialog({ host, action, people: who, isNew, linkToOpenBoard, onCommit: (saved) => {
    (window as unknown as { last: unknown }).last = JSON.parse(JSON.stringify(saved));
    console.log("commit", saved.id, saved.instanceId, saved.initiativeId ?? "-", saved.status, saved.due);
  } });
}
const bar = document.getElementById("bar")!;
for (const [label, fn] of cases) {
  const b = document.createElement("button");
  b.textContent = label;
  b.id = `case-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  b.style.cssText = "font:inherit;padding:8px 12px;border:1px solid #cfc8bc;border-radius:6px;background:#fff;cursor:pointer";
  b.addEventListener("click", fn);
  bar.appendChild(b);
}
(window as unknown as { cases: typeof cases }).cases = cases;
