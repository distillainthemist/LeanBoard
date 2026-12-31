// Who may edit a document, and what a change of that is NOT (review
// faults D4, D6 and D7, 2027-01-01), against the SharePoint of docWorld.ts.
import { describe, expect, it, vi } from "vitest";
import * as W from "./docWorld";
vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/" } });
  g.localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  g.sessionStorage ??= g.localStorage;
});
vi.mock("../docs/sp", async () => (await import("./docWorld")).sp);
vi.mock("@microsoft/power-apps/data", () => import("../../harness/dataverseStub"));
vi.mock("../runtime", async () => ({ currentViewer: () => W.ME }));
vi.mock("../docs/docsStore", () => ({ docsConfig: async () => ({ libraries: [] }), appDocsConfig: async () => ({ siteUrl: "", spEditorsGroup: "" }) }));
vi.mock("../prompts", () => ({ promptConfirm: async () => true }));
vi.mock("../help/help", () => ({ helpName: (_n: string, e: unknown) => e }));
vi.mock("../generated/services/Ben_ltktagproposalsService", () => ({ Ben_ltktagproposalsService: {} }));

import { onlyAccessSince } from "../docs/publishState";
const { v, w } = W;
const GRANT = "Edit access granted to Bo Ray by Ann Lee: new photo";
const ENDED = "Edit access relinquished by Bo Ray";
const at = (label: string, comment = "", modStatus: number | null = 3) => ({ label, comment, modStatus });

describe("only who may edit it has changed since it was published", () => {
  it("one record or several, back to a published version", () => {
    expect(onlyAccessSince([at("2.1", GRANT), at("2.0", "Approved", 0), at("1.0")])).toBe(true);
    expect(onlyAccessSince([at("2.3", "Edit access revoked by Ann"), at("2.2", ENDED), at("2.1", GRANT), at("2.0", "x", 0)])).toBe(true);
    // a library that does not say what each version's approval was
    expect(onlyAccessSince([at("2.1", GRANT, null), at("2.0", "", null)])).toBe(true);
  });
  it("is not so with anything else among them, or over a version that never published", () => {
    expect(onlyAccessSince([at("2.2", GRANT), at("2.1", "Reworded step 4"), at("2.0", "", 0)])).toBe(false);
    expect(onlyAccessSince([at("2.1", ""), at("2.0", "", 0)])).toBe(false);
    expect(onlyAccessSince([at("3.1", GRANT), at("3.0", "Approved", 2), at("2.0", "", 0)])).toBe(false);
    expect(onlyAccessSince([at("3.0", "Approved", 2), at("2.0", "", 0)])).toBe(false);
  });
  it("cannot be told of a document never published", () => {
    expect(onlyAccessSince([at("0.2", GRANT), at("0.1", "")])).toBeNull();
    expect(onlyAccessSince([])).toBeNull();
  });
  it("is read from the document's own history; a history that is refused says nothing", async () => {
    const { accessOnlyOf, onlyAccessChanged } = await import("../docs/publishRead");
    W.world([v("2.0", "Approved", "text", 0, "Approved"), v("2.1", "Approved", "text", 3, GRANT)]);
    expect(await onlyAccessChanged(W.SITE_NOW, "l1", 7)).toBe(true);
    const one = { listId: "l1", itemId: 7 };
    expect([...(await accessOnlyOf(W.SITE_NOW, [one]))]).toEqual([one]);
    w.refuse.set("versions", "429 too many requests");
    expect(await onlyAccessChanged(W.SITE_NOW, "l1", 7)).toBeNull();
    expect((await accessOnlyOf(W.SITE_NOW, [one])).size).toBe(0);
  });
});

describe("a person ending their own edit access", () => {
  const end = async () => {
    const { endOwnGrant } = await import("../docs/accessRequests");
    return endOwnGrant({ site: W.SITE_NOW, row: W.rowAt(w.versions[w.versions.length - 1]) as never, revEditorsInternal: "RevEditors", myEmail: W.ME.email, myName: W.ME.name, current: [W.ME.email] });
  };
  it("refused, the document is not left checked out to them", async () => {
    for (const what of ["write", "in"]) {
      W.world([v("2.0", "Approved", "text", 0)], { refuse: new Map([[what, "Access denied."]]) });
      const said = await end();
      expect([what, w.held]).toEqual([what, null]);
      expect(said).toContain("Your edit access was not ended, and the owner can Revoke it.");
      expect(said).toContain("Access denied");
    }
  });
});

describe("a tag proposal's document is in revision", () => {
  const STAGE: Record<string, string> = { "t-draft": "draft", "t-approved": "approved" };
  const stageOf = (label: string, id?: string) => ((id ? STAGE[id] : label === "Draft" ? "draft" : label === "Approved" ? "approved" : "") ?? "") as never;
  const ask = async (status: unknown, ok = true) => {
    const real = W.sp.spRequest;
    W.sp.spRequest = (async () => ({ ok, status: "", data: { Id: 7, Status: status } })) as never;
    try {
      const { docInRevision } = await import("../docs/tagProposals");
      return await docInRevision({ docSite: "s", docUid: "u7" }, "Status", stageOf);
    } finally {
      W.sp.spRequest = real;
    }
  };
  it("by the status's id, whatever number its label reads", async () => {
    expect(await ask({ Label: "14", TermGuid: "t-approved" })).toBe(false);
    expect(await ask({ Label: "12", TermGuid: "t-draft" })).toBe(true);
    expect(await ask("Approved")).toBe(false);
  });
  it("with no status there is no lifecycle; one that means nothing here, or cannot be read, is no", async () => {
    expect(await ask(null)).toBe(true);
    expect(await ask({ Label: "14" })).toBe(false);
    expect(await ask("Draft", false)).toBe(false);
  });
});
