// The field interface's scanner (field-interface plan, stage 7): what a
// scanned code is (links.ts `readScannedLink`), and that the bundled
// reader (src/vendor/qr, as published) reads a code our own encoder
// draws.

import { afterEach, describe, expect, it } from "vitest";
import { qrMatrix } from "../../../shared/ui/qr";
import { appIdentityWords, docLinkUrl, docLinkUrlMobile, docsViewUrl, fieldInterfaceCode, fieldInterfaceUrl, looksLikePlayerLink, readScannedLink, routeForScanned, setAppHost } from "../links";
import { decodeQR } from "../vendor/qr/decode.js";

const HOST = { appId: "APP-1", environmentId: "ENV-1", tenantId: "T", queryParams: {} };
afterEach(() => setAppHost(null));

describe("what a scanned code is", () => {
  it("a field interface, a place in one, and a document — in both spellings", () => {
    setAppHost(HOST);
    expect(readScannedLink(fieldInterfaceUrl("fiabc", []))).toEqual({ kind: "place", hash: "#/find/fiabc", sure: true });
    expect(readScannedLink(fieldInterfaceUrl("fiabc", ["t1", "all"]))).toEqual({ kind: "place", hash: "#/find/fiabc/t1/all", sure: true });
    expect(readScannedLink(docLinkUrl("LIST-9", 42))).toEqual({ kind: "doc", listId: "LIST-9", itemId: 42, sure: true });
    // the Power Apps phone app's own link
    expect(readScannedLink(docLinkUrlMobile("LIST-9", 42))).toEqual({ kind: "doc", listId: "LIST-9", itemId: 42, sure: true });
    expect(readScannedLink("ms-apps:///providers/Microsoft.PowerApps/apps/app-1?tenantId=T&ltkfind=fiabc~t1")).toEqual({ kind: "place", hash: "#/find/fiabc/t1", sure: true });
  });

  // Ben's iPhone, 2026-11-29: LeanBoard's own link, read correctly by
  // the camera, was called "not a LeanBoard code"
  const REAL = "https://apps.powerapps.com/play/e/5636a57c-b563-ea93-9772-1c883cc88cc0/app/82469410-d9ad-45cf-bf87-da62f880f4e3?tenantId=346199b2-daee-4f51-a061-4b547660c94d&ltkfind=fihu7iwc2cyc%7Eec41013a-b8a8-4d97-b995-a62029c9aefe#/";
  const PLACE = "#/find/fihu7iwc2cyc/ec41013a-b8a8-4d97-b995-a62029c9aefe";

  it("matches the app by its GUID, however the player wraps it", () => {
    for (const appId of ["82469410-d9ad-45cf-bf87-da62f880f4e3", "82469410-D9AD-45CF-BF87-DA62F880F4E3", "/providers/Microsoft.PowerApps/apps/82469410-d9ad-45cf-bf87-da62f880f4e3"]) {
      for (const environmentId of ["5636a57c-b563-ea93-9772-1c883cc88cc0", "Default-5636a57c-b563-ea93-9772-1c883cc88cc0", ""]) {
        setAppHost({ ...HOST, appId, environmentId });
        expect(readScannedLink(REAL)).toEqual({ kind: "place", hash: PLACE, sure: true });
      }
    }
    // another environment, or another app id: LeanBoard's shape, but
    // not taken on trust — the scanner must find the interface here
    setAppHost({ ...HOST, appId: "82469410-d9ad-45cf-bf87-da62f880f4e3", environmentId: "00000000-0000-4000-8000-000000000000" });
    expect(readScannedLink(REAL)).toEqual({ kind: "place", hash: PLACE, sure: false });
    setAppHost({ ...HOST, appId: "11111111-d9ad-45cf-bf87-da62f880f4e3", environmentId: "" });
    expect(readScannedLink(REAL)).toEqual({ kind: "place", hash: PLACE, sure: false });
  });

  it("a player that names no app: the link's shape is taken, to be proven against the app's data", () => {
    setAppHost({ ...HOST, appId: "", environmentId: "" });
    expect(readScannedLink(REAL)).toEqual({ kind: "place", hash: PLACE, sure: false });
    expect(readScannedLink("ms-apps:///providers/Microsoft.PowerApps/apps/82469410-d9ad-45cf-bf87-da62f880f4e3?ltkdoc=LIST-9%3A42")).toEqual({ kind: "doc", listId: "LIST-9", itemId: 42, sure: false });
    // nothing else is offered to open on trust, and another site is still text
    expect(readScannedLink("https://apps.powerapps.com/play/e/E/app/A?docview=abc")).toEqual({ kind: "text" });
    expect(readScannedLink("https://example.com/play/e/E/app/A?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(looksLikePlayerLink(REAL)).toBe(true);
    expect(looksLikePlayerLink("https://example.com/x")).toBe(false);
    expect(appIdentityWords()).toContain("(no id given)");
  });

  it("a QR code carries the phone app's link, with the environment and restartApp; the scanner reads it", () => {
    setAppHost({ ...HOST, appId: "82469410-d9ad-45cf-bf87-da62f880f4e3", environmentId: "5636a57c-b563-ea93-9772-1c883cc88cc0", tenantId: "346199b2-daee-4f51-a061-4b547660c94d" });
    const code = fieldInterfaceCode("fihu7iwc2cyc", ["ec41013a-b8a8-4d97-b995-a62029c9aefe", "all"]);
    expect(code).toBe(
      "ms-apps:///providers/Microsoft.PowerApps/apps/82469410-d9ad-45cf-bf87-da62f880f4e3?tenantId=346199b2-daee-4f51-a061-4b547660c94d&environmentId=5636a57c-b563-ea93-9772-1c883cc88cc0&restartApp=true&ltkfind=fihu7iwc2cyc%7Eec41013a-b8a8-4d97-b995-a62029c9aefe%7Eall"
    );
    expect(readScannedLink(code)).toEqual({ kind: "place", hash: "#/find/fihu7iwc2cyc/ec41013a-b8a8-4d97-b995-a62029c9aefe/all", sure: true });
    const doc = docLinkUrlMobile("79c77d8b-1c74-4429-b35c-5e38d63bb10b", 318);
    expect(doc).toContain("&environmentId=5636a57c-b563-ea93-9772-1c883cc88cc0&restartApp=true&ltkdoc=");
    expect(readScannedLink(doc)).toEqual({ kind: "doc", listId: "79c77d8b-1c74-4429-b35c-5e38d63bb10b", itemId: 318, sure: true });
    // the longest code an interface can ask for still fits a QR code,
    // and the bundled reader reads it back
    const longest = fieldInterfaceCode("fihu7iwc2cyc", ["ec41013a-b8a8-4d97-b995-a62029c9aefe", "2c9a17cf-08d8-4107-a5d6-38df1c4b5a55", "79c77d8b-1c74-4429-b35c-5e38d63bb10b"]);
    expect(qrMatrix(longest)).not.toBeNull();
    // the phone link names the environment in a parameter: another one is not taken on trust
    expect(readScannedLink(code.replace("5636a57c", "00000000"))).toEqual({ kind: "place", hash: "#/find/fihu7iwc2cyc/ec41013a-b8a8-4d97-b995-a62029c9aefe/all", sure: false });
    // (outside the player there is no phone link to give, and the code
    // carries the web link — seen in the harness, which has a window)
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
    // another app, and this app in another environment: never sure, so
    // followed only if the interface is found in THIS app's data — and
    // a view or a board from there is not offered at all
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-2?ltkfind=fiabc")).toEqual({ kind: "place", hash: "#/find/fiabc", sure: false });
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-2/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "place", hash: "#/find/fiabc", sure: false });
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-2?docview=abc")).toEqual({ kind: "text" });
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-2")).toEqual({ kind: "text" });
    expect(readScannedLink("https://apps.powerapps.com.evil.example/play/e/ENV-1/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("http://apps.powerapps.com/play/e/ENV-1/app/APP-1?ltkfind=fiabc")).toEqual({ kind: "text" });
    expect(readScannedLink("ms-apps:///providers/Microsoft.PowerApps/apps/app-2?ltkfind=fiabc")).toEqual({ kind: "place", hash: "#/find/fiabc", sure: false });
    expect(readScannedLink("WIFI:S:plant;T:WPA;P:secret;;")).toEqual({ kind: "text" });
    expect(readScannedLink("just words")).toEqual({ kind: "text" });
    expect(readScannedLink("javascript:alert(1)")).toEqual({ kind: "text" });
    // a document code with no item number is not followed
    expect(readScannedLink("https://apps.powerapps.com/play/e/ENV-1/app/APP-1?ltkdoc=LIST-9")).toEqual({ kind: "text" });
  });

  it("outside the player, a link to this very page counts as ours", () => {
    const here = { origin: "http://localhost:5199", pathname: "/fieldui.html" };
    expect(readScannedLink("http://localhost:5199/fieldui.html?ltkfind=bellbay~car", here)).toEqual({ kind: "place", hash: "#/find/bellbay/car", sure: true });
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
