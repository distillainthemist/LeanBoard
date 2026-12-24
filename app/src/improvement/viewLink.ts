// An Improvement view as a link (issue review 2026-12-24, issue 12; Ben,
// "Option 1": as Priorities has). The organisation in scope and the nine
// parts of the tab's view (`ImprovementView`, sessionView.ts), carried
// as compact JSON on the player URL (`impview=`). Hosted, the address
// bar does not follow the filters, so the browser's own bookmark saved
// nothing. Tolerant decode: a mangled link opens the plain tab.
//
// PURE. The link is held and built by `links.ts`, like every launch link.

import type { ImprovementView } from "../sessionView";

export interface ImprovementViewLink {
  /** The org key in scope; "" = the opener's own. */
  org: string;
  view: ImprovementView;
}

/** The tab as it opens with nothing remembered. */
export const PLAIN_IMPROVEMENT_VIEW: ImprovementView = { period: "", pdca: "", status: "active", flagOnly: false, method: "", teamScope: "", process: "", viewMode: "list", search: "" };

/** Only what differs from the plain tab travels: a short link. */
export function encodeImprovementView(org: string, v: ImprovementView): string {
  const o: Record<string, unknown> = {};
  if (org !== "") o.o = org;
  if (v.period !== "") o.p = v.period;
  if (v.pdca !== "") o.c = v.pdca;
  if (v.status !== "active") o.s = v.status;
  if (v.flagOnly) o.f = 1;
  if (v.method !== "") o.m = v.method;
  if (v.teamScope !== "") o.t = v.teamScope;
  if (v.process !== "") o.n = v.process;
  if (v.viewMode !== "list") o.v = v.viewMode;
  if (v.search.trim() !== "") o.q = v.search.trim();
  return JSON.stringify(o);
}

const str = (x: unknown, max = 200): string => (typeof x === "string" ? x.trim().slice(0, max) : "");
const oneOf = <T extends string>(x: unknown, allowed: readonly T[], otherwise: T): T => (allowed.includes(str(x) as T) ? (str(x) as T) : otherwise);

/** The link read back; null when there is none or it cannot be read.
 *  A part that is not one of the tab's own values is the plain tab's. */
export function decodeImprovementView(raw: string): ImprovementViewLink | null {
  const t = (raw ?? "").trim();
  if (t === "") return null;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    return {
      org: str(o.o, 400),
      view: {
        period: str(o.p, 40),
        pdca: oneOf(o.c, ["plan", "do", "check", "act"] as const, "" as never),
        status: oneOf(o.s, ["active", "completed", "archived", "all"] as const, "active"),
        flagOnly: o.f === 1 || o.f === true,
        method: str(o.m, 80),
        teamScope: str(o.t, 400),
        process: str(o.n, 80),
        viewMode: oneOf(o.v, ["list", "tiles", "gantt"] as const, "list"),
        search: str(o.q, 120),
      },
    };
  } catch {
    return null;
  }
}

/** A link's view made safe for the person who opened it: a method the
 *  site no longer offers, or a process that is not in the tree, would
 *  filter everything away with no pill lit to say why. */
export function fitImprovementView(v: ImprovementView, offer: { methods: string[]; hasProcess: (id: string) => boolean }): ImprovementView {
  return { ...v, method: v.method !== "" && !offer.methods.includes(v.method) ? "" : v.method, process: v.process !== "" && !offer.hasProcess(v.process) ? "" : v.process };
}
