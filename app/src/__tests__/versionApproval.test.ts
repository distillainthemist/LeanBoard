import { describe, expect, it, vi } from "vitest";
vi.mock("../docs/sp", () => ({ spRequest: vi.fn() }));
const { versionApproval } = await import("../docs/data");

// a version names a column with its underscores coded; by the item's name
// SharePoint leaves it out and says nothing (seen on dev, 2026-12-31)
describe("the approval of one version", () => {
  it("is read by the name a version gives it", () => expect(versionApproval({ OData__x005f_ModerationStatus: 0 })).toBe(0));
  it("is read by the item's name too", () => expect(versionApproval({ OData__ModerationStatus: 3 })).toBe(3));
  it("is read when it comes as text", () => expect(versionApproval({ OData__x005f_ModerationStatus: "2" })).toBe(2));
  it("is not known when neither is there", () => expect(versionApproval({ VersionLabel: "1.0" })).toBeNull());
});
