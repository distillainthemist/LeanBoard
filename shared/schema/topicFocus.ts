// WHICH PILLARS A PRIORITIES CARD SHOWS ON WHICH TOPIC of its meeting's
// rotation (the card's setting `prTopicMap`; rotation focus, cascade plan
// P4). Held by the topic's words alone until 2026-12-29: reword the topic
// in the meeting's settings and the card forgot its focus, and showed
// every pillar without a word. A topic is a named thing now
// (namedIds.ts); a focus holds its id beside the words of that day.
//
// Stored as it always was, topic words → pillar ids, so an older build
// reads it, with the topics' ids under one more key, `@ids`, whose value
// is no list and which such a build therefore passes over.
//
// Pure: no DOM, no store.

import { findNamed, idsOf, NamedThing, nameKey } from "./namedIds";

export const TOPIC_PREFIX = "t";
const IDS_KEY = "@ids";

export interface TopicFocus {
  /** The topic's words; "" = a meeting with no topic. */
  topic: string;
  /** Which topic that is, whatever it is called now. */
  id?: string;
  /** Pillar and sub-pillar ids. */
  pillars: string[];
}

/** A card's focuses from their stored JSON; never throws. */
export function parseTopicFocus(raw: unknown): TopicFocus[] {
  let o: unknown = raw;
  if (typeof raw === "string") {
    try {
      o = JSON.parse(raw || "{}");
    } catch {
      return [];
    }
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return [];
  const all = o as Record<string, unknown>;
  const ids = (all[IDS_KEY] && typeof all[IDS_KEY] === "object" ? all[IDS_KEY] : {}) as Record<string, unknown>;
  return Object.entries(all).flatMap(([topic, v]) => {
    if (!Array.isArray(v)) return [];
    const id = ids[topic];
    return [{ topic, ...(typeof id === "string" && id !== "" ? { id } : {}), pillars: v.filter((x): x is string => typeof x === "string" && x !== "") }];
  });
}

/** The focuses as stored; "" with none. */
export function serializeTopicFocus(list: readonly TopicFocus[]): string {
  const kept = list.filter((f) => f.pillars.length > 0);
  if (kept.length === 0) return "";
  const ids = Object.fromEntries(kept.flatMap((f) => (f.id ? [[f.topic, f.id]] : [])));
  return JSON.stringify({ ...Object.fromEntries(kept.map((f) => [f.topic, f.pillars])), ...(Object.keys(ids).length > 0 ? { [IDS_KEY]: ids } : {}) });
}

/** The focuses laid on the rotation as it is TODAY: each under its
 *  topic's words of now, and those whose topic the rotation no longer
 *  has. Two that turn out to be one topic are one, with both's pillars. */
export function focusOnTopics(list: readonly TopicFocus[], topics: readonly NamedThing[]): { now: TopicFocus[]; lost: TopicFocus[] } {
  const ids = idsOf(TOPIC_PREFIX, topics);
  const now: TopicFocus[] = [];
  const lost: TopicFocus[] = [];
  for (const f of list) {
    const none = nameKey(f.topic) === "";
    const at = none ? -1 : findNamed(TOPIC_PREFIX, topics, { id: f.id, name: f.topic });
    if (!none && at < 0) {
      lost.push(f);
      continue;
    }
    const topic = none ? "" : topics[at].name;
    const same = now.find((x) => x.topic === topic);
    if (same) same.pillars = [...new Set([...same.pillars, ...f.pillars])];
    else now.push({ topic, ...(none ? {} : { id: ids[at] }), pillars: [...f.pillars] });
  }
  return { now, lost };
}

/** The pillars in focus for one meeting's topic ("" = it has none).
 *  null = no focus: all pillars. */
export function focusForTopic(list: readonly TopicFocus[], topics: readonly NamedThing[], topic: string): string[] | null {
  const f = focusOnTopics(list, topics).now.find((x) => nameKey(x.topic) === nameKey(topic));
  return f && f.pillars.length > 0 ? f.pillars : null;
}
