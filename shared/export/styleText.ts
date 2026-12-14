// A picture's style text, made safe for an SVG file (issue review
// 2026-12-13, report 9). Pure: no DOM, so the tests can run it.
//
// A card's picture is an SVG file that carries the card's CSS in a
// <style> element. An SVG file is XML: a `<` in that text starts a tag
// and a bare `&` starts an entity. One CSS comment reading "phone
// (< 480)" made every card's Download SVG invalid and every Download PNG
// do nothing, from v0.85.0 to v0.104.0, and every picture STORED in
// that time unreadable by the strict reader a closed meeting's board
// and the card chooser use. So:
//   - `styleTextForXml` is the ONLY way CSS goes into a picture, and
//   - `repairPictureMarkup` makes an already-stored picture readable,
//     on the way in. Nothing stored is rewritten.

/** An `&` that is already the start of a character reference. */
const ENTITY = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g;

/** CSS as the text of an SVG <style> element: `&` then `<` made safe.
 *  Safe to apply twice (text already escaped is left as it is). */
export function styleTextForXml(css: string): string {
  return css.replace(ENTITY, "&amp;").replace(/</g, "&lt;");
}

/** Is this text safe inside an XML element — no raw `<`, no bare `&`? */
export function safeForXml(text: string): boolean {
  if (text.includes("<")) return false;
  ENTITY.lastIndex = 0;
  return !ENTITY.test(text);
}

/** A stored picture with the text of its FIRST <style> element made
 *  safe — the one the picture builder writes, ahead of the card's own
 *  markup. A picture with no such element is returned as it is. */
export function repairPictureMarkup(markup: string): string {
  const open = markup.indexOf("<style>");
  if (open < 0) return markup;
  const from = open + "<style>".length;
  const close = markup.indexOf("</style>", from);
  if (close < 0) return markup;
  return markup.slice(0, from) + styleTextForXml(markup.slice(from, close)) + markup.slice(close);
}
