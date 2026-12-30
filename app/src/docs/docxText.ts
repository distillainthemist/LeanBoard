// What a Word file SAYS: the words of its body, paragraph by paragraph,
// read from the .docx itself (Ben, 2026-12-30, moving documents to new
// templates). No library: a .docx is a zip of XML and the app already
// reads zips (shared/export/xlsx.ts). Pure but for the inflate given.

import { Inflate, readZip, xmlUnescape } from "../../../shared/export/xlsx";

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

export interface DocxRead {
  paragraphs: string[];
  /** Every XML part's text, for a look at what SharePoint wrote inside. */
  parts: Map<string, string>;
}

export async function readDocx(bytes: Uint8Array, inflate: Inflate): Promise<DocxRead> {
  const dec = new TextDecoder();
  const parts = new Map<string, string>();
  for (const [name, data] of await readZip(bytes, inflate)) if (/\.(xml|rels)$/i.test(name)) parts.set(name, dec.decode(data));
  const body = parts.get("word/document.xml");
  if (body === undefined) throw new Error("This is not a Word document: it has no body.");
  return { paragraphs: paragraphsOf(body), parts };
}
