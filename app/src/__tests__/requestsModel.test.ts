// Who answers a request, which requests wait on a document, and how one
// reads — the one rule Document tasks and the document popup share
// (issue review 2026-12-06, issue 2).

import { describe, expect, it } from "vitest";
import type { AccessRequest } from "../docs/accessRequests";
import {
  GRANT_COLUMN_HINT,
  alreadyGranted,
  isPending,
  presidesOver,
  requestWords,
  requestsWaitingOn,
} from "../docs/requestsModel";

const req = (over: Partial<AccessRequest> = {}): AccessRequest => ({
  id: "doc-1:u2",
  listId: "list-1",
  itemId: 7,
  uniqueId: "DOC-1",
  name: "MP SW 3101.docx",
  who: { id: "u2", name: "Sam Lee", email: "sam@example.org" },
  owners: ["owner@example.org"],
  reason: "Need to add material number for spring washers #21306853",
  when: "2026-12-06T02:00:00Z",
  ...over,
});

describe("who may answer a request", () => {
  it("an owner named on it, by whichever capitals the address has", () => {
    expect(presidesOver(req(), false, "owner@example.org")).toBe(true);
    expect(presidesOver(req({ owners: ["Owner@Example.org"] }), false, "owner@example.org")).toBe(true);
  });

  it("a document admin, whoever the owner is", () => {
    expect(presidesOver(req(), true, "admin@example.org")).toBe(true);
  });

  it("nobody else — not the requester, not a reader", () => {
    expect(presidesOver(req(), false, "sam@example.org")).toBe(false);
    expect(presidesOver(req(), false, "reader@example.org")).toBe(false);
    expect(presidesOver(req({ owners: [] }), false, "owner@example.org")).toBe(false);
  });
});

describe("the requests waiting on one document", () => {
  const other = req({ id: "doc-2:u2", uniqueId: "doc-2" });
  const older = req({ id: "doc-1:u3", who: { id: "u3", name: "Ana Diaz", email: "ana@example.org" }, when: "2026-12-05T09:00:00Z" });
  const seat = req({
    id: "doc-1:rev:kim@example.org",
    kind: "reviewer",
    who: { id: "", name: "Kim Park", email: "kim@example.org" },
    askedBy: { name: "Sam Lee", email: "sam@example.org" },
    reason: "",
    when: "2026-12-06T05:00:00Z",
  });

  it("only this document's, matched whatever the capitals of its id", () => {
    expect(requestsWaitingOn([req(), other], "doc-1", false, "owner@example.org").map((e) => e.id)).toEqual(["doc-1:u2"]);
  });

  it("oldest first, both kinds, each its own entry", () => {
    expect(requestsWaitingOn([seat, req(), older], "doc-1", false, "owner@example.org").map((e) => e.id)).toEqual([
      "doc-1:u3",
      "doc-1:u2",
      "doc-1:rev:kim@example.org",
    ]);
  });

  it("an answered request waits on nobody", () => {
    const granted = req({ granted: { by: "Owner", when: "2026-12-06T03:00:00Z" } });
    const declined = req({ id: "doc-1:u4", declined: { by: "Owner", reason: "no", when: "2026-12-06T03:00:00Z" } });
    expect(isPending(granted)).toBe(false);
    expect(isPending(declined)).toBe(false);
    expect(requestsWaitingOn([granted, declined], "doc-1", true, "admin@example.org")).toEqual([]);
  });

  it("a reader, or the requester, sees nothing to answer", () => {
    expect(requestsWaitingOn([req(), seat], "doc-1", false, "reader@example.org")).toEqual([]);
    expect(requestsWaitingOn([req()], "doc-1", false, "sam@example.org")).toEqual([]);
  });

  it("a requester already in the Revision editors column is not waiting; a seat is unaffected", () => {
    expect(alreadyGranted(req(), ["SAM@example.org"])).toBe(true);
    expect(alreadyGranted(seat, ["kim@example.org"])).toBe(false);
    expect(requestsWaitingOn([req(), seat], "doc-1", false, "owner@example.org", ["sam@example.org", "kim@example.org"]).map((e) => e.id)).toEqual([
      "doc-1:rev:kim@example.org",
    ]);
  });

  it("no document id, nothing waiting", () => {
    expect(requestsWaitingOn([req({ uniqueId: "" })], "", true, "admin@example.org")).toEqual([]);
  });
});

describe("how a request reads", () => {
  it("an edit request: who asked, when, and the reason whole", () => {
    expect(requestWords(req(), "6 Dec 2026")).toEqual({
      heading: "Edit access requested",
      meta: "Sam Lee asked · 6 Dec 2026",
      reason: "Need to add material number for spring washers #21306853",
    });
  });

  it("the library is named only where it is asked for", () => {
    expect(requestWords(req(), "6 Dec 2026", "Controlled").meta).toBe("Sam Lee asked · 6 Dec 2026 · Controlled");
    expect(requestWords(req({ when: "" }), "").meta).toBe("Sam Lee asked");
  });

  it("no reason is said, not left blank", () => {
    expect(requestWords(req({ reason: "" }), "").reason).toBe("(no reason given)");
  });

  it("a reviewer's seat: who named them, and why they wait", () => {
    const w = requestWords(
      req({ kind: "reviewer", who: { id: "", name: "Kim Park", email: "kim@example.org" }, askedBy: { name: "Sam Lee", email: "sam@example.org" } }),
      "6 Dec 2026"
    );
    expect(w.heading).toBe("A reviewer is waiting to be let in");
    expect(w.meta).toBe("Sam Lee named Kim Park as a reviewer · 6 Dec 2026");
    expect(w.reason).toContain("Kim Park is outside the Owners & Approvers group");
  });

  it("the hint for a library with no grant column names where to map it", () => {
    expect(GRANT_COLUMN_HINT).toContain("Revision editors");
    expect(GRANT_COLUMN_HINT).toContain("Settings → Documents → Columns");
  });
});
