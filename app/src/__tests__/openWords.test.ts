// Why a document did not open, in words; and what one document's row
// is asked for (docs/openWords.ts) — issue review 2026-11-30, issue 1.

import { describe, expect, it } from "vitest";
import { openFailureWords, rowFieldsToOpen } from "../docs/openWords";

describe("a failed open, in words", () => {
  // the reply in Ben's screenshot, 2026-11-30
  const RAW = '{"error":{"code":502,"source":"power-apim-australia-001.azure-api.net","clientRequestId":"e921f770-1588-41d4-9583-4e528d33f2dc","message":"BadGateway","innerError":{"status":502}}}';

  it("never shows the raw reply", () => {
    expect(openFailureWords(RAW)).toBe("SharePoint did not answer. Try again in a moment.");
    for (const raw of [RAW, "The request could not be sent", "Failed to fetch", '{"error":{"code":"-2147024891, System.UnauthorizedAccessException","message":"Access denied."}}', '{"status":404,"message":"File Not Found."}', "429 Too Many Requests", "", "something nobody has seen"]) {
      const w = openFailureWords(raw);
      expect(w).not.toMatch(/[{}]|clientRequestId|azure-api/);
      expect(w.endsWith(".")).toBe(true);
    }
    expect(openFailureWords("Access denied.")).toBe("You do not have access to this document.");
    expect(openFailureWords('{"status":404,"message":"File Not Found."}')).toBe("This document is no longer there.");
    expect(openFailureWords("429 Too Many Requests")).toBe("SharePoint is busy. Try again in a moment.");
    expect(openFailureWords("something nobody has seen")).toBe("The document could not be opened. Try again in a moment.");
  });
});

describe("the columns one document's row is asked for", () => {
  const carried = new Set(["Status", "Owner", "Approvers", "DocType", "Tags", "Process", "Org", "Importance"]);

  it("is what a register row carries, never every column", () => {
    const ask = rowFieldsToOpen(carried, ["__name", "DocType", "Modified", "Owner", "NotCarried"], ["Status", "Owner", "Approvers", "Reviewers", ""]);
    expect(ask.full).toEqual(["DocType", "Owner", "Status", "Approvers"]);
    // the fallback: only what the commands are decided by
    expect(ask.gate).toEqual(["Status", "Owner", "Approvers"]);
    expect(ask.full).not.toContain("Tags");
    expect(ask.full).not.toContain("Process");
  });

  it("asks for nothing a library does not have", () => {
    expect(rowFieldsToOpen(new Set<string>(), ["DocType"], ["Status"])).toEqual({ full: [], gate: [] });
  });
});
