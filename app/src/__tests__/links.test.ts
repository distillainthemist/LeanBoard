import { afterEach, describe, expect, it } from "vitest";
import {
  actionUrl,
  takePendingAction,
  boardUrl,
  readScannedLink,
  routeForScanned,
  docLinkUrlWork,
  docsViewUrl,
  hasPendingDocView,
  hasPendingWorkDoc,
  latestInstanceIso,
  launchTarget,
  setAppHost,
  launchHolder,
  settlePendingWorkDoc,
  takePendingDoc,
  takePendingDocView,
  takePendingWorkDoc,
} from "../links";

// nine in the morning where the person is: a meeting's time is local
const NOW = new Date(2026, 6, 23, 9, 0).getTime();

const HOST = {
  appId: "82469410-d9ad-45cf-bf87-da62f880f4e3",
  environmentId: "5636a57c-b563-ea93-9772-1c883cc88cc0",
  tenantId: "346199b2-daee-4f51-a061-4b547660c94d",
  queryParams: {} as Record<string, string>,
};

afterEach(() => setAppHost(null));

describe("boardUrl", () => {
  it("builds a player URL carrying the ritual as a launch parameter", () => {
    setAppHost(HOST);
    expect(boardUrl("ritual-1")).toBe(
      `https://apps.powerapps.com/play/e/${HOST.environmentId}/app/${HOST.appId}` +
        `?tenantId=${HOST.tenantId}&ritual=ritual-1#/board/ritual-1/latest`
    );
  });
});

describe("launchTarget", () => {
  it("routes to the ritual named by the host's parameters", () => {
    setAppHost({ ...HOST, queryParams: { Ritual: "ritual-2" } });
    expect(launchTarget()).toBe("#/board/ritual-2/latest");
  });

  it("is empty when the app opened plainly", () => {
    setAppHost(HOST);
    expect(launchTarget()).toBe("");
  });

  it("ignores the retired screen param (the docs spike is gone)", () => {
    setAppHost({ ...HOST, queryParams: { screen: "docs-spike" } });
    expect(launchTarget()).toBe("");
  });

  it("a docview launch lands on the hub, and every Documents mount inside the grace window reads it", () => {
    setAppHost({ ...HOST, queryParams: { docview: '{"listId":"l1"}' } });
    // the standalone #/docs page has no app chrome — never send links there
    expect(launchTarget()).toBe("#/");
    expect(hasPendingDocView()).toBe(true); // the peek does not consume
    expect(hasPendingDocView()).toBe(true);
    // the hub mounts the register twice on a launch (2026-10-19): the
    // second mount must still see the view, so a read does not consume
    expect(takePendingDocView()).toBe('{"listId":"l1"}');
    expect(takePendingDocView()).toBe('{"listId":"l1"}');
    expect(hasPendingDocView()).toBe(true);
  });

  it("shared view links carry the hub fragment", () => {
    setAppHost(HOST);
    expect(docsViewUrl("{}").endsWith("#/")).toBe(true);
    expect(docsViewUrl("{}")).toContain("docview=%7B%7D");
  });

  it("a plain document launch routes to the kiosk, not the work slot", () => {
    setAppHost({ ...HOST, queryParams: { ltkdoc: "list-1:42" } });
    expect(launchTarget()).toBe("#/doc");
    expect(hasPendingWorkDoc()).toBe(false);
    expect(takePendingDoc()).toBe("list-1:42");
  });

  it("a WORK-mode launch lands on the hub with the work slot filled (N1)", () => {
    setAppHost({ ...HOST, queryParams: { ltkdoc: "list-1:42", LtkMode: "Work" } });
    expect(launchTarget()).toBe("#/"); // full app — the overlay needs its commands
    expect(hasPendingWorkDoc()).toBe(true); // the peek does not consume
    expect(hasPendingWorkDoc()).toBe(true);
    // the hub mounts Documents twice on a launch and the first mount is
    // thrown away: a read does not consume (issue review 2026-11-29 —
    // read once, the document never opened)
    expect(takePendingWorkDoc()).toBe("list-1:42");
    expect(takePendingWorkDoc()).toBe("list-1:42");
    expect(hasPendingWorkDoc()).toBe(true);
    expect(takePendingDoc()).toBe(""); // the kiosk slot stays empty
    // the document has opened: it does not open again on a remount
    settlePendingWorkDoc();
    expect(takePendingWorkDoc()).toBe("");
    expect(hasPendingWorkDoc()).toBe(false);
  });

  it("an unknown mode value falls back to the kiosk", () => {
    setAppHost({ ...HOST, queryParams: { ltkdoc: "list-1:42", ltkmode: "view" } });
    expect(launchTarget()).toBe("#/doc");
    expect(takePendingDoc()).toBe("list-1:42");
  });

  it("docLinkUrlWork carries the document and the mode", () => {
    setAppHost(HOST);
    const url = docLinkUrlWork("list-1", 42);
    expect(url).toContain("ltkdoc=list-1%3A42");
    expect(url).toContain("ltkmode=work");
    expect(url.endsWith("#/")).toBe(true);
  });
});

describe("latestInstanceIso", () => {
  it("picks the most recent meeting at or before now", () => {
    const iso = latestInstanceIso(
      [
        { when: "2026-07-21T06:00:00Z" },
        { when: "2026-07-23T06:00:00Z" },
        { when: "2026-07-22T06:00:00Z" },
        { when: "2026-07-24T06:00:00Z" },
      ],
      NOW
    );
    expect(iso).toBe("2026-07-23T06:00");
  });

  it("this morning's meeting is the latest from its own minute, wherever the person is", () => {
    const records = [{ when: "2026-07-23T07:00:00Z" }, { when: "2026-07-22T07:00:00Z" }];
    expect(latestInstanceIso(records, new Date(2026, 6, 23, 7, 5).getTime())).toBe("2026-07-23T07:00");
    expect(latestInstanceIso(records, new Date(2026, 6, 23, 6, 55).getTime())).toBe("2026-07-22T07:00");
  });

  it("falls forward to the next meeting when none have happened", () => {
    const iso = latestInstanceIso(
      [{ when: "2026-07-30T06:00:00Z" }, { when: "2026-07-25T06:00:00Z" }],
      NOW
    );
    expect(iso).toBe("2026-07-25T06:00");
  });

  it("returns nothing for a ritual with no records", () => {
    expect(latestInstanceIso([], NOW)).toBe("");
  });

  it("ignores unparseable dates", () => {
    const iso = latestInstanceIso(
      [{ when: "not a date" }, { when: "2026-07-20T06:00:00Z" }],
      NOW
    );
    expect(iso).toBe("2026-07-20T06:00");
  });
});

describe("a payload a launch delivers (issue review 2026-11-29, cluster B)", () => {
  it("is readable by every mount inside the window, then gone", () => {
    const h = launchHolder(20_000);
    expect(h.read(0)).toBe("");
    expect(h.has(0)).toBe(false);
    h.put("list-1:42", 1_000);
    expect(h.read(1_001)).toBe("list-1:42"); // the mount that is thrown away
    expect(h.read(9_000)).toBe("list-1:42"); // the mount that stays
    expect(h.has(21_000)).toBe(true);
    expect(h.read(21_001)).toBe("");
    expect(h.read(1_500)).toBe(""); // once gone it stays gone
  });

  it("is dropped once the screen says it has acted on it", () => {
    const h = launchHolder();
    h.put("list-1:42", 1_000);
    h.settle();
    expect(h.read(1_001)).toBe("");
    // a new launch fills it again
    h.put("list-2:7", 2_000);
    expect(h.read(2_001)).toBe("list-2:7");
  });
});

describe("the action link (Ben, 2026-12-22)", () => {
  it("builds a player URL carrying the action's id alone", () => {
    setAppHost(HOST);
    expect(actionUrl("a_1x2y")).toBe(`https://apps.powerapps.com/play/e/${HOST.environmentId}/app/${HOST.appId}?tenantId=${HOST.tenantId}&ltkaction=a_1x2y`);
  });

  it("a launch naming an action lands on the hub and leaves the id for it", () => {
    setAppHost({ ...HOST, queryParams: { ltkaction: "a_1x2y" } });
    expect(launchTarget()).toBe("#/");
    expect(takePendingAction()).toBe("a_1x2y");
  });

  it("the id is handed over ONCE: the launch's second hub mount starts nothing", () => {
    setAppHost({ ...HOST, queryParams: { LtkAction: "a_9" } }); // however the host spells the name
    launchTarget();
    expect(takePendingAction()).toBe("a_9");
    expect(takePendingAction()).toBe("");
  });

  it("the action rules over a board named beside it: it knows where it lives now", () => {
    setAppHost({ ...HOST, queryParams: { ltkaction: "a_1", ritual: "old-board" } });
    expect(launchTarget()).toBe("#/");
    expect(takePendingAction()).toBe("a_1");
  });

  it("a plain launch leaves no action", () => {
    setAppHost(HOST);
    launchTarget();
    expect(takePendingAction()).toBe("");
  });

  it("a scanned action link is named as one, and opens by the same rule", () => {
    setAppHost(HOST);
    const link = readScannedLink(actionUrl("a_7"));
    expect(link).toMatchObject({ kind: "other", what: "an action" });
    expect(link.kind === "other" ? routeForScanned(link.params) : "").toBe("#/");
    expect(takePendingAction()).toBe("a_7");
  });
});
