// Help callouts, stage 3 (docs/help-callouts-plan-2026-12-17.md): the
// app's OWN words over the shipped ones, and its links. The rules, with
// no screen and no store in them, so they carry tests. Loaded with the
// engine and with the Settings editor — never from a screen.
//
// What is kept (one JSON value on the app's own row, `ben_helpwords`):
//
//   { words: { "<callout>": { title?, text?, was } },
//     links: { "": "<for every screen without its own>", "<surface>": "…" } }
//
// `was` is a mark of the SHIPPED heading and sentences the override
// replaced: when they are later corrected, the editor can say "the
// shipped words have changed since this was written".

import { seenRecord } from "./dot";
import type { HelpCallout, HelpSurface } from "./model";

export interface OwnWords {
  /** The app's own heading; absent: the shipped one. */
  title?: string;
  /** The app's own sentences; absent: the shipped ones. */
  text?: string;
  /** The mark of the shipped words this was written over. */
  was: string;
}
export interface HelpOwn {
  words: Record<string, OwnWords>;
  /** "" is the link for every screen without its own. */
  links: Record<string, string>;
}

export const NO_OWN: HelpOwn = { words: {}, links: {} };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Read what is kept, forgiving anything malformed. */
export function parseHelpOwn(json: string): HelpOwn {
  let o: unknown;
  try {
    o = JSON.parse(json || "{}");
  } catch {
    return { words: {}, links: {} };
  }
  const out: HelpOwn = { words: {}, links: {} };
  if (!isRecord(o)) return out;
  if (isRecord(o.words)) {
    for (const [id, v] of Object.entries(o.words)) {
      if (!isRecord(v)) continue;
      const title = str(v.title).trim();
      const text = str(v.text).trim();
      if (title === "" && text === "") continue;
      out.words[id] = { ...(title !== "" ? { title } : {}), ...(text !== "" ? { text } : {}), was: str(v.was) };
    }
  }
  if (isRecord(o.links)) {
    for (const [id, v] of Object.entries(o.links)) {
      const url = str(v).trim();
      if (url !== "") out.links[id] = url;
    }
  }
  return out;
}

export const helpOwnJson = (own: HelpOwn): string => JSON.stringify({ words: own.words, links: own.links });

/** A short, stable mark of a callout's shipped heading and sentences. */
export function shippedMark(c: Pick<HelpCallout, "title" | "text">): string {
  const s = `${c.title}\n${c.text}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** A heading that is read off the control itself ("{label}") stays the
 *  control's own words: it cannot be overridden (stage 3 walk, item 2). */
export const headingIsOwnLabel = (c: Pick<HelpCallout, "title">): boolean => c.title.includes("{label}");

/** A callout as it is shown: the app's own heading and sentences where
 *  it has them, the shipped ones otherwise. */
export function withOwn<T extends HelpCallout>(c: T, own: HelpOwn): T {
  const o = own.words[c.id];
  if (!o) return c;
  return { ...c, title: o.title !== undefined && !headingIsOwnLabel(c) ? o.title : c.title, text: o.text ?? c.text };
}

/** A surface with the app's own words applied to every callout. */
export function surfaceWithOwn(s: HelpSurface, own: HelpOwn): HelpSurface {
  return { ...s, callouts: s.callouts.map((c) => withOwn(c, own)) };
}

/** The shipped words have changed since this override was written. */
export function isStale(o: OwnWords | undefined, shipped: Pick<HelpCallout, "title" | "text">): boolean {
  return o !== undefined && o.was !== "" && o.was !== shippedMark(shipped);
}

/** Only a web address that starts with https is kept as a link. */
export function validLink(url: string): boolean {
  if (!/^https:\/\/\S+$/i.test(url.trim())) return false;
  try {
    return new URL(url.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

/** "More about this screen": the screen's own link, else the one for
 *  every screen, else none. A link that is not https is never offered. */
export function linkFor(surface: string, own: HelpOwn): string {
  const mine = (own.links[surface] ?? "").trim();
  if (mine !== "" && validLink(mine)) return mine;
  const every = (own.links[""] ?? "").trim();
  return every !== "" && validLink(every) ? every : "";
}

/** What the editor writes for one callout, from its two boxes: nothing
 *  when both are empty or say what is shipped. */
export function ownFromBoxes(shipped: Pick<HelpCallout, "title" | "text">, title: string, text: string, had?: OwnWords): OwnWords | null {
  const t = headingIsOwnLabel(shipped) ? "" : title.trim();
  const x = text.trim();
  const keepTitle = t !== "" && t !== shipped.title;
  const keepText = x !== "" && x !== shipped.text;
  if (!keepTitle && !keepText) return null;
  const same = had !== undefined && (had.title ?? "") === (keepTitle ? t : "") && (had.text ?? "") === (keepText ? x : "");
  // unchanged: it keeps the mark it was written over, so it can still be
  // told that the shipped words moved; changed: it is written over today's
  return { ...(keepTitle ? { title: t } : {}), ...(keepText ? { text: x } : {}), was: same ? had.was : shippedMark(shipped) };
}

const sameWords = (a: OwnWords | undefined, b: OwnWords | undefined): boolean => (a?.title ?? "") === (b?.title ?? "") && (a?.text ?? "") === (b?.text ?? "") && (a?.was ?? "") === (b?.was ?? "");

/** Save only what THIS editor changed, onto what is kept now: `base` is
 *  what the editor loaded, `mine` what it holds, `fresh` what is kept at
 *  the moment of saving. Two super admins who change different callouts
 *  both keep their work (stage 3 walk, item 6). */
export function mergeOwn(fresh: HelpOwn, base: HelpOwn, mine: HelpOwn): HelpOwn {
  const out: HelpOwn = { words: { ...fresh.words }, links: { ...fresh.links } };
  for (const id of new Set([...Object.keys(base.words), ...Object.keys(mine.words)])) {
    if (sameWords(base.words[id], mine.words[id])) continue;
    if (mine.words[id]) out.words[id] = mine.words[id]!;
    else delete out.words[id];
  }
  for (const id of new Set([...Object.keys(base.links), ...Object.keys(mine.links)])) {
    if ((base.links[id] ?? "") === (mine.links[id] ?? "")) continue;
    if ((mine.links[id] ?? "") !== "") out.links[id] = mine.links[id]!;
    else delete out.links[id];
  }
  return out;
}

/** A person's record of the screens they have opened help on. */
export const parseSeen = (json: string): Record<string, string> => seenRecord("", json);

/** How many people have opened help on each screen (stage 3 walk, item
 *  5): a person counts once a screen, however often they opened it. No
 *  names leave this function. */
export function countSeen(records: Record<string, string>[], surfaces: string[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(surfaces.map((s) => [s, 0]));
  for (const r of records) for (const s of surfaces) if (r[s]) out[s] = (out[s] ?? 0) + 1;
  return out;
}
