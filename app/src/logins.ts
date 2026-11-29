// The login SharePoint knows a person by (issue review 2026-11-29, O4).
//
// The app writes people into SharePoint — an owner, approvers, the
// editors of a revision, a seat in the editors group — by a claims
// login built from the address it holds: `i:0#.f|membership|<address>`.
// The address it holds is the person's MAIL address. SharePoint's
// login is their SIGN-IN name. For most people the two are the same;
// for a person whose mail address differs, that login names nobody and
// the write is refused, or lands on no one.
//
// So: what is known of a person's sign-in name is kept here, and the
// ONE place every such write passes through (`docs/sp.ts`) turns each
// claim's address into the sign-in name before it is sent. Builders go
// on writing claims by address; they need not know.
//
// Pure but for its own small state. The directory is asked elsewhere.

import { asMine, isMe } from "./identity";

const low = (s: string | null | undefined): string => (s ?? "").trim().toLowerCase();

export const CLAIM_PREFIX = "i:0#.f|membership|";

/** address → sign-in name ("" = the directory was asked and knows
 *  nobody by it, so the address goes as it is and is not asked again). */
const known = new Map<string, string>();

/** A person's sign-in name, learnt from the directory — by a search
 *  in a people picker, or by a lookup made for a write. */
export function noteLogin(address: string | null | undefined, signInName: string | null | undefined): void {
  const a = low(address);
  if (a !== "") known.set(a, low(signInName));
}

/** The sign-in name to write a person by: their own for the signed-in
 *  person, the directory's where known, else the address itself. */
export function loginFor(address: string): string {
  const a = low(address);
  if (isMe(a)) return asMine(a);
  const name = known.get(a);
  return name !== undefined && name !== "" ? name : a;
}

/** The addresses that have not been asked about yet. */
export function unknownAddresses(addresses: string[]): string[] {
  return [...new Set(addresses.map(low))].filter((a) => a !== "" && !isMe(a) && !known.has(a));
}

const CLAIM = /(i:0#\.f\|membership\|)([^"'\\\s,;\]}]+)/gi;

/** Every address named by a claims login in these texts (a field
 *  value, a login name). */
export function claimAddresses(texts: string[]): string[] {
  const out: string[] = [];
  for (const t of texts) for (const m of t.matchAll(CLAIM)) out.push(low(m[2]));
  return [...new Set(out)];
}

/** The text with every claims login naming its person by sign-in name. */
export function rewriteClaims(text: string): string {
  return text.replace(CLAIM, (_all, prefix: string, address: string) => `${prefix}${loginFor(address)}`);
}

/** Tests only. */
export function resetLogins(): void {
  known.clear();
}
