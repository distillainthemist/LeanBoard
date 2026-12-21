// Asking to link an initiative to a priority (issue review 2026-12-21,
// issue 12): the rules of a request, and the guard that stops a copy
// read before an approval from taking the approved link off again.

import { describe, expect, it } from "vitest";
import {
  askCandidates,
  DECIDED_KEPT,
  isWaiting,
  LinkRequest,
  linksAfterApproval,
  linksToSave,
  parseLinkRequests,
  requestsWaitingOn,
  serializeLinkRequests,
  waitingRequests,
  waitingWords,
  withAsk,
  withDecision,
  withoutAsk,
} from "../improvement/linkRequests";
import { asksDiff, asksOf } from "../improvement/linkAsk";
import { stepDraft } from "../priorities/stepMessageModel";
import storeSrc from "../store/initiatives.ts?raw";
import requestsStoreSrc from "../store/linkRequests.ts?raw";
import schemaSrc from "../../../data/schema.mjs?raw";

const ann = { whoId: "u-ann", who: "Ann" };
const bob = { whoId: "u-bob", who: "Bob" };
const T1 = "2026-12-21T01:00:00.000Z";
const T2 = "2026-12-22T01:00:00.000Z";

describe("a request", () => {
  it("is added once: asking again while it waits changes nothing", () => {
    const one = withAsk([], "p1", ann, T1);
    expect(one).toEqual([{ priorityId: "p1", by: "u-ann", byName: "Ann", at: T1 }]);
    expect(withAsk(one, "p1", bob, T2)).toBe(one);
    expect(isWaiting(one, "p1")).toBe(true);
    expect(isWaiting(one, "p2")).toBe(false);
  });
  it("is decided by whoever answers, with the reason of a decline", () => {
    const one = withAsk([], "p1", ann, T1);
    const no = withDecision(one, "p1", false, bob, T2, "  Belongs under the site's own priority  ");
    expect(no[0].decided).toEqual({ by: "u-bob", byName: "Bob", at: T2, approved: false, reason: "Belongs under the site's own priority" });
    expect(isWaiting(no, "p1")).toBe(false);
    const yes = withDecision(one, "p1", true, bob, T2);
    expect(yes[0].decided).toEqual({ by: "u-bob", byName: "Bob", at: T2, approved: true });
  });
  it("cannot be decided twice: the second answer changes nothing", () => {
    const decided = withDecision(withAsk([], "p1", ann, T1), "p1", true, bob, T2);
    expect(withDecision(decided, "p1", false, ann, T2)).toBe(decided);
  });
  it("declined, may be asked again as a new request", () => {
    const declined = withDecision(withAsk([], "p1", ann, T1), "p1", false, bob, T1);
    const again = withAsk(declined, "p1", ann, T2);
    expect(again.length).toBe(2);
    expect(waitingRequests(again).map((r) => r.at)).toEqual([T2]);
  });
  it("is taken back by its requester while it waits, and only then", () => {
    const one = withAsk([], "p1", ann, T1);
    expect(withoutAsk(one, "p1")).toEqual([]);
    const decided = withDecision(one, "p1", true, bob, T2);
    expect(withoutAsk(decided, "p1")).toEqual(decided);
  });
});

describe("the requests column", () => {
  it("round-trips", () => {
    const list = withDecision(withAsk(withAsk([], "p1", ann, T1), "p2", ann, T1), "p2", false, bob, T2, "No");
    expect(parseLinkRequests(serializeLinkRequests(list))).toEqual([list[0], list[1]]);
  });
  it("is empty text for nothing, and reads rubbish as nothing", () => {
    expect(serializeLinkRequests([])).toBe("");
    expect(parseLinkRequests("")).toEqual([]);
    expect(parseLinkRequests("{broken")).toEqual([]);
    expect(parseLinkRequests('[{"by":"x"}, 3, null]')).toEqual([]);
  });
  it("keeps every waiting request and only the newest decided ones", () => {
    let list: LinkRequest[] = [];
    for (let k = 0; k < DECIDED_KEPT + 5; k++) list = withDecision(withAsk(list, `p${k}`, ann, T1), `p${k}`, true, bob, `2026-12-${String(k + 1).padStart(2, "0")}T00:00:00.000Z`);
    list = withAsk(list, "waiting", ann, T1);
    const kept = parseLinkRequests(serializeLinkRequests(list));
    expect(kept.filter((r) => r.decided === undefined).map((r) => r.priorityId)).toEqual(["waiting"]);
    expect(kept.filter((r) => r.decided !== undefined).length).toBe(DECIDED_KEPT);
    expect(kept.some((r) => r.priorityId === "p0")).toBe(false);
    expect(kept.some((r) => r.priorityId === `p${DECIDED_KEPT + 4}`)).toBe(true);
    expect(serializeLinkRequests(list).length).toBeLessThan(4000);
  });
});

describe("the links once a request is approved", () => {
  it("gain the priority, as the primary where there was none", () => {
    expect(linksAfterApproval([], "p1")).toEqual([{ priorityId: "p1", primary: true }]);
    expect(linksAfterApproval([{ priorityId: "p0", primary: true }], "p1")).toEqual([
      { priorityId: "p0", primary: true },
      { priorityId: "p1", primary: false },
    ]);
  });
  it("are unchanged where the link is already there", () => {
    const links = [{ priorityId: "p1", primary: true }];
    expect(linksAfterApproval(links, "p1")).toBe(links);
  });
});

describe("a save from a copy read before an approval", () => {
  const asked = withAsk([], "p1", ann, T1);
  const approved = withDecision(asked, "p1", true, bob, T2);
  const stored = { links: [{ priorityId: "p1", primary: true }], requests: approved };
  it("keeps the link the approval added", () => {
    // the saver's copy: the request still waiting, no link
    expect(linksToSave(stored, { links: [], requests: asked })).toEqual([{ priorityId: "p1", primary: true }]);
    // …or a copy from before the request was even made
    expect(linksToSave(stored, { links: [{ priorityId: "p0", primary: true }], requests: [] })).toEqual([
      { priorityId: "p0", primary: true },
      { priorityId: "p1", primary: false },
    ]);
  });
  it("a copy that KNOWS the approval and has no link is a deliberate unlink: it stands", () => {
    const saving = { links: [], requests: approved };
    expect(linksToSave(stored, saving)).toBe(saving.links);
  });
  it("changes nothing where the copy has the link, where the request was declined, or where there is none", () => {
    const has = { links: [{ priorityId: "p1", primary: true }], requests: asked };
    expect(linksToSave(stored, has)).toBe(has.links);
    const declined = { links: [], requests: withDecision(asked, "p1", false, bob, T2) };
    const stale = { links: [], requests: asked };
    expect(linksToSave(declined, stale)).toBe(stale.links);
    expect(linksToSave({ links: [], requests: [] }, stale)).toBe(stale.links);
  });
  it("does not bring back a link that someone who knew of the approval took off", () => {
    // stored: approved, then unlinked (the stored row has no link now)
    const unlinked = { links: [], requests: approved };
    const stale = { links: [], requests: asked };
    expect(linksToSave(unlinked, stale)).toBe(stale.links);
  });
});

describe("what a person may ask for, and what waits on an approver", () => {
  const all = [
    { id: "mine", status: "active" },
    { id: "theirs", status: "active" },
    { id: "linked", status: "active" },
    { id: "asked", status: "active" },
    { id: "closed", status: "completed" },
    { id: "proposed", status: "proposed" },
  ];
  it("offers the active priorities they may not link, are not linked to, and have not asked for", () => {
    const got = askCandidates(all, ["linked"], withAsk([], "asked", ann, T1), (p) => p.id === "mine");
    expect(got.map((p) => p.id)).toEqual(["theirs"]);
  });
  it("lists the requests waiting on a set of priorities, oldest first", () => {
    const inits = [
      { id: "i1", title: "A", linkRequests: withAsk([], "p1", ann, T2) },
      { id: "i2", title: "B", linkRequests: withDecision(withAsk([], "p1", ann, T1), "p1", true, bob, T2) },
      { id: "i3", title: "C", linkRequests: withAsk([], "p2", ann, T1) },
      { id: "i4", title: "D" },
    ];
    expect(requestsWaitingOn(new Set(["p1", "p2"]), inits).map((x) => x.initiative.id)).toEqual(["i3", "i1"]);
    expect(requestsWaitingOn(new Set(["p1"]), inits).map((x) => x.initiative.id)).toEqual(["i1"]);
  });
  it("counts them in words", () => {
    expect(waitingWords(1)).toBe("1 initiative asks to link");
    expect(waitingWords(3)).toBe("3 initiatives ask to link");
  });
});

describe("where the requests are kept and written", () => {
  it("has a column of its own on the initiative", () => {
    expect(schemaSrc).toContain("ben_linkrequestsjson: { ...memo(4000)");
  });
  it("is never written by a plain save of the initiative", () => {
    const save = storeSrc.slice(storeSrc.indexOf("export async function saveInitiative"), storeSrc.indexOf("export async function appendInitiativeEvent"));
    expect(save).not.toMatch(/ben_linkrequestsjson:/);
    expect(save).toContain("linksToSave(");
  });
  it("is written from the row as it stands, one column at a time", () => {
    expect(requestsStoreSrc).toContain("firstWhere(Ben_ltkinitiativesService.getAll");
    expect(requestsStoreSrc).not.toContain("saveInitiative(");
  });
});

describe("the requester's form and its save", () => {
  it("shows the requests that wait as chips, never the decided ones", () => {
    const list = withDecision(withAsk(withAsk([], "p1", ann, T1), "p2", ann, T1), "p2", true, bob, T2);
    expect(asksOf({ linkRequests: list }).map((a) => a.priorityId)).toEqual(["p1"]);
    expect(asksOf({})).toEqual([]);
  });
  it("asks for what the form added and takes back what it dropped", () => {
    expect(asksDiff(["p1", "p2"], ["p2", "p3"])).toEqual({ ask: ["p3"], withdraw: ["p1"] });
    expect(asksDiff([], [])).toEqual({ ask: [], withdraw: [] });
    expect(asksDiff(["p1"], ["p1"])).toEqual({ ask: [], withdraw: [] });
  });
});

describe("the messages offered", () => {
  const facts = { statement: "Improve everyday respect", org: "Weipa", by: "Ann", initiative: "Crew huddle refresh" };
  it("tell the approver what asks, of which priority, and where to answer", () => {
    const d = stepDraft("link-asked", facts);
    expect(d.title).toBe("Let the approver know");
    expect(d.body).toContain("Crew huddle refresh");
    expect(d.body).toContain("Improve everyday respect");
    expect(d.body).toContain("Asking to link");
  });
  it("tell the requester the answer, with the reason of a decline", () => {
    expect(stepDraft("link-approved", facts).body).toContain("It is linked now.");
    expect(stepDraft("link-declined", { ...facts, reason: "Belongs under the site's own priority" }).body).toContain("Reason: Belongs under the site's own priority");
  });
});
