// What a Word file SAYS: the words of its body, paragraph by paragraph,
// read from the .docx itself (Ben, 2026-12-30, moving documents to new
// templates). No library: a .docx is a zip of XML and the app already
// reads zips (shared/export/xlsx.ts). Pure but for the inflate given.

import { Inflate, readZip, xmlUnescape } from "../../../shared/export/xlsx";
import type { DocWords } from "./wordingCheck";

/** The body's paragraphs, empty ones left out. Deleted text (tracked
 *  changes) and field codes are not words and are not read. */
export function paragraphsOf(documentXml: string): string[] {
  return documentXml
    .split(/<\/w:p>/)
    .map((p) =>
      [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(?:tab|br|cr)(?:\s[^>]*)?\/>/g)]
        .map((m) => (m[1] === undefined ? " " : xmlUnescape(m[1])))
        .join("")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((p) => p !== "");
}

/** A text box is written twice, for new readers and for old ones; only
 *  the first is read. */
const once = (xml: string): string => xml.replace(/<mc:Fallback(?:\s[^>]*)?>[\s\S]*?<\/mc:Fallback>/g, "");

/** What a wording comparison looks at: the body and its foot- and
 *  endnotes, the tables, the pictures. */
export function wordsOf(read: DocxRead): DocWords {
  const body = once(read.parts.get("word/document.xml") ?? "");
  const notes = ["word/footnotes.xml", "word/endnotes.xml"].flatMap((n) => paragraphsOf(once(read.parts.get(n) ?? "")));
  const count = (re: RegExp) => (body.match(re) ?? []).length;
  return {
    paragraphs: [...paragraphsOf(body), ...notes],
    tables: count(/<w:tbl[\s/>]/g),
    pictures: count(/<(?:w:drawing|w:pict)[\s/>]/g),
    tracked: /<w:(?:ins|del|moveFrom|moveTo)\s/.test(body),
  };
}

export interface DocxRead {
  paragraphs: string[];
  /** Every XML part's text, for a look at what SharePoint wrote inside. */
  parts: Map<string, string>;
}

/** The library columns a Word file carries values for, inside itself:
 *  what SharePoint may take over the document's own. A term is kept there
 *  under a hidden column's name, so terms are only counted. */
export function valuesInside(parts: Map<string, string>, internals: string[]): { columns: string[]; terms: number } {
  const props = [...parts.values()].filter((x) => /[<:]documentManagement[\s>]/.test(x)).join("");
  const columns = internals.filter((n) => {
    const m = new RegExp(`<(?:\\w+:)?${n.replace(/[^\w.-]/g, "")}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${n.replace(/[^\w.-]/g, "")}>`).exec(props);
    return m !== null && m[1].replace(/<[^>]*>/g, "").trim() !== "";
  });
  return { columns, terms: [...props.matchAll(/<(?:\w+:)?TermId(?:\s[^>]*)?>[^<\s]/g)].length };
}

export async function readDocx(bytes: Uint8Array, inflate: Inflate): Promise<DocxRead> {
  const dec = new TextDecoder();
  const parts = new Map<string, string>();
  for (const [name, data] of await readZip(bytes, inflate)) if (/\.(xml|rels)$/i.test(name)) parts.set(name, dec.decode(data));
  const body = parts.get("word/document.xml");
  if (body === undefined) throw new Error("This is not a Word document: it has no body.");
  return { paragraphs: paragraphsOf(body), parts };
}
