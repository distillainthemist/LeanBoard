// A card's picture is an SVG FILE (issue review 2026-12-13, report 9).
// One CSS comment reading "phone (< 480)" made every Download SVG invalid
// and every Download PNG do nothing, from v0.85.0 to v0.104.0 — and every
// picture stored in that time unreadable by the strict reader a closed
// meeting's board uses. No test built a picture, so nothing caught it.
// There is no DOM here, so these check the TEXT: every control's CSS is
// safe once it has been through the one road into a picture, the picture
// builder takes that road, and a picture already stored is repaired on
// the way in. The browser's own parser is run in app/harness/pictures.html.

import { describe, expect, it } from "vitest";
import source from "../../../shared/export/png.ts?raw";
import { repairPictureMarkup, safeForXml, styleTextForXml } from "../../../shared/export/styleText";
import { LTK_BASE_CSS } from "../../../shared/ui/baseCss";

const styleModules = import.meta.glob<Record<string, unknown>>("../../../controls/*/styles.ts", { eager: true });
const sheets: [string, string][] = [["shared/ui/baseCss LTK_BASE_CSS", LTK_BASE_CSS]];
for (const [path, mod] of Object.entries(styleModules)) {
  for (const [name, value] of Object.entries(mod)) if (typeof value === "string" && name.endsWith("_CSS")) sheets.push([`${path.replace(/^(\.\.\/)+/, "")} ${name}`, value]);
}

describe("the style text of a picture", () => {
  it("finds every control's stylesheet", () => {
    // 27 controls carry one today; a new control is picked up by the glob
    expect(sheets.length).toBeGreaterThanOrEqual(28);
  });

  it.each(sheets)("%s is safe inside an SVG file once made safe", (_name, css) => {
    expect(safeForXml(styleTextForXml(css))).toBe(true);
  });

  it("makes `<` and a bare `&` safe, and leaves the rest alone", () => {
    expect(styleTextForXml("/* phone (< 480) */ a > b { content: 'x & y'; }")).toBe("/* phone (&lt; 480) */ a > b { content: 'x &amp; y'; }");
  });

  it("is safe to apply twice", () => {
    const once = styleTextForXml("a { content: '< & &amp; &#38; &#x26;'; }");
    expect(styleTextForXml(once)).toBe(once);
    expect(once).toBe("a { content: '&lt; &amp; &amp; &#38; &#x26;'; }");
  });

  it("knows unsafe text when it sees it", () => {
    expect(safeForXml("phone (< 480)")).toBe(false);
    expect(safeForXml("x & y")).toBe(false);
    expect(safeForXml("x &amp; y > z")).toBe(true);
  });
});

describe("the picture builder", () => {
  it("puts CSS into a picture through the one safe road, never raw", () => {
    expect(source).toContain("`<style>${styleTextForXml(css)}</style>`");
    expect(source).not.toContain("`<style>${css}</style>`");
  });

  it("tells the page when a PNG cannot be drawn", () => {
    expect(source).toContain("img.onerror = () => pictureFailed()");
    expect(source).toContain('PICTURE_FAILED_EVENT = "ltk-picture-failed"');
  });
});

describe("a picture stored before the fix", () => {
  const stored =
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><style>/* phone (< 480) */ a{b:c}</style>' +
    '<rect width="100%" height="100%" fill="#fff"/><foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><style>.x{}</style><b>a &amp; b</b></div></foreignObject></svg>';

  it("has its own style text made safe, and nothing else touched", () => {
    const repaired = repairPictureMarkup(stored);
    expect(repaired).toContain("<style>/* phone (&lt; 480) */ a{b:c}</style>");
    // the card's markup after it is as it was
    expect(repaired.slice(repaired.indexOf("<rect"))).toBe(stored.slice(stored.indexOf("<rect")));
  });

  it("leaves a picture that is already safe exactly as it is", () => {
    const safe = repairPictureMarkup(stored);
    expect(repairPictureMarkup(safe)).toBe(safe);
  });

  it("leaves a picture with no style element alone", () => {
    const vector = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>';
    expect(repairPictureMarkup(vector)).toBe(vector);
  });
});
