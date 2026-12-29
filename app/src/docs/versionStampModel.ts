// The number and the words a document carries inside itself (Ben,
// 2026-12-30; the walk is in docs/backlog.md). SharePoint's own version
// number cannot be shown by a Word quick part, so each version the app
// makes writes it to a column, "DMS Version", and the file's name to
// Title, BEFORE the check-in. Pure: what is written, and whether what
// stands there is right.

/** A single line of text holds this many characters. */
export const STAMP_MAX = 255;

/** The number a check-in will record. `held` is the file's number as
 *  SharePoint reads it WHILE IT IS CHECKED OUT, which already counts the
 *  check-out: a file at 3.1 reads 3.2 in the hands of its holder, and a
 *  minor check-in then records 3.2 (the write probe measures it, "The
 *  number under a check-out"). With minor versions on, X.0 cannot be such
 *  a number, so it is read as the version before the check-out. A major
 *  comes out right either way. `minors` = the library keeps minor
 *  versions. "" = the number cannot be read. */
export function nextVersion(held: string, minors: boolean, major: boolean): string {
  const m = /^\s*(\d+)\.(\d+)\s*$/.exec(held);
  if (m === null) return "";
  const x = Number(m[1]);
  const y = Number(m[2]);
  if (!minors) return `${y === 0 ? Math.max(x, 1) : x + 1}.0`;
  if (major) return `${x + 1}.0`;
  return `${x}.${y === 0 ? 1 : y}`;
}

/** "3.1 (Annual review)", or "3.1" where nobody typed anything. One
 *  line, cut to what the column holds. */
export function stampText(version: string, words: string): string {
  const w = words.replace(/\s+/g, " ").trim();
  if (version === "" || w === "") return version;
  const room = STAMP_MAX - version.length - 3;
  return `${version} (${w.length <= room ? w : `${w.slice(0, room - 1).trimEnd()}…`})`;
}

/** The Title of a file: its name without the extension, always. */
export function titleOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return (dot > 0 ? fileName.slice(0, dot) : fileName).trim().slice(0, STAMP_MAX);
}

/** The words of a comment box that opens with words of the app's own:
 *  left as they were, nobody typed anything. */
export function typedWords(text: string, prefilled: string): string {
  const t = text.trim();
  return t === prefilled.trim() ? "" : t;
}

/** Does the stamp disagree with the version the document is at? One
 *  never stamped does not: it gets its stamp at its next version. */
export function stampDiffers(stamp: string, version: string): boolean {
  const s = stamp.trim();
  const v = version.trim();
  if (s === "" || !/^\d+\.\d+$/.test(v)) return false;
  return (/^(\d+\.\d+)(?=$|\s|\()/.exec(s)?.[1] ?? "") !== v;
}
