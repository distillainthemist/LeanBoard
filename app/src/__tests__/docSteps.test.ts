// The steps of a document's life against a SharePoint held in memory
// (docWorld.ts): nothing is published that readers were not meant to
// have, and what a step says of itself is true (Ben, 2026-12-31, "Fix
// the 35": document faults 1, 2, 3, 5 and 9).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeEl, fakePage } from "./docFakeDom";
import * as W from "./docWorld";
import { LIFECYCLE_COMMANDS } from "../docs/model";

vi.mock("../docs/sp", async () => (await import("./docWorld")).sp);
vi.mock("../runtime", async () => ({ currentViewer: () => W.ME }));
vi.mock("../docs/docsStore", () => ({ docsConfig: async () => ({ libraries: [{ listId: "L1", libType: "standard", config: { columns: [] } }] }) }));
vi.mock("../prompts", () => ({ promptConfirm: async (o: { title: string }) => (W.w.calls.push(`told: ${o.title}`), true) }));
vi.mock("../help/help", () => ({ helpName: (_n: string, e: unknown) => e }));
vi.mock("../../../shared/ui/helpName", () => ({ helpPopup: () => undefined }));
vi.mock("../docs/fieldEditors", async () => {
  const { FakeEl: E } = await import("./docFakeDom");
  return { requiredMark: () => new E("sup"), stillNeeded: (x: string[]) => x.join(", ") };
});
vi.mock("../docs/accessGates", () => ({ reviewerPeopleSource: async () => ({ restricted: false, hint: "" }) }));
vi.mock("../docs/peopleField", async () => {
  const { FakeEl: E } = await import("./docFakeDom");
  return { docPeopleBox: (o: { onPick: (p: unknown) => void }) => ((globalThis as unknown as { pick: unknown }).pick = o.onPick, { el: new E("div"), input: new E("input") }) };
});
vi.mock("../docs/docSearch", () => ({ buildDocSearch: () => null }));
vi.mock("../docs/notifyPanel", () => ({ attachNotifyPanel: () => false }));
vi.mock("../docs/behalfSection", () => ({ buildBehalf: () => null }));
vi.mock("../docs/reviewerSeats", () => ({ releaseReviewerSeats: async () => "", seatReviewers: async () => ({ seated: [], requested: [], unable: "" }) }));
vi.mock("../docs/accessRequests", () => ({ releaseGrants: async () => "" }));

const { w, v } = W;
let host: FakeEl;
let done = 0;
beforeEach(() => {
  vi.useFakeTimers();
  host = fakePage();
  done = 0;
});
afterEach(() => vi.useRealTimers());

const said = (): string => host.querySelectorAll(".app-docs-addstatus").map((e) => e.textContent).join(" ");
const open = (): boolean => host.children.length > 0;
const pass = async (ms = 1000): Promise<void> => void (await vi.advanceTimersByTimeAsync(ms));
const press = async (label: string, ms = 1000): Promise<void> => {
  host.button(label).click();
  await pass(ms);
};
const cmd = (key: string, over: object = {}) => ({ ...LIFECYCLE_COMMANDS.find((c) => c.key === key)!, ...over });
const step = async (key: string, to: string, at: W.Version, over: object = {}) => {
  const { openLifecycleCommand } = await import("../docs/lifecycleCmds");
  openLifecycleCommand({ site: W.SITE_NOW, listId: "l1", row: W.rowAt(at), asked: W.asked(at), command: cmd(key), targetTerm: { id: "t", label: to }, statusInternal: "Status", actorName: W.ME.name, host: host as never, onDone: () => void done++, ...over } as never);
};
const cancel = async (at: W.Version, held = false) => {
  const { openCancelRevision } = await import("../docs/lifecycleCmds");
  openCancelRevision({ site: W.SITE_NOW, listId: "l1", row: W.rowAt(at), asked: W.asked(at, held), heldByMe: held, host: host as never, onDone: () => void done++ } as never);
  await pass();
};
const reviewed = async (at: W.Version) => {
  const { openMarkReviewed } = await import("../docs/lifecycleCmds");
  openMarkReviewed({ site: W.SITE_NOW, listId: "l1", row: W.rowAt(at), asked: W.asked(at), reviewInternal: "Review", host: host as never, onDone: () => void done++ } as never);
};
const OWNER = "Awaiting owner approval";
const base = () => [v("2.0", "Approved", "approved text", 0)];

describe("a document that has moved on since the step was offered", () => {
  it("an approval is refused with nothing changed, and says what it is now", async () => {
    const opened = v("2.3", OWNER, "what the owner read", 3);
    W.world([...base(), opened, v("2.4", "Draft", "sent back", 3), v("2.5", "Draft", "half written", 3)]);
    await step("approve", "Approved", opened);
    await press("Approve");
    expect(W.readers()?.content).toBe("approved text");
    expect(w.versions).toHaveLength(4);
    expect(w.calls).not.toContain("out");
    expect(said()).toBe("This document has changed since you opened this. It is now Draft, version 2.5. Close this and open it again.");
    expect(w.calls).toContain("refresh");
    expect(() => host.button("Approve")).toThrow();
  });
  it("the same stage, other words: refused too", async () => {
    const opened = v("2.3", OWNER, "what the owner read", 3);
    W.world([...base(), opened, v("2.4", "Draft", "x", 3), v("2.5", OWNER, "rewritten", 3, "Submitted for approval")]);
    await step("approve", "Approved", opened);
    await press("Approve");
    expect(W.readers()?.content).toBe("approved text");
  });
  it("a review marked from an old row does not publish the draft", async () => {
    W.world([...base(), v("2.1", "In review", "unapproved", 3)]);
    await reviewed(w.versions[0]);
    await press("Mark reviewed");
    expect(W.readers()?.content).toBe("approved text");
    expect(said()).toContain("It is now In review, version 2.1.");
  });
  it("one that cannot be read is refused, and may be tried again", async () => {
    const at = v("2.1", OWNER, "new text", 3);
    W.world([...base(), at], { refuse: new Map([["feed", "429 too many requests"]]) });
    await step("approve", "Approved", at);
    await press("Approve");
    expect(w.calls.filter((c) => c === "feed")).toHaveLength(2);
    expect(said()).toContain("nothing was changed");
    w.refuse.clear();
    await press("Approve");
    expect(W.readers()?.content).toBe("new text");
  });
});

describe("…and what is not a change under anybody", () => {
  const at = v("2.1", "In review", "text", 3, "Submitted for review");
  it("a step on the document as it was opened goes through", async () => {
    const a = v("2.1", OWNER, "new text", 3);
    W.world([...base(), a]);
    await step("approve", "Approved", a);
    await press("Approve");
    expect(W.readers()).toMatchObject({ label: "3.0", status: "Approved", content: "new text" });
    expect(open()).toBe(false);
  });
  it("another reviewer's record does not stop a reviewer's own, and does stop an approval step", async () => {
    W.world([...base(), at, v("2.2", "In review", "text", 3, "Review complete by Kat Lee")]);
    await step("reviewComplete", "In review", at);
    await press("Review complete");
    expect(w.versions).toHaveLength(4);
    W.world([...base(), at, v("2.2", "In review", "text", 3, "Review complete by Kat Lee")]);
    host = fakePage();
    await step("submitApproval", OWNER, at);
    await press("Submit for approval");
    expect(w.versions).toHaveLength(3);
  });
  it("the person's own check-out, and their own changes in Word", async () => {
    W.world([...base(), v("2.1", "Draft", "text", 3)]);
    W.hold(W.ME);
    await step("submitReview", "In review", w.versions[1]);
    await press("Submit for review");
    expect(w.versions[2]).toMatchObject({ label: "2.2", status: "In review" });
    const mine = v("2.1", "Draft", "text", 3);
    W.world([...base(), mine, v("2.2", "Draft", "more", 3, "", W.ME.name), v("2.3", "Draft", "more still", 3, "", W.ME.name)]);
    host = fakePage();
    await step("submitReview", "In review", mine);
    await press("Submit for review");
    expect(w.versions[4]).toMatchObject({ status: "In review", content: "more still" });
  });
  it("an edit-access grant, which writes a version of its own", async () => {
    W.world([...base(), v("2.1", "Approved", "approved text", 3, "Edit access granted to Kat Lee by Bo Ray — a reason")]);
    await reviewed(w.versions[0]);
    await press("Mark reviewed");
    expect(W.readers()?.label).toBe("3.0");
  });
  it("starting a revision asks only that it is still approved", async () => {
    const old = v("2.0", "Approved", "approved text", 0);
    W.world([old, v("3.0", "Approved", "newer", 0)]);
    await step("revise", "Draft", old);
    await press("Start revision");
    expect(w.held?.copy.status).toBe("Draft");
  });
});

describe("Cancel revision", () => {
  it("never brings back a draft that was checked in as a major version", async () => {
    W.world([...base(), v("3.0", "Draft", "unapproved", 2), v("3.1", "In review", "unapproved", 3)]);
    await cancel(w.versions[2]);
    expect(host.textContent).toContain("Version 2.0 comes back");
    await press("Cancel revision");
    expect(W.readers()).toMatchObject({ label: "4.0", content: "approved text", status: "Approved" });
  });
  it("a revision only started: the check-out goes, and no older version comes back", async () => {
    W.world([v("1.0", "Approved", "old text", 0), ...base()]);
    W.hold(W.ME);
    w.held!.copy.status = "Draft";
    await cancel(w.held!.copy, true);
    expect(host.textContent).toContain("Version 2.0 is the one readers have");
    await press("Cancel revision");
    expect(w.versions).toHaveLength(2);
    expect(w.held).toBeNull();
    expect(W.readers()?.content).toBe("approved text");
    expect(done).toBe(1);
  });
  it("changes nothing where no version can be shown to have reached readers", async () => {
    W.world([v("1.0", "Draft", "a", 2), v("1.1", "In review", "b", 3)]);
    await cancel(w.versions[1]);
    expect(host.textContent).toContain("there is nothing to bring back");
    expect(host.button("Cancel revision").disabled).toBe(true);
  });
  it("without content approval a version's own status decides, and unread it is not guessed", async () => {
    const all = () => [v("2.0", "Approved", "approved text", 0), v("3.0", "Draft", "x", 0), v("3.1", "In review", "x", 0)];
    W.world(all(), { moderated: false });
    await cancel(w.versions[2]);
    await press("Cancel revision");
    expect(W.now()).toMatchObject({ label: "4.0", content: "approved text" });
    W.world(all(), { moderated: false, versionStatus: false });
    host = fakePage();
    await cancel(w.versions[2]);
    expect(host.button("Cancel revision").disabled).toBe(true);
  });
  it("stays open on its own warning when SharePoint does not publish", async () => {
    W.world([...base(), v("2.1", "Draft", "half", 3)], { refuse: new Map([["approve", "Access denied."]]) });
    await cancel(w.versions[1]);
    await press("Cancel revision");
    expect(open()).toBe(true);
    expect(said()).toBe("Version 2.0 is restored. SharePoint has not published it: readers still see the previous version.");
    w.refuse.clear();
    await press("Publish again");
    expect(W.readers()?.label).toBe("3.0");
  });
});

describe("SharePoint does not say whether versions wait for approval", () => {
  it("an approval says it cannot tell what readers have, and offers to publish again", async () => {
    const at = v("2.1", OWNER, "new text", 3);
    W.world([...base(), at], { refuse: new Map([["rules", "429 too many requests"]]) });
    await step("approve", "Approved", at, { targetTerm: { id: "t", label: "Approved" } });
    await press("Approve");
    expect(open()).toBe(true);
    expect(said()).toContain("Approved. LeanBoard could not tell whether readers have this version yet.");
    w.refuse.clear();
    await press("Publish again");
    expect(W.readers()?.label).toBe("3.0");
    expect(said()).toBe("Approved.");
  });
  it("one refusal is asked again, and the answer is kept", async () => {
    const at = v("2.1", OWNER, "new text", 3);
    W.world([...base(), at], { refuse: new Map([["rules", "429 too many requests"]]) });
    const { contentApproval } = await import("../docs/versionStamp");
    expect((await contentApproval(W.SITE_NOW, "l1")).on).toBeNull();
    w.refuse.clear();
    expect((await contentApproval(W.SITE_NOW, "l1")).on).toBe(true);
    w.refuse.set("rules", "no");
    expect((await contentApproval(W.SITE_NOW, "l1")).on).toBe(true);
  });
});

describe("no answer in time", () => {
  const at = () => v("2.1", OWNER, "new text", 3);
  it("a check-in that landed is carried on with, and published", async () => {
    W.world([...base(), at()], { silent: new Set(["in"]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(W.readers()).toMatchObject({ label: "3.0", content: "new text" });
    expect(w.calls).not.toContain("undo");
    expect(done).toBe(1);
  });
  it("one that did not land gives the check-out back", async () => {
    W.world([...base(), at()], { stuck: new Set(["in"]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(said()).toMatch(/^Nothing was changed\. /);
    expect(w.held).toBeNull();
    W.land();
    await pass();
    expect(w.versions).toHaveLength(2);
  });
  it("one that cannot be told is said, with nothing undone and no blind retry", async () => {
    W.world([...base(), at()], { silent: new Set(["in"]), refuse: new Map([["state", "x"]]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(said()).toContain("could not tell whether the document was checked in");
    expect(w.calls).not.toContain("undo");
    expect(w.calls).toContain("refresh");
    expect(() => host.button("Approve")).toThrow();
  });
  it("a check-out that landed is used", async () => {
    W.world([...base(), at()], { silent: new Set(["out"]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(W.readers()?.label).toBe("3.0");
  });
  it("one that lands after the step has stopped is given back, or said once the dialog is gone", async () => {
    W.world([...base(), at()], { stuck: new Set(["out"]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(said()).toContain("the document is not checked out");
    W.land();
    await pass();
    expect(w.held).toBeNull();
    expect(said()).toContain("LeanBoard has given it back");

    W.world([...base(), at()], { stuck: new Set(["out"]) });
    host = fakePage();
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    await press("Cancel");
    W.land();
    await pass();
    expect(w.held).not.toBeNull();
    expect(w.calls).toContain("told: “Crane.docx” is now checked out to you");
  });
  it("a write that gave no answer: everything under the step's own check-out is undone", async () => {
    W.world([...base(), at()], { silent: new Set(["patch"]) });
    await step("approve", "Approved", w.versions[1]);
    await press("Approve", 60_000);
    expect(said()).toMatch(/^Nothing was changed\. /);
    expect(w.versions).toHaveLength(2);
    expect(W.now().status).toBe(OWNER);
  });
});

describe("a reviewer SharePoint gives no address for", () => {
  it("is not dropped by adding another: refused by name", async () => {
    W.world([...base(), v("2.1", "Draft", "text", 3)]);
    await step("submitReview", "In review", w.versions[1], { reviewersPicker: { internal: "Reviewers", existing: [{ email: "kat@x.test", name: "Kat Lee" }], unmailed: ["Sam Old"] } });
    (globalThis as unknown as { pick: (p: unknown) => void }).pick({ mail: "bo@x.test", displayName: "Bo Ray" });
    await press("Submit for review");
    expect(said()).toContain("The reviewers: Sam Old has no e-mail address in SharePoint");
    expect(w.writes).toEqual([]);
  });
});
