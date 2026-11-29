// The camera test's words (cameraProbe.ts, field-interface plan stage 0):
// what it tells a person, and who it says refused.

import { describe, expect, it } from "vitest";
import { emptyFacts, probeSummary, refusalWords } from "../cameraProbe";

const facts = (over: Partial<ReturnType<typeof emptyFacts>> = {}) => ({ ...emptyFacts(), secure: true, framed: true, hasApi: true, ...over });

describe("who refused the camera", () => {
  it("names the frame when its policy blocks the camera", () => {
    expect(refusalWords(facts({ outcome: "refused", policy: "blocked", errorName: "NotAllowedError" }))).toContain("does not hand the camera");
  });

  it("names the device's own setting when the browser remembers a no", () => {
    expect(refusalWords(facts({ outcome: "refused", permission: "denied", errorName: "NotAllowedError" }))).toContain("browser's settings");
  });

  it("says it cannot tell the two apart when the browser will not say", () => {
    const w = refusalWords(facts({ outcome: "refused", errorName: "NotAllowedError" }));
    expect(w).toContain("declined");
    expect(w).toContain("frame");
  });

  it("knows a device with no camera, and one whose camera is busy", () => {
    expect(refusalWords(facts({ errorName: "NotFoundError" }))).toBe("No camera was found on this device.");
    expect(refusalWords(facts({ errorName: "NotReadableError" }))).toContain("in use");
  });

  it("puts an insecure page and a missing API first", () => {
    expect(refusalWords(facts({ secure: false, policy: "blocked" }))).toContain("secure connection");
    expect(refusalWords(facts({ hasApi: false }))).toContain("no camera at all");
  });
});

describe("the result a person reads and pastes back", () => {
  it("leads with the two answers the plan waits on", () => {
    const lines = probeSummary(facts({ outcome: "ok", cameraLabel: "Back camera", reader: "qr", decoded: true, device: "Pixel" }));
    expect(lines[0]).toBe("CAMERA: ALLOWED (Back camera).");
    expect(lines[1]).toBe("READS QR CODES BY ITSELF: YES, and it read one just now.");
    expect(lines[3]).toBe("Device: Pixel");
  });

  it("asks for a code when the reader has not read one yet", () => {
    expect(probeSummary(facts({ outcome: "ok", reader: "qr" }))[1]).toContain("Point it at any QR code");
  });

  it("says LeanBoard's own reader is used where the device has none", () => {
    expect(probeSummary(facts({ outcome: "ok", reader: "none" }))[1]).toBe("READS QR CODES BY ITSELF: NO. LeanBoard's own reader is used on this device.");
    expect(probeSummary(facts({ outcome: "ok", reader: "no qr" }))[1]).toContain("not for QR codes");
  });

  it("says refused with the reason, and keeps the detail for the record", () => {
    const lines = probeSummary(facts({ outcome: "refused", policy: "blocked", errorName: "NotAllowedError", errorMessage: "Permission denied" }));
    expect(lines[0].startsWith("CAMERA: REFUSED.")).toBe(true);
    expect(lines[2]).toContain("frame policy blocked");
    expect(lines[2]).toContain("NotAllowedError: Permission denied");
  });

  it("says so before it has been run", () => {
    expect(probeSummary(emptyFacts())[0]).toBe("CAMERA: not tested yet.");
  });
});
