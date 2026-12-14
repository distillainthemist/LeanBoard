// The browser's own parser over every control's picture (issue review
// 2026-12-13, report 9). vitest has no DOM, so the unit test checks the
// style TEXT; this page builds a real picture with each control's
// stylesheet and reads it the three ways the app does: as an SVG file
// (Download SVG), as an image (Download PNG), and through the tiles'
// strict sanitiser (a closed meeting's board, the card chooser). It also
// reads a picture as it was STORED before the fix, which must come back
// through the repair.
import { htmlToSvg } from "../../shared/export/png";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { sanitizeSvg } from "../../controls/BoardGrid/types";

const modules = import.meta.glob<Record<string, unknown>>("../../controls/*/styles.ts", { eager: true });
const sheets: [string, string][] = [["(base only)", ""]];
for (const [path, mod] of Object.entries(modules)) {
  for (const [name, value] of Object.entries(mod)) if (typeof value === "string" && name.endsWith("_CSS")) sheets.push([`${path.split("/").slice(-2, -1)[0]} ${name}`, value]);
}

const stage = document.getElementById("stage") as HTMLElement;
const out = document.getElementById("out") as HTMLTableElement;
const cell = (row: HTMLTableRowElement, text: string, ok?: boolean) => {
  const td = row.insertCell();
  td.textContent = text;
  td.style.cssText = `padding:3px 10px;border-bottom:1px solid #eee;${ok === undefined ? "" : ok ? "color:#1a7f37" : "color:#c0392b;font-weight:600"}`;
};
const head = out.insertRow();
for (const h of ["Stylesheet", "Reads as an SVG file", "Loads as an image", "Tile sanitiser", "Stored before the fix, repaired", "Screen-only left out"]) cell(head, h);

const xmlOk = (markup: string): boolean => new DOMParser().parseFromString(markup, "image/svg+xml").getElementsByTagName("parsererror").length === 0;
const imageOk = (markup: string): Promise<boolean> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
  });

const results: Record<string, boolean[]> = {};
(async () => {
  for (const [name, css] of sheets) {
    let markup = "";
    htmlToSvg(stage, LTK_BASE_CSS + css, "#ffffff", (s) => (markup = s));
    // the same picture as v0.85.0–v0.104.0 stored it: its style text raw
    const from = markup.indexOf("<style>") + 7;
    const to = markup.indexOf("</style>", from);
    const before = markup.slice(0, from) + LTK_BASE_CSS + css + markup.slice(to);
    const row = out.insertRow();
    const r = [xmlOk(markup), await imageOk(markup), sanitizeSvg(markup) !== null, !xmlOk(before) ? sanitizeSvg(before) !== null : true, !markup.includes("SCREEN ONLY") && /<span data-ltk-picture="">PICTURE ONLY/.test(markup)];
    results[name] = r;
    cell(row, name);
    for (const ok of r) cell(row, ok ? "yes" : "NO", ok);
  }
  const all = Object.values(results).every((r) => r.every(Boolean));
  (window as unknown as { pictures: unknown }).pictures = { sheets: sheets.length, all, failed: Object.entries(results).filter(([, r]) => !r.every(Boolean)).map(([n]) => n) };
  const done = out.insertRow();
  cell(done, all ? `All ${sheets.length} pass` : "FAILURES ABOVE", all);
})();
