// The Cascade tab's one list (issue review 2026-12-08, observed item O7).

import { describe, expect, it } from "vitest";
import { CASCADE_STATUS_WORDS, cascadeRows, cascadeRowsToRead, cascadeStatusOf, takeBackOutcome, takeBackWords } from "../priorities/cascadeRows";
import { orgRef, Priority, PriorityAssignment } from "../priorities/model";

const mine = orgRef("AlPac", "Mine");
const ops = orgRef("AlPac", "Mine", "Operations");
const assets = orgRef("AlPac", "Mine", "Asset Management");
const refinery = orgRef("AlPac", "Refinery");
const smelter = orgRef("AlPac", "Smelter");
const crew = orgRef("AlPac", "Mine", "Operations", "Night crew");
const asg = (org: typeof mine, status: PriorityAssignment["status"], over: Partial<PriorityAssignment> = {}): PriorityAssignment => ({ id: "", priorityId: "pr-1", org, status, reason: "", decidedById: "", decidedByName: "", decidedAt: "", childPriorityId: "", ...over });
const targets = [
  { org: ops, ownerName: "Lee, Sam", kind: "child" as const },
  { org: assets, ownerName: "", kind: "child" as const },
  { org: refinery, ownerName: "", kind: "peer" as const },
  { org: smelter, ownerName: "Black, Ellen", kind: "peer" as const },
];

describe("what an org made of it", () => {
  it("reads the assignment in words", () => {
    expect(cascadeStatusOf(undefined)).toBe("none");
    expect(cascadeStatusOf(asg(ops, "proposed"))).toBe("pending");
    expect(cascadeStatusOf(asg(ops, "proposed", { decidedById: "u2" }))).toBe("proposed"); // a pull that waits
    expect(cascadeStatusOf(asg(ops, "accepted"))).toBe("accepted");
    // customised = it has a priority of its own made from it, whatever the record names
    expect(cascadeStatusOf(asg(ops, "accepted"), 1)).toBe("customised");
    expect(cascadeStatusOf(asg(ops, "accepted", { childPriorityId: "pr-9" }))).toBe("accepted");
    // …unless it ALSO holds the parent as written (work linked straight to it)
    expect(cascadeStatusOf(asg(ops, "accepted"), 2, true)).toBe("accepted");
    // its own version, and no record left: listed as customised all the same
    expect(cascadeStatusOf(undefined, 1)).toBe("customised");
    expect(cascadeStatusOf(asg(ops, "onhold"))).toBe("onhold");
    expect(cascadeStatusOf(asg(ops, "rejected"))).toBe("declined");
    expect(cascadeStatusOf(asg(ops, "completed"))).toBe("completed");
    expect(CASCADE_STATUS_WORDS.none).toBe("Not sent");
    expect(CASCADE_STATUS_WORDS.onhold).toBe("On hold");
  });
});

describe("the one list", () => {
  // Ben's screen of 2026-12-09: Operations customised, Asset Management
  // accepted, Refinery parked with a reason
  const pri = (id: string, org: typeof mine, parentId: string, over: Partial<Priority> = {}) => ({ id, statement: `Statement of ${id}`, org, parentId, status: "active" as Priority["status"], statusReason: "", ...over });
  const all = [pri("pr-1", mine, ""), pri("pr-9", ops, "pr-1")];
  const rows = cascadeRows(
    targets,
    [asg(ops, "accepted", { childPriorityId: "pr-9" }), asg(assets, "accepted"), asg(refinery, "onhold", { reason: "Not ready yet" })],
    () => "",
    "pr-1",
    all
  );
  it("has one row an org: children, then peers", () => {
    expect(rows.map((r) => `${r.group}:${r.org.department || r.org.site}:${r.status}`)).toEqual(["child:Operations:customised", "child:Asset Management:accepted", "peer:Refinery:onhold", "peer:Smelter:none"]);
  });
  it("ticks what is with the org, and offers the rest to send", () => {
    expect(rows.map((r) => [r.sent, r.sendable])).toEqual([
      [true, false],
      [true, false],
      [false, true], // on hold: ticking it and Send is the one way to re-send
      [false, true], // never sent
    ]);
  });
  it("carries the reason, the customised priority and the owner", () => {
    expect(rows[2].reason).toBe("Not ready yet");
    expect(rows[0].children).toEqual([{ id: "pr-9", statement: "Statement of pr-9" }]);
    expect(rows[0].ownerName).toBe("Lee, Sam");
    expect(rows[0].reason).toBe("");
  });
  it("keeps an org further down that pulled it, in a group of its own, with nothing to send", () => {
    const withPull = cascadeRows(targets, [asg(crew, "proposed", { decidedById: "u7", decidedByName: "Okafor, Sam" })], (o) => (o.area === "Night crew" ? "Deol, Priya" : ""));
    const pulled = withPull.filter((r) => r.group === "pulled");
    expect(pulled).toHaveLength(1);
    expect(pulled[0]).toMatchObject({ status: "proposed", by: "Okafor, Sam", ownerName: "Deol, Priya", sent: true, sendable: false });
  });
  it("shows someone who cannot send only the orgs that hold or answered it", () => {
    expect(cascadeRowsToRead(rows).map((r) => r.org.department || r.org.site)).toEqual(["Operations", "Asset Management", "Refinery"]);
    expect(cascadeRowsToRead(cascadeRows(targets, [], () => ""))).toEqual([]);
  });
});

describe("several priorities of its own under one parent (report 15)", () => {
  const pri = (id: string, org: typeof mine, parentId: string, over: Partial<Priority> = {}) => ({ id, statement: id, org, parentId, status: "active" as Priority["status"], statusReason: "", ...over });
  const all = [pri("pr-1", mine, ""), pri("k1", ops, "pr-1"), pri("k2", ops, "pr-1"), pri("waiting", ops, "pr-1", { status: "proposed" }), pri("lost", crew, "pr-1")];
  it("lists every one, in one row for the org, whichever the record names", () => {
    const rows = cascadeRows(targets, [asg(ops, "accepted", { childPriorityId: "k2" })], () => "", "pr-1", all);
    expect(rows[0]).toMatchObject({ status: "customised", asWritten: false, sent: true });
    expect(rows[0].children.map((c) => c.id)).toEqual(["k1", "k2"]);
  });
  it("reads Accepted, with them listed, when the org also holds it as written", () => {
    const rows = cascadeRows(targets, [asg(ops, "accepted")], () => "", "pr-1", all, (o) => o.department === "Operations");
    expect(rows[0]).toMatchObject({ status: "accepted", asWritten: true });
    expect(rows[0].children).toHaveLength(2);
  });
  it("lists an org that has its own version and no record of the parent", () => {
    const rows = cascadeRows(targets, [], () => "", "pr-1", all);
    expect(rows.find((r) => r.org.area === "Night crew")).toMatchObject({ group: "pulled", status: "customised", sent: true, sendable: false });
    // Operations has two and no record: customised too
    expect(rows[0].status).toBe("customised");
  });
});

describe("taking a cascade back (report 8)", () => {
  const pri = (id: string, org: typeof mine, parentId: string) => ({ id, statement: id, org, parentId, status: "active" as Priority["status"], statusReason: "" });
  const all = [pri("pr-1", mine, ""), pri("k1", ops, "pr-1"), pri("k2", ops, "pr-1")];
  const rows = cascadeRows(
    targets,
    [asg(ops, "accepted"), asg(assets, "accepted"), asg(refinery, "proposed"), asg(smelter, "completed")],
    () => "",
    "pr-1",
    all
  );
  const [opsRow, assetsRow, refineryRow, smelterRow] = rows;
  it("may be unticked while it is with the org, never once the org completed it", () => {
    expect(rows.map((r) => r.takeable)).toEqual([true, true, true, false]);
    expect(cascadeRows(targets, [asg(ops, "onhold"), asg(assets, "rejected")], () => "", "pr-1", [])[0].takeable).toBe(false);
    expect(smelterRow.sent).toBe(true);
  });
  it("withdraws a request, releases an org's own versions, and copies for one that holds it as written", () => {
    expect(takeBackOutcome(refineryRow)).toBe("withdraw");
    expect(takeBackOutcome(opsRow)).toBe("release");
    expect(takeBackOutcome(assetsRow)).toBe("copy");
  });
  it("says what follows at each org, removing nothing", () => {
    const none = { initiatives: 0, actions: 0 };
    expect(takeBackWords("Refinery", refineryRow, none)).toBe("Refinery: the request is withdrawn.");
    expect(takeBackWords("Operations", opsRow, none)).toBe("Operations: its 2 own priorities stay, with no parent.");
    expect(takeBackWords("Asset Management", assetsRow, { initiatives: 2, actions: 1 })).toBe("Asset Management: it gets a priority of its own with the same wording, and its 2 initiatives and 1 action move to it.");
    expect(takeBackWords("Asset Management", assetsRow, none)).toBe("Asset Management: it gets a priority of its own with the same wording.");
    // holds it as written AND has one of its own: both are said
    expect(takeBackWords("Operations", { status: "accepted", asWritten: true, children: [{ id: "k1", statement: "k1" }] }, { initiatives: 1, actions: 0 })).toBe(
      "Operations: it gets a priority of its own with the same wording, and its 1 initiative moves to it. Its own priority stays, with no parent."
    );
  });
});
