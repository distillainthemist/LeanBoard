// The org drill-down's rows — ONE builder for the Priorities header and
// the Improvement header (issue review 2026-12-13, report 6). The menu
// was written out twice, one column: Switch, then Descend, then "Browse
// all…". Descending is the common move, and at a site with eighteen
// siblings it sat below the fold. Now Descend and Switch are two columns
// side by side (the shared menu's `columns`), Descend first; where only
// one of the lists exists the menu is one column, as before. Pure: the
// caller supplies the rows.

import type { MenuEntry } from "./menu";

export interface OrgMenuOpts<O> {
  /** "site", "department"… — the Switch column's heading names it. */
  level: string;
  /** The current org's siblings, itself included. */
  sibs: O[];
  /** Its children. */
  kids: O[];
  isHere: (o: O) => boolean;
  /** One org's row; `here` = it is the org in view. */
  row: (o: O, here: boolean) => MenuEntry;
  /** "Browse all…": the tree picker, for far jumps. */
  browse: () => void;
}

export function orgMenuEntries<O>(o: OrgMenuOpts<O>): MenuEntry[] {
  const descend: MenuEntry[] = o.kids.length > 0 ? [{ heading: "Descend" }, ...o.kids.map((k) => o.row(k, false))] : [];
  // a lone org has nobody to switch to
  const sw: MenuEntry[] = o.sibs.length > 1 ? [{ heading: `Switch ${o.level}` }, ...o.sibs.map((s) => o.row(s, o.isHere(s)))] : [];
  const columns = [descend, sw].filter((c) => c.length > 0);
  return [...(columns.length > 1 ? [{ columns }] : (columns[0] ?? [])), { label: "Browse all…", cls: "app-cp-orgmenu-browse", run: o.browse }];
}
