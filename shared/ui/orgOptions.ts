// An organisation chosen from a list (Ben, 2026-12-30: "it gives an
// unordered list when wanting to choose a different org"). The list was in
// the organisation's order, but an area led with its own name, so nobody
// could see it. Not searched, it is the TREE, whole, each indented under
// what it is in; searched, each match says its whole path. Pure.

import type { TypeAheadOption } from "./typeAhead";

export interface OrgChoice {
  /** Its names, the widest first: site, department, area, team. */
  path: string[];
  run: () => void;
}

export const orgPath = (path: readonly string[]): string => path.join(" › ");

/** What the box offers for `ql`, what is typed in lower case; "" = the
 *  tree. The list's order is the caller's, parents before what is in them. */
export function orgOptions(list: readonly OrgChoice[], ql: string): TypeAheadOption[] {
  const words = ql.split(/[\s›]+/).filter((w) => w !== "");
  const last = (c: OrgChoice): string => c.path[c.path.length - 1];
  if (words.length === 0) return list.map((c) => ({ label: last(c), indent: c.path.length - 1, run: c.run }));
  return list
    .filter((c) => words.every((w) => orgPath(c.path).toLowerCase().includes(w)))
    .map((c) => ({ label: last(c), ...(c.path.length > 1 ? { sub: orgPath(c.path) } : {}), run: c.run }));
}

/** Alphabetical, level by level, so that what is in a department follows it. */
export function byPath(a: readonly string[], b: readonly string[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = a[i].localeCompare(b[i]);
    if (d !== 0) return d;
  }
  return a.length - b.length;
}
