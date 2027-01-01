// A remembered site that is gone from the organisation (issue review
// 2026-12-30): Cadence read "All sites" and listed nothing.
import { beforeEach, describe, expect, it, vi } from "vitest";
await vi.hoisted(async () => (await import("./fakeDom")).fakePage());
import { box, fakePage } from "./fakeDom";
import { LeanHubView } from "../../../controls/LeanHub/editor";
import { parseHubMeetings, parsePrefs, placeInTree } from "../../../controls/LeanHub/types";

const tree = [{ site: "Mining", departments: [{ department: "Operations", areas: ["Trucking"] }] }, { site: "Refinery", departments: [] }];

describe("a remembered place, as the organisation is now", () => {
  it("keeps what is there, level by level, and nothing that is not", () => {
    const at = (site: string, department = "", area = "") => ({ site, department, area });
    expect(placeInTree(at("Mining", "Operations", "Trucking"), tree)).toEqual(at("Mining", "Operations", "Trucking"));
    expect(placeInTree(at("Mining", "Operations", "Gone"), tree)).toEqual(at("Mining", "Operations"));
    expect(placeInTree(at("Mining", "Gone", "Trucking"), tree)).toEqual(at("Mining"));
    expect(placeInTree(at("Mine", "Operations"), tree)).toEqual(at(""));
    expect(placeInTree(at("", "Operations"), tree)).toEqual(at(""));
    // not read yet: nothing is known to be gone
    expect(placeInTree(at("Mine"), [])).toEqual(at("Mine"));
  });
});

describe("the Rituals view for a person whose saved site is gone", () => {
  beforeEach(() => fakePage());
  const meeting = (boardId: string, site: string) => ({ boardId, settingsJSON: JSON.stringify({ title: boardId, meeting: { org: { site } } }) });
  for (const order of ["preferences first", "organisation first"]) {
    it(`lists every site's rituals, as its box says (${order})`, () => {
      const host = box();
      const view = new LeanHubView(host as never, {} as never);
      const prefs = parsePrefs(JSON.stringify({ scopeKind: "org", org: { site: "Mine" } }));
      if (order === "preferences first") view.setPrefs(prefs);
      view.setOrgTree(tree);
      if (order !== "preferences first") view.setPrefs(prefs);
      view.setMeetings(parseHubMeetings(JSON.stringify([meeting("one", "Mining"), meeting("two", "Refinery")])));
      view.setBoards([{ boardId: "one", name: "One", meta: "" }, { boardId: "two", name: "Two", meta: "" }], () => undefined, "Rituals");
      const inner = view as unknown as { tab: string; view: string; render(): void };
      inner.tab = "calendar";
      inner.view = "boards";
      inner.render();
      expect(host.textContent).toContain("One");
      expect(host.textContent).toContain("Two");
      expect(host.textContent).not.toContain("No rituals match");
    });
  }
});
