import { describe, expect, it } from "vitest";
import { draftOfRevisionWords, historyUrl, inForce, kindOfLabel, kindOfStage, majorOf, revisionOf, revisionWords } from "../docs/inForce";

// Issue review 2026-12-17, issue 15: "Show only approved" hid an
// approved document under revision from the people managing it.

describe("what a status says", () => {
  it("by stage", () => {
    expect(kindOfStage("approved")).toBe("approved");
    for (const s of ["draft", "inReview", "inApproval", "inOwnerApproval"] as const) expect(kindOfStage(s)).toBe("working");
    expect(kindOfStage("superseded")).toBe("ended");
    expect(kindOfStage("obsolete")).toBe("ended");
    expect(kindOfStage("")).toBe("");
  });
  it("by label, where no stages are mapped — the status glyphs' own words", () => {
    expect(kindOfLabel("Approved")).toBe("approved");
    expect(kindOfLabel("Current")).toBe("approved");
    expect(kindOfLabel("Draft")).toBe("working");
    expect(kindOfLabel("In Review")).toBe("working");
    expect(kindOfLabel("Awaiting approval")).toBe("working");
    expect(kindOfLabel("Superseded")).toBe("ended");
    expect(kindOfLabel("Obsolete; extra")).toBe("ended");
    expect(kindOfLabel("  ")).toBe("");
  });
});

describe("a version's whole number", () => {
  it("is read from the label", () => {
    expect(majorOf("2.3")).toBe(2);
    expect(majorOf("0.4")).toBe(0);
    expect(majorOf("10.0")).toBe(10);
    expect(majorOf(" 3 ")).toBe(3);
  });
  it("is 0 where there is none or it cannot be read", () => {
    expect(majorOf("")).toBe(0);
    expect(majorOf("v2.0")).toBe(0);
    expect(majorOf("two")).toBe(0);
  });
});

describe("an approved version in force", () => {
  it("an approved row has one", () => {
    expect(inForce("approved", "2.0")).toBe(true);
    // (an approved row is kept even if its version did not arrive)
    expect(inForce("approved", "")).toBe(true);
  });
  it("the draft of a revision has one: the reported case", () => {
    expect(inForce("working", "2.3")).toBe(true);
    expect(revisionOf("working", "2.3")).toBe(2);
    expect(revisionWords(2)).toBe("revision of v2.0");
    expect(draftOfRevisionWords(2)).toBe("This is the draft of a revision. v2.0 is the approved version in force.");
  });
  it("a document never approved has none", () => {
    expect(inForce("working", "0.1")).toBe(false);
    expect(inForce("working", "0.12")).toBe(false);
    expect(inForce("working", "")).toBe(false);
    expect(revisionOf("working", "0.5")).toBe(0);
  });
  it("superseded, obsolete and an unknown status have none", () => {
    expect(inForce("ended", "3.0")).toBe(false);
    expect(inForce("", "3.0")).toBe(false);
    expect(revisionOf("approved", "2.0")).toBe(0);
  });
});

describe("where the approved version opens", () => {
  it("is SharePoint's history address for that version", () => {
    expect(historyUrl("https://contoso.sharepoint.com/sites/dms", "/sites/dms/Standards/WI 12.docx", 2 * 512)).toBe("https://contoso.sharepoint.com/sites/dms/_vti_history/1024/Standards/WI 12.docx");
    expect(historyUrl("https://contoso.sharepoint.com/sites/dms/", "/sites/dms/Standards/a.pdf", 513)).toBe("https://contoso.sharepoint.com/sites/dms/_vti_history/513/Standards/a.pdf");
  });
  it("is nothing where it cannot be formed", () => {
    expect(historyUrl("not a url", "/x/a.pdf", 512)).toBe("");
    expect(historyUrl("https://contoso.sharepoint.com/sites/dms", "/sites/dms/a.pdf", 0)).toBe("");
    expect(historyUrl("https://contoso.sharepoint.com/sites/dms", "", 512)).toBe("");
  });
});
