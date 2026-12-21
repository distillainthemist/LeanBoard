// "Approved here, not published in SharePoint" (issue review 2026-12-21,
// issue 3): the rules that find the state. They may miss; they must
// never accuse a published document.

import { describe, expect, it } from "vitest";
import { bothReasons, moderationOfNumber, moderationOfText, oneSentence, refusalLine, unpublishedRow } from "../docs/publishState";
import { controlHealth, ControlDoc } from "../docs/model";

describe("SharePoint's approval state, from a row's text", () => {
  it("reads the published state", () => {
    expect(moderationOfText("Approved")).toBe("published");
    expect(moderationOfText(" approved ")).toBe("published");
    expect(moderationOfText("0")).toBe("published");
  });
  it("reads the states that are not published", () => {
    for (const t of ["Pending", "Draft", "Rejected", "Denied", "Scheduled", "2", "3"]) expect(moderationOfText(t)).toBe("unpublished");
  });
  it("is unknown for nothing and for a word it does not know: never 'unpublished'", () => {
    expect(moderationOfText("")).toBe("unknown");
    expect(moderationOfText("En attente")).toBe("unknown");
  });
});

describe("…and from a direct read's number", () => {
  it("0 is published, every other number is not, anything else is unknown", () => {
    expect(moderationOfNumber(0)).toBe("published");
    expect(moderationOfNumber(2)).toBe("unpublished");
    expect(moderationOfNumber(3)).toBe("unpublished");
    expect(moderationOfNumber(undefined)).toBe("unknown");
    expect(moderationOfNumber("0")).toBe("unknown");
  });
});

describe("a row that is approved here and not published there", () => {
  it("is one at a reader-facing stage whose state is not published", () => {
    expect(unpublishedRow("approved", "Draft")).toBe(true);
    expect(unpublishedRow("superseded", "Pending")).toBe(true);
    expect(unpublishedRow("obsolete", "Pending")).toBe(true);
  });
  it("is not a published one, a draft in circulation, or one whose state is not known", () => {
    expect(unpublishedRow("approved", "Approved")).toBe(false);
    expect(unpublishedRow("inReview", "Draft")).toBe(false);
    expect(unpublishedRow("draft", "Pending")).toBe(false);
    expect(unpublishedRow("approved", "")).toBe(false);
    expect(unpublishedRow("", "Draft")).toBe(false);
  });
});

describe("SharePoint's reason, for a person", () => {
  it("says so when there is none, and cuts a long one", () => {
    expect(refusalLine("")).toBe("SharePoint gave no reason.");
    expect(refusalLine("The file is not checked out.")).toBe("SharePoint said: The file is not checked out.");
    expect(refusalLine("x".repeat(400)).length).toBeLessThan(330);
  });
});

describe("the health check's finding", () => {
  const doc = (over: Partial<ControlDoc>): ControlDoc => ({ listId: "l1", itemId: 1, name: "A.docx", libName: "Standards", controlled: true, owner: "Ann", stage: "approved", org: "Bake", docType: "Standard", documentId: "S-1", reviewIso: "2099-01-01", people: [], checkedOutTo: "", uniqueId: "u1", links: [], regulatorApproved: false, ...over });
  const roles = { status: true, owner: true, review: true, org: true, docType: true, documentId: true, links: true, regulator: true };
  it("names a controlled document that is approved here and unpublished there", () => {
    const report = controlHealth([doc({ name: "Grinders.docx", unpublished: true }), doc({ itemId: 2, name: "Other.docx" })], roles as never, Date.parse("2026-12-21"));
    const hit = report.issues.find((i) => i.key === "approvedUnpublished");
    expect(hit?.level).toBe("warn");
    expect(hit?.docs.map((d) => d.name)).toEqual(["Grinders.docx"]);
  });
  it("is absent where no document is in that state, and for a working document", () => {
    expect(controlHealth([doc({})], roles as never).issues.some((i) => i.key === "approvedUnpublished")).toBe(false);
    expect(controlHealth([doc({ controlled: false, unpublished: true })], roles as never).issues.some((i) => i.key === "approvedUnpublished")).toBe(false);
  });
});

describe("the two roads' refusals as one reason", () => {
  it("gives the forms road's, and the Approve road's where it differs", () => {
    expect(bothReasons("Access denied.", "The file is not pending approval.")).toBe("Access denied. (Approve was refused first: The file is not pending approval.)");
    expect(bothReasons("Access denied.", "Access denied.")).toBe("Access denied.");
    expect(bothReasons("Access denied.", "")).toBe("Access denied.");
    expect(bothReasons("", "The publish did not answer within 25 seconds")).toBe("The publish did not answer within 25 seconds");
  });
});

describe("a result line once its publish has landed", () => {
  it("is no longer a warning when one sentence is left, and still is when another warning stands", () => {
    expect(oneSentence("Approved.")).toBe(true);
    expect(oneSentence("Corrected")).toBe(true);
    expect(oneSentence("Approved. Editor membership was not released: it timed out.")).toBe(false);
  });
});
