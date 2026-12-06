// THE rule for text that goes into the ADDRESS of a SharePoint request
// (issue review 2026-12-06, issue 1).
//
// A name, a path or a search word was written into the address with
// only its apostrophes doubled. A `#` ends an address and a `?` starts
// its query, so SharePoint received half an instruction: a document
// named "… #2.docx" could not be checked out, and an approval whose
// reason held a `#` failed. Twelve places did it.
//
// The rule, measured through the connector on 2026-12-06 (the Settings
// write probe, docs/addressProbe.ts): double the apostrophes, as
// SharePoint's own quoting wants, then convert every character that
// means something in an address to its code. A name holding # % & + an
// apostrophe, an accent and a space arrived exactly as typed.
//
// What the rule does NOT cover, each measured the same day:
//   - a COMMENT never goes in an address at all. SharePoint refuses a
//     `?` in an address however it is coded, so a comment travels in
//     the BODY of the request (checkInFile, approveFile).
//   - the older calls (Files/add, copyto, folders/add) decode a name a
//     second time, so "100%2B" arrived as "100+". The app uses the
//     newer calls (…/AddUsingPath, CopyFileByPath in the body).
//
// `app/tools/address-gate.mjs` refuses text placed between quotes in a
// SharePoint address any other way.

/** Text made safe between the quotes of a SharePoint address:
 *  `GetFileByServerRelativePath(decodedUrl='${spAddr(url)}')`. */
export function spAddr(value: string): string {
  return encodeURIComponent(value.replace(/'/g, "''"));
}
