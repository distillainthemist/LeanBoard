// "Tell the others" about a comment (report 17c, issue review
// 2026-12-08): who is told, the mark the comment carries, and the
// message — the pure halves.

import { describe, expect, it } from "vitest";
import { ActionComment, commentAudience, editComment, mergeComments, newAction, newComment, sanitizeAction, toldLine } from "../../../shared/schema/actions";
import { tellFailureWords, tellMessage, tellNames, tellRecipients, THE_RAISER } from "../actions/commentTellModel";

const who = (whoId: string, name: string) => ({ whoId, who: name, done: false });
const action = (assignees: { whoId: string; who: string; done: boolean }[], createdBy?: string) => ({ assignees, createdBy });
const roster = [
  { whoId: "ann", who: "Able, Ann", email: "ann@x.test" },
  { whoId: "bo", who: "Baker, Bo", email: "bo@x.test" },
  { whoId: "lee", who: "Lead, Lee", email: "lee@x.test" },
  { whoId: "nia", who: "Noaddress, Nia", email: "" },
];

describe("who a comment is sent to", () => {
  it("a leader's comment reaches the people assigned", () => {
    expect(commentAudience(action([who("ann", "Able, Ann"), who("bo", "Baker, Bo")], "lee"), "lee")).toEqual(["ann", "bo"]);
  });
  it("the only assignee's update reaches whoever raised the action", () => {
    expect(commentAudience(action([who("ann", "Able, Ann")], "lee"), "ann")).toEqual(["lee"]);
  });
  it("one assignee's comment reaches the other assignees and the raiser, never the writer", () => {
    expect(commentAudience(action([who("ann", "Able, Ann"), who("bo", "Baker, Bo")], "lee"), "bo")).toEqual(["ann", "lee"]);
  });
  it("names nobody twice: a raiser who is also assigned is one person", () => {
    expect(commentAudience(action([who("ann", "Able, Ann"), who("lee", "Lead, Lee")], "lee"), "ann")).toEqual(["lee"]);
  });
  it("is empty when the writer raised it and holds it alone, or nobody is on it", () => {
    expect(commentAudience(action([who("ann", "Able, Ann")], "ann"), "ann")).toEqual([]);
    expect(commentAudience(action([], undefined), "ann")).toEqual([]);
    // an assignee typed by name, with no id, cannot be sent to
    expect(commentAudience(action([who("", "A Contractor")], "ann"), "ann")).toEqual([]);
  });
});

describe("the names on the tick's hover", () => {
  it("uses the action's name for an assignee and the roster's for the raiser", () => {
    expect(tellNames(action([who("ann", "Ann A")], "lee"), "bo", roster)).toEqual(["Ann A", "Lead, Lee"]);
  });
  it("says the raiser in words until the roster is in hand", () => {
    expect(tellNames(action([who("ann", "Ann A")], "lee"), "ann", [])).toEqual([THE_RAISER]);
  });
});

describe("who gets the message, and who cannot", () => {
  it("addresses each person once and names anyone with no address", () => {
    const out = tellRecipients(action([who("ann", "Able, Ann"), who("nia", "Noaddress, Nia")], "lee"), "bo", roster);
    expect(out.to).toEqual([
      { name: "Able, Ann", email: "ann@x.test" },
      { name: "Lead, Lee", email: "lee@x.test" },
    ]);
    expect(out.missing).toEqual(["Noaddress, Nia"]);
  });
  it("treats two people at one address as one recipient", () => {
    const twins = [...roster, { whoId: "ann2", who: "Able, Ann (2)", email: "ANN@x.test" }];
    expect(tellRecipients(action([who("ann", "Able, Ann"), who("ann2", "Able, Ann (2)")]), "bo", twins).to).toHaveLength(1);
  });
  it("names a person the roster does not hold", () => {
    expect(tellRecipients(action([], "gone"), "bo", roster)).toEqual({ to: [], missing: [THE_RAISER] });
  });
});

describe("the message", () => {
  const a = { issue: "Haul distance", description: "Re-sequence the pits", due: "2026-12-18" };
  it("says who commented on what, then the comment, then the due date", () => {
    const m = tellMessage(a, [{ text: " Survey is booked for Monday " }], "Baker, Bo");
    expect(m.subject).toBe("Comment on: Re-sequence the pits");
    expect(m.body).toBe("Baker, Bo commented on the action: Re-sequence the pits\n\nSurvey is booked for Monday\n\nDue 2026-12-18.");
  });
  it("sends several comments from one sitting as one message, in order", () => {
    const m = tellMessage({ ...a, due: "" }, [{ text: "First" }, { text: "Second" }], "");
    expect(m.body).toBe("Someone commented on the action: Re-sequence the pits\n\nFirst\nSecond\n\nNo due date.");
  });
  it("shortens a long action in the subject and falls back to the issue", () => {
    const long = "x".repeat(120);
    expect(tellMessage({ issue: long, description: "", due: "" }, [{ text: "c" }], "Bo").subject).toBe(`Comment on: ${"x".repeat(77)}…`);
  });
});

describe("what the writer reads when it did not go", () => {
  it("says the comment is saved either way", () => {
    expect(tellFailureWords("Teams is not connected.", []).title).toBe("The comment is saved, but nobody was told");
    expect(tellFailureWords("Teams is not connected.", []).note).toBe("Teams did not take the message. Teams is not connected.");
    expect(tellFailureWords("", ["Noaddress, Nia"]).note).toBe("The app holds no address for Noaddress, Nia, so that person was not told.");
    expect(tellFailureWords("", ["A", "B"]).note).toBe("The app holds no address for A, B, so they were not told.");
  });
});

describe("the mark a sent comment carries", () => {
  const bo = { whoId: "bo", who: "Baker, Bo" };
  it("reads who was told and how, counting past three names", () => {
    expect(toldLine({ who: ["Able, Ann", "Lead, Lee"], how: "Teams" })).toBe("Told Able, Ann, Lead, Lee in Teams");
    expect(toldLine({ who: ["A", "B", "C", "D", "E"], how: "Teams" })).toBe("Told A, B, C +2 in Teams");
  });
  it("survives a save and a load, and a later edit of the wording", () => {
    const a = newAction({} as never);
    const c: ActionComment = { ...newComment(bo, "Booked"), told: { who: ["Able, Ann"], how: "Teams" } };
    a.comments = [c, newComment(bo, "Not sent")];
    const back = sanitizeAction(JSON.parse(JSON.stringify(a)));
    expect(back.comments[0].told).toEqual({ who: ["Able, Ann"], how: "Teams" });
    expect(back.comments[1].told).toBeUndefined();
    expect(editComment(c, "Booked for Monday").told).toEqual({ who: ["Able, Ann"], how: "Teams" });
  });
  it("drops a mark that names nobody", () => {
    const a = newAction({} as never);
    a.comments = [{ ...newComment(bo, "x"), told: { who: [], how: "Teams" } }];
    expect(sanitizeAction(JSON.parse(JSON.stringify(a))).comments[0].told).toBeUndefined();
  });
  it("is kept by the merge whichever copy carries it", () => {
    const plain = newComment(bo, "Booked", "2026-12-10", "2026-12-10T01:00:00.000Z");
    const marked = { ...plain, told: { who: ["Able, Ann"], how: "Teams" } };
    const now = Date.parse("2026-12-10T01:05:00.000Z");
    // the mark landed first, then the dialog's own save without it
    expect(mergeComments([marked], [plain], "bo", now, "2026-12-10")[0].told).toEqual(marked.told);
    // the other way round
    expect(mergeComments([plain], [marked], "bo", now, "2026-12-10")[0].told).toEqual(marked.told);
    // and someone else's save, which holds the comment without the mark
    expect(mergeComments([marked], [plain], "ann", now, "2026-12-10")[0].told).toEqual(marked.told);
  });
});
