// Shared Documents views by site — the rules
// (field-interface-plan-2026-11-29.md, stage 5; Ben's four decisions of
// the walk). Pure but for one small stash at the end.
//
//  - A shared view belongs to one LeanBoard site, or to the whole
//    company (no site). A person sees their own site's and the company's.
//  - A SITE's views are managed by that site's document controllers and
//    its site admin, and by super admins.
//  - COMPANY views are managed by super admins ONLY.
//  - The list's order is the admin's own: a view's place among its own
//    site's views is its place in the one stored list.
//  - Names are unique within a site, not across sites.

import type { DocView, SharedView } from "./views";

const low = (s: string): string => s.trim().toLowerCase();
const sameSite = (a: string, b: string): boolean => low(a) === low(b);
const is = (v: SharedView, site: string, name: string): boolean => sameSite(v.site, site) && v.name === name;

export interface ViewsPerson {
  role: string;
  /** The site on the person's LeanBoard row; "" = none. */
  site: string;
  isController: boolean;
}

/** The shared views a person is offered, in the stored order. */
export function viewsFor(all: SharedView[], site: string): { site: SharedView[]; company: SharedView[] } {
  return { site: site.trim() === "" ? [] : all.filter((v) => v.site !== "" && sameSite(v.site, site)), company: all.filter((v) => v.site === "") };
}

/** May this person save, update, rename, reorder or delete the shared
 *  views of `site` ("" = the company's)? */
export function mayManageShared(who: ViewsPerson, site: string): boolean {
  if (who.role === "superadmin") return true;
  if (site.trim() === "" || who.site.trim() === "") return false;
  return sameSite(site, who.site) && (who.role === "siteadmin" || who.isController);
}

/** Where a person may SAVE a shared view: a super admin, any site or
 *  the company ("" last); a site's controller or admin, their own site;
 *  anyone else — a controller with no site among them — nowhere. */
export function saveTargets(who: ViewsPerson, sites: string[]): string[] {
  if (who.role === "superadmin") return [...new Set([...sites.filter((s) => s.trim() !== ""), ""])];
  return who.site.trim() !== "" && (who.role === "siteadmin" || who.isController) ? [who.site.trim()] : [];
}

/** Save a view for a site: over the one of that name there, in its
 *  place; a new one goes last among that site's. */
export function withSaved(all: SharedView[], site: string, view: DocView): SharedView[] {
  const next: SharedView = { ...view, site: site.trim() };
  if (all.some((v) => is(v, site, view.name))) return all.map((v) => (is(v, site, view.name) ? next : v));
  // after the site's last view, so the groups stay together in the list
  let last = -1;
  all.forEach((v, i) => {
    if (sameSite(v.site, site)) last = i;
  });
  return last < 0 ? [...all, next] : [...all.slice(0, last + 1), next, ...all.slice(last + 1)];
}

export function withRemoved(all: SharedView[], site: string, name: string): SharedView[] {
  return all.filter((v) => !is(v, site, name));
}

/** null = the site already has a view of the new name: never overwrite. */
export function withRenamed(all: SharedView[], site: string, from: string, to: string): SharedView[] | null {
  const name = to.trim();
  if (name === "" || name === from) return all;
  if (all.some((v) => is(v, site, name))) return null;
  return all.map((v) => (is(v, site, from) ? { ...v, name } : v));
}

/** Move a view to another site (or the company), last among its views,
 *  optionally under a new name. null = that name is taken there. */
export function withMoved(all: SharedView[], site: string, name: string, toSite: string, newName = ""): SharedView[] | null {
  const view = all.find((v) => is(v, site, name));
  if (!view || sameSite(site, toSite)) return all;
  const as = newName.trim() !== "" ? newName.trim() : name;
  if (all.some((v) => is(v, toSite, as))) return null;
  return withSaved(withRemoved(all, site, name), toSite, { ...view, name: as });
}

/** One place up or down among its own site's views. */
export function withOrder(all: SharedView[], site: string, name: string, dir: -1 | 1): SharedView[] {
  const i = all.findIndex((v) => is(v, site, name));
  if (i < 0) return all;
  let j = i + dir;
  while (j >= 0 && j < all.length && !sameSite(all[j].site, site)) j += dir;
  if (j < 0 || j >= all.length) return all;
  const out = [...all];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Whose a group of views is, for a heading. */
export function groupTitle(site: string): string {
  return site.trim() === "" ? "Company views" : `${site.trim()} views`;
}

/** Who loses a shared view when it is deleted. */
export function lossWords(site: string): string {
  return site.trim() === "" ? "Everyone loses it; the documents are untouched." : `Everyone at ${site.trim()} loses it; the documents are untouched.`;
}

// ---- which shared view to open next ---------------------------------------
// A shared view is opened by NAME, and two sites may each have one of
// the same name: the screen that asks for a view to be opened says
// whose it is, and the Documents screen reads that once as it mounts.

let nextShared: { site: string; name: string; at: number } | null = null;

export function stashSharedOpen(site: string, name: string, now = Date.now()): void {
  nextShared = { site: site.trim(), name, at: now };
}

/** The shared view about to open: its site, if `name` is the one that
 *  was asked for within the last 20 seconds; else null. Read once. */
export function takeSharedOpen(name: string, now = Date.now()): string | null {
  const s = nextShared;
  nextShared = null;
  return s !== null && s.name === name && now - s.at <= 20_000 ? s.site : null;
}
