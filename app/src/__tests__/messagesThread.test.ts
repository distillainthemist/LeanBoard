import { describe, expect, it } from "vitest";
import { orgRef } from "../../../shared/schema/orgAddress";
import type { MessageMark } from "../messages/marks";
import { branchOf, cleanEntry, inBranch, isOpenQuestion, threadCounts, threadOf } from "../messages/thread";

const SITE = orgRef("Co", "Weipa");
const MINING = orgRef("Co", "Weipa", "Mining");
const PROC = orgRef("Co", "Weipa", "Processing");
const BAKE = orgRef("Co", "Weipa", "Mining", "Bake");
const RED = orgRef("Co", "Weipa", "Mining", "Bake", "Red");
const BLUE = orgRef("Co", "Weipa", "Mining", "Bake", "Blue");
const ben = { whoId: "u1", who: "Ben" };
const k = (rowId: string, kind: MessageMark["kind"], org: typeof SITE, at: string, detail: Record<string, unknown>, messageId = "m1"): MessageMark => ({ rowId, messageId, kind, org, detail, by: ben, at });

const marks = [
  k("q1", "question", RED, "t1", { text: "Does this cover contractors?" }),
  k("a1", "answer", SITE, "t3", { text: "Yes, everyone on site.", replyTo: "q1" }),
  k("a2", "answer", BAKE, "t2", { text: "I will check.", replyTo: "q1" }),
  k("q2", "question", PROC, "t4", { text: "What time?" }),
  k("f1", "feedback", BLUE, "t5", { text: "Crew wants it earlier.", signoff: true }),
  k("f2", "feedback", RED, "t6", { text: "  " }),
  k("x1", "answer", SITE, "t7", { text: "Orphan", replyTo: "gone" }),
  k("s1", "signed", RED, "t8", { rev: 0 }),
  k("o1", "question", RED, "t9", { text: "Another message's" }, "m2"),
];

describe("a message's thread", () => {
  const t = threadOf("m1", marks);
  it("is its questions and feedback, newest first, and nothing else", () => {
    expect(t.map((e) => e.id)).toEqual(["f1", "q2", "q1"]);
  });
  it("puts a question's answers under it, oldest first", () => {
    expect(t.find((e) => e.id === "q1")?.answers.map((a) => a.id)).toEqual(["a2", "a1"]);
  });
  it("drops an empty entry and an answer to a question that is not there", () => {
    expect(t.some((e) => e.id === "f2")).toBe(false);
    expect(t.flatMap((e) => e.answers).some((a) => a.id === "x1")).toBe(false);
  });
  it("knows an open question from an answered one, and feedback given with a sign-off", () => {
    expect(isOpenQuestion(t.find((e) => e.id === "q2")!)).toBe(true);
    expect(isOpenQuestion(t.find((e) => e.id === "q1")!)).toBe(false);
    expect(isOpenQuestion(t.find((e) => e.id === "f1")!)).toBe(false);
    expect(t.find((e) => e.id === "f1")?.signoff).toBe(true);
  });
});

describe("this branch", () => {
  const t = threadOf("m1", marks);
  it("is here, above and beneath, never a sibling", () => {
    expect(inBranch(RED, RED)).toBe(true);
    expect(inBranch(BAKE, RED)).toBe(true);
    expect(inBranch(SITE, RED)).toBe(true);
    expect(inBranch(RED, MINING)).toBe(true);
    expect(inBranch(BLUE, RED)).toBe(false);
    expect(inBranch(PROC, MINING)).toBe(false);
  });
  it("a team sees its own and what its levels above wrote, not its sibling's", () => {
    expect(branchOf(t, RED).map((e) => e.id)).toEqual(["q1"]);
    expect(branchOf(t, BLUE).map((e) => e.id)).toEqual(["f1", "q1"]); // q1: Bake and the site answered it
  });
  it("the writer's level sees all of it", () => {
    expect(branchOf(t, SITE).map((e) => e.id)).toEqual(["f1", "q2", "q1"]);
  });
  it("counts open questions and feedback in the branch", () => {
    expect(threadCounts(t, SITE)).toEqual({ open: 1, feedback: 1 });
    expect(threadCounts(t, MINING)).toEqual({ open: 0, feedback: 1 });
    expect(threadCounts(t, PROC)).toEqual({ open: 1, feedback: 0 });
    expect(threadCounts(t, RED)).toEqual({ open: 0, feedback: 0 });
  });
});

describe("an entry's words", () => {
  it("are trimmed and capped", () => {
    expect(cleanEntry("  hello\r\nthere  ")).toBe("hello\nthere");
    expect(cleanEntry("x".repeat(3000)).length).toBe(2000);
  });
});
