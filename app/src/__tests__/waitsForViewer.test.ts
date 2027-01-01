// "Awaiting your endorsement" is the owner's and the sponsor's (issue
// review 2026-12-30): an administrator may endorse, but nothing waits for
// one. Until then a super admin's Home listed every waiting action.
import { describe, expect, it, vi } from "vitest";

const inits = [
  { id: "theirs", boardId: "init-theirs", endorsement: true, singleAction: false, org: { company: "", site: "S", department: "", area: "" }, alsoOrgs: [], roles: { owner: [{ whoId: "o" }], sponsor: [{ whoId: "s" }] } },
  { id: "mine", boardId: "init-mine", endorsement: true, singleAction: false, org: { company: "", site: "S", department: "", area: "" }, alsoOrgs: [], roles: { owner: [{ whoId: "admin" }] } },
];
vi.mock("../runtime", () => ({ currentViewer: () => ({ objectId: "admin", name: "Admin" }) }));
vi.mock("../store/initiatives", () => ({ listInitiatives: async () => inits }));
vi.mock("../store/config", () => ({ improvementSettingsJson: async () => "" }));
vi.mock("../store/people", () => ({ viewerPerson: async () => ({ role: "superadmin", site: "S" }) }));

describe("what waits for an administrator's endorsement", () => {
  it("is only what they own or sponsor; they may still endorse the rest", async () => {
    const { endorsementAtWrite, waitsForViewer } = await import("../actions/endorsement");
    const waits = await waitsForViewer();
    expect(waits({ initiativeId: "mine", instanceId: "" })).toBe(true);
    expect(waits({ initiativeId: "theirs", instanceId: "" })).toBe(false);
    expect((await endorsementAtWrite({ initiativeId: "theirs", instanceId: "" }))?.mine).toBe(true);
  });
});
