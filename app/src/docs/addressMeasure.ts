// The awkward text the Settings write probe sends through every road
// that carries a name or a comment, and how its answers are judged
// (issue review 2026-12-06, issue 1). Pure: no SharePoint, no generated
// services — the probe that sends the requests is `addressProbe.ts`.
//
// The rule it holds the app to is `spAddr` (shared/sp/address.ts). The
// first run of this measure, on 2026-12-06, tried four rules and chose
// that one; what it found is in docs/issue-review-2026-12-06.md.

/** One of every character that could break an address, plus the ones
 *  that worked before and must keep working. `%2B` is deliberate: it is
 *  a percent followed by two hex digits, so anything that decodes a
 *  name twice turns it into a `+` and the read-back shows it (the older
 *  calls did exactly that). No `?` here, because SharePoint forbids one
 *  in a file name. */
export const AWKWARD = "#2 100%2B R&D + it's café";

/** The same, with the `?` a comment may hold. */
export const AWKWARD_COMMENT = `Is this ok? ${AWKWARD}`;

/** One measured road and whether the text arrived as typed. */
export interface AddressOutcome {
  road: string;
  ok: boolean;
}

/** Every outcome on one line, in the order run: "create✓ rename✓
 *  open✗". The line a person reads back. */
export function summariseOutcomes(outcomes: AddressOutcome[]): string {
  return outcomes.map((o) => `${o.road}${o.ok ? "✓" : "✗"}`).join(" ");
}

/** What to say about a name that was meant to exist. `found` is every
 *  name the folder really holds; `tag` is the word only this attempt's
 *  name starts with, so a name that arrived changed can still be
 *  attributed. */
export function nameVerdict(
  wanted: string,
  tag: string,
  found: string[]
): { ok: boolean; detail: string } {
  if (found.includes(wanted)) return { ok: true, detail: "arrived as typed" };
  // the space keeps "copy" from claiming a name that "copy-old" made
  const near = found.find((n) => n.startsWith(`${tag} `) || n === tag);
  return near !== undefined
    ? { ok: false, detail: `arrived changed, as “${near}”` }
    : { ok: false, detail: "accepted, but nothing by that name was made" };
}
