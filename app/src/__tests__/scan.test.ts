// The field interface's scanner (field-interface plan, stage 7): what a
// scanned code is (links.ts `readScannedLink`), and that the bundled
// reader (src/vendor/qr, as published) reads a code our own encoder
// draws.

import { afterEach, describe, expect, it } from "vitest";
import { qrMatrix } from "../../../shared/ui/qr";
import { docLinkUrl, docLinkUrlMobile, docsViewUrl, fieldInterfaceUrl, readScannedLink, routeForScanned, setAppHost } from "../links";
import { decodeQR } from "../vendor/qr/decode.js";

const HOST = { appId: "APP-1", environmentId: "ENV-1", tenantId: "T", queryParams: {} };
afterEach(() => setAppHost(null));

describe("what a scanned code is", () => {
  it("a field interface, a place in one, and a document — in both spellings", () => {
    setAppHost(HOST);
    expect(readScannedLink(fieldInterfaceUrl("fiabc", []))).toEqual({ kind: "place", hash: "#/find/fiabc" });
    expect(readScannedLink(fieldInterfaceUrl("fiabc", ["t1", "all"]))).toEqual({ kind: "place", hash: "#/find/fiabc/t1/all" });
    expect(readScannedLink(docLinkUrl("LIST-9", 42))).toEqual({ kind: "doc", listId: "LIST-9", itemId: 42 });
    // the Power Apps phone app's own link
    expect(readScannedLink(docLinkUrlMobile("LIST-9", 42))).toEqual({ kind: "doc", listId: "LIST-9", itemId: 42 });
    expect(readScannedLink("ms-apps:///providers/Microsoft.PowerApps/apps/app-1?tenantId=T&ltkfind=fiabc~t1")).toEqual({ kind: "place", hash: "#/find/fiabc/t1" });
  });

  it("another LeanBoard link is named, not followed", () => {
    setAppHost(HOST);
    const l = readScannedLink(docsViewUrl('{"q":"pump"}'));
    expect(l.kind).toBe("other");
    if (l.kind !== "other") return;
    expect(l.what).toBe("a Documents view");
    expect(routeForScanned(l.params)).toBe("#/");
    const bare = readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-1?tenantId=T");
    expect(bare).toEqual({ kind: "other", what: "LeanBoard", params: { tenantid: "T" } });
    const ritual = readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-1?ritual=b7");
    expect(ritual.kind === "other" && ritual.what).toBe("a ritual board");
  });

  it("anything that is not this app, here, is text", () => {
    setAppHost(HOST);
    expect(readScannedLink("https://example.com/?ltkfind=fiabc")).toEqual({ kind: "text" });
    // another app, and this app in another environment
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-2?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-2/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("https://apps.powerapps.com.evil.example/play/e/ENV-1/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("http://apps.powerapps.com/play/e/ENV-1/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("ms-apps:///providers/Microsoft.PowerApps/apps/app-2?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("WIFI:S:plant;T:WPA;P:secret;;")).toEqual({ kind: "text" });
    expect(readScannedLink("just words")).toEqual({ kind: "text" });
    expect(readScannedLink("javascript:alert(1)")).toEqual({ kind: "text" });
    // a document code with no item number is not followed
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-1?ltkdoc=LIST-9")).toEqual({ kind: "text" });
  });

  it("outside the player, a link to this very page counts as ours", () => {
    const here = { origin: "http://localhost:5199", pathname: "/fieldui.html" };
    expect(readScannedLink("http://localhost:5199/fieldui.html?ltkfind=bellbay~car", here)).toEqual({ kind: "place", hash: "#/find/bellbay/car" });
    expect(readScannedLink("http://localhost:5199/other.html?ltkfind=bellbay", here)).toEqual({ kind: "text" });
  });
});

describe("the bundled reader", () => {
  /** A code as a camera would hand it over: RGBA pixels, each module
   *  `scale` pixels square, a quiet margin around it. */
  const picture = (text: string, scale: number) => {
    const m = qrMatrix(text);
    if (m === null) throw new Error("too long for a code");
    const quiet = 4;
    const side = (m.length + quiet * 2) * scale;
    const data = new Uint8ClampedArray(side * side * 4).fill(255);
    m.forEach((row, y) =>
      row.forEach((on, x) => {
        if (!on) return;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const i = (((y + quiet) * scale + dy) * side + (x + quiet) * scale + dx) * 4;
            data[i] = data[i + 1] = data[i + 2] = 0;
          }
        }
      })
    );
    return { width: side, height: side, data };
  };

  it("reads a code our own encoder draws — a place's link, and a document's", () => {
    setAppHost(HOST);
    for (const link of [fieldInterfaceUrl("fi0a1b2c3d4e", ["2c9a17cf-08d8-4107-a5d6-38df1c4b5a55", "all"]), docLinkUrl("79c77d8b-1c74-4429-b35c-5e38d63bb10b", 318)]) {
      expect(decodeQR(picture(link, 6))).toBe(link);
    }
  });

  it("throws on a picture with no code, which the scanner takes as nothing yet", () => {
    expect(() => decodeQR({ width: 240, height: 240, data: new Uint8ClampedArray(240 * 240 * 4).fill(255) })).toThrow();
  });
});
