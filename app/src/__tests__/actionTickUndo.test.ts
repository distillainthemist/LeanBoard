import { describe, expect, it } from "vitest";
import { newAction, reopenAction, restoreTick, tickPart, tickStateOf } from "../../../shared/schema/actions";

// Issue review 2026-12-17, issue 1: the complete circle pressed by
// mistake. Undoing did not put the action back — a reopen sends it to
// Do, in Doing, whatever it was before.

const act = (parts: [string, boolean][] = [["u1", false]]) => {
  const a = newAction({ source: "card", sourceId: "" });
  a.description = "Re-sheet the haul road";
  a.assignees = parts.map(([whoId, done]) => ({ whoId, who: whoId.toUpperCase(), done }));
  return a;
};

describe("a press of the complete circle, undone", () => {
  it("puts an action in Plan back in Plan — a reopen alone would leave it in Do", () => {
    const a = act();
    a.status = "open";
    a.pdca = "plan";
    const was = tickStateOf(a);
    // the press
    a.status = "done";
    a.pdca = "closed";
    for (const x of a.assignees) x.done = true;
    a.doneAt = "2026-12-18T01:00:00.000Z";
    // what a plain reopen does, for contrast
    const plain = { status: a.status, pdca: a.pdca };
    reopenAction(plain);
    expect(plain).toEqual({ status: "in-progress", pdca: "do" });
    restoreTick(a, was);
    expect(a.status).toBe("open");
    expect(a.pdca).toBe("plan");
    expect(a.assignees[0]!.done).toBe(false);
    expect(a.doneAt).toBeUndefined();
  });

  it("puts back an action that had no PDCA state, an endorsement and a history", () => {
    const a = act();
    a.status = "in-progress";
    delete a.pdca;
    a.history = [{ kind: "rescheduled", whoId: "u9", who: "U9", when: "2026-12-01T00:00:00.000Z", reason: "moved", from: "2026-12-10", to: "2026-12-20" }];
    const was = tickStateOf(a);
    a.status = "verify";
    a.pdca = "closed";
    a.verified = { whoId: "u2", who: "U2", when: "2026-12-18T01:00:00.000Z" };
    a.history!.push({ kind: "verified", whoId: "u2", who: "U2", when: "2026-12-18T01:00:00.000Z", reason: "endorsed" });
    restoreTick(a, was);
    expect(a.status).toBe("in-progress");
    expect(a.pdca).toBeUndefined();
    expect(a.verified).toBeUndefined();
    expect(a.history).toHaveLength(1);
    expect(a.history![0]!.reason).toBe("moved");
  });

  it("puts back each person's part on a shared action, with who pressed it and when", () => {
    const a = act([["u1", true], ["u2", false], ["u3", false]]);
    a.assignees[0]!.doneAt = "2026-12-10T00:00:00.000Z";
    a.assignees[0]!.doneBy = { whoId: "u9", who: "U9" };
    a.status = "in-progress";
    a.pdca = "do";
    const was = tickStateOf(a);
    // u2 ticks their part
    expect(tickPart(a, "u2", "2026-12-18T01:00:00.000Z")).toBe("done");
    expect(a.assignees[1]!.done).toBe(true);
    restoreTick(a, was);
    expect(a.assignees.map((x) => x.done)).toEqual([true, false, false]);
    expect(a.assignees[0]!.doneAt).toBe("2026-12-10T00:00:00.000Z");
    expect(a.assignees[0]!.doneBy).toEqual({ whoId: "u9", who: "U9" });
    expect(a.assignees[1]!.doneAt).toBeUndefined();
    expect(a.status).toBe("in-progress");
  });

  it("the last part closing a shared action, undone: the action is open again as it was", () => {
    const a = act([["u1", true], ["u2", false]]);
    a.status = "open";
    a.pdca = "plan";
    const was = tickStateOf(a);
    tickPart(a, "u2");
    expect(a.status).toBe("done");
    restoreTick(a, was);
    expect(a.status).toBe("open");
    expect(a.pdca).toBe("plan");
    expect(a.assignees.map((x) => x.done)).toEqual([true, false]);
  });

  it("leaves alone a person added to the action since the press", () => {
    const a = act([["u1", false]]);
    const was = tickStateOf(a);
    a.status = "done";
    a.assignees[0]!.done = true;
    a.assignees.push({ whoId: "u7", who: "U7", done: true });
    restoreTick(a, was);
    expect(a.assignees.map((x) => [x.whoId, x.done])).toEqual([["u1", false], ["u7", true]]);
  });

  it("what is remembered is a copy: later changes to the action do not reach it", () => {
    const a = act([["u1", false]]);
    a.history = [{ kind: "rescheduled", whoId: "u9", who: "U9", when: "2026-12-01T00:00:00.000Z", reason: "moved" }];
    const was = tickStateOf(a);
    a.assignees[0]!.done = true;
    a.history![0]!.reason = "changed";
    expect(was.parts[0]!.done).toBe(false);
    expect(was.history![0]!.reason).toBe("moved");
  });
});

// Issue review 2026-12-17, issue 9: a person's role on the initiative
// travels with them to the action form's Who boxes.
import { assigneePeople } from "../../../shared/schema/people";

describe("the people offered under Who", () => {
  it("carry their role on the initiative, in the order given", () => {
    const people = assigneePeople(
      [
        { whoId: "s1", who: "Budby, Shiona", role: "Sponsor" },
        { whoId: "o1", who: "McNeill, Alicia", role: "Owner" },
        { whoId: "h1", who: "Hughes, Luke", role: "Support" },
      ],
      [{ whoId: "z9", who: "Someone Else" }, { whoId: "o1", who: "McNeill, Alicia" }]
    );
    expect(people.filter((p) => p.secondary !== true).map((p) => [p.who, p.role])).toEqual([
      ["Budby, Shiona", "Sponsor"],
      ["McNeill, Alicia", "Owner"],
      ["Hughes, Luke", "Support"],
    ]);
    // the wider roster behind the search has no role
    expect(people.find((p) => p.whoId === "z9")?.role).toBeUndefined();
  });
  it("a meeting's own people have none", () => {
    expect(assigneePeople([{ whoId: "m1", who: "Chair" }], [])[0]!.role).toBeUndefined();
  });
});
