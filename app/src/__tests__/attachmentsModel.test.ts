// Attachment captions and the image viewer (programme E2, 2026-11-25).

import { describe, expect, it } from "vitest";

describe("captions and previews (programme E2, 2026-11-25)", () => {
  it("an image a browser can draw opens in the viewer; everything else downloads", async () => {
    const { previewable } = await import("../attachments/model");
    for (const name of ["a.jpg", "b.JPEG", "c.png", "d.gif", "e.webp"]) expect(previewable({ kind: "file", fileName: name })).toBe(true);
    for (const name of ["f.pdf", "g.heic", "h.docx", "noext", "i.svg"]) expect(previewable({ kind: "file", fileName: name })).toBe(false);
    // a link is never a picture, whatever its address ends in
    expect(previewable({ kind: "link", fileName: "x.png" })).toBe(false);
  });
  it("a caption is trimmed to its column", async () => {
    const { cleanCaption, MAX_CAPTION } = await import("../attachments/model");
    expect(cleanCaption("  Before photo  ")).toBe("Before photo");
    expect(cleanCaption("")).toBe("");
    expect(cleanCaption("x".repeat(MAX_CAPTION + 50))).toHaveLength(MAX_CAPTION);
  });
});

describe("an attachment's parent (2026-12-13, report 1)", () => {
  it("a priority is a parent of its own kind", async () => {
    const { parentKindOf } = await import("../attachments/model");
    expect(parentKindOf("priority")).toBe("priority");
    expect(parentKindOf("action")).toBe("action");
    expect(parentKindOf("docapproval")).toBe("docapproval");
    expect(parentKindOf("initiative")).toBe("initiative");
  });

  it("a kind this build does not know reads as an initiative's, as it always has", async () => {
    const { parentKindOf } = await import("../attachments/model");
    expect(parentKindOf("something-later")).toBe("initiative");
    expect(parentKindOf("")).toBe("initiative");
    expect(parentKindOf(null)).toBe("initiative");
  });

  it("whoever may edit the priority removes any; anyone else only their own", async () => {
    const { mayRemoveAttachment } = await import("../attachments/model");
    expect(mayRemoveAttachment({ byId: "u2" }, { whoId: "u1", managesParent: true })).toBe(true);
    expect(mayRemoveAttachment({ byId: "u2" }, { whoId: "u1", managesParent: false })).toBe(false);
    expect(mayRemoveAttachment({ byId: "u1" }, { whoId: "u1", managesParent: false })).toBe(true);
  });
});
