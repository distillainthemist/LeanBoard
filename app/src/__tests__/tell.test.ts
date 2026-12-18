import { describe, expect, it, vi } from "vitest";

// Issue review 2026-12-17, issue 17: a message is never sent as a side
// effect — it is offered, and the person decides.

vi.mock("../runtime", () => ({ currentViewer: () => ({ email: "me@example.com", name: "Me", objectId: "me" }) }));

import { tellRecipients } from "../tell";
import { handsOver, notToldWords } from "../docs/notifyModel";

describe("who an offer is addressed to", () => {
  it("is never the person sending, nobody without an address, nobody twice", () => {
    expect(
      tellRecipients(
        [
          { name: "Reviewer One", email: "one@example.com" },
          { name: "Me", email: "ME@example.com" },
          { name: "No Address", email: " " },
          { name: "Reviewer One again", email: "One@Example.com" },
          { name: "", email: "two@example.com" },
        ],
        "me@example.com"
      )
    ).toEqual([
      { name: "Reviewer One", email: "one@example.com" },
      { name: "two@example.com", email: "two@example.com" },
    ]);
  });
  it("is nobody when only the sender is named: there is then nothing to offer", () => {
    expect(tellRecipients([{ name: "Me", email: "me@example.com" }], "me@example.com")).toEqual([]);
    expect(tellRecipients([], "me@example.com")).toEqual([]);
  });
});

describe("what a hand-over says when the person chooses not to tell", () => {
  it("points at Document tasks where the next person's work is listed there", () => {
    expect(notToldWords("submitReview", "inReview")).toBe("Nobody was told. It is in their Document tasks.");
    expect(notToldWords("submitApproval", "inApproval")).toBe("Nobody was told. It is in their Document tasks.");
    expect(notToldWords("approve", "inOwnerApproval")).toBe("Nobody was told. It is in their Document tasks.");
  });
  it("says only that nobody was told where there is no such list", () => {
    expect(notToldWords("reviewComplete", "inReview")).toBe("Nobody was told.");
    expect(notToldWords("requestRevision", "draft")).toBe("Nobody was told.");
  });
  it("is asked only of a hand-over: the steps nobody waits on are free to be left", () => {
    expect(handsOver("approve", "approved")).toBe(false);
    expect(handsOver("markSuperseded", "superseded")).toBe(false);
    expect(handsOver("submitReview", "inReview")).toBe(true);
  });
});
