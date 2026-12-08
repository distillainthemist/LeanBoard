// The Cascade tab's one list (issue review 2026-12-08, observed item O7).

import { describe, expect, it } from "vitest";
import { CASCADE_STATUS_WORDS, cascadeRows, cascadeRowsToRead, cascadeStatusOf } from "../priorities/cascadeRows";
import { orgRef, PriorityAssignment } from "../priorities/model";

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
    expect(cascadeStatusOf(asg(ops, "accepted", { childPriorityId: "pr-9" }))).toBe("customised");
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
  const rows = cascadeRows(
    targets,
    [asg(ops, "accepted", { childPriorityId: "pr-9" }), asg(assets, "accepted"), asg(refinery, "onhold", { reason: "Not ready yet" })],
    () => ""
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
    expect(rows[0].childId).toBe("pr-9");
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
