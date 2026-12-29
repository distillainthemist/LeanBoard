// Two people changed the same thing (two people on one card, Ben,
// 2026-12-29): the later save stands, and the person who made it is shown
// the other's words, with a way to put them back. What is said. Pure.

import type { Clash } from "../../../shared/schema/docMerge";

/** Where something stands on the card: nothing anybody wrote. */
const PLACE = new Set(["x", "y", "lane", "w", "h", "lanes"]);
const LONGEST = 140;

function wordsOf(v: unknown): string {
  if (typeof v === "string") {
    const t = v.trim();
    if (t === "" || /^#[0-9a-f]{3,8}$/i.test(t)) return "";
    if (/^[[{]/.test(t)) {
      try {
        return wordsOf(JSON.parse(t));
      } catch {
        return "";
      }
    }
    return t.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  }
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(wordsOf).filter((x) => x !== "").join(", ");
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return wordsOf(o.who ?? o.name ?? o.text ?? o.title ?? "");
  }
  return "";
}

/** One side's words, "" where it left nothing that reads as words. */
export function sideWords(c: Clash, side: "mine" | "theirs"): string {
  const say = c.keys.filter((k) => !/index$|id$|color$/i.test(k)).map((k) => wordsOf(c[side][k]));
  const w = [...new Set(say.filter((x) => x !== ""))].join(", ");
  return w.length > LONGEST ? `${w.slice(0, LONGEST - 1).trimEnd()}…` : w;
}

/** Is there anything to tell? A shape both moved is not. */
export const worthTelling = (c: Clash): boolean => !c.keys.every((k) => PLACE.has(k));

export const clashKey = (c: Clash): string => [...c.path, ...c.keys].join("/");

/** "You and Bo Hall both changed this. Yours is kept: “…”. Theirs was “…”." */
export function clashSentence(c: Clash, who: string, thing = ""): string {
  const [mine, theirs] = [sideWords(c, "mine"), sideWords(c, "theirs")];
  const kept = mine !== "" ? `Yours is kept: “${mine}”.` : "Yours is kept.";
  const was = theirs !== "" ? ` Theirs was “${theirs}”.` : mine !== "" ? " They had emptied it." : "";
  return `You and ${who} both changed ${thing !== "" ? thing : "the same thing"}. ${kept}${was}`;
}

const FIELD_NAMES: Record<string, string> = {
  title: "the title", description: "the description", period: "the period", toPeriod: "the end year", method: "the method", owner: "the owner",
  org: "the organisation", stageId: "the stage", status: "the status", flag: "the support flag", confidential: "who may see it",
};
/** What the clash is about, on an initiative. */
export const initiativeThing = (c: Clash): string => FIELD_NAMES[c.keys[0]] ?? "the same field of the initiative";
